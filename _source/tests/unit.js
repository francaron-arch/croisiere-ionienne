/* Tests unitaires des fonctions pures de _source/core.js.
 *
 *   node --test _source/tests/unit.js     (ou : npm run test:unit)
 *
 * core.js est chargé seul dans un bac à sable (vm), avec les quelques constantes
 * d'app.html dont il a besoin. Aucun navigateur, aucun réseau : moins d'une seconde.
 * Chaque test commence par son identifiant du catalogue (_source/tests/TESTS.md).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const box = {
  NAV_T: ['nuit', 'bain', 'port', 'base'], ACT_T: ['rando', 'visite', 'resto'],
  PHOTOS: { ligia: 'photos/ligia.jpg' }, PH: { kioni: {} },
  rid: n => 'x'.repeat(n),
};
vm.createContext(box);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'core.js'), 'utf8') +
  ';Object.assign(globalThis,{okId,okUrl,okImg,okDocs,cleanProg,cleanDays,cleanIdeas,splitExpenses,unreadNews,hello,slug,latin,tripPath,skRole,parseAmount,fsProblem,packDay,distNm,gpsInfo,cleanEnvies,envyWho,nightRisk,cleanCarnet,cnPatch,expFor,restoreSeq,outWho,seaGrid,seaRoute,crossesLand,dayAlerts,bestInsert,ideaInProg,nightsBack,cleanCrew,badgeState})', box);
const C = box;
const plain = o => JSON.parse(JSON.stringify(o)); // objets du bac à sable → objets normaux pour deepEqual
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);

/* ---------- caisse ---------- */
test('U1 caisse : 90 € pour 3, un seul payeur', () => {
  const r = C.splitExpenses([{ amt: 9000, payer: 'a' }], ['a', 'b', 'c']);
  assert.deepEqual(plain(r.bal), { a: 6000, b: -3000, c: -3000 });
  assert.equal(r.tot, 9000);
  assert.deepEqual(plain(r.xf).sort(), [['b', 'a', 3000], ['c', 'a', 3000]]);
});
test('U2 caisse : centimes indivisibles (100 € pour 3), la somme des soldes reste nulle', () => {
  const r = C.splitExpenses([{ amt: 10000, payer: 'a' }], ['a', 'b', 'c']);
  assert.equal(sum(r.bal), 0);
  assert.deepEqual(plain(r.bal), { a: 6666, b: -3333, c: -3333 });
});
test('U3 caisse : dépense pour une partie du groupe seulement', () => {
  const r = C.splitExpenses([{ amt: 4000, payer: 'a', for: ['b', 'c'] }], ['a', 'b', 'c', 'd']);
  assert.deepEqual(plain(r.bal), { a: 4000, b: -2000, c: -2000, d: 0 });
});
test('U4 caisse : plusieurs payeurs, virements qui soldent tout le monde', () => {
  const ids = ['a', 'b', 'c', 'd'];
  const r = C.splitExpenses([{ amt: 12000, payer: 'a' }, { amt: 4000, payer: 'b' }, { amt: 1999, payer: 'c', for: ['c', 'd'] }], ids);
  assert.equal(sum(r.bal), 0);
  const after = { ...plain(r.bal) };
  r.xf.forEach(([from, to, m]) => { assert.ok(m > 0); after[from] += m; after[to] -= m; });
  ids.forEach(id => assert.equal(after[id], 0, 'solde restant pour ' + id));
  assert.ok(r.xf.length <= ids.length - 1, 'trop de virements : ' + r.xf.length);
});
test('U5 caisse : montants nuls ou absents ignorés, membre parti conservé dans les soldes', () => {
  const r = C.splitExpenses([{ amt: 0, payer: 'a' }, { payer: 'a' }, { amt: 3000, payer: 'ancien' }], ['a', 'b']);
  assert.equal(r.tot, 3000);
  assert.equal(sum(r.bal), 0);
  assert.equal(r.bal.ancien, 3000);
});
test('U6 caisse : aucune dépense', () => {
  const r = C.splitExpenses([], ['a', 'b']);
  assert.deepEqual(plain(r), { bal: { a: 0, b: 0 }, tot: 0, xf: [] });
});

