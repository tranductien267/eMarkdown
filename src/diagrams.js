// Lazy rendering of Mermaid, Graphviz (DOT) and KaTeX math. Libraries load only when a document needs them.
import { esc } from './markdown.js';
import { t } from './i18n.js';

const diagramCache = new Map(); // key -> { svg } | { error }
const mathCache = new Map();

let mermaid = null;
let mermaidTheme = '';
let vizPromise = null;
let katex = null;
let katexPromise = null;
let mermaidSeq = 0;
let queue = Promise.resolve(); // mermaid must render sequentially

export function clearDiagramCache() { diagramCache.clear(); }

function remember(map, key, value, max) {
  if (map.size >= max) map.delete(map.keys().next().value);
  map.set(key, value);
}

// ---------------------------------------------------------------- mermaid
async function getMermaid(dark) {
  if (!mermaid) mermaid = (await import('mermaid')).default;
  const theme = dark ? 'dark' : 'default';
  if (mermaidTheme !== theme) {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme,
      fontFamily: '"Segoe UI", "Yu Gothic UI", "Meiryo", sans-serif',
      flowchart: { htmlLabels: true, useMaxWidth: true },
      sequence: { useMaxWidth: true },
      gantt: { useMaxWidth: true }
    });
    mermaidTheme = theme;
  }
  return mermaid;
}

function renderMermaid(src, dark) {
  const job = queue.then(async () => {
    const m = await getMermaid(dark);
    const id = 'emd-mmd-' + (++mermaidSeq);
    try {
      const { svg } = await m.render(id, src);
      return svg;
    } finally {
      // mermaid leaves temporary nodes behind when rendering fails
      document.getElementById(id)?.remove();
      document.getElementById('d' + id)?.remove();
    }
  });
  queue = job.catch(() => {});
  return job;
}

// ---------------------------------------------------------------- graphviz
async function renderDot(src) {
  vizPromise ||= import('@viz-js/viz').then((m) => m.instance());
  const viz = await vizPromise;
  return viz.renderString(src, { format: 'svg', engine: 'dot' });
}

// ---------------------------------------------------------------- katex
function loadKatex() {
  if (katex) return Promise.resolve(katex);
  if (!katexPromise) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'lib/katex/katex.min.css';
    document.head.appendChild(link);
    katexPromise = import('katex').then((m) => { katex = m.default || m; return katex; });
  }
  return katexPromise;
}

function mathHtml(tex, display) {
  const key = (display ? 'D' : 'I') + tex;
  let html = mathCache.get(key);
  if (html === undefined) {
    try {
      html = katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore', trust: false, output: 'htmlAndMathml' });
    } catch (e) {
      html = `<span class="math-error">${esc(e.message || e)}</span>`;
    }
    remember(mathCache, key, html, 3000);
  }
  return html;
}

function applyMath(root) {
  for (const el of root.querySelectorAll('.math-i, .math-d')) {
    const display = el.classList.contains('math-d') || el.dataset.display === '1';
    el.innerHTML = mathHtml(el.textContent, display);
    el.classList.remove('raw');
  }
}

// ---------------------------------------------------------------- main entry

function applyDiagram(el, res, src) {
  el.classList.remove('pending');
  el.removeAttribute('data-loading');
  if (res.svg) {
    el.classList.remove('error');
    el.innerHTML = res.svg;
  } else {
    el.classList.add('error');
    el.innerHTML = `<div class="diagram-error-title">\u26A0 ${esc(t('diagram.error'))}</div>` +
      `<pre>${esc(res.error || '')}</pre><pre>${esc(src)}</pre>`;
  }
}

/**
 * Renders diagrams/math inside root. Cached results are applied synchronously (no flicker while typing).
 * @param {HTMLElement} root
 * @param {{dark:boolean, isCurrent:()=>boolean, previous:string[]}} opts
 * @returns {Promise<boolean>} true if the layout changed asynchronously
 */
export async function renderRich(root, { dark, isCurrent, previous = [] }) {
  let changed = false;

  // math
  const hasMath = root.querySelector('.math-i, .math-d');
  if (hasMath) {
    if (katex) applyMath(root);
    else {
      root.querySelectorAll('.math-i, .math-d').forEach((el) => el.classList.add('raw'));
      try {
        await loadKatex();
        if (!isCurrent()) return false;
        applyMath(root);
        changed = true;
      } catch (e) { console.error('KaTeX load failed', e); }
    }
  }

  // diagrams
  const jobs = [];
  let index = -1;
  for (const el of root.querySelectorAll('.diagram')) {
    index++;
    const kind = el.dataset.kind;
    const src = el.querySelector('.diagram-src')?.textContent ?? '';
    const key = kind + '|' + (kind === 'mermaid' ? (dark ? 'd' : 'l') : '') + '|' + src;
    const hit = diagramCache.get(key);
    if (hit) applyDiagram(el, hit, src);
    else {
      if (previous[index]) {
        // keep the previous drawing while the new one renders (avoids jumping while typing)
        el.innerHTML = previous[index];
      } else {
        el.classList.add('pending');
        el.setAttribute('data-loading', t('diagram.loading'));
      }
      jobs.push({ el, kind, src, key });
    }
  }

  for (const job of jobs) {
    if (!isCurrent()) return changed;
    let res;
    try {
      if (!job.src.trim()) res = { svg: '' , error: 'empty' };
      else if (job.kind === 'mermaid') res = { svg: await renderMermaid(job.src, dark) };
      else res = { svg: await renderDot(job.src) };
    } catch (e) {
      res = { error: String((e && (e.message || e.str)) || e) };
    }
    if (res.svg === '' && !res.error) res = { error: 'empty' };
    remember(diagramCache, job.key, res, 400);
    if (job.el.isConnected) { applyDiagram(job.el, res, job.src); changed = true; }
  }
  return changed;
}
