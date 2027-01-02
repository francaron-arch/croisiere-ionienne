/* Créer un second voyage (3.0, ticket 441) sur un faux Firebase (émulateur), avec les règles firestore.rules en service :
   c'est S.creerVoyage lui-même (_source/v3/fb/entree.js) qui écrit. Comptes et voyages inventés.
   Sommaire : N1 création complète, sans recoller les règles · N2 coupure après chaque étape, puis reprise · N3 deux appels
              à la fois · N4 qui lit et écrit ensuite · N5 équipier, inconnu, voyage déjà pris · N6 fiche skippers remise.
              · N7 recette ouverte sur une autre clé que la vraie appli (#469).
   Joué deux fois : vraie appli, puis recette (données sous rec_) ; N7 à part, dans un troisième passage.
   Lancer : npx firebase emulators:exec --project demo-ion27 "node _source/tests/second-emu.mjs" */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { initializeApp, getApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, getDocs, deleteDoc, collection, serverTimestamp } from 'firebase/firestore';
import { getAuth, signInAnonymously, connectAuthEmulator, GoogleAuthProvider, linkWithCredential } from 'firebase/auth';
import { declarer } from './regles-emu.mjs';

if (!process.argv[2]) { for (const m of ['appli', 'recette', 'autre']) { const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), m], { stdio: 'inherit' }); if (r.status) process.exit(1); } process.exit(0); }
const NOM = process.argv[2] === 'recette' ? 'recette' : undefined, REC = NOM ? 'rec_' : '', T = Date.now().toString(36);
const K = 'croisiere-' + T, CODE = 'codeskipper-test', sha = x => createHash('sha256').update(x).digest('hex'), cle = p => (p + T + 'a'.repeat(24)).slice(0, 24);
await declarer(K);
const F = (() => { const b = { Intl }; vm.createContext(b); vm.runInContext(readFileSync(new URL('../v3/contenu-format.js', import.meta.url), 'utf8') + ';globalThis.F={cvNeuf,cvDepart,cvCtxLibre,cvLire}', b); return b.F; })();
const RESUME = { voy: 'vinvente', nom: 'Tour inventé', jours: [{ id: 'j01', le: '2031-05-31' }, { id: 'j02', le: '2031-06-01' }], base: { id: 'base', la: 1, lo: 2, nom: 'Port Inventé', court: 'Port' }, depart: '2031-05-31T12:00', retour: '2031-06-01T18:00', fuseau: 'Europe/Paris', decalage: '+02:00' };
const CONTENU = JSON.parse(JSON.stringify(F.cvNeuf(F.cvDepart(RESUME), F.cvCtxLibre({ voy: RESUME.voy, c: F.cvDepart(RESUME) }), 1, 'revision01').doc));

const EMU = { host: '127.0.0.1', fs: 8085, auth: 9099 }, CFG = { apiKey: 'fake-api-key', projectId: 'demo-ion27' };
const gcred = sub => GoogleAuthProvider.credential(JSON.stringify({ sub, email: sub + '@example.com', email_verified: true }));
let n = 0;
async function autre(google) { const app = initializeApp(CFG, 'x' + (n++)), db = getFirestore(app), auth = getAuth(app); connectFirestoreEmulator(db, EMU.host, EMU.fs); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  await signInAnonymously(auth); if (google) { await linkWithCredential(auth.currentUser, gcred(google)); await auth.currentUser.getIdToken(true); } return { db, uid: auth.currentUser.uid }; }
const refuse = (p, quoi) => assert.rejects(p, e => e.code === 'permission-denied', quoi);
const code = (p, c, quoi) => assert.rejects(p, e => e.code === c, quoi);

/* N7 (#469), passage « autre » : la recette est ouverte sur SA clé (R), pas sur celle de la vraie appli (K). Le compte est
   propriétaire de la recette sans rattachement, rien n'existe sous R sans « rec_ », et sa fiche nomme K, écrite par la vraie
   appli. Le second voyage se crée, la fiche n'est pas touchée ; fiche écrasée par la clé de recette : refus dit « pas-chef ». */
