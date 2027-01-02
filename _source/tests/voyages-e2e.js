/* Essais d'écran des voyages passés (3.0, tickets 396 à 400), sur la construction de RECETTE, en mode démo,
   avec le voyage inventé de voyage-invente.js. Aucun contenu réel. Les images sont dessinées par le navigateur,
   puis chargées de ce qu'un vrai appareil y met (position, date, tampon caché, octets après la fin) pour
   vérifier que rien de tout cela ne part.
   Lancer : node _source/tests/voyages-e2e.js [E3961]   (construit la recette dans un dossier temporaire et la sert)
   Sommaire : outils (construction, serveur, pages, base en mémoire) · import · lecture · carte · « Mes voyages » · rôles · rien gardé */
/* global VYT */
const puppeteer = require('puppeteer-core');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), cp = require('child_process');
const INV = require('./voyage-invente.js');
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/opt/pw-browsers/chromium', '/usr/bin/chromium'].find(f => fs.existsSync(f));
const SHOTS = process.env.SHOTS || '/tmp/ion27-shots';
const ONLY = process.argv[2] || '';
const ROOT = path.resolve(__dirname, '../..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MOB = { width: 390, height: 844, isMobile: true, hasTouch: true };
const PETIT = { width: 320, height: 568, isMobile: true, hasTouch: true };
const CREW = { fran: { name: 'Skipper', sk: true }, paul: { name: 'Équipier' } };
const SK = { uid: 'u-skipper', google: true, mel: 'skipper@example.com', chef: true };
const DESIGNE = { uid: 'u-designe', google: true, mel: 'designe@example.com', chef: false };
let BASE = '', browser, DIR = '';
function ok(c, msg) { if (!c) throw new Error(msg); }
const assert = (vu, voulu) => ok(JSON.stringify(vu) === JSON.stringify(voulu), JSON.stringify(vu) + ' au lieu de ' + JSON.stringify(voulu));

/* ---------- construction de la recette et serveur ---------- */
function construit() {
  DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'vy-rec-'));
  cp.execFileSync('python3', [path.join(ROOT, '_source/scripts/build_repo.py'), '--recette=' + DIR], { stdio: 'ignore', env: { ...process.env, BUILD: ROOT } });
}
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
function sert() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const f = path.join(DIR, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
      if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(fs.readFileSync(f));
    }).listen(0, '127.0.0.1', () => { BASE = 'http://127.0.0.1:' + s.address().port; res(s); });
  });
}

/* ---------- pages ---------- */
async function page(vp = MOB) {
  const ctx = await browser.createBrowserContext(), p = await ctx.newPage();
  await p.setViewport(vp);
  p.errs = []; p.dehors = []; p.dialogues = [];
  p.on('pageerror', e => p.errs.push('JS : ' + e.message));
  p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/Failed to load resource|@firebase\//.test(t)) p.errs.push('console : ' + t.slice(0, 200)); });
  p.on('dialog', d => { p.dialogues.push(d.message()); d.accept(); });
  await p.setRequestInterception(true);
  p.on('request', r => { const u = r.url(); if (u.startsWith(BASE) || /^(data|blob):/.test(u)) return r.continue(); if (!/fonts\.g/.test(u)) p.dehors.push(u.slice(0, 120)); r.abort(); });
  p.ctx = ctx; return p;
}
/* ouvre la recette en mode démo. moi : identité côté voyages ; graine : état de la base des voyages */
async function ouvre(p, { sk = true, me = 'fran', moi = SK, graine = null, panne = null, k = 'demo', query = '?local', hash = null } = {}) {
  await p.goto('about:blank'); await p.goto(BASE + '/index.html?local#k=none', { waitUntil: 'load' });
  await p.evaluate((k, me, crew) => { localStorage.clear(); localStorage.setItem('ion27:garde:' + k, '1'); localStorage.setItem('ion27db:' + k, JSON.stringify({ crew })); if (me) localStorage.setItem('ion27:me:' + k, me); }, k, me, CREW);
  await p.goto('about:blank');
  if (p.semis) await p.removeScriptToEvaluateOnNewDocument(p.semis);
  p.semis = (await p.evaluateOnNewDocument((moi, graine, panne) => { window.VY_MOI = moi; window.VY_GRAINE = graine; window.VY_PANNE = panne; }, moi, graine, panne)).identifier;
  await p.goto(BASE + '/index.html' + query + '#' + (hash || ('k=' + k + (sk ? '&s=codeskipper123' : ''))), { waitUntil: 'load' });
  await sleep(1500);
}
const vis = (p, s) => p.$eval(s, e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; }).catch(() => false);
const has = (p, s) => p.$(s).then(Boolean);
const txt = (p, s) => p.$eval(s, e => e.innerText.trim()).catch(() => null);
/* #582 : un voyage s'ouvre sur son sommaire ; le geste cherché est sur la page d'une rubrique. On y va par ses vrais boutons. */
const PAGE_DE = { partage: 'acces', qui: 'acces', choix: 'photos', retraits: 'photos', jour: 'jours', exporter: 'gerer', effacer: 'gerer', garder: 'gerer', 'g-ote': 'gerer', 'g-maj': 'gerer', 'g-non': 'gerer', 'g-oui': 'gerer', 'g-rep': 'gerer', alb: 'album' };
async function va(p, page) {
  if (await p.evaluate(() => typeof VYT !== 'undefined' && !!VYT.E.v && ['voyage', 'jour', 'carte', 'bateau', 'qui', 'partage', 'choix', 'retraits'].includes((VYT.haut() || {}).vue) && VYT.sommaire())) {
    const b = await p.$('#vyB .vyrub [data-id="' + page + '"], #vyB [data-vy="ong"][data-id="' + page + '"]'); if (b) { await b.evaluate(e => e.click()); await sleep(350); } }
}
const clic = async (p, s, ms = 350) => { const m = /data-vy="([a-z-]+)"/.exec(s); if (m && PAGE_DE[m[1]] && !(await vis(p, s))) await va(p, PAGE_DE[m[1]]); await p.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('absent : ' + s); e.click(); }, s); await sleep(ms); };
const attend = async (p, f, msg, ms = 20000, ...a) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(f, ...a)) return; await sleep(150); } throw new Error('attendu en vain : ' + msg + await p.evaluate(() => typeof VYT === 'undefined' ? '' : ' (écran ' + JSON.stringify([(VYT.haut() || {}).vue, VYT.E.etat, VYT.E.vEtat, VYT.E.lienE, VYT.E.lien.length, VYT.E.occupe]) + ', ' + location.hash.slice(0, 7) + ')').catch(() => '')); };
const shot = async (p, n) => { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: SHOTS + '/' + n + '.png' }); };
const sansDebord = async (p, ou) => { const o = await p.evaluate(() => { const b = document.getElementById('vyB'); return Math.max(document.documentElement.scrollWidth - innerWidth, b ? b.scrollWidth - b.clientWidth : 0); }); ok(o <= 1, ou + ' : déborde de ' + o + ' px'); };
const retour = async p => { await p.evaluate(() => history.back()); await sleep(600); };
/* d'une page d'un voyage jusqu'à « Mes voyages » : la page, puis le sommaire (#582) */
const aLaListe = async p => { for (let i = 0; i < 4 && await vue(p) !== 'liste'; i++) await retour(p); };
/* l'entrée des voyages : « Mes voyages » dans la barre (#538) ; à défaut, le bouton de l'accueil */
const mesVoyages = async p => { await clic(p, (await vis(p, '#goVoyB')) ? '#goVoyB' : '#goVoy', 700); };
const etat = p => p.evaluate(() => JSON.parse(JSON.stringify(VYT.base()._etat())));
const vue = p => p.evaluate(() => (VYT.haut() || {}).vue || '');

/* ---------- images vraies, chargées comme par un appareil ---------- */
let IMG = null;
async function images() {
  if (IMG) return IMG;
  const p = await page(); await p.goto(BASE + '/index.html?local#k=none', { waitUntil: 'load' });
  const brut = await p.evaluate(async () => { const out = [];
    for (let n = 0; n < 5; n++) { const c = document.createElement('canvas'); c.width = n === 2 ? 900 : 1200; c.height = n === 2 ? 1200 : 900; const g = c.getContext('2d'), d = g.createLinearGradient(0, 0, c.width, c.height);
      d.addColorStop(0, ['#0a3b58', '#14a8bd', '#ff6a3d', '#2a9d8f', '#e9c46a'][n]); d.addColorStop(1, '#f4efe6'); g.fillStyle = d; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#fff'; g.font = '900 160px system-ui'; g.fillText('Essai ' + (n + 1), 80, 300);
      const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); out.push([...new Uint8Array(await b.arrayBuffer())]); }
    return out; });
  await p.ctx.close();
  const seg = (m, d) => Buffer.from([0xFF, m, (d.length + 2) >> 8, (d.length + 2) & 255, ...d]);
  /* ce qu'un appareil ajoute : fiche technique avec position (APP1), tampon de provenance (APP11), commentaire, octets après la fin */
  const charge = b => Buffer.concat([b.subarray(0, 2), seg(0xE1, Buffer.from('Exif\0\0POSITION-SECRETE 39.5N 12.0E 2021:05:10', 'latin1')), seg(0xEB, Buffer.from('JP\0\0TAMPON-CACHE', 'latin1')), seg(0xFE, Buffer.from('COMMENTAIRE-CACHE', 'latin1')), b.subarray(2), Buffer.from('APRES-LA-FIN')]);
  IMG = {}; brut.forEach((o, n) => { IMG['p00' + (n + 1)] = charge(Buffer.from(o)); });
  return IMG;
}
const SECRETS = ['POSITION-SECRETE', 'TAMPON-CACHE', 'COMMENTAIRE-CACHE', 'APRES-LA-FIN', 'Exif'];
async function fichier(nom, v = INV.voyage(), imgs = null, o = {}) { const f = path.join(DIR, '..', path.basename(DIR) + '-' + nom + '.voyage'); fs.writeFileSync(f, INV.paquet(v, imgs || await images(), o)); return f; }
async function choisit(p, f) { const i = await p.$('#vyFichier'); await i.uploadFile(f); }
/* du bouton « Importer un voyage » jusqu'au bilan */
async function importe(p, f) {
  await clic(p, '[data-vy="importer"]'); await choisit(p, f);
  await attend(p, () => VYT.E.imp && VYT.E.imp.etat === 'apercu', 'aperçu');
  await clic(p, '[data-vy="imp-go"]');
}
const fini = (p, e = 'fini') => attend(p, e => VYT.E.imp && VYT.E.imp.etat === e, 'import « ' + e + ' »', 60000, e);

const TESTS = [];
const T = (id, name, fn) => TESTS.push({ id, name, fn });

/* =================== IMPORT (ticket 396) =================== */
T('E3910', 'Import : la réponse d\'une IA collée entre après aperçu, sans photos ; le voyage s\'exporte en texte (#391)', async () => {
  const p = await page(); await ouvre(p); await mesVoyages(p); await clic(p, '[data-vy="importer"]');
  const v = INV.voyage(), rep = 'Voici :\n```json\n' + JSON.stringify({ format: 1, voyage: v.voyage, jours: v.jours, lieux: v.lieux }) + '\n```';
  await p.$eval('#vyColle', (e, t) => { e.value = t; }, rep); await clic(p, '[data-vy="imp-colle"]');
  await attend(p, () => VYT.E.imp && VYT.E.imp.etat === 'apercu', 'aperçu');
  ok(!Object.keys((await etat(p)).voyages).length, 'écrit avant « Importer »'); await sansDebord(p, 'aperçu d\'un texte');
  await clic(p, '[data-vy="imp-go"]'); await fini(p); ok(/Complet/.test(await txt(p, '#vyB')), 'bilan');
  await clic(p, '#vyB [data-vy="ouvrir"]', 800);
  await p.evaluate(() => { window.DL = []; window.confirm = () => true; HTMLAnchorElement.prototype.click = function () { if (this.download) window.DL.push(this.download); }; });
  await clic(p, '#vyB [data-vy="exporter"]'); ok((await p.evaluate(() => window.DL.join())) === 'voyage-pour-ia.txt', 'export sans fichier');
  return p;
});

T('E3961', 'Import : aperçu avant tout envoi, envoi, bilan ; les images parties ne portent ni position, ni tampon, ni octets en trop ; toutes fermées', async () => {
  const p = await page(); await ouvre(p); await mesVoyages(p);
  ok(await vis(p, '[data-vy="importer"]'), 'bouton d\'import absent pour le skipper');
  await clic(p, '[data-vy="importer"]'); await choisit(p, await fichier('complet'));
  await attend(p, () => VYT.E.imp && VYT.E.imp.etat === 'apercu', 'aperçu');
  const ap = await txt(p, '#vyB'); ok(/Îles Inventées/.test(ap) && /5\s*jours/.test(ap) && /9\s*étapes/.test(ap) && /5\s*photos/.test(ap), 'aperçu : ' + ap);
  ok(!Object.keys((await etat(p)).voyages).length, 'écrit avant « Importer »');
  await sansDebord(p, 'aperçu'); await shot(p, 'E3961-apercu');
  await clic(p, '[data-vy="imp-go"]'); await fini(p);
  const bil = await txt(p, '#vyB'); ok(/Complet/.test(bil) && /5\s*photos/.test(bil), 'bilan : ' + bil);
  const E = await etat(p), id = Object.keys(E.voyages)[0], V = E.voyages[id];
  ok(/^rec-[0-9a-f]{20}$/.test(id), 'identifiant : ' + id);
  ok(V.fiche.etat === 'complet' && V.fiche.proprio === SK.uid, 'fiche : ' + JSON.stringify(V.fiche).slice(0, 200));
  ok(!/iles-inventees/.test(JSON.stringify(V.fiche)), 'la clé du fichier est dans la fiche');
  const P = Object.values(V.cols.photos), G = Object.values(V.cols.grandes);
  ok(P.length === 5 && G.length === 5, 'photos : ' + P.length + ' et ' + G.length);
  ok(P.every(x => x.ouverte === false && x.cachee === false), 'une photo n\'est pas fermée');
  for (const x of P.concat(G)) { ok(/^data:image\/jpeg;base64,/.test(x.img), 'pas une image JPEG'); const o = Buffer.from(x.img.split(',')[1], 'base64').toString('latin1');
    for (const s of SECRETS) ok(o.indexOf(s) < 0, 'reste dans l\'image envoyée : ' + s); ok(o.slice(-2) === '\xFF\xD9', 'octets après la fin'); }
  ok(P.every(x => x.img.length <= 16000) && G.every(x => x.img.length <= 300000), 'image trop lourde');
  ok(!SECRETS.some(s => JSON.stringify(E).indexOf(s) >= 0), 'secret ailleurs dans la base');
  await shot(p, 'E3961-bilan'); return p;
});


/* =================== LE BATEAU D'UN VOYAGE PASSÉ (ticket 488) =================== */
async function fichierBateau(nom, o = {}) {
  const im = await images(), ids = ['p001', 'p002', 'p003'];
  const b = { format: 1, nom: o.nom || 'La Bernache', modele: 'Voilier Inventé 37', blocs: [{ b: 'h2', x: 'Voilier Inventé 37 « ' + (o.nom || 'La Bernache') + ' »' }, { b: 'p', x: 'Loué pour l\'essai.' }, { b: 'galerie' },
    { b: 'mesures', l: [{ a: '11 m', x: 'longueur' }] }, { b: 'puces', l: [{ x: '**Total : 1 234 €**' }] }], photos: ids.map((id, n) => ({ id, mot: 'Vue ' + (n + 1), credit: 'Essai' })),
    paquet: ids.map(id => ({ id, octets: im[id].length })) };
  const j = Buffer.from(JSON.stringify(b)), f = path.join(DIR, '..', path.basename(DIR) + '-' + nom + '.bateau');
  fs.writeFileSync(f, Buffer.concat([Buffer.from('BATEAU-PAQUET 1\n' + String(j.length).padStart(10, '0') + '\n'), j, ...ids.map(id => im[id])]));
  return f;
}
const apercuBateau = async (p, f) => { await (await p.$('#btFichier')).uploadFile(f); await attend(p, () => /Aperçu/.test(document.querySelector('#vyB').innerText), 'aperçu du bateau'); };
const pageBateau = p => attend(p, () => !!document.querySelector('#vyB .btpage .specs') && [...document.querySelectorAll('#vyB img[data-bat]')].every(i => i.naturalWidth > 0), 'page du bateau et ses photos');

T('E4880', 'Bateau : ajouté par le skipper après aperçu, photos sans position, en grand puis « retour » ; gardé à la relance du voyage ; remplacé, puis retiré', async () => {
  const p = await page(); await ouvre(p); await mesVoyages(p); const fv = await fichier('bateau'); await importe(p, fv); await fini(p);
  await clic(p, '[data-vy="ouvrir"][data-imp]', 900); await attend(p, () => !!document.querySelector('#vyB [data-vy="bateau"]'), 'bouton du bateau');
  await clic(p, '#vyB [data-vy="bateau"]', 600); await apercuBateau(p, await fichierBateau('un'));
  const id = Object.keys((await etat(p)).voyages)[0]; ok(!(await etat(p)).voyages[id].cols.traces, 'écrit avant « Ajouter »');
  await sansDebord(p, 'aperçu du bateau'); await shot(p, 'E4880-apercu');
  await clic(p, '#vyB [data-vy="bt-go"]', 600); await attend(p, () => /Bateau ajouté/.test(document.querySelector('#vyB').innerText), 'ajouté'); await pageBateau(p);
  let V = (await etat(p)).voyages[id], T = V.cols.traces;
  ok(V.fiche.bat && V.fiche.bat.nom === 'La Bernache' && Object.keys(T).length === 4, 'base : ' + JSON.stringify(V.fiche.bat) + ' ' + Object.keys(T));
  for (const k of Object.keys(T)) if (T[k].img) { const o = Buffer.from(T[k].img.split(',')[1], 'base64').toString('latin1'); for (const x of SECRETS) ok(o.indexOf(x) < 0, 'reste dans l\'image : ' + x); }
  await sansDebord(p, 'bateau'); await shot(p, 'E4880-page');
  await clic(p, '#vyB img[data-bat]', 600); ok(await vis(p, '#vzV'), 'photo en grand absente'); await retour(p);
  ok(!(await has(p, '#vzV')) && await vue(p) === 'bateau', 'retour depuis la photo : ' + await vue(p));
  await retour(p); ok(await vue(p) === 'voyage', 'retour depuis le bateau : ' + await vue(p));
  ok(/La Bernache/.test(await txt(p, '#vyB .vyhero')), 'nom du bateau absent sous le titre');
  /* relance du voyage : le bateau reste */
  await retour(p); await retour(p); await importe(p, fv); await fini(p, 'confirme'); await clic(p, '[data-vy="imp-oui"]'); await fini(p);
  V = (await etat(p)).voyages[id]; ok(V.fiche.bat && V.fiche.bat.nom === 'La Bernache' && Object.keys(V.cols.traces).length === 4, 'bateau perdu à la relance');
  await clic(p, '[data-vy="ouvrir"][data-imp]', 900); await clic(p, '#vyB [data-vy="bateau"]', 600); await pageBateau(p);
  await apercuBateau(p, await fichierBateau('deux', { nom: 'Le Fou' })); ok(/La Bernache.*sera remplacé par.*Le Fou/s.test(await txt(p, '#vyB .btav')), 'ancien et nouveau non nommés');
  await clic(p, '#vyB [data-vy="bt-go"]', 600); await attend(p, () => /Bateau remplacé/.test(document.querySelector('#vyB').innerText), 'remplacé');
  V = (await etat(p)).voyages[id]; ok(V.fiche.bat.nom === 'Le Fou' && Object.keys(V.cols.traces).length === 4, 'anciennes images restées : ' + Object.keys(V.cols.traces));
  await clic(p, '#vyB [data-vy="bt-ote"]', 600); await attend(p, () => /Bateau retiré/.test(document.querySelector('#vyB').innerText), 'retiré');
  V = (await etat(p)).voyages[id]; ok(!V.fiche.bat && !Object.keys(V.cols.traces || {}).length, 'restes : ' + Object.keys(V.cols.traces || {}));
  return p;
});

T('E4881', 'Bateau : envoi coupé puis abandonné sans réseau ; les images parties sont retirées au retour sur la page (#488)', async () => {
  const p = await page(); await ouvre(p); await mesVoyages(p); await importe(p, await fichier('bateau')); await fini(p);
  await clic(p, '[data-vy="ouvrir"][data-imp]', 900); await clic(p, '#vyB [data-vy="bateau"]', 600); await apercuBateau(p, await fichierBateau('un'));
  const id = Object.keys((await etat(p)).voyages)[0];
  /* la base répond à la note et à deux images, puis plus rien : ni écriture ni lecture */
  await p.evaluate(() => { const B = VYT.base(), c = B.corriger, t = B.trace, d = B.dossier; let n = 0; const non = async () => { throw Object.assign(new Error('coupé'), { code: 'unavailable' }); };
    B.corriger = async (...a) => { if (++n <= 3) return c(...a); B.trace = non; B.dossier = non; return non(); }; window.__reseau = () => { B.corriger = c; B.trace = t; B.dossier = d; }; });
  await clic(p, '#vyB [data-vy="bt-go"]', 600); await attend(p, () => /Abandonner/.test(document.querySelector('#vyB').innerText), 'pause');
  await clic(p, '#vyB [data-vy="bt-non"]', 900);
  ok(Object.keys((await etat(p)).voyages[id].cols.traces || {}).length === 2, 'préparation : deux images parties');
  await p.evaluate(() => window.__reseau()); await retour(p); await clic(p, '#vyB [data-vy="bateau"]', 900);
  await attend(p, () => !Object.keys(VYT.base()._etat().voyages[Object.keys(VYT.base()._etat().voyages)[0]].cols.traces || {}).length, 'images retirées au retour');
  const P = (await etat(p)).voyages[id].cols.prive || {}; ok(!Object.keys(P).some(k => /^bateau-/.test(k)), 'note restée : ' + Object.keys(P));
  return p;
});

T('E5820', 'Menu d\'un voyage passé (#582) : sommaire sans onglets, « Le bateau » en un geste, retours nommés ; en grand écran, menu à gauche et les jours d\'abord', async () => {
  const p = await page(); await ouvre(p); await mesVoyages(p); await importe(p, await fichier('menu')); await fini(p); await clic(p, '[data-vy="retour"]', 900); await attend(p, () => !!document.querySelector('#vyB .vyc[data-vy="ouvrir"]'), 'liste');
  await clic(p, '#vyB .vyc[data-vy="ouvrir"]', 900); await attend(p, () => !!document.querySelector('#vyB .vyrub'), 'sommaire');
  ok(!(await has(p, '.vyong')) && await vis(p, '.vysom') && !(await vis(p, '.vysomj')) && !(await vis(p, '#vyM')), 'onglets ou jours sur le sommaire'); await sansDebord(p, 'sommaire');
  await clic(p, '.vyrub [data-vy="bateau"]', 600); ok(await vue(p) === 'bateau' && await txt(p, '#vyP [data-vy="retour"]') === '‹ Le voyage', 'bateau : ' + await vue(p)); await retour(p);
  await clic(p, '.vyrub [data-id="acces"]', 500); ok(await p.$$eval('.vyrubl button', b => b.map(x => x.dataset.vy).join()) === 'qui,partage', 'liste des accès');
  await clic(p, '.vyrubl [data-vy="qui"]', 600); ok(await txt(p, '#vyP [data-vy="retour"]') === '‹ Accès et partage', 'retour : ' + await txt(p, '#vyP [data-vy="retour"]')); await retour(p); await retour(p);
  await clic(p, '.vyjrs', 500); await clic(p, '#vyB .cnjour', 600); ok(await vue(p) === 'jour' && await txt(p, '#vyP [data-vy="retour"]') === '‹ Les jours', 'journée'); await retour(p); await retour(p);
  ok(await has(p, '.vyrub'), 'retour au sommaire');
  await p.setViewport({ width: 320, height: 568, isMobile: true, hasTouch: true }); await sleep(400); await sansDebord(p, 'sommaire 320');
  await p.setViewport({ width: 1280, height: 800, isMobile: true, hasTouch: true }); await sleep(600);
  ok(await vis(p, '#vyM') && await vis(p, '.vysomj') && !(await vis(p, '.vysom')), 'grand écran : menu et jours');
  const bornes = await p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return [r('#vyM').left, r('#vyM').right, r('#vyB').left, r('#vyP').right, innerWidth, r('#goAcc').right]; });
  ok(bornes[0] >= bornes[5] - 1 && bornes[2] >= bornes[1] - 1 && bornes[3] >= bornes[4] - 1, 'recouvrement : ' + bornes);
  await clic(p, '#vyM [data-vy="bateau"]', 600); ok(await vue(p) === 'bateau', 'bateau depuis le menu');
  await clic(p, '#vyM [data-id="meteo"]', 600); ok(await vue(p) === 'voyage' && await p.evaluate(() => { const P = VYT.E.pile; return P.length - 1 - P.findIndex(e => e.vue === 'voyage' && !e.p); }) === 1, 'le menu empile : ' + await p.evaluate(() => VYT.E.pile.map(e => e.vue + (e.p || '')).join()));
  await clic(p, '#vyM [data-vy="mliste"]', 900); ok(await vue(p) === 'liste' && !(await vis(p, '#vyM')), 'retour à la liste');
  return p;
});

