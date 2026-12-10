// pecheck.js — validation rapide d'un fichier exécutable Windows (MZ + PE).
'use strict';
const fs = require('node:fs');

function peValid(file) {
  try {
    const st = fs.statSync(file);
    if (st.size < 64) return false;
    const fd = fs.openSync(file, 'r');
    try {
      const head = Buffer.alloc(64);
      fs.readSync(fd, head, 0, 64, 0);
      if (head.slice(0, 2).toString('latin1') !== 'MZ') return false;
      const peOff = head.readUInt32LE(0x3c);
      if (peOff < 0x40 || peOff + 4 > st.size) return false;
      const sig = Buffer.alloc(4);
      fs.readSync(fd, sig, 0, 4, peOff);
      return sig.slice(0, 4).toString('latin1') === 'PE\0\0';
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return false;
  }
}

module.exports = { peValid };
