using System;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Win32;

namespace EMarkdown
{
    /// <summary>
    /// Per-user (HKCU) file association. No administrator rights needed.
    /// Windows 10/11 does not allow an app to force itself as default: the user confirms once in
    /// "Open with > Always" or Settings > Default apps. This registration makes eMarkdown appear there.
    /// </summary>
    internal static class FileAssoc
    {
        public const string ProgId = "eMarkdown.md";
        private const string AppKey = @"Software\eMarkdown";
        private const string CapKey = @"Software\eMarkdown\Capabilities";
        private static readonly string[] Exts = { ".md", ".markdown", ".mdown", ".mkd", ".mkdn" };

        [DllImport("shell32.dll")]
        private static extern void SHChangeNotify(int wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);

        public static void Register()
        {
            string exe = Application.ExecutablePath;
            string cmd = "\"" + exe + "\" \"%1\"";
            string icon = "\"" + exe + "\",0";

            using (var k = Registry.CurrentUser.CreateSubKey(@"Software\Classes\" + ProgId))
            {
                k.SetValue("", "Markdown Document");
                k.SetValue("FriendlyTypeName", "Markdown Document");
                using (var i = k.CreateSubKey("DefaultIcon")) i.SetValue("", icon);
                using (var c = k.CreateSubKey(@"shell\open\command")) c.SetValue("", cmd);
            }

            foreach (var ext in Exts)
            {
                using (var k = Registry.CurrentUser.CreateSubKey(@"Software\Classes\" + ext))
                {
                    // Only becomes the handler when the user has not chosen another app (no UserChoice).
                    var cur = k.GetValue("") as string;
                    if (string.IsNullOrEmpty(cur)) k.SetValue("", ProgId);
                    using (var o = k.CreateSubKey("OpenWithProgids")) o.SetValue(ProgId, "");
                }
            }

            using (var k = Registry.CurrentUser.CreateSubKey(@"Software\Classes\Applications\eMarkdown.exe"))
            {
                k.SetValue("FriendlyAppName", "eMarkdown");
                using (var i = k.CreateSubKey("DefaultIcon")) i.SetValue("", icon);
                using (var c = k.CreateSubKey(@"shell\open\command")) c.SetValue("", cmd);
                using (var st = k.CreateSubKey("SupportedTypes")) foreach (var ext in Exts) st.SetValue(ext, "");
            }

            using (var cap = Registry.CurrentUser.CreateSubKey(CapKey))
            {
                cap.SetValue("ApplicationName", "eMarkdown");
                cap.SetValue("ApplicationDescription", "Lightweight offline Markdown viewer and editor");
                cap.SetValue("ApplicationIcon", icon);
                using (var fa = cap.CreateSubKey("FileAssociations")) foreach (var ext in Exts) fa.SetValue(ext, ProgId);
            }

            using (var ra = Registry.CurrentUser.CreateSubKey(@"Software\RegisteredApplications"))
                ra.SetValue("eMarkdown", CapKey);

            Notify();
        }

        public static void Unregister()
        {
            TryDeleteTree(@"Software\Classes\" + ProgId);
            TryDeleteTree(@"Software\Classes\Applications\eMarkdown.exe");
            TryDeleteTree(AppKey);

            foreach (var ext in Exts)
            {
                try
                {
                    using (var k = Registry.CurrentUser.OpenSubKey(@"Software\Classes\" + ext, true))
                    {
                        if (k == null) continue;
                        if (string.Equals(k.GetValue("") as string, ProgId, StringComparison.OrdinalIgnoreCase)) k.DeleteValue("", false);
                        using (var o = k.OpenSubKey("OpenWithProgids", true)) if (o != null) o.DeleteValue(ProgId, false);
                    }
                }
                catch { }
            }

            try
            {
                using (var ra = Registry.CurrentUser.OpenSubKey(@"Software\RegisteredApplications", true))
                    if (ra != null) ra.DeleteValue("eMarkdown", false);
            }
            catch { }

            Notify();
        }

        private static void TryDeleteTree(string key)
        {
            try { Registry.CurrentUser.DeleteSubKeyTree(key, false); } catch { }
        }

        private static void Notify()
        {
            const int SHCNE_ASSOCCHANGED = 0x08000000;
            SHChangeNotify(SHCNE_ASSOCCHANGED, 0, IntPtr.Zero, IntPtr.Zero);
        }
    }
}
