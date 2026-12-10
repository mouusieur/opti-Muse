// optimize.js — registre des optimisations applicables (chaque op est journalisée).
'use strict';
const { runCmd, runPS, q, pq, sleep, IS_WIN } = require('../sys');
const { ping, probeMtu } = require('./ping');
const infoMod = require('./info');
const dnsMod = require('./dns');
const wifi = require('./wifi');
const settings = require('../settings');
const events = require('../events');

const PS_POWER_SAVE = `
$adapters = @(Get-NetAdapter -ErrorAction SilentlyContinue | Where-Object { $_.InterfaceDescription -match 'Wi-Fi|Wireless|WLAN|802\\.11|Sans-fil' -or $_.MediaType -match '802\\.11' })
$descs = @($adapters | ForEach-Object { $_.InterfaceDescription })
$names = @($adapters | ForEach-Object { $_.Name })
$script:fixed = 0
$cls = 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e972-e325-11ce-bfc1-08002be10318}'
Get-ChildItem $cls -ErrorAction SilentlyContinue | ForEach-Object {
  $d = $_.GetValue('DriverDesc')
  if ($d -and ($descs -contains $d)) {
    Set-ItemProperty -Path $_.PSPath -Name PnPCapabilities -Value 24 -Type DWord
    $script:fixed++
  }
}
powercfg /setacvalueindex SCHEME_CURRENT 19caa947-efe5-43bc-b7e5-37eb5cbba462 12bbebe6-58d6-4636-95bb-3217ef867c1a 0 | Out-Null
powercfg /setdcvalueindex SCHEME_CURRENT 19caa947-efe5-43bc-b7e5-37eb5cbba462 12bbebe6-58d6-4636-95bb-3217ef867c1a 0 | Out-Null
powercfg /setactive SCHEME_CURRENT | Out-Null
foreach ($n in $names) {
  Get-NetAdapter -Name $n -ErrorAction SilentlyContinue | Set-NetAdapterPowerManagement -DeviceSleepOnDisconnect Disabled -ErrorAction SilentlyContinue
}
"FIXED=$($script:fixed)"
`;

