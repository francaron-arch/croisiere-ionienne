/* Les droits de la 3.0 (#32, #395, #401, #406, #407) sur un faux Firebase (émulateur), avec les règles
   firestore.rules telles qu'elles seront collées. Aucune donnée réelle, adresses inventées (example.com).
   Sommaire : B31 contenu du voyage en base · B32 fiche d'un voyage passé · B33 accès par personne
              B34 contenu · B35 photos cachées · B36 ajouts · B37 historique et vitrine · B38 voyage déclaré en base.
   Importé par owner-emu.mjs et importe rules-emu.mjs : les trois se suivent (npm run test:rules).

   Documents lus par une règle (Firestore en permet 10 par écriture ou lecture simple) ; les cas les plus lourds :
     historique d'une recette (rec_) d'un voyage déclaré en base : skippers, owner et skdev de la recette, owner et skdev
       du vrai voyage, conf/pub, pub/<lien>, declares = 8 (marge 2) ; d'un voyage de la liste : 7 ; sans recette : 5
     fiche d'un voyage passé créée : skippers, owner, skdev = 3 (6 depuis la recette d'un voyage déclaré en base)
     ajout écrit : fiche, accès, auteurs, retraits = 4 ; photo ou ajout caché : 3 ; marque de retrait par l'auteur : 2
     écriture d'équipage dans un voyage déclaré en base : declares, histoire = 2 ; par le skipper : 3 ou 4
     vitrine écrite : skippers, owner, skdev, histoire, declares = 5 au plus
   Essayé ci-dessous : B37 (historique de la recette), B38 (voyage déclaré en base, usage plein). */
import './rules-emu.mjs'; // attendu en entier avant de commencer : chaque fichier pose ses propres voyages déclarés, jamais deux à la fois
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, collection, doc, setDoc, getDoc, getDocs, deleteDoc, updateDoc, query, where, writeBatch,
  serverTimestamp, Timestamp, increment, deleteField } from 'firebase/firestore';
import { getAuth, signInAnonymously, connectAuthEmulator, GoogleAuthProvider, linkWithCredential, signInWithCredential,
  createUserWithEmailAndPassword } from 'firebase/auth';
import { declarer, modele } from './regles-emu.mjs';

const T = Date.now(), K = 'voyage-v3-' + T, K2 = 'voyage-v3b-' + T, CODE = 'codeskipper-test';
const sha = t => createHash('sha256').update(t).digest('hex');
await declarer(K, K2);
let n = 0;
function appli() {
  const app = initializeApp({ apiKey: 'fake-api-key', projectId: 'demo-ion27' }, 'v' + (n++));
  const db = getFirestore(app), auth = getAuth(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8085); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  return { db, auth, get uid() { return auth.currentUser.uid; } };
}
const anonyme = async () => { const x = appli(); await signInAnonymously(x.auth); return x; };
const gcred = (sub, email, verifiee = true) => GoogleAuthProvider.credential(JSON.stringify({ sub, email, email_verified: verifiee }));
// connexion Google directe, comme le fera la seconde appli Firebase de la 3.0 (#395)
const parGoogle = async (sub, email, verifiee = true) => { const x = appli(); await signInWithCredential(x.auth, gcred(sub, email, verifiee)); return x; };
const denied = (p, what) => assert.rejects(p, /permission|PERMISSION/, what + ' aurait dû être refusé');
const at = (x, p) => doc(x.db, p);
const lire = async (x, p) => (await getDoc(at(x, p))).exists();

/* Un skipper propriétaire Google d'un voyage déclaré : code, appareil, compte Google relié, propriétaire, fiche skippers. */
async function proprietaire(k, sub) {
  const x = await anonyme(), b = 'trips/' + k;
  await setDoc(at(x, b + '/meta/skkey'), { code: CODE }); await setDoc(at(x, b + '/skdev/' + x.uid), { code: CODE });
  await linkWithCredential(x.auth.currentUser, gcred(sub, sub + '@example.com')); await x.auth.currentUser.getIdToken(true);
  await setDoc(at(x, b + '/meta/owner'), { uid: x.uid }); await setDoc(at(x, 'skippers/' + x.uid), { k });
  return x;
}
const pr = await proprietaire(K, 'g-proprio-' + T), pr2 = await proprietaire(K2, 'g-proprio2-' + T);
const eq = await anonyme(), out = appli(), base = 'trips/' + K;
const AMI = 'ami-' + T + '@example.com', AMI2 = 'autre-' + T + '@example.com', NONV = 'nonverif-' + T + '@example.com', MDP = 'mdp-' + T + '@example.com';
const ami = await parGoogle('g-ami-' + T, AMI), ami2 = await parGoogle('g-ami2-' + T, AMI2);
const inconnu = await parGoogle('g-inconnu-' + T, 'inconnu-' + T + '@example.com'), nonv = await parGoogle('g-nonv-' + T, NONV, false);
// un compte par mot de passe à l'adresse d'un désigné, puis relié à Google : l'adresse n'a jamais été prouvée
const mdp = appli(); await createUserWithEmailAndPassword(mdp.auth, MDP, 'motdepasse-essai');
await linkWithCredential(mdp.auth.currentUser, gcred('g-mdp-' + T, 'ailleurs-' + T + '@example.com')); await mdp.auth.currentUser.getIdToken(true);
const tous = { 'sans connexion': out, 'équipier anonyme': eq, 'Google non désigné': inconnu, 'adresse non vérifiée': nonv, 'compte mot de passe': mdp, 'autre propriétaire': pr2 };

/* B31 : contenu du voyage en base, trips/<clé>/voyage : l'équipage lit, le skipper seul écrit. */
await setDoc(at(pr, base + '/voyage/fiche'), { nom: 'Essai', debut: '2030-01-01' });
assert.ok(await lire(eq, base + '/voyage/fiche')); await getDocs(collection(eq.db, base + '/voyage'));
await denied(setDoc(at(eq, base + '/voyage/fiche'), { nom: 'pirate' }), 'contenu du voyage écrit par un équipier');
await denied(deleteDoc(at(eq, base + '/voyage/fiche')), 'contenu du voyage supprimé par un équipier');
await denied(getDoc(at(out, base + '/voyage/fiche')), 'contenu du voyage lu sans connexion');
await denied(setDoc(at(pr2, base + '/voyage/x'), { nom: 'x' }), 'contenu du voyage écrit par le skipper d’un autre voyage');
console.log('B31 contenu du voyage en base : OK');

