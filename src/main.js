// eMarkdown – application controller (tabs, modes, files, menus, shortcuts).
import { call, on, postDroppedFiles } from './bridge.js';
import { t, setLang, applyI18n, cmPhrases, getLang, errorText } from './i18n.js';
import { settings, loadSettings, setSetting, onSettingsChange, addRecent } from './settings.js';
import { Preview } from './preview.js';
import { resolveLocalPath, esc } from './markdown.js';
import { showPopup, closePopups, popupKey, popupOpen, createMenuBar, modal, anyModalOpen, toast } from './ui.js';
import { createFindBar } from './findbar.js';

const $ = (id) => document.getElementById(id);
const appEl = $('app');
const tabsEl = $('tabs');
const scrollEl = $('preview-scroll');

const ENCODINGS = [
  ['utf-8', 'UTF-8'], ['utf-8-bom', 'UTF-8 (BOM)'], ['shift_jis', 'Shift-JIS'], ['utf-16le', 'UTF-16 LE'], ['utf-16be', 'UTF-16 BE']
];
const EOLS = [['CRLF', 'Windows (CRLF)'], ['LF', 'Unix (LF)'], ['CR', 'Macintosh (CR)']];
const encLabel = (e) => (ENCODINGS.find((x) => x[0] === e) || [e, e || 'UTF-8'])[1];
const eolLabel = (e) => (EOLS.find((x) => x[0] === e) || [e, 'Windows (CRLF)'])[1];
const MD_EXT = /\.(md|markdown|mdown|mkd|mkdn|txt)$/i;

// ------------------------------------------------------------------ state
let tabs = [];
let active = null;
let mode = 'view';
let editor = null;
let editorLoading = null;
let dark = false;
let version = '';
let untitledCount = 0;
let tabSeq = 0;
let closing = false;
let lastTitle = '';
let menuBar = null;
let dragTab = null;

const preview = new Preview(scrollEl, $('preview'), {
  onLayout: () => { if (mode === 'edit') syncFromEditor(); findBar.refresh(); }
});

const findBar = createFindBar({
  bar: $('findbar'), input: $('find-input'), info: $('find-info'), caseBox: $('find-case'),
  prevBtn: $('find-prev'), nextBtn: $('find-next'), closeBtn: $('find-close'),
  root: $('preview'), scroller: scrollEl
});

// ------------------------------------------------------------------ helpers
const baseName = (p) => (p ? p.split(/[\\/]/).pop() : '');
const dirName = (p) => (p && /[\\/]/.test(p) ? p.replace(/[\\/][^\\/]*$/, '') : '');
const samePath = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const findTab = (p) => tabs.find((x) => samePath(x.path, p));

function makeTab({ path = null, name = null, text = '', encoding = null, eol = null, mtime = 0 } = {}) {
  let nm = name || (path ? baseName(path) : null);
  if (!nm) { untitledCount++; nm = untitledCount === 1 ? t('untitled') : `${t('untitled')} (${untitledCount})`; }
  return {
    id: 't' + (++tabSeq), path, name: nm, text, mtime,
    encoding: encoding || settings.defaultEncoding,
    eol: eol || settings.defaultEol,
    state: null, savedDoc: null, dirty: false, forceDirty: false,
    previewScroll: 0, editorScroll: null, askingReload: false
  };
}

function editorOwns(tab) { return !!(editor && tab === active && tab.state); }
function getText(tab) {
  if (editorOwns(tab)) return editor.state.doc.toString();
  if (tab.state) return tab.state.doc.toString();
  return tab.text;
}
function getLength(tab) {
  if (editorOwns(tab)) return editor.state.doc.length;
  if (tab.state) return tab.state.doc.length;
  return tab.text.length;
}
const isPristine = (tab) => !!tab && !tab.path && !tab.dirty && getLength(tab) === 0;

async function confirmBox(message, kind = 'yesNoCancel', icon = 'question') {
  try { return await call('confirm', { message, kind, icon, title: 'eMarkdown' }); }
  catch { return window.confirm(message) ? 'yes' : 'cancel'; }
}
async function alertBox(message, icon = 'info') {
  try { await call('alert', { message, icon, title: 'eMarkdown' }); } catch { window.alert(message); }
}

// ------------------------------------------------------------------ tabs
function renderTabs() {
  appEl.classList.toggle('single-window', settings.windowPerFile && tabs.length <= 1);
  tabsEl.textContent = '';
  for (const tab of tabs) {
    const el = document.createElement('div');
    el.className = 'tab' + (tab === active ? ' active' : '') + (tab.dirty ? ' is-dirty' : '');
    el.title = tab.path || tab.name;
    el.setAttribute('role', 'tab');
    el.draggable = true;
    el.innerHTML = '<span class="name"></span><span class="dirty"></span><button type="button" class="close" tabindex="-1">\u2715</button>';
    el.querySelector('.name').textContent = tab.name;
    el.querySelector('.close').title = t('tab.close') + ' (Ctrl+W)';

    el.addEventListener('mousedown', (e) => {
      if (e.button === 1) { e.preventDefault(); return; }
      if (e.button === 0 && !e.target.closest('.close')) activateTab(tab);
    });
    el.addEventListener('auxclick', (e) => { if (e.button === 1) { e.preventDefault(); closeTab(tab); } });
    el.querySelector('.close').addEventListener('click', (e) => { e.stopPropagation(); closeTab(tab); });
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); showTabMenu(tab, e.clientX, e.clientY); });
    el.addEventListener('dragstart', (e) => {
      dragTab = tab;
      el.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/x-emd-tab', tab.id);
    });
    el.addEventListener('dragend', () => { dragTab = null; el.classList.remove('dragging'); });
    el.addEventListener('dragover', (e) => { if (dragTab && dragTab !== tab) e.preventDefault(); });
    el.addEventListener('drop', (e) => {
      if (!dragTab || dragTab === tab) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const after = e.clientX > r.left + r.width / 2;
      const moving = dragTab;
      tabs.splice(tabs.indexOf(moving), 1);
      tabs.splice(tabs.indexOf(tab) + (after ? 1 : 0), 0, moving);
      dragTab = null;
      renderTabs();
    });
    tabsEl.appendChild(el);
    if (tab === active) requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  }
}

