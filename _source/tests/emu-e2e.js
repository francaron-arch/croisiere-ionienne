/* Parcours de bout en bout contre le FAUX Firebase (émulateur), avec les vraies règles (#66).
 * e2e.js tourne en mode démo ; ici l'appli charge fb.js, se connecte, écrit et relit pour de bon.
 * Filet posé avant la refonte : journée modifiée, escale retenue, vote, publication au carnet.
 * Chaque écriture est vérifiée dans la base, puis relue par un second téléphone (sans cache).
 *
 *   python3 -m http.server 8765        (à la racine, dans un autre terminal)
 *   npx firebase emulators:exec --project demo-ion27 "node _source/tests/emu-e2e.js"
 *
 * Aucune donnée réelle : projet « demo-ion27 », toute requête vers l'extérieur est bloquée.
 */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085';
const admin = require('firebase-admin');
const BASE0 = process.env.BASE || 'http://localhost:8765', BASE = BASE0;
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/opt/pw-browsers/chromium', '/usr/bin/chromium'].find(f => fs.existsSync(f));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const EMU = { host: '127.0.0.1', fs: 8085, auth: 9099 };
/* la configuration de l'appli est remplacée par celle du projet de test */
const CONFIG = 'window.FIREBASE_CONFIG={apiKey:"demo",authDomain:"demo-ion27.firebaseapp.com",projectId:"demo-ion27",appId:"demo"};';
const PROP = { t: 'Sivota', cat: 'mouillage', stop: 'nuit', day: 'dim', note: 'Baie abritée.', la: 38.6228, lo: 20.6845, likes: {}, nons: {}, by: 'paul', at: 1 };

let browser, db, failed = 0, ouverts = [], CLES = [];
function ok(c, msg) { if (!c) throw new Error(msg); }
/* attend qu'une condition devienne vraie (dans la page ou la base) : pas de pause chronométrée */
async function until(fn, msg, ms = 15000) {
  const end = Date.now() + ms; let last;
  for (;;) {
    try { const r = await fn(); if (r) return r; } catch (e) { last = e; }
    if (Date.now() > end) throw new Error('jamais vu : ' + msg + (last ? ' (' + last.message + ')' : ''));
    await sleep(100);
  }
}
const read = async (k, path) => (await db.doc('trips/' + k + '/' + path).get()).data();
const txt = (p, s) => p.$eval(s, e => e.textContent).catch(() => '');
/* Trouver et toucher en un seul geste dans la page : « $eval » le fait en deux temps, et l'appli, qui se redessine
   à l'arrivée des données, remplaçait parfois le bouton entre les deux. Le toucher partait alors dans le vide (#154). */
/* #582 : un voyage passé s'ouvre sur son sommaire ; un geste absent de l'écran se cherche sur la page de sa rubrique, par ses vrais boutons */
const recule = async p => { await p.evaluate(() => history.back()); await sleep(400); };
const PAGE_DE = { partage: 'acces', retraits: 'photos', jour: 'jours', effacer: 'gerer', garder: 'gerer', 'g-oui': 'gerer' };
const click = (p, s) => until(() => p.evaluate((s, PAGE_DE) => { const m = /data-vy="([a-z-]+)"/.exec(s), e = document.querySelector(s); if (e) { e.click(); return true; }
  const r = m && PAGE_DE[m[1]], b = r && document.querySelector('#vyB .vyrub [data-id="' + r + '"], #vyB [data-vy="ong"][data-id="' + r + '"]'); if (b) b.click(); return false; }, s, PAGE_DE), s);
/* un « téléphone » : contexte neuf, donc sa propre session anonyme et aucun cache */
/* La recette telle qu'elle est publiée (avec la 3.0 en préparation, #32) : construite dans un dossier provisoire et
   servie sur un second port, comme le fait R1 dans e2e.js. Lancée une fois, au premier parcours qui la demande. */
let RECSITE = null;
function siteRecette() {
  if (RECSITE) return RECSITE;
  const path = require('path'), http = require('http'), root = path.join(__dirname, '..', '..'), dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'rec3-'));
  require('child_process').execFileSync('python3', [path.join(root, '_source/scripts/build_repo.py'), '--recette=' + dir], { stdio: 'ignore' });
  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
  const srv = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(8766, '127.0.0.1');
  srv.unref();
  return RECSITE = 'http://localhost:8766';
}
async function phone(k, { sk = false, me = null, vieuxFb = false, meteo = null, rec = false, site = null, panne = false } = {}) {
  const BASE = site || BASE0;
  const ctx = await browser.createBrowserContext();
  const p = await ctx.newPage(); p.errs = []; p.ctx = ctx; p.logs = []; ouverts.push(p);
  p.on('console', m => p.logs.push(m.text().slice(0, 160)));
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await p.setBypassServiceWorker(true);
  p.on('pageerror', e => p.errs.push(e.message));
  p.on('dialog', d => d.accept());
  await p.setRequestInterception(true);
  p.on('request', r => {
    const u = r.url();
    /* fb.js resté de la version d'avant : il ne connaît pas « plus » */
    if (vieuxFb && u.startsWith(BASE + '/fb.js')) return r.respond({ status: 200, contentType: 'text/javascript', body: fs.readFileSync('fb.js', 'utf8').replace(/\bplus\(/, 'plusAbsent(') });
    /* journée passée demandée à Open-Meteo (carnet, #35) : réponse simulée */
    if (meteo && /open-meteo\.com\/v1\/(forecast|archive)\?.*start_date=/.test(u)) { const d = /start_date=([0-9-]+)/.exec(u)[1], h = Array.from({ length: 24 }, (_, i) => d + 'T' + String(i).padStart(2, '0') + ':00');
      return r.respond({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ hourly: { time: h, temperature_2m: h.map(() => 28), weather_code: h.map(() => 1), wind_speed_10m: h.map(() => meteo), wind_direction_10m: h.map(() => 315) } }) }); }
    if (u.startsWith(BASE + '/config.js')) return r.respond({ status: 200, contentType: 'text/javascript', body: CONFIG });
    /* base qui tarde (F29) : les demandes attendent, l'essai les relâche */
    if (p.retenu && u.startsWith('http://127.0.0.1:' + EMU.fs)) return void p.retenu.push(r);
    if (p.coupe && u.startsWith('http://127.0.0.1:' + EMU.fs)) return r.abort(); /* la base ne répond plus (F13) */
    if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('http://127.0.0.1:' + EMU.fs) || u.startsWith('http://127.0.0.1:' + EMU.auth)) return r.continue();
    r.abort();
  });
  /* après la croisière, pour que ses journées soient finies */
  if (meteo) await p.evaluateOnNewDocument(() => { const R = Date, d = new R('2027-09-01T10:00:00+03:00').getTime() - R.now(); window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + d); } static now() { return R.now() + d; } }; });
  await p.evaluateOnNewDocument((emu, k, me, rec) => { if (location.protocol === 'about:') return; /* page vide : pas de stockage */ window.FIREBASE_EMU = emu; if (rec) window.RECETTE = true; if (me) localStorage.setItem('ion27:me:' + k, me); }, EMU, k, me, rec);
  /* la 3.0 plante au démarrage, sur un écouteur qu'elle seule pose : l'appli se rouvre sans elle (#466) */
  if (panne) await p.evaluateOnNewDocument(() => { const f = EventTarget.prototype.addEventListener; EventTarget.prototype.addEventListener = function (t, g, ...a) { if (t === 'hashchange' && /voyLienId/.test(String(g))) throw new Error("panne d'essai"); return f.call(this, t, g, ...a); }; });
  await p.goto(BASE + '/index.html#k=' + k + (sk ? '&s=codeskipper123' : ''), { waitUntil: 'load' });
  /* « isSk » est posé dès la lecture du lien : on attend que l'appareil soit rattaché dans la base */
  if (sk) {
    await until(async () => (await db.collection('trips/' + (rec ? 'rec_' : '') + k + '/skdev').get()).size > 0, 'appareil skipper rattaché');
    /* l'écran ne passe en mode skipper qu'au retour de cet envoi */
    await until(() => p.evaluate(() => document.documentElement.classList.contains('isSk')), 'mode skipper');
  }
  /* rien à toucher avant que les fiches de l'équipage soient là : sinon l'appli demande le prénom */
  /* le prénom sur l'accueil vient de la fiche reçue de la base */
  const prenom = { fran: 'François', paul: 'Paul', lea: 'Léa' }[me];
  if (prenom) await until(async () => (await txt(p, '#splash')).includes(prenom), 'fiche de ' + prenom + ' reçue');
  return p;
}
const enter = async p => { await click(p, '#goB'); await until(() => p.$eval('#splash', e => e.classList.contains('off')), 'accueil fermé'); };
const day = async (p, d) => { await enter(p); await click(p, '#dayBar [data-d="' + d + '"]'); await until(() => p.$('#cards [data-eday="' + d + '"], #cards .card'), 'cartes du jour'); };
const ideas = async p => { await click(p, '#crewB'); await click(p, '#crT [data-cg="idees"]'); await until(() => p.$('#crB [data-a="showIdea"]'), 'idées'); };
const carnet = async p => { await enter(p); await click(p, '#infoB'); await click(p, '#itabs [data-t="carnet"]'); };

