// webview2check.js — détection du runtime Microsoft WebView2 (conseil, jamais bloquant).
'use strict';
const { spawnSync } = require('node:child_process');
const { log } = require('./log');

const WEBVIEW2_GUID = 'F3017226-FE2A-4295-8BDF-00C3A9A7E4C5'; // Evergreen x64
const HIVES = [
  'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\EdgeUpdate\\Clients\\',
  'HKLM\\SOFTWARE\\Microsoft\\EdgeUpdate\\Clients\\',
  'HKCU\\SOFTWARE\\Microsoft\\EdgeUpdate\\Clients\\',
];

function hasWebView2() {
  if (process.platform !== 'win32') return true;
  for (const h of HIVES) {
    try {
      const r = spawnSync('reg.exe', ['query', h + '{' + WEBVIEW2_GUID + '}', '/v', 'pv'], {
        windowsHide: true,
        timeout: 8000,
      });
      const out = r.stdout || '';
      if (r.status === 0 && /\d+\.\d+\.\d+\./.test(out)) {
        log('webview2 trouvé:', h, out.match(/pv\s+REG_SZ\s+(\S+)/)?.[1] || '');
        return true;
      }
    } catch {}
  }
  log('webview2 ABSENT (aucune clé EdgeUpdate)');
  return false;
}

function openDownload() {
  try {
    const { spawnSync } = require('node:child_process');
    spawnSync('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-Command',
      "Start-Process 'https://go.microsoft.com/fwlink/p/?LinkId=2124703'",
    ], { windowsHide: true, timeout: 10000 });
  } catch {}
}

module.exports = { hasWebView2, openDownload };
