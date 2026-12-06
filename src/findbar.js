// Find in the rendered preview (view mode). Uses the CSS Custom Highlight API: all matches + current match.
import { t } from './i18n.js';

export function createFindBar({ bar, input, info, caseBox, prevBtn, nextBtn, closeBtn, root, scroller }) {
  let matches = [];
  let cur = -1;
  let timer = 0;
  const hasHighlight = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight !== 'undefined';

  function clearMarks() {
    if (hasHighlight) { CSS.highlights.delete('emd-find'); CSS.highlights.delete('emd-find-cur'); }
  }

  function compute() {
    matches = [];
    cur = -1;
    const q = input.value;
    if (!q) { paint(); return; }
    const cs = caseBox.checked;
    const needle = cs ? q : q.toLowerCase();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement && n.parentElement.closest('.diagram-src, .code-copy, .code-lang, style, script')
        ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const hay = cs ? n.data : n.data.toLowerCase();
      if (hay.length !== n.data.length) continue; // rare case-mapping length change
      let i = hay.indexOf(needle);
      while (i !== -1) {
        const r = new Range();
        r.setStart(n, i);
        r.setEnd(n, i + q.length);
        matches.push(r);
        if (matches.length >= 10000) break;
        i = hay.indexOf(needle, i + q.length);
      }
      if (matches.length >= 10000) break;
    }
    // first match below the current scroll position
    const top = scroller.getBoundingClientRect().top;
    cur = matches.findIndex((r) => r.getBoundingClientRect().top >= top);
    if (cur < 0 && matches.length) cur = 0;
    paint();
  }

  function paint() {
    clearMarks();
    input.classList.toggle('notfound', !!input.value && matches.length === 0);
    info.textContent = !input.value ? '' : matches.length ? `${cur + 1}/${matches.length}` : t('find.notFound');
    if (!hasHighlight || !matches.length) return;
    CSS.highlights.set('emd-find', new Highlight(...matches));
    if (cur >= 0) CSS.highlights.set('emd-find-cur', new Highlight(matches[cur]));
  }

  function reveal() {
    if (cur < 0 || !matches[cur]) return;
    const rr = matches[cur].getBoundingClientRect();
    const sr = scroller.getBoundingClientRect();
    if (rr.top < sr.top + 20 || rr.bottom > sr.bottom - 20) scroller.scrollTop += rr.top - sr.top - scroller.clientHeight / 3;
  }

  function step(dir) {
    if (!input.value) { open(); return; }
    if (!matches.length) compute();
    if (!matches.length) { paint(); return; }
    cur = (cur + dir + matches.length) % matches.length;
    paint();
    reveal();
  }

  function open() {
    bar.hidden = false;
    const sel = window.getSelection().toString();
    if (sel && sel.length < 200 && !/\n/.test(sel)) input.value = sel;
    input.focus();
    input.select();
    compute();
    reveal();
  }

  function close() {
    if (bar.hidden) return false;
    bar.hidden = true;
    matches = [];
    clearMarks();
    return true;
  }

  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { compute(); reveal(); }, 120); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); step(e.shiftKey ? -1 : 1); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
  });
  caseBox.addEventListener('change', () => { compute(); reveal(); });
  prevBtn.addEventListener('click', () => step(-1));
  nextBtn.addEventListener('click', () => step(1));
  closeBtn.addEventListener('click', () => close());

  return {
    open, close, step,
    isOpen: () => !bar.hidden,
    hasQuery: () => !!input.value,
    /** call after the preview was re-rendered */
    refresh: () => { if (!bar.hidden) compute(); }
  };
}