/* ---------- filtrage des données reçues ---------- */
test('U7 filtres de base : identifiants, liens, images', () => {
  assert.ok(C.okId('abc_D-9')); assert.ok(!C.okId('a b')); assert.ok(!C.okId('<x>')); assert.ok(!C.okId('x'.repeat(65))); assert.ok(!C.okId(12));
  assert.ok(C.okUrl('https://www.navily.com/port/x')); assert.ok(!C.okUrl('http://x.fr')); assert.ok(!C.okUrl('javascript:alert(1)'));
  assert.ok(!C.okUrl('https://x.fr/"onerror="x')); assert.ok(!C.okUrl('https://x.fr/a b'));
  assert.ok(C.okImg('data:image/jpeg;base64,AAAA')); assert.ok(!C.okImg('data:image/svg+xml;base64,AAAA')); assert.ok(!C.okImg('data:image/jpeg;base64,' + 'A'.repeat(350000)));
});
test('U8 cleanProg : champs inconnus et valeurs piégées retirés', () => {
  const r = plain(C.cleanProg({
    ok1: { name: 'Kioni', la: 38.4, lo: 20.7, type: 'nuit', star: 'oui', navily: 'javascript:x', ph: 'kioni', lvl: 'Extrême', onclick: 'x', desc: 42 },
    'mauvais id': { name: 'x' }, ok2: null, ok3: { type: 'piège', la: 'NaN', ph: 'inconnue', near: '<b>', path: [[1, 2], [3, 'x']] },
  }));
  assert.deepEqual(Object.keys(r).sort(), ['ok1', 'ok3']);
  assert.deepEqual(r.ok1, { name: 'Kioni', la: 38.4, lo: 20.7, type: 'nuit', star: 1, navily: '', ph: 'kioni', lvl: '' });
  assert.deepEqual(r.ok3, { ph: '', near: '' });
  assert.deepEqual(plain(C.cleanProg('texte')), {});
});
test('U9 cleanDays : horaires convertis en texte, étapes filtrées', () => {
  const r = plain(C.cleanDays({ lun: { t: 'Lundi', tl: [['09:00', 'Départ'], 'x', [null, 5]], seq: ['kioni', '<x>', 3], hack: 1 }, '<i>': { t: 'x' } }));
  assert.deepEqual(r, { lun: { t: 'Lundi', tl: [['09:00', 'Départ'], ['', '5']], seq: ['kioni'] } });
});
test('U10 cleanIdeas : liens, images, positions et auteur nettoyés', () => {
  const r = plain(C.cleanIdeas([
    { id: 'i1', t: 'Taverne', url: 'http://x', img: 'data:image/png;base64,AA', la: 38.4, lo: 20.7, by: 'paul', likes: { paul: true }, imgc: 'c'.repeat(300) },
    { id: 'i 2', t: 'x' }, { id: 'i3', t: null, la: Infinity, lo: 1 }, { id: 'i4', la: 38, lo: 'x', by: '<b>', cat: 3 },
  ]));
  assert.equal(r.length, 2);
  assert.equal(r[0].url, ''); assert.equal(r[0].img, ''); assert.equal(r[0].imgc.length, 160); assert.equal(r[0].la, 38.4);
  assert.deepEqual([r[1].la, r[1].lo, r[1].by, r[1].cat, r[1].t], [null, null, null, 'autre', '']);
});
test('U11 okDocs : seuls les documents avec un identifiant valide passent', () => {
  assert.deepEqual(plain(C.okDocs([{ id: 'a' }, { id: '../x' }, null, { t: 'sans id' }])), [{ id: 'a' }]);
  assert.deepEqual(plain(C.okDocs('pas une liste')), []);
});

/* ---------- annonces ---------- */
test('U12 annonces non lues : vues une par une, ancien système, plus de 30 jours', () => {
  const now = 1e12, d = 864e5;
  const list = [{ at: now - 1000 }, { at: now - 2 * d }, { at: now - 10 * d }, { at: now - 31 * d }];
  assert.deepEqual(plain(C.unreadNews(list, { old: 0, L: [] }, now)).map(n => n.at), [now - 1000, now - 2 * d, now - 10 * d]);
  assert.deepEqual(plain(C.unreadNews(list, { old: 0, L: [now - 2 * d] }, now)).map(n => n.at), [now - 1000, now - 10 * d]);
  assert.deepEqual(plain(C.unreadNews(list, { old: now - 2 * d, L: [] }, now)).map(n => n.at), [now - 1000]);
});

/* ---------- textes ---------- */
test('U13 bonjour : « Bonjour » suivi du prénom saisi, sans espaces autour', () => {
  assert.equal(C.hello('Léa'), 'Bonjour Léa !');
  assert.equal(C.hello(' Jean-Pierre '), 'Bonjour Jean-Pierre !');
});
test('U14 identifiant tiré du prénom', () => {
  assert.equal(C.slug('Léa'), 'lea'); assert.equal(C.slug('Jean-François'), 'jean-francois'); assert.equal(C.slug('  Anne Marie '), 'anne-marie');
  assert.equal(C.slug('李'), 'mxxxx');
});
test('U15 grec → latin', () => {
  assert.equal(C.latin('Ταβέρνα Καλλιόπη'), 'Taverna Kalliopi');
  assert.equal(C.latin('Μπούκα'), 'Bouka');
  assert.equal(C.latin('Κιόνι'), 'Kioni');
  assert.equal(C.latin('Kioni beach'), 'Kioni beach');
  assert.equal(C.latin('Δήμος Ιθάκης'), 'Ithakis');
});

