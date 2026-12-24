/* Restauration : remet le voyage dans l'état d'une copie, pour tout ou pour certaines collections.
     FIREBASE_SA='{…}' node restore.mjs <copie.json.gz> [collections séparées par des virgules | tout]
   Le compte de service doit avoir le droit d'écrire (rôle « Utilisateur Cloud Datastore »).
   Le workflow fait une copie de l'état actuel juste avant. Journal : nombres seulement. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { connect, fail } from './fire.mjs';
const { COLLECTIONS, restorePlan, connus, ouvrir } = createRequire(import.meta.url)('./lib.js');

const [file, which = 'tout'] = process.argv.slice(2);
if (!file) { console.error('usage : node restore.mjs <copie.json.gz> [collections|tout]'); process.exit(2); }
const cols = which === 'tout' ? COLLECTIONS : which.split(',').map(s => s.trim()).filter(Boolean);
const bad = cols.filter(c => !COLLECTIONS.includes(c)); if (bad.length) { console.error('Collections inconnues : ' + bad.join(', ')); process.exit(2); }
let trips; try { trips = ouvrir(readFileSync(file)).trips; } catch (e) { console.error(e.message); process.exit(1); }
const total = Object.fromEntries(cols.map(c => [c, { write: 0, del: 0 }]));
const laisses = new Set(cols);
try {
  const f = connect();
  for (const [k, saved] of Object.entries(trips)) for (const c of connus(saved, cols)) {
    laisses.delete(c);
    const plan = restorePlan(await f.read(k, c), saved[c]);
    await f.apply(k, c, saved[c] || {}, plan);
    total[c].write += plan.write.length; total[c].del += plan.del.length;
  }
} catch (e) { fail(e); }
for (const c of cols) console.log('  ' + c.padEnd(6) + ' ' + total[c].write + ' remis, ' + total[c].del + ' retirés');
if (laisses.size) console.log('Absents de la copie, laissés tels quels : ' + [...laisses].join(', '));
console.log('Restauration terminée.');
process.exit(0);
