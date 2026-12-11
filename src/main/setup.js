// setup.js — moteur d'installation de opti-Muse (fenêtre WebView2 + progression).
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn, spawnSync } = require('node:child_process');
const shortcuts = require('./win-shortcuts');
const version = require('./version');
const { log } = require('./log');
const { peValid } = require('./pecheck');
const { hasWebView2, openDownload } = require('./webview2check');

const IS_WIN = process.platform === 'win32';

function defaultInstallDir() {
  const base =
    process.env.LOCALAPPDATA ||
    path.join(process.env.USERPROFILE || '.', 'AppData', 'Local');
  return path.join(base, 'Programs', 'opti-Muse');
}

function writeB64(p, b64) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, Buffer.from(b64, 'base64'));
  return p;
}

/** Copie un fichier par morceaux avec progression (0→1 sur [fromPct,toPct]). */
async function copyWithProgress(src, dst, fromPct, toPct, onPct) {
  const stat = fs.statSync(src);
  const CHUNK = 8 * 1024 * 1024;
  const inFd = fs.openSync(src, 'r');
  const outFd = fs.openSync(dst, 'w');
  try {
    let done = 0;
    const buf = Buffer.allocUnsafe(CHUNK);
    while (done < stat.size) {
      const read = fs.readSync(inFd, buf, 0, CHUNK, done);
      if (read <= 0) break;
      fs.writeSync(outFd, buf, 0, read);
      done += read;
      const ratio = done / stat.size;
      onPct(Math.round(fromPct + (toPct - fromPct) * ratio));
      await new Promise((r) => setImmediate(r));
    }
  } finally {
    fs.closeSync(inFd);
    fs.closeSync(outFd);
  }
}

function addRegValue(key, name, type, data) {
  spawnSync('reg.exe', ['add', key, '/v', name, '/t', type, '/d', String(data), '/f'], {
    windowsHide: true,
    timeout: 10000,
  });
}

