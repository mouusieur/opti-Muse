// settings.js — préférences persistantes (JSON, %APPDATA%/opti-Muse).
'use strict';
const fs = require('node:fs');
const path = require('node:path');

function userDataDir() {
  if (process.platform === 'win32') {
    const base = process.env.APPDATA || path.join(process.env.USERPROFILE || '.', 'AppData', 'Roaming');
    return path.join(base, 'opti-Muse');
  }
  // dev hors Windows : dossier caché (évite la collision avec le dépôt ~/opti-Muse)
  return path.join(process.env.HOME || '/tmp', '.opti-Muse');
}

const FILE = path.join(userDataDir(), 'settings.json');

const DEFAULTS = {
  powerPlan: 'high',
  monitorInterval: 5000,
  autoheal: true,
  autohealThreshold: 2,
  autostart: false,
  closeToTray: false,
  dataSaver: { mode: 'off', backgroundLimitMb: 400, deferLarge: false },
  lastSpeed: null,
  speedHistory: [],
  events: [],
};

let cache = null;

function load() {
  if (cache) return cache;
  try {
    const raw = fs.readFileSync(FILE, 'utf8');
    cache = Object.assign({}, DEFAULTS, JSON.parse(raw));
  } catch {
    cache = Object.assign({}, DEFAULTS);
  }
  return cache;
}

function save() {
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(cache, null, 2), 'utf8');
  } catch (e) {
    console.error('settings save failed:', e.message);
  }
}

function get() {
  return load();
}

function set(patch) {
  const s = load();
  Object.assign(s, patch);
  save();
  return s;
}

function pushEvent(evt) {
  const s = load();
  s.events = s.events || [];
  s.events.push(evt);
  if (s.events.length > 400) s.events = s.events.slice(-400);
  save();
}

module.exports = { get, set, pushEvent, FILE, userDataDir };
