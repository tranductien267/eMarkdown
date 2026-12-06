using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading;
using System.Windows.Forms;

namespace EMarkdown
{
    internal static class Program
    {
        private static Mutex _mutex;

        [STAThread]
        private static int Main(string[] args)
        {
            // ---- Maintenance commands used by install.bat / uninstall.bat ----
            if (args.Length > 0)
            {
                string a0 = args[0].ToLowerInvariant();
                if (a0 == "--register")
                {
                    try { FileAssoc.Register(); return 0; }
                    catch (Exception ex) { MessageBox.Show(Strings.Get("registerFailed", ex.Message), "eMarkdown"); return 1; }
                }
                if (a0 == "--unregister")
                {
                    try { FileAssoc.Unregister(); return 0; }
                    catch (Exception ex) { MessageBox.Show(Strings.Get("unregisterFailed", ex.Message), "eMarkdown"); return 1; }
                }
            }

            bool newWindow = args.Any(a => string.Equals(a, "--new-window", StringComparison.OrdinalIgnoreCase));
            bool devTools = args.Any(a => string.Equals(a, "--devtools", StringComparison.OrdinalIgnoreCase));
            List<string> files = args
                .Where(a => !a.StartsWith("--", StringComparison.Ordinal))
                .Select(SafeFullPath)
                .Where(p => p != null)
                .ToList();

            // ---- Single instance: forward the files to the running instance ----
            bool createdNew;
            _mutex = new Mutex(true, @"Local\eMarkdown.SingleInstance", out createdNew);
            if (!createdNew)
            {
                if (Ipc.TrySend(files, newWindow)) return 0;
                // The running instance did not answer -> continue as an independent process.
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            var host = new AppHost(devTools);
            if (!host.CheckWebRoot()) return 2;
            host.Start(files);
            if (createdNew) Ipc.StartServer(host);
            Application.Run(host);

            GC.KeepAlive(_mutex);
            return 0;
        }

        private static string SafeFullPath(string p)
        {
            try
            {
                p = p.Trim().Trim('"');
                if (p.Length == 0) return null;
                return Path.GetFullPath(p);
            }
            catch { return null; }
        }
    }
}
