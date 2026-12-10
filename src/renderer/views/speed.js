// vue Vitesse — jauge animée, résultats, historique.
'use strict';
import { E, icon, toast } from '../ui.js';
import { gauge, bars } from '../charts.js';

const PHASES = {
  start: 'Initialisation du test…',
  latency: 'Mesure de la latence…',
  'latency:done': 'Latence mesurée',
  download: 'Téléchargement en cours…',
  upload: 'Envoi en cours…',
  done: 'Terminé',
};

export function render(root, ctx) {
  const { api, state } = ctx;
  let alive = true;
  let running = false;
  let current = { phase: 'idle', dl: 0, ul: 0, lat: null, jit: null };
  let unsub = null;
  let history = [];

  function draw() {
    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1>Test de <span class="accent">vitesse</span></h1>
          <div class="page-sub">Latence, jitter et débit montant/descendant — mesurés contre le réseau Cloudflare.</div>
        </div>
        <div class="page-actions">
          <button class="btn primary big" id="start" ${running ? 'disabled' : ''}>${icon('speed')} ${running ? 'Test en cours…' : 'Démarrer le test'}</button>
        </div>
      </div>

      <div class="grid side">
        <div class="card">
          <div class="gauge">
            <svg viewBox="0 0 230 130" width="230" height="130">
              <path class="g-bg" d="M23 118 A92 92 0 0 1 207 118" fill="none" stroke="var(--line)" stroke-width="16" stroke-linecap="round"/>
              <path class="g-arc" d="M23 118 A92 92 0 0 1 207 118" fill="none" stroke="var(--acid)" stroke-width="16" stroke-linecap="round" stroke-dasharray="0 999" style="transition:stroke-dasharray .5s ease"/>
            </svg>
            <div class="g-val" id="g-val">${current.dl || '—'}<small>${current.phase === 'idle' ? 'Mbps ↓' : 'Mbps ↓'}</small></div>
            <div class="g-phase" id="g-phase">${current.phase === 'idle' ? 'prêt' : PHASES[current.phase] || ''}</div>
          </div>
          <div class="grid c3 mt" style="gap:10px;text-align:center">
            <div class="stat"><span class="label">Latence</span><div class="stat-value" id="r-lat" style="font-size:24px">—<span class="unit">ms</span></div></div>
            <div class="stat"><span class="label">Jitter</span><div class="stat-value" id="r-jit" style="font-size:24px">—<span class="unit">ms</span></div></div>
            <div class="stat"><span class="label">Montant ↑</span><div class="stat-value" id="r-ul" style="font-size:24px">—<span class="unit">Mbps</span></div></div>
          </div>
        </div>

        <div class="card">
          <div class="card-title">${icon('info')} Que signifient ces chiffres ?</div>
          <div class="card-sub">Repères 2026 pour une connexion familiale</div>
          <div class="kv"><span class="k">Latence &lt; 20 ms</span><span class="v" style="color:var(--acid)">idéal (jeu, visio)</span></div>
          <div class="kv"><span class="k">Jitter &lt; 10 ms</span><span class="v" style="color:var(--acid)">flux stable</span></div>
          <div class="kv"><span class="k">↓ &gt; 100 Mbps</span><span class="v">très confortable</span></div>
          <div class="kv"><span class="k">↓ &gt; 500 Mbps</span><span class="v" style="color:var(--acid)">fibre haut de gamme</span></div>
          <div class="kv"><span class="k">↑ &lt; ↓ /10</span><span class="v">normal (ASDL/fibre)</span></div>
          <div class="divider"></div>
          <div class="tagline">Serveur : ${E(current.server || 'Cloudflare')} · test ≈ 15 s</div>
        </div>
      </div>

      <div class="section-title">${icon('clock')} Historique</div>
      <div class="grid side-rev">
        <div class="card">
          <div class="card-title">${icon('speed')} Derniers débits ↓</div>
          <div class="card-sub">10 derniers tests</div>
          <div class="chart-box" style="height:130px"><canvas id="hist-chart"></canvas></div>
        </div>
        <div class="card">
          <table class="table" id="hist-table">
            <thead><tr><th>Date</th><th>↓</th><th>↑</th><th>Latence</th><th>Jitter</th></tr></thead>
            <tbody></tbody>
          </table>
        </div>
      </div>
    `;
    wire();
    paintHistory();
  }

  function wire() {
    root.querySelector('#start').addEventListener('click', start);
  }

  function setGauge(v, max, color) {
    const svg = root.querySelector('.gauge svg');
    gauge(svg, v, max, { color });
  }

  async function start() {
    if (running) return;
    running = true;
    current = { phase: 'start', dl: 0, ul: 0, lat: null, jit: null };
    draw();

    if (unsub) unsub();
    unsub = api.speed.onEvent((p) => {
      if (!alive) return;
      current.phase = p.phase;
      const ph = root.querySelector('#g-phase');
      if (ph) ph.textContent = PHASES[p.phase] || p.phase;

      if (p.phase === 'latency') {
        const v = root.querySelector('#g-val');
        if (v) v.innerHTML = `${Math.round(p.progress * 100)}<small>% latence</small>`;
        setGauge(p.progress * 0.2, 1, 'var(--cyan)');
      } else if (p.phase === 'latency:done') {
        current.lat = p.latency;
        current.jit = p.jitter;
        const el = root.querySelector('#r-lat');
        const el2 = root.querySelector('#r-jit');
        if (el) el.innerHTML = `${p.latency}<span class="unit">ms</span>`;
        if (el2) el2.innerHTML = `${p.jitter}<span class="unit">ms</span>`;
      } else if (p.phase === 'download') {
        const v = root.querySelector('#g-val');
        if (v) v.innerHTML = `${Math.round(p.progress * 100)}<small>% téléchargement</small>`;
        setGauge(0.2 + p.progress * 0.6, 1, 'var(--acid)');
      } else if (p.phase === 'upload') {
        const v = root.querySelector('#g-val');
        if (v) v.innerHTML = `${Math.round(p.progress * 100)}<small>% envoi</small>`;
        setGauge(0.8 + p.progress * 0.2, 1, 'var(--violet)');
      } else if (p.phase === 'done') {
        applySummary(p.summary);
      } else if (p.phase === 'error') {
        running = false;
        toast(p.msg || 'Échec du test.', 'err');
        if (alive) draw();
      }
    });

    try {
      const res = await api.speed.run();
      if (!alive) return;
      if (res.ok) applySummary(res.summary);
      else {
        running = false;
        toast(res.msg || 'Échec du test.', 'err');
        draw();
      }
    } catch (e) {
      running = false;
      toast(String(e.message || e), 'err');
      if (alive) draw();
    }
  }

  function applySummary(sm) {
    running = false;
    current = { phase: 'done', dl: sm.download, ul: sm.upload, lat: sm.latency, jit: sm.jitter, server: sm.server };
    if (!alive) return;
    draw();
    const v = root.querySelector('#g-val');
    if (v) v.innerHTML = `${sm.download}<small>Mbps ↓</small>`;
    setGauge(Math.min(1, sm.download / 1000), 1, sm.download >= 100 ? 'var(--acid)' : sm.download >= 30 ? 'var(--amber)' : 'var(--coral)');
    toast(`Débit : ${sm.download} Mbps ↓ / ${sm.upload} ↑`, 'ok');
    paintHistory();
  }

  async function paintHistory() {
    try {
      history = (await api.speed.history()) || [];
    } catch {}
    if (!alive) return;
    const tbody = root.querySelector('#hist-table tbody');
    if (tbody) {
      tbody.innerHTML = history.length
        ? history
            .slice(0, 8)
            .map(
              (h) => `<tr>
                <td class="mono">${new Date(h.at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
                <td class="strong" style="color:var(--acid)">${h.download} Mbps</td>
                <td class="strong" style="color:var(--violet)">${h.upload} Mbps</td>
                <td class="mono">${h.latency} ms</td>
                <td class="mono">${h.jitter} ms</td>
              </tr>`
            )
            .join('')
        : `<tr><td colspan="5" class="muted">Aucun test pour l’instant — lancez-en un !</td></tr>`;
    }
    const canvas = root.querySelector('#hist-chart');
    if (canvas) bars(canvas, history.slice(0, 10).map((h) => h.download).reverse());
  }

  draw();

  return () => {
    alive = false;
    if (unsub) unsub();
  };
}
