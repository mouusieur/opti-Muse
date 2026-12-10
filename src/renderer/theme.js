// theme.js — bascule clair/sombre.
'use strict';

export function applyTheme(theme) {
  document.getElementById('app').dataset.theme = theme === 'light' ? 'light' : 'dark';
}
