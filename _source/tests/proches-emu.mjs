/* Le lien des proches, en lecture seule (3.6) : les règles vues/, sur le faux Firebase. Aucune donnée réelle.
     npx firebase emulators:exec --project demo-ion27 "node _source/tests/proches-emu.mjs"
   Sommaire : B36a créer · B36b entrer · B36c lire sans rien voir d'autre · B36d retirer, remettre, reporter
   · B36e plus d'entrée, plafond, couper · B36f équipier banni, historique, recette. */
import assert from 'node:assert/strict';
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, getDocs, collection, deleteDoc, updateDoc, serverTimestamp, writeBatch, query, where, increment } from 'firebase/firestore';
import { getAuth, signInAnonymously, connectAuthEmulator, GoogleAuthProvider, linkWithCredential } from 'firebase/auth';
import { createHash } from 'node:crypto';
import { declarer } from './regles-emu.mjs';
import { prochesApi, procheApi } from '../v3/fb/proches.js';

const K = 'voyage-proches-' + Date.now(), CODE = 'codeskipper-test', base = 'trips/' + K;
const sha = t => createHash('sha256').update(t).digest('hex');
const alea = () => (sha(String(Math.random())) + '0').slice(0, 24);
await declarer(K);
let n = 0;
async function device() {
  const app = initializeApp({ apiKey: 'fake-api-key', projectId: 'demo-ion27' }, 'p' + (n++));
  const db = getFirestore(app), auth = getAuth(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8085); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  await signInAnonymously(auth);
  return { db, auth, get uid() { return auth.currentUser.uid; }, d: p => doc(db, p), c: p => collection(db, p) };
}
const mel = qui => qui + '-' + K + '@example.com';
const google = async (who, sub) => { await linkWithCredential(who.auth.currentUser, GoogleAuthProvider.credential(JSON.stringify({ sub: sub + '-' + K, email: mel(sub), email_verified: true }))); await who.auth.currentUser.getIdToken(true); };
const denied = async (p, what) => { await assert.rejects(p, /permission|PERMISSION/, what + ' aurait dû être refusé'); };
async function skipper(cle, nom) { const s = await device(); const b = 'trips/' + cle;
  await setDoc(s.d(b + '/meta/skkey'), { code: CODE }); await setDoc(s.d(b + '/skdev/' + s.uid), { code: CODE });
  await google(s, nom); await setDoc(s.d(b + '/meta/owner'), { uid: s.uid }); return s; }

const sk = await skipper(K, 'skipper');
await setDoc(sk.d(base + '/crew/a'), { name: 'A' });
const V = alea(), vue = 'vues/' + V;
const neuve = (who, k, x = {}) => ({ k, p: who.uid, etat: 'prep', at: serverTimestamp(), nb: 0, ...x });
const fiche = (qui, x = {}) => ({ a: mel(qui), n: qui, at: serverTimestamp(), r: false, ...x });
/* l'entrée : la fiche et le compteur partent ensemble */
const entrer = (who, qui, v = vue, x = {}) => { const b = writeBatch(who.db); b.set(who.d(v + '/visiteurs/' + sha(mel(qui))), fiche(qui, x)); b.update(who.d(v), { nb: increment(1) }); return b.commit(); };
const page = { prog: {}, days: {}, ideas: [], voyage: null, at: 1 };
const lit = (who, v = vue) => getDoc(who.d(v + '/page/programme'));

/* B36a : seul le propriétaire du voyage, avec Google, crée un lien */
const anon = await device(), lea = await device(); await google(lea, 'lea');
await denied(setDoc(anon.d(vue), neuve(anon, K)), 'lien créé sans compte');
await denied(setDoc(lea.d(vue), neuve(lea, K)), 'lien créé par un autre que le propriétaire');
await denied(setDoc(sk.d('vues/court'), neuve(sk, K)), 'nom trop court');
await denied(setDoc(sk.d(vue), neuve(sk, K, { etat: 'on' })), 'créé déjà ouvert');
await denied(setDoc(sk.d(vue), neuve(sk, K, { nb: 5 })), 'compteur faussé à la création');
await denied(setDoc(sk.d(vue), neuve(sk, K, { plus: 1 })), 'champ en plus');
await denied(setDoc(sk.d('vues/rec-' + V), neuve(sk, K)), 'lien de recette pour le vrai voyage');
await setDoc(sk.d(vue), neuve(sk, K));
await setDoc(sk.d(vue + '/page/programme'), page);
{ const tot = await device(); await google(tot, 'tot'); await denied(entrer(tot, 'tot'), 'entrée pendant la création'); }
await updateDoc(sk.d(vue), { etat: 'on' });
await denied(setDoc(sk.d(vue + '/page/programme'), { ...page, kh: 'x' }), 'champ en plus dans la page');
assert.equal((await getDocs(query(sk.c('vues'), where('p', '==', sk.uid)))).size, 1);
console.log('B36a créer le lien : OK');

