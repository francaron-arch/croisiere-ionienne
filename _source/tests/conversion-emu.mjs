/* Voyage converti (4.0, #574) sur un faux Firebase (émulateur), avec les règles firestore.rules en service. C'est l'appli elle-même
   (S de _source/v3/fb/entree.js) qui écrit. Comptes, voyage et images inventés.
   Sommaire : V1 règles d'avant : la conversion s'arrête avant d'écrire · V2 photos relues, contenu et original en une fois, annulation
              · V3 qui lit et écrit les photos · V4 droit de créer un voyage : accepté et refusé · V5 photos du lien des proches.
   Lancé par contenu-emu.mjs (même machine d'essais). Seul : npx firebase emulators:exec --project demo-ion27 "node _source/tests/conversion-emu.mjs" */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { initializeApp, getApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, getDocs, deleteDoc, collection, serverTimestamp } from 'firebase/firestore';
import { getAuth, signInAnonymously, connectAuthEmulator, GoogleAuthProvider, linkWithCredential } from 'firebase/auth';
import { declarer, poser, modele } from './regles-emu.mjs';

const CI = createRequire(import.meta.url)('./contenu-invente.js'), { empreinte, remplir } = createRequire(import.meta.url)('../scripts/regles/regles.js');
const F = (() => { const b = { Intl }; vm.createContext(b); vm.runInContext(readFileSync(new URL('../v3/contenu-format.js', import.meta.url), 'utf8') + ';globalThis.F={cvNeuf,cvConvertit,cvDepuis,cvLire,cvCtxLibre,cvJ,cvDepart}', b); return b.F; })();
const T = Date.now().toString(36), K = 'conversion-' + T, CODE = 'codeskipper-test', sha = x => createHash('sha256').update(x).digest('hex'), plat = v => JSON.parse(JSON.stringify(v));
const CFG = { apiKey: 'fake-api-key', projectId: 'demo-ion27' }, EMU = { host: '127.0.0.1', fs: 8085, auth: 9099 };
const gcred = sub => GoogleAuthProvider.credential(JSON.stringify({ sub, email: sub + '@example.com', email_verified: true }));
const refuse = async (p, quoi) => { let e = null; try { await p; } catch (x) { e = x; } assert.ok(e, quoi + ' : accepté'); assert.equal(e.code, 'permission-denied', quoi); };
let n = 0;
async function compte(google) { const app = initializeApp(CFG, 'c' + (n++)), db = getFirestore(app), auth = getAuth(app); connectFirestoreEmulator(db, EMU.host, EMU.fs); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  await signInAnonymously(auth); if (google) { await linkWithCredential(auth.currentUser, gcred(google + T)); await auth.currentUser.getIdToken(true); } return { db, uid: auth.currentUser.uid, at: p => doc(db, p) }; }
const JPG = c => 'data:image/jpeg;base64,' + c.repeat(120000);

/* V1 : les règles en service avant la 4.0 ne connaissent pas createurs/ : l'appli le voit avant la première photo */
const avant = modele.replace(/\n {4}match \/createurs\/\{uid\} \{[\s\S]*?\n {4}\}\n/, '\n'); assert.notEqual(avant, modele, 'bloc createurs introuvable');
await poser(remplir(avant, [await empreinte(K)]));
const { makeFire } = await import('../v3/fb/entree.js'), S = await makeFire(CFG, K, EMU), db = getFirestore(getApp()), at = p => doc(db, p), auth = getAuth(getApp()), B = 'trips/' + K;
await linkWithCredential(auth.currentUser, gcred('sk-' + T)); await auth.currentUser.getIdToken(true);
await setDoc(at(B + '/meta/skkey'), { code: CODE }); await setDoc(at(B + '/skdev/' + S.uid), { code: CODE }); await setDoc(at(B + '/meta/owner'), { uid: S.uid });
assert.equal(await S.createur(), false, 'V1 : règles d\'avant prises pour les nouvelles');
await declarer(K); assert.equal(await S.createur(), true, 'V1 : nouvelles règles pas reconnues'); console.log('ok V1 règles d\'avant reconnues');