/* chaque parcours a son voyage (déclaré dans les règles) et ses données de départ */
const TESTS = [
  ['F1', 'Journée modifiée par le skipper : écrite dans la base, relue par un autre téléphone', async k => {
    const p = await phone(k, { sk: true, me: 'fran' });
    await day(p, 'lun');
    await click(p, '#cards [data-eday="lun"]'); await until(() => p.$('#dayF [data-tl="0"][data-c="1"]'), 'éditeur de journée');
    await p.$eval('#dayF [data-tl="0"][data-c="1"]', e => { e.value = 'Départ émulateur'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.querySelector('#dayF').requestSubmit());
    const d = await until(async () => { const x = await read(k, 'days/lun'); return x && x.horaires && x; }, 'journée dans la base');
    ok(d.horaires[0].x === 'Départ émulateur', 'mal écrite : ' + JSON.stringify(d));
    const q = await phone(k, { me: 'paul' }); await day(q, 'lun');
    await until(async () => /Départ émulateur/.test(await txt(q, '#cards')), 'déroulé sur le second téléphone');
    return [p, q];
  }],
  ['F2', 'Escale retenue : programme écrit par le skipper, visible ailleurs', async k => {
    const p = await phone(k, { sk: true, me: 'fran' });
    await enter(p); await ideas(p); await click(p, '#crB [data-a="showIdea"]');
    await click(p, '#retB [data-a="retain"]');
    const id = await until(async () => (await read(k, 'ideas/s1')).prog, 'idée marquée au programme');
    /* chaque fiche part seule : l'idée peut arriver dans la base un instant avant le programme */
    await until(() => read(k, 'prog/' + id), 'escale absente du programme : ' + id, 8000);
    const q = await phone(k, { me: 'paul' }); await day(q, 'dim');
    await until(async () => /Sivota/.test(await txt(q, '#cards')), 'escale sur le second téléphone');
    return [p, q];
  }],
  ['F3', 'Vote d’un équipier : compté dans la base et chez les autres', async k => {
    const p = await phone(k, { me: 'paul' });
    await enter(p); await ideas(p);
    await click(p, '#crB [data-a="like"]');
    await until(async () => (await read(k, 'ideas/s1')).likes.paul === true, 'vote dans la base');
    const q = await phone(k, { me: 'lea' }); await enter(q); await ideas(q);
    await until(() => q.$('#crB [data-a="like"][aria-label="Ça me tente : 1"]'), 'un 👍 compté sur le second téléphone');
    return [p, q];
  }],
  ['F4', 'Carnet : proposition publiée par le skipper (transaction), lue par l’équipage', async k => {
    const p = await phone(k, { sk: true, me: 'fran' });
    await carnet(p); await click(p, '#cnB [data-cn="pub"]');
    /* l'appli se donne jusqu'à 30 s (écritures en attente, puis transaction) avant d'annoncer un échec : on attend un peu plus qu'elle */
    const x = await until(() => read(k, 'carnet/c1'), 'page publiée dans la base', 45000);
    ok(x.text === 'Premier bain émulateur' && !(await read(k, 'carnetp/c1')), 'proposition pas déplacée');
    const q = await phone(k, { me: 'paul' }); await carnet(q);
    /* « Notre semaine » ne montre pas les mots : ouvrir la journée qui annonce un souvenir (#315) */
    await until(async () => {
      await q.evaluate(() => { const t = [...document.querySelectorAll('#cnB .cnjour')].find(e => /souvenir/.test(e.textContent)); if (t) t.click(); });
      return /Premier bain émulateur/.test(await txt(q, '#cnB'));
    }, 'page sur le second téléphone');
    return [p, q];
  }],
  ['F6', 'Lien visiteur : sans prénom, coupé pour de bon, et sans réseau on dit qu’il ne l’est pas (#136, #157)', async k => {
    const p = await phone(k, { sk: true, me: 'fran' });
    await db.doc('trips/' + k + '/prog/kioni').set({ name: 'Kioni modifié' });
    await db.doc('trips/' + k + '/ideas/ph').set({ t: 'Plage photo', cat: 'plage', la: 38.6, lo: 20.8, by: 'paul', at: 2, img: 'data:image/jpeg;base64,/9j/4AAQ', imgc: 'Paul' });
    await enter(p); await click(p, '#crewB'); await click(p, '#crT [data-cg="groupe"]'); await click(p, '#crT [data-ct="crew"]'); await click(p, '#crB [data-a="skMenu"]');
    await click(p, '#crB [data-a2="vis"]');
    const vk = await until(async () => { const c = await read(k, 'conf/pub'); return c && c.vk; }, 'clé de la vitrine');
    const pub = async () => (await db.doc('pub/' + vk).get()).data();
    const v = await until(async () => { const d = await pub(); return d && d.ideas.some(i => i.id === 'ph') && d.prog.kioni && d; }, 'vitrine publiée', 25000);
    const ph = v.ideas.find(i => i.id === 'ph'); ok(ph.img === '' && ph.ex && !/data:image|Paul/.test(JSON.stringify(v)), 'photo de l\'équipage ou prénom dans la vitrine');
    /* un proche ouvre le lien */
    const ctx = await browser.createBrowserContext(), q = await ctx.newPage(); q.errs = []; q.logs = []; q.ctx = ctx; ouverts.push(q); await q.setBypassServiceWorker(true); await q.setRequestInterception(true);
    q.on('request', r => { const u = r.url(); if (u.startsWith(BASE + '/config.js')) return r.respond({ status: 200, contentType: 'text/javascript', body: CONFIG });
      if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('http://127.0.0.1:')) return r.continue(); r.abort(); });
    await q.evaluateOnNewDocument(emu => { window.FIREBASE_EMU = emu; }, EMU);
    await q.goto(BASE + '/index.html#v=' + vk, { waitUntil: 'load' });
    await until(async () => /Kioni modifié/.test(await txt(q, '#cards')), 'programme du skipper chez le visiteur');
    /* sans réseau : rien n'est coupé, et c'est dit */
    await p.evaluate(() => Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })); await click(p, '#crB [data-a2="visOff"]');
    await until(async () => /n'est pas coupé/.test(await txt(p, '#toast')), 'échec annoncé'); ok(await pub() && (await read(k, 'conf/pub')).vk === vk, 'clé oubliée ou vitrine coupée sans réseau');
    /* avec du réseau, une modification juste avant : la publication en attente ne recrée pas la vitrine */
    await p.evaluate(() => { delete navigator.onLine; }); await db.doc('trips/' + k + '/prog/foki').set({ name: 'Foki modifié' });
    await sleep(4300); await click(p, '#crB [data-a2="visOff"]');
    await until(async () => /Lien visiteur coupé/.test(await txt(p, '#toast')), 'coupure confirmée'); await sleep(7000);
    ok(!(await pub()), 'vitrine recréée après la coupure'); ok((await read(k, 'conf/pub')).off === true, 'coupure pas notée');
    await q.reload({ waitUntil: 'load' });
    await until(async () => /plus actif/.test(await txt(q, '#toast')), 'lien coupé annoncé'); await sleep(500);
    ok(!/Kioni modifié/.test(await txt(q, '#cards')) && !(await q.evaluate(() => Object.keys(localStorage).some(x => x.startsWith('ion27:pub:')))), 'copie gardée après la coupure');
    /* nouvelle vitrine, réseau perdu sans que le téléphone le sache : échec dit, rien ne la recrée ; puis
       déjà supprimée ailleurs : c'est coupé, pas une erreur sans fin */
    await click(p, '#crB [data-a2="vis"]');
    const vk2 = await until(async () => { const c = await read(k, 'conf/pub'); return c && c.vk; }, 'nouvelle clé'), pub2 = async () => (await db.doc('pub/' + vk2).get()).exists;
    await until(pub2, 'nouvelle vitrine', 25000);
    await p.setOfflineMode(true); await p.evaluate(() => Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })); await click(p, '#crB [data-a2="visOff"]');
    await until(async () => /pas confirmée/.test(await txt(p, '#toast')), 'coupure ratée annoncée', 45000); ok(await pub2(), 'coupée sans réseau'); await p.setOfflineMode(false); await db.doc('pub/' + vk2).delete();
    await p.reload({ waitUntil: 'load' }); await sleep(3000);
    await db.doc('trips/' + k + '/prog/foki').set({ name: 'Foki encore' }); await sleep(7000); ok(!(await pub2()), 'vitrine recréée à la réouverture');
    await enter(p); await click(p, '#crewB'); await click(p, '#crT [data-cg="groupe"]'); await click(p, '#crT [data-ct="crew"]'); await click(p, '#crB [data-a="skMenu"]'); await click(p, '#crB [data-a2="visOff"]');
    await until(async () => /Lien visiteur coupé/.test(await txt(p, '#toast')), 'vitrine déjà absente : coupure refusée');
    return [p, q];
  }],
  ['F8', '« Voir comme mes proches » : lien créé sans envoi, vue à jour, « Revenir » et « retour » ramènent en skipper (#31)', async k => {
    const p = await phone(k, { sk: true, me: 'fran' });
    await db.doc('trips/' + k + '/prog/kioni').set({ name: 'Kioni modifié' });
    const onglet = async () => { await click(p, '#crewB'); await click(p, '#crT [data-cg="groupe"]'); await click(p, '#crT [data-ct="crew"]'); await click(p, '#crB [data-a="skMenu"]'); };
    /* un seul toucher, même juste après un retour en skipper : l'appli attend que le voyage en base soit relu (#566) */
    const apercu = async () => { await click(p, '#crB [data-a2="ap"]'); await until(() => p.$('#apB'), 'aperçu ouvert d\'un seul toucher', 40000); };
    const skipper = () => until(() => p.evaluate(() => !document.getElementById('apB') && document.documentElement.classList.contains('isSk') && !!document.querySelector('#crewP.on [data-a2="ap"]')), 'retour en skipper, sur Équipage', 30000);
    const vue = t => until(async () => new RegExp(t).test(await txt(p, '#cards')), t + ' dans l’aperçu', 30000);
    await enter(p); await onglet();
    /* un texte commencé pendant la préparation : pas de rechargement, rien de perdu */
    await until(() => p.$('#crB form[data-f="news"] textarea'), 'annonce');
    await until(() => p.evaluate(() => { const b = document.querySelector('#crB [data-a2="ap"]'); if (!b) return false; b.click(); document.querySelector('#crB form[data-f="news"] textarea').value = 'en cours'; return true; }), 'bouton');
    await until(async () => /Aperçu annulé/.test(await txt(p, '#toast')), 'annulation dite', 40000);
    ok(await p.$eval('#crB form[data-f="news"] textarea', e => e.value === 'en cours') && !(await p.$('#apB')), 'saisie perdue');
    await p.$eval('#crB form[data-f="news"] textarea', e => { e.value = ''; });
    await apercu(); await vue('Kioni modifié');
    const conf = await read(k, 'conf/pub'); ok(conf && conf.vk && !conf.off, 'lien pas créé');
    ok(await p.evaluate(() => !localStorage.getItem('ion27:v') && !Object.keys(localStorage).some(x => x.startsWith('ion27:pub:')) && !document.querySelector('#whoM.on')), 'l’aperçu a gardé ou demandé quelque chose');
    await click(p, '#apB'); await skipper();
    /* une modification, puis « Voir » aussitôt : elle y est, avec le même lien */
    await db.doc('trips/' + k + '/prog/kioni').set({ name: 'Kioni encore changé' });
    await until(async () => /Kioni encore changé/.test(await txt(p, '#cards')), 'modification reçue');
    await apercu(); await vue('Kioni encore changé'); ok((await read(k, 'conf/pub')).vk === conf.vk, 'lien remplacé');
    /* « retour » d'Android : la fiche se ferme d'abord, puis on revient en skipper, sans quitter l'appli */
    await enter(p); await until(() => p.$('#cards .card'), 'cartes'); if (!(await p.$('#cards .card:not(.ovc)'))) await click(p, '#dayBar .dseg'); await sleep(600); await p.click('#cards .card:not(.ovc)'); await until(() => p.$('#sheet.on'), 'fiche'); await sleep(600);
    await p.evaluate(() => history.back()); await until(() => p.evaluate(() => !document.querySelector('#sheet.on') && !!document.getElementById('apB')), 'fiche fermée, encore en aperçu');
    await p.reload({ waitUntil: 'load' }); await until(() => p.$('#apB'), 'aperçu après rechargement');
    await p.evaluate(() => history.back()); await skipper();
    await p.evaluate(() => history.back()); await sleep(1500); ok(!(await p.$('#apB')), '« retour » ramène dans l’aperçu');
    return [p];
  }],
  ['F29', 'Lien visiteur touché avant la fin de la lecture : l’appli patiente puis partage ; base muette, « Pas encore synchronisé » et rien de publié (#566)', async k => {
    const p = await phone(k, { sk: true, me: 'fran' });
    /* partage du téléphone simulé ; à la fin il refuse un toucher trop ancien : l'appli le dit */
    await p.evaluateOnNewDocument(() => { navigator.share = async d => { if (sessionStorage.getItem('essai-refus')) throw new DOMException('trop tard', 'NotAllowedError'); window.PARTAGE = d.url; }; });
    const onglet = async () => { await enter(p); await click(p, '#crewB'); await click(p, '#crT [data-cg="groupe"]'); await click(p, '#crT [data-ct="crew"]'); await click(p, '#crB [data-a="skMenu"]'); };
    const muette = async () => { p.retenu = []; await p.reload({ waitUntil: 'load' }); await onglet(); await until(() => p.$('#crB [data-a2="vis"]'), 'bouton du lien'); await sleep(1500); };
    const lache = () => { const L = p.retenu; p.retenu = null; L.forEach(r => r.continue()); };
    const partage = () => p.evaluate(() => window.PARTAGE || ''), dit = () => txt(p, '#toast');
    await muette(); await click(p, '#crB [data-a2="vis"]'); await sleep(1500);
    ok(/Un instant/.test(await dit()) && !(await partage()), 'pas d’attente : ' + await dit());
    ok(!(await read(k, 'conf/pub')), 'lien créé avant la lecture'); lache();
    const url = await until(partage, 'vue partie après l’attente', 20000), vk = (await read(k, 'conf/pub')).vk;
    ok(url.includes(vk) && (await db.doc('pub/' + vk).get()).exists, 'partage sans vue publiée : ' + url);
    const at = (await db.doc('pub/' + vk).get()).data().at;
    await muette(); await click(p, '#crB [data-a2="vis"]');
    await until(async () => /Pas encore synchronisé/.test(await dit()), 'refus après 8 s', 12000);
    ok(!(await partage()) && (await db.doc('pub/' + vk).get()).data().at === at, 'publié sans avoir relu');
    lache(); await p.evaluate(() => sessionStorage.setItem('essai-refus', '1')); await sleep(3000);
    await click(p, '#crB [data-a2="vis"]'); await until(async () => /touche à nouveau/.test(await dit()), 'partage refusé : dit', 20000);
    /* menu quitté pendant l'attente : rien n'est partagé */
    await p.evaluate(() => sessionStorage.removeItem('essai-refus')); await muette(); await click(p, '#crB [data-a2="vis"]'); await p.evaluate(() => history.back()); await until(() => p.evaluate(() => !document.querySelector('#crewP.on [data-a2="vis"]')), 'menu quitté'); lache(); await sleep(6000);
    ok(!(await partage()), 'partagé après avoir quitté le menu');
    /* pareil pour « Voir comme mes proches » : pas d'aperçu ni de rechargement */
    await muette(); await click(p, '#crB [data-a2="ap"]'); await p.evaluate(() => history.back()); await until(() => p.evaluate(() => !document.querySelector('#crewP.on [data-a2="vis"]')), 'menu quitté'); lache(); await sleep(6000);
    ok(!(await p.$('#apB')), 'aperçu ouvert après avoir quitté le menu');
    return [p];
  }],
  ['F30', '« Embarquer » sur la vraie connexion : téléphone vierge, déjà à bord, autre compte, second voyage (#551, #566)', async k => {
    const { declarer } = await import('./regles-emu.mjs'), T = Date.now(), k2 = k + 'b', k3 = k + 'c', w = k + 'w';
    const mel = n => n + '-' + T + '@example.com', cred = n => JSON.stringify({ sub: 'e-' + n + '-' + T, email: mel(n), email_verified: true });
    const sha = x => require('crypto').createHash('sha256').update(x).digest('hex');
    const attendre = (cle, n, t = 'k') => db.doc('attendus/' + sha(cle) + '_' + sha(mel(n))).set({ k: cle, t, a: mel(n), p: 'skipper', v: 'Croisière ' + cle.slice(-1) });
    const inscrit = async (cle, n) => (await db.collection('portes/' + cle + '/membres').get()).docs.some(d => d.data().a === mel(n));
    const ici = (p, x) => p.evaluate(x => localStorage.getItem(x) || '', x);
    /* « Embarquer » recharge la page : on attend la clé sur la page revenue */
    const ouvert = (p, cle) => until(async () => await ici(p, 'ion27:k') === cle, 'croisière ' + cle + ' ouverte', 30000);
    /* « Mes voyages », connexion Google de la page avec le compte voulu, puis « Embarquer » */
    const embarque = async (p, cle, n) => {
      await until(() => p.evaluate(() => { const v = document.querySelector('#vyP.on'); if (v) return true; /* téléphone vierge : « Retrouver mes voyages avec Google » ; sinon « Mes voyages » de la barre */
        const b = document.querySelector('#goVoyB:not([hidden])') || [...document.querySelectorAll('button')].find(e => /Retrouver mes voyages/.test(e.textContent)); if (b) b.click(); return false; }), '« Mes voyages » ouvert', 30000);
      if (n) { await p.evaluate(c => { window.V3_GOOGLE_ESSAI = c; }, cred(n)); await until(() => p.evaluate(() => { const b = document.querySelector('#vyB [data-vy="google"]'); if (b) b.click(); return !!document.querySelector('#vyB [data-vy="embarquer"]'); }), 'connexion et carte', 30000); }
      await click(p, '#vyB [data-vy="embarquer"][data-id="' + cle + '"]');
    };
    /* l'appli se recharge parfois d'elle-même juste après « Embarquer » : un rechargement de l'essai qui la croise se rejoue */
    const rouvre = p => until(async () => { await p.reload({ waitUntil: 'load' }); return true; }, 'rouverte', 20000);
    await declarer(...CLES, k2, k3, w);
    try {
      /* une croisière sans aucune fiche serait prise pour un lien mort, et l'appli reviendrait à l'ancienne */
      for (const x of [k2, k3]) await db.doc('trips/' + x + '/crew/fran').set({ name: 'François', sk: true });
      for (const x of [k, k2, k3, w]) { await db.doc('portes/' + x).set({ etat: 'on' }); await db.doc('portes/' + x + '/prive/code').set({ code: '' }); }
      /* 1. téléphone vierge : ni lien ni compte ; il entre sans que Google soit redemandé */
      await attendre(k, 'ami');
      const v = await browser.createBrowserContext(), p = await v.newPage(); p.errs = []; p.logs = []; p.ctx = v; ouverts.push(p);
      await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true }); await p.setBypassServiceWorker(true); p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => p.logs.push(m.text().slice(0, 160))); await p.setRequestInterception(true);
      p.on('request', r => { const u = r.url(); if (u.startsWith(BASE + '/config.js')) return r.respond({ status: 200, contentType: 'text/javascript', body: CONFIG });
        if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('http://127.0.0.1:')) return r.continue(); r.abort(); });
      await p.evaluateOnNewDocument(emu => { window.FIREBASE_EMU = emu; }, EMU);
      await p.goto(BASE + '/index.html', { waitUntil: 'load' });
      await embarque(p, k, 'ami');
      await until(async () => await inscrit(k, 'ami'), 'vierge : inscrit', 40000);
      await ouvert(p, k);
      /* 2. déjà à bord (même compte) : une autre croisière s'ouvre, sans redemander Google */
      await attendre(k2, 'ami'); await rouvre(p);
      await embarque(p, k2);
      await until(async () => await inscrit(k2, 'ami'), 'déjà à bord : inscrit', 40000);
      await ouvert(p, k2); ok(await inscrit(k, 'ami'), 'déjà à bord : inscription perdue');
      /* 3. second voyage à venir : il s'ajoute sur ce téléphone, la croisière principale reste */
      await attendre(w, 'ami', 'w'); await rouvre(p);
      await embarque(p, w);
      await until(async () => await inscrit(w, 'ami'), 'second voyage : inscrit', 40000);
      await sleep(3000); ok(await ici(p, 'ion27:k') === k2, 'second voyage : croisière principale changée');
      ok(await p.evaluate(w => Object.keys(localStorage).some(x => (x + localStorage.getItem(x)).includes(w)), w), 'second voyage pas gardé');
      /* 4. autre compte : le téléphone est à bord avec « bord », la désignation vise « ami » : refusé, rien ne change */
      await attendre(k3, 'ami');
      const q = await phone(k);
      await q.evaluateOnNewDocument(c => { window.V3_GOOGLE_LIE = c; try { localStorage.setItem('appli-voyages:sorti', '1'); } catch (_) { /* page vide */ } }, cred('bord'));
      /* le premier rechargement peut croiser celui que l'appli fait d'elle-même */
      await sleep(2000); await rouvre(q);
      await until(async () => await inscrit(k, 'bord'), 'autre compte : à bord', 40000);
      await sleep(3000);
      await embarque(q, k3, 'ami');
      await until(async () => (await txt(q, '#toast')).includes('déjà à bord avec ' + mel('bord')), 'autre compte pas dit', 20000);
      ok(await ici(q, 'ion27:k') === k && !(await inscrit(k3, 'ami')), 'autre compte : quelque chose a changé');
      return [p, q];
    } finally { await declarer(...CLES); }
  }],
  ['F12', 'Mode équipier : avec la vraie base, aucun contrôle ne rend les droits, le vote est à son nom, retour en skipper (#297)', async k => {
    const p = await phone(k, { sk: true, me: 'fran' });
    const onglet = async () => { await click(p, '#crewB'); await click(p, '#crT [data-cg="groupe"]'); await click(p, '#crT [data-ct="crew"]'); await click(p, '#crB [data-a="skMenu"]'); };
    await enter(p); await onglet();
    await Promise.all([p.waitForNavigation(), click(p, '#crB [data-a="eqOn"]')]);
    await until(() => p.$('#eqB'), 'bandeau');
    await enter(p); await ideas(p); await click(p, '#crB [data-a="like"]');
    await until(async () => (await read(k, 'ideas/s1')).likes.fran === true, 'vote sous son nom');
    await sleep(2000); /* le temps qu'un contrôle du rôle aurait répondu */
    ok(await p.evaluate(() => !document.documentElement.classList.contains('isSk') && !document.querySelector('#crB .skm')), 'droits revenus');
    ok((await read(k, 'crew/fran')).sk === true, '« skipper » retiré de sa fiche');
    ok((await db.collection('trips/' + k + '/usage').get()).size === 0, 'geste compté');
    await Promise.all([p.waitForNavigation(), click(p, '#eqB')]);
    await until(() => p.evaluate(() => document.documentElement.classList.contains('isSk') && !document.getElementById('eqB')), 'retour en skipper');
    return [p];
  }],
  ['F10', 'Recette : sa vue des proches part au toucher seulement, avec sa propre empreinte (#31)', async k => {
    const p = await phone(k, { sk: true, rec: true }), base = 'rec_' + k;
    await db.doc('trips/' + base + '/prog/kioni').set({ name: 'Kioni recette' });
    await click(p, '#goCrew'); await click(p, '#crT [data-cg="groupe"]'); await click(p, '#crT [data-ct="crew"]'); await click(p, '#crB [data-a="skMenu"]');
    await until(() => p.evaluate(() => { const x = document.querySelector('#whoM.on'); if (x) x.classList.remove('on'); return true; }), 'prénom');
    /* la fenêtre du prénom retirée, l'appli dépile son « retour » un instant après : touché avant, l'aperçu
       s'ouvrait puis ce retour en retard ramenait en skipper (rouge par moments sur GitHub) */
    await sleep(1000);
    ok(!(await db.doc('trips/' + base + '/conf/pub').get()).exists, 'publié sans toucher');
    await click(p, '#crB [data-a2="ap"]'); await until(() => p.$('#apB'), 'aperçu ouvert', 40000);
    const vk = (await db.doc('trips/' + base + '/conf/pub').get()).data().vk, v = (await db.doc('pub/' + vk).get()).data();
    ok(v.kh === require('crypto').createHash('sha256').update(base).digest('hex') && v.prog.kioni, 'vitrine de recette mal publiée');
    ok(!(await read(k, 'conf/pub')), 'la recette a touché au voyage de la vraie appli');
    return [p];
  }],
  ['F13', 'Recette : « Vérifier mon compte » répond par oui ou non, sans adresse (#32)', async k => {
    const p = await phone(k, { sk: true, rec: true, site: siteRecette() }), base = 'rec_' + k;
    const menu = async () => { await click(p, '#goCrew'); await click(p, '#crT [data-cg="groupe"]'); await click(p, '#crT [data-ct="crew"]'); await click(p, '#crB [data-a="skMenu"]');
      await until(() => p.evaluate(() => { const x = document.querySelector('#whoM.on'); if (x) x.classList.remove('on'); return true; }), 'prénom'); };
    await menu(); await until(() => p.$('[data-cpt]'), '« Vérifier mon compte » dans le menu du skipper');
    ok(!(await p.$('[data-v3t]')) && !/3\.0/.test(await p.evaluate(() => document.getElementById('crewP').textContent)), 'interrupteur de la 3.0 encore là');
    await click(p, '[data-cpt]');
    const lignes = await until(() => p.evaluate(() => { const l = [...document.querySelectorAll('.cptl li')].map(e => e.textContent); return l.length === 6 && l; }), 'six réponses');
    /* skipper par code, sans compte Google : rattaché à la recette, rien d'autre */
    ok(/attaché à cet appareil : non/.test(lignes[0]) && /vérifiée : non/.test(lignes[1]) && /propriétaire du voyage : non/.test(lignes[2]), 'compte sans Google mal lu : ' + lignes.join(' | '));
    ok(/Recette : cet appareil est rattaché par le code skipper : oui/.test(lignes[3]) && /Vraie croisière.*propriétaire : non/.test(lignes[4]) && /Vraie croisière.*code skipper : non/.test(lignes[5]), 'rattachement mal lu : ' + lignes.join(' | '));
    const ecran = await p.evaluate(() => document.getElementById('crewP').textContent), uid = (await db.collection('trips/' + base + '/skdev').get()).docs[0].id;
    ok(!ecran.includes('@') && !ecran.includes(uid), 'adresse ou identifiant de compte affiché');
    ok(!(await read(k, 'meta/owner')) && (await db.collection('trips/' + k + '/skdev').get()).size === 0, 'la vérification a écrit dans le vrai voyage');
    /* le propriétaire Google de la recette, posé dans la base pour l'essai : la ligne passe à oui */
    await db.doc('trips/' + base + '/meta/owner').set({ uid }); await click(p, '[data-cpt]');
    await until(() => p.evaluate(() => /propriétaire du voyage : oui/.test((document.querySelectorAll('.cptl li')[2] || {}).textContent || '')), 'propriétaire de la recette reconnu');
    return [p];
  }],
  ['F16', 'Recette, 3.0 : le skipper se connecte à part, crée un voyage inventé, désigne une adresse ; elle le voit, puis plus (#395)', async k => {
    const p = await phone(k, { sk: true, rec: true, site: siteRecette() }), base = 'rec_' + k, T = Date.now(), mel = n => n + '-' + T + '@example.com';
    const cred = n => JSON.stringify({ sub: 'g-' + n + '-' + T, email: mel(n), email_verified: true }), compte = c => p.evaluate(x => { window.V3_GOOGLE_ESSAI = x; }, c);
    const menu = async () => { await click(p, '#goCrew'); await click(p, '#crT [data-cg="groupe"]'); await click(p, '#crT [data-ct="crew"]'); await click(p, '#crB [data-a="skMenu"]');
      await until(() => p.evaluate(() => { const x = document.querySelector('#whoM.on'); if (x) x.classList.remove('on'); return true; }), 'prénom');
      /* #583 : « qui peut lire » est la page « Voyages passés » de la rubrique « Le voyage » */
      await click(p, '#crB [data-skr="voyage"]'); await click(p, '#crB [data-skp="passes"]'); };
    const bloc = () => p.evaluate(() => document.getElementById('crewP').textContent), vu = async (re, quoi, ms) => { try { return await until(async () => re.test(await bloc()), quoi, ms); } catch (e) { throw new Error(e.message + ' ; bloc : …' + (await bloc()).split('qui peut lire').pop().slice(0, 400)); } };
    const appareil = async () => JSON.stringify((await db.collection('trips/' + base + '/skdev').get()).docs.map(d => d.id));
    const avant = await appareil(), uid = JSON.parse(avant)[0];
    /* skipper sans compte Google dans « Mode skipper » : pas de connexion proposée ici */
    await menu(); await vu(/d'abord avec Google dans « Mode skipper »/, 'consigne sans compte Google'); ok(!(await p.$('[data-va="co"]')), 'connexion proposée sans compte Google relié');
    /* le compte Google relié à l'appareil, comme par « Se connecter avec Google » du mode skipper (à l'essai : au rechargement) */
    await p.evaluateOnNewDocument(c => { window.V3_GOOGLE_LIE = c; }, cred('sk')); await p.reload({ waitUntil: 'load' });
    await until(() => p.evaluate(() => document.documentElement.classList.contains('isSk')), 'mode skipper après rechargement');
    /* une seule connexion (#554) : le compte de l'appli sert aussi aux voyages passés */
    await menu(); await vu(new RegExp('Connecté pour les voyages passés avec ' + mel('sk').replace(/\./g, '\\.')), 'connexion reprise de l’appli'); ok(!(await p.$('[data-va="co"]')), 'Google redemandé');
    /* « Se déconnecter » est un choix : la reprise n'y revient pas, même après réouverture */
    await click(p, '[data-va="de"]'); await until(() => p.$('[data-va="co"]'), 'bouton après la déconnexion', 30000);
    await p.reload({ waitUntil: 'load' }); await until(() => p.evaluate(() => document.documentElement.classList.contains('isSk')), 'mode skipper');
    await menu(); await until(() => p.$('[data-va="co"]'), 'reconnecté malgré « Se déconnecter »', 30000);
    /* connexion ratée : un message, rien de changé */
    await compte('pas un compte'); await click(p, '[data-va="co"]'); await vu(/Ça n'a pas marché/, 'message après une connexion ratée');
    /* connexion avec le même compte : même identifiant que l'appareil, qui garde sa place dans la croisière */
    /* le téléphone retient encore le compte d'avant, dont la session a expiré : se connecter ici l'oublie (ses copies ne se montrent plus) */
    await p.evaluate(() => localStorage.setItem('ion27:vyc', 'compte-d-avant'));
    await compte(cred('sk')); await click(p, '[data-va="co"]');
    await until(() => p.evaluate(() => localStorage.getItem('ion27:vyc') !== 'compte-d-avant'), 'compte d’avant encore retenu après la connexion d’un autre');
    await vu(new RegExp('Connecté pour les voyages passés avec ' + mel('sk').replace(/\./g, '\\.')), 'compte connecté'); await vu(/Aucun voyage passé à toi ici/, 'liste vide');
    ok((await admin.auth().getUserByEmail(mel('sk'))).uid === uid, 'le compte des voyages passés n’est pas celui de l’appareil');
    ok(await appareil() === avant && await p.evaluate(() => document.documentElement.classList.contains('isSk')), 'la connexion aux voyages a changé l’identité de l’appareil');
    /* pas encore propriétaire Google : la base refuse le voyage inventé, et l'écran le dit */
    await click(p, '[data-va="inv"]'); await vu(/La base a refusé/, 'refus dit à l’écran');
    for (const t of [base, k]) { await db.doc('trips/' + t + '/meta/owner').set({ uid }); await db.doc('trips/' + t + '/skdev/' + uid).set({ code: 'codeskipper123' }); }
    await db.doc('skippers/' + uid).set({ k: base });
    /* deux touchers coup sur coup : un seul voyage */
    await p.evaluate(() => { const b = document.querySelector('[data-va="inv"]'); b.click(); b.click(); }); await until(() => p.$('[data-va="v"]'), 'voyage inventé dans la liste');
    const fiches = (await db.collection('voyages').where('proprio', '==', uid).get()).docs; ok(fiches.length === 1 && /^rec-essai-/.test(fiches[0].id) && fiches[0].data().etat === 'complet', 'voyage inventé mal créé');
    /* il se lit pour de bon dans « Mes voyages » : deux jours, trois photos ouvertes et une fermée */
    await click(p, '#goVoy'); await click(p, '#vyB .vyc[data-vy="ouvrir"]'); await until(() => p.evaluate(() => /Voyage inventé/.test(document.getElementById('vyB').innerText) && document.querySelectorAll('#vyB .cnjour img').length === 2), 'voyage inventé lisible'); await click(p, '[data-vy="partage"]');
    await until(() => p.evaluate(() => /3 photos visibles[\s\S]*1 fermée/.test(document.getElementById('vyB').innerText)), 'photos du voyage inventé'); await click(p, '#vyP [data-vy="fermer"]'); await sleep(400);
    const v = fiches[0].id, acces = async () => (await db.collection('acces').where('v', '==', v).get()).docs.map(d => d.data().a);
    /* désigner : adresse refusée (la saisie reste), puis adresse en majuscules rangée en minuscules */
    await click(p, '[data-va="v"]'); await vu(/toi seul le vois/, 'personne désignée au départ');
    await p.type('#vaMel', 'pas une adresse'); await click(p, '[data-va="add"]'); await vu(/Ce n'est pas une adresse e-mail/, 'adresse refusée');
    ok(await p.$eval('#vaMel', x => x.value) === 'pas une adresse', 'saisie effacée après un refus'); await p.$eval('#vaMel', x => { x.value = ''; x.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.type('#vaMel', ' ' + mel('ami').toUpperCase()); await p.evaluate(() => { const b = document.querySelector('[data-va="add"]'); b.click(); b.click(); }); await until(() => p.$('[data-va="ret"]'), 'personne désignée affichée');
    ok(JSON.stringify(await acces()) === JSON.stringify([mel('ami')]), 'accès mal enregistré : ' + JSON.stringify(await acces())); ok(await p.$eval('#vaMel', x => x.value) === '', 'saisie gardée après la réussite');
    /* retirer puis remettre d'un geste */
    await click(p, '[data-va="ret"]'); await until(() => p.$('[data-va="rem"]'), '« Remettre » proposé'); ok(!(await acces()).length, 'accès pas retiré');
    await click(p, '[data-va="rem"]'); await until(async () => (await acces()).length === 1 && p.$('[data-va="ret"]'), 'accès remis');
    /* réseau coupé : le geste échoue, l'écran le dit ; ni l'adresse saisie ni le chemin du voyage ne vont dans le
       journal du téléphone (la bibliothèque les écrit dans la console) ; réseau revenu, rien n'est parti */
    await p.setOfflineMode(true); await sleep(1500); /* la coupure redessine le menu : on tape après */ await p.type('#vaMel', mel('horsligne')); await click(p, '[data-va="add"]'); await vu(/Pas de réseau/, 'message sans réseau', 30000);
    ok(await p.$eval('#vaMel', x => x.value) === mel('horsligne'), 'saisie perdue après un échec');
    /* le champ garde la main quand le menu se redessine pendant la frappe (une donnée de l'équipage arrive) */
    await p.$eval('#vaMel', x => { x.value = ''; x.dispatchEvent(new Event('input', { bubbles: true })); }); await p.type('#vaMel', 'abd'); await p.keyboard.press('ArrowLeft');
    await db.doc('trips/' + base + '/crew/redessin' + T).set({ n: 'Redessin', at: T }); await sleep(1500);
    ok(await p.evaluate(() => document.activeElement && document.activeElement.id) === 'vaMel', 'le champ d’adresse a perdu la main au redessin');
    await p.keyboard.type('c'); ok(await p.$eval('#vaMel', x => x.value) === 'abcd', 'après un redessin, la frappe ne continue pas où était le curseur : ' + await p.$eval('#vaMel', x => x.value));
    await p.$eval('#vaMel', x => { x.value = ''; x.dispatchEvent(new Event('input', { bubbles: true })); }); await p.type('#vaMel', mel('horsligne'));
    await click(p, '[data-va="ret"]'); await vu(/Pas de réseau/, 'message sans réseau (retirer)', 30000);
    let range = await p.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage));
    ok(!range.includes('@example.com') && !range.includes(v) && !/acces\/|voyages\//.test(range), 'adresse ou chemin d’un voyage passé rangé dans le téléphone après un geste raté : ' + (range.match(/.{80}(@example\.com|acces\/|voyages\/).{80}/) || [''])[0]);
    await p.setOfflineMode(false); await sleep(4000); ok(JSON.stringify(await acces()) === JSON.stringify([mel('ami')]), 'un geste raté sans réseau est parti au retour du réseau : ' + JSON.stringify(await acces()));
    /* « Actualiser » relit aussi les accès : un accès donné depuis un autre appareil apparaît */
    await db.doc('acces/' + v + '_' + require('crypto').createHash('sha256').update(mel('deux')).digest('hex')).set({ v, a: mel('deux'), p: uid });
    /* un voyage effacé garde sa fiche dans la base : il ne se propose plus dans le menu */
    await db.doc('voyages/rec-efface-' + T).set({ proprio: uid, etat: 'retire', titre: 'Voyage effacé (essai)' });
    await click(p, '[data-va="li"]'); await vu(new RegExp(mel('deux').replace(/\./g, '\\.')), 'accès donné ailleurs, vu après « Actualiser »'); ok(!/Voyage effacé/.test(await bloc()), 'un voyage effacé reste proposé');
    await p.$eval('#vaMel', x => { x.value = ''; x.dispatchEvent(new Event('input', { bubbles: true })); });
    /* changer de compte, fenêtre fermée : on reste connecté, l'écran ne bouge pas */
    await compte('pas un compte'); await click(p, '[data-va="ch"]'); await vu(/Ça n'a pas marché/, 'changement de compte raté');
    ok(new RegExp(mel('sk').replace(/\./g, '\\.')).test(await bloc()) && await p.$('[data-va="ret"]'), 'déconnecté par un changement de compte raté');
    /* la personne désignée, sur ce même téléphone : elle voit le voyage, aucune adresse d'un autre, aucun geste dessus */
    await compte(cred('ami')); await click(p, '[data-va="ch"]');
    await vu(/On t'a ouvert\s*Voyage inventé \(essai\)/, 'voyage ouvert à la personne désignée'); let t = await bloc();
    ok(!t.includes(mel('sk')) && /Aucun voyage passé à toi ici/.test(t) && !(await p.$('[data-va="v"]')) && !(await p.$('[data-va="ret"]')), 'la personne désignée voit trop : ' + t.slice(-300));
    ok(await appareil() === avant && await p.evaluate(() => document.documentElement.classList.contains('isSk')), 'changer de compte a changé l’identité de l’appareil');
    /* accès retiré par le skipper : à l'actualisation suivante, plus rien */
    for (const d of (await db.collection('acces').where('v', '==', v).get()).docs) await d.ref.delete();
    await click(p, '[data-va="li"]'); await until(async () => !/On t'a ouvert/.test(await bloc()) && /Aucun voyage passé/.test(await bloc()), 'voyage retiré de la liste');
    /* un compte jamais désigné : même écran */
    await compte(cred('autre')); await click(p, '[data-va="ch"]'); await vu(new RegExp(mel('autre').replace(/\./g, '\\.')), 'autre compte'); ok(!/On t'a ouvert/.test(await bloc()), 'un compte non désigné voit un voyage');
    /* se déconnecter : plus rien d'un voyage passé à l'écran ; rien de rangé par l'appli dans le téléphone */
    await click(p, '[data-va="de"]'); await until(() => p.$('[data-va="co"]'), 'déconnecté'); t = await bloc(); ok(!/Voyage inventé/.test(t) && !t.includes(mel('autre')) && !t.includes(mel('ami')), 'reste d’un voyage après déconnexion');
    ok(!(await p.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).includes('@example.com'), 'adresse rangée dans le téléphone');
    /* se déconnecter ferme aussi la session gardée par Firebase sur le téléphone */
    await compte(cred('ami')); await click(p, '[data-va="co"]'); await vu(new RegExp(mel('ami').replace(/\./g, '\\.')), 'reconnecté');
    await click(p, '[data-va="de"]'); await until(() => p.$('[data-va="co"]'), 'déconnecté de nouveau');
    const garde = await p.evaluate(() => new Promise(r => { const q = indexedDB.open('firebaseLocalStorageDb'); q.onerror = () => r(''); q.onsuccess = () => { try { const g = q.result.transaction('firebaseLocalStorage').objectStore('firebaseLocalStorage').getAll(); g.onsuccess = () => r(JSON.stringify(g.result)); g.onerror = () => r(''); } catch (e) { r(''); } }; }));
    ok(!garde.includes(mel('ami')), 'la session des voyages passés est restée sur le téléphone après « Se déconnecter »');
    return [p];
  }],
  ['F15', 'Recette, 3.0 : le skipper importe un voyage inventé depuis « Mes voyages », le lit et voit sa carte ; une personne désignée le lit sans les photos fermées (#396, #397, #398, #400)', async k => {
    const INV = require('./voyage-invente.js'), path = require('path'), sha = t => require('crypto').createHash('sha256').update(t).digest('hex');
    const site = siteRecette(), base = 'rec_' + k, T = Date.now(), mel = n => n + '-' + T + '@example.com', cred = n => JSON.stringify({ sub: 'g-' + n + '-' + T, email: mel(n), email_verified: true });
    const texte = (x, s) => x.evaluate(s => (document.querySelector(s) || {}).innerText || '', s), vu = (x, re, quoi, ms) => until(async () => re.test(await texte(x, '#vyB')), quoi, ms);
    /* le skipper : 3.0 allumée, compte Google relié à l'appareil, propriétaire de la recette */
    const p = await phone(k, { sk: true, rec: true, site });
    await p.evaluateOnNewDocument(c => { window.V3_GOOGLE_LIE = c; }, cred('sk')); await p.reload({ waitUntil: 'load' });
    await until(() => p.evaluate(() => document.documentElement.classList.contains('isSk')), 'mode skipper après rechargement');
    const uid = (await db.collection('trips/' + base + '/skdev').get()).docs[0].id;
    for (const t of [base, k]) { await db.doc('trips/' + t + '/meta/owner').set({ uid }); await db.doc('trips/' + t + '/skdev/' + uid).set({ code: 'codeskipper123' }); }
    await db.doc('skippers/' + uid).set({ k: base });
    /* « Mes voyages » : rien n'est lu avant le toucher ; connexion à part, puis le bouton d'import */
    ok(!(await db.collection('voyages').where('proprio', '==', uid).get()).size, 'un voyage existe déjà');
    await click(p, '#goVoy'); await until(() => p.$('[data-vy="importer"]'), 'une seule connexion (#554) : « Importer un voyage » sans second compte Google', 30000); ok(!(await p.$('[data-vy="google"]')), 'Google redemandé');
    /* le fichier : voyage inventé, cinq images dessinées par le navigateur et chargées d'une fausse position */
    const brut = await p.evaluate(async () => { const out = []; for (let n = 0; n < 5; n++) { const c = document.createElement('canvas'); c.width = 800; c.height = 600; const g = c.getContext('2d'); g.fillStyle = ['#0a3b58', '#14a8bd', '#ff6a3d', '#2a9d8f', '#e9c46a'][n]; g.fillRect(0, 0, 800, 600); g.fillStyle = '#fff'; g.font = '900 120px sans-serif'; g.fillText('Essai ' + (n + 1), 60, 300);
      const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); out.push([...new Uint8Array(await b.arrayBuffer())]); } return out; });
    const seg = (m, d) => Buffer.from([0xFF, m, (d.length + 2) >> 8, (d.length + 2) & 255, ...d]), images = {};
    brut.forEach((o, n) => { const b = Buffer.from(o); images['p00' + (n + 1)] = Buffer.concat([b.subarray(0, 2), seg(0xE1, Buffer.from('Exif\0\0POSITION-SECRETE', 'latin1')), b.subarray(2), Buffer.from('APRES')]); });
    const f = path.join(require('os').tmpdir(), 'f15-' + T + '.voyage'); fs.writeFileSync(f, INV.paquet(INV.voyage(), images));
    await click(p, '[data-vy="importer"]'); await until(() => p.$('#vyFichier'), 'choix du fichier'); await (await p.$('#vyFichier')).uploadFile(f);
    await vu(p, /Îles Inventées[\s\S]*5\s*photos/, 'aperçu avant l\'envoi'); ok(!(await db.collection('voyages').where('proprio', '==', uid).get()).size, 'écrit avant « Importer »');
    await click(p, '[data-vy="imp-go"]'); await vu(p, /Complet/, 'bilan « Complet »', 60000); fs.unlinkSync(f);
    /* dans la base : un voyage de recette, complet, cinq photos fermées, images sans rien de caché */
    const fiches = (await db.collection('voyages').where('proprio', '==', uid).get()).docs; ok(fiches.length === 1 && /^rec-[0-9a-f]{20}$/.test(fiches[0].id) && fiches[0].data().etat === 'complet', 'voyage mal créé : ' + fiches.map(d => d.id + ' ' + d.data().etat));
    const v = fiches[0].id, photos = (await db.collection('voyages/' + v + '/photos').get()).docs.map(d => d.data()), grandes = (await db.collection('voyages/' + v + '/grandes').get()).docs.map(d => d.data());
    ok(photos.length === 5 && grandes.length === 5 && photos.every(x => x.ouverte === false && x.cachee === false), 'photos : ' + photos.length + ', grandes : ' + grandes.length);
    for (const x of photos.concat(grandes)) { const o = Buffer.from(x.img.split(',')[1], 'base64').toString('latin1'); ok(!/POSITION-SECRETE|Exif|APRES$/.test(o), 'image envoyée avec des données cachées'); }
    ok(!JSON.stringify(fiches[0].data()).includes('iles-inventees') && !('vols' in fiches[0].data()), 'la fiche lue par les désignés porte la clé du fichier ou les vols');
    /* le skipper lit : voyage, journée, carte */
    await click(p, '#vyB [data-vy="ouvrir"]'); await click(p, '#vyB [data-vy="ong"][data-id="gerer"], #vyB .vyrub [data-id="gerer"]'); await until(() => p.$('#vyB [data-vy="effacer"]'), '« Effacer ce voyage » absent pour le propriétaire'); await recule(p);
    await click(p, '#vyB .vyjrs'); await vu(p, /Cinq jours autour/, 'voyage ouvert');
    await click(p, '#vyB [data-vy="jour"]'); await vu(p, /Port Factice[\s\S]*Anse du Leurre/, 'journée');
    await recule(p); await vu(p, /Cinq jours autour/, 'retour au voyage'); await recule(p); await click(p, '#vyB .vyrub [data-vy="carte"]'); await until(() => p.$('#vyB svg.vymap .vypt'), 'carte du voyage');
    /* une personne désignée, sur un autre téléphone, une photo ouverte : elle lit le voyage, cette photo seulement, aucune commande */
    await db.doc('acces/' + v + '_' + sha(mel('ami'))).set({ v, a: mel('ami'), p: uid }); await db.doc('voyages/' + v + '/photos/p001').update({ ouverte: true });
    const q = await phone(k, { rec: true, site }); await q.reload({ waitUntil: 'load' });
    await click(q, '#goVoy'); await until(() => q.$('[data-vy="google"]'), 'connexion proposée à l\'invité', 30000); ok(!/Inventées/.test(await texte(q, '#vyB')), 'voyage montré avant la connexion');
    await q.evaluate(x => { window.V3_GOOGLE_ESSAI = x; }, cred('ami')); await click(q, '[data-vy="google"]'); await vu(q, /Îles Inventées/, 'voyage dans la liste de la personne désignée', 30000);
    ok(!(await q.$('[data-vy="importer"]')), 'import proposé à une personne désignée');
    await click(q, '#vyB .vyc[data-vy="ouvrir"]'); await click(q, '#vyB .vyjrs'); await vu(q, /Cinq jours autour/, 'voyage ouvert par la personne désignée');
    const vues = await q.evaluate(() => [...new Set([...document.querySelectorAll('#vyB [data-vy="photo"]')].map(e => e.dataset.id))].join());
    await recule(q); await click(q, '#vyB .vyrub [data-id="gerer"]'); await vu(q, /Sur ce téléphone/, 'page de la copie');
    ok(vues === 'p001' && !(await q.$('[data-vy="effacer"]')) && !/À vérifier/.test(await texte(q, '#vyB')), 'la personne désignée voit trop : ' + vues);
    /* un compte non désigné : rien, la même phrase que pour un compte sans voyage */
    await q.evaluate(() => document.querySelector('#vyP [data-vy="fermer"]').click());
    const r = await phone(k, { rec: true, site }); await r.reload({ waitUntil: 'load' });
    await click(r, '#goVoy'); await until(() => r.$('[data-vy="google"]'), 'connexion proposée', 30000); await r.evaluate(x => { window.V3_GOOGLE_ESSAI = x; }, cred('autre')); await click(r, '[data-vy="google"]');
    await vu(r, /Aucun voyage passé pour ce compte/, 'compte non désigné', 30000); ok(!/Inventées/.test(await texte(r, '#vyB')), 'voyage montré à un compte non désigné');
    /* rien du voyage rangé par l'appli dans les téléphones */
    for (const x of [p, q, r]) ok(!/Invent|Factice|Leurre|@example\.com/.test(await x.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))), 'voyage ou adresse rangés dans le téléphone');
    return [p, q, r];
  }],
  ['F17', 'Recette, 3.0, plusieurs téléphones : le skipper désigne et envoie le lien ; il ouvre le voyage sans invitation 2027, et rien à une autre personne ; une photo retirée disparaît chez l’autre sans recharger ; accès retiré, l’écran se ferme et la copie s’efface (#401, #402, #403)', async k => {
    process.env.FIREBASE_AUTH_EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:' + EMU.auth;
    const site = siteRecette(), T = Date.now(), v = 'rec-f17' + T.toString(36), mel = n => n + '-' + T + '@example.com', cred = n => JSON.stringify({ sub: 'g-' + n + '-' + T, email: mel(n), email_verified: true });
    const texte = (x, s) => x.evaluate(s => (document.querySelector(s) || {}).innerText || '', s), vu = (x, re, quoi, ms) => until(async () => re.test(await texte(x, '#vyB')), quoi, ms).catch(async e => { throw new Error(e.message + ' ; écran : ' + (await texte(x, '#vyP')).slice(0, 300)); });
    const compte = (x, n) => x.evaluate(c => { window.V3_GOOGLE_ESSAI = c; }, cred(n)), photo = i => db.doc('voyages/' + v + '/photos/' + i).get().then(d => d.data()), acces = () => db.collection('acces').where('v', '==', v).get().then(s => s.docs.map(d => d.data().a));
    /* le skipper se connecte ; le voyage inventé est posé dans la base à son nom */
    await db.doc('trips/rec_' + k + '/crew/fran').set({ name: 'François', sk: true }); /* une recette tout à fait vide passerait pour un lien coupé (#282) */
    const p = await phone(k, { rec: true, site }); await p.reload({ waitUntil: 'load' });
    await click(p, '#goVoy'); await until(() => p.$('[data-vy="google"]'), 'connexion proposée', 30000); await compte(p, 'sk'); await click(p, '[data-vy="google"]'); await vu(p, /Aucun voyage passé/, 'connecté', 30000);
    const uid = (await admin.auth().getUserByEmail(mel('sk'))).uid, img = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#14a8bd'; g.fillRect(0, 0, 400, 300); return c.toDataURL('image/jpeg', .7); });
    await db.doc('voyages/' + v).set({ proprio: uid, etat: 'complet', format: 1, titre: 'Îles Inventées', debut: '2021-05-10', fin: '2021-05-11', vedettes: ['p1', 'p2'], mn: 12, mnSur: true });
    await db.doc('voyages/' + v + '/jours/2021-05-10').set({ note: 'Jour inventé' });
    for (const i of ['p1', 'p2', 'p3']) { await db.doc('voyages/' + v + '/photos/' + i).set({ jour: '2021-05-10', ordre: +i[1], img, src: 'abcdef0' + i[1], po: img.length, l: 400, h: 300, ouverte: i !== 'p3', cachee: false }); await db.doc('voyages/' + v + '/grandes/' + i).set({ img }); }
    await click(p, '#vyP [data-vy="fermer"]'); await click(p, '#goVoy'); await vu(p, /Îles Inventées/, 'voyage dans la liste'); await click(p, '#vyB .vyc[data-vy="ouvrir"]'); await click(p, '[data-vy="partage"]');
    await vu(p, /2 photos visibles[\s\S]*1 fermée/, 'écran « Partager »'); await until(() => p.$('#vyMel'), 'accès lus'); await p.type('#vyMel', mel('ami').toUpperCase()); await click(p, '[data-vy="pa-add"]'); await vu(p, /enfants compris/, 'rappel'); ok(!(await acces()).length, 'accès donné avant l’accord');
    await click(p, '[data-vy="pa-prev"]'); await until(async () => (await acces()).join() === mel('ami'), 'accès dans la base'); await p.evaluate(() => { Object.defineProperty(navigator, 'share', { configurable: true, value: async o => { window.PARTI = o.text; } }); });
    await click(p, '[data-vy="lien-env"]'); const lien = await until(() => p.evaluate(() => window.PARTI), 'message'), hash = lien.slice(lien.indexOf('#voy')); ok(!/Inventées|2021|@/.test(lien), 'message trop bavard : ' + lien);
    /* deux téléphones sans invitation (visiteur : l'appli n'ouvre pas la base) : la personne désignée, puis une autre à qui le lien est transféré */
    const invite = async n => { const x = await phone('sansinvitation', { rec: true, site }); await x.evaluate(() => { localStorage.clear(); }); await x.goto('about:blank'); await x.goto(site + '/index.html#v=vitrineinconnue' + T, { waitUntil: 'load' });
      await x.evaluate(h => { location.hash = h; }, hash); await until(() => x.$('[data-vy="lien-g"]'), 'connexion demandée par le lien', 30000); ok(!/Inventées/.test(await texte(x, '#vyP')), 'titre avant la connexion'); await compte(x, n); await click(x, '[data-vy="lien-g"]'); return x; };
    const q = await invite('ami'); await vu(q, /Îles Inventées/, 'le lien ouvre le voyage', 30000); const r = await invite('autre'); await vu(r, /ne peut pas s'ouvrir avec ce compte/, 'refus', 30000); ok(!/Inventées/.test(await texte(r, '#vyP')), 'titre montré à un compte non désigné');
    ok(!(await db.collection('trips/rec_' + k + '/crew').get()).docs.some(d => /ami-|autre-/.test(JSON.stringify(d.data()))), 'une personne inscrite à la croisière par le lien');
    /* garder, puis retirer une photo : elle quitte le téléphone du skipper sans recharger, et la copie */
    await click(q, '[data-vy="garder"]'); await click(q, '[data-vy="g-oui"]'); await until(async () => /sauf les photos et notes ajoutées/.test(await texte(q, '#vyG')), 'copie complète');
    const ranges = x => x.evaluate(() => new Promise(o => { const d = indexedDB.open('voyages-gardes-rec'); d.onsuccess = () => { const g = d.result.transaction('images').objectStore('images').getAllKeys(); g.onsuccess = () => { d.result.close(); o(g.result); }; g.onerror = () => o(null); }; d.onerror = () => o(null); })); ok((await ranges(q)).length === 2, 'images gardées');
    await recule(q); /* « Sur ce téléphone » est une page du sommaire : retour aux photos */
    await recule(p); await until(() => p.$('#vyB [data-vy="photo"][data-id="p1"]'), 'photo chez le skipper'); await click(q, '#vyB [data-vy="photo"][data-id="p1"]'); await click(q, '#vyZ [data-vy="ret"]'); await click(q, '#vyZ [data-vy="ret-oui"]');
    await until(async () => (await photo('p1')).cachee === true, 'retirée dans la base'); const c1 = await photo('p1'); ok(c1.cacheePar && c1.cacheeAt, 'demande pas signée'); await until(() => p.evaluate(() => !document.querySelector('#vyB [data-vy="photo"][data-id="p1"]') && /1 demande de retrait/.test(document.getElementById('vyB').innerText)), 'disparue chez le skipper, sans recharger');
    await until(async () => (await ranges(q)).length === 1, 'photo retirée sortie de la copie');
    await click(q, '[data-vy="annuler"]'); await until(async () => (await photo('p1')).cachee === false, 'annulée'); ok(!('cacheePar' in await photo('p1')), 'nom resté'); await until(() => p.$('#vyB [data-vy="photo"][data-id="p1"]'), 'revenue chez le skipper');
    /* de nouveau, puis le skipper efface */
    await click(q, '#vyB [data-vy="photo"][data-id="p1"]'); await click(q, '#vyZ [data-vy="ret"]'); await click(q, '#vyZ [data-vy="ret-oui"]'); await click(p, '[data-vy="retraits"]'); await vu(p, new RegExp('Demandé par ' + mel('ami').replace(/\./g, '\\.')), 'qui a demandé'); await click(p, '[data-vy="dec-eff"]'); await click(p, '[data-vy="dec-oui"]');
    await until(async () => !(await photo('p1')) && (await db.doc('voyages/' + v + '/retraits/p1').get()).exists, 'effacée et marquée'); await click(q, '[data-vy="annuler"]'); await until(async () => /demande au skipper/.test(await texte(q, '#vyA')), 'trop tard pour annuler');
    /* accès retiré pendant la lecture */
    await p.evaluate(() => history.back()); await click(p, '[data-vy="partage"]'); await click(p, '#vyB [data-vy="pa-ote"]'); await until(async () => !(await acces()).length, 'accès retiré'); await vu(q, /ne peut pas s'ouvrir/, 'écran fermé chez la personne', 30000); ok(!/Inventées/.test(await texte(q, '#vyP')), 'titre resté à l’écran');
    await until(async () => (await ranges(q)).length === 0, 'copie effacée');
    for (const x of [p, q, r]) { const reste = await x.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + location.href); ok(!/Invent|@example\.com/.test(reste) && !reste.includes(v), 'voyage, identifiant ou adresse rangés dans le téléphone'); ok(!x.logs.some(l => /@example\.com|voyages\/|acces\//.test(l)), 'journal : ' + x.logs.find(l => /@example\.com|voyages\/|acces\//.test(l))); }
    return [p, q, r];
  }],
  ['F21', 'Recette ouverte sur une autre clé que la vraie appli : l’import d’un voyage neuf passe, la fiche du skipper écrite par la vraie appli n’est pas écrasée (#469)', async k => {
    const INV = require('./voyage-invente.js'), path = require('path'), sha = t => require('crypto').createHash('sha256').update(t).digest('hex');
    const site = siteRecette(), base = 'rec_' + k, T = Date.now(), vraie = 'vraie' + T.toString(36) + 'croisiere', cred = JSON.stringify({ sub: 'g-f21-' + T, email: 'f21-' + T + '@example.com', email_verified: true });
    const texte = (x, s) => x.evaluate(s => (document.querySelector(s) || {}).innerText || '', s), vu = (x, re, quoi, ms) => until(async () => re.test(await texte(x, '#vyB')), quoi, ms);
    const p = await phone(k, { sk: true, rec: true, site });
    await p.evaluateOnNewDocument(c => { window.V3_GOOGLE_LIE = c; }, cred); await p.reload({ waitUntil: 'load' });
    await until(() => p.evaluate(() => document.documentElement.classList.contains('isSk')), 'mode skipper après rechargement');
    const uid = (await db.collection('trips/' + base + '/skdev').get()).docs[0].id;
    /* sa situation : propriétaire de la recette sans rattachement, rien dans le vrai voyage de cette clé ; chef d'une autre
       croisière déclarée (la vraie appli), que sa fiche nomme parce que la vraie appli l'a écrite */
    await db.doc('trips/' + base + '/meta/owner').set({ uid }); await db.doc('trips/' + base + '/skdev/' + uid).delete();
    await db.doc('declares/' + sha(vraie)).set({ p: uid, at: T }); await db.doc('trips/' + vraie + '/meta/owner').set({ uid }); await db.doc('trips/' + vraie + '/skdev/' + uid).set({ code: 'codeskipper123' });
    await db.doc('skippers/' + uid).set({ k: vraie });
    await click(p, '#goVoy'); await until(() => p.$('[data-vy="importer"]'), 'une seule connexion (#554) : « Importer un voyage » sans second compte Google', 30000); ok(!(await p.$('[data-vy="google"]')), 'Google redemandé');
    const brut = await p.evaluate(async () => { const out = []; for (let n = 0; n < 5; n++) { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#14a8bd'; g.fillRect(0, 0, 400, 300); g.fillStyle = '#fff'; g.font = '900 60px sans-serif'; g.fillText('Essai ' + (n + 1), 30, 150);
      const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); out.push([...new Uint8Array(await b.arrayBuffer())]); } return out; });
    const images = {}; brut.forEach((o, n) => { images['p00' + (n + 1)] = Buffer.from(o); });
    const f = path.join(require('os').tmpdir(), 'f21-' + T + '.voyage'); fs.writeFileSync(f, INV.paquet(INV.voyage(), images));
    await click(p, '[data-vy="importer"]'); await until(() => p.$('#vyFichier'), 'choix du fichier'); await (await p.$('#vyFichier')).uploadFile(f);
    await vu(p, /5\s*photos/, 'aperçu avant l\'envoi'); await new Promise(r => setTimeout(r, 1500)); /* le temps qu'une réécriture de la fiche, s'il y en avait une, arrive */
    await click(p, '[data-vy="imp-go"]'); await vu(p, /Complet|en pause/, 'fin de l\'import', 60000); fs.unlinkSync(f);
    ok(/Complet/.test(await texte(p, '#vyB')), 'import refusé : ' + (await texte(p, '#vyB')).slice(0, 160));
    ok((await db.doc('skippers/' + uid).get()).data().k === vraie, 'la fiche du skipper a été écrasée par la clé de la recette');
    ok((await db.collection('voyages').where('proprio', '==', uid).get()).size === 1, 'voyage non créé');
    /* « Vérifier mon compte » dit vrai dans cette situation : des « non » en haut, mais la création est possible ; fiche écrasée : non, avec le geste */
    const verifie = async () => { await click(p, '#vyP [data-vy="fermer"]').catch(() => {}); await click(p, '[data-skmenu]').catch(() => {}); await until(() => p.$('[data-cpt]'), '« Vérifier mon compte »'); await click(p, '[data-cpt]');
      return until(() => p.evaluate(() => { const l = [...document.querySelectorAll('.cptc li')].map(e => e.textContent); return l.length >= 3 && l; }), 'les lignes sur la création'); };
    const rep = L => L.map(l => (/ : (oui|non|\?)/.exec(l) || [])[1]).join(' ');
    let C = await verifie(); ok(rep(C) === 'oui oui oui oui oui' && !/recette/.test(C[3]), 'création possible mal dite : ' + C.join(' | '));
    ok(/code skipper : non/.test(await p.evaluate(() => document.querySelectorAll('.cptl li')[3].textContent)) && /La base doit accepter la création/.test(await p.evaluate(() => document.getElementById('crewP').textContent)), 'les lignes du haut ou la conclusion');
    await db.doc('skippers/' + uid).set({ k: base }); C = await verifie(); ok(rep(C) === 'oui oui oui oui non non non' && /une recette/.test(C[3]) && /vraie appli/.test(C[4]), 'fiche écrasée par la recette mal dite : ' + C.join(' | '));
    await db.doc('skippers/' + uid).delete(); C = await verifie(); ok(rep(C) === 'oui oui non' && /vraie appli/.test(C[2]), 'fiche absente mal dite : ' + C.join(' | '));
    const ecran = await p.evaluate(() => document.getElementById('crewP').textContent), lignes = C.join(' '); ok(!ecran.includes(vraie) && !ecran.includes(uid) && !lignes.includes('@'), 'clé, compte ou adresse à l\'écran');
    return [p];
  }],
  ['F26', 'Recette sur sa propre clé, fiche du skipper restée sur la recette : « Importer » y remet la croisière de la vraie appli du téléphone et l’import passe ; pas chef de cette croisière, la fiche ne bouge pas (#469)', async k => {
    const INV = require('./voyage-invente.js'), path = require('path'), sha = t => require('crypto').createHash('sha256').update(t).digest('hex');
    const site = siteRecette(), base = 'rec_' + k, T = Date.now(), vraie = 'vraie' + T.toString(36) + 'croisiere', cred = JSON.stringify({ sub: 'g-f26-' + T, email: 'f26-' + T + '@example.com', email_verified: true });
    const texte = (x, s) => x.evaluate(s => (document.querySelector(s) || {}).innerText || '', s), vu = (x, re, quoi, ms) => until(async () => re.test(await texte(x, '#vyB')), quoi, ms);
    const p = await phone(k, { sk: true, rec: true, site });
    await p.evaluateOnNewDocument(c => { window.V3_GOOGLE_LIE = c; }, cred); await p.reload({ waitUntil: 'load' });
    await until(() => p.evaluate(() => document.documentElement.classList.contains('isSk')), 'mode skipper après rechargement');
    const uid = (await db.collection('trips/' + base + '/skdev').get()).docs[0].id;
    /* la situation lue sur la capture du 27/12 : propriétaire de la recette sans rattachement, rien dans le vrai voyage de cette
       clé, fiche qui nomme la recette ; chef de la croisière de la vraie appli, dont la clé est dans la mémoire du téléphone
       (même adresse que la recette, nom sans « rec: ») */
    await db.doc('trips/' + base + '/meta/owner').set({ uid }); await db.doc('trips/' + base + '/skdev/' + uid).delete();
    await db.doc('declares/' + sha(vraie)).set({ p: uid, at: T }); await db.doc('trips/' + vraie + '/meta/owner').set({ uid }); await db.doc('trips/' + vraie + '/skdev/' + uid).set({ code: 'codeskipper123' });
    await db.doc('skippers/' + uid).set({ k: base });
    await p.evaluate(v => { localStorage['ion27:k'] = v; }, vraie);
    ok(await p.evaluate(v => localStorage.getItem('ion27:k') !== v, vraie), 'la clé de la recette et celle de la vraie appli sont confondues dans l\'essai');
    await click(p, '#goVoy'); await until(() => p.$('[data-vy="importer"]'), 'une seule connexion (#554) : « Importer un voyage » sans second compte Google', 30000); ok(!(await p.$('[data-vy="google"]')), 'Google redemandé');
    const brut = await p.evaluate(async () => { const out = []; for (let n = 0; n < 2; n++) { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#14a8bd'; g.fillRect(0, 0, 400, 300); g.fillStyle = '#fff'; g.font = '900 60px sans-serif'; g.fillText('Essai ' + (n + 1), 30, 150);
      const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); out.push([...new Uint8Array(await b.arrayBuffer())]); } return out; });
    const images = {}; for (let n = 0; n < 5; n++) images['p00' + (n + 1)] = Buffer.from(brut[n % 2]);
    const f = path.join(require('os').tmpdir(), 'f26-' + T + '.voyage'); fs.writeFileSync(f, INV.paquet(INV.voyage(), images));
    await click(p, '[data-vy="importer"]'); await until(() => p.$('#vyFichier'), 'choix du fichier'); await (await p.$('#vyFichier')).uploadFile(f);
    await vu(p, /5\s*photos/, 'aperçu avant l\'envoi'); await click(p, '[data-vy="imp-go"]'); /* tout de suite : l'import attend la fiche */
    await vu(p, /Complet|en pause/, 'fin de l\'import', 60000);
    ok(/Complet/.test(await texte(p, '#vyB')), 'import refusé : ' + (await texte(p, '#vyB')).slice(0, 160));
    ok((await db.doc('skippers/' + uid).get()).data().k === vraie, 'la fiche ne nomme pas la croisière de la vraie appli');
    ok((await db.collection('voyages').where('proprio', '==', uid).get()).size === 1, 'voyage non créé');
    /* pas chef de la croisière de la vraie appli (pas rattaché) : la recette ne touche pas à la fiche */
    await db.doc('trips/' + vraie + '/skdev/' + uid).delete(); await db.doc('skippers/' + uid).set({ k: base });
    /* le même fichier renvoyé (un remplacement ne demande que d'être le propriétaire du voyage) : l'envoi retente la fiche */
    await click(p, '[data-vy="retour"]').catch(() => {}); await until(() => p.$('[data-vy="importer"]'), 'retour à la liste'); await click(p, '[data-vy="importer"]'); await until(() => p.$('#vyFichier'), 'choix du fichier'); await (await p.$('#vyFichier')).uploadFile(f);
    await vu(p, /5\s*photos/, 'aperçu avant le second envoi'); await click(p, '[data-vy="imp-go"]'); await until(async () => { const t = await texte(p, '#vyB'); if (/[Rr]emplacer|déjà entré/.test(t) && await p.$('[data-vy="imp-oui"]')) await click(p, '[data-vy="imp-oui"]').catch(() => {}); return /Complet|en pause/.test(t); }, 'fin du second envoi', 60000); fs.unlinkSync(f);
    ok((await db.doc('skippers/' + uid).get()).data().k === base, 'fiche réécrite sans être chef');
    return [p];
  }],
  ['F23', 'Vraie appli, skipper propriétaire, lien visiteur actif : à l’ouverture, la fiche du skipper est réécrite avec cette croisière (#469)', async k => {
    const p = await phone(k, { sk: true });
    await until(async () => (await db.collection('trips/' + k + '/skdev').get()).size > 0, 'appareil skipper rattaché');
    const uid = (await db.collection('trips/' + k + '/skdev').get()).docs[0].id;
    await db.doc('trips/' + k + '/meta/owner').set({ uid }); await db.doc('trips/' + k + '/conf/pub').set({ vk: 'vitrinef23' + Date.now().toString(36), off: false, at: Date.now() });
    await db.doc('skippers/' + uid).set({ k: 'rec_autrecle' });
    await p.reload({ waitUntil: 'load' });
    await until(async () => ((await db.doc('skippers/' + uid).get()).data() || {}).k === k, 'fiche du skipper réécrite à l\'ouverture', 40000);
    return [p];
  }],
  ['F20', 'Vraie appli, 3.0 : la page de l’équipage. Sans Google ou sans accès, aucun voyage passé ; une personne désignée voit le sien, jamais un voyage de la recette ; rien pour un visiteur ; la croisière n’a pas bougé (#461)', async k => {
    process.env.FIREBASE_AUTH_EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:' + EMU.auth;
    const T = Date.now(), v = 'f20' + T.toString(36), sha = t => require('crypto').createHash('sha256').update(t).digest('hex'), mel = n => n + '-' + T + '@example.com', cred = n => JSON.stringify({ sub: 'v-' + n + '-' + T, email: mel(n), email_verified: true });
    const texte = (x, s) => x.evaluate(s => (document.querySelector(s) || {}).innerText || '', s), vu = (x, re, quoi) => until(async () => re.test(await texte(x, '#vyB')), quoi, 40000).catch(async e => { throw new Error(e.message + ' ; écran : ' + (await texte(x, '#vyP')).slice(0, 300)); });
    const croisiere = async () => { const o = {}; for (const c of await db.doc('trips/' + k).listCollections()) if (!/^(usage|skdev|meta)$/.test(c.id)) for (const d of (await c.get()).docs) o[c.id + '/' + d.id] = d.data(); return JSON.stringify(o); };
    const connecte = async (x, n) => { await click(x, '#goVoy'); await until(() => x.$('[data-vy="google"]'), 'connexion proposée', 40000); ok(!/Inventé/.test(await texte(x, '#vyB')), 'voyage montré avant la connexion'); await x.evaluate(c => { window.V3_GOOGLE_ESSAI = c; }, cred(n)); await click(x, '[data-vy="google"]'); };
    /* le skipper, propriétaire Google de la croisière */
    const p = await phone(k, { sk: true }); ok(!(await p.evaluate(() => window.RECETTE || window.VYT || window.HIT || typeof vyMemoire !== 'undefined')), 'outil d’essai dans la vraie page');
    await p.evaluateOnNewDocument(c => { window.V3_GOOGLE_LIE = c; }, cred('sk')); await p.reload({ waitUntil: 'load' });
    const uid = (await until(() => admin.auth().getUserByEmail(mel('sk')), 'compte relié', 30000)).uid; await db.doc('trips/' + k + '/skdev/' + uid).set({ code: 'codeskipper123' }); await db.doc('trips/' + k + '/meta/owner').set({ uid }); await db.doc('skippers/' + uid).set({ k });
    await p.reload({ waitUntil: 'load' }); await until(() => p.evaluate(() => document.documentElement.classList.contains('isSk')), 'mode skipper');
    /* deux voyages à lui, tous deux ouverts à la même personne : un vrai, et un importé depuis la recette */
    for (const [id, titre] of [[v, 'Vrai Inventé'], ['rec-' + v, 'Recette Inventée']]) { await db.doc('voyages/' + id).set({ proprio: uid, etat: 'complet', format: 1, titre, debut: '2021-05-10', fin: '2021-05-11', vedettes: [], mn: 12, mnSur: true }); await db.doc('voyages/' + id + '/jours/2021-05-10').set({ note: 'Jour inventé' }); await db.doc('acces/' + id + '_' + sha(mel('ami'))).set({ v: id, a: mel('ami'), p: uid }); }
    const avant = await croisiere();
    await click(p, '#goVoy'); await vu(p, /Vrai Inventé/, 'voyage du skipper, sans second compte Google (#554)', 40000); ok(!/Recette Inventée/.test(await texte(p, '#vyB')) && await p.$('[data-vy="importer"]'), 'liste du skipper : ' + await texte(p, '#vyB'));
    await click(p, '#vyP [data-vy="fermer"]'); await click(p, '[data-skmenu]'); await click(p, '[data-cpt]'); const L = await until(() => p.evaluate(() => { const l = [...document.querySelectorAll('.cptl li')].map(e => e.textContent); return l.length && l; }), 'réponses', 30000);
    ok(L.length === 4 && L.every(l => /: oui/.test(l)) && !/ecette|inventé \(essai\)|Passer en historique/.test(await texte(p, '#crewP')), 'menu du skipper : ' + L.join(' | '));
    /* un équipier sans Google, puis un compte sans accès, puis la personne désignée */
    const q = await phone(k); await click(q, '#goVoy'); await vu(q, /Invité à relire/, 'équipier sans Google'); ok(/Connexion Google obligatoire/.test(await texte(q, '#vyB')), 'encadré Google absent'); ok(!/Inventé|Importer/.test(await texte(q, '#vyB')), 'équipier : ' + await texte(q, '#vyB')); await click(q, '#vyP [data-vy="fermer"]');
    await connecte(q, 'autre'); await vu(q, /Aucun voyage passé pour ce compte/, 'compte sans accès'); ok(!/Inventé/.test(await texte(q, '#vyB')), 'voyage montré sans accès');
    const r = await phone(k); await connecte(r, 'ami'); await vu(r, /Vrai Inventé/, 'voyage de la personne désignée'); ok(!/Recette Inventée/.test(await texte(r, '#vyB')) && !(await r.$('[data-vy="importer"]')), 'personne désignée : ' + await texte(r, '#vyB'));
    await click(r, '#vyB .vyc[data-vy="ouvrir"]'); await vu(r, /12 milles à la voile/, 'voyage ouvert');
    /* un visiteur : ni bouton, ni compte */
    const z = await phone('sansinvitation'); await z.evaluate(() => localStorage.clear()); await z.goto('about:blank'); await z.goto(BASE + '/index.html#v=vitrineinconnue' + T, { waitUntil: 'load' }); await sleep(2500); ok(!(await z.$('#goVoy')) && !(await z.$('[data-skmenu]')), 'visiteur : bouton présent');
    ok(await croisiere() === avant, 'la croisière a changé');
    for (const x of [p, q, r]) ok(!/Invent|@example\.com/.test(await x.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))), 'voyage ou adresse rangés dans le téléphone');
    return [p, q, r, z];
  }],
  ['F18', 'Recette, 3.0 : le skipper copie l’Ionienne dans la base et change un texte ; un équipier le voit à l’ouverture ; changé ailleurs, rien n’est écrasé (#440)', async k => {
    const site = siteRecette(), R = 'trips/rec_' + k + '/', contenu = async () => (await db.doc(R + 'voyage/contenu').get()).data(), titre = x => x.evaluate(() => document.querySelector('#splash .spc h1').textContent.replace(/\s+/g, ' ').trim()), cv = (x, s) => click(x, '#crB [data-cv' + s);
    const allume = async (x, me) => { await x.evaluate((k, me) => { localStorage.setItem('ion27:me:' + k, me); }, k, me); await x.reload({ waitUntil: 'load' }); };
    await db.doc(R + 'crew/fran').set({ name: 'François', sk: true }); await db.doc(R + 'crew/paul').set({ name: 'Paul' });
    const p = await phone(k, { sk: true, rec: true, site }); await allume(p, 'fran'); const t0 = await titre(p);
    const ecran = async () => { await click(p, '[data-skmenu]'); await cv(p, '="va"][data-d="acc"]'); };
    await ecran(); await cv(p, '="copie"]'); const d = await until(contenu, 'contenu dans la base', 25000); ok(d.voy === 'ionienne' && d.c.stops.length > 5, 'copie incomplète'); ok(await titre(p) === t0, 'écran changé par la copie : ' + t0 + ' → ' + await titre(p));
    const change = async v => { await cv(p, '="va"][data-d="p:accueil"]'); await cv(p, '="va"][data-d="c:accueil.titre"]'); await until(() => p.$('#cvF textarea'), 'formulaire'); await p.evaluate(v => { const e = document.querySelector('#cvF textarea'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v); };
    /* trouvé et touché d'un seul geste, dans la page : la base qui arrive redessine le formulaire, et un envoi sur l'ancien se perd */
    const envoie = () => p.evaluate(() => document.querySelector('#cvF').requestSubmit());
    await change('Titre émulateur'); await envoie(); await until(async () => (await contenu()).c.accueil.titre === 'Titre émulateur', 'texte changé dans la base', 25000);
    const q = await phone(k, { rec: true, site }); await allume(q, 'paul'); await until(async () => await titre(q) === 'Titre émulateur', 'vu par l’équipier', 30000); ok(!(await q.evaluate(() => document.documentElement.classList.contains('isSk'))), 'équipier en skipper');
    /* le même texte changé ailleurs pendant la saisie */
    await until(() => p.$('#crB [data-d="c:accueil.titre"]'), 'retour à la page'); await click(p, '#crB [data-d="c:accueil.titre"]'); await until(() => p.$('#cvF textarea'), 'formulaire'); await p.evaluate(() => { const e = document.querySelector('#cvF textarea'); e.value = 'Le mien'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    const a = await contenu(); a.c.accueil.titre = 'Le leur'; a.rev = 'ailleurs01'; await db.doc(R + 'voyage/contenu').set(a); await envoie(); await until(async () => /Changé entre-temps/.test(await txt(p, '#cvF')), 'conflit dit', 25000); ok((await contenu()).c.accueil.titre === 'Le leur', 'écrasé');
    await cv(p, '="mienne"]'); await until(async () => (await contenu()).c.accueil.titre === 'Le mien', 'ma version mise', 25000);
    /* base muette : la dernière version reçue, complète */
    await until(async () => { await sleep(500); return q.evaluate(() => Object.keys(localStorage).some(x => /ion27:cv:/.test(x) && (localStorage.getItem(x.replace(/^rec:/, '')) || '').includes('Le mien'))); }, 'copie du téléphone à jour', 30000);
    q.coupe = true; await q.reload({ waitUntil: 'load' }); await until(async () => await titre(q) === 'Le mien', 'copie du téléphone sans la base'); await click(q, '#goB'); await until(() => q.$('#cards .card'), 'programme sans la base');
    return [p, q];
  }],
  ['F19', 'Recette, 3.0 : le skipper passe la croisière en historique ; l’équipier est fermé, son ajout parti trop tard lui est rendu, même appli rouverte ; la personne désignée la relit avec Google ; annulé, tout revient et la vraie croisière n’a pas bougé (#407)', async k => {
    process.env.FIREBASE_AUTH_EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:' + EMU.auth;
    /* l'appli se recharge d'elle-même quand la marque change : les deux rechargements peuvent se croiser */
    const rouvre = async x => { await x.reload({ waitUntil: 'load' }).catch(async () => { await sleep(1500); await x.reload({ waitUntil: 'load' }); }); };
    const site = siteRecette(), T = Date.now(), R = 'trips/rec_' + k, mel = n => n + '-' + T + '@example.com', cred = n => JSON.stringify({ sub: 'h-' + n + '-' + T, email: mel(n), email_verified: true });
    const texte = (x, s) => x.evaluate(s => (document.querySelector(s) || {}).innerText || '', s), vu = (x, s, re, quoi, ms = 40000) => until(async () => re.test(await texte(x, s)), quoi, ms).catch(async e => { throw new Error(e.message + ' ; écran : ' + (await texte(x, s)).slice(0, 500)); });
    const marque = async () => (await db.collection('histoire').get()).docs.filter(d => d.id === require('crypto').createHash('sha256').update('rec_' + k).digest('hex')).length, vraieM = async () => (await db.doc('histoire/' + require('crypto').createHash('sha256').update(k).digest('hex')).get()).exists;
    const tout = async b => { const o = {}; for (const c of await db.doc(b).listCollections()) for (const d of (await c.get()).docs) if (!/^(usage|conf|skdev)$/.test(c.id)) o[c.id + '/' + d.id] = d.data(); return o; }, garde = (a, b) => Object.keys(a).filter(x => JSON.stringify(a[x]) !== JSON.stringify(b[x]));
    await db.doc(R + '/crew/fran').set({ name: 'François', sk: true }); await db.doc(R + '/crew/paul').set({ name: 'Paul' });
    const p = await phone(k, { sk: true, rec: true, site }), img = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#14a8bd'; g.fillRect(0, 0, 400, 300); return c.toDataURL('image/jpeg', .7); });
    await db.doc(R + '/carnet/c9').set({ day: 'dim', text: 'Mot publié', img, by: 'paul', at: 5 });
    /* le skipper : propriétaire Google de la vraie croisière et de sa recette */
    await p.evaluateOnNewDocument(c => { window.V3_GOOGLE_LIE = c; }, cred('sk')); await p.evaluate(k => { localStorage.setItem('ion27:me:' + k, 'fran'); }, k); await rouvre(p);
    const uid = (await until(() => admin.auth().getUserByEmail(mel('sk')), 'compte relié', 30000)).uid; for (const b of ['trips/' + k, R]) { await db.doc(b + '/skdev/' + uid).set({ code: 'codeskipper123' }); await db.doc(b + '/meta/owner').set({ uid }); }
    await rouvre(p); await until(() => p.evaluate(() => document.documentElement.classList.contains('isSk')), 'mode skipper');
    const q = await phone(k, { rec: true, site }); await q.evaluate(k => localStorage.setItem('ion27:me:' + k, 'paul'), k); await rouvre(q); await vu(q, '#splash', /Paul/, 'équipier reconnu');
    const avant = await tout(R), vraie = await tout('trips/' + k);
    /* copie, une personne désignée */
    await click(p, '[data-skmenu]'); await until(() => p.$('#crB [data-histo]'), 'bouton du menu', 30000); await click(p, '[data-histo]'); await until(() => p.$('[data-vy="hi-copie"]'), 'écran', 30000); await click(p, '[data-vy="hi-copie"]'); await vu(p, '#vyB', /Prête : 1 photo/, 'copie prête', 60000); ok(!await marque(), 'marque posée par la copie');
    await click(p, '[data-vy="hi-qui"]'); await until(() => p.$('#vyMel'), 'accès'); await p.type('#vyMel', mel('ami')); await click(p, '[data-vy="pa-add"]'); await click(p, '[data-vy="pa-prev"]'); await until(async () => (await db.collection('acces').where('a', '==', mel('ami')).get()).size === 1, 'accès dans la base');
    const ami = await phone(k, { rec: true, site }), copie = async () => (await db.collection('voyages').where('proprio', '==', uid).get()).docs[0].data().etat; ok(await copie() === 'import', 'copie ouverte avant le passage');
    /* l'équipier écrit pendant que la base ne lui répond plus ; le passage se fait ; il ferme et rouvre l'appli */
    q.coupe = true; await q.setOfflineMode(true); await q.evaluate(() => { window.HIT.st().add('carnetp', { day: 'dim', text: 'Écrit au large', by: 'paul', at: 9 }); }); await sleep(1500);
    await p.evaluate(() => history.back()); await until(() => p.$('[data-vy="hi-demande"]'), 'étape 3'); await click(p, '[data-vy="hi-demande"]'); await click(p, '[data-vy="hi-oui"]'); await vu(p, '#vyB', /La croisière est en historique/, 'passage', 60000); ok(await marque() === 1 && !await vraieM(), 'marque');
    ok(!garde(avant, await tout(R)).length, 'croisière changée : ' + garde(avant, await tout(R)));
    await q.setOfflineMode(false); q.coupe = false; await rouvre(q); await vu(q, '#hiA', /rangée en historique[\s\S]*Écrit au large/, 'ajout rendu à l’équipier'); ok(!(await db.collection(R + '/carnetp').get()).docs.some(d => d.data().text === 'Écrit au large'), 'écrit après le passage');
    await sleep(4000); await rouvre(q); await vu(q, '#hiA', /Écrit au large/, 'toujours là'); ok(!/Mot publié|Titre/.test(await texte(q, 'body')), 'croisière encore lisible');
    ok(await q.evaluate(() => new Promise(o => { const d = indexedDB.open('firestore/recette/demo-ion27/main'); d.onsuccess = () => { const b = d.result; if (!b.objectStoreNames.contains('remoteDocumentsV14')) { b.close(); return o(true); } const r = b.transaction('remoteDocumentsV14').objectStore('remoteDocumentsV14').getAll(); r.onsuccess = () => { b.close(); o(!JSON.stringify(r.result).includes('Mot publié')); }; }; d.onerror = () => o(true); })), 'contenu resté dans la copie du téléphone');
    /* la personne désignée, équipière jusque-là : l'écran fermé la mène à la relecture, sans avoir allumé la 3.0 */
    await vu(ami, '#hiA', /rangée en historique/, 'fermé en direct, sans recharger'); await sleep(3000); await ami.evaluate(c => { window.V3_GOOGLE_ESSAI = c; }, cred('ami')); await click(ami, '[data-hi="voy"]'); await click(ami, '[data-vy="google"]'); await vu(ami, '#vyB', /à la voile/i, 'voyage chez la personne désignée'); await click(ami, '#vyB .vyc[data-vy="ouvrir"]'); await until(() => ami.$('#vyB [data-vy="photo"]'), 'photo relue', 30000);
    /* annuler : tout revient, la personne désignée ne lit plus la copie */
    await click(p, '[data-vy="hi-annuler"]'); await until(async () => !(await marque()), 'marque ôtée', 40000); await rouvre(q); await vu(q, '#hiA', /est rouverte[\s\S]*Écrit au large/, 'rouverte'); await click(q, '[data-hi="ok"]'); await vu(q, '#splash', /Paul/, 'équipier de retour');
    ok(!garde(avant, await tout(R)).length, 'pas revenu : ' + garde(avant, await tout(R))); ok(JSON.stringify(vraie) === JSON.stringify(await tout('trips/' + k)) && !await vraieM(), 'la vraie croisière a bougé');
    ok(await copie() === 'import', 'copie restée ouverte'); await rouvre(ami); await until(() => ami.evaluate(() => !document.querySelector('#hiA') && !document.documentElement.classList.contains('hiF')), 'croisière rouverte chez la personne', 30000);
    /* l'appli en production, sans la 3.0, devant la marque : elle reste debout (la base refuse, l'écran garde ce qu'il a) */
    const v = await phone(k, { me: 'paul' }); await db.doc('histoire/' + require('crypto').createHash('sha256').update(k).digest('hex')).set({ p: uid, at: new Date() }); await rouvre(v); await sleep(3000); await enter(v); ok(await v.$('#cards .card'), 'appli en production vide');
    return [p, q, ami, v];
  }],
  ['F22', 'Vraie appli, la 3.0 plante au démarrage : le skipper modifie une journée, enregistrée en base ; la vitrine déjà publiée n’est ni refaite ni coupée (#466)', async k => {
    const skm = async x => { await enter(x); await click(x, '#crewB'); await click(x, '#crT [data-cg="groupe"]'); await click(x, '#crT [data-ct="crew"]'); await click(x, '#crB [data-a="skMenu"]'); };
    const p = await phone(k, { sk: true, me: 'fran' }); await skm(p); await click(p, '#crB [data-a2="vis"]');
    const vk = await until(async () => { const c = await read(k, 'conf/pub'); return c && c.vk; }, 'clé de la vitrine'), pub = async () => (await db.doc('pub/' + vk).get()).data(), avant = await until(pub, 'vitrine publiée', 25000);
    await p.ctx.close(); ouverts.splice(ouverts.indexOf(p), 1);
    const q = await phone(k, { sk: true, me: 'fran', panne: true }); ok(q.errs.some(e => /panne d'essai/.test(e)), 'la panne n’a pas eu lieu'); q.errs = q.errs.filter(e => !/panne d'essai/.test(e)); ok(!(await q.$('#goVoy')), '« Mes voyages » proposé');
    await day(q, 'lun'); await click(q, '#cards [data-eday="lun"]'); await until(() => q.$('#dayF [name="t"]'), 'journée ouverte');
    await q.evaluate(() => { const e = document.querySelector('#dayF [name="t"]'); e.value = 'Journée de secours'; e.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#dayF').requestSubmit(); });
    await until(async () => ((await read(k, 'days/lun')) || {}).t === 'Journée de secours', 'journée en base'); await sleep(8000); /* le temps d'une publication automatique */
    await click(q, '#crewB'); await click(q, '#crT [data-cg="groupe"]'); await click(q, '#crT [data-ct="crew"]'); await click(q, '#crB [data-a="skMenu"]'); await click(q, '#crB [data-a2="vis"]'); await until(async () => /attend que l'appli s'ouvre en entier/.test(await txt(q, '#toast')), 'refus dit');
    ok((await pub()).at === avant.at && (await read(k, 'conf/pub')).vk === vk, 'vitrine refaite sans le voyage de la base'); return [q];
  }],
  ['F7', 'Lien visiteur coupé : le téléphone d’un autre skipper, revenu en ligne, ne le rouvre pas (#136)', async k => {
    const p = await phone(k, { sk: true, me: 'fran' }), b = await phone(k, { sk: true, me: 'fran' });
    for (const x of [p, b]) { await enter(x); await click(x, '#crewB'); await click(x, '#crT [data-cg="groupe"]'); await click(x, '#crT [data-ct="crew"]'); await click(x, '#crB [data-a="skMenu"]'); }
    await click(p, '#crB [data-a2="vis"]');
    const vk = await until(async () => { const c = await read(k, 'conf/pub'); return c && c.vk; }, 'clé'), pub = async () => (await db.doc('pub/' + vk).get()).exists;
    await until(pub, 'vitrine publiée', 25000); await until(() => b.$('#crB [data-a2="visOff"]'), 'lien connu du second'); await sleep(6000);
    /* le second modifie une journée sans réseau : sa publication attend */
    await b.setOfflineMode(true); await b.$eval('#crX', e => e.click()); await sleep(500); await click(b, '#dayBar [data-d="lun"]'); await until(() => b.$('#cards [data-eday]'), 'cartes de lundi'); await b.$eval('#cards [data-eday]', e => e.click()); await sleep(500);
    await b.evaluate(() => { const e = document.querySelector('#dayF [name="t"]'); e.value = 'Journée du second'; e.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#dayF').requestSubmit(); }); await sleep(7000);
    await click(p, '#crB [data-a2="visOff"]'); await until(async () => /Lien visiteur coupé/.test(await txt(p, '#toast')), 'coupure', 45000);
    await b.setOfflineMode(false); await sleep(14000);
    ok(!(await pub()), 'lien rouvert par le second téléphone'); ok((await read(k, 'conf/pub')).off === true, 'coupure oubliée');
    return [p, b];
  }],
  ['F11', 'Météo du carnet : créée par le skipper avec les vraies règles, lue par l’équipage, correction jamais recouverte (#35)', async k => {
    await db.doc('trips/' + k + '/carnet/c9').set({ day: 'dim', text: 'Premier bain', img: '', by: 'fran', at: 1 });
    const p = await phone(k, { sk: true, me: 'fran', meteo: 14 }); await carnet(p);
    const x = await until(() => read(k, 'carnet/meteo-dim'), 'météo écrite dans la base', 45000);
    ok(x.auto === true && x.wx.kn === 14 && x.spot, 'météo : ' + JSON.stringify(x));
    const q = await phone(k, { me: 'paul' }); await carnet(q);
    /* l'équipage lit la phrase sur la page du jour (#315) */
    await until(async () => {
      await q.evaluate(() => { const t = document.querySelector('#cnB .cnjour[data-id="dim"]'); if (t) t.click(); });
      return /14 nds/.test(await txt(q, '#cnB'));
    }, 'météo sur le second téléphone');
    await db.doc('trips/' + k + '/carnet/meteo-dim').set({ ...x, wx: { ...x.wx, kn: 22 }, auto: false });
    const r = await phone(k, { sk: true, me: 'fran', meteo: 14 }); await carnet(r);
    await until(async () => /22 nds/.test(await txt(r, '#cnB')), 'correction relue');
    ok((await read(k, 'carnet/meteo-dim')).wx.kn === 22, 'correction recouverte');
    return [p, q, r];
  }],
  ['F9', 'Mesure d’usage : deux téléphones s’additionnent, hors ligne compris, sans lecture possible (#179)', async k => {
    await db.doc('trips/' + k + '/meta/owner').set({ uid: 'proprietaire' });
    const tot = async () => { const s = await db.collection('trips/' + k + '/usage').get(); ok(s.size < 2, 'deux semaines'); return s.empty ? {} : s.docs[0].data(); };
    const p = await phone(k, { me: 'paul' }), q = await phone(k, { me: 'lea' });
    await until(async () => (await tot()).ouverte === 2, 'deux ouvertures');
    await enter(p); await click(p, '#dayBar [data-d="lun"]'); await click(p, '#cards .card:not(.ovc) .more'); await until(async () => { const t = await tot(); return t.journee === 1 && t.escale === 1; }, 'journée et fiche');
    await q.setOfflineMode(true); await click(q, '#goB'); await click(q, '#dayBar [data-d="lun"]'); await sleep(500); ok((await tot()).journee === 1, 'parti sans réseau ?');
    await q.setOfflineMode(false); await until(async () => (await tot()).journee === 2, 'geste fait hors ligne arrivé', 40000);
    const t = await tot(); ok(Object.keys(t).every(g => Number.isInteger(t[g])), 'autre chose que des totaux : ' + JSON.stringify(t));
    /* #276 : l'ouverture sans réseau arrive elle aussi, une fois, et les deux téléphones disent leur version */
    await until(async () => (await tot()).hors_reseau === 1, 'sans réseau', 20000); ok((await tot()).v2 === 2, 'v2 : ' + JSON.stringify(await tot()));
    const v = await phone(k, { me: 'lea', vieuxFb: true }); await enter(v); await click(v, '#dayBar [data-d="lun"]'); await click(v, '#cards .card:not(.ovc) .more'); await until(() => v.$eval('#sheet', e => e.classList.contains('on')), 'fiche ouverte avec l’ancien fb.js');
    await sleep(500); ok((await tot()).ouverte === 2 && !(await v.evaluate(() => Object.keys(localStorage).some(x => x.startsWith('ion27:us:')))), 'compté avec l’ancien fb.js');
    ok(!(await db.collection('trips/' + k + '/retours').get()).size && !/Échec/.test(await txt(p, '#toast') + await txt(q, '#toast')), 'échec ou retour créé');
    return [p, q, v];
  }],
  ['F14', 'Suppression seule sans réseau : annoncée, encore après réouverture, puis envoyée et plus d’attente (#186)', async k => {
    await db.doc('trips/' + k + '/bring/b1').set({ t: 'Enceinte', who: null, at: 1 });
    const p = await phone(k, { me: 'paul' });
    const sac = async () => { await enter(p); await click(p, '#crewB'); await click(p, '#crT [data-cg="listes"]'); };
    const attend = () => p.$eval('#crewDot', d => d.classList.contains('wait'));
    await sac(); await until(() => p.$('#crB [data-a="delB"]'), 'ligne du sac'); await until(async () => !(await attend()), 'rien en attente');
    await p.setOfflineMode(true); await click(p, '#crB [data-a="delB"]');
    await until(attend, 'suppression annoncée'); ok(await read(k, 'bring/b1'), 'partie sans réseau');
    /* la base du téléphone range la suppression quelques dizaines de ms après le toucher : recharger avant la perdrait */
    await until(() => p.evaluate(() => new Promise(ok => { const o = indexedDB.open('firestore/[DEFAULT]/demo-ion27/main'); o.onsuccess = () => { const r = o.result.transaction('mutations').objectStore('mutations').count(); r.onsuccess = () => { o.result.close(); ok(r.result > 0); }; }; })), 'suppression rangée sur le téléphone');
    /* fermée puis rouverte : la page vient du serveur d'essai, la base reste muette */
    p.coupe = true; await p.setOfflineMode(false);
    const hl = await p.evaluateOnNewDocument(() => Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false, configurable: true }));
    await p.reload({ waitUntil: 'load' }); await until(attend, 'attente dite à la réouverture', 30000); await sleep(3000); ok(await attend(), 'attente oubliée à la réouverture'); ok(await read(k, 'bring/b1'), 'partie alors que la base est muette');
    await p.removeScriptToEvaluateOnNewDocument(hl.identifier); p.coupe = false;
    await p.reload({ waitUntil: 'load' });
    await until(async () => !(await read(k, 'bring/b1')), 'suppression reçue par la base', 45000);
    await until(async () => !(await attend()), 'plus d’attente');
    return [p];
  }],
  ['F433', 'Remarques sans réseau puis appli fermée, vraies règles : renvoyées seules, une fiche chacune, rien à valider (#433)', async k => {
    const p = await phone(k, { me: 'paul' }), garde = () => p.evaluate(k => JSON.parse(localStorage.getItem('ion27:retl:' + k) || '[]'), k);
    const recus = async () => (await db.collection('trips/' + k + '/retours').get()).docs;
    const ouvrir = async () => { await until(() => p.evaluate(() => { const b = document.querySelector('#spRet'); if (b && !b.hidden) b.click(); return !!document.querySelector('#retM.on'); }), 'fenêtre'); };
    const envoyer = async t => { await ouvrir(); await p.evaluate(t => { document.querySelector('#retF textarea').value = t; document.querySelector('#retF .btn:not(.s)').click(); }, t); await sleep(400); };
    await envoyer('En ligne'); await until(async () => (await recus()).length === 1 && !(await garde()).length, 'premier message');
    await p.setOfflineMode(true); for (const t of ['Un', 'Deux', 'Trois']) await envoyer(t);
    const g = await garde(); ok(g.length === 3 && g.every(e => e.d && e.d.t === e.t), 'gardés : ' + JSON.stringify(g));
    await until(() => p.evaluate(() => new Promise(ok => { const o = indexedDB.open('firestore/[DEFAULT]/demo-ion27/main'); o.onsuccess = () => { const r = o.result.transaction('mutations').objectStore('mutations').count(); r.onsuccess = () => { o.result.close(); ok(r.result >= 3); }; }; })), 'envois rangés sur le téléphone');
    await p.goto('about:blank').catch(() => {}); await p.setOfflineMode(false);
    await p.goto(BASE + '/#k=' + k, { waitUntil: 'load' });
    await until(async () => (await recus()).length === 4 && !(await garde()).length, 'renvoi accepté et oublié', 45000);
    ok((await recus()).map(d => d.data().t).sort().join() === 'Deux,En ligne,Trois,Un', 'doublon ou perte : ' + (await recus()).map(d => d.data().t).join());
    /* le même renvoyé alors qu'il est déjà dans la base : accepté par les règles, rien de doublé */
    await p.evaluate((k, e) => localStorage.setItem('ion27:retl:' + k, JSON.stringify([e])), k, g[0]);
    await p.reload({ waitUntil: 'load' });
    await until(async () => !(await garde()).length, 'rejeu d\'un message arrivé refusé', 45000);
    ok((await recus()).length === 4, 'doublé');
    return [p];
  }],
  ['F25', 'Écrit sans réseau, appli fermée, refusé par les règles à la réouverture : l’échec est dit ; accepté : rien (#423)', async k => {
    const { declarer } = await import('./regles-emu.mjs'), p = await phone(k, { me: 'paul' });
    const enFile = () => p.evaluate(() => new Promise(ok => { const o = indexedDB.open('firestore/[DEFAULT]/demo-ion27/main'); o.onsuccess = () => { const r = o.result.transaction('mutations').objectStore('mutations').count(); r.onsuccess = () => { o.result.close(); ok(r.result > 0); }; }; }));
    const notes = () => p.evaluate(() => new Promise((ok, non) => { const o = indexedDB.open('ion27-attente', 1); o.onupgradeneeded = () => o.result.createObjectStore('a'); o.onerror = non; o.onsuccess = () => { const r = o.result.transaction('a').objectStore('a').count(); r.onsuccess = () => { o.result.close(); ok(r.result); }; }; }));
    const ecrit = async t => { await enter(p); await click(p, '#crewB'); await click(p, '#crT [data-cg="listes"]'); await until(() => p.$('#crB form[data-f="bring"]'), 'sac'); await p.setOfflineMode(true);
      await p.evaluate(t => { const f = document.querySelector('#crB form[data-f="bring"]'); f.elements.t.value = t; f.requestSubmit(); }, t); await until(enFile, 'écriture rangée'); await until(notes, 'écriture notée');
      await p.goto('about:blank').catch(() => {}); await p.setOfflineMode(false); };
    await ecrit('Enceinte refusée'); await declarer('autrevoyagedeclare');
    try { await p.goto(BASE + '/index.html#k=' + k, { waitUntil: 'load' }); await until(async () => /Échec : un changement fait plus tôt n'a pas été enregistré .*Enceinte refusée/.test(await txt(p, '#toast')), 'échec dit', 45000).catch(async e => { console.log('DIAG bring=' + (await db.collection('trips/' + k + '/bring').get()).size + ' notes=' + JSON.stringify(await p.evaluate(() => new Promise(ok => { const o = indexedDB.open('ion27-attente', 1); o.onsuccess = () => { const r = o.result.transaction('a').objectStore('a').getAll(); r.onsuccess = () => { o.result.close(); ok(r.result.map(x => ({ q: x.quoi, su: x.su, r: x.refuse }))); }; }; }))) + '\n' + p.logs.filter(l => !/ERR_FAILED/.test(l)).join('\n')); throw e; }); }
    finally { await declarer(...CLES); }
    ok(!(await db.collection('trips/' + k + '/bring').get()).size, 'écriture acceptée : l’essai ne prouve rien'); await until(async () => !(await notes()), 'note oubliée');
    await p.reload({ waitUntil: 'load' }); await until(async () => /Paul/.test(await txt(p, '#splash')), 'rouverte'); await ecrit('Masque reçu');
    await p.goto(BASE + '/index.html#k=' + k, { waitUntil: 'load' }); await until(async () => (await db.collection('trips/' + k + '/bring').get()).size === 1, 'écriture reçue', 45000); await until(async () => !(await notes()), 'note oubliée après réception', 45000); ok(!/Échec/.test(await txt(p, '#toast')), 'fausse alerte'); return [p];
  }],
  ['F24', 'Lien coupé, vraie base : le téléphone relié garde son voyage, le téléphone neuf redemande le lien ; base muette : jamais déclaré faux (#282)', async k => {
    const faux = k.slice(0, -2), ici = p => p.evaluate(() => localStorage.getItem('ion27:k')), va = (p, k) => p.goto('about:blank').then(() => p.goto(BASE + '/index.html#k=' + k, { waitUntil: 'load' })), DIT = /ne mène à aucun voyage/;
    const p = await phone(k, { me: 'paul' }); p.coupe = true; await va(p, faux); await sleep(9000); ok(await ici(p) === faux && !DIT.test(await txt(p, '#toast') + await txt(p, '#lienH')), 'déclaré faux sans réponse'); await until(() => p.$('#lienR'), 'retour proposé'); p.coupe = false;
    /* la base répond enfin : le verdict vient sans rouvrir l'appli */
    await until(async () => DIT.test(await txt(p, '#toast')) && await ici(p) === k, 'voyage gardé', 90000); await until(async () => /Paul/.test(await txt(p, '#splash')), 'prénom gardé');
    const n = await phone(faux); await until(async () => DIT.test(await txt(n, '#lienH')) && !(await ici(n)), 'lien redemandé', 40000); await click(n, '#lienB');
    await n.evaluate(l => { const f = document.querySelector('#lienF'); f.elements.l.value = l; f.requestSubmit(); }, 'https://exemple.test/#k=' + k); await until(async () => await ici(n) === k && !(await n.evaluate(() => localStorage.getItem('ion27:avant'))), 'bon lien rejoint', 30000);
    ok(!(await db.collection('trips/' + faux + '/crew').get()).size, 'écrit à l’adresse fausse'); return [p, n];
  }],
  ['F28', 'Recette : entré par le lien d\'un voyage d\'essai, l\'accueil montre le voyage et ne redemande pas le lien (#535)', async k => {
    const { declarer } = await import('./regles-emu.mjs'), e = 'essai-' + k, T = Date.now();
    await declarer(...CLES, e);
    try {
      await db.doc('trips/rec_' + e + '/crew/paul').set({ name: 'Paul' });
      await db.doc('portes/rec_' + e).set({ etat: 'on' }); await db.doc('portes/rec_' + e + '/prive/code').set({ code: '' });
      const q = await phone(e, { rec: true, site: siteRecette() });
      await q.evaluateOnNewDocument(c => { window.V3_GOOGLE_LIE = c; }, JSON.stringify({ sub: 'p-essai-' + T, email: 'essai-' + T + '@example.com', email_verified: true }));
      await q.reload({ waitUntil: 'load' });
      await until(async () => (await db.collection('portes/rec_' + e + '/membres').get()).size === 1, 'inscrit', 30000);
      await sleep(5000); await q.reload({ waitUntil: 'load' }); await sleep(5000);
      ok(!/Aucun voyage|Coller mon lien/.test(await txt(q, '#splash')), 'accueil : ' + (await txt(q, '#splash')).slice(0, 200));
      return [q];
    } finally { await declarer(...CLES); }
  }],
  ['F27', 'Entrée avec Google, vraies règles : la porte s’allume chez le skipper ; l’équipier sans Google est arrêté, connecté il entre ; retiré, l’écran se ferme (#535)', async k => {
    const T = Date.now(), mel = n => n + '-' + T + '@example.com', cred = n => JSON.stringify({ sub: 'p-' + n + '-' + T, email: mel(n), email_verified: true });
    const rouvre = async x => { await x.reload({ waitUntil: 'load' }).catch(async () => { await sleep(1500); await x.reload({ waitUntil: 'load' }); }); };
    const p = await phone(k, { sk: true, me: 'fran' });
    await p.evaluateOnNewDocument(c => { window.V3_GOOGLE_LIE = c; }, cred('sk')); await rouvre(p);
    const uid = (await until(() => admin.auth().getUserByEmail(mel('sk')), 'compte relié', 30000)).uid;
    await db.doc('trips/' + k + '/skdev/' + uid).set({ code: 'codeskipper123' }); await db.doc('trips/' + k + '/meta/owner').set({ uid }); await rouvre(p);
    await until(async () => (await db.doc('portes/' + k).get()).data()?.etat === 'on', 'porte allumée par le skipper', 30000);
    ok((await db.doc('portes/' + k + '/prive/code').get()).data().code === '', 'porte allumée sans code');
    /* sans prénom à l'arrivée : porte allumée, la fiche de Paul ne se lit pas encore */
    const q = await phone(k); await q.evaluate(k => localStorage.setItem('ion27:me:' + k, 'paul'), k); await rouvre(q);
    await until(async () => (await q.$('#porte.on')) && /compte Google/.test(await txt(q, '#porte')), 'équipier sans Google pas arrêté', 30000);
    ok(!(await db.collection('portes/' + k + '/membres').get()).size, 'inscrit sans Google');
    await q.evaluateOnNewDocument(c => { window.V3_GOOGLE_LIE = c; }, cred('paul')); await rouvre(q);
    const m = await until(async () => (await db.collection('portes/' + k + '/membres').get()).docs.find(d => d.data().a === mel('paul')), 'pas inscrit', 40000);
    await until(async () => !(await q.evaluate(() => document.querySelector('#porte.on'))) && /Paul/.test(await txt(q, '#splash')), 'pas entré', 40000);
    await db.doc('portes/' + k + '/bannis/' + require('crypto').createHash('sha256').update(mel('paul')).digest('hex')).set({ a: mel('paul') }); await m.ref.delete();
    await until(async () => /ne t.est pas ouvert/.test(await txt(q, '#porte')), 'retiré, écran pas fermé', 30000);
    return [p, q];
  }],
];

(async () => {
  const { declarer } = await import('./regles-emu.mjs');
  admin.initializeApp({ projectId: 'demo-ion27' }); db = admin.firestore();
  const keys = TESTS.map(([id]) => 'emu' + id + 'parcours' + Date.now().toString(36));
  CLES = keys; await declarer(...keys);
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  for (const [i, [id, name, fn]] of TESTS.entries()) {
    if (process.argv[2] && process.argv[2] !== id) continue; /* un seul parcours : node emu-e2e.js F7 */
    const k = keys[i], set = (path, v) => db.doc('trips/' + k + '/' + path).set(v);
    let phones = []; ouverts = [];
    try {
      /* ces parcours essaient autre chose que l'entrée avec Google : porte éteinte, pour que l'équipier anonyme d'avant
         lise encore. La porte allumée est essayée par F27 (appli et vraies règles) et portes-emu.mjs (règles). */
      if (id !== 'F27') await Promise.all([k, 'rec_' + k].map(x => db.doc('portes/' + x).set({ etat: 'off' })));
      await Promise.all([set('crew/fran', { name: 'François', sk: true }), set('crew/paul', { name: 'Paul' }), set('crew/lea', { name: 'Léa' }),
        set('ideas/s1', PROP), set('carnetp/c1', { day: 'dim', text: 'Premier bain émulateur', by: 'paul', at: 1 })]);
      phones = await fn(k);
      const errs = phones.flatMap(p => p.errs); ok(!errs.length, 'erreurs JavaScript : ' + errs.join(' | '));
      console.log('✅ ' + id + ' ' + name);
    } catch (e) {
      failed++; console.log('❌ ' + id + ' ' + name + '\n   ' + e.message + (process.env.PILE ? '\n' + e.stack : '')); phones = ouverts;
      for (const p of ouverts) console.log('   écran : ' + await txt(p, '#toast') + ' | ' + (await txt(p, '#vyB')).slice(0, 300) + ' | ' + p.logs.slice(-4).join(' / '));
    }
    for (const p of phones) await p.ctx.close();
  }
  await browser.close();
  console.log('\n' + (TESTS.length - failed) + '/' + TESTS.length + ' parcours réussis');
  process.exit(failed ? 1 : 0);
})();