function stashActive() {
  if (!active) return;
  if (editor && active.state) {
    active.state = editor.state;
    active.editorScroll = editor.getScroll();
  }
  if (mode === 'view') active.previewScroll = scrollEl.scrollTop;
}

function attachEditorState(tab) {
  if (!tab.state) {
    tab.state = editor.createState(tab.text);
    tab.savedDoc = tab.state.doc;
  }
  editor.setState(tab.state);
  const sc = tab.editorScroll;
  if (sc != null) requestAnimationFrame(() => { if (active === tab) editor.setScroll(sc); });
}

function activateTab(tab) {
  if (!tab) return;
  if (active === tab) { renderTabs(); return; }
  stashActive();
  active = tab;
  if (editor) attachEditorState(tab);
  renderTabs();
  updateTitle();
  updateStatus();
  renderPreviewNow({ restoreScroll: true });
}

function cycleTab(dir) {
  if (tabs.length < 2) return;
  const i = tabs.indexOf(active);
  activateTab(tabs[(i + dir + tabs.length) % tabs.length]);
}

function syncOpenPaths() {
  call('setOpenPaths', { paths: tabs.filter((x) => x.path).map((x) => x.path) }).catch(() => {});
}

function newTab() {
  if (settings.windowPerFile && !(tabs.length === 1 && isPristine(tabs[0]))) {
    call('newWindow', { paths: [] }).catch(() => {});
    return;
  }
  let tab = tabs.length === 1 && isPristine(tabs[0]) ? tabs[0] : null;
  if (!tab) { tab = makeTab(); tabs.push(tab); }
  activateTab(tab);
  setMode('edit');
}

/** Ask to save a dirty tab. Returns true when it is OK to discard/close it. */
async function confirmSave(tab) {
  if (!tab.dirty) return true;
  if (active !== tab) activateTab(tab);
  const ans = await confirmBox(t('dlg.saveChanges', { name: tab.name }), 'yesNoCancel', 'warning');
  if (ans === 'yes') return save(tab);
  return ans === 'no';
}

async function closeTab(tab = active, { skipConfirm = false } = {}) {
  if (!tab || !tabs.includes(tab)) return false;
  if (!skipConfirm && !(await confirmSave(tab))) return false;
  const i = tabs.indexOf(tab);
  tabs.splice(i, 1);
  if (active === tab) {
    active = null;
    const next = tabs[i] || tabs[i - 1];
    if (next) activateTab(next);
  }
  if (!tabs.length) {
    if (settings.windowPerFile) { closing = true; call('closeWindow').catch(() => { closing = false; }); return true; }
    const nt = makeTab();
    tabs.push(nt);
    activateTab(nt);
  }
  renderTabs();
  syncOpenPaths();
  return true;
}

async function closeTabs(list) {
  for (const tab of list) { if (!(await closeTab(tab))) return; }
}

function showTabMenu(tab, x, y) {
  const idx = tabs.indexOf(tab);
  showPopup([
    { label: t('tab.close'), key: 'Ctrl+W', action: () => closeTab(tab) },
    { label: t('tab.closeOthers'), disabled: tabs.length < 2, action: () => closeTabs(tabs.filter((x2) => x2 !== tab)) },
    { label: t('tab.closeRight'), disabled: idx >= tabs.length - 1, action: () => closeTabs(tabs.slice(idx + 1)) },
    { sep: true },
    { label: t('tab.copyPath'), disabled: !tab.path, action: () => { navigator.clipboard.writeText(tab.path).then(() => toast(t('copied'))); } },
    { label: t('file.reveal'), disabled: !tab.path, action: () => call('reveal', { path: tab.path }) },
    { label: t('tab.newWindow'), disabled: !tab.path || tab.dirty || tabs.length < 2, action: async () => {
      await call('newWindow', { paths: [tab.path] });
      closeTab(tab, { skipConfirm: true });
    } }
  ], x, y);
}

// ------------------------------------------------------------------ files
function addFileTab(f, { replace = null } = {}) {
  if (f.error) { alertBox(t('dlg.openError', { path: f.path, msg: errorText(f.code, f.error) }), 'error'); return null; }
  const existing = findTab(f.path);
  if (existing) { activateTab(existing); return existing; }
  const tab = makeTab({ path: f.path, name: f.name, text: f.text, encoding: f.encoding, eol: f.eol, mtime: f.mtime });
  const target = replace || (isPristine(active) ? active : null);
  if (target && tabs.includes(target)) {
    tabs.splice(tabs.indexOf(target), 1, tab);
    if (active === target) active = null;
  } else {
    tabs.push(tab);
  }
  addRecent(f.path);
  activateTab(tab);
  syncOpenPaths();
  return tab;
}

async function openOne(path, opts = {}) {
  try {
    const f = await call('readFile', { path });
    return addFileTab(f, opts);
  } catch (e) {
    await alertBox(t('dlg.openError', { path, msg: errorText(e.code, e.message) }), 'error');
    return null;
  }
}

async function openPaths(paths) {
  const list = [];
  for (const p of (paths || []).filter(Boolean)) {
    const ex = findTab(p);
    if (ex) activateTab(ex); else if (!list.some((q) => samePath(q, p))) list.push(p);
  }
  if (!list.length) return null;
  if (settings.windowPerFile) {
    const reuse = !tabs.length || (tabs.length === 1 && isPristine(tabs[0]));
    const first = reuse ? list.shift() : null;
    if (list.length) call('newWindow', { paths: list }).catch(() => {});
    return first ? openOne(first) : null;
  }
  let last = null;
  for (const p of list) last = (await openOne(p)) || last;
  return last;
}

