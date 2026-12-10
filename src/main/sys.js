// sys.js — exécution de commandes système (Windows) + utilitaires.
'use strict';
const { execFile } = require('node:child_process');

const IS_WIN = process.platform === 'win32';

/** Exécute une ligne de commande via cmd.exe (built-ins : ipconfig, netsh, ping…). */
function runCmd(line, { timeout = 20000 } = {}) {
  return new Promise((resolve) => {
    execFile(
      'cmd.exe',
      ['/d', '/s', '/c', line],
      { timeout, windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout, stderr) => {
        resolve({
          code: err && typeof err.code === 'number' ? err.code : err ? 1 : 0,
          stdout: String(stdout || ''),
          stderr: String(stderr || ''),
          error: err && !err.killed ? String(err.message || err) : null,
          killed: !!(err && err.killed),
        });
      }
    );
  });
}

/** Exécute un script PowerShell et renvoie { code, stdout, stderr }. */
function runPS(script, { timeout = 25000 } = {}) {
  const preamble =
    '$ErrorActionPreference="SilentlyContinue"; ' +
    '[Console]::OutputEncoding=[System.Text.Encoding]::UTF8; ';
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', preamble + script],
      { timeout, windowsHide: true, maxBuffer: 8 * 1024 * 1024 },
      (err, stdout, stderr) => {
        resolve({
          code: err && typeof err.code === 'number' ? err.code : err ? 1 : 0,
          stdout: String(stdout || ''),
          stderr: String(stderr || ''),
          error: err && !err.killed ? String(err.message || err) : null,
          killed: !!(err && err.killed),
        });
      }
    );
  });
}

/** Échappe une valeur pour l'insérer entre guillemets dans une ligne cmd/PS. */
function q(value) {
  return String(value == null ? '' : value).replace(/["^&|<>%/!]/g, '').trim();
}

/** Échappe pour un literal PowerShell entre guilmettes. */
function pq(value) {
  return String(value == null ? '' : value).replace(/["`$]/g, '');
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function isAdmin() {
  if (!IS_WIN) return false;
  const r = await runPS(
    '[Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)'
  );
  return /^True/i.test(r.stdout.trim());
}

/** Relance l'application avec les droits administrateur (UAC). */
async function elevate(exePath, args = []) {
  const argStr = args.map((a) => `"${pq(a)}"`).join(' ');
  const script = argStr
    ? `Start-Process -FilePath '${pq(exePath)}' -ArgumentList '${pq(argStr)}' -Verb RunAs`
    : `Start-Process -FilePath '${pq(exePath)}' -Verb RunAs`;
  const r = await runPS(script, { timeout: 30000 });
  return { ok: r.code === 0 && !/échec|denied|access/i.test(r.stdout + r.stderr), raw: r.stdout + r.stderr };
}

module.exports = { IS_WIN, runCmd, runPS, q, pq, sleep, isAdmin, elevate };