async function runInstall(opts, prog, ctx) {
  const t0 = Date.now();
  const dir = opts.dir || defaultInstallDir();
  const logs = [];
  const step = (phase, pct, extra = {}) => {
    if (phase === 'prep' || phase === 'done' || phase === 'error') {
      log('étape', phase, { pct, dir, ...(extra.label ? { label: extra.label } : {}) });
    }
    prog({ phase, pct, ...extra });
  };
  log('runInstall:', opts);

  try {
    step('prep', 4, { label: 'Préparation…' });
    fs.mkdirSync(dir, { recursive: true });

    const dstExe = path.join(dir, 'opti-Muse.exe');
    step('copy', 10, { label: 'Copie des fichiers…' });
    try {
      await copyWithProgress(ctx.exePath, dstExe, 12, 52, (pct) =>
        prog({ phase: 'copy', pct, label: 'Copie des fichiers…' })
      );
    } catch (e) {
      if (e.code === 'EBUSY' || e.code === 'EPERM') {
        const msg = 'opti-Muse est peut-être encore ouvert. Fermez-le complètement, puis réessayez.';
        step('error', 0, { label: msg });
        return { ok: false, msg };
      }
      throw e;
    }
    logs.push('Application copiée');

    step('swap', 56, { label: 'Moteur WebView2…' });
    writeB64(path.join(dir, 'native', 'runner.exe'), ctx.embeds.runner);
    writeB64(path.join(dir, 'native', 'WebView2Loader.dll'), ctx.embeds.loader);
    logs.push('Moteur natif installé');

    step('swap', 72, { label: 'Icône et version…' });
    // rcedit sur une COPIE, validation MZ/PE, puis remplacement : jamais d'exe corrompu.
    try {
      if (IS_WIN && ctx.rcedit && ctx.iconIco && peValid(dstExe)) {
        const branded = dstExe + '.brand';
        fs.copyFileSync(dstExe, branded);
        spawnSync(
          ctx.rcedit,
          [
            branded,
            '--icon', ctx.iconIco,
            '--version-string', 'ProductName', 'opti-Muse',
            '--version-string', 'FileDescription', 'opti-Muse — Optimiseur réseau',
            '--version-string', 'CompanyName', 'opti-Muse',
            '--version-string', 'OriginalFilename', 'opti-Muse.exe',
            '--product-version', version,
            '--file-version', version,
          ],
          { windowsHide: true, timeout: 20000 }
        );
        const ok =
          peValid(branded) &&
          fs.statSync(branded).size >= Math.floor(fs.statSync(dstExe).size * 0.9);
        if (ok) {
          fs.copyFileSync(branded, dstExe);
          fs.rmSync(branded, { force: true });
          log('rcedit: icône/version appliquées et vérifiées');
        } else {
          fs.rmSync(branded, { force: true });
          log('rcedit: sortie invalide → exe d’origine conservé');
        }
      }
    } catch (e) {
      log('rcedit échoué (non bloquant):', e && e.message);
      try { fs.rmSync(dstExe + '.brand', { force: true }); } catch {}
    }

    step('shortcuts', 84, { label: 'Raccourcis…' });
    const iconArg = `${dstExe},0`;
    const desktop = path.join(process.env.USERPROFILE || '', 'Desktop');
    const startMenuDir = path.join(
      process.env.APPDATA || '',
      'Microsoft', 'Windows', 'Start Menu', 'Programs', 'opti-Muse'
    );
    if (opts.desktop !== false && IS_WIN) {
      shortcuts.createLnk({
        lnk: path.join(desktop, 'opti-Muse.lnk'),
        target: dstExe,
        icon: iconArg,
        workdir: dir,
      });
      logs.push('Raccourci bureau créé');
    }
    if (opts.startMenu !== false && IS_WIN) {
      shortcuts.createLnk({
        lnk: path.join(startMenuDir, 'opti-Muse.lnk'),
        target: dstExe,
        icon: iconArg,
        workdir: dir,
      });
      logs.push('Menu Démarrer créé');
    }
    if (opts.autostart && IS_WIN) {
      shortcuts.setAutostart(true, { target: dstExe, icon: iconArg });
      logs.push('Démarrage automatique activé');
    }

    step('registry', 93, { label: 'Enregistrement Windows…' });
    if (IS_WIN) {
      const key = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\opti-Muse';
      const sizeKb = Math.round(fs.statSync(dstExe).size / 1024);
      addRegValue(key, 'DisplayName', 'REG_SZ', 'opti-Muse');
      addRegValue(key, 'DisplayVersion', 'REG_SZ', version);
      addRegValue(key, 'Publisher', 'REG_SZ', 'opti-Muse');
      addRegValue(key, 'InstallLocation', 'REG_SZ', dir);
      addRegValue(key, 'DisplayIcon', 'REG_SZ', `${dstExe},0`);
      addRegValue(key, 'UninstallString', 'REG_SZ', `"${dstExe}" --uninstall`);
      addRegValue(key, 'NoModify', 'REG_DWORD', 1);
      addRegValue(key, 'NoRepair', 'REG_DWORD', 1);
      addRegValue(key, 'EstimatedSize', 'REG_DWORD', sizeKb);
      logs.push('Ajouté aux applications installées');
    }

    step('verify', 98, { label: 'Vérification…' });
    if (!fs.existsSync(dstExe) || !fs.existsSync(path.join(dir, 'native', 'runner.exe'))) {
      throw new Error('Vérification échouée : fichiers manquants.');
    }

    const ms = Date.now() - t0;
    step('done', 100, { dir, exe: dstExe, logs, ms });
    return { ok: true, exe: dstExe, dir, ms };
  } catch (e) {
    const msg = e && e.message ? e.message : String(e);
    step('error', 0, { label: msg });
    return { ok: false, msg };
  }
}

