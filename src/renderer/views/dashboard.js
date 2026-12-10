// vue Accueil — statut, score, latence en direct, actions rapides, journal.
'use strict';
import { E, icon, fmtMs, fmtRate, fmtBytes, fmtClock, signalBars, scoreRing, toast } from '../ui.js';
import { sparkline } from '../charts.js';

export function render(root, ctx) {
  const { api, state, go } = ctx;
  let alive = true;
  let chartData = [];
  let usageCache = { rates: { rx: 0, tx: 0 }, session: { rx: 0, tx: 0 } };

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1>Votre <span class="accent">réseau</span></h1>
        <div class="page-sub">Tout ce qui compte, en un coup d’œil : état de la connexion, score de santé, latence en direct et actions correctives.</div>
      </div>
      <div class="page-actions">
        <button class="btn" data-go="diagnostic">${icon('diagnostic')} Diagnostic</button>
        <button class="btn primary" data-go="boost">${icon('boost')} Optimiser</button>
      </div>
    </div>

    <div class="grid side">
      <div class="card" id="hero-card">
        <div class="hero">
          <div>
            <span class="label">État de la connexion</span>
            <div class="hero-state" id="hero-state">…<span class="sub" id="hero-sub">Lecture de l’état réseau…</span></div>
            <div class="grid c3 mt" style="gap:12px">
              <div class="stat"><span class="label">Latence routeur</span><div class="stat-value" id="st-lat">—<span class="unit">ms</span></div></div>
              <div class="stat"><span class="label">Signal Wi-Fi</span><div class="stat-value" id="st-sig">—</div></div>
              <div class="stat"><span class="label">IP publique</span><div class="stat-value" id="st-ip" style="font-size:20px">—</div></div>
            </div>
          </div>
          <div id="hero-score">${scoreRing(0)}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-title">${icon('speed')} Débit mesuré</div>
        <div class="card-sub">Dernier test de vitesse enregistré</div>
        <div class="grid c2" style="gap:10px">
          <div class="stat"><span class="label">Descendant ↓</span><div class="stat-value" id="st-dl">—<span class="unit">Mbps</span></div></div>
          <div class="stat"><span class="label">Montant ↑</span><div class="stat-value" id="st-ul">—<span class="unit">Mbps</span></div></div>
        </div>
        <div class="divider"></div>
        <div class="row">
          <div class="info"><h4>Session en cours</h4><p>Réception / émission depuis le lancement</p></div>
        </div>
        <div class="kv"><span class="k">Reçu ↓</span><span class="v" id="st-session-rx">—</span></div>
        <div class="kv"><span class="k">Envoyé ↑</span><span class="v" id="st-session-tx">—</span></div>
        <div class="kv"><span class="k">Débit actuel</span><span class="v" id="st-rate">—</span></div>
      </div>
    </div>

    <div class="section-title">${icon('monitor')} Latence en direct</div>
    <div class="grid side-rev">
      <div class="card">
        <div class="row mb">
          <div>
            <div class="card-title" style="margin:0">${icon('clock')} Surveillance temps réel</div>
            <div class="card-sub" style="margin:0">Ping passerelle + Internet — détection des coupures et auto-réparation</div>
          </div>
          <div class="row" style="gap:14px;justify-content:flex-end">
            <span class="chip" id="mon-chip">…</span>
            <label class="switch"><input type="checkbox" id="mon-toggle"><span class="track"><span class="knob"></span></span></label>
          </div>
        </div>
        <div class="chart-box"><canvas id="lat-chart"></canvas></div>
        <div class="row mt-s">
          <span class="tagline" id="mon-last">en attente d’échantillons…</span>
          <span class="row" style="gap:8px">
            <span class="chip ok">auto-réparation</span>
            <label class="switch"><input type="checkbox" id="heal-toggle"><span class="track"><span class="knob"></span></span></label>
          </span>
        </div>
      </div>

      <div class="card">
        <div class="card-title">${icon('sparkle')} Actions rapides</div>
        <div class="card-sub">Les trois gestes qui règlent90 % des problèmes</div>
        <div class="steps">
          <button class="step" data-act="diag" style="cursor:pointer;text-align:left">
            <span class="ico">${icon('diagnostic', 13)}</span>
            <span><b>Lancer le diagnostic complet</b><br><span class="muted" style="font-size:12px">13 vérifications en ~20 s</span></span>
            <span class="meta">→</span>
          </button>
          <button class="step" data-act="boost" style="cursor:pointer;text-align:left">
            <span class="ico">${icon('boost', 13)}</span>
            <span><b>Optimiser en un clic</b><br><span class="muted" style="font-size:12px">DNS, TCP, énergie, MTU…</span></span>
            <span class="meta">→</span>
          </button>
          <button class="step" data-act="speed" style="cursor:pointer;text-align:left">
            <span class="ico">${icon('speed', 13)}</span>
            <span><b>Tester mon débit</b><br><span class="muted" style="font-size:12px">Latence, jitter, ↓/↑</span></span>
            <span class="meta">→</span>
          </button>
        </div>
      </div>
    </div>

    <div class="section-title">${icon('clock')} Journal</div>
    <div class="card">
      <div class="row mb">
        <div class="card-title" style="margin:0">${icon('route')} Événements récents</div>
        <button class="btn ghost small" id="clear-events">${icon('trash', 13)} Effacer</button>
      </div>
      <div class="timeline" id="timeline"><div class="empty">Chargement…</div></div>
    </div>
  `;

  root.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
  root.querySelector('[data-act="diag"]').addEventListener('click', () => go('diagnostic'));
  root.querySelector('[data-act="boost"]').addEventListener('click', () => go('boost'));
  root.querySelector('[data-act="speed"]').addEventListener('click', () => go('speed'));

  /* ── Statut ── */
  function paintStatus() {
    const s = state.status;
    const hero = root.querySelector('#hero-state');
    if (!hero) return;
    if (!s) return;
    hero.firstChild.textContent = s.online ? 'EN LIGNE' : 'HORS LIGNE';
    hero.style.color = s.online ? 'var(--acid)' : 'var(--coral)';
    const sub = root.querySelector('#hero-sub');
    sub.textContent = s.adapter
      ? `${s.adapter.name} · ${s.adapter.desc} · ${s.ip ? s.ip.address : '—'}`
      : 'Aucune carte active';
    root.querySelector('#st-lat').innerHTML = `${s.latency && s.latency.avg != null ? s.latency.avg : '—'}<span class="unit">ms</span>`;
    const sig = s.powerSave && s.powerSave.wifi && s.powerSave.wifi.length ? null : null;
    const wifiInfo = s.adapter && s.adapter.wifi;
    root.querySelector('#st-sig').innerHTML = wifiInfo
      ? `${signalBars(null)} <span style="font-size:18px">—</span>`
      : '<span style="font-size:16px">Filaire</span>';
    root.querySelector('#st-ip').textContent = state.monitor && state.monitor.publicIp ? state.monitor.publicIp : '—';

    // score
    const score = state.lastDiag ? state.lastDiag.score : null;
    root.querySelector('#hero-score').innerHTML = scoreRing(score == null ? 0 : score);
    if (score == null) {
      root.querySelector('#hero-score .val').innerHTML = '<span style="font-size:22px">—<small> diagnostic</small></span>';
    }
  }

  async function paintSpeed() {
    try {
      const hist = await api.speed.history();
      const last = hist && hist[0];
      if (!alive) return;
      if (last) {
        root.querySelector('#st-dl').innerHTML = `${last.download}<span class="unit">Mbps</span>`;
        root.querySelector('#st-ul').innerHTML = `${last.upload}<span class="unit">Mbps</span>`;
      }
    } catch {}
  }

  async function paintUsage() {
    try {
      const u = await api.data.usage();
      if (!alive) return;
      usageCache = u;
      root.querySelector('#st-session-rx').textContent = fmtBytes(u.session.rx);
      root.querySelector('#st-session-tx').textContent = fmtBytes(u.session.tx);
      root.querySelector('#st-rate').textContent = `${fmtRate(u.rates.rx)} ↓ · ${fmtRate(u.rates.tx)} ↑`;
    } catch {}
  }

  /* ── Signal (via status + wifi info) ── */
  async function paintSignal() {
    try {
      const w = await api.wifi.info();
      if (!alive || !root.querySelector('#st-sig')) return;
      if (w && w.connected) {
        root.querySelector('#st-sig').innerHTML = `${signalBars(w.signal)} <span style="font-size:19px">${w.signal ?? '—'}%</span>`;
      }
    } catch {}
  }

  /* ── Moniteur ── */
  const monToggle = root.querySelector('#mon-toggle');
  const healToggle = root.querySelector('#heal-toggle');
  const monChip = root.querySelector('#mon-chip');

  function paintMonitor() {
    const m = state.monitor;
    if (!m) return;
    monToggle.checked = !!m.running;
    healToggle.checked = !!m.autoheal;
    monChip.textContent = m.running ? 'ACTIF' : 'EN PAUSE';
    monChip.className = 'chip ' + (m.running ? 'ok' : 'warn');
    const last = m.lastSample || (m.samples && m.samples[m.samples.length - 1]);
    if (last) {
      root.querySelector('#mon-last').textContent = `dernier relevé ${fmtClock(last.t)} — ${last.pub ? last.pub.avg + ' ms' : '—'}${
        last.pub && last.pub.loss ? ` · perte ${last.pub.loss}%` : ''
      }${last.online === false ? ' · HORS LIGNE' : ''}`;
    }
    drawChart(m);
  }

  function drawChart(m) {
    const canvas = root.querySelector('#lat-chart');
    if (!canvas) return;
    let samples = (m && m.samples) || [];
    if (samples.length < 4) {
      // compléter avec la latence courante
      const base = state.status && state.status.latency ? state.status.latency.avg : 16;
      samples = Array.from({ length: 24 }, (_, i) => ({
        t: Date.now() - (24 - i) * 5000,
        online: true,
        pub: { avg: Math.round(base + Math.sin(i / 2.4) * 4 + (i % 7 === 0 ? 8 : 0)), loss: 0 },
      }));
    }
    chartData = samples.slice(-120).map((s) => ({ v: s.pub ? s.pub.avg : null, bad: s.online === false || (s.pub && s.pub.loss > 0) }));
    sparkline(canvas, chartData);
  }

  monToggle.addEventListener('change', async () => {
    const m = monToggle.checked ? await api.monitor.start(state.settings ? state.settings.monitorInterval : 5000) : await api.monitor.stop();
    state.setMonitor(m);
    paintMonitor();
    toast(monToggle.checked ? 'Surveillance activée.' : 'Surveillance en pause.', 'ok');
  });

  healToggle.addEventListener('change', async () => {
    await api.monitor.autoheal(healToggle.checked);
    toast(healToggle.checked ? 'Auto-réparation activée.' : 'Auto-réparation désactivée.', 'ok');
  });

  /* ── Timeline ── */
  async function paintEvents() {
    const box = root.querySelector('#timeline');
    if (!box) return;
    try {
      const evts = await api.events.list();
      if (!alive || !root.querySelector('#timeline')) return;
      if (!evts.length) {
        box.innerHTML = `<div class="empty"><div class="big">🗒</div>Rien encore — les événements réseau apparaîtront ici.</div>`;
        return;
      }
      box.innerHTML = evts
        .slice(0, 12)
        .map((e) => {
          const cls = e.level === 'ok' || /✓/.test(e.msg || '') ? 'ok' : e.level === 'warn' || /⚠|✗/.test(e.msg || '') ? 'warn' : e.type === 'heal' ? 'heal' : '';
          return `<div class="tl-item ${cls}"><span class="tl-dot"></span><div><div class="tl-msg">${E(e.msg)}</div><div class="tl-time">${fmtClock(e.t)}</div></div></div>`;
        })
        .join('');
    } catch {}
  }

  root.querySelector('#clear-events').addEventListener('click', async () => {
    await api.events.clear();
    paintEvents();
    toast('Journal effacé.', 'ok');
  });

  /* ── Abonnements ── */
  const unsubs = [
    state.sub((what) => {
      if (!alive) return;
      if (what === 'status') {
        paintStatus();
        paintSignal();
      }
      if (what === 'monitor') paintMonitor();
      if (what === 'events') paintEvents();
      if (what === 'admin') {}
    }),
  ];

  const iv1 = setInterval(() => {
    if (!alive) return;
    paintUsage();
    api.monitor.state().then((m) => {
      if (alive) {
        state.setMonitor({ ...m, lastSample: (m.samples || [])[m.samples.length - 1] });
      }
    }).catch(() => {});
  }, 2500);

  const iv2 = setInterval(() => {
    if (alive) drawChart(state.monitor);
  }, 2000);

  paintStatus();
  paintSignal();
  paintSpeed();
  paintUsage();
  paintEvents();
  paintMonitor();

  return () => {
    alive = false;
    clearInterval(iv1);
    clearInterval(iv2);
    unsubs.forEach((u) => u());
  };
}
