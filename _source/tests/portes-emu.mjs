/* Entrée avec Google (#535) : les règles portes/, comptes/ et demandes/, sur le faux Firebase. Aucune donnée réelle.
     npx firebase emulators:exec --project demo-ion27 "node _source/tests/portes-emu.mjs"
   Sommaire : B535a sans porte rien ne change · B535b inscription · B535c porte « on » · B535d couper et retirer
   · B535e désactiver · B535f comptes et demandes · la porte de la recette ne ferme pas la vraie croisière. */
import assert from 'node:assert/strict';
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, getDocs, collection, deleteDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { getAuth, signInAnonymously, connectAuthEmulator, GoogleAuthProvider, linkWithCredential } from 'firebase/auth';
import { createHash } from 'node:crypto';
import { declarer } from './regles-emu.mjs';

const K = 'voyage-porte-' + Date.now(), CODE = 'codeskipper-test', base = 'trips/' + K, porte = 'portes/' + K;
const sha = t => createHash('sha256').update(t).digest('hex');
await declarer(K);
let n = 0;
async function device() {
  const app = initializeApp({ apiKey: 'fake-api-key', projectId: 'demo-ion27' }, 'p' + (n++));
  const db = getFirestore(app), auth = getAuth(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8085); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  await signInAnonymously(auth);
  return { db, auth, get uid() { return auth.currentUser.uid; }, d: p => doc(db, p), c: p => collection(db, p) };
}
const google = async (who, sub) => { await linkWithCredential(who.auth.currentUser, GoogleAuthProvider.credential(JSON.stringify({ sub, email: sub + '@example.com', email_verified: true }))); await who.auth.currentUser.getIdToken(true); };
const denied = async (p, what) => { await assert.rejects(p, /permission|PERMISSION/, what + ' aurait dû être refusé'); };
const fiche = (mel, i, n) => ({ a: mel + '@example.com', at: serverTimestamp(), i, ...(n === undefined ? {} : { n }) });
const inscrire = (who, mel, i) => setDoc(who.d(porte + '/membres/' + who.uid), fiche(mel, i, 'x'));
const lit = who => getDoc(who.d(base + '/crew/a'));
const ecrit = who => setDoc(who.d(base + '/ideas/i-' + who.uid), { t: 'x', at: 1 });

const sk = await device();
await setDoc(sk.d(base + '/meta/skkey'), { code: CODE });
await setDoc(sk.d(base + '/skdev/' + sk.uid), { code: CODE });
await google(sk, 'g-skipper-' + K);
await setDoc(sk.d(base + '/meta/owner'), { uid: sk.uid });
await setDoc(sk.d(base + '/crew/a'), { name: 'A' });

// B535a : sans porte, l'appli d'aujourd'hui (anonyme) lit et écrit comme avant
const vieux = await device();
await lit(vieux); await ecrit(vieux);
assert.equal((await getDoc(vieux.d(porte))).exists(), false);
await denied(setDoc(vieux.d(porte), { etat: 'on' }), 'porte posée par un anonyme');
const camille = await device(); await google(camille, 'camille-' + K);
const mc = 'camille-' + K;
await denied(inscrire(camille, mc, ''), 'inscription sans porte');
await denied(setDoc(camille.d(porte), { etat: 'on' }), 'porte posée par un autre que le propriétaire');
await denied(setDoc(sk.d(porte), { etat: 'ouverte' }), 'état inconnu');

// B535b : « prepare » : on s'inscrit, rien n'est exigé
await setDoc(sk.d(porte), { etat: 'prepare' });
await denied(inscrire(camille, mc, ''), 'inscription sans code enregistré');
await setDoc(sk.d(porte + '/prive/code'), { code: '' });
await denied(getDoc(vieux.d(porte + '/prive/code')), 'code lu avec la clé seule');
await denied(setDoc(vieux.d(porte + '/membres/' + vieux.uid), fiche('faux', '')), 'inscription anonyme');
await denied(inscrire(camille, 'autre', ''), "inscription sous l'adresse d'un autre");
await inscrire(camille, mc, '');
await getDoc(camille.d(porte + '/prive/code'));
await setDoc(camille.d(porte + '/membres/' + camille.uid), { n: 'Camille' }, { merge: true });
await denied(setDoc(camille.d(porte + '/membres/' + camille.uid), { i: 'z' }, { merge: true }), 'code changé après coup');
await denied(getDocs(camille.c(porte + '/membres')), 'liste des inscrits par un membre');
assert.equal((await getDocs(sk.c(porte + '/membres'))).size, 1);
await lit(vieux); await ecrit(vieux);

// B535c : « on » : seuls le propriétaire et les inscrits passent
await setDoc(sk.d(porte), { etat: 'on' });
assert.equal((await getDoc(vieux.d(porte))).data().etat, 'on');
await denied(lit(vieux), 'lecture anonyme, porte on');
await denied(ecrit(vieux), 'écriture anonyme, porte on');
await denied(getDocs(vieux.c(base + '/prog')), 'programme, porte on');
const nina = await device(); await google(nina, 'nina-' + K);
await denied(lit(nina), 'Google sans inscription');
await lit(camille); await ecrit(camille); await lit(sk); await ecrit(sk);
const b = writeBatch(camille.db); for (let i = 0; i < 12; i++) b.set(camille.d(base + '/bring/l' + i), { t: 'x', at: i }); await b.commit();