/* B32 : fiche d'un voyage passé. */
const V = 'essai-' + T, vp = 'voyages/' + V, V2 = 'essai2-' + T;
for (const [q, x] of Object.entries(tous).filter(([q]) => q !== 'autre propriétaire')) {
  if (x !== out) await denied(setDoc(at(x, vp), { proprio: x.uid, nom: 'x' }), 'voyage passé créé par ' + q);
  else await denied(setDoc(at(x, vp), { proprio: 'x' }), 'voyage passé créé ' + q);
}
await denied(setDoc(at(ami, vp), { proprio: ami.uid }), 'voyage passé créé par une personne désignée ailleurs');
await denied(setDoc(at(pr, vp), { proprio: pr2.uid, nom: 'x' }), 'voyage passé créé au nom d’un autre');
await denied(setDoc(at(pr, 'voyages/Essai_' + T), { proprio: pr.uid }), 'identifiant de voyage avec majuscule et souligné');
await setDoc(at(pr, vp), { proprio: pr.uid, nom: 'Voyage inventé', etat: 'complet' });
await setDoc(at(pr2, 'voyages/' + V2), { proprio: pr2.uid, nom: 'Autre voyage' });
await updateDoc(at(pr, vp), { nom: 'Voyage inventé, corrigé' });
await denied(updateDoc(at(pr, vp), { proprio: pr2.uid }), 'voyage donné à un autre propriétaire');
await denied(updateDoc(at(pr2, vp), { nom: 'pirate' }), 'voyage modifié par un autre propriétaire');
await denied(setDoc(at(pr2, vp), { proprio: pr2.uid }), 'voyage repris par un autre propriétaire');
await denied(deleteDoc(at(pr2, vp)), 'voyage supprimé par un autre propriétaire');
await denied(deleteDoc(at(pr, vp)), 'fiche de voyage supprimée (elle se retire par un état, jamais supprimée : personne ne reprend son nom)');
await setDoc(at(pr, 'voyages/rec-essai-' + T), { proprio: pr.uid, nom: 'Essai de recette' });
for (const mauvais of ['-tiret-' + T, 'x'.repeat(41)]) await denied(setDoc(at(pr, 'voyages/' + mauvais), { proprio: pr.uid }), 'identifiant de voyage refusé : ' + mauvais.slice(0, 8));
assert.equal((await getDocs(query(collection(pr.db, 'voyages'), where('proprio', '==', pr.uid)))).size, 2, 'le propriétaire liste ses voyages');
await denied(getDocs(collection(pr.db, 'voyages')), 'liste de tous les voyages passés');
await denied(getDocs(query(collection(pr.db, 'voyages'), where('proprio', '==', pr2.uid))), 'liste des voyages d’un autre');
for (const [q, x] of Object.entries(tous)) {
  await denied(getDoc(at(x, vp)), 'fiche du voyage lue par : ' + q);
  await denied(getDoc(at(x, 'voyages/nexiste-pas-' + T)), 'voyage inexistant lu par : ' + q); // même refus : on ne devine pas ce qui existe
  await denied(getDocs(collection(x.db, 'voyages')), 'liste des voyages par : ' + q);
}
console.log('B32 fiche d’un voyage passé : OK');

/* B33 : accès par personne. */
const acc = (v, a) => 'acces/' + v + '_' + sha(a), fiche = (v, a, p) => ({ v, a, p });
await denied(setDoc(at(pr, acc('pasla-' + T, AMI)), fiche('pasla-' + T, AMI, pr.uid)), 'accès posé avant la fiche du voyage');
await denied(setDoc(at(pr2, acc(V, AMI)), fiche(V, AMI, pr2.uid)), 'accès posé sur le voyage d’un autre');
await denied(setDoc(at(pr2, acc(V, AMI)), fiche(V, AMI, pr.uid)), 'accès posé au nom du vrai propriétaire');
await denied(setDoc(at(ami, acc(V, AMI)), fiche(V, AMI, ami.uid)), 'accès que l’on se donne soi-même');
await denied(setDoc(at(pr, acc(V, AMI.toUpperCase())), fiche(V, AMI.toUpperCase(), pr.uid)), 'adresse en majuscules');
await denied(setDoc(at(pr, 'acces/' + V + '_abc'), fiche(V, AMI, pr.uid)), 'identifiant qui ne vient pas de l’adresse');
await denied(setDoc(at(pr, acc(V2, AMI)), fiche(V, AMI, pr.uid)), 'identifiant d’un autre voyage');
await denied(setDoc(at(pr, acc(V, AMI)), { ...fiche(V, AMI, pr.uid), role: 'admin' }), 'champ en trop sur un accès');
await denied(setDoc(at(pr, acc(V, AMI)), { v: V, p: pr.uid }), 'accès sans adresse');
await denied(setDoc(at(pr, acc(V, 'pas-une-adresse')), fiche(V, 'pas-une-adresse', pr.uid)), 'adresse mal formée');
{ const a = 'ligne\n' + AMI; await denied(setDoc(at(pr, acc(V, a)), fiche(V, a, pr.uid)), 'adresse avec un retour à la ligne'); }
for (const a of [AMI, AMI2, NONV, MDP]) await setDoc(at(pr, acc(V, a)), fiche(V, a, pr.uid));
await setDoc(at(pr2, acc(V2, AMI2)), fiche(V2, AMI2, pr2.uid));
// un voyage qui s'efface ou qui est effacé ne reçoit plus d'accès (il revivrait à un nouvel import) ; en import, oui
{ const x = 'tard-' + T + '@example.com', avant = (await getDoc(at(pr2, 'voyages/' + V2))).data().etat; for (const e of ['retrait', 'retire']) { await updateDoc(at(pr2, 'voyages/' + V2), { etat: e }); await denied(setDoc(at(pr2, acc(V2, x)), fiche(V2, x, pr2.uid)), 'accès donné à un voyage « ' + e + ' »'); }
  await updateDoc(at(pr2, 'voyages/' + V2), { etat: 'import' }); await setDoc(at(pr2, acc(V2, x)), fiche(V2, x, pr2.uid)); await deleteDoc(at(pr2, acc(V2, x))); await updateDoc(at(pr2, 'voyages/' + V2), { etat: avant === undefined ? deleteField() : avant }); }
await denied(setDoc(at(pr, acc(V, AMI)), fiche(V, AMI, pr.uid)), 'accès réécrit (jamais de modification)');
// qui lit quoi : le propriétaire les siens, la personne les siens, personne ceux d'un autre
assert.equal((await getDocs(query(collection(pr.db, 'acces'), where('p', '==', pr.uid)))).size, 4);
assert.equal((await getDocs(query(collection(ami2.db, 'acces'), where('a', '==', AMI2)))).size, 2, 'la personne liste ses voyages');
assert.ok(await lire(ami, acc(V, AMI)));
await denied(getDoc(at(ami, acc(V, AMI2))), 'accès d’un autre lu par une personne désignée');
await denied(getDocs(collection(ami.db, 'acces')), 'liste de tous les accès');
await denied(getDocs(query(collection(ami.db, 'acces'), where('a', '==', AMI2))), 'liste des accès d’une autre adresse');
await denied(getDocs(query(collection(ami.db, 'acces'), where('v', '==', V))), 'liste des personnes d’un voyage par une désignée');
await denied(getDocs(query(collection(pr2.db, 'acces'), where('p', '==', pr.uid))), 'liste des accès d’un autre propriétaire');
for (const [q, x] of Object.entries(tous)) await denied(getDoc(at(x, acc(V, AMI))), 'accès lu par : ' + q);
await denied(getDoc(at(nonv, acc(V, NONV))), 'son accès lu avec une adresse non vérifiée');
await denied(getDocs(query(collection(nonv.db, 'acces'), where('a', '==', NONV))), 'ses accès listés avec une adresse non vérifiée');
await denied(deleteDoc(at(pr2, acc(V, AMI))), 'accès retiré par un autre propriétaire');
await denied(getDoc(at(mdp, acc(V, MDP))), 'son accès lu avec un compte par mot de passe');
await denied(deleteDoc(at(ami, acc(V, AMI2))), 'accès retiré par une personne désignée');
// la fiche du voyage : lue par la désignée, pas par les autres ; l'adresse du jeton peut porter des majuscules
assert.ok(await lire(ami, vp)); assert.ok(await lire(pr, vp));
await denied(getDoc(at(ami, 'voyages/' + V2)), 'voyage où l’on n’est pas désigné');
// la fiche doit dire « complet » : rien pour un désigné pendant un import, un effacement en cours, ni après le retrait
await setDoc(at(pr, vp + '/jours/etat'), { t: 'x' });
for (const etat of ['import', 'retrait', 'retire', 'Complet', null]) {
  await updateDoc(at(pr, vp), { etat: etat === null ? deleteField() : etat });
  await denied(getDoc(at(ami, vp)), 'fiche lue par une désignée, état ' + etat); await denied(getDoc(at(ami, vp + '/jours/etat')), 'jour lu par une désignée, état ' + etat);
  await denied(getDocs(collection(ami.db, vp + '/jours')), 'jours listés par une désignée, état ' + etat);
  assert.ok(await lire(pr, vp + '/jours/etat'), 'le propriétaire lit toujours');
}
await updateDoc(at(pr, vp), { etat: 'complet' }); assert.ok(await lire(ami, vp + '/jours/etat')); await deleteDoc(at(pr, vp + '/jours/etat'));
await denied(getDoc(at(nonv, vp)), 'voyage lu avec une adresse non vérifiée');
await denied(getDoc(at(mdp, vp)), 'voyage lu avec un compte par mot de passe à l’adresse désignée');
{
  const MAJ = 'Maj-' + T + '@Example.com', maj = await parGoogle('g-maj-' + T, MAJ);
  await setDoc(at(pr, acc(V, MAJ.toLowerCase())), fiche(V, MAJ.toLowerCase(), pr.uid));
  assert.ok(await lire(maj, vp), 'adresse Google écrite avec des majuscules');
  await deleteDoc(at(pr, acc(V, MAJ.toLowerCase())));
  await denied(getDoc(at(maj, vp)), 'voyage lu après le retrait de l’accès');
}
{ const a = 'g-proprio2-' + T + '@example.com'; await setDoc(at(pr, acc(V, a)), fiche(V, a, pr.uid));
  await pr2.auth.currentUser.getIdToken(true);
  // un skipper (compte anonyme relié à Google) désigné chez un autre : reconnu si son jeton porte l'adresse vérifiée,
  // quel que soit « sign_in_provider » ; sinon refusé (l'appli lui demandera alors la connexion Google directe)
  const j = (await pr2.auth.currentUser.getIdTokenResult()).claims;
  if (j.email === a && j.email_verified === true) assert.ok(await lire(pr2, vp), 'skipper relié à Google, désigné chez un autre');
  else await denied(getDoc(at(pr2, vp)), 'compte relié à Google dont le jeton ne porte pas l’adresse vérifiée');
  console.log('   (jeton d’un compte anonyme relié à Google, sur l’émulateur : fournisseur ' + j.firebase.sign_in_provider + ', adresse ' + (j.email ? 'présente' : 'absente') + ', vérifiée ' + j.email_verified + ')');
  await deleteDoc(at(pr, acc(V, a))); }