const OPS = {
  flushDns: {
    id: 'flushDns',
    cat: 'quick',
    label: 'Vider le cache DNS',
    desc: 'Supprime les résolutions périmées qui cassent les sites.',
    admin: false,
    async run(ctx, log) {
      const r = await runCmd('ipconfig /flushdns', { timeout: 10000 });
      const ok = r.code === 0 && !/erreur|error/i.test(r.stdout);
      log(ok ? 'Cache DNS vidé.' : 'Échec du flush DNS.');
      return { ok, msg: ok ? 'Cache DNS vidé.' : (r.stdout || r.stderr || 'Échec.').trim() };
    },
  },

  dnsFast: {
    id: 'dnsFast',
    cat: 'quick',
    label: 'DNS le plus rapide',
    desc: 'Mesure Cloudflare/Google/Quad9/AdGuard/OpenDNS et applique le meilleur.',
    admin: false,
    async run(ctx, log) {
      const alias = ctx.alias;
      const current = (ctx.status.ip && ctx.status.ip.dns) || [];
      log('Test des résolveurs DNS…');
      const res = await dnsMod.applyFastest(alias, current);
      if (!res.ok) {
        log('Aucun DNS joignable.');
        return { ok: false, msg: res.msg || 'Échec.' };
      }
      log(`→ ${res.best.name} : ${res.best.rtt} ms (primaire ${res.best.primary.server}).`);
      return { ok: true, msg: `DNS ${res.best.name} appliqué (${res.best.rtt} ms).` };
    },
  },

  powerSaveOff: {
    id: 'powerSaveOff',
    cat: 'stability',
    label: 'Couper l’économie d’énergie Wi-Fi',
    desc: 'Empêche Windows d’éteindre la carte Wi-Fi (cause n°1 des déconnexions).',
    admin: true,
    async run(ctx, log) {
      const r = await runPS(PS_POWER_SAVE);
      const m = r.stdout.match(/FIXED=(\d+)/);
      const fixed = m ? Number(m[1]) : 0;
      if (fixed > 0) {
        log(`${fixed} carte(s) : économie d’énergie désactivée + plan d’alimentation Wi-Fi en performance max.`);
        return { ok: true, msg: `${fixed} carte(s) dégagée(s) de l’économie d’énergie.` };
      }
      // On revérifie l'état réel avant de conclure.
      const fresh = await infoMod.getStatus({ withPing: false });
      const ps = fresh && fresh.powerSave;
      if (ps && !ps.anySaving) {
        log('Économie d’énergie déjà désactivée.');
        return { ok: true, msg: 'Déjà désactivée.' };
      }
      log('Aucune correspondance de pilote trouvée.');
      return { ok: false, msg: 'Carte non trouvée dans le registre (pilote atypique).' };
    },
  },

  tcpTuning: {
    id: 'tcpTuning',
    cat: 'quick',
    label: 'Tuning TCP (débit maximal)',
    desc: 'Fenêtre de réception auto + congestion CTCP + RSS.',
    admin: true,
    async run(ctx, log) {
      const r = await runCmd(
        'netsh int tcp set global autotuninglevel=normal & netsh int tcp set supplemental template=internet congestionprovider=ctcp & netsh int tcp set global rss=enabled',
        { timeout: 12000 }
      );
      const ok = !/erreur|error|incorrect/i.test(r.stdout + r.stderr);
      log(ok ? 'Auto-étalage=normal, CTCP activé, RSS activé.' : (r.stdout || r.stderr || '').trim());
      return { ok, msg: ok ? 'Paramètres TCP optimisés.' : 'Certains paramètres TCP ont échoué.' };
    },
  },

  privateProfile: {
    id: 'privateProfile',
    cat: 'quick',
    label: 'Profil réseau privé',
    desc: 'Passe le réseau en « Privé » pour un pare-feu adapté.',
    admin: true,
    async run(ctx, log) {
      const r = await runPS(
        "Get-NetConnectionProfile -ErrorAction SilentlyContinue | Where-Object { $_.NetworkCategory -eq 'Public' } | ForEach-Object { Set-NetConnectionProfile -InterfaceAlias $_.InterfaceAlias -NetworkCategory Private -ErrorAction SilentlyContinue }; 'DONE'"
      );
      const fresh = await infoMod.getStatus({ withPing: false });
      const pub = fresh && fresh.profile && /public/i.test(fresh.profile.category);
      log(pub ? 'Profil toujours Public.' : 'Profil passé en Privé.');
      return { ok: !pub, msg: pub ? 'Impossible (peut-être géré par un domaine).' : 'Réseau en profil Privé.' };
    },
  },

  mtuFix: {
    id: 'mtuFix',
    cat: 'stability',
    label: 'Corriger le MTU',
    desc: 'Mesure la taille de paquet optimale et l’applique à l’interface.',
    admin: true,
    async run(ctx, log) {
      const target = ctx.gateway || '1.1.1.1';
      log(`Recherche du MTU optimal vers ${target}…`);
      const m = await probeMtu(target);
      log(`MTU optimal : ${m.mtu}.`);
      if (m.mtu >= 1500) return { ok: true, msg: 'MTU 1500 déjà optimal.' };
      const r = await runCmd(
        `netsh interface ipv4 set subinterface "${q(ctx.alias)}" mtu=${m.mtu} store=persistent`,
        { timeout: 10000 }
      );
      const ok = !/erreur|error|incorrect/i.test(r.stdout + r.stderr);
      log(ok ? `MTU ${m.mtu} appliqué sur « ${ctx.alias} ».` : 'Échec application MTU.');
      return { ok, msg: ok ? `MTU ${m.mtu} appliqué.` : 'Échec.' };
    },
  },

  proxyOff: {
    id: 'proxyOff',
    cat: 'quick',
    label: 'Retirer les proxies parasites',
    desc: 'Remet un accès direct (WinHTTP + paramètres Internet).',
    admin: false,
    async run(ctx, log) {
      const r1 = await runCmd('netsh winhttp reset proxy', { timeout: 8000 });
      await runPS(
        "Set-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings' -Name ProxyEnable -Value 0 -ErrorAction SilentlyContinue; Remove-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings' -Name ProxyServer -ErrorAction SilentlyContinue; 'OK'"
      );
      log('Proxy WinHTTP réinitialisé, paramètres Internet vidés.');
      return { ok: true, msg: 'Proxy retiré. (Un domaine d’entreprise peut le réappliquer.)' };
    },
  },

  doOff: {
    id: 'doOff',
    cat: 'data',
    label: 'Couper la distribution d’optimisations (économie)',
    desc: 'Stoppe le transfert P2P de mises à jour Windows qui consomme votre débit et vos données.',
    admin: true,
    async run(ctx, log) {
      const r = await runPS(
        "New-Item -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\DeliveryOptimization' -Force | Out-Null; " +
          "Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\DeliveryOptimization' -Name DODownloadMode -Value 0 -Type DWord; 'OK'"
      );
      log('Distribution d’optimisations désactivée (mode 0).');
      return { ok: /OK/.test(r.stdout), msg: 'Transfert P2P de mises à jour désactivé.' };
    },
  },

  llmnrOff: {
    id: 'llmnrOff',
    cat: 'stability',
    label: 'Désactiver LLMNR',
    desc: 'Évite les résolutions de noms ambiguës (souvent source de sites qui « chargent pas »).',
    admin: true,
    async run(ctx, log) {
      await runPS(
        "New-Item -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\DNSClient' -Force | Out-Null; " +
          "Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\DNSClient' -Name EnableMulticast -Value 0 -Type DWord; 'OK'"
      );
      log('LLMNR désactivé via stratégie.');
      return { ok: true, msg: 'LLMNR désactivé.' };
    },
  },

  renewDhcp: {
    id: 'renewDhcp',
    cat: 'stability',
    label: 'Renouveler l’adresse IP',
    desc: 'Libère puis régénère le bail DHCP (répare les adresses 169.254.x.x).',
    admin: true,
    async run(ctx, log) {
      log('Release DHCP…');
      await runCmd('ipconfig /release', { timeout: 15000 });
      await sleep(1500);
      log('Renouvellement DHCP…');
      const r = await runCmd('ipconfig /renew', { timeout: 20000 });
      const fresh = await infoMod.getStatus({ withPing: false });
      const ok = !!(fresh.ip && fresh.ip.address && !/^169\.254\./.test(fresh.ip.address));
      log(ok ? `Nouvelle adresse : ${fresh.ip.address}` : 'Le bail n’a pas été renouvelé.');
      return { ok, msg: ok ? `IP ${fresh.ip.address} obtenue.` : (r.stdout || 'Échec du renouvellement.').trim() };
    },
  },

  reconnect: {
    id: 'reconnect',
    cat: 'stability',
    label: 'Réassocier le Wi-Fi',
    desc: 'Déconnecte puis reconnexion nette au réseau (répare les associations bloquées).',
    admin: false,
    async run(ctx, log) {
      const w = await wifi.info();
      if (!w.connected || !w.ssid) {
        log('Aucun réseau Wi-Fi connecté.');
        return { ok: false, msg: 'Pas de connexion Wi-Fi active.' };
      }
      log(`Reconnexion à « ${w.ssid} »…`);
      const r = await wifi.reconnect(w.ssid);
      log(r.msg);
      return r;
    },
  },

  wlanRestart: {
    id: 'wlanRestart',
    cat: 'stability',
    label: 'Redémarrer le service Wi-Fi',
    desc: 'Redémarre WlanSvc — débloque les scans/connexions gelés.',
    admin: true,
    async run(ctx, log) {
      const r = await runPS("Restart-Service WlanSvc -Force -ErrorAction Stop; 'OK'");
      await sleep(1500);
      const ok = /OK/.test(r.stdout);
      log(ok ? 'Service WlanSvc redémarré.' : 'Échec du redémarrage du service.');
      return { ok, msg: ok ? 'Service Wi-Fi redémarré.' : 'Échec.' };
    },
  },

  adapterRestart: {
    id: 'adapterRestart',
    cat: 'deep',
    label: 'Redémarrer la carte réseau',
    desc: 'Coupe puis réactive l’interface — résout la plupart des cartes « gelées ».',
    admin: true,
    async run(ctx, log) {
      if (!ctx.alias) return { ok: false, msg: 'Aucune interface.' };
      log(`Redémarrage de « ${ctx.alias} »…`);
      await runPS(`Disable-NetAdapter -Name '${pq(ctx.alias)}' -Confirm:$false -ErrorAction SilentlyContinue`);
      await sleep(2500);
      await runPS(`Enable-NetAdapter -Name '${pq(ctx.alias)}' -Confirm:$false -ErrorAction SilentlyContinue`);
      await sleep(3500);
      const fresh = await infoMod.getStatus({ withPing: true });
      const up = fresh.adapter && /^up$/i.test(fresh.adapter.status);
      log(up ? 'Carte de nouveau active.' : 'Carte encore en cours de démarrage…');
      return { ok: up, msg: up ? 'Carte redémarrée.' : 'Carte en cours de reprise (vérifiez dans quelques secondes).' };
    },
  },

  winsockReset: {
    id: 'winsockReset',
    cat: 'deep',
    label: 'Réinitialiser la pile réseau',
    desc: 'netsh winsock + TCP/IP : répare la pile en profondeur. REDÉMARRAGE REQUIS.',
    admin: true,
    needsReboot: true,
    async run(ctx, log) {
      await runCmd('netsh winsock reset', { timeout: 15000 });
      await runCmd('netsh int ip reset', { timeout: 15000 });
      await runCmd('ipconfig /flushdns', { timeout: 8000 });
      log('Winsock + pile TCP/IP réinitialisés.');
      return { ok: true, msg: 'Pile réseau réinitialisée — redémarrez le PC.', needsReboot: true };
    },
  },
};

