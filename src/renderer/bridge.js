// bridge.js — api `window.optimuse` câblée sur bun-webview2 (window.bwv2).
// En l'absence de bwv2 (aperçu navigateur), rien n'est installé → mode démo.
'use strict';

// Appel résilient : en début de session, la page peut échouer sur
// « nothing exposed » tant que le main n'a pas fini d'exposer — on réessaie.
async function safeCall(name, ...args) {
  let err;
  for (let i = 0; i < 50; i++) {
    try {
      return await window.bwv2.call(name, ...args);
    } catch (e) {
      err = e;
      if (!/nothing exposed under/.test(String((e && e.message) || e))) throw e;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  throw err;
}

/** Erreurs JS renderer → journal principal (startup.log) + console. */
export function installErrorLog() {
  const report = (kind, msg) => {
    console.error('[opti-Muse]', kind, msg);
    try {
      if (window.bwv2) window.bwv2.call('invoke', 'app:log', [`${kind}: ${msg}`]).catch(() => {});
    } catch {}
  };
  window.addEventListener('error', (e) => report('error', `${e.message} @${e.filename || '?'}:${e.lineno || '?'}`));
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    report('unhandledrejection', (r && (r.message || r.stack)) || String(r));
  });
}

function createBridgeApi() {
  const subs = new Map();

  window.__optiPush = (ch, payload) => {
    const set = subs.get(ch);
    if (!set) return;
    for (const fn of Array.from(set)) {
      try {
        fn(payload);
      } catch {}
    }
  };

  const invoke = (ch, ...args) => safeCall('invoke', ch, args);

  function on(ch, fn) {
    if (!subs.has(ch)) subs.set(ch, new Set());
    subs.get(ch).add(fn);
    return () => subs.get(ch).delete(fn);
  }

  return {
    platform: 'win32',

    sys: {
      status: () => invoke('sys:status'),
      admin: () => invoke('sys:admin'),
      elevate: () => invoke('sys:elevate'),
      open: (uri) => invoke('sys:open', uri),
    },

    win: {
      minimize: () => window.bwv2.call('winctl', 'min'),
      maximize: () => window.bwv2.call('winctl', 'max'),
      close: () => window.bwv2.call('winctl', 'close'),
      isMaximized: async () => false,
      onMaximized: () => () => {},
    },

    diag: {
      run: () => invoke('diag:run'),
      onProgress: (cb) => on('evt:diag', cb),
    },

    opt: {
      list: () => invoke('opt:list'),
      select: (ids) => invoke('opt:select', ids),
      apply: (ids) => invoke('opt:apply', ids),
      onProgress: (cb) => on('evt:opt', cb),
      onLog: (cb) => on('evt:opt-log', cb),
    },

    speed: {
      run: () => invoke('speed:run'),
      history: () => invoke('speed:history'),
      onEvent: (cb) => on('evt:speed', cb),
    },

    wifi: {
      scan: () => invoke('wifi:scan'),
      info: () => invoke('wifi:info'),
      recommend: () => invoke('wifi:recommend'),
      reconnect: () => invoke('wifi:reconnect'),
    },

    dns: {
      probe: () => invoke('dns:probe'),
      restore: () => invoke('dns:restore'),
    },

    data: {
      usage: () => invoke('data:usage'),
      saver: (on2) => invoke('data:saver', on2),
      tips: () => invoke('data:tips'),
    },

    monitor: {
      state: () => invoke('monitor:state'),
      start: (iv) => invoke('monitor:start', iv),
      stop: () => invoke('monitor:stop'),
      autoheal: (on2) => invoke('monitor:autoheal', on2),
      onSample: (cb) => on('evt:monitor', cb),
    },

    events: {
      list: () => invoke('events:list'),
      clear: () => invoke('events:clear'),
      onUpdate: (cb) => on('evt:event', cb),
    },

    report: {
      export: () => invoke('report:export'),
    },

    settings: {
      get: () => invoke('settings:get'),
      set: (patch) => invoke('settings:set', patch),
    },

    app: {
      info: () => invoke('app:info'),
      autostart: (on2) => invoke('app:autostart', on2),
      reboot: () => invoke('app:reboot'),
      relaunchElevated: () => invoke('main:relaunch-elevated'),
      onElevating: (cb) => on('evt:elevating', cb),
    },
  };
}

export function installBridge() {
  try {
    if (window.bwv2 && !window.optimuse) {
      window.optimuse = createBridgeApi();
    }
  } catch {}
}
