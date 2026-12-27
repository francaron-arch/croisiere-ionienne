/* Passer une croisière en historique (3.0, ticket 407) sur un faux Firebase (émulateur), avec les règles firestore.rules en
   service : c'est S.histoire lui-même (_source/v3/fb/entree.js) qui écrit. Comptes et croisière inventés.
   Sommaire : H1 refus · H2 passage complet, vitrine coupée, croisière intacte · H3 qui lit et écrit ensuite · H4 coupure après
              chaque étape, puis reprise · H5 deux fenêtres · H6 annuler rend tout, vitrine non rouverte · H7 la vraie croisière
              ne bouge pas depuis la recette · H8 la base restaurée se rouvre et se referme ·
              H9 (#462) base perdue : les vrais outils de sauvegarde remettent croisière, voyage passé et marque, équipage dehors.
              H10 (relecture 3.0.0) photo effacée de la copie ôtée du carnet ; marque d’un autre voyage.
   Joué deux fois : vraie appli, puis recette (données sous rec_).
   Lancer : npx firebase emulators:exec --project demo-ion27 "node _source/tests/histoire-emu.mjs" */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync, spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, getDocs, deleteDoc, collection, serverTimestamp } from 'firebase/firestore';
import { getAuth, signInAnonymously, connectAuthEmulator, GoogleAuthProvider, linkWithCredential } from 'firebase/auth';
import { declarer } from './regles-emu.mjs';

if (!process.argv[2]) { for (const m of ['appli', 'recette']) { const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), m], { stdio: 'inherit' }); if (r.status) process.exit(1); } process.exit(0); }
const NOM = process.argv[2] === 'recette' ? 'recette' : undefined, REC = NOM ? 'rec_' : '', T = Date.now().toString(36);
const K = 'croisiere-' + T, CODE = 'codeskipper-test', sha = x => createHash('sha256').update(x).digest('hex'), VK = 'vitrine-' + REC + T;
await declarer(K);
const EMU = { host: '127.0.0.1', fs: 8085, auth: 9099 }, CFG = { apiKey: 'fake-api-key', projectId: 'demo-ion27' };
const gcred = sub => GoogleAuthProvider.credential(JSON.stringify({ sub, email: sub + '@example.com', email_verified: true }));
let n = 0;
async function autre(google) { const app = initializeApp(CFG, 'x' + (n++)), db = getFirestore(app), auth = getAuth(app); connectFirestoreEmulator(db, EMU.host, EMU.fs); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  await signInAnonymously(auth); if (google) { await linkWithCredential(auth.currentUser, gcred(google)); await auth.currentUser.getIdToken(true); } return { db, uid: auth.currentUser.uid }; }
const refuse = (p, quoi) => assert.rejects(p, e => e.code === 'permission-denied', quoi);
const code = (p, c, quoi) => assert.rejects(p, e => e.code === c, quoi);
/* toute une croisière, lue sans passer par les règles : {chemin: champs}. sauf : chemins que le passage a le droit de changer */
const REST = 'http://127.0.0.1:8085/v1/projects/demo-ion27/databases/(default)/documents', ADM = { authorization: 'Bearer owner', 'content-type': 'application/json' };
async function tout(k, sauf = []) { const r = await (await fetch(REST + '/trips/' + k + ':listCollectionIds', { method: 'POST', headers: ADM, body: '{}' })).json(), d = {};
  for (const c of r.collectionIds || []) { const l = await (await fetch(REST + '/trips/' + k + '/' + c + '?pageSize=300', { headers: ADM })).json(); for (const x of l.documents || []) { const p = c + '/' + x.name.split('/').pop(); if (!sauf.includes(p)) d[p] = x.fields || {}; } }
  return JSON.stringify(Object.fromEntries(Object.entries(d).sort())); }

/* une croisière garnie, un équipier, un curieux ; le skipper est l'appli elle-même */
const { makeFire } = await import('../v3/fb/entree.js');
const S = await makeFire(CFG, REC + K, EMU, NOM), H = S.histoire, db = getFirestore(NOM ? getApp(NOM) : getApp()), at = p => doc(db, p), auth = getAuth(NOM ? getApp(NOM) : getApp());
const B = 'trips/' + REC + K, M = 'histoire/' + sha(REC + K), PUB = ['conf/pub'];
const eq = await autre(), pirate = await autre('pirate-' + T + REC), E = p => doc(eq.db, B + p);
await setDoc(E('/crew/' + eq.uid), { name: 'Équipier' });
for (const [p, v] of [['/carnetp/a1', { day: 'dim', text: 'Un mot', by: eq.uid }], ['/polls/p1', { q: 'Vote', votes: { [eq.uid]: 0 } }], ['/bring/b1', { t: 'Palmes', at: 1 }]]) await setDoc(E(p), v);

