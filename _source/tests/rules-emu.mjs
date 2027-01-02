/* Qui a le droit de faire quoi : les règles firestore.rules sur un faux Firebase (émulateur).
   Aucune donnée réelle. Complète owner-emu.mjs (skipper Google) par les interdictions de base.
   Lancé par owner-emu.mjs, qui l'importe : la chaîne de contrôle le joue donc avec lui.
     npm run test:rules */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, collection, doc, setDoc, getDoc, getDocs, deleteDoc, updateDoc, increment, deleteField } from 'firebase/firestore';
import { getAuth, signInAnonymously, connectAuthEmulator, GoogleAuthProvider, linkWithCredential } from 'firebase/auth';
import { modele, poser, declarer, toutOuvrir } from './regles-emu.mjs';

const K = 'voyage-regles-' + Date.now(), CODE = 'codeskipper-test', base = 'trips/' + K;
await declarer(K);
let n = 0;
async function device(signIn = true) {
  const app = initializeApp({ apiKey: 'fake-api-key', projectId: 'demo-ion27' }, 'r' + (n++));
  const db = getFirestore(app), auth = getAuth(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8085); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  if (signIn) await signInAnonymously(auth);
  return { db, auth, get uid() { return auth.currentUser.uid; } };
}
const denied = (p, what) => assert.rejects(p, /permission|PERMISSION/, what + ' aurait dû être refusé');
const at = (x, p) => doc(x.db, p);

const sk = await device(), eq = await device(), out = await device(false);
await setDoc(at(sk, base + '/meta/skkey'), { code: CODE });
await setDoc(at(sk, base + '/skdev/' + sk.uid), { code: CODE });
await setDoc(at(sk, 'skippers/' + sk.uid), { k: K });
const pub = 'pub/vitrine-' + K, kh = createHash('sha256').update(K).digest('hex');
await setDoc(at(sk, pub), { kh, at: 1 });

// La vitrine : lisible avec son lien, sans connexion ; jamais listable.
assert.ok((await getDoc(at(out, pub))).exists(), 'vitrine illisible avec son lien');
await denied(getDocs(collection(out.db, 'pub')), 'liste des vitrines sans connexion');
await denied(getDocs(collection(eq.db, 'pub')), 'liste des vitrines par un équipier');
await denied(getDocs(collection(sk.db, 'pub')), 'liste des vitrines par le skipper');
await denied(setDoc(at(eq, pub), { kh, at: 2 }), 'vitrine écrasée par un équipier');
await denied(deleteDoc(at(eq, pub)), 'vitrine supprimée par un équipier');

// Les voyages ne se listent pas : sans la clé du lien, on ne trouve rien.
await denied(getDocs(collection(eq.db, 'trips')), 'liste des voyages');
await denied(getDocs(collection(eq.db, 'skippers')), 'liste des skippers');

