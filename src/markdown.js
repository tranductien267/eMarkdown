// Markdown -> sanitized HTML. Diagrams / math are emitted as placeholders and rendered later (diagrams.js).
import MarkdownIt from 'markdown-it';
import footnote from 'markdown-it-footnote';
import DOMPurify from 'dompurify';

export const DOC_HOST = 'https://doc.emd.example/';

let hljs = null;          // highlight.js, loaded lazily
let hljsLoading = null;
let needHljs = false;
const hlCache = new Map();
let baseDir = '';

export function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function highlight(code, lang) {
  if (!lang) return '';
  if (!hljs) { needHljs = true; return ''; }
  if (!hljs.getLanguage(lang)) return '';
  const key = lang + '\u0000' + code;
  let html = hlCache.get(key);
  if (html === undefined) {
    try { html = hljs.highlight(code, { language: lang, ignoreIllegals: true }).value; } catch { html = ''; }
    if (hlCache.size > 2000) hlCache.clear();
    hlCache.set(key, html);
  }
  return html;
}

/** Returns a promise if highlight.js still has to be loaded for the last render, else null. */
export function pendingHighlighter() {
  if (!needHljs || hljs) return null;
  hljsLoading ||= import('highlight.js/lib/common').then((m) => { hljs = m.default || m; });
  return hljsLoading;
}

const md = new MarkdownIt({ html: true, linkify: true, typographer: false, breaks: false, highlight });
md.use(footnote);
md.use(mathPlugin);
md.use(taskListPlugin);
md.use(alertPlugin);
md.use(sourceLinePlugin);
md.use(headingIdPlugin);

// ---- fences: mermaid / graphviz / math / code with language label ----
const defaultFence = md.renderer.rules.fence;
md.renderer.rules.fence = (tokens, idx, options, env, self) => {
  const tok = tokens[idx];
  const lang = (tok.info || '').trim().split(/\s+/)[0].toLowerCase();
  const line = tok.map ? ` data-line="${tok.map[0]}"` : '';
  if (lang === 'mermaid' || lang === 'mmd') {
    return `<div class="diagram" data-kind="mermaid"${line}><pre class="diagram-src">${esc(tok.content)}</pre></div>\n`;
  }
  if (lang === 'dot' || lang === 'graphviz' || lang === 'viz') {
    return `<div class="diagram" data-kind="dot"${line}><pre class="diagram-src">${esc(tok.content)}</pre></div>\n`;
  }
  if (lang === 'math' || lang === 'katex' || lang === 'latex' || lang === 'tex') {
    return `<div class="math-d"${line}>${esc(tok.content)}</div>\n`;
  }
  const html = defaultFence(tokens, idx, options, env, self);
  return lang ? html.replace(/^<pre>/, `<pre><span class="code-lang">${esc(lang)}</span>`) : html;
};

// ---- relative images -> local virtual host ----
export function resolveLocalPath(src, dir = baseDir) {
  if (!src) return null;
  let p = src.trim();
  if (/^(https?:|data:|blob:|mailto:|#)/i.test(p)) return null;
  if (/^file:/i.test(p)) p = p.replace(/^file:\/*/i, '');
  p = p.split('#')[0].split('?')[0];
  try { p = decodeURIComponent(p); } catch { /* keep */ }
  p = p.replace(/\//g, '\\');
  if (/^[a-zA-Z]:\\/.test(p) || p.startsWith('\\\\')) return normalizePath(p);
  if (!dir) return null;
  return normalizePath(dir + '\\' + p.replace(/^\\+/, ''));
}

function normalizePath(p) {
  const unc = p.startsWith('\\\\');
  const segs = p.split('\\').filter(Boolean);
  const minLen = unc ? 2 : 1; // \\server\share  or  C:
  const out = [];
  for (const seg of segs) {
    if (seg === '..') { if (out.length > minLen) out.pop(); }
    else if (seg !== '.') out.push(seg);
  }
  return (unc ? '\\\\' : '') + out.join('\\');
}

DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'IMG') {
    const src = node.getAttribute('src');
    const abs = resolveLocalPath(src);
    if (abs) node.setAttribute('src', DOC_HOST + '?p=' + encodeURIComponent(abs));
    node.setAttribute('loading', 'lazy');
  }
});