console.log('B33 accès par personne : OK');

/* B34 : jours, lieux, traces. */
for (const c of ['jours', 'lieux', 'traces', 'equipage', 'textes']) {
  const d = vp + '/' + c + '/a1';
  await setDoc(at(pr, d), { t: 'Texte inventé' });
  assert.ok(await lire(ami, d)); assert.equal((await getDocs(collection(ami.db, vp + '/' + c))).size, 1);
  assert.equal((await getDocs(collection(pr.db, vp + '/' + c))).size, 1);
  await denied(setDoc(at(ami, d), { t: 'pirate' }), c + ' écrit par une personne désignée');
  await denied(deleteDoc(at(ami, d)), c + ' supprimé par une personne désignée');
  for (const [q, x] of Object.entries(tous)) {
    await denied(getDoc(at(x, d)), c + ' lu par : ' + q); await denied(getDocs(collection(x.db, vp + '/' + c)), c + ' listé par : ' + q);
    await denied(setDoc(at(x, d), { t: 'x' }), c + ' écrit par : ' + q);
  }
  await denied(getDoc(at(ami, 'voyages/' + V2 + '/' + c + '/a1')), c + ' d’un voyage où l’on n’est pas désigné');
  await denied(getDoc(at(ami, 'voyages/nexiste-pas-' + T + '/' + c + '/a1')), c + ' d’un voyage inexistant');
}
await denied(setDoc(at(pr, vp + '/inventes/a1'), { t: 'x' }), 'dossier inventé dans un voyage passé');
// réservé au propriétaire
await setDoc(at(pr, vp + '/prive/notes'), { t: 'Brouillon' }); assert.ok(await lire(pr, vp + '/prive/notes'));
for (const [q, x] of Object.entries({ ...tous, 'personne désignée': ami })) { await denied(getDoc(at(x, vp + '/prive/notes')), 'dossier privé lu par : ' + q); await denied(setDoc(at(x, vp + '/prive/x'), { t: 'x' }), 'dossier privé écrit par : ' + q); }
await denied(getDoc(at(pr, 'voyages/nexiste-pas-' + T + '/jours/a1')), 'jour d’un voyage inexistant, même pour un propriétaire');
console.log('B34 contenu d’un voyage passé : OK');

/* B35 : photos (#401). */
const ph = vp + '/photos/', IMG = 'data:image/jpeg;base64,AAAA', photo = (ouverte, cachee = false) => ({ img: IMG, legende: 'Inventée', jour: 'j1', ouverte, cachee });
await denied(setDoc(at(pr, ph + 'x'), { img: IMG, ouverte: true }), 'photo sans « cachee »');
await denied(setDoc(at(pr, ph + 'x'), { img: IMG, ouverte: 'oui', cachee: false }), 'photo avec « ouverte » qui n’est pas oui ou non');
await setDoc(at(pr, ph + 'o1'), photo(true)); await setDoc(at(pr, ph + 'o2'), photo(true)); await setDoc(at(pr, ph + 'f1'), photo(false)); await setDoc(at(pr, ph + 'c1'), photo(true, true));
const visibles = x => getDocs(query(collection(x.db, vp + '/photos'), where('ouverte', '==', true), where('cachee', '==', false)));
assert.equal((await visibles(ami)).size, 2); assert.equal((await getDocs(collection(pr.db, vp + '/photos'))).size, 4);
await denied(getDocs(collection(ami.db, vp + '/photos')), 'liste de toutes les photos par une personne désignée');
await denied(getDocs(query(collection(ami.db, vp + '/photos'), where('ouverte', '==', true))), 'liste des photos sans le filtre « non cachée »');
await denied(getDoc(at(ami, ph + 'f1')), 'photo non ouverte'); await denied(getDoc(at(ami, ph + 'c1')), 'photo cachée');
for (const [q, x] of Object.entries(tous)) { await denied(getDoc(at(x, ph + 'o1')), 'photo lue par : ' + q); await denied(visibles(x), 'photos listées par : ' + q); }
const au = vp + '/auteurs/';
const cacher = x => ({ cachee: true, cacheePar: x.uid, cacheeAt: serverTimestamp() }), remettre = () => ({ cachee: false, cacheePar: deleteField(), cacheeAt: deleteField() }),
  remettreSigne = x => ({ cachee: false, cacheePar: x.uid, cacheeAt: serverTimestamp() });