/* ---------- recette ---------- */
test('U16 recette : données sous trips/rec_<clé>, jamais celles de l\'équipage', () => {
  assert.equal(C.tripPath('abc123', true), 'rec_abc123');
  assert.equal(C.tripPath('abc123', false), 'abc123');
});

/* ---------- sauvegarde (_source/backup/lib.js) ---------- */
const BK = require('../backup/lib.js');
const D = 864e5, NOW = Date.UTC(2027, 0, 31);
const weeks = n => Array.from({ length: n }, (_, i) => ({ name: 'b' + i, at: NOW - i * 7 * D }));
test('U17 purge : plus de 31 jours supprimés, toujours les 4 plus récentes gardées', () => {
  assert.deepEqual(plain(BK.backupsToPurge([], NOW)), []);
  assert.deepEqual(plain(BK.backupsToPurge(weeks(3), NOW)), []);
  assert.deepEqual(plain(BK.backupsToPurge(weeks(10), NOW)), ['b5', 'b6', 'b7', 'b8', 'b9']); // b4 = 28 j, gardée
  const old = [0, 1, 2, 3, 4, 5].map(i => ({ name: 'v' + i, at: NOW - (60 + i * 7) * D })); // batch en panne depuis 2 mois
  assert.deepEqual(plain(BK.backupsToPurge(old, NOW)), ['v4', 'v5']);
});
test('U18 trou dans les sauvegardes : nombre de jours depuis la dernière', () => {
  assert.equal(BK.gapDays([], NOW), null);
  assert.equal(BK.gapDays(weeks(3), NOW + 3 * D), 3);
  assert.equal(BK.gapDays([{ name: 'x', at: NOW - 10 * D }], NOW), 10);
});
test('U19 journal de sauvegarde : seulement des nombres', () => {
  const s = BK.summary({ crew: { paul: { name: 'Paul Secret' } }, exp: { e1: { l: 'Courses', amt: 1 }, e2: {} } });
  assert.equal(s.total, 3); assert.equal(s.counts.exp, 2); assert.equal(s.counts.ideas, 0);
  assert.ok(!JSON.stringify(s).includes('Paul') && !JSON.stringify(s).includes('Courses'));
});
test('U20 restauration : documents à remettre et à retirer ; noms de copie', () => {
  assert.deepEqual(plain(BK.restorePlan({ e1: {}, e3: {} }, { e1: {}, e2: {} })), { write: ['e1', 'e2'], del: ['e3'] });
  assert.deepEqual(plain(BK.restorePlan(null, { a: {} })), { write: ['a'], del: [] });
  assert.equal(BK.backupName(Date.UTC(2027, 0, 4, 3)), 'sauvegarde-2027-01-04');
  assert.equal(BK.backupName(Date.UTC(2027, 0, 4), ['sauvegarde-2027-01-04']), 'sauvegarde-2027-01-04-2');
});
test('U21 rôle skipper : propriétaire Google, ancien code, hors ligne', () => {
  assert.equal(C.skRole({ owner: 'u1', uid: 'u1' }), 'owner');
  assert.equal(C.skRole({ owner: 'u1', uid: 'u2', device: true }), 'no'); // le code ne vaut plus rien
  assert.equal(C.skRole({ owner: null, uid: 'u2', device: true }), 'code'); // avant la bascule
  assert.equal(C.skRole({ owner: null, uid: 'u2', device: false }), 'no');
  assert.equal(C.skRole({ owner: undefined, wasSk: true }), 'keep'); // en mer, sans réseau
  assert.equal(C.skRole({ owner: undefined, wasSk: false }), 'no');
});
test('U22 montant de la caisse : virgule, espaces ; vide, nul, négatif, texte et montant absurde refusés', () => {
  assert.equal(C.parseAmount('12,50'), 1250);
  assert.equal(C.parseAmount('1 200'), 120000);
  assert.equal(C.parseAmount('0.1'), 10);
  for (const x of ['', '0', '-5', 'abc', null, '99999999']) assert.equal(C.parseAmount(x), null, String(x));
});
test('U24 sauvegarde de tous les voyages : totaux par collection, aucune clé dans le résumé', () => {
  const s = BK.summaryAll({ cleSecrete1: { exp: { a: {} } }, cleSecrete2: { exp: { b: {} }, crew: { p: {} } } });
  assert.equal(s.trips, 2); assert.equal(s.total, 3); assert.equal(s.counts.exp, 2);
  assert.ok(!JSON.stringify(s).includes('cleSecrete'));
});
test('U23 journal : une ligne par voyage (équipiers, éléments, dernier ajout), sans clé ni contenu', () => {
  const L = plain(BK.tripLines({ cleA: { bring: { b: { t: 'secret', at: 0 } } }, cleB: { crew: { p: { name: 'Paul', at: Date.UTC(2026, 11, 23) } } } }));
  assert.equal(L[0], '  voyage 1 : 1 équipiers, 1 éléments, dernier ajout 2026-12-23');
  assert.match(L[1], /inconnu$/);
  assert.ok(!/cle|Paul|secret/.test(L.join()));
});
test('U25 journées : forme enregistrée sans tableaux imbriqués, relue à l’identique', () => {
  assert.equal(C.fsProblem({ tl: [['a', 'b']] }), 'tableau dans un tableau');
  assert.ok(C.fsProblem({ a: undefined })); assert.equal(C.fsProblem({ a: [{ h: '1' }], b: null }), '');
  const d = C.packDay({ t: 'Lundi', tl: [['09:00', 'Départ']], seq: ['kioni'] });
  assert.equal(C.fsProblem(d), ''); assert.ok(!('tl' in d));
  assert.deepEqual(plain(C.cleanDays({ lun: d })), { lun: { t: 'Lundi', tl: [['09:00', 'Départ']], seq: ['kioni'] } });
});
test('U26 position : distance à l\'escale choisie ou à la plus proche, hors zone au-delà de 60 MN', () => {
  const stops = [{ id: 'kioni', short: 'Kioni', la: 38.4474, lo: 20.6945 }, { id: 'ligia', short: 'Ligia', la: 38.7884, lo: 20.7209 }];
  assert.ok(Math.abs(C.distNm([38, 20], [39, 20]) - 60) < 0.2);
  const near = C.gpsInfo({ la: 38.50, lo: 20.70 }, stops, null);
  assert.equal(near.id, 'kioni'); assert.match(near.text, /^Kioni à 3,2 MN à vol d'oiseau, ≈ 35 min/);
  assert.equal(C.gpsInfo({ la: 38.50, lo: 20.70 }, stops, 'ligia').id, 'ligia');
  assert.equal(C.gpsInfo({ la: 38.4475, lo: 20.6946 }, stops, null).text, 'Tu es à Kioni.');
  assert.equal(C.gpsInfo({ la: 48.85, lo: 2.35 }, stops, null).far, true);
  assert.equal(C.gpsInfo({ la: 38.5, lo: 20.7 }, [], null).far, true);
});
test('U27 👍 : données reçues nettoyées, équipiers partis non comptés', () => {
  const L = C.cleanEnvies([{ id: 'lea', s: ['kioni', 'kioni', '<img>', 5] }, { id: 'paul', s: 'kioni' }, { id: '<x>', s: [] }, { id: 'parti', s: ['kioni'] }]);
  assert.deepEqual(plain(L), [{ id: 'lea', s: ['kioni'], r: [] }, { id: 'paul', s: [], r: [] }, { id: 'parti', s: ['kioni'], r: [] }]);
  assert.deepEqual(plain(C.envyWho(L, 'kioni', ['lea', 'paul'])), ['lea']);
});
test('U28 abri de la nuit : vent du secteur exposé entre 18 h et 8 h, calme ou autre secteur ignorés', () => {
  const h = { time: ['2027-08-25T17:00', '2027-08-25T23:00', '2027-08-26T03:00', '2027-08-26T12:00'], wind_speed_10m: [20, 8, 14, 30], wind_direction_10m: [180, 180, 190, 180], wind_gusts_10m: [30, 12, 18, 40] };
  assert.deepEqual(plain(C.nightRisk(h, '2027-08-25', [150, 210])), { covered: true, worst: { kn: 14, gust: 18, hour: 3 } });
  assert.equal(C.nightRisk(h, '2027-08-25', [330, 30]).worst, null);
  assert.equal(C.nightRisk(h, '2027-08-20', [150, 210]).covered, false);
});
test('U29 carnet : jour connu, texte limité, image sûre, entrées vides retirées, tri par jour', () => {
  const L = C.cleanCarnet([{ id: 'b', day: 'mar', text: 'x'.repeat(500), at: 2 }, { id: 'a', day: 'dim', img: 'javascript:alert(1)', text: 'ok', by: '<b>' }, { id: 'c', day: 'xxx', text: 'non' }, { id: 'd', day: 'lun' }]);
  assert.deepEqual(plain(L.map(x => x.id)), ['a', 'b']); assert.equal(L[0].img, ''); assert.equal(L[0].by, ''); assert.equal(L[1].text.length, 400);
});
test('U40 carnet modifié : seuls les champs changés partent, photo retirée comprise', () => {
  const base = { day: 'dim', text: 'a', img: 'data:x' };
  assert.deepEqual(plain(C.cnPatch(base, { ...base })), {});
  assert.deepEqual(plain(C.cnPatch(base, { day: 'lun', text: 'a', img: '' })), { day: 'lun', img: '' });
});
test('U30 trajet en mer : contourne les terres, proche des trajets dessinés à la main', () => {
  const root = path.join(__dirname, '..', 'geo');
  const land = JSON.parse(fs.readFileSync(path.join(root, 'landS.json'))).map(p => p.pts);
  const hand = JSON.parse(fs.readFileSync(path.join(root, 'routes3.json')));
  const G = C.seaGrid(land), len = p => p.slice(1).reduce((t, q, i) => t + C.distNm(p[i], q), 0);
  /* les premiers et derniers bouts sortent du port ; entre les deux, aucune côte traversée */
  const cuts = r => r.slice(1).map((q, i) => C.crossesLand(land, r[i], q)).slice(1, -1).filter(Boolean).length;
  for (const k in hand) { const pts = hand[k].pts || hand[k], r = plain(C.seaRoute(G, pts[0], pts[pts.length - 1]));
    assert.equal(cuts(r), 0, k + ' traverse la terre'); assert.ok(Math.abs(len(r) - len(pts)) < 1, k + ' : ' + len(r).toFixed(1) + ' au lieu de ' + len(pts).toFixed(1)); }
  /* Sivota, hors programme : derrière des langues de terre */
  for (const [a, b] of [[[38.6705, 20.7885], [38.6228, 20.6845]], [[38.6228, 20.6845], [38.6227, 20.9318]], [[38.7884, 20.7209], [38.6228, 20.6845]]]) assert.equal(cuts(plain(C.seaRoute(G, a, b))), 0);
});
test('U31 alertes de journée : 25 MN, premier samedi, retour du vendredi, nuit', () => {
  const a = d => plain(C.dayAlerts({ types: ['bain', 'nuit'], night: 'nuit', miles: 10, id: 'lun', ...d }));
  assert.deepEqual(a({}), []);
  assert.match(a({ miles: 26 })[0], /25 MN/);
  assert.match(a({ id: 'sam', miles: 8, types: ['base'], night: 'base' })[0], /20 h/);
  assert.match(a({ id: 'ven', types: ['bain', 'nuit'] })[0], /finir à la base/);
  assert.match(a({ id: 'ven', miles: 40, types: ['bain', 'base'], night: 'base' }).join(), /Retour à la base tard/);
  assert.deepEqual(a({ id: 'ven', miles: 24.5, types: ['bain', 'base'], night: 'base' }), []);
  assert.match(a({ night: 'port' })[0], /Pas de nuit/);
  assert.deepEqual(a({ id: 's28', night: '' }), []);
});
test('U32 insertion d\'une escale : détour le plus court, jamais après la nuit', () => {
  const day = [[38.60, 20.70], [38.50, 20.70]];
  assert.equal(C.bestInsert([38.70, 20.70], day, [38.55, 20.70]), 1);
  assert.equal(C.bestInsert([38.70, 20.70], day, [38.65, 20.70]), 0);
  assert.equal(C.bestInsert([38.70, 20.70], day, [38.45, 20.70]), 2);
  assert.equal(C.bestInsert([38.70, 20.70], day, [38.45, 20.70], 1), 1);
  assert.equal(C.bestInsert(null, [], [38, 20]), 0);
});
test('U33 propositions d\'escale : type, jour, votes, « à vérifier » nettoyés', () => {
  const [i] = plain(C.cleanIdeas([{ id: 'a', t: 'x', stop: 'nuit', day: 'mar', nons: { paul: true } }]));
  assert.equal(i.stop, 'nuit'); assert.equal(i.day, 'mar'); assert.deepEqual(i.nons, { paul: true });
  const [j] = plain(C.cleanIdeas([{ id: 'b', t: 'x', stop: '<b>', day: 's28', nons: ['x'] }]));
  assert.equal(j.stop, ''); assert.equal(j.day, ''); assert.deepEqual(j.nons, {});
  const P = plain(C.cleanProg({ u1: { type: 'nuit', prop: true, cok: ['prof', '<i>', 'fond'] } }));
  assert.equal(P.u1.prop, 1); assert.deepEqual(P.u1.cok, ['fond', 'prof']);
});
test('U34 « à retirer » : compté à part du 👍, équipiers partis ignorés', () => {
  const L = C.cleanEnvies([{ id: 'lea', s: ['kioni'], r: ['atokos', '<x>'] }, { id: 'parti', r: ['atokos'] }]);
  assert.deepEqual(plain(C.outWho(L, 'atokos', ['lea', 'paul'])), ['lea']);
  assert.deepEqual(plain(C.outWho(L, 'kioni', ['lea'])), []);
});

/* ---------- règles Firestore à coller (_source/scripts/regles/regles.js) ---------- */
const RG = require('../scripts/regles/regles.js');
const MODELE = fs.readFileSync(path.join(__dirname, '..', '..', 'firestore.rules'), 'utf8');
test('U45 règles : invitation lue dans un texte collé, empreinte identique pour la vraie appli et la recette', async () => {
  const A = 'https://francaron-arch.github.io/croisiere-ionienne/', L = t => { const l = RG.lireLien(t); return l && l.cle + (l.rec ? ' rec' : ''); };
  // la ponctuation collée au lien donnait une fausse clé, donc un équipage coupé
  for (const t of ['#k=abc-12', '#k=abc-12&s=zz', '#s=zz&k=abc-12', '#k=abc-12.', '#k=abc-12)', '#k=abc-12-', '#k=abc-12_', '#k=abc-12*).', '#k=abc-12 à bientôt', 'index.html#k=abc-12\n']) assert.equal(L('Viens (recette aussi) : ' + A + t), 'abc-12', t);
  assert.equal(L('https://francaron-arch.github.io/croisiere-ionienne-recette/#k=essai-z'), 'essai-z rec');
  for (const t of ['', null, '#k=abc', 'https://autre.fr/#k=abc', A + '#v=abc', A + '#v=abc&k=abcd', 'https://exemple.fr/croisiere-ionienne/#k=abc', 'https://francaron-arch.github.io.mal.fr/croisiere-ionienne/#k=abc', A + '#k=', A + '#k=ab%20c', A + '#k=abcé', A + '?local#k=test']) assert.equal(L(t), null, String(t));
  // valeur de référence calculée par une autre bibliothèque
  const ref = require('crypto').createHash('sha256').update('clé-é').digest('hex');
  assert.equal(await RG.empreinte('clé-é'), ref); assert.equal(await RG.empreinte('rec_clé-é'), ref);
});
test('U46 règles : texte à coller complet, sans repère ni doublon ; liste vide ou empreinte abîmée refusée', async () => {
  const a = await RG.empreinte('a'), b = await RG.empreinte('b'), t = RG.remplir(MODELE, [a, b, a]);
  assert.ok(t.includes("in ['" + a + "', '" + b + "'];")); assert.ok(!/@@|MODÈLE/.test(t));
  for (const L of [[], [''], [a.toUpperCase()], [a.slice(1)], [a, "x'] || true"]]) assert.throws(() => RG.remplir(MODELE, L));
  const o = RG.ouvrir(MODELE);
  assert.ok(!/@@|MODÈLE|hashing\.sha256\(k/.test(o)); assert.equal(o.split('return true;').length, 2);
  assert.throws(() => RG.remplir('autre', [a])); assert.throws(() => RG.ouvrir('autre'));
});
test('U47 règles : tous les voyages du téléphone listés, le dernier ouvert repéré, clés d\'essai signalées', () => {
  const L = RG.voyagesConnus({ 'ion27:k': 'test', 'ion27:me:vraievraie1': 'paul', 'ion27:sk:vraievraie1': '1', 'ion27:s:vraievraie1': 'x', 'ion27:me:null': 'x', 'ion27:sac': '[]', 'rec:ion27:k': 'essai-abcdefgh' });
  assert.deepEqual(L.map(v => [v.cle, v.rec, v.actuel, v.moi, v.skipper, v.courte]), [
    ['test', false, true, '', false, true], ['vraievraie1', false, false, 'paul', true, false], ['essai-abcdefgh', true, true, '', false, false]]);
  assert.deepEqual(RG.voyagesConnus({}), []);
});

/* ---------- sécurité et VHF ---------- */
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'securite.js'), 'utf8') +
  ';Object.assign(globalThis,{cleanBoat,boatValues,fillMsg,spellOut,shuffled,SEC:{SEC_REFLEXES,SEC_REGLES,SEC_VHF_DROIT,SEC_CANAUX,SEC_MOTS,SEC_ASN,SEC_MESSAGES,BOAT_CHAMPS,SEC_QUIZ,SEC_ORDRES},ALPHA:SEC_ALPHABET})', box);