/* B36b : on entre avec Google, sous sa propre adresse, et compté */
await denied(lit(anon), 'page lue sans compte');
await denied(lit(lea), 'page lue sans être entré');
await denied(setDoc(lea.d(vue + '/visiteurs/' + sha(mel('lea'))), fiche('lea')), 'entrée sans être compté');
await denied(updateDoc(lea.d(vue), { nb: increment(1) }), 'compté sans entrer');
await denied(entrer(anon, 'lea'), 'entrée sans compte');
await denied(entrer(lea, 'autre'), "entrée sous l'adresse d'un autre");
await denied(entrer(lea, 'lea', vue, { r: true }), 'fiche « retirée » par le visiteur');
await denied(entrer(lea, 'lea', vue, { n: 'x'.repeat(41) }), 'prénom trop long');
await entrer(lea, 'lea');
await denied(entrer(lea, 'lea'), 'entrée deux fois');
await lit(lea);
assert.equal((await getDoc(lea.d(vue + '/visiteurs/' + sha(mel('lea'))))).data().r, false);
console.log('B36b entrer : OK');

/* B36c : la page, et rien d'autre */
await denied(getDoc(lea.d(vue)), 'la fiche du lien, donc la clé');
await denied(getDocs(lea.c('vues')), 'liste des liens');
await denied(getDocs(lea.c(vue + '/visiteurs')), 'liste des proches par un proche');
await denied(getDoc(lea.d(vue + '/visiteurs/' + sha(mel('nina')))), "fiche d'un autre");
await denied(setDoc(lea.d(vue + '/page/programme'), page), 'page écrite par un proche');
await denied(updateDoc(lea.d(vue), { etat: 'off' }), 'lien coupé par un proche');
await denied(updateDoc(lea.d(vue + '/visiteurs/' + sha(mel('lea'))), { n: 'z' }), 'fiche changée par le proche');
await denied(deleteDoc(lea.d(vue + '/visiteurs/' + sha(mel('lea')))), 'fiche effacée par le proche');
assert.equal((await getDocs(sk.c(vue + '/visiteurs'))).size, 1);
assert.equal((await getDoc(sk.d(vue))).data().nb, 1);
console.log('B36c lecture seule : OK');

/* B36d : retirer, remettre, et reporter les retirés sur un lien neuf */
const ficheLea = sk.d(vue + '/visiteurs/' + sha(mel('lea')));
await updateDoc(ficheLea, { r: true });
await denied(lit(lea), 'retirée, elle lit encore');
await denied(entrer(lea, 'lea'), 'retirée, elle se réinscrit');
await updateDoc(ficheLea, { r: false }); await lit(lea);
await denied(updateDoc(ficheLea, { a: 'x@example.com' }), 'adresse changée par le skipper');
const nina = await device(); await google(nina, 'nina');
const V2 = alea(), vue2 = 'vues/' + V2;
await setDoc(sk.d(vue2), neuve(sk, K));
await updateDoc(sk.d(vue2), { etat: 'on' });
await denied(setDoc(sk.d(vue2 + '/visiteurs/' + sha(mel('nina'))), fiche('nina')), "le skipper fait entrer quelqu'un à sa place");
await setDoc(sk.d(vue2 + '/visiteurs/' + sha(mel('nina'))), fiche('nina', { r: true }));
await denied(entrer(nina, 'nina', vue2), 'retirée reportée');
await entrer(nina, 'nina'); await lit(nina);
console.log('B36d retirer et remettre : OK');

