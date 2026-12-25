/* Mesure d'usage (#179) : des totaux par semaine, dans un fichier du dépôt PRIVÉ, que lit l'agent analytics.
     FIREBASE_SA='{…}' node usage.mjs <usage.json>
   Lecture seule de la base. Le fichier ne contient ni clé, ni prénom, ni titre : des nombres, rangés sous un repère
   court par voyage (jamais d'addition entre voyages). Une semaine déjà relevée ne change plus : deux relevés de la
   même semaine montreraient, par différence, un geste presque daté. Journal : des nombres. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { connect, fail } from './fire.mjs';
const { COLLECTIONS, lundi, repere, usageExistant } = createRequire(import.meta.url)('./lib.js');

const out = process.argv[2]; if (!out) { console.error('usage : node usage.mjs <usage.json>'); process.exit(2); }
/* nombre de questions de chaque série, lu dans les données de l'appli (mêmes séries que SERIES, ext/securite.js) */
const src = f => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', f), 'utf8');
const series = JSON.parse(vm.runInNewContext(src('securite.js') + '\n' + src('brevet.js') +
  '\n;JSON.stringify(Object.fromEntries([...QUIZ_MOUILLAGE,...QUIZ_GESTES,...BREV_RUBRIQUES,{id:"quiz",quiz:SEC_QUIZ}].map(s=>[s.id,s.quiz.length])))'));
const total = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : { voyages: {} }, sem = lundi(Date.now());
let neufs = 0;
try {
  const f = connect();
  for (const k of await f.trips()) {
    const data = {}; for (const c of COLLECTIONS) data[c] = await f.read(k, c);
    const v = total.voyages[repere(k)] || { existant: {} };
    if (v.existant[sem]) continue;
    const owner = await f.owner(k), u = usageExistant(data, series, owner);
    if (!u.equipiers) continue; // voyage d'essai vide
    v.existant[sem] = { ...u, proprietaire: !!owner }; total.voyages[repere(k)] = v; neufs++;
  }
} catch (e) { fail(e); }
writeFileSync(out, JSON.stringify(total, null, 1) + '\n');
console.log('Relevés ajoutés : ' + neufs);
process.exit(0);
