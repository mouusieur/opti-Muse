// monitor.js — surveillance temps réel + auto-réparation des coupures.
'use strict';
const { IS_WIN } = require('../sys');
const { ping } = require('./ping');
const infoMod = require('./info');
const events = require('../events');
const settings = require('../settings');

const MAX_SAMPLES = 720; // ~1h à 5 s

let timer = null;
let running = false;
let samples = [];
let consecutiveFails = 0;
let healStep = 0;
let lastHealAt = 0;
let publicIp = null;
let ticks = 0;
const pushMod = require('../push');

function push(payload) {
  pushMod.send('evt:monitor', payload);
}

async function refreshPublicIp() {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch('https://speed.cloudflare.com/cdn-cgi/trace', { signal: ctrl.signal, cache: 'no-store' });
    const txt = await res.text();
    clearTimeout(t);
    const m = txt.match(/^ip=([\d.]+)$/m);
    if (m) publicIp = m[1];
  } catch {}
}

async function tick() {
  if (!IS_WIN) return;
  ticks++;
  const status = await infoMod.getStatus({ withPing: false });
  const gw = status.ip && status.ip.gateway;
  const gwPing = gw ? await ping(gw, { count: 2, timeout: 700 }) : null;
  const pubPing = await ping('1.1.1.1', { count: 2, timeout: 700 });
  if (ticks % 12 === 1) refreshPublicIp();

  const online = !!(gwPing && gwPing.received > 0) && pubPing.received > 0;
  const sample = {
    t: Date.now(),
    online,
    gw: gwPing ? { avg: gwPing.avg, loss: gwPing.lossPct } : null,
    pub: { avg: pubPing.avg, loss: pubPing.lossPct },
    signal: null,
  };
  samples.push(sample);
  if (samples.length > MAX_SAMPLES) samples = samples.slice(-MAX_SAMPLES);
  push({ type: 'sample', sample, publicIp });

  const prev = samples.length > 1 ? samples[samples.length - 2] : null;
  if (prev && prev.online && !online) {
    consecutiveFails = 0;
    events.emit({ type: 'net', msg: '⚠ Connexion perdue', level: 'warn' });
  } else if (prev && !prev.online && online) {
    consecutiveFails = 0;
    healStep = 0;
    events.emit({ type: 'net', msg: '✓ Connexion rétablie', level: 'ok' });
  }

  if (!online) {
    consecutiveFails++;
  } else {
    consecutiveFails = 0;
    healStep = 0;
  }

  const s = settings.get();
  if (s.autoheal && consecutiveFails >= 3 && Date.now() - lastHealAt > 120000) {
    await autoheal();
  }
}

async function autoheal() {
  lastHealAt = Date.now();
  const steps = [
    { id: 'flushDns', label: 'Vidage du cache DNS' },
    { id: 'reconnect', label: 'Réassociation Wi-Fi' },
    { id: 'adapterRestart', label: 'Redémarrage de la carte', admin: true },
  ];
  const step = steps[Math.min(healStep, steps.length - 1)];
  healStep = Math.min(healStep + 1, steps.length - 1);
  events.emit({ type: 'heal', msg: `Auto-réparation : ${step.label}…`, level: 'info' });
  push({ type: 'heal', step: step.id, label: step.label });
  try {
    const { applyOps } = require('./optimize');
    await applyOps([step.id], { admin: true, log: (m) => events.emit({ type: 'heal', msg: m }) });
  } catch (e) {
    events.emit({ type: 'heal', msg: 'Auto-réparation échouée : ' + (e.message || e), level: 'warn' });
  }
}

function start(intervalMs) {
  if (running) return state();
  running = true;
  consecutiveFails = 0;
  healStep = 0;
  const iv = Math.max(3000, Number(intervalMs) || 5000);
  timer = setInterval(() => {
    tick().catch(() => {});
  }, iv);
  tick().catch(() => {});
  events.emit({ type: 'monitor', msg: 'Surveillance active' });
  return state();
}

function stop() {
  running = false;
  clearInterval(timer);
  timer = null;
  events.emit({ type: 'monitor', msg: 'Surveillance en pause' });
  return state();
}

function state() {
  return {
    running,
    autoheal: !!settings.get().autoheal,
    interval: settings.get().monitorInterval || 5000,
    samples: samples.slice(-240),
    consecutiveFails,
    healStep,
    publicIp,
    uptimeSince: running && samples.length ? samples[0].t : null,
  };
}

module.exports = { start, stop, state };
