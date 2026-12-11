// ipc.js — tous les canaux IPC page ↔ main (routeur bun, sans Electron).
'use strict';
const push = require('./push');
const { isAdmin, elevate, IS_WIN } = require('./sys');
const infoMod = require('./net/info');
const wifi = require('./net/wifi');
const dnsMod = require('./net/dns');
const speed = require('./net/speed');
const diag = require('./net/diag');
const optimize = require('./net/optimize');
const monitor = require('./net/monitor');
const data = require('./net/data');
const report = require('./report');
const settings = require('./settings');
const events = require('./events');
const version = require('./version');
const shortcuts = require('./win-shortcuts');

// — Routeur —
const routes = new Map();
function handle(ch, fn) {
  if (!routes.has(ch)) routes.set(ch, fn);
}
function dispatch(ch, args) {
  const fn = routes.get(ch);
  if (!fn) throw new Error(`Canal inconnu : ${ch}`);
  return fn(null, ...(Array.isArray(args) ? args : []));
}

function send(_wc, channel, payload) {
  push.send(channel, payload);
}

let registered = false;
let getWindowFn = () => null;
let closer = null;

/** Fonction de fermeture propre de la fenêtre (appelée avant un exit). */
function setCloser(fn) {
  closer = fn;
}

function closeWindow() {
  try {
    if (closer) closer();
  } catch {}
}

