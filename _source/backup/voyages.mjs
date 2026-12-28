/* Voyages passés (#408) : leur fichier dans une copie, à côté de copie.json.gz (qui ne connaît que trips/).
     copie.voyages.json.gz, une ligne par document : { v: voyage, c: dossier, i: identifiant, d: contenu }
     première ligne : { format, at, projet } ; dernière : { fin: nombre de documents } (absente = fichier coupé).
   Écrit et relu voyage par voyage : toutes les photos ensemble dépasseraient ce qu'un seul texte peut contenir.
   Journal : repères et nombres seulement. Pas de voyage passé : pas de fichier. */
import { createReadStream, createWriteStream, rmSync } from 'node:fs';
import { createGunzip, createGzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { pipeline } from 'node:stream/promises';
import { createRequire } from 'node:module';
import { revivre } from './fire.mjs';
const { ligneVoyage, voyACopier } = createRequire(import.meta.url)('./lib.js');

/* nom du fichier des voyages d'une copie : /tmp/copie.json.gz → /tmp/copie.voyages.json.gz */
export const voisin = f => f.replace(/\.json\.gz$/, '') + '.voyages.json.gz';

export async function copierVoyages(f, file) {
  rmSync(file, { force: true });
  const ids = await f.voyages(), lignes = [];
  if (!ids.length) return { n: 0, lignes };
  let n = 0; const ligne = o => JSON.stringify(o).replace(/[\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16)) + '\n'; // des versions de Node y coupent la ligne
  async function* tout() {
    yield ligne({ format: 1, at: new Date().toISOString(), projet: f.projet });
    for (const v of ids) {
      const voyage = await f.voyage(v); lignes.push(ligneVoyage(v, voyage));
      for (const [c, docs] of Object.entries(voyACopier(voyage))) for (const [i, d] of Object.entries(docs)) { n++; yield ligne({ v, c, i, d }); }
    }
    yield ligne({ fin: n });
  }
  await pipeline(tout, createGzip(), createWriteStream(file)); // un disque plein est une erreur, pas un arrêt brutal
  return { n, voyages: ids.length, lignes };
}

/* Relit le fichier et rend chaque voyage, un à la fois : [identifiant, { dossier: { id: document } }, projet]. */
export async function* lireVoyages(file) {
  let tete = null, fin = null, n = 0, id = null, voyage = null; const rendus = new Set();
  let panne = null; const lu = createGunzip(); lu.on('error', e => { panne = e; });
  createReadStream(file).on('error', e => lu.destroy(e)).pipe(lu);
  try {
    for await (const l of createInterface({ input: lu, crlfDelay: Infinity })) {
      const o = JSON.parse(l, revivre);
      if (!tete) { if (o.format !== 1) throw 0; tete = o; continue; }
      if (fin !== null) throw 0;
      if (typeof o.fin === 'number') { fin = o.fin; continue; }
      if (o.v !== id) { if (rendus.has(o.v)) throw 0; /* un voyage en deux morceaux : le second effacerait le premier */ rendus.add(o.v); if (id !== null) yield [id, voyage, tete.projet]; id = o.v; voyage = {}; }
      (voyage[o.c] = voyage[o.c] || {})[o.i] = o.d; n++;
    }
  } catch (_) { panne = panne || true; } // le message d'origine citerait un extrait de la copie
  if (panne || fin !== n) throw new Error('Voyages passés : fichier illisible ou coupé.');
  if (id !== null) yield [id, voyage, tete.projet];
}
