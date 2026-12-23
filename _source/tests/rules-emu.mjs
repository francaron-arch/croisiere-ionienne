/* Qui a le droit de faire quoi : les règles firestore.rules sur un faux Firebase (émulateur).
   Aucune donnée réelle. Complète owner-emu.mjs (skipper Google) par les interdictions de base.
   Lancé par owner-emu.mjs, qui l'importe : la chaîne de contrôle le joue donc avec lui.
     npm run test:rules */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, collection, doc, setDoc, getDoc, getDocs, deleteDoc } from 'firebase/firestore';
import { getAuth, signInAnonymously, connectAuthEmulator } from 'firebase/auth';

const K = 'voyage-regles-' + Date.now(), CODE = 'codeskipper-test', base = 'trips/' + K;
let n = 0;
async function device(signIn = true) {
  const app = initializeApp({ apiKey: 'fake-api-key', projectId: 'demo-ion27' }, 'r' + (n++));
  const db = getFirestore(app), auth = getAuth(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8085); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  if (signIn) await signInAnonymously(auth);
  return { db, get uid() { return auth.currentUser.uid; } };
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
await denied(getDoc(at(eq, base + '/meta/skkey')), 'lecture du code skipper');
await denied(setDoc(at(eq, base + '/meta/skkey'), { code: 'un-autre-code-123' }), 'remplacement du code skipper');
await denied(setDoc(at(eq, base + '/skdev/' + eq.uid), { code: 'mauvais-code-123' }), 'mauvais code');
await denied(getDoc(at(eq, base + '/skdev/' + sk.uid)), 'lecture de l’appareil du skipper');
await denied(getDoc(at(out, base + '/bring/b1')), 'lecture sans connexion');
await denied(setDoc(at(out, base + '/bring/b2'), { t: 'x' }), 'écriture sans connexion');

// Le skipper coupe son lien visiteur.
await deleteDoc(at(sk, pub));
console.log('B4 règles de base et vitrines : OK');
