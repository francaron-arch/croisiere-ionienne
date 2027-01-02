/* Test de bout en bout de la sauvegarde et de la restauration, sur un faux Firebase (émulateur)
   avec les vraies règles firestore.rules. Aucune donnée réelle.
     npx firebase emulators:exec --project demo-ion27 "node _source/tests/backup-emu.mjs"
   (firebase et firebase-tools installés par npm, NODE_PATH si besoin.) */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, deleteDoc, getDocs, collection } from 'firebase/firestore';
import { getAuth, signInAnonymously, connectAuthEmulator } from 'firebase/auth';
import { declarer, toutOuvrir } from './regles-emu.mjs';

const here = dirname(fileURLToPath(import.meta.url)), B = join(here, '..', 'backup');
const KEY = 'testvoyage123', CODE = 'codeskipper-test';
const tmp = mkdtempSync(join(tmpdir(), 'ion27bk-'));
const env = { ...process.env, GCLOUD_PROJECT: 'demo-ion27' };

// 1. un voyage de test, écrit comme l'appli : skipper puis équipiers
const app = initializeApp({ apiKey: 'fake-api-key', projectId: 'demo-ion27' }, 'seed'), db = getFirestore(app), auth = getAuth(app);
connectFirestoreEmulator(db, '127.0.0.1', 8085); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
await signInAnonymously(auth);
await declarer(KEY);
const base = 'trips/' + KEY, uid = auth.currentUser.uid;
await setDoc(doc(db, base + '/meta/skkey'), { code: CODE });
await setDoc(doc(db, base + '/skdev/' + uid), { code: CODE });
await setDoc(doc(db, base + '/crew/paul'), { name: 'Paul Dupont-Secret' });
await setDoc(doc(db, base + '/crew/lea'), { name: 'Léa' });
await setDoc(doc(db, base + '/exp/e1'), { l: 'Courses', amt: 9000, payer: 'paul' });
await setDoc(doc(db, base + '/exp/e2'), { l: 'Gasoil', amt: 4000, payer: 'lea' });
await setDoc(doc(db, base + '/prog/kioni'), { tip: 'Bon plan' });
await setDoc(doc(db, base + '/news/n1'), { t: 'Annonce', at: 1 });

await setDoc(doc(db, 'trips/rec_' + KEY + '/crew/essai'), { name: 'Essai' });

// 2. sauvegarde
const file = join(tmp, 'copie.json.gz');
const log = execFileSync('node', [join(B, 'backup.mjs'), file], { env, encoding: 'utf8' });
assert.match(log, /Éléments copiés : 6/);
assert.match(log, /Voyages : 1/); // le voyage de recette (rec_) n'est pas copié
assert.ok(!log.includes('Paul') && !log.includes('Léa') && !log.includes(KEY) && !log.includes('Courses'), 'données personnelles ou clé dans le journal : ' + log);
const saved = JSON.parse(gunzipSync(readFileSync(file))).trips[KEY];
assert.equal(saved.exp.e1.amt, 9000); assert.equal(saved.crew.paul.name, 'Paul Dupont-Secret');

// 2 bis. répétition : une copie identique passe, un élément manquant échoue, sans clé ni prénom au journal
const relue = join(tmp, 'relue.json.gz'), rep = f => execFileSync('node', [join(B, 'repetition.mjs'), file, f], { encoding: 'utf8', stdio: 'pipe' });
execFileSync('node', [join(B, 'restore.mjs'), file, 'tout'], { env, stdio: 'pipe' });
execFileSync('node', [join(B, 'backup.mjs'), relue], { env, stdio: 'pipe' });
assert.match(rep(relue), /^Répétition réussie : 6 éléments/);
await deleteDoc(doc(db, base + '/news/n1'));
execFileSync('node', [join(B, 'backup.mjs'), relue], { env, stdio: 'pipe' });
assert.throws(() => rep(relue), e => /news\s+1 écart/.test(e.stdout) && /ratée/.test(e.stderr) && !(e.stdout + e.stderr).includes(KEY) && !(e.stdout + e.stderr).includes('Paul'));
const vieille = join(tmp, 'vieille.json.gz'); writeFileSync(vieille, gzipSync(JSON.stringify({ ...JSON.parse(gunzipSync(readFileSync(file))), at: '2026-01-01T00:00:00Z' })));
assert.throws(() => execFileSync('node', [join(B, 'repetition.mjs'), vieille, file], { encoding: 'utf8', stdio: 'pipe' }), e => /jours/.test(e.stderr));
await setDoc(doc(db, base + '/news/n1'), { t: 'Annonce', at: 1 });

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

