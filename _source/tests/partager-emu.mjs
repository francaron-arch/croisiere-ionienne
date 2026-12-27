/* Le lot « partager et garder » de la 3.0 (tickets 401 à 403) sur un faux Firebase (émulateur), avec les règles
   firestore.rules telles qu'elles seront collées. Le vrai accès (_source/v3/fb/voyages.js) ET son double en mémoire
   (voyage-memoire.js) jouent les mêmes scénarios : un écart fait échouer l'essai. Voyage et adresses inventés.
   Sommaire : outils · G1 cacher, annuler, décider · G2 suivre en direct, à deux comptes · G3 accès : par personne, mesAcces, retrait pendant la lecture
              G4 réponse perdue, session absente · G5 restauration après un retrait · G6 sans clé d'invitation (ouvreVoyages).
   Lancer : npx firebase emulators:exec --project demo-ion27 "node _source/tests/partager-emu.mjs" */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, updateDoc, getDoc, getDocs, collection, Timestamp } from 'firebase/firestore';
import { getAuth, signInAnonymously, connectAuthEmulator, GoogleAuthProvider, linkWithCredential, signInWithCredential } from 'firebase/auth';
import { declarer } from './regles-emu.mjs';
import { accesVoyages, adressePropre } from '../v3/fb/voyages.js';
import { ouvreVoyages } from '../v3/fb/entree.js';

const { planVoyage } = createRequire(import.meta.url)('../backup/lib.js');
const VF = (() => { const b = { TextEncoder, Uint8Array, setTimeout, Date }; vm.createContext(b);
  vm.runInContext(['voyage-format.js', 'voyage-regles.js', 'voyage-corrige-regles.js', 'essais/voyage-memoire.js', 'voyage-histoire-regles.js', 'voyage-moteur.js'].map(f => readFileSync(new URL('../v3/' + f, import.meta.url), 'utf8')).join('\n') +
    ';Object.assign(globalThis,{vyMemoire,voyAdresse,voyHeure,voyLire});', b); return b; })();
const T = Date.now(), K = 'voyage-part-' + T, CODE = 'codeskipper-test', IMG = 'data:image/jpeg;base64,AAAA';
await declarer(K);
let n = 0;
function appli() {
  const app = initializeApp({ apiKey: 'fake-api-key', projectId: 'demo-ion27' }, 'g' + (n++)), db = getFirestore(app), auth = getAuth(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8085); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  return { db, auth };
}
const gcred = (sub, email) => GoogleAuthProvider.credential(JSON.stringify({ sub, email, email_verified: true }));
const parGoogle = async (sub, email) => { const x = appli(); await signInWithCredential(x.auth, gcred(sub, email)); return x; };
async function proprietaire(k, sub) {
  const x = appli(); await signInAnonymously(x.auth); const b = 'trips/' + k, at = p => doc(x.db, p), uid = x.auth.currentUser.uid;
  await setDoc(at(b + '/meta/skkey'), { code: CODE }); await setDoc(at(b + '/skdev/' + uid), { code: CODE });
  await linkWithCredential(x.auth.currentUser, gcred(sub, sub + '@example.com')); await x.auth.currentUser.getIdToken(true);
  await setDoc(at(b + '/meta/owner'), { uid }); await setDoc(at('skippers/' + uid), { k }); return x;
}
const code = async (p, c, quoi) => { let e = null; try { await p; } catch (x) { e = x; } assert.ok(e, quoi + ' : accepté au lieu de « ' + c + ' »'); assert.equal(e.code, c, quoi); assert.equal(Object.keys(e).length, 1, quoi + ' : plus qu\'un code'); };
const attend = async (f, quoi, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return; await new Promise(r => setTimeout(r, 40)); } throw new Error('attendu en vain : ' + quoi); };

const MEL1 = 'un-' + T + '@example.com', MEL2 = 'deux-' + T + '@example.com', MEL3 = 'trois-' + T + '@example.com';
const sk = await proprietaire(K, 'g-part-' + T), a1 = await parGoogle('g-p1-' + T, MEL1), a2 = await parGoogle('g-p2-' + T, MEL2), a3 = await parGoogle('g-p3-' + T, MEL3);
const FICHE = { etat: 'complet', format: 1, titre: 'Îles Inventées', debut: '2031-05-10', fin: '2031-05-12' };
const photo = (jour, ouverte = true) => ({ img: IMG, jour, ordre: 1, src: 'abcdef0123', po: 4000, ouverte, cachee: false });
/* le même monde, deux fois : la vraie base sur l'émulateur, et la base en mémoire (une seule, changée d'identité) */
const reel = v => ({ nom: 'émulateur', v, S: accesVoyages({ ...sk, rec: false }), A: accesVoyages({ ...a1, rec: false }), B: accesVoyages({ ...a2, rec: false }), C: accesVoyages({ ...a3, rec: false }),
  /* vieillir une demande, à la place des dix minutes d'attente */
  vieillir: id => updateDoc(doc(sk.db, 'voyages/' + v + '/photos/' + id), { cacheeAt: Timestamp.fromMillis(Date.now() - 11 * 60000) }) });
