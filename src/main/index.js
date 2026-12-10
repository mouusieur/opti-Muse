// index.js — point d'entrée opti-Muse (Bun + WebView2).
// Modes : application installée (native/ à côté), installateur (Setup.exe),
// développement (bun run) et désinstallation (--uninstall).
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn, spawnSync } = require('node:child_process');

const embeds = require('./embeds');
const settings = require('./settings');
const push = require('./push');
const ipc = require('./ipc');
const monitor = require('./net/monitor');
const events = require('./events');
const version = require('./version');
const shortcuts = require('./win-shortcuts');

const IS_WIN = process.platform === 'win32';
const exePath = process.execPath;
const exeDir = path.dirname(exePath);
const isCompiled = !/bun(?:\.exe)?$/i.test(path.basename(exePath));
const rawArgs = process.argv.slice(isCompiled ? 1 : 2);

/* ───────────────────────── chemins & helpers ───────────────────────── */

function installedNativeDir() {
  const d = path.join(exeDir, 'native');
  return fs.existsSync(path.join(d, 'runner.exe')) ? d : null;
}

function devNativeDir() {
  const roots = [
    path.join(__dirname, '..', '..', 'node_modules', 'bun-webview2', 'native'),
    path.join(process.cwd(), 'node_modules', 'bun-webview2', 'native'),
  ];
  return roots.find((d) => fs.existsSync(path.join(d, 'runner.exe'))) || null;
}

function writeB64(p, b64) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, Buffer.from(b64, 'base64'));
  return p;
}

function acquireLock() {
  const dir = settings.userDataDir();
  fs.mkdirSync(dir, { recursive: true });
  const lock = path.join(dir, 'instance.lock');
  try {
    const old = JSON.parse(fs.readFileSync(lock, 'utf8'));
    if (old.pid && old.pid !== process.pid) {
      try {
        process.kill(old.pid, 0);
        return { ok: false, lock };
      } catch {}
    }
  } catch {}
  fs.writeFileSync(lock, JSON.stringify({ pid: process.pid, at: Date.now() }));
  return { ok: true, lock };
}

function releaseLock(lock) {
  try {
    fs.rmSync(lock, { force: true });
  } catch {}
}

/** Vérifie la présence du runtime Microsoft WebView2 (requis pour toute fenêtre). */
function hasWebView2() {
  if (!IS_WIN) return true;
  const guids = [
    'F3017226-FE2A-4295-8BDF-00C3A9A7E4C5', // Evergreen x64
    '65E4735B-EA6B-4C0C-9C50-9C8C0C6E7E7D',
  ];
  const hives = ['HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\EdgeUpdate\\Clients\\', 'HKLM\\SOFTWARE\\Microsoft\\EdgeUpdate\\Clients\\', 'HKCU\\SOFTWARE\\Microsoft\\EdgeUpdate\\Clients\\'];
  for (const g of guids) {
    for (const h of hives) {
      try {
        const r = spawnSync('reg.exe', ['query', h + '{' + g + '}', '/v', 'pv'], {
          windowsHide: true,
          timeout: 8000,
        });
        if (r.status === 0 && /\d+\.\d+\.\d+\./.test(r.stdout || '')) return true;
      } catch {}
    }
  }
  return false;
}

function requireWebView2() {
  if (hasWebView2()) return;
  shortcuts.messageBox(
    'opti-Muse nécessite le composant Microsoft WebView2 (inclus dans Windows 11 et avec Edge).\n\nLe téléchargement officiel va s’ouvrir : installez-le, puis relancez opti-Muse.',
    'opti-Muse — composant manquant'
  );
  try {
    shortcuts.openExternal('https://go.microsoft.com/fwlink/p/?LinkId=2124703');
  } catch {}
  process.exit(1);
}

/* ───────────────────────── application ───────────────────────── */

