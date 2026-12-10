// scripts/patch-pe.mjs — assouplit la restriction de pe-library (sections après .rsrc).
// Idempotent : appelé à chaque build. Nécessaire car bun place la section .bun après .rsrc ;
// on n'utilise outputResource qu'avec noGrow=true (pas de recalcul d'adresses virtuelles).
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(root, 'node_modules', 'pe-library', 'dist', 'NtExecutableResource.js');

const src = await readFile(target, 'utf8');
const needle = "throw new Error('After Resource section, sections except for relocation are not supported');";
if (src.includes(needle)) {
  await writeFile(target, src.replace(needle, 'void 0;'), 'utf8');
  console.log('✓ pe-library patché (ordre des sections assoupli)');
} else if (src.includes('void 0;')) {
  console.log('✓ pe-library déjà patché');
} else {
  console.warn('⚠ pe-library : motif de patch introuvable (version différente ?)');
}