function memoire(v) {
  const M = VF.vyMemoire({ moi: {}, rec: false }), moi = { S: { uid: 's', google: true, mel: 's@example.com', chef: true }, A: { uid: 'a', google: true, mel: MEL1, chef: false }, B: { uid: 'b', google: true, mel: MEL2, chef: false }, C: { uid: 'c', google: true, mel: MEL3, chef: false } }, r = { nom: 'mémoire', v };
  for (const q of Object.keys(moi)) { r[q] = {}; for (const k of Object.keys(M)) r[q][k] = typeof M[k] !== 'function' ? M[k] : k === 'suivre' ? M[k] : (...a) => { M._moi(moi[q]); return M[k](...a); }; }
  r.vieillir = async id => { M._moi(moi.S); const p = M._etat().voyages[v].cols.photos[id]; await M.lot(v, [['photos', id, { ...p, cacheeAt: p.cacheeAt - 11 * 60000 }]]); };
  return r;
}
async function monde(W) {
  await W.S.creer(W.v, { ...FICHE, proprio: W.S.moi().uid });
  await W.S.lot(W.v, [['photos', 'p1', photo('2031-05-10')], ['grandes', 'p1', { img: IMG }], ['photos', 'p2', photo('2031-05-10')], ['grandes', 'p2', { img: IMG }], ['photos', 'p3', photo('2031-05-11', false)], ['grandes', 'p3', { img: IMG }], ['photos', 'p4', photo('2031-05-12')], ['grandes', 'p4', { img: IMG }]]);
  await W.S.designer(W.v, MEL1.toUpperCase()); await W.S.designer(W.v, MEL2); return W;
}
const mondes = [await monde(reel('g1' + T)), await monde(memoire('g1' + T))];

/* G1 : cacher, annuler, décider */
for (const W of mondes) {
  const { S, A, B, C, v } = W, q = s => W.nom + ' : ' + s, vus = async X => (await X.photos(v, false)).map(p => p.id).sort().join();
  assert.equal(await vus(B), 'p1,p2,p4', q('photos ouvertes'));
  await code(C.cacher(v, 'p1'), 'permission-denied', q('cacher sans être désigné')); await code(A.cacher(v, 'p3'), 'permission-denied', q('cacher une photo fermée')); await code(A.cacher(v, 'absente'), 'permission-denied', q('cacher une photo absente'));
  await A.cacher(v, 'p1'); assert.equal(await vus(B), 'p2,p4', q('cachée pour les autres')); assert.equal(await B.grande(v, 'p1'), null, q('grande image')); assert.equal(await A.photo(v, 'p1'), null);
  await code(B.cacher(v, 'p1'), 'permission-denied', q('cacher deux fois')); await code(B.annulerCacher(v, 'p1'), 'permission-denied', q('remettre la photo d\'une autre personne'));
  let L = await S.cachees(v); assert.deepEqual([L.length, L[0].id, L[0].cacheePar], [1, 'p1', A.moi().uid], q('une seule demande')); await code(A.cachees(v), 'permission-denied', q('liste des photos retirées par un désigné'));
  assert.equal((await S.dossier(v, 'auteurs')).find(x => x.id === A.moi().uid).a, MEL1, q('qui a demandé'));
  const vu1 = { par: L[0].cacheePar, le: VF.voyHeure(L[0].cacheeAt) }; assert.ok(vu1.le > 0);
  /* annuler remet la photo sans laisser de nom, et rend caduque la décision du skipper restée à l'écran */
  await A.annulerCacher(v, 'p1'); const p1 = (await B.photos(v, false)).find(p => p.id === 'p1'); assert.ok(p1 && !('cacheePar' in p1) && !('cacheeAt' in p1), q('un nom reste sur la photo remise'));
  await code(S.decider(v, 'p1', vu1, 'effacer'), 'change', q('effacer une demande annulée')); await code(S.decider(v, 'p1', vu1, 'remettre'), 'change', q('remettre une demande annulée'));
  assert.ok(await B.grande(v, 'p1'), q('la grande image est toujours là')); assert.equal((await S.dossier(v, 'retraits')).length, 0, q('aucune marque'));
  /* une nouvelle demande, par une autre : la décision montrée pour l'ancienne ne vaut pas pour elle */
  await B.cacher(v, 'p1'); await code(S.decider(v, 'p1', vu1, 'remettre'), 'change', q('décision d\'une ancienne demande'));
  L = await S.cachees(v); await code(A.decider(v, 'p1', { par: L[0].cacheePar, le: VF.voyHeure(L[0].cacheeAt) }, 'remettre'), 'permission-denied', q('décider sans être propriétaire'));
  await S.decider(v, 'p1', { par: L[0].cacheePar, le: VF.voyHeure(L[0].cacheeAt) }, 'remettre'); assert.equal(await vus(A), 'p1,p2,p4', q('remise par le skipper')); await code(B.annulerCacher(v, 'p1'), 'permission-denied', q('annuler ce que le skipper a déjà remis'));
  /* cachée, annulée, puis cachée par le skipper : sans nom, et personne d'autre ne la remet */
  await A.cacher(v, 'p1'); await A.annulerCacher(v, 'p1'); await S.cacher(v, 'p1', true); L = await S.cachees(v); assert.ok(!L[0].cacheePar, q('skipper : aucun nom')); await code(A.annulerCacher(v, 'p1'), 'permission-denied', q('remettre ce que le skipper a caché')); await S.annulerCacher(v, 'p1');
  /* plus de dix minutes */
  await A.cacher(v, 'p2'); await W.vieillir('p2'); await code(A.annulerCacher(v, 'p2'), 'permission-denied', q('annuler après dix minutes'));
  /* effacer : photo, grande image, marque, ensemble */
  L = await S.cachees(v); await S.decider(v, 'p2', { par: L[0].cacheePar, le: VF.voyHeure(L[0].cacheeAt) }, 'effacer');
  assert.deepEqual([(await S.photos(v, true)).map(p => p.id).sort().join(), await S.grande(v, 'p2'), (await S.dossier(v, 'retraits')).map(r => r.id).join()], ['p1,p3,p4', null, 'p2'], q('effacée'));
}
console.log('G1 cacher, annuler, décider : OK');

