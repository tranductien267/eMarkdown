// Checks the UI translations in src/i18n.js. Run by build.bat before bundling; exits 1 on errors.
//  errors  : a key missing in one language, different {placeholders} between languages,
//            a key used in src/ or web/index.html that is not defined
//  warnings: a key that is defined but never used
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { STRINGS, CM_PHRASES } = await import(pathToFileURL(path.join(root, 'src', 'i18n.js')).href);

// Keys built at run time ('err.' + code in errorText), so they never appear as literals.
const DYNAMIC_PREFIXES = ['err.'];

const errors = [];
const warnings = [];
const langs = Object.keys(STRINGS);
const placeholders = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

// 1. every language has every key, with the same placeholders
const allKeys = new Set(langs.flatMap((l) => Object.keys(STRINGS[l])));
for (const key of allKeys) {
  const missing = langs.filter((l) => !(key in STRINGS[l]));
  if (missing.length) { errors.push(`"${key}" is missing in: ${missing.join(', ')}`); continue; }
  const ph = langs.map((l) => placeholders(STRINGS[l][key]));
  if (new Set(ph).size > 1) errors.push(`"${key}" has different placeholders: ` + langs.map((l, i) => `${l}={${ph[i]}}`).join(' '));
  for (const l of langs) if (!String(STRINGS[l][key]).trim()) errors.push(`"${key}" is empty in ${l}`);
}

// CodeMirror phrases: English is CodeMirror's built-in text, so only the translated languages are compared.
const cmLangs = Object.keys(CM_PHRASES).filter((l) => Object.keys(CM_PHRASES[l]).length > 0);
const cmKeys = new Set(cmLangs.flatMap((l) => Object.keys(CM_PHRASES[l])));
for (const key of cmKeys) {
  const missing = cmLangs.filter((l) => !(key in CM_PHRASES[l]));
  if (missing.length) errors.push(`CodeMirror phrase "${key}" is missing in: ${missing.join(', ')}`);
}

// 2. keys used in the code exist. A "used key" is any string literal whose first segment is a
//    known namespace (menu., file., dlg., ...), which also catches t(cond ? 'a.b' : 'a.c').
const namespaces = new Set([...allKeys].map((k) => k.split('.')[0]));
const sources = [];
for (const f of await readdir(path.join(root, 'src'))) {
  if (f.endsWith('.js') && f !== 'i18n.js') sources.push(['src/' + f, await readFile(path.join(root, 'src', f), 'utf8')]);
}
sources.push(['web/index.html', await readFile(path.join(root, 'web', 'index.html'), 'utf8')]);

const used = new Set();
for (const [file, text] of sources) {
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    for (const m of line.matchAll(/(['"`])([a-z][a-zA-Z0-9]*\.[a-zA-Z0-9.]+)\1/g)) {
      const key = m[2];
      if (!namespaces.has(key.split('.')[0])) continue;
      used.add(key);
      if (!allKeys.has(key)) errors.push(`${file}:${i + 1} uses undefined key "${key}"`);
    }
    // keys without a namespace ('saved', 'copy', ...) are only recognised as a direct t('...') argument
    for (const m of line.matchAll(/\bt\(\s*(['"`])([\w.]+)\1/g)) {
      used.add(m[2]);
      if (!allKeys.has(m[2])) errors.push(`${file}:${i + 1} uses undefined key "${m[2]}"`);
    }
  });
}

// 3. defined but unused (warning only)
for (const key of allKeys) {
  if (!used.has(key) && !DYNAMIC_PREFIXES.some((p) => key.startsWith(p))) warnings.push(`"${key}" is defined but not used`);
}

for (const w of warnings) console.log('  [warn] ' + w);
for (const e of new Set(errors)) console.log('  [ERROR] ' + e);
console.log(`  i18n: ${langs.join('/')} - ${allKeys.size} keys, ${new Set(errors).size} error(s), ${warnings.length} warning(s)`);
if (errors.length) process.exit(1);