// Équipier : listes ouvertes oui ; programme, annonces et secrets non.
await setDoc(at(eq, base + '/bring/b1'), { t: 'Masque', at: 1 });
await getDocs(collection(eq.db, base + '/bring'));
for (const c of ['prog', 'days', 'news']) await denied(setDoc(at(eq, base + '/' + c + '/x'), { t: 'x' }), 'écriture de ' + c + ' par un équipier');
// lien visiteur (#157) : ni créé, ni changé, ni supprimé par un équipier, en vrai comme en recette ; lisible par lui
for (const b of [base, 'trips/rec_' + K]) {
  const c = b + '/conf/pub';
  await denied(setDoc(at(eq, c), { vk: 'pirate' }), 'lien visiteur créé par un équipier dans ' + b);
  if (b !== base) { await setDoc(at(sk, b + '/meta/skkey'), { code: CODE }); await setDoc(at(sk, b + '/skdev/' + sk.uid), { code: CODE }); }
  await setDoc(at(sk, c), { vk: 'vitrine' }); await setDoc(at(sk, c), { off: true }, { merge: true });
  await denied(setDoc(at(eq, c), { vk: 'pirate' }), 'lien visiteur remplacé par un équipier dans ' + b);
  await denied(setDoc(at(eq, c), { off: false }, { merge: true }), 'lien visiteur rouvert par un équipier dans ' + b);
  await denied(deleteDoc(at(eq, c)), 'lien visiteur supprimé par un équipier dans ' + b);
  assert.deepEqual((await getDoc(at(eq, c))).data(), { vk: 'vitrine', off: true });
  await getDocs(collection(eq.db, b + '/conf'));
  await denied(getDoc(at(out, c)), 'lien visiteur lu sans connexion'); await denied(setDoc(at(out, c), { vk: 'x' }), 'lien visiteur écrit sans connexion');
}
// Recette (#31) : son skipper publie sa propre vitrine, avec l'empreinte de rec_<clé>, et ne peut pas écraser la vraie.
{
  const r = 'rec_' + K, rkh = createHash('sha256').update(r).digest('hex');
  await setDoc(at(sk, 'skippers/' + sk.uid), { k: r });
  await setDoc(at(sk, 'pub/recette-' + K), { kh: rkh, at: 1 });
  await denied(setDoc(at(sk, pub), { kh: rkh, at: 2 }), 'vraie vitrine écrasée par la recette');
  await denied(setDoc(at(sk, 'pub/recette2-' + K), { kh, at: 1 }), 'vitrine de recette avec l’empreinte sans rec_');
  await setDoc(at(sk, 'skippers/' + sk.uid), { k: K });
}
await denied(getDoc(at(eq, base + '/meta/skkey')), 'lecture du code skipper');
await denied(setDoc(at(eq, base + '/meta/skkey'), { code: 'un-autre-code-123' }), 'remplacement du code skipper');
await denied(setDoc(at(eq, base + '/skdev/' + eq.uid), { code: 'mauvais-code-123' }), 'mauvais code');
await denied(getDoc(at(eq, base + '/skdev/' + sk.uid)), 'lecture de l’appareil du skipper');
await denied(getDoc(at(out, base + '/bring/b1')), 'lecture sans connexion');
await denied(setDoc(at(out, base + '/bring/b2'), { t: 'x' }), 'écriture sans connexion');

// Le skipper coupe son lien visiteur.
await deleteDoc(at(sk, pub));
console.log('B4 règles de base et vitrines : OK');

