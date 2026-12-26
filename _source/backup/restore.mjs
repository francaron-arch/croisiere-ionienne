/* Restauration : remet le voyage dans l'état d'une copie, pour tout ou pour certaines collections.
     FIREBASE_SA='{…}' node restore.mjs <copie.json.gz> [collections séparées par des virgules | tout]
   Le compte de service doit avoir le droit d'écrire (rôle « Utilisateur Cloud Datastore »).
   Le workflow fait une copie de l'état actuel juste avant. Journal : nombres seulement. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { connect, fail, revivre } from './fire.mjs';
const { COLLECTIONS, RACINE, restorePlan, planConf, connus, ouvrir, planRole, journalRole } = createRequire(import.meta.url)('./lib.js');

const [file, which = 'tout'] = process.argv.slice(2);
if (!file) { console.error('usage : node restore.mjs <copie.json.gz> [collections|tout]'); process.exit(2); }
const cols = which === 'tout' ? COLLECTIONS : which.split(',').map(s => s.trim()).filter(Boolean);
const bad = cols.filter(c => !COLLECTIONS.includes(c)); if (bad.length) { console.error('Collections inconnues : ' + bad.join(', ')); process.exit(2); }
let trips, venue, racine; try { ({ trips, projet: venue, racine = {} } = ouvrir(readFileSync(file), revivre)); } catch (e) { console.error(e.message); process.exit(1); }
const total = Object.fromEntries(cols.map(c => [c, { write: 0, del: 0 }]));
const laisses = new Set(cols), lien = { gardes: 0, fermes: 0, vues: 0 }, role = {}, complet = which === 'tout'; const rendus = {};
try {
  const f = connect();
  /* d'abord (#408) : la marque « passé en historique » d'une base perdue, sinon le lien d'équipage rouvrirait le voyage pendant
     la restauration, et les voyages déclarés. Jamais retirés ni remplacés ; une marque de trop s'annule dans l'appli. */
  if (complet) for (const c of RACINE) for (const [id, d] of Object.entries(racine[c] || {})) if (await f.setRacine(c, id, d)) rendus[c] = (rendus[c] || 0) + 1;
  /* le faux Firebase de la répétition porte un autre nom de projet que la vraie base : il compte comme le même,
     sauf si un test demande le contrôle réel (PROJET_STRICT) */
  const memeProjet = venue === f.projet || (f.emulateur && !process.env.PROJET_STRICT);
  /* les rôles de tous les voyages d'abord (#308) : tant qu'il manque, un autre équipier peut le prendre */
  for (const [k, saved] of Object.entries(trips)) {
    let cas = planRole(await f.owner(k), saved.proprietaire, memeProjet);
    if (cas === 'ecrire' && !complet) cas = 'ecrire0';
    else if (cas === 'ecrire' && !(await f.setOwner(k, saved.proprietaire))) { // pris entre-temps, ou fiche sans identifiant
      cas = planRole(await f.owner(k), saved.proprietaire, memeProjet); if (cas === 'ecrire') cas = 'abimee';
    }
    if (complet || ['ecrire0', 'ancienne', 'projet', 'autre'].includes(cas)) role[cas] = (role[cas] || 0) + 1;
  }
  for (const [k, saved] of Object.entries(trips)) for (const c of connus(saved, cols)) {
    laisses.delete(c);
    const actuel = await f.read(k, c), plan = c === 'conf' ? planConf(actuel, saved[c]) : restorePlan(actuel, saved[c]);
    if (c === 'conf' && plan.perdu) {
      // avant d'écrire « coupé » : si la suppression échoue, on peut relancer, la fiche manque encore
      lien.vues += await f.purgeVitrines(k, plan.ancien);
      if (plan.write.includes('pub')) lien.fermes++;
    } else if (c === 'conf') lien.gardes++;
    await f.apply(k, c, plan.docs || saved[c] || {}, plan);
    total[c].write += plan.write.length; total[c].del += plan.del.length;
  }
} catch (e) { fail(e); }
for (const c of cols) console.log('  ' + c.padEnd(6) + ' ' + total[c].write + ' remis, ' + total[c].del + ' retirés');
if (cols.includes('conf')) console.log('Lien visiteur : laissé comme aujourd\'hui (' + lien.gardes + ' voyage(s)), remis coupé (' + lien.fermes + '), vues en ligne supprimées (' + lien.vues + ').');
if (laisses.size) console.log('Absents de la copie, laissés tels quels : ' + [...laisses].join(', '));
if (rendus.histoire) console.log('Passage en historique : marque remise (' + rendus.histoire + ' voyage(s)).');
if (rendus.declares) console.log('Voyages déclarés : ' + rendus.declares + ' remis.');
console.log('Restauration terminée.');
for (const l of journalRole(role, complet)) console.log(l);
process.exit(0);
