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
const req = createRequire(import.meta.url);
const { repere } = req('./lib.js'), { lundi, usageExistant, semainesCloses } = req('../usage-regles.js');

const out = process.argv[2]; if (!out) { console.error('usage : node usage.mjs <usage.json>'); process.exit(2); }
/* clés des questions de chaque série, lues dans les données de l'appli (mêmes séries que SERIES, ext/securite.js) */
const src = f => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', f), 'utf8');
const series = JSON.parse(vm.runInNewContext(src('securite.js') + '\n' + src('brevet.js') +
  '\n;JSON.stringify(Object.fromEntries([...QUIZ_MOUILLAGE,...QUIZ_GESTES,...BREV_RUBRIQUES,{id:"quiz",quiz:SEC_QUIZ}].map(s=>[s.id,s.quiz.map(q=>s.id+"_"+q.id)])))'));
const DOSSIERS = ['crew', 'ideas', 'envies', 'polls', 'bring', 'docs', 'carnet', 'carnetp', 'quiz']; // rien d'autre n'est lu
let total = { voyages: {} }; const sem = lundi(Date.now());
/* fichier abîmé : on s'arrête sans l'écraser ni en citer un extrait */
if (existsSync(out)) try { total = JSON.parse(readFileSync(out, 'utf8')); } catch (_) { console.error('Totaux illisibles (fichier abîmé).'); process.exit(1); }
let neufs = 0, semaines = 0;
try {
  const f = connect();
  for (const k of await f.trips()) {
    const v = total.voyages[repere(k)] || { existant: {} };
    /* gestes comptés par l'appli : les semaines closes qui manquent (un jeudi manqué est rattrapé) */
    const sems = semainesCloses(await f.read(k, 'usage'), v.semaines, Date.now()), nb = Object.keys(sems).length;
    if (nb) { v.semaines = { ...v.semaines, ...sems }; total.voyages[repere(k)] = v; semaines += nb; }
    if (v.existant[sem]) continue;
    const data = {}; for (const c of DOSSIERS) data[c] = await f.read(k, c);
    const owner = await f.owner(k), u = usageExistant(data, series, owner);
    if (!u.equipiers) continue; // voyage d'essai vide
    /* les réponses ratées ne gardent que leur dernier état : d'une semaine à l'autre, la différence dirait qui a répondu quoi (l'historique git du dépôt privé les garde quand même) */
    for (const ancien of Object.values(v.existant)) delete ancien.rate;
    v.existant[sem] = { ...u, proprietaire: !!owner, releve: new Date().toISOString().slice(0, 10) }; total.voyages[repere(k)] = v; neufs++;
  }
} catch (e) { fail(e); }
writeFileSync(out, JSON.stringify(total, null, 1) + '\n');
console.log('Relevés ajoutés : ' + neufs + ', semaines closes : ' + semaines);
process.exit(0);
