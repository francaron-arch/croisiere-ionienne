/* Test de bout en bout de la sauvegarde et de la restauration, sur un faux Firebase (émulateur)
   avec les vraies règles firestore.rules. Aucune donnée réelle.
     npx firebase emulators:exec --project demo-ion27 "node _source/tests/backup-emu.mjs"
   (firebase et firebase-tools installés par npm, NODE_PATH si besoin.) */
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, deleteDoc, getDocs, collection } from 'firebase/firestore';
import { getAuth, signInAnonymously, connectAuthEmulator } from 'firebase/auth';

const here = dirname(fileURLToPath(import.meta.url)), B = join(here, '..', 'backup');
const KEY = 'testvoyage123', CODE = 'codeskipper-test';
const tmp = mkdtempSync(join(tmpdir(), 'ion27bk-'));
const cfgFile = join(tmp, 'config.js');
writeFileSync(cfgFile, 'window.FIREBASE_CONFIG={apiKey:"fake-api-key",authDomain:"demo-ion27.firebaseapp.com",projectId:"demo-ion27",appId:"1:1:web:1"};');
const env = { ...process.env, CONFIG_JS: cfgFile, TRIP_KEY: KEY };

// 1. un voyage de test, écrit comme l'appli : skipper puis équipiers
const app = initializeApp({ apiKey: 'fake-api-key', projectId: 'demo-ion27' }, 'seed'), db = getFirestore(app), auth = getAuth(app);
connectFirestoreEmulator(db, '127.0.0.1', 8085); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
await signInAnonymously(auth);
const base = 'trips/' + KEY, uid = auth.currentUser.uid;
await setDoc(doc(db, base + '/meta/skkey'), { code: CODE });
await setDoc(doc(db, base + '/skdev/' + uid), { code: CODE });
await setDoc(doc(db, base + '/crew/paul'), { name: 'Paul Dupont-Secret' });
await setDoc(doc(db, base + '/crew/lea'), { name: 'Léa' });
await setDoc(doc(db, base + '/exp/e1'), { l: 'Courses', amt: 9000, payer: 'paul' });
await setDoc(doc(db, base + '/exp/e2'), { l: 'Gasoil', amt: 4000, payer: 'lea' });
await setDoc(doc(db, base + '/prog/kioni'), { tip: 'Bon plan' });
await setDoc(doc(db, base + '/news/n1'), { t: 'Annonce', at: 1 });

// 2. sauvegarde
const file = join(tmp, 'copie.json.gz');
const log = execFileSync('node', [join(B, 'backup.mjs'), file], { env, encoding: 'utf8' });
assert.match(log, /Éléments copiés : 6/);
assert.ok(!log.includes('Paul') && !log.includes('Léa') && !log.includes(KEY) && !log.includes('Courses'), 'données personnelles ou clé dans le journal : ' + log);
const saved = JSON.parse(gunzipSync(readFileSync(file))).data;
assert.equal(saved.exp.e1.amt, 9000); assert.equal(saved.crew.paul.name, 'Paul Dupont-Secret');

// 3. accident : une dépense effacée, une ajoutée, l'annonce effacée
await deleteDoc(doc(db, base + '/exp/e1'));
await setDoc(doc(db, base + '/exp/e3'), { l: 'Erreur', amt: 1, payer: 'lea' });
await deleteDoc(doc(db, base + '/news/n1'));

// 4. restauration de la caisse seule : e1 revient, e3 part, l'annonce reste effacée
const rlog = execFileSync('node', [join(B, 'restore.mjs'), file, 'exp'], { env, encoding: 'utf8' });
assert.match(rlog, /exp\s+2 remis, 1 retirés/);
const exp = (await getDocs(collection(db, base + '/exp'))).docs.map(d => d.id).sort();
assert.deepEqual(exp, ['e1', 'e2']);
assert.equal((await getDocs(collection(db, base + '/news'))).size, 0);

// 5. annonces (réservées au skipper) : refus sans code, réussite avec
assert.throws(() => execFileSync('node', [join(B, 'restore.mjs'), file, 'news'], { env, encoding: 'utf8', stdio: 'pipe' }));
execFileSync('node', [join(B, 'restore.mjs'), file, 'news'], { env: { ...env, SK_CODE: CODE }, encoding: 'utf8' });
assert.equal((await getDocs(collection(db, base + '/news'))).size, 1);

// 6. mauvaise clé : la sauvegarde échoue (aucune donnée lue) au lieu de produire une copie vide
assert.throws(() => execFileSync('node', [join(B, 'backup.mjs'), join(tmp, 'vide.json.gz')], { env: { ...env, TRIP_KEY: 'mauvaisecle' }, stdio: 'pipe' }));

console.log('✓ B1 sauvegarde, journal sans données personnelles, restauration partielle, annonces avec code skipper, mauvaise clé');
process.exit(0);
