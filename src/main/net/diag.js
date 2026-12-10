// diag.js — diagnostic réseau complet :13 vérifications avec corrections associées.
'use strict';
const { runCmd, runPS, IS_WIN } = require('../sys');
const { ping, probeMtu } = require('./ping');
const infoMod = require('./info');
const wifi = require('./wifi');
const dnsMod = require('./dns');

const CHECKS = [
  {
    id: 'link',
    title: 'Liaison réseau',
    desc: 'Carte réseau active et adresse IPv4 attribuée',
    icon: 'link',
    severity: 'critical',
    async run(ctx) {
      const a = ctx.status.adapter;
      const ip = ctx.status.ip;
      if (!a) return { status: 'fail', detail: 'Aucune carte réseau détectée.', hint: 'Vérifiez le pilote de votre carte dans le Gestionnaire de périphériques.' };
      if (!/^up$/i.test(String(a.status || '').trim())) {
        return { status: 'fail', detail: `Carte « ${a.name} » en état ${a.status}.`, hint: 'Activez la carte (clic droit → Activer) ou redémarrez le pilote.', fixId: 'adapterRestart' };
      }
      if (!ip || !ip.address) return { status: 'fail', detail: 'Aucune adresse IPv4.', hint: 'Renouvelez le bail DHCP.', fixId: 'renewDhcp' };
      return { status: 'ok', detail: `${a.name} — ${ip.address}/${ip.prefix ?? 24} — ${a.speed || ''}`.trim() };
    },
  },
  {
    id: 'dhcp',
    title: 'Bail IP (DHCP)',
    desc: 'Adresse valide, pas d’adresse de secours 169.254.x.x',
    icon: 'ip',
    severity: 'critical',
    async run(ctx) {
      const ip = ctx.status.ip;
      if (!ip || !ip.address) return { status: 'skip', detail: 'Aucune adresse IP.' };
      if (/^169\.254\./.test(ip.address)) {
        return { status: 'fail', detail: `Adresse de secours ${ip.address} : le routeur n’a pas répondu.`, hint: 'Renouvelez le bail et redémarrez le routeur.', fixId: 'renewDhcp' };
      }
      return { status: 'ok', detail: ip.dhcp ? `DHCP — ${ip.address}` : `Statique — ${ip.address}` };
    },
  },
  {
    id: 'gateway',
    title: 'Passerelle (routeur)',
    desc: 'Réactivité et perte de paquets vers votre routeur',
    icon: 'router',
    severity: 'critical',
    async run(ctx) {
      if (!ctx.status.ip || !ctx.status.ip.gateway) return { status: 'fail', detail: 'Passerelle par défaut introuvable.', hint: 'Renouvelez le bail DHCP.', fixId: 'renewDhcp' };
      const p = await ping(ctx.status.ip.gateway, { count: 4, timeout: 900 });
      if (p.received === 0) return { status: 'fail', detail: 'Routeur injoignable (0/4 réponses).', hint: 'Redémarrez le routeur ; testez aussi en filaire.' };
      if (p.lossPct > 0) return { status: 'warn', detail: `Perte ${p.lossPct}% — ${p.avg} ms de latence.`, hint: 'Interférence Wi-Fi probable : changez de canal ou de bande.' };
      if (p.avg > 80) return { status: 'warn', detail: `Latence élevée : ${p.avg} ms.`, hint: 'Rapprochez-vous du routeur ou changez de canal.' };
      return { status: 'ok', detail: `${p.avg} ms — 0% de perte` };
    },
  },
  {
    id: 'internet',
    title: 'Accès Internet',
    desc: 'Réactivité vers Internet (1.1.1.1)',
    icon: 'globe',
    severity: 'critical',
    async run(ctx) {
      const p = await ping('1.1.1.1', { count: 4, timeout: 1000 });
      if (p.received === 0) return { status: 'fail', detail: 'Internet injoignable alors que le routeur répond.', hint: 'Souvent un DNS/pare-feu défaillant : appliquez les corrections rapides.', fixId: 'flushDns' };
      if (p.lossPct > 10) return { status: 'warn', detail: `Perte ${p.lossPct}% vers Internet — ${p.avg} ms.`, hint: 'Connexion instable : vérifiez le signal Wi-Fi et le canal.' };
      return { status: 'ok', detail: `${p.avg} ms — ${p.lossPct}% de perte` };
    },
  },
  {
    id: 'dns',
    title: 'Résolution DNS',
    desc: 'Noms de domaine résolus rapidement',
    icon: 'dns',
    severity: 'critical',
    async run(ctx) {
      const res = await dnsMod.resolveCheck('example.com');
      if (!res.ok) return { status: 'fail', detail: `Échec de résolution (${res.err}).`, hint: 'Le cache ou le DNS de l’ISP est défaillant : appliquez le DNS le plus rapide.', fixId: 'dnsFast' };
      const servers = (ctx.status.ip && ctx.status.ip.dns) || [];
      let fastest = null;
      if (servers.length) {
        const probe = await dnsMod.probeServer(servers[0]);
        fastest = probe.ok ? probe.rtt : null;
      }
      if (fastest == null) return { status: 'warn', detail: `Résolution OK (${res.rtt} ms) mais le DNS configuré ne répond pas au test.`, hint: 'Basculez sur un DNS public rapide.', fixId: 'dnsFast' };
      if (fastest > 150) return { status: 'warn', detail: `DNS lent : ${fastest} ms.`, hint: 'Basculez sur un DNS public rapide.', fixId: 'dnsFast' };
      return { status: 'ok', detail: `${servers[0]} — ${fastest} ms` };
    },
  },
  {
    id: 'signal',
    title: 'Signal Wi-Fi',
    desc: 'Puissance de la liaison sans-fil',
    icon: 'wifi',
    severity: 'warn',
    needsWifi: true,
    async run(ctx) {
      const w = ctx.wifi;
      if (!w || !w.connected) return { status: 'skip', detail: 'Pas de connexion Wi-Fi active (filaire ?).' };
      const s = w.signal;
      if (s == null) return { status: 'skip', detail: 'Signal non disponible.' };
      if (s < 40) return { status: 'fail', detail: `Signal faible : ${s}%.`, hint: 'Rapprochez-vous du routeur ou ajoutez un répéteur/mesh. Testez la bande 2.4 GHz.' };
      if (s < 65) return { status: 'warn', detail: `Signal moyen : ${s}%.`, hint: 'Instabilité possible. Préférez le 5 GHz si proche, ou le 2.4 GHz si éloigné.' };
      return { status: 'ok', detail: `${s}% — ${w.band || ''} — canal ${w.channel || '?'}`.trim() };
    },
  },
  {
    id: 'congestion',
    title: 'Canal Wi-Fi encombré',
    desc: 'Nombre de réseaux voisins sur votre canal',
    icon: 'channels',
    severity: 'warn',
    needsWifi: true,
    async run(ctx) {
      const w = ctx.wifi;
      if (!w || !w.connected || !w.channel) return { status: 'skip', detail: 'Pas de canal courant.' };
      const sc = await wifi.scan();
      if (!sc.ok || !sc.networks.length) return { status: 'skip', detail: 'Scan impossible (Wi-Fi désactivé ?).' };
      const rec = wifi.recommend(sc, w);
      const cur = (rec.congestion24.concat(rec.congestion5)).find((c) => c.channel === w.channel);
      const rivals = cur ? cur.count : 0;
      if (rivals >= 4) return { status: 'warn', detail: `${rivals} réseaux partagent le canal ${w.channel}.`, hint: rec.advice };
      if (w.band === '2.4 GHz' && w.channel !== 1 && w.channel !== 6 && w.channel !== 11) {
        return { status: 'warn', detail: `Canal ${w.channel} : les réseaux voisins se chevauchent.`, hint: 'Réglez le canal 1, 6 ou 11 sur le routeur.' };
      }
      return { status: 'ok', detail: `${rivals} réseau(x) proche(s) — canal ${w.channel}` };
    },
  },
  {
    id: 'powerSave',
    title: 'Économie d’énergie Wi-Fi',
    desc: 'Windows ne doit jamais couper la carte pour « économiser »',
    icon: 'bolt',
    severity: 'critical',
    needsWifi: true,
    async run(ctx) {
      const ps = ctx.status.powerSave;
      if (!ps || !ps.wifi.length) return { status: 'skip', detail: 'Carte Wi-Fi non trouvée dans le registre.' };
      const on = ps.wifi.filter((w) => w.saving);
      if (on.length) {
        return {
          status: 'fail',
          detail: `Économie d’énergie ACTIVE sur ${on.map((w) => w.name).join(', ')} — cause n°1 des déconnexions aléatoires.`,
          hint: 'Désactivez : « Autoriser l’ordinateur à éteindre ce périphérique ».',
          fixId: 'powerSaveOff',
        };
      }
      return { status: 'ok', detail: 'Économie d’énergie désactivée sur la carte Wi-Fi.' };
    },
  },
  {
    id: 'driver',
    title: 'Pilote de la carte',
    desc: 'Version et ancienneté du pilote réseau',
    icon: 'chip',
    severity: 'info',
    async run(ctx) {
      const a = ctx.status.adapter;
      if (!a || !a.driverVersion) return { status: 'skip', detail: 'Pilote non lisible.' };
      if (!a.driverDate) return { status: 'ok', detail: `Pilote ${a.driverVersion}.` };
      const years = (Date.now() - new Date(a.driverDate).getTime()) / (365.25 * 24 * 3600 * 1000);
      if (years > 4) {
        return {
          status: 'warn',
          detail: `Pilote ancien : ${a.driverVersion} (${a.driverDate}).`,
          hint: 'Mettez à jour depuis le site du fabricant (Intel/Realtek/…) ou Windows Update → options facultatives.',
        };
      }
      return { status: 'ok', detail: `Pilote ${a.driverVersion} du ${a.driverDate}.` };
    },
  },
  {
    id: 'profile',
    title: 'Profil réseau',
    desc: 'Réseau privé = pare-feu adapté, pas de blocage silencieux',
    icon: 'shield',
    severity: 'warn',
    async run(ctx) {
      const p = ctx.status.profile;
      if (!p) return { status: 'skip', detail: 'Aucun profil de connexion.' };
      if (/public/i.test(p.category)) {
        return { status: 'warn', detail: `Profil « Public » : le pare-feu bloque beaucoup de trafic.`, hint: 'Passez en profil Privé (maison/bureau).', fixId: 'privateProfile' };
      }
      return { status: 'ok', detail: `Profil ${p.category} — ${p.name || ''}`.trim() };
    },
  },
  {
    id: 'mtu',
    title: 'Taille MTU',
    desc: 'Paquets optima évitant fragmentation et « sites qui ne chargent pas »',
    icon: 'package',
    severity: 'warn',
    async run(ctx) {
      const target = ctx.status.ip && ctx.status.ip.gateway ? ctx.status.ip.gateway : '1.1.1.1';
      const first = await ping(target, { count: 1, timeout: 800, size: 1472, dontFragment: true });
      if (first.received > 0) return { status: 'ok', detail: 'MTU 1500 — aucun problème de fragmentation.' };
      const m = await probeMtu(target);
      if (m.mtu >= 1492) return { status: 'ok', detail: `MTU ${m.mtu}.` };
      if (m.mtu >= 1400) return { status: 'warn', detail: `MTU dégradé : ${m.mtu} (optimal 1500).`, hint: 'Corrigez le MTU de l’interface.', fixId: 'mtuFix' };
      return { status: 'warn', detail: `MTU très bas : ${m.mtu}.`, hint: 'Corrigez le MTU ; si ça persiste, vérifiez la box/routeur.', fixId: 'mtuFix' };
    },
  },
  {
    id: 'proxy',
    title: 'Proxy parasite',
    desc: 'Un proxy oublié casse tout (sites bloqués, lenteurs)',
    icon: 'proxy',
    severity: 'warn',
    async run(ctx) {
      const r = await runCmd('netsh winhttp show proxy', { timeout: 8000 });
      const winhttpSet = /https?:\/\/|socks/i.test(r.stdout);
      const reg = await runPS(
        "$s=(Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings' -ErrorAction SilentlyContinue); if($s.ProxyEnable -eq 1){'ON'}else{'OFF'}"
      );
      const inetSet = /ON/.test(reg.stdout);
      if (winhttpSet || inetSet) {
        return {
          status: 'warn',
          detail: `Proxy actif${winhttpSet ? ' (WinHTTP)' : ''}${inetSet ? ' (Internet Explorer/Edge)' : ''}.`,
          hint: 'Retirez-le sauf si votre entreprise l’exige.',
          fixId: 'proxyOff',
        };
      }
      return { status: 'ok', detail: 'Aucun proxy configuré.' };
    },
  },
  {
    id: 'autotune',
    title: 'Auto-étalage TCP',
    desc: 'Fenêtre de réception TCP adaptative (débit maximal)',
    icon: 'tcp',
    severity: 'warn',
    async run() {
      const r = await runCmd('netsh int tcp show global', { timeout: 8000 });
      const m =
        r.stdout.match(/(?:Auto-Tuning Level|auto-étalage|étalage de la fenêtre|Receive Window Auto-Tuning)\s*[:：]\s*(\S+)/i) ||
        r.stdout.match(/^\s*(normal|disabled|restricted|highlyrestricted)\s*$/im);
      if (!m) return { status: 'skip', detail: 'Paramètre non lisible sur cette version de Windows.' };
      const v = (m[1] || '').toLowerCase();
      if (v === 'normal') return { status: 'ok', detail: 'Auto-étalage TCP : normal.' };
      return {
        status: 'warn',
        detail: `Auto-étalage TCP : ${m[1]} — le débit est bridé.`,
        hint: 'Remettez la fenêtre de réception en mode normal.',
        fixId: 'tcpTuning',
      };
    },
  },
];

