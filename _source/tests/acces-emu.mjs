/* L'accès aux voyages passés de la 3.0 (ticket 395) sur un faux Firebase (émulateur), avec les règles de
   firestore.rules : c'est le fichier _source/v3/fb/voyages.js lui-même qui lit et écrit, celui que la recette charge.
   Comptes et adresses inventés (example.com).
   Sommaire : outils · A1 le propriétaire crée, sans écraser · A2 désigner et lire · A3 les autres ne voient rien
              A4 retirer un accès · A5 recette et vraie appli séparées · A6 hors réseau, erreurs sans détail · A7 se déconnecter
              A8 un geste raté sans réseau ne part pas plus tard · A9 données mal formées : un code, rien d'autre.
   Lancer : npx firebase emulators:exec --project demo-ion27 "node _source/tests/acces-emu.mjs" */
import assert from 'node:assert/strict';
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc } from 'firebase/firestore';
import net from 'node:net';
import { getAuth, signInAnonymously, connectAuthEmulator, GoogleAuthProvider, linkWithCredential, signInWithCredential } from 'firebase/auth';
import { declarer } from './regles-emu.mjs';
import { accesVoyages, empreinte, adressePropre } from '../v3/fb/voyages.js';

const T = Date.now(), K = 'voyage-acces-' + T, CODE = 'codeskipper-test';
await declarer(K);
let n = 0;
function appli(port = 8085) {
  const app = initializeApp({ apiKey: 'fake-api-key', projectId: 'demo-ion27' }, 'a' + (n++));
  const db = getFirestore(app), auth = getAuth(app);
  connectFirestoreEmulator(db, '127.0.0.1', port); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  return { db, auth };
}
const gcred = (sub, email) => GoogleAuthProvider.credential(JSON.stringify({ sub, email, email_verified: true }));
const parGoogle = async (sub, email, port) => { const x = appli(port); await signInWithCredential(x.auth, gcred(sub, email)); return x; };
const anonyme = async () => { const x = appli(); await signInAnonymously(x.auth); return x; };
/* le skipper d'un voyage déclaré : code posé, appareil rattaché, compte Google relié, propriétaire */
async function proprietaire(k, sub) {
  const x = await anonyme(), b = 'trips/' + k, at = p => doc(x.db, p), uid = x.auth.currentUser.uid;
  await setDoc(at(b + '/meta/skkey'), { code: CODE }); await setDoc(at(b + '/skdev/' + uid), { code: CODE });
  await linkWithCredential(x.auth.currentUser, gcred(sub, sub + '@example.com')); await x.auth.currentUser.getIdToken(true);
  await setDoc(at(b + '/meta/owner'), { uid }); await setDoc(at('skippers/' + uid), { k });
  return x;
}
const code = async (p, c, quoi) => { let e = null; try { await p; } catch (x) { e = x; }
  assert.ok(e, quoi + ' : accepté au lieu de « ' + c + ' »'); assert.deepEqual(Object.keys(e), ['code'], quoi + ' : l\'erreur porte autre chose qu\'un code'); assert.equal(e.code, c, quoi); };

const MEL = 'ami-' + T + '@example.com';
const sk = await proprietaire(K, 'g-acc-' + T), ami = await parGoogle('g-aami-' + T, MEL), autre = await parGoogle('g-aautre-' + T, 'autre-' + T + '@example.com'), anon = await anonyme();
const VY = accesVoyages({ ...sk, rec: false }), A = accesVoyages({ ...ami, rec: false }), B = accesVoyages({ ...autre, rec: false }), N = accesVoyages({ ...anon, rec: false });
const uid = sk.auth.currentUser.uid, ID = 'v' + T, IMG = 'data:image/jpeg;base64,AAAA';