await denied(updateDoc(at(ami, ph + 'o1'), { legende: 'pirate' }), 'légende changée par une personne désignée');
await denied(updateDoc(at(ami, ph + 'o1'), { ...cacher(ami), legende: 'pirate' }), 'photo cachée avec un autre champ changé');
await denied(updateDoc(at(ami, ph + 'o1'), { ...cacher(ami), ouverte: false }), 'photo fermée par une personne désignée');
await denied(updateDoc(at(ami, ph + 'o1'), { cachee: true, cacheePar: ami2.uid, cacheeAt: serverTimestamp() }), 'photo cachée au nom d’un autre');
await denied(updateDoc(at(ami, ph + 'o1'), { cachee: true, cacheePar: ami.uid, cacheeAt: Timestamp.fromMillis(1) }), 'photo cachée avec une heure inventée');
await denied(updateDoc(at(ami, ph + 'o1'), { cachee: true }), 'photo cachée sans dire par qui');
await denied(updateDoc(at(ami, ph + 'f1'), cacher(ami)), 'photo non ouverte cachée par une personne désignée');
await denied(updateDoc(at(ami, ph + 'c1'), remettre(ami)), 'photo cachée par le propriétaire, remise par une désignée');
await denied(updateDoc(at(ami, ph + 'f1'), { ouverte: true }), 'photo ouverte par une personne désignée');
await denied(deleteDoc(at(ami, ph + 'o1')), 'photo supprimée par une personne désignée');
for (const [q, x] of Object.entries(tous)) if (x !== out) await denied(updateDoc(at(x, ph + 'o1'), cacher(x)), 'photo cachée par : ' + q);
await denied(updateDoc(at(ami, ph + 'o1'), cacher(ami)), 'photo cachée sans avoir laissé son adresse au propriétaire');
await setDoc(at(ami, au + ami.uid), { a: AMI }); await setDoc(at(ami2, au + ami2.uid), { a: AMI2 });
await denied(setDoc(at(pr, ph + 'x'), { ...photo(true, true), cacheePar: ami.uid }), 'photo créée cachée au nom d’un autre');
await denied(setDoc(at(ami, ph + 'x'), photo(true)), 'photo créée par une personne désignée');
await updateDoc(at(ami, ph + 'o1'), cacher(ami));
await denied(getDoc(at(ami, ph + 'o1')), 'photo relue après l’avoir cachée'); assert.equal((await visibles(ami2)).size, 1);
await denied(updateDoc(at(ami2, ph + 'o1'), remettre(ami2)), 'photo remise par une autre personne désignée');
await denied(updateDoc(at(ami, ph + 'o1'), remettreSigne(ami)), 'photo remise en laissant son nom');
await denied(updateDoc(at(ami, ph + 'o1'), { cachee: false }), 'photo remise sans ôter son nom');
await denied(updateDoc(at(ami, ph + 'o1'), { cachee: false, cacheePar: deleteField() }), 'photo remise en laissant l’heure');
await updateDoc(at(ami, ph + 'o1'), remettre(ami)); assert.ok(await lire(ami2, ph + 'o1'), 'annuler tout de suite remet la photo');
{ const d = (await getDoc(at(ami2, ph + 'o1'))).data(); assert.ok(!('cacheePar' in d) && !('cacheeAt' in d), 'photo remise : plus de trace de qui l’avait cachée'); }
// cachée, remise, puis cachée par le propriétaire (« cachee » seul suffit : plus aucun nom sur la photo)
await updateDoc(at(pr, ph + 'o1'), { cachee: true }); await updateDoc(at(pr, ph + 'o1'), { cachee: false });
await updateDoc(at(pr, ph + 'o1'), { legende: 'Corrigée' }); await updateDoc(at(pr, ph + 'o1'), { ouverte: false }); await updateDoc(at(pr, ph + 'o1'), { ouverte: true }); // le propriétaire retouche et referme une photo cachée puis remise
// plus de 10 minutes après : seul le propriétaire remet
await updateDoc(at(ami, ph + 'o2'), cacher(ami)); await updateDoc(at(pr, ph + 'o2'), { cacheeAt: Timestamp.fromMillis(Date.now() - 11 * 60000) });
await denied(updateDoc(at(ami, ph + 'o2'), remettre(ami)), 'photo remise plus de 10 minutes après');
await denied(updateDoc(at(pr, ph + 'o2'), { cachee: false }), 'photo remise par le propriétaire en laissant le nom de qui l’avait cachée');
await updateDoc(at(pr, ph + 'o2'), remettre()); assert.ok(await lire(ami, ph + 'o2'));
// le propriétaire cache lui-même : il ne laisse le nom de personne, et un désigné ne peut pas remettre
await denied(updateDoc(at(pr, ph + 'o2'), { cachee: true, cacheePar: ami.uid }), 'photo cachée par le propriétaire en laissant le nom d’un désigné');
await updateDoc(at(pr, ph + 'o2'), { cachee: true, cacheePar: deleteField(), cacheeAt: deleteField() });
await denied(updateDoc(at(ami, ph + 'o2'), remettre(ami)), 'photo cachée par le propriétaire, remise par un désigné');
await updateDoc(at(pr, ph + 'o2'), { cachee: false });
// l'image entière : une par une, seulement si la photo est ouverte et non cachée
const gr = vp + '/grandes/';
for (const id of ['o1', 'f1', 'c1']) await setDoc(at(pr, gr + id), { img: IMG });
assert.ok(await lire(ami, gr + 'o1')); assert.equal((await getDocs(collection(pr.db, vp + '/grandes'))).size, 3);
await denied(getDoc(at(ami, gr + 'f1')), 'grande image d’une photo non ouverte'); await denied(getDoc(at(ami, gr + 'c1')), 'grande image d’une photo cachée');
await denied(getDocs(collection(ami.db, vp + '/grandes')), 'liste des grandes images par une personne désignée');
await denied(setDoc(at(ami, gr + 'o1'), { img: IMG }), 'grande image écrite par une personne désignée');
await denied(getDoc(at(ami, gr + 'nexiste-pas')), 'grande image sans photo');
for (const [q, x] of Object.entries(tous)) await denied(getDoc(at(x, gr + 'o1')), 'grande image lue par : ' + q);
await updateDoc(at(ami, ph + 'o1'), cacher(ami)); await denied(getDoc(at(ami2, gr + 'o1')), 'grande image d’une photo qu’on vient de cacher');
await updateDoc(at(ami, ph + 'o1'), remettre(ami));
console.log('B35 photos cachées : OK');

