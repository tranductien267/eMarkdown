// CodeMirror 6 editor (loaded lazily the first time edit mode is opened).
import { EditorState, Compartment, EditorSelection } from '@codemirror/state';
import {
  EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection,
  dropCursor, rectangularSelection, crosshairCursor, highlightSpecialChars
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab, undo, redo, selectAll } from '@codemirror/commands';
import {
  search, searchKeymap, openSearchPanel, closeSearchPanel, findNext, findPrevious, gotoLine,
  highlightSelectionMatches, searchPanelOpen
} from '@codemirror/search';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { syntaxHighlighting, defaultHighlightStyle, bracketMatching, indentOnInput } from '@codemirror/language';
import { oneDark } from '@codemirror/theme-one-dark';

export function createEditor(parent, { onDocChanged, onSelection, onScroll }) {
  const wrapC = new Compartment();
  const gutterC = new Compartment();
  const themeC = new Compartment();
  const fontC = new Compartment();
  const phraseC = new Compartment();

  let cfg = { wrap: true, lineNumbers: true, dark: false, font: 'Consolas', sizePt: 11, zoom: 1, phrases: {} };

  const fontStack = (f) => `"${String(f).replace(/"/g, '')}", Consolas, "BIZ UDGothic", "MS Gothic", monospace`;
  const wrapExt = () => (cfg.wrap ? EditorView.lineWrapping : []);
  const gutterExt = () => (cfg.lineNumbers ? [lineNumbers(), highlightActiveLineGutter()] : []);
  const themeExt = () => (cfg.dark ? oneDark : syntaxHighlighting(defaultHighlightStyle, { fallback: true }));
  const fontExt = () => EditorView.theme({
    '&': { fontSize: (cfg.sizePt * cfg.zoom).toFixed(2) + 'pt' },
    '.cm-scroller': { fontFamily: fontStack(cfg.font) }
  });
  const phraseExt = () => EditorState.phrases.of(cfg.phrases || {});

  const listener = EditorView.updateListener.of((u) => {
    if (u.docChanged) onDocChanged(u);
    if (u.docChanged || u.selectionSet) onSelection(u.state);
  });

  function extensions() {
    return [
      highlightSpecialChars(),
      history(),
      drawSelection(),
      dropCursor(),
      EditorState.allowMultipleSelections.of(true),
      indentOnInput(),
      bracketMatching(),
      rectangularSelection(),
      crosshairCursor(),
      highlightActiveLine(),
      highlightSelectionMatches(),
      search({ top: true }),
      markdown({ base: markdownLanguage, addKeymap: true }),
      keymap.of([...defaultKeymap, ...searchKeymap, ...historyKeymap, indentWithTab]),
      EditorView.contentAttributes.of({ spellcheck: 'false', autocorrect: 'off', autocapitalize: 'off' }),
      wrapC.of(wrapExt()),
      gutterC.of(gutterExt()),
      themeC.of(themeExt()),
      fontC.of(fontExt()),
      phraseC.of(phraseExt()),
      listener
    ];
  }

  const view = new EditorView({ state: EditorState.create({ doc: '', extensions: extensions() }), parent });
  view.scrollDOM.addEventListener('scroll', () => onScroll && onScroll(), { passive: true });

  function reconfigure() {
    view.dispatch({
      effects: [
        wrapC.reconfigure(wrapExt()),
        gutterC.reconfigure(gutterExt()),
        themeC.reconfigure(themeExt()),
        fontC.reconfigure(fontExt()),
        phraseC.reconfigure(phraseExt())
      ]
    });
  }

  const api = {
    view,
    createState(text) {
      return EditorState.create({ doc: text, extensions: extensions() });
    },
    setState(state) {
      view.setState(state);
      reconfigure(); // bring the stored state up to date with current settings
    },
    get state() { return view.state; },
    configure(patch) {
      cfg = { ...cfg, ...patch };
      reconfigure();
    },
    getText() { return view.state.doc.toString(); },
    /** Replace the whole document (keeps undo history). */
    replaceAll(text) {
      const cur = view.state.doc.toString();
      if (cur === text) return;
      const head = Math.min(view.state.selection.main.head, text.length);
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text }, selection: EditorSelection.cursor(head) });
    },
    focus() { view.focus(); },
    hasFocus() { return view.hasFocus; },

    undo() { undo(view); view.focus(); },
    redo() { redo(view); view.focus(); },
    selectAll() { selectAll(view); view.focus(); },
    deleteSelection() { view.dispatch(view.state.replaceSelection('')); view.focus(); },
    insertText(s) { view.dispatch(view.state.replaceSelection(s)); view.focus(); },
    cut() { view.focus(); document.execCommand('cut'); },
    copy() { view.focus(); document.execCommand('copy'); },
    async paste() {
      try {
        const s = await navigator.clipboard.readText();
        if (s) api.insertText(s);
      } catch { view.focus(); document.execCommand('paste'); }
    },
    hasSelection() { return view.state.selection.ranges.some((r) => !r.empty); },

    openFind() { openSearchPanel(view); },
    openReplace() {
      openSearchPanel(view);
      setTimeout(() => {
        const sel = view.dom.querySelector('.cm-search input[name=replace]');
        if (sel) { sel.focus(); sel.select(); }
      }, 0);
    },
    closeFind() { if (searchPanelOpen(view.state)) { closeSearchPanel(view); return true; } return false; },
    findNext() { findNext(view); },
    findPrev() { findPrevious(view); },
    gotoLine() { gotoLine(view); },

    cursorInfo(state = view.state) {
      const r = state.selection.main;
      const line = state.doc.lineAt(r.head);
      let selLen = 0;
      for (const rg of state.selection.ranges) selLen += rg.to - rg.from;
      return { line: line.number, col: r.head - line.from + 1, sel: selLen, length: state.doc.length };
    },

    /** first visible (fractional, 0-based) line */
    topLine() {
      const sd = view.scrollDOM;
      const h = sd.getBoundingClientRect().top - view.documentTop;
      const blk = view.lineBlockAtHeight(Math.max(0, h));
      const n = view.state.doc.lineAt(blk.from).number - 1;
      return n + Math.max(0, Math.min(1, (h - blk.top) / Math.max(blk.height, 1)));
    },
    scrollToLine(l) {
      const doc = view.state.doc;
      const n = Math.max(1, Math.min(doc.lines, Math.floor(l) + 1));
      const blk = view.lineBlockAt(doc.line(n).from);
      const sd = view.scrollDOM;
      const docOffset = view.documentTop - sd.getBoundingClientRect().top + sd.scrollTop;
      sd.scrollTop = docOffset + blk.top + (l - Math.floor(l)) * blk.height;
    },
    atBottom() {
      const sd = view.scrollDOM;
      return sd.scrollTop + sd.clientHeight >= sd.scrollHeight - 4;
    },
    getScroll() { return view.scrollDOM.scrollTop; },
    setScroll(v) { view.scrollDOM.scrollTop = v; },
    scrollCursorIntoView() { view.dispatch({ effects: EditorView.scrollIntoView(view.state.selection.main.head, { y: 'center' }) }); }
  };
  return api;
}