function fileFilter() {
  return `${t('filter.md')} (*.md;*.markdown)|*.md;*.markdown;*.mdown;*.mkd;*.mkdn|${t('filter.txt')} (*.txt)|*.txt|${t('filter.all')} (*.*)|*.*`;
}

async function cmdOpen() {
  const dir = dirName(active && active.path) || dirName(settings.recent[0]);
  const paths = await call('openDialog', { filter: fileFilter(), dir }).catch(() => null);
  if (paths && paths.length) openPaths(paths);
}

async function save(tab = active, { as = false } = {}) {
  if (!tab) return false;
  let path = tab.path;
  if (!path || as) {
    const name = tab.path ? baseName(tab.path) : tab.name.replace(/[\\/:*?"<>|()]/g, '').trim() + '.md';
    path = await call('saveDialog', {
      name, dir: dirName(tab.path) || dirName(settings.recent[0]),
      filter: `${t('filter.md')} (*.md)|*.md|${t('filter.txt')} (*.txt)|*.txt|${t('filter.all')} (*.*)|*.*`
    }).catch(() => null);
    if (!path) return false;
  }
  const text = getText(tab);
  let enc = tab.encoding;
  for (;;) {
    try {
      const r = await call('saveFile', { path, text, encoding: enc, eol: tab.eol || settings.defaultEol });
      const pathChanged = !samePath(tab.path, r.path);
      tab.path = r.path;
      tab.name = r.name;
      tab.encoding = r.encoding;
      tab.mtime = r.mtime;
      tab.forceDirty = false;
      if (editorOwns(tab)) tab.savedDoc = editor.state.doc;
      else if (tab.state) tab.savedDoc = tab.state.doc;
      else tab.text = text;
      tab.dirty = editorOwns(tab) ? !editor.state.doc.eq(tab.savedDoc) : false;
      addRecent(r.path);
      renderTabs(); updateTitle(); updateStatus(); syncOpenPaths();
      if (pathChanged && tab === active) { preview.invalidate(); renderPreviewNow(); }
      toast(t('saved'));
      return true;
    } catch (e) {
      if (e.code === 'encodingLoss') {
        const ans = await confirmBox(t('dlg.encodingLoss', { enc: encLabel(enc) }), 'yesNo', 'warning');
        if (ans === 'yes') { enc = 'utf-8'; continue; }
        return false;
      }
      await alertBox(t('dlg.saveError', { path, msg: errorText(e.code, e.message) }), 'error');
      return false;
    }
  }
}

async function saveAll() {
  for (const tab of tabs.slice()) if (tab.dirty) { if (!(await save(tab))) return; }
}

async function reloadTab(tab = active, { encoding = null, ask = true, quiet = false } = {}) {
  if (!tab || !tab.path) return;
  if (ask && tab.dirty && (await confirmBox(t('dlg.reloadDirty'), 'yesNo', 'warning')) !== 'yes') return;
  let f;
  try { f = await call('readFile', { path: tab.path, encoding }); }
  catch (e) { await alertBox(t('dlg.openError', { path: tab.path, msg: errorText(e.code, e.message) }), 'error'); return; }
  tab.encoding = f.encoding;
  if (f.eol) tab.eol = f.eol;
  tab.mtime = f.mtime;
  tab.forceDirty = false;
  if (editorOwns(tab)) {
    const sc = editor.getScroll();
    editor.replaceAll(f.text);
    tab.savedDoc = editor.state.doc;
    editor.setScroll(sc);
  } else if (tab.state) {
    tab.state = tab.state.update({ changes: { from: 0, to: tab.state.doc.length, insert: f.text } }).state;
    tab.savedDoc = tab.state.doc;
  } else {
    tab.text = f.text;
  }
  tab.dirty = false;
  renderTabs(); updateTitle(); updateStatus();
  if (tab === active) renderPreviewNow();
  if (!quiet) toast(t('reloaded'));
}

function setTabEncoding(enc) {
  if (!active || active.encoding === enc) return;
  active.encoding = enc;
  active.forceDirty = true;
  active.dirty = true;
  renderTabs(); updateTitle(); updateStatus();
}
function setTabEol(eol) {
  if (!active || active.eol === eol) return;
  active.eol = eol;
  active.forceDirty = true;
  active.dirty = true;
  renderTabs(); updateTitle(); updateStatus();
}

async function handleRequestClose() {
  if (closing) return;
  closing = true;
  try {
    for (const tab of tabs.filter((x) => x.dirty)) {
      if (!(await confirmSave(tab))) { closing = false; return; }
    }
    await call('closeWindow');
  } catch { closing = false; }
}

// ------------------------------------------------------------------ preview
let pvTimer = 0;
function emptyHtml() {
  return `<div class="empty-hint"><img src="icon.png" alt=""><div><b>${esc(t('empty.title'))}</b></div><div>${t('empty.body')}</div></div>`;
}

function schedulePreview() {
  clearTimeout(pvTimer);
  const len = active ? getLength(active) : 0;
  pvTimer = setTimeout(() => renderPreviewNow(), len > 300000 ? 800 : len > 50000 ? 350 : 150);
}

function renderPreviewNow({ restoreScroll = false } = {}) {
  clearTimeout(pvTimer);
  if (!active) return;
  const tab = active;
  const p = preview.render(getText(tab), { dir: dirName(tab.path), dark, docId: tab.id, emptyHtml: emptyHtml() });
  if (restoreScroll) {
    if (mode === 'view') {
      const want = tab.previewScroll || 0;
      scrollEl.scrollTop = want;
      const got = scrollEl.scrollTop;
      p.then(() => { if (active === tab && mode === 'view' && Math.abs(scrollEl.scrollTop - got) < 2) scrollEl.scrollTop = want; });
    } else {
      requestAnimationFrame(syncFromEditor);
    }
  }
  p.then(() => { if (active === tab) findBar.refresh(); });
}

function scrollToAnchor(id) {
  if (!id) return;
  let el = null;
  try { el = $('preview').querySelector('#' + CSS.escape(id)); } catch { el = null; }
  if (!el) el = $('preview').querySelector(`[name="${CSS.escape(id)}"]`);
  if (el) el.scrollIntoView({ block: 'start' });
}

$('preview').addEventListener('click', async (e) => {
  const copyBtn = e.target.closest('.code-copy');
  if (copyBtn) {
    const code = copyBtn.parentElement.querySelector('code');
    if (code) navigator.clipboard.writeText(code.innerText).then(() => toast(t('copied')));
    return;
  }
  const a = e.target.closest('a');
  if (!a) return;
  e.preventDefault();
  const href = a.getAttribute('href') || '';
  if (!href) return;
  if (href.startsWith('#')) { scrollToAnchor(decodeURIComponent(href.slice(1))); return; }
  if (/^(https?:|mailto:)/i.test(href)) {
    call('openExternal', { url: href, confirm: t('dlg.openLink', { url: href }) }).catch(() => {});
    return;
  }
  const abs = resolveLocalPath(href, dirName(active && active.path));
  if (!abs) return;
  const hash = href.includes('#') ? decodeURIComponent(href.slice(href.indexOf('#') + 1)) : '';
  if (MD_EXT.test(abs)) {
    const tab = await openPaths([abs]);
    if (tab && hash) setTimeout(() => scrollToAnchor(hash), 250);
  } else {
    call('reveal', { path: abs }).catch(() => {});
  }
});

// ------------------------------------------------------------------ editor & modes
async function ensureEditor() {
  if (editor) return editor;
  editorLoading ||= import('./editor.js').then((mod) => {
    editor = mod.createEditor($('editor-pane'), { onDocChanged, onSelection, onScroll: syncFromEditor });
    applyEditorConfig();
    if (active) attachEditorState(active);
    return editor;
  });
  return editorLoading;
}

function applyEditorConfig() {
  if (!editor) return;
  editor.configure({
    wrap: settings.wordWrap, lineNumbers: settings.lineNumbers, dark,
    font: settings.fontFamily, sizePt: settings.fontSize, zoom: settings.zoom / 100, phrases: cmPhrases()
  });
}

function onDocChanged(u) {
  const tab = active;
  if (!tab) return;
  const was = tab.dirty;
  tab.dirty = tab.forceDirty || !tab.savedDoc || !u.state.doc.eq(tab.savedDoc);
  if (was !== tab.dirty) { renderTabs(); updateTitle(); }
  schedulePreview();
}

let statusRaf = 0;
function onSelection() {
  if (statusRaf) return;
  statusRaf = requestAnimationFrame(() => { statusRaf = 0; updateStatus(); });
}

async function setMode(m) {
  if (m === mode) { if (m === 'edit' && editor) editor.focus(); return; }
  if (m === 'edit') await ensureEditor();
  let line = 0;
  if (m === 'edit') line = preview.lineForTop(scrollEl.scrollTop);
  else if (editor) line = editor.topLine();
  if (active && mode === 'view') active.previewScroll = scrollEl.scrollTop;

  mode = m;
  appEl.classList.toggle('mode-edit', m === 'edit');
  appEl.classList.toggle('mode-view', m === 'view');
  $('btn-view').classList.toggle('on', m === 'view');
  $('btn-edit').classList.toggle('on', m === 'edit');
  findBar.close();
  preview.map = null;

  if (m === 'edit') {
    editor.view.requestMeasure();
    requestAnimationFrame(() => {
      editor.scrollToLine(line);
      lockSync('editor');
      scrollEl.scrollTop = preview.topForLine(line);
      editor.focus();
    });
  } else {
    renderPreviewNow();
    requestAnimationFrame(() => { preview.map = null; scrollEl.scrollTop = preview.topForLine(line); });
  }
  updateStatus();
}

// scroll sync
let syncLock = '';
let syncTimer = 0;
function lockSync(who) {
  syncLock = who;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => { syncLock = ''; }, 120);
}
function syncFromEditor() {
  if (!editor || mode !== 'edit' || !settings.syncScroll || syncLock === 'preview') return;
  lockSync('editor');
  scrollEl.scrollTop = editor.atBottom() ? scrollEl.scrollHeight : preview.topForLine(editor.topLine());
}
scrollEl.addEventListener('scroll', () => {
  if (mode === 'view') { if (active) active.previewScroll = scrollEl.scrollTop; return; }
  if (!editor || !settings.syncScroll || syncLock === 'editor') return;
  lockSync('preview');
  if (scrollEl.scrollTop + scrollEl.clientHeight >= scrollEl.scrollHeight - 4) editor.setScroll(1e9);
  else editor.scrollToLine(preview.lineForTop(scrollEl.scrollTop));
}, { passive: true });

// splitter
(() => {
  const sp = $('splitter');
  let cur = settings.split;
  sp.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sp.setPointerCapture(e.pointerId);
    sp.classList.add('drag');
    document.body.classList.add('resizing');
    const rect = $('main').getBoundingClientRect();
    const move = (ev) => {
      cur = Math.min(85, Math.max(15, ((ev.clientX - rect.left) / rect.width) * 100));
      document.documentElement.style.setProperty('--split', cur.toFixed(2) + '%');
    };
    const up = () => {
      sp.removeEventListener('pointermove', move);
      sp.classList.remove('drag');
      document.body.classList.remove('resizing');
      preview.map = null;
      setSetting({ split: Math.round(cur) }, { notify: false });
    };
    sp.addEventListener('pointermove', move);
    sp.addEventListener('pointerup', up, { once: true });
    sp.addEventListener('lostpointercapture', up, { once: true });
  });
  sp.addEventListener('dblclick', () => {
    document.documentElement.style.setProperty('--split', '50%');
    setSetting({ split: 50 }, { notify: false });
  });
})();

