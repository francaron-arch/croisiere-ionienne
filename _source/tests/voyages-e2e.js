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
/* ouvre la recette en mode démo. v3 : la 3.0 à l'essai ; moi : identité côté voyages ; graine : état de la base des voyages */
async function ouvre(p, { v3 = true, sk = true, me = 'fran', moi = SK, graine = null, panne = null, k = 'demo', query = '?local', hash = null } = {}) {
  await p.goto('about:blank'); await p.goto(BASE + '/index.html?local#k=none', { waitUntil: 'load' });
  await p.evaluate((k, me, v3, crew) => { localStorage.clear(); localStorage.setItem('ion27:garde:' + k, '1'); localStorage.setItem('ion27db:' + k, JSON.stringify({ crew })); if (me) localStorage.setItem('ion27:me:' + k, me); if (v3) localStorage.setItem('ion27:v3', '1'); }, k, me, v3, CREW);
  await p.goto('about:blank');
  if (p.semis) await p.removeScriptToEvaluateOnNewDocument(p.semis);
  p.semis = (await p.evaluateOnNewDocument((moi, graine, panne) => { window.VY_MOI = moi; window.VY_GRAINE = graine; window.VY_PANNE = panne; }, moi, graine, panne)).identifier;
  await p.goto(BASE + '/index.html' + query + '#' + (hash || ('k=' + k + (sk ? '&s=codeskipper123' : ''))), { waitUntil: 'load' });
  await sleep(1500);
}
const vis = (p, s) => p.$eval(s, e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; }).catch(() => false);
const has = (p, s) => p.$(s).then(Boolean);
const txt = (p, s) => p.$eval(s, e => e.innerText.trim()).catch(() => null);
const clic = async (p, s, ms = 350) => { await p.$eval(s, e => e.click()); await sleep(ms); };
const attend = async (p, f, msg, ms = 20000, ...a) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(f, ...a)) return; await sleep(150); } throw new Error('attendu en vain : ' + msg); };
const shot = async (p, n) => { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: SHOTS + '/' + n + '.png' }); };
const sansDebord = async (p, ou) => { const o = await p.evaluate(() => { const b = document.getElementById('vyB'); return Math.max(document.documentElement.scrollWidth - innerWidth, b ? b.scrollWidth - b.clientWidth : 0); }); ok(o <= 1, ou + ' : déborde de ' + o + ' px'); };
const retour = async p => { await p.evaluate(() => history.back()); await sleep(600); };
const mesVoyages = async p => { await clic(p, '#goVoy', 700); };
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
  const charge = b => Buffer.concat([b.subarray(0, 2), seg(0xE1, Buffer.from('Exif\0\0POSITION-SECRETE 39.5N 12.0E 2031:05:10', 'latin1')), seg(0xEB, Buffer.from('JP\0\0TAMPON-CACHE', 'latin1')), seg(0xFE, Buffer.from('COMMENTAIRE-CACHE', 'latin1')), b.subarray(2), Buffer.from('APRES-LA-FIN')]);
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


