import { call } from './bridge.js';

export const DEFAULTS = {
  lang: 'auto',            // auto | ja | vi | en
  theme: 'system',         // system | light | dark
  windowPerFile: false,    // false = tabs, true = one window per file
  wordWrap: true,
  lineNumbers: true,
  statusBar: true,
  syncScroll: true,
  autoReload: true,
  zoom: 100,               // percent
  fontFamily: 'Consolas',  // editor font (Format > Font)
  fontSize: 11,            // pt
  split: 50,               // editor width in % (edit mode)
  defaultEncoding: 'utf-8',
  defaultEol: 'CRLF',
  recent: []
};

export const settings = { ...DEFAULTS };
const listeners = [];
let saveTimer = 0;

export function loadSettings(raw) {
  let obj = {};
  try { obj = typeof raw === 'string' ? JSON.parse(raw || '{}') : (raw || {}); } catch { obj = {}; }
  for (const k of Object.keys(DEFAULTS)) {
    settings[k] = (obj[k] !== undefined && typeof obj[k] === typeof DEFAULTS[k]) ? obj[k] : (Array.isArray(DEFAULTS[k]) ? [] : DEFAULTS[k]);
  }
  if (!Array.isArray(settings.recent)) settings.recent = [];
}

export function onSettingsChange(fn) { listeners.push(fn); }

export function setSetting(patch, { persist = true, notify = true } = {}) {
  Object.assign(settings, patch);
  if (notify) for (const fn of listeners) fn(patch);
  if (persist) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => call('saveSettings', { json: JSON.stringify(settings) }).catch(() => {}), 300);
  }
}

export function addRecent(path) {
  if (!path) return;
  const list = settings.recent.filter((p) => p.toLowerCase() !== path.toLowerCase());
  list.unshift(path);
  setSetting({ recent: list.slice(0, 12) }, { notify: false });
}
