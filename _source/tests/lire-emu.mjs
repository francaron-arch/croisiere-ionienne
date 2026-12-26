/* Le lot « lire » de la 3.0 (tickets 396, 397, 400) sur un faux Firebase (émulateur), avec les règles
   firestore.rules telles qu'elles seront collées : le moteur d'import, de lecture et d'effacement de
   _source/v3/voyage-moteur.js y écrit et y lit pour de bon. Voyage inventé, adresses en example.com.
   Sommaire : outils (comptes, accès à la base) · L1 import complet et parité avec la base en mémoire
              L2 qui lit quoi · L3 import coupé à chaque écriture puis repris · L4 relance · L5 effacement.
   Lancer : npx firebase emulators:exec --project demo-ion27 "node _source/tests/lire-emu.mjs"
   L'accès « VY » ci-dessous est celui que les écrans attendent (voyage-memoire.js en est le double en mémoire). */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, collection, doc, setDoc, getDoc, getDocs, deleteDoc, updateDoc, query, where, writeBatch, deleteField } from 'firebase/firestore';
import { getAuth, signInAnonymously, connectAuthEmulator, GoogleAuthProvider, linkWithCredential, signInWithCredential } from 'firebase/auth';
import { declarer } from './regles-emu.mjs';

const INV = createRequire(import.meta.url)('./voyage-invente.js');
const VF = (() => { const b = { TextEncoder, Uint8Array, setTimeout }; vm.createContext(b);
  vm.runInContext(['voyage-format.js', 'voyage-memoire.js', 'voyage-moteur.js'].map(f => readFileSync(new URL('../v3/' + f, import.meta.url), 'utf8')).join('\n') +
    ';Object.assign(globalThis,{voyFiltrer,voyImporter,voyLire,voyListe,voyGrande,voyEffacer,vyMemoire,voyIdDe});', b); return b; })();
const plain = x => JSON.parse(JSON.stringify(x));
const T = Date.now(), K = 'voyage-lire-' + T, CODE = 'codeskipper-test', sha = t => createHash('sha256').update(t).digest('hex');
await declarer(K, K + '-3', K + '-4'); /* un propriétaire par voyage déclaré */
let n = 0;
function appli() {
  const app = initializeApp({ apiKey: 'fake-api-key', projectId: 'demo-ion27' }, 'l' + (n++));
  const db = getFirestore(app), auth = getAuth(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8085); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  return { db, auth, get uid() { return auth.currentUser.uid; } };
}
const gcred = (sub, email) => GoogleAuthProvider.credential(JSON.stringify({ sub, email, email_verified: true }));
const parGoogle = async (sub, email) => { const x = appli(); await signInWithCredential(x.auth, gcred(sub, email)); x.mel = email; return x; };
const anonyme = async () => { const x = appli(); await signInAnonymously(x.auth); return x; };
async function proprietaire(k, sub) {
  const x = await anonyme(), b = 'trips/' + k, at = p => doc(x.db, p);
  await setDoc(at(b + '/meta/skkey'), { code: CODE }); await setDoc(at(b + '/skdev/' + x.uid), { code: CODE });
  await linkWithCredential(x.auth.currentUser, gcred(sub, sub + '@example.com')); await x.auth.currentUser.getIdToken(true);
  await setDoc(at(b + '/meta/owner'), { uid: x.uid }); await setDoc(at('skippers/' + x.uid), { k }); x.mel = sub + '@example.com';
  return x;
}

/* ---------- l'accès à la base, comme les écrans l'attendent ----------
   Les objets du moteur viennent d'un bac à sable : recopiés avant l'envoi (la base refuse un objet d'un autre monde).
   panne : {apres: n, code} coupe après n écritures réussies (réseau perdu en cours d'import). */