/* V2 */
const X = CI.ctx(), c = CI.contenu(), im = JPG('A'), id = sha(im).slice(0, 24), pt = [{ la: 1, lo: 2 }, { la: 1.1, lo: 2.1 }];
const plus = { traces: Object.fromEntries(X.traces.map(k => [k, pt])), photos: Object.fromEntries(X.photos.map(k => [k, id])), vol: { de: 'Ici', vers: 'Là', a: pt[0], b: pt[1], dit: '' }, bateau: 'Inventé' };
await setDoc(at(B + '/voyage/contenu'), plat(F.cvNeuf(c, X, 1, 'revisiona1').doc)); const original = (await getDoc(at(B + '/voyage/contenu'))).data();
assert.equal(await S.photoPose(id, im), true); assert.equal(await S.photoPose(id, im), true, 'V2 : photo déjà là'); assert.equal((await S.photo(id)).img, im); assert.equal(await S.photo('0'.repeat(24)), null);
await assert.rejects(S.photoPose('1'.repeat(24), JPG('A') + 'A'.repeat(230000)), e => e.code === 'permission-denied', 'V2 : photo trop lourde');
const r = await S.contenu(d => plat(F.cvConvertit(d, c, plus, X, 2, 'revisionb2')), { avant: true }); assert.equal(r.doc.format, 2);
const d2 = (await getDoc(at(B + '/voyage/contenu'))).data(), a2 = (await getDoc(at(B + '/voyage/avant'))).data(); assert.equal(F.cvLire(d2, F.cvCtxLibre(d2, X.id)).erreur, undefined); assert.equal(F.cvJ(a2.doc), F.cvJ(original), 'V2 : original pas gardé');
assert.equal((await S.contenu(d => F.cvConvertit(d, c, plus, X, 3, 'revisionc3'), { avant: true })).erreur, 'deja', 'V2 : converti deux fois');
await S.contenu((d, a) => ({ doc: a.doc, avant: null }), { avant: true }); assert.equal(F.cvJ((await getDoc(at(B + '/voyage/contenu'))).data()), F.cvJ(original), 'V2 : annulation'); assert.ok(!(await getDoc(at(B + '/voyage/avant'))).exists());
await S.contenu(() => ({ ote: true, avant: null }), { avant: true }); assert.ok(!(await getDoc(at(B + '/voyage/contenu'))).exists(), 'V2 : contenu ôté'); console.log('ok V2 conversion et annulation');

/* V3 */
const eq = await compte(), autre = await compte('autre-'), ph = B + '/photos/' + id;
assert.equal((await getDoc(eq.at(ph))).data().img, im, 'V3 : l\'équipage ne lit pas'); for (const x of [eq, autre]) { await refuse(setDoc(x.at(ph), { img: im, at: 1 }), 'V3 : écrite'); await refuse(deleteDoc(x.at(ph)), 'V3 : effacée'); }
for (const [v, quoi] of [[{ img: 'data:image/svg+xml;base64,AAAA', at: 1 }, 'SVG'], [{ img: im, at: 1, x: 1 }, 'champ en plus'], [{ img: im }, 'sans date'], [{ img: 3, at: 1 }, 'pas un texte']]) await refuse(setDoc(at(B + '/photos/essai'), v), 'V3 : ' + quoi);
await refuse(setDoc(at(B + '/photos/a.b'), { img: im, at: 1 }), 'V3 : identifiant hors forme'); console.log('ok V3 photos : l\'équipage lit, le skipper seul écrit');

/* V4 */
const cre = x => 'createurs/' + x, moi = { at: serverTimestamp() }, dec = u => ({ p: u, at: serverTimestamp() });
await refuse(setDoc(eq.at(cre(eq.uid)), moi), 'V4 : anonyme'); await refuse(setDoc(autre.at(cre(autre.uid)), moi), 'V4 : pas chef'); await refuse(setDoc(at(cre(S.uid)), moi), 'V4 : sans fiche skippers');
await refuse(getDoc(autre.at(cre(S.uid))), 'V4 : fiche d\'un autre lue'); await refuse(getDocs(collection(db, 'createurs')), 'V4 : listée');
await setDoc(at('skippers/' + S.uid), { k: K }); await refuse(setDoc(at(cre(autre.uid)), moi), 'V4 : pour un autre'); await refuse(setDoc(at(cre(S.uid)), { at: 5 }), 'V4 : date inventée'); await refuse(setDoc(autre.at('declares/' + sha('x' + T)), dec(autre.uid)), 'V4 : déclaré par un inconnu');
const res = { voy: 'vinvente', nom: 'Tour inventé', jours: [{ id: 'j01', le: '2031-05-31' }, { id: 'j02', le: '2031-06-01' }], base: { id: 'base', la: 1, lo: 2, nom: 'Port Inventé', court: 'Port' }, depart: '2031-05-31T12:00', retour: '2031-06-01T18:00', fuseau: 'Europe/Paris', decalage: '+02:00' };
const vide = plat(F.cvNeuf(F.cvDepart(res), F.cvCtxLibre({ voy: res.voy, c: F.cvDepart(res) }), 1, 'revision01').doc), cle = p => (p + T + 'a'.repeat(24)).slice(0, 24), k2 = cle('deux'), k3 = cle('trois');
assert.equal(await S.creerVoyage(k2, cle('s'), vide), true); assert.ok((await getDoc(at(cre(S.uid)))).exists(), 'V4 : droit pas posé'); await refuse(deleteDoc(at(cre(S.uid))), 'V4 : droit effacé'); await refuse(setDoc(at(cre(S.uid)), moi), 'V4 : droit réécrit');
/* depuis le second voyage, dont la fiche a pris le nom : le droit suffit, et la fiche n'est pas touchée */
await setDoc(at('skippers/' + S.uid), { k: k2 }); assert.equal(await S.creerVoyage(k3, cle('t'), vide), true, 'V4 : création après avoir ouvert un second voyage'); assert.equal((await getDoc(at('skippers/' + S.uid))).data().k, k2, 'V4 : fiche touchée');
/* chef d'un voyage seulement déclaré : ce n'est pas la liste, il ne se donne pas le droit tout seul */
{ const b = await compte('second-'), k4 = cle('quatre'); await setDoc(at('declares/' + sha(k4)), dec(S.uid)); for (const [p, v] of [['meta/skkey', { code: CODE }], ['skdev/' + b.uid, { code: CODE }], ['meta/owner', { uid: b.uid }]]) await setDoc(b.at('trips/' + k4 + '/' + p), v);
  await setDoc(b.at('skippers/' + b.uid), { k: k4 }); await refuse(setDoc(b.at(cre(b.uid)), moi), 'V4 : chef d\'un voyage déclaré'); await refuse(setDoc(b.at('declares/' + sha('y' + T)), dec(b.uid)), 'V4 : déclaré par lui'); }