/* B7 : mesure d'usage. On ajoute 1, on ne lit pas, on ne baisse pas, dans une vraie semaine encore ouverte. */
{
  const jour = n => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7 + n); return d.toISOString().slice(0, 10); };
  const GESTES = 'ouverte icone journee escale meteo sac idee idee_ok explorer recherche vote apporte resas carnet equipage quiz quiz_ok annonce position lien revenu jours3 hors_reseau v2 voyage bateau budget rythme eau feuille liste gmaps photo'.split(' ');
  const u = (x, sem, k = K) => at(x, 'trips/' + k + '/usage/' + sem), L = jour(0), eq2 = await device();
  const plus = (x, sem, g, n = 1, k = K) => setDoc(u(x, sem, k), { [g]: increment(n) }, { merge: true });
  await Promise.all([plus(eq, L, 'ouverte'), plus(eq2, L, 'ouverte')]); // deux téléphones créent la fiche en même temps
  for (const g of GESTES) await plus(eq, L, g);
  await plus(eq2, L, 'sac'); await plus(eq, L, 'sac', 1, 'rec_' + K);
  await plus(eq, L, 'sac', 0);
  for (const [g, n] of [['sac', 2], ['sac', -1], ['sac', 0.5], ['autre', 1]]) await denied(plus(eq, L, g, n), 'ajout de ' + n + ' à ' + g);
  await denied(updateDoc(u(eq, L), { sac: deleteField() }), 'nombre retiré');
  await denied(updateDoc(u(eq, L), { sac: 'x' }), 'texte à la place d’un nombre');
  await denied(setDoc(u(eq, L), { sac: 3 }), 'fiche remplacée');
  for (const x of [eq, sk]) { await denied(getDoc(u(x, L)), 'lecture des totaux'); await denied(getDocs(collection(x.db, base + '/usage')), 'liste des totaux'); await denied(deleteDoc(u(x, L)), 'totaux effacés'); }
  await denied(plus(out, L, 'sac'), 'ajout sans connexion');
  // avant tout ajout à la semaine d'avant : ouverte (lundi à mercredi), la fiche existerait à 1 et « 2 » serait un ajout permis
  await denied(setDoc(u(eq, jour(-7)), { sac: 2 }), 'création à 2');
  // semaine d'avant : acceptée jusqu'au mercredi soir compris, close dès le jeudi 0 h UTC
  const ouverte = (new Date().getUTCDay() + 6) % 7 < 3;
  await (ouverte ? plus(eq, jour(-7), 'sac') : denied(plus(eq, jour(-7), 'sac'), 'semaine close'));
  for (const [sem, q] of [[jour(-14), 'semaine close'], [jour(7), 'semaine future'], [jour(1), 'mardi'], ['2026-02-30', 'date impossible'], ['2026-13-01', 'mois impossible'], [L + 'x', 'nom inconnu'], ['total', 'nom libre']])
    await denied(plus(eq, sem, 'sac'), q);
  await denied(plus(eq, L, 'sac', 1, 'invente-usage'), 'voyage non déclaré');
  /* #276 : fiche pleine (les 33 noms), la limite de calculs d'une règle tient pour chacun d'eux */
  const P = 'rec_' + K; // fiche remplie comme le fait l'appli : un nom par envoi
  for (const g of GESTES) await plus(eq, L, g, 1, P);
  await denied(plus(eq, L, 'photo', 2, P), 'ajout de 2 sur une fiche pleine');
  await denied(updateDoc(u(eq, L, P), { photo: deleteField() }), 'dernier nom retiré');
  await denied(updateDoc(u(eq, L, P), { v2: 1.5 }), 'nombre à virgule');
  await denied(updateDoc(u(eq, L, P), { photo: 9 }), 'saut d’un nombre');
  /* le même nombre écrit avec une virgule (5 → 5.0) ne doit pas bloquer les ajouts suivants */
  await updateDoc(u(eq, L, P), { eau: increment(-0) }); // -0 : envoyé comme nombre à virgule
  await plus(eq, L, 'eau', 1, P); await plus(eq, L, 'sac', 1, P);
  /* un téléphone pas à jour envoie un ancien nom sur une fiche qui porte les nouveaux */
  await plus(eq2, L, 'lien', 1, P);
  console.log('B7 totaux d’usage : OK');
}

