using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Windows.Forms;

namespace EMarkdown
{
    /// <summary>Watches the files open in one window and reports external modifications (debounced, on the UI thread).</summary>
    internal sealed class FileWatch : IDisposable
    {
        private readonly Control _ui;
        private readonly Action<string> _onChanged;
        private readonly Dictionary<string, FileSystemWatcher> _watchers = new Dictionary<string, FileSystemWatcher>(StringComparer.OrdinalIgnoreCase);
        private readonly Dictionary<string, DateTime> _known = new Dictionary<string, DateTime>(StringComparer.OrdinalIgnoreCase);
        private readonly HashSet<string> _pending = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        private bool _disposed;

        public FileWatch(Control ui, Action<string> onChanged)
        {
            _ui = ui;
            _onChanged = onChanged;
        }

        public void Sync(IEnumerable<string> paths)
        {
            var want = new HashSet<string>(paths.Where(p => !string.IsNullOrEmpty(p)), StringComparer.OrdinalIgnoreCase);
            foreach (var p in _watchers.Keys.ToList())
            {
                if (want.Contains(p)) continue;
                _watchers[p].Dispose();
                _watchers.Remove(p);
                _known.Remove(p);
            }
            foreach (var p in want)
                if (!_watchers.ContainsKey(p)) Add(p);
        }

        /// <summary>Remember the current timestamp (after our own read/save) so it is not reported as external.</summary>
        public void SetKnown(string path)
        {
            try { _known[path] = File.GetLastWriteTimeUtc(path); } catch { }
        }

        private void Add(string path)
        {
            try
            {
                string dir = Path.GetDirectoryName(path);
                if (string.IsNullOrEmpty(dir) || !Directory.Exists(dir)) return;
                var w = new FileSystemWatcher(dir, Path.GetFileName(path))
                {
                    NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.FileName | NotifyFilters.Size,
                    IncludeSubdirectories = false
                };
                w.Changed += (s, e) => Queue(path);
                w.Created += (s, e) => Queue(path);
                w.Renamed += (s, e) => { if (string.Equals(e.FullPath, path, StringComparison.OrdinalIgnoreCase)) Queue(path); };
                w.EnableRaisingEvents = true;
                _watchers[path] = w;
                if (!_known.ContainsKey(path)) SetKnown(path);
            }
            catch { }
        }

        private void Queue(string path)
        {
            if (_disposed) return;
            try
            {
                _ui.BeginInvoke(new Action(() =>
                {
                    if (_disposed || !_pending.Add(path)) return;
                    var timer = new Timer { Interval = 400 };
                    timer.Tick += (s, e) =>
                    {
                        timer.Stop();
                        timer.Dispose();
                        _pending.Remove(path);
                        Check(path);
                    };
                    timer.Start();
                }));
            }
            catch { }
        }

        private void Check(string path)
        {
            if (_disposed || !_watchers.ContainsKey(path) || !File.Exists(path)) return;
            DateTime m;
            try { m = File.GetLastWriteTimeUtc(path); } catch { return; }
            DateTime k;
            if (_known.TryGetValue(path, out k) && k == m) return;
            _known[path] = m;
            _onChanged(path);
        }

        public void Dispose()
        {
            _disposed = true;
            foreach (var w in _watchers.Values) { try { w.Dispose(); } catch { } }
            _watchers.Clear();
        }
    }
}