// ------------------------------------------------------------------ status bar & title
function updateTitle() {
  const title = active ? `${active.dirty ? '*' : ''}${active.name} - eMarkdown` : 'eMarkdown';
  if (title === lastTitle) return;
  lastTitle = title;
  document.title = title;
  call('setTitle', { title }).catch(() => {});
}

function updateStatus() {
  const tab = active;
  if (!tab) return;
  if (mode === 'edit' && editor) {
    const c = editor.cursorInfo();
    $('st-pos').textContent = t('status.pos', { l: c.line, c: c.col }) + (c.sel ? ' ' + t('status.sel', { n: c.sel.toLocaleString() }) : '');
  } else {
    $('st-pos').textContent = t('status.viewMode');
  }
  $('st-chars').textContent = t('status.chars', { n: getLength(tab).toLocaleString() });
  $('st-zoom').textContent = settings.zoom + '%';
  $('st-eol').textContent = eolLabel(tab.eol);
  $('st-enc').textContent = encLabel(tab.encoding);
}

function popupAt(el, items) {
  const r = el.getBoundingClientRect();
  const pop = showPopup(items, r.left, r.top);
  const h = pop.offsetHeight;
  pop.style.top = Math.max(4, r.top - h - 4) + 'px';
}

$('st-enc').addEventListener('click', (e) => popupAt(e.currentTarget, encodingItems(true)));
$('st-eol').addEventListener('click', (e) => popupAt(e.currentTarget, eolItems()));
$('st-zoom').addEventListener('click', (e) => popupAt(e.currentTarget,
  [50, 75, 100, 125, 150, 200, 300].map((z) => ({ label: z + '%', checked: settings.zoom === z, action: () => setZoom(z) }))));

