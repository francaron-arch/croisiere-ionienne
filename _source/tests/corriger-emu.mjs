/* Le lot « corriger et ajouter » de la 3.0 (tickets 404 à 406) sur un faux Firebase (émulateur), avec les règles
   firestore.rules telles qu'elles seront collées. Le vrai accès (_source/v3/fb/voyages.js) ET son double en mémoire
   (voyage-memoire.js) jouent les mêmes scénarios : un écart fait échouer l'essai. Voyage et adresses inventés.
   Sommaire : outils · C1 ce qu'un désigné n'a pas le droit de faire · C2 ajouter, retirer, annuler · C3 version
              changée entre-temps · C4 restauration après des retraits.
   Lancer : npx firebase emulators:exec --project demo-ion27 "node _source/tests/corriger-emu.mjs" */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, updateDoc, getDocs, collection, Timestamp } from 'firebase/firestore';
import { getAuth, signInAnonymously, connectAuthEmulator, GoogleAuthProvider, linkWithCredential, signInWithCredential } from 'firebase/auth';
import { declarer } from './regles-emu.mjs';
import { accesVoyages } from '../v3/fb/voyages.js';

const { planVoyage } = createRequire(import.meta.url)('../backup/lib.js');
const VF = (() => { const b = { TextEncoder, Uint8Array, setTimeout, Date }; vm.createContext(b);
  vm.runInContext(['voyage-format.js', 'voyage-regles.js', 'voyage-corrige-regles.js', 'essais/voyage-memoire.js', 'voyage-histoire-regles.js', 'voyage-moteur.js'].map(f => readFileSync(new URL('../v3/' + f, import.meta.url), 'utf8')).join('\n') +
    ';Object.assign(globalThis,{vyMemoire,voyHeure,voyAjoutId});', b); return b; })();
const T = Date.now(), K = 'voyage-corr-' + T, CODE = 'codeskipper-test', IMG = 'data:image/jpeg;base64,AAAA';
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

const MEL1 = 'un-' + T + '@example.com', MEL2 = 'deux-' + T + '@example.com', MEL3 = 'trois-' + T + '@example.com';
const sk = await proprietaire(K, 'g-corr-' + T), a1 = await parGoogle('g-p1-' + T, MEL1), a2 = await parGoogle('g-p2-' + T, MEL2), a3 = await parGoogle('g-p3-' + T, MEL3);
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
  await W.S.lot(W.v, [['jours', '2031-05-10', { date: '2031-05-10', titre: 'Inventé' }], ['photos', 'p1', photo('2031-05-10')], ['grandes', 'p1', { img: IMG }], ['photos', 'p3', photo('2031-05-11', false)], ['grandes', 'p3', { img: IMG }]]);
  await W.S.designer(W.v, MEL1); await W.S.designer(W.v, MEL2); return W;
}
const mondes = [await monde(reel('c1' + T)), await monde(memoire('c1' + T))];
const jour = '2031-05-10', aj = (texte, extra = {}) => ({ nom: 'Capitaine', texte, jour, ...extra });