/* H1 */
const vide = async quoi => assert.ok(!(await fetch(REST + '/' + M, { headers: ADM })).ok, quoi + ' : marque posée');
await code(H.poser(), 'google', 'sans Google'); await linkWithCredential(auth.currentUser, gcred('sk-' + T + REC)); await auth.currentUser.getIdToken(true);
await code(H.poser(), 'pas-chef', 'Google, mais pas propriétaire'); await setDoc(at(B + '/meta/skkey'), { code: CODE }); await setDoc(at(B + '/skdev/' + S.uid), { code: CODE }); await code(H.poser(), 'pas-chef', 'code skipper seul');
if (NOM) { await setDoc(at(B + '/meta/owner'), { uid: S.uid }); await code(H.poser(), 'pas-chef', 'propriétaire de la seule recette'); }
for (const b of new Set(['trips/' + K, 'trips/rec_' + K])) { await setDoc(at(b + '/meta/skkey'), { code: CODE }).catch(() => {}); await setDoc(at(b + '/skdev/' + S.uid), { code: CODE }).catch(() => {}); await setDoc(at(b + '/meta/owner'), { uid: S.uid }).catch(() => {}); } /* déjà posés plus haut : refusés, sans gravité */
for (const [qui, x] of [['équipier', eq], ['Google inconnu', pirate]]) await refuse(setDoc(doc(x.db, M), { p: x.uid, at: serverTimestamp() }), qui + ' pose la marque');
await vide('H1'); assert.equal(await H.etat(), null);
Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true }); await code(H.poser(), 'unavailable', 'hors ligne'); Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true }); await vide('hors ligne');
console.log('ok H1 refus' + (NOM ? ' (recette)' : ''));

/* H2 : la vitrine est publiée, et la fiche skippers nomme un autre voyage */
await setDoc(at(B + '/carnet/c1'), { day: 'dim', text: 'Publié', by: S.uid, at: 1 }); await setDoc(at(B + '/days/dim'), { t: 'Dimanche' });
const vitrine = async () => { await setDoc(at('skippers/' + S.uid), { k: REC + K }); await setDoc(at('pub/' + VK), { kh: sha(REC + K), at: 1 }); await setDoc(at(B + '/conf/pub'), { vk: VK, at: 1 }); };
await vitrine(); assert.ok((await getDoc(doc(pirate.db, 'pub/' + VK))).exists());
if (!NOM) await setDoc(at('skippers/' + S.uid), { k: 'rec_' + K });
const avant = await tout(REC + K, PUB), vraie = NOM && await tout(K);
const vus = []; const fin = H.suivre(m => vus.push(m), e => vus.push(e));
const L = await H.lire(['carnet', 'carnetp', 'days']); assert.deepEqual([L.carnet[0].id, L.carnetp.length, L.days[0].t], ['c1', 1, 'Dimanche'], 'lecture sur le serveur');
assert.equal(await H.poser(), true); assert.deepEqual(await H.etat(), { p: S.uid }); assert.equal(await H.poser(), true, 'deuxième toucher');
assert.equal(await tout(REC + K, PUB), avant, 'la croisière a changé'); const conf = (await getDoc(at(B + '/conf/pub'))).data(); assert.equal(conf.off, true); assert.equal(conf.vk, null);
assert.ok(!(await fetch(REST + '/pub/' + VK, { headers: ADM })).ok, 'vitrine restée');
await new Promise(r => setTimeout(r, 400)); assert.deepEqual(vus, [null, { p: S.uid }], 'suivi en direct'); fin();
console.log('ok H2 passage : croisière intacte, vitrine coupée');

/* H3 */
const nouveau = await autre();
for (const [qui, x] of [['équipier', eq], ['nouveau téléphone', nouveau], ['Google inconnu', pirate]]) {
  for (const c of ['carnet', 'carnetp', 'crew', 'polls', 'days', 'prog', 'voyage']) await refuse(getDocs(collection(x.db, B + '/' + c)), qui + ' lit ' + c);
  for (const p of ['/ideas/i9', '/polls/p1', '/bring/b1', '/carnetp/z', '/crew/' + x.uid]) await refuse(setDoc(doc(x.db, B + p), { t: 'x', name: 'x', by: x.uid }), qui + ' écrit ' + p);
  await refuse(deleteDoc(doc(x.db, M)), qui + ' annule'); }
await refuse(setDoc(doc(nouveau.db, B + '/skdev/' + nouveau.uid), { code: CODE }), 'le code skipper rouvre une porte');
assert.deepEqual((await getDoc(doc(eq.db, M))).data().p, S.uid, 'l\'équipier doit pouvoir lire la marque'); assert.ok((await getDocs(collection(db, B + '/carnet'))).size, 'le propriétaire relit');
await refuse(setDoc(at('pub/' + VK), { kh: sha(REC + K), at: 2 }), 'vitrine rouverte sur une croisière rangée');
console.log('ok H3 équipage fermé, propriétaire ouvert');

