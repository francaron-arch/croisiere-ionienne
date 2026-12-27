/* Retours envoyés depuis l'appli (dossier « retours » de chaque voyage) : copiés dans un fichier
   du dépôt PRIVÉ, d'où retours.py fait des tickets. Lecture seule de la base.
     FIREBASE_SA='{…}' node retours.mjs <fichier.json>
   Le fichier ne contient ni clé de voyage ni prénom. Journal : un nombre. */
import { writeFileSync } from 'node:fs';
import { connect, fail } from './fire.mjs';

const out = process.argv[2]; if (!out) { console.error('usage : node retours.mjs <fichier.json>'); process.exit(2); }
const txt = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const liste = [];
try {
  const f = connect();
  for (const k of await f.trips(true)) for (const [id, d] of Object.entries(await f.read(k, 'retours'))) {
    liste.push({ id, kind: txt(d.kind, 10), t: txt(d.t, 1000), v: txt(d.v, 60), page: txt(d.page, 60), at: Number(d.at) || 0, recette: k.startsWith('rec_'),
      ...(txt(d.log, 4000) ? { log: txt(d.log, 4000) } : {}) });
  }
} catch (e) { fail(e); }
liste.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
writeFileSync(out, JSON.stringify(liste.slice(-500), null, 1) + '\n');
console.log('Retours lus : ' + liste.length);
process.exit(0);