/* C1 : les refus. Chaque geste interdit doit échouer, et ne rien changer. */
for (const W of mondes) { const { A, B, C, v } = W, q = s => W.nom + ' : ' + s;
  assert.equal(await A.photo(v, 'p3'), null, q('photo fermée lue')); assert.equal(await A.grande(v, 'p3'), null, q('grande image fermée lue'));
  await code(A.dossier(v, 'ajouts'), 'permission-denied', q('dossier des ajouts entier'));
  await code(A.ajouts(v, true), 'permission-denied', q('ajouts cachés compris'));
  await code(A.corriger(v, [['jours', jour, { titre: 'Changé' }, 'maj']], []), 'permission-denied', q('écrire un jour'));
  await code(A.lot(v, [['photos', 'p3', photo(jour, true)]]), 'permission-denied', q('ouvrir une photo'));
  await code(A.majFiche(v, { titre: 'Autre' }), 'permission-denied', q('renommer le voyage'));
  const idA = VF.voyAjoutId(A.moi().uid, 0);
  await A.ajouter(v, idA, aj('Vent de nord'));
  await code(B.ajouter(v, idA, aj('À sa place')), 'permission-denied', q('modifier l\'ajout d\'une autre personne'));
  await code(B.oterAjout(v, idA), 'permission-denied', q('supprimer l\'ajout d\'une autre personne'));
  await code(B.ajouter(v, VF.voyAjoutId(A.moi().uid, 1), aj('Signé A')), 'permission-denied', q('usurper un identifiant'));
  await code(C.ajouter(v, VF.voyAjoutId(C.moi().uid, 0), aj('Pas invité')), 'permission-denied', q('ajouter sans être désigné'));
  assert.equal(await B.numeroAjout(v, idA), 'pris', q('le numéro d\'une autre personne'));
  const L = await B.ajouts(v, false, { jour }); assert.deepEqual([L.length, L[0].texte, L[0].par], [1, 'Vent de nord', A.moi().uid], q('lu par une autre personne désignée'));
  assert.deepEqual((await C.ajouts(v, false, { jour }).then(x => x, e => e.code)), 'permission-denied', q('lu sans être désigné'));
  assert.equal((await B.ajouts(v, false, { moi: true })).length, 0, q('mes ajouts : aucun'));
  await A.oterAjout(v, idA);
}
console.log('C1 refus : OK');

/* C2 : ajouter, cacher, annuler, retirer ; un numéro retiré ne se reprend pas */
for (const W of mondes) { const { S, A, B, v } = W, q = s => W.nom + ' : ' + s, id = VF.voyAjoutId(A.moi().uid, 1), vus = async X => Array.from((await X.ajouts(v, false, { jour })).map(x => x.id));
  assert.equal(await A.numeroAjout(v, id), 'libre', q('numéro libre'));
  await A.ajouter(v, id, aj('Bain à midi', { img: IMG })); assert.equal((await A.numeroAjout(v, id)).texte, 'Bain à midi', q('mon ajout relu'));
  await A.ajouter(v, id, aj('Bain à onze heures', { img: IMG })); assert.equal((await B.ajouts(v, false, { jour }))[0].texte, 'Bain à onze heures', q('je corrige le mien'));
  await B.cacher(v, id, false, 'ajouts'); assert.deepEqual(await vus(A), [], q('caché pour les autres')); assert.equal(await A.numeroAjout(v, id), 'pris', q('caché : numéro pris'));
  await code(A.oterAjout(v, id), 'permission-denied', q('supprimer un ajout caché')); await code(A.annulerCacher(v, id, 'ajouts'), 'permission-denied', q('remettre ce qu\'une autre personne a caché'));
  await B.annulerCacher(v, id, 'ajouts'); assert.deepEqual(await vus(A), [id], q('annulé : revenu'));
  /* le skipper cache (sans nom), puis remet : « Annuler » reste possible pour lui */
  await S.cacher(v, id, true, 'ajouts'); let L = await S.cachees(v, 'ajouts'); assert.ok(L.length === 1 && !L[0].cacheePar, q('caché par le skipper, sans nom'));
  await S.annulerCacher(v, id, 'ajouts'); assert.deepEqual(await vus(B), [id], q('remis par le skipper'));
  /* une demande de retrait, effacée pour de bon : le numéro ne revient pas */
  await B.cacher(v, id, false, 'ajouts'); L = await S.cachees(v, 'ajouts');
  await S.decider(v, id, { par: L[0].cacheePar, le: VF.voyHeure(L[0].cacheeAt) }, 'effacer', 'ajouts');
  assert.equal(await A.numeroAjout(v, id), 'pris', q('numéro effacé')); await code(A.ajouter(v, id, aj('Encore')), 'permission-denied', q('réécrire un numéro effacé'));
  const id2 = VF.voyAjoutId(A.moi().uid, 2); await A.ajouter(v, id2, aj('Second mot')); await A.oterAjout(v, id2);
  assert.deepEqual(await vus(B), [], q('retiré par son auteur')); assert.equal(await A.numeroAjout(v, id2), 'pris', q('numéro retiré'));
}
console.log('C2 ajouter, retirer, annuler : OK');

