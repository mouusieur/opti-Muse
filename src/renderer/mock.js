// mock.js — moteur de simulation : permet de vivre toute l'UX sans Windows
// (aperçu navigateur + dev Linux). Comporte exactement la même surface que le preload.
'use strict';

export function createMockApi() {
  const listeners = { monitor: [], diag: [], opt: [], optLog: [], speed: [], event: [] };
  const emit = (ch, payload) => (listeners[ch] || []).forEach((fn) => { try { fn(payload); } catch {} });
  const on = (ch, cb) => {
    listeners[ch].push(cb);
    return () => {
      const i = listeners[ch].indexOf(cb);
      if (i >= 0) listeners[ch].splice(i, 1);
    };
  };
  const delay = (ms) => new Promise((r) => setTimeout(r, ms));
  const rnd = (a, b) => a + Math.random() * (b - a);

  const s = {
    admin: false,
    online: true,
    ssid: 'Livebox-5G',
    bssid: 'a4:2b:8c:11:3d:70',
    signal: 74,
    channel: 44,
    band: '5 GHz',
    radio: '802.11ac',
    ip: '192.168.1.42',
    gateway: '192.168.1.1',
    dns: ['192.168.1.1'],
    publicIp: '82.64.112.30',
    latency: 14,
    saver: false,
    autoheal: true,
    monitorRunning: false,
    monitorTimer: null,
    samples: [],
    events: [],
    speedHistory: [],
    lastOpt: null,
    settings: {
      theme: 'dark',
      closeToTray: true,
      startMonitor: true,
      autoheal: true,
      monitorInterval: 5000,
      dataSaver: false,
      selectedOpts: ['flushDns', 'dnsFast', 'powerSaveOff', 'tcpTuning', 'privateProfile', 'mtuFix', 'proxyOff', 'doOff'],
      firstRun: true,
    },
    session: { rx: 0, tx: 0, start: Date.now() },
    lastStats: null,
    applied: new Set(),
    powerSaving: true,
    speedResult: { download: 487.3, upload: 94.1, latency: 14, jitter: 3, server: 'Cloudflare', at: Date.now() - 86400000 },
  };

  const NETWORKS = [
    { ssid: 'Livebox-5G', signal: 74, channel: 44, band: '5 GHz', radio: '802.11ac', bssids: ['a4:2b:8c:11:3d:70'] },
    { ssid: 'RED-5G-3D2A', signal: 58, channel: 44, band: '5 GHz', radio: '802.11ac', bssids: ['b0:19:c6:44:aa:10'] },
    { ssid: 'SFR_5G_9034', signal: 47, channel: 44, band: '5 GHz', radio: '802.11ax', bssids: ['e8:9e:b4:12:5c:02'] },
    { ssid: 'Freebox_5G7C', signal: 52, channel: 36, band: '5 GHz', radio: '802.11ac', bssids: ['74:24:9f:00:7c:01'] },
    { ssid: 'Bbox-B12', signal: 41, channel: 149, band: '5 GHz', radio: '802.11ac', bssids: ['fc:a5:41:9b:12:00'] },
    { ssid: 'Livebox', signal: 82, channel: 6, band: '2.4 GHz', radio: '802.11n', bssids: ['a4:2b:8c:11:3d:71'] },
    { ssid: 'SFR_2G_9034', signal: 63, channel: 6, band: '2.4 GHz', radio: '802.11n', bssids: ['e8:9e:b4:12:5c:03'] },
    { ssid: 'neighbour_WiFi_5G', signal: 35, channel: 40, band: '5 GHz', radio: '802.11ac', bssids: ['12:34:56:78:9a:bc'] },
    { ssid: 'Freebox_2G7C', signal: 44, channel: 11, band: '2.4 GHz', radio: '802.11n', bssids: ['74:24:9f:00:7c:02'] },
    { ssid: 'WiFi_Guest', signal: 28, channel: 1, band: '2.4 GHz', radio: '802.11n', bssids: ['aa:bb:cc:dd:ee:ff'] },
  ];

  function pushEvent(evt) {
    const e = { t: Date.now(), ...evt };
    s.events.unshift(e);
    if (s.events.length > 400) s.events.length = 400;
    emit('event', e);
    return e;
  }

  function makeStatus() {
    // latence qui dérive légèrement
    s.latency = Math.max(6, s.latency + rnd(-1.6, 1.6));
    if (Math.random() < 0.04) s.latency += rnd(8, 26); // spike
    s.latency = Math.min(s.latency, 90);
    s.signal = Math.round(Math.max(38, Math.min(92, s.signal + rnd(-2.5, 2.5))));
    return {
      supported: true,
      platform: 'win32',
      online: s.online,
      adapter: {
        name: 'Wi-Fi',
        desc: 'Intel(R) Wi-Fi 6E AX211 160MHz',
        status: 'Up',
        speed: '866.7 Mbps',
        mac: '8C:16:45:2A:9F:01',
        media: 'IEEE 802.11',
        driverVersion: '23.10.0.6',
        driverDate: '2025-08-14',
        wifi: true,
      },
      ip: { alias: 'Wi-Fi', address: s.ip, prefix: 24, gateway: s.gateway, dhcp: true, dns: [...s.dns] },
      profile: { name: s.ssid, category: 'Private', connectivity: 'Internet' },
      stats: [{ name: 'Wi-Fi', rx: 4_218_993_001, tx: 918_442_001 }],
      powerSave: { wifi: [{ name: 'Wi-Fi', desc: 'Intel(R) Wi-Fi 6E AX211 160MHz', pnp: s.powerSaving ? 0 : 24, saving: s.powerSaving }] },
      latency: { target: s.gateway, avg: Math.round(s.latency), loss: Math.random() < 0.06 ? 25 : 0 },
      serverTime: Date.now(),
    };
  }

  const api = {
    isMock: true,

    sys: {
      status: async () => { await delay(60); return makeStatus(); },
      admin: async () => s.admin,
      elevate: async () => {
        await delay(1500);
        s.admin = true;
        pushEvent({ type: 'app', msg: 'Session administrateur activée (démo)', level: 'ok' });
        return { ok: true };
      },
      open: async (uri) => { pushEvent({ type: 'app', msg: `Ouverture de ${uri}` }); return { ok: true }; },
    },

    win: {
      minimize: () => {},
      maximize: () => {},
      close: () => {},
      isMaximized: async () => false,
      onMaximized: () => () => {},
    },

    diag: {
      run: async () => {
        const checks = [
          { id: 'link', title: 'Liaison réseau', status: 'ok', detail: 'Wi-Fi — 192.168.1.42/24 — 866.7 Mbps' },
          { id: 'dhcp', title: 'Bail IP (DHCP)', status: 'ok', detail: 'DHCP — 192.168.1.42' },
          { id: 'gateway', title: 'Passerelle (routeur)', status: 'ok', detail: '4 ms — 0% de perte' },
          { id: 'internet', title: 'Accès Internet', status: 'ok', detail: '14 ms — 0% de perte' },
          { id: 'dns', title: 'Résolution DNS', status: 'warn', detail: '192.168.1.1 — 96 ms', hint: 'Votre DNS de box est lent : basculez sur un DNS public rapide.', fixId: 'dnsFast' },
          { id: 'signal', title: 'Signal Wi-Fi', status: 'ok', detail: `${s.signal}% — 5 GHz — canal 44` },
          { id: 'congestion', title: 'Canal Wi-Fi encombré', status: 'warn', detail: '3 réseaux partagent le canal 44.', hint: 'Le canal 149 est beaucoup plus dégagé : à régler sur votre routeur (interface d’administration → Wi-Fi).', fixId: null },
          { id: 'powerSave', title: 'Économie d’énergie Wi-Fi', status: s.powerSaving ? 'fail' : 'ok', detail: s.powerSaving ? 'Économie d’énergie ACTIVE sur Wi-Fi — cause n°1 des déconnexions aléatoires.' : 'Économie d’énergie désactivée sur la carte Wi-Fi.', hint: s.powerSaving ? 'Désactivez : « Autoriser l’ordinateur à éteindre ce périphérique ».' : null, fixId: s.powerSaving ? 'powerSaveOff' : null },
          { id: 'driver', title: 'Pilote de la carte', status: 'ok', detail: 'Pilote 23.10.0.6 du 2025-08-14.' },
          { id: 'profile', title: 'Profil réseau', status: 'ok', detail: 'Profil Private — Livebox-5G' },
          { id: 'mtu', title: 'Taille MTU', status: 'ok', detail: 'MTU 1500 — aucun problème de fragmentation.' },
          { id: 'proxy', title: 'Proxy parasite', status: 'ok', detail: 'Aucun proxy configuré.' },
          { id: 'autotune', title: 'Auto-étalage TCP', status: 'warn', detail: 'Auto-étalage TCP : disabled — le débit est bridé.', hint: 'Remettez la fenêtre de réception en mode normal.', fixId: 'tcpTuning' },
        ];
        for (let i = 0; i < checks.length; i++) {
          emit('diag', { index: i, total: checks.length, check: checks[i] });
          await delay(110);
        }
        const counts = {
          ok: checks.filter((c) => c.status === 'ok').length,
          warn: checks.filter((c) => c.status === 'warn').length,
          fail: checks.filter((c) => c.status === 'fail').length,
          skip: 0,
        };
        const score = Math.round(((counts.ok + counts.warn * 0.55 + counts.fail * 0.15) / checks.length) * 100);
        const summary = { score, at: Date.now(), results: checks, counts };
        emit('diag', { done: true, summary });
        pushEvent({ type: 'diag', msg: `Diagnostic : score ${score}/100 (${counts.fail} échec(s), ${counts.warn} alerte(s))`, level: counts.fail ? 'warn' : 'ok' });
        return summary;
      },
      onProgress: (cb) => on('diag', cb),
    },

    opt: {
      list: async () => ({
        ops: [
          { id: 'flushDns', cat: 'quick', label: 'Vider le cache DNS', desc: 'Supprime les résolutions périmées qui cassent les sites.', admin: false },
          { id: 'dnsFast', cat: 'quick', label: 'DNS le plus rapide', desc: 'Mesure Cloudflare/Google/Quad9/AdGuard/OpenDNS et applique le meilleur.', admin: false },
          { id: 'tcpTuning', cat: 'quick', label: 'Tuning TCP (débit maximal)', desc: 'Fenêtre de réception auto + congestion CTCP + RSS.', admin: true },
          { id: 'proxyOff', cat: 'quick', label: 'Retirer les proxies parasites', desc: 'Remet un accès direct (WinHTTP + paramètres Internet).', admin: false },
          { id: 'privateProfile', cat: 'quick', label: 'Profil réseau privé', desc: 'Passe le réseau en « Privé » pour un pare-feu adapté.', admin: true },
          { id: 'powerSaveOff', cat: 'stability', label: 'Couper l’économie d’énergie Wi-Fi', desc: 'Empêche Windows d’éteindre la carte Wi-Fi (cause n°1 des déconnexions).', admin: true },
          { id: 'mtuFix', cat: 'stability', label: 'Corriger le MTU', desc: 'Mesure la taille de paquet optimale et l’applique.', admin: true },
          { id: 'renewDhcp', cat: 'stability', label: 'Renouveler l’adresse IP', desc: 'Libère puis régénère le bail DHCP.', admin: true },
          { id: 'reconnect', cat: 'stability', label: 'Réassocier le Wi-Fi', desc: 'Déconnecte puis reconnexion nette au réseau.', admin: false },
          { id: 'wlanRestart', cat: 'stability', label: 'Redémarrer le service Wi-Fi', desc: 'Redémarre WlanSvc — débloque les scans/connexions gelés.', admin: true },
          { id: 'llmnrOff', cat: 'stability', label: 'Désactiver LLMNR', desc: 'Évite les résolutions de noms ambiguës.', admin: true },
          { id: 'doOff', cat: 'data', label: 'Couper la distribution d’optimisations (économie)', desc: 'Stoppe le transfert P2P de mises à jour Windows.', admin: true },
          { id: 'adapterRestart', cat: 'deep', label: 'Redémarrer la carte réseau', desc: 'Coupe puis réactive l’interface — résout les cartes « gelées ».', admin: true },
          { id: 'winsockReset', cat: 'deep', label: 'Réinitialiser la pile réseau', desc: 'netsh winsock + TCP/IP. REDÉMARRAGE REQUIS.', admin: true, needsReboot: true },
        ],
        groups: {
          quick: { label: 'Optimisations rapides', ids: ['flushDns', 'dnsFast', 'tcpTuning', 'proxyOff', 'privateProfile'] },
          stability: { label: 'Stabilité & anti-déconnexion', ids: ['powerSaveOff', 'mtuFix', 'renewDhcp', 'reconnect'] },
          data: { label: 'Économie de données', ids: ['doOff'] },
          deep: { label: 'Réparation profonde', ids: ['llmnrOff', 'wlanRestart', 'adapterRestart', 'winsockReset'] },
        },
        selected: s.settings.selectedOpts,
      }),
      select: async (ids) => { s.settings.selectedOpts = ids; return { ok: true }; },
      apply: async (ids) => {
        const logs = {
          flushDns: ['ipconfig /flushdns', '✓ Cache DNS vidé.'],
          dnsFast: ['Test des résolveurs DNS…', '→ Cloudflare : 11 ms (primaire 1.1.1.1)', '✓ DNS Cloudflare appliqué (11 ms).'],
          tcpTuning: ['netsh int tcp set global autotuninglevel=normal', '✓ Auto-étalage=normal, CTCP activé, RSS activé.'],
          proxyOff: ['✓ Proxy WinHTTP réinitialisé, paramètres Internet vidés.'],
          privateProfile: ['✓ Réseau en profil Privé.'],
          powerSaveOff: ['Désactivation PnPCapabilities…', '✓2 carte(s) : économie d’énergie désactivée + plan Wi-Fi en performance max.'],
          mtuFix: ['Recherche du MTU optimal vers 192.168.1.1…', 'MTU optimal : 1500.', '✓ MTU 1500 déjà optimal.'],
          renewDhcp: ['Release DHCP…', 'Renouvellement DHCP…', '✓ Nouvelle adresse : 192.168.1.42'],
          reconnect: ['Reconnexion à « Livebox-5G »…', '✓ Reconnecté à « Livebox-5G ».'],
          wlanRestart: ['✓ Service WlanSvc redémarré.'],
          llmnrOff: ['✓ LLMNR désactivé via stratégie.'],
          doOff: ['✓ Distribution d’optimisations désactivée (mode 0).'],
          adapterRestart: ['Redémarrage de « Wi-Fi »…', '✓ Carte de nouveau active.'],
          winsockReset: ['netsh winsock reset', 'netsh int ip reset', '✓ Winsock + pile TCP/IP réinitialisés.'],
        };
        const applied = [], failed = [], skipped = [];
        let needsReboot = false;
        for (let i = 0; i < ids.length; i++) {
          const id = ids[i];
          const needsAdmin = ['tcpTuning', 'privateProfile', 'powerSaveOff', 'mtuFix', 'renewDhcp', 'wlanRestart', 'llmnrOff', 'doOff', 'adapterRestart', 'winsockReset'].includes(id);
          emit('opt', { index: i, total: ids.length, id, state: 'running' });
          if (needsAdmin && !s.admin) {
            skipped.push({ id, msg: 'Nécessite les droits administrateur' });
            emit('optLog', { msg: `⏸ ${id} — ignoré (admin requis)` });
            emit('opt', { index: i + 1, total: ids.length, id, state: 'skipped' });
            await delay(120);
            continue;
          }
          const lines = logs[id] || ['✓ Fait.'];
          for (const line of lines) {
            emit('optLog', { msg: line, t: Date.now() });
            await delay(160 + Math.random() * 180);
          }
          if (id === 'powerSaveOff') s.powerSaving = false;
          if (id === 'winsockReset') needsReboot = true;
          applied.push({ id, msg: lines[lines.length - 1].replace(/^[✓✗]\s*/, '') });
          s.applied.add(id);
          emit('opt', { index: i + 1, total: ids.length, id, state: 'ok' });
        }
        const summary = { ok: failed.length === 0, applied, failed, skipped, needsReboot, at: Date.now() };
        emit('opt', { done: true, summary });
        pushEvent({ type: 'opt', msg: `Optimisation : ${applied.length} appliquée(s), ${failed.length} échec(s), ${skipped.length} ignorée(s)`, level: failed.length ? 'warn' : 'ok' });
        return summary;
      },
      onProgress: (cb) => on('opt', cb),
      onLog: (cb) => on('optLog', cb),
    },

    speed: {
      run: async () => {
        emit('speed', { phase: 'start' });
        for (let i = 0; i < 8; i++) {
          emit('speed', { phase: 'latency', progress: (i + 1) / 8 });
          await delay(70);
        }
        const latency = Math.round(rnd(11, 19));
        const jitter = Math.round(rnd(1, 5));
        emit('speed', { phase: 'latency:done', latency, jitter });
        for (let i = 0; i < 3; i++) {
          emit('speed', { phase: 'download', progress: (i + 1) / 3, mbps: 0 });
          await delay(420);
        }
        const download = Math.round(rnd(410, 530) * 10) / 10;
        for (let i = 0; i < 2; i++) {
          emit('speed', { phase: 'upload', progress: (i + 1) / 2, mbps: 0 });
          await delay(360);
        }
        const upload = Math.round(rnd(82, 105) * 10) / 10;
        const summary = { latency, jitter, download, upload, server: 'Cloudflare', at: Date.now(), durationMs: 5200 };
        s.speedResult = summary;
        s.speedHistory = [summary, ...s.speedHistory].slice(0, 20);
        emit('speed', { phase: 'done', summary });
        pushEvent({ type: 'speed', msg: `Débit : ${download}↓ / ${upload}↑ Mbps — ${latency} ms`, level: 'ok' });
        return { ok: true, summary };
      },
      history: async () => s.speedHistory,
      onEvent: (cb) => on('speed', cb),
    },

    wifi: {
      scan: async () => { await delay(650); return { ok: true, networks: NETWORKS.map((n) => ({ ...n })), at: Date.now() }; },
      info: async () => ({
        connected: true,
        ssid: s.ssid,
        bssid: s.bssid,
        signal: s.signal,
        channel: s.channel,
        band: s.band,
        radio: s.radio,
        state: 'connecté',
      }),
      recommend: async () => {
        await delay(450);
        const scan = { ok: true, networks: NETWORKS.map((n) => ({ ...n })), at: Date.now() };
        const current = { connected: true, ssid: s.ssid, signal: s.signal, channel: s.channel, band: s.band, radio: s.radio };
        const recommendation = {
          current: s.channel,
          currentBand: s.band,
          best24: { channel: 1, score: 1.2, count: 1 },
          best5: { channel: 149, score: 0.4, count: 0 },
          recommended: { channel: 149, score: 0.4, count: 0 },
          congestion24: [
            { channel: 1, score: 1.2, count: 1 },
            { channel: 6, score: 2.8, count: 2 },
            { channel: 11, score: 1.1, count: 1 },
          ],
          congestion5: [
            { channel: 36, score: 0.5, count: 1 },
            { channel: 40, score: 0.35, count: 1 },
            { channel: 44, score: 2.1, count: 3 },
            { channel: 48, score: 0, count: 0 },
            { channel: 149, score: 0.4, count: 1 },
            { channel: 153, score: 0, count: 0 },
            { channel: 157, score: 0, count: 0 },
            { channel: 161, score: 0, count: 0 },
          ],
          advice:
            'Votre canal 44 est encombré (3 réseaux proches). Le canal 149 est plus dégagé : à régler sur votre routeur (interface d’administration → Wi-Fi).',
        };
        return { scan, current, recommendation };
      },
      reconnect: async () => {
        await delay(1400);
        pushEvent({ type: 'net', msg: `Reconnecté à « ${s.ssid} »`, level: 'ok' });
        return { ok: true, msg: `Reconnecté à « ${s.ssid} ».` };
      },
    },

    dns: {
      probe: async () => {
        const base = [
          { name: 'Cloudflare', servers: ['1.1.1.1', '1.0.0.1'], family: 'Rapide + privé' },
          { name: 'Google', servers: ['8.8.8.8', '8.8.4.4'], family: 'Très fiable' },
          { name: 'Quad9', servers: ['9.9.9.9', '149.112.112.112'], family: 'Anti-malware' },
          { name: 'AdGuard', servers: ['94.140.14.14', '94.140.15.15'], family: 'Publicité/bloqueurs' },
          { name: 'OpenDNS', servers: ['208.67.222.222', '208.67.220.220'], family: 'Cisco' },
        ];
        await delay(900);
        return base
          .map((r, i) => ({
            ...r,
            rtt: Math.round(rnd(9 + i * 3, 22 + i * 9)),
            ok: true,
            primary: { server: r.servers[0], rtt: Math.round(rnd(9 + i * 3, 22 + i * 9)), ok: true },
            secondary: { server: r.servers[1], rtt: Math.round(rnd(10 + i * 3, 26 + i * 9)), ok: true },
          }))
          .sort((a, b) => a.rtt - b.rtt);
      },
      restore: async () => { await delay(400); return { ok: true, msg: 'DNS d’origine restauré.' }; },
    },

    data: {
      usage: async () => {
        const t = Date.now() / 1000;
        const rx = Math.round(180_000 + Math.sin(t / 7) * 120_000 + Math.sin(t / 1.7) * 45_000 + rnd(-15_000, 15_000));
        const tx = Math.round(28_000 + Math.sin(t / 5) * 18_000 + rnd(-6_000, 6_000));
        if (s.lastStats) {
          const dt = 2;
          s.session.rx += rx * dt;
          s.session.tx += tx * dt;
        }
        s.lastStats = Date.now();
        return {
          supported: true,
          adapters: [{ name: 'Wi-Fi', rx: 4_218_993_001 + s.session.rx, tx: 918_442_001 + s.session.tx }],
          rates: { rx, tx },
          session: { ...s.session, ms: Date.now() - s.session.start },
          saver: s.saver,
          at: Date.now(),
        };
      },
      saver: async (on) => {
        await delay(900);
        s.saver = !!on;
        s.settings.dataSaver = !!on;
        pushEvent({ type: 'data', msg: on ? 'Mode Économie activé' : 'Mode Économie désactivé', level: on ? 'ok' : 'info' });
        return { ok: true, msg: on ? 'Mode Économie activé.' : 'Mode Économie désactivé.', saver: s.saver };
      },
      tips: async () => [
        { id: 'saver', title: 'Activer le Mode Économie', desc: 'Couper le P2P des mises à jour, marquer le Wi-Fi en « données limitées » et suspendre les apps d’arrière-plan.', action: 'toggleSaver', gain: 'jusqu’à −30 % de données' },
        { id: 'dousage', title: 'Voir la consommation par application', desc: 'Ouvrir le moniteur de données Windows pour repérer les applications gourmandes.', action: { type: 'ms-settings', uri: 'ms-settings:datausage' }, gain: 'visibilité' },
        { id: 'onedsync', title: 'Suspendre OneDrive / synchronisations', desc: 'En 4G ou connexion limitée, mettez les synchronisations en pause.', action: { type: 'ms-settings', uri: 'ms-settings:accounts' }, gain: '−20 % en mobilité' },
        { id: 'wupdate', title: 'Windows Update aux heures creuses', desc: 'Programmez les mises à jour lourdes sur le Wi-Fi illimité.', action: { type: 'ms-settings', uri: 'ms-settings:windowsupdate' }, gain: 'zéro surprise' },
        { id: 'browser', title: 'Navigateur allégé', desc: 'Bloquez les vidéos autoplay et les trackers.', action: 'none', gain: '−10 % de vidéo' },
        { id: 'domode', title: 'Garder la distribution P2P désactivée', desc: 'Windows partage vos mises à jour avec d’autres PC.', action: { op: 'doOff' }, gain: 'débit + données' },
      ],
    },

    monitor: {
      state: async () => ({
        running: s.monitorRunning,
        autoheal: s.autoheal,
        interval: s.settings.monitorInterval,
        samples: s.samples.slice(-240),
        consecutiveFails: 0,
        publicIp: s.publicIp,
      }),
      start: async (iv) => {
        if (s.monitorRunning) return api.monitor.state();
        s.monitorRunning = true;
        const interval = Math.max(1000, iv || s.settings.monitorInterval);
        let fails = 0;
        s.monitorTimer = setInterval(() => {
          const spike = Math.random() < 0.05;
          const online = Math.random() > 0.012;
          const avg = Math.round(s.latency + (spike ? rnd(20, 70) : rnd(-3, 4)));
          const sample = {
            t: Date.now(),
            online,
            gw: { avg: Math.max(1, Math.round(avg * 0.4)), loss: online ? 0 : 100 },
            pub: { avg: avg, loss: online ? (Math.random() < 0.08 ? 25 : 0) : 100 },
          };
          s.samples.push(sample);
          if (s.samples.length > 720) s.samples.shift();
          emit('monitor', { type: 'sample', sample, publicIp: s.publicIp });
          if (!online) {
            fails++;
            if (fails === 1) pushEvent({ type: 'net', msg: '⚠ Connexion perdue', level: 'warn' });
            if (s.autoheal && fails === 3) {
              pushEvent({ type: 'heal', msg: 'Auto-réparation : Vidage du cache DNS…', level: 'info' });
              fails = 0;
            }
          } else if (fails > 0) {
            fails = 0;
            pushEvent({ type: 'net', msg: '✓ Connexion rétablie', level: 'ok' });
          }
        }, Math.min(interval, 2500));
        pushEvent({ type: 'monitor', msg: 'Surveillance active' });
        return api.monitor.state();
      },
      stop: async () => {
        s.monitorRunning = false;
        clearInterval(s.monitorTimer);
        pushEvent({ type: 'monitor', msg: 'Surveillance en pause' });
        return api.monitor.state();
      },
      autoheal: async (on) => { s.autoheal = !!on; s.settings.autoheal = !!on; return { ok: true, autoheal: s.autoheal }; },
      onSample: (cb) => on('monitor', cb),
    },

    events: {
      list: async () => s.events,
      clear: async () => { s.events = []; return { ok: true }; },
      onUpdate: (cb) => on('event', cb),
    },

    report: {
      export: async () => {
        pushEvent({ type: 'report', msg: 'Rapport généré (démo — export navigateur indisponible)' });
        return { ok: false, msg: 'Export disponible dans la version Windows.' };
      },
    },

    settings: {
      get: async () => ({ ...s.settings }),
      set: async (patch) => {
        Object.assign(s.settings, patch || {});
        return { ...s.settings };
      },
    },

    app: {
      info: async () => ({ version: '1.0.0', platform: 'demo', execPath: '—', packaged: false, userData: '—' }),
      autostart: async (on) => ({ ok: true, on: !!on }),
      reboot: async () => ({ ok: false, msg: 'Redémarrage indisponible en démo.' }),
      relaunchElevated: async () => {
        await delay(400);
        return api.sys.elevate();
      },
      onElevating: () => () => {},
    },
  };

  return api;
}