/* G2 : l'un cache, l'autre l'apprend sans relire ; deux vrais comptes, puis la mémoire */
{ const W = mondes[0], { A, B, S, v } = W; const vu = [], acc = [], err = []; let sv = [];
  const fin = B.suivre(v, false, { photos: L => vu.push(L.map(p => p.id).sort().join()), acces: x => acc.push(x), erreur: e => err.push(e.code) }), fin2 = S.suivre(v, true, { photos: L => { sv = L; }, erreur: e => err.push(e.code) });
  await attend(() => vu[vu.length - 1] === 'p1,p4' && acc[0] === true, 'première réponse'); await A.cacher(v, 'p1');
  await attend(() => vu[vu.length - 1] === 'p4', 'photo partie chez l\'autre'); await attend(() => sv.some(p => p.id === 'p1' && p.cachee), 'demande arrivée chez le skipper');
  await A.annulerCacher(v, 'p1'); await attend(() => vu[vu.length - 1] === 'p1,p4', 'photo revenue');
  /* accès retiré pendant la lecture, sans toucher aux photos */
  const id = (await S.acces(v)).find(x => x.a === MEL2).id; await S.retirerAcces(id); await attend(() => acc[acc.length - 1] === false, 'accès retiré, su en direct');
  assert.deepEqual([(await B.etatFiche(v)).etat, await B.mesAcces()], ['refusee', []]); fin(); fin2(); const k = vu.length; await A.cacher(v, 'p1'); await new Promise(r => setTimeout(r, 500)); assert.equal(vu.length, k, 'suivi arrêté : muet'); await A.annulerCacher(v, 'p1');
  await S.designer(v, MEL2); assert.deepEqual(await B.mesAcces(), [v], 'accès remis'); assert.equal((await B.etatFiche(v)).etat, 'lue');
  /* hors du voyage : une erreur, pas une liste vide */
  const e3 = []; W.C.suivre(v, false, { photos: () => e3.push('photos'), acces: () => {}, erreur: e => e3.push(e.code) }); await attend(() => e3.length, 'refus du suivi'); assert.deepEqual(e3, ['permission-denied']);
  console.log('G2 suivre en direct : OK'); }