function register(getWindow) {
  if (getWindow) getWindowFn = getWindow;
  if (registered) return;
  registered = true;
  const wc = () => null;

  // — Système —
  handle('sys:status', () => infoMod.getStatus({ withPing: true }));
  handle('sys:admin', () => isAdmin());
  handle('sys:elevate', async () => {
    if (!IS_WIN) return { ok: false, msg: 'Démo : élévation indisponible.' };
    return elevate(process.execPath, ['--elevated']);
  });
  handle('sys:open', async (_e, uri) => {
    try {
      shortcuts.openExternal(String(uri));
      return { ok: true };
    } catch (e) {
      return { ok: false, msg: String(e) };
    }
  });

  // — Journal renderer (erreurs JS côté page) —
  handle('app:log', (_e, line) => {
    require('./log').log('renderer:', Array.isArray(line) ? line.join(' ') : String(line));
    return { ok: true };
  });

  // — Relance élevée (redémarrage en administrateur) —
  handle('main:relaunch-elevated', async () => {
    if (!IS_WIN) return { ok: false, msg: 'Démo' };
    const r = await elevate(process.execPath, []);
    if (r.ok) {
      // fermeture propre (runner + WebView2) avant de rendre la main à l'instance élevée
      setImmediate(() => {
        closeWindow();
        setTimeout(() => process.exit(0), 600);
      });
    }
    return r;
  });

  // — Diagnostic —
  handle('diag:run', async () => {
    const summary = await diag.runDiagnostic({
      onProgress: (p) => send(wc(), 'evt:diag', p),
    });
    settings.set({ lastDiag: summary });
    events.emit({
      type: 'diag',
      msg: `Diagnostic : score ${summary.score}/100 (${summary.counts.fail} échec(s), ${summary.counts.warn} alerte(s))`,
      level: summary.counts.fail ? 'warn' : 'ok',
    });
    send(wc(), 'evt:diag', { done: true, summary });
    return summary;
  });

  // — Optimisations —
  handle('opt:list', () => ({ ops: optimize.listOps(), groups: optimize.GROUPS, selected: settings.get().selectedOpts }));
  handle('opt:select', (_e, ids) => {
    settings.set({ selectedOpts: Array.isArray(ids) ? ids : [] });
    return { ok: true };
  });
  handle('opt:apply', async (_e, ids) => {
    const admin = await isAdmin();
    const list = Array.isArray(ids) && ids.length ? ids : settings.get().selectedOpts;
    const summary = await optimize.applyOps(list, {
      admin,
      log: (m) => send(wc(), 'evt:opt-log', { msg: m, t: Date.now() }),
      onProgress: (p) => send(wc(), 'evt:opt', p),
    });
    send(wc(), 'evt:opt', { done: true, summary });
    return summary;
  });

  // — Vitesse —
  handle('speed:run', async () => {
    try {
      const summary = await speed.runSpeedTest({
        onEvent: (p) => send(wc(), 'evt:speed', p),
      });
      const hist = [summary, ...(settings.get().speedHistory || [])].slice(0, 20);
      settings.set({ speedHistory: hist });
      events.emit({ type: 'speed', msg: `Débit : ${summary.download}↓ / ${summary.upload}↑ Mbps — ${summary.latency} ms`, level: 'ok' });
      return { ok: true, summary };
    } catch (e) {
      const msg = e.message || String(e);
      send(wc(), 'evt:speed', { phase: 'error', msg });
      return { ok: false, msg };
    }
  });
  handle('speed:history', () => settings.get().speedHistory || []);

  // — Wi-Fi —
  handle('wifi:scan', () => wifi.scan());
  handle('wifi:info', () => wifi.info());
  handle('wifi:recommend', async () => {
    const sc = await wifi.scan();
    const w = await wifi.info();
    return { scan: sc, current: w, recommendation: wifi.recommend(sc, w) };
  });
  handle('wifi:reconnect', () => wifi.reconnect());

  // — DNS —
  handle('dns:probe', () => dnsMod.probeAll());
  handle('dns:restore', () => dnsMod.restoreBackup());

  // — Données —
  handle('data:usage', () => data.usage());
  handle('data:saver', async (_e, on) => {
    const admin = await isAdmin();
    return data.setSaver(!!on, { admin });
  });
  handle('data:tips', () => data.tips());

  // — Surveillance —
  handle('monitor:state', () => monitor.state());
  handle('monitor:start', (_e, iv) => monitor.start(iv || settings.get().monitorInterval));
  handle('monitor:stop', () => monitor.stop());
  handle('monitor:autoheal', (_e, on) => {
    settings.set({ autoheal: !!on });
    return { ok: true, autoheal: !!on };
  });

  // — Événements —
  handle('events:list', () => events.list());
  handle('events:clear', () => {
    events.clear();
    return { ok: true };
  });

  // — Rapport —
  handle('report:export', async () => {
    const { text, json } = await report.buildReport();
    const date = new Date().toISOString().slice(0, 10);
    const p = shortcuts.saveDialog({
      title: 'Exporter le rapport opti-Muse',
      defaultPath: `opti-Muse-rapport-${date}.txt`,
    });
    if (!p) return { ok: false, canceled: true };
    const fs = require('node:fs');
    fs.writeFileSync(p, p.endsWith('.json') ? JSON.stringify(json, null, 2) : text, 'utf8');
    events.emit({ type: 'report', msg: `Rapport exporté → ${p}` });
    return { ok: true, path: p };
  });

  // — Réglages —
  handle('settings:get', () => settings.get());
  handle('settings:set', (_e, patch) => settings.set(patch || {}));
  handle('app:info', () => ({
    version,
    platform: process.platform,
    execPath: process.execPath,
    packaged: process.env.OPTIMUSE_PACKAGED === '1',
    userData: settings.userDataDir(),
  }));
  handle('app:autostart', (_e, on) => {
    if (!IS_WIN) return { ok: false };
    try {
      shortcuts.setAutostart(!!on, {
        target: process.execPath,
        icon: process.env.OPTIMUSE_ICON || '',
      });
      settings.set({ autostart: !!on });
      return { ok: true, on: !!on };
    } catch (e) {
      return { ok: false, msg: String(e) };
    }
  });
  handle('app:reboot', () => {
    if (!IS_WIN) return { ok: false };
    require('child_process').spawn('shutdown', ['/r', '/t', '15'], { windowsHide: true, detached: true }).unref();
    return { ok: true };
  });
}

module.exports = { register, dispatch, setCloser };