/* le chef de la liste pour la recette seulement (rec_) */
{ const b = await compte('rec-'); await setDoc(b.at('trips/rec_' + K + '/meta/owner'), { uid: b.uid }).catch(() => {}); await setDoc(b.at('skippers/' + b.uid), { k: 'rec_' + K }).catch(() => {}); await refuse(setDoc(b.at(cre(b.uid)), moi), 'V4 : recette'); }
console.log('ok V4 droit de créer un voyage');

/* V5 : la règle des photos du lien des proches, posée dès la 4.0.0 pour ne coller qu'une fois */
const v = ('p' + T + 'z'.repeat(24)).slice(0, 24), P = 'vues/' + v, img = { img: im, at: 1 }, proche = await compte('proche-');
await setDoc(at(P), { k: K, p: S.uid, etat: 'prep', at: serverTimestamp(), nb: 0 }); await setDoc(at(P + '/page/ph-abc'), img); await refuse(setDoc(at(P + '/page/autre'), img), 'V5 : autre nom'); await refuse(setDoc(at(P + '/page/ph-svg'), { img: 'data:image/svg+xml;base64,AAAA', at: 1 }), 'V5 : SVG');
for (const [qui, x] of [['anonyme', eq], ['pas entré', proche]]) { await refuse(getDoc(x.at(P + '/page/ph-abc')), 'V5 : lue, ' + qui); await refuse(setDoc(x.at(P + '/page/ph-abc'), img), 'V5 : écrite, ' + qui); await refuse(getDocs(collection(x.db, P + '/page')), 'V5 : listée, ' + qui); }
const mel = sha(('proche-' + T + '@example.com')); await setDoc(at(P + '/visiteurs/' + mel), { a: 'proche-' + T + '@example.com', n: '', at: serverTimestamp(), r: true }); await refuse(getDoc(proche.at(P + '/page/ph-abc')), 'V5 : lue par un retiré');
await setDoc(at(P + '/visiteurs/' + mel), { r: false }, { merge: true }); assert.ok((await getDoc(proche.at(P + '/page/ph-abc'))).exists(), 'V5 : un admis lit');
await setDoc(at('portes/' + K), { etat: 'on' }); await setDoc(at('portes/' + K + '/bannis/' + mel), { a: 1 }); await refuse(getDoc(proche.at(P + '/page/ph-abc')), 'V5 : lue par un équipier retiré'); await deleteDoc(at('portes/' + K + '/bannis/' + mel));
await setDoc(at(P), { etat: 'off' }, { merge: true }); await refuse(getDoc(proche.at(P + '/page/ph-abc')), 'V5 : lue par un lien coupé'); await refuse(setDoc(at(P + '/page/ph-def'), img), 'V5 : écrite sur un lien coupé'); await deleteDoc(at(P + '/page/ph-abc'));
console.log('ok V5 photos du lien des proches');

/* V6 : voyage en historique : ses photos se ferment avec lui, et le droit de créer reste */
await setDoc(at('skippers/' + S.uid), { k: K }); await setDoc(at('histoire/' + sha(K)), { p: S.uid, at: serverTimestamp() }); await refuse(getDoc(eq.at(ph)), 'V6 : photo lue en historique'); assert.ok((await getDoc(at(ph))).exists());
assert.equal(await S.creerVoyage(cle('six'), cle('u'), vide), true, 'V6 : création après l\'historique'); console.log('ok V6 historique'); process.exit(0);
