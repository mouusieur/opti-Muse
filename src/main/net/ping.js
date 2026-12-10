// ping.js — ping avec parsing multilingue (FR/EN) et perte de paquets.
'use strict';
const { IS_WIN, runCmd } = require('../sys');

/**
 * Ping un hôte.
 * @returns {Promise<{sent:number, received:number, lossPct:number, avg:number|null, min:number|null, max:number|null, times:number[]}>}
 */
async function ping(host, { count = 4, timeout = 1000, size = null, dontFragment = false } = {}) {
  if (!IS_WIN) {
    const args = ['-c', String(count), '-W', String(Math.ceil(timeout / 1000))];
    if (size != null) args.push('-s', String(size));
    args.push(host);
    const r = await new Promise((res) => {
      const { execFile } = require('node:child_process');
      execFile('ping', args, { timeout: timeout * count + 3000 }, (err, stdout) =>
        res({ stdout: String(stdout || ''), code: err ? 1 : 0 })
      );
    });
    const times = [...r.stdout.matchAll(/time[=<]\s*(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
    const received = times.length;
    const loss = count > 0 ? Math.round(((count - received) / count) * 100) : 100;
    return {
      sent: count,
      received,
      lossPct: received === 0 ? 100 : loss,
      avg: received ? Math.round(times.reduce((a, b) => a + b, 0) / received) : null,
      min: received ? Math.round(Math.min(...times)) : null,
      max: received ? Math.round(Math.max(...times)) : null,
      times: times.map((t) => Math.round(t)),
    };
  }

  const parts = ['ping', '-n', String(count), '-w', String(timeout)];
  if (dontFragment) parts.push('-f');
  if (size != null) parts.push('-l', String(size));
  parts.push(host);
  const r = await runCmd(parts.join(' '), { timeout: timeout * count + 5000 });

  // Réponses : lignes contenant TTL (stable quelle que soit la langue).
  const lines = r.stdout.split(/\r?\n/);
  const replyLines = lines.filter((l) => /ttl\s*=/i.test(l));
  const times = [];
  for (const l of replyLines) {
    for (const m of l.matchAll(/(\d+)\s*ms/gi)) times.push(Number(m[1]));
  }
  // Certaines locales écrivent « temps=14 ms » — couvert par \d+ ms ci-dessus.
  const received = replyLines.length;
  const lossPct = count > 0 ? Math.round(((count - received) / count) * 100) : 100;
  const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;
  return {
    sent: count,
    received,
    lossPct: received === 0 ? 100 : lossPct,
    avg,
    min: times.length ? Math.min(...times) : null,
    max: times.length ? Math.max(...times) : null,
    times,
    raw: r.stdout,
  };
}

/** Recherche binaire du plus grand payload ICMP non fragmenté → MTU réel. */
async function probeMtu(target = '1.1.1.1') {
  const ok = async (size) => {
    const r = await ping(target, { count: 1, timeout: 800, size, dontFragment: true });
    return r.received > 0;
  };
  if (await ok(1472)) return { mtu: 1500, payload: 1472, target };
  let lo = 576 - 28; // payload min
  let hi = 1471;
  let best = lo;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (await ok(mid)) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return { mtu: best + 28, payload: best, target };
}

module.exports = { ping, probeMtu };