/* A1 : le propriétaire crée la fiche, ne l'écrase jamais, la remplit */
{ assert.deepEqual(VY.moi(), { uid, google: true, adresse: true });
  assert.deepEqual(await VY.liste(), [], 'rien au départ');
  assert.equal(await VY.fiche(ID), null, 'fiche absente : null');
  await VY.creer(ID, { proprio: uid, titre: 'Îles Inventées', etat: 'import' });
  await code(VY.creer(ID, { proprio: uid, titre: 'Écrasée', etat: 'import' }), 'existe', 'créer une fiche qui existe');
  await VY.lot(ID, [['jours', 'j1', { titre: 'Jour 1' }], ['prive', 'p', { note: 'à moi' }],
    ['photos', 'p001', { jour: 'j1', ouverte: true, cachee: false, img: IMG }], ['photos', 'p002', { jour: 'j1', ouverte: false, cachee: false, img: IMG }], ['photos', 'p003', { jour: 'j2', ouverte: true, cachee: false, img: IMG }],
    ['grandes', 'p001', { img: IMG }], ['grandes', 'p002', { img: IMG }]]);
  await VY.lot(ID, [['jours', 'j1', { texte: 'ajouté' }, 'fusion'], ['grandes', 'p003', null]]);
  assert.deepEqual((await VY.dossier(ID, 'jours')), [{ id: 'j1', titre: 'Jour 1', texte: 'ajouté' }], 'fusion garde le reste');
  await VY.majFiche(ID, { etat: 'complet', note: 'à ôter' });
  await VY.majFiche(ID, { titre: 'Îles Inventées', note: null }); assert.ok(!('note' in await VY.fiche(ID)), 'null efface le champ de la fiche');
  await VY.lot(ID, [['jours', 'j1', { texte: null }, 'fusion']]); assert.deepEqual(await VY.dossier(ID, 'jours'), [{ id: 'j1', titre: 'Jour 1' }], 'null efface le champ dans une fusion');
  await VY.lot(ID, [['jours', 'j1', { texte: 'ajouté' }, 'fusion']]);
  await code(VY.majFiche('v-absent-' + T, { titre: 'x' }), 'permission-denied', 'mettre à jour une fiche absente');
  await code(VY.majFiche(ID, { proprio: 'un-autre' }), 'permission-denied', 'changer de propriétaire');
  const L = await VY.liste(); assert.equal(L.length, 1); assert.ok(L[0].mien && L[0].id === ID && L[0].etat === 'complet');
  assert.equal((await VY.photos(ID, true)).length, 3); assert.equal((await VY.photos(ID, true, 'j1')).length, 2);
  await code(VY.lot(ID, new Array(501).fill(['jours', 'x', {}])), 'permission-denied', 'lot de plus de 500');
  console.log('A1 le propriétaire crée sans écraser, remplit, relit : OK'); }