function encodingItems(withReopen) {
  const items = ENCODINGS.map(([v, l]) => ({ label: l, checked: active && active.encoding === v, action: () => setTabEncoding(v) }));
  if (withReopen && active && active.path) {
    items.push({ sep: true }, { label: t('file.reopenEnc'), submenu: reopenItems });
  }
  return items;
}
function reopenItems() {
  return ENCODINGS.map(([v, l]) => ({ label: l, action: () => reloadTab(active, { encoding: v }) }));
}
function eolItems() {
  return EOLS.map(([v, l]) => ({ label: l, checked: active && active.eol === v, action: () => setTabEol(v) }));
}

// ------------------------------------------------------------------ zoom / theme / settings
function setZoom(z) {
  z = Math.max(25, Math.min(500, Math.round(z)));
  setSetting({ zoom: z });
}
const zoomBy = (d) => setZoom(settings.zoom + d);

const mq = window.matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const d = settings.theme === 'dark' || (settings.theme === 'system' && mq.matches);
  const changed = d !== dark;
  dark = d;
  document.documentElement.dataset.theme = d ? 'dark' : 'light';
  call('setDarkTitle', { dark: d }).catch(() => {});
  applyEditorConfig();
  if (changed && active) renderPreviewNow();
}
mq.addEventListener('change', () => { if (settings.theme === 'system') applyTheme(); });

function applyAllSettings() {
  setLang(settings.lang === 'auto' ? null : settings.lang);
  applyI18n();
  if (menuBar) menuBar.relabel();
  const root = document.documentElement.style;
  root.setProperty('--zoom', String(settings.zoom / 100));
  root.setProperty('--split', settings.split + '%');
  appEl.classList.toggle('no-status', !settings.statusBar);
  $('tab-new').title = t('file.newTab') + ' (Ctrl+T)';
  $('find-input').placeholder = t('find.placeholder');
  applyTheme();
  applyEditorConfig();
  renderTabs();
  updateStatus();
  lastTitle = '';
  updateTitle();
}

onSettingsChange((patch) => {
  const keys = Object.keys(patch);
  if (keys.includes('lang')) { applyAllSettings(); preview.invalidate(); renderPreviewNow(); return; }
  if (keys.includes('theme')) applyTheme();
  if (keys.includes('zoom')) {
    document.documentElement.style.setProperty('--zoom', String(settings.zoom / 100));
    preview.map = null;
    updateStatus();
  }
  if (keys.some((k) => ['wordWrap', 'lineNumbers', 'fontFamily', 'fontSize', 'zoom'].includes(k))) applyEditorConfig();
  if (keys.includes('statusBar')) appEl.classList.toggle('no-status', !settings.statusBar);
  if (keys.includes('windowPerFile')) renderTabs();
  if (keys.includes('syncScroll') && settings.syncScroll) syncFromEditor();
});

async function chooseFont() {
  const r = await call('fontDialog', { family: settings.fontFamily, size: settings.fontSize }).catch(() => null);
  if (r) setSetting({ fontFamily: r.family, fontSize: r.size });
}

function insertDate() {
  if (!editor || mode !== 'edit') return;
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  editor.insertText(`${p(d.getHours())}:${p(d.getMinutes())} ${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())}`);
}

async function setAsDefaultApp() {
  try {
    await call('registerAssoc');
    await alertBox(t('dlg.setDefault'), 'info');
    await call('openDefaultApps');
  } catch (e) { alertBox(errorText(e.code, e.message), 'error'); }
}

// ------------------------------------------------------------------ dialogs
function row(label, control, desc) {
  const r = document.createElement('div');
  r.className = 'dlg-row';
  const l = document.createElement('div');
  l.innerHTML = `<div>${esc(label)}</div>` + (desc ? `<div class="desc">${esc(desc)}</div>` : '');
  r.append(l, control);
  return r;
}
function select(options, value, onChange) {
  const s = document.createElement('select');
  for (const [v, l] of options) { const o = document.createElement('option'); o.value = v; o.textContent = l; s.appendChild(o); }
  s.value = value;
  s.addEventListener('change', () => onChange(s.value));
  return s;
}
function checkbox(value, onChange) {
  const c = document.createElement('input');
  c.type = 'checkbox';
  c.checked = !!value;
  c.addEventListener('change', () => onChange(c.checked));
  return c;
}

