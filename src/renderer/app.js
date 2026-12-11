// app.js — point d'entrée : API (réel ou démo), routeur, titre, statut global.
'use strict';

import { createMockApi } from './mock.js';
import { installBridge, installErrorLog } from './bridge.js';
import * as ui from './ui.js';
import { applyTheme } from './theme.js';

installErrorLog();
import * as dashboard from './views/dashboard.js';
import * as diagnostic from './views/diagnostic.js';
import * as boost from './views/boost.js';
import * as speed from './views/speed.js';
import * as wifi from './views/wifi.js';
import * as data from './views/data.js';
import * as settingsView from './views/settings.js';

installBridge();
const real = window.optimuse;
const api = real && real.platform === 'win32' ? real : createMockApi();
const isMock = !!api.isMock;

const ROUTES = {
  dashboard: { view: dashboard, label: 'Accueil', icon: 'dashboard' },
  diagnostic: { view: diagnostic, label: 'Diagnostic', icon: 'diagnostic' },
  boost: { view: boost, label: 'Boost', icon: 'boost' },
  speed: { view: speed, label: 'Vitesse', icon: 'speed' },
  wifi: { view: wifi, label: 'Wi-Fi', icon: 'wifi' },
  data: { view: data, label: 'Données', icon: 'data' },
  settings: { view: settingsView, label: 'Réglages', icon: 'settings' },
};

const state = {
  api,
  isMock,
  status: null,
  admin: false,
  settings: null,
  monitor: null,
  lastDiag: null,
  route: 'dashboard',
  _subs: new Set(),
  sub(fn) {
    this._subs.add(fn);
    return () => this._subs.delete(fn);
  },
  notify(what, value) {
    for (const fn of [...this._subs]) {
      try {
        fn(what, value);
      } catch {}
    }
  },
  setStatus(s) {
    this.status = s;
    this.notify('status', s);
  },
  setAdmin(a) {
    this.admin = a;
    this.notify('admin', a);
  },
  setMonitor(m) {
    this.monitor = m;
    this.notify('monitor', m);
  },
};

function go(route) {
  if (!ROUTES[route]) route = 'dashboard';
  location.hash = '#/' + route;
}

const ctx = {
  api,
  state,
  isMock,
  go,
  toast: ui.toast,
  modal: ui.modal,
  E: ui.E,
  icon: ui.icon,
  ui,
  refresh: () => renderRoute(),
  elevate: async () => {
    const overlay = document.getElementById('elevate-overlay');
    overlay.hidden = false;
    try {
      if (isMock) {
        await api.sys.elevate();
        state.setAdmin(true);
        updateFoot();
        overlay.hidden = true;
        ui.toast('Session administrateur activée (démo).', 'ok');
        renderRoute();
      } else {
        await api.app.relaunchElevated();
        // l'application va redémarrer en admin
      }
    } catch (e) {
      overlay.hidden = true;
      ui.toast('Élévation impossible : ' + (e && e.message), 'err');
    }
  },
};

/* ── Navigation ── */
function buildNav() {
  document.querySelectorAll('.nav-item').forEach((btn) => {
    const key = btn.dataset.route;
    const r = ROUTES[key];
    if (!r) return;
    btn.innerHTML = `${ui.icon(r.icon)}<span>${r.label}</span>${key === 'diagnostic' && state.lastDiag && state.lastDiag.counts.fail ? `<span class="badge">${state.lastDiag.counts.fail}</span>` : ''}`;
    btn.addEventListener('click', () => go(key));
  });
}

let cleanup = null;
function renderRoute() {
  const route = (location.hash || '#/dashboard').replace('#/', '') || 'dashboard';
  const r = ROUTES[route] || ROUTES.dashboard;
  state.route = ROUTES[route] ? route : 'dashboard';
  document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.route === state.route));
  const root = document.getElementById('view');
  if (cleanup) {
    try {
      cleanup();
    } catch {}
    cleanup = null;
  }
  root.scrollTop = 0;
  root.innerHTML = '';
  try {
    cleanup = r.view.render(root, ctx) || null;
  } catch (e) {
    console.error(e);
    root.innerHTML = `<div class="card"><div class="empty"><div class="big">⚠</div>Une erreur est survenue : ${ui.E(e.message)}</div></div>`;
  }
  buildNav();
}

window.addEventListener('hashchange', renderRoute);

/* ── Barre de titre ── */
function wireTitlebar() {
  document.querySelectorAll('[data-win]').forEach((b) => {
    b.addEventListener('click', () => {
      const act = b.dataset.win;
      if (act === 'minimize') api.win.minimize();
      else if (act === 'maximize') api.win.maximize();
      else if (act === 'close') api.win.close();
    });
  });
}

function updateNetPill() {
  const pill = document.getElementById('tb-net');
  const txt = document.getElementById('tb-net-txt');
  if (!pill) return;
  const online = state.status ? state.status.online : null;
  pill.classList.toggle('on', online === true);
  pill.classList.toggle('off', online === false);
  txt.textContent = online === true ? 'EN LIGNE' : online === false ? 'HORS LIGNE' : '…';
}

function updateFoot() {
  const mode = document.getElementById('foot-mode');
  const admin = document.getElementById('foot-admin');
  if (mode) {
    mode.textContent = isMock ? '◐ Mode démo — simulation' : '● Windows — réel';
    mode.classList.toggle('admin-ok', !isMock);
  }
  if (admin) {
    admin.textContent = state.admin ? '⚙ Administrateur' : '⚙ Standard';
    admin.classList.toggle('admin-ok', state.admin);
  }
}

/* ── Boucle de statut ── */
let statusTimer = null;
let lastStatusErr = null;
async function pollStatus() {
  try {
    const s = await api.sys.status();
    state.setStatus(s);
    updateNetPill();
    lastStatusErr = null;
  } catch (e) {
    const m = String((e && e.message) || e);
    if (m !== lastStatusErr) {
      lastStatusErr = m;
      try {
        if (window.bwv2) window.bwv2.call('invoke', 'app:log', [`pollStatus: ${m}`]).catch(() => {});
      } catch {}
    }
  }
}

/* ── Démarrage ── */
async function boot() {
  wireTitlebar();
  buildNav();

  try {
    const st = await api.settings.get();
    state.settings = st;
    applyTheme(st.theme || 'dark');
  } catch {
    applyTheme('dark');
  }

  try {
    state.admin = await api.sys.admin();
  } catch {}
  updateFoot();

  try {
    const info = await api.app.info();
    const ver = document.getElementById('tb-ver');
    if (ver) ver.textContent = 'v' + info.version;
  } catch {}

  // Abonnement aux échantillons de surveillance
  api.monitor.onSample((payload) => {
    if (payload && payload.type === 'sample') state.setMonitor({ ...(state.monitor || {}), lastSample: payload.sample, publicIp: payload.publicIp });
  });

  api.events.onUpdate(() => state.notify('events'));

  // État du moniteur
  try {
    let m = await api.monitor.state();
    if (!m.running && state.settings && state.settings.startMonitor) {
      m = await api.monitor.start(state.settings.monitorInterval);
    }
    state.setMonitor(m);
  } catch {}

  await pollStatus();
  statusTimer = setInterval(pollStatus, 3500);

  if (!location.hash) location.hash = '#/dashboard';
  renderRoute();

  if (isMock) {
    setTimeout(() => ui.toast('Mode démo actif : l’interface est simulée. La version .exe pilote votre réseau Windows.', 'info', 6500), 700);
  }
}

boot();
