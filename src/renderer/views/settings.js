// vue Réglages — apparence, surveillance, démarrage, admin, rapport, à propos.
'use strict';
import { E, icon, toast, modal, switchEl } from '../ui.js';
import { applyTheme } from '../theme.js';

export function render(root, ctx) {
  const { api, state, isMock } = ctx;
  let alive = true;
  let info = {};

  function draw() {
    const s = state.settings || {};
    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1>Ré<span class="accent">glages</span></h1>
          <div class="page-sub">Apparence, comportement, surveillance et maintenance.</div>
        </div>
      </div>

      <div class="grid c2">
        <div class="card">
          <div class="card-title">${icon('sun')} Apparence</div>
          <div class="card-sub">Thème clair « papier » ou sombre « encre ».</div>
          <div class="row">
            <div class="info"><h4>Thème</h4><p>Appliqué immédiatement</p></div>
            <div class="page-actions">
              <button class="btn small ${s.theme !== 'light' ? 'primary' : ''}" data-theme="dark">${icon('moon', 13)} Encre</button>
              <button class="btn small ${s.theme === 'light' ? 'primary' : ''}" data-theme="light">${icon('sun', 13)} Papier</button>
            </div>
          </div>
          <div class="divider"></div>
          <div class="row">
            <div class="info"><h4>Fermer la fenêtre</h4><p>opti-Muse se ferme complètement (la surveillance s’arrête)</p></div>
          </div>
        </div>

        <div class="card">
          <div class="card-title">${icon('monitor')} Surveillance</div>
          <div class="card-sub">Détection des coupures + auto-réparation.</div>
          <div class="row">
            <div class="info"><h4>Surveillance active au démarrage</h4><p>Ping passerelle & Internet en continu</p></div>
            <div id="sw-mon"></div>
          </div>
          <div class="row">
            <div class="info"><h4>Auto-réparation</h4><p>DNS → réassociation Wi-Fi → carte, en escalade</p></div>
            <div id="sw-heal"></div>
          </div>
          <div class="row">
            <div class="info"><h4>Intervalle</h4><p>Fréquence des relevés</p></div>
            <select id="iv-select" class="btn small" style="cursor:pointer">
              <option value="3000" ${s.monitorInterval === 3000 ? 'selected' : ''}>3 s</option>
              <option value="5000" ${!s.monitorInterval || s.monitorInterval === 5000 ? 'selected' : ''}>5 s</option>
              <option value="10000" ${s.monitorInterval === 10000 ? 'selected' : ''}>10 s</option>
              <option value="30000" ${s.monitorInterval === 30000 ? 'selected' : ''}>30 s</option>
            </select>
          </div>
        </div>

        <div class="card">
          <div class="card-title">${icon('power')} Système</div>
          <div class="card-sub">Intégration Windows.</div>
          <div class="row">
            <div class="info"><h4>Lancer avec Windows</h4><p>opti-Muse en veille dès la connexion</p></div>
            <div id="sw-start"></div>
          </div>
          <div class="row">
            <div class="info"><h4>Privilèges</h4><p>${state.admin ? 'Session administrateur — tout est débloqué' : 'Session standard — optimisations de base'}</p></div>
            ${state.admin ? '<span class="chip ok">administrateur</span>' : `<button class="btn small primary" id="elev">${icon('lock', 13)} Activer</button>`}
          </div>
          <div class="divider"></div>
          <div class="row">
            <div class="info"><h4>Restaurer le DNS d’origine</h4><p>Annule le DNS rapide appliqué</p></div>
            <button class="btn small" id="dns-restore">Restaurer</button>
          </div>
        </div>

        <div class="card">
          <div class="card-title">${icon('export')} Maintenance</div>
          <div class="card-sub">Rapports et informations.</div>
          <div class="row">
            <div class="info"><h4>Exporter un rapport</h4><p>Diagnostic + stats + journal (pour le support)</p></div>
            <button class="btn small primary" id="export">${icon('export', 13)} Exporter</button>
          </div>
          <div class="divider"></div>
          <div class="kv"><span class="k">Version</span><span class="v">opti-Muse ${E(info.version || '…')}</span></div>
          <div class="kv"><span class="k">Plateforme</span><span class="v">${E(info.platform || '—')}${isMock ? ' (démo)' : ''}</span></div>
          <div class="kv"><span class="k">Profil d’installation</span><span class="v">${E(info.userData || '—')}</span></div>
          <div class="kv"><span class="k">Dernier diagnostic</span><span class="v">${state.lastDiag ? state.lastDiag.score + '/100' : '—'}</span></div>
          <div class="divider"></div>
          <div class="tagline">Conçu pour réparer les Wi-Fi merdiques. ☕</div>
        </div>
      </div>
    `;
    wire();
  }

  function wire() {
    root.querySelectorAll('[data-theme]').forEach((b) => {
      b.addEventListener('click', async () => {
        const th = b.dataset.theme;
        applyTheme(th);
        await api.settings.set({ theme: th });
        if (state.settings) state.settings.theme = th;
        draw();
      });
    });

    const mon = root.querySelector('#sw-mon');
    if (mon) {
      mon.appendChild(switchEl(!!(state.settings && state.settings.startMonitor), async (on) => {
        await api.settings.set({ startMonitor: on });
        if (state.settings) state.settings.startMonitor = on;
        if (on) {
          const m = await api.monitor.start(state.settings.monitorInterval);
          state.setMonitor(m);
        } else {
          const m = await api.monitor.stop();
          state.setMonitor(m);
        }
        toast(on ? 'Surveillance au démarrage activée.' : 'Surveillance au démarrage désactivée.', 'ok');
      }));
    }
    const heal = root.querySelector('#sw-heal');
    if (heal) {
      heal.appendChild(switchEl(!!(state.settings && state.settings.autoheal), async (on) => {
        await api.monitor.autoheal(on);
        if (state.settings) state.settings.autoheal = on;
        toast(on ? 'Auto-réparation activée.' : 'Auto-réparation désactivée.', 'ok');
      }));
    }
    const startSw = root.querySelector('#sw-start');
    if (startSw) {
      startSw.appendChild(switchEl(false, async (on) => {
        const r = await api.app.autostart(on);
        toast(r.ok ? (on ? 'Démarrage automatique activé.' : 'Démarrage automatique désactivé.') : r.msg || 'Indisponible.', r.ok ? 'ok' : 'err');
      }));
    }

    const ivSel = root.querySelector('#iv-select');
    if (ivSel) {
      ivSel.addEventListener('change', async () => {
        const v = Number(ivSel.value);
        await api.settings.set({ monitorInterval: v });
        if (state.settings) state.settings.monitorInterval = v;
        if (state.monitor && state.monitor.running) {
          await api.monitor.stop();
          const m = await api.monitor.start(v);
          state.setMonitor(m);
        }
        toast(`Intervalle : ${v / 1000} s`, 'ok');
      });
    }

    const elev = root.querySelector('#elev');
    if (elev) elev.addEventListener('click', () => ctx.elevate());

    const dnsR = root.querySelector('#dns-restore');
    if (dnsR) {
      dnsR.addEventListener('click', async () => {
        const r = await api.dns.restore();
        toast(r.msg || (r.ok ? 'DNS restauré.' : 'Rien à restaurer.'), r.ok ? 'ok' : 'err');
      });
    }

    const exp = root.querySelector('#export');
    if (exp) {
      exp.addEventListener('click', async () => {
        const r = await api.report.export();
        if (r.ok) toast(`Rapport exporté : ${r.path}`, 'ok');
        else toast(r.msg || 'Export annulé.', r.canceled ? 'info' : 'err');
      });
    }
  }

  (async () => {
    try {
      info = await api.app.info();
      const st = await api.settings.get();
      state.settings = st;
    } catch {}
    if (alive) draw();
  })();

  draw();

  return () => {
    alive = false;
  };
}
