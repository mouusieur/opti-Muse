// bridge.js — window.setupApi câblée sur bun-webview2 (window.bwv2).
'use strict';

(function () {
  if (!window.bwv2 || window.setupApi) return;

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

  function on(ch, fn) {
    if (!subs.has(ch)) subs.set(ch, new Set());
    subs.get(ch).add(fn);
    return () => subs.get(ch).delete(fn);
  }

  // Résilient : réessaie si le main n'a pas encore exposé « setup ».
  async function call(sub, args) {
    let err;
    for (let i = 0; i < 50; i++) {
      try {
        return await window.bwv2.call('setup', sub, args);
      } catch (e) {
        err = e;
        if (!/nothing exposed under/.test(String((e && e.message) || e))) throw e;
        await new Promise((r) => setTimeout(r, 100));
      }
    }
    throw err;
  }

  window.setupApi = {
    state: () => call('state'),
    chooseFolder: () => call('chooseFolder'),
    install: (opts) => call('install', opts),
    launch: (exe) => call('launch', { exe }),
    openPath: (p) => call('openPath', { path: p }),
    close: () => call('close'),
    onProgress: (cb) => on('setup:progress', cb),
  };
})();
