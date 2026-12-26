/* Un voyage passé inventé, entré par le vrai import de l'appli, puis copié, abîmé, perdu et remis par les vrais
   robots de sauvegarde (#417), sur un faux Firebase avec les règles telles qu'elles sont collées. backup-emu.mjs
   pose des documents simplifiés ; ici ce sont ceux que l'appli écrit : un écart entre les deux se verrait.
   Sommaire : outils · V1 copie complète · V2 abîmé puis remis, la photo retirée ne revient pas · V3 base perdue
              puis remise, personne n'a retrouvé d'accès, la répétition le confirme · V4 un voyage de la recette n'est pas copié.
   Lancer : npx firebase emulators:exec --project demo-ion27 "node _source/tests/sauve-emu.mjs"
   Robots d'une autre version (celle en production) : ROBOTS=<dossier _source/backup de cette version>. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, collection, doc, setDoc, getDoc, getDocs, updateDoc, deleteDoc } from 'firebase/firestore';
import { getAuth, signInAnonymously, connectAuthEmulator, GoogleAuthProvider, linkWithCredential, signInWithCredential } from 'firebase/auth';
import { declarer } from './regles-emu.mjs';
import { accesVoyages } from '../v3/fb/voyages.js';

const INV = createRequire(import.meta.url)('./voyage-invente.js');
const VF = (() => { const b = { TextEncoder, Uint8Array, setTimeout }; vm.createContext(b);
  vm.runInContext(['voyage-format.js', 'voyage-regles.js', 'voyage-memoire.js', 'voyage-moteur.js'].map(f => readFileSync(new URL('../v3/' + f, import.meta.url), 'utf8')).join('\n') +
    ';Object.assign(globalThis,{voyFiltrer,voyImporter,voyLire,voyIdDe});', b); return b; })();
const plain = x => JSON.parse(JSON.stringify(x)), sha = t => createHash('sha256').update(t).digest('hex');
const T = Date.now(), K = 'voyage-sauve-' + T, CODE = 'codeskipper-test', IMG = 'data:image/jpeg;base64,';
const ROBOTS = process.env.ROBOTS || fileURLToPath(new URL('../backup', import.meta.url)), tmp = mkdtempSync(join(tmpdir(), 'sauve-'));
const robot = (nom, args, env = {}) => { try { return execFileSync('node', [join(ROBOTS, nom), ...args], { env: { ...process.env, GCLOUD_PROJECT: 'demo-ion27', ...env }, encoding: 'utf8', stdio: 'pipe' }); } catch (e) { throw new Error(nom + ' : ' + e.stdout + e.stderr); } };
let n = 0;
function appli() {
  const app = initializeApp({ apiKey: 'fake-api-key', projectId: 'demo-ion27' }, 's' + (n++)), db = getFirestore(app), auth = getAuth(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8085); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  return { db, auth }; }
const cred = (sub, email) => GoogleAuthProvider.credential(JSON.stringify({ sub, email, email_verified: true }));
/* l'objet du moteur vient d'un bac à sable : recopié avant l'envoi */
const acces = (x, rec = false) => { const Y = accesVoyages({ db: x.db, auth: x.auth, rec }), copie = f => (...a) => f(...a.map(v => v && typeof v === 'object' ? plain(v) : v)); return { ...Y, creer: copie(Y.creer), majFiche: copie(Y.majFiche), lot: copie(Y.lot) }; };

/* base vide : les voyages laissés par un autre essai du même émulateur entreraient dans la copie */
const vider = async () => assert.ok((await fetch('http://127.0.0.1:8085/emulator/v1/projects/demo-ion27/databases/(default)/documents', { method: 'DELETE' })).ok);
await vider();
/* le skipper d'une croisière déclarée, et une personne à qui il ouvre le voyage */
await declarer(K);
const sk = appli(); await signInAnonymously(sk.auth); const uid = sk.auth.currentUser.uid, b = 'trips/' + K, MEL = 'ami-' + T + '@example.com';
await setDoc(doc(sk.db, b + '/meta/skkey'), { code: CODE }); await setDoc(doc(sk.db, b + '/skdev/' + uid), { code: CODE });
await linkWithCredential(sk.auth.currentUser, cred('g-sauve-' + T, 'sauve-' + T + '@example.com')); await sk.auth.currentUser.getIdToken(true);
await setDoc(doc(sk.db, b + '/meta/owner'), { uid }); await setDoc(doc(sk.db, 'skippers/' + uid), { k: K }); await setDoc(doc(sk.db, b + '/crew/lea'), { name: 'Léa' });
const ami = appli(); await signInWithCredential(ami.auth, cred('g-ami-' + T, MEL));
const VY = acces(sk), AMI = acces(ami);
const importe = async rec => { const f = plain(VF.voyFiltrer(INV.voyage())), images = {};
  for (const id of Object.keys(f.v.photos)) images[id] = async () => INV.jpeg({ l: 320 + Number(id.slice(1)) });
  return VF.voyImporter(acces(sk, rec), { v: f.v, refus: f.refus, images }, { hex: sha(uid + ':iles-inventees'), rec, quand: 1000, empreinte: async o => sha(Buffer.from(o)).slice(0, 32),
    encoder: async o => ({ grande: IMG + 'G'.repeat(4000 + o.length), vignette: IMG + 'V'.repeat(400), l: 320, h: 240 }) }); };
