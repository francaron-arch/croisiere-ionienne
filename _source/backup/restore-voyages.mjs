/* Restauration des voyages passés (#408), un seul ou tous. À part de restore.mjs : remettre la croisière ne touche
   jamais aux anciens voyages, et l'inverse.
     FIREBASE_SA='{…}' node restore-voyages.mjs <copie.voyages.json.gz> <repère | tous>
   Le repère (8 caractères) est dans le résumé de la copie, à côté du nombre de jours et de photos.
   Un accès n'est jamais remis, une photo retirée ne revient pas (planVoyage, lib.js). Journal : nombres seulement. */
import { createRequire } from 'node:module';
import { connect, fail } from './fire.mjs';
import { lireVoyages } from './voyages.mjs';
const { planVoyage, repereVoyage } = createRequire(import.meta.url)('./lib.js');

const [file, quoi] = process.argv.slice(2);
if (!file || !/^(tous|[0-9a-f]{8})$/.test(quoi || '')) { console.error('usage : node restore-voyages.mjs <copie.voyages.json.gz> <repère | tous>'); process.exit(2); }
try {
  const f = connect(); let trouves = 0;
  // relire tout le fichier avant la première écriture : une copie coupée ne doit rien changer
  for await (const [id, , projet] of lireVoyages(file)) {
    if (projet !== f.projet && !(f.emulateur && !process.env.PROJET_STRICT)) throw new Error('cette copie vient d\'un autre projet Firebase, le propriétaire n\'y existerait pas');
    if (quoi === 'tous' || repereVoyage(id) === quoi) trouves++;
  }
  if (!trouves) throw new Error('aucun voyage de la copie ne porte ce repère');
  for await (const [id, copie] of lireVoyages(file)) {
    if (quoi !== 'tous' && repereVoyage(id) !== quoi) continue;
    const actuel = await f.voyage(id), p = planVoyage(actuel, copie), ouverts = Object.keys(actuel.acces || {}).length; let remis = 0, retires = 0;
    for (const [c, x] of Object.entries(p.dossiers)) { await f.applyVoyage(id, c, x.docs, x); remis += x.write.length; retires += x.del.length; }
    console.log('Voyage passé ' + repereVoyage(id) + ' : ' + remis + ' remis, ' + retires + ' retirés'
      + (p.retenus ? ', ' + p.retenus + ' photo(s) ou ajout(s) déjà retirés, laissés ainsi' : '')
      + (p.fermes ? ', ' + p.fermes + ' accès non remis' + (p.connu || ouverts ? ' (ceux d\'aujourd\'hui restent : ' + ouverts + ')' : ' : personne ne le voit tant que le skipper ne désigne pas') : ''));
  }
} catch (e) { fail(e); }
console.log('Restauration des voyages passés terminée.');
process.exit(0);
