/* Répétition mensuelle de la restauration : compare la copie publiée à ce que redonne une base où elle vient
   d'être restaurée. Lancé par workflows/repetition.yml, sur un faux Firebase seulement.
     node repetition.mjs <copie.json.gz> <relue.json.gz>
   Journal : nombres seulement, jamais une clé, un identifiant ni un contenu. */
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const { ecarts, attendu, liensActifs, summaryAll, ouvrir, gapDays, rolesRendus, range, VOY_FICHE, VOY_CONTENU, VOY_RETIRABLE } = createRequire(import.meta.url)('./lib.js');
const { lireVoyages, voisin } = await import('./voyages.mjs');

let copie, relue;
try { [copie, relue] = process.argv.slice(2).map(f => ouvrir(readFileSync(f))); } catch (_) { console.error('Répétition ratée : copie absente ou illisible.'); process.exit(1); }
// une copie parfaite mais ancienne veut dire que la sauvegarde du lundi ne tourne plus : personne d'autre ne le dirait
const age = gapDays([{ at: Date.parse(copie.at) }], Date.now());
if (!(age >= -1 && age <= 9)) { console.error('Répétition ratée : ' + (Number.isFinite(age) ? 'la dernière copie a ' + age + ' jours.' : 'copie sans date.')); process.exit(1); }
const a = copie.trips, b = relue.trips;
// sur une base vide, la restauration remet les liens visiteur coupés (#274)
const n = summaryAll(a).total, e = ecarts(attendu(a), b);
for (const [c, k] of Object.entries(e)) console.log('  ' + c.padEnd(6) + ' ' + k + ' écart' + (k > 1 ? 's' : ''));
if (!n) { console.error('Répétition ratée : la copie est vide.'); process.exit(1); }
if (liensActifs(b)) { console.error('Répétition ratée : la restauration rouvre un lien visiteur.'); process.exit(1); }
if (Object.keys(e).length) { console.error('Répétition ratée : la restauration ne redonne pas la copie.'); process.exit(1); }
const r = rolesRendus(a, b);
if (r.rendus < r.attendus) { console.error('Répétition ratée : le rôle skipper revient sur ' + r.rendus + ' voyage(s) sur ' + r.attendus + '.'); process.exit(1); }
if (JSON.stringify(range(copie.racine || {})) !== JSON.stringify(range(relue.racine || {}))) { console.error('Répétition ratée : la marque d\'historique ou les voyages déclarés ne reviennent pas.'); process.exit(1); }
/* voyages passés (#408) : même contenu, et aucun accès rendu. Empreintes seulement : les photos ne tiennent pas toutes en mémoire. */
const empreintes = async f => { const o = {}, acces = []; if (existsSync(f)) for await (const [id, v] of lireVoyages(f)) for (const [c, docs] of Object.entries(v)) for (const [i, d] of Object.entries(docs)) {
  if (VOY_RETIRABLE.includes(c) && i in (v.retraits || {})) { retires[f] = (retires[f] || 0) + 1; continue; } // retiré : ne doit pas revenir
  if (c !== VOY_FICHE && !VOY_CONTENU.includes(c)) acces.push(1); else o[id + '/' + c + '/' + i] = createHash('sha256').update(JSON.stringify(range(d))).digest('hex'); } return { o, acces: acces.length }; };
const retires = {}, [cf, rf] = process.argv.slice(2).map(voisin);
let va, vb; try { va = await empreintes(cf); vb = await empreintes(rf); } catch (_) { console.error('Répétition ratée : voyages passés illisibles.'); process.exit(1); }
if (retires[rf]) { console.error('Répétition ratée : une photo ou un ajout retiré est revenu.'); process.exit(1); }
if (vb.acces) { console.error('Répétition ratée : la restauration redonne des droits sur un voyage passé.'); process.exit(1); }
const nv = Object.keys(va.o).length, dv = [...new Set([...Object.keys(va.o), ...Object.keys(vb.o)])].filter(k => va.o[k] !== vb.o[k]).length;
if (dv) { console.error('Répétition ratée : ' + dv + ' écart(s) dans les voyages passés.'); process.exit(1); }
console.log('Répétition réussie : ' + n + ' éléments restaurés comme attendu (dossiers copiés seulement, liens visiteur coupés).');
console.log('Rôle skipper : ' + (r.connu ? r.rendus + ' rendu(s) sur ' + r.attendus + '.' : 'non vérifié (copie trop ancienne).'));
console.log(nv ? 'Voyages passés : ' + nv + ' éléments restaurés comme attendu, aucun droit rendu.' : 'Voyages passés : aucun dans cette copie.');
