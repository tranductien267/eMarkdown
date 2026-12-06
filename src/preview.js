// Preview pane: render, line map for scroll sync, code copy buttons.
import { renderMarkdown, pendingHighlighter } from './markdown.js';
import { renderRich } from './diagrams.js';
import { t } from './i18n.js';

export class Preview {
  constructor(scrollEl, bodyEl, { onLayout } = {}) {
    this.scrollEl = scrollEl;
    this.el = bodyEl;
    this.gen = 0;
    this.map = null;
    this.onLayout = onLayout || (() => {});
    this.last = { text: null, dir: null, dark: null };

    // images change layout when loaded -> line map must be rebuilt
    this.el.addEventListener('load', (e) => {
      if (e.target.tagName === 'IMG') { this.map = null; this.onLayout(); }
    }, true);
    this.el.addEventListener('error', (e) => {
      if (e.target.tagName === 'IMG') e.target.classList.add('broken');
    }, true);
    new ResizeObserver(() => { this.map = null; }).observe(this.el);
  }

  /** Renders markdown. Returns a promise resolved when async parts (diagrams/math/highlight) are done. */
  render(text, { dir, dark, docId = '', force = false, emptyHtml = '' }) {
    if (!force && text === this.last.text && dir === this.last.dir && dark === this.last.dark) return Promise.resolve(false);
    this.last = { text, dir, dark };
    const gen = ++this.gen;
    const isCurrent = () => gen === this.gen;

    const previous = dark === this.prevDark && docId === this.prevDoc
      ? Array.from(this.el.querySelectorAll('.diagram'), (d) => (d.querySelector('svg') && !d.classList.contains('error') ? d.innerHTML : null))
      : [];
    this.prevDark = dark;
    this.prevDoc = docId;
    this.el.innerHTML = text.trim() ? renderMarkdown(text, dir) : emptyHtml;
    this.addCopyButtons();
    this.map = null;

    const tasks = [renderRich(this.el, { dark, isCurrent, previous })];
    const hl = pendingHighlighter();
    if (hl) {
      tasks.push(hl.then(() => {
        if (isCurrent()) return this.render(text, { dir, dark, docId, force: true, emptyHtml });
        return false;
      }));
    }
    return Promise.all(tasks).then((r) => {
      if (isCurrent() && r.some(Boolean)) { this.map = null; this.onLayout(); }
      return true;
    }).catch((e) => { console.error(e); return false; });
  }

  invalidate() { this.last = { text: null, dir: null, dark: null }; }

  addCopyButtons() {
    for (const pre of this.el.querySelectorAll('pre')) {
      if (pre.closest('.diagram') || !pre.querySelector('code')) continue;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'code-copy';
      b.textContent = t('copy');
      pre.appendChild(b);
    }
  }

  // ---------------------------------------------------------------- scroll sync helpers
  lineMap() {
    if (this.map) return this.map;
    const base = this.scrollEl.getBoundingClientRect().top - this.scrollEl.scrollTop;
    const out = [];
    for (const el of this.el.querySelectorAll('[data-line]')) {
      const line = Number(el.getAttribute('data-line'));
      if (!Number.isFinite(line)) continue;
      const top = el.getBoundingClientRect().top - base;
      const prev = out[out.length - 1];
      if (prev && (line <= prev.line || top < prev.top)) continue;
      out.push({ line, top });
    }
    this.map = out;
    return out;
  }

  /** pixel offset in the preview for a (fractional, 0-based) source line */
  topForLine(line) {
    const m = this.lineMap();
    if (!m.length) return 0;
    if (line <= m[0].line) return m[0].top * (line / Math.max(m[0].line, 1));
    let lo = 0, hi = m.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (m[mid].line <= line) lo = mid; else hi = mid - 1; }
    const a = m[lo], b = m[lo + 1];
    if (!b) {
      const end = this.scrollEl.scrollHeight;
      return a.top + Math.min(1, (line - a.line) / 20) * Math.max(0, end - a.top - this.scrollEl.clientHeight);
    }
    return a.top + (b.top - a.top) * ((line - a.line) / (b.line - a.line));
  }

  /** (fractional) source line for a pixel offset in the preview */
  lineForTop(top) {
    const m = this.lineMap();
    if (!m.length) return 0;
    if (top <= m[0].top) return m[0].line * (top / Math.max(m[0].top, 1));
    let lo = 0, hi = m.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (m[mid].top <= top) lo = mid; else hi = mid - 1; }
    const a = m[lo], b = m[lo + 1];
    if (!b) return a.line;
    return a.line + (b.line - a.line) * ((top - a.top) / Math.max(b.top - a.top, 1));
  }
}