if (process.argv[2] === 'autre') {
  const R = 'recette-' + T; await declarer(K, R);
  const { makeFire } = await import('../v3/fb/entree.js'), S = await makeFire(CFG, 'rec_' + R, EMU, 'recette'), app = getApp('recette'), db = getFirestore(app), at = p => doc(db, p), auth = getAuth(app);
  await linkWithCredential(auth.currentUser, gcred('sk-autre-' + T)); await auth.currentUser.getIdToken(true);
  await setDoc(at('trips/' + K + '/meta/skkey'), { code: CODE }); await setDoc(at('trips/' + K + '/skdev/' + S.uid), { code: CODE }); await setDoc(at('trips/' + K + '/meta/owner'), { uid: S.uid });
  await setDoc(at('trips/rec_' + R + '/meta/owner'), { uid: S.uid }); await setDoc(at('skippers/' + S.uid), { k: K });
  assert.deepEqual(await S.chefDe(R), { proprio: 0, rattache: 0 }, 'N7 : rien sous la clé de recette sans rec_');
  await setDoc(at('skippers/' + S.uid), { k: 'rec_' + R }); await code(S.creerVoyage(cle('n8'), cle('n8s'), CONTENU), 'pas-chef', 'N7 : fiche écrasée par la clé de recette');
  assert.equal((await getDoc(at('skippers/' + S.uid))).data().k, 'rec_' + R, 'N7 : un refus a réécrit la fiche'); assert.ok(!(await getDoc(at('trips/rec_' + cle('n8') + '/meta/owner'))).exists(), 'N7 : voyage refusé mais commencé');
  await setDoc(at('skippers/' + S.uid), { k: K });
  const k = cle('n7'); assert.equal(await S.creerVoyage(k, cle('n7s'), CONTENU), true, 'N7 : création');
  assert.equal((await getDoc(at('trips/rec_' + k + '/meta/owner'))).data().uid, S.uid, 'N7 : propriétaire'); assert.ok((await getDoc(at('trips/rec_' + k + '/voyage/contenu'))).exists(), 'N7 : contenu');
  assert.equal((await getDoc(at('skippers/' + S.uid))).data().k, K, 'N7 : la fiche a été touchée'); assert.equal((await getDocs(collection(db, 'trips/' + K + '/voyage'))).size, 0, 'N7 : la vraie croisière a changé');
  /* le droit de créer (4.0), posé à la première création, ne dépend plus de la fiche */
  await setDoc(at('skippers/' + S.uid), { k: 'rec_' + R }); assert.equal(await S.creerVoyage(cle('n9'), cle('n9s'), CONTENU), true, 'N7 : droit déjà acquis'); assert.equal((await getDoc(at('skippers/' + S.uid))).data().k, 'rec_' + R, 'N7 : fiche touchée');
  console.log('ok N7 recette sur une autre clé'); process.exit(0);
}

/* le skipper : l'appli elle-même, propriétaire Google de la vraie croisière et de sa recette */
const { makeFire } = await import('../v3/fb/entree.js');
const S = await makeFire(CFG, REC + K, EMU, NOM), db = getFirestore(NOM ? getApp(NOM) : getApp()), at = p => doc(db, p), auth = getAuth(NOM ? getApp(NOM) : getApp());
await code(S.creerVoyage(cle('z'), cle('s'), CONTENU), 'google', 'sans compte Google');
await linkWithCredential(auth.currentUser, gcred('sk-' + T + REC)); await auth.currentUser.getIdToken(true);
await code(S.creerVoyage(cle('z'), cle('s'), CONTENU), 'pas-chef', 'Google, mais pas skipper de la croisière');
for (const b of new Set(['trips/' + K, 'trips/' + REC + K])) { await setDoc(at(b + '/meta/skkey'), { code: CODE }); await setDoc(at(b + '/skdev/' + S.uid), { code: CODE }); await setDoc(at(b + '/meta/owner'), { uid: S.uid }); }
const base = k => 'trips/' + REC + k;
const complet = async (k, quoi) => { const lu = p => getDoc(at(base(k) + p)); assert.equal((await lu('/meta/owner')).data().uid, S.uid, quoi + ' : propriétaire'); assert.ok((await lu('/skdev/' + S.uid)).exists(), quoi + ' : appareil');
  const d = (await lu('/voyage/contenu')).data(), r = F.cvLire(d, F.cvCtxLibre(d, 'vinvente')); assert.equal(r.erreur, undefined, quoi + ' : contenu ' + r.erreur); assert.ok((await getDoc(at('declares/' + sha(k)))).exists(), quoi + ' : déclaré'); };

/* N1 : la fiche skippers/ nomme un autre voyage (vitrine publiée) : elle est remise à la vraie croisière */
await setDoc(at('skippers/' + S.uid), { k: REC + K }); const K2 = cle('k2'); assert.equal(await S.creerVoyage(K2, cle('s2'), CONTENU), true); await complet(K2, 'N1'); assert.equal((await getDoc(at('skippers/' + S.uid))).data().k, K, 'N6 fiche skippers');
console.log('ok N1 créé' + (NOM ? ' (recette)' : ''));

