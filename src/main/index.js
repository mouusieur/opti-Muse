// index.js — point d'entrée opti-Muse (Bun + WebView2).
// Modes : application installée (native/ à côté), installateur (Setup.exe),
// développement (bun run) et désinstallation (--uninstall).
'use strict';

/* ── Journal + erreurs fatales : AVANT tout autre require, jamais de panne silencieuse ── */
const { log, file: LOG_FILE } = require('./log');

function fatalDialog(msg) {
  try {
    const { spawnSync } = require('node:child_process');
    const q = (s) => String(s).replace(/'/g, "''");
    if (process.platform === 'win32') {
      spawnSync(
        'powershell.exe',
        [
          '-NoProfile', '-NonInteractive', '-Command',
          `Add-Type -AssemblyName PresentationCore; [System.Windows.MessageBox]::Show('${q(msg)}','opti-Muse — erreur fatale','OK','Error') | Out-Null`,
        ],
        { windowsHide: true, timeout: 15000, encoding: 'utf8' }
      );
    } else {
      console.error('[opti-Muse fatal]', msg);
    }
  } catch {
    console.error('[opti-Muse fatal]', msg);
  }
}

function onFatal(where, e) {
  const detail = e && (e.stack || e.message) ? String(e.stack || e.message) : String(e);
  log(`FATAL ${where}:`, detail);
  log('→ journal complet :', LOG_FILE);
  fatalDialog(
    `opti-Muse n’a pas pu démarrer (${where}).\n\n${(e && e.message) || e}\n\nJournal : ${LOG_FILE}`
  );
  process.exit(1);
}

process.on('uncaughtException', (e) => onFatal('uncaught', e));
process.on('unhandledRejection', (e) => onFatal('unhandledRejection', e));

log('═══ démarrage ═══', {
  argv: process.argv,
  execPath: process.execPath,
  platform: process.platform,
  cwd: process.cwd(),
  node: process.version,
  bun: typeof Bun !== 'undefined' ? Bun.version : undefined,
});

/* ── Modules ── */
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
const { hasWebView2, openDownload } = require('./webview2check');
const { peValid } = require('./pecheck');

const IS_WIN = process.platform === 'win32';
const exePath = process.execPath;
const exeDir = path.dirname(exePath);
const isCompiled = !/bun(?:\.exe)?$/i.test(path.basename(exePath));
const rawArgs = process.argv.slice(isCompiled ? 1 : 2);

log('embeds:', {
  html: embeds.app.html.length,
  js: embeds.app.js.length,
  css: embeds.app.css.length,
  runner: embeds.runner.length,
  setup: embeds.setup.html.length,
});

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
      let alive = false;
      try {
        process.kill(old.pid, 0);
        alive = true;
      } catch {}
      if (alive && IS_WIN) {
        // vérifier que ce pid est bien opti-Muse (réutilisation de pid possible)
        try {
          const r = spawnSync(
            'powershell.exe',
            ['-NoProfile', '-NonInteractive', '-Command', `(Get-Process -Id ${old.pid} -ErrorAction Stop).Path`],
            { encoding: 'utf8', windowsHide: true, timeout: 6000 }
          );
          const p = (r.stdout || '').trim();
          if (p && p.toLowerCase() !== exePath.toLowerCase()) {
            log('verrou périmé : pid', old.pid, 'appartient à', p);
            alive = false;
          }
        } catch {}
      }
      if (alive) {
        log('instance déjà en cours, pid', old.pid);
        return { ok: false, lock };
      }
    }
  } catch {}
  fs.writeFileSync(lock, JSON.stringify({ pid: process.pid, at: Date.now(), exe: exePath }));
  log('verrou acquis:', lock);
  return { ok: true, lock };
}

function releaseLock(lock) {
  try {
    fs.rmSync(lock, { force: true });
  } catch {}
}

/** Crée la fenêtre ; en échec, diagnostic WebView2 (conseil) puis relance l'erreur. */
async function createWindowOrDiagnose(opts, context) {
  try {
    const { createWindow } = await import('bun-webview2');
    const win = await createWindow(opts);
    log(`fenêtre ${context} OK`);
    return win;
  } catch (e) {
    log(`création fenêtre ${context} ÉCHEC:`, e && (e.stack || e.message));
    if (IS_WIN && !hasWebView2()) {
      shortcuts.messageBox(
        'opti-Muse a besoin du composant Microsoft WebView2 (inclus dans Windows 11 et avec Edge).\n\nLe téléchargement officiel va s’ouvrir : installez-le, puis relancez opti-Muse.',
        'opti-Muse — composant manquant'
      );
      openDownload();
      process.exit(1);
    }
    throw e;
  }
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
  log('mode application, native =', nativeDir);
  if (!peValid(process.env.BWV2_HOST_EXE)) {
    log('runner.exe INVALIDE (MZ/PE)');
    shortcuts.messageBox('Fichiers d’installation corrompus (runner.exe).\nRéinstallez opti-Muse.', 'opti-Muse');
    process.exit(1);
  }

  const lock = acquireLock();
  if (!lock.ok) {
    shortcuts.messageBox('opti-Muse est déjà en cours d’exécution.', 'opti-Muse');
    process.exit(0);
  }

  const { serveApp } = await import('bun-webview2');
  log('bun-webview2 importé');

  ipc.register(null);
  monitor.start(settings.get().monitorInterval);
  log('routeur IPC + surveillance démarrés');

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
  log('serveur local:', served.url);

  const iconPath = writeB64(path.join(settings.userDataDir(), 'icon.ico'), embeds.iconIco);
  // Page vierge d'abord : on expose les ponts AVANT de charger l'app,
  // sinon les premiers appels de la page échouent ("nothing exposed").
  const win = await createWindowOrDiagnose(
    {
      title: 'opti-Muse',
      width: 1320,
      height: 860,
      minWidth: 940,
      minHeight: 620,
      icon: iconPath,
      html: '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#0D0D12;height:100%}</style></head><body></body></html>',
      dataDir: path.join(settings.userDataDir(), 'WebView2'),
    },
    'application'
  );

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
  log('ponts expose prêts (invoke, wincctl)');

  win.onClosed(() => {
    log('fenêtre fermée → arrêt');
    try {
      monitor.stop();
    } catch {}
    releaseLock(lock.lock);
    try {
      served.stop();
    } catch {}
    process.exit(0);
  });

  await win.navigate(served.url);
  log('navigation application OK');

  events.emit({ type: 'ok', msg: `opti-Muse v${version} démarré`, level: 'ok' });
}

/* ───────────────────────── installateur ───────────────────────── */

async function runSetup() {
  const setup = require('./setup');
  await setup.run({ exePath, embeds, rawArgs });
}

async function runUninstall() {
  if (!IS_WIN) process.exit(0);
  log('mode désinstallation');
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
    const forceSetup = rawArgs.includes('--setup');
    const nativeInstalled = !!installedNativeDir();
    log('mode:', {
      isCompiled,
      forceSetup,
      nativeInstalled,
      rawArgs,
      exeDir,
      setupMode: forceSetup || (isCompiled && !nativeInstalled),
    });
    if (forceSetup || (isCompiled && !nativeInstalled)) return await runSetup();
    return await runApp();
  } catch (e) {
    onFatal('main', e);
  }
})();
