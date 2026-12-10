// vue Données — Mode Économie, conso en direct, conseils.
'use strict';
import { E, icon, fmtBytes, fmtRate, toast, switchEl } from '../ui.js';
import { dualArea } from '../charts.js';

export function render(root, ctx) {
  const { api, state } = ctx;
  let alive = true;
  let saver = !!(state.settings && state.settings.dataSaver);
  let tips = [];
  const rxHist = [];
  const txHist = [];

  function draw() {
    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1>Économiseur de <span class="accent">données</span></h1>
          <div class="page-sub">Visualisez ce que vous consommez, coupez les fuites, et activez le Mode Économie en un geste.</div>
        </div>
      </div>

      <div class="grid side">
        <div class="card ${saver ? 'acid' : ''}" id="saver-card">
          <div class="row">
            <div>
              <div class="card-title" style="color:${saver ? 'var(--acid-ink)' : 'inherit'}">${icon('data')} Mode Économie ${saver ? '<span class="chip" style="background:#0d0d12;color:#c8f751;border-color:#0d0d12">ACTIF</span>' : ''}</div>
              <div class="card-sub" style="color:${saver ? 'rgba(13,13,18,.7)' : ''}">
                Wi-Fi en « données limitées » · transfert P2P des mises à jour coupé · apps d’arrière-plan suspendues.
                <b>Jusqu’à −30 % de données.</b>
              </div>
            </div>
            <div id="saver-switch"></div>
          </div>
          <div class="divider" style="background:${saver ? 'rgba(13,13,18,.2)' : ''}"></div>
          <div class="grid c3" style="gap:12px">
            <div class="stat"><span class="label" style="color:${saver ? 'rgba(13,13,18,.6)' : ''}">Débit reçu ↓</span><div class="stat-value" id="d-rx">—</div></div>
            <div class="stat"><span class="label" style="color:${saver ? 'rgba(13,13,18,.6)' : ''}">Débit envoyé ↑</span><div class="stat-value" id="d-tx">—</div></div>
            <div class="stat"><span class="label" style="color:${saver ? 'rgba(13,13,18,.6)' : ''}">Session</span><div class="stat-value" id="d-session" style="font-size:22px">—</div></div>
          </div>
        </div>

        <div class="card">
          <div class="card-title">${icon('monitor')} Consommation en direct</div>
          <div class="card-sub">Réception (cyan) / émission (violet)</div>
          <div class="chart-box" style="height:130px"><canvas id="data-chart"></canvas></div>
          <div class="kv mt-s"><span class="k">Total reçu ↓</span><span class="v" id="tot-rx">—</span></div>
          <div class="kv"><span class="k">Total envoyé ↑</span><span class="v" id="tot-tx">—</span></div>
        </div>
      </div>

      <div class="section-title">${icon('sparkle')} Gestes d’économie</div>
      <div class="grid c3" id="tips"></div>
    `;
    wire();
    paintTips();
    poll();
  }

  function wire() {
    const holder = root.querySelector('#saver-switch');
    const sw = switchEl(saver, async (on) => {
      sw.querySelector('input').disabled = true;
      try {
        const r = await api.data.saver(on);
        if (!alive) return;
        if (r.ok) {
          saver = r.saver;
          state.settings.dataSaver = r.saver;
          toast(r.msg, 'ok');
          draw();
        } else {
          toast(r.msg || 'Échec.', 'err');
          sw.querySelector('input').checked = !on;
        }
      } catch (e) {
        toast(String(e.message || e), 'err');
      } finally {
        if (alive) {
          const inp = root.querySelector('#saver-switch input');
          if (inp) inp.disabled = false;
        }
      }
    });
    holder.appendChild(sw);
  }

  async function paintTips() {
    try {
      tips = (await api.data.tips()) || [];
    } catch {}
    const box = root.querySelector('#tips');
    if (!box || !alive) return;
    box.innerHTML = tips
      .map(
        (t) => `
      <div class="card tight" data-tip="${E(t.id)}" style="cursor:${t.action === 'none' ? 'default' : 'pointer'}">
        <div class="row mb" style="justify-content:flex-start;gap:8px">
          <span class="chip info">${E(t.gain)}</span>
        </div>
        <div class="card-title" style="font-size:14px">${E(t.title)}</div>
        <div class="card-sub" style="margin:0">${E(t.desc)}</div>
        <div class="mt-s"><span class="btn small ${t.action === 'toggleSaver' ? 'primary' : 'ghost'}">${t.action === 'toggleSaver' ? (saver ? 'Déjà actif ✓' : 'Activer') : t.action && t.action !== 'none' ? 'Ouvrir →' : 'Conseil'}</span></div>
      </div>`
      )
      .join('');

    box.querySelectorAll('[data-tip]').forEach((el) => {
      el.addEventListener('click', async () => {
        const t = tips.find((x) => x.id === el.dataset.tip);
        if (!t || !t.action) return;
        if (t.action === 'toggleSaver') {
          const inp = root.querySelector('#saver-switch input');
          if (inp && !inp.checked) inp.click();
          else toast('Le Mode Économie est déjà actif.', 'ok');
        } else if (t.action.type === 'ms-settings') {
          const r = await api.sys.open(t.action.uri);
          if (r && r.ok === false) toast(r.msg || 'Impossible d’ouvrir les réglages.', 'err');
          else toast('Réglages Windows ouverts.', 'ok');
        } else if (t.action.op) {
          const res = await api.opt.apply([t.action.op]);
          if (res.applied && res.applied.length) toast(res.applied[0].msg, 'ok');
          else if (res.skipped && res.skipped.length) {
            toast('Action requiert l’administrateur.', 'err');
            ctx.elevate();
          } else toast('Échec.', 'err');
        }
      });
    });
  }

  async function poll() {
    if (!alive) return;
    try {
      const u = await api.data.usage();
      if (!alive) return;
      const set = (sel, val) => {
        const el = root.querySelector(sel);
        if (el) el.textContent = val;
      };
      set('#d-rx', fmtRate(u.rates.rx));
      set('#d-tx', fmtRate(u.rates.tx));
      set('#d-session', fmtBytes(u.session.rx + u.session.tx));
      set('#tot-rx', fmtBytes(u.session.rx));
      set('#tot-tx', fmtBytes(u.session.tx));
      rxHist.push(u.rates.rx);
      txHist.push(u.rates.tx);
      if (rxHist.length > 60) {
        rxHist.shift();
        txHist.shift();
      }
      const canvas = root.querySelector('#data-chart');
      if (canvas) dualArea(canvas, rxHist, txHist);
      const swCard = root.querySelector('#saver-card');
      if (swCard) swCard.classList.toggle('acid', saver);
    } catch {}
  }

  const iv = setInterval(poll, 2000);
  draw();

  return () => {
    alive = false;
    clearInterval(iv);
  };
}