/* tout ce que le propriétaire lit de son voyage : la fiche et chaque dossier */
const etat = async id => { const o = { fiche: (await getDoc(doc(sk.db, 'voyages/' + id))).data() };
  for (const c of ['jours', 'lieux', 'prive', 'photos', 'grandes', 'retraits']) { o[c] = {}; (await getDocs(collection(sk.db, 'voyages/' + id + '/' + c))).forEach(d => { o[c][d.id] = d.data(); }); } return o; };
const refuse = p => assert.rejects(p, e => e.code === 'refus');

/* V1 : la copie contient le voyage tel que l'appli l'a écrit */
const ID = plain(await importe(false)).id, photos = Object.keys((await etat(ID)).photos).sort(), [vue, retiree] = photos;
await updateDoc(doc(sk.db, 'voyages/' + ID + '/photos/' + vue), { ouverte: true }); await VY.designer(ID, MEL);
assert.equal(plain(await VF.voyLire(AMI, ID, false)).photos.length, 1, 'la personne désignée lit le voyage et la photo ouverte');
const avant = join(tmp, 'avant.json.gz'), journal = robot('backup.mjs', [avant]), depart = await etat(ID);
assert.match(journal, /voyage passé [0-9a-f]{8} : 5 jours, 5 lieux, 5 photos/); assert.ok(!journal.includes(ID) && !/Inventées/.test(journal), 'le journal nomme le voyage');
const REPERE = /voyage passé ([0-9a-f]{8})/.exec(journal)[1], fichier = f => f.replace('.json.gz', '.voyages.json.gz');
console.log('V1 copie du voyage importé : OK');

/* V2 : une photo retirée par le skipper, puis des dégâts ; la restauration répare les dégâts et respecte le retrait */
{ await VY.cacher(ID, retiree, true); const [c] = await VY.cachees(ID); await VY.decider(ID, c.id, { par: '', le: 0 }, 'effacer');
  const jour = Object.keys(depart.jours)[0], lieu = Object.keys(depart.lieux)[0];
  await deleteDoc(doc(sk.db, 'voyages/' + ID + '/jours/' + jour)); await deleteDoc(doc(sk.db, 'voyages/' + ID + '/lieux/' + lieu)); await deleteDoc(doc(sk.db, 'voyages/' + ID + '/grandes/' + vue)); await updateDoc(doc(sk.db, 'voyages/' + ID), { titre: 'Abîmé' });
  robot('restore-voyages.mjs', [fichier(avant), REPERE]); const E = await etat(ID);
  assert.ok(!(retiree in E.photos) && !(retiree in E.grandes) && retiree in E.retraits, 'photo retirée revenue');
  for (const c of ['photos', 'grandes']) delete depart[c][retiree];
  assert.deepEqual({ ...E, retraits: {} }, { ...depart, retraits: {} }, 'le voyage remis diffère de la copie');
  assert.equal(plain(await VF.voyLire(AMI, ID, false)).photos.length, 1, 'l\'accès donné tient toujours');
  console.log('V2 abîmé puis remis, photo retirée absente : OK'); }

/* V4 avant V3 : la copie qui sert à la base perdue est prise avec un voyage de la recette dans la base */
const recette = plain(await importe(true)).id; assert.match(recette, /^rec-/);
const perte = join(tmp, 'perte.json.gz'), J = robot('backup.mjs', [perte]); assert.equal((J.match(/voyage passé/g) || []).length, 1, 'un voyage de la recette est copié');
console.log('V4 voyage de la recette ignoré : OK');

/* V3 : tout est perdu puis remis */
{ const plein = await etat(ID);
  await vider(); await refuse(VF.voyLire(VY, ID, false));
  robot('restore.mjs', [perte, 'tout'], { BASE_VIDE: 'true' }); robot('restore-voyages.mjs', [fichier(perte), 'tous']);
  assert.deepEqual(await etat(ID), plein, 'le voyage remis après la perte diffère'); assert.equal(plain(await VF.voyLire(VY, ID, false)).photos.length, 4);
  await refuse(VF.voyLire(AMI, ID, false)); assert.equal((await VY.acces(ID)).length, 0, 'un accès est revenu');
  const relue = join(tmp, 'relue.json.gz'); robot('backup.mjs', [relue]); assert.match(robot('repetition.mjs', [perte, relue]), /Voyages passés : \d+ éléments restaurés comme attendu, aucun droit rendu/);
  await VY.designer(ID, MEL); assert.equal(plain(await VF.voyLire(AMI, ID, false)).photos.length, 1, 'désignée de nouveau, la personne relit');
  console.log('V3 base perdue puis remise, aucun accès revenu, répétition réussie : OK'); }
process.exit(0);
