// wifi.js — scan Wi-Fi (netsh, parsing multilingue), recommandation de canal, reconnexion.
'use strict';
const { runCmd, q, sleep, IS_WIN } = require('../sys');

// Mots-clés de canal dans les locales Windows les plus courantes.
const CHANNEL_RE =
  /(?:\bChannel\b|\bCanal\b|\bKanal\b|\bCanale\b|\bKanaal\b|\bKanaal\b|\bКанал\b|\bЧанал\b|\bKanał\b|\bCanal\b|\bканал\b|\bКанал\b)\s*[:：]\s*(\d{1,3})/i;
const SIGNAL_RE = /(\d{1,3})\s*%/;
const BSSID_RE = /\b((?:[0-9a-f]{2}:){5}[0-9a-f]{2})\b/i;

function bandOf(channel) {
  if (channel == null) return null;
  if (channel >= 1 && channel <= 14) return '2.4 GHz';
  if (channel >= 32 && channel <= 165) return '5 GHz';
  if (channel >= 169) return '6 GHz';
  return null;
}

function parseScan(output) {
  const nets = [];
  let cur = null;
  const lines = String(output || '').split(/\r?\n/);
  for (const line of lines) {
    const ssid = line.match(/^\s*SSID\s+\d+\s*[:：]\s*(.*)$/i);
    if (ssid) {
      cur = { ssid: ssid[1].trim(), bssid: null, signal: null, channel: null, radio: null, band: null };
      nets.push(cur);
      continue;
    }
    if (!cur) continue;
    const bssid = line.match(BSSID_RE);
    if (bssid && /bssid/i.test(line)) {
      cur.bssid = bssid[1].toLowerCase();
      continue;
    }
    const ch = line.match(CHANNEL_RE);
    if (ch) {
      cur.channel = Number(ch[1]);
      cur.band = bandOf(cur.channel);
      continue;
    }
    const sig = line.match(SIGNAL_RE);
    if (sig && /signal|signal\b|qualit|señal|segnale|signaal|сигнал/i.test(line)) {
      cur.signal = Number(sig[1]);
      continue;
    }
    const radio = line.match(/^\s*(?:Radio type|Type de radio|Funktyp|Radio tipo|Radiotype|Radiotype|Тип радио)\s*[:：]\s*(.+)$/i);
    if (radio) cur.radio = radio[1].trim();
  }
  return nets.filter((n) => n.ssid);
}

function parseInterfaces(output) {
  const o = String(output || '');
  const grab = (re) => {
    const m = o.match(re);
    return m ? m[1].trim() : null;
  };
  const ssid = grab(/^\s*SSID\s*[:：]\s*(.+)$/im);
  const bssid = grab(/^\s*BSSID\s*[:：]\s*(.+)$/im);
  const signal = grab(/^\s*(?:Signal|Qualité du signal|Señal|Segnale|Signaal)\s*[:：]\s*(\d{1,3})\s*%/im);
  const channel = grab(CHANNEL_RE);
  const radio = grab(/^\s*(?:Radio type|Type de radio|Funktyp|Radio tipo|Radiotype|Тип радио)\s*[:：]\s*(.+)$/im);
  const state = grab(/^\s*(?:State|État|Estado|Stato|Status|Состояние)\s*[:：]\s*(.+)$/im);
  return {
    ssid: ssid || null,
    bssid: bssid || null,
    signal: signal ? Number(signal) : null,
    channel: channel ? Number(channel) : null,
    band: channel ? bandOf(Number(channel)) : null,
    radio: radio || null,
    state: state || null,
    connected: !!(ssid && signal),
  };
}

