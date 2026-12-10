// log.js — journal de démarrage persistant (diagnostic "ça ne marche pas").
'use strict';
const fs = require('node:fs');
const path = require('node:path');

function baseDir() {
  if (process.platform === 'win32') {
    return process.env.APPDATA || path.join(process.env.USERPROFILE || '.', 'AppData', 'Roaming');
  }
  return process.env.HOME || '/tmp';
}

// Windows : %APPDATA%\opti-Muse — ailleurs : ~/.opti-Muse (point cache)
const dir = process.platform === 'win32' ? path.join(baseDir(), 'opti-Muse') : path.join(baseDir(), '.opti-Muse');
const file = path.join(dir, 'startup.log');

function fmt(p) {
  if (typeof p === 'string') return p;
  try {
    return JSON.stringify(p);
  } catch {
    return String(p);
  }
}

function log(...parts) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(file, `[${new Date().toISOString()}] ${parts.map(fmt).join(' ')}\n`);
  } catch {}
}

module.exports = { log, file, dir };