/* B36 : ajouts des personnes désignées (#406). */
const re = vp + '/retraits/';
const aj = vp + '/ajouts/', ajout = (x, plus = {}) => ({ par: x.uid, nom: 'Prénom inventé', texte: 'Souvenir inventé', jour: 'j1', at: serverTimestamp(), cachee: false, ...plus });
await setDoc(at(ami, aj + ami.uid + '_00'), ajout(ami)); await setDoc(at(ami, aj + ami.uid + '_99'), ajout(ami, { img: IMG, lieu: 'l1', etape: 'e2', photo: 'o1' }));
await setDoc(at(ami2, aj + ami2.uid + '_00'), ajout(ami2));
for (const [id, d, q] of [
  [ami.uid + '_100', ajout(ami), 'un 101e ajout'], [ami.uid + '_1', ajout(ami), 'identifiant court'], [ami.uid + 'x_01', ajout(ami), 'identifiant allongé'],
  ['libre', ajout(ami), 'identifiant libre'], [ami2.uid + '_01', ajout(ami), 'identifiant d’un autre'], [ami2.uid + '_01', ajout(ami2), 'ajout au nom d’un autre'],
  [ami.uid + '_01', ajout(ami, { a: AMI }), 'adresse dans un ajout'], [ami.uid + '_01', ajout(ami, { texte: 'x'.repeat(2001) }), 'texte trop long'],
  [ami.uid + '_01', ajout(ami, { texte: 12 }), 'texte qui n’en est pas un'], [ami.uid + '_01', ajout(ami, { img: 'data:image/svg+xml;base64,AAAA' }), 'image qui n’est pas un JPEG'],
  [ami.uid + '_01', ajout(ami, { img: IMG + 'A'.repeat(300000) }), 'image trop lourde'], [ami.uid + '_01', ajout(ami, { jour: 'j'.repeat(41) }), 'jour trop long'],
  [ami.uid + '_01', ajout(ami, { at: Timestamp.fromMillis(1) }), 'heure inventée'], [ami.uid + '_01', { par: ami.uid, at: serverTimestamp(), cachee: false }, 'ajout sans texte'],
  [ami.uid + '_01', ajout(ami, { nom: 'n'.repeat(41) }), 'nom trop long'], [ami.uid + '_01', ajout(ami, { etape: 'e'.repeat(41) }), 'étape trop longue'], [ami.uid + '_01', ajout(ami, { photo: 'p'.repeat(41) }), 'photo citée trop longue'],
  [ami.uid + '_01', ajout(ami, { proprio: ami.uid }), 'champ « proprio » dans un ajout'], [ami.uid + '_01', ajout(ami, { cachee: true }), 'ajout créé déjà caché'],
  [ami.uid + '_01', ajout(ami, { cacheePar: ami2.uid }), 'ajout créé avec un « caché par »'], [ami.uid + '_01', (({ cachee, ...r }) => r)(ajout(ami)), 'ajout sans « cachee »'],
]) await denied(setDoc(at(ami, aj + id), d), q);
for (const [q, x] of Object.entries(tous)) {
  if (x !== out) await denied(setDoc(at(x, aj + x.uid + '_00'), ajout(x)), 'ajout écrit par : ' + q);
  await denied(getDoc(at(x, aj + ami.uid + '_00')), 'ajout lu par : ' + q); await denied(getDocs(collection(x.db, vp + '/ajouts')), 'ajouts listés par : ' + q);
  await denied(deleteDoc(at(x, aj + ami.uid + '_00')), 'ajout supprimé par : ' + q);
}
const lus = x => getDocs(query(collection(x.db, vp + '/ajouts'), where('cachee', '==', false)));
assert.equal((await lus(ami2)).size, 3); assert.equal((await getDocs(collection(pr.db, vp + '/ajouts'))).size, 3);
await denied(getDocs(collection(ami2.db, vp + '/ajouts')), 'ajouts listés par une désignée sans le filtre « non caché »');
// une personne qui figure sur l'image d'un ajout le cache ; l'auteur ne peut pas le remettre en modifiant son ajout
await updateDoc(at(ami2, aj + ami.uid + '_99'), cacher(ami2));
assert.equal((await lus(ami)).size, 2); await denied(getDoc(at(ami, aj + ami.uid + '_99')), 'ajout caché relu par son auteur');
await denied(setDoc(at(ami, aj + ami.uid + '_99'), ajout(ami, { img: IMG })), 'ajout caché par un autre, remis par son auteur en le réécrivant');
await denied(updateDoc(at(ami, aj + ami.uid + '_99'), remettre(ami)), 'ajout caché par un autre, remis par son auteur');
await denied(updateDoc(at(ami2, aj + ami.uid + '_99'), { ...remettre(ami2), texte: 'pirate' }), 'texte changé en remettant un ajout');
await denied(deleteDoc(at(ami, aj + ami.uid + '_99')), 'ajout caché supprimé par son auteur (il le recréerait visible)');
await denied(setDoc(at(ami, re + ami.uid + '_99'), { at: serverTimestamp() }), 'retrait marqué sur un ajout caché, qui reste en base');
await denied(updateDoc(at(ami, aj + ami.uid + '_99'), { texte: 'changé pendant qu’il est caché', at: serverTimestamp() }), 'ajout caché modifié par son auteur');
await denied(updateDoc(at(ami2, aj + ami.uid + '_99'), remettreSigne(ami2)), 'ajout remis en laissant son nom');
await updateDoc(at(ami2, aj + ami.uid + '_99'), remettre(ami2)); assert.equal((await lus(ami)).size, 3);
// le propriétaire cache et remet un ajout, sans pouvoir le réécrire ; un désigné ne remet pas ce qu'il a caché
await denied(updateDoc(at(pr, aj + ami.uid + '_99'), { cachee: true, cacheePar: ami2.uid }), 'ajout caché par le propriétaire au nom d’un désigné');
await updateDoc(at(pr, aj + ami.uid + '_99'), { cachee: true, cacheePar: deleteField(), cacheeAt: deleteField() }); await denied(updateDoc(at(ami, aj + ami.uid + '_99'), remettre(ami)), 'ajout caché par le propriétaire, remis par son auteur');
await denied(updateDoc(at(pr, aj + ami.uid + '_99'), { cachee: false, texte: 'réécrit' }), 'texte changé par le propriétaire en remettant un ajout');
await updateDoc(at(pr, aj + ami.uid + '_99'), { cachee: false }); assert.equal((await lus(ami)).size, 3);
for (const [q, x] of Object.entries(tous)) if (x !== out) await denied(updateDoc(at(x, aj + ami.uid + '_99'), cacher(x)), 'ajout caché par : ' + q);
await setDoc(at(ami, aj + ami.uid + '_00'), ajout(ami, { texte: 'Corrigé' }));
await denied(setDoc(at(ami2, aj + ami.uid + '_00'), ajout(ami2)), 'ajout d’un autre réécrit');
await denied(updateDoc(at(ami2, aj + ami.uid + '_00'), { texte: 'pirate', at: serverTimestamp() }), 'ajout d’un autre modifié');
await denied(deleteDoc(at(ami2, aj + ami.uid + '_00')), 'ajout d’un autre supprimé');
await denied(updateDoc(at(pr, aj + ami.uid + '_00'), { texte: 'réécrit' }), 'ajout réécrit par le propriétaire (il supprime, il ne fait pas parler)');
// qui a écrit : l'adresse, lue par soi et par le propriétaire seulement
await denied(setDoc(at(ami, au + ami.uid), { a: AMI2 }), 'adresse d’un autre comme auteur'); await denied(setDoc(at(ami, au + ami2.uid), { a: AMI }), 'fiche d’auteur d’un autre');
await denied(setDoc(at(ami, au + ami.uid), { a: AMI, nom: 'x' }), 'champ en trop sur l’auteur');
await setDoc(at(ami, au + ami.uid), { a: AMI }); assert.ok(await lire(pr, au + ami.uid)); assert.ok(await lire(ami, au + ami.uid));
await denied(getDoc(at(ami2, au + ami.uid)), 'adresse d’un auteur lue par une autre personne désignée');
await denied(getDocs(collection(ami2.db, vp + '/auteurs')), 'liste des auteurs par une personne désignée');
assert.equal((await getDocs(collection(pr.db, vp + '/auteurs'))).size, 2, 'le propriétaire liste qui a écrit');
await denied(deleteDoc(at(ami, au + ami.uid)), 'sa fiche d’auteur retirée par soi (le propriétaire doit savoir qui a écrit)');
await denied(deleteDoc(at(ami2, au + ami.uid)), 'fiche d’auteur retirée par un autre');
// marques de retrait : le propriétaire, ou l'auteur pour son propre ajout
await setDoc(at(ami, re + ami.uid + '_99'), { at: serverTimestamp() }); await setDoc(at(ami, re + ami.uid + '_99'), { at: serverTimestamp() }); await setDoc(at(pr, re + 'o9'), { at: 1 });
await denied(setDoc(at(ami, re + ami.uid + '_50'), { at: serverTimestamp() }), 'retrait marqué pour un ajout qui n’existe pas');
await denied(setDoc(at(ami, re + ami2.uid + '_00'), { at: serverTimestamp() }), 'retrait marqué pour l’ajout d’un autre');
await denied(setDoc(at(ami, re + 'o1'), { at: serverTimestamp() }), 'retrait d’une photo marqué par une désignée');
await denied(setDoc(at(ami, re + ami.uid + '_98'), { at: serverTimestamp(), t: 'x' }), 'champ en trop sur un retrait');
await denied(deleteDoc(at(ami, re + ami.uid + '_99')), 'retrait effacé par une désignée');
// l'auteur lit la marque de ses propres numéros, une à la fois ; personne d'autre, et jamais la liste
assert.ok((await getDoc(at(ami, re + ami.uid + '_99'))).exists(), 'l’auteur lit la marque de son numéro'); assert.ok(!(await getDoc(at(ami, re + ami.uid + '_42'))).exists(), 'numéro à soi sans marque : rien');
await denied(getDoc(at(ami2, re + ami.uid + '_99')), 'marque de retrait lue par une autre personne désignée'); await denied(getDoc(at(ami, re + 'o9')), 'marque de retrait d’une photo lue par une désignée');
await denied(getDocs(collection(ami.db, vp + '/retraits')), 'liste des retraits par l’auteur'); await denied(getDocs(collection(ami2.db, vp + '/retraits')), 'liste des retraits par une désignée');
// un numéro libre à soi se lit (rien) ; celui d'un autre non ; son ajout caché non plus
assert.ok(!(await getDoc(at(ami, aj + ami.uid + '_42'))).exists(), 'numéro libre à soi : rien'); await denied(getDoc(at(ami, aj + ami2.uid + '_42')), 'numéro libre d’un autre');
await updateDoc(at(ami2, aj + ami.uid + '_00'), cacher(ami2)); await denied(getDoc(at(ami, aj + ami.uid + '_00')), 'son propre ajout caché lu par l’auteur'); await updateDoc(at(ami2, aj + ami.uid + '_00'), remettre(ami2));
// créer sur un numéro marqué retiré : refusé, même une fois l'ajout supprimé
{ const b = writeBatch(ami.db); b.set(at(ami, re + ami.uid + '_00'), { at: serverTimestamp() }); b.delete(at(ami, aj + ami.uid + '_00')); await b.commit(); }
await denied(setDoc(at(ami, aj + ami.uid + '_00'), ajout(ami)), 'ajout recréé sur un numéro marqué retiré');
await setDoc(at(ami, aj + ami.uid + '_01'), ajout(ami)); await deleteDoc(at(pr, re + ami.uid + '_00')); await setDoc(at(ami, aj + ami.uid + '_00'), ajout(ami)); await deleteDoc(at(ami, aj + ami.uid + '_01'));
for (const [q, x] of Object.entries(tous)) if (x !== out) await denied(setDoc(at(x, re + x.uid + '_00'), { at: serverTimestamp() }), 'retrait marqué par : ' + q);
{ // un désigné qui n'a pas laissé son adresse n'écrit pas
  const a3 = 'tiers-' + T + '@example.com', t3 = await parGoogle('g-tiers-' + T, a3); await setDoc(at(pr, acc(V, a3)), fiche(V, a3, pr.uid));
  assert.ok(await lire(t3, vp + '/jours/a1')); await denied(setDoc(at(t3, aj + t3.uid + '_00'), ajout(t3)), 'ajout sans avoir laissé son adresse au propriétaire');
  await denied(updateDoc(at(t3, aj + ami.uid + '_00'), cacher(t3)), 'ajout caché sans avoir laissé son adresse'); }