test('U35 fiche du bateau : champs connus seulement, MMSI à 9 chiffres, défauts', () => {
  const f = C.SEC.BOAT_CHAMPS;
  const b = plain(C.cleanBoat([{ id: 'fiche', indicatif: ' sv1234 ', mmsi: '237 000 000', gilets: 'x'.repeat(300), pirate: 'non', radeau: 12 }], f));
  assert.deepEqual(Object.keys(b).sort(), ['gilets', 'indicatif', 'mmsi']);
  assert.equal(b.indicatif, 'SV1234'); assert.equal(b.mmsi, '237000000'); assert.equal(b.gilets.length, 120);
  assert.deepEqual(plain(C.cleanBoat([{ id: 'fiche', mmsi: '1234' }, { id: 'autre', nom: 'X' }], f)), {});
  const v = C.boatValues(b, f); assert.equal(v.nom, 'Deep Blue'); assert.equal(v.pers, '9'); assert.equal(v.radeau, '');
});
test('U36 VHF : messages complétés, manque visible, nom épelé', () => {
  assert.equal(C.fillMsg('{nom}, MMSI {mmsi}.', { nom: 'Deep Blue', mmsi: '' }), 'Deep Blue, MMSI [à relever].');
  assert.deepEqual(plain(C.spellOut('Deep Blue 2', C.ALPHA)), ['Delta', 'Echo', 'Echo', 'Papa', 'Bravo', 'Lima', 'Uniform', 'Echo', '2']);
  assert.deepEqual(plain(C.shuffled([1, 2, 3], () => 0)), [2, 3, 1]);
});
test('U37 contenu sécurité : identifiants uniques, ni HTML ni tableaux imbriqués', () => {
  for (const [nom, liste] of Object.entries(plain(C.SEC))) {
    const ids = liste.map(x => x.id); assert.equal(new Set(ids).size, ids.length, nom);
    assert.ok(!C.fsProblem({ liste }), nom); assert.ok(!/<[a-z\/]/i.test(JSON.stringify(liste)), nom);
  }
});