/* H10 (relecture 3.0.0) : croisière rangée, le propriétaire ôte du carnet une photo déjà effacée de la copie, et rien d'autre ; la marque
   d'un autre voyage du téléphone se lit avec sa clé */
await setDoc(at(B + '/carnet/c10'), { day: 'dim', text: 'À ôter', by: 'x', at: 1 }); await setDoc(at(B + '/carnetp/q10'), { day: 'dim', text: 'À ôter', by: 'x', at: 1 });
await H.enlever([['carnet', 'c10'], ['carnetp', 'q10']]); assert.ok(!(await getDoc(at(B + '/carnet/c10'))).exists() && !(await getDoc(at(B + '/carnetp/q10'))).exists(), 'encore là');
for (const L of [[['days', 'dim']], [['carnet', 'a/b/c']], [['carnet', 'c1'], ['prog', 'x']]]) await assert.rejects(H.enlever(L), e => e.code === 'invalid-argument'); assert.ok((await getDoc(at(B + '/carnet/c1'))).exists());
assert.deepEqual(await H.etatDe(REC + K), { p: S.uid }); assert.equal(await H.etatDe(REC + 'jamaisvu0001'), null); await assert.rejects(H.etatDe(NOM ? K : 'rec_' + K), e => e.code === 'recette');
console.log('ok H10 photo effacée ôtée du carnet, marque d\'un autre voyage lue');

/* H6 */
assert.equal(await H.oter(), true); assert.equal(await H.etat(), null); assert.equal(await H.oter(), true, 'deuxième toucher'); assert.equal(await tout(REC + K, PUB), avant, 'tout n\'est pas revenu'); assert.equal(await H.etatDe(REC + K), null);
await setDoc(E('/ideas/i1'), { t: 'De retour', by: eq.uid }); assert.equal((await getDocs(collection(eq.db, B + '/carnetp'))).size, 1); assert.ok(!(await fetch(REST + '/pub/' + VK, { headers: ADM })).ok, 'vitrine rouverte');
console.log('ok H6 annulé : tout est revenu');

/* H4 : ce qui est déjà fait quand on reprend ; tant que la marque manque, l'équipage lit et écrit */
const etapes = [async () => {}, async () => setDoc(at('skippers/' + S.uid), { k: REC + K }), async () => deleteDoc(at('pub/' + VK)), async () => setDoc(at(B + '/conf/pub'), { vk: null, off: true, at: 2 })];
for (let e = 0; e <= etapes.length; e++) { await vitrine(); for (const f of etapes.slice(0, e)) await f(); await setDoc(E('/ideas/e' + e), { t: 'Encore ouvert', by: eq.uid });
  const a = await tout(REC + K, PUB); await H.poser(); assert.deepEqual(await H.etat(), { p: S.uid }, 'étape ' + e); assert.equal(await tout(REC + K, PUB), a, 'étape ' + e + ' : croisière changée'); assert.ok(!(await fetch(REST + '/pub/' + VK, { headers: ADM })).ok, 'étape ' + e + ' : vitrine'); await H.oter(); }
console.log('ok H4 repris après chaque coupure');

/* H5 */
{ await vitrine(); const r = await Promise.allSettled([H.poser(), H.poser()]); if (r.every(x => x.status === 'rejected')) await H.poser(); assert.deepEqual(await H.etat(), { p: S.uid }); await Promise.allSettled([H.oter(), H.oter()]); await H.oter(); assert.equal(await H.etat(), null); }
console.log('ok H5 deux gestes à la fois');

/* H7 */
if (NOM) { assert.equal(await tout(K), vraie, 'la vraie croisière a changé'); assert.ok(!(await fetch(REST + '/histoire/' + sha(K), { headers: ADM })).ok, 'vraie croisière marquée');
  /* la connexion de recette, ouverte par erreur sur la clé sans rec_ : refus avant toute écriture */
  const X = await makeFire(CFG, K, EMU, 'recette').catch(() => null); if (X) { for (const f of ['etat', 'poser', 'oter']) await code(X.histoire[f](), 'recette', 'recette sur la vraie clé : ' + f); }
  console.log('ok H7 la vraie croisière ne bouge pas' + (X ? '' : ' (seconde connexion impossible)')); }

