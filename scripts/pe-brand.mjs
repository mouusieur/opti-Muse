// scripts/pe-brand.mjs — applique icône + métadonnées à un .exe (pur JS, cross-platform).
// Stratégie : modifier uniquement le contenu de .rsrc SANS changer sa taille virtuelle
// alignée, pour que la table des sections et toutes les autres sections restent
// identiques octet à octet (les sections suivent .rsrc dans un exécutable bun).
// Usage : node scripts/pe-brand.mjs <exe> [ico] [version]
import * as PELibrary from 'pe-library';
import * as ResEdit from 'resedit';
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const exePath = process.argv[2];
const icoPath = process.argv[3] || 'assets/icon.ico';
const version = process.argv[4] || '1.0.0';
if (!exePath) {
  console.error('usage: pe-brand <exe> [ico] [version]');
  process.exit(1);
}

const [maj, min, pat] = version.split('.').map((n) => parseInt(n, 10) || 0);
const data = fs.readFileSync(exePath);
const alignUp = (x, a) => Math.ceil(x / a) * a;

function readSection(buf, name) {
  const peOff = buf.readUInt32LE(0x3c);
  const nSec = buf.readUInt16LE(peOff + 6);
  const optSize = buf.readUInt16LE(peOff + 20);
  const secOff = peOff + 24 + optSize;
  for (let i = 0; i < nSec; i++) {
    const o = secOff + i * 40;
    const n = buf.slice(o, o + 8).toString().replace(/\0/g, '');
    if (n === name) {
      return {
        vsize: buf.readUInt32LE(o + 8),
        va: buf.readUInt32LE(o + 12),
        rawSize: buf.readUInt32LE(o + 16),
        rawPtr: buf.readUInt32LE(o + 20),
      };
    }
  }
  return null;
}

function sectionTable(buf) {
  const peOff = buf.readUInt32LE(0x3c);
  const nSec = buf.readUInt16LE(peOff + 6);
  const optSize = buf.readUInt16LE(peOff + 20);
  const secOff = peOff + 24 + optSize;
  const out = [];
  for (let i = 0; i < nSec; i++) {
    const o = secOff + i * 40;
    out.push(buf.slice(o, o + 40).toString('hex'));
  }
  return out;
}

const origRsrc = readSection(data, '.rsrc');
if (!origRsrc) {
  console.error('✗ section .rsrc introuvable');
  process.exit(1);
}
const FILE_ALIGN = 0x200;
const SECT_ALIGN = 0x1000;
const targetVSize = alignUp(origRsrc.vsize, SECT_ALIGN);

const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(icoPath));
const iconItems = iconFile.icons.map((item) => item.data);

function attempt(padLen) {
  const exe = PELibrary.NtExecutable.from(data);
  const res = PELibrary.NtExecutableResource.from(exe);

  // — icône —
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  const gid = groups.length ? groups[0].id : 101;
  const lang = groups.length ? groups[0].lang : 1033;
  for (const g of groups) {
    if (g.id !== gid || g.lang !== lang) {
      ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, iconItems);
    }
  }
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gid, lang, iconItems);

  // — version —
  let vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
  if (!vi) vi = ResEdit.Resource.VersionInfo.createEmpty();
  vi.setFileVersion(maj, min, pat, 0, 1033);
  vi.setProductVersion(maj, min, pat, 0, 1033);
  vi.setStringValues(
    { lang: 1033, codepage: 1200 },
    {
      FileDescription: 'opti-Muse — Optimiseur réseau',
      ProductName: 'opti-Muse',
      CompanyName: 'opti-Muse',
      LegalCopyright: '© 2026 opti-Muse',
      OriginalFilename: 'opti-Muse.exe',
      FileVersion: `${maj}.${min}.${pat}.0`,
      ProductVersion: version,
    },
    true
  );
  vi.outputToResourceEntries(res.entries);

  // — calage de taille (RT_RCDATA de remplissage) —
  if (padLen > 0) {
    res.replaceResourceEntry({
      type: 10,
      id: 9001,
      lang,
      codepage: 0,
      bin: new ArrayBuffer(padLen),
    });
  }

  res.outputResource(exe, true); // noGrow : reste dans le .rsrc existant
  const out = Buffer.from(exe.generate());
  const cur = readSection(out, '.rsrc');
  return { out, vsize: cur ? cur.vsize : 0 };
}

// Itération : on vise EXACTEMENT la taille virtuelle d'origine (.rsrc vsize identique
// → table des sections strictement identique → zéro déplacement de VA).
// vsize(pad) est linéaire : chaque passe corrige l'écart restant.
let pad = 0;
let result = attempt(0);
if (result.vsize !== origRsrc.vsize) {
  for (let i = 0; i < 8; i++) {
    const gap = origRsrc.vsize - result.vsize;
    if (gap === 0) break;
    pad = Math.max(0, pad + gap);
    try {
      result = attempt(pad);
    } catch (e) {
      if (/larger than original/i.test(String(e.message))) {
        pad = Math.max(0, pad - Math.max(0x1000, Math.ceil(gap / 2)));
        result = attempt(pad);
      } else {
        throw e;
      }
    }
  }
}

const out = result.out;
const aligned = alignUp(result.vsize, SECT_ALIGN);
if (aligned !== targetVSize) {
  console.error(`✗ impossible de caler .rsrc (vsize=${result.vsize.toString(16)}, cible≤${targetVSize.toString(16)})`);
  process.exit(1);
}

// ── Vérifications fortes ──
const tableBefore = sectionTable(data);
const tableAfter = sectionTable(out);
if (JSON.stringify(tableBefore) !== JSON.stringify(tableAfter)) {
  console.error('✗ table des sections modifiée');
  process.exit(1);
}
// toutes les sections hors .rsrc doivent être identiques octet à octet
const nSec = data.readUInt16LE(data.readUInt32LE(0x3c) + 6);
const optSize = data.readUInt16LE(data.readUInt32LE(0x3c) + 20);
const secOff = data.readUInt32LE(0x3c) + 24 + optSize;
for (let i = 0; i < nSec; i++) {
  const o = secOff + i * 40;
  const name = data.slice(o, o + 8).toString().replace(/\0/g, '');
  if (name === '.rsrc') continue;
  const rawSize = data.readUInt32LE(o + 16);
  const rawPtr = data.readUInt32LE(o + 20);
  const h1 = createHash('sha256').update(data.slice(rawPtr, rawPtr + rawSize)).digest('hex');
  const h2 = createHash('sha256').update(out.slice(rawPtr, rawPtr + rawSize)).digest('hex');
  if (h1 !== h2) {
    console.error(`✗ section ${name} altérée`);
    process.exit(1);
  }
}
const check = PELibrary.NtExecutable.from(out);
const checkRes = PELibrary.NtExecutableResource.from(check);
const g2 = ResEdit.Resource.IconGroupEntry.fromEntries(checkRes.entries);
const v2 = ResEdit.Resource.VersionInfo.fromEntries(checkRes.entries);
if (!g2.length || !v2.length) {
  console.error(`✗ ressources manquantes (icônes=${g2.length}, version=${v2.length})`);
  process.exit(1);
}
fs.writeFileSync(exePath, out);
console.log(
  `✓ ${exePath} brandé — ${out.length} octets | .rsrc vsize ${origRsrc.vsize}→${result.vsize} (aligné identique) | icônes: ${g2.length} | version: ${v2.length} | layout & autres sections intacts`
);
