// vue Boost — sélection d'optimisations, exécution en direct, console.
'use strict';
import { E, icon, toast, modal } from '../ui.js';

export function render(root, ctx) {
  const { api, state, go } = ctx;
  let alive = true;
  let ops = [];
  let groups = {};
  let selected = new Set((state.settings && state.settings.selectedOpts) || []);
  let running = false;
  let unsubP = null;
  let unsubL = null;
  let summary = null;
  let needsRebootShown = false;

  async function load() {
    try {
      const r = await api.opt.list();
      if (!alive) return;
      ops = r.ops || [];
      groups = r.groups || {};
      if (r.selected) selected = new Set(r.selected);
      draw();
    } catch (e) {
      root.innerHTML = `<div class="empty">${E(e.message || e)}</div>`;
    }
  }

  function opById(id) {
    return ops.find((o) => o.id === id);
  }

  function draw() {
    const adminBanner = !state.admin
      ? `<div class="banner">
          <span class="b-ico">🔑</span>
          <div class="b-txt">
            <h4>Mode administrateur requis</h4>
            <p>Certaines optimisations profondes (énergie, TCP, pilote) touchent le système. Une relance UAC unique débloque tout.</p>
          </div>
          <button class="btn primary" id="elevate">${icon('lock')} Activer</button>
        </div>`
      : `<div class="banner" style="background:color-mix(in srgb, var(--acid) 14%, var(--panel))">
          <span class="b-ico">⚡</span>
          <div class="b-txt">
            <h4>Session administrateur active</h4>
            <p>Toutes les optimisations sont débloquées.</p>
          </div>
          <span class="chip ok">${icon('check', 12)} prêt</span>
        </div>`;

    const groupHtml = Object.entries(groups)
      .map(([key, g]) => {
        const items = (g.ids || []).map((id) => {
          const o = opById(id);
          if (!o) return '';
          const on = selected.has(id);
          const deep = o.cat === 'deep';
          return `
            <div class="opt-item ${on ? 'checked' : ''}" data-op="${E(id)}">
              <span class="box">✓</span>
              <span class="txt">
                <h4>${E(o.label)} ${o.admin ? '<span class="tag admin">admin</span>' : ''} ${deep ? '<span class="tag deep">profond</span>' : ''} ${o.needsReboot ? '<span class="tag deep">redémarrage</span>' : ''}</h4>
                <p>${E(o.desc)}</p>
              </span>
            </div>`;
        }).join('');
        return `
          <div class="card">
            <div class="card-title">${icon(key === 'quick' ? 'bolt' : key === 'stability' ? 'shield' : key === 'data' ? 'data' : 'alert')} ${E(g.label)}</div>
            <div class="card-sub">${key === 'deep' ? 'À réserver aux problèmes persistants — journalisé et annoncé avant exécution.' : 'Sélectionnez ce que vous voulez appliquer.'}</div>
            <div class="steps">${items}</div>
          </div>`;
      })
      .join('');

    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1>Boost <span class="accent">one-click</span></h1>
          <div class="page-sub">Cochez, lancez : opti-Muse applique chaque optimisation dans l’ordre et journalise tout en direct.</div>
        </div>
        <div class="page-actions">
          <button class="btn ghost" id="select-all">Tout cocher</button>
          <button class="btn primary big" id="run-all" ${running ? 'disabled' : ''}>${icon('boost')} ${running ? 'Optimisation…' : `Optimiser (${selected.size})`}</button>
        </div>
      </div>

      ${adminBanner}

      <div class="grid c2">
        ${groupHtml}
      </div>

      <div class="section-title">${icon('monitor')} Console d’optimisation</div>
      <div class="grid side">
        <div class="card tight">
          <div class="console" id="console"><span class="t">opti-muse ▸ prêt — appuyez sur « Optimiser »</span></div>
        </div>
        <div class="card">
          <div class="card-title">${icon('info')} Résumé</div>
          <div class="card-sub" id="sum-sub">Aucune optimisation pour l’instant.</div>
          <div id="sum-body"></div>
          <div id="reboot-box"></div>
        </div>
      </div>
    `;
    wire();
  }

  function wire() {
    const elev = root.querySelector('#elevate');
    if (elev) elev.addEventListener('click', () => ctx.elevate());

    root.querySelectorAll('[data-op]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (running) return;
        const id = el.dataset.op;
        if (selected.has(id)) selected.delete(id);
        else selected.add(id);
        el.classList.toggle('checked', selected.has(id));
        api.opt.select([...selected]);
        const runBtn = root.querySelector('#run-all');
        if (runBtn) runBtn.innerHTML = `${icon('boost')} Optimiser (${selected.size})`;
      });
    });

    const selAll = root.querySelector('#select-all');
    if (selAll) {
      selAll.addEventListener('click', () => {
        const all = ops.filter((o) => o.cat !== 'deep').map((o) => o.id);
        const every = all.every((id) => selected.has(id));
        selected = every ? new Set() : new Set(all);
        api.opt.select([...selected]);
        draw();
      });
    }

    const runBtn = root.querySelector('#run-all');
    if (runBtn) runBtn.addEventListener('click', run);
  }

  function log(msg, cls = '') {
    const box = root.querySelector('#console');
    if (!box) return;
    const line = document.createElement('div');
    const t = new Date().toLocaleTimeString('fr-FR');
    line.innerHTML = `<span class="t">[${t}]</span> <span class="${cls}">${E(msg)}</span>`;
    box.appendChild(line);
    box.scrollTop = box.scrollHeight;
  }

  function paintProgress(p) {
    const box = root.querySelector('#console');
    if (!box) return;
    if (p.done) return;
    if (p.state === 'running') log(`── ${p.label || p.id} …`, 'cmd');
    else if (p.state === 'ok') log(`   ✓ ${p.label || p.id}`, 'ok');
    else if (p.state === 'fail') log(`   ✗ ${p.label || p.id}`, 'err');
    else if (p.state === 'skipped') log(`   ⏸ ${p.label || p.id} — ignoré`, 'warn');
  }

  async function run() {
    if (running) return;
    const ids = [...selected];
    if (!ids.length) {
      toast('Sélectionnez au moins une optimisation.', 'err');
      return;
    }
    // confirmation pour la réparation profonde
    const deepIds = ids.filter((id) => (opById(id) || {}).cat === 'deep');
    if (deepIds.length) {
      const ok = await modal({
        title: 'Réparation profonde',
        body: `Vous avez sélectionné ${deepIds.length} opération(s) profonde(s) : <b>${deepIds.map((id) => E((opById(id) || {}).label)).join(', ')}</b>. ${
          ids.includes('winsockReset') ? 'La réinitialisation Winsock/TCP nécessite un <b>redémarrage</b> du PC.' : 'Certaines actions coupent brièvement le réseau.'
        }`,
        confirmText: 'Continuer',
        danger: true,
      });
      if (!ok) return;
    }

    running = true;
    summary = null;
    needsRebootShown = false;
    draw();
    log(`▶ Optimisation de ${ids.length} opération(s)…`, 'cmd');

    if (unsubP) unsubP();
    if (unsubL) unsubL();
    unsubP = api.opt.onProgress((p) => {
      if (!alive) return;
      paintProgress(p);
      if (p.done) finish(p.summary);
    });
    unsubL = api.opt.onLog((l) => {
      if (!alive) return;
      log(l.msg, /✓/.test(l.msg) ? 'ok' : /✗|échec/i.test(l.msg) ? 'err' : /⏸/.test(l.msg) ? 'warn' : '');
    });

    try {
      const res = await api.opt.apply(ids);
      if (!alive) return;
      finish(res);
    } catch (e) {
      log('Erreur : ' + (e.message || e), 'err');
      toast(String(e.message || e), 'err');
      running = false;
      if (alive) draw();
    }
  }

  function finish(res) {
    if (unsubP) {
      unsubP();
      unsubP = null;
    }
    if (unsubL) {
      unsubL();
      unsubL = null;
    }
    running = false;
    summary = res;
    if (!alive) return;
    const runBtn = root.querySelector('#run-all');
    if (runBtn) {
      runBtn.disabled = false;
      runBtn.innerHTML = `${icon('boost')} Optimiser (${selected.size})`;
    }
    const sub = root.querySelector('#sum-sub');
    const body = root.querySelector('#sum-body');
    if (sub) sub.textContent = `${res.applied.length} appliquée(s) · ${res.failed.length} échec(s) · ${res.skipped.length} ignorée(s)`;
    if (body) {
      body.innerHTML = [
        ...res.applied.map((a) => `<div class="kv"><span class="k">${E(a.label)}</span><span class="v" style="color:var(--acid)">✓</span></div>`),
        ...res.failed.map((a) => `<div class="kv"><span class="k">${E(a.label)}</span><span class="v" style="color:var(--coral)">${E(a.msg || 'échec')}</span></div>`),
        ...res.skipped.map((a) => `<div class="kv"><span class="k">${E(a.label || a.id)}</span><span class="v" style="color:var(--amber)">admin</span></div>`),
      ].join('');
    }
    if (res.needsReboot && !needsRebootShown) {
      needsRebootShown = true;
      const rb = root.querySelector('#reboot-box');
      if (rb) {
        rb.innerHTML = `<div class="banner mt" style="background:color-mix(in srgb, var(--coral) 16%, var(--panel));margin-top:16px">
          <span class="b-ico">🔄</span>
          <div class="b-txt"><h4>Redémarrage requis</h4><p>La pile réseau a été réinitialisée — un redémarrage finalise la réparation.</p></div>
          <button class="btn danger small" id="reboot">Redémarrer</button>
        </div>`;
        rb.querySelector('#reboot').addEventListener('click', async () => {
          const ok = await modal({
            title: 'Redémarrer maintenant ?',
            body: 'Enregistrez votre travail : le PC redémarrera dans ~15 secondes.',
            confirmText: 'Redémarrer',
            danger: true,
          });
          if (ok) {
            const r = await api.app.reboot();
            toast(r.ok ? 'Redémarrage programmé…' : r.msg || 'Redémarrage impossible.', r.ok ? 'ok' : 'err');
          }
        });
      }
    }
    const n = res.applied.length;
    toast(n ? `${n} optimisation(s) appliquée(s).` : 'Aucune optimisation appliquée.', n ? 'ok' : 'err');
    state.notify('status', state.status);
  }

  load();

  return () => {
    alive = false;
    if (unsubP) unsubP();
    if (unsubL) unsubL();
  };
}