async function runApp() {
  const nativeDir = installedNativeDir() || devNativeDir();
  if (!nativeDir) {
    shortcuts.messageBox(
      'Installation incomplète : moteur natif introuvable (native\\runner.exe).\nRéinstallez opti-Muse.',
      'opti-Muse'
    );
    process.exit(1);
  }
  process.env.BWV2_HOST_EXE = path.join(nativeDir, 'runner.exe');
  process.env.OPTIMUSE_PACKAGED = isCompiled ? '1' : '0';

  const lock = acquireLock();
  if (!lock.ok) {
    shortcuts.messageBox('opti-Muse est déjà en cours d’exécution.', 'opti-Muse');
    process.exit(0);
  }

  const { createWindow, serveApp } = await import('bun-webview2');

  ipc.register(null);
  monitor.start(settings.get().monitorInterval);

  const a = embeds.app;
  const served = serveApp((req) => {
    const p = new URL(req.url).pathname;
    const html = { 'Content-Type': 'text/html; charset=utf-8' };
    if (p === '/' || p.endsWith('index.html')) return new Response(a.html, { headers: html });
    if (p.endsWith('app.js')) return new Response(a.js, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } });
    if (p.endsWith('app.css')) return new Response(a.css, { headers: { 'Content-Type': 'text/css; charset=utf-8' } });
    if (p.endsWith('icon.png')) return new Response(Buffer.from(embeds.iconPng, 'base64'), { headers: { 'Content-Type': 'image/png' } });
    return new Response('Not found', { status: 404 });
  });

  const iconPath = writeB64(path.join(settings.userDataDir(), 'icon.ico'), embeds.iconIco);
  const win = await createWindow({
    title: 'opti-Muse',
    width: 1320,
    height: 860,
    minWidth: 940,
    minHeight: 620,
    icon: iconPath,
    url: served.url,
    dataDir: path.join(settings.userDataDir(), 'WebView2'),
  });

  const evalIn = (code) => {
    try {
      win.evaluate(code);
    } catch {}
  };
  push.setPush((ch, data) => {
    evalIn(`window.__optiPush&&window.__optiPush(${JSON.stringify(ch)},${JSON.stringify(data)})`);
  });

  ipc.setCloser(() => {
    try {
      win.close();
    } catch {}
  });

  await win.expose('invoke', (ch, args) => ipc.dispatch(ch, args));
  await win.expose('winctl', (op) => {
    if (op === 'min') win.minimize();
    else if (op === 'close') {
      try {
        const p = win.closeGracefully();
        if (p && p.catch) p.catch(() => {});
      } catch {
        try {
          win.close();
        } catch {}
      }
    } else if (op === 'max') win.maximize();
    return null;
  });

  win.onClosed(() => {
    try {
      monitor.stop();
    } catch {}
    releaseLock(lock.lock);
    try {
      served.stop();
    } catch {}
    process.exit(0);
  });

  events.emit({ type: 'ok', msg: `opti-Muse v${version} démarré`, level: 'ok' });
}

/* ───────────────────────── installateur ───────────────────────── */

async function runSetup() {
  const setup = require('./setup');
  await setup.run({ exePath, embeds, rawArgs });
}

async function runUninstall() {
  if (!IS_WIN) process.exit(0);
  const confirm = spawnSync(
    'powershell.exe',
    [
      '-NoProfile', '-NonInteractive', '-Command',
      "Add-Type -AssemblyName PresentationCore; if ([System.Windows.MessageBox]::Show('Désinstaller opti-Muse ?','opti-Muse','YesNo','Question') -eq 'Yes') { 'YES' }",
    ],
    { encoding: 'utf8', windowsHide: true, timeout: 20000 }
  );
  if (!/YES/.test(confirm.stdout || '')) process.exit(0);

  const dir = exeDir;
  const desktop = path.join(process.env.USERPROFILE || '', 'Desktop');
  const startMenu = path.join(
    process.env.APPDATA || '',
    'Microsoft', 'Windows', 'Start Menu', 'Programs', 'opti-Muse'
  );
  try { fs.rmSync(path.join(desktop, 'opti-Muse.lnk'), { force: true }); } catch {}
  try { fs.rmSync(path.join(startMenu, 'opti-Muse.lnk'), { force: true }); } catch {}
  try { shortcuts.setAutostart(false, { target: '' }); } catch {}
  try {
    spawnSync('reg.exe', ['delete', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\opti-Muse', '/f'], {
      windowsHide: true,
      timeout: 10000,
    });
  } catch {}
  try { fs.rmSync(path.join(settings.userDataDir(), 'instance.lock'), { force: true }); } catch {}

  // Auto-suppression différée (on ne peut pas supprimer l'exécutable en cours).
  spawn('cmd.exe', ['/d', '/s', '/c', `ping 127.0.0.1 -n 4 >nul & rmdir /s /q "${dir}"`], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  }).unref();
  process.exit(0);
}

/* ───────────────────────── routage des modes ───────────────────────── */

(async function main() {
  try {
    if (rawArgs.includes('--uninstall')) return await runUninstall();
    if (IS_WIN) requireWebView2();
    const forceSetup = rawArgs.includes('--setup');
    if (forceSetup || (isCompiled && !installedNativeDir())) return await runSetup();
    return await runApp();
  } catch (e) {
    console.error('opti-Muse fatal:', e);
    try {
      shortcuts.messageBox(`opti-Muse n’a pas pu démarrer :\n${e && e.message ? e.message : e}`, 'opti-Muse');
    } catch {}
    process.exit(1);
  }
})();