/* A2 : désigner une personne par son adresse ; elle lit le voyage, et seulement ce qui lui est ouvert */
{ assert.equal(adressePropre('  Ami@Example.COM '), 'ami@example.com'); for (const m of ['', 'ami', 'a b@example.com', 'a@b', null, 'a@' + 'x'.repeat(260) + '.fr', 'a\u200bz@example.com', 'é@example.com', 'a@b..fr', 'a@b.fr.', 'a@@b.fr', '"><img>@x.fr']) assert.equal(adressePropre(m), '', 'adresse refusée : ' + m);
  await code(VY.designer(ID, 'pas une adresse'), 'adresse', 'désigner sans adresse');
  assert.deepEqual(await A.liste(), [], 'pas encore désignée : rien');
  const id = await VY.designer(ID, '  ' + MEL.toUpperCase() + ' ');
  assert.equal(id, ID + '_' + await empreinte(MEL), 'nom de la fiche d\'accès');
  assert.equal(await VY.designer(ID, MEL), id, 'désigner deux fois : même fiche, pas d\'erreur');
  assert.equal(await VY.designer(ID, MEL, 'invite', 'Autre'), id, 'redésigner avec un autre statut : sans erreur, et sans rien changer (#483)');
  assert.deepEqual(await VY.acces(ID), [{ id, a: MEL, s: 'equipier', n: '' }]); // #483 : sans statut donné, équipier
  assert.deepEqual(A.moi(), { uid: ami.auth.currentUser.uid, google: true, adresse: true });
  const L = await A.liste(); assert.equal(L.length, 1); assert.ok(L[0].id === ID && L[0].mien === false && L[0].titre === 'Îles Inventées');
  assert.equal((await A.fiche(ID)).etat, 'complet'); assert.equal((await A.dossier(ID, 'jours')).length, 1);
  assert.deepEqual((await A.photos(ID, false)).map(p => p.id).sort(), ['p001', 'p003'], 'photos ouvertes seulement');
  assert.deepEqual((await A.photos(ID, false, 'j2')).map(p => p.id), ['p003'], 'photos d\'un jour');
  await code(A.photos(ID, true), 'permission-denied', 'désignée : toutes les photos');
  assert.equal((await A.photo(ID, 'p001')).id, 'p001'); assert.equal(await A.photo(ID, 'p002'), null, 'photo fermée : introuvable');
  assert.ok(await A.grande(ID, 'p001')); assert.equal(await A.grande(ID, 'p002'), null, 'grande image d\'une photo fermée');
  await code(A.dossier(ID, 'prive'), 'permission-denied', 'désignée : notes du propriétaire');
  await code(A.acces(ID).then(r => { if (!r.length) throw { code: 'permission-denied' }; }), 'permission-denied', 'désignée : liste des accès');
  await code(A.majFiche(ID, { titre: 'Pirate' }), 'permission-denied', 'désignée : changer la fiche');
  await code(A.lot(ID, [['jours', 'j1', { titre: 'Pirate' }]]), 'permission-denied', 'désignée : écrire un jour');
  await code(A.designer(ID, 'copain-' + T + '@example.com'), 'permission-denied', 'désignée : désigner à son tour');
  await code(A.designer(ID, MEL), 'permission-denied', 'désignée : se désigner elle-même (pas de faux succès)');
  await code(A.retirerAcces(id), 'permission-denied', 'désignée : retirer son propre accès');
  /* voyage repassé « import » (relance) : il disparaît pour la personne désignée, pas pour le propriétaire */
  await VY.majFiche(ID, { etat: 'import' });
  assert.deepEqual(await A.liste(), [], 'voyage inachevé : invisible'); assert.equal(await A.fiche(ID), null);
  await VY.majFiche(ID, { etat: 'complet' });
  console.log('A2 désigner par adresse, lire ce qui est ouvert, rien écrire : OK'); }

/* A3 : compte Google non désigné, compte anonyme */
{ for (const [q, X] of [['Google non désigné', B], ['anonyme', N]]) {
    assert.deepEqual(await X.liste(), [], q + ' : liste'); assert.equal(await X.fiche(ID), null, q + ' : fiche');
    await code(X.dossier(ID, 'jours'), 'permission-denied', q + ' : jours'); await code(X.photos(ID, false), 'permission-denied', q + ' : photos');
    assert.equal(await X.photo(ID, 'p001'), null, q + ' : photo'); assert.equal(await X.grande(ID, 'p001'), null, q + ' : grande image');
    await code(X.creer('w' + T, { proprio: X.moi().uid, titre: 'x', etat: 'import' }), 'permission-denied', q + ' : créer un voyage');
    await code(X.retirerAcces(ID + '_' + await empreinte(MEL)), 'permission-denied', q + ' : retirer l\'accès d\'un autre'); }
  assert.deepEqual(N.moi(), { uid: anon.auth.currentUser.uid, google: false, adresse: false });
  console.log('A3 non désigné et anonyme : rien à lire, rien à écrire : OK'); }

/* A4 : retirer l'accès */
{ const id = ID + '_' + await empreinte(MEL); await VY.retirerAcces(id);
  assert.deepEqual(await VY.acces(ID), []); assert.deepEqual(await A.liste(), [], 'accès retiré : plus dans la liste'); assert.equal(await A.fiche(ID), null);
  await code(A.dossier(ID, 'jours'), 'permission-denied', 'accès retiré : jours');
  await code(VY.retirerAcces(id), 'permission-denied', 'accès déjà retiré : la base refuse (fiche absente)');
  await VY.designer(ID, MEL); assert.equal((await A.liste()).length, 1, 'désignée de nouveau');
  console.log('A4 retirer puis redonner un accès : OK'); }