function acces(x, o = {}) {
  let ecrits = 0;
  const base = v => 'voyages/' + v, at = p => doc(x.db, p), tout = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
  const coupe = () => { if (o.panne && ecrits >= o.panne.apres) throw { code: o.panne.code }; }, fait = () => { ecrits++; };
  const dit = (quoi, e) => { if (process.env.LIRE_DIT) console.log('  [' + quoi + '] ' + (e && (e.code || e.message))); return e; };
  /* dans une fusion ou une mise à jour de fiche, « null » efface le champ (une légende ôtée du fichier ne reste pas en base) */
  const nuls = d => { const r = plain(d); for (const k of Object.keys(r)) if (r[k] === null) r[k] = deleteField(); return r; };
  return {
    moi: () => ({ uid: x.uid, google: !!x.mel, adresse: !!x.mel }),
    async liste() { const L = tout(await getDocs(query(collection(x.db, 'voyages'), where('proprio', '==', x.uid)))).map(f => ({ ...f, mien: true }));
      if (x.mel) for (const a of tout(await getDocs(query(collection(x.db, 'acces'), where('a', '==', x.mel))))) { try { const s = await getDoc(at(base(a.v))); if (s.exists() && !L.some(f => f.id === a.v)) L.push({ id: a.v, ...s.data(), mien: false }); } catch (e) { /* inachevé, retiré : invisible */ } }
      return L; },
    async fiche(v) { try { const s = await getDoc(at(base(v))); return s.exists() ? s.data() : null; } catch (e) { if (/permission/i.test(e.code + e.message)) return null; throw e; } },
    async dossier(v, c) { try { return tout(await getDocs(collection(x.db, base(v) + '/' + c))); } catch (e) { throw dit('dossier ' + c, e); } },
    async photos(v, mien) { const c = collection(x.db, base(v) + '/photos'); return tout(await getDocs(mien ? c : query(c, where('ouverte', '==', true), where('cachee', '==', false)))); },
    async photo(v, id) { const s = await getDoc(at(base(v) + '/photos/' + id)); return s.exists() ? s.data() : null; },
    async grande(v, id) { try { const s = await getDoc(at(base(v) + '/grandes/' + id)); return s.exists() ? s.data() : null; } catch (e) { if (/permission/i.test(e.code + e.message)) return null; throw e; } },
    /* Créer sans jamais écraser : la base ne sait pas refuser un « set » sur sa propre fiche, alors on regarde d'abord.
       Fiche lisible : elle existe, à moi. Lecture refusée : elle n'existe pas (ou n'est pas à moi, et l'écriture sera refusée). */
    async creer(v, fiche) { coupe(); if (o.lecturePanne) throw { code: 'unavailable' }; let s = null;
      /* seul un refus vaut « absente » : une lecture en panne ne doit jamais mener à écrire par-dessus un voyage complet */
      try { s = await getDoc(at(base(v))); } catch (e) { if (!/permission/i.test(e.code + e.message)) throw e; s = null; }
      if (s && s.exists()) throw { code: 'existe' };
      try { await setDoc(at(base(v)), plain(fiche)); } catch (e) { throw dit('creer', e); } fait(); },
    async majFiche(v, m) { coupe(); try { await updateDoc(at(base(v)), nuls(m)); } catch (e) { throw dit('majFiche', e); } fait(); },
    async lot(v, L) { coupe(); const b = writeBatch(x.db); for (const [c, id, d, mode] of L) { const r = at(base(v) + '/' + c + '/' + id); if (d === null) b.delete(r); else if (mode === 'fusion') b.set(r, nuls(d), { merge: true }); else b.set(r, plain(d)); } try { await b.commit(); } catch (e) { throw dit('lot ' + L.map(l => l[0] + '/' + l[1]).join(' '), e); } fait(); },
    async acces(v) { return tout(await getDocs(query(collection(x.db, 'acces'), where('p', '==', x.uid)))).filter(a => a.v === v); },
    async retirerAcces(id) { coupe(); try { await deleteDoc(at('acces/' + id)); } catch (e) { throw dit('retirerAcces', e); } fait(); },
    _panne(p) { o.panne = p; ecrits = 0; },
  };
}
/* tout ce que la base tient d'un voyage, lu par son propriétaire */
async function etat(x, id) { const cols = {}; let s;
  try { s = await getDoc(doc(x.db, 'voyages/' + id)); } catch (e) { return { fiche: null, cols }; } /* pas encore de fiche : la base refuse, comme pour un voyage d'un autre */
  for (const c of ['jours', 'lieux', 'prive', 'photos', 'grandes', 'retraits']) { const L = await getDocs(collection(x.db, 'voyages/' + id + '/' + c)); if (L.size) { cols[c] = {}; L.forEach(d => { cols[c][d.id] = d.data(); }); } }
  return { fiche: s.exists() ? s.data() : null, cols }; }
