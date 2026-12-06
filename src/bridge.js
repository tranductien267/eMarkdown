// Communication with the C# host (WebView2): request/response RPC + pushed events.
const wv = window.chrome && window.chrome.webview;
const pending = new Map();
const handlers = Object.create(null);
let seq = 0;

export const hasHost = !!wv;

export function call(cmd, args = {}) {
  if (!wv) return Promise.reject(new Error('Host is not available (open eMarkdown.exe)'));
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    wv.postMessage({ type: 'rpc', id, cmd, args });
  });
}

export function on(name, fn) {
  (handlers[name] ||= []).push(fn);
}

/** Sends dropped File objects so the host can read their real paths. */
export function postDroppedFiles(files) {
  if (wv && typeof wv.postMessageWithAdditionalObjects === 'function') {
    wv.postMessageWithAdditionalObjects('filesDropped', files);
    return true;
  }
  return false;
}

if (wv) {
  wv.addEventListener('message', (ev) => {
    const m = ev.data;
    if (!m || typeof m !== 'object') return;
    if (m.type === 'reply') {
      const p = pending.get(m.id);
      if (!p) return;
      pending.delete(m.id);
      if (m.ok) p.resolve(m.result);
      else {
        const err = new Error(m.error || 'error');
        err.code = m.code || 'error';
        p.reject(err);
      }
    } else if (m.type === 'event') {
      for (const fn of handlers[m.name] || []) {
        try { fn(m.data || {}); } catch (e) { console.error(e); }
      }
    }
  });
}