async function buildContext() {
  const status = await infoMod.getStatus({ withPing: false });
  let wifiInfo = { connected: false };
  try {
    wifiInfo = await wifi.info();
  } catch {}
  return { status, wifi: wifiInfo };
}

async function runDiagnostic({ onProgress } = {}) {
  const results = [];
  const ctx = await buildContext();
  const active = CHECKS.filter((c) => !c.needsWifi || (ctx.wifi && ctx.wifi.connected));

  for (let i = 0; i < active.length; i++) {
    const c = active[i];
    if (onProgress) {
      try {
        onProgress({ index: i, total: active.length, check: c });
      } catch {}
    }
    let result;
    try {
      result = await c.run(ctx);
    } catch (e) {
      result = { status: 'skip', detail: 'Vérification impossible : ' + (e.message || e) };
    }
    results.push({ ...c, run: undefined, ...result });
  }

  if (onProgress) {
    try {
      onProgress({ index: active.length, total: active.length, check: null });
    } catch {}
  }

  // Score : ok=1, warn=0.55, fail=0.15, skip exclu
  const scored = results.filter((r) => r.status !== 'skip');
  const weight = { ok: 1, warn: 0.55, fail: 0.15 };
  const score = scored.length
    ? Math.round((scored.reduce((s, r) => s + (weight[r.status] ?? 1), 0) / scored.length) * 100)
    : 0;

  const summary = {
    score,
    at: Date.now(),
    results,
    counts: {
      ok: results.filter((r) => r.status === 'ok').length,
      warn: results.filter((r) => r.status === 'warn').length,
      fail: results.filter((r) => r.status === 'fail').length,
      skip: results.filter((r) => r.status === 'skip').length,
    },
  };
  return summary;
}

module.exports = { runDiagnostic, CHECKS };