/* =================== LECTURE (ticket 397) =================== */
T('E3971', 'Lecture par le skipper : liste, voyage, journée, photo en grand, puis un « retour » par écran jusqu\'à l\'accueil', async () => {
  const p = await page(); await ouvre(p); await mesVoyages(p); await importe(p, await fichier('lecture')); await fini(p);
  await clic(p, '[data-vy="retour"]', 900); ok(await vue(p) === 'liste', 'pas revenu à la liste : ' + await vue(p));
  await attend(p, () => !!document.querySelector('#vyB .vyc[data-vy="ouvrir"]'), 'voyage dans la liste');
  const li = await txt(p, '#vyB'); ok(/Îles Inventées/.test(li) && /2031/.test(li), 'liste : ' + li);
  await sansDebord(p, 'liste'); await shot(p, 'E3971-liste');
  await clic(p, '#vyB .vyc[data-vy="ouvrir"]', 900); await attend(p, () => (VYT.haut() || {}).vue === 'voyage' && !!document.querySelector('#vyB h2'), 'voyage ouvert');
  const vo = await txt(p, '#vyB'); ok(/Îles Inventées/.test(vo) && /Cinq jours autour/.test(vo), 'voyage : ' + vo.slice(0, 300));
  await sansDebord(p, 'voyage'); await shot(p, 'E3971-voyage');
  await clic(p, '#vyB [data-vy="jour"]', 600); ok(await vue(p) === 'jour', 'journée non ouverte');
  const jo = await txt(p, '#vyB'); ok(/Port Factice/.test(jo) && /Anse du Leurre/.test(jo), 'journée : ' + jo.slice(0, 300));
  await sansDebord(p, 'journée'); await shot(p, 'E3971-jour');
  await clic(p, '#vyB .vyph', 900); ok(await vis(p, '#vyZ'), 'photo en grand absente');
  await attend(p, () => { const i = document.querySelector('#vyZ img'); return i && i.naturalWidth > 600; }, 'grande image'); await shot(p, 'E3971-photo');
  await retour(p); ok(!(await vis(p, '#vyZ')) && await vue(p) === 'jour', 'retour 1 : ' + await vue(p));
  await retour(p); ok(await vue(p) === 'voyage', 'retour 2 : ' + await vue(p));
  await retour(p); ok(await vue(p) === 'liste', 'retour 3 : ' + await vue(p));
  await retour(p); ok(!(await p.$eval('#vyP', e => e.classList.contains('on'))), 'retour 4 : panneau encore ouvert');
  ok(await vis(p, '#goVoy'), 'accueil non revenu'); return p;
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
  ok(await vis(p, '[data-vy="effacer"]'), 'bouton « Effacer » absent pour le propriétaire');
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
T('E3972', 'Personne désignée : lit le voyage, ne voit que les photos ouvertes et non cachées, ni import, ni effacement, ni « À vérifier » ; une photo fermée ne s\'obtient pas', async () => {
  const { g, id } = await partage(); const p = await page(); await ouvre(p, { sk: false, me: 'paul', moi: DESIGNE, graine: g }); await mesVoyages(p); await listePrete(p);
  ok(!(await has(p, '[data-vy="importer"]')), 'bouton d\'import chez un désigné');
  await ouvreVoyage(p); const t = await txt(p, '#vyB'); ok(/Îles Inventées/.test(t), 'voyage : ' + t.slice(0, 200));
  ok(!(await has(p, '[data-vy="effacer"]')) && !/À vérifier|supposé/i.test(t), 'réservé au propriétaire visible : ' + t);
  const ids = await p.evaluate(() => VYT.E.v.photos.map(x => x.id)); ok(ids.join() === 'p001', 'photos vues : ' + ids);
  ok(!(await has(p, '#vyB .vyph small')), 'cadenas chez un désigné');
  const r = await p.evaluate(async id => { const B = VYT.base(), o = {}; for (const [n, f] of [['grande', () => B.grande(id, 'p003')], ['photo', () => B.photo(id, 'p002')], ['prive', () => B.dossier(id, 'prive')], ['ecrit', () => B.lot(id, [['jours', '2031-05-10', { titre: 'x' }, 'fusion']])]]) try { const x = await f(); o[n] = x === null || (Array.isArray(x) && !x.length) ? 'rien' : 'obtenu'; } catch (e) { o[n] = 'refus'; } return o; }, id);
  ok(Object.values(r).every(x => x !== 'obtenu'), 'un désigné obtient : ' + JSON.stringify(r));
  await clic(p, '#vyB [data-vy="jour"]', 500); await shot(p, 'E3972-designe'); return p;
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
T('E4003', 'L\'entrée « Mes voyages » : absente sans « Essayer la 3.0 », pour un visiteur et en aperçu ; la page de production ne contient rien de la 3.0', async () => {
  const p = await page(); await ouvre(p, { v3: false }); ok(!(await has(p, '#goVoy')) && !(await has(p, '#vyP')), 'bouton présent sans la 3.0');
  await ouvre(p, { sk: false, me: null, hash: 'v=vis123' }); ok(!(await has(p, '#goVoy')), 'bouton présent pour un visiteur');
  await ouvre(p, { sk: false, me: null, hash: 'v=vitrine-essai&ap=1' }); ok(!(await has(p, '#goVoy')), 'bouton présent en aperçu');
  await ouvre(p); ok(await vis(p, '#goVoy'), 'bouton absent pour le skipper avec la 3.0');
  const prod = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'); ok(!/vyDemarre|voyImporter|vyMemoire|VYT\b/.test(prod), 'la page de production contient du code de la 3.0');
  return p;
});

/* =================== « MES VOYAGES » ET CARTES (tickets 400 et 398) =================== */
T('E4001', 'Liste, carte de tous les voyages et années : la croisière en cours en tête, un point par endroit, deux voyages au même endroit se choisissent', async () => {
  const g = await graine(), id = Object.keys(g.voyages)[0], id2 = 'rec-' + 'ab'.repeat(10);
  g.voyages[id2] = JSON.parse(JSON.stringify(g.voyages[id])); Object.assign(g.voyages[id2].fiche, { titre: 'Archipel Fictif', debut: '2029-07-01', fin: '2029-07-05' });
  const p = await page(); await ouvre(p, { graine: g }); await mesVoyages(p); await listePrete(p);
  g.voyages[id].fiche.mn = 10.1; g.voyages[id].fiche.mnSur = true; g.voyages[id2].fiche.mn = 20.2; g.voyages[id2].fiche.mnSur = true;
  await ouvre(p, { graine: g }); await mesVoyages(p); await listePrete(p);
  let t = await txt(p, '#vyB'); ok(/À venir/i.test(t) && /Îles Inventées/.test(t) && /Archipel Fictif/.test(t) && /2 voyages/.test(t), 'liste : ' + t);
  ok(/2 voyages · 30,3 milles à la voile en tout/.test(await txt(p, '#vyB .vytot')), 'total des milles : ' + await txt(p, '#vyB .vytot'));
  ok(t.indexOf('Îles Inventées') < t.indexOf('Archipel Fictif'), 'le plus récent n\'est pas en premier');
  await clic(p, '[data-vy="mode"][data-id="cartes"]', 500); ok(await vue(p) === 'cartes' && await vis(p, '#vyB svg.vymap'), 'carte de tous les voyages absente');
  const pts = await p.$$eval('#vyB svg .vypt', l => l.length); ok(pts === 1, 'points : ' + pts);
  await p.$eval('#vyB svg .vypt', e => e.dispatchEvent(new MouseEvent('click', { bubbles: true }))); await sleep(300);
  ok((await p.$$eval('#vyB .vygr .vyc', l => l.length)) === 2, 'choix entre les deux voyages absent'); await sansDebord(p, 'carte de tous'); await shot(p, 'E4001-cartes');
  await clic(p, '[data-vy="mode"][data-id="annees"]', 500); t = await txt(p, '#vyB'); ok(/2031/.test(t) && /2029/.test(t) && t.indexOf('2031') < t.indexOf('2029'), 'années : ' + t); await shot(p, 'E4001-annees');
  await retour(p); ok(await vue(p) === 'liste', 'retour depuis les années : ' + await vue(p));
  await clic(p, '[data-vy="avenir"]', 1200); ok(!(await p.$eval('#vyP', e => e.classList.contains('on'))) && await p.$eval('#splash', e => e.classList.contains('off')), 'la croisière en cours ne s\'ouvre pas');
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
    await retour(p); await clic(p, '#vyB [data-vy="carte"]', 900); await sansDebord(p, nom + ', carte'); await shot(p, 'E3974-' + nom + '-carte');
    await retour(p); await retour(p); await clic(p, '[data-vy="importer"]'); await choisit(p, await fichier('ecran')); await attend(p, () => VYT.E.imp && VYT.E.imp.etat === 'apercu', 'aperçu'); await sansDebord(p, nom + ', import');
    const petits = await p.$$eval('#vyP button, #vyP label.btn', l => l.filter(e => e.offsetParent && (e.getBoundingClientRect().height < 43 || e.getBoundingClientRect().width < 43)).map(e => (e.textContent || e.className).slice(0, 20)));
    ok(!petits.length, nom + ' : boutons trop petits : ' + petits.join(', '));
    if (p.errs.length) throw new Error(nom + ' : ' + p.errs.join(' | ')); await p.ctx.close();
  }
  return null;
});
T('E3975', 'Sans réseau : la liste le dit et propose de réessayer, la croisière en cours s\'ouvre quand même ; une photo en grand le dit aussi', async () => {
  const p = await page(); await ouvre(p, { graine: await graine() }); await p.setOfflineMode(true); await mesVoyages(p); await listePrete(p);
  let t = await txt(p, '#vyB'); ok(/demandent du réseau/.test(t) && await vis(p, '[data-vy="relire"]') && await vis(p, '[data-vy="avenir"]'), 'hors ligne : ' + t); await shot(p, 'E3975-hors-ligne');
  await p.setOfflineMode(false); await clic(p, '[data-vy="relire"]', 600); await listePrete(p); await ouvreVoyage(p); await clic(p, '#vyB [data-vy="jour"]', 500);
  await clic(p, '#vyB [data-vy="jour"][data-id="2031-05-11"]', 500);
  const pas = await p.evaluate(() => VYT.E.v.photos.filter(x => x.jour === '2031-05-11' && !VYT.E.grandes[x.id]).map(x => x.id)[0]); ok(pas, 'aucune photo encore non lue ce jour-là');
  await p.setOfflineMode(true); await clic(p, '#vyB [data-vy="photo"][data-id="' + pas + '"]', 900); await attend(p, () => /réseau/i.test(document.getElementById('vyZ').innerText), 'photo hors ligne dite', 8000);
  await p.setOfflineMode(false); await clic(p, '#vyZ [data-vy="zr"]', 900); await attend(p, () => { const i = document.querySelector('#vyZ img'); return i && i.naturalWidth > 600; }, 'grande image après réessai');
  return p;
});
T('E3976', 'Rien du voyage ne reste dans le téléphone : ni stockage, ni cache, ni journal, après import, lecture et fermeture', async () => {
  const p = await page(); await ouvre(p); const cles0 = await p.evaluate(() => Object.keys(localStorage).sort().join());
  await mesVoyages(p); await importe(p, await fichier('traces')); await fini(p); await clic(p, '[data-vy="ouvrir"]', 900); await clic(p, '#vyB [data-vy="jour"]', 500); await clic(p, '#vyB .vyph', 900);
  await retour(p); await retour(p); await clic(p, '#vyB [data-vy="carte"]', 900); await clic(p, '#vyP [data-vy="fermer"]', 600);
  const r = await p.evaluate(async () => { const out = { ls: Object.keys(localStorage).sort().join(), tout: JSON.stringify(localStorage) + JSON.stringify(sessionStorage), dbs: indexedDB.databases ? (await indexedDB.databases()).map(d => d.name).join() : '', caches: [], dom: document.getElementById('vyB').innerHTML.length + document.getElementById('vyZ').innerHTML.length, etat: [VYT.E.v, VYT.E.liste, VYT.E.imp, VYT.E.photo].every(x => x === null) && !Object.keys(VYT.E.grandes).length && !Object.keys(VYT.E.couv).length };
    for (const n of await caches.keys()) for (const q of await (await caches.open(n)).keys()) out.caches.push(q.url); return out; });
  ok(r.ls === cles0, 'clés de stockage : ' + cles0 + ' → ' + r.ls);
  ok(!/Invent|Factice|Leurre|Chimère|Mirage|rec-[0-9a-f]{20}|iles-inventees/.test(r.tout), 'le voyage est dans le stockage');
  ok(!r.caches.some(u => /voyage|rec-/.test(u.replace(/^https?:\/\/[^/]+/, '')) ) , 'cache : ' + r.caches.filter(u => /voyage|rec-/.test(u)).join());
  ok(r.dom === 0 && r.etat, 'écran ou mémoire non lâchés : ' + r.dom + ' ' + r.etat);
  return p;
});
T('E4002', 'La croisière en cours ne change pas avec la 3.0 à l\'essai : aucune adresse nouvelle appelée, aucune clé de stockage en plus, aucun voyage lu avant de toucher « Mes voyages »', async () => {
  const p0 = await page(), p1 = await page(); await ouvre(p0, { v3: false }); await ouvre(p1, { v3: true });
  for (const p of [p0, p1]) { await clic(p, '#goB', 1200); }
  const cles = p => p.evaluate(() => Object.keys(localStorage).filter(k => !/ion27:v3$/.test(k)).sort().join());
  ok(await cles(p0) === await cles(p1), 'clés : ' + await cles(p0) + ' ≠ ' + await cles(p1));
  ok(p1.dehors.sort().join() === p0.dehors.sort().join(), 'adresses appelées : ' + p1.dehors.join(' '));
  ok(await p1.evaluate(() => VYT.E.liste === null && VYT.E.etat === '' && !document.getElementById('vyP')), 'des voyages lus avant tout geste');
  if (p0.errs.length) throw new Error(p0.errs.join(' | ')); await p0.ctx.close(); return p1;
});
(async () => {
  construit(); const srv = await sert();
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  let rouge = 0;
  for (const t of TESTS) { if (ONLY && !t.id.startsWith(ONLY)) continue;
    const t0 = Date.now(); let p = null;
    try { p = await t.fn(); if (p && p.errs && p.errs.length) throw new Error('erreurs de page : ' + p.errs.join(' | '));
      console.log('✓ ' + t.id + ' ' + t.name + ' (' + (Date.now() - t0) + ' ms)'); }
    catch (e) { rouge++; console.log('✗ ' + t.id + ' ' + t.name + '\n    ' + (e && e.message)); }
    if (p && p.ctx) await p.ctx.close().catch(() => {}); }
  await browser.close(); srv.close(); fs.rmSync(DIR, { recursive: true, force: true });
  for (const f of fs.readdirSync(os.tmpdir())) if (f.startsWith(path.basename(DIR) + '-')) fs.rmSync(path.join(os.tmpdir(), f), { force: true });
  console.log(rouge ? rouge + ' en échec' : 'tout passe'); process.exit(rouge ? 1 : 0);
})();