const IMG = 'data:image/jpeg;base64,';
function source(v = INV.voyage(), sans = []) { const f = plain(VF.voyFiltrer(v)), images = {};
  /* une image par photo, toujours la même pour le même identifiant (son numéro fait sa largeur) */
  for (const id of Object.keys(v.photos)) if (!sans.includes(id)) { const l = 320 + Number(id.slice(1)); images[id] = async () => INV.jpeg({ l }); }
  return { v: f.v, refus: f.refus, images }; }
const reglages = (x, rec = false) => ({ hex: sha(x.uid + ':iles-inventees'), rec, quand: 1000, empreinte: async o => sha(Buffer.from(o)).slice(0, 32),
  encoder: async o => ({ grande: IMG + 'G'.repeat(4000 + o.length), vignette: IMG + 'V'.repeat(400), l: 320, h: 240 }) });
const refuse = async (p, quoi) => { let r; try { r = await p; } catch (e) { return; } assert.ok(r === null || (Array.isArray(r) && !r.length), quoi + ' : obtenu au lieu d\'un refus'); };

const sk = await proprietaire(K, 'g-lire-' + T), ami = await parGoogle('g-lami-' + T, 'lami-' + T + '@example.com'), autre = await parGoogle('g-lautre-' + T, 'lautre-' + T + '@example.com'), anon = await anonyme();
const VY = acces(sk), ID = VF.voyIdDe(sha(sk.uid + ':iles-inventees'), false);

/* L1 : import complet, comparé à la base en mémoire qui sert aux essais d'écran */
{ const b = plain(await VF.voyImporter(VY, source(), reglages(sk)));
  assert.deepEqual([b.jours, b.etapes, b.lieux, b.photos, b.refus.length], [5, 9, 5, 5, 0], 'bilan');
  const E = await etat(sk, ID); assert.equal(E.fiche.etat, 'complet'); assert.equal(Object.keys(E.cols.photos).length, 5); assert.equal(Object.keys(E.cols.grandes).length, 5);
  for (const p of Object.values(E.cols.photos)) assert.ok(p.ouverte === false && p.cachee === false, 'photo entrée fermée');
  const M = VF.vyMemoire({ moi: { uid: sk.uid, google: true, mel: sk.mel, chef: true }, rec: false });
  await VF.voyImporter(M, source(), reglages(sk)); const m = plain(M._etat().voyages[ID]);
  assert.deepEqual(E.fiche, m.fiche, 'fiche : la vraie base et la base en mémoire diffèrent');
  for (const c of ['jours', 'lieux', 'prive', 'photos', 'grandes']) assert.deepEqual(E.cols[c], m.cols[c], c + ' : la vraie base et la base en mémoire diffèrent');
  const L = plain(await VF.voyListe(VY, false)); assert.equal(L.length, 1); assert.equal(L[0].titre, 'Îles Inventées'); assert.ok(!('proprio' in L[0]));
  const v = plain(await VF.voyLire(VY, ID, false)); assert.equal(v.photos.length, 5); assert.equal(v.suppose.length, 2); assert.ok(v.mien);
  console.log('L1 import complet, parité avec la base en mémoire : OK'); }