/* ---------- données d'essai de la recette (demo.js) ---------- */
test('U39 données d\'essai : identifiants « demo- », acceptées par les filtres, aucune escale perdue', () => {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'demo.js'), 'utf8') + ';globalThis.demoData=demoData', box);
  const img = 'data:image/jpeg;base64,AAAA', d = plain(C.demoData(1e12, [img]));
  for (const c in d) for (const id in d[c]) assert.ok(id.startsWith('demo-') && C.okId(id), c + '/' + id);
  const list = c => Object.entries(d[c]).map(([id, v]) => ({ id, ...v }));
  const ideas = C.cleanIdeas(list('ideas'));
  assert.equal(ideas.filter(i => i.stop && i.day && i.img === img).length, 3);
  assert.equal(C.cleanCarnet(list('carnet')).length, list('carnet').length);
  assert.equal(C.cleanCarnet(list('carnetp')).length, list('carnetp').length);
  assert.equal(C.cleanEnvies(list('envies')).length, 8);
  assert.equal(sum(C.splitExpenses(list('exp'), Object.keys(d.crew)).bal), 0);
  for (const c in d) for (const v of Object.values(d[c])) assert.equal(C.fsProblem(v) || '', '', c);
});

test('U41 caisse : une personne arrivée après ne paie pas les dépenses d\'avant', () => {
  const since = { a: 1, b: 2, c: 50 };
  assert.deepEqual(plain(C.splitExpenses([{ amt: 3000, payer: 'a', at: 10 }], ['a', 'b', 'c'], since).bal), { a: 1500, b: -1500, c: 0 });
  assert.deepEqual(plain(C.splitExpenses([{ amt: 3000, payer: 'a', at: 60, for: ['a', 'b', 'c'], all: true }], ['a', 'b', 'c', 'd'], since).bal), { a: 2000, b: -1000, c: -1000, d: 0 });
  /* un doublon retiré de l'équipage ne garde pas de part ; une liste choisie à la main ne change pas */
  assert.deepEqual(plain(C.expFor({ for: ['a', 'x'], all: true }, ['a', 'b'], {})), ['a']);
  assert.deepEqual(plain(C.expFor({ for: ['a', 'x'] }, ['a', 'b'], {})), ['a', 'x']);
});