for (const [q, x] of Object.entries(tous)) await denied(getDoc(at(x, au + ami.uid)), 'auteur lu par : ' + q);
// accès retiré : plus de lecture ni d'écriture ; on peut encore retirer ce qu'on a écrit
await deleteDoc(at(pr, acc(V, AMI)));
await denied(getDoc(at(ami, vp + '/jours/a1')), 'jour lu après le retrait de l’accès'); await denied(visibles(ami), 'photos après le retrait de l’accès');
await denied(setDoc(at(ami, aj + ami.uid + '_00'), ajout(ami, { texte: 'encore' })), 'ajout modifié après le retrait de l’accès');
await denied(setDoc(at(ami, aj + ami.uid + '_02'), ajout(ami)), 'ajout créé après le retrait de l’accès');
await denied(updateDoc(at(ami, ph + 'o1'), cacher(ami)), 'photo cachée après le retrait de l’accès');
{ const lot = writeBatch(ami.db); lot.set(at(ami, re + ami.uid + '_99'), { at: serverTimestamp() }); lot.delete(at(ami, aj + ami.uid + '_99')); await lot.commit(); } // accès retiré : on retire encore le sien, avec sa marque, dans le même envoi
await deleteDoc(at(pr, aj + ami.uid + '_00'));
/* B36 (suite) : statuts (#483) et album chiffré (#512). Un invité lit et peut cacher, n'ajoute rien ; la clé d'album
   n'est lue que du propriétaire et des désignés. */
{ const PRO = 'proche-' + T + '@example.com', proche = await parGoogle('g-proche-' + T, PRO);
  await denied(setDoc(at(pr, acc(V, PRO)), { v: V, a: PRO, p: pr.uid, s: 'skipper' }), 'statut inconnu');
  await denied(setDoc(at(pr, acc(V, PRO)), { v: V, a: PRO, p: pr.uid, n: 'x'.repeat(41) }), 'prénom trop long');
  await setDoc(at(pr, acc(V, PRO)), { v: V, a: PRO, p: pr.uid, s: 'invite', n: 'Proche inventé' });
  assert.ok(await lire(proche, vp), 'l’invité lit le voyage');
  await setDoc(at(proche, au + proche.uid), { a: PRO });
  await denied(setDoc(at(proche, aj + proche.uid + '_00'), ajout(proche)), 'ajout par un invité');
  await setDoc(at(pr, vp + '/equipage/acces'), { l: [{ n: 'Proche inventé', s: 'invite' }] }); assert.ok(await lire(proche, vp + '/equipage/acces'));
  await denied(setDoc(at(proche, vp + '/equipage/acces'), { l: [] }), 'liste « Qui a accès » écrite par un désigné');
  await setDoc(at(pr, vp + '/cle/album'), { k: 'AAAA' }); await setDoc(at(pr, vp + '/equipage/album'), { c: 'x', iv: 'y' });
  assert.ok(await lire(proche, vp + '/cle/album'), 'clé lue par la personne désignée');
  await denied(setDoc(at(proche, vp + '/cle/album'), { k: 'B' }), 'clé écrite par un désigné');
  for (const [q, x] of Object.entries(tous)) if (x !== pr) await denied(getDoc(at(x, vp + '/cle/album')), 'clé d’album lue par : ' + q);
  await denied(updateDoc(at(proche, acc(V, PRO)), { s: 'equipier' }), 'invité qui se promeut');
  await denied(updateDoc(at(pr, acc(V, PRO)), { a: AMI }), 'adresse changée sur un accès');
  await denied(updateDoc(at(pr, acc(V, PRO)), { s: 'skipper' }), 'statut inconnu par mise à jour');
  await denied(setDoc(at(pr, acc(V, PRO)), { v: V, a: PRO, p: pr.uid }), 'invité réécrit sans statut (application d\'avant la 3.2)');
  await updateDoc(at(pr, acc(V, PRO)), { s: 'equipier' }); await setDoc(at(proche, aj + proche.uid + '_00'), ajout(proche)); await deleteDoc(at(pr, aj + proche.uid + '_00'));
  await deleteDoc(at(pr, acc(V, PRO))); await denied(getDoc(at(proche, vp + '/cle/album')), 'clé lue après retrait de l’accès');
  await deleteDoc(at(pr, vp + '/cle/album')); await deleteDoc(at(pr, vp + '/equipage/album')); await deleteDoc(at(pr, vp + '/equipage/acces')); }
console.log('B36 ajouts des personnes désignées : OK');