const GROUPS = {
  quick: { label: 'Optimisations rapides', ids: ['flushDns', 'dnsFast', 'tcpTuning', 'proxyOff', 'privateProfile'] },
  stability: { label: 'Stabilité & anti-déconnexion', ids: ['powerSaveOff', 'mtuFix', 'renewDhcp', 'reconnect'] },
  data: { label: 'Économie de données', ids: ['doOff'] },
  deep: { label: 'Réparation profonde', ids: ['llmnrOff', 'wlanRestart', 'adapterRestart', 'winsockReset'] },
};

function listOps() {
  return Object.values(OPS).map((o) => ({
    id: o.id,
    cat: o.cat,
    label: o.label,
    desc: o.desc,
    admin: !!o.admin,
    needsReboot: !!o.needsReboot,
  }));
}

/**
 * Applique une liste d'optimisations séquentiellement.
 * @param {string[]} ids
 * @param {{onProgress?:Function, log?:Function, admin?:boolean}} opts
 */
async function applyOps(ids, { onProgress, log, admin = false } = {}) {
  if (!IS_WIN) return { ok: false, msg: 'Windows uniquement.', applied: [], failed: [], skipped: [] };

  const ctxRaw = await infoMod.getStatus({ withPing: false });
  const alias = ctxRaw.ip ? ctxRaw.ip.alias : null;
  const gateway = ctxRaw.ip ? ctxRaw.ip.gateway : null;
  const ctx = { status: ctxRaw, alias, gateway, admin };

  const applied = [];
  const failed = [];
  const skipped = [];
  let needsReboot = false;

  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    const op = OPS[id];
    if (onProgress) {
      try {
        onProgress({ index: i, total: ids.length, id, label: op ? op.label : id, state: 'running' });
      } catch {}
    }
    if (!op) {
      skipped.push({ id, msg: 'Inconnue' });
      continue;
    }
    if (op.admin && !admin) {
      skipped.push({ id, label: op.label, msg: 'Nécessite les droits administrateur' });
      if (log) log(`⏸ ${op.label} — ignoré (admin requis)`);
      if (onProgress) {
        try {
          onProgress({ index: i, total: ids.length, id, label: op.label, state: 'skipped' });
        } catch {}
      }
      continue;
    }
    const t0 = Date.now();
    let res;
    try {
      res = await op.run(ctx, (m) => log && log(m));
    } catch (e) {
      res = { ok: false, msg: e.message || String(e) };
    }
    const dur = Date.now() - t0;
    if (res && res.ok) {
      applied.push({ id, label: op.label, msg: res.msg, ms: dur });
      if (res.needsReboot) needsReboot = true;
      events.emit({ type: 'opt', msg: `✓ ${op.label} — ${res.msg || 'fait'}`, level: 'ok' });
    } else {
      failed.push({ id, label: op.label, msg: (res && res.msg) || 'Échec' });
      events.emit({ type: 'opt', msg: `✗ ${op.label} — ${(res && res.msg) || 'échec'}`, level: 'warn' });
    }
    if (onProgress) {
      try {
        onProgress({ index: i + 1, total: ids.length, id, label: op.label, state: res && res.ok ? 'ok' : 'fail' });
      } catch {}
    }
  }

  const summary = {
    ok: failed.length === 0,
    applied,
    failed,
    skipped,
    needsReboot,
    at: Date.now(),
  };
  events.emit({
    type: 'opt-summary',
    msg: `Optimisation : ${applied.length} appliquée(s), ${failed.length} échec(s), ${skipped.length} ignorée(s)`,
    level: failed.length ? 'warn' : 'ok',
  });
  settings.set({ lastOpt: summary });
  return summary;
}