const PURIFY = {
  FORBID_TAGS: ['style', 'script', 'iframe', 'object', 'embed', 'form', 'link', 'meta', 'base'],
  FORBID_ATTR: ['srcset'],
  ADD_ATTR: ['data-line', 'data-kind'],
  ALLOW_DATA_ATTR: true
};

export function renderMarkdown(text, dir) {
  baseDir = dir || '';
  needHljs = false;
  const env = { slugs: new Map() };
  const html = md.render(text, env);
  return DOMPurify.sanitize(html, PURIFY);
}

// ======================================================================= plugins

/** data-line attributes on block elements -> used for scroll sync. */
function sourceLinePlugin(mdi) {
  mdi.core.ruler.push('source_lines', (state) => {
    for (const tok of state.tokens) {
      if (tok.map && (tok.nesting === 1 || tok.type === 'fence' || tok.type === 'code_block' || tok.type === 'hr' || tok.type === 'math_block')) {
        tok.attrSet('data-line', String(tok.map[0]));
      }
    }
  });
}

/** id attributes for headings (GitHub-like slugs) so #anchor links work. */
function headingIdPlugin(mdi) {
  mdi.core.ruler.push('heading_ids', (state) => {
    const slugs = state.env.slugs || new Map();
    const toks = state.tokens;
    for (let i = 0; i < toks.length; i++) {
      if (toks[i].type !== 'heading_open') continue;
      const inline = toks[i + 1];
      const text = inline && inline.children ? inline.children.filter((c) => c.type === 'text' || c.type === 'code_inline').map((c) => c.content).join('') : '';
      let slug = text.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-') || 'section';
      const n = slugs.get(slug) || 0;
      slugs.set(slug, n + 1);
      if (n) slug += '-' + n;
      toks[i].attrSet('id', slug);
    }
  });
}

/** - [ ] / - [x] task lists */
function taskListPlugin(mdi) {
  const rule = (state) => {
    const toks = state.tokens;
    for (let i = 2; i < toks.length; i++) {
      const tok = toks[i];
      if (tok.type !== 'inline' || toks[i - 1].type !== 'paragraph_open' || toks[i - 2].type !== 'list_item_open') continue;
      const m = /^\[([ xX])\][ \t]/.exec(tok.content);
      if (!m || !tok.children || !tok.children.length) continue;
      const first = tok.children[0];
      if (first.type !== 'text' || !first.content.startsWith(m[0])) continue;
      first.content = first.content.slice(m[0].length);
      const cb = new state.Token('html_inline', '', 0);
      cb.content = `<input type="checkbox" class="task-cb" disabled${m[1] === ' ' ? '' : ' checked'}>`;
      tok.children.unshift(cb);
      toks[i - 2].attrJoin('class', 'task-item');
    }
  };
  try { mdi.core.ruler.after('text_join', 'task_lists', rule); }
  catch { mdi.core.ruler.after('inline', 'task_lists', rule); }
}

/** GitHub alerts: > [!NOTE] / [!TIP] / [!IMPORTANT] / [!WARNING] / [!CAUTION] */
function alertPlugin(mdi) {
  const TITLES = { note: 'Note', tip: 'Tip', important: 'Important', warning: 'Warning', caution: 'Caution' };
  mdi.core.ruler.after('inline', 'gh_alerts', (state) => {
    const toks = state.tokens;
    for (let i = 0; i < toks.length - 2; i++) {
      if (toks[i].type !== 'blockquote_open' || toks[i + 1].type !== 'paragraph_open' || toks[i + 2].type !== 'inline') continue;
      const inline = toks[i + 2];
      const m = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(\n|$)/i.exec(inline.content);
      if (!m) continue;
      const kind = m[1].toLowerCase();
      toks[i].attrJoin('class', 'alert alert-' + kind);
      inline.content = inline.content.slice(m[0].length);
      // drop the marker from the first text child (+ following softbreak)
      const ch = inline.children || [];
      if (ch.length && ch[0].type === 'text') {
        ch[0].content = ch[0].content.replace(/^\[![A-Za-z]+\][ \t]*/, '');
        if (!ch[0].content) { ch.shift(); if (ch.length && ch[0].type === 'softbreak') ch.shift(); }
      }
      const title = new state.Token('html_block', '', 0);
      title.content = `<div class="alert-title">${TITLES[kind]}</div>\n`;
      toks.splice(i + 1, 0, title);
    }
  });
}