/* B37 : historique (#407). Avant, pendant, après avoir annulé. */
const H = 'histoire/' + sha(K), marque = x => ({ p: x.uid, at: serverTimestamp() });
const pubV = 'pub/vitrine-v3-' + T, khK = sha(K);
const fermes = ['prog', 'days', 'news', 'carnet', 'boat', 'voyage'], ouverts = ['bring', 'notes', 'crew', 'shop', 'carnetp'];
// un second skipper, par l'ancien code avant l'arrivée du propriétaire, n'aurait plus la main : essayé avec un équipier
for (const c of fermes) await setDoc(at(pr, base + '/' + c + '/h1'), { t: 'avant' });
for (const c of ouverts) await setDoc(at(eq, base + '/' + c + '/h1'), { t: 'avant' });
await setDoc(at(pr, base + '/conf/pub'), { vk: 'vitrine-v3-' + T }); await setDoc(at(pr, pubV), { kh: khK, at: 1 });
assert.ok(await lire(out, pubV));
{ const r = 'trips/rec_' + K; await setDoc(at(pr, r + '/meta/skkey'), { code: CODE }); await setDoc(at(pr, r + '/skdev/' + pr.uid), { code: CODE }); await setDoc(at(pr, r + '/news/h1'), { t: 'recette' }); }
const L = (() => { const d = new Date(); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); })();
await setDoc(at(eq, base + '/usage/' + L), { sac: 1 });
// poser le marqueur : le propriétaire Google du voyage noté sur sa fiche, vitrine coupée, rien d'autre
await denied(setDoc(at(eq, H), marque(eq)), 'historique demandé par un équipier');
await denied(setDoc(at(pr2, H), marque(pr2)), 'historique demandé par le skipper d’un autre voyage');
await denied(setDoc(at(ami, H), marque(ami)), 'historique demandé par une personne désignée');
await denied(setDoc(at(pr, H), marque(pr)), 'historique demandé sans avoir coupé la vitrine');
// lien noté coupé, mais la vitrine qu'il nomme est encore là : refusé
await setDoc(at(pr, base + '/conf/pub'), { vk: 'vitrine-v3-' + T, off: true });
await denied(setDoc(at(pr, H), marque(pr)), 'historique demandé alors que la vitrine nommée par le lien existe encore');
await deleteDoc(at(pr, pubV));
await denied(setDoc(at(pr, 'histoire/' + sha('rec_' + K)), marque(pr)), 'historique d’un autre voyage que celui de sa fiche');
await denied(setDoc(at(pr, 'histoire/' + sha(K2)), marque(pr)), 'historique du voyage d’un autre');
await denied(setDoc(at(pr, H), { p: pr2.uid, at: serverTimestamp() }), 'historique au nom d’un autre');
await denied(setDoc(at(pr, H), { ...marque(pr), k: K }), 'clé du voyage écrite dans le marqueur');
await denied(setDoc(at(pr, H), { p: pr.uid, at: Timestamp.fromMillis(1) }), 'historique avec une heure inventée');
{ // skipper par code sans compte Google propriétaire (voyage K2 d'un second appareil) : pas d'historique sans propriétaire
  const K3 = 'voyage-v3c-' + T; await declarer(K, K2, K3);
  const s = await anonyme(); await setDoc(at(s, 'trips/' + K3 + '/meta/skkey'), { code: CODE }); await setDoc(at(s, 'trips/' + K3 + '/skdev/' + s.uid), { code: CODE });
  await setDoc(at(s, 'skippers/' + s.uid), { k: K3 });
  await denied(setDoc(at(s, 'histoire/' + sha(K3)), marque(s)), 'historique demandé par un skipper sans compte Google propriétaire');
}
await setDoc(at(pr, H), marque(pr));
// pendant : le lien d'équipage ne lit ni n'écrit plus rien, connecté ou non
for (const c of [...fermes, ...ouverts]) for (const [q, x] of Object.entries(tous)) {
  await denied(getDoc(at(x, base + '/' + c + '/h1')), c + ' lu en historique par : ' + q);
  await denied(getDocs(collection(x.db, base + '/' + c)), c + ' listé en historique par : ' + q);
  await denied(setDoc(at(x, base + '/' + c + '/h2'), { t: 'x' }), c + ' écrit en historique par : ' + q);
  await denied(deleteDoc(at(x, base + '/' + c + '/h1')), c + ' supprimé en historique par : ' + q);
}
await denied(getDoc(at(ami2, base + '/news/h1')), 'voyage en historique lu par le lien avec un compte désigné');
await denied(setDoc(at(eq, base + '/skdev/' + eq.uid), { code: CODE }), 'appareil skipper ajouté en historique');
for (const [q, x] of Object.entries(tous)) { await denied(getDoc(at(x, base + '/conf/pub')), 'lien visiteur lu en historique par : ' + q); await denied(setDoc(at(x, base + '/conf/pub'), { vk: 'x' }), 'lien visiteur écrit en historique par : ' + q); }
await denied(setDoc(at(eq, base + '/inventes/x'), { t: 'x' }), 'dossier inventé en historique');
assert.ok(await lire(eq, base + '/meta/owner'), 'le propriétaire reste lisible : l’appli lit un refus comme « pas de propriétaire »');
await updateDoc(at(eq, base + '/usage/' + L), { sac: increment(1) }); await updateDoc(at(eq, base + '/usage/' + L), { meteo: increment(1) }); // les compteurs d'usage ne sont pas touchés
await denied(getDoc(at(eq, base + '/usage/' + L)), 'compteurs d’usage lus par un équipier');
// la vitrine : fermée, même sans connexion, et impossible à refaire
await denied(setDoc(at(pr, pubV), { kh: khK, at: 3 }), 'vitrine refaite en historique');
// le propriétaire garde tout
for (const c of [...fermes, ...ouverts]) { assert.ok(await lire(pr, base + '/' + c + '/h1')); await getDocs(collection(pr.db, base + '/' + c)); await setDoc(at(pr, base + '/' + c + '/h3'), { t: 'pendant' }); }
// la recette du même voyage et les autres voyages ne sont pas fermés
assert.ok(await lire(eq, 'trips/rec_' + K + '/news/h1')); await setDoc(at(eq, 'trips/rec_' + K + '/bring/h1'), { t: 'x' });
await setDoc(at(eq, 'trips/' + K2 + '/bring/h1'), { t: 'x' });
// le marqueur : lu un par un, jamais listé, jamais modifié, retiré par celui qui l'a posé
assert.ok(await lire(eq, H)); await denied(getDoc(at(out, H)), 'marqueur lu sans connexion');
for (const x of [eq, pr]) await denied(getDocs(collection(x.db, 'histoire')), 'liste des voyages en historique');
await denied(setDoc(at(pr, H), marque(pr)), 'marqueur modifié'); await denied(updateDoc(at(pr, H), { p: pr2.uid }), 'marqueur donné à un autre');
for (const x of [eq, pr2, ami]) await denied(deleteDoc(at(x, H)), 'historique annulé par un autre que le propriétaire');
// vitrine restée en base malgré tout (ancienne appli, ou marqueur posé par une autre voie) : illisible tant que dure l'historique
await deleteDoc(at(pr, H)); await setDoc(at(pr, base + '/conf/pub'), { vk: 'vitrine-v3-' + T }); await setDoc(at(pr, pubV), { kh: khK, at: 4 });
await setDoc(at(pr, base + '/conf/pub'), { vk: null, off: true }); await setDoc(at(pr, H), marque(pr)); // l'appli 2.x efface le nom du lien en coupant : la règle ne peut plus voir la vitrine
await denied(getDoc(at(out, pubV)), 'vitrine d’un voyage en historique lue sans connexion'); await denied(getDoc(at(eq, pubV)), 'vitrine d’un voyage en historique lue par un équipier');
await denied(setDoc(at(pr, pubV), { kh: khK, at: 5 }), 'vitrine modifiée en historique');
assert.equal(await lire(out, 'pub/nexiste-pas-' + T), false, 'une vitrine absente se lit toujours comme absente');
await deleteDoc(at(pr, pubV)); // couper reste possible
// voyage retiré des voyages déclarés : le propriétaire lit encore, et peut annuler
await declarer(K2);
assert.ok(await lire(pr, base + '/news/h1')); await denied(getDoc(at(eq, base + '/news/h1')), 'voyage non déclaré en historique lu par un équipier');
await deleteDoc(at(pr, H));
await declarer(K, K2);
// après avoir annulé : l'équipage relit et écrit comme avant ; la vitrine ne revient pas
for (const c of fermes) { assert.ok(await lire(eq, base + '/' + c + '/h1')); await denied(setDoc(at(eq, base + '/' + c + '/h2'), { t: 'x' }), c + ' écrit par un équipier après annulation'); }
for (const c of ouverts) { assert.ok(await lire(eq, base + '/' + c + '/h1')); await setDoc(at(eq, base + '/' + c + '/h2'), { t: 'après' }); await deleteDoc(at(eq, base + '/' + c + '/h2')); }
assert.equal(await lire(out, pubV), false, 'annuler ne rouvre pas la vitrine');
// la recette a son propre historique : il passe, et ne ferme pas le vrai voyage
{ const r = 'rec_' + K, HR = 'histoire/' + sha(r); await setDoc(at(pr, 'skippers/' + pr.uid), { k: r });
  await denied(setDoc(at(pr, HR), marque(pr)), 'historique de la recette sans en être le propriétaire Google');
  await setDoc(at(pr, 'trips/' + r + '/meta/owner'), { uid: pr.uid }); await setDoc(at(pr, HR), marque(pr));
  await denied(getDoc(at(eq, 'trips/' + r + '/news/h1')), 'recette en historique lue par un équipier'); assert.ok(await lire(eq, base + '/news/h1'));
  await denied(setDoc(at(pr, 'declares/' + sha('depuis-recette-' + T)), marque(pr)), 'voyage déclaré en base depuis la recette');
  { // le chef de la recette d'un AUTRE (il a le lien, la recette n'avait ni code ni propriétaire) n'est pas chef du vrai voyage
    const r2 = 'rec_' + K2, y = await anonyme(); await linkWithCredential(y.auth.currentUser, gcred('g-recsquat-' + T, 'recsquat-' + T + '@example.com')); await y.auth.currentUser.getIdToken(true);
    await setDoc(at(y, 'trips/' + r2 + '/meta/skkey'), { code: CODE }); await setDoc(at(y, 'trips/' + r2 + '/skdev/' + y.uid), { code: CODE }); await setDoc(at(y, 'trips/' + r2 + '/meta/owner'), { uid: y.uid });
    await setDoc(at(y, 'skippers/' + y.uid), { k: r2 });
    await denied(setDoc(at(y, 'histoire/' + sha(r2)), marque(y)), 'recette mise en historique par qui n’est pas chef du vrai voyage');
    await denied(setDoc(at(y, 'voyages/rec-squat-' + T), { proprio: y.uid }), 'voyage passé créé par le chef d’une recette seulement'); }
  await deleteDoc(at(pr, HR)); await setDoc(at(pr, 'skippers/' + pr.uid), { k: K }); }