/* A5 : la recette ne touche que les voyages « rec- », la vraie appli jamais */
{ const R = accesVoyages({ ...sk, rec: true });
  assert.deepEqual(await R.liste(), [], 'recette : le vrai voyage n\'est pas listé'); assert.equal(await R.fiche(ID), null);
  await code(R.dossier(ID, 'jours'), 'permission-denied', 'recette : lire un vrai voyage'); await code(R.lot(ID, [['jours', 'j1', {}]]), 'permission-denied', 'recette : écrire un vrai voyage');
  await code(R.designer(ID, MEL), 'permission-denied', 'recette : désigner sur un vrai voyage');
  await code(R.retirerAcces(ID + '_' + await empreinte(MEL)), 'permission-denied', 'recette : retirer un accès d\'un vrai voyage'); assert.equal((await VY.acces(ID)).length, 1, 'l\'accès du vrai voyage a été retiré depuis la recette');
  await code(VY.creer('rec-' + ID, { proprio: uid, titre: 'x', etat: 'import' }), 'permission-denied', 'vraie appli : créer un voyage de recette');
  await R.creer('rec-' + ID, { proprio: uid, titre: 'Essai', etat: 'import' });
  assert.deepEqual((await R.liste()).map(f => f.id), ['rec-' + ID]); assert.deepEqual((await VY.liste()).map(f => f.id), [ID]);
  assert.equal((await getDoc(doc(sk.db, 'voyages/' + ID))).data().titre, 'Îles Inventées', 'le vrai voyage n\'a pas bougé');
  console.log('A5 recette et vraie appli séparées : OK'); }

/* A6 : sans réseau, une erreur « unavailable » (jamais une liste vide), et rien d'autre qu'un code */
{ const x = await parGoogle('g-ahs-' + T, 'hs-' + T + '@example.com', 9), H = accesVoyages({ ...x, rec: false, delai: 400 });
  await code(H.liste(), 'unavailable', 'hors réseau : liste'); await code(H.fiche(ID), 'unavailable', 'hors réseau : fiche');
  await code(H.dossier(ID, 'jours'), 'unavailable', 'hors réseau : jours');
  { let e; try { await H.majFiche(ID, { titre: 'x' }); } catch (x) { e = x; } assert.ok(e && Object.keys(e).length === 1 && ['unavailable', 'timeout'].includes(e.code), 'hors réseau : écrire'); }
  await code(accesVoyages({ ...sk }).connecter(), 'erreur', 'pas de fenêtre Google fournie');
  console.log('A6 hors réseau : « unavailable », erreurs sans détail : OK'); }

/* A7 : se connecter (fenêtre fournie par la page), se déconnecter */
{ const x = appli(); let ouvert = 0;
  const C = accesVoyages({ ...x, rec: false, google: async () => { ouvert++; await signInWithCredential(x.auth, gcred('g-aami-' + T, MEL)); } });
  assert.deepEqual(C.moi(), { uid: '', google: false, adresse: false }); assert.deepEqual(await C.liste(), [], 'pas connecté : rien, sans erreur');
  assert.deepEqual(await C.connecter(), { ok: true }); assert.equal(ouvert, 1); assert.equal(C.moi().uid, ami.auth.currentUser.uid, 'même compte que sur l\'autre appareil');
  assert.equal((await C.liste()).length, 1);
  await C.deconnecter(); assert.deepEqual(C.moi(), { uid: '', google: false, adresse: false });
  const D = accesVoyages({ ...appli(), google: async () => { throw Object.assign(new Error('fermée par ' + MEL), { code: 'auth/popup-closed-by-user' }); } });
  await code(D.connecter(), 'popup-closed-by-user', 'fenêtre fermée');
  console.log('A7 se connecter, se déconnecter : OK'); }
