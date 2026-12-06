// Builds the web UI into build/web (bundled, minified, code-split so heavy libraries load lazily).
import { build } from 'esbuild';
import { cp, rm, mkdir, readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'build', 'web');
const nm = path.join(root, 'node_modules');

console.log('  - cleaning build/web');
await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

console.log('  - copying static files (web/)');
await cp(path.join(root, 'web'), outDir, { recursive: true });

console.log('  - bundling JavaScript (esbuild)');
const result = await build({
  entryPoints: [path.join(root, 'src', 'main.js')],
  bundle: true,
  format: 'esm',
  splitting: true,
  outdir: path.join(outDir, 'js'),
  entryNames: '[name]',
  chunkNames: 'chunks/[name]-[hash]',
  minify: true,
  target: ['chrome110'],
  charset: 'utf8',
  legalComments: 'none',
  metafile: true,
  logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"' }
});

console.log('  - copying KaTeX stylesheet and fonts');
const katexDist = path.join(nm, 'katex', 'dist');
await mkdir(path.join(outDir, 'lib', 'katex'), { recursive: true });
await cp(path.join(katexDist, 'katex.min.css'), path.join(outDir, 'lib', 'katex', 'katex.min.css'));
await cp(path.join(katexDist, 'fonts'), path.join(outDir, 'lib', 'katex', 'fonts'), { recursive: true });

// ---- third-party notices: licenses of every package that ended up in the bundle
console.log('  - writing THIRD-PARTY-NOTICES.txt');
const pkgs = new Set(['katex']);
for (const input of Object.keys(result.metafile.inputs)) {
  const m = /node_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+)/.exec(input);
  if (m) pkgs.add(m[1].replace(/\\/g, '/'));
}
let notices = 'eMarkdown includes the following third-party software.\r\n' +
  'Microsoft Edge WebView2 SDK (Microsoft.Web.WebView2) - BSD-style license, Copyright (C) Microsoft Corporation.\r\n\r\n';
for (const name of [...pkgs].sort()) {
  const dir = path.join(nm, ...name.split('/'));
  let version = '', license = '';
  try { const pj = JSON.parse(await readFile(path.join(dir, 'package.json'), 'utf8')); version = pj.version || ''; license = typeof pj.license === 'string' ? pj.license : ''; } catch { /* ignore */ }
  let text = '';
  try {
    const files = await readdir(dir);
    const lf = files.find((f) => /^(licen[sc]e|copying)(\.(md|txt))?$/i.test(f));
    if (lf) text = (await readFile(path.join(dir, lf), 'utf8')).trim();
  } catch { /* ignore */ }
  notices += '='.repeat(72) + '\r\n' + `${name} ${version} (${license || 'see package'})\r\n` + '='.repeat(72) + '\r\n' +
    (text ? text.replace(/\r?\n/g, '\r\n') : '(license file not found in package)') + '\r\n\r\n';
}
await writeFile(path.join(root, 'build', 'THIRD-PARTY-NOTICES.txt'), notices, 'utf8');

// ---- size report
async function dirSize(d) {
  let total = 0;
  for (const e of await readdir(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    total += e.isDirectory() ? await dirSize(p) : (await stat(p)).size;
  }
  return total;
}
const mainSize = (await stat(path.join(outDir, 'js', 'main.js'))).size;
console.log(`  - main.js (loaded at startup): ${(mainSize / 1024).toFixed(0)} KB`);
console.log(`  - web folder total (incl. lazy chunks): ${((await dirSize(outDir)) / 1024 / 1024).toFixed(1)} MB`);
if (!existsSync(path.join(outDir, 'index.html'))) throw new Error('index.html missing');
console.log('  web build OK');