/* C3 : la version a changé entre-temps : rien n'est écrit */
for (const W of mondes) { const { S, v } = W, q = s => W.nom + ' : ' + s, lire = async () => (await S.dossier(v, 'jours')).find(x => x.id === jour);
  await S.corriger(v, [['jours', jour, { titre: 'Premier', rev: 'r1' }, 'maj']], [['jours', jour, { rev: null }]]);
  assert.equal((await lire()).titre, 'Premier', q('première correction'));
  await code(S.corriger(v, [['jours', jour, { titre: 'Second téléphone', rev: 'r2' }, 'maj'], ['fiche', v, { rev: 'f2' }, 'maj']], [['jours', jour, { rev: null }]]), 'change', q('version changée'));
  assert.equal((await lire()).titre, 'Premier', q('rien écrit')); assert.ok(!(await S.fiche(v)).rev, q('fiche intacte'));
  /* « annuler l'enregistrement » : remettre, en attendant la version écrite ; un champ ôté disparaît */
  await S.corriger(v, [['jours', jour, { titre: 'Inventé', rev: null }, 'maj']], [['jours', jour, { rev: 'r1' }]]);
  const j = await lire(); assert.equal(j.titre, 'Inventé', q('annulé')); assert.ok(!('rev' in j), q('la marque est ôtée'));
  await code(S.corriger(v, [['jours', 'absent', { titre: 'x' }, 'maj']], [['jours', 'absent', { rev: null }]]), 'change', q('document disparu'));
}
console.log('C3 version changée : OK');

/* C4 : une restauration ne ramène pas un ajout retiré, ne rouvre pas un ajout caché */
{ const { S, A, B, v } = mondes[0], id = VF.voyAjoutId(A.moi().uid, 3), ote = VF.voyAjoutId(A.moi().uid, 1);
  await A.ajouter(v, id, aj('Caché ensuite')); await B.cacher(v, id, false, 'ajouts');
  const cols = { _fiche: { [v]: await S.fiche(v) } };
  for (const c of ['photos', 'grandes', 'ajouts', 'retraits']) { cols[c] = {}; (await getDocs(collection(sk.db, 'voyages/' + v + '/' + c))).forEach(d => { cols[c][d.id] = d.data(); }); }
  const copie = { _fiche: cols._fiche, ajouts: { [id]: { par: A.moi().uid, texte: 'avant', jour, cachee: false }, [ote]: { par: A.moi().uid, texte: 'effacé', jour, cachee: false } } }, p = planVoyage(cols, copie);
  assert.ok(!p.dossiers.ajouts.write.includes(ote), 'ajout effacé ramené'); assert.equal(p.dossiers.ajouts.docs[id].cachee, true, 'ajout caché rouvert');
  console.log('C4 restauration après des retraits : OK'); }
/* C5 : 300 photos montrées d'un seul envoi, avec les règles (#504) ; si une seule a changé, rien n'est écrit */
{ const { S, v } = mondes[0], ids = Array.from({ length: 300 }, (_, i) => 'm' + i), vu = o => ids.map(x => ['photos', x, { ouverte: o, cachee: false }]);
  for (let i = 0; i < 300; i += 100) await S.corriger(v, ids.slice(i, i + 100).map(x => ['photos', x, { jour, ordre: 1, ouverte: false, cachee: false }]), []);
  await S.corriger(v, ids.map(x => ['photos', x, { ouverte: true }, 'maj']), vu(false));
  const n = async () => (await S.dossier(v, 'photos')).filter(x => ids.includes(x.id) && x.ouverte).length;
  assert.equal(await n(), 300, 'les 300 montrées');
  await S.corriger(v, [['photos', 'm7', { ouverte: false }, 'maj']], []);
  await code(S.corriger(v, ids.map(x => ['photos', x, { ouverte: false }, 'maj']), vu(true)), 'change', 'une a changé');
  assert.equal(await n(), 299, 'rien écrit');
  console.log('C5 montrer 300 photos d\'un coup : OK'); }
process.exit(0);
