// report.js — génération d'un rapport de diagnostic exportable.
'use strict';
const infoMod = require('./net/info');
const settings = require('./settings');
const monitor = require('./net/monitor');
const events = require('./events');

function fmtTs(t) {
  try {
    return new Date(t).toLocaleString('fr-FR');
  } catch {
    return String(t);
  }
}

async function buildReport() {
  const status = await infoMod.getStatus({ withPing: true });
  const s = settings.get();
  const lastDiag = s.lastDiag || null;
  const mon = monitor.state();
  const evts = events.list().slice(0, 40);

  const lines = [];
  lines.push('════════════════════════════════════════════════');
  lines.push('  RAPPORT opti-Muse');
  lines.push(`  Généré le ${fmtTs(Date.now())}`);
  lines.push('════════════════════════════════════════════════');
  lines.push('');
  lines.push('— SYSTÈME —');
  lines.push(`Plateforme      : ${process.platform} ${process.arch}`);
  lines.push(`opti-Muse       : ${require('./version')}`);
  lines.push('');
  lines.push('— CONNEXION —');
  if (status.supported) {
    lines.push(`État            : ${status.online ? 'EN LIGNE' : 'HORS LIGNE'}`);
    if (status.adapter) {
      lines.push(`Carte           : ${status.adapter.name} (${status.adapter.desc})`);
      lines.push(`Vitesse lien    : ${status.adapter.speed || '?'}`);
      lines.push(`Pilote          : ${status.adapter.driverVersion || '?'} du ${status.adapter.driverDate || '?'}`);
    }
    if (status.ip) {
      lines.push(`Adresse IPv4    : ${status.ip.address}/${status.ip.prefix} ${status.ip.dhcp ? '(DHCP)' : '(statique)'}`);
      lines.push(`Passerelle      : ${status.ip.gateway || '—'}`);
      lines.push(`DNS             : ${(status.ip.dns || []).join(', ') || '—'}`);
    }
    if (status.profile) lines.push(`Profil          : ${status.profile.name} [${status.profile.category}]`);
    if (status.latency) lines.push(`Latence routeur : ${status.latency.avg ?? '—'} ms (perte ${status.latency.loss}%)`);
    lines.push(`Éco. énergie    : ${status.powerSave && status.powerSave.anySaving ? 'ACTIVE (risque de coupure)' : 'désactivée'}`);
  } else {
    lines.push('Non-Windows — rapport partiel.');
  }
  lines.push(`IP publique     : ${mon.publicIp || '—'}`);
  lines.push('');
  lines.push('— DIAGNOSTIC —');
  if (lastDiag) {
    lines.push(`Score : ${lastDiag.score}/100  (${fmtTs(lastDiag.at)})`);
    for (const r of lastDiag.results || []) {
      const mark = r.status === 'ok' ? '✓' : r.status === 'warn' ? '!' : r.status === 'fail' ? '✗' : '·';
      lines.push(`  ${mark} ${r.title.padEnd(28)} ${r.detail || ''}`);
      if (r.hint && r.status !== 'ok') lines.push(`      → ${r.hint}`);
    }
  } else {
    lines.push('Aucun diagnostic enregistré — lancez un diagnostic dans l’app.');
  }
  lines.push('');
  lines.push('— SURVEILLANCE —');
  lines.push(`Actif : ${mon.running ? 'oui' : 'non'} — auto-réparation : ${mon.autoheal ? 'activée' : 'désactivée'}`);
  lines.push(`Échantillons : ${mon.samples.length}`);
  lines.push('');
  lines.push('— ÉVÉNEMENTS RÉCENTS —');
  for (const e of evts.reverse()) {
    lines.push(`  [${fmtTs(e.t)}] ${e.msg}`);
  }
  lines.push('');
  lines.push('════════════════════════════════════════════════');
  lines.push('Généré par opti-Muse — optimiseur réseau');

  const json = {
    generatedAt: new Date().toISOString(),
    version: require('./version'),
    status,
    lastDiag,
    monitor: { running: mon.running, autoheal: mon.autoheal, publicIp: mon.publicIp, samples: mon.samples.slice(-100) },
    events: evts,
  };
  return { text: lines.join('\n'), json };
}

module.exports = { buildReport };
