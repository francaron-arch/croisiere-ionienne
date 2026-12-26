/* Essais d'écran des voyages passés (3.0, tickets 396 à 400), sur la construction de RECETTE, en mode démo,
   avec le voyage inventé de voyage-invente.js. Aucun contenu réel. Les images sont dessinées par le navigateur,
   puis chargées de ce qu'un vrai appareil y met (position, date, tampon caché, octets après la fin) pour
   vérifier que rien de tout cela ne part.
   Lancer : node _source/tests/voyages-e2e.js [E3961]   (construit la recette dans un dossier temporaire et la sert)
   Sommaire : outils (construction, serveur, pages, base en mémoire) · import · lecture · carte · « Mes voyages » · rôles · rien gardé */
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
  p.on('request', r => { const u = r.url(); if (u.startsWith(BASE) || /^(data|blob):/.test(u)) return r.continue(); p.dehors.push(u.slice(0, 120)); r.abort(); });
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
