/* Nouveaux inscrits avec Google (#636) : lit les listes d'inscrits et prépare la fiche GitHub qui prévient le skipper.
   Lecture seule de la base ; ne parle pas à GitHub (le passage « Retours » s'en charge, workflows/retours.yml).
     FIREBASE_SA='{…}' node equipiers.mjs <vus.json> <mot.json>
   vus.json : des empreintes seulement, ni clé, ni adresse, ni prénom. mot.json : écrit s'il y a quelque chose à dire,
   avec les prénoms seuls. Journal : un nombre. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { connect, fail } from './fire.mjs';

const { inscritsNeufs, motInscrits } = createRequire(import.meta.url)('./lib.js');
const [etat, mot] = process.argv.slice(2);
if (!etat || !mot) { console.error('usage : node equipiers.mjs <vus.json> <mot.json>'); process.exit(2); }
try {
  const premier = !existsSync(etat), vus = premier ? [] : JSON.parse(readFileSync(etat, 'utf8')).vus;
  const f = connect(), fiches = [];
  for (const k of await f.portes()) {
    const skipper = await f.owner(k);
    for (const m of await f.membres(k)) if (m.uid !== skipper) fiches.push({ k, a: m.a, n: m.n, at: m.at && m.at.toMillis ? m.at.toMillis() : 0 });
  }
  const r = inscritsNeufs(fiches, vus, Date.now()), message = motInscrits(r.neufs, premier, process.env.GITHUB_REPOSITORY_OWNER || 'skipper');
  writeFileSync(etat, JSON.stringify({ vus: r.vus }, null, 1) + '\n');
  if (message) writeFileSync(mot, JSON.stringify(message));
  console.log('Inscrits nouveaux : ' + r.neufs.length);
} catch (e) { fail(e); }
process.exit(0);
