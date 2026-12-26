/* Test des règles du skipper Google (v1.15), sur un faux Firebase (émulateur) avec les vraies
   règles firestore.rules. Aucune donnée réelle.
     npx firebase emulators:exec --project demo-ion27 "node _source/tests/owner-emu.mjs"
   Les comptes Google sont simulés par l'émulateur (jeton factice). */
import './voyages-emu.mjs'; // d'abord rules-emu (B4 : interdictions de base, vitrines), qu'il importe, puis les droits de la 3.0
import assert from 'node:assert/strict';
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, getDocs, collection, deleteDoc } from 'firebase/firestore';
import { getAuth, signInAnonymously, connectAuthEmulator, GoogleAuthProvider, linkWithCredential, signInWithCredential } from 'firebase/auth';
import { declarer } from './regles-emu.mjs';

const K = 'voyage-owner-' + Date.now(), CODE = 'codeskipper-test', base = 'trips/' + K;
await declarer(K, K + '-b', K + '-c'); // les voyages de ce test ; la recette rec_<K> suit sans être nommée
let n = 0;
// un « appareil » = une appli Firebase séparée, avec son propre compte anonyme
async function device() {
  const app = initializeApp({ apiKey: 'fake-api-key', projectId: 'demo-ion27' }, 'd' + (n++));
  const db = getFirestore(app), auth = getAuth(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8085); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  await signInAnonymously(auth);
  return { db, auth, get uid() { return auth.currentUser.uid; }, d: p => doc(db, base + '/' + p) };
}
const gcred = sub => GoogleAuthProvider.credential(JSON.stringify({ sub, email: sub + '@example.com', email_verified: true }));
const denied = async (p, what) => { await assert.rejects(p, /permission|PERMISSION/, what + ' aurait dû être refusé'); };

// 1. le téléphone du skipper, rattaché par l'ancien code
const sk = await device();
await setDoc(sk.d('meta/skkey'), { code: CODE });
await setDoc(sk.d('skdev/' + sk.uid), { code: CODE });
await setDoc(sk.d('news/n1'), { t: 'avant bascule', at: 1 });          // ancien mode : marche encore
// … y compris la vitrine visiteur : les nouvelles règles ne changent rien à la vraie appli actuelle
const khOld = (await import('node:crypto')).createHash('sha256').update(K).digest('hex');
await setDoc(doc(sk.db, 'skippers/' + sk.uid), { k: K });
await setDoc(doc(sk.db, 'pub/vitrine-avant-' + K), { kh: khOld, at: 1 });
await setDoc(doc(sk.db, 'pub/vitrine-avant-' + K), { kh: khOld, at: 2 });
await setDoc(sk.d('prog/kioni'), { tip: 'avant bascule' });
await setDoc(sk.d('conf/pub'), { vk: 'avant' });
await setDoc(sk.d('days/sam'), { t: 'avant bascule' });

// 2. un équipier qui a récupéré le code (lien qui a fuité) : skipper tant qu'il n'y a pas de propriétaire
const pirate = await device();
await setDoc(pirate.d('skdev/' + pirate.uid), { code: CODE });
// … mais un compte anonyme ne peut pas devenir propriétaire
await denied(setDoc(pirate.d('meta/owner'), { uid: pirate.uid }), 'propriétaire anonyme');

// 3. bascule : le skipper relie Google à son compte (même uid) et s'enregistre propriétaire
const uid0 = sk.uid;
await linkWithCredential(sk.auth.currentUser, gcred('g-francois')); await sk.auth.currentUser.getIdToken(true);
assert.equal(sk.uid, uid0, "l'uid doit rester le même après la liaison Google");
await denied(setDoc(sk.d('meta/owner'), { uid: 'quelquun-dautre' }), 'propriétaire pour un autre uid');
await setDoc(sk.d('meta/owner'), { uid: sk.uid });
assert.equal((await getDoc(sk.d('meta/owner'))).data().uid, sk.uid);
await setDoc(sk.d('news/n2'), { t: 'après bascule', at: 2 });          // le propriétaire écrit