test('U44 caisse et nuit : champs reçus filtrés', () => {
  assert.equal(C.cleanProg({ u1: { rep: 'a/b' } }).u1.rep, undefined);
  assert.equal(C.cleanProg({ u1: { rep: 'abelike' } }).u1.rep, 'abelike');
  assert.deepEqual(plain(C.expFor({ for: ['a', 'x'], all: 'oui' }, ['a'], {})), ['a', 'x']);
});

test('U42 nuit remplacée : celle notée sur l\'escale redevient la nuit', () => {
  const T = { a: 'bain', b: 'bain', s: 'bain', n: 'nuit' }, was = x => x === 'b', rep = m => x => m[x], gone = l => x => l.includes(x);
  const back = (seqs, m, del = []) => plain(C.nightsBack(seqs, 'n', x => T[x], was, undefined, rep(m), gone(del)));
  assert.deepEqual(back([['b', 's', 'n']], { n: 's' }), ['s']);          // nuit créée par le skipper, pas l'autre bain
  assert.deepEqual(back([['b', 'n'], ['a']], { n: 'a' }), ['a']);        // journée changée entre-temps
  assert.deepEqual(back([['b', 'n']], { n: 's', s: 'b' }, ['s']), ['b']); // intermédiaire supprimée
  assert.deepEqual(back([['b', 'n']], {}), ['b']);                        // retenue avant : règle précédente
  assert.deepEqual(plain(C.nightsBack([['b', 'n']], 'n', x => ({ ...T, r: 'nuit' })[x], was, undefined, rep({ n: 'r' }), gone([]))), ['r']); // sortie de la journée
  assert.deepEqual(back([['b', 'n'], ['a', 'm']], { n: 'a' }).length, 1);
  assert.deepEqual(plain(C.nightsBack([['b', 'n'], ['a', 'm']], 'n', x => ({ ...T, m: 'nuit' })[x], was, undefined, rep({ n: 'a' }), gone([]))), ['b']); // son jour a déjà une nuit
});

