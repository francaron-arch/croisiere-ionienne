/* Sauvegarde : lit toutes les collections du voyage et écrit une copie JSON compressée.
     TRIP_KEY=… node backup.mjs <fichier.json.gz>
   Journal : seulement des nombres (aucun contenu, aucun prénom, jamais la clé). */
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { readConfig, connect } from './fire.mjs';
const { COLLECTIONS, summary } = createRequire(import.meta.url)('./lib.js');

const out = process.argv[2]; if (!out) { console.error('usage : node backup.mjs <fichier.json.gz>'); process.exit(2); }
const t0 = Date.now();
const cfg = readConfig(process.env.CONFIG_JS || new URL('../../config.js', import.meta.url).pathname);
const f = await connect(cfg, process.env.TRIP_KEY);
const data = {};
for (const c of COLLECTIONS) data[c] = await f.read(c);
await f.close();
const s = summary(data);
const gz = gzipSync(JSON.stringify({ v: 1, at: new Date().toISOString(), data }));
writeFileSync(out, gz);
const lines = ['Sauvegarde du ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC', 'Éléments copiés : ' + s.total,
  ...Object.entries(s.counts).map(([c, n]) => '  ' + c.padEnd(6) + ' ' + n), 'Taille : ' + (gz.length / 1024).toFixed(1) + ' Ko', 'Durée : ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s'];
console.log(lines.join('\n'));
if (process.env.SUMMARY_FILE) writeFileSync(process.env.SUMMARY_FILE, lines.join('\n') + '\n');
if (s.total === 0) { console.error('ATTENTION : aucune donnée lue (clé du voyage erronée ?)'); process.exit(1); }
process.exit(0);