/* #587 : à partir de 900 px la croix de « Mes voyages » est là, dans le même coin que « Urgences » */
T('E5870', 'Grand écran : dans un voyage passé, la croix et « Urgences » sont entiers et répondent chacun à leur toucher (#587)', async () => {
  const p = await page(); await ouvre(p); await mesVoyages(p); await importe(p, await fichier('croix')); await fini(p); await clic(p, '[data-vy="ouvrir"][data-imp]', 900);
  /* cinq points de chaque bouton doivent tomber sur lui : posé à côté ne suffit pas s'il reste dessous */
  const libre = (ou) => p.evaluate(() => { const pris = s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); if (!r.width) return s + ' absent';
      const n = [[.5, .5], [.15, .5], [.85, .5], [.5, .15], [.5, .85]].filter(([x, y]) => { const h = document.elementFromPoint(r.x + r.width * x, r.y + r.height * y); return !(h && h.closest(s) === e); }).length; return n ? s + ' couvert sur ' + n + ' points' : ''; };
    return [pris('#vyP [data-vy="fermer"]'), pris('#urgTop')].filter(Boolean).join(', '); }).then(m => ok(!m, ou + ' : ' + m));
  for (const [w, h] of [[1280, 800], [1024, 700], [900, 1200]]) {
    await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true }); await sleep(600); const t = ' ' + w + ' × ' + h;
    await libre('voyage' + t);
    for (const [s, nom] of [['bateau', 'bateau'], ['carte', 'carte'], ['partage', 'Partager']]) {
      const av = await p.evaluate(() => VYT.E.pile.length); await va(p, s === 'partage' ? 'acces' : s);
      if (s === 'partage') await clic(p, '#vyP [data-vy="partage"]', 600); else if (await vue(p) !== s) await clic(p, '#vyP [data-vy="' + s + '"]', 600);
      ok(await vue(p) === s, nom + t + ' : écran ' + await vue(p)); await libre(nom + t);
      for (let i = 0; i < 6 && await p.evaluate(() => VYT.E.pile.length) > av; i++) await retour(p);
    }
  }
  /* les numéros doivent se voir, devant le voyage (ouverts dessous, ils comptaient déjà comme « on ») ; « retour » les ferme d'abord */
  const devant = () => p.evaluate(() => { const e = document.querySelector('#urgP'), r = e.getBoundingClientRect(); if (!e.classList.contains('on') || !r.width) return false;
    const h = document.elementFromPoint(r.x + r.width / 2, Math.min(r.y + 60, innerHeight / 2)); return !!(h && h.closest('#infoP')); });
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true }); await sleep(600); const av = await p.evaluate(() => VYT.E.pile.length);
    await clic(p, '#urgTop', 900); ok(await devant(), '« Urgences » à ' + w + ' : les numéros ne se voient pas');
    await retour(p); await sleep(400);
    ok(!(await devant()) && await p.evaluate(() => VYT.E.pile.length) === av && await vis(p, '#urgTop'), '« retour » à ' + w + ' : on ne retrouve pas le voyage');
  }
  await p.setViewport({ width: 1280, height: 800, isMobile: true, hasTouch: true }); await sleep(600);
  await clic(p, '#vyP [data-vy="fermer"]', 900); ok(!(await vis(p, '#vyP [data-vy="fermer"]')), 'la croix ne ferme pas les voyages');
  /* « Que faire » depuis les urgences d'un voyage : les consignes doivent se voir, pas s'ouvrir derrière */
  for (const [w, h, cible] of [[1280, 800, '#secP'], [390, 844, '#rubB']]) {
    await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true }); await sleep(400);
    await ouvre(p); await mesVoyages(p); await importe(p, await fichier('faire' + w)); await fini(p); await clic(p, '[data-vy="ouvrir"][data-imp]', 900);
    await clic(p, '#urgTop', 900); await clic(p, '#urgP [data-open-sec]', 1500);
    ok(await p.evaluate(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); if (!r.width || !r.height) return false;
      const t = document.elementFromPoint(r.x + r.width / 2, r.y + Math.min(40, r.height / 2)); return !!(t && t.closest(s)); }, cible), '« Que faire » à ' + w + ' : la sécurité ne se voit pas');
  }
  return p;
});

/* #623 : ouverts depuis la croisière (programme, carte), les voyages passés n'avaient pas « Urgences » */
T('E6230', '« Mes voyages » ouvert depuis le programme ou la carte : « Urgences » entier, les numéros devant, « retour » rend le voyage ; rien sur la carte seule ni sur une photo en grand (#623)', async () => {
  const p = await page(); await ouvre(p); await mesVoyages(p); await importe(p, await fichier('urg')); await fini(p);
  await clic(p, '#vyP [data-vy="fermer"]', 900);
  const bouton = () => p.evaluate(() => { const e = document.getElementById('urgTop'), r = e.getBoundingClientRect(); if (!r.width) return 'absent';
    return [[.5, .5], [.15, .5], [.85, .5], [.5, .15], [.5, .85]].every(([x, y]) => document.elementFromPoint(r.x + r.width * x, r.y + r.height * y) === e) && r.right <= innerWidth && r.top >= 0 ? 'entier' : 'couvert'; });
  const devant = () => p.evaluate(() => { const e = document.querySelector('#urgP'), r = e.getBoundingClientRect(); if (!e.classList.contains('on') || !r.width) return false;
    const h = document.elementFromPoint(r.x + r.width / 2, Math.min(r.y + 60, innerHeight / 2)); return !!(h && h.closest('#infoP')); });
  for (const [w, h] of [[390, 844], [320, 568], [1280, 800]]) {
    await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true }); await sleep(600); const t = ' ' + w + ' × ' + h;
    await ouvre(p); await clic(p, '#goProg', 900);
    ok(await bouton() === 'absent' || w >= 1000, 'la carte seule' + t + ' : ' + await bouton());
    await mesVoyages(p); ok(await bouton() === 'entier', 'liste depuis la carte' + t + ' : ' + await bouton());
    await importe(p, await fichier('urg' + w)); await fini(p); await clic(p, '[data-vy="ouvrir"][data-imp]', 900);
    ok(await bouton() === 'entier', 'voyage' + t + ' : ' + await bouton()); await shot(p, 'E6230-' + w);
    const av = await p.evaluate(() => VYT.E.pile.length);
    await clic(p, '#urgTop', 900); ok(await devant(), 'les numéros ne se voient pas' + t);
    await retour(p); await sleep(400);
    ok(!(await devant()) && await p.evaluate(() => VYT.E.pile.length) === av && await bouton() === 'entier', '« retour » : on ne retrouve pas le voyage' + t);
    await va(p, 'jours'); await clic(p, '#vyB [data-vy="jour"]', 600); await clic(p, '#vyB [data-vy="photo"]', 900);
    ok(await vis(p, '#vyZ') && await bouton() === 'absent', 'photo en grand' + t + ' : ' + await bouton());
    await clic(p, '[data-vy="zx"]', 600); ok(await bouton() === 'entier', 'photo fermée' + t + ' : ' + await bouton());
  }
  return p;
});

/* =================== LECTURE (ticket 397) =================== */
T('E5101', 'La barre du bas reste dans « Mes voyages » et dans un voyage passé ; « À venir » en sort vers la croisière (#510, #538)', async () => {
  const p = await page(); await ouvre(p); await mesVoyages(p); await importe(p, await fichier('barre')); await fini(p);
  await clic(p, '[data-vy="ouvrir"][data-imp]', 900);
  ok(await vis(p, '#accB') && await vis(p, '#goAcc'), 'barre absente du voyage passé');
  ok(!(await vis(p, '#voyT')), 'onglets de la croisière à venir dans un voyage passé');
  ok(!(await vis(p, '#vyP [data-vy="fermer"]')), 'croix en double');
  const dessus = await p.$eval('#goAcc', e => { const r = e.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).closest('#goAcc') === e; });
  ok(dessus, 'la barre est recouverte'); await sansDebord(p, 'voyage passé avec la barre');
  await clic(p, '#goAcc', 900);
  ok(!(await p.$eval('#vyP', e => e.classList.contains('on'))), '« À venir » sans effet');
  await mesVoyages(p); await clic(p, '#goAcc', 900);
  ok(!(await p.$eval('#vyP', e => e.classList.contains('on'))) && await p.$eval('#splash', e => !e.classList.contains('off')), '« Accueil » ne ramène pas');
  return p;
});

T('E3971', 'Lecture par le skipper : liste, voyage, journée, photo en grand, puis un « retour » par écran jusqu\'à l\'accueil', async () => {
  const p = await page(); await ouvre(p); await mesVoyages(p); await importe(p, await fichier('lecture')); await fini(p);
  await clic(p, '[data-vy="retour"]', 900); ok(await vue(p) === 'liste', 'pas revenu à la liste : ' + await vue(p));
  await attend(p, () => !!document.querySelector('#vyB .vyc[data-vy="ouvrir"]'), 'voyage dans la liste');
  const li = await txt(p, '#vyB'); ok(/Îles Inventées/.test(li) && /2021/.test(li), 'liste : ' + li);
  await sansDebord(p, 'liste'); await shot(p, 'E3971-liste');
  await clic(p, '#vyB .vyc[data-vy="ouvrir"]', 900); await attend(p, () => (VYT.haut() || {}).vue === 'voyage' && !!document.querySelector('#vyB h2'), 'voyage ouvert');
  const vo = await txt(p, '#vyB'); ok(/Îles Inventées/.test(vo), 'voyage : ' + vo.slice(0, 300));
  await sansDebord(p, 'voyage'); await shot(p, 'E3971-voyage');
  await clic(p, '#vyB .vyjrs', 500); const lj = await txt(p, '#vyB'); ok(/Cinq jours autour/.test(lj), 'les jours : ' + lj.slice(0, 300)); await sansDebord(p, 'les jours'); await shot(p, 'E3971-jours');
  await clic(p, '#vyB [data-vy="jour"]', 600); ok(await vue(p) === 'jour', 'journée non ouverte');
  const jo = await txt(p, '#vyB'); ok(/Port Factice/.test(jo) && /Anse du Leurre/.test(jo), 'journée : ' + jo.slice(0, 300));
  await sansDebord(p, 'journée'); await shot(p, 'E3971-jour');
  await clic(p, '#vyB .vyph', 900); ok(await vis(p, '#vyZ'), 'photo en grand absente');
  await attend(p, () => { const i = document.querySelector('#vyZ img'); return i && i.naturalWidth > 600; }, 'grande image'); await shot(p, 'E3971-photo');
  await retour(p); ok(!(await vis(p, '#vyZ')) && await vue(p) === 'jour', 'retour 1 : ' + await vue(p));
  await retour(p); ok(await vue(p) === 'voyage' && await vis(p, '#vyB .cnjour'), 'retour 2 : ' + await vue(p));
  await retour(p); ok(await vis(p, '#vyB .vyrub'), 'retour au sommaire');
  await retour(p); ok(await vue(p) === 'liste', 'retour 3 : ' + await vue(p));
  await retour(p); ok(!(await p.$eval('#vyP', e => e.classList.contains('on'))), 'retour 4 : panneau encore ouvert');
  ok(await vis(p, '#goB') && await vis(p, '#goVoyB'), 'accueil non revenu'); return p;
});
T('E3983', 'Carte : chaque numéro est au bout du trait de son lieu (dessin simple) ; sur le fond détaillé, une pastille est accrochée au coin de la carte, pas rangée dessous (#463)', async () => {
  const p = await page(); await ouvre(p); await mesVoyages(p); await importe(p, await fichier('pastilles')); await fini(p);
  await clic(p, '[data-vy="ouvrir"][data-imp]', 900); await attend(p, () => (VYT.haut() || {}).vue === 'voyage' && !!document.querySelector('#vyB h2'), 'voyage ouvert');
  await clic(p, '#vyB .vyrub [data-id="meteo"]', 500);
  /* dessin simple, dans la page puis en grand : les bouts de chaque trait tombent sur une pastille */
  const bouts = () => p.evaluate(() => [...document.querySelectorAll('#vyB svg.vymap')].map(svg => { const C = [...svg.querySelectorAll('.vypt circle:not(.vyzone)')].map(c => [+c.getAttribute('cx'), +c.getAttribute('cy')]);
    const T = [...svg.querySelectorAll('polyline.vyt')].map(l => l.getAttribute('points').trim().split(/\s+/).map(q => q.split(',').map(Number))), loin = q => Math.min(...C.map(c => Math.hypot(c[0] - q[0], c[1] - q[1])));
    return { points: C.length, traits: T.length, pire: Math.max(0, ...T.flatMap(t => [loin(t[0]), loin(t[t.length - 1])])) }; }));
  const mini = await bouts(); ok(mini.length === 1 && mini[0].points >= 2 && mini[0].traits >= 1 && mini[0].pire < 1, 'carte dans la page : ' + JSON.stringify(mini));
  await retour(p); await clic(p, '#vyB .vyrub [data-vy="carte"]', 900); const gr = await bouts(); ok(gr.length === 1 && gr[0].points >= 2 && gr[0].pire < 1, 'grande carte : ' + JSON.stringify(gr));
  /* fond détaillé : il ne se charge pas dans cet essai (ni réseau ni carte 3D). On pose donc des pastilles comme le fait le moteur
     (classe et décalage) et on vérifie qu'elles partent toutes du coin de la carte : sans la règle, elles se suivaient sous la carte */
  const mk = await p.evaluate(() => { const f = document.querySelector('#vyFond'), c = f.getBoundingClientRect(), P = [[40, 30], [120, 90], [200, 150]];
    const B = P.map(q => { const b = document.createElement('button'); b.className = 'vymk maplibregl-marker'; b.style.transform = 'translate(' + q[0] + 'px,' + q[1] + 'px)'; f.appendChild(b); return b; });
    const r = B.map((b, i) => { const k = b.getBoundingClientRect(); return [Math.round(k.left - c.left - P[i][0]), Math.round(k.top - c.top - P[i][1])]; }); B.forEach(b => b.remove());
    const cv = document.createElement('canvas'); cv.className = 'maplibregl-canvas'; f.appendChild(cv); const pos = getComputedStyle(cv).position; cv.remove(); return { r, pos, deb: getComputedStyle(f).overflow }; });
  ok(mk.r.every(e => e[0] === 0 && e[1] === 0), 'pastilles du fond détaillé décalées : ' + JSON.stringify(mk.r)); ok(mk.pos === 'absolute' && mk.deb === 'hidden', 'fond : ' + mk.pos + ' ' + mk.deb); return p;
});
T('E3981', 'Carte d\'un voyage : tracé, points numérotés, légende, liste des étapes ; toucher un point montre l\'étape', async () => {
  const p = await page(); await ouvre(p); await mesVoyages(p); await importe(p, await fichier('carte')); await fini(p);
  await clic(p, '[data-vy="ouvrir"]', 900); await attend(p, () => (VYT.haut() || {}).vue === 'voyage' && !!document.querySelector('#vyB [data-vy="carte"]'), 'voyage ouvert');
  await clic(p, '#vyB [data-vy="carte"]', 900); ok(await vue(p) === 'carte', 'carte non ouverte');
  ok(await vis(p, '#vyB svg.vymap'), 'carte simple absente'); await sansDebord(p, 'carte'); await shot(p, 'E3981-carte');
  return p;
});

/* ---------- un voyage déjà entré, pour les essais de lecture : importé une fois par le skipper, puis repris comme état de départ ---------- */
let GRAINE = null;
async function graine() {
  if (!GRAINE) { const p = await page(); await ouvre(p); await mesVoyages(p); await importe(p, await fichier('graine')); await fini(p); GRAINE = await etat(p); await p.ctx.close(); }
  return JSON.parse(JSON.stringify(GRAINE));
}
/* le même, avec p001 ouverte, p002 ouverte mais cachée, le reste fermé, et la personne désignée */
async function partage(mel = DESIGNE.mel) {
  const g = await graine(), id = Object.keys(g.voyages)[0], P = g.voyages[id].cols.photos;
  P.p001.ouverte = true; P.p002.ouverte = true; P.p002.cachee = true;
  if (mel) g.acces[id + '_' + mel] = { v: id, a: mel, p: SK.uid };
  return { g, id };
}
const ouvreVoyage = async p => { await clic(p, '#vyB .vyc[data-vy="ouvrir"]', 600); await attend(p, () => (VYT.haut() || {}).vue === 'voyage' && !!document.querySelector('#vyB h2'), 'voyage ouvert'); };
const listePrete = p => attend(p, () => VYT.E.etat !== 'charge' && VYT.E.etat !== '', 'liste lue');

