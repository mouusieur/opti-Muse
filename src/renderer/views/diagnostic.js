// vue Diagnostic — lancement, progression, résultats + corrections.
'use strict';
import { E, icon, scoreRing, statusMark, toast, modal } from '../ui.js';

const INTRO = [
  'Liaison & bail IP',
  'Passerelle & Internet',
  'Résolution DNS',
  'Signal & canal Wi-Fi',
  'Énergie de la carte',
  'Pilote & profil réseau',
  'MTU, proxy, TCP',
];

export function render(root, ctx) {
  const { api, state, go } = ctx;
  let alive = true;
  let phase = 'idle'; // idle | running | done
  let progress = { index: 0, total: 13, check: null };
  let summary = state.lastDiag || null;
  let unsub = null;
  let fixedJustNow = false;

  function draw() {
    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1>Diagnostic <span class="accent">réseau</span></h1>
          <div class="page-sub">13 vérifications point par point — chaque problème trouvé vient avec sa correction en un clic.</div>
        </div>
        <div class="page-actions">
          ${
            phase === 'running'
              ? `<button class="btn" disabled>${icon('refresh')} Analyse en cours…</button>`
              : `<button class="btn primary big" id="run">${icon('diagnostic')} ${summary ? 'Relancer le diagnostic' : 'Lancer le diagnostic'}</button>`
          }
        </div>
      </div>

      ${phase === 'idle' && !summary ? `
        <div class="grid side">
          <div class="card">
            <div class="card-title">${icon('sparkle')} Ce que je vérifie</div>
            <div class="card-sub">Sans rien modifier sur votre PC — la lecture seule d’abord, les corrections ensuite.</div>
            <div class="grid c2" style="gap:10px">
              ${INTRO.map((t) => `<div class="step"><span class="ico">•</span><span>${E(t)}</span></div>`).join('')}
            </div>
          </div>
          <div class="card acid">
            <div class="card-title">${icon('boost')} Pourquoi ça bugue parfois ?</div>
            <div class="card-sub">Les3 causes les plus fréquentes des Wi-Fi instables :</div>
            <div class="steps">
              <div class="step" style="background:rgba(0,0,0,.08);border-color:#0d0d12"><span class="ico" style="background:#0d0d12;color:#c8f751;border-color:#0d0d12">1</span><span><b>Windows éteint la carte Wi-Fi</b><br><span style="opacity:.75;font-size:12px">« économie d’énergie » → coupures aléatoires</span></span></div>
              <div class="step" style="background:rgba(0,0,0,.08);border-color:#0d0d12"><span class="ico" style="background:#0d0d12;color:#c8f751;border-color:#0d0d12">2</span><span><b>DNS lent ou corrompu</b><br><span style="opacity:.75;font-size:12px">la connexion « marche mais rien ne charge »</span></span></div>
              <div class="step" style="background:rgba(0,0,0,.08);border-color:#0d0d12"><span class="ico" style="background:#0d0d12;color:#c8f751;border-color:#0d0d12">3</span><span><b>Canal Wi-Fi saturé</b><br><span style="opacity:.75;font-size:12px">vos voisins se battent sur la même fréquence</span></span></div>
            </div>
          </div>
        </div>` : ''}

      ${phase === 'running' ? `
        <div class="card mb">
          <div class="row mb">
            <div class="card-title" style="margin:0">${icon('refresh')} Analyse en cours…</div>
            <span class="chip info mono" id="prog-count">${progress.index}/${progress.total}</span>
          </div>
          <div class="progress"><div class="fill" id="prog-fill" style="width:${(progress.index / progress.total) * 100}%"></div></div>
          <div class="mt-s tagline" id="prog-current">${progress.check ? 'Vérification : ' + E(progress.check.title) : 'Initialisation…'}</div>
        </div>
        <div class="steps" id="stream"></div>` : ''}

      ${phase === 'done' && summary ? resultsHtml(summary) : ''}
    `;
    wire();
    if (phase === 'running') paintStream();
    if (phase === 'done' && summary) paintResults();
  }

  function resultsHtml(sm) {
    const c = sm.counts;
    return `
      <div class="grid side mb">
        <div class="card ${sm.score >= 85 ? 'acid' : ''}">
          <div class="hero">
            <div>
              <span class="label">Score de santé</span>
              <div class="hero-state" style="font-size:30px">${sm.score >= 85 ? 'EXCELLENT' : sm.score >= 60 ? 'À STABILISER' : 'À RÉPARER'}<span class="sub">${c.ok} OK · ${c.warn} alerte(s) · ${c.fail} échec(s)</span></div>
              <div class="page-actions mt">
                <button class="btn ${c.warn + c.fail > 0 ? 'primary' : ''}" id="fix-all">${icon('boost')} Corriger ${c.warn + c.fail} problème(s)</button>
                <button class="btn ghost" id="rerun">${icon('refresh')} Re-vérifier</button>
              </div>
            </div>
            ${scoreRing(sm.score)}
          </div>
        </div>
        <div class="card">
          <div class="card-title">${icon('info')} Bon à savoir</div>
          <div class="card-sub">opti-Muse n’écrit rien sans vous : chaque correction est journalisée et réversible.</div>
          <div class="kv"><span class="k">Corrections appliquées</span><span class="v">${fixedJustNow ? 'à l’instant' : '—'}</span></div>
          <div class="kv"><span class="k">Analysé le</span><span class="v">${new Date(sm.at).toLocaleTimeString('fr-FR')}</span></div>
          <div class="kv"><span class="k">Mode</span><span class="v">${ctx.isMock ? 'démo simulée' : 'Windows réel'}</span></div>
        </div>
      </div>
      <div class="steps" id="results">
        ${sm.results.map((r) => `
          <div class="result ${r.status}" data-id="${E(r.id)}">
            <div class="r-ico">${statusMark(r.status)}</div>
            <div>
              <h4>${E(r.title)}</h4>
              <p>${E(r.detail || '')}</p>
              ${r.hint && r.status !== 'ok' ? `<div class="hint">${E(r.hint)}</div>` : ''}
            </div>
            <div>${r.fixId ? `<button class="btn small primary" data-fix="${E(r.fixId)}">Corriger</button>` : ''}</div>
          </div>`).join('')}
      </div>`;
  }

  function paintResults() {
    root.querySelectorAll('[data-fix]').forEach((b) => {
      b.addEventListener('click', async () => {
        const id = b.dataset.fix;
        b.disabled = true;
        b.textContent = '…';
        try {
          const res = await api.opt.apply([id]);
          if (!alive) return;
          if (res.applied && res.applied.length) {
            toast(res.applied[0].msg || 'Correction appliquée.', 'ok');
            fixedJustNow = true;
          } else if (res.skipped && res.skipped.length) {
            toast('Correction nécessite les droits administrateur.', 'err');
            ctx.elevate();
          } else {
            toast((res.failed && res.failed[0] && res.failed[0].msg) || 'Échec de la correction.', 'err');
          }
        } catch (e) {
          toast(String(e.message || e), 'err');
        }
        run();
      });
    });

    const fixAll = root.querySelector('#fix-all');
    if (fixAll) {
      fixAll.addEventListener('click', async () => {
        const ids = (summary.results || []).filter((r) => r.fixId).map((r) => r.fixId);
        if (!ids.length) {
          toast('Rien à corriger — tout est vert !', 'ok');
          return;
        }
        fixAll.disabled = true;
        fixAll.innerHTML = `${icon('refresh')} Correction…`;
        try {
          const res = await api.opt.apply([...new Set(ids)]);
          if (!alive) return;
          const n = (res.applied || []).length;
          const skipped = (res.skipped || []).length;
          if (skipped && !n) {
            toast('Les corrections requièrent l’administrateur.', 'err');
            ctx.elevate();
          } else {
            toast(`${n} correction(s) appliquée(s). Re-vérification…`, 'ok');
            fixedJustNow = true;
            run();
          }
        } catch (e) {
          toast(String(e.message || e), 'err');
          draw();
        }
      });
    }
    const rerun = root.querySelector('#rerun');
    if (rerun) rerun.addEventListener('click', () => run());
  }

  const streamed = [];
  function paintStream() {
    const box = root.querySelector('#stream');
    if (!box) return;
    box.innerHTML = streamed
      .map((c, i) => {
        const st = i < progress.index ? 'ok' : 'running';
        return `<div class="step ${st}"><span class="ico">${st === 'ok' ? '✓' : '…'}</span><span>${E(c.title)}</span><span class="meta">${st === 'ok' ? 'vérifié' : 'en cours…'}</span></div>`;
      })
      .join('');
  }

  function wire() {
    const runBtn = root.querySelector('#run');
    if (runBtn) runBtn.addEventListener('click', run);
  }

  async function run() {
    if (phase === 'running') return;
    phase = 'running';
    progress = { index: 0, total: 13, check: null };
    streamed.length = 0;
    draw();

    if (unsub) unsub();
    unsub = api.diag.onProgress((p) => {
      if (!alive) return;
      if (p.done) {
        summary = p.summary;
        state.lastDiag = summary;
        phase = 'done';
        if (unsub) {
          unsub();
          unsub = null;
        }
        draw();
        return;
      }
      // clôturer le précédent
      if (p.check && streamed.length === p.index) streamed.push({ title: p.check.title });
      progress = p;
      const fill = root.querySelector('#prog-fill');
      const cnt = root.querySelector('#prog-count');
      const cur = root.querySelector('#prog-current');
      if (fill) fill.style.width = `${(p.index / p.total) * 100}%`;
      if (cnt) cnt.textContent = `${p.index}/${p.total}`;
      if (cur) cur.textContent = p.check ? 'Vérification : ' + p.check.title : 'Finalisation…';
      paintStream();
    });

    try {
      const sm = await api.diag.run();
      if (!alive) return;
      summary = sm;
      state.lastDiag = sm;
      phase = 'done';
    } catch (e) {
      toast('Diagnostic impossible : ' + (e.message || e), 'err');
      phase = summary ? 'done' : 'idle';
    } finally {
      if (unsub) {
        unsub();
        unsub = null;
      }
      if (alive) draw();
    }
  }

  draw();

  return () => {
    alive = false;
    if (unsub) unsub();
  };
}