/* B36e : ne plus laisser entrer, plafond, couper pour tous */
const paul = await device(); await google(paul, 'paul');
await updateDoc(sk.d(vue), { etat: 'plein' });
await denied(entrer(paul, 'paul'), 'entrée sur un lien fermé aux nouveaux');
await lit(lea);
await updateDoc(sk.d(vue), { etat: 'on' }); await entrer(paul, 'paul');
await updateDoc(sk.d(vue), { etat: 'off' });
await denied(lit(lea), 'page lue après la coupure');
await denied(updateDoc(sk.d(vue), { etat: 'on' }), 'lien coupé rouvert');
await denied(setDoc(sk.d(vue + '/page/programme'), page), 'page publiée après la coupure');
await getDoc(lea.d(vue + '/visiteurs/' + sha(mel('lea'))));
await deleteDoc(ficheLea);
console.log('B36e fermer et couper : OK');

/* B36f : équipier retiré de la croisière, voyage rangé, recette */
const max = await device(); await google(max, 'max');
const V3 = alea(), vue3 = 'vues/' + V3;
await setDoc(sk.d(vue3), neuve(sk, K)); await setDoc(sk.d(vue3 + '/page/programme'), page); await updateDoc(sk.d(vue3), { etat: 'on' });
await entrer(max, 'max', vue3); await lit(max, vue3);
await setDoc(sk.d('portes/' + K + '/bannis/' + sha(mel('max'))), { a: mel('max') });
await denied(lit(max, vue3), 'équipier retiré qui lit comme proche');
const bob = await device(); await google(bob, 'bob');
await setDoc(sk.d('portes/' + K + '/bannis/' + sha(mel('bob'))), { a: mel('bob') });
await denied(entrer(bob, 'bob', vue3), 'équipier retiré qui entre comme proche');
/* recette : il faut être propriétaire aussi du vrai voyage */
{ const R = K + '-z'; await declarer(K, R);
  const faux = await skipper('rec_' + R, 'faux');
  await denied(setDoc(faux.d('vues/rec-' + alea()), neuve(faux, 'rec_' + R)), 'lien de recette sans la vraie croisière');
  const vrai = await skipper('rec_' + K, 'vrai-rec');
  await denied(setDoc(vrai.d('vues/rec-' + alea()), neuve(vrai, 'rec_' + K)), "lien de recette par un autre que le skipper du vrai voyage"); }
/* historique : le lien ne montre plus rien */
await setDoc(sk.d('skippers/' + sk.uid), { k: K });
await setDoc(sk.d('histoire/' + sha(K)), { p: sk.uid, at: serverTimestamp() });
await lit(sk, vue3);
await denied(lit(paul, vue3), 'lecture en historique');
const zoe = await device(); await google(zoe, 'zoe');
await denied(entrer(zoe, 'zoe', vue3), 'entrée en historique');
await denied(setDoc(sk.d('vues/' + alea()), neuve(sk, K)), "lien créé sur un voyage en historique");
console.log('B36f banni, historique, recette : OK');
/* B36g : le code de l'appli (v3/fb/proches.js), avec les mêmes règles */
{ const K2 = K + '-g'; await declarer(K2);
  const sg = await skipper(K2, 'sg'), A = prochesApi(sg.db, sg.auth, K2), x = await A.creer(page);
  const tom = await device(), T = procheApi(tom.db, tom.auth);
  assert.equal((await T.lire(x)).etat, 'connexion'); await google(tom, 'tom');
  assert.equal((await T.lire(x)).etat, 'nouveau'); assert.equal((await T.entrer(x, 'Tom')).etat, 'ok'); assert.deepEqual((await T.lire(x)).page, page);
  const L = await A.liste(); assert.equal(L.length, 1); assert.equal(L[0].nb, 1);
  const [f] = await A.visiteurs(x); assert.equal(f.a, mel('tom')); await A.retirer(x, f.h, true); assert.equal((await T.lire(x)).etat, 'coupe');
  assert.equal(await A.creer(page), x, 'un lien déjà ouvert est repris'); await A.couperTout(); assert.equal((await T.lire(x)).etat, 'coupe');
  const y = await A.creer(page); assert.notEqual(y, x); assert.equal((await T.lire(y)).etat, 'coupe', 'retiré reporté sur le lien neuf'); assert.equal((await T.entrer(y, 'Tom')).etat, 'coupe');
  await A.couperTout(); assert.ok((await A.liste()).every(v => v.etat === 'off'));
  console.log('B36g le code de l’appli : OK'); }
process.exit(0);
