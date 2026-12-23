/* Restauration : remet le voyage dans l'état d'une copie, pour tout ou pour certaines collections.
     FIREBASE_SA='{…}' node restore.mjs <copie.json.gz> [collections séparées par des virgules | tout]
   Le compte de service doit avoir le droit d'écrire (rôle « Utilisateur Cloud Datastore »).
   Le workflow fait une copie de l'état actuel juste avant. Journal : nombres seulement. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { connect, fail } from './fire.mjs';
const { COLLECTIONS, restorePlan } = createRequire(import.meta.url)('./lib.js');

const [file, which = 'tout'] = process.argv.slice(2);
if (!file) { console.error('usage : node restore.mjs <copie.json.gz> [collections|tout]'); process.exit(2); }
const cols = which === 'tout' ? COLLECTIONS : which.split(',').map(s => s.trim()).filter(Boolean);
const bad = cols.filter(c => !COLLECTIONS.includes(c)); if (bad.length) { console.error('Collections inconnues : ' + bad.join(', ')); process.exit(2); }
const trips = JSON.parse(gunzipSync(readFileSync(file))).trips;
const total = Object.fromEntries(cols.map(c => [c, { write: 0, del: 0 }]));
try {
  const f = connect();
  for (const [k, saved] of Object.entries(trips)) for (const c of cols) {
    const plan = restorePlan(await f.read(k, c), saved[c]);
    await f.apply(k, c, saved[c] || {}, plan);
    total[c].write += plan.write.length; total[c].del += plan.del.length;
  }
} catch (e) { fail(e); }
for (const c of cols) console.log('  ' + c.padEnd(6) + ' ' + total[c].write + ' remis, ' + total[c].del + ' retirés');
console.log('Restauration terminée.');
process.exit(0);
