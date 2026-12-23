/* Restauration : remet le voyage dans l'état d'une copie, pour tout ou pour certaines collections.
     TRIP_KEY=… SK_CODE=… node restore.mjs <copie.json.gz> [collections séparées par des virgules | tout]
   Le workflow fait une copie de l'état actuel juste avant. Journal : nombres seulement. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { readConfig, connect } from './fire.mjs';
const { COLLECTIONS, SKIPPER_ONLY, restorePlan } = createRequire(import.meta.url)('./lib.js');

const [file, which = 'tout'] = process.argv.slice(2);
if (!file) { console.error('usage : node restore.mjs <copie.json.gz> [collections|tout]'); process.exit(2); }
const cols = which === 'tout' ? COLLECTIONS : which.split(',').map(s => s.trim()).filter(Boolean);
const bad = cols.filter(c => !COLLECTIONS.includes(c)); if (bad.length) { console.error('Collections inconnues : ' + bad.join(', ')); process.exit(2); }
const saved = JSON.parse(gunzipSync(readFileSync(file))).data;
const cfg = readConfig(process.env.CONFIG_JS || new URL('../../config.js', import.meta.url).pathname);
const f = await connect(cfg, process.env.TRIP_KEY);
if (cols.some(c => SKIPPER_ONLY.includes(c))) {
  if (!process.env.SK_CODE) { console.error('SK_CODE nécessaire pour restaurer ' + SKIPPER_ONLY.join(', ')); process.exit(2); }
  await f.claimSkipper(process.env.SK_CODE);
}
for (const c of cols) {
  const plan = restorePlan(await f.read(c), saved[c]);
  await f.apply(c, saved[c] || {}, plan);
  console.log('  ' + c.padEnd(6) + ' ' + plan.write.length + ' remis, ' + plan.del.length + ' retirés');
}
await f.close();
console.log('Restauration terminée.');
process.exit(0);