/** Ops du mode Économie de données (aller + retour). */
async function dataSaverApply(on, { admin = false, log } = {}) {
  if (!IS_WIN) return { ok: false, msg: 'Windows uniquement.' };
  const results = [];
  if (on) {
    //1. Distribution d'optimisations P2P → off
    if (admin) {
      const r = await applyOps(['doOff'], { admin, log });
      results.push(...r.applied.map((a) => a.label));
    }
    //2. Coût « fixe » (données limitées) sur le profil Wi-Fi connecté
    try {
      const w = await wifi.info();
      if (w.connected && w.ssid) {
        const r = await runCmd(`netsh wlan set profileparameter name="${q(w.ssid)}" cost=fixed`, { timeout: 8000 });
        if (!/erreur|error|incorrect/i.test(r.stdout + r.stderr)) results.push(`Wi-Fi « ${w.ssid} » marqué en données limitées`);
      }
    } catch {}
    //3. Blocage des applications d'arrière-plan
    await runPS(
      "New-Item -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications' -Force | Out-Null; " +
        "Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications' -Name GlobalUserDisabled -Value 1 -Type DWord; 'OK'"
    );
    results.push('Applications d’arrière-plan suspendues');
    events.emit({ type: 'data', msg: 'Mode Économie activé', level: 'ok' });
    return { ok: true, msg: 'Mode Économie activé.', results };
  }

  // Désactivation
  const w = await wifi.info();
  if (w.connected && w.ssid) {
    await runCmd(`netsh wlan set profileparameter name="${q(w.ssid)}" cost=unrestricted`, { timeout: 8000 });
  }
  if (admin) {
    await runPS(
      "Remove-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\DeliveryOptimization' -Name DODownloadMode -ErrorAction SilentlyContinue; 'OK'"
    );
  }
  await runPS(
    "Remove-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications' -Name GlobalUserDisabled -ErrorAction SilentlyContinue; 'OK'"
  );
  events.emit({ type: 'data', msg: 'Mode Économie désactivé' });
  return { ok: true, msg: 'Mode Économie désactivé.' };
}

module.exports = { OPS, GROUPS, listOps, applyOps, dataSaverApply };
