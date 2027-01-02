/* Tests de bout en bout de l'appli, en mode démo local (aucune écriture dans Firebase).
 *
 *   python3 -m http.server 8765        (à la racine du dépôt, après build_repo.py)
 *   node _source/tests/e2e.js [filtre]
 *
 * Variables : BASE (défaut http://localhost:8765), CHROME (chemin de Chrome/Chromium),
 * SHOTS (dossier des captures, défaut /tmp/ion27-shots). puppeteer-core doit être résolvable
 * (NODE_PATH=/chemin/vers/node_modules si besoin).
 *
 * Sécurité : toute requête qui ne va pas vers BASE est soit simulée (Open-Meteo, Photon,
 * Nominatim, Wikipédia, Commons), soit bloquée. Firebase n'est donc jamais joint.
 * Le catalogue lisible est dans _source/tests/TESTS.md : garder les identifiants alignés.
 */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8765';
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/opt/pw-browsers/chromium', '/usr/bin/chromium'].find(f => fs.existsSync(f));
const SHOTS = process.env.SHOTS || '/tmp/ion27-shots';
const ONLY = process.argv[2] || '';
fs.mkdirSync(SHOTS, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MOB = { width: 390, height: 844, isMobile: true, hasTouch: true };
const TAB = { width: 820, height: 1180, isMobile: true, hasTouch: true };
const DESK = { width: 1280, height: 800 };

/* ---------- réponses simulées des services externes ---------- */
const H = []; { const t0 = new Date(); t0.setMinutes(0, 0, 0); for (let i = 0; i < 168; i++) { const d = new Date(t0.getTime() + i * 36e5); H.push(d.toISOString().slice(0, 13) + ':00'); } }
/* météo d'une journée demandée par ses dates (carnet, #35) ; test:wx la troue ou la coupe par le contenu */
const WXJ = { kn: 14, troue: false, vu: [] };
const MOCK = [
  [/open-meteo\.com\/v1\/(forecast|archive)\?.*start_date=/, u => { const d = /start_date=([0-9-]+)/.exec(u)[1], h = Array.from({ length: 24 }, (_, i) => d + 'T' + String(i).padStart(2, '0') + ':00'); WXJ.vu.push(u);
    return { hourly: { time: h, temperature_2m: h.map(() => 28), weather_code: h.map(() => 1), wind_speed_10m: h.map((_, i) => (WXJ.troue && i === 12 ? null : WXJ.kn)), wind_direction_10m: h.map(() => 315), wind_gusts_10m: h.map(() => WXJ.kn + 6) } }; }],
  [/marine-api\.open-meteo\.com/, u => { const j = /start_date=([0-9-]+)/.exec(u || ''); if (j) { const h = Array.from({ length: 24 }, (_, i) => j[1] + 'T' + String(i).padStart(2, '0') + ':00'); return { hourly: { time: h, wave_height: h.map((_, i) => (i === 14 ? .4 : .2)), sea_surface_temperature: h.map(() => 25) } }; }
    return { hourly: { time: H, wave_height: H.map((_, i) => (i % 15) / 10), wave_direction: H.map(() => 300), wave_period: H.map(() => 4), sea_surface_temperature: H.map(() => 25.4) } }; }],
  [/api\.open-meteo\.com/, () => ({ hourly: { time: H, temperature_2m: H.map((_, i) => 24 + i % 6), weather_code: H.map((_, i) => i % 5), precipitation_probability: H.map((_, i) => i % 50), wind_speed_10m: H.map((_, i) => 4 + (i * 7) % 28), wind_direction_10m: H.map((_, i) => (i * 30) % 360), wind_gusts_10m: H.map((_, i) => 8 + (i * 7) % 34) } })],
  [/photon\.komoot\.io/, () => ({ features: [{ geometry: { coordinates: [20.695, 38.448] }, properties: { name: 'Ταβέρνα Καλλιόπη', osm_key: 'amenity', osm_value: 'restaurant', city: 'Kioni' } }, { geometry: { coordinates: [20.79, 38.67] }, properties: { name: 'Abelike beach', osm_key: 'natural', osm_value: 'beach', city: 'Meganisi' } }] })],
  [/nominatim/, () => [{ lat: '38.4480', lon: '20.6950', name: 'Taverna Kalliopi', display_name: 'Taverna Kalliopi, Kioni, Ithaque', category: 'amenity', type: 'restaurant', extratags: {} }]],
  [/commons\.wikimedia\.org/, () => ({ query: { pages: { 1: { title: 'File:Kioni.jpg', imageinfo: [{ thumburl: BASE + '/photos/' + (fs.readdirSync('photos').find(f => /\.jpe?g$/.test(f)) || 'x.jpg'), url: '', extmetadata: { Artist: { value: 'Test' } } }] } } } })],
  [/wikipedia\.org\/w\/api/, () => ({ query: { geosearch: [], pages: { 1: { title: 'Kióni', fullurl: 'https://fr.wikipedia.org/wiki/Kioni', extract: "Kióni est un village d'Ithaque.", coordinates: [{ lat: 38.447, lon: 20.69 }] } } } })],
  [/wikipedia\.org\/api\/rest/, () => ({ extract: "Village au nord-est d'Ithaque.", content_urls: { desktop: { page: 'https://fr.wikipedia.org/wiki/Kioni' } } })],
];

/* ---------- petit moteur de tests ---------- */
let browser, results = [];
async function page(vp = MOB, opts = {}) {
  const ctx = await browser.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport(vp);
  if (opts.reduced) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  p.errs = []; p.blocked = [];
  p.on('pageerror', e => p.errs.push('JS : ' + e.message));
  p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/Failed to load resource|@firebase\//.test(t)) p.errs.push('console : ' + t.slice(0, 200)); });
  p.on('dialog', d => d.accept());
  await p.setRequestInterception(true);
  p.on('request', r => {
    const u = r.url();
    if (u.startsWith(BASE)) return r.continue();
    for (const [re, f] of MOCK) if (re.test(u)) return r.respond({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(f(u)) });
    if (/fonts\.g/.test(u)) return r.abort();
    p.blocked.push(u.slice(0, 90)); r.abort();
  });
  p.ctx = ctx;
  return p;
}
/* ouvre l'appli avec une base locale préremplie. db = {collection:{id:{...}}} */
/* essai : un téléphone sans invitation qui garde l'accueil habituel (le lien « Voyage d'essai » de la recette), pour
   les essais qui passent par l'équipage ; sans lui, l'accueil est « Aucun voyage pour l'instant » (#479) */
async function open(p, { k = 'demo', sk = false, me = null, db = null, hash = null, query = '?local', wait = 1500, essai = false } = {}) {
  const url = BASE + '/index.html' + query + '#' + (hash || ('k=' + k + (sk ? '&s=codeskipper123' : '')));
  /* page vide avant chaque adresse : seul le # change sinon, et l'appli recharge alors d'elle-même (lien touché appli ouverte, 2.2.1) */
  await p.goto('about:blank');
  await p.goto(BASE + '/index.html?local#k=none', { waitUntil: 'load' });
  await p.evaluate((k, db, me, essai) => { localStorage.clear(); if (essai) sessionStorage.setItem('ion27:essai', '1'); else sessionStorage.removeItem('ion27:essai'); if (db) localStorage.setItem('ion27db:' + k, JSON.stringify(db)); if (me) localStorage.setItem('ion27:me:' + k, me); }, k, db, me, essai);
  await p.goto('about:blank');
  await p.goto(url, { waitUntil: 'load' });
  await sleep(wait);
}
const txt = (p, s) => p.$eval(s, e => e.textContent.trim()).catch(() => null);
const has = (p, s) => p.$(s).then(Boolean);
const cls = (p, s, c) => p.$eval(s, (e, c) => e.classList.contains(c), c).catch(() => false);
/* les boutons du haut et les croix remplacés par la barre du bas (#510) : plus à l'écran sur téléphone, mais
   leur geste (le même que « retour ») sert encore aux essais des écrans eux-mêmes */
const hors = (p, s) => p.$eval(s, e => e.click());
const vis = (p, s) => p.$eval(s, e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; }).catch(() => false);
function ok(c, msg) { if (!c) throw new Error(msg); }
async function shot(p, name) { await p.screenshot({ path: SHOTS + '/' + name + '.png' }); }
/* après la croisière, l'accueil est « Nos voyages en mer » (#479) : la carte de la croisière ouvre son carnet */
/* vrai toucher, repris pendant 5 s si l'écran se redessine pile entre le repérage du bouton et l'appui (machine lente de GitHub, #628) ;
   un bouton qui reste introuvable ou couvert fait toujours échouer l'essai, et l'échec le nomme */
async function presse(p, s) {
  for (const fin = Date.now() + 5000; ;) {
    try { return await p.click(s); } catch (e) {
      if (!/not clickable|detached/.test(e.message)) throw e;
      if (Date.now() > fin) throw new Error(s + ' : ' + e.message);
      await sleep(200);
    }
  }
}
async function enter(p) { await presse(p, await vis(p, '#goB') ? '#goB' : '#accCta'); await sleep(900); }
/* les onglets du voyage (#538) : touchés quand ils sont à l'écran ; depuis l'accueil, leur geste seul */
const onglet = async (p, s) => ((await vis(p, s)) ? p.click(s) : hors(p, s));
/* « Mon profil » et ses réglages (#235, #538) */
const reg = async p => { if (!(await cls(p, '#plusM', 'on'))) await p.$eval('#goPlus', e => e.click()); await sleep(400); };
/* une page de l'onglet Jeux (#586), au doigt : la barre du bas puis sa ligne. « jeux » : Le grand quiz */
async function jeu(p, page = 'jeux') {
  await p.$eval('#goJeux', e => e.click()); await sleep(400);
  await p.$eval('#rubB [data-page="' + page + '"]', e => e.click()); await sleep(500);
}
/* une rubrique, comme au doigt (#586) : « Me préparer » puis sa ligne ; « quiz » est l'onglet Jeux de la barre */
async function rub(p, k) {
  if (k === 'quiz') { await p.$eval('#goJeux', e => e.click()); await sleep(400); return; }
  if (!(await cls(p, '#rubP', 'on') && await has(p, '#rubB [data-rub="' + k + '"]'))) {
    if (await cls(p, '#splash', 'off')) { await p.$eval('#goAcc', e => e.click()); await sleep(600); }
    await p.$eval('#todoH [data-todo="prep"]', e => e.click()); await sleep(400);
  }
  await p.$eval('#rubB [data-rub="' + k + '"]', e => e.click()); await sleep(400);
}
async function crew(p, tab) {
  if (tab === 'jeu') return jeu(p);
  if (await p.$eval('#sheet', e => e.classList.contains('on'))) { await p.click('#shX'); await sleep(400); }
  await p.waitForFunction(() => !document.getElementById('scrim').classList.contains('on') && getComputedStyle(document.getElementById('scrim')).visibility === 'hidden', { timeout: 3000 }).catch(() => {});
  /* les onglets du voyage sont en haut (#538) ; depuis l'accueil, leur geste ouvre la rubrique du moment */
  if (!(await cls(p, '#splash', 'off'))) await hors(p, '#goCrew');
  else await hors(p, '#crewB');
  await sleep(500); if (tab) await ctab(p, tab);
}
/* les commandes générales du skipper sont dans son menu (#363) */
async function skmenu(p) { await crew(p, 'crew'); await hors(p, '#crB [data-a="skMenu"]'); await sleep(400); }
/* une rubrique du menu du skipper, et au besoin sa page : ce qu'on ferait au doigt (#583) */
async function skPage(p, r, page) {
  await hors(p, '#crB .skl [data-skr="' + r + '"]:not([data-skp])'); await sleep(300);
  if (page && await has(p, '#crB [data-skp="' + page + '"]')) { await hors(p, '#crB [data-skp="' + page + '"]'); await sleep(300); }
}
/* le carnet est dans Infos › À bord depuis la 1.24 */
async function carnet(p) {
  if (!(await cls(p, '#splash', 'off'))) await enter(p);
  if (!(await cls(p, '#infoP', 'on'))) { await p.$eval('#infoB', e => e.click()); await sleep(500); }
  await p.$eval('#itabs [data-t="carnet"]', e => e.click()); await sleep(500);
}
/* le formulaire des résas ne s'ouvre qu'à la demande (#472) */
const docNew = async p => { await p.$eval('#crB [data-a2="docN"]', e => e.click()); await sleep(200); };
async function ctab(p, tab) {
  if (tab === 'jeu') return jeu(p);
  if (!(await has(p, '#crT [data-ct="' + tab + '"]'))) { /* rubrique d'un autre onglet : l'ouvrir d'abord */
    const g = { ideas: 'idees', polls: 'idees', bring: 'listes', crew: 'groupe', docs: 'groupe', jeu: 'jeu' }[tab];
    await p.$eval('#crT [data-cg="' + g + '"]', e => e.click()); await sleep(300);
    if (!(await has(p, '#crT [data-ct="' + tab + '"]'))) return; /* onglet à rubrique unique */
  }
  await p.$eval('#crT [data-ct="' + tab + '"]', e => { e.scrollIntoView({ inline: 'center' }); e.click(); }); await sleep(300); }
/* première carte d'escale du programme (passe en vue journée si besoin) */
async function card(p) {
  if (!(await p.$('#cards .card:not(.ovc)'))) { await presse(p, '#dayBar .dseg'); await sleep(600); }
  await presse(p, '#cards .card:not(.ovc)'); await sleep(800);
}
async function noOverflow(p, where) { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(o <= 1, where + ' : la page déborde de ' + o + ' px en largeur'); }

/* le prénom s'écrit, sans liste à toucher (#346) ; déjà pris : « C'est toi ? », accepté par le test */
async function quiEs(p, nom) { await passe(p); await p.type('#whoF input', nom); await p.click('#whoF .btn'); await sleep(500); }
/* la loupe ouvre la recherche par nom (#474) ; « autour d'un point » est le bouton juste dessous */
const loupe = async p => { await p.$eval('#pinB', e => e.click()); await sleep(300); await autourPoint(p); };
/* « Autour de » → « Un point sur la carte » */
const touteLaZone = async p => { await p.$eval('#xpNear', e => { e.value = ''; e.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(400); };
const autourPoint = async p => { await p.$eval('#xpNear', e => { e.value = '__pin'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(400); };
const CREW = { fran: { name: 'François', sk: true }, paul: { name: 'Paul' }, lea: { name: 'Léa' } };
/* Grand quiz : le contenu lu dans les sources, pour savoir quelle réponse est la bonne. */
/* les niveaux de manœuvres, lus dans core.js comme le fait unit.js */
const MANOEUVRES = (() => { const vm = require('vm'), b = { NAV_T: [], ACT_T: [], PHOTOS: {}, PH: {}, rid: () => 'x', URLSearchParams }; vm.createContext(b);
  vm.runInContext(['donnees/voyage.js', 'core.js'].map(f => fs.readFileSync(__dirname + '/../' + f, 'utf8')).join('') + ';globalThis.L=MV_NIVEAUX', b); return b.L; })();
const QUIZ = (() => { const b = {}; const vm = require('vm'); vm.createContext(b);
  vm.runInContext(['securite.js', 'brevet.js'].map(f => fs.readFileSync(__dirname + '/../' + f, 'utf8')).join(';') + ';globalThis.L=[...QUIZ_MOUILLAGE,...QUIZ_GESTES,...BREV_RUBRIQUES,{id:"quiz",quiz:SEC_QUIZ}]', b); return b.L; })();
const qzOf = id => QUIZ.find(s => s.id === id).quiz;
const qzClick = (p, s) => p.$eval(s, e => e.click()).then(() => sleep(120));
async function qzStart(p, id) { await qzClick(p, '#crB [data-rub="' + id + '"]'); await qzClick(p, '#crB [data-play="' + id + '"]'); }
/* clique une réponse de la question affichée, juste ou fausse ; rend la question */
async function qzTape(p, id, juste) {
  const t = await txt(p, '#crB h3'), q = qzOf(id).find(x => x.q === t); ok(q, 'question inconnue : ' + t);
  const l = await p.$$eval('#crB .schoix b', a => a.map(b => b.textContent)); ok(l.length === 3, 'trois réponses attendues');
  await sleep(620); /* un appui trop rapide est ignoré exprès */
  await qzClick(p, '#crB .schoix[data-k="' + l.indexOf(juste ? q.bon : q.faux1) + '"]'); return q;
}
/* trouve la question affichée, du premier coup ou après une mauvaise réponse (#410) */
async function qzAnswer(p, id, juste = true) { if (!juste) await qzTape(p, id, false); return qzTape(p, id, true); }
/* finit une série déjà lancée, sans faute */
async function qzPlayFin(p, id) { for (let n = 0; n < qzOf(id).length; n++) { await qzAnswer(p, id); await qzClick(p, '#qzN'); } await sleep(300); }
/* joue toute la série avec « fautes » erreurs, jusqu'au résultat */
async function qzPlay(p, id, fautes = 0) {
  await qzStart(p, id);
  for (let n = 0; n < qzOf(id).length; n++) { await qzAnswer(p, id, n >= fautes); await qzClick(p, '#qzN'); }
  await sleep(620); return txt(p, '#qzEnd');
}

/* Idées : le bouton « Proposer » déplie le choix (#144) */
/* « ＋ Proposer un lieu » ouvre l'écran unique ; écrire ou placer s'y font par ses boutons */
const VERS = { '[data-a="newIdea"]': '#shB [data-xn]', '[data-a="newStop"]': '#shB [data-xn]', '[data-a="ideaMap"]': '#shB [data-xmap]', '[data-a2="explore"]': '' };
const propo = async (p, s) => { await p.$eval('#crB [data-propo]', e => e.click()); await sleep(300); if (VERS[s]) await p.$eval(VERS[s], e => e.click());
  if (s === '[data-a="newStop"]') { await sleep(300); await p.$eval('#ideaF [name="stop"][value="nuit"]', e => e.click()); } };

const TESTS = [];
const T = (id, name, fn) => TESTS.push({ id, name, fn });

/* =================== ACCUEIL =================== */
T('A1', 'Accueil : chargement sans erreur JS, version affichée', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  const v = await txt(p, '#spVer'); ok(/^v\d+\.\d+\.\d+ · \d\d\/\d\d \d\d:\d\d$/.test(v || ''), 'version absente ou mal formée : ' + v);
  ok(await vis(p, '#goB'), 'bouton « Découvrir le programme » invisible');
  await shot(p, 'A1'); return p;
});
T('A2', 'Accueil : les photos défilent (normal et « réduire les animations »)', async () => {
  for (const reduced of [false, true]) {
    const p = await page(TAB, { reduced }); await open(p, { me: 'paul', db: { crew: CREW }, wait: 500 });
    const i0 = await p.$$eval('.sl', a => a.findIndex(e => e.classList.contains('on')));
    await sleep(reduced ? 8600 : 5800);
    const i1 = await p.$$eval('.sl', a => a.findIndex(e => e.classList.contains('on')));
    ok(i1 !== i0, 'pas de défilement' + (reduced ? ' avec réduire les animations' : ''));
    ok(!p.errs.length, p.errs.join(' | ')); await p.ctx.close();
  }
});
T('A3', 'Accueil : bonjour fixe avec le prénom, skipper sans prénom → capitaine', async () => {
  let p = await page(); await open(p, { me: 'nico', db: { crew: { nico: { name: 'Nicolas' } } } });
  ok((await txt(p, '#newsS .hello')) === '👋 Bonjour Nicolas', 'badge : ' + await txt(p, '#newsS .hello'));
  await p.ctx.close();
  p = await page(); await open(p, { me: 'lea', db: { crew: CREW } });
  ok((await txt(p, '#newsS .hello')) === '👋 Bonjour Léa', 'badge Léa : ' + await txt(p, '#newsS .hello'));
  await p.ctx.close();
  p = await page(); await open(p, { sk: true });
  ok((await txt(p, '#newsS .hello')) === '👋 Bonjour capitaine', 'badge skipper : ' + await txt(p, '#newsS .hello'));
  return p;
});
T('A4', 'Accueil : annonces non lues en carrousel, « OK, vu » une par une, > 30 j ignorée', async () => {
  const n = Date.now();
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW, news: { a: { t: 'Première', at: n - 5000 }, b: { t: 'Seconde', at: n - 1000 }, c: { t: 'Vieille', at: n - 40 * 864e5 } } } });
  let L = await p.$$eval('#newsS .newsb p', a => a.map(e => e.textContent));
  ok(L.join() === 'Seconde,Première', 'annonces affichées : ' + L.join());
  ok((await txt(p, '#newsS .newsn')) === '1/2', 'compteur 1/2 absent');
  await p.click('#newsS [data-newsok]'); await sleep(300);
  L = await p.$$eval('#newsS .newsb p', a => a.map(e => e.textContent)); ok(L.join() === 'Première', 'après OK : ' + L.join());
  await p.reload({ waitUntil: 'load' }); await sleep(1200);
  L = await p.$$eval('#newsS .newsb p', a => a.map(e => e.textContent)); ok(L.join() === 'Première', 'après rechargement : ' + L.join());
  await p.click('#newsS [data-newsok]'); await sleep(300);
  ok(!(await has(p, '#newsS .newsb')), 'annonce encore là après le dernier OK');
  ok(!/Tout est gardé/.test(await p.content()), 'carte retirée à la demande de François (#394) revenue');
  return p;
});
T('A5', "Accueil : l'annonce n'est jamais cachée en haut (écran court de navigateur)", async () => {
  const p = await page({ width: 390, height: 600, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW, news: { a: { t: 'Annonce', at: Date.now() } } } });
  const top = await p.$eval('#newsS', e => e.getBoundingClientRect().top); ok(top >= 40, 'annonce trop haut : ' + top + ' px');
  await p.$eval('.spc', e => e.scrollTop = 9999); await sleep(200);
  ok(await vis(p, '#todoH [data-todo="prep"]'), 'rubrique « Qui vient » inatteignable');
  await shot(p, 'A5'); return p;
});
T('A6', 'Accueil : pas de prix, la ligne des milles et des nuits', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  const t = await txt(p, '#sfig'); ok(/^≈ \d+ milles · \d+ nuits au mouillage$/.test(t), 'ligne de chiffres : ' + t); ok(!/€/.test(t), 'un prix est affiché sur l\'accueil');
  return p;
});

/* =================== PROGRAMME ET CARTE =================== */
T('P1', 'Programme : barre des jours proportionnelle aux milles, « 7 j tout » et « ★ top »', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await enter(p);
  const segs = await p.$$eval('#dayBar .dseg', a => a.length); ok(segs >= 8, 'segments de jours : ' + segs);
  ok(await has(p, '#dayBar .dall') && await has(p, '#dayBar .dtop'), '« 7 j tout » ou « ★ top » absent de la barre');
  await p.click('#dayBar .dtop'); await sleep(400); await shot(p, 'P1_top');
  await noOverflow(p, 'Programme'); return p;
});
T('P2', 'Programme : toucher une carte d\'escale ouvre sa fiche', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await enter(p);
  await card(p);
  ok(await cls(p, '#sheet', 'on'), 'fiche non ouverte'); ok(!!(await txt(p, '#shT')), 'titre de fiche vide');
  await shot(p, 'P2'); return p;
});
T('P3', 'Carte : toucher un repère ouvre sa fiche', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await enter(p);
  const id = await p.$$eval('#map g.mk[data-id]', a => { const e = a.find(x => { const r = x.getBoundingClientRect(); return r.top > 120 && r.bottom < innerHeight * 0.5 && r.left > 10 && r.right < innerWidth - 10; }); return e && e.dataset.id; });
  ok(id, 'aucun repère visible en haut de la carte');
  const r = await p.$eval('#map g.mk[data-id="' + id + '"] circle:last-of-type', e => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
  await p.touchscreen.tap(r[0], r[1]); await sleep(800);
  ok(await cls(p, '#sheet', 'on'), 'fiche non ouverte au tap sur ' + id);
  return p;
});
T('P4', 'Carte : la légende filtre (bandeau « Filtre : … ✕ »)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await enter(p);
  await p.click('#legB'); await sleep(300);
  const rows = await p.$$('#legend [data-flt]'); ok(rows.length >= 3, 'lignes de légende cliquables : ' + rows.length);
  await rows[0].click(); await sleep(500);
  ok(await vis(p, '#fltB'), 'bandeau de filtre absent'); await shot(p, 'P4');
  await p.click('#fltB'); await sleep(300); ok(!(await vis(p, '#fltB')), 'le filtre ne se retire pas');
  return p;
});
T('P5', 'Fiche : liens Navily et météo (Météo Consult ou Windy)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await enter(p);
  await card(p);
  const links = await p.$$eval('#shB a[href]', a => a.map(e => e.href));
  ok(links.some(h => /navily\.com/.test(h)), 'lien Navily absent'); ok(links.some(h => /meteoconsult|windy\.com/.test(h)), 'lien météo absent');
  return p;
});

/* =================== INFOS ET MÉTÉO =================== */
T('I1', 'Infos : chaque onglet s\'affiche, Météo dessinée avec les données simulées', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  await onglet(p, '#goInfo'); await sleep(600);
  const groupes = await p.$$eval('#itabs [data-ig]', a => a.map(e => e.dataset.ig));
  ok(groupes.join() === 'depart,abord,secu', 'groupes Infos : ' + groupes.join());
  const tabs = await p.$$eval('#itabs [data-t]', a => a.map(e => e.dataset.t));
  await noOverflow(p, 'onglets Infos');
  await p.$eval('#itabs [data-ig="secu"]', e => e.click()); await sleep(300);
  ok(await p.$eval('#itabs [data-t="urg"]', e => e.classList.contains('on')) && await vis(p, '#urgP'), 'Sécurité n\'ouvre pas les urgences');
  ok(tabs.join() === 'voyage,bateau,sac,budget,meteo,rythme,eau,carnet,urg,sec', 'rubriques Infos : ' + tabs.join());
  ok(await p.$$eval('#creds li', l => l.length) > 0 && await p.$$eval('#checks .chk', l => l.length) > 0, 'crédits ou spots vérifiés perdus');
  ok(!/À emporter|Garde-côtes 108 · Urgences 112/.test(await txt(p, '#infoP')), 'doublons encore là');
  const itab = t => p.$eval('#itabs [data-t="' + t + '"]', e => { e.scrollIntoView({ inline: 'center' }); e.click(); });
  for (const t of tabs) { await itab(t); await sleep(t === 'meteo' ? 1500 : 300); const n = await p.$$eval('#infoP .ipane.on', a => a.length); ok(n === 1, 'onglet ' + t + ' : ' + n + ' panneau(x) affiché(s)'); }
  if (tabs.includes('meteo')) { await itab('meteo'); await sleep(1500); const t = await txt(p, '#meteoP'); ok(/nd|km\/h|vent/i.test(t), 'météo vide'); await shot(p, 'I1_meteo'); }
  return p;
});
T('I2', 'Infos puis Équipage : le panneau équipage n\'est pas vide (ancien bug)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  await onglet(p, '#goInfo'); await sleep(500); await hors(p, '#inX'); await sleep(300);
  await crew(p); const t = await txt(p, '#crB'); ok(t && t.length > 30, 'panneau équipage vide');
  return p;
});

/* =================== PREMIÈRE OUVERTURE (#346) =================== */
const fen = p => cls(p, '#whoM', 'on');
/* présentation (#514) : « Suivant » jusqu'à la dernière page ; sans effet sur les autres fenêtres */
async function passe(p) { for (let i = 0; i < 4 && await vis(p, '#presN'); i++) { await p.$eval('#presN', e => e.click()); await sleep(400); } }
async function ferme(p) { await passe(p); await p.$eval('#whoX', e => e.click()); }
/* entrée avec Google (#535) : la porte du faux Firebase, posée avant le chargement */
async function porteOuvre(p, { porte = null, code = null, sk = false, wait = 2500, me = null } = {}) {
  await p.goto('about:blank');
  await p.goto(BASE + '/index.html?local#k=none', { waitUntil: 'load' });
  await p.evaluate((porte, code, me) => { localStorage.clear(); localStorage.setItem('ion27:porte-essai', '1'); if (me) localStorage.setItem('ion27:me:demo', me);
    localStorage.setItem('ion27db:demo', JSON.stringify(porte ? { porte: { etat: porte, code: '', membres: {}, bannis: {}, ...(code ? { code } : {}) } } : {})); }, porte, code, me);
  await p.goto('about:blank');
  await p.goto(BASE + '/index.html?local#k=demo' + (sk ? '&s=codeskipper123' : ''), { waitUntil: 'load' });
  await sleep(wait);
}
const po = (p, a) => p.$eval('#porte [data-po="' + a + '"]', e => e.click());

/* prénom retrouvé dans un nouveau voyage : le téléphone ne connaît pas encore « qui je suis » ici */
async function nouveauVoyage(p, { nom = null, google = false, sk = false, crew = null, connu = null } = {}) {
  await p.goto('about:blank');
  await p.goto(BASE + '/index.html?local#k=none', { waitUntil: 'load' });
  await p.evaluate((nom, google, crew, connu) => { localStorage.clear(); sessionStorage.clear();
    if (nom) { localStorage.setItem('ion27:uid', 'lana'); localStorage.setItem('ion27:monprenom', 'lana|' + nom); } if (google) localStorage.setItem('ion27:gg', '1');
    if (google) localStorage.setItem('ion27:porte-essai', '1'); localStorage.setItem('ion27:pres:demo', '1');
    localStorage.setItem('ion27db:demo', JSON.stringify({ ...(crew ? { crew } : {}), ...(google ? { porte: { etat: 'absente', code: null, membres: {}, bannis: {}, connu } } : {}) })); }, nom, google, crew, connu);
  await p.goto('about:blank');
  await p.goto(BASE + '/index.html?local#k=demo' + (sk ? '&s=codeskipper123' : ''), { waitUntil: 'load' });
  await sleep(3000);
}
const quiJeSuis = p => p.evaluate(() => { const id = localStorage.getItem('ion27:me:demo'), c = (JSON.parse(localStorage.getItem('ion27db:demo')) || {}).crew || {}; return id && c[id] ? c[id].name : ''; });
T('E690', 'Nouveau voyage : le prénom connu n\'est pas redemandé, et un homonyme garde sa fiche', async () => {
  const p = await page(); const autre = { leo: { name: 'Léo', uids: ['autre'] } };
  await nouveauVoyage(p, { nom: 'Ana', sk: true });
  ok(await quiJeSuis(p) === 'Ana' && !await fen(p), 'le créateur n\'est pas inscrit d\'office');
  await nouveauVoyage(p, { nom: 'Ana', google: true, crew: autre });
  ok(await quiJeSuis(p) === 'Ana' && !await fen(p), 'compte connu : pas inscrit d\'office');
  await nouveauVoyage(p, { google: true, connu: 'Bo', crew: autre });
  ok(await quiJeSuis(p) === 'Bo', 'prénom du compte, autre téléphone : ' + await quiJeSuis(p));
  await nouveauVoyage(p, { nom: 'Ana', google: true, crew: { ana: { name: 'Ana', uids: ['autre'] } } });
  ok(!await quiJeSuis(p), 'la fiche d\'un homonyme a été prise');
  await nouveauVoyage(p, { nom: 'Ana', crew: autre });
  ok(!await quiJeSuis(p), 'inscrit sans compte ni création');
  await p.$eval('[data-todo="qui"]', e => e.click()); await sleep(400);
  ok(await fen(p) && await p.$eval('#whoF input', e => e.value) === 'Ana', 'case non remplie');
  /* retiré par le skipper, sur un téléphone qui le connaissait : pas réinscrit */
  await nouveauVoyage(p, { nom: 'Ana', google: true, crew: autre });
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.crew = { leo: d.crew.leo }; localStorage.setItem('ion27db:demo', JSON.stringify(d)); });
  await p.reload({ waitUntil: 'load' }); await sleep(3000);
  ok(!await quiJeSuis(p), 'réinscrit après un retrait');
  /* nouveau lien dont le voyage se vérifie encore (comme sur la vraie base) : reconnu dès la première ouverture */
  await p.evaluate(() => { localStorage.removeItem('ion27:me:demo'); localStorage.setItem('ion27:verif', '1'); localStorage.setItem('ion27:avant', JSON.stringify({ k: null })); });
  await p.reload({ waitUntil: 'load' }); await sleep(3500);
  ok(await quiJeSuis(p) === 'Ana', 'nouveau lien : ' + await quiJeSuis(p));
});
const poOuverte = p => cls(p, '#porte', 'on');
const poIci = p => txt(p, '#porte .popage.ici'), poBas = p => txt(p, '#porte > .pob');
const poNum = p => p.$eval('#porte .pobarres', e => e.getAttribute('aria-label'));
/* le doigt : appui sur un élément, glissement de dx, relâchement, puis le clic que le navigateur enverrait */
const poDoigt = async (p, sel, dx) => { await p.$eval(sel, async (e, dx) => { const ev = (t, x) => e.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: 300, pointerId: 7, bubbles: true }));
  ev('pointerdown', 200); ev('pointermove', 200 + dx / 2); ev('pointermove', 200 + dx); await new Promise(r => setTimeout(r, 30)); ev('pointerup', 200 + dx); e.click(); }, dx); await sleep(700); };
T('E5351', 'Entrée par le lien (#535) : pleine page tout de suite, sans nom de voyage ; quatre pages qui suivent le doigt, l\'invitation, puis le prénom (#546)', async () => {
  const p = await page(); await porteOuvre(p, { porte: 'on', wait: 400 });
  ok(await poOuverte(p), 'pas de première page tout de suite');
  const t1 = await txt(p, '#porte'); ok(/Kairos/.test(t1) && !/Le bon moment/.test(t1) && !/Ionienne|Lagoon|catamaran/i.test(t1), 'page 1 : ' + t1);
  /* #537 : le mot dessiné est caché au lecteur d'écran, qui lit « Kairos » ; soleil à la place du « o » */
  ok(await p.$eval('#porte h2', h => h.querySelector('.polu').textContent === 'Kairos' && h.querySelector('.pocles').getAttribute('aria-hidden') === 'true' && !!h.querySelector('[data-soleil]')), 'mot dessiné');
  ok(await p.evaluate(async () => (await document.fonts.load('20px KairosDidot', 'κairos')).length > 0), 'police absente');
  await shot(p, 'E5351-page1');
  /* #546 : la page suit le doigt pendant le geste, même parti d'un bouton, qui ne se déclenche pas */
  ok(await p.$eval('#porte > .pob [data-po="suite"]', e => { const ev = (t, x) => e.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: 300, pointerId: 3, bubbles: true }));
    ev('pointerdown', 200); ev('pointermove', 140); const d = document.querySelector('#porte .popage').style.transform; ev('pointermove', 200); ev('pointerup', 200); return /-60(\.\d+)?px/.test(d); }), 'la page ne suit pas le doigt');
  await sleep(600); ok(await poNum(p) === 'Page 1 sur 4', 'un geste annulé a changé de page');
  await poDoigt(p, '#porte > .pob [data-po="suite"]', -150); ok(await poNum(p) === 'Page 2 sur 4', 'glisser depuis le bouton : ' + await poNum(p));
  const t2 = await poIci(p); ok(/Avant et à bord/.test(t2) && /Des jeux/.test(t2) && !/Le bon moment/.test(t2), 'page 2 : ' + t2); await shot(p, 'E5351-page2');
  await poDoigt(p, '#porte .popage.ici', 150); ok(await poNum(p) === 'Page 1 sur 4', 'glisser en arrière');
  await po(p, 'suite'); await sleep(500); await po(p, 'suite'); await sleep(500);
  ok(/les voyages restent/.test(await poIci(p)), 'page 3 : ' + await poIci(p)); await shot(p, 'E5351-page3');
  await po(p, 'retour'); await sleep(500); await po(p, 'passer'); await sleep(1500);
  const t4 = await poIci(p); ok(/Ton invitation est reconnue/.test(t4) && /compte Google/.test(t4) && /Le skipper voit ton adresse/.test(t4), 'page 4 : ' + t4);
  ok(/S’inscrire avec Google/.test(await poBas(p)) && /Voir la démo/.test(await poBas(p)), 'boutons : ' + await poBas(p));
  ok(await vis(p, '#urgTop'), '« Urgences » caché'); await shot(p, 'E5351-page4');
  /* #535 : pendant les échanges avec la base, le bouton dit que ça travaille */
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.porte.lent = 1200; localStorage.setItem('ion27db:demo', JSON.stringify(d)); });
  await po(p, 'google'); await sleep(500);
  ok(await p.$eval('#porte [data-po="google"]', b => b.disabled && /Connexion en cours/.test(b.textContent)), 'attente muette');
  await sleep(4000);
  ok(!(await poOuverte(p)), 'la porte reste fermée après Google');
  ok(await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('ion27db:demo')).porte.membres).length === 1), 'pas inscrit');
  ok((await p.$eval('#whoF input', e => e.value).catch(() => null)) === 'Camille', 'prénom non prérempli');
  await p.$eval('#whoF', f => f.requestSubmit()); await sleep(600);
  ok(await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('ion27db:demo')).porte.membres)[0].n === 'Camille'), '« Sans prénom » dans la liste');
  await shot(p, 'E5351-prenom');
  /* compte déjà connu : l'appli se recharge après Google, et l'attente tient jusqu'à l'entrée */
  await porteOuvre(p, { porte: 'on' });
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.porte.lent = 3000; localStorage.setItem('ion27db:demo', JSON.stringify(d)); localStorage.setItem('ion27:gg', '1'); sessionStorage.setItem('ion27:porte-attente', '1'); });
  await p.reload({ waitUntil: 'load' }); await sleep(1500);
  ok(await p.$eval('#porte [data-po="google"]', b => b.disabled && /Connexion en cours/.test(b.textContent)), 'après rechargement, attente effacée : ' + await txt(p, '#porte'));
  await sleep(5000); ok(!(await poOuverte(p)), 'pas entré après le rechargement');
  return p;
});
T('E5352', 'Entrée par le lien (#535) : lien coupé, puis adresse retirée : message clair, rien n\'est inscrit', async () => {
  const p = await page(); await porteOuvre(p, { porte: 'on', code: 'neuf' });
  await po(p, 'passer'); await sleep(600); await po(p, 'google'); await sleep(1500);
  ok(await poOuverte(p) && /plus valable/.test(await txt(p, '#porte')), 'lien coupé : ' + await txt(p, '#porte'));
  ok(await has(p, '#porte .pocolle input'), 'lien coupé : pas de champ pour le nouveau');
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.porte.bannis['camille@example.com'] = { a: 'camille@example.com' }; localStorage.setItem('ion27db:demo', JSON.stringify(d)); });
  await p.reload({ waitUntil: 'load' }); await sleep(2500);
  ok(await poOuverte(p) && /ne t'est pas ouvert/.test(await txt(p, '#porte')), 'retiré : ' + await txt(p, '#porte'));
  ok(await p.evaluate(() => !Object.keys(JSON.parse(localStorage.getItem('ion27db:demo')).porte.membres).length), 'un retiré s\'est inscrit'); return p;
});
T('E5353', 'Entrée par le lien (#535) : déjà dans l\'équipage, on se connecte une fois ; porte « off » : rien n\'est demandé', async () => {
  const p = await page(); await porteOuvre(p, { porte: 'on', me: 'paul' });
  ok(await poOuverte(p) && /compte Google/.test(await poIci(p)) && /Continuer avec Google/.test(await poBas(p)), 'pas de demande de connexion : ' + await txt(p, '#porte'));
  await poDoigt(p, '#porte .popage.ici', 150); ok(!(await has(p, '#porte .popage[data-p="3"]')), 'déjà à bord : d\'autres pages');
  await po(p, 'google'); await sleep(3500);
  ok(!(await poOuverte(p)), 'reste fermée'); ok(await p.evaluate(() => localStorage.getItem('ion27:me:demo') === 'paul'), 'prénom perdu');
  await porteOuvre(p, { porte: 'off', me: 'paul' }); ok(!(await poOuverte(p)), 'porte off : demande quand même');
  return p;
});
T('E5355', 'Entrée par le lien (#535) : porte éteinte ou pas posée, la présentation reste (trois pages), « Commencer » entre, sans l\'ancienne en quatre écrans', async () => {
  const p = await page();
  for (const porte of [null, 'off']) {
    await porteOuvre(p, { porte, wait: 4500 });
    ok(await poOuverte(p) && /Kairos/.test(await txt(p, '#porte')) && !/Se connecter/.test(await txt(p, '#porte')), porte + ' : première page retirée ou demande de Google : ' + await txt(p, '#porte'));
    ok(!(await vis(p, '#presS')), porte + ' : ancienne présentation');
    await po(p, 'suite'); await sleep(500); await po(p, 'suite'); await sleep(500);
    ok(await poNum(p) === 'Page 3 sur 3' && /Commencer/.test(await poBas(p)) && !/Google/.test(await txt(p, '#porte')), porte + ' : troisième page : ' + await txt(p, '#porte'));
    await po(p, 'fin'); await sleep(4000);
    ok(!(await poOuverte(p)) && !(await vis(p, '#presS')), porte + ' : on reste dehors, ou l\'ancienne présentation revient');
  }
  /* « Urgences » pendant la présentation : l'ancienne fenêtre n'en profite pas pour s'ouvrir derrière */
  for (const porte of ['off', 'on']) {
    await porteOuvre(p, { porte, wait: 1500 }); await po(p, 'suite');
    await p.$eval('#urgTop', e => e.click()); await sleep(5000);
    ok(!(await p.$eval('#whoM', e => e.classList.contains('on'))), porte + ' : ancienne présentation pendant « Urgences »');
  }
  return p;
});
/* aucun voyage sur ce téléphone : adresse sans clé, ou celle qu'on donne */
async function sansLienOuvre(p, { hash = '', avant = {}, wait = 1500 } = {}) {
  await p.goto('about:blank'); await p.goto(BASE + '/index.html?local#k=none', { waitUntil: 'load' });
  await p.evaluate(a => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('ion27:porte-essai', '1'); for (const k in a) localStorage.setItem(k, a[k]); }, avant);
  await p.goto('about:blank'); await p.goto(BASE + '/index.html?local' + hash, { waitUntil: 'load' }); await sleep(wait);
}
T('E5461', 'Première ouverture sans lien (#546) : trois chemins, « Plus tard » mène à l\'accueil, et l\'intro ne revient pas', async () => {
  const p = await page(); await sansLienOuvre(p);
  ok(await poOuverte(p) && await poNum(p) === 'Page 1 sur 4', 'pas d\'intro sans lien');
  await po(p, 'passer'); await sleep(700);
  const t = await poIci(p); ok(/Rejoindre le voyage d’un ami/.test(t) && /Revoir un ancien voyage/.test(t) && /Voir la démo/.test(t) && !/invitation est/.test(t), 'entrée sans lien : ' + t);
  await shot(p, 'E5461-sans-lien');
  await po(p, 'coller'); await p.type('#porte .pocolle input', 'bonjour'); await p.$eval('#porte .pocolle', f => f.requestSubmit()); await sleep(600);
  ok(await poOuverte(p) && await poNum(p) === 'Page 4 sur 4', 'un faux lien fait quitter l\'entrée');
  await po(p, 'plustard'); await sleep(600); ok(!(await poOuverte(p)) && !(await vis(p, '#presS')), '« Plus tard » ne mène pas à l\'accueil');
  await p.reload({ waitUntil: 'load' }); await sleep(2000); ok(!(await poOuverte(p)), 'l\'intro revient');
  /* « Revoir » ouvre « Mes voyages », sans demander de prénom */
  await sansLienOuvre(p); await po(p, 'passer'); await sleep(600); await po(p, 'revoir'); await sleep(1200);
  ok(!(await poOuverte(p)) && await cls(p, '#vyP', 'on') && !(await cls(p, '#whoM', 'on')), '« Revoir » n\'ouvre pas « Mes voyages »');
  return p;
});
T('E5462', 'Sans lien (#546) : coller un lien rouvre sur l\'invitation ; ni intro pour un lien de voyage passé ou qui a déjà un voyage', async () => {
  const p = await page(); await sansLienOuvre(p, { avant: { 'ion27db:demo': JSON.stringify({ porte: { etat: 'on', code: '', membres: {}, bannis: {} } }) } });
  await po(p, 'passer'); await sleep(600); await po(p, 'coller');
  await p.type('#porte .pocolle input', BASE + '/index.html#k=demo'); await p.$eval('#porte .pocolle', f => f.requestSubmit()); await sleep(3000);
  ok(await poOuverte(p) && await poNum(p) === 'Page 4 sur 4' && /Ton invitation est reconnue/.test(await poIci(p)) && /avec Google/.test(await poBas(p)), 'après le lien collé : ' + await txt(p, '#porte'));
  for (const o of [{ hash: '#voy?v=abc123' }, { avant: { 'ion27:vyc': 'u1' } }, { avant: { 'ion27:pres:sans': '1' } }]) {
    await sansLienOuvre(p, o); ok(!(await poOuverte(p)), 'intro affichée : ' + JSON.stringify(o)); }
  return p;
});
T('E5463', 'Intro (#546) : porte sans réponse, le bouton Google reste utilisable ; animations réduites, le changement est immédiat', async () => {
  const p = await page(); await porteOuvre(p, { porte: 'inconnue', wait: 100 });
  /* droit sur la dernière page, comme au retour d'un lien collé : la réponse arrive après le premier dessin */
  await p.evaluate(() => sessionStorage.setItem('ion27:porte-entree', '1')); await p.reload({ waitUntil: 'load' }); await sleep(2500);
  ok(await poNum(p) === 'Page 4 sur 4' && await p.$eval('#porte [data-po="google"]', b => !b.disabled), 'bouton bloqué : ' + await poBas(p));
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await porteOuvre(p, { porte: 'on' });
  ok(await p.evaluate(() => { document.querySelector('#porte > .pob [data-po="suite"]').click();
    const P = document.querySelectorAll('#porte .popage'); return /translateX\(0px\)/.test(P[1].style.transform) && ![...P].some(x => [...x.querySelectorAll('li,.popar')].some(e => e.style.transform)); }), 'quelque chose bouge encore');
  return p;
});
/* lancement neuf de l'appli : la marque « déjà ouverte » de l'onglet est effacée */
async function lance(p, o = {}) { await porteOuvre(p, { ...o, wait: 100 }); await p.evaluate(() => sessionStorage.clear()); await p.reload({ waitUntil: 'load' }); await sleep(1500); }
const ouv = p => has(p, '#ouv'), ouvB = p => p.$eval('#ouv .btn', b => (b.disabled ? '(grisé) ' : '') + b.textContent);
T('E5451', 'Intro sur grand écran (#545) : l\'appli dans un cadre à côté du texte, sans le couvrir ; téléphone et tablette debout inchangés', async () => {
  const p = await page(); const cadre = () => p.evaluate(() => { const c = document.querySelector('#porte .pocadre'), r = c.getBoundingClientRect(), s = getComputedStyle(c);
    return { vu: s.display !== 'none' && +s.opacity > .9, g: r.left, d: r.right, b: r.bottom, texte: Math.max(...[...document.querySelectorAll('#porte .popage.ici h2, #porte .popage.ici li b')].map(e => { const x = document.createRange(); x.selectNodeContents(e); return x.getBoundingClientRect().right; })), l: innerWidth, h: innerHeight }; });
  const bouton = () => p.$eval('#porte > .pob .btn', b => { const r = b.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === b && r.bottom <= innerHeight; });
  for (const [width, height] of [[1180, 820], [1366, 768], [1024, 768]]) {
    await p.setViewport({ width, height, isMobile: true, hasTouch: true }); await lance(p, { porte: 'on' });
    ok(await vis(p, '#ouv .btn'), width + ' : « Entrer » absent'); await p.$eval('#ouv .btn', e => e.click()); await sleep(300);
    ok(await bouton(), width + ' : bouton de la page 1 couvert'); await po(p, 'suite'); await sleep(900);
    const c = await cadre(); ok(c.vu && c.g > c.texte && c.d <= c.l && c.b < c.h, width + ' page 2 : ' + JSON.stringify(c)); ok(await bouton(), width + ' : bouton de la page 2 couvert');
    await shot(p, 'E5451-' + width);
    await po(p, 'suite'); await sleep(900); const d = await cadre(); ok(d.vu && d.g > d.texte, width + ' page 3 : ' + JSON.stringify(d));
    await po(p, 'suite'); await sleep(900); ok(!(await cadre()).vu && await bouton() && await vis(p, '#urgTop'), width + ' page 4');
  }
  /* sans lien : les trois chemins à droite, aucun sous un autre */
  await p.setViewport({ width: 1180, height: 820, isMobile: true, hasTouch: true }); await sansLienOuvre(p); await p.$eval('#ouv .btn', e => e.click()).catch(() => {}); await po(p, 'passer'); await sleep(900);
  ok(await p.evaluate(() => [...document.querySelectorAll('#porte .popage.ici .pochoix')].every(b => { const r = b.getBoundingClientRect(); return r.left > innerWidth * .4 && b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); })), 'trois chemins mal placés');
  for (const [width, height] of [[390, 844], [820, 1180], [932, 430]]) {
    await p.setViewport({ width, height, isMobile: true, hasTouch: true }); await lance(p, { porte: 'on' }); await p.$eval('#ouv .btn', e => e.click()).catch(() => {});
    ok(await p.$eval('#porte .pocadre', e => getComputedStyle(e).display === 'none'), width + 'x' + height + ' : le grand décor s\'affiche');
  }
  /* petit écran d'ordinateur : aucun texte sous le bouton (pages 2 et 3) ni le soleil devant le mot */
  for (const [width, height] of [[1000, 600], [1280, 640]]) {
    await p.setViewport({ width, height, isMobile: true, hasTouch: true }); await lance(p, { porte: 'on' });
    ok(await p.evaluate(() => [...document.querySelectorAll('#ouv .pocles span, #ouv .pocit')].every(e => { const r = e.getBoundingClientRect(); return !r.width || e.closest('#ouv').contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); })
      && getComputedStyle(document.querySelector('#ouv .pomot')).zIndex === '3'), width + ' : mot couvert');
    await p.$eval('#ouv .btn', e => e.click()); await sleep(300);
    for (const n of [2, 3]) { await po(p, 'suite'); await sleep(900);
      const m = await p.evaluate(() => ({ texte: Math.max(...[...document.querySelectorAll('#porte .popage.ici li span, #porte .popage.ici .ponote')].map(e => e.getBoundingClientRect().bottom)), bouton: document.querySelector('#porte > .pob .btn').getBoundingClientRect().top }));
      ok(m.texte <= m.bouton, width + 'x' + height + ' page ' + n + ' : texte sous le bouton ' + JSON.stringify(m)); }
  }
  /* tournée debout au milieu de l'intro : le bateau reprend sa taille */
  await p.setViewport({ width: 1180, height: 820, isMobile: true, hasTouch: true }); await lance(p, { porte: 'on' }); await p.$eval('#ouv .btn', e => e.click()); await sleep(300); await po(p, 'suite'); await sleep(900);
  await p.setViewport({ width: 820, height: 1180, isMobile: true, hasTouch: true }); await sleep(600);
  ok(await p.$eval('#porte .pobateau', b => !b.style.width && b.getBoundingClientRect().width < 110), 'bateau géant après rotation');
  return p;
});
/* la navigation sans onglets (#545) : tout se touche pour de vrai */
const toucher = async (p, s) => { await p.click(s); await sleep(600); };
const entre = async p => { await p.evaluate(() => ['whoM', 'nvM', 'instM'].forEach(i => document.getElementById(i).classList.remove('on'))); await sleep(200); };
const dites = p => p.evaluate(() => ({ retour: [...document.querySelectorAll('#inX, #crX')].filter(b => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden').map(b => b.textContent).join(),
  page: document.querySelector('#infoP.on') ? document.querySelector('#infoP .ipane.on').dataset.p : document.querySelector('#crewP.on') ? 'équipage' : '', liste: [...document.querySelectorAll('#rubP.on [data-page]')].map(b => b.dataset.page).join() }));
T('E5455', 'Navigation au téléphone (#545) : chaque page en deux touchers depuis l\'accueil, sans onglets ; le retour dit où il mène ; visiteur ; saisie gardée', async () => {
  const p = await page(); await p.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { me: 'lea', db: { crew: { lea: { name: 'Léa' } } }, essai: true }); await entre(p);
  const rubriquesDe = async q => { ok((await q.$$eval('#todoH [data-todo]', a => a.map(e => e.dataset.todo).filter(k => k !== 'vu').join())) === 'prep', 'accueil : plus que « Me préparer »');
    await toucher(q, '#todoH [data-todo="prep"]'); return q.$$eval('#rubB [data-rub]', a => a.map(e => e.dataset.rub)); };
  const rubs = await rubriquesDe(p); ok(!rubs.includes('quiz') && (await txt(p, '#rubX')) === '‹ Accueil', 'Me préparer : ' + rubs);
  const vues = [];
  for (const k of rubs) {
    await toucher(p, '#rubB [data-rub="' + k + '"]');
    const d = await dites(p), pages = d.liste ? d.liste.split(',') : [];
    if (!pages.length) { ok(d.page && d.retour === '‹ Me préparer', k + ' : ' + JSON.stringify(d)); vues.push(k); await toucher(p, d.page === 'équipage' ? '#crX' : '#inX'); }
    for (const id of pages) {
      ok(await p.$eval('#rubB [data-page="' + id + '"]', e => e.getBoundingClientRect().height >= 44), id + ' : entrée trop petite');
      await toucher(p, '#rubB [data-page="' + id + '"]'); const e = await dites(p);
      ok(e.page && /^‹ (?!Accueil|Programme)/.test(e.retour), id + ' : ' + JSON.stringify(e)); vues.push(id);
      ok(!(await vis(p, '#itabs')) && !(await vis(p, '#crT')) && !(await vis(p, '#secP .stabs')), id + ' : des onglets restent');
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id + ' : déborde');
      await toucher(p, e.page === 'équipage' ? '#crX' : '#inX'); ok((await dites(p)).liste, id + ' : le retour ne revient pas à la liste');
    }
    if (pages.length) { ok((await txt(p, '#rubX')) === '‹ Me préparer', k + ' : retour ' + await txt(p, '#rubX')); await toucher(p, '#rubX'); }
    ok(await has(p, '#rubB [data-rub="' + k + '"]'), k + ' : pas revenu à « Me préparer »');
  }
  await toucher(p, '#rubX'); ok(!(await cls(p, '#splash', 'off')), 'pas revenu à l\'accueil');
  /* les jeux (#586) : deux touchers par l'onglet */
  await toucher(p, '#goJeux');
  for (const id of ['jeux', 'manoeuvre', 'noeuds', 'classement', 'badges']) { await toucher(p, '#rubB [data-page="' + id + '"]'); const e = await dites(p); ok(e.page && e.retour === '‹ Jeux', id + ' : ' + JSON.stringify(e)); vues.push(id); await toucher(p, '#crX'); }
  /* « retour » depuis la fiche d'une série : le grand quiz, puis Jeux, puis l'accueil */
  await toucher(p, '#rubB [data-page="jeux"]'); await p.$eval('#crB details.qfam', d => { d.open = true; }); await p.$eval('#crB [data-rub]', e => e.click()); await sleep(700);
  /* le bouton à l'écran fait comme celui du téléphone */
  ok((await txt(p, '#crX')) === '‹ Le grand quiz', 'retour de la série : ' + await txt(p, '#crX')); await toucher(p, '#crX'); ok(await has(p, '#crB details.qfam') && (await txt(p, '#crX')) === '‹ Jeux', 'bouton : pas la liste du grand quiz');
  await p.$eval('#crB details.qfam', d => { d.open = true; }); await p.$eval('#crB [data-rub]', e => e.click()); await sleep(700);
  /* la série jouée jusqu'au résultat : on est revenu à la liste, le bouton mène à Jeux (#586) */
  await p.$eval('#crB [data-play]', e => e.click()); await sleep(800);
  /* une mauvaise réponse garde la même question : on prend le premier choix pas encore essayé */
  for (let i = 0; i < 60 && await has(p, '#crB [data-k]'); i++) { await p.evaluate(() => { const n = document.querySelector('#crB [data-next]'), k = document.querySelector('#crB [data-k]:not([disabled])'); (n || k).click(); }); await sleep(900); }
  ok(!(await has(p, '#crB [data-k]')) && await has(p, '#crB details.qfam') && (await txt(p, '#crX')) === '‹ Jeux', 'série finie : ' + await txt(p, '#crX') + ' | ' + (await txt(p, '#crB')).slice(0, 300));
  await p.$eval('#crB details.qfam', d => { d.open = true; }); await p.$$eval('#crB [data-rub]', l => l[1].click()); await sleep(900);
  await p.evaluate(() => history.back()); await sleep(800); ok(await has(p, '#crB details.qfam') && await cls(p, '#crewP', 'on'), 'retour : pas la liste du grand quiz');
  await p.evaluate(() => history.back()); await sleep(800); ok(!(await cls(p, '#crewP', 'on')) && await has(p, '#rubB [data-page="badges"]'), 'retour : pas la liste des jeux');
  await p.evaluate(() => history.back()); await sleep(900); ok(!(await cls(p, '#splash', 'off')), 'retour : pas l\'accueil');
  ok(vues.length >= 17, 'pages atteintes : ' + vues.join());
  /* « retour » d'Android : page, puis liste, puis accueil */
  await rub(p, 'secu'); await toucher(p, '#rubB [data-page="vhf"]');
  await p.evaluate(() => history.back()); await sleep(700); ok((await dites(p)).liste.includes('vhf') && !(await dites(p)).page, 'retour 1');
  await p.evaluate(() => history.back()); await sleep(900); ok(await has(p, '#rubB [data-rub="secu"]'), 'retour 1 bis : pas « Me préparer »');
  await p.evaluate(() => history.back()); await sleep(900); ok(!(await cls(p, '#splash', 'off')), 'retour 2');
  /* une saisie entamée se confirme avant de partir */
  let n = 0; p.removeAllListeners('dialog'); p.on('dialog', d => { n++; d.dismiss(); });
  await rub(p, 'sac'); await toucher(p, '#rubB [data-page="apporte"]'); await p.type('#crB form[data-f="bring"] input', 'enceinte'); await p.$eval('#crB form[data-f="bring"] input', e => e.blur()); await sleep(200);
  await toucher(p, '#crX'); ok(n === 1 && (await dites(p)).page === 'équipage', 'saisie perdue sans demander : ' + n);
  /* le programme garde son retour et « Liste / Carte », sans onglets */
  p.removeAllListeners('dialog'); p.on('dialog', d => d.accept()); await toucher(p, '#crX'); await toucher(p, '#rubX'); await toucher(p, '#rubX'); await toucher(p, '#goB');
  ok(await vis(p, '#navAcc') && await vis(p, '#vueB') && !(await vis(p, '#goCrew')) && !(await vis(p, '#urgTop')), 'barre du programme');
  /* visiteur : rien de fermé */
  const q = await page(); await open(q, { hash: 'v=demo', wait: 2000 }); await entre(q);
  const vues2 = [];
  ok(!(await vis(q, '#goJeux')), 'visiteur : onglet Jeux');
  for (const k of await rubriquesDe(q)) {
    await toucher(q, '#rubB [data-rub="' + k + '"]'); const d = await dites(q);
    if (d.liste) { vues2.push(...d.liste.split(',')); await toucher(q, '#rubX'); } else { vues2.push(d.page); await toucher(q, d.page === 'équipage' ? '#crX' : '#inX'); }
  }
  ok(vues2.length && !vues2.some(x => ['équipage', 'budget', 'resas', 'carnet', 'apporte', 'jeux', 'nbateau', 'crew', 'idees'].includes(x)), 'visiteur : ' + vues2.join());
  await q.ctx.close();
  return p;
});
T('E5456', 'Navigation en grand écran (#545) : menu à gauche, sous-menu, la page à côté sans fenêtre ; la carte reste avec le programme ; rotation', async () => {
  const p = await page(); await p.setViewport({ width: 1180, height: 820, isMobile: true, hasTouch: true }); await open(p, { me: 'lea', db: { crew: { lea: { name: 'Léa' } } }, essai: true }); await entre(p);
  /* « Me préparer » en large : la première rubrique, le menu à gauche, sans les jeux */
  await toucher(p, '#todoH [data-todo="prep"]'); ok(await cls(p, '#infoP', 'on') && !(await has(p, '#rubB [data-rub="quiz"]')) && await has(p, '#rubB [data-rub="vols"]'), 'Me préparer en large');
  /* l'onglet Jeux a son menu, et la page suit la rotation */
  await toucher(p, '#goJeux'); ok(await cls(p, '#crewP', 'on') && (await p.$$eval('#rubB [data-page]', l => l.map(e => e.dataset.page).join())) === 'jeux,manoeuvre,noeuds,classement,badges', 'menu des jeux');
  await toucher(p, '#rubB [data-page="classement"]'); ok(await cls(p, '#goJeux', 'on') && await cls(p, '#rubB [data-page="classement"]', 'on'), 'classement pas surligné'); await shot(p, 'E5456-jeux');
  await p.setViewport({ width: 820, height: 1180, isMobile: true, hasTouch: true }); await sleep(900); ok((await dites(p)).retour === '‹ Jeux' && /Classement/.test(await txt(p, '#crB h2')), 'debout : ' + JSON.stringify(await dites(p)));
  await p.setViewport({ width: 1180, height: 820, isMobile: true, hasTouch: true }); await sleep(900); ok(await cls(p, '#rubB [data-page="classement"]', 'on'), 'recouchée sur les jeux');
  /* debout, « Me préparer » puis une rubrique à une page ; couché puis redressé : le retour la retrouve */
  await p.setViewport({ width: 820, height: 1180, isMobile: true, hasTouch: true }); await sleep(600); await toucher(p, '#goAcc'); await rub(p, 'bateau'); await sleep(300);
  await p.setViewport({ width: 1180, height: 820, isMobile: true, hasTouch: true }); await sleep(900); await p.setViewport({ width: 820, height: 1180, isMobile: true, hasTouch: true }); await sleep(900);
  ok((await dites(p)).retour === '‹ Me préparer', 'rotation aller-retour : ' + JSON.stringify(await dites(p))); await toucher(p, '#inX'); ok(await has(p, '#rubB [data-rub="bateau"]'), '« Me préparer » perdu en tournant');
  await p.setViewport({ width: 1180, height: 820, isMobile: true, hasTouch: true }); await sleep(900);
  /* le menu skipper ouvert depuis « Me préparer » reste ouvert quand on tourne la tablette */
  const k = await page(); await k.setViewport({ width: 820, height: 1180, isMobile: true, hasTouch: true }); await open(k, { me: 'fran', sk: true, essai: true, db: { crew: { fran: { name: 'Skip' } } } }); await entre(k);
  await rub(k, 'crew'); await k.$eval('#crB [data-a="skMenu"]', e => e.click()); await sleep(700);
  await k.setViewport({ width: 1180, height: 820, isMobile: true, hasTouch: true }); await sleep(900);
  ok(await k.$eval('#crewP', e => e.classList.contains('on') && !!e.querySelector('[data-skr]')), 'menu skipper fermé par la rotation');
  await k.ctx.close();
  await toucher(p, '#goAcc'); await toucher(p, '#goB');
  const boite = s => p.$eval(s, e => { const r = e.getBoundingClientRect(); return { g: Math.round(r.left), d: Math.round(r.right) }; });
  const a = await boite('#rubP'), m = await boite('#app');
  ok(a.g === 104 && a.d === 324 && m.g === 324 && await vis(p, '#map') && await vis(p, '#cards') && await vis(p, '#urgTop'), 'programme : ' + JSON.stringify([a, m]));
  ok(await p.evaluate(() => getComputedStyle(document.body, '::after').content) === 'none', 'fond de la barre du bas sur grand écran (#541)');
  await toucher(p, '#rubB [data-rub="vols"]');
  ok((await boite('#infoP')).g === 324 && !(await vis(p, '#scrim')) && !(await vis(p, '#inX')), 'la page n\'est pas à côté du menu');
  for (const r of ['abord', 'secu']) { await toucher(p, '#rubB [data-rub="' + r + '"]'); const ids = await p.$$eval('#rubB .navs [data-page]', l => l.map(e => e.dataset.page));
    for (const id of ids) { await toucher(p, '#rubB [data-page="' + id + '"]'); ok(await cls(p, '#rubB [data-page="' + id + '"]', 'on'), id + ' : pas surlignée'); } }
  await toucher(p, '#rubB [data-rub="idees"]'); ok(await cls(p, '#crewP', 'on') && !(await cls(p, '#infoP', 'on')), 'idées');
  await toucher(p, '#rubB [data-page="programme"]'); ok(!(await cls(p, '#crewP', 'on')) && await vis(p, '#map'), 'retour au programme');
  /* tablette tournée : la page reste, le menu se range */
  await toucher(p, '#rubB [data-rub="bateau"]');
  await p.setViewport({ width: 820, height: 1180, isMobile: true, hasTouch: true }); await sleep(900);
  ok(await cls(p, '#infoP', 'on') && !(await vis(p, '#rubP')) && await vis(p, '#inX'), 'debout : ' + JSON.stringify(await dites(p)));
  await p.setViewport({ width: 1180, height: 820, isMobile: true, hasTouch: true }); await sleep(900);
  ok(await vis(p, '#rubP') && (await boite('#infoP')).g === 324, 'recouchée');
  /* « Urgences » par-dessus une saisie : rien n'est perdu, et on y revient */
  await toucher(p, '#rubB [data-rub="sac"]'); await toucher(p, '#rubB [data-page="apporte"]'); await p.type('#crB form[data-f="bring"] input', 'enceinte');
  await toucher(p, '#urgTop'); ok((await dites(p)).retour === '‹ Qui apporte', 'urgences sur une saisie : ' + JSON.stringify(await dites(p)));
  await toucher(p, '#inX'); ok(await p.$eval('#crB form[data-f="bring"] input', e => e.value) === 'enceinte', 'saisie perdue');
  await p.$eval('#crB form[data-f="bring"]', f => f.reset());
  /* depuis l'accueil, « retour » y ramène ; la rubrique suit la rotation */
  await toucher(p, '#goAcc'); await toucher(p, '#todoH [data-todo="prep"]'); await p.evaluate(() => history.back()); await sleep(900); ok(!(await cls(p, '#splash', 'off')), 'retour vers l\'accueil');
  await toucher(p, '#goB'); await toucher(p, '#rubB [data-rub="secu"]'); await toucher(p, '#rubB [data-page="vhf"]');
  await p.setViewport({ width: 820, height: 1180, isMobile: true, hasTouch: true }); await sleep(900); ok((await dites(p)).retour === '‹ Sécurité', 'rubrique perdue en tournant : ' + JSON.stringify(await dites(p)));
  await toucher(p, '#inX'); ok((await dites(p)).liste.includes('vhf'), 'liste');
  await p.setViewport({ width: 1180, height: 820, isMobile: true, hasTouch: true }); await sleep(900);
  /* pas encore entré (#535) : pas de « Programme » dans le menu */
  const q = await page(); await q.setViewport({ width: 1180, height: 820, isMobile: true, hasTouch: true }); await q.goto(BASE + '/index.html?local', { waitUntil: 'load' }); await q.evaluate(() => localStorage.clear()); await q.reload({ waitUntil: 'load' }); await sleep(2500); await entre(q);
  ok(await cls(q, 'html', 'accR'), 'pas l\'accueil sans voyage'); await toucher(q, '#urgTop');
  ok(await q.$$eval('#rubB [data-page="programme"], #rubB [data-rub]', l => l.map(e => e.dataset.rub || e.dataset.page).join()) === 'secu', 'menu ouvert à qui n\'est pas entré');
  await q.ctx.close();
  await toucher(p, '#goAcc'); ok(!(await vis(p, '#rubP')) && !(await cls(p, '#splash', 'off')), 'accueil');
  return p;
});
T('E5481', 'Page d\'ouverture (#548) : « Entrer » quand tout est chargé ; hors ligne ; « Urgences » ; une fois par lancement', async () => {
  const p = await page(); await lance(p, { porte: 'off', me: 'paul' });
  ok(await ouv(p) && /Kairos/.test(await txt(p, '#ouv')) && await vis(p, '#urgTop'), 'pas de page d\'ouverture');
  /* les deux citations et rien d'autre (31/12), à la taille des petits téléphones comprise, sans passer sous le bouton */
  for (const [width, height] of [[390, 844], [320, 568], [932, 430], [667, 375], [568, 320]]) {
    await p.setViewport({ width, height, isMobile: true, hasTouch: true }); await sleep(300);
    const c = await p.evaluate(() => { const q = [...document.querySelectorAll('#ouv .pocit')], b = document.querySelector('#ouv .btn').getBoundingClientRect();
      return { n: q.length, t: q.map(e => e.textContent).join(' '), vues: q.every(e => { const r = e.getBoundingClientRect(); return r.height > 0 && r.bottom <= b.top; }) }; });
    ok(c.n === 2 && c.vues && /Hippocrate/.test(c.t) && /Tesson/.test(c.t) && !/opportun|qu.il fait/.test(await txt(p, '#ouv')), width + 'x' + height + ' : ' + JSON.stringify(c)); }
  /* téléphone neuf sans réseau : le message reste lisible, devant la mer et au-dessus du bouton */
  await lance(p, { porte: 'on' }); await p.setOfflineMode(true); await sleep(500);
  for (const [width, height] of [[320, 568], [667, 375], [568, 320]]) {
    await p.setViewport({ width, height, isMobile: true, hasTouch: true }); await sleep(300);
    ok(await p.evaluate(() => { const m = document.querySelector('#ouv .poveille'), r = m.getBoundingClientRect(), b = document.querySelector('#ouv .btn').getBoundingClientRect();
      return /bon réseau/.test(m.textContent) && r.bottom <= b.top && document.elementFromPoint(r.left + r.width / 2, r.bottom - 4) === m; }), width + 'x' + height + ' hors ligne : message caché'); }
  await p.setOfflineMode(false); await lance(p, { porte: 'off', me: 'paul' });
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  ok(await ouvB(p) === 'Entrer', 'bouton : ' + await ouvB(p)); await shot(p, 'E5481-ouverture');
  await sleep(3000); ok(await ouv(p), 'partie sans qu\'on touche');
  await p.$eval('#ouv .btn', e => e.click()); await sleep(600); ok(!(await ouv(p)) && !(await poOuverte(p)), 'à bord : pas sur l\'accueil');
  await p.reload({ waitUntil: 'load' }); await sleep(600); ok(!(await ouv(p)), 'revient après un rechargement');
  /* réseau coupé : on entre quand même ; jamais entré sur ce téléphone : il faut du réseau */
  await lance(p, { porte: 'off', me: 'paul' }); await p.setOfflineMode(true); await sleep(500);
  ok(await ouvB(p) === 'Entrer hors ligne', 'hors ligne : ' + await ouvB(p)); await p.setOfflineMode(false); await sleep(500); ok(await ouvB(p) === 'Entrer', 'réseau revenu : ' + await ouvB(p));
  await lance(p, { porte: 'on' }); await p.setOfflineMode(true); await sleep(500);
  ok(/il faut un bon réseau/.test(await txt(p, '#ouv')) && /Voir la présentation/.test(await ouvB(p)), 'nouveau, hors ligne : ' + await txt(p, '#ouv')); await p.setOfflineMode(false);
  /* « Urgences », puis pas encore inscrit : l'intro est dessous */
  /* un vrai toucher, sur chaque état : un clic par script passerait à travers la page */
  await lance(p, { porte: 'on', me: 'paul' }); await p.click('#urgTop'); await sleep(500); ok(!(await ouv(p)) && await cls(p, '#infoP', 'on'), '« Urgences » recouvert, porte dessous');
  await lance(p, { porte: 'on' }); await p.click('#urgTop'); await sleep(500); ok(!(await ouv(p)) && await cls(p, '#infoP', 'on'), '« Urgences » sans effet');
  await lance(p, { porte: 'on' }); await p.$eval('#ouv .btn', e => e.click()); ok(await poOuverte(p) && await poNum(p) === 'Page 1 sur 4', 'l\'intro ne suit pas');
  return p;
});
T('E5482', 'Page d\'ouverture (#548) : dessinée avant l\'accueil et avant l\'appli ; voilier et vagues animés ; fondu vers l\'accueil', async () => {
  const p = await page(); await porteOuvre(p, { porte: 'off', me: 'paul', wait: 100 });
  /* au moment où l'accueil de départ entre dans la page, que voit-on ? Rien de l'appli n'a encore tourné (APPV). */
  await p.evaluateOnNewDocument(() => { new MutationObserver((_, o) => { if (!document.getElementById('splash')) return; o.disconnect();
    const D = document.getElementById('ouv'); window.PREMIER = { la: !!D && getComputedStyle(D).display !== 'none', appli: !!window.APPV, mot: !!D && /Kairos/.test(D.textContent) && !!D.querySelector('.pobateau') }; }).observe(document, { childList: true, subtree: true }); });
  await p.evaluate(() => sessionStorage.clear()); await p.reload({ waitUntil: 'load' }); await sleep(1500);
  const v = await p.evaluate(() => window.PREMIER);
  ok(v && v.la && v.mot && !v.appli, 'premier affichage : ' + JSON.stringify(v));
  ok(await p.evaluate(() => document.querySelectorAll('#ouv').length === 1), 'page en double');
  const anim = () => p.$$eval('#ouv .pobateau, #ouv .povague', l => l.map(e => getComputedStyle(e).animationName).join());
  ok(await anim() === 'pohoule,pohoule,pohoule,pobob', 'mouvement : ' + await anim());
  /* les photos attendent derrière la page */
  await sleep(6000); ok(await p.$eval('#slides .sl', o => o.classList.contains('on')), 'une photo change derrière la page');
  /* le fondu ne retient pas le doigt : ce qui est dessous répond tout de suite */
  await p.$eval('#ouv .btn', e => e.click());
  ok(await p.evaluate(() => { const D = document.getElementById('ouv'); return !!D && D.inert && getComputedStyle(D).pointerEvents === 'none' && !document.elementFromPoint(innerWidth / 2, innerHeight / 2).closest('#ouv'); }), 'pas de fondu, ou il bloque');
  await sleep(700); ok(!(await ouv(p)), 'la page reste');
  /* pas de page quand elle n'a rien à faire là : déjà ouverte, ou visiteur */
  await p.reload({ waitUntil: 'load' }); await sleep(600); ok(!(await ouv(p)), 'revient au rechargement');
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await p.evaluate(() => sessionStorage.clear()); await p.reload({ waitUntil: 'load' }); await sleep(1500);
  ok(await anim() === 'none,none,none,none', 'bouge malgré « réduire les animations » : ' + await anim());
  await p.$eval('#ouv .btn', e => e.click()); ok(!(await ouv(p)), 'fondu malgré « réduire les animations »');
  /* « Urgences » touché dès qu'il apparaît, avant que l'appli soit lue : il s'ouvre quand même */
  await p.evaluateOnNewDocument(() => { new MutationObserver((_, o) => { const b = document.getElementById('urgTop'); if (!b) return; o.disconnect(); b.click(); }).observe(document, { childList: true, subtree: true }); });
  await p.evaluate(() => sessionStorage.clear()); await p.reload({ waitUntil: 'load' }); await sleep(1500);
  ok(await cls(p, '#infoP', 'on') && !(await ouv(p)), '« Urgences » perdu pendant le chargement');
  /* de même sur un téléphone neuf : l'intro qui arrive après ne recouvre pas les numéros */
  await porteOuvre(p, { porte: 'on', wait: 100 }); await p.evaluate(() => sessionStorage.clear()); await p.reload({ waitUntil: 'load' }); await sleep(2500);
  ok(await cls(p, '#infoP', 'on') && !(await ouv(p)) && !(await poOuverte(p)), 'les numéros sous l\'intro');
  /* grand écran : le voilier reste à sa place à droite, balancement compris */
  const g = await page({ width: 1180, height: 820 }); await porteOuvre(g, { porte: 'off', me: 'paul', wait: 100 }); await g.evaluate(() => sessionStorage.clear()); await g.reload({ waitUntil: 'load' }); await sleep(1500);
  ok(await g.$eval('#ouv .pobateau', e => e.getBoundingClientRect().left > innerWidth / 2), 'voilier resté à gauche');
  return p;
});
T('E5356', 'Pas encore entré (#535) : « Infos » ne montre que « Sécurité » ; à bord, tout revient', async () => {
  const p = await page(), montre = async () => { await p.$eval('#urgTop', e => e.click()); await sleep(700);
    return p.evaluate(() => [...document.querySelectorAll('#itabs [data-ig], #itabs [data-t]')].filter(b => !b.hidden).map(b => b.dataset.ig || b.dataset.t)); };
  /* un téléphone neuf, présentation en cours : « Urgences » n'ouvre pas le reste */
  await porteOuvre(p, { porte: 'on' });
  let v = await montre(); ok(v.join() === 'secu,urg,sec', 'présentation en cours : ' + v);
  /* aucun voyage sur ce téléphone */
  await p.goto('about:blank'); await p.goto(BASE + '/index.html?local', { waitUntil: 'load' }); await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'load' }); await sleep(2500);
  await p.$eval('#whoM', e => e.classList.remove('on')); v = await montre(); ok(v.join() === 'secu,urg,sec', 'sans voyage : ' + v);
  /* à bord : tout est là */
  await porteOuvre(p, { porte: 'off', me: 'paul' });
  v = await montre(); ok(v.includes('depart') && v.includes('abord'), 'à bord : ' + v);
  return p;
});
T('E6360', 'Skipper (#636) : « Nouveau à bord » sur l\'accueil pour un inscrit pas encore vu ; « OK, vu » tient ; « Voir » ouvre « Qui a accès » ; jamais pour un équipier', async () => {
  const p = await page(); await porteOuvre(p, { sk: true, me: 'francois', wait: 1500 });
  await p.evaluate(() => localStorage.setItem('ion27:gg', '1')); await p.reload({ waitUntil: 'load' }); await sleep(3000);
  const arrive = (id, n) => p.evaluate((id, n) => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.porte.membres[id] = { uid: id, a: id + '@example.com', n }; localStorage.setItem('ion27db:demo', JSON.stringify(d)); }, id, n);
  const relance = async () => { await p.reload({ waitUntil: 'load' }); await sleep(3000); };
  ok(!(await has(p, '#newsS .neuf')), 'annonce sans personne');
  await arrive('nina', 'Nina'); await relance();
  ok(/Nina s’est inscrit avec Google/.test(await txt(p, '#newsS .neuf')), 'pas d\'annonce : ' + await txt(p, '#newsS'));
  ok(!/@/.test(await txt(p, '#newsS')), 'adresse sur l\'accueil'); await p.$eval('#ouv .btn', e => e.click()).catch(() => {}); await sleep(800); await noOverflow(p, 'accueil'); await shot(p, 'E6360-neuf');
  await p.$eval('#newsS [data-neuf="ok"]', e => e.click()); ok(!(await has(p, '#newsS .neuf')), 'OK, vu sans effet');
  await relance(); ok(!(await has(p, '#newsS .neuf')), 'revenue après relance');
  await arrive('leo', ''); await relance(); ok(/Quelqu’un sans prénom/.test(await txt(p, '#newsS .neuf')), 'sans prénom : ' + await txt(p, '#newsS'));
  await p.$eval('#newsS [data-neuf="voir"]', e => e.click()); await sleep(1500);
  ok(/Entrés par ton lien/.test(await txt(p, '#crB')) && /leo@example\.com/.test(await txt(p, '#crB')), '« Voir » : ' + await txt(p, '#crB'));
  /* retiré (d'un autre appareil) : la carte part à la relecture suivante, sans recharger */
  await relance(); await arrive('zed', 'Zed'); await relance(); ok(/Zed/.test(await txt(p, '#newsS .neuf')), 'Zed pas annoncé');
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); delete d.porte.membres.zed; localStorage.setItem('ion27db:demo', JSON.stringify(d));
    const n = Date.now; Date.now = () => n() + 120000; document.dispatchEvent(new Event('visibilitychange')); }); await sleep(1000);
  ok(!(await has(p, '#newsS .neuf')), 'retiré, encore annoncé : ' + await txt(p, '#newsS'));
  /* retiré sur ce téléphone : la carte part sans attendre la relecture */
  await relance(); await arrive('yan', 'Yan'); await relance(); await skmenu(p); await sleep(1200); await skPage(p, 'acces', 'equipage');
  await p.$eval('#crB [data-po="retirer"][data-a-mel="yan@example.com"]', e => e.click()); await sleep(2500);
  ok(!/Yan/.test(await p.$eval('#newsS', e => e.textContent)), 'retiré ici, encore annoncé');
  /* un équipier, même avec la porte, n'en voit jamais rien */
  const q = await page(); await porteOuvre(q, { porte: 'on', me: 'paul' }); ok(!(await has(q, '#newsS .neuf')), 'équipier : annonce'); await q.ctx.close();
  return p;
});
T('E5354', 'Skipper (#535) : la porte s\'allume seule ; « Qui a accès » retire et coupe le lien', async () => {
  const p = await page(); await porteOuvre(p, { sk: true, me: 'francois', wait: 1500 });
  await p.evaluate(() => { localStorage.setItem('ion27:gg', '1'); }); await p.reload({ waitUntil: 'load' }); await sleep(3000);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')).porte.etat) === 'on', 'porte pas allumée');
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.porte.membres.x = { uid: 'x', a: 'nina@example.com', n: 'Nina' }; localStorage.setItem('ion27db:demo', JSON.stringify(d)); });
  await skmenu(p); await sleep(1200); await skPage(p, 'acces', 'equipage');
  ok(/Entrés par ton lien/.test(await txt(p, '#crB')) && /nina@example\.com/.test(await txt(p, '#crB')), 'liste : ' + await txt(p, '#crB'));
  await shot(p, 'E5354-qui');
  await p.$eval('#crB [data-po="retirer"]', e => e.click()); await sleep(1500);
  const d = await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')).porte);
  ok(!d.membres.x && d.bannis['nina@example.com'] && d.code, 'retrait ou coupure : ' + JSON.stringify(d));
  /* un refus de la base n'est pas présenté comme une panne de réseau */
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.porte.refus = true; localStorage.setItem('ion27db:demo', JSON.stringify(d)); });
  await p.reload({ waitUntil: 'load' }); await sleep(3000); await skmenu(p); await sleep(1500); await skPage(p, 'acces', 'equipage');
  ok(/La base refuse la lecture/.test(await txt(p, '#crB')) && !/illisible sans réseau/.test(await txt(p, '#crB')), 'refus mal dit : ' + await txt(p, '#crB'));
  return p;
});
T('E580', '« Qui vient » (#580) : porte allumée, le lien et Google ; éteinte, le lien ; état inconnu, le lien n\'est pas dit suffisant', async () => {
  const dit = async (porte, gg) => { const p = await page(); await porteOuvre(p, { porte, me: 'paul' });
    if (gg) { await p.evaluate(() => localStorage.setItem('ion27:gg', '1')); await p.reload({ waitUntil: 'load' }); await sleep(3000); }
    await crew(p, 'crew'); return [p, await txt(p, '#quiAcces')]; };
  let [p, t] = await dit('on', true); ok(/lien d'équipage et se connecte avec Google/.test(t), 'allumée : ' + t); await shot(p, 'E580-allumee'); await p.ctx.close();
  [p, t] = await dit('off'); ok(/car il ouvre aussi l'appli/.test(t), 'éteinte : ' + t); await p.ctx.close();
  [p, t] = await dit('inconnue'); ok(/personnes entrées/.test(t) && !/toute personne|ouvre aussi/.test(t), 'inconnue : ' + t);
  return p;
});
T('E3461', 'Première ouverture : à quoi sert l\'appli, puis le prénom sans liste, une seule fois ; ensuite « Qui es-tu ? »', async () => {
  const p = await page(); await open(p, { db: { crew: CREW }, wait: 3500 });
  ok(await fen(p), 'pas de présentation');
  const t = await txt(p, '#whoD'); ok(/La semaine, jour par jour/.test(t) && /Ouvre-la une fois avec du réseau/.test(t) && /Écris le même prénom/.test(t), 'texte : ' + t);
  ok(!(await has(p, '#whoD [data-me]')) && !/Léa|Paul/.test(t), 'des prénoms sont proposés');
  ok(await p.$$eval('#presS section', l => l.length) === 4, 'quatre pages attendues');
  ok(await has(p, '#instB:not([hidden])') && /voyages passés/.test(t), 'bouton d\'installation ou raison absents');
  await passe(p); ok(await vis(p, '#whoF input') && await vis(p, '#whoX'), 'la dernière page n\'est pas atteinte');
  await p.$eval('#presS [data-pres="inst"]', e => e.click()); await sleep(400);
  ok(await cls(p, '#instM', 'on'), 'aide d\'installation fermée'); await p.$eval('#instM [data-a="instOk"]', e => e.click());
  await shot(p, 'E3461-presentation');
  await p.click('#whoX'); await sleep(500); ok(!(await fen(p)), 'non fermée');
  ok(await has(p, '#todoH [data-todo="qui"]'), 'pas de « Qui es-tu ? » sur l\'accueil'); await shot(p, 'E3461-accueil');
  await p.reload({ waitUntil: 'load' }); await sleep(3500); ok(!(await fen(p)), 'revient à l\'ouverture suivante');
  await crew(p, 'ideas'); await sleep(700); ok(!(await fen(p)), 'l\'Espace équipage redemande le prénom');
  await hors(p, '#crX'); await sleep(400);
  await p.$eval('#todoH [data-todo="qui"]', e => e.click()); await sleep(300);
  ok(await fen(p) && !/La semaine/.test(await txt(p, '#whoD')), 'la demande courte reprend la présentation');
  await quiEs(p, 'Paul');
  ok(await p.evaluate(() => localStorage.getItem('ion27:me:demo')) === 'paul' && !(await has(p, '#todoH [data-todo="qui"]')), '« C\'est toi ? » ne rend pas la fiche, ou le bouton reste');
  return p;
});
T('E3462', 'Présentation : relue dans Groupe sans redemander le prénom ; rien pour le visiteur, sans lien ni avec un prénom', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW }, wait: 3500 });
  ok(!(await fen(p)) && !(await has(p, '#todoH [data-todo="qui"]')), 'quelqu\'un qui a un prénom est interrompu');
  ok(await p.$eval('#instB', e => getComputedStyle(e).display !== 'none'), 'bouton d\'installation absent');
  await crew(p, 'crew'); await p.$eval('#crB [data-a="apropos"]', e => e.click()); await sleep(300);
  ok(await fen(p) && /La semaine, jour par jour/.test(await txt(p, '#whoD')) && !(await has(p, '#whoF')), 'relecture : ' + await txt(p, '#whoD'));
  /* même règle qu'à la première ouverture : ni « Fermer » ni sortie avant la quatrième page */
  ok(!/Fermer|Je regarde/.test(await txt(p, '#whoD')) && !(await vis(p, '#whoX')) && await vis(p, '#presN'), 'relecture : un moyen de fermer dès la page 1');
  await p.$eval('#whoM', e => e.click()); await p.keyboard.press('Escape'); await p.evaluate(() => history.back()); await sleep(500);
  ok(await fen(p) && await p.$eval('#presD', e => e.getAttribute('aria-label')) === 'Page 1 sur 4', 'relecture fermée avant la fin');
  await passe(p); ok(await vis(p, '#whoX') && !(await has(p, '#whoF')), 'page 4 : croix absente, ou prénom redemandé');
  await p.click('#whoX'); await sleep(300); ok(!(await fen(p)), 'non fermée');
  await crew(p, 'crew'); await p.$eval('#crB [data-a="apropos"]', e => e.click()); await sleep(300);
  ok(await p.$eval('#presD', e => e.getAttribute('aria-label')) === 'Page 1 sur 4' && !(await vis(p, '#whoX')), 'la seconde relecture ne repart pas de la page 1');
  await open(p, { hash: 'v=vitrine-essai', wait: 3500 }); ok(!/La semaine, jour par jour/.test(await txt(p, '#whoD') || ''), 'présentation montrée au visiteur');
  ok(await p.$eval('#instB', e => getComputedStyle(e).display === 'none'), 'bouton d\'installation chez le visiteur');
  await open(p, { hash: 'sans=lien', wait: 3500 }); ok(!(await fen(p)) && !(await has(p, '#todoH [data-todo="qui"]')), 'sans lien : fenêtre ou bouton');
  return p;
});
T('E3463', 'Sans prénom : un geste le demande et repart une fois ; prénom retiré par le skipper : « Qui es-tu ? »', async () => {
  const p = await page(); await open(p, { db: { crew: CREW, bring: { b1: { t: 'Enceinte', who: null, at: 1 } } }, wait: 3500 });
  await ferme(p); await sleep(400); await crew(p, 'bring');
  await p.$eval('#crB [data-a="take"]', e => e.click()); await sleep(300); ok(await fen(p), 'pas de demande au premier geste');
  await quiEs(p, 'Léa'); ok((await DB(p)).bring.b1.who === 'lea', 'geste non repris');
  await open(p, { me: 'parti', db: { crew: CREW }, wait: 3500 });
  ok(await has(p, '#todoH [data-todo="qui"]') && await fen(p) === false, 'prénom retiré : bouton absent ou présentation');
  return p;
});
T('E3466', 'Sans prénom : un double toucher sur « Je prends » laisse la fenêtre ouverte, sans prénom choisi ; ensuite le prénom écrit prend l\'objet ; le champ du prénom ne prend pas la main (#357, #381)', async () => {
  let p;
  for (const [width, height] of [[360, 640], [390, 844], [430, 932]]) {
    if (p) await p.ctx.close();
    p = await page({ ...MOB, width, height });
    const bring = {}; for (let i = 1; i <= 12; i++) bring['b' + i] = { t: 'Objet ' + i, who: null, at: i };
    await open(p, { db: { crew: CREW, bring }, wait: 3500 });
    await ferme(p); await sleep(400); await crew(p, 'bring');
    /* chaque ligne visible : la fenêtre ne met pas le même bouton sous le doigt selon la hauteur */
    const points = await p.$$eval('#crB [data-a="take"]', (l, h) => l.map(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, e.dataset.id]; }).filter(q => q[1] < h - 80) /* sous la barre du bas, le toucher irait à la barre */, height);
    ok(points.length > 2, 'liste vide');
    for (const [x, y, id] of [points[0], points[points.length >> 1], points[points.length - 1]]) {
      await p.touchscreen.tap(x, y); await sleep(120); await p.touchscreen.tap(x, y); await sleep(600);
      ok(await fen(p), width + ' : la fenêtre s\'est refermée (' + id + ')');
      ok(!(await p.evaluate(() => localStorage.getItem('ion27:me:demo'))), width + ' : un prénom a été choisi (' + id + ')');
      await p.click('#whoX'); await sleep(500);
    }
    /* le champ du prénom ne prend pas la main au second toucher, même quand il tombe dessus : sinon le clavier monte (#381) */
    const champ = () => p.evaluate(() => document.activeElement === document.querySelector('#whoF input'));
    let dessus = 0;
    for (const [x, y, id] of points) {
      await p.touchscreen.tap(x, y); await sleep(120);
      if (await p.evaluate(([x, y]) => document.elementFromPoint(x, y) === document.querySelector('#whoF input'), [x, y])) dessus++;
      await p.touchscreen.tap(x, y); await sleep(600);
      ok(!(await champ()), width + ' : le champ a pris la main (' + id + ')');
      await p.click('#whoX'); await sleep(500);
    }
    if (width === 430) {
      /* si aucun bouton ne tombait sous le champ, la liste défile pour en amener un à sa hauteur */
      if (!dessus) {
        await p.touchscreen.tap(points[0][0], points[0][1]); await sleep(700);
        const yc = await p.$eval('#whoF input', e => { const r = e.getBoundingClientRect(); return r.y + r.height / 2; });
        await p.click('#whoX'); await sleep(500);
        const [x, y, id] = await p.$$eval('#crB [data-a="take"]', (l, yc) => { const e = l.find(b => b.getBoundingClientRect().y > yc) || l[l.length - 1];
          let d = e.parentElement; while (d && !(d.scrollHeight > d.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(d).overflowY))) d = d.parentElement;
          const r = e.getBoundingClientRect(); window.__defile = d && [d, d.scrollTop]; if (d) d.scrollTop += r.y + r.height / 2 - yc; const q = e.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2, e.dataset.id]; }, yc);
        await p.touchscreen.tap(x, y); await sleep(120);
        if (await p.evaluate(([x, y]) => document.elementFromPoint(x, y) === document.querySelector('#whoF input'), [x, y])) dessus++;
        await p.touchscreen.tap(x, y); await sleep(600);
        ok(!(await champ()), width + ' : le champ a pris la main (' + id + ')');
        await p.click('#whoX'); await sleep(500);
        await p.evaluate(() => { if (window.__defile) window.__defile[0].scrollTop = window.__defile[1]; }); await sleep(200);
      }
      ok(dessus > 0, 'aucun bouton sous le champ : le cas n\'est plus essayé');
      await p.touchscreen.tap(points[0][0], points[0][1]); await sleep(700);
      const r = await p.$eval('#whoF input', e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      await p.touchscreen.tap(...r); await sleep(300);
      ok(await champ(), 'touché exprès, le champ ne prend pas la main');
      await p.click('#whoX'); await sleep(500);
    }
    const [x, y, id] = points[0];
    await p.touchscreen.tap(x, y); await sleep(700); await quiEs(p, 'Léa');
    ok((await DB(p)).bring[id].who === 'lea', width + ' : l\'objet n\'est pas à son nom');
    ok(!p.errs.length, p.errs.join(' | '));
  }
  return p;
});
T('E3465', 'Présentation : attend la fin de l\'espace équipage, fermée à côté elle ne revient pas ; prénom non latin retrouvé', async () => {
  const p = await page(); await open(p, { db: { crew: { ...CREW, mz9q: { name: 'Νίκος' } } }, wait: 200 });
  await p.$eval('#goCrew', e => e.click()); await sleep(3000); ok(await cls(p, '#crewP', 'on') && !(await fen(p)), 'la fenêtre recouvre l\'espace équipage');
  await p.$eval('#crX', e => e.click()); await sleep(2800); ok(await fen(p), 'présentation perdue');
  await passe(p); await p.$eval('#whoM', e => e.click()); await sleep(300); ok(!(await fen(p)), 'toucher à côté ne ferme pas');
  await p.reload({ waitUntil: 'load' }); await sleep(3500); ok(!(await fen(p)), 'revient');
  await p.$eval('#todoH [data-todo="qui"]', e => e.click()); await sleep(300); await quiEs(p, 'Νίκος');
  ok(await p.evaluate(() => localStorage.getItem('ion27:me:demo')) === 'mz9q' && Object.keys((await DB(p)).crew).length === 4, 'seconde fiche créée');
  return p;
});
T('E3464', 'Présentation sur 320 × 568 : tout tient sans faire défiler, « Urgences » reste touchable', async () => {
  const p = await page({ width: 320, height: 568, isMobile: true, hasTouch: true }); await open(p, { db: { crew: CREW }, wait: 3500 });
  const mesure = id => p.evaluate(id => { const d = document.querySelector('#whoM>div'); return [d.scrollHeight - d.clientHeight, document.getElementById(id).getBoundingClientRect().bottom]; }, id);
  let r = await mesure('presN'); ok(r[0] <= 1 && r[1] <= 568, 'page 1 dépasse : ' + r); await shot(p, 'E3464-petit');
  await passe(p); r = await mesure('whoF'); ok(r[0] <= 1 && r[1] <= 568, 'page 4 dépasse : ' + r); await shot(p, 'E3464-fin');
  /* couché : « Suivant » est à l'écran sans faire défiler */
  await p.setViewport({ width: 667, height: 375, isMobile: true, hasTouch: true }); await open(p, { db: { crew: CREW }, wait: 3500 });
  for (let n = 0; n < 3; n++) { r = await mesure('presN'); ok(r[1] <= 375 && await p.evaluate(() => { const b = document.getElementById('presN'), r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; }), 'couché, « Suivant » hors écran : ' + r); await p.$eval('#presN', e => e.click()); await sleep(400); }
  await shot(p, 'E3464-couche'); ok(await vis(p, '#whoX') && (await mesure('whoX'))[1] <= 375, 'couché : croix hors écran');
  await p.setViewport({ width: 320, height: 568, isMobile: true, hasTouch: true }); await open(p, { db: { crew: CREW }, wait: 3500 });
  await p.click('#urgTop'); await sleep(700); ok(await cls(p, '#infoP', 'on') && !(await fen(p)), '« Urgences » recouvert');
  return p;
});
T('E5141', 'Première ouverture : rien ne ferme avant la quatrième page, ni la croix, ni à côté, ni Échap, ni « retour » ; une page par « Suivant » (#514)', async () => {
  const p = await page(); await open(p, { db: { crew: CREW }, wait: 3500 });
  const page1 = () => p.$eval('#presD', e => e.getAttribute('aria-label')), vue = () => p.$$eval('#presS section', l => l.map(s => getComputedStyle(s).visibility === 'visible' ? 1 : 0).join(''));
  ok(await p.$$eval('#presD span', l => l.length === 4 && l.every(s => s.getBoundingClientRect().width === 9 && s.getBoundingClientRect().height === 9)), 'les quatre points de page ne se voient pas');
  for (let n = 0; n < 3; n++) {
    ok(await vue() === ['1000', '0100', '0010'][n] && await page1() === 'Page ' + (n + 1) + ' sur 4', 'page ' + (n + 1) + ' : ' + await vue());
    ok(!(await vis(p, '#whoX')) && !(await vis(p, '#whoF input')) && await vis(p, '#presN'), 'page ' + (n + 1) + ' : croix ou prénom déjà là');
    await p.$eval('#whoX', e => e.click()); await p.$eval('#whoM', e => e.click()); await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
    await p.evaluate(() => history.back()); await sleep(500);
    ok(await fen(p) && await vue() === ['1000', '0100', '0010'][n] && await cls(p, '#splash', 'off') === false, 'page ' + (n + 1) + ' : fermée');
    ok(await p.evaluate(() => !Object.keys(localStorage).some(k => k.startsWith('ion27:pres:'))), 'notée vue trop tôt');
    /* double toucher : une seule page */
    await p.$eval('#presN', e => { e.click(); e.click(); }); await sleep(450);
  }
  ok(await vue() === '0001' && await vis(p, '#whoX') && await vis(p, '#whoF input') && !(await vis(p, '#presN')), 'page 4 : ' + await vue());
  const x = await p.$eval('#whoX', e => { const r = e.getBoundingClientRect(), c = e.parentElement.getBoundingClientRect(); return [r.right - c.right, r.top - c.top]; });
  ok(x[0] <= 0 && x[0] > -30 && x[1] >= 0 && x[1] < 30, 'croix pas en haut à droite : ' + x); await shot(p, 'E5141-page4');
  await p.click('#whoX'); await sleep(400); ok(!(await fen(p)), 'non fermée');
  await p.reload({ waitUntil: 'load' }); await sleep(3500); ok(!(await fen(p)), 'revient après la page 4');
  /* vrai double toucher sur le troisième « Suivant » : le prénom prend sa place, le clavier ne doit pas monter */
  await open(p, { db: { crew: CREW }, wait: 3500 });
  for (let n = 0; n < 2; n++) { await p.$eval('#presN', e => e.click()); await sleep(450); }
  const q = await p.$eval('#presN', e => { const r = e.getBoundingClientRect(); return [r.x + 60, r.y + r.height / 2]; });
  await p.touchscreen.tap(...q); await sleep(120);
  ok(await p.evaluate(([x, y]) => document.elementFromPoint(x, y) === document.querySelector('#whoF input'), q), 'le champ n\'est plus sous « Suivant » : le cas n\'est plus essayé');
  await p.touchscreen.tap(...q); await sleep(500);
  ok(await p.evaluate(() => document.activeElement !== document.querySelector('#whoF input')), 'le champ a pris la main');
  return p;
});
T('E5142', 'Première ouverture interrompue : rechargée elle revient ; après « Urgences » elle reprend à la même page ; un geste qui demande un prénom passe par les quatre pages (#514)', async () => {
  const p = await page(); await open(p, { db: { crew: CREW, bring: { b1: { t: 'Enceinte', who: null, at: 1 } } }, wait: 3500 });
  await p.$eval('#presN', e => e.click()); await sleep(400);
  await p.reload({ waitUntil: 'load' }); await sleep(3500); ok(await fen(p) && await vis(p, '#presN'), 'pas remontrée après rechargement');
  await p.$eval('#presN', e => e.click()); await sleep(400);
  await p.click('#urgTop'); await sleep(2500); ok(await cls(p, '#infoP', 'on') && !(await fen(p)), '« Urgences » recouvert');
  await hors(p, '#inX'); await sleep(2800);
  ok(await fen(p) && await p.$eval('#presD', e => e.getAttribute('aria-label')) === 'Page 2 sur 4', 'pas reprise à la page 2');
  /* « Urgences » encore, puis un geste avant le retour de la fenêtre */
  await p.click('#urgTop'); await sleep(500); await hors(p, '#inX'); await sleep(200);
  await crew(p, 'bring'); await p.$eval('#crB [data-a="take"]', e => e.click()); await sleep(300);
  ok(await fen(p) && await vis(p, '#presN') && !(await vis(p, '#whoF input')), 'le geste saute les pages');
  await passe(p); await quiEs(p, 'Léa'); ok((await DB(p)).bring.b1.who === 'lea', 'geste non repris');
  return p;
});
/* =================== ESPACE ÉQUIPAGE =================== */
T('E1', 'Équipage : première ouverture, on demande le prénom et on l\'ajoute', async () => {
  const p = await page(); await open(p, { db: { crew: CREW }, wait: 3500 });
  ok(await cls(p, '#whoM', 'on'), 'pas de fenêtre « Bienvenue à bord »');
  await passe(p); await p.type('#whoF input', 'Nicolas'); await p.click('#whoF .btn'); await sleep(500);
  ok((await txt(p, '#toast')) === 'Bonjour Nicolas !', 'message : ' + await txt(p, '#toast'));
  const db = await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')));
  ok(Object.values(db.crew).some(m => m.name === 'Nicolas'), 'prénom non ajouté à l\'équipage');
  return p;
});
T('E2', 'Équipage : tous les onglets s\'affichent sans planter', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await crew(p);
  const tabs = ['ideas', 'polls', 'bring', 'crew', 'docs', 'jeu'];
  for (const t of tabs) { await ctab(p, t); const h = await txt(p, '#crB'); ok(h && !/Oups/.test(h), 'onglet ' + t + ' vide ou planté'); ok(!(await has(p, '#crB .newsb')), 'annonce en tête de l\'onglet ' + t); }
  await noOverflow(p, 'Équipage'); return p;
});
T('E3', 'Qui apporte quoi : ajouter, prendre, supprimer', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await crew(p, 'bring');
  await p.type('#crB form[data-f="bring"] [name="t"]', 'Enceinte test'); await p.click('#crB form[data-f="bring"] .btn'); await sleep(300);
  ok(/Enceinte test/.test(await txt(p, '#crB')), 'objet non ajouté');
  const li = await p.$$('#crB li'); const take = await p.$('#crB [data-a="take"]'); ok(take, 'bouton « je prends » absent'); await take.click(); await sleep(300);
  const db = await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')));
  ok(Object.values(db.bring).some(b => b.t === 'Enceinte test'), 'objet non enregistré'); ok(li.length > 0, 'liste vide');
  return p;
});
T('E5', 'Votes : proposer un vote à 2 choix et voter', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await crew(p, 'polls');
  await p.type('#crB form[data-f="poll"] [name="q"]', 'Resto test ?'); await p.type('#crB form[data-f="poll"] [name="o"]', 'Oui\nNon'); await p.click('#crB form[data-f="poll"] .btn'); await sleep(400);
  ok(/Resto test/.test(await txt(p, '#crB')), 'vote non créé');
  await p.click('#crB [data-a="vote"]'); await sleep(300);
  const db = await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo'))); ok(Object.values(db.polls).some(x => x.votes && x.votes.paul != null), 'vote non enregistré');
  return p;
});
T('E13', 'Texte piégé (annonce, apport, idée) : affiché tel quel, jamais exécuté', async () => {
  const X = '<img src=x onerror="window.PWN=1">';
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW, news: { n1: { t: X, at: Date.now() } }, bring: { b1: { t: X, who: null, at: 1 } }, ideas: { i1: { t: X, cat: 'bain', note: X, at: 1, likes: {} } } } });
  await crew(p, 'bring'); await ctab(p, 'ideas'); await ctab(p, 'crew'); await sleep(500);
  ok(!(await p.evaluate(() => window.PWN)), 'code exécuté');
  ok(/onerror/.test(await txt(p, '#crB')), 'annonce non affichée en texte');
  return p;
});
T('E7', 'Résas & infos : ajouter, modifier, supprimer', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await crew(p, 'docs'); await docNew(p);
  await p.type('#crB form[data-f="doc"] [name="t"]', 'Vol test Orly'); await p.type('#crB form[data-f="doc"] [name="ref"]', 'ABC123'); await p.click('#crB form[data-f="doc"] button:not([type="button"])'); await sleep(400);
  ok(/Vol test Orly/.test(await txt(p, '#crB')), 'résa non ajoutée');
  await p.click('#crB [data-a2="docE"]'); await sleep(300); ok(/Modifier/.test(await txt(p, '#crB')), 'formulaire de modification absent');
  await p.click('#crB [data-a2="docX"]').catch(() => {}); await sleep(300);
  await p.click('#crB [data-a2="docD"]'); await sleep(400); ok(!/Vol test Orly/.test(await txt(p, '#crB')), 'résa non supprimée');
  return p;
});
T('E8', 'Idées : proposer une idée près d\'une escale, puis 👍', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await crew(p, 'ideas');
  await propo(p, '[data-a="newIdea"]'); await sleep(500);
  await p.type('#ideaF [name="t"]', 'Taverne test'); await p.select('#ideaF [name="near"]', await p.$eval('#ideaF [name="near"] option:nth-child(2)', o => o.value));
  await p.click('#ideaF .acts .btn:not(.s)'); await sleep(700);
  ok(await cls(p, '#sheet', 'on') && /Taverne test/.test(await txt(p, '#shB')), 'fiche de l\'idée non affichée');
  const db = await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo'))); const i = Object.values(db.ideas).find(x => x.t === 'Taverne test');
  ok(i && i.likes && i.likes.paul, 'idée non enregistrée ou sans 👍 de l\'auteur');
  return p;
});
T('E9', 'Idées : recherche avec autocomplétion, nom grec translittéré', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await crew(p, 'ideas');
  await propo(p, '[data-a2="explore"]'); await sleep(500);
  await p.type('#xpQ', 'taverne'); await sleep(1200);
  const s = await p.$$eval('#xpS [data-xs]', a => a.map(e => e.textContent)); ok(s.length >= 1, 'aucune suggestion');
  ok(!/[α-ωΑ-Ω]/.test(s.join(' ')), 'nom resté en grec : ' + s.join(' | '));
  await p.click('#xpS [data-xs="0"]'); await sleep(900);
  ok(!!(await p.$('#ideaF')), 'le formulaire d\'idée ne s\'ouvre pas'); ok((await p.$eval('#ideaF [name="t"]', e => e.value)).length > 2, 'nom non prérempli');
  await shot(p, 'E9'); return p;
});

/* =================== MODE SKIPPER =================== */
T('S1', 'Skipper : publier puis retirer une annonce', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await skmenu(p); await skPage(p, 'annonce');
  await p.type('#crB form[data-f="news"] textarea', 'Annonce test skipper'); await p.click('#crB form[data-f="news"] .btn'); await sleep(400);
  ok(/Annonce test skipper/.test(await txt(p, '#crB')), 'annonce absente de la liste');
  await hors(p, '#crX'); await sleep(600); ok(/Annonce test skipper/.test(await txt(p, '#newsS')), 'annonce absente de l\'accueil');
  await skmenu(p); await skPage(p, 'annonce'); await p.click('#crB [data-a2="delN"]'); await sleep(400); ok(!/Annonce test skipper/.test(await txt(p, '#crB')), 'annonce non retirée');
  return p;
});
T('S2', 'Skipper : modifier une fiche et l\'enregistrer', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await enter(p);
  await card(p);
  await p.click('#shB [data-edit]'); await sleep(400); ok(!!(await p.$('#edF')), 'éditeur non ouvert');
  await p.$eval('#edF [name="tip"]', e => e.value = 'Bon plan test'); await p.click('#edF .acts .btn:not(.s)'); await sleep(800);
  ok(/Bon plan test/.test(await txt(p, '#shB')), 'modification non visible dans la fiche');
  return p;
});
T('S10', 'Skipper : modifier le déroulé d’une journée, enregistré sous une forme acceptée par Firebase', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await enter(p);
  await p.click('#dayBar [data-d="lun"]'); await sleep(900);
  await p.$eval('#cards [data-eday="lun"]', e => e.click()); await sleep(500);
  await p.$eval('#dayF [data-tl="0"][data-c="1"]', e => { e.value = 'Départ test'; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.$eval('#dayF', f => f.requestSubmit()); await sleep(800);
  const d = await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')).days.lun);
  ok(d && d.horaires && d.horaires[0].x === 'Départ test' && !d.tl, 'journée mal enregistrée : ' + JSON.stringify(d));
  await p.reload({ waitUntil: 'load' }); await sleep(1500); await enter(p);
  await p.click('#dayBar [data-d="lun"]'); await sleep(900);
  ok(/Départ test/.test(await txt(p, '#cards')), 'déroulé modifié absent après rechargement');
  return p;
});
T('S11', 'Enregistrement raté : un message le dit', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await crew(p, 'bring');
  await p.evaluate(() => { const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (String(k).startsWith('ion27db:')) throw new Error('plein'); return s.call(this, k, v); }; });
  await p.type('#crB form[data-f="bring"] [name="t"]', 'Objet perdu'); await p.click('#crB form[data-f="bring"] .btn'); await sleep(400);
  ok(/n'a pas été enregistré/.test(await txt(p, '#toast') || ''), 'aucun message d’échec');
  return p;
});
T('I5', 'Eau douce : 600 L partout, plus de 300 L ni de doute', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  const t = await p.evaluate(() => [...document.querySelectorAll('#infoP .ipane')].map(e => e.textContent).join(' ') + ' ' + JSON.stringify([...document.querySelectorAll('.specs')].map(e => e.textContent)));
  ok(/emporte 600 L d'eau douce/.test(t) && /600 Leau douce/.test(t), 'capacité 600 L absente');
  ok(!/300 (ou|L)|eau douce, à vérifier/.test(t), 'ancienne valeur encore affichée');
  return p;
});
T('S3', 'Non-skipper : pas de bouton « Modifier », pas de formulaire d\'annonce', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await enter(p);
  await card(p); ok(!(await vis(p, '#shB [data-edit]')), 'bouton Modifier visible pour un équipier');
  await crew(p, 'crew'); ok(!(await has(p, '#crB form[data-f="news"]')), 'formulaire d\'annonce visible pour un équipier');
  return p;
});

T('S4', 'Skipper : connexion Google, propriétaire enregistré, le code ne marche plus ailleurs', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await skmenu(p); await skPage(p, 'compte');
  ok(await vis(p, '#crB [data-a="skGoogle"]'), 'bouton « Se connecter avec Google » absent');
  await p.click('#crB [data-a="skGoogle"]'); await sleep(600);
  ok(/Connecté avec ton compte Google/.test(await txt(p, '#crB')), 'pas d\'état « connecté avec Google » : ' + (await txt(p, '#crB')).slice(0, 200));
  const own = await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')).meta.owner.uid === localStorage.getItem('ion27:uid'));
  ok(own, 'propriétaire non enregistré');
  await shot(p, 'S4');
  // autre appareil avec le lien skipper (autre uid, pas de Google) : plus skipper
  await p.evaluate(() => { localStorage.setItem('ion27:uid', 'lautre1234'); localStorage.removeItem('ion27:gg'); });
  await p.reload({ waitUntil: 'load' }); await sleep(1500);
  ok(!(await cls(p, 'html', 'isSk')), 'le code skipper donne encore les droits après la bascule');
  await crew(p, 'crew'); ok(!(await has(p, '#crB [data-a="skMenu"]')) && !(await has(p, '.skhome')) && !(await has(p, '#crB form[data-f="news"]')), 'formulaire d\'annonce visible après la bascule');
  ok(await vis(p, '#crB .skg [data-a="skGoogle"]'), 'lien discret « Tu es le skipper ? » absent');
  return p;
});
T('S5', 'Équipier : lien discret « Tu es le skipper ? », pas de bouton Google en avant', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await crew(p, 'crew');
  ok(await vis(p, '#crB .skg [data-a="skGoogle"]'), 'lien discret absent');
  ok(!(await has(p, '#crB .btn[data-a="skGoogle"]')), 'gros bouton Google visible pour un équipier');
  return p;
});

T('S10', 'Skipper par code dont le compte change (Google déjà connu) : reste skipper et se rattache', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } });
  await p.evaluate(() => localStorage.setItem('ion27:uid', 'lcompteconnu')); await p.reload({ waitUntil: 'load' }); await sleep(1500);
  ok(await cls(p, 'html', 'isSk'), 'plus skipper après changement de compte');
  ok(await p.evaluate(() => !!JSON.parse(localStorage.getItem('ion27db:demo')).meta.dev.lcompteconnu), 'nouveau compte pas rattaché');
  return p;
});
T('S7', 'Mousse connecté à Google sur un voyage avec code skipper : pas skipper', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW, meta: { skkey: { code: 'codeskipper123' } } } }); await crew(p, 'crew');
  await p.click('#crB .skg [data-a="skGoogle"]'); await sleep(700);
  ok(!(await cls(p, 'html', 'isSk')), 'un mousse est devenu skipper');
  ok(/pas le skipper/.test(await txt(p, '#toast')), 'message : ' + await txt(p, '#toast'));
  ok(!(await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')).meta.owner)), 'propriétaire enregistré par un mousse');
  return p;
});
T('S8', 'Mauvais compte Google : « Annuler » à la confirmation n\'enregistre rien', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await skmenu(p); await skPage(p, 'compte');
  p.removeAllListeners('dialog'); p.on('dialog', d => d.dismiss());
  await p.click('#crB [data-a="skGoogle"]'); await sleep(700);
  ok(!(await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')).meta.owner)), 'propriétaire enregistré malgré « Annuler »');
  ok(!(await p.evaluate(() => localStorage.getItem('ion27:gg'))), 'compte Google pas détaché');
  ok(await vis(p, '#crB .btn[data-a="skGoogle"]'), 'impossible de réessayer');
  return p;
});
T('S9', 'Skipper Google : le reste après rechargement et hors ligne', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await skmenu(p); await skPage(p, 'compte');
  await p.click('#crB [data-a="skGoogle"]'); await sleep(700);
  await p.reload({ waitUntil: 'load' }); await sleep(1500); ok(await cls(p, 'html', 'isSk'), 'plus skipper après rechargement');
  await p.evaluate(() => navigator.serviceWorker.ready); await p.reload({ waitUntil: 'load' }); await sleep(1500);
  await p.setOfflineMode(true); await p.reload({ waitUntil: 'load' }); await sleep(2000);
  ok(await cls(p, 'html', 'isSk'), 'plus skipper hors ligne'); await p.setOfflineMode(false);
  p.errs = []; return p;
});

/* =================== LIEN VISITEUR =================== */
T('V1', 'Visiteur : prénom demandé, bonjour fixe, rien n\'est inscrit dans l\'équipage', async () => {
  const p = await page(); await open(p, { hash: 'v=vistest', query: '', k: 'none', wait: 2500 });
  ok(await cls(p, '#whoM', 'on'), 'pas de fenêtre de prénom'); await p.type('#visF input', 'nicolas'); await p.click('#visF button'); await sleep(400);
  ok((await txt(p, '#toast')) === 'Bonjour nicolas !', 'toast : ' + await txt(p, '#toast'));
  ok(/Bonjour nicolas/i.test(await txt(p, '#newsS')), 'badge absent');
  const keys = await p.evaluate(() => Object.keys(localStorage).filter(k => /^ion27db|^ion27:me/.test(k))); ok(!keys.length, 'données équipage écrites : ' + keys);
  ok(!(await vis(p, '#goCrew')), '« Espace équipage » visible pour un visiteur');
  ok(!/budget/i.test(await txt(p, '#goInfo')), 'le bouton promet un budget au visiteur');
  /* le carnet reste à l'équipage ; les urgences restent ouvertes à tous */
  await p.$eval('#urgTop', e => e.click()); await sleep(600);
  ok(await cls(p, '#itabs [data-t="urg"]', 'on'), 'urgences fermées au visiteur');
  await p.$eval('#itabs [data-ig="abord"]', e => e.click()); await sleep(300);
  ok(!(await vis(p, '#itabs [data-t="carnet"]')) && !(await vis(p, '#cnB')), 'carnet visible pour un visiteur');
  await p.$eval('#inX', e => e.click()); await sleep(600);
  await p.reload({ waitUntil: 'load' }); await sleep(2500); ok(!(await cls(p, '#whoM', 'on')), 'prénom redemandé après rechargement');
  await shot(p, 'V1'); return p;
});

/* =================== TECHNIQUE =================== */
T('X1', 'Toucher la version : journal des versions, puis journal technique', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  await p.click('#spVer'); await sleep(400); ok(await vis(p, '#chgBox'), 'journal des versions non ouvert');
  const t = await txt(p, '#chgBox'); ok(/1\.16\.0/.test(t) && /OK, vu/.test(t), 'contenu du journal : ' + (t || '').slice(0, 100));
  ok(!/pas encore dans la vraie appli|Dans la vraie appli/.test(t), 'mention réservée à la recette');
  await shot(p, 'X1');
  await p.evaluate(() => [...document.querySelectorAll('#chgBox button')].find(b => /technique/.test(b.textContent)).click()); await sleep(400);
  ok(await vis(p, '#dbgBox') && !(await vis(p, '#chgBox')), 'journal technique non ouvert');
  return p;
});

T('X5', 'Journal des versions : « Fermer » reste en haut, mise à jour réservée au skipper', async () => {
  const vus = p => p.$$eval('#chgBox [data-top]', l => l.filter(b => b.offsetParent).map(b => b.dataset.top).join());
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  await p.click('#spVer'); await sleep(400);
  ok(await vus(p) === 'x', 'un équipier ne doit voir que « Fermer » : ' + await vus(p));
  await p.$eval('#chgBox', e => e.scrollTop = 600); await sleep(200);
  const y = await p.$eval('#chgBox [data-top="x"]', b => b.getBoundingClientRect().top);
  ok(y >= 0 && y < 80, '« Fermer » a défilé : ' + y);
  await p.click('#chgBox [data-top="x"]'); await sleep(200); ok(!(await vis(p, '#chgBox')), 'journal resté ouvert');
  await p.evaluate(() => document.documentElement.classList.add('isSk'));
  await p.click('#spVer'); await sleep(400); ok(await vus(p) === 'x,dbg,upd', 'raccourcis du skipper absents : ' + await vus(p));
  await shot(p, 'X5-haut');
  return p;
});
T('I10', 'Brevet : retour à la liste, copie complète des badges, pas d\'écriture sans fin', async () => {
  const crew = JSON.parse(JSON.stringify(CREW)); crew.lea.badges = Array.from({ length: 30 }, (_, i) => 'faux' + i);
  const p = await page(); await open(p, { me: 'lea', db: { crew } });
  await p.evaluate(() => { localStorage.setItem('ion27:brevet', '["quiz"]'); localStorage.setItem('ion27:brevetof', 'parti'); });
  await p.reload({ waitUntil: 'load' }); await sleep(1500); await enter(p);
  ok((await DB(p)).crew.lea.badges.filter(b => b === 'quiz').length === 1, 'badge d\'une fiche supprimée non repris');
  await p.$eval('#goCrew', e => e.click()).catch(() => {}); await sleep(600);
  await ctab(p, 'jeu');
  await p.$eval('#crB [data-rub="vent"]', e => e.click()); await sleep(200);
  await p.$eval('#crB [data-play="vent"]', e => e.click()); await sleep(200);
  await p.$eval('#crB [data-quit]', e => e.click()); await sleep(200);
  ok(await has(p, '#crB [data-rub="vocab"]'), 'retour à la liste des épreuves'); await jeu(p, 'classement'); ok(await has(p, '#podium'), 'classement');
  return p;
});
T('X2', 'Hors ligne : après une première visite, l\'appli se recharge sans réseau', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW }, wait: 4000 });
  await p.reload({ waitUntil: 'load' }); await sleep(2500);
  const ctl = await p.evaluate(() => !!navigator.serviceWorker.controller); ok(ctl, 'service worker non actif');
  await p.setOfflineMode(true); await p.reload({ waitUntil: 'load' }).catch(() => {}); await sleep(1500);
  ok(await vis(p, '#goB'), 'accueil absent hors ligne'); await enter(p); ok((await p.$$('#cards .card')).length > 3, 'programme absent hors ligne');
  await p.setOfflineMode(false); p.errs = p.errs.filter(e => !/Failed to load|net::|fetch/i.test(e)); return p;
});
T('X3', 'Mise en page : aucun débordement horizontal sur téléphone, tablette, ordinateur', async () => {
  for (const [vp, n] of [[{ width: 360, height: 640, isMobile: true, hasTouch: true }, '360'], [MOB, '390'], [TAB, '820'], [DESK, '1280']]) {
    const p = await page(vp); await open(p, { me: 'paul', db: { crew: CREW, news: { a: { t: 'Annonce de test un peu longue pour voir le retour à la ligne', at: Date.now() } } } });
    await noOverflow(p, 'Accueil ' + n); await shot(p, 'X3_home_' + n); await enter(p); await noOverflow(p, 'Programme ' + n); await shot(p, 'X3_prog_' + n);
    ok(!p.errs.length, n + ' : ' + p.errs.join(' | ')); await p.ctx.close();
  }
});
T('X4', 'Sécurité des tests : aucune requête vers Firebase ou Google', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await crew(p, 'ideas');
  ok(!p.blocked.some(u => /firestore|firebase/.test(u)), 'le mode démo a tenté de joindre Firebase');
  p.note = p.blocked.length ? 'requêtes bloquées : ' + [...new Set(p.blocked.map(u => u.split('/')[2]))].join(', ') : 'aucune requête externe'; return p;
});

/* =================== JOURNAL REGROUPÉ ET NOUVEAUTÉS (#393, #392) =================== */
const nvVu = (p, v) => p.evaluate(v => v == null ? localStorage.removeItem('ion27:nouv:demo') : localStorage.setItem('ion27:nouv:demo', v), v);
const nvLu = p => p.evaluate(() => localStorage.getItem('ion27:nouv:demo'));
const relance = async p => { await p.reload({ waitUntil: 'load' }); await sleep(2500); };

T('E393', 'Journal regroupé : groupes repliés, un groupe se déroule et se referme, tout replié à la réouverture, liste à plat sans groupes (#393)', async () => {
  const p = await page({ width: 320, height: 568, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW } });
  await p.$eval('#spVer', e => e.click()); await sleep(400);
  const etat = () => p.$$eval('#chgBox section.jg', l => l.map(s => ({ t: s.querySelector('h3').textContent, n: s.querySelectorAll('ul li').length, ouvert: !!s.querySelector('h4').offsetParent, aria: s.querySelector('button').getAttribute('aria-expanded') })));
  let G = await etat(); ok(G.length >= 7 && G.every(g => !g.ouvert && g.aria === 'false'), 'groupes : ' + JSON.stringify(G));
  ok(await vis(p, '#chgBox [data-top="x"]'), '« Fermer » absent');
  const nb = await p.$$eval('#chgBox h4', l => l.length), tout = (await p.evaluate(() => window.CHANGES.split('\n').filter(l => l.startsWith('## ')).length));
  ok(nb === tout, 'versions rangées : ' + nb + ' sur ' + tout);
  const b = () => p.$$eval('#chgBox section.jg button', l => l[1].click());
  await b(); await sleep(200); G = await etat(); ok(G[1].ouvert && G[1].aria === 'true' && !G[0].ouvert, 'déroulé : ' + JSON.stringify(G.slice(0, 2)));
  await shot(p, 'E393');
  await p.$eval('#chgBox', e => { e.scrollTop += 1500; }); await b(); await sleep(200);
  const y = await p.$$eval('#chgBox section.jg', l => l[1].getBoundingClientRect().top); ok(y > 40 && y < 120, 'titre du groupe refermé hors de vue : ' + y);
  await b(); await p.click('#chgBox [data-top="x"]'); await p.$eval('#spVer', e => e.click()); await sleep(400);
  ok((await etat()).every(g => !g.ouvert), 'pas replié à la réouverture');
  await p.click('#chgBox [data-top="x"]'); await p.evaluate(() => { window.GROUPES = null; }); await p.$eval('#spVer', e => e.click()); await sleep(400);
  ok(!(await has(p, '#chgBox section.jg')) && (await p.$$eval('#chgBox h3', l => l.length)) === tout, 'liste à plat incomplète');
  return p;
});

T('E392', 'Nouveau dans l\'appli : rien la première fois, trois lignes une seule fois, OK, croix, retour, Échap et « Voir le détail » (#392)', async () => {
  const p = await page({ width: 320, height: 568, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW }, wait: 2500 });
  ok(!(await cls(p, '#nvM', 'on')), 'fenêtre dès la première ouverture');
  const de = await nvLu(p); ok(/^\d+\./.test(de || ''), 'rien de noté : ' + de);
  await relance(p); ok(!(await cls(p, '#nvM', 'on')), 'fenêtre sans nouveauté');
  await nvVu(p, '1.0'); await relance(p);
  ok(await cls(p, '#nvM', 'on'), 'pas de fenêtre pour un nouveau groupe'); ok(await nvLu(p) === de, 'pas noté à l\'affichage');
  ok((await p.$$eval('#nvD li', l => l.length)) === 3, 'trois lignes attendues');
  ok(await p.$eval('#nvM [data-nv="ok"]', e => { const r = e.getBoundingClientRect(); return r.top > 0 && r.bottom <= innerHeight; }), '« OK » hors de l\'écran');
  await shot(p, 'E392');
  await p.click('#nvM [data-nv="ok"]'); ok(!(await cls(p, '#nvM', 'on')), 'OK ne ferme pas'); await relance(p); ok(!(await cls(p, '#nvM', 'on')), 'revenue après OK');
  for (const [geste, faire] of [['croix', () => p.click('#nvM [data-nv="x"]')], ['Échap', () => p.keyboard.press('Escape')]]) {
    await nvVu(p, '1.0'); await relance(p); await faire(); await sleep(300); ok(!(await cls(p, '#nvM', 'on')), geste + ' ne ferme pas'); }
  await nvVu(p, '1.0'); await relance(p); await p.click('#nvM h2'); await p.goBack(); await sleep(600); ok(!(await cls(p, '#nvM', 'on')), '« retour » ne ferme pas');
  await nvVu(p, '1.0'); await relance(p); await p.click('#nvM [data-nv="detail"]'); await sleep(400);
  ok(await vis(p, '#chgBox') && !(await cls(p, '#nvM', 'on')), '« Voir le détail » n\'ouvre pas le journal');
  return p;
});

T('E4490', 'Idées : à partir de dix, le menu « Voir » filtre par famille ; il reste après un vote, s\'oublie en quittant la page (#449)', async () => {
  const ideas = {}; for (let i = 1; i <= 9; i++) ideas['i' + i] = { t: 'Idée ' + i, cat: i <= 3 ? 'resto' : 'plage', by: 'paul', at: i };
  const p = await page({ ...MOB, width: 320 }); await open(p, { me: 'paul', db: { crew: CREW, ideas } }); await crew(p, 'ideas');
  ok(!(await has(p, '#idf')), 'menu avant dix idées');
  ideas.i10 = { t: 'Idée 10', cat: 'rando', by: 'lea', at: 10 };
  const q = await page({ ...MOB, width: 320 }); await open(q, { me: 'paul', db: { crew: CREW, ideas } }); await crew(q, 'ideas');
  const liste = () => q.$$eval('#crB .lst [data-a="showIdea"] b', l => l.length);
  const choisit = async v => { await q.$eval('#idf', (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, v); await sleep(400); };
  ok((await q.$$eval('#idf option', l => l.map(o => o.textContent).join('|'))) === 'Voir : Tout|Manger et boire (3)|Se baigner (6)|Marcher et visiter (1)', 'menu : ' + await q.$$eval('#idf option', l => l.map(o => o.textContent).join('|')));
  await choisit('manger'); ok(await liste() === 3 && /3 sur 10/.test(await txt(q, '#crB .idn')), 'filtre : ' + await liste());
  await q.$eval('#crB [data-a="like"]', e => e.click()); await sleep(500); ok(await liste() === 3, 'filtre perdu au vote');
  await noOverflow(q, 'idées filtrées');
  await q.$eval('#crB [data-tout]', e => e.click()); await sleep(300); ok(await liste() === 10, '« Tout voir » sans effet');
  await choisit('marcher'); await ctab(q, 'polls'); await sleep(300); await ctab(q, 'ideas'); await sleep(300); ok(await liste() === 10, 'filtre gardé après avoir quitté la page');
  await p.ctx.close();
  return q;
});
T('E4160', 'Messages de l\'accueil : un double toucher sur « OK » ne traverse pas ; « OK, vu » tient sans mémoire ; texte agrandi, la fenêtre défile (#416)', async () => {
  const p = await page({ ...MOB, width: 320, height: 568 }); await open(p, { me: 'paul', db: { crew: CREW, news: { n1: { t: 'Annonce d’essai', at: Date.now() - 1000 } } }, wait: 2500 });
  await nvVu(p, '1.0'); await relance(p); ok(await cls(p, '#nvM', 'on'), 'fenêtre attendue');
  /* le second toucher tombe au même endroit, sur ce que la fenêtre cachait */
  const c = await p.$eval('#nvM .nvok', e => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await p.touchscreen.tap(...c); await sleep(150); await p.touchscreen.tap(...c); await sleep(900);
  ok(!(await cls(p, '#nvM', 'on')) && !(await cls(p, '#splash', 'off')) && !(await cls(p, '#infoP', 'on')) && !(await cls(p, '#crewP', 'on')), 'le second toucher a ouvert un autre écran');
  await p.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('plein'); }; });
  ok(await has(p, '[data-newsok]'), 'annonce attendue'); await p.$eval('[data-newsok]', e => e.click()); await sleep(400);
  ok(!(await has(p, '[data-newsok]')), 'l\'annonce reste après « OK, vu »');
  const d = await p.$eval('#nvM>div', e => { document.documentElement.style.fontSize = '24px'; e.style.fontSize = '22px'; document.getElementById('nvM').classList.add('on'); const r = e.getBoundingClientRect(); return { haut: r.top >= 0 && r.bottom <= innerHeight, defile: getComputedStyle(e).overflowY }; });
  ok(d.haut && d.defile === 'auto', 'fenêtre hors de l\'écran : ' + JSON.stringify(d));
  return p;
});
T('E3920', 'Nouveau dans l\'appli : rien par-dessus une autre fenêtre ou après un toucher, rien pour le visiteur (#392)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW }, wait: 2500 });
  await nvVu(p, '1.0'); await p.reload({ waitUntil: 'load' }); await p.mouse.click(5, 400); await sleep(2500);
  ok(!(await cls(p, '#nvM', 'on')) && await nvLu(p) === '1.0', 'fenêtre après un toucher, ou notée sans avoir été vue');
  await p.reload({ waitUntil: 'load' }); await p.evaluate(() => document.getElementById('infoB').click()); await sleep(2500);
  ok(!(await cls(p, '#nvM', 'on')) && await nvLu(p) === '1.0', 'fenêtre par-dessus les infos');
  await relance(p); ok(await cls(p, '#nvM', 'on'), 'la fois suivante, elle doit venir');
  /* « Urgences » reste au-dessus de la fenêtre : la toucher la ferme, les numéros ne s'ouvrent pas derrière */
  await nvVu(p, '1.0'); await relance(p); ok(await cls(p, '#nvM', 'on'), 'fenêtre attendue');
  const urg = await p.$$eval('#urgTop', l => l.find(b => b.offsetParent || getComputedStyle(b).position === 'fixed' && getComputedStyle(b).display !== 'none').id);
  await p.click('#' + urg); await sleep(600);
  ok(!(await cls(p, '#nvM', 'on')) && await cls(p, '#infoP', 'on'), 'urgences cachées derrière la fenêtre');
  const q = await page(); await open(q, { hash: 'v=demo', wait: 2500 });
  await nvVu(q, '1.0'); await relance(q); ok(!(await cls(q, '#nvM', 'on')), 'fenêtre pour un visiteur');
  return p;
});

/* =================== RECETTE =================== */
T('R1', 'Recette : bandeau, données et hors-ligne séparés de la production', async () => {
  // site de test complet (production + recette/) servi sur un second port
  const os = require('os'), path = require('path'), cp = require('child_process');
  const root = path.join(__dirname, '..', '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ion27rec-'));
  for (const f of ['index.html', 'sw.js', 'fb.js', 'config.js', 'manifest.webmanifest']) fs.copyFileSync(path.join(root, f), path.join(dir, f));
  for (const d of ['icons', 'photos', 'vendor', 'cartes']) fs.cpSync(path.join(root, d), path.join(dir, d), { recursive: true });
  cp.execFileSync('python3', [path.join(root, '_source/scripts/build_repo.py'), '--recette=' + path.join(dir, 'recette')], { stdio: 'ignore' });
  const port = 8766, srv = cp.spawn('python3', ['-m', 'http.server', String(port), '-d', dir], { stdio: 'ignore' });
  await sleep(800);
  const B = 'http://localhost:' + port;
  const p = await page();
  p.removeAllListeners('request'); p.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort());
  try {
    // la production connaît une invitation et un équipier
    await p.goto(B + '/index.html?local#k=vraiecle', { waitUntil: 'load' });
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('ion27db:vraiecle', JSON.stringify({ crew: { paul: { name: 'Paul' } } })); localStorage.setItem('ion27:me:vraiecle', 'paul'); });
    await p.reload({ waitUntil: 'load' }); await sleep(2500);
    ok(!(await p.evaluate(() => document.documentElement.classList.contains('isRec'))), 'bandeau recette en production');
    // la recette ne doit rien voir de tout ça
    await p.goto(B + '/recette/?local', { waitUntil: 'load' }); await sleep(2500);
    ok(await p.evaluate(() => document.documentElement.classList.contains('isRec') && window.RECETTE === true), 'pas de mode recette');
    ok(/RECETTE/.test(await p.evaluate(() => getComputedStyle(document.body, '::before').content)), 'bandeau absent');
    ok(/^Recette/.test(await p.title()), 'titre : ' + await p.title());
    ok(fs.readFileSync(path.join(dir, 'recette/icons/icon-192.png')).length !== fs.readFileSync(path.join(root, 'icons/icon-192.png')).length, 'icône de la recette identique à celle de l\'appli');
    await p.$eval('#spVer', e => e.click()); await sleep(400); // signalées seulement s'il y en a : juste après une mise en production, la recette n'a rien d'avance
  const log = fs.readFileSync(path.join(__dirname, '../../CHANGELOG.md'), 'utf8');
  const enAvance = log.match(/^Dans la vraie appli : (\S+)/m)[1] !== log.match(/^## (\S+)/m)[1];
  ok(/pas encore dans la vraie appli/.test(await txt(p, '#chgBox') || '') === enAvance, 'recette : versions absentes de la production mal signalées (en avance : ' + enAvance + ')');
    await p.$eval('#chgBox button', e => e.click()); await sleep(300);
    ok(/^essai-/.test(await p.evaluate(() => localStorage.getItem('ion27:k'))), 'pas de voyage d\'essai, ou la recette lit la clé de la production');
    if (await cls(p, '#whoM', 'on')) { await ferme(p); await sleep(500); }
    ok(/Où partons-nous/.test(await txt(p, '#lienH')), 'recette sans lien : pas l\'accueil « Aucun voyage »');
    await p.$eval('[data-acc="essai"]', e => e.click()); await sleep(300);
    await crew(p, 'crew');
    if (await cls(p, '#whoM', 'on')) { await ferme(p); await sleep(600); }
    await ctab(p, 'crew');
    ok(await vis(p, '#crB .btn[data-a="skGoogle"]'), 'recette sans lien : bouton Google absent');
    await p.$eval('#crB .btn[data-a="skGoogle"]', e => e.click()); await sleep(800);
    ok(await cls(p, 'html', 'isSk'), 'recette : pas skipper après connexion Google');
    ok(!/Bonjour Paul/.test(await txt(p, '#newsS') || ''), 'la recette voit l\'équipier de la production');
    await p.goto(B + '/recette/?local#k=essai', { waitUntil: 'load' }); await p.reload({ waitUntil: 'load' }); await sleep(2000);
    const keys = await p.evaluate(() => { const o = []; for (let i = 0; i < localStorage.length; i++) o.push(localStorage.key(i)); return o; });
    ok(keys.includes('rec:ion27:k'), 'clé recette non préfixée : ' + keys.join(', '));
    ok(keys.includes('ion27:k'), 'clé de production perdue');
    // service workers et caches séparés
    await p.reload({ waitUntil: 'load' }); await sleep(1500);
    const sw = await p.evaluate(() => navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL);
    ok(/\/recette\/sw\.js$/.test(sw || ''), 'recette contrôlée par : ' + sw);
    await p.goto(B + '/index.html', { waitUntil: 'load' }); await sleep(2500); await p.reload({ waitUntil: 'load' }); await sleep(1500);
    const sw2 = await p.evaluate(() => navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL);
    ok(/:\d+\/sw\.js$/.test(sw2 || ''), 'production contrôlée par : ' + sw2);
    const cs = await p.evaluate(() => caches.keys()); ok(cs.some(k => k.startsWith('ion27rec-')) && cs.some(k => k.startsWith('ion27-') && k !== 'ion27-fonts'), 'un des caches a été supprimé : ' + cs.join(', '));
    /* données d'essai : en recette seulement, puis retrait sans toucher au reste */
    ok(!/demoData|data-demo/.test(fs.readFileSync(path.join(root, 'index.html'), 'utf8')), 'la vraie appli contient les données d\'essai');
    const prod0 = await p.evaluate(() => localStorage.getItem('ion27db:vraiecle'));
    await p.goto(B + '/recette/?local#k=essai2&s=codeskipper123', { waitUntil: 'load' }); await p.reload({ waitUntil: 'load' }); await sleep(2500);
    const closeWho = async () => { if (await cls(p, '#whoM', 'on')) { await ferme(p); await sleep(500); } };
    await closeWho(); await crew(p, 'crew'); await closeWho(); await ctab(p, 'crew');
    /* dans la page de recette, localStorage ajoute « rec: » tout seul */
    const db = () => p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:essai2') || '{}'));
    const demoIds = d => Object.entries(d).flatMap(([c, o]) => Object.keys(o).filter(k => k.startsWith('demo-')).map(k => c + '/' + k));
    const mine = d => JSON.stringify(Object.fromEntries(Object.entries(d).filter(([c]) => c !== 'meta').map(([c, o]) => [c, Object.keys(o).filter(k => !k.startsWith('demo-')).sort()]).filter(x => x[1].length)));
    const before = mine(await db());
    await p.$eval('#demoB [data-demo="fill"]', e => e.click()); await sleep(2500);
    let d = await db();
    for (const c of ['crew', 'ideas', 'envies', 'polls', 'bring', 'docs', 'news', 'carnet', 'carnetp']) ok(Object.keys(d[c] || {}).some(k => k.startsWith('demo-')), 'rien dans ' + c);
    ok(d.boat && d.boat.fiche && d.boat.fiche.mmsi === '237000000', 'fiche du bateau non remplie');
    ok(Object.values(d.carnet).some(x => /^data:image\/jpeg/.test(x.img)), 'carnet sans photo');
    for (const t of ['ideas', 'polls', 'bring', 'docs', 'crew']) { await ctab(p, t); ok(!/cet onglet a planté/.test(await txt(p, '#crB') || ''), 'onglet planté : ' + t); }
    ok(/Alice \(essai\)/.test(await txt(p, '#crB')), 'faux équipiers absents');
    /* le carnet n'est dessiné qu'à l'écran (#315) : l'ouvrir pour de bon */
    await p.$eval('#infoB', e => e.click()); await sleep(500);
    await p.$eval('#itabs [data-t="carnet"]', e => e.click()); await sleep(400);
    ok(!/planté/.test(await txt(p, '#cnB')) && /Notre semaine/.test(await txt(p, '#cnB')), 'carnet avec les données d\'essai');
    const jt = Object.values(d.carnet).find(x => x.text && x.day && !x.wx).day; await jourC(p, jt);
    ok(!/planté/.test(await txt(p, '#cnB')) && /Essai :/.test(await txt(p, '#cnB')), 'jour du carnet avec les données d\'essai');
    await p.$eval('#inX', e => e.click()); await sleep(500);
    await p.screenshot({ path: SHOTS + '/R1-essai.png' });
    /* lieux notés et livre de bord d'essai (#315) */
    ok(d.carnet['bord-lun'] && d.carnet['pos-demo-1'], 'ni lieu ni livre de bord d\'essai');
    await p.$eval('#infoB', e => e.click()); await sleep(500); await p.$eval('#itabs [data-t="carnet"]', e => e.click()); await sleep(400);
    await jourC(p, 'lun'); ok(/Livre de bord/.test(await txt(p, '#cnB .cnbord')) && /Skorpios/.test(await txt(p, '#cnB')), 'jour d\'essai : ' + await txt(p, '#cnB'));
    await p.$eval('#inX', e => e.click()); await sleep(500);
    /* météo d'essai (#35) : celle corrigée à la main n'est plus d'essai, « Retirer » la garde */
    ok(d.carnet['meteo-sam'] && d.carnet['meteo-dim'] && d.carnet['meteo-dim'].demo, 'météo d\'essai absente');
    await p.evaluate(() => { const k = 'ion27db:essai2', x = JSON.parse(localStorage.getItem(k)); x.carnet['meteo-dim'] = { day: 'dim', wx: { kn: 3, dir: null, code: 0, t: 26 }, spot: '', auto: false }; localStorage.setItem(k, JSON.stringify(x)); dispatchEvent(new StorageEvent('storage', { key: 'rec:' + k })); });
    await p.reload({ waitUntil: 'load' }); await sleep(2500); await closeWho(); await crew(p, 'crew'); await closeWho(); await ctab(p, 'crew');
    await p.$eval('#demoB [data-demo="clear"]', e => e.click()); await sleep(1200);
    d = await db();
    ok(!d.carnet['meteo-sam'] && d.carnet['meteo-dim'] && d.carnet['meteo-dim'].wx.kn === 3, 'retrait de la météo d\'essai : ' + Object.keys(d.carnet).join());
    delete d.carnet['meteo-dim']; if (!Object.keys(d.carnet).length) delete d.carnet;
    ok(!(d.boat || {}).fiche, 'la fiche du bateau fictive est restée');
    ok(!(d.carnet || {})['bord-lun'] && !(d.carnet || {})['pos-demo-1'], 'lieu ou livre de bord d\'essai restés');
    ok(!demoIds(d).length, 'restes : ' + demoIds(d).join(', '));
    ok(mine(d) === before, 'une saisie à la main a disparu : ' + mine(d) + ' au lieu de ' + before);
    await p.goto(B + '/index.html', { waitUntil: 'load' }); await sleep(1500);
    ok(prod0 && await p.evaluate(() => localStorage.getItem('ion27db:vraiecle')) === prod0, 'les données de la vraie appli ont changé');
    p.errs = p.errs.filter(e => !/Failed to load|net::/i.test(e));
  } finally { srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
  return p;
});

T('P7', 'Carte : sur un petit écran, toute la semaine est visible au-dessus des cartes', async () => {
  let p;
  for (const [width, height] of [[375, 553], [390, 660]]) {
    if (p) await p.ctx.close();
    p = await page({ width, height, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW } }); await enter(p); await sleep(1500);
    const out = await p.evaluate(() => {
      const top = document.getElementById('map').getBoundingClientRect().top, bottom = document.getElementById('dock').getBoundingClientRect().top; let n = 0;
      document.querySelectorAll('#rtG .seg .ln').forEach(e => { const k = e.parentNode.dataset.s; if (k === 'sam1' || k[0] === 'L') return;
        const L = e.getTotalLength(), m = e.getScreenCTM(); for (let i = 0; i <= 20; i++) { const q = e.getPointAtLength(L * i / 20).matrixTransform(m); if (q.x < 0 || q.x > innerWidth || q.y < top || q.y > bottom) n++; } });
      return n;
    });
    ok(out === 0, width + '×' + height + ' : ' + out + ' points du parcours hors champ');
  }
  return p;
});
T('R3', 'Page des règles : trouve les voyages du téléphone, ne montre aucune clé, n\'appelle rien', async () => {
  const os = require('os'), path = require('path'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ion27rg-'));
  require('child_process').execFileSync('python3', [path.join(__dirname, '../scripts/regles/page.py'), dir], { stdio: 'ignore' });
  let html = fs.readFileSync(path.join(dir, 'recette/regles.html')); const { empreinte } = require('../scripts/regles/regles.js');
  const p = await page(), url = BASE + '/recette/regles.html', appels = [];
  p.removeAllListeners('request'); p.on('request', r => { if (r.url() === url) return r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: html }); appels.push(r.url()); r.abort(); });
  const ouvrir = async mem => { await p.goto(url); await p.evaluate(m => { localStorage.clear(); for (const k in m) localStorage.setItem(k, m[k]); }, mem); await p.reload(); await sleep(300); };
  /* le texte se copie en morceaux (le collage d'un téléphone coupe les longs textes) : mis bout à bout, il doit être entier */
  const copie = async b => { await p.click(b); await sleep(300); let t = ''; const n = await p.$$eval('#parts button', l => l.length); ok(n > 1, 'pas de morceaux');
    for (let i = 0; i < n; i++) { await p.evaluate(i => document.querySelectorAll('#parts button')[i].click(), i); await sleep(150); const m = await p.$eval('#texte', e => e.value); ok(m && m.length < 12000, 'morceau de ' + m.length); t += m; }
    ok(t.split('\n').filter(l => /^service cloud\.firestore/.test(l)).length === 1 && t.trimEnd().length > 30000, 'texte incomplet'); return t; };
  // la vraie appli et la recette, chacune avec sa clé
  await ouvrir({ 'ion27:k': 'clevraie12', 'rec:ion27:k': 'essai-recette' });
  const t = await copie('#copie'), tout = t + await p.$eval('body', e => e.innerText);
  ok(t.includes("in ['" + await empreinte('clevraie12') + "', '" + await empreinte('essai-recette') + "']"), 'empreintes absentes du texte');
  ok(!/clevraie12|essai-recette|@@/.test(tout), 'clé ou repère visible');
  ok(!/[0-9a-f]{64}/.test(await copie('#retour')), 'le retour arrière limite encore');
  await noOverflow(p, 'Règles'); await shot(p, 'R3-regles');
  // recette seule : pas de copie, elle couperait l'équipage ; un lien visiteur ne compte pas, le vrai lien si
  await ouvrir({ 'rec:ion27:k': 'essai-recette' });
  const bloque = () => p.$eval('#copie', e => e.disabled), lien = async v => { await p.$eval('#lien', (e, v) => { e.value = v; }, v); await p.click('#ajout'); await sleep(300); };
  ok(await bloque(), 'copie possible sans la vraie appli');
  await lien('https://francaron-arch.github.io/croisiere-ionienne/#v=visiteur'); ok(await bloque(), 'lien visiteur accepté');
  await lien('https://francaron-arch.github.io/croisiere-ionienne-recette/#k=autrevoyage'); ok(await bloque(), 'un lien de recette débloque la copie');
  await lien('https://exemple.fr/croisiere-ionienne/#k=clevraie12'); ok(await bloque(), 'lien d\'un autre site accepté');
  await lien('https://francaron-arch.github.io/croisiere-ionienne/#k=clevraie12'); ok(!(await bloque()), 'copie bloquée avec le vrai lien');
  ok((await copie('#copie')).includes(await empreinte('clevraie12')), 'lien collé absent du texte');
  // dernier lien ouvert = un essai : le vrai voyage reste proposé et coché, l'essai non
  await ouvrir({ 'ion27:k': 'test', 'ion27:me:clevraie12': 'paul', 'ion27:sk:clevraie12': '1' });
  const u = await copie('#copie'); ok(u.includes(await empreinte('clevraie12')) && !u.includes(await empreinte('test')), 'mauvais voyages déclarés');
  await p.click('#liste label:nth-of-type(2) input'); ok(await bloque(), 'copie possible sans voyage coché');
  // lien collé dans une phrase
  await ouvrir({}); await lien('Voici (https://francaron-arch.github.io/croisiere-ionienne/#k=clevraie12).'); ok((await copie('#copie')).includes(await empreinte('clevraie12')), 'ponctuation prise dans la clé');
  await p.click('#liste label input'); ok(!(await p.$eval('#texte', e => e.value)), 'texte périmé gardé après un changement de liste');
  // avec les règles d'avant fournies : le retour arrière rend celles-là, limitées aux mêmes voyages
  const modele = fs.readFileSync(path.join(__dirname, '../../firestore.rules'), 'utf8'), vieux = path.join(dir, 'avant.rules'); fs.writeFileSync(vieux, modele + '\n// texte d\'avant </script>\n');
  require('child_process').execFileSync('python3', [path.join(__dirname, '../scripts/regles/page.py'), dir, vieux], { stdio: 'ignore' }); html = fs.readFileSync(path.join(dir, 'recette/regles.html'));
  await ouvrir({ 'ion27:k': 'clevraie12' }); const r = await copie('#retour'); ok(/texte d'avant <\/script>/.test(r) && r.includes(await empreinte('clevraie12')), 'retour arrière : pas les règles d\'avant'); ok(!/texte d'avant/.test(await copie('#copie')), 'nouvelles règles mêlées aux anciennes');
  await p.click('#liste label input'); ok(await p.$eval('#retour', e => e.disabled), 'retour arrière possible sans voyage coché');
  ok(!appels.filter(u => !u.endsWith('/favicon.ico')).length, 'appels réseau : ' + appels.join());
  return p;
});
T('X7', '« Forcer la mise à jour » ne vide que les copies hors ligne de cette appli', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  await p.evaluate(async () => { await navigator.serviceWorker.ready; for (const k of ['ion27rec-autre', 'ion27-fonts', 'ion27-vieux']) await (await caches.open(k)).put('x', new Response('x')); });
  await p.click('#spVer'); await sleep(400);
  await p.evaluate(() => [...document.querySelectorAll('#chgBox button')].find(b => /technique/.test(b.textContent)).click()); await sleep(400);
  await Promise.all([p.waitForNavigation({ waitUntil: 'load' }), p.click('[data-d="upd"]')]);
  const cs = await p.evaluate(() => caches.keys());
  ok(cs.includes('ion27rec-autre'), 'cache de la recette effacé : ' + cs.join(', '));
  ok(cs.includes('ion27-fonts'), 'cache des polices effacé : ' + cs.join(', '));
  ok(!cs.includes('ion27-vieux'), 'ancien cache de l’appli gardé : ' + cs.join(', '));
  return p;
});
T('X8', '« Forcer la mise à jour » avec l\'appli ouverte deux fois : la copie hors ligne reste complète', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  await p.evaluate(() => navigator.serviceWorker.ready); await sleep(2000);
  const count = () => p.evaluate(async () => { let n = 0; for (const k of await caches.keys()) if (k.startsWith('ion27-') && k !== 'ion27-fonts') n += (await (await caches.open(k)).keys()).length; return n; });
  const full = await count(); ok(full > 20, 'copie hors ligne incomplète dès le départ : ' + full);
  /* seconde fenêtre (onglet du navigateur à côté de l'appli installée) : elle bloquait la réinstallation */
  const q = await p.browserContext().newPage(); await q.goto(p.url(), { waitUntil: 'load' }); await sleep(1500);
  await p.bringToFront(); await p.click('#spVer'); await sleep(400);
  await p.evaluate(() => [...document.querySelectorAll('#chgBox button')].find(b => /technique/.test(b.textContent)).click()); await sleep(400);
  await Promise.all([p.waitForNavigation({ waitUntil: 'load' }), p.click('[data-d="upd"]')]);
  await sleep(2500); const n = await count(); await q.close();
  ok(n === full, 'copie hors ligne après mise à jour forcée : ' + n + ' fichiers sur ' + full);
  return p;
});

/* Mise à jour légère (#161) : un site d'essai dont on change les fichiers, qui note chaque demande reçue.
   `panne(f, url)` rend un contenu à servir à la place, ou "coupe" pour fermer la connexion sans répondre, ou 404. */
async function siteMaj() {
  const http = require('http'), path = require('path'), os = require('os'), { createHash } = require('crypto');
  const root = path.join(__dirname, '..', '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ion27maj-'));
  for (const f of ['index.html', 'sw.js', 'fb.js', 'config.js', 'manifest.webmanifest', 'icons', 'photos', 'vendor', 'cartes']) fs.cpSync(path.join(root, f), path.join(dir, f), { recursive: true });
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg' };
  const s = { dir, recu: [], panne: null, coupe: false };
  const srv = http.createServer((q, r) => { const f = decodeURIComponent(q.url.split('?')[0]).slice(1) || 'index.html';
    /* l'installation contourne le cache du navigateur (cache:"reload"), l'ouverture de la page seulement le revalide */
    s.recu.push({ f, url: q.url, install: q.headers.pragma === 'no-cache' });
    const mal = s.coupe ? 'coupe' : s.panne && s.panne(f, q.url); if (mal === 'coupe') return q.socket.destroy(); if (mal === 404) { r.statusCode = 404; return r.end(); }
    const abs = path.resolve(dir, f); if (!abs.startsWith(dir + path.sep) || !fs.existsSync(abs)) { r.statusCode = 404; return r.end(); }
    r.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream'); const rendre = () => r.end(mal || fs.readFileSync(abs));
    if (f === s.lent) setTimeout(rendre, 6000); else rendre(); });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  s.base = 'http://localhost:' + srv.address().port;
  const sw = () => fs.readFileSync(path.join(dir, 'sw.js'), 'utf8'), LISTE = /FILES=(\{[^}]*\})/;
  s.liste = () => JSON.parse(sw().match(LISTE)[1]);
  /* publie une version : fichiers changés ou retirés (null), empreintes et nom du cache refaits comme par build_repo.py */
  s.publie = (changes, v) => { const l = s.liste();
    for (const f in changes) { if (changes[f] === null) { delete l[f]; fs.rmSync(path.join(dir, f)); continue; }
      fs.writeFileSync(path.join(dir, f), changes[f]); l[f] = createHash('sha256').update(changes[f]).digest('hex').slice(0, 16); }
    fs.writeFileSync(path.join(dir, 'sw.js'), sw().replace(LISTE, () => 'FILES=' + JSON.stringify(l)).replace(/V=P\+"[^"]*"/, 'V=P+"' + v + '"')); s.recu = []; };
  s.lit = f => fs.readFileSync(path.join(dir, f));
  s.fin = () => { srv.closeAllConnections(); srv.close(); fs.rmSync(dir, { recursive: true, force: true }); };
  /* page ouverte, première copie complète */
  s.ouvre = async () => { const p = await page(); p.removeAllListeners('request'); p.on('request', r => r.url().startsWith(s.base) ? r.continue() : r.abort());
    await p.goto(s.base + '/index.html?local#k=demo', { waitUntil: 'load' }); await p.evaluate(() => navigator.serviceWorker.ready);
    /* un panneau s'ouvre seul après deux secondes et ajoute une page à l'historique. Rechargé à l'instant même, Chrome se trompe de place :
       le « retour » de l'appli sort alors vers about:blank, où « caches » n'existe pas (#312, 6 fois sur 100). On attend donc ce panneau. */
    await p.waitForFunction(() => history.state && history.state.ion > 0, { timeout: 15000 }); await sleep(500);
    await p.reload({ waitUntil: 'load' }); await sleep(1500); return p; };
  /* la page se recharge seule quand la nouvelle version prend la main : une lecture coupée se rejoue */
  s.dans = async (p, f, ...a) => { for (let i = 0; ; i++) try { return await p.evaluate(f, ...a); } catch (e) { if (i > 9 || !/context|navigat|detached/i.test(e.message)) throw e; await sleep(400); } };
  s.caches = p => s.dans(p, () => caches.keys());
  s.maj = p => s.dans(p, () => navigator.serviceWorker.getRegistration().then(r => r.update()).then(() => 1, () => 0));
  s.attend = async (p, v) => { for (let i = 0; i < 60; i++) { const k = await s.caches(p); if (k.includes('ion27-' + v) && !k.some(x => x.startsWith('ion27-') && x !== 'ion27-' + v && x !== 'ion27-fonts')) { await sleep(1500); return; } await sleep(250); }
    throw new Error('version ' + v + ' pas installée : ' + (await s.caches(p)).join(', ')); };
  /* ce qui cloche dans la copie gardée : fichier absent, mauvais contenu, ou type perdu (un script serait refusé hors ligne) */
  s.defauts = (p, v) => s.dans(p, async (v, l) => { const c = await caches.open('ion27-' + v), o = [];
    for (const f in l) { const r = await c.match(f); if (!r) { o.push(f + ' absent'); continue; }
      const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await r.clone().arrayBuffer()))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
      if (h !== l[f]) o.push(f + ' mauvais contenu'); const t = r.headers.get('content-type') || ''; if (/\.js$/.test(f) && !/javascript/.test(t) || /\.jpg$/.test(f) && !/image/.test(t)) o.push(f + ' type ' + t); }
    return o; }, v, s.liste());
  s.demandes = () => s.recu.filter(x => x.install && x.f !== 'sw.js').map(x => x.f).sort();
  return s;
}
const PH1 = 'photos/abelike.jpg', PH2 = 'photos/kioni.jpg', PH3 = 'photos/afales.jpg', PH4 = 'photos/atokos.jpg';

T('X10', 'Mise à jour : seuls les fichiers changés, retirés ou abîmés bougent ; tout marche ensuite sans réseau (#161)', async () => {
  const s = await siteMaj();
  try {
    const p = await s.ouvre(), page1 = s.lit('index.html').toString();
    await p.evaluate(async () => { for (const k of ['ion27rec-autre', 'ion27-fonts']) await (await caches.open(k)).put('x', new Response('x')); });
    /* la recette a la même photo : elle ne doit pas servir à la vraie appli */
    await p.evaluate(async f => { const r = await caches.match(f); await (await caches.open('ion27rec-autre')).put(f, r); }, PH4);
    /* 1. la page seule change */
    s.publie({ 'index.html': page1 + '<!-- v2 -->' }, 'v2'); await s.maj(p); await s.attend(p, 'v2');
    let d = s.demandes(); ok(d.every(f => f === 'index.html') && d.length <= 1, 'page seule changée, l\'installation a demandé : ' + d.join(', '));
    ok(!s.recu.some(x => /photos|vendor|fb\.js/.test(x.f)), 'fichiers inchangés redemandés');
    let m = await s.defauts(p, 'v2'); ok(!m.length, 'copie v2 : ' + m.join(', '));
    /* 2. une photo change, une est retirée, une copie est abîmée, une manque */
    await p.evaluate(async (a, b) => { const c = await caches.open('ion27-v2'); await c.put(a, new Response('abîmée', { headers: { 'content-type': 'image/jpeg' } })); await c.delete(b); }, PH3, PH4);
    s.publie({ 'index.html': page1 + '<!-- v3 -->', [PH1]: s.lit('photos/dimosari.jpg'), [PH2]: null }, 'v3'); await s.maj(p); await s.attend(p, 'v3');
    d = s.demandes().filter(f => f !== 'index.html'); ok(d.join() === [PH1, PH3, PH4].sort().join(), 'demandés : ' + d.join(', '));
    m = await s.defauts(p, 'v3'); ok(!m.length, 'copie v3 : ' + m.join(', '));
    ok(!(await s.dans(p, f => caches.open('ion27-v3').then(c => c.match(f)).then(Boolean), PH2)), 'photo retirée recopiée');
    const k = await s.caches(p); ok(k.includes('ion27rec-autre') && k.includes('ion27-fonts'), 'cache de la recette ou des polices effacé : ' + k.join(', '));
    /* 3. sans réseau */
    s.coupe = true; await p.reload({ waitUntil: 'load' }); await sleep(1500);
    ok(await has(p, '#goB'), 'accueil absent sans réseau');
    const ko = await p.evaluate(async l => { const o = []; for (const f of l) { const i = new Image(); i.src = f; await i.decode().catch(() => o.push(f)); } return o; }, Object.keys(s.liste()).filter(f => /^photos/.test(f)));
    ok(!ko.length, 'photos absentes sans réseau : ' + ko.join(', '));
    await enter(p); ok(await has(p, '#cards .card'), 'programme absent sans réseau'); return p;
  } finally { s.fin(); }
});

T('X11', 'Mise à jour coupée, ou fichier inattendu : l\'ancienne copie reste, puis ça reprend sans tout refaire (#161)', async () => {
  const s = await siteMaj();
  try {
    const p = await s.ouvre(), page1 = s.lit('index.html').toString(), n1 = s.lit('photos/dimosari.jpg'), n2 = s.lit('photos/foki.jpg');
    const avant = (await s.caches(p)).find(k => k.startsWith('ion27-'));
    /* 1. une photo arrive, l'autre est coupée */
    s.publie({ 'index.html': page1 + '<!-- v2 -->', [PH1]: n1, [PH2]: n2 }, 'v2'); s.panne = f => f === PH2 && 'coupe';
    await s.maj(p); await sleep(2500);
    ok((await s.caches(p)).includes(avant), 'ancienne copie effacée après une coupure');
    s.coupe = true; await p.reload({ waitUntil: 'load' }); await sleep(1500); ok(await has(p, '#goB'), 'l\'appli ne s\'ouvre plus après une mise à jour coupée');
    const ph = await p.evaluate(async l => { const o = []; for (const f of l) { const i = new Image(); i.src = f; await i.decode().catch(() => o.push(f)); } return o; }, Object.keys(s.liste()).filter(f => /^photos/.test(f)));
    ok(!ph.length, 'photos perdues après une mise à jour coupée : ' + ph.join(', '));
    /* 2. le réseau revient, mais le serveur rend l'ancienne photo, deux fois */
    s.coupe = false; s.panne = f => f === PH2 && n1; s.recu = []; await s.maj(p); await sleep(2500);
    ok(s.demandes().join() === [PH2, PH2].join(), 'reprise : demandés ' + s.demandes().join(', '));
    ok((await s.caches(p)).includes(avant), 'fichier inattendu accepté');
    /* 3. bon au second essai : rangé sous son nom normal */
    s.panne = (f, u) => f === PH2 && !/\?h=/.test(u) && n1; s.recu = []; await s.maj(p); await s.attend(p, 'v2');
    ok(s.demandes().every(f => f === PH2), 'déjà reçus et redemandés : ' + s.demandes().join(', '));
    let m = await s.defauts(p, 'v2'); ok(!m.length, 'copie v2 : ' + m.join(', '));
    /* 4. une photo « introuvable » au premier essai (réponse encore en mémoire chez l'hébergeur) */
    s.publie({ [PH3]: n2 }, 'v3'); s.panne = (f, u) => f === PH3 && !/\?h=/.test(u) && 404; await s.maj(p); await s.attend(p, 'v3');
    m = await s.defauts(p, 'v3'); ok(!m.length, 'copie v3 : ' + m.join(', ')); return p;
  } finally { s.fin(); }
});

T('X12', '« Forcer la mise à jour » redemande tout, même pendant une installation, sans jamais remplacer une bonne copie par une mauvaise (#161)', async () => {
  const s = await siteMaj();
  try {
    const p = await s.ouvre(), tous = Object.keys(s.liste()).sort(), page1 = s.lit('index.html').toString();
    const forcer = () => s.dans(p, async () => { const r = await navigator.serviceWorker.getRegistration(), w = r.installing || r.waiting || r.active;
      return new Promise(fin => { const c = new MessageChannel(); c.port1.onmessage = m => fin(m.data); setTimeout(() => fin('muet'), 15000); w.postMessage({ remplir: true }, [c.port2]); }); });
    s.publie({}, 'v1'); await s.maj(p); await s.attend(p, 'v1'); ok(!s.demandes().length, 'rien n\'a changé, demandés : ' + s.demandes().join(', '));
    s.recu = []; ok(await forcer() === true, '« Forcer » a échoué'); ok(s.demandes().join() === tous.join(), '« Forcer » n\'a pas tout redemandé : ' + s.demandes().length + ' sur ' + tous.length);
    s.panne = f => f === PH1 && Buffer.from('<html>portail wifi</html>'); ok(await forcer() === false, '« Forcer » dit oui avec un mauvais fichier');
    let m = await s.defauts(p, 'v1'); ok(!m.length, 'bonne copie écrasée : ' + m.join(', ')); s.panne = null;
    /* pendant l'installation : le ménage de « Forcer » efface les anciens caches qu'elle est en train de lire */
    s.publie({ 'index.html': page1 + '<!-- v2 -->' }, 'v2');
    await s.dans(p, async () => { const r = await navigator.serviceWorker.getRegistration(); await new Promise(ok => { r.addEventListener('updatefound', () => { r.installing.postMessage({ remplir: true }); ok(); }); r.update(); }); });
    await s.attend(p, 'v2'); m = await s.defauts(p, 'v2'); ok(!m.length, 'copie incomplète : ' + m.join(', '));
    s.coupe = true; await p.reload({ waitUntil: 'load' }); await sleep(1200); ok(await has(p, '#goB'), 'appli absente sans réseau'); return p;
  } finally { s.fin(); }
});

T('X290', 'Journal technique : une mise à jour automatique ratée est écrite avec sa raison, une réussie non (#290)', async () => {
  const s = await siteMaj();
  try {
    const p = await s.ouvre(), page1 = s.lit('index.html').toString();
    const lignes = () => s.dans(p, () => (JSON.parse(localStorage.getItem('ion27:log')) || []).map(r => r[2]).filter(t => /mise à jour ratée|copie hors ligne non installée|recherche de mise à jour/.test(t)));
    const attend = async n => { for (let i = 0; i < 40 && (await lignes()).length < n; i++) await sleep(250); return lignes(); };
    /* Le navigateur peut retenter seul une mise à jour ratée : chaque tentative réelle a sa ligne (#566). Une tentative
       se voit au serveur (le fichier en panne redemandé) : jamais plus de lignes neuves que de tentatives, au moins une. */
    let vues = 0, deja = 0;
    const essais = () => s.recu.slice(deja).filter(x => x.install && x.f === PH1 && !x.url.includes('?')).length;
    const repere = async () => { vues = (await lignes()).length; deja = s.recu.length; };
    const neuves = async () => { await attend(vues + 1); await sleep(700); const n = (await lignes()).slice(vues), e = essais(); await repere(); return Object.assign(n, { e }); };
    const toutes = (L, f) => L.length >= 1 && L.length <= L.e && L.every(f);
    ok(!(await lignes()).length, 'ligne d\'échec dès le départ : ' + (await lignes()).join(' / '));
    /* 1. une photo nouvelle est remplacée par la page d'un portail wifi */
    s.publie({ 'index.html': page1 + '<!-- v2 -->', [PH1]: s.lit('photos/dimosari.jpg') }, 'v2'); deja = 0; s.panne = f => f === PH1 && Buffer.from('<html>portail wifi</html>');
    await s.maj(p); let l = await neuves();
    ok(toutes(l, t => /mise à jour ratée : copie hors ligne non refaite, l'ancienne est gardée · version à l'écran : v\d/.test(t) && t.includes(PH1 + ' : contenu inattendu')), 'échec mal écrit : ' + l.join(' / '));
    /* 2. connexion coupée pendant le téléchargement : la raison nomme le fichier */
    s.panne = f => f === PH1 && 'coupe'; await s.maj(p); l = await neuves();
    /* une seconde tentative tardive du cas 1 ne suffit pas : il faut la ligne de la coupure elle-même */
    ok(toutes(l, t => /mise à jour ratée/.test(t) && t.includes(PH1 + ' : ')) && l.some(t => !t.includes('contenu inattendu')), 'coupure mal écrite : ' + l.join(' / '));
    /* 3. la mise à jour réussit : aucune ligne de plus */
    s.panne = null; await sleep(1500); await repere(); await s.maj(p); await s.attend(p, 'v2');
    ok((await lignes()).length === vues, 'ligne d\'échec après une réussite : ' + (await lignes()).join(' / '));
    /* 4. la recherche elle-même échoue, deux fois de suite : une seule ligne */
    s.coupe = true; for (let i = 0; i < 2; i++) { await s.dans(p, () => { document.dispatchEvent(new Event('visibilitychange')); }); await sleep(1200); }
    l = (await lignes()).slice(vues); ok(l.length === 1 && /recherche de mise à jour impossible · version à l'écran : v\d/.test(l[0]), 'recherche ratée mal écrite : ' + l.join(' / '));
    /* 5. première visite ratée : une seule ligne, et pas de « recherche impossible » ensuite, faute de copie */
    s.coupe = false; deja = s.recu.length; s.panne = f => f === PH1 && Buffer.from('<html>portail wifi</html>');
    const q = await page(); q.removeAllListeners('request'); q.on('request', r => r.url().startsWith(s.base) ? r.continue() : r.abort());
    await q.goto(s.base + '/index.html?local#k=demo', { waitUntil: 'load' }); await sleep(3000);
    await s.dans(q, () => { document.dispatchEvent(new Event('visibilitychange')); }); await sleep(1200);
    const n = await s.dans(q, () => (JSON.parse(localStorage.getItem('ion27:log')) || []).map(r => r[2]).filter(t => /mise à jour ratée|copie hors ligne non installée|recherche de mise à jour/.test(t)));
    ok(toutes(Object.assign(n, { e: essais() }), t => /copie hors ligne non installée/.test(t)), 'première visite : ' + n.join(' / '));
    /* 6. échec avant la fin du chargement de la page (une image qui traîne) : la ligne est écrite quand même */
    s.panne = null; await p.reload({ waitUntil: 'load' }); await sleep(1500);
    const avant = (await lignes()).length;
    s.publie({ 'index.html': page1.replace('</body>', '<img src="lente.png" alt=""></body>'), [PH3]: s.lit('photos/foki.jpg') }, 'v3');
    fs.copyFileSync(require('path').join(s.dir, 'icons', fs.readdirSync(require('path').join(s.dir, 'icons'))[0]), require('path').join(s.dir, 'lente.png'));
    s.lent = 'lente.png'; s.panne = f => f === PH3 && Buffer.from('<html>portail wifi</html>'); await p.reload({ waitUntil: 'load' }); await sleep(1500);
    /* le navigateur peut tenter deux fois pendant ce rechargement : une ligne par tentative, au moins une */
    const tard = (await lignes()).slice(avant); ok(tard.length >= 1 && tard.every(t => t.includes(PH3)), 'échec avant « load » : ' + tard.join(' / ')); s.lent = null;
    return p;
  } finally { s.fin(); }
});

T('X288', 'Hors ligne : une fausse réponse « OK » ne remplace jamais la bonne copie (#288)', async () => {
  const s = await siteMaj(); let p, etape = 'ouverture';
  try {
    p = await s.ouvre(); const page1 = s.lit('index.html').toString(), app = s.base + '/index.html?local#k=demo';
    const faux = Buffer.from('<html><body>portail wifi</body></html>');
    /* après chaque chargement, on attend le panneau qui s'ouvre seul avant de recharger ou de lire la copie : rechargée à cet instant,
       Chrome sort vers about:blank, où « caches » n'existe pas (#312, #653). Une page qui n'est pas l'appli : rien à attendre, l'essai le dira. */
    const pose = async () => { await p.waitForFunction(() => !document.getElementById('goB') || document.querySelector('#whoM.on') && history.state && history.state.ion > 0, { timeout: 15000 }); await sleep(500); };
    const recharge = async () => { await p.reload({ waitUntil: 'load' }); await pose(); };
    const horsLigne = async quand => { s.coupe = true; await p.goto('about:blank'); await p.goto(app, { waitUntil: 'load' }); await pose();
      ok(await has(p, '#goB'), 'appli absente sans réseau ' + quand); s.coupe = false; };
    await pose(); // l'ouverture recharge aussi une fois
    etape = '1 fausse page';
    /* 1. une page « OK » qui n'est pas l'appli : ni affichée, ni gardée */
    s.panne = f => f === 'index.html' && faux; await recharge();
    ok(await has(p, '#goB'), 'fausse page affichée à la place de la copie'); s.panne = null; await horsLigne('après une fausse page');
    etape = '2 photo ouverte en page';
    /* 2. un autre fichier du site ouvert comme une page */
    await p.goto(s.base + '/' + PH1, { waitUntil: 'load' }); await sleep(800); await horsLigne('après une photo ouverte en page');
    ok(await p.evaluate(async () => (await (await caches.match('index.html')).text()).includes('id="goB"')), 'la photo a remplacé la page gardée');
    etape = '3 fausse photo';
    /* 3. photo absente de la copie, fausse réponse, puis site sain */
    const photo = () => p.evaluate(async f => { const r = await fetch(f); return (await r.arrayBuffer()).byteLength; }, PH1);
    await p.evaluate(async f => { for (const k of await caches.keys()) await (await caches.open(k)).delete(f); }, PH1);
    s.panne = f => f === PH1 && faux; ok(await photo() === faux.length, 'fausse réponse non reçue'); await sleep(800); s.panne = null;
    ok(await photo() === s.lit(PH1).length, 'fausse photo gardée'); await sleep(800);
    s.coupe = true; ok(await photo() === s.lit(PH1).length, 'vraie photo pas gardée'); s.coupe = false;
    etape = '4 faux réglages';
    /* 4. fichier de réglages : la copie reste bonne */
    s.panne = f => f === 'config.js' && faux; await recharge(); s.panne = null; await horsLigne('après de faux réglages');
    ok(await p.evaluate(() => !!window.FIREBASE_CONFIG), 'réglages perdus');
    const reglages = () => p.evaluate(async () => (await (await caches.match('config.js')).text()));
    const bons = await reglages();
    s.panne = f => f === 'config.js' && Buffer.from(bons.slice(0, bons.indexOf('projectId') + 20)); await recharge(); s.panne = null;
    ok(await reglages() === bons, 'réglages coupés en route gardés');
    etape = '5 page plus récente';
    /* 5. une page plus récente que la liste reste acceptée et gardée */
    s.panne = f => f === 'index.html' && Buffer.from(page1 + '<!-- plus récente -->'); await recharge(); s.panne = null;
    ok(await p.evaluate(async () => (await (await caches.match('index.html')).text()).includes('<!-- plus récente -->')), 'nouvelle page pas gardée');
    return p;
  } catch (e) { e.message += ' (étape ' + etape + ', page ' + (p ? p.url() : 'pas ouverte') + ')'; throw e; }
  finally { s.fin(); }
});

/* le GPS est simulé : aucune vraie position n'est lue */
T('P6', 'Ma position : point et distance à la demande, coupé au second toucher', async () => {
  const p = await page(); await p.ctx.overridePermissions(BASE, ['geolocation']);
  await p.setGeolocation({ latitude: 38.50, longitude: 20.70, accuracy: 12 });
  await open(p, { me: 'lea', db: { crew: CREW } }); await enter(p);
  ok(!(await vis(p, '#gpsBox')) && !(await has(p, '#ov .me')), 'position montrée sans la demander');
  await p.click('#gpsB'); await sleep(1500);
  ok(/à vol d'oiseau/.test(await txt(p, '#gpsBox')) && /pas pour naviguer/.test(await txt(p, '#gpsBox')), await txt(p, '#gpsBox'));
  ok(await has(p, '#ov .me'), 'pas de point sur la carte');
  ok(!(await p.evaluate(() => JSON.stringify(localStorage).includes('38.5,'))), 'position enregistrée');
  await shot(p, 'P6-position');
  await p.click('#gpsB'); await sleep(300);
  ok(!(await vis(p, '#gpsBox')) && !(await has(p, '#ov .me')), 'position encore là');
  return p;
});
T('E14', '👍 sur le programme : depuis la fiche, compté, retiré, absent chez le visiteur', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, envies: { paul: { s: ['skorpios'] } } } }); await enter(p);
  await p.click('#dayBar .dseg:nth-child(3)'); await sleep(700); await card(p);
  ok(/· 1/.test(await txt(p, '#envyB')) && /Paul/.test(await txt(p, '#envyB')), 'avant : ' + await txt(p, '#envyB'));
  await p.click('#envyB [data-vote="s"]'); await sleep(500);
  ok(/· 2/.test(await txt(p, '#envyB')) && /Léa/.test(await txt(p, '#envyB')), 'après : ' + await txt(p, '#envyB'));
  await shot(p, 'E14-envie');
  ok(/👍 2/.test(await p.$eval('#cards', e => e.textContent)), 'pastille absente de la carte');
  await p.click('#envyB [data-vote="s"]'); await sleep(500);
  ok(/· 1/.test(await txt(p, '#envyB')), 'non retiré');
  await open(p, { hash: 'v=vis123' }); await p.$eval('#whoM', e => e.classList.remove('on')); await enter(p); await card(p);
  ok(!(await has(p, '#envyB')), 'un visiteur voit les 👍');
  return p;
});
T('I3', 'Urgences : numéros à appeler, « à vérifier », contacts tirés des résas', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, docs: { d1: { t: 'Base de Ligia', tel: '+30 690 000 0000', by: 'lea' } } } });
  await rub(p, 'secu'); await sleep(600); await p.click('#rubB [data-page="urg"]'); await sleep(500);
  ok(await has(p, '#urgP a[href="tel:112"]') && await has(p, '#urgP a[href="tel:+302645022322"]'), 'numéros absents');
  ok(/à vérifier/.test(await txt(p, '#urgP')), 'rien à vérifier signalé');
  ok(/Base de Ligia/.test(await txt(p, '#urgP')) && await has(p, '#urgP a[href="tel:+306900000000"]'), 'contact de l\'équipage absent');
  await noOverflow(p, 'urgences'); await shot(p, 'I3-urgences');
  return p;
});
T('I4', 'Mon sac : coché, compté, retenu après rechargement', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW } });
  await onglet(p, '#goInfo'); await sleep(700); await p.$eval('#itabs [data-t="sac"]', e => e.click()); await sleep(400);
  await p.$eval('#sacP [data-sac="frontale"]', e => e.click()); await sleep(200);
  ok(/1 sur/.test(await txt(p, '#sacP')), 'compteur');
  await p.reload({ waitUntil: 'load' }); await sleep(1500);
  await onglet(p, '#goInfo'); await sleep(700); await p.$eval('#itabs [data-t="sac"]', e => e.click()); await sleep(400);
  ok(await p.$eval('#sacP [data-sac="frontale"]', e => e.checked), 'non retenu');
  await shot(p, 'I4-sac');
  return p;
});

T('F1', 'Abri de la nuit : rappel loin du départ, alerte quand la prévision vient du côté exposé', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW } }); await enter(p);
  const sheet = async () => { await p.click('#dayBar .dseg:nth-child(6)'); await sleep(700); await p.$eval('#cards [data-i]:not(.ovc)', () => 0); const i = await p.$$eval('#cards .card', l => l.findIndex(c => c.getAttribute('aria-label') === 'Sarakiniko, Ithaque')); const c = (await p.$$('#cards .card'))[i]; await c.$eval('.more', e => e.click()); await sleep(900); };
  await sheet();
  ok(/Exposé au vent de sud/.test(await txt(p, '#shelB')) && /une semaine avant/.test(await txt(p, '#shelB')), await txt(p, '#shelB'));
  /* on avance l'horloge au 24/08/2027 et on simule un vent de sud cette nuit-là */
  const saved = H.slice(); H.splice(0, H.length, ...Array.from({ length: 168 }, (_, i) => new Date(Date.UTC(2027, 7, 24) + i * 36e5).toISOString().slice(0, 13) + ':00'));
  const w = MOCK[2][1]; MOCK[2][1] = () => ({ hourly: { time: H, temperature_2m: H.map(() => 27), weather_code: H.map(() => 1), precipitation_probability: H.map(() => 0), wind_speed_10m: H.map(() => 16), wind_direction_10m: H.map(() => 180), wind_gusts_10m: H.map(() => 24) } });
  try {
    await p.evaluate(() => { localStorage.removeItem('ion27:met:sarakiniko'); Date.now = () => new Date('2027-08-24T10:00:00').getTime(); });
    await p.click('#shX'); await sleep(400); await sheet(); await sleep(700);
    ok(/Vent exposé prévu cette nuit : 16 nœuds, rafales 24/.test(await txt(p, '#shelB')), await txt(p, '#shelB'));
    await p.$eval('#shelB', e => e.scrollIntoView({ block: 'center' })); await shot(p, 'F1-abri');
  } finally { H.splice(0, H.length, ...saved); MOCK[2][1] = w; }
  return p;
});
T('E15', 'Carnet : un équipier propose, le skipper publie, seul le skipper publie', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW } });
  await carnet(p);
  ok(!(await has(p, '#cnB form[data-f="carnet"]')), 'formulaire déplié à l\'ouverture');
  await p.$eval('#cnB [data-cn="write"]', e => e.click()); await sleep(300);
  await p.select('#cnB form[data-f="carnet"] select', 'dim'); await p.type('#cnB textarea[name="text"]', 'Premier bain !');
  await p.$eval('#cnB form[data-f="carnet"] .acts .btn', e => e.click()); await sleep(500);
  ok(/Propositions/.test(await txt(p, '#cnB')) && /Premier bain/.test(await txt(p, '#cnB')), 'proposition absente');
  ok(!(await has(p, '#cnB [data-cn="pub"]')), 'un équipier peut publier');
  const db = await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')));
  ok(Object.keys(db.carnetp || {}).length === 1 && !db.carnet, 'écrit au mauvais endroit');
  await open(p, { sk: true, me: 'fran', db });
  await carnet(p); await p.$eval('#cnB [data-cn="pub"]', e => e.click()); await sleep(600);
  const d2 = await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')));
  ok(Object.keys(d2.carnet || {}).length === 1 && !Object.keys(d2.carnetp).length, 'non publié');
  await jourC(p, 'dim');
  ok(/Dimanche 22/.test(await txt(p, '#cnB')) && /Premier bain/.test(await txt(p, '#cnB')), 'carnet vide');
  await shot(p, 'E15-carnet');
  /* le carnet publié est le même pour un équipier, sans les boutons de gestion */
  await open(p, { me: 'paul', db: d2 }); await carnet(p);
  await jourC(p, 'dim');
  ok(/Dimanche 22/.test(await txt(p, '#cnB')) && /Premier bain/.test(await txt(p, '#cnB')), 'publication invisible pour un équipier');
  await p.$eval('#cnB .cne', e => e.click()); await sleep(300);
  ok(!(await has(p, '#cnB [data-cn="del"]')) && !(await has(p, '#cnV [data-act]')), 'un équipier peut retirer du carnet');
  ok(/Demande à François de le retirer : il disparaîtra du carnet pour tout le monde/.test(await txt(p, '#cnV')), 'à qui demander le retrait : ' + await txt(p, '#cnV'));
  return p;
});
T('E24', 'Carnet : ce qu\'on ajoute est amené à l\'écran ; un refus garde le brouillon', async () => {
  const many = {}; for (let i = 0; i < 8; i++) many['c' + i] = { day: 'sam', text: 'Souvenir ' + i + '\n\n\n', by: 'fran', at: i };
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW, carnet: many } }); await carnet(p);
  const write = async (day, t) => { await p.$eval('#cnB [data-cn="write"]', e => e.click()); await sleep(300);
    await p.select('#cnB form[data-f="carnet"] select', day); await p.type('#cnB textarea[name="text"]', t);
    await p.$eval('#cnB form[data-f="carnet"] .acts .btn', e => e.click()); await sleep(600); };
  await write('s28', 'Dernier matin');
  const seen = await p.$eval('#cnB .cne.cnew', e => { const r = e.getBoundingClientRect(); return /Dernier matin/.test(e.textContent) && r.top >= 0 && r.bottom <= innerHeight; });
  ok(seen, 'l\'ajout n\'est pas à l\'écran');
  ok(!(await has(p, '#cnB form[data-f="carnet"]')), 'formulaire resté déplié');
  await p.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new Error('refus'); }; });
  await write('dim', 'Refusé');
  await p.evaluate(() => { Storage.prototype.setItem = window.__set; });
  ok(/n'a pas été enregistré/.test(await txt(p, '#toast')), 'message : ' + await txt(p, '#toast'));
  ok((await p.$eval('#cnB textarea[name="text"]', e => e.value)) === 'Refusé', 'brouillon perdu');
  p.errs = p.errs.filter(e => !/refus/.test(e));
  return p;
});
T('E25', 'Carnet : photo HEIF lue, jamais publiée sans elle en silence, ouverte en grand par un équipier', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await carnet(p);
  await p.$eval('#cnB [data-cn="write"]', e => e.click()); await sleep(300);
  /* un fichier illisible : message qui reste, publication bloquée tant qu'on n'a pas décidé */
  await (await p.$('#cnB input[name="file"]')).uploadFile(__dirname + '/e2e.js');
  await p.waitForSelector('#cnB .pherr', { timeout: 10000 });
  await p.type('#cnB textarea[name="text"]', 'Kioni');
  ok(await p.$eval('#cnB form[data-f="carnet"] .acts .btn', e => e.disabled), 'publication possible sans la photo choisie');
  await p.select('#cnB form[data-f="carnet"] select', 'dim');
  await (await p.$('#cnB input[name="file"]')).uploadFile(__dirname + '/photo-essai.heif');
  await p.waitForSelector('#cnB .cnimgs img', { timeout: 20000 });
  await p.$eval('#cnB form[data-f="carnet"] .acts .btn', e => e.click()); await sleep(600);
  const db = await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')));
  ok(Object.values(db.carnet)[0].img.startsWith('data:image/jpeg'), 'photo non enregistrée');
  await open(p, { me: 'paul', db }); await carnet(p); await jourC(p, 'dim');
  ok(await p.$eval('#cnB .cngrille img', e => e.naturalWidth > 0), 'photo invisible pour un équipier');
  await p.click('#cnB .cngrille .cne'); await sleep(300);
  ok(await vis(p, '#cnV img') && /Kioni/.test(await txt(p, '#cnV')), 'souvenir non ouvert');
  await shot(p, 'E25-souvenir');
  await p.click('#cnV .cnx'); await sleep(200);
  ok(!(await has(p, '#cnV')), 'souvenir non refermé');
  p.errs = p.errs.filter(e => !/image|ERR_/.test(e));
  return p;
});
T('E27', 'Carnet : modifier un souvenir (skipper tout, équipier sa proposition), photo retirée, publiée entre-temps', async () => {
  const img = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';
  const db = { crew: CREW, carnet: { c1: { day: 'dim', text: 'Premier bain', img, by: 'fran', at: 1 } }, carnetp: { p1: { day: 'lun', text: 'La mienne', img: '', by: 'paul', at: 2 }, p2: { day: 'lun', text: 'Une autre', img: '', by: 'lea', at: 3 } } };
  const p = await page(); await open(p, { me: 'paul', db }); await carnet(p);
  const eds = await p.$$eval('#cnB [data-cn="edit"]', a => a.map(e => e.dataset.id));
  ok(eds.join() === 'p1', 'un équipier peut modifier : ' + eds.join());
  const press = async s => { await p.$eval(s, e => e.click()); await sleep(350); };
  const type = async t => { await p.$eval('#cnB textarea[name="text"]', e => { e.value = ''; }); await p.type('#cnB textarea[name="text"]', t); };
  const save = () => press('#cnB form[data-f="carnet"] .acts .btn');
  const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')));
  await press('#cnB [data-cn="edit"]');
  ok((await p.$eval('#cnB textarea[name="text"]', e => e.value)) === 'La mienne', 'formulaire non prérempli');
  await type('Corrigée'); await p.select('#cnB form[data-f="carnet"] select', 'mar'); await save();
  let d = await read();
  ok(d.carnetp.p1.text === 'Corrigée' && d.carnetp.p1.day === 'mar' && d.carnetp.p1.by === 'paul' && d.carnetp.p1.at === 2, 'proposition mal modifiée');
  /* publiée pendant qu'on la corrige : message, saisie gardée, rien de recréé */
  await press('#cnB [data-cn="edit"]'); await type('Trop tard');
  await p.evaluate(() => { const k = 'ion27db:demo', x = JSON.parse(localStorage.getItem(k)); x.carnet.p1 = x.carnetp.p1; delete x.carnetp.p1; localStorage.setItem(k, JSON.stringify(x)); dispatchEvent(new StorageEvent('storage', { key: k })); });
  await sleep(300); await save(); d = await read();
  ok(!d.carnetp.p1 && d.carnet.p1.text === 'Corrigée', 'la proposition publiée a été touchée');
  ok(/publié ou retiré/.test(await txt(p, '#toast')), 'pas de message : ' + await txt(p, '#toast'));
  ok((await p.$eval('#cnB textarea[name="text"]', e => e.value)) === 'Trop tard', 'saisie perdue');
  /* skipper : photo retirée ; sans texte ni photo, refus */
  await open(p, { sk: true, me: 'fran', db: d }); await carnet(p);
  /* le brouillon de la correction refusée est resté sur ce téléphone : le refermer d'abord */
  if (await has(p, '#cnB form[data-f="carnet"]')) await press('#cnB [data-cn="write"]');
  await jourC(p, 'dim'); await press('#cnB .cngrille .cne'); await press('#cnV [data-act="edit"]'); await press('#cnB [data-cn="rmphoto"]'); await type(' '); await save();
  ok(/un mot ou une photo/.test(await txt(p, '#toast')), 'souvenir vide accepté');
  await type('Sans photo'); await save(); d = await read();
  ok(d.carnet.c1.img === '' && d.carnet.c1.text === 'Sans photo', 'photo non retirée');
  await shot(p, 'E27-carnet-modifie');
  return p;
});
T('E3680', 'Carnet : la correction d\'un souvenir survit au rechargement, sans doublon (#368)', async () => {
  const db = { crew: CREW, carnetp: { p1: { day: 'lun', text: 'La mienne', img: '', by: 'paul', at: 2 } } };
  const p = await page(); await open(p, { me: 'paul', db }); await carnet(p);
  const press = async s => { await p.$eval(s, e => e.click()); await sleep(400); };
  const type = async t => { await p.$eval('#cnB textarea[name="text"]', e => { e.value = ''; }); await p.type('#cnB textarea[name="text"]', t); await sleep(900); };
  const save = () => press('#cnB form[data-f="carnet"] .acts .btn');
  const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')));
  const reload = async () => { await p.reload({ waitUntil: 'load' }); await sleep(3500); await carnet(p); };
  const val = () => p.$eval('#cnB textarea[name="text"]', e => e.value).catch(() => null);
  const jour = () => p.$eval('#cnB select[name="day"]', e => e.value).catch(() => null);
  await press('#cnB [data-cn="edit"]'); await type('Corrigée'); await p.select('#cnB form[data-f="carnet"] select', 'mar'); await sleep(900);
  await reload();
  ok(/Modifier le souvenir/.test(await txt(p, '#cnB')) && await val() === 'Corrigée' && await jour() === 'mar', 'correction perdue : ' + await val());
  /* souvenirs pas encore arrivés : ni doublon ni saisie perdue */
  await p.evaluate(() => { localStorage.setItem('ion27:cache', '1'); const k = 'ion27db:demo', x = JSON.parse(localStorage.getItem(k)); window.name = JSON.stringify(x.carnetp); delete x.carnetp; localStorage.setItem(k, JSON.stringify(x)); });
  await reload(); await save();
  let d = await read();
  ok(!d.carnetp && await val() === 'Corrigée' && /pas encore arrivés/.test(await txt(p, '#toast')), 'avant les souvenirs : ' + JSON.stringify(d.carnetp) + ' ' + await txt(p, '#toast'));
  await p.evaluate(() => { localStorage.removeItem('ion27:cache'); const k = 'ion27db:demo', x = JSON.parse(localStorage.getItem(k)); x.carnetp = JSON.parse(window.name); localStorage.setItem(k, JSON.stringify(x)); });
  await reload(); await save(); d = await read();
  ok(Object.keys(d.carnetp).join() === 'p1' && d.carnetp.p1.text === 'Corrigée' && d.carnetp.p1.day === 'mar' && d.carnetp.p1.at === 2 && !d.carnet, 'mal enregistrée : ' + JSON.stringify(d.carnetp));
  await reload(); ok(await val() === null, 'correction enregistrée qui revient');
  /* abandonnée : ne revient pas */
  await press('#cnB [data-cn="edit"]'); await type('Jetée');
  p.once('dialog', () => {}); await p.evaluate(() => { window.confirm = () => true; }); await press('#cnB [data-cn="write"]'); await reload();
  ok(await val() === null, 'correction abandonnée qui revient');
  /* autre photo choisie, retrouvée ; publiée entre-temps : le texte reste */
  await press('#cnB [data-cn="edit"]');
  await (await p.$('#cnB input[name="file"]')).uploadFile('photos/' + fs.readdirSync('photos').find(f => /\.jpe?g$/.test(f)));
  await p.waitForFunction(() => document.querySelector('#cnB .cnprev'), { timeout: 20000 }); await type('Avec photo'); await reload();
  ok(await has(p, '#cnB .cnprev') && await val() === 'Avec photo', 'photo choisie perdue');
  await p.evaluate(() => { const k = 'ion27db:demo', x = JSON.parse(localStorage.getItem(k)); x.carnet = { p1: x.carnetp.p1 }; delete x.carnetp.p1; localStorage.setItem(k, JSON.stringify(x)); });
  await reload(); await save(); d = await read();
  ok(!d.carnetp.p1 && d.carnet.p1.text === 'Corrigée' && /publié ou retiré/.test(await txt(p, '#toast')) && await val() === 'Avec photo', 'publié entre-temps : ' + await txt(p, '#toast'));
  /* photo pas prête à la fermeture */
  await press('#cnB [data-cn="write"]'); await p.evaluate(() => new Promise(fin => { const o = indexedDB.open('ion27-brouillon', 1); o.onsuccess = () => { const t = o.result.transaction('b', 'readwrite'); t.objectStore('b').put({ c: 'carnet', id: 'p1', base: { day: 'mar', text: 'Corrigée', img: '' }, p: {}, reste: 1 }, 'demo:corr'); t.oncomplete = () => fin(); }; }));
  await reload(); ok(await val() === null, 'correction d\'un souvenir publié rendue à un équipier');
  /* redit à chaque réouverture tant que la photo n'est pas rechoisie, même après avoir retapé */
  await p.evaluate(() => new Promise(fin => { const o = indexedDB.open('ion27-brouillon', 1); o.onsuccess = () => { const t = o.result.transaction('b', 'readwrite'); t.objectStore('b').put({ c: 'carnetp', id: 'p9', base: { day: 'mar', text: 'Corrigée', img: '' }, p: {}, reste: 1 }, 'demo:corr'); t.oncomplete = () => fin(); }; }));
  await reload(); ok(/pas prête/.test(await txt(p, '#cnB .pherr') || ''), 'photo pas prête non dite : ' + await txt(p, '#cnB'));
  await type('Retapé'); await reload(); ok(await val() === 'Retapé' && /pas prête/.test(await txt(p, '#cnB .pherr') || ''), 'message perdu au second rechargement');
  p.errs = p.errs.filter(e => !/Failed to load|net::|fetch/i.test(e));
  return p;
});
T('E3670', 'Carnet : la correction du skipper refusée après coup lui est rendue, sans rien republier (#367)', async () => {
  const db = { crew: CREW, carnet: { c1: { day: 'lun', text: 'Publié', img: '', by: 'paul', at: 1 }, c2: { day: 'lun', text: 'Resté', img: '', by: 'paul', at: 3 } }, carnetp: { p1: { day: 'lun', text: 'Proposé', img: '', by: 'paul', at: 2 } } };
  const p = await page(); await open(p, { sk: true, me: 'paul', db }); await carnet(p);
  const press = async s => { await p.$eval(s, e => e.click()); await sleep(400); };
  const type = async t => { await p.$eval('#cnB textarea[name="text"]', e => { e.value = ''; }); await p.type('#cnB textarea[name="text"]', t); await sleep(600); };
  const save = () => press('#cnB form[data-f="carnet"] .acts .btn');
  const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')));
  const journal = () => p.evaluate(() => localStorage.getItem('ion27:cnp:demo'));
  const val = () => p.$eval('#cnB textarea[name="text"]', e => e.value).catch(() => null);
  const reload = async () => { await p.reload({ waitUntil: 'load' }); await sleep(3500); await carnet(p); };
  const edit = async id => { if (await has(p, '#cnB form[data-f="carnet"]')) await press('#cnB [data-cn="write"]'); await jourC(p, 'lun'); await press('#cnB [data-cnid="' + id + '"]'); await press('#cnV [data-act="edit"]'); };
  /* retirée ailleurs pendant que la correction part (écriture montrée après coup, comme Firebase) */
  const refusee = async (c, id, texte) => {
    await edit(id); await type(texte);
    await p.evaluate((c, id) => { const k = 'ion27db:demo', x = JSON.parse(localStorage.getItem(k)); delete x[c][id]; localStorage.setItem(k, JSON.stringify(x)); localStorage.setItem('ion27:lent', '1'); }, c, id);
    await save(); await sleep(1800);
  };
  await refusee('carnetp', 'p1', 'Mot retouché');
  ok(await val() === 'Mot retouché' && /pas passée/.test(await txt(p, '#toast')), 'proposition : texte perdu : ' + await val());
  let d = await read(); ok(!d.carnetp.p1 && Object.keys(d.carnet).length === 2, 'republié tout seul');
  await reload(); ok(await val() === 'Mot retouché', 'texte perdu après réouverture');
  await save(); d = await read(); ok(Object.values(d.carnet).filter(x => x.text === 'Mot retouché').length === 1 && !(await journal()), 'renvoi : ' + JSON.stringify(d.carnet));
  /* page publiée, avec une autre saisie commencée avant le refus : elle n'est pas écrasée */
  await edit('c1'); await type('Page retouchée');
  await p.evaluate(() => { const k = 'ion27db:demo', x = JSON.parse(localStorage.getItem(k)); delete x.carnet.c1; localStorage.setItem(k, JSON.stringify(x)); localStorage.setItem('ion27:lent', '1'); });
  await save(); await press('#cnB [data-cn="write"]'); await type('Autre saisie'); await sleep(1800);
  ok(await val() === 'Autre saisie', 'saisie en cours écrasée : ' + await val());
  p.once('dialog', () => {}); await p.evaluate(() => { window.confirm = () => true; }); await press('#cnB [data-cn="write"]'); await sleep(1800);
  d = await read(); ok(await val() === 'Page retouchée' && !d.carnet.c1, 'page retirée : ' + await val());
  await press('#cnB [data-cn="write"]'); await reload(); ok(await val() === null && !(await journal()), 'texte abandonné qui revient');
  /* bien enregistrée puis recorrigée d'un autre appareil : rien ne revient */
  await edit('c2'); await type('Bien partie'); await save();
  await p.evaluate(() => { const k = 'ion27db:demo', x = JSON.parse(localStorage.getItem(k)); x.carnet.c2.text = 'Recorrigée ailleurs'; localStorage.setItem(k, JSON.stringify(x)); });
  await reload(); ok(await val() === null && !(await journal()), 'correction enregistrée qui revient');
  p.errs = p.errs.filter(e => !/Failed to load|net::|fetch|not-found/i.test(e));
  return p;
});
T('E5100', 'La même barre en bas partout : l\'écran ouvert surligné, un toucher y mène ; les boutons en double sont partis ; une saisie commencée demande confirmation (#510)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  /* la barre du bas, puis les onglets du voyage en haut quand on y est (#538) */
  const barre = () => p.evaluate(() => { const l = [...document.querySelectorAll('#accB button')].filter(b => b.getClientRects().length); return { ids: l.map(b => b.id).join(), on: l.filter(b => b.classList.contains('on')).map(b => b.id).join(), large: l.every(b => b.scrollWidth <= b.clientWidth + 1), coupes: l.filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.id + ' ' + b.scrollWidth + '/' + b.clientWidth).join() }; });
  const va = async id => { await onglet(p, '#' + id); await sleep(700); };
  const BAS = 'goAcc,goVoyB,goJeux,goPlus';
  let b = await barre(); ok(b.ids === BAS && b.on === 'goAcc', 'accueil : ' + JSON.stringify(b));
  for (const id of ['goProg', 'goCrew', 'goInfo', 'goCrew', 'goProg']) { await va(id); b = await barre(); ok(b.ids === BAS && b.on === 'goAcc', id + ' : ' + JSON.stringify(b)); ok(!(await vis(p, '#goCrew')) && !(await vis(p, '#goInfo')), id + ' : des onglets restent'); }
  await va('goAcc'); b = await barre(); ok(b.ids === BAS && b.on === 'goAcc', 'retour à l\'accueil : ' + JSON.stringify(b));
  await va('goInfo'); ok(/^‹ /.test(await txt(p, '#inX')), 'pas de retour sur les infos'); await va('goCrew');
  ok(/^‹ /.test(await txt(p, '#crX')) && !(await vis(p, '#crB .hm, #crT .hmt')), 'boutons en double sur l\'équipage');
  ok(!(await cls(p, '#infoP', 'on')), 'infos restées dessous');
  await va('goProg'); for (const s of ['#homeB', '#crewB', '#infoB']) ok(!(await vis(p, s)), s + ' encore en haut de la carte');
  /* « Jeux » (#586) : sa liste, sans retour à l'écran, l'onglet surligné ; une page, puis son retour vers la liste */
  await va('goJeux'); b = await barre(); ok(b.on === 'goJeux' && await cls(p, '#rubP', 'on') && !(await vis(p, '#rubX')), 'jeux : ' + JSON.stringify(b));
  await p.$eval('#rubB [data-page="classement"]', e => e.click()); await sleep(500); ok((await txt(p, '#crX')) === '‹ Jeux' && (await barre()).on === 'goJeux', 'classement : ' + await txt(p, '#crX'));
  await hors(p, '#crX'); await sleep(500); ok(await cls(p, '#rubP', 'on') && (await barre()).on === 'goJeux', 'retour : pas la liste des jeux');
  /* « Plus » s'ouvre par-dessus, sans quitter l'écran */
  await va('goCrew'); await va('goPlus'); ok(await cls(p, '#plusM', 'on') && await cls(p, '#crewP', 'on'), '« Plus » a quitté l\'écran'); await p.click('#plusX'); await sleep(300);
  /* saisie commencée : un onglet demande avant de la perdre */
  await ctab(p, 'ideas'); await propo(p, '[data-a="newIdea"]'); await sleep(600);
  await p.type('#ideaF input[name="t"]', 'Crique'); await p.$eval('#ideaF input[name="t"]', e => e.blur());
  let n = 0; p.removeAllListeners('dialog'); p.on('dialog', d => { n++; d.dismiss(); }); await p.$eval('#goInfo', e => e.click()); await sleep(500);
  ok(n === 1 && await has(p, '#ideaF') && !(await cls(p, '#infoP', 'on')), 'saisie perdue sans question'); p.removeAllListeners('dialog'); p.on('dialog', d => d.accept());
  await p.$eval('#goInfo', e => e.click()); await sleep(700); ok(await cls(p, '#infoP', 'on') && !(await cls(p, '#sheet', 'on')), 'onglet sans effet après accord');
  /* couché, onglet Votes (son formulaire est toujours là) : la barre reste, donc une sortie aussi */
  await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true }); await va('goCrew'); await ctab(p, 'polls'); await sleep(300);
  ok(await vis(p, '#accB'), 'couché, votes : plus aucune sortie');
  /* ouvert depuis la carte, « retour » revient à la carte */
  await p.setViewport(MOB); await va('goProg'); await va('goCrew'); await p.evaluate(() => history.back()); await sleep(700);
  ok(!(await cls(p, '#crewP', 'on')) && await cls(p, '#splash', 'off'), '« retour » n\'a pas ramené à la carte');
  await va('goCrew');
  /* changer d'onglet, ou retoucher l'onglet ouvert, garde l'origine ; « Plus » puis le carnet aussi */
  const retour = async () => { await p.evaluate(() => history.back()); await sleep(700); };
  await va('goAcc'); for (const id of ['goCrew', 'goInfo', 'goInfo']) await va(id); await retour();
  ok(!(await cls(p, '#splash', 'off')) && !(await cls(p, '#infoP', 'on')), 'deux onglets puis « retour » : pas à l\'accueil');
  await va('goProg'); await va('cnB2'); ok(await cls(p, '#infoP', 'on'), 'carnet non ouvert'); await retour();
  ok(await cls(p, '#splash', 'off') && !(await cls(p, '#infoP', 'on')), 'carnet ouvert depuis la carte : « retour » quitte la carte');
  /* petit téléphone : cinq cases lisibles */
  await p.setViewport({ width: 320, height: 640, isMobile: true, hasTouch: true }); await sleep(300); b = await barre(); ok(b.large, 'libellé coupé à 320 : ' + JSON.stringify(b));
  return p;
});
T('E4950', 'Grand écran (ordinateur, tablette) : l\'accueil et la barre sont centrés ; le téléphone ne change pas (#495)', async () => {
  const p = await page(); await p.setViewport({ width: 1440, height: 900 }); await open(p, { me: 'paul', db: { crew: CREW }, stay: true });
  const mes = () => p.evaluate(() => { const c = e => { const r = e.getBoundingClientRect(); return Math.round(r.left + r.width / 2 - innerWidth / 2); }; return { titre: c(document.querySelector('.spc h1')), go: c(document.getElementById('goB')), barre: c(document.getElementById('accB')), gauche: Math.round(document.getElementById('goB').getBoundingClientRect().left), h: document.documentElement.scrollWidth <= innerWidth }; });
  await sleep(600); let m = await mes(); /* grand écran : la barre est un rail à gauche (#545), l'accueil est centré dans la place qui reste */
  const rail = await p.$eval('#accB', e => { const r = e.getBoundingClientRect(); return { x: r.left, l: r.width, h: r.height }; });
  ok(rail.x === 0 && rail.l <= 110 && rail.h > 600 && Math.abs(m.titre - rail.l / 2) <= 2 && Math.abs(m.go) <= 330 && m.h, 'ordinateur : ' + JSON.stringify([m, rail]));
  await shot(p, 'E4950-pc');
  await p.setViewport({ width: 820, height: 1180, isMobile: true, hasTouch: true }); await sleep(600); m = await mes(); ok(Math.abs(m.titre) <= 2 && Math.abs(m.barre) <= 2 && m.h, 'tablette : ' + JSON.stringify(m));
  await shot(p, 'E4950-tab');
  await p.setViewport(MOB); await sleep(600); m = await mes(); ok(m.gauche < 40 && m.h, 'téléphone déplacé : ' + JSON.stringify(m));
  return p;
});
T('E28', 'Fermer « Espace équipage » ou les infos ramène à l\'écran d\'où l\'on vient', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  const home = async () => { await sleep(600); return !(await cls(p, '#splash', 'off')); };
  const press = async s => { await p.$eval(s, e => e.click()); await sleep(600); };
  for (const [btn, panel, x] of [['#goCrew', '#crewP', '#crX'], ['#goInfo', '#infoP', '#inX']]) {
    await press(btn); await press(x); ok(await home(), btn + ' puis ✕ : pas revenu à l\'accueil');
    await press(btn); await p.keyboard.press('Escape'); ok(await home(), btn + ' puis Échap : pas revenu à l\'accueil');
    ok(!(await cls(p, panel, 'on')), 'panneau resté ouvert');
  }
  /* pas de flash de la carte : dès la fermeture, l'accueil est opaque par-dessus le panneau */
  for (const [btn, x] of [['#goCrew', '#crX'], ['#goInfo', '#inX']]) {
    await press(btn);
    const o = await p.$eval(x, e => { e.click(); const s = getComputedStyle(document.getElementById('splash')); return s.visibility + ' ' + s.opacity; });
    ok(o === 'visible 1', 'accueil pas encore opaque à la fermeture (' + btn + ') : ' + o); await sleep(600);
  }
  /* rechargement : l'accueil, puis depuis le programme on reste sur le programme */
  await press('#goCrew'); await p.reload({ waitUntil: 'load' }); await sleep(1500);
  ok(await home() && !(await cls(p, '#crewP', 'on')), 'après rechargement : pas l\'accueil seul');
  await enter(p);
  await press('#crewB'); await press('#crX'); ok(!(await home()), 'ouvert depuis le programme, revenu à l\'accueil');
  await press('#infoB'); await p.keyboard.press('Escape'); ok(!(await home()), 'infos depuis le programme : revenu à l\'accueil');
  /* depuis une fiche */
  await card(p); await p.$eval('#cards .card.act [data-open]', e => e.click()).catch(() => {}); await sleep(600);
  await press('#shX'); await press('#crewB'); await press('#crX'); ok(!(await home()), 'après une fiche : revenu à l\'accueil');
  return p;
});
T('E29', 'Le nom du bateau saisi dans la fiche suit partout, hors ligne compris', async () => {
  const p = await page(); await open(p, { sk: true, me: 'sk', db: { crew: CREW } });
  const noms = () => p.$$eval('[data-boat]', l => l.map(e => e.textContent));
  ok((await noms()).length >= 2 && (await noms()).every(n => n === 'Deep Blue'), 'nom par défaut : ' + await noms());
  await p.$eval('#goInfo', e => e.click()); await sleep(600);
  await p.$eval('#itabs [data-t="sec"]', e => e.click()); await sleep(300);
  await p.$eval('#secP [data-sec="bateau"]', e => e.click()); await sleep(300);
  await p.$eval('#boatF [name="nom"]', e => e.value = 'Ma <Sirène>');
  await p.$eval('#boatF button', e => e.click()); await sleep(500);
  ok((await noms()).every(n => n === 'Ma <Sirène>'), 'nom pas suivi : ' + await noms());
  ok(!/Deep Blue/.test(await txt(p, '#splash') + await txt(p, '#infoP')), 'ancien nom encore affiché');
  /* un nom en grec ne fait pas planter « Alphabet radio » */
  await p.$eval('#boatF [name="nom"]', e => e.value = 'Δελφίνι');
  await p.$eval('#boatF button', e => e.click()); await sleep(500);
  await p.$eval('#inX', e => e.click()); await sleep(500);
  await p.$eval('#goCrew', e => e.click()); await sleep(600);
  await ctab(p, 'jeu');
  await p.$eval('#crB [data-play="epeler"]', e => e.click()); await sleep(300);
  ok(!!(await p.$('#crB .schoix')), 'Alphabet radio planté avec un nom grec');
  await p.$eval('#crX', e => e.click()); await sleep(500);
  await p.$eval('#goInfo', e => e.click()); await sleep(600);
  await p.$eval('#itabs [data-t="sec"]', e => e.click()); await p.$eval('#secP [data-sec="bateau"]', e => e.click()); await sleep(300);
  await p.$eval('#boatF [name="nom"]', e => e.value = 'Ma <Sirène>');
  await p.$eval('#boatF button', e => e.click()); await sleep(500);
  await p.setOfflineMode(true); await p.reload({ waitUntil: 'load' }).catch(() => {}); await p.setOfflineMode(false);
  await p.reload({ waitUntil: 'load' }); await sleep(1200);
  ok((await noms()).every(n => n === 'Ma <Sirène>'), 'nom perdu à la réouverture : ' + await noms());
  return p;
});
T('E32', 'Infos : trajet avant le départ, météo pendant la croisière, à la première ouverture', async () => {
  const on = p => p.$eval('#itabs [data-t].on', e => e.dataset.t);
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  await p.$eval('#goInfo', e => e.click()); await sleep(500); ok(await on(p) === 'voyage', 'avant le départ : ' + await on(p));
  const q = await page(); await open(q, { me: 'paul', db: { crew: CREW }, query: '?local&phase=trip' });
  await q.$eval('#goInfo', e => e.click()); await sleep(900); ok(await on(q) === 'meteo', 'en croisière : ' + await on(q));
  await q.ctx.close();
  return p;
});
T('E23', 'Rubriques : listes entières à 360 px, chaque page à un geste de sa liste, boutons de l\'accueil à la même place en toute saison (#562)', async () => {
  const p = await page({ width: 360, height: 740, isMobile: true, hasTouch: true });
  await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=prep' });
  const fits = () => p.$$eval('#rubB [data-page]', a => a.length > 0 && a.every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && e.scrollWidth <= e.clientWidth + 1; }));
  for (const [k, pages] of [['vols', 'voyage,resas,budget'], ['sac', 'sac,apporte'], ['abord', 'meteo,rythme,eau,carnet']]) {
    await rub(p, k); await sleep(200);
    ok((await p.$$eval('#rubB [data-page]', a => a.map(e => e.dataset.page))).join() === pages, 'pages de ' + k);
    ok(await fits(), 'libellé coupé ou hors écran dans ' + k);
    for (const s of pages.split(',')) {
      await p.click('#rubB [data-page="' + s + '"]'); await sleep(400);
      ok(await cls(p, '#infoP', 'on') || await cls(p, '#crewP', 'on'), 'page ' + s + ' non affichée');
      await noOverflow(p, s);
      await hors(p, (await cls(p, '#crewP', 'on')) ? '#crX' : '#inX'); await sleep(500);
      ok(await cls(p, '#rubP', 'on'), 'pas de retour à la liste depuis ' + s);
    }
    await p.click('#rubX'); await sleep(500); await p.click('#rubX'); await sleep(500);
  }
  await shot(p, 'E23-accueil');
  /* même place avant, à bord et après (#275) : boutons de l'accueil ; l'équipage et les idées restent à un geste */
  for (const ph of ['prep', 'soon', 'trip', 'after']) {
    await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=' + ph });
    ok((await p.$$eval('.sbt > button, #accB > button:not([hidden])', a => a.map(e => e.id))).join() === (ph === 'after' ? 'goB,accCta,goVoy,goAcc,goVoyB,goJeux,goPlus' : 'goB,goVoy,goAcc,goVoyB,goJeux,goPlus'), ph + ' : boutons de l\'accueil déplacés : ' + await p.$$eval('.sbt > button, #accB > button:not([hidden])', a => a.map(e => e.id).join()));
    for (const k of ['crew', 'idee']) {
      await rub(p, k); await sleep(200);
      ok(await cls(p, '#crewP', 'on'), ph + ' : ' + k + ' pas à un geste');
      await hors(p, '#crX'); await sleep(400);
    }
  }
  return p;
});

const PROP = { t: 'Sivota', cat: 'mouillage', stop: 'nuit', day: 'dim', note: 'Baie abritée.', la: 38.6228, lo: 20.6845, likes: { paul: true }, nons: {}, by: 'paul', at: 1 };
const DB = p => p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')));
T('E16', 'Escale proposée : sur la carte, bouton Propositions, vote pour ou contre', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, ideas: { s1: PROP } } }); await enter(p);
  ok(await has(p, '#ov .mk.prop'), 'proposition absente de la carte');
  await shot(p, 'E16-carte');
  await p.click('#propB'); await sleep(300); ok(!(await has(p, '#ov .mk.prop')), 'le bouton ne masque pas');
  await p.click('#propB'); await sleep(300);
  await crew(p, 'ideas'); ok(/Escale proposée : Nuit au mouillage/.test(await txt(p, '#crB')), 'liste');
  await p.$eval('#crB [data-a="nope"]', e => e.click()); await sleep(400);
  let db = await DB(p); ok(db.ideas.s1.nons.lea === true && db.ideas.s1.likes.lea === false, 'vote contre');
  await p.$eval('#crB [data-a="like"]', e => e.click()); await sleep(400);
  db = await DB(p); ok(db.ideas.s1.likes.lea === true && db.ideas.s1.nons.lea === false, 'le pour ne remplace pas le contre');
  await p.$eval('#crB [data-a="showIdea"]', e => e.click()); await sleep(700);
  ok(/Escale proposée/.test(await txt(p, '#shB')) && !(await has(p, '#retB')), 'un équipier ne doit pas pouvoir retenir');
  return p;
});
T('E3361', 'Lien d\'une idée sur la fiche de l\'escale : touchable, avant comme après, texte inchangé, visiteur compris (#336)', async () => {
  const url = 'https://exemple.org/taverne_(port)?a=1&b=2', tip = 'Demander Nikos. Lien : ' + url + '. Pas http://x.fr ni <b>gras</b>.';
  const lire = q => q.evaluate(() => { const d = [...document.querySelectorAll('#shB .kv>div')].find(e => e.querySelector('b').textContent === 'Le bon plan').lastElementChild;
    return { t: d.textContent.slice('Le bon plan'.length), a: [...d.querySelectorAll('a')].map(a => [a.getAttribute('href'), a.target, a.rel]), b: d.querySelectorAll('b').length, o: document.getElementById('sheet').scrollWidth - document.getElementById('sheet').clientWidth }; });
  /* escale déjà au programme avec son lien écrit en texte : rien à reprendre dans les données */
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, prog: { kioni: { tip } } } }); await enter(p); await p.click('#dayBar [data-d="mar"]'); await sleep(700); await fiche(p, 'kioni');
  const r = await lire(p); ok(r.t === tip && r.b === 1 && r.o <= 1, 'texte changé ou débordement : ' + JSON.stringify(r));
  ok(r.a.length === 1 && r.a[0][0] === url && r.a[0][1] === '_blank' && r.a[0][2] === 'noopener', 'liens : ' + JSON.stringify(r.a));
  await p.$eval('#shB .kv a', e => e.scrollIntoView({ block: 'center' })); await shot(p, 'E3361-lien');
  const v = await page(); await open(v, { hash: 'v=vitrine' }); await v.evaluate(tip => localStorage.setItem('ion27:pub:vitrine', JSON.stringify({ prog: { kioni: { tip } } })), tip); await v.reload({ waitUntil: 'load' }); await sleep(1500); await enter(v); await v.click('#dayBar [data-d="mar"]'); await sleep(700); await fiche(v, 'kioni');
  const rv = await lire(v); ok(await cls(v, 'html', 'isVis') && rv.t === tip && rv.a.length === 1 && !(await has(v, '#shB [data-a2], #shB .skbar')), 'visiteur : ' + JSON.stringify(rv));
  await v.ctx.close(); p.errs.push(...v.errs);
  /* idée avec lien retenue par le skipper */
  const s = await page(); await open(s, { sk: true, me: 'fran', db: { crew: CREW, ideas: { s1: { ...PROP, url } } } }); await enter(s);
  await crew(s, 'ideas'); await s.$eval('#crB [data-a="showIdea"]', e => e.click()); await sleep(800);
  await s.$eval('#retB [data-a="retain"]', e => e.click()); await sleep(900);
  const rs = await lire(s); ok(rs.a.length === 1 && rs.a[0][0] === url && rs.t === 'Lien : ' + url, 'escale retenue : ' + JSON.stringify(rs));
  await s.ctx.close(); p.errs.push(...s.errs);
  return p;
});
T('E378', 'Le bon plan : adresse à apostrophe entière ; hors ligne « il faut du réseau » sans rouvrir la fiche ; rien sans lien ; parenthèses sans fin (#378)', async () => {
  const url = "https://exemple.org/Baie_d'Afales";
  const lire = q => q.evaluate(() => { const n = document.querySelector('#bpOff'); return { m: n && n.offsetParent ? n.textContent : '', a: [...document.querySelectorAll('#shB .kv a')].map(a => a.getAttribute('href')) }; });
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, prog: { kioni: { tip: 'Voir ' + url + ' ce soir.' } } } }); await enter(p); await p.click('#dayBar [data-d="mar"]'); await sleep(700); await fiche(p, 'kioni');
  let r = await lire(p); ok(String(r.a) === url && r.m === '', 'en ligne : ' + JSON.stringify(r));
  await p.setOfflineMode(true); await sleep(500); r = await lire(p); ok(/il faut du réseau/.test(r.m), 'pas de mention : ' + JSON.stringify(r));
  await p.$eval('#bpOff', e => e.scrollIntoView({ block: 'center' })); await shot(p, 'E378-hors-ligne');
  /* fiche ouverte déjà sans réseau */
  await p.$eval('#shX', e => e.click()); await sleep(400); await fiche(p, 'kioni'); ok(/il faut du réseau/.test((await lire(p)).m), 'fiche ouverte hors ligne');
  await p.setOfflineMode(false); await sleep(500); r = await lire(p); ok(r.m === '' && await has(p, '#bpOff'), 'réseau revenu : ' + JSON.stringify(r));
  /* sans lien : aucune mention, même hors ligne ; texte absurde : la fiche s'ouvre tout de suite */
  const s = await page(); await open(s, { me: 'lea', db: { crew: CREW, prog: { kioni: { tip: 'Demander Nikos.' } } } }); await enter(s); await s.click('#dayBar [data-d="mar"]'); await sleep(700); await s.setOfflineMode(true); await fiche(s, 'kioni');
  ok(!(await has(s, '#bpOff')), 'mention sans lien'); await s.setOfflineMode(false);
  const gros = 'https://exemple.org/a' + ')'.repeat(60000);
  const g = await page(); await open(g, { me: 'lea', db: { crew: CREW, prog: { kioni: { tip: gros } } } }); await enter(g); await g.click('#dayBar [data-d="mar"]'); await sleep(700);
  const avant = Date.now(); await fiche(g, 'kioni'); const duree = Date.now() - avant;
  /* fiche() attend 700 ms après le toucher : il reste moins d'une seconde pour l'ouverture */
  ok(duree < 1700 && String((await lire(g)).a) === 'https://exemple.org/a', 'fiche au texte absurde : ' + duree + ' ms');
  await s.ctx.close(); await g.ctx.close(); p.errs.push(...s.errs, ...g.errs);
  return p;
});
T('E380', 'Idée : un lien avec une apostrophe reste, à la saisie comme sur une idée déjà enregistrée (#380)', async () => {
  const brut = "https://exemple.org/baie_d'Afales", bon = 'https://exemple.org/baie_d%27Afales';
  const voir = q => q.$$eval('#shB a', l => l.filter(a => a.textContent.startsWith('Voir le lien')).map(a => a.getAttribute('href')));
  /* idée enregistrée avant la correction */
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, ideas: { v1: { t: 'Vieille idée', cat: 'visite', la: 38.45, lo: 20.57, by: 'lea', at: 1, url: brut } } } }); await enter(p);
  await crew(p, 'ideas'); await p.$eval('#crB [data-a="showIdea"]', e => e.click()); await sleep(800);
  ok(String(await voir(p)) === bon, 'ancienne idée : ' + await voir(p));
  /* le formulaire la reprend et la garde à l'enregistrement, puis avec un nouveau lien */
  await p.$eval('#shB [data-a="editIdea"]', e => e.click()); await sleep(500);
  ok(await p.$eval('#ideaF [name="url"]', e => e.value) === bon, 'formulaire : lien perdu');
  await p.$eval('#ideaF [name="url"]', e => { e.value = "https://exemple.org/l'anse"; });
  await p.$eval('#ideaF .acts .btn:not(.s)', e => e.click()); await sleep(1200);
  await crew(p, 'ideas'); await p.$eval('#crB [data-a="showIdea"]', e => e.click()); await sleep(800);
  ok(String(await voir(p)) === 'https://exemple.org/l%27anse', 'nouveau lien : ' + await voir(p));
  await p.$eval('#shB a[target="_blank"]', e => e.scrollIntoView({ block: 'center' })); await shot(p, 'E380-lien');
  return p;
});
T('E385', 'Adresses saisies : « Https:// » gardé, un lien impossible est refusé avec un message et la saisie reste (#385)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW, ideas: { v1: { t: 'Taverne', cat: 'visite', la: 38.45, lo: 20.57, by: 'fran', at: 1, url: 'https://exemple.org/avec espace' } } } }); await enter(p);
  const enregistrer = f => p.$eval(f + ' .acts .btn:not(.s)', e => e.click());
  const fiche = async () => { await crew(p, 'ideas'); await p.$eval('#crB [data-a="showIdea"]', e => e.click()); await sleep(800); };
  const modifier = async () => { await p.$eval('#shB [data-a="editIdea"]', e => e.click()); await sleep(500); };
  const saisir = (nom, v) => p.$eval('#shB [name="' + nom + '"]', (e, v) => { e.value = v; }, v);
  const voir = () => p.$$eval('#shB a', l => l.filter(a => a.textContent.startsWith('Voir le lien')).map(a => a.getAttribute('href')).join());
  /* lien enregistré mais illisible : enregistrer une autre correction ne l'efface pas */
  await fiche(); await modifier(); await saisir('t', 'Taverne du port'); await enregistrer('#ideaF'); await sleep(1200);
  let db = await DB(p); ok(db.ideas.v1.t === 'Taverne du port' && db.ideas.v1.url === 'https://exemple.org/avec espace', 'ancien lien effacé : ' + db.ideas.v1.url);
  /* un lien que l'appli ne peut pas garder : message, formulaire ouvert, saisie intacte, rien d'écrit */
  await fiche(); await modifier(); await saisir('url', 'https://exemple.org/a "b"'); await enregistrer('#ideaF'); await sleep(600);
  ok(/Ce lien ne peut pas être gardé/.test(await txt(p, '#toast')), 'pas de message : ' + await txt(p, '#toast'));
  ok(await p.$eval('#ideaF [name="url"]', e => e.value) === 'https://exemple.org/a "b"', 'saisie perdue');
  ok((await DB(p)).ideas.v1.url === 'https://exemple.org/avec espace', 'écrit malgré le refus');
  await shot(p, 'E385-refus');
  await saisir('url', 'Https://exemple.org/menu'); await enregistrer('#ideaF'); await sleep(1200);
  await fiche(); ok(await voir() === 'https://exemple.org/menu', 'majuscule : ' + await voir());
  await p.click('#shX'); await sleep(500);
  /* case vidée puis aller-retour par la carte : le lien est bien effacé */
  await fiche(); await modifier(); await saisir('url', '');
  await p.$eval('#ideaF [data-a="ideaPlace"]', e => e.click()); await sleep(700);
  await p.$eval('#placeOk', e => e.click()); await sleep(900); await enregistrer('#ideaF'); await sleep(1200);
  ok((await DB(p)).ideas.v1.url === '', 'lien vidé revenu : ' + (await DB(p)).ideas.v1.url);
  await p.$eval('#shX', e => e.click()); await sleep(500);
  /* fiche du skipper : refus gardé à l'écran, puis lien Navily à apostrophe */
  await p.$$eval('#cards .card', l => l[1].click()); await sleep(900);
  await p.$eval('#shB [data-edit]', e => e.click()); await sleep(500);
  await saisir('navily', 'https://www.navily.com/fr/a b'); await enregistrer('#edF'); await sleep(600);
  ok(await p.$eval('#edF [name="navily"]', e => e.value) === 'https://www.navily.com/fr/a b', 'saisie Navily perdue');
  ok(/Ce lien ne peut pas être gardé/.test(await txt(p, '#toast')), 'pas de message Navily');
  await saisir('navily', '');
  await saisir('ph', 'url'); await saisir('phu', 'https://exemple.org/a b.jpg'); await enregistrer('#edF'); await sleep(600);
  ok(await p.$eval('#edF [name="phu"]', e => e.value) === 'https://exemple.org/a b.jpg', 'saisie de l\'image perdue');
  await saisir('phu', 'Https://exemple.org/a.jpg');
  await saisir('navily', "Https://www.navily.com/fr/l'anse"); await enregistrer('#edF'); await sleep(1200);
  db = await DB(p); ok(Object.values(db.prog || {}).some(x => x.navily === 'https://www.navily.com/fr/l%27anse'), 'Navily pas gardé : ' + JSON.stringify(db.prog));
  ok(await p.$$eval('#shB a', l => l.some(a => a.getAttribute('href') === 'https://www.navily.com/fr/l%27anse')), 'bouton Navily absent');
  db = await DB(p); ok(Object.values(db.prog || {}).some(x => x.ph === 'https://exemple.org/a.jpg'), 'image pas gardée');
  /* fiche au lien illisible en base : enregistrer autre chose ne l'efface pas */
  const q = await page(); await open(q, { sk: true, me: 'fran', db: { crew: CREW, prog: { abelike: { navily: 'https://x.fr/a b' } } } }); await enter(q);
  await q.$$eval('#cards .card', l => l.find(c => /Abelike/.test(c.textContent)).click()); await sleep(900);
  ok(await q.$eval('#shB [data-edit]', e => e.dataset.edit) === 'abelike', 'mauvaise fiche ouverte');
  await q.$eval('#shB [data-edit]', e => e.click()); await sleep(500);
  await q.$eval('#edF .acts .btn:not(.s)', e => e.click()); await sleep(1200);
  ok((await DB(q)).prog.abelike.navily === 'https://x.fr/a b', 'lien de la fiche effacé');
  await q.close();
  /* réservation */
  await p.click('#shX'); await sleep(500); await crew(p, 'docs');
  await p.$eval('#crB [data-a2="docN"]', e => e.click()); await sleep(400);
  await p.$eval('#crB form[data-f="doc"]', f => { f.elements.t.value = 'Vol'; f.elements.url.value = 'Https://exemple.org/vol'; f.requestSubmit(); }); await sleep(900);
  ok(await p.$$eval('#crB .dl a', l => l.some(a => a.textContent.startsWith('Lien') && a.getAttribute('href') === 'https://exemple.org/vol')), 'lien de la réservation');
  return p;
});
T('E17', 'Escale retenue par le skipper : programme, trajets, milles, « à vérifier »', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW, ideas: { s1: PROP } } }); await enter(p);
  await crew(p, 'ideas'); await p.$eval('#crB [data-a="showIdea"]', e => e.click()); await sleep(800);
  ok(/MN → .* MN ce jour-là/.test(await txt(p, '#retB')), 'aperçu des milles : ' + await txt(p, '#retB'));
  await p.$eval('#retB', e => e.scrollIntoView({ block: 'center' })); await shot(p, 'E17-retenir');
  await p.$eval('#retB [data-a="retain"]', e => e.click()); await sleep(900);
  let db = await DB(p); const id = db.ideas.s1.prog, seq = db.days.dim.seq;
  ok(db.prog[id].type === 'nuit' && db.prog[id].prop === 1 && seq.includes(id), 'pas au programme');
  ok(db.prog.abelike.type === 'bain' && seq.indexOf('abelike') < seq.indexOf(id), "l'ancienne nuit n'est pas devenue un bain");
  ok(/À vérifier avant/.test(await txt(p, '#shB')), 'mention à vérifier');
  for (let i = 0; i < 4; i++) { await p.$$eval('#shB [data-cok]', (l, i) => l[i].click(), i); await sleep(500); }
  db = await DB(p); ok(db.prog[id].cok.length === 4, 'les quatre points ne sont pas cochés');
  await p.click('#shX'); await sleep(500);
  await p.click('#dayBar .dseg:nth-child(3)'); await sleep(900);
  ok(/Sivota/.test(await txt(p, '#cards')) && /Horaires à revoir/.test(await txt(p, '#cards')), 'carte du dimanche');
  ok(await p.$eval('#cards .alr', e => e.getBoundingClientRect().height > 10), 'alerte écrasée');
  await shot(p, 'E17-dimanche');
  return p;
});
T('E18', 'Voter pour enlever une escale ; le skipper la retire puis la remet', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW, envies: { lea: { s: [], r: ['atokos'] } } } }); await enter(p);
  ok(/👎 1/.test(await txt(p, '#ov')), 'vote absent de la carte');
  await p.click('#dayBar .dseg:nth-child(5)'); await sleep(900);
  const i = await p.$$eval('#cards .card', l => l.findIndex(c => c.getAttribute('aria-label') === 'Atokos, One House Bay'));
  await (await p.$$('#cards .card'))[i].$eval('.more', e => e.click()); await sleep(900);
  await p.$eval('#envyB [data-vote="r"]', e => e.click()); await sleep(500);
  ok(/Pas pour moi · 2/.test(await txt(p, '#envyB')), await txt(p, '#envyB'));
  await p.$eval('#envyB [data-vote="s"]', e => e.click()); await sleep(500);
  let db = await DB(p); ok(db.envies.fran.s.includes('atokos') && !db.envies.fran.r.includes('atokos'), '👍 et 👎 non exclusifs');
  await shot(p, 'E18-fiche');
  await p.$eval('#shB [data-rm]', e => e.click()); await sleep(800);
  db = await DB(p); ok(db.days.mar.seq && !db.days.mar.seq.includes('atokos'), 'toujours au programme');
  ok(!(await p.$('#ov .mk[data-id="atokos"]')), 'toujours sur la carte');
  await crew(p, 'ideas'); ok(/Escales écartées/.test(await txt(p, '#crB')) && /Atokos/.test(await txt(p, '#crB')), 'liste des écartées');
  await p.$eval('#crB [data-a="restore"]', e => e.click()); await sleep(800);
  ok((await DB(p)).days.mar.seq.includes('atokos'), 'non remise');
  return p;
});

/* un bouton « présent » peut être écrasé ou recouvert : on vérifie qu'on peut vraiment le toucher */
const touchable = (p, sel) => p.$eval(sel, e => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.width >= 36 && r.height >= 36 && !!h && (h === e || e.contains(h)); }).catch(() => false);
T('E19', 'Votes 👍 👎 visibles et touchables sur petit écran : escale, activité, proposition, carte du programme', async () => {
  for (const sk of [false, true]) {
    const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { sk, me: 'lea', db: { crew: CREW, ideas: { s1: PROP } } }); await enter(p);
    const who = sk ? 'skipper' : 'équipier';
    await p.click('#dayBar .dseg:nth-child(3)'); await sleep(900);
    for (const name of ['Skorpios', 'Coucher de soleil à Katomeri']) {
      const card = '#cards .card[aria-label="' + name + '"]';
      await p.$eval(card, e => e.scrollIntoView({ inline: 'center', block: 'nearest' })); await sleep(700);
      for (const v of ['s', 'r']) ok(await p.$eval(card + ' [data-vote="' + v + '"]', e => { const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.height >= 36 && !!h && e.contains(h); }), who + ' : vote caché sur la carte ' + name);
      await p.click(card + ' [data-vote="r"]'); await sleep(500);
      ok(!(await cls(p, '#sheet', 'on')), 'voter sur la carte ouvre la fiche');
      await p.$eval(card + ' .more', e => e.click()); await sleep(900);
      for (const v of ['s', 'r']) ok(await touchable(p, '#envyB [data-vote="' + v + '"]'), who + ' : vote caché sur la fiche ' + name);
      ok(/Pas pour moi · 1/.test(await txt(p, '#envyB')), 'vote de la carte non repris : ' + await txt(p, '#envyB'));
      await p.click('#envyB [data-vote="r"]'); await sleep(500);
      ok(!/Pas pour moi · /.test(await txt(p, '#envyB')), 'un second toucher n\'annule pas');
      await p.click('#shX'); await sleep(500);
    }
    await crew(p, 'ideas');
    for (const a of ['like', 'nope']) ok(await touchable(p, '#crB [data-a="' + a + '"]'), who + ' : vote caché dans la liste des idées');
    await p.$eval('#crB [data-a="showIdea"]', e => e.click()); await sleep(800);
    for (const a of ['like', 'nope']) ok(await touchable(p, '#shB [data-a="' + a + '"]'), who + ' : vote caché sur la proposition');
    if (!sk) await p.ctx.close(); else return p;
  }
});

T('I6', 'Sécurité : fiches lisibles sans jeu, VHF et exemples avec le bateau, équipier sans saisie', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, boat: { fiche: { indicatif: 'SVTEST', mmsi: '237000000', gilets: '<b>Carré</b>' } } } }); await enter(p);
  await p.$eval('#infoB', e => e.click()); await sleep(500);
  await p.$eval('#itabs [data-t="sec"]', e => e.click()); await sleep(400);
  ok(/Homme à la mer/.test(await txt(p, '#secP')) && /passent avant/.test(await txt(p, '#secP')), 'fiches réflexes');
  await p.$eval('#secP [data-f="homme"] summary', e => e.click()); await sleep(200);
  await noOverflow(p, 'réflexes'); await shot(p, 'I6-reflexes');
  await p.$eval('#secP [data-sec="vhf"]', e => e.click()); await sleep(300);
  await p.$$eval('#secP details', l => l.forEach(d => d.open = true));
  const v = await txt(p, '#secP');
  ok(/Lefkas Marina, this is Deep Blue/.test(v) && /MAYDAY Deep Blue, call sign SVTEST, MMSI 237000000/.test(v), 'exemples');
  ok(/Delta · Echo · Echo · Papa/.test(v), 'nom épelé');
  await p.$eval('#secP [data-m="port"]', e => e.scrollIntoView()); await noOverflow(p, 'VHF'); await shot(p, 'I6-vhf');
  await p.$eval('#secP [data-sec="bateau"]', e => e.click()); await sleep(300);
  ok(!(await p.$('#boatF')), 'un équipier ne doit pas pouvoir modifier la fiche');
  ok(/<b>Carré<\/b>/.test(await txt(p, '#secP [data-ch="gilets"]')), 'texte non échappé');
  return p;
});
T('I7', 'Fiche du bateau saisie par le skipper, reprise dans les exemples ; MMSI faux refusé', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await enter(p);
  await p.$eval('#infoB', e => e.click()); await sleep(500);
  await p.$eval('#itabs [data-t="sec"]', e => e.click()); await sleep(300);
  await p.$eval('#secP [data-sec="bateau"]', e => e.click()); await sleep(300);
  await p.type('#boatF [name=indicatif]', 'svabc'); await p.type('#boatF [name=mmsi]', '123');
  await p.$eval('#boatF .acts .btn', e => e.click()); await sleep(400);
  ok(!(await DB(p)).boat, 'MMSI faux enregistré');
  await p.type('#boatF [name=mmsi]', '456789'); await shot(p, 'I7-fiche');
  await p.$eval('#boatF .acts .btn', e => e.click()); await sleep(500);
  ok((await DB(p)).boat.fiche.mmsi === '123456789', 'non enregistré');
  await p.$eval('#secP [data-sec="vhf"]', e => e.click()); await sleep(300);
  ok(/Call sign SVABC\. MMSI 123456789/.test(await txt(p, '#secP')), 'exemples non mis à jour');
  return p;
});
T('I8', 'Brevet du mousse : trois épreuves, erreur sans blocage, badges gardés', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW } }); await enter(p);
  await p.$eval('#infoB', e => e.click()); await sleep(500);
  await p.$eval('#itabs [data-t="sec"]', e => e.click()); await sleep(300);
  ok(!(await p.$('#secP [data-sec="jeu"]')), 'le jeu est resté dans Sécurité');
  await p.$eval('#inX', e => e.click()); await sleep(500);
  await p.evaluate(() => localStorage.setItem('ion27:brevet', '["quiz"]'));
  await p.$eval('#goCrew', e => e.click()); await sleep(600);
  await ctab(p, 'jeu');
  ok(await p.$$eval('#crB .sgame.ok', l => l.length) === 1, 'badge déjà gagné perdu');
  ok(/Badge (déjà )?gagné/.test(await qzPlay(p, 'quiz')), 'quiz non terminé');
  for (const id of ['ordre', 'epeler']) {
    await sleep(620); /* juste après un résultat, un appui est ignoré exprès (#285) */
    await p.$eval('#crB [data-play="' + id + '"]', e => e.click()); await sleep(200);
    let fautes = 0;
    for (let n = 0; n < 60 && await p.$('#crB .schoix'); n++) {
      /* essaie les choix l'un après l'autre : une erreur laisse réessayer */
      const ks = await p.$$eval('#crB .schoix:not(:disabled)', l => l.map(b => b.dataset.k));
      const avant = await txt(p, '#crB');
      for (const k of ks) { await p.$eval('#crB .schoix[data-k="' + k + '"]', e => e.click()); await sleep(40); if (/Pas tout à fait|Essaie encore|Pas encore/.test(await txt(p, '#crB'))) fautes++; else if ((await txt(p, '#crB')) !== avant) break; }
    }
    ok(/Badge (déjà )?gagné/.test(await txt(p, '#crB')), id + ' non terminée');
    ok(await p.$eval('#qzEnd .bwin .med', m => m.getBoundingClientRect().width >= 100 && !!m.textContent), id + ' : badge pas en grand');
    p.note = (p.note || '') + id + ' : ' + fautes + ' erreur(s) essayée(s). ';
  }
  ok(!/Mousse paré/.test(await txt(p, '#crB')), 'trois badges sur dix-neuf ne suffisent pas');
  await shot(p, 'I8-brevet');
  await p.reload({ waitUntil: 'load' }); await sleep(1500);
  ok((await p.evaluate(() => JSON.parse(localStorage.getItem('ion27:brevet')))).length === 3, 'badges perdus');
  const db = await DB(p);
  ok(db.crew.lea.badges.length === 3, 'badges absents de la fiche de Léa');
  ok(!db.boat, 'le jeu ne doit pas toucher au bateau');
  return p;
});
T('I9', 'Brevet : rubrique à lire puis badge, visible par tous à côté du prénom', async () => {
  const crew = JSON.parse(JSON.stringify(CREW));
  const autre = Object.keys(crew).find(k => k !== 'lea'); crew[autre].badges = ['noeuds', '<b>'];
  const p = await page(); await open(p, { me: 'lea', db: { crew } }); await enter(p);
  await p.$eval('#goCrew', e => e.click()); await sleep(600);
  await ctab(p, 'crew');
  ok((await p.$$('#crB .bdg .med.sup.mini')).length === 12 * Object.keys(crew).length, 'douze ronds par personne');
  await jeu(p, 'badges'); await toucher(p, '#crB .mbt[data-mbk="noeuds"]'); ok(/Aussi à bord : /.test(await txt(p, '#crB .mbf')), 'badge d\'un autre équipier invisible : ' + await txt(p, '#crB .mbf'));
  await ctab(p, 'crew');
  await ctab(p, 'jeu');
  await p.$eval('#crB [data-rub="vocab"]', e => e.click()); await sleep(200);
  ok((await p.$$('#crB details.sfic')).length >= 4, 'fiches absentes');
  await qzClick(p, '#crB [data-rub=""]');
  ok(/Badge (déjà )?gagné/.test(await qzPlay(p, 'vocab')), 'rubrique non terminée');
  ok((await DB(p)).crew.lea.badges.join() === 'vocab', 'badge non écrit sur la fiche');
  await ctab(p, 'crew');
  ok(await p.$$eval('#crB .bdg', l => l.every(b => [...b.querySelectorAll('.brow u')].map(u => u.textContent).join() === 'Quiz,Manœuvres,Nœuds' && !/ sur /.test(b.innerText))), 'trois rangées nommées, sans compte');
  await shot(p, 'I9-badges');
  return p;
});
T('E20', 'Bouton Propositions coupé : une idée qu\'on vient d\'ajouter disparaît aussi de la carte', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW } }); await enter(p);
  /* comme à la main : bouton « Proposer », « Montrer l'endroit », toucher la carte, garder « Juste une idée » */
  await p.click('#ideaB'); await sleep(500); await p.$eval('#shB [data-xmap]', e => e.click()); await sleep(500); await p.mouse.click(120, 330); await sleep(500); await p.click('#placeOk'); await sleep(600);
  await p.type('#ideaF [name=t]', 'Taverne test'); await p.$eval('#ideaF .acts .btn:not(.s)', e => e.click()); await sleep(1200);
  await p.click('#shX'); await sleep(700);
  const marks = () => p.$$eval('#ov [data-id^="idea:"]', e => e.length);
  ok(await marks() === 1, 'idée absente de la carte');
  await p.click('#propB'); await sleep(400);
  ok(await marks() === 0 && !/Taverne/.test(await txt(p, '#ov')), 'l\'idée reste sur la carte, bouton coupé');
  await p.click('#propB'); await sleep(400);
  ok(await marks() === 1, 'l\'idée ne revient pas');
  /* journal technique : ce qui s'est passé, sans texte saisi */
  const log = await p.evaluate(() => localStorage.getItem('ion27:log'));
  ok(/idée ajoutée type:simple idée/.test(log) && /propositions cachées/.test(log), 'traces absentes du journal'); ok(!/Taverne/.test(log), 'texte saisi dans le journal');
  return p;
});

T('E21', 'Idée validée (resto ou balade) : visible sur la vue des 7 jours, carte et fiches, même « Propositions » coupé', async () => {
  const idea = (t, cat, la, lo) => ({ t, stop: '', cat, la, lo, likes: {}, by: 'lea', at: 1 });
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW, ideas: { s1: idea('Zeta resto', 'resto', 38.6228, 20.6845), s2: idea('Zeta balade', 'rando', 38.66, 20.76) } } }); await enter(p);
  for (let n = 0; n < 2; n++) {
    await crew(p, 'ideas'); await p.$eval('#crB [data-a="showIdea"]' + (n ? '[data-id="s2"]' : '[data-id="s1"]'), e => e.click()); await sleep(900);
    await p.$eval('#shB [data-a="ideaProg"]', e => e.click()); await sleep(900);
    await p.$eval('#edF .acts .btn:not(.s)', e => e.click()); await sleep(900); await p.click('#shX'); await sleep(500);
  }
  const see = async (tag) => {
    await p.click('#dayBar .dseg:nth-child(1)'); await sleep(900);
    for (const name of ['Zeta resto', 'Zeta balade']) {
      ok(await p.$$eval('#ov .mk', (L, n) => L.some(e => (e.getAttribute('aria-label') || '').includes(n)), name), tag + ' : ' + name + ' absent de la carte 7 jours');
      ok(await has(p, '#cards .card[aria-label="' + name + '"]'), tag + ' : ' + name + ' absent des fiches 7 jours');
    }
  };
  await see('juste validée'); await shot(p, 'E21-7j');
  await p.click('#propB'); await sleep(400); await see('« Propositions » coupé');
  return p;
});

T('E26', 'Escale retenue puis supprimée : la proposition redevient à retenir, l\'ancienne nuit redevient une nuit', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW, ideas: { s1: PROP } } }); await enter(p);
  await crew(p, 'ideas'); await p.$eval('#crB [data-a="showIdea"]', e => e.click()); await sleep(800);
  await p.$eval('#retB [data-a="retain"]', e => e.click()); await sleep(900);
  let db = await DB(p); const id = db.ideas.s1.prog; ok(db.prog.abelike.type === 'bain', 'préparation : ancienne nuit en bain');
  await p.$eval('#shB [data-edit="' + id + '"]', e => e.click()); await sleep(600);
  await p.$eval('#edF [data-a="del"]', e => e.click()); await sleep(900);
  db = await DB(p); ok(db.prog.abelike.type === 'nuit', "l'ancienne nuit reste une pause bain");
  await crew(p, 'ideas'); ok(!/au programme ✓/.test(await txt(p, '#crB')), 'encore marquée « au programme ✓ »');
  await p.$eval('#crB [data-a="showIdea"]', e => e.click()); await sleep(800);
  ok(await has(p, '#retB [data-a="retain"]'), 'impossible de la retenir à nouveau');
  ok(!/Au programme ✓/.test(await txt(p, '#shB')), 'la fiche de la proposition dit encore « Au programme ✓ »');
  /* second cas : retenir de nouveau, « Retirer du programme », puis supprimer la fiche écartée */
  await p.$eval('#retB [data-a="retain"]', e => e.click()); await sleep(900);
  db = await DB(p); const id2 = db.ideas.s1.prog;
  await p.$eval('#shB [data-rm="' + id2 + '"]', e => e.click()); await sleep(900);
  await crew(p, 'ideas'); await p.$eval('#crB [data-a="showStop"][data-id="' + id2 + '"]', e => e.click()); await sleep(900);
  await p.$eval('#shB [data-edit="' + id2 + '"]', e => e.click()); await sleep(600);
  await p.$eval('#edF [data-a="del"]', e => e.click()); await sleep(900);
  db = await DB(p); ok(db.prog.abelike.type === 'nuit', 'retirée puis supprimée : la journée reste sans nuit');
  await crew(p, 'ideas'); ok(!/au programme ✓/.test(await txt(p, '#crB')), 'retirée puis supprimée : encore « au programme ✓ » dans la liste');
  return p;
});

T('E30', 'La nuit remplacée redevient la nuit ; les escales remises retrouvent leur place', async () => {
  /* le skipper avait fait de la grotte la nuit (Abelike en bain), puis on retient une autre nuit */
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW, ideas: { s1: PROP }, prog: { abelike: { type: 'bain' }, grotte: { type: 'nuit' } } } }); await enter(p);
  await crew(p, 'ideas'); await p.$eval('#crB [data-a="showIdea"]', e => e.click()); await sleep(800);
  await p.$eval('#retB [data-a="retain"]', e => e.click()); await sleep(900);
  let db = await DB(p); const id = db.ideas.s1.prog; ok(db.prog.grotte.type === 'bain' && db.prog[id].rep === 'grotte', 'nuit remplacée non notée');
  await p.$eval('#shB [data-edit="' + id + '"]', e => e.click()); await sleep(600);
  await p.$eval('#edF [data-a="del"]', e => e.click()); await sleep(900);
  db = await DB(p); ok(db.prog.grotte.type === 'nuit' && db.prog.abelike.type === 'bain', 'mauvaise nuit rétablie');
  /* « Sort de la journée » puis suppression : la nuit sortie revient */
  const r = await page(); await open(r, { sk: true, me: 'fran', db: { crew: CREW, ideas: { s1: PROP } } }); await enter(r);
  await crew(r, 'ideas'); await r.$eval('#crB [data-a="showIdea"]', e => e.click()); await sleep(800);
  await r.$eval('#retOld', e => { e.value = 'rm'; e.dispatchEvent(new Event('change', { bubbles: true })); });
  await r.$eval('#retB [data-a="retain"]', e => e.click()); await sleep(900);
  let d3 = await DB(r); const id3 = d3.ideas.s1.prog; ok(!d3.days.dim.seq.includes('abelike'), 'préparation : nuit sortie');
  await r.$eval('#shB [data-edit="' + id3 + '"]', e => e.click()); await sleep(600);
  await r.$eval('#edF [data-a="del"]', e => e.click()); await sleep(900);
  d3 = await DB(r); ok(d3.days.dim.seq.includes('abelike'), 'nuit sortie non remise : ' + d3.days.dim.seq.join());
  await r.ctx.close();
  /* retirer deux escales d'origine, les remettre : même ordre qu'avant */
  const q = await page(); await open(q, { sk: true, me: 'fran', db: { crew: CREW, days: { dim: { seq: ['skorpios', 'katomeri'] } } } }); await enter(q);
  await crew(q, 'ideas');
  for (const x of ['abelike', 'grotte']) { await q.$eval('#crB [data-a="restore"][data-id="' + x + '"]', e => e.click()); await sleep(700); await crew(q, 'ideas'); }
  const seq = (await DB(q)).days.dim.seq; ok(seq.join() === 'skorpios,grotte,abelike,katomeri', 'ordre : ' + seq.join());
  await p.ctx.close();
  return q;
});


T('E35', 'Journée vidée : la nuit remise en premier reste une nuit', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW, days: { dim: { seq: [] } } } }); await enter(p);
  await crew(p, 'ideas'); await p.$eval('#crB [data-a="restore"][data-id="abelike"]', e => e.click()); await sleep(900);
  const db = await DB(p); ok(db.days.dim.seq.join() === 'abelike', 'non remise : ' + db.days.dim.seq.join());
  ok(!(db.prog && db.prog.abelike && db.prog.abelike.type === 'bain'), 'enregistrée en « Bain & pause »');
  return p;
});
T('E36', 'Retirer du programme la nuit retenue : l’ancienne redevient la nuit', async () => {
  for (const old of ['bain', 'rm']) {
    const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW, ideas: { s1: PROP } } }); await enter(p);
    await crew(p, 'ideas'); await p.$eval('#crB [data-a="showIdea"]', e => e.click()); await sleep(800);
    await p.$eval('#retOld', (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, old);
    await p.$eval('#retB [data-a="retain"]', e => e.click()); await sleep(900);
    const id = (await DB(p)).ideas.s1.prog;
    await p.$eval('#shB [data-rm="' + id + '"]', e => e.click()); await sleep(900);
    const db = await DB(p);
    ok(db.days.dim.seq.includes('abelike') && !db.days.dim.seq.includes(id), old + ' : ' + db.days.dim.seq.join());
    ok(db.prog.abelike.type === 'nuit', old + " : l'ancienne nuit n'est pas redevenue la nuit");
    if (old === 'bain') return p;
    await p.ctx.close();
  }
});
T('E37', 'Revenir au programme d’origine : la journée retrouve sa nuit, la proposition redevient à retenir', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW, ideas: { s1: PROP } } }); await enter(p);
  await crew(p, 'ideas'); await p.$eval('#crB [data-a="showIdea"]', e => e.click()); await sleep(800);
  await p.$eval('#retB [data-a="retain"]', e => e.click()); await sleep(900);
  await p.click('#shX'); await sleep(500);
  await p.click('#dayBar .dseg:nth-child(3)'); await sleep(900);
  await p.$eval('#cards [data-eday="dim"]', e => e.click()); await sleep(700);
  await p.$eval('#dayF [data-a="dreset"]', e => e.click()); await sleep(900);
  const db = await DB(p); /* depuis #275, le retour est daté : il ne reste que la date, rien de la journée modifiée */
  ok(Object.keys((db.days && db.days.dim) || {}).join() === 'maj', 'journée non effacée : ' + JSON.stringify(db.days.dim));
  ok(db.prog.abelike.type === 'nuit', 'la journée reste sans nuit');
  await crew(p, 'ideas'); ok(!/au programme ✓/.test(await txt(p, '#crB')), 'la proposition reste « au programme »');
  ok(!(await has(p, '#outD')), 'la fiche effacée ne doit pas doubler la proposition dans Écartés');
  await p.$eval('#crB [data-a="showIdea"]', e => e.click()); await sleep(800);
  ok(await has(p, '#retB [data-a="retain"]'), 'impossible de la retenir à nouveau');
  return p;
});
const IDEA = { t: 'Taverne du port', cat: 'resto', note: 'Poisson grillé.', img: '', la: 38.62, lo: 20.69, likes: { paul: true }, nons: {}, by: 'lea', at: 1 };
T('E38', 'Idée supprimée : dans « Écartés » (repliée), plus sur la carte ; remise avec note et votes', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, ideas: { i1: IDEA } } }); await enter(p);
  await crew(p, 'ideas'); await p.$eval('#crB [data-a="showIdea"]', e => e.click()); await sleep(800);
  await p.$eval('#shB [data-a="delIdea"]', e => e.click()); await sleep(800);
  let db = await DB(p); ok(db.ideas.i1 && db.ideas.i1.del > 0, 'idée effacée au lieu d’être écartée');
  ok(!(await p.$('#ov [data-id="idea:i1"]')), 'encore sur la carte');
  await crew(p, 'ideas');
  ok((await txt(p, '#outD summary')) === 'Écartés (1)', 'titre : ' + await txt(p, '#outD summary'));
  ok(!(await p.$eval('#outD', e => e.open)), 'liste ouverte d’emblée');
  ok(!(await has(p, '#outD .votes, #outD [data-a="like"]')), 'des votes dans Écartés');
  await p.click('#outD summary'); await sleep(300); ok(await touchable(p, '#outD [data-a="restoreIdea"]'), '« Remettre » intouchable');
  await shot(p, 'E38-ecartes');
  await p.click('#outD [data-a="restoreIdea"]'); await sleep(800);
  db = await DB(p); ok(!db.ideas.i1.del && db.ideas.i1.note === 'Poisson grillé.' && db.ideas.i1.likes.paul === true, 'note ou votes perdus');
  ok(!(await has(p, '#outD')), 'toujours dans Écartés');
  /* un autre équipier voit l'idée écartée mais ne peut pas la remettre ; un visiteur ne voit rien */
  const q = await page(); await open(q, { me: 'paul', db: { crew: CREW, ideas: { i1: { ...IDEA, del: 5 } } } }); await enter(q);
  await crew(q, 'ideas'); ok(/Écartés \(1\)/.test(await txt(q, '#crB')) && !(await has(q, '[data-a="restoreIdea"]')), 'un non-auteur peut remettre');
  await q.ctx.close();
  return p;
});
T('E39', 'Écartés : un spot supprimé et une escale retirée se remettent (skipper seul)', async () => {
  const db0 = { crew: CREW, prog: { atokos: { _del: true } }, days: { dim: { seq: ['skorpios', 'abelike'] } } };
  const q = await page(); await open(q, { me: 'lea', db: db0 }); await enter(q); await crew(q, 'ideas');
  ok(/Atokos/.test(await txt(q, '#outD')) && !(await has(q, '#outD [data-a="restoreSpot"], #outD [data-a="restore"]')), 'un équipier peut remettre une escale');
  await q.ctx.close();
  const p = await page(); await open(p, { sk: true, me: 'fran', db: db0 }); await enter(p); await crew(p, 'ideas');
  await p.$eval('#outD [data-a="restoreSpot"][data-id="atokos"]', e => e.click()); await sleep(900);
  const db = await DB(p); ok(!db.prog.atokos._del, 'toujours supprimé');
  ok((await p.$('#ov .mk[data-id="atokos"]')) !== null, 'absent de la carte');
  ok(!(await has(p, '#outD [data-id="atokos"]')), 'toujours dans Écartés');
  return p;
});
T('E40', 'Chercher autour d’un point : du plus près au plus loin, sur la carte et en liste, proposer, hors ligne, visiteur', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW } }); await enter(p);
  const choose = async () => {
    await crew(p, 'ideas'); await propo(p, '[data-a2="explore"]'); await sleep(500);
    await p.$eval('#xpNear', e => { e.value = '__pin'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(700);
  };
  await choose();
  ok(await vis(p, '#placeB') && !(await cls(p, '#sheet', 'on')), 'la carte n’est pas prête à recevoir le point');
  /* le point est posé à côté de Kioni, où sont les lieux simulés */
  const r = await p.$eval('#ov .mk[data-id="kioni"]', e => { const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  await p.mouse.click(r.x + 2, r.y + 2); await sleep(5000);
  ok(!(await cls(p, '#sheet', 'on')) && await has(p, '#ov .xppin'), 'épingle non visible après la pose');
  await p.click('#xpBL'); await sleep(700);
  const nm = await p.$$eval('#shB .xpd', l => l.map(e => parseFloat(e.textContent.replace('à ', '').replace(',', '.'))));
  ok(nm.length >= 2, 'lieux trouvés : ' + nm.length + ' ' + await txt(p, '#xpR'));
  ok(nm.every((v, i) => !i || v >= nm[i - 1]), 'pas du plus près au plus loin : ' + nm.join());
  ok(/village d'Ithaque/.test(await txt(p, '#shB')) && await has(p, '#shB .xpi .xpe'), 'descriptif ou icône absent');
  await shot(p, 'E40-liste');
  await p.$eval('#shB [data-xm]', e => e.click()); await sleep(900);
  ok(!(await cls(p, '#sheet', 'on')) && await has(p, '#ov .xppin') && (await p.$$('#ov .mk[data-id^="xp:"]')).length === nm.length, 'repères absents de la carte');
  ok(/lieux autour/.test(await txt(p, '#xpB')), 'bandeau : ' + await txt(p, '#xpB'));
  const km = await p.$$eval('#ov .xpkm text', l => l.map(e => e.textContent));
  ok(km.length >= 1 && km.every(t => /^\d+(,\d)? MN$/.test(t)), 'distances absentes de la carte : ' + km.join());
  await shot(p, 'E40-carte');
  /* un genre trie autour du point sans le perdre ni ses distances */
  await p.click('#xpBL'); await sleep(500);
  await p.$eval('#shB [data-xc="resto"]', e => e.click()); await sleep(500);
  const restos = await p.$$eval('#shB .xpd', l => l.length);
  ok(restos >= 1 && restos < nm.length && await has(p, '#ov .xppin'), 'après « Restos » : ' + restos + ' lieux avec distance');
  await p.$eval('#shB [data-xc="resto"]', e => e.click()); await sleep(500);
  ok((await p.$$('#shB .xpd')).length === nm.length, 'retoucher le genre ne rend pas tout');
  await p.$eval('#shB [data-xm]', e => e.click()); await sleep(900);
  await p.click('#xpBL'); await sleep(500);
  await p.$eval('#shB [data-xi="0"]', e => e.click()); await sleep(900);
  ok(await p.$eval('#ideaF [name="t"]', e => e.value.length > 2) && /Position choisie/.test(await txt(p, '#ideaF')), 'idée non préremplie');
  await p.click('#shX'); await sleep(500);
  await p.$eval('#xpBX', e => e.click()); await sleep(300);
  ok(!(await has(p, '#ov .xppin')) && !(await vis(p, '#xpB')), '✕ ne termine pas la recherche');
  /* hors ligne : un message clair, le point reste */
  await choose();
  await p.setOfflineMode(true);
  await p.mouse.click(r.x + 2, r.y + 2); await sleep(900);
  ok(/il faut du réseau/i.test(await txt(p, '#xpB')), 'pas de message hors ligne');
  ok(await has(p, '#ov .xppin'), 'le point a disparu');
  await p.setOfflineMode(false);
  const v = await page(); await open(v, { hash: 'v=vitrine' }); await enter(v);
  ok(!(await vis(v, '#ideaB')) && !(await vis(v, '#crewB')) && !(await vis(v, '#xpB')), 'un visiteur accède à la recherche');
  await v.ctx.close();
  return p;
});
T('E41', 'Retraits en chaîne, puis remettre : la nuit d’origine puis la nuit retirée reviennent', async () => {
  const B = { ...PROP, t: 'Spartochori', la: 38.6570, lo: 20.7610, at: 2 };
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW, ideas: { s1: PROP, s2: B } } }); await enter(p);
  const retain = async id => {
    await crew(p, 'ideas'); await p.$eval('#crB [data-a="showIdea"][data-id="' + id + '"]', e => e.click()); await sleep(800);
    await p.$eval('#retB [data-a="retain"]', e => e.click()); await sleep(900);
    return (await DB(p)).ideas[id].prog;
  };
  const retire = async id => {
    await crew(p, 'ideas'); await p.click('#crB [data-a="showIdea"]').catch(() => {}); await sleep(300);
    await p.$eval('#shX', e => e.click()); await sleep(400);
    await p.evaluate(id => { const b = document.createElement('button'); b.dataset.rm = id; document.getElementById('shB').appendChild(b); b.click(); }, id); await sleep(900);
  };
  const a = await retain('s1'), b = await retain('s2');
  await retire(a); await retire(b);
  let db = await DB(p);
  ok(!db.days.dim.seq.includes(a) && !db.days.dim.seq.includes(b), 'une escale retirée est revenue : ' + db.days.dim.seq.join());
  ok(db.prog.abelike.type === 'nuit', 'la nuit d’origine n’est pas revenue');
  /* remettre une nuit qui n'a remplacé personne d'encore présent ne fait pas deux nuits */
  await crew(p, 'ideas'); await p.$eval('#crB [data-a="restore"][data-id="' + b + '"]', e => e.click()); await sleep(900);
  db = await DB(p); ok(db.prog[b].type === 'nuit' && db.prog.abelike.type === 'bain', 'la nuit remise ne reprend pas sa place : ' + db.prog[b].type);
  return p;
});
T('E42', 'Idée écartée par un autre pendant que sa fiche est ouverte : pas d’erreur, un message', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, ideas: { i1: IDEA } } }); await enter(p);
  await crew(p, 'ideas'); await p.$eval('#crB [data-a="showIdea"]', e => e.click()); await sleep(800);
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.ideas.i1.del = 5; localStorage.setItem('ion27db:demo', JSON.stringify(d)); });
  await p.$eval('#shB [data-a="delIdea"]', e => e.click()); await sleep(800);
  await crew(p, 'ideas'); ok(/Écartés \(1\)/.test(await txt(p, '#crB')), 'liste');
  await p.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'like'; b.dataset.id = 'i1'; document.getElementById('shB').appendChild(b); b.click(); }); await sleep(300);
  ok(/vient d'être écartée/.test(await txt(p, '#toast')), 'message : ' + await txt(p, '#toast'));
  return p;
});
T('E49', 'Petit écran : épingle visible et déplaçable, photo, descriptif et crédit sur chaque résultat', async () => {
  const commons = [/commons\.wikimedia\.org/, u => ({ query: { pages: { 1: { title: 'File:K.jpg', imageinfo: [{ mime: 'image/jpeg', thumburl: 'https://upload.wikimedia.org/k' + encodeURIComponent((u.match(/ggscoord=([^&]+)/) || [])[1]) + '.jpg', extmetadata: { Artist: { value: '<b>Ana</b>' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }] } } } })];
  const nomi = [/nominatim/, () => [{ lat: '38.4480', lon: '20.6950', name: 'Taverna Kalliopi', display_name: 'Taverna Kalliopi, Kioni', category: 'amenity', type: 'restaurant', extratags: { cuisine: 'greek', opening_hours: '12:00-23:00' } }, { lat: '38.4600', lon: '20.7000', name: 'Bar Sans Rien', display_name: 'Bar Sans Rien, Kioni', category: 'amenity', type: 'bar', extratags: {} }]];
  MOCK.unshift(commons, nomi);
  try {
    const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { me: 'lea', db: { crew: CREW } }); await enter(p);
    await crew(p, 'ideas'); await propo(p, '[data-a2="explore"]'); await sleep(500);
    await p.$eval('#xpNear', e => { e.value = '__pin'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(900);
    const k = await p.$eval('#ov .mk[data-id="kioni"]', e => { const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
    await p.mouse.click(k.x, k.y); await sleep(5000);
    /* la tête de l'épingle est à l'écran et au premier plan : on peut la saisir */
    const tete = () => p.$eval('#ov .xppin path', e => { const b = e.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + 12, h = document.elementFromPoint(x, y); return { x, y, ok: !!h && !!h.closest('.xppin') }; });
    const a = await tete(); ok(a.ok, 'épingle cachée'); await shot(p, 'E49-epingle');
    ok(a.y - 12 > await p.$eval('.mtl', e => e.getBoundingClientRect().bottom), 'épingle sous les boutons de la carte');
    const km = () => p.$$eval('#ov .xpkm text', l => l.map(e => e.textContent).join());
    const avant = await km(), pos = await p.$eval('#ov .xppin path', e => e.getAttribute('d'));
    await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(a.x + 30, a.y + 20, { steps: 4 }); await p.mouse.move(a.x + 70, a.y + 40, { steps: 4 }); await p.mouse.up(); await sleep(5000);
    const b = await tete(); ok(b.ok && Math.hypot(b.x - a.x, b.y - a.y) > 60, 'épingle non déplacée : ' + Math.hypot(b.x - a.x, b.y - a.y));
    ok((await p.$eval('#ov .xppin path', e => e.getAttribute('d'))) !== pos && (await km()) !== avant, 'les distances ne suivent pas : ' + avant + ' / ' + await km());
    await shot(p, 'E49-deplacee');
    await p.click('#xpBL'); await sleep(1500);
    const items = await p.$$eval('#shB .xpi', l => l.map(e => ({ img: !!e.querySelector('img'), txt: e.textContent })));
    ok(items.length >= 2 && items.every(x => x.img && /Photo : /.test(x.txt)), 'photo ou crédit absent : ' + JSON.stringify(items));
    ok(items.some(x => /Ana · Wikimedia Commons \(CC BY-SA 4\.0\) · prise à proximité/.test(x.txt)), 'crédit ou mention « à proximité » absent');
    ok(items.some(x => /cuisine grecque · horaires : 12:00-23:00/.test(x.txt)) && items.some(x => /Pas de description publiée/.test(x.txt)), 'descriptif absent : ' + items.map(x => x.txt).join(' | '));
    await shot(p, 'E49-liste');
    /* déplacer l'épingle hors ligne garde les lieux déjà trouvés */
    await p.click('#shX'); await sleep(600);
    await p.setOfflineMode(true);
    const c = await tete(); await p.mouse.move(c.x, c.y); await p.mouse.down(); await p.mouse.move(c.x - 30, c.y - 20, { steps: 4 }); await p.mouse.up(); await sleep(900);
    ok((await p.$$('#ov .mk[data-id^="xp:"]')).length === items.length && /réseau/.test(await txt(p, '#xpB')), 'hors ligne : lieux perdus ou pas de message');
    await p.setOfflineMode(false);
    /* lâchée sous les cartes du bas : la carte la remontre */
    const d = await tete(); await p.mouse.move(d.x, d.y); await p.mouse.down(); await p.mouse.move(d.x, 600, { steps: 6 }); await p.mouse.up(); await sleep(5000);
    ok((await tete()).ok, 'épingle lâchée en bas : cachée');
    return p;
  } finally { MOCK.splice(MOCK.indexOf(commons), 1); MOCK.splice(MOCK.indexOf(nomi), 1); }
});
T('E50', 'Depuis la carte : bouton et appui long au doigt posent l’épingle ; genres en plus et genre tapé ; photo du coin quand rien de près, banque occupée réessayée', async () => {
  let occupee = 1; const vus = [];
  const commons = [/commons\.wikimedia\.org/, u => {
    if (occupee-- > 0) return { error: { code: 'cirrussearch-too-busy-error' } };
    if (!/ggsradius=4000/.test(u)) return { query: { pages: {} } };
    return { query: { pages: { 1: { title: 'File:V.jpg', imageinfo: [{ mime: 'image/jpeg', thumburl: 'https://upload.wikimedia.org/village.jpg', extmetadata: { Artist: { value: 'Ana' } } }] } } } };
  }];
  const nomi = [/nominatim/, u => { const q = decodeURIComponent((u.match(/[?&]q=([^&]+)/) || [])[1] || ''); vus.push(q); const [x0, y0, x1, y1] = decodeURIComponent((u.match(/viewbox=([^&]+)/) || [])[1] || '20.6,38.5,20.8,38.3').split(',').map(Number); return [{ lat: String((y0 + y1) / 2 + .002), lon: String((x0 + x1) / 2), name: q === 'bakery' ? 'Fournil Test' : q === 'dive centre' ? 'Plongée Test' : 'Lieu ' + q, display_name: q, category: 'amenity', type: 'restaurant', extratags: { website: q === 'restaurant' ? 'https://exemple.test/' : 'javascript:alert(1)' } }]; }];
  MOCK.unshift(commons, nomi);
  try {
    const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { me: 'lea', db: { crew: CREW } }); await enter(p);
    ok(await vis(p, '#ideaB') && !(await vis(p, '#pinB')), 'pas de bouton « Proposer » seul sur la carte');
    /* appui long au doigt, sur un endroit libre de la carte */
    const libre = () => p.evaluate(() => { for (let y = 200; y < 420; y += 14) for (let x = 40; x < 320; x += 14) { const h = document.elementFromPoint(x, y); /* Chrome rabat un doigt sur le bouton voisin (environ 15 points) : « libre » veut dire loin de tout bouton */ const seul = [-18, 0, 18].every(dx => [-18, 0, 18].every(dy => { const v = document.elementFromPoint(x + dx, y + dy); return v && !v.closest('button'); })); if (seul && h && h.closest('#map') && !h.closest('[data-id]')) return { x, y }; } });
    const pt = await libre();
    await p.touchscreen.touchStart(pt.x, pt.y); await sleep(900); await p.touchscreen.touchEnd(); await sleep(5500);
    ok(await has(p, '#ov .xppin'), 'appui long : pas d’épingle');
    ok(await cls(p, '#dock', 'mini'), 'les cartes du bas ne se replient pas');
    await p.click('#xpBX'); await sleep(500); ok(!(await has(p, '#ov .xppin')), 'épingle restée');
    ok(!(await cls(p, '#dock', 'mini')), 'les cartes du bas restent repliées');
    /* un appui court ne pose rien */
    await p.touchscreen.tap(pt.x, pt.y); await sleep(900); ok(!(await has(p, '#ov .xppin')), 'un simple toucher a posé une épingle');
    await p.$eval('#sheet', e => { if (e.classList.contains('on')) document.querySelector('#shX').click(); }); await sleep(600);
    /* le bouton de la carte */
    await loupe(p); await sleep(900); const q = await libre(); await p.touchscreen.tap(q.x, q.y); await sleep(5500);
    ok(await has(p, '#ov .xppin'), 'bouton : pas d’épingle ' + JSON.stringify([q, p.errs]));
    await p.click('#xpBL'); await sleep(3500);
    let t = await txt(p, '#shB');
    ok(/vue du coin, pas ce lieu/.test(t), 'pas de photo du coin : ' + t.slice(-300));
    ok(await has(p, '#shB .xpi a[href="https://exemple.test/"]') && !(await has(p, '#shB a[href^="javascript"]')), 'lien du site');
    /* genre de la liste, puis genre tapé : autour du point, qui reste */
    await p.$eval('#shB [data-xc="pain"]', e => e.click()); await sleep(6500);
    t = await txt(p, '#xpR, #shB'); ok(/Fournil Test/.test(t) && !/Lieu restaurant/.test(t) && await has(p, '#ov .xppin'), 'genre Boulangerie : ' + t.slice(0, 400));
    await p.type('#xpGQ', 'Plongée'); await p.keyboard.press('Enter'); await sleep(6500);
    t = await txt(p, '#shB'); ok(/Plongée Test/.test(t) && vus.includes('dive centre'), 'genre tapé : ' + vus.join());
    await shot(p, 'E50-genres');
    return p;
  } finally { MOCK.splice(MOCK.indexOf(commons), 1); MOCK.splice(MOCK.indexOf(nomi), 1); }
});
T('E33', 'Caisse et courses retirées : plus de rubrique, anciennes données laissées en base', async () => {
  const old = { exp: { x1: { l: 'Ancienne dépense', amt: 6000, payer: 'paul', for: [], at: 100 } }, shop: { s1: { t: 'Vieux pain', g: 'autre', done: false, at: 1 } } };
  for (const phase of ['prep', 'soon', 'trip', 'after']) {
    const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW, ...old }, query: '?local&phase=' + phase }); await crew(p);
    for (const g of ['idees', 'listes', 'groupe', 'jeu']) {
      await p.$eval('#crT [data-cg="' + g + '"]', e => e.click()); await sleep(300);
      ok(!(await has(p, '#crT [data-ct="exp"]')) && !(await has(p, '#crT [data-ct="shop"]')), phase + ' : rubrique encore là dans ' + g);
      ok(!/Ancienne dépense|Vieux pain|Caisse|Avitaillement/.test(await txt(p, '#crB')), phase + ' : reste visible dans ' + g);
    }
    /* retirer quelqu'un ne réécrit plus les anciennes dépenses */
    await p.$eval('#crT [data-cg="groupe"]', e => e.click()); await sleep(300); await ctab(p, 'crew');
    await p.$eval('#crB [data-a="delM"][data-id="paul"]', e => e.click()); await sleep(500);
    const db = await DB(p);
    ok(!db.crew.paul, phase + ' : personne non retirée');
    ok(JSON.stringify(db.exp) === JSON.stringify(old.exp) && JSON.stringify(db.shop) === JSON.stringify(old.shop), phase + ' : anciennes données modifiées');
    await p.ctx.close();
  }
});

T('E370', 'Équipier retiré : ses votes, pouces et objets ne comptent plus, reviennent avec le même prénom ; liste pas sûre, totaux inchangés (#370)', async () => {
  const at = Date.now() - 9e6;
  const db = {
    crew: CREW,
    polls: { pa: { q: 'Dîner ?', opts: ['Port', 'Bord'], votes: { paul: 0, lea: 0, fran: 1 }, by: 'lea', at, closed: false },
      pb: { q: 'Hier ?', opts: ['Oui', 'Non'], votes: { paul: 0, lea: 1 }, by: 'lea', at: at - 1, closed: true } },
    ideas: { i1: { t: 'Baignade', cat: 'autre', likes: { paul: true, lea: true }, nons: {}, by: 'lea', at },
      i2: { t: 'Taverne', cat: 'autre', likes: { lea: true }, nons: { paul: true }, by: 'lea', at: at - 1 } },
    envies: { paul: { s: ['ligia'], r: [] }, lea: { s: ['ligia'], r: [] } },
    bring: { ba: { t: 'Enceinte', who: 'paul', by: 'lea', at } } };
  const lit = async p => { await crew(p, 'polls'); const v = await txt(p, '#crB');
    await ctab(p, 'ideas'); const i = await p.$$eval('#crB .lst li', l => l.map(x => x.textContent + '|' + [...x.querySelectorAll('.vt')].map(b => b.getAttribute('aria-label')).join(',')));
    await ctab(p, 'bring'); return { v, i: i.join(' / '), b: (await p.$$eval('#crB .lst li', l => l.map(x => x.textContent))).find(x => /Enceinte/.test(x)) }; };
  const p = await page(); await open(p, { sk: true, me: 'fran', db });
  let r = await lit(p);
  ok(/3 votes/.test(r.v) && /Paul/.test(r.v) && /Paul s'en occupe/.test(r.b), 'avant le retrait : ' + r.v);
  await ctab(p, 'crew'); await p.$eval('#crB [data-a="delM"][data-id="paul"]', e => e.click()); await sleep(500);
  await p.$eval('#crX', e => e.click()); await sleep(500);
  r = await lit(p);
  ok(/2 votes/.test(r.v) && /1 vote · clos/.test(r.v) && !/Paul|\?Léa|\?,/.test(r.v), 'sondages : ' + r.v);
  ok(/Ça me tente : 1/.test(r.i) && !/Ça me tente : 2|Pas pour moi : 1/.test(r.i), 'idées : ' + r.i);
  ok(/Personne pour l'instant/.test(r.b) && /Je prends/.test(r.b) && !/s'en occupe/.test(r.b), 'objet : ' + r.b);
  /* les cartes du programme, restées derrière le panneau, suivent aussi */
  const cartesVotes = await p.$$eval('#cards .envyT', l => l.map(x => x.textContent).join(' '));
  ok(/1/.test(cartesVotes) && !/2/.test(cartesVotes), 'pouces des cartes périmés : ' + cartesVotes);
  let d = await DB(p);
  ok(d.polls.pa.votes.paul === 0 && d.ideas.i1.likes.paul === true && d.bring.ba.who === 'paul', 'rien ne doit être effacé');
  await shot(p, 'E370');
  /* son téléphone : il touche son ancien vote, donne le même prénom, et le garde */
  const sans = { ...db, crew: { fran: CREW.fran, lea: CREW.lea } };
  const q = await page(); await open(q, { me: 'paul', db: sans });
  await crew(q, 'polls'); ok(!(await has(q, '#crB .opt.me')) && /2 votes/.test(await txt(q, '#crB')), 'retiré : son vote ne doit plus compter');
  await q.$eval('#crB [data-a="vote"][data-id="pa"][data-i="0"]', e => e.click()); await sleep(500);
  await quiEs(q, 'Paul'); await sleep(600);
  d = await DB(q); ok(d.crew.paul && d.polls.pa.votes.paul === 0, 'son vote a été annulé en revenant : ' + JSON.stringify(d.polls.pa.votes));
  ok(/3 votes/.test(await txt(q, '#crB')), 'son vote n\'est pas revenu');
  await ctab(q, 'bring'); ok(/Paul s'en occupe/.test(await txt(q, '#crB')), 'son objet n\'est pas revenu');
  /* liste pas sûre (rien reçu du serveur) : on compte comme avant */
  const h = await page(); await open(h, { me: 'fran', db: sans });
  await h.evaluate(() => { localStorage.removeItem('ion27:got:crew:demo'); localStorage.setItem('ion27:cache', '1'); });
  await h.reload({ waitUntil: 'load' }); await sleep(1500);
  await crew(h, 'polls'); ok(/3 votes/.test(await txt(h, '#crB')), 'liste pas sûre : totaux changés');
  return p;
});

T('E34', 'Accueil « Infos et sécurité » et bouton « Urgences » ; carnet dans À bord, jeu dans son onglet', async () => {
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW } });
  ok((await p.$eval('#goInfo', e => e.getAttribute('aria-label') + ' / ' + e.textContent)) === 'Infos et sécurité / Infos', 'libellé : ' + await txt(p, '#goInfo'));
  await noOverflow(p, 'accueil');
  await p.$eval('#urgTop', e => e.click()); await sleep(600);
  ok(await cls(p, '#itabs [data-t="urg"]', 'on') && /Ambulance/.test(await txt(p, '#urgP')), 'les urgences ne s\'ouvrent pas');
  await p.$eval('#inX', e => e.click()); await sleep(600); ok(!(await cls(p, '#splash', 'off')), 'pas revenu à l\'accueil');
  await carnet(p); ok(/Notre semaine/.test(await txt(p, '#cnB')), 'carnet absent de À bord');
  await noOverflow(p, 'Infos, carnet');
  await p.$eval('#inX', e => e.click()); await sleep(500);
  await crew(p); ok(!(await has(p, '#crT [data-cg="carnet"]')) && await has(p, '#crT [data-cg="jeu"]'), 'onglets');
  await ctab(p, 'jeu'); ok(await has(p, '#crB [data-rub="quiz"]'), 'jeu absent de son onglet');
  /* sans invitation : le jeu reste jouable, le carnet ne montre rien */
  const q = await page(); await open(q, { hash: 'x=1', essai: true }); await crew(q); await ctab(q, 'jeu');
  ok(await has(q, '#crB [data-rub="quiz"]'), 'jeu fermé sans invitation'); await q.$eval('#crX', e => e.click()); await sleep(500);
  await carnet(q); ok(/invitation/.test(await txt(q, '#cnB')), 'carnet sans invitation');
  ok(await q.$eval('#cnB', e => !e.querySelector('form, .cne, .cnjour, .cncarte')), 'contenu du carnet sans invitation');
  await q.ctx.close();
  return p;
});

T('E43', 'Infos : la demande de prénom ne recouvre ni les urgences ni une fiche', async () => {
  const p = await page(); await open(p, { db: { crew: CREW }, wait: 200 });
  await p.$eval('#urgTop', e => e.click()); await sleep(3000);
  ok(await cls(p, '#infoP', 'on') && !(await cls(p, '#whoM', 'on')), 'la fenêtre recouvre les urgences');
  await p.$eval('#inX', e => e.click()); await sleep(2800);
  ok(await cls(p, '#whoM', 'on'), 'prénom jamais demandé ensuite');
  return p;
});
T('E506', 'Installer : le bouton reste sur l’accueil à toutes les tailles, sans repousser le bouton principal (#506, #538)', async () => {
  const db = { news: { n1: { t: 'Pensez à l’assurance annulation avant le 15 mars et à m’envoyer vos pièces d’identité, merci à tous.', at: Date.now() } } };
  let p;
  for (const [width, height] of [[320, 568], [568, 320], [640, 360], [390, 664]]) {
    p = await page({ width, height, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db });
    const r = await p.evaluate(() => { const vu = s => getComputedStyle(document.querySelector(s)).display !== 'none';
      return { grand: vu('#instB'), cta: document.getElementById('goB').getBoundingClientRect().bottom, bas: document.getElementById('accB').getBoundingClientRect().top }; });
    ok(r.grand, width + '×' + height + ' : bouton d\'installation ' + JSON.stringify(r));
    ok(r.cta <= r.bas + 1, width + '×' + height + ' : bouton principal sous la barre ' + JSON.stringify(r)); await shot(p, 'E506-' + width + 'x' + height);
  }
  return p;
});
T('E635', 'Bandeau d’installation : à chaque ouverture, au-dessus de tout le haut de l’accueil, fermé par la croix jusqu’à la suivante (#635)', async () => {
  let p;
  for (const [width, height] of [[390, 844], [320, 568], [568, 320], [1280, 800]]) {
    p = await page({ width, height, isMobile: width < 900, hasTouch: width < 900 }); await open(p, { me: 'paul', db: { crew: CREW } });
    ok(await vis(p, '#instBan'), width + '×' + height + ' : pas de bandeau');
    /* ni la marque, ni « Urgences », ni le compte à rebours, ni le bouton principal ne sont couverts */
    const sous = await p.evaluate(() => { const a = document.getElementById('instBan').getBoundingClientRect();
      return ['#marque', '#urgTop', '#splash .sptop > span:last-child', '#goB'].filter(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.left < a.right - 1 && r.right > a.left + 1 && r.top < a.bottom - 1 && r.bottom > a.top + 1; }); });
    ok(!sous.length, width + '×' + height + ' : couvert ' + sous.join(', '));
    if (width > height && height <= 500) ok(await p.evaluate(() => { const u = document.getElementById('urgTop'); u.style.width = '136px'; const a = document.getElementById('instBan').getBoundingClientRect(), r = u.getBoundingClientRect(); u.style.width = ''; return r.left >= a.right; }), width + '×' + height + ' : « Urgences » plus large couvert');
    ok(await p.$eval('#ibX', b => { const r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; }), width + '×' + height + ' : croix pas touchable');
    await shot(p, 'E635-' + width + 'x' + height);
  }
  p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  await p.click('#ibGo'); await sleep(400); ok(await cls(p, '#instM', 'on'), '« Installer » n’ouvre pas l’aide');
  await p.$eval('#instD [data-a="instOk"]', e => e.click()); await sleep(200);
  ok(await vis(p, '#instBan'), 'le bandeau part sans la croix');
  await p.click('#ibX'); ok(!(await vis(p, '#instBan')), 'la croix ne ferme pas');
  ok(await vis(p, '#instB'), 'le bouton de l’accueil a disparu avec le bandeau');
  await enter(p); await p.$eval('[data-home]', e => e.click()); await sleep(600);
  ok(!(await vis(p, '#instBan')), 'revenu dès le retour à l’accueil');
  await p.reload({ waitUntil: 'load' }); await sleep(2000); ok(await vis(p, '#instBan'), 'pas revenu à l’ouverture suivante');
  /* installation faite depuis le navigateur : il s’en va */
  await p.evaluate(() => dispatchEvent(new Event('appinstalled'))); ok(!(await vis(p, '#instBan')), 'reste après installation');
  /* appli ouverte depuis son icône */
  const q = await page(); await q.evaluateOnNewDocument(() => { const f = window.matchMedia; window.matchMedia = m => /standalone/.test(m) ? { matches: true, addEventListener() {}, addListener() {} } : f.call(window, m); });
  await open(q, { me: 'paul', db: { crew: CREW } }); ok(!(await vis(q, '#instBan')), 'bandeau dans l’appli installée'); await q.ctx.close();
  /* recette couchée : l'étiquette « RECETTE » reste au-dessus ; « Urgences » ne descend pas sur « Mes voyages » ni sous une fenêtre */
  const r = await page(); await open(r, { me: 'paul', db: { crew: CREW } });
  const urg = () => r.$eval('#urgTop', e => e.getBoundingClientRect().top);
  ok(await urg() > 60, '« Urgences » pas descendu sur l’accueil');
  await r.$eval('#goPlus', e => e.click()); await sleep(400); ok(await urg() < 30, '« Urgences » descendu sous « Mon profil »');
  await r.$eval('#plusX', e => e.click()); await sleep(300);
  await r.evaluate(() => { const v = document.createElement('aside'); v.className = 'panel on'; v.id = 'essaiP'; document.body.appendChild(v); }); ok(await urg() < 30, '« Urgences » descendu sur un panneau');
  await r.evaluate(() => { document.getElementById('essaiP').remove(); document.documentElement.classList.add('isRec'); });
  await r.setViewport({ width: 640, height: 360, isMobile: true, hasTouch: true }); await sleep(600);
  ok(await r.$eval('#instBan', e => e.getBoundingClientRect().top >= 20), 'recette couchée : bandeau sous l’étiquette'); await r.ctx.close();
  return p;
});
T('E44', 'Accueil 360 × 640 avec une annonce non lue : « Urgences » visible sans défiler', async () => {
  const db = { news: { n1: { t: 'Pensez à prendre l’assurance annulation avant le 15 mars et à m’envoyer vos pièces d’identité, merci à tous.', at: Date.now() } } };
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { db });
  ok(await has(p, '.newsb'), 'annonce absente');
  const b = await p.$eval('#urgTop', e => e.getBoundingClientRect().bottom);
  ok(b <= 640, '« Urgences » sous l\'écran : ' + Math.round(b)); await shot(p, 'E44');
  return p;
});
T('I11', 'Météo sans réseau : message en français, sans message technique', async () => {
  const p = await page(); await open(p, {});
  await p.evaluate(() => { const f = window.fetch; window.fetch = (u, o) => /open-meteo/.test(String(u)) ? Promise.reject(new TypeError('Failed to fetch')) : f(u, o); });
  await enter(p); await p.$eval('#goInfo', e => e.click()); await sleep(600); await p.$eval('#itabs [data-ig="abord"]', e => e.click()); await p.$eval('#itabs [data-t="meteo"]', e => e.click()); await sleep(1500);
  const t = await txt(p, '#meteoP'); ok(/Il faut du réseau/.test(t) && !/Failed to fetch/.test(t), 'message : ' + t.slice(0, 200));
  p.errs = p.errs.filter(e => !/meteo/i.test(e));
  return p;
});
T('E45', 'Carnet : publier garde la correction que le téléphone du skipper n\'a pas encore reçue', async () => {
  const db = { crew: CREW, carnetp: { p1: { day: 'lun', text: 'Ancien', img: '', by: 'paul', at: 2 } } };
  const p = await page(); await open(p, { sk: true, me: 'fran', db }); await carnet(p);
  /* la correction arrive dans la base sans prévenir cet écran */
  await p.evaluate(() => { const k = 'ion27db:demo', x = JSON.parse(localStorage.getItem(k)); x.carnetp.p1.text = 'Corrigé'; localStorage.setItem(k, JSON.stringify(x)); });
  await p.$eval('#cnB [data-cn="pub"]', e => e.click()); await sleep(600);
  const d = await DB(p); ok(d.carnet.p1.text === 'Corrigé' && !d.carnetp.p1, 'correction perdue : ' + JSON.stringify(d.carnet));
  /* sans réseau : on le dit, rien n'est publié */
  await open(p, { sk: true, me: 'fran', db }); await carnet(p); await p.setOfflineMode(true);
  await p.$eval('#cnB [data-cn="pub"]', e => e.click()); await sleep(400);
  ok(/Il faut du réseau/.test(await txt(p, '#toast')), 'pas de message : ' + await txt(p, '#toast'));
  ok(!(await DB(p)).carnet, 'publié hors ligne'); await p.setOfflineMode(false);
  return p;
});
T('E46', 'Carnet : une correction écrite hors ligne est rendue si la proposition a été publiée entre-temps', async () => {
  const db = { crew: CREW, carnetp: { p1: { day: 'lun', text: 'Ancien', img: '', by: 'paul', at: 2 } } };
  const p = await page(); await open(p, { me: 'paul', db }); await carnet(p);
  await p.setOfflineMode(true);
  await p.$eval('#cnB [data-cn="edit"]', e => e.click()); await sleep(300);
  await p.$eval('#cnB textarea[name="text"]', e => { e.value = ''; }); await p.type('#cnB textarea[name="text"]', 'Ma correction');
  await p.$eval('#cnB form[data-f="carnet"] .acts .btn', e => e.click()); await sleep(200);
  /* comme hors ligne : la base a publié l'ancienne version, ma correction n'y est pas */
  await p.evaluate(() => { const k = 'ion27db:demo'; localStorage.setItem(k, JSON.stringify({ crew: JSON.parse(localStorage.getItem(k)).crew, carnet: { p1: { day: 'lun', text: 'Ancien', img: '', by: 'paul', at: 2 } } })); });
  await p.setOfflineMode(false); await p.reload({ waitUntil: 'load' }); await sleep(3500); await carnet(p);
  ok((await p.$eval('#cnB textarea[name="text"]', e => e.value).catch(() => '')) === 'Ma correction', 'texte perdu');
  await shot(p, 'E38');
  /* fermée avant le renvoi : le texte revient encore ; envoyé, il ne revient plus */
  await p.reload({ waitUntil: 'load' }); await sleep(3500); await carnet(p);
  ok((await p.$eval('#cnB textarea[name="text"]', e => e.value).catch(() => '')) === 'Ma correction', 'texte perdu après rechargement');
  await p.$eval('#cnB form[data-f="carnet"] .acts .btn', e => e.click()); await sleep(500);
  ok(!(await p.evaluate(() => localStorage.getItem('ion27:cnp:demo'))), 'journal non vidé après l\'envoi');
  return p;
});
T('E3150', 'Carnet : à un geste en toute saison, plusieurs photos, brouillon gardé après rechargement, « à envoyer » hors ligne (#315)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=prep' });
  const DBL = () => p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')));
  await rub(p, 'abord'); await sleep(600); await p.click('#rubB [data-page="carnet"]'); await sleep(700);
  ok(await cls(p, '#infoP', 'on') && /Notre semaine/.test(await txt(p, '#cnB h2')), 'le bouton n\'ouvre pas le carnet');
  await p.$eval('#cnB [data-cn="write"]', e => e.click()); await sleep(300);
  /* hors croisière, le jour est à choisir */
  ok((await p.$eval('#cnB select[name="day"]', e => e.value)) === '', 'un jour choisi d\'office hors croisière');
  const jpg = fs.readdirSync('photos').filter(f => /\.jpe?g$/.test(f)).slice(0, 3).map(f => 'photos/' + f);
  /* pendant la préparation, le champ disparaît : un second choix ferait perdre le premier. La préparation
     est trop brève pour la surprendre : on note chaque dessin du carnet. */
  await p.evaluate(() => { window.vus = []; new MutationObserver(() => { if (document.querySelector('#cnB .phwait')) window.vus.push(!!document.querySelector('#cnB input[name="file"]')); }).observe(document.querySelector('#cnB'), { childList: true, subtree: true }); });
  await (await p.$('#cnB input[name="file"]')).uploadFile(...jpg);
await p.waitForFunction(() => document.querySelectorAll('#cnB .cnimgs img').length === 3, { timeout: 20000 });
  ok(await p.evaluate(() => window.vus.length && !window.vus.includes(true)), 'second choix possible pendant la préparation');
  await p.type('#cnB textarea[name="text"]', 'Trois photos'); await p.select('#cnB form[data-f="carnet"] select', 'dim'); await sleep(900);
  /* Android ferme l'appli : tout revient */
  await p.reload({ waitUntil: 'load' }); await sleep(3500); await carnet(p);
  ok(await p.$$eval('#cnB .cnimgs img', l => l.length) === 3 && await p.$eval('#cnB textarea[name="text"]', e => e.value) === 'Trois photos' && await p.$eval('#cnB select[name="day"]', e => e.value) === 'dim', 'brouillon perdu');
  await p.$eval('#cnB [data-cn="rmimg"]', e => e.click()); await sleep(300);
  ok(await p.$$eval('#cnB .cnimgs img', l => l.length) === 2, 'photo non retirée'); await shot(p, 'E3150-ajout'); await noOverflow(p, 'Ajout au carnet');
  await p.setOfflineMode(true);
  await p.$eval('#cnB form[data-f="carnet"] .acts .btn', e => { e.click(); e.click(); }); await sleep(600);
  const v = Object.values((await DBL()).carnetp);
  ok(v.length === 2 && v.filter(x => x.text === 'Trois photos').length === 1 && v.every(x => x.day === 'dim' && x.img && x.by === 'paul'), 'envoi : ' + v.length);
  ok(await p.$$eval('#cnB .cnatt', l => l.length) === 2, '« à envoyer » absent');
  await p.setOfflineMode(false); await sleep(600);
  ok(!(await has(p, '#cnB .cnatt')), '« à envoyer » resté après le réseau');
  await p.reload({ waitUntil: 'load' }); await sleep(3500); await carnet(p);
  ok(!(await has(p, '#cnB form[data-f="carnet"]')), 'brouillon envoyé qui revient');
  p.errs = p.errs.filter(e => !/Failed to load|net::|fetch/i.test(e));
  return p;
});
T('E3151', 'Carnet : une proposition à l\'identifiant réservé ou déjà au carnet n\'écrase rien ; visiteur sans bouton (#315)', async () => {
  const x = { day: 'dim', text: 'intrus', img: '', by: 'paul', at: 2 };
  const db = { crew: CREW, carnet: { c1: { day: 'dim', text: 'Premier bain', img: '', by: 'fran', at: 1 } }, carnetp: { c1: x, 'bord-dim': x, 'pos-1': x } };
  const p = await page(); await open(p, { sk: true, me: 'fran', db }); await carnet(p);
  for (const id of ['c1', 'bord-dim', 'pos-1']) { await p.$eval('#cnB [data-cn="pub"][data-id="' + id + '"]', e => e.click()); await sleep(400); }
  const d = await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')));
  ok(Object.keys(d.carnet).join() === 'c1' && d.carnet.c1.text === 'Premier bain' && Object.keys(d.carnetp).length === 3, 'écrasé : ' + Object.keys(d.carnet));
  await open(p, { db, query: '?local', hash: 'v=abcdefghij' });
  ok(!(await has(p, '#todoH [data-todo="carnet"]')), 'bouton « Carnet » chez un visiteur');
  return p;
});
T('E3152', 'Carnet : après la croisière, la carte reste à un toucher et « retour » ramène à l\'accueil ; préparation interrompue dite (#315)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=after' });
  await enter(p); await p.click('#cnB [data-cn="carte"]'); await sleep(900);
  ok(!(await cls(p, '#infoP', 'on')) && await cls(p, '#splash', 'off'), 'la carte n\'est pas affichée');
  await retour(p); ok(!(await cls(p, '#splash', 'off')), '« retour » n\'est pas revenu à l\'accueil');
  await carnet(p); await p.$eval('#cnB [data-cn="write"]', e => e.click()); await sleep(300);
  await p.evaluate(() => new Promise((ok, ko) => { const o = indexedDB.open('ion27-brouillon', 1); o.onupgradeneeded = () => o.result.createObjectStore('b'); o.onerror = ko; o.onsuccess = () => { const t = o.result.transaction('b', 'readwrite'); t.objectStore('b').put({ day: 'dim', text: 'En route', imgs: [], reste: 2 }, 'demo'); t.oncomplete = ok; }; }));
  await p.reload({ waitUntil: 'load' }); await sleep(3500);
  ok(/2 photos n'étaient pas prêtes/.test(await txt(p, '#toast')), 'photos perdues sans le dire : ' + await txt(p, '#toast'));
  return p;
});
T('I12', 'Alphabet radio : les trois mots proposés commencent par la même lettre', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await crew(p); await ctab(p, 'jeu');
  await p.$eval('#crB [data-play="epeler"]', e => e.click()); await sleep(300);
  let n = 0;
  while (await p.$('#crB .schoix') && n < 20) {
    const l = await txt(p, '#crB .slettre'), mots = await p.$$eval('#crB .schoix', a => a.map(b => b.textContent));
    ok(mots.length === 3 && mots.every(m => m[0] === l), 'lettre ' + l + ' : ' + mots); n++;
    for (const k of await p.$$eval('#crB .schoix', a => a.map(b => b.dataset.k))) { await p.$eval('#crB .schoix[data-k="' + k + '"]', e => e.click()); await sleep(40); if ((await txt(p, '#crB .slettre')) !== l || !(await p.$('#crB .slettre'))) break; }
  }
  ok(n > 3, 'partie non jouée');
  return p;
});
T('E47', 'Quiz : podium des trois premiers, sa place pour soi seul, compteur de badges retiré', async () => {
  const crewDb = Object.fromEntries(['ana', 'bob', 'cleo', 'dan', 'eve'].map(n => [n, { name: n.toUpperCase() }])); crewDb.ana.badges = ['noeuds'];
  const [k1] = qzOf('chaine').map(q => 'chaine_' + q.id), m = k => ({ m: { [k]: 1 } });
  const quiz = { ana: m('chaine:5:0:40'), bob: m('chaine:5:1:40'), cleo: m('chaine:5:2:40'), dan: m('chaine:5:3:40'), eve: { a: { [k1]: 110, pirate: 150 }, m: { '<b>': 1 } }, parti: m('chaine:5:0:5') };
  const p = await page(); await open(p, { me: 'eve', db: { crew: crewDb, quiz } }); await jeu(p, 'classement');
  const pod = await p.$$eval('#podium li', l => l.map(e => e.textContent)); ok(pod.length === 3 && /ANA50 points⏱ 40 s/.test(pod[0]) && /CLEO/.test(pod[2]), 'podium : ' + pod);
  ok(/Ta place : 5e sur 5 joueurs, 10 points en 24 s/.test(await txt(p, '#myRank')), 'place : ' + await txt(p, '#myRank'));
  ok(!/DAN/.test(await txt(p, '#crB')) && !(await has(p, '#tally')) && !/badges? sur/.test(await txt(p, '#crB')), 'la 4e place ou le compteur se voit');
  await shot(p, 'E47'); await noOverflow(p, 'Jeu');
  /* le score d'un autre arrive : le podium suit */
  await p.evaluate(() => { const x = JSON.parse(localStorage.getItem('ion27db:demo')); x.quiz.dan.m['chaine:5:0:30'] = 1; localStorage.setItem('ion27db:demo', JSON.stringify(x)); dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })); });
  await sleep(400); ok(/DAN50 points⏱ 30 s/.test(await p.$eval('#podium li:nth-child(1)', e => e.textContent)), 'podium figé, ou le plus rapide n\'est pas devant');
  const q = await page(); await open(q, { hash: 'x=1', essai: true }); await jeu(q, 'classement'); ok(!(await has(q, '#podium')), 'podium sans voyage'); await q.ctx.close();
  return p;
});
T('E134', 'Quiz : ma place, les joueurs, le podium à portée, ce qu\'il reste à gagner, hors ligne et après le départ', async () => {
  const crewDb = Object.fromEntries(['ana', 'bob', 'cleo', 'dan', 'eve'].map(n => [n, { name: n.toUpperCase() }]));
  const m = k => ({ m: { [k]: 1 } });
  const quiz = { ana: m('chaine:5:0:40'), bob: m('chaine:5:1:40'), cleo: m('chaine:5:2:40'), dan: m('chaine:5:3:40'), eve: m('chaine:5:4:40') };
  const p = await page(); await open(p, { me: 'eve', db: { crew: crewDb, quiz } }); await jeu(p, 'classement');
  const t = await txt(p, '#myRank');
  ok(/^Ta place : 5e sur 5 joueurs, 42 points/.test(t) && /Le podium est à 4 points de toi\./.test(t) && /Il te reste [\d\s]+ points à prendre/.test(t) && !/DAN|44|dernier/i.test(t.split('Hors ligne')[0]), 'lignes : ' + t);
  ok(await p.$eval('#qzOff', e => e.hidden), 'mention hors ligne en ligne');
  await shot(p, 'E134'); await noOverflow(p, 'Jeu');
  await p.setOfflineMode(true); await sleep(200); ok(!(await p.$eval('#qzOff', e => e.hidden)) && /derniers résultats/.test(await txt(p, '#qzOff')), 'mention hors ligne absente'); await p.setOfflineMode(false);
  const q = await page(); await open(q, { me: 'eve', db: { crew: crewDb, quiz }, query: '?local&phase=trip' }); await jeu(q, 'classement');
  const f = await txt(q, '#myRank p:not(#qzOff)'); ok(f === 'Ta place finale : 5e sur 5 joueurs, 42 points en 40 s', 'après le départ : ' + f); await q.ctx.close();
  /* égalité de points sous le podium, et un message au groupe sans la 4e place */
  const tie = { ...quiz, dan: m('chaine:5:2:50'), eve: m('chaine:5:2:60') };
  const r = await page(); await open(r, { me: 'eve', db: { crew: crewDb, quiz: tie } });
  await r.evaluate(() => { window.__c = ''; Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__c = t; } }, configurable: true }); });
  await jeu(r, 'classement'); const e = await txt(r, '#myRank');
  ok(/^Ta place : 5e sur 5 joueurs, 46 points en 1 min 00/.test(e) && /il faut aller plus vite/.test(e), 'égalité : ' + e);
  await qzClick(r, '#crB [data-qshare]'); const msg = await r.evaluate(() => window.__c); ok(/CLEO, 46 points en 40 s/.test(msg) && !/DAN|EVE/.test(msg), 'message : ' + msg); await r.ctx.close();
  /* sans point : comment entrer au classement, avec ou sans réponses déjà données */
  const s = await page(); await open(s, { me: 'eve', db: { crew: crewDb } }); await jeu(s, 'classement');
  ok(/Joue une série ou une manœuvre pour entrer au classement/.test(await txt(s, '#myRank')), 'entrée : ' + await txt(s, '#myRank')); await s.ctx.close();
  const u = await page(); await open(u, { me: 'eve', db: { crew: crewDb, quiz: { eve: { a: { ['chaine_' + qzOf('chaine')[0].id]: 1 } } } } }); await jeu(u, 'classement');
  ok(/finis une série ou une manœuvre/.test(await txt(u, '#myRank')), 'sans point : ' + await txt(u, '#myRank')); await u.ctx.close();
  return p;
});
T('Q1', 'Quiz : réessayer jusqu\'à trouver, 48 avec une erreur, 50 et l\'étoile sans faute, le meilleur reste (#410)', async () => {
  const quiz = { paul: { a: Object.fromEntries(qzOf('chaine').map(q => ['chaine_' + q.id, 1])) } };
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, quiz } }); await crew(p); await ctab(p, 'jeu');
  await qzStart(p, 'chaine');
  ok(await has(p, '#qzT') && !(await has(p, '#crB .schoix span')) && !(await has(p, '#qzN')), 'choix des autres visibles avant de répondre');
  await shot(p, 'Q1-question');
  /* une donnée reçue en pleine question ne change ni la question ni l'ordre des réponses */
  const vue = await p.$$eval('#crB h3, #crB .schoix b', l => l.map(e => e.textContent).join('|'));
  await p.evaluate(() => { const x = JSON.parse(localStorage.getItem('ion27db:demo')); x.crew.zoe = { name: 'Zoé' }; localStorage.setItem('ion27db:demo', JSON.stringify(x)); dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })); });
  await sleep(300); ok(vue === await p.$$eval('#crB h3, #crB .schoix b', l => l.map(e => e.textContent).join('|')), 'question redessinée autrement');
  const q0 = await qzTape(p, 'chaine', false);
  const rate = await txt(p, '#crB');
  ok(/Raté, −2\. Essaie encore/.test(rate) && !rate.includes(q0.pourquoi) && !(await has(p, '#crB .schoix.bon')) && !(await has(p, '#crB .schoix span')) && !(await has(p, '#qzN')), 'la bonne réponse se voit après une erreur : ' + rate);
  ok((await p.$$('#crB .schoix.non:disabled')).length === 1, 'réponse ratée non grisée');
  await shot(p, 'Q1-rate'); await qzTape(p, 'chaine', true);
  ok(/Trouvé ! \+8 points/.test(await txt(p, '#crB')) && (await txt(p, '#crB')).includes(q0.pourquoi), 'points ou explication absents');
  ok((await p.$$eval('#crB .schoix span', l => l.map(e => e.textContent).sort().join())) === '0 sur 2,0 sur 2,2 sur 2', 'choix de l\'équipage');
  ok(await p.evaluate(() => document.activeElement.id) === 'qzN', 'focus perdu après la réponse');
  await p.$$eval('#crB .schoix', l => l.forEach(b => b.click())); /* on ne répond pas deux fois */
  await shot(p, 'Q1-reponse'); await qzClick(p, '#qzN');
  for (let n = 1; n < 5; n++) { await qzAnswer(p, 'chaine'); await qzClick(p, '#qzN'); }
  await sleep(620);
  let fin = await txt(p, '#qzEnd');
  ok(/Badge gagné : .+5 sur 5 · ● 1 erreur.*50 − 2 = 48 points en \d+ s\. Nouveau meilleur passage\./.test(fin) && /Rejouer pour l'étoile/.test(fin), 'résultat : ' + fin);
  let d = (await DB(p)).quiz.lea;
  ok(Object.keys(d.c).length === 5 && d.c['chaine_' + q0.id] === 1 && !d.a && /^chaine:5:1:\d+$/.test(Object.keys(d.m).join()), 'écrit : ' + JSON.stringify(d));
  ok((await DB(p)).crew.lea.badges.join() === 'chaine', 'badge non écrit');
  /* Paul a joué sans marquer : on n'est pas la première personne à jouer (#285) */
  ok(/^Seul au classement : 48 points/.test(await txt(p, '#myRank')), 'place : ' + await txt(p, '#myRank'));
  await shot(p, 'Q1-fin');
  /* sans faute : 50 et l'étoile */
  fin = await qzPlay(p, 'chaine'); ok(/★ Sans faute !.*50 points/.test(fin) && await has(p, '#qzEnd .bwin.net') && await has(p, '#crB .sbdg.net[data-rub="chaine"]'), 'sans faute : ' + fin);
  await shot(p, 'Q1-etoile'); await noOverflow(p, 'Sans faute');
  /* moins bien ensuite : points, étoile et badge restent */
  fin = await qzPlay(p, 'chaine', 3); ok(/44 points.*Ton meilleur reste 50 points/.test(fin) && /Ton badge reste gagné|Badge déjà gagné/.test(fin), 'moins bien : ' + fin);
  d = (await DB(p)).quiz.lea; ok(Object.keys(d.m).length === 2 && Object.keys(d.c).length === 5, 'un moins bon passage a été écrit : ' + JSON.stringify(d.m));
  ok(/50 points/.test(await txt(p, '#myRank')) && /sans faute/.test(await txt(p, '#crB .sbdg[data-rub="chaine"] i')), 'le meilleur a disparu');
  await qzClick(p, '#crB [data-rub="chaine"]'); ok(/Ton meilleur : 50 points en \d+ s · ★ sans faute/.test(await txt(p, '#qzBest')), 'page de la série : ' + await txt(p, '#qzBest'));
  return p;
});
T('Q2', 'Quiz : une série quittée n\'écrit aucun passage, deux mauvaises réponses ne donnent pas le badge, erreurs visibles dans la liste', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW } }); await crew(p); await ctab(p, 'jeu');
  await qzStart(p, 'orin'); await qzTape(p, 'orin', false); await sleep(1100);
  ok(/⏱ [1-9]\d* s/.test(await txt(p, '#qzT')), 'le chrono ne compte pas : ' + await txt(p, '#qzT'));
  await qzClick(p, '#crB [data-quit]'); ok(!(await DB(p)).quiz.lea.m, 'série quittée comptée');
  /* les deux mauvaises réponses d'une même question comptent toutes les deux */
  await qzStart(p, 'orin');
  const t = await txt(p, '#crB h3'), q = qzOf('orin').find(x => x.q === t), l = await p.$$eval('#crB .schoix b', a => a.map(b => b.textContent));
  await sleep(620); for (const r of [q.faux1, q.faux2, q.faux1, q.bon]) await qzClick(p, '#crB .schoix[data-k="' + l.indexOf(r) + '"]');
  ok(/\+6 points/.test(await txt(p, '#crB')), 'points : ' + await txt(p, '#crB')); await qzClick(p, '#qzN');
  for (let n = 1; n < 5; n++) { await qzAnswer(p, 'orin'); await qzClick(p, '#qzN'); }
  await sleep(620);
  const fin = await txt(p, '#qzEnd'); ok(/2 erreurs.*46 points/.test(fin) && /Une mauvaise réponse au plus pour le badge/.test(fin), 'résultat : ' + fin);
  ok(!(await DB(p)).crew.lea.badges, 'badge donné avec deux erreurs');
  await qzClick(p, '#crB .qfam:not([open]) summary').catch(() => {});
  ok(/à gagner●● 2 erreurs/.test(await txt(p, '#crB .sbdg[data-rub="orin"] i')), 'liste : ' + await txt(p, '#crB .sbdg[data-rub="orin"] i'));
  await shot(p, 'Q2-liste'); await noOverflow(p, 'Jeu');
  return p;
});
T('Q3', 'Quiz : après le départ on joue encore, le classement ne bouge plus', async () => {
  const quiz = { paul: { a: { ['chaine_' + qzOf('chaine')[0].id]: 130 } } };
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, quiz }, query: '?local&phase=trip' }); await jeu(p, 'classement');
  ok(/Classement final/.test(await txt(p, '#qzWhen')) && /Paul/.test(await txt(p, '#podium')), 'classement final'); await jeu(p);
  const fin = await qzPlay(p, 'poser'); ok(/Badge (déjà )?gagné/.test(fin) && /Hors classement/.test(fin), 'série : ' + fin);
  const db = await DB(p); ok(!db.quiz.lea.c && /:h$/.test(Object.keys(db.quiz.lea.m).join()) && db.crew.lea.badges.join() === 'poser', 'points après le départ, ou badge perdu : ' + JSON.stringify(db.quiz.lea));
  ok(/sans faute/.test(await txt(p, '#crB .sbdg[data-rub="poser"] i')), 'étoile absente'); await jeu(p, 'classement'); ok(!/Léa/.test(await txt(p, '#podium')), 'podium bougé');
  return p;
});
T('Q4', 'Quiz : jouable hors ligne, et sans voyage (sans points ni place)', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW }, wait: 4000 }); await p.reload({ waitUntil: 'load' }); await sleep(2500);
  await p.setOfflineMode(true); await p.reload({ waitUntil: 'load' }).catch(() => {}); await sleep(1500);
  await crew(p); await ctab(p, 'jeu'); ok(/Badge (déjà )?gagné/.test(await qzPlay(p, 'relever')), 'série non jouable hors ligne');
  const d = (await DB(p)).quiz.lea; ok(Object.keys(d.c).length === 5 && Object.keys(d.m).length === 1, 'résultat perdu hors ligne'); await p.setOfflineMode(false);
  p.errs = p.errs.filter(e => !/Failed to load|net::|fetch/i.test(e));
  const q = await page(); await open(q, { hash: 'x=1', essai: true }); await crew(q); await ctab(q, 'jeu');
  const fin = await qzPlay(q, 'chaine'); ok(/Badge (déjà )?gagné/.test(fin) && /n'est pas gardé/.test(fin), 'fin sans voyage : ' + fin); ok(!q.errs.length, q.errs.join(' | ')); await q.ctx.close();
  return p;
});
T('Q5', 'Quiz : questions maudites dès trois joueurs, podium envoyé au groupe, fiche « relever l\'ancre »', async () => {
  const k = qzOf('orin').map(q => 'orin_' + q.id), quiz = { fran: { a: { [k[0]]: 1, [k[1]]: 120 } }, paul: { c: { [k[0]]: 2, [k[2]]: 1 } }, lea: { a: { [k[0]]: 140, [k[1]]: 130 } } };
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, quiz } });
  await p.evaluate(() => { window.__c = ''; Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__c = t; } }, configurable: true }); });
  await jeu(p, 'classement'); const avant = JSON.stringify((await DB(p)).quiz);
  await qzClick(p, '#crB [data-qshare]'); const m = await p.evaluate(() => window.__c); ok(/1\. Léa, 20 points en 18 s/.test(m) && !/#k=/.test(m), 'message : ' + m);
  await jeu(p); await qzClick(p, '#crB [data-play="maudites"]'); ok(/1 sur 1/.test(await txt(p, '#crB .hint2')) && await txt(p, '#crB h3') === qzOf('orin')[0].q, 'mauvaise question maudite');
  await qzAnswer(p, 'orin', false); await qzClick(p, '#qzN');
  await sleep(620);
  const db = await DB(p); ok(JSON.stringify(db.quiz) === avant && !db.crew.lea.badges, 'les questions maudites ont écrit quelque chose');
  await qzClick(p, '#crB [data-rub="relever"]'); ok((await p.$$('#crB details.sfic ol li')).length === 6, 'fiche en six étapes');
  return p;
});
T('Q6', 'Quiz : prénom et réponses reçues exigés avant de jouer pour les points, double appui sans effet', async () => {
  const p = await page(); await open(p, { db: { crew: CREW } }); if (await has(p, '#whoX')) await ferme(p);
  await crew(p); await sleep(500); await ferme(p).catch(() => {}); await ctab(p, 'jeu');
  await qzStart(p, 'chaine'); ok(await cls(p, '#whoM', 'on') && !(await has(p, '#crB .schoix')), 'les réponses se voient sans prénom');
  await quiEs(p, 'Léa'); ok(await has(p, '#qzT'), 'la série ne démarre pas après le prénom');
  await p.$eval('#crB .schoix', e => e.click()); await sleep(100); ok(!(await has(p, '#qzN')) && !(await has(p, '#crB .schoix.non')), 'double appui sur « Jouer » pris pour une réponse');
  for (let n = 0; n < 5; n++) { await qzAnswer(p, 'chaine'); await qzClick(p, '#qzN'); }
  await p.$eval('#crB [data-rub="chaine"]', e => e.click()); await sleep(100); ok(await has(p, '#qzEnd'), 'double appui sur « Voir le résultat » : résultat caché');
  /* dossier « quiz » jamais reçu du serveur : une liste vide de la copie locale ne suffit pas */
  const q = await page(); await open(q, { me: 'lea', db: { crew: CREW } });
  await q.evaluate(() => { localStorage.removeItem('ion27:got:quiz:demo'); localStorage.setItem('ion27:cache', '1'); });
  await q.reload({ waitUntil: 'load' }); await sleep(1500); await crew(q); await ctab(q, 'jeu'); await qzStart(q, 'chaine');
  ok(!(await has(q, '#crB .schoix')) && /réseau/.test(await txt(q, '#toast')), 'premier essai possible sans connaître les réponses déjà données');
  await q.evaluate(() => localStorage.setItem('ion27:got:quiz:demo', '1')); await q.reload({ waitUntil: 'load' }); await sleep(1500); await crew(q); await ctab(q, 'jeu'); await qzStart(q, 'chaine');
  ok(await has(q, '#qzT'), 'hors ligne après une première réception : jouable'); await q.ctx.close();
  return p;
});
T('Q7', 'Quiz : départ pendant une série, écriture refusée, changement de prénom, fiche sans prénom', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: { ...CREW, vide: { sk: true } }, quiz: { vide: { a: { ['chaine_' + qzOf('chaine')[0].id]: 150 } } } } }); await jeu(p, 'classement');
  ok(/podium est vide/.test(await txt(p, '#podium')), 'fiche sans prénom au podium'); await jeu(p);
  /* refus de la base : dit à la fin, rien d'écrit */
  await qzStart(p, 'orin'); await p.evaluate(() => localStorage.setItem('ion27:deny', '1')); await qzPlayFin(p, 'orin'); await sleep(400);
  ok(/pas été enregistré/.test(await txt(p, '#qzEnd')), 'passage annoncé malgré le refus : ' + await txt(p, '#qzEnd')); await p.evaluate(() => localStorage.removeItem('ion27:deny'));
  /* la même partie ne continue pas sous un autre prénom */
  await qzStart(p, 'annexe'); await ctab(p, 'crew'); await p.$eval('#crB [data-a="who"]', e => e.click()); await sleep(200);
  await quiEs(p, 'Paul'); await ctab(p, 'jeu'); ok(!(await has(p, '#crB .schoix')), 'partie poursuivie par un autre');
  /* série ouverte avant le départ, finie après : hors classement */
  await qzStart(p, 'poser'); ok(await has(p, '#qzT'), 'chrono absent');
  await p.evaluate(() => { const n = Date.now; Date.now = () => n() + 400 * 864e5; }); await qzPlayFin(p, 'poser');
  const d = (await DB(p)).quiz.paul; ok(d && /:h$/.test(Object.keys(d.m).join()) && !d.c, 'passage classé après le départ : ' + JSON.stringify(d));
  return p;
});
T('Q8', 'Quiz : séries rangées par familles repliées, nombre à jouer juste, choix gardé quand une donnée arrive', async () => {
  const quiz = { lea: { a: Object.fromEntries(['chaine', 'poser', 'relever', 'orin'].flatMap(s => qzOf(s).map(q => [s + '_' + q.id, 120]))) } };
  const cr = JSON.parse(JSON.stringify(CREW)); cr.lea.badges = ['chaine', 'vocab'];
  const p = await page(); await open(p, { me: 'lea', db: { crew: cr, quiz } }); await jeu(p, 'classement');
  const place = await txt(p, '#myRank'); await jeu(p);
  /* résultats d'avant la 2.27 : 10 par bonne réponse, séries parfaites étoilées, rien à rejouer */
  ok(/Premier à jouer : 200 points/.test(place) && (await p.$$('#crB .sgame.ok')).length === 2 && (await p.$$('#crB .sbdg.net')).length === 4, 'points ou badges d\'avant changés : ' + place);
  const fam = () => p.$$eval('#crB .qfam', l => l.map(d => (d.open ? '+' : '-') + d.querySelector('summary i').textContent).join('|'));
  ok(await fam() === '+2 sur 6 à jouer|-5 sur 5 à jouer|-2 sur 2 à jouer|-6 sur 6 à jouer|-2 sur 2 à jouer', 'familles : ' + await fam());
  await shot(p, 'Q8'); await noOverflow(p, 'Jeu');
  /* au centre avant de toucher : sans les onglets la page est plus haute, et la barre du bas couvre son bord */
  for (const f of ['f-mouillage', 'f-eau']) { const h = await p.$('#crB [data-fam="' + f + '"] summary'); await h.evaluate(e => e.scrollIntoView({ block: 'center' })); await h.click(); await sleep(150); }
  await p.evaluate(() => { const x = JSON.parse(localStorage.getItem('ion27db:demo')); x.crew.zoe = { name: 'Zoé' }; localStorage.setItem('ion27db:demo', JSON.stringify(x)); dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })); });
  await sleep(400); ok(/^-2 .*\|-5 .*\|\+2 .*\|-6 /.test(await fam()), 'familles rouvertes ou refermées toutes seules : ' + await fam());
  await p.click('#crB [data-rub="annexe"]'); await sleep(200); ok(/annexe/i.test(await txt(p, '#crB h3')), 'série non ouverte');
  await qzClick(p, '#crB [data-rub=""]'); ok(/\|\+2 /.test(await fam()), 'famille refermée au retour');
  /* un autre prénom, qui n'a rien joué : la liste s'ouvre pour lui */
  await ctab(p, 'crew'); await p.$eval('#crB [data-a="who"]', e => e.click()); await sleep(200);
  await quiEs(p, 'Paul'); await ctab(p, 'jeu');
  ok(/^\+6 sur 6/.test(await fam()), 'familles de la personne précédente : ' + await fam());
  return p;
});
T('Q9', 'Quiz : « Série suivante » mène à la prochaine série à jouer, et disparaît quand tout est joué', async () => {
  const a = Object.fromEntries(QUIZ.flatMap(s => s.quiz.map(q => [s.id + '_' + q.id, 120]))); for (const s of ['quai', 'souffle']) for (const q of qzOf(s)) delete a[s + '_' + q.id];
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, quiz: { lea: { a } } } }); await crew(p); await ctab(p, 'jeu');
  /* le voisin de liste (voiles) est déjà joué : il est sauté */
  ok(/Série suivante : D'où ça souffle/.test(await qzPlay(p, 'quai')), 'suivante : ' + await txt(p, '#qzEnd')); await shot(p, 'Q9'); await noOverflow(p, 'Résultat');
  await p.click('#qzEnd [data-rub]'); await sleep(200); ok(/souffle/.test(await txt(p, '#crB h3')) && await has(p, '#crB [data-play="souffle"]'), 'mauvaise série ouverte');
  ok(/^quai:\d+:0:\d+$/.test(Object.keys((await DB(p)).quiz.lea.m).join()), 'passage d\'une nouvelle série');
  await qzClick(p, '#crB [data-rub=""]');
  ok(!/Série suivante/.test(await qzPlay(p, 'souffle')) && (await p.$$eval('#crB .qfam i', l => l.filter(i => /tout joué/.test(i.textContent)).length)) === 4, 'il reste une série à jouer');
  return p;
});
T('E48', 'Rejoindre : une clé à tiret (voyage d\'essai) n\'est pas coupée', async () => {
  const p = await page(); await open(p, { hash: 'x=1', essai: true, k: 'none' }); await crew(p);
  await p.type('#joinF input', 'Viens : https://exemple/recette/#k=essai-abc234'); await p.$eval('#joinF button', e => e.click()); await sleep(1500);
  ok((await p.evaluate(() => localStorage.getItem('ion27:k'))) === 'essai-abc234', 'clé : ' + await p.evaluate(() => localStorage.getItem('ion27:k')));
  return p;
});
T('E507', 'Un souci emporte le journal des 10 minutes : montré avant, sans texte tapé ; pas avec une idée', async () => {
  const p = await page(); await open(p, { sk: true, me: 'paul', db: { crew: { paul: { name: 'Paul' } } } });
  await crew(p); await ctab(p, 'crew'); await p.evaluate(() => { console.warn('saisie secrete Paul'); console.warn(new TypeError('plage secrete de Paul')); console.warn({ name: 'Paul' }); });
  await p.$eval('#crB [data-ret]', e => e.click()); await sleep(300);
  const vu = await p.$eval('#retJ pre', e => e.textContent);
  ok(await p.$eval('#retJ', e => !e.hidden && !e.open) && /ouvre équipage/.test(vu) && /touche button/.test(vu) && /avertissement TypeError/.test(vu), 'aperçu : ' + vu);
  ok(!/secrete|Paul|codeskipper|#k=/.test(vu), 'contenu dans le journal joint : ' + vu);
  await p.type('#retF textarea', 'La carte reste vide'); await p.$eval('#retF .btn:not(.s)', e => e.click()); await sleep(400);
  await p.$eval('#crB [data-ret]', e => e.click()); await sleep(300);
  await p.$eval('#retF input[value="idee"]', e => e.click()); await sleep(100);
  ok(await p.$eval('#retJ', e => e.hidden), 'journal proposé avec une idée');
  await p.type('#retF textarea', 'Il manque le tirant d eau'); await p.$eval('#retF .btn:not(.s)', e => e.click()); await sleep(400);
  const r = await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('ion27db:demo')).retours || {}));
  const s = r.find(x => x.kind === 'souci'), i = r.find(x => x.kind === 'idee');
  ok(s && s.log === vu && i && !('log' in i), 'envoyé : ' + JSON.stringify(r));
  /* l'erreur automatique l'emporte ; un message gardé (refusé) repart avec son journal d'origine */
  await p.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { message: 'boum', error: new Error('boum') })));
  await p.evaluate(() => localStorage.setItem('ion27:deny', '1'));
  await p.$eval('#crB [data-ret]', e => e.click()); await sleep(300);
  await p.type('#retF textarea', 'Refusé une fois'); const avant = await p.$eval('#retJ pre', e => e.textContent);
  await p.$eval('#retF .btn:not(.s)', e => e.click()); await sleep(500);
  await p.evaluate(() => { localStorage.removeItem('ion27:deny'); console.warn('publier'); });
  await p.$eval('#crB [data-ret]', e => e.click()); await sleep(300);
  ok(await p.$eval('#retJ pre', e => e.textContent) === avant, 'le message gardé a changé de journal');
  await p.$eval('#retF .btn:not(.s)', e => e.click()); await sleep(400);
  const r2 = await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('ion27db:demo')).retours));
  ok(r2.find(x => x.kind === 'erreur').log.includes('erreur JS Error'), 'erreur sans journal');
  ok(r2.find(x => x.t === 'Refusé une fois').log === avant, 'journal d\'origine perdu');
  return p;
});
T('R4', 'Recette : un voyage d\'essai non déclaré dit pourquoi rien ne s\'enregistre', async () => {
  const p = await page(); await p.evaluateOnNewDocument(() => { window.RECETTE = true; });
  await open(p, { hash: 'k=essai-test', k: 'essai-test', wait: 3000, essai: true });
  await p.evaluate(() => localStorage.setItem('ion27:deny', '1'));
  /* la demande de prénom de la première ouverture est déjà à l'écran : on y répond */
  ok(await cls(p, '#whoM', 'on'), 'pas de demande de prénom');
  await passe(p); await p.type('#whoF input', 'Paul'); await p.$eval('#whoF button', e => e.click()); await sleep(700);
  ok(/pas déclaré/.test(await txt(p, '#toast')), 'message : ' + await txt(p, '#toast'));
  await crew(p); await ctab(p, 'crew'); const g = await p.$('#crB [data-a="skGoogle"]'); if (g) { await g.evaluate(e => e.click()); await sleep(1200); }
  ok(!/pas le skipper/.test(await txt(p, '#toast')) && /pas déclaré/.test(await txt(p, '#crB')), 'message après Google : ' + await txt(p, '#toast'));
  return p;
});

T('E60', 'Remarque sur l\'appli : le message et l\'erreur partent sans clé ; absent pour le visiteur', async () => {
  const p = await page(); await open(p, { sk: true, me: 'paul', db: { crew: { paul: { name: 'Paul' } } } });
  ok(await vis(p, '#duoH .rem'), 'bouton absent de l\'accueil');
  await p.click('#duoH .rem'); await sleep(300);
  await p.type('#retF textarea', 'La carte reste vide, clé codeskipper123 #k=demo'); await p.$eval('#retF .btn:not(.s)', e => e.click()); await sleep(400);
  ok(!(await cls(p, '#retM', 'on')), 'la fenêtre reste ouverte');
  await p.evaluate(() => { for (let i = 0; i < 3; i++) window.dispatchEvent(new ErrorEvent('error', { message: 'boum ' + i, error: new Error('boum ' + i) })); });
  await sleep(300);
  const r = await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('ion27db:demo')).retours || {}));
  ok(r.length === 2, 'retours : ' + r.length);
  const s = r.find(x => x.kind === 'souci'), e = r.find(x => x.kind === 'erreur');
  ok(s && s.by === 'paul' && s.page === 'accueil' && !s.t.includes('k=demo') && !s.t.includes('codeskipper123'), 'souci : ' + JSON.stringify(s));
  ok(e && /boum/.test(e.t), 'erreur : ' + JSON.stringify(e));
  /* un autre onglet a atteint les 5 du jour : plus rien ne part d'ici */
  await p.evaluate(() => { localStorage.setItem('ion27:err', JSON.stringify({ j: new Date().toISOString().slice(0, 10), s: ['a', 'b', 'c', 'd', 'e'] })); window.dispatchEvent(new ErrorEvent('error', { message: 'boum autre', error: new Error('boum autre') })); });
  await sleep(300);
  ok((await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('ion27db:demo')).retours).length)) === 2, 'plafond ignoré entre deux onglets');
  p.errs = p.errs.filter(x => !/boum/.test(x));
  const v = await page(); await open(v, { hash: 'v=abc', k: 'none' });
  ok(!(await vis(v, '#duoH .rem')), 'bouton visible pour le visiteur');
  return p;
});

/* « retour » d'Android : l'historique du navigateur recule d'un cran */
const retour = async p => { await p.evaluate(() => history.back()); await sleep(700); };
T('E61', '« Retour » d\'Android ferme la fenêtre du dessus, pas l\'appli (#58)', async () => {
  /* à bord : la carte n'est pas une page, voir E94 pour avant et après (#198) */
  const p = await page(); await open(p, { sk: true, me: 'paul', db: { crew: CREW }, query: '?local&phase=trip' });
  await enter(p); await card(p);
  ok(await cls(p, '#sheet', 'on'), 'fiche pas ouverte');
  await retour(p); ok(!(await cls(p, '#sheet', 'on')), 'la fiche reste ouverte');
  /* la première page de l'appli porte { ion: 0 } depuis la 2.2.1 (elle n'avait pas d'état avant) */
  ok((await p.evaluate(() => (history.state || {}).ion)) === 0 && /index\.html/.test(p.url()), 'appli quittée');
  await p.$eval('#crewB', e => e.click()); await sleep(600);
  await retour(p); ok(!(await cls(p, '#crewP', 'on')), 'l\'espace équipage reste ouvert');
  /* fermée au ✕ : plus d'entrée en trop, le « retour » suivant quittera */
  await p.$eval('#infoB', e => e.click()); await sleep(600); await hors(p, '#inX'); await sleep(700);
  ok((await p.evaluate(() => (history.state || {}).ion)) === 0, 'entrée restée après ✕');
  return p;
});
T('E94', '« Retour » depuis la carte ramène à l\'accueil avant et après la croisière, pas à bord (#198)', async () => {
  const p = await page();
  const ion = () => p.evaluate(() => (history.state || {}).ion);
  const accueil = async () => !(await cls(p, '#splash', 'off'));
  for (const phase of ['prep', 'soon', 'after']) {
    await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=' + phase });
    await enter(p); ok(await ion() === 1, phase + ' : la page ouverte n\'a pas son entrée');
    /* après la croisière, « Revivre la croisière » ouvre le carnet (#315) */
    ok(await cls(p, '#infoP', 'on') === (phase === 'after'), phase + ' : mauvais écran ouvert');
    await retour(p); ok(await accueil(), phase + ' : « retour » n\'est pas revenu à l\'accueil');
    ok(await ion() === 0, phase + ' : entrée en trop sur l\'accueil');
  }
  /* trois allers-retours : un seul « retour » reste à faire sur l'accueil, et le jour choisi est gardé */
  await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=prep' });
  await enter(p); await p.$$eval('#dayBar button', l => l[3].click()); await sleep(500);
  const jour = await p.$$eval('#dayBar button', l => l.findIndex(b => b.classList.contains('on')));
  await retour(p);
  for (let i = 0; i < 2; i++) { await enter(p); await retour(p); }
  ok(await accueil() && await ion() === 0, 'entrées accumulées après trois allers-retours');
  await enter(p); ok(jour > 0 && await p.$$eval('#dayBar button', l => l.findIndex(b => b.classList.contains('on'))) === jour, 'jour choisi perdu');
  await retour(p);
  /* « Préparer ensemble » depuis l'accueil : un seul « retour » */
  await onglet(p, '#goCrew'); await sleep(700);
  await retour(p); ok(await accueil() && await ion() === 0, '« Préparer ensemble » demande plus d\'un « retour »');
  /* une fiche : d'abord elle, puis l'accueil */
  await enter(p); await card(p);
  await retour(p); ok(!(await cls(p, '#sheet', 'on')) && !(await accueil()), 'la fiche n\'est pas fermée seule');
  await retour(p); ok(await accueil(), 'pas revenu à l\'accueil après la fiche');
  /* par « ⌂ Accueil » : rien ne reste, le « retour » suivant quittera */
  await enter(p); await hors(p, '#homeB'); await sleep(900);
  ok(await accueil() && await ion() === 0, 'entrée restée après « Accueil »');
  /* panneau ouvert depuis l'accueil : un seul « retour » */
  await onglet(p, '#goInfo'); await sleep(700);
  await retour(p); ok(await accueil() && await ion() === 0, 'les infos demandent plus d\'un « retour »');
  /* rechargement sur la carte : l'accueil revient, sans entrée en trop */
  await enter(p); await p.reload({ waitUntil: 'load' }); await sleep(1800);
  ok(await accueil() && await ion() === 0, 'entrée restée après rechargement');
  /* à bord */
  await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=trip' });
  await enter(p); ok(await ion() === 0, 'à bord, la carte ne doit pas retenir « retour »');
  return p;
});
T('E231', '« Voir comme mes proches » : skipper seul, grisé sans réseau, aperçu sans rien garder, lien transmis ordinaire (#31)', async () => {
  const p = await page();
  const bouton = () => p.$eval('#crB [data-a2="ap"]', b => ({ t: b.textContent, off: b.disabled })).catch(() => null);
  await open(p, { me: 'paul', db: { crew: CREW } });
  await crew(p, 'crew'); ok(!(await bouton()), 'bouton montré à un équipier');
  await open(p, { sk: true, me: 'fran', db: { crew: CREW } });
  await skmenu(p); let b = await bouton(); ok(b && !b.off && /Voir comme mes proches/.test(b.t), 'bouton absent pour le skipper');
  await p.setOfflineMode(true); await sleep(400); b = await bouton(); ok(b.off && /Réseau nécessaire/.test(b.t), 'pas grisé sans réseau : ' + b.t);
  await p.setOfflineMode(false); await sleep(400); ok(!(await bouton()).off, 'pas réactivé au retour du réseau');
  /* l'aperçu : la vue visiteur, sur le téléphone du skipper */
  const aller = async hash => { await p.goto('about:blank'); await p.goto(BASE + '/index.html?local#' + hash, { waitUntil: 'load' }); await sleep(2200); };
  await aller('v=vitrine-essai&ap=1');
  ok(await vis(p, '#apB') && /Revenir/.test(await txt(p, '#apB')), 'bandeau « Aperçu · Revenir » absent');
  ok(await cls(p, 'html', 'isVis') && !(await cls(p, '#whoM', 'on')), 'pas la vue visiteur, ou prénom demandé');
  ok(await p.evaluate(() => localStorage.getItem('ion27:v') === null && !Object.keys(localStorage).some(k => k.startsWith('ion27:pub:'))), 'quelque chose gardé par l\'aperçu');
  await p.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true }); await sleep(400);
  const gene = await p.evaluate(() => { const a = document.getElementById('apB').getBoundingClientRect(); return ['goB', 'goInfo'].filter(id => { const e = document.getElementById(id); if (!e) return false; const r = e.getBoundingClientRect(); return r.height && r.bottom > a.top && r.top < a.bottom && r.right > a.left && r.left < a.right; }); });
  ok(!gene.length, 'le bandeau couvre : ' + gene.join(', ')); await shot(p, 'E231-apercu');
  await p.setViewport(MOB);
  await p.click('#apB'); await sleep(2500);
  ok(!(await cls(p, 'html', 'isVis')) && await cls(p, 'html', 'isSk') && !(await has(p, '#apB')), '« Revenir » ne ramène pas en skipper');
  ok(await p.evaluate(() => !location.hash.includes('ap=1')), 'adresse d\'aperçu restée');
  /* le même lien chez un proche, sans invitation : la vue visiteur ordinaire */
  const q = await page(); await q.goto(BASE + '/index.html?local#v=vitrine-essai&ap=1', { waitUntil: 'load' }); await sleep(2200);
  ok(await cls(q, 'html', 'isVis') && !(await has(q, '#apB')) && await q.evaluate(() => localStorage.getItem('ion27:v') === 'vitrine-essai'), 'lien d\'aperçu transmis mal traité');
  p.errs.push(...q.errs); await q.ctx.close();
  return p;
});
T('E363', 'Menu du skipper : bouton à côté du bonjour (petit et couché, annonce, long prénom), écran sans onglets, carnet à relire, Équipage allégé, rien pour les autres (#363)', async () => {
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true });
  const db = { crew: { fran: { name: 'Maximilienne-Constance B', sk: true }, paul: { name: 'Paul' } }, news: { n: { t: 'Annonce', at: Date.now() - 1000 } }, carnetp: { c1: { day: 'dim', text: 'Premier bain', by: 'paul', at: 1 } } };
  await open(p, { sk: true, me: 'fran', db });
  const place = () => p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), b = r('.skhome'), h = r('#newsS .hello'); return { dedans: b.right <= innerWidth && b.left >= 0 && b.bottom <= innerHeight, ligne: b.top < h.bottom && b.bottom > h.top, t: document.querySelector('.skhome').textContent }; });
  let x = await place(); ok(x.dedans && x.ligne && /Skipper · 1/.test(x.t), 'bouton mal placé ou compte faux : ' + JSON.stringify(x)); await shot(p, 'E363-accueil');
  await p.setViewport({ width: 740, height: 360, isMobile: true, hasTouch: true }); await sleep(400); x = await place(); ok(x.dedans && x.ligne, 'couché : ' + JSON.stringify(x));
  await p.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true }); await sleep(400);
  await p.click('.skhome'); await sleep(800);
  ok(await cls(p, '#crewP', 'on') && await p.$eval('#crT', e => e.hidden) && await txt(p, '#crB h2') === 'Skipper', 'menu pas ouvert');
  ok(await has(p, '#crB form[data-f="news"]') && await has(p, '#crB [data-a2="vis"]') && await has(p, '#crB [data-a="eqOn"]') && await has(p, '#crB [data-a="usEcran"]'), 'commande absente'); await shot(p, 'E363-menu');
  await p.$eval('#crB [data-a="usEcran"]', e => e.click()); await sleep(700); ok(await cls(p, '#usP', 'on'), '« Ce qui sert » pas ouvert');
  await p.evaluate(() => history.back()); await sleep(700); ok(!(await cls(p, '#usP', 'on')) && await txt(p, '#crB h2') === 'Skipper', '« retour » de « Ce qui sert » : pas sur le menu');
  await hors(p, '#crX'); await sleep(700); ok(!(await cls(p, '#splash', 'off')), '✕ ne ramène pas à l\'accueil');
  await onglet(p, '#goCrew'); await sleep(600); ok(await txt(p, '#crB h2') !== 'Skipper', '« Espace équipage » rouvre le menu');
  await ctab(p, 'crew'); await sleep(300);
  ok(!(await has(p, '#crB form[data-f="news"]')) && !(await has(p, '#crB [data-a2="vis"]')) && !(await has(p, '#crB [data-a="eqOn"]')) && /Annonces du skipper/.test(await txt(p, '#crB')), 'Équipage pas allégé');
  await hors(p, '#crB [data-a="skMenu"]'); await sleep(400); await hors(p, '#crB [data-ct="crew"]'); await sleep(400); ok(await txt(p, '#crB h2') === 'L\'équipage', 'pas de retour à l\'équipage');
  await hors(p, '#crB [data-a="skMenu"]'); await sleep(400); await hors(p, '#crB [data-skc]'); await sleep(800);
  ok(await cls(p, '#infoP', 'on') && /Premier bain/.test(await txt(p, '#cnB')), 'carnet à relire pas ouvert');
  await hors(p, '#inX'); await sleep(700); ok(!(await cls(p, '#splash', 'off')), 'du carnet, pas de retour à l\'accueil');
  /* menu ouvert depuis Équipage : « retour » d'Android, Échap et ✕ y reviennent ; la saisie est protégée ; hors ligne il s'ouvre */
  await open(p, { sk: true, me: 'fran', db }); await crew(p, 'bring'); await hors(p, '#crX'); await sleep(600);
  await p.click('.skhome'); await sleep(700); await hors(p, '#crX'); await sleep(600); await onglet(p, '#goCrew'); await sleep(600);
  ok(await has(p, '#crT [data-ct="bring"].on, #crT [data-cg="listes"].on'), 'rubrique d\'équipage oubliée après le menu');
  await ctab(p, 'crew'); await p.setOfflineMode(true); await hors(p, '#crB [data-a="skMenu"]'); await sleep(500); ok(await txt(p, '#crB h2') === 'Skipper', 'hors ligne : menu pas ouvert');
  await p.evaluate(() => history.back()); await sleep(700); ok(await cls(p, '#crewP', 'on') && await txt(p, '#crB h2') === 'L\'équipage', '« retour » ne revient pas à l\'équipage');
  await hors(p, '#crB [data-a="skMenu"]'); await sleep(400); await hors(p, '#crX'); await sleep(600); ok(await cls(p, '#crewP', 'on') && await txt(p, '#crB h2') === 'L\'équipage', '✕ ne revient pas à l\'équipage');
  await hors(p, '#crB [data-a="skMenu"]'); await sleep(400); await p.keyboard.press('Escape'); await sleep(600); ok(await cls(p, '#crewP', 'on') && await txt(p, '#crB h2') === 'L\'équipage', 'Échap ne revient pas à l\'équipage');
  await p.setOfflineMode(false); await hors(p, '#crB [data-a="skMenu"]'); await sleep(400); await p.click('#crB [data-skr="annonce"]'); await sleep(300); await p.type('#crB form[data-f="news"] textarea', 'à midi'); await p.click('#crX'); await sleep(300);
  p.removeAllListeners('dialog'); let demande = 0; p.on('dialog', d => { demande++; d.dismiss(); });
  await p.click('#crB [data-ct="crew"]'); await sleep(500); ok(demande === 1 && await p.$eval('#crB form[data-f="news"] textarea', e => e.value) === 'à midi', 'annonce perdue sans question');
  p.removeAllListeners('dialog'); p.on('dialog', d => d.accept());
  /* menu ouvert depuis Équipage et quitté par le carnet : « Espace équipage » rouvre L'équipage, pas une rubrique ancienne */
  await open(p, { sk: true, me: 'fran', db }); await crew(p, 'bring'); await hors(p, '#crX'); await sleep(600);
  await p.click('.skhome'); await sleep(700); await hors(p, '#crX'); await sleep(600); await onglet(p, '#goCrew'); await sleep(600); await ctab(p, 'crew'); await sleep(300);
  await hors(p, '#crB [data-a="skMenu"]'); await sleep(400); await hors(p, '#crB [data-skc]'); await sleep(800); await hors(p, '#inX'); await sleep(700);
  await onglet(p, '#goCrew'); await sleep(600); ok(await txt(p, '#crB h2') === 'L\'équipage', 'ancienne rubrique rouverte');
  /* écran à tiroir (sous le seuil du menu à gauche, #545) : toucher le fond ramène à l'accueil, pas à la carte */
  await p.setViewport({ width: 960, height: 800 }); await open(p, { sk: true, me: 'fran', db }); await crew(p, 'crew'); await hors(p, '#crB [data-a="skMenu"]'); await sleep(400);
  await p.mouse.click(8, 400); await sleep(800); ok(!(await cls(p, '#crewP', 'on')) && !(await cls(p, '#splash', 'off')), 'fond gris : pas de retour à l\'accueil');
  await p.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true });
  /* rôle retiré : après rechargement, plus de bouton */
  await p.evaluate(() => { const db = JSON.parse(localStorage.getItem('ion27db:demo')); db.meta = { owner: { uid: 'autre' } }; localStorage.setItem('ion27db:demo', JSON.stringify(db)); });
  await p.reload({ waitUntil: 'load' }); await sleep(1800); ok(!(await has(p, '.skhome')), 'rôle perdu : bouton resté');
  await open(p, { me: 'paul', db }); ok(!(await has(p, '.skhome')), 'bouton montré à un équipier');
  await crew(p, 'crew'); ok(!(await has(p, '#crB [data-a="skMenu"]')), 'menu proposé à un équipier');
  return p;
});

T('E297', 'Passer en équipier : plus de bouton skipper, vote sous son nom, rien compté, hors ligne, rechargement, retour (#297)', async () => {
  const p = await page();
  const db = { crew: CREW, polls: { v1: { q: 'Dîner de vendredi', opts: ['Port', 'À bord'], by: 'paul', at: 1 } } };
  const lu = () => p.evaluate(() => ({ d: JSON.parse(localStorage.getItem('ion27db:demo') || '{}'), sk: localStorage.getItem('ion27:sk:demo') }));
  const btn = s => p.$(s).then(Boolean);
  const clos = () => p.$$eval('#crB [data-a="close"]', l => l.length);
  await open(p, { me: 'paul', db }); await crew(p, 'crew'); ok(!(await btn('#crB [data-a="eqOn"]')), 'bouton montré à un équipier');
  await open(p, { sk: true, me: 'fran', db }); await skmenu(p); await p.click('#crB [data-skr="compte"]'); await sleep(300); ok(await btn('#crB [data-a="eqOn"]'), 'bouton absent pour le skipper');
  const avant = await lu();
  await p.click('#crB [data-a="eqOn"]'); await sleep(2500);
  ok(await vis(p, '#eqB') && !(await cls(p, 'html', 'isSk')), 'pas en mode équipier');
  await p.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true }); await sleep(400);
  const gene = await p.evaluate(() => { const a = document.getElementById('eqB').getBoundingClientRect(); return ['goB', 'goInfo', 'goCrew'].filter(id => { const e = document.getElementById(id); if (!e) return false; const r = e.getBoundingClientRect(); return r.height && r.bottom > a.top && r.top < a.bottom && r.right > a.left && r.left < a.right; }); });
  ok(!gene.length, 'le bandeau couvre : ' + gene.join(', ')); await shot(p, 'E297-accueil');
  await p.setViewport(MOB);
  ok(!(await has(p, '.skhome')), 'bouton du menu resté sur l\'accueil');
  await crew(p, 'crew'); ok(!(await p.$('#crB .skm')) && !(await btn('#crB [data-a="skGoogle"]')), 'bouton ou bloc skipper resté');
  ok(/· skipper/.test(await txt(p, '#crB')), 'équipage : ' + (await txt(p, '#crB')).slice(0, 300) + JSON.stringify((await lu()).d.crew)); await shot(p, 'E297-equipe');
  await ctab(p, 'polls'); ok(await clos() === 0, '« Clore le vote » d\'un autre montré');
  await p.click('#crB [data-a="vote"][data-id="v1"][data-i="0"]'); await sleep(500);
  let x = await lu(); ok(x.d.polls.v1.votes.fran === 0, 'vote pas sous son nom');
  ok(x.sk === avant.sk && x.sk === '1', 'rôle enregistré modifié');
  ok(!Object.keys(x.d.usage || {}).length && !Object.keys(x.d.news || {}).length, 'geste compté');
  await p.reload({ waitUntil: 'load' }); await sleep(2200); ok(await vis(p, '#eqB') && !(await cls(p, 'html', 'isSk')), 'rechargement : droits revenus');
  /* retour en skipper (le hors ligne est essayé plus bas) */
  await p.click('#eqB'); await sleep(2500);
  ok(await cls(p, 'html', 'isSk') && !(await btn('#eqB')), '« Redevenir skipper » ne rend pas les droits');
  await crew(p, 'polls'); ok(await btn('#crB [data-a="close"][data-id="v1"]') && (await lu()).d.polls.v1.votes.fran === 0, 'bouton ou vote perdu au retour');
  /* le repère d'un voyage ne vaut pas pour un autre */
  await p.evaluate(() => sessionStorage.setItem('ion27:eq', 'autre')); await p.reload({ waitUntil: 'load' }); await sleep(2200);
  ok(await cls(p, 'html', 'isSk') && !(await btn('#eqB')), 'repère d\'un autre voyage pris en compte');
  /* visiteur : ni bandeau ni mode, même avec le repère */
  await p.evaluate(() => sessionStorage.setItem('ion27:eq', 'demo')); await p.goto('about:blank'); await p.goto(BASE + '/index.html?local#v=vitrine-essai', { waitUntil: 'load' }); await sleep(2200);
  ok(!(await btn('#eqB')), 'bandeau chez un visiteur');
  /* les boutons collés en bas restent au-dessus du bandeau : carnet, petit écran et couché (le repère posé plus haut est d'abord oublié) */
  await p.goto('about:blank'); await p.goto(BASE + '/index.html?local#k=none', { waitUntil: 'load' }); await sleep(800); await p.evaluate(() => sessionStorage.clear());
  await open(p, { sk: true, me: 'fran', db }); await skmenu(p); await p.click('#crB [data-skr="compte"]'); await sleep(300); await p.click('#crB [data-a="eqOn"]'); await sleep(2500);
  const libre = sel => p.evaluate(sel => { const b = document.querySelector(sel); if (!b) return 'absent'; const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return b === e || b.contains(e) ? '' : (e && (e.closest('button') || e).id) || 'couvert'; }, sel);
  for (const [w, h] of [[360, 640], [320, 568], [667, 375]]) {
    await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true }); await p.reload({ waitUntil: 'load' }); await sleep(2200);
    await carnet(p); ok(!(await p.$('#cnB .skm')), 'bouton skipper au carnet');
    let c = await libre('#cnB .cnplus'); ok(!c, w + '×' + h + ' « Ajouter » du carnet : ' + c);
    await p.$eval('#cnB .cnplus', e => e.click()); await sleep(600);
    c = await libre('#cnB form[data-f="carnet"] .acts button'); ok(!c, w + '×' + h + ' envoi au carnet : ' + c);
  }
  await p.setViewport(MOB);
  /* hors ligne : passer en équipier et revenir, appli rechargée sans réseau */
  await p.evaluate(() => sessionStorage.clear());
  await open(p, { sk: true, me: 'fran', db }); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload({ waitUntil: 'load' }); await sleep(2000);
  await skmenu(p); await p.click('#crB [data-skr="compte"]'); await sleep(300); await p.setOfflineMode(true);
  await p.click('#crB [data-a="eqOn"]'); await sleep(3000); ok(await vis(p, '#eqB') && !(await cls(p, 'html', 'isSk')), 'hors ligne : pas passé en équipier');
  await p.click('#eqB'); await sleep(3000); ok(await cls(p, 'html', 'isSk') && !(await btn('#eqB')), 'hors ligne : pas redevenu skipper');
  await p.setOfflineMode(false); p.errs = p.errs.filter(e => !/Failed to load|net::|fetch/i.test(e));
  return p;
});
T('E358', 'Mode équipier sur petit écran : le bouton de retour ne couvre aucun bouton, à l\'accueil ni sur « Installer l\'appli » (#358)', async () => {
  const p = await page();
  await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await skmenu(p); await skPage(p, 'compte'); await p.click('#crB [data-a="eqOn"]'); await sleep(2500);
  /* les boutons encore touchables à l'endroit où le bandeau les recouvre */
  const sous = () => p.evaluate(() => { const b = document.getElementById('eqB'), a = b.getBoundingClientRect();
    return [...document.querySelectorAll('button,a[href]')].filter(x => { if (x === b) return false; const r = x.getBoundingClientRect(); const w = Math.min(r.right, a.right) - Math.max(r.left, a.left), h = Math.min(r.bottom, a.bottom) - Math.max(r.top, a.top);
      return w > 0 && h > 0 && document.elementsFromPoint(Math.max(r.left, a.left) + w / 2, Math.max(r.top, a.top) + h / 2).includes(x); }).map(x => x.id || x.textContent.trim().slice(0, 30)); });
  for (const [w, h] of [[568, 320], [320, 480], [360, 640]]) {
    await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true }); await p.reload({ waitUntil: 'load' }); await sleep(2200);
    let g = await sous(); ok(!g.length, w + '×' + h + ' accueil : ' + g.join(', ')); await shot(p, 'E358-accueil-' + w);
    /* le premier toucher peut ouvrir la demande du navigateur : le second montre l'aide */
    for (let i = 0; i < 2; i++) await p.evaluate(() => { const b = document.getElementById('goInst'); b.hidden = false; if (!document.getElementById('instM').classList.contains('on')) b.click(); });
    await sleep(400);
    await p.$eval('#instD [data-a="instOk"]', e => e.scrollIntoView({ block: 'end' })); await sleep(200);
    g = await sous(); ok(!g.length, w + '×' + h + ' installer : ' + g.join(', ')); await shot(p, 'E358-installer-' + w);
    ok(await p.evaluate(() => { const b = document.querySelector('#instD [data-a="instOk"]'), r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; }), w + '×' + h + ' « OK » pas touchable');
    await p.$eval('#instD [data-a="instOk"]', e => e.click()); await sleep(200);
    /* les autres fenêtres, qui ont leurs propres règles de hauteur : « Une remarque », « À quoi sert l'appli », « Carte détaillée » */
    for (const id of ['retM', 'whoM', 'fondM']) {
      if (id === 'retM') await p.$eval('#spRet', e => e.click());
      if (id === 'whoM') { await crew(p, 'crew'); await p.$eval('#crB [data-a="apropos"]', e => e.click()); }
      if (id === 'fondM') await p.evaluate(() => { const d = document.getElementById('fondD'); if (!d.textContent.trim()) d.innerHTML = '<h2>Carte détaillée</h2>' + '<p>Ligne de texte.</p>'.repeat(12) + '<button class="btn">Fermer</button>'; document.getElementById('fondM').classList.add('on'); });
      await sleep(600);
      const r = await p.evaluate(id => { const c = document.getElementById(id).firstElementChild.getBoundingClientRect(), a = document.getElementById('eqB').getBoundingClientRect(); return { on: document.getElementById(id).classList.contains('on'), bas: Math.round(c.bottom), haut: Math.round(a.top) }; }, id);
      ok(r.on && r.bas <= r.haut, w + '×' + h + ' fenêtre ' + id + ' : ' + JSON.stringify(r)); await shot(p, 'E358-' + id + '-' + w);
      await p.evaluate(id => document.getElementById(id).classList.remove('on'), id);
      if (id === 'whoM') { await p.reload({ waitUntil: 'load' }); await sleep(2200); }
    }
  }
  /* accueil couché avec une vraie longue annonce, pastille du bonjour comprise : « Embarquer » reste entier à l'écran */
  await p.setViewport(MOB);
  await open(p, { sk: true, me: 'fran', db: { crew: CREW, news: { a: { t: 'Rendez-vous au ponton à dix heures. '.repeat(12), at: Date.now() } } } });
  await skmenu(p); await skPage(p, 'compte'); await p.click('#crB [data-a="eqOn"]'); await sleep(2500);
  await p.setViewport({ width: 667, height: 375, isMobile: true, hasTouch: true }); await p.reload({ waitUntil: 'load' }); await sleep(2200);
  ok(await vis(p, '#splash .newsb'), 'annonce pas affichée');
  const m = await p.evaluate(() => [document.getElementById('goB').getBoundingClientRect().bottom, document.querySelector('#splash .spc').getBoundingClientRect().bottom].map(Math.round));
  ok(m[0] <= m[1] + 1, '667×375 avec annonce : « Embarquer » hors de l\'écran ' + m); await shot(p, 'E358-annonce');
  return p;
});
T('E256', 'Lien visiteur : jamais une photo de l\'équipage (photo d\'exemple créditée), aucun prénom sur la page du bateau (#256)', async () => {
  const p = await page(); const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  await open(p, { hash: 'v=vistest', query: '?local', k: 'none' });
  /* vitrine gardée : une ancienne (photo encore dedans) et une neuve (clé d'exemple) */
  await p.evaluate(photo => localStorage.setItem('ion27:pub:vistest', JSON.stringify({ prog: {}, days: {}, at: 1, ideas: [{ id: 'vieille', t: 'Ancienne', cat: 'autre', la: 38.7, lo: 20.7, img: photo }, { id: 'neuve', t: 'Neuve', cat: 'autre', la: 38.6, lo: 20.7, img: '', ex: 'kioniMills' }] })), photo);
  await p.reload({ waitUntil: 'load' }); await sleep(2000);
  await p.$eval('#visX', e => e.click()).catch(() => {}); await enter(p);
  ok(await p.evaluate(photo => ![...document.querySelectorAll('img')].some(i => i.src === photo), photo), 'photo de l\'équipage affichée');
  /* les simples idées se voient sur la carte avec le filtre « Idées » */
  await p.click('#legB'); await sleep(300); await p.click('#legend [data-flt="idea"]'); await sleep(1200);
  const h = await p.$('g.mk[data-id="idea:neuve"] circle:not(.hc)'); ok(h, 'idée introuvable sur la carte'); const b = await h.boundingBox();
  await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(900);
  ok(/kioniMills\.jpg$/.test(await p.$eval('#sheet .hero2 img', i => i.src)), 'pas la photo d\'exemple');
  ok(/Ilkka Simomaa \/ Wikimedia Commons \(CC BY 4\.0\) · photo d'exemple : Les moulins/.test(await txt(p, '#sheet figcaption')), 'crédit absent : ' + await txt(p, '#sheet figcaption'));
  ok(await p.$eval('#sheet .hero2 img', i => i.complete && i.naturalWidth > 0), 'photo d\'exemple pas chargée');
  await shot(p, 'E256-exemple'); await p.click('#shX'); await sleep(500);
  const bateau = await p.evaluate(() => document.getElementById('boatGal').parentElement.textContent);
  ok(!/Fran[çc]ois/.test(bateau) && /chef de bord/.test(bateau), 'prénom sur la page du bateau');
  /* l'équipage, lui, voit toujours sa photo */
  await open(p, { me: 'paul', db: { crew: CREW, ideas: { vieille: { t: 'Ancienne', cat: 'autre', la: 38.6, lo: 20.7, by: 'paul', img: photo } } } }); await enter(p);
  await p.click('#legB'); await sleep(300); await p.click('#legend [data-flt="idea"]'); await sleep(1200);
  const m = await p.$('g.mk[data-id="idea:vieille"] circle:not(.hc)'); ok(m, 'idée de l\'équipage introuvable'); const c = await m.boundingBox();
  await p.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2); await sleep(900);
  ok(await p.$eval('#sheet .hero2 img', (i, photo) => i.src === photo, photo), 'l\'équipage ne voit plus sa photo');
  return p;
});
T('E62', 'Fermer un formulaire rempli demande confirmation ; vide, non (#158)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'paul', db: { crew: CREW } });
  let reponse = false, demandes = 0; p.removeAllListeners('dialog'); p.on('dialog', d => { demandes++; reponse ? d.accept() : d.dismiss(); });
  await crew(p, 'docs'); await docNew(p); await hors(p, '#crX'); await sleep(600);
  ok(!demandes && !(await cls(p, '#crewP', 'on')), 'formulaire vide : question posée');
  await crew(p, 'docs'); await docNew(p); await p.type('#crB form[data-f="doc"] input[name="t"]', 'Vol aller');
  await hors(p, '#crX'); await sleep(600);
  ok(demandes === 1 && await cls(p, '#crewP', 'on'), 'fermé malgré « Annuler »');
  await retour(p); ok(demandes === 2 && await cls(p, '#crewP', 'on'), 'le « retour » ferme sans demander');
  reponse = true; await hors(p, '#crX'); await sleep(600);
  ok(!(await cls(p, '#crewP', 'on')), 'pas fermé après accord');
  /* idée en cours dans la fiche */
  reponse = false; demandes = 0;
  await crew(p, 'ideas'); await propo(p, '[data-a="newIdea"]'); await sleep(600);
  await p.type('#ideaF input[name="t"]', 'Taverne'); await p.click('#shX'); await sleep(600);
  ok(demandes === 1 && await has(p, '#ideaF'), 'idée perdue');
  await p.$eval('#shB [data-a="ideaCancel"]', e => e.click()); await sleep(400);
  ok(demandes === 2 && await has(p, '#ideaF'), '« Annuler » ne demande pas');
  reponse = true; await p.click('#shX'); await sleep(600); ok(!(await cls(p, '#sheet', 'on')), 'pas fermée');
  return p;
});
T('E63', 'Carnet : une donnée qui arrive pendant le choix de la photo ne la perd pas (#97)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'paul', db: { crew: CREW } });
  await carnet(p); await p.$eval('#cnB [data-cn="write"]', e => e.click()); await sleep(400);
  const champ = await p.$('#cnB input[type="file"]'); /* le sélecteur est ouvert sur ce champ */
  await p.evaluate(() => { const k = 'ion27db:demo', db = JSON.parse(localStorage.getItem(k)); db.crew.zoe = { name: 'Zoé' }; localStorage.setItem(k, JSON.stringify(db)); window.dispatchEvent(new StorageEvent('storage', { key: k })); });
  await sleep(600);
  await champ.uploadFile('photos/' + fs.readdirSync('photos').find(f => /\.jpe?g$/.test(f))); await sleep(2500);
  ok(await has(p, '#cnB .cnimgs img'), 'photo perdue');
  return p;
});

T('E64', 'Placer sur la carte puis renoncer rend la saisie ; « Annuler » d\'une résa demande ; « retour » ferme le journal d\'abord (#58, #158)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'paul', db: { crew: CREW, docs: { d1: { cat: 'vol', t: 'Vol aller', note: '', by: 'paul', at: 1 } } } });
  let reponse = false, demandes = 0; p.removeAllListeners('dialog'); p.on('dialog', d => { demandes++; reponse ? d.accept() : d.dismiss(); });
  await crew(p, 'ideas'); await propo(p, '[data-a="newIdea"]'); await sleep(600);
  await p.type('#ideaF input[name="t"]', 'Taverne');
  await p.$eval('#shB [data-a="ideaPlace"]', e => e.click()); await sleep(500);
  await retour(p);
  ok(!demandes && await p.$eval('#ideaF input[name="t"]', e => e.value).catch(() => '') === 'Taverne', 'saisie perdue en renonçant à placer');
  reponse = true; await p.click('#shX'); await sleep(600); ok(demandes === 1 && !(await cls(p, '#sheet', 'on')), 'pas de question ensuite');
  reponse = false; demandes = 0;
  await crew(p, 'docs'); await p.$eval('#crB [data-a2="docE"]', e => e.click()); await sleep(400);
  await p.type('#crB form[data-f="doc"] textarea', 'Terminal 3');
  await p.$eval('#crB [data-a2="docX"]', e => e.click()); await sleep(400);
  ok(demandes === 1 && await p.$eval('#crB form[data-f="doc"] textarea', e => e.value) === 'Terminal 3', '« Annuler » efface sans demander');
  reponse = true; await hors(p, '#crX'); await sleep(500); demandes = 0;
  /* Échap pendant « Placer sur la carte » rend la saisie (ordinateur) */
  await crew(p, 'ideas'); await propo(p, '[data-a="newIdea"]'); await sleep(600);
  await p.type('#ideaF input[name="t"]', 'Crique');
  await p.$eval('#shB [data-a="ideaPlace"]', e => e.click()); await sleep(400);
  await p.keyboard.press('Escape'); await sleep(600);
  ok(!demandes && await p.$eval('#ideaF input[name="t"]', e => e.value).catch(() => '') === 'Crique', 'Échap : saisie perdue');
  await p.click('#shX'); await sleep(600);
  /* fiche du bateau refusée (MMSI faux) : la fermer demande encore */
  await p.$eval('#infoB', e => e.click()); await sleep(500);
  await p.$eval('#itabs [data-t="sec"]', e => e.click()); await sleep(300); await p.$eval('#secP [data-sec="bateau"]', e => e.click()); await sleep(300);
  await p.$eval('#boatF input[name="mmsi"]', e => { e.value = '12345'; }); await p.$eval('#boatF', f => f.requestSubmit()); await sleep(400);
  reponse = false; demandes = 0; await hors(p, '#inX'); await sleep(500); ok(demandes === 1, 'fiche refusée fermée sans demander'); reponse = true; await hors(p, '#inX'); await sleep(500);
  await crew(p, 'docs');
  await p.$eval('#crB [data-dbg]', e => e.click()).catch(() => p.evaluate(() => window.DBG.open())); await sleep(500);
  await retour(p);
  ok(await p.$eval('#dbgBox', e => e.style.display) === 'none' && await cls(p, '#crewP', 'on'), 'le journal reste, ou le panneau du dessous part');
  return p;
});

T('E65', 'Dernier programme reçu affiché quand la base ne répond pas, sans modification possible (#137)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'paul', db: { crew: CREW } });
  await p.evaluate(() => { const k = 'ion27db:demo', db = JSON.parse(localStorage.getItem(k)); db.prog = { abelike: { name: 'Crique gardée', short: 'Crique gardée' } }; localStorage.setItem(k, JSON.stringify(db)); });
  await p.reload(); await sleep(1500);
  ok(await p.evaluate(() => !!localStorage.getItem('ion27:snap:demo')), 'programme reçu non gardé');
  /* la base ne rend plus que sa copie, vide */
  await p.evaluate(() => { const k = 'ion27db:demo', db = JSON.parse(localStorage.getItem(k)); delete db.prog; localStorage.setItem(k, JSON.stringify(db)); localStorage.setItem('ion27:cache', '1'); });
  await p.reload(); await sleep(1500);
  await enter(p);
  ok(/Crique gardée/.test(await txt(p, '#cards')), 'le programme gardé a été effacé par une réponse vide');
  await card(p);
  await p.$eval('#shB [data-edit]', e => e.click()); await sleep(500);
  ok(!(await has(p, '#edF')), 'modification ouverte avant la synchro');
  ok(/pas encore synchronisé/.test(await txt(p, 'body')), 'refus sans explication');
  /* une copie non vide de la base ne suffit pas non plus : seul le serveur ouvre la modification */
  await p.evaluate(() => { const k = 'ion27db:demo', db = JSON.parse(localStorage.getItem(k)); db.prog = { abelike: { name: 'Vieille crique' } }; db.days = { dim: { t: 'Vieux titre' } }; localStorage.setItem(k, JSON.stringify(db)); localStorage.removeItem('ion27:snap:demo'); });
  await p.reload(); await sleep(1500); await enter(p); await card(p);
  await p.$eval('#shB [data-edit]', e => e.click()); await sleep(500);
  ok(!(await has(p, '#edF')), 'modification ouverte sur la seule copie de la base');
  return p;
});

T('E6482', 'Démarrage : aucun bandeau avec du réseau ; sans réseau une mention qui ne couvre ni ne déplace rien (#648)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW, prog: { abelike: { name: 'Crique gardée' } } } });
  const vu = () => p.$eval('#hlD', e => e.hidden ? '' : e.textContent);
  /* la base ne rend que sa copie : c'est le cas qui affichait le bandeau au bout de 3 s */
  await p.evaluate(() => localStorage.setItem('ion27:cache', '1')); await p.reload(); await sleep(4000);
  ok(!/Programme reçu|le réseau répond/.test(await txt(p, '#toast')), 'bandeau avec du réseau : ' + await txt(p, '#toast'));
  ok(await vu() === '', 'mention affichée avec du réseau : ' + await vu());
  /* toute la place de chaque bouton : haut, gauche, largeur, hauteur */
  const place = () => p.$$eval('#splash .spc button', l => l.filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return [b.id, r.x, r.y, r.width, r.height].map(v => typeof v === 'number' ? Math.round(v) : v).join(':'); }).join());
  /* le texte de la mention contre le texte de chaque bouton, et contre les boutons encadrés */
  const dessus = () => p.$eval('#hlD', e => { const boite = n => { const g = document.createRange(); g.selectNodeContents(n); return [...g.getClientRects()]; };
    const m = boite(e), autres = [...document.querySelectorAll('#splash .spc button, #accB button, #urgTop')].filter(b => b.offsetParent).flatMap(b => b.closest('#duoH') ? boite(b) : [b.getBoundingClientRect()]);
    return m.some(a => autres.some(r => r.width && a.right > r.left && a.left < r.right && a.bottom > r.top + 1 && a.top < r.bottom - 1)) || m.some(a => a.left < 0 || a.right > innerWidth); });
  for (const [w, h] of [[390, 844], [360, 640], [320, 568]]) for (const installer of [true, false]) {
    const cas = w + 'x' + h + (installer ? ' avec « Installer »' : ' appli installée');
    await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true }); await p.$eval('#instB', (e, i) => { e.hidden = !i; }, installer); await sleep(400);
    const avant = await place();
    await p.setOfflineMode(true); await sleep(500);
    ok(/^Hors ligne · programme d'aujourd'hui \d+ h \d\d$/.test(await vu()), cas + ' : mention absente sans réseau : ' + await vu());
    ok(await place() === avant, cas + ' : un bouton a bougé : ' + avant + ' / ' + await place());
    ok(!await dessus(), cas + ' : la mention mord sur un bouton ou sort de l\'écran');
    await shot(p, 'E6482-' + w + (installer ? '' : '-installee'));
    await p.setOfflineMode(false); await sleep(500); ok(await vu() === '' && await place() === avant, cas + ' : au retour du réseau : ' + await vu());
  }
  /* parti, revenu, reparti : la date suit la dernière réponse du serveur */
  await p.evaluate(() => { const vrai = Date.now; Date.now = () => vrai() + 864e5; });
  await p.setOfflineMode(true); await sleep(500); ok(/programme d'hier /.test(await vu()), 'lendemain : ' + await vu()); await p.setOfflineMode(false);
  /* rien de reçu un jour : rien à dater */
  await p.evaluate(() => localStorage.removeItem('ion27:snap:demo')); await p.reload(); await sleep(1500);
  await p.setOfflineMode(true); await sleep(500); ok(await vu() === '', 'mention sans programme reçu : ' + await vu()); await p.setOfflineMode(false);
  await open(p, { hash: 'v=vitrine123', db: { crew: CREW }, query: '?local' }); await p.setOfflineMode(true); await sleep(500);
  ok(await vu() === '', 'visiteur : mention affichée'); await p.setOfflineMode(false);
  return p;
});

T('E66', 'Ma position pour la radio : degrés et minutes à la demande, rien d\'enregistré (#146)', async () => {
  const p = await page(); await p.ctx.overridePermissions(BASE, ['geolocation']);
  await p.setGeolocation({ latitude: 38.705, longitude: 20.7357, accuracy: 12 });
  await open(p, { me: 'paul', db: { crew: CREW } });
  await p.$eval('#goInfo', e => e.click()); await sleep(600); await p.$eval('#itabs [data-ig="secu"]', e => e.click()); await sleep(400);
  await p.$eval('[data-radio]', e => e.click()); await sleep(900);
  const t = await txt(p, '#radioP');
  ok(t.includes("38° 42,3' Nord, 020° 44,1' Est") && /± 12 m/.test(t), 'position mal affichée : ' + t);
  const garde = await p.evaluate(() => JSON.stringify(localStorage));
  ok(!/38\.705|20\.7357|38° 42/.test(garde), 'position enregistrée sur le téléphone');
  await noOverflow(p, 'position radio'); await shot(p, 'E66-radio');
  return p;
});

T('E67', 'Météo sans réseau : la prévision gardée s\'affiche avec sa date, et s\'annonce périmée après 24 h (#138)', async () => {
  const p = await page();
  await p.evaluateOnNewDocument(() => { const f = window.fetch; window.fetch = (u, o) => localStorage.getItem('test:sansmeteo') && /open-meteo/.test(String(u)) ? Promise.reject(new Error('coupé')) : f(u, o); });
  await open(p, { me: 'paul', db: { crew: CREW } });
  await p.evaluate(() => { const h = ['2027-08-24T12:00']; /* avant le voyage, la météo s'ouvre sur Abelike */
    localStorage.setItem('ion27:met:abelike', JSON.stringify({ t: Date.now() - 30 * 36e5, p: '38.670,20.788', a: { hourly: { time: h, temperature_2m: [25], weather_code: [0], precipitation_probability: [0], wind_speed_10m: [9], wind_direction_10m: [300], wind_gusts_10m: [14] } }, m: null }));
    localStorage.setItem('test:sansmeteo', '1'); });
  await p.$eval('#goInfo', e => e.click()); await sleep(600); await p.$eval('#itabs [data-t="meteo"]', e => e.click()); await sleep(1200);
  const t = await txt(p, '#metB');
  ok(/Prévision reçue [^·]+ à \d+ h \d\d · (hors ligne|pas pu la rafraîchir)/.test(t), 'date de la prévision absente : ' + t.slice(0, 160));
  ok(/plus de 24 h/.test(t), 'vieille prévision non signalée');
  await shot(p, 'E67-meteo');
  return p;
});

T('E68', 'Réseau qui ne répond plus : l\'appli déjà gardée s\'ouvre quand même en quelques secondes (#137)', async () => {
  const http = require('http'), path = require('path'), root = path.join(__dirname, '..', '..');
  let muet = false;
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg' };
  const srv = http.createServer((q, r) => { if (muet) return; let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html';
    const abs = path.resolve(root, '.' + f); if (!abs.startsWith(root + path.sep)) { r.statusCode = 403; return r.end(); } /* jamais un fichier hors du dépôt */
    fs.readFile(abs, (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream'); r.end(d); }); });
  await new Promise(ok => srv.listen(8767, '127.0.0.1', ok));
  const B = 'http://localhost:8767', p = await page();
  p.removeAllListeners('request'); p.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort());
  try {
    await p.goto(B + '/index.html?local#k=demo', { waitUntil: 'load' }); await p.evaluate(() => navigator.serviceWorker.ready); await sleep(2500);
    await p.reload({ waitUntil: 'load' }); await sleep(2000);
    muet = true;
    const t0 = Date.now(); await p.reload({ waitUntil: 'load', timeout: 20000 });
    const ms = Date.now() - t0;
    ok(await has(p, '#goB'), 'appli non affichée');
    ok(ms < 5000, 'ouverture en ' + ms + ' ms');
    p.note = ms + ' ms';
  } finally { srv.closeAllConnections(); srv.close(); }
  return p;
});

T('E69', 'Météo : sans réponse sur la mer, aucune hauteur de vagues (jamais l\'ancienne ni « 0 m ») (#138)', async () => {
  const p = await page();
  await p.evaluateOnNewDocument(() => { const f = window.fetch; window.fetch = (u, o) => /marine-api/.test(String(u)) ? Promise.reject(new Error('coupé')) : f(u, o); });
  await open(p, { me: 'paul', db: { crew: CREW } });
  await p.evaluate(h => { localStorage.setItem('ion27:met:abelike', JSON.stringify({ t: Date.now() - 30 * 36e5, p: '38.670,20.788', a: { hourly: { time: ['2027-08-24T12:00'], temperature_2m: [25], weather_code: [0], precipitation_probability: [0], wind_speed_10m: [9], wind_direction_10m: [300], wind_gusts_10m: [14] } }, m: { hourly: { time: h, wave_height: h.map(() => 1.4), sea_surface_temperature: h.map(() => 25) } } })); }, H); /* mêmes heures que le vent simulé */
  await p.$eval('#goInfo', e => e.click()); await sleep(600); await p.$eval('#itabs [data-t="meteo"]', e => e.click()); await sleep(1500);
  const t = await txt(p, '#metB');
  ok(/Vent max/.test(t) && !/plus de 24 h/.test(t), 'prévision non rafraîchie : ' + t.slice(0, 160));
  ok(!/mer \d/.test(t), 'hauteur de vagues affichée sans réponse sur la mer : ' + t.slice(0, 200));
  return p;
});

/* une donnée d'un autre téléphone arrive : modifie la base de démo et prévient l'appli */
const arrive = (p, f, ...a) => p.evaluate((src, a) => { const k = 'ion27db:demo', db = JSON.parse(localStorage.getItem(k)); (0, eval)('(' + src + ')')(db, ...a); localStorage.setItem(k, JSON.stringify(db)); window.dispatchEvent(new StorageEvent('storage', { key: k })); }, f.toString(), a).then(() => sleep(500));

T('E71', 'Visiteur : aucun montant dans Trajet, Le bateau et Vérifié ; l\'équipage les voit (#64)', async () => {
  const lus = async p => { await p.$eval('#goInfo', e => e.click()); await sleep(600); let t = '';
    for (const o of ['voyage', 'bateau', 'rythme', 'eau']) { await p.$eval('#itabs [data-t="' + o + '"]', e => e.click()); await sleep(200); t += await p.$eval('#infoP .ipane.on', e => e.innerText); } return t; };
  const v = await page(); await open(v, { hash: 'v=vistest', query: '', k: 'none', wait: 1500 }); const t = await lus(v);
  ok(t.length > 1500 && !/€/.test(t), 'montant visible : ' + (t.match(/.{30}€/) || [t.length])[0]);
  await v.ctx.close();
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); const q = await lus(p);
  ok(/234 €/.test(q) && /3 500 €/.test(q) && /300 €/.test(q) && (q.match(/234 €/g) || []).length === 2, 'montants perdus pour l\'équipage');
  return p;
});
T('E72', 'Résa, vote et annonce en cours : tous les champs restent quand un autre écrit (#139)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW, polls: {} } });
  const val = (f, n) => p.$eval('#crB form[data-f="' + f + '"] [name="' + n + '"]', e => e.value);
  await crew(p, 'docs'); await docNew(p);
  await p.select('#crB form[data-f="doc"] [name="cat"]', 'taxi'); await p.select('#crB form[data-f="doc"] [name="who"]', 'lea');
  await p.type('#crB form[data-f="doc"] [name="t"]', 'Taxi aéroport'); await p.type('#crB form[data-f="doc"] [name="ref"]', 'AB12'); await p.type('#crB form[data-f="doc"] [name="note"]', 'Porte 3');
  await p.$eval('#crB form[data-f="doc"] [name="note"]', e => e.setSelectionRange(2, 2));
  await arrive(p, db => { db.bring = { b1: { t: 'Masque', at: 1 } }; db.docs = { d9: { cat: 'vol', t: 'Vol de Léa', by: 'lea', at: 2 } }; });
  ok(/Vol de Léa/.test(await txt(p, '#crB')), 'ajout de l\'autre pas affiché');
  const l = []; for (const n of ['cat', 'who', 't', 'ref', 'note']) l.push(await val('doc', n));
  ok(l.join('|') === 'taxi|lea|Taxi aéroport|AB12|Porte 3', 'champs perdus : ' + l.join('|'));
  await p.keyboard.type('X'); ok(await val('doc', 'note') === 'PoXrte 3', 'curseur déplacé : ' + await val('doc', 'note'));
  await p.$eval('#crB form[data-f="doc"]', f => f.requestSubmit()); await sleep(600);
  ok(!(await has(p, '#crB form[data-f="doc"]')) && /Taxi aéroport/.test(await txt(p, '#crB .docs')), 'pas revenu à la liste après l\'envoi');
  await docNew(p); ok(await val('doc', 't') === '', 'formulaire pas vidé après l\'envoi');
  /* résa modifiée puis validée au clavier : l'ancien texte ne revient pas dans « Ajouter » */
  await p.$eval('#crB [data-a2="docE"][data-id="d9"]', e => e.click()); await sleep(400);
  await p.focus('#crB form[data-f="doc"] [name="t"]'); await p.keyboard.press('End'); await p.keyboard.type(' bis'); await p.keyboard.press('Enter'); await sleep(600);
  ok(/Vol de Léa bis/.test(await txt(p, '#crB .docs')), 'titre pas modifié'); await docNew(p); ok(await val('doc', 't') === '', 'ancien titre revenu : ' + await val('doc', 't'));
  await ctab(p, 'polls'); await p.type('#crB form[data-f="poll"] [name="q"]', 'Dîner ?'); await p.type('#crB form[data-f="poll"] [name="o"]', 'Port');
  await arrive(p, db => { db.polls = { p1: { q: 'Autre vote', opts: ['a', 'b'], votes: {}, by: 'lea', at: 1, closed: false } }; });
  ok(await val('poll', 'q') === 'Dîner ?' && await val('poll', 'o') === 'Port', 'vote perdu');
  await p.$eval('#crB form[data-f="poll"]', f => f.reset());
  await ctab(p, 'crew'); await hors(p, '#crB [data-a="skMenu"]'); await sleep(400); await skPage(p, 'annonce'); await p.type('#crB form[data-f="news"] textarea', 'Rendez-vous à midi'); await p.evaluate(() => document.activeElement.blur());
  await arrive(p, db => { db.news = { z: { t: 'Zoé arrive', at: 1 } }; });
  ok(/Zoé/.test(await txt(p, '#crB')) && await val('news', 't') === 'Rendez-vous à midi', 'annonce perdue');
  return p;
});
T('E73', 'Nouveau spot depuis une journée modifiée : la journée garde ses changements (#139)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await enter(p);
  await p.click('#dayBar [data-d="lun"]'); await sleep(700); await p.$eval('#cards [data-eday="lun"]', e => e.click()); await sleep(500);
  const titre = () => p.$eval('#dayF [name="t"]', e => e.value).catch(() => null);
  await p.$eval('#dayF [name="t"]', e => { e.value = 'Lundi changé'; e.dispatchEvent(new Event('input', { bubbles: true })); });
  const poser = async () => { await p.$eval('#shB [data-a="newSpot"]', e => e.click()); await sleep(900); await p.$eval('#shB [data-xmap]', e => e.click()); await sleep(500); await p.mouse.click(200, 250); await sleep(500); await p.click('#placeOk'); await sleep(600); ok(await has(p, '#edF'), 'fiche du nouveau spot pas ouverte'); };
  let demandes = 0; p.on('dialog', () => demandes++);
  await poser(); await p.$eval('#shB [data-a="cancel"]', e => e.click()); await sleep(500);
  ok(!demandes, '« Annuler » sans saisie demande confirmation');
  ok(await titre() === 'Lundi changé', 'journée perdue après « Annuler »');
  await poser(); await p.$eval('#shB [data-a="move"]', e => e.click()); await sleep(500); await p.mouse.click(180, 260); await sleep(500); await p.click('#placeOk'); await sleep(600);
  await p.type('#edF [name="name"]', 'Crique neuve'); await p.$eval('#edF', f => f.requestSubmit()); await sleep(800);
  ok(await titre() === 'Lundi changé', 'journée perdue après l\'ajout du spot');
  ok(/Crique neuve/.test(await txt(p, '#dayF .seqL')), 'spot absent de la journée');
  await p.$eval('#dayF', f => f.requestSubmit()); await sleep(800);
  const d = await p.evaluate(() => { const db = JSON.parse(localStorage.getItem('ion27db:demo')); return { j: db.days.lun, u: Object.keys(db.prog).filter(k => db.prog[k].name === 'Crique neuve') }; });
  ok(d.j.t === 'Lundi changé' && d.u.length === 1 && d.j.seq.filter(x => x === d.u[0]).length === 1, 'mal enregistré : ' + JSON.stringify(d));
  return p;
});
T('E74', 'Changer de rubrique avec un formulaire rempli demande confirmation (#165)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'paul', db: { crew: CREW, docs: { d1: { cat: 'vol', t: 'Vol', by: 'paul', at: 1 } } } });
  let reponse = false, demandes = 0; p.removeAllListeners('dialog'); p.on('dialog', d => { demandes++; reponse ? d.accept() : d.dismiss(); });
  await crew(p, 'docs'); const T1 = '#crB form[data-f="doc"] [name="t"]';
  await docNew(p); await p.$eval('#crT [data-ct="crew"]', e => e.click()); await sleep(300); await p.$eval('#crT [data-ct="docs"]', e => e.click()); await sleep(300);
  ok(!demandes, 'question posée sans saisie'); await docNew(p);
  await p.type(T1, 'Taxi'); const garde = async (s, n) => { await p.$eval(s, e => e.click()); await sleep(300); ok(demandes === n && await p.$eval(T1, e => e.value).catch(() => '') === 'Taxi', s + ' : saisie perdue ou pas de question (' + demandes + ')'); };
  await garde('#crT [data-ct="crew"]', 1); await garde('#crT [data-cg="listes"]', 2); await garde('#crB [data-a2="docE"]', 3);
  await garde('#crT [data-ct="docs"]', 3); await garde('#crT [data-cg="groupe"]', 3); /* même rubrique : rien à perdre */
  reponse = true; await p.$eval('#crT [data-cg="listes"]', e => e.click()); await sleep(300);
  ok(demandes === 4 && await has(p, '#crB form[data-f="bring"]'), 'pas changé après accord');
  await ctab(p, 'docs'); await docNew(p); ok(await p.$eval(T1, e => e.value) === '', 'saisie abandonnée revenue');
  return p;
});
T('E75', 'Données abîmées : chaque onglet s\'ouvre quand même (#145)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'paul', db: { crew: { ...CREW, x1: { name: 42 }, x2: { name: { a: 1 } }, x3: { name: 'Zoé', uids: 'abc' } },
    docs: { d1: { cat: 'vol', t: 'Vol aller', tel: 306912345, note: ['x'], when: 12, by: 'paul', at: 'hier' }, d2: { t: { a: 1 } }, d3: { t: 'Taxi', tel: '+30 1' } },
    polls: { p1: { q: 12, opts: 'abc', votes: 3 }, p2: { q: 'Dîner', opts: ['Port', 'Bord'], votes: { paul: 1 }, closed: false, at: 1 } },
    bring: { b1: { t: 99, who: {} }, b2: { t: 'Masque' } }, news: { n1: { t: 5, at: 'x' }, n2: { t: 'Coucou', at: Date.now() } }, conf: { pub: { vk: { a: 1 } } },
    ideas: { i1: { t: 'Plage', note: { a: 1 }, la: 38.6, lo: 20.8, likes: 3, by: 5 } } } });
  for (const [o, mot] of [['ideas', 'Plage'], ['polls', 'Dîner'], ['bring', 'Masque'], ['docs', 'Taxi'], ['crew', 'Zoé'], ['jeu', '']]) {
    if (o === 'ideas') await crew(p, o); else await ctab(p, o);
    const t = await txt(p, '#crB'); ok(t && !/a planté/.test(t) && t.includes(mot), o + ' : ' + (t || 'vide').slice(0, 80)); }
  await hors(p, '#crX'); await sleep(500); await p.$eval('#infoB', e => e.click()); await sleep(400); await p.$eval('#itabs [data-t="urg"]', e => e.click()); await sleep(300);
  ok(/306912345/.test(await txt(p, '#urgP')), 'téléphone perdu dans Urgences');
  return p;
});
T('E76', 'Deux touchers sur « Proposer » : une seule idée (#140)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  await crew(p, 'ideas'); await propo(p, '[data-a="newIdea"]'); await sleep(600);
  await p.type('#ideaF input[name="t"]', 'Plage double'); await p.select('#ideaF select[name="near"]', 'kioni');
  const b = await p.$('#ideaF .acts .btn:not(.s)'); await b.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(300);
  const r = await b.boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await p.touchscreen.tap(x, y); await p.touchscreen.tap(x, y); await sleep(900);
  const n = await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('ion27db:demo')).ideas || {}).filter(i => i.t === 'Plage double').length);
  ok(n === 1, n + ' idées créées');
  return p;
});
T('E77', 'Lien touché alors que l\'appli est ouverte : on rejoint l\'équipage ; saisie en cours, on demande (#149)', async () => {
  const p = await page(); await open(p, { hash: 'v=vistest', query: '?local', k: 'none', wait: 1500 });
  ok(await p.evaluate(() => document.documentElement.classList.contains('isVis')), 'pas visiteur au départ');
  const nav = p.waitForNavigation({ waitUntil: 'load', timeout: 5000 }).catch(() => null);
  await p.evaluate(() => { location.hash = 'k=demo'; }); await nav; await sleep(1200);
  ok(await p.evaluate(() => !document.documentElement.classList.contains('isVis') && localStorage.getItem('ion27:k') === 'demo'), 'lien d\'invitation ignoré');
  /* saisie en cours : refus, rien n'est perdu ; accord, on change de voyage */
  await p.evaluate(() => { localStorage.setItem('ion27db:demo', JSON.stringify({ crew: { paul: { name: 'Paul' } } })); localStorage.setItem('ion27:me:demo', 'paul'); }); await p.reload(); await sleep(1500);
  let reponse = false, demandes = 0; p.removeAllListeners('dialog'); p.on('dialog', d => { demandes++; reponse ? d.accept() : d.dismiss(); });
  await crew(p, 'docs'); await docNew(p); await p.type('#crB form[data-f="doc"] [name="t"]', 'Taxi');
  await p.evaluate(() => { location.hash = 'k=autre'; }); await sleep(1200);
  ok(demandes === 1 && await p.$eval('#crB form[data-f="doc"] [name="t"]', e => e.value).catch(() => '') === 'Taxi' && await cls(p, '#crewP', 'on'), 'refus : saisie perdue ou panneau fermé (' + demandes + ')');
  ok(/#k=demo$/.test(p.url()), 'adresse restée sur l\'autre voyage : ' + p.url().split('#')[1]);
  reponse = true; await p.evaluate(() => { location.hash = 'k=autre'; }); await sleep(2000);
  ok(await p.evaluate(() => localStorage.getItem('ion27:k')) === 'autre', 'accord : lien ignoré');
  /* le lien de son propre voyage, panneau ouvert : rien ne se ferme */
  await p.evaluate(() => { location.hash = ''; }); await sleep(300); await p.$eval('#goInfo', e => e.click()); await sleep(700); ok(await cls(p, '#infoP', 'on'), 'panneau pas ouvert');
  await p.evaluate(() => { location.hash = 'k=autre'; }); await sleep(600); ok(await cls(p, '#infoP', 'on'), 'même lien : panneau fermé');
  await p.$eval('#inX', e => e.click()); await sleep(500);
  await p.evaluate(() => { location.hash = 'k=trois'; }); await sleep(2000);
  /* « retour » ensuite : l'ancien voyage ne revient pas */
  await p.evaluate(() => history.back()); await sleep(1500);
  ok(await p.evaluate(() => localStorage.getItem('ion27:k')).catch(() => 'trois') === 'trois' && !/k=(demo|autre)/.test(p.url()), 'retour : ancien voyage rouvert ' + p.url().split('#')[1]);
  return p;
});
T('E78', 'Visiteur qui rouvre l\'appli par l\'icône : toujours visiteur ; un équipier, non (#149)', async () => {
  const p = await page(); await open(p, { hash: 'v=vistest', query: '', k: 'none', wait: 1200 });
  const vis1 = () => p.evaluate(() => document.documentElement.classList.contains('isVis'));
  const icone = async () => { await p.goto('about:blank'); await p.goto(BASE + '/index.html?local', { waitUntil: 'load' }); await sleep(1000); };
  /* l'aide de test ouvre d'abord un voyage « none » : ce téléphone n'est d'aucun équipage */
  await p.evaluate(() => localStorage.removeItem('ion27:k')); await icone(); ok(await vis1(), 'visiteur redevenu inconnu');
  await p.goto('about:blank'); await p.goto(BASE + '/index.html?local#k=demo', { waitUntil: 'load' }); await sleep(1000); await icone();
  ok(!(await vis1()), 'l\'invitation ne remplace pas la visite');
  await p.goto('about:blank'); await p.goto(BASE + '/index.html?local#v=vistest', { waitUntil: 'load' }); await sleep(1000); ok(await vis1(), 'lien visiteur ignoré'); await icone();
  ok(!(await vis1()), 'un équipier curieux est resté visiteur');
  return p;
});
T('E79', 'Prénom déjà pris : « C\'est toi ? » avant de reprendre la fiche (#149)', async () => {
  const p = await page(); await open(p, { db: { crew: { lea: { name: 'Léa', uids: ['autre'] } } }, wait: 3000 });
  let reponse = false, msg = []; p.removeAllListeners('dialog'); p.on('dialog', d => { msg.push(d.message()); reponse ? d.accept() : d.dismiss(); });
  const moi = () => p.evaluate(() => localStorage.getItem('ion27:me:demo'));
  await passe(p); await p.type('#whoF input', 'lea'); await p.click('#whoF .btn'); await sleep(400);
  ok(msg.length === 1 && /Léa.*C'est toi/.test(msg[0]) && !(await moi()) && await cls(p, '#whoM', 'on'), 'fiche reprise sans question : ' + msg);
  await passe(p); await p.type('#whoF input', ' B'); await p.click('#whoF .btn'); await sleep(400); ok(msg.length === 1 && await moi() === 'lea-b', 'nouveau prénom refusé : ' + await moi());
  const q = await page(); await open(q, { db: { crew: { lea: { name: 'Léa', uids: ['autre'] } } }, wait: 3000 });
  await passe(q); await q.type('#whoF input', 'Léa'); await q.click('#whoF .btn'); await sleep(400); ok(await q.evaluate(() => localStorage.getItem('ion27:me:demo')) === 'lea', 'accord sans effet');
  /* fiche au prénom abîmé : retaper son prénom la répare */
  const r = await page(); await open(r, { db: { crew: { paul: { name: { x: 1 } } } }, wait: 3000 });
  await passe(r); await r.type('#whoF input', 'Paul'); await r.click('#whoF .btn'); await sleep(400); ok(await r.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')).crew.paul.name) === 'Paul', 'fiche pas réparée'); await r.ctx.close();
  /* deux « OK » coup sur coup, sans attendre : les deux demandent, aucun n'est avalé (#357) */
  const t = await page(); await open(t, { db: { crew: { lea: { name: 'Léa', uids: ['autre'] } } }, wait: 3000 });
  let n = 0; t.removeAllListeners('dialog'); t.on('dialog', d => { n++; d.dismiss(); });
  await passe(t); await t.type('#whoF input', 'Léa'); await t.click('#whoF .btn'); await t.click('#whoF .btn'); await sleep(400); ok(n === 2, 'second « OK » ignoré : ' + n); await t.ctx.close();
  await q.ctx.close(); return p;
});
T('E80', 'Météo : la mer absente est dite, et redemandée au retour du réseau (#170)', async () => {
  const p = await page();
  await p.evaluateOnNewDocument(() => { const f = window.fetch; window.__mer = 0; window.fetch = (u, o) => { if (/marine-api/.test(String(u))) { window.__mer++; if (localStorage.getItem('test:sansmer')) return Promise.reject(new Error('coupé')); } return f(u, o); }; });
  await open(p, { me: 'paul', db: { crew: CREW } }); await p.evaluate(() => localStorage.setItem('test:sansmer', '1'));
  await p.$eval('#goInfo', e => e.click()); await sleep(600); await p.$eval('#itabs [data-t="meteo"]', e => e.click()); await sleep(1200);
  ok(/Données de mer absentes/.test(await txt(p, '#metB')), 'mer absente sans message'); await shot(p, 'E80-mer');
  const n = await p.evaluate(() => window.__mer);
  /* trois minutes plus tard, le réseau revient */
  await p.evaluate(() => { localStorage.removeItem('test:sansmer'); const k = 'ion27:met:abelike', c = JSON.parse(localStorage.getItem(k)); c.t -= 3 * 60e3; localStorage.setItem(k, JSON.stringify(c)); window.dispatchEvent(new Event('online')); }); await sleep(1200);
  const t = await txt(p, '#metB'); ok(await p.evaluate(() => window.__mer) > n, 'mer pas redemandée'); ok(/mer \d/.test(t) && !/absentes/.test(t), 'mer toujours absente');
  /* mer absente, panneau fermé le temps de l'attente : rouvrir Infos la redemande */
  await p.evaluate(() => { localStorage.setItem('test:sansmer', '1'); const k = 'ion27:met:abelike', c = JSON.parse(localStorage.getItem(k)); c.t -= 40 * 60e3; localStorage.setItem(k, JSON.stringify(c)); window.dispatchEvent(new Event('online')); }); await sleep(1200);
  ok(/Données de mer absentes/.test(await txt(p, '#metB')), 'seconde absence sans message'); await p.$eval('#inX', e => e.click()); await sleep(500);
  await p.evaluate(() => { localStorage.removeItem('test:sansmer'); const k = 'ion27:met:abelike', c = JSON.parse(localStorage.getItem(k)); c.t -= 3 * 60e3; localStorage.setItem(k, JSON.stringify(c)); });
  await p.$eval('#infoB', e => e.click()); await sleep(1200);
  ok(!/absentes/.test(await txt(p, '#metB')), 'panneau rouvert : mer pas redemandée');
  return p;
});
T('E81', 'Abri : la nuit jugée est celle où l\'on dort d\'après le programme (#175)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await enter(p);
  /* Kioni est écrit « mardi » sur sa fiche ; le skipper y met la nuit de mercredi, et mardi à Abelike */
  await arrive(p, db => { db.days = { mar: { seq: ['kastos', 'abelike'] }, mer: { seq: ['gidaki', 'kioni'] } }; });
  const abri = async d => { await p.click('#dayBar [data-d="' + d + '"]'); await sleep(700); await p.$$eval('#cards [data-open]', l => l.find(e => e.dataset.open === 'kioni').click()); await sleep(800); const t = await txt(p, '#shelB'); await p.click('#shX'); await sleep(500); return t; };
  const t = await abri('mer'); ok(/nuit du mercredi 25 août/i.test(t), 'mauvaise nuit : ' + t);
  /* plus aucune nuit là : on le dit, sans juger une nuit au hasard */
  await arrive(p, db => { db.days.mer = { seq: ['kioni', 'sarakiniko'] }; });
  const u = await abri('mer'); ok(/Aucune nuit prévue ici/.test(u), 'nuit inventée : ' + u);
  /* exposition inconnue : la nuit est nommée quand même */
  await arrive(p, db => { db.days = {}; }); await p.click('#dayBar [data-d="dim"]'); await sleep(700); await p.$$eval('#cards [data-open]', l => l.find(e => e.dataset.open === 'abelike').click()); await sleep(800);
  ok(/non renseignée.*Nuit du dimanche 22 août/.test(await txt(p, '#shelB')), 'Abelike : ' + await txt(p, '#shelB'));
  return p;
});

/* date simulée : l'horloge de la page démarre à l'instant donné ; window.__avance(ms) la fait avancer */
const faireDate = (p, iso) => p.evaluateOnNewDocument(iso => { const R = Date; let d = new R(iso).getTime() - R.now();
  window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + d); } static now() { return R.now() + d; } };
  window.__avance = ms => { d += ms; }; }, iso);
const revenir = p => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

T('E85', 'Démo visiteur : aucun appel à la vraie base (#130)', async () => {
  const p = await page(); const vus = [];
  p.on('request', r => vus.push(r.url()));
  await open(p, { hash: 'v=vitrine-essai' });
  const faux = vus.filter(u => /fb\.js|firestore|identitytoolkit|securetoken/.test(u));
  ok(!faux.length, 'appel à la base en démo : ' + faux.join(' '));
  ok(await has(p, '#goB'), 'démo visiteur absente');
  return p;
});

T('E86', 'Compte à rebours : en jours, juste le matin du départ, et à jour quand l\'appli reste ouverte (#124)', async () => {
  const p = await page(); await faireDate(p, '2027-08-20T10:00:00');
  await open(p, { me: 'paul', db: { crew: CREW } });
  ok(await txt(p, '#spCount') === 'J − 1', 'la veille : ' + await txt(p, '#spCount'));
  await p.evaluate(() => window.__avance(21 * 36e5)); await revenir(p);
  ok(/jour J/.test(await txt(p, '#spCount')), 'le matin du départ : ' + await txt(p, '#spCount'));
  return p;
});

T('E344', 'Heure du voyage : un téléphone à l\'heure de Paris ou de Tahiti suit le jour grec (#344)', async () => {
  let p;
  for (const tz of ['Europe/Paris', 'Pacific/Tahiti']) {
    if (p) await p.ctx.close();
    p = await page(); await p.emulateTimezone(tz); await faireDate(p, '2027-08-22T21:30:00Z'); /* 0 h 30 le 23 en Grèce */
    await open(p, { me: 'paul', db: { crew: CREW } });
    ok(await txt(p, '#spCount') === 'Jour 3 sur 8', tz + ' : ' + await txt(p, '#spCount'));
  }
  /* la carte du vent nomme le jour de sa tranche, pas celui du téléphone (resté à Tahiti) */
  await p.ctx.close(); p = await page(); await p.emulateTimezone('Pacific/Tahiti'); await faireDate(p, '2027-08-22T21:30:00Z');
  await open(p, { sk: true, me: 'fran' }); await meteoJouee(p); await pageMeteo(p); await p.$eval('[data-mt="telecharger"]', e => e.click()); await sleep(1500);
  ok(/^lundi 23/.test(await txt(p, '#mtZ .mtres') || ''), 'carte du vent : ' + await txt(p, '#mtZ .mtres'));
  return p;
});

/* Prépare la 3.0.0 (#435) : le voyage changé juste après le chargement, comme s'il venait de la base. */
T('E435', 'Voyage changé après le chargement : phase, date du quiz et jours proposés suivent, sans rien garder de l\'ancien (#435)', async () => {
  const p = await page(); await faireDate(p, '2027-08-30T10:00:00');
  const html = fs.readFileSync('index.html', 'utf8'), i = html.lastIndexOf('\nsyncHist();\n'); ok(i > 0, 'fin de l\'appli introuvable');
  const autre = html.slice(0, i) + 'Object.assign(VOYAGE,{depart:"2027-09-04T09:00",retour:"2027-09-06T12:00",jours:[{id:"sam",le:"2027-09-04"},{id:"dim",le:"2027-09-05"},{id:"lun",le:"2027-09-06"}]});' + html.slice(i);
  p.removeAllListeners('request');
  p.on('request', r => { const u = r.url(); if (/\/index\.html/.test(u)) return r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: autre }); if (u.startsWith(BASE)) return r.continue(); r.abort(); });
  await open(p, { me: 'paul', db: { crew: CREW } }); await revenir(p);
  ok(await txt(p, '#spCount') === 'J − 5', 'compte à rebours : ' + await txt(p, '#spCount'));
  await crew(p, 'jeu'); ok(/4 septembre 2027/.test(await txt(p, '#qzWhen') || ''), 'le 30 août, le quiz est ouvert jusqu\'au 4 septembre : ' + await txt(p, '#qzWhen'));
  await ctab(p, 'ideas'); await propo(p, '[data-a="newIdea"]'); await sleep(600);
  const jours = await p.$$eval('#ideaF select[name="day"] option', l => l.map(o => o.value));
  ok(jours.join() === ',sam,dim,lun', 'jours proposés pour une idée : ' + jours);
  return p;
});

/* Un autre voyage posé avant le premier dessin (#448), là où la démo pose les siens. */
async function autreVoyage(p, js) {
  const html = fs.readFileSync('index.html', 'utf8'), rep = '/*@demo*/'; ok(html.split(rep).length === 2, 'repère du voyage introuvable');
  p.removeAllListeners('request');
  p.on('request', r => { const u = r.url(); if (/\/index\.html/.test(u)) return r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: html.replace(rep, () => js) }); if (u.startsWith(BASE)) return r.continue();
    if (p.meteo && /\/\/api\.open-meteo\.com/.test(u)) return r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(p.meteo) }); r.abort(); });
}
/* décale les dates et les intitulés des jours : premier = « AAAA-MM-JJ » */
const DECALE = premier => `{const S=["Dimanche","Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi"],M=["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"],[a,m,j]="${premier}".split("-").map(Number);
  VOYAGE.jours.forEach((x,i)=>{const d=new Date(a,m-1,j+i),n=v=>String(v).padStart(2,"0"),o=DAYS0[i];x.le=d.getFullYear()+"-"+n(d.getMonth()+1)+"-"+n(d.getDate());o.d=S[d.getDay()].slice(0,2)+" "+d.getDate();o.D=S[d.getDay()]+" "+d.getDate()+" "+M[d.getMonth()]});
  VOYAGE.depart=VOYAGE.jours[0].le+"T14:15";VOYAGE.retour=VOYAGE.jours[VOYAGE.jours.length-1].le+"T21:00";}`;
/* touche un lieu de la carte, même s'il n'y est pas dessiné en ce moment : un marqueur d'essai, puis Entrée */
const marqueur = (p, id) => p.evaluate(id => { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.dataset.id = id; document.getElementById('ov').appendChild(g); g.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }, id);
T('E448', 'Voyage du 28 août au 4 septembre, puis au nouvel an : jours dans l\'ordre, « Aujourd\'hui », période, carnet et abri à la bonne date (#448)', async () => {
  for (const [premier, nuit, jourA, veille, semaine, carnetP, ordre, abriD] of [
    ['2027-08-28', '2027-09-01T02:00:00', 'mer', 'mar', '28 août → 4 septembre 2027', '28 août – 4 septembre 2027', '28,29,30,31,1,2,3,4', 'mercredi 1 septembre'],
    ['2027-12-29', '2028-01-01T02:00:00', 'mar', 'lun', '29 décembre 2027 → 5 janvier 2028', '29 décembre 2027 – 5 janvier 2028', '29,30,31,1,2,3,4,5', 'dimanche 2 janvier']]) {
    const p = await page(); await autreVoyage(p, DECALE(premier)); await faireDate(p, nuit + '+03:00'); /* 2 h sur place, pas à l'heure de la machine (#344) */
    await open(p, { me: 'paul', db: { crew: CREW } }); if (!(await cls(p, '#splash', 'off'))) await enter(p);
    ok(await has(p, '.dseg.on[data-d="' + jourA + '"]'), premier + ' : pas ouvert sur ' + jourA);
    ok(await p.$eval('#cards', e => /Aujourd.hui/.test(e.textContent)), premier + ' : « Aujourd\'hui » absent');
    const num = await p.$$eval('#dayBar [data-d]:not([data-d=""]):not([data-d="top"])', l => l.map(e => (/^\S+ (\d+)/.exec(e.getAttribute('aria-label')) || ['', ''])[1]).join()); ok(num === ordre, 'barre des jours : ' + num);
    await p.$eval('#dayBar [data-d=""]', e => e.click()); await sleep(600);
    ok((await txt(p, '#cards .ovc .ovt small')) === semaine, 'carte semaine : ' + await txt(p, '#cards .ovc .ovt small'));
    /* abri : vent de sud toute la semaine, la nuit de Sarakiniko tombe le mois d'après */
    const t0 = Date.parse(premier + 'T00:00:00Z'), h = Array.from({ length: 192 }, (_, i) => new Date(t0 + i * 36e5).toISOString().slice(0, 13) + ':00');
    p.meteo = { hourly: { time: h, temperature_2m: h.map(() => 20), weather_code: h.map(() => 1), precipitation_probability: h.map(() => 0), wind_speed_10m: h.map(() => 16), wind_direction_10m: h.map(() => 180), wind_gusts_10m: h.map(() => 24) } };
    await p.evaluate(() => { localStorage.removeItem('ion27:met:sarakiniko'); }); await marqueur(p, 'sarakiniko'); await sleep(1500);
    const a = await txt(p, '#shelB'); ok(/Vent exposé prévu cette nuit : 16 nœuds/.test(a) && a.includes(abriD), premier + ', abri : ' + a);
    await p.click('#shX'); await sleep(500);
    await carnet(p); const c = await txt(p, '#infoP'); ok(c.includes(carnetP), 'période du carnet : ' + c.slice(0, 200));
    await p.$eval('#infoP [data-cn="write"]', e => e.click()); await sleep(500);
    ok(await p.$eval('[data-f="carnet"] select[name="day"]', e => e.value) === veille, 'à 2 h, le carnet propose la soirée de la veille');
    if (p.errs.length) throw new Error(premier + ' : ' + p.errs.join(' | ')); await p.ctx.close();
  }
});
T('E454', 'Base renommée par le skipper : la légende et le filtre disent le nouveau nom aussitôt et après réouverture ; l\'ancien nom remis, ils le reprennent (#454)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await enter(p);
  const leg = () => p.$eval('#legend [data-flt="base"] span', e => e.textContent);
  const filtre = async () => { await p.$eval('#legB', e => e.click()); await sleep(200); await p.$eval('#legend [data-flt="base"]', e => e.click()); await sleep(900); const r = [await txt(p, '#fltB'), await p.$$eval('#ov .mk[data-id]', l => l.map(m => m.dataset.id).join())]; await p.$eval('#fltB', e => e.click()); await sleep(600); return r; };
  const nomme = async nom => { await marqueur(p, 'ligia'); await sleep(900); await p.click('#shB [data-edit]'); await sleep(400); await p.$eval('#edF [name="short"]', (e, v) => e.value = v, nom); await p.$eval('#edF .acts .btn:not(.s)', e => e.click()); await sleep(900); await p.click('#shX'); await sleep(500); };
  let r = await filtre(); ok(/Base de Ligia/.test(r[0]) && /ligia/.test(r[1]), 'avant : ' + r);
  await nomme('Ligia (quai B)');
  ok(await leg() === 'Ligia (quai B), la base (1re et dernière nuit)', 'légende après renommage : ' + await leg());
  r = await filtre(); ok(/Base de Ligia \(quai B\)/.test(r[0]) && /ligia/.test(r[1]), 'filtre après renommage : ' + r);
  await p.reload({ waitUntil: 'load' }); await sleep(1500);
  ok(await leg() === 'Ligia (quai B), la base (1re et dernière nuit)', 'légende après réouverture : ' + await leg());
  if (!(await cls(p, '#splash', 'off'))) await enter(p);
  await nomme('Ligia'); ok(await leg() === 'Ligia, la base (1re et dernière nuit)', 'ancien nom remis : ' + await leg());
  return p;
});
T('E4481', 'Voyage sans option longue : ni interrupteur, ni légende ; une escale restée « longue » s\'ouvre sans casser (#448)', async () => {
  for (const vide of ['VOYAGE.roles.longues=[];', 'delete VOYAGE.roles.longues;delete VOYAGE.roles.avantLongues;delete VOYAGE.roles.debutLongue;delete VOYAGE.longue;delete VOYAGE.cadres;delete VOYAGE.roles.premierSoir;', 'garde']) {
    /* « garde » : les étapes longues sont encore là, mais plus aucun jour ne les propose */
    const p = await page(); await autreVoyage(p, vide === 'garde' ? 'VOYAGE.roles.longues=[];delete VOYAGE.longue;' : vide + 'for(const k in LONGD)delete LONGD[k];');
    await open(p, { sk: true, me: 'fran', db: { crew: CREW, prog: { vassiliki: { day: 'long', star: 1 } } } }); await enter(p);
    ok(!(await has(p, '[data-long]')), 'interrupteur encore là'); ok(!/longue/i.test(await txt(p, '#legend')), 'légende : ' + await txt(p, '#legend'));
    for (const d of ['sam', 'jeu', 'ven', 's28']) { await p.$eval('#dayBar [data-d="' + d + '"]', e => e.click()); await sleep(500); ok(!(await has(p, '[data-long]')), d + ' : interrupteur'); }
    ok((await p.$$('#rtG .seg')).length > 5, 'trajets non dessinés');
    await marqueur(p, 'vassiliki'); await sleep(900); ok(/Vassiliki/.test(await txt(p, '#sheet')), 'la fiche de Vassiliki ne s\'ouvre pas');
    if (p.errs.length) throw new Error(vide.slice(0, 40) + ' : ' + p.errs.join(' | ')); await p.ctx.close();
  }
});

T('E450', 'Phrases de la semaine : les mêmes pour l\'Ionienne ; un autre voyage nomme sa base, ses jours et son vent, ou se tait (#450)', async () => {
  const lire = async p => { await enter(p); const leg = await txt(p, '#legend'); await p.$eval('#infoB', e => e.click()); await sleep(400); await p.$eval('#itabs [data-t="meteo"]', e => e.click()); await sleep(500);
    const met = await txt(p, '#meteoP'); await p.evaluate(() => document.querySelector('#infoP').classList.remove('on')); await crew(p, 'polls'); const q = await p.$eval('[data-f="poll"] [name="q"]', e => e.placeholder); return { leg, met, q }; };
  let p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); let r = await lire(p);
  ok(/Ligia, la base \(1re et dernière nuit\)/.test(r.leg) && r.q === 'Ex. Dîner de vendredi', 'Ionienne : ' + r.leg + ' / ' + r.q);
  ok(r.met.includes("commence une semaine avant. En août, comptez sur le Maistro : nord-ouest 10 à 20 nœuds l'après-midi, calme") && r.met.includes("des vagues en mètres. Au-dessus de 1 m, les côtes exposées au nord-ouest (Porto Katsiki, Egremni) sont à éviter l'après-midi."), 'Ionienne, vent : ' + r.met);
  await p.ctx.close();
  /* pendant la croisière : l'autre phrase de vent */
  p = await page(); await faireDate(p, '2027-08-24T10:00:00'); await open(p, { me: 'paul', db: { crew: CREW } }); r = await lire(p);
  ok(r.met.includes('Le Maistro (nord-ouest, 10 à 20 nœuds) se lève vers 12–14 h et tombe au coucher du soleil. On navigue'), 'Ionienne à bord, vent : ' + r.met);
  await p.ctx.close();
  p = await page(); await autreVoyage(p, DECALE('2027-08-22') + 'delete VOYAGE.vent;VOYAGE.roles.base="kioni";'); await open(p, { me: 'paul', db: { crew: CREW } }); r = await lire(p);
  ok(/Kioni, la base/.test(r.leg) && !/Ligia/.test(r.leg) && r.q === 'Ex. Dîner de samedi', 'autre voyage : ' + r.leg + ' / ' + r.q);
  ok(!/dernière nuit/.test(r.leg), 'on ne dort pas à Kioni la première nuit : ' + r.leg);
  ok(!/Maistro|Egremni/.test(r.met) && /commence une semaine avant\./.test(r.met), 'autre voyage, vent : ' + r.met);
  if (p.errs.length) throw new Error(p.errs.join(' | ')); return p;
});

T('E87', 'Petit écran : « Urgences » visible sans défiler, même avec une annonce et la demande de prénom (#101)', async () => {
  let p;
  for (const [w, h, me] of [[320, 568, null], [640, 360, 'paul'], [320, 568, 'paul']]) {
    if (p) await p.ctx.close();
    p = await page({ width: w, height: h, isMobile: true, hasTouch: true });
    await open(p, { me, db: { crew: CREW, news: { a: { t: 'Pensez à l\'assurance annulation', at: Date.now() } } } });
    const r = await p.evaluate(() => { const b = document.getElementById('urgTop'), r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { dessus: e === b, bas: r.bottom, h: innerHeight }; });
    ok(r.dessus && r.bas <= r.h, w + '×' + h + ' : Urgences cachée ' + JSON.stringify(r));
    /* avec le bandeau d'installation (#635), le compte à rebours descend avec lui mais reste au-dessus de l'annonce ;
       à 320 points il est sous le bandeau, couché il s'efface jusqu'à la croix. La croix : il reprend sa place. */
    const d = await p.evaluate(() => { const b = document.getElementById('instBan').getBoundingClientRect(), r = document.getElementById('spCount').getBoundingClientRect(), n = document.getElementById('newsS').getBoundingClientRect();
      return { ban: b.height, bas: r.bottom, haut: r.top, sousBan: b.bottom, sous: n.top }; });
    ok(d.ban > 0 && (w > h || (d.haut >= d.sousBan && d.bas <= d.sous + 1)), w + '×' + h + ' : compte à rebours sous le bandeau ' + JSON.stringify(d));
    await p.$eval('#ibX', e => e.click()); await sleep(200);
    const c = await p.$eval('#spCount', e => { const r = e.getBoundingClientRect(), n = document.getElementById('newsS').getBoundingClientRect(); return { haut: r.top, bas: r.bottom, sous: n.top, t: e.textContent }; });
    ok(c.haut >= 0 && c.bas <= c.sous + 1 && c.bas < 70, w + '×' + h + ' : compte à rebours caché ' + JSON.stringify(c));
  }
  /* « Une remarque sur l'appli ? » reste touchable au pied de l'accueil */
  for (const [w, h] of [[375, 667], [360, 640], [320, 568]]) {
    await p.ctx.close(); p = await page({ width: w, height: h, isMobile: true, hasTouch: true });
    await open(p, { me: 'paul', db: { crew: CREW, news: { a: { t: 'Annonce', at: Date.now() } } } });
    await p.$eval('.spc', e => { e.scrollTop = 9999; }); await sleep(300);
    ok(await p.$eval('#duoH .rem', b => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }), w + '×' + h + ' : « Une remarque » recouvert');
  }
  await shot(p, 'E87');
  await p.click('#urgTop'); await sleep(900);
  ok(await cls(p, '#infoP', 'on') && await p.$eval('#itabs [data-t="urg"]', e => e.classList.contains('on')), 'les urgences ne s\'ouvrent pas');
  return p;
});

T('E88', 'Accueil et « Spots vérifiés » : nuits et milles suivent le programme (#105)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  const nuits = () => p.$eval('#sfig', e => e.textContent.match(/(\d+) nuits? au mouillage/)[1]);
  const milles = () => p.$eval('#checks', e => e.textContent.match(/≈ (\d+) MN sur la semaine/)[1]);
  const carte = () => p.$eval('#cards .ovc .stats', e => e.textContent);
  ok(await nuits() === '5', 'nuits au départ : ' + await nuits());
  const avant = await milles();
  await open(p, { me: 'paul', db: { crew: CREW, prog: { portLeone: { type: 'port' } }, days: { lun: { seq: ['kalamos'] } } } });
  ok(await nuits() === '4', 'nuit passée au port non comptée : ' + await nuits());
  ok(/4 nuits au mouillage/.test(await carte()), 'carte de la semaine : ' + await carte());
  ok(await milles() !== avant, 'milles inchangés : ' + avant);
  ok(!/\{(total|min|max)\}/.test(await txt(p, '#checks')), 'repère non remplacé');
  return p;
});

T('E89', 'Éditeur de journée : le texte dit que le trajet contourne la terre (#106)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await enter(p);
  await p.click('#dayBar .dseg:nth-child(3)'); await sleep(900);
  await p.$eval('#cards [data-eday="dim"]', e => e.click()); await sleep(700);
  const t = await txt(p, '#shB .edh'); ok(/contourne la terre/.test(t) && !/ligne droite/.test(t), t);
  return p;
});

T('E90', 'Recherche d\'idées : le champ reste visible et libre quand la liste défile (#112)', async () => {
  const p = await page({ width: 390, height: 430, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW } });
  await crew(p, 'ideas'); await propo(p, '[data-a2="explore"]'); await sleep(900);
  await p.$eval('#sheet', e => { e.scrollTop = 500; }); await sleep(500);
  const r = await p.evaluate(() => { const i = document.getElementById('xpQ'), a = i.getBoundingClientRect(), libre = [.1, .5, .9].every(f => document.elementFromPoint(a.x + a.width * f, a.y + a.height / 2) === i);
    const boutons = [...document.querySelectorAll('#sheet .px button')].map(b => b.getBoundingClientRect()); return { libre, haut: a.top, chevauche: boutons.some(b => b.bottom > a.top && b.top < a.bottom), defile: document.getElementById('sheet').scrollTop }; });
  ok(r.defile > 100, 'la fiche ne défile pas : ' + r.defile);
  ok(r.libre && r.haut >= 0 && !r.chevauche, 'champ recouvert : ' + JSON.stringify(r));
  await shot(p, 'E90');
  return p;
});

T('E91', 'Étiquettes des fiches et couleurs des « Spots vérifiés » intactes malgré le quiz (#141)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await enter(p);
  await p.$eval('#cards .more[data-open], #cards .more', e => e.click()); await sleep(800);
  await p.evaluate(() => { const d = document.querySelector('#cards .card.st .more'); if (d) d.click(); }); await sleep(800);
  const marge = await p.$eval('#shB .badges .bdg', e => parseFloat(getComputedStyle(e).paddingLeft));
  ok(marge >= 8, 'texte de l\'étiquette collé au bord : ' + marge);
  const couleurs = await p.$$eval('#checks .chk', a => a.map(e => getComputedStyle(e).borderLeftColor));
  ok(couleurs.includes('rgb(47, 168, 110)') && couleurs.includes('rgb(242, 160, 61)'), 'couleurs : ' + [...new Set(couleurs)]);
  return p;
});

T('E92', 'Hors ligne : revenir au programme d\'origine, puis relancer, ne fait pas réapparaître l\'ancienne journée (#171)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW, days: { dim: { t: 'Journée changée' } } } }); await enter(p);
  const editeur = async () => { await p.click('#dayBar .dseg:nth-child(3)'); await sleep(900); await p.$eval('#cards [data-eday="dim"]', e => e.click()); await sleep(700); };
  await editeur(); await p.setOfflineMode(true);
  await p.$eval('#dayF [data-a="dreset"]', e => e.click()); await sleep(900);
  await p.setOfflineMode(false);
  await p.evaluate(() => localStorage.setItem('ion27:cache', '1')); /* à la relance, rien n'est reçu du serveur */
  await p.reload({ waitUntil: 'load' }); await sleep(1800); await enter(p);
  await p.click('#dayBar .dseg:nth-child(3)'); await sleep(900);
  const carte = await p.$eval('#cards [data-eday="dim"]', e => e.closest('.card').textContent);
  ok(!/Journée changée/.test(carte), 'ancienne journée réaffichée à la relance');
  return p;
});

T('E5430', 'Un seul signal de connexion quand elle manque ; bouton principal bleu sombre (#543, #586)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await crew(p, 'bring');
  const css = (sel, k) => p.$eval(sel, (e, k) => getComputedStyle(e)[k], k);
  ok(await css('#crewDot', 'display') === 'none', 'point vert encore affiché');
  const fond = await css('#crB .addf .btn.main', 'backgroundColor'), accent = await p.evaluate(() => { const i = document.createElement('i'); i.style.color = 'var(--fort)'; document.body.append(i); const c = getComputedStyle(i).color; i.remove(); return c; });
  ok(fond === accent, 'action principale pas bleu sombre : ' + fond + ' / ' + accent);
});

T('E5440', '« Retour » et carte : zoom gardé, lien retouché, « Avancer », recherche autour d\'un point, Échap, météo demandée une fois (#213)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  const accueil = () => p.$eval('#splash', e => !e.classList.contains('off')), entrer = async () => { await p.$eval('#goB', e => e.click()); await sleep(900); };
  /* Échap sur l'accueil entre comme le bouton : « retour » ramène à l'accueil */
  ok(await accueil(), 'pas sur l\'accueil'); await p.keyboard.press('Escape'); await sleep(900); ok(!(await accueil()), 'Échap n\'entre pas');
  await p.goBack(); await sleep(900); ok(await accueil(), 'retour après Échap : pas à l\'accueil');
  /* « Avancer » puis « Découvrir » puis « retour » */
  await p.goForward().catch(() => {}); await sleep(900); await entrer(); await p.goBack(); await sleep(900); ok(await accueil(), 'retour après Avancer : sans effet');
  /* le zoom survit à un passage par l'accueil */
  await entrer(); await p.$eval('#zIn', e => e.click()); await sleep(900); const vue = () => p.$eval('#map', e => e.getAttribute('viewBox'));
  const avant = await vue(); await p.$eval('#homeB', e => e.click()); await sleep(500); await entrer(); ok(avant && await vue() === avant, 'cadrage perdu : ' + avant + ' / ' + await vue());
  /* recherche autour d'un point, lieux sur la carte : « retour » la termine et on reste sur la carte */
  await loupe(p); await p.mouse.click(200, 330); await sleep(500); await p.$eval('#placeOk', e => e.click()); await sleep(1500);
  if (await cls(p, '#sheet', 'on')) { await p.$eval('#shX', e => e.click()); await sleep(900); }
  ok(await cls(p, '#xpB', 'on'), 'pas de recherche en cours sur la carte'); await p.goBack(); await sleep(900); ok(!(await cls(p, '#xpB', 'on')) && !(await accueil()), '« retour » ne termine pas la recherche d\'abord');
  /* lien de son voyage retouché : le premier « retour » agit */
  await p.evaluate(() => { location.hash = location.hash + '&x=1'; }); await sleep(900); await p.goBack(); await sleep(900); ok(await accueil(), 'premier retour sans effet après le lien retouché');
  /* la météo d'un lieu n'est demandée qu'une fois */
  await p.evaluate(() => { window.__m = []; const f = window.fetch; window.fetch = (u, o) => { if (/api\.open-meteo\.com\/v1\/forecast/.test(String(u))) window.__m.push(String(u)); return f(u, o); }; localStorage.removeItem('ion27:met:demo'); Object.keys(localStorage).filter(k => k.startsWith('ion27:met:')).forEach(k => localStorage.removeItem(k)); });
  await p.$eval('#goInfo', e => e.click()); await sleep(300); await p.evaluate(() => document.querySelector('#itabs [data-t="meteo"]').click()); await sleep(1200);
  const n = await p.evaluate(() => window.__m.length); ok(n === 1, 'météo demandée ' + n + ' fois');
});

T('E186', 'Hors ligne : une suppression seule est en attente, après réouverture aussi ; rien à la consultation ; refus sans attente qui reste (#186)', async () => {
  const p = await page(); const bring = { b1: { t: 'Enceinte', who: null, at: 1 }, b2: { t: 'Cartes', who: null, at: 2 }, b3: { t: 'Gourde', who: null, at: 3 } };
  await open(p, { me: 'paul', db: { crew: CREW, bring } }); await crew(p, 'bring');
  const point = () => p.$eval('#crewDot', d => d.className), oter = id => p.$eval('[data-a="delB"][data-id="' + id + '"]', e => e.click()).then(() => sleep(500));
  await p.setOfflineMode(true); await sleep(400); ok(!/wait/.test(await point()), 'consultation : ' + await point());
  await oter('b1'); ok(/wait/.test(await point()), 'suppression non annoncée : ' + await point()); await shot(p, 'E186');
  /* fermée puis rouverte sans réseau (la page se charge du serveur d'essai, l'appli se croit hors ligne) */
  await p.setOfflineMode(false); await sleep(500); ok(!/wait/.test(await point()), 'encore en attente au retour du réseau : ' + await point());
  await p.setOfflineMode(true); await oter('b2');
  /* la démo ne garde pas la suppression « en file » : on remet la marque après le retour du réseau (la vraie base : F14) */
  const marque = await p.evaluate(() => localStorage.getItem('ion27:supp:demo')); ok(marque, 'suppression non notée sur le téléphone');
  await p.setOfflineMode(false); await sleep(500);
  const hl = await p.evaluateOnNewDocument(() => Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false, configurable: true }));
  await p.evaluate(m => { Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false, configurable: true }); localStorage.setItem('ion27:supp:demo', m); }, marque);
  await p.reload({ waitUntil: 'load' }); await sleep(2000); ok(/wait/.test(await point()), 'attente oubliée à la réouverture : ' + await point());
  await p.removeScriptToEvaluateOnNewDocument(hl.identifier);
  await p.reload({ waitUntil: 'load' }); await sleep(2000); ok(!/wait/.test(await point()), 'attente restée avec du réseau : ' + await point());
  /* refusée par la base : message d'échec, la ligne revient, aucune attente */
  await enter(p); await crew(p, 'bring'); await p.evaluate(() => localStorage.setItem('ion27:deny', 'apres')); await oter('b3'); await sleep(400);
  ok(/pas été enregistré/.test(await txt(p, '#toast')), 'échec non dit : ' + await txt(p, '#toast')); ok(!/wait/.test(await point()), 'attente restée après le refus : ' + await point());
  ok(await has(p, '[data-a="delB"][data-id="b3"]'), 'ligne non revenue');
  /* une seconde fenêtre suit la marque, et reste juste si la première se ferme avant l'envoi */
  await p.evaluate(() => localStorage.removeItem('ion27:deny'));
  const q = await p.browserContext().newPage(); await q.setViewport(p.viewport()); await q.goto(p.url(), { waitUntil: 'load' }); await sleep(1500);
  await q.setOfflineMode(true); await p.setOfflineMode(true); await oter('b3'); ok(/wait/.test(await q.$eval('#crewDot', d => d.className)), 'seconde fenêtre non prévenue');
  await p.setOfflineMode(false); await q.setOfflineMode(false); await sleep(300); await arrive(q, () => {}); await sleep(300); /* la démo ne redit pas seule à l'autre fenêtre que la base a confirmé */ ok(!/wait/.test(await q.$eval('#crewDot', d => d.className)), 'seconde fenêtre restée en attente'); await q.close();
  return p;
});

T('E93', 'Police : un service qui ne répond pas ne retarde pas l\'ouverture (#173)', async () => {
  const p = await page(); const suspendues = [];
  p.removeAllListeners('request');
  p.on('request', r => { const u = r.url(); if (u.startsWith(BASE)) return r.continue(); if (/fonts\.googleapis/.test(u)) return suspendues.push(r); r.abort(); });
  const t0 = Date.now(); await p.goto(BASE + '/index.html?local#k=demo', { waitUntil: 'domcontentloaded', timeout: 8000 });
  await p.waitForSelector('#sfig:not(:empty)', { timeout: 5000 });
  ok(suspendues.length > 0, 'la police n\'est pas demandée');
  ok(Date.now() - t0 < 5000, 'ouverture en ' + (Date.now() - t0) + ' ms');
  for (const r of suspendues) r.abort().catch(() => {});
  return p;
});

/* ---------- sprint écrans (2.3.0) ---------- */
const NARROW = { width: 360, height: 640, isMobile: true, hasTouch: true };
const J = Date.now();
const DBE = () => ({ crew: CREW, days: {}, prog: {}, docs: { v: { cat: 'taxi', who: '', t: 'Taxi', by: 'lea', at: J - 9e6 } }, polls: { p1: { q: 'Dîner ?', opts: ['A', 'B'], votes: {}, by: 'lea', at: J - 9e6, closed: false } }, ideas: {}, notes: {} });
const fiche = async (p, id) => { await p.evaluate(id => [...document.querySelectorAll('#cards [data-open]')].find(e => e.dataset.open === id).click(), id); await sleep(700); };
const topOf = p => p.evaluate(() => { const t = document.querySelector('#cards').getBoundingClientRect().top, c = [...document.querySelectorAll('#cards .card')].find(e => e.getBoundingClientRect().bottom > t + 60); return [c.getAttribute('aria-label'), Math.round(c.getBoundingClientRect().top - t)]; });
T('E100', 'Fiche : Google Maps ouvre la fiche d\'un lieu vérifié, sinon le point ; sans réseau, on le dit (#102, #234)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: DBE() }); await enter(p); await p.click('#dayBar [data-d="mar"]'); await sleep(700);
  for (const id of ['kioni', 'kioniMills']) {
    await fiche(p, id); const h = await p.$eval('#shB a.gml', e => e.href);
    /* kioni est dans la liste vérifiée ; les moulins n'y sont pas : la position seule */
    ok((id === 'kioni' ? /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=Kioni%2C%20Ithaque$/ : /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=38\.\d+,20\.\d+$/).test(h), id + ' : ' + h);
    ok((await txt(p, '#shB a.gml')).includes(id === 'kioni' ? 'Fiche Google Maps' : 'Voir dans Google Maps'), id + ' : libellé');
    await p.setOfflineMode(true); await sleep(300); ok(!(await has(p, '#shB a.gml')) && /il faut du réseau/.test(await txt(p, '#shB .gml')), id + ' : lien resté hors ligne');
    await p.setOfflineMode(false); await sleep(300); ok(await has(p, '#shB a.gml') && await p.$eval('#shB a.gml', e => e.href) === h, id + ' : pas le même lien au retour du réseau'); await p.click('#shX'); await sleep(500);
  }
  return p;
});
T('E101', 'Un seul bouton « Proposer » dans Idées ; météo : le tableau avant les liens (#144)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: DBE() }); await enter(p); await crew(p, 'ideas');
  ok((await p.$$eval('#crB button', l => l.filter(e => /propos|cherch|placer/i.test(e.textContent)).length)) === 1, 'plus d\'un bouton pour proposer');
  /* « Proposer » ouvre l'écran unique (#647) : recherche, écrire, montrer sur la carte ; l'escale se choisit dans la fiche */
  const lance = async s => { await crew(p, 'ideas'); await p.click('#crB [data-propo]'); await sleep(500); ok(/Proposer un lieu/.test(await txt(p, '#shB')) && await has(p, '#xpQ'), 'écran unique'); if (s === '[data-xn]') await shot(p, 'E101'); if (s) await p.$eval('#shB ' + s, e => e.click()); await sleep(700); };
  await lance('[data-xn]'); ok(/Proposer une idée/.test(await txt(p, '#shB')), 'idée');
  await p.$eval('#ideaF [name="stop"][value="nuit"]', e => e.click()); ok(/Proposer une escale/.test(await txt(p, '#shB')), 'escale'); await p.click('#shX'); await sleep(400);
  await lance('[data-xmap]'); ok(await cls(p, '#placeB', 'on'), 'placer sur la carte'); await p.click('#placeX'); await sleep(600); ok(await has(p, '#xpQ'), 'annuler ne rend pas l\'écran'); await p.click('#shX'); await sleep(400);
  await crew(p, 'ideas'); ok(!(await cls(p, '#sheet', 'on')), 'écran resté ouvert'); await hors(p, '#crX'); await sleep(400);
  await hors(p, '#infoB'); await sleep(400); await p.$eval('#itabs [data-t="meteo"]', e => e.click()); await sleep(1200);
  ok(await p.evaluate(() => !!(document.querySelector('#metB').compareDocumentPosition(document.querySelector('#meteoP .extl')) & 4)), 'liens avant le tableau');
  return p;
});
T('E102', 'Notes d\'équipage : écrire, lire avec le prénom, corriger, retirer, hors ligne, visiteur (#144)', async () => {
  const p = await page(); const db = DBE(); db.notes = { lea_kioni: { s: 'kioni', by: 'lea', t: 'La taverne du bout', at: J }, faux: { s: 'kioni', by: 'lea', t: 'Mauvais identifiant', at: J } };
  await open(p, { me: 'paul', db }); await enter(p); await p.click('#dayBar [data-d="mar"]'); await sleep(700); await fiche(p, 'kioni');
  ok(/Léa\s*La taverne du bout/.test(await txt(p, '#notesB')) && !/Mauvais/.test(await txt(p, '#notesB')), 'note de Léa : ' + await txt(p, '#notesB'));
  const ecrit = async t => { await p.$eval('#notesB [data-note]', e => e.click()); await sleep(400); await p.$eval('#noteF textarea', e => e.value = ''); if (t) await p.type('#noteF textarea', t); };
  await ecrit('Arriver tôt');
  await arrive(p, db => { db.notes.lea_kioni.t = 'La taverne du port'; db.prog = { kioni: { name: 'Kioni' } }; }); ok((await p.$eval('#noteF textarea', e => e.value)) === 'Arriver tôt', 'saisie effacée par une donnée reçue');
  await p.click('#noteF .acts .btn:not(.s)'); await sleep(500);
  ok(/Paul\s*Arriver tôt/.test(await txt(p, '#notesB')) && /taverne du port/.test(await txt(p, '#notesB')), 'note de Paul'); await p.$eval('#notesB', e => e.scrollIntoView()); await shot(p, 'E102');
  const y = await p.$eval('#sheet', e => e.scrollTop); await arrive(p, db => { db.notes.lea_kioni.t = 'Deux tavernes'; }); ok(/Deux tavernes/.test(await txt(p, '#notesB')), 'mise à jour'); ok(Math.abs(await p.$eval('#sheet', e => e.scrollTop) - y) < 3, 'la fiche a sauté');
  await ecrit('Arriver avant midi'); await p.click('#noteF .acts .btn:not(.s)'); await sleep(400);
  ok(/avant midi/.test(await txt(p, '#notesB')) && !/tôt/.test(await txt(p, '#notesB')), 'correction');
  await p.setOfflineMode(true); await ecrit('Écrit au large'); await p.click('#noteF .acts .btn:not(.s)'); await sleep(400); ok(/partira au retour du réseau/.test(await txt(p, '#notesB')), 'attente non dite'); await p.setOfflineMode(false); await sleep(300); await arrive(p, () => {}); /* Firebase confirme l'envoi */
  /* corrigée sur un autre téléphone : le formulaire part de la dernière version ; retirée ailleurs : il est vide */
  const champ = async () => { await p.$eval('#notesB [data-note]', e => e.click()); await sleep(300); const v = await p.$eval('#noteF textarea', e => e.value); await p.click('#noteF [data-note-x]'); await sleep(300); return v; };
  await arrive(p, db => { db.notes.paul_kioni.t = 'Corrigé ailleurs'; }); ok((await champ()) === 'Corrigé ailleurs', 'ancien texte proposé : ' + await champ());
  await arrive(p, db => { delete db.notes.paul_kioni; }); ok((await champ()) === '', 'note retirée ailleurs, texte proposé');
  /* refusée par la base : première note ou correction, mon texte est proposé à nouveau, à moi seul */
  const refuse = async t => { await p.evaluate(() => localStorage.setItem('ion27:deny', '1')); await ecrit(t); await p.click('#noteF .acts .btn:not(.s)'); await sleep(500); await p.evaluate(() => localStorage.removeItem('ion27:deny')); };
  await refuse('Premier essai'); ok((await champ()) === 'Premier essai', 'note refusée perdue');
  const ouvre = async qui => { await crew(p, 'crew'); await p.$eval('#crB [data-a="who"]', e => e.click()); await sleep(300); await quiEs(p, qui); await hors(p, '#crX'); await sleep(400); await fiche(p, 'kioni'); };
  await p.click('#shX'); await sleep(400); await arrive(p, db => { delete db.notes.lea_kioni; }); await ouvre('lea'); ok((await champ()) === '', 'texte d\'un autre proposé'); await p.click('#shX'); await sleep(400); await ouvre('paul');
  await ecrit('Version 1'); await p.click('#noteF .acts .btn:not(.s)'); await sleep(400); await refuse('Version 2'); ok(/Version 1/.test(await txt(p, '#notesB')) && (await champ()) === 'Version 2', 'correction refusée perdue');
  await ecrit(''); await p.click('#noteF .acts .btn:not(.s)'); await sleep(400);
  ok(!/Paul/.test(await txt(p, '#notesB')) && /Écrire une note/.test(await txt(p, '#notesB')), 'note vide : pas retirée');
  await open(p, { hash: 'v=vitrine', db: null }); await enter(p); await p.click('#dayBar [data-d="mar"]'); await sleep(700); await fiche(p, 'kioni'); ok(!(await has(p, '#notesB')), 'notes chez le visiteur');
  return p;
});
T('E103', 'Programme en liste : choix gardé, titres de jour, place gardée, carte cadrée (#109)', async () => {
  for (const vp of [NARROW, MOB]) {
    const p = await page(vp); await open(p, { me: 'paul', db: DBE() }); await enter(p);
    ok(/Liste/.test(await txt(p, '#vueB')) && !(await cls(p, '#app', 'liste')), 'première ouverture : pas sur la carte');
    await p.click('#vueB'); await sleep(500); await shot(p, 'E103-' + vp.width);
    ok((await p.$$eval('#cards .dh', l => l.map(e => e.textContent).join())).startsWith('Samedi 21 août,Dimanche 22 août,Lundi 23 août'), 'titres : ' + await p.$$eval('#cards .dh', l => l.map(e => e.textContent).join()));
    ok(await vis(p, '#dayBar'), 'barre des jours'); await noOverflow(p, 'liste');
    await p.$eval('#cards', e => { e.scrollTop = 1500; }); await sleep(200); const a = await topOf(p);
    await arrive(p, db => { db.prog = { skorpios: { pitch: 'Changé par un autre' } }; }); ok(a.join() === (await topOf(p)).join(), 'la liste a sauté : ' + a + ' / ' + await topOf(p));
    await p.evaluate(n => document.querySelector('#cards .card[aria-label="' + n + '"] .more').click(), a[0]); await sleep(700); ok((await txt(p, '#shT')) === a[0], 'fiche ouverte'); await p.click('#shX'); await sleep(500);
    ok(a.join() === (await topOf(p)).join(), 'place perdue après la fiche'); await hors(p, '#homeB'); await sleep(400); await enter(p); ok(a.join() === (await topOf(p)).join(), 'place perdue après l\'accueil');
    await p.click('#vueB'); await sleep(900); ok((await p.$eval('#cards .card.act', e => e.getAttribute('aria-label'))) === a[0], 'carte pas cadrée sur la fiche lue');
    ok(await p.evaluate(() => { const r = document.querySelector('#cards .card.act').getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - innerWidth / 2) < 6; }), 'fiche pas centrée');
    await p.click('#vueB'); await sleep(500); ok(a.join() === (await topOf(p)).join(), 'retour en liste ailleurs : ' + a + ' / ' + await topOf(p));
    await p.$eval('#cards', e => { e.scrollTop = 1e6; }); await sleep(200); ok(await p.evaluate(() => { const l = document.querySelectorAll('#cards .more'), r = l[l.length - 1].getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === l[l.length - 1]; }), 'dernier « Fiche » couvert');
    /* l'escale lue est retirée par un autre : la suivante prend sa place, la liste ne remonte pas */
    await p.$eval('#cards', e => { e.scrollTop = 1500; }); await sleep(200); const lue = await topOf(p); await arrive(p, (db, n) => { db.prog = { skorpios: { pitch: 'x' }, grotte: { pitch: 'x' } }; const id = [...document.querySelectorAll('#cards .card')].find(e => e.getAttribute('aria-label') === n).querySelector('[data-open]').dataset.open; db.prog[id] = { _del: true }; }, lue[0]); await sleep(300);
    ok((await topOf(p))[0] !== lue[0] && (await p.$eval('#cards', e => e.scrollTop)) > 600, 'liste remontée en haut');
    await p.click('#dayBar [data-d="lun"]'); await sleep(500); ok(!(await has(p, '#cards .dh')) && (await p.$eval('#cards', e => e.scrollTop)) < 5, 'vue du jour');
    await p.$eval('#dayBar [data-d="top"]', e => e.click()); await sleep(500); ok(/incontournables/i.test(await txt(p, '#cards .ovc')), 'top en liste');
    await p.reload({ waitUntil: 'load' }); await sleep(1500); await enter(p); ok(await cls(p, '#app', 'liste'), 'choix oublié');
    await p.setViewport(DESK); await sleep(500); ok(!(await cls(p, '#app', 'liste')) && !(await vis(p, '#vueB')), 'grand écran changé');
    ok(!p.errs.length, p.errs.join(' | ')); await p.ctx.close();
  }
});
T('E333', 'Placer un point : épingle visible, déplaçable, puis « Placer ici » ; annuler, double toucher et zoom ne la déplacent pas (#333)', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, ideas: { t1: { t: 'Taverne', cat: 'resto', la: 38.63, lo: 20.69, near: '', day: '', stop: '', likes: {}, nons: {}, by: 'lea', at: 1 } } } }); await enter(p);
  await p.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true }); await sleep(600);
  const lire = () => p.evaluate(() => { const i = JSON.parse(localStorage.getItem('ion27db:demo')).ideas.t1; return [i.la, i.lo]; });
  /* la pointe de l'épingle, à l'écran */
  const pointe = () => p.$eval('#ov .plpin path', e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.bottom }; });
  const placer = async () => { await crew(p, 'ideas'); await p.$eval('#crB [data-a="showIdea"][data-id="t1"]', e => e.click()); await sleep(900);
    await p.$eval('#shB [data-a="editIdea"]', e => e.click()); await sleep(500); await p.$eval('#shB [data-a="ideaPlace"]', e => e.click()); await sleep(1200); };
  await placer();
  ok(await has(p, '#ov .plpin') && !(await p.$eval('#placeOk', e => e.disabled)), 'pas d’épingle sur la position actuelle');
  for (const s of ['#dock', '#ideaB', '#propB']) ok(!(await vis(p, s)), s + ' encore visible');
  for (const s of ['#placeOk', '#placeX']) ok(await p.$eval(s, e => { const r = e.getBoundingClientRect(); return r.height >= 44 && r.bottom <= innerHeight && r.right <= innerWidth && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e; }), s + ' petit ou couvert');
  await noOverflow(p, 'Placement'); await shot(p, 'E333-epingle');
  const a = await pointe();
  /* toucher ailleurs déplace l'épingle sans rouvrir le formulaire ; « Annuler » garde l'ancienne position */
  await p.mouse.click(a.x + 60, a.y - 80); await sleep(600);
  const b = await pointe(); ok(Math.abs(b.x - a.x - 60) < 3 && Math.abs(b.y - a.y + 80) < 3 && !(await cls(p, '#sheet', 'on')), 'toucher : l’épingle n’a pas suivi');
  /* double toucher sur l'épingle : elle ne reprend pas le point d'un toucher ancien */
  await p.mouse.click(b.x, b.y - 28, { count: 2 }); await sleep(900);
  await p.click('#zFit'); await sleep(900);
  const b2 = await pointe();
  await p.mouse.click(b2.x, b2.y - 28, { count: 2 }); await sleep(900);
  await p.click('#placeOk'); await sleep(700);
  ok(/Position choisie/.test(await txt(p, '#ideaF')), 'double toucher sur l’épingle : elle est revenue en arrière');
  await p.click('#shX'); await sleep(500);
  await placer();
  await p.mouse.click(180, 200); await sleep(600);
  await p.click('#placeX'); await sleep(600);
  ok(await cls(p, '#sheet', 'on') && (await lire()).join() === '38.63,20.69', 'annuler a changé la position');
  await p.click('#shX'); await sleep(500);
  /* toucher l'épingle sans glisser, double toucher et zoom : le point reste le même */
  await placer();
  const c = await pointe();
  await p.mouse.click(c.x, c.y - 28); await sleep(600);
  await p.mouse.click(60, 200, { count: 2 }); await sleep(600);
  await p.$eval('#zIn', b => b.click()); await sleep(400);
  await p.click('#placeOk'); await sleep(700);
  ok(/Position enregistrée/.test(await txt(p, '#ideaF')), 'le point a bougé tout seul');
  ok(await p.$eval('#ideaF [data-a="ideaPlace"]', e => { const r = e.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }), 'ligne Position hors écran');
  await p.click('#shX'); await sleep(500);
  /* glisser l'épingle, puis « Placer ici » : la saisie revient, la position change à l'enregistrement */
  await placer();
  const d = await pointe();
  await p.mouse.move(d.x, d.y - 28); await p.mouse.down(); await p.mouse.move(d.x + 50, d.y - 68, { steps: 8 }); await p.mouse.up(); await sleep(500);
  const e = await pointe(); ok(Math.abs(e.x - d.x - 50) < 4 && Math.abs(e.y - d.y + 40) < 4, 'l’épingle ne se glisse pas');
  await p.click('#placeOk'); await sleep(700);
  ok(/Position choisie/.test(await txt(p, '#ideaF')), 'position pas reprise');
  await p.$eval('#ideaF .acts .btn:not(.s)', x => x.click()); await sleep(1200);
  const [la, lo] = await lire(); ok(la > 38.63 && lo > 20.69, 'position non enregistrée : ' + la + ' ' + lo);
  await p.click('#shX'); await sleep(600);
  /* idée neuve : près d'une escale, l'épingle attend un geste ; sans escale, pas d'épingle avant de toucher */
  await crew(p, 'ideas'); await propo(p, '[data-a="newIdea"]'); await sleep(600);
  await p.select('#ideaF [name="near"]', 'kioni'); await p.$eval('#shB [data-a="ideaPlace"]', x => x.click()); await sleep(1200);
  ok(await has(p, '#ov .plpin') && await p.$eval('#placeOk', x => x.disabled), 'épingle proposée validable sans geste');
  await p.click('#placeX'); await sleep(500);
  await p.select('#ideaF [name="near"]', ''); await p.$eval('#shB [data-a="ideaPlace"]', x => x.click()); await sleep(900);
  ok(!(await has(p, '#ov .plpin')) && await p.$eval('#placeOk', x => x.disabled), 'épingle sans position ni escale');
  await p.mouse.click(150, 250); await sleep(600);
  ok(await has(p, '#ov .plpin') && !(await p.$eval('#placeOk', x => x.disabled)), 'le premier toucher ne pose pas l’épingle');
  return p;
});
T('E104', 'Liste : placer une idée passe par la carte puis revient ; en croisière, le jour en cours (#109)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: DBE() }); await enter(p); await p.click('#vueB'); await sleep(400);
  await p.$eval('#cards', e => { e.scrollTop = 1200; }); await sleep(200); const a = await topOf(p);
  const placer = async () => { await crew(p, 'ideas'); await p.click('#crB [data-propo]'); await sleep(200); await p.$eval('#shB [data-xmap]', e => e.click()); await sleep(600); ok(!(await cls(p, '#app', 'liste')) && await cls(p, '#placeB', 'on'), 'carte pas montrée'); };
  await placer(); await p.click('#placeX'); await sleep(600); await p.click('#shX'); await sleep(500); ok(await cls(p, '#app', 'liste') && a.join() === (await topOf(p)).join(), 'annuler : liste ou place perdue');
  await placer(); await p.mouse.click(150, 300); await sleep(500); await p.click('#placeOk'); await sleep(600); ok(await has(p, '#ideaF') && await cls(p, '#app', 'liste'), 'formulaire ou liste absente'); await p.click('#shX'); await sleep(500);
  ok(a.join() === (await topOf(p)).join(), 'place perdue');
  const q = await page(); await q.evaluateOnNewDocument(() => { const D = Date, t = new D(2027, 7, 24, 10).getTime() - D.now(); window.Date = class extends D { constructor(...x) { x.length ? super(...x) : super(D.now() + t); } static now() { return D.now() + t; } }; });
  await open(q, { me: 'paul', db: DBE() }); await enter(q); ok(/Mardi 24 août/i.test(await txt(q, '#cards .ovc')), 'pas ouvert sur le jour en cours'); await q.ctx.close();
  return p;
});
T('E412', 'Accueil : les rubriques tiennent en colonnes, des petits aux grands téléphones (#412, #538)', async () => {
  const db = DBE(); db.polls = Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['v' + i, { q: 'Vote ' + i, opts: ['A', 'B'], votes: {}, by: 'lea', at: Date.now(), closed: false }]));
  const p = await page({ width: 430, height: 915, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db, query: '?local&phase=prep' });
  /* le bouton « Me préparer » et ses lignes : entiers et touchables sur 44 points, des petits aux grands téléphones */
  const etat = () => p.evaluate(sel => { const l = [...document.querySelectorAll(sel)];
    return { n: l.length, dehors: l.filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || e.scrollWidth > e.clientWidth + 1; }).map(e => e.textContent).join(),
      petites: l.filter(e => e.getBoundingClientRect().height < 44).map(e => e.textContent).join() }; }, p.cible);
  const verifier = async quoi => { for (const w of [320, 360, 375, 384, 412, 430]) { await p.setViewport({ width: w, height: 800, isMobile: true, hasTouch: true }); await sleep(250); const e = await etat();
    ok(e.n && !e.dehors && !e.petites, quoi + ' à ' + w + ' : ' + JSON.stringify(e)); } };
  ok((await txt(p, '#todoH .prep .cnt')) === '12', 'douze votes attendus : ' + await txt(p, '#todoH'));
  p.cible = '#todoH button.prep'; await verifier('accueil');
  await p.setViewport({ width: 320, height: 800, isMobile: true, hasTouch: true }); await sleep(250); await shot(p, 'E412-320');
  await p.click('#todoH [data-todo="prep"]'); await sleep(600); ok(/12 votes à donner/.test(await txt(p, '#rubB')), 'votes dans la liste');
  p.cible = '#rubB button'; await verifier('liste');
  await p.addStyleTag({ content: '#rubB button{letter-spacing:1.5px!important;font-size:18px!important}' }); await verifier('police large et agrandie');
  /* peu de pastilles ou beaucoup : la même forme (#420) */
  const forme = () => p.$eval('#todoH .prep', e => { const r = e.getBoundingClientRect(); return [r.left, r.width, r.height].map(Math.round).join(); });
  await p.setViewport({ width: 430, height: 915, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db, query: '?local&phase=prep' }); const beaucoup = await forme();
  await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=prep' }); ok(await forme() === beaucoup, 'forme du bouton changée avec le nombre : ' + beaucoup + ' / ' + await forme());
  return p;
});
T('E105', 'Accueil : le quiz ou une idée en grand, votes et sac en pastilles, rien sur les vols (#143, #280)', async () => {
  const p = await page(NARROW); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' });
  /* $eval : après la croisière, l'accueil des voyages passés masque ce bouton, comme il masquait les rubriques */
  const L = async () => { await p.$eval('#todoH [data-todo="prep"]', e => e.click()); await sleep(400); const l = await p.$$eval('#rubB [data-rub]', a => a.map(e => e.dataset.rub).join()); await p.$eval('#rubX', e => e.click()); await sleep(600); return l; };
  const RUB = 'vols,bateau,crew,votes,sac,abord,secu';
  ok((await L()) === RUB, 'rubriques : ' + await L()); await shot(p, 'E105');
  ok(await p.evaluate(() => { const b = [...document.querySelectorAll('#urgTop')].find(e => e.offsetParent || getComputedStyle(e).position === 'fixed' && getComputedStyle(e).display !== 'none'), r = b && b.getBoundingClientRect(); return !!r && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; }), '« Urgences » hors de l\'écran');
  /* la zone qui répond au doigt fait 44 points, même quand le dessin du bouton est plus bas (#280) */
  const petites = sel => p.$$eval(sel, l => l.filter(e => e.offsetParent).filter(e => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return ![-21.5, 21.5].every(d => e.contains(document.elementFromPoint(x, y + d))); }).map(e => e.id || e.textContent.trim()).join());
  ok(!(await petites('#todoH button, #splash .sbt > button')), 'cible de moins de 44 points : ' + await petites('#todoH button, #splash .sbt > button'));
  ok(await p.$eval('#todoH', e => e.getBoundingClientRect().height <= 110), 'accueil trop chargé');
  await rub(p, 'quiz'); await p.$eval('#rubB [data-page="jeux"]', e => e.click()); await sleep(600); ok(/Le grand quiz/.test(await txt(p, '#crB h2')), 'quiz');
  /* « retour » du téléphone : la liste des jeux, puis l'accueil */
  await p.goBack(); await sleep(700); await p.goBack(); await sleep(900); ok(!(await cls(p, '#crewP', 'on')) && !(await cls(p, '#splash', 'off')), 'retour : pas revenu à l\'accueil');
  /* les vols se notent toujours dans Résas & infos (#280) */
  await crew(p, 'docs'); await docNew(p); await p.select('#crB form[data-f="doc"] [name="cat"]', 'vol'); await p.type('#crB form[data-f="doc"] [name="t"]', 'Vol aller'); await p.click('#crB form[data-f="doc"] .acts .btn:not(.s)'); await sleep(500); ok(/Vol aller/.test(await txt(p, '#crB .docs')), 'vol pas noté'); await hors(p, '#crX'); await sleep(500); await p.$eval('#goAcc', e => e.click()); await sleep(600);
  await rub(p, 'votes'); await sleep(500); ok(/Les votes/.test(await txt(p, '#crB h2')), 'votes'); await hors(p, '#crX'); await sleep(500);
  await rub(p, 'sac'); await sleep(500); await p.click('#rubB [data-page="sac"]'); await sleep(500); ok(await cls(p, '#infoP', 'on') && await cls(p, '#itabs [data-t="sac"], #infoP .crs [data-t="sac"]', 'on'), 'sac'); await hors(p, '#inX'); await sleep(500); await p.click('#rubX'); await sleep(500); await p.click('#rubX'); await sleep(600);
  /* depuis le barème de #410, tout raté laisse des points à prendre : le quiz reste proposé */
  const toutes = v => Object.fromEntries(QUIZ.flatMap(x => x.quiz.map(q => [x.id + '_' + q.id, v])));
  const rate = DBE(); rate.quiz = { paul: { a: toutes(1) } };
  await open(p, { me: 'paul', db: rate, query: '?local&phase=prep' }); const aJouer = async () => { await rub(p, 'quiz'); const t = await txt(p, '#rubB'); await p.$eval('#goAcc', e => e.click()); await sleep(600); return /à toi de jouer/.test(t); };
  ok((await L()) === RUB && await aJouer(), 'quiz tout raté : ' + await L());
  /* tous les points pris : « Jeux » reste, sans « à toi de jouer » ; sans vote en attente, « Idées » ouvre les idées */
  const fini = DBE(); fini.quiz = { paul: { a: toutes(150) } }; fini.polls = {};
  await open(p, { me: 'paul', db: fini, query: '?local&phase=prep' }); ok((await L()) === RUB.replace('votes', 'idee') && !(await aJouer()), 'quiz fini : ' + await L());
  await rub(p, 'idee'); await sleep(600); ok(await cls(p, '#crewP', 'on') && (await has(p, '#crB [data-propo]')), 'onglet Idées pas ouvert'); await hors(p, '#crX'); await sleep(400);
  const db = DBE(); db.docs.x = { cat: 'vol', who: 'lea', t: 'Vol', by: 'lea', at: J };
  await open(p, { sk: true, me: 'fran', db, query: '?local&phase=prep' }); await p.click('#todoH [data-todo="prep"]'); await sleep(600); ok(!/Vol aller/.test(await txt(p, '#rubB')) && (await has(p, '#rubB [data-rub="vols"]')), 'skipper : ' + await txt(p, '#rubB')); await p.click('#rubX'); await sleep(600);
  /* « Proposer » se replie quand on ferme le panneau ; téléphone couché : « Recentrer » reste touchable */
  await enter(p); await crew(p, 'ideas'); await p.click('#crB [data-propo]'); await sleep(400); await p.click('#shX'); await sleep(400); await crew(p, 'ideas'); ok(!(await cls(p, '#sheet', 'on')), 'écran « Proposer » resté ouvert'); await hors(p, '#crX'); await sleep(300);
  await p.setViewport({ width: 740, height: 360, isMobile: true, hasTouch: true }); await sleep(400); ok(await p.evaluate(() => { const b = document.getElementById('zFit'), r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.left + 22, r.top + 22)); }), 'couché : Recentrer caché'); await p.setViewport(NARROW);
  /* les deux grands boutons, la barre du bas, les pastilles et la version tiennent sur 360 et 320 points (#479) */
  for (const [w, h] of [[360, 756], [341, 700], [320, 568]]) {
    await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' });
    await p.$eval('#spVer', e => { e.textContent = 'v10.10.10 recette · 26/12 00:25'; });
    const m = await p.evaluate(() => { const r = e => e.getBoundingClientRect(), v = document.getElementById('spVer'), l = [...document.querySelectorAll('#splash .sbt > button, #accB > button')].filter(e => e.offsetParent);
      return { petits: l.filter(e => r(e).height < 42 || r(e).bottom > innerHeight).map(e => e.id), ordre: l.map(e => e.id).join(), coupe: l.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.id), nom: document.querySelector('#goVoyB span').textContent, ver: r(v).right <= innerWidth && r(v).bottom <= r(document.getElementById('accB')).top + 1, pas: document.getElementById('todoH').offsetHeight }; });
    ok(!m.petits.length && m.ordre === 'goB,goAcc,goVoyB,goJeux,goPlus' && !m.coupe.length && m.nom === 'Mes voyages' && m.ver && m.pas <= 110, w + ' : accueil pas rangé ' + JSON.stringify(m));
  }
  for (const [f, l] of [['trip', 'abord,secu,crew,bateau,vols,idee,sac'], ['after', 'abord,crew,vols,bateau,idee,secu,sac']]) { await open(p, { me: 'paul', db: DBE(), query: '?local&phase=' + f }); ok((await L()) === l, f + ' : ' + await L()); }
  await open(p, { hash: 'v=vitrine', db: null, query: '?local&phase=prep' }); ok((await L()) === 'vols,bateau,sac,abord,secu', 'visiteur : ' + await L());
  /* le bonjour et l'annonce en haut, les pastilles en bas près des boutons (#280) */
  await p.setViewport(MOB); const hn = DBE(); hn.news = { a: { t: 'Rendez-vous à la marina.', by: 'skipper', at: J } }; await open(p, { me: 'paul', db: hn, query: '?local&phase=prep' });
  ok(await p.evaluate(() => { const t = s => document.querySelector(s).getBoundingClientRect(); return t('#newsS').bottom < innerHeight / 2 && t('#todoH').top > innerHeight / 2; }), 'annonce pas en haut, ou pastilles pas en bas');
  /* date et titre en haut, sommaire et boutons dessous, sans grand vide sous le crédit (#280, #538) */
  await p.setViewport({ width: 360, height: 765, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' });
  const z = await p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return { sous: getComputedStyle(document.querySelector('#splash h1+p')).display, titre: r('#splash h1').bottom, pas: r('#todoH').top, vide: r('#accB').top - r('#spCred').bottom }; });
  ok(z.sous === 'none' && z.titre < 765 / 2 && z.pas >= z.titre && z.vide <= 20, 'zones : ' + JSON.stringify(z));
  /* sans pastilles ni paragraphe : la ligne de chiffres, sous la date, ne colle pas au titre ; « non relié » reste en haut */
  await p.setViewport(MOB); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=trip' });
  const ec = await p.evaluate(() => { const f = document.getElementById('sfig'); if (!f.offsetParent) return 99; return document.querySelector('#splash h1').getBoundingClientRect().top - f.getBoundingClientRect().bottom; });
  ok(ec >= 6, 'chiffres collés au titre : ' + ec);
  const lh = await p.evaluate(() => { const l = document.getElementById('lienH'); l.innerHTML = '<p>Tu n\'es pas relié à l\'équipage.</p>'; return l.getBoundingClientRect().top; }); ok(lh < 140, '« non relié » pas en haut : ' + lh);
  /* avec une annonce, sur un téléphone courant et un grand écran : « Urgences » et « Découvrir » entiers à l'écran */
  for (const vp of [MOB, DESK]) { await p.setViewport(vp); const n = DBE(); n.news = { a: { t: 'Assurance voyage à prendre avant le 15 mars, pensez à vérifier que votre carte bancaire ne la donne pas déjà.', by: 'skipper', at: J } }; await open(p, { me: 'paul', db: n, query: '?local&phase=prep' }); await shot(p, 'E105-' + vp.width);
    const bas = await p.evaluate(() => ['#urgTop', '#splash .cta'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.height > 20 && r.top >= 0 && r.bottom <= innerHeight; })); ok(bas.every(Boolean), vp.width + ' : hors de l\'écran ' + bas); }
  return p;
});
T('E320', 'Accueil : une ligne « milles · nuits au mouillage » sous la date, qui cède à une annonce (#320)', async () => {
  const p = await page();
  const ligne = () => p.evaluate(() => { const s = document.getElementById('sfig'), r = s.getBoundingClientRect(), d = document.querySelector('#newsS~.kick').getBoundingClientRect(), b = document.querySelector('#goB').getBoundingClientRect();
    return { vue: !!s.offsetParent && r.height > 0, texte: s.textContent, sousDate: r.top >= d.bottom, uneLigne: r.height < 30, bouton: b.bottom <= innerHeight, touchable: !!s.querySelector('a,button') || getComputedStyle(s).cursor === 'pointer' }; });
  /* équipier avec des pastilles, sur petit et grand écran : avant, les blocs disparaissaient */
  for (const vp of [{ width: 360, height: 640, isMobile: true, hasTouch: true }, MOB, DESK]) {
    await p.setViewport(vp); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' });
    ok(await has(p, '#todoH button'), 'pastilles absentes');
    const m = await ligne(); ok(m.vue && /^≈ \d+ milles · \d+ nuits au mouillage$/.test(m.texte) && m.sousDate && m.uneLigne && m.bouton && !m.touchable, vp.width + ' : ' + JSON.stringify(m));
  }
  /* elle suit le programme : une journée raccourcie change les milles */
  const avant = (await ligne()).texte; await open(p, { me: 'paul', db: { ...DBE(), days: { lun: { seq: ['kalamos'] } } }, query: '?local&phase=prep' });
  ok((await ligne()).texte !== avant, 'ligne inchangée : ' + avant);
  /* annonce non lue, ou téléphone couché : la ligne s'efface */
  const n = DBE(); n.news = { a: { t: 'Rendez-vous à la marina.', by: 'skipper', at: J } };
  for (const vp of [MOB, DESK]) { await p.setViewport(vp); await open(p, { me: 'paul', db: n, query: '?local&phase=prep' }); ok(!(await ligne()).vue, 'ligne avec une annonce, ' + vp.width); }
  await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' });
  ok(!(await ligne()).vue, 'ligne sur un téléphone couché');
  return p;
});
T('E106', 'Accueil : ce qui est nouveau depuis la dernière visite, gardé jusqu\'à « OK, vu » (#143)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' });
  const N = () => p.$eval('#todoH [data-todo="vu"]', e => e.getAttribute('aria-label')).catch(() => null); ok((await N()) === null, 'première ouverture : ' + await N());
  await arrive(p, db => { db.ideas = { i1: { t: 'Crique bleue', cat: 'plage', la: 38.6, lo: 20.8, by: 'lea', at: 5 }, i2: { t: 'La mienne', cat: 'plage', la: 38.6, lo: 20.8, by: 'paul', at: 6 } }; db.notes = { lea_kioni: { s: 'kioni', by: 'lea', t: 'Venir tôt', at: 6 } }; });
  ok(/1 idée, 1 note/.test(await N()), 'nouveautés : ' + await N());
  await p.reload({ waitUntil: 'load' }); await sleep(1500); ok(/1 idée, 1 note/.test(await N()), 'effacées par un rechargement');
  await p.click('#todoH [data-todo="vu"]'); await sleep(200); ok(/Crique bleue/.test(await txt(p, '#todoH .vul')) && /Léa/.test(await txt(p, '#todoH .vul')) && !/La mienne/.test(await txt(p, '#todoH .vul')), 'liste'); await shot(p, 'E106');
  await p.click('#todoH [data-vu="notes"]'); await sleep(700); ok(/Kioni/.test(await txt(p, '#shT')), 'note : fiche pas ouverte'); await p.click('#shX'); await sleep(400); await hors(p, '#homeB'); await sleep(400);
  await p.click('#todoH [data-todo="ok"]'); await sleep(200); ok((await N()) === null, 'OK sans effet'); await p.reload({ waitUntil: 'load' }); await sleep(1500); ok((await N()) === null, 'revenues');
  return p;
});
T('E107', 'Lisible et touchable : contrastes 4,5, jours, rubriques et ✕ à 44 points, « Recentrer » visible (#142)', async () => {
  const mesure = (p, sel) => p.evaluate(sel => { const rgb = s => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.fillStyle = s; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; };
    const lum = c => { const v = c.slice(0, 3).map(x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
    return [...document.querySelectorAll(sel)].filter(e => e.offsetParent).map(e => { let b = e; while (b && rgb(getComputedStyle(b).backgroundColor)[3] < 255) b = b.parentElement; const x = lum(rgb(getComputedStyle(e).color)), y = lum(rgb(getComputedStyle(b || document.body).backgroundColor)); return [sel + ' ' + e.textContent.trim().slice(0, 14), +((Math.max(x, y) + .05) / (Math.min(x, y) + .05)).toFixed(2)]; }); }, sel);
  const petits = (p, sel) => p.$$eval(sel, l => l.filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 12), Math.round(r.width), Math.round(r.height)]; }).filter(x => x[1] < 44 || x[2] < 44).join(' ; '));
  for (const theme of ['light', 'dark']) {
    const p = await page(NARROW); await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }]); await open(p, { sk: true, me: 'fran', db: DBE(), query: '?local&phase=prep' });
    const bas = []; const voir = async (...l) => { for (const s of l) bas.push(...(await mesure(p, s)).filter(x => x[1] < 4.5)); };
    await voir('.kick', '.cta', '.cnt', '#grip', '.av', '#spRet', '#spVer', '#todoH button'); await enter(p); if (theme === 'light') await shot(p, 'E107');
    ok(await p.evaluate(() => { const r = document.getElementById('zFit').getBoundingClientRect(); return document.getElementById('zFit').contains(document.elementFromPoint(r.left + 22, r.top + 22)); }), '« Recentrer » couvert');
    ok(await p.evaluate(() => { const r = document.getElementById('propB').getBoundingClientRect(); return ![...document.querySelectorAll('#ov .mk')].some(m => { const q = m.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2; return x > r.left && x < r.right && y > r.top && y < r.bottom; }); }), '« Propositions » sur une escale');
    for (const d of ['sam', 'dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 's28', 'top', '']) { await p.$eval('#dayBar [data-d="' + d + '"]', e => e.click()); await sleep(250); await voir('.dseg.on b', '.when', '.more', '.card .ty b'); }
    ok(!(await petits(p, '#dayBar .dseg')), 'jours trop petits : ' + await petits(p, '#dayBar .dseg'));
    await hors(p, '#crewB'); await sleep(500); for (const t of ['crew', 'ideas', 'bring', 'jeu']) { await ctab(p, t); const b = await petits(p, '#crT button, #crX, #crB .x'); ok(!b, t + ' : ' + b); await voir('#crB .btn', '#crT button', '#crB .cnt', '#crB .av'); await noOverflow(p, t); } await hors(p, '#crX'); await sleep(400);
    await hors(p, '#infoB'); await sleep(400); ok(!(await petits(p, '#itabs button, #inX')), 'infos : ' + await petits(p, '#itabs button, #inX')); ok(!(await p.$$eval('#itabs button', l => l.filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent).join())), 'rubrique coupée'); await noOverflow(p, 'infos');
    ok(!bas.length, theme + ', contraste trop faible : ' + bas.slice(0, 8).map(x => x.join(' ')).join(' ; ')); ok(!p.errs.length, p.errs.join(' | ')); await p.ctx.close();
  }
});
T('E2423', 'carte détaillée : le bouton « Hors ligne » se voit sur un grand écran et quitte la carte d\'un petit (#254), sans cacher d\'escale ni de bouton (#242)', async () => {
  const p = await page();
  for (const [w, h] of [[320, 568], [360, 640], [375, 548], [412, 760], [360, 500], [481, 451], [568, 320], [640, 360], [667, 375], [740, 360], [844, 390], [896, 414], [800, 540], [899, 700], [1280, 800]]) {
    await p.setViewport({ width: w, height: h, isMobile: w < 900, hasTouch: w < 900 }); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' }); await enter(p); await sleep(900);
    const m = await p.evaluate(() => { const R = e => e.getBoundingClientRect(), f = document.getElementById('fondB'), c = R(f),
      sur = e => { const a = R(e); return Math.min(a.right, c.right) - Math.max(a.left, c.left) > 2 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 2; };
      return { vu: !!f.offsetWidth && f.contains(document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2)),
        sous: [...document.querySelectorAll('#ov g.mk .ico,#ov text.lbl,.mctl button,.mtl button,.mtl .scale,#grip')].filter(e => e !== f && e.getBoundingClientRect().width && sur(e)).map(e => e.id || e.textContent).join() }; });
    const petit = w <= 360 || (w < 900 && h <= 700); ok(petit ? !m.vu : m.vu && !m.sous, w + '×' + h + ' : ' + JSON.stringify(m));
    /* écran court, fiches dépliées : les boutons de gauche restent touchables */
    if (w < 900 && h <= 540) {
      await p.click('#grip'); await sleep(900);
      const pris = await p.evaluate(() => [...document.querySelectorAll('.mtl button,.mctl button,#grip')].filter(b => { const r = b.getBoundingClientRect(), x = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return b.id !== 'fondB' && r.width && x && x.closest('#fondB'); }).map(b => b.id).join());
      ok(!pris, w + '×' + h + ' dépliées : « Carte » couvre ' + pris);
    }
  }
  await p.setViewport(MOB); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' }); await enter(p); await sleep(900); await p.click('#fondB'); await sleep(400); ok(await vis(p, '#fondD [data-fond="dl"]'), 'la fenêtre ne s\'ouvre pas');
  await p.click('#fondD [data-fond="x"]'); await p.$eval('#legB', e => e.click()); await sleep(200); await p.$eval('#legend [data-flt="nuit"]', e => e.click()); await sleep(1200);
  ok(!(await vis(p, '#fondB')) && await vis(p, '#fltB'), 'filtre : le bouton et la puce se gênent');
  return p;
});
T('E232', 'Petit téléphone : aucune escale sous un bouton, aucun nom sur un autre, une colonne de chaque côté (#253)', async () => {
  const mesure = p => p.evaluate(() => { const R = e => e.getBoundingClientRect(), sur = (a, b, t) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > t && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > t;
    const bts = [...document.querySelectorAll('.mctl button,.mtl button,.mtl .scale,#grip')].filter(e => e.offsetWidth), noms = [...document.querySelectorAll('#ov text.lbl')], mks = [...document.querySelectorAll('#ov g.mk .ico')];
    const sous = [...mks, ...noms].filter(m => bts.some(b => sur(R(m), R(b), 2))).length, doubles = noms.filter((a, i) => noms.slice(i + 1).some(b => sur(R(a), R(b), 3))).length;
    const caches = bts.filter(b => b.tagName === 'BUTTON' && !b.contains(document.elementFromPoint(R(b).left + R(b).width / 2, R(b).bottom - 4))).map(b => b.id).join();
    return { lesquels: [...mks, ...noms].filter(m => bts.some(b => sur(R(m), R(b), 2))).map(m => (m.textContent || m.closest("[data-id]").dataset.id) + " sous " + bts.filter(b => sur(R(m), R(b), 2)).map(b => b.id || b.className)), sous, doubles, caches, noms: noms.length, gauche: [...document.querySelectorAll('.mtl button')].filter(e => e.offsetWidth).map(e => e.id).join() }; });
  const p = await page(NARROW); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' }); await enter(p); await sleep(800); await shot(p, 'E232');
  let m = await mesure(p); ok(!m.sous && !m.doubles && !m.caches && m.noms >= 8 && /ideaB/.test(m.gauche), '360×640 : ' + JSON.stringify(m));
  await p.click('#legB'); await sleep(300); ok(await p.$eval('#legend', e => e.getBoundingClientRect().bottom <= innerHeight), 'légende hors de l\'écran'); await p.click('#legB'); await sleep(200);
  /* filtre posé : « Proposer », seule entrée depuis #647, reste et ne passe pas sous les fiches ; une escale proposée n'écrit pas son nom sur un autre */
  await p.click('#legB'); await sleep(300); await p.click('#legend [data-flt="nuit"]'); await sleep(900); if (await cls(p, '#legend', 'on')) await p.click('#legB'); await sleep(500); m = await mesure(p); ok(!m.caches && /ideaB/.test(m.gauche), 'filtre : ' + JSON.stringify(m)); await p.click('#fltB'); await sleep(900);
  await arrive(p, db => { db.ideas = { s1: { t: 'Sivota', cat: 'mouillage', stop: 'nuit', day: 'dim', la: 38.6228, lo: 20.6845, likes: {}, nons: {}, by: 'lea', at: 1 } }; }); await sleep(900); m = await mesure(p); ok(!m.doubles && !m.sous, 'proposition : ' + JSON.stringify(m));
  await p.setViewport({ width: 375, height: 548, isMobile: true, hasTouch: true }); await sleep(900); await shot(p, 'E232_bas');
  m = await mesure(p); ok(!m.sous && !m.doubles && !m.caches && /ideaB/.test(m.gauche), '375×548 : ' + JSON.stringify(m));
  await p.setViewport({ width: 600, height: 700, isMobile: true, hasTouch: true }); await sleep(900); ok(await p.$eval('#propB', e => e.getBoundingClientRect().right <= 78), '600×700 : « Propositions » sous l\'encadré « Ma position »');
  await p.setViewport(MOB); await sleep(900); ok(await p.evaluate(() => document.getElementById('ideaB').parentElement.className === 'mctl'), 'grand téléphone : 💡 pas à droite');
  return p;
});
T('E108', 'Repère « skipper » : liseré doré et ⚓ sur ce que lui seul peut faire, nulle part ailleurs (#80)', async () => {
  const p = await page(); const db = DBE(); db.ideas = { i1: { t: 'Crique', cat: 'plage', la: 38.6, lo: 20.8, by: 'lea', at: J } }; db.news = { n: { t: 'Annonce', at: J, by: 'skipper' } };
  const tour = async () => { const n = {}; await enter(p); await p.click('#dayBar [data-d="lun"]'); await sleep(500); n.jour = (await p.$$('#cards .skm')).length;
    await p.$eval('#cards .card:not(.ovc) .more', e => e.click()); await sleep(600); n.fiche = await p.$$eval('#shB .skm', l => l.map(e => e.textContent.trim()).join('|')); await p.click('#shX'); await sleep(400);
    await crew(p, 'crew'); n.crew = await p.$$eval('#crB .skm', l => l.length); await shot(p, 'E108-' + n.jour);
    if (await has(p, '#crB [data-a="skMenu"]')) { await hors(p, '#crB [data-a="skMenu"]'); await sleep(400); n.crew += await p.$$eval('#crB .skm', l => l.length); await p.click('#crB [data-ct="crew"]'); await sleep(300); }
    await ctab(p, 'ideas'); await p.click('#crB [data-a="showIdea"]'); await sleep(600);
    n.idee = await p.$$eval('#shB .skm', l => l.map(e => e.textContent.trim()).join('|')); n.partage = await p.$$eval('#shB [data-a="editIdea"].skm,#shB [data-a="delIdea"].skm', l => l.length); return n; };
  await open(p, { sk: true, me: 'fran', db }); const s = await tour();
  ok(s.jour === 1 && /Modifier cette fiche/.test(s.fiche) && /Retirer du programme/.test(s.fiche) && s.crew >= 5 && /Ajouter au programme/.test(s.idee) && !s.partage, 'skipper : ' + JSON.stringify(s));
  await open(p, { me: 'lea', db }); const e = await tour(); ok(!e.jour && !e.fiche && !e.crew && !e.idee, 'équipier : ' + JSON.stringify(e));
  return p;
});
T('E109', 'Finitions : un seul nom d\'espace, « Nydri », Résas en liste d\'abord, adresse longue, message annoncé (#150)', async () => {
  const p = await page(NARROW); const db = DBE(); db.docs.l = { cat: 'autre', who: '', t: 'x'.repeat(80), url: 'https://exemple.fr/' + 'a'.repeat(300), note: 'https://exemple.fr/' + 'b'.repeat(300), by: 'lea', at: J };
  await open(p, { me: 'paul', db, query: '?local&phase=prep' }); ok(/^Équipage\d*$/.test(await txt(p, '#goCrew')), 'accueil : ' + await txt(p, '#goCrew'));
  ok((await p.$eval('#crewB', e => e.getAttribute('aria-label'))) === 'Espace équipage' && (await p.$eval('#infoB', e => e.getAttribute('aria-label'))) === (await p.$eval('#goInfo', e => e.getAttribute('aria-label'))), 'noms différents');
  ok((await p.$eval('#toast', e => e.getAttribute('role'))) === 'status', 'message non annoncé'); ok(!/Nidri/.test(await p.evaluate(() => document.documentElement.innerHTML)), 'Nidri');
  await enter(p); await crew(p, 'docs'); ok(await has(p, '#crB .docs') && !(await has(p, '#crB form')), 'formulaire affiché sans avoir été demandé');
  const w = await p.$eval('#crewP', e => { e.scrollLeft = 99; return [e.scrollLeft, Math.max(...[...e.querySelectorAll('.docs *')].map(x => x.getBoundingClientRect().right))]; }); ok(w[0] === 0 && w[1] <= 361, 'panneau de côté : ' + w); await shot(p, 'E109');
  await p.click('#crB [data-a2="docN"]'); await sleep(700); ok(await p.evaluate(() => document.activeElement.name === 't'), 'ajout : champ pas atteint'); ok((await p.$eval('#crB [name="cat"]', e => e.value)) === 'autre', 'type par défaut');
  return p;
});

/* ---------- mesure d'usage (#179) ---------- */
/* un propriétaire Google existe et ce n'est pas ce téléphone : le rôle est sûr, on compte */
const DBU = (o = {}) => ({ ...DBE(), meta: { owner: { uid: 'proprietaire' } }, ...o });
const usages = (p, k = 'demo') => p.evaluate(k => { const u = (JSON.parse(localStorage.getItem('ion27db:' + k)) || {}).usage || {}; const l = Object.keys(u); if (l.length > 1) throw new Error('deux semaines : ' + l); return u[l[0]] || {}; }, k);
const noms = o => Object.keys(o).sort().join(' ');
T('E110', 'Mesure d\'usage : chaque geste compte une fois par semaine, sans nom ni téléphone (#179)', async () => {
  const p = await page(); const db = DBU({ polls: { v1: { q: 'Dîner ?', opts: ['Oui', 'Non'], votes: {}, by: 'lea', at: J } }, news: { n: { t: 'Annonce', at: J, by: 'skipper' } } });
  await open(p, { me: 'paul', db, query: '?local&phase=prep' });
  ok(noms(await usages(p)) === 'ouverte v2', 'à l\'ouverture : ' + noms(await usages(p)));
  await p.$eval('[data-newsok]', e => e.click()); await enter(p);
  await presse(p, '#dayBar [data-d="lun"]'); await sleep(500); await presse(p, '#dayBar [data-d="lun"]'); await sleep(400);
  ok(noms(await usages(p)) === 'annonce journee ouverte v2', 'journée : ' + noms(await usages(p)));
  await card(p); await p.$eval('#shB .extl a[href*="windy"]', e => { e.addEventListener('click', x => x.preventDefault()); e.click(); });
  await p.$eval('#shB [data-vote="s"]', e => e.click()); await sleep(200); await presse(p, '#shX'); await sleep(400);
  let u = await usages(p); ok(u.escale === 1 && u.lien === 1 && u.vote === 1 && !u.meteo, 'fiche : ' + JSON.stringify(u));
  await p.$eval('#infoB', e => e.click()); await sleep(400); for (const t of ['sac', 'carnet', 'meteo']) { await p.$eval('#itabs [data-t="' + t + '"]', e => e.click()); await sleep(150); }
  await hors(p, '#inX'); await sleep(400);
  await crew(p, 'bring'); await ctab(p, 'docs'); await ctab(p, 'polls'); await p.$eval('#crB [data-a="vote"]', e => e.click()); await sleep(200);
  u = await usages(p); ok(noms(u) === 'annonce apporte carnet equipage escale journee lien meteo ouverte resas sac v2 vote', 'après la visite : ' + noms(u));
  /* tout refaire ne change rien */
  await ctab(p, 'docs'); await hors(p, '#crX'); await sleep(300); await card(p); await presse(p, '#shX'); await sleep(300);
  /* page vide d'abord, comme dans open() : sinon seul le # change, et le rechargement de l'essai croise celui de l'appli (attente sans fin, #628) */
  await p.goto('about:blank');
  await p.goto(BASE + '/index.html?local&phase=prep#k=demo', { waitUntil: 'load' }); await p.reload({ waitUntil: 'load' }); await sleep(1200);
  u = await usages(p); ok(Object.values(u).every(n => n === 1), 'compté deux fois : ' + JSON.stringify(u));
  const brut = await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('ion27db:demo')).usage) + localStorage.getItem('ion27:us:demo:demo')); ok(!/paul|Paul/.test(brut), 'prénom dans la mesure');
  return p;
});
T('E111', 'Mesure d\'usage : idée et quiz commencés puis finis, recherche vide ; modifier ou rejouer ne compte pas (#179)', async () => {
  const p = await page();
  await p.evaluateOnNewDocument(() => { const f = window.fetch, r = o => Promise.resolve(new Response(JSON.stringify(o), { status: 200 }));
    window.fetch = (u, o) => /photon|nominatim/.test(String(u)) ? ((window.__panne === 'photon' ? /photon/.test(String(u)) : window.__panne) ? Promise.reject(new Error('coupé')) : r(/photon/.test(String(u)) ? { features: [] } : [])) : f(u, o); });
  await open(p, { me: 'paul', db: DBU({ ideas: { i1: { t: 'Crique', cat: 'plage', la: 38.6, lo: 20.8, by: 'paul', at: J } } }), query: '?local&phase=prep' }); await enter(p);
  await crew(p, 'ideas'); await p.click('#crB [data-a="showIdea"]'); await sleep(500); await p.$eval('#shB [data-a="editIdea"]', e => e.click()); await sleep(300); ok(await has(p, '#ideaF') && !(await usages(p)).idee, 'modifier une idée compte');
  await p.$eval('#shB [data-a="ideaCancel"]', e => e.click()); await sleep(400);
  await crew(p, 'ideas'); await propo(p, '[data-a="newIdea"]'); await sleep(500); let u = await usages(p); ok(u.idee === 1 && !u.idee_ok, 'commencée : ' + JSON.stringify(u));
  await p.type('#ideaF [name="t"]', 'Essai'); await p.$eval('#ideaF [name="near"]', e => { e.value = e.options[1].value; }); await p.$eval('#ideaF', f => f.requestSubmit()); await sleep(600); ok((await usages(p)).idee_ok === 1, 'envoyée');
  const cherche = async panne => { await p.evaluate(x => { window.__panne = x; }, panne); await p.$eval('#xpF input', e => { e.value = 'zzz'; }); await p.$eval('#xpF', f => f.requestSubmit()); await sleep(1700); };
  await crew(p, 'ideas'); await propo(p, '[data-a2="explore"]'); await sleep(500); ok((await usages(p)).explorer === 1, 'recherche ouverte');
  await cherche(1); ok(!(await usages(p)).recherche, 'panne comptée comme sans résultat'); await cherche('photon'); ok(!(await usages(p)).recherche, 'un service sur deux en panne compté'); await cherche(0); ok((await usages(p)).recherche === 1, 'recherche vide : ' + await txt(p, '#xpR')); await p.click('#shX'); await sleep(400);
  const id = QUIZ[0].id; await crew(p, 'jeu'); await qzStart(p, id); u = await usages(p); ok(u.quiz === 1 && !u.quiz_ok, 'quiz commencé : ' + JSON.stringify(u));
  await qzPlayFin(p, id); ok((await usages(p)).quiz_ok === 1, 'quiz fini');
  /* série déjà faite en entier : la rejouer ne compte pas */
  const a = {}; qzOf(id).forEach(q => { a[id + '_' + q.id] = 120; }); await open(p, { me: 'paul', db: DBU({ quiz: { paul: { a } } }), query: '?local&phase=prep' }); await crew(p, 'jeu');
  ok(/Badge (déjà )?gagné|Série terminée|sur/.test(await qzPlay(p, id)), 'rejouée'); u = await usages(p); ok(!u.quiz && !u.quiz_ok, 'série rejouée comptée');
  return p;
});
T('E112', 'Mesure d\'usage : skipper, propriétaire inconnu et stockage bloqué ne comptent pas ; météo d\'office non plus (#179)', async () => {
  const p = await page(); const visite = async () => { await enter(p); await card(p); await p.click('#shX'); await sleep(300); };
  await open(p, { sk: true, me: 'fran', db: DBE() }); await visite(); ok(!noms(await usages(p)), 'skipper compté');
  await open(p, { me: 'paul', db: DBE() }); await visite(); ok(!noms(await usages(p)), 'compté sans propriétaire connu');
  /* téléphone qui ne garde rien : zéro, pas dix */
  await open(p, { me: 'paul', db: DBU() }); await p.evaluate(() => { const f = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/^ion27:us:/.test(k)) throw new Error('plein'); return f.call(this, k, v); }; });
  await visite(); ok(noms(await usages(p)) === 'ouverte v2', 'stockage bloqué : ' + noms(await usages(p)));
  /* pendant la croisière, Infos s'ouvre sur la météo : pas un choix */
  await open(p, { me: 'paul', db: DBU(), query: '?local&phase=trip' }); await enter(p); await p.$eval('#infoB', e => e.click()); await sleep(400); ok(!(await usages(p)).meteo, 'météo d\'office comptée');
  await p.$eval('#itabs [data-t="meteo"]', e => e.click()); await sleep(200); ok((await usages(p)).meteo === 1, 'météo touchée'); await hors(p, '#inX'); await sleep(300);
  await p.ctx.overridePermissions(BASE, ['geolocation']); await p.setGeolocation({ latitude: 38.6, longitude: 20.8 }); await p.$eval('#gpsB', e => e.click()); await sleep(900); await p.$eval('#gpsB', e => e.click()); await sleep(200); ok((await usages(p)).position === 1, 'ma position');
  /* synchro qui redessine la fiche ouverte, puis appli jamais fermée jusqu'à la semaine suivante (repère vieilli) */
  await card(p); const vieux = () => p.evaluate(() => localStorage.setItem('ion27:us:demo:demo', JSON.stringify({ s: '2026-01-05', g: ['ouverte', 'escale'] })));
  await vieux(); await p.evaluate(() => { const k = 'ion27db:demo', x = JSON.parse(localStorage.getItem(k)); x.envies = { lea: { s: ['kioni'], r: [] } }; x.prog = { ...(x.prog || {}), kioni: { tip: 'Neuf' } }; localStorage.setItem(k, JSON.stringify(x)); dispatchEvent(new StorageEvent('storage', { key: k })); }); await sleep(600);
  let u = await usages(p); ok(u.escale === 1 && u.ouverte === 1, 'synchro comptée : ' + JSON.stringify(u));
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); u = await usages(p); ok(u.ouverte === 2 && u.escale === 1, 'retour la semaine suivante : ' + JSON.stringify(u));
  /* visiteur */
  await open(p, { hash: 'v=vitrine', db: DBU() }); ok(!noms(await usages(p)), 'visiteur compté');
  return p;
});
T('E240', 'Mesure d\'usage : rubriques d\'Infos choisies, feuille de route, liste, Google Maps, photo en grand ; revenir et sans réseau (#276)', async () => {
  const p = await page();
  await open(p, { me: 'paul', db: DBU(), query: '?local&phase=prep' });
  await p.evaluateOnNewDocument(() => { delete Object.hasOwn; }); /* vieux téléphone (iOS 15.3) */
  const n = async () => await usages(p), touche = s => p.$eval(s, e => e.click()).then(() => sleep(250));
  /* vue liste déjà choisie : rien tant qu'elle reste derrière l'accueil */
  await p.evaluate(() => localStorage.setItem('ion27:vue', 'liste')); await p.reload({ waitUntil: 'load' }); await sleep(1200);
  await touche('#splash'); ok(!(await n()).liste, 'liste comptée derrière l\'accueil'); await enter(p); ok((await n()).liste === 1, 'liste : ' + JSON.stringify(await n()));
  await touche('#cards .card:not(.ovc) .more'); await sleep(400);
  await p.$eval('#shB a[data-gm]', e => { e.addEventListener('click', x => x.preventDefault()); e.click(); }); ok((await n()).gmaps === 1, 'Google Maps');
  await touche('#shB img[data-zoom]'); ok((await n()).photo === 1, 'photo en grand'); await touche('#vzV [data-v="x"]'); await touche('#shX');
  /* Infos : « Trajet » affiché d'office ne compte pas, les rubriques choisies oui ; Urgences et Sécurité jamais */
  await touche('#infoB'); await touche('#itabs [data-ig="depart"]'); let u = await n(); ok(!u.voyage && !u.bateau, 'rubrique d\'office : ' + JSON.stringify(u));
  for (const t of ['voyage', 'bateau', 'budget']) await touche('#itabs [data-t="' + t + '"]');
  await touche('#itabs [data-ig="abord"]'); for (const t of ['rythme', 'eau']) await touche('#itabs [data-t="' + t + '"]');
  const avant = noms(await n()); await touche('#itabs [data-ig="secu"]'); for (const t of ['urg', 'sec']) await touche('#itabs [data-t="' + t + '"]');
  u = await n(); ok(['voyage', 'bateau', 'budget', 'rythme', 'eau'].every(g => u[g] === 1) && noms(u) === avant, 'Infos : ' + JSON.stringify(u)); await touche('#inX');
  await p.$eval('#feuilleB', e => e.click()); await sleep(400); ok((await n()).feuille === 1, 'feuille de route'); await p.keyboard.press('Escape'); await sleep(300);
  /* la semaine d'avant, et deux autres jours cette semaine : revenu et trois jours, une fois chacun */
  await p.evaluate(() => { const t = Date.now(), l = new Date(t); l.setUTCDate(l.getUTCDate() - (l.getUTCDay() + 6) % 7 - 7); localStorage.setItem('ion27:us:demo:demo', JSON.stringify({ s: l.toISOString().slice(0, 10), g: ['ouverte'] })); });
  const revient = () => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await revient(); ok((await n()).revenu === 1 && !(await n()).jours3, 'revenu : ' + JSON.stringify(await n()));
  await p.evaluate(() => { const k = 'ion27:us:demo:demo', m = JSON.parse(localStorage.getItem(k)), j = (new Date().getUTCDay() + 6) % 7; m.j = [(j + 1) % 7, (j + 2) % 7]; localStorage.setItem(k, JSON.stringify(m)); });
  await revient(); await revient(); u = await n(); ok(u.jours3 === 1 && u.revenu === 1, 'trois jours : ' + JSON.stringify(u));
  ok(!u.hors_reseau, 'hors réseau trop tôt'); await p.setOfflineMode(true); await sleep(300); await p.setOfflineMode(false); await p.setOfflineMode(true); await sleep(300); ok((await n()).hors_reseau === 1, 'sans réseau : ' + JSON.stringify(await n())); await p.setOfflineMode(false);
  return p;
});
T('E114', 'Mesure d\'usage : Mon sac depuis l\'accueil compte ; météo, résas affichées d\'office, position refusée et panne partielle non (#179)', async () => {
  const p = await page();
  await p.evaluateOnNewDocument(() => { const f = window.fetch; window.fetch = (u, o) => /wikipedia/.test(String(u)) ? Promise.reject(new Error('coupé')) : /photon|nominatim/.test(String(u)) ? Promise.resolve(new Response(/photon/.test(String(u)) ? '{"features":[]}' : '[]', { status: 200 })) : f(u, o);
    navigator.geolocation.watchPosition = (_, ko) => { setTimeout(() => ko({ code: 1 }), 50); return 7; }; });
  await open(p, { me: 'paul', db: DBU(), query: '?local&phase=prep' });
  await rub(p, 'sac'); await sleep(300); await p.$eval('#rubB [data-page="sac"]', e => e.click()); await sleep(300); let u = await usages(p); ok(u.sac === 1 && !u.meteo && !u.carnet, 'Mon sac depuis l\'accueil : ' + JSON.stringify(u));
  await p.$eval('#itabs [data-ig="abord"]', e => e.click()); await sleep(200); u = await usages(p); ok(!u.meteo && await p.$eval('#itabs [data-t="meteo"]', e => e.classList.contains('on')), 'groupe À bord : ' + JSON.stringify(u));
  await p.$eval('#metSel', e => { e.value = e.options[1].value; e.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(200); ok((await usages(p)).meteo === 1, 'escale choisie dans la météo');
  /* pendant la croisière, l'espace s'ouvre sur les résas */
  await open(p, { me: 'paul', db: DBU(), query: '?local&phase=trip' }); await enter(p); await p.$eval('#crewB', e => e.click()); await sleep(400);
  u = await usages(p); ok(u.equipage === 1 && !u.resas && await p.$eval('#crT [data-ct="docs"]', e => e.classList.contains('on')), 'résas d\'office : ' + JSON.stringify(u));
  await p.$eval('#crB [data-a2="docN"]', e => e.click()); await sleep(300); ok((await usages(p)).resas === 1, 'résas touchées'); await hors(p, '#crX'); await sleep(300);
  await p.$eval('#gpsB', e => e.click()); await sleep(400); ok(!(await usages(p)).position, 'position refusée comptée');
  /* une source sur deux en panne autour d'un point : « rien trouvé » n'est pas sûr */
  await crew(p, 'ideas'); await propo(p, '[data-a2="explore"]'); await sleep(500); await p.$eval('#xpNear', e => { e.value = '__pin'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(700);
  const r = await p.$eval('#ov .mk[data-id="kioni"]', e => { const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }); await p.mouse.click(r.x + 2, r.y + 2); await sleep(6000);
  ok(await has(p, '#ov .xppin') && !/cherche/i.test(await txt(p, '#xpBL')), 'recherche autour du point pas finie : ' + await txt(p, '#xpBL'));
  ok(!(await usages(p)).recherche, 'panne partielle comptée');
  /* devenu skipper dans un autre onglet : celui-ci s'arrête */
  await p.evaluate(() => localStorage.removeItem('ion27:passk:demo:demo')); await p.evaluate(() => { const x = JSON.parse(localStorage.getItem('ion27:us:demo:demo')); x.s = '2026-01-05'; localStorage.setItem('ion27:us:demo:demo', JSON.stringify(x)); document.dispatchEvent(new Event('visibilitychange')); });
  ok((await usages(p)).ouverte === 1, 'compté après connexion du skipper ailleurs');
  return p;
});
T('E113', 'Mesure d\'usage : un envoi refusé ne se voit pas et ne crée aucun retour (#179)', async () => {
  const p = await page(); await p.evaluateOnNewDocument(() => { const f = window.matchMedia; window.matchMedia = q => /standalone/.test(q) ? { matches: true, addEventListener() {}, addListener() {} } : f.call(window, q); });
  await open(p, { me: 'paul', db: DBU() }); ok(noms(await usages(p)) === 'icone ouverte v2', 'ouverte par l\'icône : ' + noms(await usages(p))); await p.evaluate(() => localStorage.setItem('ion27:deny', '1')); await enter(p); await card(p);
  const r = await p.evaluate(() => [(document.getElementById('toast') || {}).textContent || '', Object.keys((JSON.parse(localStorage.getItem('ion27db:demo')) || {}).retours || {}).length]);
  ok(!/Échec/.test(r[0]) && r[1] === 0 && await cls(p, '#sheet', 'on') && !(await usages(p)).escale, 'refus visible : ' + r);
  return p;
});

T('E130', 'Photos en grand : bateau, plan et fiche ; Échap, « retour » et le crédit gardent leur geste (#110)', async () => {
  const p = await page(NARROW); await open(p, { me: 'lea', db: DBE(), query: '?local&phase=prep' }); await enter(p);
  await hors(p, '#infoB'); await sleep(700); await p.$eval('#itabs [data-t="bateau"]', e => e.click()); await sleep(400);
  // #300 : toutes les photos de l'annonce, chacune lisible, puis le plan en dernier
  const gal = await p.$$eval('#boatGal img', l => Promise.all(l.map(i => new Promise(r => { const n = new Image(); n.onload = () => r(i.getAttribute('src')); n.onerror = () => r('KO ' + i.getAttribute('src')); n.src = i.src; }))));
  ok(gal.length === 19 && new Set(gal).size === 19 && !gal.some(x => /^KO/.test(x)) && gal[18] === 'photos/boatPlan.jpg', 'galerie : ' + gal);
  await p.$eval('#boatGal img', e => e.click()); await sleep(500);
  ok((await txt(p, '#vzV .cnnav span')) === '1 / 19' && /SamBoat/.test(await txt(p, '#vzV small')), 'bateau : ' + await txt(p, '#vzV'));
  await p.click('#vzV [data-v="1"]'); ok((await txt(p, '#vzV .cnnav span')) === '2 / 19', 'photo suivante');
  await p.keyboard.press('Escape'); await sleep(500); ok(!await has(p, '#vzV') && await cls(p, '#infoP', 'on'), 'Échap ferme la photo et elle seule');
  await p.$eval('#boatGal .plan img', e => e.click()); await sleep(700);
  const r = await p.$eval('#vzV img', e => { const b = e.getBoundingClientRect(); return [e.naturalWidth, b.left, b.top, b.right, b.bottom]; });
  ok(r[0] > 0 && r[1] >= 0 && r[2] >= 0 && r[3] <= 361 && r[4] <= 641, 'plan entier à 360×640 : ' + r); await shot(p, 'E130-plan');
  await retour(p); ok(!await has(p, '#vzV') && await cls(p, '#infoP', 'on'), '« retour » ferme la photo et elle seule');
  await retour(p); ok(!await cls(p, '#infoP', 'on'), '« retour » ferme ensuite le panneau');
  await p.click('#dayBar [data-d="dim"]'); await sleep(600); await p.$eval('#cards .card:not(.ovc) .more', e => e.click()); await sleep(700);
  await p.$eval('#shB .hero2 figcaption a', a => { a.addEventListener('click', e => e.preventDefault()); a.click(); }); await sleep(300); ok(!await has(p, '#vzV'), 'le lien du crédit a ouvert la photo');
  await p.$eval('#shB .hero2 img', e => e.click()); await sleep(500);
  ok(await has(p, '#vzV') && !await has(p, '#vzV .cnnav') && /photo/.test(await txt(p, '#vzV small')), 'grande photo de la fiche, avec son crédit');
  await shot(p, 'E130-fiche');
  await p.click('#vzV [data-v="x"]'); await sleep(400); ok(!await has(p, '#vzV') && await cls(p, '#sheet', 'on'), 'la fiche reste ouverte');
  return p;
});
T('E302', 'Bateau : photos en hauteur et plan entiers dans la bande, téléphone couché, glisser en plein écran, pas en agrandi (#302)', async () => {
  const p = await page(NARROW); await open(p, { me: 'lea', db: DBE(), query: '?local&phase=prep' }); await enter(p);
  await hors(p, '#infoB'); await sleep(700); await p.$eval('#itabs [data-t="bateau"]', e => e.click()); await sleep(400);
  const cases = await p.$$eval('#boatGal figure.haut img', l => Promise.all(l.map(async i => { i.loading = 'eager'; if (!i.complete) await new Promise(r => { i.onload = r; }); const b = i.getBoundingClientRect(); return { src: i.getAttribute('src'), w: b.width, h: b.height, fit: getComputedStyle(i).objectFit }; })));
  ok(cases.map(c => c.src).join() === 'photos/boatPointe.jpg,photos/boatDouche.jpg,photos/boatPlan.jpg' && cases.every(c => c.fit === 'contain' && c.w >= 170 && c.h >= 260 && c.w <= 324), 'bande : ' + JSON.stringify(cases));
  await p.$eval('#boatGal .plan', f => f.scrollIntoView({ inline: 'start', block: 'center' })); await sleep(400); await shot(p, 'E302-bande');
  const no = () => txt(p, '#vzV .cnnav span');
  const glisser = async (dx, dy = 0) => { const v = p.viewport(), x = v.width / 2 - dx / 2, y = v.height / 2 - dy / 2;
    await p.touchscreen.touchStart(x, y); for (let k = 1; k <= 5; k++) await p.touchscreen.touchMove(x + dx * k / 5, y + dy * k / 5); await p.touchscreen.touchEnd(); await sleep(250); };
  await p.$eval('#boatGal img', e => e.click()); await sleep(500);
  await glisser(200); ok(await no() === '1 / 19', 'sur la première, rien ne bouge : ' + await no());
  await glisser(-200); ok(await no() === '2 / 19', 'vers la gauche : la suivante, ' + await no());
  await glisser(200); ok(await no() === '1 / 19', 'vers la droite : la précédente, ' + await no());
  await glisser(-30); await glisser(-80, 200); ok(await no() === '1 / 19', 'geste court ou vertical : ' + await no());
  const cdp = await p.createCDPSession(); await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 }); await sleep(300);
  await glisser(-100); ok(await no() === '1 / 19', 'agrandie par pincement : ' + await no());
  await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 }); await sleep(300);
  await p.setOfflineMode(true); await glisser(-200); ok(await no() === '2 / 19', 'hors ligne : ' + await no()); await p.setOfflineMode(false);
  await p.click('#vzV [data-v="x"]'); await sleep(300);
  await p.$eval('#boatGal .plan img', e => e.click()); await sleep(500); await glisser(-200); ok(await no() === '19 / 19', 'sur la dernière, rien ne bouge : ' + await no());
  await p.click('#vzV [data-v="x"]'); await sleep(300);
  /* téléphone couché : la photo en hauteur prend presque toute la hauteur, croix et flèches sur les côtés */
  await p.setViewport({ width: 640, height: 360, isMobile: true, hasTouch: true }); await sleep(800);
  const bande = await p.$$eval('#boatGal figure.haut img', l => l.map(i => Math.round(i.getBoundingClientRect().height)));
  ok(bande.every(h => h >= 180 && h <= 240), 'bande, téléphone couché : une image plus haute que la place libre, ' + bande);
  await p.$$eval('#boatGal img', l => l[14].click()); await sleep(700);
  const g = await p.evaluate(() => { const r = s => { const b = document.querySelector('#vzV ' + s).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }; return { img: r('img'), x: r('[data-v="x"]'), av: r('[data-v="-1"]'), ap: r('[data-v="1"]'), nat: document.querySelector('#vzV img').naturalHeight }; });
  const dedans = b => b[0] >= 0 && b[1] >= 0 && b[2] <= 640 && b[3] <= 360;
  ok(g.nat === 629 && g.img[3] - g.img[1] >= 300 && g.img[3] <= 360, 'photo couchée : ' + JSON.stringify(g));
  ok([g.x, g.av, g.ap].every(dedans) && g.av[2] <= g.img[0] && g.ap[0] >= g.img[2] && g.x[0] >= g.img[2], 'croix et flèches sur les côtés : ' + JSON.stringify(g));
  await shot(p, 'E302-couche');
  await p.click('#vzV [data-v="1"]'); ok(await no() === '16 / 19', 'flèche, couché : ' + await no()); await glisser(200); ok(await no() === '15 / 19', 'glisser, couché : ' + await no());
  await p.click('#vzV [data-v="x"]'); await sleep(400); ok(!await has(p, '#vzV'), 'la croix ferme');
  return p;
});
T('E131', 'Idée : un seul choix de type, le genre pour une simple idée, le dessin suit le type (#119)', async () => {
  const p = await page(); const db = DBE(); db.prog = { u1: { type: 'bain', name: 'Retenue', short: 'Retenue', la: 38.6, lo: 20.8, day: 'lun' } };
  db.ideas = { nuit: { t: 'Anse', cat: 'mouillage', stop: 'nuit', la: 38.63, lo: 20.78, by: 'lea', at: J }, port: { t: 'Quai', cat: 'resto', stop: 'port', la: 38.62, lo: 20.79, by: 'lea', at: J }, vieux: { t: 'Vieille crique', cat: 'mouillage', la: 38.61, lo: 20.81, by: 'lea', at: J }, ret: { t: 'Retenue', cat: 'plage', stop: 'bain', la: 38.6, lo: 20.8, by: 'lea', at: J, prog: 'u1' } };
  await open(p, { me: 'lea', db, query: '?local&phase=prep' }); await enter(p);
  ok(await p.evaluate(() => { const g = document.querySelector('[data-id="idea:port"]'); return !!g && !!g.querySelector('path') && !/\?/.test(g.textContent); }), 'carte : le repère de l\'escale proposée doit porter l\'icône de son type');
  await crew(p, 'ideas'); const liste = await txt(p, '#crB'); ok(/Escale proposée : Escale au port/.test(liste), 'liste : ' + liste.slice(0, 200));
  ok((await txt(p, '#crB button.ib2[data-id="port"]')) === '🛍️', 'liste : icône du port'); await shot(p, 'E131-liste');
  await propo(p, '[data-a="newStop"]'); await sleep(700);
  const genre = () => p.$eval('#ideaF .tg2[data-genre]', e => getComputedStyle(e).display !== 'none');
  ok(!await genre(), 'genre demandé pour une escale'); ok((await p.$$('#ideaF [name="stop"]')).length === 4, 'quatre types'); await shot(p, 'E131-form');
  await p.$eval('#ideaF [name="stop"][value=""]', e => e.click()); await sleep(200);
  ok(await genre() && !await has(p, '#ideaF [name="cat"][value="mouillage"]') && /une idée/.test(await txt(p, '#shB .edh h2')), 'simple idée : genre sans « mouillage »');
  await p.click('#shX'); await sleep(500); await crew(p, 'ideas'); await p.click('#crB [data-a="showIdea"][data-id="vieux"]'); await sleep(600); await p.click('#shB [data-a="editIdea"]'); await sleep(600);
  ok(await p.$eval('#ideaF [name="cat"][value="mouillage"]', e => e.checked), 'ancienne idée : genre perdu');
  await p.$eval('#ideaF .acts .btn:not(.s)', e => e.click()); await sleep(900); ok((await DB(p)).ideas.vieux.cat === 'mouillage', 'genre enregistré changé');
  await p.click('#shX'); await sleep(500); await crew(p, 'ideas'); await p.click('#crB [data-a="showIdea"][data-id="port"]'); await sleep(600); await p.click('#shB [data-a="editIdea"]'); await sleep(600);
  await p.$eval('#ideaF [name="stop"][value="bain"]', e => e.click()); await p.$eval('#ideaF .acts .btn:not(.s)', e => e.click()); await sleep(900);
  const i = (await DB(p)).ideas.port; ok(i.stop === 'bain' && i.cat === 'plage', 'enregistré : ' + i.stop + ' ' + i.cat);
  /* une nuit enregistrée (genre « mouillage » posé par l'appli) repassée en simple idée : pas de « mouillage » */
  await p.click('#shX'); await sleep(500); await crew(p, 'ideas'); await p.click('#crB [data-a="showIdea"][data-id="nuit"]'); await sleep(600); await p.click('#shB [data-a="editIdea"]'); await sleep(600);
  await p.$eval('#ideaF [name="stop"][value=""]', e => e.click()); await sleep(200);
  ok(!await has(p, '#ideaF [name="cat"][value="mouillage"]') && await p.$eval('#ideaF [name="cat"][value="plage"]', e => e.checked), 'nuit repassée en simple idée');
  await p.$eval('#ideaF .acts .btn:not(.s)', e => e.click()); await sleep(900); const n = (await DB(p)).ideas.nuit; ok(!n.stop && n.cat === 'plage', 'enregistré : ' + n.cat);
  await p.click('#shX'); await sleep(500); await crew(p, 'ideas'); await p.click('#crB [data-a="showIdea"][data-id="ret"]'); await sleep(600); await p.click('#shB [data-a="editIdea"]'); await sleep(600);
  ok(/ne change pas le programme/.test(await txt(p, '#ideaF')), 'idée retenue : rien ne le dit');
  return p;
});
T('E132', 'Feuille de route : équipage seulement, sans privé, deux pages au plus, clé hors de l\'adresse (#90)', async () => {
  const p = await page(); const db = DBE(); db.docs.c = { cat: 'autre', who: '', t: 'Contact privé', tel: '+33 6 00 00 00 00', by: 'lea', at: J };
  await open(p, { me: 'lea', db, query: '?local&phase=prep' }); await enter(p); await hors(p, '#infoB'); await sleep(700);
  ok(await vis(p, '#feuilleB'), 'bouton absent'); await p.$eval('#feuilleB', e => e.click()); await sleep(600);
  const t = await txt(p, '#feuille'); ok(/feuille de route/.test(t) && /Canal 16/.test(t) && /112/.test(t) && /à vérifier/.test(t) && /Programme/.test(t), 'contenu : ' + t.slice(0, 200));
  ok(!/Léa|Paul|François|\+33|Contact privé|Taxi|€|MMSI|Indicatif/i.test(t), 'donnée privée ou hors sujet : ' + t);
  ok((await p.$$eval('#feuille tbody tr', l => l.length)) === 8, 'une ligne par jour');
  ok(!/k=demo/.test(p.url()), 'la clé reste dans l\'adresse : ' + p.url()); await shot(p, 'E132');
  await p.evaluate(() => { window.imprime = 0; window.print = () => { window.imprime++; }; }); await p.click('#feuille [data-fr="p"]'); ok(await p.evaluate(() => window.imprime) === 1, 'impression non demandée');
  const pdf = Buffer.from(await p.pdf({ format: 'A4' })); fs.writeFileSync(SHOTS + '/E132.pdf', pdf);
  const n = (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length; ok(n >= 1 && n <= 2, n + ' page(s)');
  await p.emulateMediaType('print'); ok(await p.evaluate(() => [...document.body.children].filter(e => e.id !== 'feuille').every(e => getComputedStyle(e).display === 'none')), 'autre chose que la feuille s\'imprime'); await p.emulateMediaType(null);
  await retour(p); ok(!await has(p, '#feuille') && await cls(p, '#infoP', 'on') && /k=demo/.test(p.url()), '« retour » : ' + p.url());
  await p.$eval('#feuilleB', e => e.click()); await sleep(600); await p.keyboard.press('Escape'); await sleep(900); ok(!await has(p, '#feuille') && await cls(p, '#infoP', 'on') && /k=demo/.test(p.url()), 'Échap : ' + p.url());
  await p.$eval('#feuilleB', e => e.click()); await sleep(600); await p.click('#feuille [data-fr="x"]'); await sleep(900); ok(!await has(p, '#feuille') && /k=demo/.test(p.url()), 'Fermer : ' + p.url());
  await retour(p); ok(!await cls(p, '#infoP', 'on'), '« retour » ferme ensuite le panneau');
  /* la date est celle de la dernière réponse du serveur, pas l'heure courante (#228) : horloge avancée de
     trois jours, comme sur un Wi-Fi qui a perdu Internet sans que le téléphone le remarque */
  const recu = await p.evaluate(() => { const vrai = Date.now; Date.now = () => vrai() + 3 * 864e5; return JSON.parse(localStorage.getItem('ion27:snap:demo')).at; });
  await hors(p, '#infoB'); await sleep(600); await p.$eval('#feuilleB', e => e.click()); await sleep(600);
  const d = (await txt(p, '#feuille')).replace(/\s+/g, ' ');
  const attendu = await p.evaluate(t => new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/\s+/g, ' '), recu);
  ok(d.includes('Programme reçu le ' + attendu) && !/à jour au|non synchronisé/.test(d), 'date : ' + d.slice(0, 160));
  await p.click('#feuille [data-fr="x"]'); await sleep(900); await retour(p);
  /* sans réseau, la feuille ne se dit pas à jour */
  await hors(p, '#infoB'); await sleep(600); await p.setOfflineMode(true); await p.$eval('#feuilleB', e => e.click()); await sleep(600);
  const h = await txt(p, '#feuille'); ok(/non synchronisé/.test(h) && !/à jour au/.test(h), 'hors ligne : ' + h.slice(0, 160)); await p.setOfflineMode(false);
  await open(p, { hash: 'v=vitrine123', db, query: '?local' }); ok(await p.$eval('#feuilleB', e => getComputedStyle(e).display === 'none'), 'visiteur : bouton affiché');
  return p;
});

T('E133', 'Affichage : Sombre et Clair forcés et gardés, Auto suit le téléphone, visiteur en Auto (#50)', async () => {
  const p = await page(); const tel = m => p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: m }]); await tel('light');
  /* note l'affichage au moment où la page commence à se dessiner : pas d'éclair de l'autre couleur */
  await p.evaluateOnNewDocument(() => new MutationObserver((_, o) => { if (document.body) { window.themeAuDessin = document.documentElement.dataset.theme || ''; o.disconnect(); } }).observe(document, { childList: true, subtree: true }));
  const coul = () => p.evaluate(() => [getComputedStyle(document.body).color, getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector('.landp')).fill].join(' '));
  const mode = () => p.evaluate(() => document.documentElement.dataset.theme || '');
  const presse = () => p.$$eval('#plusM [data-aff][aria-pressed="true"]', l => l.map(b => b.textContent).join());
  await open(p, { me: 'lea', db: DBE() }); const clair = await coul(); await reg(p);
  ok(await presse() === 'Auto', 'au départ : ' + await presse()); await p.$eval('#plusM [data-aff="dark"]', e => e.click()); await sleep(300);
  const sombre = await coul(); ok(await mode() === 'dark' && sombre !== clair && await presse() === 'Sombre', 'sombre : ' + sombre);
  ok(sombre.split('rgb').length === clair.split('rgb').length && sombre.split(') ').every((c, i) => c !== clair.split(') ')[i]), 'texte, fond ou carte inchangés : ' + clair + ' / ' + sombre);
  await shot(p, 'E133');
  await p.reload({ waitUntil: 'load' }); await sleep(1200); ok(await p.evaluate(() => window.themeAuDessin) === 'dark' && await coul() === sombre, 'choix perdu ou éclair à la réouverture');
  await reg(p); await p.$eval('#plusM [data-aff="light"]', e => e.click()); await tel('dark'); await sleep(300); ok(await coul() === clair, 'Clair sur un téléphone sombre : ' + await coul());
  await p.$eval('#plusM [data-aff=""]', e => e.click()); await sleep(300); ok(await mode() === '' && await coul() === sombre && await p.evaluate(() => localStorage.getItem('ion27:theme')) === null, 'Auto ne suit pas le téléphone');
  await tel('light'); await sleep(300); ok(await coul() === clair, 'Auto, téléphone repassé en clair');
  /* le journal des versions suit aussi ; sans invitation, le choix est là */
  await p.$eval('#plusM [data-aff="dark"]', e => e.click()); await p.$eval('#plusX', e => e.click()); await p.$eval('#spVer', e => e.click()); await sleep(300);
  ok(await p.$eval('#chgBox', e => getComputedStyle(e).backgroundColor) !== 'rgb(255, 255, 255)', 'journal des versions resté blanc');
  await open(p, { hash: 'sans-voyage', essai: true }); await reg(p); ok(await has(p, '#plusM [data-aff="dark"]'), 'choix absent sans invitation');
  /* lien qui porte les deux clés : c'est un équipier, son choix reste */
  await p.evaluate(() => localStorage.setItem('ion27:theme', 'dark')); await p.goto('about:blank'); await p.goto(BASE + '/index.html?local#k=demo&v=vitrine123', { waitUntil: 'load' }); await sleep(1200); ok(await mode() === 'dark', 'k= et v= : choix perdu');
  await open(p, { hash: 'sans-voyage', essai: true }); await p.evaluate(() => localStorage.setItem('ion27:theme', 'dark')); await p.reload({ waitUntil: 'load' }); await sleep(1200); await reg(p);
  /* choix changé dans un autre onglet : celui-ci suit */
  const p2 = await p.ctx.newPage(); await p2.goto(BASE + '/manifest.webmanifest'); await p2.evaluate(() => localStorage.setItem('ion27:theme', 'light')); await p2.close(); await sleep(400);
  ok(await mode() === 'light' && await presse() === 'Clair', 'autre onglet : ' + await mode() + ' ' + await presse());
  /* le même téléphone avec un choix gardé, ouvert par le lien visiteur */
  await p.evaluate(() => localStorage.setItem('ion27:theme', 'dark')); await p.goto('about:blank'); await p.goto(BASE + '/index.html?local#v=vitrine123', { waitUntil: 'load' }); await sleep(1200);
  ok(await mode() === '' && await coul() === clair, 'visiteur pas en Auto : ' + await coul()); await reg(p);
  ok(!await has(p, '#plusM [data-aff]'), 'visiteur : choix affiché');
  return p;
});

T('E150', 'Bouton de remarque visible et fenêtre claire ; « Plutôt dans Idées » garde le texte (#177)', async () => {
  let p;
  const dedans = (q) => q.$eval('#duoH .rem', b => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); });
  for (const [w, h] of [[375, 667], [390, 844], [412, 915]]) {
    if (p) await p.ctx.close(); p = await page({ width: w, height: h, isMobile: true, hasTouch: true });
    await open(p, { me: 'paul', db: { crew: CREW } });
    ok(await dedans(p), w + '×' + h + ' : bouton pas entier à l\'écran');
  }
  /* « à faire » long (skipper, vote ouvert, installation proposée) : le bouton reste au premier écran */
  for (const [w, h] of [[375, 667], [412, 915]]) {
    await p.ctx.close(); p = await page({ width: w, height: h, isMobile: true, hasTouch: true });
    await open(p, { sk: true, me: 'paul', db: { crew: CREW, polls: { p1: { q: 'Dîner ?', opts: ['A', 'B'], votes: {}, by: 'lea', at: Date.now(), closed: false } } }, query: '?local&phase=prep' });
    await p.$eval('#goInst', b => { b.hidden = false; }); await sleep(200);
    ok(await has(p, '#todoH .prep .cnt') && await dedans(p), w + '×' + h + ' : bouton hors écran avec « à faire » long');
  }
  await p.ctx.close(); p = await page(); await open(p, { hash: 'sans-voyage' });
  ok(!(await vis(p, '#duoH .rem')), 'bouton visible sans invitation');
  /* le crédit ne recouvre ni le bouton ni la version, même en défilant sur un petit écran */
  await p.ctx.close(); p = await page({ width: 320, height: 568, isMobile: true, hasTouch: true });
  await open(p, { me: 'paul', db: { crew: CREW } });
  const chevauche = () => p.evaluate(() => { const c = document.getElementById('spCred').getBoundingClientRect(); return ['spVer', 'goB', 'goInfo', 'todoH'].filter(i => { const r = document.getElementById(i).getBoundingClientRect(); return r.left < c.right && c.left < r.right && r.top < c.bottom && c.top < r.bottom; }); });
  for (const y of [0, 9999]) { await p.$eval('.spc', (e, y) => { e.scrollTop = y; }, y); await sleep(200); ok(!(await chevauche()).length, 'crédit sur : ' + await chevauche()); }
  await shot(p, 'E150');
  for (const phase of ['prep', 'trip']) {
    await p.ctx.close(); p = await page();
    await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=' + phase });
    await p.click('#duoH .rem'); await sleep(300);
    const d = await p.$eval('#retM', m => ({ t: m.textContent, clavier: document.activeElement.tagName === 'TEXTAREA', dans: m.contains(document.activeElement) }));
    ok(!d.clavier && d.dans, phase + ' : le clavier s\'ouvre seul ou la fenêtre n\'a pas le focus');
    ok(/Une plage, un resto/.test(d.t) && /avec ton prénom/.test(d.t) && /Les autres équipiers ne peuvent pas les lire/.test(d.t) && /les gardent et en font des tickets sans le prénom/.test(d.t), 'annonce incomplète : ' + d.t);
    await p.type('#retF textarea', 'Une plage à Meganisi'); await p.click('#retI'); await sleep(700);
    ok(!(await cls(p, '#retM', 'on')) && await cls(p, '#crewP', 'on') && await has(p, '#crT [data-ct="ideas"].on'), phase + ' : pas sur Idées');
    await retour(p);
    ok(!(await cls(p, '#splash', 'off')) && !(await cls(p, '#crewP', 'on')), phase + ' : « retour » ne ramène pas à l\'accueil');
    await p.click('#duoH .rem'); await sleep(300);
    ok(await p.$eval('#retF textarea', e => e.value) === 'Une plage à Meganisi', phase + ' : texte perdu');
  }
  /* depuis Équipage : même nom, même chemin vers Idées */
  await p.ctx.close(); p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await crew(p, 'crew');
  ok(await p.$eval('#crB [data-ret]', e => e.textContent.trim()) === '💬 Une remarque sur l\'appli ?', 'nom différent dans Équipage');
  await p.$eval('#crB [data-ret]', e => e.click()); await sleep(300); await p.click('#retI'); await sleep(500);
  ok(await cls(p, '#crewP', 'on') && await has(p, '#crT [data-ct="ideas"].on'), 'Équipage : pas sur Idées');
  /* hors ligne : on lit que le message partira avec le réseau */
  await p.$eval('#crT [data-home]', e => e.click()); await sleep(600);
  await p.click('#duoH .rem'); await sleep(300); await p.setOfflineMode(true);
  await p.type('#retF textarea', 'La carte reste vide'); await p.$eval('#retF .btn:not(.s)', e => e.click()); await sleep(400);
  ok(/partira avec le réseau/.test(await p.evaluate(() => document.body.innerText)), 'rien ne dit que le message partira plus tard');
  await p.setOfflineMode(false);
  return p;
});

/* #270 : un navigateur qui ne connaît pas light-dark() lit la feuille de styles comme si la fonction
   n'existait pas. On la renomme dans les styles de la page : mêmes effets (déclarations ignorées,
   @supports faux). Le fond de chaque panneau doit rester opaque et le texte lisible. */
const ancien = p => p.evaluate(() => { document.querySelectorAll('style').forEach(s => { s.textContent = s.textContent.replace(/light-dark\(/g, 'inconnue('); }); });
const fond = (p, s) => p.$eval(s, e => ({ bg: getComputedStyle(e).backgroundColor, ink: getComputedStyle(e).color }));
const opaque = c => /^rgb\(/.test(c);
const clarte = c => { const [r, g, b] = c.match(/\d+/g).map(Number); return (r * 299 + g * 587 + b * 114) / 1000; };
T('E151', 'Navigateur ancien sans light-dark() : panneaux opaques en clair, Urgences lisible, même avec Sombre choisi (#270)', async () => {
  const p = await page(); await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  await open(p, { me: 'paul', db: { crew: CREW } });
  const avant = await fond(p, '#infoP'); ok(opaque(avant.bg) && clarte(avant.bg) < 90, 'navigateur récent : le sombre automatique a disparu (' + avant.bg + ')');
  await ancien(p);
  await p.$eval('#urgTop', e => e.click()); await sleep(700); await shot(p, 'E151_urg');
  for (const s of ['#infoP', '#top', '#sheet', '#crewP']) {
    const f = await fond(p, s); ok(opaque(f.bg) && clarte(f.bg) > 200, s + ' : fond ' + f.bg); ok(clarte(f.ink) < 100, s + ' : texte ' + f.ink); }
  await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  const d = await fond(p, '#infoP'); ok(opaque(d.bg) && clarte(d.bg) > 200, 'Sombre choisi : fond ' + d.bg);
  ok((await p.evaluate(() => getComputedStyle(document.documentElement).colorScheme)) === 'light', 'champs sombres sur fond clair');
  const q = await page(); await q.evaluateOnNewDocument(() => { const f = CSS.supports.bind(CSS); CSS.supports = (...a) => /light-dark/.test(a.join()) ? false : f(...a); });
  await open(q, { me: 'paul', db: { crew: CREW } }); await reg(q); ok(!(await has(q, '#plusM [data-aff]')), 'choix Sombre proposé alors qu\'il ne ferait rien'); await q.ctx.close();
  return p;
});

T('E152', 'Hébergeur en erreur (503, 404) : la copie gardée passe devant ; sans copie, la réponse du serveur (#271)', async () => {
  const http = require('http'), path = require('path'), root = path.join(__dirname, '..', '..');
  let code = 0, marque = '';
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg' };
  const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html';
    if (code && f === '/index.html') { r.statusCode = code; r.setHeader('Content-Type', 'text/html'); return r.end('<p id="panne">erreur ' + code + '</p>'); }
    const abs = path.resolve(root, '.' + f); if (!abs.startsWith(root + path.sep)) { r.statusCode = 403; return r.end(); }
    fs.readFile(abs, (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream');
      r.end(f === '/index.html' && marque ? String(d).replace('<body>', '<body><i id="' + marque + '"></i>') : d); }); });
  await new Promise(ok => srv.listen(8768, '127.0.0.1', ok));
  const B = 'http://localhost:8768', brancher = p => { p.removeAllListeners('request'); p.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort()); };
  const p = await page(); brancher(p);
  try {
    await p.goto(B + '/index.html?local#k=demo', { waitUntil: 'load' }); await p.evaluate(() => navigator.serviceWorker.ready); await sleep(2500);
    await p.reload({ waitUntil: 'load' }); await sleep(2000);
    for (const c of [503, 404]) { code = c; await p.reload({ waitUntil: 'load' }); await sleep(800);
      ok(await has(p, '#goB') && !(await has(p, '#panne')), 'erreur ' + c + ' affichée à la place de la copie'); }
    code = 0; marque = 'neuf'; await p.reload({ waitUntil: 'load' }); await sleep(1500);
    ok(await has(p, '#neuf'), 'le serveur répond bien : la nouvelle version n\'arrive plus');
    /* sans copie gardée : nouveau profil, le serveur est en panne pendant que le service worker prend la main */
    await p.evaluate(async () => { for (const k of await caches.keys()) await (await caches.open(k)).delete('index.html', { ignoreSearch: true }); });
    code = 503; await p.reload({ waitUntil: 'load' }); await sleep(800);
    ok(await has(p, '#panne'), 'sans copie, la réponse du serveur doit s\'afficher');
  } finally { srv.closeAllConnections(); srv.close(); }
  p.errs = p.errs.filter(e => !/Failed to load|status of (404|503)/i.test(e));
  return p;
});

T('E153', 'Sans invitation : « Où partons-nous ? », coller le lien ou voir la démonstration ; ni relié ni visiteur ne le voient (#272, #479)', async () => {
  const p = await page(); await open(p, { hash: 'x', me: null });
  ok(await vis(p, '#lienH') && /Où partons-nous/.test(await txt(p, '#lienH')) && /Coller mon lien d'invitation/.test(await txt(p, '#lienB')), 'accueil sans voyage absent : ' + await txt(p, '#lienH'));
  ok((await p.$$eval('#accB > button:not([hidden])', a => a.map(e => e.id))).join() === 'goAcc,goPlus', 'barre sans voyage');
  ok((await p.$$eval('#voyT > button[id^="go"]:not([hidden])', a => a.map(e => e.id))).join() === 'goInfo', 'onglets sans voyage : seul « Infos »');
  ok(await vis(p, '#goDemo') && await p.$eval('#goDemo', e => e.getAttribute('href') === 'demo/'), 'démonstration absente');
  /* #496 : une personne désignée, sans lien, retrouve ses voyages avec Google */
  ok(await vis(p, '#goSso') && /avec Google/.test(await txt(p, '#goSso')), 'retrouver ses voyages absent');
  await p.click('#goSso'); await sleep(500); ok(await p.evaluate(() => !!document.querySelector('#vyP.on')), '« Mes voyages » ne s\'ouvre pas'); await p.evaluate(() => history.back()); await sleep(600);
  ok(!(await vis(p, '#goB')) && !(await vis(p, '#todoH')) && !(await vis(p, '#newsS')), 'l\'accueil d\'un voyage reste affiché');
  ok(!(await vis(p, '#lienOff')), 'annonce hors ligne affichée avec du réseau'); await shot(p, 'E153_accueil');
  await p.setOfflineMode(true); await p.evaluate(() => window.dispatchEvent(new Event('offline'))); await sleep(200);
  ok(await vis(p, '#lienOff') && /réseau pour rejoindre/.test(await txt(p, '#lienOff')), 'hors ligne non signalé');
  await p.setOfflineMode(false); await p.evaluate(() => window.dispatchEvent(new Event('online')));
  await p.click('#lienB'); await p.type('#lienF input', 'https://exemple/voyage'); await p.$eval('#lienF button', e => e.click()); await sleep(400);
  ok(/pas un lien d'invitation/.test(await txt(p, '#toast')), 'aucun message : ' + await txt(p, '#toast'));
  ok(await vis(p, '#lienF') && !(await p.evaluate(() => localStorage.getItem('ion27:k'))), 'quelque chose a changé');
  await p.$eval('#lienF input', e => { e.value = 'Viens ! https://exemple/#k=demo'; }); await p.$eval('#lienF button', e => e.click()); await sleep(1800);
  ok((await p.evaluate(() => localStorage.getItem('ion27:k'))) === 'demo' && !(await vis(p, '#lienH')), 'pas rejoint, ou ligne toujours là');
  await p.ctx.close();
  /* relié, avec le bonjour : titre et boutons restent calés en bas, sur la photo dégagée */
  const r = await page(); await open(r, { me: 'paul', db: { crew: CREW } }); ok(!(await vis(r, '#lienH')), 'ligne visible pour un équipier');
  const vide = await r.evaluate(() => innerHeight - document.querySelector('.spft').getBoundingClientRect().bottom); await shot(r, 'E153_relie');
  ok(vide < 140, 'accueil remonté : ' + Math.round(vide) + ' px vides en bas'); await r.ctx.close();
  const v = await page(); await open(v, { hash: 'v=vistest', query: '', k: 'none' }); ok(!(await vis(v, '#lienH')), 'ligne visible pour un visiteur'); await v.ctx.close();
  const s = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(s, { hash: 'x' }); await shot(s, 'E153_petit');
  ok(await vis(s, '#urgTop'), 'Urgences pas en haut sur petit écran'); await noOverflow(s, 'petit écran'); ok(await vis(s, '#goDemo'), 'démonstration absente sur petit écran');
  await s.$eval('#lienB', e => e.scrollIntoView()); await s.click('#lienB'); ok(await vis(s, '#lienF input'), 'bouton recouvert sur petit écran');
  return s;
});

/* ---------- lien d'invitation coupé (#282) ----------
   En démo, un voyage vide est normal : la note d'essai ion27:verif demande la même vérification que la vraie base. */
const verif = p => p.evaluate(() => localStorage.setItem('ion27:verif', '1')), clef = p => p.evaluate(() => localStorage.getItem('ion27:k'));
const colle = async (p, l, ms = 3500) => { await p.click('#lienB'); await p.type('#lienF input', l); await p.$eval('#lienF button', e => e.click()); await sleep(ms); };
const FAUXLIEN = /ne mène à aucun voyage/;
T('E282', 'Lien coupé collé : l\'appli dit qu\'il ne mène à aucun voyage et laisse recoller ; bon lien : on rejoint ; lien visiteur : la vue visiteur (#282)', async () => {
  const p = await page(); await open(p, { hash: 'x', db: { crew: CREW } }); await verif(p);
  await colle(p, 'https://exemple.test/#k=dem');
  ok(FAUXLIEN.test(await txt(p, '#lienH')) && /coupé/.test(await txt(p, '#lienH')), 'pas dit : ' + await txt(p, '#lienH')); ok(await clef(p) === null && !/k=/.test(p.url()), 'clé fausse gardée : ' + await clef(p) + ' ' + p.url()); ok(await vis(p, '#lienB') && !(await cls(p, '#whoM', 'on')), 'on ne peut pas recoller');
  await shot(p, 'E282-coupe'); await noOverflow(p, 'accueil');
  await p.$eval('#goCrew', e => e.click()); await sleep(500); ok(FAUXLIEN.test(await txt(p, '#crB')) && await has(p, '#joinF'), 'espace équipage : ' + (await txt(p, '#crB')).slice(0, 200)); await hors(p, '#crX'); await sleep(400);
  await colle(p, 'Viens ! https://exemple.test/#k=demo'); ok(await clef(p) === 'demo' && !(await vis(p, '#lienH')), 'bon lien pas rejoint : ' + await txt(p, '#lienH')); ok(!(await p.evaluate(() => localStorage.getItem('ion27:avant'))), 'bon lien : note restée'); await sleep(2500); ok(await cls(p, '#whoM', 'on'), 'prénom pas demandé sur le bon lien'); await p.keyboard.press('Escape');
  await p.reload(); await sleep(1500); ok(await clef(p) === 'demo' && !FAUXLIEN.test(await txt(p, '#lienH') + await txt(p, '#toast')), 'message revenu');
  await p.ctx.close();
  const v = await page(); await open(v, { hash: 'x' }); await verif(v); await colle(v, 'https://exemple.test/#v=vistest', 2500);
  ok(await cls(v, 'html', 'isVis') && !(await clef(v)), 'vue visiteur pas ouverte : ' + v.url()); return v;
});
T('E2820', 'Lien coupé touché sur un téléphone déjà relié : il garde son voyage, son prénom et ses données, et l\'appli le dit (#282)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW, bring: { b1: { t: 'Masque', at: 1 } } } }); await verif(p);
  await p.evaluate(() => { location.hash = 'k=dem'; }); await sleep(4000);
  ok(await clef(p) === 'demo' && FAUXLIEN.test(await txt(p, '#toast')) && /gardes ton voyage/.test(await txt(p, '#toast')), 'pas revenu ou pas dit : ' + await clef(p) + ' · ' + await txt(p, '#toast')); ok(/Paul/.test(await txt(p, '#splash')), 'prénom perdu');
  await crew(p, 'bring'); ok(/Masque/.test(await txt(p, '#crB')), 'données perdues'); await hors(p, '#crX'); await sleep(400);
  /* relancée depuis l'icône : toujours le bon voyage, et le message ne revient pas */
  await p.goto('about:blank'); await p.goto(BASE + '/index.html?local', { waitUntil: 'load' }); await sleep(1500); ok(await clef(p) === 'demo' && /Paul/.test(await txt(p, '#splash')) && !FAUXLIEN.test(await txt(p, '#toast')), 'à la réouverture');
  /* le skipper n'est jamais mis en doute : il peut préparer un voyage neuf */
  await p.evaluate(() => { location.hash = 'k=neuf&s=codeskipper123'; }); await sleep(4000); ok(await clef(p) === 'neuf' && !FAUXLIEN.test(await txt(p, '#toast')), 'lien du skipper refusé');
  /* rôle illisible : on ne sait pas, donc on ne dit rien */
  await p.evaluate(() => { localStorage.setItem('ion27:noowner', '1'); location.hash = 'k=inconnu'; }); await sleep(4000); ok(await clef(p) === 'inconnu' && !FAUXLIEN.test(await txt(p, '#toast')), 'déclaré faux sans réponse'); return p;
});
T('E2821', 'Lien touché hors ligne : jamais déclaré faux avant la réponse ; on peut revenir à son voyage tout de suite (#282)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await verif(p); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload({ waitUntil: 'load' }); await sleep(2000);
  await p.setOfflineMode(true); await p.evaluate(() => { location.hash = 'k=dem'; }); await sleep(5000);
  ok(await clef(p) === 'dem' && !FAUXLIEN.test(await txt(p, '#toast') + await txt(p, '#lienH')), 'déclaré faux hors ligne : ' + await txt(p, '#lienH')); ok(/pas encore vérifié/.test(await txt(p, '#lienH')) && await vis(p, '#lienR'), 'pas de retour proposé : ' + await txt(p, '#lienH')); await shot(p, 'E2821-attente');
  await p.click('#lienR'); await sleep(4000);
  /* le retour recharge la page : sur une machine chargée il dépasse parfois 4 s, on l'attend 20 s au plus */
  for (let i = 0; i < 40 && !(await clef(p).catch(() => '') === 'demo' && /Paul/.test(await txt(p, '#splash') || '')); i++) await sleep(500);
  ok(await clef(p) === 'demo' && /Paul/.test(await txt(p, '#splash')) && !FAUXLIEN.test(await txt(p, '#toast')), 'pas revenu : ' + await clef(p));
  /* touché hors ligne et laissé ouvert, rôle pas encore lu : le réseau revient, le verdict vient sans rien rouvrir */
  await p.evaluate(() => localStorage.setItem('ion27:noowner', '1')); await p.evaluate(() => { location.hash = 'k=dem'; }); await sleep(4000); await p.setOfflineMode(false); await sleep(1500); ok(await clef(p) === 'dem', 'conclu sans connaître le rôle');
  await p.evaluate(() => { localStorage.removeItem('ion27:noowner'); dispatchEvent(new Event('online')); }); await sleep(4000); ok(await clef(p) === 'demo' && FAUXLIEN.test(await txt(p, '#toast')), 'réseau revenu : pas de verdict : ' + await clef(p) + ' · ' + await txt(p, '#toast'));
  p.errs = p.errs.filter(e => !/Failed to load|net::|fetch/i.test(e)); return p;
});

T('E2822', 'Lien touché hors ligne : le réseau revient pile au moment de « Revenir à mon voyage », rien n\'est dit de faux (#630)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await verif(p); await p.evaluate(() => localStorage.setItem('ion27:noowner', '1')); await p.evaluate(() => { location.hash = 'k=dem'; });
  await p.waitForSelector('#lienR', { timeout: 15000 });
  /* dans le même instant : le toucher, puis la réponse du serveur, avant que la page ne soit partie */
  await Promise.all([p.waitForNavigation({ waitUntil: 'load' }), p.evaluate(() => { document.querySelector('#lienR').click(); localStorage.removeItem('ion27:noowner'); dispatchEvent(new Event('online')); })]); await sleep(2500);
  ok(await clef(p) === 'demo' && !FAUXLIEN.test(await txt(p, '#toast')), 'lien dit faux après un retour voulu : ' + await clef(p) + ' · ' + await txt(p, '#toast')); return p;
});

/* ---------- jour affiché, saisies gardées, votes et résas (audit de la 3.0.0) ---------- */
T('E249', 'Appli restée ouverte la nuit : au retour, le jour du jour ; pas pendant une fiche ou une saisie, ni si on regarde un autre jour le même jour (#249)', async () => {
  const p = await page(); await faireDate(p, '2027-08-24T21:00:00+03:00'); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await enter(p);
  const jour = () => p.$eval('#dayBar .dseg.on', e => e.dataset.d), nuit = () => p.evaluate(() => window.__avance(864e5)), aujourdhui = () => p.$eval('#dayBar .auj', e => e.dataset.d);
  await p.$eval('#dayBar [data-d="lun"]', e => e.click()); await sleep(600); await revenir(p); await sleep(400); ok(await jour() === 'lun', 'jour choisi changé dans la même journée : ' + await jour());
  await nuit(); await revenir(p); await sleep(700); ok(await jour() === 'mer' && await aujourdhui() === 'mer', 'mercredi : ' + await jour() + ', aujourd\'hui ' + await aujourdhui()); ok(await has(p, '#cards .card'), 'pas de cartes');
  /* une fiche ouverte : rien ne bouge dessous ; le retour suivant, fiche fermée, passe au jour */
  await p.$eval('#cards .card:not(.ovc)', e => e.click()); await sleep(700); ok(await cls(p, '#sheet', 'on'), 'fiche pas ouverte'); await nuit(); await revenir(p); await sleep(500); ok(await cls(p, '#sheet', 'on') && await jour() === 'mer', 'fiche fermée ou jour changé'); await p.click('#shX'); await sleep(500); await revenir(p); await sleep(500); ok(await jour() === 'jeu', 'jeudi : ' + await jour());
  /* une saisie en cours, panneau ouvert */
  await crew(p, 'polls'); await p.type('#crB form[data-f="poll"] [name="q"]', 'Dîner ?'); await nuit(); await revenir(p); await sleep(500); ok(await jour() === 'jeu' && await p.$eval('#crB form[data-f="poll"] [name="q"]', e => e.value) === 'Dîner ?', 'saisie dérangée'); return p;
});
T('E248', '« Nouveau spot » depuis une journée : la croix, le retour du téléphone et Échap ramènent à la journée telle que tapée (#248)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await enter(p); let demandes = 0, reponse = true; p.removeAllListeners('dialog'); p.on('dialog', d => { demandes++; reponse ? d.accept() : d.dismiss(); });
  await p.click('#dayBar [data-d="lun"]'); await sleep(700); await p.$eval('#cards [data-eday="lun"]', e => e.click()); await sleep(500);
  await p.$eval('#dayF [name="t"]', e => { e.value = 'Lundi changé'; e.dispatchEvent(new Event('input', { bubbles: true })); }); const titre = () => p.$eval('#dayF [name="t"]', e => e.value).catch(() => null);
  const poser = async () => { await p.$eval('#shB [data-a="newSpot"]', e => e.click()); await sleep(900); await p.$eval('#shB [data-xmap]', e => e.click()); await sleep(500); await p.mouse.click(200, 250); await sleep(500); await p.click('#placeOk'); await sleep(600); ok(await has(p, '#edF'), 'fiche du nouveau spot pas ouverte'); };
  for (const [quoi, geste] of [['croix', () => p.$eval('#shX', e => e.click())], ['retour', () => p.goBack().catch(() => {})], ['Échap', () => p.keyboard.press('Escape')]]) { await poser(); await geste(); await sleep(700); ok(await titre() === 'Lundi changé' && await cls(p, '#sheet', 'on'), quoi + ' : journée perdue (' + await titre() + ')'); }
  ok(!demandes, 'question posée sans rien de saisi dans le spot'); /* un nom tapé : on demande, et refuser garde la fiche du spot */
  await poser(); await p.type('#edF [name="name"]', 'Crique'); reponse = false; await p.$eval('#shX', e => e.click()); await sleep(500); ok(demandes === 1 && await p.$eval('#edF [name="name"]', e => e.value).catch(() => '') === 'Crique', 'nom du spot perdu (' + demandes + ')');
  reponse = true; await p.$eval('#shX', e => e.click()); await sleep(600); ok(await titre() === 'Lundi changé', 'journée perdue après accord'); return p;
});
T('E2480', 'Fiche du bateau en cours de saisie : ce qui arrive des autres ne l\'efface pas et n\'est pas écrasé ; changer de rubrique demande (#248)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); let demandes = 0, reponse = false; p.removeAllListeners('dialog'); p.on('dialog', d => { demandes++; reponse ? d.accept() : d.dismiss(); });
  await p.$eval('#infoB', e => e.click()); await sleep(500); await p.$eval('#itabs [data-t="sec"]', e => e.click()); await p.$eval('#secP [data-sec="bateau"]', e => e.click()); await sleep(300);
  const v = n => p.$eval('#boatF [name="' + n + '"]', e => e.value).catch(() => null); await p.type('#boatF [name="indicatif"]', 'SVABC');
  const recu = o => arrive(p, (db, o) => { db.boat = db.boat || {}; Object.keys(o).forEach(c => { db.boat[c] = { v: o[c] }; }); }, o); await p.evaluate(() => document.activeElement.blur());
  const forme = await p.evaluate(() => { const f = document.querySelector('#boatF'); f.elements.nom.value = 'Essai'; f.requestSubmit(); return new Promise(o => setTimeout(() => o(JSON.parse(localStorage.getItem('ion27db:demo')).boat), 500)); }); ok(forme, 'fiche pas enregistrée');
  /* la même fiche, changée par un autre téléphone : le nom arrive, l'indicatif que je tape reste */
  const change = (nom) => arrive(p, (db, nom) => { const t = JSON.stringify(db.boat).replace(/Essai|Sirène|Dauphin/g, nom); db.boat = JSON.parse(t); }, nom);
  await p.$eval('#boatF [name="indicatif"]', e => { e.focus(); e.value = 'SVXYZ'; e.dispatchEvent(new Event('input', { bubbles: true })); }); await change('Sirène'); ok(await v('indicatif') === 'SVXYZ' && await v('nom') === 'Sirène', 'doigt dans le champ : ' + await v('indicatif') + ' / ' + await v('nom'));
  /* le doigt dans le nom, sans y toucher : il prend ce qui arrive */
  await p.focus('#boatF [name="nom"]'); await change('Dauphin'); ok(await v('nom') === 'Dauphin', 'nom reçu ignoré : ' + await v('nom')); await change('Sirène');
  await p.evaluate(() => document.activeElement.blur()); await change('Dauphin'); ok(await v('indicatif') === 'SVXYZ' && await v('nom') === 'Dauphin', 'doigt ailleurs : ' + await v('indicatif') + ' / ' + await v('nom'));
  await p.$eval('#secP [data-sec="vhf"]', e => e.click()); await sleep(300); ok(demandes === 1 && await v('indicatif') === 'SVXYZ', 'rubrique changée sans demander (' + demandes + ')');
  await p.$eval('#boatF', f => f.requestSubmit()); await sleep(500); const b = await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('ion27db:demo')).boat)); ok(/Dauphin/.test(b) && /SVXYZ/.test(b), 'enregistrement : ' + b); void recu; return p;
});
T('E2481', 'Nouvelle version de l\'appli : pas de rechargement tant qu\'un brouillon attend, même panneau fermé (#248)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload({ waitUntil: 'load' }); await sleep(2000);
  await carnet(p); await p.$eval('#cnB .cnplus', e => e.click()).catch(() => {}); await sleep(500); await p.$eval('#cnB form[data-f="carnet"] textarea', e => { e.value = 'Brouillon'; e.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(200);
  await p.evaluate(() => { document.getElementById('infoP').classList.remove('on'); document.getElementById('scrim').classList.remove('on'); document.activeElement.blur(); window.__la = 1; navigator.serviceWorker.dispatchEvent(new Event('controllerchange')); }); await sleep(2000);
  ok(await p.evaluate(() => window.__la) === 1 && /prochaine ouverture/.test(await txt(p, '#toast')), 'rechargée malgré le brouillon'); return p;
});
T('E472', 'Vote : deux fois le même choix n\'en fait qu\'un, et il en faut deux différents ; Résas : la liste seule, le formulaire à la demande et gardé (#472)', async () => {
  const p = await page(NARROW); await open(p, { me: 'paul', db: { crew: CREW, docs: { d1: { cat: 'vol', t: 'Vol de Léa', by: 'lea', at: 1 } } } }); await crew(p, 'polls'); const F = '#crB form[data-f="poll"]', base = () => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('ion27db:demo')).polls || {}));
  await p.type(F + ' [name="q"]', 'Où dîner ?'); await p.type(F + ' [name="o"]', 'Port\n port '); await p.$eval(F, f => f.requestSubmit()); await sleep(500);
  ok(/deux choix différents/.test(await txt(p, '#toast')) && !(await base()).length, 'vote à un choix accepté'); ok(await p.$eval(F + ' [name="q"]', e => e.value) === 'Où dîner ?' && /Port/.test(await p.$eval(F + ' [name="o"]', e => e.value)), 'saisie perdue');
  await p.type(F + ' [name="o"]', '\nBord'); await p.$eval(F, f => f.requestSubmit()); await sleep(500); const b = await base(); ok(b.length === 1 && b[0].opts.join('|') === 'Port|Bord', 'choix : ' + JSON.stringify(b));
  await ctab(p, 'docs'); const D = '#crB form[data-f="doc"]'; ok(/Vol de Léa/.test(await txt(p, '#crB')) && !(await has(p, D)) && await vis(p, '#crB [data-a2="docN"]'), 'formulaire affiché d\'office'); await shot(p, 'E472-liste');
  await docNew(p); await p.type(D + ' [name="t"]', 'Taxi'); await arrive(p, db => { db.docs.d2 = { cat: 'loc', t: 'Voiture', by: 'lea', at: 2 }; }); ok(/Voiture/.test(await txt(p, '#crB')) && await p.$eval(D + ' [name="t"]', e => e.value).catch(() => '') === 'Taxi', 'saisie perdue à l\'arrivée d\'une info'); await shot(p, 'E472-formulaire');
  { const o = await p.evaluate(() => [document.querySelector('#crB form[data-f="doc"]').previousElementSibling.getBoundingClientRect().top, document.querySelector('#crT').getBoundingClientRect().bottom]); ok(o[0] >= o[1] - 1, 'titre du formulaire caché sous les onglets : ' + o); }
  await p.$eval(D + ' [data-a2="docX"]', e => e.click()); await sleep(400); ok(!(await has(p, D)), 'Annuler ne referme pas');
  /* ouvert sans rien écrire, puis quitté : on retrouve la liste */
  await docNew(p); await ctab(p, 'crew'); await ctab(p, 'docs'); ok(!(await has(p, D)), 'formulaire vide resté ouvert'); return p;
});

T('E485', 'Deux refus anciens, dans deux voyages : les deux sont dits, un prénom perdu aussi ; double toucher « Ajouter » : pas d\'autre fiche ; lien collé : une nouvelle version ne recharge pas (#485)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW, docs: { d1: { cat: 'vol', t: 'Vol de Léa', by: 'paul', at: 1 } } } });
  /* ce qu'une ouverture précédente a noté sans réponse, ici et dans un autre voyage ; la base ne l'a pas */
  await p.evaluate(() => new Promise((ok, non) => { const o = indexedDB.open('ion27-attente', 1); o.onupgradeneeded = () => o.result.createObjectStore('a'); o.onerror = non; o.onsuccess = () => { const t = o.result.transaction('a', 'readwrite'), n = (v, x) => t.objectStore('a').put({ quoi: 'À apporter', texte: x, img: '', at: 1, ou: ['bring', 'x' + v], veut: { m: 'maj', f: { t: 'z' } } }, v + '/1'); n('demo', 'Enceinte'); n('autre', 'Palmes'); t.oncomplete = () => { o.result.close(); ok(); }; }; }));
  await p.reload({ waitUntil: 'load' }); await sleep(4000); const dit = await txt(p, '#toast');
  ok(/Enceinte/.test(dit) && /Palmes/.test(dit) && /autre voyage/.test(dit), 'un refus manque : ' + dit);
  /* le second toucher d'un double toucher tombe sur la liste revenue sous le doigt */
  await crew(p, 'docs'); await docNew(p); const D = '#crB form[data-f="doc"]'; await p.type(D + ' [name="t"]', 'Taxi');
  await p.evaluate(() => { document.querySelector('#crB form[data-f="doc"]').requestSubmit(); document.querySelector('#crB [data-a2="docE"]').click(); }); await sleep(100);
  ok(!(await has(p, D)), 'une autre fiche s\'est ouverte'); await sleep(700); await p.$eval('#crB [data-a2="docE"]', e => e.click()); await sleep(300); ok(await has(p, D), 'la fiche ne s\'ouvre plus du tout');
  await p.ctx.close();
  /* le prénom, écrit sans réseau puis refusé après la fermeture : dit à la réouverture (la démo ne refuse rien : on l'ôte de sa base) */
  const q = await page(); await open(q, { db: { crew: CREW }, wait: 3000 }); await q.setOfflineMode(true);
  await q.evaluate(() => { const f = document.querySelector('#whoF'); f.elements.n.value = 'Zoé'; f.requestSubmit(); }); await sleep(1000); await q.goto('about:blank'); await q.setOfflineMode(false);
  await q.goto(BASE + '/index.html?local#k=none', { waitUntil: 'load' }); await q.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); Object.keys(d.crew).forEach(k => { if (d.crew[k].name === 'Zoé') delete d.crew[k]; }); localStorage.setItem('ion27db:demo', JSON.stringify(d)); });
  await q.goto('about:blank'); await q.goto(BASE + '/index.html?local#k=demo', { waitUntil: 'load' }); await sleep(4000); ok(/Prénom · Zoé/.test(await txt(q, '#toast')), 'prénom perdu sans un mot : ' + await txt(q, '#toast')); await q.ctx.close();
  /* idée écartée sans réseau puis refusée : l'appli lit « del: 0 » là où la base n'a rien, le refus est quand même dit */
  const r = await page(); await open(r, { me: 'paul', db: { crew: CREW, ideas: { i1: { t: 'Grotte bleue', by: 'paul', at: 1 } } } }); await r.setOfflineMode(true);
  await crew(r, 'ideas'); await r.$eval('#crB [data-id="i1"]', e => e.click()); await sleep(700); await r.$eval('[data-a="delIdea"]', e => e.click()); await sleep(800); await r.goto('about:blank'); await r.setOfflineMode(false);
  await r.goto(BASE + '/index.html?local#k=none', { waitUntil: 'load' }); await r.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); delete d.ideas.i1.del; localStorage.setItem('ion27db:demo', JSON.stringify(d)); });
  await r.goto('about:blank'); await r.goto(BASE + '/index.html?local#k=demo', { waitUntil: 'load' }); await sleep(4000); ok(/Grotte bleue/.test(await txt(r, '#toast')), 'idée écartée, refusée sans un mot : ' + await txt(r, '#toast')); await r.ctx.close();
  const s = await page(); await open(s, { hash: 'x' }); await s.evaluate(() => navigator.serviceWorker.ready); await s.reload({ waitUntil: 'load' }); await sleep(2000);
  await s.click('#lienB'); await s.type('#lienF input', 'https://exemple.test/#k=demo');
  await s.evaluate(() => { document.activeElement.blur(); window.__la = 1; navigator.serviceWorker.dispatchEvent(new Event('controllerchange')); }); await sleep(2000);
  ok(await s.evaluate(() => window.__la) === 1 && await s.$eval('#lienF input', e => e.value).catch(() => '') === 'https://exemple.test/#k=demo', 'lien collé perdu'); return s;
});

T('E181', 'Badges : gagné en grand avec son nom, « déjà gagné » au rejeu, ronds vides ou pleins dans la liste (#181)', async () => {
  const p = await page({ width: 375, height: 667, isMobile: true, hasTouch: true }); await open(p, { me: 'lea', db: { crew: CREW } });
  await p.$eval('#goCrew', e => e.click()); await sleep(600); await ctab(p, 'jeu');
  const carte = id => p.$eval('#crB .sgame[data-rub="' + id + '"], #crB .sgame[data-play="' + id + '"]', b => { const m = b.querySelector('.med'), s = getComputedStyle(m);
    return { etat: b.querySelector('i').textContent, rond: m.textContent, trait: s.borderTopStyle, coche: getComputedStyle(m, '::after').content, muet: m.getAttribute('aria-hidden') }; });
  let c = await carte('chaine');
  ok(c.etat === 'à gagner' && c.rond === '' && c.trait === 'dashed' && c.coche === 'none' && c.muet === 'true', 'à gagner : ' + JSON.stringify(c));
  await shot(p, 'E181-liste-avant');
  /* hors ligne : le badge se voit quand même */
  await p.setOfflineMode(true);
  let t = await qzPlay(p, 'chaine', 1);
  ok(/Badge gagné : .+5 sur 5 · ● 1 erreur/.test(t), 'fin : ' + t);
  const grand = await p.$eval('#qzEnd .bwin .med', m => ({ l: m.getBoundingClientRect().width, d: m.textContent }));
  ok(grand.l >= 100 && grand.d, 'dessin pas en grand : ' + JSON.stringify(grand));
  await shot(p, 'E181-gagne'); await noOverflow(p, 'Badge gagné');
  c = await carte('chaine');
  ok(/^gagné/.test(c.etat) && c.rond && c.trait === 'solid' && c.coche.includes('✓'), 'gagné : ' + JSON.stringify(c));
  await p.$eval('#qzEnd [data-play]', e => e.click()); await sleep(300);
  await qzPlayFin(p, 'chaine'); await sleep(620);
  ok(/Badge déjà gagné : /.test(await txt(p, '#qzEnd')), 'rejeu : ' + await txt(p, '#qzEnd'));
  /* rater une série déjà gagnée ne fait pas croire qu'on a perdu le badge */
  await p.$eval('#qzEnd [data-play]', e => e.click()); await sleep(300);
  for (let n = 0; n < qzOf('chaine').length; n++) { await qzAnswer(p, 'chaine', n >= 2); await qzClick(p, '#qzN'); } await sleep(620);
  t = await txt(p, '#qzEnd'); ok(/Ton badge reste gagné/.test(t) && !/Il en faut/.test(t) && !(await has(p, '#qzEnd .bwin')), 'raté après gagné : ' + t);
  await p.setOfflineMode(false);
  /* une ligne par badge : rond, nom, état côte à côte */
  const ligne = await p.$eval('#crB .sgame[data-rub="chaine"]', b => { const [m, n, i] = ['.med', 'b', 'i'].map(q => b.querySelector(q).getBoundingClientRect()); return m.right <= n.left && n.right <= i.left; });
  ok(ligne, 'rond, nom et état ne sont pas sur une ligne');
  await p.$eval('#crB .sgame[data-rub="chaine"]', e => e.scrollIntoView({ block: 'center' })); await shot(p, 'E181-liste-apres'); await noOverflow(p, 'Liste des badges');
  return p;
});

/* finit une épreuve du bord lancée : essaie les choix jusqu'au résultat */
async function epFin(p) {
  for (let n = 0; n < 60 && await p.$('#crB .schoix'); n++) {
    const avant = await txt(p, '#crB h3'), ks = await p.$$eval('#crB .schoix:not(:disabled)', l => l.map(b => b.dataset.k));
    for (const k of ks) { await p.$eval('#crB .schoix[data-k="' + k + '"]', e => e.click()); await sleep(40);
      if (!(await p.$('#crB .schoix')) || (await txt(p, '#crB h3')) !== avant || !/Essaie encore|Pas encore/.test(await txt(p, '#crB'))) break; }
  }
}
T('E285', 'Fin d\'épreuve : « Rejouer », pas de « Badge gagné » avant l\'équipage, phrases sous le podium (#285)', async () => {
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { me: 'lea', db: { crew: CREW } });
  await p.$eval('#goCrew', e => e.click()); await sleep(600); await ctab(p, 'jeu');
  for (const id of ['ordre', 'epeler']) {
    await p.$eval('#crB .sgame[data-play="' + id + '"]', e => { e.closest('details').open = true; e.click(); }); await sleep(200); await epFin(p);
    const r = '#qzEnd [data-play="' + id + '"]';
    ok((await txt(p, r)) === 'Rejouer', id + ' : pas de « Rejouer »');
    await p.$eval(r, e => e.click()); await sleep(100); ok(await has(p, '#qzEnd'), id + ' : un double appui relance');
    await noOverflow(p, 'Fin ' + id); await shot(p, 'E285-' + id); await sleep(620);
    await p.$eval(r, e => e.click()); await sleep(50);
    ok(/^1 sur /.test(await txt(p, '#crB .hint2')) && !(await has(p, '#qzEnd')), id + ' : épreuve non relancée');
    /* le double appui sur « Rejouer » ne touche pas l'épreuve relancée : aucun choix pris tout de suite */
    await p.$$eval('#crB .schoix', l => l.forEach(b => b.click()));
    ok(!/Essaie encore|Pas encore/.test(await txt(p, '#crB')) && /^1 sur /.test(await txt(p, '#crB .hint2')) && !/1\. /.test(await txt(p, '#crB .schoix')), id + ' : double appui pris pour un choix');
    await p.$eval('#crB [data-quit]', e => e.click()); await sleep(620);
  }
  await p.ctx.close();
  /* téléphone neuf : l'équipage n'a jamais été reçu */
  const n = await page(); await open(n, { db: { crew: {} } });
  await n.evaluate(() => { localStorage.removeItem('ion27:got:crew:demo'); localStorage.setItem('ion27:cache', '1'); });
  await n.reload({ waitUntil: 'load' }); await sleep(1500); await ferme(n).catch(() => {});
  await crew(n); await ferme(n).catch(() => {}); await ctab(n, 'jeu');
  await n.$eval('#crB .sgame[data-play="ordre"]', e => e.click()); await sleep(200); await epFin(n);
  let t = await txt(n, '#qzEnd'); ok(/Épreuve réussie : /.test(t) && !/Badge gagné/.test(t), 'avant l\'équipage : ' + t); await n.ctx.close();
  /* après le départ, sans prénom */
  const a = await page(); await open(a, { db: { crew: CREW }, query: '?local&phase=trip' });
  await ferme(a).catch(() => {}); await crew(a); await ferme(a).catch(() => {}); await ctab(a, 'jeu');
  await jeu(a, 'classement'); t = await txt(a, '#crB'); ok(!/Choisis ton prénom|pas au classement/.test(t) && /Classement final/.test(t), 'après le départ : ' + t); await a.ctx.close();
  /* 4e avec les points du podium : seul le chrono les sépare (#410) */
  const cles = QUIZ.flatMap(s => s.quiz.map(q => s.id + '_' + q.id));
  const autre = { a: { [cles[0]]: 110, [cles[1]]: 110 } };
  const podium = async (lea, re, quoi) => { const b = await page(); await open(b, { me: 'lea', db: { crew: { ...CREW, zoe: { name: 'Zoé' } }, quiz: { fran: autre, paul: autre, zoe: autre, lea } } }); await jeu(b, 'classement');
    const t = await txt(b, '#myRank'); ok(re.test(t), quoi + ' : ' + t); await b.ctx.close(); };
  await podium({ a: { [cles[0]]: 100 } }, /Le podium est à 10 points de toi/, 'écart');
  await podium({ a: { [cles[0]]: 100, [cles[1]]: 100 } }, /À égalité avec le podium : il faut aller plus vite/, 'égalité');
  /* toutes les questions jouées, aucun point */
  const rate = Object.fromEntries(cles.map(k => [k, 1]));
  const z = await page(); await open(z, { me: 'lea', db: { crew: CREW, quiz: { lea: { a: rate } } } }); await jeu(z, 'classement');
  t = await txt(z, '#myRank'); ok(/Pas encore de points : finis une série ou une manœuvre/.test(t) && /points à prendre/.test(t), 'zéro point : ' + t); await z.ctx.close();
  /* seul à avoir des points, mais pas le premier à jouer */
  const k = 'chaine_' + qzOf('chaine')[0].id;
  const q = await page(); await open(q, { me: 'lea', db: { crew: CREW, quiz: { lea: { a: { [k]: 130 } }, paul: { a: { [k]: 1 } } } } }); await jeu(q, 'classement');
  t = await txt(q, '#myRank'); ok(/^Seul au classement : 10 points en 12 s/.test(t), 'seul : ' + t);
  /* dix erreurs sur une série : la liste tient à 360 px */
  const x = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(x, { me: 'lea', db: { crew: CREW, quiz: { lea: { m: { 'chaine:5:10:200': 1 } } } } }); await crew(x); await ctab(x, 'jeu');
  await x.$$eval('#crB details.qfam', l => l.forEach(d => { d.open = true; })); ok(/10 erreurs/.test(await txt(x, '#crB .sgame[data-rub="chaine"]')), 'erreurs dans la liste');
  await noOverflow(x, 'Liste 10 erreurs'); await shot(x, 'E285-erreurs'); await x.ctx.close();
  return q;
});

T('E377', 'Fin d\'épreuve sans prénom : « Épreuve réussie », ni badge ni super badge annoncé ; le badge suit sur la fiche au choix du prénom (#377)', async () => {
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { db: { crew: CREW } });
  /* l'autre épreuve déjà gagnée ici : celle-ci complète la catégorie, donc un super badge serait annoncé */
  await p.evaluate(() => localStorage.setItem('ion27:brevet', '["epeler"]'));
  await ferme(p).catch(() => {}); await crew(p); await ferme(p).catch(() => {}); await ctab(p, 'jeu');
  await p.$eval('#crB .sgame[data-play="ordre"]', e => { e.closest('details').open = true; e.click(); }); await sleep(200); await epFin(p);
  let t = await txt(p, '#qzEnd'); ok(/Épreuve réussie : /.test(t) && !/Badge gagné|Super badge/.test(t), 'sans prénom : ' + t);
  await noOverflow(p, 'Fin sans prénom'); await shot(p, 'E377-sans-prenom'); await sleep(620);
  await p.$eval('#myRank [data-a="who"]', e => e.click()); await sleep(400); await quiEs(p, 'Nina'); await sleep(500);
  const badges = await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('ion27db:demo')).crew).find(m => m.name === 'Nina').badges);
  ok(badges && badges.includes('ordre') && badges.includes('epeler'), 'fiche : ' + JSON.stringify(badges));
  await p.ctx.close();
});

T('E236', 'Badges par catégorie : total, super badge à la dernière série seulement, visible dans l\'équipage (#236)', async () => {
  const cr = JSON.parse(JSON.stringify(CREW)); cr.lea.badges = ['annexe', 'faux']; cr.paul.badges = ['chaine', 'poser', 'relever', 'orin', 'quai', 'port'];
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { me: 'lea', db: { crew: cr } });
  await p.$eval('#goCrew', e => e.click()); await sleep(600); await ctab(p, 'jeu');
  const eau = () => p.$eval('#crB [data-fam="f-eau"] summary', s => ({ t: s.querySelector('.cat > span').textContent, or: s.querySelector('.med.sup').classList.contains('on') }));
  await jeu(p, 'badges'); ok(/Mes badges : 1 sur 32/.test(await txt(p, '#mesBadges')), 'total : ' + await txt(p, '#mesBadges'));
  ok((await p.$$('#crB .mbt')).length === 21 && (await p.$$('#crB .mbo')).length === 11 && (await p.$$('#crB .mbt.ok')).length === 1, 'les badges sur la page');
  await shot(p, 'E236_badges');
  await toucher(p, '#crB .mbt[data-mbk="chaine"]'); ok(/La chaîne/.test(await txt(p, '#crB .mbf b')) && /Aussi à bord : Paul/.test(await txt(p, '#crB .mbf')), 'fiche de la chaîne : ' + await txt(p, '#crB .mbf'));
  ok(await p.$eval('#crB .mbf', e => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.left + r.width / 2, r.bottom - 8)); }), 'fiche du badge cachée sous la barre');
  await toucher(p, '#crB [data-mbvue="bord"]');
  ok(/À bord : 7 sur 32/.test(await txt(p, '#mesBadges')) && (await txt(p, '#crB .mbt[data-mbk="annexe"] em')) === '1' && (await p.$$('#crB .mbo em')).length === 11, 'à bord : ' + await txt(p, '#mesBadges'));
  await toucher(p, '#crB .mbt[data-mbk="annexe"]'); ok(/L'annexe · 1 sur/.test(await txt(p, '#crB .mbf b')) && /que toi/.test(await txt(p, '#crB .mbf')), 'qui : ' + await txt(p, '#crB .mbf'));
  await noOverflow(p, 'Mes badges à bord'); await shot(p, 'E236-bord');
  await toucher(p, '#crB [data-mbvue="moi"]'); await noOverflow(p, 'Mes badges'); await shot(p, 'E236-ronds'); await jeu(p);
  let c = await eau(); ok(c.t === '1 sur 2 badges' && !c.or, 'avant : ' + JSON.stringify(c));
  ok((await p.$$('#crB .qfam')).length === 5, 'cinq catégories attendues');
  await noOverflow(p, 'Mes badges'); await shot(p, 'E236-liste');
  /* la série qui termine la catégorie, hors ligne aussi */
  await p.setOfflineMode(true);
  await p.$eval('#crB [data-fam="f-eau"]', d => { d.open = true; });
  await qzPlay(p, 'baignade');
  ok(/Super badge gagné : À l'eau/.test(await txt(p, '#qzEnd')), 'annonce : ' + await txt(p, '#qzEnd'));
  await noOverflow(p, 'Super badge'); await shot(p, 'E236-gagne');
  c = await eau(); ok(/Super badge gagné · 2 sur 2 badges/.test(c.t) && c.or, 'après : ' + JSON.stringify(c));
  await p.$eval('#qzEnd [data-play]', e => e.click()); await sleep(300); await qzPlayFin(p, 'baignade'); await sleep(620);
  ok(!/Super badge/.test(await txt(p, '#qzEnd')), 'super badge refêté au rejeu');
  await p.setOfflineMode(false);
  /* équipage : le même total, et un super badge acquis avant la mise à jour se voit sans rejouer */
  await ctab(p, 'crew');
  ok((await p.$$('#crB [data-id="lea"] .med.sup.on')).length === 1 && (await p.$$('#crB [data-id="lea"] .med.sup')).length === 12, 'Léa : ' + await txt(p, '#crB [data-id="lea"].bdg'));
  ok((await p.$eval('#crB [data-id="paul"] .med.sup.on', e => e.getAttribute('aria-label'))) === 'Mouillage et quai : gagné', 'super badge de Paul');
  await p.$eval('#crB [data-id="paul"].bdg', e => e.click()); await sleep(200);
  ok(/Quiz gagné : Mouillage et quai\. À gagner : Voiles et vent/.test(await txt(p, '#crB .bdet')) && /Nœuds À gagner : Nœud en huit/.test(await txt(p, '#crB .bdet')), 'détail : ' + await txt(p, '#crB .bdet'));
  await noOverflow(p, 'Équipage'); await shot(p, 'E236-equipage');
  await p.$eval('#crB [data-id="paul"].bdg', e => e.click()); await sleep(200); ok(!(await p.$('#crB .bdet')), 'le détail ne se referme pas');
  /* tout gagné, très petit écran : rien ne déborde ; aucun badge : « premier badge » */
  const tout = JSON.parse(JSON.stringify(CREW)); tout.paul.badges = [...QUIZ.map(s => s.id), 'ordre', 'epeler', 'nd-huit', 'nd-chaise', 'nd-cabestan'];
  const q = await page({ width: 320, height: 568, isMobile: true, hasTouch: true }); await open(q, { me: 'lea', db: { crew: tout } });
  await q.$eval('#goCrew', e => e.click()); await sleep(600); await jeu(q, 'badges');
  ok(/Gagne ton premier badge/.test(await txt(q, '#mesBadges')), 'sans badge : ' + await txt(q, '#mesBadges'));
  await ctab(q, 'crew'); await q.$eval('#crB [data-id="paul"].bdg', e => e.click()); await sleep(500);
  ok((await q.$$('#crB [data-id="paul"] .med.sup.on')).length === 8 && /gagné : Mouillage et quai/.test(await txt(q, '#crB .bdet')), 'tout gagné : ' + await txt(q, '#crB [data-id="paul"].bdg'));
  await noOverflow(q, 'Équipage à 320'); await shot(q, 'E236-petit');
  ok(!q.errs.length, q.errs.join(' | ')); await q.ctx.close();
  return p;
});


/* ---------- météo du carnet (#35) ---------- */
const WXDB = () => ({ crew: CREW, carnet: { c1: { day: 'dim', text: 'Premier bain', by: 'fran', at: 1 }, c2: { day: 'jeu', text: 'Bientôt', by: 'fran', at: 2 } } });
const base = p => p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')));
/* la page d'un jour, depuis « Notre semaine » ou la frise (#315) */
const jourC = async (p, d) => { await p.$eval('#cnB [data-cn="jour"][data-id="' + d + '"]', e => e.click()); await sleep(400); };
const wxBtn = async (p, a, id) => { await p.$eval('#cnB [data-cn="' + a + '"]' + (id ? '[data-id="' + id + '"]' : ''), e => e.click()); await sleep(600); };
T('E3153', 'Carnet raconté : « Notre semaine », la page du jour, « retour », photo du lieu nommée comme telle, grand texte (#315)', async () => {
  const jpg = 'data:image/jpeg;base64,' + fs.readFileSync('photos/' + fs.readdirSync('photos').filter(f => /\.jpe?g$/.test(f))[0]).toString('base64');
  const db = { crew: CREW, carnet: { c1: { day: 'mar', text: 'Des dauphins', img: jpg, by: 'paul', at: 1 } } };
  const p = await page(); await open(p, { me: 'lea', db }); await carnet(p);
  const t = await txt(p, '#cnB');
  ok(/Notre semaine/.test(t) && /milles au programme/.test(t) && !/navigu/i.test(t), 'semaine : ' + t.slice(0, 200));
  ok(await p.$$eval('#cnB .cnjour', l => l.length) === 8 && await has(p, '#cnB svg.cncarte .cnroute'), 'les huit jours et la carte');
  ok(await p.$eval('#cnB .cnjour[data-id="mar"]', e => !e.querySelector('i') && /1 souvenir/.test(e.textContent)), 'notre photo prise pour celle du lieu');
  ok(/Photo du lieu/.test(await txt(p, '#cnB .cnjour[data-id="lun"]')), 'photo du lieu présentée comme la nôtre');
  await noOverflow(p, 'Notre semaine'); await shot(p, 'E3153-semaine');
  await jourC(p, 'lun');
  ok(/Au programme/.test(await txt(p, '#cnB')) && /La première photo fera la couverture/.test(await txt(p, '#cnB')), 'jour vide');
  ok(/Photo du lieu/.test(await txt(p, '#cnB figure.cnhero')), 'couverture d\'un jour vide non signalée');
  await jourC(p, 'mar');
  ok(/« Des dauphins »/.test(await txt(p, '#cnB .cnq')) && await has(p, '#cnB .cngrille img'), 'page du mardi');
  await shot(p, 'E3153-jour');
  /* « retour » : la photo, puis la semaine, puis on quitte le carnet */
  await p.$eval('#cnB .cngrille .cne', e => e.scrollIntoView({ block: 'center' })); /* sinon le toucher peut tomber sur la barre du bas */
  await p.click('#cnB .cngrille .cne'); await sleep(300); ok(await vis(p, '#cnV img'), 'photo non ouverte');
  await p.evaluate(() => history.back()); await sleep(700);
  ok(!(await has(p, '#cnV')) && /Mardi/.test(await txt(p, '#cnB h2')), 'retour de la photo : pas la même page');
  await p.evaluate(() => history.back()); await sleep(700);
  ok(await cls(p, '#infoP', 'on') && /Notre semaine/.test(await txt(p, '#cnB h2')), 'retour du jour : pas la semaine');
  await p.evaluate(() => history.back()); await sleep(700);
  ok(!(await cls(p, '#infoP', 'on')), 'retour de la semaine : carnet resté ouvert');
  /* petit téléphone, texte grossi : rien de coupé */
  await p.setViewport({ width: 320, height: 568 }); await carnet(p); await p.evaluate(() => { document.documentElement.style.fontSize = '22px'; });
  await noOverflow(p, 'Notre semaine, grand texte');
  /* les polices sont en pixels : grossir celles des tuiles, rien ne doit être coupé ni se chevaucher */
  await p.addStyleTag({ content: '.cnjour b{font-size:30px!important}.cnjour span{font-size:20px!important}.cnjour i,.cnjour em{font-size:15px!important}' });
  ok(await p.$$eval('#cnB .cnjour', l => l.every(t => t.scrollHeight <= t.clientHeight + 1 && t.scrollWidth <= t.clientWidth + 1 && [...t.querySelectorAll('i,em')].every(c => c.getBoundingClientRect().bottom <= t.querySelector('b').getBoundingClientRect().top + 1))), 'tuile coupée en grand texte');
  await jourC(p, 'mar'); await noOverflow(p, 'Page du jour, grand texte');
  return p;
});
T('E3154', 'Carnet : le skipper publie en série et voit ce qui reste, hors ligne aussi ; il retire depuis la photo en grand (#315)', async () => {
  const q = i => ({ day: 'dim', text: 'Mot ' + i, img: '', by: 'paul', at: i });
  const db = { crew: CREW, carnetp: { p1: q(1), 'meteo-dim': q(2), p3: q(3) } };
  const p = await page(); await open(p, { sk: true, me: 'fran', db }); await carnet(p);
  const tout = async () => { await p.$eval('#cnB [data-cn="pubtout"]', e => e.click()); await sleep(900); };
  await p.setOfflineMode(true); await tout();
  ok(/Il faut du réseau/.test(await txt(p, '#toast')) && Object.keys((await base(p)).carnetp).length === 3, 'hors ligne : ' + await txt(p, '#toast'));
  await p.setOfflineMode(false);
  /* refus de la base en cours de série : la raison reste à l'écran avec le compte */
  await p.evaluate(() => localStorage.setItem('ion27:deny', '1')); await tout(); await p.evaluate(() => localStorage.removeItem('ion27:deny'));
  ok(/La base a refusé la publication\. 0 sur 3 publiées/.test(await txt(p, '#toast')), 'refus en série : ' + await txt(p, '#toast'));
  await tout();
  const d = await base(p);
  ok(Object.keys(d.carnet).sort().join() === 'p1,p3' && Object.keys(d.carnetp).join() === 'meteo-dim', 'série : ' + Object.keys(d.carnet) + ' / ' + Object.keys(d.carnetp));
  ok(/2 sur 3 publiées : les autres restent en attente/.test(await txt(p, '#toast')), await txt(p, '#toast'));
  ok(/Mot 2/.test(await txt(p, '#cnB .cnp')), 'on ne voit pas ce qui reste');
  await jourC(p, 'dim'); await p.$eval('#cnB .cnq[data-cnid="p1"]', e => e.click()); await sleep(300);
  await p.$eval('#cnV [data-act="del"]', e => e.click()); await sleep(600);
  ok(!(await base(p)).carnet.p1 && !(await has(p, '#cnV')) && !/Mot 1/.test(await txt(p, '#cnB')), 'souvenir non retiré');
  p.errs = p.errs.filter(e => !/Failed to load|net::|fetch/i.test(e));
  return p;
});
T('E340', 'Carnet : les boutons que seul le skipper a portent le liseré doré et ⚓, ceux de l\'auteur d\'une proposition non (#340)', async () => {
  const q = (by, i) => ({ day: 'dim', text: 'Mot ' + i, img: '', by, at: i });
  const ici = { la: 38.6, lo: 20.7 };
  const db = { crew: CREW, carnet: { c1: { ...q('lea', 1), pos: ici }, 'pos-a1': { day: 'dim', at: 1, pos: ici }, 'bord-dim': { day: 'dim', at: 1, ev: { e1: { h: '10:00', x: 'Dauphins' } } } }, carnetp: { p1: q('lea', 2), p2: q('paul', 3) } };
  /* les boutons d'une zone : « action+ » avec le repère, « action » sans ; l'ancre est celle de .skm::before */
  const zone = (p, sel) => p.$$eval(sel, l => [...new Set(l.map(e => (e.dataset.cn || e.dataset.act || 'envoi') + (e.classList.contains('skm') && getComputedStyle(e, '::before').content.includes('⚓') ? '+' : '')))].sort().join());
  const grand = async (p, id) => { await p.$eval('#cnB [data-cnid="' + id + '"]', e => e.click()); await sleep(300); const r = await zone(p, '#cnV [data-act]'); await shot(p, 'E340-' + id); await p.click('#cnV .cnx'); await sleep(200); return r; };
  const tour = async (me, sk) => {
    const p = await page(); await open(p, { sk, me, db }); await carnet(p); await jourC(p, 'dim');
    const r = { lieux: await zone(p, '#cnB [data-cn="icino"]'), liste: await zone(p, '#cnB [data-cn="pubtout"],#cnB .cnp [data-cn]'), prop: await grand(p, 'p1'), publie: await grand(p, 'c1') };
    await p.$eval('#cnB [data-cn="write"]', e => e.click()); await sleep(400); r.envoi = await zone(p, '#cnB form[data-f="carnet"] .acts button'); await p.$eval('#cnB [data-cn="write"]', e => e.click()); await sleep(300);
    /* « Enregistrer » : d'une correction (souvenir publié pour le skipper, sa proposition pour l'équipier), puis de la météo */
    await p.$eval('#cnB [data-cnid="' + (sk ? 'c1' : 'p1') + '"]', e => e.click()); await sleep(300); await p.$eval('#cnV [data-act="edit"]', e => e.click()); await sleep(400);
    r.corr = await zone(p, '#cnB form[data-f="carnet"] .acts button'); await p.$eval('#cnB [data-cn="write"]', e => e.click()); await sleep(400);
    if (sk) { if (!(await p.$('#cnB [data-cn="wxedit"]'))) await jourC(p, 'dim'); await p.$eval('#cnB [data-cn="wxedit"]', e => e.click()); await sleep(400); r.meteo = await zone(p, '#cnB form[data-f="wx"] .acts button'); await p.$eval('#cnB [data-cn="wxno"]', e => e.click()); await sleep(300);
      r.noter = await zone(p, '#cnB [data-cn="bord"]'); await p.$eval('#cnB [data-cn="bord"]', e => e.click()); await sleep(400); r.bord = await zone(p, '#cnB form[data-f="bord"] .acts button,#cnB [data-cn="evno"]'); }
    r.p = p; return r;
  };
  const s = await tour('fran', true);
  ok(s.liste === 'edit,no+,pub+,pubtout+' && s.prop === 'edit,no+,pub+' && s.publie === 'del+,edit+,nopos+' && s.envoi === 'envoi+' && s.corr === 'envoi+' && s.meteo === 'envoi+,wxno' && s.noter === 'bord+' && s.bord === 'envoi+,evno+' && s.lieux === 'icino+', 'skipper : ' + [s.liste, s.prop, s.publie, s.envoi, s.corr, s.meteo, s.noter, s.bord, s.lieux].join(' | '));
  const e = await tour('lea', false);
  ok(e.liste === 'edit,no' && e.prop === 'edit,no' && e.publie === '' && e.envoi === 'envoi' && e.corr === 'envoi' && !(await e.p.$('#cnB .skm')), 'équipier : ' + [e.liste, e.prop, e.publie, e.envoi, e.corr].join(' | '));
  return e.p;
});
T('E371', 'Carnet : publiée ailleurs pendant sa correction, « Enregistrer » prend le repère du skipper, la saisie reste (#371)', async () => {
  const db = { crew: CREW, carnetp: { p1: { day: 'dim', text: 'Mot', img: '', by: 'lea', at: 1 } } };
  const p = await page(); await open(p, { sk: true, me: 'fran', db }); await carnet(p); await jourC(p, 'dim');
  await p.$eval('#cnB [data-cnid="p1"]', e => e.click()); await sleep(300); await p.$eval('#cnV [data-act="edit"]', e => e.click()); await sleep(400);
  const repere = () => p.$eval('#cnB form[data-f="carnet"] .acts .btn', e => e.classList.contains('skm') && getComputedStyle(e, '::before').content.includes('⚓'));
  ok(!(await repere()), 'repère sur une proposition encore en attente');
  await p.click('#cnB textarea[name="text"]'); await p.keyboard.press('End'); await p.type('#cnB textarea[name="text"]', ' corrigé');
  /* un autre appareil publie : rien n'est touché ici */
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.carnet = { p1: d.carnetp.p1 }; d.carnetp = {}; localStorage.setItem('ion27db:demo', JSON.stringify(d)); dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })); }); await sleep(800);
  ok(await repere(), 'pas de repère après la publication');
  ok((await p.$eval('#cnB textarea[name="text"]', e => e.value)) === 'Mot corrigé' && await p.evaluate(() => document.activeElement.name === 'text'), 'saisie ou curseur perdus');
  await shot(p, 'E371');
  await p.$eval('#cnB form[data-f="carnet"] .acts .btn', e => e.click()); await sleep(600);
  ok((await base(p)).carnet.p1.text === 'Mot corrigé', 'correction non écrite au carnet');
  return p;
});
T('E3155', 'Carnet à 100 photos : rien n\'est dessiné tant qu\'il est fermé, la semaine ne montre qu\'une photo par jour (#315)', async () => {
  const jpg = 'data:image/jpeg;base64,' + fs.readFileSync('photos/' + fs.readdirSync('photos').filter(f => /\.jpe?g$/.test(f))[0]).toString('base64').slice(0, 20000);
  const carnetDB = {}; for (let i = 0; i < 100; i++) carnetDB['x' + i] = { day: ['sam', 'dim', 'lun', 'mar', 'mer', 'jeu', 'ven'][i % 7], text: '', img: jpg, by: 'paul', at: i + 1 };
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, carnet: carnetDB } });
  ok(await p.$$eval('#cnB img', l => l.length) === 0, 'photos dessinées carnet fermé');
  await carnet(p);
  const n = await p.$$eval('#cnB img', l => l.length);
  ok(n <= 10, 'vue semaine : ' + n + ' images');
  const a = Date.now(); await jourC(p, 'mar');
  ok(await p.$$eval('#cnB .cngrille img', l => l.length) === 14 && Date.now() - a < 3000, 'page du jour lente ou incomplète');
  p.errs = p.errs.filter(e => !/image|ERR_/.test(e));
  return p;
});
T('E3156', 'Carnet : la feuille d\'ajout se range sans perdre la saisie, « retour » suit ce qui est à l\'écran, la météo saisie ne se cache pas (#315)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await carnet(p);
  const retour = async () => { await p.evaluate(() => history.back()); await sleep(700); };
  const h2 = () => txt(p, '#cnB h2');
  await jourC(p, 'mar'); await wxBtn(p, 'write');
  ok((await p.$eval('#cnB select[name="day"]', e => e.value)) === 'mar', 'jour non proposé');
  await retour(); ok(/Mardi/.test(await h2()) && !(await has(p, '#cnB form[data-f="carnet"]')), 'retour sur la feuille vide : ' + await h2());
  await wxBtn(p, 'write'); await p.type('#cnB textarea[name="text"]', 'Gardé'); await retour();
  ok(/Mardi/.test(await h2()) && /Reprendre mon ajout/.test(await txt(p, '#cnB .cnplus')), 'saisie mise de côté introuvable');
  await retour(); ok(/Notre semaine/.test(await h2()), 'retour du jour : ' + await h2());
  await wxBtn(p, 'write'); ok((await p.$eval('#cnB textarea[name="text"]', e => e.value)) === 'Gardé', 'saisie perdue');
  await wxBtn(p, 'ranger'); ok(/Notre semaine/.test(await h2()), 'carnet illisible avec un brouillon');
  await wxBtn(p, 'write'); await p.$eval('#cnB form[data-f="carnet"] .acts .btn', e => e.click()); await sleep(600);
  ok(/Mardi/.test(await h2()), 'après l\'envoi : ' + await h2());
  await retour(); ok(await cls(p, '#infoP', 'on') && /Notre semaine/.test(await h2()), 'retour après un ajout : ' + await h2());
  await wxBtn(p, 'wxedit', 'mar'); await p.$eval('#cnB input[name="wxkn"]', e => { e.value = ''; }); await p.type('#cnB input[name="wxkn"]', '17'); await jourC(p, 'lun');
  ok((await p.$eval('#cnB input[name="wxkn"]', e => e.value)) === '17', 'météo saisie cachée en changeant de jour');
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.carnetp = {}; for (let i = 0; i < 25; i++) d.carnetp['q' + i] = { day: 'lun', text: 'Q' + i, img: '', by: 'paul', at: i + 1 }; localStorage.setItem('ion27db:demo', JSON.stringify(d)); dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })); }); await sleep(600);
  ok(await p.$$eval('#cnB .cnp', l => l.length) === 20 && /Publier les 20/.test(await txt(p, '#cnB')) && !/La première photo fera/.test(await txt(p, '#cnB')), 'liste des propositions non bornée');
  await p.$eval('#cnB [data-cn="pubtout"]', e => e.click()); await sleep(2500);
  ok(Object.keys((await base(p)).carnetp).length === 5, 'des propositions non affichées ont été publiées');
  p.errs = p.errs.filter(e => !/Failed to load|net::|fetch/i.test(e));
  return p;
});
T('E3157', 'Carnet : graphe de la semaine, journée en matin, midi et soir, « pas de relevé », correction qui n\'efface rien (#315)', async () => {
  WXJ.vu.length = 0; WXJ.troue = false;
  const p = await page(); await faireDate(p, '2027-08-26T10:00:00+03:00'); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await carnet(p); await sleep(1500);
  let w = (await base(p)).carnet['meteo-mar'];
  ok(w && w.wx.kmax === 14 && w.wx.gust === 20 && w.wx.wave === .4 && w.wx.sea === 25 && w.wx.parts.s.kn === 14, 'relevé complet : ' + JSON.stringify(w));
  const g = await txt(p, '#cnB .cngraf');
  ok(await p.$$eval('#cnB .cnbars button', l => l.length) === 8 && /max en nœuds/.test(g) && /à venir/.test(g) && /0,4 m/.test(g), 'graphe : ' + g);
  await noOverflow(p, 'Graphe météo'); await shot(p, 'E3157-graphe');
  await jourC(p, 'mar');
  ok(/Tranquille/.test(await txt(p, '#cnB .cnmet')) && /rafales 20 · 28 °C, eau 25 °C/.test(await txt(p, '#cnB .cnmet')), await txt(p, '#cnB .cnmet'));
  ok(await p.$$eval('#cnB .cnparts > div', l => l.length) === 3, 'matin, midi, soir');
  await shot(p, 'E3157-jour');
  /* correction à la main : la houle relevée reste, le détail calculé n'est plus montré */
  await wxBtn(p, 'wxedit', 'mar');
  await p.$eval('#cnB input[name="wxkn"]', e => { e.value = '23'; }); await p.$eval('#cnB input[name="wxkmax"]', e => { e.value = ''; }); await p.$eval('#cnB input[name="wxwave"]', e => { e.value = ''; });
  await p.$eval('#cnB form[data-f="wx"] .acts .btn:not(.s)', e => e.click()); await sleep(600);
  w = (await base(p)).carnet['meteo-mar'];
  ok(w.auto === false && w.wx.kn === 23 && w.wx.kmax === 23 && w.wx.wave === null && w.wx.sea === 25 && w.wx.parts, 'fusion : ' + JSON.stringify(w.wx));
  ok(/Musclé/.test(await txt(p, '#cnB .cnmet')) && !/rafales/.test(await txt(p, '#cnB .cnmet')) && !(await has(p, '#cnB .cnparts')), 'détail contredit : ' + await txt(p, '#cnB .cnmet'));
  /* seule la houle corrigée ailleurs : on demande ; refus arrivé après coup : la saisie revient */
  await wxBtn(p, 'wxedit', 'mar'); await p.$eval('#cnB input[name="wxkn"]', e => { e.value = ''; }); await p.type('#cnB input[name="wxkn"]', '18');
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.carnet['meteo-mar'].wx.wave = 2.5; localStorage.setItem('ion27db:demo', JSON.stringify(d)); dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })); }); await sleep(500);
  const demandes = []; p.removeAllListeners('dialog'); p.on('dialog', d => { demandes.push(d.message()); d.dismiss(); });
  await p.$eval('#cnB form[data-f="wx"] .acts .btn:not(.s)', e => e.click()); await sleep(600);
  ok(demandes.length === 1 && (await base(p)).carnet['meteo-mar'].wx.wave === 2.5, 'houle écrasée sans demander : ' + demandes);
  p.removeAllListeners('dialog'); p.on('dialog', d => d.accept());
  await wxBtn(p, 'wxno');
  await wxBtn(p, 'wxedit', 'mar'); await p.$eval('#cnB input[name="wxwave"]', e => { e.value = '1.1'; });
  await p.evaluate(() => localStorage.setItem('ion27:deny', 'apres')); await p.$eval('#cnB form[data-f="wx"] .acts .btn:not(.s)', e => e.click()); await sleep(1500);
  await p.evaluate(() => localStorage.removeItem('ion27:deny'));
  ok((await p.$eval('#cnB input[name="wxwave"]', e => e.value).catch(() => '')) === '1.1', 'saisie de houle refusée et perdue');
  await wxBtn(p, 'wxno');
  /* vent « Variable » enregistré : un refus sur un autre jour ne le fait pas revenir en saisie */
  await wxBtn(p, 'wxedit', 'mar'); await p.select('#cnB select[name="wxdir"]', ''); await p.$eval('#cnB form[data-f="wx"] .acts .btn:not(.s)', e => e.click()); await sleep(600);
  ok((await base(p)).carnet['meteo-mar'].wx.dir === null, 'direction variable non enregistrée');
  await jourC(p, 'lun'); await wxBtn(p, 'wxedit', 'lun'); await p.$eval('#cnB input[name="wxkn"]', e => { e.value = ''; }); await p.type('#cnB input[name="wxkn"]', '21');
  await p.evaluate(() => localStorage.setItem('ion27:deny', 'apres')); await p.$eval('#cnB form[data-f="wx"] .acts .btn:not(.s)', e => e.click()); await sleep(1500);
  await p.evaluate(() => localStorage.removeItem('ion27:deny'));
  ok(/lundi/i.test(await txt(p, '#cnB form[data-f="wx"] h3')), 'un autre jour revient en saisie : ' + await txt(p, '#cnB form[data-f="wx"] h3'));
  await wxBtn(p, 'wxno'); ok(!(await has(p, '#cnB form[data-f="wx"]')), 'saisie fantôme du mardi');
  await jourC(p, 'mar');
  /* une fiche d'avant, sans vent maximum : rien ne l'écrit tout seul, un bouton la refait */
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.carnet['meteo-lun'] = { day: 'lun', wx: { kn: 5, dir: 90, code: 3, t: 22 }, spot: 'kioni', auto: true }; localStorage.setItem('ion27db:demo', JSON.stringify(d)); });
  await open(p, { sk: true, me: 'fran', db: await base(p) }); await carnet(p); await sleep(1500);
  ok((await base(p)).carnet['meteo-lun'].wx.kn === 5, 'fiche réécrite toute seule');
  await jourC(p, 'lun'); await wxBtn(p, 'wxauto', 'lun');
  w = (await base(p)).carnet['meteo-lun'];
  ok(w.wx.kmax === 14 && w.wx.wave === .4 && w.auto === true, 'calcul refait : ' + JSON.stringify(w.wx));
  /* la mer ne répond jamais : la journée est notée sans elle */
  const sansMer = await base(p); delete sansMer.carnet['meteo-mer'];
  await open(p, { sk: true, me: 'fran', db: sansMer });
  await p.evaluate(() => { const f = window.fetch; window.fetch = (u, o) => /marine-api/.test(String(u)) ? new Promise((_, non) => o.signal.addEventListener('abort', () => non(new Error('muette')))) : f(u, o); });
  await carnet(p); await sleep(7500);
  w = (await base(p)).carnet['meteo-mer'];
  ok(w && w.wx.kn === 14 && !('wave' in w.wx), 'mer muette : ' + JSON.stringify(w));
  /* la mer muette ne fait pas perdre une houle déjà notée quand on refait le calcul (#328) */
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.carnet['meteo-mer'] = { day: 'mer', wx: { kn: 5, dir: 90, code: 3, t: 22, wave: .9 }, spot: d.carnet['meteo-mer'].spot, auto: true }; localStorage.setItem('ion27db:demo', JSON.stringify(d)); dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })); }); await sleep(600);
  await jourC(p, 'mer'); await wxBtn(p, 'wxauto', 'mer'); await sleep(7500);
  w = (await base(p)).carnet['meteo-mer'];
  ok(w.wx.kn === 14 && w.wx.wave === .9, 'houle perdue : ' + JSON.stringify(w.wx));
  /* une houle saisie à la main : la mer muette ne la range pas dans un calcul, la version du skipper reste */
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.carnet['meteo-mer'] = { day: 'mer', wx: { kn: 5, dir: 90, code: 3, t: 22, wave: .7, kmax: 6 }, spot: d.carnet['meteo-mer'].spot, auto: false }; localStorage.setItem('ion27db:demo', JSON.stringify(d)); dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })); }); await sleep(600);
  await wxBtn(p, 'wxauto', 'mer'); await sleep(7500);
  w = (await base(p)).carnet['meteo-mer'];
  ok(w.auto === false && w.wx.kn === 5 && w.wx.wave === .7 && /ta version reste/.test(await txt(p, '#toast')), 'version du skipper remplacée : ' + JSON.stringify(w));
  await p.$eval('#cnB [data-cn="semaine"]', e => e.click()); await sleep(300);
  /* équipier, journée passée sans relevé : c'est dit */
  const d = await base(p); delete d.carnet['meteo-dim'];
  await open(p, { me: 'paul', db: d }); await carnet(p);
  ok(/pas de relevé/.test(await txt(p, '#cnB .cngraf')), 'trou non signalé'); await jourC(p, 'dim');
  ok(/Pas de relevé météo/.test(await txt(p, '#cnB')), 'jour sans relevé');
  await p.setViewport({ width: 320, height: 568 }); await noOverflow(p, 'Jour sans relevé, petit écran');
  return p;
});
T('E3158', 'Carnet : lieu noté avec une photo pendant la croisière, annoncé, décochable et retirable ; « On est là » au skipper (#315)', async () => {
  const p = await page(); await faireDate(p, '2027-08-24T15:00:00+03:00'); await p.ctx.overridePermissions(new URL(p.url() === 'about:blank' ? 'http://localhost:8765' : p.url()).origin, ['geolocation']);
  await p.setGeolocation({ latitude: 38.44812, longitude: 20.69531 });
  await open(p, { me: 'lea', db: { crew: CREW } }); await carnet(p);
  ok(!(await has(p, '#cnB [data-cn="ici"]')), '« On est là » chez un équipier');
  await wxBtn(p, 'write'); await sleep(600);
  ok(/Noter le lieu : près de Kioni/.test(await txt(p, '#cnB .cnpos')) && await p.$eval('#cnB input[name="pos"]', e => e.checked), 'lieu non annoncé : ' + await txt(p, '#cnB'));
  await p.type('#cnB textarea[name="text"]', 'Arrivés');
  /* le mot prend trois minutes : le lieu annoncé part quand même */
  await p.evaluate(() => { const vrai = Date.now; Date.now = () => vrai() + 180000; });
  await p.$eval('#cnB form[data-f="carnet"] .acts .btn', e => e.click()); await sleep(600);
  let v = Object.values((await base(p)).carnetp)[0];
  ok(v.pos && v.pos.la === 38.448 && v.pos.lo === 20.695, 'lieu : ' + JSON.stringify(v.pos));
  /* décoché : rien n'est noté ; un autre jour : la ligne disparaît */
  await wxBtn(p, 'write'); await sleep(300); await p.$eval('#cnB input[name="pos"]', e => e.click()); await p.type('#cnB textarea[name="text"]', 'Sans lieu');
  await p.select('#cnB form[data-f="carnet"] select', 'dim'); await sleep(300); ok(!(await has(p, '#cnB .cnpos')), 'lieu proposé pour un autre jour');
  await p.select('#cnB form[data-f="carnet"] select', 'mar'); await sleep(300); ok(!(await p.$eval('#cnB input[name="pos"]', e => e.checked)), 'case recochée toute seule');
  await p.$eval('#cnB form[data-f="carnet"] .acts .btn', e => e.click()); await sleep(600);
  ok(Object.values((await base(p)).carnetp).find(x => x.text === 'Sans lieu').pos === undefined, 'noté malgré la case');
  /* le skipper publie : le lieu suit ; il le retire depuis la photo */
  await open(p, { sk: true, me: 'fran', db: await base(p) }); await carnet(p); await jourC(p, 'mar');
  await p.$eval('#cnB [data-cn="pubtout"]', e => e.click()); await sleep(1200);
  const c = Object.entries((await base(p)).carnet).find(([, x]) => x.text === 'Arrivés');
  ok(c && c[1].pos && c[1].pos.la === 38.448, 'lieu perdu à la publication');
  await p.$eval('#cnB .cnq[data-cnid="' + c[0] + '"]', e => e.click()); await sleep(300);
  ok(/ajouté près de Kioni/.test(await txt(p, '#cnV')), await txt(p, '#cnV'));
  await p.$eval('#cnV [data-act="nopos"]', e => e.click()); await sleep(400);
  ok(!(await base(p)).carnet[c[0]].pos && !/ajouté près/.test(await txt(p, '#cnV')), 'lieu non retiré');
  await p.$eval('#cnV .cnx', e => e.click()); await sleep(200);
  /* déplacé à un autre jour, un souvenir perd son lieu */
  await p.$eval('#cnB .cnq[data-cnid="' + c[0] + '"]', e => e.click()); await sleep(200);
  const d2 = await base(p); d2.carnet[c[0]].pos = { la: 38.448, lo: 20.695 };
  await open(p, { sk: true, me: 'fran', db: d2 }); await carnet(p); await jourC(p, 'mar');
  await p.$eval('#cnB .cnq[data-cnid="' + c[0] + '"]', e => e.click()); await sleep(200);
  await p.$eval('#cnV [data-act="edit"]', e => e.click()); await sleep(400);
  await p.select('#cnB form[data-f="carnet"] select', 'dim'); await sleep(300);
  await p.$eval('#cnB form[data-f="carnet"] .acts .btn', e => e.click()); await sleep(600);
  let m = (await base(p)).carnet[c[0]]; ok(m.day === 'dim' && !m.pos, 'lieu emporté : ' + JSON.stringify(m));
  await carnet(p); await jourC(p, 'mar');
  /* « On est là » : une escale hors programme s'ajoute, puis se retire */
  await p.setGeolocation({ latitude: 38.7000, longitude: 20.7100 });
  await p.$eval('#cnB [data-cn="ici"]', e => e.click()); await sleep(1000);
  const pts = Object.keys((await base(p)).carnet).filter(k => k.startsWith('pos-'));
  ok(pts.length === 1 && await has(p, '#cnB .cnnotes li'), 'point non noté : ' + await txt(p, '#toast'));
  ok(/Skorpios.*hors programme/s.test(await txt(p, '#cnB')) && /Kastos · Atokos · Kioni/.test(await txt(p, '#cnB')), 'escale non ajoutée ou programme changé : ' + await txt(p, '#cnB'));
  ok(!(await base(p)).prog || !Object.keys((await base(p)).prog).length, 'programme écrit');
  await noOverflow(p, 'Page du jour avec lieux notés'); await shot(p, 'E3158-jour');
  ok(await p.$$eval('#cnB [data-cn="ici"],#cnB [data-cn="icino"]', l => l.length > 1 && l.every(e => e.classList.contains('skm'))), 'repère du skipper absent de « On est là » ou d\'un lieu noté (#340)');
  await p.$eval('#cnB [data-cn="icino"]', e => e.click()); await sleep(600);
  ok(!Object.keys((await base(p)).carnet).some(k => k.startsWith('pos-')), 'point non retiré');
  /* loin de la zone : rien */
  await p.setGeolocation({ latitude: 48.8566, longitude: 2.3522 });
  await p.$eval('#cnB [data-cn="ici"]', e => e.click()); await sleep(1000);
  ok(/hors de la zone/.test(await txt(p, '#toast')) && !Object.keys((await base(p)).carnet).some(k => k.startsWith('pos-')), 'noté hors zone : ' + await txt(p, '#toast'));
  return p;
});
T('E3159', 'Carnet : livre de bord du skipper, facultatif, lu par l\'équipage, deux téléphones ne s\'écrasent pas (#315)', async () => {
  const p = await page(); await faireDate(p, '2027-08-24T15:00:00+03:00');
  await open(p, { me: 'lea', db: { crew: CREW } }); await carnet(p); await jourC(p, 'mar');
  ok(!(await has(p, '#cnB .cnbord')), 'livre vide montré à un équipier');
  await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await carnet(p); await jourC(p, 'mar');
  await p.$eval('#cnB .cnbord summary', e => e.click()); await sleep(200); await wxBtn(p, 'bord', 'mar');
  await p.type('#cnB input[name="evx"]', 'Mouillage à Kastos'); await p.type('#cnB input[name="moteur"]', '2,1'); await p.type('#cnB input[name="voiles"]', 'Génois');
  /* un autre téléphone note pendant la saisie : rien n'est perdu, des deux côtés */
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')) || {}; d.carnet = d.carnet || {}; d.carnet['bord-mar'] = { day: 'mar', baro: 1014, ev: { autre: { h: '12:10', x: 'Dauphins' } } }; localStorage.setItem('ion27db:demo', JSON.stringify(d)); dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })); }); await sleep(600);
  ok((await p.$eval('#cnB input[name="evx"]', e => e.value)) === 'Mouillage à Kastos' && (await p.$eval('#cnB input[name="moteur"]', e => e.value)) === '2,1', 'saisie effacée par un redessin');
  await noOverflow(p, 'Livre de bord, saisie'); await shot(p, 'E3159-saisie');
  await p.$eval('#cnB form[data-f="bord"] .acts .btn', e => e.click()); await sleep(600);
  let b = (await base(p)).carnet['bord-mar'];
  ok(b.baro === 1014 && b.moteur === 2.1 && b.voiles === 'Génois' && b.ev.autre && Object.keys(b.ev).length === 2, 'fusion : ' + JSON.stringify(b));
  const t = await txt(p, '#cnB .cnbord');
  ok(/Dauphins/.test(t) && /Mouillage à Kastos/.test(t) && /2,1 h/.test(t) && /1014 hPa/.test(t) && !/Gasoil/.test(t), t);
  await p.$eval('#cnB .cnbord', e => e.scrollIntoView()); await shot(p, 'E3159-livre');
  /* valeur hors bornes refusée, saisie gardée ; « retour » demande avant de perdre */
  await wxBtn(p, 'bord', 'mar'); await p.$eval('#cnB input[name="baro"]', e => { e.value = ''; }); await p.type('#cnB input[name="baro"]', '5'); await p.$eval('#cnB form[data-f="bord"] .acts .btn', e => e.click()); await sleep(400);
  ok(/entre 870 et 1085/.test(await txt(p, '#toast')) && await has(p, '#cnB form[data-f="bord"]') && (await base(p)).carnet['bord-mar'].baro === 1014, 'valeur fausse acceptée');
  p.removeAllListeners('dialog'); p.on('dialog', d => d.dismiss()); await p.evaluate(() => history.back()); await sleep(700);
  ok(await has(p, '#cnB form[data-f="bord"]'), 'saisie perdue sans confirmation');
  p.removeAllListeners('dialog'); p.on('dialog', d => d.accept()); await p.evaluate(() => history.back()); await sleep(700);
  ok(!(await has(p, '#cnB form[data-f="bord"]')) && /Mardi/.test(await txt(p, '#cnB h2')), 'retour : pas la page du jour');
  /* un équipier lit, sans bouton ; un visiteur ne voit rien */
  const d = await base(p);
  await open(p, { me: 'lea', db: d }); await carnet(p); await jourC(p, 'mar');
  ok(/Mouillage à Kastos/.test(await txt(p, '#cnB .cnbord')) && !(await has(p, '#cnB [data-cn="bord"]')), 'équipier');
  await open(p, { db: d, hash: 'v=demo' }); ok(!/Kastos à|Mouillage à Kastos/.test(await txt(p, '#cnB') || ''), 'le visiteur lit le livre de bord');
  return p;
});
T('E3280', 'Carnet, restes : grand texte, « à envoyer » sur le livre de bord, publier depuis la semaine, lieu relu après dix minutes (#328)', async () => {
  const p = await page(); await faireDate(p, '2027-08-24T15:00:00+03:00');
  await p.ctx.overridePermissions(BASE, ['geolocation']); await p.setGeolocation({ latitude: 38.44812, longitude: 20.69531 });
  const db = { crew: CREW, carnetp: { p1: { day: 'dim', text: 'Depuis la semaine', img: '', by: 'paul', at: 1 } } };
  await open(p, { sk: true, me: 'fran', db }); await carnet(p);
  await p.$eval('#cnB [data-cn="pub"][data-id="p1"]', e => e.click()); await sleep(900);
  ok(/Dimanche/.test(await txt(p, '#cnB h2')) && /Depuis la semaine/.test(await txt(p, '#cnB')), 'publié mais pas montré : ' + await txt(p, '#cnB h2'));
  /* grand texte : les colonnes du graphe ne rognent rien */
  await p.$eval('#cnB [data-cn="semaine"]', e => e.click()); await sleep(300);
  await p.evaluate(() => { document.querySelectorAll('#cnB .cnbars button, #cnB .cnbars button *').forEach(e => { e.style.fontSize = '24px'; }); }); await sleep(300);
  ok(await p.$$eval('#cnB .cnbars button', l => l.length === 8 && l.every(b => b.scrollWidth <= b.clientWidth + 3)), 'graphe rogné');
  /* livre de bord sans réseau : « à envoyer » */
  await jourC(p, 'mar'); await p.setOfflineMode(true);
  await p.$eval('#cnB .cnbord summary', e => e.click()); await sleep(200); await wxBtn(p, 'bord', 'mar');
  await p.type('#cnB input[name="evx"]', 'Sans réseau'); await p.$eval('#cnB form[data-f="bord"] .acts .btn', e => e.click()); await sleep(600);
  ok(/à envoyer/.test(await txt(p, '#cnB .cnbord')), 'pas dit « à envoyer » : ' + await txt(p, '#cnB .cnbord'));
  await p.$eval('#cnB [data-cn="ici"]', e => e.click()); await sleep(1000);
  ok(/à envoyer/.test(await txt(p, '#cnB .cnnotes')), 'lieu noté sans « à envoyer » : ' + await txt(p, '#cnB'));
  await p.setOfflineMode(false);
  /* un événement retiré d'un livre d'essai : le livre n'est plus « d'essai », « Retirer » les données le gardera */
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.carnet['bord-mar'].demo = true; localStorage.setItem('ion27db:demo', JSON.stringify(d)); dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })); }); await sleep(600);
  await wxBtn(p, 'bord', 'mar'); p.removeAllListeners('dialog'); p.on('dialog', x => x.accept());
  await p.$eval('#cnB [data-cn="evno"]', e => e.click()); await sleep(600);
  ok((await base(p)).carnet['bord-mar'].demo === false, 'livre resté « d\'essai » : ' + JSON.stringify((await base(p)).carnet['bord-mar']));
  await p.$eval('#cnB [data-cn="bordno"]', e => e.click()); await sleep(400);
  /* feuille quittée puis retrouvée onze minutes plus tard : la position est relue */
  await wxBtn(p, 'write'); await sleep(600); ok(/près de Kioni/.test(await txt(p, '#cnB .cnpos')), await txt(p, '#cnB'));
  /* le navigateur de test garde sa position une minute : on lui en donne une autre à la main */
  await p.evaluate(() => { navigator.geolocation.getCurrentPosition = f => f({ coords: { latitude: 38.7, longitude: 20.745 } }); const vrai = Date.now; Date.now = () => vrai() + 660000; });
  const jourF = async d => { await p.select('#cnB form[data-f="carnet"] select', d); await sleep(900); };
  await jourF('dim'); await jourF('mar');
  ok(/près de Skorpios/.test(await txt(p, '#cnB .cnpos')), 'ancien lieu gardé : ' + await txt(p, '#cnB .cnpos'));
  /* photos pas prêtes à la fermeture : redit dans la feuille, puis oublié dès qu'on en rechoisit */
  await p.evaluate(() => new Promise(fin => { const o = indexedDB.open('ion27-brouillon', 1); o.onsuccess = () => { const t = o.result.transaction('b', 'readwrite'), b = t.objectStore('b'), k = b.getAllKeys(); k.onsuccess = () => { b.put({ day: 'mar', text: 'Reste', imgs: [], reste: 2, lost: '' }, k.result[0] || 'demo'); }; t.oncomplete = () => fin(); }; }));
  await p.reload({ waitUntil: 'load' }); await sleep(3500); await carnet(p);
  ok(/2 photos n'étaient pas prêtes/.test(await txt(p, '#cnB .pherr') || ''), 'pas redit dans la feuille : ' + await txt(p, '#cnB'));
  await (await p.$('#cnB input[name="file"]')).uploadFile('photos/' + fs.readdirSync('photos').find(f => /\.jpe?g$/.test(f)));
  await p.waitForFunction(() => document.querySelectorAll('#cnB .cnimgs img').length === 1, { timeout: 20000 });
  ok(!(await has(p, '#cnB .pherr')), 'le rappel reste après le choix');
  /* envoyer sans rechoisir : le rappel ne revient pas sur l'ajout suivant */
  await p.evaluate(() => new Promise(fin => { const o = indexedDB.open('ion27-brouillon', 1); o.onsuccess = () => { const t = o.result.transaction('b', 'readwrite'), b = t.objectStore('b'), k = b.getAllKeys(); k.onsuccess = () => { b.put({ day: 'mar', text: 'Reste encore', imgs: [], reste: 1, lost: '' }, k.result[0] || 'demo'); }; t.oncomplete = () => fin(); }; }));
  await p.reload({ waitUntil: 'load' }); await sleep(3500); await carnet(p);
  ok(await has(p, '#cnB .pherr'), 'rappel absent');
  await p.$eval('#cnB form[data-f="carnet"] .acts .btn', e => e.click()); await sleep(700);
  await wxBtn(p, 'write'); await sleep(400);
  ok(await has(p, '#cnB form[data-f="carnet"]') && !(await has(p, '#cnB .pherr')), 'le rappel reste après l\'envoi : ' + await txt(p, '#cnB'));
  return p;
});
T('E190', 'Météo du carnet : calculée pour les journées finies, lue par l\'équipage, hors ligne aussi', async () => {
  WXJ.vu.length = 0;
  const p = await page(); await faireDate(p, '2027-08-26T10:00:00+03:00'); await open(p, { sk: true, me: 'fran', db: WXDB() }); await carnet(p); await sleep(900);
  let d = await base(p);
  ok(d.carnet['meteo-dim'] && d.carnet['meteo-dim'].auto === true && d.carnet['meteo-dim'].wx.kn === 14, 'météo du dimanche : ' + JSON.stringify(d.carnet['meteo-dim']));
  ok(!d.carnet['meteo-jeu'] && !d.carnet['meteo-ven'] && d.carnet['meteo-lun'], 'journées finies, avec ou sans souvenir : ' + Object.keys(d.carnet).join());
  ok(WXJ.vu.length === 5 && WXJ.vu.every(u => /\/\/api\.open-meteo\.com/.test(u)) && WXJ.vu.some(u => /start_date=2027-08-22/.test(u)), WXJ.vu.join(' '));
  ok(/à .+ · NO 14 nds · .*soleil · 28° calculée/.test(await txt(p, '#cnB .cnwx[data-d="dim"]')), await txt(p, '#cnB .cnwx[data-d="dim"]'));
  await noOverflow(p, 'Carnet avec météo'); await shot(p, 'E190-meteo');
  await carnet(p); await sleep(600); ok(WXJ.vu.length === 5, 'recalculée : ' + WXJ.vu.length);
  /* équipier : il la lit, sans bouton, et rien ne se calcule chez lui */
  delete d.carnet['meteo-dim'];
  await open(p, { me: 'paul', db: d }); await carnet(p); await sleep(900);
  ok(!(await has(p, '#cnB .cnwx')) && !(await base(p)).carnet['meteo-dim'] && WXJ.vu.length === 5, 'calculée chez un équipier');
  d.carnet['meteo-dim'] = { day: 'dim', wx: { kn: 9, dir: 0, code: 3, t: 27 }, spot: 'kioni', auto: true };
  await open(p, { me: 'paul', db: d }); await carnet(p); await jourC(p, 'dim');
  ok(/Nuageux · vent N 9 nds.* · 27 °C/.test(await txt(p, '#cnB .cnwx')), 'équipier : ' + await txt(p, '#cnB'));
  ok(!(await has(p, '#cnB [data-cn="wxedit"]')), 'un équipier peut corriger');
  await p.setOfflineMode(true); await carnet(p); ok(/9 nds/.test(await txt(p, '#cnB .cnwx')), 'absente hors ligne'); await p.setOfflineMode(false);
  await open(p, { db: d, hash: 'v=demo' }); ok(!/nds/.test(await txt(p, '#cnB') || ''), 'le visiteur voit la météo');
  return p;
});
T('E191', 'Météo du carnet : corriger, saisir, revenir au calcul ; relevé troué ou tardif ; proposition à l\'identifiant d\'une météo refusée', async () => {
  WXJ.vu.length = 0; WXJ.troue = true;
  const p = await page(); await faireDate(p, '2027-08-29T10:00:00+03:00');
  const db = { crew: CREW, carnet: { c1: { day: 's28', text: 'Dernier matin', by: 'fran', at: 1 } } };
  await open(p, { sk: true, me: 'fran', db }); await carnet(p); await sleep(900);
  ok(!(await has(p, '#cnB .cnwx[data-d="s28"]')) && !(await base(p)).carnet['meteo-s28'], 'relevé troué enregistré');
  ok(/1 souvenir/.test(await txt(p, '#cnB .cnjour[data-id="s28"]')), 'souvenir absent');
  /* panneau refermé puis rouvert sur le carnet, sans retoucher l'onglet : le calcul est réessayé */
  WXJ.vu.length = 0; await hors(p, '#inX'); await sleep(400); await p.$eval('#infoB', e => e.click()); await sleep(900);
  ok(WXJ.vu.some(u => /start_date=2027-08-28/.test(u)), 'pas de nouvel essai à la réouverture : ' + WXJ.vu.length);
  /* saisie à la main, gardée même si une autre donnée arrive pendant la frappe */
  await wxBtn(p, 'wxedit');
  await p.type('#cnB input[name="wxkn"]', '18'); await p.select('#cnB select[name="wxdir"]', '270'); await p.select('#cnB select[name="wxcode"]', '61');
  await p.evaluate(() => dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' }))); await sleep(500);
  ok((await p.$eval('#cnB input[name="wxkn"]', e => e.value)) === '18', 'saisie effacée par un redessin');
  await p.type('#cnB input[name="wxt"]', '24'); await noOverflow(p, 'Saisie de la météo'); await shot(p, 'E191-saisie');
  await p.$eval('#cnB form[data-f="wx"] .acts .btn:not(.s)', e => e.click()); await sleep(600);
  let w = (await base(p)).carnet['meteo-s28'];
  ok(w && w.auto === false && w.wx.kn === 18 && w.wx.dir === 270 && w.wx.code === 61 && w.wx.t === 24 && w.spot, JSON.stringify(w));
  ok(/notée par le skipper/.test(await txt(p, '#cnB .cnwx[data-d="s28"]')), await txt(p, '#cnB .cnwx[data-d="s28"]'));
  WXJ.troue = false; WXJ.vu.length = 0; await carnet(p); await sleep(600); ok(!WXJ.vu.some(u => /start_date=2027-08-28/.test(u)) && (await base(p)).carnet['meteo-s28'].wx.kn === 18, 'correction recalculée');
  await p.setOfflineMode(true); await wxBtn(p, 'wxauto');
  ok(/ta version reste/.test(await txt(p, '#toast')) && (await base(p)).carnet['meteo-s28'].wx.kn === 18, 'hors ligne : ' + await txt(p, '#toast'));
  await p.setOfflineMode(false); await wxBtn(p, 'wxauto');
  w = (await base(p)).carnet['meteo-s28'];
  ok(w.auto === true && w.wx.kn === 14 && WXJ.vu.some(u => /start_date=2027-08-28/.test(u)), 'retour au calcul : ' + JSON.stringify(w));
  /* proposition forgée à l'identifiant d'une météo : jamais publiée */
  const d = await base(p); d.carnetp = { 'meteo-s28': { day: 's28', text: 'Piège', by: 'lea', at: 3 } };
  await open(p, { sk: true, me: 'fran', db: d }); await carnet(p); await wxBtn(p, 'pub', 'meteo-s28');
  const e = await base(p);
  ok(/ne peut pas être publiée/.test(await txt(p, '#toast')) && e.carnet['meteo-s28'].wx.kn === 14 && e.carnetp['meteo-s28'], await txt(p, '#toast'));
  return p;
});
T('E193', 'Météo du carnet : rôle illisible au démarrage, redemandé à la réouverture', async () => {
  WXJ.vu.length = 0;
  const p = await page(); await faireDate(p, '2027-08-26T10:00:00+03:00');
  /* téléphone déjà skipper (carnet encore vide), puis relancé avec un rôle illisible */
  await open(p, { sk: true, me: 'fran', db: { crew: CREW } });
  await p.evaluate(db => { localStorage.setItem('ion27db:demo', JSON.stringify(db)); localStorage.setItem('ion27:noowner', '1'); }, WXDB());
  await p.reload({ waitUntil: 'load' }); await sleep(1500); await carnet(p); await sleep(700);
  ok(WXJ.vu.length === 0, 'calculée sans rôle confirmé : ' + WXJ.vu.length);
  await p.evaluate(() => localStorage.removeItem('ion27:noowner'));
  await hors(p, '#inX'); await sleep(400); await p.$eval('#infoB', e => e.click()); await sleep(1200);
  ok((await base(p)).carnet['meteo-dim'], 'pas de météo après la réouverture');
  return p;
});
T('E194', 'Météo du carnet : « Ajouter » prérempli avec la journée, sinon le jour noté le plus proche, hors ligne aussi', async () => {
  const p = await page(); await faireDate(p, '2027-08-23T10:00:00+03:00');
  const db = { crew: CREW, carnet: { c1: { day: 'lun', text: 'En cours', by: 'fran', at: 1 }, 'meteo-dim': { day: 'dim', wx: { kn: 9, dir: 270, code: 3, t: 27 }, spot: '', auto: false } } };
  await open(p, { sk: true, me: 'fran', db }); await carnet(p);
  const champs = () => p.$eval('#cnB form[data-f="wx"]', f => [f.elements.wxkn.value, f.elements.wxdir.value, f.elements.wxcode.value, f.elements.wxt.value].join());
  const src = () => txt(p, '#cnB .wxsrc');
  /* journée pas finie, avec réseau : Open-Meteo de ce jour */
  await wxBtn(p, 'wxedit', 'lun');
  ok((await champs()) === '14,315,0,28' && /Open-Meteo pour ce jour/.test(await src()), await champs() + ' ' + await src());
  await shot(p, 'E194-prerempli');
  ok(!(await base(p)).carnet['meteo-lun'], 'enregistrée sans le demander');
  /* hors ligne, sans prévision gardée : le jour noté le plus proche */
  await wxBtn(p, 'wxno'); await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('ion27:met:')).forEach(k => localStorage.removeItem(k)));
  await p.setOfflineMode(true); await wxBtn(p, 'wxedit', 'lun');
  ok((await champs()) === '9,270,3,27' && /Repris du dimanche 22/.test(await src()), await champs() + ' ' + await src());
  await p.$eval('#cnB form[data-f="wx"] .acts .btn:not(.s)', e => e.click()); await sleep(600);
  const w = (await base(p)).carnet['meteo-lun'];
  ok(w && w.auto === false && w.wx.kn === 9 && w.spot, JSON.stringify(w));
  await p.setOfflineMode(false);
  /* aucune valeur connue : formulaire vide ; réponse arrivée alors qu'on a commencé à taper : rien ne change */
  const q = await page(); await faireDate(q, '2027-08-23T10:00:00+03:00');
  await q.evaluateOnNewDocument(() => { const f = window.fetch; window.fetch = (u, o) => /start_date=/.test(String(u)) ? new Promise(r => setTimeout(r, 1500)).then(() => f(u)) : f(u, o); });
  await open(q, { sk: true, me: 'fran', db: { crew: CREW, carnet: { c1: db.carnet.c1 } } }); await carnet(q);
  await wxBtn(q, 'wxedit', 'lun');
  const lire = () => q.$eval('#cnB form[data-f="wx"]', f => f.elements.wxkn.value + '|' + f.elements.wxt.value);
  ok((await lire()) === '|' && !(await has(q, '#cnB .wxsrc')), 'formulaire pas vide : ' + await lire());
  await q.type('#cnB input[name="wxkn"]', '7'); await sleep(1800);
  ok((await lire()) === '7|', 'saisie remplacée : ' + await lire());
  await q.ctx.close();
  /* hors ligne avec la prévision gardée sur le téléphone : elle est proposée, avec son âge */
  const saved = H.slice(); H.splice(0, H.length, ...Array.from({ length: 168 }, (_, i) => new Date(Date.UTC(2027, 7, 23) + i * 36e5).toISOString().slice(0, 13) + ':00'));
  try {
    const r = await page(); await faireDate(r, '2027-08-23T10:00:00+03:00');
    await open(r, { sk: true, me: 'fran', db: { crew: CREW, carnet: { c1: db.carnet.c1 } } }); await carnet(r); await sleep(4000);
    await r.setOfflineMode(true); await wxBtn(r, 'wxedit', 'lun');
    ok(/gardée sur ton téléphone, reçue/.test(await txt(r, '#cnB .wxsrc') || ''), 'prévision gardée non proposée : ' + await txt(r, '#cnB form[data-f="wx"]'));
    await r.setOfflineMode(false); await r.ctx.close();
  } finally { H.splice(0, H.length, ...saved); }
  return p;
});
T('E293', 'Météo du carnet : saisie abandonnée avec le panneau, enregistrement refusé, correction reçue pendant « Revenir au calcul » (#293)', async () => {
  const p = await page(); await faireDate(p, '2027-08-29T10:00:00+03:00');
  const db = { crew: CREW, carnet: { c1: { day: 'ven', text: 'Fin', by: 'fran', at: 1 }, 'meteo-ven': { day: 'ven', wx: { kn: 9, dir: 270, code: 3, t: 27 }, spot: '', auto: false } } };
  await open(p, { sk: true, me: 'fran', db }); await carnet(p);
  const forme = () => has(p, '#cnB form[data-f="wx"]');
  const rouvrir = async () => { await p.$eval('#infoB', e => e.click()); await sleep(600); };
  const taper = async v => { await p.$eval('#cnB input[name="wxkn"]', e => { e.value = ''; }); await p.type('#cnB input[name="wxkn"]', v); };
  const saisie = () => p.$eval('#cnB input[name="wxkn"]', e => e.value).catch(() => '(fermé)');
  /* refermé sans rien avoir tapé : par ✕ puis par « retour » d'Android */
  await wxBtn(p, 'wxedit', 'ven'); await hors(p, '#inX'); await sleep(500); await rouvrir();
  ok(!(await forme()) && /9 nds/.test(await txt(p, '#cnB .cnwx[data-d="ven"]') || '') && await has(p, '#cnB [data-cn="wxedit"]'), 'après ✕ : formulaire resté ouvert');
  await wxBtn(p, 'wxedit', 'ven'); await p.evaluate(() => history.back()); await sleep(700); await rouvrir();
  ok(!(await forme()), 'après « retour » : formulaire resté ouvert');
  /* refus immédiat puis refus arrivé après coup : la saisie reste, un message le dit */
  for (const mode of ['1', 'apres']) {
    await wxBtn(p, 'wxedit', 'ven'); await taper('31');
    await p.evaluate(m => localStorage.setItem('ion27:deny', m), mode);
    await p.$eval('#cnB form[data-f="wx"] .acts .btn:not(.s)', e => e.click()); await sleep(1500);
    await p.evaluate(() => localStorage.removeItem('ion27:deny'));
    ok((await saisie()) === '31', 'refus ' + mode + ' : saisie perdue ' + await saisie());
    ok(/pas été enregistré/.test(await txt(p, '#toast')), 'refus ' + mode + ' sans message : ' + await txt(p, '#toast'));
    ok((await base(p)).carnet['meteo-ven'].wx.kn === 9, 'écrit malgré le refus');
    await wxBtn(p, 'wxno');
  }
  /* enregistrement réussi, puis une autre écriture refusée : aucun formulaire ne revient */
  await wxBtn(p, 'wxedit', 'ven'); await taper('12'); await p.$eval('#cnB form[data-f="wx"] .acts .btn:not(.s)', e => e.click()); await sleep(600);
  await wxBtn(p, 'write'); await p.type('#cnB textarea[name="text"]', 'Refusé'); await p.evaluate(() => localStorage.setItem('ion27:deny', '1'));
  await p.$eval('#cnB form[data-f="carnet"] .acts .btn:not(.s)', e => e.click()); await sleep(1500);
  await p.evaluate(() => localStorage.removeItem('ion27:deny'));
  ok(!(await forme()), 'refus d\'un souvenir : la météo déjà prise revient en saisie');
  await wxBtn(p, 'write');
  ok(!(await forme()) && /12 nds/.test(await txt(p, '#cnB .cnwx[data-d="ven"]')), 'refus d\'un souvenir : la météo déjà prise revient en saisie');
  /* « Revenir au calcul » : le relevé tarde, un autre téléphone corrige entre-temps */
  await p.evaluate(() => { const f = window.fetch; window.fetch = (u, o) => /start_date=/.test(String(u)) ? new Promise(r => setTimeout(r, 1500)).then(() => f(u)) : f(u, o); });
  await p.$eval('#cnB [data-cn="wxauto"][data-id="ven"]', e => e.click()); await sleep(300);
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); d.carnet['meteo-ven'].wx.kn = 22; d.carnet['meteo-ven'].at = 5; localStorage.setItem('ion27db:demo', JSON.stringify(d)); dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })); });
  await sleep(2000);
  ok(/rien n'a été remplacé/.test(await txt(p, '#toast')), 'pas de message : ' + await txt(p, '#toast'));
  const w = (await base(p)).carnet['meteo-ven'];
  ok(w.wx.kn === 22 && !w.auto && /22 nds/.test(await txt(p, '#cnB .cnwx[data-d="ven"]')), 'correction écrasée : ' + JSON.stringify(w));
  return p;
});
T('E321', 'Météo du carnet : souvenir retiré pendant la saisie, « - » gardé, double toucher, correction d\'un autre, deux refus (#321)', async () => {
  const p = await page(); await faireDate(p, '2027-08-29T10:00:00+03:00');
  const met = (day, kn) => ({ day, wx: { kn, dir: 270, code: 3, t: 27 }, spot: '', auto: false });
  const db = { crew: CREW, carnet: { c1: { day: 'ven', text: 'Fin', by: 'fran', at: 1 }, c2: { day: 'jeu', text: 'Kioni', by: 'fran', at: 1 }, 'meteo-ven': met('ven', 9), 'meteo-jeu': met('jeu', 8) } };
  await open(p, { sk: true, me: 'fran', db }); await carnet(p);
  let reponse = false; const msg = []; p.removeAllListeners('dialog'); p.on('dialog', d => { msg.push(d.message()); reponse ? d.accept() : d.dismiss(); });
  const champ = n => p.$eval('#cnB input[name="' + n + '"]', e => e.value).catch(() => '(fermé)');
  const enregistrer = async () => { await p.$eval('#cnB form[data-f="wx"] .acts .btn:not(.s)', e => e.click()); await sleep(600); };
  const taper = async (n, v) => { await p.$eval('#cnB input[name="' + n + '"]', e => { e.value = ''; e.focus(); }); await p.keyboard.type(v); };
  /* écriture venue d'un autre téléphone */
  const ailleurs = async (f, arg) => { await p.evaluate((src, a) => { const d = JSON.parse(localStorage.getItem('ion27db:demo')); new Function('c', 'a', src)(d.carnet, a); localStorage.setItem('ion27db:demo', JSON.stringify(d)); dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })); }, f, arg); await sleep(600); };
  /* « - » seul, puis une donnée arrive, puis « 5 » */
  await wxBtn(p, 'wxedit', 'ven'); await taper('wxt', '-'); await ailleurs("c.c1.text='Fin !'"); await p.keyboard.type('5');
  ok(await champ('wxt') === '-5', '« - » perdu : ' + await champ('wxt'));
  /* dernier souvenir du jour retiré pendant la saisie */
  await ailleurs("delete c.c1"); ok(await champ('wxt') === '-5', 'formulaire disparu avec le souvenir');
  await ailleurs("c.c1={day:'ven',text:'Fin',by:'fran',at:1}");
  /* corrigée ailleurs : refuser garde la saisie et la correction, accepter remplace */
  await ailleurs("c['meteo-ven'].wx.kn=22"); await enregistrer();
  ok(msg.length === 1 && /22 nds/.test(msg[0]), 'pas de demande : ' + msg.join());
  ok((await base(p)).carnet['meteo-ven'].wx.kn === 22 && await champ('wxt') === '-5', 'refus : écrit ou saisie perdue');
  reponse = true; await enregistrer();
  ok((await base(p)).carnet['meteo-ven'].wx.t === -5, 'accord : non écrit');
  /* deux toucher sur « Revenir au calcul » */
  await p.$eval('#cnB [data-cn="wxauto"][data-id="ven"]', e => { e.click(); e.click(); }); await sleep(1500);
  ok((await base(p)).carnet['meteo-ven'].auto && !/rien n'a été remplacé/.test(await txt(p, '#toast')), 'double toucher : ' + await txt(p, '#toast'));
  /* deux météos envoyées puis refusées toutes les deux : les deux saisies reviennent */
  await p.evaluate(() => localStorage.setItem('ion27:deny', 'apres'));
  for (const [j, v] of [['jeu', '31'], ['ven', '33']]) { await p.$eval('#cnB [data-cn="wxedit"][data-id="' + j + '"]', e => e.click()); await sleep(30); await p.$eval('#cnB input[name="wxkn"]', (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, v); await p.$eval('#cnB form[data-f="wx"] .acts .btn:not(.s)', e => e.click()); await sleep(30); }
  await sleep(1500); await p.evaluate(() => localStorage.removeItem('ion27:deny'));
  /* « Corriger » sur l'autre jour : sa saisie s'ouvre, celle qu'on quitte attend son tour */
  const a = await champ('wxkn'), autre = a === '31' ? 'ven' : 'jeu';
  await p.$eval('#cnB [data-cn="wxedit"][data-id="' + autre + '"]', e => e.click()); await sleep(600);
  const vus = [await champ('wxkn')]; ok(vus[0] !== a, 'saisie en attente non rouverte : ' + vus[0]);
  await wxBtn(p, 'wxno'); vus.push(await champ('wxkn'));
  ok(vus.sort().join() === '31,33', 'saisies revenues : ' + vus.join());
  await wxBtn(p, 'wxno'); ok(!(await has(p, '#cnB form[data-f="wx"]')), 'un formulaire reste');
  /* le même jour, deux fois avant le refus : envoyé deux fois, ou rouvert et entamé. Personne d'autre n'a écrit : rien à demander. */
  const vite = async (kn, envoyer) => { await p.$eval('#cnB [data-cn="wxedit"][data-id="ven"]', e => e.click()); await sleep(30); await p.$eval('#cnB input[name="wxkn"]', (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, kn); if (envoyer) { await p.$eval('#cnB form[data-f="wx"] .acts .btn:not(.s)', e => e.click()); await sleep(30); } };
  for (const second of [true, false]) {
    await p.evaluate(() => localStorage.setItem('ion27:deny', 'apres'));
    await vite('41', true); await vite('42', second); await sleep(1500);
    await p.evaluate(() => localStorage.removeItem('ion27:deny'));
    ok(await champ('wxkn') === '42', 'saisie 42 perdue : ' + await champ('wxkn'));
    const n = msg.length; await enregistrer();
    ok(msg.length === n, 'fausse alerte : ' + msg[msg.length - 1]);
    ok((await base(p)).carnet['meteo-ven'].wx.kn === 42, 'non écrit');
    await wxBtn(p, 'wxedit', 'ven'); await taper('wxkn', '9'); await enregistrer();
  }
  /* « Revenir au calcul » sur un second jour pendant que le premier attend sa réponse */
  await wxBtn(p, 'wxedit', 'jeu'); await taper('wxkn', '8'); await enregistrer();
  await p.evaluate(() => { const f = window.fetch; window.fetch = (u, o) => /start_date=/.test(String(u)) ? new Promise(r => setTimeout(r, 1200)).then(() => f(u)) : f(u, o); });
  for (const j of ['ven', 'jeu']) await p.$eval('#cnB [data-cn="wxauto"][data-id="' + j + '"]', e => e.click());
  await sleep(2500);
  const c = (await base(p)).carnet; ok(c['meteo-ven'].auto && c['meteo-jeu'].auto, 'un des deux jours ignoré');
  return p;
});
T('E192', 'Météo du carnet : ouverte bien plus tard, elle vient de l\'archive', async () => {
  WXJ.vu.length = 0;
  const p = await page(); await faireDate(p, '2027-12-01T10:00:00+02:00'); await open(p, { sk: true, me: 'fran', db: { crew: CREW, carnet: { c1: { day: 'ven', text: 'Fin', by: 'fran', at: 1 } } } }); await carnet(p); await sleep(900);
  ok(WXJ.vu.length === 8 && WXJ.vu.every(u => /archive-api\.open-meteo\.com/.test(u)), 'adresse : ' + WXJ.vu.join(' '));
  return p;
});


/* ---------- accueil : écrans courts (#284) ---------- */
T('E284', 'Accueil : téléphone couché, le bouton principal et « Coller mon lien » sans défiler ; petit écran, un espace sous le titre (#284)', async () => {
  const n = DBE(); n.news = { a: { t: 'Assurance voyage à prendre avant le 15 mars, pensez à vérifier que votre carte bancaire ne la donne pas déjà.', by: 'skipper', at: J } };
  /* trois lignes sur un téléphone couché ; « long » : la plus longue annonce que l'appli accepte */
  n.news.a.t = (n.news.a.t + ' ').repeat(2).slice(0, 200);
  const long = JSON.parse(JSON.stringify(n)); long.news.a.t = (n.news.a.t + ' ').repeat(3).slice(0, 400);
  const cas = { relie: { me: 'paul', db: DBE(), query: '?local&phase=prep' }, 'pas-relie': { hash: 'x' }, visiteur: { hash: 'v=vitrine', db: null, query: '?local&phase=prep' }, message: { me: 'paul', db: n, query: '?local&phase=prep' }, 'message-long': { me: 'paul', db: long, query: '?local&phase=prep' } };
  const p = await page();
  const mesure = () => p.evaluate(() => { const R = s => { const e = document.querySelector(s), r = e && e.getBoundingClientRect(); return r && r.height ? r : null; };
    const entier = s => { const r = R(s); return !!r && r.top >= 0 && r.bottom <= innerHeight; }, t = R('#splash .spc > h1'), sous = R('#todoH:not(:empty)') || R('#goB');
    return { lu: [...document.querySelectorAll('.newsb p')].slice(0, 1).every(e => e.scrollHeight <= e.clientHeight + 1), cta: entier('#goB'), lien: entier('#lienB'), urg: entier('#urgTop') || entier('#urgTop'), rem: entier('#duoH .rem'), espace: t ? Math.round(sous.top - t.bottom) : null }; });
  for (const [w, h] of [[667, 375], [844, 390], [320, 568], [360, 640]]) {
    await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true });
    for (const [nom, o] of Object.entries(cas)) {
      await open(p, o); const m = await mesure(), ou = w + '×' + h + ' ' + nom + ' : ' + JSON.stringify(m);
      ok((nom === 'pas-relie' || m.cta) && m.urg, 'bouton hors de l\'écran, ' + ou);
      if (nom === 'pas-relie') ok(m.lien, '« Coller mon lien » hors de l\'écran, ' + ou);
      if (nom === 'pas-relie' && h < 500) { await p.click('#lienB'); await p.type('#lienF input', 'x'); ok(await vis(p, '#lienF input'), 'formulaire du lien recouvert, ' + ou); }
      /* couché : une annonce, même longue, se lit en entier avant « OK, vu » */
      if (nom === 'message' && h < 500) ok(m.lu, 'annonce rognée, ' + ou);
      if (m.espace !== null) ok(m.espace >= 6, 'titre collé à ce qui suit, ' + ou);
      if (w === 320 && nom === 'message') ok(m.rem, 'remarque hors de l\'écran, ' + ou);
      await noOverflow(p, ou); if (w !== 844) await shot(p, 'E284-' + w + '-' + nom);
    }
  }
  return p;
});

/* ---------- « Un souci ? » : finitions (#129) ---------- */
T('E129', 'Remarque : refusée tard, le texte est gardé ; erreur auto refusée muette ; clé visiteur masquée ; toucher à côté ferme sans perdre (#129)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW, conf: { pub: { vk: 'cleVisiteur123456', off: false, at: 1 } } } });
  const ouvrir = async () => { await p.$eval('#spRet', e => e.click()); await sleep(400); };
  const texte = () => p.$eval('#retF textarea', e => e.value);
  const envoyer = async () => { await p.$eval('#retF .btn:not(.s)', e => e.click()); await sleep(800); };
  await ouvrir(); await p.type('#retF textarea', 'Abandonné en route'); await p.mouse.click(5, 5); await sleep(400);
  ok(!(await cls(p, '#retM', 'on')), 'toucher à côté ne ferme pas');
  await ouvrir(); ok(await texte() === 'Abandonné en route', 'texte perdu en fermant à côté'); await shot(p, 'E129-fenetre');
  await p.evaluate(() => localStorage.setItem('ion27:deny', 'apres')); await envoyer();
  await ouvrir(); ok(await texte() === 'Abandonné en route', 'refus tardif : texte perdu');
  await p.evaluate(() => localStorage.removeItem('ion27:deny')); await envoyer();
  await ouvrir(); ok(await texte() === '', 'message accepté mais encore là');
  await p.type('#retF textarea', 'Ma clé : cleVisiteur123456'); await envoyer();
  const r = Object.values((await DB(p)).retours || {}).map(x => x.t);
  ok(r.length === 2 && !/cleVisiteur/.test(r.join()), 'clé visiteur partie en clair : ' + r.join(' | '));
  /* appli fermée avant la réponse de la base : le texte revient ; « Annuler » l'abandonne */
  await p.evaluate(() => localStorage.setItem('ion27:retb:demo', JSON.stringify({ k: 'idee', t: 'Parti sans réponse', a: 0 })));
  await p.reload({ waitUntil: 'load' }); await sleep(1500); await ouvrir(); ok(await texte() === 'Parti sans réponse', 'envoi sans réponse : texte perdu');
  await p.$eval('#retX', e => e.click()); await ouvrir(); ok(await texte() === '', '« Annuler » ne l\'abandonne pas');
  await p.$eval('#retX', e => e.click());
  await sleep(6500); await p.evaluate(() => { localStorage.setItem('ion27:deny', '1'); dispatchEvent(new ErrorEvent('error', { error: new Error('boum essai'), message: 'boum essai' })); }); await sleep(900);
  ok(!(await p.$$eval('.toast.on', l => l.map(e => e.textContent).join())).match(/Échec|refusé/), 'message d\'échec sans rien avoir demandé');
  return p;
});

T('E348', 'Remarques : deux messages refusés reviennent tous les deux, l\'un après l\'autre ; « Annuler » n\'abandonne que celui affiché (#348)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  const ouvrir = async () => { await p.$eval('#spRet', e => e.click()); await sleep(400); };
  const texte = () => p.$eval('#retF textarea', e => e.value);
  const ecrire = t => p.$eval('#retF textarea', (e, t) => { e.value = t; }, t);
  const envoyer = async () => { await p.$eval('#retF .btn:not(.s)', e => e.click()); await sleep(900); };
  const attente = () => p.$eval('#retN', e => e.getBoundingClientRect().height ? e.textContent : '');
  /* deux envois refusés, sans rouvrir la fenêtre entre les réponses */
  await p.evaluate(() => localStorage.setItem('ion27:deny', 'apres'));
  await ouvrir(); ok(await attente() === '', 'annonce à tort : ' + await attente()); await ecrire('Premier'); await envoyer();
  /* la zone vidée à la main : « Second » est un autre message, il ne remplace pas « Premier » */
  const vider = () => p.$eval('#retF textarea', e => { e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await ouvrir(); await vider(); await ecrire('Second'); await envoyer();
  await p.reload({ waitUntil: 'load' }); await sleep(1500);
  await ouvrir(); ok(await texte() === 'Premier', 'premier perdu : ' + await texte());
  ok(/1 autre message/.test(await attente()), 'second non annoncé : ' + await attente()); await shot(p, 'E348-deux');
  await p.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true }); await sleep(300);
  ok(await p.$eval('#retF .btn:not(.s)', b => b.getBoundingClientRect().bottom <= innerHeight), '« Envoyer » hors de l\'écran');
  await shot(p, 'E348-petit');
  await p.evaluate(() => localStorage.removeItem('ion27:deny')); await envoyer();
  await ouvrir(); ok(await texte() === 'Second', 'second perdu : ' + await texte()); ok(await attente() === '', 'annonce restée');
  await envoyer(); await ouvrir(); ok(await texte() === '', 'un message accepté revient : ' + await texte());
  const r = Object.values((await DB(p)).retours || {}).map(x => x.t).sort();
  ok(r.join() === 'Premier,Second', 'partis : ' + r.join());
  /* « Annuler » abandonne le message affiché, pas les suivants */
  await p.evaluate(() => localStorage.setItem('ion27:retl:demo', JSON.stringify([{ id: 'u', k: 'souci', t: 'À jeter', a: 1 }, { id: 'v', k: 'idee', t: 'À garder', a: 1 }])));
  await p.$eval('#retX', e => e.click()); await ouvrir(); ok(await texte() === 'À jeter', 'ordre : ' + await texte());
  await p.$eval('#retX', e => e.click()); await ouvrir(); ok(await texte() === 'À garder', '« Annuler » : ' + await texte());
  /* parti depuis un autre onglet pendant que la fenêtre le gardait : il n'est plus proposé */
  await p.mouse.click(5, 5); await sleep(300); await p.evaluate(() => localStorage.removeItem('ion27:retl:demo'));
  await ouvrir(); ok(await texte() === '', 'message déjà parti reproposé : ' + await texte());
  const garder = l => p.evaluate(l => localStorage.setItem('ion27:retl:demo', JSON.stringify(l)), l);
  const restent = () => p.evaluate(() => JSON.parse(localStorage.getItem('ion27:retl:demo') || '[]').map(e => e.t).join());
  /* vider puis écrire autre chose puis « Annuler » : le message gardé reste */
  await p.mouse.click(5, 5); await sleep(300); await garder([{ id: 'u', k: 'souci', t: 'U', a: 1 }, { id: 'v', k: 'idee', t: 'V', a: 1 }]);
  await ouvrir(); await vider(); await ecrire('Brouillon neuf');
  await p.$eval('#retX', e => e.click()); await sleep(400); ok(await restent() === 'U,V', '« Annuler » a retiré un message non affiché : ' + await restent());
  /* la fenêtre ouverte, le message part depuis un autre onglet : « Envoyer » ne le double pas */
  const avant = Object.keys((await DB(p)).retours || {}).length;
  await ouvrir(); await garder([]); await envoyer();
  ok(Object.keys((await DB(p)).retours || {}).length === avant, 'envoyé deux fois');
  /* stockage plein : le message d'une version d'avant n'est pas effacé tant que la liste ne s'écrit pas */
  await p.evaluate(() => { localStorage.setItem('ion27:retb:demo', JSON.stringify({ k: 'idee', t: 'Ancien', a: 1 }));
    const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'ion27:retl:demo') throw new Error('plein'); return s.call(this, k, v); }; });
  await ouvrir(); ok(await texte() === 'Ancien' && await p.evaluate(() => !!localStorage.getItem('ion27:retb:demo')), 'message ancien perdu');
  await p.$eval('#retX', e => e.click()); await ouvrir(); ok(await texte() === '', 'ancien message impossible à abandonner : ' + await texte());
  return p;
});

T('E433', 'Remarques parties sans réponse, appli fermée : renvoyées seules à la réouverture, une fois chacune ; refusées : le texte revient (#433)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  const ouvrir = async () => { await p.$eval('#spRet', e => e.click()); await sleep(400); };
  const texte = () => p.$eval('#retF textarea', e => e.value);
  const envoyer = async t => { await ouvrir(); await p.$eval('#retF textarea', (e, t) => { e.value = t; }, t); await p.$eval('#retF .btn:not(.s)', e => e.click()); await sleep(600); };
  const garde = () => p.evaluate(() => JSON.parse(localStorage.getItem('ion27:retl:demo') || '[]'));
  const base = async () => Object.entries((await DB(p)).retours || {});
  const rouvrir = async () => { await p.reload({ waitUntil: 'load' }); await sleep(1500); };
  /* trois envois sans réponse, comme hors ligne */
  await p.evaluate(() => localStorage.setItem('ion27:muet', '1'));
  for (const t of ['Un', 'Deux', 'Trois']) await envoyer(t);
  ok((await garde()).length === 3 && (await base()).length === 3, 'départ : ' + JSON.stringify(await garde()));
  await ouvrir(); ok(await texte() === '', 'reproposé dans la même ouverture'); await p.mouse.click(5, 5); await sleep(300);
  /* toujours sans réseau à la réouverture : rien n'est perdu, rien n'est à valider */
  await rouvrir(); ok((await garde()).length === 3, 'perdu sans réseau');
  await ouvrir(); ok(await texte() === '', 'à valider à la main : ' + await texte()); await p.mouse.click(5, 5); await sleep(300);
  /* l'un d'eux n'était jamais arrivé ; le réseau revient : les trois sont dans la base, une fois chacun, le téléphone oublie */
  const avant = await base();
  await p.evaluate(() => { localStorage.removeItem('ion27:muet'); const db = JSON.parse(localStorage.getItem('ion27db:demo')); delete db.retours[Object.keys(db.retours)[1]]; localStorage.setItem('ion27db:demo', JSON.stringify(db)); });
  await rouvrir();
  const apres = await base();
  ok(apres.length === 3 && JSON.stringify(apres.map(x => JSON.stringify(x)).sort()) === JSON.stringify(avant.map(x => JSON.stringify(x)).sort()), 'renvoi différent ou doublé : ' + JSON.stringify(apres));
  ok((await garde()).length === 0, 'encore gardés : ' + JSON.stringify(await garde()));
  await ouvrir(); ok(await texte() === '', 'message parti reproposé'); await p.mouse.click(5, 5); await sleep(300);
  /* le renvoi refusé : le texte revient dans la fenêtre, et se renvoie */
  await p.evaluate(() => localStorage.setItem('ion27:muet', '1')); await envoyer('Quatre');
  await p.evaluate(() => { localStorage.removeItem('ion27:muet'); const db = JSON.parse(localStorage.getItem('ion27db:demo')); db.retours = {}; localStorage.setItem('ion27db:demo', JSON.stringify(db)); localStorage.setItem('ion27:deny', '1'); });
  await rouvrir(); ok(/refusé/.test(await txt(p, '#toast')), 'refus muet : ' + await txt(p, '#toast'));
  await ouvrir(); ok(await texte() === 'Quatre', 'texte perdu après refus : ' + await texte());
  await p.evaluate(() => localStorage.removeItem('ion27:deny')); await p.$eval('#retF .btn:not(.s)', e => e.click()); await sleep(600);
  ok((await base()).map(x => x[1].t).join() === 'Quatre' && (await garde()).length === 0, 'renvoi à la main : ' + JSON.stringify(await base()));
  /* un message refusé affiché dans deux onglets : parti depuis l'autre, puis retouché ici, il part quand même */
  await p.evaluate(() => localStorage.setItem('ion27:retl:demo', JSON.stringify([{ id: 'zz1', k: 'souci', t: 'Cinq', a: 1 }])));
  await ouvrir(); ok(await texte() === 'Cinq', 'refusé non proposé : ' + await texte());
  await p.evaluate(() => { const db = JSON.parse(localStorage.getItem('ion27db:demo')); db.retours.zz1 = { kind: 'souci', t: 'Cinq', page: 'accueil', v: 'autre onglet', by: 'paul', at: 5 }; localStorage.setItem('ion27db:demo', JSON.stringify(db)); });
  await p.evaluate(() => dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })));
  await p.$eval('#retF textarea', e => { e.value = 'Cinq retouché'; }); await p.$eval('#retF .btn:not(.s)', e => e.click()); await sleep(600);
  ok((await base()).map(x => x[1].t).sort().join() === 'Cinq,Cinq retouché,Quatre' && (await garde()).length === 0, 'bloqué sur l\'ancien numéro : ' + JSON.stringify([await base(), await garde()]));
  /* un message gardé par une version d'avant (sans fiche) : proposé, comme avant */
  await p.evaluate(() => localStorage.setItem('ion27:retl:demo', JSON.stringify([{ id: 'vieux1', k: 'idee', t: "D'avant", a: 0 }])));
  await rouvrir(); ok((await garde()).length === 1, 'renvoyé seul sans fiche');
  await ouvrir(); ok(await texte() === "D'avant", 'message d\'avant non proposé : ' + await texte());
  return p;
});

/* ---------- deux skippers (#159) ---------- */
T('E159', 'Deux skippers : la journée changée ailleurs n\'est pas écrasée sans le dire ; une résa supprimée ailleurs ne revient pas (#159)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW, docs: { d1: { cat: 'taxi', t: 'Taxi', by: 'paul', at: 1 } } } }); await enter(p);
  p.on('dialog', d => d.accept());
  const jour = async () => { if (!(await p.$('#cards [data-eday="lun"]'))) { await p.click('#dayBar [data-d="lun"]'); await sleep(900); } await p.$eval('#cards [data-eday="lun"]', e => e.click()); await sleep(500); };
  const ecrire = async t => { await p.$eval('#dayF [name="t"]', (e, t) => { e.value = t; e.dispatchEvent(new Event('input', { bubbles: true })); }, t); await p.$eval('#dayF', f => f.requestSubmit()); await sleep(700); };
  const titre = async () => ((await DB(p)).days.lun || {}).t;
  await jour(); await arrive(p, db => { db.days = { lun: { t: 'La sienne' } }; });
  await ecrire('La mienne');
  ok(await titre() === 'La sienne' && /La sienne/.test(await txt(p, '#dayC')), 'écrasée sans avertir : ' + await titre());
  ok(await p.$eval('#dayF [name="t"]', e => e.value) === 'La mienne', 'ma saisie a disparu');
  await shot(p, 'E159-conflit');
  await p.$eval('#dayF [data-a="dtheirs"]', e => e.click()); await sleep(500);
  ok(await titre() === 'La sienne' && !(await cls(p, '#sheet', 'on')), '« Garder la sienne » : ' + await titre());
  await jour(); await arrive(p, db => { db.days = { lun: { t: 'Encore la sienne' } }; });
  await ecrire('La mienne'); await p.$eval('#dayF [data-a="dmine"]', e => e.click()); await sleep(700);
  ok(await titre() === 'La mienne', '« Écraser » : ' + await titre());
  await jour(); await ecrire('Sans personne'); ok(await titre() === 'Sans personne' && !(await cls(p, '#sheet', 'on')), 'avertissement à tort');
  /* la résa : supprimée pendant que je l'écris */
  await crew(p, 'docs'); await p.$eval('#crB [data-a2="docE"][data-id="d1"]', e => e.click()); await sleep(400);
  await arrive(p, db => { delete db.docs.d1; });
  await p.$eval('#crB form[data-f="doc"]', f => f.requestSubmit()); await sleep(700);
  ok(!Object.keys((await DB(p)).docs || {}).length, 'résa revenue : ' + JSON.stringify((await DB(p)).docs));
  ok(await p.$eval('#crB form[data-f="doc"] [name="t"]', e => e.value) === 'Taxi', 'saisie perdue');
  await p.$eval('#crB form[data-f="doc"]', f => f.requestSubmit()); await sleep(700);
  const d = Object.values((await DB(p)).docs); ok(d.length === 1 && d[0].by === 'fran', 'recréation voulue ratée : ' + JSON.stringify(d));
  return p;
});

T('E484', 'Résas : le changement d\'un autre n\'est plus écrasé ; le même champ changé des deux côtés est demandé (#484)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW, docs: { d1: { cat: 'taxi', t: 'Taxi', ref: 'A1', note: 'Porte 3', who: 'parti', url: 'exemple.org', by: 'paul', at: 1 } } } }); await enter(p);
  const F = '#crB form[data-f="doc"]';
  const doc = async () => (await DB(p)).docs.d1;
  const modifie = async () => { await p.$eval('#crB [data-a2="docE"][data-id="d1"]', e => e.click()); await sleep(400); };
  const ecrire = async (n, v) => p.$eval(F + ' [name="' + n + '"]', (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  const envoyer = async () => { await p.$eval(F, f => f.requestSubmit()); await sleep(600); };
  await crew(p, 'docs'); await modifie(); await ecrire('note', 'Porte 4');
  await arrive(p, db => { db.docs.d1.ref = 'B2'; });
  await envoyer();
  let d = await doc(); ok(d.note === 'Porte 4' && d.ref === 'B2', 'champ non touché renvoyé : ' + JSON.stringify(d));
  ok(d.who === '' && d.url === 'https://exemple.org' && !(await has(p, F)), 'personne retirée ou vieille adresse non réparées : ' + JSON.stringify(d));
  /* le même champ des deux côtés : rien n'est écrit avant le choix, ma saisie reste */
  await modifie(); await ecrire('note', 'La mienne'); await ecrire('tel', '+30 1');
  await arrive(p, db => { db.docs.d1.note = 'La sienne'; });
  await envoyer();
  d = await doc(); ok(d.note === 'La sienne' && !d.tel && /La sienne/.test(await txt(p, '#docC')), 'écrasée sans avertir : ' + JSON.stringify(d));
  ok(await p.$eval(F + ' [name="note"]', e => e.value) === 'La mienne', 'ma saisie a disparu');
  await shot(p, 'E484-conflit');
  await p.$eval('#crB [data-a2="docSienne"]', e => e.click()); await sleep(600);
  d = await doc(); ok(d.note === 'La sienne' && d.tel === '+30 1' && !(await has(p, F)), '« Garder la sienne » : ' + JSON.stringify(d));
  /* « Écraser » ; changée encore entre-temps, l'avertissement revient */
  await modifie(); await ecrire('note', 'La mienne');
  await arrive(p, db => { db.docs.d1.note = 'Deux'; }); await envoyer();
  await arrive(p, db => { db.docs.d1.note = 'Trois'; });
  await p.$eval('#crB [data-a2="docMienne"]', e => e.click()); await sleep(600);
  ok((await doc()).note === 'Trois' && /Trois/.test(await txt(p, '#docC')), 'second changement écrasé : ' + (await doc()).note);
  await p.$eval('#crB [data-a2="docMienne"]', e => e.click()); await sleep(600);
  d = await doc(); ok(d.note === 'La mienne' && d.ref === 'B2' && !(await has(p, F)), '« Écraser » : ' + JSON.stringify(d));
  const clic = async a => { await p.$eval('#crB [data-a2="' + a + '"]', e => e.click()); await sleep(600); };
  /* « Garder la sienne » tient quand un second avertissement suit */
  await modifie(); await ecrire('note', 'MA note'); await ecrire('tel', '111');
  await arrive(p, db => { db.docs.d1.note = 'SA note'; }); await envoyer();
  await arrive(p, db => { db.docs.d1.tel = '333'; }); await clic('docSienne');
  ok(/333/.test(await txt(p, '#docC')), 'second avertissement absent'); await clic('docSienne');
  d = await doc(); ok(d.note === 'SA note' && d.tel === '333' && !(await has(p, F)), '« Garder la sienne » deux fois : ' + JSON.stringify(d));
  /* un champ retouché pendant l'avertissement est demandé lui aussi ; titre vidé, les boutons répondent encore */
  await modifie(); await ecrire('note', 'MA note 2');
  await arrive(p, db => { db.docs.d1.note = 'SA note 2'; db.docs.d1.ref = 'SA ref'; }); await envoyer();
  await ecrire('ref', 'MA ref'); await ecrire('t', ' '); await clic('docMienne'); ok((await doc()).note === 'SA note 2', 'titre vide envoyé');
  await ecrire('t', 'Taxi'); await clic('docMienne');
  ok((await doc()).ref === 'SA ref' && /SA ref/.test(await txt(p, '#docC')), 'champ écrasé sans être montré : ' + (await doc()).ref);
  await clic('docMienne'); d = await doc(); ok(d.ref === 'MA ref' && d.note === 'MA note 2', 'après les deux accords : ' + JSON.stringify(d));
  /* supprimée ailleurs sans que ce téléphone l'ait reçu : pas de morceau sans titre, et c'est dit */
  await modifie(); await ecrire('note', 'Trop tard');
  await p.evaluate(() => { const k = Object.keys(localStorage).find(k => { try { return !!JSON.parse(localStorage[k]).docs; } catch (_) { return false; } });
    const db = JSON.parse(localStorage[k]); delete db.docs.d1; localStorage[k] = JSON.stringify(db); localStorage.setItem('ion27:lent', '1'); });
  await envoyer(); ok(!(await DB(p)).docs.d1, 'fiche recréée : ' + JSON.stringify((await DB(p)).docs));
  return p;
});

/* ---------- accueil : une annonce coupée le dit (#322) ---------- */
T('E322', 'Accueil, petit téléphone debout : sous une annonce trop longue, une ombre dit qu\'il y a une suite ; courte, rien de plus (#322)', async () => {
  const db = t => { const n = DBE(); n.news = { a: { t, by: 'skipper', at: J } }; return n; };
  const p = await page();
  await p.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true });
  const lu = () => p.$eval('#newsS .newsb p', e => ({ suite: e.scrollHeight > e.clientHeight + 1, ombre: getComputedStyle(e).backgroundImage.includes('rgba(59, 42, 0') }));
  await open(p, { me: 'paul', db: db('Assurance voyage à prendre avant le 15 mars, pensez à vérifier que votre carte bancaire ne la donne pas déjà. '.repeat(2).slice(0, 200)), query: '?local&phase=prep' });
  let m = await lu(); ok(m.suite && m.ombre, 'annonce coupée sans le dire : ' + JSON.stringify(m)); await shot(p, 'E322-longue');
  await open(p, { me: 'paul', db: db('Rendez-vous à 18 h.'), query: '?local&phase=prep' });
  m = await lu(); ok(!m.suite, 'annonce courte coupée'); await shot(p, 'E322-courte');
  return p;
});

/* ---------- accueil : longue annonce sur téléphone debout (#305) ---------- */
T('E305', 'Accueil : sous une longue annonce non lue, « Urgences » entier sans défiler, une seule fois, avant, à bord et après (#305)', async () => {
  const long = ('Assurance voyage à prendre avant le 15 mars, pensez à vérifier que votre carte bancaire ne la donne pas déjà. ').repeat(4).slice(0, 400);
  const une = DBE(); une.news = { a: { t: long, by: 'skipper', at: J } };
  const deux = DBE(); deux.news = { a: { t: 'Court.', by: 'skipper', at: J }, b: { t: long, by: 'skipper', at: J - 1000 } };
  const p = await page();
  /* « Urgences » : un seul bouton affiché, entier à l'écran et non recouvert */
  const urg = () => p.evaluate(() => { const vus = [...document.querySelectorAll('#urgTop')].filter(b => b.getClientRects().length);
    return vus.length === 1 && (() => { const b = vus[0], r = b.getBoundingClientRect(); return r.height > 20 && r.top >= 0 && r.bottom <= innerHeight && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; })(); });
  for (const [w, h] of [[375, 812], [390, 844], [412, 915]]) {
    await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true });
    for (const phase of ['prep', 'trip', 'after']) for (const db of [une, deux]) {
      const ou = w + '×' + h + ' ' + phase + ' ' + Object.keys(db.news).length + ' annonce(s)';
      await open(p, { me: 'paul', db, query: '?local&phase=' + phase });
      ok(await p.$('#newsS .newsb'), 'annonce absente, ' + ou);
      ok(await urg(), '« Urgences » hors de l\'écran, en double ou recouvert, ' + ou);
      await noOverflow(p, ou);
      /* « Embarquer » entier sans défiler sur 375 × 812, même avec la longue annonce (critère de #329) */
      if (w === 375) ok(await p.$eval('#goB', e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), '« Embarquer » coupé, ' + ou);
      if (db === une) {
        await shot(p, 'E305-' + w + '-' + phase);
        /* la longue annonce se lit jusqu'au bout et « OK, vu » reste touchable ; « Urgences » revient à sa place */
        await p.$eval('#newsS [data-newsok]', b => b.scrollIntoView({ block: 'center' }));
        await p.click('#newsS [data-newsok]'); await sleep(400);
        ok(!await p.$('#newsS .newsb'), 'annonce toujours là, ' + ou);
        await p.$eval('#splash .spc', e => { e.scrollTop = 0; });
        ok(await urg(), '« Urgences » après « OK, vu », ' + ou);
      }
    }
  }
  return p;
});

/* ---------- accueil : téléphone couché, « Urgences » et le message du skipper (#329) ---------- */
T('E329', 'Accueil couché : en faisant défiler, « Urgences » ne passe jamais sur le message ni son compteur, et reste entier et touchable (#329)', async () => {
  const long = ('Assurance voyage à prendre avant le 15 mars, pensez à vérifier que votre carte bancaire ne la donne pas déjà. ').repeat(4).slice(0, 400);
  const une = DBE(); une.news = { a: { t: long, by: 'skipper', at: J } };
  const deux = DBE(); deux.news = { a: { t: long, by: 'skipper', at: J }, b: { t: long, by: 'skipper', at: J - 1000 } };
  const p = await page();
  for (const [w, h] of [[568, 320], [640, 360], [667, 375]]) {
    await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true });
    for (const phase of ['prep', 'trip', 'after']) for (const db of [une, deux]) {
      const ou = w + '×' + h + ' ' + phase + ' ' + Object.keys(db.news).length + ' annonce(s)';
      await open(p, { me: 'paul', db, query: '?local&phase=' + phase });
      ok(await p.$('#newsS .newsb'), 'annonce absente, ' + ou);
      /* à chaque cran du défilement : le texte visible (rogné par la zone qui défile) ne touche pas le bouton */
      const pb = await p.evaluate(() => {
        const z = document.querySelector('#splash .spc'), b = document.getElementById('urgTop');
        for (let y = 0; y <= z.scrollHeight - z.clientHeight + 8; y += 6) {
          z.scrollTop = y;
          const u = b.getBoundingClientRect(), v = z.getBoundingClientRect();
          if (u.height <= 20 || u.top < 0 || u.right > innerWidth || document.elementFromPoint(u.x + u.width / 2, u.y + u.height / 2) !== b) return 'bouton caché à ' + y;
          const it = document.createTreeWalker(document.getElementById('newsS'), NodeFilter.SHOW_TEXT);
          for (let n; (n = it.nextNode());) {
            const g = document.createRange(); g.selectNodeContents(n);
            for (const r of g.getClientRects())
              if (Math.max(r.top, v.top) < Math.min(r.bottom, u.bottom) && Math.max(r.left, u.left) < Math.min(r.right, u.right)) return 'sur « ' + n.textContent.slice(0, 30) + ' » à ' + y;
          }
        }
        return '';
      });
      ok(!pb, pb + ', ' + ou);
      await noOverflow(p, ou);
      if (db === deux && phase === 'trip') await shot(p, 'E329-' + w);
    }
  }
  return p;
});

/* ---------- accueil : couché très bas, le bouton principal sous la barre (#387) ---------- */
T('E387', 'Accueil couché très bas : sous une longue annonce, le bouton principal est entier au-dessus de la barre sans défiler ; l\'annonce se lit et « OK, vu » se touche (#387)', async () => {
  const long = ('Assurance voyage à prendre avant le 15 mars, pensez à vérifier que votre carte bancaire ne la donne pas déjà. ').repeat(4).slice(0, 400);
  const une = DBE(); une.news = { a: { t: long, by: 'skipper', at: J } };
  const p = await page();
  const mesure = () => p.evaluate(() => { const g = document.querySelector('#goB').getBoundingClientRect(), b = document.querySelector('#accB').getBoundingClientRect();
    return { haut: g.top, bas: g.bottom, barre: b.top, h: g.height }; });
  for (const [w, h] of [[568, 320], [568, 350]]) {
    await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true });
    for (const phase of ['prep', 'trip']) for (const sk of [false, true]) {
      const ou = w + '×' + h + ' ' + phase + (sk ? ' skipper' : ' équipier');
      await open(p, { me: 'paul', sk, db: une, query: '?local&phase=' + phase });
      ok(await p.$('#newsS .newsb'), 'annonce absente, ' + ou);
      const m = await mesure(); ok(m.h >= 44 && m.haut >= 0 && m.bas <= m.barre + .5, 'bouton principal sous la barre, ' + ou + ' : ' + JSON.stringify(m));
      await noOverflow(p, ou);
      if (h === 320) await shot(p, 'E387-' + phase + (sk ? '-sk' : ''));
      ok(await p.$eval('#newsS .newsb p', e => { e.scrollTop = e.scrollHeight; return e.clientHeight >= 58 && e.scrollTop + e.clientHeight >= e.scrollHeight - 1; }), 'annonce illisible, ' + ou);
      /* « OK, vu » : entier, non recouvert, et il retire l'annonce */
      await p.$eval('#newsS [data-newsok]', b => b.scrollIntoView({ block: 'center' }));
      await p.click('#newsS [data-newsok]'); await sleep(400);
      ok(!await p.$('#newsS .newsb'), 'annonce toujours là, ' + ou);
    }
  }
  /* programme modifié en plus de l'annonce : la pastille attend le « OK, vu » */
  const maj = DBE(); maj.news = une.news; maj.days = { mar: { t: 'Changé', tl: [], maj: Date.now() - 3600e3 } };
  await p.setViewport({ width: 568, height: 320, isMobile: true, hasTouch: true });
  for (const sk of [false, true]) {
    await open(p, { me: 'paul', sk, db: maj, query: '?local&phase=prep' });
    await p.evaluate(() => localStorage.setItem('ion27:vumaj:demo', '[]')); await p.reload({ waitUntil: 'load' }); await sleep(1500);
    ok(await p.$('#majH button'), 'pastille « Programme modifié » absente');
    const m = await mesure(); ok(!await vis(p, '#majH') && m.bas <= m.barre + .5, 'bouton principal sous la barre avec la pastille : ' + JSON.stringify(m));
    await p.$eval('#newsS [data-newsok]', b => b.click()); await sleep(400);
    ok(await vis(p, '#majH button'), 'pastille pas revenue après « OK, vu »');
  }
  /* au-delà, rien ne change : les blancs d'avant restent */
  await p.setViewport({ width: 640, height: 360, isMobile: true, hasTouch: true });
  await open(p, { me: 'paul', db: une, query: '?local&phase=prep' });
  ok(await p.$eval('#newsS .newsb p', e => getComputedStyle(e).marginTop === '4px' && getComputedStyle(e.closest('.newsb')).paddingTop === '6px'), '640×360 a bougé');
  return p;
});

/* #316 : bas de chaque journée en liste */
const jours = p => p.$$eval('#cards .jour', l => l.map(e => e.dataset.j).join());
const bloc = (p, j) => txt(p, '#cards .jour[data-j="' + j + '"]');
const ajoute = async (p, j) => { await p.$eval('#cards [data-jadd="' + j + '"]', e => e.click()); await sleep(600); await p.$eval('#shB [data-xn]', e => e.click()); await sleep(600); };
const idees = p => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('ion27db:demo')).ideas));
const envoie = async p => { await p.$eval('#ideaF .acts .btn:not(.s)', e => e.click()); await sleep(800); };
/* une partie gagnée : le bateau est posé à sa place, droit et arrêté (b.man : l'état lu et changé par le jeu) */
async function mnGagne(p, chocs = 0) {
  await p.$eval('#manB', (e, chocs) => { Object.assign(e.man, { x: 20, y: 52 - 11.74 / 2 - .4, h: 0, u: 0, v: 0, r: 0, chocs }); }, chocs);
  await sleep(2800);
}
T('E6630', 'Manœuvres (#663) : en monocoque le safran suit la barre ; propulseur lisible en affichage sombre, « bâbord » et « tribord », arrêté quand on lâche', async () => {
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  await open(p, { me: 'paul', db: { crew: CREW, manoeuvres: { paul: { m: { 'manettes:cata:0:30': 1, 'manettes:etrave:0:30': 1 } } } } }); await jeu(p, 'manoeuvre');
  await p.$eval('#crB [data-man="manettes:etrave"]', e => e.click()); await sleep(600);
  const angle = () => p.$eval('#manB .mnsafran', e => +e.getAttribute('transform').match(/rotate\((-?\d+)/)[1]);
  ok(await angle() === 0, 'safran droit au départ'); await p.focus('#manP .barre'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); ok(await angle() < 0, 'barre à droite : ' + await angle());
  /* le dessin refait en cours de partie (place annoncée au port) garde le safran où est la barre */
  const avant = await angle(); await p.$eval('#manB', e => { e.man.annonce = true; }); await sleep(500); ok(await angle() === avant, 'safran remis droit au nouveau dessin');
  ok(await txt(p, '#manP .prop') === 'Propulseur : arrêté', await txt(p, '#manP .prop'));
  const haut = () => p.$eval('#manP .barre', e => e.getBoundingClientRect().top + ' ' + e.parentNode.querySelector('.prop').getBoundingClientRect().height), h0 = await haut();
  const B = await p.$$eval('#manP .etr button', L => L.map(b => { const lum = c => { const [r, g, v] = c.match(/[\d.]+/g).map(Number); return (.2126 * r + .7152 * g + .0722 * v) / 255; }, cs = getComputedStyle(b), r = b.getBoundingClientRect(); return { t: b.textContent, ecart: Math.abs(lum(cs.color) - lum(cs.backgroundColor)), tient: b.scrollWidth <= b.clientWidth && r.bottom <= innerHeight }; }));
  ok(B[0].t === '◀Étrave à bâbord' && B[1].t === '▶Étrave à tribord', B.map(b => b.t).join(' / ')); ok(B.every(b => b.ecart > .5 && b.tient), 'illisible ou coupé : ' + JSON.stringify(B));
  await shot(p, 'E6630');
  await p.$eval('#manP [data-e="-1"]', b => b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
  ok(await txt(p, '#manP .prop') === 'Propulseur : étrave à bâbord', await txt(p, '#manP .prop')); ok(await haut() === h0, 'la barre bouge pendant l’appui : ' + h0 + ' puis ' + await haut());
  /* le jet sort du côté opposé au nez : nez à bâbord, eau à tribord (abscisses positives dans le dessin du bateau) */
  const jet = () => p.$$eval('#manB .mnjet circle', L => L.map(c => +c.getAttribute('cx'))); let J = await jet();
  ok(J.length === 4 && J.every(x => x > 0), 'jet absent ou du mauvais côté : ' + J); await shot(p, 'E6850');
  await p.$eval('#manP [data-e="-1"]', b => b.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true })));
  ok(await txt(p, '#manP .prop') === 'Propulseur : arrêté', 'resté en marche'); ok(!(await jet()).length, 'jet resté à l’écran');
  await p.$eval('#manP [data-e="1"]', b => b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))); J = await jet(); ok(J.length === 4 && J.every(x => x < 0), 'nez à tribord, jet : ' + J);
  await p.$eval('#manP [data-e="1"]', b => b.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true })));
  await p.$eval('#manP [data-mn="retour"]', e => e.click()); await sleep(600); await p.$eval('#crB [data-man="manettes:cata"]', e => e.click()); await sleep(600);
  ok(!(await has(p, '#manB .mnsafran')) && !(await vis(p, '#manP .prop')), 'le catamaran n’a ni safran ni propulseur');
  return p;
});
T('E6740', 'Manœuvres (#674) : l’ancre arrachée laisse son sillon à l’écran, avec un mot tant qu’elle glisse', async () => {
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); const m = {};
  for (const id of ['manettes', 'mouil-sable']) m[id + ':cata:0:30'] = 1;
  await open(p, { me: 'paul', db: { crew: CREW, manoeuvres: { paul: { m } } } }); await jeu(p, 'manoeuvre');
  await p.$eval('#crB [data-man="mouil-sable:cata"]', e => e.click()); await sleep(600);
  ok(!(await has(p, '#manP .mnglisse')), 'pas de sillon au départ');
  await p.$eval('#manB', e => { const s = e.man; Object.assign(s, { y: 40, ancre: [20, 20], out: 25, croc: 0, glisse: [20, 16], glisseT: s.t }); }); await sleep(300);
  ok(await has(p, '#manP .mnglisse path'), 'sillon absent'); ok(/L.ancre glisse/.test(await txt(p, '#manP .mnsur')), 'mot absent : ' + await txt(p, '#manP .mnsur'));
  await shot(p, 'E6740'); await sleep(1300); ok(await has(p, '#manP .mnglisse') && !/L.ancre glisse/.test(await txt(p, '#manP .mnsur')), 'le mot reste');
  return p;
});
T('E2400', 'Manœuvres : la liste, deux doigts sur les deux leviers, un niveau gagné vaut 10 points et ouvre le monocoque, retour à la liste (#585)', async () => {
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW } }); await jeu(p, 'manoeuvre');
  ok((await p.$$('#crB .mnfam li')).length === 37, '37 niveaux attendus');
  /* les familles sont des volets comme au quiz : la première à jouer ouverte, les autres se déplient */
  ok((await p.$$('#crB details.qfam[data-mnfam]')).length === 8 && (await p.$$('#crB details.qfam[data-mnfam][open]')).length === 1, 'huit volets, un seul ouvert');
  await p.$eval('#crB details[data-mnfam="Mouillage"] > summary', s => s.click()); await sleep(200);
  ok((await p.$$('#crB details.qfam[data-mnfam][open]')).length === 2, 'le volet ne s\'ouvre pas'); ok(await p.$eval('#crB [data-man="manettes:etrave"]', b => b.disabled), 'le monocoque doit être fermé'); await noOverflow(p, 'liste des manœuvres'); await shot(p, 'E2400_liste');
  await p.$eval('#crB [data-man="manettes:cata"]', e => e.click()); await sleep(600);
  ok(await cls(p, '#manP', 'on'), 'l\'écran de jeu ne s\'ouvre pas'); await shot(p, 'E2400_jeu');
  /* toutes les commandes affichées sont touchables, rien ne les couvre */
  ok(await p.$$eval('#manP button, #manP .lev', L => L.filter(e => e.getClientRects().length).every(e => { const r = e.getBoundingClientRect(); return r.bottom <= innerHeight + 1 && (e.disabled || e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))); })), 'une commande est cachée');
  const c = await p.target().createCDPSession(), centre = s => p.$eval(s, e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height }; });
  const g = await centre('#manP [data-mnl="l"]'), d = await centre('#manP [data-mnl="r"]'), doigts = dy => [{ x: g.x, y: g.y - dy, id: 1 }, { x: d.x, y: d.y + dy, id: 2 }];
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: doigts(0) }); await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: doigts(g.h / 3) }); await sleep(300);
  const v = await p.$$eval('#manP .lev', L => L.map(e => +e.getAttribute('aria-valuenow'))); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  ok(v[0] > 20 && v[1] < -20, 'les deux leviers ne bougent pas ensemble : ' + v);
  await p.$eval('#manP [data-mn="re"]', e => e.click()); await sleep(300); await mnGagne(p);
  ok(/10 points · sans faute/.test(await txt(p, '#manP .mnfin')), 'résultat : ' + await txt(p, '#manP .mnfin')); await shot(p, 'E2400_reussi');
  const m = Object.keys(((await DB(p)).manoeuvres || {}).paul?.m || {}); ok(m.length === 1 && /^manettes:cata:0:\d+$/.test(m[0]), 'passage non écrit : ' + m);
  await sleep(700); await p.$eval('#manP .mnfin [data-mn="retour"]', e => e.click()); await sleep(500);
  ok(!(await cls(p, '#manP', 'on')) && /^10 points sur 518/.test(await txt(p, '#mnTot')), 'liste après la partie');
  ok(!(await p.$eval('#crB [data-man="manettes:etrave"]', b => b.disabled)), 'le monocoque à propulseur reste fermé');
  await jeu(p, 'classement'); ok(/10 points/.test(await txt(p, '#crB')), 'classement : ' + await txt(p, '#crB'));
  return p;
});
T('E655', 'Manœuvres, débuts : « Prise en main » d\'abord ; aux manettes, la consigne puis le geste à faire, arrivée plus large à l\'écran (#655)', async () => {
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW } }); await jeu(p, 'manoeuvre');
  ok(await p.$eval('#crB details.qfam[open]', d => d.dataset.mnfam) === 'Prise en main', 'la première famille ouverte'); await shot(p, 'E655_liste');
  await p.$eval('#crB [data-man="manettes:cata"]', e => e.click()); await sleep(700);
  ok(/Entre dans la place/.test(await txt(p, '#manP .mnmsg')), 'la consigne d\'abord : ' + await txt(p, '#manP .mnmsg'));
  ok(await p.$eval('#manP .mnmer rect[stroke-dasharray]', r => r.getAttribute('width')) === '10.4', 'rectangle d\'arrivée');
  await sleep(4600); ok(/^👉/.test(await txt(p, '#manP .mnmsg')), 'pas de geste : ' + await txt(p, '#manP .mnmsg')); await noOverflow(p, 'pas à pas'); await shot(p, 'E655_guide');
  return p;
});
T('E2401', 'Manœuvres : un réglage changé fait un entraînement, rien n\'est compté ; « retour » ferme la partie ; téléphone couché sans débordement (#585)', async () => {
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW } }); await jeu(p, 'manoeuvre');
  await p.$eval('#crB [data-man="manettes:cata"]', e => e.click()); await sleep(600);
  await p.$eval('#manP [data-mn="regler"]', e => e.click()); await p.$eval('#manP [data-reg="meteo"]', e => { e.value = 0; e.dispatchEvent(new Event('input', { bubbles: true })); }); await p.$eval('#manP [data-mn="regler"]', e => e.click());
  ok(/entraînement/.test(await txt(p, '#manP .mnsous')), 'entraînement non dit'); await mnGagne(p);
  ok(/rien n.est compté/.test(await txt(p, '#manP .mnfin')), 'résultat : ' + await txt(p, '#manP .mnfin')); ok(!((await DB(p)).manoeuvres || {}).paul, 'un entraînement a été écrit');
  await p.setViewport({ width: 740, height: 360, isMobile: true, hasTouch: true }); await sleep(500); await shot(p, 'E2401_couche');
  ok(await p.$$eval('#manP button, #manP .lev', L => L.filter(e => e.getClientRects().length).every(e => { const r = e.getBoundingClientRect(); return r.top >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1; })), 'une commande sort de l\'écran couché');
  /* couché, les boutons sont rangés sur les côtés : la place à atteindre reste visible */
  ok(await p.evaluate(() => { const c = document.querySelector('#manP rect[stroke="#1f7a52"]').getBoundingClientRect(); return [...document.querySelectorAll('#manP .mnbas > *')].every(b => { const r = b.getBoundingClientRect(); return r.right <= c.left || r.left >= c.right || r.bottom <= c.top || r.top >= c.bottom; }); }), 'un bouton couvre la place, couché');
  await p.evaluate(() => history.back()); await sleep(600); ok(!(await cls(p, '#manP', 'on')) && await cls(p, '#crewP', 'on'), '« retour » doit revenir à la liste');
  return p;
});
T('E2402', 'Manœuvres : ni le bateau ni la consigne ne sont cachés, à l\'arrivée au port, debout et couché ; « À venir » et « Choisir mon prénom » ferment la partie (#585)', async () => {
  const fait = { 'port-mole:cata:0:30': 1, 'port-mole:etrave:0:30': 1 };
  const p = await page({ width: 740, height: 360, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW, manoeuvres: { paul: { m: fait } } } }); await jeu(p, 'manoeuvre');
  /* le bateau est posé près d'un bord du port (b.man) : son centre ne doit être sous aucune commande */
  const pose = (fx, fy) => p.$eval('#manB', (b, fx, fy) => { const mer = b.ownerSVGElement.querySelector('rect'); Object.assign(b.man, { x: mer.width.baseVal.value * fx, y: mer.height.baseVal.value * fy, u: 0, v: 0, r: 0 }); }, fx, fy);
  const couvert = () => p.evaluate(() => { const b = document.querySelector('#manB').getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    return [...document.querySelectorAll('#manP .mncol, #manP .mnbas > *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && x > r.left && x < r.right && y > r.top && y < r.bottom; }).map(e => e.textContent.slice(0, 20)); });
  for (const bateau of ['cata', 'etrave', 'mono']) {
    await p.setViewport({ width: 740, height: 360, isMobile: true, hasTouch: true }); await sleep(300);
    await p.$eval('#crB [data-man="port-mole:' + bateau + '"]', e => e.click()); await sleep(600);
    for (const [w, h] of [[360, 640], [640, 360], [740, 360], [1180, 820]]) {
      await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true }); await sleep(400);
      for (const [fx, fy] of [[.08, .72], [.92, .72], [.5, .5]]) { await pose(fx, fy); await sleep(150);
        const c = await couvert(); ok(!c.length, bateau + ' ' + w + '×' + h + ' en ' + fx + ',' + fy + ' : bateau sous ' + c.join(' / ')); }
      ok(await p.$eval('#manP .mnmsg', e => e.scrollHeight <= e.clientHeight + 1), 'consigne coupée ' + w + '×' + h);
    }
    await shot(p, 'E2402_' + bateau); await p.$eval('#manP [data-mn="retour"]', e => e.click()); await sleep(400);
  }
  await p.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true }); await sleep(300);
  await p.$eval('#crB [data-man="manettes:cata"]', e => e.click()); await sleep(600); await p.$eval('#manP [data-mn="urg"]', e => e.click()); await sleep(700);
  await p.$eval('#goAcc', e => e.click()); await sleep(900); ok(!(await cls(p, '#manP', 'on')), 'la partie revient par-dessus l\'accueil'); await p.ctx.close();
  /* après le départ, sans prénom */
  const a = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(a, { db: { crew: CREW }, query: '?local&phase=trip' });
  await ferme(a).catch(() => {}); await crew(a); await ferme(a).catch(() => {}); await jeu(a, 'manoeuvre');
  await a.$eval('#crB [data-man="manettes:cata"]', e => e.click()); await sleep(600); await mnGagne(a);
  await a.$eval('#manP [data-who]', e => e.click()); await sleep(700); ok(!(await cls(a, '#manP', 'on')), 'le choix du prénom reste sous le jeu');
  return a;
});
T('E2403', 'Manœuvres : les boutons gardent la même place dans tous les niveaux, debout, couché et sur tablette (#608)', async () => {
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW } }); await jeu(p, 'manoeuvre');
  const places = () => p.$$eval('#manP .mnbas > *', L => Object.fromEntries(L.filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return [e.dataset.pb || e.dataset.mn || e.dataset.lg || e.className.replace(' fixee', ''), [r.left, r.top, r.width, r.height].map(Math.round).join()]; })));
  const vues = {};
  for (const id of ['manettes', 'pareb-volant', 'amarre-une', 'pendille-deux', 'ancre-quai', 'port', 'mouil-vent']) {
    await p.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true }); await sleep(200);
    await p.$eval('#crB [data-man="' + id + ':cata"]', e => e.click()); await sleep(500);
    for (const [w, h] of [[360, 640], [740, 360], [820, 1180]]) { await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true }); await sleep(300);
      const r = await places(), v = vues[w] = vues[w] || {}; for (const k in r) { ok(!v[k] || v[k] === r[k], id + ' ' + w + ' : ' + k + ' a bougé, ' + v[k] + ' puis ' + r[k]); v[k] = r[k]; }
      ok(['bab', 'ar', 'tri', 'jambe', 'arr', 'pm', 'avt'].every(k => r[k]), id + ' : un bouton manque'); await shot(p, 'E2403_' + id + '_' + w); }
    await p.$eval('#manP [data-mn="retour"]', e => e.click()); await sleep(300);
  }
  return p;
});
T('E2404', 'Manœuvres : passer une amarre, la fixer, la défaire ; refusée loin du quai ; amarré et arrêté, le niveau est gagné (#608)', async () => {
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW } }); await jeu(p, 'manoeuvre');
  await p.$eval('#crB [data-man="amarre-une:cata"]', e => e.click()); await sleep(600);
  const b = a => '#manP [data-lg="ab"] [data-a="' + a + '"]', cas = () => p.$eval('#manP [data-lg="ab"]', e => e.className);
  ok(/Recule doucement/.test(await txt(p, '#manP .mnmsg')), 'première consigne : ' + await txt(p, '#manP .mnmsg'));
  await p.tap(b('passer')); await sleep(450); ok(/Trop loin du quai/.test(await txt(p, '#manP .mnmsg')) && !/passee/.test(await cas()), 'amarre passée de loin');
  await p.$eval('#manB', e => Object.assign(e.man, { x: 15.5, y: 52 - 11.74 / 2 - 1, h: 0, u: 0, v: 0, r: 0, alerte: null })); await sleep(200);
  ok(/Passer/.test(await txt(p, '#manP .mnmsg')), 'consigne à quai : ' + await txt(p, '#manP .mnmsg'));
  await p.tap(b('passer')); await sleep(450); ok(/passee/.test(await cas()) && await vis(p, b('fixer')), 'amarre non passée'); await shot(p, 'E2404_passee');
  await p.tap(b('fixer')); await sleep(450); ok(/fixee/.test(await cas()), 'amarre non fixée');
  /* un double appui ne touche pas le bouton qui prend la place */
  await p.$eval(b('defaire'), e => { const t = () => e.closest('.mncase').querySelector('button:not([hidden])').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); t(); t(); }); await sleep(450); ok(/passee/.test(await cas()), 'amarre non défaite'); ok(await p.$eval('#manP [data-lg="ab"] b', e => / : 2,3 m/.test(e.textContent)), 'le double appui a raccourci l\'amarre');
  await p.tap(b('fixer')); await sleep(2700); ok(/Réussi/.test(await txt(p, '#manP .mnfin')), 'fin : ' + await txt(p, '#manP .mnfin'));
  return p;
});
T('E2408', 'Manœuvres, la jambe : collé contre un bateau sans pare-battage, arrêté, pousser écarte sans faute ; hors de portée, le bouton répond la distance (#637)', async () => {
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW } }); await jeu(p, 'manoeuvre');
  await p.$eval('#crB [data-man="pareb-entrer:cata"]', e => e.click()); await sleep(600);
  const met = x => p.$eval('#manB', (e, x) => Object.assign(e.man, { x, y: 43, h: 0, u: 0, v: 0, r: 0, immune: 0 }), x), ou = () => p.$eval('#manB', e => ({ x: e.man.x, chocs: e.man.chocs })), J = '#manP [data-mn="jambe"]';
  await met(15.5); await sleep(700); ok(await p.$eval(J, b => !b.disabled && b.classList.contains('loin')), 'bouton mort hors de portée'); await p.tap(J); await sleep(300); ok(/Voisin à 2,\d m : la jambe porte à 1,20 m/.test(await txt(p, '#manP .mnmsg')), 'distance pas dite : ' + await txt(p, '#manP .mnmsg')); ok((await ou()).chocs === 0, 'faute hors de portée');
  await met(17.72); await sleep(900); const a = await ou(); ok(await p.$eval(J, b => !b.classList.contains('loin')), 'à portée mais pâle'); await p.tap(J); await sleep(300); ok(/Voisin repoussé/.test(await txt(p, '#manP .mnmsg')), 'message : ' + await txt(p, '#manP .mnmsg')); await shot(p, 'E2408_jambe'); await sleep(4500);
  const b = await ou(); ok(a.x - b.x > .6 && b.chocs === a.chocs, 'écart ' + (a.x - b.x).toFixed(2) + ' m, fautes ' + a.chocs + ' puis ' + b.chocs); return p;
});
T('E2405', 'Manœuvres : un choc fait une grosse alerte rouge et coûte 2 points, le niveau continue ; la 4e faute le perd ; les pare-battages sortis se voient (#608)', async () => {
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW } }); await jeu(p, 'manoeuvre');
  await p.$eval('#crB [data-man="pareb-entrer:cata"]', e => e.click()); await sleep(600);
  ok(!(await p.$$('#manP .mnpb')).length, 'pare-battage déjà sorti'); await p.tap('#manP [data-pb="tri"]'); await sleep(200);
  ok((await p.$$('#manP .mnpb')).length === 3 && await p.$eval('#manP .mnpb', e => !!(document.querySelector('#manB').compareDocumentPosition(e) & 4)), 'pare-battages invisibles ou sous le bateau');
  const choc = async () => { await p.$eval('#manB', e => Object.assign(e.man, { x: 20, y: 44, h: 0, u: 0, v: 2, r: 0, immune: 0 })); await sleep(1500); };
  await choc(); ok(await vis(p, '#manP .mndanger') && /− 2 points/.test(await txt(p, '#manP .mndanger')) && /8 pts/.test(await txt(p, '#manP .mnscore')), 'alerte : ' + await txt(p, '#manP .mndanger') + ' / ' + await txt(p, '#manP .mnscore')); await shot(p, 'E2405_alerte');
  ok(!(await vis(p, '#manP .mnfin')), 'le niveau s\'est arrêté'); await choc(); await choc();
  ok(/5 pts/.test(await txt(p, '#manP .mnscore')), 'points après 3 fautes : ' + await txt(p, '#manP .mnscore'));
  await choc(); ok(await vis(p, '#manP .mnfin') && /4e faute/.test(await txt(p, '#manP .mnfin')), 'fin : ' + await txt(p, '#manP .mnfin')); ok(!((await DB(p)).manoeuvres || {}).paul, 'un niveau perdu a été écrit');
  return p;
});
T('E2406', 'Manœuvres : au mouillage, mouiller puis filer la chaîne ; la patte d\'oie attend que l\'ancre ait croché (#600, #608)', async () => {
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW } }); await jeu(p, 'manoeuvre');
  await p.$eval('#crB [data-man="mouil-sable:cata"]', e => e.click()); await sleep(600); const an = k => '#manP [data-an="' + k + '"]';
  await p.$eval('#manB', e => Object.assign(e.man, { x: 20, y: 30 + 11.74 / 2, h: 0, u: 0, v: 0, r: 0 })); await sleep(200);
  ok(/Mouiller/.test(await txt(p, '#manP .mnmsg')), 'consigne : ' + await txt(p, '#manP .mnmsg')); await p.tap(an('mouiller')); await sleep(200);
  ok(await vis(p, an('filer')) && /Chaîne 7 m · fond 5 m/.test(await p.$eval('#manP .mnsur', e => e.textContent)), 'ancre non mouillée'); await p.tap(an('filer')); await sleep(200);
  ok(/Chaîne 12 m/.test(await p.$eval('#manP .mnsur', e => e.textContent)), 'chaîne non filée'); await p.tap(an('patte')); await sleep(200);
  ok(/Croche d.abord/.test(await txt(p, '#manP .mnmsg')), 'patte d\'oie posée trop tôt'); await shot(p, 'E2406');
  return p;
});
T('E2407', 'Nœuds : le doigt mène le bout, « De mémoire » demande dessus ou dessous, « Montre-moi » fait le nœud ; ni guidé, ni deux erreurs ne donnent le badge (#599, #654)', async () => {
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW } }); await jeu(p, 'noeuds');
  const ou = () => p.$eval('#noS', e => +e.getAttribute('aria-valuenow')), avance = async n => { await p.$eval('#noS', e => e.focus()); for (let i = 0; i < n; i++) await p.keyboard.press('ArrowRight'); };
  await noOverflow(p, 'page des nœuds'); await shot(p, 'E2407_huit');
  const b = await p.$eval('#noS .nobout', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }), c = await p.target().createCDPSession(), t = (type, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: b.x, y, id: 1 }] });
  await t('touchStart', b.y); for (let i = 1; i <= 8; i++) await t('touchMove', b.y - i * 5); await t('touchEnd'); ok(await ou() > 2, 'le bout ne suit pas le doigt');
  await avance(80); ok(await ou() === 100 && /un 8.*Sans erreur/.test(await txt(p, '#noD')), 'fin guidée : ' + await txt(p, '#noD'));
  for (const id of ['chaise', 'cabestan']) { await p.$eval('#crB [data-noeud="' + id + '"]', e => e.click()); await sleep(200); await p.$eval('#noS', e => e.scrollIntoView({ block: 'center' })); await avance(120); await shot(p, 'E2407_' + id); ok(await ou() === 100 && await vis(p, '#noS'), id + ' non fini'); }
  await p.$eval('#crB [data-nomode="1"]', e => e.click()); await sleep(200); let n = 0;
  for (let i = 0; i < 60 && await ou() < 100; i++) { await avance(4); if (await p.$eval('#crB [data-noz="1"]', e => e.disabled)) continue;
    n++; await p.$eval('#crB [data-noz="1"]', e => e.click()); if (/Non, essaie/.test(await txt(p, '#noD'))) await p.$eval('#crB [data-noz="-1"]', e => e.click()); }
  ok(n > 3 && await ou() === 100 && /erreur/.test(await txt(p, '#noD')), 'de mémoire : ' + n + ' choix, ' + await txt(p, '#noD'));
  await p.$eval('#crB [data-novoir]', e => e.click()); await sleep(600); ok(await ou() < 60, 'la démonstration ne repart pas du début'); ok(!((await DB(p)).manoeuvres || {}).paul && !((await DB(p)).crew.paul.badges || []).length, 'un nœud a été gagné en guidé, à plus d\'une erreur ou avec « Montre-moi »');
  return p;
});
T('E654', 'Badges des nœuds et des manœuvres : « De mémoire » donne le rond, les quatre ronds de manœuvres, « Mes badges » (#654)', async () => {
  const cr = JSON.parse(JSON.stringify(CREW));
  /* Léa a les deux familles du premier rond, François une seule : rien pour lui */
  const passes = g => Object.fromEntries(MANOEUVRES.filter(n => g.includes(n.groupe)).map(n => [n.id + ':cata:0:30', 1]));
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: cr, manoeuvres: { lea: { m: passes(['Prise en main', 'Tenir et pivoter']) }, fran: { m: passes(['Prise en main']) } } } });
  await p.$eval('#goCrew', e => e.click()); await sleep(600); await ctab(p, 'crew');
  const ronds = id => p.$$eval('#crB [data-id="' + id + '"].bdg .brow', l => l.map(r => r.querySelectorAll('.on').length));
  ok((await ronds('lea')).join() === '0,1,0' && (await ronds('fran')).join() === '0,0,0', 'manœuvres : ' + await ronds('lea') + ' / ' + await ronds('fran'));
  await jeu(p, 'noeuds');
  const ou = () => p.$eval('#noS', e => +e.getAttribute('aria-valuenow')), badges = async () => ((await DB(p)).crew.paul.badges || []).join();
  const avance = async n => { await p.$eval('#noS', e => e.focus()); for (let i = 0; i < n; i++) await p.keyboard.press('ArrowRight'); };
  await p.$eval('#crB [data-nomode="1"]', e => e.click()); await sleep(200); const bon = [];
  /* « Montre-moi » jusqu'au bout : aucun badge */
  await p.$eval('#crB [data-novoir]', e => e.click()); await p.waitForFunction(() => +document.querySelector('#noS').getAttribute('aria-valuenow') === 100, { timeout: 20000 }); await sleep(300);
  ok(await badges() === '', '« Montre-moi » a donné le badge : ' + await badges());
  await p.$eval('#crB [data-nore]', e => e.click()); await sleep(200);
  /* un premier passage apprend les bonnes réponses ; avec deux erreurs ou plus, pas de badge */
  for (let i = 0; i < 80 && await ou() < 100; i++) { await avance(4); if (await p.$eval('#crB [data-noz="1"]', e => e.disabled)) continue;
    await p.$eval('#crB [data-noz="1"]', e => e.click()); let z = '1'; if (/Non, essaie/.test(await txt(p, '#noD'))) { z = '-1'; await p.$eval('#crB [data-noz="-1"]', e => e.click()); } bon.push(z); }
  const refait = async () => { await p.$eval('#crB [data-nore]', e => e.click()); await sleep(200); let k = 0;
    for (let i = 0; i < 80 && await ou() < 100; i++) { await avance(4); if (await p.$eval('#crB [data-noz="1"]', e => e.disabled)) continue; await p.$eval('#crB [data-noz="' + bon[k++] + '"]', e => e.click()); } };
  await refait(); await sleep(600);
  ok(await ou() === 100 && /Sans erreur/.test(await txt(p, '#noD')) && await badges() === 'nd-huit', 'badge du huit : ' + await badges() + ' / ' + await txt(p, '#noD'));
  await shot(p, 'E654_huit');
  await refait(); await sleep(400); ok(/Badge déjà gagné/.test(await txt(p, '#noD')) && await badges() === 'nd-huit', 'rejeu : ' + await txt(p, '#noD'));
  await jeu(p, 'noeuds'); ok(/✓/.test(await txt(p, '#crB [data-noeud="huit"]')) && !/✓/.test(await txt(p, '#crB [data-noeud="chaise"]')), 'nœud acquis non marqué');
  await jeu(p, 'badges'); ok(/Mes badges : 1 sur 32/.test(await txt(p, '#mesBadges')), 'total : ' + await txt(p, '#mesBadges'));
  await toucher(p, '#crB .mbo[data-mbk="nd-chaise"]'); ok(/Nœud de chaise/.test(await txt(p, '#crB .mbf b')) && /De mémoire/.test(await txt(p, '#crB .mbf')), 'fiche : ' + await txt(p, '#crB .mbf'));
  await toucher(p, '#crB .mbf [data-novu]'); await sleep(300); ok(await p.$eval('#crB [data-noeud="chaise"]', e => e.getAttribute('aria-pressed') === 'true'), '« Voir » n\'ouvre pas le nœud');
  ok(await p.$eval('#crB [data-nomode="1"]', e => e.getAttribute('aria-pressed') === 'true'), '« Voir » n\'ouvre pas « De mémoire »');
  await ctab(p, 'crew'); ok((await ronds('paul')).join() === '0,0,1', 'rond du nœud : ' + await ronds('paul'));
  await noOverflow(p, 'Équipage'); await shot(p, 'E654_equipage');
  /* skipper, petit écran : les ronds ne passent pas sous « Retirer » */
  for (const w of [360, 320]) {
    const s = await page({ width: w, height: 640, isMobile: true, hasTouch: true }); await open(s, { me: 'fran', sk: true, db: { crew: cr } });
    await s.$eval('#goCrew', e => e.click()); await sleep(600); await ctab(s, 'crew');
    const pris = await s.$$eval('#crB [data-a="delM"]', l => l.map(x => { const g = x.getBoundingClientRect().left; return Math.max(...[...x.parentElement.querySelectorAll('.bdg .med')].map(m => m.getBoundingClientRect().right - g)); }));
    ok(pris.length && pris.every(d => d <= 0), 'ronds sous « Retirer » à ' + w + ' : ' + pris); await s.$$eval('#crB [data-a="delM"]', l => l[0].scrollIntoView({ block: 'center' })); await shot(s, 'E654_skipper_' + w); await s.ctx.close();
  }
  return p;
});
T('E2240', 'Idée « Resto » devenue escale (port, puis nuit) puis redevenue simple idée : « Resto » est toujours coché (#224)', async () => {
  const p = await page(); const db = DBE(); db.ideas = { r: { t: 'Taverne', cat: 'resto', la: 38.63, lo: 20.78, by: 'lea', at: J } };
  await open(p, { me: 'lea', db, query: '?local&phase=prep' }); await enter(p);
  const edite = async () => { await crew(p, 'ideas'); await p.click('#crB [data-a="showIdea"][data-id="r"]'); await sleep(600); await p.click('#shB [data-a="editIdea"]'); await sleep(600); };
  const passe = async stop => { await edite(); await p.$eval('#ideaF [name="stop"][value="' + stop + '"]', e => e.click()); await p.$eval('#ideaF .acts .btn:not(.s)', e => e.click()); await sleep(900); await p.click('#shX'); await sleep(500); };
  const idee = async () => (await DB(p)).ideas.r;
  await passe('port'); let i = await idee(); ok(i.stop === 'port' && i.cat === 'autre' && i.catAvant === 'resto', 'au port : ' + JSON.stringify(i));
  await passe('nuit'); i = await idee(); ok(i.cat === 'mouillage' && i.catAvant === 'resto', 'la nuit : ' + JSON.stringify(i));
  await edite(); await p.$eval('#ideaF [name="stop"][value=""]', e => e.click()); await sleep(200);
  ok(await p.$eval('#ideaF [name="cat"][value="resto"]', e => e.checked), '« Resto » n\'est pas coché au retour');
  await p.$eval('#ideaF .acts .btn:not(.s)', e => e.click()); await sleep(900);
  i = await idee(); ok(i.stop === '' && i.cat === 'resto' && i.catAvant === '', 'redevenue idée : ' + JSON.stringify(i));
  return p;
});
/* le lien des proches (3.6) : la base est jouée par l'essai (PROCHE_ESSAI, page locale seulement) */
const PRV = 'abcdefgh1234abcdefgh1234';
T('E3600', 'Proche : présentation sans nom de voyage, Google, prénom, lecture seule ; retiré, « plus actif » et copie effacée ; sans réponse, la copie reste', async () => {
  const p = await page(); await p.evaluateOnNewDocument(() => { if (location.protocol === 'about:') return; localStorage.setItem('ion27:porte-essai', '1');
    const S = JSON.parse(sessionStorage.getItem('essai-b') || '{}'), note = o => sessionStorage.setItem('essai-b', JSON.stringify(Object.assign(S, o)));
    window.__note = note; window.PROCHE_ESSAI = { visite: { compte: () => S.google ? { prenom: 'Camille' } : null, connecter: async () => note({ google: true }), changer: async () => note({ google: false }),
      lire: async () => S.panne ? { etat: 'inconnu' } : !S.google ? { etat: 'connexion' } : S.coupe ? { etat: 'coupe' } : S.dedans ? { etat: 'ok', page: { prog: {}, days: {}, ideas: [], at: 5 } } : { etat: 'nouveau' },
      entrer: async () => { note({ dedans: true }); return { etat: 'ok' }; } } }; });
  const porte = () => p.evaluate(() => { const D = document.querySelector('#porte.on'); return D ? D.innerText.replace(/\s+/g, ' ') : ''; });
  const copie = () => p.evaluate(k => localStorage.getItem('ion27:pub:vues:' + k), PRV);
  await open(p, { hash: 'x=vues/' + PRV }); await p.evaluate(() => sessionStorage.removeItem('essai-b'));
  let t = await porte(); ok(/temps bref/.test(t) && !/Ionien|Lefkada|Lagoon|août 2027/i.test(t), 'présentation : ' + t.slice(0, 300));
  await p.$eval('#porte [data-po="passer"]', e => e.click()); await sleep(700); ok(/invité à regarder/.test(await porte()), 'entrée : ' + await porte());
  await p.$eval('#porte [data-po="google"]', e => e.click()); await sleep(900); ok(/Comment tu t'appelles/.test(await porte()), 'prénom : ' + await porte()); await shot(p, 'E3600-prenom');
  await p.$eval('#prNomF button', e => e.click()); await sleep(900); ok(await porte() === '', 'pas entré : ' + await porte());
  ok(/Lecture seule/.test(await p.$eval('#newsS', e => e.innerText)) && !!(await copie()), 'lecture seule ou copie absente');
  await p.evaluate(() => window.__note({ panne: true })); await p.reload({ waitUntil: 'load' }); await sleep(1500);
  ok(!/plus actif/.test(await porte()) && !!(await copie()), 'sans réponse, la copie doit rester : ' + await porte());
  await p.evaluate(() => window.__note({ panne: false, coupe: true })); await p.reload({ waitUntil: 'load' }); await sleep(1500);
  ok(/Ce lien n'est plus actif/.test(await porte()) && !(await copie()), 'retiré : ' + await porte()); await shot(p, 'E3600-fin'); return p;
});
T('E3601', 'Skipper : créer le lien des proches, voir qui est entré, retirer, remettre, ne plus laisser entrer, couper', async () => {
  const p = await page(); await p.evaluateOnNewDocument(() => { const L = window.__L = []; let lien = null; const F = [{ h: 'h1', a: 'lea@example.com', n: '<b>Léa</b>', at: 1, r: false }];
    window.PROCHE_ESSAI = { skipper: { liste: async () => lien ? [lien] : [], visiteurs: async () => F.map(x => ({ ...x })), creer: async d => { L.push('creer:' + Object.keys(d).sort().join()); lien = { v: 'b'.repeat(24), etat: 'on', at: 1, nb: 1 }; return lien.v; }, publier: async () => {},
      etat: async (v, e) => { L.push('etat:' + e); lien = { ...lien, etat: e }; }, retirer: async (v, h, r) => { L.push('retirer:' + r); F[0].r = r; }, couperTout: async () => { L.push('couper'); lien = null; } } }; });
  await open(p, { sk: true, me: 'fran', db: { ...DBE(), crew: CREW } }); await p.$eval('[data-skmenu]', e => e.click()); await sleep(800); await skPage(p, 'acces', 'proches');
  const bloc = () => p.$eval('#crB', e => e.innerText.replace(/\s+/g, ' '));
  const geste = async a => { await p.$eval('#crB [data-pr="' + a + '"]', e => e.click()); await sleep(800); };
  await geste('creer'); let t = await bloc(); ok(t.includes('<b>Léa</b>') && t.includes('lea@example.com'), 'liste (prénom affiché tel quel) : ' + t.slice(-600)); await shot(p, 'E3601-liste');
  await geste('retirer'); ok(/Proches retirés/.test(await bloc()), 'pas dans les retirés'); await geste('remettre'); ok(!/Proches retirés/.test(await bloc()), 'pas remis');
  await geste('fermer'); ok(/Plus personne ne peut entrer/.test(await bloc()), 'pas fermé'); await geste('ouvrir'); await geste('couper'); ok(/Créer le lien des proches/.test(await bloc()), 'pas coupé');
  const L = await p.evaluate(() => window.__L); ok(L.join(' ') === 'creer:at,days,ideas,prog retirer:true retirer:false etat:plein etat:on couper', L.join(' ')); return p;
});
T('E5410', 'Audit design (#541) : la croix d\'une fiche à droite ; « Zoom » et « Dézoom » retirés au doigt sur téléphone, gardés sur ordinateur', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { ...DBE(), crew: CREW } }); await enter(p);
  ok(!(await vis(p, '#zIn')) && !(await vis(p, '#zOut')), 'zoom visible sur téléphone');
  await p.$eval('#cards [data-id]', e => e.click()); await sleep(900);
  ok(await p.$eval('#shX', e => e.getBoundingClientRect().left > innerWidth / 2), 'croix à gauche'); await shot(p, 'E5410-fiche');
  const d = await page(DESK); await open(d, { me: 'paul', db: { ...DBE(), crew: CREW } }); await enter(d); ok(await vis(d, '#zIn') && await vis(d, '#zOut'), 'zoom absent sur ordinateur'); await d.ctx.close(); return p;
});
T('E3320', 'Liste : le skipper range les idées d\'un jour avec les flèches, l\'ordre reste ; un équipier n\'a pas de flèches (#332)', async () => {
  const db = () => ({ ...DBE(), crew: CREW, ideas: { i1: { t: 'Plage', cat: 'plage', day: 'mar', at: 1, likes: {} }, i2: { t: 'Taverne', cat: 'resto', day: 'mar', at: 2, likes: {} } } });
  const p = await page(); await open(p, { me: 'fran', sk: true, db: db() }); await enter(p); if (!(await cls(p, '#app', 'liste'))) await p.click('#vueB'); await sleep(400); await p.click('#dayBar [data-d="mar"]'); await sleep(600);
  const ordre = () => p.$$eval('#cards .jour [data-ji]', l => l.map(e => e.dataset.ji).join());
  ok((await ordre()) === 'i1,i2', 'ordre de départ : ' + await ordre());
  await p.$eval('#cards [data-jm="-1"][data-id="i2"]', e => e.click()); await sleep(600); ok((await ordre()) === 'i2,i1', 'la flèche n\'a rien changé : ' + await ordre());
  await p.reload({ waitUntil: 'load' }); await sleep(1500); await enter(p); if (!(await cls(p, '#app', 'liste'))) await p.click('#vueB'); await sleep(400); await p.click('#dayBar [data-d="mar"]'); await sleep(600);
  ok((await ordre()) === 'i2,i1', 'ordre perdu au retour : ' + await ordre()); await noOverflow(p, 'flèches');
  const q = await page(); await open(q, { me: 'paul', db: db() }); await enter(q); if (!(await cls(q, '#app', 'liste'))) await q.click('#vueB'); await sleep(400);
  ok(!(await q.$('#cards [data-jm]')), 'flèches montrées à un équipier'); await q.ctx.close();
  return p;
});
T('E316', 'Liste : « Ajouter à … » au bas de chaque journée, l\'idée reste sous son jour (#316)', async () => {
  const p = await page(NARROW); await open(p, { me: 'paul', db: DBE() }); await enter(p); await p.click('#vueB'); await sleep(500);
  ok((await jours(p)) === 'sam,dim,lun,mar,mer,jeu,ven,s28', 'les 8 jours en semaine : ' + await jours(p));
  await p.click('#dayBar [data-d="mar"]'); await sleep(600); ok((await jours(p)) === 'mar' && /Proposer un lieu pour mardi 24/.test(await bloc(p, 'mar')), 'vue d\'un jour : ' + await bloc(p, 'mar'));
  await ajoute(p, 'mar');
  ok((await p.$eval('#ideaF [name="day"]', e => e.value)) === 'mar' && (await p.$eval('#ideaF [name="near"]', e => e.value)) === 'kioni', 'jour ou escale pas préremplis');
  ok(/proches qui ont le lien pourront la voir/.test(await txt(p, '#shB')), 'phrase'); await shot(p, 'E316-court'); ok(await p.$eval('#ideaF [name="url"]', e => !e.checkVisibility()), 'formulaire pas court');
  await p.$eval('#ideaF [name="day"]', e => { e.value = 'jeu'; e.dispatchEvent(new Event('change', { bubbles: true })); }); ok(/Pour jeudi 26/.test(await txt(p, '#shB')), 'le titre ne suit pas le jour');
  await p.click('#ideaF [data-a="ideaCancel"]'); await sleep(500); ok(!(await idees(p)).length, 'annuler a créé une idée');
  await ajoute(p, 'mar'); await p.type('#ideaF [name="t"]', 'Taverne <img src=x onerror=alert(1)>'); await shot(p, 'E316-formulaire'); await envoie(p);
  const i = (await idees(p))[0]; ok(i && i.day === 'mar' && i.near === 'kioni', 'jour non enregistré');
  ok(!(await cls(p, '#sheet', 'on')) && await cls(p, '#app', 'liste'), 'pas revenu à la liste');
  ok(/pas encore au programme/.test(await bloc(p, 'mar')) && /Taverne <img/.test(await bloc(p, 'mar')) && !(await p.$('#cards .jour img')), 'bloc : ' + await bloc(p, 'mar'));
  await p.$eval('#cards', e => { e.scrollTop = e.scrollHeight; }); await sleep(300); await shot(p, 'E316-bloc'); await noOverflow(p, 'bas de journée');
  await p.$eval('#cards [data-ji]', e => e.click()); await sleep(700); ok(/Mardi 24/.test(await txt(p, '#shB')), 'le jour n\'est pas sur la fiche');
  return p;
});
T('E3162', 'Bas de journée : idées reçues sans saut, 3 puis « N autres », samedi, visiteur, après la croisière (#316)', async () => {
  const p = await page(NARROW); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=trip' }); await enter(p); if (!(await cls(p, '#app', 'liste'))) await p.click('#vueB'); await sleep(500);
  await p.$eval('#cards', e => { e.scrollTop = e.scrollHeight; }); await sleep(300);
  const bas = () => p.$eval('#cards .jour:last-child', e => Math.round(e.getBoundingClientRect().bottom)); const a = await bas();
  await arrive(p, db => { for (let n = 1; n <= 5; n++) db.ideas['m' + n] = { t: 'Envie ' + n, cat: 'resto', day: 'mar', la: 38.45, lo: 20.69, by: 'lea', at: n, likes: {} }; });
  ok(Math.abs(a - await bas()) < 3, 'la lecture a sauté : ' + a + ' / ' + await bas());
  ok(/Envie 1/.test(await bloc(p, 'mar')) && /2 autres/.test(await bloc(p, 'mar')) && !/Envie 4/.test(await bloc(p, 'mar')), 'filtre Propositions coupé à bord, 3 lignes : ' + await bloc(p, 'mar'));
  await p.$eval('#cards [data-jplus="mar"]', e => e.click()); await sleep(300); ok(/Envie 5/.test(await bloc(p, 'mar')), '« autres » sans effet');
  await ajoute(p, 's28'); await p.type('#ideaF [name="t"]', 'Café du départ'); await envoie(p);
  ok(/Café du départ/.test(await bloc(p, 's28')), 'samedi : ' + await bloc(p, 's28'));
  await p.$eval('#cards .jour[data-j="s28"] [data-ji]', e => e.click()); await sleep(600); await p.$eval('#shB [data-a="editIdea"]', e => e.click()); await sleep(600);
  await p.$eval('#ideaF [name="stop"][value="nuit"]', e => e.click()); await envoie(p);
  ok(/du dimanche au vendredi/.test(await txt(p, '#toast')) && await has(p, '#ideaF') && (await idees(p)).find(x => x.t === 'Café du départ').day === 's28', 'escale un samedi acceptée ou jour effacé');
  for (const [q, h] of [['?local&phase=after', 'k=demo'], ['?local', 'v=abcdefghij']]) {
    const x = await page(NARROW); await open(x, { me: 'paul', db: DBE(), query: q, hash: h }); await x.$eval('#visX', e => e.click()).catch(() => {}); await sleep(300); await enter(x); /* le mot d'accueil du visiteur d'abord : « Liste » n'est qu'à l'écran dans le voyage (#538) */
    /* après la croisière, le bouton principal ouvre le carnet : la carte s'ouvre de là (#315) */
    if (await cls(x, '#infoP', 'on')) { await x.$eval('#cnB [data-cn="carte"]', e => e.click()); await sleep(900); }
    if (!(await cls(x, '#app', 'liste'))) await x.click('#vueB'); await sleep(500);
    ok(!(await x.$('#cards .jour')), 'bloc montré : ' + q + ' ' + h); await x.ctx.close();
  }
  return p;
});
T('E3163', 'Bas de journée : placer sur la carte et chercher un lieu gardent le jour ; le skipper retrouve le jour (#316)', async () => {
  const p = await page(); await open(p, { me: 'fran', sk: true, db: { ...DBE(), crew: CREW } }); await enter(p); await p.click('#vueB'); await sleep(400); await p.click('#dayBar [data-d="lun"]'); await sleep(600);
  await ajoute(p, 'lun'); await p.click('#ideaF [data-a="ideaPlace"]'); await sleep(900); await p.mouse.click(150, 300); await sleep(500); await p.click('#placeOk'); await sleep(600);
  ok((await p.$eval('#ideaF [name="day"]', e => e.value)) === 'lun', 'jour perdu au placement'); await p.click('#shX'); await sleep(500);
  await ajoute(p, 'lun'); await p.$eval('#ideaF [data-a3="explore"]', e => e.click()); await sleep(600);
  await p.type('#xpQ', 'taverne'); await sleep(1200); await p.$eval('#xpS [data-xs="0"]', e => e.click()); await sleep(900);
  ok((await p.$eval('#ideaF [name="day"]', e => e.value)) === 'lun', 'jour perdu après la recherche'); await envoie(p);
  ok(await cls(p, '#app', 'liste') && !(await cls(p, '#sheet', 'on')) && /pas encore au programme/.test(await bloc(p, 'lun')), 'pas revenu sous lundi');
  await p.$eval('#cards [data-ji]', e => e.click()); await sleep(600); await p.$eval('#shB [data-a="ideaProg"]', e => e.click()); await sleep(700);
  ok((await p.$eval('#edF [name="day"]', e => e.value)) === 'lun', 'jour non repris par « Ajouter au programme »');
  return p;
});

T('E3164', 'Bas de journée : idée neuve visible après 3, hors ligne, recherche autour d\'un point, supprimer puis remettre, journée vidée et option longue (#316)', async () => {
  const trois = {}; for (let n = 1; n <= 3; n++) trois['m' + n] = { t: 'Déjà ' + n, cat: 'resto', day: 'mar', la: 38.45, lo: 20.69, by: 'paul', at: n, likes: { paul: true } };
  const p = await page(); await open(p, { me: 'paul', db: { ...DBE(), ideas: trois } }); await enter(p); await p.click('#vueB'); await sleep(400); await p.click('#dayBar [data-d="mar"]'); await sleep(600);
  await ajoute(p, 'mar'); await p.type('#ideaF [name="t"]', 'La quatrième'); await envoie(p);
  ok(/La quatrième/.test(await bloc(p, 'mar')), 'idée neuve cachée : ' + await bloc(p, 'mar'));
  /* chercher un lieu puis revenir : la saisie reste ; autour d'un point : la liste revient */
  await ajoute(p, 'mar'); await p.type('#ideaF [name="t"]', 'Ma glace'); await p.$eval('#ideaF [data-a3="explore"]', e => e.click()); await sleep(600);
  await p.$eval('#shB [data-xb]', e => e.click()); await sleep(500); ok((await p.$eval('#ideaF [name="t"]', e => e.value)) === 'Ma glace', 'saisie perdue'); 
  await p.$eval('#ideaF [data-a3="explore"]', e => e.click()); await sleep(600); await autourPoint(p); await sleep(600); await p.mouse.click(150, 300); await sleep(900);
  await p.$eval('#shB [data-xb]', e => e.click());
  await sleep(600); ok((await p.$eval('#ideaF [name="day"]', e => e.value)) === 'mar', 'jour perdu autour d\'un point'); await envoie(p);
  ok(await cls(p, '#app', 'liste') && /Ma glace/.test(await bloc(p, 'mar')), 'la liste n\'est pas revenue : ' + await bloc(p, 'mar'));
  /* sans réseau : la recherche ne part pas, l'idée se garde et le dit */
  await p.setOfflineMode(true); await sleep(300); await ajoute(p, 'mar'); await p.type('#ideaF [name="t"]', 'Sans réseau'); await p.$eval('#ideaF [data-a3="explore"]', e => e.click()); await sleep(500);
  ok(await has(p, '#ideaF') && /Sans réseau, pas de recherche/.test(await txt(p, '#toast')), 'recherche hors ligne'); await envoie(p);
  ok(/au retour du réseau/.test(await txt(p, '#toast')) && /Sans réseau/.test(await bloc(p, 'mar')), 'hors ligne : ' + await txt(p, '#toast')); await p.setOfflineMode(false);
  await p.$eval('#cards [data-ji="m1"]', e => e.click()); await sleep(600); await p.$eval('#shB [data-a="delIdea"]', e => e.click()); await sleep(600); ok(!/Déjà 1/.test(await bloc(p, 'mar')), 'supprimée encore là');
  await arrive(p, db => { db.ideas.m1.del = null; }); ok(/Déjà 1/.test(await bloc(p, 'mar')), 'remise absente');
  /* journée vidée puis option longue : chaque jour une fois, dans l'ordre */
  await p.click('#dayBar [data-d=""]'); await sleep(600); await arrive(p, db => { db.days = { lun: { seq: [] } }; });
  ok((await jours(p)) === 'sam,dim,lun,mar,mer,jeu,ven,s28', 'journée vidée : ' + await jours(p));
  await p.$eval('#cards [data-long]', e => e.click()); await sleep(700); ok((await jours(p)) === 'sam,dim,lun,mar,mer,jeu,ven,s28', 'option longue : ' + await jours(p));
  return p;
});
T('E327', 'Bas de journée : fermer la recherche rend la saisie ; choisir un lieu garde type, lien et photo (#327)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: DBE() }); await enter(p); await p.click('#vueB'); await sleep(400); await p.click('#dayBar [data-d="lun"]'); await sleep(600);
  const questions = []; let oui = false; p.removeAllListeners('dialog'); p.on('dialog', d => { questions.push(d.message()); oui ? d.accept() : d.dismiss(); });
  const cherche = async () => { await p.$eval('#ideaF [data-a3="explore"]', e => e.click()); await sleep(600); };
  const val = n => p.$eval('#ideaF [name="' + n + '"]', e => e.value);
  await ajoute(p, 'lun'); await p.type('#ideaF [name="t"]', 'Glace sur le quai'); await p.$eval('#ideaF details', e => { e.open = true; });
  await p.$eval('#ideaF [name="stop"][value="port"]', e => e.click()); await p.type('#ideaF [name="url"]', 'https://moi.example');
  /* chaque façon de fermer ramène à l'idée, sans rien demander */
  for (const [nom, ferme] of [['croix', () => p.click('#shX')], ['Fermer', () => p.$eval('#shB [data-xx]', e => e.click())], ['Échap', () => p.keyboard.press('Escape')],
    ['à côté', () => p.$eval('#scrim', e => e.click())], ['retour', () => p.evaluate(() => history.back())]]) {
    await cherche(); ok(await has(p, '#xpQ'), nom + ' : recherche'); await ferme(); await sleep(600);
    ok(await has(p, '#ideaF') && await cls(p, '#sheet', 'on') && (await val('t')) === 'Glace sur le quai', nom + ' : saisie perdue');
  }
  ok(!questions.length, 'question posée : ' + questions.join(' | '));
  /* de retour sur l'idée, la fermer redemande comme avant */
  await p.click('#shX'); await sleep(500); ok(questions.length === 1 && await has(p, '#ideaF'), 'fermeture sans question');
  /* accueil depuis la recherche : on demande, et « non » garde tout */
  await cherche(); await p.$eval('#sheet [data-home]', e => e.click()); await sleep(500); ok(questions.length === 2 && await has(p, '#xpQ'), 'accueil sans question');
  /* annuler le placement d'un point rend la recherche */
  await autourPoint(p); await sleep(600); await p.click('#placeX'); await sleep(600); ok(await cls(p, '#sheet', 'on') && await has(p, '#shB [data-xb]'), 'recherche perdue après annulation');
  /* croix du bandeau « autour d'un point » : l'idée revient */
  await autourPoint(p); await sleep(600); await p.mouse.click(150, 300); await sleep(1200); await p.$eval('#xpBX', e => e.click()); await sleep(600);
  ok(await cls(p, '#sheet', 'on') && (await val('t')) === 'Glace sur le quai', 'bandeau : saisie perdue');
  /* choisir un lieu : le type et le lien saisis restent */
  await cherche(); await p.type('#xpQ', 'taverne'); await sleep(1200); await p.$eval('#xpS [data-xs="0"]', e => e.click()); await sleep(900);
  ok((await p.$eval('#ideaF [name="stop"]:checked', e => e.value)) === 'port' && (await val('url')) === 'https://moi.example' && (await val('day')) === 'lun', 'type, lien ou jour perdu');
  /* rien de saisi : la recherche se ferme comme avant */
  oui = true; await p.click('#shX'); await sleep(500); await ajoute(p, 'lun'); await cherche(); questions.length = 0; await p.click('#shX'); await sleep(500);
  ok(!(await cls(p, '#sheet', 'on')) && !questions.length, 'recherche vide non fermée');
  /* rien de saisi : le jour abandonné ne colle pas à la recherche lancée de la carte */
  const autour = async () => { await p.mouse.click(150, 300); await sleep(1200); await p.$eval('#xpBL', e => e.click()); await sleep(500); };
  await loupe(p); await sleep(400); await autour(); ok(await has(p, '#xpQ') && !(await has(p, '#shB [data-xb]')), 'jour abandonné gardé'); await p.$eval('#xpBX', e => e.click()); await p.$eval('#shB [data-xx]', e => e.click()).catch(() => {}); await sleep(400);
  /* lieu long à charger : fermer pendant l'attente, ou toucher deux fois, ne touche pas à la saisie */
  await p.evaluate(() => { const f = window.fetch, r = (j, ms = 0) => new Promise(ok => setTimeout(() => ok(new Response(JSON.stringify(j))), ms)); window.fetch = (u, o) => /photon/.test(String(u)) ? r({ features: [] }) : /nominatim/.test(String(u)) ? r([{ lat: '38.4480', lon: '20.6950', name: 'Lent', display_name: 'Lent, Kioni', category: 'amenity', type: 'restaurant', extratags: { wikipedia: 'fr:X' } }]) : /api\/rest_v1/.test(String(u)) ? r({ extract: 'Du lieu' }, 1500) : f(u, o); });
  const saisit = async () => { await ajoute(p, 'lun'); await p.type('#ideaF [name="note"]', 'Ma note'); await cherche(); };
  const trouve = async () => { await p.type('#xpQ', 'lent'); await p.keyboard.press('Enter'); await p.waitForSelector('#shB [data-xi="0"]'); };
  const touche = () => p.$eval('#shB [data-xi="0"]', e => e.click());
  await saisit(); await trouve(); await touche(); await p.click('#shX'); await sleep(2500); ok((await val('note')) === 'Ma note' && (await val('t')) === '', 'fermé pendant le chargement : saisie écrasée');
  await cherche(); await trouve(); await touche(); await touche(); await sleep(2500); ok((await val('note')) === 'Ma note' && (await val('t')) === 'Lent', 'double toucher : saisie écrasée');
  await p.click('#shX'); await sleep(500);
  /* point posé puis autre recherche : la saisie attend toujours */
  await saisit(); await autourPoint(p); await sleep(600); await autour();
  await p.$eval('#sheet [data-home]', e => e.click()); await sleep(600); await enter(p);
  await p.click('#dayBar [data-d="lun"]'); await sleep(700); await p.$$eval('#cards [data-open]', l => l[0].click()); await sleep(700); await p.$eval('#shB [data-a3n]', e => e.click()); await sleep(900);
  await p.$eval('#shB [data-xb]', e => e.click()); await sleep(500); ok((await val('note')) === 'Ma note', 'autre recherche : saisie perdue');
  return p;
});
T('E330', 'Chercher un lieu depuis une idée sans jour : la saisie en attente d\'une journée ne s\'y mêle pas, et on demande avant de l\'abandonner (#330)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: DBE() }); await enter(p); await p.click('#vueB'); await sleep(400); await p.click('#dayBar [data-d="lun"]'); await sleep(600);
  const questions = []; let reponses = []; p.removeAllListeners('dialog'); p.on('dialog', d => { questions.push(d.message()); reponses.shift() ? d.accept() : d.dismiss(); });
  const val = n => p.$eval('#ideaF [name="' + n + '"]', e => e.value);
  const cherche = async () => { await p.$eval('#ideaF [data-a3="explore"]', e => e.click()); await sleep(600); };
  /* « Glace » commencée lundi, un point posé sur la carte : la saisie attend */
  await ajoute(p, 'lun'); await p.type('#ideaF [name="t"]', 'Glace'); await p.type('#ideaF [name="note"]', 'Ma note'); await cherche();
  await autourPoint(p); await sleep(600); await p.mouse.click(150, 300); await sleep(1200);
  /* une idée neuve, sans jour */
  await crew(p, 'ideas'); await propo(p, '[data-a="newIdea"]'); await sleep(600); ok(await has(p, '#ideaF') && (await val('day')) === '', 'idée sans jour non ouverte');
  await p.type('#ideaF [name="t"]', 'Neuve');
  /* « non » : on reste sur l'idée neuve, rien n'est perdu */
  reponses = [false]; await cherche(); ok(questions.length === 1 && /autre idée/.test(questions[0]), 'pas de question : ' + questions.join(' | ') + ' · message « ' + await txt(p, '#toast') + ' » · fenêtre : ' + String(await txt(p, '#shB')).slice(0, 160)); /* l'état est dit : rouge sur GitHub seulement, le 02/01 (#628) */
  ok(!(await has(p, '#xpQ')) && (await val('t')) === 'Neuve', 'refus : formulaire quitté');
  /* sans réseau : pas de question, on reste sur l'idée neuve */
  await p.setOfflineMode(true); questions.length = 0; await cherche(); ok(!questions.length && !(await has(p, '#xpQ')) && (await val('t')) === 'Neuve', 'hors ligne : idée quittée'); await p.setOfflineMode(false); await sleep(400);
  /* oui : c'est l'idée neuve, gardée avec sa saisie (#642), qui attend pendant la recherche */
  reponses = [true]; questions.length = 0; await cherche(); ok(questions.length === 1 && await has(p, '#xpQ') && await has(p, '#shB [data-xb]'), 'saisie de l\'idée neuve perdue : ' + questions.join(' | '));
  await p.type('#xpQ', 'taverne'); await sleep(1200); await p.$eval('#xpS [data-xs="0"]', e => e.click()); await sleep(900);
  ok((await val('day')) === '' && (await val('note')) !== 'Ma note', 'ancienne saisie mêlée : jour ' + await val('day'));
  return p;
});
T('E521', 'Envoyer une autre idée depuis une journée alors qu\'une saisie attend : la première revient, rien n\'est perdu (#521)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: DBE() }); await enter(p); await p.click('#vueB'); await sleep(400);
  const questions = []; let oui = false; p.removeAllListeners('dialog'); p.on('dialog', d => { questions.push(d.message()); oui ? d.accept() : d.dismiss(); });
  const val = n => p.$eval('#ideaF [name="' + n + '"]', e => e.value);
  const jour = async j => { await p.click('#dayBar [data-d="' + j + '"]'); await sleep(600); await ajoute(p, j); };
  /* « Glace » commencée lundi, un point posé sur la carte : la saisie attend */
  const attend = async () => {
    await jour('lun'); await p.type('#ideaF [name="t"]', 'Glace'); await p.type('#ideaF [name="note"]', 'Ma note');
    await p.$eval('#ideaF [data-a3="explore"]', e => e.click()); await sleep(600);
    await autourPoint(p); await sleep(600); await p.mouse.click(150, 300); await sleep(1200);
    /* « retour » d'Android retire le point : la liste revient, la saisie attend toujours */
    await p.evaluate(() => history.back()); await sleep(800); ok(await cls(p, '#app', 'liste') && !(await cls(p, '#sheet', 'on')), 'liste pas revenue');
  };
  await attend(); await jour('mar'); await p.type('#ideaF [name="t"]', 'Taverne'); await envoie(p);
  ok(await has(p, '#ideaF') && (await val('t')) === 'Glace' && (await val('note')) === 'Ma note' && (await val('day')) === 'lun', 'la première saisie n\'est pas revenue');
  ok(/attendait/.test(await txt(p, '#toast')), 'pas de message : ' + await txt(p, '#toast'));
  /* « Annuler » redemande, et « non » la garde */
  await p.$eval('#ideaF [data-a="ideaCancel"]', e => e.click()); await sleep(500); ok(questions.length === 1 && await has(p, '#ideaF'), 'abandonnée sans question');
  await envoie(p); ok(!(await cls(p, '#sheet', 'on')), 'fenêtre restée ouverte');
  await p.click('#dayBar [data-d="lun"]'); await sleep(600); ok(/Glace/.test(await bloc(p, 'lun')), 'Glace absente de lundi : ' + await bloc(p, 'lun'));
  await p.click('#dayBar [data-d="mar"]'); await sleep(600); ok(/Taverne/.test(await bloc(p, 'mar')), 'Taverne absente de mardi');
  /* un second toucher sur « Proposer » juste après l'envoi n'envoie pas la saisie revenue ; hors ligne aussi */
  await attend(); await jour('mar'); await p.type('#ideaF [name="t"]', 'Crêpes'); await p.setOfflineMode(true); await sleep(300);
  await p.$eval('#ideaF .acts .btn:not(.s)', e => e.click()); await p.$eval('#ideaF .acts .btn:not(.s)', e => e.click()); await sleep(600);
  ok(await has(p, '#ideaF') && (await val('t')) === 'Glace', 'double toucher : saisie envoyée'); ok(/retour du réseau/.test(await txt(p, '#toast')), 'hors ligne : ' + await txt(p, '#toast'));
  await p.setOfflineMode(false); await sleep(600); ok(!(await p.$eval('#ideaF .acts .btn:not(.s)', e => e.disabled)), '« Proposer » resté éteint');
  return p;
});
T('E520', 'Chercher un lieu sans réseau depuis une idée neuve sans jour : on reste sur l\'idée, la saisie est gardée et le message dit pourquoi (#520)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: DBE() }); await enter(p);
  const questions = []; p.removeAllListeners('dialog'); p.on('dialog', d => { questions.push(d.message()); d.accept(); });
  await crew(p, 'ideas'); await propo(p, '[data-a="newIdea"]'); await sleep(600); ok(await has(p, '#ideaF'), 'idée sans jour non ouverte');
  await p.type('#ideaF [name="t"]', 'Glace');
  await p.setOfflineMode(true); await sleep(300); await p.$eval('#ideaF [data-a3="explore"]', e => e.click()); await sleep(600);
  ok(!(await has(p, '#xpQ')) && (await has(p, '#ideaF')) && (await p.$eval('#ideaF [name="t"]', e => e.value)) === 'Glace', 'hors ligne : saisie perdue');
  ok(!questions.length, 'question posée : ' + questions.join(' | '));
  ok(/Sans réseau, pas de recherche/.test(await txt(p, '#toast')), 'refus non dit');
  await p.setOfflineMode(false); await sleep(300);
  return p;
});
T('E528', 'Réseau muet : idée neuve sans jour, « Chercher un lieu » puis recherche ratée, la saisie se retrouve (#528)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: DBE() }); await enter(p);
  /* le téléphone se croit connecté, mais aucun service de lieux ne répond */
  await p.evaluate(() => { const f = window.fetch; window.fetch = (u, o) => /photon|nominatim|wikipedia|wikimedia/.test(String(u)) ? Promise.reject(new Error('muet')) : f(u, o); });
  const questions = []; p.removeAllListeners('dialog'); p.on('dialog', d => { questions.push(d.message()); d.accept(); });
  const val = n => p.$eval('#ideaF [name="' + n + '"]', e => e.value).catch(() => null);
  const saisie = async () => [await val('t'), await val('note'), await val('url')].join('|'), ENTIERE = 'Glace|au citron|https://exemple.test/';
  const chercher = async () => { await p.$eval('#ideaF [data-a3="explore"]', e => e.click()); await sleep(700); await p.type('#xpQ', 'kioni'); await p.$eval('#xpF', f => f.requestSubmit()); await sleep(900);
    ok(/Recherche impossible/.test(await txt(p, '#xpR')), 'échec non dit : ' + await txt(p, '#xpR')); };
  const toucher = async s => { await p.$eval(s, e => e.click()); await sleep(600); };
  await crew(p, 'ideas'); await propo(p, '[data-a="newIdea"]'); await sleep(600);
  await p.$eval('#ideaF', f => { for (const [n, v] of [['t', 'Glace'], ['note', 'au citron'], ['url', 'https://exemple.test/']]) { f.elements[n].value = v; f.elements[n].dispatchEvent(new Event('input', { bubbles: true })); } });
  /* fermer la recherche ratée, ou « Revenir à mon idée », rend la fiche entière */
  await chercher(); await shot(p, 'E528-echec'); await toucher('#shB [data-xx]'); ok((await saisie()) === ENTIERE, 'Fermer : ' + await saisie());
  await chercher(); await toucher('#shB [data-xb]'); ok((await saisie()) === ENTIERE, 'Revenir : ' + await saisie());
  /* écrire soi-même ou montrer l'endroit : le mot cherché ne remplace pas le nom déjà tapé */
  await chercher(); await toucher('#shB h3.sec ~ [data-xn]'); ok((await saisie()) === ENTIERE, 'Écrire sans chercher : ' + await saisie());
  await chercher(); await toucher('#shB [data-xmap]'); await p.mouse.click(150, 300); await sleep(500); await toucher('#placeOk'); ok((await saisie()) === ENTIERE, "Montrer l'endroit : " + await saisie());
  /* la recherche tourne encore (réseau qui ne répond pas) : le nom reste aussi */
  await p.evaluate(() => { const f = window.fetch; window.__rate = f; window.fetch = (u, o) => /photon|nominatim|wikipedia|wikimedia/.test(String(u)) ? new Promise(() => {}) : f(u, o); });
  await p.$eval('#ideaF [data-a3="explore"]', e => e.click()); await sleep(700); await p.$eval('#xpQ', e => { e.value = ''; }); await p.type('#xpQ', 'lent'); await p.$eval('#xpF', f => f.requestSubmit()); await sleep(400); /* un mot neuf : la demande qui ne finit pas reste en mémoire */
  ok(/Recherche…/.test(await txt(p, '#xpR')), 'pas en cours : ' + await txt(p, '#xpR')); await toucher('#shB h3.sec ~ [data-xn]'); ok((await saisie()) === ENTIERE, 'Pendant la recherche : ' + await saisie());
  await p.evaluate(() => { window.fetch = window.__rate; });
  /* « Proposer « kioni » quand même » nomme ce qui sera proposé */
  await chercher(); await toucher('#xpR [data-xn]'); ok((await saisie()) === 'kioni|au citron|https://exemple.test/', 'Proposer quand même : ' + await saisie());
  ok(!questions.length, 'question posée : ' + questions.join(' | '));
  return p;
});
T('E526', 'Résas : les lignes sans date viennent après les datées ; dater une ligne la met à sa place aussitôt (#526)', async () => {
  const p = await page(NARROW); await open(p, { me: 'paul', db: { crew: CREW, docs: {
    d1: { cat: 'bateau', t: 'Base', by: 'paul', at: 1 }, d2: { cat: 'taxi', t: 'Taxi', when: '2027-08-21T14:00', by: 'paul', at: 2 },
    d3: { cat: 'autre', t: 'Pense-bête', by: 'paul', at: 3 }, d4: { cat: 'vol', t: 'Vol', when: '2027-08-21T06:30', by: 'paul', at: 4 } } } });
  await crew(p, 'docs'); const titres = () => p.$$eval('#crB ul.docs li .tx b', l => l.map(e => e.textContent).join(','));
  ok(await titres() === 'Vol,Taxi,Base,Pense-bête', 'ordre : ' + await titres()); await shot(p, 'E526-liste');
  await p.$eval('#crB [data-a2="docE"][data-id="d3"]', e => e.click()); await sleep(300);
  await p.$eval('#crB form[data-f="doc"]', f => { f.elements.when.value = '2027-08-21T09:00'; f.requestSubmit(); }); await sleep(500);
  ok(await titres() === 'Vol,Pense-bête,Taxi,Base', 'après datation : ' + await titres());
  return p;
});
T('E325', 'Skipper : la fiche d\'un resto, d\'une activité ou d\'une escale n\'a qu\'une liste « Jour », et le jour choisi est gardé (#325)', async () => {
  const resto = { t: 'Taverne du port', cat: 'resto', day: 'lun', la: 38.45, lo: 20.69, by: 'paul', at: 1, likes: {} };
  const p = await page(); await open(p, { me: 'fran', sk: true, db: { ...DBE(), crew: CREW, ideas: { m1: resto } } }); await enter(p); await p.click('#vueB'); await sleep(400); await p.click('#dayBar [data-d="lun"]'); await sleep(600);
  await p.$eval('#cards [data-ji="m1"]', e => e.click()); await sleep(600); await p.$eval('#shB [data-a="ideaProg"]', e => e.click()); await sleep(700);
  const champs = () => p.$$eval('#edF [name="day"], #edF [name="lvl"], #edF [name="near"]', l => l.map(e => e.name).join());
  ok((await champs()) === 'day,near', 'resto : ' + await champs()); await noOverflow(p, 'Fiche resto'); await shot(p, 'E325-resto');
  /* « Déplacer sur la carte » ne fait pas perdre le jour choisi, sur une fiche neuve comme sur une fiche existante */
  const deplace = async () => { await p.$eval('#edF [data-a="move"]', e => e.click()); await sleep(900); await p.mouse.click(150, 300); await sleep(500); await p.click('#placeOk'); await sleep(600); return p.$eval('#edF [name="day"]', e => e.value); };
  await p.select('#edF [name="day"]', 'mer'); ok((await deplace()) === 'mer', 'fiche neuve : jour perdu au déplacement'); await p.$eval('#edF .acts button.btn:not(.s)', e => e.click()); await sleep(900);
  const [id, fiche] = await p.evaluate(() => Object.entries(JSON.parse(localStorage.getItem('ion27db:demo')).prog).find(x => x[1].name === 'Taverne du port'));
  const jours = await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')).days);
  ok(fiche.day === 'mer' && jours.mer.seq.includes(id) && !(jours.lun && jours.lun.seq.includes(id)), 'jour non gardé : ' + fiche.day);
  /* rouvrir la fiche : le jour choisi est là ; une activité garde « Niveau » */
  await p.$eval('#shB [data-edit]', e => e.click()); await sleep(600);
  ok((await champs()) === 'day,near' && (await p.$eval('#edF [name="day"]', e => e.value)) === 'mer', 'à la réouverture : ' + await champs());
  await p.select('#edF [name="day"]', 'jeu'); ok((await deplace()) === 'jeu', 'fiche existante : jour perdu au déplacement');
  await p.$eval('#edF [data-a="cancel"]', e => e.click()); await sleep(600);
  /* les autres fiches du programme : une activité garde « Niveau », une escale n'a que « Jour » */
  for (const [sel, attendu, nom] of [['.card[aria-label^="Anogi"]', 'lvl,day,near', 'activité'], ['.card:not(.ac):not(.ovc)', 'day', 'escale']]) {
    await p.click('#shX'); await sleep(500); await p.click('#dayBar [data-d="mer"]'); await sleep(600);
    const ids = await p.$$eval('#cards ' + sel, l => l.length); ok(ids, 'aucune fiche : ' + nom);
    await p.$eval('#cards ' + sel, e => e.click()); await sleep(800); await p.$eval('#shB [data-edit]', e => e.click()); await sleep(600);
    ok((await champs()) === attendu, nom + ' : ' + await champs());
  }
  return p;
});
T('E331', 'Skipper : sur la fiche d\'un resto, la liste « Type » prend toute la largeur ; rando et escale gardent deux colonnes (#331)', async () => {
  const resto = { t: 'Taverne du port', cat: 'resto', day: 'lun', la: 38.45, lo: 20.69, by: 'paul', at: 1, likes: {} };
  const p = await page(); await open(p, { me: 'fran', sk: true, db: { ...DBE(), crew: CREW, ideas: { m1: resto } } }); await enter(p); await p.click('#vueB'); await sleep(400); await p.click('#dayBar [data-d="lun"]'); await sleep(600);
  await p.$eval('#cards [data-ji="m1"]', e => e.click()); await sleep(600); await p.$eval('#shB [data-a="ideaProg"]', e => e.click()); await sleep(700);
  /* part de la largeur intérieure du formulaire prise par la liste « Type » */
  const part = () => p.$eval('#edF [name="type"]', e => e.getBoundingClientRect().width / document.getElementById('edF').getBoundingClientRect().width);
  ok((await part()) > .98, 'resto neuf : ' + await part()); await shot(p, 'E331-resto');
  await p.$eval('#edF .acts button.btn:not(.s)', e => e.click()); await sleep(900);
  await p.$eval('#shB [data-edit]', e => e.click()); await sleep(600);
  ok((await part()) > .98, 'resto existant : ' + await part()); await p.$eval('#edF [data-a="cancel"]', e => e.click()); await sleep(600);
  for (const [sel, voisin, nom] of [['.card[aria-label^="Anogi"]', 'lvl', 'rando'], ['.card:not(.ac):not(.ovc)', 'day', 'escale']]) {
    await p.click('#shX'); await sleep(500); await p.click('#dayBar [data-d="mer"]'); await sleep(600);
    await p.$eval('#cards ' + sel, e => e.click()); await sleep(800); await p.$eval('#shB [data-edit]', e => e.click()); await sleep(600);
    const cote = await p.$eval('#edF', (f, v) => { const R = n => f.elements[n].getBoundingClientRect(), a = R('type'), b = R(v); return Math.abs(a.top - b.top) < 2 && b.left > a.right; }, voisin);
    ok(cote, nom + ' : « Type » et « ' + voisin + ' » pas côte à côte');
    await p.$eval('#edF [data-a="cancel"]', e => e.click()); await sleep(600);
  }
  return p;
});
T('E314', 'Écran très bas ou couché : tous les boutons de la carte se touchent, aucune escale sous la puce du filtre (#314)', async () => {
  const p = await page();
  const mesure = () => p.evaluate(() => { const R = e => e.getBoundingClientRect();
    const bts = [...document.querySelectorAll('.mctl button,.mtl button,#gripRow button,#mapbox>#fltB')].filter(e => e.offsetParent && R(e).width);
    const caches = bts.filter(b => [[.5, .5], [.5, .15], [.5, .85]].some(([x, y]) => !b.contains(document.elementFromPoint(R(b).left + R(b).width * x, R(b).top + R(b).height * y)))).map(b => b.id);
    const f = document.getElementById('fltB'), c = R(f), sous = f.hidden ? [] : [...document.querySelectorAll('#ov g.mk')].filter(g => { const r = R(g.querySelector('.ico')), x = r.left + r.width / 2, y = r.top + r.height / 2; return x > c.left && x < c.right && y > c.top && y < c.bottom; }).map(g => g.dataset.id);
    return { caches: caches.join(), sous: sous.join(), boutons: bts.length, reduit: document.getElementById('dock').classList.contains('mini'), puce: !f.hidden && !!f.offsetWidth }; });
  for (const [w, h] of [[481, 451], [360, 500], [667, 375], [844, 390], [932, 430]]) {
    await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' }); await enter(p); await sleep(900);
    let m = await mesure(), ou = w + '×' + h + ' : ';
    /* « Zoom » et « Dézoom » retirés au doigt sur ces tailles (#541) : deux boutons de moins qu'avant */
    ok(!m.caches && m.boutons >= 5 && m.reduit === (w < 900) && !(await vis(p, '#zIn')) && !(await vis(p, '#zOut')), ou + JSON.stringify(m));
    await p.$eval('#legB', e => e.click()); await sleep(200); await p.$eval('#legend [data-flt="nuit"]', e => e.click()); await sleep(1200); m = await mesure(); await shot(p, 'E314-' + w);
    ok(m.puce && !m.caches && !m.sous, ou + 'filtre ' + JSON.stringify(m));
    await p.click('#fltB'); await sleep(600); ok(!(await vis(p, '#fltB')), ou + 'le filtre ne se retire pas');
  }
  /* écran large et bas : « Ma position » ne couvre aucun bouton ; la puce du filtre reste sous les bandeaux du haut */
  await p.setViewport({ width: 932, height: 430, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' }); await enter(p); await sleep(900);
  await p.click('#gpsB'); await sleep(600); let g = await mesure(); ok(!g.caches, '« Ma position » : ' + JSON.stringify(g));
  await p.$eval('#legB', e => e.click()); await sleep(200); await p.$eval('#legend [data-flt="nuit"]', e => e.click()); await sleep(1200);
  await loupe(p); await sleep(300); await p.mouse.click(600, 300); await sleep(900);
  ok(await p.evaluate(() => { const a = document.getElementById('xpB').getBoundingClientRect(), b = document.getElementById('fltB').getBoundingClientRect(); return a.height > 0 && b.height > 0 && a.bottom <= b.top; }), 'puce du filtre sous le bandeau « autour d\'un point »');
  /* en liste, tourner le téléphone ne change pas la place de lecture */
  await p.setViewport(MOB); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' }); await enter(p); await sleep(900);
  await p.click('#vueB'); await sleep(700); await p.$eval('#cards', e => { e.scrollTop = e.scrollHeight / 2; }); await sleep(500);
  const lu = () => p.$eval('#cards', e => e.scrollTop); const avant = await lu();
  await p.setViewport({ width: 667, height: 375, isMobile: true, hasTouch: true }); await sleep(900); ok(avant > 300 && await lu() > avant / 2, 'liste : place perdue en couchant, ' + avant + ' puis ' + await lu());
  /* recherche autour d'un point lancée debout, téléphone couché puis recherche fermée : les fiches restent réduites */
  await p.setViewport(MOB); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' }); await enter(p); await sleep(900);
  await loupe(p); await sleep(300); await p.mouse.click(195, 300); await sleep(900); ok(await vis(p, '#xpB'), 'point non posé');
  await p.setViewport({ width: 667, height: 375, isMobile: true, hasTouch: true }); await sleep(900); await p.click('#xpBX'); await sleep(600); ok(await cls(p, '#dock', 'mini'), 'recherche fermée couché : grandes fiches');
  /* « Photos » rouvre les fiches et ce choix tient quand le téléphone tourne ; sans choix, le téléphone debout retrouve les grandes fiches */
  await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' }); await enter(p); await sleep(900);
  await p.setViewport(MOB); await sleep(900); ok(!(await cls(p, '#dock', 'mini')), 'debout : fiches restées réduites');
  await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true }); await sleep(900); ok(await cls(p, '#dock', 'mini'), 'recouché : fiches pas réduites');
  await p.click('#grip'); await sleep(600); ok(!(await cls(p, '#dock', 'mini')), '« Photos » sans effet');
  await p.setViewport(MOB); await sleep(600); await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true }); await sleep(900); ok(!(await cls(p, '#dock', 'mini')), 'choix « Photos » perdu en tournant');
  return p;
});

const carteRare = (id, tailles) => async () => {
  const p = await page(); await p.ctx.overridePermissions(BASE, ['geolocation']); await p.setGeolocation({ latitude: 38.62, longitude: 20.70, accuracy: 12 });
  /* ce qui est recouvert : un bouton pas touchable, une ligne de texte cachée, une escale sous un bouton */
  const mesure = () => p.evaluate(() => { const R = e => e.getBoundingClientRect(), nom = e => e.id || (e.closest('[id]') || {}).id + ' ' + e.tagName.toLowerCase();
    const bts = [...document.querySelectorAll('.mctl button,.mtl button,#gripRow button,#mapbox>#fltB,#xpB button,#placeB button')].filter(e => R(e).width);
    const caches = bts.filter(b => [[.5, .5], [.5, .12], [.5, .88], [.12, .5], [.88, .5]].some(([x, y]) => !b.contains(document.elementFromPoint(R(b).left + R(b).width * x, R(b).top + R(b).height * y))))
      .map(b => { const h = document.elementFromPoint(R(b).left + R(b).width / 2, R(b).top + R(b).height / 2); return nom(b) + (b.contains(h) ? ' (bord)' : ' < ' + (h ? nom(h) : 'hors écran')); });
    const textes = [];
    for (const box of ['gpsBox', 'xpBT', 'placeT'].map(i => document.getElementById(i))) { if (!box || !R(box).width) continue;
      const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const g = document.createRange(); g.selectNodeContents(n);
        for (const r of g.getClientRects()) for (const x of [.03, .25, .5, .75, .97]) { const h = document.elementFromPoint(r.left + r.width * x, r.top + r.height / 2); if (!box.contains(h)) textes.push(box.id + ' < ' + (h ? nom(h) : 'hors écran')); } } }
    const f = document.getElementById('fltB'), sous = [];
    if (!f.hidden && f.offsetWidth && innerWidth < 900 && document.getElementById('gpsBox').hidden) for (const g of document.querySelectorAll('#ov g.mk[data-id]')) { if (g.dataset.id.startsWith('xp:')) continue; const i = g.querySelector('.ico') || g, r = R(i), x = r.left + r.width / 2, y = r.top + r.height / 2;
      for (const b of bts) { const c = R(b); if (x > c.left && x < c.right && y > c.top && y < c.bottom) sous.push(g.dataset.id + ' sous ' + nom(b)); } }
    return [...new Set([...caches, ...textes, ...sous.map(s => 'escale ' + s)])]; });
  const bad = [];
  const note = async (ou) => { const m = await mesure(); if (m.length) { bad.push(ou + ' : ' + m.join(', ')); await shot(p, id + '-' + ou.replace(/[^\w]+/g, '-')); } };
  const filtre = async f => { await p.$eval('#legB', e => e.click()); await sleep(200); await p.$eval('#legend [data-flt="' + f + '"]', e => e.click()); await sleep(1200); };
  /* un endroit de la carte que rien ne couvre */
  const poser = async () => { const pt = await p.evaluate(() => { const s = document.getElementById('map'), r = s.getBoundingClientRect(); for (let y = r.top + 20; y < r.bottom; y += 8) for (let x = r.left + r.width / 2; x < r.right - 20; x += 16) if (s.contains(document.elementFromPoint(x, y))) return [x, y]; return null; });
    if (pt) await p.mouse.click(pt[0], pt[1]); await sleep(1800); };
  const neuf = async (w, h) => { await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' }); await enter(p); await sleep(900);
    /* une police large, comme sur certains téléphones : les bandeaux et la puce doivent tenir quand même */
    await p.addStyleTag({ content: '*{font-family:"DejaVu Sans",Verdana,sans-serif!important}' }); await p.evaluate(() => window.dispatchEvent(new Event('resize'))); await sleep(500); };
  for (const [w, h] of tailles) {
    const ou = w + '×' + h;
    await neuf(w, h); await note(ou + ' rien'); await loupe(p); await sleep(500); await note(ou + ' placer');
    await poser(); if (!(await vis(p, '#xpB'))) bad.push(ou + ' : point non posé'); await note(ou + ' autour');
    await filtre('resto'); await note(ou + ' autour, filtre');
    await neuf(w, h); await p.$eval('#gpsB', e => e.click()); await sleep(1500); await note(ou + ' position'); await loupe(p); await sleep(500); await note(ou + ' position puis placer'); await poser(); await note(ou + ' position puis autour');
    for (const f of ['nuit', 'idea']) { await neuf(w, h); await filtre(f); await note(ou + ' filtre ' + f); await p.$eval('#gpsB', e => e.click()); await sleep(1500); await note(ou + ' position, filtre ' + f); }
  }
  ok(!bad.length, bad.join(' || '));
  return p;
};
T('E326', 'Cas rares de la carte, couché : chaque bouton se touche et tout le texte se lit (#326)', carteRare('E326', [[667, 375], [640, 360], [740, 350], [568, 320]]));
T('E3261', 'Cas rares de la carte, debout et grand écran : chaque bouton se touche et tout le texte se lit (#326)', carteRare('E3261', [[320, 480], [360, 500], [320, 568], [390, 710], [950, 700]]));

/* ---------- vraie carte par zone (#242) ---------- */
const carteEtat = p => p.evaluate(async () => ({ vrai: document.getElementById('mapbox').classList.contains('vrai'), bouton: !document.getElementById('fondB').hidden,
  texte: document.getElementById('fondB').textContent, fichiers: await caches.has('cartes-ion27') ? (await (await caches.open('cartes-ion27')).keys()).length : 0, canvas: !!document.querySelector('#fond canvas') }));
T('E242', 'carte détaillée : fenêtre avec la zone et le poids, téléchargement, réouverture sans rien redemander, retrait (#242)', async () => {
  const p = await page(MOB); const demandes = []; p.on('request', r => demandes.push(r.url()));
  await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=prep' }); await p.evaluate(() => caches.delete('cartes-ion27'));
  await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=prep' }); await enter(p); await sleep(600);
  let e = await carteEtat(p); ok(e.bouton && !e.vrai && /Hors ligne/.test(e.texte), 'bouton absent ou carte déjà là : ' + JSON.stringify(e));
  ok(!demandes.some(u => /\/cartes\//.test(u)), 'fichier de carte demandé sans toucher « Télécharger »');
  await p.click('#fondB'); await sleep(500);
  ok(/Lefkada/.test(await txt(p, '#fondD')) && /Mo/.test(await txt(p, '#fondD [data-fond="dl"]')), 'zone ou poids absent de la fenêtre');
  ok(await has(p, '#fondD svg.fzone rect'), 'zone non dessinée');
  await p.click('#fondD [data-fond="dl"]'); await p.waitForFunction(() => document.getElementById('mapbox').classList.contains('vrai'), { timeout: 30000 });
  await p.click('#fondD [data-fond="x"]'); await sleep(1500);
  e = await carteEtat(p); ok(e.canvas && !e.bouton && e.fichiers > 10, 'carte non affichée après téléchargement : ' + JSON.stringify(e));
  ok(/OpenStreetMap/.test(await txt(p, '#osmC')), 'crédit absent');
  ok(!demandes.some(u => /openfreemap/.test(u)), 'service en ligne appelé sur la vue d’ensemble');
  demandes.length = 0; await p.reload({ waitUntil: 'load' }); await sleep(1500); if (await cls(p, '#splash', 'off') === false) await enter(p); await sleep(1500);
  e = await carteEtat(p); ok(e.vrai && !demandes.some(u => /\/cartes\//.test(u)), 'réouverture : ' + JSON.stringify(e));
  await p.$eval('#legB', b => b.click()); await sleep(200); await p.$eval('#fondL', b => b.click()); await sleep(300);
  await p.$eval('#fondD [data-fond="rm"]', b => b.click()); await sleep(800);
  e = await carteEtat(p); ok(!e.vrai && !e.fichiers && e.bouton && !e.canvas, 'retrait incomplet : ' + JSON.stringify(e));
  return p;
});
T('E2421', 'carte détaillée : fichier abîmé ou copie amputée, la carte dessinée reste et on peut recommencer (#242)', async () => {
  const p = await page(MOB); let casse = true;
  p.removeAllListeners('request');
  p.on('request', r => { const u = r.url(); if (casse && /\.pmtiles/.test(u)) return r.respond({ status: 200, contentType: 'text/html', body: '<h1>portail wifi</h1>' });
    if (u.startsWith(BASE)) return r.continue(); r.abort(); });
  await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=prep' }); await p.evaluate(() => caches.delete('cartes-ion27'));
  await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=prep' }); await enter(p); await sleep(600);
  await p.click('#fondB'); await sleep(400); await p.click('#fondD [data-fond="dl"]'); await sleep(2500);
  let e = await carteEtat(p); ok(!e.vrai && /Réessaie/.test(await txt(p, '#fondD')), 'fichier abîmé accepté : ' + JSON.stringify(e));
  casse = false; await p.click('#fondD [data-fond="dl"]'); await p.waitForFunction(() => document.getElementById('mapbox').classList.contains('vrai'), { timeout: 30000 });
  /* le téléphone efface un fichier : la marque n'est plus crue */
  await p.evaluate(async () => { const c = await caches.open('cartes-ion27'); for (const k of await c.keys()) if (/pmtiles/.test(k.url)) await c.delete(k); });
  await p.reload({ waitUntil: 'load' }); await sleep(2000); if (!(await cls(p, '#splash', 'off'))) await enter(p); await sleep(500);
  e = await carteEtat(p); ok(!e.vrai && e.bouton, 'copie amputée utilisée : ' + JSON.stringify(e));
  await p.evaluate(() => caches.delete('cartes-ion27'));
  return p;
});

T('E2422', 'carte détaillée : sans réseau et après une nouvelle version publiée, l\'ancienne copie sert ; le thème garde le zoom ; monde demandé au dézoom seulement, sa panne sans effet (#242)', async () => {
  const p = await page(MOB); let neuve = false, coupe = false; const demandes = [];
  await p.setBypassServiceWorker(true); /* sinon la page modifiée ci-dessous ne passerait pas par le filtre */
  p.removeAllListeners('request');
  p.on('request', r => { const u = r.url(); demandes.push(u);
    if (coupe && /\/cartes\//.test(u)) return r.abort();
    if (neuve && /index\.html/.test(u)) return r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync('index.html', 'utf8').replace(/ionienne-20261225/g, 'ionienne-20990101') });
    if (u.startsWith(BASE) || /^(blob|data):/.test(u)) return r.continue(); r.abort(); });
  const ouvrir = async () => { await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=prep' }); await enter(p); await sleep(900); };
  await ouvrir(); await p.evaluate(() => caches.delete('cartes-ion27')); await ouvrir();
  await p.click('#fondB'); await sleep(400); await p.click('#fondD [data-fond="dl"]'); await p.waitForFunction(() => document.getElementById('mapbox').classList.contains('vrai'), { timeout: 30000 });
  coupe = true; neuve = true; await p.reload({ waitUntil: 'load' }); await sleep(2000); if (!(await cls(p, '#splash', 'off'))) await enter(p); await sleep(800);
  let e = await carteEtat(p); ok(e.vrai && e.canvas && /↻ Hors ligne/.test(e.texte), 'ancienne copie abandonnée : ' + JSON.stringify(e));
  const echelle = () => txt(p, '#scaleT');
  for (let i = 0; i < 4; i++) { await p.$eval('#zIn', b => b.click()); await sleep(150); }
  const avant = await echelle(); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await sleep(1200);
  ok(await echelle() === avant && (await carteEtat(p)).vrai, 'thème : zoom perdu, ' + avant + ' puis ' + await echelle());
  ok(!demandes.some(u => /openfreemap/.test(u)), 'service en ligne appelé trop tôt');
  await p.click('#zFit'); await sleep(900); for (let i = 0; i < 7; i++) { await p.$eval('#zOut', b => b.click()); await sleep(150); } await sleep(1500);
  ok(demandes.some(u => /openfreemap/.test(u)), 'reste du monde non demandé au dézoom');
  e = await carteEtat(p); ok(e.vrai && !(await cls(p, '#mapbox', 'monde')), 'service en panne : la carte dessinée devait rester autour');
  await p.evaluate(() => caches.delete('cartes-ion27'));
  return p;
});

/* vrai pincement à deux doigts (événements tactiles du navigateur), centré en (x,y) : l'écart passe de d0 à d1 */
async function pincer(p, x, y, d0, d1) {
  const c = await p.target().createCDPSession(), t = (type, d) => c.send('Input.dispatchTouchEvent', { type, touchPoints: d ? [{ x: x - d / 2, y, id: 1 }, { x: x + d / 2, y, id: 2 }] : [] });
  await t('touchStart', d0); for (let i = 1; i <= 8; i++) await t('touchMove', d0 + (d1 - d0) * i / 8); await t('touchEnd'); await c.detach(); await sleep(200);
}
T('E414', 'carte détaillée au téléphone : dézoomer à fond en pinçant ou à la molette garde la croisière à l\'écran, et la butée ne déplace plus la carte (#414)', async () => {
  const p = await page(MOB);
  await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=prep' }); await enter(p); await sleep(900);
  await p.evaluate(() => caches.delete('cartes-ion27'));
  await p.click('#fondB'); await sleep(400); await p.click('#fondD [data-fond="dl"]'); await p.waitForFunction(() => document.getElementById('mapbox').classList.contains('vrai'), { timeout: 30000 });
  await p.keyboard.press('Escape'); await sleep(500); ok(!(await cls(p, '#fondM', 'on')), 'fenêtre du téléchargement restée ouverte');
  const vue = () => p.$eval('#map', e => e.getAttribute('viewBox'));
  /* deux vues identiques, aux arrondis du calcul près */
  const meme = (a, b) => a.split(' ').every((v, i) => Math.abs(v - b.split(' ')[i]) < .01);
  /* repères de la croisière visibles entre le haut de la carte et les fiches du bas */
  const reperes = () => p.evaluate(() => { const bas = document.getElementById('dock').getBoundingClientRect().top;
    return [...document.querySelectorAll('#map .mk')].filter(m => { const r = m.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; return x > 0 && x < innerWidth && y > 0 && y < bas; }).length; });
  const haut = await p.$eval('#map', e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y }; });
  const libre = await p.evaluate(() => document.getElementById('dock').getBoundingClientRect().top);
  for (const [ou, y] of [['au milieu', (haut.y + libre) / 2], ['en haut', haut.y + 90]]) {
    await p.click('#zFit'); await sleep(900); const avant = await vue();
    for (let i = 0; i < 6; i++) await pincer(p, haut.x, y, 220, 50);
    ok(!meme(await vue(), avant), ou + ' : le pincement n\'a rien fait');
    ok(await reperes() >= 3, ou + ' : croisière perdue, ' + await reperes() + ' repère(s), vue ' + await vue());
    const butee = await vue(); await pincer(p, haut.x, y, 220, 50); ok(meme(await vue(), butee), ou + ' : la butée déplace la carte, ' + butee + ' puis ' + await vue());
    for (let i = 0; i < 12; i++) await p.$eval('#map', (e, x, y) => e.dispatchEvent(new WheelEvent('wheel', { deltaY: 600, clientX: x, clientY: y, bubbles: true, cancelable: true })), haut.x, y);
    await sleep(200); ok(meme(await vue(), butee), ou + ' : la molette déplace la carte à la butée');
  }
  /* à la butée, un doigt glisse toujours la carte */
  const butee = await vue(), c = await p.target().createCDPSession();
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 300, id: 1 }] });
  for (let i = 1; i <= 5; i++) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200 - 20 * i, y: 300, id: 1 }] });
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await c.detach(); await sleep(300);
  ok(!meme(await vue(), butee), 'la carte ne glisse plus');
  await p.evaluate(() => caches.delete('cartes-ion27'));
  return p;
});

T('E247', 'Recherche d\'idées : le programme reçu garde la liste ; réseau muet : message en 10 s et « Réessayer », au mot, au genre et autour d\'un point (#247)', async () => {
  const p = await page();
  /* réseau « muet » : la demande ne répond jamais, seul l'abandon la termine */
  await p.evaluateOnNewDocument(() => { const f = window.fetch, rep = j => Promise.resolve(new Response(JSON.stringify(j), { status: 200 }));
    window.fetch = (u, o) => { const s = String(u); if (!/photon|nominatim|wikipedia|wikimedia/.test(s)) return f(u, o);
      if (window.__muet) return new Promise((_, ko) => { if (o && o.signal) o.signal.addEventListener('abort', () => ko(new DOMException('abandon', 'AbortError'))); });
      if (/nominatim/.test(s)) return rep([{ lat: '38.4480', lon: '20.6950', name: 'Taverne Essai', display_name: 'Taverne Essai, Kioni', category: 'amenity', type: 'restaurant' }]);
      return rep(/photon/.test(s) ? { features: [] } : { query: { pages: {} } }); }; });
  await open(p, { me: 'paul', db: DBU(), query: '?local&phase=prep' }); await enter(p); await card(p);
  await p.$eval('#shB [data-a3n]', e => e.click()); await sleep(300); await touteLaZone(p); await p.$eval('#shB [data-xc="resto"]', e => e.click()); await sleep(1800);
  ok(/Taverne Essai/.test(await txt(p, '#shB .edb')), 'pas de liste : ' + await txt(p, '#shB .edb'));
  await p.evaluate(() => { const k = 'ion27db:demo', x = JSON.parse(localStorage.getItem(k)); x.prog = { ...(x.prog || {}), kioni: { tip: 'Neuf' } }; localStorage.setItem(k, JSON.stringify(x)); dispatchEvent(new StorageEvent('storage', { key: k })); }); await sleep(700);
  ok(await has(p, '#xpF') && /Taverne Essai/.test(await txt(p, '#shB .edb')), 'liste remplacée par la fiche');
  const muet = async (quoi, geste, attendu = /Taverne Essai/) => { await p.evaluate(() => { window.__muet = true; }); await geste(); await sleep(7000);
    ok(/Recherche…/.test(await txt(p, '#shB .edb')), quoi + ' : arrêtée trop tôt'); await sleep(5500);
    ok(await has(p, '#shB [data-xr]') && /réseau/i.test(await txt(p, '#shB .edb')), quoi + ' : pas de message ni de bouton : ' + await txt(p, '#shB .edb'));
    await p.evaluate(() => { window.__muet = false; }); await p.$eval('#shB [data-xr]', e => e.click()); await sleep(5000);
    ok(attendu.test(await txt(p, '#shB .edb')) && !(await has(p, '#shB [data-xr]')), quoi + ' : « Réessayer » sans résultat : ' + await txt(p, '#shB .edb')); };
  /* lent mais qui répond : le résultat arrive, sans message d'abandon */
  await p.evaluate(() => { const f = window.fetch; window.__lent = true; window.fetch = (u, o) => window.__lent && /photon|nominatim/.test(String(u)) ? new Promise(r => setTimeout(r, 7000)).then(() => f(u, o)) : f(u, o); });
  await p.$eval('#xpF input', e => { e.value = 'taverne'; }); await p.$eval('#xpF', f => f.requestSubmit()); await sleep(16000);
  ok(/Taverne Essai/.test(await txt(p, '#shB .edb')) && !(await has(p, '#shB [data-xr]')), 'réseau lent : ' + await txt(p, '#shB .edb'));
  await p.evaluate(() => { window.__lent = false; }); await p.$eval('#xpF input', e => { e.value = ''; });
  await muet('genre', () => p.$eval('#shB [data-xc="bar"]', e => e.click()));
  /* un mot neuf : « taverne » est gardé en mémoire depuis l'essai lent (#379) */
  await muet('mot', async () => { await p.$eval('#xpF input', e => { e.value = 'crique'; }); await p.$eval('#xpF', f => f.requestSubmit()); });
  await muet('autour d\'un point', async () => { await p.$eval('#xpNear', e => { e.value = '__pin'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(700); await p.mouse.click(195, 300); await sleep(300); await p.$eval('#xpBL', e => e.click()); }, /lieux sur la carte|Rien trouvé à moins/);
  return p;
});
T('E356', 'Recherche d\'idées : une source muette ou en panne n\'arrête pas l\'autre ; liste incomplète signalée après un seul délai ; hors ligne dit tout de suite (#356)', async () => {
  const p = await page();
  /* __muet et __casse : les adresses qui ne répondent jamais, ou qui échouent tout de suite */
  await p.evaluateOnNewDocument(() => { const f = window.fetch, rep = j => Promise.resolve(new Response(JSON.stringify(j), { status: 200 }));
    window.fetch = (u, o) => { const s = decodeURIComponent(String(u)); if (!/photon|nominatim|wikipedia|wikimedia/.test(s)) return f(u, o);
      (window.__vus = window.__vus || []).push(s);
      if (window.__muet && new RegExp(window.__muet).test(s)) return new Promise((_, ko) => { if (o && o.signal) o.signal.addEventListener('abort', () => ko(new DOMException('abandon', 'AbortError'))); });
      if (window.__casse && new RegExp(window.__casse).test(s)) return Promise.reject(new Error('coupé'));
      if (/nominatim/.test(s)) { const [x0, y0, x1, y1] = ((s.match(/viewbox=([^&]+)/) || [])[1] || '20.6,38.5,20.8,38.3').split(',').map(Number); return rep([{ lat: String((y0 + y1) / 2), lon: String((x0 + x1) / 2), name: 'Taverne Essai', display_name: 'Taverne Essai, Kioni', category: 'amenity', type: 'restaurant' }]); }
      if (/photon/.test(s)) return rep({ features: [] });
      const c = (s.match(/ggscoord=([\d.]+)\|([\d.]+)/) || []).slice(1).map(Number);
      return rep({ query: { pages: /wikipedia/.test(s) && c.length ? { 1: { title: 'Fort ' + c.join(' '), coordinates: [{ lat: c[0], lon: c[1] }], fullurl: 'https://fr.wikipedia.org/wiki/Fort' } } : {} } }); }; });
  await open(p, { me: 'paul', db: DBU(), query: '?local&phase=prep' }); await enter(p); await card(p);
  await p.$eval('#shB [data-a3n]', e => e.click()); await sleep(300);
  const corps = () => txt(p, '#shB .edb');
  const panne = (muet, casse = '') => p.evaluate((m, c) => { window.__muet = m; window.__casse = c; }, muet, casse);
  /* un mot neuf à chaque fois : une réponse réussie de Nominatim est gardée en mémoire (#379) */
  const mot = async (m = 'taverne') => { await p.$eval('#xpF input', (e, m) => { e.value = m; }, m); await p.$eval('#xpF', f => f.requestSubmit()); };
  const voir = async () => { await p.$eval('#xpF input', e => { e.value = ''; }); await p.$eval('#xpNear', e => { e.value = ''; e.dispatchEvent(new Event('change', { bubbles: true })); }); await p.$eval('#shB [data-xc="voir"]', e => e.click()); };
  const incomplet = async (quoi, attendu) => ok(attendu.test(await corps()) && /Liste incomplète/.test(await corps()) && await has(p, '#shB [data-xr]'), quoi + ' : ' + await corps());
  await mot(); await sleep(2500); ok(/Taverne Essai/.test(await corps()) && !/incomplète/.test(await corps()), 'tout répond : ' + await corps());
  /* au mot : le premier service muet, puis en panne */
  await panne('photon'); await mot('crique'); await sleep(12500); await incomplet('mot, premier muet', /Taverne Essai/);
  await panne('', 'photon'); await mot('port'); await sleep(2500); await incomplet('mot, premier en panne', /Taverne Essai/);
  await panne('nominatim'); await mot('baie'); await sleep(12500); await incomplet('mot, second muet', /Rien trouvé/);
  /* « À voir » sur tout le parcours : une escale rate, les autres restent ; toutes muettes : un seul délai */
  await panne(''); await voir(); await sleep(3000); const tout = (await p.$$('#shB .xpi')).length; ok(tout > 1 && !/incomplète/.test(await corps()), '« À voir » : ' + await corps());
  const escale = await p.$eval('#shB .xpi b', e => e.textContent.replace('Fort ', '').replace(' ', '\\|'));
  await panne('', 'ggscoord=' + escale); await voir(); await sleep(3000); await incomplet('« À voir », une escale', /Fort/);
  ok((await p.$$('#shB .xpi')).length === tout - 1, 'résultats des autres perdus : ' + (await p.$$('#shB .xpi')).length + ' sur ' + tout);
  /* « Réessayer » sans aucune réponse : la liste incomplète reste */
  await panne('', 'wikipedia'); await p.$eval('#shB [data-xr]', e => e.click()); await sleep(2500);
  ok((await p.$$('#shB .xpi')).length === tout - 1 && /incomplète/.test(await corps()), '« Réessayer » a effacé la liste : ' + await corps());
  await panne('ggscoord=' + escale); await voir(); await sleep(12500); await incomplet('« À voir », une escale muette', /Fort/);
  await panne('wikipedia'); await voir(); await sleep(12500); ok(/Il faut du réseau/.test(await corps()), '« À voir » muet : ' + await corps());
  /* hors ligne : dit tout de suite */
  await panne(''); await p.setOfflineMode(true); await mot(); await sleep(400); ok(/Il faut du réseau/.test(await corps()), 'hors ligne : ' + await corps()); await p.setOfflineMode(false);
  /* autour d'un point : chacun des deux services peut manquer sans retenir l'autre */
  const point = async (x = 195, y = 300) => { await p.$eval('#xpNear', e => { e.value = '__pin'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(700); await p.mouse.click(x, y); await sleep(300); await p.$eval('#xpBL', e => e.click()); };
  await p.$eval('#xpF input', e => { e.value = ''; });
  await panne('wikipedia'); await point(); await sleep(13000); await incomplet('point, premier muet', /Taverne Essai/);
  /* le second se tait après que le premier a répondu : un seul délai, pas un par demande */
  /* un autre point : celui d'avant a ses réponses de Nominatim en mémoire (#379) */
  await panne('nominatim'); await point(150, 260); await sleep(13000); await incomplet('point, second muet', /Fort/);
  ok(/incomplet/.test(await txt(p, '#xpBT')), 'bandeau : ' + await txt(p, '#xpBT'));
  await p.$eval('#shB [data-xm]', e => e.click()); await sleep(900);
  ok(await p.$eval('#xpB', e => e.getBoundingClientRect().right <= innerWidth), 'bandeau plus large que l\'écran');
  await p.$eval('#xpBL', e => e.click()); await sleep(500);
  /* plus rien ne répond : message, et l'épingle reste sur la carte ; hors ligne : dit tout de suite */
  await panne('', 'wikipedia|nominatim'); await p.$eval('#shB [data-xr]', e => e.click()); await sleep(5500);
  ok(/Il faut du réseau/.test(await corps()) && await has(p, '#ov .xppin'), 'aucun service : ' + await corps());
  await panne(''); await p.setOfflineMode(true); await p.$eval('#shB [data-xr]', e => e.click()); await sleep(600);
  ok(/Il faut du réseau/.test(await corps()), 'point hors ligne : ' + await corps()); await p.setOfflineMode(false); await noOverflow(p, 'Liste incomplète'); await shot(p, 'E356-incomplet');
  /* « Bars » remplacé pendant sa pause : « cafe » ne part pas */
  const lieu = async v => { await p.$eval('#xpNear', (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, v); };
  await panne(''); await lieu(''); await sleep(3000); await p.$eval('#shB [data-xc="bar"]', e => e.click()); await sleep(1300);
  await p.evaluate(() => { window.__vus = []; }); await p.$eval('#shB [data-xc="resto"]', e => e.click()); await sleep(3000);
  ok(!(await p.evaluate(() => window.__vus.some(u => /[?&]q=cafe/.test(u)))), '« cafe » envoyé après remplacement');
  /* autour d'un point, genre tapé : demandé en premier ; muet, la liste est dite incomplète */
  await point(); await sleep(8000); await panne('nominatim'); await p.evaluate(() => { window.__vus = []; });
  await p.$eval('#xpGQ', e => { e.value = 'plongée'; }); await p.$eval('#xpG', f => f.requestSubmit()); await sleep(13000);
  const osm = await p.evaluate(() => window.__vus.filter(u => /nominatim/.test(u)));
  ok(osm.length === 1 && /dive centre/.test(osm[0]), 'genre tapé pas demandé en premier : ' + osm.join(' | '));
  ok(/pas pu être cherché/.test(await corps()), 'genre muet : ' + await corps());
  await p.$eval('#xpGQ', e => { e.value = ''; }); await p.$eval('#xpG', f => f.requestSubmit()); await sleep(600);
  ok(/incomplet/.test(await txt(p, '#xpBT')), 'genre muet, tous les genres : ' + await txt(p, '#xpBT'));
  p.errs = p.errs.filter(e => !/Failed to load|net::|fetch/i.test(e));
  return p;
});
T('E379', 'Recherche d\'idées : une réponse de Nominatim réussie n\'est pas redemandée ; le message du genre raté part quand on change de filtre (#379)', async () => {
  const p = await page();
  await p.evaluateOnNewDocument(() => { const f = window.fetch, rep = j => Promise.resolve(new Response(JSON.stringify(j), { status: 200 }));
    window.fetch = (u, o) => { const s = decodeURIComponent(String(u)); if (!/photon|nominatim|wikipedia|wikimedia/.test(s)) return f(u, o);
      (window.__vus = window.__vus || []).push(s);
      if (window.__muet && new RegExp(window.__muet).test(s)) return new Promise((_, ko) => { if (o && o.signal) o.signal.addEventListener('abort', () => ko(new DOMException('abandon', 'AbortError'))); });
      if (window.__casse && new RegExp(window.__casse).test(s)) return Promise.reject(new Error('coupé'));
      if (/nominatim/.test(s)) { const [x0, y0, x1, y1] = ((s.match(/viewbox=([^&]+)/) || [])[1] || '20.6,38.5,20.8,38.3').split(',').map(Number); return rep([{ lat: String((y0 + y1) / 2), lon: String((x0 + x1) / 2), name: 'Taverne Essai', display_name: 'Taverne Essai, Kioni', category: 'amenity', type: 'restaurant' }]); }
      return rep(/photon/.test(s) ? { features: [] } : { query: { pages: {} } }); }; });
  await open(p, { me: 'paul', db: DBU(), query: '?local&phase=prep' }); await enter(p); await card(p);
  await p.$eval('#shB [data-a3n]', e => e.click()); await sleep(300); await touteLaZone(p);
  const corps = () => txt(p, '#shB .edb');
  const casse = c => p.evaluate(c => { window.__casse = c; window.__vus = []; }, c);
  const osm = () => p.evaluate(() => (window.__vus || []).filter(u => /nominatim/.test(u)).length);
  const mot = async m => { await p.$eval('#xpF input', (e, m) => { e.value = m; }, m); await p.$eval('#xpF', f => f.requestSubmit()); await sleep(2500); };
  const genre = async k => { await p.$eval('#xpF input', e => { e.value = ''; }); await p.$eval('#shB [data-xc="' + k + '"]', e => e.click()); await sleep(2800); };
  /* le même mot puis le même genre au même endroit : rien ne repart, mêmes lieux */
  await casse(''); await mot('taverne'); ok(await osm() === 1 && /Taverne Essai/.test(await corps()), 'premier mot : ' + await corps());
  await casse(''); await mot('taverne'); ok(await osm() === 0 && /Taverne Essai/.test(await corps()), 'mot redemandé : ' + await osm() + ' ' + await corps());
  await casse(''); await genre('pain'); ok(await osm() === 1, 'genre : ' + await osm());
  await casse(''); await genre('pain'); ok(await osm() === 0 && /Taverne Essai/.test(await corps()), 'genre redemandé : ' + await osm() + ' ' + await corps());
  /* ratée : pas gardée, « Réessayer » la renvoie */
  await casse('nominatim'); await genre('glace'); ok(await osm() === 1 && /Il faut du réseau/.test(await corps()), 'genre raté : ' + await corps());
  await casse(''); await p.$eval('#shB [data-xr]', e => e.click()); await sleep(2500); ok(await osm() === 1 && /Taverne Essai/.test(await corps()), '« Réessayer » : ' + await osm() + ' ' + await corps());
  /* hors ligne : dit tout de suite, même pour un mot gardé */
  await p.setOfflineMode(true); await p.$eval('#xpF input', e => { e.value = 'taverne'; }); await p.$eval('#xpF', f => f.requestSubmit()); await sleep(400);
  ok(/Il faut du réseau/.test(await corps()), 'hors ligne : ' + await corps()); await p.setOfflineMode(false);
  /* autour d'un point, genre tapé qui rate : le message part quand on touche « Restos » ou qu'on vide le champ */
  await p.$eval('#xpF input', e => { e.value = ''; });
  await p.$eval('#xpNear', e => { e.value = '__pin'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(700); await p.mouse.click(195, 300); await sleep(300); await p.$eval('#xpBL', e => e.click()); await sleep(5000);
  const tape = async v => { await p.$eval('#xpGQ', (e, v) => { e.value = v; }, v); await p.$eval('#xpG', f => f.requestSubmit()); };
  await casse('dive'); await tape('plongée'); await sleep(3000); ok(/pas pu être cherché/.test(await corps()), 'genre tapé raté : ' + await corps());
  ok(await osm() === 1, 'les réponses du point ont été redemandées : ' + await osm());
  await p.$eval('#shB [data-xc="resto"]', e => e.click()); await sleep(500);
  ok(!/pas pu être cherché/.test(await corps()) && /Taverne Essai/.test(await corps()), '« Restos » : ' + await corps());
  await tape('plongée'); await sleep(3000); ok(/pas pu être cherché/.test(await corps()), 'genre raté, deuxième fois : ' + await corps());
  await tape(''); await sleep(500); ok(!/pas pu être cherché/.test(await corps()) && /Taverne Essai/.test(await corps()), 'champ vidé : ' + await corps());
  /* genre muet : les restos gardés restent ; « Restos » touché pendant la recherche : pas de message ensuite */
  await casse(''); await p.evaluate(() => { window.__muet = 'fishing'; }); await tape('fishing'); await sleep(12500);
  await p.$eval('#shB [data-xc="resto"]', e => e.click()); await sleep(500); ok(/Taverne Essai/.test(await corps()), 'genre muet, « Restos » : ' + await corps());
  await tape('fishing'); await sleep(2000); await p.$eval('#shB [data-xc="resto"]', e => e.click()); await sleep(11000);
  ok(!/pas pu être cherché/.test(await corps()) && /Taverne Essai/.test(await corps()), '« Restos » pendant la recherche : ' + await corps());
  await p.evaluate(() => { window.__muet = ''; });
  /* aucune source : « Il faut du réseau » reste, même en changeant de filtre */
  await casse('wikipedia|nominatim'); await p.$eval('#xpNear', e => { e.value = '__pin'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(700); await p.mouse.click(150, 260); await sleep(5000); await p.$eval('#xpBL', e => e.click()); await sleep(3000);
  ok(/Il faut du réseau/.test(await corps()), 'aucune source : ' + await corps());
  await p.$eval('#shB [data-xc="resto"]', e => e.click()); await sleep(500); ok(/Il faut du réseau/.test(await corps()), 'aucune source, « Restos » : ' + await corps());
  p.errs = p.errs.filter(e => !/Failed to load|net::|fetch/i.test(e));
  return p;
});
T('E245', 'Deux touchers rapprochés : « Je prends », un vote et un 👍 restent ; un second geste plus tard les annule (#245)', async () => {
  const p = await page();
  await open(p, { me: 'paul', db: { crew: CREW, bring: { b1: { t: 'Enceinte', who: null, at: 1 } }, polls: { v1: { q: 'Dîner ?', opts: ['Port', 'Bord'], votes: {}, by: 'skipper', at: 1, closed: false } }, ideas: { i1: { t: 'Crique', cat: 'plage', la: 38.6, lo: 20.8, by: 'lea', at: 1 } } } });
  const base = () => p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')));
  /* deux touchers au même endroit de l'écran, comme un doigt pressé */
  const deux = async s => { const b = await p.$eval(s, e => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }); await p.mouse.click(b.x, b.y); await sleep(200); await p.mouse.click(b.x, b.y); await sleep(500); };
  await crew(p, 'bring'); await deux('#crB [data-a="take"][data-id="b1"]'); ok((await base()).bring.b1.who === 'paul', '« Je prends » annulé');
  await sleep(600); await p.$eval('#crB [data-a="drop"]', e => e.click()); await sleep(300); ok(!(await base()).bring.b1.who, '« Je lâche » sans effet ensuite');
  await ctab(p, 'polls'); await deux('#crB [data-a="vote"][data-i="0"]'); ok((await base()).polls.v1.votes.paul === 0, 'vote annulé');
  await sleep(600); await p.$eval('#crB [data-a="vote"][data-i="0"]', e => e.click()); await sleep(300); ok((await base()).polls.v1.votes.paul == null, 'vote impossible à retirer');
  /* la liste bouge entre les deux touchers : mon nom quitte « Port », « Plage » remonte sous le doigt */
  const long = 'Jean-Baptiste-Alexandre-Maximilien';
  await open(p, { me: 'jb', db: { crew: { ...CREW, jb: { name: long } }, polls: { v2: { q: 'Où ?', opts: ['Port', 'Bord', 'Plage'], votes: { jb: 0, fran: 0, paul: 0, lea: 0 }, by: 'skipper', at: 1, closed: false } } }, query: '?local' }); await p.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true });
  await crew(p, 'polls'); const bas = await p.$eval('#crB [data-a="vote"][data-i="1"]', e => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.bottom - 4 }; });
  await p.mouse.click(bas.x, bas.y); await sleep(200); await p.mouse.click(bas.x, bas.y); await sleep(400); ok((await base()).polls.v2.votes.jb === 1, 'vote parti sur un autre choix : ' + JSON.stringify((await base()).polls.v2.votes));
  /* idées retriées après le premier 👍 : le second toucher ne doit pas aimer la voisine */
  const idee = t => ({ t, cat: 'plage', la: 38.6, lo: 20.8, by: 'lea', at: 1 });
  await open(p, { me: 'paul', db: { crew: CREW, ideas: { i1: idee('Une'), i2: idee('Deux'), i3: idee('Trois') } }, query: '?local' });
  await crew(p, 'ideas'); await deux('#crB [data-a="like"][data-id="i2"]'); const aimees = Object.entries((await base()).ideas).filter(([, x]) => x.likes && x.likes.paul).map(([k]) => k); ok(aimees.join() === 'i2', '👍 reçus : ' + aimees);
  await sleep(900); await deux('#crB [data-a="like"][data-id="i1"]'); ok((await base()).ideas.i1.likes.paul === true, '👍 d\'idée annulé');
  await hors(p, '#crX'); await sleep(400); if (!(await cls(p, '#splash', 'off'))) await enter(p);
  await card(p); await deux('#envyB [data-vote="s"]'); ok((await base()).envies.paul.s.length === 1, '👍 d\'escale annulé');
  /* changer d'avis tout de suite : 👍 puis le bouton voisin, au doigt */
  await sleep(600); const vote = async v => { const b = await p.$eval('#envyB [data-vote="' + v + '"]', e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }); await p.mouse.click(b.x, b.y); await sleep(150); };
  await vote('s'); await vote('s'); await vote('r'); const d = (await base()).envies.paul; ok(d.r.length === 1 && !d.s.length, '👎 juste après le 👍 ignoré : ' + JSON.stringify(d));
  return p;
});


/* ---------- repères à bord (#275) ---------- */
const marques = p => p.$$eval('#dayBar .dseg.auj', a => a.map(e => e.dataset.d));
const ouvreCarte = async p => { if (!(await cls(p, '#splash', 'off'))) await enter(p); };
const jour = async (p, d) => { await p.$eval('#dayBar [data-d="' + d + '"]', e => e.click()); await sleep(700); };
T('E2750', 'À bord : le jour réel marqué et retrouvé d\'un toucher, milles avec leur unité, « Nuit » ouvre la fiche (#275)', async () => {
  const p = await page(); await faireDate(p, '2027-08-24T10:00:00'); await open(p, { me: 'paul', db: { crew: CREW } }); await ouvreCarte(p);
  await jour(p, 'jeu'); ok((await marques(p)).join() === 'mar', 'jour réel non marqué : ' + await marques(p));
  ok(/aujourd'hui/.test(await p.$eval('#dayBar [data-d="mar"]', e => e.getAttribute('aria-label'))), 'marque non lue à voix haute');
  ok(!(await has(p, '#cards .aujb')), '« Aujourd\'hui » sur un autre jour');
  ok(/\d(,\d)?MN$/.test(await txt(p, '#dayBar [data-d="jeu"] small')), 'milles sans unité : ' + await txt(p, '#dayBar [data-d="jeu"] small'));
  ok(await p.$$eval('#dayBar .dseg small', a => a.every(e => e.getBoundingClientRect().width <= e.parentElement.getBoundingClientRect().width)), 'unité qui dépasse');
  await p.click('#cards .aujr'); await sleep(700);
  ok(await cls(p, '#dayBar [data-d="mar"]', 'on') && await has(p, '#cards .ovc .aujb') && !(await has(p, '#cards .aujr')), 'retour à aujourd\'hui raté');
  await p.click('#cards .nuitb'); await sleep(800); ok(await cls(p, '#sheet', 'on') && /Kioni/.test(await txt(p, '#sheet h2')), '« Nuit » n\'ouvre pas la fiche');
  await shot(p, 'E2750');
  /* le matin du départ, le soir du retour, avant et après : aucun jour marqué */
  for (const d of ['2027-08-21T09:00:00', '2027-08-28T22:00:00', '2027-05-24T10:00:00', '2027-09-24T10:00:00']) {
    const q = await page(); await faireDate(q, d); await open(q, { me: 'paul', db: { crew: CREW } }); await ouvreCarte(q); await jour(q, 'lun');
    ok(!(await marques(q)).length && !(await has(q, '#cards .aujr, #cards .aujb')), d + ' : jour marqué hors croisière'); await q.ctx.close();
  }
  return p;
});
/* un autre téléphone (le skipper) écrit : on change la base, l'appli la relit */
const skipperEcrit = (p, maj) => p.evaluate(maj => { const db = JSON.parse(localStorage.getItem('ion27db:demo')); for (const [c, id, v] of maj) { db[c] = db[c] || {}; db[c][id] = { ...db[c][id], ...v, maj: Date.now() }; }
  localStorage.setItem('ion27db:demo', JSON.stringify(db)); dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })); }, maj);
T('E2751', 'Programme modifié : signalé sur l\'accueil et sur le jour, « OK, vu » tient, rien à la première visite (#275)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW, days: { dim: { t: 'Déjà là', maj: Date.now() - 3600e3 } } } });
  ok(!(await has(p, '#majH button')), 'signalé à la première visite');
  const haut = () => p.$$eval('.sbt > button', a => a.map(e => Math.round(e.getBoundingClientRect().top)).join());
  const avant = await haut();
  await skipperEcrit(p, [['days', 'mar', { t: 'Mardi changé' }]]); await sleep(900);
  ok(/Programme modifié \S+ \d+ h/.test(await txt(p, '#majH')), 'accueil : ' + await txt(p, '#majH'));
  ok(await haut() === avant, 'les boutons de l\'accueil ont bougé');
  await p.click('#majH button'); await sleep(900);
  ok(await cls(p, '#dayBar [data-d="mar"]', 'on') && /Programme modifié/.test(await txt(p, '#cards .majl')), 'le jour concerné ne le dit pas');
  await shot(p, 'E2751');
  await p.click('#cards [data-majok]'); await sleep(500); ok(!(await has(p, '#cards .majl')) && !(await has(p, '#majH button')), '« OK, vu » sans effet');
  await p.reload({ waitUntil: 'load' }); await sleep(1500); ok(!(await has(p, '#majH button')), 'revenu après rechargement');
  /* un spot d'origine supprimé, sans que sa journée soit réécrite : le bon jour */
  await skipperEcrit(p, [['prog', 'atokos', { _del: true }]]); await sleep(900);
  await p.click('#majH button'); await sleep(900); ok(await cls(p, '#dayBar [data-d="mar"]', 'on') && await has(p, '#cards .majl'), 'spot supprimé : mauvais jour');
  await p.click('#cards [data-majok]'); await sleep(400);
  /* très petit écran, message du skipper et pastille : les boutons restent à l'écran */
  await open(p, { me: 'paul', query: '?local&phase=trip', db: { crew: CREW, news: { n: { t: 'Rendez-vous au ponton à 14 h, apportez vos passeports et de la crème solaire.', at: Date.now() - 1000 } } } });
  await p.setViewport({ width: 360, height: 560, isMobile: true, hasTouch: true });
  await skipperEcrit(p, [['days', 'mar', { t: 'Mardi' }]]); await sleep(900);
  if (await cls(p, '#splash', 'off')) { await p.$eval('[data-home]', e => e.click()); await sleep(900); }
  ok(await vis(p, '#majH button') && await p.$eval('#goCrew', e => e.getBoundingClientRect().bottom <= innerHeight), '360 × 560 : « Espace équipage » hors de l\'écran');
  await p.setViewport(MOB); await open(p, { me: 'paul', db: { crew: CREW } });
  /* un spot de l'option longue supprimé : sa journée est retrouvée */
  await skipperEcrit(p, [['prog', 'pk', { _del: true }]]); await sleep(900);
  ok((await p.$eval('#majH button', e => e.dataset.majjour)) === 'ven', 'option longue : ' + await p.$eval('#majH button', e => e.dataset.majjour));
  return p;
});
T('E2752', 'Skipper : date posée seulement sur un vrai changement, rien de signalé sur son téléphone, « Revenir » (#275)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await ouvreCarte(p);
  await jour(p, 'lun');
  const enregistre = async change => { await p.$eval('#cards [data-eday="lun"]', e => e.click()); await sleep(500);
    if (change) await p.$eval('#dayF [name="t"]', e => e.value = 'Lundi changé');
    await p.$eval('#dayF', f => f.requestSubmit()); await sleep(900); };
  /* « Enregistrer » chaque journée sans rien toucher : rien de daté, aucune escale déplacée */
  for (const d of ['sam', 'dim', 'mar', 'mer', 'jeu', 'ven', 's28']) {
    await jour(p, d); await p.$eval('#cards [data-eday="' + d + '"]', e => e.click()); await sleep(400);
    await p.$eval('#dayF', f => f.requestSubmit()); await sleep(900);
    const db = await DB(p); const dates = Object.values(db.days || {}).concat(Object.values(db.prog || {})).filter(x => x.maj);
    ok(!dates.length && !Object.values(db.prog || {}).some(x => x.day), d + ' : enregistrer sans rien toucher a changé quelque chose : ' + JSON.stringify(db.prog));
  }
  await jour(p, 'lun');
  await enregistre(false); ok(!(await DB(p)).days.lun.maj, 'date posée sans changement');
  await enregistre(true); ok((await DB(p)).days.lun.maj > 0, 'changement non daté');
  ok(!(await has(p, '#cards .majl')) && !(await has(p, '#majH button')), 'le skipper voit ses propres changements');
  await p.$eval('#cards [data-eday="lun"]', e => e.click()); await sleep(500);
  await p.$eval('#dayF [data-a="dreset"]', e => e.click()); await sleep(900);
  const d = (await DB(p)).days.lun; ok(d && d.maj > 0 && !d.t && !d.seq && !d.horaires, 'retour à l\'origine non daté : ' + JSON.stringify(d));
  await p.$eval('#cards [data-eday="lun"]', e => e.click()); await sleep(500);
  ok(!(await has(p, '#dayF [data-a="dreset"]')), '« Revenir » proposé sur une journée d\'origine');
  return p;
});
T('E2753', 'Visiteur : mêmes repères, signalement à la visite suivante, rien de privé (#275)', async () => {
  const p = await page(); await faireDate(p, '2027-08-24T10:00:00');
  const pub = days => p.evaluate(days => localStorage.setItem('ion27:pub:vitrine-essai', JSON.stringify({ prog: {}, days, ideas: [], at: Date.now() })), days);
  await open(p, { hash: 'v=vitrine-essai' }); await pub({}); await p.reload({ waitUntil: 'load' }); await sleep(1500);
  ok(!(await has(p, '#majH button')), 'signalé à la première visite');
  await pub({ mar: { t: 'Changé', maj: Date.parse('2027-08-24T08:00:00') } }); await p.reload({ waitUntil: 'load' }); await sleep(1500);
  ok(/Programme modifié mardi 8 h/.test(await txt(p, '#majH')), 'visiteur : ' + await txt(p, '#majH'));
  await p.click('#majH button'); await sleep(900); ok((await marques(p)).join() === 'mar' && await has(p, '#cards .majl') && await has(p, '#cards .nuitb'), 'repères absents chez le visiteur');
  return p;
});

/* Trajets qui suivent les étapes (#465). Lu à l'écran : traits en couleur vive du jour choisi, et milles de la barre. */
const traits = p => p.$$eval('#rtG .seg', l => l.filter(g => !g.classList.contains('dim')).map(g => g.dataset.s).join());
const milles = (p, d) => p.$eval('#dayBar [data-d="' + d + '"] small', e => e.innerText.replace(/\s/g, ''));
/* toucher le jour déjà choisi reviendrait à la semaine */
const choisit = async (p, d) => { if (!(await has(p, '#dayBar .on[data-d="' + d + '"]'))) await jour(p, d); };
const journeeOuverte = async (p, d) => { await choisit(p, d); await p.$eval('#cards [data-eday="' + d + '"]', e => e.click()); await sleep(500); };
const etape = async (p, nom, a) => { const i = await p.$$eval('#dayF .seqL b', (l, nom) => l.findIndex(e => e.textContent.includes(nom)), nom); ok(i >= 0, nom + ' absent de la journée'); await p.$eval('#dayF .seqL > div:nth-child(' + (i + 1) + ') [data-a="' + a + '"]', e => e.click()); await sleep(200); };
const enregistreJour = async p => { await p.$eval('#dayF', f => f.requestSubmit()); await sleep(900); };
T('E465', 'Fiche de la base supprimée autrefois : elle reste, et le trajet suit étape retirée, ordre et nuit changés (#465)', async () => {
  const p = await page(), usp = { type: 'nuit', name: 'Crique neuve', short: 'Crique neuve', la: 38.6625, lo: 20.763, day: 'dim', when: '' };
  await open(p, { sk: true, me: 'fran', db: { crew: CREW, prog: { ligia: { _del: true }, usp }, days: { dim: { seq: ['skorpios', 'grotte', 'abelike', 'usp'] } } } }); await ouvreCarte(p);
  await choisit(p, 'dim'); ok(await traits(p) === 'dim1,dim2,dim3,dim~abelike~usp', 'départ : ' + await traits(p)); const m0 = await milles(p, 'dim');
  await journeeOuverte(p, 'dim'); await etape(p, 'Abelike', 'rm'); await enregistreJour(p);
  await choisit(p, 'dim'); ok(await traits(p) === 'dim1,dim2,dim~grotte~usp', 'étape retirée : ' + await traits(p)); const m1 = await milles(p, 'dim'); ok(m1 !== m0, 'milles inchangés : ' + m1);
  await choisit(p, 'lun'); ok(/^lun2,lun~usp~kalamos$/.test(await traits(p)), 'lundi ne part pas de la nuit de dimanche : ' + await traits(p));
  await journeeOuverte(p, 'dim'); await etape(p, 'Skorpios', 'dn'); await enregistreJour(p);
  await choisit(p, 'dim'); ok(await traits(p) === 'dim~ligia~grotte,dim~grotte~skorpios,dim~skorpios~usp', 'ordre changé : ' + await traits(p)); ok(await milles(p, 'dim') !== m1, 'milles inchangés après l\'ordre'); await shot(p, 'E465');
  /* la nuit de lundi passe de Port Leone à Kalamos : mardi part de Kalamos */
  await journeeOuverte(p, 'lun'); await etape(p, 'Port Leone, Kalamos', 'rm'); await enregistreJour(p);
  await choisit(p, 'mar'); ok((await traits(p)).includes('mar~kalamos~kastos'), 'mardi ne part pas de la nouvelle nuit : ' + await traits(p));
  /* la base : au programme du vendredi, pas dans « Écartés », et sa fiche ne propose plus de la supprimer */
  await choisit(p, 'ven'); ok(await traits(p) === 'ven1,ven2', 'retour à la base : ' + await traits(p));
  await marqueur(p, 'ligia'); await sleep(700); await p.$eval('#shB [data-edit="ligia"]', e => e.click()); await sleep(500);
  ok(await has(p, '#edF') && !(await has(p, '#edF [data-a="del"]')) && /ne se supprime pas/.test(await txt(p, '#edF')), 'la base peut encore être supprimée'); ok(/Pour partir d'ailleurs, change son nom et déplace-la/.test(await txt(p, '#edF')), 'rien ne dit comment changer de départ'); await p.$eval('#edF [data-a="cancel"]', e => e.click()); await sleep(400);
  return p;
});

/* ---------- ouverture de secours (#466) ---------- la panne est provoquée, jamais réelle : une ligne qui plante est ajoutée
   à la page, à un endroit de la 3.0. En vrai : _source/v3/tot/secours.js. */
const PANNE = 'throw new Error("panne d\'essai");';
async function panne(p, avant, js = PANNE) {
  const html = fs.readFileSync('index.html', 'utf8'); ok(html.split(avant).length === 2, 'endroit introuvable ou en double : ' + avant); p.charges = 0; await p.setBypassServiceWorker(true); /* sinon la copie hors ligne répondrait à la place */
  p.removeAllListeners('request');
  p.on('request', r => { const u = r.url(); if (/\/index\.html/.test(u)) { p.charges++; return r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: html.replace(avant, () => js + avant) }); } if (u.startsWith(BASE)) return r.continue(); r.abort(); });
}
/* seule la panne provoquée est attendue : toute autre erreur fait échouer l'essai */
const sansPanne = p => { const n = p.errs.length; p.errs = p.errs.filter(e => !/panne d'essai/.test(e)); return n - p.errs.length; };
async function enSecours(p, ou) {
  ok(sansPanne(p) > 0, ou + ' : la panne n\'a pas eu lieu'); ok(!p.errs.length, ou + ' : ' + p.errs.join(' | ')); ok(await vis(p, '#goB'), ou + ' : pas d\'accueil');
  ok(!(await has(p, '#goVoy')) && !(await cls(p, 'html', 'second')), ou + ' : « Mes voyages » proposé, ou un second voyage à moitié ouvert'); ok(/Mes voyages.* manque/.test(await txt(p, '#toast')), ou + ' : rien ne dit ce qui manque : ' + await txt(p, '#toast'));
  await enter(p); ok((await p.$$('#cards .card')).length > 3, ou + ' : programme absent'); ok((await p.$$('#dayBar [data-d="mar"]')).length === 1, ou + ' : jours absents ou en double');
}
T('E4660', 'Panne au démarrage de la 3.0, à cinq endroits : la croisière s\'ouvre quand même, sans « Mes voyages », et garde le prénom (#466)', async () => {
  let p;
  for (const [ou, avant] of [['choix du voyage', 'let CO=null,COID="";'], ['premier fichier', '\n/*@fin-v3*/'], ['second voyage', 'const coFitPts=fitPts'], ['historique', 'const hiSupp=suppBrancher;'], ['liste des voyages', '\nvyDemarre();\n']]) {
    p = await page(); await panne(p, avant); await open(p, { me: 'paul', db: { crew: CREW }, wait: 4500 });
    await enSecours(p, ou); ok(await p.evaluate(() => localStorage.getItem('ion27:me:demo')) === 'paul', ou + ' : prénom perdu');
  }
  await shot(p, 'E4660'); return p;
});
T('E4661', 'Un second voyage qui plante : l\'appli revient à la croisière, et la panne ne revient pas à l\'ouverture d\'après, où « Mes voyages » est là (#466)', async () => {
  const K2 = 'secondvoyageinvente1', p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  await p.evaluate(k => { localStorage.setItem('ion27:voys', JSON.stringify([{ q: 'w', k, f: null }])); localStorage.setItem('ion27:ici', 'w:' + k); sessionStorage.clear(); }, K2);
  await panne(p, 'const coFitPts=fitPts', 'if(CO)' + PANNE);
  await p.goto('about:blank'); await p.goto(BASE + '/index.html?local', { waitUntil: 'load' }); await sleep(4500); await enSecours(p, 'choix gardé');
  const etat = () => p.evaluate(() => [localStorage.getItem('ion27:ici'), sessionStorage.getItem('ion27:secours'), JSON.parse(localStorage.getItem('ion27:voys')).length, localStorage.getItem('ion27:k')].join());
  ok(await etat() === ',,1,demo', 'notes du téléphone : ' + await etat());
  await p.reload({ waitUntil: 'load' }); await sleep(2000); ok(sansPanne(p) === 0 && await has(p, '#goVoy'), 'la panne revient, ou « Mes voyages » manque encore');
  /* le lien du second voyage, écrit comme aujourd'hui puis à l'ancienne : jamais la croisière sur les données d'un autre */
  for (const h of ['#w=trips/' + K2, '#k=' + K2]) { await p.goto('about:blank'); await p.goto(BASE + '/index.html?local' + h, { waitUntil: 'load' }); await sleep(4500); await enSecours(p, h);
    ok(!(await p.evaluate(() => location.hash)).includes(K2) && await etat() === ',,1,demo', h + ' : ' + await etat()); }
  return p;
});
T('E4662', 'Panne hors ligne, et téléphone qui refuse de rien garder : l\'appli s\'ouvre, sans recharger en boucle (#466)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW }, wait: 4000 }); await p.reload({ waitUntil: 'load' }); await sleep(2500);
  /* la page vient de la copie hors ligne : la panne passe par un écouteur que seule la 3.0 pose */
  await p.evaluateOnNewDocument(() => { const f = EventTarget.prototype.addEventListener; EventTarget.prototype.addEventListener = function (t, g, ...a) { if (t === 'hashchange' && /voyLienId/.test(String(g))) throw new Error("panne d'essai"); return f.call(this, t, g, ...a); }; });
  await p.setOfflineMode(true); await p.reload({ waitUntil: 'load' }).catch(() => {}); await sleep(4500); p.errs = p.errs.filter(e => !/Failed to load|net::|fetch/i.test(e)); await enSecours(p, 'hors ligne'); await p.setOfflineMode(false);
  const q = await page(); await panne(q, '\nvyDemarre();\n'); await q.evaluateOnNewDocument(() => { for (const f of ['getItem', 'setItem', 'removeItem']) Storage.prototype[f] = () => { throw new Error('refusé'); }; });
  await q.goto(BASE + '/index.html?local#k=demo', { waitUntil: 'load' }); await sleep(4500); ok(q.charges === 1, 'rechargée ' + q.charges + ' fois'); await enSecours(q, 'rien gardé');
  /* données du site bloquées par le navigateur : le mot « sessionStorage » lève déjà l'erreur. Appli saine, panne, puis fichier qui ne se lit pas */
  for (const [ou, js] of [['saine', ''], ['panne', PANNE], ['illisible', '\nlet x=;']]) {
    const b = await page(); await panne(b, ou === 'illisible' ? '\n/*@fin-v3*/' : '\nvyDemarre();\n', js);
    await b.evaluateOnNewDocument(() => { for (const n of ['localStorage', 'sessionStorage']) Object.defineProperty(window, n, { get() { throw new DOMException('refusé', 'SecurityError'); } }); });
    await b.goto(BASE + '/index.html?local#k=demo', { waitUntil: 'load' }); await sleep(4500); ok(b.charges === 1, 'bloqué, ' + ou + ' : ' + b.charges + ' chargements');
    b.errs = b.errs.filter(e => !/Unexpected token/.test(e)); if (ou === 'panne') { await enSecours(b, 'bloqué'); continue; }
    ok(!b.errs.length && await vis(b, '#goB') && (await has(b, '#goVoy')) === (ou === 'saine'), 'bloqué, ' + ou + ' : ' + b.errs.join(' | ')); await enter(b); ok((await b.$$('#cards .card')).length > 3, 'bloqué, ' + ou + ' : programme absent'); }
  return p;
});
T('E4663', 'Ouverture de secours chez le skipper ; une panne de l\'appli elle-même ne recharge qu\'une fois (#466)', async () => {
  const p = await page(); await panne(p, '\nvyDemarre();\n'); await open(p, { sk: true, me: 'fran', db: { crew: CREW }, wait: 4500 }); await enSecours(p, 'skipper'); ok(await cls(p, 'html', 'isSk'), 'plus skipper');
  const q = await page(); await panne(q, '/*@demo*/'); await open(q, { me: 'paul', wait: 3000 }); ok(sansPanne(q) >= 2 && q.charges <= 4, 'chargée ' + q.charges + ' fois'); return p;
});
T('E4664', 'Un fichier de la 3.0 qui ne se lit pas (faute d\'écriture, nom en double) : l\'appli s\'ouvre après un seul rechargement ; dans l\'appli elle-même, pas de boucle non plus (#466)', async () => {
  let p; const vers = async (avant, js) => { p = await page(); await panne(p, avant, js); await p.evaluateOnNewDocument(() => { try { if (location.host) localStorage.setItem('ion27:me:demo', 'paul'); } catch (_) { /* page vide */ } }); await p.goto(BASE + '/index.html?local#k=demo', { waitUntil: 'load' }); await sleep(4500); };
  const lu = () => { const n = p.errs.length; p.errs = p.errs.filter(e => !/Unexpected token|already been declared/.test(e)); return n - p.errs.length; };
  for (const js of ['let x=;', 'let STOPS0=1;']) { await vers('\n/*@fin-v3*/', '\n' + js); ok(lu() === 2 && p.charges === 2, js + ' : ' + p.charges + ' chargements'); ok(!p.errs.length, p.errs.join(' | ')); ok(await vis(p, '#goB') && !(await has(p, '#goVoy')) && /manque/.test(await txt(p, '#toast')), js + ' : pas ouverte'); await enter(p); ok((await p.$$('#cards .card')).length > 3, js + ' : programme absent'); }
  await vers('/*@demo*/', 'let x=;'); ok(lu() === 3 && p.charges === 2, 'appli illisible : ' + p.charges + ' chargements'); return p;
});
T('E4665', 'Panne et croisière rangée en historique : rien ne s\'ouvre en écriture, l\'écran le dit et propose de réessayer ; un visiteur garde sa vue, sans parler de « Mes voyages » (#466)', async () => {
  { const src = fs.readFileSync('_source/v3/voyage-histoire.js', 'utf8'), sec = fs.readFileSync('_source/v3/tot/secours.js', 'utf8'); /* la même note des deux côtés */
    ok(src.includes('function hiNom(v){return"ion27:hist:"+v}') && src.includes('hiVoy=()=>tripPath(TK,!!window.RECETTE)') && sec.includes('"ion27:hist:"+(window.RECETTE?"rec_":"")+k'), 'note d\'historique'); }
  for (const note of ['1', 'mien', 'vide']) {
    const p = await page(); await open(p, { sk: note === 'mien', me: 'fran', db: { crew: CREW } }); await p.evaluate(v => localStorage.setItem('ion27:hist:demo', v), note);
    await panne(p, 'const hiSupp=suppBrancher;'); /* avant que la base d'essai, où rien n'est rangé, ne retire la note */
    await p.reload({ waitUntil: 'load' }); await sleep(2500); ok(sansPanne(p) === 1 && /rangée en historique/.test(await txt(p, '#hiA')) && !(await p.$$('#cards .card')).length, note + ' : la croisière s\'est ouverte'); ok(await cls(p, 'html', 'hiF'), note + ' : « Urgences » visible mais mort');
    const n = p.charges; await p.$eval('#hiA button', e => e.click()); await sleep(2500); ok(p.charges === n + 2 && sansPanne(p) === 1, note + ' : « Réessayer » sans effet'); if (note === 'mien') await shot(p, 'E4665'); }
  const v = await page(); await panne(v, '\nvyDemarre();\n'); await open(v, { hash: 'v=vitrine', wait: 4500 }); ok(sansPanne(v) > 0 && !v.errs.length && await vis(v, '#goB'), 'visiteur : ' + v.errs.join(' | '));
  ok(/n'a pas pu s'ouvrir\. Ferme/.test(await txt(v, '#toast')), 'visiteur : ' + await txt(v, '#toast')); return v;
});
T('E4650', 'Nuit du premier samedi changée : le dimanche part de là ; enregistrer sans rien toucher ne change aucun trait (#465)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await ouvreCarte(p);
  const tout = () => p.$$eval('#rtG .seg', l => l.map(g => g.dataset.s).join()), av = await tout();
  await journeeOuverte(p, 'sam'); await enregistreJour(p); ok(await tout() === av, 'traits changés sans rien toucher : ' + await tout());
  await journeeOuverte(p, 'sam'); await p.select('#addSel', 'skorpios'); await p.$eval('#dayF [data-a="seqAdd"]', e => e.click()); await sleep(200); await enregistreJour(p);
  /* la base gardée devant : on dort quand même à la dernière escale */
  await choisit(p, 'sam'); ok(await traits(p) === 'sam~ligia~skorpios', 'samedi, base gardée : ' + await traits(p)); await choisit(p, 'dim'); ok(!(await traits(p)).includes('dim1'), 'base gardée le samedi : dimanche en repart ' + await traits(p));
  await journeeOuverte(p, 'sam'); await etape(p, 'Ligia', 'rm'); await enregistreJour(p);
  await choisit(p, 'sam'); ok(await traits(p) === 'sam~ligia~skorpios', 'samedi : ' + await traits(p)); ok(/MN/.test(await milles(p, 'sam')), 'milles du samedi : ' + await milles(p, 'sam'));
  await choisit(p, 'dim'); ok((await traits(p)).includes('dim2'), 'dimanche : ' + await traits(p)); ok(!(await traits(p)).includes('dim1'), 'dimanche part encore de la base : ' + await traits(p));
  /* base retirée du vendredi puis remise : le samedi garde ses étapes */
  await journeeOuverte(p, 'sam'); await p.$eval('#dayF [data-a="dreset"]', e => e.click()); await sleep(900);
  await journeeOuverte(p, 'ven'); await etape(p, 'Ligia', 'rm'); await enregistreJour(p);
  await journeeOuverte(p, 'ven'); await p.select('#addSel', 'ligia'); await p.$eval('#dayF [data-a="seqAdd"]', e => e.click()); await sleep(200); await enregistreJour(p);
  await choisit(p, 'ven'); ok((await traits(p)).endsWith('ven2'), 'vendredi ne revient pas à la base : ' + await traits(p));
  const db = await DB(p); ok(!db.days.sam.seq, 'samedi perd la base : ' + JSON.stringify(db.days.sam)); ok(db.days.ven.seq.includes('ligia'), 'base pas remise au vendredi');
  return p;
});

/* « Ce qui sert » (#238) : des semaines closes, comptées depuis aujourd'hui, et un skipper relié par Google. */
const USR = require('../usage-regles.js');
const usSemaines = () => Object.fromEntries(USR.aLire(Date.now()).slice(-4).map((s, i) => [s, { ouverte: 9 + i, v2: 4, journee: 3, escale: 2, sac: 1 }]));
async function ceQuiSert(p, db) {
  await open(p, { sk: true, me: 'fran', db }); await skmenu(p);
  if (await has(p, '#crB [data-a="skGoogle"]')) { await p.$eval('#crB [data-a="skGoogle"]', e => e.click()); await sleep(900); }
  await p.$eval('#crB [data-a="usEcran"]', e => e.click()); await sleep(900);
}
const usTap = async (p, sel) => { await p.$eval('#usB ' + sel, e => e.click()); await sleep(400); };
T('E238', 'Skipper : « Ce qui sert », quatre chapitres, détail, retour, sans prénom ni débordement (#238)', async () => {
  const p = await page(); await ceQuiSert(p, { crew: CREW, usage: usSemaines() });
  ok(await cls(p, '#usP', 'on'), 'écran non ouvert'); ok(/téléphones ont ouvert l’appli/.test(await txt(p, '#usB')), 'résumé : ' + await txt(p, '#usB'));
  for (const v of ['resume', 'fonctions', 'equipage', 'jeu']) { await usTap(p, '.usn a[href="#' + v + '"]'); const t = await txt(p, '#usB');
    ok(!/\d\s?%|Paul|Fran/.test(t), v + ' : prénom ou pourcentage : ' + t); await noOverflow(p, v); await shot(p, 'us-' + v); }
  await usTap(p, '.usn a[href="#resume"]'); ok(await p.$eval('#usB .chiffre b', e => e.offsetHeight < 80 && e.scrollWidth <= e.clientWidth + 1), 'nombre à deux chiffres coupé en deux lignes');
  await usTap(p, '.usn a[href="#fonctions"]'); await usTap(p, 'a[href="#f-escale"]'); ok(/Ce qui est compté/.test(await txt(p, '#usB')), 'détail absent'); await shot(p, 'us-detail');
  await p.goBack(); await sleep(600); ok(await cls(p, '#usP', 'on') && /Urgences et Sécurité ne sont pas comptées/.test(await txt(p, '#usB')), '« retour » ne revient pas à la liste');
  await p.goBack(); await sleep(600); ok(!(await cls(p, '#usP', 'on')) && await cls(p, '#crewP', 'on'), '« retour » ne ferme pas l’écran');
  await p.setViewport({ width: 360, height: 740, isMobile: true, hasTouch: true }); await p.$eval('#crB [data-a="usEcran"]', e => e.click()); await sleep(600); await noOverflow(p, '360 px');
  return p;
});
T('E2381', '« Ce qui sert » : rien pour un équipier ; sans réseau, les mêmes chiffres ; refus sans faux zéros (#238)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW, usage: usSemaines() } }); await crew(p, 'crew');
  ok(!(await has(p, '#crB [data-a="usEcran"]')), 'bouton visible pour un équipier');
  await ceQuiSert(p, { crew: CREW, usage: usSemaines() }); const avant = await txt(p, '#usB');
  await p.$eval('#usX', e => e.click()); await sleep(400);
  await p.evaluate(() => Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true }));
  await p.$eval('#crB [data-a="usEcran"]', e => e.click()); await sleep(600); ok((await txt(p, '#usB')) === avant, 'hors ligne : chiffres différents');
  await p.evaluate(() => { delete navigator.onLine; localStorage.setItem('ion27:deny', '1'); Object.keys(localStorage).filter(k => k.includes('usclos')).forEach(k => localStorage.removeItem(k)); });
  await p.$eval('#usX', e => e.click()); await sleep(400); await p.$eval('#crB [data-a="usEcran"]', e => e.click()); await sleep(900);
  const t = await txt(p, '#usB'); ok(/La base refuse/.test(t) && !/ont ouvert l’appli|Aucune semaine/.test(t) && !(await has(p, '#usB [data-usx]')), 'refus : ' + t);
  return p;
});
T('E2382', '« Ce qui sert » sans aucune semaine : dit, puis exemple marqué comme inventé, jamais gardé (#238)', async () => {
  const p = await page(); await ceQuiSert(p, { crew: CREW });
  ok(/Aucune semaine close/.test(await txt(p, '#usB')), 'état vide : ' + await txt(p, '#usB'));
  await usTap(p, '[data-usx]'); const t = await txt(p, '#usB'); ok(/Exemple : chiffres inventés/.test(t) && /ont ouvert l’appli/.test(t), 'exemple : ' + t); await shot(p, 'us-exemple');
  await usTap(p, '[data-usx]'); ok(/Aucune semaine close/.test(await txt(p, '#usB')), 'exemple resté');
  ok(!(await p.evaluate(() => Object.entries(localStorage).some(([k, v]) => k.includes('usclos') && /ouverte/.test(v)))), 'exemple gardé sur le téléphone');
  return p;
});
T('E2990', 'Photos du bateau : le skipper change et remet, légende et crédit suivent, hors ligne dit « pas encore envoyée » ; l\'équipage voit sans bouton (#299)', async () => {
  const p = await page(NARROW); await open(p, { me: 'fran', sk: true, db: { ...DBE(), crew: CREW } }); await enter(p);
  const bateau = async q => { await hors(q, '#infoB'); await sleep(700); await q.$eval('#itabs [data-t="bateau"]', e => e.click()); await sleep(500); };
  const lire = q => q.evaluate(() => { const i = document.querySelector('#boatGal img'), f = i.closest('figure'); return { src: i.getAttribute('src').slice(0, 30), mot: f.querySelector('figcaption').textContent, cred: f.dataset.cred || '', aide: document.getElementById('boatAide').textContent, alt: i.alt }; });
  const ouvre = async q => { await q.$eval('#boatGal img', e => e.click()); await sleep(500); };
  const choisir = async (w, h) => { const b64 = await p.evaluate((w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); for (let i = 0; i < 3000; i++) { x.fillStyle = 'hsl(' + (i * 47 % 360) + ',70%,50%)'; x.fillRect((i * 137) % w, (i * 71) % h, 90, 60); } return c.toDataURL('image/jpeg', 0.95).split(',')[1]; }, w, h);
    fs.mkdirSync(SHOTS, { recursive: true }); const f = SHOTS + '/bateau-' + w + 'x' + h + '.jpg'; fs.writeFileSync(f, Buffer.from(b64, 'base64'));
    const [fc] = await Promise.all([p.waitForFileChooser(), p.click('#vzV [data-v="ch"]')]); await fc.accept([f]); await sleep(1500); };
  const base = () => p.evaluate(() => (JSON.parse(localStorage.getItem('ion27db:demo')).boat || {})['photo-boatExt']);
  await bateau(p); const origine = await lire(p); await ouvre(p);
  ok(await has(p, '#vzV [data-v="ch"]') && !await has(p, '#vzV [data-v="or"]'), 'skipper : « Changer » seul');
  /* le plan ne se change pas */
  await p.click('#vzV [data-v="x"]'); await p.$eval('#boatGal .plan img', e => e.click()); await sleep(600); ok(!await has(p, '#vzV [data-v="ch"]'), 'plan modifiable'); await p.click('#vzV [data-v="x"]'); await sleep(300); await ouvre(p);
  /* renoncer n'écrit rien */
  await choisir(2400, 1600); ok(await has(p, '#vzMot') && !await has(p, '#vzV .vzhaut'), 'aperçu absent'); await shot(p, 'E2990-apercu');
  await p.click('#vzV [data-v="non"]'); await sleep(300); ok(!await base() && await has(p, '#vzV [data-v="ch"]'), 'annuler a écrit');
  await choisir(2400, 1600); await p.$eval('#vzMot', e => { e.value = 'Vu cet été'; }); await p.click('#vzV [data-v="ok"]'); await sleep(900);
  ok(await txt(p, '#toast') === 'Photo enregistrée, envoi en cours', 'message d\'envoi : ' + await txt(p, '#toast'));
  const d = await base(); const dim = await p.evaluate(s => new Promise(r => { const i = new Image(); i.onload = () => r([i.width, i.height]); i.src = s; }), d.img);
  ok(d.img.startsWith('data:image/jpeg;base64,') && d.img.length <= 340000 && dim[0] > 900 && dim[0] <= 1600 && d.mot === 'Vu cet été', 'enregistré : ' + d.img.length + ' ' + dim);
  let v = await lire(p); ok(v.src.startsWith('data:image/jpeg') && v.mot === 'Vu cet été' && v.cred === 'Photo : équipage' && /et de l'équipage/.test(v.aide), 'bande : ' + JSON.stringify(v));
  ok(/équipage/.test(await txt(p, '#vzV small')) && await has(p, '#vzV [data-v="or"]'), 'en grand : ' + await txt(p, '#vzV')); await noOverflow(p, 'Photo du bateau'); await shot(p, 'E2990-grand');
  /* une photo en hauteur n'est plus coupée dans la bande (#302) : sa case prend sa forme, sans avertissement */
  await choisir(1200, 1800); ok(!await has(p, '#vzV .vzhaut'), 'avertissement devenu faux'); await p.click('#vzV [data-v="ok"]'); await sleep(900);
  ok(await p.$eval('#boatGal figure', f => f.classList.contains('haut') && getComputedStyle(f.querySelector('img')).objectFit === 'contain'), 'photo du skipper en hauteur coupée dans la bande');
  /* sans réseau : remettre l'origine ne passe pas pour envoyé */
  await p.setOfflineMode(true); await p.click('#vzV [data-v="or"]'); await sleep(700);
  v = await lire(p); ok(v.src === origine.src && v.mot === origine.mot + ' · pas encore envoyée' && v.alt === origine.alt && !v.cred, 'remise hors ligne : ' + JSON.stringify(v));
  await p.setOfflineMode(false); await sleep(900); v = await lire(p); ok(v.mot === origine.mot && v.aide === origine.aide && (await base()).img === '', 'au retour du réseau : ' + JSON.stringify(v));
  /* en ligne, remettre dit aussi que l'envoi est en cours */
  await choisir(1600, 1200); await p.click('#vzV [data-v="ok"]'); await sleep(900); await p.click('#vzV [data-v="or"]'); await sleep(700);
  ok(await txt(p, '#toast') === 'Photo d\'origine remise, envoi en cours', 'message de remise : ' + await txt(p, '#toast'));
  ok(await p.$eval('#boatGal figure', f => !f.classList.contains('haut')), 'case restée en hauteur après « Remettre »');
  p.errs = p.errs.filter(e => !/Failed to load|net::|fetch/i.test(e));
  /* refus de la base : l'ancienne reste, avec un message */
  await p.evaluate(() => localStorage.setItem('ion27:deny', 'apres')); await choisir(1600, 1200); await p.click('#vzV [data-v="ok"]'); await sleep(1200);
  v = await lire(p); ok(v.src === origine.src && /Échec/.test(await txt(p, '#toast')), 'refus : ' + JSON.stringify(v) + await txt(p, '#toast'));
  await p.evaluate(() => localStorage.removeItem('ion27:deny'));
  /* une photo très détaillée descend juste sous 340 000 caractères, pas sous le réglage des idées (240 000) */
  const bruit = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 1600; c.height = 1067; const x = c.getContext('2d'); x.fillStyle = '#777'; x.fillRect(0, 0, 1600, 1067); /* bande de bruit : environ 320 000 caractères au premier réglage */
    const d = x.createImageData(1600, 250); let g = 7; for (let i = 0; i < d.data.length; i++) { g = (g * 48271) % 2147483647; d.data[i] = i % 4 === 3 ? 255 : g & 255; } x.putImageData(d, 0, 0); return c.toDataURL('image/png').split(',')[1]; });
  fs.writeFileSync(SHOTS + '/bruit.png', Buffer.from(bruit, 'base64'));
  const [fc] = await Promise.all([p.waitForFileChooser(), p.click('#vzV [data-v="ch"]')]); await fc.accept([SHOTS + '/bruit.png']); await sleep(2500);
  await p.click('#vzV [data-v="ok"]'); await sleep(900); const lourd = (await base()).img.length;
  ok(lourd > 240000 && lourd <= 340000, 'photo détaillée : ' + lourd);
  /* l'équipage voit la photo du skipper, sans aucun bouton ; hors ligne aussi */
  const q = await page(NARROW); await open(q, { me: 'lea', db: { ...DBE(), boat: { 'photo-boatExt': { img: d.img, mot: 'Vu cet été', at: 1 } } } }); await enter(q); await bateau(q);
  v = await lire(q); ok(v.src.startsWith('data:image/jpeg') && v.mot === 'Vu cet été', 'équipier : ' + JSON.stringify(v));
  await ouvre(q); ok(!await has(q, '#vzV .vzsk'), 'équipier : bouton visible'); ok(!q.errs.length, q.errs.join()); await q.ctx.close();
  return p;
});

/* écrit dans la base d'essai comme le ferait un autre téléphone, puis prévient la page (#361) */
const autreTel = (p, maj) => p.evaluate(maj => { const db = JSON.parse(localStorage.getItem('ion27db:demo') || '{}'); db.boat = { ...db.boat, ...maj }; localStorage.setItem('ion27db:demo', JSON.stringify(db)); dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })); }, maj);
T('E3610', 'Photos du bateau : « retour », Échap et la croix demandent avant de perdre l\'aperçu ; une photo reçue garde la place du clavier ; deux remplacements croisés (#361)', async () => {
  const p = await page(NARROW); const vu = []; let reponse = false;
  p.removeAllListeners('dialog'); p.on('dialog', d => { vu.push(d.message()); return reponse ? d.accept() : d.dismiss(); });
  await open(p, { me: 'fran', sk: true, db: { ...DBE(), crew: CREW } }); await enter(p);
  await hors(p, '#infoB'); await sleep(700); await p.$eval('#itabs [data-t="bateau"]', e => e.click()); await sleep(500);
  const ouvre = async () => { await p.$eval('#boatGal img', e => e.click()); await sleep(500); };
  const jpeg = c => p.evaluate(c => { const k = document.createElement('canvas'); k.width = 1200; k.height = 800; const x = k.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 1200, 800); return k.toDataURL('image/jpeg', 0.8); }, c);
  fs.mkdirSync(SHOTS, { recursive: true }); const f = SHOTS + '/bateau-361.jpg'; fs.writeFileSync(f, Buffer.from((await jpeg('#258')).split(',')[1], 'base64'));
  const choisir = async () => { const [fc] = await Promise.all([p.waitForFileChooser(), p.click('#vzV [data-v="ch"]')]); await fc.accept([f]); await sleep(1200); await p.$eval('#vzMot', e => { e.value = 'Ma légende'; }); };
  const base = () => p.evaluate(() => (JSON.parse(localStorage.getItem('ion27db:demo')).boat) || {});
  const apercu = () => p.$eval('#vzMot', e => e.value).catch(() => null);
  await ouvre(); await p.click('#vzV [data-v="x"]'); await sleep(300); ok(!vu.length && !await has(p, '#vzV'), 'sans aperçu, la croix ne demande rien'); await ouvre(); await choisir();
  for (const [nom, geste] of [['la croix', () => p.click('#vzV [data-v="x"]')], ['Échap', () => p.keyboard.press('Escape')], ['« retour »', () => retour(p)], ['un second « retour »', () => retour(p)]]) {
    const n = vu.length; await geste(); await sleep(500);
    ok(vu.length === n + 1 && /Fermer sans enregistrer/.test(vu[n]) && await apercu() === 'Ma légende' && await cls(p, '#infoP', 'on'), nom + ' : ' + vu.length + ' ' + await apercu()); }
  /* hors ligne, la même question */
  await p.setOfflineMode(true); const hl = vu.length; await p.click('#vzV [data-v="x"]'); await sleep(400); ok(vu.length === hl + 1 && await apercu() === 'Ma légende', 'hors ligne : ' + (vu.length - hl)); await p.setOfflineMode(false); await sleep(400);
  p.errs = p.errs.filter(e => !/Failed to load|net::|fetch/i.test(e));
  /* « Annuler » est un choix : aucune question */
  const n = vu.length; await p.click('#vzV [data-v="non"]'); await sleep(300); ok(vu.length === n && await has(p, '#vzV [data-v="ch"]'), '« Annuler » demande');
  /* oui : tout se ferme, rien n'est écrit */
  reponse = true; await choisir(); await retour(p); await sleep(500); ok(!await has(p, '#vzV') && await cls(p, '#infoP', 'on') && !(await base())['photo-boatExt'], 'fermeture acceptée');
  /* une photo arrive pendant qu'on regarde : le clavier reste sur le même bouton */
  const autre = await jpeg('#a33'), surQui = () => p.evaluate(() => document.activeElement && document.activeElement.dataset.v);
  await ouvre(); await p.focus('#vzV [data-v="1"]'); await autreTel(p, { 'photo-boatExt': { img: autre, mot: 'De l\'autre téléphone', at: 1 } }); await sleep(500);
  ok(/autre téléphone/.test(await txt(p, '#vzV .cnpg p:not(.vzof)')) && await surQui() === '1', 'clavier après réception : ' + await surQui());
  await p.focus('#vzV [data-v="or"]'); await autreTel(p, { 'photo-boatExt': { img: '', mot: '', at: 2 } }); await sleep(500);
  ok(!await has(p, '#vzV [data-v="or"]') && await surQui() === 'x', 'bouton disparu : ' + await surQui());
  /* remplacements croisés : l'autre téléphone change la même photo et une seconde pendant mon aperçu */
  const slot2 = await p.$$eval('#boatGal img', l => l[1].dataset.slot);
  await choisir(); await autreTel(p, { 'photo-boatExt': { img: autre, mot: 'Croisée', at: 3 }, ['photo-' + slot2]: { img: autre, mot: 'Seconde', at: 3 } }); await sleep(500);
  ok(await apercu() === 'Ma légende', 'aperçu perdu à la réception');
  await p.click('#vzV [data-v="ok"]'); await sleep(900); let b = await base();
  ok(b['photo-boatExt'].mot === 'Ma légende' && b['photo-' + slot2].mot === 'Seconde' && await txt(p, '#boatGal figcaption') === 'Ma légende', 'le mien, envoyé en dernier : ' + await txt(p, '#boatGal figcaption'));
  await autreTel(p, { 'photo-boatExt': { img: autre, mot: 'Après moi', at: 4 } }); await sleep(500);
  ok(await txt(p, '#boatGal figcaption') === 'Après moi' && /Après moi/.test(await txt(p, '#vzV')), 'le sien, envoyé ensuite, pas montré');
  return p;
});
T('E3830', 'Photos du bateau, aperçu : rien ne couvre les boutons sur petit téléphone, le clavier reste sur un bouton, un autre voyage demande avant (#383)', async () => {
  const p = await page(NARROW); await p.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true });
  const vu = []; let reponse = false; p.removeAllListeners('dialog'); p.on('dialog', d => { vu.push(d.message()); return reponse ? d.accept() : d.dismiss(); });
  await open(p, { me: 'fran', sk: true, db: { ...DBE(), crew: CREW } }); await enter(p);
  await hors(p, '#infoB'); await sleep(700); await p.$eval('#itabs [data-t="bateau"]', e => e.click()); await sleep(500);
  fs.mkdirSync(SHOTS, { recursive: true }); const f = SHOTS + '/bateau-383.jpg';
  fs.writeFileSync(f, Buffer.from(await p.evaluate(() => { const k = document.createElement('canvas'); k.width = 800; k.height = 1200; const x = k.getContext('2d'); x.fillStyle = '#258'; x.fillRect(0, 0, 800, 1200); return k.toDataURL('image/jpeg', 0.8).split(',')[1]; }), 'base64'));
  const surQui = () => p.evaluate(() => document.activeElement && document.activeElement.dataset.v);
  /* « Annuler » et « Utiliser » au clavier (le choix du fichier au clic : au clavier, il échoue parfois sur GitHub) ; on regarde dès que l'aperçu s'affiche, le message d'attente encore dans son délai */
  const choisir = async () => { const [fc] = await Promise.all([p.waitForFileChooser(), p.click('#vzV [data-v="ch"]')]); await fc.accept([f]); await p.waitForSelector('#vzMot'); await sleep(350); };
  await p.$eval('#boatGal img', e => e.click()); await sleep(500); await choisir();
  const couverts = await p.$$eval('#vzMot, #vzV [data-v="non"], #vzV [data-v="ok"]', l => l.filter(b => { const r = b.getBoundingClientRect(); /* le message laisse passer le doigt : elementFromPoint ne le voit pas, on compare les rectangles */
    const t = document.getElementById('toast'), m = t.getBoundingClientRect();
    return (+getComputedStyle(t).opacity > 0.1 && m.top < r.bottom && m.bottom > r.top && m.left < r.right && m.right > r.left) || [r.top + 3, r.top + r.height / 2, r.bottom - 3].some(y => !b.contains(document.elementFromPoint(r.left + r.width / 2, y))); }).map(b => b.id || b.dataset.v));
  await shot(p, 'E3830'); ok(!couverts.length, 'légende ou boutons couverts ou hors écran : ' + couverts);
  ok(await surQui() === 'non', 'clavier à l\'aperçu : ' + await surQui());
  await p.keyboard.press('Enter'); await sleep(300); ok(await surQui() === 'ch', 'clavier après « Annuler » : ' + await surQui());
  await choisir(); await p.focus('#vzV [data-v="ok"]'); await p.keyboard.press('Enter'); await sleep(900); ok(await surQui() === 'ch', 'clavier après « Utiliser » : ' + await surQui());
  /* le lien d'un autre voyage : on demande, et refuser garde l'aperçu */
  await choisir(); await p.evaluate(() => { window.temoin = 1; location.hash = 'k=autrevoyageinvente1'; }); await sleep(900);
  ok(vu.length === 1 && /Ouvrir ce lien/.test(vu[0]), 'pas demandé : ' + vu.join(' | '));
  ok(await p.$eval('#vzMot', e => e.value) === 'Au ponton de Ligia' && await p.evaluate(() => window.temoin === 1 && !location.hash.includes('autrevoyage')), 'aperçu perdu après refus');
  reponse = true; await p.evaluate(() => { location.hash = 'k=autrevoyageinvente1'; }); await sleep(2500);
  ok(vu.length === 2 && await p.evaluate(() => !window.temoin), 'accepter n\'ouvre pas le lien : ' + vu.length);
  return p;
});
T('E3611', 'Sécurité dessinée dès la première réception du bateau, puis seulement si la fiche change ; le visiteur voit les photos d\'origine, sans bouton (#361, #299)', async () => {
  const img = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AN//Z';
  const p = await page(); await open(p, { me: 'lea', db: DBE() });
  ok(/Sécurité à bord/.test(await txt(p, '#secP') || ''), 'Sécurité pas dessinée à la première réception');
  await p.$eval('#secP', e => { e.firstElementChild.dataset.temoin = '1'; });
  await autreTel(p, { 'photo-boatExt': { img, mot: 'Neuve', at: 1 } }); await sleep(500);
  ok(await has(p, '#secP [data-temoin]'), 'Sécurité redessinée pour une simple photo');
  await autreTel(p, { fiche: { nom: 'Essai' } }); await sleep(500); ok(!await has(p, '#secP [data-temoin]'), 'fiche changée, Sécurité pas redessinée');
  const q = await page(); await open(q, { hash: 'v=vitrine-essai', db: { boat: { 'photo-boatExt': { img, mot: 'Neuve', at: 1 } } }, k: 'demo' });
  ok(await cls(q, 'html', 'isVis'), 'pas en visiteur');
  await enter(q); await hors(q, '#infoB'); await sleep(700); await q.$eval('#itabs [data-t="bateau"]', e => e.click()); await sleep(500);
  const v = await q.$eval('#boatGal img', i => [i.getAttribute('src'), i.closest('figure').textContent]); ok(v[0] === 'photos/boatExt.jpg' && !/Neuve/.test(v[1]), 'visiteur : ' + v[0].slice(0, 40));
  await q.$eval('#boatGal img', e => e.click()); await sleep(500); ok(await has(q, '#vzV') && !await has(q, '#vzV .vzsk'), 'visiteur : bouton visible');
  p.errs.push(...q.errs); await q.ctx.close();
  return p;
});

T('E324', 'Mode d\'essai : modifier une fiche absente ne la crée pas et annonce l\'échec, comme la vraie base ; une fiche existante change (#324)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW, bring: { b1: { t: 'Jumelles', at: 1 }, b2: { t: 'Enceinte', at: 2 } } } }); await enter(p); await crew(p, 'bring');
  const lu = async () => (await DB(p)).bring;
  await p.$eval('#crB [data-a="take"][data-id="b1"]', e => e.click()); await sleep(700);
  ok((await lu()).b1.who === 'paul' && !/pas été enregistré/.test(await txt(p, '#toast') || ''), 'fiche existante : ' + JSON.stringify(await lu()));
  /* le bouton vise une fiche que la base n'a plus */
  await p.$eval('#crB [data-a="take"][data-id="b2"]', e => { e.dataset.id = 'absente'; e.click(); }); await sleep(700);
  ok(Object.keys(await lu()).sort().join() === 'b1,b2', 'fiche créée : ' + Object.keys(await lu()));
  ok(/pas été enregistré/.test(await txt(p, '#toast') || ''), 'échec non annoncé : ' + await txt(p, '#toast'));
  await shot(p, 'E324-echec');

  return p;
});

/* ---------- la démo à partager (#345) ---------- */
/* ouvre demo/ après avoir rempli la vraie mémoire du navigateur, pour vérifier qu'elle n'y touche pas */
async function demo() {
  const p = await page();
  await p.goto(BASE + '/photos/gidaki.jpg'); /* même site, sans script : rien d'autre n'écrit dans la mémoire */
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('ion27:k', 'vrai-voyage'); localStorage.setItem('ion27:me:vrai-voyage', 'moi'); sessionStorage.setItem('temoin', '1'); });
  p.avant = await p.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
  await p.goto(BASE + '/demo/', { waitUntil: 'load' }); await sleep(900);
  return p;
}
async function demoIntacte(p) {
  await p.goto(BASE + '/photos/gidaki.jpg'); /* une adresse du site sans script : la mémoire telle qu'elle est */
  const apres = await p.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
  ok(apres === p.avant, 'la vraie mémoire a changé : ' + p.avant.slice(0, 300) + ' → ' + apres.slice(0, 300));
  ok(await p.evaluate(() => sessionStorage.getItem('temoin') === '1' && sessionStorage.length === 1), 'la mémoire de la fenêtre a changé');
  const hors = p.blocked.filter(u => !u.startsWith('data:'));
  ok(!hors.length, 'appel inattendu : ' + hors.join(' | '));
}
const demoTitre = p => txt(p, '#demoG b');
/* aucune vraie information dans ce que la démo montre ou peut montrer : bateau loué, annonce, prix, vol, effectif */
async function demoInventee(p) {
  const vrai = await p.evaluate(() => { const h = [...document.querySelectorAll('#splash, #infoP, #crewP, #cards, #sheet, #feuille')].map(x => x.innerHTML).join(' ');
    const m = /Deep Blue|samboat|Lagoon 39|Transavia|5 800|4 960|3 500|14:15|18:05|pour neuf|Ve 27|15 mars/i.exec(h); return m && h.slice(Math.max(0, m.index - 60), m.index + 40); });
  ok(!vrai, 'vraie information dans la démo : ' + vrai);
}
/* la vraie carte s'affiche seule, sans bouton (sur un navigateur sans affichage 3D, la carte dessinée reste) */
async function demoCarte(p, fichier) {
  if (!await p.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))) return;
  await p.waitForFunction(() => document.getElementById('mapbox').classList.contains('vrai'), { timeout: 30000 });
  ok(await p.evaluate(() => document.getElementById('fondB').hidden), 'bouton de téléchargement visible dans la démo');
  ok(await p.evaluate(f => performance.getEntriesByType('resource').some(e => e.name.includes(f)), fichier), 'carte non lue : ' + fichier);
  /* dézoom à fond : la terre reste ; réseau coupé : la carte dessinée revient entière */
  for (let i = 0; i < 8; i++) await p.$eval('#zOut', b => b.click());
  await p.setOfflineMode(true); await sleep(600);
  ok(await p.evaluate(() => !document.getElementById('mapbox').classList.contains('vrai') && !document.getElementById('landG').hasAttribute('clip-path')), 'sans réseau, la carte dessinée ne revient pas entière');
  await p.setOfflineMode(false); await sleep(600);
}
async function demoSuite(p) { await p.click('#demoG .o'); await sleep(1200); }
T('E345', 'Démo : entrée « Mes voyages », visite en équipier sans rechargement, rien gardé sur le téléphone (#345)', async () => {
  const p = await demo();
  ok(await has(p, '#demoC') && /Mes voyages/.test(await txt(p, '#demoC')), 'pas d’écran d’entrée');
  /* #566 : touché dans la page (au doigt simulé, une image arrivée entre la visée et le toucher déplaçait le bouton) */
  /* sur une machine chargée, le toucher peut arriver avant que l'écran d'entrée l'écoute : on retouche, 10 s au plus */
  for (let i = 0; i < 20 && !/inventé/.test(await txt(p, '#demoC .dx') || ''); i++) { await p.$eval('#demoC [data-t="x"]', b => b.click()); await sleep(500); }
  /* revenu le 02/01 sur GitHub, cause inconnue : s'il échoue encore, il dit ce qu'il voit */
  const dit = await txt(p, '#demoC .dx') || '';
  ok(/inventé/.test(dit), 'voyage inventé : aucun message ' + (/inventé/.test(dit) ? '' : JSON.stringify(await p.evaluate(() => { const b = document.querySelector('#demoC [data-t="x"]'), x = document.querySelector('#demoC .dx'); return { bouton: b && b.tagName + '.' + b.getAttribute('class'), texte: x && x.textContent, page: document.visibilityState, entree: (document.getElementById('demoC') || {}).childElementCount }; }))));
  await p.click('#demoC [data-vue]'); ok(await has(p, '#demoC .dmap svg'), 'pas de carte'); await p.click('#demoC [data-vue]');
  await p.click('#demoC .dc[data-t="ion"]'); await sleep(1800);
  ok(!await vis(p, '#goInst') && /21 → 23 août 2027/.test(await txt(p, '#splash')), 'installation proposée ou dates fausses');
  ok(await demoTitre(p) === 'L\'accueil' && /équipier · 1\/5/.test(await txt(p, '#demoG small')), 'étape 1 : ' + await demoTitre(p));
  ok(!await p.evaluate(() => 'serviceWorker' in navigator || window.indexedDB || window.caches), 'le téléphone reste accessible');
  await p.evaluate(() => { window.__meme = 1; });
  await demoSuite(p); ok(await has(p, '#dayBar') && /^3 j/.test(await txt(p, '#dayBar .dall')), 'programme en 3 jours');
  await demoSuite(p); ok(/Dessimi/.test(await txt(p, '#crB')), 'idées absentes');
  await demoSuite(p); ok(/Alice[\s\S]*points/.test(await txt(p, '#crB')), 'classement vide');
  /* #566 : le carnet peut mettre plus longtemps à se dessiner sur une machine chargée : on l'attend, 10 s au plus */
  await demoSuite(p); ok(await p.waitForFunction(() => /Notre semaine/.test(document.body.innerText), { timeout: 10000 }).then(() => true, () => false), 'carnet absent');
  ok(await p.evaluate(() => window.__meme === 1), 'la page a été rechargée entre deux étapes');
  await shot(p, 'E345-demo-equipier');
  await demoInventee(p);
  await p.goto(BASE + '/demo/', { waitUntil: 'load' }); await sleep(900);
  ok(await has(p, '#demoC'), 'revenir à l\'adresse saute « Mes voyages »');
  await demoIntacte(p);
  return p;
});
/* #413 : la languette ne mord sur aucun bouton de la carte, sur un petit téléphone */
T('E413', 'Démo à 320 px : la languette ne recouvre aucun bouton de la carte (#413)', async () => {
  for (const role of ['equipier', 'skipper']) for (const h of [420, 460, 500, 545, 568, 640]) {
    const p = await demo(); await p.setViewport({ ...MOB, width: 320, height: h });
    await p.$eval('#demoC [data-r="' + role + '"]', e => e.click());
    await p.$eval('#demoC .dc[data-t="ion"]', e => e.click()); await sleep(2000);
    await p.$eval('#demoG [data-a="ok"]', e => e.click()); await p.$eval('#goB', e => e.click()); await sleep(1200);
    for (const jour of [0, 2]) {
      await p.$$eval('#dayBar button', (l, i) => l[i].click(), jour); await sleep(900);
      const mord = await p.evaluate(() => { const l = document.getElementById('demoP').getBoundingClientRect();
        const vus = [...document.querySelectorAll('#legB, #propB, #ideaB, #gpsB, #zFit, #grip')].filter(e => e.offsetParent);
        return { vus: vus.length, pris: vus.filter(e => { const r = e.getBoundingClientRect(); return r.left < l.right && r.right > l.left && r.top < l.bottom && r.bottom > l.top; }).map(e => e.id), large: l.height }; });
      ok(mord.vus >= 2 && mord.large > 30, role + ' ' + h + ' px : carte ou languette absente ' + JSON.stringify(mord));
      ok(!mord.pris.length, role + ' ' + h + ' px, jour ' + jour + ' : la languette recouvre ' + mord.pris.join(', '));
    }
    await p.close();
  }
});
T('E4130', 'Démo sans réseau : changer de voyage laisse sur place avec un message, puis remarche (#413)', async () => {
  const p = await demo(), dit = async () => /réseau/.test(await txt(p, '#demoH') || '');
  await p.setOfflineMode(true);
  await p.$eval('#demoC .dc[data-t="ion"]', e => e.click()); await sleep(900);
  ok(await has(p, '#demoC') && await dit(), '« Mes voyages » sans réseau : pas de message');
  await p.setOfflineMode(false); await sleep(300);
  ok(!await has(p, '#demoH'), 'le message reste après le retour du réseau');
  await p.$eval('#demoC .dc[data-t="ion"]', e => e.click()); await sleep(2000);
  await p.setOfflineMode(true); await p.evaluate(() => { window.__meme = 1; });
  for (const sel of ['#demoV', '#demoG [data-a="role"]']) {
    await p.$eval(sel, e => e.click()); await sleep(500);
    ok(await p.evaluate(() => window.__meme === 1) && await dit(), sel + ' sans réseau : page rechargée ou pas de message');
    await p.$eval('#demoH', e => e.remove());
  }
  for (let i = 0; i < 4; i++) await demoSuite(p);
  ok(/Terminer/.test(await txt(p, '#demoG .o')), 'pas arrivé au bout de la visite');
  await demoSuite(p); ok(await p.evaluate(() => window.__meme === 1) && await dit(), '« Terminer » sans réseau : page rechargée ou pas de message');
  await p.setOfflineMode(false);
  await p.$eval('#demoV', e => e.click()); await sleep(2000);
  ok(await has(p, '#demoC'), 'réseau revenu : « Voyages » ne marche plus');
});
T('E3450', 'Démo : en skipper, puis Naples avec sa carte et son carnet (#345)', async () => {
  const p = await demo();
  await p.click('#demoC [data-r="skipper"]'); await p.click('#demoC .dc[data-t="ion"]'); await sleep(1800);
  ok(/skipper · 1\/5/.test(await txt(p, '#demoG small')) && /Capitaine/.test(await p.evaluate(() => document.body.innerText)), 'pas en skipper');
  await demoCarte(p, 'cartes/ionienne-');
  await p.click('#demoG [data-a="ok"]'); await p.$eval('[data-skmenu]', b => b.click()); await sleep(700);
  ok(/Ce qui sert/.test(await txt(p, '#crB')) && !await has(p, '#crB [data-a="eqOn"], #crB [data-a2="vis"], #crB [data-a2="ap"], #crB [data-a="skGoogle"]') && !/lien d.invitation|Lien visiteur/.test(await txt(p, '#crB')), 'menu skipper de la démo : un lien à partager ou un compte');
  await demoInventee(p);
  await p.goto(BASE + '/demo/', { waitUntil: 'load' }); await sleep(900);
  await p.click('#demoC .dm[data-t="nap"]'); await sleep(1800);
  ok(/Deux jours dans la baie de Naples/.test(await txt(p, '#splash')) && /2 → 3 août 2025/.test(await txt(p, '#splash')), 'accueil de Naples');
  await demoSuite(p); ok(/Procida/.test(await p.evaluate(() => document.body.innerText)) && /^2 j/.test(await txt(p, '#dayBar .dall')), 'carte de Naples');
  ok(/Procida, la base/.test(await txt(p, '#legend')) && !/Ligia|dernière nuit/.test(await txt(p, '#legend')), 'légende de Naples : ' + await txt(p, '#legend')); /* (#450) */
  await p.click('#legB'); await sleep(300); await p.click('#legend [data-flt="base"]'); await sleep(1200); /* Procida est un mouillage : le filtre « base » la montre quand même (#454) */
  ok(/Base de Procida/.test(await txt(p, '#fltB')) && await p.evaluate(() => { const r = document.getElementById('map').getBoundingClientRect(), L = [...document.querySelectorAll('#ov .mk')]; return L.length && L.every(m => m.dataset.id === 'procida') && L.some(m => { const q = m.getBoundingClientRect(); return q.right > r.left && q.left < r.right && q.bottom > r.top && q.top < r.bottom; }); }), 'Naples, filtre base : ' + await txt(p, '#fltB'));
  await p.click('#fltB'); await sleep(900);
  await demoCarte(p, 'cartes/demo-naples-');
  await p.$eval('#dayBar [data-d="sam"]', b => b.click()); await sleep(1200);
  ok(await p.evaluate(() => { const r = document.getElementById('map').getBoundingClientRect(); return [...document.querySelectorAll('.mk[data-id="procida"]')].some(m => { const q = m.getBoundingClientRect(); return q.right > r.left && q.left < r.right && q.bottom > r.top && q.top < r.bottom; }); }), 'Naples, samedi : Procida hors de la carte');
  await demoSuite(p); ok(await p.evaluate(() => document.querySelectorAll('img[src^="data:image/jpeg"]').length >= 2), 'photos du carnet');
  await demoInventee(p);
  await shot(p, 'E345-demo-naples');
  await p.$eval('#itabs [data-ig="abord"]', b => b.click()); await p.$eval('#itabs [data-t="meteo"]', b => b.click()); await sleep(500);
  await demoIntacte(p);
  return p;
});

T('E372', 'Listes « À bord », « Trajet » et « Sac » sur petit écran : noms entiers, sans se toucher, pastille sans rien recouvrir (#372, #562)', async () => {
  const p = await page({ width: 320, height: 640, isMobile: true, hasTouch: true });
  await open(p, { me: 'paul', db: { crew: CREW } });
  for (const [k, nb] of [['abord', 4], ['vols', 3], ['sac', 2]]) {
    await p.setViewport({ width: 320, height: 640, isMobile: true, hasTouch: true }); await sleep(200);
    await rub(p, k); await sleep(100);
    for (const w of [320, 360, 390, 412]) {
      await p.setViewport({ width: w, height: 640, isMobile: true, hasTouch: true }); await sleep(200);
      for (const n of [0, 1, 3, 21]) {
        const r = await p.evaluate(n => {
          const b = [...document.querySelectorAll('#rubB [data-page]')].filter(x => x.offsetWidth), bad = [];
          const x0 = b[b.length - 1]; x0.querySelectorAll('.cnt').forEach(c => c.remove());
          if (n) { const c = document.createElement('span'); c.className = 'cnt'; c.textContent = n; x0.querySelector('b').after(c); }
          const txt = x => { const g = document.createRange(); g.selectNodeContents(x.querySelector('b')); return [...g.getClientRects()]; };
          b.forEach((x, i) => {
            const o = x.getBoundingClientRect(), R = txt(x), nom = x.querySelector('b').textContent, c = x.querySelector('.cnt'), k = c && c.getBoundingClientRect();
            if (R.length > 1) bad.push(nom + ' : deux lignes');
            if (R.some(t => t.left < o.left - .5 || t.right > o.right + .5) || o.right > innerWidth + .5) bad.push(nom + ' : rogné');
            if (i && o.top < b[i - 1].getBoundingClientRect().bottom - .5) bad.push(nom + ' : touche sa voisine');
            if (k && R.some(t => k.left < t.right && k.right > t.left && k.top < t.bottom - 3 && k.bottom > t.top + 3)) bad.push(nom + ' : sous la pastille');
            if (k && k.right > innerWidth) bad.push('pastille hors écran');
          });
          return { noms: b.length, bad };
        }, n);
        ok(r.noms === nb && !r.bad.length, k + ', ' + w + ' points, ' + n + ' à relire : ' + r.noms + ' pages, ' + r.bad.join(', '));
      }
      await noOverflow(p, k); await shot(p, 'E372-' + k + '-' + w);
    }
    await p.click('#rubX'); await sleep(500);
  }
  return p;
});

/* ---------- carte et loupe (#470, #373, #474, #254) ---------- */
T('E254', 'Carte : un mot sous chaque bouton, « Légende et filtres », « à quai » pour le samedi, « Équipage » et « Infos » écrits en haut (#254)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' }); await enter(p); await sleep(700);
  for (const [w, h] of [[390, 844], [320, 568]]) {
    await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true }); await sleep(900);
    const mots = await p.evaluate(() => Object.fromEntries(['legB', 'pinB', 'propB', 'ideaB', 'zIn', 'zOut', 'gpsB', 'zFit', 'crewB', 'infoB'].map(id => [id, document.getElementById(id).innerText.replace(/[^A-Za-zÀ-ÿ ]+/g, ' ').replace(/\s+/g, ' ').trim()])));
    const attendu = { legB: 'Légende et filtres', pinB: 'Chercher', propB: 'Votes', ideaB: 'Proposer', zIn: 'Zoom', zOut: 'Dézoom', gpsB: 'Ma position', zFit: 'Tout voir', crewB: 'Équipage', infoB: 'Infos' };
    ok(JSON.stringify(mots) === JSON.stringify(attendu), w + ' : ' + JSON.stringify(mots));
    ok(await p.evaluate(() => { const t = e => Math.round(document.getElementById(e).getBoundingClientRect().top); return Math.abs(t('crewB') - t('infoB')) < 2 && Math.abs(t('homeB') - t('infoB')) < 6; }), w + ' : la barre du haut passe à la ligne');
    await noOverflow(p, 'carte ' + w); await shot(p, 'E254-' + w);
  }
  const sam = await p.$$eval('#dayBar .dseg', l => l.map(e => e.textContent).filter(t => /^Sa/.test(t)));
  ok(sam.length && sam.every(t => /à quai/.test(t) && !/⚓/.test(t)), 'samedi : ' + sam.join());
  return p;
});
T('E470', 'Carte : à 390, 360 et 320 points, aucun repère du jour sous un bouton, chaque journée ; crédit OpenStreetMap tout en bas à droite (#470)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' }); await p.evaluate(() => caches.delete('cartes-ion27'));
  for (const [w, h] of [[390, 760], [360, 640], [320, 568], [390, 844]]) {
    await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' }); await enter(p); await sleep(900);
    for (const d of ['sam', 'dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 's28']) {
      await p.$eval('#dayBar [data-d="' + d + '"]', e => { if (!e.classList.contains('on')) e.click(); }); await sleep(1100);
      const sous = await p.evaluate(() => { const R = e => e.getBoundingClientRect(), bts = [...document.querySelectorAll('.mtl>.scale,#legB,.mtr>button,.mctl>button')].filter(e => R(e).width);
        return [...document.querySelectorAll('#ov g.mk:not([opacity])')].flatMap(m => { const q = R(m.querySelector('.hc')), x = q.left + q.width / 2, y = q.top + q.height / 2; const b = bts.find(b => { const r = R(b); return x > r.left - 8 && x < r.right + 8 && y > r.top - 8 && y < r.bottom + 8; }); return b ? [m.dataset.id + ' sous ' + b.id] : []; }); });
      ok(!sous.length, w + '×' + h + ', ' + d + ' : ' + sous.join(', '));
    }
  }
  await p.setViewport(MOB); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' }); await enter(p); await sleep(700);
  await p.click('#fondB'); await sleep(400); await p.click('#fondD [data-fond="dl"]'); await p.waitForFunction(() => document.getElementById('mapbox').classList.contains('vrai'), { timeout: 30000 });
  await p.click('#fondD [data-fond="x"]'); await sleep(900);
  const c = await p.evaluate(() => { const R = e => e.getBoundingClientRect(), e = document.getElementById('osmC'), c = R(e), sur = x => { const a = R(x); return a.width && Math.min(a.right, c.right) - Math.max(a.left, c.left) > 0 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 0; };
    return { bas: document.getElementById('app').getBoundingClientRect().bottom - c.bottom, droite: innerWidth - c.right, taille: parseFloat(getComputedStyle(e).fontSize), vu: e.contains(document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2)), sur: [...document.querySelectorAll('#cards>*,#grip,.mtl button,.mctl button')].filter(sur).length, texte: e.textContent }; });
  ok(c.vu && c.bas >= 0 && c.bas <= 4 && c.droite >= 0 && c.droite <= 10 && c.taille <= 11 && !c.sur && /OpenStreetMap/.test(c.texte), 'crédit : ' + JSON.stringify(c));
  await shot(p, 'E470-credit'); await p.evaluate(() => caches.delete('cartes-ion27'));
  return p;
});
T('E474', '« Proposer » sur la carte ouvre la recherche par nom, « un point sur la carte » au choix ; fermée, la carte est comme avant ; sans réseau, l\'écran le dit (#474)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' }); await enter(p); await sleep(900);
  await p.$eval('#zIn', b => b.click()); await sleep(500); const vue = () => p.$eval('#map', e => e.getAttribute('viewBox')), avant = await vue();
  await p.click('#ideaB'); await sleep(600);
  ok(await vis(p, '#xpQ') && await has(p, '#xpNear option[value="__pin"]') && !(await vis(p, '#xpOff')), 'champ ou choix « un point » absent');
  await p.click('#shX'); await sleep(600); ok(!(await cls(p, '#sheet', 'on')) && await vue() === avant && !(await has(p, '#ov .xppin')), 'carte changée');
  await p.setOfflineMode(true); await sleep(300); await p.click('#ideaB'); await sleep(600);
  ok(await vis(p, '#xpOff'), 'sans réseau : rien ne le dit'); await shot(p, 'E474-hors-ligne');
  await p.setOfflineMode(false); await sleep(600); ok(!(await vis(p, '#xpOff')), 'réseau revenu : mention restée');
  return p;
});

/* ---------- accueil (#479, #420) ---------- */
T('E479', 'Accueil à bord : « Aujourd\'hui : <mouillage du soir> » ouvre la journée ; « Plus » s\'ouvre et « retour » la ferme (#479)', async () => {
  const p = await page(); await faireDate(p, '2027-08-23T09:30:00+03:00'); await open(p, { me: 'paul', db: { crew: CREW } });
  ok(/Aujourd'hui : Port Leone/.test(await txt(p, '#goB')), 'bouton : ' + await txt(p, '#goB'));
  ok((await p.$$eval('#accB > button:not([hidden])', a => a.map(e => e.id))).join() === 'goAcc,goVoyB,goJeux,goPlus', 'barre du bas');
  ok(await vis(p, '#urgTop') && await vis(p, '#spVer') && await vis(p, '#spCred'), 'urgences, version ou crédit absents');
  ok((await txt(p, '#goVoyB')).includes('Mes voyages'), 'libellé de la liste des voyages (#665) : ' + await txt(p, '#goVoyB'));
  await p.click('#goPlus'); await sleep(400); ok(await cls(p, '#plusM', 'on') && await vis(p, '#spRet'), '« Mon profil » incomplet');
  await retour(p); ok(!(await cls(p, '#plusM', 'on')) && !(await cls(p, '#splash', 'off')), '« retour » ne ferme pas « Plus »');
  await rub(p, 'abord'); await sleep(600); await p.click('#rubB [data-page="carnet"]'); await sleep(900); ok(await cls(p, '#infoP', 'on') && await has(p, '#cnB'), 'carnet pas ouvert');
  await hors(p, '#inX'); await sleep(500); await p.click('#rubX'); await sleep(500); await p.click('#rubX'); await sleep(700); ok(!(await cls(p, '#splash', 'off')), 'pas revenu à l\'accueil');
  await p.click('#goB'); await sleep(1500);
  ok(await cls(p, '#splash', 'off') && await p.$$eval('#dayBar button.on', b => b.length === 1 && /23/.test(b[0].getAttribute('aria-label'))), 'la journée du 23 n\'est pas ouverte');
  await shot(p, 'E479'); return p;
});
T('E4791', 'Accueil après la croisière : « Nos voyages en mer », la croisière en carte, barre Voyages · Carte · Plus, tout reste atteignable (#479)', async () => {
  const p = await page(NARROW); await faireDate(p, '2027-09-10T10:00:00+03:00'); await open(p, { me: 'paul', db: { crew: CREW } });
  ok(/Ionienne/.test(await txt(p, '#accP h1')) && /Dernier voyage · août 2027/.test(await txt(p, '#accP')) && /Tous tes voyages passés/.test(await txt(p, '#accP')) && /Revoir ce voyage/.test(await txt(p, '#accCta')), 'accueil des voyages passés : ' + await txt(p, '#accP'));
  ok(!/Préparer un voyage/.test(await txt(p, '#accP')), 'un équipier se voit proposer de préparer un voyage');
  ok((await p.$$eval('#accB > button:not([hidden])', a => a.map(e => e.id))).join() === 'goAcc,goVoyB,goJeux,goPlus', 'barre du bas');
  ok(!(await vis(p, '#goB')) && !(await vis(p, '#spCount')) && await vis(p, '#urgTop'), 'accueil d\'avant resté');
  await noOverflow(p, 'accueil passés'); await shot(p, 'E4791');
  await p.click('#accCta'); await sleep(900); ok(await cls(p, '#infoP', 'on') && await has(p, '#cnB'), 'le bouton n\'ouvre pas le carnet');
  await hors(p, '#inX'); await sleep(700);
  await p.click('#goPlus'); await sleep(400); ok(await vis(p, '#plusEq') && await vis(p, '#plusInfo') && await vis(p, '#plusCn'), '« Plus » : Équipage, Infos ou Carnet absents');
  await p.click('#plusEq'); await sleep(700); ok(await cls(p, '#crewP', 'on'), 'équipage pas ouvert'); await hors(p, '#crX'); await sleep(500);
  for (const s of ['#goVoyB', '#accP [data-acc="tous"]']) { await p.click(s); await sleep(900); ok(await cls(p, '#vyP', 'on'), s + ' : « Mes voyages » pas ouvert'); await p.click('#goAcc'); await sleep(600); }
  return p;
});
T('E420', 'Accueil : ce qui est affiché ne bouge pas quand le quiz, les votes et les nouveautés s\'ajoutent (#420)', async () => {
  const p = await page(NARROW);
  const places = () => p.evaluate(async () => { await document.fonts.ready; return Object.fromEntries(['#todoH .prep', '#duoH .rem', '#goB', '#goVoy', '#accB'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [s, [r.left, r.top, r.width, r.height].map(Math.round).join()]; })); });
  for (const [w, h] of [[360, 640], [390, 844]]) {
    await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true });
    await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' }); /* d'abord charger la police : sinon la première mesure se fait avec la police de secours */
    await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=prep' }); await sleep(800); const peu = await places();
    await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' }); await sleep(800); const beaucoup = await places();
    ok(JSON.stringify(peu) === JSON.stringify(beaucoup), w + ' : déplacé ' + JSON.stringify([peu, beaucoup]));
  }
  return p;
});
/* ---------- audit 3.0, lot 3 (#471, #473, #475, #476) ---------- */
const PETIT471 = { width: 320, height: 568, isMobile: true, hasTouch: true };
T('E471', 'Affichage : photos du bateau sans vide, bandeau derrière « Accueil » et la croix, menu Skipper dégagé à 320, boutons décollés (#471)', async () => {
  const p = await page(PETIT471); await open(p, { sk: true, me: 'fran' }); await enter(p);
  await p.$eval('#infoB', e => e.click()); await sleep(500); await p.$eval('#itabs [data-t="bateau"]', e => e.click()); await sleep(900);
  const h = await p.$$eval('#boatGal figure:not(.plan) img', l => l.map(i => Math.round(i.getBoundingClientRect().height)));
  ok(h.length > 1 && new Set(h).size === 1, 'hauteurs des photos : ' + h);
  const pl = await p.$$eval('#boatGal figure', l => l.map(f => Math.round(f.getBoundingClientRect().height)));
  ok(Math.max(...pl) - Math.min(...pl) <= 2, 'le plan fait un vide : ' + pl);
  await p.$eval('#inX', e => e.click()); await sleep(500);
  if (!(await has(p, '#cards .card:not(.ovc)'))) { await p.click('#dayBar .dseg'); await sleep(600); }
  await p.click('#cards .card:not(.ovc)'); await sleep(900);
  const fond = () => p.$eval('#sheet .px', e => getComputedStyle(e, '::before').content);
  ok(await fond() === 'none', 'bandeau avant défilement'); await p.$eval('#sheet', e => { e.scrollTop = 500; }); await sleep(300);
  ok(await fond() !== 'none', 'pas de bandeau une fois défilé');
  await p.$eval('#shX', e => e.click()); await sleep(500); await skmenu(p);
  const c = await p.evaluate(() => { const R = s => document.querySelector(s).getBoundingClientRect(), x = R('#crX');
    return [...document.querySelectorAll('#crB>:nth-child(-n+3)')].filter(e => { const r = e.getBoundingClientRect(); const g = r.right - parseFloat(getComputedStyle(e).paddingRight);
      return r.top < x.bottom && r.bottom > x.top && g > x.left; }).map(e => e.tagName); });
  ok(!c.length, 'la croix couvre : ' + c);
  await p.$eval('#crewP', e => { e.scrollTop = 300; }); await sleep(300);
  const l = await p.$eval('#crewP .px', e => [getComputedStyle(e, '::before').content, e.getBoundingClientRect().width]);
  ok(l[0] !== 'none' && l[1] >= 300, 'bandeau du menu : ' + l);
  const colles = await p.evaluate(() => [...document.querySelectorAll('#crB .btn')].filter(b => { let n = b.nextElementSibling; return n && n.getBoundingClientRect().height && n.getBoundingClientRect().top - b.getBoundingClientRect().bottom < 6 && n.getBoundingClientRect().top >= b.getBoundingClientRect().bottom - 1; }).length);
  ok(!colles, colles + ' bouton(s) collé(s)'); await shot(p, 'E471-menu');
  return p;
});
T('E538', 'Nouvel accueil : sommaire sans défiler à 360 × 640 ; onglets en haut dans le voyage ; « retour » ferme « Mon profil » avant les voyages passés (#538)', async () => {
  const p = await page(NARROW); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' });
  const tient = await p.evaluate(() => { const bas = document.getElementById('accB').getBoundingClientRect().top; return [...document.querySelectorAll('#todoH button, #duoH button:not([hidden]), #goB')].filter(e => { const r = e.getBoundingClientRect(); return r.top < 0 || r.bottom > bas + 1; }).map(e => e.id || e.textContent); });
  ok(!tient.length, 'hors de l\'écran à 360×640 : ' + tient.join(', ')); await shot(p, 'E538-accueil');
  ok(!(await vis(p, '#voyT')), 'onglets du voyage sur l\'accueil');
  await p.click('#goB'); await sleep(900);
  ok(await vis(p, '#navAcc') && await vis(p, '#vueB') && !(await vis(p, '#goProg')), 'programme : retour ou « Liste » absents');
  await hors(p, '#goCrew'); await sleep(700); ok(!(await vis(p, '#vueB')) && !(await vis(p, '#voyT')), 'barre du programme sur une page');
  await p.click('#goVoyB'); await sleep(900); ok(await cls(p, '#vyP', 'on'), 'voyages passés pas ouverts');
  await p.click('#goPlus'); await sleep(400); ok(await cls(p, '#plusM', 'on'), '« Mon profil » pas ouvert');
  await p.evaluate(() => history.back()); await sleep(700); ok(!(await cls(p, '#plusM', 'on')) && await cls(p, '#vyP', 'on'), '« retour » a fermé les voyages avant « Mon profil »');
  return p;
});
T('E539', 'Après la croisière, les onglets restent dans le voyage ; sans voyage, le lien à copier n’a pas de « #k=null » (#538, #546)', async () => {
  const p = await page(NARROW); await faireDate(p, '2027-09-10T10:00:00+03:00'); await open(p, { me: 'paul', db: { crew: CREW } });
  await p.click('#accCta'); await sleep(900);
  ok(await cls(p, '#infoP', 'on') && /^‹ /.test(await txt(p, '#inX')) && !(await vis(p, '#goCrew')), 'après la croisière, pas de retour dans le voyage');
  await hors(p, '#goCrew'); await sleep(700); ok(await cls(p, '#crewP', 'on'), 'équipage pas ouvert');
  /* sans voyage, depuis une messagerie : « Revoir un ancien voyage » propose de copier le lien de la page */
  const q = await page(); await q.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 300.0.0.0');
  await sansLienOuvre(q); await po(q, 'passer'); await sleep(600); await po(q, 'revoir'); await sleep(600);
  await q.evaluate(() => { window.__c = ''; Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__c = t; return Promise.resolve(); } }, configurable: true }); });
  await po(q, 'copier'); await sleep(400); const lien = await q.evaluate(() => window.__c); ok(/^http/.test(lien) && !/null|#/.test(lien), 'lien copié sans voyage : ' + lien);
  await q.ctx.close(); return p;
});
T('E533', 'Un seul nom : pastille, onglet, retour de la manœuvre, première ouverture et texte partagé disent « Jeux » ; « quiz » reste aux questions (#533)', async () => {
  const p = await page(NARROW); await open(p, { me: 'paul', db: DBE(), query: '?local&phase=prep' });
  await rub(p, 'quiz'); await sleep(200);
  const pastille = (await txt(p, '#goJeux')) + '|' + await txt(p, '#rubB');
  ok(/Jeux\|Jeux/.test(pastille) && /à toi de jouer/.test(pastille) && !/Quiz/.test(pastille), 'onglet et liste : ' + pastille);
  await p.$eval('#rubB [data-page="jeux"]', e => e.click()); await sleep(600);
  ok((await txt(p, '#crB h2')) === 'Le grand quiz', 'page : ' + await txt(p, '#crB h2'));
  await jeu(p, 'manoeuvre'); ok((await txt(p, '#crX')) === '‹ Jeux', 'retour : ' + await txt(p, '#crX'));
  /* le texte partagé tel qu'il part, et la première ouverture telle qu'elle s'affiche (pas le code de la page) */
  await p.ctx.close();
  const k = qzOf('orin').map(x => 'orin_' + x.id), q = await page(); await open(q, { me: 'lea', db: { crew: CREW, quiz: { lea: { a: { [k[0]]: 140, [k[1]]: 130 } } } } });
  await q.evaluate(() => { window.__c = ''; Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__c = t; } }, configurable: true }); });
  await jeu(q, 'classement'); await qzClick(q, '#crB [data-qshare]'); ok(/onglet Jeux, jusqu/.test(await q.evaluate(() => window.__c)), 'partage : ' + await q.evaluate(() => window.__c));
  await open(q, { db: { crew: CREW }, wait: 3500 }); ok(/Les jeux de l'équipage/.test(await txt(q, '#whoD')), 'première ouverture : ' + await txt(q, '#whoD'));
  return q;
});
T('E475', 'Jeu : « Ta prochaine série », « Jouer » visible sans défiler à 390 et 320, ouvre la première série à jouer (#475)', async () => {
  let p;
  for (const vp of [MOB, PETIT471]) {
    if (p) await p.ctx.close();
    p = await page(vp); await open(p, { me: 'fran', db: { crew: CREW }, query: '?local&phase=prep' }); await crew(p, 'jeu');
    const r = await p.$eval('#crB .qgo', e => ({ bas: e.getBoundingClientRect().bottom, id: e.dataset.play, t: e.textContent }));
    ok(r.bas < vp.height && /Jouer/.test(r.t) && /Ta prochaine série/.test(await txt(p, '#crB .qproch')), 'bouton : ' + JSON.stringify(r));
    await qzClick(p, '#crB .qgo'); await sleep(500);
    ok(qzOf(r.id).map(q => q.q).includes(await txt(p, '#crB h3')), 'la série ne s\'est pas ouverte');
  }
  return p;
});
T('E473', 'Carnet : la frise tient sur une ligne, la météo manquante est un tiret expliqué une fois, plus de « Bon vent ! » après le retour (#473)', async () => {
  const p = await page(PETIT471); await faireDate(p, '2027-10-05T10:00:00+03:00'); await open(p, { me: 'fran' });
  ok((await txt(p, '#spCount')) === 'Croisière terminée', 'accueil : ' + await txt(p, '#spCount'));
  await carnet(p);
  const g = await p.$$eval('#carnetP .cnbars .cnsans', l => l.map(e => e.textContent));
  ok(g.length === 8 && g.every(x => x === '–') && (await p.$$('#carnetP .cnsl')).length === 1, 'météo : ' + g);
  await p.$eval('#carnetP .cnbars button:last-child', e => e.click()); await sleep(600);
  const f = await p.$eval('.cnfrise', n => ({ lignes: new Set([...n.children].map(b => Math.round(b.getBoundingClientRect().top))).size, on: n.querySelector('.on').getBoundingClientRect().right <= n.getBoundingClientRect().right + 1 }));
  ok(f.lignes === 1 && f.on, 'frise : ' + JSON.stringify(f));
  return p;
});
T('E5830', 'Page Skipper : un sommaire, une page par sujet, retours nommés et « retour » un cran à la fois ; saisie gardée ; menu à gauche en grand écran (#583)', async () => {
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { sk: true, me: 'fran', db: { crew: CREW } });
  const menu = async () => { await p.$eval('[data-skmenu]', e => e.click()); await sleep(800); }; await menu();
  const vus = () => p.$$eval('#crB section.skpg:not([hidden])', l => l.map(x => x.dataset.sk).join()), ici = () => p.$eval('#crX', e => e.textContent);
  const etroit = () => p.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, document.getElementById('crB').scrollWidth - document.getElementById('crB').clientWidth));
  const libre = () => p.evaluate(() => { const b = document.getElementById('crX'), r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); });
  ok(await vus() === '' && await ici() === '‹ Accueil' && await libre(), 'sommaire : ' + await vus() + ' ' + await ici()); ok(await etroit() <= 1, 'déborde'); await shot(p, 'E5830-sommaire');
  await p.click('#crB [data-skr="annonce"]'); await sleep(400); ok(await vus() === 'annonce/annonce' && await ici() === '‹ Skipper' && await libre(), 'annonce : ' + await vus() + ' ' + await ici()); await shot(p, 'E5830-annonce');
  await p.type('#crB form[data-f="news"] textarea', 'à midi');
  p.removeAllListeners('dialog'); let demande = 0; p.on('dialog', d => { demande++; d.dismiss(); });
  await p.click('#crX'); await sleep(500); ok(demande === 0 && await vus() === '' && await cls(p, '#crewP', 'on'), 'retour au sommaire : ' + await vus() + ' ' + demande);
  await p.click('#crB [data-skr="annonce"]'); await sleep(400); ok(await p.$eval('#crB form[data-f="news"] textarea', e => e.value) === 'à midi', 'saisie perdue d\'une page à l\'autre');
  await p.$eval('#crB form[data-f="news"]', f => f.reset());
  p.removeAllListeners('dialog'); p.on('dialog', d => d.accept());
  await p.evaluate(() => history.back()); await sleep(600); ok(await vus() === '' && await cls(p, '#crewP', 'on'), '« retour » d\'Android : page -> sommaire');
  /* « Le voyage » : plusieurs pages, donc une liste, puis la page ; deux crans en arrière */
  await p.click('#crB [data-skr="voyage"]'); await sleep(400);
  if (await vus() === '') { ok(await ici() === '‹ Skipper', 'liste : ' + await ici()); await shot(p, 'E5830-liste'); await p.click('#crB [data-skp]'); await sleep(400);
    ok(/^voyage\//.test(await vus()) && await ici() === '‹ Le voyage', 'page : ' + await vus() + ' ' + await ici()); await p.evaluate(() => history.back()); await sleep(600); ok(await vus() === '' && await ici() === '‹ Skipper', 'retour à la liste : ' + await ici()); }
  await p.evaluate(() => history.back()); await sleep(600); ok(await ici() === '‹ Accueil', 'retour au sommaire');
  /* « Modifier le voyage » s'ouvre au-dessus de sa page : le retour y revient, puis remonte cran par cran */
  await p.click('#crB [data-skr="voyage"]'); await sleep(400); if (await has(p, '#crB [data-skp="textes"]') && await vus() === '') { await p.click('#crB [data-skp="textes"]'); await sleep(400); }
  await p.click('#crB section[data-sk="voyage/textes"] [data-cv="va"]'); await sleep(600); ok(await ici() === '‹ Textes et photos', 'dans les textes : ' + await ici());
  await p.evaluate(() => history.back()); await sleep(700); ok(await vus() === 'voyage/textes' && await cls(p, '#crewP', 'on'), '« retour » des textes : ' + await vus());
  for (let i = 0; i < 2 && await vus() !== '' || i < 1; i++) { await p.evaluate(() => history.back()); await sleep(600); } if (await ici() !== '‹ Accueil') { await p.evaluate(() => history.back()); await sleep(600); }
  ok(await ici() === '‹ Accueil' && await cls(p, '#crewP', 'on'), 'des textes au sommaire : ' + await ici());
  await p.click('#crB [data-a="usEcran"]'); await sleep(600); ok(await cls(p, '#usP', 'on'), '« Ce qui sert » en un geste'); await p.evaluate(() => history.back()); await sleep(600);
  await p.evaluate(() => history.back()); await sleep(700); ok(!(await cls(p, '#crewP', 'on')) && !(await cls(p, '#splash', 'off')), 'du sommaire, « retour » ramène à l\'accueil');
  /* grand écran : le menu à gauche, toujours une page à droite, pas de cran */
  await p.setViewport({ width: 1280, height: 800, isMobile: true, hasTouch: true }); await sleep(500); await menu();
  ok(await vus() === 'annonce/annonce' && /Annonce/.test(await txt(p, '#rubB')) && !(await has(p, '#crB .skl:not([hidden])')), 'grand écran : ' + await vus()); await shot(p, 'E5830-large');
  await p.click('#rubB [data-skr="voyage"]'); await sleep(500); ok(/^voyage\//.test(await vus()) && await has(p, '#rubB button.on[data-skr="voyage"]'), 'sous-menu : ' + await vus());
  /* tournée : on reste sur la même page */
  const la = await vus(); await p.setViewport({ width: 800, height: 1280, isMobile: true, hasTouch: true }); await sleep(600); ok(await vus() === la, 'rotation : ' + la + ' -> ' + await vus());
  return p;
});
T('E476', 'Skipper : « Retirer du programme » dernier bouton de la fiche et confirmé ; menu en six rubriques (#583) ; rien pour un équipier (#476)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran' }); await enter(p); await p.click('#dayBar [data-d="mar"]'); await sleep(700); await fiche(p, 'kioni');
  const b = await p.$$eval('#shB button', l => l.map(x => x.textContent.trim()));
  ok(b[b.length - 1] === 'Retirer du programme', 'dernier bouton : ' + b[b.length - 1]);
  await p.$eval('#shX', e => e.click()); await sleep(500); await skmenu(p);
  const g = await p.$$eval('#crB .skl:not([hidden]) b', l => l.map(x => x.textContent)); ok(g.join() === '📣 Annonce à l\'équipage,👥 Accès,📖 Carnet,🗺️ Le voyage,📊 Ce qui sert,👤 Mon compte', 'rubriques : ' + g);
  ok(await has(p, '#crB form[data-f="news"]') && await has(p, '#crB [data-a="usEcran"]') && await has(p, '#crB [data-a2="vis"]'), 'une commande a disparu');
  ok(!(await p.$$eval('#crB button', l => l.some(x => /base|copie|vitrine/i.test(x.textContent)))), 'mot technique dans un bouton');
  await p.ctx.close();
  const q = await page(); await open(q, { me: 'paul', db: { crew: CREW } }); await enter(q); await q.click('#dayBar [data-d="mar"]'); await sleep(700); await fiche(q, 'kioni');
  ok(!(await has(q, '#shB [data-rm]')), 'équipier : bouton montré');
  return q;
});

T('E384', 'Skipper : les cases suivent le « Type » choisi, et un resto n\'affiche plus rien d\'une rando, qui retrouve tout en redevenant rando (#384)', async () => {
  const p = await page(); await open(p, { me: 'fran', sk: true, db: { ...DBE(), crew: CREW } }); await enter(p); await p.click('#vueB'); await sleep(400); await p.click('#dayBar [data-d="mer"]'); await sleep(600);
  const carte = () => p.$eval('#cards .card[aria-label^="Anogi"]', e => e.textContent), fiche = () => p.$eval('#shB', e => e.textContent);
  const champs = () => p.$eval('#edF', f => ['lvl', 'dur', 'dist', 'dplus', 'need'].filter(n => f.elements[n]).join());
  const ouvre = async () => { await p.$eval('#cards .card[aria-label^="Anogi"]', e => e.click()); await sleep(800); };
  const modifie = async () => { await p.$eval('#shB [data-edit]', e => e.click()); await sleep(600); };
  const type = async v => { await p.select('#edF [name="type"]', v); await sleep(300); };
  const garde = async () => { await p.$eval('#edF .acts button.btn:not(.s)', e => e.click()); await sleep(900); };
  await ouvre(); await modifie();
  const niv = await p.$eval('#edF [name="lvl"]', e => e.value), dur = await p.$eval('#edF [name="dur"]', e => e.value); ok(niv && dur, 'rando sans niveau ni durée');
  await p.$eval('#edF [name="name"]', e => { e.value = 'Anogi essai'; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await type('resto'); ok((await champs()) === '', 'cases de rando sur un resto : ' + await champs());
  ok((await p.$eval('#edF [name="name"]', e => e.value)) === 'Anogi essai', 'la saisie est perdue');
  await type('visite'); ok((await champs()) === 'lvl,dur,dist,dplus,need', 'cases non revenues : ' + await champs());
  /* la photo choisie et le lien tapé suivent aussi, même à moitié saisis */
  const photo = () => p.$eval('#edF', f => f.elements.ph.value + '|' + f.elements.phu.value);
  for (const [v, lien] of [['url', ''], ['', 'https://exemple.org/a.jpg']]) {
    await p.select('#edF [name="ph"]', v); await p.$eval('#edF [name="phu"]', (e, l) => { e.value = l; }, lien);
    await type('resto'); ok((await photo()) === v + '|' + lien, 'photo perdue : ' + await photo()); await type('visite');
  }
  await type('resto');
  /* « Annuler » demande, et la fiche reste comme avant */
  let demande = 0; p.removeAllListeners('dialog'); p.on('dialog', d => { demande++; d.accept(); });
  await p.$eval('#edF [data-a="cancel"]', e => e.click()); await sleep(700);
  ok(demande === 1, 'pas de confirmation'); ok((await fiche()).includes(dur), 'fiche changée par Annuler');
  await modifie(); await type('resto'); await garde();
  const f = await fiche(); ok(f.includes('Resto & bar'), 'pas devenu un resto');
  ok(!(await has(p, '#shB .facts')) && !f.includes('À prévoir') && !f.includes('Tracé'), 'la fiche du resto montre la rando');
  await p.click('#shX'); await sleep(500); ok(!(await carte()).includes(dur) && !(await carte()).includes(niv), 'la carte du resto montre la rando : ' + await carte());
  await shot(p, 'E384-resto');
  await ouvre(); await modifie(); await type('rando');
  ok((await p.$eval('#edF [name="lvl"]', e => e.value)) === niv && (await p.$eval('#edF [name="dur"]', e => e.value)) === dur, 'anciennes valeurs perdues');
  await garde(); ok((await fiche()).includes(dur), 'la rando ne retrouve pas sa durée');
  return p;
});

/* =================== MÉTÉO À EMPORTER (#570) =================== */
/* le service joué dans la page, une réponse par position, à partir d'aujourd'hui ; MT_COUPE : réseau coupé en route */
const meteoJouee = p => p.evaluate(() => { const vrai = window.fetch; window.fetch = (u, o) => { u = String(u); if (!/open-meteo\.com/.test(u)) return vrai(u, o);
  if (window.MT_COUPE && window.MT_COUPE.test(u)) return Promise.reject(new TypeError('coupé')); const n = new URL(u).searchParams.get('latitude').split(',').length;
  const h = []; for (let j = 0; j < 7; j++) { const d = new Date(Date.now() + j * 864e5).toISOString().slice(0, 10); for (let i = 0; i < 24; i++) h.push(d + 'T' + String(i).padStart(2, '0') + ':00'); }
  const un = () => ({ hourly: { time: h, temperature_2m: h.map(() => 20), weather_code: h.map(() => 1), precipitation_probability: h.map(() => 0), wind_speed_10m: h.map(() => window.MT_KN || 13), wind_direction_10m: h.map(() => window.MT_DIR || 315), wind_gusts_10m: h.map(() => (window.MT_KN || 13) + 6), wave_height: h.map(() => .4), wave_direction: h.map(() => 270), ...(window.MT_COURANT && /ocean_current/.test(u) ? { ocean_current_velocity: h.map(() => 1.852), ocean_current_direction: h.map(() => 90) } : {}) }, hourly_units: { ocean_current_velocity: 'km/h' }, elevation: 0 });
  return Promise.resolve(new Response(JSON.stringify(n === 1 ? un() : Array.from({ length: n }, un)))); }; });
const pageMeteo = async p => { await p.evaluate(() => { document.querySelectorAll('.dlg.on').forEach(e => e.classList.remove('on')); }); await p.$eval('#goInfo', e => e.click()); await sleep(700); await p.$eval('#itabs [data-t="meteo"]', e => e.click()); await sleep(900); };
const meteoRangee = p => p.evaluate(async () => (await (await caches.open('meteo-ion27')).keys()).length);
T('E5702', 'Météo à emporter : coupé, « rien n\'a changé » ; téléchargée, carte, mer jamais écrasée ; lisible hors ligne après relance ; ni bouton chez le visiteur', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran' }); await meteoJouee(p); await pageMeteo(p);
  ok(/Rien d'emporté/.test(await txt(p, '#mtZ')), 'départ : ' + await txt(p, '#mtZ'));
  await p.evaluate(() => { window.MT_COUPE = /\/v1\/forecast/; }); await p.$eval('[data-mt="telecharger"]', e => e.click()); await sleep(900);
  ok(/rien n'a changé/.test(await txt(p, '#mtZ')) && !(await meteoRangee(p)), 'coupé : ' + await txt(p, '#mtZ'));
  await p.evaluate(() => { window.MT_COUPE = null; }); await p.$eval('[data-mt="telecharger"]', e => e.click()); await sleep(1500);
  const t = await txt(p, '#mtZ'); ok(/pas pour tous les jours/.test(t) && !/✅/.test(t) && /13 nds/.test(t) && /Jour par jour/i.test(t) && /Pas encore prévu|13 nds/.test(t), 'prêt : ' + t);
  ok(await meteoRangee(p) === 3 && await has(p, '#mtZ .mtcarte svg.mtplan'), 'rangé ou carte absents'); /* les lieux, la dernière carte, les cartes gardées */ await shot(p, 'E5702-meteo');
  ok(await p.$eval('#meteoP', e => e.scrollWidth - e.clientWidth <= 1), 'déborde');
  /* la mer qui ne vient pas n'écrase pas celle qu'on a */
  await p.evaluate(() => { window.MT_COUPE = /marine-api/; }); await p.$eval('[data-mt="telecharger"]', e => e.click()); await sleep(1200);
  ok(/rien n'a changé/.test(await txt(p, '#mtZ')) && !/mer absente/.test(await txt(p, '#mtZ')), 'mer écrasée : ' + await txt(p, '#mtZ'));
  /* la page relue sans la mer, copies du lieu vieillies : la mer gardée reste affichée */
  await p.evaluate(() => { Object.keys(localStorage).filter(k => /ion27:met:/.test(k)).forEach(k => localStorage.removeItem(k)); });
  await p.$eval('#metSel', e => e.dispatchEvent(new Event('change', { bubbles: true }))); await sleep(1500);
  ok(/mer 0,4 m/.test(await txt(p, '#mtZ')) && !/mer absente/.test(await txt(p, '#mtZ')), 'mer masquée : ' + await txt(p, '#mtZ'));
  await p.reload({ waitUntil: 'load' }); await sleep(1500); await p.setOfflineMode(true); await pageMeteo(p);
  const h = await txt(p, '#mtZ'); ok(/pas pour tous les jours/.test(h) && /13 nds/.test(h) && await has(p, '#mtZ .mtcarte svg'), 'hors ligne : ' + h); await p.setOfflineMode(false);
  p.errs = p.errs.filter(e => !/ERR_INTERNET|Failed to fetch|coupé|météo/.test(e));
  const v = await page(); await open(v, { hash: 'v=demo' }); await pageMeteo(v); ok(!(await has(v, '[data-mt="telecharger"]')) && !(await has(v, '#mtZ')), 'bouton chez le visiteur'); v.errs = v.errs.filter(e => !/météo/.test(e));
});

/* météo à emporter : les restes des relectures (#575). La semaine du voyage, pour que les nuits soient prévues. */
const semaine = '2027-08-21T10:00:00+03:00';
const clicMt = async (p, s, attente = 500) => { await p.$eval(s, e => e.dispatchEvent(new MouseEvent('click', { bubbles: true }))); await sleep(attente); };
const notesMet = p => p.evaluate(() => Object.keys(localStorage).filter(k => /ion27:met:/.test(k)).sort().join());
/* « Retirer de ce téléphone » dans « Mes voyages », comme au doigt (la boîte de confirmation est acceptée) */
const retire = async (p, i) => { await p.$eval('#goVoy', e => e.click()); await sleep(700); await p.$eval('[data-vy="aller-ote"][data-id="s' + i + '"]', e => e.click()); await sleep(500); };
const videMet = p => p.evaluate(() => Object.keys(localStorage).filter(k => /ion27:met:/.test(k)).forEach(k => localStorage.removeItem(k)));
T('E5750', 'Retirer le voyage des notes d\'origine : sa météo par escale part, celle des autres voyages reste (#575)', async () => {
  const A = 'premiervoyage001', B = 'autrevoyage00001', p = await page(); await open(p, { me: 'paul' }); await videMet(p);
  await p.evaluate((A, B) => { localStorage.setItem('ion27:premier', A); localStorage.setItem('ion27:voys', JSON.stringify([{ q: 'w', k: A, f: null }, { q: 'w', k: B, f: null }]));
    for (const n of ['ion27:met:abelike', 'ion27:met:kioni:' + A, 'ion27:met:kioni:' + B]) localStorage.setItem(n, '{}'); }, A, B);
  /* un autre voyage retiré : les notes d'origine restent */
  await retire(p, 1);
  ok(await notesMet(p) === 'ion27:met:abelike,ion27:met:kioni:' + A, 'autre voyage retiré : ' + await notesMet(p));
  await p.evaluate(B => localStorage.setItem('ion27:met:kioni:' + B, '{}'), B); await retire(p, 0);
  ok(await notesMet(p) === 'ion27:met:kioni:' + B, 'voyage d\'origine retiré : ' + await notesMet(p));
  return p;
});
T('E5751', 'Météo à emporter, mémoire pleine : l\'échec est dit, jamais « prêt » ; programme et carnet lisibles hors ligne (#575)', async () => {
  const p = await page(); await faireDate(p, semaine);
  await open(p, { sk: true, me: 'fran', db: { crew: CREW, carnet: { c1: { day: 'dim', text: 'Premier bain', img: '', by: 'fran', at: 1 } } } }); await meteoJouee(p); await pageMeteo(p);
  await p.evaluate(() => { window.__put = Cache.prototype.put; Cache.prototype.put = function (r, x) { return /meteo\//.test(r.url || r) ? Promise.reject(new DOMException('plein', 'QuotaExceededError')) : window.__put.call(this, r, x); }; });
  await clicMt(p, '#mtZ [data-mt="telecharger"]', 1500);
  let t = await txt(p, '#mtZ'); ok(/Pas assez de place/.test(t) && !/✅|Prêt pour la mer/.test(t) && !(await meteoRangee(p)), 'cache plein : ' + t);
  /* les lieux se rangent, mais pas la copie lue par l'alerte des nuits */
  await videMet(p);
  await p.evaluate(() => { Cache.prototype.put = window.__put; const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/ion27:met:/.test(k)) throw new DOMException('plein', 'QuotaExceededError'); return s.call(this, k, v); }; });
  await clicMt(p, '#mtZ [data-mt="telecharger"]', 2500);
  t = await txt(p, '#mtZ'); ok(/sauf pour l'alerte de vent des nuits/.test(t) && !/✅|Prêt pour la mer/.test(t), 'notes pleines : ' + t);
  await p.setOfflineMode(true); await p.reload({ waitUntil: 'load' }); await sleep(2000);
  await carnet(p); ok(/Notre semaine/.test(await txt(p, '#cnB')) && /1 souvenir/.test(await txt(p, '#cnB')), 'carnet : ' + await txt(p, '#cnB'));
  ok((await p.$$('#cards .card')).length > 3, 'programme absent'); await p.setOfflineMode(false);
  p.errs = p.errs.filter(e => !/ERR_INTERNET|Failed to fetch|météo|carte|plein|Quota/.test(e));
  return p;
});
T('E5752', 'Météo à emporter : voyage retiré pendant le téléchargement, rien de lui n\'est réécrit (#575)', async () => {
  const K = 'voyagedessai0001', p = await page(); await faireDate(p, semaine); await open(p, { k: K, sk: true, me: 'fran' }); await meteoJouee(p); await pageMeteo(p); await videMet(p);
  await p.evaluate(K => { localStorage.setItem('ion27:voys', JSON.stringify([{ q: 'w', k: K, f: null }])); const f = window.fetch;
    window.__porte = new Promise(r => { window.__lacher = r; }); window.fetch = (u, o) => /open-meteo/.test(String(u)) ? window.__porte.then(() => f(u, o)) : f(u, o); }, K);
  await clicMt(p, '#mtZ [data-mt="telecharger"]');
  ok(/Téléchargement…/.test(await txt(p, '#mtZ')), 'pas en route : ' + await txt(p, '#mtZ'));
  await retire(p, 0); await p.evaluate(() => window.__lacher()); await sleep(2000);
  ok(!(await meteoRangee(p)) && await notesMet(p) === '', 'réécrit : ' + await meteoRangee(p) + ' / ' + await notesMet(p));
  p.errs = p.errs.filter(e => !/météo|carte/.test(e));
  return p;
});
T('E5753', 'Météo à emporter : la prévision d\'avant à côté de la nouvelle ; ancienne ouverte, bandeau, et la nuit lit la dernière (#575)', async () => {
  const p = await page(); await faireDate(p, semaine); await open(p, { sk: true, me: 'fran' }); await meteoJouee(p); await pageMeteo(p);
  await clicMt(p, '#mtZ [data-mt="telecharger"]', 2500);
  ok(!(await has(p, '#mtZ .mtavant')), 'une seule prévision, et déjà une comparaison');
  /* treize heures plus tard, le vent a forci, du sud */
  await p.evaluate(() => { window.__avance(13 * 36e5); window.MT_KN = 27; window.MT_DIR = 180; });
  await clicMt(p, '#mtZ [data-mt="telecharger"]', 2500);
  const t = await txt(p, '#mtZ'), av = await p.$$eval('#mtZ .mtavant', l => l.map(e => e.textContent));
  ok(/27 nds/.test(t) && av.some(x => /\d h.*: 13 nds/.test(x)), 'comparaison : ' + av.join(' | '));
  await clicMt(p, '#mtZ [data-mt="voir"][data-i="1"]');
  ok(/Tu lis une prévision ancienne/.test(await txt(p, '#mtZ .mtancien')) && /13 nds/.test(await txt(p, '#mtZ')), 'bandeau : ' + await txt(p, '#mtZ'));
  await marqueur(p, 'sarakiniko'); await sleep(1500);
  ok(/Vent exposé prévu cette nuit : 27 nœuds/.test(await txt(p, '#shelB')), 'nuit : ' + await txt(p, '#shelB'));
  p.errs = p.errs.filter(e => !/météo|carte/.test(e));
  return p;
});

T('E692', 'Carte du vent : escales nommées, jours, heures, escale touchée, courant et ancienne prévision, hors ligne ; sans courant, rien (#692)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran' }); await meteoJouee(p); await pageMeteo(p);
  const clic = async s => { await p.$eval(s, e => e.dispatchEvent(new MouseEvent('click', { bubbles: true }))); await sleep(500); };
  const carte = () => txt(p, '#mtZ .mtcarte'), telecharge = async () => { await p.$eval('[data-mt="telecharger"]', e => e.click()); await sleep(2500); };
  await telecharge(); let t = await carte();
  /* chaque escale a son repère nommé ; la place manquant, la plupart des noms sont écrits, ceux des ports toujours */
  const nommees = async () => await has(p, '#mtZ .mtplan .carl[aria-label="Abelike"]') && (await p.$$eval('#mtZ .mtplan text.nom', l => l.length)) >= 12 && /Ligia/.test(await carte());
  ok(await nommees() && /13 nds, de nord-ouest|13 nds, d/.test(t) && /Open-Meteo/.test(t) && !/Courant|courant/.test(await txt(p, '#mtZ')), 'sans courant : ' + t.slice(0, 300));
  /* une demi-journée plus tard, avec des courants : deux prévisions, deux cartes */
  await p.evaluate(() => { window.MT_COURANT = true; const N = Date.now; Date.now = () => N() + 13 * 36e5; }); await telecharge();
  t = await carte(); ok(/la dernière/.test(t) && await has(p, '#mtZ [data-carm="cur"]'), 'courant absent : ' + t.slice(0, 300));
  await clic('#mtZ [data-carm="cur"]'); ok(/courant de 1 nd/.test(await carte()), 'courant : ' + (await carte()).slice(0, 200));
  ok(/courant 1 nd vers E/.test(await txt(p, '#mtZ')), 'réponses : ' + (await txt(p, '#mtZ')).slice(0, 300));
  await clic('#mtZ [data-carm="vent"]');
  /* la houle : sa vue, sa hauteur et d'où elle vient ; venue d'ouest, la pointe va à l'est */
  await clic('#mtZ [data-carm="houle"]'); ok(/houle de 0,4 m, d'ouest/.test(await carte()) && await p.$eval('#mtZ .mtplan path.past', e => e.getAttribute('transform')) === 'rotate(90)', 'houle : ' + (await carte()).slice(0, 200));
  ok(/mer 0,4 m d'ouest/.test(await txt(p, '#mtZ')), 'réponses, houle : ' + (await txt(p, '#mtZ')).slice(0, 300));
  await clic('#mtZ [data-carm="vent"]');
  const jours = await p.$$eval('#mtZ [data-carj]', l => l.map(e => e.dataset.carj)); ok(jours.length >= 6, 'jours : ' + jours.length);
  await clic('#mtZ [data-carj="' + jours[2] + '"]'); await clic('#mtZ [data-carh="5"]'); ok(/15 h à 18 h/.test(await carte()), 'heure : ' + (await carte()).slice(0, 200));
  await clic('#mtZ .mtplan .carl'); ok(await has(p, '#mtZ .mtesc table') && /Courant/.test(await txt(p, '#mtZ .mtesc')), 'escale : ' + await carte());
  await shot(p, 'E692-carte');
  ok(await p.$eval('#meteoP', e => e.scrollWidth - e.clientWidth <= 1), 'déborde');
  await clic('#mtZ [data-carp="1"]'); t = await carte(); ok(/1 sur 2 gardées/.test(t) && !(await has(p, '#mtZ [data-carm="cur"]')) && await has(p, '#mtZ .mtplan'), 'ancienne : ' + t.slice(0, 300));
  await p.reload({ waitUntil: 'load' }); await sleep(1500); await p.setOfflineMode(true); await pageMeteo(p);
  ok(await has(p, '#mtZ .mtplan') && await nommees(), 'hors ligne : ' + await carte()); await p.setOfflineMode(false);
  p.errs = p.errs.filter(e => !/ERR_INTERNET|Failed to fetch|météo|image de la carte|carte/.test(e));
});

/* le service de carte joué dans la page : l'image se fait avec un fond vide, ou rate */
const imageJouee = (p, rate) => p.evaluate(rate => { window.maplibregl = { Map: class { constructor(o) { this.c = document.createElement('canvas'); this.c.width = 680; this.c.height = 760; o.container.appendChild(this.c); }
  on(e, f) { if (rate && e === 'error') setTimeout(() => f({ error: { message: 'carreau' } }), 50); } once(e, f) { if (!rate) setTimeout(f, 50); } areTilesLoaded() { return true; } getCanvas() { return this.c; } remove() {} } }; }, rate);
T('E6920', 'Carte du vent : image gardée et relue hors ligne ; ratée, le dessin des côtes le dit ; la pointe montre où va le vent (#692)', async () => {
  for (const rate of [false, true]) {
    const p = await page(); await open(p, { sk: true, me: 'fran' }); await meteoJouee(p); await imageJouee(p, rate); await pageMeteo(p);
    await p.$eval('[data-mt="telecharger"]', e => e.click()); await sleep(2500);
    if (rate) ok(!(await has(p, '#mtZ .mtplan image')) && /Dessin simplifié/.test(await txt(p, '#mtZ .mtcarte')), 'ratée : ' + (await txt(p, '#mtZ .mtcarte')).slice(0, 200));
    else { ok(await has(p, '#mtZ .mtplan image'), 'pas d\'image');
      /* le service joué donne un vent de nord-ouest (315) : la pointe va au sud-est (135) */
      ok(await p.$eval('#mtZ .mtplan path.past', e => e.getAttribute('transform')) === 'rotate(135)', 'sens de la flèche');
      await p.reload({ waitUntil: 'load' }); await sleep(1500); await p.setOfflineMode(true); await pageMeteo(p);
      ok(await has(p, '#mtZ .mtplan image'), 'image perdue hors ligne'); await p.setOfflineMode(false); }
    p.errs = p.errs.filter(e => !/ERR_INTERNET|Failed to fetch|météo|carte/.test(e)); await p.close();
  }
});

T('E691', 'Météo : chaque lieu téléchargé se choisit dans « Où » ; « pas celle de ta semaine » la veille, plus le premier jour (#691)', async () => {
  for (const [iso, avant] of [['2027-08-20T10:00:00+03:00', true], ['2027-08-21T10:00:00+03:00', false]]) {
    const p = await page(); await faireDate(p, iso); await open(p, { sk: true, me: 'fran' }); await meteoJouee(p); await pageMeteo(p);
    ok(/pas celle de ta semaine/.test(await txt(p, '#mtZ')) === avant, iso + ' : ' + (await txt(p, '#mtZ')).slice(0, 120));
    await p.$eval('[data-mt="telecharger"]', e => e.click()); await sleep(1500);
    const n = +((await txt(p, '#mtZ')).match(/(\d+) lieux? sur (\d+)/) || [])[2], o = await p.$$eval('#metSel option', l => l.map(e => e.value));
    ok(n > 1 && o.length === n && new Set(o).size === n, 'téléchargés ' + n + ', au choix ' + o.length);
    await p.close();
  }
});

T('E647', 'Proposer un lieu : même écran depuis la carte et une journée, distance sur chaque ligne, 3 MN puis 8, fiche ouverte en haut, épingle retirée à la fermeture (#647)', async () => {
  const vus = []; const nomi = [/nominatim/, u => { const [x0, y0, x1, y1] = decodeURIComponent((u.match(/viewbox=([^&]+)/) || [])[1]).split(',').map(Number); vus.push([x0, y0, x1, y1]);
    const la = (y0 + y1) / 2, lo = (x0 + x1) / 2; return [{ lat: String(la + .02), lon: String(lo), name: 'Taverne Loin', display_name: 'Taverne Loin, Essai', category: 'amenity', type: 'restaurant' }, { lat: String(la + .004), lon: String(lo), name: 'Taverne Près', display_name: 'Taverne Près, Essai', category: 'amenity', type: 'restaurant' }]; }];
  MOCK.unshift(nomi);
  try {
    const p = await page(); await open(p, { me: 'paul', db: DBE() }); await enter(p);
    await p.click('#ideaB'); await sleep(600); ok(/Proposer un lieu/.test(await txt(p, '#shB h2')), 'carte : pas le bon écran');
    await p.$eval('#xpNear', e => { e.value = 'kioni'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(6000);
    const titre = () => txt(p, '#shB .xpb b'), dist = () => p.$$eval('#shB .xpi .xpd', l => l.map(e => e.textContent));
    ok(/à moins de 3 MN de Kioni/.test(await titre()), 'titre : ' + await titre());
    ok((await dist()).length >= 2 && (await dist()).every(d => /MN|tout près/.test(d)), 'distances : ' + await dist());
    ok(await has(p, '#ov circle.xpr'), 'pas de cercle');
    ok(await p.$eval('#sheet', e => e.getBoundingClientRect().top > innerHeight * .3), 'la carte n\'est pas visible au-dessus');
    ok(vus.every(b => Math.abs(b[3] - b[1]) < .11), 'plus de 3 MN demandés : ' + JSON.stringify(vus[0]));
    vus.length = 0; await p.$eval('#shB [data-xl]', e => e.click()); await sleep(6000);
    ok(/à moins de 8 MN/.test(await titre()) && vus.some(b => Math.abs(b[3] - b[1]) > .25), 'élargir : ' + await titre()); ok(!(await has(p, '#shB [data-xl]')), '« plus loin » reste à 8 MN');
    await p.click('#shX'); await sleep(600); ok(!(await has(p, '#ov .xppin')), 'épingle restée après fermeture');
    /* « Montrer l'endroit » puis « Placer ici » : la fiche s'ouvre en haut (#641) */
    await p.click('#ideaB'); await sleep(500); await p.$eval('#shB [data-xmap]', e => e.click()); await sleep(600); await p.mouse.click(150, 300); await sleep(500); await p.click('#placeOk'); await sleep(900);
    ok(await has(p, '#ideaF') && await p.$eval('#sheet', e => e.scrollTop) === 0, 'fiche ouverte plus bas');
    await p.click('#shX'); await sleep(500);
    /* depuis une journée : le même écran, le jour gardé */
    await p.click('#vueB'); await sleep(400); await p.click('#dayBar [data-d="lun"]'); await sleep(600);
    await p.$eval('#cards [data-jadd="lun"]', e => e.click()); await sleep(1200); ok(/Proposer un lieu/.test(await txt(p, '#shB h2')) && /lun/i.test(await txt(p, '#shB .edh')), 'journée : ' + await txt(p, '#shB .edh'));
    await p.$eval('#shB [data-xn]', e => e.click()); await sleep(600); ok(await p.$eval('#ideaF [name="day"]', e => e.value) === 'lun', 'jour perdu');
    return p;
  } finally { MOCK.splice(MOCK.indexOf(nomi), 1); }
});

T('E6470', 'Proposer un lieu : aucune saisie perdue (idée sans jour qui attend, « Montrer l\'endroit », nom tapé pendant l\'arrivée des résultats ou introuvable, hors ligne) (#647)', async () => {
  const lente = [/nominatim/, () => new Promise(r => setTimeout(() => r([]), 2500))], vide = [/photon\.komoot/, () => ({ features: [] })];
  MOCK.unshift(lente, vide);
  try {
    const p = await page(); await open(p, { me: 'paul', db: DBE() }); await enter(p);
    const quoi = () => p.$eval('#ideaF [name="t"]', e => e.value), clic = async s => { await p.$eval(s, e => e.click()); await sleep(600); };
    const questions = []; p.on('dialog', d => { questions.push(d.message()); d.dismiss().catch(() => {}); });
    const autour = async v => { await p.$eval('#xpNear', (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, v); await sleep(300); };
    /* le nom tapé pendant que les résultats arrivent reste */
    await clic('#ideaB'); await autour('kioni'); await p.click('#xpQ'); await p.type('#xpQ', 'Chez Zzz'); await sleep(5000);
    ok(await p.$eval('#xpQ', e => e.value === 'Chez Zzz' && document.activeElement === e), 'nom tapé effacé');
    /* introuvable, autour d'un point posé à la main : le nom et le point suivent dans la fiche */
    await autour('__pin'); await sleep(400); ok(await cls(p, '#placeB', 'on'), 'pas de placement'); await p.mouse.click(150, 300); await sleep(900); ok(!(await cls(p, '#placeB', 'on')), 'point pas posé'); await sleep(6000); await clic('#xpBL'); ok(/Ton point/.test(await p.$eval('#xpNear', e => e.selectedOptions[0].text)), 'avant recherche : ' + await p.$eval('#xpNear', e => e.selectedOptions[0].text)); await p.$eval('#xpQ', e => { e.value = 'Chez Zzz'; e.form.requestSubmit(); }); await sleep(6000);
    ok(/Ton point/.test(await p.$eval('#xpNear', e => e.selectedOptions[0].text)), 'point oublié dans « Autour de » : ' + await p.$eval('#xpNear', e => e.selectedOptions[0].text) + ' / ' + await txt(p, '#shB .edb'));
    await clic('#shB [data-xn]'); ok(await quoi() === 'Chez Zzz', 'nom : ' + await quoi()); ok(/Placée|Déplacer|placé/i.test(await txt(p, '#ideaF')), 'point perdu : ' + await txt(p, '#ideaF'));
    /* depuis la fiche, un autre nom introuvable remplace l'ancien */
    await clic('#shB [data-a3]'); await p.$eval('#xpQ', e => { e.value = 'Chez Yyy'; }); await clic('#shB [data-xn]'); ok(await quoi() === 'Chez Yyy', 'ancien nom revenu : ' + await quoi());
    /* une idée sans jour attend : rouvrir « Proposer » ne la jette pas, et elle revient après l'envoi d'une autre */
    await clic('#shB [data-a3]'); await p.click('#shX'); await sleep(600); ok(await has(p, '#ideaF'), 'la saisie ne revient pas'); await clic('#shB [data-a3]');
    await clic('#ideaB'); ok(await has(p, '#shB [data-xb]'), '« Revenir à mon idée » disparu');
    await clic('#shB [data-xb]'); ok(await quoi() === 'Chez Yyy', 'saisie perdue : ' + await quoi());
    /* « Montrer l'endroit » puis « Placer ici » : la fiche remplie ne se ferme pas sans demander */
    await clic('#shB [data-a3]'); await clic('#shB [data-xmap]'); await p.mouse.click(150, 300); await sleep(500); await clic('#placeOk');
    questions.length = 0; await p.click('#shX'); await sleep(600); ok(questions.length === 1 && await has(p, '#ideaF'), 'fermée sans demander');
    /* un mot déjà cherché ne reste pas dans le champ quand on change de zone */
    await p.evaluate(() => document.querySelector('#shX').click()); await sleep(600);
    const p3 = await page(); await open(p3, { me: 'paul', db: DBE() }); await enter(p3); const c3 = async s => { await p3.$eval(s, e => e.click()); await sleep(600); };
    await c3('#ideaB'); await p3.$eval('#xpQ', e => { e.value = 'mot cherché'; e.form.requestSubmit(); }); await sleep(5000);
    await p3.$eval('#xpNear', e => { e.value = 'kioni'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(900);
    ok(await p3.$eval('#xpQ', e => e.value) === '', 'ancien mot resté dans le champ');
    /* une idée attend, on en envoie une autre : la première revient */
    await c3('#shB [data-xn]'); await p3.$eval('#ideaF [name="t"]', e => { e.value = 'En attente'; e.dispatchEvent(new Event('input', { bubbles: true })); }); await c3('#shB [data-a3]');
    await c3('#ideaB'); await c3('#shB [data-xn]'); await p3.$eval('#ideaF', f => { f.elements.t.value = 'Envoyée'; f.elements.near.value = 'kioni'; f.requestSubmit(); }); await sleep(900);
    ok(await has(p3, '#ideaF') && await p3.$eval('#ideaF [name="t"]', e => e.value) === 'En attente', 'la saisie en attente ne revient pas');
    /* sans réseau, le nom validé se propose quand même */
    const p2 = await page(); await open(p2, { me: 'paul', db: DBE() }); await enter(p2); await p2.$eval('#ideaB', e => e.click()); await sleep(600);
    await p2.setOfflineMode(true); await p2.$eval('#xpQ', e => { e.value = 'Sans réseau'; e.form.requestSubmit(); }); await sleep(800);
    ok(await has(p2, '#xpR [data-xn]'), 'hors ligne : pas de « Proposer quand même »'); await p2.setOfflineMode(false);
    return p;
  } finally { MOCK.splice(MOCK.indexOf(lente), 1); MOCK.splice(MOCK.indexOf(vide), 1); }
});

T('E666', 'Lieu trouvé : « Google Maps » porte sur le nom et l\'adresse, sinon le point ; un ancien lien enregistré mène au point ; les distances ne cachent aucun numéro (#666)', async () => {
  const B = 'https://www.google.com/maps/search/?api=1&query=';
  const nomi = [/nominatim/, u => { const [x0, y0, x1, y1] = decodeURIComponent((u.match(/viewbox=([^&]+)/) || [])[1]).split(',').map(Number), la = (y0 + y1) / 2, lo = (x0 + x1) / 2;
    return Array.from({ length: 10 }, (_, i) => ({ lat: String(la + .003 * (i % 4) - .004), lon: String(lo + .004 * (i % 5) - .006), name: 'Taverne ' + i, display_name: 'Taverne ' + i + ', Essai', category: 'amenity', type: 'restaurant', address: i ? {} : { road: 'Rue du Port', village: 'Kioni', postcode: '28301', country: 'Grèce' } })); }];
  MOCK.unshift(nomi);
  try {
    const db = DBE(); db.ideas = { vieux: { t: 'Vieux lien', cat: 'resto', note: '', url: B + encodeURIComponent('Vieux lien @38.44740,20.69450'), img: '', near: 'kioni', la: 38.4474, lo: 20.6945, by: 'paul', at: 1, likes: {} } };
    const p = await page(); await open(p, { me: 'paul', db }); await enter(p);
    await p.$eval('#ideaB', e => e.click()); await sleep(600); await p.$eval('#xpNear', e => { e.value = 'kioni'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(6000);
    const liens = await p.$$eval('#shB .xpi', l => l.map(e => [e.querySelector('b').textContent.replace(/^\d+\. /, ''), e.querySelector('.xpdet a').href]));
    const lien = n => liens.find(x => x[0] === n)[1];
    ok(lien('Taverne 0') === B + encodeURIComponent('Taverne 0, Rue du Port, 28301 Kioni, Grèce'), 'avec adresse : ' + lien('Taverne 0'));
    ok(/query=\d+\.\d{5},\d+\.\d{5}$/.test(lien('Taverne 1')), 'sans adresse : ' + lien('Taverne 1'));
    const heurts = await p.evaluate(() => { const r = e => e.getBoundingClientRect(), t = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      const ronds = [...document.querySelectorAll('#ov g.mk[data-id^="xp:"] circle:nth-child(2)')].map(r), et = [...document.querySelectorAll('#ov g.xpkm')].map(r);
      return { n: ronds.length, e: et.length, h: et.filter((a, i) => ronds.some(b => t(a, b)) || et.some((b, j) => j !== i && t(a, b))).length }; });
    ok(heurts.n >= 10 && heurts.e > 2 && heurts.h === 0, 'étiquettes : ' + JSON.stringify(heurts));
    await p.$eval('#shX', e => e.click()); await sleep(500); await ctab(p, 'ideas'); await sleep(500); await p.$eval('#crB [data-a="showIdea"][data-id="vieux"]', e => e.click()); await sleep(600);
    ok(await p.$eval('#shB a[href*="google.com/maps"]:not(.gml)', e => e.href) === B + '38.44740,20.69450', 'ancien lien : ' + await p.$eval('#shB', e => e.innerHTML.slice(0, 400)));
    return p;
  } finally { MOCK.splice(MOCK.indexOf(nomi), 1); }
});

T('E668', 'Nouveau spot depuis une journée : le même écran de recherche, ports et baies en plus ; le lieu choisi remplit la fiche ; fermer ramène à la journée telle que tapée (#668)', async () => {
  const vus = []; const nomi = [/nominatim/, u => { const q = decodeURIComponent((u.match(/[?&]q=([^&]+)/) || [])[1] || ''); vus.push(q);
    const [x0, y0, x1, y1] = decodeURIComponent((u.match(/viewbox=([^&]+)/) || [])[1]).split(',').map(Number), la = (y0 + y1) / 2, lo = (x0 + x1) / 2;
    return q === 'marina' ? [{ lat: String(la + .004), lon: String(lo), name: 'Marina Essai', display_name: 'Marina Essai, Essai', category: 'leisure', type: 'marina' }] : []; }];
  MOCK.unshift(nomi);
  try {
    const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await enter(p);
    await p.click('#dayBar [data-d="lun"]'); await sleep(700); await p.$eval('#cards [data-eday="lun"]', e => e.click()); await sleep(500);
    await p.$eval('#dayF [name="t"]', e => { e.value = 'Lundi changé'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    const titre = () => p.$eval('#dayF [name="t"]', e => e.value).catch(() => null), chercher = async () => { await p.$eval('#shB [data-a="newSpot"]', e => e.click()); await sleep(9000); };
    await chercher(); ok(/Nouveau spot/.test(await txt(p, '#shB h2')), 'pas l’écran de recherche : ' + await txt(p, '#shB h2'));
    ok(await has(p, '#xpQ') && await has(p, '#shB [data-xc="port"]') && await has(p, '#shB [data-xc="baie"]') && !(await has(p, '#shB [data-xn]')), 'recherche, genres ou boutons');
    ok(vus.includes('marina') && vus.includes('bay'), 'marinas et baies non demandées : ' + vus);
    ok(!(await has(p, '#shB [data-xm]')) && !(await has(p, '#xpNear option[value="__pin"]')) && !(await has(p, '#shB [data-xc="pharma"]')), 'sortie vers la carte seule ou genre de commerce');
    /* la carte reste touchable au-dessus : ni « Proposer » ni un repère ne remplacent la recherche */
    await p.$eval('#ideaB', e => e.click()); await sleep(400); await p.evaluate(() => { const m = document.querySelector('#ov g.mk:not([data-id^="xp:"])'); if (m) m.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); await sleep(600);
    ok(/Nouveau spot/.test(await txt(p, '#shB h2')), 'la carte a remplacé la recherche : ' + await txt(p, '#shB h2'));
    await p.$eval('#shX', e => e.click()); await sleep(600); ok(await titre() === 'Lundi changé', 'fermer ne ramène pas à la journée : ' + await titre());
    await chercher(); await p.$eval('#shB [data-xi]', e => e.click()); await sleep(900);
    const v = n => p.$eval('#edF [name="' + n + '"]', e => e.value);
    ok(await v('name') === 'Marina Essai' && await v('type') === 'port', 'fiche : ' + await v('name') + ' / ' + await v('type'));
    await p.$eval('#edF', f => f.requestSubmit()); await sleep(900);
    ok(await titre() === 'Lundi changé' && /Marina Essai/.test(await txt(p, '#dayF .seqL')), 'spot absent de la journée');
    /* quitter par l'accueil pendant la recherche : la question est posée */
    let demandes = 0; p.on('dialog', () => demandes++);
    await p.$eval('#cards [data-eday="lun"]', e => e.click()).catch(() => {}); await sleep(900);
    if (!(await has(p, '#dayF'))) { await p.click('#dayBar [data-d="lun"]'); await sleep(700); await p.$eval('#cards [data-eday="lun"]', e => e.click()); await sleep(500); }
    await p.$eval('#dayF [name="t"]', e => { e.value = 'Encore'; e.dispatchEvent(new Event('input', { bubbles: true })); }); await chercher();
    await p.evaluate(() => document.querySelector('[data-home]').click()); await sleep(600); ok(demandes === 1, 'quitté sans demander : ' + demandes);
    return p;
  } finally { MOCK.splice(MOCK.indexOf(nomi), 1); }
});

T('E689', 'Nouveau spot : bouton Navily, cases vides complétées et marquées « à vérifier », photos libres au choix avec crédit, photo du téléphone dès la création (#689)', async () => {
  const nomi = [/nominatim/, u => { const q = decodeURIComponent((u.match(/[?&]q=([^&]+)/) || [])[1] || ''), [x0, y0, x1, y1] = decodeURIComponent((u.match(/viewbox=([^&]+)/) || [])[1]).split(',').map(Number), la = (y0 + y1) / 2, lo = (x0 + x1) / 2;
    return q === 'beach' ? [{ lat: String(la), lon: String(lo), name: 'Plage de Saint-Essai', display_name: 'Plage de Saint-Essai, Essai', category: 'natural', type: 'beach' }] : q === 'restaurant' ? [{ lat: String(la), lon: String(lo), name: 'Chez Un', display_name: 'Chez Un', category: 'amenity', type: 'restaurant' }] : []; }];
  const wiki = [/fr\.wikipedia\.org\/w\/api/, () => ({ query: { pages: { 1: { title: 'Saint-Essai', extract: 'Saint-Essai est une commune. Elle a un port.', fullurl: 'https://fr.wikipedia.org/wiki/Essai', coordinates: [{ lat: 38.6, lon: 20.9 }] } } } })];
  const com = [/commons\.wikimedia\.org/, () => ({ query: { pages: Object.fromEntries([1, 2, 3].map(i => [i, { imageinfo: [{ mime: 'image/jpeg', thumburl: 'https://upload.wikimedia.org/essai' + i + '.jpg', extmetadata: { Artist: { value: 'Auteur ' + i } } }] }])) } })];
  MOCK.unshift(nomi, wiki, com);
  try {
    const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await enter(p);
    await p.click('#dayBar [data-d="lun"]'); await sleep(700); await p.$eval('#cards [data-eday="lun"]', e => e.click()); await sleep(500);
    await p.$eval('#shB [data-a="newSpot"]', e => e.click()); await sleep(9000); await p.$eval('#shB [data-xc="plage"]', e => e.click()); await sleep(500);
    await p.evaluate(() => [...document.querySelectorAll('#shB .xpi')].find(x => /Plage de Saint-Essai/.test(x.textContent)).querySelector('[data-xi]').click()); await sleep(6000);
    const v = n => p.$eval('#edF [name="' + n + '"]', e => e.value);
    ok(/^Saint-Essai : Saint-Essai est une commune/.test(await v('desc')) && /1 resto/.test(await v('serv')) && /à vérifier/.test(await v('warn')) && await v('moor') === '', 'cases : ' + [await v('desc'), await v('serv'), await v('warn')].join(' | '));
    ok(await has(p, '#edF [data-navily]'), 'pas de bouton Navily');
    ok(await p.$$eval('#edPh [data-edphi]', l => l.length) === 3, 'pas trois photos au choix');
    await p.$eval('#edPh [data-edphi="1"]', e => e.click()); await sleep(300);
    ok(await v('ph') === 'url' && await v('phu') === 'https://upload.wikimedia.org/essai2.jpg' && /^Photo : Auteur 2/m.test(await v('tip')), 'photo : ' + await v('phu') + ' / ' + await v('tip'));
    await p.$eval('#edPh [data-edphi="2"]', e => e.click()); await sleep(300); ok((await v('tip')).match(/Photo : /g).length === 1 && /Auteur 3/.test(await v('tip')), 'crédit doublé : ' + await v('tip'));
    ok(await has(p, '#edF #cvPhB'), 'pas de photo du téléphone à la création');
    await (await p.$('#cvPhF')).uploadFile('photos/' + fs.readdirSync('photos').find(f => /\.jpe?g$/.test(f))); await sleep(2500);
    ok(!/Photo : /.test(await v('tip')), 'crédit du web resté sur la photo du téléphone : ' + await v('tip'));
    /* le type change, la fiche se redessine : cases et photos reviennent */
    await p.select('#edF [name="type"]', 'bain'); await sleep(6000);
    ok(/1 resto/.test(await v('serv')) && await p.$$eval('#edPh [data-edphi]', l => l.length) === 3, 'perdu au changement de type');
    await p.$eval('#edF button:not([type])', e => e.click()); await sleep(1500);
    const db = await DB(p), [id, spot] = Object.entries(db.prog || {}).find(([, x]) => x.name === 'Plage de Saint-Essai') || [], ph = (db.voyage || {})['ph-' + id];
    ok(spot && ph && ph.o === (spot.ph || '') && /^data:image/.test((db.voyage[ph.im] || {}).img || ''), 'photo du téléphone perdue à l\'enregistrement : ' + JSON.stringify([id, spot && spot.ph, ph]));
    return p;
  } finally { for (const m of [nomi, wiki, com]) MOCK.splice(MOCK.indexOf(m), 1); }
});

T('E6380', 'Programme au téléphone (#638) : le doigt posé sur le texte d\'un résumé fait défiler la liste, et passe à la carte suivante', async () => {
  const p = await page(); await p.setViewport({ width: 412, height: 860, isMobile: true, hasTouch: true }); await open(p, { me: 'lea', db: { crew: { lea: { name: 'Léa' } } }, essai: true }); await entre(p);
  await onglet(p, '#goProg'); await sleep(800);
  const cdp = await p.createCDPSession();
  /* un vrai glissé, depuis le milieu du texte du résumé de la semaine : un défilement posé par script ne verrait pas le blocage */
  const glisse = async (dx, dy) => {
    const [x, y] = await p.$$eval('#cards .card.ovc .bd', a => { const r = a.find(e => e.querySelector('.wk')).getBoundingClientRect(); return [r.left + r.width / 2, Math.min(r.top + r.height / 2, innerHeight - 120)]; });
    const doigt = async (type, k) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x - dx * (k - .5), y: y - dy * (k - .5) }] });
    await doigt('touchStart', 0); for (let i = 1; i <= 10; i++) { await doigt('touchMove', i / 10); await sleep(16); } await doigt('touchEnd', 1); await sleep(900);
  };
  const amener = () => p.$$eval('#cards .card', a => { const c = a.find(e => e.querySelector('.wk')), l = c.parentElement, liste = document.getElementById('app').classList.contains('liste'); if (liste) l.scrollTop = c.offsetTop - 12; else l.scrollTo({ left: c.offsetLeft - (l.clientWidth - c.offsetWidth) / 2, behavior: 'instant' }); });
  const ou = () => p.$eval('#cards', l => [Math.round(l.scrollLeft), Math.round(l.scrollTop)]);
  for (const liste of [true, false]) {
    if ((await cls(p, '#app', 'liste')) !== liste) { await p.click('#vueB'); await sleep(800); }
    await amener(); await sleep(900);
    const a = await ou(); await glisse(liste ? 0 : 240, liste ? 240 : 0); const b = await ou(), i = liste ? 1 : 0;
    ok(b[i] > a[i] + 50, (liste ? 'liste' : 'cartes') + ' : rien ne défile, ' + a + ' → ' + b);
  }
  /* sur petit écran, le résumé plus haut que sa carte défile toujours */
  await p.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true }); await sleep(800); await amener(); await sleep(900);
  const haut = () => p.$$eval('#cards .card.ovc .bd', a => { const e = a.find(x => x.querySelector('.wk')); return [e.scrollHeight - e.clientHeight, e.scrollTop]; });
  const h = await haut(); ok(h[0] > 20, 'le résumé ne déborde pas : ' + h); await glisse(0, 120); ok((await haut())[1] > 20, 'le résumé ne défile plus : ' + await haut());
  /* même règle pour la liste des nouveautés de l'accueil, prise dans l'écran qui défile */
  ok((await p.evaluate(() => { const d = document.createElement('div'); d.className = 'vul'; document.getElementById('todoH').appendChild(d); const v = getComputedStyle(d).overscrollBehaviorY; d.remove(); return v; })) === 'auto', 'nouveautés : défilement retenu');
  return p;
});

/* ---------- rester une nuit de plus (#696) ---------- */
const resteOuvre = async (p, d) => { await choisit(p, d); await p.$eval('#cards [data-reste="' + d + '"]', e => e.click()); await sleep(600); };
const resteOui = async p => { await p.$eval('#shB [data-a="rok"]', e => e.click()); await sleep(1200); };
const resume = p => p.$eval('#cards .card.ovc', e => e.innerText);
const barre = async (p, d) => (await milles(p, d)).replace(/'/g, '’');
T('E6960', 'Rester une nuit de plus : aperçu avant d\'écrire, jour sur place, lendemain à revoir, retour à l\'identique (#696, #698)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await ouvreCarte(p);
  await choisit(p, 'mer'); const avant = await resume(p), m0 = await milles(p, 'jeu');
  ok(/Rester à Kioni une nuit de plus/.test(avant), 'bouton : ' + avant);
  await resteOuvre(p, 'mer'); const apercu = await txt(p, '#shB');
  ok(/On reste à Kioni mercredi/.test(apercu) && /Gidaki, Vathy, Sarakiniko/.test(apercu) && /au lieu de/.test(apercu) && /option longue/.test(apercu), 'aperçu : ' + apercu);
  await p.$eval('#shB [data-a="rcancel"]', e => e.click()); await sleep(600); ok(await resume(p) === avant, 'renoncer a changé la journée');
  await resteOuvre(p, 'mer'); await resteOui(p); await choisit(p, 'mer');
  const apres = await resume(p); ok(/On reste à Kioni/.test(apres) && /Nuit : Kioni/.test(apres) && !/Départ de Kioni/.test(apres), 'sur place : ' + apres);
  ok(/ancre/.test(await barre(p, 'mer')), 'barre : ' + await barre(p, 'mer')); ok(await milles(p, 'jeu') !== m0, 'jeudi inchangé');
  await choisit(p, 'mar'); ok(/Nuit : Kioni/.test(await resume(p)), 'la veille a perdu sa nuit');
  await choisit(p, 'jeu'); const j = await resume(p); ok(/Horaires à revoir/.test(j), 'jeudi : ' + j); ok(!/Option longue/.test(j), 'option longue encore là');
  await choisit(p, 'mer'); await p.$eval('#cards [data-revenir="mer"]', e => e.click()); await sleep(1200); await choisit(p, 'mer');
  ok(await resume(p) === avant, 'retour : ' + await resume(p)); ok(await milles(p, 'jeu') === m0, 'jeudi non rétabli');
  return p;
});
T('E6961', 'Rester deux nuits de suite : retour dans l\'ordre ; vendredi refusé ; sorties gardées (#696)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await ouvreCarte(p);
  await resteOuvre(p, 'mer'); await p.$eval('#shB [data-garde]', e => e.click()); await sleep(300); await resteOui(p);
  await resteOuvre(p, 'jeu'); await resteOui(p);
  await choisit(p, 'jeu'); ok(/On reste à Kioni/.test(await resume(p)) && /Nuit : Kioni/.test(await resume(p)), 'troisième nuit : ' + await resume(p));
  await choisit(p, 'mer'); await p.$eval('#cards [data-revenir="mer"]', e => e.click()); await sleep(700);
  ok(/On reste à Kioni/.test(await resume(p)), 'mercredi défait avant jeudi');
  await choisit(p, 'jeu'); await p.$eval('#cards [data-revenir="jeu"]', e => e.click()); await sleep(1200);
  await choisit(p, 'mer'); await p.$eval('#cards [data-revenir="mer"]', e => e.click()); await sleep(1200);
  await choisit(p, 'mer'); ok(/Sarakiniko/.test(await resume(p)), 'mercredi non rétabli');
  await choisit(p, 'ven'); await p.$eval('#cards [data-reste="ven"]', e => e.click()); await sleep(500);
  ok(/Impossible de rester vendredi/.test(await txt(p, '#shB')), 'vendredi : ' + await txt(p, '#shB')); ok(!(await has(p, '#shB [data-a="rok"]')), 'validation possible vendredi');
  return p;
});
T('E6962', 'Rester une nuit de plus : l\'équipier lit la journée, sans bouton (#696)', async () => {
  const days = { mer: { t: 'On reste à Kioni', horaires: [], seq: ['kioni'], reste: { ou: 'kioni', at: 1, sig: '["On reste à Kioni",[],["kioni"]]', sortis: [], avant: {} } } };
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW, days } }); await ouvreCarte(p);
  await choisit(p, 'mer'); const r = await resume(p); ok(/On reste à Kioni/.test(r) && /Nuit : Kioni/.test(r), 'équipier : ' + r);
  ok(!(await has(p, '#cards [data-reste]')) && !(await has(p, '#cards [data-revenir]')), 'bouton chez l\'équipier');
  return p;
});

T('E6963', 'Rester une nuit de plus : journée retouchée ensuite, proches, second skipper (#696)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await ouvreCarte(p);
  /* écrire dans la base d'essai comme le ferait un autre téléphone */
  const ailleurs = d => p.evaluate(d => { const k = 'ion27db:demo', x = JSON.parse(localStorage.getItem(k)); x.days = { ...x.days, mer: d }; localStorage.setItem(k, JSON.stringify(x)); dispatchEvent(new StorageEvent('storage', { key: k })); }, d);
  const seq = ['kioni'], doc = { t: 'On reste à Kioni', horaires: [], seq, reste: { ou: 'kioni', at: 5, sortis: ['gidaki'], avant: {}, sig: JSON.stringify(['On reste à Kioni', [], seq]) } };
  /* l'autre skipper valide pendant que l'aperçu est ouvert : plus de bouton « On reste » */
  await resteOuvre(p, 'mer'); await ailleurs(doc); await sleep(900);
  await p.$eval('#shB [data-garde]', x => x.click()); await sleep(600);
  ok(/Déjà sur place/.test(await txt(p, '#shB')) && !(await has(p, '#shB [data-a="rok"]')), 'second skipper : ' + await txt(p, '#shB'));
  await p.$eval('#shB [data-a="rcancel"]', x => x.click()); await sleep(600);
  /* un horaire ajouté : plus de retour, mais l'option longue ne revient pas et le bouton « Rester » non plus */
  await ailleurs({ ...doc, horaires: [{ h: '10 h', x: 'Baignade' }] }); await sleep(900);
  await choisit(p, 'mer'); ok(!(await has(p, '#cards [data-reste="mer"]')) && !(await has(p, '#cards [data-revenir="mer"]')), 'bouton après retouche');
  await choisit(p, 'jeu'); ok(!/Option longue/.test(await resume(p)), 'option longue revenue');
  /* la fiche : choisir jeudi dans « Jour » l'ajoute au jeudi sans retirer la nuit de mardi */
  await choisit(p, 'mer'); await fiche(p, 'kioni'); await p.$eval('#shB [data-edit="kioni"]', x => x.click()); await sleep(600);
  await p.$eval('#edF select[name="day"]', x => { x.value = 'jeu'; });
  await p.$eval('#edF', f => f.requestSubmit()); await sleep(1500);
  const j3 = await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')).days);
  ok((j3.jeu.seq || []).includes('kioni') && !(j3.mar && j3.mar.seq && !j3.mar.seq.includes('kioni')), 'liste Jour : ' + JSON.stringify(j3));
  await p.evaluate(() => document.getElementById('scrim').click()); await sleep(500);
  /* chez les proches, la date seule suffit */
  const v = await page(); await open(v, { hash: 'v=vitrine' });
  await v.evaluate(d => localStorage.setItem('ion27:pub:vitrine', JSON.stringify(d)), { prog: {}, ideas: [], at: 6, days: { mer: { t: 'On reste à Kioni', horaires: [], seq, sp: 5 } } });
  await v.reload({ waitUntil: 'load' }); await sleep(1500); await ouvreCarte(v); await choisit(v, 'jeu');
  const j = await resume(v); ok(!/Option longue/.test(j) && /Horaires à revoir/.test(j), 'proches : ' + j);
  await v.ctx.close(); return p;
});

/* ---------- exécution ---------- */
(async () => {
  browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--enable-unsafe-swiftshader'] }) /* affichage 3D simulé : la carte détaillée (#242) */;
  let fail = 0;
  // LOT=3/12 : la quatrième part sur douze, jouée en parallèle des autres sur GitHub (ecrans.yml). Sans LOT, tous les tests
  const [lot, lots] = (process.env.LOT || '0/1').split('/').map(Number);
  for (const t of TESTS.filter((_, i) => i % lots === lot)) {
    /* un préfixe, ou une liste d'identifiants exacts séparés par des virgules (rejouer les seuls essais touchés) */
    if (ONLY && !(ONLY.includes(',') ? ONLY.split(',').includes(t.id) : t.id.startsWith(ONLY))) continue;
    const t0 = Date.now(); let err = null, note = '';
    try { const p = await t.fn(); if (p) { if (p.errs.length) err = new Error('erreurs JS : ' + p.errs.join(' | ')); note = p.note || ''; await p.ctx.close(); } }
    catch (e) { err = e; if (process.env.STACK) console.log(e.stack); }
    const s = ((Date.now() - t0) / 1000).toFixed(1);
    if (err) fail++;
    console.log((err ? '✗ ' : '✓ ') + t.id + ' ' + t.name + ' (' + s + ' s)' + (err ? '\n    → ' + err.message.split('\n')[0] : '') + (note ? '\n    · ' + note : ''));
  }
  await browser.close();
  console.log('\n' + (fail ? fail + ' test(s) en échec' : 'Tous les tests passent') + '. Captures : ' + SHOTS);
  process.exit(fail ? 1 : 0);
})();