function openSettings() {
  const body = document.createElement('div');
  body.append(
    row(t('set.lang'), select([['auto', t('set.langAuto')], ['ja', '日本語'], ['vi', 'Tiếng Việt'], ['en', 'English']], settings.lang, (v) => setSetting({ lang: v }))),
    row(t('set.theme'), select([['system', t('view.themeSystem')], ['light', t('view.themeLight')], ['dark', t('view.themeDark')]], settings.theme, (v) => setSetting({ theme: v }))),
    row(t('set.openMode'), select([['tabs', t('set.openTabs')], ['windows', t('set.openWindows')]], settings.windowPerFile ? 'windows' : 'tabs', (v) => setSetting({ windowPerFile: v === 'windows' })), t('set.openModeDesc')),
    row(t('set.wordWrap'), checkbox(settings.wordWrap, (v) => setSetting({ wordWrap: v }))),
    row(t('set.lineNumbers'), checkbox(settings.lineNumbers, (v) => setSetting({ lineNumbers: v }))),
    row(t('set.syncScroll'), checkbox(settings.syncScroll, (v) => setSetting({ syncScroll: v }))),
    row(t('set.autoReload'), checkbox(settings.autoReload, (v) => setSetting({ autoReload: v })), t('set.autoReloadDesc')),
    row(t('set.defEnc'), select(ENCODINGS, settings.defaultEncoding, (v) => setSetting({ defaultEncoding: v }))),
    row(t('set.defEol'), select(EOLS, settings.defaultEol, (v) => setSetting({ defaultEol: v })))
  );
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn';
  btn.textContent = t('set.defaultAppBtn');
  btn.addEventListener('click', setAsDefaultApp);
  body.append(row(t('set.defaultApp'), btn));
  modal({ title: t('set.title'), body, buttons: [{ label: t('set.close'), value: 'close', primary: true }] });
}

function openAbout() {
  const body = `
    <div class="about-logo"><img src="icon.png" alt="">
      <div><div style="font-size:18px;font-weight:600">eMarkdown</div><div>Version ${esc(version)}</div>
      <div class="desc" style="color:var(--fg2)">${esc(t('about.desc'))}</div></div></div>
    <p>${esc(t('about.offline'))}</p>
    <div class="about-libs"><b>${esc(t('about.libs'))}</b><br>
      Microsoft Edge WebView2 · CodeMirror 6 · markdown-it · DOMPurify · Mermaid · Graphviz (viz.js) · KaTeX · highlight.js<br>
      (THIRD-PARTY-NOTICES.txt)</div>`;
  modal({ title: t('help.about'), body, buttons: [{ label: t('ok'), value: 'ok', primary: true }] });
}

function openShortcuts() {
  const rows = [
    ['Ctrl+E', t('view.editMode')], ['Ctrl+T / Ctrl+N', t('file.newTab')], ['Ctrl+Shift+N', t('file.newWindow')],
    ['Ctrl+O', t('file.open')], ['Ctrl+S', t('file.save')], ['Ctrl+Shift+S', t('file.saveAs')], ['Ctrl+Alt+S', t('file.saveAll')],
    ['Ctrl+W', t('file.closeTab')], ['Ctrl+Tab / Ctrl+Shift+Tab', 'Tab ⇆'], ['Ctrl+P', t('file.print')],
    ['Ctrl+F', t('edit.find')], ['F3 / Shift+F3', `${t('edit.findNext')} / ${t('edit.findPrev')}`], ['Ctrl+H', t('edit.replace')],
    ['Ctrl+G', t('edit.goto')], ['F5', `${t('edit.timeDate')} (${t('mode.edit')}) / ${t('file.reload')} (${t('mode.view')})`],
    ['Ctrl + / Ctrl - / Ctrl+0', `${t('view.zoomIn')} / ${t('view.zoomOut')} / ${t('view.zoomReset')}`], ['Ctrl+Wheel', t('view.zoom')],
    ['F11', t('view.fullscreen')], ['Ctrl+,', t('view.settings')], ['Alt+F / E / O / V / H', 'Menu']
  ];
  const body = '<table class="kbd-table">' + rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('') + '</table>';
  modal({ title: t('sc.title'), body, buttons: [{ label: t('ok'), value: 'ok', primary: true }] });
}

// ------------------------------------------------------------------ commands
const edit = () => mode === 'edit' && editor;

async function cmdFind() {
  if (edit()) editor.openFind(); else findBar.open();
}
async function cmdReplace() { await setMode('edit'); editor.openReplace(); }
async function cmdGoto() { await setMode('edit'); editor.gotoLine(); }
function cmdFindNext(dir) {
  if (edit()) { if (dir > 0) editor.findNext(); else editor.findPrev(); return; }
  if (!findBar.isOpen() && !findBar.hasQuery()) { findBar.open(); return; }
  if (!findBar.isOpen()) findBar.open();
  findBar.step(dir);
}
function selectPreview() {
  const r = document.createRange();
  r.selectNodeContents($('preview'));
  const s = window.getSelection();
  s.removeAllRanges();
  s.addRange(r);
}
function cmdCopy() { if (edit() && editor.hasFocus()) editor.copy(); else document.execCommand('copy'); }

