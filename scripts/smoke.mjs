// Smoke test : charge le bundle renderer dans jsdom et navigue dans toutes les vues.
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];

function ctxStub() {
  const noop = () => {};
  const gradient = { addColorStop: noop };
  return new Proxy(
    {},
    {
      get(_t, p) {
        if (p === 'createLinearGradient' || p === 'createRadialGradient') return () => gradient;
        if (p === 'measureText') return () => ({ width: 10 });
        if (p === 'canvas') return {};
        if (typeof p === 'string') return noop;
        return undefined;
      },
      set() {
        return true;
      },
    }
  );
}

async function load(htmlPath, scriptPath, url) {
  const html = await readFile(htmlPath, 'utf8');
  const code = await readFile(scriptPath, 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push(`[${url}] jsdomError: ${e.message}\n${(e.stack || '').split('\n').slice(0, 4).join('\n')}`));
  vc.on('error', (...a) => errors.push(`[${url}] console.error: ${a.map(String).join(' ')}`));
  vc.on('warn', () => {});
  vc.on('log', () => {});

  const dom = new JSDOM(html, {
    url,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole: vc,
  });
  const w = dom.window;
  w.HTMLCanvasElement.prototype.getContext = () => ctxStub();
  w.scrollTo = () => {};
  try {
    w.eval(code);
  } catch (e) {
    errors.push(`[${url}] eval: ${e.message}\n${(e.stack || '').split('\n').slice(0, 5).join('\n')}`);
  }
  return dom;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (cond, msg) => {
  if (cond) console.log('  ✓ ' + msg);
  else {
    failures++;
    console.log('  ✗ ' + msg);
  }
};

/* ══ App renderer ══ */
console.log('▸ Application principale');
const app = await load(join(root, 'dist/renderer/index.html'), join(root, 'dist/renderer/app.js'), 'http://localhost/app');
await sleep(1800);

const d = app.window.document;
check(d.querySelector('#view') && d.querySelector('#view').innerHTML.length > 800, 'vue Accueil rendue');
check((d.querySelector('.nav-item.active') || {}).dataset?.route === 'dashboard', 'nav active = dashboard');
check(d.querySelectorAll('.nav-item svg').length === 7, 'icônes de navigation remplies (7)');
check(d.querySelector('#tb-net-txt').textContent !== '…', 'pastille de statut mise à jour');

const routes = ['diagnostic', 'boost', 'speed', 'wifi', 'data', 'settings', 'dashboard'];
for (const r of routes) {
  app.window.location.hash = '#/' + r;
  await sleep(450);
  const view = d.querySelector('#view');
  const len = view ? view.innerHTML.length : 0;
  check(len > 600, `route ${r} rendue (${len} car.)`);
}

// Interaction : diagnostic complet (démo)
app.window.location.hash = '#/diagnostic';
await sleep(350);
const runBtn = d.querySelector('#run');
check(!!runBtn, 'bouton « Lancer le diagnostic » présent');
if (runBtn) {
  runBtn.click();
  await sleep(3200);
  const results = d.querySelectorAll('#results .result, #stream .step');
  check(results.length > 5, `progression diagnostic (${results.length} éléments)`);
  const again = d.querySelector('#run') || d.querySelector('#rerun');
  check(!!again || d.querySelectorAll('#results .result').length > 0, 'résultats du diagnostic affichés');
}

/* ══ Installateur ══ */
console.log('▸ Installateur');
const setup = await load(join(root, 'installer/ui/index.html'), join(root, 'installer/ui/app.js'), 'http://localhost/setup');
await sleep(900);
const s = setup.window.document;
check(s.querySelector('#setup').dataset.screen === 'welcome', 'écran de bienvenue');
check((s.querySelector('#dir-path') || {}).textContent?.length > 5, 'dossier d’installation affiché');
check(!!s.querySelector('#btn-install'), 'bouton Installer');

s.querySelector('#btn-install').click();
await sleep(1000);
check(s.querySelector('#setup').dataset.screen === 'progress', 'écran de progression');
check(s.querySelectorAll('#steps .step.running, #steps .step.done').length > 0, 'étapes animées');

await sleep(6500);
const screen = s.querySelector('#setup').dataset.screen;
check(screen === 'done', `écran de succès atteint (screen=${screen})`);
check((s.querySelector('#done-dir') || {}).textContent?.length > 3, 'résumé d’installation rempli');

/* ══ Pont réel : bwv2 → routeur IPC, avec la course « nothing exposed » ══ */
console.log('▸ Pont réel bwv2 → IPC (course d’initialisation simulée)');
{
  const require2 = createRequire(import.meta.url);
  const ipc = require2(join(root, 'src/main/ipc.js'));
  ipc.register(null);

  const html = await readFile(join(root, 'dist/renderer/index.html'), 'utf8');
  const code = await readFile(join(root, 'dist/renderer/app.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push(`[bridge] jsdomError: ${e.message}`));
  vc.on('error', (...a) => errors.push(`[bridge] console.error: ${a.map(String).join(' ')}`));
  vc.on('warn', () => {});
  vc.on('log', () => {});

  const dom = new JSDOM(html, {
    url: 'http://localhost/bridge',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole: vc,
  });
  const bw = dom.window;
  bw.HTMLCanvasElement.prototype.getContext = () => ctxStub();
  bw.scrollTo = () => {};

  // bwv2 simulé : rejette « nothing exposed » pendant les 500 ms (la vraie course),
  // puis route vers le VRAI routeur IPC (comme le main sous Windows).
  const t0 = Date.now();
  let bridgeCalls = 0;
  bw.bwv2 = {
    call: async (name, ...args) => {
      bridgeCalls++;
      if (name !== 'invoke') throw new Error(`nothing exposed under "${name}"`);
      if (Date.now() - t0 < 500) throw new Error(`bun-webview2: nothing exposed under "${args[0]}"`);
      return ipc.dispatch(args[0], args[1]);
    },
  };
  try {
    bw.eval(code);
  } catch (e) {
    errors.push(`[bridge] eval: ${e.message}`);
  }

  let navOk = false;
  for (let i = 0; i < 120 && !navOk; i++) {
    await sleep(100);
    navOk = !!bw.document.querySelector('.nav-item');
  }
  check(navOk, 'page rendue malgré la course d’initialisation');
  check(bridgeCalls > 0, `pont bwv2 sollicité (${bridgeCalls} appels)`);
  const ver = bw.document.querySelector('#tb-ver');
  check(!!(ver && /v\d+\.\d+\.\d+/.test(ver.textContent)), `version via IPC réel (${ver && ver.textContent})`);
  check(!errors.some((e) => e.includes('nothing exposed')), 'aucune erreur « nothing exposed » propagée');
  check((bw.document.querySelector('#tb-net-txt') || {}).textContent !== undefined, 'pastille de statut présente');
  bw.location.hash = '#/settings';
  await sleep(700);
  const view = bw.document.querySelector('#view');
  check(!!(view && view.innerHTML.length > 600), `route réglages via pont réel (${view ? view.innerHTML.length : 0} car.)`);
}

console.log('');
if (errors.length) {
  console.log('Erreurs capturées :');
  for (const e of errors) console.log('  ! ' + e);
}
console.log(failures === 0 && errors.length === 0 ? '✅ SMOKE TEST OK' : `❌ ${failures} échec(s), ${errors.length} erreur(s)`);
process.exit(failures === 0 && errors.length === 0 ? 0 : 1);
