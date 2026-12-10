// speed.js — test de débit/latence/jitter via les endpoints ouverts de Cloudflare.
'use strict';

const BASE = 'https://speed.cloudflare.com';
const DL_SIZES = [10e6, 25e6, 25e6];
const UL_SIZES = [5e6, 10e6];

function emit(onEvent, payload) {
  if (typeof onEvent === 'function') {
    try {
      onEvent(payload);
    } catch {}
  }
}

async function fetchTimed(url, opts = {}, timeoutMs = 30000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const t0 = performance.now();
  try {
    const res = await fetch(url, { ...opts, signal: ctrl.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    let bytes = 0;
    if (res.body) {
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value ? value.byteLength : 0;
      }
    } else {
      const buf = await res.arrayBuffer();
      bytes = buf.byteLength;
    }
    const elapsed = (performance.now() - t0) / 1000;
    return { bytes, elapsed, ms: Math.round(performance.now() - t0) };
  } finally {
    clearTimeout(timer);
  }
}

async function measureLatency(onEvent) {
  const times = [];
  for (let i = 0; i < 8; i++) {
    try {
      const r = await fetchTimed(`${BASE}/__down?bytes=0`, {}, 6000);
      if (i >= 2) times.push(r.ms); // 2 warm-ups
    } catch {
      if (i >= 2) times.push(null);
    }
    emit(onEvent, { phase: 'latency', progress: (i + 1) / 8 });
  }
  const valid = times.filter((t) => t != null);
  if (!valid.length) throw new Error('Latence : serveur de test injoignable (réseau ou pare-feu bloqué).');
  const avg = Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
  const mean = valid.reduce((a, b) => a + b, 0) / valid.length;
  const jitter = Math.round(Math.sqrt(valid.reduce((s, t) => s + (t - mean) ** 2, 0) / valid.length));
  emit(onEvent, { phase: 'latency:done', latency: avg, jitter });
  return { latency: avg, jitter, samples: valid };
}

async function measureDownload(onEvent) {
  const results = [];
  for (let i = 0; i < DL_SIZES.length; i++) {
    const size = DL_SIZES[i];
    try {
      const r = await fetchTimed(`${BASE}/__down?bytes=${Math.round(size)}`, {}, 45000);
      const mbps = (r.bytes * 8) / r.elapsed / 1e6;
      results.push(mbps);
      emit(onEvent, { phase: 'download', progress: (i + 1) / DL_SIZES.length, mbps: Math.round(mbps * 10) / 10 });
    } catch (e) {
      if (i === 0) throw new Error('Téléchargement impossible : ' + (e.message || e));
    }
  }
  if (!results.length) throw new Error('Aucune mesure de téléchargement.');
  const best = Math.max(...results);
  return Math.round(best * 10) / 10;
}

async function measureUpload(onEvent) {
  const results = [];
  for (let i = 0; i < UL_SIZES.length; i++) {
    const size = UL_SIZES[i];
    try {
      const body = Buffer.alloc(Math.round(size), 0x61);
      const r = await fetchTimed(
        `${BASE}/__up`,
        {
          method: 'POST',
          body,
          headers: { 'content-type': 'application/octet-stream', 'content-length': String(body.length) },
        },
        45000
      );
      const mbps = (size * 8) / r.elapsed / 1e6;
      results.push(mbps);
      emit(onEvent, { phase: 'upload', progress: (i + 1) / UL_SIZES.length, mbps: Math.round(mbps * 10) / 10 });
    } catch (e) {
      if (i === 0) throw new Error('Envoi impossible : ' + (e.message || e));
    }
  }
  if (!results.length) throw new Error('Aucune mesure d’envoi.');
  return Math.round(Math.max(...results) * 10) / 10;
}

async function runSpeedTest({ onEvent } = {}) {
  const t0 = Date.now();
  emit(onEvent, { phase: 'start' });
  const lat = await measureLatency(onEvent);
  const download = await measureDownload(onEvent);
  const upload = await measureUpload(onEvent);
  const summary = {
    latency: lat.latency,
    jitter: lat.jitter,
    download,
    upload,
    server: 'Cloudflare',
    at: Date.now(),
    durationMs: Date.now() - t0,
  };
  emit(onEvent, { phase: 'done', summary });
  return summary;
}

module.exports = { runSpeedTest };
