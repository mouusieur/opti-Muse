// scripts/build.mjs — build complet : renderer + UI installateur + embeds embarqués.
import { build } from 'esbuild';
import { mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outdir = join(root, 'dist', 'renderer');
const minify = process.env.MINIFY === '1';

/* ── 0. Patch pe-library (idempotent) ── */
await import('./patch-pe.mjs');

/* ── 1. Renderer (JS IIFE + CSS polices en data-url) ── */
await rm(outdir, { recursive: true, force: true });
await mkdir(outdir, { recursive: true });

await build({
  entryPoints: [join(root, 'src', 'renderer', 'app.js')],
  bundle: true,
  format: 'iife',
  target: ['chrome120'],
  outfile: join(outdir, 'app.js'),
  minify,
  sourcemap: false,
  logLevel: 'info',
});

await build({
  entryPoints: [join(root, 'src', 'renderer', 'styles.css')],
  bundle: true,
  outfile: join(outdir, 'app.css'),
  loader: { '.woff2': 'dataurl', '.woff': 'dataurl' },
  minify,
  logLevel: 'info',
});

const { copyFile } = await import('node:fs/promises');
await copyFile(join(root, 'src', 'renderer', 'index.html'), join(outdir, 'index.html'));
console.log('✓ renderer → dist/renderer');

/* ── 2. Embeds : UI + binaires natifs base64 → src/main/embeds.js ── */
function pngToIco(pngBuf) {
  // ICO mono-entrée PNG (256×256) — valide depuis Vista.
  const h = Buffer.alloc(22);
  h.writeUInt16LE(0, 0); // reserved
  h.writeUInt16LE(1, 2); // type: icon
  h.writeUInt16LE(1, 4); // count
  h.writeUInt8(0, 6); // w (0 = 256)
  h.writeUInt8(0, 7); // h (0 = 256)
  h.writeUInt8(0, 8); // colors
  h.writeUInt8(0, 9); // reserved
  h.writeUInt16LE(1, 10); // planes
  h.writeUInt16LE(32, 12); // bpp
  h.writeUInt32LE(pngBuf.length, 14); // size
  h.writeUInt32LE(22, 18); // offset
  return Buffer.concat([h, pngBuf]);
}

const need = (p) => {
  if (!existsSync(p)) {
    console.error(`✗ manquant : ${p}`);
    process.exit(1);
  }
  return p;
};

const [appHtml, appJs, appCss] = await Promise.all([
  readFile(join(outdir, 'index.html'), 'utf8'),
  readFile(join(outdir, 'app.js'), 'utf8'),
  readFile(join(outdir, 'app.css'), 'utf8'),
]);

const setupDir = join(root, 'installer', 'ui');
const [setupHtml, setupCss, setupJs, setupBridge] = await Promise.all([
  readFile(join(setupDir, 'index.html'), 'utf8'),
  readFile(join(setupDir, 'styles.css'), 'utf8'),
  readFile(join(setupDir, 'app.js'), 'utf8'),
  readFile(join(setupDir, 'bridge.js'), 'utf8'),
]);

const iconPng = await readFile(need(join(root, 'assets', 'icon.png')));
const icon256 = await readFile(need(join(root, 'assets', 'icon-256.png')));
const heroPng = await readFile(need(join(root, 'assets', 'setup-hero.png')));
const runner = await readFile(need(join(root, 'node_modules', 'bun-webview2', 'native', 'runner.exe')));
const loader = await readFile(need(join(root, 'node_modules', 'bun-webview2', 'native', 'WebView2Loader.dll')));
const rcedit = await readFile(need(join(root, 'node_modules', 'rcedit', 'bin', 'rcedit-x64.exe')));
const iconIco = pngToIco(icon256);

const b64 = (buf) => buf.toString('base64');
const jsStr = (s) => JSON.stringify(s);

const embedsSrc = `/* Généré par scripts/build.mjs — ne pas éditer. */
'use strict';
module.exports = {
  app: { html: ${jsStr(appHtml)}, js: ${jsStr(appJs)}, css: ${jsStr(appCss)} },
  setup: { html: ${jsStr(setupHtml)}, css: ${jsStr(setupCss)}, js: ${jsStr(setupJs)}, bridge: ${jsStr(setupBridge)} },
  iconPng: '${b64(iconPng)}',
  iconIco: '${b64(iconIco)}',
  heroPng: '${b64(heroPng)}',
  runner: '${b64(runner)}',
  loader: '${b64(loader)}',
  rcedit: '${b64(rcedit)}',
};
`;

await writeFile(join(root, 'src', 'main', 'embeds.js'), embedsSrc, 'utf8');
const kb = Math.round(embedsSrc.length / 1024);
console.log(`✓ embeds → src/main/embeds.js (${kb} KB)`);
console.log('✓ build prêt');