/** $inline$, $$display$$ and ```math blocks (rendered later with KaTeX). */
function mathPlugin(mdi) {
  function inline(state, silent) {
    const src = state.src;
    const start = state.pos;
    if (src.charCodeAt(start) !== 0x24 /* $ */) return false;

    if (src.charCodeAt(start + 1) === 0x24) {
      const end = src.indexOf('$$', start + 2);
      if (end < 0 || end === start + 2) return false;
      if (!silent) { const t = state.push('math_inline_display', 'math', 0); t.content = src.slice(start + 2, end); }
      state.pos = end + 2;
      return true;
    }

    const next = src.charCodeAt(start + 1);
    if (!next || next === 0x20 || next === 0x09 || next === 0x0a) return false;
    let end = start + 1;
    for (;;) {
      end = src.indexOf('$', end);
      if (end < 0) return false;
      const prev = src.charCodeAt(end - 1);
      const after = src.charCodeAt(end + 1);
      if (prev === 0x5c /* \ */ || prev === 0x20 || prev === 0x09 || (after >= 0x30 && after <= 0x39)) { end++; continue; }
      break;
    }
    if (!silent) { const t = state.push('math_inline', 'math', 0); t.content = src.slice(start + 1, end); }
    state.pos = end + 1;
    return true;
  }

  function block(state, startLine, endLine, silent) {
    let pos = state.bMarks[startLine] + state.tShift[startLine];
    const max = state.eMarks[startLine];
    if (state.sCount[startLine] - state.blkIndent >= 4) return false;
    if (pos + 2 > max || state.src.slice(pos, pos + 2) !== '$$') return false;
    pos += 2;
    let first = state.src.slice(pos, max);
    let content;
    let next = startLine;
    if (first.trim().length >= 2 && first.trim().endsWith('$$')) {
      content = first.trim().slice(0, -2);
    } else {
      let found = false;
      const lines = first.trim() ? [first] : [];
      for (next = startLine + 1; next < endLine; next++) {
        const s = state.bMarks[next] + state.tShift[next];
        const e = state.eMarks[next];
        const lineText = state.src.slice(s, e);
        if (lineText.trimEnd().endsWith('$$')) {
          const before = lineText.trimEnd().slice(0, -2);
          if (before.trim()) lines.push(before);
          found = true;
          break;
        }
        lines.push(state.src.slice(state.bMarks[next], e));
      }
      if (!found) return false;
      content = lines.join('\n');
    }
    if (silent) return true;
    state.line = next + 1;
    const t = state.push('math_block', 'math', 0);
    t.block = true;
    t.content = content;
    t.map = [startLine, state.line];
    return true;
  }

  mdi.inline.ruler.after('escape', 'math_inline', inline);
  mdi.block.ruler.before('fence', 'math_block', block, { alt: ['paragraph', 'reference', 'blockquote', 'list'] });
  mdi.renderer.rules.math_inline = (t, i) => `<span class="math-i">${esc(t[i].content)}</span>`;
  mdi.renderer.rules.math_inline_display = (t, i) => `<span class="math-i" data-display="1">${esc(t[i].content)}</span>`;
  mdi.renderer.rules.math_block = (t, i) => `<div class="math-d" data-line="${t[i].map ? t[i].map[0] : ''}">${esc(t[i].content)}</div>\n`;
}
