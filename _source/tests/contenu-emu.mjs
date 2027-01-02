/* L'Ionienne en base (3.0, ticket 440) sur un faux Firebase (émulateur), avec les règles firestore.rules en service.
   Voyage inventé. Vérifie que rien ne manque aux règles : le skipper écrit, un équipier ou un inconnu est refusé.
   Sommaire : K1 le skipper copie, change, range une photo et un geste · K2 refus pour l'équipier et l'inconnu
              · K3 deux skippers en même temps · K4 vitrine lue sans invitation. D'abord : conversion-emu.mjs (V1 à V6, 4.0).
   Lancer : npx firebase emulators:exec --project demo-ion27 "node _source/tests/contenu-emu.mjs" */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, getDocs, deleteDoc, updateDoc, collection, writeBatch, runTransaction } from 'firebase/firestore';
import { getAuth, signInAnonymously, connectAuthEmulator } from 'firebase/auth';
import { declarer } from './regles-emu.mjs';

if (spawnSync(process.execPath, [fileURLToPath(new URL('./conversion-emu.mjs', import.meta.url))], { stdio: 'inherit' }).status) process.exit(1);
const CI = createRequire(import.meta.url)('./contenu-invente.js');
const CVF = (() => { const b = {}; vm.createContext(b); vm.runInContext(readFileSync(new URL('../v3/contenu-format.js', import.meta.url), 'utf8') + ';globalThis.F={cvNeuf,cvChange,cvLire,cvJ,cvVisiteur}', b); return b.F; })();
const K = 'voyage-cont-' + Date.now(), B = 'trips/' + K, CODE = 'codeskipper-test'; await declarer(K);
let n = 0;
async function appli() {
  const app = initializeApp({ apiKey: 'fake-api-key', projectId: 'demo-ion27' }, 'k' + (n++)), db = getFirestore(app), auth = getAuth(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8085); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  await signInAnonymously(auth); return { db, uid: auth.currentUser.uid, at: p => doc(db, B + '/' + p) };
}
async function skipper(premier) { const x = await appli(); if (premier) await setDoc(x.at('meta/skkey'), { code: CODE }); await setDoc(x.at('skdev/' + x.uid), { code: CODE }); return x; }
const refuse = async (p, quoi) => { let e = null; try { await p; } catch (x) { e = x; } assert.ok(e, quoi + ' : accepté'); assert.equal(e.code, 'permission-denied', quoi); };
const X = CI.ctx(), neuf = CVF.cvNeuf(CI.contenu(), X, 1, 'revisiona1').doc, plat = v => JSON.parse(JSON.stringify(v));
const s1 = await skipper(true), s2 = await skipper(false), eq = await appli();

/* K1 : ce que la base rend repasse le filtre à l'identique (elle range les champs autrement) */
await setDoc(s1.at('voyage/contenu'), plat(neuf));
const lu = (await getDoc(eq.at('voyage/contenu'))).data(), r = CVF.cvLire(lu, X); assert.equal(r.erreur, undefined); assert.equal(CVF.cvJ(r.c), CVF.cvJ(neuf.c), 'changé par la base');
{ const b = writeBatch(s1.db); b.set(s1.at('prog/ile'), { short: 'Neuf', maj: 1 }, { merge: true }); b.set(s1.at('voyage/g-abcdefgh-123456'), { at: 1, nom: 'Île', e: [{ c: 'prog', id: 'ile', av: '', ap: '{"short":"Neuf"}' }] }); await b.commit(); }
await setDoc(s1.at('voyage/im-abcdefgh'), { img: 'data:image/jpeg;base64,' + 'A'.repeat(200000), at: 1 }); await setDoc(s1.at('voyage/ph-ile'), { im: 'im-abcdefgh', mot: '', o: '', maj: 1 });
assert.equal((await getDocs(collection(eq.db, B + '/voyage'))).size, 4, 'l\'équipage ne lit pas tout');
console.log('ok K1 le skipper copie, change et range');

/* K2 */
const inconnu = await appli();
for (const [qui, x] of [['équipier', eq], ['inconnu', inconnu]]) {
  for (const p of ['voyage/contenu', 'voyage/ph-ile', 'voyage/ph-autre', 'voyage/im-abcdefgh', 'voyage/g-abcdefgh-999999', 'voyage/fiche', 'prog/ile', 'days/a10']) await refuse(setDoc(x.at(p), { at: 1 }), qui + ' écrit ' + p);
  await refuse(updateDoc(x.at('voyage/contenu'), { rev: 'piratage1' }), qui + ' change'); await refuse(deleteDoc(x.at('voyage/contenu')), qui + ' efface'); await refuse(deleteDoc(x.at('voyage/g-abcdefgh-123456')), qui + ' efface un geste');
  const b = writeBatch(x.db); b.set(x.at('voyage/g-abcdefgh-999999'), { at: 1 }); await refuse(b.commit(), qui + ' en lot'); }
console.log('ok K2 équipier et inconnu refusés');

/* K3 : chacun relit avant d'écrire, comme S.contenu ; deux champs différents restent, le même champ est signalé */
const change = (x, ch, vu, v, rev) => runTransaction(x.db, async t => { const s = await t.get(x.at('voyage/contenu')), r = CVF.cvChange(s.data(), ch, vu, v, X, 2, rev); if (r.doc) t.set(x.at('voyage/contenu'), plat(r.doc)); return r; });
await Promise.all([change(s1, 'accueil.titre', 'Grand titre', 'Titre un', 'revisionb2'), change(s2, 'accueil.accroche', 'Accroche', 'Accroche deux', 'revisionc3')]);
const c = (await getDoc(s1.at('voyage/contenu'))).data().c; assert.equal(c.accueil.titre + '/' + c.accueil.accroche, 'Titre un/Accroche deux'); assert.equal((await change(s2, 'accueil.titre', 'Grand titre', 'Perdu', 'revisiond4')).erreur, 'change');
console.log('ok K3 deux skippers en même temps');

/* K4 : la vitrine porte le contenu, relisible sans invitation */
await setDoc(doc(s1.db, 'skippers/' + s1.uid), { k: K });
await setDoc(doc(s1.db, 'pub/vitrineessai' + K), plat({ prog: {}, days: {}, ideas: [], at: 1, kh: createHash('sha256').update(K).digest('hex'), voyage: CVF.cvVisiteur(c, 'revisionb2', X) }));
assert.equal(CVF.cvLire((await getDoc(doc(inconnu.db, 'pub/vitrineessai' + K))).data().voyage, X).erreur, undefined);
await refuse(updateDoc(doc(eq.db, 'pub/vitrineessai' + K), { voyage: null }), 'équipier change la vitrine');
console.log('ok K4 vitrine lue sans invitation'); process.exit(0);