// 5. annonces (réservées au skipper dans l'appli) : le compte de service les restaure sans code
execFileSync('node', [join(B, 'restore.mjs'), file, 'news'], { env, encoding: 'utf8' });
assert.equal((await getDocs(collection(db, base + '/news'))).size, 1);

// 5 bis. retours : ceux de la vraie appli et de la recette, sans clé ni prénom, journal en nombre
await setDoc(doc(db, base + '/retours/r1'), { kind: 'souci', t: 'La carte est vide', v: 'v1', by: 'paul', at: 2 });
await setDoc(doc(db, 'trips/rec_' + KEY + '/retours/r2'), { kind: 'idee', t: 'Un bouton', at: 3 });
// 5 ter. nouveaux inscrits (#636) : premier passage, puis un seul nouveau ; ni adresse ni clé dans les fichiers
{ const e = join(tmp, 'vus.json'), m = join(tmp, 'mot.json'), lancer = () => execFileSync('node', [join(B, 'equipiers.mjs'), e, m], { env: { ...process.env, GITHUB_REPOSITORY_OWNER: 'skip' }, encoding: 'utf8' });
  const { initializeApp: ia } = await import('firebase-admin/app'), { getFirestore: gf, Timestamp } = await import('firebase-admin/firestore');
  const adm = gf(ia({ projectId: 'demo-ion27' }, 'inscrits'));
  await adm.doc('portes/' + KEY + '/membres/u1').set({ a: 'ana@example.com', n: 'Ana', at: Timestamp.fromMillis(0) });
  await adm.doc('portes/rec_' + KEY + '/membres/u9').set({ a: 'essai@example.com', n: 'Essai', at: Timestamp.fromMillis(0) });
  lancer(); assert.match(readFileSync(m, 'utf8'), /Premier passage : 1 personne déjà inscrite \(Ana\)/);
  await adm.doc('portes/' + KEY + '/membres/u2').set({ a: 'bo@example.com', n: 'Bo', at: Timestamp.fromMillis(0) });
  assert.match(lancer(), /Inscrits nouveaux : 1/); const mot = JSON.parse(readFileSync(m, 'utf8'));
  assert.equal(mot.title, 'Bo vient de s’inscrire sur Kairos'); assert.ok(!/example|testvoyage|Essai/.test(readFileSync(m, 'utf8') + readFileSync(e, 'utf8')));
  await adm.doc('portes/' + KEY + '/membres/u1').delete(); await adm.doc('portes/' + KEY + '/membres/u2').delete();
  console.log('✓ nouveaux inscrits : annoncés une fois, prénoms seuls'); }
const out = join(tmp, 'retours.json');
const qlog = execFileSync('node', [join(B, 'retours.mjs'), out], { env, encoding: 'utf8' });
assert.equal(qlog.trim(), 'Retours lus : 2');
const lus = JSON.parse(readFileSync(out, 'utf8'));
assert.deepEqual(lus.map(r => [r.id, r.recette]), [['r1', false], ['r2', true]]);
assert.ok(!readFileSync(out, 'utf8').includes(KEY) && !readFileSync(out, 'utf8').includes('paul'));