/* N2 : ce qui est déjà en base quand la création reprend, étape par étape (réponse perdue comprise) */
for (let e = 1; e <= 5; e++) { const k = cle('c' + e), s = cle('d' + e), pas = [['declares/' + sha(k), { p: S.uid, at: serverTimestamp() }], [base(k) + '/meta/skkey', { code: s }], [base(k) + '/skdev/' + S.uid, { code: s }], [base(k) + '/meta/owner', { uid: S.uid }], [base(k) + '/voyage/contenu', { ...CONTENU, rev: 'dejala0001' }]];
  for (const [p, v] of pas.slice(0, e)) await setDoc(at(p), v);
  await S.creerVoyage(k, s, CONTENU); await complet(k, 'N2 étape ' + e); if (e === 5) assert.equal((await getDoc(at(base(k) + '/voyage/contenu'))).data().rev, 'dejala0001', 'un programme déjà écrit est remplacé'); }
console.log('ok N2 reprise après chaque coupure');

/* N3 */
{ const k = cle('dd'), s = cle('ds'), r = await Promise.allSettled([S.creerVoyage(k, s, CONTENU), S.creerVoyage(k, s, CONTENU)]); if (r.some(x => x.status === 'rejected')) await S.creerVoyage(k, s, CONTENU); await complet(k, 'N3'); }
console.log('ok N3 deux appels à la fois');

/* N4 : avec le lien, l'équipier lit et vote ; il ne touche ni au programme, ni au contenu, ni au rôle */
const eq = await autre(), pirate = await autre('pirate-' + T + REC), A = p => doc(eq.db, base(K2) + p), P = p => doc(pirate.db, base(K2) + p);
assert.equal((await getDoc(A('/voyage/contenu'))).data().voy, 'vinvente'); await setDoc(A('/crew/' + eq.uid), { name: 'Équipier' }); await setDoc(A('/polls/p1'), { q: 'Vote', votes: {} });
for (const [qui, x] of [['équipier', A], ['Google inconnu', P]]) for (const p of ['/voyage/contenu', '/prog/a', '/days/j01', '/news/a', '/conf/pub', '/meta/owner', '/meta/skkey']) await refuse(setDoc(x(p), { uid: pirate.uid, code: 'codepirate-long' }), qui + ' écrit ' + p);
await refuse(setDoc(P('/skdev/' + pirate.uid), { code: 'codepirate-long' }), 'mauvais code');
await setDoc(at(base(K2) + '/days/j01'), { t: 'Écrit par le skipper' });
/* second appareil du skipper, par son code : rattaché, mais seul le propriétaire écrit */
await setDoc(doc(eq.db, base(K2) + '/skdev/' + eq.uid), { code: cle('s2') }); await refuse(setDoc(A('/days/j01'), { t: 'x' }), 'code sans être propriétaire');
/* la vitrine du second voyage, lue par n'importe qui avec son lien */
await setDoc(at('skippers/' + S.uid), { k: REC + K2 }); await setDoc(at('pub/vitrine-' + REC + T), { kh: sha(REC + K2), at: 1 }); assert.ok((await getDoc(doc(pirate.db, 'pub/vitrine-' + REC + T))).exists());
console.log('ok N4 droits du nouveau voyage');

/* N5 : personne d'autre ne déclare ; un voyage pris par un autre s'arrête net */
for (const [qui, x] of [['équipier', eq], ['Google inconnu', pirate]]) { await refuse(setDoc(doc(x.db, 'declares/' + sha(cle('zz'))), { p: x.uid, at: serverTimestamp() }), qui + ' déclare'); await refuse(getDocs(collection(x.db, 'declares')), qui + ' liste'); await refuse(deleteDoc(doc(x.db, 'declares/' + sha(K2))), qui + ' retire'); }
{ const k = cle('pp'); await setDoc(at('skippers/' + S.uid), { k: K }); await setDoc(at('declares/' + sha(k)), { p: S.uid, at: serverTimestamp() }); await setDoc(doc(pirate.db, base(k) + '/meta/skkey'), { code: 'codepirate-long' }); await code(S.creerVoyage(k, cle('ps'), CONTENU), 'pris', 'voyage pris'); }
/* l'Ionienne et sa recette n'ont rien reçu */
for (const b of new Set([K, REC + K])) assert.equal((await getDocs(collection(db, 'trips/' + b + '/voyage'))).size, 0, 'l\'Ionienne a changé');
console.log('ok N5 refus'); process.exit(0);
