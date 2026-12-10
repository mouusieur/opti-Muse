// ui.js — helpers DOM, icônes SVG, toasts, modales, formatage.
'use strict';

export function E(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

/* ── Icônes (stroke, 24 viewBox) ── */
const P = {
  dashboard: '<path d="M4 13a8 8 0 0 1 16 0" /><path d="M12 13l4.5-4.5" /><path d="M4 13v4h16v-4" />',
  diagnostic: '<path d="M6 4h9l3 3v13H6z" /><path d="M9 10h6M9 14h6M9 18h4" />',
  boost: '<path d="M13 2L5 13.5h5.5L9.5 22 19 10h-6z" />',
  speed: '<path d="M4.5 17.5a8.5 8.5 0 1 1 15 0" /><path d="M12 13.5l4-4.5" /><circle cx="12" cy="13.5" r="1.4" fill="currentColor" stroke="none" />',
  wifi: '<path d="M3.5 9.5a13 13 0 0 1 17 0" /><path d="M6.5 13a8.5 8.5 0 0 1 11 0" /><path d="M9.5 16.4a4.2 4.2 0 0 1 5 0" /><circle cx="12" cy="19.4" r="1.3" fill="currentColor" stroke="none" />',
  data: '<ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6" /><path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" />',
  settings: '<circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" />',
  shield: '<path d="M12 3l7 3v5.5c0 4.4-3 7.7-7 9.5-4-1.8-7-5.1-7-9.5V6z" /><path d="M9 12l2 2 4-4" />',
  router: '<rect x="3.5" y="13.5" width="17" height="6.5" rx="2" /><path d="M7 16.7h.01M10.5 16.7h.01" /><path d="M12 10V6" /><path d="M8.5 7.5a5 5 0 0 1 7 0" />',
  globe: '<circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.6 2.4 3.9 5.3 3.9 8.5s-1.3 6.1-3.9 8.5c-2.6-2.4-3.9-5.3-3.9-8.5S9.4 5.9 12 3.5z" />',
  dns: '<rect x="4" y="4" width="16" height="6" rx="1.6" /><rect x="4" y="14" width="16" height="6" rx="1.6" /><path d="M7.5 7h.01M7.5 17h.01" />',
  bolt: '<path d="M13 2L5 13.5h5.5L9.5 22 19 10h-6z" />',
  chip: '<rect x="7" y="7" width="10" height="10" rx="1.5" /><path d="M10 3.5v3.5M14 3.5v3.5M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5" />',
  package: '<path d="M4 8.5L12 4l8 4.5v7L12 20l-8-4.5z" /><path d="M4 8.5L12 13m0 0l8-4.5M12 13v7" />',
  proxy: '<circle cx="6.5" cy="12" r="3" /><circle cx="17.5" cy="6.5" r="3" /><circle cx="17.5" cy="17.5" r="3" /><path d="M9.2 10.6l5.6-2.7M9.2 13.4l5.6 2.7" />',
  tcp: '<path d="M3.5 12h5l2-5 3 10 2-5h5" />',
  link: '<path d="M9.5 14.5l5-5" /><path d="M7.5 17.5l-1 1a3.5 3.5 0 0 1-5-5l3-3a3.5 3.5 0 0 1 5 0" /><path d="M16.5 6.5l1-1a3.5 3.5 0 0 1 5 5l-3 3a3.5 3.5 0 0 1-5 0" />',
  ip: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="M7 10h2M7 14h5M15.5 14h2" />',
  channels: '<path d="M5 19V10M10 19V5M15 19v-7M20 19V8" stroke-linecap="round" />',
  play: '<path d="M8 5.5v13l11-6.5z" />',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v5h-5" />',
  check: '<path d="M4.5 12.5l5 5 10-11" />',
  x: '<path d="M6 6l12 12M18 6L6 18" />',
  alert: '<path d="M12 4l9 16H3z" /><path d="M12 10v5M12 17.5h.01" />',
  lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />',
  sun: '<circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5 5l1.8 1.8M17.2 17.2L19 19M19 5l-1.8 1.8M6.8 17.2L5 19" />',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" />',
  export: '<path d="M12 3.5v11" /><path d="M8 7l4-4 4 4" /><path d="M4.5 14.5v4a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4" />',
  power: '<path d="M12 3.5v8" /><path d="M7.5 6.5a7.5 7.5 0 1 0 9 0" />',
  clock: '<circle cx="12" cy="12" r="8.5" /><path d="M12 7v5.5l3.5 2" />',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M18.5 16l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" />',
  download: '<path d="M12 4v11" /><path d="M7.5 10.5L12 15l4.5-4.5" /><path d="M4.5 19.5h15" />',
  upload: '<path d="M12 15V4" /><path d="M7.5 8.5L12 4l4.5 4.5" /><path d="M4.5 19.5h15" />',
  monitor: '<rect x="3.5" y="4.5" width="17" height="12" rx="2" /><path d="M8.5 20.5h7M12 16.5v4" /><path d="M6.5 11l2.5-3 2.5 4 2-2.5 2 2.5" />',
  route: '<circle cx="6" cy="6" r="2.5" /><circle cx="18" cy="18" r="2.5" /><path d="M8.5 6H14a3.5 3.5 0 0 1 0 7h-4a3.5 3.5 0 0 0 0 7h5.5" />',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z" />',
  trash: '<path d="M5.5 7h13M9.5 7V5h5v2M7 7l1 13h8l1-13" />',
  info: '<circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.5M12 7.8h.01" />',
};

export function icon(name, size = 17) {
  const d = P[name] || P.info;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
}

/* ── Formatage ── */
export function fmtBytes(n) {
  if (n == null || isNaN(n)) return '—';
  const u = ['o', 'Ko', 'Mo', 'Go', 'To'];
  let i = 0;
  let v = Number(n);
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)} ${u[i]}`;
}

export function fmtRate(bytesPerSec) {
  return `${fmtBytes(bytesPerSec)}/s`;
}

export function fmtMs(ms) {
  if (ms == null) return '—';
  return `${Math.round(ms)} ms`;
}

export function fmtClock(t = Date.now()) {
  try {
    return new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return '';
  }
}

export function fmtAgo(t) {
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 60) return `il y a ${s}s`;
  if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
  return `il y a ${Math.round(s / 86400)} j`;
}

export function signalLevel(pct) {
  if (pct == null) return 'l0';
  if (pct < 30) return 'l0';
  if (pct < 50) return 'l1';
  if (pct < 70) return 'l2';
  if (pct < 85) return 'l3';
  return 'l4';
}

export function signalBars(pct) {
  return `<span class="sig ${signalLevel(pct)}"><i></i><i></i><i></i><i></i></span>`;
}

/* ── Toasts ── */
export function toast(msg, type = 'info', ttl = 4200) {
  const root = document.getElementById('toasts');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${type === 'ok' ? 'ok' : type === 'err' ? 'err' : ''}`;
  const mark = type === 'ok' ? '✓' : type === 'err' ? '✗' : '◆';
  el.innerHTML = `<span class="ti" style="color:var(--${type === 'ok' ? 'acid' : type === 'err' ? 'coral' : 'violet'})">${mark}</span><span>${E(msg)}</span>`;
  root.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity .25s, transform .25s';
    el.style.opacity = '0';
    el.style.transform = 'translateX(30px)';
    setTimeout(() => el.remove(), 260);
  }, ttl);
}