/* G3 : accès par personne, voyage en cours de remplacement, adresses */
for (const W of mondes) { const { S, A, C, v } = W, q = s => W.nom + ' : ' + s;
  const t = [...await S.tousAcces()]; assert.deepEqual([...t.map(x => x)].map(x => x.a).sort(), [MEL1, MEL2].sort(), q('tous les accès')); assert.ok(t.every(x => x.v === v && x.id));
  await S.designer(v, ' ' + MEL1.toUpperCase()); assert.equal((await S.tousAcces()).length, 2, q('deux fois la même adresse : une fois')); assert.equal((await C.tousAcces()).length, 0, q('un autre ne voit aucun accès'));
  await S.majFiche(v, { etat: 'import' }); assert.deepEqual([(await A.etatFiche(v)).etat, (await A.mesAcces()).length], ['refusee', 1], q('remplacement en cours : refusé, mais l\'accès est là')); await code(A.cacher(v, 'p4'), 'permission-denied', q('cacher pendant un remplacement')); await S.majFiche(v, { etat: 'complet' });
  assert.equal((await S.etatFiche('absent' + T)).etat, 'refusee', q('fiche absente, propriétaire : jamais « effacée »')); }
for (const m of ['', 'ami', 'a b@example.com', 'a@b', null, 'a@' + 'x'.repeat(260) + '.fr', 'a\u200bz@example.com', 'é@example.com', 'a@b..fr', 'a@@b.fr', ' Ami@Example.COM ', 'x+y@example.co.uk', '"><img>@x.fr']) assert.equal(VF.voyAdresse(m).a, adressePropre(m), 'adresse vue pareil : ' + m);
console.log('G3 accès : OK');

/* G4 : sans session, mesAcces échoue (une liste vide ferait effacer une copie) */
{ const x = appli(), X = accesVoyages({ ...x, rec: false }); await code(X.mesAcces(), 'unauthenticated', 'sans session'); await signInAnonymously(x.auth); await code(X.mesAcces(), 'unauthenticated', 'compte anonyme');
  const Y = accesVoyages({ db: (() => { const d = getFirestore(initializeApp({ apiKey: 'k', projectId: 'demo-ion27' }, 'gx')); connectFirestoreEmulator(d, '127.0.0.1', 9); return d; })(), auth: a1.auth, rec: false, delai: 400 });
  await code(Y.mesAcces(), 'unavailable', 'réseau muet'); await code(Y.etatFiche(mondes[0].v), 'unavailable', 'réseau muet : pas un refus'); const e = []; Y.suivre(mondes[0].v, false, { photos: () => e.push('photos'), acces: () => e.push('acces'), erreur: z => e.push(z.code) }); await new Promise(r => setTimeout(r, 1200)); assert.deepEqual(e, [], 'hors réseau, le suivi reste muet');
  console.log('G4 silence et session absente : OK'); }

/* G5 : une restauration ne ramène ni la photo effacée, ni celle qui est cachée */
{ const { S, A, v } = mondes[0]; await A.cacher(v, 'p4'); const cols = { _fiche: { [v]: await S.fiche(v) } };
  for (const c of ['photos', 'grandes', 'retraits']) { cols[c] = {}; (await getDocs(collection(sk.db, 'voyages/' + v + '/' + c))).forEach(d => { cols[c][d.id] = d.data(); }); }
  const copie = { _fiche: cols._fiche, photos: { p1: photo('2031-05-10'), p2: photo('2031-05-10'), p4: { ...photo('2031-05-12'), legende: 'avant' } }, grandes: { p2: { img: IMG } } }, p = planVoyage(cols, copie);
  assert.ok(!p.dossiers.photos.write.includes('p2') && !p.dossiers.grandes.write.includes('p2'), 'photo effacée ramenée'); assert.equal(p.dossiers.photos.docs.p4.cachee, true, 'photo cachée rouverte'); await A.annulerCacher(v, 'p4');
  console.log('G5 restauration après un retrait : OK'); }

/* G6 : la connexion des voyages s'ouvre seule, sans clé d'invitation ni compte anonyme */
{ const X = await ouvreVoyages({ apiKey: 'fake-api-key', projectId: 'demo-ion27' }, { host: '127.0.0.1', fs: 8085, auth: 9099 }, undefined);
  assert.deepEqual(X.moi(), { uid: '', google: false, adresse: false }); assert.equal(X.prete(), true); assert.equal(await ouvreVoyages({}, null, undefined), X, 'une seule connexion par nom');
  globalThis.V3_GOOGLE_ESSAI = JSON.stringify({ sub: 'g-p1-' + T, email: MEL1, email_verified: true }); await X.connecter(); assert.equal(X.compte(), MEL1); assert.deepEqual((await X.liste()).map(f => f.id), [mondes[0].v]);
  assert.equal((await getDoc(doc(sk.db, 'voyages/' + mondes[0].v))).data().titre, FICHE.titre);
  console.log('G6 sans invitation : OK'); }
process.exit(0);
