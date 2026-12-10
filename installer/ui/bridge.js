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

  const call = (sub, args) => window.bwv2.call('setup', sub, args);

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
