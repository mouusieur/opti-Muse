// push.js — pont d'événements main → page (remplace webContents.send d'Electron).
'use strict';

let fn = null;

function setPush(f) {
  fn = f;
}

function send(channel, payload) {
  if (!fn) return;
  try {
    fn(channel, payload);
  } catch {}
}

module.exports = { setPush, send };
