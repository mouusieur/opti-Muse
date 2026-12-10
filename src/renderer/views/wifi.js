// vue Wi-Fi — connexion courante, scan, recommandation de canal, reconnexion.
'use strict';
import { E, icon, signalBars, toast } from '../ui.js';

export function render(root, ctx) {
  const { api, state } = ctx;
  let alive = true;
  let scanning = false;
  let current = null;
  let scan = null;
  let rec = null;

  function draw() {
    const c = current && current.connected;
    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1>Wi-Fi & <span class="accent">canaux</span></h1>
          <div class="page-sub">Votre liaison en détail, les réseaux voisins, et où régler votre routeur pour un signal net.</div>
        </div>
        <div class="page-actions">
          <button class="btn" id="rescan" ${scanning ? 'disabled' : ''}>${icon('refresh')} ${scanning ? 'Scan…' : 'Rescanner'}</button>
          <button class="btn primary" id="reconnect">${icon('wifi')} Réassocier</button>
        </div>
      </div>

      <div class="grid side">
        <div class="card ${c ? '' : 'flat'}">
          <div class="card-title">${icon('wifi')} Connexion actuelle</div>
          <div class="card-sub">${c ? 'Liaison sans-fil en cours' : 'Aucune connexion Wi-Fi détectée (filière ?)'}</div>
          ${
            c
              ? `<div class="row mb">
                  <div>
                    <div class="hero-state" style="font-size:26px">${E(current.ssid || '—')}</div>
                    <div class="mt-s">${signalBars(current.signal)} <b>${current.signal ?? '—'}%</b> <span class="muted">· ${E(current.band || '—')} · canal ${current.channel ?? '—'}</span></div>
                  </div>
                  <span class="chip ok">${E(current.radio || 'Wi-Fi')}</span>
                </div>
                <div class="kv"><span class="k">BSSID (point d’accès)</span><span class="v">${E(current.bssid || '—')}</span></div>
                <div class="kv"><span class="k">Bande</span><span class="v">${E(current.band || '—')}</span></div>
                <div class="kv"><span class="k">Canal</span><span class="v">${current.channel ?? '—'}</span></div>
                <div class="kv"><span class="k">Qualité</span><span class="v">${c ? (current.signal >= 70 ? 'Excellente' : current.signal >= 50 ? 'Correcte' : 'Médiocre') : '—'}</span></div>
                <div class="kv"><span class="k">Passerelle</span><span class="v">${E((state.status && state.status.ip && state.status.ip.gateway) || '—')}</span></div>`
              : `<div class="empty"><div class="big">📡</div>Activez le Wi-Fi ou branchez un câble.</div>`
          }
        </div>

        <div class="card violet">
          <div class="card-title" style="color:#101014">${icon('channels')} Recommandation de canal</div>
          <div class="card-sub" style="color:rgba(16,16,20,.75)">Analyse des réseaux voisins — le canal se règle sur votre routeur, pas sur le PC.</div>
          <div id="rec-body"><div class="tagline" style="color:rgba(16,16,20,.7)">${scanning ? 'analyse en cours…' : 'lancez un scan pour obtenir la recommandation'}</div></div>
        </div>
      </div>

      <div class="section-title">${icon('diagnostic')} Réseaux détectés</div>
      <div class="card">
        <table class="table" id="scan-table">
          <thead><tr><th>Réseau</th><th>Signal</th><th>Canal</th><th>Bande</th><th>Radio</th><th>Voisins sur ce canal</th></tr></thead>
          <tbody><tr><td colspan="6" class="muted">Scan en cours…</td></tr></tbody>
        </table>
      </div>

      <div class="section-title">${icon('shield')} Conseils anti-coupure</div>
      <div class="grid c3">
        <div class="card tight">
          <div class="card-title">${icon('bolt')} Bande</div>
          <div class="card-sub" style="margin:0">Proche du routeur → <b>5 GHz</b> (rapide). Éloigné ou traversant des murs → <b>2.4 GHz</b> (portée).</div>
        </div>
        <div class="card tight">
          <div class="card-title">${icon('channels')} Canaux 2.4 GHz</div>
          <div class="card-sub" style="margin:0">Seuls <b>1, 6 et 11</b> ne se chevauchent pas. Choisissez le moins chargé dans l’admin du routeur.</div>
        </div>
        <div class="card tight">
          <div class="card-title">${icon('router')} Largeur de canal</div>
          <div class="card-sub" style="margin:0">En 2.4 GHz, réglez <b>20 MHz</b> : plus stable avec les appareils anciens et les voisins.</div>
        </div>
      </div>
    `;
    wire();
    paintScan();
    paintRec();
  }

  function wire() {
    root.querySelector('#rescan').addEventListener('click', doScan);
    root.querySelector('#reconnect').addEventListener('click', async (e) => {
      const b = e.currentTarget;
      b.disabled = true;
      b.innerHTML = `${icon('refresh')} Reconnexion…`;
      try {
        const r = await api.wifi.reconnect();
        toast(r.msg || (r.ok ? 'Reconnecté.' : 'Échec.'), r.ok ? 'ok' : 'err');
      } catch (err) {
        toast(String(err.message || err), 'err');
      }
      if (alive) draw();
    });
  }

  function paintScan() {
    const tbody = root.querySelector('#scan-table tbody');
    if (!tbody) return;
    if (!scan || !scan.networks || !scan.networks.length) {
      if (!scanning) tbody.innerHTML = `<tr><td colspan="6" class="muted">Aucun réseau — lancez un scan.</td></tr>`;
      return;
    }
    const counts = {};
    for (const n of scan.networks) counts[n.channel] = (counts[n.channel] || 0) + 1;
    tbody.innerHTML = scan.networks
      .map((n) => {
        const isCurrent = current && n.ssid === current.ssid;
        return `<tr ${isCurrent ? 'style="outline:2px solid var(--acid);outline-offset:-2px"' : ''}>
          <td class="strong">${E(n.ssid)} ${isCurrent ? '<span class="chip ok" style="margin-left:6px">vous</span>' : ''}</td>
          <td>${signalBars(n.signal)} <span class="mono">${n.signal ?? '—'}%</span></td>
          <td class="mono">${n.channel ?? '—'}${counts[n.channel] > 1 ? ` <span class="chip warn">${counts[n.channel]}</span>` : ''}</td>
          <td>${E(n.band || '—')}</td>
          <td class="mono" style="font-size:11.5px">${E(n.radio || '—')}</td>
          <td>${counts[n.channel] > 1 ? `<span class="chip warn">partagé</span>` : '<span class="chip ok">libre</span>'}</td>
        </tr>`;
      })
      .join('');
  }

  function paintRec() {
    const box = root.querySelector('#rec-body');
    if (!box) return;
    if (!rec) return;
    const r = rec.recommendation;
    const best = r.recommended || {};
    box.innerHTML = `
      <div class="row mb" style="color:#101014">
        <div>
          <span class="label" style="color:rgba(16,16,20,.65)">Canal actuel</span>
          <div class="stat-value" style="font-size:34px">${r.current ?? '—'}</div>
        </div>
        <div style="font-size:26px">→</div>
        <div>
          <span class="label" style="color:rgba(16,16,20,.65)">Recommandé</span>
          <div class="stat-value" style="font-size:34px">${best.channel ?? '—'}</div>
        </div>
      </div>
      <div style="background:rgba(16,16,20,.1);border:2px solid #101014;border-radius:12px;padding:10px 12px;font-size:12.5px;color:#101014">
        ${E(r.advice || '')}
      </div>
      <div class="mt-s" style="font-size:11.5px;color:rgba(16,16,20,.7)">
        2.4 GHz : ch.${r.best24 ? r.best24.channel : '—'} (score ${r.best24 ? r.best24.score : '—'}) ·
        5 GHz : ch.${r.best5 ? r.best5.channel : '—'} (score ${r.best5 ? r.best5.score : '—'})
      </div>`;
  }

  async function doScan() {
    if (scanning) return;
    scanning = true;
    draw();
    try {
      const [sc, info, rc] = await Promise.all([api.wifi.scan(), api.wifi.info(), api.wifi.recommend()]);
      if (!alive) return;
      scan = sc;
      current = info;
      rec = rc;
      toast(`${(sc.networks || []).length} réseau(x) détecté(s).`, 'ok');
    } catch (e) {
      toast('Scan impossible : ' + (e.message || e), 'err');
    } finally {
      scanning = false;
      if (alive) draw();
    }
  }

  // premier chargement
  (async () => {
    try {
      const info = await api.wifi.info();
      if (!alive) return;
      current = info;
      draw();
      await doScan();
    } catch {}
  })();

  draw();

  return () => {
    alive = false;
  };
}
