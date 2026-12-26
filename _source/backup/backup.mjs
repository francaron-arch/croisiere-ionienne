/* Sauvegarde : lit toutes les collections du voyage et écrit une copie JSON compressée.
     FIREBASE_SA='{…}' node backup.mjs <fichier.json.gz>
   Tous les voyages sont copiés. Journal : seulement des nombres (aucun contenu, aucun prénom,
   jamais les clés). ACCEPTE_VIDE=true : une base vide n'est pas une erreur. */
import { rmSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { connect, fail } from './fire.mjs';
const { copierVoyages, voisin } = await import('./voyages.mjs');
const { COLLECTIONS, RACINE, summaryAll, tripLines } = createRequire(import.meta.url)('./lib.js');

const out = process.argv[2]; if (!out) { console.error('usage : node backup.mjs <fichier.json.gz>'); process.exit(2); }
const t0 = Date.now();
const trips = {}, racine = {};
let projet = '', f;
try {
  f = connect();
  projet = f.projet;
  for (const k of await f.trips()) { trips[k] = {}; for (const c of COLLECTIONS) trips[k][c] = await f.read(k, c); trips[k].proprietaire = await f.owner(k);
    // contenu du voyage en base (#408) : absent plutôt que vide, sinon restaurer une copie d'avant l'effacerait
    if (!Object.keys(trips[k].voyage).length) delete trips[k].voyage; }
  for (const c of RACINE) { const l = await f.racine(c); if (Object.keys(l).length) racine[c] = l; }
} catch (e) { fail(e); }
const s = summaryAll(trips);
const gz = gzipSync(JSON.stringify({ v: 2, at: new Date().toISOString(), projet, trips, ...(Object.keys(racine).length ? { racine } : {}) }));
writeFileSync(out, gz);
/* voyages passés, dans leur propre fichier. Une panne ici ne doit pas priver de la copie de la croisière : on laisse
   un repère, et rotate.mjs publie la copie puis s'arrête en erreur (mail). */
const alerte = voisin(out) + '.alerte'; rmSync(alerte, { force: true });
let passes = { n: 0, lignes: [] };
try { passes = await copierVoyages(f, voisin(out)); } catch (e) { try { rmSync(voisin(out), { force: true }); } catch (_) {} writeFileSync(alerte, '1'); passes = { n: 0, lignes: ['ATTENTION : les voyages passés n\'ont pas pu être copiés (' + String((e && e.code) ?? 'erreur') + ').'] }; }
const lines = ['Sauvegarde du ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC', 'Voyages : ' + s.trips, ...tripLines(trips), 'Éléments copiés : ' + s.total,
  ...Object.entries(s.counts).map(([c, n]) => '  ' + c.padEnd(6) + ' ' + n), ...Object.entries(racine).map(([c, l]) => '  ' + c.padEnd(6) + ' ' + Object.keys(l).length), ...passes.lignes, 'Taille : ' + (gz.length / 1024).toFixed(1) + ' Ko', 'Durée : ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s'];
console.log(lines.join('\n'));
if (process.env.SUMMARY_FILE) writeFileSync(process.env.SUMMARY_FILE, lines.join('\n') + '\n');
// « base perdue » : la copie d'avant restauration d'une base vide est voulue (entrée « base_vide » de restaurer.yml).
// Une base qui contient quelque chose est copiée comme d'habitude ; la sauvegarde du lundi échoue toujours à vide.
if (s.total === 0 && process.env.ACCEPTE_VIDE !== 'true') { console.error('ATTENTION : aucune donnée lue (mauvais projet Firebase ?)'); process.exit(1); }
process.exit(0);