async function run({ exePath, embeds }) {
  const tmp = path.join(os.tmpdir(), 'opti-muse-setup');

  // Un seul installateur à la fois (même dataDir WebView2 = conflit).
  const lockPath = path.join(os.tmpdir(), 'opti-muse-setup.lock');
  try {
    const old = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    if (old.pid) {
      try {
        process.kill(old.pid, 0);
        shortcuts.messageBox('L’installation est déjà en cours.', 'opti-Muse');
        process.exit(0);
      } catch {}
    }
  } catch {}
  fs.writeFileSync(lockPath, JSON.stringify({ pid: process.pid }));
  const releaseLock = () => {
    try {
      fs.rmSync(lockPath, { force: true });
    } catch {}
  };

  log('── installateur : démarrage ──', { exePath, tmp });
  try {
    fs.rmSync(tmp, { recursive: true, force: true });
  } catch {}
  fs.mkdirSync(tmp, { recursive: true });

  const runner = writeB64(path.join(tmp, 'runner.exe'), embeds.runner);
  writeB64(path.join(tmp, 'WebView2Loader.dll'), embeds.loader);
  const rcedit = writeB64(path.join(tmp, 'rcedit-x64.exe'), embeds.rcedit);
  const iconIco = writeB64(path.join(tmp, 'icon.ico'), embeds.iconIco);
  log('binaires extraits:', {
    runner: fs.statSync(runner).size,
    loader: fs.statSync(path.join(tmp, 'WebView2Loader.dll')).size,
  });
  if (!peValid(runner)) {
    log('runner.exe EXTRAIT INVALIDE (MZ/PE) — embeds corrompus ?');
    shortcuts.messageBox('Fichiers d’installation corrompus.\nRéessayez de télécharger le zip.', 'opti-Muse');
    process.exit(1);
  }

  process.env.BWV2_HOST_EXE = runner;

  const { createWindow, serveApp } = await import('bun-webview2');
  log('bun-webview2 importé');
  const s = embeds.setup;
  const served = serveApp((req) => {
    const p = new URL(req.url).pathname;
    if (p === '/' || p.endsWith('index.html')) return new Response(s.html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    if (p.endsWith('styles.css')) return new Response(s.css, { headers: { 'Content-Type': 'text/css; charset=utf-8' } });
    if (p.endsWith('app.js')) return new Response(s.js, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } });
    if (p.endsWith('bridge.js')) return new Response(s.bridge, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } });
    if (p.endsWith('hero.png')) return new Response(Buffer.from(embeds.heroPng, 'base64'), { headers: { 'Content-Type': 'image/png' } });
    return new Response('Not found', { status: 404 });
  });

  log('serveur local:', served.url);
  let win;
  try {
    // Page vierge d'abord : expose AVANT la vraie page (course au chargement).
    win = await createWindow({
      title: 'Installation — opti-Muse',
      width: 820,
      height: 640,
      icon: iconIco,
      html: '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#0D0D12;height:100%}</style></head><body></body></html>',
      dataDir: path.join(tmp, 'wv2'),
    });
    log('fenêtre installateur OK');
  } catch (e) {
    log('création fenêtre installateur ÉCHEC:', e && (e.stack || e.message));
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

  const prog = (p) => {
    try {
      win.evaluate(`window.__optiPush&&window.__optiPush('setup:progress',${JSON.stringify(p)})`);
    } catch {}
  };

  const ctx = { exePath, embeds, rcedit, iconIco };

  await win.expose('setup', async (sub, args) => {
    switch (sub) {
      case 'state': {
        const dir = defaultInstallDir();
        return {
          defaultDir: dir,
          version,
          existing: fs.existsSync(path.join(dir, 'opti-Muse.exe')),
        };
      }
      case 'chooseFolder': {
        const p = shortcuts.folderDialog({ title: 'Choisir le dossier d’installation', selected: defaultInstallDir() });
        return p ? { ok: true, path: p } : { ok: false };
      }
      case 'install':
        return runInstall(args || {}, prog, ctx);
      case 'launch': {
        const target = (args && args.exe) || path.join(defaultInstallDir(), 'opti-Muse.exe');
        try {
          spawn(target, [], { detached: true, stdio: 'ignore', windowsHide: false }).unref();
        } catch (e) {
          return { ok: false, msg: String(e) };
        }
        setTimeout(() => {
          try {
            win.close();
          } catch {
            process.exit(0);
          }
        }, 400);
        return { ok: true };
      }
      case 'openPath':
        try {
          shortcuts.openExternal(String(args && args.path ? args.path : defaultInstallDir()));
          return { ok: true };
        } catch (e) {
          return { ok: false, msg: String(e) };
        }
      case 'close':
        try {
          win.close();
        } catch {
          process.exit(0);
        }
        return { ok: true };
      default:
        return { ok: false, msg: 'Commande inconnue' };
    }
  });

  win.onClosed(() => {
    releaseLock();
    try {
      served.stop();
    } catch {}
    process.exit(0);
  });

  await win.navigate(served.url);
  log('navigation installateur OK');
}

module.exports = { run, runInstall, defaultInstallDir };
