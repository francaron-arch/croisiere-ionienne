/* Répétition mensuelle de la restauration : compare la copie publiée à ce que redonne une base où elle vient
   d'être restaurée. Lancé par workflows/repetition.yml, sur un faux Firebase seulement.
     node repetition.mjs <copie.json.gz> <relue.json.gz>
   Journal : nombres seulement, jamais une clé, un identifiant ni un contenu. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
const { ecarts, summaryAll } = createRequire(import.meta.url)('./lib.js');

const [a, b] = process.argv.slice(2).map(f => JSON.parse(gunzipSync(readFileSync(f))).trips);
const n = summaryAll(a).total, e = ecarts(a, b);
for (const [c, k] of Object.entries(e)) console.log('  ' + c.padEnd(6) + ' ' + k + ' écart' + (k > 1 ? 's' : ''));
if (!n) { console.error('Répétition ratée : la copie est vide.'); process.exit(1); }
if (Object.keys(e).length) { console.error('Répétition ratée : la restauration ne redonne pas la copie.'); process.exit(1); }
console.log('Répétition réussie : ' + n + ' éléments restaurés à l\'identique.');