async function scan() {
  if (!IS_WIN) return { ok: false, networks: [] };
  const r = await runCmd('netsh wlan show networks mode=bssid', { timeout: 15000 });
  const networks = parseScan(r.stdout);
  // Fusionne les BSSID d'un même SSID.
  const bySsid = new Map();
  for (const n of networks) {
    const key = n.ssid;
    if (!bySsid.has(key)) bySsid.set(key, { ssid: n.ssid, signal: n.signal, channel: n.channel, band: n.band, radio: n.radio, bssids: [] });
    const g = bySsid.get(key);
    if (n.signal != null) g.signal = Math.max(g.signal ?? 0, n.signal);
    if (n.channel != null && g.channel == null) g.channel = n.channel;
    if (n.bssid) g.bssids.push(n.bssid);
  }
  const list = [...bySsid.values()].map((g) => ({ ...g, band: bandOf(g.channel) }));
  list.sort((a, b) => (b.signal ?? 0) - (a.signal ?? 0));
  return { ok: true, networks: list, at: Date.now() };
}

async function info() {
  if (!IS_WIN) return { connected: false };
  const r = await runCmd('netsh wlan show interfaces', { timeout: 12000 });
  return { connected: parseInterfaces(r.stdout).connected, ...parseInterfaces(r.stdout) };
}

/**
 * Recommandation de canal pour le routeur (analyse côté client — le canal
 * de l'AP se règle sur le routeur, on fournit donc le meilleur conseil).
 */
function recommend(scanResult, current) {
  const nets = (scanResult.networks || []).filter((n) => n.channel != null);
  const interference = (candidates, spread) =>
    candidates.map((c) => {
      let score = 0;
      const users = [];
      for (const n of nets) {
        if (n.band === '2.4 GHz' && c <= 14) {
          if (Math.abs(n.channel - c) <= spread) {
            score += (n.signal ?? 30) / 100;
            users.push({ ssid: n.ssid, channel: n.channel, signal: n.signal });
          }
        } else if (n.band === '5 GHz' && c > 14) {
          if (Math.abs(n.channel - c) <= spread) {
            score += (n.signal ?? 30) / 100;
            users.push({ ssid: n.ssid, channel: n.channel, signal: n.signal });
          }
        }
      }
      return { channel: c, score: Math.round(score * 10) / 10, count: users.length, users };
    });

  const ch24 = interference([1, 6, 11], 2).sort((a, b) => a.score - b.score);
  const ch5 = interference([36, 40, 44, 48, 149, 153, 157, 161], 1).sort((a, b) => a.score - b.score);

  const currentChannel = current && current.channel;
  const currentBand = currentChannel ? bandOf(currentChannel) : null;
  const pool = currentBand === '5 GHz' ? ch5 : ch24;
  const best = pool[0] || null;
  const currentEntry = pool.find((c) => c.channel === currentChannel) || null;

  return {
    current: currentChannel,
    currentBand,
    best24: ch24[0] || null,
    best5: ch5[0] || null,
    recommended: best,
    congestion24: ch24,
    congestion5: ch5,
    advice:
      currentEntry && best && best.channel !== currentEntry.channel
        ? `Votre canal ${currentChannel} est encombré (${currentEntry.count} réseaux proches). Le canal ${best.channel} est plus dégagé : à régler sur votre routeur (interface d'administration → Wi-Fi).`
        : currentEntry
          ? `Votre canal ${currentChannel} est déjà l'un des moins encombrés.`
          : 'Analyse terminée — consultez les recommandations par bande.',
  };
}

/** Re-association Wi-Fi (déconnecte puis reconnexion au profil). */
async function reconnect(ssid) {
  if (!IS_WIN) return { ok: false, msg: 'Non disponible hors Windows.' };
  const name = q(ssid);
  await runCmd('netsh wlan disconnect', { timeout: 8000 });
  await sleep(900);
  const r = await runCmd(`netsh wlan connect name="${name}"`, { timeout: 10000 });
  const ok = /successfully|succès|succès|connexion|connected/i.test(r.stdout) || r.code === 0;
  await sleep(1200);
  return { ok, msg: ok ? `Reconnecté à « ${ssid} ».` : (r.stdout || r.stderr || 'Échec de la reconnexion.').trim() };
}

module.exports = { scan, info, recommend, reconnect, parseScan, parseInterfaces, bandOf };