test('U43 escale remise : à sa place d\'origine', () => {
  const orig = ['s', 'g', 'n', 'k'], nav = x => x !== 'k', r = (seq, id, night, asNight) => plain(C.restoreSeq(seq, id, orig, nav, night, asNight));
  assert.deepEqual(r(['s', 'k'], 'g'), ['s', 'g', 'k']);
  assert.deepEqual(r(['g', 'k'], 's'), ['s', 'g', 'k']);
  assert.deepEqual(r(['s', 'g', 'k'], 'n', null, true), ['s', 'g', 'n', 'k']);
  assert.deepEqual(r(['s', 'k', 'u'], 'n', null, true), ['s', 'k', 'u', 'n']); // la nuit reste la dernière escale
  assert.deepEqual(r(['s', 'u'], 'g', 'u'), ['s', 'g', 'u']);      // jamais après la nuit
  assert.deepEqual(r(['x'], 'g'), null);
  assert.deepEqual(r(['s'], 'zz'), null);
});

test('U38 Escale supprimée : idée à retenir de nouveau, ancienne nuit rétablie', () => {
  assert.equal(C.ideaInProg({ prog: 'u1' }, { u1: { type: 'nuit' } }), true);
  assert.equal(C.ideaInProg({ prog: 'u1' }, {}), true);
  assert.equal(C.ideaInProg({ prog: 'u1' }, { u1: { _del: 1 } }), false);
  assert.equal(C.ideaInProg({ prog: null }, {}), false);
  const T = { a: 'bain', b: 'bain', n: 'nuit', p: 'port' }, was = x => x === 'b';
  const back = (seqs, id, t = T) => plain(C.nightsBack(seqs, id, x => t[x], was));
  assert.deepEqual(back([['a', 'b', 'p', 'n']], 'n'), ['b']);
  assert.deepEqual(back([['a', 'n']], 'n'), []);               // aucun bain n'était une nuit
  assert.deepEqual(back([['b', 'n']], 'p'), []);               // on ne supprime pas une nuit
  assert.deepEqual(back([['b', 'm', 'n']], 'n', { ...T, m: 'nuit' }), []); // il reste une nuit
  assert.deepEqual(back([['n', 'b']], 'n'), ['b']);            // ordre changé à la main
  assert.deepEqual(plain(C.nightsBack([['a']], 'n', x => T[x], was, ['a', 'b'])), ['b']); // retirée avant d'être supprimée
});