/* A8 : réseau coupé, le geste échoue ; réseau revenu, rien n'est parti (ni accès donné, ni retiré, ni fiche changée) */
{ /* un relais entre l'essai et la fausse base, qu'on coupe et qu'on rétablit comme un réseau (disableNetwork ne
     suffit pas : une transaction passe outre) ; le skipper s'y reconnecte avec le même compte Google, donc le même identifiant */
  let prises = [], relais = null;
  const ouvre = () => new Promise(r => { relais = net.createServer(c => { const d = net.connect(8085, '127.0.0.1'); prises.push(c, d); c.pipe(d); d.pipe(c); c.on('error', () => {}); d.on('error', () => {}); }).listen(8086, '127.0.0.1', r); });
  const coupe = () => new Promise(r => { for (const x of prises) x.destroy(); prises = []; relais.close(r); });
  await ouvre(); const y = await parGoogle('g-acc-' + T, 'g-acc-' + T + '@example.com', 8086); assert.equal(y.auth.currentUser.uid, uid, 'même compte Google, même identifiant');
  const C = accesVoyages({ ...y, rec: false, delai: 1500, delaiLot: 1500 }), avant = JSON.stringify(await C.acces(ID)), idAmi = ID + '_' + await empreinte(MEL);
  assert.equal(JSON.parse(avant).length, 1); await coupe();
  const rate = async (p, quoi) => { let e; try { await p; } catch (y) { e = y; } assert.ok(e && Object.keys(e).length === 1 && ['unavailable', 'timeout'].includes(e.code), quoi + ' : ' + JSON.stringify(e)); };
  await rate(C.designer(ID, 'horsligne-' + T + '@example.com'), 'désigner sans réseau'); await rate(C.retirerAcces(idAmi), 'retirer sans réseau');
  await rate(C.majFiche(ID, { titre: 'Changé sans réseau' }), 'changer la fiche sans réseau'); await rate(C.lot(ID, [['jours', 'j9', { titre: 'fantôme' }]]), 'lot sans réseau');
  await ouvre(); await new Promise(r => setTimeout(r, 5000));
  assert.equal((await C.fiche(ID)).titre, 'Îles Inventées', 'le réseau est bien revenu pour cet appareil');
  assert.equal(JSON.stringify(await VY.acces(ID)), avant, 'un accès donné ou retiré sans réseau est parti au retour du réseau');
  assert.equal((await VY.fiche(ID)).titre, 'Îles Inventées', 'la fiche changée sans réseau est partie au retour du réseau'); assert.equal((await VY.dossier(ID, 'jours')).length, 1, 'le lot est parti au retour du réseau');
  await coupe();
  console.log('A8 un geste raté sans réseau ne part pas plus tard : OK'); }

/* A9 : données mal formées : un code, jamais une erreur de la bibliothèque (elle cite le chemin du voyage) */
{ for (const [q, p] of [['fiche avec undefined', () => VY.creer('w9' + T, { proprio: uid, titre: undefined, etat: 'import' })], ['maj avec undefined', () => VY.majFiche(ID, { titre: undefined })],
    ['lot : nom avec /', () => VY.lot(ID, [['jours', 'a/b', {}]])], ['lot : nom vide', () => VY.lot(ID, [['jours', '', {}]])], ['lot : ligne nulle', () => VY.lot(ID, [null])], ['lot : undefined', () => VY.lot(ID, [['jours', 'j1', { t: undefined }]])],
    ['dossier avec /', () => VY.dossier(ID, 'a/b')], ['dossier vide', () => VY.dossier(ID, '')], ['retirer vide', () => VY.retirerAcces('')], ['retirer avec /', () => VY.retirerAcces('a/b')], ['fiche nulle', () => VY.creer('w9' + T, null)]]) {
    let e = null; try { await p(); } catch (x) { e = x; }
    assert.ok(e && !(e instanceof Error) && Object.keys(e).length === 1 && typeof e.code === 'string' && !/voyages|\//.test(e.code), q + ' : ' + (e && (e.message || JSON.stringify(e)))); }
  /* un code inconnu ou piégé venu de la fenêtre Google : « erreur » */
  for (const c of ['auth/voyages/secret', 'x@example.com', 'inconnu']) await code(accesVoyages({ ...appli(), google: async () => { throw { code: c }; } }).connecter(), 'erreur', 'code piégé ' + c);
  assert.equal(await VY.photo(ID, 'a/b'), null); assert.equal(await VY.grande(ID, ''), null); assert.equal(await VY.fiche('Pas/Un/Voyage'), null);
  console.log('A9 données mal formées : un code, rien d\'autre : OK'); }
process.exit(0);