/* L2 : qui lit quoi */
{ const A = acces(ami), id = ID + '_' + sha(ami.mel);
  for (const [q, x] of [['désigné pas encore désigné', ami], ['Google non désigné', autre], ['anonyme', anon]]) {
    const B = acces(x); await assert.rejects(VF.voyLire(B, ID, false), e => e.code === 'refus', q + ' lit le voyage'); assert.equal((await VF.voyListe(B, false).catch(() => [])).length, 0, q + ' le voit dans sa liste'); }
  await setDoc(doc(sk.db, 'acces/' + id), { v: ID, a: ami.mel, p: sk.uid });
  let v = plain(await VF.voyLire(A, ID, false)); assert.equal(v.photos.length, 0, 'toutes les photos sont fermées'); assert.equal(Object.keys(v.jours).length, 5); assert.ok(!v.mien && !('suppose' in v));
  assert.equal(plain(await VF.voyListe(A, false)).length, 1, 'le désigné voit le voyage dans sa liste');
  await updateDoc(doc(sk.db, 'voyages/' + ID + '/photos/p001'), { ouverte: true }); await updateDoc(doc(sk.db, 'voyages/' + ID + '/photos/p002'), { ouverte: true, cachee: true });
  v = plain(await VF.voyLire(A, ID, false)); assert.deepEqual(v.photos.map(p => p.id), ['p001'], 'seule la photo ouverte et non cachée');
  assert.ok(await VF.voyGrande(A, ID, 'p001'), 'grande image de la photo ouverte');
  assert.equal(await VF.voyGrande(A, ID, 'p003'), null, 'grande image d\'une photo fermée'); assert.equal(await VF.voyGrande(A, ID, 'p002'), null, 'grande image d\'une photo cachée');
  await refuse(A.photo(ID, 'p003'), 'photo fermée'); await refuse(A.dossier(ID, 'prive'), 'dossier réservé'); await refuse(A.photos(ID, true), 'toutes les photos');
  await assert.rejects(A.lot(ID, [['jours', '2031-05-10', { titre: 'pirate' }, 'fusion']]), 'un désigné écrit'); await assert.rejects(A.majFiche(ID, { titre: 'pirate' }), 'un désigné change la fiche');
  await assert.rejects(VF.voyLire(acces(autre), ID, false), e => e.code === 'refus', 'désigné ailleurs');
  /* inachevé : le désigné ne lit plus rien, ni fiche ni contenu */
  await updateDoc(doc(sk.db, 'voyages/' + ID), { etat: 'import' });
  await assert.rejects(VF.voyLire(A, ID, false), e => e.code === 'refus', 'voyage inachevé lu par un désigné'); await refuse(A.dossier(ID, 'jours'), 'jours d\'un voyage inachevé'); await refuse(A.photos(ID, false), 'photos d\'un voyage inachevé');
  assert.equal(plain(await VF.voyListe(A, false)).length, 0, 'voyage inachevé dans la liste du désigné');
  await updateDoc(doc(sk.db, 'voyages/' + ID), { etat: 'complet' });
  console.log('L2 qui lit quoi : OK'); }

/* L3 : import coupé après chaque écriture, puis repris : jamais « complet » avant la fin, même résultat qu'un import d'une traite */
{ const sk3 = await proprietaire(K + '-3', 'g-lire3-' + T), id = VF.voyIdDe(sha(sk3.uid + ':iles-inventees'), false); let tours = 0;
  const ref = acces(sk3); await VF.voyImporter(ref, source(), reglages(sk3)); const but = await etat(sk3, id);
  await VF.voyEffacer(ref, id, false, () => {}); 
  const sk4 = await proprietaire(K + '-4', 'g-lire4-' + T), id4 = VF.voyIdDe(sha(sk4.uid + ':iles-inventees'), false);
  for (let k = 0; k < 40; k++) { const B = acces(sk4, { panne: { apres: k, code: 'unavailable' } }); tours++;
    try { await VF.voyImporter(B, source(), reglages(sk4)); break; } catch (e) { assert.equal(e.code, 'reseau', 'coupure ' + k + ' : ' + JSON.stringify(e).slice(0, 200));
      const E = await etat(sk4, id4); if (E.fiche) assert.equal(E.fiche.etat, 'import', 'coupure ' + k + ' : état'); } }
  const E = await etat(sk4, id4); assert.equal(E.fiche.etat, 'complet'); assert.ok(tours > 5, 'aucune coupure essayée');
  const sans = o => JSON.parse(JSON.stringify(o).split(sk4.uid).join('X').split(sk3.uid).join('X'));
  for (const c of ['jours', 'lieux', 'photos', 'grandes']) assert.deepEqual(sans(E.cols[c]), sans(but.cols[c]), c + ' après reprises');
  console.log('L3 import coupé ' + (tours - 1) + ' fois puis repris : OK'); }