/* H8 : base perdue pendant l'historique : la marque remise en premier, l'équipage reste dehors ; le propriétaire peut annuler */
{ await H.poser(); const pose = (p, champs) => fetch(REST + '/' + p, { method: 'PATCH', headers: ADM, body: JSON.stringify({ fields: champs }) }), d = JSON.parse(await tout(REC + K));
  for (const p of Object.keys(d)) await fetch(REST + '/' + B + '/' + p, { method: 'DELETE', headers: ADM });
  for (const [p, c] of Object.entries(d)) { await refuse(getDocs(collection(eq.db, B + '/carnet')), 'lisible pendant la remise'); await pose(B + '/' + p, c); }
  assert.equal(await tout(REC + K), JSON.stringify(d), 'remise incomplète'); await H.oter(); assert.equal((await getDocs(collection(eq.db, B + '/carnet'))).size, 1); }
console.log('ok H8 base remise, marque d\'abord');

/* H9 (#462) : la base entière est perdue pendant l'historique, puis remise par les vrais outils (_source/backup/), lancés comme
   les lance le robot. Pas en recette : elle n'est pas sauvegardée. */
if (!NOM) { await H.poser(); const O = join(dirname(fileURLToPath(import.meta.url)), '../backup'), tmp = mkdtempSync(join(tmpdir(), 'h9-')), un = join(tmp, 'copie.json.gz'), deux = join(tmp, 'relue.json.gz'), env = { ...process.env, GCLOUD_PROJECT: 'demo-ion27', FIRESTORE_EMULATOR_HOST: '127.0.0.1:8085', FIREBASE_SA: '' }; /* jamais la vraie base, même lancé seul */
  const outil = (f, ...a) => execFileSync('node', [join(O, f), ...a], { env, encoding: 'utf8', stdio: 'pipe' }), pose = (p, champs) => fetch(REST + '/' + p, { method: 'PATCH', headers: ADM, body: JSON.stringify({ fields: champs }) });
  await pose('voyages/essai-h9', { titre: { stringValue: 'Voyage inventé' }, etat: { stringValue: 'complet' } }); await pose('voyages/essai-h9/jours/2031-05-10', { titre: { stringValue: 'Jour inventé' } });
  const contenu = await tout(REC + K, ['meta/skkey', 'skdev/' + S.uid]); outil('backup.mjs', un);
  /* l'émulateur chargé par les suites précédentes coupe parfois cet effacement en route (code 499) : on le redemande, la ligne suivante vérifie qu'il ne reste rien */
  { let r; for (let i = 0; i < 6; i++) { r = await fetch('http://127.0.0.1:8085/emulator/v1/projects/demo-ion27/databases/(default)/documents', { method: 'DELETE' }); if (r.ok) break; await new Promise(f => setTimeout(f, 1000)); } assert.ok(r.ok, 'base vidée : ' + r.status); } assert.equal(await tout(REC + K), '{}');
  /* pendant la remise, l'équipier essaie sans arrêt : il ne doit jamais rien lire de la croisière */
  let fini = false, refus = 0; const p = spawn('node', [join(O, 'restore.mjs'), un, 'tout'], { env: { ...env, BASE_VIDE: 'true' }, stdio: 'pipe' }), issue = new Promise(r => p.on('close', c => { fini = true; r(c); }));
  while (!fini) { try { assert.equal((await getDocs(collection(eq.db, B + '/carnet'))).size, 0, 'lisible pendant la remise'); } catch (e) { if (e.code !== 'permission-denied') throw e; refus++; } await new Promise(r => setTimeout(r, 15)); }
  assert.equal(await issue, 0, 'restauration en échec'); assert.ok(refus, 'jamais refusé'); outil('restore-voyages.mjs', un.replace('.json.gz', '.voyages.json.gz'), 'tous');
  assert.equal(await tout(REC + K), contenu, 'croisière remise différente'); await refuse(getDocs(collection(eq.db, B + '/carnet')), 'équipier après la remise');
  outil('backup.mjs', deux); { /* les suites lancées avant ont pu laisser leurs voyages : au moins les deux d'ici, et le jour inventé relu dans la base */
    const m = /Voyages passés : (\d+) éléments restaurés comme attendu/.exec(outil('repetition.mjs', un, deux)); assert.ok(m && +m[1] >= 2, 'répétition : ' + (m && m[1]));
    assert.match(JSON.stringify(await (await fetch(REST + '/voyages/essai-h9/jours/2031-05-10', { headers: ADM })).json()), /Jour inventé/); } assert.ok(readFileSync(un).length);
  /* le code skipper n'est jamais copié, et ne se repose plus une fois le rôle remis : le propriétaire rouvre sans lui */
  await refuse(setDoc(at(B + '/meta/skkey'), { code: CODE }), 'code reposé'); assert.equal(await H.oter(), true);
  assert.equal(await H.etat(), null, 'le propriétaire reste dehors'); assert.equal((await getDocs(collection(eq.db, B + '/carnet'))).size, 1); await code(H.poser(), 'pas-chef', 'repasser demande le code');
  rmSync(tmp, { recursive: true, force: true }); console.log('ok H9 base perdue pendant l\'historique, remise par les vrais outils'); }
process.exit(0);