T('E3962', 'Import coupé par le réseau : pause dite à l\'écran, voyage « inachevé » invisible d\'un désigné, reprise sans doublon jusqu\'à « Complet »', async () => {
  const p = await page(); await ouvre(p, { panne: { apres: 4, code: 'unavailable' } }); await mesVoyages(p); await importe(p, await fichier('coupe')); await fini(p, 'pause');
  const t = await txt(p, '#vyB'); ok(/en pause/.test(t) && /réseau/.test(t) && /sur 5/.test(t), 'pause : ' + t);
  let E = await etat(p), id = Object.keys(E.voyages)[0]; ok(E.voyages[id].fiche.etat === 'import', 'état : ' + E.voyages[id].fiche.etat);
  const n1 = Object.keys(E.voyages[id].cols.photos || {}).length; ok(n1 < 5, 'tout est passé malgré la panne');
  await shot(p, 'E3962-pause');
  await p.evaluate(() => VYT.base()._panne(null)); await clic(p, '[data-vy="imp-go"]'); await fini(p);
  E = await etat(p); ok(Object.keys(E.voyages).length === 1 && E.voyages[id].fiche.etat === 'complet', 'reprise : ' + JSON.stringify(Object.keys(E.voyages)));
  ok(Object.keys(E.voyages[id].cols.photos).length === 5 && Object.keys(E.voyages[id].cols.grandes).length === 5, 'photos après reprise');
  const b = await txt(p, '#vyB'); ok(/5\s*photos/.test(b) && (n1 === 0 || /déjà entrées/.test(b)), 'bilan de reprise : ' + b);
  return p;
});
T('E3963', 'Relance sur un voyage complet : prévenu avant, « Ne rien changer » ne change rien ; « Remplacer » garde les droits et retire ce qui a disparu du fichier', async () => {
  const p = await page(); await ouvre(p, { graine: await graine() }); await mesVoyages(p); await listePrete(p);
  const id = Object.keys((await etat(p)).voyages)[0];
  await p.evaluate(id => VYT.base().lot(id, [['photos', 'p001', { ouverte: true }, 'fusion']]), id);
  const v = INV.voyage(); delete v.photos.p005; v.photos.p001.legende = 'Le ponton refait'; const im = { ...(await images()) }; delete im.p005;
  const f = await fichier('relance', v, im);
  await importe(p, f); await fini(p, 'confirme');
  const t = await txt(p, '#vyB'); ok(/déjà entré/.test(t) && /1 photos/.test(t), 'avertissement : ' + t); await shot(p, 'E3963-confirme');
  const avant = JSON.stringify(await etat(p));
  await clic(p, '[data-vy="imp-non"]'); await fini(p); ok(/Rien n'a été changé/.test(await txt(p, '#vyB')), 'refus non dit');
  ok(JSON.stringify(await etat(p)).replace(/"reprise":(true|false),?/g, '') === avant.replace(/"reprise":(true|false),?/g, ''), 'la base a changé malgré « Ne rien changer »');
  await clic(p, '[data-vy="retour"]', 800); await importe(p, f); await fini(p, 'confirme'); await clic(p, '[data-vy="imp-oui"]'); await fini(p);
  const V = (await etat(p)).voyages[id];
  ok(!V.cols.photos.p005 && !V.cols.grandes.p005, 'photo disparue du fichier encore là');
  ok(V.cols.photos.p001.ouverte === true && V.cols.photos.p001.legende === 'Le ponton refait', 'p001 : ' + JSON.stringify({ ...V.cols.photos.p001, img: '' }));
  ok(V.fiche.etat === 'complet' && V.fiche.reprise === false, 'fiche : ' + V.fiche.etat);
  return p;
});
T('E4691', 'Import refusé par la base avant toute écriture (#469) : le message renvoie à « Vérifier mon compte » ; coupé par le réseau, non', async () => {
  const p = await page(); await ouvre(p, { panne: { apres: 0, code: 'permission-denied' } }); await mesVoyages(p); await importe(p, await fichier('coupe')); await fini(p, 'pause');
  const t = await txt(p, '#vyB'); ok(/a refusé de créer ce voyage/.test(t) && /Vérifier mon compte/.test(t) && /0 photos sur 5/.test(t), 'refus : ' + t);
  ok(Object.keys((await etat(p)).voyages).length === 0, 'un voyage a été écrit malgré le refus'); await shot(p, 'E4691-refus');
  await p.close();
  const q = await page(); await ouvre(q, { panne: { apres: 0, code: 'unavailable' } }); await mesVoyages(q); await importe(q, await fichier('coupe')); await fini(q, 'pause');
  const u = await txt(q, '#vyB'); ok(/réseau/.test(u) && !/Vérifier mon compte/.test(u), 'panne de réseau : ' + u); await q.close();
});
/* Recette sur sa propre clé : je n'y suis pas chef, la fiche nomme la recette, et la vraie appli a laissé sa clé sur le téléphone.
   J note ce qui est lu et écrit dans la fiche ; o.refus fait échouer l'écriture, o.ms ralentit les lectures. */
const fautive = (p, o = {}) => p.evaluate(o => { window.J = []; window.O = o; localStorage['ion27:k'] = 'vraiecle'; const ST = VYT.st(), non = { proprio: 1, rattache: 0 }, dodo = () => new Promise(r => setTimeout(r, window.O.ms || 0));
  ST.regSkipper = async () => { window.J.push('reg'); }; ST.chefDe = async () => { await dodo(); return non; };
  ST.ficheChef = async () => { window.J.push('lit'); await dodo(); return { fiche: 1, rec: true, nommee: non, vraie: non }; };
  ST.ficheVers = async k => { window.J.push('vers:' + k); if (window.O.refus) throw { code: 'permission-denied' }; return true; }; }, o);
T('E4692', 'Import refusé, fiche du skipper à refaire (#469) : « Reprendre » relit la fiche et la réécrit, puis l’import va au bout', async () => {
  const p = await page(); await ouvre(p, { panne: { apres: 0, code: 'permission-denied' } }); await fautive(p, { refus: true }); await mesVoyages(p); await importe(p, await fichier('reprend')); await fini(p, 'pause');
  ok(/vers:vraiecle/.test(await p.evaluate(() => window.J.join())), 'fiche pas remise au premier envoi');
  await p.evaluate(() => { window.J.length = 0; window.O.refus = false; VYT.base()._panne(null); }); await clic(p, '[data-vy="imp-go"]'); await fini(p);
  const j = await p.evaluate(() => window.J.join()); ok(/lit/.test(j) && /vers:vraiecle/.test(j) && !/reg/.test(j), '« Reprendre » n\'a pas refait la fiche : ' + j);
  ok(Object.keys((await etat(p)).voyages).length === 1, 'un seul voyage attendu'); return p;
});
T('E4693', 'Import fermé pendant que la fiche du skipper se prépare (#469) : rien n’est créé, et un nouvel import passe', async () => {
  const p = await page(); await ouvre(p); await fautive(p, { ms: 1500 }); await mesVoyages(p); const f = await fichier('ferme'); await importe(p, f);
  ok(await p.evaluate(() => VYT.E.imp.encours && !window.J.some(x => /^vers/.test(x))), 'l\'import n\'attend pas la fiche'); await clic(p, '#vyP [data-vy="fermer"]');
  await attend(p, () => window.J.some(x => /^vers/.test(x)), 'fiche finie'); await sleep(2500); ok(Object.keys((await etat(p)).voyages).length === 0, 'voyage créé malgré la fermeture');
  await mesVoyages(p); await importe(p, f); await fini(p); ok(Object.keys((await etat(p)).voyages).length === 1, 'le nouvel import n\'a pas abouti'); return p;
});
T('E3964', 'Fichiers refusés : pas un voyage, coupé, format plus récent, chacun avec sa phrase et sans rien écrire ; une photo illisible est refusée seule', async () => {
  const p = await page(); await ouvre(p); await mesVoyages(p); await clic(p, '[data-vy="importer"]');
  const essai = async (f, re) => { await choisit(p, f); await attend(p, () => VYT.E.imp && VYT.E.imp.etat !== 'lecture' && VYT.E.imp.etat !== 'choix', 'fichier lu'); const t = await txt(p, '#vyB [role="alert"]'); ok(re.test(t || ''), 'message : ' + t); ok(await has(p, '#vyFichier'), 'plus de choix de fichier'); };
  const autre = path.join(DIR, '..', path.basename(DIR) + '-autre.voyage'); fs.writeFileSync(autre, 'bonjour, ceci est un autre fichier, bien assez long pour être lu');
  await essai(autre, /n'est pas un voyage/);
  const bon = fs.readFileSync(await fichier('bon')), coupe = path.join(DIR, '..', path.basename(DIR) + '-coupe2.voyage'); fs.writeFileSync(coupe, bon.subarray(0, bon.length - 5000));
  await essai(coupe, /coupé/);
  await essai(await fichier('format2', { ...INV.voyage(), format: 2 }), /plus récent/);
  ok(!Object.keys((await etat(p)).voyages).length, 'quelque chose a été écrit');
  const im = { ...(await images()), p004: Buffer.from('pas une image du tout, seulement du texte') };
  await choisit(p, await fichier('unemauvaise', INV.voyage(), im)); await attend(p, () => VYT.E.imp && VYT.E.imp.etat === 'apercu', 'aperçu'); await clic(p, '[data-vy="imp-go"]'); await fini(p);
  const b = await txt(p, '#vyB'); ok(/4\s*photos/.test(b) && /p004/.test(b) && /sauf 1 photo/.test(b) && !/✅ Complet/.test(b), 'bilan : ' + b); await shot(p, 'E3964-refus');
  const E = await etat(p), V = E.voyages[Object.keys(E.voyages)[0]]; ok(Object.keys(V.cols.photos).length === 4 && !V.cols.photos.p004 && V.fiche.etat === 'complet', 'base après refus');
  return p;
});
T('E3965', 'Effacer un voyage : question posée, puis plus rien dans la liste, dossiers vidés, fiche gardée « retirée » ; un désigné ne le voit plus', async () => {
  const { g, id } = await partage(); const p = await page(); await ouvre(p, { graine: g }); await mesVoyages(p); await listePrete(p); await ouvreVoyage(p);
  await clic(p, '#vyB [data-vy="ong"][data-id="gerer"]', 200); ok(await vis(p, '[data-vy="effacer"]'), 'bouton « Effacer » absent pour le propriétaire');
  await clic(p, '[data-vy="effacer"]', 300); await attend(p, () => (VYT.haut() || {}).vue === 'liste' && VYT.E.etat === 'ok', 'retour à la liste');
  ok(p.dialogues.some(d => /Effacer ce voyage/.test(d)), 'pas de question avant d\'effacer');
  const t = await txt(p, '#vyB'); ok(/Voyage effacé/.test(t) && !/Îles Inventées/.test(t), 'liste : ' + t);
  const E = await etat(p), V = E.voyages[id]; ok(V.fiche.etat === 'retire' && !V.fiche.titre, 'fiche : ' + JSON.stringify(V.fiche));
  ok(['jours', 'lieux', 'photos', 'grandes', 'prive'].every(c => !Object.keys(V.cols[c] || {}).length), 'un dossier n\'est pas vide');
  ok(!Object.keys(E.acces).length, 'accès restés');
  return p;
});
T('E3967', 'Quitter pendant l\'avertissement de relance : l\'import s\'arrête sans rien changer et l\'écran n\'attend plus', async () => {
  const p = await page(); await ouvre(p, { graine: await graine() }); await mesVoyages(p); await listePrete(p);
  const avant = JSON.stringify(await etat(p)); await importe(p, await fichier('quitte')); await fini(p, 'confirme');
  await retour(p); ok(await vue(p) === 'liste', 'pas revenu à la liste : ' + await vue(p)); await sleep(500);
  ok(await p.evaluate(() => VYT.E.imp === null), 'import encore en mémoire'); ok(JSON.stringify(await etat(p)) === avant, 'la base a changé');
  await ouvreVoyage(p); ok(/Îles Inventées/.test(await txt(p, '#vyB')), 'le voyage ne s\'ouvre plus après la sortie'); return p;
});
T('E3968', 'Fermer pendant qu\'un voyage se charge : à la réouverture, le voyage s\'ouvre encore', async () => {
  const p = await page(); await ouvre(p, { graine: await graine() }); await mesVoyages(p); await listePrete(p);
  /* base ralentie : on ferme avant la réponse */
  await p.evaluate(() => { const B = VYT.base(), d = B.dossier.bind(B); B.dossier = async (...a) => { await new Promise(r => setTimeout(r, 900)); return d(...a); }; });
  await clic(p, '#vyB .vyc[data-vy="ouvrir"]', 100); await clic(p, '[data-vy="fermer"]', 1500);
  await mesVoyages(p); await listePrete(p); await ouvreVoyage(p); ok(/Îles Inventées/.test(await txt(p, '#vyB')), 'le voyage ne s\'ouvre plus'); return p;
});
T('E3966', 'Double toucher sur « Importer » : un seul import ; quitter l\'écran pendant l\'envoi demande confirmation et l\'arrête', async () => {
  const p = await page(); await ouvre(p); await mesVoyages(p); await clic(p, '[data-vy="importer"]'); await choisit(p, await fichier('double'));
  await attend(p, () => VYT.E.imp && VYT.E.imp.etat === 'apercu', 'aperçu');
  /* base ralentie (150 ms par envoi), pour quitter au milieu à coup sûr */
  await p.evaluate(() => { const B = VYT.base(), lot = B.lot.bind(B); B.lot = async (...a) => { await new Promise(r => setTimeout(r, 150)); return lot(...a); }; });
  await p.evaluate(() => { const b = document.querySelector('[data-vy="imp-go"]'); b.click(); b.click(); });
  await sleep(450); await p.evaluate(() => document.querySelector('#vyP [data-vy="fermer"]').click()); await sleep(1500);
  ok(p.dialogues.some(d => /Arrêter l'import/.test(d)), 'pas de question en quittant : ' + JSON.stringify(p.dialogues));
  ok(!(await p.$eval('#vyP', e => e.classList.contains('on'))), 'panneau encore ouvert');
  const n1 = Object.keys(((await etat(p)).voyages[Object.keys((await etat(p)).voyages)[0]] || { cols: {} }).cols.photos || {}).length; await sleep(1500);
  const E = await etat(p), V = E.voyages[Object.keys(E.voyages)[0]], n2 = V ? Object.keys(V.cols.photos || {}).length : 0;
  ok(Object.keys(E.voyages).length <= 1 && n2 === n1 && n2 < 5 && (!V || V.fiche.etat === 'import'), 'l\'import a continué ou s\'est doublé : ' + n1 + ' puis ' + n2);
  return p;
});

/* =================== RÔLES (tickets 397 et 400) =================== */
T('E3977', 'Voyage : météo jour par jour en barres comme le carnet, carte du trajet dans la page ; journée : encadré du niveau, carte du jour', async () => {
  const p = await page(); await ouvre(p); await mesVoyages(p); await importe(p, await fichier('meteo')); await fini(p);
  await clic(p, '[data-vy="ouvrir"][data-imp]', 900); await attend(p, () => (VYT.haut() || {}).vue === 'voyage' && !!document.querySelector('#vyB h2'), 'voyage ouvert');
  await clic(p, '#vyB .vyjrs', 500); ok(/Eau de mer : \d+ °C/.test(await txt(p, '#vyB')), 'eau de mer absente'); const bj = await p.$$eval('#vyB .cnjour em', L => L.map(e => e.innerText)); ok(bj.some(t => /nd max/.test(t)), 'bandeaux des jours : ' + bj.join('|')); await retour(p);
  await clic(p, '#vyB .vyrub [data-id="meteo"]', 400);
  const g = await p.evaluate(() => { const B = document.querySelector('#vyB'), c = [...B.querySelectorAll('.vygraf .cnbars button')];
    return { cols: c.length, larg: Math.min(...c.map(b => b.getBoundingClientRect().width)), unLigne: c.every(b => b.querySelector('b').getBoundingClientRect().height < 40), tout: B.innerText, fleches: B.querySelectorAll('.vygraf .cnbars em').length, barres: B.querySelectorAll('.vygraf .cnbars u i').length, hautes: [...B.querySelectorAll('.vygraf .cnbars u i')].filter(i => i.getBoundingClientRect().height > 5).length, leg: (B.querySelector('.vygraf') || {}).innerText || '',
      mini: !!B.querySelector('.vymini svg .vypt'), avant: !!B.querySelector('.vygraf') && !B.querySelector('.cnjour') && !!B.querySelector('.vytraj') }; });
  ok(g.cols === 5, 'une colonne par jour attendue : ' + g.cols); ok(g.larg >= 40 && g.unLigne, 'colonnes trop étroites ou jour coupé en lettres : ' + g.larg);
  ok(g.fleches >= 1, 'pas de flèche du vent'); ok(g.barres >= 1 && g.hautes === g.barres, 'barres : ' + g.barres + ' dont visibles ' + g.hautes);
  ok(/calme/.test(g.leg) && /tranquille/.test(g.leg) && /agité/.test(g.leg) && /musclé/.test(g.leg) && /rafales/.test(g.leg), 'légende : ' + g.leg.slice(-200));
  ok(/météo inconnue/.test(g.leg), 'un jour sans météo doit le dire : ' + g.leg); ok(g.mini, 'pas de carte dans la page'); ok(g.avant, 'la page Météo montre le graphe puis les trajets, sans les jours');
  /* #542 : la carte « Météo » colore chaque trajet à son vent, avec des flèches ; le jour sans météo reste neutre */
  const v = await p.evaluate(() => { const M = document.querySelector('#vyB .vymini'), T = [...M.querySelectorAll('polyline.vyt')];
    return { colores: T.filter(t => /vytv[0-3]/.test(t.getAttribute('class'))).length, tous: T.every(t => /vyt(v[0-3]|n)/.test(t.getAttribute('class'))), fleches: M.querySelectorAll('path.vyfl').length, mot: document.querySelector('#vyB .vyvent') && document.querySelector('#vyB .vyvent').textContent }; });
  ok(v.colores >= 1 && v.tous && v.fleches >= 1 && /couleur de son vent/.test(v.mot || ''), 'carte Météo : ' + JSON.stringify(v));
  await sansDebord(p, 'voyage avec météo'); await shot(p, 'E3977-voyage');
  await clic(p, '#vyB .vymini', 700); ok(await vue(p) === 'carte', 'toucher la carte de la page ouvre la grande carte : ' + await vue(p)); await retour(p);
  await clic(p, '#vyB .vygraf .cnbars button', 700); ok(await vue(p) === 'jour', 'toucher une colonne ouvre sa journée');
  const j = await p.evaluate(() => { const B = document.querySelector('#vyB'), m = B.querySelector('.cnmet'); return { t: m ? m.innerText : '', cl: m ? m.className : '', mini: [...B.querySelectorAll('.vymini .vypt text')].map(t => t.textContent) }; });
  ok(/cnv[0-3]/.test(j.cl) && /(Calme|Tranquille|Agité|Musclé)/.test(j.t) && /force \d/.test(j.t), 'encadré du jour : ' + j.cl + ' ' + j.t); ok(j.mini.length && j.mini[0] === '1', 'carte du jour numérotée comme ses étapes : ' + j.mini.join(','));
  await sansDebord(p, 'journée avec météo'); await shot(p, 'E3977-jour'); return p;
});
T('E3978', 'Journée : matin, midi et soir en trois cases quand le fichier les donne, seulement les moments connus ; une journée sans eux se lit comme avant (#464)', async () => {
  const v = INV.voyage(), D = Object.keys(v.jours).sort(); v.jours[D[2]].meteo = { moments: { midi: { ciel: 'Soleil', t: 21 } } }; v.jours[D[0]].meteo.moments = { matin: { ciel: 'Éclaircies', t: 19, vent: 4, ventDe: 'NE', rafales: 8 }, soir: { ciel: 'Soleil', t: 20, vent: 0, ventDe: 'O', rafales: 5 } };
  const p = await page(); await ouvre(p); await mesVoyages(p); await importe(p, await fichier('moments', v)); await fini(p);
  await clic(p, '[data-vy="ouvrir"][data-imp]', 900); await attend(p, () => (VYT.haut() || {}).vue === 'voyage' && !!document.querySelector('#vyB h2'), 'voyage ouvert');
  const cases = () => p.evaluate(() => [...document.querySelectorAll('#vyB .vyparts > div')].map(d => d.innerText.replace(/\s+/g, ' ').trim()));
  await clic(p, '#vyB .cnjour[data-id="' + D[0] + '"]', 700); const c = await cases();
  ok(c.length === 2 && /^Matin .*Éclaircies 19 °C · NE 4 nd rafales 8$/.test(c[0]) && /^Soir .*Soleil 20 °C · O 0 nd rafales 5$/.test(c[1]), 'cases du jour : ' + JSON.stringify(c));
  await sansDebord(p, 'journée avec matin et soir'); await shot(p, 'E3978-jour');
  await clic(p, '#vyB .vyfr [data-id="' + D[1] + '"]', 700); const s2 = await cases(); ok(s2.length === 0 && !!(await p.$('#vyB .cnmet')), 'jour sans moments : ' + JSON.stringify(s2));
  /* un jour qui n'a que le midi : sa case, et pas « Météo inconnue » au-dessus */
  await clic(p, '#vyB .vyfr [data-id="' + D[2] + '"]', 700); const s3 = await cases(); ok(s3.length === 1 && /^Midi/.test(s3[0]) && !/Météo inconnue/.test(await txt(p, '#vyB')), 'midi seul : ' + JSON.stringify(s3)); return p;
});
T('E3972', 'Personne désignée : lit le voyage, ne voit que les photos ouvertes et non cachées, ni import, ni effacement, ni « À vérifier » ; une photo fermée ne s\'obtient pas', async () => {
  const { g, id } = await partage(); const p = await page(); await ouvre(p, { sk: false, me: 'paul', moi: DESIGNE, graine: g }); await mesVoyages(p); await listePrete(p);
  ok(!(await has(p, '[data-vy="importer"]')), 'bouton d\'import chez un désigné');
  await ouvreVoyage(p); const t = await txt(p, '#vyB'); ok(/Îles Inventées/.test(t), 'voyage : ' + t.slice(0, 200));
  ok(!(await has(p, '[data-vy="effacer"]')) && !/À vérifier|supposé/i.test(t), 'réservé au propriétaire visible : ' + t);
  const ids = await p.evaluate(() => VYT.E.v.photos.map(x => x.id)); ok(ids.join() === 'p001', 'photos vues : ' + ids);
  ok(!(await has(p, '#vyB .vyph small')), 'cadenas chez un désigné');
  /* #541 : pas d'ancre du skipper, et la rubrique de gestion porte un autre nom (#582) */
  const rub = await p.$$eval('#vyB .vyrub b', L => L.map(b => b.textContent).join()); ok(!(await has(p, '#vyB .skm')) && rub === 'La carte,Météo,Qui a accès,Sur ce téléphone', 'désigné : ancre ou rubriques : ' + rub);
  const r = await p.evaluate(async id => { const B = VYT.base(), o = {}; for (const [n, f] of [['grande', () => B.grande(id, 'p003')], ['photo', () => B.photo(id, 'p002')], ['prive', () => B.dossier(id, 'prive')], ['ecrit', () => B.lot(id, [['jours', '2021-05-10', { titre: 'x' }, 'fusion']])]]) try { const x = await f(); o[n] = x === null || (Array.isArray(x) && !x.length) ? 'rien' : 'obtenu'; } catch (e) { o[n] = 'refus'; } return o; }, id);
  ok(Object.values(r).every(x => x !== 'obtenu'), 'un désigné obtient : ' + JSON.stringify(r));
  await clic(p, '#vyB [data-vy="jour"]', 500); ok(await txt(p, '#vyP [data-vy="retour"]') === '‹ Les jours', 'retour nommé'); ok(!(await has(p, '#vyB .skm')), 'ancre dans la journée'); await shot(p, 'E3972-designe'); return p;
});
T('E3973', 'Sans droit : désigné ailleurs, compte Google non désigné, équipier sans Google, voyage inachevé d\'un autre : aucun voyage, aucune fuite de titre', async () => {
  const { g, id } = await partage('ailleurs@example.com'); const p = await page();
  await ouvre(p, { sk: false, me: 'paul', moi: DESIGNE, graine: g }); await mesVoyages(p); await listePrete(p);
  let t = await txt(p, '#vyB'); ok(/Aucun voyage passé/.test(t) && !/Inventées/.test(t), 'non désigné : ' + t);
  const r = await p.evaluate(async id => { const B = VYT.base(); try { return (await B.fiche(id)) ? 'obtenu' : 'rien'; } catch (e) { return 'refus'; } }, id); ok(r !== 'obtenu', 'fiche lue sans droit');
  await ouvre(p, { sk: false, me: 'paul', moi: { uid: 'u-anon', google: false, mel: '', chef: false }, graine: g }); await mesVoyages(p); await sleep(400);
  t = await txt(p, '#vyB'); ok(!/Inventées/.test(t) && /Google/.test(t) && !(await has(p, '[data-vy="importer"]')), 'sans Google : ' + t);
  await shot(p, 'E3973-sans-google');
  const h = (await partage()).g; h.voyages[id].fiche.etat = 'import';
  await ouvre(p, { sk: false, me: 'paul', moi: DESIGNE, graine: h }); await mesVoyages(p); await listePrete(p);
  t = await txt(p, '#vyB'); ok(/Aucun voyage passé/.test(t) && !/Inventées/.test(t), 'voyage inachevé vu d\'un désigné : ' + t);
  return p;
});
T('E4003', 'L\'entrée « Mes voyages » : là pour le skipper et l\'équipage dès l\'ouverture, absente pour un visiteur et en aperçu ; plus d\'interrupteur ; la page de l\'équipage ne contient pas les outils d\'essai', async () => {
  const p = await page(); await ouvre(p, { sk: false, me: 'paul' }); ok(await vis(p, '#goVoyB'), 'bouton absent pour un équipier'); await mesVoyages(p); await listePrete(p); ok(!/3\.0|essai/i.test(await txt(p, '#vyB')), 'interrupteur encore là : ' + await txt(p, '#vyB'));
  await ouvre(p, { sk: false, me: null, hash: 'v=vis123' }); ok(!(await has(p, '#goVoy')), 'bouton présent pour un visiteur');
  await ouvre(p, { sk: false, me: null, hash: 'v=vitrine-essai&ap=1' }); ok(!(await has(p, '#goVoy')), 'bouton présent en aperçu');
  await ouvre(p); ok(await vis(p, '#goVoyB'), 'bouton absent pour le skipper');
  const prod = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'); ok(/function vyDemarre/.test(prod) && /function voyImporter/.test(prod), '« Mes voyages » manque dans la page de l\'équipage'); ok(!/function vyMemoire|window\.VYT/.test(prod), 'outils d\'essai dans la page de l\'équipage');
  return p;
});

/* =================== « MES VOYAGES » ET CARTES (tickets 400 et 398) =================== */
T('E4001', 'Liste, carte de tous les voyages et Bilan : la croisière en cours en tête, un point par endroit, deux voyages au même endroit se choisissent', async () => {
  const g = await graine(), id = Object.keys(g.voyages)[0], id2 = 'rec-' + 'ab'.repeat(10);
  g.voyages[id2] = JSON.parse(JSON.stringify(g.voyages[id])); Object.assign(g.voyages[id2].fiche, { titre: 'Archipel Fictif', debut: '2019-07-01', fin: '2019-07-05' });
  const p = await page(); await ouvre(p, { graine: g }); await mesVoyages(p); await listePrete(p);
  g.voyages[id].fiche.mn = 10.1; g.voyages[id].fiche.mnSur = true; g.voyages[id2].fiche.mn = 20.2; g.voyages[id2].fiche.mnSur = true;
  await ouvre(p, { graine: g }); await mesVoyages(p); await listePrete(p);
  let t = await txt(p, '#vyB'); ok(/À venir/i.test(t) && /Îles Inventées/.test(t) && /Archipel Fictif/.test(t) && /2 voyages/.test(t), 'liste : ' + t);
  ok(/2 voyages · 30,3 milles à la voile en tout/.test(await txt(p, '#vyB .vytot')), 'total des milles : ' + await txt(p, '#vyB .vytot'));
  ok(t.indexOf('Îles Inventées') < t.indexOf('Archipel Fictif'), 'le plus récent n\'est pas en premier');
  await clic(p, '[data-vy="mode"][data-id="cartes"]', 500); ok(await vue(p) === 'cartes' && await vis(p, '#vyB svg.vymap'), 'carte de tous les voyages absente');
  const pts = await p.$$eval('#vyB svg .vypt', l => l.length); ok(pts === 2, 'points : ' + pts); // un par endroit : la croisière à venir (#441), et les deux voyages passés du même port
  const pt = await p.$$eval('#vyB svg .vypt', l => l.findIndex(e => /2/.test(e.textContent))); ok(pt >= 0, 'point commun aux deux voyages absent');
  await p.evaluate(i => document.querySelectorAll('#vyB svg .vypt')[i].dispatchEvent(new MouseEvent('click', { bubbles: true })), pt); await sleep(300);
  ok((await p.$$eval('#vyB .vygr .vyc', l => l.length)) === 2, 'choix entre les deux voyages absent'); ok(await vis(p, '#vyB #vyCarte svg.vymap') && await has(p, '#vyB #vyFond') && /Côtes simplifiées/.test(await txt(p, '#vyB #vyCarteNote')), 'le dessin doit rester sans fond détaillé'); await sansDebord(p, 'carte de tous'); await shot(p, 'E4001-cartes');
  await clic(p, '[data-vy="mode"][data-id="annees"]', 500); t = await txt(p, '#vyB'); ok(/2021/.test(t) && /2019/.test(t) && t.indexOf('2021') < t.indexOf('2019'), 'années : ' + t);
  ok(/Au plus fort : /.test(t) && /Îles Inventées/.test(t) && /Archipel Fictif/.test(t) && /À venir/i.test(t) && /2 voyages · 30,3 milles/.test(t), 'ce qu\'« Années » montrait : ' + t); await shot(p, 'E4001-annees');
  await retour(p); ok(await vue(p) === 'liste', 'retour depuis le Bilan : ' + await vue(p));
  await clic(p, '[data-vy="aller"][data-id="p"]', 1200); ok(!(await p.$eval('#vyP', e => e.classList.contains('on'))) && await p.$eval('#splash', e => e.classList.contains('off')), 'la croisière en cours ne s\'ouvre pas');
  return p;
});
T('E6311', '« Bilan » : bateau, modèle, photo et vent de chaque jour ; toucher puis revenir au même endroit ; sans réseau la copie ou la raison ; autre compte, rien ne reste', async () => {
  const p = await page(); await ouvre(p); await mesVoyages(p); await importe(p, await fichier('bilan')); await fini(p);
  await clic(p, '[data-vy="ouvrir"][data-imp]', 900); await clic(p, '#vyB [data-vy="bateau"]', 600); await apercuBateau(p, await fichierBateau('un'));
  await clic(p, '#vyB [data-vy="bt-go"]', 600); await attend(p, () => /Bateau ajouté/.test(document.querySelector('#vyB').innerText), 'ajouté');
  const g = await etat(p);
  await ouvre(p, { graine: g }); await mesVoyages(p); await listePrete(p);
  ok(/Bilan/.test(await txt(p, '#vyB .vyseg')) && !/Années/.test(await txt(p, '#vyB .vyseg')), 'onglets : ' + await txt(p, '#vyB .vyseg'));
  await clic(p, '[data-vy="mode"][data-id="annees"]', 500); await attend(p, () => !!document.querySelector('#vyB .vybj') && !!document.querySelector('#vyB .vybt img'), 'jours et photo');
  const cases = await p.$$eval('#vyB .vybj span', l => l.map(e => e.textContent)); ok(cases.join() === '8,17,–,–,–', 'cases : ' + cases);
  const t = await txt(p, '#vyB'); ok(/La Bernache/.test(t) && /Météo indicative/.test(t) && /Au plus fort : agité/.test(t), 'bilan : ' + t);
  await sansDebord(p, 'bilan'); await shot(p, 'E6311-bilan');
  await clic(p, '#vyB .vyb[data-vy="ouvrir"]', 900); ok(await vue(p) === 'voyage', 'voyage non ouvert : ' + await vue(p));
  await retour(p); ok(await vue(p) === 'annees' && await has(p, '#vyB .vybj'), 'retour : ' + await vue(p));
  /* une journée corrigée ailleurs : la fiche change, la carte est relue */
  await p.evaluate(() => { const B = VYT.base(), v = VYT.E.liste[0]; v.maj = (v.maj || 0) + 1; B._vent = B.dossier; B.dossier = async (i, c) => { const L = await B._vent(i, c); if (c === 'jours') L.forEach(j => { if (j.id === '2021-05-10') j.meteo.vent = 31; }); return L; }; VYT.dessine(); });
  await attend(p, () => /^31/.test((document.querySelector('#vyB .vybj') || {}).textContent || ''), 'relu après correction');
  /* gardé sur le téléphone puis réseau muet : la copie prend le relais */
  await clic(p, '[data-vy="mode"][data-id="liste"]', 500); await ouvreVoyage(p); await clic(p, '#vyB [data-vy="garder"]', 800); await clic(p, '#vyB [data-vy="g-oui"]', 2500); await retour(p); await aLaListe(p);
  await p.evaluate(() => { VYT.base().dossier = () => Promise.reject({ code: 'unavailable' }); VYT.E.liste.forEach(v => { v.maj = (v.maj || 0) + 1; }); });
  await clic(p, '[data-vy="mode"][data-id="annees"]', 500); await attend(p, () => !!document.querySelector('#vyB .vybj') && !!document.querySelector('#vyB .vybt img'), 'la copie, réseau muet');
  await p.evaluate(() => { VYT.base().dossier = VYT.base()._vent; });
  /* sans réseau, sans copie : la carte le dit, la phrase de la semaine reste */
  await p.setOfflineMode(true); await p.evaluate(() => { VYT.E.liste.forEach(v => { v.rev = 'autre0'; v.id = 'rec-' + 'cd'.repeat(10);; }); VYT.dessine(); }); await sleep(500);
  const h = await txt(p, '#vyB'); ok(/il faut du réseau/.test(h) && /Au plus fort/.test(h), 'hors ligne : ' + h); await p.setOfflineMode(false);
  await p.evaluate(() => VYT.base()._moi({ uid: 'u-autre', mel: 'autre@example.com', chef: false })); await sleep(900);
  const a = await txt(p, '#vyB'); ok(!/Bernache|Inventées/.test(a), 'un autre compte voit encore : ' + a);
  /* une personne désignée : le même voyage, et lui seul */
  const s = await partage(); await ouvre(p, { sk: false, me: 'paul', moi: DESIGNE, graine: s.g }); await mesVoyages(p); await listePrete(p);
  await clic(p, '[data-vy="mode"][data-id="annees"]', 500); await attend(p, () => !!document.querySelector('#vyB .vybj'), 'désigné : jours');
  ok((await p.$$eval('#vyB .vyb[data-bil]', l => l.length)) === 1, 'désigné : plus d\'un voyage');
  return p;
});
T('E3982', 'Carte du voyage : toucher un point ou une ligne de la liste montre l\'étape ; fond détaillé demandé sans rien dire du voyage, et le dessin simple reste s\'il ne vient pas', async () => {
  const p = await page(); await ouvre(p, { graine: await graine() }); await mesVoyages(p); await listePrete(p); await ouvreVoyage(p);
  await clic(p, '#vyB [data-vy="carte"]', 1500);
  const n = await p.$$eval('#vyB svg .vypt', l => l.length); ok(n === 5, 'points : ' + n);
  ok((await p.$$eval('#vyB svg path.vyt-voile, #vyB svg .vyt-voile', l => l.length)) >= 1 && (await p.$$eval('#vyB svg .vyt-estime', l => l.length)) >= 1, 'tracés absents');
  await p.$eval('#vyB svg .vypt:nth-of-type(2), #vyB svg .vypt', e => e.dispatchEvent(new MouseEvent('click', { bubbles: true }))); await sleep(300);
  ok(await has(p, '#vyB svg .vypt.on') || await has(p, '#vyB .vych'), 'point touché sans effet');
  ok(await vis(p, '#vyB svg.vymap'), 'le dessin simple a disparu sans fond détaillé');
  const id = Object.keys((await etat(p)).voyages)[0];
  ok(p.dehors.every(u => /^https:\/\/tiles\.openfreemap\.org\//.test(u)), 'autre adresse appelée : ' + p.dehors.join(' '));
  ok(!p.dehors.some(u => u.indexOf(id) >= 0 || /invent|factice|39\.5|12\.0/i.test(u)), 'le voyage part dans une adresse : ' + p.dehors.join(' '));
  p.errs = p.errs.filter(e => !/openfreemap|Failed to fetch|AJAXError|net::ERR/i.test(e)); return p;
});

/* =================== ÉCRANS DIFFICILES, HORS LIGNE, RIEN GARDÉ =================== */
T('E3974', 'Petit écran, mode sombre, texte agrandi, paysage : rien ne déborde sur la liste, le voyage, la journée, la carte et l\'import', async () => {
  for (const [nom, vp, prep] of [['petit', PETIT, null], ['sombre', MOB, p => p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }])], ['gros', PETIT, p => p.evaluate(() => { document.documentElement.style.fontSize = '130%'; })], ['paysage', { width: 667, height: 375, isMobile: true, hasTouch: true }, null]]) {
    const p = await page(vp); if (nom === 'sombre') await prep(p); await ouvre(p, { graine: await graine() }); if (nom === 'gros') await prep(p);
    await mesVoyages(p); await listePrete(p); await sansDebord(p, nom + ', liste'); await shot(p, 'E3974-' + nom + '-liste');
    await ouvreVoyage(p); await sansDebord(p, nom + ', voyage'); await shot(p, 'E3974-' + nom + '-voyage');
    await clic(p, '#vyB [data-vy="jour"]', 500); await sansDebord(p, nom + ', journée');
    await retour(p); await sansDebord(p, nom + ', les jours'); await retour(p); await clic(p, '#vyB [data-vy="carte"]', 900); await sansDebord(p, nom + ', carte'); await shot(p, 'E3974-' + nom + '-carte');
    await retour(p); await retour(p); await clic(p, '[data-vy="importer"]'); await choisit(p, await fichier('ecran')); await attend(p, () => VYT.E.imp && VYT.E.imp.etat === 'apercu', 'aperçu'); await sansDebord(p, nom + ', import');
    const petits = await p.$$eval('#vyP button, #vyP label.btn', l => l.filter(e => e.offsetParent && (e.getBoundingClientRect().height < 43 || e.getBoundingClientRect().width < 43)).map(e => (e.textContent || e.className).slice(0, 20)));
    ok(!petits.length, nom + ' : boutons trop petits : ' + petits.join(', '));
    if (p.errs.length) throw new Error(nom + ' : ' + p.errs.join(' | ')); await p.ctx.close();
  }
  return null;
});
T('E3975', 'Sans réseau : la liste le dit et propose de réessayer, la croisière en cours s\'ouvre quand même ; une photo en grand le dit aussi', async () => {
  const p = await page(); await ouvre(p, { graine: await graine() }); await p.setOfflineMode(true); await mesVoyages(p); await listePrete(p);
  let t = await txt(p, '#vyB'); ok(/demandent du réseau/.test(t) && await vis(p, '[data-vy="relire"]') && await vis(p, '[data-vy="aller"][data-id="p"]'), 'hors ligne : ' + t); await shot(p, 'E3975-hors-ligne');
  await p.setOfflineMode(false); await clic(p, '[data-vy="relire"]', 600); await listePrete(p); await ouvreVoyage(p); await clic(p, '#vyB [data-vy="jour"]', 500);
  await clic(p, '#vyB [data-vy="jour"][data-id="2021-05-11"]', 500);
  const pas = await p.evaluate(() => VYT.E.v.photos.filter(x => x.jour === '2021-05-11' && !VYT.E.grandes[x.id]).map(x => x.id)[0]); ok(pas, 'aucune photo encore non lue ce jour-là');
  await p.setOfflineMode(true); await clic(p, '#vyB [data-vy="photo"][data-id="' + pas + '"]', 900); await attend(p, () => /réseau/i.test(document.getElementById('vyZ').innerText), 'photo hors ligne dite', 8000);
  await p.setOfflineMode(false); await clic(p, '#vyZ [data-vy="zr"]', 900); await attend(p, () => { const i = document.querySelector('#vyZ img'); return i && i.naturalWidth > 600; }, 'grande image après réessai');
  return p;
});
T('E3976', 'Rien du voyage ne reste dans le téléphone : ni stockage, ni cache, ni journal, après import, lecture et fermeture', async () => {
  const p = await page(); await ouvre(p); const cles0 = await p.evaluate(() => Object.keys(localStorage).sort().join());
  await mesVoyages(p); await importe(p, await fichier('traces')); await fini(p); await clic(p, '[data-vy="ouvrir"]', 900); await clic(p, '#vyB [data-vy="jour"]', 500); await clic(p, '#vyB .vyph', 900);
  await retour(p); await retour(p); await retour(p); await clic(p, '#vyB [data-vy="carte"]', 900); await clic(p, '#vyP [data-vy="fermer"]', 600);
  const r = await p.evaluate(async () => { const out = { ls: Object.keys(localStorage).sort().join(), tout: JSON.stringify(localStorage) + JSON.stringify(sessionStorage), dbs: indexedDB.databases ? (await indexedDB.databases()).map(d => d.name).join() : '', caches: [], dom: document.getElementById('vyB').innerHTML.length + document.getElementById('vyZ').innerHTML.length, etat: [VYT.E.v, VYT.E.liste, VYT.E.imp, VYT.E.photo].every(x => x === null) && !Object.keys(VYT.E.grandes).length && !Object.keys(VYT.E.couv).length };
    for (const n of await caches.keys()) for (const q of await (await caches.open(n)).keys()) out.caches.push(q.url); return out; });
  ok(r.ls === cles0, 'clés de stockage : ' + cles0 + ' → ' + r.ls);
  ok(!/Invent|Factice|Leurre|Chimère|Mirage|rec-[0-9a-f]{20}|iles-inventees/.test(r.tout), 'le voyage est dans le stockage');
  ok(!r.caches.some(u => /voyage|rec-/.test(u.replace(/^https?:\/\/[^/]+/, '')) ) , 'cache : ' + r.caches.filter(u => /voyage|rec-/.test(u)).join());
  ok(r.dom === 0 && r.etat, 'écran ou mémoire non lâchés : ' + r.dom + ' ' + r.etat);
  return p;
});
T('E4002', 'La croisière en cours ne change pas tant qu\'on n\'a pas touché « Mes voyages » : aucune adresse nouvelle appelée, aucune note de voyage passé dans le téléphone, aucun voyage lu, aucune connexion en plus', async () => {
  const p = await page(); await ouvre(p); await clic(p, '#goB', 1200);
  const cles = await p.evaluate(() => Object.keys(localStorage)); ok(!cles.some(k => /ion27:(vyc|vybr|voys|ici|voyneuf|hist|v3)/.test(k)), 'clés : ' + cles.join());
  /* tout ce qui sort de l'appli à l'ouverture vient de la croisière : météo seulement */
  ok(p.dehors.every(u => /^https:\/\/(api|marine-api)\.open-meteo\.com\//.test(u)), 'adresses appelées : ' + p.dehors.join(' '));
  ok(await p.evaluate(async () => !(await indexedDB.databases()).some(d => /voyages/.test(d.name))), 'rangement des voyages créé d\'avance');
  ok(await p.evaluate(() => VYT.E.liste === null && VYT.E.etat === '' && !document.getElementById('vyP')), 'des voyages lus avant tout geste'); return p;
});
/* =================== RETIRER UNE PHOTO (ticket 401) =================== */
/* voyage partagé où p001, p002 et p003 sont ouvertes, rien de retiré */
async function ouvert(mel = DESIGNE.mel) { const { g, id } = await partage(mel), P = g.voyages[id].cols.photos; for (const i of ['p001', 'p002', 'p003']) { P[i].ouverte = true; P[i].cachee = false; } return { g, id }; }
const comme = (p, moi, g, o = {}) => ouvre(p, Object.assign({ sk: moi === SK, me: moi === SK ? 'fran' : 'paul', moi, graine: g }, o));
const photoEnGrand = async (p, id) => { await p.evaluate(id => VYT.photo(id), id); await attend(p, () => VYT.E.photo && VYT.E.photo.etat === 'ok', 'photo en grand'); await sleep(200); };
const ph = (p, id, x) => etat(p).then(E => E.voyages[id].cols.photos[x]);
const dansVoyage = async (p, moi, g, o) => { await comme(p, moi, g, o); await mesVoyages(p); await listePrete(p); await ouvreVoyage(p); };

T('E4011', 'Retirer une photo : confirmation à l\'écran, elle quitte l\'écran, la mémoire et la couverture ; « Annuler » la ramène, sans laisser de nom', async () => {
  const { g, id } = await ouvert(), p = await page(); await dansVoyage(p, DESIGNE, g); await photoEnGrand(p, 'p001');
  await clic(p, '[data-vy="ret"]'); let t = await txt(p, '#vyZ'); ok(/Retirer cette photo/.test(t) && /Le skipper verra que la demande vient de toi/.test(t) && /au moins 31 jours/.test(t), 'confirmation : ' + t); await shot(p, 'E4011-confirme');
  ok((await ph(p, id, 'p001')).cachee === false, 'retirée avant la confirmation');
  await p.evaluate(() => { const b = document.querySelector('[data-vy="ret-oui"]'); b.click(); b.click(); }); await attend(p, () => !VYT.E.photo, 'photo refermée'); await sleep(500);
  const x = await ph(p, id, 'p001'); ok(x.cachee === true && x.cacheePar === DESIGNE.uid && x.cacheeAt > 0, 'pas signée : ' + JSON.stringify(x).slice(-120));
  ok(await p.evaluate(() => !VYT.E.v.photos.some(q => q.id === 'p001') && !VYT.E.grandes.p001 && !document.querySelector('#vyB [data-id="p001"]')), 'encore à l\'écran ou en mémoire');
  ok(/Photo retirée/.test(await txt(p, '#vyA')) && await vis(p, '[data-vy="annuler"]'), 'pas de « Annuler »'); await shot(p, 'E4011-annuler');
  await clic(p, '[data-vy="annuler"]', 700); const y = await ph(p, id, 'p001'); ok(y.cachee === false && !('cacheePar' in y) && !('cacheeAt' in y), 'nom ou date restés : ' + Object.keys(y));
  ok(await p.evaluate(() => VYT.E.v.photos.some(q => q.id === 'p001')) && !(await vis(p, '#vyA')), 'photo pas revenue');
  await sansDebord(p, 'voyage'); return p;
});
T('E4012', 'Retirer : sans réseau rien ne part ; réponse perdue mais écrite, on propose « Annuler » ; réponse perdue et rien d\'écrit, on le dit ; déjà retirée par un autre, sans « Annuler »', async () => {
  const { g, id } = await ouvert(), p = await page(); await dansVoyage(p, DESIGNE, g); await photoEnGrand(p, 'p001');
  await p.setOfflineMode(true); await clic(p, '[data-vy="ret"]'); ok(/Il faut du réseau/.test(await txt(p, '#vyZ')), 'hors ligne non dit'); ok(!(await ph(p, id, 'p001')).cachee, 'parti hors ligne');
  await p.setOfflineMode(false); await sleep(1500); ok(!(await ph(p, id, 'p001')).cachee, 'parti en retard au retour du réseau');
  /* rien d'écrit, réponse perdue */
  await clic(p, '[data-vy="ret"]'); await p.evaluate(() => VYT.base()._panne({ apres: 0, code: 'timeout' })); await clic(p, '[data-vy="ret-oui"]', 600);
  let t = await txt(p, '#vyZ'); ok(/toujours visible/.test(t) && !/rien n'a changé/i.test(t), 'réponse perdue : ' + t);
  /* ni écriture ni relecture : « on ne sait pas », puis « Vérifier » */
  await p.evaluate(() => { const B = VYT.base(); B._photo = B.photo; B.photo = () => Promise.reject({ code: 'unavailable' }); }); await clic(p, '[data-vy="ret"]'); await clic(p, '[data-vy="ret-oui"]', 600);
  ok(/On ne sait pas encore/.test(await txt(p, '#vyZ')) && await vis(p, '[data-vy="ret-ver"]'), 'doute non dit'); await p.evaluate(() => { const B = VYT.base(); B.photo = B._photo; }); await clic(p, '[data-vy="ret-ver"]', 500); ok(/toujours visible/.test(await txt(p, '#vyZ')), 'vérifier');
  /* écrit, réponse perdue */
  await p.evaluate(() => VYT.base()._panne({ apres: 0, code: 'timeout', ecrit: true })); await clic(p, '[data-vy="ret"]'); await clic(p, '[data-vy="ret-oui"]', 800);
  ok(!(await p.evaluate(() => VYT.E.photo)) && await vis(p, '[data-vy="annuler"]') && (await ph(p, id, 'p001')).cachee, 'écrit sans réponse : « Annuler » attendu');
  /* une autre personne a retiré p002 à l'instant : même disparition, pas d'annulation */
  await p.evaluate(() => { VYT.base()._panne(null); VYT.E.annuls = []; }); await photoEnGrand(p, 'p002'); await clic(p, '[data-vy="ret"]');
  await p.evaluate(id => { VYT.E.fin(); VYT.base()._cacher(id, 'p002', true); }, id); await clic(p, '[data-vy="ret-oui"]', 800);
  ok(!(await p.evaluate(() => VYT.E.photo || VYT.E.annuls.length || VYT.E.v.photos.some(x => x.id === 'p002'))), 'déjà retirée : encore là, ou « Annuler » proposé'); return p;
});
T('E4013', 'En direct : une photo retirée ailleurs disparaît sans recharger, même affichée en grand ; accès retiré : retour à la liste avec le message commun ; voyage en cours de remplacement : dit comme tel', async () => {
  const { g, id } = await ouvert(), p = await page(); await dansVoyage(p, DESIGNE, g); await photoEnGrand(p, 'p003');
  await p.evaluate(id => VYT.base()._cacher(id, 'p003', true), id); await attend(p, () => !VYT.E.photo && !document.querySelector('#vyB [data-id="p003"]'), 'photo en grand refermée', 4000); ok(/plus visible/.test(await txt(p, '#toast')), 'rien ne le dit');
  await p.evaluate(id => { VYT.base()._designer(id, 'autre@example.com'); VYT.base()._retirer(id, 'designe@example.com'); }, id);
  await attend(p, () => (VYT.haut() || {}).vue === 'liste' && VYT.E.etat === 'ok', 'retour à la liste'); let t = await txt(p, '#vyB'); ok(/ne peut pas s'ouvrir/.test(t) && !/Inventées/.test(t), 'message : ' + t); ok(await p.evaluate(() => !VYT.E.v && !Object.keys(VYT.E.grandes).length), 'voyage resté en mémoire');
  const n = await ouvert(); await dansVoyage(p, DESIGNE, n.g); await p.evaluate(id => { const B = VYT.base(); B._moi({ uid: 'u-skipper' }); return B.majFiche(id, { etat: 'import', reprise: true }).then(() => B._moi({ uid: 'u-designe' })); }, n.id);
  await attend(p, () => (VYT.haut() || {}).vue === 'liste', 'retour à la liste (remplacement)'); ok(/en cours de remplacement/.test(await txt(p, '#vyB')), 'remplacement pas dit : ' + await txt(p, '#vyB')); return p;
});
T('E4014', 'Skipper : demandes de retrait signalées sur la liste et dans le voyage, qui et quand ; « Remettre » efface le nom ; « Effacer » confirme, marque et supprime ; demande changée entre-temps : rien n\'est écrit', async () => {
  const { g, id } = await ouvert(), P = g.voyages[id].cols.photos, p = await page();
  for (const i of ['p001', 'p002']) Object.assign(P[i], { cachee: true, cacheePar: DESIGNE.uid, cacheeAt: 1900000000000 }); Object.assign(P.p003, { cachee: true, cacheePar: 'inconnue', cacheeAt: 1900000000000 }); g.voyages[id].cols.auteurs = { [DESIGNE.uid]: { a: DESIGNE.mel } };
  await comme(p, SK, g); await mesVoyages(p); await listePrete(p); await attend(p, () => /3 demandes de retrait/.test(document.getElementById('vyB').innerText), 'repère sur la carte'); await shot(p, 'E4014-liste'); await ouvreVoyage(p);
  ok(!(await has(p, '#vyB [data-vy="photo"][data-id="p001"]')), 'photo retirée encore dans le voyage du skipper'); await clic(p, '[data-vy="retraits"]', 600);
  let t = await txt(p, '#vyB'); ok(t.split(DESIGNE.mel).length === 3 && /une personne du voyage/.test(t) && !/inconnue/.test(t), 'qui : ' + t); await sansDebord(p, 'photos retirées'); await shot(p, 'E4014-retraits');
  await clic(p, '[data-vy="dec-rem"][data-id="p001"]', 600); const a = await ph(p, id, 'p001'); ok(a.cachee === false && !('cacheePar' in a), 'remettre : ' + Object.keys(a));
  await clic(p, '[data-vy="dec-eff"][data-id="p002"]'); ok((await ph(p, id, 'p002')) && /pour de bon/.test(await txt(p, '#vyB')), 'effacée sans confirmation'); await clic(p, '[data-vy="dec-oui"]', 600);
  const E = await etat(p); ok(!E.voyages[id].cols.photos.p002 && !E.voyages[id].cols.grandes.p002 && E.voyages[id].cols.retraits.p002, 'effacer');
  /* la personne annule juste avant : la décision ne passe pas */
  await p.evaluate(id => { VYT.E.fin(); VYT.base()._cacher(id, 'p003', false); }, id); await clic(p, '[data-vy="dec-eff"]'); await clic(p, '[data-vy="dec-oui"]', 800);
  ok(/a changé entre-temps/.test(await txt(p, '#vyB')) && (await ph(p, id, 'p003')).cachee === false, 'demande changée'); ok(/Aucune photo retirée/.test(await txt(p, '#vyB')), 'liste pas relue');
  await retour(p); ok(await vue(p) === 'voyage' && await has(p, '#vyB [data-vy="photo"][data-id="p001"]'), 'la photo remise n\'est pas revenue'); return p;
});
T('E4015', '« Annuler » trop tard, ou décidé par le skipper entre-temps : dit « demande au skipper » ; au bout de neuf minutes et demie, le bouton n\'est plus proposé', async () => {
  const { g, id } = await ouvert(), p = await page(); await dansVoyage(p, DESIGNE, g); await photoEnGrand(p, 'p001'); await clic(p, '[data-vy="ret"]'); await clic(p, '[data-vy="ret-oui"]', 600);
  await p.evaluate(id => { VYT.base()._cacher(id, 'p001', true); }, id); await clic(p, '[data-vy="annuler"]', 700); ok(/demande au skipper/.test(await txt(p, '#vyA')) && !(await has(p, '[data-vy="annuler"]')), 'trop tard : ' + await txt(p, '#vyA')); await clic(p, '[data-vy="annul-ok"]'); ok(!(await vis(p, '#vyA')), 'ligne restée');
  await photoEnGrand(p, 'p002'); await clic(p, '[data-vy="ret"]'); await clic(p, '[data-vy="ret-oui"]', 600); ok(await vis(p, '[data-vy="annuler"]'), 'annuler absent');
  await p.evaluate(() => { VYT.E.annuls[0].t -= 570000; VYT.annul(); }); ok(!(await vis(p, '#vyA')), 'annuler proposé trop tard'); return p;
});

T('E4016', 'Retrait raté alors que la photo est déjà refermée : l\'échec est dit, jamais de silence', async () => {
  const { g, id } = await ouvert(), p = await page(); await dansVoyage(p, DESIGNE, g); await photoEnGrand(p, 'p001');
  await p.evaluate(() => { VYT.base().cacher = () => new Promise((_, non) => setTimeout(() => non({ code: 'resource-exhausted' }), 900)); });
  await clic(p, '[data-vy="ret"]'); await clic(p, '[data-vy="ret-oui"]', 100); await retour(p); await attend(p, () => /n'a pas été retirée/.test(document.getElementById('toast').innerText), 'échec dit', 3000);
  ok((await ph(p, id, 'p001')).cachee === false && !(await vis(p, '[data-vy="annuler"]')), 'état'); return p;
});
T('E4017', 'Couverture retirée : la carte de la liste en montre une autre au retour ; retirée ailleurs, liste restée ouverte, elle part au retour sur l\'appli', async () => {
  const { g, id } = await ouvert(), p = await page(); g.voyages[id].fiche.vedettes = ['p001', 'p002', 'p003']; const couv = () => p.evaluate(id => VYT.E.couvDe[id] || '', id); await comme(p, DESIGNE, g); await mesVoyages(p); await listePrete(p); await attend(p, id => !!VYT.E.couvDe[Object.keys(VYT.E.couvDe)[0]], 'couverture'); const un = await couv();
  await p.evaluate((id, x) => VYT.base()._cacher(id, x, true), id, un); await p.evaluate(() => { VYT.E.vuL = 0; document.dispatchEvent(new Event('visibilitychange')); }); await attend(p, () => VYT.E.etat === 'ok' && Object.keys(VYT.E.couvDe).length === 1, 'liste relue'); const deux = await couv(); ok(deux && deux !== un, 'couverture retirée encore là');
  await ouvreVoyage(p); await photoEnGrand(p, deux); await clic(p, '[data-vy="ret"]'); await clic(p, '[data-vy="ret-oui"]', 700); await retour(p); await sleep(500); const trois = await couv();
  ok(trois && trois !== deux && trois !== un && await has(p, '#vyB [data-couv="' + id + '"] img'), 'carte sans image : ' + [un, deux, trois]);
  await ouvreVoyage(p); await photoEnGrand(p, trois); await clic(p, '[data-vy="ret"]'); await clic(p, '[data-vy="ret-oui"]', 700); await retour(p); ok(!(await couv()), 'toutes retirées'); await clic(p, '[data-vy="annuler"]', 900); ok(await couv(), 'pas revenue après « Annuler »'); return p;
});
T('E4018', 'Retirée, ou accès retiré, pendant que le voyage finit de s\'ouvrir : la photo n\'apparaît pas, le voyage ne s\'affiche pas ; voyage remplacé entre-temps : relu au retour', async () => {
  for (const cas of ['photo', 'acces']) {
    const { g, id } = await ouvert(), p = await page(); await comme(p, DESIGNE, g); await mesVoyages(p); await listePrete(p); await sleep(500);
    await p.evaluate(() => { const B = VYT.base(), f = B.dossier; B.dossier = async (v, n) => { if (n === 'jours') await new Promise(r => { window.LACHE = r; }); return f(v, n); }; });
    await clic(p, '#vyB .vyc[data-vy="ouvrir"]', 600); await attend(p, () => !!window.LACHE, 'jours en attente');
    await p.evaluate((id, cas) => { const B = VYT.base(); if (cas === 'photo') B._cacher(id, 'p003', true); else B._retirer(id, 'designe@example.com'); }, id, cas); await sleep(200); await p.evaluate(() => window.LACHE());
    if (cas === 'acces') { await attend(p, () => (VYT.haut() || {}).vue === 'liste' && VYT.E.etat === 'ok', 'refusé'); ok(!(await p.evaluate(() => VYT.E.v)) && /ne peut pas s'ouvrir/.test(await txt(p, '#vyB')), 'voyage affiché sans accès'); await p.ctx.close(); continue; }
    await attend(p, () => !!VYT.E.v, 'ouvert'); await sleep(300); ok(await p.evaluate(() => VYT.E.v.photos.length === 2 && !VYT.E.v.photos.some(x => x.id === 'p003')), 'photo retirée affichée');
    await p.evaluate(() => { window.LACHE = null; const B = VYT.base(), f = B.fiche, e = B.etatFiche, neuf = x => x && Object.assign({}, x, { titre: 'Îles Refaites', maj: (x.maj || 0) + 1 }); B.dossier = async (v, n) => Object.values(B._etat().voyages[v].cols[n] || {}).length ? Object.entries(B._etat().voyages[v].cols[n]).map(([id, d]) => Object.assign({ id }, d)) : []; B.fiche = async v => neuf(await f(v)); B.etatFiche = async v => { const r = await e(v); return Object.assign({}, r, { fiche: neuf(r.fiche) }); }; VYT.E.vuA = 0; document.dispatchEvent(new Event('visibilitychange')); });
    await attend(p, () => /Îles Refaites/.test(document.getElementById('vyB').innerText), 'voyage remplacé relu', 4000); if (p.errs.length) throw new Error(p.errs.join(' | ')); await p.ctx.close();
  }
  return null;
});
T('E4019', 'Retour sur l\'appli : la liste reste à l\'écran pendant la relecture et si le réseau rate ; une relecture ratée d\'un voyage ouvert n\'empêche pas une photo retirée de partir au retour suivant', async () => {
  const { g, id } = await ouvert(), p = await page(), revient = () => p.evaluate(() => { VYT.E.vuL = VYT.E.vuA = 0; document.dispatchEvent(new Event('visibilitychange')); }); await comme(p, DESIGNE, g); await mesVoyages(p); await listePrete(p); await sleep(400);
  await p.evaluate(() => { const B = VYT.base(); window.F = B.liste; B.liste = () => new Promise((_, non) => { window.LACHE = () => non({ code: 'unavailable' }); }); document.querySelector('#vyB .vyc').dataset.meme = '1'; }); await revient(); await sleep(300);
  ok(/Îles Inventées/.test(await txt(p, '#vyB')) && await p.evaluate(() => VYT.E.etat === 'ok'), 'liste vidée pendant la relecture'); await p.evaluate(() => window.LACHE()); await sleep(300); ok(/Îles Inventées/.test(await txt(p, '#vyB')) && await has(p, '#vyB [data-meme="1"]') && await has(p, '#vyB .vyci img'), 'liste perdue après une panne');
  await p.evaluate(() => { VYT.base().liste = window.F; }); await revient(); await sleep(500); ok(await has(p, '#vyB [data-meme="1"]'), 'liste redessinée pour rien');
  await ouvreVoyage(p); await p.evaluate(() => { const B = VYT.base(); window.D = B.dossier; B.dossier = () => Promise.reject({ code: 'unavailable' }); VYT.E.fin(); VYT.E.fin = null; }); await revient(); await sleep(500); ok(await p.evaluate(() => !!VYT.E.v && !VYT.E.fin), 'suivi resté d\'une lecture ratée');
  await p.evaluate(id => { const B = VYT.base(); B.dossier = window.D; B._cacher(id, 'p003', true); }, id); await revient(); await attend(p, () => VYT.E.v && !VYT.E.v.photos.some(x => x.id === 'p003'), 'photo retirée partie', 4000); return p;
});

/* =================== PARTAGER (ticket 402) =================== */
const saisit = async (p, t) => { await p.$eval('#vyMel', (e, t) => { e.value = t; e.dispatchEvent(new Event('input', { bubbles: true })); }, t); };
const acces = p => etat(p).then(E => Object.values(E.acces).map(a => a.a + ' ' + a.v).sort());
T('E4021', 'Partager : nombre de photos vues, rappel avant le premier accès, adresse mal écrite ou douteuse signalée avant l\'envoi, doublon compté une fois, retirer puis remettre, lien sans titre', async () => {
  const { g, id } = await partage(null), p = await page(); await dansVoyage(p, SK, g); await clic(p, '[data-vy="partage"]', 600);
  let t = await txt(p, '#vyB'); ok(/Seules les personnes désignées peuvent ouvrir/.test(t) && /1 photo visible/.test(t) && /3 fermées/.test(t) && /1 retirée/.test(t) && /toi seul le vois/.test(t), 'écran : ' + t); ok(await has(p, '[data-vy="lien-env"]') && /peut alors te demander à le lire/.test(t), 'sans personne, le lien sert à demander (#535) : ' + t); await shot(p, 'E4021-partager');
  await saisit(p, 'pas une adresse'); await clic(p, '[data-vy="pa-add"]'); ok(/pas une adresse e-mail/.test(await txt(p, '#vyB')) && !(await acces(p)).length, 'adresse fausse');
  await saisit(p, ' Ami@GMIAL.com '); await clic(p, '[data-vy="pa-add"]'); ok(/ami@gmail\.com/.test(await txt(p, '#vyB')) && !(await acces(p)).length, 'faute de frappe non signalée'); await shot(p, 'E4021-doute');
  await clic(p, '[data-vy="pa-cor"]'); t = await txt(p, '#vyB'); ok(/enfants compris/.test(t) && !(await acces(p)).length, 'pas de rappel : ' + t); await shot(p, 'E4021-rappel');
  await p.evaluate(() => { const b = document.querySelector('[data-vy="pa-prev"]'); b.click(); b.click(); }); await sleep(500); ok((await acces(p)).join() === 'ami@gmail.com ' + id, 'accès : ' + await acces(p));
  await saisit(p, 'AMI@gmail.com'); await clic(p, '[data-vy="pa-add"]', 500); ok(/peut déjà ouvrir/.test(await txt(p, '#vyB')) && (await acces(p)).length === 1, 'doublon');
  await saisit(p, 'b@example.com'); await clic(p, '[data-vy="pa-add"]', 500); ok((await acces(p)).length === 2 && !/enfants compris/.test(await txt(p, '#vyB')), 'second accès');
  await clic(p, '#vyB [data-vy="pa-ote"]', 500); ok((await acces(p)).length === 1 && /Accès retiré/.test(await txt(p, '#vyB')), 'retirer'); await clic(p, '[data-vy="pa-rem"]', 500); ok((await acces(p)).length === 2, 'remettre');
  await p.evaluate(() => { window.PARTI = null; Object.defineProperty(navigator, 'share', { configurable: true, value: async o => { window.PARTI = o; } }); }); await clic(p, '[data-vy="lien-env"]'); const m = await p.evaluate(() => window.PARTI.text);
  ok(m.includes('#voy?v=' + id.replace(/-/g, 'Z')) && !/Inventées|2021|Factice/.test(m), 'message : ' + m); await sansDebord(p, 'partager'); await shot(p, 'E4021-accès'); return p;
});
T('E3521', 'Partager : les personnes déjà désignées sur un autre voyage se cochent ; rappel avant le premier accès, un statut pour toutes, elles quittent la liste (3.5.2)', async () => {
  const { g, id } = await partage(null), autre = id + 'b';
  g.voyages[autre] = JSON.parse(JSON.stringify(g.voyages[id])); g.voyages[autre].fiche.titre = 'Caps Inventés';
  for (const [a, n] of [['camille@example.com', 'Camille'], ['sacha@example.com', 'Sacha']]) g.acces[autre + '_' + a] = { v: autre, a, p: SK.uid, n };
  const p = await page(); await dansVoyage(p, SK, g); await clic(p, '[data-vy="partage"]', 600);
  let t = await txt(p, '#vyB'); ok(/Déjà dans tes équipages/i.test(t) && /Camille/.test(t) && /Caps Inventés/.test(t) && /Coche une personne/.test(t), 'liste : ' + t); ok(await p.$eval('[data-vy="pa-lot"]', e => e.disabled), 'bouton actif sans choix');
  await clic(p, '[data-pac="camille@example.com"]', 300); await clic(p, '[data-pac="sacha@example.com"]', 300); ok(/à 2 personnes/.test(await txt(p, '[data-vy="pa-lot"]')), 'compte');
  await sansDebord(p, 'partager'); await shot(p, 'E3521-coches');
  const la = () => etat(p).then(E => Object.values(E.acces).filter(x => x.v === id).map(x => x.a + ' ' + x.s).sort());
  await clic(p, '[data-vy="pa-lot"]', 300); ok(/enfants compris/.test(await txt(p, '#vyB')) && !(await la()).length, 'rappel avant le premier accès');
  await clic(p, '[data-vy="pa-prev"]', 900);
  assert(await la(), ['camille@example.com invite', 'sacha@example.com invite']);
  t = await txt(p, '#vyB'); ok(!/Déjà dans tes équipages/i.test(t) && /Peuvent ouvrir \(2\)/i.test(t), 'après : ' + t);
  await clic(p, '[data-vy="pa-ote"][aria-label="Retirer camille@example.com"]', 900);
  ok(!(await p.$eval('[data-pac="camille@example.com"]', e => e.checked)) && await p.$eval('[data-vy="pa-lot"]', e => e.disabled), 'revient cochée après le retrait'); return p;
});
T('E3522', 'Croisière à venir : dans « Qui a accès », cocher d\'anciens équipiers prépare un mail avec le lien en copie cachée ; ceux déjà entrés ne sont pas proposés ; rien n\'est écrit (3.5.2)', async () => {
  const { g, id } = await partage(null), p = await page();
  for (const [a, n] of [['camille@example.com', 'Camille'], ['sacha@example.com', 'Sacha'], ['dedans@example.com', 'Dedans'], ['retire@example.com', 'Retiré']]) g.acces[id + '_' + a] = { v: id, a, p: SK.uid, n };
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('rec:ion27:porte-essai', '1'); } catch (_) { /* page vide */ } });
  await comme(p, SK, g);
  await clic(p, '[data-skmenu]', 800);
  await clic(p, '#crB [data-a="skGoogle"]', 2500); /* le skipper devient propriétaire : « Qui a accès » paraît */
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.porte = d.porte || { etat: 'on', code: '', membres: {}, bannis: {} }; d.porte.membres.x = { uid: 'x', a: 'dedans@example.com' }; d.porte.bannis['retire@example.com'] = { a: 'retire@example.com' }; localStorage.setItem('ion27db:demo', JSON.stringify(d)); });
  await p.reload({ waitUntil: 'load' }); await sleep(2500); await clic(p, '[data-skmenu]', 1200);
  await attend(p, () => !!document.querySelector('#crewP [data-inv="voir"]'), 'bouton');
  const avant = JSON.stringify((await etat(p)).acces);
  await clic(p, '#crewP [data-inv="voir"]', 900); await clic(p, '[data-inv-a="camille@example.com"]', 300);
  const h = await p.$eval('#invMail', e => e.getAttribute('href')); ok(/^mailto:\?bcc=camille@example\.com&subject=/.test(h) && /%23k%3Ddemo/.test(h) && !/sacha/.test(h), 'mail : ' + h);
  await p.$eval('#invMail', e => e.scrollIntoView({ block: 'center' })); await shot(p, 'E3522-mail');
  ok(!(await has(p, '[data-inv-a="dedans@example.com"]')) && !(await has(p, '[data-inv-a="retire@example.com"]')), 'inscrit ou retiré proposé');
  await clic(p, '#crewP [data-po="couper"]', 900); ok((await p.$eval('#invMail', e => e.getAttribute('href'))) !== h, 'mail resté sur l\'ancien lien'); ok(JSON.stringify((await etat(p)).acces) === avant, 'écrit dans la base'); return p;
});
T('E3541', 'Sans lien : le skipper désigne une adresse, la voit « Attendu », la prévient puis la retire (#551)', async () => {
  const { g } = await partage(null), p = await page();
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('rec:ion27:porte-essai', '1'); } catch (_) { /* page vide */ } });
  await comme(p, SK, g); await clic(p, '[data-skmenu]', 800); await clic(p, '#crB [data-a="skGoogle"]', 2500);
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.porte = { etat: 'on', code: '', membres: {}, bannis: {} }; localStorage.setItem('ion27db:demo', JSON.stringify(d)); });
  await p.reload({ waitUntil: 'load' }); await sleep(2500); await clic(p, '[data-skmenu]', 1200);
  await attend(p, () => !!document.querySelector('#attF'), 'formulaire'); await clic(p, '#crB .skl [data-skr="acces"]', 400); if (await has(p, '#crB [data-skp="equipage"]')) await clic(p, '#crB [data-skp="equipage"]', 400);
  ok(await vis(p, '#attF') && !(await has(p, 'section[data-sk$="/autre"]')), 'les accès ne sont pas tous sur la page de l\'équipage');
  await p.type('#attF [name="m"]', 'Lou@Example.com'); await p.type('#attF [name="n"]', 'Lou'); await clic(p, '#attF button', 1200);
  let t = await txt(p, '#crewP'); ok(/Lou[\s\S]*lou@example\.com · Attendu, pas encore entré/.test(t), 'attendu : ' + t);
  const h = await p.$eval('#crewP a[href^="mailto:?bcc=lou"]', e => e.getAttribute('href')); ok(/connecte-toi/i.test(decodeURIComponent(h)) && !/%23k%3D/.test(h), 'message : ' + h);
  await p.evaluate(() => { document.getElementById('porte') && document.getElementById('porte').classList.remove('on'); document.documentElement.classList.remove('aporte'); const o = document.getElementById('ouv'); if (o) o.remove(); }); await p.$eval('#attF', e => e.scrollIntoView({ block: 'center' })); await shot(p, 'E3541-attendu'); await sansDebord(p, 'qui a accès');
  await clic(p, '#crewP [data-po="oublier"]', 1200);
  t = await txt(p, '#crewP'); ok(!/Attendu, pas encore entré/.test(t) && /Retirés/.test(t), 'après retrait : ' + t); return p;
});
T('E3542', 'Sans lien : la personne désignée voit « Tu es attendu à bord » dans « Mes voyages » et embarque ; rien pour une autre clé de recette (#551)', async () => {
  const { g } = await partage(), p = await page();
  await p.evaluateOnNewDocument(() => { window.VY_ATTENDUS = [{ k: 'rec_abc123', t: 'k', v: 'Croisière Inventée', p: 'x' }, { k: 'vraie999', t: 'k', v: 'Jamais ici', p: 'x' }]; window.VY_EMBARQUE = { autre: 'autre@example.com' }; });
  await comme(p, DESIGNE, g); await mesVoyages(p); await listePrete(p);
  await attend(p, () => !!document.querySelector('#vyB [data-vy="embarquer"]'), 'carte');
  const t = await txt(p, '#vyB'); ok(/Tu es attendu à bord[\s\S]*Croisière Inventée/i.test(t) && !/Jamais ici/.test(t), 'carte : ' + t); await shot(p, 'E3542-attendu'); await sansDebord(p, 'attendu');
  await clic(p, '#vyB [data-vy="embarquer"]', 600); ok(/autre@example\.com/.test(await txt(p, 'body')), 'autre compte pas dit');
  await p.evaluate(() => { window.VY_EMBARQUE = { ok: true }; }); await clic(p, '#vyB [data-vy="embarquer"]', 2500);
  ok(/k=abc123/.test(await p.evaluate(() => location.hash + ' ' + (localStorage.getItem('rec:ion27:k') || localStorage.getItem('ion27:k') || ''))), 'clé pas ouverte'); return p;
});
T('E3631', 'Donner un accès depuis la page des voyages : bouton en haut, prénom et statut choisis avant de cocher ; la croisière à venir en « Équipier » (#563)', async () => {
  const { g, id } = await partage(null), p = await page();
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('rec:ion27:porte-essai', '1'); } catch (_) { /* page vide */ } });
  await comme(p, SK, g); await clic(p, '[data-skmenu]', 800); await clic(p, '#crB [data-a="skGoogle"]', 2500);
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.porte = { etat: 'on', code: '', membres: {}, bannis: {} }; localStorage.setItem('ion27db:demo', JSON.stringify(d)); });
  await p.reload({ waitUntil: 'load' }); await sleep(2500); await p.evaluate(() => { const o = document.getElementById('ouv'); if (o) o.remove(); const q = document.getElementById('porte'); if (q) q.classList.remove('on'); document.documentElement.classList.remove('aporte'); });
  await mesVoyages(p); await listePrete(p);
  ok(await p.$eval('#vyB [data-vy="personnes"]', e => e.getBoundingClientRect().bottom < innerHeight && /Donner un accès/.test(e.textContent)), 'bouton pas en haut'); await shot(p, 'E3631-liste');
  await clic(p, '[data-vy="personnes"]', 600); await saisit(p, 'lou@example.com'); await clic(p, '[data-vy="pa-add"]', 900);
  await attend(p, () => !!document.querySelector('[data-pak]'), 'croisière à venir', 8000);
  await p.type('#vyPrenom', 'Lou'); await clic(p, 'input[name="vyst"][value="equipier"]', 200);
  await clic(p, '[data-pav="' + id + '"]', 500); await clic(p, '[data-vy="pa-prev"]', 900);
  const a = (await etat(p)).acces[id + '_lou@example.com']; ok(a && a.s === 'equipier' && a.n === 'Lou', 'accès : ' + JSON.stringify(a));
  await clic(p, '[data-pak]', 1500); const t = await txt(p, '#vyB'); ok(/À venir · Équipier · attendu, pas encore entré/.test(t) && /Équipier/.test(t), 'à venir : ' + t);
  await shot(p, 'E3631-personne'); await sansDebord(p, 'donner un accès'); return p;
});
T('E3632', 'Une personne retirée, cochée depuis « Donner un accès » sans avoir ouvert le menu skipper : confirmation demandée (#551)', async () => {
  const { g } = await partage(null), p = await page(), dits = [];
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('rec:ion27:porte-essai', '1'); } catch (_) { /* page vide */ } });
  await comme(p, SK, g); await clic(p, '[data-skmenu]', 800); await clic(p, '#crB [data-a="skGoogle"]', 2500);
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.porte = { etat: 'on', code: '', membres: {}, bannis: { 'lou@example.com': { a: 'lou@example.com' } } }; localStorage.setItem('ion27db:demo', JSON.stringify(d)); });
  await p.reload({ waitUntil: 'load' }); await sleep(2500); await p.evaluate(() => { const o = document.getElementById('ouv'); if (o) o.remove(); const q = document.getElementById('porte'); if (q) q.classList.remove('on'); document.documentElement.classList.remove('aporte'); });
  await mesVoyages(p); await listePrete(p); await clic(p, '[data-vy="personnes"]', 600); await saisit(p, 'lou@example.com'); await clic(p, '[data-vy="pa-add"]', 900);
  await attend(p, () => !!document.querySelector('[data-pak]'), 'croisière à venir', 8000);
  p.on('dialog', d => dits.push(d.message())); await clic(p, '[data-pak]', 1500);
  ok(dits.some(m => /Tu avais retiré lou@example\.com/.test(m)), 'pas de confirmation : ' + JSON.stringify(dits)); return p;
});
T('E4040', 'Partager : un redessin pendant la frappe garde le texte et le curseur dans l\'adresse et le prénom', async () => {
  const { g } = await partage(null), p = await page(); await dansVoyage(p, SK, g); await clic(p, '[data-vy="partage"]', 600);
  for (const [s, a, b] of [['#vyMel', 'ami@exam', 'ple.com'], ['#vyPrenom', 'Cami', 'lle']]) {
    await p.click(s); await p.type(s, a); await p.evaluate(() => VYT.redessine()); await p.keyboard.type(b);
    const v = await p.$eval(s, e => e.value); ok(v === a + b, s + ' : ' + v);
  } return p;
});
T('E6121', 'Anciens voyages : l\'équipage à venir, entré ou seulement désigné, est proposé dans « Donner un accès » et « Partager » (#612)', async () => {
  const { g } = await partage(null), p = await page();
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('rec:ion27:porte-essai', '1'); } catch (_) { /* page vide */ } });
  await comme(p, SK, g); await clic(p, '[data-skmenu]', 800); await clic(p, '#crB [data-a="skGoogle"]', 2500);
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.porte = { etat: 'on', code: '', bannis: {}, membres: { x: { uid: 'x', a: 'bord@example.com', n: 'Sacha' } }, attendus: { 'lou@example.com': { a: 'lou@example.com', n: 'Lou' } } }; localStorage.setItem('ion27db:demo', JSON.stringify(d)); });
  await p.reload({ waitUntil: 'load' }); await sleep(2500); await p.evaluate(() => { const o = document.getElementById('ouv'); if (o) o.remove(); const q = document.getElementById('porte'); if (q) q.classList.remove('on'); document.documentElement.classList.remove('aporte'); });
  await mesVoyages(p); await listePrete(p); await clic(p, '[data-vy="personnes"]', 900);
  let t = await txt(p, '#vyB'); ok(/Équipages à venir[\s\S]*Lou[\s\S]*lou@example\.com/i.test(t) && /Sacha/.test(t), 'donner un accès : ' + t); await shot(p, 'E6121-personnes'); await sansDebord(p, 'personnes');
  await clic(p, '[data-vy="pa-qui"][data-id="lou@example.com"]', 700); ok(await p.$eval('#vyPrenom', e => e.value) === 'Lou', 'prénom pas repris');
  await retour(p); await retour(p); await ouvreVoyage(p); await clic(p, '#vyB [data-vy="partage"]', 900);
  t = await txt(p, '#vyB'); ok(/Lou/.test(t) && /Sacha/.test(t) && /Croisière à venir/.test(t), 'partager : ' + t); return p;
});
T('E4022', 'Partager sans réseau ou avec une réponse perdue : rien n\'est dit fait à tort, rien ne part en retard', async () => {
  const { g } = await partage(), p = await page(); await dansVoyage(p, SK, g); await clic(p, '[data-vy="partage"]', 600);
  await p.setOfflineMode(true); await saisit(p, 'tard@example.com'); await clic(p, '[data-vy="pa-add"]', 400); ok(/Il faut du réseau : rien n'est partagé/.test(await txt(p, '#vyB')), 'hors ligne : ' + await txt(p, '#vyB')); await p.setOfflineMode(false); await sleep(1200); ok((await acces(p)).length === 1, 'parti en retard');
  ok(await p.$eval('#vyMel', e => e.value) === 'tard@example.com', 'saisie perdue');
  await p.evaluate(() => VYT.base()._panne({ apres: 0, code: 'timeout', ecrit: true })); await clic(p, '[data-vy="pa-add"]', 500); let t = await txt(p, '#vyB'); ok(/tard@example\.com/.test(t) && !/pas marché|sait pas/.test(t), 'écrit sans réponse : ' + t);
  await p.evaluate(() => VYT.base()._panne({ apres: 0, code: 'timeout' })); await clic(p, '#vyB [data-vy="pa-ote"]', 500); t = await txt(p, '#vyB'); ok(/Ça n'a pas marché/.test(t) && !/Accès retiré/.test(t) && (await acces(p)).length === 2, 'retrait raté : ' + t); return p;
});
T('E4023', 'Par personne : cocher deux voyages, la même chose se lit depuis chaque voyage ; décocher retire', async () => {
  const { g, id } = await partage(null), id2 = 'rec-' + 'cd'.repeat(10), p = await page(); g.voyages[id2] = JSON.parse(JSON.stringify(g.voyages[id])); g.voyages[id2].fiche.titre = 'Archipel Fictif';
  await comme(p, SK, g); await mesVoyages(p); await listePrete(p); await clic(p, '[data-vy="personnes"]', 600); await saisit(p, 'ancien@example.com'); await clic(p, '[data-vy="pa-add"]', 500); ok(await vue(p) === 'personne', 'vue');
  for (const v of [id, id2]) { await clic(p, '[data-pav="' + v + '"]', 400); await clic(p, '[data-vy="pa-prev"]', 500); }
  ok((await acces(p)).length === 2 && (await p.$$eval('[data-pav]', L => L.filter(x => x.checked).length)) === 2, 'cases'); await shot(p, 'E4023-personne'); await sansDebord(p, 'personne');
  await clic(p, '[data-pav="' + id2 + '"]', 500); ok((await acces(p)).join() === 'ancien@example.com ' + id, 'décocher'); await retour(p); ok(/ancien@example\.com[\s\S]*1 voyage/.test(await txt(p, '#vyB')), 'liste des personnes'); await retour(p);
  await clic(p, '#vyB .vyc[data-id="' + id + '"]', 700); await clic(p, '[data-vy="partage"]', 500); ok(/ancien@example\.com/.test(await txt(p, '#vyB')), 'pas la même chose depuis le voyage'); return p;
});
const lienDe = id => 'voy?v=' + id.replace(/-/g, 'Z');
T('E4830', 'Statuts : « Invité » proposé avec le prénom ; la personne désignée voit « Qui a accès » sans adresse et n\'a pas de bouton d\'ajout ; changé en « Équipier », elle l\'a (#483)', async () => {
  const { g, id } = await partage(null), p = await page(); await dansVoyage(p, SK, g); await clic(p, '[data-vy="partage"]', 600);
  ok(await p.$eval('input[name="vyst"][value="invite"]', e => e.checked), '« Invité » pas proposé');
  await p.type('#vyPrenom', 'Camille'); await saisit(p, 'camille@example.com'); await clic(p, '[data-vy="pa-add"]', 300); await clic(p, '[data-vy="pa-prev"]', 800);
  let E = await etat(p), a = E.acces[id + '_camille@example.com'];
  ok(a && a.s === 'invite' && a.n === 'Camille', 'accès : ' + JSON.stringify(a));
  ok(JSON.stringify(E.voyages[id].cols.equipage.acces.l) === '[{"n":"Camille","s":"invite"}]', 'liste : ' + JSON.stringify(E.voyages[id].cols.equipage));
  await sansDebord(p, 'partager avec statuts'); await shot(p, 'E4830-partager');
  const d = await page(), moi = Object.assign({}, DESIGNE, { mel: 'camille@example.com' }); await dansVoyage(d, moi, E);
  await attend(d, () => VYT.E.plus && VYT.E.plus.statut === 'invite' && !document.querySelector('#vyB [data-vy="ajout"]'), 'un invité ne doit pas pouvoir ajouter', 8000);
  await clic(d, '#vyB .vyrub [data-vy="qui"]', 600);
  const t = await txt(d, '#vyB'); ok(/Camille/.test(t) && /Invité/.test(t) && /Skipper/.test(t) && !/@/.test(t), 'Qui a accès : ' + t); await shot(d, 'E4830-qui'); await sansDebord(d, 'qui a accès');
  await clic(p, '[data-vy="pa-st"]', 300); ok(await has(p, '[name="vystm"]') && (await etat(p)).acces[id + '_camille@example.com'].s === 'invite', '« Changer » a déjà écrit');
  await clic(p, '[name="vystm"][value="equipier"]', 200); await clic(p, '[data-vy="pa-st-non"]', 400); ok((await etat(p)).acces[id + '_camille@example.com'].s === 'invite', '« Annuler » a écrit');
  await clic(p, '[data-vy="pa-st"]', 300); await p.$eval('[name="vystm"][value="equipier"]', e => e.click()); await clic(p, '[data-vy="pa-st-ok"]', 800); E = await etat(p); a = E.acces[id + '_camille@example.com']; ok(a.s === 'equipier' && a.n === 'Camille', 'statut pas changé : ' + JSON.stringify(a));
  const e = await page(); await dansVoyage(e, moi, E); await attend(e, () => VYT.E.plus && VYT.E.plus.statut === 'equipier' && !!document.querySelector('#vyB [data-vy="ajout"]'), 'équipier sans bouton d\'ajout', 8000);
  /* le choix de l'écran l'emporte sur le statut que la personne a sur un autre voyage */
  const E2 = await etat(p); E2.acces['rec-autre_camille@example.com'] = { v: 'rec-autre', a: 'camille@example.com', p: SK.uid, s: 'equipier', n: 'Camille' }; delete E2.acces[id + '_camille@example.com'];
  const q = await page(); await dansVoyage(q, SK, E2); await clic(q, '#vyB [data-vy="partage"]', 600); await saisit(q, 'camille@example.com'); await clic(q, '[data-vy="pa-add"]', 300); if (await has(q, '[data-vy="pa-prev"]')) await clic(q, '[data-vy="pa-prev"]', 800);
  a = (await etat(q)).acces[id + '_camille@example.com']; ok(a && a.s === 'invite' && a.n === 'Camille', 'statut de l\'écran ignoré : ' + JSON.stringify(a));
  /* une copie gardée par un invité, rouverte sans réseau : pas de bouton d'ajout */
  const E3 = await etat(q), h = await page(); await dansVoyage(h, moi, E3); await attend(h, () => VYT.E.plus && VYT.E.plus.statut === 'invite', 'statut lu', 8000);
  await clic(h, '#vyB [data-vy="garder"]', 600); if (await has(h, '#vyB [data-vy="g-oui"]')) await clic(h, '#vyB [data-vy="g-oui"]', 1500); await sleep(1500);
  await clic(h, '#vyP [data-vy="fermer"]', 600); await h.setOfflineMode(true); await h.evaluate(() => { VYT.base().monStatut = () => Promise.reject({ code: 'reseau' }); });
  await mesVoyages(h); await sleep(1500); await ouvreVoyage(h); await sleep(1500);
  ok(await h.evaluate(() => VYT.E.v.copie === true) && !(await has(h, '#vyB [data-vy="ajout"]')), 'un invité hors ligne voit « Ajouter »'); await h.setOfflineMode(false);
  /* « Mes voyages » après un redémarrage relit sans statut : la copie garde le sien */
  const garde = await h.evaluate(async v => { delete VYT.statuts[v]; const lu = Object.assign({}, VYT.E.v, { copie: false, uid: VYT.compte() }); delete lu.statut; await VYT.copieMaj(lu); return (await VYT.copieLit(v)).statut; }, id);
  ok(garde === 'invite', 'statut de la copie effacé : ' + garde);
  /* accès d'avant la 3.2, sans liste écrite : le propriétaire la rattrape en ouvrant son voyage */
  const E4 = await etat(p); delete E4.voyages[id].cols.equipage; const r = await page(); await dansVoyage(r, SK, E4);
  await attend(r, () => VYT.base()._etat().voyages[Object.keys(VYT.base()._etat().voyages)[0]].cols.equipage, 'liste pas rattrapée', 8000);
  return p;
});
T('E5120', 'Album Google Photos : lien refusé s\'il n\'en est pas un, chiffré en base, ouvert par la personne désignée, réseau demandé hors ligne (#512)', async () => {
  const { g, id } = await partage(), p = await page(), lien = 'https://photos.app.goo.gl/EssaiInvente1'; await dansVoyage(p, SK, g);
  await clic(p, '#vyB [data-vy="alb"]', 400); await p.type('#vyAlbU', 'https://exemple.com/x'); await clic(p, '[data-vy="alb-ok"]', 400); ok(/Google Photos/.test(await txt(p, '#vyAlb [role="alert"]')), 'mauvais lien accepté');
  await p.$eval('#vyAlbU', (e, v) => { e.value = v; }, lien); await clic(p, '[data-vy="alb-ok"]', 900);
  const E = await etat(p), C = E.voyages[id].cols; ok(C.equipage.album.c && C.cle.album.k && !JSON.stringify(E).includes('EssaiInvente'), 'lien en clair ou absent : ' + JSON.stringify(C.equipage));
  const d = await page(); await dansVoyage(d, DESIGNE, E); await attend(d, () => !!document.querySelector('#vyAlb a'), 'album absent', 8000);
  ok(await d.$eval('#vyAlb a', a => a.href + ' ' + a.rel) === lien + ' noopener noreferrer', 'lien'); ok(!(await has(d, '#vyAlb [data-vy="alb"]')), 'la personne désignée ne le change pas'); await shot(d, 'E5120-album');
  await d.setOfflineMode(true); await d.evaluate(() => { dispatchEvent(new Event('offline')); }); await clic(d, '#vyB .vybas [data-id="album"]', 400);
  ok(/demande du réseau/.test(await txt(d, '#vyAlb')), 'hors ligne : ' + await txt(d, '#vyAlb')); await d.setOfflineMode(false);
  await clic(p, '#vyB [data-vy="alb"]', 300); await clic(p, '[data-vy="alb-ote"]', 900); const F2 = (await etat(p)).voyages[id].cols; ok(!(F2.equipage || {}).album && !(F2.cle || {}).album, 'lien pas ôté');
  return p;
});
T('E4550', 'Gabarit des voyages passés : « Mes voyages » à gauche, Urgences en haut, rubriques Carte, Météo, Accès, Ce voyage ; journée « Le voyage » (#455)', async () => {
  const { g } = await partage(), p = await page(); await dansVoyage(p, SK, g);
  const haut = () => p.$$eval('#vyP .px button', L => L.filter(b => b.getClientRects().length).map(b => { const r = b.getBoundingClientRect(); return [b.textContent, (r.left + r.right) / 2 / innerWidth]; }));
  let h = await haut(); ok(h.map(x => x[0]).join() === '‹ Mes voyages' && h[0][1] < .3 && await vis(p, '#urgTop'), 'en haut (sur téléphone la barre commune tient lieu de croix) : ' + JSON.stringify(h));
  const rub = await p.$$eval('#vyB .vyrub b', L => L.map(b => b.textContent).join()); ok(rub === 'La carte,Météo,Ajouter le bateau,Accès et partage,Photos,Ce voyage', 'rubriques : ' + rub); ok(await vis(p, '#accB'), 'barre commune absente'); await sansDebord(p, 'gabarit');
  await clic(p, '.vyrub [data-id="gerer"]', 300); ok(await vis(p, '#vyG') && !(await vis(p, '#vyB .cnjour')), 'Ce voyage'); await shot(p, 'E4550-gerer'); await retour(p);
  await clic(p, '.vyrub [data-id="meteo"]', 300); ok(await vis(p, '#vyB .vygraf') && await vis(p, '#vyB .vytraj'), 'Météo'); await shot(p, 'E4550-meteo'); await retour(p);
  await clic(p, '.vyjrs', 300); await clic(p, '#vyB .cnjour', 600); h = await haut(); ok(h[0][0] === '‹ Les jours', 'journée : ' + h[0][0]); await shot(p, 'E4550-jour');
  await retour(p); h = await haut(); ok(h[0][0] === '‹ Le voyage', 'les jours : ' + h[0][0]);
  return p;
});
T('E4024', 'Lien direct : connecté, on arrive sur le voyage ; l\'adresse est nettoyée, l\'identifiant ne reste nulle part ; « retour » mène à la liste puis à l\'accueil ; touché appli ouverte, il ouvre sans recharger', async () => {
  const { g, id } = await ouvert(), p = await page(), titre = async () => p.title(); await comme(p, DESIGNE, g); const t0 = await titre();
  await comme(p, DESIGNE, g, { hash: lienDe(id) }); await attend(p, () => (VYT.haut() || {}).vue === 'voyage' && !!VYT.E.v, 'voyage ouvert par le lien'); ok(/Îles Inventées/.test(await txt(p, '#vyB')), 'voyage'); ok(await titre() === t0, 'titre de l\'onglet changé'); await shot(p, 'E4024-lien');
  const trace = () => p.evaluate(id => { const x = id.slice(4), r = JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + location.href; return r.includes(x) || location.href.includes('voy?v='); }, id); ok(!(await trace()), 'identifiant resté : ' + await p.evaluate(() => location.href));
  await retour(p); ok(await vue(p) === 'liste', 'retour 1 : ' + await vue(p)); await listePrete(p); await retour(p); ok(!(await vue(p)) && !(await trace()), 'retour 2'); 
  await p.evaluate(() => { window.MARQUE = 1; }); await p.evaluate(h => { location.hash = h; }, lienDe(id)); await attend(p, () => (VYT.haut() || {}).vue === 'voyage' && !!VYT.E.v, 'lien touché appli ouverte'); ok(await p.evaluate(() => window.MARQUE === 1), 'rechargé'); await sleep(300); ok(!(await trace()), 'identifiant resté (2)');
  await retour(p); await retour(p); ok(!(await vue(p)) && !(await trace()), 'fermé'); return p;
});
T('E4025', 'Lien direct sans droit : même écran que le voyage existe ou non, ni titre ni nombre, le compte utilisé est montré ; sans Google, connexion d\'abord ; sans réseau, jamais l\'écran de refus', async () => {
  const { g, id } = await ouvert('quelquun@example.com'), p = await page(), vu = [];
  for (const h of [id, 'rec-' + '9'.repeat(20), 'autre-voyage']) { await comme(p, DESIGNE, g, { hash: lienDe(h) }); await attend(p, () => VYT.E.lienE === 'refus', 'refus'); vu.push(await txt(p, '#vyB')); }
  ok(vu[0] === vu[1] && vu[1] === vu[2] && /ne peut pas s'ouvrir avec ce compte/.test(vu[0]) && vu[0].includes(DESIGNE.mel) && !/Inventées|2021/.test(vu[0]), 'écrans : ' + JSON.stringify(vu)); await shot(p, 'E4025-refus');
  await clic(p, '#vyP [data-vy="fermer"]', 500); ok(await p.evaluate(() => !/voy\?v=/.test(location.href) && !/autre.?voyage/.test(JSON.stringify(localStorage))), 'reste après un refus');
  await comme(p, { uid: 'u-designe', google: false, mel: 'quelquun@example.com', chef: false }, g, { hash: lienDe(id) }); await attend(p, () => VYT.E.lienE === 'google', 'connexion demandée'); ok(!/Inventées/.test(await txt(p, '#vyB')) && /voy\?v=/.test(await p.evaluate(() => location.hash)), 'avant connexion'); await shot(p, 'E4025-google');
  await clic(p, '[data-vy="lien-g"]', 900); await attend(p, () => (VYT.haut() || {}).vue === 'voyage' && !!VYT.E.v, 'voyage après connexion');
  await comme(p, DESIGNE, (await ouvert()).g, { hash: 'k=demo' }); await p.setOfflineMode(true); await p.evaluate(h => { location.hash = h; }, lienDe(id)); await attend(p, () => VYT.E.lienE === 'reseau', 'sans réseau'); ok(/Il faut du réseau/.test(await txt(p, '#vyB')) && !/ce compte/.test(await txt(p, '#vyB')), 'refus montré sans réseau'); await p.setOfflineMode(false); await clic(p, '[data-vy="lien-re"]', 900); await attend(p, () => (VYT.haut() || {}).vue === 'voyage' && !!VYT.E.v, 'ouvert après réessai'); return p;
});
T('E4026', 'Lien direct : il ouvre le voyage dès le premier toucher, sans rien à allumer ; chez un visiteur, il ouvre sans l\'inscrire, et « Mes voyages » reste sur l\'accueil', async () => {
  const { g, id } = await ouvert(), p = await page(); await comme(p, DESIGNE, g, { hash: lienDe(id) }); await attend(p, () => (VYT.haut() || {}).vue === 'voyage' && !!VYT.E.v, 'ouvert au premier toucher');
  await p.goto('about:blank'); await p.goto(BASE + '/index.html?local#v=vis123', { waitUntil: 'load' }); await sleep(1200); ok(await has(p, '#goVoy') === false, 'bouton chez un visiteur sans voyage');
  await p.evaluate(h => { location.hash = h; }, lienDe(id)); await attend(p, () => (VYT.haut() || {}).vue === 'voyage' && !!VYT.E.v, 'voyage chez un visiteur'); const t = await txt(p, '#vyB'); ok(/Îles Inventées/.test(t), 'voyage visiteur');
  await retour(p); ok(!/À venir/i.test(await txt(p, '#vyB')), 'croisière 2027 montrée à un visiteur'); await clic(p, '#vyP [data-vy="fermer"]', 500); ok(await vis(p, '#goVoy'), 'pas d\'entrée sur l\'accueil ensuite');
  ok(!/"rec:ion27:me|"rec:ion27:k"/.test(await p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => /vis123/.test(k))))), 'visiteur inscrit'); return p;
});

T('E4027', 'Par personne : le rappel demandé pour une personne ne reste pas quand on passe à une autre ; l\'accès ne part jamais à la mauvaise adresse', async () => {
  const { g, id } = await partage(null), id2 = 'rec-' + 'cd'.repeat(10), p = await page(); g.voyages[id2] = JSON.parse(JSON.stringify(g.voyages[id])); g.voyages[id2].fiche.titre = 'Archipel Fictif'; g.acces[id2 + '_b@example.com'] = { v: id2, a: 'b@example.com', p: SK.uid };
  await comme(p, SK, g); await mesVoyages(p); await listePrete(p); await clic(p, '[data-vy="personnes"]', 600); await saisit(p, 'a@example.com'); await clic(p, '[data-vy="pa-add"]', 500); await clic(p, '[data-pav="' + id + '"]', 400); ok(await has(p, '[data-vy="pa-prev"]'), 'rappel attendu');
  await retour(p); await clic(p, '[data-vy="pa-qui"]', 500); ok(/b@example\.com/.test(await txt(p, '#vyB h2')) && !(await has(p, '[data-vy="pa-prev"]')), 'rappel d\'une autre personne'); ok((await acces(p)).length === 1, 'accès donné');
  await clic(p, '[data-pav="' + id + '"]', 400); await clic(p, '[data-vy="pa-prev"]', 500); ok((await acces(p)).join() === ['b@example.com ' + id, 'b@example.com ' + id2].sort().join(), 'accès : ' + await acces(p)); return p;
});
T('E4028', 'Adresse retouchée après « Tu voulais dire » : elle n\'est pas perdue ; un échec dit après changement de personne ne se colle pas sous un autre nom', async () => {
  const { g, id } = await partage(null), p = await page(); await comme(p, SK, g); await mesVoyages(p); await listePrete(p); await clic(p, '[data-vy="personnes"]', 600); await saisit(p, 'x@gmial.com'); await clic(p, '[data-vy="pa-add"]', 300);
  await saisit(p, 'x@hotmial.com'); await clic(p, '[data-vy="pa-tel"]', 300); ok(/hotmail\.com/.test(await txt(p, '#vyB')) && await vue(p) === 'personnes', 'nouvelle faute pas signalée');
  await saisit(p, 'a@example.com'); await clic(p, '[data-vy="pa-cor"]', 400);
  ok(await vue(p) === 'personne' && /a@example\.com/.test(await txt(p, '#vyB h2')), 'saisie perdue : ' + await txt(p, '#vyB')); await clic(p, '[data-pav="' + id + '"]', 300);
  await p.evaluate(() => { VYT.base().designer = () => new Promise((_, non) => setTimeout(() => non({ code: 'resource-exhausted' }), 900)); }); await clic(p, '[data-vy="pa-prev"]', 100); await retour(p); await attend(p, () => /juste avant/.test(document.getElementById('toast').innerText), 'échec dit', 3000); ok(!/limite/.test(await txt(p, '#vyB')), 'message collé au mauvais écran'); return p;
});

T('E4029', 'Lien direct sans droit : « Demander au skipper » ; lui voit la demande sur sa liste, l\'accepte, et la personne ouvre le voyage (#535)', async () => {
  const { g, id } = await ouvert('quelquun@example.com'), p = await page(); await comme(p, DESIGNE, g, { hash: lienDe(id) }); await attend(p, () => VYT.E.lienE === 'refus', 'refus');
  ok(!(await acces(p)).some(a => a.startsWith(DESIGNE.mel)), 'déjà désignée'); await clic(p, '[data-vy="lien-dem"]', 600); ok(/Demande envoyée/.test(await txt(p, '#vyB')) && !/Inventées/.test(await txt(p, '#vyB')), 'envoi : ' + await txt(p, '#vyB')); await shot(p, 'E4029-envoyée');
  const demande = await etat(p); ok(!Object.values(demande.acces).some(a => a.a === DESIGNE.mel), 'la demande a donné un droit');
  await comme(p, SK, demande); await mesVoyages(p); await listePrete(p); await attend(p, () => /1 demande de lecture/.test(document.getElementById('vyB').innerText), 'repère sur la liste');
  await ouvreVoyage(p); ok(/1$/.test(await txt(p, '#vyB .vyrub [data-id="acces"]')), 'repère sur la rubrique'); await clic(p, '#vyB .vyrub [data-id="acces"]', 500); ok(/Partager ce voyage\s*1/.test(await txt(p, '#vyB [data-vy="partage"]')), 'repère sur le bouton'); await clic(p, '[data-vy="partage"]', 700);
  ok(/attendent ta réponse \(1\)/i.test(await txt(p, '#vyB')) && (await txt(p, '#vyB')).includes(DESIGNE.mel), 'demande : ' + await txt(p, '#vyB')); await shot(p, 'E4029-réponse');
  await clic(p, '[data-vy="pa-acc"]', 700); ok((await acces(p)).includes(DESIGNE.mel + ' ' + id) && !/attendent ta réponse/i.test(await txt(p, '#vyB')), 'accepter');
  const apres = await etat(p); await comme(p, DESIGNE, apres, { hash: lienDe(id) }); await attend(p, () => (VYT.haut() || {}).vue === 'voyage' && !!VYT.E.v, 'voyage ouvert'); return p;
});
/* =================== GARDER (ticket 403) =================== */
const copie = p => p.evaluate(async () => { const n = (await indexedDB.databases()).map(d => d.name); if (!n.includes('voyages-gardes-rec')) return { n, v: [], i: [], t: '' };
  const d = await new Promise((o, x) => { const r = indexedDB.open('voyages-gardes-rec'); r.onsuccess = () => o(r.result); r.onerror = () => x(r.error); }), tout = (s, m) => new Promise(o => { const r = d.transaction(s).objectStore(s)[m](); r.onsuccess = () => o(r.result); });
  const o = { n, v: await tout('voyages', 'getAllKeys'), i: await tout('images', 'getAllKeys'), t: JSON.stringify(await tout('voyages', 'getAll')) }; d.close(); return o; });
const garde = async p => { await clic(p, '[data-vy="garder"]', 500); await attend(p, () => !!document.querySelector('[data-vy="g-oui"]'), 'poids'); await clic(p, '[data-vy="g-oui"]'); await attend(p, () => /sauf les photos et notes ajoutées/.test((document.getElementById('vyG') || {}).innerText || ''), 'copie complète'); };
/* rouvre l'appli en gardant ce que le téléphone a rangé ; la page est servie par l'essai : le réseau se coupe avant le premier geste */
const rouvre = async (p, { moi = DESIGNE, g = null, hors = false, panne = null, hash = 'k=demo' } = {}) => { await p.removeScriptToEvaluateOnNewDocument(p.semis); p.semis = (await p.evaluateOnNewDocument((moi, g, panne) => { window.VY_MOI = moi; window.VY_GRAINE = g; window.VY_PANNE = panne; }, moi, g, panne)).identifier; await p.goto('about:blank'); await p.goto(BASE + '/index.html?local#' + hash, { waitUntil: 'load' }); await sleep(1200); if (hors) await p.setOfflineMode(true); };
T('E4031', 'Garder : poids avant, avancement, copie complète ; hors ligne la liste, le voyage, les jours, la carte et les grandes photos s\'ouvrent ; ni adresse, ni note du skipper, ni photo retirée dans la copie', async () => {
  const { g, id } = await ouvert(), p = await page(); await dansVoyage(p, DESIGNE, g); ok(!(await copie(p)).n.includes('voyages-gardes-rec'), 'rangement créé sans demande');
  await clic(p, '[data-vy="garder"]', 500); const t = await txt(p, '#vyG'); ok(/Environ [\d,]+ Mo/.test(t) && /navigateur/.test(t), 'avant : ' + t); ok(!(await copie(p)).v.length, 'copié avant l\'accord'); await p.$eval('#vyG', e => e.scrollIntoView()); await shot(p, 'E4031-poids');
  await clic(p, '[data-vy="g-oui"]'); await attend(p, () => /sauf les photos et notes ajoutées/.test(document.getElementById('vyG').innerText), 'complet'); await shot(p, 'E4031-complet');
  const c = await copie(p); ok(c.v.join() === DESIGNE.uid + '/' + id && c.i.length === 3, 'copie : ' + c.v + ' ' + c.i.length); ok(!/@example\.com|suppose|cacheePar|proprio|u-skipper/.test(c.t), 'de trop dans la copie');
  await rouvre(p, { g, hors: true }); await mesVoyages(p); await listePrete(p); ok(/Sans réseau/.test(await txt(p, '#vyB')) && /Îles Inventées/.test(await txt(p, '#vyB')) && await has(p, '#vyB .vyci img'), 'liste hors ligne'); await shot(p, 'E4031-hors-ligne');
  await ouvreVoyage(p); ok(/Copie du téléphone/.test(await txt(p, '#vyB')), 'voyage hors ligne'); await clic(p, '#vyB .vyrub [data-id="gerer"]', 300); ok(/Il s'ouvre sans réseau, sauf/.test(await txt(p, '#vyG')), 'copie hors ligne'); await retour(p); await clic(p, '#vyB .vyjrs', 300); await photoEnGrand(p, 'p003'); ok(await p.evaluate(() => document.querySelector('#vyZ img').naturalWidth > 600), 'grande image hors ligne'); await clic(p, '[data-vy="ret"]'); ok(/Il faut du réseau/.test(await txt(p, '#vyZ')), 'retirer hors ligne'); await retour(p);
  await clic(p, '#vyB [data-vy="jour"]', 400); ok(/Port Factice/.test(await txt(p, '#vyB')), 'jour hors ligne'); await retour(p); await retour(p); await clic(p, '#vyB [data-vy="carte"]', 500); ok(await has(p, '#vyB svg.vymap .vypt'), 'carte hors ligne'); await p.setOfflineMode(false); return p;
});
T('E4032', 'Copie interrompue : « N photos manquent », « Reprendre » ne relit que le reste ; « Ne plus garder » rend la place et le voyage reste lisible', async () => {
  const { g } = await ouvert(), p = await page(); await dansVoyage(p, DESIGNE, g);
  await p.evaluate(() => { const B = VYT.base(), f = B.grande; window.LUES = []; B.grande = async (v, i) => { window.LUES.push(i); if (window.LUES.length === 2 && !window.OK) throw { code: 'unavailable' }; return f(v, i); }; });
  await clic(p, '[data-vy="garder"]', 500); await clic(p, '[data-vy="g-oui"]', 800); let t = await txt(p, '#vyG'); ok(/2 photos manquent/.test(t) && /réseau ne répond plus/.test(t) && /rubrique « Ajouts » des journées[^]*pas dans la copie/.test(t), 'coupé : ' + t); await shot(p, 'E4032-manque');
  await p.evaluate(() => { window.OK = 1; window.LUES = []; }); await clic(p, '[data-vy="g-rep"]', 500); await clic(p, '[data-vy="g-oui"]', 800); ok((await p.evaluate(() => window.LUES.length)) === 2 && /Il s'ouvre sans réseau, sauf/.test(await txt(p, '#vyG')), 'reprise : ' + await p.evaluate(() => window.LUES.join()));
  await clic(p, '[data-vy="g-ote"]', 600); const c = await copie(p); ok(!c.v.length && !c.i.length && await vis(p, '[data-vy="garder"]'), 'place pas rendue'); await retour(p); ok(/Inventées/.test(await txt(p, '#vyB')), 'voyage plus lisible'); ok(!(await p.evaluate(() => localStorage.getItem('ion27:vyc'))), 'marque restée'); return p;
});
T('E4033', 'Copie et droits : accès retiré, elle s\'efface à la prochaine ouverture avec réseau ; panne, réseau muet, quota ou voyage en cours de remplacement ne l\'effacent pas ; une photo retirée en sort', async () => {
  const { g, id } = await ouvert(), p = await page(), sans = JSON.parse(JSON.stringify(g)), rempl = JSON.parse(JSON.stringify(g)), moins = JSON.parse(JSON.stringify(g)); sans.acces = {}; rempl.voyages[id].fiche.etat = 'import'; moins.voyages[id].cols.photos.p002.cachee = true;
  await dansVoyage(p, DESIGNE, g); await garde(p);
  /* remplacement : pas ouverte en ligne, dite comme telle, gardée, lisible hors ligne */
  await rouvre(p, { g: rempl, hash: lienDe(id) }); await attend(p, () => (VYT.haut() || {}).vue === 'liste' && /en cours de remplacement/.test(document.getElementById('vyB').innerText), 'remplacement dit'); ok((await copie(p)).i.length === 3, 'effacée pendant un remplacement');
  await rouvre(p, { g: rempl, hors: true }); await mesVoyages(p); await listePrete(p); await ouvreVoyage(p); ok(/Copie du téléphone/.test(await txt(p, '#vyB')), 'pas lisible hors ligne'); await p.setOfflineMode(false);
  /* le serveur refuse la fiche mais ne répond pas sur l'accès : on garde */
  await rouvre(p, { g: sans, panne: { apres: 99, lecture: true, code: 'unavailable' } }); await mesVoyages(p); await sleep(1500); ok((await copie(p)).i.length === 3, 'effacée sur une panne');
  await rouvre(p, { g: moins }); await mesVoyages(p); await attend(p, async () => VYT.E.etat === 'ok', 'liste'); await sleep(900); let c = await copie(p); ok(c.i.length === 2 && !c.i.some(k => /p002/.test(k)) && !/"p002"/.test(c.t.replace(/"vedettes":\[[^\]]*\]|"vedette":"p002"/g, '')), 'photo retirée encore dans la copie : ' + c.i);
  await rouvre(p, { g: sans }); await mesVoyages(p); await sleep(1500); c = await copie(p); ok(!c.v.length && !c.i.length, 'copie restée après le retrait de l\'accès'); ok(/Aucun voyage passé/.test(await txt(p, '#vyB')), 'encore dans la liste'); return p;
});
T('E4034', 'Réseau muet : au bout de quatre secondes la copie s\'affiche ; un refus tardif la ferme', async () => {
  const { g } = await ouvert(), p = await page(), sans = JSON.parse(JSON.stringify(g)); sans.acces = {}; await dansVoyage(p, DESIGNE, g); await garde(p); await rouvre(p, { g: sans });
  await p.evaluate(() => { const B = VYT.base(); for (const k of ['liste', 'fiche', 'etatFiche', 'mesAcces']) { const f = B[k]; B[k] = async (...a) => { await new Promise(r => { window.LACHE = window.LACHE || []; window.LACHE.push(r); if (window.LIBRE) r(); }); return f(...a); }; } });
  await mesVoyages(p); await attend(p, () => VYT.E.etat === 'copie', 'liste gardée', 6000); await ouvreVoyage(p).catch(() => {}); await attend(p, () => VYT.E.v && VYT.E.v.copie, 'copie après quatre secondes', 6000); ok(/Inventées/.test(await txt(p, '#vyB')), 'copie');
  await photoEnGrand(p, 'p001'); await p.evaluate(() => { window.LIBRE = 1; for (const r of window.LACHE) r(); }); await attend(p, () => !VYT.E.v && !VYT.E.photo && (VYT.haut() || {}).vue === 'liste', 'refus tardif'); await sleep(500); ok(!(await copie(p)).v.length, 'copie restée'); return p;
});
T('E4035', 'Changer de compte : les voyages gardés par l\'autre ne se voient pas, hors ligne compris ; se déconnecter les efface après accord', async () => {
  const { g } = await ouvert(), p = await page(), AUTRE = { uid: 'u-autre', google: true, mel: 'autre@example.com', chef: false }; await dansVoyage(p, DESIGNE, g); await garde(p);
  await p.evaluate(m => VYT.base()._moi(m), AUTRE); await attend(p, () => !VYT.E.v && (VYT.haut() || {}).vue === 'liste' && VYT.E.etat === 'ok', 'voyage fermé au changement de compte'); ok(!/Inventées/.test(await txt(p, '#vyB')), 'voyage de l\'autre compte visible');
  await rouvre(p, { moi: AUTRE, g, hors: true }); await mesVoyages(p); await listePrete(p); ok(!/Inventées/.test(await txt(p, '#vyB')), 'copie de l\'autre visible hors ligne'); await p.setOfflineMode(false); ok((await copie(p)).v.length === 1, 'copie effacée sans accord');
  await rouvre(p, { g }); await mesVoyages(p); await attend(p, () => VYT.E.etat === 'ok', 'liste'); ok(/designe@example\.com/.test(await txt(p, '.vycpt')), 'compte montré'); p.dialogues = []; await clic(p, '[data-vy="cpt-de"]', 900);
  ok(p.dialogues.some(d => /effacé/.test(d)) && !(await copie(p)).v.length && !/Inventées/.test(await txt(p, '#vyB')), 'déconnexion'); return p;
});
T('E4036', 'Téléphone plein : dit avant si la place manque ; en route, ce que l\'essai a pris est rendu, message clair', async () => {
  const { g } = await ouvert(), p = await page(); await dansVoyage(p, DESIGNE, g); await p.evaluate(() => { navigator.storage.estimate = async () => ({ quota: 1e8, usage: 9e7 }); }); await clic(p, '[data-vy="garder"]', 500); ok(/pas assez de place/.test(await txt(p, '#vyG')) && !(await has(p, '[data-vy="g-oui"]')), 'place'); await shot(p, 'E4036-plein');
  /* le vrai refus du navigateur : on lui impose un quota qui laisse entrer la fiche, pas toutes les images */
  await clic(p, '[data-vy="g-non"]'); const usage = await p.evaluate(async () => { const e = (await StorageManager.prototype.estimate.call(navigator.storage)).usage; navigator.storage.estimate = async () => ({}); return e; });
  const cdp = await p.createCDPSession(); await cdp.send('Storage.overrideQuotaForOrigin', { origin: BASE, quotaSize: usage + 60000 });
  await clic(p, '[data-vy="garder"]', 500); await clic(p, '[data-vy="g-oui"]', 900); const c = await copie(p); ok(/plus de place/.test(await txt(p, '#vyG')) && !c.v.length && !c.i.length, 'plein : ' + await txt(p, '#vyG') + ' ' + c.i.length); return p;
});
T('E4450', 'Voyage gardé : avant, à la confirmation, une fois gardé et sur la journée lue sans réseau, l\'écran dit que les photos et notes ajoutées n\'y sont pas ; un ajout pas parti se voit une seule fois (#445)', async () => {
  const { g } = await ouvert(), p = await page(); await p.setViewport({ width: 320, height: 568, isMobile: true, hasTouch: true }); await dansVoyage(p, DESIGNE, g);
  const gerer = '#vyB .vyrub [data-id="gerer"]';
  await clic(p, gerer, 300); ok(/Les photos et notes ajoutées \(rubrique « Ajouts » des journées\) ne seront pas gardées/.test(await txt(p, '#vyG')), 'avant : ' + await txt(p, '#vyG'));
  await clic(p, '[data-vy="garder"]', 500); await attend(p, () => !!document.querySelector('[data-vy="g-oui"]'), 'poids'); ok(/Sans les photos et notes ajoutées \(rubrique « Ajouts » des journées\)/.test(await txt(p, '#vyG')), 'confirmation : ' + await txt(p, '#vyG')); await sansDebord(p, 'confirmation'); await p.$eval('#vyG', e => e.scrollIntoView()); await shot(p, 'E4450-confirme');
  await clic(p, '[data-vy="g-oui"]'); await attend(p, () => /sauf les photos et notes ajoutées/.test(document.getElementById('vyG').innerText), 'gardé'); const t = await txt(p, '#vyG'); ok(/rubrique « Ajouts » des journées, par toi ou les autres, ne sont pas dans la copie/.test(t) && !/Complet/.test(t), 'gardé : ' + t); await sansDebord(p, 'gardé'); await p.$eval('#vyG', e => e.scrollIntoView()); await shot(p, 'E4450-garde');
  await retour(p); await clic(p, '#vyB [data-vy="jour"]', 700); await clic(p, '#vyB [data-vy="ajout"]', 700);
  await sel(p, '[data-fo="nom"]', 'Sam'); await sel(p, '[data-fo="texte"]', 'Mot en attente'); await p.setOfflineMode(true); await clic(p, '[data-vy="fo-ok"]', 1200); await p.setOfflineMode(false);
  await rouvre(p, { g, hors: true }); await mesVoyages(p); await listePrete(p); await ouvreVoyage(p); await clic(p, '#vyB [data-vy="jour"]', 700);
  const j = await txt(p, '#vyB'); ok(/La rubrique « Ajouts » \(photos et notes déjà envoyées, par toi ou les autres\) n'est pas dans la copie : il faut du réseau pour la voir/.test(j), 'journée : ' + j);
  ok((j.match(/Pas encore envoyé/gi) || []).length === 1 && await p.evaluate(() => document.querySelectorAll('#vyB .vygarde textarea').length) === 1, 'ajout en attente : ' + j); await sansDebord(p, 'journée'); await shot(p, 'E4450-journee'); await p.setOfflineMode(false); return p;
});
T('E4039', 'Appli restée ouverte : l\'accès retiré efface la copie dès que « Mes voyages » se rouvre avec du réseau, sans redémarrer', async () => {
  const { g, id } = await ouvert(), p = await page(); await dansVoyage(p, DESIGNE, g); await garde(p); await clic(p, '#vyP [data-vy="fermer"]', 500); await mesVoyages(p); await listePrete(p); await sleep(900); ok((await copie(p)).i.length === 3, 'copie'); await clic(p, '#vyP [data-vy="fermer"]', 500);
  await p.evaluate(id => VYT.base()._retirer(id, 'designe@example.com'), id); await mesVoyages(p); await listePrete(p); await sleep(1200); const c = await copie(p); ok(!c.v.length && !c.i.length, 'copie restée : ' + c.i.length);
  await p.setOfflineMode(true); await clic(p, '#vyP [data-vy="fermer"]', 500); await mesVoyages(p); await sleep(800); ok(!/Inventées/.test(await txt(p, '#vyB')), 'encore lisible hors ligne'); await p.setOfflineMode(false); return p;
});
T('E4041', 'Le skipper ouvre son propre lien, la fiche a disparu de la base : sa copie, peut-être la dernière, reste et s\'ouvre', async () => {
  const { g, id } = await ouvert(), p = await page(); await dansVoyage(p, SK, g); await garde(p); const n = (await copie(p)).i.length, vide = JSON.parse(JSON.stringify(g)); delete vide.voyages[id]; vide.acces = {};
  await rouvre(p, { moi: SK, g: vide, hash: lienDe(id) }); await attend(p, () => VYT.E.v && VYT.E.v.copie, 'copie ouverte par le lien', 8000); await sleep(1500); const c = await copie(p); ok(n > 0 && c.v.length === 1 && c.i.length === n, 'copie effacée : ' + c.i.length + ' sur ' + n); return p;
});
T('E4042', 'Photo retirée alors que l\'écran montre encore la copie : elle quitte aussi le téléphone, grande image comprise', async () => {
  const { g, id } = await ouvert(), p = await page(); await dansVoyage(p, DESIGNE, g); await garde(p); await rouvre(p, { g });
  await p.evaluate(() => { const B = VYT.base(); for (const k of ['fiche', 'liste']) B[k] = () => Promise.reject({ code: 'unavailable' }); });
  await mesVoyages(p); await attend(p, () => VYT.E.etat === 'copie', 'liste gardée', 8000); await ouvreVoyage(p); await attend(p, () => VYT.E.v && VYT.E.v.copie, 'copie affichée'); await photoEnGrand(p, 'p001'); await clic(p, '[data-vy="ret"]'); await clic(p, '[data-vy="ret-oui"]', 900);
  ok((await ph(p, id, 'p001')).cachee === true, 'pas retirée'); const c = await copie(p); ok(c.i.length === 2 && !c.i.some(k => /p001/.test(k)) && !/"id":"p001"/.test(c.t), 'encore dans la copie : ' + c.i); return p;
});
T('E4045', 'Changer de compte pendant que la fenêtre Google attend, un voyage rouvert entre-temps : il quitte l\'écran ; un voyage lu par un autre compte ne se garde pas', async () => {
  const { g } = await ouvert(), p = await page(), AUTRE = { uid: 'u-autre', google: true, mel: 'autre@example.com', chef: false }; await dansVoyage(p, DESIGNE, g);
  /* une page dont le voyage a été lu par un autre compte : rien n'est rangé */
  await p.evaluate(() => { VYT.vrai = VYT.E.v.uid; VYT.E.v.uid = 'u-autre'; }); await clic(p, '[data-vy="garder"]', 500); await attend(p, () => !!document.querySelector('[data-vy="g-oui"]'), 'poids'); await clic(p, '[data-vy="g-oui"]', 700);
  ok(/compte Google a changé/.test(await txt(p, '#vyG')) && !(await copie(p)).v.length, 'voyage d\'un autre compte gardé'); await p.evaluate(() => { VYT.E.v.uid = VYT.vrai; }); await aLaListe(p); await listePrete(p);
  await p.evaluate(m => { VYT.base().connecter = () => new Promise(o => { window.FIN = () => { VYT.base()._moi(m); o({ ok: true }); }; }); }, AUTRE); await clic(p, '[data-vy="cpt-ch"]', 300); await ouvreVoyage(p); ok(/Îles Inventées/.test(await txt(p, '#vyB')), 'voyage pas rouvert');
  await p.evaluate(() => window.FIN()); await attend(p, () => !VYT.E.v && (VYT.haut() || {}).vue === 'liste', 'voyage de l\'autre compte encore à l\'écran', 5000); ok(!/Inventées/.test(await txt(p, '#vyB')), 'voyage de l\'autre compte visible'); return p;
});
T('E4046', 'Effacer un voyage puis en ouvrir un autre avant la fin : l\'autre reste à l\'écran, même encore en chargement, et la liste ne propose plus l\'effacé', async () => {
  const { g, id } = await ouvert(), B2 = id + '2', p = await page(); g.voyages[B2] = JSON.parse(JSON.stringify(g.voyages[id])); g.voyages[B2].fiche.titre = 'Second Inventé';
  const touche = v => p.evaluate(v => document.querySelector('#vyB [data-vy="ouvrir"][data-id="' + v + '"]').click(), v);
  await comme(p, SK, g); await mesVoyages(p); await listePrete(p); await touche(id); await attend(p, () => !!VYT.E.v, 'voyage ouvert');
  /* l'effacement attend notre signal ; la lecture du second voyage aussi */
  await p.evaluate(v => { const b = VYT.base(), f = b.fiche.bind(b), d = b.dossier.bind(b), m = b.majFiche.bind(b); window.LENT = new Promise(o => { window.SUITE = o; }); window.PRET = new Promise(o => { window.LIRE = o; });
    b.majFiche = async (...x) => { await window.LENT; return m(...x); }; b.dossier = async (...x) => { if (x[0] === v) await window.PRET; return d(...x); }; b.fiche = f; }, B2);
  await clic(p, '[data-vy="effacer"]', 300); await attend(p, () => !!VYT.E.eff, 'effacement lancé'); await aLaListe(p); await touche(B2); await sleep(300); ok(await p.evaluate(() => !VYT.E.v && VYT.haut().vue === 'voyage'), 'second voyage pas en chargement');
  await p.evaluate(() => window.SUITE()); await attend(p, () => !VYT.E.eff, 'effacement fini'); await p.evaluate(() => window.LIRE()); await attend(p, () => !!VYT.E.v && VYT.haut().vue === 'voyage', 'second voyage fermé par la fin de l\'effacement', 5000);
  ok(/Second Inventé/.test(await txt(p, '#vyB')), 'mauvais voyage'); await aLaListe(p); await listePrete(p); await attend(p, v => !document.querySelector('#vyB [data-id="' + v + '"]'), 'voyage effacé encore proposé', 5000, id); await touche(B2); await attend(p, () => !!VYT.E.v, 'liste bloquée', 5000);
  return p;
});
T('E4047', '« Se déconnecter » quand le téléphone refuse d\'effacer les copies : l\'appli le dit, et la marque des copies reste', async () => {
  const { g } = await ouvert(), p = await page(); await dansVoyage(p, DESIGNE, g); await garde(p); await aLaListe(p); await listePrete(p);
  await p.evaluate(() => { IDBObjectStore.prototype.delete = () => { throw new Error('refus'); }; }); await clic(p, '[data-vy="cpt-de"]', 1200);
  ok(/pas pu être effacées/.test(await p.evaluate(() => document.body.innerText)) && await p.evaluate(() => !!localStorage.getItem('ion27:vyc')), 'copies restées sans le dire'); return p;
});
T('E4048', 'Changer de compte avec « Par personne » ouvert : les adresses de l\'ancien compte quittent l\'écran ; pendant qu\'un voyage s\'efface, la page d\'un autre le dit, et « Par personne » ne le propose plus', async () => {
  const { g, id } = await ouvert(), B2 = id + '2', p = await page(), AUTRE = { uid: 'u-autre', google: true, mel: 'autre@example.com', chef: false }; g.voyages[B2] = JSON.parse(JSON.stringify(g.voyages[id])); g.voyages[B2].fiche.titre = 'Second Inventé';
  const touche = v => p.evaluate(v => document.querySelector('#vyB [data-vy="ouvrir"][data-id="' + v + '"]').click(), v);
  await comme(p, SK, g); await mesVoyages(p); await listePrete(p); await touche(id); await attend(p, () => !!VYT.E.v, 'voyage ouvert');
  await p.evaluate(() => { const b = VYT.base(), m = b.majFiche.bind(b); window.LENT = new Promise(o => { window.SUITE = o; }); b.majFiche = async (...x) => { await window.LENT; return m(...x); }; });
  await clic(p, '[data-vy="effacer"]', 300); await aLaListe(p); await touche(B2); await attend(p, () => !!VYT.E.v, 'second voyage'); await clic(p, '#vyB .vyrub [data-id="gerer"]', 300); const b = await txt(p, '#vyB .vyeff'); ok(/Un autre voyage s'efface/.test(b), 'le second voyage semble s\'effacer : ' + b);
  await aLaListe(p); await clic(p, '[data-vy="personnes"]', 500); await clic(p, '[data-vy="pa-qui"]', 300); ok((await p.$$('[data-pav]')).length === 2, 'deux cases au départ');
  await p.evaluate(() => window.SUITE()); await attend(p, () => !VYT.E.eff, 'effacement fini'); await sleep(300); ok(!(await has(p, '[data-pav="' + id + '"]')) && await has(p, '[data-pav="' + B2 + '"]'), 'voyage effacé encore à cocher');
  ok(await p.evaluate(v => VYT.base().designer(v, 'z@example.com').then(() => false, () => true), id), 'accès donné à un voyage effacé'); await retour(p); await retour(p); await listePrete(p);
  await p.evaluate(m => { VYT.base().connecter = () => new Promise(o => { window.FIN = () => { VYT.base()._moi(m); o({ ok: true }); }; }); }, AUTRE); await clic(p, '[data-vy="cpt-ch"]', 300); await clic(p, '[data-vy="personnes"]', 500);
  await p.evaluate(() => window.FIN()); await attend(p, () => (VYT.haut() || {}).vue === 'liste' && !VYT.E.pa, 'écran de l\'ancien compte encore là', 5000); ok(!/Inventé|designe@/.test(await txt(p, '#vyB')), 'reste de l\'ancien compte : ' + await txt(p, '#vyB')); return p;
});
T('E4043', 'Compte refusé par un lien, puis réseau coupé : la copie gardée par l\'autre compte ne se voit pas ; elle n\'est pas effacée', async () => {
  const { g, id } = await ouvert(), p = await page(), AUTRE = { uid: 'u-autre', google: true, mel: 'autre@example.com', chef: false }; await dansVoyage(p, DESIGNE, g); await garde(p);
  await rouvre(p, { moi: AUTRE, g, hash: lienDe(id) }); await attend(p, () => VYT.E.lienE === 'refus', 'refus'); await clic(p, '#vyP [data-vy="fermer"]', 500); await p.setOfflineMode(true); await mesVoyages(p); await sleep(900); ok(!/Inventées/.test(await txt(p, '#vyB')), 'copie d\'un autre compte lisible'); await p.setOfflineMode(false); ok((await copie(p)).v.length === 1, 'copie effacée'); return p;
});
T('E4044', '« Se déconnecter » chez une personne invitée : demande l\'accord quand un voyage est gardé ; refusé, rien ne change ; accepté, copies effacées et compte fermé', async () => {
  const { g } = await ouvert(), p = await page(); await dansVoyage(p, DESIGNE, g); await garde(p); await aLaListe(p); await listePrete(p); ok(await p.$eval('[data-vy="cpt-de"]', e => e.getBoundingClientRect().height >= 44), 'bouton trop petit');
  const google = () => p.evaluate(() => VYT.base().moi().google); await p.evaluate(() => { window.confirm = m => { window.DIT = m; return false; }; }); await clic(p, '[data-vy="cpt-de"]', 700); ok(/effacé/.test(await p.evaluate(() => window.DIT)) && (await copie(p)).v.length === 1 && await google(), 'refus pas respecté');
  await p.evaluate(() => { window.confirm = () => true; }); await clic(p, '[data-vy="cpt-de"]', 1500); ok(!(await copie(p)).v.length && !(await google()), 'copie restée ou compte ouvert'); return p;
});
T('E4037', 'Mise à jour de l\'appli : deux versions servies l\'une après l\'autre, la copie est toujours là ; puis l\'appli rechargée sans aucun réseau ouvre le voyage gardé', async () => {
  const { g } = await ouvert(), avant = DIR, base0 = BASE; BASE = base0.replace('127.0.0.1', 'localhost'); /* la copie hors ligne ne s'installe que sur « localhost » ou en https */
  const neuf = fs.mkdtempSync(path.join(os.tmpdir(), 'vy-rec2-'));
  try {
    const p = await page(); await dansVoyage(p, DESIGNE, g); await garde(p); const n = (await copie(p)).i.length, cache = () => p.evaluate(async () => (await caches.keys()).filter(k => k.startsWith('ion27rec-')).join());
    await p.evaluate(() => navigator.serviceWorker.ready); const c1 = await cache(); ok(c1, 'pas de copie hors ligne de l\'appli');
    cp.execFileSync('python3', [path.join(ROOT, '_source/scripts/build_repo.py'), 'version suivante', '--recette=' + neuf], { stdio: 'ignore', env: { ...process.env, BUILD: ROOT } }); DIR = neuf;
    await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()).catch(() => {})); for (let t = 0; t < 60 && ((await cache().catch(() => c1)) === c1 || /,/.test(await cache().catch(() => ','))); t++) await sleep(500);
    const c2 = await cache(); ok(c2 && c2 !== c1 && !/,/.test(c2), 'pas de mise à jour : ' + c1 + ' → ' + c2); ok((await copie(p)).i.length === n && n === 3, 'copie perdue à la mise à jour');
    p.removeAllListeners('request'); await p.setRequestInterception(false); await p.setOfflineMode(true); await p.goto('about:blank'); await p.goto(BASE + '/index.html?local#k=demo', { waitUntil: 'load' }); await sleep(1500); ok(!(await p.evaluate(() => navigator.onLine)), 'encore en ligne');
    await mesVoyages(p); await listePrete(p); await ouvreVoyage(p); await photoEnGrand(p, 'p001'); ok(await p.evaluate(() => VYT.E.v.copie && document.querySelector('#vyZ img').naturalWidth > 600), 'voyage gardé illisible sans réseau'); p.errs = p.errs.filter(e => !/ERR_INTERNET|Failed to fetch|fetch/i.test(e)); return p;
  } finally { DIR = avant; BASE = base0; fs.rmSync(neuf, { recursive: true, force: true }); }
});
T('E4038', 'Petit écran, paysage et mode sombre : rien ne déborde sur retirer, photos retirées, partager, par personne, lien refusé et copie du téléphone ; tout bouton fait 44 points de haut ou plus', async () => {
  const { g, id } = await ouvert('une.adresse.vraiment.tres.longue.sans.espace@sous-domaine.example.com'), p = await page(PETIT); Object.assign(g.voyages[id].cols.photos.p002, { cachee: true, cacheePar: 'x', cacheeAt: 1900000000000 });
  const vu = async ou => { for (const [n, vp] of [['320', PETIT], ['couché', { width: 640, height: 320, isMobile: true, hasTouch: true }]]) { await p.setViewport(vp); await sleep(200); await sansDebord(p, ou + ' ' + n);
      const petits = await p.evaluate(() => [...document.querySelectorAll('.vyrt .btn,.vyrr .btn,.vyacc .btn,.vymel .btn,.vygarde .btn,.vycpt .btn,.vycase label,#vyA .btn')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 43.5; }).map(e => e.innerText)); ok(!petits.length, ou + ' : trop petit : ' + petits); }
    await p.setViewport(PETIT); await sleep(150); };
  await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]); await dansVoyage(p, SK, g); await vu('voyage'); await clic(p, '[data-vy="garder"]', 500); await vu('garder'); await clic(p, '[data-vy="g-oui"]', 900); await vu('gardé');
  await clic(p, '[data-vy="retraits"]', 500); await vu('photos retirées'); await clic(p, '[data-vy="dec-eff"]'); await vu('effacer'); await shot(p, 'E4038-retraits-sombre'); await retour(p);
  await clic(p, '[data-vy="partage"]', 500); await saisit(p, 'a@gmial.com'); await clic(p, '[data-vy="pa-add"]'); await vu('partager'); await shot(p, 'E4038-partager-sombre'); await retour(p);
  await photoEnGrand(p, 'p001'); await clic(p, '[data-vy="ret"]'); const z = await p.evaluate(() => { const b = document.querySelector('[data-vy="ret-oui"]').getBoundingClientRect(), i = document.querySelector('.vyzi').getBoundingClientRect(); return [b.bottom <= innerHeight + 1, i.height]; }); ok(z[0], 'bouton de confirmation hors de l\'écran'); await shot(p, 'E4038-retirer-sombre');
  await p.setViewport({ width: 640, height: 320, isMobile: true, hasTouch: true }); await sleep(300); ok(await p.evaluate(() => { const b = document.querySelector('[data-vy="ret-oui"]'); b.scrollIntoView(); return b.getBoundingClientRect().bottom <= innerHeight + 1; }), 'confirmation hors de portée, téléphone couché'); await shot(p, 'E4038-retirer-couche');
  await p.setViewport(PETIT); await clic(p, '[data-vy="ret-oui"]', 600); await vu('annuler'); await retour(p); await listePrete(p); await clic(p, '[data-vy="personnes"]', 500); await vu('par personne'); await clic(p, '[data-vy="pa-qui"]', 400); await vu('personne'); await shot(p, 'E4038-personne-sombre'); return p;
});
/* =================== MÉTÉO À EMPORTER D'UN VOYAGE RANGÉ PAS FINI (#570) =================== */
/* le service météo est joué dans la page : une réponse par position demandée, à partir d'aujourd'hui */
const meteoJouee = p => p.evaluate(() => { window.MT_VU = []; const vrai = window.fetch; window.fetch = (u, o) => { u = String(u); if (!/open-meteo\.com/.test(u)) return vrai(u, o);
  window.MT_VU.push(u); if (window.MT_COUPE) return Promise.reject(new TypeError('coupé')); const n = new URL(u).searchParams.get('latitude').split(',').length;
  const h = []; for (let j = 0; j < 7; j++) { const d = new Date(Date.now() + j * 864e5).toISOString().slice(0, 10); for (let i = 0; i < 24; i++) h.push(d + 'T' + String(i).padStart(2, '0') + ':00'); }
  const un = () => ({ timezone: 'Europe/Athens', hourly: { time: h, wind_speed_10m: h.map(() => 12), wind_direction_10m: h.map(() => 315), wind_gusts_10m: h.map(() => 18), temperature_2m: h.map(() => 20), weather_code: h.map(() => 1), wave_height: h.map(() => .4) } });
  return Promise.resolve(new Response(JSON.stringify(n === 1 ? un() : Array.from({ length: n }, un)))); }; });
const meteoGardee = p => p.evaluate(async () => (await (await caches.open('meteo-ion27rec')).keys()).map(k => decodeURIComponent(k.url.split('/meteo/')[1])));
T('E5701', 'Météo d\'un voyage rangé pas fini : garder d\'abord, télécharger les étapes à venir seulement, « rien n\'a changé » si coupé, lisible hors ligne après relance, effacée avec la copie', async () => {
  const { g, id } = await ouvert(), J = g.voyages[id].cols.jours, p = await page();
  /* le voyage inventé est déplacé : un jour passé, deux à venir */
  const jour = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), anciens = Object.keys(J).sort(), neufs = {};
  anciens.forEach((d, i) => { neufs[jour(i - 1)] = J[d]; }); g.voyages[id].cols.jours = neufs; Object.assign(g.voyages[id].fiche, { debut: jour(-1), fin: jour(anciens.length - 2) }); Object.values(g.voyages[id].cols.photos).forEach(x => { x.jour = jour(anciens.indexOf(x.jour) - 1); });
  await dansVoyage(p, DESIGNE, g); await clic(p, '[data-vy="ong"][data-id="meteo"]', 700);
  ok(/garde d'abord/.test(await txt(p, '#vyMt')) && !(await has(p, '[data-mts="telecharger"]')), 'sans copie : ' + await txt(p, '#vyMt'));
  await clic(p, '#vyMt [data-id="gerer"]'); await garde(p); await clic(p, '[data-vy="ong"][data-id="meteo"]', 900); await meteoJouee(p);
  await p.evaluate(() => { window.MT_COUPE = true; }); await clic(p, '[data-mts="telecharger"]', 900); ok(/rien n'a changé/.test(await txt(p, '#vyMt')) && !(await meteoGardee(p)).length, 'coupé : ' + await txt(p, '#vyMt'));
  await p.evaluate(() => { window.MT_COUPE = false; window.MT_VU = []; }); await clic(p, '[data-mts="telecharger"]', 1500);
  const t = await txt(p, '#vyMt'); ok(/Prêt pour la mer/.test(t) && /12 nds/.test(t) && /envoyées/.test(t), 'prêt : ' + t);
  const u = await p.evaluate(() => window.MT_VU); ok(u.length === 4 && u.every(x => { const q = new URL(x).searchParams; return q.get('latitude').split(',').every(v => (v.split('.')[1] || '').length <= 2); }), 'demandes : ' + u.join(' '));
  ok(await has(p, '#vyMt .mtcarte svg'), 'carte du vent'); await sansDebord(p, 'météo'); await shot(p, 'E5701-meteo');
  const c = await meteoGardee(p); ok(c.length === 3 && c.some(k => k.endsWith('/cartes')) && c.every(k => k.startsWith('s:' + DESIGNE.uid + '/' + id)), 'rangé : ' + c.join(' '));
  await rouvre(p, { g, hors: true }); await mesVoyages(p); await listePrete(p); await ouvreVoyage(p); await clic(p, '[data-vy="ong"][data-id="meteo"]', 900);
  ok(/Prêt pour la mer/.test(await txt(p, '#vyMt')) && /12 nds/.test(await txt(p, '#vyMt')) && await has(p, '#vyMt .mtcarte svg'), 'hors ligne : ' + await txt(p, '#vyMt'));
  await p.setOfflineMode(false); await clic(p, '[data-vy="ong"][data-id="gerer"]'); await clic(p, '[data-vy="g-ote"]', 900); ok(!(await meteoGardee(p)).length, 'restée : ' + (await meteoGardee(p)).join(' '));
  p.errs = p.errs.filter(e => !/ERR_INTERNET|Failed to fetch|coupé|météo/.test(e)); return p;
});

/* =================== CHOISIR, CORRIGER, AJOUTER (tickets 404 à 406) =================== */
const photo = (p, id, x) => etat(p).then(E => E.voyages[id].cols.photos[x]);
const sel = async (p, s, v) => { await p.$eval(s, (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, v); await sleep(400); };
T('E4049', 'Choisir : montrer une par une (photo proposée « toi seul » : raison et accord), trois couvertures au plus, ranger ailleurs, annuler ; hors ligne rien n\'est écrit', async () => {
  const g = await graine(), id = Object.keys(g.voyages)[0], p = await page(); await dansVoyage(p, SK, g);
  await clic(p, '#vyB [data-vy="choix"]', 900); ok(await vue(p) === 'choix', 'écran : ' + await vue(p));
  ok(/0 montrées sur 5/.test(await txt(p, '#vyB')), 'compte : ' + (await txt(p, '#vyB')).slice(0, 200));
  await clic(p, '[data-vy="ch-sel"][data-id="p003"]', 600); await clic(p, '[data-vy="ch-montre"]');
  ok(/Proposée pour toi seul|Montrer cette photo/.test(await txt(p, '#vyB')) && !(await photo(p, id, 'p003')).ouverte, 'montrée sans accord');
  await clic(p, '[data-vy="ch-oui"]', 1200); ok((await photo(p, id, 'p003')).ouverte === true, 'pas montrée');
  for (const x of ['p001', 'p002', 'p004']) { await p.evaluate(x => { VYT.E.ch.sel = x; }, x); await clic(p, '[data-vy="ch-sel"][data-id="' + x + '"]', 200); if (!(await has(p, '[data-vy="ch-montre"]'))) await clic(p, '[data-vy="ch-sel"][data-id="' + x + '"]', 300); await clic(p, '[data-vy="ch-montre"]', 1200); }
  const couv = async x => { if (!(await has(p, '[data-vy="ch-couv"][data-id="' + x + '"]'))) await clic(p, '[data-vy="ch-sel"][data-id="' + x + '"]', 300); await clic(p, '[data-vy="ch-couv"]', 1200); };
  let F = async () => (await etat(p)).voyages[id].fiche;
  for (const x of ['p001', 'p004']) await couv(x);
  ok((await F()).vedettes.length === 3, 'couvertures : ' + (await F()).vedettes);
  await couv('p003'); ok((await F()).vedettes.length === 3 && /Trois couvertures au plus/.test(await txt(p, '#vyB')), 'quatrième acceptée');
  await clic(p, '[data-vy="ch-defaire"]', 1200); ok((await F()).vedettes.length === 2, 'annuler la couverture : ' + (await F()).vedettes);
  await clic(p, '[data-vy="ch-sel"][data-id="p001"]', 300); if (!(await has(p, '[data-ch="range"]'))) await clic(p, '[data-vy="ch-sel"][data-id="p001"]', 300);
  await sel(p, '[data-ch="range"]', 'e02'); await sleep(900); const q = await photo(p, id, 'p001'); ok(q.etape === 'e02' && q.place === true, 'rangée : ' + q.etape);
  await sansDebord(p, 'choisir'); await shot(p, 'E4041-choisir');
  await p.setOfflineMode(true); const avant = JSON.stringify(await etat(p)); await clic(p, '[data-vy="ch-montre"]', 900);
  ok(/rien n'est enregistré/.test(await txt(p, '#vyB')) && JSON.stringify(await etat(p)) === avant, 'hors ligne'); await p.setOfflineMode(false); await retour(p); ok(await vue(p) === 'voyage', 'retour : ' + await vue(p)); return p;
});
T('E4740', 'Choisir : plusieurs photos cochées ou tout un jour, montrées après une seule confirmation, « proposées pour toi seul » laissables de côté, annulables d\'un coup ; hors ligne rien n\'est écrit (#504)', async () => {
  const g = await graine(), id = Object.keys(g.voyages)[0], p = await page(); await dansVoyage(p, SK, g);
  await clic(p, '#vyB [data-vy="choix"]', 900); await clic(p, '[data-vy="ch-multi"]');
  const vues = async () => Object.entries((await etat(p)).voyages[id].cols.photos).filter(x => x[1].ouverte).map(x => x[0]).sort().join();
  const coches = () => p.$$eval('#vyB [data-vy="ch-coche"][aria-pressed="true"]', L => L.length);
  const toutCocher = async () => { for (const d of await p.$$eval('[data-vy="ch-tout"][aria-pressed="false"]', L => L.map(b => b.dataset.d))) await clic(p, '[data-vy="ch-tout"][data-d="' + d + '"]', 200); };
  ok(await p.$eval('[data-vy="ch-mmontre"]', b => b.disabled), 'rien de coché : le bouton reste gris');
  await clic(p, '[data-vy="ch-coche"][data-id="p001"]', 200); ok(await coches() === 1 && /Montrer 1 photo/.test(await txt(p, '#vyB')), 'une coche');
  await clic(p, '[data-vy="ch-coche"][data-id="p001"]', 200); ok(await coches() === 0, 'décochée');
  await toutCocher(); ok(await coches() === 5, 'tous les jours : ' + await coches());
  await clic(p, '[data-vy="ch-mmontre"]'); ok(/Montrer 5 photos \?[^]*Dont 1 proposée pour toi seul/.test(await txt(p, '#vyB')) && await vues() === '', 'confirmation');
  await shot(p, 'E4740-confirmation'); await sansDebord(p, 'plusieurs');
  await clic(p, '[data-vy="ch-non"]'); ok(await coches() === 5 && await vues() === '', '« Non » écrit ou décoche');
  await clic(p, '[data-vy="ch-mmontre"]'); await clic(p, '[data-vy="ch-msans"]', 1500);
  ok(await vues() === 'p001,p002,p004,p005', 'sans la réservée : ' + await vues()); ok(!(await has(p, '[data-vy="ch-coche"]')), 'resté en sélection');
  await clic(p, '[data-vy="ch-defaire"]', 1500); ok(await vues() === '', 'annuler : ' + await vues());
  await clic(p, '[data-vy="ch-multi"]'); await toutCocher(); await clic(p, '[data-vy="ch-mmontre"]');
  await p.setOfflineMode(true); await clic(p, '[data-vy="ch-moui"]', 900); ok(/rien n'est enregistré/.test(await txt(p, '#vyB')) && await vues() === '' && await coches() === 5, 'hors ligne'); await p.setOfflineMode(false);
  const enVue = s => p.$$eval('#vyB ' + s, L => L.some(e => { const b = e.getBoundingClientRect(); return b.height && b.top >= 0 && b.bottom <= innerHeight + 1; }));
  ok(await enVue('.vymulti .alr'), 'message hors de l\'écran');
  /* une photo ouverte ailleurs pendant la confirmation : rien d'autre n'est écrit */
  await clic(p, '[data-vy="ch-mmontre"]'); await p.evaluate(id => VYT.base().corriger(id, [['photos', 'p002', { ouverte: true }, 'maj']], []), id);
  await clic(p, '[data-vy="ch-moui"]', 1500); ok(await vues() === 'p002' && await has(p, '.vymulti .alr'), 'changée ailleurs : ' + await vues());
  await toutCocher(); await clic(p, '[data-vy="ch-mmontre"]'); await clic(p, '[data-vy="ch-moui"]', 1500); ok(await vues() === 'p001,p002,p003,p004,p005', 'les cinq : ' + await vues()); ok(!(await has(p, '[data-vy="ch-multi"]')), 'rien à cocher : le bouton disparaît');
  ok(await enVue('.vymulti [data-vy="ch-defaire"]'), '« Annuler » hors de l\'écran'); await shot(p, 'E4740-fait');
  /* une photo refermée depuis : « Annuler » referme quand même les autres */
  await clic(p, '[data-vy="ch-sel"][data-id="p001"]', 300); await clic(p, '[data-vy="ch-montre"]', 1200); await p.evaluate(() => { VYT.E.defaire.pop(); VYT.E.ch.msg = ''; });
  await clic(p, '[data-vy="ch-defaire"]', 1500); ok(await vues() === 'p002', 'annuler après un changement : ' + await vues()); return p;
});
T('E4051', 'Corriger : titre, nom, ordre, retirer puis annuler, ajouter un point ; enregistrer, puis annuler l\'enregistrement ; journée changée ailleurs : on choisit ; la personne désignée n\'a aucun bouton', async () => {
  const g = await graine(), id = Object.keys(g.voyages)[0], p = await page(); await dansVoyage(p, SK, g);
  await clic(p, '#vyB [data-vy="jour"][data-id="2021-05-10"]', 700); await clic(p, '[data-vy="corriger"]', 900); ok(await vue(p) === 'corriger', 'écran : ' + await vue(p));
  const J = async () => (await etat(p)).voyages[id].cols.jours['2021-05-10'];
  const noms = () => p.$$eval('#vyCoL .vyco h4', L => L.map(e => e.innerText));
  await sel(p, '[data-co="titre"]', 'Jour corrigé'); await clic(p, '[data-vy="co-ote"][data-id="e02"]'); ok((await noms()).length === 1, 'pas retirée'); await clic(p, '[data-vy="co-undo"]'); ok((await noms()).length === 2, 'pas revenue');
  await p.$eval('#vyCoSvg svg', s => { const r = s.getBoundingClientRect(), o = { clientX: r.left + 30, clientY: r.top + 30, bubbles: true, pointerId: 1 }; s.dispatchEvent(new PointerEvent('pointerdown', o)); s.dispatchEvent(new PointerEvent('pointerup', o)); }); await sleep(400);
  ok((await noms()).length === 3, 'point non ajouté'); ok((await J()).titre === 'Départ', 'écrit avant « Enregistrer »');
  /* 3.10.2 : un point sans nom se dit « Point de trajet », et les champs prennent toute la largeur */
  ok(/Point de trajet/.test((await noms())[2]), 'titre du point : ' + (await noms())[2]);
  const larges = await p.$$eval('#vyCoL .vyco input[data-co="nom"], #vyCoL .vyco textarea[data-co="enote"]', L => L.map(e => Math.round(e.getBoundingClientRect().width)));
  ok(larges.length && larges.every(w => w > 200), 'champs écrasés : ' + larges);
  const duo = await p.$$eval('#vyCoL .vyco input[data-co="h"], #vyCoL .vyco input[data-co="tmn"]', L => L.map(e => Math.round(e.getBoundingClientRect().width)));
  ok(duo.length && duo.every(w => w > 90), 'heure ou milles écrasés : ' + duo);
  await sansDebord(p, 'corriger'); await shot(p, 'E4051-corriger'); await clic(p, '[data-vy="co-ok"]', 1500);
  let j = await J(); ok(j.titre === 'Jour corrigé' && j.etapes.length === 3 && j.rev, 'pas enregistré : ' + JSON.stringify(j).slice(0, 200));
  ok((await etat(p)).voyages[id].fiche.nbEtapes === 10, 'résumé non recalculé : ' + (await etat(p)).voyages[id].fiche.nbEtapes);
  await clic(p, '[data-vy="co-defaire"]', 1500); j = await J(); ok(j.titre === 'Départ' && j.etapes.length === 2, 'enregistrement non annulé : ' + j.titre);
  /* au doigt : passer d'un champ à l'autre puis « Enregistrer » ne perd rien ; des milles tapés sur un point neuf restent */
  await p.$eval('#vyCoSvg svg', s => { const r = s.getBoundingClientRect(), o = { clientX: r.left + 60, clientY: r.top + 60, bubbles: true, pointerId: 1 }; s.dispatchEvent(new PointerEvent('pointerdown', o)); s.dispatchEvent(new PointerEvent('pointerup', o)); }); await sleep(400);
  const neuf = await p.$$eval('#vyCoL .vyco', L => L[L.length - 1].dataset.etape), taper = async (s, t) => { const h = await p.$(s); await h.evaluate(e => e.scrollIntoView({ block: 'center' })); await h.click({ clickCount: 3 }); await p.keyboard.type(t); };
  await taper('[data-co="titre"]', 'Au doigt'); await taper('[data-co="note"]', 'Une note'); await taper('[data-co="nom"][data-e="' + neuf + '"]', 'Crique neuve'); await taper('[data-co="tmn"][data-e="' + neuf + '"]', '7');
  await clic(p, '#vyCoL [data-vy="co-ok"]', 1500); j = await J(); ok(j.titre === 'Au doigt' && j.note === 'Une note' && j.etapes.length === 3 && j.etapes[2].nom === 'Crique neuve' && j.etapes[2].trajet && j.etapes[2].trajet.mn === 7, 'saisie au doigt : ' + JSON.stringify(j).slice(0, 400));
  await clic(p, '[data-vy="co-defaire"]', 1500); j = await J(); ok(j.titre === 'Départ', 'remis');
  /* un autre appareil change la même journée pendant la saisie */
  await sel(p, '[data-co="titre"]', 'Le mien'); await p.evaluate(id => VYT.base().corriger(id, [['jours', '2021-05-10', { titre: 'Le leur', rev: 'ailleurs01' }, 'maj']], []), id); await clic(p, '[data-vy="co-ok"]', 1500);
  ok((await J()).titre === 'Le leur' && /autre appareil/.test(await txt(p, '#vyB')), 'écrasé : ' + (await J()).titre); await shot(p, 'E4051-conflit');
  await clic(p, '[data-vy="co-force"]', 1500); ok((await J()).titre === 'Le mien', 'choix non appliqué : ' + (await J()).titre);
  const g2 = await etat(p); await p.ctx.close(); const q = await page(); g2.acces[id + '_' + DESIGNE.mel] = { v: id, a: DESIGNE.mel, p: SK.uid };
  await dansVoyage(q, DESIGNE, g2); ok(!(await has(q, '[data-vy="choix"]')), 'choisir visible'); await clic(q, '#vyB [data-vy="jour"][data-id="2021-05-10"]', 700);
  ok(!(await has(q, '[data-vy="corriger"]')) && !(await has(q, '[data-vy="choix"]')) && /Le mien/.test(await txt(q, '#vyB')), 'désigné'); return q;
});
T('E5110', 'Corriger : cocher plusieurs points (ou les douteux), changer leur type, les retirer d\'un coup, annuler, enregistrer ; les points non touchés gardent leur alerte ; aucun bouton chez la personne désignée', async () => {
  const g = await graine(), id = Object.keys(g.voyages)[0], C = g.voyages[id].cols, D = '2021-05-10';
  C.jours[D].etapes[1].trajet = { moyen: 'voilier', mn: 5, mnSource: 'saisi' };
  C.prive.suppose = { liste: [{ ou: 'jours/' + D + '/etapes/e01', quoi: 'Départ supposé' }, { ou: 'jours/' + D + '/etapes/e02', quoi: 'Mouillage supposé' }] };
  const p = await page(); await dansVoyage(p, SK, g);
  await clic(p, '#vyB [data-vy="jour"][data-id="' + D + '"]', 700); ok(/Douteux : Mouillage supposé/.test(await txt(p, '#vyB')), 'pas signalé à la lecture');
  await clic(p, '[data-vy="corriger"]', 900);
  const J = async () => (await etat(p)).voyages[id].cols.jours[D], n = () => p.$$eval('#vyCoL .vyco', L => L.length), coches = () => p.$$eval('#vyCoL .vyco.coche', L => L.length);
  ok(!(await has(p, '.vylot')), 'barre sans rien de coché');
  await clic(p, '[data-vy="co-douteux"]'); ok(await coches() === 2, 'douteux : ' + await coches());
  await clic(p, '[data-vy="co-coche"][data-id="e02"]'); ok(await coches() === 1, 'décoché'); await clic(p, '[data-vy="co-tout"]'); ok(await coches() === 2, 'tout');
  await sel(p, '[data-co="lot-type"]', 'nuit'); ok((await p.$$eval('[data-co="type"]', L => L.map(e => e.value))).join() === 'nuit,nuit', 'type non appliqué');
  await clic(p, '[data-vy="co-undo"]'); ok((await p.$$eval('[data-co="type"]', L => L.map(e => e.value))).join() !== 'nuit,nuit', 'un seul Annuler');
  await sansDebord(p, 'lot'); await shot(p, 'E5110-lot');
  await clic(p, '[data-vy="co-lot-ote"]'); ok(await n() === 0, 'pas retirés'); ok((await J()).etapes.length === 2, 'écrit avant « Enregistrer »');
  await clic(p, '[data-vy="co-undo"]'); ok(await n() === 2, 'pas revenus');
  /* « vérifié » sur un seul point : lui seul perd son alerte */
  if (await coches() === 2) await clic(p, '[data-vy="co-tout"]');
  await clic(p, '[data-vy="co-coche"][data-id="e01"]'); await clic(p, '[data-vy="co-lot-sur"]'); await clic(p, '[data-vy="co-ok"]', 1500);
  const S = (await etat(p)).voyages[id].cols.prive.suppose.liste.map(x => x.quoi).join(); ok(S === 'Mouillage supposé', 'alertes restantes : ' + S);
  ok(await p.$$eval('#vyCoL .vydoute', L => L.length) === 1, 'une seule alerte');
  /* retirer un point puis enregistrer : le voisin, qui perd ses milles, garde son alerte */
  await clic(p, '[data-vy="co-coche"][data-id="e01"]'); if (await coches() === 2) await clic(p, '[data-vy="co-coche"][data-id="e02"]');
  await clic(p, '[data-vy="co-lot-ote"]'); await clic(p, '[data-vy="co-ok"]', 1500);
  const S2 = (await etat(p)).voyages[id].cols.prive.suppose.liste.map(x => x.quoi).join(); ok(await n() === 1 && S2 === 'Mouillage supposé', 'alerte du voisin : ' + S2);
  /* un seul point douteux sur la journée : il se coche encore, pour le dire vérifié */
  await clic(p, '[data-vy="co-coche"][data-id="e02"]'); await clic(p, '[data-vy="co-lot-sur"]'); await clic(p, '[data-vy="co-ok"]', 1500);
  const S3 = (await etat(p)).voyages[id].cols.prive.suppose.liste.length; ok(S3 === 0, 'point seul non vérifiable : ' + S3);
  const g2 = await etat(p); await p.ctx.close(); const q = await page(); g2.acces[id + '_' + DESIGNE.mel] = { v: id, a: DESIGNE.mel, p: SK.uid };
  await dansVoyage(q, DESIGNE, g2); await clic(q, '#vyB [data-vy="jour"][data-id="' + D + '"]', 700);
  ok(!(await has(q, '[data-vy="corriger"]')) && !/Douteux : Mouillage/.test(await txt(q, '#vyB')), 'désigné'); return q;
});
/* =================== PREMIER LOT DES RESTES (ticket 627) =================== */
T('E6270', 'Corriger : une étape montée puis redescendue retrouve ses milles ; un vent hors limites est dit dès qu\'on touche une flèche (#627)', async () => {
  const g = await graine(), id = Object.keys(g.voyages)[0], D = '2021-05-10';
  g.voyages[id].cols.jours[D].etapes[1].trajet = { moyen: 'voilier', mn: 5, mnSource: 'saisi' };
  const p = await page(); await dansVoyage(p, SK, g);
  await clic(p, '#vyB [data-vy="jour"][data-id="' + D + '"]', 700); await clic(p, '[data-vy="corriger"]', 900);
  const milles = () => p.$eval('#vyCoL [data-co="tmn"][data-e="e02"]', e => e.value);
  await clic(p, '[data-vy="co-haut"][data-id="e02"]'); await clic(p, '[data-vy="co-bas"][data-id="e02"]');
  ok(await milles() === '5', 'milles perdus : ' + await milles()); ok(await p.$eval('#vyCoL [data-vy="co-ok"]', b => b.disabled), 'rien n\'a changé, « Enregistrer » reste éteint');
  /* un nombre tapé avant de monter et redescendre est celui qui revient */
  await sel(p, '[data-co="tmn"][data-e="e02"]', '9'); await clic(p, '[data-vy="co-haut"][data-id="e02"]'); await clic(p, '[data-vy="co-bas"][data-id="e02"]'); ok(await milles() === '9', 'saisie remplacée : ' + await milles());
  await sel(p, '[data-co="vent"]', '900'); await clic(p, '[data-vy="co-ok"]'); ok(/Nombre hors limites/.test(await txt(p, '#vyCoL')), '« Enregistrer » refuse sans le dire');
  await sel(p, '[data-co="vent"]', '900'); await clic(p, '[data-vy="co-haut"][data-id="e02"]');
  ok(/Nombre hors limites/.test(await txt(p, '#vyCoL')), 'vent refusé sans le dire'); await shot(p, 'E6270-hors'); return p;
});
T('E6271', 'Retirer un ajout, changer de jour puis revenir : « Annuler le retrait » est encore là et remet l\'ajout (#627)', async () => {
  const { g, id } = await ouvert(), p = await page(); await dansVoyage(p, DESIGNE, g);
  const A = async () => Object.values((await etat(p)).voyages[id].cols.ajouts || {});
  await clic(p, '#vyB [data-vy="jour"][data-id="2021-05-10"]', 700); await clic(p, '#vyB [data-vy="ajout"]', 700);
  await sel(p, '[data-fo="nom"]', 'Sam'); await sel(p, '[data-fo="texte"]', 'Note inventée'); await clic(p, '[data-vy="fo-ok"]', 1500);
  await clic(p, '[data-vy="aj-ret"]', 300); await clic(p, '[data-vy="aj-oui"]', 900); ok(!(await A()).length, 'pas retiré');
  await clic(p, '#vyB .vyfr [data-id="2021-05-11"]', 900); ok(!(await has(p, '[data-vy="aj-annul"]')), 'proposé sur un autre jour');
  await clic(p, '#vyB .vyfr [data-id="2021-05-10"]', 900); await clic(p, '[data-vy="aj-annul"]', 1500); ok((await A()).length === 1, 'pas remis'); return p;
});
T('E6272', '« Retour » avec des photos cochées : on demande avant de les perdre ; sans coche, rien (#627)', async () => {
  const g = await graine(), p = await page(); await dansVoyage(p, SK, g);
  await clic(p, '#vyB [data-vy="choix"]', 900); await clic(p, '[data-vy="ch-multi"]'); await retour(p);
  ok(!p.dialogues.length, 'question sans rien de coché : ' + p.dialogues);
  await clic(p, '#vyB [data-vy="choix"]', 900); await clic(p, '[data-vy="ch-multi"]'); await clic(p, '[data-vy="ch-coche"]:not([disabled])');
  await retour(p); ok(p.dialogues.some(t => /photos cochées/.test(t)), 'coches perdues sans question : ' + p.dialogues); return p;
});
T('E6273', 'Panne de la 3.0 après l\'ouverture : dite à l\'écran ; « Rouvrir sans Mes voyages » rouvre l\'appli (#627)', async () => {
  const p = await page(); await ouvre(p);
  /* une faute dans un script de la page (celle d'un essai injectée de l'extérieur n'aurait pas de pile lisible) */
  const jette = code => p.evaluate(c => { const s = document.createElement('script'); s.textContent = c; document.body.appendChild(s); }, code);
  await jette('setTimeout(function(){throw new Error("réseau")})'); await sleep(200); ok(!(await has(p, '#pa3')), 'toute erreur ne compte pas');
  await jette('setTimeout(function(){const vyEssai=function vyEssai(){null.x};vyEssai()})'); await sleep(300);
  ok(/a eu une panne/.test(await txt(p, '#pa3')), 'rien de dit'); await shot(p, 'E6273-panne');
  await Promise.all([p.waitForNavigation(), p.evaluate(() => document.querySelector('#pa3 [data-pa="1"]').click())]); await sleep(1500);
  ok(await p.evaluate(() => typeof VYT === 'undefined') && !(await has(p, '#pa3')), 'pas rouverte sans la 3.0');
  p.errs = p.errs.filter(e => !/réseau|null|a eu une panne|porte|secours/i.test(e)); return p;
});

T('E4061', 'Ajouter : photo et note avec son nom, sans position ; hors ligne « pas encore envoyé » puis un seul envoi ; retirer et annuler ; une autre personne ne peut que cacher ; le skipper nomme et retire', async () => {
  const { g, id } = await ouvert(), p = await page(); await dansVoyage(p, DESIGNE, g);
  const A = async () => Object.values((await etat(p)).voyages[id].cols.ajouts || {});
  await clic(p, '#vyB [data-vy="ajout"]', 700); ok(await vue(p) === 'ajout', 'écran : ' + await vue(p));
  await clic(p, '[data-vy="fo-ok"]'); ok(/Écris ton nom/.test(await txt(p, '#vyB')), 'sans nom');
  await sel(p, '[data-fo="nom"]', 'Sam'); await sel(p, '[data-fo="texte"]', 'Dîner inventé');
  const f = path.join(DIR, '..', path.basename(DIR) + '-ajout.jpg'); fs.writeFileSync(f, (await images()).p001); await (await p.$('[data-fo="fichiers"]')).uploadFile(f); await sleep(1200);
  await sansDebord(p, 'ajouter'); await shot(p, 'E4061-formulaire');
  await p.setOfflineMode(true); await clic(p, '[data-vy="fo-ok"]', 1200);
  ok(!(await A()).length, 'parti hors ligne'); ok(/Pas encore envoyé/i.test(await txt(p, '#vyB')), 'brouillon non montré');
  await p.setOfflineMode(false); await sleep(2500);
  let L = await A(); ok(L.length === 1 && L[0].nom === 'Sam' && L[0].texte === 'Dîner inventé' && /^data:image\/jpeg/.test(L[0].img), 'ajout : ' + L.length);
  const o = Buffer.from(L[0].img.split(',')[1], 'base64').toString('latin1'); for (const s of SECRETS) ok(o.indexOf(s) < 0, 'reste : ' + s);
  await clic(p, '#vyB [data-vy="jour"][data-id="2021-05-10"]', 1200); ok(/Ajouté par Sam \(nom donné par la personne\)/.test(await txt(p, '#vyB')), 'nom : ' + (await txt(p, '#vyB')).slice(-300)); await shot(p, 'E4061-ajout');
  /* la même note, dite d'une autre étape, est un second ajout */
  await clic(p, '#vyB [data-vy="ajout"]', 700); await sel(p, '[data-fo="etape"]', 'e02'); await sel(p, '[data-fo="texte"]', 'Dîner inventé'); await clic(p, '[data-vy="fo-ok"]', 1500);
  ok((await A()).length === 2, 'second ajout jeté : ' + (await A()).length);
  await clic(p, '#vyB [data-vy="jour"][data-id="2021-05-10"]', 1200).catch(() => {}); await clic(p, '[data-vy="aj-ret"]:last-of-type', 300); await clic(p, '[data-vy="aj-non"]', 300);
  for (let i = 0; i < 2; i++) { await clic(p, '[data-vy="aj-ret"]', 300); await clic(p, '[data-vy="aj-oui"]', 900); } ok(!(await A()).length, 'pas retiré');
  await clic(p, '[data-vy="aj-annul"]', 1500); L = await A(); ok(L.length === 1, 'annuler : ' + L.length);
  const g2 = await etat(p); await p.ctx.close();
  const q = await page(); await dansVoyage(q, SK, g2); await clic(q, '#vyB [data-vy="jour"][data-id="2021-05-10"]', 1200);
  await sel(q, '[data-aj]', 'Samuel'); await sleep(500); ok(/Ajouté par Samuel/.test(await txt(q, '#vyB')), 'nom du skipper');
  await clic(q, '[data-vy="aj-ret"]'); await clic(q, '[data-vy="aj-oui"]', 900);
  const M = async () => Object.values((await etat(q)).voyages[id].cols.ajouts); ok((await M())[0].cachee === true, 'le skipper cache');
  await clic(q, '[data-vy="aj-annul"]', 1200); ok((await M())[0].cachee === false, 'remis'); return q;
});
T('E4062', 'Ajout écrit sans réseau, appli fermée puis rouverte avec du réseau : il part seul, sans ouvrir « Mes voyages » ; ensuite, plus rien ne rouvre la connexion (#461)', async () => {
  const { g, id } = await ouvert(), p = await page(), A = async () => Object.values((await etat(p)).voyages[id].cols.ajouts || {}), br = () => p.evaluate(() => localStorage.getItem('ion27:vybr')); await dansVoyage(p, DESIGNE, g);
  await clic(p, '#vyB [data-vy="ajout"]', 700); await sel(p, '[data-fo="nom"]', 'Sam'); await sel(p, '[data-fo="texte"]', 'Mot tardif'); await p.setOfflineMode(true); await clic(p, '[data-vy="fo-ok"]', 1200); ok(await br(), 'attente non notée');
  await p.goto('about:blank'); await p.setOfflineMode(false); await rouvre(p, { g }); ok(await br() && !(await A()).length, 'parti trop tôt : l’essai ne prouve rien');
  await sleep(4500); const L = await A(); ok(L.length === 1 && L[0].texte === 'Mot tardif' && !(await vis(p, '#vyP')), 'pas parti à la réouverture : ' + L.length); ok(await br() === null, 'attente restée notée'); return p;
});

T('E4730', 'Voyage de 21 jours : la frise tient sur une ligne qui défile et montre le jour ouvert ; météo inconnue : un tiret, la phrase une fois (#473)', async () => {
  const v = INV.voyage(); v.voyage.fin = '2021-05-30';
  const p = await page(PETIT); await ouvre(p); await mesVoyages(p); await importe(p, await fichier('long', v)); await fini(p);
  const g = await etat(p); await p.ctx.close();
  const q = await page(PETIT); await dansVoyage(q, SK, g); await clic(q, '#vyB .vyrub [data-id="meteo"]', 500);
  const t = await q.$$eval('#vyB .vygraf .cnsans', l => l.map(e => e.textContent));
  ok(t.length > 10 && t.every(x => x === '–') && (await q.$$('#vyB .cnsl')).length === 1, 'météo : ' + t.slice(0, 3));
  await clic(q, '#vyB .vygraf [data-vy="jour"][data-id="2021-05-30"]', 900);
  const f = await q.$eval('.vyfr', n => ({ n: n.children.length, lignes: new Set([...n.children].map(b => Math.round(b.getBoundingClientRect().top))).size, vu: n.querySelector('.on').getBoundingClientRect().right <= n.getBoundingClientRect().right + 1 }));
  ok(f.n === 21 && f.lignes === 1 && f.vu, 'frise : ' + JSON.stringify(f)); await sansDebord(q, 'jour'); return q;
});

T('E4731', 'Journée d\'un voyage passé : la photo de tête arrive en grand ; sans réseau, la vignette reste, sans message (#498)', async () => {
  const p = await page(); await ouvre(p, { graine: await graine() }); await mesVoyages(p); await listePrete(p); await ouvreVoyage(p);
  const tete = () => p.$eval('#vyB .vyhero img', i => ({ id: i.dataset.grande, src: i.getAttribute('src'), v: VYT.E.v.photos.find(x => x.id === i.dataset.grande).img }));
  await clic(p, '#vyB .cnjour[data-id="2021-05-11"]', 900);
  await attend(p, () => { const i = document.querySelector('#vyB .vyhero img'); return i && i.getAttribute('src') !== VYT.E.v.photos.find(x => x.id === i.dataset.grande).img && i.naturalWidth > 600; }, 'photo de tête restée en vignette', 8000);
  const autre = await p.evaluate(() => [...document.querySelectorAll('#vyB .vyfr [data-id]')].map(b => b.dataset.id).find(d => { const P = VYT.E.v.photos.filter(x => x.jour === d); return d !== '2021-05-11' && P.length && P.every(x => !VYT.E.grandes[x.id]); })); ok(autre, 'aucun autre jour avec des photos non lues');
  await p.setOfflineMode(true); await clic(p, '#vyB .vyfr [data-id="' + autre + '"]', 2500);
  const t = await tete(); ok(t.src === t.v, 'hors ligne : la vignette devait rester'); const m = await txt(p, '#vyB'); ok(!/Il faut du réseau pour|pas marché/i.test(m) && !(await vis(p, '#vyZ')), 'message affiché : ' + m.slice(0, 200));
  return p;
});

(async () => {
  construit(); const srv = await sert();
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  let rouge = 0;
  const [lot, lots] = (process.env.LOT || '0/1').split('/').map(Number); /* une part des essais, les autres sur d'autres machines (ecrans.yml) */
  for (const t of TESTS.filter((_, i) => i % lots === lot)) { if (ONLY && !ONLY.split(',').some(o => t.id.startsWith(o))) continue;
    const t0 = Date.now(); let p = null;
    try { p = await t.fn(); if (p && p.errs && p.errs.length) throw new Error('erreurs de page : ' + p.errs.join(' | '));
      console.log('✓ ' + t.id + ' ' + t.name + ' (' + (Date.now() - t0) + ' ms)'); }
    catch (e) { rouge++; console.log('✗ ' + t.id + ' ' + t.name + '\n    ' + (e && e.message)); }
    if (p && p.ctx) await p.ctx.close().catch(() => {}); }
  await browser.close(); srv.close(); fs.rmSync(DIR, { recursive: true, force: true });
  for (const f of fs.readdirSync(os.tmpdir())) if (f.startsWith(path.basename(DIR) + '-')) fs.rmSync(path.join(os.tmpdir(), f), { force: true });
  console.log(rouge ? rouge + ' en échec' : 'tout passe'); process.exit(rouge ? 1 : 0);
})();
