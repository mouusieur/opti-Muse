// charts.js — graphiques canvas maison (sparkline, aires, jauge SVG).
'use strict';

function setup(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(10, rect.width);
  const h = Math.max(10, rect.height);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/** Sparkline de latence : line + aire + ligne de seuil. */
export function sparkline(canvas, data, opts = {}) {
  if (!canvas) return;
  const { ctx, w, h } = setup(canvas);
  const pad = 6;
  const max = opts.max || Math.max(40, ...data.map((d) => (d == null ? 0 : d.v))) * 1.25;
  const min = 0;
  const pts = data
    .map((d, i) => ({
      x: pad + (i * (w - pad * 2)) / Math.max(1, data.length - 1),
      v: d && d.v != null ? d.v : null,
      bad: d && d.bad,
    }))
    .filter(() => true);

  // grille
  ctx.strokeStyle = cssVar('--line', '#2e2e3b');
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i++) {
    const y = pad + ((h - pad * 2) * i) / 3;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(w - pad, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const yOf = (v) => h - pad - ((v - min) / (max - min || 1)) * (h - pad * 2);

  // aire
  let started = false;
  ctx.beginPath();
  for (const p of pts) {
    if (p.v == null) continue;
    if (!started) {
      ctx.moveTo(p.x, yOf(p.v));
      started = true;
    } else ctx.lineTo(p.x, yOf(p.v));
  }
  if (started) {
    const last = [...pts].reverse().find((p) => p.v != null);
    const first = pts.find((p) => p.v != null);
    ctx.lineTo(last.x, h - pad);
    ctx.lineTo(first.x, h - pad);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, 0, h);
    const acid = cssVar('--acid', '#c8f751');
    g.addColorStop(0, hexA(acid, 0.32));
    g.addColorStop(1, hexA(acid, 0.02));
    ctx.fillStyle = g;
    ctx.fill();
  }

  // ligne
  ctx.beginPath();
  started = false;
  for (const p of pts) {
    if (p.v == null) continue;
    if (!started) {
      ctx.moveTo(p.x, yOf(p.v));
      started = true;
    } else ctx.lineTo(p.x, yOf(p.v));
  }
  ctx.strokeStyle = cssVar('--acid', '#c8f751');
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // points mauvais
  for (const p of pts) {
    if (p.v == null || !p.bad) continue;
    ctx.beginPath();
    ctx.arc(p.x, yOf(p.v), 3, 0, Math.PI * 2);
    ctx.fillStyle = cssVar('--coral', '#ff6b57');
    ctx.fill();
  }
}

/** Aires doubles (réception / émission) pour les données. */
export function dualArea(canvas, rxData, txData, opts = {}) {
  if (!canvas) return;
  const { ctx, w, h } = setup(canvas);
  const pad = 6;
  const all = [...rxData, ...txData];
  const max = Math.max(1024 * 64, ...all.map((v) => v || 0)) * 1.2;
  const n = Math.max(rxData.length, txData.length, 2);

  ctx.strokeStyle = cssVar('--line', '#2e2e3b');
  ctx.globalAlpha = 0.35;
  for (let i = 0; i <= 3; i++) {
    const y = pad + ((h - pad * 2) * i) / 3;
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(w - pad, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const draw = (arr, color, alpha) => {
    if (!arr.length) return;
    const xOf = (i) => pad + (i * (w - pad * 2)) / Math.max(1, n - 1);
    const yOf = (v) => h - pad - ((v || 0) / max) * (h - pad * 2);
    ctx.beginPath();
    ctx.moveTo(xOf(0), yOf(arr[0]));
    for (let i = 1; i < arr.length; i++) ctx.lineTo(xOf(i), yOf(arr[i]));
    ctx.lineTo(xOf(arr.length - 1), h - pad);
    ctx.lineTo(xOf(0), h - pad);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, hexA(color, alpha));
    g.addColorStop(1, hexA(color, 0.03));
    ctx.fillStyle = g;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(xOf(0), yOf(arr[0]));
    for (let i = 1; i < arr.length; i++) ctx.lineTo(xOf(i), yOf(arr[i]));
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
  };

  draw(rxData, cssVar('--cyan', '#57e1e8'), 0.3);
  draw(txData, cssVar('--violet', '#9b8cff'), 0.3);
}

/** Jauge SVG (0→max) avec valeur animée. */
export function gauge(svg, value, max, opts = {}) {
  if (!svg) return;
  const r = 92;
  const c = Math.PI * r; // demi-cercle
  const pct = Math.max(0, Math.min(1, (value || 0) / (max || 1)));
  const arc = svg.querySelector('.g-arc');
  const arcBg = svg.querySelector('.g-bg');
  if (arcBg) arcBg.setAttribute('stroke-dasharray', `${c} ${c * 2}`);
  if (arc) {
    arc.setAttribute('stroke-dasharray', `${c * pct} ${c * 2}`);
    arc.setAttribute('stroke', opts.color || cssVar('--acid', '#c8f751'));
  }
}

function hexA(color, a) {
  // accepte #rgb / #rrggbb / var déjà résolu
  if (color.startsWith('#')) {
    let hex = color.slice(1);
    if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
    const n = parseInt(hex, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  return color;
}

/** Mini barres (historique vitesses). */
export function bars(canvas, values, opts = {}) {
  if (!canvas) return;
  const { ctx, w, h } = setup(canvas);
  const pad = 6;
  const max = Math.max(1, ...values) * 1.15;
  const bw = Math.max(4, ((w - pad * 2) / Math.max(1, values.length)) * 0.62);
  values.forEach((v, i) => {
    const x = pad + ((i + 0.5) * (w - pad * 2)) / Math.max(1, values.length) - bw / 2;
    const bh = Math.max(3, ((v || 0) / max) * (h - pad * 2));
    const color = i === 0 ? cssVar('--acid', '#c8f751') : cssVar('--violet', '#9b8cff');
    ctx.fillStyle = color;
    ctx.strokeStyle = cssVar('--line', '#2e2e3b');
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, h - pad - bh, bw, bh, 4);
    ctx.fill();
    ctx.stroke();
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