// ------------------------------------------------------------------ menus
function buildMenus() {
  const recentItems = () => {
    const list = settings.recent.slice(0, 12);
    if (!list.length) return [{ label: t('file.recentEmpty'), disabled: true }];
    return [
      ...list.map((p, i) => ({ label: `${i + 1}  ${baseName(p)}`, key: dirName(p).split(/[\\/]/).pop(), title: p, action: () => openPaths([p]) })),
      { sep: true },
      { label: t('file.clearRecent'), action: () => setSetting({ recent: [] }, { notify: false }) }
    ];
  };

  menuBar = createMenuBar($('menubar'), [
    {
      id: 'file', accel: 'f', label: () => t('menu.file'), items: () => [
        { label: t('file.newTab'), key: 'Ctrl+T', action: newTab },
        { label: t('file.newWindow'), key: 'Ctrl+Shift+N', action: () => call('newWindow', { paths: [] }) },
        { label: t('file.open'), key: 'Ctrl+O', action: cmdOpen },
        { label: t('file.recent'), submenu: recentItems },
        { sep: true },
        { label: t('file.save'), key: 'Ctrl+S', action: () => save() },
        { label: t('file.saveAs'), key: 'Ctrl+Shift+S', action: () => save(active, { as: true }) },
        { label: t('file.saveAll'), key: 'Ctrl+Alt+S', disabled: !tabs.some((x) => x.dirty), action: saveAll },
        { sep: true },
        { label: t('file.reload'), key: mode === 'view' ? 'F5' : '', disabled: !(active && active.path), action: () => reloadTab(active) },
        { label: t('file.reopenEnc'), disabled: !(active && active.path), submenu: reopenItems },
        { label: t('file.reveal'), disabled: !(active && active.path), action: () => call('reveal', { path: active.path }) },
        { sep: true },
        { label: t('file.print'), key: 'Ctrl+P', action: () => call('print') },
        { sep: true },
        { label: t('file.closeTab'), key: 'Ctrl+W', action: () => closeTab() },
        { label: t('file.closeWindow'), key: 'Alt+F4', action: handleRequestClose }
      ]
    },
    {
      id: 'edit', accel: 'e', label: () => t('menu.edit'), items: () => {
        const e = !!edit();
        return [
          { label: t('edit.undo'), key: 'Ctrl+Z', disabled: !e, action: () => editor.undo() },
          { label: t('edit.redo'), key: 'Ctrl+Y', disabled: !e, action: () => editor.redo() },
          { sep: true },
          { label: t('edit.cut'), key: 'Ctrl+X', disabled: !e, action: () => editor.cut() },
          { label: t('edit.copy'), key: 'Ctrl+C', action: cmdCopy },
          { label: t('edit.paste'), key: 'Ctrl+V', disabled: !e, action: () => editor.paste() },
          { label: t('edit.delete'), key: 'Del', disabled: !e, action: () => editor.deleteSelection() },
          { sep: true },
          { label: t('edit.find'), key: 'Ctrl+F', action: cmdFind },
          { label: t('edit.findNext'), key: 'F3', action: () => cmdFindNext(1) },
          { label: t('edit.findPrev'), key: 'Shift+F3', action: () => cmdFindNext(-1) },
          { label: t('edit.replace'), key: 'Ctrl+H', action: cmdReplace },
          { label: t('edit.goto'), key: 'Ctrl+G', action: cmdGoto },
          { sep: true },
          { label: t('edit.selectAll'), key: 'Ctrl+A', action: () => (e ? editor.selectAll() : selectPreview()) },
          { label: t('edit.timeDate'), key: 'F5', disabled: !e, action: insertDate }
        ];
      }
    },
    {
      id: 'format', accel: 'o', label: () => t('menu.format'), items: () => [
        { label: t('format.wordWrap'), checked: settings.wordWrap, action: () => setSetting({ wordWrap: !settings.wordWrap }) },
        { label: t('format.font'), action: chooseFont },
        { sep: true },
        { label: t('format.encoding'), submenu: () => encodingItems(false) },
        { label: t('file.reopenEnc'), disabled: !(active && active.path), submenu: reopenItems },
        { label: t('format.eol'), submenu: eolItems }
      ]
    },
    {
      id: 'view', accel: 'v', label: () => t('menu.view'), items: () => [
        { label: t('view.editMode'), key: 'Ctrl+E', checked: mode === 'edit', action: () => setMode(mode === 'edit' ? 'view' : 'edit') },
        { sep: true },
        { label: t('view.zoom'), submenu: () => [
          { label: t('view.zoomIn'), key: 'Ctrl+Plus', action: () => zoomBy(10) },
          { label: t('view.zoomOut'), key: 'Ctrl+Minus', action: () => zoomBy(-10) },
          { label: t('view.zoomReset'), key: 'Ctrl+0', action: () => setZoom(100) }
        ] },
        { label: t('view.statusBar'), checked: settings.statusBar, action: () => setSetting({ statusBar: !settings.statusBar }) },
        { label: t('view.lineNumbers'), checked: settings.lineNumbers, action: () => setSetting({ lineNumbers: !settings.lineNumbers }) },
        { label: t('view.syncScroll'), checked: settings.syncScroll, action: () => setSetting({ syncScroll: !settings.syncScroll }) },
        { label: t('view.theme'), submenu: () => [
          { label: t('view.themeSystem'), checked: settings.theme === 'system', action: () => setSetting({ theme: 'system' }) },
          { label: t('view.themeLight'), checked: settings.theme === 'light', action: () => setSetting({ theme: 'light' }) },
          { label: t('view.themeDark'), checked: settings.theme === 'dark', action: () => setSetting({ theme: 'dark' }) }
        ] },
        // Language names are always shown in their own language; "(Language)" lets a user
        // who cannot read the current UI language still find this menu.
        { label: t('set.lang') + (getLang() === 'en' ? '' : ' (Language)'), submenu: () => [
          { label: t('set.langAuto'), checked: settings.lang === 'auto', action: () => setSetting({ lang: 'auto' }) },
          { sep: true },
          ...[['ja', '日本語'], ['vi', 'Tiếng Việt'], ['en', 'English']].map(([code, name]) =>
            ({ label: name, checked: settings.lang === code, action: () => setSetting({ lang: code }) }))
        ] },
        { label: t('view.fullscreen'), key: 'F11', action: () => call('toggleFullscreen') },
        { sep: true },
        { label: t('view.settings'), key: 'Ctrl+,', action: openSettings }
      ]
    },
    {
      id: 'help', accel: 'h', label: () => t('menu.help'), items: () => [
        { label: t('help.shortcuts'), action: openShortcuts },
        { label: t('help.setDefault'), action: setAsDefaultApp },
        { sep: true },
        { label: t('help.about'), action: openAbout }
      ]
    }
  ]);
}

