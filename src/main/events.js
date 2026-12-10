// events.js — journal d'événements temps réel (poussé vers la page).
'use strict';
const settings = require('./settings');
const push = require('./push');

const listeners = new Set();

function emit(evt) {
  const stamped = { t: Date.now(), ...evt };
  settings.pushEvent(stamped);
  for (const fn of listeners) {
    try {
      fn(stamped);
    } catch {}
  }
  push.send('evt:event', stamped);
  return stamped;
}

function list() {
  return settings.get().events || [];
}

function clear() {
  settings.set({ events: [] });
  push.send('evt:event', { t: Date.now(), type: 'clear', msg: 'Journal effacé' });
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

module.exports = { emit, list, clear, subscribe };
