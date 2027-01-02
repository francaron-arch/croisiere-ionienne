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
  rid: n => 'x'.repeat(n), URLSearchParams,
};
vm.createContext(box);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'donnees', 'voyage.js'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', 'core.js'), 'utf8') +
  ';Object.assign(globalThis,{resteDoc,resteActif,resteDepuis,joursVitrine,resteRefus,resteBloque,resteCoupeLongue,mentionSansMilles,badgesABord,badgesRares,NDS,noGagne,mvRonds,MV_RONDS,MV_NIVEAUX,MV_BATEAUX,mvPartie,mvDepart,mvTour,mvPousse,mvPts,mvMax,mvClasse,mvBest,mvTotal,mvNouveau,mvOuvert,mvFamilles,mvAPrendre,cleanMan,MV_CATA,MV_LIGNES,MV_REPRIS,MV_REG,mvPousser,mvLgPose,mvLgMolle,mvLgLien,mvLgDist,mvAppui,mvLoin,mvLigne,mvPareb,mvAncre,mvMouille,mvEtape,mvVoulues,mvAuQuai,mvMou,NOEUDS,noCourbe,noCroise,noQuestion,noTire,jeuxBoard,jeuxRecus,mtPos,mtPlus,mtIci,mtChoisit,mtTranches,mtPrevision,mtValide,mtGarde,mtJusqua,mtSansMer,mtPeriode,mtMoments,mtMot,mtDes,mtQuery,mtCarte,mtCarteValide,mtEtapesAVenir,mtMerPerdue,mtPasPrevu,mtGrille,accueilMode,mentionHorsLigne,choixVote,parseVitrine,feuilleDate,lienVide,suppSuivi,cnAGarder,cnRelu,glisse,doubleToucher,gmapsLien,morceauxLiens,setP,cleanNotes,accInvite,rubriques,libPrep,vuIds,nouveautes,contraste,texteSur,okId,okUrl,okImg,okDocs,cleanProg,cleanDays,cleanIdeas,unreadNews,hello,slug,latin,tripPath,eqActif,skRole,fsProblem,packDay,distNm,gpsInfo,cleanEnvies,quizPtsPassage,quizSec,quizTemps,quizSeries,quizBest,quizNouveau,quizAPrendre,cleanQuiz,sansTrace,quizVotes,quizHard,lundiDe,usageDu,usageSur,mergeDeep,envyWho,nightRisk,metOk,progDecide,radioPos,metAge,cleanCarnet,cnPatch,restoreSeq,outWho,seaGrid,seaRoute,crossesLand,dayAlerts,bestInsert,ideaInProg,deplaceId,nightsBack,cleanCrew,voixPresentes,porteurPresent,badgeState,splitIdeas,dayReset,sortByDist,boiteAutour,adresseDe,gmapsLieu,gmapsRepare,placeEtiquettes,articleDuLieu,surPlaceTexte,creditPhoto,motRemplaceNom,typeSpot,osmNote,genreTerm,quizPlace,badgeEtat,cleanBring,cleanPolls,cleanDocs,cleanNews,cleanConf,visCredit,photoVisiteur,seaOk,metFresh,sleepDay,otherLink,visKey,apercuDe,genresIdee,genreEnregistre,genreCoche,genreGarde,familleIdee,lieuDansSaisie,lignesFeuille,pasRelie,periode,cnJour,cnBrouillon,cnReserve,wxMer,wxNiveau,wxVent,setP,cnPos,cnDansZone,cnPres,cleanIci,cleanBord,cnDuree,superBadges,grouperJournal,nouveauteAMontrer,jourLocal,carteXY,carteLL,carteMille,zoneRect,horsZone,carteCle,carteAPrendre,carteAJour,carteMarqueOk,poids,retFile,retAvec,retSans,retAProposer,retRejeu,retRemplace,cadreLibre,journalRecent,tagVoyage,masqueJournal,sansRando,vueLien,prochesCourant,nuitPassee,vueZoom})', box);
const C = box;
/* un moment dit à l'heure grecque d'été (+03:00) : les essais de date ne dépendent pas du réglage de la machine (#344) */
const surPlace = (a, m, j, h = 0, mi = 0) => new Date(Date.UTC(a, m, j, h - 3, mi));
const plain = o => JSON.parse(JSON.stringify(o)); // objets du bac à sable → objets normaux pour deepEqual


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
/* les règles d'usage sont passées dans usage-regles.js (#238) : les essais les lisent sous le même nom */
const BK = { ...require('../backup/lib.js'), ...require('../usage-regles.js') };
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
test('U91 copies : datées par leur publication, et illisibles sans rien citer', () => {
  const r = (n, p) => ({ tagName: n, createdAt: '2026-12-23T14:37:48Z', publishedAt: p }); // cas réel : même createdAt pour toutes
  const l = BK.copies([r('sauvegarde-a', '2027-01-04T03:00:00Z'), r('sauvegarde-b', '2027-02-08T03:00:00Z'), r('autre', '2027-02-09T03:00:00Z')]);
  assert.deepEqual(plain(l.map(x => x.name)), ['sauvegarde-a', 'sauvegarde-b']);
  assert.equal(BK.gapDays(l, Date.parse('2027-02-15T03:00:00Z')), 7);
  const abime = require('node:zlib').gzipSync('{"trips":{"cle-secrete":');
  assert.throws(() => BK.ouvrir(abime), e => /illisible/.test(e.message) && !/cle-secrete/.test(e.message));
  const fs = require('node:fs'), d = require('node:path').join(__dirname, '../backup/');
  for (const f of ['rotate.mjs', 'workflows/restaurer.yml', 'workflows/repetition.yml']) assert.ok(!/createdAt/.test(fs.readFileSync(d + f, 'utf8')), f);
});
test('U92 rotation des copies : la restauration ne purge pas, les brouillons et copies d\'avant ne comptent pas', () => {
  const fs = require('node:fs'), path = require('node:path'), { spawnSync } = require('node:child_process'), J = 864e5;
  const d = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'ion27rot-'));
  // faux gh : rend la liste, note les autres commandes
  fs.writeFileSync(path.join(d, 'gh'), '#!/bin/sh\nif [ "$2" = list ]; then cat "' + d + '/liste"; else echo "$2 $3" >> "' + d + '/fait"; fi\n', { mode: 0o755 });
  const lance = (jours, ...suffixe) => {
    fs.writeFileSync(path.join(d, 'liste'), JSON.stringify(jours.map(([n, j]) => ({ tagName: 'sauvegarde-' + n, createdAt: '2026-01-01T00:00:00Z', publishedAt: j === null ? null : new Date(Date.now() - j * J).toISOString() }))));
    fs.writeFileSync(path.join(d, 'fait'), '');
    const r = spawnSync('node', [path.join(__dirname, '../backup/rotate.mjs'), 'c', 'r', ...suffixe], { env: { ...process.env, PATH: d + ':' + process.env.PATH }, encoding: 'utf8' });
    return [r.status, fs.readFileSync(path.join(d, 'fait'), 'utf8').split('\n').filter(l => l.startsWith('delete')).map(l => l.slice(18))];
  };
  const semaines = [['a', 7], ['b', 14], ['c', 21], ['d', 28], ['e', 35]];
  assert.deepEqual(lance(semaines), [0, ['e']]);
  assert.deepEqual(lance(semaines, 'avant-restauration'), [0, []]); // « e » peut être celle qu'on restaure
  assert.deepEqual(lance([['a', 20]], 'avant-restauration'), [0, []]); // pas d'alerte, qui arrêterait la restauration
  assert.deepEqual(lance([['a', 20], ['brouillon', null], ['x-avant-restauration', 1]]), [1, []]); // le trou reste vu
  assert.deepEqual(lance([['a', 7], ['x-avant-restauration', 40], ['b', 50], ['c', 60], ['d', 70]]), [0, ['x-avant-restauration', 'd']]);
  fs.rmSync(d, { recursive: true });
});
test('U90 répétition de restauration : écarts comptés par collection', () => {
  const v = { k1: { crew: { p: { name: 'A', b: { x: 1, y: [2] } } }, exp: { e1: { amt: 1 }, e2: { amt: 2 } } } };
  assert.deepEqual(plain(BK.ecarts(v, { k1: { crew: { p: { b: { y: [2], x: 1 }, name: 'A' } }, exp: { e2: { amt: 2 }, e1: { amt: 1 } } } })), {}); // ordre des champs indifférent
  assert.deepEqual(plain(BK.ecarts(v, { k1: { crew: { p: { name: 'B', b: { x: 1, y: [2] } } }, exp: { e1: { amt: 1 }, e3: {} } } })), { crew: 1, exp: 2 }); // changé ; absent et en trop
  assert.deepEqual(plain(BK.ecarts(v, {})), { crew: 1, exp: 2 }); // voyage entier absent
});
test('U408 voyages passés : plan de restauration sans accès ni photo retirée, journal en nombres (#408)', () => {
  const copie = { _fiche: { v: { t: 'A', uid: 'u1' } }, jours: { j1: {}, j2: {} }, photos: { p1: { x: 1 }, p2: {} }, ajouts: { a1: {} }, retraits: { p2: {} }, grandes: { p1: {}, p2: {} }, auteurs: { 'x@y': {} }, inconnu: { z: {} } };
  const p = plain(BK.planVoyage({}, copie)); // base perdue
  assert.deepEqual(Object.keys(p.dossiers), ['jours', 'photos', 'grandes', 'ajouts', 'retraits', '_fiche']); // ni accès, ni dossier inconnu ; la fiche en dernier
  assert.deepEqual([p.connu, p.fermes, p.dossiers.photos.write, p.retenus, p.dossiers.grandes.write], [false, 2, ['p1'], 2, ['p1']]); // p2, retirée dans la copie, ne revient pas
  const q = plain(BK.planVoyage({ _fiche: { v: { t: 'B', uid: 'u2' } }, jours: { j9: {} }, photos: { p8: {}, p9: {} }, ajouts: { a1: {}, a2: {} }, retraits: { p1: {}, p8: {} } }, copie));
  assert.deepEqual([q.dossiers.jours.del, q.dossiers.photos.write, q.dossiers.photos.del, q.retenus], [['j9'], [], ['p9'], 4]);
  assert.deepEqual([q.dossiers.ajouts.write, q.dossiers.ajouts.del, q.dossiers.retraits.write], [[], [], []]);
  assert.deepEqual(q.dossiers._fiche.docs.v, { t: 'A', uid: 'u2' }); // le propriétaire du jour reste
  assert.deepEqual(plain(BK.planVoyage({ photos: { p: {} } }, { _fiche: { v: {} } }).dossiers.photos ?? null), null); // dossier absent de la copie : pas touché
  // une photo cachée ou refermée depuis la copie le reste ; la base du jour l'emporte
  const ph = plain(BK.planVoyage({ _fiche: { v: { proprio: 'moi' } }, photos: { a: { ouverte: true, cachee: true, cacheePar: 'z' }, b: { ouverte: false, cachee: false } } },
    { _fiche: { v: { proprio: 'x' } }, photos: { a: { ouverte: true, cachee: false, t: 1 }, b: { ouverte: true, cachee: false, t: 2 } } }).dossiers);
  assert.deepEqual([ph.photos.docs, ph._fiche.docs.v.proprio], [{ a: { ouverte: true, cachee: true, cacheePar: 'z', t: 1 }, b: { ouverte: false, cachee: false, t: 2 } }, 'moi']);
  // un voyage retiré par le skipper le reste ; un voyage abîmé reprend l'état de la copie
  const etat = e => BK.planVoyage({ _fiche: { v: { etat: e, p: 'moi' } } }, { _fiche: { v: { etat: 'complet', p: 'x' } } }).dossiers._fiche.docs.v; assert.deepEqual([plain(etat('retiré')), plain(etat('import'))], [{ etat: 'retiré', p: 'moi' }, { etat: 'complet', p: 'moi' }]);
  const l = BK.ligneVoyage('id-secret', copie); assert.match(l, /^ {2}voyage passé [0-9a-f]{8} : 2 jours, 0 lieux, 2 photos, 1 ajouts$/); assert.ok(!l.includes('secret'));
});
test('U4081 rotation : le fichier des voyages part avec la copie, et une panne se voit sans perdre la copie (#408)', () => {
  const fs = require('node:fs'), path = require('node:path'), { spawnSync } = require('node:child_process');
  const d = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'ion27rv-')), c = path.join(d, 'copie.json.gz');
  fs.writeFileSync(path.join(d, 'gh'), '#!/bin/sh\nif [ "$2" = list ]; then echo "[]"; else echo "$@" >> "' + d + '/fait"; fi\n', { mode: 0o755 });
  const lance = (...s) => { fs.writeFileSync(path.join(d, 'fait'), ''); const r = spawnSync('node', [path.join(__dirname, '../backup/rotate.mjs'), c, 'r', ...s], { env: { ...process.env, PATH: d + ':' + process.env.PATH }, encoding: 'utf8' }); return [r.status, fs.readFileSync(path.join(d, 'fait'), 'utf8')]; };
  let [st, f] = lance(); assert.equal(st, 0); assert.ok(f.includes('copie.json.gz') && !f.includes('voyages'));
  fs.writeFileSync(path.join(d, 'copie.voyages.json.gz'), ''); [st, f] = lance(); assert.equal(st, 0); assert.match(f, /release create.*\n.*release upload sauvegarde-\S+ \S+\/copie\.voyages\.json\.gz#/s);
  fs.writeFileSync(path.join(d, 'gh'), fs.readFileSync(path.join(d, 'gh'), 'utf8') + '[ "$2" != upload ]\n'); [st, f] = lance(); assert.equal(st, 1, 'envoi raté non signalé'); assert.match(f, /release create/);
  fs.rmSync(path.join(d, 'copie.voyages.json.gz')); fs.writeFileSync(path.join(d, 'copie.voyages.json.gz.alerte'), '1');
  for (const s of [[], ['avant-restauration']]) { [st, f] = lance(...s); assert.equal(st, 1); assert.match(f, /release create/); }
  fs.rmSync(d, { recursive: true });
});
test('U4082 restaurer.yml : un ancien voyage ne ramène jamais la croisière en arrière par oubli (#408)', () => {
  const { spawnSync } = require('node:child_process'), y = require('node:fs').readFileSync(require('node:path').join(__dirname, '../backup/workflows/restaurer.yml'), 'utf8');
  const bloc = y.match(/name: Demande cohérente[\s\S]*?run: \|\n([\s\S]*?)\n {6}- /)[1];
  const lance = (PARTIES, VOYAGES, BASE_VIDE = 'false', VOYAGE = 'tous') => spawnSync('bash', ['-e', '-c', bloc], { env: { ...process.env, PARTIES, VOYAGES, BASE_VIDE, VOYAGE } }).status;
  assert.deepEqual([lance('tout', 'aucun'), lance('ideas', 'aucun'), lance('aucune', '0a1b2c3d'), lance('aucune', 'tous'), lance('tout', 'tous', 'true')], [0, 0, 0, 0, 0]);
  assert.deepEqual([lance('tout', '0a1b2c3d'), lance('tout', 'tous'), lance('aucune', 'aucun'), lance('aucune', 'x; ls')], [1, 1, 1, 1]);
  assert.deepEqual([lance('tout', 'aucun', 'false', '0a1b2c3d'), lance('tout', 'aucun', 'false', ''), lance('tout', 'aucun', 'false', 'x; ls')], [0, 1, 1]); // #441 : un seul voyage à venir
  /* code en production trop ancien pour connaître le repère : arrêt, sinon il remettrait tous les voyages */
  const d = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'sait-')), sait = y.match(/if: inputs\.voyage != 'tous'[\s\S]*?run: \|\n([\s\S]*?)\n {6}- /)[1], code = t => { fs.mkdirSync(path.join(d, 'app/_source/backup'), { recursive: true }); fs.writeFileSync(path.join(d, 'app/_source/backup/lib.js'), t); return spawnSync('bash', ['-e', '-c', sait], { cwd: d }).status; };
  assert.deepEqual([code('ancien code'), code(fs.readFileSync(path.join(__dirname, '../backup/lib.js'), 'utf8'))], [1, 0]); assert.ok(y.indexOf('unVoyage') < y.indexOf('restore-voyages.mjs /tmp'));
  assert.ok(y.indexOf('restore-voyages.mjs') < y.indexOf('/restore.mjs'), 'la croisière serait remise avant de vérifier le repère');
});
test('U21 rôle skipper : propriétaire Google, ancien code, hors ligne', () => {
  assert.equal(C.skRole({ owner: 'u1', uid: 'u1' }), 'owner');
  assert.equal(C.skRole({ owner: 'u1', uid: 'u2', device: true }), 'no'); // le code ne vaut plus rien
  assert.equal(C.skRole({ owner: null, uid: 'u2', device: true }), 'code'); // avant la bascule
  assert.equal(C.skRole({ owner: null, uid: 'u2', device: false }), 'no');
  assert.equal(C.skRole({ owner: undefined, wasSk: true }), 'keep'); // en mer, sans réseau
  assert.equal(C.skRole({ owner: undefined, wasSk: false }), 'no');
});
test('U24 sauvegarde de tous les voyages : totaux par collection, aucune clé dans le résumé', () => {
  const s = BK.summaryAll({ cleSecrete1: { exp: { a: {} } }, cleSecrete2: { exp: { b: {} }, crew: { p: {} } } });
  assert.equal(s.trips, 2); assert.equal(s.total, 3); assert.equal(s.counts.exp, 2);
  assert.ok(!JSON.stringify(s).includes('cleSecrete'));
});
test('U23 journal : une ligne par voyage (équipiers, éléments, dernier ajout), sans clé ni contenu', () => {
  const L = plain(BK.tripLines({ cleA: { bring: { b: { t: 'secret', at: 0 } } }, cleB: { crew: { p: { name: 'Paul', at: Date.UTC(2026, 11, 23) } } } }));
  assert.equal(L[0], '  voyage 1 (repère ' + BK.repere('cleB') + ') : 1 équipiers, 1 éléments, dernier ajout 2026-12-23');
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
  assert.deepEqual(plain(C.nightRisk(h, '2027-08-25', [150, 210])), { covered: true, worst: { kn: 14, gust: 18, hour: 3 }, complete: false });
  assert.equal(C.nightRisk(h, '2027-08-25', [330, 30]).worst, null);
  assert.equal(C.nightRisk(h, '2027-08-20', [150, 210]).covered, false);
});
test('U95 position radio : degrés et minutes, hémisphères, arrondi qui passe au degré suivant', () => {
  assert.equal(C.radioPos(38.705, 20.7357), "38° 42,3' Nord, 020° 44,1' Est");
  assert.equal(C.radioPos(-33.999999, -7.5), "34° 00,0' Sud, 007° 30,0' Ouest");
});
test('U96 âge d’une prévision : ancienne à partir de 24 h, jour et heure de réception affichés', () => {
  const t = new Date(2027, 7, 24, 7, 40).getTime();
  assert.equal(C.metAge(t, t + 864e5 - 1).old, false); assert.equal(C.metAge(t, t + 864e5).old, true);
  assert.equal(C.metAge(t, t).text, 'reçue mardi à 7 h 40');
});
test('U97 abri de la nuit : prévision complète seulement avec presque toutes les heures de 18 h à 8 h', () => {
  const time = []; for (let i = 0; i < 15; i++) time.push(new Date(Date.UTC(2027, 7, 25, 18 + i)).toISOString().slice(0, 16));
  const h = n => ({ time: time.slice(0, n), wind_speed_10m: time.map(() => 5), wind_direction_10m: time.map(() => 180), wind_gusts_10m: time.map(() => 8) });
  assert.equal(C.nightRisk(h(15), '2027-08-25', [150, 210]).complete, true);
  assert.equal(C.nightRisk(h(14), '2027-08-25', [150, 210]).complete, false);
});
test('U98 liste reçue : modification permise après le serveur seulement, réponse vide de la copie ignorée', () => {
  assert.deepEqual(plain(C.progDecide(3, true, 0, 0)), { sure: false, take: true });
  assert.deepEqual(plain(C.progDecide(0, true, 0, 5)), { sure: false, take: false });
  assert.deepEqual(plain(C.progDecide(0, false, 0, 5)), { sure: true, take: true });
  assert.deepEqual(plain(C.progDecide(0, true, 1, 5)), { sure: true, take: true });
});
test('U99 météo reçue sans vent : refusée ; nuit commencée jugée sur les heures qui restent', () => {
  const h = { time: ['2027-08-26T01:00'], wind_speed_10m: [null] };
  for (const a of [null, {}, { hourly: { time: [] } }, { hourly: h }]) assert.equal(C.metOk(a), false);
  const time = []; for (let i = 0; i < 8; i++) time.push('2027-08-26T0' + (i + 1) + ':00');
  const n = { time, wind_speed_10m: time.map(() => 5), wind_direction_10m: time.map(() => 180), wind_gusts_10m: time.map(() => 8) };
  assert.equal(C.nightRisk(n, '2027-08-25', [150, 210], '2027-08-26T01').complete, true);
  assert.equal(C.nightRisk(n, '2027-08-25', [150, 210]).complete, false);
  assert.equal(C.nightRisk(n, '2027-08-25', [150, 210], '2027-08-26T10').passed, true);
  assert.equal(C.metOk({ hourly: { time: ['x'], wind_speed_10m: [4] } }), false);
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
  assert.equal(j.stop, ''); assert.equal(j.day, 's28'); assert.deepEqual(j.nons, {}); /* simple idée : le samedi compte (#316) */
  const d = x => plain(C.cleanIdeas([{ id: 'c', t: 'x', ...x }]))[0].day;
  assert.equal(d({ stop: 'nuit', day: 's28' }), ''); assert.equal(d({ stop: 'port', day: 'sam' }), ''); assert.equal(d({ day: 'sam' }), 'sam');
  assert.equal(d({ day: '<b>' }), ''); assert.equal(plain(C.cleanIdeas([{ id: 'c', t: 'x', from: 'zz' }]))[0].from, undefined); assert.equal(d({ day: 'lundi' }), ''); assert.equal(d({}), '');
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
  const img = 'data:image/jpeg;base64,AAAA', d = plain(C.demoData(1e12, [img], ['q1', 'q2']));
  /* la météo d'essai (#35) a un identifiant imposé par son jour : elle est marquée « demo » à la place */
  for (const c in d) for (const [id, v] of Object.entries(d[c])) assert.ok((id.startsWith('demo-') || (c === 'carnet' && id.startsWith('meteo-') && v.demo === true) || (c === 'carnet' && (id.startsWith('pos-demo-') || (id.startsWith('bord-') && v.demo === true)))) && C.okId(id), c + '/' + id);
  const list = c => Object.entries(d[c]).map(([id, v]) => ({ id, ...v }));
  const ideas = C.cleanIdeas(list('ideas'));
  assert.equal(ideas.filter(i => i.stop && i.day && i.img === img).length, 3);
  const meteo = list('carnet').filter(x => x.wx);
  assert.equal(C.cleanCarnet(list('carnet')).length, list('carnet').length - meteo.length - 2);
  assert.equal(C.cleanIci(list('carnet')).length, 1); assert.equal(C.cleanBord(list('carnet')).lun.demo, true); assert.equal(C.cleanBord(list('carnet')).lun.ev.length, 2);
  assert.equal(Object.keys(C.cleanWx(meteo)).length, meteo.length); assert.ok(meteo.length >= 3);
  assert.equal(C.cleanCarnet(list('carnetp')).length, list('carnetp').length);
  assert.equal(C.cleanEnvies(list('envies')).length, 8);
  assert.deepEqual(plain(C.cleanQuiz(list('quiz'), ['q1', 'q2'])), list('quiz')); assert.equal(list('quiz').length, 6);
  for (const c in d) for (const v of Object.values(d[c])) assert.equal(C.fsProblem(v) || '', '', c);
});


test('U44 nuit remplacée : champ reçu filtré', () => {
  assert.equal(C.cleanProg({ u1: { rep: 'a/b' } }).u1.rep, undefined);
  assert.equal(C.cleanProg({ u1: { rep: 'abelike' } }).u1.rep, 'abelike');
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

test('U51 idée écartée : « del » filtré, liste à part, la plus récente en tête', () => {
  const L = C.cleanIdeas([{ id: 'a', t: 'A' }, { id: 'b', t: 'B', del: 5 }, { id: 'c', t: 'C', del: 9 }, { id: 'd', t: 'D', del: '<b>' }, { id: 'e', t: 'E', del: null }]);
  const s = plain(C.splitIdeas(L));
  assert.deepEqual(s.on.map(i => i.id), ['a', 'd', 'e']);
  assert.deepEqual(s.out.map(i => i.id), ['c', 'b']);
});

test('U52 retour à l’origine d’une journée : propositions à retenir et nuit à rétablir', () => {
  const type = { a: 'bain', b: 'bain', n: 'bain', x: 'nuit', y: 'bain' }, orig = { a: 'bain', b: 'bain', n: 'nuit' };
  const reset = (o, cur, others, types) => plain(C.dayReset(o, cur, others, i => i === 'x' || i === 'y', i => (types || type)[i], i => orig[i]));
  assert.deepEqual(reset(['a', 'n'], ['a', 'n', 'y', 'x'], []), { drop: ['y', 'x'], nights: ['n'] });
  assert.deepEqual(reset(['a', 'n'], ['a', 'x'], [['x']]).drop, [], 'déplacée dans une autre journée : gardée');
  assert.deepEqual(reset(['a', 'n'], ['a', 'n'], [], { a: 'bain', n: 'nuit' }).nights, []);
  assert.deepEqual(reset(['a', 'b'], ['a'], []).nights, [], 'aucune nuit à l’origine');
});

test('U53 lieux autour d’un point : du plus près au plus loin, sans doublon ni lieu lointain', () => {
  const L = [{ t: 'Loin', la: 38.6, lo: 20.7 }, { t: 'Près', la: 38.45, lo: 20.70 }, { t: 'Moyen', la: 38.47, lo: 20.70 }, { t: 'près', la: 38.49, lo: 20.70 }];
  const r = plain(C.sortByDist(L, [38.45, 20.70], 5));
  assert.deepEqual(r.map(x => x.t), ['Près', 'Moyen']);
  assert.ok(r[0].nm < 0.01 && r[1].nm > 1);
});

/* ---------- sprint 2 ---------- */
test('U54 lien collé : clé avec tiret gardée entière, code skipper à part', () => {
  assert.deepEqual(plain(C.parseInvite('voici https://x/recette/#k=essai-abc&s=code12')), { k: 'essai-abc', s: 'code12' });
  assert.deepEqual(plain(C.parseInvite('https://x/#k=abc.')), { k: 'abc', s: '' });
  assert.equal(C.parseInvite('rien'), null);
});
/* séries et passages d'essai du classement : « x » a 40 questions, pour des totaux quelconques */
const QS = { x: Array.from({ length: 40 }, (_, i) => 'x_' + i), y: ['y_1', 'y_2', 'y_3', 'y_4', 'y_5'] };
const passe = (id, ...m) => ({ id, a: {}, c: {}, m: Object.fromEntries(m.map(k => [k, 1])) });
/* remplace le compteur de badges (retiré en 1.28) : même identifiant, même place dans l'appli */
test('U55 classement du quiz : meilleurs passages additionnés, à points égaux le plus court devant, zéro point et hors équipage ignorés', () => {
  const D = [passe('a', 'x:12:0:50', 'y:5:1:40'), passe('b', 'x:12:0:50', 'x:12:2:10', 'y:5:1:30'), passe('c', 'x:12:0:40', 'y:5:1:50'), passe('d', 'y:5:0:9', 'x:12:0:1:h'), passe('e', 'y:2:4:5'), passe('parti', 'x:40:0:1')];
  const L = plain(C.jeuxBoard(D, [], ['a', 'b', 'c', 'd', 'e'], QS));
  assert.deepEqual(L.map(x => [x.id, x.pts, x.t, x.rank]), [['b', 168, 80, 1], ['a', 168, 90, 2], ['c', 168, 90, 2], ['d', 50, 9, 4], ['e', 12, 5, 5]]);
  assert.deepEqual(plain(C.jeuxBoard([], [], ['a'], QS)), []);
});
/* #181, #410 : l'état écrit d'un badge dans la liste */
test('U5859 « Mes badges », à bord : qui a chaque badge, et les moins répandus', () => {
  const par = plain(C.badgesABord(['a', 'b', 'c'], [{ id: 'u', badges: ['a', 'b', 'x'] }, { id: 'v', badges: ['a'] }, { id: 'w' }]));
  assert.deepEqual(par, { a: ['u', 'v'], b: ['u'], c: [] });
  assert.deepEqual(plain(C.badgesRares(['a', 'b', 'c'], par)), ['c']);
  assert.deepEqual(plain(C.badgesRares(['a', 'b'], par)), ['b']);
  assert.deepEqual(plain(C.badgesABord(['a'], undefined)), { a: [] });
});

test('U181 badge : gagné ou à gagner, avec ce qu\'on sait du meilleur passage', () => {
  const e = (...a) => plain(C.badgeEtat(...a));
  assert.deepEqual(e(true, true, 0, false, 5, 5), ['gagné', 'sans faute']);
  assert.deepEqual(e(true, false, 1, true, 5, 5), ['gagné', '1 erreur']);
  assert.deepEqual(e(false, false, 3, true, 5, 5), ['à gagner', '3 erreurs']);
  assert.deepEqual(e(true, false, null, false, 5, 5), ['gagné']);
  assert.deepEqual(e(true, false, null, true, 2, 5), ['gagné', 'à jouer']);
  assert.deepEqual(e(false, false, null, true, 2, 5), ['à gagner', '2 sur 5']);
  assert.deepEqual(e(false, false, 0, false, 5, 5), ['à gagner', 'à rejouer']);
  assert.deepEqual(e(false, false, null, false, 0, 0), ['à gagner']);
});
/* #178 : ce qu'on lit sous le podium */
test('U135 ma place : joueurs, écart au podium à portée seulement, tout pris, seul, après le départ', () => {
  const L = plain(C.jeuxBoard([['a', 'x:30:0:60'], ['b', 'x:15:0:60'], ['c', 'x:13:0:60'], ['d', 'x:11:0:60'], ['e', 'x:11:0:60']].map(([id, k]) => passe(id, k)), [], ['a', 'b', 'c', 'd', 'e'], QS));
  const t = (me, rest, b, on = true) => plain(C.quizPlace(L, me, rest, b, on));
  assert.deepEqual(t('d', 620, 6), ['Ta place : 4e sur 5 joueurs, 110 points en 1 min 00', 'Le podium est à 20 points de toi.', 'Il te reste 620 points à prendre.']);
  assert.equal(t('e', 620, 6)[0], 'Ta place : 4e sur 5 joueurs, 110 points en 1 min 00');
  assert.deepEqual(t('c', 8, 6), ['Ta place : 3e sur 5 joueurs, 130 points en 1 min 00', 'Il te reste 8 points à prendre.']);
  assert.deepEqual(t('d', 0, 6), ['Ta place : 4e sur 5 joueurs, 110 points en 1 min 00', 'Tu as tous les points.', 'Il te reste 6 badges à gagner.']);
  assert.deepEqual(t('d', 0, 0), ['Ta place : 4e sur 5 joueurs, 110 points en 1 min 00']);
  assert.deepEqual(t('d', 620, 6, false), ['Ta place finale : 4e sur 5 joueurs, 110 points en 1 min 00']);
  assert.deepEqual(t('d', null, 6), ['Ta place : 4e sur 5 joueurs, 110 points en 1 min 00']);
  /* pas classé : seulement ce qu'il reste */
  assert.deepEqual(t('z', 620, 6), ['Il te reste 620 points à prendre.']);
});
test('U285 sous le podium : écart hors de portée tu, égalité de points avec le 3e dite, « Seul au classement » si d’autres ont joué sans marquer (#285, #410)', () => {
  const L = plain(C.jeuxBoard([['a', 'x:13:0:10'], ['b', 'x:12:0:10'], ['c', 'x:11:0:10'], ['d', 'x:11:0:20']].map(([id, k]) => passe(id, k)), [], ['a', 'b', 'c', 'd'], QS));
  assert.equal(plain(C.quizPlace(L, 'd', 40, 0, true))[1], 'À égalité avec le podium : il faut aller plus vite.');
  L[3].pts = 40;
  assert.deepEqual(plain(C.quizPlace(L, 'd', 30, 0, true)).slice(1), ['Il te reste 30 points à prendre.'], '70 points d\'écart, 30 à prendre');
  const seul = plain(C.jeuxBoard([passe('a', 'x:13:0:5')], [], ['a'], QS));
  assert.equal(plain(C.quizPlace(seul, 'a', 0, 0, true, 3))[0], 'Seul au classement : 130 points en 5 s');
  assert.equal(plain(C.quizPlace(seul, 'a', 0, 0, true, 1))[0], 'Premier à jouer : 130 points en 5 s');
});
test('U56 correction en attente : terminée, ou perdue si publiée sans elle', () => {
  const j = { a: { text: 'n', k: ['text'] }, b: { text: 'n', k: ['text'] }, c: { text: 'n', k: ['text'] }, d: { text: 'n', k: ['text'] } };
  assert.deepEqual(plain(C.cnPending(j, [{ id: 'a', text: 'vieux' }], [{ id: 'b', text: 'n' }, { id: 'c', text: 'vieux' }])), { done: ['a', 'b'], lost: ['c', 'd'] });
});
test('U3670 correction du skipper : fiche du carnet retirée = perdue, toujours là = arrivée (#367)', () => {
  const j = { a: { text: 'n', k: ['text'], c: 'carnet' }, b: { text: 'n', k: ['text'], c: 'carnet' }, c: { text: 'n', k: ['text'], c: 'carnetp' }, d: { text: '', k: ['day'], c: 'carnet' } };
  assert.deepEqual(plain(C.cnPending(j, [], [{ id: 'a', text: 'recorrigée ailleurs' }])), { done: ['a', 'd'], lost: ['b', 'c'] });
});
test('U57 Alphabet radio : au moins deux leurres par lettre, même initiale, hors de l\'alphabet', () => {
  const box = {}; vm.createContext(box);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'securite.js'), 'utf8') + ';globalThis.L=SEC_LEURRES;globalThis.A=SEC_ALPHABET', box);
  for (const w of box.A.split(' ')) { const l = plain(box.L)[w[0]]; assert.ok(l && l.length >= 2 && l.every(x => x[0] === w[0] && !box.A.split(' ').includes(x)), w); }
});

test('U58 descriptif d’un lieu OpenStreetMap : champs libres connus seulement, rien d’inventé', () => {
  assert.equal(C.osmNote({ cuisine: 'greek;seafood;inconnue', opening_hours: '12:00-23:00' }), 'cuisine grecque, fruits de mer · horaires : 12:00-23:00');
  assert.equal(C.osmNote({ description: 'En', 'description:fr': 'Au bord de l’eau' }), 'Au bord de l’eau');
  assert.equal(C.osmNote(undefined), '');
  assert.equal(C.osmNote({ description: 'x'.repeat(500) }).length, 200);
});

test('U59 genre tapé à la main : mot français connu traduit, sinon gardé tel quel', () => {
  assert.equal(C.genreTerm(' Boulangerie '), 'bakery');
  assert.equal(C.genreTerm('Plongée'), 'dive centre');
  assert.equal(C.genreTerm('glaces'), 'ice cream');
  assert.equal(C.genreTerm('Souvlaki'), 'Souvlaki');
  assert.equal(C.genreTerm('constructor'), 'constructor');
  assert.equal(C.genreTerm(undefined), '');
});

/* ---------- grand quiz (v1.28) ---------- */
test('U60 quiz : 10 par question, −2 par mauvaise réponse, temps borné et écrit en clair', () => {
  assert.deepEqual([C.quizPtsPassage(5, 0), C.quizPtsPassage(5, 1), C.quizPtsPassage(5, 10)], [50, 48, 30]);
  assert.deepEqual([0, 400, 41400, -5000, NaN, 9e9].map(C.quizSec), [1, 1, 41, 1, 1, 36000]);
  assert.deepEqual([41, 60, 245].map(C.quizTemps), ['41 s', '1 min 00', '4 min 05']);
});
test('U61 quiz reçu : questions, séries et nombres permis seulement', () => {
  const l = plain(C.cleanQuiz([{ id: 'lea', a: { x_1: 150, y_1: 1, z_1: 2, w_1: 100, inconnue: 120 }, c: { x_1: 100, y_1: 3 }, m: { 'x:5:1:41': 1, 'x:6:12:36000:h': 7, 'x:5:11:41': 1, 'x:0:0:1': 1, 'x:21:0:1': 1, 'x:5:0:0': 1, 'x:5:0:36001': 1, 'inconnue:5:0:1': 1, 'constructor:5:0:1': 1, 'x:5:0:1:z': 1 }, pirate: 1 },
    { id: 'paul', a: { x_1: 151, y_1: 0, z_1: 99.5, w_1: '<b>' }, m: 'x' }, { id: 'c', a: [120] }, { id: 'd' }, { id: '<x>', a: { x_1: 120 } }], ['x_1', 'y_1', 'z_1', 'w_1']));
  const vide = id => ({ id, a: {}, c: {}, m: {} });
  assert.deepEqual(l, [{ id: 'lea', a: { x_1: 150, y_1: 1, z_1: 2, w_1: 100 }, c: { x_1: 100 }, m: { 'x:5:1:41': 1, 'x:6:12:36000:h': 1 } }, vide('paul'), vide('c'), vide('d')]);
  assert.equal(C.cleanQuiz([{ id: 'a', a: JSON.parse('{"__proto__":150,"x_1":120}') }], ['x_1'])[0].a.x_1, 120);
});
test('U62 quiz : votes par premier choix, questions maudites dès trois joueurs et seulement celles déjà jouées', () => {
  const D = [{ id: 'a', a: { x: 120, y: 1, z: 1 } }, { id: 'b', a: {}, c: { x: 2, y: 2 } }, { id: 'c', a: { z: 130 }, c: { x: 100 } }, { id: 'parti', a: { x: 1 } }], ids = ['a', 'b', 'c'];
  assert.deepEqual(plain(C.quizVotes(D, ids, 'x')), [2, 0, 1]);
  assert.deepEqual(plain(C.quizHard(D, ids, 'a', 5)), ['y', 'z', 'x']);
  assert.deepEqual(plain(C.quizHard(D, ids, 'c', 5)), ['z', 'x'], 'y pas encore jouée par c');
  assert.deepEqual(plain(C.quizHard(D, ids, 'a', 1)), ['y']);
  assert.deepEqual(plain(C.quizHard(D, ['a', 'b'], 'a', 5)), []); assert.deepEqual(plain(C.quizHard(D, ids, 'zoe', 5)), []);
  /* le premier choix depuis la 2.27 prime sur ce qu'une appli pas à jour récrit ensuite */
  assert.deepEqual(plain(C.quizVotes([{ id: 'a', a: { x: 150 }, c: { x: 2 } }], ['a'], 'x')), [0, 0, 1]);
});
test('U410 meilleur passage : points puis temps, étoile gardée, anciens résultats, rien d\'écrit pour moins bien (#410)', () => {
  const qk = QS.y, best = (d, tous) => { const b = plain(C.quizBest(d, 'y', qk, tous)); return [b.pts, b.t, b.e, b.etoile]; };
  assert.deepEqual(best(passe('a', 'y:5:0:60', 'y:5:3:5')), [50, 60, 0, true]);
  assert.deepEqual(best(passe('a', 'y:5:1:60', 'y:5:1:40')), [48, 40, 1, false], 'à points égaux, le plus rapide');
  assert.deepEqual(best(passe('a', 'y:5:1:60', 'y:5:0:40:h')), [48, 60, 1, false], 'après le départ : hors classement');
  assert.deepEqual(best(passe('a', 'y:5:1:60', 'y:5:0:40:h'), true), [50, 40, 0, true]);
  /* avant la 2.27 : 10 par bonne réponse sans malus ; 30 s pour une mauvaise, le bonus donne le temps des bonnes */
  const vieux = { id: 'a', a: { y_1: 150, y_2: 125, y_3: 100, y_4: 1, y_5: 2 } };
  assert.deepEqual(best(vieux), [30, 105, 2, false]);
  assert.deepEqual(best({ a: { y_1: 150, y_2: 150 } }), [20, 1, null, false], 'série à moitié faite : ni erreurs ni étoile');
  assert.deepEqual(best({ a: { y_1: 150, y_2: 150, y_3: 150, y_4: 150, y_5: 150 } }), [50, 1, 0, true], 'ancienne série parfaite : étoile');
  assert.deepEqual(best({ a: { y_1: 150 }, c: { y_1: 2 } }), [0, 0, null, false], 'vue d\'abord depuis la 2.27 : ne compte pas');
  /* les erreurs sont celles du meilleur passage seulement ; fini = un passage complet */
  const mele = { a: { y_1: 150, y_2: 150, y_3: 150, y_4: 150 }, m: { 'y:5:6:20': 1 } };
  assert.deepEqual(best(mele), [40, 1, null, false]); assert.equal(C.quizBest(mele, 'y', qk).fini, true);
  assert.equal(C.quizBest({ a: { y_1: 150 } }, 'y', qk).fini, false);
  /* série agrandie : l'étoile reste, il y a de nouveau des points à prendre */
  const plus = { y: [...qk, 'y_6'] };
  assert.equal(C.quizAPrendre(passe('a', 'y:5:0:10'), plus), 10); assert.equal(C.quizAPrendre(passe('a', 'y:5:0:10'), { y: qk.slice(0, 4) }), 0);
  const n = (d, e, t, h) => C.quizNouveau(d, 'y', qk, e, t, h);
  assert.equal(n(passe('a'), 2, 30), 'y:5:2:30', 'premier passage');
  assert.equal(n(passe('a', 'y:5:1:30'), 2, 5), null, 'moins de points');
  assert.equal(n(passe('a', 'y:5:1:30'), 1, 30), null, 'même résultat');
  assert.equal(n(passe('a', 'y:5:1:30'), 1, 29), 'y:5:1:29'); assert.equal(n(passe('a', 'y:5:1:30'), 0, 99), 'y:5:0:99');
  assert.equal(n(passe('a', 'y:5:0:5:h'), 2, 30), 'y:5:2:30', 'un essai hors classement n\'empêche rien');
  assert.equal(n(passe('a', 'y:5:1:30'), 0, 9, true), 'y:5:0:9:h');
  assert.equal(n({ a: { y_1: 150, y_2: 150, y_3: 150, y_4: 150, y_5: 1 } }, 4, 99), 'y:5:4:99', 'premier passage d\'une ancienne série, gardé pour ses erreurs');
});
test('U63 mode démo : fusion comme Firestore, les objets se complètent, le reste est remplacé', () => {
  assert.deepEqual(plain(C.mergeDeep({ a: { x: 1 }, l: [1, 2], n: 1 }, { a: { y: 2 }, l: [3], n: null })), { a: { x: 1, y: 2 }, l: [3], n: null });
  assert.deepEqual(plain(C.mergeDeep(undefined, { a: { y: 2 } })), { a: { y: 2 } });
});
test('U65 série suivante : la prochaine qui convient, en repartant du début, jamais la même', () => {
  const L = ['a', 'b', 'c', 'd'], n = (id, ...ok) => C.nextOf(L, id, x => ok.includes(x));
  assert.equal(n('a', 'c', 'd'), 'c'); assert.equal(n('c', 'a', 'b'), 'a'); assert.equal(n('d', 'b'), 'b');
  assert.equal(n('b', 'b'), undefined); assert.equal(n('b'), undefined); assert.equal(n('zz', 'a'), 'a');
});
test('U64 séries du mouillage et des gestes : séries de cinq questions complètes, identifiants uniques, ni HTML ni tableaux imbriqués', () => {
  const box = {}; vm.createContext(box);
  vm.runInContext(['securite.js', 'brevet.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join(';') + ';globalThis.M=[...QUIZ_MOUILLAGE,...QUIZ_GESTES];globalThis.F=QUIZ_FAMILLES;globalThis.R=BREV_RUBRIQUES;globalThis.S=SEC_QUIZ', box);
  const M = plain(box.M); assert.equal(M.length, 12);
  for (const r of M) { assert.ok(r.nom && r.icone && r.intro && r.quiz.length === 5 && !r.id.includes('_'), r.id);
    for (const q of r.quiz) assert.ok(q.q && q.pourquoi && new Set([q.bon, q.faux1, q.faux2]).size === 3, q.id); }
  assert.ok(M.find(r => r.id === 'relever').fiches[0].etapes.length === 6);
  assert.ok(!C.fsProblem({ M }) && !/<[a-z\/]/i.test(JSON.stringify(M)));
  const keys = [...M, ...plain(box.R), { id: 'quiz', quiz: plain(box.S) }].flatMap(r => r.quiz.map(q => r.id + '_' + q.id));
  assert.equal(new Set(keys).size, keys.length); assert.ok(keys.every(C.okId)); assert.equal(keys.length, 94);
  /* chaque série est rangée dans une famille, et une seule : sinon elle serait introuvable à l'écran */
  const F = plain(box.F), rangees = F.flatMap(f => f.series), toutes = [...M, ...plain(box.R), { id: 'quiz' }].map(r => r.id);
  assert.deepEqual([...rangees].sort(), [...toutes].sort()); assert.ok(F.every(f => f.id && f.nom && f.icone));
  /* une fiche garde 30 badges au plus (cleanCrew) : les séries et les deux épreuves doivent y tenir */
  assert.ok(toutes.length + 2 <= 30);
});

test('U68 aperçu : l’état est remis en place, même si le calcul échoue', () => {
  let etat = 1;
  assert.equal(C.sansTrace(() => (etat = 2, etat * 10), () => { etat = 1; }), 20); assert.equal(etat, 1);
  assert.throws(() => C.sansTrace(() => { etat = 3; throw new Error('calcul'); }, () => { etat = 1; }), /calcul/); assert.equal(etat, 1);
});
test('U66 retours : ni clé ni chemin, longueurs bornées, message vide refusé', () => {
  const d = C.retourDoc('pirate', '  voir #k=AbC-12 et trips/secret_9 et documents%2Ftrips%2Fsecret_8 ' + 'x'.repeat(2000), 'carte', 'v2', 'paul', 5);
  assert.equal(d.kind, 'souci');
  assert.ok(!/AbC|secret/.test(d.t) && d.t.length === 1000);
  assert.equal(C.retourDoc('idee', '   ', '', '', '', 1), null);
  assert.equal(C.retourDoc('idee', 'oui', undefined, undefined, undefined, 1).by, '');
});
test('U507 journal joint à un souci : 10 minutes, ce voyage, texte écrit par l’appli seulement, masqué, borné', () => {
  const t = 1e9, v = C.tagVoyage('clef'), l = (age, sur, voy = v) => [t - age * 1000, 'i', 'DÉTAIL LOCAL Paul', sur, voy];
  const j = C.journalRecent([l(601, 'trop ancien'), l(599, 'touche button #goCrew'), l(30, ''), l(20, 'autre voyage', C.tagVoyage('rec_clef')), l(10, 'trips/secret_9 voyages/corse2014 a@b.fr #k=ab-CD')], t, v);
  assert.equal(j, '-09:59 touche button #goCrew\n-00:10 trips/••• voyages/••• (e-mail) #k=•••');
  const gros = C.journalRecent(Array.from({ length: 300 }, (_, i) => l(1, 'ligne ' + i + ' ' + 'x'.repeat(100))), t, v);
  assert.ok(gros.length <= 4000 && gros.includes('ligne 299 ') && !gros.includes('ligne 0 '));
  assert.equal(C.journalRecent(null, t, v), '');
  assert.equal(C.retourDoc('souci', 'a', '', '', '', 1, j).log, j);
  assert.ok(!('log' in C.retourDoc('idee', 'a', '', '', '', 1, j)) && !('log' in C.retourDoc('souci', 'a', '', '', '', 1)));
});
test('U67 erreurs signalées : pas le réseau, une fois chacune, 5 par jour', () => {
  for (const m of ['TypeError: Failed to fetch', 'Load failed', 'Missing or insufficient permissions.', 'Script error.', '', 'The network connection was lost.', 'Could not connect to the server.', 'auth/network-request-failed', 'error loading dynamically imported module', 'The user aborted a request.', 'Share canceled']) assert.equal(C.errUtile(m), false, m);
  assert.equal(C.errUtile("Cannot read properties of undefined (reading 'a')"), true);
  let e = C.errGate(null, 'boum ligne 12', 'j1');
  assert.equal(C.errGate(e, 'boum ligne 99', 'j1'), null);
  for (const m of ['b', 'c', 'd', 'e']) e = C.errGate(e, m, 'j1');
  assert.equal(C.errGate(e, 'f', 'j1'), null);
  assert.equal(C.errGate(e, 'f', 'j2').s.length, 1);
});
test('U93 restaurer : un dossier inconnu de la copie est laissé, un dossier vide est vidé', () => {
  assert.deepEqual(plain(BK.connus({ crew: { a: {} }, ideas: {} }, ['crew', 'ideas', 'quiz'])), ['crew', 'ideas']);
  assert.deepEqual(plain(BK.connus(undefined, ['quiz'])), []);
});
test('U94 fichier Firebase périmé : remplacé et vérifié, gardé sans réseau ou si le fichier reçu est faux, repris après une coupure', async () => {
  const rep = v => ({ ok: true, v, clone() { return rep(v); }, arrayBuffer: async () => v });
  const base = init => {
    const files = JSON.parse(JSON.stringify(init || { 'ion27-a': { 'fb.js': 'vieux' }, 'ion27rec-a': { 'fb.js': 'vieux' } }));
    const store = { keys: async () => Object.keys(files), open: async n => ({
      match: async f => files[n][f] === undefined ? undefined : rep(files[n][f]),
      delete: async f => { delete files[n][f]; }, put: async (f, r) => { files[n][f] = r.v; } }) };
    return { files, store };
  };
  const sha = async x => x, ko = async () => { throw new Error('hors ligne'); };
  let t = base(), urls = [];
  assert.equal(await C.dropStale(t.store, 'ion27-', 'fb.js', 'neuf', sha, async u => { urls.push(u); return rep('neuf'); }), true);
  assert.deepEqual(urls, ['fb.js?h=neuf']);
  assert.deepEqual(t.files, { 'ion27-a': { 'fb.js': 'neuf' }, 'ion27rec-a': { 'fb.js': 'vieux' } });
  for (const get of [ko, async () => rep('page d erreur')]) {
    t = base();
    assert.equal(await C.dropStale(t.store, 'ion27-', 'fb.js', 'neuf', sha, get), false);
    assert.deepEqual(t.files['ion27-a'], { 'fb.js': 'vieux' });
  }
  t = base({ 'ion27-a': { 'fb.js.ancien': 'vieux' } });
  assert.equal(await C.dropStale(t.store, 'ion27-', 'fb.js', 'neuf', sha, ko), false);
  assert.deepEqual(t.files['ion27-a'], { 'fb.js': 'vieux' });
  t = base();
  assert.equal(await C.dropStale(t.store, 'ion27-', 'fb.js', 'vieux', sha, ko), false);
});
test('U100 données abîmées : un champ du mauvais type est vidé, une ligne sans texte ignorée, le reste gardé (#145)', () => {
  assert.deepEqual(plain(C.cleanDocs([{ id: 'a', t: 'Taxi', tel: 306912, note: { x: 1 }, when: ['z'], by: 'paul', at: 5 }, { id: 'b', t: null }, { id: 'c d', t: 'x' }])),
    [{ id: 'a', t: 'Taxi', tel: '306912', note: '', when: '', by: 'paul', at: 5, cat: '', who: '', ref: '', url: '' }]);
  assert.deepEqual(plain(C.cleanBring([{ id: 'a', t: 12, who: { x: 1 }, at: 'hier' }, { id: 'b', t: {} }])), [{ id: 'a', t: '12', who: null, by: null, at: 0 }]);
  /* un choix abîmé garde sa place : les votes désignent les choix par leur rang */
  assert.deepEqual(plain(C.cleanPolls([{ id: 'a', q: 'Dîner ?', opts: ['Port', { x: 1 }, 'Bord'], votes: ['z'], closed: 'non' }, { id: 'b', q: 'Vide', opts: 'abc' }])),
    [{ id: 'a', q: 'Dîner ?', opts: ['Port', '', 'Bord'], votes: {}, by: null, at: 0, closed: false }, { id: 'b', q: 'Vide', opts: [], votes: {}, by: null, at: 0, closed: false }]);
  assert.deepEqual(plain(C.cleanNews([{ id: 'a', t: 'Bonjour', at: '3' }, { id: 'b', at: 3 }])), [{ id: 'a', t: 'Bonjour', at: 0 }]);
  assert.deepEqual(plain(C.cleanConf([{ id: 'pub', vk: 'a/b', off: 0 }])), [{ id: 'pub', vk: null, off: false }]);
  assert.deepEqual(plain(C.cleanCrew([{ id: 'a', name: 12, uids: 'x' }, { id: 'b', name: {}, uids: ['u', 3] }])), [{ id: 'a', name: '12', uids: [] }, { id: 'b', name: '', uids: ['u'] }]);
  assert.equal(C.cleanIdeas([{ id: 'a', t: 'x', note: { y: 1 }, la: 1, lo: 1 }])[0].note, '');
  assert.equal(C.cleanIdeas([{ id: 'a', t: { x: 1 }, la: 1, lo: 1 }])[0].t, '');
  assert.equal(C.cleanNews([{ id: 'a', t: 'x', at: 1e300 }])[0].at, 0);
});
test('U101 vitrine : le crédit d\'une photo de l\'équipage (un prénom) n\'est jamais publié (#157)', () => {
  assert.equal(C.visCredit('data:image/jpeg;base64,AAA', 'Zoé'), '');
  assert.equal(C.visCredit('https://upload.wikimedia.org/x.jpg', 'Auteur · Wikimedia Commons'), 'Auteur · Wikimedia Commons');
  assert.equal(C.visCredit('', undefined), '');
});
test('U102 mer absente : reconnue, et redemandée après 2 minutes au lieu de 30 (#170)', () => {
  const m = { hourly: { time: ['t'], wave_height: [0.4], sea_surface_temperature: [25] } }, vide = { hourly: { time: ['t'], wave_height: [null], sea_surface_temperature: [null] } }, min = 60e3;
  assert.ok(C.seaOk(m)); for (const x of [null, {}, { hourly: {} }, vide]) assert.ok(!C.seaOk(x));
  assert.ok(C.metFresh({ t: 0, m }, 29 * min, 30 * min)); assert.ok(!C.metFresh({ t: 0, m }, 31 * min, 30 * min));
  assert.ok(C.metFresh({ t: 0, m: null }, min, 30 * min)); assert.ok(!C.metFresh({ t: 0, m: vide }, 3 * min, 30 * min)); assert.ok(!C.metFresh(null, 0, 1));
});
test('U103 abri : la nuit dormie vient du programme, pas du jour de la fiche (#175)', () => {
  const days = [{ id: 'dim', night: 'abelike' }, { id: 'lun', night: 'kioni' }, { id: 'mar', night: 'kioni' }, { id: 's28', night: 'ligia' }], non = () => false;
  assert.equal(C.sleepDay(days, 'kioni', non), 'lun');
  assert.equal(C.sleepDay(days, 'kioni', d => d === 'lun'), 'mar');
  assert.equal(C.sleepDay(days, 'kioni', () => true), 'mar');
  assert.equal(C.sleepDay(days, 'foki', non), null); assert.equal(C.sleepDay(days, 'ligia', non), null);
});
test('U104 lien touché appli ouverte, et visiteur qui revient par l\'icône (#149)', () => {
  const moi = { k: 'abc', s: null, v: null };
  assert.ok(C.otherLink('#k=xyz', moi)); assert.ok(!C.otherLink('#k=abc', moi)); assert.ok(C.otherLink('#k=abc&s=code', moi)); assert.ok(C.otherLink('#v=vit', moi));
  assert.ok(!C.otherLink('', moi)); assert.ok(!C.otherLink('#debug', moi)); assert.ok(!C.otherLink('#v=vit', { k: null, s: null, v: 'vit' })); assert.ok(C.otherLink('#k=abc', { k: null, s: null, v: 'vit' }));
  assert.equal(C.visKey(null, null, null, 'vit'), 'vit'); assert.equal(C.visKey(null, null, 'abc', 'vit'), null);
  assert.equal(C.visKey(null, 'neuf', 'abc', 'vit'), 'neuf'); assert.equal(C.visKey('abc', 'neuf', null, 'vit'), null);
});
test('U231 aperçu « comme mes proches » : seulement sur un téléphone qui a son invitation (#31)', () => {
  assert.equal(C.apercuDe('1', 'vit', 'abc'), true);
  assert.equal(C.apercuDe('1', 'vit', null), false); /* lien transmis à un proche : vue visiteur ordinaire */
  assert.equal(C.apercuDe(null, 'vit', 'abc'), false); assert.equal(C.apercuDe('1', null, 'abc'), false); assert.equal(C.apercuDe('0', 'vit', 'abc'), false);
});
test('U105 compte à rebours : en jours calendaires, juste le matin du départ (#124)', () => {
  const dep = surPlace(2027, 7, 21, 14, 15).getTime(), a = (j, h) => C.compteARebours(dep, surPlace(2027, 7, j, h).getTime());
  assert.equal(a(20, 10), 'J − 1');
  assert.equal(a(20, 23), 'J − 1');
  assert.equal(a(21, 7), "C'est le jour J !");
  assert.equal(a(21, 23), "C'est le jour J !");
  assert.equal(a(22, 1), 'Bon vent !');
});
test('U344 heure du voyage : même compte à rebours, même « aujourd’hui », mêmes noms de jours, quel que soit le réglage du téléphone', () => {
  const avant = process.env.TZ, grec = (j, h, m) => surPlace(2027, 7, j, h, m).getTime();
  try {
    for (const tz of ['Europe/Paris', 'Europe/Athens', 'Pacific/Tahiti', 'Pacific/Auckland', 'UTC']) {
      process.env.TZ = tz;
      const b = vm.createContext({ NAV_T: [], ACT_T: [], PHOTOS: {}, PH: {}, URLSearchParams });
      vm.runInContext(['donnees/voyage.js', 'core.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n') +
        ';Object.assign(globalThis,{departVoyage,finVoyage,jourLe,cnJour,nomJour,compteARebours})', b);
      const dep = b.departVoyage(), jour = t => b.jourLe(new Date(t)), a = t => b.compteARebours(dep, t, b.finVoyage());
      assert.equal(dep, grec(21, 14, 15), tz + ' : départ'); assert.equal(b.finVoyage(), grec(28, 21, 0), tz + ' : retour');
      assert.equal(jour(grec(23, 0, 30)), 'lun', tz + ' : aujourd’hui à 0 h 30');
      assert.equal(a(grec(20, 23, 30)), 'J − 1', tz); assert.equal(a(grec(21, 0, 30)), 'C\'est le jour J !', tz);
      assert.equal(b.cnJour(grec(23, 3, 30)), 'dim', tz + ' : carnet à 3 h 30'); assert.equal(b.cnJour(grec(23, 4, 30)), 'lun', tz + ' : carnet à 4 h 30');
      assert.equal(b.nomJour('dim'), 'dimanche', tz);
      assert.equal(b.jourLe(new Date(NaN)), '', tz + ' : une date illisible ne tourne pas en rond');
    }
  } finally { if (avant === undefined) delete process.env.TZ; else process.env.TZ = avant; }
});
test('U106 chiffres de la semaine : nuits au mouillage, milles total, min et max (#105)', () => {
  const j = [{ nuit: 'nuit', mn: 13.4 }, { nuit: 'port', mn: 25 }, { nuit: 'nuit', mn: 0 }, { nuit: 'base', mn: 18 }];
  assert.deepEqual(plain(C.chiffresSemaine(j)), { nuits: 2, total: 56, min: 13, max: 25 });
  assert.deepEqual(plain(C.chiffresSemaine([])), { nuits: 0, total: 0, min: 0, max: 0 });
});
test('U320 accueil : la ligne des milles et des nuits, un nombre nul tu (#320)', () => {
  assert.equal(C.ligneChiffres(103.6, 5), '≈ 104 milles · 5 nuits au mouillage');
  assert.equal(C.ligneChiffres(1, 1), '≈ 1 mille · 1 nuit au mouillage');
  assert.equal(C.ligneChiffres(104, 0), '≈ 104 milles');
  assert.equal(C.ligneChiffres(0, 2), '2 nuits au mouillage');
  assert.equal(C.ligneChiffres(0, 0), '');
});
test('U107 synchro : « partiront » seulement avec des modifications en file, jamais avant la connexion (#172)', () => {
  const t = e => C.etatSync(e)[1];
  assert.doesNotMatch(t({ erreur: true, connecte: false, enAttente: false }), /gardé|partiront/);
  assert.doesNotMatch(t({ erreur: true, connecte: true, enAttente: false }), /gardé|partiront/);
  assert.match(t({ erreur: true, connecte: true, enAttente: true }), /en attente partiront/);
  assert.match(t({ enAttente: true }), /partiront/);
  assert.match(t({ copie: true }), /dernières données reçues/);
  assert.match(t({}), /À jour/);
});
test('U186 suppression en attente : gardée jusqu\'à la réponse de la base, à la réouverture aussi (#186)', async () => {
  let marque = false, vus = 0; const reponses = [];
  const neuf = () => C.suppSuivi(() => marque, v => { marque = v; }, () => new Promise((ok, non) => reponses.push({ ok, non })), () => vus++);
  const tic = () => new Promise(r => setImmediate(r));
  let s = neuf(); s.reprendre(); assert.equal(reponses.length, 0); assert.equal(s.attente(), false); /* consulter ne pose rien */
  s.noter(); assert.equal(s.attente(), true); s.noter(); reponses[0].ok(); await tic(); assert.equal(s.attente(), true); /* la seconde attend encore */
  reponses[1].ok(); await tic(); assert.equal(s.attente(), false); assert.equal(vus, 3);
  s.noter(); s = neuf(); assert.equal(s.attente(), true); s.reprendre(); reponses.at(-1).non(new Error('autre compte')); await tic(); assert.equal(s.attente(), true);
  s.reprendre(); reponses.at(-1).ok(); await tic(); assert.equal(s.attente(), false);
  /* une autre fenêtre supprime après moi : sa marque me fait attendre de nouveau, ma première réponse ne l'efface plus */
  s.noter(); const mienne = reponses.at(-1); s.reprendre(); mienne.ok(); await tic(); assert.equal(s.attente(), true); reponses.at(-1).ok(); await tic(); assert.equal(s.attente(), false);
});
test('U120 cleanNotes : une note par personne et par escale, texte borné (#144)', () => {
  const l = [{ id: 'paul_kioni', s: 'kioni', by: 'paul', t: ' Arriver tôt ', at: 5, x: 1 }, { id: 'paul_atokos', s: 'kioni', by: 'paul', t: 'mauvais id', at: 5 }, { id: 'lea_kioni', s: 'kioni', by: 'paul', t: 'autre auteur' },
    { id: 'a_b_c', s: 'b_c', by: 'a', t: 'tiret bas', at: 'z' }, { id: 'lea_foki', s: 'foki', by: 'lea', t: '  ' }, { id: 'lea_grotte', s: 'grotte', by: 'lea', t: { x: 1 } }, null];
  assert.deepEqual(plain(C.cleanNotes(l)), [{ id: 'paul_kioni', s: 'kioni', by: 'paul', t: 'Arriver tôt', at: 5 }, { id: 'a_b_c', s: 'b_c', by: 'a', t: 'tiret bas', at: 0 }]);
  assert.equal(C.cleanNotes([{ id: 'a_b', s: 'b', by: 'a', t: 'x'.repeat(900) }])[0].t.length, 400);
});
test('U280 invitation de l\'accueil : quiz tant qu\'il compte, sinon idée ; rien après le départ ou avant réception (#280)', () => {
  const f = o => C.accInvite({ ouvert: true, recu: true, compte: true, reste: 12, ...o });
  assert.equal(f({}), 'quiz'); assert.equal(f({ reste: 0 }), 'idee'); assert.equal(f({ compte: false }), 'idee');
  assert.equal(f({ recu: false }), null); assert.equal(f({ ouvert: false }), null);
});
test('U122 nouveautés : ajouts des autres jamais vus, même avec une vieille date (#143)', () => {
  const tout = { ideas: [{ id: 'a', by: 'lea', t: 'A', at: 1 }, { id: 'b', by: 'paul', t: 'B', at: 9 }], polls: [{ id: 'a', by: 'lea', q: 'Q ?', at: 5 }] };
  assert.deepEqual(plain(C.vuIds(tout)), ['ideas:a', 'ideas:b', 'polls:a']);
  assert.deepEqual(plain(C.nouveautes(tout, [], 'paul')).map(x => x.c + x.id + x.t), ['pollsaQ ?', 'ideasaA']);
  assert.deepEqual(plain(C.nouveautes(tout, ['polls:a'], 'paul')).map(x => x.t), ['A']); assert.equal(C.nouveautes(tout, C.vuIds(tout), 'paul').length, 0);
});
test('U123 texte sur une couleur : au moins 4,5 de contraste sur chaque jour et type (#142)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'donnees', 'itineraire.js'), 'utf8'), L = [...src.matchAll(/c:"(#[0-9a-f]{6})"/g)].map(m => m[1]).concat(...[...fs.readFileSync(path.join(__dirname, '..', 'ext', 'socle.js'), 'utf8').match(/AVC=\[([^\]]*)/)[1].matchAll(/#\w{6}/g)].map(m => m[0]), '#c27a1e', '#7a1faf', '#0a3b58', '#14a8bd', '#d99a00', '#ff6a3d');
  assert.ok(L.length >= 14); L.forEach(c => assert.ok(C.contraste(C.texteSur(c), c) >= 4.5, c)); assert.equal(C.texteSur('var(--x)'), '#ffffff');
});

/* ---------- mesure d'usage (#179) ---------- */
test('U110 semaine : date du lundi en UTC, dimanche soir et fin d’année compris', () => {
  const l = (...a) => BK.lundi(Date.UTC(...a));
  assert.equal(l(2026, 11, 21), '2026-12-21'); assert.equal(l(2026, 11, 27, 23, 59, 59), '2026-12-21'); assert.equal(l(2026, 11, 28), '2026-12-28');
  assert.equal(l(2026, 11, 31), '2026-12-28'); assert.equal(l(2027, 0, 1), '2026-12-28'); assert.equal(l(2027, 7, 22), '2027-08-16');
});
test('U111 totaux de l’existant : des personnes, skipper à part, sans nom ni titre', () => {
  const data = {
    crew: { sam: { name: 'Sam', sk: true, uids: ['u-sam'] }, ada: { name: 'Ada', sk: true, uids: ['u-ada'] }, bob: { name: 'Bob' }, cleo: { name: 'Cléo' }, vide: { name: ' ' }, casse: null },
    ideas: { i1: { t: 'Secret', by: 'ada', likes: { ada: true, bob: false } }, i2: { t: 'x', by: 'ada', nons: { bob: true }, del: 1 }, i3: { by: 'sam', likes: { cleo: null } }, i4: { by: 'parti' } },
    envies: { bob: { s: [], r: ['kioni'] }, cleo: { s: [], r: [] } }, polls: { p: { votes: { bob: 0, cleo: null } } },
    quiz: { ada: { a: { n_1: 120, n_2: 1 } }, bob: { a: { n_1: 2, n_retiree: 100 } }, sam: { a: { n_1: 150, n_2: 150 } } },
  };
  const r = plain(BK.usageExistant(data, { n: ['n_1', 'n_2'], autre: ['autre_1'] }, 'u-sam'));
  assert.equal(r.equipiers, 3); assert.equal(r.fiches_skipper, 1); // Ada, ancien appareil skipper, reste comptée
  assert.deepEqual(r.personnes, { idee: 1, vote_idee: 1, envie_programme: 1, sondage: 1, apporte: 0, carnet: 0, quiz_joue: 2, quiz_serie_finie: 1 });
  assert.equal(r.sans_trace, 1); assert.deepEqual(r.quiz, { n: { joue: 2, fini: 1 } });
  assert.ok(!/Sam|Ada|Bob|Cl|Secret|ada|bob|u-/.test(JSON.stringify(r)));
  /* trace laissée sans geste compté : sondage créé, objet proposé, info ajoutée */
  const t = BK.usageExistant({ crew: { a: { name: 'A' }, b: { name: 'B' }, c: { name: 'C' }, d: { name: 'D' } }, polls: { p: { by: 'a' } }, bring: { o: { by: 'b' } }, docs: { i: { by: 'c' } } }, {}, '');
  assert.equal(t.sans_trace, 1);
  /* prénom d'un équipier choisi un jour sur le téléphone du skipper : sa fiche est écartée, et le nombre le montre */
  assert.equal(BK.usageExistant({ crew: { s: { name: 'S', uids: ['o'] }, e: { name: 'E', uids: ['o', 'x'] } } }, {}, 'o').fiches_skipper, 2);
  /* propriétaire relié à aucune fiche : la marque sert ; une fiche sans prénom ne compte pas ; question retirée = une trace */
  const v = BK.usageExistant({ crew: { s: { name: 'S', sk: true }, e: { name: 'E' }, vide: { name: '', uids: ['o'] } }, quiz: { e: { a: { n_retiree: 100 } } } }, { n: ['n_1'] }, 'o');
  assert.deepEqual([v.equipiers, v.fiches_skipper, v.sans_trace], [1, 1, 0]);
  assert.equal(BK.usageExistant(data, {}, '').equipiers, 2); // sans propriétaire, la marque « skipper » sert
  assert.equal(BK.usageExistant({}, {}, '').equipiers, 0); assert.equal(BK.usageExistant(null, null, '').equipiers, 0);
});
test('U112 repère de voyage : stable, court, ni la clé ni l’empreinte des règles', () => {
  const h = require('node:crypto').createHash('sha256').update('cle-du-voyage').digest('hex'), r = BK.repere('cle-du-voyage');
  assert.match(r, /^[0-9a-f]{8}$/); assert.equal(r, BK.repere('cle-du-voyage')); assert.notEqual(r, BK.repere('autre')); assert.ok(!h.includes(r));
});
test('U130 semaine de l’appli et semaine du robot : la même date de lundi', () => {
  for (const t of [Date.UTC(2026, 11, 21), Date.UTC(2026, 11, 27, 23, 59, 59), Date.UTC(2027, 0, 1), Date.UTC(2027, 7, 22, 3), Date.UTC(2028, 1, 29)]) assert.equal(C.lundiDe(t), BK.lundi(t));
  assert.equal(C.lundiDe(Date.UTC(2027, 0, 1)), '2026-12-28');
});
test('U131 usageDu : une fois par semaine, repère abîmé repris à zéro, ancienne semaine effacée', () => {
  const d = (...a) => plain(C.usageDu(...a));
  const un = d(null, '2026-12-21', 'sac'); assert.deepEqual(un, { m: { s: '2026-12-21', g: ['v2', 'sac'], j: [] }, plus: ['v2', 'sac'] });
  assert.equal(C.usageDu(un.m, '2026-12-21', 'sac'), null);
  assert.deepEqual(d(un.m, '2026-12-21', 'meteo').plus, ['meteo']);
  assert.deepEqual(d(un.m, '2027-01-04', 'sac').plus, ['v2', 'sac']); // une semaine sautée : pas « revenu »
  assert.deepEqual(d({ s: '2026-12-21', g: 'x' }, '2026-12-21', 'sac').plus, ['v2', 'sac']);
  /* repère d'une appli d'avant, la même semaine : on ajoute seulement ce qu'elle ne savait pas compter */
  assert.deepEqual(d({ s: '2026-12-21', g: ['ouverte'] }, '2026-12-21', 'ouverte', 4), { m: { s: '2026-12-21', g: ['ouverte', 'v2'], j: [4] }, plus: ['v2'] });
});
test('U177 revenu : une fois, au premier geste de la semaine qui suit, quel qu’il soit (#276)', () => {
  const avant = { s: '2026-12-21', g: ['ouverte'] }, r = plain(C.usageDu(avant, '2026-12-28', 'escale'));
  assert.deepEqual(r.plus, ['v2', 'revenu', 'escale']);
  assert.deepEqual(plain(C.usageDu(r.m, '2026-12-28', 'ouverte', 0)).plus, ['ouverte']);
  assert.ok(!C.usageDu({ s: '2026-12-28', g: ['ouverte'] }, '2026-12-21', 'sac').plus.includes('revenu')); // horloge reculée
});
test('U178 jours3 : au troisième jour différent, une seule fois, les autres gestes ne l’effacent pas (#276)', () => {
  let m = null; const plus = [], geste = (g, j, s = '2026-12-21') => { const r = C.usageDu(m, s, g, j); if (r) { m = plain(r.m); plus.push(...r.plus); } return r; };
  geste('ouverte', 0); assert.equal(geste('ouverte', 0), null); geste('sac'); geste('ouverte', 1); geste('escale');
  assert.ok(!plus.includes('jours3')); geste('ouverte', 3); assert.equal(plus.filter(x => x === 'jours3').length, 1);
  assert.equal(geste('ouverte', 4), null); assert.deepEqual(m.j, [0, 1, 3]); assert.equal(plus.filter(x => x === 'ouverte').length, 1);
  geste('ouverte', 0, '2026-12-28'); assert.deepEqual(m.j, [0]); // nouvelle semaine : on repart
});
test('U132 usageSur : compté seulement si l’on est sûr de ne pas être le skipper', () => {
  assert.equal(C.usageSur('g', 'moi', false, false), true); assert.equal(C.usageSur('moi', 'moi', false, true), false);
  assert.equal(C.usageSur('g', 'moi', true, true), false); // skipper par code, ou vient de le devenir
  assert.equal(C.usageSur(null, 'moi', false, true), false); // pas de propriétaire Google
  assert.equal(C.usageSur(undefined, 'moi', false, true), true); assert.equal(C.usageSur(undefined, 'moi', false, false), false); // hors ligne
  assert.equal(C.usageSur(undefined, 'moi', true, true), false); assert.equal(C.usageSur('', 'moi', false, false), false);
});
test('U133 gestes comptés : la même liste dans les règles, le robot et l’appli', () => {
  const lire = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const bloc = lire('../firestore.rules').match(/function gestes\(\) \{ return \[([^\]]+)\]/)[1], regles = [...bloc.matchAll(/'([a-z0-9_]+)'/g)].map(m => m[1]);
  assert.equal(regles.length, 33); assert.deepEqual(BK.GESTES, regles);
  assert.equal(BK.GESTES_V2.length, 13); assert.ok(BK.GESTES_V2.includes('v2')); assert.deepEqual(BK.NON_RELEVES, ['equipage', 'annonce', 'lien']);
  for (const [f, fin] of [['un', '\\)'], ['plus', ', d\\)']]) assert.deepEqual([...lire('../firestore.rules').matchAll(new RegExp('\\b' + f + "\\('([a-z0-9_]+)'" + fin, 'g'))].map(m => m[1]), regles, 'geste oublié dans « ' + f + ' »');
  /* chaque paquet de sept vérifie exactement les noms qu'il guette : un nom guetté mais pas vérifié passerait sans contrôle */
  const paquets = [...lire('../firestore.rules').matchAll(/function (neuf|ajout)\d+\(d\) \{\s+return !d\.hasAny\(\[([^\]]+)\]\) \|\| \(([\s\S]*?)\);\s+\}/g)];
  assert.equal(paquets.length, 10);
  for (const [, , guettes, verifies] of paquets) assert.deepEqual([...verifies.matchAll(/\((?:')([a-z0-9_]+)'/g)].map(m => m[1]), [...guettes.matchAll(/'([a-z0-9_]+)'/g)].map(m => m[1]));
  for (const f of ['neufs', 'ajouts']) assert.equal([...lire('../firestore.rules').match(new RegExp('function ' + f + '\\(d\\) \\{ return ([^;]+);'))[1].matchAll(/\d+\(d\)/g)].length, 5, f);
  const code = ['app', 'ext'].flatMap(d => fs.readdirSync(path.join(__dirname, '..', d)).map(f => lire(d + '/' + f))).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const dits = new Set([...code.matchAll(/\busage\("([a-z0-9_]+)"\)/g)].map(m => m[1]));
  /* les gestes déduits (core.js) ne s'appellent pas : U131, U177 et U178 vérifient qu'ils sortent bien */
  const deduits = [...lire('core.js').matchAll(/\bajoute\("([a-z0-9_]+)"\)/g)].map(m => m[1]);
  assert.deepEqual(deduits.sort(), ['jours3', 'revenu', 'v2']);
  assert.deepEqual([...dits, ...deduits].sort(), regles.slice().sort());
  /* chaque geste est expliqué à l'agent, et la semaine se ferme au même jour des deux côtés */
  const fiche = lire('../.claude/agents/analytics.md'); regles.forEach(g => assert.ok(fiche.includes('`' + g + '`'), g + ' absent de la fiche analytics'));
  const jours = +lire('../firestore.rules').match(/debut\(\) \+ duration\.value\((\d+), 'd'\)/)[1], lundi = Date.UTC(2027, 0, 4);
  const closes = t => Object.keys(BK.semainesCloses({ '2027-01-04': { sac: 1 } }, {}, t)).length; assert.deepEqual([closes(lundi + jours * 864e5 - 1), closes(lundi + jours * 864e5)], [0, 1]);
});
test('U134 semaines closes : après dix jours, sans trou, rattrapées, jamais refaites, gestes connus seulement', () => {
  const T = (m, j, h = 0) => Date.UTC(2027, m, j, h), f = (d, e, t) => plain(BK.semainesCloses(d, e, t));
  const docs = { '2027-01-04': { sac: 2, escale: 1.5, prenom: 'x', meteo: -1 }, '2027-01-18': { sac: 1 }, '2027-01-05': { sac: 7 }, piege: { sac: 7 } };
  assert.deepEqual(f(docs, {}, T(0, 13, 23)), {}); // mercredi soir : des gestes hors ligne peuvent encore arriver
  const r = f(docs, {}, T(0, 14)); assert.deepEqual(Object.keys(r), ['2027-01-04']); assert.equal(r['2027-01-04'].sac, 2); assert.equal(r['2027-01-04'].escale + r['2027-01-04'].meteo, 0);
  assert.deepEqual(Object.keys(r['2027-01-04']), BK.GESTES.filter(g => !BK.NON_RELEVES.includes(g) && !BK.GESTES_V2.includes(g)));
  const s = f(docs, r, T(1, 1)); assert.deepEqual(Object.keys(s), ['2027-01-11', '2027-01-18']); assert.equal(s['2027-01-11'].sac, 0); assert.equal(s['2027-01-18'].sac, 1);
  assert.deepEqual(f({}, {}, T(1, 1)), {}); assert.deepEqual(f(null, undefined, T(1, 1)), {});
});

test('U179 relevé : les noms présents disent ce qui était mesuré ; « v2 » ouvre les nouveaux, à 0 compris (#276)', () => {
  const r = plain(BK.semainesCloses({ '2027-01-04': { ouverte: 3, lien: 2, annonce: 1 }, '2027-01-11': { ouverte: 3, v2: 2, revenu: 1 } }, {}, Date.UTC(2027, 0, 25)));
  const [a, b] = [r['2027-01-04'], r['2027-01-11']];
  assert.ok(!('v2' in a) && !('revenu' in a) && !('voyage' in a)); assert.equal(a.ouverte, 3);
  assert.deepEqual([b.v2, b.revenu, b.voyage, b.photo], [2, 1, 0, 0]);
  for (const x of [a, b]) for (const g of BK.NON_RELEVES) assert.ok(!(g in x), g);
});
test('U140 genre d’une idée : « mouillage » seulement pour qui l’a déjà ; une escale le déduit de son type (#119)', () => {
  const K = ['mouillage', 'plage', 'resto'];
  assert.deepEqual(plain(C.genresIdee(K, 'resto')), ['plage', 'resto']);
  assert.deepEqual(plain(C.genresIdee(K, undefined)), ['plage', 'resto']);
  assert.deepEqual(plain(C.genresIdee(K, 'mouillage')), K);
  assert.equal(C.genreCoche(['plage', 'resto'], 'mouillage'), 'plage');
  assert.equal(C.genreCoche(K, 'mouillage'), 'mouillage');
  assert.equal(C.genreCoche(['plage', 'resto', 'autre'], undefined), 'autre'); // sans choix : « Autre » (#449)
  assert.equal(C.genreEnregistre('', 'mouillage'), 'mouillage');
  assert.equal(C.genreEnregistre('', undefined), 'autre');
  assert.equal(C.genreEnregistre('nuit', 'resto'), 'mouillage');
  assert.equal(C.genreEnregistre('port', 'resto'), 'autre');
  assert.equal(C.genreEnregistre('bain', 'resto'), 'plage');
});

test('U141 feuille de route : une ligne par jour, aucune nuit inventée (#90)', () => {
  const l = plain(C.lignesFeuille([
    { jour: 'J1', escales: [{ nom: 'A', type: 'port' }, { nom: 'B', type: 'bain' }, { nom: 'C', type: 'nuit' }], nuit: { nom: 'C', type: 'nuit' }, mn: 12, longue: 1 },
    { jour: 'J2', escales: [{ nom: 'D', type: 'port' }], nuit: { nom: 'D', type: 'port' }, mn: 3 },
    { jour: 'J3', escales: [{ nom: 'E', type: 'base' }], nuit: { nom: 'E', type: 'base' }, mn: 0 },
    { jour: 'J4', escales: [], nuit: null, mn: 0 },
  ]));
  assert.deepEqual(l.map(x => [x.escales, x.nuit, x.longue]), [['A (port) → B (bain) → C', 'C', true], ['D (port)', '—', false], ['E', 'E', false], ['—', '—', false]]);
});

test('U4090 feuille de route : la date de la dernière réponse du serveur, jamais « à jour » (#228)', () => {
  const at = new Date(2027, 7, 21, 9, 5).getTime(), ok = { pret: true, copie: false, horsLigne: false, erreur: false, enAttente: false };
  const t = (a, e) => C.feuilleDate(a, e).replace(/\s+/g, ' ');
  assert.equal(t(at, ok), 'Programme reçu le 21/08/2027 09:05');
  /* un seul signe suffit : pas prêt, copie locale, hors ligne, erreur de synchro, modification pas encore partie */
  for (const [k, v] of [['pret', false], ['copie', true], ['horsLigne', true], ['erreur', true], ['enAttente', true]])
    assert.equal(t(at, { ...ok, [k]: v }), 'Programme reçu le 21/08/2027 09:05 (non synchronisé)', k);
  for (const jamais of [0, undefined, null]) assert.equal(t(jamais, ok), "Programme d'origine (non synchronisé)");
});

test('U142 pas relié à l’équipage : sans voyage, ou sur le voyage d’essai de la recette ; jamais un visiteur (#272)', () => {
  assert.ok(C.pasRelie({ tk: null }));
  assert.ok(!C.pasRelie({ tk: 'abc123' }));
  assert.ok(!C.pasRelie({ tk: null, vis: true }));
  assert.ok(C.pasRelie({ tk: 'essai-abc', recette: true }));
  assert.ok(!C.pasRelie({ tk: 'essai-abc', recette: true, sk: true }));
  assert.ok(!C.pasRelie({ tk: 'essai-abc' }));
  assert.ok(!C.pasRelie({ tk: 'abc123', recette: true }));
  /* #535 : entré par le lien du skipper d'un voyage d'essai, on est relié */
  assert.ok(!C.pasRelie({ tk: 'essai-abc', recette: true, recu: true }));
});

/* une empreinte fausse ferait refuser la mise à jour à tous les téléphones : comparée aux vrais fichiers, appli et recette */
test('U161 copie hors ligne : la liste de sw.js donne l’empreinte exacte de chaque fichier publié (#161)', () => {
  const os = require('os'), cp = require('child_process'), { createHash } = require('crypto');
  const racine = path.join(__dirname, '..', '..'), rec = fs.mkdtempSync(path.join(os.tmpdir(), 'ion27u161-'));
  const verifie = (dir, prefixe) => { const sw = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8'), l = JSON.parse(sw.match(/FILES=(\{[^}]*\})/)[1]);
    assert.ok(sw.includes('P="' + prefixe + '"') && !/__[A-Z]+__/.test(sw));
    for (const f in l) assert.equal(l[f], createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex').slice(0, 16), f);
    for (const f of fs.readdirSync(path.join(dir, 'photos'))) if (/\.jpg$/.test(f)) assert.ok(l['photos/' + f], f + ' absent de la liste');
    for (const f of ['index.html', 'fb.js', 'config.js', 'manifest.webmanifest', 'vendor/libheif-bundle.js']) assert.ok(l[f], f);
    return l; };
  try { const a = verifie(racine, 'ion27-');
    cp.execFileSync('python3', [path.join(racine, '_source/scripts/build_repo.py'), '--recette=' + rec], { stdio: 'ignore' });
    const b = verifie(rec, 'ion27rec-');
    assert.notEqual(a['icons/icon-192.png'], b['icons/icon-192.png']); assert.notEqual(a['manifest.webmanifest'], b['manifest.webmanifest']);
  } finally { fs.rmSync(rec, { recursive: true, force: true }); }
});

/* ---------- météo du carnet (#35) ---------- */
test('U190 météo reçue : identifiant du jour, chiffres bornés, sinon rien ; les souvenirs l\'ignorent', () => {
  const bon = { id: 'meteo-dim', day: 'dim', wx: { kn: 12.4, dir: 315, code: 2, t: 28.6 }, spot: 'kioni', auto: true };
  assert.deepEqual(plain(C.cleanWx([bon])), { dim: { day: 'dim', kn: 12, dir: 315, code: 2, t: 29, spot: 'kioni', auto: true, demo: false } });
  const faux = [{ ...bon, id: 'x' }, { ...bon, id: 'meteo-lun' }, { ...bon, wx: null }, { ...bon, wx: { ...bon.wx, kn: '12' } }, { ...bon, wx: { ...bon.wx, dir: 999 } }, { ...bon, wx: { ...bon.wx, code: -1 } }, { ...bon, wx: { ...bon.wx, t: NaN } }];
  for (const d of faux) assert.deepEqual(plain(C.cleanWx([d])), {});
  assert.equal(C.cleanWx([{ ...bon, spot: '<b>', wx: { ...bon.wx, dir: null } }]).dim.spot, '');
  assert.equal(C.cleanCarnet([bon]).length, 0);
});
test('U191 météo calculée de 9 h à 19 h : moyenne, direction des vecteurs, temps le plus marqué ; une heure vide : rien', () => {
  const heures = Array.from({ length: 24 }, (_, i) => '2027-08-22T' + String(i).padStart(2, '0') + ':00');
  const h = { time: heures, wind_speed_10m: heures.map((_, i) => (i < 9 || i > 19 ? 40 : 12)), wind_direction_10m: heures.map((_, i) => (i % 2 ? 350 : 10)), weather_code: heures.map((_, i) => (i === 14 ? 3 : i === 22 ? 95 : 1)), temperature_2m: heures.map((_, i) => 20 + (i === 15 ? 9.4 : 0)) };
  const s = plain(C.wxSummary(h, '2027-08-22'));
  assert.equal(s.kn, 12); assert.equal(s.code, 3); assert.equal(s.t, 29); assert.ok(s.dir < 5 || s.dir > 355, 'direction ' + s.dir);
  for (const champ of ['wind_speed_10m', 'wind_direction_10m', 'weather_code', 'temperature_2m']) {
    const troue = { ...h, [champ]: h[champ].map((v, i) => (i === 19 ? null : v)) };
    assert.equal(C.wxSummary(troue, '2027-08-22'), null, champ);
  }
  assert.equal(C.wxSummary(h, '2027-08-23'), null); assert.equal(C.wxSummary(null, '2027-08-22'), null);
  /* vents opposés à parts égales (dix heures de 9 h à 18 h, puis un calme) : aucune direction ne se dégage */
  const opp = { ...h, wind_speed_10m: heures.map((_, i) => (i === 19 ? 0 : 12)), wind_direction_10m: heures.map((_, i) => (i % 2 ? 180 : 0)) };
  assert.equal(C.wxSummary(opp, '2027-08-22').dir, null);
});
test('U192 météo : archive au-delà de 90 jours seulement ; le ciel en un mot', () => {
  const t = Date.parse('2027-08-22T12:00:00Z');
  assert.equal(C.wxArchive('2027-08-22', t + 89 * 864e5), false);
  assert.equal(C.wxArchive('2027-08-22', t + 91 * 864e5), true);
  assert.deepEqual([0, 2, 3, 45, 61, 80, 95].map(c => C.wxCiel(c)), ['soleil', 'éclaircies', 'nuageux', 'brume', 'pluie', 'averses', 'orage']);
});
test('U193 météo : date du jour, mouillage de la nuit (samedi du retour : celui du vendredi), finie à 20 h', () => {
  assert.equal(C.dateDuJour('dim'), '2027-08-22'); assert.equal(C.dateDuJour('s28'), '2027-08-28'); assert.equal(C.dateDuJour('zzz'), '');
  const days = { dim: { night: 'kioni' }, ven: { night: 'sivota' }, s28: { night: null } };
  assert.equal(C.wxNuit(days, 'dim'), 'kioni'); assert.equal(C.wxNuit(days, 's28'), 'sivota'); assert.equal(C.wxNuit(days, 'lun'), '');
  assert.equal(C.wxFinie('2027-08-22', '2027-08-22T19'), false); assert.equal(C.wxFinie('2027-08-22', '2027-08-22T20'), true); assert.equal(C.wxFinie('2027-08-22', '2027-08-23T00'), true);
});

test('U1110 plan du bateau : l’image garde la coque entière, plus haute que large (#111)', () => {
  // La version coupée aux deux bouts était couchée (365 × 273) : un catamaran entier est bien plus long que large.
  const b = fs.readFileSync(path.join(__dirname, '..', '..', 'photos', 'boatPlan.jpg'));
  let i = 2; while (b[i + 1] < 0xC0 || b[i + 1] > 0xC2) i += 2 + b.readUInt16BE(i + 2); // jusqu'à l'en-tête des dimensions
  const h = b.readUInt16BE(i + 5), l = b.readUInt16BE(i + 7);
  assert.ok(h > 1.4 * l, l + ' × ' + h);
});
test('U194 météo ajoutée à la main : le jour noté le plus proche est proposé, le précédent à égalité', () => {
  const wx = { dim: {}, mar: {}, s28: {} };
  assert.equal(C.wxProche(wx, 'lun'), 'dim'); assert.equal(C.wxProche(wx, 'mer'), 'mar'); assert.equal(C.wxProche(wx, 'ven'), 's28'); assert.equal(C.wxProche(wx, 'sam'), 'dim');
  assert.equal(C.wxProche(wx, 'dim'), 'mar'); assert.equal(C.wxProche({}, 'lun'), '');
});

test('U321 météo : « Enregistrer » demande avant de remplacer la correction d’un autre (#321)', () => {
  const vue = { kn: 9, dir: 270, code: 3, t: 27, auto: false }, autre = { ...vue, kn: 22 }, moi = { kn: 12, dir: 270, code: 3, t: 27 };
  assert.equal(C.wxConflit(vue, autre, moi), true); assert.equal(C.wxConflit(undefined, autre, moi), true);
  assert.equal(C.wxConflit(vue, vue, moi), false); assert.equal(C.wxConflit(vue, { ...autre, auto: true }, moi), false);
  assert.equal(C.wxConflit(vue, autre, { ...moi, kn: 22 }), false); assert.equal(C.wxConflit(vue, undefined, moi), false);
});

test('U162 restauration : le lien visiteur du jour reste, base perdue il revient coupé (#274)', () => {
  const actif = { vk: 'aaa', off: false, at: 1 }, coupe = { vk: null, off: true, at: 2 };
  for (const [auj, copie] of [[coupe, actif], [actif, coupe], [actif, undefined]]) {
    const p = BK.planConf({ pub: auj }, copie ? { pub: copie } : {});
    assert.ok(!p.perdu && !p.write.includes('pub') && !p.del.includes('pub'));
  }
  const p = BK.planConf({}, { pub: actif });
  assert.deepEqual(plain([p.perdu, p.write, p.docs.pub, p.ancien]), [true, ['pub'], { vk: null, off: true, at: 1 }, 'aaa']);
  assert.deepEqual(plain(BK.planConf(null, { pub: { vk: '../x' } }).docs.pub), { vk: null, off: true });
  assert.equal(BK.planConf({}, { pub: { vk: '../x' } }).ancien, null);
  assert.deepEqual(plain(BK.planConf({}, {}).write), []);
  const t = { k: { conf: { pub: actif }, crew: {} }, l: { crew: {} } };
  assert.equal(BK.liensActifs(t), 1); assert.equal(BK.liensActifs(BK.attendu(t)), 0); assert.equal(t.k.conf.pub.vk, 'aaa');
});

test('U308 restauration : le rôle skipper revient seulement là où il manque, dans le même projet (#308)', () => {
  assert.equal(BK.planRole('', 'g-paul', true), 'ecrire'); assert.equal(BK.planRole('g-paul', 'g-paul', true), 'deja');
  assert.equal(BK.planRole('g-lea', 'g-paul', true), 'autre'); assert.equal(BK.planRole('', 'g-paul', false), 'projet');
  assert.equal(BK.planRole('', undefined, true), 'ancienne'); assert.equal(BK.planRole('g-paul', undefined, true), 'garde'); assert.equal(BK.planRole('', '', true), 'sans'); assert.equal(BK.planRole('', '../x', true), 'sans');
  const a = { k: { proprietaire: 'g-paul' }, l: { proprietaire: '' } };
  assert.deepEqual(plain(BK.rolesRendus(a, { k: { proprietaire: 'g-paul' } })), { connu: true, attendus: 1, rendus: 1 });
  assert.equal(BK.rolesRendus(a, { k: { proprietaire: '' } }).rendus, 0); assert.equal(BK.rolesRendus({ k: {} }, {}).connu, false);
  const j = BK.journalRole({ ecrire: 1, autre: 1 }, true); assert.match(j[j.length - 1], /ATTENTION.*meta\/owner/); assert.ok(!j.join(' ').includes('g-paul'));
  assert.deepEqual(plain(BK.journalRole({}, true)), []); assert.match(BK.journalRole({ ecrire0: 1 }, false)[0], /parties=tout/);
});

/* Un dossier ajouté à l'appli sans être ajouté à la sauvegarde doit faire échouer ce test, y compris quand son nom
   n'est pas écrit en toutes lettres : toute forme inconnue échoue aussi. */
test('U163 sauvegarde : tout dossier que l’appli lit ou écrit est copié ou exclu exprès (#274)', () => {
  const src = path.join(__dirname, '..'), lis = f => fs.readFileSync(path.join(src, f), 'utf8');
  const fichiers = ['core.js', 'demo.js', 'brevet.js', 'securite.js', 'fb-entry.js', ...['ext', 'app'].flatMap(d => fs.readdirSync(path.join(src, d)).filter(f => f.endsWith('.js')).map(f => d + '/' + f))];
  // noms passés par variable, vérifiés à la main : leurs valeurs sont relevées ailleurs dans ce même test
  const VARIABLES = { 'ext/carnet.js': ['c'], 'ext/socle.js': ['c'], 'demo.js': ['c'], 'ext/modifs.js': ['c'] /* progSet : prog ou days seulement (U2750) */ };
  const vus = new Set(), inconnus = [], note = (f, a) => {
    a = a.trim(); let m;
    if ((m = a.match(/^"(\w+)"$/))) vus.add(m[1]);
    else if ((m = a.match(/^[\w.]+\?"(\w+)":"(\w+)"$/))) { vus.add(m[1]); vus.add(m[2]); }
    else if (!(VARIABLES[f] || []).includes(a)) inconnus.push(f + ' : ' + a);
  };
  for (const f of fichiers) {
    const s = lis(f);
    for (const m of s.matchAll(/\bST\??\.(add|set|upd|del|plus|sub|publish|move)\(([^,()]*)(?:,([^,()]*))?/g)) { note(f, m[2]); if (m[1] === 'publish' || m[1] === 'move') note(f, m[3] || ''); }
    for (const m of s.matchAll(/\b(?:dref|col)\(["'](\w+)["']/g)) vus.add(m[1]);
    for (const m of s.matchAll(/\bdoc\(db,"(\w+)"/g)) vus.add(m[1]);
    for (const m of s.matchAll(/\bfix\(["'](\w+)["']/g)) vus.add(m[1]);
    for (const m of s.matchAll(/\[((?:"\w+",?)+)\]\.forEach\(c=>fix\(c/g)) for (const x of m[1].match(/\w+/g)) vus.add(x);
  }
  assert.deepEqual(inconnus, [], 'nom de dossier illisible : l’ajouter à VARIABLES après vérification');
  assert.ok(vus.size >= 20, 'relevé incomplet : ' + [...vus]);
  assert.deepEqual([...vus].filter(c => !BK.COLLECTIONS.includes(c) && !BK.EXCLUS.includes(c)), [], 'dossier à ajouter à COLLECTIONS ou à EXCLUS (backup/lib.js)');
  const parties = lis('backup/workflows/restaurer.yml').match(/tout, ou une liste : ([\w,]+)/)[1].split(',');
  assert.deepEqual(parties.slice().sort(), plain(BK.COLLECTIONS).sort(), 'restaurer.yml ne propose pas tous les dossiers');
});

test('U2880 la page construite porte la marque que sw.js exige avant de la garder hors ligne (#288)', () => {
  const racine = path.join(__dirname, '..', '..'), lit = f => fs.readFileSync(path.join(racine, f), 'utf8');
  const marque = lit('sw.js').match(/const MARQUE="([^"]+)"/)[1];
  assert.equal(lit('index.html').split(marque).length, 2, 'marque absente ou en double dans index.html');
  assert.ok(lit('index.html').indexOf(marque) > lit('index.html').lastIndexOf('</script>'), 'la marque doit suivre tout le code');
  assert.ok(lit('config.js').includes('window.FIREBASE_CONFIG'));
});

/* ---------- ajouter au carnet (#315) ---------- */
test('U3150 carnet : jour proposé (avant 4 h la veille, rien hors croisière)', () => {
  const t = (d, h) => surPlace(2027, 7, d, h).getTime(), jour = x => C.cnJour(x);
  assert.equal(jour(t(22, 15)), 'dim');
  assert.equal(jour(t(22, 3)), 'sam');
  assert.equal(jour(t(22, 4)), 'dim');
  assert.equal(jour(t(21, 1)), '');
  assert.equal(jour(surPlace(2026, 7, 22, 15).getTime()), '');
});
test('U3153 météo du carnet : vent le plus fort, rafales, mer, matin midi soir ; champs abîmés écartés', () => {
  const heures = Array.from({ length: 24 }, (_, i) => '2027-08-22T' + String(i).padStart(2, '0') + ':00');
  const h = { time: heures, wind_speed_10m: heures.map((_, i) => (i === 14 ? 19 : 8)), wind_direction_10m: heures.map(() => 315), weather_code: heures.map(() => 1), temperature_2m: heures.map(() => 27), wind_gusts_10m: heures.map((_, i) => (i === 14 ? 25 : 11)) };
  const s = plain(C.wxSummary(h, '2027-08-22'));
  assert.equal(s.kmax, 19); assert.equal(s.gust, 25); assert.deepEqual(Object.keys(s.parts), ['m', 'd', 's']); assert.deepEqual(s.parts.m, { kn: 8, dir: 315, code: 1, t: 27, gust: 11 });
  const sans = { ...h }; delete sans.wind_gusts_10m; assert.ok(!('gust' in plain(C.wxSummary(sans, '2027-08-22'))), 'sans rafales : la journée reste');
  assert.deepEqual(plain(C.wxMer({ time: heures, wave_height: heures.map((_, i) => (i === 14 ? 0.94 : 0.2)), sea_surface_temperature: heures.map(() => 25.4) }, '2027-08-22')), { wave: 0.9, sea: 25 });
  assert.deepEqual(plain(C.wxMer({ time: heures, wave_height: heures.map(() => null) }, '2027-08-22')), {});
  const d = { id: 'meteo-dim', day: 'dim', wx: { kn: 8, dir: 315, code: 1, t: 27, kmax: 19, gust: 'x', wave: 99, sea: 25, parts: { m: { kn: '8' }, d: { kn: 12, dir: null, code: 0, t: 30 } } }, auto: true };
  const w = plain(C.cleanWx([d])).dim;
  assert.equal(w.kmax, 19); assert.equal(w.sea, 25); assert.ok(!('gust' in w) && !('wave' in w)); assert.deepEqual(w.parts, { d: { kn: 12, dir: null, code: 0, t: 30 } });
  assert.deepEqual([9, 10, 16, 22].map(C.wxNiveau), [0, 1, 2, 3]); assert.equal(C.wxVent({ kn: 12 }), 12); assert.equal(C.wxVent({ kn: 12, kmax: 17 }), 17);
});
test('U3154 météo : une houle ou un vent maximum corrigé ailleurs fait demander avant de remplacer', () => {
  const avant = { kn: 9, dir: 270, code: 3, t: 27, kmax: 12, wave: 0.4 };
  const saisie = { kn: 18, dir: 270, code: 3, t: 27, kmax: 18 };
  assert.equal(C.wxConflit(avant, avant, saisie), false);
  assert.equal(C.wxConflit(avant, { ...avant, wave: 2.5 }, saisie), true);
  assert.equal(C.wxConflit(avant, { ...avant, kmax: 35 }, saisie), true);
  assert.equal(C.wxConflit(avant, { ...saisie, wave: 2.5 }, saisie), false);
});
test('U3155 position notée : arrondie, dans la zone seulement, près d\'une escale ou en mer', () => {
  assert.deepEqual(plain(C.cnPos({ la: 38.44871, lo: 20.69512 })), { la: 38.449, lo: 20.695 });
  for (const p of [null, { la: '38', lo: 20 }, { la: 99, lo: 20 }, { la: NaN, lo: 20 }]) assert.equal(C.cnPos(p), null);
  const pts = [[38.3, 20.6], [38.8, 20.8]];
  assert.ok(C.cnDansZone({ la: 38.5, lo: 20.7 }, pts)); assert.ok(!C.cnDansZone({ la: 48.85, lo: 2.35 }, pts)); assert.ok(!C.cnDansZone({ la: 38.5, lo: 20.7 }, []));
  const spots = [{ id: 'kioni', la: 38.448, lo: 20.695 }, { id: 'kastos', la: 38.57, lo: 20.91 }];
  assert.equal(C.cnPres({ la: 38.45, lo: 20.697 }, spots).id, 'kioni'); assert.equal(C.cnPres({ la: 38.6, lo: 20.6 }, spots), null);
  const ici = plain(C.cleanIci([{ id: 'pos-b', day: 'mar', at: 2, pos: { la: 38.45, lo: 20.7 } }, { id: 'pos-a', day: 'mar', at: 1, pos: { la: 38.4, lo: 20.7 } }, { id: 'x', day: 'mar', at: 1, pos: { la: 38, lo: 20 } }, { id: 'pos-c', day: 'zz', pos: { la: 38, lo: 20 } }, { id: 'pos-d', day: 'mar' }]));
  assert.deepEqual(ici.map(x => x.id), ['pos-a', 'pos-b']);
  assert.equal(C.cleanCarnet([{ id: 'pos-a', day: 'mar', at: 1, pos: { la: 38.4, lo: 20.7 } }]).length, 0);
  assert.deepEqual(plain(C.cleanCarnet([{ id: 'a', day: 'mar', text: 'x', pos: { la: 38.44871, lo: 20.7 } }])[0].pos), { la: 38.449, lo: 20.7 });
});
test('U3156 livre de bord reçu : champs connus et bornés, événements triés, fiche vide écartée ; durée', () => {
  const d = { id: 'bord-mar', day: 'mar', dep: '09:00', arr: '15:40', moteur: 2.14, baro: 1014.4, eau: '½', gasoil: 'beaucoup', voiles: 'x'.repeat(200), pirate: 1, ev: { b: { h: '12:10', x: 'Dauphins' }, a: { h: '09:00', x: 'Mouillage' }, c: null, 'd d': { x: 'non' }, e: { h: '99:00', x: '' } } };
  const o = plain(C.cleanBord([d])).mar;
  assert.deepEqual(Object.keys(o).sort(), ['arr', 'baro', 'dep', 'eau', 'ev', 'moteur', 'voiles']);
  assert.equal(o.moteur, 2.1); assert.equal(o.voiles.length, 80); assert.deepEqual(o.ev.map(e => e.x), ['Mouillage', 'Dauphins']);
  assert.deepEqual(plain(C.cleanBord([{ id: 'bord-mar', day: 'mar', moteur: null, ev: { a: null } }, { id: 'bord-x', day: 'mar', moteur: 1 }])), {});
  assert.equal(C.cnDuree('09:00', '15:40'), '6 h 40'); assert.equal(C.cnDuree('15:00', '09:00'), ''); assert.equal(C.cnDuree('', '09:00'), ''); assert.equal(C.cnDuree('09:00', '11:00'), '2 h');
});
test('U3152 carnet : la période de la semaine, sur un ou deux mois', () => {
  assert.equal(C.periode('2027-08-21', '2027-08-28', '–'), '21 – 28 août 2027');
  assert.equal(C.periode('2027-08-28', '2027-09-04', '–'), '28 août – 4 septembre 2027');
  assert.equal(C.periode('2027-12-30', '2028-01-02', '→'), '30 décembre 2027 → 2 janvier 2028');
});
test('U3680 carnet : correction en cours gardée, seuls les champs changés, relue filtrée (#368)', () => {
  const img = 'data:image/jpeg;base64,AAAA', base = { day: 'dim', text: 'a', img };
  const edit = { c: 'carnet', id: 'c1', base };
  assert.equal(C.cnAGarder(edit, { ...base }, false), null);
  assert.deepEqual(plain(C.cnAGarder(edit, { ...base, text: 'b' }, false).p), { text: 'b' });
  /* photo en préparation : le champ vide n'est pas un retrait */
  const g = C.cnAGarder(edit, { ...base, img: '' }, true);
  assert.deepEqual(plain([g.p, g.reste]), [{}, 1]);
  assert.deepEqual(plain(C.cnAGarder(edit, { ...base, img: '' }, false).p), { img: '' });
  assert.deepEqual(plain(C.cnRelu(C.cnAGarder(edit, { ...base, day: 'lun' }, false))), { c: 'carnet', id: 'c1', base, p: { day: 'lun' } });
  for (const d of [null, {}, { ...g, c: 'crew' }, { ...g, id: 'a/b' }, { ...g, base: { day: 'dim' } }, { c: 'carnet', id: 'c1', base, p: { img: 'javascript:1' } }]) assert.equal(C.cnRelu(d), null);
});
test('U3151 carnet : brouillon relu filtré, identifiants refusés à la publication', () => {
  const img = 'data:image/jpeg;base64,AAAA';
  assert.equal(C.cnBrouillon(null), null);
  assert.equal(C.cnBrouillon({ day: 'dim', text: '', imgs: [] }), null);
  const b = C.cnBrouillon({ day: 'xx', text: 'a'.repeat(500), imgs: [{ id: 'ok1', img }, { id: 'a/b', img }, { id: 'ok2', img: 'javascript:1' }, ...Array(20).fill({ id: 'p', img })] });
  assert.equal(b.day, ''); assert.equal(b.text.length, 400); assert.equal(b.imgs.length, 10); assert.ok(b.imgs.every(x => x.img === img && x.id !== 'a/b' && x.id !== 'ok2'));
  assert.equal(C.cnBrouillon({ reste: 3 }).reste, 3);
  assert.equal(C.cnBrouillon({ text: 'a', lost: 'p1' }).lost, 'p1');
  assert.ok(!('lost' in C.cnBrouillon({ text: 'a', lost: 'a/b' })) && !('reste' in C.cnBrouillon({ text: 'a', reste: 99 })));
  for (const id of ['meteo-sam', 'bord-dim', 'pos-1', 'deja']) assert.ok(C.cnReserve(id, [{ id: 'deja' }]), id);
  assert.ok(!C.cnReserve('neuf', [{ id: 'deja' }]));
});
test('U3230 restauration : cent photos partent en lots que la base accepte', () => {
  const ops = Array.from({ length: 100 }, (_, i) => i), l = BK.lots(ops, () => 240000);
  assert.ok(l.length > 1 && l.every(x => x.length * 240000 <= 3e6), l.map(x => x.length).join());
  assert.deepEqual(l.flat(), ops);
  assert.deepEqual(BK.lots(Array.from({ length: 900 }, (_, i) => i), () => 200).map(x => x.length), [400, 400, 100]);
  assert.deepEqual(BK.lots([1], () => 9e6), [[1]]);
  assert.deepEqual(BK.lots([], () => 1), []);
});
test('U3160 bas de journée : propositions du jour, sans le programme, les plus soutenues d\'abord (#316)', () => {
  const L = [{ id: 'a', day: 'mar', at: 2 }, { id: 'b', day: 'mar', at: 1 }, { id: 'c', day: 'mar', at: 3, likes: { x: true, y: false } },
    { id: 'd', day: 'lun' }, { id: 'e', day: 'mar', prog: 'u1' }, { id: 'f', day: '' }];
  assert.deepEqual(plain(C.ideesDuJour(L, 'mar', {}).map(i => i.id)), ['c', 'b', 'a']);
  assert.deepEqual(plain(C.ideesDuJour(L, 'mar', { u1: { _del: true } }).map(i => i.id)), ['c', 'e', 'b', 'a']);
});
test('U370 équipier retiré : ni ses votes ni ses pouces ne comptent, son objet se libère ; liste pas sûre, on compte tout (#370)', () => {
  const v = { a: 0, parti: 1, b: false };
  assert.deepEqual(plain(C.voixPresentes(v, ['a', 'b'])), { a: 0, b: false });
  assert.deepEqual(plain(C.voixPresentes(v, null)), v);
  assert.deepEqual(plain(C.voixPresentes(undefined, ['a'])), {});
  assert.deepEqual(v, { a: 0, parti: 1, b: false }, 'rien n\'est effacé');
  assert.equal(C.porteurPresent('parti', ['a']), null);
  assert.equal(C.porteurPresent('a', ['a']), 'a');
  assert.equal(C.porteurPresent('parti', null), 'parti');
  assert.equal(C.porteurPresent(null, ['a']), null);
  assert.deepEqual(plain(C.envyWho([{ id: 'p', s: ['k'], r: [] }], 'k', null)), ['p']);
  const L = [{ id: 'x', day: 'mar', at: 1, likes: { a: true } }, { id: 'y', day: 'mar', at: 2, likes: { p: true, q: true } }];
  assert.deepEqual(plain(C.ideesDuJour(L, 'mar', {}).map(i => i.id)), ['y', 'x']);
  /* U3320 (#332) : l'ordre du skipper passe devant ; les flèches s'arrêtent aux bouts */
  assert.deepEqual(plain(C.ideesDuJour(L, 'mar', {}, ['a'], ['x']).map(i => i.id)), ['x', 'y']);
  assert.deepEqual(plain([C.deplaceId(['a', 'b', 'c'], 'b', -1), C.deplaceId(['a', 'b'], 'a', -1), C.deplaceId(['a', 'b'], 'b', 1), C.deplaceId(['a'], 'z', 1)]), [['b', 'a', 'c'], ['a', 'b'], ['a', 'b'], ['a']]);
  assert.deepEqual(plain(C.ideesDuJour(L, 'mar', {}, ['a']).map(i => i.id)), ['x', 'y']);
});
test('U3161 bas de journée : les 8 jours ont leur place dans la semaine, même sans fiche (#316)', () => {
  const P = plain(C.planJours(['', 'sam', 'dim', 'dim', 'ven'], ['sam', 'dim', 'lun', 'ven', 's28']));
  assert.deepEqual(P.map(p => p.day), ['sam', 'dim', 'lun', 'ven', 's28']);
  assert.deepEqual(P.map(p => p.apres), [1, 3, 3, 4, 4]);
  assert.deepEqual(P.map(p => p.vide), [false, false, true, false, true]);
});

test('U327 lieu trouvé : ce qui est déjà saisi passe devant, ce que la recherche avait rempli est remplacé (#327)', () => {
  const A = { note: 'Glaces', url: 'https://a.example', img: 'https://a.example/a.jpg', imgc: 'A' };
  const B = { note: 'Crêpes', url: 'https://b.example', img: '', imgc: '' };
  const vide = C.lieuDansSaisie({}, A);
  assert.deepEqual([vide.stop, vide.note, vide.url, vide.img, vide.imgc], ['', 'Glaces', 'https://a.example', A.img, 'A']);
  const saisi = C.lieuDansSaisie({ stop: 'port', note: 'Ma note', url: 'https://moi.example', img: 'data:image/jpeg;base64,x', imgc: 'moi' }, A);
  assert.deepEqual([saisi.stop, saisi.note, saisi.url, saisi.img, saisi.imgc], ['port', 'Ma note', 'https://moi.example', 'data:image/jpeg;base64,x', 'moi']);
  const second = C.lieuDansSaisie(vide, B);
  assert.deepEqual([second.note, second.url, second.img, second.imgc], ['Crêpes', 'https://b.example', '', '']);
});

test('U245 double toucher : le même geste dans la demi-seconde est ignoré, pas un autre ni un geste plus tardif', () => {
  const v = {};
  assert.equal(C.doubleToucher(v, 'a', 0), false); assert.equal(C.doubleToucher(v, 'a', 200), true);
  assert.equal(C.doubleToucher(v, 'b', 200), false); assert.equal(C.doubleToucher(v, 'a', 800), false);
  const w = {};
  assert.equal(C.doubleToucher(w, 'port', 0, 100, 200), false);
  assert.equal(C.doubleToucher(w, 'plage', 200, 102, 205), true, 'autre bouton arrivé sous le doigt');
  assert.equal(C.doubleToucher(w, 'non', 200, 160, 200), false, 'bouton voisin touché exprès');
  assert.equal(C.doubleToucher(w, 'bord', 1100, 160, 200), false, 'plus tard');
});
/* ---------- tableau de bord d'usage (_source/usage-regles.js et usage-vues.js, #238) ---------- */
const TB = require('../usage-regles.js'), PG = require('../backup/page.js');
const lun = i => new Date(Date.UTC(2027, 3, 5) + i * 7 * D).toISOString().slice(0, 10);
const releveDe = (extra = {}) => ({ equipiers: 8, fiches_skipper: 1, proprietaire: true, sans_trace: 2, personnes: { quiz_joue: 4 }, quiz: {}, ...extra });
/* n semaines ; chaque semaine reçoit les gestes donnés (un tableau = une valeur par semaine) */
const voyageDe = (gestes, n, extra) => ({ semaines: Object.fromEntries(Array.from({ length: n }, (_, i) => [lun(i), Object.fromEntries(Object.entries(gestes).map(([g, v]) => [g, Array.isArray(v) ? v[i] : v]))])),
  existant: { [lun(n)]: releveDe(extra) } });
const CT = { depart: Date.UTC(2027, 7, 21), series: [{ id: 'vocab', nom: 'Les mots', questions: { vocab_a: 'A ?', vocab_b: '<b>B</b> ?' } }, { id: 'noeuds', nom: 'Les nœuds', questions: { noeuds_a: 'N ?' } }], epreuves: [{ id: 'ordre', nom: 'Ordre' }] };
const JUIN = Date.UTC(2027, 5, 3), classeDe = (T, g) => T.fonctions.find(f => f.g === g).classe;

test('U328 tableau : sert, peu, jamais, plus tard ; en hausse seulement pour 2 de plus (#238)', () => {
  const T = TB.tableau(voyageDe({ ouverte: [4, 4, 5, 7], escale: [3, 3, 4, 6], sac: [1, 0, 1, 1], resas: 0, meteo: 0 }, 4), CT, JUIN);
  assert.deepEqual(['escale', 'sac', 'resas', 'meteo'].map(g => classeDe(T, g)), ['sert', 'peu', 'jamais', 'saison']);
  assert.deepEqual(T.ouverte.tendance, { mot: 'hausse', bas: 4, haut: 5 });
  assert.equal(TB.tendance([4, 5, 6]).mot, 'stable');
  assert.equal(TB.tendance([6, 6, 4]).mot, 'baisse');
  assert.equal(TB.tendance([4, 7]), null);
  assert.equal(classeDe(TB.tableau(voyageDe({ ouverte: 5, meteo: 0 }, 4), CT, Date.UTC(2027, 7, 1)), 'meteo'), 'jamais', 'à moins de 30 jours du départ, la météo est attendue');
});

test('U329 tableau : sans recul ni compte skipper, aucun verdict ; « pas mesuré » n\'est pas 0 (#238)', () => {
  const court = TB.tableau(voyageDe({ ouverte: 3, escale: 0 }, 2), CT, JUIN);
  assert.equal(court.recul, false); assert.equal(classeDe(court, 'escale'), 'recul'); assert.equal(court.ouverte.tendance, null); assert.equal(court.faire.filter(a => a.t !== 'Relancer l’équipage').length, 0);
  const sansCompte = TB.tableau(voyageDe({ ouverte: 0 }, 4, { proprietaire: false }), CT, JUIN);
  assert.equal(sansCompte.ouverte, null); assert.equal(sansCompte.alertes[0][0], 'Gestes non mesurés');
  const T = TB.tableau(voyageDe({ ouverte: 6, v2: [0, 4, 4, 4], budget: [undefined, 2, 2, 2], revenu: [undefined, 1, 3, 3] }, 4), CT, JUIN);
  const b = T.fonctions.find(f => f.g === 'budget');
  assert.equal(b.points[0].v, null); assert.equal(b.sur, 4, 'les gestes récents se comparent à v2'); assert.equal(b.classe, 'sert');
  assert.equal(T.barres[1].revenus, null, 'première semaine v2 partielle');
  assert.equal(TB.tableau({}, CT, JUIN).sem, null);
});

test('U330 tableau, jeu : séries des listes du code seulement, questions ratées dès 3 réponses (#238)', () => {
  const T = TB.tableau(voyageDe({ ouverte: 4 }, 3, { quiz: { vocab: { joue: 3, fini: 1 }, '<img>': { joue: 9 } }, badges: { vocab: 2, ordre: 1 }, rate: { vocab_a: [1, 4], vocab_b: [3, 4], noeuds_a: [1, 2], inconnue: [9, 9] } }), CT, JUIN);
  assert.deepEqual(T.jeu.series.map(s => s.id), ['vocab']); assert.deepEqual(T.jeu.jamais.map(s => s.id), ['noeuds']);
  assert.deepEqual(T.jeu.ratees.map(q => q.q), ['<b>B</b> ?', 'A ?']); assert.equal(T.jeu.epreuves[0].v, 1);
  const ancien = TB.tableau(voyageDe({ ouverte: 4 }, 3), CT, JUIN);
  assert.equal(ancien.jeu.ratees, null); assert.equal(ancien.jeu.badges, null); assert.equal(ancien.jeu.epreuves, null);
});

test('U331 page du tableau : rien d\'extérieur, textes échappés, ni pourcentage ni chiffre écrit dans le dépôt (#238)', () => {
  const v = voyageDe({ ouverte: 6, escale: 5 }, 4, { rate: { vocab_b: [3, 4] } }), h = PG.page(v, CT, JUIN);
  assert.ok(h.includes('&lt;b&gt;B&lt;/b&gt; ?') && !h.includes('<b>B</b> ?'));
  assert.ok(!/(src|href)="https?:|url\(http|@import/.test(h), 'aucune ressource extérieure');
  const texte = h.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>|<[^>]*>/g, ' ');
  assert.ok(!texte.includes('%'));
  for (const s of ['s-resume', 's-fonctions', 's-equipage', 's-jeu', 's-f-escale']) assert.ok(h.includes('id="' + s + '"'), s);
  assert.ok(PG.page({}, CT, JUIN).includes('Aucune semaine relevée'));
  const os = require('node:os'), cp = require('node:child_process'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'ion27tab-')), u = path.join(d, 'u.json');
  fs.writeFileSync(u, JSON.stringify({ voyages: { abc: v } }));
  const run = (rep, out) => cp.spawnSync('node', [path.join(__dirname, '../backup/page.js'), u, rep, out], { encoding: 'utf8' });
  assert.equal(run('abc', path.join(d, 'p.html')).status, 0); assert.ok(fs.existsSync(path.join(d, 'p.html')));
  assert.equal(run('autre', path.join(d, 'q.html')).status, 1); assert.ok(!fs.existsSync(path.join(d, 'q.html')));
  assert.equal(run('abc', path.join(__dirname, 'page-interdite.html')).status, 1);
  const c = PG.contenu(path.join(__dirname, '..'));
  assert.equal(c.series.length, 19);
  fs.rmSync(d, { recursive: true, force: true });
});

test('U332 relevé : badges des listes du code, réponses ratées à partir de 3 seulement (#238)', () => {
  const crew = { a: { name: 'A', badges: ['vocab', 'vocab', 'ordre', '<img>'] }, b: { name: 'B', badges: 'vocab' }, c: { name: 'C' } };
  const quiz = { a: { a: { vocab_1: 130, vocab_2: 1 } }, b: { a: { vocab_1: 2, vocab_2: 100 } }, c: { a: { vocab_1: 100, vocab_2: 'x' } } };
  const u = BK.usageExistant({ crew, quiz }, { vocab: ['vocab_1', 'vocab_2'] }, null);
  assert.deepEqual(u.badges, { vocab: 1, ordre: 1 });
  assert.deepEqual(u.rate, { vocab_1: [1, 3] });
});

test('U333 page : revenus pas mesurés en gris, semaines vides hors du recul, saison utilisée jugée, mêmes épreuves que l\'appli (#238)', () => {
  const v = voyageDe({ ouverte: [0, 0, 3, 4], v2: [0, 0, 3, 4], revenu: [undefined, undefined, 1, 2], meteo: 2, hors_reseau: 1 }, 4);
  const h = PG.page(v, CT, JUIN), T = TB.tableau(v, CT, JUIN);
  assert.ok(h.includes('class="inconnu"') && h.includes('2 semaines sur 3'));
  assert.notEqual(classeDe(TB.tableau(voyageDe({ ouverte: 4, meteo: 2 }, 4), CT, JUIN), 'meteo'), 'saison');
  const coupe = voyageDe({ ouverte: 5 }, 4, { proprietaire: false });
  assert.equal(TB.tableau(coupe, CT, JUIN).semainesLues, 4, 'des ouvertures relevées restent lisibles');
  assert.equal(T.recul, false);
  const un = voyageDe({ ouverte: [0, 5, 5, 5], icone: 1 }, 4);
  assert.deepEqual(TB.tableau(un, CT, JUIN).ouverte.tendance, { mot: 'stable', bas: 5, haut: 5 }, 'une semaine vide ne fait pas la fourchette');
  assert.ok(TB.tableau(un, CT, JUIN).faire.some(a => a.d === '1 téléphone sur 5 passe par elle'));
  assert.ok(PG.page(voyageDe({ ouverte: 3 }, 3, { quiz: { vocab: { joue: 1, fini: 1 } } }), CT, JUIN).includes('1 série sur 2 jamais ouverte<'));
  const appli = fs.readFileSync(path.join(__dirname, '../ext/securite.js'), 'utf8'), c = PG.contenu(path.join(__dirname, '..'));
  for (const e of c.epreuves) assert.ok(appli.includes('{id:"' + e.id + '",nom:"' + e.nom + '"'), e.id);
  /* un geste compté sans ligne dans « Fonctions » doit être listé ici exprès */
  const hors = ['ouverte', 'icone', 'revenu', 'jours3', 'hors_reseau', 'v2', 'recherche', 'idee', 'quiz_ok', 'voyage', 'liste', 'gmaps', 'equipage', 'annonce', 'lien'];
  assert.deepEqual(BK.GESTES.filter(g => !hors.includes(g) && !TB.FONCTIONS.some(f => f.g === g)), []);
});

test('U236 super badge : catégorie entière seulement ; vide, inconnu ou en double ne comptent pas (#236)', () => {
  const F = [{ id: 'a', nom: 'A', icone: 'x', badges: ['un', 'deux'] }, { id: 'v', nom: 'V', icone: 'y', badges: [] }];
  const s = l => plain(C.superBadges(F, l)).map(c => [c.n, c.total, c.fini]);
  assert.deepEqual(s(['un']), [[1, 2, false], [0, 0, false]]);
  assert.deepEqual(s(['un', 'un', 'faux']), [[1, 2, false], [0, 0, false]]);
  assert.deepEqual(s(['deux', 'un']), [[2, 2, true], [0, 0, false]]);
  assert.deepEqual(s(undefined), [[0, 2, false], [0, 0, false]]);
});

/* ---------- programme modifié (#275) ---------- */
test('U2750 toute écriture de prog ou days passe par progSet, qui pose la date (#275)', () => {
  const src = path.join(__dirname, '..', 'ext');
  for (const d of ['ext', 'app']) for (const f of fs.readdirSync(path.join(__dirname, '..', d)).filter(f => f.endsWith('.js') && f !== 'modifs.js'))
    assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '..', d, f), 'utf8'), /ST\.(set|upd|add|move|del)\("(prog|days)"/, f);
  for (const m of ['skipper.js', 'carte.js', 'equipage.js'].flatMap(f => [...fs.readFileSync(path.join(src, f), 'utf8').matchAll(/progSet\(([^,]*),/g)]))
    assert.match(m[1], /^"(prog|days)"$/);
});
test('U2751 reçu : la date de modification n’est gardée que si c’est un nombre (#275)', () => {
  assert.equal(C.cleanProg({ a: { maj: 5 } }).a.maj, 5);
  assert.equal(C.cleanDays({ dim: { maj: 7 } }).dim.maj, 7);
  for (const v of ['5', -1, NaN, {}, true, 9e15]) {
    assert.ok(!('maj' in C.cleanProg({ a: { maj: v } }).a));
    assert.ok(!('maj' in C.cleanDays({ dim: { maj: v } }).dim));
  }
});
test('U2752 changé ou non : champs vides, coches et champs internes ne comptent pas (#275)', () => {
  const o = { name: 'Kioni', tip: '', star: 0, path: [[1, 2]] };
  assert.equal(C.majUtile(o, { name: 'Kioni', tip: '', serv: '', star: false, path: [[1, 2]] }), false);
  assert.equal(C.majUtile(o, { cok: ['fond'] }), false);
  assert.equal(C.majUtile(o, { rep: 'x', prop: 1 }), false);
  assert.equal(C.majUtile(o, { name: 'Vathi' }), true);
  assert.equal(C.majUtile({ _del: 1 }, { _del: false }), true);
  assert.equal(C.majUtile(undefined, { name: 'Neuf' }), true);
  assert.equal(C.majUtile({ seq: ['a', 'b'] }, { seq: ['b', 'a'] }), true);
});
test('U2753 non vus : par changement et non par date, 30 jours au plus, le plus récent d’abord (#275)', () => {
  const now = 100 * 864e5, K = C.majCles({ a: { maj: now - 40 * 864e5 }, b: { maj: now - 2 * 864e5 }, c: {} }, { dim: { maj: now - 864e5 } });
  assert.equal(K.length, 3);
  assert.deepEqual(plain(C.majNonVues(K, [], now).map(x => x.id)), ['dim', 'b']);
  assert.deepEqual(plain(C.majNonVues(K, [K.find(x => x.id === 'b').k], now).map(x => x.id)), ['dim']);
  /* horloge du skipper en avance : montré quand même */
  assert.equal(C.majNonVues([{ k: 'x', at: now + 3600e3 }], [], now).length, 1);
});
test('U2754 journée d’un spot, même supprimé (#275)', () => {
  assert.equal(C.jourSpot('a', [{ dim: ['b'] }, { lun: ['a'] }], ['mar']), 'lun');
  assert.equal(C.jourSpot('a', [{ dim: [] }], [undefined, 'mar']), 'mar');
  assert.equal(C.jourSpot('a', [{}], ['long', undefined]), '');
});
test('U2755 quand : jour de la semaine et heure, puis la date (#275)', () => {
  const at = new Date(2027, 7, 24, 8, 0).getTime();
  assert.equal(C.quandMaj(at, at + 3600e3), 'mardi 8 h');
  assert.equal(C.quandMaj(at + 5 * 60e3, at + 3600e3), 'mardi 8 h 05');
  assert.equal(C.quandMaj(at, at + 8 * 864e5), 'le 24 août à 8 h');
});
test('U256 vitrine : une photo de l\'équipage ne sort jamais, une photo d\'exemple libre de droits la remplace (#256)', () => {
  const ex = ['a', 'b', 'c'], perso = { id: 'i1', img: 'data:image/jpeg;base64,AAA', imgc: 'Zoé' };
  const v = plain(C.photoVisiteur(perso, ex));
  assert.ok(ex.includes(v.ex), 'aucune photo d\'exemple'); assert.equal(v.img, ''); assert.equal(v.imgc, '');
  assert.equal(C.photoVisiteur(perso, ex).ex, v.ex, 'la photo d\'exemple change d\'une fois à l\'autre');
  /* lue par le visiteur : la clé reçue est gardée, une clé inconnue est ignorée */
  assert.equal(C.photoVisiteur({ id: 'i1', img: '', ex: 'c' }, ex).ex, 'c');
  assert.equal(C.photoVisiteur({ id: 'i1', img: '', ex: '../x' }, ex).ex, '');
  assert.equal(C.cleanIdeas([{ id: 'a', t: 'x', ex: { y: 1 } }])[0].ex, '');
  /* sans liste d'exemples : la photo disparaît quand même */
  assert.deepEqual(plain(C.photoVisiteur(perso, [])), { img: '', ex: '', imgc: '' });
  /* une photo publiée ailleurs et son crédit restent ; une idée sans photo reste sans photo */
  assert.deepEqual(plain(C.photoVisiteur({ id: 'i2', img: 'https://upload.wikimedia.org/x.jpg', imgc: 'Auteur' }, ex)), { img: 'https://upload.wikimedia.org/x.jpg', ex: '', imgc: 'Auteur' });
  assert.deepEqual(plain(C.photoVisiteur({ id: 'i3' }, ex)), { img: '', ex: '', imgc: '' });
});
test('U3170 Google Maps : la fiche d\'un lieu vérifié, sinon le point ; déplacé, renommé ou inconnu, jamais un nom (#234)', () => {
  const F = { k: { n: 'Kioni, Ithaque', la: 38.4474, lo: 20.6945, q: 'Kioni, Ithaque' } }, o = { id: 'k', name: 'Kioni, Ithaque', la: 38.4474, lo: 20.6945 };
  const B = 'https://www.google.com/maps/search/?api=1&query=';
  assert.deepEqual(plain(C.gmapsLien(o, F)), { fiche: true, url: B + 'Kioni%2C%20Ithaque' });
  for (const x of [{ name: 'Chez nous' }, { la: 38.46 }, { lo: 20.70 }, { id: 'u1' }, { id: 'constructor' }]) {
    const p = { ...o, ...x }; assert.deepEqual(plain(C.gmapsLien(p, F)), { fiche: false, url: B + p.la + ',' + p.lo }, JSON.stringify(x));
  }
});

test('U1310 démo : une mise à jour par chemin n\'écrit jamais sur les objets de base (#131)', () => {
  const o = { a: { b: 1 } };
  C.setP(o, 'a.c', 2); C.setP(o, 'd.e.f', 3); C.setP(o, 'g', 4);
  assert.deepEqual(plain(o), { a: { b: 1, c: 2 }, d: { e: { f: 3 } }, g: 4 });
  /* dans le bac à sable : « Object » est celui de core.js */
  vm.runInContext('globalThis.T={};setP(T,"__proto__.pollue",1);setP(T,"a.__proto__.pollue",1);setP(T,"constructor.prototype.pollue",1);setP(T,"x.prototype",1)', box);
  assert.equal(vm.runInContext('({}).pollue', box), undefined);
  assert.equal(vm.runInContext('Object.prototype.hasOwnProperty.call(T,"x")&&"prototype" in T.x', box), false);
});

test('U1311 démo : ni dossier, ni fiche, ni compteur nommé « __proto__ » ne touche les objets de base (#131)', () => {
  const socle = fs.readFileSync(path.join(__dirname, '..', 'ext', 'socle.js'), 'utf8');
  const code = socle.slice(socle.indexOf('function makeLocal(K){'), socle.indexOf('return S}', socle.indexOf('function makeLocal(K){')) + 9);
  const b = { localStorage: { getItem: () => null, setItem: () => {} }, LS: { get: () => null, set: () => {} }, navigator: { onLine: true },
    addEventListener: () => {}, setTimeout: () => {}, console, rid: () => 'x', ISSK: false };
  vm.createContext(b);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'donnees', 'voyage.js'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', 'core.js'), 'utf8') + ';' + code, b);
  vm.runInContext('const S=makeLocal("u");S.upd("notes","__proto__",{pz1:1});S.upd("constructor","prototype",{pz2:1});S.set("__proto__","pz3",1);' +
    'S.set("notes","constructor",{pz4:1},true);S.upd("notes","toString",{pz7:1});S.plus("toString","call","pz8");S.plus("__proto__","x","pz5");S.set("notes","a",{v:1}); /* la fiche existe : upd ne crée plus (#324) */S.upd("notes","a",{"__proto__.pz6":1});S.upd("notes","a",{"b.c":2});' +
    'globalThis.sale=["pz1","pz2","pz3","pz4","pz5","pz6","x"].filter(k=>k in {});globalThis.obj="pz4" in Object||"pz7" in Object.prototype.toString||"pz8" in Function.prototype.call', b);
  assert.equal(b.sale.join(), ''); assert.equal(b.obj, false);
});

test('U129 le plafond des erreurs suit le jour du téléphone, pas celui de Londres (#129)', () => {
  assert.equal(C.jourLocal(new Date(2027, 7, 21, 0, 30)), '2027-08-21');
  assert.equal(C.jourLocal(new Date(2027, 7, 21, 23, 59)), '2027-08-21');
});

test('U346 prénom et présentation : quand demander qui on est (#346)', () => {
  const crew = [{ id: 'lea', name: 'Léa' }, { id: 'vide' }];
  assert.equal(C.sansPrenom(null, false, []), true);
  assert.equal(C.sansPrenom('lea', false, []), false); // équipage pas encore reçu : on ne redemande pas
  assert.equal(C.sansPrenom('lea', true, crew), false);
  assert.equal(C.sansPrenom('parti', true, crew), true);
  assert.equal(C.sansPrenom('vide', true, crew), true);
  const base = { vis: false, tk: 'k', me: null, vu: null };
  assert.equal(C.doitPresenter(base), true);
  for (const autre of [{ vis: true }, { tk: null }, { me: 'lea' }, { vu: '1' }]) assert.equal(C.doitPresenter({ ...base, ...autre }), false);
});

test('U330 photos du bateau reçues : emplacement connu, JPEG intégré seulement, image vide ignorée (#299)', () => {
  const img = 'data:image/jpeg;base64,abcd', slots = ['boatExt', 'boatSalon', 'boatBarre', 'boatMat'];
  assert.equal(C.boatPhId('boatExt'), 'photo-boatExt');
  const o = C.cleanBoatPh([{ id: 'fiche', nom: 'X' }, { id: 'photo-boatExt', img, mot: '  Au port  ' },
    { id: 'photo-boatSalon', img: 'https://a.example/x.jpg' }, { id: 'photo-boatBarre', img: '', mot: 'x' },
    { id: 'photo-boatMat', img, mot: { a: 1 } }, { id: 'photo-inconnu', img }], slots);
  assert.deepEqual(JSON.parse(JSON.stringify(o)), { boatExt: { img, mot: 'Au port' }, boatMat: { img, mot: '' } });
  assert.equal(Object.keys(C.cleanBoatPh([{ id: 'photo-boatExt', img: 'data:image/jpeg;base64,' + 'a'.repeat(350000) }], slots)).length, 0);
  assert.equal(C.cleanBoatPh([{ id: 'photo-boatExt', img, mot: 'm'.repeat(300) }], slots).boatExt.mot.length, 120);
  assert.equal(Object.keys(C.cleanBoatPh(null, slots)).length, 0);
});

/* ---------- vraie carte par zone (#242) ---------- */
test('U2420 carte : la projection et son retour tombent au même point, une unité vaut un mille (#242)', () => {
  for (const [la, lo] of [[38.98, 20.40], [38.62, 20.79], [38.25, 21.08], [45, 5]]) {
    const q = C.carteXY(la, lo), r = C.carteLL(q[0], q[1]);
    assert.ok(Math.abs(r[0] - la) < 1e-9 && Math.abs(r[1] - lo) < 1e-9);
  }
  const a = C.carteXY(38.60, 20.7), b = C.carteXY(38.60 + 1 / 60, 20.7);
  assert.ok(Math.abs((a[1] - b[1]) - C.carteMille(38.6)) < 0.01);
  assert.ok(C.carteMille(55) > 1.3, 'échelle corrigée loin au nord');
});
test('U2421 carte : un débord de la zone ne compte pas, un dézoom franc ou un départ ailleurs oui (#242)', () => {
  const bbox = [20.30, 38.20, 21.20, 39.00], z = C.zoneRect(bbox), cx = z.x + z.w / 2, cy = z.y + z.h / 2;
  const vue = (w, x = cx, y = cy, h = w * 2) => C.horsZone({ x: x - w / 2, y: y - h / 2, w }, h, bbox);
  assert.equal(vue(z.w * 0.8), false);
  assert.equal(vue(z.w * 1.2), false, 'vue d’ensemble sur téléphone, plus haute que la zone');
  assert.equal(vue(z.w * 1.3), true);
  assert.equal(vue(5, z.x - 3), true);
  assert.equal(vue(z.w * 3, cx, cy, z.h * 0.8), false, 'écran couché : la vue d’ensemble est large sans être un dézoom');
});
test('U2422 carte : marque de la copie gardée, ce qu’il reste à prendre, adresses refusées (#242)', () => {
  const v1 = [['cartes/z-1.pmtiles', 10, 'a'.repeat(16)], ['cartes/lib/m.js', 5, 'b'.repeat(16)]];
  const v2 = [['cartes/z-2.pmtiles', 12, 'c'.repeat(16)], v1[1]];
  assert.ok(C.carteAJour(v1, v1)); assert.ok(!C.carteAJour(v1, v2)); assert.ok(!C.carteAJour(null, v1));
  assert.deepEqual(plain(C.carteAPrendre(v2, v1.map(C.carteCle))), [v2[0]]);
  assert.ok(C.carteMarqueOk(v1));
  for (const f of [['https://ailleurs.example/x.js', 1, 'a'.repeat(16)], ['cartes/../index.html', 1, 'a'.repeat(16)], ['cartes/x.js', 0, 'a'.repeat(16)], ['cartes/x.js', 1, 'zz']]) assert.ok(!C.carteMarqueOk([f]));
  assert.ok(!C.carteMarqueOk({})); assert.ok(!C.carteMarqueOk([]));
  assert.equal(C.poids(7786350), '7,8 Mo'); assert.equal(C.poids(120000), '120 Ko');
});

test('U297 mode équipier : repère du même voyage, téléphone skipper, jamais un visiteur (#297)', () => {
  const o = { repere: 'cle', voyage: 'cle', sk: '1', vis: false };
  assert.equal(C.eqActif(o), true);
  for (const x of [{ repere: null }, { repere: 'autre' }, { repere: '', voyage: '' }, { sk: null }, { vis: true }]) assert.equal(C.eqActif({ ...o, ...x }), false, JSON.stringify(x));
});

/* ---------- traits du parcours et carte détaillée (#349) ---------- */
/* la carte dessinée, lue comme la carte détaillée : à terre = dans un des contours */
function carteDessinee(land) {
  /* côtés rangés par bande de latitude : seuls ceux de la bande du point peuvent compter. Même réponse, 30 s de moins (tous les parcourir à chaque point) */
  const cotes = land.map(P => { const la = P.map(q => q[0]), bas = Math.min(...la), pas = (Math.max(...la) - bas) / 256 || 1, bande = v => Math.floor((v - bas) / pas), B = Array.from({ length: 257 }, () => []);
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) for (let k = bande(Math.min(P[i][0], P[j][0])); k <= bande(Math.max(P[i][0], P[j][0])); k++) B[k].push([P[i], P[j]]);
    return { B, bande }; });
  return { terre: (la, lo) => cotes.some(({ B, bande }) => { let dans = false;
    for (const [a, b] of B[bande(la)] || []) if ((a[0] > la) !== (b[0] > la) && lo < a[1] + (la - a[0]) / (b[0] - a[0]) * (b[1] - a[1])) dans = !dans;
    return dans; }) };
}
/* certaines escales sont posées à terre (le repère, pas le mouillage) : le bout toléré va jusqu'à l'eau la plus proche,
   150 m au moins et 420 m au plus, pour qu'un repère mal placé se voie */
function versEau(fond, dessin) {
  return p => { for (let r = 0; r <= 390; r += 10) for (let a = 0; a < 360; a += 3) {
      const la = p[0] + r * Math.cos(a * Math.PI / 180) / 111195, lo = p[1] + r * Math.sin(a * Math.PI / 180) / 111195 / Math.cos(p[0] * Math.PI / 180);
      if (!fond.terre(la, lo) && !dessin.terre(la, lo)) return r; }
    return 0; }; /* aucune eau à 390 m : pas de tolérance en plus, le trait sera signalé */
}
test('U349 parcours : aucun trait à terre, sur la carte détaillée comme sur la carte dessinée, hors sortie et entrée de port (#349)', () => {
  const R = path.join(__dirname, '..'), M = require('./fond-mer.js');
  const zone = /fichier:"([^"]+\.pmtiles)"/.exec(fs.readFileSync(path.join(R, 'donnees', 'zones.js'), 'utf8'))[1];
  const fond = M.ouvrir(path.join(R, '..', zone));
  const land = JSON.parse(fs.readFileSync(path.join(R, 'geo', 'landS.json'))).map(p => p.pts);
  const routes = JSON.parse(fs.readFileSync(path.join(R, 'geo', 'routes3.json')));
  const dessin = carteDessinee(land);
  /* témoins : sans eux, un lecteur qui répondrait toujours « mer » (couche renommée dans un prochain fichier) passerait */
  for (const [nom, f] of [['détaillée', fond], ['dessinée', dessin]])
    assert.deepEqual([f.terre(38.70, 20.70), f.terre(38.55, 20.45)], [true, false], 'carte ' + nom + ' mal lue');
  const eau = versEau(fond, dessin);
  const fautes = [];
  for (const k in routes) { const pts = routes[k].pts, bouts = [pts[0], pts[pts.length - 1]].map(p => Math.max(150, eau(p) + 30));
    for (const [nom, f] of [['détaillée', fond], ['dessinée', dessin]])
      for (const s of M.aTerre(f, pts, bouts)) if (s.m > 15) fautes.push(`${k} (${nom}) : ${Math.round(s.m)} m vers ${s.ou.map(v => v.toFixed(4))}`); }
  assert.deepEqual(fautes, []);
});

test('U374 escale ajoutée : la route calculée ne passe à terre sur aucune des deux cartes, hors départ et arrivée (#374)', () => {
  const R = path.join(__dirname, '..'), M = require('./fond-mer.js'), lire = f => fs.readFileSync(path.join(R, 'donnees', f + '.js'), 'utf8');
  const zone = /fichier:"([^"]+\.pmtiles)"/.exec(lire('zones'))[1];
  const fond = M.ouvrir(path.join(R, '..', zone));
  const land = JSON.parse(fs.readFileSync(path.join(R, 'geo', 'landS.json'))).map(p => p.pts);
  const b = vm.createContext({});
  vm.runInContext(['voyage', 'photos', 'itineraire', 'escales'].map(lire).join('\n') + ';globalThis.ids={escales:STOPS0,trajets:SEGS}', b);
  const { escales, trajets } = plain(b.ids), dessin = carteDessinee(land), eau = versEau(fond, dessin), G = C.seaGrid(land);
  const bout = new Map(escales.map(s => [s.id, Math.max(150, eau([s.la, s.lo]) + 30)]));
  const prevus = new Set(Object.values(trajets).map(t => [t[0], t[1]].sort().join()));
  const fautes = []; let n = 0;
  /* toutes les liaisons qu'une escale ajoutée peut créer : à 15 MN au plus, hors trajets dessinés du programme */
  escales.forEach((A, i) => escales.slice(i + 1).forEach(B => {
    if (C.distNm([A.la, A.lo], [B.la, B.lo]) > 15 || prevus.has([A.id, B.id].sort().join())) return;
    n++;
    const r = plain(C.seaRoute(G, [A.la, A.lo], [B.la, B.lo]));
    for (const [nom, f] of [['détaillée', fond], ['dessinée', dessin]])
      for (const s of M.aTerre(f, r, [bout.get(A.id), bout.get(B.id)])) if (s.m > 15) fautes.push(`${A.id}-${B.id} (${nom}) : ${Math.round(s.m)} m vers ${s.ou.map(v => v.toFixed(4))}`);
  }));
  assert.ok(n > 50, 'trop peu de liaisons essayées : ' + n);
  assert.deepEqual(fautes, []);
});

test('U3741 escale posée librement près des 4 endroits : la route ne mord aucune côte à cet endroit (#374)', () => {
  const R = path.join(__dirname, '..'), M = require('./fond-mer.js');
  const zone = /fichier:"([^"]+\.pmtiles)"/.exec(fs.readFileSync(path.join(R, 'donnees', 'zones.js'), 'utf8'))[1];
  const fond = M.ouvrir(path.join(R, '..', zone));
  const land = JSON.parse(fs.readFileSync(path.join(R, 'geo', 'landS.json'))).map(p => p.pts);
  const dessin = carteDessinee(land), G = C.seaGrid(land), fautes = [];
  /* des points en mer tout autour de chaque endroit, reliés deux à deux dans les deux sens */
  for (const s of [[38.657, 20.734], [38.610, 20.940], [38.6735, 20.805], [38.373, 20.710]]) {
    const pts = [];
    for (const d of [500, 900, 1500]) for (let a = 0; a < 360; a += 30) {
      const p = [s[0] + d * Math.cos(a * Math.PI / 180) / 111195, s[1] + d * Math.sin(a * Math.PI / 180) / 111195 / Math.cos(s[0] * Math.PI / 180)];
      if (!fond.terre(p[0], p[1])) pts.push(p); }
    /* tout contre la pointe à l'est de Skorpios : la route partait de l'autre côté et la traversait */
    if (s[0] === 38.6735) pts.push([38.67614, 20.8028], [38.67284, 20.80503], [38.67590, 20.8018], [38.67313, 20.79753]);
    assert.ok(pts.length > 8, 'trop peu de points en mer vers ' + s);
    for (const a of pts) for (const b of pts) { if (a === b) continue;
      const r = plain(C.seaRoute(G, a, b));
      for (const [nom, f] of [['détaillée', fond], ['dessinée', dessin]])
        for (const x of M.aTerre(f, r, 150)) if (x.m > 15 && M.metres(x.ou, s) < 700) fautes.push(`(${nom}) ${Math.round(x.m)} m vers ${x.ou.map(v => v.toFixed(3))}`); }
  }
  assert.deepEqual([...new Set(fautes)], []);
});

/* ---------- la 3.0 livrée (#461) ---------- */
test('U3201 la 3.0 dans la vraie appli : tous ses fichiers y sont, sans interrupteur ni outil d’essai ; la démo n’en porte rien', () => {
  const R = path.join(__dirname, '..', '..'), v3 = path.join(__dirname, '..', 'v3'), lire = f => fs.readFileSync(f, 'utf8');
  const js = d => fs.readdirSync(path.join(v3, d)).filter(f => /\.js$/.test(f)).map(f => path.join(d, f)), fonctions = f => [...lire(path.join(v3, f)).matchAll(/^(?:async )?function\s+([A-Za-z_$][\w$]*)\s*\(/gm)].map(m => m[1]);
  const page = lire(path.join(R, 'index.html')), demo = lire(path.join(R, 'demo/index.html')), fb = lire(path.join(R, 'fb.js'));
  /* 1. chaque fonction de chaque fichier de la 3.0 est dans la page de l'équipage, aucune dans la démo */
  const L = [...js(''), ...js('tot')].flatMap(f => fonctions(f).map(n => [f, n])); assert.ok(L.length > 200, 'rien à chercher : le test ne prouverait rien');
  assert.deepEqual(L.filter(([, n]) => !page.includes('function ' + n + '(')), [], 'manque dans index.html'); assert.deepEqual(L.filter(([, n]) => demo.includes('function ' + n + '(')), [], 'en trop dans la démo');
  for (const mot of ['ouvrirVoyages', '-voyages', 'creerVoyage']) assert.ok(fb.includes(mot), 'fb.js sans « ' + mot + ' » (build_repo.py --fb)');
  /* la connexion des voyages s'ouvre à la demande, jamais au lancement (elle compte double chez chaque équipier) */
  assert.ok(!/ouvrirVoyages\(\)/.test(lire(path.join(v3, 'fb/entree.js')).replace(/\/\*[\s\S]*?\*\//g, '')), 'fb/entree.js ouvre la connexion des voyages au lancement');
  /* 2. les outils d'essai (base inventée, prises) ne sont que dans la recette */
  const E = js('essais'); assert.ok(E.length === 2 && fonctions('essais/voyage-memoire.js').includes('vyMemoire'), 'outils d’essai introuvables');
  for (const mot of ['function vyMemoire(', 'window.VYT=', 'window.HIT=', 'window.CVT=', 'window.COT=', 'demo-ideas', 'window.RECETTE=true']) assert.ok(!page.includes(mot) && !demo.includes(mot), 'dans une page publiée : ' + mot);
  assert.ok(/if REC: V3JS\+=sorted\(glob\.glob\(S\+'\/v3\/essais\/\*\.js'\)\)/.test(lire(path.join(R, '_source/scripts/build_repo.py'))), 'build_repo.py : essais/ réservé à la recette');
  /* 3. plus d'interrupteur, nulle part */
  for (const [f, t] of [['index.html', page], ['demo', demo], ['fb.js', fb], ...[...js(''), ...js('tot'), ...js('fb')].map(f => [f, lire(path.join(v3, f))])]) for (const mot of ['ion27:v3', 'v3=1', 'v3on', 'Essayer la 3.0', 'plus essayer']) assert.ok(!t.includes(mot), f + ' contient « ' + mot + ' »');
  /* 4. aucun contenu d'un vrai voyage passé, ni photo, dans ce qui est publié : l'appli n'a que le code qui les lit */
  assert.ok(!/data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]{400}/.test(page), 'une photo est écrite dans la page');
});
test('U4660 ouverture de secours : les repères de la 3.0 sont dans la page de l’équipage, ce qui reste ne porte aucune de ses fonctions et les noms attendus par l’appli y sont (#466)', () => {
  const R = path.join(__dirname, '..', '..'), page = fs.readFileSync(path.join(R, 'index.html'), 'utf8'), demo = fs.readFileSync(path.join(R, 'demo/index.html'), 'utf8');
  for (const r of ['\n/*@appli*/\n', '\n/*@choix*/\n', '\n/*@fin-choix*/\n', '\n/*@v3*/\n', '\n/*@fin-v3*/\n', '\nwindow.OUVERT=true;']) assert.equal(page.split(r).length, 2, 'repère absent ou en double : ' + r.trim());
  assert.ok(!demo.includes('ion27:secours') && !demo.includes('window.SECOURS'), 'la démo n’a pas la 3.0, ni son secours');
  assert.ok(page.includes('ion27:secours') && page.trimEnd().endsWith('</html>') && page.includes('<!-- appli complète -->\n</body>'), 'fin de page');
  /* la vraie fonction, sur la vraie page */
  const src = fs.readFileSync(path.join(__dirname, '..', 'v3/tot/secours.js'), 'utf8'), un = fs.readFileSync(path.join(__dirname, '..', 'demo-page/un-voyage.js'), 'utf8').replace(/^(?:\/\/~.*\n)+/, '');
  const f = new Function('UN_VOYAGE', 'window', /const NOTES=.*\n/.exec(src)[0] + /const APRES=[\s\S]*?(?=function sansLa3)/.exec(src)[0] + /function sansLa3[\s\S]*?\n\n/.exec(src)[0] + 'return sansLa3')(un, { APPV: 1 });
  const i = page.indexOf('\n/*@appli*/\n'), t = f(page.slice(0, page.indexOf('</script>', i))); assert.doesNotThrow(() => new vm.Script(t), 'la page de secours ne se lit pas');
  const v3 = path.join(__dirname, '..', 'v3'), js = d => fs.readdirSync(path.join(v3, d)).filter(x => /\.js$/.test(x)).map(x => path.join(d, x)), noms = [...js(''), ...js('tot')].flatMap(x => [...fs.readFileSync(path.join(v3, x), 'utf8').matchAll(/^(?:async )?function\s+([A-Za-z_$][\w$]*)\s*\(/gm)].map(m => m[1]));
  assert.ok(noms.length > 200); assert.deepEqual(noms.filter(n => t.includes('function ' + n + '(')), []);
  /* ce que l'appli appelle encore de choix.js est dans un-voyage.js : sinon la page de secours planterait aussi */
  const appelle = [...new Set([...t.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?<![\w$.])(co[A-Z][A-Za-z]*)\(/g)].map(m => m[1]))]; assert.deepEqual(appelle.filter(n => !new RegExp('[,\\s]' + n + '=').test(un) && !new RegExp('(function|const|let) ' + n + '\\b').test(t)), []);
  assert.throws(() => f('rien'), /repère absent/);
});
/* la fonction pure de « Vérifier mon compte » : quatre lignes, six en recette ; « non » accompagné de quoi faire */
test('U4693 « Vérifier mon compte », création de voyages (#469) : chaque condition de la base sur sa ligne, oui, non ou illisible, avec le geste ; ni clé ni compte', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'v3', 'mon-compte.js'), 'utf8'), f = /function cptCreer\(d,memes,rec\)\{[\s\S]*?\n {2}return L\}/.exec(src)[0];
  const cptCreer = new Function(f + ';return cptCreer')(), v = (d, m) => cptCreer(d, m).map(l => l[1]), oui = { proprio: 1, rattache: 1 };
  assert.deepEqual(v(null, -1), ['?']); assert.match(cptCreer(null, -1)[0][2], /Mes voyages/);
  assert.deepEqual(v({ google: 1, fiche: 1, rec: false, nommee: oui, vraie: null }, 1), ['oui', 'oui', 'oui', 'oui', 'oui']);
  assert.deepEqual(v({ google: 0, fiche: 0 }, 1), ['non', 'oui', 'non']); assert.deepEqual(v({ google: 1, fiche: -2 }, 0), ['oui', 'non']); /* autre compte : la fiche n'est pas lue */ assert.deepEqual(v({ google: -1, fiche: -1 }, 1), ['?', 'oui', '?']);
  /* fiche qui nomme une recette : la recette, puis sa vraie croisière */
  const FR = { google: 1, fiche: 1, rec: true, nommee: { proprio: 1, rattache: 0 }, vraie: { proprio: 0, rattache: -1 } }, R = cptCreer(FR, 1, true);
  assert.deepEqual(R.map(l => l[1]), ['oui', 'oui', 'oui', 'oui', 'non', 'non', '?']); assert.match(R[3][0], /une recette/); assert.match(R[5][0], /vraie croisière/); assert.match(R[4][2], /vraie appli/); assert.match(R[4][2], /Importer un voyage/); /* en recette : elle se répare seule */
  assert.match(cptCreer(FR, 1, false)[4][2], /Rouvre l'appli/); assert.doesNotMatch(cptCreer(FR, 1, false)[4][2], /Importer/);
  /* une vraie croisière nommée, sans rattachement : rien à faire depuis l'appli */
  assert.match(cptCreer({ google: 1, fiche: 1, rec: false, nommee: { proprio: 1, rattache: 0 }, vraie: null }, 1)[4][2], /capture/);
  assert.ok(R.every(l => l.length === 3 && l[2].length > 10 && !l.join(' ').includes('@')));
});
test('U4694 import refusé (#469) : le message nomme l\'écriture refusée ; créer et rouvrir sont distingués ; avant toute écriture, il parle du fichier, pas du compte', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'v3', 'voyage-import.js'), 'utf8'), f = /function vyRefusDit\(etape\)\{[\s\S]*?"\)\}/.exec(src)[0];
  const dit = new Function(f + ';return vyRefusDit')();
  assert.match(dit('fiche'), /créer ce voyage.*Vérifier mon compte/); assert.match(dit('reprise'), /rouvrir ce voyage déjà entré/); assert.match(dit('contenu'), /jours et les lieux/); assert.match(dit('photos'), /une photo/); assert.match(dit('fin'), /dernières écritures/);
  assert.match(dit(''), /trop gros/); assert.ok(!/Vérifier mon compte|créer/.test(dit('') + dit('reprise') + dit('contenu') + dit('photos') + dit('fin')));
});

test('U3202 « Vérifier mon compte » : oui, non ou illisible pour chaque point ; la vraie appli ne parle ni de recette ni d’un autre voyage', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'v3', 'mon-compte.js'), 'utf8'), f = /function cptLignes\(r,rec\)\{[\s\S]*?:\[\]\)\]\}/.exec(src)[0];
  const cptLignes = new Function(f + ';return cptLignes')();
  const L = cptLignes({ jeton: { google: true, adresse: false }, ici: { proprio: 1, rattache: 0 }, vrai: { proprio: -1, rattache: 1 } }, true), V = cptLignes({ jeton: { google: false, adresse: true }, ici: { proprio: -1, rattache: 1 }, vrai: null }, false);
  assert.deepEqual(L.map(l => l[1]), ['oui', 'non', 'oui', 'non', '?', 'oui']); assert.deepEqual(V.map(l => l[1]), ['non', 'oui', '?', 'oui']);
  assert.ok([...L, ...V].every(l => l.length === 3 && l[2].length > 10 && !l.join(' ').includes('@'))); assert.ok(!/recette|fil/i.test(JSON.stringify(V)), JSON.stringify(V));
});

test('U3951 qui peut lire un voyage passé : le bloc selon la connexion, les adresses protégées, un message par erreur (#395)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'v3', 'voyages-acces.js'), 'utf8');
  /* le voyage inventé se lit dès le début de son import : une création interrompue reste visible, donc effaçable */
  assert.ok(/B\.creer\(v,Object\.assign\(vaFicheEssai\(\)/.test(src), 'fiche du voyage inventé créée sans dates ni format');
  const { vaHtml, vaMessage, vaInvente, vaPassee } = new Function(/function vaMessage[\s\S]*?\n(?=\/\* le menu du skipper)/.exec(src)[0] + /function vaInvente[^\n]*/.exec(src)[0] + /function vaPassee[^\n]*/.exec(src)[0] + ';return{vaHtml,vaMessage,vaInvente,vaPassee}')();
  /* le journal de l'appli ne doit jamais recevoir un message de la base sur un voyage passé (chemin, adresse désignée) */
  { const recu = [], faux = { warn: (...x) => recu.push(x.join(' ')), error: (...x) => recu.push(x.join(' ')) };
    new Function('console', 'localStorage', 'document', 'location', fs.readFileSync(path.join(__dirname, '..', 'v3', 'entree.js'), 'utf8'))(faux, { getItem: () => null }, { documentElement: { classList: { add() {} } } }, { hash: '' });
    faux.warn('@firebase/firestore:', 'RestConnection RPC \'Commit\' failed', { writes: [{ update: { name: 'projects/p/databases/(default)/documents/acces/rec-essai-x_abc', fields: { a: { stringValue: 'ami@example.com' } } } }] });
    faux.error(new Error('Missing permissions on voyages/rec-essai-x')); const boucle = {}; boucle.moi = boucle; faux.warn('illisible', boucle); faux.warn('trips/abc : avertissement ordinaire');
    faux.warn('RPC RunQuery failed', { structuredQuery: { from: [{ collectionId: 'acces' }], where: { value: { stringValue: 'moi@example.com' } } } });
    /* passer en historique écrit d'abord skippers/<compte> = {k: la clé du lien d'équipage} : une requête ratée ne la laisse pas au journal (relecture 3.0.0) */
    faux.warn('RestConnection RPC \'Commit\' failed', { writes: [{ update: { name: 'projects/p/databases/(default)/documents/skippers/uid1', fields: { k: { stringValue: 'clesecrete0123456789' } } } }] }); assert.ok(!/clesecrete/.test(recu.pop()), 'clé du lien au journal');
    assert.deepEqual(recu, ['voyages passés : message de la base masqué', 'voyages passés : message de la base masqué', 'voyages passés : message de la base masqué', 'trips/abc : avertissement ordinaire', 'voyages passés : message de la base masqué']); }
  const e = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), E = o => Object.assign({ etat: null, liste: null, v: null, acces: null, remis: null }, o);
  const boutons = h => [...h.matchAll(/data-va="([a-z]+)"/g)].map(m => m[1]), moi = { google: true, adresse: true };
  const H = (E0, o) => vaHtml(E(E0), Object.assign({ ouvrable: true, base: true, lie: true, moi, compte: 'm@example.com', rec: true }, o), e);
  assert.deepEqual(boutons(H({}, { ouvrable: false, base: false })), [], 'mode démo : rien à toucher');
  assert.deepEqual(boutons(H({}, { base: false })), ['ou'], 'connexion pas encore ouverte : « Ouvrir »');
  assert.match(H({ etat: 'unavailable' }, { base: false }), /Pas de réseau/);
  /* pas encore de compte Google dans « Mode skipper » : pas de connexion ici (elle changerait l'identité de l'appareil plus tard) */
  assert.deepEqual(boutons(H({}, { moi: { google: false, adresse: false }, lie: false })), []); assert.match(H({}, { moi: { google: false, adresse: false }, lie: false }), /d&#39;abord avec Google dans « Mode skipper »|d'abord avec Google dans « Mode skipper »/);
  assert.deepEqual(boutons(H({}, { moi: { google: false, adresse: false } })), ['co']);
  assert.match(H({ etat: 'popup-closed-by-user' }, { moi: { google: false, adresse: false } }), /Fenêtre Google fermée : rien n&#39;a changé/);
  assert.deepEqual(boutons(H({})), ['ch', 'de', 'li']);
  assert.deepEqual(boutons(H({ etat: '…', liste: [] })), [], 'pendant un geste : rien à toucher');
  assert.match(H({}, { moi: { google: true, adresse: false }, compte: '' }), /ne pourra rien lire/);
  /* aucun voyage : le voyage inventé n'est proposé qu'en recette */
  assert.deepEqual(boutons(H({ liste: [] })), ['ch', 'de', 'li', 'inv']); assert.deepEqual(boutons(H({ liste: [] }, { rec: false })), ['ch', 'de', 'li']);
  /* voyages à moi et voyages ouverts : séparés ; un voyage ouvert n'offre aucun geste */
  const liste = [{ id: 'rec-a', titre: 'Naples <b>', mien: true }, { id: 'rec-b', titre: 'Ouvert', mien: false }];
  let h = H({ liste });
  assert.deepEqual(boutons(h), ['ch', 'de', 'li', 'v']); assert.ok(h.includes('Naples &#60;b&#62;') && !h.includes('Naples <b>'), 'titre protégé');
  assert.ok(h.indexOf('On t\'a ouvert') < h.indexOf('Ouvert') && h.indexOf('Ouvert') < h.indexOf('Tes voyages'));
  /* voyage choisi : les personnes, retirer, remettre, désigner ; la saisie en cours survit au redessin */
  h = H({ liste, v: 'rec-a', acces: [{ id: 'rec-a_1', a: 'ami"><i>@example.com' }], remis: 'x@example.com', saisie: 'moitie@exa"' });
  assert.deepEqual(boutons(h), ['ch', 'de', 'li', 'v', 'ret', 'rem', 'add']); assert.ok(!h.includes('"><i>'), 'adresse protégée');
  assert.ok(!h.includes('x@example.com'), 'l\'adresse retirée n\'est pas réaffichée'); assert.ok(h.includes('value="moitie@exa&#34;"'), 'saisie gardée et protégée');
  assert.match(H({ liste, v: 'rec-a', acces: [] }), /toi seul le vois/);
  assert.match(H({ liste, v: 'rec-a', acces: [], etat: 'timeout' }), /Actualiser » pour voir si c&#39;est passé/);
  assert.deepEqual(boutons(H({ liste, v: 'rec-b', acces: [] })), ['ch', 'de', 'li', 'v'], 'voyage ouvert par un autre : pas de liste d\'accès');
  /* messages : toujours quoi faire, jamais vide, jamais le code brut */
  assert.match(H({}, { autre: true }), /pas le compte Google de « Mode skipper »/); assert.doesNotMatch(H({}), /pas le compte Google de/);
  assert.doesNotMatch(vaMessage('unavailable'), /rien n'a changé/, 'sans réseau, on ne promet pas que rien n\'a changé'); assert.equal(vaMessage('network-request-failed'), vaMessage('unavailable')); assert.doesNotMatch(vaMessage('autre'), /Actualiser/);
  for (const c of ['unavailable', 'timeout', 'autre', 'network-request-failed', 'permission-denied', 'adresse', 'popup-closed-by-user', 'popup-blocked', 'erreur', 'inconnu', undefined]) { const m = vaMessage(c); assert.ok(m.length > 20 && !(String(c).includes('-') && m.includes(String(c))), 'message pour ' + c); }
  assert.match(vaMessage('unavailable'), /réseau/); assert.match(vaMessage('adresse'), /adresse/);
  /* réponse perdue : le geste est passé si la liste relue montre l'adresse (saisie avec majuscules et espaces comprise) */
  assert.equal(vaPassee([{ id: 'x', a: 'ami@example.com' }], '  Ami@Example.COM '), true); assert.equal(vaPassee([{ id: 'x', a: 'ami@example.com' }], 'autre@example.com'), false);
  for (const [L, a] of [[null, 'a@example.com'], [[], 'a@example.com'], [[{ a: '' }], ''], [[{ a: 'a@example.com' }], null], [[null], 'a@example.com']]) assert.equal(vaPassee(L, a), false);
  assert.equal(vaInvente('AbC-12_xyZ' + 'q'.repeat(40)), 'rec-essai-abc12xyz' + 'q'.repeat(12)); assert.match(vaInvente('Uid'), /^rec-[a-z0-9-]{1,36}$/);
});

/* ---------- voyage lu par rôles (#73) ---------- */
/* Les données de l'équipage désignent les jours, escales et trajets par leur identifiant : on peut
   en ajouter, jamais en renommer ni en retirer (voyage-fige.json, figé sur la 2.17). */
test('U170 identifiants du voyage : aucun de ceux de la 2.17 ne disparaît', () => {
  const b = vm.createContext({});
  vm.runInContext(['voyage', 'photos', 'itineraire', 'escales'].map(f => fs.readFileSync(path.join(__dirname, '..', 'donnees', f + '.js'), 'utf8')).join('\n') +
    ';globalThis.ids={jours:VOYAGE.jours.map(j=>j.id),escales:STOPS0.map(o=>o.id),sorties:POIS0.map(o=>o.id),longs:Object.keys(LONGD),trajets:Object.keys(SEGS),photos:Object.keys(PH),roles:VOYAGE.roles}', b);
  const ids = plain(b.ids), fige = require('./voyage-fige.json');
  for (const k in fige) assert.deepEqual(fige[k].filter(x => !ids[k].includes(x)), [], k);
  const r = ids.roles, jours = ids.jours;
  [r.premier, r.dernier, r.finNav, r.parDefaut, r.avantLongues, ...r.longues].forEach(j => assert.ok(jours.includes(j), j));
  [...r.debutLongue.escales, ...r.debutLongue.sorties].forEach(x => assert.ok(ids.escales.includes(x), x));
  assert.ok(ids.escales.includes(r.base)); assert.deepEqual(r.longues.filter(j => !ids.longs.includes(j)), []);
});

/* Dates du voyage calculées à l'appel (#435) : un bac à sable neuf, dont on change le voyage après le chargement. */
test('U435 dates du voyage : relues à chaque appel, les mêmes qu’avant pour l’Ionienne, et rien de figé au chargement', () => {
  const src = path.join(__dirname, '..'), b = vm.createContext({ NAV_T: [], ACT_T: [], PHOTOS: {}, PH: {}, URLSearchParams });
  vm.runInContext(['donnees/voyage.js', 'core.js'].map(f => fs.readFileSync(path.join(src, f), 'utf8')).join('\n') +
    ';Object.assign(globalThis,{changer:v=>Object.assign(VOYAGE,v),departVoyage,finVoyage,joursVoyage,joursEscale,joursLongs,dateNuit,dateDuJour,jourLe,cnJour,periodeVoyage,jourIdee,cleanCarnet,wxProche})', b);
  /* l'Ionienne : les valeurs d'avant, écrites en clair */
  assert.equal(b.departVoyage(), surPlace(2027, 7, 21, 14, 15).getTime()); assert.equal(b.finVoyage(), surPlace(2027, 7, 28, 21, 0).getTime());
  assert.deepEqual(plain(b.joursVoyage()), ['sam', 'dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 's28']);
  assert.deepEqual(plain(b.joursEscale()), ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven']);
  assert.deepEqual(['sam', 'dim', 'ven', 's28', 'nimporte', undefined].map(d => b.dateNuit(d)), ['2027-08-21', '2027-08-22', '2027-08-27', '', '', '']);
  assert.equal(b.jourIdee(true, 's28'), ''); assert.equal(b.jourIdee(false, 's28'), 's28');
  assert.equal(b.wxProche({ sam: 1, mar: 1 }, 'dim'), 'sam');
  /* le voyage change après le chargement : tout suit */
  b.changer({ depart: '2027-09-04T09:00', retour: '2027-09-06T12:00', jours: [{ id: 'sam', le: '2027-09-04' }, { id: 'dim', le: '2027-09-05' }, { id: 's28', le: '2027-09-06' }] });
  assert.equal(b.departVoyage(), surPlace(2027, 8, 4, 9, 0).getTime()); assert.equal(b.finVoyage(), surPlace(2027, 8, 6, 12, 0).getTime());
  assert.deepEqual(plain(b.joursVoyage()), ['sam', 'dim', 's28']); assert.deepEqual(plain(b.joursEscale()), ['dim']); assert.equal(b.dateNuit('dim'), '2027-09-05');
  assert.equal(b.jourIdee(true, 'lun'), ''); assert.deepEqual(plain(b.cleanCarnet([{ id: 'a', day: 'lun', text: 'x' }, { id: 'b', day: 'dim', text: 'y' }]).map(d => d.id)), ['b']);
  /* garde-fou : aucune constante de tête de fichier ne garde une valeur tirée du voyage (une fonction, oui).
     Limite : ne voit que les déclarations en début de ligne. */
  const fige = t => t.split('\n').filter(l => /^(const|let|var) /.test(l)).flatMap(l => l.split(/,(?=[A-Za-z_$][\w$]*=)/)).filter(l => {
    const i = l.search(/\b(VOYAGE\b(?!=)|(departVoyage|finVoyage|joursVoyage|joursEscale|joursLongs|dateDuJour|dateNuit|jourLe|periodeVoyage|zoneVoyage)\()/); return i >= 0 && !l.slice(0, i).includes('=>'); });
  assert.equal(fige('const DEP=voyageLe(VOYAGE.depart),X=1;').length, 1); assert.equal(fige('const A=()=>VOYAGE.annee,B=joursVoyage();').length, 1); assert.equal(fige('const A=d=>VOYAGE.annee;').length, 0);
  const lus = ['core.js', 'ext.js', ...['app', 'ext', 'donnees'].flatMap(d => fs.readdirSync(path.join(src, d)).filter(f => f.endsWith('.js')).map(f => d + '/' + f))];
  assert.ok(lus.length > 35); assert.deepEqual(lus.flatMap(f => fige(fs.readFileSync(path.join(src, f), 'utf8')).map(l => f + ' : ' + l.slice(0, 90))), []);
});

/* Un voyage sur deux mois ou deux années, avec ou sans option longue (#448) */
test('U448 voyage à cheval sur deux mois ou deux années : jours dans l’ordre, bonne date, période, aujourd’hui à minuit et carnet à 4 h', () => {
  const src = path.join(__dirname, '..'), b = vm.createContext({ NAV_T: [], ACT_T: [], PHOTOS: {}, PH: {}, URLSearchParams });
  vm.runInContext(['donnees/voyage.js', 'donnees/photos.js', 'donnees/itineraire.js', 'core.js'].map(f => fs.readFileSync(path.join(src, f), 'utf8').replace(/^const PHOTOS=.*$/m, '')).join('\n').replace('const PH=', 'PH=') +
    ';Object.assign(globalThis,{VOYAGE,DAYS0,LONGD,fsProblem,joursVoyage,joursLongs,joursEscale,dateDuJour,dateNuit,jourLe,cnJour,periodeVoyage,departVoyage})', b);
  const V = b.VOYAGE, t = (...x) => new Date(...x);
  /* l'Ionienne : la base l'accepterait telle quelle, et ses deux listes de jours disent la même chose */
  assert.equal(b.fsProblem(V), ''); assert.equal(b.periodeVoyage('→'), '21 → 28 août 2027'); assert.deepEqual(plain(b.joursLongs()), ['jeu', 'ven']);
  assert.equal(new Date(b.departVoyage()).getTime(), surPlace(2027, 7, 21, 14, 15).getTime());
  const SEM = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'], MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  assert.deepEqual(plain(b.DAYS0.map(d => [d.id, d.d, d.D])), plain(V.jours.map(j => { const [a, m, n] = j.le.split('-').map(Number), s = SEM[t(a, m - 1, n).getDay()]; return [j.id, s.slice(0, 2) + ' ' + n, s + ' ' + n + ' ' + MOIS[m - 1]]; })));
  assert.ok(V.jours.every(j => j.id.length === 3)); assert.deepEqual(Object.keys(b.LONGD), plain(V.longue.jours && Object.keys(V.longue.jours)));
  assert.equal(b.jourLe(surPlace(2027, 7, 21, 0, 0)), 'sam'); assert.equal(b.jourLe(surPlace(2027, 7, 20, 23, 59)), ''); assert.equal(b.jourLe(surPlace(2028, 7, 21, 12)), ''); assert.equal(b.jourLe(surPlace(2027, 6, 21, 12)), '');
  /* 28 août → 4 septembre */
  const ids = ['sam', 'dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 's28'], du = l => ids.slice(0, l.length).map((id, i) => ({ id, le: l[i] }));
  V.jours = du(['2027-08-28', '2027-08-29', '2027-08-30', '2027-08-31', '2027-09-01', '2027-09-02', '2027-09-03', '2027-09-04']);
  assert.deepEqual(plain(b.joursVoyage()), ids); assert.equal(b.dateNuit('mer'), '2027-09-01'); assert.equal(b.dateNuit('s28'), ''); assert.equal(b.dateDuJour('s28'), '2027-09-04');
  assert.equal(b.periodeVoyage('→'), '28 août → 4 septembre 2027');
  assert.equal(b.jourLe(surPlace(2027, 8, 1, 2)), 'mer'); assert.equal(b.cnJour(surPlace(2027, 8, 1, 2).getTime()), 'mar'); assert.equal(b.cnJour(surPlace(2027, 8, 1, 4).getTime()), 'mer');
  /* 30 décembre → 2 janvier, sans option longue */
  V.jours = du(['2027-12-30', '2027-12-31', '2028-01-01', '2028-01-02']); delete V.roles.longues;
  assert.deepEqual(plain(b.joursVoyage()), ids.slice(0, 4)); assert.equal(b.periodeVoyage('–'), '30 décembre 2027 – 2 janvier 2028'); assert.deepEqual(plain(b.joursLongs()), []);
  assert.equal(b.jourLe(surPlace(2028, 0, 1, 2)), 'lun'); assert.equal(b.cnJour(surPlace(2028, 0, 1, 2).getTime()), 'dim');
});

/* Règles et phrases de la semaine, dans les données du voyage (#450) */
test('U450 règles de journée lues dans le voyage : une règle absente ne dit rien, le bon jour est nommé, vitesse du bateau', () => {
  const src = path.join(__dirname, '..'), b = vm.createContext({ PHOTOS: {}, PH: {}, NAV_T: [], ACT_T: [], URLSearchParams });
  vm.runInContext(['donnees/voyage.js', 'core.js'].map(f => fs.readFileSync(path.join(src, f), 'utf8')).join('\n') + ';Object.assign(globalThis,{VOYAGE,dayAlerts,nomJour,plageEscale,gpsInfo,fsProblem})', b);
  const V = b.VOYAGE, a = d => plain(b.dayAlerts({ types: ['bain', 'nuit'], night: 'nuit', miles: 10, id: 'lun', ...d }));
  /* l'Ionienne : mot pour mot comme avant */
  assert.equal(b.fsProblem(V), '');
  assert.deepEqual(a({ miles: 26 }), ['Plus de 25 MN dans la journée']); assert.deepEqual(a({ miles: 25 }), []);
  assert.deepEqual(a({ id: 'sam', miles: 7, night: 'base' }), ['Départ vers 20 h : garder une étape très courte']); assert.deepEqual(a({ id: 'sam', miles: 6, night: 'port' }), []);
  assert.deepEqual(a({ id: 'ven' }), ['Le vendredi doit finir à la base']);
  assert.deepEqual(a({ id: 'ven', miles: 36, types: ['bain', 'base'], night: 'base' }), ['Plus de 25 MN dans la journée', 'Retour à la base tard (après 15 h 30 en partant à 8 h)']);
  assert.deepEqual(a({ night: 'port' }), ['Pas de nuit au mouillage']); assert.equal(b.plageEscale(), 'du dimanche au vendredi');
  const gps = () => b.gpsInfo({ la: 38, lo: 20 }, [{ id: 'x', short: 'X', la: 38.183, lo: 20 }]).text; assert.match(gps(), /≈ 2 h à 5,5 nœuds$/);
  V.noeuds = 11; assert.match(gps(), /≈ 1 h à 11 nœuds$/); V.noeuds = 5.5;
  /* la même semaine, un jour plus tard : les phrases suivent */
  V.jours.forEach((j, i) => { j.le = '2027-08-' + String(22 + i).padStart(2, '0'); });
  assert.deepEqual(a({ id: 'ven' }), ['Le samedi doit finir à la base']); assert.equal(b.plageEscale(), 'du lundi au samedi'); assert.equal(b.nomJour('zzz'), '');
  V.jours = V.jours.slice(0, 2); assert.equal(b.plageEscale(), 'le lundi'); V.jours = V.jours.slice(0, 1); assert.equal(b.plageEscale(), 'entre l’arrivée et le départ'.replace('’', "'"));
  /* sans départ tard, sans retour à la base, sans rien */
  delete V.regles.premier; delete V.regles.retour; assert.deepEqual(a({ id: 'sam', miles: 20 }), []); assert.deepEqual(a({ id: 'ven' }), []); assert.equal(a({ miles: 26 }).length, 1);
  delete V.regles; assert.deepEqual(a({ id: 'sam', miles: 99, night: 'port' }), []);
});

/* ---------- la démo à partager (#345) ---------- */
const RACINE = path.join(__dirname, '..', '..'), lireR = f => fs.readFileSync(path.join(RACINE, f), 'utf8');
test('U345 page de démo : sans base ni manifeste, cachée des moteurs, la cale avant tout script, aucune donnée d’essai de la recette', () => {
  const h = lireR('demo/index.html');
  assert.ok(!h.includes('src="config.js"') && !h.includes('rel="manifest"') && !h.includes('window.PRODV=') && !h.includes('function demoData'));
  assert.ok(h.includes('<meta name="robots" content="noindex">'));
  assert.ok(h.indexOf('mémoire non isolée') > 0 && h.indexOf('mémoire non isolée') < h.indexOf('</script>'), 'la cale est le premier script');
  assert.ok(!h.includes('src="photos/') && h.includes('href="../icons/'), 'les images de l’appli sont lues un cran plus haut');
  assert.ok(!lireR('index.html').includes('DEMO_CONTENU'), 'rien de la démo dans la vraie appli');
});
test('U3450 photos de la démo : des copies réduites (jamais les originaux), nettes, sans données cachées (lieu, appareil)', () => {
  // largeur et hauteur lues dans l'en-tête JPEG (marqueurs SOF0 à SOF2), sans dépendance
  const taille = o => { for (let i = 2; i < o.length;) { const m = o[i + 1]; if (m >= 0xc0 && m <= 0xc2) return [o.readUInt16BE(i + 7), o.readUInt16BE(i + 5)]; i += 2 + o.readUInt16BE(i + 2); } return [0, 0]; };
  for (const n of [1, 2, 3, 4]) { const o = fs.readFileSync(path.join(RACINE, 'demo', 'photos', 'np' + n + '.jpg'));
    const cote = Math.max(...taille(o)); assert.ok(cote >= 1000 && cote <= 1200, n + ' : ' + cote + ' px'); assert.ok(o.length < 300000, n + ' : ' + o.length + ' octets');
    assert.equal(o.indexOf('Exif'), -1); assert.equal(o.indexOf('http://ns.adobe.com'), -1); }
});
test('U3451 copie hors ligne : la démo n’y entre jamais', () => {
  const ecoutes = {}, base = 'https://x.test/appli/';
  const s = vm.createContext({ URL, Request: class {}, location: new URL(base + 'sw.js'), caches: { match: () => Promise.resolve(), open: () => Promise.resolve() }, fetch: () => Promise.resolve(),
    self: { registration: { scope: base }, addEventListener: (t, f) => { ecoutes[t] = f; } } });
  vm.runInContext(lireR('sw.js'), s);
  for (const rel of ['demo', 'demo/', 'demo/index.html', 'demo/photos/np1.jpg']) { let pris = false;
    ecoutes.fetch({ request: { method: 'GET', url: base + rel, mode: 'navigate' }, respondWith: () => { pris = true; }, waitUntil: () => {} }); assert.equal(pris, false, rel); }
});

/* ---------- « Ce qui sert » dans l'appli (#238) : ce que le téléphone lit et garde ---------- */
const USR = require('../usage-regles.js');
const UJ = Date.parse('2027-03-18T12:00:00Z'); // un jeudi
test('U2380 semaines à lire : closes seulement, 26 au plus (#238)', () => {
  const l = USR.aLire(UJ);
  assert.equal(l.length, 26); assert.equal(l[25], '2027-03-08'); assert.ok(l.every(s => Date.parse(s) + 10 * 864e5 <= UJ));
});
test('U2381 semaine pas reçue : jamais un zéro ; rien avant la première fiche (#238)', () => {
  const lus = Object.fromEntries(USR.aLire(UJ).map(s => [s, null])); Object.assign(lus, { '2027-02-22': { ouverte: 3 } }); delete lus['2027-03-01'];
  const r = plain(USR.semainesRecues(lus, UJ));
  assert.deepEqual(Object.keys(r.semaines), ['2027-02-22', '2027-03-08']); // le 1er mars n'a pas répondu
  assert.equal(r.semaines['2027-03-08'].ouverte, 0); assert.deepEqual(r.manquent, ['2027-03-01']);
  delete lus['2027-02-22']; delete lus[USR.aLire(UJ)[0]]; // la plus ancienne et la première mesurée échouent : signalées aussi
  assert.equal(USR.semainesRecues(lus, UJ).manquent.length, 3);
  const rien = plain(USR.semainesRecues({}, UJ)); assert.deepEqual(rien.semaines, {}); assert.equal(rien.manquent.length, 26);
});
test('U2382 totaux de l’équipe : le téléphone trouve les mêmes chiffres que le robot (#238)', () => {
  const data = { crew: { s: { name: 'S', uids: ['o'] }, a: { name: 'A', badges: ['vocab'] }, b: { name: 'B' } }, ideas: { i: { t: 'x', by: 'a', likes: { a: true, b: true } } },
    polls: { p: { q: 'q', opts: ['1', '2'], votes: { b: 0 }, by: 'a' } }, bring: { o: { t: 'sel', who: 'b', by: 'b' } }, quiz: { a: { a: { n_1: 100, n_2: 2 } }, b: { a: { n_1: 1 } } } };
  const listes = Object.fromEntries(Object.entries(data).map(([c, o]) => [c, Object.entries(o).map(([id, d]) => ({ id, ...d }))]));
  const series = { n: ['n_1', 'n_2'] };
  assert.deepEqual(plain(USR.usageExistant(USR.enFiches(listes), series, 'o')), plain(USR.usageExistant(data, series, 'o')));
});
test('U2383 instantané gardé : des entiers seulement, ni réponses ratées ni texte, 26 semaines au plus (#238)', () => {
  const e = plain(USR.instantane({ equipiers: 8, sans_trace: '<b>', fiches_skipper: 1, rate: { n_1: [1, 3] }, personnes: { sondage: 2, faux: 3 }, quiz: { n: { joue: 2, fini: 'x' }, '<i>': { joue: 1 } }, badges: { vocab: 1 }, proprietaire: true }));
  assert.equal(e.rate, undefined); assert.equal(e.sans_trace, undefined); assert.deepEqual(e.personnes, { sondage: 2 }); assert.deepEqual(e.quiz, { n: { joue: 2 } });
  const garde = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [USR.lundi(Date.UTC(2027, 0, 4) + i * 7 * 864e5), { equipiers: 1 }]));
  assert.equal(Object.keys(USR.instantanes({ ...garde, x: { equipiers: 1 } })).length, 26); assert.equal(USR.instantane('x'), null);
});
test('U2384 exemple de recette : cinq semaines closes, gestes connus seulement (#238)', () => {
  const x = USR.exemple(UJ), t = USR.tableau({ semaines: x, existant: {} }, { depart: Date.UTC(2027, 7, 21), series: [], epreuves: [] }, UJ);
  assert.equal(Object.keys(x).length, 5); assert.ok(t.recul); assert.deepEqual(Object.keys(Object.values(x)[0]), USR.GESTES);
});

test('U378 « Le bon plan » : apostrophe au milieu d’une adresse gardée, autour elle reste du texte ; des milliers de signes ne figent rien (#378)', () => {
  const liens = s => plain(C.morceauxLiens(s)).filter(x => x[1]).map(x => x[0]), colle = s => plain(C.morceauxLiens(s)).map(x => x[0]).join('');
  const cas = [["Voir https://x.fr/Baie_d'Afales ce soir", "https://x.fr/Baie_d'Afales"], ["'https://x.fr/a'", 'https://x.fr/a'], ["'https://x.fr/a'.", 'https://x.fr/a'], ["(https://x.fr/l'eau')", "https://x.fr/l'eau"], ["https://x.fr/a_(b'c) et après", "https://x.fr/a_(b'c)"], ['‘https://x.fr/a’', 'https://x.fr/a']];
  for (const [t, u] of cas) { assert.deepEqual(liens(t), [u], t); assert.equal(colle(t), t); }
  assert.deepEqual(liens("'https://x.fr/a','https://x.fr/b'"), ['https://x.fr/a', 'https://x.fr/b']);
  assert.deepEqual(liens('‘https://x.fr/a’,‘https://x.fr/b’'), ['https://x.fr/a', 'https://x.fr/b']); assert.deepEqual(liens('https://x.fr/l’eau'), ['https://x.fr/l’eau']);
  for (const c of [')', ']', "'", '.']) {
    const t = 'https://x.fr/a' + c.repeat(60000), avant = Date.now();
    assert.deepEqual(liens(t), ['https://x.fr/a'], c); assert.equal(colle(t), t); assert.ok(Date.now() - avant < 1000, 'figé sur ' + c);
  }
});

test('U302 glisser en plein écran : gauche suivante, droite précédente ; court, vertical ou agrandi : rien (#302)', () => {
  assert.equal(C.glisse(-120, 10, 1), 1); assert.equal(C.glisse(120, -30, 1), -1);
  assert.equal(C.glisse(-49, 0, 1), 0, 'trop court'); assert.equal(C.glisse(-100, 80, 1), 0, 'plutôt vertical');
  assert.equal(C.glisse(-200, 0, 2.4), 0, 'photo agrandie par pincement'); assert.equal(C.glisse(-200, 0, 1.005), 1, 'agrandissement nul');
});

test('U3361 « Le bon plan » : seules les adresses https sont des liens, le texte recollé est inchangé (#336)', () => {
  const urls = s => plain(C.morceauxLiens(s)).filter(x => x[1]).map(x => x[0]);
  const t = 'Bonne taverne. Lien : https://ex.org/a?b=1&c=2. Voir (https://fr.wikipedia.org/wiki/Kioni_(Grèce)), « https://ex.org/x ».';
  assert.deepEqual(urls(t), ['https://ex.org/a?b=1&c=2', 'https://fr.wikipedia.org/wiki/Kioni_(Grèce)', 'https://ex.org/x']);
  assert.equal(plain(C.morceauxLiens(t)).map(x => x[0]).join(''), t);
  assert.deepEqual(urls('http://x.fr javascript:alert(1) data:text/html,x www.x.fr https:// https://. ftp://x'), []);
  assert.deepEqual(urls('<a href="https://ex.org">x</a>'), ['https://ex.org']);
  assert.deepEqual(plain(C.morceauxLiens('')), []); assert.deepEqual(plain(C.morceauxLiens(undefined)), []);
});

test('U380 lien d\'idée avec une apostrophe : gardé en %27 ; le reste toujours refusé (#380)', () => {
  const url = u => C.cleanIdeas([{ id: 'a', t: 'x', url: u }])[0].url;
  assert.equal(url("https://x.fr/baie_d'Afales?q=l'eau#l'anse"), 'https://x.fr/baie_d%27Afales?q=l%27eau#l%27anse');
  assert.equal(url('https://x.fr/a_%27b'), 'https://x.fr/a_%27b');
  for (const u of ["http://x.fr/l'eau", "javascript:alert('x')", "https://x.fr/l'eau\"onerror=\"x", "https://x.fr/l'<b>", "https://x.fr/l'eau et", "https://x.fr/`'", 12, null]) assert.equal(url(u), '', String(u));
  /* le lien recopié dans « Le bon plan » reste entier (#336) */
  assert.equal(C.morceauxLiens('Lien : ' + url("https://x.fr/l'eau")).filter(m => m[1])[0][0], 'https://x.fr/l%27eau');
});

test('U385 adresse saisie à la main : « Https:// » reconnu, ce qui serait jeté à la lecture est signalé (#385)', () => {
  for (const [s, attendu] of [['Https://x.fr/a', 'https://x.fr/a'], ['HTTP://x.fr', 'https://x.fr'], ['http://x.fr', 'https://x.fr'], ['x.fr/a', 'https://x.fr/a'],
    ['  https://x.fr  ', 'https://x.fr'], ['https://Https://x.fr', 'https://x.fr'], ["Https://navily.com/l'anse", 'https://navily.com/l%27anse'], ['', ''], ['   ', ''], [undefined, '']])
    assert.equal(C.lienSaisi(s), attendu, String(s));
  for (const s of ['x.fr/a b', 'https://x.fr/"a"', 'x.fr/<b>', 'x.fr/`', 'x.fr/a\\b', 'https://']) assert.equal(C.lienSaisi(s), null, s);
  /* les réservations gardent tout ce qui est tapé, seul le début est remis d'aplomb */
  assert.equal(C.avecHttps('Https://x.fr/a b'), 'https://x.fr/a b');
  assert.equal(C.avecHttps(''), '');
  const nav = u => C.cleanProg({ a: { navily: u } }).a.navily;
  assert.equal(nav("https://www.navily.com/fr/mouillage/l'anse"), 'https://www.navily.com/fr/mouillage/l%27anse');
  assert.equal(nav('http://x.fr'), '');
  /* déjà enregistré par l'ancien code : réparé à la lecture, et « http:// » seul reste écarté */
  assert.equal(C.cleanIdeas([{ id: 'a', t: 'x', url: 'https://Https://x.fr/a' }])[0].url, 'https://x.fr/a');
  assert.equal(C.cleanIdeas([{ id: 'a', t: 'x', url: 'http://x.fr' }])[0].url, '');
  assert.equal(nav('https://Https://x.fr'), 'https://x.fr');
  assert.equal(C.premierSite(' http://a.fr ; http://b.fr'), 'http://a.fr');
  assert.equal(C.premierSite(undefined), '');
});

/* ---------- journal regroupé (#393) et « Nouveau dans l'appli » (#392) ---------- */
const JG = [{ de: '2.10.0', titre: 'B', lignes: ['b1', 'b2', 'b3', 'b4'] }, { de: '2.3.0', titre: 'A', lignes: ['a'] }, { de: '1.0', titre: 'Z', lignes: ['z'] }];
const JC = '## 2.10.1 · x\n- neuf\n## 2.10.0 · x\n## 2.9.5 · x\n- vieux\n## 2.3.0 · x\n## 1.15 · x\n## 1.0 · x\n- début';
test('U393 journal regroupé : chaque version dans un groupe et un seul, comparée en nombres', () => {
  const G = C.grouperJournal(JC, JG);
  assert.deepEqual(plain(G.map(g => [g.titre, g.entrees.map(e => e.v), g.versions])),
    [['B', ['2.10.1', '2.10.0'], 'Versions 2.10'], ['A', ['2.9.5', '2.3.0'], 'Versions 2.3 à 2.9'], ['Z', ['1.15', '1.0'], 'Versions 1.0 à 1.15']]);
  assert.equal(G[0].lignes.length, 3); assert.deepEqual(plain(G[0].entrees[0].puces), ['neuf']);
  assert.equal(C.grouperJournal('## 1.1 · x', JG)[0].versions, 'Version 1.1'); // groupes sans version : absents
  assert.equal(C.grouperJournal(JC, undefined), null); assert.equal(C.grouperJournal(JC, []), null);
});
test('U3931 journal regroupé : en recette, « en partie » ou « pas encore » dans la vraie appli', () => {
  const avance = v => plain(C.grouperJournal(JC, JG, v).map(g => g.avance));
  assert.deepEqual(avance('2.10.1'), ['', '', '']);
  assert.deepEqual(avance('2.10.0'), ['en partie pas encore dans la vraie appli', '', '']);
  assert.deepEqual(avance('2.9.5'), ['pas encore dans la vraie appli', '', '']);
});
test('U3932 groupes du journal : de décroissants jusqu\'à 1.0, titre, une à trois lignes, aucun vide', () => {
  const G = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'journal.json'), 'utf8'));
  const log = fs.readFileSync(path.join(__dirname, '..', '..', 'CHANGELOG.md'), 'utf8');
  assert.equal(G[G.length - 1].de, '1.0');
  const n = v => v.split('.').reduce((a, x, i) => a + x * 1000 ** (2 - i), 0);
  G.forEach((g, i) => { assert.ok(/^\d+\.\d+(\.\d+)?$/.test(g.de) && g.titre && g.lignes.length >= 1 && g.lignes.length <= 3, g.de);
    if (i) assert.ok(n(g.de) < n(G[i - 1].de), 'ordre : ' + g.de); });
  const R = C.grouperJournal(log.slice(log.indexOf('\n## ') + 1), G);
  assert.equal(R.length, G.length, 'un groupe sans aucune version');
  assert.equal(R.reduce((a, g) => a + g.entrees.length, 0), (log.match(/^## /gm) || []).length);
});
test('U392 nouveautés : rien la première fois ni sur une valeur abîmée, puis une fois par groupe plus récent', () => {
  assert.equal(C.nouveauteAMontrer('2.18.0', null), 'noter'); assert.equal(C.nouveauteAMontrer('2.18.0', '<x>'), 'noter');
  assert.equal(C.nouveauteAMontrer('2.18.0', '2.18.0'), 'rien'); assert.equal(C.nouveauteAMontrer('2.18.0', '2.30.0'), 'rien');
  assert.equal(C.nouveauteAMontrer('2.18.0', '2.9.0'), 'montrer'); assert.equal(C.nouveauteAMontrer('2.18.0', '0'), 'montrer');
  assert.equal(C.nouveauteAMontrer(undefined, '0'), 'rien');
});

/* ---------- 3.0 : voyages passés (fonctions pures de _source/v3/voyage-format.js) ----------
   Voyage inventé (voyage-invente.js) : aucun lieu, titre ni personne réels. */
const VF = (() => { const b = { TextEncoder, TextDecoder, Uint8Array, atob, btoa, crypto: require('node:crypto').webcrypto, setTimeout }; vm.createContext(b);
  vm.runInContext(['voyage-format.js', 'voyage-regles.js', 'voyage-corrige-regles.js', 'essais/voyage-memoire.js', 'voyage-histoire-regles.js', 'voyage-moteur.js', 'voyage-bateau-regles.js'].map(f => fs.readFileSync(path.join(__dirname, '..', 'v3', f), 'utf8')).join('\n') +
    ';Object.assign(globalThis,{arbreVoyage,voyQui,voyQuiNet,voyStatut,voyPrenom,albumOk,albumFerme,albumOuvre,voyExport,voyExportTexte,voyTexteLu,voyChef,voyMax,voyIdOk,voyDateOk,voyDates,voyTexte,voyEntete,voyEnteteLong,voyTable,voyJson,voyFiltrer,voyMillesJour,voyMilles,voyMillesTexte,voyMeteo,voyMeteoTexte,voyMeteoJour,voyMeteoTable,voyMoments,voyForce,voyVentCap,voyEau,voyCielIco,voyVentNom,voyNiveauJour,voyTraitsVent,voyNiveauNom,voyResume,voyDocs,voyIdDe,voyIciOk,voyPoids,voyLots,voyImgOk,cleanVFiche,cleanVJours,cleanVLieux,cleanVPhotos,cleanVSuppose,cleanVTextes,voyTextesDuJour,voyTextesSansJour,hiConvertit,hiManque,hiPerdent,hiAttente,hiLibres,hiMuettes,hiEnveloppe,hiMeteo,hiNoms,hiPoints,voyHeure,voyAnnulable,voyRetirees,voyIssue,voyAdresse,voyParPersonne,voyLien,voyLienId,voyMessage,voyCleImage,voyCopieEtat,voyPoidsPhotos,voyCopieSort,voyTri,voyPhotosDuJour,voyVisibles,voyEtapeInconnue,voyPreuveTexte,voyEtapeNom,voyJournee,voyPeriode,voyJourNom,voyCarte,voyCadre,voyGroupes,voyAnnees,voyBilanJours,voyBilanBateau,voyJpegSegments,voyJpegPropre,voyJpegNet,voyJpegTaille,vyMemoire,voyCode,voyLire,voyGrande,voyListe,voyImporter,voyEffacer,voyMarque,voyMaj,voyMemeChamps,voyCouvBascule,voyRangements,voyTrajetsSurs,voyTrajetsRendus,voyTrajetsNote,voyDouteux,voyLot,voyAlertesLevees,voyMonte,voyVol,voyMnJour,voyAVerifier,cleanVAjouts,voyNomAjout,voyNoms,voyAjoutId,voyMemeAjout,voyFusion,voyFusionJour,voyResumeFiche,hiOrigines,batEntete,batTable,batFiltre,cleanBat,cleanBatFiche,batNom,batHtml,batImporter,batRetirer,batVider,batMenage,batImgId})', b);
  return b; })();
const INV = require('./voyage-invente.js');
const filtre = o => plain(VF.voyFiltrer(o));

test('U6310 « Bilan » (#631) : une case par jour, vent inconnu jamais à zéro ; nom du bateau avec son modèle sans répétition, ou ce qu\'on sait, ou « non renseigné »', () => {
  const J = { '2031-05-10': { meteo: { vent: 8.4, niveau: 1 } }, '2031-05-11': { meteo: { vent: 17 } }, '2031-05-12': { meteo: { rafales: 20 } } };
  assert.deepEqual(plain(VF.voyBilanJours('2031-05-10', '2031-05-13', J)).map(j => [j.vent, j.niv]), [[8, 1], [17, 3], [null, 0], [null, 0]]);
  assert.deepEqual(plain(VF.voyBilanJours('2031-05-10', '2031-05-10', null)).map(j => j.vent), [null]);
  const f = { bateau: 'voilier', bat: { v: 'abc123', nom: 'La Bernache' } };
  assert.equal(VF.voyBilanBateau(f, { nom: 'La Bernache', modele: 'Inventé 37' }), 'La Bernache · Inventé 37');
  assert.equal(VF.voyBilanBateau(f, { nom: 'Inventé 37', modele: 'Chantier Inventé 37' }), 'Chantier Inventé 37');
  assert.equal(VF.voyBilanBateau(f, { nom: 'La Bernache' }), 'La Bernache');
  assert.equal(VF.voyBilanBateau(f, null), 'La Bernache'); assert.equal(VF.voyBilanBateau({ bateau: 'voilier' }, null), 'voilier'); assert.equal(VF.voyBilanBateau({}, null), 'Bateau non renseigné');
});

test('U3960 paquet : vide, coupé, autre forme, trop long ; table des photos qui ne tombe pas juste', () => {
  const p = INV.paquet(INV.voyage(), { p001: INV.jpeg(), p002: INV.jpeg() }), n = VF.voyEnteteLong();
  const e = VF.voyEntete(p.subarray(0, n)); assert.ok(e.n > 100 && !e.erreur);
  assert.match(VF.voyEntete(new Uint8Array(0)).erreur, /vide ou coupé/); assert.match(VF.voyEntete(p.subarray(0, 10)).erreur, /vide ou coupé/);
  assert.match(VF.voyEntete(Buffer.from('<html><body>portail wifi</body></html>')).erreur, /pas un voyage/);
  assert.match(VF.voyEntete(INV.paquet(INV.voyage(), {}, { forme: '2' }).subarray(0, n)).erreur, /plus récente/);
  assert.match(VF.voyEntete(Buffer.from('VOYAGE-PAQUET 1\n9999999999\n')).erreur, /trop long/);
  const o = VF.voyJson(p.subarray(n, n + e.n).toString('utf8')).o, t = plain(VF.voyTable(o.paquet, n + e.n, p.length));
  assert.deepEqual(t.photos.map(x => x.id), ['p001', 'p002']); assert.equal(t.photos[1].fin, p.length); assert.equal(t.photos[0].fin, t.photos[1].debut);
  assert.match(VF.voyTable(o.paquet, n + e.n, p.length - 5).erreur, /coupé/); assert.match(VF.voyTable(o.paquet, n + e.n, p.length + 5).erreur, /trop long/);
  assert.match(VF.voyTable([{ id: 'p1', octets: 5 }, { id: 'p1', octets: 5 }], 0, 10).erreur, /abîmé/, 'identifiant en double');
  assert.match(VF.voyTable([{ id: '../x', octets: 5 }], 0, 5).erreur, /abîmé/); assert.match(VF.voyTable([{ id: 'p1', octets: -5 }], 0, 5).erreur, /abîmé/);
  assert.match(VF.voyTable(null, 0, 0).erreur, /absente/); assert.match(VF.voyTable(Array(500).fill({ id: 'p', octets: 1 }), 0, 500).erreur, /Trop de photos/);
  /* texte illisible : message neutre, sans extrait du fichier */
  const j = VF.voyJson('{"titre":"Secret", coupé'); assert.match(j.erreur, /illisible/); assert.ok(!/Secret/.test(j.erreur));
  assert.ok(VF.voyJson('[1]').erreur); assert.ok(VF.voyJson('null').erreur);
});
test('U3961 filtre : le voyage inventé passe entier ; format inconnu refusé avec un message', () => {
  const r = filtre(INV.voyage());
  assert.ok(r.ok); assert.deepEqual(r.refus, []); assert.equal(r.nIgnores, 0);
  assert.equal(Object.keys(r.v.jours).length, 5); assert.equal(Object.keys(r.v.lieux).length, 5); assert.equal(Object.keys(r.v.photos).length, 5); assert.equal(r.v.suppose.length, 2);
  assert.equal(r.v.jours['2021-05-10'].etapes[1].trajet.points.length, 2);
  for (const [f, re] of [[2, /format 2, plus récent/], [undefined, /numéro de format/], ['1', /numéro de format/], [0, /numéro de format/]])
    assert.match(filtre({ ...INV.voyage(), format: f }).erreur, re);
  assert.ok(!filtre(null).ok); assert.ok(!filtre([]).ok); assert.ok(!filtre('x').ok);
  const sans = k => { const v = INV.voyage(); delete v.voyage[k]; return filtre(v); };
  assert.match(sans('cle').erreur, /quel voyage/); assert.match(sans('titre').erreur, /titre/); assert.match(sans('debut').erreur, /dates/);
  const v = INV.voyage(); v.voyage.fin = '2021-05-01'; assert.match(filtre(v).erreur, /dates/, 'dates à l\'envers');
  v.voyage.fin = '2032-05-01'; assert.match(filtre(v).erreur, /dates/, 'plus de deux mois');
  v.voyage.fin = '2021-02-30'; assert.match(filtre(v).erreur, /dates/, 'date qui n\'existe pas');
});
test('U3962 filtre : champs piégés, HTML, liens, nombres hors limites, champs inconnus comptés', () => {
  const v = INV.voyage();
  v.voyage.titre = '<img src=x onerror=alert(1)>'; v.voyage.resume = 'Album : https://photos.example/abc et moi@example.com. Fin.'; v.voyage.onclick = 'x'; v.voyage.mn = -4; v.voyage.zone = 'z'.repeat(500);
  v.voyage.vols = ['ok', 42, 'www.exemple.fr/vol']; v.pirate = 1;
  v.jours['2021-05-10'].meteo = { ciel: 'soleil', vent: 900, houle: 'forte', niveau: 7, secret: 1, tmax: 22 };
  v.jours['2021-05-10'].moyen = 'fusée'; v.jours['2021-05-10'].etapes[0].h = '25:99'; v.jours['2021-05-10'].etapes[0].type = '<b>';
  v.jours['2021-05-10'].etapes[1].trajet.points = [{ a: 39.5, o: 12 }, { a: 'x', o: 12 }, [1, 2], { a: 200, o: 12 }, { a: 39.6, o: 12.1 }];
  v.lieux.l01.nom = 'Port "Factice" & <fils>'; v.photos.p001.legende = 'x'.repeat(999); v.photos.p001.vis = 'tout-le-monde'; v.photos.p001.l = 1e9;
  const r = filtre(v);
  assert.ok(r.ok); assert.equal(r.v.voyage.titre, '<img src=x onerror=alert(1)>', 'gardé tel quel : c\'est l\'affichage qui échappe');
  assert.equal(r.v.voyage.resume, 'Album : et Fin.'); assert.equal(r.notes.liens, 2); assert.equal(r.v.voyage.mn, undefined); assert.equal(r.v.voyage.zone.length, 80);
  assert.deepEqual(r.v.voyage.vols, ['ok']); assert.ok(r.ignores.includes('pirate') && r.ignores.includes('voyage.onclick') && r.ignores.includes('meteo.secret'));
  assert.deepEqual(r.v.jours['2021-05-10'].meteo, { ciel: 'soleil', tmax: 22 }); assert.equal(r.v.jours['2021-05-10'].moyen, undefined);
  assert.equal(r.v.jours['2021-05-10'].etapes[0].h, undefined); assert.equal(r.v.jours['2021-05-10'].etapes[0].type, undefined);
  assert.deepEqual(r.v.jours['2021-05-10'].etapes[1].trajet.points, [{ a: 39.5, o: 12 }, { a: 39.6, o: 12.1 }]);
  assert.equal(r.v.photos.p001.legende.length, 500); assert.equal(r.v.photos.p001.vis, 'moi', 'valeur inconnue : pour le skipper seul'); assert.equal(r.v.photos.p001.l, undefined);
  assert.ok(r.notes.coupes >= 2);
  /* identifiants piégés : jamais un nom de document */
  const w = INV.voyage(); w.lieux = JSON.parse('{"__proto__":{"nom":"x","a":1,"o":1},"a/b":{"a":1,"o":1},"..":{"a":1,"o":1},"OK":{"a":1,"o":1},"bon":{"a":1,"o":1}}');
  w.photos['p 9'] = w.photos.p001; w.voyage.cle = 'Clé Piégée';
  assert.match(filtre(w).erreur, /quel voyage/); w.voyage.cle = 'ok';
  const s = filtre(w); assert.deepEqual(Object.keys(s.v.lieux), ['bon']); assert.ok(!('p 9' in s.v.photos));
  assert.equal(({}).nom, undefined, 'le modèle des objets n\'est pas touché');
  /* tableau dans un tableau : jamais écrit (la base le refuse) */
  assert.equal(C.fsProblem(filtre(INV.voyage()).v), '');
});
test('U3963 filtre : dates hors voyage et renvois cassés nommés, le reste entre', () => {
  const v = INV.voyage();
  v.jours['2021-06-01'] = { ordre: 9 }; v.jours['pas-une-date'] = {};
  v.jours['2021-05-11'].etapes.push({ id: 'e01', lieu: 'l01', preuve: 'position' }, { lieu: 'l01' }, { id: 'e99', lieu: 'l-absent', preuve: 'position' });
  v.lieux.l09 = { nom: 'Sans position' };
  v.photos.p001.jour = '2021-07-01'; v.photos.p002.etape = 'e04'; v.photos.p003.lieu = 'l-absent'; v.photos.p004.etape = 'e-absente'; v.voyage.vedettes = ['p002', 'p003', 'p-absente'];
  const r = filtre(v), ou = r.refus.map(x => x.ou + ' : ' + x.pourquoi).join('\n');
  assert.ok(r.ok);
  assert.deepEqual(Object.keys(r.v.jours).sort(), ['2021-05-10', '2021-05-11', '2021-05-12', '2021-05-13', '2021-05-14']);
  assert.match(ou, /jour 2021-06-01 : date hors du voyage/); assert.match(ou, /jour \? : date hors du voyage/);
  assert.match(ou, /étape e01 : identifiant en double/); assert.match(ou, /étape du 2021-05-11 : identifiant absent/); assert.match(ou, /étape e99 : lieu inconnu/);
  assert.equal(r.v.jours['2021-05-11'].etapes.find(e => e.id === 'e99').lieu, undefined);
  assert.match(ou, /lieu l09 : position absente/); assert.ok(!r.v.lieux.l09);
  assert.match(ou, /photo p001 : jour absent ou hors du voyage/); assert.ok(!r.v.photos.p001);
  assert.equal(r.v.photos.p002.etape, undefined, 'étape d\'un autre jour'); assert.equal(r.v.photos.p003.lieu, undefined); assert.equal(r.v.photos.p004.etape, undefined);
  assert.deepEqual(r.v.voyage.vedettes, ['p002'], 'ni photo absente, ni photo gardée pour le skipper');
});
test('U3964 documents à écrire : fiche sans image ni nombre de photos, photos sans la raison privée, lots de 3 Mo', () => {
  const v = filtre(INV.voyage()).v, D = plain(VF.voyDocs(v, 'uid1', 1234));
  assert.equal(D.fiche.proprio, 'uid1'); assert.equal(D.fiche.etat, 'import'); assert.equal(D.fiche.format, 1); assert.equal(D.fiche.nbJours, 5); assert.equal(D.fiche.nbEtapes, 9);
  assert.deepEqual(D.fiche.vedettes, ['p002']); assert.ok(D.fiche.centre.a > 39 && D.fiche.centre.o > 12);
  for (const k of ['cle', 'img', 'nbPhotos', 'octets', 'couverture']) assert.ok(!(k in D.fiche), k + ' hors de la fiche');
  assert.equal(D.jours['2021-05-10'].vedette, 'p002'); assert.equal(D.jours['2021-05-11'].vedette, 'p004', 'jamais une photo « moi » si une autre existe'); assert.equal(D.jours['2021-05-12'].vedette, undefined);
  assert.deepEqual(D.photos.p003, { jour: '2021-05-11', ordre: 1, lieu: 'l03', genre: 'gens' }, 'ni « vis », ni raison, ni droit dans la photo');
  assert.deepEqual(D.prive.photos.propose.p003, { vis: 'moi', pourquoi: 'visage de près' }); assert.equal(D.prive.suppose.liste.length, 2);
  assert.equal(C.fsProblem(D), '');
  /* une photo un jour sans fiche : le jour existe quand même */
  const w = INV.voyage(); delete w.jours['2021-05-13']; assert.equal(VF.voyDocs(filtre(w).v, 'u', 1).jours['2021-05-13'].vedette, 'p005');
  /* identifiant calculé et préfixe de la recette */
  const h = 'ab'.repeat(32); assert.equal(VF.voyIdDe(h, false), 'ab'.repeat(10)); assert.equal(VF.voyIdDe(h, true), 'rec-' + 'ab'.repeat(10)); assert.equal(VF.voyIdDe('zz', true), '');
  assert.ok(VF.voyIciOk('rec-abc', true)); assert.ok(!VF.voyIciOk('abc', true), 'depuis la recette, jamais un vrai voyage'); assert.ok(!VF.voyIciOk('rec-abc', false)); assert.ok(VF.voyIciOk('abc', false)); assert.ok(!VF.voyIciOk('rec-A/b', true)); assert.ok(!VF.voyIciOk(null, false));
  /* lots : poids en octets, photo et grande image jamais séparées */
  assert.equal(VF.voyPoids({ a: 'é' }), 10);
  const gros = 'x'.repeat(900000), E = []; for (let i = 0; i < 5; i++) E.push(['photos', 'p' + i, { img: 'v' }], ['grandes', 'p' + i, { img: gros }]);
  const L = VF.voyLots(E, 2).lots; assert.equal(L.length, 2); assert.deepEqual(plain(L.map(l => l.length)), [6, 4]); L.forEach(l => assert.ok(l.length % 2 === 0));
  assert.equal(VF.voyLots([['jours', 'x', { t: 'x'.repeat(1100000) }]]).erreur, 'doc');
  assert.equal(VF.voyLots(Array(900).fill(['retraits', 'x', null])).lots.length, 3, '400 écritures au plus par lot');
});
test('U3965 JPEG : rien de caché ne passe (position, tampon, commentaire, suite) ; nettoyage puis contrôle', () => {
  assert.deepEqual(plain(VF.voyJpegPropre(INV.jpeg())), { ok: true });
  assert.deepEqual(plain(VF.voyJpegTaille(INV.jpeg({ l: 1600, h: 1200 }))), { h: 1200, l: 1600 });
  const exif = INV.jpeg({ plus: [[0xE1, 0x45, 0x78, 0x69, 0x66, 0, 0, 1, 2, 3]] }), c2pa = INV.jpeg({ plus: [[0xEB, 0x4A, 0x50, 0, 1]] }), icc = INV.jpeg({ plus: [[0xE2, 1, 2, 3]] }),
    com = INV.jpeg({ plus: [[0xFE, 0x41, 0x42]] }), suite = INV.jpeg({ apres: [1, 2, 3] }), faux0 = INV.jpeg({ jfif: false, plus: [[0xE0, 0x41, 0x56, 0x49, 0x31, 0]] });
  assert.match(VF.voyJpegPropre(exif).pourquoi, /segment 1\)/); assert.match(VF.voyJpegPropre(c2pa).pourquoi, /segment 11/); assert.match(VF.voyJpegPropre(icc).pourquoi, /segment 2/);
  assert.match(VF.voyJpegPropre(com).pourquoi, /commentaire/); assert.match(VF.voyJpegPropre(suite).pourquoi, /après la fin/); assert.match(VF.voyJpegPropre(faux0).pourquoi, /segment 0/);
  for (const o of [exif, c2pa, icc, com, suite]) { const n = VF.voyJpegNet(o); assert.deepEqual(plain(VF.voyJpegPropre(n)), { ok: true }); assert.deepEqual([...n], [...INV.jpeg()], 'identique à l\'image sans rien de caché'); }
  assert.deepEqual(plain(VF.voyJpegPropre(VF.voyJpegNet(faux0))), { ok: true });
  for (const o of [new Uint8Array(0), Uint8Array.from([0x89, 0x50, 0x4E, 0x47]), INV.jpeg().subarray(0, 60), Uint8Array.from([0xFF, 0xD8, 0xFF, 0xE1, 0xFF, 0xFF])]) {
    assert.equal(VF.voyJpegPropre(o).ok, false); assert.equal(VF.voyJpegNet(o), null); assert.equal(VF.voyJpegTaille(o), null); }
  assert.ok(VF.voyImgOk('data:image/jpeg;base64,AAAA', 100)); assert.ok(!VF.voyImgOk('data:image/svg+xml;base64,AAAA', 100)); assert.ok(!VF.voyImgOk('data:image/jpeg;base64,AA"onerror="x', 100));
  assert.ok(!VF.voyImgOk('data:image/jpeg;base64,' + 'A'.repeat(200), 100)); assert.ok(!VF.voyImgOk('https://exemple.fr/x.jpg', 100)); assert.ok(!VF.voyImgOk(null, 100));
});
test('U3970 lecture : étapes dans l\'ordre avec leurs photos, preuve en clair, « Étape inconnue » jamais devinée', () => {
  const v = filtre(INV.voyage()).v, J = d => plain(VF.voyJournee(v.jours[d], VF.voyPhotosDuJour(v.photos, d), v.lieux));
  const a = J('2021-05-10');
  assert.deepEqual(a.etapes.map(x => [x.nom, x.preuve, x.photos.map(p => p.id)]), [['Port Factice', 'D\'après la position', ['p001']], ['Anse du Leurre', 'D\'après une photo', ['p002']]]);
  const b = J('2021-05-11');
  assert.deepEqual(b.etapes.map(x => x.nom), ['Anse du Leurre', 'Île Chimère', 'Anse du Leurre'], 'le nom du lieu quand l\'étape n\'en a pas ; deux passages au même lieu');
  assert.equal(b.etapes[1].preuve, 'Saisie par le skipper'); assert.deepEqual(b.etapes[1].photos.map(p => p.id), ['p003']); assert.deepEqual(b.reste.map(p => p.id), ['p004'], 'photo du jour sans étape');
  const c = J('2021-05-12'); assert.deepEqual(c.etapes.map(x => [x.nom, x.preuve]), [['Étape inconnue', 'Étape inconnue']], 'le nom écrit dans le fichier n\'est pas montré');
  assert.ok(VF.voyEtapeInconnue({ type: 'nuit' })); assert.ok(VF.voyEtapeInconnue({ preuve: 'aucune' })); assert.ok(VF.voyEtapeInconnue(null)); assert.ok(!VF.voyEtapeInconnue({ preuve: 'photo' }));
  assert.deepEqual(plain(VF.voyJournee(undefined, [], {})), { etapes: [], reste: [] });
  assert.equal(VF.voyPeriode('2021-05-10', '2021-05-14'), '10 – 14 mai 2021'); assert.equal(VF.voyPeriode('2025-08-28', '2025-09-04'), '28 août – 4 septembre 2025');
  assert.equal(VF.voyPeriode('2024-12-29', '2025-01-01'), '29 décembre 2024 – 1er janvier 2025'); assert.equal(VF.voyPeriode('x', 'y'), '');
  assert.equal(VF.voyJourNom('2021-05-11'), 'Mardi 11 mai'); assert.equal(VF.voyJourNom('2021-05-11', true), 'mar'); assert.equal(VF.voyJourNom('<x>'), '');
  assert.equal(VF.voyMeteoJour(v.jours['2021-05-10'].meteo), 'soleil · houle 0,4 m · vent d\'est 8 nd (force 3), rafales 11 · 16 à 22 °C · eau 18 °C'); assert.equal(VF.voyMeteoJour(undefined), '');
});
test('U3971 lecture : tri des photos, seules les ouvertes et non cachées pour une personne désignée', () => {
  const L = [{ id: 'b', jour: '2021-05-11', ordre: 1, ouverte: true, cachee: false }, { id: 'a', jour: '2021-05-11', ordre: 1, ouverte: false, cachee: false }, { id: 'c', jour: '2021-05-10', ordre: 9, ouverte: true, cachee: true },
    { id: 'd', jour: '2021-05-10', ouverte: true, cachee: false }, { id: 'e', jour: '2021-05-10', ordre: 2, ouverte: 'oui', cachee: false }, { id: 'f', jour: '2021-05-10', ordre: 3, ouverte: true }];
  assert.deepEqual(VF.voyTri(L).map(p => p.id), ['e', 'f', 'c', 'd', 'a', 'b'], 'par jour, par ordre, puis par identifiant ; sans ordre : à la fin');
  assert.deepEqual(VF.voyVisibles(VF.voyTri(L), false).map(p => p.id), ['d', 'b'], 'un oui douteux ou un champ absent ne montre rien');
  assert.deepEqual(plain(VF.voyVisibles(L, true).map(p => p.id)), ['b', 'a', 'd', 'e'], 'le skipper non plus ne voit plus une photo retirée dans le voyage');
});
test('U3972 relecture de la base : fiche, jours, lieux et photos abîmés écartés ou réduits, jamais affichés tels quels', () => {
  const D = VF.voyDocs(filtre(INV.voyage()).v, 'u1', 5), F = plain(VF.cleanVFiche({ ...D.fiche, etat: 'complet', pirate: '<b>', resume: 42 }));
  assert.equal(F.etat, 'complet'); assert.equal(F.titre, 'Îles Inventées'); assert.equal(F.mn, 52); assert.equal(F.mnSur, false, 'un jour en voilier sans nombre : « au moins »'); assert.ok(!('pirate' in F) && !('resume' in F)); assert.deepEqual(F.meteo, plain(D.fiche.meteo));
  assert.equal(VF.cleanVFiche({ ...D.fiche, etat: 'complet', mnSur: true }).mnSur, true); assert.equal(VF.cleanVFiche({ ...D.fiche, mnSur: 'oui' }).mnSur, undefined);
  for (const d of [null, 'x', {}, { ...D.fiche, etat: 'Complet' }, { ...D.fiche, etat: undefined }, { ...D.fiche, titre: 7 }, { ...D.fiche, debut: '2021-13-01' }]) assert.equal(VF.cleanVFiche(d), null);
  const liste = o => Object.entries(o).map(([id, x]) => ({ id, ...x }));
  const J = plain(VF.cleanVJours([...liste(D.jours), { id: '1999-01-01', titre: 'ailleurs' }, null, { id: '2021-05-12', etapes: 'x', titre: '<i>ok</i>', meteo: { vent: '12' } }], F));
  assert.equal(Object.keys(J).length, 5); assert.equal(J['2021-05-12'].titre, '<i>ok</i>'); assert.equal(J['2021-05-12'].etapes, undefined); assert.equal(J['2021-05-12'].meteo, undefined);
  assert.equal(J['2021-05-10'].etapes.length, 2); assert.equal(J['2021-05-10'].vedette, 'p002');
  assert.deepEqual(Object.keys(plain(VF.cleanVLieux([...liste(D.lieux), { id: 'x', nom: 'sans position' }, { id: '<b>', a: 1, o: 1 }, 5]))).sort(), ['l01', 'l02', 'l03', 'l04', 'l05']);
  const img = 'data:image/jpeg;base64,AAAA', P = plain(VF.cleanVPhotos([{ id: 'p2', jour: '2021-05-11', ordre: 2, img, ouverte: true, cachee: false, legende: '<b>x</b>', cacheePar: 'u9' },
    { id: 'p1', jour: '2021-05-11', ordre: 1, img, ouverte: 1 }, { id: 'p3', jour: '2021-05-11', img: 'javascript:alert(1)' }, { id: 'p4', jour: '1999-01-01', img }, { id: 'p 5', jour: '2021-05-11', img }, null], F));
  assert.deepEqual(P.map(p => [p.id, p.ouverte, p.cachee]), [['p1', false, true], ['p2', true, false]], 'image douteuse écartée ; droit douteux : fermée et cachée');
  assert.equal(P[1].legende, '<b>x</b>'); assert.ok(!('cacheePar' in P[1]));
  assert.deepEqual(plain(VF.cleanVSuppose({ liste: [{ ou: 'x', quoi: 'y' }, { ou: 'sans quoi' }, 4] })), [{ ou: 'x', quoi: 'y' }]); assert.deepEqual(plain(VF.cleanVSuppose(null)), []);
});
test('U5860 point de trajet : un passage sans nom n\'a ni ligne ni repère, et le trajet posé à la main est en trait plein (3.10.2)', () => {
  const lieux = { a: { nom: 'Port Factice', a: 1, o: 1 }, p: { a: 1.1, o: 1.1 }, b: { nom: 'Île Chimère', a: 1.2, o: 1.2 }, c: { nom: 'Cap', a: 1.3, o: 1.3 } };
  const jour = { moyen: 'voilier', etapes: [{ id: 'e1', lieu: 'a', type: 'port', preuve: 'saisi' }, { id: 'e2', lieu: 'p', type: 'passage', preuve: 'saisi' },
    { id: 'e3', lieu: 'b', type: 'nuit', preuve: 'saisi' }, { id: 'e4', lieu: 'c', type: 'nuit', preuve: 'saisi' }] };
  const noms = (photos, j) => plain(VF.voyJournee(j || jour, photos, lieux).etapes.map(x => x.e.id));
  assert.deepEqual(noms([]), ['e1', 'e3', 'e4']);
  assert.deepEqual(noms([{ id: 'x', etape: 'e2' }]), ['e1', 'e2', 'e3', 'e4'], 'avec une photo, le point reste une étape');
  const avec = (k, v) => ({ ...jour, etapes: jour.etapes.map(e => e.id === 'e2' ? { ...e, [k]: v } : e) });
  for (const [k, v] of [['nom', 'Le goulet'], ['note', 'dauphins'], ['type', 'bain']]) assert.equal(noms([], avec(k, v)).length, 4, k);
  const carte = (j, photos) => plain(VF.voyCarte({ '2021-05-10': j }, lieux, ['2021-05-10'], photos));
  const K = carte(jour);
  assert.deepEqual(K.reperes.map(r => r.nom), ['Port Factice', 'Île Chimère', 'Cap']);
  assert.deepEqual(K.traits.map(t => t.sorte), ['voile', 'voile', 'estime'], 'de part et d\'autre du point posé : plein ; sans point : estimé');
  assert.equal(carte(jour, [{ id: 'x', jour: '2021-05-10', etape: 'e2' }]).reperes.length, 4);
  /* venu d'un fichier (position, ou trajet estimé) : reste en pointillé */
  assert.equal(carte(avec('preuve', 'position')).traits[0].sorte, 'estime');
  assert.equal(carte(avec('trajet', { source: 'estime' })).traits[0].sorte, 'estime');
  assert.deepEqual(plain(VF.voyRangements(jour, lieux).map(x => x.id)), ['', 'e1', 'e3', 'e4']);
  assert.deepEqual(plain(VF.voyRangements(jour, lieux, [{ id: 'x', etape: 'e2' }]).map(x => x.id)), ['', 'e1', 'e2', 'e3', 'e4'], 'un point qui porte une photo se choisit');
});

test('U3980 carte : voile en trait plein, autres moyens à part, tracé absent « estimé », jour inconnu = trait interrompu', () => {
  const v = filtre(INV.voyage()).v, K = plain(VF.voyCarte(v.jours, v.lieux, VF.voyDates(v.voyage.debut, v.voyage.fin)));
  assert.deepEqual(K.traits.map(t => [t.jour, t.sorte, t.moyen, t.pts.length]), [
    ['2021-05-10', 'voile', 'voilier', 4], ['2021-05-11', 'voile', 'voilier', 3], ['2021-05-11', 'estime', 'voilier', 2],
    /* rien entre le 11 et le 13 : le 12 est inconnu */
    ['2021-05-13', 'autre', 'taxi', 3], ['2021-05-14', 'autre', 'ferry', 4]]);
  assert.deepEqual(K.traits[0].pts[0], [39.5, 12]); assert.deepEqual(K.traits[0].pts[3], [39.6, 12.15]);
  assert.deepEqual(K.reperes.map(r => [r.n, r.nom, r.jours.length, r.etapes.length]), [[1, 'Port Factice', 2, 2], [2, 'Anse du Leurre', 2, 3], [3, 'Île Chimère', 1, 1], [4, 'Cap Mirage', 1, 1], [5, 'Village Perché', 1, 1]],
    'un lieu où l\'on repasse : un seul repère, qui retient ses jours');
  assert.deepEqual(plain(VF.voyCarte({}, {}, ['2021-05-10'])), { reperes: [], traits: [] });
  /* U5220 (#522) : un seul endroit sur la carte de tous les voyages : sa région, pas 11 km ; un grand cadre ne change pas */
  const seul = VF.voyCadre([[40, 14]], .25, 8);
  assert.ok(Math.abs(seul[2] - seul[0] - 8) < 1e-9 && Math.abs(seul[3] - seul[1] - 8) < 1e-9 && seul[0] === 36, 'cadre mini : ' + seul);
  eqv(VF.voyCadre([[36, -1], [50, 26]], .25, 8), VF.voyCadre([[36, -1], [50, 26]], .25), 'un cadre assez grand ne bouge pas');
  const c = VF.voyCadre(K.reperes.map(r => [r.a, r.o])); assert.ok(c[0] < 39.5 && c[1] < 12 && c[2] > 39.82 && c[3] > 12.52); assert.equal(VF.voyCadre([]), null);
  assert.ok(VF.voyCadre([[40, 14]])[2] - VF.voyCadre([[40, 14]])[0] > 0.09, 'un seul point : cadre jamais nul');
});
test('U3982 météo jour par jour : une colonne par jour, picto du ciel, vent en toutes lettres, niveau nommé, jour sans météo laissé vide', () => {
  const T = VF.voyMeteoTable({ '2021-05-10': { meteo: { ciel: 'Soleil', vent: 8, rafales: 10, ventDe: 'E', houle: 0.44, niveau: 1 } }, '2021-05-11': {}, '2021-05-12': { meteo: { ciel: 'Orage probable', vent: 18, rafales: 20 } } }, ['2021-05-10', '2021-05-11', '2021-05-12']);
  assert.deepEqual(JSON.parse(JSON.stringify(T[0])), { d: '2021-05-10', niv: 1, ico: '☀️', houle: '0,4', de: 'E', cap: 90, tmax: null, vent: 8, raf: 10, haut: 0.5 });
  assert.deepEqual(JSON.parse(JSON.stringify(T[1])), { d: '2021-05-11' }); assert.equal(T[2].niv, 3); assert.equal(T[2].ico, '⛈️'); assert.equal(T[2].haut, 1); assert.equal(T[2].de, '');
  assert.equal(VF.voyMeteoTable({ a: {} }, ['a']), null); assert.equal(VF.voyMeteoTable(undefined, []), null);
  assert.equal(VF.voyCielIco('Éclaircies'), '⛅'); assert.equal(VF.voyCielIco('Pluie'), '🌧️'); assert.equal(VF.voyCielIco('Nuageux'), '☁️'); assert.equal(VF.voyCielIco('<b>'), ''); assert.equal(VF.voyCielIco(undefined), '');
  assert.equal(VF.voyVentNom('NO'), 'du nord-ouest'); assert.equal(VF.voyVentNom('constructor'), ''); assert.equal(VF.voyNiveauNom(4), 'Musclé'); assert.equal(VF.voyForce(12), 4); assert.equal(VF.voyForce(0), 0); assert.equal(VF.voyVentCap('SO'), 225); assert.equal(VF.voyVentCap('toString'), null); assert.equal(VF.voyVentNom('NNE'), 'du nord-nord-est'); assert.equal(VF.voyVentCap('OSO'), 247.5); assert.equal(VF.voyMeteoJour({ ciel: 'soleil', rafales: 30 }), 'soleil · rafales 30 nd'); assert.equal(VF.voyMeteoTable({ a: { meteo: { vent: 20, rafales: 10 } }, b: { meteo: { vent: 10 } } }, ['a', 'b'])[1].haut, 0.5); assert.equal(VF.voyEau({ a: { meteo: { eau: 20 } }, b: { meteo: { eau: 23 } }, c: {} }), 22); assert.equal(VF.voyEau({}), null); assert.equal(VF.voyNiveauNom(9), ''); assert.equal(VF.voyNiveauJour({ vent: 9 }), 1); assert.equal(VF.voyNiveauJour({}), 0);
  assert.equal(VF.voyMeteoJour({ tmin: 20, tmax: 20.2, vent: 12, ventDe: 'E' }), 'vent d\'est 12 nd (force 4) · 20 °C');
});
test('U3983 matin, midi, soir : gardés par le filtre et relus de la base, dans l\'ordre, moments connus seulement ; un voyage sans eux reste lisible', () => {
  const v = INV.voyage(), d = Object.keys(v.jours)[0]; v.jours[d].meteo = { ...(v.jours[d].meteo || { vent: 8 }), moments: { soir: { ciel: 'Soleil', t: 20.4, vent: 0, ventDe: 'O', rafales: 5 }, matin: { ciel: 'Éclaircies', t: 19, vent: 4, ventDe: 'NE', rafales: 8 }, midi: {}, minuit: { t: 3 }, constructor: { t: 1 } } };
  const f = VF.voyFiltrer(v), mo = f.v.jours[d].meteo.moments;
  eqv(Object.keys(mo).sort(), ['matin', 'soir']); eqv(mo.matin, { ciel: 'Éclaircies', t: 19, vent: 4, ventDe: 'NE', rafales: 8 }); eqv(f.refus, []);
  eqv(VF.voyMoments(f.v.jours[d].meteo), [{ nom: 'Matin', ico: '⛅', ciel: 'Éclaircies', ligne: '19 °C · NE 4 nd', rafales: 8 }, { nom: 'Soir', ico: '☀️', ciel: 'Soleil', ligne: '20 °C · O 0 nd', rafales: 5 }]);
  /* valeurs mal écrites : écartées ; rien du tout : liste vide */
  const w = INV.voyage(); w.jours[d].meteo = { vent: 8, moments: { matin: { t: 'chaud', vent: -3, ventDe: 'XX', ciel: 7 }, midi: 'beau' } }; assert.ok(!('moments' in VF.voyFiltrer(w).v.jours[d].meteo));
  eqv(VF.voyMoments(undefined), []); eqv(VF.voyMoments({ vent: 8 }), []); eqv(VF.voyMoments({ moments: 'x' }), []); eqv(VF.voyMoments({ moments: { matin: null, midi: { rafales: 12 } } }), [{ nom: 'Midi', ico: '', ciel: '', ligne: '', rafales: 12 }]);
  /* relu de la base (personne désignée, copie du téléphone) : même filtre */
  const J = VF.cleanVJours([{ id: d, ...f.v.jours[d] }], { debut: f.v.voyage.debut, fin: f.v.voyage.fin }); eqv(Object.keys((J[d] || {}).meteo.moments).sort(), ['matin', 'soir']);
  /* un jour importé avant ce champ : inchangé */
  const anc = VF.voyFiltrer(INV.voyage()); for (const k of Object.keys(anc.v.jours)) assert.ok(!anc.v.jours[k].meteo || !('moments' in anc.v.jours[k].meteo));
});
test('U3981 milles : la voile seulement ; « au moins » quand un jour en voilier n\'a pas de nombre', () => {
  const v = filtre(INV.voyage()).v;
  assert.deepEqual(Object.keys(v.jours).map(d => plain(VF.voyMillesJour(v.jours[d]))), [{ mn: 12, connu: true }, { mn: 18, connu: true }, { mn: 0, connu: false }, { mn: 22, connu: true }, { mn: 0, connu: true }],
    'le taxi et le ferry n\'ajoutent rien ; le jour inconnu en voilier n\'est pas compté zéro');
  assert.deepEqual(plain(VF.voyMilles(v)), { mn: 52, connu: false }); assert.equal(VF.voyMillesTexte(VF.voyMilles(v)), 'au moins 52 milles à la voile');
  v.voyage.mnSource = 'saisi'; v.voyage.mn = 60; assert.deepEqual(plain(VF.voyMilles(v)), { mn: 60, connu: true }, 'le total saisi par le skipper l\'emporte');
  assert.equal(VF.voyMillesTexte({ mn: 0, connu: false }), 'milles inconnus'); assert.equal(VF.voyMillesTexte({ mn: 0, connu: true }), '0 milles à la voile');
  /* jour en voilier sans total : somme de ses trajets à la voile, estimés compris ; jour à terre avec un bord : ce bord seul */
  assert.deepEqual(plain(VF.voyMillesJour({ moyen: 'voilier', etapes: [{ trajet: { moyen: 'voilier', mn: 5 } }, { trajet: { moyen: 'ferry', mn: 30 } }, { trajet: { moyen: 'voilier', mnEstime: 2.5 } }] })), { mn: 7.5, connu: true });
  assert.deepEqual(plain(VF.voyMillesJour({ moyen: 'voiture', mn: 80, etapes: [{ trajet: { moyen: 'voilier', mn: 4 } }] })), { mn: 4, connu: true });
  assert.deepEqual(plain(VF.voyMillesJour({ moyen: 'voilier', etapes: [{ trajet: { moyen: 'voilier' } }] })), { mn: 0, connu: false });
});
test('U4000 « Mes voyages » : météo de la semaine ou « météo inconnue », années, voyages au même endroit groupés', () => {
  const v = filtre(INV.voyage()).v, m = plain(VF.voyMeteo(v.jours));
  assert.deepEqual(m, { vent: 17, rafales: 24, houle: 1.3, niveau: 3, tmin: 15, tmax: 22 });
  assert.equal(VF.voyMeteoTexte(m), 'Au plus fort : agité · vent jusqu\'à 17 nd, rafales 24 · houle jusqu\'à 1,3 m');
  assert.equal(VF.voyMeteo({ a: {}, b: { meteo: { ciel: 'soleil' } } }), null); assert.equal(VF.voyMeteoTexte(null), 'météo inconnue'); assert.equal(VF.voyMeteoTexte({ vent: 5 }), 'météo inconnue');
  assert.equal(VF.voyMeteo({ a: { meteo: { vent: 23 } } }).niveau, 4, 'sans niveau écrit : celui du vent le plus fort');
  const L = [{ id: 'a', debut: '2019-05-01', centre: { a: 40, o: 14 } }, { id: 'b', debut: '2021-05-10', centre: { a: 40.2, o: 14.1 } }, { id: 'c', debut: '2021-09-01', centre: { a: 36, o: 25 } }, { id: 'd', debut: '2020-01-01' }];
  assert.deepEqual(plain(VF.voyGroupes(L, .6)).map(g => g.voyages.map(x => x.id)), [['a', 'b'], ['c']], 'sans centre : pas sur la carte');
  assert.deepEqual(plain(VF.voyAnnees(L)).map(([y, l]) => [y, l.map(x => x.id)]), [['2021', ['c', 'b']], ['2020', ['d']], ['2019', ['a']]]);
});

/* Import et effacement joués contre la base en mémoire (mêmes refus que les règles ; la parité avec l'émulateur
   est vérifiée par lire-emu.mjs). Faux réencodage : une image « réduite » dont le texte dépend des octets reçus. */
const IMG = 'data:image/jpeg;base64,';
function essaiImport({ v = INV.voyage(), images, moi = { uid: 'sk', google: true, mel: 'sk@example.com', chef: true }, graine, rec = false } = {}) {
  const f = VF.voyFiltrer(v), octets = images || Object.fromEntries(Object.keys(v.photos).map((id, i) => [id, INV.jpeg({ l: 320 + i, h: 240 })]));
  const VY = VF.vyMemoire({ moi, graine, rec, enLigne: () => true }), encodes = [];
  const src = { v: f.v, refus: f.refus, images: Object.fromEntries(Object.entries(octets).map(([id, o]) => [id, async () => o])) };
  const o = { hex: 'c0ffee'.repeat(8), rec, quand: 1000, empreinte: async x => 'e' + String(x.length).padStart(8, '0'),
    encoder: async x => { if (x.length === 13) throw { pourquoi: 'image refusée par l\'essai' }; encodes.push(x.length); return { grande: IMG + 'G'.repeat(400 + x.length), vignette: IMG + 'V'.repeat(40), l: 320, h: 240 }; } };
  return { VY, src, o, encodes, id: (rec ? 'rec-' : '') + 'c0ffee'.repeat(8).slice(0, 20) };
}
const etat = (VY, id) => { const e = VY._etat().voyages[id]; return e ? plain(e) : null; };
/* objets du bac à sable : comparés une fois recopiés */
const eqv = (a, b, m) => assert.deepEqual(a === undefined ? a : plain(a), b === undefined ? b : plain(b), m);
test('U3966 import : complet, toute photo fermée, fiche « complet » en dernier, nombres du bilan', async () => {
  const { VY, src, o, id } = essaiImport(), etapes = [];
  const b = plain(await VF.voyImporter(VY, src, { ...o, suivi: s => etapes.push(s.etape) }));
  eqv([b.jours, b.etapes, b.lieux, b.photos, b.dejaLa, b.retirees, b.suppose, b.relance], [5, 9, 5, 5, 0, 0, 2, false]); eqv(b.refus, []);
  eqv([...new Set(etapes)], ['fiche', 'contenu', 'photos', 'fin']);
  const E = etat(VY, id);
  assert.equal(E.fiche.etat, 'complet'); assert.equal(E.fiche.reprise, false); assert.equal(E.fiche.proprio, 'sk'); assert.equal(E.fiche.titre, 'Îles Inventées');
  eqv(Object.keys(E.cols).sort(), ['grandes', 'jours', 'lieux', 'photos', 'prive']); assert.equal(Object.keys(E.cols.grandes).length, 5);
  for (const p of Object.values(E.cols.photos)) { assert.equal(p.ouverte, false, 'le skipper les ouvre lui-même'); assert.equal(p.cachee, false); assert.ok(p.img.startsWith(IMG) && p.src); assert.ok(!('vis' in p) && !('pourquoiMoi' in p)); }
  assert.equal(E.cols.prive.import.nbPhotos, 5); assert.equal(E.cols.prive.import.cle, 'iles-inventees'); assert.equal(E.cols.prive.import.octets, b.octets); assert.ok(b.octets > 2000);
  assert.ok(!JSON.stringify(E.fiche).includes('iles-inventees'), 'le nom du fichier n\'est pas dans la fiche lue par les désignés');
  /* à blanc : mêmes nombres, rien d'écrit */
  const x = essaiImport(), bb = await VF.voyImporter(x.VY, x.src, { ...x.o, blanc: true });
  eqv([bb.jours, bb.etapes, bb.photos], [5, 9, 5]); eqv(x.VY._etat().voyages, {});
});
test('U3967 import coupé à chaque écriture puis repris : jamais « complet » avant la fin, aucun doublon, rien renvoyé deux fois', async () => {
  const ref = essaiImport(); await VF.voyImporter(ref.VY, ref.src, ref.o); const attendu = etat(ref.VY, ref.id);
  for (let n = 0; n < 9; n++) {
    const { VY, src, o, id, encodes } = essaiImport(); VY._panne({ apres: n, code: 'unavailable' });
    const e = await VF.voyImporter(VY, src, o).then(() => null, x => x);
    assert.ok(e && e.voy && e.code === 'reseau' && e.bilan, 'coupure ' + n + ' : erreur neutre, bilan joint');
    const E = etat(VY, id); if (E) assert.equal(E.fiche.etat, 'import', 'coupure ' + n); else assert.equal(n, 0);
    const avant = encodes.length; VY._panne(null);
    const b = await VF.voyImporter(VY, src, o);
    assert.equal(b.photos + b.dejaLa, 5, 'reprise ' + n); /* au plus une image de plus : celle qui était prête quand l'envoi a été coupé */
    assert.ok(encodes.length <= 6 && b.photos <= 5 - Math.max(0, avant - 1), 'reprise ' + n + ' : une photo déjà entrée n\'est pas réencodée (' + avant + ' avant, ' + encodes.length + ' en tout)');
    eqv(etat(VY, id), attendu, 'reprise ' + n + ' : même base qu\'un import d\'une traite');
  }
  /* refus de la base (pas le propriétaire, pas chef) : erreur « refus », rien d'écrit */
  const p = essaiImport({ moi: { uid: 'eq', chef: false } }); const e = await VF.voyImporter(p.VY, p.src, p.o).then(() => null, x => x);
  assert.equal(e.code, 'refus'); eqv(p.VY._etat().voyages, {});
});
test('U3968 relance : avertissement d\'abord, droits gardés, photo retirée jamais revenue, disparu du fichier retiré', async () => {
  const { VY, src, o, id } = essaiImport(); await VF.voyImporter(VY, src, o);
  /* dans l'appli, depuis : une photo ouverte, une cachée par une personne désignée, une retirée (marque) */
  await VY.lot(id, [['photos', 'p001', { ouverte: true }, 'fusion'], ['photos', 'p005', null], ['grandes', 'p005', null], ['retraits', 'p005', { at: 1 }]]);
  VY._cacher(id, 'p002', true);
  /* le fichier corrigé : une légende changée, une image changée, une photo et un jour en moins */
  const v = INV.voyage(); v.photos.p001.legende = 'Le ponton, corrigé'; delete v.photos.p004; delete v.jours['2021-05-12']; delete v.lieux.l03; v.jours['2021-05-11'].etapes.splice(1, 1); delete v.photos.p003.lieu;
  const img = Object.fromEntries(Object.keys(v.photos).map((k, i) => [k, INV.jpeg({ l: 320 + i, h: 240 })])); img.p002 = INV.jpeg({ l: 999, h: 240, plus: [[0xE1, 1, 2]] });
  const r = essaiImport({ v, images: img, graine: VY._etat() }); let vu = null;
  /* refusée par le skipper : rien ne bouge */
  const avant = etat(r.VY, id), non = await VF.voyImporter(r.VY, r.src, { ...r.o, confirmer: async i => { vu = i; return false; } });
  assert.ok(non.annule && non.relance); eqv(plain(vu), { photosRetirees: 1, joursRetires: 1, retraits: 1 }); eqv(etat(r.VY, id), avant);
  const b = await VF.voyImporter(r.VY, r.src, { ...r.o, quand: 2000, confirmer: async () => true }), E = etat(r.VY, id);
  eqv([b.relance, b.photos, b.dejaLa, b.gardees, b.retirees], [true, 1, 2, 1, 1], 'une image changée, deux inchangées, une retirée respectée, une disparue');
  assert.equal(E.cols.photos.p001.ouverte, true, 'ouverte dans l\'appli : le reste'); assert.equal(E.cols.photos.p001.legende, 'Le ponton, corrigé');
  assert.equal(E.cols.photos.p002.cachee, true, 'cachée par quelqu\'un : jamais rouverte par une relance'); assert.equal(E.cols.photos.p002.cacheePar, 'autre'); assert.notEqual(E.cols.grandes.p002.img, avant.cols.grandes.p002.img, 'image changée : la grande suit');
  assert.ok(!E.cols.photos.p005 && !E.cols.grandes.p005, 'retirée dans l\'appli : ne revient pas'); assert.ok(!E.cols.photos.p004 && !E.cols.grandes.p004); assert.ok(!E.cols.jours['2021-05-12'] && !E.cols.lieux.l03);
  assert.equal(E.fiche.etat, 'complet'); assert.equal(E.fiche.reprise, false); assert.equal(E.fiche.maj, 2000); assert.equal(E.cols.prive.import.nbPhotos, 3);
  /* une photo seulement refusée sur ce téléphone n'est jamais retirée de la base */
  const img2 = { ...img, p001: new Uint8Array(13) }, s = essaiImport({ v, images: img2, graine: r.VY._etat() });
  const c = await VF.voyImporter(s.VY, s.src, { ...s.o, confirmer: async () => true });
  assert.match(c.refus.map(x => x.ou + ' ' + x.pourquoi).join(), /photo p001 ce n'est pas une image JPEG/); assert.ok(etat(s.VY, id).cols.photos.p001, 'toujours là');
  /* photo absente du paquet, image en trop, image que le téléphone ne sait pas préparer : nommées, le reste entre */
  const t = essaiImport({ images: { p001: INV.jpeg(), p002: INV.jpeg({ l: 321 }), intrus: INV.jpeg() } }); t.o.encoder = async () => { throw {}; };
  const d = await VF.voyImporter(t.VY, t.src, t.o), R = d.refus.map(x => x.ou + ' : ' + x.pourquoi).join('\n');
  assert.match(R, /image intrus : en trop/); assert.match(R, /photo p003 : image absente du fichier/); assert.match(R, /photo p001 : le téléphone n'a pas pu la préparer/); assert.equal(d.photos, 0);
});
test('U3974 relance durcie : champ ôté du fichier effacé en base, image changée refermée, illisible des désignés pendant le remplacement, photo écartée par le filtre jamais retirée', async () => {
  const { VY, src, o, id } = essaiImport(); await VF.voyImporter(VY, src, o);
  await VY.lot(id, [['photos', 'p001', { ouverte: true }, 'fusion'], ['photos', 'p002', { ouverte: true }, 'fusion']]); VY._designer(id, 'ami@example.com');
  /* le fichier corrigé : une légende, un lieu et le résumé ôtés ; l'image de p002 changée ; p005 mal datée (écartée par le filtre, mais toujours dans le fichier) */
  const v = INV.voyage(); delete v.photos.p001.legende; delete v.photos.p003.lieu; delete v.voyage.resume; delete v.voyage.zone; v.photos.p005.jour = '2021-13-45';
  const img = Object.fromEntries(Object.keys(v.photos).map((k, i) => [k, INV.jpeg({ l: 320 + i, h: 240 })])); img.p002 = INV.jpeg({ l: 999, h: 240, plus: [[0xE1, 1, 2]] }); /* l'empreinte de l'essai est la longueur */
  const r = essaiImport({ v, images: img, graine: VY._etat() }); r.src.ids = Object.fromEntries(Object.keys(v.photos).map(k => [k, 1]));
  /* coupée en route : la fiche n'est plus « complet », la personne désignée ne lit plus rien */
  r.VY._panne({ apres: 3, code: 'unavailable' }); await assert.rejects(VF.voyImporter(r.VY, r.src, { ...r.o, confirmer: async () => true }), e => e.code === 'reseau');
  assert.equal(etat(r.VY, id).fiche.etat, 'import'); assert.equal(etat(r.VY, id).fiche.reprise, true);
  r.VY._moi({ uid: 'ami', google: true, mel: 'ami@example.com', chef: false }); await assert.rejects(VF.voyLire(r.VY, id, false), e => e.code === 'refus', 'un désigné lit un voyage à moitié remplacé');
  r.VY._moi({ uid: 'sk', google: true, mel: 'sk@example.com', chef: true }); r.VY._panne(null);
  const b = await VF.voyImporter(r.VY, r.src, { ...r.o, quand: 3000 }), E = etat(r.VY, id);
  assert.equal(E.fiche.etat, 'complet'); assert.equal(E.fiche.reprise, false);
  assert.ok(!('resume' in E.fiche) && !('zone' in E.fiche), 'résumé et zone ôtés du fichier : effacés de la fiche'); assert.equal(E.fiche.titre, 'Îles Inventées');
  assert.ok(!('legende' in E.cols.photos.p001), 'légende ôtée : effacée'); assert.ok(!('lieu' in E.cols.photos.p003), 'lieu ôté : effacé');
  assert.equal(E.cols.photos.p001.ouverte, true, 'image inchangée : reste ouverte');
  assert.equal(E.cols.photos.p002.ouverte, false, 'image changée sous le même identifiant : refermée'); assert.equal(E.cols.photos.p002.cachee, false); assert.ok(b.refermees >= 0);
  assert.ok(E.cols.photos.p005 && E.cols.grandes.p005, 'écartée par le filtre mais dans le fichier : pas retirée');
  for (const p of Object.values(E.cols.photos)) assert.ok(typeof p.ouverte === 'boolean' && typeof p.cachee === 'boolean' && Object.values(p).every(x => x !== null));
  /* image changée, d'une traite : comptée dans le bilan */
  const q = essaiImport({ graine: r.VY._etat() }), c = await VF.voyImporter(q.VY, q.src, { ...q.o, confirmer: async () => true });
  assert.equal(c.refermees, 0, 'p002 était déjà refermée'); const x = essaiImport(); await VF.voyImporter(x.VY, x.src, x.o); await x.VY.lot(x.id, [['photos', 'p002', { ouverte: true }, 'fusion']]);
  const y = essaiImport({ images: img, v, graine: x.VY._etat() }); assert.equal((await VF.voyImporter(y.VY, y.src, { ...y.o, confirmer: async () => true })).refermees, 1);
  /* le téléphone ne lit plus le fichier : arrêt au troisième échec d'affilée, jamais « complet » sans photos */
  const z = essaiImport(); for (const k of Object.keys(z.src.images)) z.src.images[k] = async () => { throw new Error('illisible'); };
  await assert.rejects(VF.voyImporter(z.VY, z.src, z.o), e => e.code === 'fichier'); assert.equal(etat(z.VY, z.id).fiche.etat, 'import');
  /* fiche illisible : rien n'est écrit par-dessus */
  const w = essaiImport({ graine: { voyages: { [id]: { fiche: { proprio: 'sk', etat: 'complet', titre: 42 }, cols: {} } } } });
  await assert.rejects(VF.voyImporter(w.VY, w.src, { ...w.o, confirmer: async () => true }), e => e.code === 'refus'); assert.equal(etat(w.VY, id).fiche.titre, 42);
});
test('U4692 chef d\'une croisière (#469) : propriétaire ET rattaché, lus tous les deux ; un doute ne suffit pas', () => {
  assert.equal(VF.voyChef({ proprio: 1, rattache: 1 }), true);
  for (const c of [{ proprio: 1, rattache: 0 }, { proprio: 0, rattache: 1 }, { proprio: -1, rattache: 1 }, { proprio: 1, rattache: -1 }, { proprio: true, rattache: true }, {}, null, undefined]) assert.equal(VF.voyChef(c), false);
});
test('U4695 fiche du skipper (#469) : bonne si elle nomme une croisière dont on est le chef, et la vraie aussi pour une recette ; une clé de recette ou mal formée n\'y entre jamais', () => {
  const C = { proprio: 1, rattache: 1 }, N = { proprio: 1, rattache: 0 };
  assert.equal(VF.voyFicheBonne({ fiche: 1, rec: false, nommee: C, vraie: null }), true); assert.equal(VF.voyFicheBonne({ fiche: 1, rec: true, nommee: C, vraie: C }), true);
  for (const f of [{ fiche: 1, rec: true, nommee: N, vraie: { proprio: 0, rattache: 0 } }, { fiche: 1, rec: true, nommee: C, vraie: null }, { fiche: 1, rec: false, nommee: N }, { fiche: 0 }, { fiche: -1 }, null]) assert.equal(VF.voyFicheBonne(f), false);
  assert.equal(VF.voyCleVraie('abcDEF_12-x'), 'abcDEF_12-x');
  for (const k of ['rec_abc', '', 'a/b', 'a b', null, undefined, 12, 'x'.repeat(81)]) assert.equal(VF.voyCleVraie(k), '');
});
test('U3976 relance, photo qui ne peut pas rentrer (plus un JPEG) : déjà en base, elle se referme et ses textes suivent le fichier ; un raté de lecture ne referme rien ; neuve, elle n\'entre pas', async () => {
  const { VY, src, o, id } = essaiImport(); await VF.voyImporter(VY, src, o);
  await VY.lot(id, [['photos', 'p001', { ouverte: true }, 'fusion'], ['photos', 'p002', { ouverte: true }, 'fusion'], ['photos', 'p003', { ouverte: true, cachee: true }, 'fusion']]);
  const v = INV.voyage(); delete v.photos.p001.legende; v.photos.p002.legende = 'Légende corrigée';
  const r = essaiImport({ v, graine: VY._etat() }); r.src.images.p001 = async () => { throw new Error('illisible'); }; r.src.images.p002 = async () => new Uint8Array([1, 2, 3]); r.src.images.p003 = async () => new Uint8Array([1, 2, 3]);
  const b = await VF.voyImporter(r.VY, r.src, { ...r.o, confirmer: async () => true }), E = r.VY._etat().voyages[id];
  assert.equal(E.fiche.etat, 'complet'); assert.equal(b.refus.filter(x => /^photo p00[123]/.test(x.ou || x[0] || String(x))).length, 3, JSON.stringify(b.refus).slice(0, 300));
  assert.equal(E.cols.photos.p001.ouverte, true, 'raté de lecture : rien ne se referme');
  assert.equal(E.cols.photos.p002.ouverte, false); assert.equal(E.cols.photos.p002.legende, 'Légende corrigée');
  assert.equal(E.cols.photos.p003.cachee, true, '« cachee » ne bouge jamais'); assert.equal(b.refermees, 2);
  assert.ok(E.cols.photos.p001.img && E.cols.grandes.p001, 'l\'ancienne image reste en base, fermée');
  /* contenu trop lourd pour la base : refusé avant que la fiche ne quitte « complet » (sinon le voyage resterait fermé aux désignés) */
  const g = essaiImport({ graine: r.VY._etat() }), j = Object.values(g.src.v.jours)[0]; j.note = 'x'.repeat(1100000);
  await assert.rejects(VF.voyImporter(g.VY, g.src, { ...g.o, confirmer: async () => true }), e => e.code === 'refus'); assert.equal(g.VY._etat().voyages[id].fiche.etat, 'complet');
  /* photo neuve qui ne rentre pas : aucune fiche de photo créée */
  const n = essaiImport(); n.src.images.p001 = async () => new Uint8Array([1, 2, 3]); await VF.voyImporter(n.VY, n.src, n.o); assert.ok(!n.VY._etat().voyages[n.id].cols.photos.p001);
});
test('U3975 filtres durcis : identifiant « constructor », texte énorme, valeur mal écrite nommée, milles au dixième, ferry sans tracé, en-tête d\'image avec vignette', () => {
  for (const k of ['constructor', 'valueof', 'tostring', 'hasownproperty', '__proto__']) assert.ok(!VF.voyIdOk(k) || !(k in {}), k);
  assert.ok(!VF.voyIdOk('constructor')); assert.ok(VF.voyIdOk('constructeur'));
  const v = INV.voyage(); v.lieux.constructor = { nom: 'Piège', a: 1, o: 1 }; v.photos.constructor = { jour: '2021-05-10' }; v.jours['2021-05-10'].etapes[0].preuve = 'gps'; v.jours['2021-05-10'].etapes[0].h = '25:00';
  const f = filtre(v), R = f.refus.map(x => x.ou + ' : ' + x.pourquoi).join('\n');
  assert.ok(!Object.prototype.hasOwnProperty.call(f.v.lieux, 'constructor') && !Object.prototype.hasOwnProperty.call(f.v.photos, 'constructor'));
  assert.match(R, /etape\.preuve : valeur mal écrite/); assert.match(R, /etape\.h : valeur mal écrite/);
  const t0 = Date.now(), n = { liens: 0, coupes: 0 }; assert.ok(VF.voyTexte('x'.repeat(2e6), 80, n).length <= 80 && n.coupes >= 1); assert.ok(Date.now() - t0 < 500, 'texte de 2 Mo : ' + (Date.now() - t0) + ' ms');
  assert.equal(VF.voyMillesTexte({ mn: 171.69999999999996, connu: true }), '171,7 milles à la voile');
  assert.equal(VF.voyMilles({ voyage: { mn: 10.149, mnSource: 'saisi' }, jours: {} }).mn, 10.1);
  /* trajet sans moyen un jour en voilier : compté, comme la carte le dessine */
  eqv(VF.voyMillesJour({ moyen: 'voilier', etapes: [{ id: 'a', trajet: { mn: 7 } }] }), { mn: 7, connu: true });
  const c = { voyage: v.voyage, lieux: { a: { nom: 'A', a: 40, o: 12 }, b: { nom: 'B', a: 40.2, o: 12.2 }, c: { nom: 'C', a: 40.4, o: 12.4 } },
    jours: { '2021-05-10': { moyen: 'voilier', etapes: [{ id: 'e1', lieu: 'a', type: 'depart', preuve: 'position' }, { id: 'e2', lieu: 'b', type: 'passage', preuve: 'position', trajet: { moyen: 'ferry' } }, { id: 'e3', lieu: 'c', type: 'nuit', preuve: 'position', trajet: { moyen: 'voilier' } }] } } };
  eqv(VF.voyCarte(c.jours, c.lieux, ['2021-05-10']).traits.map(t => t.sorte), ['autre', 'estime'], 'un ferry sans tracé reste un ferry');
  /* U4310 (#431) : deux lieux aux mêmes coordonnées : un seul repère, les deux noms */
  c.lieux.b = { nom: 'B', a: 40, o: 12 };
  assert.equal(VF.voyCarte(c.jours, c.lieux, ['2021-05-10']).reperes[0].nom, 'A · B');
  assert.match(VF.voyMeteoTexte({ niveau: 1, vent: 0, rafales: 30 }), /rafales jusqu'à 30 nd/); assert.doesNotMatch(VF.voyMeteoTexte({ niveau: 1, vent: 0, rafales: 30 }), /vent jusqu'à 0/);
  /* l'échelle des fichiers préparés : 1 calme à 4 musclé ; un simple « non » n'est pas une valeur mal écrite */
  const w = INV.voyage(); w.jours['2021-05-11'].meteo.niveau = 4; w.photos.p001.vedette = false; w.photos.p001.choisie = false; const fw = filtre(w);
  assert.equal(fw.v.jours['2021-05-11'].meteo.niveau, 4); eqv(fw.refus, []); assert.match(VF.voyMeteoTexte(VF.voyMeteo(fw.v.jours)), /^Au plus fort : musclé/);
  const jfxx = INV.jpeg({ jfif: false, plus: [[0xE0, 0x4A, 0x46, 0x58, 0x58, 0, 0x10, 1, 2, 3]] }), gros = INV.jpeg({ jfif: false, plus: [[0xE0, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 1, 1, 9, 9, 9]] }), reserve = INV.jpeg({ plus: [[0xF3, 1, 2]] });
  for (const o of [jfxx, gros, reserve]) { assert.equal(VF.voyJpegPropre(o).ok, false); assert.deepEqual(plain(VF.voyJpegPropre(VF.voyJpegNet(o))), { ok: true }); }
});
test('U3969 effacer : accès, photos et dossiers vidés, fiche « retire » ; coupé puis repris ; depuis la recette, jamais un vrai voyage', async () => {
  for (let n = -1; n < 9; n++) {
    const { VY, src, o, id } = essaiImport(); await VF.voyImporter(VY, src, o); VY._designer(id, 'ami@example.com');
    await VY.lot(id, [['retraits', 'p009', { at: 1 }]]);
    if (n >= 0) { VY._panne({ apres: n }); const e = await VF.voyEffacer(VY, id, false).then(() => null, x => x); if (n < 6) assert.equal(e && e.code, 'reseau', 'coupure ' + n);
      const E = etat(VY, id); assert.ok(n === 0 ? E.fiche.etat === 'complet' : !e ? E.fiche.etat === 'retire' : E.fiche.etat === 'retrait', 'coupure ' + n + ' : « retrait » dès la première écriture'); VY._panne(null); }
    assert.equal(await VF.voyEffacer(VY, id, false), true);
    const E = VY._etat(), V = E.voyages[id];
    assert.equal(V.fiche.etat, 'retire'); assert.equal(V.fiche.titre, ''); assert.equal(V.fiche.proprio, 'sk'); eqv(E.acces, {});
    for (const c of Object.keys(V.cols)) eqv(Object.keys(V.cols[c]), c === 'retraits' ? ['p009'] : [], c + ' vidé');
    eqv(await VF.voyListe(VY, false), [], 'un voyage retiré ne se liste plus');
    assert.equal(await VF.voyEffacer(VY, id, false), true, 'rejouable');
  }
  /* réimporté après effacement : il entre comme neuf, et la marque de retrait tient toujours */
  const a = essaiImport(); await VF.voyImporter(a.VY, a.src, a.o); await a.VY.lot(a.id, [['photos', 'p001', null], ['grandes', 'p001', null], ['retraits', 'p001', { at: 1 }]]);
  await VF.voyEffacer(a.VY, a.id, false); const b = await VF.voyImporter(a.VY, a.src, a.o);
  eqv([b.photos, b.gardees, b.relance], [4, 1, false]); assert.equal(etat(a.VY, a.id).fiche.etat, 'complet');
  /* pendant un effacement inachevé, l'import refuse de repartir */
  const c = essaiImport(); await VF.voyImporter(c.VY, c.src, c.o); c.VY._panne({ apres: 2 }); await VF.voyEffacer(c.VY, c.id, false).catch(() => {}); c.VY._panne(null);
  assert.equal((await VF.voyImporter(c.VY, c.src, c.o).then(() => null, x => x)).code, 'retrait');
  /* préfixe : la recette ne voit, n'écrit et n'efface que « rec- » */
  const r = essaiImport({ rec: true }); await VF.voyImporter(r.VY, r.src, r.o); assert.ok(r.id.startsWith('rec-') && r.VY._etat().voyages[r.id]);
  const vrai = essaiImport(); await VF.voyImporter(vrai.VY, vrai.src, vrai.o);
  const mixte = VF.vyMemoire({ moi: { uid: 'sk', chef: true }, rec: true, enLigne: () => true, graine: { voyages: { ...vrai.VY._etat().voyages, ...r.VY._etat().voyages } } });
  eqv((await VF.voyListe(mixte, true)).map(x => x.id), [r.id]);
  assert.equal((await VF.voyEffacer(mixte, vrai.id, true).then(() => null, x => x)).code, 'refus'); assert.equal((await VF.voyLire(mixte, vrai.id, true).then(() => null, x => x)).code, 'refus');
  assert.equal(mixte._etat().voyages[vrai.id].fiche.etat, 'complet', 'le vrai voyage n\'a pas bougé');
});
test('U4010 retirer (#401) : délai d\'annulation un peu plus court que celui du serveur, demandes d\'abord, sens de chaque échec', () => {
  assert.ok(VF.voyAnnulable(1000, 1000)); assert.ok(VF.voyAnnulable(0, 569999)); assert.ok(!VF.voyAnnulable(0, 570000)); assert.ok(!VF.voyAnnulable(5000, 0), 'horloge reculée : on ne propose rien');
  assert.equal(VF.voyHeure({ toMillis: () => 42 }), 42); assert.equal(VF.voyHeure(7), 7); for (const x of [null, undefined, 'x', -1, NaN, Infinity, {}]) assert.equal(VF.voyHeure(x), 0);
  const L = [{ id: 'a', cachee: true }, { id: 'b', cachee: true, par: 'u', le: 9 }, { id: 'c', cachee: false }, { id: 'd', cachee: true, par: 'v', le: 3 }];
  assert.deepEqual(plain(VF.voyRetirees(L)).map(p => p.id), ['d', 'b', 'a']);
  for (const [c, r] of [['timeout', 'inconnu'], ['unavailable', 'inconnu'], ['deadline-exceeded', 'inconnu'], ['aborted', 'inconnu'], ['permission-denied', 'refus'], ['not-found', 'refus'], ['unauthenticated', 'refus'], ['change', 'change'], ['adresse', 'adresse'], ['resource-exhausted', 'quota'], ['erreur', 'panne']]) assert.equal(VF.voyIssue({ code: c }), r, c);
  assert.equal(VF.voyIssue(null), 'panne');
});
test('U4020 partager (#402) : adresse mise en forme, fautes de frappe signalées, une ligne par personne, lien sans titre et masquable', () => {
  assert.deepEqual(plain(VF.voyAdresse('  Ami@Example.COM ')), { a: 'ami@example.com', doute: '' }); assert.equal(VF.voyAdresse('ami@gmial.com').doute, 'ami@gmail.com'); assert.equal(VF.voyAdresse('ami@constructor.com').doute, '');
  for (const x of ['', 'ami', 'a@b', 'a b@example.com', 'é@example.com', 'a@@example.com', 'a..b@example.com', 'a@example.com\u200b', 'a'.repeat(250) + '@example.com', null, 5]) assert.equal(VF.voyAdresse(x).a, '', String(x).slice(0, 20));
  assert.deepEqual(plain(VF.voyParPersonne([{ id: '1', v: 'x', a: 'b@e.fr' }, { id: '2', v: 'y', a: 'b@e.fr' }, { id: '3', v: 'x', a: 'a@e.fr' }, null, { a: 5 }, { id: '4', v: 'x', a: '__proto__' }])), [{ a: '__proto__', voyages: { x: '4' } }, { a: 'a@e.fr', voyages: { x: '3' } }, { a: 'b@e.fr', voyages: { x: '1', y: '2' } }]);
  const masque = new Function('return ' + /const mask=(s=>.*);\n/.exec(fs.readFileSync(path.join(__dirname, '..', 'app.html'), 'utf8'))[1])();
  for (const id of ['rec-0123456789abcdef0123', 'rec-essai-abc', 'a', 'x'.repeat(40)]) { const l = VF.voyLien('https://exemple.test/', id); assert.equal(VF.voyLienId(l.slice(l.indexOf('#'))), id);
    /* le masque du journal (app.html) couvre l'identifiant entier */
assert.equal(masque(l), 'https://exemple.test/#voy?v=•••'); }
  for (const h of ['', '#', '#v=abc', '#k=abc', '#voy?v=', '#voy?v=A', '#voy?v=../x', '#voy?v=a&k=b', '#voy?v=' + 'a'.repeat(41), null]) assert.equal(VF.voyLienId(h), '', String(h));
  assert.ok(VF.voyMessage('LIEN').includes('LIEN') && VF.voyMessage('LIEN').length < 160);
});
test('U4030 garder (#403) : complet se compte sur les images présentes ; une copie ne s\'efface que sur une réponse sûre du serveur', () => {
  const P = [{ id: 'p1', src: 'aa' }, { id: 'p2', src: 'bb', po: 1000 }, { id: 'p3' }];
  assert.deepEqual(plain(VF.voyCopieEtat('u', 'v', P, ['u/v/p1/aa', 'u/v/p2/vieux', 'u/v/p9/zz'])), { total: 3, la: 1, manque: 2, enTrop: ['u/v/p2/vieux', 'u/v/p9/zz'] });
  assert.equal(VF.voyCopieEtat('u', 'v', P, P.map(p => VF.voyCleImage('u', 'v', p))).manque, 0); assert.deepEqual(plain(VF.voyCopieEtat('u', 'v', [], [])), { total: 0, la: 0, manque: 0, enTrop: [] });
  assert.equal(VF.voyPoidsPhotos(P), 461000);
  const S = o => VF.voyCopieSort(Object.assign({ meme: true }, o));
  /* personne désignée */
  assert.equal(S({ etat: 'refusee', acces: false }), 'effacer'); assert.equal(S({ etat: 'refusee', acces: true }), 'ferme', 'voyage en cours de remplacement'); assert.equal(S({ etat: 'refusee', acces: null }), 'garder', 'accès pas répondu');
  assert.equal(S({ etat: '', acces: null }), 'garder', 'panne, réseau muet'); assert.equal(S({ etat: 'lue', fiche: 'complet', acces: null }), 'garder'); assert.equal(S({ etat: 'refusee', acces: false, meme: false }), 'garder', 'compte changé en route');
  /* propriétaire : sa copie peut être la dernière */
  for (const [o, r] of [[{ etat: 'refusee' }, 'garder'], [{ etat: 'lue', fiche: 'retire' }, 'effacer'], [{ etat: 'lue', fiche: 'retrait' }, 'garder'], [{ etat: 'lue', fiche: 'import' }, 'garder'], [{ etat: '' }, 'garder']]) assert.equal(S(Object.assign({ mien: true }, o)), r, JSON.stringify(o));
  /* une copie relue par les filtres est la même : elle se range telle qu'elle est lue */
});
test('U3973 lecture par rôle : propriétaire tout, désigné les seules photos ouvertes et non cachées, les autres le même refus', async () => {
  const { VY, src, o, id } = essaiImport(); await VF.voyImporter(VY, src, o);
  await VY.lot(id, [['photos', 'p001', { ouverte: true }, 'fusion'], ['photos', 'p002', { ouverte: true }, 'fusion'], ['photos', 'p004', { ouverte: true }, 'fusion']]);
  VY._designer(id, 'ami@example.com'); VY._cacher(id, 'p004', true);
  const G = VY._etat(), comme = moi => VF.vyMemoire({ moi, graine: G, enLigne: () => true });
  const sk = await VF.voyLire(VY, id, false);
  assert.ok(sk.mien); assert.equal(sk.photos.length, 4, 'la photo retirée n\'est plus dans le voyage du skipper'); eqv(sk.retirees.map(p => [p.id, p.par]), [['p004', 'autre']]); assert.ok(sk.retirees[0].le > 0); assert.equal(sk.suppose.length, 2); assert.equal(sk.entree.nbPhotos, 5); assert.ok(!('proprio' in sk.fiche)); assert.equal(Object.keys(sk.jours).length, 5);
  assert.ok((await VF.voyGrande(VY, id, 'p003')).startsWith(IMG));
  const ami = comme({ uid: 'a1', google: true, mel: 'ami@example.com' }), lu = await VF.voyLire(ami, id, false);
  assert.ok(!lu.mien); eqv(lu.photos.map(p => p.id), ['p001', 'p002']); assert.ok(!('suppose' in lu) && !('entree' in lu) && !('retirees' in lu));
  eqv(Object.keys(lu.jours), Object.keys(sk.jours), 'mêmes jours, étapes et météo'); eqv(plain(lu.lieux), plain(sk.lieux));
  assert.ok(await VF.voyGrande(ami, id, 'p001')); assert.equal(await VF.voyGrande(ami, id, 'p003'), null, 'fermée'); assert.equal(await VF.voyGrande(ami, id, 'p004'), null, 'cachée'); assert.equal(await VF.voyGrande(ami, id, 'absente'), null);
  await assert.rejects(ami.photos(id, true), { code: 'permission-denied' }, 'lister sans les deux filtres : refusé en bloc'); await assert.rejects(ami.dossier(id, 'prive'), { code: 'permission-denied' });
  await assert.rejects(ami.lot(id, [['jours', '2021-05-10', { titre: 'pirate' }]]), { code: 'permission-denied' }); await assert.rejects(ami.majFiche(id, { titre: 'x' }), { code: 'permission-denied' });
  eqv((await VF.voyListe(ami, false)).map(x => [x.id, x.mien]), [[id, false]]);
  /* tous les autres : même refus, liste vide, que le voyage existe ou non */
  for (const [qui, moi] of Object.entries({ 'désigné ailleurs': { uid: 'b', google: true, mel: 'autre@example.com' }, 'équipier anonyme': { uid: 'c' }, 'Google sans adresse': { uid: 'd', google: true, mel: '' }, 'désigné mais déconnecté de Google': { uid: 'a1', google: false, mel: 'ami@example.com' } })) {
    const x = comme(moi), e1 = await VF.voyLire(x, id, false).then(() => null, e => e), e2 = await VF.voyLire(x, 'voyage-absent', false).then(() => null, e => e);
    eqv([e1.code, e2.code], ['refus', 'refus'], qui); eqv(await VF.voyListe(x, false), [], qui); assert.equal(await VF.voyGrande(x, id, 'p001'), null, qui); }
  /* pas « complet » (relance en cours comprise sans objet ici : import, retrait, retire) : une personne désignée est refusée par la base elle-même */
  for (const e of ['import', 'retrait', 'retire']) { const g = plain(G); g.voyages[id].fiche.etat = e; const x = VF.vyMemoire({ moi: { uid: 'a1', google: true, mel: 'ami@example.com' }, graine: g, enLigne: () => true });
    assert.equal(await x.fiche(id), null, e); await assert.rejects(x.dossier(id, 'jours'), { code: 'permission-denied' }, e); await assert.rejects(x.photos(id, false), { code: 'permission-denied' }, e); assert.equal(await x.grande(id, 'p001'), null, e);
    eqv(await VF.voyListe(x, false), [], e); }
  /* sans réseau : « reseau », jamais « refus » */
  const hs = VF.vyMemoire({ moi: { uid: 'sk' }, graine: G, enLigne: () => false }); assert.equal((await VF.voyLire(hs, id, false).then(() => null, e => e)).code, 'reseau'); assert.equal((await VF.voyListe(hs, false).then(() => null, e => e)).code, 'reseau');
  /* accès retiré pendant la lecture : la lecture suivante est refusée */
  const g2 = plain(G); g2.acces = {}; assert.equal((await VF.voyLire(VF.vyMemoire({ moi: { uid: 'a1', google: true, mel: 'ami@example.com' }, graine: g2, enLigne: () => true }), id, false).then(() => null, e => e)).code, 'refus');
  /* une erreur ne cite jamais le chemin ni le message d'origine */
  assert.equal(VF.voyCode({ code: 'permission-denied', message: 'voyages/secret refusé' }), 'refus'); assert.equal(VF.voyCode(new Error('timeout')), 'reseau'); assert.equal(VF.voyCode({ code: 'unavailable' }), 'reseau'); assert.equal(VF.voyCode(null), 'refus');
});

test('U348 · Remarques en attente : toutes gardées, reprise du message seul, envois en vol écartés (#348)', () => {
  const plat = x => JSON.parse(JSON.stringify(x));
  let f = C.retFile(null, null);
  assert.deepEqual(plat(f), []);
  f = C.retAvec(C.retAvec(f, { id: 'x', k: 'souci', t: 'un', a: 1 }), { id: 'y', k: 'idee', t: 'deux', a: 0 });
  assert.deepEqual(plat(f.map(e => e.t)), ['un', 'deux']);
  assert.deepEqual(plat(C.retAvec(f, { id: 'x', k: 'souci', t: 'un bis', a: 0 }).map(e => e.t)), ['un bis', 'deux']);
  assert.deepEqual(plat(C.retSans(f, 'x').map(e => e.id)), ['y']);
  assert.equal(C.retSans(f, undefined).length, 2);
  assert.deepEqual(plat(C.retAProposer(f, new Set(['x', 'y'])).map(e => e.id)), ['x']);
  /* le message unique d'une version d'avant rejoint la liste, sans écraser un identifiant pris */
  const r = C.retFile(JSON.stringify([{ id: 'a0', t: 'déjà', a: 1 }]), JSON.stringify({ k: 'idee', t: 'ancien', a: 0 }));
  assert.deepEqual(plat(r.map(e => [e.id, e.t, e.a])), [['a0', 'déjà', 1], ['a1', 'ancien', 0]]);
  for (const x of ['{', '"texte"', '[null,1,{"id":"z"},{"t":"sans id"}]', '{"t":"pas une liste","id":"q"}'])
    assert.deepEqual(plat(C.retFile(x, x === '{' ? '{' : null)), [], x);
});

/* ---------- 3.0 : choisir, corriger, ajouter (voyage-corrige-regles.js) ---------- */
test('U4040 choisir (#404) : trois couvertures montrées au plus, une retirée ne compte plus, rangements d\'un jour', () => {
  const P = ['a', 'b', 'c', 'd'].map(id => ({ id, ouverte: true })).concat([{ id: 'f', ouverte: false }]);
  assert.deepEqual(plain(VF.voyCouvBascule(['a', 'b'], P, 'c')), { vedettes: ['a', 'b', 'c'] });
  assert.match(VF.voyCouvBascule(['a', 'b', 'c'], P, 'd').erreur, /Trois couvertures/);
  assert.deepEqual(plain(VF.voyCouvBascule(['a', 'partie', 'c'], P, 'd')), { vedettes: ['a', 'c', 'd'] }, 'une photo retirée ne prend pas de place');
  assert.match(VF.voyCouvBascule([], P, 'f').erreur, /montrée/); assert.deepEqual(plain(VF.voyCouvBascule(['a', 'b'], P, 'a')), { vedettes: ['b'] });
  const R = plain(VF.voyRangements({ etapes: [{ id: 'e1', lieu: 'l1', preuve: 'saisi', nom: 'Anse' }] }, { l1: { nom: 'x' } }));
  assert.deepEqual(R.map(r => r.id), ['', 'e1']);
});
test('U6270 corriger : une étape revenue à un départ reprend le trajet qu’elle y avait, saisie ou effacement compris (#627)', () => {
  const L = { l1: { a: 1, o: 1 }, l2: { a: 2, o: 2 } }, aller = t => {
    const E = [{ id: 'a', lieu: 'l1' }, { id: 'b', lieu: 'l2', trajet: t }], memo = {}; VF.voyTrajetsNote(memo, E, '', L);
    const haut = plain(VF.voyTrajetsSurs(E, VF.voyMonte(E, 'b', -1), '', '', {})); VF.voyTrajetsNote(memo, haut, '', L);
    return plain(VF.voyTrajetsRendus(memo, haut, VF.voyTrajetsSurs(haut, VF.voyMonte(haut, 'b', 1), '', '', {}), '', L));
  };
  assert.equal(aller({ moyen: 'voilier', mn: 9, mnSource: 'saisi' })[1].trajet.mn, 9);
  assert.deepEqual(aller({ moyen: 'voilier' })[1].trajet, { moyen: 'voilier' }, 'effacé exprès : rien d’ancien ne revient');
});
test('U6271 textes : une adresse sans « http » ni « www » est retirée, une phrase reste entière (#627)', () => {
  const n = { liens: 0, coupes: 0 };
  assert.equal(VF.voyTexte('Album photos.app.goo.gl/AbC12 du jour', 200, n), 'Album du jour');
  assert.equal(VF.voyTexte('Voir exemple.fr et maps.app.goo.gl/x', 200, n), 'Voir et');
  assert.equal(VF.voyTexte('Écrire à a.b@exemple.com demain', 200, n), 'Écrire à demain');
  assert.equal(VF.voyTexte('Voir Exemple.com?q=x ici', 200, n), 'Voir ici');
  for (const t of ['port.frégate', 'croisière.fr', 'Détroit.fr']) assert.equal(VF.voyTexte(t, 200, n), t);
  for (const t of ['Vent calme.Net changement', 'Départ à 8 h. Puis 12.5 nd/15', 'Booking : complet, voir le port.Fr']) assert.equal(VF.voyTexte(t, 200, n), t);
});
test('U6272 aucun message de l’appli ne renvoie « dans le fil » (#627)', () => {
  const v3 = path.join(__dirname, '..', 'v3');
  for (const f of ['', 'fb', 'tot'].flatMap(d => fs.readdirSync(path.join(v3, d)).filter(f => f.endsWith('.js')).map(f => path.join(d, f)))) assert.ok(!/dis-le dans le fil/.test(fs.readFileSync(path.join(v3, f), 'utf8')), f);
});
test('U6273 panne après l’ouverture : seules les fautes de code passées par la 3.0 comptent (#627)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'v3/tot/secours.js'), 'utf8'), m = /function panne3\(e\)\{[\s\S]*?\}\n/.exec(src);
  const panne3 = new Function(m[0] + 'return panne3')();
  assert.equal(panne3({ name: 'TypeError', stack: 'TypeError: x\n    at coRecu (index.html:1:2)' }), true);
  assert.equal(panne3({ name: 'ReferenceError', stack: 'vyCarteApres@index.html:1:2' }), true);
  assert.equal(panne3({ name: 'TypeError', stack: 'TypeError: x\n    at confirm (index.html:1:2)\n    at render (a:1)' }), false);
  assert.equal(panne3({ name: 'Error', stack: 'Error\n    at vyLit (index.html:1:2)' }), false);
  assert.equal(panne3(null), false);
});
test('U4050 corriger (#405) : un trajet dont le départ change perd milles et tracé ; milles tapés gardés ; vol d\'oiseau', () => {
  const E = [{ id: 'a', lieu: 'l1' }, { id: 'b', lieu: 'l2', trajet: { moyen: 'voilier', mn: 12, points: [{ a: 1, o: 1 }] } }, { id: 'c', lieu: 'l3', trajet: { moyen: 'voilier', mn: 8 } }];
  assert.deepEqual(plain(VF.voyTrajetsSurs(E, E, '', '', {})), E, 'rien ne change : rien ne part');
  const inv = plain(VF.voyTrajetsSurs(E, VF.voyMonte(E, 'c', -1), '', '', {}));
  assert.deepEqual(inv.map(e => e.id), ['a', 'c', 'b']); assert.deepEqual(inv[1].trajet, { moyen: 'voilier' }); assert.deepEqual(inv[2].trajet, { moyen: 'voilier' });
  assert.equal(plain(VF.voyTrajetsSurs(E, E, '', '', { l2: 1 }))[1].trajet.mn, undefined, 'point déplacé');
  assert.equal(plain(VF.voyTrajetsSurs(E, E, '', '', { l2: 1 }))[2].trajet.mn, undefined, 'et le trajet qui en part');
  assert.equal(VF.voyMonte(E, 'a', -1), E);
  assert.equal(VF.voyMnJour({ etapes: E, mn: 20 }, { etapes: inv, mn: 20 }).mn, undefined, 'un total qui ne tient plus part');
  assert.equal(VF.voyMnJour({ etapes: E }, { etapes: inv, mn: 20, mnSource: 'saisi' }).mn, 20);
  assert.deepEqual(plain(VF.voyMnJour({}, {}, 7)), { mn: 7, mnSource: 'saisi' }); assert.deepEqual(plain(VF.voyMnJour({}, { mn: 3 }, null)), {});
  assert.equal(VF.voyVol({ a: 39, o: 12 }, { a: 40, o: 12 }), 60); assert.equal(VF.voyVol(null, { a: 1, o: 1 }), 0);
  assert.deepEqual(plain(VF.voyAVerifier([{ ou: 'jours/d/etapes/e1' }, { ou: 'jours/d/etapes/e10' }, { ou: 'photos/p1' }], ['jours/d/etapes/e1'])), [{ ou: 'jours/d/etapes/e10' }, { ou: 'photos/p1' }]);
  assert.ok(VF.voyMemeChamps({ a: 1 }, { a: 1, rev: null })); assert.ok(!VF.voyMemeChamps({ a: 1, rev: 'x' }, { rev: null }));
  assert.match(VF.voyMarque(), /^[a-z0-9]{10}$/); assert.equal(VF.voyMaj(50, 10), 51); assert.equal(VF.voyMaj(5, 10), 10);
});
test('U4053 corriger (#405) : « appliquer quand même » ne pose que ce que j\'ai changé ; un total tapé reste', () => {
  const base = { titre: 'A', note: 'n', etapes: [{ id: 'e' }] }, mien = { titre: 'Le mien', note: 'n', etapes: [{ id: 'e' }] }, leur = { titre: 'A', note: 'la leur', moyen: 'voilier', etapes: [{ id: 'e' }, { id: 'f' }] };
  assert.deepEqual(plain(VF.voyFusion(base, mien, leur)), { titre: 'Le mien', note: 'la leur', moyen: 'voilier', etapes: [{ id: 'e' }, { id: 'f' }] });
  assert.equal(VF.voyFusion({ note: 'n' }, {}, { note: 'n', titre: 't' }).note, undefined, 'ce que j\'ai vidé reste vide');
  const f = { debut: '2021-05-10', fin: '2021-05-11', mn: 140, mnSource: 'saisi' }, J = { '2021-05-10': { etapes: [{ id: 'a' }], mn: 3, mnSource: 'saisi' } };
  assert.equal(VF.voyResumeFiche(f, J, {}).mn, 140); assert.notEqual(VF.voyResumeFiche(Object.assign({}, f, { mnSource: undefined }), J, {}).mn, 140);
  assert.ok(!VF.voyMemeAjout({ par: 'a', jour: 'j', texte: 't', etape: 'e1' }, { par: 'a', jour: 'j', texte: 't', etape: 'e2' }), 'la même note à une autre étape est un autre ajout');
});
test('U4055 corriger (#405) : la fusion se fait étape par étape : leur note sur une autre étape, leur ajout et mon retrait tiennent', () => {
  const E = (id, plus) => Object.assign({ id, lieu: 'l' + id }, plus), base = { etapes: [E('a'), E('b'), E('c')], meteo: { vent: 8 } };
  const mien = { etapes: [E('a', { note: 'moi' }), E('b'), E('n', { trajet: { moyen: 'voilier', mn: 7 } })], meteo: { vent: 8, houle: 1 } };
  const leur = { etapes: [E('a'), E('b', { note: 'eux' }), E('c'), E('z')], meteo: { vent: 12 } };
  const r = plain(VF.voyFusionJour(base, mien, leur));
  assert.deepEqual(r.etapes.map(e => e.id).sort(), ['a', 'b', 'n', 'z']); assert.equal(r.etapes.find(e => e.id === 'a').note, 'moi'); assert.equal(r.etapes.find(e => e.id === 'b').note, 'eux');
  assert.equal(r.etapes.find(e => e.id === 'n').trajet.mn, 7); assert.deepEqual(r.meteo, { vent: 12, houle: 1 });
});
test('U4054 relance d\'import coupée deux fois (#404) : les couvertures choisies restent', async () => {
  const { VY, src, o, id } = essaiImport(); await VF.voyImporter(VY, src, o);
  await VY.corriger(id, [['fiche', '', { vedettes: ['p004'], choisi: true }, 'maj']], []);
  const vrai = VY.lot; let coupe = 2; VY.lot = async (...a) => { if (coupe) { coupe--; throw { code: 'unavailable' }; } return vrai.apply(VY, a); };
  for (let i = 0; i < 2; i++) await VF.voyImporter(VY, src, o).then(() => assert.fail('pas coupé'), () => {});
  assert.equal(VY._etat().voyages[id].fiche.etat, 'import');
  await VF.voyImporter(VY, src, o); const f = VY._etat().voyages[id].fiche;
  assert.deepEqual([f.etat, plain(f.vedettes), f.choisi], ['complet', ['p004'], true]);
});
test('U4051 relance d\'import après des corrections (#405) : journée et lieu corrigés, couvertures choisies et photos ajoutées restent', async () => {
  const { VY, src, o, id } = essaiImport(); await VF.voyImporter(VY, src, o);
  const jour = VY._etat().voyages[id].cols.jours['2021-05-10'];
  await VY.corriger(id, [['jours', '2021-05-10', Object.assign({}, jour, { titre: 'Corrigé', rev: 'abcdefghij', etapes: [{ id: 'e99', lieu: 'neuf', preuve: 'saisi' }] })],
    ['lieux', 'neuf', { a: 39.1, o: 12.1, rev: 'abcdefghij' }], ['photos', 'p001', { place: true, jour: '2021-05-11', etape: null, lieu: null }, 'maj'], ['fiche', '', { vedettes: ['p004'], choisi: true }, 'maj']], []);
  await VY.lot(id, [['photos', 'a1', { jour: '2021-05-10', ordre: 9999, img: 'data:image/jpeg;base64,AAAA', ouverte: true, cachee: false, ajoutee: true }], ['grandes', 'a1', { img: 'data:image/jpeg;base64,AAAA' }]]);
  const b = await VF.voyImporter(VY, src, o), V = VY._etat().voyages[id];
  assert.equal(b.corriges, 1);
  assert.equal(V.cols.jours['2021-05-10'].titre, 'Corrigé'); assert.ok(V.cols.lieux.neuf, 'lieu créé dans l\'appli gardé');
  assert.equal(V.cols.photos.p001.jour, '2021-05-11', 'photo rangée ailleurs');
  assert.ok(V.cols.photos.a1 && V.cols.grandes.a1, 'photo ajoutée gardée');
  assert.deepEqual(plain(V.fiche.vedettes), ['p004']);
});
test('U4052 corriger (#405) : écriture refusée si le document a changé ; rien n\'est écrit à moitié', async () => {
  const { VY, src, o, id } = essaiImport(); await VF.voyImporter(VY, src, o);
  const avant = JSON.stringify(VY._etat());
  const e = await VY.corriger(id, [['jours', '2021-05-10', { titre: 'x' }], ['fiche', '', { maj: 5 }, 'maj']], [['jours', '2021-05-10', { rev: 'vuailleurs' }]]).then(() => null, x => x);
  assert.equal(e.code, 'change'); assert.equal(JSON.stringify(VY._etat()), avant);
});
test('U4060 ajouter (#406) : filtre de relecture, nom affiché, numéros, envoi déjà passé', () => {
  const f = { debut: '2021-05-10', fin: '2021-05-14' }, ok = { id: 'Ab_00', par: 'Ab', jour: '2021-05-10', nom: 'Sam', texte: 'Voir http://x.fr', cachee: false, at: 2 };
  const L = plain(VF.cleanVAjouts([ok, Object.assign({}, ok, { id: 'Ab_01', img: 'data:image/jpeg;base64,AA"onerror="x', texte: '' }), Object.assign({}, ok, { id: 'Ab_02', jour: '2099-01-01' }), { id: '../x', par: 'a', jour: '2021-05-10', texte: 'y' }], f));
  assert.equal(L.length, 1, 'image piégée sans texte, jour hors voyage et identifiant douteux écartés'); assert.equal(L[0].texte, 'Voir');
  assert.equal(VF.voyNomAjout(L[0], {}), 'Sam (nom donné par la personne)'); assert.equal(VF.voyNomAjout(L[0], VF.voyNoms([{ id: 'Ab', nom: 'Samuel' }])), 'Samuel');
  assert.equal(VF.voyAjoutId('Ab', 3), 'Ab_03');
  assert.ok(VF.voyMemeAjout({ par: 'a', jour: 'j', texte: 't' }, { par: 'a', jour: 'j', texte: 't', img: '' })); assert.ok(!VF.voyMemeAjout({ par: 'a', jour: 'j' }, { par: 'b', jour: 'j' }));
});

/* ---------- l'Ionienne en base (3.0, ticket 440) ---------- voyage inventé : contenu-invente.js */
const CI = require('./contenu-invente.js');
const CVF = (() => { const b = {}; vm.createContext(b); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'v3', 'contenu-format.js'), 'utf8') +
  ';globalThis.CVF={cvMax,cvJ,cvTexte,cvBalisesOk,cvPublic,cvLire,cvHtml,cvChamps,cvLit,cvPose,cvNeuf,cvChange,cvOrigine,cvAnnule,cvVisiteur,cvPhotos,cvImagesPerdues,cvGestes,cvDefait,cvEmpreinte,cvConvertit,cvDepuis,cvCtxLibre}', b); return b.CVF; })();
const cvDoc = (c = CI.contenu()) => { const r = CVF.cvNeuf(c, CI.ctx(), 1, 'revisiona1'); assert.ok(r.doc, 'contenu inventé refusé : ' + r.dit); return r.doc; };
const cvRefus = casse => { const c = CI.contenu(); casse(c); return CVF.cvLire({ format: 1, voy: 'essai', rev: 'revisiona1', c }, CI.ctx()).erreur || ''; };

test('U4401 contenu d\'un voyage : lu en entier, quel que soit l\'ordre des champs ; un champ inconnu est laissé de côté', () => {
  const c = CI.contenu(), r = CVF.cvLire({ format: 1, voy: 'essai', rev: 'revisiona1', c }, CI.ctx()); assert.equal(r.erreur, undefined);
  assert.equal(CVF.cvJ(r.c), CVF.cvJ(c), 'quelque chose est perdu ou changé en route'); assert.equal(r.c.jours[1].night, null, 'nuit « aucune » perdue');
  const tri = JSON.parse(CVF.cvJ(c)); assert.equal(CVF.cvJ(CVF.cvLire({ format: 1, voy: 'essai', rev: 'revisiona1', c: tri }, CI.ctx()).c), CVF.cvJ(c));
  c.piege = 1; c.stops[0].onclick = 'x'; const p = CVF.cvLire({ format: 1, voy: 'essai', rev: 'revisiona1', c }, CI.ctx()).c; assert.ok(!('piege' in p) && !('onclick' in p.stops[0]));
});
test('U4402 contenu refusé en entier au premier défaut : format, voyage, taille, types, renvois, liens', () => {
  const X = CI.ctx(), c = CI.contenu(), lit = (d, x = X) => CVF.cvLire(Object.assign({ format: 1, voy: 'essai', rev: 'revisiona1', c }, d), x).erreur;
  assert.ok(lit({ format: 2 })); assert.ok(lit({ voy: 'autre' })); assert.ok(lit({ rev: '<b>' })); assert.ok(lit({ rev: 5 })); assert.ok(CVF.cvLire(null, X).erreur); assert.ok(CVF.cvLire({ format: 1, voy: 'essai', rev: 'revisiona1' }, X).erreur);
  const cas = {
    'champ manquant': c => { delete c.accueil; }, 'texte devenu nombre': c => { c.stops[0].name = 4; }, 'position hors du globe': c => { c.stops[0].la = 95; }, 'position en texte': c => { c.stops[0].lo = '2'; },
    'escale en double': c => { c.stops.push(c.stops[0]); }, 'une sortie et une escale du même nom': c => { c.pois[0].id = 'ile'; }, 'lieu disparu': c => { c.stops.pop(); }, 'lieu devenu sortie': c => { c.stops[1].id = 'cap'; c.pois[0].id = 'ile'; },
    'jour disparu': c => { c.jours.pop(); c.voyage.jours.pop(); }, 'jours qui ne se suivent pas': c => { c.voyage.jours[1].le = '2031-05-13'; }, 'date impossible': c => { c.voyage.jours[0].le = '2031-02-31'; }, 'retour avant départ': c => { c.voyage.retour = '2031-05-01T10:00'; },
    'fuseau inconnu': c => { c.voyage.fuseau = 'Lune/Mer'; }, 'escale inconnue dans un jour': c => { c.jours[0].stops = ['rien']; }, 'trajet inconnu': c => { c.jours[0].segs = ['rien']; }, 'tracé que l\'appli ne sait pas dessiner': c => { c.segs['ile-cap'] = ['ile', 'cap']; },
    'nuit inconnue': c => { c.jours[0].night = 'rien'; }, 'photo inconnue': c => { c.stops[1].ph = 'rien'; }, 'photo d\'accueil inconnue': c => { c.slides = ['rien']; }, 'plus de photo d\'accueil': c => { c.slides = []; }, 'base qui n\'en est pas une': c => { c.voyage.roles.base = 'ile'; },
    'lien javascript': c => { c.ph.p1.u = 'javascript:alert(1)'; }, 'lien avec guillemet': c => { c.stops[1].navily = 'https://example.com/"onerror=x'; }, 'couleur piégée': c => { c.jours[0].c = 'red;x:url(y)'; }, 'numéro piégé': c => { c.urg[0].tel = '112" onclick'; },
    'sens de lecture retourné': c => { c.accueil.titre = 'a\u202eb'; }, 'texte trop long': c => { c.accueil.titre = 'x'.repeat(91); }, 'passage « caché » dans un texte qui ne sait pas cacher': c => { c.checks[0].x = 'Bon [[40 €]]'; }, 'pareil dans le sac': c => { c.sac[0].nom = '[[x]]'; }, 'passage caché mal fermé': c => { c.accueil.texte = 'a [[b'; }, 'bloc inconnu': c => { c.pages.bateau[3].b = 'script'; },
    'apparence inventée': c => { c.pages.bateau[4].s = 'color:red'; }, 'élément fixe retiré': c => { c.pages.eau = []; }, 'élément fixe en double': c => { c.pages.eau.push({ id: 'zz', b: 'fixe', w: 'water' }); }, 'groupe de sac inconnu': c => { c.sac[0].groupe = 'rien'; },
    'option longue à moitié': c => { c.voyage.roles.longues = ['a10']; }, 'clé piégée': c => { c.segs = JSON.parse('{"__proto__":["base","ile"],"base-ile":["base","ile"]}'); } };
  for (const k in cas) assert.ok(cvRefus(cas[k]), k + ' : accepté');
  assert.ok(cvRefus(c => { c.pages.bateau[5].l = Array.from({ length: 40 }, () => ({ x: 'y'.repeat(600) })); for (let i = 0; i < 9; i++) c.pages.bateau.push(Object.assign({}, c.pages.bateau[5], { id: 'z' + i })); }), 'trop gros : accepté');
});
test('U4403 textes à balises légères : gras, caché, lien, nom du bateau ; tout le reste s\'affiche tel quel', () => {
  const t = CVF.cvTexte; assert.equal(t('**a** & <b>'), '<b>a</b> &amp; &lt;b&gt;'); assert.equal(t('[[x **y**]]'), '<span class="nvis">x <b>y</b></span>'); assert.equal(t('{bateau}'), '<span data-boat></span>');
  assert.equal(t('[ici](https://example.com/a?b=1&c=2)'), '<a href="https://example.com/a?b=1&amp;c=2" target="_blank" rel="noopener">ici</a>');
  for (const x of ['[a](javascript:alert(1))', '[a](http://example.com)', '[a](https://x.y/"onmouseover="z)', "[a](https://x.y/'z)", '<img src=x onerror=1>', '[a](data:text/html,x)']) assert.ok(!t(x).includes('<'), x + ' → ' + t(x));
  for (const x of ['a [[b', 'a ]] b', '[[a [[b]] c]]', '[[]]']) assert.ok(!CVF.cvBalisesOk(x), x); assert.ok(CVF.cvBalisesOk('a [[b]] c [[d]]'));
  assert.equal(CVF.cvPublic('a [[b]]c[[d]]'), 'a c');
  const h = CVF.cvHtml([{ id: 'a', b: 'puces', l: [{ x: '<i>' }] }, { id: 'c', b: 'p', x: 'y', s: 'gris' }, { id: 'd', b: 'fixe', w: 'water' }]); assert.equal(h, '<ul class="bl"><li>&lt;i&gt;</li></ul><p style="color:var(--muted);margin:0">y</p><i data-cvw="water"></i>');
});
test('U4404 changer un texte : noté avec son ancienne valeur ; changé ailleurs, rien n\'est écrasé ; une valeur refusée ne passe pas', () => {
  const d = cvDoc(), X = CI.ctx(), vu = CVF.cvLit(d.c, 'accueil.titre'), r = CVF.cvChange(d, 'accueil.titre', vu, 'Neuf', X, 2, 'revisionb2');
  assert.equal(r.doc.c.accueil.titre, 'Neuf'); assert.equal(r.doc.rev, 'revisionb2'); assert.equal(d.c.accueil.titre, 'Grand titre', 'le document reçu a été modifié'); assert.equal(JSON.stringify(r.doc.histo), JSON.stringify([{ r: 'revisionb2', at: 2, ch: 'accueil.titre', av: '"Grand titre"', ap: '"Neuf"' }]));
  const autre = CVF.cvChange(r.doc, 'accueil.titre', vu, 'Mien', X, 3, 'revisionc3'); assert.equal(autre.erreur, 'change'); assert.equal(autre.la, 'Neuf');
  assert.equal(CVF.cvChange(r.doc, 'pages.bateau.b2', 'Vu [[prix secret]] ici', 'Autre', X, 3, 'revisionc3').doc.c.accueil.titre, 'Neuf', 'un changement ailleurs perdu');
  assert.equal(CVF.cvChange(d, 'accueil.titre', vu, vu, X, 2, 'revisionb2').erreur, 'pareil'); assert.equal(CVF.cvChange(d, 'accueil.titre', vu, '', X, 2, 'revisionb2').erreur, 'invalide'); assert.equal(CVF.cvChange(d, 'pages.bateau.parti', 'x', 'y', X, 2, 'revisionb2').erreur, 'parti');
  /* un champ qui n'est pas dans l'écran ne se change pas par là */
  for (const ch of ['urg', 'stops', 'voyage.depart', 'constructor.x', 'pages.bateau.f0']) { const x = CVF.cvChange(d, ch, CVF.cvLit(d.c, ch), 'x', X, 2, 'revisionb2'); assert.ok(x.erreur, ch + ' modifiable'); }
});
test('U4405 annuler : pas à pas jusqu\'au premier texte, et l\'annulation s\'annule ; remettre l\'origine aussi', () => {
  const X = CI.ctx(), nul = (d, r, n) => CVF.cvAnnule(d, r, X, n, 'revisionx' + n), a = CVF.cvChange(cvDoc(), 'accueil.titre', 'Grand titre', 'Un', X, 2, 'revisionb2').doc, b = CVF.cvChange(a, 'accueil.texte', 'Avec {bateau}', 'Deux', X, 3, 'revisionc3').doc, c = CVF.cvChange(b, 'accueil.titre', 'Un', 'Trois', X, 4, 'revisiond4').doc;
  assert.equal(nul(c, 'revisionb2', 5).erreur, 'recouvert'); assert.equal(nul(c, 'revisionc3', 5).doc.c.accueil.texte, 'Avec {bateau}', 'un autre champ peut s\'annuler');
  /* deux changements du même texte : les deux s'annulent, l'un après l'autre */
  const e = nul(c, 'revisiond4', 5).doc, f = nul(e, 'revisionb2', 6).doc; assert.equal(e.c.accueil.titre, 'Un'); assert.equal(f.c.accueil.titre, 'Grand titre'); assert.equal(f.c.accueil.texte, 'Deux');
  assert.equal(nul(e, 'revisionx5', 6).doc.c.accueil.titre, 'Trois', 'annuler l\'annulation'); assert.equal(nul(c, 'inconnue99', 5).erreur, 'recouvert');
  const o = CVF.cvOrigine(c, CI.contenu(), X, 7, 'revisiong7').doc; assert.equal(CVF.cvJ(o.c), CVF.cvJ(CI.contenu())); assert.equal(nul(o, 'revisiond4', 8).erreur, 'recouvert', 'recouvert par le retour à l\'origine');
  const g = nul(o, 'revisiong7', 8).doc; assert.equal(g.c.accueil.titre, 'Trois'); assert.equal(nul(g, 'revisiond4', 9).doc.c.accueil.titre, 'Un', 'après l\'annulation de l\'origine, le reste s\'annule'); assert.equal(CVF.cvJ(nul(g, 'revisionx8', 9).doc.c), CVF.cvJ(CI.contenu()));
  /* contenu illisible : l'origine se remet quand même, sans promettre de retour */
  const h = CVF.cvOrigine(Object.assign({}, c, { c: {} }), CI.contenu(), X, 7, 'revisiong7').doc; assert.equal(CVF.cvJ(h.c), CVF.cvJ(CI.contenu())); assert.equal(nul(h, 'revisiong7', 8).erreur, 'recouvert');
});
test('U4411 contenu copié par une version plus ancienne : un lieu, une photo ou un trajet ajoutés ensuite dans le code ne le rendent pas illisible', () => {
  const X = CI.ctx(); X.lieux.push('neuf', 'neuve'); X.sorties.push('neuve'); X.photos.push('p3'); X.traces.push('ile-neuf');
  const c = CI.contenu(); c.accueil.titre = 'À garder'; const r = CVF.cvLire({ format: 1, voy: 'essai', rev: 'revisiona1', c }, X); assert.equal(r.erreur, undefined); assert.equal(r.c.accueil.titre, 'À garder');
});
test('U4406 l\'historique est borné : en nombre et en octets, les plus vieux partent', () => {
  const X = CI.ctx(); let d = cvDoc(), v = 'Avec {bateau}'; for (let i = 0; i < 30; i++) { const n = 'Texte ' + i; d = CVF.cvChange(d, 'accueil.texte', v, n, X, i + 2, 'revision' + (10 + i)).doc; v = n; }
  assert.equal(d.histo.length, CVF.cvMax().changements); assert.equal(d.histo[d.histo.length - 1].ap, '"Texte 29"');
  const gros = Object.assign({}, d, { histo: Array.from({ length: 10 }, (_, i) => ({ r: 'gros' + i, at: 1, ch: '*', av: 'x'.repeat(100000) })) }), r = CVF.cvChange(gros, 'accueil.texte', v, 'Fin', X, 99, 'revisionzz').doc;
  assert.ok(JSON.stringify(r.histo).length <= CVF.cvMax().histo && r.histo[r.histo.length - 1].ap === '"Fin"');
});
test('U4407 vitrine des visiteurs : sans budget, sans passage caché, sans prix, sans historique ni photo du téléphone', () => {
  const c = CI.contenu(); c.slides = ['l_ile', 'p1']; c.accueil.titre = '[[tout caché]]'; const d = cvDoc(c), v = CVF.cvVisiteur(d.c, d.rev, CI.ctx()), t = JSON.stringify(v);
  assert.ok(v, 'pas de vitrine'); for (const s of ['prix secret', 'Prix inventé', '12 €', '100 €', 'tout caché', 'histo', 'l_ile', '[[']) assert.ok(!t.includes(s), 'dans la vitrine : ' + s);
  assert.equal(v.c.pages.bateau[4].x, 'Vu  ici'); assert.equal(v.c.accueil.titre, 'Essai inventé'); assert.equal(CVF.cvLire(v, CI.ctx()).erreur, undefined);
});
test('U4408 photos des lieux : une vraie image JPEG, un lieu au nom sûr, une légende courte ; une image reste tant qu\'un geste peut la rendre', () => {
  const j = 'data:image/jpeg;base64,AAAA', im = (id, img) => ({ id, img }), ph = (l, i, x) => Object.assign({ id: 'ph-' + l, im: i }, x);
  const P = CVF.cvPhotos([im('im-aaaaaaaa', j), im('im-bbbbbbbb', 'https://x.y/z.jpg'), im('im-cccccccc', 'data:image/svg+xml;base64,AAAA'), im('im-dddddddd', j + '"onerror="x'), im('im-eeeeeeee', j + 'A'.repeat(300000)),
    ph('ile', 'im-aaaaaaaa', { mot: 'x'.repeat(300), o: 'p1' }), ph('b', 'im-bbbbbbbb'), ph('c', 'im-cccccccc'), ph('d', 'im-dddddddd'), ph('e', 'im-eeeeeeee'), ph('f', ''), ph('g', 'im-absente1'), ph('__proto__', 'im-aaaaaaaa'), ph('h', 'im-aaaaaaaa', { mot: 5 }), null]);
  assert.equal(Object.keys(P).join(), 'ile,h'); assert.equal(P.ile.mot.length, 120); assert.equal(P.ile.o, 'p1'); assert.equal(P.h.mot, ''); assert.equal(Object.keys(CVF.cvPhotos('x')).length, 0);
  const g = { e: [{ c: 'voyage', id: 'ph-ile', av: '{"im":"im-avant000"}', ap: '{"im":"im-aaaaaaaa"}' }] }, D = ['im-avant000', 'im-aaaaaaaa', 'im-perdue00'].map(x => im(x, j)).concat(ph('ile', 'im-aaaaaaaa'));
  assert.equal(CVF.cvImagesPerdues(D, [g]).join(), 'im-perdue00'); assert.equal(CVF.cvImagesPerdues(D, []).join(), 'im-avant000,im-perdue00');
});
test('U4409 défaire un geste : la fiche d\'avant revient ; changée depuis, on n\'y touche pas ; un lieu ajouté est écarté', () => {
  const g = (c, id, av, ap) => ({ id: 'g-abcdefgh-1', at: 5, nom: 'x', e: [{ c, id, av: av ? CVF.cvJ(av) : '', ap: CVF.cvJ(ap) }] }), S = CVF.cvJ, O = ['ile'];
  assert.equal(S(CVF.cvDefait(g('prog', 'ile', { short: 'A', maj: 1 }, { short: 'B', maj: 2 }), () => ({ short: 'B', maj: 9 }), O, 7).e), S([['prog', 'ile', { short: 'A', maj: 7 }]]), 'la date seule ne compte pas');
  assert.ok(CVF.cvDefait(g('prog', 'ile', null, { short: 'B' }), () => ({ short: 'C' }), O, 7).dit); assert.ok(CVF.cvDefait(g('prog', 'ile', null, { short: 'B' }), () => null, O, 7).dit);
  assert.equal(S(CVF.cvDefait(g('prog', 'ile', null, { short: 'B' }), () => ({ short: 'B' }), O, 7).e), S([['prog', 'ile', { maj: 7 }]]));
  assert.equal(S(CVF.cvDefait(g('prog', 'neuf', null, { name: 'N' }), () => ({ name: 'N' }), O, 7).e), S([['prog', 'neuf', { name: 'N', _del: true, maj: 7 }]]));
  const L = CVF.cvGestes([g('prog', 'ile', null, {}), { id: 'g-abcdefgh-2', at: 'x', e: [] }, g('crew', 'fran', null, {}), { id: 'contenu' }, null, Object.assign(g('days', 'a10', null, {}), { id: 'g-abcdefgh-3', at: 9 })]); assert.equal(L.map(x => x.id).join(), 'g-abcdefgh-3,g-abcdefgh-1');
});
/* ---------- conversion (4.0, #574) ---------- */
const conv574 = () => { const pt = [{ la: 1, lo: 2 }, { la: 1.1, lo: 2.1 }], id = 'a'.repeat(24); return { traces: { 'base-ile': pt }, photos: { p1: id, p2: id, bateau: id }, vol: { de: 'Ici', vers: 'Là', a: pt[0], b: pt[1], dit: '1 h' }, entete: '⛵ « {bateau} »', bateau: 'Inventé',
  galerie: { credit: 'Moi', aide: 'Glisse', l: [{ f: 'bateau', alt: 'Le bateau', mot: '' }] }, canaux: [{ id: 'c1', canal: '12', usage: 'Port', sur: false }] }; };
test('U5740 convertir : le contenu porte ses trajets et ses photos, se lit sans les données du code, et l\'original est gardé entier', () => {
  const X = CI.ctx(), n = CVF.cvNeuf(CI.contenu(), X, 1, 'aaaaaa').doc, x = CVF.cvChange(n, 'accueil.titre', 'Grand titre', 'Neuf', X, 2, 'bbbbbb').doc, r = CVF.cvConvertit(x, null, conv574(), X, 3, 'cccccc');
  assert.equal(r.erreur, undefined, r.dit); assert.equal(r.doc.format, 2); assert.equal(CVF.cvJ(r.avant.doc), CVF.cvJ(x)); const libre = CVF.cvCtxLibre(r.doc, 'essai'), lu = CVF.cvLire(r.doc, libre); assert.equal(lu.erreur, undefined, lu.erreur); assert.equal(lu.c.bateau, 'Inventé'); assert.equal(lu.c.accueil.titre, 'Neuf');
  assert.equal(CVF.cvLire({ ...r.doc, format: 1 }, libre).c.traces, undefined, 'champ du format 2 lu dans un format 1'); assert.match(CVF.cvLire({ ...r.doc, format: 3 }, libre).erreur, /plus récente/); assert.equal(CVF.cvConvertit(r.doc, null, conv574(), X, 4, 'dddddd').erreur, 'deja');
  /* le format reste 2 quand on modifie, et un changement d'avant s'annule encore */
  const m = CVF.cvChange(r.doc, 'accueil.titre', 'Neuf', 'Encore', libre, 5, 'eeeeee').doc; assert.equal(m.format, 2); assert.equal(CVF.cvAnnule(r.doc, 'bbbbbb', libre, 6, 'ffffff').doc.c.accueil.titre, 'Grand titre');
  assert.deepEqual(plain(CVF.cvDepuis(r.doc, r.avant)), []); assert.deepEqual(plain(CVF.cvDepuis(m, r.avant)), ['Accueil · Grand titre']);
  /* rien en base au départ : c'est le contenu du code qui est converti, et l'annulation sait d'où l'on est parti */
  const z = CVF.cvConvertit(null, CI.contenu(), conv574(), X, 3, 'cccccc'); assert.equal(z.avant.doc, null); assert.deepEqual(plain(CVF.cvDepuis(z.doc, z.avant)), []);
  /* « tout remettre » d'avant la conversion ramènerait un contenu sans trajets : il quitte la liste */
  assert.ok(!CVF.cvConvertit(CVF.cvOrigine(x, CI.contenu(), X, 3, 'gggggg').doc, null, conv574(), X, 4, 'hhhhhh').doc.histo.some(h => h.ch === '*'));
  const v = CVF.cvVisiteur(r.doc.c, 'cccccc', libre); assert.equal(v.format, 1); assert.equal(v.c.traces, undefined); assert.equal(CVF.cvLire(v, X).erreur, undefined, 'vitrine illisible par une version d\'avant');
});
test('U5741 contenu converti abîmé ou piégé : refusé en entier', () => {
  const X = CI.ctx(), doc = plain(CVF.cvConvertit(null, CI.contenu(), conv574(), X, 3, 'cccccc').doc), non = (f, re) => { const d = plain(doc); f(d.c); assert.match(CVF.cvLire(d, CVF.cvCtxLibre(d, 'essai')).erreur || '', re); };
  non(c => { delete c.traces['base-ile']; }, /tracé inconnu/); non(c => { delete c.traces; }, /manque|tracé/); non(c => { delete c.photos.p1; }, /photo inconnue/); non(c => { c.photos.p1 = '../x'; }, /photo/); non(c => { delete c.photos.bateau; }, /photo inconnue \(bateau\)/);
  non(c => { c.traces['base-ile'][0].la = 200; }, /nombre/); non(c => { c.vol.a = null; }, /fiche/); non(c => { c.entete = '[[ouvert'; }, /\[\[/); non(c => { c.canaux.push(c.canaux[0]); }, /double/); non(c => { c.canaux[0].canal = '<b>'; }, /canal/);
  const a = '{"__proto__":[{"la":1,"lo":2},{"la":1,"lo":2}]}', d = plain(doc); d.c.traces = JSON.parse(a); assert.ok(CVF.cvLire(d, CVF.cvCtxLibre(d, 'essai')).erreur);
});

test('U4410 les textes pris dans les pages du code tiennent dans les blocs connus ; chaque champ de l\'écran existe', () => {
  const d = cvDoc(), F = CVF.cvChamps(d.c); assert.ok(F.length >= 8); assert.equal(new Set(F.map(x => x.ch)).size, F.length);
  for (const x of F) { const v = CVF.cvLit(d.c, x.ch); assert.notEqual(v, undefined, x.ch); assert.equal(CVF.cvJ(CVF.cvPose(d.c, x.ch, v)), CVF.cvJ(d.c), x.ch + ' : lire puis poser change autre chose'); }
});

/* ---------- audit de la 3.0.0, premier lot (#282, #423, #472) ---------- */
test('U472 vote : le même choix écrit deux fois ne compte qu\'une fois, tel qu\'il a été écrit d\'abord (#472)', () => {
  const v = t => plain(C.choixVote(t));
  assert.deepEqual(v('Lundi\nlundi \n  LUNDI\nMardi'), ['Lundi', 'Mardi']); assert.deepEqual(v('Port  de  pêche\nport de pêche'), ['Port de pêche']);
  assert.deepEqual(v('Été\n\u0045\u0301te\u0301'), ['Été'], 'accent écrit en deux signes'); assert.deepEqual(v('Ete\nÉté'), ['Ete', 'Été'], 'un accent fait un autre mot');
  assert.deepEqual(v('\n \n'), []); assert.deepEqual(v(null), []); assert.deepEqual(v('a\nb\na\nc\nd\ne\nf\ng\nh\ni'), ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], 'huit choix, doublons ôtés avant de compter');
});
test('U2820 lien d\'invitation : faux seulement si le serveur a tout dit vide, sans propriétaire, et jamais pour un skipper (#282)', () => {
  const dossiers = ['prog', 'crew', 'news'], vide = { prog: 0, crew: 0, news: 0 }, f = o => C.lienVide({ sk: false, code: '', owner: null, n: vide, dossiers, ...o });
  assert.equal(f({}), true);
  assert.equal(f({ n: { prog: 0, crew: 0 } }), false, 'un dossier sans réponse'); assert.equal(f({ n: {} }), false, 'hors ligne'); assert.equal(f({ n: { ...vide, crew: 1 } }), false, 'une fiche');
  assert.equal(f({ owner: 'uid1' }), false); assert.equal(f({ owner: undefined }), false, 'propriétaire pas encore lu'); assert.equal(f({ sk: true }), false); assert.equal(f({ code: 'x' }), false);
  assert.equal(C.parseVitrine('Regarde : https://exemple.test/#v=abc123-'), 'abc123'); assert.equal(C.parseVitrine('https://exemple.test/#k=abc'), ''); assert.equal(C.parseVitrine(null), '');
});
test('U2821 lien pas encore vérifié : on note ce que le téléphone ouvrait, on y revient s\'il est faux (#282)', () => {
  const t = fs.readFileSync(path.join(__dirname, '../v3/tot/choix.js'), 'utf8'), code = t.slice(t.indexOf('function coAvant'), t.indexOf('/* CO : le voyage ouvert dont'));
  const tel = n => { const fen = [], b = { COL: { lit: k => n[k] ?? null, pose: (k, v) => { if (v == null) delete n[k]; else n[k] = v; }, poseFen: v => fen.push(v) }, fen }; vm.createContext(b);
    vm.runInContext('const coPrincipal=()=>({k:COL.lit("ion27:k"),v:COL.lit("ion27:v")});' + code + ';globalThis.F={coAvant,coNouveauLien,coRemet}', b); return { ...b.F, fen, touche(k, s) { b.F.coNouveauLien(k, s); n['ion27:k'] = k; } }; };
  /* un équipier touche un lien coupé, puis un autre avant la réponse : c'est au voyage sûr qu'on revient */
  let n = { 'ion27:k': 'bonvoyage', 'ion27:premier': 'bonvoyage' }, a = tel(n); a.touche('bonvoy', ''); a.touche('bonvo', ''); assert.equal(plain(a.coAvant()).k, 'bonvoyage'); assert.equal(a.coRemet('bonvo'), true); assert.deepEqual(n, { 'ion27:k': 'bonvoyage', 'ion27:premier': 'bonvoyage' });
  /* téléphone neuf : rien à rouvrir, et rien ne reste au nom du faux voyage */
  n = {}; a = tel(n); a.touche('faux', ''); n['ion27:premier'] = 'faux'; assert.equal(a.coRemet('faux'), false); assert.deepEqual(n, {});
  /* visiteur, et second voyage ouvert : rendus aussi */
  /* deux fenêtres sur le même lien faux : la seconde n'efface pas le voyage que la première vient de rendre */
  n = { 'ion27:k': 'bon' }; a = tel(n); a.touche('faux', ''); assert.equal(a.coRemet('faux'), true); assert.equal(a.coRemet('faux'), true); assert.deepEqual(n, { 'ion27:k': 'bon' });
  n = { 'ion27:v': 'vitrine' }; a = tel(n); a.touche('faux', ''); delete n['ion27:v']; assert.equal(a.coRemet('faux'), true); assert.deepEqual(n, { 'ion27:v': 'vitrine' });
  n = { 'ion27:ici': 'w:abc' }; a = tel(n); a.touche('faux', ''); delete n['ion27:ici']; assert.equal(a.coRemet('faux'), true); assert.deepEqual(n, { 'ion27:ici': 'w:abc' }); assert.deepEqual(plain(a.fen), ['w:abc']);
  /* même lien retouché, ou lien avec le code skipper : jamais mis en doute */
  n = { 'ion27:k': 'bon' }; a = tel(n); a.touche('bon', ''); assert.equal(a.coAvant(), null); a.touche('neuf', 'code'); assert.equal(a.coAvant(), null);
  /* note illisible : comme s'il n'y en avait pas */
  assert.equal(tel({ 'ion27:avant': '{' }).coAvant(), null); assert.equal(tel({ 'ion27:avant': '3' }).coAvant(), null);
});
test('U423 refus après une fermeture : ce qui manque dans la base est trouvé, jamais une écriture arrivée ou retouchée (#423)', () => {
  const lire = f => fs.readFileSync(path.join(__dirname, '..', 'v3', f), 'utf8'), b = {}; vm.createContext(b);
  vm.runInContext(lire('contenu-format.js') + lire('voyage-histoire-regles.js') + ';globalThis.R={hiVeut,hiPerdues,hiDitPerdues}', b); const { hiVeut, hiPerdues, hiDitPerdues } = b.R;
  const w = (id, geste, v, fusion) => ({ ou: ['ideas', id], veut: hiVeut(geste, v, fusion), quoi: 'Idée', texte: id }), P = (L, lus) => plain(hiPerdues(L, lus)).map(x => x.texte);
  const A = w('a', 'add', { t: 'Crique', la: 38.5, likes: {}, img: undefined });
  assert.deepEqual(P([A], { 'ideas/a': null }), ['a'], 'ajout refusé'); assert.deepEqual(P([A], {}), [], 'pas pu lire : on ne dit rien');
  assert.deepEqual(P([A], { 'ideas/a': { la: 38.5, t: 'Crique', likes: { paul: 1 } } }), [], 'arrivé, un autre a aimé depuis'); assert.deepEqual(P([A], { 'ideas/a': { t: 'Autre', la: 38.5 } }), ['a']);
  /* champ pointé (vote, « je prends ») : sa valeur seule compte ; remis à rien */
  const V = w('v', 'upd', { 'votes.paul': 2 }); assert.deepEqual(P([V], { 'ideas/v': { q: '?', votes: { lea: 1, paul: 2 } } }), []); assert.deepEqual(P([V], { 'ideas/v': { votes: { lea: 1 } } }), ['v']); assert.deepEqual(P([w('n', 'upd', { who: null })], { 'ideas/n': { who: null } }), []);
  /* suppression */
  const D = w('d', 'del'); assert.deepEqual(P([D], { 'ideas/d': null }), []); assert.deepEqual(P([D], { 'ideas/d': { t: 1 } }), ['d']);
  /* plusieurs gestes sur la même fiche : le dernier état compte, une seule annonce */
  assert.deepEqual(P([w('m', 'add', { t: 'un' }), w('m', 'upd', { t: 'deux' })], { 'ideas/m': { t: 'deux' } }), []); assert.deepEqual(P([w('m', 'add', { t: 'un' }), w('m', 'upd', { t: 'deux' })], { 'ideas/m': { t: 'un' } }), ['m']);
  assert.deepEqual(P([w('m', 'add', { t: 'un' }), w('m', 'del')], { 'ideas/m': null }), []);
  assert.deepEqual(P([w('v', 'set', { votes: { paul: 1 } }, true), V], { 'ideas/v': { votes: { paul: 2 } } }), [], 'champ entier puis pointé');
  /* dernier geste sans rien de lisible (jour changé, lieu retiré) : pas de fausse alerte ; refusé, on redonne le texte d'avant */
  const J = { ...w('m', 'upd', { day: 'mar', pos: null }), texte: '', muet: true }, U = w('m', 'add', { t: 'un', day: 'lun', pos: [1, 2] });
  assert.deepEqual(P([U, J], { 'ideas/m': { t: 'un', day: 'mar', pos: null } }), []); assert.deepEqual(P([U, J], { 'ideas/m': null }), ['m']); assert.deepEqual(P([J], { 'ideas/m': { t: 'un', day: 'lun' } }), ['']);
  /* la phrase : le geste, son texte, et combien */
  assert.match(hiDitPerdues([A]), /^Échec : un changement fait plus tôt n'a pas été enregistré \(Idée · a\)$/); assert.match(hiDitPerdues([A, D]), /^Échec : 2 changements faits plus tôt n'ont pas été enregistrés \(Idée · d…\)$/);
  /* la note ne contient ni le texte en double, ni la photo */
  assert.ok(!JSON.stringify(hiVeut('add', { t: 'Secret', img: 'data:image/jpeg;base64,AAAA' })).match(/Secret|base64/));
});

test('U485 refus tardifs : prénom et score suivis ; le changement d\'un autre n\'est pas pris pour un refus (#485)', () => {
  const lire = f => fs.readFileSync(path.join(__dirname, '..', 'v3', f), 'utf8'), b = {}; vm.createContext(b);
  vm.runInContext(lire('contenu-format.js') + lire('voyage-histoire-regles.js') + ';globalThis.R={hiVeut,hiPerdues,hiAttente,hiSuivi,hiQuoi}', b); const { hiVeut, hiPerdues, hiAttente, hiSuivi } = b.R;
  const P = (L, lus) => plain(hiPerdues(L, lus)).map(x => x.quoi);
  /* le prénom : seul le nom est suivi, la liste des appareils d'un autre ne compte pas */
  const v = plain(hiSuivi('crew', { name: 'Paul', uids: ['a1'], at: 5 })); assert.deepEqual(v, { name: 'Paul' }); assert.equal(hiSuivi('crew', { sk: true }), null);
  assert.equal(hiAttente('crew', 'set', v).texte, 'Paul'); assert.equal(hiAttente('quiz', 'set', { c: { q1: 2 } }), null); assert.equal(b.R.hiQuoi('quiz'), 'Score au quiz', 'rien à relire : noté sans texte');
  const N = { ou: ['crew', 'paul'], veut: hiVeut('set', v, true), quoi: 'Prénom' };
  assert.deepEqual(P([N], { 'crew/paul': null }), ['Prénom']); assert.deepEqual(P([N], { 'crew/paul': { name: 'Paul', uids: ['a1', 'b2'] } }), []);
  /* champ retouché par un autre : ni ma valeur ni celle d'avant → silence ; resté comme avant → refus */
  const w = (geste, x, avant) => ({ ou: ['bring', 'b1'], veut: hiVeut(geste, x, false, avant), quoi: 'À apporter' });
  const J = w('upd', { who: 'paul' }, { t: 'Enceinte', who: null });
  assert.deepEqual(P([J], { 'bring/b1': { t: 'Enceinte', who: 'lea' } }), []); assert.deepEqual(P([J], { 'bring/b1': { t: 'Enceinte', who: null } }), ['À apporter']); assert.deepEqual(P([J], { 'bring/b1': { t: 'Enceinte' } }), ['À apporter'], 'absent vaut vide');
  /* ajout retouché depuis par un autre : il est bien arrivé ; jamais arrivé : dit */
  const A = w('set', { t: 'Masque' }, null); assert.deepEqual(P([A], { 'bring/b1': { t: 'Masque et tuba' } }), []); assert.deepEqual(P([A], { 'bring/b1': null }), ['À apporter']);
  /* deux gestes d'affilée refusés : le premier « avant » compte, pas la valeur que le téléphone montrait entre les deux */
  const M = [w('upd', { t: 'deux' }, { t: 'un' }), w('upd', { t: 'trois' }, { t: 'deux' })]; assert.deepEqual(P(M, { 'bring/b1': { t: 'un' } }), ['À apporter']); assert.deepEqual(P(M, { 'bring/b1': { t: 'quatre' } }), []);
  /* le formulaire réécrit tout : un champ que je n'ai pas touché, changé par un autre, ne prouve rien */
  assert.deepEqual(P([w('upd', { t: 'deux', note: 'n' }, { t: 'un', note: 'n' })], { 'bring/b1': { t: 'deux', note: 'autre' } }), []);
  /* fiche qui existait, supprimée par un autre : silence */
  assert.deepEqual(P([J], { 'bring/b1': null }), []);
  /* le premier changement est arrivé, le second refusé : dit */
  assert.deepEqual(P(M, { 'bring/b1': { t: 'deux' } }), ['À apporter']);
  /* champ que la base n'a pas (idée écartée, vote sans « closed ») : refus dit */
  assert.deepEqual(P([w('upd', { del: 5 }, { t: 'x' })], { 'bring/b1': { t: 'x' } }), ['À apporter']); assert.deepEqual(P([w('upd', { del: null }, { t: 'x', del: 5 })], { 'bring/b1': { t: 'x', del: 5 } }), ['À apporter']);
});

/* ---------- le bateau d'un voyage passé (ticket 488) ---------- bateau inventé : ni nom, ni prix, ni annonce réels */
const BAT = (x = {}) => ({ format: 1, nom: 'Mouette', modele: 'Essai 38', annonce: 'https://exemple.fr/bateau/1?resa=42#x', photos: [{ id: 'b1', mot: 'Le pont' }, { id: 'b2', mot: 'Le plan', plan: true }],
  blocs: [{ b: 'h2', x: 'Essai 38 « Mouette »' }, { b: 'p', x: 'Loué **au port**.' }, { b: 'galerie' }, { b: 'mesures', l: [{ a: '11 m', x: 'longueur' }] }, { b: 'etiquettes', l: [{ x: '🧭 Pilote' }] }, { b: 'puces', l: [{ x: 'Caution : 1 000 €' }] }], ...x });
const BIMG = 'data:image/jpeg;base64,/9j/AAAA', BIMGS = { b1: BIMG, b2: BIMG };
const batBase = (o = {}) => VF.vyMemoire({ moi: { uid: 'sk' }, graine: o.graine || { voyages: { essai: { fiche: { proprio: 'sk', etat: 'complet', titre: 'Essai', debut: '2031-05-10', fin: '2031-05-12', bateau: 'voilier' }, cols: {} } } }, enLigne: () => true, panne: o.panne });
const batCols = (VY, c) => Object.keys(plain(VY._etat()).voyages.essai.cols[c] || {}).sort(), batF = VY => plain(VY._etat()).voyages.essai.fiche;
const batMet = (VY, v, vu, quand = 1e12) => VF.batImporter(VY, 'essai', VF.batFiltre(BAT({ nom: 'Nom ' + v })).b, BIMGS, { v, vu, quand });
const batEntier = VY => { const t = plain(VY._etat()).voyages.essai.cols.traces || {}, f = batF(VY); if (!f.bat) return !t.bateau; return !!t.bateau && t.bateau.v === f.bat.v && t.bateau.photos.every(p => t[p.id] && t[p.id].img); };

test('U4708 bateau (#488) resté en base sans sa marque (ancienne version, copie restaurée) : il se remplace au lieu de tourner en rond', async () => {
  const VY = batBase(); await batMet(VY, 'aaaaaa', ''); await VY.majFiche('essai', { bat: null });
  await batMet(VY, 'bbbbbb', '');
  assert.equal((await VY.fiche('essai')).bat.v, 'bbbbbb');
  assert.ok(batCols(VY, 'traces').every(i => i === 'bateau' || i.startsWith('bateau-bbbbbb-')), batCols(VY, 'traces').join());
});
test('U4709 bateau (#488), envoi abandonné : ses images partent aussitôt, l’ancien bateau reste ; si la bascule était passée, rien n’est ôté', async () => {
  const VY = batBase(); await batMet(VY, 'aaaaaa', ''); const avant = batCols(VY, 'traces'), c0 = VY.corriger; let k = 0;
  VY.corriger = async (...x) => { if (++k === 3) throw Object.assign(new Error('r'), { code: 'unavailable' }); return c0(...x); };
  await batMet(VY, 'bbbbbb', 'aaaaaa').then(() => assert.fail('envoi passé'), () => {}); VY.corriger = c0;
  assert.ok(batCols(VY, 'traces').length > avant.length);
  assert.equal(await VF.batAbandonner(VY, 'essai', 'bbbbbb'), '');
  assert.deepEqual(batCols(VY, 'traces'), avant);
  assert.equal(await VF.batAbandonner(VY, 'essai', 'aaaaaa'), 'pose');
  assert.deepEqual(batCols(VY, 'traces'), avant);
});
test('U4710 bateau (#488), abandon coupé entre la note et les images : recommencé, il les retire quand même', async () => {
  const VY = batBase(); await batMet(VY, 'aaaaaa', ''); const avant = batCols(VY, 'traces'), c0 = VY.corriger, l0 = VY.lot, non = async () => { throw Object.assign(new Error('r'), { code: 'unavailable' }); }; let k = 0;
  VY.corriger = async (...x) => ++k === 3 ? non() : c0(...x);
  await batMet(VY, 'bbbbbb', 'aaaaaa').then(() => assert.fail('envoi passé'), () => {}); VY.corriger = c0;
  VY.lot = non; await VF.batAbandonner(VY, 'essai', 'bbbbbb').then(() => assert.fail('retrait passé'), () => {}); VY.lot = l0;
  assert.ok(batCols(VY, 'traces').length > avant.length);
  await VF.batAbandonner(VY, 'essai', 'bbbbbb');
  assert.deepEqual(batCols(VY, 'traces'), avant);
});
test('U4707 le fichier d’un bateau donné à « Importer un voyage » est refusé avec la marche à suivre (#488)', () => {
  const o = [...Buffer.from('BATEAU-PAQUET 1\n0000000010\n..........')];
  assert.match(VF.voyEntete(o).erreur, /bateau, pas d'un voyage.*Ajouter le bateau/);
});
test('U4700 bateau (#488), filtre : page complète gardée, lien nettoyé ; e-mail, passage caché, {bateau}, lien piégé, trop de photos refusés avec la raison', () => {
  const r = plain(VF.batFiltre(BAT())); assert.ok(r.ok, r.erreur); assert.equal(r.b.annonce, 'https://exemple.fr/bateau/1'); assert.equal(r.b.blocs.length, 6); assert.equal(r.b.photos[1].plan, true);
  const non = (x, re) => { const f = plain(VF.batFiltre(BAT(x))); assert.equal(f.ok, false, JSON.stringify(x)); assert.match(f.erreur, re); };
  const p = x => ({ blocs: [{ b: 'p', x }] });
  non(p('écrire à loueur@exemple.fr'), /e-mail/); non(p('[[1 000 €]]'), /\[\[/); non(p('à bord de {bateau}'), /\{bateau\}/); non(p('voir www.exemple.fr'), /lien/); non(p(''), /vide/); non(p('x'.repeat(1300)), /trop long/);
  non({ annonce: 'https://samboat.fr@autre.com/x' }, /lien de l'annonce/); non({ annonce: 'javascript:alert(1)' }, /lien de l'annonce/); non({ nom: '' }, /nom/); non({ blocs: [{ b: 'fixe', w: 'boatGal' }] }, /genre inconnu/);
  non({ photos: Array(21).fill({ id: 'b1' }) }, /20 au plus/); non({ photos: [{ id: 'b1' }, { id: 'b1' }] }, /double/); non({ format: 2 }, /plus récent/); non({ format: undefined }, /format/);
  assert.equal(VF.batFiltre(null).ok, false); assert.equal(VF.batFiltre([]).ok, false);
  /* une page sans galerie en reçoit une ; relue en base, les images doivent porter la version */
  assert.ok(VF.batFiltre(BAT(p('texte'))).b.blocs.some(b => b.b === 'galerie'));
  assert.equal(VF.cleanBat({ ...BAT(), v: 'abc123' }), null); assert.ok(VF.cleanBat({ ...BAT({ photos: [{ id: 'bateau-abc123-01' }] }), v: 'abc123' }));
});
test('U4701 bateau (#488), fichier : un voyage est nommé pour ce qu\'il est ; vide, coupé, plus récent, trop long, trop de photos', () => {
  const e = s => VF.batEntete(Buffer.from(s));
  assert.equal(e('BATEAU-PAQUET 1\n0000000120\n').n, 120); assert.match(e('VOYAGE-PAQUET 1\n0000000120\n').erreur, /fichier d'un voyage/); assert.match(e('').erreur, /vide ou coupé/);
  assert.match(e('<html><body>portail wifi</body></html>').erreur, /pas un bateau/); assert.match(e('BATEAU-PAQUET 2\n0000000120\n').erreur, /plus récente/); assert.match(e('BATEAU-PAQUET 1\n9999999999\n').erreur, /trop long/);
  assert.match(VF.batTable(Array(21).fill({ id: 'b', octets: 1 }), 0, 21).erreur, /Trop de photos/); assert.match(VF.batTable([{ id: 'b1', octets: 5 }], 0, 3).erreur, /coupé/); assert.match(VF.batTable([], 0, 5e7).erreur, /40 Mo/);
});
test('U4702 bateau (#488), page : même dessin que l\'Ionienne, tout échappé, sans l\'identifiant de sa galerie ni nom rempli par l\'appli', () => {
  const b = VF.batFiltre(BAT({ blocs: [{ b: 'p', x: '<img src=x onerror=1> **gras**' }, { b: 'galerie' }, { b: 'mesures', l: [{ a: '11 m', x: 'longueur' }] }], photos: [{ id: 'b1', mot: '"><script>' }] })).b, h = VF.batHtml(b, () => '');
  assert.ok(!/<script|<img src=x/.test(h)); assert.match(h, /<b>gras<\/b>/); assert.match(h, /class="specs"/); assert.ok(!/boatGal|data-boat|nvis/.test(h));
  assert.equal(VF.batNom({ bateau: 'voilier', bat: { nom: 'Mouette' } }), 'Mouette'); assert.equal(VF.batNom({ bateau: 'voilier' }), 'voilier'); assert.equal(VF.batNom({}), '');
  assert.equal(VF.cleanBatFiche({ v: '../x', nom: 'a' }), undefined); assert.deepEqual(plain(VF.cleanBatFiche({ v: 'abc123', nom: 'a', x: 1 })), { v: 'abc123', nom: 'a' });
});
test('U4703 bateau (#488), importer, remplacer, retirer : la mention d\'avant revient, aucune image ni note ne reste', async () => {
  const VY = batBase(); await batMet(VY, 'aaaaaa', '');
  assert.deepEqual(batCols(VY, 'traces'), ['bateau', 'bateau-aaaaaa-01', 'bateau-aaaaaa-02']); assert.deepEqual(batCols(VY, 'prive'), []); assert.deepEqual(batF(VY).bat, { v: 'aaaaaa', nom: 'Nom aaaaaa' }); assert.equal(batF(VY).bateau, 'voilier');
  /* remplacer sans avoir vu le bateau en place : rien ne change */
  assert.equal((await batMet(VY, 'bbbbbb', '').then(() => null, e => e)).code, 'change'); assert.equal(batF(VY).bat.v, 'aaaaaa');
  await batMet(VY, 'bbbbbb', 'aaaaaa'); assert.deepEqual(batCols(VY, 'traces'), ['bateau', 'bateau-bbbbbb-01', 'bateau-bbbbbb-02']);
  assert.equal((await batMet(VY, 'bbbbbb', 'aaaaaa')).deja, true, 'reprise après une réponse perdue');
  await VF.batRetirer(VY, 'essai', { vu: 'bbbbbb', quand: 1e12 }); assert.deepEqual(batCols(VY, 'traces'), []); assert.deepEqual(batCols(VY, 'prive'), []); assert.ok(!batF(VY).bat); assert.equal(batF(VY).bateau, 'voilier');
  await batMet(VY, 'cccccc', ''); assert.ok(batEntier(VY));
  /* une image illisible : rien ne part */
  const n = JSON.stringify(VY._etat()); assert.equal((await VF.batImporter(VY, 'essai', VF.batFiltre(BAT()).b, { b1: BIMG }, { v: 'dddddd', vu: 'cccccc', quand: 1e12 }).then(() => null, e => e)).code, 'image'); assert.equal(JSON.stringify(VY._etat()), n);
});
test('U4704 bateau (#488), coupure à chaque écriture, réponse perdue ou non : l\'ancien entier ou le nouveau entier, puis reprise, abandon ou retrait sans rien d\'inutile', async () => {
  const depart = batBase(); await batMet(depart, 'aaaaaa', ''); const g = plain(depart._etat()); let coupes = 0;
  for (const ecrit of [false, true]) for (let n = 0; n < 9; n++) for (const suite of ['reprise', 'autre', 'retrait']) {
    const c = batBase({ graine: g, panne: { apres: n, code: ecrit ? 'timeout' : 'unavailable', ecrit } }); const e = await batMet(c, 'bbbbbb', 'aaaaaa').then(() => null, x => x); if (e) coupes++;
    assert.ok(batEntier(c), 'coupé à ' + n); const VY = batBase({ graine: plain(c._etat()) }), la = batF(VY).bat.v, tard = 1e12 + 4e6;
    if (suite === 'reprise') { await batMet(VY, 'bbbbbb', la === 'bbbbbb' ? '' : la); assert.equal(batF(VY).bat.v, 'bbbbbb'); }
    else if (suite === 'autre') { await batMet(VY, 'cccccc', la, tard); assert.equal(batF(VY).bat.v, 'cccccc'); }
    else { await VF.batRetirer(VY, 'essai', { vu: la, quand: tard }); assert.deepEqual(batCols(VY, 'traces'), [], 'après retrait, coupé à ' + n); }
    assert.ok(batEntier(VY)); assert.equal(batCols(VY, 'traces').length, suite === 'retrait' ? 0 : 3, suite + ' ' + n + ' ' + ecrit); assert.deepEqual(batCols(VY, 'prive'), []);
  }
  assert.ok(coupes > 20, 'les coupures ont bien eu lieu');
});
test('U4705 bateau (#488), deux téléphones en même temps : un seul bateau, toutes ses photos ; un envoi abandonné puis rattrapé ne bascule plus', async () => {
  const VY = batBase(), r = await Promise.allSettled([batMet(VY, 'aaaaaa', ''), batMet(VY, 'bbbbbb', '')]);
  assert.equal(r.filter(x => x.status === 'fulfilled').length, 1); assert.ok(batEntier(VY)); assert.ok(batF(VY).bat);
  /* le perdant laisse ses images une heure, puis le geste suivant les ôte */
  await VF.batMenage(VY, 'essai', 1e12 + 4e6); assert.equal(batCols(VY, 'traces').length, 3); assert.deepEqual(batCols(VY, 'prive'), []);
});
test('U4706 bateau (#488), voyage effacé pendant un envoi : l\'envoi s\'arrête, rien du bateau ne reste ; une personne désignée ne change rien', async () => {
  const VY = batBase(); await batMet(VY, 'aaaaaa', ''); const c0 = VY.corriger; let k = 0;
  VY.corriger = async (...x) => { if (++k === 3) await VY.majFiche('essai', { etat: 'retrait' }); return c0(...x); };
  const e = await batMet(VY, 'bbbbbb', 'aaaaaa').then(() => null, x => x);
  assert.ok(e, 'l\'envoi a continué sur un voyage en cours d\'effacement');
  assert.equal(batCols(VY, 'traces').length, 4, 'une image du nouveau était partie'); const W = batBase({ graine: plain(VY._etat()) }); await VF.batVider(W, 'essai'); assert.deepEqual(batCols(W, 'traces'), []);
  const D = VF.vyMemoire({ moi: { uid: 'autre' }, graine: plain(VY._etat()), enLigne: () => true }); for (const f of [() => batMet(D, 'cccccc', ''), () => VF.batRetirer(D, 'essai', { vu: 'aaaaaa', quand: 1 })]) assert.equal((await f().then(() => null, x => x)).code, 'refus');
});

/* ---------- un second voyage (3.0, tickets 351 et 441) ---------- fonctions pures de v3/tot/choix.js et v3/second-creer.js ; voyage inventé */
const SEC = (() => { const lire = f => fs.readFileSync(path.join(__dirname, '..', 'v3', f), 'utf8'), choix = lire('tot/choix.js'), creer = lire('second-creer.js'), b = { Intl };
  vm.createContext(b); vm.runInContext(lire('contenu-format.js') + choix.slice(0, choix.indexOf('\nconst COL=')) + choix.slice(choix.indexOf('\nfunction coCadre'), choix.indexOf('/* le voyage principal, pour « Mes voyages »')) +
    creer.slice(creer.indexOf('const CNZ='), creer.indexOf('\nfunction neBrouillon')).replace(/\nconst NE=[^\n]*/g, '') + ';globalThis.SEC={coLien,coEcrit,coChoisit,coResume,coResumeDe,coNote,coCadre,cvDepart,cvCtxLibre,cvNeuf,cvLire,cvJ,neFuseau,neEcart,neDegre,neVerifie,neChange,CNZ}', b); return b.SEC; })();
const SK1 = 'a1b2c3d4e5f6a1b2c3d4e5f6', SCODE = 'f6e5d4c3b2a1f6e5d4c3b2a1';
const neForm = o => ({ nom: 'Tour inventé', debut: '2031-05-30', fin: '2031-06-02', port: 'Port Inventé, Pays', la: '43,1', lo: '5.9', fuseau: 'Europe/Paris', ...o });

test('U4421 liens d\'un second voyage : écrits puis relus ; un lien de recette refusé par la vraie appli ; aucun masque d\'avant ne laisse voir la clé', () => {
  for (const rec of [true, false]) for (const o of [{ q: 'w', k: SK1, s: '' }, { q: 'w', k: SK1, s: SCODE }, { q: 'x', k: SK1, s: '' }]) for (const fin of ['', '&v3=1', '&ap=0']) assert.deepEqual(plain(SEC.coLien('https://exemple.test/' + SEC.coEcrit(o, rec) + fin, rec)), { ...o, ap: false });
  /* le journal technique (app.html) masque aussi une barre encodée */
  const acc = fs.readFileSync(path.join(__dirname, '..', 'app.html'), 'utf8').match(/\.replace\(\/\\b\(trips\|pub[^)\n]*\)[^\n]*?•••"\)/)[0], jm = new Function('s', 'return s' + acc); for (const l of ['trips/rec_' + SK1 + '-' + SCODE, 'trips%2Frec_' + SK1 + '-' + SCODE, 'pub%2f' + SK1]) assert.ok(!jm('#w=' + l).includes(SK1) && !jm('#w=' + l).includes(SCODE), l);
  assert.equal(SEC.coLien(SEC.coEcrit({ q: 'w', k: SK1 }, true), false), null, 'un voyage de recette ouvert dans la vraie appli');
  assert.equal(SEC.coLien('#x=pub/' + SK1 + '&v3=1&ap=1', true).ap, true); assert.equal(SEC.coLien('#w=trips%2Frec_' + SK1, true).k, SK1);
  for (const h of ['', '#k=' + SK1, '#v=' + SK1, '#w=pub/' + SK1, '#x=trips/' + SK1, '#w=trips/court', '#w=trips/../' + SK1, '#w=trips/' + SK1 + '/x', '#x=pub/' + SK1 + '-' + SCODE]) assert.equal(SEC.coLien(h, true), null, h);
  const masque = new Function('return ' + /const masqueCles=(s=>.*);\n/.exec(fs.readFileSync(path.join(__dirname, '..', 'core.js'), 'utf8'))[1])();
  for (const o of [{ q: 'w', k: SK1, s: SCODE }, { q: 'x', k: SK1 }]) { const m = masque('erreur sur https://exemple.test/' + SEC.coEcrit(o, true)); assert.ok(!m.includes(SK1) && !m.includes(SCODE), m); }
});
test('U4422 quel voyage s\'ouvre : l\'adresse, puis la fenêtre, puis le téléphone ; le principal sinon', () => {
  const liste = [{ q: 'w', k: SK1 }, { q: 'x', k: 'vitrine12345' }], ou = o => { const r = SEC.coChoisit({ hash: '', fen: null, tel: null, liste, rec: true, ...o }); return r && r.q + ':' + r.k; };
  assert.equal(ou({}), null); assert.equal(ou({ tel: 'w:' + SK1 }), 'w:' + SK1); assert.equal(ou({ fen: '-', tel: 'w:' + SK1 }), null, 'la fenêtre passe avant le téléphone'); assert.equal(ou({ fen: 'x:vitrine12345', tel: 'w:' + SK1 }), 'x:vitrine12345');
  assert.equal(ou({ hash: '#k=ionienne1234', fen: 'w:' + SK1 }), null, 'le lien de l\'Ionienne ouvre l\'Ionienne'); assert.equal(ou({ hash: '#k=' + SK1 }), 'w:' + SK1, 'un second voyage écrit à l\'ancienne');
  assert.equal(ou({ hash: '#w=trips/rec_nouveau12345', fen: '-' }), 'w:nouveau12345'); assert.equal(ou({ tel: 'w:pasdanslaliste' }), null); assert.equal(ou({ tel: 'w:' + SK1, liste: [] }), null);
});
test('U4423 notes du téléphone par voyage : celles d\'avant restent à qui les a écrites, rien n\'est emprunté (#351)', () => {
  const N = ['ion27:brevet', 'ion27:brevetof', 'ion27:sac', 'ion27:props'];
  for (const n of N) { assert.equal(SEC.coNote(n, 'A', 'A', false), n); assert.equal(SEC.coNote(n, 'A', 'B', true), n + ':B'); assert.equal(SEC.coNote(n, 'A', 'B', false), n + ':B'); assert.equal(SEC.coNote(n, null, 'B', true), n + ':B', 'un second voyage a pris les notes d\'origine'); assert.equal(SEC.coNote(n, null, 'A', false), n); assert.equal(SEC.coNote(n, 'A', '', false), n); }
  assert.equal(SEC.coNote('ion27:cine', 'A', 'B', true), 'ion27:cine'); assert.equal(SEC.coNote('ion27:me:B', 'A', 'B', true), 'ion27:me:B');
});
test('U4424 résumé d\'un voyage : tout ou rien', () => {
  const f = plain(SEC.neVerifie(neForm(), 'vinvente', '2031-01-01').f); assert.deepEqual(plain(SEC.coResume(f)), f); assert.deepEqual(plain(SEC.coResume({ ...f, piege: 1 })), f, 'champ inconnu gardé');
  const cas = { 'identifiant de l\'Ionienne': f => { f.voy = 'ionienne'; }, 'nom vide': f => { f.nom = ''; }, 'jour sauté': f => { f.jours[1].le = '2031-06-05'; }, 'jour en double': f => { f.jours[1].id = 'j01'; }, 'un seul jour': f => { f.jours.length = 1; }, 'date impossible': f => { f.depart = '2031-13-01T10:00'; }, 'fuseau inconnu': f => { f.fuseau = 'Nulle/Part'; }, 'écart illisible': f => { f.decalage = '2'; }, 'écart impossible': f => { f.decalage = '+99:99'; }, 'position en texte': f => { f.base.la = '43'; }, 'hors du globe': f => { f.base.lo = 200; }, 'base sans nom': f => { delete f.base.nom; }, 'retour avant le départ': f => { f.retour = '2031-05-01T10:00'; } };
  for (const k in cas) { const g = plain(f); cas[k](g); assert.equal(SEC.coResume(g), null, k); } for (const x of [null, 'x', [], {}]) assert.equal(SEC.coResume(x), null);
});
test('U4425 contenu de départ : accepté par la lecture normale, relu à l\'identique, sans rien de l\'Ionienne', () => {
  for (const o of [{}, { fin: '2031-05-31' }, { fin: '2031-07-08' }, { debut: '2031-12-30', fin: '2032-01-03' }]) { const f = SEC.neVerifie(neForm(o), 'vinvente', '2031-01-01').f, c = SEC.cvDepart(f), n = SEC.cvNeuf(c, SEC.cvCtxLibre({ voy: 'vinvente', c }), 1, 'revisiona1'); assert.ok(n.doc, n.dit);
    assert.ok(!C.fsProblem(plain(n.doc)), C.fsProblem(plain(n.doc))); const r = SEC.cvLire(plain(n.doc), SEC.cvCtxLibre(n.doc, 'vinvente')); assert.equal(r.erreur, undefined); assert.equal(SEC.cvJ(r.c), SEC.cvJ(c)); assert.deepEqual(plain(SEC.coResumeDe(r.c, 'vinvente')), plain(f), 'le résumé tiré du contenu change le voyage');
    assert.ok(!/ionien|lefkada|ligia|gr[eè]ce|preveza|transavia|lagoon/i.test(SEC.cvJ(c).replace('github.com/francaron-arch/croisiere-ionienne', '')), 'un mot de l\'Ionienne dans un voyage neuf'); assert.ok(SEC.cvLire(plain(n.doc), SEC.cvCtxLibre(n.doc, 'autre')).erreur, 'contenu d\'un autre voyage accepté'); }
  assert.ok(SEC.cvLire({ format: 1, voy: 'ionienne', rev: 'revisiona1', c: {} }, SEC.cvCtxLibre({ voy: 'ionienne', c: {} })).erreur); assert.ok(SEC.cvLire(null, SEC.cvCtxLibre(null)).erreur);
});
test('U4426 formulaire « Nouveau voyage » : ce qui est refusé, et l\'heure sur place', () => {
  const dit = o => SEC.neVerifie(neForm(o), 'vinvente', '2031-01-01').dit || ''; assert.equal(dit({}), '');
  for (const [o, m] of [[{ nom: ' ' }, /nom/], [{ nom: 'a [[b]]' }, /crochets/], [{ debut: '' }, /jour/], [{ fin: '2031-05-29' }, /avant/], [{ fin: '2031-05-30' }, /deux jours/], [{ fin: '2031-07-20' }, /40 jours/], [{ debut: '2030-05-01', fin: '2030-05-05' }, /déjà passé/], [{ port: '' }, /port/], [{ la: 'abc' }, /port/], [{ la: '89' }, /port/], [{ fuseau: 'Mars' }, /heure/]]) assert.match(dit(o), m, JSON.stringify(o));
  assert.deepEqual([SEC.neDegre('38,79'), SEC.neDegre('-5.1'), SEC.neDegre(''), SEC.neDegre('1e3'), SEC.neDegre(null)].map(String), ['38.79', '-5.1', 'NaN', 'NaN', 'NaN']);
  assert.deepEqual([SEC.neEcart('Europe/Paris', '2031-01-10'), SEC.neEcart('Europe/Paris', '2031-07-10'), SEC.neEcart('America/Martinique', '2031-07-10'), SEC.neEcart('Pacific/Tahiti', '2031-07-10')], ['+01:00', '+02:00', '-04:00', '-10:00']);
  assert.equal(SEC.neChange(SEC.neVerifie(neForm({ debut: '2031-10-24', fin: '2031-10-28' }), 'vinvente', '2031-01-01').f), true); assert.equal(SEC.neChange(SEC.neVerifie(neForm(), 'vinvente', '2031-01-01').f), false);
  assert.deepEqual([SEC.neFuseau(43, 5), SEC.neFuseau(38.8, 20.7), SEC.neFuseau(38.7, -9.2), SEC.neFuseau(14.5, -61)], ['Europe/Paris', 'Europe/Athens', 'Europe/Lisbon', 'America/Martinique']); for (const z of SEC.CNZ) assert.match(SEC.neEcart(z[0], '2031-06-01'), /^[+-]\d\d:\d\d$/);
});
test('U4427 cadre de la carte autour de la base : elle est au milieu, même loin de l\'équateur', () => {
  for (const [la, lo] of [[43, 5.9], [-17.5, -149.5], [70, 20]]) { const m = SEC.coCadre(la, lo), [n, o, s, e] = m.carte; assert.ok(n > la && s < la && o < lo && e > lo); assert.ok(Math.abs((n + s) / 2 - la) < 1e-9 && Math.abs((o + e) / 2 - lo) < 1e-9); assert.ok(m.mer.dla > 0 && m.mer.dlo > 0 && m.mer.la0 < la); }
});
test('U4428 restauration d\'un seul voyage : lui seul, avec ses petits dossiers ; repère inconnu ou douteux : rien', () => {
  const sha = t => require('node:crypto').createHash('sha256').update(t).digest('hex'), T = { cleA: { crew: {} }, cleB: { crew: {} } }, R = { declares: { [sha('cleA')]: { p: 1 }, [sha('cleB')]: { p: 2 } }, histoire: { [sha('cleB')]: { v: 1 } } };
  const u = plain(BK.unVoyage(T, R, BK.repere('cleB'))); assert.deepEqual(Object.keys(u.trips), ['cleB']); assert.deepEqual(u.racine, { declares: { [sha('cleB')]: { p: 2 } }, histoire: { [sha('cleB')]: { v: 1 } } });
  assert.deepEqual(plain(BK.unVoyage(T, {}, BK.repere('cleA')).racine), {}); for (const r of ['', 'tous', '00000000', undefined]) assert.equal(BK.unVoyage(T, R, r), null);
});

/* ---------- 3.0 : passer en historique (voyage-histoire-regles.js, ticket 407) ---------- croisière inventée */
const hiCroisiere = () => ({ cle: 'croisiere', titre: 'Croisière inventée', bateau: 'Bateau inventé',
  jours: [{ id: 'j01', le: '2031-05-30', t: 'Arrivée', seq: ['base'], night: 'base', segs: [] },
    { id: 'j02', le: '2031-05-31', t: 'Vers la baie', seq: ['criqueA', 'moulin', 'baie'], night: 'baie', segs: [{ vers: 'criqueA', mn: 3.14, pts: [[47, -3], [47.02, -3], [47.04, -3], [47.05, -3]] }, { vers: 'baie', mn: 4, pts: [[47.05, -3], [47.1, -3]] }] },
    { id: 'j03', le: '2031-06-01', t: 'Retour', seq: ['base'], night: 'base', segs: [] }],
  endroits: { base: { type: 'base', la: 47, lo: -3, nom: 'Port Inventé' }, criqueA: { type: 'bain', la: 47.05, lo: -3, nom: 'Crique' }, baie: { type: 'nuit', la: 47.1, lo: -3, nom: 'Baie' }, moulin: { type: 'rando', la: 47.1, lo: -3.01, nom: 'Moulin' }, autre: { type: 'nuit', la: 47.3, lo: -3, nom: 'Anse' } },
  carnet: [{ id: 'AbC', day: 'j02', text: 'Bain', img: 'IMG1', by: 'eq1', at: 1, pos: { la: 47.051, lo: -3 } }, { id: 'abc', day: 'j02', text: 'Un mot seul', img: '', by: 'eq1', at: 2 }, { id: 'long', day: 'j03', text: 'm'.repeat(390), img: 'IMG2', by: 'skipper', at: 3 }],
  propositions: [{ id: 'pr1', day: 'j02', text: 'Jamais publiée', img: 'IMG3', by: 'eq1', at: 4 }, { id: 'pr2', day: 'j02', text: 'mot proposé', img: '', by: 'eq1', at: 5 }],
  meteo: { j02: { day: 'j02', kn: 8, kmax: 17, gust: 24, dir: 315, code: 2, t: 27, wave: .6, sea: 21 } }, bord: { j02: { dep: '08:00', arr: '15:30', moteur: 1.5, ev: [{ id: 'e', h: '10:00', x: 'Dauphins' }] } },
  points: [{ day: 'j02', la: 47.301, lo: -3 }], notes: [{ id: 'eq1_baie', s: 'baie', by: 'eq1', t: 'Eau claire', at: 1 }, { id: 'eq1_disparu', s: 'disparu', by: 'eq1', t: 'Lieu retiré', at: 1 }], equipage: [{ id: 'eq1', name: 'Équipier' }, { id: 'eq2', name: 'Équipière' }] });
test('U4070 historique (#407) : la croisière devient un voyage accepté par le filtre, sans rien perdre ni montrer de trop', () => {
  const x = plain(VF.hiConvertit(hiCroisiere())), f = filtre(x.o); assert.ok(f.ok, f.erreur); assert.deepEqual(f.refus, []); assert.equal(f.nIgnores, 0);
  const E = f.v.jours['2031-05-31'].etapes; assert.deepEqual(E.map(e => [e.nom, e.type, e.preuve]), [['Crique', 'bain', 'position'], ['Baie', 'nuit', 'saisi'], ['Anse', 'passage', 'position']], 'programme, puis l\'escale où l\'on est passé');
  assert.equal(E[0].trajet.mnEstime, 3.1); assert.equal(E[0].trajet.points.length, 2); assert.ok(!E[2].trajet, 'trajet inventé');
  assert.match(f.v.jours['2031-05-31'].note, /Moulin/); assert.equal(VF.voyMilles(f.v).mn, 7);
  const P = Object.entries(f.v.photos), pub = P.filter(([i]) => x.ouvertes[i]); assert.equal(P.length, 3); assert.equal(pub.length, 2);
  const non = P.find(([i]) => !x.ouvertes[i]); assert.equal(non[1].vis, 'moi'); assert.match(non[0], /^q-/); assert.equal(x.motsSeuls, 1);
  assert.equal(pub.find(([, p]) => /Bain/.test(p.legende))[1].etape, E[0].id, 'photo à son étape'); assert.match(pub[0][1].legende, /Équipier/);
  const T = VF.cleanVTextes(Object.entries(x.textes).map(([id, d]) => ({ id, ...d })), { debut: '2031-05-30', fin: '2031-06-01' });
  assert.equal(T.length, Object.keys(x.textes).length, 'un texte refusé à la relecture'); const lg = f.v.photos['p-long'].legende; assert.ok(lg.includes('m'.repeat(390)) && /Skipper$/.test(lg), 'mot long coupé'); assert.ok(!T.some(t => t.texte.includes('mmm')), 'le mot d\'une photo écrit à part : il resterait lisible, photo retirée');
  assert.deepEqual(plain(VF.voyTextesDuJour(T, '2031-05-31', f.v.jours['2031-05-31'])).map(t => t.genre).sort(), ['bord', 'note', 'souvenir']);
  assert.deepEqual(plain(VF.voyTextesSansJour(T, f.v.jours)).map(t => t.texte).sort(), ['Lieu retiré', 'Équipier, Équipière'], 'note d\'un lieu disparu perdue');
  assert.ok(!f.v.voyage.vedettes.some(i => !x.ouvertes[i]), 'couverture jamais publiée'); assert.deepEqual(plain(VF.hiConvertit(hiCroisiere())), x, 'refaire la copie donne autre chose');
});
test('U4071 historique (#407) : météo, noms de document, tracé réduit', () => {
  assert.deepEqual(plain(VF.hiMeteo({ kn: 8, kmax: 17, gust: 24, dir: 315, code: 2, t: 27, wave: .6, sea: 21 })), { ciel: 'voilé', tmax: 27, vent: 17, niveau: 3, ventDe: 'NO', rafales: 24, houle: .6, eau: 21 });
  assert.equal(VF.hiMeteo({ kn: 5, dir: null, code: 0, t: 20 }).ventDe, undefined); assert.equal(VF.hiMeteo({ kn: 5, dir: 359, code: 0, t: 20 }).ventDe, 'N'); assert.equal(VF.hiMeteo(undefined), undefined);
  for (const c of [0, 2, 3, 45, 61, 73, 81, 95]) assert.ok(VF.voyCielIco(VF.hiMeteo({ kn: 5, dir: 0, code: c, t: 20 }).ciel), 'ciel sans dessin : ' + c);
  const n = VF.hiNoms('p-'); assert.notEqual(n('AbC'), n('abc')); assert.equal(n('AbC'), n('AbC')); assert.ok(VF.voyIdOk(n('É/._' + 'x'.repeat(80))));
  assert.equal(VF.hiPoints(Array.from({ length: 200 }, (_, i) => [47, i / 100]), 60).length, 60); assert.equal(VF.hiPoints([[1, 1], [2, 2]], 60).length, 0);
});
const hiEssai = async (VY, C, o = {}) => { const x = VF.hiConvertit(C), f = VF.voyFiltrer(x.o); f.v.textes = x.textes; const images = {}; for (const i of Object.keys(x.images)) images[i] = async () => INV.jpeg({ l: 320 + Number(x.images[i].slice(3)) });
  const b = await VF.voyImporter(VY, { v: f.v, images, refus: f.refus }, { hex: 'a'.repeat(64), rec: false, quand: 1000, encoder: async () => ({ grande: 'data:image/jpeg;base64,AAAA', vignette: 'data:image/jpeg;base64,AAAA', l: 320, h: 240 }), empreinte: async o => Buffer.from(o).toString('hex').slice(0, 64), ouvertes: x.ouvertes, prete: true, ...o }); return { b, v: f.v, id: b.id }; };
test('U4072 historique (#407) : copie prête lue du seul skipper, puis complète ; publiée ensuite, une photo s\'ouvre ; un mot retiré s\'en va', async () => {
  const VY = VF.vyMemoire({ moi: { uid: 'sk', google: true, mel: 'sk@example.com', chef: true }, enLigne: () => true }), C = hiCroisiere();
  let r = await hiEssai(VY, C); const V = () => VY._etat().voyages[r.id]; assert.equal(V().fiche.etat, 'import', 'lisible avant le « oui »'); assert.equal(V().fiche.textes, true);
  const ph = () => Object.fromEntries(Object.entries(V().cols.photos).map(([i, p]) => [i, p.ouverte])); assert.deepEqual(ph(), { 'p-abc': true, 'p-long': true, 'q-pr1': false });
  let L = await VF.voyLire(VY, r.id, false); assert.deepEqual(plain(VF.hiManque(r.v, L, [])), []); assert.ok(L.textes.length >= 5);
  assert.deepEqual(plain(VF.hiManque({ ...r.v, photos: { ...r.v.photos, perdue: {} } }, L, [])), ['1 photo']); assert.deepEqual(plain(VF.hiManque({ ...r.v, photos: { ...r.v.photos, perdue: {} } }, L, ['perdue'])), [], 'retirée exprès');
  /* le skipper referme une photo ; la proposition est publiée ; le mot seul est effacé : la copie suivante suit */
  await VY.lot(r.id, [['photos', 'p-long', { ouverte: false }, 'fusion']]);
  C.carnet.push(C.propositions.shift()); C.carnet = C.carnet.filter(c => c.id !== 'abc'); r = await hiEssai(VY, C, { prete: false });
  assert.equal(V().fiche.etat, 'complet'); assert.deepEqual(ph(), { 'p-abc': true, 'p-long': false, 'p-pr1': true }); assert.ok(!Object.values(V().cols.textes).some(t => t.texte === 'Un mot seul'), 'mot retiré encore lisible');
  await VF.voyEffacer(VY, r.id, false); assert.ok(!Object.keys(V().cols.textes || {}).length, 'textes restés après l\'effacement');
});
test('U4077 relecture 3.0.0 : l\'origine d\'une photo de la copie ; une demande de retrait survit à l\'effacement du voyage', async () => {
  const C = hiCroisiere(), x = plain(VF.hiConvertit(C)); assert.deepEqual(x.de, { 'p-abc': ['carnet', C.carnet.find(c => c.img && VF.hiNoms('p-')(c.id) === 'p-abc').id], 'p-long': ['carnet', 'long'], 'q-pr1': ['carnetp', 'pr1'] });
  assert.deepEqual(plain(VF.hiOrigines(C.jours.map(j => ({ id: j.id, le: j.le })), C.carnet, C.propositions)), x.de, 'les noms dépendent d\'autre chose que des jours et du carnet');
  const VY = VF.vyMemoire({ moi: { uid: 'sk', google: true, mel: 'sk@example.com', chef: true }, enLigne: () => true }), r = await hiEssai(VY, C), V = () => VY._etat().voyages[r.id];
  /* copie de la croisière : on tranche d'abord, et rien n'a bougé */
  await VY.cacher(r.id, 'p-abc', true); const etat = V().fiche.etat, av = JSON.stringify(V().cols); assert.equal((await VF.voyEffacer(VY, r.id, false).then(() => null, e => e)).code, 'demandes'); assert.equal(V().fiche.etat, etat); assert.equal(JSON.stringify(V().cols), av, 'copie entamée');
  /* réseau coupé juste après la fermeture, remise comprise ; à la relance, la demande n'est toujours pas prise pour un effacement */
  const mf = VY.majFiche, ca = VY.cachees, coupe = async () => { throw { code: 'unavailable' }; }; VY.majFiche = async (...a) => { const x = await mf.apply(VY, a); VY.majFiche = coupe; return x; }; VY.cachees = coupe;
  assert.equal((await VF.voyEffacer(VY, r.id, false).then(() => null, e => e)).code, 'reseau'); VY.majFiche = mf; VY.cachees = ca; assert.equal(V().fiche.etat, 'retrait');
  assert.equal((await VF.voyEffacer(VY, r.id, false).then(() => null, e => e)).code, 'demandes', 'relance : demande oubliée'); assert.equal(JSON.stringify(V().cols), av, 'relance : copie entamée');
  await VY.decider(r.id, 'p-abc', (await VY.cachees(r.id))[0], 'remettre'); assert.equal(await VF.voyEffacer(VY, r.id, false), true, 'tranchée : l\'effacement finit'); await hiEssai(VY, C); await VY.cacher(r.id, 'p-abc', true);
  /* voyage importé : l'original est dans le fichier, la demande devient une marque */
  await VY.majFiche(r.id, { textes: false }); await VF.voyEffacer(VY, r.id, false); assert.deepEqual(Object.keys(V().cols.retraits), ['p-abc'], 'demande oubliée');
  await hiEssai(VY, C); assert.deepEqual(Object.keys(V().cols.photos).sort(), ['p-long', 'q-pr1'], 'photo retirée remontrée par la nouvelle copie');
});
test('U4073 historique (#407) : coupée à chaque écriture, la copie se reprend et finit identique', async () => {
  const neuf = () => VF.vyMemoire({ moi: { uid: 'sk', google: true, mel: 'sk@example.com', chef: true }, enLigne: () => true }), temoin = neuf(), t = await hiEssai(temoin, hiCroisiere()), but = JSON.stringify(plain(temoin._etat().voyages[t.id].cols));
  for (let n = 0; n < 12; n++) { const VY = neuf(); let reste = n; for (const m of ['creer', 'lot', 'majFiche']) { const f = VY[m]; VY[m] = async (...a) => { if (reste-- === 0) throw { code: 'unavailable' }; return f.apply(VY, a); }; }
    await hiEssai(VY, hiCroisiere()).catch(() => {}); reste = Infinity; await hiEssai(VY, hiCroisiere()); const c = plain(VY._etat().voyages[t.id].cols), b = JSON.parse(but); assert.deepEqual([c.jours, c.lieux, c.photos, c.textes], [b.jours, b.lieux, b.photos, b.textes], 'coupure ' + n); }
});
test('U4074 historique (#407) : ce qui reste d\'un ajout refusé ; combien perdent l\'accès', () => {
  const a = (...x) => plain(VF.hiAttente(...x)); assert.deepEqual(a('carnetp', 'set', { day: 'j01', text: 'Mon mot', by: 'eq1', img: 'data:image/jpeg;base64,AA', at: 5 }), { quoi: 'Souvenir', texte: 'Mon mot', img: 'data:image/jpeg;base64,AA' });
  assert.deepEqual(a('crew', 'set', { name: 'x' }), { quoi: 'Prénom', texte: 'x', img: '' }, 'le prénom est suivi (#485)'); assert.equal(a('crew', 'set', { sk: true }), null); assert.equal(a('usage', 'set', { n: 1 }), null); assert.equal(a('carnet', 'set', { day: 'j01', wx: { kn: 5 }, spot: 'baie' }), null, 'météo automatique');
  assert.equal(a('bring', 'upd', { who: 'eq1' }, { t: 'Palmes' }).texte, 'Je m\'en occupe : Palmes'); assert.match(a('bring', 'upd', { who: null }, undefined).texte, /ne m'en occupe plus/); assert.equal(a('polls', 'upd', { 'votes.eq1': 1 }, { q: 'Où ?', opts: ['Ici', 'Là'] }).texte, 'Mon vote « Là » : Où ?');
  assert.equal(a('polls', 'upd', { 'votes.eq1': null }, { q: 'Où ?', opts: 'x' }).texte, 'Mon vote retiré : Où ?'); assert.equal(a('ideas', 'upd', { 'likes.eq1': true, 'nons.eq1': false }, { t: 'Grotte' }).texte, 'Ça me tente : Grotte'); assert.equal(a('docs', 'del', undefined, { t: 'Taxi' }).texte, 'Suppression demandée : Taxi'); assert.match(a('polls', 'upd', { 'votes.eq1': 1 }).texte, /vote/); assert.match(a('envies', 'set', { s: ['x'] }).texte, /choix/); assert.match(a('docs', 'del').texte, /Suppression/); assert.equal(a('constructor', 'set', { t: 'x' }), null);
  assert.deepEqual([VF.hiPerdent(9, 6), VF.hiPerdent(9, 9), VF.hiPerdent(3, 5)], [3, 0, 0]);
});
/* Le vrai code d'accès à la base (fb-entry.js, enveloppé par v3/fb/entree.js), avec une fausse bibliothèque Firebase qui note
   chaque chemin écrit : une méthode ajoutée plus tard est donc essayée sans que personne y pense. */
const vraiAcces = async existe => {
  const W = [], lire = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/^import .*$/gm, '').replace(/^export (\*|\{).*$/gm, '').replace(/^export (async )?function/gm, '$1function');
  const snap = r => ({ exists: () => existe(r.p || ''), data: () => ({ uid: 'moi', p: 'moi', vk: 'vitrine', code: 'x' }), docs: [], metadata: {} }), note = async r => { W.push(r.p); };
  const lot = { set: r => W.push(r.p), delete: r => W.push(r.p), update: r => W.push(r.p), get: async r => snap(r), commit: async () => {} };
  const rien = async () => {}, u = { uid: 'moi', providerData: [{ providerId: 'google.com' }], getIdToken: rien, getIdTokenResult: async () => ({ claims: {} }) };
  const M = { initializeApp: () => ({}), getApp: () => ({}), getApps: () => [], initializeFirestore: () => ({}), getFirestore: () => ({}), persistentLocalCache: () => ({}), persistentMultipleTabManager: () => ({}), connectFirestoreEmulator() {}, connectAuthEmulator() {},
    collection: (_, p) => ({ p }), query: r => r, where: () => ({}), doc: (a, ...p) => ({ p: p.join('/') || a.p + '/neuf' }), onSnapshot: (r, o, cb) => { (typeof o === 'function' ? o : cb)({ ...snap(r), docs: [{ id: 'a', data: () => ({}), metadata: {} }] }); return () => {}; }, setDoc: note, updateDoc: note, deleteDoc: note, addDoc: note, getDoc: async r => snap(r), getDocFromServer: async r => snap(r), getDocsFromServer: async r => snap(r),
    writeBatch: () => lot, runTransaction: async (_, f) => f(lot), waitForPendingWrites: rien, increment: n => n, serverTimestamp: () => 0, terminate: rien, clearIndexedDbPersistence: rien,
    getAuth: () => ({ currentUser: u, authStateReady: rien }), signOut: rien, signInAnonymously: rien, signInWithCredential: rien, signInWithPopup: rien, linkWithPopup: rien, linkWithCredential: rien, updateCurrentUser: rien, unlink: rien, accesVoyages: () => ({}),
    GoogleAuthProvider: class { setCustomParameters() {} static credential() {} static credentialFromError() {} static credentialFromResult() {} }, navigator: { onLine: true }, localStorage: { getItem: () => null }, setTimeout: () => 0, console: { warn() {} }, crypto: require('node:crypto').webcrypto };
  for (const f of ['fb-entry.js', 'v3/fb/porte.js', 'v3/fb/proches.js', 'v3/fb/entree.js']) for (const l of fs.readFileSync(path.join(__dirname, '..', f), 'utf8').match(/^.*(?:^\s*import\b|\bimport\s*\().*$/gm)) assert.match(l, /^import \{[^}]*\} from "/, 'import que l\'essai ne sait pas lire : ' + l);
  /* une fonction de la bibliothèque importée plus tard et inconnue ici arrête l'essai : elle écrit peut-être */
  for (const f of ['fb-entry.js', 'v3/fb/porte.js', 'v3/fb/proches.js', 'v3/fb/entree.js']) for (const m of fs.readFileSync(path.join(__dirname, '..', f), 'utf8').matchAll(/^import \{([^}]*)\} from "firebase/gm)) for (const n of m[1].split(',')) assert.ok(n.trim() in M, 'fausse bibliothèque à compléter : ' + n);
  const f = new Function(...Object.keys(M), 'return (async()=>{const makeFire2=(()=>{' + lire('fb-entry.js') + '\nreturn makeFire})();const makeFire=(()=>{' + lire('v3/fb/porte.js') + '\nconst prochesApi=(()=>{' + lire('v3/fb/proches.js') + '\nreturn prochesApi})();\n' + lire('v3/fb/entree.js') + '\nreturn makeFire})();return makeFire({},"croisiereessaicle1")})()');
  return { S: await f(...Object.values(M)), W };
};
/* des arguments qui font vraiment écrire chaque méthode ; une nouvelle prend ceux du cas général */
const ARGS = { move: ['carnetp', 'carnet', 'a', { t: 1 }], publish: ['carnetp', 'carnet', 'a', () => ({ t: 1 })], lot: [[['voyage', 'a', { t: 1 }]]], contenu: [() => ({ doc: { rev: 'r' } })], pubSet: ['vitrine', {}], pubDel: ['vitrine', {}],
  confirme: ['carnet', { t: 1 }], creerVoyage: ['nouveauvoyageinvente1', 'codeinventecodeinvente', {}], chefDe: [], sub: ['carnet', () => {}] };
const essaieAcces = async (rangee, m) => { const ecrits = []; let refus = 0;
  for (const existe of [() => true, () => false, p => /carnetp/.test(p), p => !/nouveauvoyage|declares/.test(p)]) { const { S, W } = await vraiAcces(existe); VF.hiEnveloppe(S, () => rangee, () => { refus++; }, () => {}); W.length = 0;
    try { await S[m](...(ARGS[m] || ['carnet', 'a', { t: 1 }])); } catch (e) { if (e && e.code === 'historique') refus++; } await new Promise(r => setImmediate(r)); ecrits.push(...W); }
  return { ecrits, refus }; };
test('U3600 lien des proches : lecture du lien, recette refusée dans la vraie appli, lien en service, masquage', () => {
  const v = 'abcdefgh1234abcdefgh1234';
  assert.equal(C.vueLien('https://exemple.test/#x=vues/' + v, false), v); assert.equal(C.vueLien('#x=vues%2F' + v + '&ap=1', false), v); assert.equal(C.vueLien('vues:' + v, false), v); assert.equal(C.vueLien('Tiens : #x=vues/' + v + ' !', false), v);
  assert.equal(C.vueLien('#x=vues/rec-' + v, true), 'rec-' + v); assert.equal(C.vueLien('#x=vues/rec-' + v, false), '', 'lien de recette ouvert dans la vraie appli');
  for (const t of ['', null, '#k=abc', '#x=pub/' + v, '#x=vues/court', '#x=vues/' + v + 'z', '#x=vues/../' + v]) assert.equal(C.vueLien(t, true), '', String(t));
  assert.equal(C.prochesCourant([{ v: 'a', etat: 'on', at: 1 }, { v: 'b', etat: 'plein', at: 3 }, { v: 'c', etat: 'off', at: 9 }]).v, 'b'); assert.equal(C.prochesCourant([{ etat: 'off' }]), null); assert.equal(C.prochesCourant(false), null); assert.equal(C.prochesCourant([{ etat: 'prep', at: 5 }]), null, 'lien pas encore prêt');
  for (const t of ['#x=vues/' + v, 'ion27:pub:vues:' + v, 'vues/' + v + '/page/programme']) assert.ok(!C.masqueJournal(t).includes(v), t);
});
test('U2130 nuit passée : finie à 8 h le lendemain, heure grecque (#213)', () => {
  assert.equal(C.nuitPassee('2027-08-22', Date.parse('2027-08-23T04:59:00Z')), false); assert.equal(C.nuitPassee('2027-08-22', Date.parse('2027-08-23T05:01:00Z')), true); assert.equal(C.nuitPassee('', Date.now()), false);
});
test('U4075 lecture seule (#462) : aucune méthode qui écrit n\'échappe à la croisière rangée, et une nouvelle doit être classée', async () => {
  const { S } = await vraiAcces(() => true), M = Object.keys(S).filter(m => typeof S[m] === 'function'), libres = plain(VF.hiLibres()), muettes = plain(VF.hiMuettes()); assert.ok(M.length > 25, 'accès mal lu');
  /* ce que le compte du skipper peut écrire même alors ; « histoire » (poser, ôter) a ses propres essais, H1 à H8 */
  const PERMIS = { addDevice: /\/skdev\/moi$/, claimOwner: /\/meta\/owner$/, regSkipper: /^skippers\/moi$/, ficheVers: /^skippers\/moi$/, creerVoyage: /^(trips\/nouveauvoyageinvente1|declares|skippers|createurs)\// };
  const CONNUES = ['confirme', 'create', 'publish', 'contenu', 'pubSet', 'pubDel', 'createKey', 'photoPose'].concat(muettes);
  for (const m of M) {
    const r = await essaieAcces(true, m);
    if (libres.includes(m)) { for (const p of r.ecrits) assert.ok(PERMIS[m] && PERMIS[m].test(p), m + ' écrit dans une croisière rangée (' + p + ') : à retirer de hiLibres'); assert.equal(r.refus, 0, m); if (PERMIS[m]) assert.ok(r.ecrits.length, m + ' n\'écrit rien : l\'essai ne prouve rien'); continue; }
    assert.ok(CONNUES.includes(m), 'nouvelle méthode « ' + m + ' » : si elle écrit, l\'ajouter à CONNUES ; si elle ne fait que lire, à hiLibres (voyage-histoire-regles.js)');
    assert.deepEqual(r.ecrits, [], m + ' écrit dans une croisière rangée'); assert.ok(r.refus > 0, m + ' ne dit pas son refus');
    assert.ok((await essaieAcces(false, m)).ecrits.length, m + ' n\'écrit rien quand la croisière est ouverte : l\'essai ne prouve rien, compléter ARGS'); }
  /* rien de caché à l'enveloppe : ni objet, ni propriété invisible, ni méthode posée après coup, ni fonction exportée à côté */
  const objets = Object.getOwnPropertyNames(S).filter(m => !M.includes(m) && !['uid', 'mode', 'v3'].includes(m)); assert.deepEqual(objets.sort(), ['histoire', 'porte', 'proches'], 'objet qui échappe à la lecture seule');
  /* la porte (#535) dit qui entre, elle n'écrit jamais dans la croisière : hors de la lecture seule, mais tenue à ses chemins */
  assert.deepEqual(Object.keys(S.porte).sort(), ['attendus', 'bannis', 'designer', 'equipages', 'proprio', 'changer', 'codeLire', 'couper', 'entrer', 'etat', 'google', 'membres', 'mesPrenoms', 'moi', 'noter', 'nommer', 'ouvrir', 'prenomGoogle', 'remettre', 'retirer', 'suivre'].sort());
  for (const existe of [() => true, () => false]) { const { S, W } = await vraiAcces(existe); W.length = 0;
    for (const [m, a] of [['mesPrenoms', []], ['entrer', ['code']], ['nommer', ['Camille']], ['noter', []], ['ouvrir', []], ['retirer', ['camille@example.com']], ['designer', [{ a: 'camille@example.com', v: 'x', t: 'k' }]], ['remettre', ['a'.repeat(64)]], ['couper', []]]) try { await S.porte[m](...a); } catch (_) { /* refus : rien d'écrit */ }
    for (const p of W) assert.match(p, /^(portes\/croisiereessaicle1|comptes\/moi\/voyages\/croisiereessaicle1)(\/|$)|^attendus\/[0-9a-f]{64}_[0-9a-f]{64}$/, 'la porte écrit hors de son dossier : ' + p); }
  /* les liens des proches (3.6) : hors de la lecture seule comme la porte, et tenus à leur dossier vues/ (un voyage rangé y
     est fermé par les règles) */
  assert.deepEqual(Object.keys(S.proches).sort(), ['couperTout', 'creer', 'etat', 'liste', 'publier', 'retirer', 'visiteurs']);
  for (const existe of [() => true, () => false]) { const { S, W } = await vraiAcces(existe); W.length = 0;
    for (const [m, a] of [['creer', [{}]], ['publier', ['v1', {}]], ['etat', ['v1', 'off']], ['retirer', ['v1', 'h', true]], ['couperTout', []]]) try { await S.proches[m](...a); } catch (_) { /* refus : rien d'écrit */ }
    assert.ok(W.length, 'l\'essai ne prouve rien'); for (const p of W) assert.match(p, /^vues\//, 'les proches écrivent hors de leur dossier : ' + p); }
  assert.deepEqual(Object.getOwnPropertyNames(S.histoire).sort(), ['enlever', 'etat', 'etatDe', 'lire', 'oter', 'poser', 'rev', 'suivre', 'vider'], 'S.histoire ne passe pas par la lecture seule : elle ne sert qu\'au passage');
  /* enlever : seulement des photos du carnet, juste avant de rouvrir (H10) ; etatDe ne fait que lire */
  { const { S, W } = await vraiAcces(() => true); W.length = 0; await S.histoire.etatDe('autrecroisiere1'); await assert.rejects(S.histoire.enlever([['prog', 'a']])); assert.deepEqual(W, []); await S.histoire.enlever([['carnet', 'a'], ['carnetp', 'b']]); assert.deepEqual(W, ['trips/croisiereessaicle1/carnet/a', 'trips/croisiereessaicle1/carnetp/b']); }
  for (const [f, attendu] of [['fb-entry.js', ['makeFire', 'readPub']], ['v3/fb/entree.js', ['makeFire', 'ouvreVoyages']], ['v3/fb/porte.js', ['porteApi']], ['v3/fb/proches.js', ['ouvreProche', 'procheApi', 'prochesApi']]]) { const t = fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.deepEqual([...t.matchAll(/^export (?!\*)(?:async )?(?:function|const|let|class)? ?(\w+)/gm)].map(x => x[1]).sort(), attendu, f); assert.doesNotMatch(t, /\bfetch\(|XMLHttpRequest|sendBeacon|\bS\s*\[|Object\.(assign|defineProperty)\(S\b/, f);
    for (const x of t.matchAll(/\bS\s*\.\s*(\w+)\s*=(?![=>])/g)) assert.ok(M.includes(x[1]) || ['v3', 'histoire', 'voyages', 'porte', 'proches'].includes(x[1]), f + ' pose S.' + x[1] + ' après coup'); }
  /* une remarque reste permise */
  { const { S, W } = await vraiAcces(() => true); VF.hiEnveloppe(S, () => true, () => {}, () => {}); await S.confirme('retours', { t: 1 }); assert.equal(W.length, 1); }
  /* une méthode posée après coup par un écran échapperait à l'enveloppe : elle doit déjà être connue. Et aucun écran n'écrit sans passer par ST. */
  const dir = d => fs.readdirSync(path.join(__dirname, '..', d)).filter(f => f.endsWith('.js')).map(f => [d + '/' + f, fs.readFileSync(path.join(__dirname, '..', d, f), 'utf8')]);
  for (const [f, brut] of dir('ext').concat(dir('v3'))) { const t = brut.replace(/\/\*[\s\S]*?\*\//g, ''); assert.doesNotMatch(t, /\b(setDoc|updateDoc|deleteDoc|addDoc|writeBatch|runTransaction)\b/, f);
    assert.doesNotMatch(t, /\bST\s*\[[^\]]*\]\s*=(?!=)|Object\.\w+\(ST\b/, f); if (f !== 'ext/socle.js') assert.doesNotMatch(t, /\bmakeFire\(/, f);
    for (const x of t.matchAll(/\bST\s*\.\s*(\w+)\s*=(?![=>])/g)) assert.ok(M.includes(x[1]) || ['onError', 'hi', 'histoire', 'voyages'].includes(x[1]), f + ' ajoute ST.' + x[1]); }
  /* les voyages passés ont leur propre accès : il ne connaît pas les dossiers de la croisière */
  assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '../v3/fb/voyages.js'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ''), /trips/);
});
test('U4076 lecture seule (#462) : une méthode inconnue est arrêtée d\'office ; un geste n\'est noté qu\'une fois', async () => {
  let rangee = true; const fait = [], notes = [], S = { neuve: () => fait.push('neuve'), set: (...a) => fait.push(a[0]), add(c) { S.set(c); return 'id'; }, isGoogle: () => true, uid: 'moi' };
  VF.hiEnveloppe(S, () => rangee, m => m === 'add' ? 'faux' : undefined, m => notes.push(m));
  await assert.rejects(async () => S.neuve(), e => e.code === 'historique'); assert.equal(S.add('x'), 'faux'); assert.equal(S.isGoogle(), true); assert.deepEqual(fait, []); assert.deepEqual(notes, []);
  rangee = false; S.neuve(); assert.equal(S.add('x'), 'id'); assert.deepEqual(fait, ['neuve', 'x']); assert.deepEqual(notes, ['add']);
});
test('U470 cadrage : un repère du jour ne reste pas sous un bouton de la carte (#470)', () => {
  const W = 320, bas = 250, boutons = [{ x: 8, y: 8, w: 66, h: 200 }, { x: 246, y: 8, w: 66, h: 170 }];
  const v = { x: 100, y: 100, w: 32 }, ecran = (vue, p) => [(p[0] - vue.x) * W / vue.w, (p[1] - vue.y) * W / vue.w];
  const monde = (x, y) => [v.x + x * v.w / W, v.y + y * v.w / W];
  /* rien de caché : la vue prévue, sans la toucher */
  assert.equal(C.cadreLibre([monde(160, 120), monde(120, 200)], v, W, bas, boutons), v);
  /* un départ sous la colonne de gauche et une arrivée sous celle de droite */
  const pts = [monde(30, 100), monde(290, 150), monde(160, 230)], u = C.cadreLibre(pts, v, W, bas, boutons);
  assert.notEqual(u, v);
  for (const p of pts) {
    const [a, b] = ecran(u, p);
    assert.ok(a >= 15 && a <= W - 15 && b >= 15 && b <= bas - 15, 'hors champ : ' + [a, b]);
    for (const o of boutons) assert.ok(Math.hypot(a - Math.max(o.x, Math.min(a, o.x + o.w)), b - Math.max(o.y, Math.min(b, o.y + o.h))) >= 15, 'sous un bouton : ' + [a, b]);
  }
  /* aucune place possible (tout l'écran est pris) : la vue prévue reste */
  assert.equal(C.cadreLibre(pts, v, W, bas, [{ x: 0, y: 0, w: W, h: bas }]), v);
});

test('U373 repères et bouts de trait sur l\'eau : escales corrigées, traits au bout des escales, carte détaillée (#373)', () => {
  const R = path.join(__dirname, '..'), M = require('./fond-mer.js'), lire = f => fs.readFileSync(path.join(R, 'donnees', f + '.js'), 'utf8');
  const zone = /fichier:"([^"]+\.pmtiles)"/.exec(lire('zones'))[1];
  const fond = M.ouvrir(path.join(R, '..', zone));
  const b = vm.createContext({});
  vm.runInContext(['voyage', 'photos', 'itineraire', 'escales'].map(lire).join('\n') + ';globalThis.ids={escales:STOPS0,trajets:SEGS}', b);
  const { escales, trajets } = plain(b.ids), de = new Map(escales.map(s => [s.id, [s.la, s.lo]]));
  /* Vassiliki : 10 m, c'est le quai. Un bout de trait à plus de 50 m de son escale est une erreur, et un bout à terre aussi (Ligia : la marina) */
  assert.deepEqual(escales.filter(s => ['nuit', 'bain', 'port'].includes(s.type) && s.id !== 'vassiliki' && fond.terre(s.la, s.lo)).map(s => s.id), []);
  const routes = JSON.parse(fs.readFileSync(path.join(R, 'geo', 'routes3.json'))), loin = [];
  for (const k in routes) { const p = routes[k].pts;
    for (const [bout, id] of [[p[0], trajets[k][0]], [p[p.length - 1], trajets[k][1]]]) if (de.has(id) && (M.metres(bout, de.get(id)) > 50 || id !== 'ligia' && id !== 'vassiliki' && fond.terre(...bout))) loin.push(k + ' ' + id); }
  assert.deepEqual(loin, []);
});

test('U479 Accueil : « aucun voyage », « nos voyages en mer » ou l\'accueil habituel selon ce que le téléphone a (#479)', () => {
  const o = { vis: false, seul: false, garde: false, seconds: false, essai: false, historique: false, auj: '2027-09-10', fini: false, L: [{ ici: true, fin: '2027-08-28' }] };
  const m = x => box.accueilMode({ ...o, ...x });
  assert.equal(m({}), '', 'croisière à venir ou en cours');
  assert.equal(m({ fini: true }), 'passes');
  assert.equal(m({ fini: true, L: [{ ici: true, fin: '2027-08-28' }, { ici: false, fin: '2028-05-01' }] }), '', 'un autre voyage à venir');
  assert.equal(m({ fini: true, L: [{ ici: true }, { ici: false, fin: '' }] }), '', 'sans date connue : à venir');
  assert.equal(m({ fini: true, L: [{ ici: true }, { ici: false, fin: '2027-09-01' }] }), 'passes');
  assert.equal(m({ seul: true, L: [] }), 'rien', 'sans lien');
  assert.equal(m({ seul: true, essai: true, L: [{ ici: true, fin: '2027-08-28' }] }), '', 'voyage d\'essai demandé (recette)');
  assert.equal(m({ seul: true, garde: true, L: [] }), 'passes', 'voyages passés seulement');
  assert.equal(m({ vis: true, seul: true, L: [] }), '', 'visiteur');
  assert.equal(m({ fini: true, historique: true }), '', 'croisière rangée, chez le skipper');
});
/* ---------- audit 3.0 (#471, #473, #476) ---------- */
test('U471 ponctuation gardée avec son mot : le texte lu ne change pas', () => {
  const h = C.insec('Que fait-on ? D&#39;abord : « avant » !'), nu = h.replace(/<[^>]+>/g, '');
  assert.equal(nu, 'Que fait-on ? D&#39;abord : « avant » !');
  assert.ok(h.includes('<span class="nw">fait-on ?</span>') && h.includes('<span class="nw">D&#39;abord :</span>') && h.includes('<span class="nw">« avant » !</span>'));
  assert.equal(C.insec('rien à coller'), 'rien à coller');
  assert.equal(C.insec('dire « avant » !'), 'dire <span class="nw">« avant » !</span>');
});
test('U473 où en est un voyage, et plus de « Bon vent ! » après le retour', () => {
  const m = j => C.momentVoyage('2027-08-21', '2027-08-28', j);
  assert.deepEqual(['2027-08-20', '2027-08-21', '2027-08-28', '2027-08-29'].map(m), ['avenir', 'encours', 'encours', 'fini']);
  assert.equal(C.momentVoyage('', '', '2027-01-01'), 'avenir');
  const d = surPlace(2027, 7, 21, 14).getTime(), r = surPlace(2027, 7, 28, 8).getTime(), a = j => C.compteARebours(d, surPlace(2027, 7, j, 20).getTime(), r);
  assert.equal(a(28), 'Jour 8 sur 8'); assert.equal(a(22), 'Jour 2 sur 8'); assert.equal(a(29), 'Croisière terminée');
});
test('U476 menu du skipper : six rubriques, leurs pages, rien de perdu, autre écran intact (#583)', () => {
  const t = ['Annonce à l\'équipage', 'Carnet', 'Suivi', 'Qui a accès', 'Proches, lecture seule', 'Lien visiteur (lecture seule)', 'Mode skipper ✓', 'Le voyage', 'Historique', 'Voyages passés : qui peut lire', 'Mon compte', 'Bloc inconnu'];
  const M = C.skMenu('<h2>Skipper</h2><div>état</div>' + t.map((x, i) => '<h3>' + x + '</h3><p>b' + i + '.</p>').join(''));
  assert.deepEqual(plain(M.rubs.map(r => r.k + ':' + r.pages.map(p => p.id).join('+'))), ['annonce:annonce', 'acces:equipage+proches+visiteur', 'carnet:carnet', 'voyage:textes+histo+passes+autre', 'sert:sert', 'compte:compte']);
  const tout = M.tete + M.rubs.map(r => r.pages.map(p => p.h).join('')).join('');
  t.forEach((_, i) => assert.ok(tout.includes('<p>b' + i + '.</p>'), 'bloc perdu : ' + t[i]));
  assert.equal(M.rubs[5].pages[0].h, '<h4>Mode skipper ✓</h4><p>b6.</p><h4>Mon compte</h4><p>b10.</p>');
  assert.equal(C.skMenu('<h2>Le voyage</h2><h3>Carnet</h3>'), null);
  /* les sous-titres de « Qui a accès » restent avec lui, ils ne partent pas dans « Le voyage » */
  const A = C.skMenu('<h2>Skipper</h2><h3>Qui a accès</h3><h3>Retirés</h3><h3>Sans lien</h3><h3>Déjà dans tes équipages</h3><h3>Proches retirés</h3>');
  assert.equal(A.rubs.map(r => r.k + ':' + r.pages.map(p => p.id).join('+')).join(), 'acces:equipage+proches');
  /* sans le lien des proches ni l'ancien : « Accès » n'a qu'une page, il s'ouvre tout de suite */
  const S = C.skMenu('<h2>Skipper</h2><h3>Annonce à l\'équipage</h3><h3>Qui a accès</h3><h3>Le voyage</h3><h3>Historique</h3>');
  assert.deepEqual(plain(C.skOu(S, null, null, false)), { r: null, p: null });
  assert.deepEqual(plain(C.skOu(S, 'acces', null, false)), { r: 'acces', p: 'equipage' });
  assert.deepEqual(plain(C.skOu(S, 'voyage', null, false)), { r: 'voyage', p: null });
  assert.deepEqual(plain(C.skOu(S, 'voyage', 'histo', false)), { r: 'voyage', p: 'histo' });
  /* en large il y a toujours une page ; une rubrique ou une page disparue ne laisse pas un écran vide */
  assert.deepEqual(plain(C.skOu(S, null, null, true)), { r: 'annonce', p: 'annonce' });
  assert.deepEqual(plain(C.skOu(S, 'voyage', 'passes', true)), { r: 'voyage', p: 'textes' });
  assert.deepEqual(plain(C.skOu(S, 'carnet', 'carnet', false)), { r: null, p: null });
});

test('U4490 famille d’une idée : le type d’escale passe avant le genre (#449)', () => {
  assert.deepEqual([{ cat: 'resto' }, { cat: 'bar' }, { cat: 'plage' }, { cat: 'rando' }, { cat: 'visite' }, { cat: 'mouillage' }, {}].map(C.familleIdee), ['manger', 'manger', 'baigner', 'marcher', 'marcher', 'bateau', 'autres']);
  assert.deepEqual([{ stop: 'bain', cat: 'autre' }, { stop: 'nuit' }, { stop: 'port', cat: 'resto' }, { stop: 'rando' }, { stop: 'resto' }].map(C.familleIdee), ['baigner', 'bateau', 'bateau', 'marcher', 'manger']);
});

test('U3910 (#391) un voyage exporté pour une IA se relit à l\'identique, sous une clé neuve ; le bavardage est ignoré', () => {
  const v = filtre(INV.voyage()).v, t = VF.voyExportTexte(VF.voyExport({ fiche: v.voyage, jours: v.jours, lieux: v.lieux }));
  const r = VF.voyTexteLu('Voici ta réponse :\n```json\n' + t.slice(t.indexOf('{')) + '\n```\nBonne mer !');
  assert.equal(r.ok, true); assert.match(r.v.voyage.cle, /^ia-/); assert.notEqual(r.v.voyage.cle, v.voyage.cle);
  eqv(r.v.lieux, v.lieux); eqv(r.v.jours, v.jours); eqv(r.v.photos, {});
  assert.equal(VF.voyTexteLu(t).v.voyage.cle, r.v.voyage.cle, 'même texte, même clé');
  assert.ok(VF.voyTexteLu('pas de bloc').erreur); assert.ok(VF.voyTexteLu('{ "format": 1, "voyage": ').erreur);
});


test('U5420 (#542) carte « Météo » : chaque trajet a le niveau de son jour, une flèche par jour sur le plus long ; sans météo, neutre', () => {
  const T = [{ jour: 'a', pts: [[0, 0], [0, 1]] }, { jour: 'a', pts: [[0, 1], [0, 4]] }, { jour: 'b', pts: [[0, 4], [1, 4]] }, { jour: 'c', pts: [[1, 4], [2, 4]] }];
  const R = VF.voyTraitsVent(T, { a: { meteo: { vent: 18, ventDe: 'NO' } }, b: {}, c: { meteo: { vent: 8 } } });
  assert.deepEqual(plain(R.map(t => [t.niv, t.cap])), [[3, null], [3, 315], [0, null], [1, null]]);
  assert.ok(R.every(t => t.vent) && !('niv' in T[0]), 'les trajets d\'origine ne changent pas');
});

test('U2240 (#224) le genre d\'avant l\'escale : retenu, gardé d\'escale en escale, vidé au retour ; filtré', () => {
  assert.equal(C.genreGarde('port', 'resto', { stop: '' }), 'resto');
  assert.equal(C.genreGarde('nuit', 'autre', { stop: '' }), 'autre');
  assert.equal(C.genreGarde('nuit', 'mouillage', { stop: 'port', catAvant: 'resto' }), undefined);
  assert.equal(C.genreGarde('', 'resto', { stop: 'nuit', catAvant: 'resto' }), '');
  assert.equal(C.genreGarde('', 'resto', { stop: '' }), undefined);
  assert.equal(C.genreGarde('port', 'resto', null), 'resto');
  assert.equal(C.genreGarde('nuit', 'autre', null), undefined);
  assert.equal(C.genreGarde('', 'bar', null), undefined);
  const net = (stop, catAvant) => C.cleanIdeas([{ id: 'a', t: 'x', stop, catAvant }])[0].catAvant;
  assert.deepEqual([net('port', 'resto'), net('', 'resto'), net('port', 'xx'), net('port', { a: 1 }), net('port', '')], ['resto', undefined, undefined, undefined, undefined]);
  /* la liste des genres est celle des boutons */
  const icat = /const ICAT=\{(.*)\};/.exec(fs.readFileSync(path.join(__dirname, '..', 'ext', 'phases.js'), 'utf8'))[1];
  const cles = [...icat.matchAll(/([a-z]+):\[/g)].map(m => m[1]);
  assert.ok(cles.every(k => C.cleanIdeas([{ id: 'a', t: 'x', stop: 'nuit', catAvant: k }])[0].catAvant === k) && cles.length === 7, cles.join());
});

test('U4830 (#483) qui a accès : prénoms et statuts, jamais d\'adresse ; sans statut, équipier', () => {
  const L = [{ v: 'a', a: 'z@e.fr', n: 'Zoé', s: 'invite' }, { v: 'a', a: 'b@e.fr' }, { v: 'b', a: 'c@e.fr', n: 'Autre' }, { v: 'a', a: 'd@e.fr', n: 'Ali x@y.fr', s: 'skipper' }, null];
  assert.deepEqual(plain(VF.voyQui(L, 'a')), [{ n: '', s: 'equipier' }, { n: 'Ali', s: 'equipier' }, { n: 'Zoé', s: 'invite' }]);
  assert.equal(VF.voyQuiNet(undefined, true), null); assert.deepEqual(plain(VF.voyQuiNet({ l: 'x' })), []);
});
test('U5120 (#512) album : seul un lien Google Photos ; chiffré, illisible sans la clé du voyage', async () => {
  for (const u of ['https://photos.app.goo.gl/Ab12', 'https://photos.google.com/share/AF1?key=x']) assert.ok(VF.albumOk(u), u);
  for (const u of ['http://photos.app.goo.gl/a', 'https://photos.app.goo.gl.evil.fr/a', 'javascript:alert(1)', 'https://photos.google.com/a"x', '']) assert.ok(!VF.albumOk(u), u);
  const u = 'https://photos.app.goo.gl/Ab12', a = await VF.albumFerme(u), b = await VF.albumFerme(u);
  assert.ok(!JSON.stringify(a.lien).includes('goo.gl') && a.cle.k !== b.cle.k && a.lien.c !== b.lien.c);
  assert.equal(await VF.albumOuvre(a.lien, a.cle), u); assert.equal(await VF.albumOuvre(a.lien, b.cle), null); assert.equal(await VF.albumOuvre(a.lien, undefined), null);
});
test('U5121 (#512) sauvegarde des voyages passés : la clé des albums (dossier cle) n’est jamais copiée, le lien chiffré oui', () => {
  const { voyACopier } = require('../backup/lib.js'), v = { equipage: { album: { c: 'x' } }, cle: { album: { k: 'SECRET' } }, demandes: { d: { a: 'camille@example.com' } }, fiche: {} };
  assert.deepEqual(Object.keys(voyACopier(v)), ['equipage', 'fiche']);
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'backup', 'voyages.mjs'), 'utf8').includes('Object.entries(voyACopier(voyage))'), 'la copie ne passe plus par le filtre');
});

test('U5110 (#511) points douteux signalés ; un geste sur les points cochés ne touche pas les autres', () => {
  const E = [{ id: 'a', lieu: 'l1', preuve: 'photo', type: 'bain', trajet: { moyen: 'voilier', points: [[1, 2]], mn: 4 } },
    { id: 'b', lieu: 'l2', preuve: 'aucune', type: 'inconnu' }, { id: 'c', preuve: 'saisi' }, { id: 'd', lieu: 'l4', preuve: 'position', type: 'port' }];
  const S = [{ ou: 'lieux/l4', quoi: 'Port supposé' }], L = { a: 1, o: 2 };
  assert.equal(VF.voyDouteux(E[0], L, S, '2031-05-10'), '');
  assert.equal(VF.voyDouteux(E[1], L, S, '2031-05-10'), 'étape inconnue');
  assert.equal(VF.voyDouteux(E[2], undefined, S, '2031-05-10'), 'pas de position');
  assert.equal(VF.voyDouteux(E[3], L, S, '2031-05-10'), 'Port supposé');
  assert.equal(VF.voyDouteux(E[3], L, S, '2031-05-10', { d: 1 }), '', 'dit vérifié');
  const t = plain(VF.voyLot(E, { b: 1, d: 1 }, 'type', 'nuit', true));
  assert.deepEqual([t[0].type, t[1].type, t[1].preuve, t[3].type], ['bain', 'nuit', 'saisi', 'nuit']);
  const m = plain(VF.voyLot(E, { a: 1, b: 1 }, 'moyen', 'moteur', false));
  assert.deepEqual(m[0], plain(E[0]), 'le premier point sans veille n’a pas de trajet'); assert.deepEqual(m[1].trajet, { moyen: 'moteur' });
  assert.equal(plain(VF.voyLot(E, { a: 1 }, 'moyen', 'moteur', true))[0].trajet.points, undefined, 'un autre transport : l’ancien tracé part');
  const s = plain(VF.voyLot(E, { b: 1 }, 'sur', '', true)); assert.deepEqual([s[1].preuve, s[1].type, s[0].preuve], ['saisi', 'passage', 'photo']);
});

test('U5111 (#511) seules les alertes des points vraiment changés sont levées', () => {
  const E = [{ id: 'a', lieu: 'l1', type: 'depart' }, { id: 'b', lieu: 'l2', type: 'nuit', preuve: 'photo', trajet: { moyen: 'voilier', mn: 4 } }], p = 'jours/2031-05-10/etapes/';
  const lev = (apres, sur, cites) => plain(VF.voyAlertesLevees('2031-05-10', E, apres, sur || {}, cites || { l1: 1, l2: 1 }));
  assert.deepEqual(lev(E), []);
  assert.deepEqual(lev([{ id: 'b', lieu: 'l2', type: 'nuit', preuve: 'photo', trajet: { moyen: 'voilier' } }], null, { l2: 1 }), [p + 'a', 'lieux/l1'], 'le voisin qui perd son trajet garde son alerte');
  assert.deepEqual(lev([E[1]], null, { l1: 1, l2: 1 }), [p + 'a'], 'lieu encore cité ailleurs');
  assert.deepEqual(lev([E[0], Object.assign({}, E[1], { type: 'bain' })]), [p + 'b'], 'changer le type ne vérifie pas le lieu');
  assert.deepEqual(lev([E[0], Object.assign({}, E[1], { trajet: { moyen: 'voilier', mn: 7 } })]), [p + 'b/trajet']);
  assert.deepEqual(lev(E, { b: 1 }), [p + 'b', 'lieux/l2']);
  assert.equal(plain(VF.voyLot(E, { b: 1 }, 'type', 'nuit', true))[1].preuve, 'photo', 'même type : rien ne change');
});

test('U3840 (#384) un resto ne montre rien d\'une rando, sans rien effacer', () => {
  const o = { type: 'resto', name: 'Taverne', dur: '45 min', dist: '1,5 km', dplus: '+120 m', lvl: 'Facile', need: 'eau', path: [[1, 2], [3, 4]], from: 'au port', near: 'kioni' };
  assert.deepEqual(plain(C.sansRando(o)), { type: 'resto', name: 'Taverne', from: 'au port', near: 'kioni' });
  assert.equal(o.lvl, 'Facile', 'la fiche enregistrée garde ses valeurs');
  const r = Object.assign({}, o, { type: 'rando' });
  assert.equal(C.sansRando(r), r); assert.equal(C.sansRando(undefined), undefined);
});

/* U5221 (#522) : la carte dessinée couvre le monde. Avec l'ancienne découpe (52° nord, 29° est), les terres finissaient en ligne droite au milieu de la carte */
test('U5221 côtes : de la terre loin de l\'Europe, aucune découpe en ligne droite', () => {
  const T = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'geo', 'europe.json')));
  const dans = (a, o) => T.some(r => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][0] > a) !== (r[j][0] > a) && o < (r[j][1] - r[i][1]) * (a - r[i][0]) / (r[j][0] - r[i][0]) + r[i][1]) d = !d; return d; });
  for (const [a, o, ou] of [[55.7, 37.6, 'Russie'], [23, 10, 'Sahara'], [32, 40, 'Proche-Orient'], [65, 17, 'Suède'], [18.9, -72, 'Antilles'], [-18, 46, 'Madagascar']]) assert.ok(dans(a, o), 'pas de terre : ' + ou);
  assert.ok(!dans(38, 18) && !dans(45, -20), 'de la terre en pleine mer');
  /* un long trait plein nord-sud ou est-ouest est un bord de découpe, pas une côte (le 180e méridien mis à part) */
  for (const r of T) for (let i = 1; i < r.length; i++) { const [a1, o1] = r[i - 1], [a2, o2] = r[i];
    assert.ok(Math.abs(o1) > 179.9 || !((a1 === a2 && Math.abs(o2 - o1) > 3) || (o1 === o2 && Math.abs(a2 - a1) > 3)), 'bord droit vers ' + a1 + ', ' + o1); }
});

test('U526 résas : les lignes datées d\'abord par heure, les sans date ensuite dans l\'ordre d\'ajout', () => {
  const l = [{ id: 'base', at: 1 }, { id: 'taxi', when: '2027-08-21T14:00', at: 2 }, { id: 'note', when: '', at: 4 }, { id: 'vol', when: '2027-08-21T06:30', at: 3 }, { id: 'loc', when: 'demain', at: 3 }];
  const avant = l.map(d => d.id);
  assert.deepEqual(plain(C.triResas(l)).map(d => d.id), ['vol', 'taxi', 'base', 'loc', 'note']);
  assert.deepEqual(l.map(d => d.id), avant, 'la liste reçue n\'est pas modifiée');
});
test('U484 résas : seuls mes champs changés partent ; un champ changé des deux côtés est signalé (#484)', () => {
  const base = { cat: 'taxi', who: '', t: 'Taxi', when: '2027-08-21T09:00', ref: 'A1', tel: '', url: '', note: 'Porte 3' };
  const f = (cur, mien, vu = base) => plain(C.docFusion(base, cur, vu, mien));
  /* l'autre a changé le numéro, moi la note : ma note part, son numéro reste */
  assert.deepEqual(f({ ...base, ref: 'B2' }, { ...base, note: 'Porte 4' }), { patch: { note: 'Porte 4' }, conflits: [] });
  /* le même champ des deux côtés : signalé ; la même valeur des deux côtés : rien à dire ni à envoyer */
  assert.deepEqual(f({ ...base, note: 'Hall B' }, { ...base, note: 'Porte 4' }), { patch: { note: 'Porte 4' }, conflits: ['note'] });
  assert.deepEqual(f({ ...base, note: 'Porte 4' }, { ...base, note: 'Porte 4' }), { patch: {}, conflits: [] });
  /* un champ vidé est un changement ; rien de touché : rien ne part */
  assert.deepEqual(f(base, { ...base, ref: '' }), { patch: { ref: '' }, conflits: [] });
  assert.deepEqual(f({ ...base, t: 'Navette' }, base), { patch: {}, conflits: [] });
  /* type vide et fins de ligne ne sont pas des changements ; une adresse complétée à l'envoi, si : elle est réparée */
  const vieux = { ...base, cat: '', url: 'exemple.org', note: 'a\r\nb ' };
  assert.deepEqual(plain(C.docFusion(vieux, vieux, vieux, { ...vieux, cat: 'autre', url: 'https://exemple.org', note: 'a\nb' })), { patch: { url: 'https://exemple.org' }, conflits: [] });
});

/* U534 (#534) : d'une connexion Google ratée, le journal ne garde que le code */
test('U5351 entrée avec Google (#535) : on ne ferme que sur une réponse de la base ; retiré, connexion, inscription', () => {
  const f = o => C.porteSuite({ porte: 'on', google: true, membre: true, banni: false, proprio: false, ...o });
  for (const porte of ['off', 'absente', 'inconnue']) assert.equal(f({ porte, google: false, membre: false }), 'rien', porte);
  assert.equal(f({ proprio: true, google: false, membre: false }), 'rien', 'le skipper n\'est jamais enfermé dehors');
  assert.equal(f({ banni: true }), 'refus'); assert.equal(f({ google: false }), 'connexion'); assert.equal(f({ porte: 'prepare', google: false }), 'rien');
  assert.equal(f({ membre: false }), 'inscrire'); assert.equal(f({ porte: 'prepare', membre: false }), 'inscrire');
  assert.equal(f({ membre: null }), 'rien', 'sans réponse, on ne réinscrit pas'); assert.equal(f({}), 'rien');
});
test('U5352 messageries qui gênent la connexion Google ; le lien porte son code (#535)', () => {
  for (const ua of ['Mozilla/5.0 [FBAN/FBIOS]', 'x FBAV/400', 'x Instagram 300', 'x Line/12.1']) assert.ok(C.dansMessagerie(ua), ua);
  for (const ua of ['Mozilla/5.0 (iPhone) Version/18 Safari/604.1', 'Chrome/130 Mobile', 'WhatsApp/2', undefined]) assert.ok(!C.dansMessagerie(ua), String(ua));
  assert.deepEqual(plain(C.parseInvite('https://x/#k=abc&s=code12&i=neuf23')), { k: 'abc', s: 'code12', i: 'neuf23' });
  assert.deepEqual(plain(C.parseInvite('https://x/#k=abc&i=neuf23.')), { k: 'abc', s: '', i: 'neuf23' });
});
test('U580 « Qui a accès » : porte allumée, le lien et Google ; état inconnu, le lien n\'est pas dit suffisant (#580)', () => {
  assert.match(C.quiAccesDit('on'), /lien d'équipage et se connecte avec Google/);
  for (const e of ['off', 'absente', 'prepare']) assert.match(C.quiAccesDit(e), /car il ouvre aussi l'appli\./, e);
  for (const e of ['', 'inconnue', undefined]) { const t = C.quiAccesDit(e); assert.match(t, /personnes entrées/, String(e)); assert.doesNotMatch(t, /toute personne|ouvre aussi/, String(e)); }
});
test('U5353 le code du lien refait se prend appli ouverte ; les fiches de l\'entrée sont bornées (#535)', () => {
  const ici = { k: 'abc', s: '', v: null, i: 'ancien' };
  assert.equal(C.otherLink('#k=abc&i=neuf', ici), true); assert.equal(C.otherLink('#k=abc&i=ancien', ici), false); assert.equal(C.otherLink('#k=abc', ici), false);
  assert.deepEqual(plain(C.porteFiches([{ uid: 'u1', a: 'camille@example.com', n: 'x'.repeat(99), trop: 1 }, { a: 5 }, null, { n: 'sans adresse' }])), [{ id: 'u1', a: 'camille@example.com', n: 'x'.repeat(40) }]);
  assert.deepEqual(plain(C.porteFiches(undefined)), []);
});
test('U5354 première ouverture : glisser du doigt change de page dans les deux sens, pas sur un petit geste (#535, #546)', () => {
  const g = C.porteArrivee;
  assert.equal(g(0, -100, 900, 360, 4), 1); assert.equal(g(1, 100, 900, 360, 4), 0); assert.equal(g(2, -100, 900, 360, 4), 3);
  /* vif : court mais rapide */
  assert.equal(g(1, -40, 60, 360, 4), 2); assert.equal(g(1, -40, 400, 360, 4), 1); assert.equal(g(1, -20, 10, 360, 4), 1);
  /* les deux bouts ; trois pages quand la porte est éteinte */
  assert.equal(g(0, 200, 100, 360, 4), 0); assert.equal(g(3, -200, 100, 360, 4), 3); assert.equal(g(2, -200, 100, 360, 3), 2);
});
test('U5481 page d\'ouverture : grisée tant que ça charge ; hors ligne ou réseau qui traîne, on entre quand même (#548)', () => {
  const f = o => C.ouvertureEtat({ ms: 0, su: false, reseau: true, deja: true, ...o });
  assert.equal(f({}), 'charge'); assert.equal(f({ ms: 4999 }), 'charge'); assert.equal(f({ su: true }), 'entrer'); assert.equal(f({ ms: 60000, su: true }), 'entrer');
  assert.equal(f({ ms: 5000 }), 'hors'); assert.equal(f({ reseau: false }), 'hors'); assert.equal(f({ reseau: false, su: true }), 'hors');
  assert.equal(f({ reseau: false, deja: false }), 'premiere'); assert.equal(f({ ms: 5000, deja: false }), 'premiere');
});
test('U5482 page d\'ouverture écrite en tête de la page, avant l\'appli ; absente de la démo (#548)', () => {
  const lis = f => fs.readFileSync(path.join(__dirname, '../..', f), 'utf8'), page = lis('index.html'), i = page.indexOf('<div id="ouv">');
  assert.ok(i > 0 && i < page.indexOf('<div id="app">') && i < page.indexOf('<div id="splash"') && i < page.indexOf('/*@appli*/'), 'pas en tête');
  assert.ok(/^<div id="ouv"><div class="pomer"/.test(page.slice(i)) && page.slice(i, page.indexOf('<script>', i)).includes('Chargement…</button>'));
  assert.ok(!lis('demo/index.html').includes('<div id="ouv">'), 'dans la démo');
  assert.ok(!/font-display:swap/.test(lis('_source/v3/porte-police.css')), 'la lettre changerait de forme sous les yeux');
});
test('U5461 intro sans lien : seulement sans aucun voyage sur le téléphone, et une fois (#546)', () => {
  const f = o => C.introSansLien(Object.assign({ tk: null }, o));
  assert.ok(f({})); assert.ok(f({ tk: 'essai-abc', recette: true }));
  for (const o of [{ tk: 'abc123' }, { vis: true }, { me: 'lea' }, { vu: '1' }, { passes: true }, { voy: true }, { tk: 'essai-abc', recette: true, sk: true },
    { tk: 'essai-abc', recette: true, recu: true }, { tk: 'essai-abc' }]) assert.ok(!f(o), JSON.stringify(o));
});
test('U538 rubriques de l’accueil selon la phase et la personne (#538, #545)', () => {
  const r = o => plain(C.rubriques(o)), k = o => r(o).map(x => x.k);
  assert.deepEqual(k({ phase: 'prep', joursAvant: 90 }), ['vols', 'bateau', 'crew', 'idee', 'sac', 'abord', 'secu']);
  assert.deepEqual(k({ phase: 'soon', joursAvant: 7 }), ['abord', 'vols', 'bateau', 'crew', 'idee', 'sac', 'secu']);
  assert.deepEqual(k({ phase: 'trip' }), ['abord', 'secu', 'crew', 'bateau', 'vols', 'idee', 'sac']);
  assert.deepEqual(k({ phase: 'after' }), ['abord', 'crew', 'vols', 'bateau', 'idee', 'secu', 'sac']);
  assert.deepEqual(k({ phase: 'prep', joursAvant: 90, vis: true }), ['vols', 'bateau', 'sac', 'abord', 'secu']);
  assert.equal(k({ phase: 'prep', qui: true })[0], 'qui');
  assert.equal(r({ phase: 'prep', nouv: 2 }).pop().t, '2 nouveautés');
  assert.ok(!k({ phase: 'trip', nouv: 2 }).includes('vu'), 'à bord, les nouveautés sont une pastille à part');
});
test('U545 arborescence : deux niveaux, visiteur et pas encore entré (#545)', () => {
  const a = o => plain(C.arbre(o)), pages = o => a(o).flatMap(e => e.pages.map(p => p.id));
  const tout = ['voyage', 'resas', 'budget', 'bateau', 'crew', 'idees', 'sac', 'apporte', 'meteo', 'rythme', 'eau', 'carnet', 'urg', 'reflex', 'regles', 'vhf', 'nbateau', 'jeux', 'manoeuvre', 'noeuds', 'classement', 'badges'];
  for (const [phase, joursAvant] of [['prep', 90], ['soon', 3], ['trip'], ['after']]) assert.deepEqual(pages({ phase, joursAvant }).sort(), tout.slice().sort(), phase + ' : tout s’atteint');
  assert.deepEqual(pages({ phase: 'trip', vis: true }).sort(), ['voyage', 'bateau', 'sac', 'meteo', 'rythme', 'eau', 'urg', 'reflex', 'regles', 'vhf'].sort(), 'visiteur : rien de fermé');
  assert.deepEqual(pages({ phase: 'prep', ferme: true }), ['urg', 'reflex', 'regles', 'vhf'], 'pas entré : la sécurité seule');
  assert.equal(a({ phase: 'prep', vis: true })[0].t, 'Trajet');
  /* les jeux (#586) : quatre pages, pour personne d'autre que l'équipage entré ; hors de « Me préparer » */
  assert.deepEqual(a({ phase: 'prep' }).find(e => e.k === 'quiz').pages.map(p => p.t), ['Le grand quiz', 'Manœuvres', 'Nœuds', 'Classement', 'Mes badges']);
  assert.ok(!a({ phase: 'prep', vis: true }).some(e => e.k === 'quiz') && !a({ phase: 'prep', ferme: true }).some(e => e.k === 'quiz'));
  assert.deepEqual(["prep", "soon", "trip", "after"].map(x => C.libPrep(x)), ['Me préparer', 'Me préparer', 'Tout le voyage', 'Tout le voyage']);
});
test('U5542 reprise fermée : la session des voyages est rendue et les copies de l\'ancien compte ne se lisent plus (#554)', async () => {
  const src = fs.readFileSync(path.join(__dirname, '../v3/fb/entree.js'), 'utf8'), a = src.indexOf('function repriseSession'), code = src.slice(a, src.indexOf('export async function makeFire', a)).replace('export function', 'function');
  const L = new Map([['appli-voyages:auto', 'ancien'], ['ion27:vyc', 'ancien']]), sorties = [];
  const auth2 = { currentUser: { uid: 'ancien' }, authStateReady: async () => {} }, auth1 = { currentUser: { uid: 'x', providerData: [] }, authStateReady: async () => {} };
  const M = { getApps: () => [{ name: '[DEFAULT]' }], initializeApp: () => ({ name: 'appli-voyages' }), initializeFirestore: () => ({}), getFirestore: () => ({}), getAuth: x => x.name === '[DEFAULT]' ? auth1 : auth2,
    signOut: async x => { sorties.push(x === auth2); }, updateCurrentUser: async () => {}, accesVoyages: () => ({}), withTimeout: p => p, localStorage: { getItem: k => L.has(k) ? L.get(k) : null, setItem: (k, v) => L.set(k, v), removeItem: k => L.delete(k) } };
  await new Function(...Object.keys(M), code + 'return ouvreVoyages')(...Object.values(M))({}, null);
  assert.deepEqual(sorties, [true]); assert.equal(L.get('ion27:vyc'), '1'); assert.ok(!L.has('appli-voyages:auto'));
});
test('U5541 une seule connexion Google : reprise, fermeture quand le compte change, jamais contre un choix (#554)', () => {
  const src = fs.readFileSync(path.join(__dirname, '../v3/fb/entree.js'), 'utf8'), a = src.indexOf('function repriseSession'), b = src.indexOf('const note=', a);
  const f = new Function(src.slice(a, b).replace('export ', '') + 'return repriseSession')(), moi = { uid: 'a', google: true };
  const r = o => Object.assign({ fermer: false, copier: false }, f({ voy: '', auto: '', sorti: false, appli: moi, ...o }));
  assert.deepEqual(r({}), { fermer: false, copier: true });
  assert.deepEqual(r({ sorti: true }), { fermer: false, copier: false });
  assert.deepEqual(r({ appli: { uid: 'a', google: false } }), { fermer: false, copier: false });
  assert.deepEqual(r({ appli: null, voy: 'a', auto: 'a' }), { fermer: false, copier: false });
  assert.deepEqual(r({ voy: 'a', auto: 'a' }), { fermer: false, copier: false });
  assert.deepEqual(r({ voy: 'a', auto: 'a', appli: { uid: 'b', google: true } }), { fermer: true, copier: true });
  assert.deepEqual(r({ voy: 'a', auto: 'a', appli: { uid: 'c', google: false } }), { fermer: true, copier: false });
  /* un compte choisi à la main dans les voyages passés reste */
  assert.deepEqual(r({ voy: 'z' }), { fermer: false, copier: false });
});
test('U534 connexion Google ratée : le code seul', () => {
  assert.equal(C.googleRate('auth/popup-closed-by-user'), 'connexion Google ratée popup-closed-by-user');
  assert.equal(C.googleRate('timeout'), 'connexion Google ratée timeout');
  for (const v of ['camille@exemple.fr', 'Firebase: Error (camille@exemple.fr)', undefined, null, {}]) assert.equal(C.googleRate(v), 'connexion Google ratée inconnue');
});

/* le nom de l'appli est écrit dans des fichiers fixes (manifeste, page) : ils doivent rester d'accord (#537) */
test('U537 l’appli s’appelle Kairos partout où le téléphone la nomme (#537)', () => {
  const racine = path.join(__dirname, '..', '..'), lis = f => fs.readFileSync(path.join(racine, f), 'utf8');
  const m = JSON.parse(lis('manifest.webmanifest')), page = lis('_source/app.html');
  assert.equal(m.name, 'Kairos'); assert.equal(m.short_name, 'Kairos');
  assert.ok(page.includes('<title>Kairos</title>') && page.includes('name="apple-mobile-web-app-title" content="Kairos"'));
  assert.ok(lis('_source/ext/phases.js').includes('« Installer Kairos »'));
  assert.ok(lis('_source/scripts/build_repo.py').includes("name='Recette · Kairos'"));
  /* la page d'ouverture ne montre que les deux citations choisies (31/12) ; « le moment opportun » a disparu de la page
     et de l'aperçu du lien ; la police est dans la page, pour le hors ligne */
  const porte = lis('_source/v3/porte.js'), servie = lis('index.html');
  assert.ok(porte.includes('Dans le temps est le kairos ; et dans le kairos un temps bref.') && porte.includes('Les Grecs nommaient kairos l’art de saisir une occasion, au bon moment, et de prendre une décision limpide et assumée.'));
  assert.ok(!/moment opportun|temps qu(’|')il fait|dans kairos il y a peu/i.test(servie + page));
  assert.ok(fs.existsSync(path.join(racine, 'icons/partage.png')));
  assert.ok(/font-family:KairosDidot[^}]*data:font\/woff2/.test(lis('_source/v3/porte-police.css')));
});

test('U3521 déjà dans tes équipages : une personne par adresse, sans celles qui ont déjà accès', () => {
  const acces = [{ v: 'a', a: 'paul@example.com', n: 'Paul' }, { v: 'b', a: 'zoe@example.com', n: '' }, { v: 'b', a: 'Zoe@example.com', n: 'Zoé' }, { v: 'b', a: 'paul@example.com', n: 'Paul' }, { v: 'c', a: 'ali@example.com', n: 'Ali' }];
  const membres = [{ a: 'ali@example.com', n: 'Alain' }, { a: 'skipper@example.com', n: 'Moi' }, { a: 'dem@example.com', n: 'Dem' }, { a: '', n: 'Vide' }];
  const L = C.voyConnus('a', acces, membres, { b: 'Caps', c: 'Îles' }, ['Skipper@example.com', 'dem@example.com']);
  assert.deepEqual(JSON.parse(JSON.stringify(L)), [{ a: 'ali@example.com', n: 'Ali', ou: ['Îles', 'Croisière à venir'] }, { a: 'zoe@example.com', n: 'Zoé', ou: ['Caps'] }]);
  assert.equal(C.voyConnus('a', undefined, undefined).length, 0);
});
test('U3522 mail d’invitation : adresses en copie cachée, rien ne s’échappe du lien', () => {
  const u = C.voyMailto(['a@example.com', 'b+x@example.com'], 'Rejoins & viens', 'ligne\nhttps://x/#k=1&i=2');
  assert.equal(u, 'mailto:?bcc=a@example.com,b%2Bx@example.com&subject=Rejoins%20%26%20viens&body=ligne%0Ahttps%3A%2F%2Fx%2F%23k%3D1%26i%3D2');
});

/* ---------- météo à emporter (#570) ---------- */
const mtRep = (kn, mer) => { const t = Array.from({ length: 48 }, (_, i) => (i < 24 ? '2026-12-29T' : '2026-12-30T') + String(i % 24).padStart(2, '0') + ':00');
  return [{ hourly: { time: t, wind_speed_10m: t.map((_, i) => i === 13 ? kn + 9 : kn), wind_gusts_10m: t.map(() => kn + 5), wind_direction_10m: t.map((_, i) => i === 13 ? 270 : 315), temperature_2m: t.map(() => 20), weather_code: t.map((_, i) => i === 14 ? 61 : 1) } },
    mer === null ? null : { hourly: { time: t, wave_height: t.map(() => mer) } }]; };
const MT_LIEU = { id: 'a', nom: 'Anse', la: 38.7, lo: 20.7, jour: '2026-12-29' };
test('U5701 lieux à télécharger : un par lieu, jamais les jours passés, les jours couverts d’abord, le reste nommé', () => {
  const l = (id, jour) => ({ id, nom: id, la: 1, lo: 2, jour });
  const r = C.mtChoisit([l('vieux', '2026-12-01'), l('loin', '2027-01-20'), l('pres', '2026-12-30'), l('pres', '2026-12-29'), l('sans', ''), { id: 'x', la: NaN, lo: 1 }], '2026-12-29', 2);
  assert.deepEqual(plain(r.pris.map(x => x.id + x.jour)), ['pres2026-12-29', 'loin2027-01-20']);
  assert.deepEqual(plain(r.laisses.map(x => x.id)), ['sans']);
});
test('U5702 tranches de 3 h : la pointe d’une heure reste, avec sa direction et le pire ciel', () => {
  const [a, m] = mtRep(10, 0.5), p = C.mtPrevision([MT_LIEU], a, m, 1000, 'Europe/Athens');
  assert.deepEqual(plain(p.l[0].j['2026-12-29'][4]), [19, 15, 270, 0.5, 20, 61]);
  assert.equal(p.l[0].j['2026-12-29'].length, 8);
});
test('U5703 tout ou rien ; mer absente jamais comptée pour zéro', () => {
  const [a] = mtRep(10, null);
  assert.equal(C.mtPrevision([MT_LIEU, { ...MT_LIEU, id: 'b' }], [a, { hourly: { time: [] } }], null, 1, 'UTC'), null);
  assert.equal(C.mtPrevision([MT_LIEU, { ...MT_LIEU, id: 'b' }], a, null, 1, 'UTC'), null);
  const p = C.mtPrevision([MT_LIEU], a, null, 1, 'UTC');
  assert.equal(p.l[0].j['2026-12-29'][0][3], null); assert.deepEqual(plain(C.mtSansMer(p)), ['Anse']); assert.equal(C.mtJusqua(p, 3), ''); assert.equal(C.mtJusqua(p, 0), '2026-12-30');
});
test('U5704 relecture : format inconnu refusé, valeurs hors bornes écartées', () => {
  assert.equal(C.mtValide({ f: 9, t: 1, fuseau: 'UTC', l: [] }), null); assert.equal(C.mtValide(null), null);
  const p = C.mtValide({ f: 1, t: 1, fuseau: 'UTC', l: [{ id: 'a', nom: 'x', j: { '2026-12-29': [[999, 'a', 10, null, 1, 2]], '<b>': [] } }] });
  assert.deepEqual(plain(Object.keys(p.l[0].j)), ['2026-12-29']); assert.deepEqual(plain(p.l[0].j['2026-12-29'][0]), [null, null, 10, null, 1, 2]);
});
test('U5705 une prévision gardée par demi-journée au fuseau du voyage, 5 au plus', () => {
  const p = iso => ({ f: 1, t: Date.parse(iso), fuseau: 'Europe/Athens', l: [] });
  let L = [];
  for (let i = 1; i <= 7; i++) L = C.mtGarde(L, p('2026-12-0' + i + 'T06:00Z'));
  assert.equal(L.length, 5); assert.equal(C.mtIci(L[0].t, 'Europe/Athens').date, '2026-12-07');
  L = C.mtGarde(L, p('2026-12-07T07:00Z')); assert.equal(L.length, 5); assert.equal(L[0].t, Date.parse('2026-12-07T07:00Z'));
  L = C.mtGarde(L, p('2026-12-07T15:00Z')); assert.equal(L[1].t, Date.parse('2026-12-07T07:00Z'));
});
test('U5706 après-midi, nuit et demain à l’heure du voyage ; le plus fort de la période', () => {
  const [a, m] = mtRep(10, 0.5), l = C.mtPrevision([MT_LIEU], a, m, 1, 'Europe/Athens').l[0];
  const M = C.mtMoments(Date.parse('2026-12-29T08:00Z'), 'Europe/Athens');
  assert.deepEqual(plain(M.map(x => x.nom)), ['Cet après-midi', 'Cette nuit (21 h – 9 h)', 'Demain']);
  assert.deepEqual(plain(C.mtPeriode(l, M[0].tranches)), { kn: 19, dir: 270, rafales: 15, vague: 0.5 });
  assert.equal(C.mtMoments(Date.parse('2026-12-29T17:00Z'), 'Europe/Athens')[0].nom, 'Cette nuit (21 h – 9 h)');
  assert.deepEqual(plain(C.mtMoments(Date.parse('2026-12-29T01:00Z'), 'Europe/Athens')[1].tranches), [['2026-12-29', 0], ['2026-12-29', 1], ['2026-12-29', 2]]);
  assert.equal(C.mtPeriode(l, [['2027-01-09', 0]]), null);
  assert.equal(C.mtDes('2027-01-07'), '2027-01-01'); assert.equal(C.mtMot(8), 'faible'); assert.equal(C.mtMot(24), 'fort');
});
test('U5707 grille de la carte : 80 points au plus, même pour un grand tour', () => {
  const g = C.mtGrille([{ la: 41.4, lo: 8.6 }, { la: 43.0, lo: 9.5 }]);
  assert.ok(g.pts.length <= 80 && g.pts.length > 20, String(g.pts.length)); assert.equal(C.mtGrille([]), null);
});
test('U5708 carte du vent : [vent, direction] par point et par tranche ; relecture bornée (#570)',()=>{
  const J=x=>JSON.parse(JSON.stringify(x));
  const un=v=>({hourly:{time:['2026-12-29T00:00','2026-12-29T01:00'],wind_speed_10m:[v,v+4],wind_direction_10m:[10,90]}});
  const c=C.mtCarte([{la:42,lo:9},{la:42,lo:9.2}],[un(5),un(12)],1000,'Europe/Paris');
  assert.deepEqual(J(c.j['2026-12-29'][0]),[[9,90],[16,90]]);assert.strictEqual(c.j['2026-12-29'][1][0],null);
  assert.strictEqual(C.mtCarte([{la:42,lo:9}],[un(5),un(12)],1000,'UTC'),null);
  assert.deepEqual(J(C.mtCarteValide(J(c)).j),J(c.j));
  assert.strictEqual(C.mtCarteValide({...c,pts:[['<img>',9]]}),null);
  assert.strictEqual(C.mtCarteValide({...c,j:{'2026-12-29':[[['<b>',1]]]}}).j['2026-12-29'][0][0],null)});
test('U5709 voyage rangé : étapes d\'aujourd\'hui et à venir seulement, à 2 décimales (#570)',()=>{
  const J=x=>JSON.parse(JSON.stringify(x)),P={'2026-12-28':{etapes:[{lieu:'a'}]},'2026-12-30':{etapes:[{lieu:'b'},{lieu:'x'}]},'2026-12-29':{etapes:[{lieu:'b'},{}]}};
  const L={a:{nom:'Hier',a:42,o:9},b:{nom:'Calvi',a:42.5678,o:8.7512},x:{nom:'Sans position'}};
  assert.deepEqual(J(C.mtEtapesAVenir(P,L,'2026-12-29')),[{id:'b',nom:'Calvi',la:42.57,lo:8.75,jour:'2026-12-29'}]);
  assert.equal(C.mtEtapesAVenir(P,L,'2026-12-29',true).map(x=>x.jour).join(),'2026-12-29,2026-12-30');
  assert.equal(C.mtEtapesAVenir(P,L,'2027-01-01').length,0)});
test('U5710 mer non reçue : la prévision qui l\'avait n\'est pas écrasée ; premier jour du voyage pas encore prévu (#570)',()=>{
  const avec={l:[{j:{'2026-12-29':[[5,8,0,0.4,20,1]]}}]},sans={l:[{j:{'2026-12-29':[[5,8,0,null,20,1]]}}]};
  assert.equal(C.mtMerPerdue(null,[avec],'2026-12-29'),true);assert.equal(C.mtMerPerdue(null,[sans],'2026-12-29'),false);
  assert.equal(C.mtMerPerdue(null,[avec],'2026-12-30'),false,'mer périmée : le vent se rafraîchit');
  assert.equal(C.mtMerPerdue(null,[],'2026-12-29'),false);assert.equal(C.mtMerPerdue({},[avec],'2026-12-29'),false);
  assert.equal(C.mtPasPrevu(avec,['2027-08-22','2026-12-28','2026-12-29','2027-08-21'],'2026-12-29'),'2027-08-21');
  assert.equal(C.mtPasPrevu(avec,['2026-12-29'],'2026-12-29'),'')});

test('U5820 menu d’un voyage passé (#582) : chacun ne voit que ses pages ; bateau au menu s’il existe', () => {
  const vu = (v, r = 0) => VF.arbreVoyage(v, r).map(e => e.k + ':' + e.pages.map(p => p.id).join('+'));
  const sk = { mien: true, etat: 'complet', bat: true }, inv = { mien: false, etat: 'complet', bat: false };
  assert.deepEqual([...vu(sk)], ['carte:carte', 'meteo:meteo', 'bateau:bateau', 'acces:qui+partage', 'photos:choix', 'gerer:gerer']);
  assert.deepEqual([...vu(sk, 2)].filter(x => x.startsWith('photos')), ['photos:choix+retraits']);
  assert.deepEqual([...vu(inv, 3)], ['carte:carte', 'meteo:meteo', 'acces:qui', 'gerer:gerer']);
  assert.deepEqual([...vu({ ...inv, bat: true })].includes('bateau:bateau'), true);
  assert.deepEqual([...vu({ ...sk, copie: true }, 2)], ['carte:carte', 'meteo:meteo', 'bateau:bateau', 'gerer:gerer']);
  assert.deepEqual([...vu({ ...sk, bat: false, etat: 'import' })], ['carte:carte', 'meteo:meteo', 'acces:partage', 'gerer:gerer']);
  assert.deepEqual([...vu({ ...sk, bat: false, etat: 'retrait' })], ['carte:carte', 'meteo:meteo', 'gerer:gerer']);
});
test('U6121 équipages à venir : un seul côté (recette ou vraie appli), sans les retirés ni l’historique (#612)', () => {
  const D = [{ k: 'b', a: 'att@x.com', n: 'Att' }, { k: 'rec_b', a: 'rec@x.com' }, { k: 'c', a: 'vieux@x.com' }];
  assert.equal(JSON.stringify(C.equipageCles('a', ['b', 'rec_a', '../x'], D)), '["a","b","c"]');
  assert.equal(JSON.stringify(C.equipageCles('rec_a', ['b', 'rec_c'], D)), '["rec_a","rec_c","rec_b"]');
  const L = [{ k: 'a', membres: [{ a: 'm@x.com', n: 'M' }, { a: 'r@x.com' }], bannis: ['r@x.com'] }, { k: 'b', membres: [] }, { k: 'c', membres: [{ a: 'h@x.com' }], rangee: true }];
  assert.equal(JSON.stringify(C.equipageGens(L, D).map(x => x.a)), '["m@x.com","att@x.com"]');
});
test('U3541 entrer sans lien : la recette ne lit que les clés « rec_ », la vraie appli jamais ; fiche mal formée écartée', () => {
  const L = [{ k: 'abc123', t: 'k', v: 'A', p: 'u' }, { k: 'rec_abc123', t: 'k', v: 'B' }, { k: '../x', t: 'k' }, { k: 'zz', t: 'autre' }, null];
  assert.equal(JSON.stringify(C.attendusMiens(L, false).map(x => [x.cle, x.v])), JSON.stringify([['abc123', 'A']]));
  assert.equal(JSON.stringify(C.attendusMiens(L, true).map(x => [x.cle, x.k])), JSON.stringify([['abc123', 'rec_abc123']]));
  assert.equal(C.attendusMiens(undefined, false).length, 0);
});
test('U3542 désignations du skipper : cette croisière seulement, sans les entrés ni les retirés', () => {
  const L = [{ k: 'a', a: 'z@x.com', n: 'Zoé' }, { k: 'a', a: 'dedans@x.com' }, { k: 'a', a: 'retire@x.com' }, { k: 'b', a: 'autre@x.com' }, { k: 'a', a: 'al@x.com', n: 'Al' }];
  assert.equal(JSON.stringify(C.attendusRestants(L, 'a', [{ a: 'dedans@x.com' }], [{ a: 'retire@x.com' }]).map(x => x.a)), JSON.stringify(['al@x.com', 'z@x.com']));
});

/* ---------- manœuvres de port (3.10, #585) ---------- */
const mvJoue = (niv, B, cmd, secondes, etat) => { const P = C.mvPartie(niv, () => .1); let s = Object.assign(C.mvDepart(P), etat);
  for (let i = 0; i < secondes * 50 && !s.fin; i++) s = C.mvTour(s, cmd, P, .02, {}, B); return { s, P }; };
test('U4831 manœuvres : 37 niveaux, les bateaux dans l’ordre voulu, chaque départ libre et non gagné avec chaque bateau', () => {
  assert.equal(C.MV_NIVEAUX.length, 37); assert.equal(new Set(C.MV_NIVEAUX.map(n => n.id)).size, 37);
  assert.deepEqual(plain(C.MV_BATEAUX.map(b => b.id)), ['cata', 'etrave', 'mono']);
  for (const niv of C.MV_NIVEAUX) for (const B of C.MV_BATEAUX) for (const h of [0, .3, .6, .99]) {
    const P = C.mvPartie(niv, () => h), s = C.mvTour(C.mvDepart(P, B), {}, P, .02, {}, B);
    assert.equal(s.fin, '', niv.id + ' ' + B.id + ' : la partie ne finit pas au premier instant');
    assert.equal(s.chocs, 0, niv.id + ' ' + B.id + ' : aucun choc au départ');
  }
});
test('U4832 manœuvres : poussée au cran, ralenti, pleine ; deux moteurs opposés font tourner le catamaran ; sans vitesse le monocoque ne tourne pas à la barre', () => {
  assert.deepEqual([C.mvPousse(0), C.mvPousse(.1), C.mvPousse(.18), C.mvPousse(1), C.mvPousse(-1)], [0, 0, .25, 1, -1]);
  const [cata, , mono] = C.MV_BATEAUX, calme = mvNiv('manettes');
  assert.ok(mvJoue(calme, cata, { l: 1, r: -1 }, 2).s.r > .05);
  assert.equal(mvJoue(calme, mono, { barre: 1 }, 2).s.r, 0);
});
test('U6630 monocoque (#663) : demi-tour large (13,5 m environ) quelle que soit la vitesse, coup de gaz barre toute avant l’erre, rien sans moteur', () => {
  const mono = C.MV_BATEAUX[2];
  for (const l of [.18, 1]) {
    let s = { x: 100, y: 100, h: 0, u: 0, v: 0, r: 0, liens: [] }, x = null;
    for (let i = 0; i < 2000 && x === null; i++) { s = C.mvPas(s, { l, barre: 1 }, {}, .02, C.MV_REG, mono); if (s.h >= 180) x = Math.hypot(s.x - 100, s.y - 100); }
    assert.ok(x > 11 && x < 17, 'diamètre ' + x);
  }
  for (const [l, barre] of [[-.18, 1], [-.18, -1], [-1, 1], [-1, -1]]) {
    let s = { x: 100, y: 100, h: 0, u: 0, v: 0, r: 0, liens: [] }, tourne = 0, h = 0;
    for (let i = 0; i < 3000 && Math.abs(tourne) < 180; i++) { s = C.mvPas(s, { l, barre }, {}, .02, C.MV_REG, mono); tourne += ((s.h - h + 540) % 360) - 180; h = s.h; }
    const x = Math.hypot(s.x - 100, s.y - 100); assert.ok(Math.abs(tourne) >= 180 && x > 10 && x < 17, 'arrière ' + l + ' ' + barre + ' : ' + x);
  }
  const arret = { x: 100, y: 100, h: 0, u: 0, v: 0, r: 0, liens: [] };
  assert.ok(C.mvPas(arret, { l: 1, barre: 1 }, {}, .02, C.MV_REG, mono).r > 0, 'le jet sur le safran');
  assert.equal(C.mvPas(arret, { barre: 1 }, {}, .02, C.MV_REG, mono).r, 0);
});
test('U6740 ancre et chaîne (#674) : molle, la chaîne freine et ramène l’avant, la pendille à peine, l’amarre pas du tout ; tirée trop fort, l’ancre prévient puis glisse', () => {
  const [cata] = C.MV_BATEAUX, avec = nom => { let s = { x: 100, y: 100, h: 0, u: 1, v: 0, r: 0, liens: nom ? [{ nom, av: cata.long / 2, lat: 0, x: 110, y: 100 - cata.long / 2, long: 14 }] : [] };
    for (let i = 0; i < 100; i++) s = C.mvPas(s, {}, {}, .02, C.MV_REG, cata); return s; };
  const libre = avec(), chaine = avec('chaine'), pendille = avec('pt'), amarre = avec('at');
  assert.ok(chaine.u < pendille.u && pendille.u < libre.u, 'frein'); assert.ok(chaine.h > pendille.h && pendille.h > libre.h, 'le nez vers l’ancre'); assert.deepEqual([amarre.u, amarre.h], [libre.u, libre.h]);
  let { P, s } = mvPose('mouil-sable', cata, { x: 20, y: 32, u: 0, v: 0 }); s = C.mvMouille(s, 'mouiller', P, cata); for (let i = 0; i < 5; i++) s = C.mvMouille(s, 'filer', P, cata);
  const recule = (l, sec) => { for (let i = 0; i < sec / .05 && !s.fin; i++) s = C.mvTour(s, { l, r: l }, P, .05, C.MV_REG, cata, {}); };
  recule(-.3, 40); assert.equal(s.croc, 1); recule(0, 5); recule(-.4, 8); assert.equal(s.croc, 1, 'doux : elle tient'); assert.ok(!s.glisse);
  const ancre = s.ancre.slice(); recule(-1, 1); assert.equal(s.croc, 1); assert.match(s.alerte.texte, /va lâcher/); recule(-1, 4);
  assert.equal(s.croc, 0); assert.match(s.alerte.texte, /glisse/); assert.deepEqual(plain(s.glisse), plain(ancre)); assert.ok(Math.hypot(s.ancre[0] - ancre[0], s.ancre[1] - ancre[1]) > .5);
  /* de côté à mi-gaz, et en avant avec l'ancre derrière : elle glisse franchement, sans raccrocher tant qu'on tire */
  const loin = (depart, l) => { let s2 = { ...C.mvDepart(P, cata), ancre: [20, 20], out: 25, croc: 1, ...depart }; s2.pose = s2.pose || [0, -1];
    for (let i = 0; i < 400 && !s2.fin; i++) s2 = C.mvTour(s2, { l, r: l }, P, .05, C.MV_REG, cata, {}); return s2; };
  for (const [nom, depart, l] of [['côté', { x: 20, y: 44 + cata.long / 2, h: 0, pose: [1, 0] }, -.6], ['avant', { x: 20, y: 40, h: 180, pose: [0, -1] }, .9]]) {
    const s2 = loin(depart, l); assert.ok(s2.glisse && s2.croc === 0, nom); assert.ok(Math.hypot(s2.ancre[0] - 20, s2.ancre[1] - 20) > 2, nom + ' : ' + s2.ancre); }
  /* arrêté, la chaîne molle ne fait pas avancer le bateau */
  let r = { x: 100, y: 100, h: 0, u: 0, v: 0, r: 0, liens: [{ nom: 'chaine', av: cata.long / 2, lat: 0, x: 100, y: 70, long: 30 }] };
  for (let i = 0; i < 500; i++) r = C.mvPas(r, {}, {}, .02, C.MV_REG, cata); assert.ok(Math.hypot(r.x - 100, r.y - 100) < .05, 'dérive ' + r.y);
});
test('U4833 manœuvres : un contact doux ne coûte rien, même s’il dure ; trop vite, une seule faute par contact, bateau repoussé et arrêté, la partie continue (barème du 31/12)', () => {
  const niv = C.MV_NIVEAUX.find(n => n.id === 'voisins'), [cata] = C.MV_BATEAUX, P = C.mvPartie(niv);
  const v = P.voisins[2], contre = { x: v.x - v.large / 2 - cata.large / 2 + .05, y: v.y, h: 0, u: 0, v: .05 };
  let s = Object.assign(C.mvDepart(P), contre);
  for (let i = 0; i < 100; i++) s = C.mvTour(s, {}, P, .02, {}, cata, {});
  assert.equal(s.fin, ''); assert.equal(s.chocs, 0);
  s = C.mvTour(Object.assign(C.mvDepart(P), contre, { v: 1.5 }), {}, P, .02, {}, cata, {});
  assert.equal(s.fin, ''); assert.equal(s.chocs, 1); assert.match(s.raison, /bateau/); assert.equal(Math.hypot(s.u, s.v), 0); assert.ok(s.x < contre.x - .2, 'non repoussé');
  /* collé dessus pendant 1 s : toujours une seule faute */
  for (let i = 0; i < 50; i++) s = C.mvTour({ ...s, ...contre, v: 1.5 }, {}, P, .02, {}, cata, {});
  assert.equal(s.chocs, 1);
  /* la 4e faute perd le niveau */
  for (let n = 2; n <= 4; n++) { assert.equal(s.fin, ''); s = C.mvTour({ ...s, ...contre, v: 1.5, immune: 0 }, {}, P, .02, {}, cata, {}); assert.equal(s.chocs, n); }
  assert.equal(s.fin, 'faute');
});
test('U4834 manœuvres : barème (10, −2 par faute, plancher 5 ; bonus 2 sans faute), 518 au plus, réglages de base seuls', () => {
  assert.deepEqual([0, 1, 2, 3, 9].map(c => C.mvPts('cata', c)), [10, 8, 6, 5, 5]);
  assert.deepEqual([C.mvPts('mono', 0), C.mvPts('mono', 1), C.mvPts('etrave', 0)], [2, 0, 2]);
  assert.equal(C.mvMax(), 518); assert.ok(C.mvMax() < 940, 'moins que le quiz (demande du skipper)');
  assert.ok(C.mvClasse({ erre: 1, pousse: 2 }, 1)); assert.ok(!C.mvClasse({ erre: 1, pousse: 2 }, 0)); assert.ok(!C.mvClasse({ erre: .5, pousse: 2 }, 1));
});
test('U4835 manœuvres : meilleur passage gardé, passages d’après le départ hors classement, données piégées écartées', () => {
  const d = { id: 'a', m: { 'erre:cata:2:30': 1, 'erre:cata:0:40': 1, 'erre:mono:0:50': 1, 'erre:etrave:1:20': 1, 'vent:cata:0:10:h': 1 } };
  assert.deepEqual(plain(C.mvBest(d, 'erre', 'cata')), { joue: true, pts: 10, chocs: 0, t: 40 });
  assert.deepEqual(plain(C.mvTotal(d)), { pts: 12, t: 90 });
  assert.equal(C.mvNouveau(d, 'erre', 'cata', 0, 45), null);
  assert.equal(C.mvNouveau(d, 'erre', 'cata', 0, 39), 'erre:cata:0:39');
  assert.equal(C.mvNouveau(d, 'vent', 'cata', 0, 12), 'vent:cata:0:12');
  assert.equal(C.mvNouveau(d, 'vent', 'cata', 0, 12, true), null);
  const sale = C.cleanMan([{ id: 'a', m: { 'erre:cata:0:40': 1, 'x:cata:0:1': 1, 'erre:avion:0:1': 1, 'erre:cata:0:0': 1, 'erre:cata:0:99999': 1, '<img>': 1 } }, { id: 'mauvais id', m: {} }]);
  assert.deepEqual(plain(sale), [{ id: 'a', m: { 'erre:cata:0:40': 1 } }]);
});
test('U4836 classement des Jeux : quiz et manœuvres additionnés, temps pour départager', () => {
  const series = { s: ['s_1', 's_2'] };
  const quiz = [{ id: 'a', m: { 's:2:0:30': 1 } }, { id: 'b', m: { 's:2:0:20': 1 } }];
  const man = [{ id: 'a', m: { 'erre:cata:0:40': 1 } }, { id: 'c', m: { 'erre:cata:0:15': 1 } }];
  assert.deepEqual(plain(C.jeuxBoard(quiz, man, ['a', 'b', 'c', 'd'], series)).map(x => [x.id, x.pts, x.t, x.rank]), [['a', 30, 70, 1], ['b', 20, 20, 2], ['c', 10, 15, 3]]);
});
test('U4837 manœuvres : ce qui est écrit est relu ; un document gonflé est réduit au meilleur passage', () => {
  for (const [c, t] of [[0, 39.98], [1.0, 0], [undefined, 12.4], [NaN, 99999]]) {
    const k = C.mvNouveau({}, 'erre', 'cata', c, t);
    assert.equal(Object.keys(C.cleanMan([{ id: 'a', m: { [k]: 1 } }])[0].m)[0], k, String(t));
  }
  const m = {}; for (let t = 1; t <= 500; t++) m['erre:cata:0:' + t] = 1;
  assert.deepEqual(plain(C.cleanMan([{ id: 'a', m }, { id: 'b', m: [1] }, { id: 'c', m: 'x' }, { id: 'd' }])).map(d => d.m), [{ 'erre:cata:0:1': 1 }, {}, {}, {}]);
});
test('U4838 manœuvres : identifiants des niveaux figés, familles et badges, bateaux débloqués dans l’ordre, même après le départ', () => {
  assert.equal(C.MV_NIVEAUX.map(n => n.id).join(' '), 'erre-nez erre amarre-une amarre-regler courant manettes vent pareb-entrer amarre-vent pareb-cote voisins pareb-volant mouil-sable mouil-vent mouil-repartir mouil-herbier tenir-une bouee tenir-deux pendille-une pendille-deux pendille-entrer pendille-courant chaines ancre-quai port-entree port port-epi port-passe port-chicane port-mole marinero-passe marinero-chicane marinero-mole trafic-epi trafic-passe trafic-chicane');
  assert.deepEqual(plain(C.mvFamilles({})).map(f => [f.nom, f.total]), [['Prise en main', 12], ['Mouillage', 4], ['Tenir et pivoter', 3], ['Pendilles', 4], ['Ancre et chaînes', 2], ["Ports à l'aveugle", 6], ['Le marinero', 3], ['Ça circule', 3]]);
  assert.ok(C.mvFamilles({ m: { 'amarrage:cata:3:80:h': 1 } })[4].fini);
  const d = { m: { 'erre:cata:0:9:h': 1 } };
  assert.ok(C.mvOuvert({}, 'erre', 'cata')); assert.ok(!C.mvOuvert({}, 'erre', 'etrave'));
  assert.ok(C.mvOuvert(d, 'erre', 'etrave')); assert.ok(!C.mvOuvert(d, 'erre', 'mono'));
  assert.equal(C.mvAPrendre({ m: { 'erre:cata:0:9': 1 } }), 508);
  /* identifiants acceptés par les règles de lecture : lettres et tirets, 24 au plus */
  assert.ok(C.MV_NIVEAUX.every(n => /^[a-z-]{1,24}$/.test(n.id)));
});
test('U4840 le classement des Jeux attend l\'équipage, le quiz et les manœuvres ; sans lien, rien à attendre (#585)', () => {
  assert.equal(C.jeuxRecus('tk', { crew: 1, quiz: 1 }), false);
  assert.equal(C.jeuxRecus('tk', { crew: 1, manoeuvres: 1 }), false);
  assert.equal(C.jeuxRecus('tk', { crew: 1, quiz: 1, manoeuvres: 1 }), true);
  assert.equal(C.jeuxRecus(null, {}), true);
});

test('U4839 manœuvres : pas de temps plafonné ; accoster doucement le quai ne coûte rien, fort c’est une faute (barème du 31/12)', () => {
  const [cata] = C.MV_BATEAUX, P = C.mvPartie(mvNiv('manettes'));
  assert.equal(C.mvTour(C.mvDepart(P), {}, P, 5, {}, cata).t, .05);
  const quai = v => { let s = Object.assign(C.mvDepart(P), { x: 20, y: P.q - cata.long / 2 - .02, h: 0, u: -v });
    for (let i = 0; i < 5; i++) s = C.mvTour(s, {}, P, .02, {}, cata, {}); return s; };
  assert.equal(quai(.2).chocs, 0); assert.equal(quai(.5).chocs, 0); assert.equal(quai(.5).fin, ''); assert.equal(quai(.9).chocs, 1); assert.match(quai(.9).raison, /quai/); assert.equal(quai(.9).fin, '');
});

/* ---------- manœuvres refaites, mouillage et nœuds (3.11, #608, #599, #600) ---------- */
const mvNiv = id => C.MV_NIVEAUX.find(n => n.id === id);
/* le bateau posé dans l'état voulu, devant ou à sa place */
const mvPose = (id, B, etat) => { const P = C.mvPartie(mvNiv(id), () => .1); return { P, s: { ...C.mvDepart(P, B), ...etat } }; };
const mvQuai = (id, B, recul = 2) => { const P = C.mvPartie(mvNiv(id), () => .1); return { P, s: { ...C.mvDepart(P, B), x: P.place, y: P.q - B.long / 2 - recul, h: 0, u: 0, v: 0, r: 0 } }; };
test('U4841 manœuvres : les points et badges de la 3.10 restent acquis quand un niveau est remplacé (#608)', () => {
  const m = { 'pendille-calme:cata:0:40': 1, 'pendille-vent:cata:1:50': 1, 'pendille-parebat:cata:0:60': 1, 'pendille-courant:cata:0:70': 1, 'amarrage:cata:3:80': 1 };
  const d = C.cleanMan([{ id: 'a', m }])[0]; assert.deepEqual(Object.keys(d.m).sort(), Object.keys(m).sort());
  assert.equal(C.mvTotal(d).pts, 10 + 8 + 10 + 10 + 5); assert.equal(C.mvBest(d, 'pendille-une', 'cata').t, 40);
  const F = n => C.mvFamilles(d).find(f => f.nom === n); assert.ok(F('Pendilles').fini, 'La pendille'); assert.ok(F('Ancre et chaînes').fini, 'Sur ancre');
  /* « Les bases » de la 3.10 ne suffisent plus seules : « Prise en main » réunit trois chapitres (accord du skipper, 02/01) ; avec le reste du chapitre, le badge est là */
  const bases = ['manettes', 'erre', 'vent', 'courant', 'voisins', 'chaines'], reste = C.MV_NIVEAUX.filter(n => n.groupe === 'Prise en main' && n.id !== 'erre-nez').map(n => n.id), pm = ids => C.mvFamilles({ m: Object.fromEntries(ids.map(n => [n + ':cata:0:9', 1])) }).find(f => f.nom === 'Prise en main');
  assert.ok(!pm(bases).fini); assert.ok(pm([...bases, ...reste]).fini, 'Prise en main');
  /* rejouer mieux le niveau qui prend la suite ne compte pas deux fois */
  assert.equal(C.mvNouveau(d, 'pendille-une', 'cata', 0, 45), null); assert.equal(C.mvTotal({ m: { ...m, 'pendille-vent:cata:1:50': 1, 'pendille-deux:cata:0:30': 1 } }).pts, 45);
  for (const [vieux, neuf] of Object.entries(C.MV_REPRIS)) assert.ok(mvNiv(neuf) && !mvNiv(vieux), vieux);
});
test('U4842 manœuvres : la jambe sur un bateau qui bouge trop est une faute ; sinon elle pousse, sans faute (#608)', () => {
  const [cata] = C.MV_BATEAUX, P = C.mvPartie(mvNiv('voisins')), v = P.voisins[2], a = { x: v.x - v.large / 2 - cata.large / 2 - .5, y: v.y, h: 0, r: 0 };
  const pousse = e => C.mvPousser({ ...C.mvDepart(P, cata), ...a, ...e }, P, cata, {}).s;
  let d = pousse({ u: 0, v: 0 }); assert.equal(d.chocs, 0); for (let i = 0; i < 200; i++) d = C.mvTour(d, {}, P, .02, C.MV_REG, cata, {}); assert.ok(a.x - d.x > .7, 'écart : ' + (a.x - d.x)); assert.equal(d.chocs, 0);
  assert.equal(pousse({ u: .8, v: 0 }).chocs, 1); assert.match(pousse({ u: .8, v: 0 }).raison, /avance/); assert.match(pousse({ u: 0, v: 0, r: .2 }).raison, /tourne/);
  assert.equal(C.mvPousser({ ...C.mvDepart(P, cata), x: 20, y: 15, u: 1 }, P, cata, {}).s.chocs, 0, 'rien à portée : rien à perdre');
});
test('U4843 manœuvres : une amarre se passe à quai, arrêté ; on raccourcit, on allonge, on fixe, on défait (#608)', () => {
  const [cata, , mono] = C.MV_BATEAUX, PM = { l: 0, r: 0 };
  let { P, s } = mvQuai('amarre-regler', cata, 9), g = (k, a, cmd = PM) => { s = C.mvLigne(s, k, a, cmd, P, cata); return s.liens.find(l => l.nom === k); };
  assert.equal(g('ab', 'passer'), undefined); assert.match(s.alerte.texte, /Trop loin/);
  ({ P, s } = mvQuai('amarre-regler', cata)); s.u = -1; assert.equal(g('ab', 'passer'), undefined); assert.match(s.alerte.texte, /Arrête/); s.u = 0;
  const l0 = g('ab', 'passer').long; assert.ok(Math.abs(g('ab', 'moins').long - (l0 - 1)) < 1e-9); assert.ok(Math.abs(g('ab', 'plus').long - l0) < 1e-9);
  assert.ok(g('ab', 'fixer').fixe); assert.equal(g('ab', 'moins').long, l0); assert.match(s.alerte.texte, /défais-la/); assert.equal(g('ab', 'defaire').fixe, false);
  for (let i = 0; i < 9; i++) g('ab', 'moins'); assert.match(s.alerte.texte, /tendue/);
  assert.equal(g('pb', 'passer'), undefined, 'pas de pendille à ce niveau');
  /* la pendille : moteur de son bord au point mort, 5 secondes de l'arrière à l'avant, lâchée si on embraye */
  ({ P, s } = mvQuai('pendille-deux', cata)); g('pb', 'passer', { l: .5, r: 0 }); assert.equal(s.porte.pb, undefined); assert.match(s.alerte.texte, /point mort/);
  g('pb', 'passer'); const porte = s; for (let i = 0; i < 140; i++) s = C.mvTour(s, PM, P, .04, C.MV_REG, cata, {}); assert.ok(s.liens.some(l => l.nom === 'pb'));
  s = C.mvTour(porte, { l: .5, r: 0 }, P, .04, C.MV_REG, cata, {}); assert.equal(s.porte.pb, undefined); assert.match(s.alerte.texte, /lâchée/);
  assert.equal(C.mvVoulues(P, cata).length, 4); assert.deepEqual(plain(C.mvVoulues(P, mono)), ['pb', 'ab', 'at'], 'monocoque : la pendille au vent seule');
});
test('U4844 manœuvres : pare-battages en nombre limité, volant en 2 secondes ; ancre à 25 m au moins du quai (#608)', () => {
  const [cata] = C.MV_BATEAUX; let { P, s } = mvPose('pareb-cote', cata);
  for (const k of ['tri', 'ar', 'bab']) s = C.mvPareb(s, k, P); assert.deepEqual(plain(s.pb), { bab: false, tri: true, ar: true }); assert.match(s.alerte.texte, /2 seulement/);
  ({ P, s } = mvPose('pareb-volant', cata)); assert.equal(s.pb.ar, false, 'celui de l’arrière est à sortir'); s = C.mvPareb(C.mvPareb(s, 'ar', P), 'tri', P); assert.equal(s.pb.tri, false); assert.equal(s.pb.ar, true);
  for (let i = 0; i < 55; i++) s = C.mvTour(s, {}, P, .04, C.MV_REG, cata, {}); assert.equal(s.pb.tri, true); s = C.mvPareb(s, 'bab', P); assert.equal(s.pb.tri, false);
  ({ P, s } = mvPose('ancre-quai', cata, { y: 40 })); s = C.mvAncre(s, 'mouiller', P, cata); assert.equal(s.ancre, null); assert.match(s.alerte.texte, /Trop près/);
  s = C.mvAncre({ ...s, y: 20 }, 'mouiller', P, cata); assert.ok(s.ancre); s = C.mvAncre(s, 'reprendre', P, cata); assert.equal(s.liens.length, 1);
});
/* un équipier qui fait exactement ce que dit la consigne et tient son cap comme un barreur moyen */
const mvSuit = (id, B, vise, depuis) => { const P = C.mvPartie(mvNiv(id), () => .1); let s = { ...C.mvDepart(P, B), ...depuis && depuis(P) }, m = 0, att = 0, der = '', duo = null; const N = P.niv, vu = [];
  if (N.volant) { if (N.pose && !s.pb.ar) s = C.mvPareb(s, 'ar', P); if (N.pose > 1 && !s.fixe) s = C.mvPareb(s, 'bab', P); s = C.mvPareb(s, 'tri', P); }
  while (s.t < 200 && !s.fin) { let but = 0, loin = 0; if (vise && !s.ancre) { const dx = N.but.x - s.x, dy = N.but.y + B.long / 2 + .5 - s.y; loin = Math.hypot(dx, dy); if (loin > 1 && dy < 0) but = Math.atan2(dx, -dy) * 180 / Math.PI; }
    /* en amont : en reculant avec du courant, il vise un peu au-dessus de sa place, comme le dit le niveau */
    else if (N.env.courant && !s.liens.length && C.mvAuQuai(s, P, B) > 4) but = Math.max(-25, Math.min(25, (s.x - P.place + 1) * 10));
    const cap = ((s.h - but + 540) % 360) - 180, k = Math.max(-.3, Math.min(.3, cap / 40 + s.r)), cmd = B.safran ? { l: m, r: 0, barre: Math.max(-1, Math.min(1, (-cap / 15 - s.r * 4) * (s.u < 0 ? -1 : 1))), etr: B.etrave && m && Math.abs(cap) > 6 ? -Math.sign(cap) : 0 } : duo ? { l: duo[0], r: duo[1] } : { l: m ? m - k : 0, r: m ? m + k : 0 };
    const e = C.mvEtape(s, cmd, P, B); if (e !== der) { der = e; vu.push(e); att = .5; }
    if ((att -= .1) < 0) { att = .5; const nom = Object.keys(C.MV_LIGNES).find(x => e.includes(C.MV_LIGNES[x].nom)), g = a => { s = C.mvLigne(s, nom, a, cmd, P, B); }, mo = a => { s = C.mvMouille(s, a, P, B); };
      if (/Sors le pare/.test(e)) s = C.mvPareb(s, /bâbord/.test(e) ? 'bab' : /tribord/.test(e) ? 'tri' : 'ar', P);
      else if (/^Sors les pare/.test(e)) for (const k of ['bab', 'tri', 'ar']) s = s.pb[k] ? s : C.mvPareb(s, k, P);
      else if (N.mouil) { if (/^Avance/.test(e)) m = loin > 8 ? .5 : .3; else if (/Point mort/.test(e)) m = 0; else if (/^Coup de marche arr|^Marche arrière|^Trop haut/.test(e)) m = -.3; else if (/« ▼ Mouiller/.test(e)) mo('mouiller'); else if (/Filer/.test(e)) { m = N.env.vent ? 0 : -.18; mo('filer'); } else if (/^Pose/.test(e)) mo('patte'); }
      else if (N.tenir && /^Marche avant, trois|^Encore un cran/.test(e)) { m = Math.min(1, m + .2); if (m > .5) m = .6; }
      else if (/Point mort »\.$|au point mort avant/.test(e) && !/puis « Point/.test(e) || /laisse le bateau/.test(e)) m = 0;
      else if (/^Recule|^Reviens|Encore/.test(e)) m = C.mvAuQuai(s, P, B) > 5 ? -.4 : -.18;
      else if (/Coup de marche avant/.test(e)) m = .18;
      /* monocoque : sans erre la barre ne fait rien, le nez se redresse par un coup de moteur en avant (#663) */
      else if (B.safran && /la barre et un coup de moteur/.test(e)) m = .4;
      else if (N.tenir && /^Pousse le moteur tribord|^Touche « Les deux ▲/.test(e)) m = .25;
      else if (/Pousser à la jambe/.test(e)) s = C.mvPousser(s, P, B, P.env).s;
      else if (/« Passer »|« Prendre »/.test(e)) g('passer'); else if (/Défaire/.test(e)) { g('defaire'); g('moins'); }
      else if (/« − 1 m »/.test(e)) g('moins'); else if (/« \+ 1 m »/.test(e)) g('plus'); else if (/« Fixer »/.test(e)) g('fixer'); }
    /* deux moteurs différents, comme demandé */
    if (/tribord nettement plus fort/.test(e)) duo = [0, .6]; else if (/ajoute un peu de moteur bâbord/.test(e)) duo = [.25, .6];
    if (B.safran && s.liens.length && N.tenir && /un cran de moteur/.test(e)) m = Math.min(.8, m + .02);
    for (let i = 0; i < 2 && !s.fin; i++) s = C.mvTour(s, cmd, P, .05, C.MV_REG, B); }
  return { s, vu }; };
test('U4845 manœuvres : suivre la consigne affichée, geste après geste, mène à la réussite : pare-battages, amarres, pendilles (#608)', () => {
  for (const id of ['pareb-entrer', 'pareb-cote', 'pareb-volant', 'amarre-une', 'amarre-regler', 'amarre-vent', 'pendille-une', 'pendille-deux', 'pendille-entrer']) for (const B of C.MV_BATEAUX) {
    const { s, vu } = mvSuit(id, B); assert.equal(s.fin, 'ok', id + ' ' + B.id + ' : ' + (s.fin || 'pas fini') + ', ' + vu.slice(-3).join(' / ')); }
});
test('U4846 mouillage : suivre la consigne mène à la réussite ; herbier et chaîne courte chassent ; la chaîne filée a une limite (#600)', () => {
  const [cata] = C.MV_BATEAUX; for (const id of ['mouil-sable', 'mouil-vent']) { const { s, vu } = mvSuit(id, cata, true); assert.equal(s.fin, 'ok', id + ' : ' + vu.slice(-3).join(' / ')); }
  let { P, s } = mvPose('mouil-herbier', cata, { x: 28, y: 36, u: 0, v: 0 }); s = C.mvMouille(s, 'mouiller', P, cata); assert.match(s.alerte.texte, /herbier/);
  for (let i = 0; i < 20; i++) s = C.mvMouille(s, 'filer', P, cata); assert.equal(s.out, 40); assert.match(C.mvEtape({ ...s, alerte: null }, {}, P, cata), /herbier/);
  s = C.mvMouille(s, 'patte', P, cata); assert.equal(s.patte, false, 'patte d’oie sans ancre crochée');
  const recule = (id, out, l) => { let { P, s } = mvPose(id, cata, { x: 20, y: 40, u: 0, v: 0 }); s = C.mvMouille(s, 'mouiller', P, cata); s.out = out; for (let i = 0; i < 700; i++) s = C.mvTour(s, { l, r: l }, P, .04, C.MV_REG, cata, {}); return s; };
  assert.equal(recule('mouil-sable', 25, -.3).croc, 1); assert.equal(recule('mouil-sable', 12, -.3).croc, 0, 'chaîne trop courte'); assert.equal(recule('mouil-sable', 25, -1).croc, 0, 'coup de gaz');
});
/* invariants d'un entrelacs fermé (polynôme d'Alexander en −1, 2 et 3, à une puissance près) : deux dessins du même nœud
   donnent les mêmes nombres. Points [x, y, z], vus d'en haut : le plus grand z passe devant */
function noInv(L) { const S = L.flatMap((c, k) => c.map((p, i) => ({ k, i, a: p, b: c[(i + 1) % c.length], n: c.length }))), X = [];
  for (let u = 0; u < S.length; u++) for (let v = 0; v < u; v++) { const A = S[u], B = S[v]; if (A.k === B.k && (Math.abs(A.i - B.i) <= 1 || Math.abs(A.i - B.i) === A.n - 1)) continue;
    const [ax, ay, az] = A.a, [bx, by, bz] = A.b, [cx, cy, cz] = B.a, [dx, dy, dz] = B.b, D = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (!D) continue;
    const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / D, w = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / D; if (t < 0 || t >= 1 || w < 0 || w >= 1) continue;
    const za = az + t * (bz - az), zb = cz + w * (dz - cz); assert.ok(Math.abs(za - zb) > 1e-6, 'croisement sans dessus ni dessous'); X.push([[A.k, A.i + t, za > zb], [B.k, B.i + w, zb > za], Math.sign(D) * (za > zb ? 1 : -1)]); }
  let n = 0; const sur = {}, sous = {};
  L.forEach((_, k) => { const P = X.flatMap((x, i) => [x[0], x[1]].filter(e => e[0] === k).map(e => ({ s: e[1], i, o: e[2] }))).sort((a, b) => a.s - b.s), U = P.filter(p => !p.o).length, d = n; let c = 0;
    if (!U) { P.forEach(p => { sur[p.i] = n; }); n++; return; } for (const p of P) if (p.o) sur[p.i] = d + c % U; else { sous[p.i] = [d + c % U, d + (c + 1) % U]; c++; } n += U; });
  return [-1, 2, 3].map(t => { const T = X.map((x, i) => { const r = Array(n).fill(0), [a, b] = sous[i]; r[sur[i]] += 1 - t; if (x[2] > 0) { r[a] += t; r[b] -= 1; } else { r[a] -= 1; r[b] += t; } return r; }).slice(1).map(r => r.slice(1).map(BigInt)); while (T.length > n - 1) T.pop();
    let av = 1n; const m = T.length; for (let k = 0; k < m - 1; k++) { if (T[k][k] === 0n) { const q = T.findIndex((r, i) => i > k && r[k] !== 0n); if (q < 0) return 0; [T[k], T[q]] = [T[q], T[k]]; } for (let i = k + 1; i < m; i++) for (let j = k + 1; j < m; j++) T[i][j] = (T[i][j] * T[k][k] - T[i][k] * T[k][j]) / av; av = T[k][k]; }
    let d = T[m - 1][m - 1]; if (d < 0n) d = -d; const b = BigInt(Math.abs(t)); if (b > 1n && d) while (d % b === 0n) d /= b; return Number(d); }).join(); }
test('U5990 nœuds : huit, chaise et cabestan sont les vrais nœuds, comparés à un modèle en volume (#599)', () => {
  const tour = (P, a, b) => P.map(([x, y, z]) => { const X = x * Math.cos(a) - y * Math.sin(a), Y = x * Math.sin(a) + y * Math.cos(a); return [X, Y * Math.cos(b) - z * Math.sin(b), Y * Math.sin(b) + z * Math.cos(b)]; });
  const N = id => C.NOEUDS.find(n => n.id === id), trace = (k, z = p => p.z * 4) => Array.from(C.noCourbe(k), p => [p.x, -p.y, z(p)]);
  assert.equal(noInv([[...trace(N('huit')), [130, -48, 0], [130, -160, 0], [40, -160, 0]]]), '5,1,1', 'huit');
  /* chaise : la spire autour du dormant, le bout qui la traverse, fait le tour du dormant et redescend. Refermée des deux côtés */
  const spire = Array.from({ length: 23 }, (_, i) => { const a = (i + 1) / 24 * 2 * Math.PI; return [Math.cos(a), Math.sin(a), 1 - (i + 1) / 12]; });
  const chaise = cote => tour([[1, 0, 9], [1, 0, 2], ...spire, [1, 0, -1.2], [1.2, 0, -3], [2, 0, -7], [0, 0, -9], [-2, 0, -7], [-.3, -.3, -2], [-.3, -.3, 3], [.6, -.9, 4], [1.7, -.5, 4.1], [1.7, .5, 4.2], [.6, .9, 4.1], [.2, .3, 3], [.2, .3, -3.5], [.2, cote * 20, -3.6], [1, cote * 20, 9.5]], .37, 1.1);
  const ferme = z => [[...trace(N('chaise')), [44, -97, z], [34, 40, z], [34, 0, 4]]];
  assert.deepEqual([noInv(ferme(60)), noInv(ferme(-60))].sort(), [noInv([chaise(1)]), noInv([chaise(-1)])].sort(), 'chaise');
  /* cabestan : deux tours du même sens autour de la barre, le bout sous la diagonale */
  const barre = [[-300, 0, 0], [300, 0, 0], [300, 400, -300], [-300, 400, -300]], clos = P => { const x = P[P.length - 1][0], y = P[0][0]; return [...P, [x, 300, 0], [x, 300, 300], [y, -300, 300], [y, -300, 0]]; };
  const modele = [[-1, -20, 3], [-1, 0, 3], [-1.5, 4, 1], [-2.2, 4, -1], [-2.2, -4, -1], [-2, -4, 2], [-1, -2, 7], [0, 0, 7], [1.8, 4, 1], [2.2, 4, -1], [2.2, -4, -1], [2, -4, 1], [1, -1.5, 3], [.2, 0, 3], [-.6, 4, 3], [-.6, 20, 3]];
  const cab = noInv([barre, clos(modele)].map(P => tour(P, .05, .08))); assert.equal(cab, '12,3,4');
  assert.equal(noInv([barre, clos(trace(N('cabestan'), p => (p.z + .5) * 4).map(([x, y, z]) => [x - 50, y + 56, z]))]), cab, 'cabestan');
});
test('U5991 nœuds : chaque croisement a un dessus et un dessous ; le bout ne saute pas de brin et s’arrête avant un choix (#599)', () => {
  for (const k of C.NOEUDS) { const S = C.noCourbe(k), X = C.noCroise(S); assert.ok(X.length >= 2 && X.every(c => !c.egal), k.id);
    /* guidé au doigt : on suit chaque point, on arrive au bout */
    let pos = S.findIndex(p => p.e >= 0); for (const p of S.slice(pos)) pos = C.noTire(S, pos, p); assert.ok(pos >= S.length - 3, k.id + ' : bloqué en ' + pos);
    /* de mémoire : chaque croisement et chaque passage de la barre est demandé une fois, dans l'ordre */
    pos = S.findIndex(p => p.e >= 0); const faits = new Set(); let q, tours = 0; while (pos < S.length - 1 && tours++ < 999) { q = C.noQuestion(k, S, X, pos, faits); if (q && pos >= q.j - 2) { assert.ok(q.z === 1 || q.z === -1); faits.add(q.cle); continue; } pos = Math.min(S.length - 1, pos + 1, q ? Math.max(pos, q.j - 2) : Infinity); }
    assert.equal(pos, S.length - 1, k.id); assert.equal([...faits].filter(f => f[0] === 'c').length, new Set(X.map(c => c.j)).size, k.id); if (k.barre) assert.ok([...faits].some(f => f[0] === 'b')); }
  const S = C.noCourbe(C.NOEUDS[0]); assert.equal(C.noTire(S, 20, S[60]), 20, 'le bout a sauté'); assert.equal(C.noTire(S, 20, S[26], 24), 22);
});
test('U4847 manœuvres : amarres passées dans n’importe quel ordre, la consigne répond toujours (relecture de la 3.11)', () => {
  for (const niv of C.MV_NIVEAUX.filter(n => n.lignes && n.but.type === 'lignes')) for (const B of C.MV_BATEAUX) { let { P, s } = mvQuai(niv.id, B, 1.5); s.pb = { bab: true, tri: true, ar: true };
    for (const k of [...C.mvVoulues(P, B)].filter(k => k[0] === 'a').reverse()) { s = C.mvLigne(s, k, 'passer', { l: 0, r: 0 }, P, B); assert.ok(C.mvEtape(s, { l: 0, r: 0 }, P, B), niv.id); s = C.mvLigne(s, k, 'fixer', { l: 0, r: 0 }, P, B); assert.ok(C.mvEtape(s, { l: 0, r: 0 }, P, B), niv.id); } }
});
test('U4848 manœuvres : plaqué contre un voisin par le courant, le moteur dégage le bateau (relecture de la 3.11)', () => {
  const [cata] = C.MV_BATEAUX, P = C.mvPartie(mvNiv('voisins')), v = P.voisins[2], env = { courant: { vers: 90, nd: 1.2 } };
  let s = { ...C.mvDepart(P, cata), pb: { bab: false, tri: false, ar: false }, x: v.x - v.large / 2 - cata.large / 2 - .02, y: v.y - 4, h: 0, u: 0, v: .4, r: 0 };
  for (let i = 0; i < 50; i++) s = C.mvTour(s, {}, P, .02, C.MV_REG, cata, env); assert.equal(s.chocs, 1); const y = s.y;
  for (let i = 0; i < 400; i++) s = C.mvTour(s, { l: .6, r: .6 }, P, .02, C.MV_REG, cata, env); assert.ok(y - s.y > 3, 'resté collé : ' + (y - s.y));
});
test('U4849 manœuvres : « Tenir », la consigne suivie mène à la réussite avec les trois bateaux (relecture de la 3.11)', () => {
  for (const id of ['tenir-une', 'tenir-deux']) for (const B of C.MV_BATEAUX) { const { s, vu } = mvSuit(id, B); assert.equal(s.fin, 'ok', id + ' ' + B.id + ' : ' + (s.fin || 'pas fini') + ' ' + vu.slice(-4).join(' / ')); }
});
/* obéit au pas à pas affiché, geste après geste, avec un temps de réaction */
const mvObeit = (id, delai, levier = .18, lire = 0, B = C.MV_BATEAUX[0]) => { const P = C.mvPartie(mvNiv(id), () => .1), vu = new Set(), mono = !!B.safran; let s = C.mvDepart(P, B), cmd = { l: 0, r: 0, barre: 0, etr: 0 }, agir = 0;
  while (s.t < 160 && !s.fin) { if (s.t >= agir && s.t >= lire) { const e = C.mvEtape(s, cmd, P, B), cran = /deux crans/.test(e) ? .4 : levier, barre = /barre à (droite|gauche)/.exec(e), etr = /Étrave à (tribord|bâbord)/.exec(e); agir = s.t + delai; vu.add(e); cmd = { ...cmd, etr: etr ? etr[1] === 'tribord' ? 1 : -1 : 0 };
      const pb = /Sors le pare-battage (bâbord|tribord|arrière)/.exec(e);
      if (pb) s = C.mvPareb(s, { 'bâbord': 'bab', tribord: 'tri', 'arrière': 'ar' }[pb[1]], P);
      else if (barre) cmd.barre = barre[1] === 'droite' ? 1 : -1; else if (/barre droite/.test(e)) cmd.barre = 0;
      else if (/bâbord vers AVANT, tribord/.test(e)) cmd = { ...cmd, l: levier, r: -levier }; else if (/tribord vers AVANT, bâbord/.test(e)) cmd = { ...cmd, l: -levier, r: levier };
      else if (/Point mort/.test(e)) cmd = { ...cmd, l: 0, r: 0 }; else if (/(Les deux|Moteur) ▲/.test(e)) { if (!(cmd.l > 0 && (mono || cmd.r > 0))) cmd = { ...cmd, l: cran, r: cran }; }
      else if (/(Les deux|Moteur) ▼/.test(e)) { if (!(cmd.l < 0 && (mono || cmd.r < 0))) cmd = { ...cmd, l: -cran, r: -cran }; } }
    s = C.mvTour(s, cmd, P, .02, C.MV_REG, B); }
  return { s, vu }; };
const MV_GUIDES = ['erre-nez', 'erre', 'courant', 'manettes', 'vent', 'voisins'];
test('U6550 manœuvres, débuts : suivre le pas à pas affiché mène à la réussite, sans faute (#655)', () => {
  assert.deepEqual(plain(C.MV_NIVEAUX.filter(n => n.guide).map(n => n.id)), MV_GUIDES);
  for (const id of MV_GUIDES) for (const delai of [.3, .7]) { const { s, vu } = mvObeit(id, delai);
    assert.equal(s.fin, 'ok', id + ' ' + delai); assert.equal(s.chocs, 0, id + ' ' + delai); assert.ok(vu.size > 2, id + ' : des gestes'); }
  /* on lit d'abord la consigne, on réagit lentement, ou on pousse les manettes d'un cran de trop */
  for (const id of ['manettes', 'erre-nez', 'erre', 'vent', 'courant']) for (const [delai, levier, lire] of [[1.2, .18, 3], [.5, .4, 0]]) assert.equal(mvObeit(id, delai, levier, lire).s.fin, 'ok', [id, delai, levier, lire].join(' '));
  { const P = C.mvPartie(mvNiv('erre')), [cata] = C.MV_BATEAUX, dit = e => C.mvEtape({ ...C.mvDepart(P), t: 9, u: 0, ...e }, {}, P, cata);
    assert.equal(dit({}), ''.concat(dit({}))); assert.match(dit({ x: 20, y: 22, h: 180 }), /Ne touche plus/); assert.doesNotMatch(dit({ x: 28, y: 22, h: 180 }), /Ne touche plus/, 'à côté du rond'); assert.match(dit({ x: 20, y: 14, h: 0 }), /▼|Tourne/, 'nez à l\'envers');
    assert.equal(C.mvEtape({ ...C.mvDepart(P), t: 2 }, {}, P, cata), '', 'la consigne du niveau d\'abord'); }
  /* le monocoque a son pas à pas lui aussi : un moteur et la barre, avec ou sans propulseur (demandé le 02/01) */
  for (const B of C.MV_BATEAUX.slice(1)) for (const id of MV_GUIDES) for (const delai of [.3, .7]) { const { s, vu } = mvObeit(id, delai, .18, 0, B);
    assert.equal(s.fin, 'ok', [id, B.id, delai].join(' ')); assert.equal(s.chocs, 0, [id, B.id, delai].join(' ')); assert.ok(![...vu].some(e => /Les deux|manette/.test(e)), id + ' : les mots du monocoque'); }
});
test('U6551 manœuvres, débuts : une erre le nez vers le haut d’abord, arrivée plus large sur trois niveaux seulement (#655)', () => {
  assert.equal(C.MV_NIVEAUX[0].id, 'erre-nez'); assert.equal(C.MV_NIVEAUX[0].depart.h, 0);
  assert.deepEqual(plain(C.MV_NIVEAUX.filter(n => n.large).map(n => n.id)), ['courant', 'manettes', 'vent']);
  const [cata] = C.MV_BATEAUX, dedans = (id, dx, h) => { const P = C.mvPartie(mvNiv(id)); let s = { ...C.mvDepart(P), x: P.place + dx, y: P.q - cata.long / 2 - .6, h, u: 0, v: 0 };
    for (let i = 0; i < 30; i++) s = C.mvTour(s, {}, P, .02, C.MV_REG, cata, {}); return s.tenu > 0; };
  assert.ok(dedans('manettes', 1.8, 17), 'à 1,8 m et 17° : accepté'); assert.ok(!dedans('manettes', 2.3, 0)); assert.ok(!dedans('manettes', 0, 24));
  assert.ok(!dedans('voisins', 1.5, 0), 'entre deux voisins, l\'arrivée reste serrée');
});
test('U6552 manœuvres : « Au vent d\'abord » vient après les bases, reste de sa famille, et se gagne en suivant la consigne, même en tardant (#655)', () => {
  const i = C.MV_NIVEAUX.findIndex(n => n.id === 'amarre-vent'); assert.equal(i, 8); assert.equal(C.MV_NIVEAUX[i].groupe, 'Prise en main');
  assert.equal(mvNiv('amarre-vent').env.vent.nd, 4);
  /* un cran de moteur à chaque « ▼ », comme le dit le bouton, avec un temps de réaction jusqu'à 1,5 s : aucune faute */
  for (const delai of [.3, .8, 1.5]) { const B = C.MV_BATEAUX[0], P = C.mvPartie(mvNiv('amarre-vent'), () => .1), crans = [-1, -.8, -.6, -.4, -.18, 0, .18, .4, .6, .8, 1], vu = []; let s = C.mvDepart(P), cmd = { l: 0, r: 0 }, agir = 0;
    const cran = d => { let i = crans.reduce((m, v, j) => Math.abs(v - (cmd.l + cmd.r) / 2) < Math.abs(crans[m] - (cmd.l + cmd.r) / 2) ? j : m, 0); i = Math.max(0, Math.min(10, i + d)); cmd = { l: crans[i], r: crans[i] }; };
    while (s.t < 90 && !s.fin) { if (s.t >= agir) { const e = C.mvEtape(s, cmd, P, B), m = e.toLowerCase(), nom = m.includes('amarre bâbord') ? 'ab' : 'at', geste = g => { s = C.mvLigne(s, nom, g, cmd, P, B); }; agir = s.t + delai; vu.push(e);
        if (/^touche « point mort|: touche « point mort|puis « point mort/.test(m) && (cmd.l || cmd.r) && !/recule/.test(m)) cmd = { l: 0, r: 0 };
        else if (/coup de marche avant/.test(m)) { if (!(cmd.l > 0)) cran(1); } else if (/recule/.test(m) && /▼/.test(e)) { if (!(cmd.l < 0)) cran(-1); }
        else if (/redresse avec le moteur|nez parti/.test(m)) cmd = /tribord/.test(m) ? { l: 0, r: .18 } : { l: .18, r: 0 };
        else if (/passer/.test(m)) geste('passer'); else if (/défaire/.test(m)) { geste('defaire'); geste('moins'); } else if (/− 1 m/.test(e)) geste('moins'); else if (/\+ 1 m/.test(e)) geste('plus'); else if (/fixer/.test(m)) geste('fixer');
        else if (/point mort/.test(m)) cmd = { l: 0, r: 0 }; }
      s = C.mvTour(s, cmd, P, .02, C.MV_REG, B); }
    assert.equal(s.fin, 'ok', delai + ' : ' + vu.slice(-3).join(' / ')); assert.equal(s.chocs, 0, 'faute avec ' + delai); }
});
test('U6553 manœuvres : chapitres entiers, mouillage après « Prise en main », départs à 13 m, volant dans huit niveaux, port d\'initiation (demandes du 02/01)', () => {
  const N = C.MV_NIVEAUX, chap = N.map(n => n.groupe).filter((c, i, l) => c !== l[i - 1]);
  assert.deepEqual(plain(chap), ['Prise en main', 'Mouillage', 'Tenir et pivoter', 'Pendilles', 'Ancre et chaînes', "Ports à l'aveugle", 'Le marinero', 'Ça circule']);
  const [cata] = C.MV_BATEAUX, loin = id => { const P = C.mvPartie(mvNiv(id), () => .1), s = C.mvDepart(P); return Math.hypot(P.place - s.x, P.q - cata.long / 2 - .6 - s.y); };
  for (const id of ['pareb-entrer', 'pareb-cote', 'amarre-vent', 'tenir-une', 'tenir-deux', 'pendille-une', 'pendille-deux']) assert.ok(Math.abs(loin(id) - 13) < .4, id + ' ' + loin(id));
  /* tableau du skipper : volant au 12 puis à partir du 22 ; fixes à sortir : 3, 1, 3, puis 2 jusqu'au 28, 1 ensuite */
  const rangs = f => N.map((n, i) => f(n) ? i + 1 : 0).filter(Boolean), de = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => i + a);
  assert.deepEqual(plain(rangs(n => n.volant)), [12, ...de(22, 37)]);
  assert.deepEqual(plain(rangs(n => n.parebat)), [8, 10, 11, 12, ...de(21, 37)]);
  assert.deepEqual(plain(rangs(n => n.pose === 2)), de(22, 28)); assert.deepEqual(plain(rangs(n => n.pose === 1)), [12, ...de(29, 37)]);
  assert.deepEqual(plain(N[10].besoin), ['bab', 'tri', 'ar']); assert.deepEqual(plain(N[20].besoin), ['bab', 'tri', 'ar']);
  { const P = C.mvPartie(mvNiv('port-entree'), () => .1), dep = C.mvDepart(P); assert.deepEqual(plain(dep.pb), { bab: false, tri: false, ar: false });
    const a = C.mvPareb(C.mvPareb(dep, 'ar', P), 'bab', P), b = C.mvPareb(a, 'tri', P); assert.equal(a.fixe, 'bab'); assert.equal(b.vol.cote, 'tri'); assert.deepEqual(plain(b.pb), { bab: true, tri: false, ar: true }, 'le fixe reste quand le volant part de l’autre côté');
    const c = C.mvPareb(b, 'bab', P); assert.equal(c.vol, null, 'le fixe rentré, le volant revient'); assert.deepEqual(plain(c.pb), { bab: false, tri: false, ar: true }); }
  /* « Les chaînes » n’a pas de pas à pas : ce qui manque pour gagner est dit */
  { const P = C.mvPartie(mvNiv('chaines')), B = C.MV_BATEAUX[0], dit = s => C.mvEtape({ ...s, t: 9 }, {}, P, B); let s = C.mvDepart(P); assert.match(dit(s), /arrière/); s = C.mvPareb(s, 'ar', P); assert.match(dit(s), /fixe/); assert.equal(dit(C.mvPareb(s, 'bab', P)), ''); }
  assert.ok(N.filter(n => n.volant).every(n => n.parebat), 'le volant ne sert que là où on gère les pare-battages');
  for (const h of [0, .5, .99]) { const P = C.mvPartie(mvNiv('port-entree'), () => h); assert.equal(P.env.vent.nd, 4); assert.equal(P.env.courant, undefined); const d = P.q - cata.long / 2 - .6 - P.depart.y; assert.ok(d > 35 && d < 45, 'distance ' + d); assert.equal(P.depart.h, 180); }
  /* un badge de chapitre est gardé à qui avait tout réussi avant les niveaux ajoutés ; il en manque un : pas de badge */
  const reussis = ids => ({ m: Object.fromEntries(ids.map(id => [id + ':cata:0:9', 1])) }), fam = (d, nom) => C.mvFamilles(d).find(x => x.nom === nom);
  for (const [nom, neuf, total] of [['Prise en main', 'erre-nez', 12], ["Ports à l'aveugle", 'port-entree', 6]]) { const anciens = N.filter(n => n.groupe === nom && n.id !== neuf).map(n => n.id), f = fam(reussis(anciens), nom);
    assert.equal(anciens.length, total - 1); assert.ok(f.fini, nom); assert.equal(f.n, total - 1); assert.equal(f.total, total); assert.ok(!fam(reussis(anciens.slice(1)), nom).fini, nom + ' : il en manque un'); }
});

test('U4850 pendilles : « − 1 m » reprend tout le mou même loin du quai, puis on recule jusqu’à 1 m, fixée ou non (#630)', () => {
  const nul = { l: 0, r: 0, barre: 0, etr: 0 }, ar = { ...nul, l: -.4, r: -.4 };
  for (const id of ['pendille-une', 'pendille-deux']) for (const B of C.MV_BATEAUX) for (const fixe of [true, false]) { let { P, s } = mvQuai(id, B, 2.5); const pd = C.mvVoulues(P, B).filter(k => C.MV_LIGNES[k].av), dit = id + ' ' + B.id;
    for (const k of C.mvVoulues(P, B)) s = C.mvLgPose(s, k, C.mvLgDist(k, s, P, B) + 3, false, P, B);
    for (const k of pd) { for (let i = 0; i < 5; i++) s = C.mvLigne(s, k, 'moins', nul, P, B); assert.ok(C.mvLgLien(k, s).long - C.mvLgDist(k, s, P, B) < .2, dit + ' : reste du mou'); if (fixe) s = C.mvLigne(s, k, 'fixer', nul, P, B); }
    for (let t = 0; t < 1500 && C.mvAuQuai(s, P, B) > 1.1; t++) s = C.mvTour(s, ar, P, .02, C.MV_REG, B);
    assert.ok(C.mvAuQuai(s, P, B) <= 1.1, dit + ' : bloqué à ' + C.mvAuQuai(s, P, B)); for (const k of pd) assert.ok(!C.mvLgMolle(k, s, P, B), dit + ' : molle à quai'); }
});

test('U4851 la jambe : arrêté et collé, on s’écarte sans faute, dans tous les niveaux à voisins, pare-battages ou non, trois bateaux (#637)', () => {
  const nul = { l: 0, r: 0, barre: 0, etr: 0 };
  for (const niv of C.MV_NIVEAUX.filter(n => !n.mouil && n.but.type !== 'port')) for (const B of C.MV_BATEAUX) for (const cote of [-1, 1]) for (const pare of [true, false]) { const P = C.mvPartie(niv), v = P.voisins.filter(v => Math.sign(v.x - P.place) === cote).sort((a, b) => Math.abs(a.x - P.place) - Math.abs(b.x - P.place))[0]; if (!v) continue;
    const dit = [niv.id, B.id, cote, pare].join(' ');
    let s = { ...C.mvDepart(P, B), x: v.x - cote * (v.large / 2 + B.large / 2 + .02), y: P.q - B.long / 2 - 2.5, h: 0, u: 0, v: 0, r: 0, pb: { bab: pare, tri: pare, ar: pare } };
    for (let i = 0; i < 100; i++) s = C.mvTour({ ...s, chocs: 0 }, nul, P, .02, C.MV_REG, B); const c0 = s.chocs, x0 = s.x; s = { ...s, immune: 0 };
    const r = C.mvPousser(s, P, B); assert.equal(r.s.chocs, c0, dit + ' : faute à l’arrêt'); assert.ok(r.s.pousse, dit + ' : ' + r.msg); s = r.s; let max = 0; for (let i = 0; i < 170; i++) { s = C.mvTour(s, nul, P, .02, C.MV_REG, B); max = Math.max(max, Math.abs(s.x - x0)); }
    assert.ok(max > (P.env.vent || P.env.courant ? .5 : .8) && max < 1.6, dit + ' : écart de ' + max.toFixed(2) + ' m'); assert.equal(s.chocs, c0, dit + ' : pousser compté comme un choc'); }
});
test('U4852 la jambe : le quai se repousse aussi ; hors de portée, la distance est dite, sans faute ; coincé des deux bords, c’est dit (#637)', () => {
  const [cata] = C.MV_BATEAUX; let { P, s } = mvQuai('tenir-une', cata, .05); assert.equal(C.mvAppui(s, P, cata).nom, 'Quai'); const y = s.y; let r = C.mvPousser(s, P, cata, {}); assert.match(r.msg, /^Quai repoussé/); s = r.s; for (let i = 0; i < 200; i++) s = C.mvTour(s, {}, P, .02, C.MV_REG, cata, {}); for (let i = 0; i < 500; i++) s = C.mvTour(s, {}, P, .02, C.MV_REG, cata, {}); assert.ok(y - s.y > .6 && y - s.y < 1.6, 'quai : ' + (y - s.y)); assert.equal(s.chocs, 0);
  ({ P, s } = mvQuai('pareb-entrer', cata, 2.5)); r = C.mvPousser(s, P, cata, {}); assert.match(r.msg, /^Voisin à 2,\d m : la jambe porte à 1,20 m\.$/); assert.equal(r.s.chocs, 0); assert.ok(!r.s.pousse);
  const serre = { ...P, voisins: P.voisins.map(v => ({ ...v, coins: v.coins.map(([x, y]) => [x + Math.sign(P.place - v.x) * 2.2, y]) })) }; r = C.mvPousser(s, serre, cata, {}); assert.match(r.msg, /Pas la place/); assert.ok(!r.s.pousse);
});
test('U4853 « Pendille avec courant » : la consigne suivie mène à la réussite, même plaqué contre le voisin, sans jamais demander la jambe trop tôt, trois bateaux (#633)', () => {
  const juge = (B, dit, depuis, court) => { const { s, vu } = mvSuit('pendille-courant', B, null, depuis); if (!court) assert.equal(s.fin, 'ok', B.id + dit + ' : ' + (s.fin || 'pas fini') + ' ' + s.raison + ' ' + vu.slice(-4).join(' / ')); assert.doesNotMatch(s.raison || '', /jambe/, B.id + dit); };
  for (const B of C.MV_BATEAUX) { juge(B, ''); for (const recul of [1.2, 2.5, 4]) for (const dx of [-1.5, 0, 1.5]) for (const h of [0, 348]) juge(B, ' ' + [recul, dx, h], P => ({ x: P.place + dx, y: P.q - B.long / 2 - recul, h, u: 0, v: 0, pb: { bab: true, tri: true, ar: true } }), /* emporté de côté avant la première amarre, il faut se représenter, et ce barreur ne sait pas : on vérifie alors seulement la jambe */ recul === 4 && (dx > 0 || !!B.safran)); }
});
test('U4854 bloqué contre un obstacle, moteur au ralenti ou vent de côté sans pare-battage : immobile, aucune faute (#637)', () => {
  for (const B of C.MV_BATEAUX) {
    const essai = (id, e, cmd, pare) => { const P = C.mvPartie(mvNiv(id), () => .1); let s = { ...C.mvDepart(P, B), u: 0, v: 0, r: 0, annonce: true, pb: { bab: pare, tri: pare, ar: pare }, ...e(P) }; for (let i = 0; i < 1500; i++) s = C.mvTour(s, cmd, P, .02, C.MV_REG, B); assert.equal(s.chocs, 0, [id, B.id, s.raison].join(' ')); assert.equal(s.fin, '', id); };
    essai('amarre-une', P => { const v = P.voisins[P.voisins.length - 1]; return { x: v.x - v.large / 2 - B.long / 2 - .1, y: v.y, h: 90 }; }, { l: .25, r: .25 }, true);
    essai('amarre-vent', P => { const v = P.voisins.find(v => v.x > P.place); return { x: v.x - v.large / 2 - B.large / 2 - .02, y: P.q - B.long / 2 - 2, h: 0 }; }, {}, false);
  }
});
test('U4855 la jambe ne pardonne rien : moteurs à fond pendant la poussée, le quai heurté est une faute (#637)', () => {
  for (const B of C.MV_BATEAUX) { const P = C.mvPartie(mvNiv('pareb-entrer')), v = P.voisins.find(v => v.x > P.place); let s = { ...C.mvDepart(P, B), x: v.x - v.large / 2 - B.large / 2 - .05, y: P.q - B.long / 2 - 2.5, h: 0, u: 0, v: 0, r: 0, pb: { bab: true, tri: true, ar: true } };
    s = C.mvPousser(s, P, B).s; assert.ok(s.pousse); for (let i = 0; i < 400 && !s.chocs; i++) s = C.mvTour(s, { l: -1, r: -1 }, P, .02, C.MV_REG, B); assert.equal(s.chocs, 1, B.id); }
});

/* ---------- importer un voyage à venir (#572) ---------- fonctions pures de v3/voyage-avenir.js ; voyage inventé */
const VAV = (() => { const lire = f => fs.readFileSync(path.join(__dirname, '..', 'v3', f), 'utf8'), choix = lire('tot/choix.js'), creer = lire('second-creer.js'), avenir = lire('voyage-avenir.js'), b = { Intl };
  vm.createContext(b); vm.runInContext(lire('contenu-format.js') + lire('voyage-format.js') + choix.slice(choix.indexOf('\nfunction coResume'), choix.indexOf('/* le même résumé')) +
    creer.slice(creer.indexOf('const CNZ='), creer.indexOf('\nfunction neBrouillon')).replace(/\nconst NE=[^\n]*/g, '') + avenir.slice(0, avenir.indexOf('/* ---------- aperçu')) + ';globalThis.R={vavPrepare,vavAVenir,vavTexte,vavLignes,cvNeuf,cvCtxLibre,voyFiltrer}', b); return b.R; })();
const vaFichier = (o = {}) => VAV.voyFiltrer({ format: 1, voyage: { cle: 'essai', titre: 'Tour inventé', debut: '2031-05-30', fin: '2031-06-02', ...o.voyage },
  lieux: { port: { nom: 'Port Inventé, Pays', a: 41.9, o: 8.7, type: 'port' }, anse: { nom: 'Anse', a: 42.1, o: 8.6, type: 'mouillage' }, crique: { nom: 'Crique', a: 42.0, o: 8.65, type: 'mouillage' }, tour: { nom: 'Tour', a: 42.11, o: 8.61, type: 'site' }, seul: { a: 40, o: 8, type: 'port' }, ...o.lieux },
  jours: { '2031-05-30': { note: 'Courses [[secrètes]].', etapes: [{ id: 'a', lieu: 'port', type: 'depart', h: '14:00' }, { id: 'b', lieu: 'anse', type: 'nuit', h: '18:00', note: 'x'.repeat(600) }] }, '2031-05-31': { titre: 'Vers la tour', etapes: [{ id: 'c', lieu: 'crique', type: 'bain' }, { id: 'd', lieu: 'tour', type: 'passage' }, { id: 'e', lieu: 'port', type: 'port' }] }, ...o.jours } }).v;
test('U5721 fichier à venir : escales, nuits, visite, base, horaires, rien de perdu dans les longues notes (#572)', () => {
  const r = VAV.vavPrepare(vaFichier(), { voy: 'vinvente' }); assert.ok(r.f, r.dit);
  const c = plain(r.c), type = Object.fromEntries(c.stops.map(s => [s.id, s.type]));
  assert.deepEqual(type, { port: 'base', anse: 'nuit', crique: 'bain' }); assert.deepEqual(c.pois.map(p => [p.id, p.type, p.near]), [['tour', 'visite', 'anse']]);
  assert.equal(c.voyage.roles.base, 'port'); assert.equal(r.f.depart, '2031-05-30T14:00'); assert.equal(r.f.retour, '2031-06-02T18:00'); assert.equal(r.f.fuseau, 'Europe/Paris');
  assert.deepEqual(c.jours.map(j => j.stops), [['port', 'anse'], ['crique', 'port'], [], ['port']]); assert.deepEqual(c.jours.map(j => j.night), ['anse', 'port', 'port', null], 'la nuit que l’appli recalculera ; dernier matin sans nuit'); assert.deepEqual(c.jours[1].seq, ['crique', 'tour', 'port'], 'la visite garde sa place'); assert.equal(c.jours[1].t, 'Vers la tour');
  assert.ok(c.jours[0].horaires.every(h => h.x.length <= 300)); assert.equal(c.jours[0].horaires.map(h => h.x).join('').split('x').length - 1, 600); assert.ok(!JSON.stringify(c).includes('[['));
  assert.equal(r.infos.inutiles, 1); assert.equal(r.infos.visites, 1);
  assert.ok(VAV.cvNeuf(r.c, VAV.cvCtxLibre({ voy: 'vinvente', c: r.c }), 1, 'revisiona1').doc);
});
test('U5722 fichier à venir : refus dits, et ce qui est « à venir » (#572)', () => {
  const dit = o => VAV.vavPrepare(vaFichier(o), { voy: 'vinvente' }).dit;
  assert.match(dit({ voyage: { fin: '2031-05-30' } }), /deux jours/); assert.match(dit({ voyage: { fin: '2031-07-15' } }), /40 au plus/);
  assert.match(dit({ lieux: { port: { nom: 'P', a: 1, o: 1, type: 'site' }, anse: { nom: 'A', a: 1, o: 1, type: 'ville' }, crique: { nom: 'C', a: 1, o: 1, type: 'site' } } }), /Aucun port/);
  const lieux = {}, etapes = []; for (let i = 0; i < 13; i++) { lieux['l' + i] = { a: 42, o: 8 + i / 100, type: 'mouillage' }; etapes.push({ id: 'z' + i, lieu: 'l' + i, type: 'bain' }); }
  assert.match(dit({ lieux, jours: { '2031-06-01': { etapes } } }), /12 escales/);
  const v = vaFichier(); assert.equal(VAV.vavAVenir(v, Date.parse('2031-06-02T12:00:00Z')), true); assert.equal(VAV.vavAVenir(v, Date.parse('2031-06-03T12:00:00Z')), false);
  assert.equal(VAV.vavTexte('ab😀', 3), 'ab'); assert.deepEqual(plain(VAV.vavLignes('un deux trois', 8)), ['un deux', 'trois']);
});
test('U5723 loin des côtes connues : la position est dite hors du cadre (#572)', () => {
  const G = { la0: 41, lo0: 7, dla: .01, dlo: .01, h: 200, w: 300 };
  assert.equal(C.horsGrille(G, { la: 42, lo: 8 }), false); for (const o of [{ la: 43.1, lo: 8 }, { la: 40.9, lo: 8 }, { la: 42, lo: 10.1 }, { la: 42, lo: 6.9 }]) assert.equal(C.horsGrille(G, o), true);
});
test('U5724 le lieu quitté ne compte pas pour la nuit ; le brouillon d’un import est masqué (#572)', () => {
  const v = vaFichier({ jours: { '2031-05-31': { etapes: [{ id: 'f', lieu: 'anse', type: 'depart' }, { id: 'g', lieu: 'port', type: 'nuit' }] } } }), c = plain(VAV.vavPrepare(v, { voy: 'vinvente' }).c);
  assert.deepEqual(c.jours[1].stops, ['port']); assert.equal(c.jours[1].night, 'port');
  for (const f of ['tot/choix.js', 'tot/secours.js']) assert.ok(fs.readFileSync(path.join(__dirname, '..', 'v3', f), 'utf8').includes('ion27:voyimp'), f);
  const G = [[42.68, 9.3], [41.3, 9.2], [42.63, 8.94]]; assert.equal(C.grandDetour(G), true); assert.equal(C.grandDetour([[42.68, 9.3], [42.75, 9.1], [42.63, 8.94]]), false);
});

test('U414 zoom de la carte : la largeur est bornée avant de placer la vue (#414)', () => {
  // sous la borne : le point visé reste sous le doigt
  assert.deepEqual(plain(C.vueZoom(50, 80, 100, 200, 400, 40, 2, 120)), { x: 40, y: 60, w: 40 });
  // au dézoom maximal, demander toujours plus large ne déplace plus rien
  const a = plain(C.vueZoom(50, 80, 100, 200, 400, 120, 2, 120));
  assert.deepEqual(plain(C.vueZoom(50, 80, 100, 200, 400, 900, 2, 120)), a);
  // de même au zoom maximal
  assert.deepEqual(plain(C.vueZoom(50, 80, 100, 200, 400, 0.01, 2, 120)), plain(C.vueZoom(50, 80, 100, 200, 400, 2, 2, 120)));
});

test('U6470 carré autour d’un point : le rayon en milles, élargi en longitude', () => {
  const [o, n, e, s] = C.boiteAutour(38.45, 20.70, 3).split(',').map(Number);
  assert.ok(Math.abs(n - 38.50) < 1e-3 && Math.abs(s - 38.40) < 1e-3, 'latitude : ' + n + ' ' + s);
  assert.ok(Math.abs((e - o) / 2 - 0.05 / Math.cos(38.45 * Math.PI / 180)) < 1e-3, 'longitude : ' + (e - o));
  assert.ok(C.distNm([38.45, 20.70], [38.45, e]) >= 2.99, 'bord est à moins de 3 MN');
});

test('U6481 mention hors ligne : aujourd\'hui, hier, jour de la semaine puis date ; rien si rien reçu (#648)', () => {
  const t = new Date(2027, 7, 24, 21, 40).getTime(), m = (j, h = 22) => C.mentionHorsLigne(t, new Date(2027, 7, 24 + j, h, 0).getTime());
  assert.equal(m(0), 'Hors ligne · programme d\'aujourd\'hui 21 h 40');
  assert.equal(m(1, 0), 'Hors ligne · programme d\'hier 21 h 40');
  assert.equal(m(3), 'Hors ligne · programme de mardi 21 h 40');
  assert.equal(m(6), 'Hors ligne · programme de mardi 21 h 40');
  assert.equal(m(7), 'Hors ligne · programme du 24 août 21 h 40');
  for (const rien of [0, undefined, null]) assert.equal(C.mentionHorsLigne(rien, t), '');
});

/* ---------- nouveaux inscrits (#636) ---------- */
test('U6360 nouveau à bord : rien à la première lecture, ensuite les seuls pas encore vus, jamais le skipper (#636)', () => {
  const F = [{ id: 'moi', a: 's@example.com', n: 'Skip' }, { id: 'a', a: 'a@example.com', n: 'Ana' }];
  assert.deepEqual(plain(C.nouveauxInscrits(F, null, 'moi')), { neufs: [], vus: ['a'] });
  const plus = F.concat({ id: 'b', a: 'b@example.com', n: '' });
  assert.deepEqual(plain(C.nouveauxInscrits(plus, ['a'], 'moi')), { neufs: [{ id: 'b', a: 'b@example.com', n: '' }], vus: ['a'] });
  assert.deepEqual(plain(C.nouveauxInscrits(plus, ['a', 'b'], 'moi').neufs), []); assert.deepEqual(plain(C.nouveauxInscrits(null, [], 'moi').neufs), []);
});
test('U6361 robot des inscrits : prénom seul et nettoyé, une annonce par adresse, prénom attendu un quart d’heure (#636)', () => {
  assert.equal(BK.prenomSur('@francaron-arch [clic](http://x.y) #3\n**Zoé**'), 'francaron-arch clic http'); assert.equal(BK.prenomSur('Anne-Lise d’Été'), 'Anne-Lise d’Été'); assert.equal(BK.prenomSur('jean.dupont@gmail.com'), ''); assert.equal(BK.prenomSur('𝓜'.repeat(30)), '𝓜'.repeat(24)); assert.equal(BK.prenomSur(12), '');
  const now = 1e12, f = (a, n, at = 0, k = 'voy') => ({ k, a, n, at });
  const r = BK.inscritsNeufs([f('a@example.com', 'Ana'), f('b@example.com', '', now - 6e4), f('c@example.com', '')], [], now);
  assert.deepEqual(r.neufs, ['Ana', '']); assert.equal(r.vus.length, 2); assert.ok(!/example|voy|Ana/.test(r.vus.join()));
  assert.deepEqual(BK.inscritsNeufs([f('a@example.com', 'Ana'), f('b@example.com', 'Bo', now - 6e4)], r.vus, now).neufs, ['Bo']);
  assert.deepEqual(BK.inscritsNeufs([f('a@example.com', 'Ana', 0, 'autre')], r.vus, now).neufs, ['Ana']); // autre croisière : annoncé
  assert.equal(BK.motInscrits([], false, 'x'), null);
  const m = BK.motInscrits(['Ana', ''], false, 'skip'); assert.equal(m.title, 'Ana et quelqu’un sans prénom viennent de s’inscrire sur Kairos'); assert.ok(m.body.startsWith('@skip\n') && /se sont inscrits/.test(m.body));
  assert.match(BK.motInscrits([], true, 'skip').body, /Premier passage : personne/); assert.match(BK.motInscrits(['Ana'], false, 'skip').body, /Ana s’est inscrit avec Google/);
  // titre du mail : le prénom d'abord, car GitHub met déjà le nom du dépôt devant
  const titre = n => BK.motInscrits(n, false, 'skip').title;
  assert.equal(titre(['Ana']), 'Ana vient de s’inscrire sur Kairos'); assert.equal(titre(['']), 'Quelqu’un sans prénom vient de s’inscrire sur Kairos');
  assert.equal(titre(['Ana', 'Bo', 'Zoé']), 'Ana, Bo et Zoé viennent de s’inscrire sur Kairos');
  assert.match(titre(['A', 'B', 'C', 'D']), /^A, B, C et D viennent/); assert.match(titre(['A', 'B', 'C', 'D', 'E']), /^A et 4 autres viennent/);
  assert.match(titre(Array(40).fill('Maximilienne')), /^Maximilienne et 39 autres viennent de s’inscrire sur Kairos$/);
});

test('U635 : bandeau d’installation, montré tant que l’appli n’est pas installée, jamais en démo, en visiteur ni après la croix (#635)', () => {
  const base = { installee: false, demo: false, visiteur: false, ferme: undefined };
  assert.equal(C.bandeauInstall(base), true);
  for (const autre of [{ installee: true }, { demo: true }, { visiteur: true }, { ferme: true }]) assert.equal(C.bandeauInstall({ ...base, ...autre }), false);
});

test('U654 badges des nœuds et ronds des manœuvres (#654)', () => {
  assert.deepEqual(plain(C.NDS.map(n => n.id)), ['nd-huit', 'nd-chaise', 'nd-cabestan']);
  assert.ok(C.NDS.every(n => n.icone && n.nom));
  assert.equal(C.noGagne('huit', true, false, 1), 'nd-huit');
  assert.equal(C.noGagne('huit', true, false, 2), null);
  assert.equal(C.noGagne('huit', false, false, 0), null);
  assert.equal(C.noGagne('huit', true, true, 0), null);
  /* les quatre ronds couvrent les huit familles, une fois chacune */
  const familles = [...new Set(C.MV_NIVEAUX.map(n => n.groupe))];
  assert.deepEqual(plain(C.MV_RONDS.flatMap(r => r.familles)).sort(), [...familles].sort());
  const F = familles.map(nom => ({ nom, fini: nom === 'Prise en main' || nom === 'Tenir et pivoter' || nom === 'Pendilles' }));
  assert.deepEqual(plain(C.mvRonds(F).map(r => r.fini)), [true, false, false, false]);
});

test('U666 : lien Google Maps d\'un lieu trouvé (adresse, sinon le point), ancien lien réparé, étiquettes sans recouvrement (#666)', () => {
  const B = 'https://www.google.com/maps/search/?api=1&query=';
  const adr = C.adresseDe({ road: 'Rue des Essais', town: 'Port Inventé', postcode: '29000', country: 'France' });
  assert.equal(C.gmapsLieu('Chez Nous', adr, 47.51234, -3.12345), B + encodeURIComponent('Chez Nous, Rue des Essais, 29000 Port Inventé, France'));
  assert.equal(C.adresseDe({ town: 'Kioni' }), ''); assert.equal(C.adresseDe({ road: 'Quai' }), ''); assert.equal(C.adresseDe(undefined), '');
  assert.equal(C.gmapsLieu('Chez Nous', '', 47.51234, -3.12345), B + '47.51234,-3.12345');
  const vieux = B + encodeURIComponent('Chez Nous @47.51234,-3.12345');
  assert.equal(C.gmapsRepare(vieux), B + '47.51234,-3.12345');
  for (const u of ['', 'https://exemple.fr/@1,2', B + 'Kioni%2C%20Ithaque', B + '%E0%A4%A']) assert.equal(C.gmapsRepare(u), u);
  assert.equal(C.cleanIdeas([{ id: 'a', t: 'x', url: vieux }])[0].url, B + '47.51234,-3.12345');
  /* dessous, dessus, à droite, à gauche, sinon rien : jamais sur un numéro ni sur une autre étiquette */
  const pts = [[100, 100], [100, 118], [110, 100]], pris = pts.map(([x, y]) => ({ x, y, w: 22, h: 22 })), Y = C.placeEtiquettes(pts, pris);
  Y.forEach(c => { if (c) pris.forEach(b => assert.ok(Math.abs(b.x - c[0]) >= (54 + b.w) / 2 || Math.abs(b.y - c[1]) >= (21 + b.h) / 2)); });
  assert.deepEqual(plain(C.placeEtiquettes([[0, 0], [200, 0], [0, 0], [0, 0], [0, 0], [0, 0]], [])), [[0, 22], [200, 22], [0, -22], [39, 0], [-39, 0], null]);
});
test('U528 : le mot cherché ne remplace pas le nom d\'une idée quand la recherche n\'a pas répondu (#528)', () => {
  const m = C.motRemplaceNom, x = (e = {}) => ({ q: 'kioni', busy: false, err: '', part: false, ...e });
  for (const e of [{ busy: true }, { err: 'Recherche impossible' }, { part: true }]) {
    assert.equal(m('Glace', 'kioni', x(e)), false, JSON.stringify(e));
    assert.equal(m('Glace', 'kioni', x(e), true), true, '« quand même »');
    assert.equal(m('', 'kioni', x(e)), true, 'idée sans nom');
    assert.equal(m('Glace', 'autre mot', x(e)), true, 'autre mot tapé depuis');
  }
  assert.equal(m('Glace', 'kioni', x()), true, 'introuvable (#647)');
  assert.equal(m('Glace', '', x({ err: 'x' })), false, 'champ vide');
  const long = 'a'.repeat(69) + ' bcd';
  assert.equal(m('Glace', long.slice(0, 70), x({ q: long, err: 'x' })), false, 'plus de 70 signes, le 70e étant une espace');
});
test('U668 : type d\'un nouveau spot d\'après le lieu choisi (#668)', () => {
  for (const [r, t] of [[{ port: true, cat: 'autre' }, 'port'], [{ cat: 'mouillage' }, 'nuit'], [{ cat: 'plage' }, 'bain'], [{ cat: 'bar' }, 'resto'], [{ cat: 'visite' }, 'visite'], [{ cat: 'autre', commerce: true }, 'visite'], [{ cat: 'autre' }, 'nuit']])
    assert.equal(C.typeSpot(r), t, JSON.stringify(r));
});

test('U445 : la page de démo dit son encodage dans les 1024 premiers octets (#445)', () => {
  const debut = fs.readFileSync(path.join(__dirname, '..', '..', 'demo', 'index.html')).subarray(0, 1024).toString('latin1');
  assert.match(debut, /<meta charset="UTF-8">/);
});

test('U433 remarques parties sans réponse : renvoyées telles quelles, jamais reproposées ; à la main, numéro neuf (#433)', () => {
  const d = { kind: 'souci', t: 'A', page: 'accueil', v: 'v', by: 'paul', at: 1 };
  const f = [{ id: 'x1', t: 'A', a: 0, d }, { id: 'x2', t: 'refusé', a: 1, d }, { id: 'x3', t: 'version d\'avant', a: 0 }, { id: 'x4', t: 'abîmé', a: 0, d: 'zz' }];
  assert.deepEqual(plain(C.retRejeu(f).map(e => e.id)), ['x1']);
  /* avec fiche : repart seul, jamais reproposé ; refusé ou sans fiche : reproposé */
  assert.deepEqual(plain(C.retAProposer(f.slice(0, 3), new Set()).map(e => e.id)), ['x2', 'x3']);
  assert.deepEqual(plain(C.retAProposer(f.slice(0, 3), new Set(['x2', 'x3'])).map(e => e.id)), ['x2']);
  /* la liste rangée sur le téléphone garde la fiche */
  assert.deepEqual(plain(C.retFile(JSON.stringify([f[0]]), null)), [f[0]]);
  /* renvoi à la main : même place dans la liste, numéro neuf ; message neuf : à la suite */
  assert.deepEqual(plain(C.retRemplace(f, 'x2', { id: 'n', t: 'B', a: 0 }).map(e => e.id)), ['x1', 'n', 'x3', 'x4']);
  assert.deepEqual(plain(C.retRemplace(f, '', { id: 'n', t: 'B', a: 0 }).map(e => e.id)), ['x1', 'x2', 'x3', 'x4', 'n']);
});

test('U454 : base sur la carte, légende et filtre (#454)', () => {
  assert.equal(C.baseLegende('Ligia', true), 'Ligia, la base (1re et dernière nuit)');
  assert.equal(C.baseLegende('Procida', false), 'Procida, la base');
  assert.equal(C.baseLegende('', false), 'La base');
  const f = (o, flt) => C.stopSousFiltre(o, flt, 'procida');
  assert.equal(f({ id: 'procida', type: 'nuit' }, 'base'), true, 'la base désignée, au mouillage');
  assert.equal(f({ id: 'procida', type: 'nuit' }, 'nuit'), true, 'elle reste un mouillage de nuit');
  assert.equal(f({ id: 'x', type: 'base' }, 'base'), true);
  assert.equal(f({ id: 'x', type: 'nuit' }, 'base'), false);
  assert.equal(f({ id: 'procida', type: 'nuit' }, 'port'), false);
});

test('U6960 rester une nuit de plus : journée écrite, filtre et retour (#696)', () => {
  const avant = { t: 'Ithaque', tl: [['07:00', 'Rando']], seq: ['gidaki', 'vathy'] };
  const doc = plain(C.resteDoc(avant, 'kioni', 'Kioni', ['rando', 'kioni'], ['gidaki', 'vathy'], 1000));
  assert.deepEqual(doc.seq, ['kioni', 'rando']); assert.deepEqual(doc.horaires, []); assert.equal(doc.t, 'On reste à Kioni');
  /* rien que la base refuse : pas de tableau dans un tableau */
  assert.deepEqual(doc.reste.avant.horaires, [{ h: '07:00', x: 'Rando' }]);
  const lu = C.cleanDays({ mer: doc }).mer;
  assert.ok(C.resteActif(lu), 'le retour est proposé');
  assert.deepEqual(plain(lu.reste.avant), avant);
  assert.ok(C.resteActif({ ...lu, ordre: ['a'], maj: 5 }), 'ranger une idée ne retire pas le retour');
  assert.equal(C.resteActif({ ...lu, seq: ['kioni', 'autre'] }), null, 'journée changée depuis : plus de retour');
  /* journée jamais modifiée : « avant » vide = programme d'origine */
  assert.deepEqual(plain(C.cleanDays({ mer: C.resteDoc(null, 'kioni', 'Kioni', [], [], 1) }).mer.reste.avant), {});
  /* champs piégés retirés */
  const p = plain(C.cleanDays({ mer: { reste: { ou: 'kioni', sig: 's', sortis: ['<b>', 'ok'], avant: { seq: ['x y'], reste: { ou: 'a', sig: 's' } }, x: 1 } } }).mer.reste);
  assert.deepEqual(p.sortis, ['ok']); assert.deepEqual(p.avant, { seq: [] });
  assert.equal(C.cleanDays({ mer: { reste: { ou: '<b>', sig: 's' } } }).mer.reste, undefined);
});

test('U6961 rester une nuit de plus : refus, retour bloqué, option longue, mention sans milles (#696, #698)', () => {
  const J = ['sam', 'dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 's28'], R = { premier: 'sam', dernier: 's28', finNav: 'ven' };
  assert.deepEqual(J.map(d => C.resteRefus(d, J, R)), ['premier', '', '', '', '', '', 'retour', 'premier']);
  const doc = C.cleanDays({ a: C.resteDoc(null, 'kioni', 'Kioni', [], ['gidaki'], 1) }).a;
  assert.equal(C.resteBloque(doc.reste, [['ligia'], ['kioni']]), '');
  assert.equal(C.resteBloque(doc.reste, [['gidaki']]), 'ailleurs');
  assert.equal(C.resteBloque(doc.reste, [], doc), 'suite');
  assert.ok(C.resteCoupeLongue({ jeu: doc }, ['mer', 'jeu', 'ven']));
  /* retouchée depuis : le retour n'est plus proposé, la nuit reste là ; chez les proches seule la date passe */
  const vu = { ...doc, tl: [['10 h', 'Baignade']] }; assert.equal(C.resteActif(vu), null); assert.equal(C.resteDepuis(vu), 1);
  assert.equal(C.resteDepuis({ ...doc, seq: ['vathy'] }), 0); assert.equal(C.resteDepuis(C.cleanDays({ a: { sp: 5 } }).a), 5);
  const pub = JSON.parse(JSON.stringify(C.joursVitrine({ mer: vu, lun: { t: 'Libre' } })));
  assert.equal(pub.mer.sp, 1); assert.ok(!pub.mer.reste && !pub.lun.sp); assert.equal(C.resteDepuis(C.cleanDays(pub).mer), 1); assert.ok(!C.resteCoupeLongue({ lun: doc }, ['mer', 'jeu', 'ven']));
  assert.equal(C.mentionSansMilles('nuit'), "à l'ancre"); assert.equal(C.mentionSansMilles('base'), 'à quai');
});

test('U689 : fiche d\'un nouveau spot complétée : l\'article du lieu, le « sur place » et le crédit de la photo (#689)', () => {
  const L = [{ t: 'Port', note: 'x' }, { t: 'Saint-Essai', note: 'Commune.' }, { t: 'Église Saint-Essai', note: 'Église.' }, { t: 'Saint-Essai (canton)', note: '' }];
  assert.equal(C.articleDuLieu('Plage de Saint-Essai', L).note, 'Commune.');
  assert.equal(C.articleDuLieu('Plage des Dunes', L), null);
  assert.equal(C.articleDuLieu('Aéroport', L), null);
  assert.equal(C.surPlaceTexte([3, 0, 1]), "À environ 1 km, d'après OpenStreetMap : 3 restos, 1 boulangerie.");
  assert.match(C.surPlaceTexte([15, 0, 0]), /au moins 15 restos/);
  assert.equal(C.surPlaceTexte([0, 0, 0]), '');
  assert.equal(C.creditPhoto('', '', 'Anne'), 'Photo : Anne');
  assert.equal(C.creditPhoto('Photo : au coucher du soleil\nPhoto : Anne', 'Anne', 'Marc'), 'Photo : au coucher du soleil\nPhoto : Marc');
  assert.equal(C.creditPhoto('Arriver tôt\nPhoto : Anne', 'Anne', ''), 'Arriver tôt');
});

test('U6850 Manœuvres (#663) : le propulseur tourne le nez de 90° sur place en 4,5 à 7,5 s, du côté demandé, et ne fait plus rien à 3 nœuds', () => {
  const B = C.MV_BATEAUX[1];
  for (const etr of [1, -1]) { let s = { x: 0, y: 0, h: 0, u: 0, v: 0, r: 0 }, t = 0;
    while (t < 20 && Math.abs(((s.h + 180) % 360) - 180) < 90) { s = C.mvPas(s, { etr }, {}, .02, C.MV_REG, B); t += .02; }
    assert.ok(t > 4.5 && t < 7.5, '90° en ' + t.toFixed(1)); assert.ok(etr * s.r > 0, 'mauvais côté'); }
  const vite = { x: 0, y: 0, h: 0, u: 1.6, v: 0, r: 0 };
  assert.equal(C.mvPas(vite, { etr: 1 }, {}, .02, C.MV_REG, B).r, C.mvPas(vite, {}, {}, .02, C.MV_REG, B).r);
});

test('U690 : prénom retrouvé dans un nouveau voyage, sans prendre la fiche d’un homonyme', () => {
  const r = a => plain(C.prenomRetrouve({ crew: [], uid: 'moi', nom: 'Ana', google: false, skipper: false, ...a }));
  const leo = { id: 'leo', name: 'Léo', uids: ['autre'] };
  assert.deepEqual(r({ crew: [{ id: 'x', name: 'Ana B.', uids: ['moi'] }] }), { id: 'x', nom: 'Ana B.' });
  assert.deepEqual(r({ skipper: true }), { inscrire: 'Ana' });
  assert.deepEqual(r({ skipper: true, sur: false }), { propose: 'Ana' });
  assert.deepEqual(r({ google: true, crew: [leo], sur: false }), { propose: 'Ana' });
  assert.deepEqual(r({ google: true }), { propose: 'Ana' }); /* équipage vide, pas créateur : rien d'écrit */
  assert.deepEqual(r({ google: true, crew: [leo] }), { inscrire: 'Ana' });
  assert.deepEqual(r({ crew: [leo] }), { propose: 'Ana' });
  assert.deepEqual(r({ skipper: true, crew: [leo] }), { propose: 'Ana' });
  assert.deepEqual(r({ google: true, crew: [{ id: 'ana', name: 'ANA', uids: ['autre'] }] }), { propose: 'Ana' });
  assert.deepEqual(r({ google: true, nom: '' }), {});
  assert.deepEqual(r({ google: true, crew: [{ id: 'a', name: 'A', uids: ['moi'] }, { id: 'b', name: 'B', uids: ['moi'] }] }), { propose: 'Ana' });

});

test('U691 : météo, le menu « Où » et « pas celle de ta semaine » (#691)', () => {
  const by = { a: { type: 'base', short: 'Base' }, b: { type: 'bain', short: 'Bain' }, c: { type: 'port', short: 'Port' }, r: { type: 'resto', short: 'Resto' } };
  const jours = [{ d: 'Sa 2', stops: ['a', 'b', 'r', 'inconnu'] }, { d: 'Di 3', stops: ['a', 'c'] }];
  assert.deepEqual(plain(C.mtMenu(jours, by, ['nuit', 'port', 'bain', 'base'])), [['a', 'Sa 2 · Base'], ['b', 'Sa 2 · Bain'], ['c', 'Di 3 · Port']]);
  assert.equal(C.mtAvantVoyage('2027-01-01', '2027-01-02'), true);
  assert.equal(C.mtAvantVoyage('2027-01-02', '2027-01-02'), false, 'le premier jour, c\'est sa météo');
  assert.equal(C.mtAvantVoyage('2027-01-03', '2027-01-02'), false);
  assert.equal(C.mtAvantVoyage('2027-01-01', ''), false);
});

test('U692 courants : unité annoncée, jamais de zéro inventé, anciennes prévisions inchangées (#692)', () => {
  const t = ['2027-01-06T09:00', '2027-01-06T10:00'];
  const a = { hourly: { time: t, wind_speed_10m: [10, 12], wind_direction_10m: [270, 260] } };
  const m = (u, v) => ({ hourly_units: { ocean_current_velocity: u }, hourly: { time: t, ocean_current_velocity: v, ocean_current_direction: [90, 100] } });
  const s = C.mtPrevision([{ id: 'a', nom: 'A', la: 1, lo: 2 }], a, m('km/h', [1.852, 3.704]), 5, 'UTC').l[0].j['2027-01-06'][3];
  assert.deepEqual(plain(s.slice(6)), [2, 100], 'le plus fort, en nœuds, vers où il porte');
  assert.equal(C.mtCourants(m('kn', [1.25, null])).size, 1);
  assert.equal(C.mtCourants(m('furlong', [1, 1])).size, 0, 'unité inconnue : rien');
  assert.equal(C.mtCourants({ hourly: { time: t, ocean_current_velocity: [1, 1] } }).size, 0, 'unité absente : rien');
  const sans = C.mtPrevision([{ id: 'a', nom: 'A', la: 1, lo: 2 }], a, m('kn', [null, null]), 5, 'UTC');
  assert.equal(sans.l[0].j['2027-01-06'][3].length, 6); assert.equal(C.mtValide(plain(sans)).l[0].j['2027-01-06'][3].length, 6);
  assert.equal(C.mtACourant(sans.l[0]), false);
  assert.equal('courant' in C.mtPeriode(sans.l[0], [['2027-01-06', 3]]), false);
  const zero = C.mtPrevision([{ id: 'a', nom: 'A', la: 1, lo: 2 }], a, m('kn', [0, 0]), 5, 'UTC');
  assert.deepEqual(plain(C.mtPeriode(zero.l[0], [['2027-01-06', 3]]).courant), { kn: 0, dir: 90 }, 'un courant nul annoncé reste un chiffre');
});
test('U6920 carte du vent : cadre autour des escales, points en mer, une carte par prévision, résumé (#692)', () => {
  const L = [{ la: 49.29, lo: -0.25 }, { la: 49.37, lo: 0.07 }], c = C.mtCadre(L);
  for (const l of L) { const [x, y] = C.mtXY(c, l.la, l.lo); assert.ok(x > 20 && x < 320 && y > 20 && y < 360, x + ' ' + y); }
  const un = C.mtCadre([L[0]]); assert.ok(un.e - un.o >= 0.2 - 1e-9, 'jamais trop près');
  const g = C.mtGrille(L, c); assert.ok(g.pts.length >= 20 && g.pts.length <= 80, String(g.pts.length));
  assert.ok(g.pts.every(p => C.mtDans(c, p.la, p.lo)));
  const a = e => ({ elevation: e, hourly: { time: ['2027-01-06T00:00'], wind_speed_10m: [9], wind_direction_10m: [250] } });
  const pts = [{ la: 1, lo: 1 }, { la: 2, lo: 2 }, { la: 3, lo: 3 }, { la: 4, lo: 4 }];
  assert.equal(C.mtCarte(pts, [a(0), a(0), a(0), a(120)], 1, 'UTC').pts.length, 3, 'les points à terre partent');
  assert.equal(C.mtCarte(pts, [a(0), a(90), a(90), a(120)], 1, 'UTC').pts.length, 4, 'trop peu en mer : tous');
  const k = t => ({ t }), P = [k(5e6), k(4e6)];
  assert.deepEqual(plain(C.mtCartesGarde([k(4e6 + 3000), k(1e6)], k(5e6), P).map(x => x.t)), [5e6, 4e6 + 3000], 'la carte sans prévision part');
  assert.equal(C.mtCarteDe([k(1e6)], k(5e6)), null, 'jamais la carte d\'une autre');
  assert.equal(C.mtResume([[8, 250], [17, 240]]), '8 à 17 nds, d\'ouest-sud-ouest');
  assert.equal(C.mtResume([[8, 0], [8, 180]]), '8 nds, de directions variables');
  assert.equal(C.mtDirMots(45), 'de nord-est');
});

test('U6921 carte du vent : la pointe montre où va le vent ; le courant, donné « vers où », n\'est pas retourné (#692)', () => {
  assert.equal(C.mtCap(0), 180, 'vent du nord : la pointe au sud');
  assert.equal(C.mtCap(270), 90, 'vent d\'ouest : la pointe à l\'est');
  assert.equal(C.mtCap(90, true), 90);
});

test('U6922 houle : la direction de la plus haute est gardée, sur la carte aussi ; une prévision sans direction reste lisible (#692)', () => {
  const time = ['2027-01-02T00:00', '2027-01-02T01:00'];
  const a = { elevation: 0, hourly: { time, wind_speed_10m: [10, 10], wind_direction_10m: [300, 300] } };
  const m = { hourly: { time, wave_height: [0.5, 1.2], wave_direction: [90, 270] } };
  const s = C.mtTranches(a, m)['2027-01-02'][0];
  assert.equal(s[3], 1.2); assert.equal(s[8], 270); assert.equal(s[6], null);
  const p = { f: 1, t: 1, fuseau: 'UTC', l: [{ id: 'x', nom: 'X', p: '', j: { '2027-01-02': [s] } }] };
  assert.equal(C.mtValide(p).l[0].j['2027-01-02'][0][8], 270);
  assert.equal(C.mtPeriode(p.l[0], [['2027-01-02', 0]]).houle, 270);
  const c = C.mtCarte([{ la: 1, lo: 1 }], a, 1, 'UTC', m);
  assert.equal(JSON.stringify(C.mtCarteValide(c).j['2027-01-02'][0][0]), '[10,300,null,null,1.2,270]');
  /* un courant nul reste un courant, même après la direction de la houle */
  const z = C.mtTranches(a, { hourly_units: { ocean_current_velocity: 'kn' }, hourly: { ...m.hourly, ocean_current_velocity: [0, 0], ocean_current_direction: [90, 90] } })['2027-01-02'][0];
  assert.equal(z[6], 0); assert.equal(z[8], 270);
  delete m.hourly.wave_direction;
  assert.equal(C.mtTranches(a, m)['2027-01-02'][0].length, 6);
  assert.equal(C.mtResume([[0.4, 270], [1.2, 270]], 'm'), "0,4 à 1,2 m, d'ouest");
});

test('U575 retirer un voyage du téléphone : ses notes, et la météo sans suffixe s\'il a écrit les notes d\'origine (#575)', () => {
  const K = 'premiervoyage001', B = 'autrevoyage00001', part = (n, origine) => C.noteDuVoyage(n, K, origine);
  assert.ok(part('ion27:sac:' + K) && part('ion27:met:kioni:' + K) && part('ion27:cv:rec_' + K) && part('ion27:cnp:pub-' + K) === false);
  assert.ok(part('ion27:met:kioni', true) && !part('ion27:met:kioni', false));
  assert.ok(!part('ion27:met:kioni:' + B, true) && !part('ion27:sac', true) && !part('ion27:brevet', true), 'autre voyage, ou autre note');
  assert.ok(!part('ion27:retb:' + K) && !part('', true));
});