// ------------------------------------------------------------------ keyboard
const KEYMAP = {
  'Ctrl+N': newTab, 'Ctrl+T': newTab,
  'Ctrl+Shift+N': () => call('newWindow', { paths: [] }),
  'Ctrl+O': cmdOpen,
  'Ctrl+S': () => save(),
  'Ctrl+Shift+S': () => save(active, { as: true }),
  'Ctrl+Alt+S': saveAll,
  'Ctrl+P': () => call('print'),
  'Ctrl+W': () => closeTab(), 'Ctrl+F4': () => closeTab(),
  'Ctrl+Tab': () => cycleTab(1), 'Ctrl+Shift+Tab': () => cycleTab(-1),
  'Ctrl+PageDown': () => cycleTab(1), 'Ctrl+PageUp': () => cycleTab(-1),
  'Ctrl+E': () => setMode(mode === 'edit' ? 'view' : 'edit'),
  'Ctrl+F': cmdFind, 'Ctrl+H': cmdReplace, 'Ctrl+G': cmdGoto,
  'F3': () => cmdFindNext(1), 'Shift+F3': () => cmdFindNext(-1),
  'F5': () => { if (edit()) insertDate(); else reloadTab(active); },
  'Ctrl++': () => zoomBy(10), 'Ctrl+Shift++': () => zoomBy(10), 'Ctrl+=': () => zoomBy(10), 'Ctrl+Shift+=': () => zoomBy(10),
  'Ctrl+;': () => zoomBy(10), 'Ctrl+Shift+;': () => zoomBy(10),
  'Ctrl+-': () => zoomBy(-10), 'Ctrl+Shift+-': () => zoomBy(-10), 'Ctrl+_': () => zoomBy(-10),
  'Ctrl+0': () => setZoom(100),
  'Ctrl+,': openSettings,
  'F11': () => call('toggleFullscreen'),
  'Ctrl+Shift+I': () => call('devtools'),
  'Ctrl+A': () => { if (edit() && editor.hasFocus()) return false; if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return false; selectPreview(); return true; },
  'Escape': () => findBar.close() || false
};

function comboOf(e) {
  let k = e.key;
  if (k === ' ') k = 'Space';
  else if (k.length === 1) k = k.toUpperCase();
  return (e.ctrlKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey ? 'Shift+' : '') + k;
}

let altAlone = false;
window.addEventListener('keydown', (e) => {
  if (e.isComposing || e.keyCode === 229) return;
  altAlone = e.key === 'Alt';
  if (popupOpen()) {
    if (popupKey(e)) { e.preventDefault(); e.stopPropagation(); }
    return;
  }
  if (anyModalOpen()) return;
  if (e.altKey && !e.ctrlKey && !e.shiftKey && e.key.length === 1 && menuBar && menuBar.openByAccel(e.key)) {
    e.preventDefault(); e.stopPropagation(); return;
  }
  const fn = KEYMAP[comboOf(e)];
  if (!fn) return;
  const r = fn(e);
  if (r !== false) { e.preventDefault(); e.stopPropagation(); }
}, true);
window.addEventListener('keyup', (e) => {
  if (e.key === 'Alt' && altAlone && !popupOpen() && !anyModalOpen() && menuBar) { e.preventDefault(); menuBar.open('file'); }
  altAlone = false;
}, true);
window.addEventListener('blur', () => { altAlone = false; });
window.addEventListener('wheel', (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  zoomBy(e.deltaY < 0 ? 10 : -10);
}, { passive: false });

// ------------------------------------------------------------------ drag & drop of files
let dragDepth = 0;
const hasFiles = (e) => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
document.addEventListener('dragenter', (e) => { if (hasFiles(e)) { dragDepth++; $('drop-hint').hidden = false; } }, true);
document.addEventListener('dragleave', (e) => {
  if (!hasFiles(e)) return;
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) $('drop-hint').hidden = true;
}, true);
document.addEventListener('dragover', (e) => { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }, true);
document.addEventListener('drop', (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  e.stopPropagation();
  dragDepth = 0;
  $('drop-hint').hidden = true;
  const files = Array.from(e.dataTransfer.files || []);
  if (files.length) postDroppedFiles(files);
}, true);

// ------------------------------------------------------------------ host events
on('openFiles', ({ paths }) => openPaths(paths || []));
on('requestClose', () => { call('closeAck').catch(() => {}); handleRequestClose(); });
on('settingsChanged', ({ settings: raw }) => {
  const prevLang = settings.lang;
  loadSettings(raw);
  applyAllSettings();
  if (prevLang !== settings.lang) { preview.invalidate(); renderPreviewNow(); }
});
on('fileChanged', async ({ path }) => {
  const tab = findTab(path);
  if (!tab || tab.askingReload) return;
  if (!tab.dirty && settings.autoReload) { await reloadTab(tab, { ask: false, quiet: true }); return; }
  tab.askingReload = true;
  try {
    const ans = await confirmBox(t(tab.dirty ? 'dlg.fileChangedDirty' : 'dlg.fileChanged', { name: tab.name }), 'yesNo', 'question');
    if (ans === 'yes') await reloadTab(tab, { ask: false });
  } finally { tab.askingReload = false; }
});

// mode buttons / new tab button
$('btn-view').addEventListener('click', () => setMode('view'));
$('btn-edit').addEventListener('click', () => setMode('edit'));
$('tab-new').addEventListener('click', newTab);
$('tabbar').addEventListener('dblclick', (e) => { if (e.target === $('tabbar') || e.target === tabsEl) newTab(); });

// ------------------------------------------------------------------ boot
async function boot() {
  let init;
  try {
    init = await call('ready');
  } catch {
    init = { settings: '{}', files: [], version: 'dev' }; // opened in a normal browser (development)
  }
  loadSettings(init.settings);
  version = init.version || '';
  setLang(settings.lang === 'auto' ? null : settings.lang);
  buildMenus();
  applyAllSettings();

  for (const f of init.files || []) addFileTab(f);
  if (!tabs.length) { const tab = makeTab(); tabs.push(tab); activateTab(tab); }
  syncOpenPaths();
  document.documentElement.lang = getLang();
}

boot();