/* L4 : relance sur un voyage complet : droits gardés, photo retirée jamais revenue, disparu du fichier retiré */
{ await setDoc(doc(sk.db, 'voyages/' + ID + '/retraits/p004'), { par: sk.uid }).catch(() => {}); 
  const v = INV.voyage(); delete v.photos.p005; v.photos.p001.legende = 'Refaite'; delete v.photos.p002.legende; delete v.voyage.resume; let vu = null;
  /* lecture de la fiche en panne : rien n'est écrit, le voyage reste complet */
  await assert.rejects(VF.voyImporter(acces(sk, { lecturePanne: true }), source(v), reglages(sk)), e => e.code === 'reseau'); assert.equal((await etat(sk, ID)).fiche.etat, 'complet', 'voyage écrasé après une lecture en panne');
  /* coupée en route : le désigné ne lit plus rien tant que le remplacement n'est pas fini */
  await assert.rejects(VF.voyImporter(acces(sk, { panne: { apres: 3, code: 'unavailable' } }), source(v), { ...reglages(sk), confirmer: async () => true }), e => e.code === 'reseau');
  assert.equal((await etat(sk, ID)).fiche.etat, 'import'); await assert.rejects(VF.voyLire(acces(ami), ID, false), e => e.code === 'refus', 'désigné lit un voyage à moitié remplacé');
  await updateDoc(doc(sk.db, 'voyages/' + ID), { etat: 'complet', reprise: false });
  const b = plain(await VF.voyImporter(VY, source(v), { ...reglages(sk), confirmer: async i => { vu = plain(i); return true; } }));
  assert.ok(vu && vu.photosRetirees === 1, 'avertissement : ' + JSON.stringify(vu)); assert.ok(b.relance);
  const E = await etat(sk, ID); assert.equal(E.fiche.etat, 'complet'); assert.ok(!E.cols.photos.p005 && !E.cols.grandes.p005, 'photo disparue du fichier');
  assert.equal(E.cols.photos.p001.ouverte, true, 'photo ouverte refermée par la relance'); assert.equal(E.cols.photos.p001.legende, 'Refaite');
  assert.ok(!('legende' in E.cols.photos.p002), 'légende ôtée du fichier restée en base'); assert.ok(!('resume' in E.fiche), 'résumé ôté du fichier resté sur la fiche'); assert.ok(!('vols' in E.fiche) && E.cols.prive.voyage.vols.length === 2, 'vols hors du dossier réservé');
  assert.equal(E.cols.photos.p002.cachee, true, 'photo cachée remise par la relance');
  const A = acces(ami); assert.deepEqual(plain(await VF.voyLire(A, ID, false)).photos.map(p => p.id), ['p001'], 'le désigné après relance');
  console.log('L4 relance : OK'); }

/* L5 : effacement coupé puis repris ; fiche gardée « retirée », plus rien pour personne, accès retirés */
{ const A = acces(ami);
  for (let k = 1; k < 30; k++) { const B = acces(sk, { panne: { apres: k, code: 'unavailable' } });
    try { await VF.voyEffacer(B, ID, false, () => {}); break; } catch (e) { assert.equal(e.code, 'reseau');
      await assert.rejects(VF.voyLire(A, ID, false), x => x.code === 'refus', 'désigné lit un voyage en cours d\'effacement (coupure ' + k + ')'); } }
  const E = await etat(sk, ID); assert.equal(E.fiche.etat, 'retire'); assert.ok(!E.fiche.titre, 'fiche non vidée');
  assert.deepEqual(Object.keys(E.cols).filter(c => c !== 'retraits'), [], 'dossiers restés');
  assert.equal((await getDocs(query(collection(sk.db, 'acces'), where('p', '==', sk.uid)))).size, 0, 'accès restés');
  assert.equal(plain(await VF.voyListe(VY, false)).length, 0); await assert.rejects(VF.voyLire(A, ID, false), x => x.code === 'refus');
  console.log('L5 effacement coupé puis repris : OK'); }
console.log('lire-emu : tout passe'); process.exit(0);
