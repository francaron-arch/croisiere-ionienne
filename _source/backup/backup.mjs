/* Sauvegarde : lit toutes les collections du voyage et écrit une copie JSON compressée.
     FIREBASE_SA='{…}' node backup.mjs <fichier.json.gz>
   Tous les voyages sont copiés. Journal : seulement des nombres (aucun contenu, aucun prénom,
   jamais les clés). ACCEPTE_VIDE=true : une base vide n'est pas une erreur. */
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { connect, fail } from './fire.mjs';
const { COLLECTIONS, summaryAll, tripLines } = createRequire(import.meta.url)('./lib.js');

const out = process.argv[2]; if (!out) { console.error('usage : node backup.mjs <fichier.json.gz>'); process.exit(2); }
const t0 = Date.now();
const trips = {};
let projet = '';
try {
  const f = connect();
  projet = f.projet;
  for (const k of await f.trips()) { trips[k] = {}; for (const c of COLLECTIONS) trips[k][c] = await f.read(k, c); trips[k].proprietaire = await f.owner(k); }
} catch (e) { fail(e); }
const s = summaryAll(trips);
const gz = gzipSync(JSON.stringify({ v: 2, at: new Date().toISOString(), projet, trips }));
writeFileSync(out, gz);
const lines = ['Sauvegarde du ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC', 'Voyages : ' + s.trips, ...tripLines(trips), 'Éléments copiés : ' + s.total,
  ...Object.entries(s.counts).map(([c, n]) => '  ' + c.padEnd(6) + ' ' + n), 'Taille : ' + (gz.length / 1024).toFixed(1) + ' Ko', 'Durée : ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s'];
console.log(lines.join('\n'));
if (process.env.SUMMARY_FILE) writeFileSync(process.env.SUMMARY_FILE, lines.join('\n') + '\n');
// « base perdue » : la copie d'avant restauration d'une base vide est voulue (entrée « base_vide » de restaurer.yml).
// Une base qui contient quelque chose est copiée comme d'habitude ; la sauvegarde du lundi échoue toujours à vide.
if (s.total === 0 && process.env.ACCEPTE_VIDE !== 'true') { console.error('ATTENTION : aucune donnée lue (mauvais projet Firebase ?)'); process.exit(1); }
process.exit(0);
