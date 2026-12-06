using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;

namespace EMarkdown
{
    /// <summary>Owns all windows, the shared WebView2 environment, settings and paths.</summary>
    internal sealed class AppHost : ApplicationContext
    {
        public const string AppHostName = "emd.example";      // virtual host for the UI (web folder)
        public const string DocHostName = "doc.emd.example";  // virtual host for local images of documents

        public readonly bool DevTools;
        public readonly bool Portable;
        public readonly string ExeDir;
        public readonly string WebRoot;
        public readonly string DataDir;   // settings
        public readonly string CacheDir;  // WebView2 user data
        public readonly SettingsStore Settings;

        private readonly List<MainForm> _forms = new List<MainForm>();
        private Task<CoreWebView2Environment> _envTask;
        private Control _invoker;

        public MainForm LastActive { get; private set; }

        public static string Version
        {
            get
            {
                var v = Assembly.GetExecutingAssembly().GetName().Version;
                return v.Major + "." + v.Minor + "." + v.Build;
            }
        }

        public AppHost(bool devTools)
        {
            DevTools = devTools;
            ExeDir = Path.GetDirectoryName(Application.ExecutablePath);
            WebRoot = Path.Combine(ExeDir, "web");
            Portable = File.Exists(Path.Combine(ExeDir, "portable.txt"));
            if (Portable)
            {
                DataDir = Path.Combine(ExeDir, "data");
                CacheDir = Path.Combine(ExeDir, "data", "cache");
            }
            else
            {
                DataDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "eMarkdown");
                CacheDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "eMarkdown");
            }
            try { Directory.CreateDirectory(DataDir); Directory.CreateDirectory(CacheDir); } catch { }
            Settings = new SettingsStore(DataDir);
            Settings.Load();
        }

        public bool CheckWebRoot()
        {
            if (File.Exists(Path.Combine(WebRoot, "index.html"))) return true;
            MessageBox.Show(Strings.GetWithEnglish("webMissing", WebRoot),
                "eMarkdown", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return false;
        }

        public void Start(List<string> files)
        {
            _invoker = new Control();
            var unused = _invoker.Handle; // force handle creation on the UI thread (used to marshal IPC calls)

            if (files.Count == 0) OpenWindow(null);
            else if (Settings.WindowPerFile) foreach (var f in files) OpenWindow(new[] { f });
            else OpenWindow(files);
        }

        public Task<CoreWebView2Environment> GetEnvironment()
        {
            if (_envTask == null)
            {
                // Reduce background network activity of the browser engine (the app itself never uses the network).
                var opts = new CoreWebView2EnvironmentOptions(
                    "--disable-background-networking --disable-component-update --disable-sync " +
                    "--no-first-run --disable-features=msSmartScreenProtection,AutofillServerCommunication,msEdgeShoppingAssistant");
                _envTask = CoreWebView2Environment.CreateAsync(null, Path.Combine(CacheDir, "WebView2"), opts);
            }
            return _envTask;
        }

        public MainForm OpenWindow(IList<string> files)
        {
            Rectangle bounds; bool maximized;
            WindowPlacement.Load(DataDir, out bounds, out maximized);
            if (_forms.Count > 0 && !bounds.IsEmpty)
            {
                var last = LastActive ?? _forms[_forms.Count - 1];
                var b = last.WindowState == FormWindowState.Normal ? last.Bounds : last.RestoreBounds;
                bounds = new Rectangle(b.X + 32, b.Y + 32, b.Width, b.Height);
                maximized = false;
            }

            var form = new MainForm(this, files ?? new string[0], bounds, maximized);
            _forms.Add(form);
            form.Activated += (s, e) => LastActive = form;
            form.FormClosed += (s, e) =>
            {
                _forms.Remove(form);
                if (LastActive == form) LastActive = _forms.LastOrDefault();
                if (_forms.Count == 0) ExitThread();
            };
            form.Show();
            LastActive = form;
            return form;
        }

        public void OpenWindowsPerFile(IEnumerable<string> files)
        {
            foreach (var f in files)
            {
                var existing = _forms.FirstOrDefault(x => x.OpenPaths.Contains(f));
                if (existing != null) { existing.ActivatePath(f); continue; }
                OpenWindow(new[] { f });
            }
        }

        public void PostFromIpc(string msg)
        {
            try { _invoker.BeginInvoke(new Action(() => HandleIpc(msg))); } catch { }
        }

        private void HandleIpc(string msg)
        {
            var lines = (msg ?? "").Split('\n').Select(l => l.Trim('\r', ' ')).Where(l => l.Length > 0).ToList();
            if (lines.Count == 0) return;
            bool newWin = lines[0] == "NEWWINDOW";
            var files = lines.Skip(1).ToList();

            if (files.Count == 0 || newWin || _forms.Count == 0 || LastActive == null)
            {
                if (files.Count > 0 && Settings.WindowPerFile) OpenWindowsPerFile(files);
                else OpenWindow(files);
                return;
            }
            if (Settings.WindowPerFile)
            {
                OpenWindowsPerFile(files);
                return;
            }
            LastActive.OpenFilesFromOutside(files);
            LastActive.BringToFrontForce();
        }

        public void SaveSettings(string json, MainForm from)
        {
            Settings.Save(json);
            foreach (var f in _forms)
                if (f != from) f.Emit("settingsChanged", new Dictionary<string, object> { { "settings", Settings.Raw } });
        }

        public void SaveWindowPlacement(Form form)
        {
            var b = form.WindowState == FormWindowState.Normal ? form.Bounds : form.RestoreBounds;
            WindowPlacement.Save(DataDir, b, form.WindowState == FormWindowState.Maximized);
        }

        public bool IsDark()
        {
            string th = Settings.Theme;
            if (th == "dark") return true;
            if (th == "light") return false;
            try
            {
                using (var k = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize"))
                {
                    object v = k == null ? null : k.GetValue("AppsUseLightTheme");
                    if (v is int && (int)v == 0) return true;
                }
            }
            catch { }
            return false;
        }
    }

    /// <summary>settings.json is owned by the web UI; C# only reads a few keys it needs.</summary>
    internal sealed class SettingsStore
    {
        private readonly string _file;
        public string Raw = "{}";
        public bool WindowPerFile;
        public string Theme = "system";
        public string Lang = "auto";

        public SettingsStore(string dir) { _file = Path.Combine(dir, "settings.json"); }

        public void Load()
        {
            try { if (File.Exists(_file)) Raw = File.ReadAllText(_file, System.Text.Encoding.UTF8); }
            catch { Raw = "{}"; }
            Parse();
        }

        public void Save(string json)
        {
            Raw = string.IsNullOrWhiteSpace(json) ? "{}" : json;
            Parse();
            try
            {
                string tmp = _file + ".tmp";
                File.WriteAllText(tmp, Raw, new System.Text.UTF8Encoding(false));
                if (File.Exists(_file)) File.Replace(tmp, _file, null);
                else File.Move(tmp, _file);
            }
            catch { }
        }

        private void Parse()
        {
            WindowPerFile = false; Theme = "system"; Lang = "auto";
            try
            {
                var d = Json.Parse(Raw);
                if (d == null) { Raw = "{}"; return; }
                object v;
                if (d.TryGetValue("windowPerFile", out v) && v is bool) WindowPerFile = (bool)v;
                if (d.TryGetValue("theme", out v) && v is string) Theme = (string)v;
                if (d.TryGetValue("lang", out v) && v is string) Lang = (string)v;
            }
            catch { Raw = "{}"; }
            Strings.Pref = Lang;
        }
    }

    internal static class WindowPlacement
    {
        public static void Load(string dir, out Rectangle bounds, out bool maximized)
        {
            bounds = Rectangle.Empty; maximized = false;
            try
            {
                string f = Path.Combine(dir, "window.txt");
                if (!File.Exists(f)) return;
                var p = File.ReadAllText(f).Trim().Split(' ');
                if (p.Length < 5) return;
                var ci = CultureInfo.InvariantCulture;
                var r = new Rectangle(int.Parse(p[0], ci), int.Parse(p[1], ci), int.Parse(p[2], ci), int.Parse(p[3], ci));
                if (r.Width < 300 || r.Height < 200) return;
                if (!Screen.AllScreens.Any(s => s.WorkingArea.IntersectsWith(r))) return;
                bounds = r; maximized = p[4] == "1";
            }
            catch { bounds = Rectangle.Empty; }
        }

        public static void Save(string dir, Rectangle b, bool maximized)
        {
            try
            {
                File.WriteAllText(Path.Combine(dir, "window.txt"),
                    string.Format(CultureInfo.InvariantCulture, "{0} {1} {2} {3} {4}", b.X, b.Y, b.Width, b.Height, maximized ? 1 : 0));
            }
            catch { }
        }
    }
}