/* B5 : on n'écrit que dans les voyages déclarés (empreinte de la clé). */
await assert.rejects(poser(modele), /refusées/, 'le modèle non rempli doit être refusé : collé par erreur, il ne change rien');
// un inconnu invente un voyage : aucune des portes d'entrée ne s'ouvre, même avec un compte Google
const X = 'invente-' + Date.now(), inc = await device();
await linkWithCredential(inc.auth.currentUser, GoogleAuthProvider.credential(JSON.stringify({ sub: 'g-inconnu', email: 'inconnu@example.com', email_verified: true })));
await inc.auth.currentUser.getIdToken(true);
for (const k of [X, 'rec_' + X, 'rec_essai-' + X, K + 'x', K.toUpperCase(), 'rec_rec_' + K]) {
  const t = 'trips/' + k;
  await denied(setDoc(at(inc, t + '/bring/b1'), { t: 'x' }), 'liste dans ' + k);
  await denied(setDoc(at(inc, t + '/notes/x_kioni'), { s: 'kioni', by: 'x', t: 'x' }), 'note dans ' + k);
  await denied(setDoc(at(inc, t + '/nimporte/quoi'), { t: 'x' }), 'dossier inventé dans ' + k);
  await denied(setDoc(at(inc, t + '/meta/skkey'), { code: CODE }), 'code skipper dans ' + k);
  await denied(setDoc(at(inc, t + '/meta/owner'), { uid: inc.uid }), 'propriétaire de ' + k);
  await denied(setDoc(at(inc, t + '/skdev/' + inc.uid), { code: CODE }), 'appareil skipper dans ' + k);
}
await denied(setDoc(at(inc, 'skippers/' + inc.uid), { k: X }), 'fiche skipper d’un voyage inventé');
await denied(setDoc(at(inc, 'pub/x'), { kh: createHash('sha256').update(X).digest('hex') }), 'vitrine d’un voyage inventé');
// le voyage déclaré et sa recette acceptent l'équipage : ajouter, modifier, supprimer, remettre
for (const b of [base, 'trips/rec_' + K]) {
  const d = at(eq, b + '/shop/s1');
  // notes d'équipage (#144) : dossier ouvert à l'équipage connecté, sans règle à part
  const n = at(eq, b + '/notes/paul_kioni'); await setDoc(n, { s: 'kioni', by: 'paul', t: 'Tôt', at: 1 }); await getDoc(n); await deleteDoc(n);
  await setDoc(d, { t: 'Eau', at: 1 }); await setDoc(d, { t: 'Eau x2' }, { merge: true }); await deleteDoc(d); await setDoc(d, { t: 'Eau', at: 2 });
}
// remarques sur l'appli (#508) : on les dépose, personne ne les relit ni n'y touche depuis l'appli
for (const b of [base, 'trips/rec_' + K]) {
  const r = { kind: 'souci', t: 'La carte est vide', by: 'paul', at: 1 };
  await setDoc(at(eq, b + '/retours/r1'), r); await setDoc(at(sk, b + '/retours/r2'), r);
  await assert.doesNotReject(setDoc(at(eq, b + '/retours/r1'), r), 'le même envoi rejoué doit passer');
  for (const [who, qui] of [[eq, 'un équipier'], [sk, 'le skipper']]) {
    await denied(getDoc(at(who, b + '/retours/r1')), 'remarque lue par ' + qui);
    await denied(getDocs(collection(who.db, b + '/retours')), 'remarques listées par ' + qui);
    await denied(setDoc(at(who, b + '/retours/r1'), { ...r, t: 'autre' }), 'remarque remplacée par ' + qui);
    await denied(updateDoc(at(who, b + '/retours/r1'), { log: 'ajouté' }), 'remarque complétée par ' + qui);
    await denied(setDoc(at(who, b + '/retours/r1'), { t: r.t }), 'remarque amputée par ' + qui);
    await denied(deleteDoc(at(who, b + '/retours/r1')), 'remarque effacée par ' + qui);
  }
  await denied(getDoc(at(eq, b + '/retours/r1/sous/x')), 'sous-dossier d’une remarque');
  await denied(setDoc(at(out, b + '/retours/r3'), r), 'remarque sans connexion');
}
console.log('B508 remarques en dépôt seul : OK');
// voyage retiré de la liste : il reste lisible, personne n'y écrit plus, pas même son skipper
await declarer(X);
assert.ok((await getDoc(at(eq, base + '/shop/s1'))).exists(), 'voyage non déclaré illisible');
await denied(setDoc(at(eq, base + '/shop/s2'), { t: 'x' }), 'équipier dans un voyage non déclaré');
await denied(setDoc(at(sk, base + '/news/n1'), { t: 'x' }), 'skipper dans un voyage non déclaré');
await denied(setDoc(at(eq, base + '/retours/r4'), { t: 'x' }), 'remarque dans un voyage non déclaré');
await denied(setDoc(at(sk, pub), { kh, at: 3 }), 'vitrine d’un voyage non déclaré');
await setDoc(at(inc, 'trips/' + X + '/bring/b1'), { t: 'x' });
// retour arrière : tout remarche comme avant, sans ouvrir ce qui était déjà fermé
await toutOuvrir();
await setDoc(at(eq, base + '/shop/s2'), { t: 'x' }); await setDoc(at(sk, base + '/news/n1'), { t: 'x' });
await denied(setDoc(at(eq, base + '/news/n2'), { t: 'x' }), 'annonce par un équipier après retour arrière');
console.log('B5 voyages déclarés : OK');
