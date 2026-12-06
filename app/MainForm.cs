using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace EMarkdown
{
    /// <summary>One top-level window = one WebView2 hosting the web UI (tabs, editor, preview).</summary>
    internal sealed class MainForm : Form
    {
        private readonly AppHost _host;
        private readonly WebView2 _web;
        private readonly FileWatch _watch;
        private readonly List<string> _pendingPaths = new List<string>();
        private CoreWebView2Environment _env;
        private bool _ready;
        private bool _allowClose;
        private bool _closeAck;
        private DateTime _closeAskedAt = DateTime.MinValue;

        public readonly HashSet<string> OpenPaths = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        [DllImport("dwmapi.dll")]
        private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);

        [DllImport("user32.dll")]
        private static extern bool SetForegroundWindow(IntPtr hWnd);

        public MainForm(AppHost host, IEnumerable<string> files, Rectangle bounds, bool maximized)
        {
            _host = host;
            _pendingPaths.AddRange(files);

            Text = "eMarkdown";
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
            MinimumSize = new Size(420, 300);
            if (!bounds.IsEmpty)
            {
                StartPosition = FormStartPosition.Manual;
                Bounds = bounds;
                if (maximized) WindowState = FormWindowState.Maximized;
            }
            else
            {
                StartPosition = FormStartPosition.WindowsDefaultLocation;
                Size = new Size(1200, 800);
            }

            bool dark = host.IsDark();
            BackColor = dark ? Color.FromArgb(30, 30, 30) : Color.White;

            _web = new WebView2
            {
                Dock = DockStyle.Fill,
                DefaultBackgroundColor = BackColor
            };
            Controls.Add(_web);

            _watch = new FileWatch(this, p => Emit("fileChanged", new Dictionary<string, object> { { "path", p } }));

            HandleCreated += (s, e) => SetDarkTitle(dark);
            Load += async (s, e) => await InitAsync(dark);
        }

        // ------------------------------------------------------------------ init

        private async System.Threading.Tasks.Task InitAsync(bool dark)
        {
            try
            {
                _env = await _host.GetEnvironment();
                await _web.EnsureCoreWebView2Async(_env);
            }
            catch (WebView2RuntimeNotFoundException)
            {
                MessageBox.Show(this, Strings.GetWithEnglish("wv2NotFound"),
                    "eMarkdown", MessageBoxButtons.OK, MessageBoxIcon.Error);
                _allowClose = true; Close();
                return;
            }
            catch (Exception ex)
            {
                MessageBox.Show(this, Strings.GetWithEnglish("wv2Failed", ex.Message), "eMarkdown",
                    MessageBoxButtons.OK, MessageBoxIcon.Error);
                _allowClose = true; Close();
                return;
            }

            var core = _web.CoreWebView2;
            var st = core.Settings;
            st.AreDevToolsEnabled = _host.DevTools;
            st.AreDefaultContextMenusEnabled = true;
            st.AreDefaultScriptDialogsEnabled = true;
            st.IsStatusBarEnabled = false;
            st.IsZoomControlEnabled = false;          // zoom is handled by the app (Ctrl +/-/0, Ctrl+wheel)
            st.AreBrowserAcceleratorKeysEnabled = false; // F5 reload, Ctrl+F browser find, etc. are disabled
            st.IsWebMessageEnabled = true;
            st.IsPasswordAutosaveEnabled = false;
            st.IsGeneralAutofillEnabled = false;
            st.IsBuiltInErrorPageEnabled = true;
            TrySetSetting(st, "IsSwipeNavigationEnabled", false);
            TrySetSetting(st, "IsReputationCheckingRequired", false);

            core.SetVirtualHostNameToFolderMapping(AppHost.AppHostName, _host.WebRoot, CoreWebView2HostResourceAccessKind.Deny);
            core.AddWebResourceRequestedFilter("https://" + AppHost.DocHostName + "/*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += OnWebResourceRequested;
            core.WebMessageReceived += OnWebMessageReceived;
            core.NavigationStarting += OnNavigationStarting;
            core.NewWindowRequested += (s, e) => { e.Handled = true; };
            core.PermissionRequested += (s, e) =>
            {
                e.State = e.PermissionKind == CoreWebView2PermissionKind.ClipboardRead
                    ? CoreWebView2PermissionState.Allow
                    : CoreWebView2PermissionState.Deny;
            };
            core.ContextMenuRequested += OnContextMenuRequested;
            core.ProcessFailed += (s, e) =>
            {
                if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited ||
                    e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited)
                {
                    _ready = false;
                    MessageBox.Show(this, Strings.Get("engineCrashed"), "eMarkdown", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                    try { core.Reload(); } catch { }
                }
            };

            core.Navigate("https://" + AppHost.AppHostName + "/index.html?theme=" + (dark ? "dark" : "light"));
        }

        private static void TrySetSetting(CoreWebView2Settings st, string name, bool value)
        {
            try
            {
                var p = st.GetType().GetProperty(name);
                if (p != null && p.CanWrite) p.SetValue(st, value, null);
            }
            catch { /* older runtime */ }
        }

        // ------------------------------------------------------------------ navigation & resources

        private void OnNavigationStarting(object sender, CoreWebView2NavigationStartingEventArgs e)
        {
            // The UI never navigates away; external links are opened through the "openExternal" command.
            if (!e.Uri.StartsWith("https://" + AppHost.AppHostName + "/", StringComparison.OrdinalIgnoreCase))
                e.Cancel = true;
        }

        private static readonly Dictionary<string, string> ImageMime = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            { ".png", "image/png" }, { ".jpg", "image/jpeg" }, { ".jpeg", "image/jpeg" }, { ".gif", "image/gif" },
            { ".webp", "image/webp" }, { ".bmp", "image/bmp" }, { ".svg", "image/svg+xml" }, { ".ico", "image/x-icon" },
            { ".avif", "image/avif" }
        };

        /// <summary>Serves local images referenced by the document: https://doc.emd.example/?p=C%3A%5C...</summary>
        private void OnWebResourceRequested(object sender, CoreWebView2WebResourceRequestedEventArgs e)
        {
            try
            {
                var uri = new Uri(e.Request.Uri);
                string path = null;
                foreach (var part in uri.Query.TrimStart('?').Split('&'))
                {
                    if (part.StartsWith("p=", StringComparison.Ordinal))
                        path = Uri.UnescapeDataString(part.Substring(2).Replace('+', ' '));
                }
                string mime;
                if (!string.IsNullOrEmpty(path) && Path.IsPathRooted(path) && File.Exists(path) &&
                    ImageMime.TryGetValue(Path.GetExtension(path), out mime))
                {
                    var fi = new FileInfo(path);
                    if (fi.Length <= 100L * 1024 * 1024)
                    {
                        byte[] data;
                        using (var fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
                        {
                            data = new byte[fs.Length];
                            int read = 0;
                            while (read < data.Length) { int n = fs.Read(data, read, data.Length - read); if (n <= 0) break; read += n; }
                        }
                        e.Response = _env.CreateWebResourceResponse(new MemoryStream(data), 200, "OK",
                            "Content-Type: " + mime + "\r\nCache-Control: no-cache\r\nAccess-Control-Allow-Origin: *");
                        return;
                    }
                }
                e.Response = _env.CreateWebResourceResponse(null, 404, "Not Found", "");
            }
            catch
            {
                try { e.Response = _env.CreateWebResourceResponse(null, 500, "Error", ""); } catch { }
            }
        }

        private static readonly HashSet<string> KeepMenu = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "cut", "copy", "paste", "pasteAndMatchStyle", "selectAll", "undo", "redo", "emoji",
            "copyLinkLocation", "copyImage", "copyImageLocation", "spellCheck", "inspectElement"
        };

        private void OnContextMenuRequested(object sender, CoreWebView2ContextMenuRequestedEventArgs e)
        {
            try
            {
                var items = e.MenuItems;
                for (int i = items.Count - 1; i >= 0; i--)
                {
                    var it = items[i];
                    if (it.Kind == CoreWebView2ContextMenuItemKind.Separator) continue;
                    if (it.Name == "inspectElement" && !_host.DevTools) { items.RemoveAt(i); continue; }
                    if (!KeepMenu.Contains(it.Name) && !it.Name.StartsWith("spell", StringComparison.OrdinalIgnoreCase)) items.RemoveAt(i);
                }
                // remove leading / trailing / doubled separators
                for (int i = items.Count - 1; i >= 0; i--)
                {
                    bool sep = items[i].Kind == CoreWebView2ContextMenuItemKind.Separator;
                    if (!sep) continue;
                    bool first = i == 0, last = i == items.Count - 1;
                    bool prevSep = i > 0 && items[i - 1].Kind == CoreWebView2ContextMenuItemKind.Separator;
                    if (first || last || prevSep) items.RemoveAt(i);
                }
            }
            catch { }
        }

        // ------------------------------------------------------------------ messaging

        public void Emit(string name, object data)
        {
            try
            {
                if (_web.CoreWebView2 == null) return;
                var msg = new Dictionary<string, object> { { "type", "event" }, { "name", name }, { "data", data } };
                _web.CoreWebView2.PostWebMessageAsJson(Json.Serialize(msg));
            }
            catch { }
        }

        private void Reply(object id, bool ok, object result, string error, string code)
        {
            try
            {
                var msg = new Dictionary<string, object>
                {
                    { "type", "reply" }, { "id", id }, { "ok", ok }, { "result", result }, { "error", error }, { "code", code }
                };
                _web.CoreWebView2.PostWebMessageAsJson(Json.Serialize(msg));
            }
            catch { }
        }

        private void OnWebMessageReceived(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            // Files dropped on the window: chrome.webview.postMessageWithAdditionalObjects("filesDropped", files)
            try
            {
                var extra = e.AdditionalObjects;
                if (extra != null && extra.Count > 0)
                {
                    var paths = new List<string>();
                    foreach (var o in extra)
                    {
                        var f = o as CoreWebView2File;
                        if (f != null && !string.IsNullOrEmpty(f.Path)) paths.Add(f.Path);
                    }
                    if (paths.Count > 0) Emit("openFiles", new Dictionary<string, object> { { "paths", paths } });
                    return;
                }
            }
            catch { }

            Dictionary<string, object> msg;
            try { msg = Json.Parse(e.WebMessageAsJson); } catch { return; }
            if (msg == null || Json.Str(msg, "type") != "rpc") return;

            object id = msg.ContainsKey("id") ? msg["id"] : null;
            string cmd = Json.Str(msg, "cmd");
            var args = Json.Obj(msg, "args") ?? new Dictionary<string, object>();

            // Defer: never show modal dialogs inside a WebView2 event handler.
            BeginInvoke(new Action(() => HandleRpc(id, cmd, args)));
        }

        private void HandleRpc(object id, string cmd, Dictionary<string, object> a)
        {
            try
            {
                object result = Dispatch(cmd, a);
                Reply(id, true, result, null, null);
            }
            // The code lets the UI show a translated message (err.<code> in src/i18n.js).
            catch (Exception ex) { Reply(id, false, null, ex.Message, FileService.ErrorCode(ex)); }
        }

        private object Dispatch(string cmd, Dictionary<string, object> a)
        {
            switch (cmd)
            {
                case "ready":
                {
                    _ready = true;
                    var files = _pendingPaths.Distinct(StringComparer.OrdinalIgnoreCase).Select(SafeRead).ToList();
                    _pendingPaths.Clear();
                    return new Dictionary<string, object>
                    {
                        { "settings", _host.Settings.Raw },
                        { "files", files },
                        { "version", AppHost.Version },
                        { "portable", _host.Portable }
                    };
                }

                case "readFile":
                {
                    string path = Json.Str(a, "path");
                    var r = FileService.Read(path, Json.Str(a, "encoding"));
                    _watch.SetKnown(path);
                    return r;
                }

                case "saveFile":
                {
                    string path = Json.Str(a, "path");
                    var r = FileService.Write(path, Json.Str(a, "text", ""), Json.Str(a, "encoding", "utf-8"), Json.Str(a, "eol", "CRLF"));
                    _watch.SetKnown(path);
                    return r;
                }

                case "openDialog":
                    using (var dlg = new OpenFileDialog())
                    {
                        dlg.Multiselect = true;
                        dlg.Filter = Json.Str(a, "filter", "Markdown|*.md;*.markdown|All files|*.*");
                        string dir = Json.Str(a, "dir");
                        if (!string.IsNullOrEmpty(dir) && Directory.Exists(dir)) dlg.InitialDirectory = dir;
                        return dlg.ShowDialog(this) == DialogResult.OK ? dlg.FileNames : null;
                    }

                case "saveDialog":
                    using (var dlg = new SaveFileDialog())
                    {
                        dlg.Filter = Json.Str(a, "filter", "Markdown|*.md|All files|*.*");
                        dlg.FileName = Json.Str(a, "name", "Untitled.md");
                        dlg.DefaultExt = "md";
                        dlg.AddExtension = true;
                        dlg.OverwritePrompt = true;
                        string dir = Json.Str(a, "dir");
                        if (!string.IsNullOrEmpty(dir) && Directory.Exists(dir)) dlg.InitialDirectory = dir;
                        return dlg.ShowDialog(this) == DialogResult.OK ? dlg.FileName : null;
                    }

                case "setOpenPaths":
                {
                    var paths = Json.StrList(a, "paths");
                    OpenPaths.Clear();
                    foreach (var p in paths) OpenPaths.Add(p);
                    _watch.Sync(paths);
                    return true;
                }

                case "saveSettings":
                    _host.SaveSettings(Json.Str(a, "json", "{}"), this);
                    return true;

                case "setTitle":
                    Text = Json.Str(a, "title", "eMarkdown");
                    return true;

                case "setDarkTitle":
                    SetDarkTitle(Json.Bool(a, "dark"));
                    BackColor = Json.Bool(a, "dark") ? Color.FromArgb(30, 30, 30) : Color.White;
                    return true;

                case "newWindow":
                {
                    var paths = Json.StrList(a, "paths");
                    if (paths.Count > 1 || (paths.Count == 1 && _host.Settings.WindowPerFile)) _host.OpenWindowsPerFile(paths);
                    else _host.OpenWindow(paths);
                    return true;
                }

                case "closeAck":
                    _closeAck = true;
                    return true;

                case "closeWindow":
                    _allowClose = true;
                    BeginInvoke(new Action(Close));
                    return true;

                case "openExternal":
                {
                    string url = Json.Str(a, "url", "");
                    Uri u;
                    if (!Uri.TryCreate(url, UriKind.Absolute, out u) ||
                        !(u.Scheme == Uri.UriSchemeHttp || u.Scheme == Uri.UriSchemeHttps || u.Scheme == Uri.UriSchemeMailto))
                        return false;
                    string confirm = Json.Str(a, "confirm");
                    if (!string.IsNullOrEmpty(confirm) &&
                        MessageBox.Show(this, confirm, "eMarkdown", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes)
                        return false;
                    Process.Start(new ProcessStartInfo(u.AbsoluteUri) { UseShellExecute = true });
                    return true;
                }

                case "reveal":
                {
                    string path = Json.Str(a, "path", "");
                    if (File.Exists(path)) Process.Start("explorer.exe", "/select,\"" + path + "\"");
                    else if (Directory.Exists(path)) Process.Start("explorer.exe", "\"" + path + "\"");
                    else return false;
                    return true;
                }

                case "exists":
                    return File.Exists(Json.Str(a, "path", ""));

                case "print":
                    try { _web.CoreWebView2.ShowPrintUI(CoreWebView2PrintDialogKind.Browser); }
                    catch { _web.CoreWebView2.ExecuteScriptAsync("window.print()"); }
                    return true;

                case "fontDialog":
                    using (var fd = new FontDialog())
                    {
                        fd.ShowEffects = false;
                        fd.ShowColor = false;
                        fd.FontMustExist = true;
                        fd.AllowVerticalFonts = false;
                        try { fd.Font = new Font(Json.Str(a, "family", "Consolas"), (float)Json.Num(a, "size", 11)); } catch { }
                        if (fd.ShowDialog(this) != DialogResult.OK) return null;
                        return new Dictionary<string, object>
                        {
                            { "family", fd.Font.FontFamily.Name },
                            { "size", Math.Round(fd.Font.SizeInPoints, 1) }
                        };
                    }

                case "confirm":
                {
                    string kind = Json.Str(a, "kind", "yesNoCancel");
                    var buttons = kind == "yesNo" ? MessageBoxButtons.YesNo
                                : kind == "okCancel" ? MessageBoxButtons.OKCancel
                                : MessageBoxButtons.YesNoCancel;
                    string icon = Json.Str(a, "icon", "question");
                    var mbi = icon == "warning" ? MessageBoxIcon.Warning : icon == "error" ? MessageBoxIcon.Error
                            : icon == "info" ? MessageBoxIcon.Information : MessageBoxIcon.Question;
                    var r = MessageBox.Show(this, Json.Str(a, "message", ""), Json.Str(a, "title", "eMarkdown"), buttons, mbi);
                    return r == DialogResult.Yes ? "yes" : r == DialogResult.No ? "no" : r == DialogResult.OK ? "ok" : "cancel";
                }

                case "alert":
                {
                    string icon = Json.Str(a, "icon", "info");
                    var mbi = icon == "warning" ? MessageBoxIcon.Warning : icon == "error" ? MessageBoxIcon.Error : MessageBoxIcon.Information;
                    MessageBox.Show(this, Json.Str(a, "message", ""), Json.Str(a, "title", "eMarkdown"), MessageBoxButtons.OK, mbi);
                    return true;
                }

                case "registerAssoc":
                    FileAssoc.Register();
                    return true;

                case "openDefaultApps":
                    try { Process.Start(new ProcessStartInfo("ms-settings:defaultapps?registeredAppUser=eMarkdown") { UseShellExecute = true }); }
                    catch { Process.Start(new ProcessStartInfo("ms-settings:defaultapps") { UseShellExecute = true }); }
                    return true;

                case "toggleFullscreen":
                    if (FormBorderStyle == FormBorderStyle.None)
                    {
                        FormBorderStyle = FormBorderStyle.Sizable;
                        WindowState = FormWindowState.Normal;
                        return false;
                    }
                    FormBorderStyle = FormBorderStyle.None;
                    WindowState = FormWindowState.Normal;
                    WindowState = FormWindowState.Maximized;
                    return true;

                case "devtools":
                    if (_host.DevTools) _web.CoreWebView2.OpenDevToolsWindow();
                    return true;

                default:
                    throw new InvalidOperationException("Unknown command: " + cmd);
            }
        }

        private static Dictionary<string, object> SafeRead(string path)
        {
            try { return FileService.Read(path, null); }
            catch (Exception ex)
            {
                return new Dictionary<string, object>
                {
                    { "path", path }, { "name", Path.GetFileName(path) }, { "error", ex.Message }, { "code", FileService.ErrorCode(ex) }
                };
            }
        }

        // ------------------------------------------------------------------ window helpers

        public void OpenFilesFromOutside(IList<string> paths)
        {
            if (!_ready) { _pendingPaths.AddRange(paths); return; }
            Emit("openFiles", new Dictionary<string, object> { { "paths", paths.ToList() } });
        }

        public void ActivatePath(string path)
        {
            BringToFrontForce();
            Emit("openFiles", new Dictionary<string, object> { { "paths", new List<string> { path } } });
        }

        public void BringToFrontForce()
        {
            if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
            Show();
            Activate();
            SetForegroundWindow(Handle);
        }

        private void SetDarkTitle(bool dark)
        {
            try
            {
                int v = dark ? 1 : 0;
                if (DwmSetWindowAttribute(Handle, 20, ref v, 4) != 0) DwmSetWindowAttribute(Handle, 19, ref v, 4);
            }
            catch { }
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            // Ask the UI to confirm unsaved tabs; it calls "closeWindow" when done.
            if (!_allowClose && _ready && e.CloseReason != CloseReason.TaskManagerClosing)
            {
                e.Cancel = true;
                // Safety net: if the UI does not respond (e.g. script error), allow a forced close.
                if (_closeAskedAt != DateTime.MinValue && !_closeAck && (DateTime.Now - _closeAskedAt).TotalSeconds > 3)
                {
                    if (MessageBox.Show(this, Strings.Get("notResponding"),
                        "eMarkdown", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) == DialogResult.Yes)
                    {
                        _allowClose = true;
                        BeginInvoke(new Action(Close));
                    }
                    return;
                }
                _closeAck = false;
                _closeAskedAt = DateTime.Now;
                Emit("requestClose", null);
                return;
            }
            base.OnFormClosing(e);
            if (!e.Cancel)
            {
                if (FormBorderStyle == FormBorderStyle.None) FormBorderStyle = FormBorderStyle.Sizable;
                _host.SaveWindowPlacement(this);
                _watch.Dispose();
            }
        }
    }
}
