// dns.js — test de latence DNS (UDP natif), application du DNS le plus rapide.
'use strict';
const dgram = require('node:dgram');
const dns = require('node:dns');
const { runCmd, q, IS_WIN } = require('../sys');
const settings = require('../settings');

const RESOLVERS = [
  { name: 'Cloudflare', servers: ['1.1.1.1', '1.0.0.1'], family: 'Rapide + privé' },
  { name: 'Google', servers: ['8.8.8.8', '8.8.4.4'], family: 'Très fiable' },
  { name: 'Quad9', servers: ['9.9.9.9', '149.112.112.112'], family: 'Anti-malware' },
  { name: 'AdGuard', servers: ['94.140.14.14', '94.140.15.15'], family: 'Publicité/bloqueurs' },
  { name: 'OpenDNS', servers: ['208.67.222.222', '208.67.220.220'], family: 'Cisco' },
];

function buildQuery(name, id) {
  const parts = name.split('.').filter(Boolean);
  const header = Buffer.alloc(12);
  header.writeUInt16BE(id, 0);
  header.writeUInt16BE(0x0100, 2); // RD
  header.writeUInt16BE(1, 4); // QDCOUNT
  const tail = Buffer.from([0x00, 0x00, 0x01, 0x00, 0x00, 0x01]); // A IN
  return Buffer.concat([header, Buffer.concat(parts.map((p) => Buffer.concat([Buffer.from([p.length]), Buffer.from(p, 'utf8')]))), Buffer.from([0]), tail]);
}

function probeOnce(server, { timeout = 1500, name = 'example.com' } = {}) {
  return new Promise((resolve) => {
    const id = Math.floor(Math.random() * 65535);
    const sock = dgram.createSocket('udp4');
    let done = false;
    const finish = (ms) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try {
        sock.close();
      } catch {}
      resolve(ms);
    };
    const timer = setTimeout(() => finish(null), timeout);
    sock.on('error', () => finish(null));
    sock.on('message', (msg) => {
      if (msg.length >= 12 && msg.readUInt16BE(0) === id) {
        const rcode = msg.readUInt16BE(3) & 0x0f;
        finish(rcode === 0 ? Date.now() - start : null);
      }
    });
    const start = Date.now();
    try {
      sock.send(buildQuery(name, id), 53, server, () => {});
    } catch {
      finish(null);
    }
  });
}

async function probeServer(server) {
  const times = [];
  for (let i = 0; i < 3; i++) {
    const t = await probeOnce(server);
    if (t != null) times.push(t);
  }
  if (!times.length) return { server, rtt: null, ok: false };
  const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
  return { server, rtt: avg, ok: true, samples: times };
}

async function probeAll() {
  const results = [];
  for (const r of RESOLVERS) {
    let primary = await probeServer(r.servers[0]);
    let secondary = { server: r.servers[1], rtt: null, ok: false };
    if (!primary.ok) primary = await probeServer(r.servers[1]);
    if (primary.server !== r.servers[1]) secondary = await probeServer(r.servers[1]);
    results.push({
      ...r,
      primary,
      secondary,
      rtt: primary.ok ? primary.rtt : null,
      ok: primary.ok,
    });
  }
  results.sort((a, b) => (b.ok ? -1 : 0) - (a.ok ? -1 : 0) || (a.rtt ?? 1e9) - (b.rtt ?? 1e9));
  return results;
}

async function resolveCheck(host = 'example.com') {
  const t0 = Date.now();
  return new Promise((resolve) => {
    dns.lookup(host, { family: 4 }, (err, addr) => {
      resolve({ ok: !err, host, address: addr || null, rtt: Date.now() - t0, err: err ? String(err.message) : null });
    });
  });
}

function flush() {
  return runCmd('ipconfig /flushdns', { timeout: 10000 });
}

/** Applique le DNS primaire+secondaire sur une interface. */
async function applyServers(alias, primary, secondary) {
  if (!IS_WIN) return { ok: false, msg: 'Windows uniquement.' };
  const a = q(alias);
  const r1 = await runCmd(`netsh interface ipv4 set dns name="${a}" static ${q(primary)} primary validate=no`, { timeout: 12000 });
  let ok = r1.code === 0 && !/erreur|error|introuvable|not found/i.test(r1.stdout);
  if (ok && secondary) {
    await runCmd(`netsh interface ipv4 add dns name="${a}" ${q(secondary)} index=2 validate=no`, { timeout: 12000 });
  }
  return { ok, msg: (r1.stdout || '').trim() };
}

async function restoreDhcp(alias) {
  const a = q(alias);
  const r = await runCmd(`netsh interface ipv4 set dns name="${a}" source=dhcp`, { timeout: 12000 });
  return { ok: r.code === 0, msg: (r.stdout || '').trim() };
}

/** Teste tous les DNS, applique le plus rapide (avec sauvegarde de l'existant). */
async function applyFastest(alias, currentServers = []) {
  const results = await probeAll();
  const best = results.find((r) => r.ok);
  if (!best) return { ok: false, msg: 'Aucun résolveur joignable.', results };
  if (currentServers.length && !settings.get().dnsBackup) {
    settings.set({ dnsBackup: { alias, servers: currentServers } });
  }
  const applied = await applyServers(alias, best.primary.server, best.secondary.ok ? best.secondary.server : null);
  if (applied.ok) {
    settings.pushEvent({ type: 'dns', msg: `DNS → ${best.name} (${best.rtt} ms) sur « ${alias} »` });
  }
  return { ...applied, best, results };
}

async function restoreBackup() {
  const b = settings.get().dnsBackup;
  if (!b) return { ok: false, msg: 'Aucune sauvegarde DNS.' };
  const applied = await applyServers(b.alias, b.servers[0], b.servers[1]);
  if (applied.ok) settings.set({ dnsBackup: null });
  return applied;
}

module.exports = { RESOLVERS, probeAll, probeServer, resolveCheck, flush, applyServers, restoreDhcp, applyFastest, restoreBackup };