// 4. le code ne donne plus rien : ni l'ancien appareil pirate, ni un nouveau
await denied(setDoc(pirate.d('news/n3'), { t: 'x', at: 3 }), 'écriture par code après bascule');
const neuf = await device();
await setDoc(neuf.d('skdev/' + neuf.uid), { code: CODE });
await denied(setDoc(neuf.d('prog/kioni'), { tip: 'x' }), 'nouvel appareil par code');
// lien visiteur (#157) : le propriétaire le change, plus les appareils par code
await setDoc(sk.d('conf/pub'), { vk: 'apres' }, { merge: true });
await denied(setDoc(pirate.d('conf/pub'), { vk: 'x' }), 'lien visiteur par un ancien appareil'); await denied(deleteDoc(neuf.d('conf/pub')), 'lien visiteur supprimé par un appareil par code');
assert.equal((await getDoc(neuf.d('conf/pub'))).data().vk, 'apres');
// personne ne remplace ni ne supprime le propriétaire, même avec un compte Google
await linkWithCredential(pirate.auth.currentUser, gcred('g-pirate')); await pirate.auth.currentUser.getIdToken(true);
await denied(setDoc(pirate.d('meta/owner'), { uid: pirate.uid }), 'remplacement du propriétaire');
await denied(deleteDoc(sk.d('meta/owner')), 'suppression du propriétaire');
// un équipier continue d'écrire dans les listes ouvertes, pas dans les annonces
await setDoc(neuf.d('bring/b1'), { t: 'Masque', at: 1 });
await denied(setDoc(neuf.d('news/n4'), { t: 'x', at: 4 }), 'annonce par un équipier');
// carnet de bord : proposer oui, publier non ; le skipper publie et retire. 👍 : ouvert à l'équipage
await setDoc(neuf.d('carnetp/p1'), { day: 'dim', text: 'proposé', at: 1 });
await setDoc(neuf.d('envies/' + neuf.uid), { s: ['kioni'] });
// grand quiz (v1.28) : ouvert à l'équipage ; chaque réponse complète les précédentes au lieu de les remplacer
await setDoc(neuf.d('quiz/lea'), { a: { chaine_nuit: 140 } }, { merge: true });
await setDoc(neuf.d('quiz/lea'), { a: { chaine_plat: 1 } }, { merge: true });
assert.deepEqual((await getDoc(neuf.d('quiz/lea'))).data().a, { chaine_nuit: 140, chaine_plat: 1 });
await denied(setDoc(neuf.d('carnet/c1'), { day: 'dim', text: 'x', at: 1 }), 'carnet publié par un équipier');
await setDoc(sk.d('carnet/c1'), { day: 'dim', text: 'ok', at: 1 });
assert.equal((await getDoc(neuf.d('carnet/c1'))).data().text, 'ok');
await denied(deleteDoc(neuf.d('carnet/c1')), 'carnet retiré par un équipier');
await deleteDoc(sk.d('carnetp/p1'));
await denied(setDoc(neuf.d('boat/fiche'), { nom: 'x' }), 'fiche du bateau par un équipier');
await setDoc(sk.d('boat/fiche'), { nom: 'ok' });
assert.equal((await getDoc(neuf.d('boat/fiche'))).data().nom, 'ok');

// 4 bis. mousse connecté à Google mais sans le code : ni propriétaire, ni droits ; mauvais code refusé
const K2 = K + '-b';
await setDoc(doc(sk.db, 'trips/' + K2 + '/meta/skkey'), { code: CODE });
const mousse = await device();
await linkWithCredential(mousse.auth.currentUser, gcred('g-mousse')); await mousse.auth.currentUser.getIdToken(true);
await denied(setDoc(doc(mousse.db, 'trips/' + K2 + '/meta/owner'), { uid: mousse.uid }), 'propriétaire par un mousse Google');
await denied(setDoc(doc(mousse.db, 'trips/' + K2 + '/skdev/' + mousse.uid), { code: 'mauvais-code-123' }), 'mauvais code');
await denied(setDoc(mousse.d('prog/kioni'), { tip: 'x' }), 'programme par un mousse');
await denied(setDoc(mousse.d('days/sam'), { t: 'x' }), 'journée par un mousse');
await denied(getDoc(mousse.d('meta/skkey')), 'lecture du code skipper');
// 4 ter. déconnecté : plus rien n'est lisible
await mousse.auth.signOut();
await denied(getDoc(mousse.d('bring/b1')), 'lecture sans connexion');

// 5. deuxième appareil du skipper : connexion directe avec le même compte Google = même uid = skipper
const tel2 = await device();
await signInWithCredential(tel2.auth, gcred('g-francois'));
assert.equal(tel2.uid, sk.uid, 'même compte Google, même uid');
await setDoc(tel2.d('days/sam'), { t: 'ok' });

// 6. vitrine : seul le propriétaire publie
await setDoc(doc(tel2.db, 'skippers/' + tel2.uid), { k: K });
await denied(setDoc(doc(pirate.db, 'skippers/' + pirate.uid), { k: K }), 'pirate inscrit comme skipper');
const kh = (await import('node:crypto')).createHash('sha256').update(K).digest('hex');
await setDoc(doc(tel2.db, 'pub/vitrine-test'), { kh, at: 1 });

