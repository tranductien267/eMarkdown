using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Pipes;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace EMarkdown
{
    /// <summary>Named pipe used to forward "open file" requests from a second process to the running one.</summary>
    internal static class Ipc
    {
        private const int ASFW_ANY = -1;

        [DllImport("user32.dll")]
        private static extern bool AllowSetForegroundWindow(int dwProcessId);

        private static string PipeName
        {
            get
            {
                int session = 0;
                try { session = Process.GetCurrentProcess().SessionId; } catch { }
                return "eMarkdown.Pipe." + Environment.UserName + "." + session;
            }
        }

        public static void StartServer(AppHost host)
        {
            var t = new Thread(() =>
            {
                while (true)
                {
                    try
                    {
                        using (var server = new NamedPipeServerStream(PipeName, PipeDirection.In, 1, PipeTransmissionMode.Byte))
                        {
                            server.WaitForConnection();
                            string msg;
                            using (var r = new StreamReader(server, Encoding.UTF8))
                                msg = r.ReadToEnd();
                            host.PostFromIpc(msg);
                        }
                    }
                    catch
                    {
                        Thread.Sleep(300);
                    }
                }
            });
            t.IsBackground = true;
            t.Name = "eMarkdown.IpcServer";
            t.Start();
        }

        public static bool TrySend(List<string> files, bool newWindow)
        {
            try
            {
                using (var c = new NamedPipeClientStream(".", PipeName, PipeDirection.Out))
                {
                    c.Connect(2000);
                    // Let the running instance bring its window to the foreground.
                    AllowSetForegroundWindow(ASFW_ANY);
                    var lines = new List<string> { newWindow ? "NEWWINDOW" : "OPEN" };
                    lines.AddRange(files);
                    byte[] bytes = Encoding.UTF8.GetBytes(string.Join("\n", lines));
                    c.Write(bytes, 0, bytes.Length);
                    c.Flush();
                }
                return true;
            }
            catch
            {
                return false;
            }
        }
    }
}
