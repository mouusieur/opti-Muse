// data.js — consommation de données en direct + mode Économie.
'use strict';
const { IS_WIN } = require('../sys');
const infoMod = require('./info');
const settings = require('../settings');
const { dataSaverApply } = require('./optimize');

let last = null; // { at, byName: {name:{rx,tx}} }
let session = { rx: 0, tx: 0, start: Date.now() };

async function usage() {
  if (!IS_WIN) {
    return { supported: false, adapters: [], rates: { rx: 0, tx: 0 }, session, publicIp: null };
  }
  const status = await infoMod.getStatus({ withPing: false });
  const now = Date.now();
  const adapters = (status.stats || []).map((s) => ({ name: s.name, rx: Number(s.rx), tx: Number(s.tx) }));

  let rateRx = 0;
  let rateTx = 0;
  if (last) {
    const dt = (now - last.at) / 1000;
    if (dt > 0.4) {
      for (const a of adapters) {
        const prev = last.byName[a.name];
        if (!prev) continue;
        let dRx = a.rx - prev.rx;
        let dTx = a.tx - prev.tx;
        if (dRx < 0 || dTx < 0) continue; // compteur réinitialisé (reboot carte)
        session.rx += dRx;
        session.tx += dTx;
        rateRx += dRx / dt;
        rateTx += dTx / dt;
      }
      last = { at: now, byName: Object.fromEntries(adapters.map((a) => [a.name, { rx: a.rx, tx: a.tx }])) };
    }
  } else {
    last = { at: now, byName: Object.fromEntries(adapters.map((a) => [a.name, { rx: a.rx, tx: a.tx }])) };
  }

  return {
    supported: true,
    adapters,
    rates: { rx: Math.round(rateRx), tx: Math.round(rateTx) },
    session: { ...session, ms: now - session.start },
    saver: !!settings.get().dataSaver,
    at: now,
  };
}

async function setSaver(on, { admin = false } = {}) {
  const res = await dataSaverApply(!!on, { admin, log: () => {} });
  if (res.ok) settings.set({ dataSaver: !!on });
  return { ...res, saver: !!settings.get().dataSaver };
}

function tips() {
  return [
    {
      id: 'saver',
      title: 'Activer le Mode Économie',
      desc: 'Couper le P2P des mises à jour, marquer le Wi-Fi en « données limitées » et suspendre les apps d’arrière-plan.',
      action: 'toggleSaver',
      gain: 'jusqu’à −30 % de données',
    },
    {
      id: 'dousage',
      title: 'Voir la consommation par application',
      desc: 'Ouvrir le moniteur de données Windows pour repérer les applications gourmandes.',
      action: { type: 'ms-settings', uri: 'ms-settings:datausage' },
      gain: 'visibilité',
    },
    {
      id: 'onedsync',
      title: 'Suspendre OneDrive / synchronisations',
      desc: 'En 4G ou connexion limitée, mettez les synchronisations en pause (OneDrive, Google Drive, Steam…).',
      action: { type: 'ms-settings', uri: 'ms-settings:accounts' },
      gain: '−20 % en mobilité',
    },
    {
      id: 'wupdate',
      title: 'Windows Update en mises à jour différées',
      desc: 'Programmez les mises à jour lourdes sur les heures creuses et le Wi-Fi illimité.',
      action: { type: 'ms-settings', uri: 'ms-settings:windowsupdate' },
      gain: 'zéro surprise',
    },
    {
      id: 'browser',
      title: 'Navigateur allégé',
      desc: 'Bloquez les vidéos autoplay et les trackers : « Données » dans les réglages du navigateur, ou installez un bloqueur.',
      action: 'none',
      gain: '−10 % de vidéo',
    },
    {
      id: 'domode',
      title: 'Garder la distribution P2P désactivée',
      desc: 'Windows partage vos mises à jour avec d’autres PC. opti-Muse le coupe — vérifiez que la politique reste appliquée.',
      action: { op: 'doOff' },
      gain: 'débit + données',
    },
  ];
}

module.exports = { usage, setSaver, tips };
