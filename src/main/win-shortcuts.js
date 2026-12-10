// win-shortcuts.js — raccourcis Windows (.lnk) + démarrage automatique, en PowerShell pur.
'use strict';
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const IS_WIN = process.platform === 'win32';

function ps(cmd) {
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], {
    encoding: 'utf8',
    windowsHide: true,
  });
  if (r.status !== 0) throw new Error((r.stderr || r.stdout || 'powershell failed').trim().slice(0, 300));
  return (r.stdout || '').trim();
}

function q(s) {
  return String(s).replace(/'/g, "''");
}

/** Crée un raccourci .lnk. */
function createLnk({ lnk, target, args = '', icon = '', workdir = '' }) {
  const cmd = [
    `$s = (New-Object -ComObject WScript.Shell).CreateShortcut('${q(lnk)}');`,
    `$s.TargetPath = '${q(target)}';`,
    args ? `$s.Arguments = '${q(args)}';` : '',
    icon ? `$s.IconLocation = '${q(icon)}';` : '',
    workdir ? `$s.WorkingDirectory = '${q(workdir)}';` : '',
    '$s.Save();',
  ].join(' ');
  fs.mkdirSync(path.dirname(lnk), { recursive: true });
  ps(cmd);
}

function removeLnk(lnk) {
  try {
    fs.rmSync(lnk, { force: true });
  } catch {}
}

function startupDir() {
  return path.join(
    process.env.APPDATA || path.join(process.env.USERPROFILE || '.', 'AppData', 'Roaming'),
    'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup'
  );
}

/** Active/désactive le démarrage automatique (raccourci Startup). */
function setAutostart(on, { target, args = '', icon = '' }) {
  const lnk = path.join(startupDir(), 'opti-Muse.lnk');
  if (on) createLnk({ lnk, target, args, icon });
  else removeLnk(lnk);
  return { ok: true, on: !!on };
}

/** Ouvre une URL ou un dossier avec l'app système. */
function openExternal(uri) {
  uri = String(uri);
  if (/^https?:\/\//i.test(uri)) {
    ps(`Start-Process '${q(uri)}'`);
  } else {
    ps(`explorer.exe '${q(uri.replace(/\\/g, '/'))}'`);
  }
  return { ok: true };
}

/** Boîte de dialogue « Enregistrer sous » (WinForms). Retourne le chemin ou null. */
function saveDialog({ title = 'Enregistrer', defaultPath = 'fichier.txt', directory = '' }) {
  if (!IS_WIN) return null;
  const cmd = [
    'Add-Type -AssemblyName System.Windows.Forms;',
    '$d = New-Object System.Windows.Forms.SaveFileDialog;',
    `$d.Title = '${q(title)}';`,
    `$d.FileName = '${q(defaultPath)}';`,
    directory ? `$d.InitialDirectory = '${q(directory)}';` : "$d.InitialDirectory = [Environment]::GetFolderPath('Desktop');",
    "if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { $d.FileName }",
  ].join(' ');
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], {
    encoding: 'utf8',
    windowsHide: true,
  });
  const lines = (r.stdout || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return lines.length ? lines[lines.length - 1] : null;
}

/** Sélecteur de dossier. Retourne le chemin ou null. */
function folderDialog({ title = 'Choisir un dossier', selected = '' }) {
  if (!IS_WIN) return null;
  const cmd = [
    'Add-Type -AssemblyName System.Windows.Forms;',
    '$d = New-Object System.Windows.Forms.FolderBrowserDialog;',
    `$d.Description = '${q(title)}';`,
    selected ? `$d.SelectedPath = '${q(selected)}';` : '',
    "if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { $d.SelectedPath }",
  ].join(' ');
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], {
    encoding: 'utf8',
    windowsHide: true,
  });
  const lines = (r.stdout || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return lines.length ? lines[lines.length - 1] : null;
}

/** Boîte de message simple. */
function messageBox(text, title = 'opti-Muse') {
  if (!IS_WIN) {
    console.log(`[${title}] ${text}`);
    return;
  }
  const cmd = `Add-Type -AssemblyName PresentationCore; [System.Windows.MessageBox]::Show('${q(text)}','${q(title)}','OK','Information') | Out-Null`;
  try {
    spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 15000,
    });
  } catch {}
}

module.exports = { createLnk, removeLnk, setAutostart, openExternal, saveDialog, folderDialog, messageBox, startupDir };