/* ---------- Brevet du mousse ---------- */
test('U48 badges : fiche d\'équipage filtrée (identifiants simples, sans doublon)', () => {
  const l = plain(C.cleanCrew([{ id: 'a', name: 'A', badges: ['quiz', 'quiz', '<img>', 4, null, 'noeuds'] }, { id: 'b', name: 'B', badges: 'quiz' }, { id: 'c', name: 'C' }, { id: '<x>' }]));
  assert.deepEqual(l.map(m => m.badges), [['quiz', 'noeuds'], [], undefined]);
});
test('U49 badges : ils suivent la personne, pas le téléphone', () => {
  const s = (...a) => plain(C.badgeState(...a));
  assert.deepEqual(s(['quiz'], null, null, undefined), { mine: ['quiz'], push: false, owner: null });
  assert.deepEqual(s(['quiz'], null, 'lea', []), { mine: ['quiz'], push: true, owner: 'lea' });
  assert.deepEqual(s(['quiz'], 'lea', 'paul', ['ordre']), { mine: ['ordre'], push: false, owner: 'lea' });
  assert.deepEqual(s([], 'lea', 'lea', ['vocab']), { mine: ['vocab'], push: false, owner: 'lea' });
  assert.deepEqual(s(['quiz'], 'lea', 'lea', ['quiz']), { mine: ['quiz'], push: false, owner: 'lea' });
});
test('U50 rubriques du Brevet : identifiants uniques, questions complètes, ni HTML ni tableaux imbriqués', () => {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'brevet.js'), 'utf8') + ';globalThis.RUB=BREV_RUBRIQUES', box);
  const R = plain(C.RUB), ids = ['quiz', 'ordre', 'epeler', ...R.map(r => r.id)];
  assert.equal(R.length, 6); assert.equal(new Set(ids).size, ids.length);
  for (const r of R) {
    assert.ok(r.nom && r.icone && r.intro && r.fiches.length >= 4 && r.quiz.length >= 4, r.id);
    for (const l of [r.fiches, r.quiz]) assert.equal(new Set(l.map(x => x.id)).size, l.length, r.id);
    for (const q of r.quiz) assert.ok(q.q && q.pourquoi && new Set([q.bon, q.faux1, q.faux2]).size === 3, q.id);
  }
  const fiches = R.flatMap(r => r.fiches.map(f => f.id)); assert.equal(new Set(fiches).size, fiches.length);
  assert.ok(!C.fsProblem({ R }) && !/<[a-z\/]/i.test(JSON.stringify(R)));
});