// voyage d'essai sans code : un équipier avec Google peut s'en dire propriétaire (ancien cas), mais n'y gagne aucun droit de la 3.0
{ const K4 = 'voyage-v3d-' + T; await declarer(K, K2, K4);
  const x = await anonyme(); await linkWithCredential(x.auth.currentUser, gcred('g-squat-' + T, 'squat-' + T + '@example.com')); await x.auth.currentUser.getIdToken(true);
  await setDoc(at(x, 'trips/' + K4 + '/meta/owner'), { uid: x.uid }); await setDoc(at(x, 'skippers/' + x.uid), { k: K4 });
  await denied(setDoc(at(x, 'trips/' + K4 + '/meta/skkey'), { code: CODE }), 'code skipper posé après coup par un propriétaire sans code');
  { const K6 = 'voyage-v3f-' + T; await declarer(K, K2, K4, K6); const z = await anonyme();
    await linkWithCredential(z.auth.currentUser, gcred('g-lot-' + T, 'lot-' + T + '@example.com')); await z.auth.currentUser.getIdToken(true);
    const lot = writeBatch(z.db); lot.set(at(z, 'trips/' + K6 + '/meta/owner'), { uid: z.uid }); lot.set(at(z, 'trips/' + K6 + '/meta/skkey'), { code: CODE });
    await denied(lot.commit(), 'propriétaire sans code et code posés dans le même envoi'); await declarer(K, K2, K4); }
  await denied(setDoc(at(x, 'trips/' + K4 + '/skdev/' + x.uid), { code: CODE }), 'appareil rattaché sans code existant');
  await denied(setDoc(at(x, 'voyages/squat-' + T), { proprio: x.uid }), 'voyage passé créé par le propriétaire sans code d’un voyage d’essai');
  await denied(setDoc(at(x, 'histoire/' + sha(K4)), marque(x)), 'voyage d’essai mis en historique par un propriétaire sans code');
  await denied(setDoc(at(x, 'declares/' + sha('invente-' + T)), marque(x)), 'voyage déclaré en base par un propriétaire sans code');
  await declarer(K, K2); }
console.log('B37 historique et vitrine : OK');

/* B38 : un voyage de plus, déclaré en base par le chef d'un voyage écrit dans les règles (sans les recoller). */
{
  const K5 = 'voyage-v3e-' + T, D = 'declares/' + sha(K5), GESTES = modele.match(/function gestes\(\) \{ return \[([^\]]*)\]/)[1].match(/[a-z0-9_]+/g); // tous les compteurs, lus dans les règles
  assert.ok(GESTES.length >= 33);
  await denied(setDoc(at(eq, 'trips/' + K5 + '/bring/b1'), { t: 'x' }), 'écriture dans un voyage non déclaré');
  for (const [q, x] of Object.entries({ ...tous, 'personne désignée': ami })) if (x !== out && x !== pr2) await denied(setDoc(at(x, D), marque(x)), 'voyage déclaré en base par : ' + q);
  await denied(setDoc(at(pr, 'declares/pas-une-empreinte'), marque(pr)), 'déclaration sans empreinte');
  await denied(setDoc(at(pr, D), { ...marque(pr), k: K5 }), 'clé écrite dans la déclaration');
  await denied(setDoc(at(pr, D), { p: pr2.uid, at: serverTimestamp() }), 'déclaration au nom d’un autre');
  await setDoc(at(pr, D), marque(pr));
  await denied(setDoc(at(pr, D), marque(pr)), 'déclaration modifiée'); await denied(getDoc(at(eq, D)), 'déclaration lue par un équipier'); await denied(deleteDoc(at(pr2, D)), 'déclaration retirée par un autre');
  assert.equal((await getDocs(query(collection(pr.db, 'declares'), where('p', '==', pr.uid)))).size, 1); await denied(getDocs(collection(eq.db, 'declares')), 'liste des déclarations');
  // le voyage déclaré en base marche comme un autre, sa recette aussi ; son chef ne déclare pas à son tour (pas de chaîne)
  const s5 = await proprietaire(K5, 'g-proprio5-' + T);
  for (const b of ['trips/' + K5, 'trips/rec_' + K5]) { await setDoc(at(eq, b + '/bring/b1'), { t: 'Masque' }); assert.ok(await lire(eq, b + '/bring/b1')); }
  await setDoc(at(s5, 'trips/' + K5 + '/news/n1'), { t: 'Annonce' }); await denied(setDoc(at(eq, 'trips/' + K5 + '/news/n2'), { t: 'x' }), 'annonce par un équipier dans un voyage déclaré en base');
  await denied(setDoc(at(s5, 'declares/' + sha('chaine-' + T)), marque(s5)), 'déclaration par le chef d’un voyage lui-même déclaré en base');
  await setDoc(at(s5, 'voyages/de-la-base-' + T), { proprio: s5.uid }); // il peut tenir ses voyages passés
  // les compteurs d'usage tiennent sous la limite de calculs avec la lecture de plus, fiche pleine comprise
  const u = 'trips/' + K5 + '/usage/' + L; await setDoc(at(eq, u), { [GESTES[0]]: 1 });
  for (const g of GESTES.slice(1)) await updateDoc(at(eq, u), { [g]: increment(1) });
  await updateDoc(at(eq, u), { [GESTES[GESTES.length - 1]]: increment(1) }); await denied(updateDoc(at(eq, u), { [GESTES[0]]: increment(2) }), 'ajout de 2 sur une fiche pleine d’un voyage déclaré en base');
  // déclaration retirée : plus d'écriture, la lecture reste
  await deleteDoc(at(pr, D)); await denied(setDoc(at(eq, 'trips/' + K5 + '/bring/b2'), { t: 'x' }), 'écriture après le retrait de la déclaration'); assert.ok(await lire(eq, 'trips/' + K5 + '/bring/b1'));
  console.log('B38 voyage déclaré en base : OK');
}