// 5 ter. (B6) mesure d'usage : des nombres, ni clé, ni prénom, ni titre ; un seul relevé par semaine ; deux voyages séparés
await declarer(KEY, 'autrevoyage456');
await setDoc(doc(db, 'trips/autrevoyage456/crew/zoe'), { name: 'Zoé' });
await setDoc(doc(db, base + '/ideas/i1'), { t: 'Taverne secrète', by: 'lea', likes: { lea: true }, at: 5 });
const uf = join(tmp, 'usage.json'), us = () => execFileSync('node', [join(B, 'usage.mjs'), uf], { env, encoding: 'utf8' });
assert.equal(us().trim(), 'Relevés ajoutés : 2, semaines closes : 0'); // la recette (rec_) n'y est pas
const u1 = readFileSync(uf, 'utf8'), V = Object.values(JSON.parse(u1).voyages).map(v => Object.values(v.existant)[0]).sort((a, b) => b.equipiers - a.equipiers);
assert.deepEqual(V.map(v => [v.equipiers, v.personnes.idee, v.personnes.vote_idee, v.proprietaire]), [[2, 1, 0, false], [1, 0, 0, false]]);
assert.ok(V.every(v => /^20\d\d-\d\d-\d\d$/.test(v.releve) && typeof v.badges === 'object' && typeof v.rate === 'object')); // #238
for (const x of [KEY, 'autrevoyage456', 'Paul', 'lea', 'Léa', 'Zoé', 'Taverne', uid]) assert.ok(!u1.includes(x), 'donnée personnelle ou clé dans les totaux : ' + x);
await setDoc(doc(db, base + '/ideas/i2'), { t: 'Autre', by: 'paul', at: 6 });
assert.equal(us().trim(), 'Relevés ajoutés : 0, semaines closes : 0'); assert.equal(readFileSync(uf, 'utf8'), u1, 'un relevé déjà fait a changé');
// semaine suivante, avec un propriétaire Google : un relevé de plus, l'ancien intact, le skipper à part
writeFileSync(uf, u1.replaceAll(/"20\d\d-\d\d-\d\d"/g, '"2026-01-05"'));
await toutOuvrir(); await fetch('http://127.0.0.1:8085/v1/projects/demo-ion27/databases/(default)/documents/' + base + '/meta/owner', { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { uid: { stringValue: 'g-lea' } } }) });
await setDoc(doc(db, base + '/crew/lea'), { name: 'Léa', uids: ['g-lea'] });
assert.equal(us().trim(), 'Relevés ajoutés : 2, semaines closes : 0');
const L2 = Object.values(JSON.parse(readFileSync(uf, 'utf8')).voyages).map(v => Object.values(v.existant)).find(v => v[1].proprietaire);
assert.ok(!('rate' in L2[0]) && 'rate' in L2[1], 'anciennes réponses ratées gardées'); // #238
assert.deepEqual(L2.map(r => [r.equipiers, r.fiches_skipper, r.personnes.idee]), [[2, 0, 1], [1, 1, 1]]); assert.ok(!readFileSync(uf, 'utf8').includes('g-lea'));
// gestes comptés par l'appli : seules les semaines closes sortent, une fois, et la recette reste dehors
const poserU = (k, sem, o) => fetch('http://127.0.0.1:8085/v1/projects/demo-ion27/databases/(default)/documents/trips/' + k + '/usage/' + sem, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(o).map(([g, v]) => [g, typeof v === 'number' ? { integerValue: v } : { stringValue: v }])) }) }).then(r => assert.ok(r.ok, 'écriture refusée')); // sans passer par les règles, qui refusent une semaine close
const ilya = n => { const d = new Date(Date.now() - n * 864e5); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
await poserU(KEY, ilya(0), { sac: 5 }); await poserU(KEY, ilya(28), { sac: 3, by: 'lea' }); await poserU('rec_' + KEY, ilya(28), { sac: 9 });
assert.match(us(), /Relevés ajoutés : 0, semaines closes : [34]/); const u3 = readFileSync(uf, 'utf8'), S3 = Object.values(JSON.parse(u3).voyages).find(v => v.semaines).semaines;
assert.equal(S3[ilya(28)].sac, 3); assert.equal(S3[ilya(21)].sac, 0); assert.ok(!S3[ilya(0)] && !S3[ilya(28)].by && !u3.includes('"sac": 9'));
await poserU(KEY, ilya(28), { sac: 4 }); us(); assert.equal(readFileSync(uf, 'utf8'), u3, 'une semaine relevée a changé');
writeFileSync(join(tmp, 'casse.json'), '{"voy'); assert.throws(() => execFileSync('node', [join(B, 'usage.mjs'), join(tmp, 'casse.json')], { env, stdio: 'pipe' }));
assert.equal(readFileSync(join(tmp, 'casse.json'), 'utf8'), '{"voy');

// 5 quater. (B7) lien visiteur (#274) : la restauration ne le rouvre ni ne le ferme ; base perdue, il revient coupé
const admin = (p, o) => fetch('http://127.0.0.1:8085/v1/projects/demo-ion27/databases/(default)/documents/' + p, { method: o ? 'PATCH' : 'DELETE', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: o && JSON.stringify({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === null ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: v } : { stringValue: v }])) }) }).then(r => assert.ok(r.ok));
const lire = async p => { const r = await fetch('http://127.0.0.1:8085/v1/projects/demo-ion27/databases/(default)/documents/' + p, { headers: { Authorization: 'Bearer owner' } }); return r.status === 404 ? null : (await r.json()).fields; };
const restaurer = (f, quoi, plus = {}) => execFileSync('node', [join(B, 'restore.mjs'), f, quoi], { env: { ...env, ...plus }, encoding: 'utf8', stdio: 'pipe' });
const avecLien = join(tmp, 'lien.json.gz'), coupee = join(tmp, 'coupee.json.gz'), kh = createHash('sha256').update(KEY).digest('hex');
await admin(base + '/conf/pub', { vk: 'visiteurA', off: false, at: 7 }); execFileSync('node', [join(B, 'backup.mjs'), avecLien], { env, stdio: 'pipe' });
await admin(base + '/conf/pub', { vk: null, off: true, at: 8 }); execFileSync('node', [join(B, 'backup.mjs'), coupee], { env, stdio: 'pipe' });
assert.match(restaurer(avecLien, 'tout'), /laissé comme aujourd'hui \(\d+/);
assert.equal((await lire(base + '/conf/pub')).off.booleanValue, true, 'un lien coupé a été rouvert');
await admin(base + '/conf/pub', { vk: 'visiteurB', off: false, at: 9 }); await admin('pub/visiteurB', { kh });
restaurer(coupee, 'tout'); restaurer(avecLien, 'conf');
assert.equal((await lire(base + '/conf/pub')).vk.stringValue, 'visiteurB', 'le lien du jour a changé'); assert.ok(await lire('pub/visiteurB'));
// base perdue : la fiche du lien manque, des vues sont restées en ligne (la plus récente n'est pas dans la copie)
await admin(base + '/conf/pub'); await admin('pub/visiteurA', { x: 'sans empreinte' }); await admin('pub/ailleurs', { kh: 'autre' });
restaurer(avecLien, 'ideas'); assert.ok(await lire('pub/visiteurB'), 'vue supprimée sans restaurer le lien');
const l7 = restaurer(avecLien, 'conf');
assert.match(l7, /remis coupé \(1\), vues en ligne supprimées \(2\)/); assert.ok(!l7.includes(KEY) && !l7.includes('visiteur' + 'A') && !l7.includes('visiteur' + 'B'));
assert.equal((await lire(base + '/conf/pub')).off.booleanValue, true);
assert.equal(await lire('pub/visiteurA'), null); assert.equal(await lire('pub/visiteurB'), null); assert.ok(await lire('pub/ailleurs'), 'la vue d\'un autre voyage a disparu');

// 5 quinquies. (B8) la répétition réelle (base vide) passe avec un lien actif dans la copie
await fetch('http://127.0.0.1:8085/emulator/v1/projects/demo-ion27/databases/(default)/documents', { method: 'DELETE' });
restaurer(avecLien, 'tout'); execFileSync('node', [join(B, 'backup.mjs'), relue], { env, stdio: 'pipe' });
const rep2 = () => execFileSync('node', [join(B, 'repetition.mjs'), avecLien, relue], { encoding: 'utf8', stdio: 'pipe' });
assert.match(rep2(), /^Répétition réussie/);
await admin(base + '/conf/pub', { vk: 'visiteurA', off: false, at: 7 }); execFileSync('node', [join(B, 'backup.mjs'), relue], { env, stdio: 'pipe' });
assert.throws(rep2, e => /rouvre un lien/.test(e.stderr));

// 5 sexies. (B9) rôle skipper (#308) : la copie le garde, la restauration complète le remet là où il manque, sans écraser
const vider = () => fetch('http://127.0.0.1:8085/emulator/v1/projects/demo-ion27/databases/(default)/documents', { method: 'DELETE' });
const owner = async k => ((await lire('trips/' + k + '/meta/owner')) || {}).uid?.stringValue || '';
await vider(); restaurer(file, 'tout');
await admin(base + '/meta/owner', { uid: 'g-paul' }); await admin('trips/autrevoyage456/crew/zoe', { name: 'Zoé' }); await admin('trips/autrevoyage456/meta/owner', { uid: 'g-zoe' });
const roles = join(tmp, 'roles.json.gz'), blog = execFileSync('node', [join(B, 'backup.mjs'), roles], { env, encoding: 'utf8' });
assert.ok(!blog.includes('g-paul') && !blog.includes('g-zoe'), 'identifiant au journal de la sauvegarde');
assert.deepEqual([JSON.parse(gunzipSync(readFileSync(roles))).projet, JSON.parse(gunzipSync(readFileSync(roles))).trips[KEY].proprietaire], ['demo-ion27', 'g-paul']);
await vider();
assert.match(restaurer(roles, 'ideas'), /NON remis, restauration par parties \(2/); assert.equal(await owner(KEY), '');
const r1 = restaurer(roles, 'tout');
assert.match(r1, /Rôle skipper : remis \(2/); assert.ok(!r1.includes('g-paul') && !r1.includes(KEY));
assert.equal(await owner(KEY), 'g-paul'); assert.equal(await owner('autrevoyage456'), 'g-zoe');
assert.match(restaurer(roles, 'tout'), /déjà en place \(2/);
execFileSync('node', [join(B, 'backup.mjs'), relue], { env, stdio: 'pipe' });
assert.match(execFileSync('node', [join(B, 'repetition.mjs'), roles, relue], { encoding: 'utf8' }), /2 rendu\(s\) sur 2/);
await admin(base + '/meta/owner', { uid: 'g-intrus' });
const r2 = restaurer(roles, 'tout'); assert.match(r2.trim().split('\n').pop(), /ATTENTION : un autre compte.*1 voyage/); assert.equal(await owner(KEY), 'g-intrus');
execFileSync('node', [join(B, 'backup.mjs'), relue], { env, stdio: 'pipe' });
assert.throws(() => execFileSync('node', [join(B, 'repetition.mjs'), roles, relue], { stdio: 'pipe' }), e => /1 voyage\(s\) sur 2/.test(String(e.stderr)));
// fiche sans identifiant : dite illisible, jamais « remise »
await vider(); await admin(base + '/meta/owner', { x: 'saisi à la main' });
const r3 = restaurer(roles, 'tout'); assert.match(r3, /illisible \(1/); assert.match(r3, /remis \(1/); assert.equal(await owner(KEY), '');
// copie ancienne, restauration par parties sur une base sans rôle : c'est dit
const tresVieille = join(tmp, 'tres-vieille.json.gz'), sansRole = JSON.parse(gunzipSync(readFileSync(roles))); delete sansRole.projet;
for (const t of Object.values(sansRole.trips)) delete t.proprietaire;
writeFileSync(tresVieille, gzipSync(JSON.stringify(sansRole)));
await vider(); assert.match(restaurer(tresVieille, 'ideas'), /trop ancienne \(2/);
// autre projet : rien d'écrit
const ailleurs = join(tmp, 'ailleurs.json.gz'); writeFileSync(ailleurs, gzipSync(JSON.stringify({ ...JSON.parse(gunzipSync(readFileSync(roles))), projet: 'autre-projet' })));
await vider(); assert.match(execFileSync('node', [join(B, 'restore.mjs'), ailleurs, 'tout'], { env: { ...env, PROJET_STRICT: '1' }, encoding: 'utf8' }), /autre projet \(2/); assert.equal(await owner(KEY), '');

// 5 septies. (B10) voyages passés (#408) : copiés à part, remis un par un, jamais un accès ni une photo retirée
await vider(); restaurer(file, 'tout');
const V1 = 'voyageinvente1', V2 = 'voyageinvente2', MAIL = 'lea@exemple.test', HK = 'e'.repeat(64), repV = id => createHash('sha256').update('voyage:' + id).digest('hex').slice(0, 8);
const date = '2027-01-02T03:04:05Z', brut = (p, fields) => fetch('http://127.0.0.1:8085/v1/projects/demo-ion27/databases/(default)/documents/' + p, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) }).then(r => assert.ok(r.ok));
const seme = async (v, titre) => {
  await admin('voyages/' + v, { titre, uid: 'g-fran' }); await admin('voyages/' + v + '/jours/j1', { t: 'Jour un' }); await admin('voyages/' + v + '/lieux/l1', { nom: 'Crique secrète' });
  for (const p of ['p1', 'p2', 'p3']) await admin('voyages/' + v + '/photos/' + p, { img: 'data:' + p, vis: true });
  await admin('voyages/' + v + '/grandes/p1', { img: 'G' }); await admin('acces/' + v + '_abc', { v, a: 'empreinte' });
  await brut('voyages/' + v + '/ajouts/a1', { t: { stringValue: 'Note' }, at: { timestampValue: date } }); await admin('voyages/' + v + '/auteurs/a1', { a: MAIL }); await admin('voyages/' + v + '/dossierneuf/x', { t: 'inconnu' });
};
const sansV = execFileSync('node', [join(B, 'backup.mjs'), join(tmp, 'sans.json.gz')], { env, encoding: 'utf8' });
assert.ok(!existsSync(join(tmp, 'sans.voyages.json.gz')) && !/voyage passé/.test(sansV), 'aucun voyage passé : la copie doit rester comme avant');
await seme(V1, 'Titre secret'); await seme(V2, 'Autre titre'); await admin('voyages/rec-essai', { titre: 'Recette' }); await admin('histoire/' + HK, { etat: 'ferme' }); await admin('declares/e1', { p: 'g-fran' }); await admin(base + '/voyage/ion27', { nom: 'Ionienne' });
const vf = join(tmp, 'v.json.gz'), vv = join(tmp, 'v.voyages.json.gz'), vlog = execFileSync('node', [join(B, 'backup.mjs'), vf], { env, encoding: 'utf8' });
assert.equal((vlog.match(/voyage passé [0-9a-f]{8} : 1 jours, 1 lieux, 3 photos, 1 ajouts/g) || []).length, 2, vlog);
const muet = l => { for (const x of [V1, V2, MAIL, 'secret', 'Crique', 'g-fran', KEY]) assert.ok(!l.includes(x), 'donnée ou identifiant au journal : ' + x + '\n' + l); }; muet(vlog);
const restV = (q, plus = {}, f = vv) => execFileSync('node', [join(B, 'restore-voyages.mjs'), f, q], { env: { ...env, ...plus }, encoding: 'utf8', stdio: 'pipe' });
// après la copie : un accès retiré, un autre donné, une photo retirée (marque), une effacée par erreur, une ajoutée, une note de l'équipage, un nouveau propriétaire
await admin('acces/' + V1 + '_abc'); await admin('acces/' + V1 + '_neuf', { v: V1 }); await admin('voyages/' + V1 + '/grandes/p1'); await admin('voyages/' + V1 + '/auteurs/a1');
await admin('voyages/' + V1 + '/photos/p1'); await admin('voyages/' + V1 + '/retraits/p1', { par: 'x' });
await admin('voyages/' + V1 + '/photos/p2', { img: 'data:p2', vis: false }); await admin('voyages/' + V1 + '/retraits/p2', { par: 'x' });
await admin('voyages/' + V1 + '/photos/p3'); await admin('voyages/' + V1 + '/photos/p9', { img: 'erreur' }); await admin('voyages/' + V1 + '/ajouts/a2', { t: 'Plus récent' });
await admin('voyages/' + V1, { titre: 'Abîmé', uid: 'g-autre' }); await admin('voyages/' + V2, { titre: 'Changé depuis', uid: 'g-fran' }); await admin(base + '/crew/lea', { name: 'Léa 2' });
const v1log = restV(repV(V1)); muet(v1log); assert.match(v1log, /3 photo\(s\) ou ajout\(s\) déjà retirés/); assert.match(v1log, /2 élément\(s\) de droits ou inconnus, pas remis/);
const D1 = p => lire('voyages/' + V1 + '/' + p);
assert.equal(await D1('photos/p1'), null, 'une photo retirée est revenue'); assert.equal((await D1('photos/p2')).vis.booleanValue, false, 'une photo masquée est réaffichée');
assert.ok(await D1('photos/p3')); assert.equal(await D1('photos/p9'), null); assert.ok(await D1('ajouts/a2'), 'un ajout de l\'équipage a disparu'); assert.ok(await D1('retraits/p1'));
assert.equal(await lire('acces/' + V1 + '_abc'), null, 'un accès retiré est revenu'); assert.ok(await lire('acces/' + V1 + '_neuf')); assert.equal(await D1('grandes/p1'), null, 'la grande image d\'une photo retirée est revenue'); assert.equal(await D1('auteurs/a1'), null);
assert.deepEqual([(await lire('voyages/' + V1)).titre.stringValue, (await lire('voyages/' + V1)).uid.stringValue], ['Titre secret', 'g-autre']);
assert.equal((await lire('voyages/' + V2)).titre.stringValue, 'Changé depuis', 'un autre voyage a bougé'); assert.equal((await lire(base + '/crew/lea')).name.stringValue, 'Léa 2', 'la croisière a bougé');
// remettre la croisière ne touche pas aux voyages passés, et n'annule ni ne remplace le passage en historique
await admin('histoire/' + HK, { etat: 'du jour' }); await admin('declares/e1'); restaurer(vf, 'tout'); assert.equal(await lire('declares/e1'), null, 'une déclaration retirée est revenue');
await admin('histoire/' + HK); assert.match(restaurer(vf, 'ideas'), /ATTENTION : 1 voyage\(s\) en historique/); await admin('histoire/' + HK, { etat: 'du jour' });
assert.equal((await lire('voyages/' + V2)).titre.stringValue, 'Changé depuis'); assert.equal((await lire('histoire/' + HK)).etat.stringValue, 'du jour');
await admin(base + '/voyage/plus', { nom: 'x' }); restaurer(file, 'tout'); assert.ok(await lire(base + '/voyage/plus'), 'une copie d\'avant #408 efface le contenu du voyage');
// refus sans rien écrire : repère inconnu, fichier coupé, autre projet, fichier absent
const coupé = join(tmp, 'coupe.voyages.json.gz'), lignesV = gunzipSync(readFileSync(vv)).toString().trim().split('\n'); writeFileSync(coupé, gzipSync(lignesV.slice(0, -3).join('\n')));
const mêlé = join(tmp, 'mele.voyages.json.gz'); writeFileSync(mêlé, gzipSync([lignesV[0], ...lignesV.filter(l => l.includes(V1)), ...lignesV.filter(l => l.includes(V2)), JSON.stringify({ v: V1, c: 'photos', i: 'pz', d: {} }), JSON.stringify({ fin: lignesV.length - 1 })].join('\n')));
const abîmé = join(tmp, 'abime.voyages.json.gz'); writeFileSync(abîmé, readFileSync(vv).subarray(0, 200));
for (const [q, plus, f] of [['00000000', {}, vv], ['tous', {}, coupé], ['tous', {}, mêlé], ['tous', {}, abîmé], ['tous', {}, join(tmp, 'rien.gz')], ['tous', { PROJET_STRICT: '1', GCLOUD_PROJECT: 'autre-projet' }, vv]])
  assert.throws(() => restV(q, plus, f), e => { muet(e.stdout + e.stderr); return e.status === 1 && !/remis/.test(e.stdout); });
assert.equal((await lire('voyages/' + V2)).titre.stringValue, 'Changé depuis');
// base perdue : contenu et dates reviennent, le voyage reste fermé au lien, personne n'a d'accès ; la répétition le vérifie
await vider(); restaurer(vf, 'tout', { BASE_VIDE: 'true' }); assert.match(restV('tous'), /jamais remis/);
assert.equal((await lire('histoire/' + HK)).etat.stringValue, 'ferme', 'l\'historique est rouvert au lien'); assert.ok(await lire(base + '/voyage/ion27'));
assert.equal((await lire('voyages/' + V1 + '/ajouts/a1')).at.timestampValue, date); assert.equal(await lire('acces/' + V1 + '_abc'), null); assert.equal(await D1('auteurs/a1'), null); assert.equal(await D1('dossierneuf/x'), null); assert.ok(await lire('declares/e1'), 'voyage déclaré perdu');
execFileSync('node', [join(B, 'backup.mjs'), relue], { env, stdio: 'pipe' });
const repV2 = () => execFileSync('node', [join(B, 'repetition.mjs'), vf, relue], { encoding: 'utf8', stdio: 'pipe' });
assert.match(repV2(), /Voyages passés : 16 éléments/);
await admin('voyages/' + V1 + '/photos/p1'); execFileSync('node', [join(B, 'backup.mjs'), relue], { env, stdio: 'pipe' }); assert.throws(repV2, e => /1 écart/.test(e.stderr));
await admin('voyages/' + V1 + '/photos/p1', { img: 'data:p1', vis: true }); await admin('histoire/' + HK); execFileSync('node', [join(B, 'backup.mjs'), relue], { env, stdio: 'pipe' }); assert.throws(repV2, e => /marque d'historique/.test(e.stderr)); await admin('histoire/' + HK, { etat: 'ferme' });
await admin('voyages/' + V1 + '/photos/p1', { img: 'data:p1', vis: true }); await admin('voyages/' + V1 + '/auteurs/x', { a: 'x' }); execFileSync('node', [join(B, 'backup.mjs'), relue], { env, stdio: 'pipe' }); assert.throws(repV2, e => /redonne des droits/.test(e.stderr));

// une photo retirée au moment de la copie ne revient pas, même base perdue ; 25 grosses photos passent (le faux Firebase bloque au-delà de 4 Mo par lot)
await vider(); await admin('trips/' + KEY + '/crew/lea', { name: 'L' }); await admin('voyages/' + V1, { titre: 'x' }); await admin('voyages/' + V1 + '/photos/p1', { vis: true }); await admin('voyages/' + V1 + '/retraits/p1', { par: 'x' });
for (let i = 0; i < 25; i++) await admin('voyages/' + V1 + '/photos/g' + i, { img: 'a'.repeat(7e5) });
await brut('histoire/' + HK, { le: { timestampValue: date } }); await brut(base + '/ideas/piege', { d: { mapValue: { fields: { _seconds: { integerValue: '900000000000000' }, _nanoseconds: { integerValue: '0' } } } } }); await admin('voyages/' + V1 + '/ajouts/s', { t: 'a\u2028b' });
execFileSync('node', [join(B, 'backup.mjs'), vf], { env, stdio: 'pipe' }); await vider(); restaurer(vf, 'tout');
execFileSync('node', [join(B, 'restore-voyages.mjs'), vv, 'tous'], { env, stdio: 'pipe', timeout: 60000 });
assert.equal(await D1('photos/p1'), null, 'photo retirée revenue après une base perdue'); assert.ok(await D1('photos/g24')); assert.equal((await lire('histoire/' + HK)).le.timestampValue, date);
execFileSync('node', [join(B, 'backup.mjs'), relue], { env, stdio: 'pipe' }); assert.match(repV2(), /Voyages passés : 28 éléments/);
await admin('voyages/' + V1 + '/photos/p1', { vis: true }); execFileSync('node', [join(B, 'backup.mjs'), relue], { env, stdio: 'pipe' }); assert.throws(repV2, e => /retiré est revenu/.test(e.stderr));
// second fichier impossible à écrire : la copie de la croisière existe, l'alerte est posée
mkdirSync(join(tmp, 'plein.voyages.json.gz')); writeFileSync(join(tmp, 'plein.voyages.json.gz', 'x'), ''); 
assert.match(execFileSync('node', [join(B, 'backup.mjs'), join(tmp, 'plein.json.gz')], { env, encoding: 'utf8', stdio: 'pipe' }), /n'ont pas pu être copiés/); assert.ok(existsSync(join(tmp, 'plein.json.gz')) && existsSync(join(tmp, 'plein.voyages.json.gz.alerte')));

// 5 bis. un seul voyage restauré (#441) : l'autre ne bouge pas, dossiers de la racine compris ; repère inconnu : rien n'est écrit
{ const DEUX = 'secondvoyage456', kh2 = createHash('sha256').update(DEUX).digest('hex'), b2 = 'trips/' + DEUX, deux = join(tmp, 'deux.json.gz'), { repere } = createRequire(import.meta.url)('../backup/lib.js'), rep1 = repere(KEY), rep2 = repere(DEUX);
  const seul = r => execFileSync('node', [join(B, 'restore.mjs'), deux, 'tout', r], { env: { ...env, BASE_VIDE: 'true' }, encoding: 'utf8', stdio: 'pipe' });
  await admin(b2 + '/crew/zoe', { name: 'Zoé' }); await admin(b2 + '/news/n1', { t: 'Avant', at: 1 }); await admin('declares/' + kh2, { p: 'x' }); await admin(base + '/news/n1', { t: 'Annonce', at: 1 });
  const j = execFileSync('node', [join(B, 'backup.mjs'), deux], { env, encoding: 'utf8', stdio: 'pipe' }); assert.ok(j.includes('repère ' + rep1) && j.includes('repère ' + rep2) && !j.includes(DEUX), j);
  const change = async () => { for (const b of [base, b2]) { await admin(b + '/news/n1', { t: 'Après', at: 2 }); await admin(b + '/news/neuf', { t: 'Neuve', at: 3 }); } await admin('declares/' + kh2); };
  const etat = async b => [(await lire(b + '/news/n1')).t.stringValue, !!(await lire(b + '/news/neuf'))];
  await change(); for (const r of ['00000000', 'Tous', '']) assert.throws(() => seul(r), e => e.status === 2 && /rien n'est écrit/.test(e.stderr)); assert.deepEqual([await etat(base), await etat(b2)], [['Après', true], ['Après', true]]);
  seul(rep1); assert.deepEqual([await etat(base), await etat(b2)], [['Annonce', false], ['Après', true]], 'le second voyage a bougé'); assert.equal(await lire('declares/' + kh2), null, 'la déclaration du second voyage a bougé');
  await change(); const l = seul(rep2); assert.deepEqual([await etat(base), await etat(b2)], [['Après', true], ['Avant', false]], 'l\'Ionienne a bougé'); assert.ok(await lire('declares/' + kh2)); assert.ok(!l.includes(DEUX) && !l.includes('Zoé')); }

// 6. base vide : la sauvegarde échoue au lieu de produire une copie vide
await fetch('http://127.0.0.1:8085/emulator/v1/projects/demo-ion27/databases/(default)/documents', { method: 'DELETE' });
assert.throws(() => execFileSync('node', [join(B, 'backup.mjs'), join(tmp, 'vide.json.gz')], { env, stdio: 'pipe' }));
// « base perdue » : la copie d'avant passe à vide, et la restauration remet les données
execFileSync('node', [join(B, 'backup.mjs'), join(tmp, 'vide.json.gz')], { env: { ...env, ACCEPTE_VIDE: 'true' }, stdio: 'pipe' });
restaurer(file, 'tout'); assert.equal((await getDocs(collection(db, base + '/crew'))).size === 0, false);

console.log('✓ B1 sauvegarde de tous les voyages sans clé de lien, journal sans données personnelles, restauration, base vide');
process.exit(0);