/* La recette a sa propre porte (clé « rec_ ») : allumée, elle ne ferme rien à la vraie croisière, et inversement. */
{ const R = K + '-r', sr = await device(); await declarer(K, R);
  const k2 = 'trips/' + R, kr = 'trips/rec_' + R;
  await setDoc(sr.d(kr + '/meta/skkey'), { code: CODE }); await setDoc(sr.d(kr + '/skdev/' + sr.uid), { code: CODE }); await google(sr, 'g-recette-' + K);
  await setDoc(sr.d(kr + '/meta/owner'), { uid: sr.uid }); await setDoc(sr.d('portes/rec_' + R), { etat: 'on' });
  await denied(getDoc(vieux.d(kr + '/crew/a')), 'recette, porte on');
  await getDoc(vieux.d(k2 + '/crew/a')); await setDoc(vieux.d(k2 + '/ideas/i-' + vieux.uid), { t: 'x', at: 1 }); }

// B535d : couper le lien, puis retirer
await setDoc(sk.d(porte + '/prive/code'), { code: 'neuf123' });
await denied(inscrire(nina, 'nina-' + K, ''), 'ancien lien après coupure');
await lit(camille); // les inscrits restent
await inscrire(nina, 'nina-' + K, 'neuf123'); await lit(nina);
const h = sha(mc + '@example.com');
const r = writeBatch(sk.db); r.delete(sk.d(porte + '/membres/' + camille.uid)); r.set(sk.d(porte + '/bannis/' + h), { at: 1 }); await r.commit();
await denied(lit(camille), 'retiré');
await denied(ecrit(camille), 'retiré qui écrit');
await denied(inscrire(camille, mc, 'neuf123'), 'retiré qui revient, même avec le bon code');
await getDoc(camille.d(porte + '/bannis/' + h));
await denied(deleteDoc(camille.d(porte + '/bannis/' + h)), 'se débannir');
await denied(getDoc(nina.d(porte + '/bannis/' + h)), 'lire le retrait d’un autre');

// B535e : éteindre : comme avant
await setDoc(sk.d(porte), { etat: 'off' });
await lit(vieux); await ecrit(vieux);

// B535f : mes croisières, et les demandes d'un voyage passé
const compte = who => who.d('comptes/' + who.uid + '/voyages/' + K);
await setDoc(compte(nina), { at: serverTimestamp() });
assert.equal((await getDocs(nina.c('comptes/' + nina.uid + '/voyages'))).size, 1);
await denied(getDocs(camille.c('comptes/' + nina.uid + '/voyages')), "croisières d'un autre");
await denied(setDoc(compte(camille), { at: serverTimestamp() }), 'croisière notée par un retiré');
await denied(setDoc(nina.d('comptes/' + nina.uid + '/voyages/inventee'), { at: serverTimestamp() }), 'croisière non déclarée');
await setDoc(sk.d('skippers/' + sk.uid), { k: K });
const V = 'v-porte-' + Date.now(), dem = who => sha(who + '-' + K + '@example.com');
await setDoc(sk.d('voyages/' + V), { proprio: sk.uid, etat: 'import' });
const dn = nina.d('voyages/' + V + '/demandes/' + dem('nina'));
await denied(setDoc(dn, { a: 'nina-' + K + '@example.com', n: 'Nina' }), 'demande sur un voyage pas prêt');
await setDoc(sk.d('voyages/' + V), { proprio: sk.uid, etat: 'complet' });
await denied(setDoc(nina.d('voyages/inconnu/demandes/' + dem('nina')), { a: 'nina-' + K + '@example.com' }), 'demande sur un voyage qui n’existe pas');
await denied(setDoc(dn, { a: 'autre@example.com' }), 'demande sous une autre adresse');
await denied(setDoc(dn, { a: 'nina-' + K + '@example.com', ok: true }), 'champ en plus');
await setDoc(dn, { a: 'nina-' + K + '@example.com', n: 'Nina' });
await getDoc(dn);
await denied(setDoc(dn, { a: 'nina-' + K + '@example.com', n: 'N2' }), 'demande réécrite');
await denied(deleteDoc(dn), 'demande effacée par son auteur');
await denied(getDocs(camille.c('voyages/' + V + '/demandes')), 'liste des demandes par un autre');
await denied(getDoc(nina.d('voyages/' + V + '/jours/j1')), 'voyage lu sur simple demande');
assert.equal((await getDocs(sk.c('voyages/' + V + '/demandes'))).size, 1);
await deleteDoc(sk.d('voyages/' + V + '/demandes/' + dem('nina')));
console.log('B535 entrée avec Google : OK');
process.exit(0);