/* ── Modale ── */
export function modal({ title, body, confirmText = 'Confirmer', cancelText = 'Annuler', danger = false }) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true">
        <h3>${E(title)}</h3>
        <p>${body}</p>
        <div class="modal-actions">
          <button class="btn ghost" data-act="cancel">${E(cancelText)}</button>
          <button class="btn ${danger ? 'danger' : 'primary'}" data-act="ok">${E(confirmText)}</button>
        </div>
      </div>`;
    const close = (val) => {
      ov.remove();
      resolve(val);
    };
    ov.addEventListener('click', (e) => {
      if (e.target === ov) close(false);
      const act = e.target.closest('[data-act]');
      if (act) close(act.dataset.act === 'ok');
    });
    root.appendChild(ov);
    ov.querySelector('[data-act="ok"]').focus();
  });
}

/* ── Switch ── */
export function switchEl(checked, onChange, { disabled = false } = {}) {
  const lab = document.createElement('label');
  lab.className = 'switch';
  lab.innerHTML = `<input type="checkbox" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''}><span class="track"><span class="knob"></span></span>`;
  const input = lab.querySelector('input');
  input.addEventListener('change', () => onChange(input.checked));
  return lab;
}

/* ── Anneau de score ── */
export function scoreRing(score, size = 118) {
  const r = size / 2 - 10;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score ?? 0));
  const color = pct >= 85 ? 'var(--acid)' : pct >= 60 ? 'var(--amber)' : 'var(--coral)';
  return `
    <div class="score-ring" style="width:${size}px;height:${size}px">
      <svg width="${size}" height="${size}">
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="10"/>
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="10"
          stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct / 100)}"
          style="transition:stroke-dashoffset .8s cubic-bezier(.2,.8,.3,1)"/>
      </svg>
      <div class="val">${pct}<small>/100</small></div>
    </div>`;
}

export function statusMark(status) {
  if (status === 'ok') return '✓';
  if (status === 'warn') return '!';
  if (status === 'fail') return '✗';
  return '·';
}