// 7. voyage tout neuf sans code (recette) : le premier compte Google devient propriétaire
const rec = await device();
await linkWithCredential(rec.auth.currentUser, gcred('g-rec')); await rec.auth.currentUser.getIdToken(true);
const d2 = doc(rec.db, 'trips/rec_' + K + '/meta/owner');
await setDoc(d2, { uid: rec.uid });
// 8. bascule quand le compte Google sert déjà ailleurs (recette) : le téléphone change de compte
const K3 = K + '-c', p3 = 'trips/' + K3 + '/';
const ailleurs = await device();                                    // la session « recette » du même téléphone
await linkWithCredential(ailleurs.auth.currentUser, gcred('g-deja')); const uidR = ailleurs.uid;
const tel = await device(), uidA = tel.uid;                         // la vraie appli, skipper par code
await setDoc(doc(tel.db, p3 + 'meta/skkey'), { code: CODE });
await setDoc(doc(tel.db, p3 + 'skdev/' + uidA), { code: CODE });
await assert.rejects(linkWithCredential(tel.auth.currentUser, gcred('g-deja')), /credential-already-in-use/);
await signInWithCredential(tel.auth, gcred('g-deja'));
assert.equal(tel.uid, uidR, "l'appli passe sur le compte déjà connu");
await denied(setDoc(doc(tel.db, p3 + 'news/x'), { t: 'x', at: 1 }), 'sans rattachement, le nouveau compte ne peut rien écrire');
await setDoc(doc(tel.db, p3 + 'skdev/' + tel.uid), { code: CODE });  // ce que fait attach() : rattachement avec le code gardé
await setDoc(doc(tel.db, p3 + 'news/1'), { t: 'avant propriétaire', at: 1 });
const autre = await device();                                        // l'ancien lien marche tant qu'il n'y a pas de propriétaire
await setDoc(doc(autre.db, p3 + 'skdev/' + autre.uid), { code: CODE });
await setDoc(doc(autre.db, p3 + 'news/2'), { t: 'code encore valable', at: 2 });
await setDoc(doc(tel.db, p3 + 'meta/owner'), { uid: tel.uid });       // confirmation faite
await setDoc(doc(tel.db, p3 + 'news/3'), { t: 'propriétaire', at: 3 });
await denied(setDoc(doc(autre.db, p3 + 'news/4'), { t: 'x', at: 4 }), "l'ancien lien est coupé seulement maintenant");
/* 9. « Ce qui sert » (#238) : le propriétaire seul lit une semaine close, une par une ; jamais une semaine ouverte,
   ni la liste. L'appli ne peut pas écrire une semaine close : on la sème hors règles. */
const lundiA = n => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7 + n); return d.toISOString().slice(0, 10); };
const close = 'usage/' + lundiA(-14), vide = 'usage/' + lundiA(-21);
assert.ok((await fetch('http://127.0.0.1:8085/v1/projects/demo-ion27/databases/(default)/documents/trips/' + K + '/' + close,
  { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'content-type': 'application/json' }, body: JSON.stringify({ fields: { ouverte: { integerValue: '3' } } }) })).ok, 'semaine close semée hors règles');
assert.equal((await getDoc(tel2.d(close))).data().ouverte, 3);
assert.equal((await getDoc(tel2.d(vide))).exists(), false, 'semaine close sans fiche : réponse « aucune »');
await denied(getDoc(tel2.d('usage/' + lundiA(0))), 'semaine encore ouverte');
await denied(getDocs(collection(tel2.db, 'trips/' + K + '/usage')), 'liste des totaux');
await denied(deleteDoc(tel2.d(close)), 'totaux effacés par le skipper');
await denied(getDoc(pirate.d(close)), 'appareil à l’ancien code, une fois le propriétaire enregistré');
await denied(getDoc((await device()).d(close)), 'équipier');
const anonyme = getFirestore(initializeApp({ apiKey: 'fake-api-key', projectId: 'demo-ion27' }, 'sans-connexion'));
connectFirestoreEmulator(anonyme, '127.0.0.1', 8085);
await denied(getDoc(doc(anonyme, 'trips/' + K + '/' + close)), 'visiteur sans connexion');
await denied(getDoc(doc(tel2.db, 'trips/rec_' + K + '/' + close)), 'recette d’un autre propriétaire');
await denied(getDoc(tel.d(close)), 'skipper d’un autre voyage');
console.log('B3 règles du skipper Google : OK');
process.exit(0);
