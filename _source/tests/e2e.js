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
const MOCK = [
  [/marine-api\.open-meteo\.com/, () => ({ hourly: { time: H, wave_height: H.map((_, i) => (i % 15) / 10), wave_direction: H.map(() => 300), wave_period: H.map(() => 4), sea_surface_temperature: H.map(() => 25.4) } })],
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
async function open(p, { k = 'demo', sk = false, me = null, db = null, hash = null, query = '?local', wait = 1500 } = {}) {
  const url = BASE + '/index.html' + query + '#' + (hash || ('k=' + k + (sk ? '&s=codeskipper123' : '')));
  /* page vide avant chaque adresse : seul le # change sinon, et l'appli recharge alors d'elle-même (lien touché appli ouverte, 2.2.1) */
  await p.goto('about:blank');
  await p.goto(BASE + '/index.html?local#k=none', { waitUntil: 'load' });
  await p.evaluate((k, db, me) => { localStorage.clear(); if (db) localStorage.setItem('ion27db:' + k, JSON.stringify(db)); if (me) localStorage.setItem('ion27:me:' + k, me); }, k, db, me);
  await p.goto('about:blank');
  await p.goto(url, { waitUntil: 'load' });
  await sleep(wait);
}
const txt = (p, s) => p.$eval(s, e => e.textContent.trim()).catch(() => null);
const has = (p, s) => p.$(s).then(Boolean);
const cls = (p, s, c) => p.$eval(s, (e, c) => e.classList.contains(c), c).catch(() => false);
const vis = (p, s) => p.$eval(s, e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; }).catch(() => false);
function ok(c, msg) { if (!c) throw new Error(msg); }
async function shot(p, name) { await p.screenshot({ path: SHOTS + '/' + name + '.png' }); }
async function enter(p) { await p.click('#goB'); await sleep(900); }
async function crew(p, tab) {
  if (await p.$eval('#sheet', e => e.classList.contains('on'))) { await p.click('#shX'); await sleep(400); }
  await p.waitForFunction(() => !document.getElementById('scrim').classList.contains('on') && getComputedStyle(document.getElementById('scrim')).visibility === 'hidden', { timeout: 3000 }).catch(() => {});
  if (!(await cls(p, '#splash', 'off')) && await vis(p, '#goCrew')) await p.click('#goCrew'); else await p.click('#crewB');
  await sleep(500); if (tab) await ctab(p, tab);
}
/* le carnet est dans Infos › À bord depuis la 1.24 */
async function carnet(p) {
  if (!(await cls(p, '#splash', 'off'))) await enter(p);
  if (!(await cls(p, '#infoP', 'on'))) { await p.$eval('#infoB', e => e.click()); await sleep(500); }
  await p.$eval('#itabs [data-t="carnet"]', e => e.click()); await sleep(500);
}
async function ctab(p, tab) {
  if (!(await has(p, '#crT [data-ct="' + tab + '"]'))) { /* rubrique d'un autre onglet : l'ouvrir d'abord */
    const g = { ideas: 'idees', polls: 'idees', bring: 'listes', crew: 'groupe', docs: 'groupe', jeu: 'jeu' }[tab];
    await p.$eval('#crT [data-cg="' + g + '"]', e => e.click()); await sleep(300);
    if (!(await has(p, '#crT [data-ct="' + tab + '"]'))) return; /* onglet à rubrique unique */
  }
  await p.$eval('#crT [data-ct="' + tab + '"]', e => { e.scrollIntoView({ inline: 'center' }); e.click(); }); await sleep(300); }
/* première carte d'escale du programme (passe en vue journée si besoin) */
async function card(p) {
  if (!(await p.$('#cards .card:not(.ovc)'))) { await p.click('#dayBar .dseg'); await sleep(600); }
  await p.click('#cards .card:not(.ovc)'); await sleep(800);
}
async function noOverflow(p, where) { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(o <= 1, where + ' : la page déborde de ' + o + ' px en largeur'); }

const CREW = { fran: { name: 'François', sk: true }, paul: { name: 'Paul' }, lea: { name: 'Léa' } };
/* Grand quiz : le contenu lu dans les sources, pour savoir quelle réponse est la bonne. */
const QUIZ = (() => { const b = {}; const vm = require('vm'); vm.createContext(b);
  vm.runInContext(['securite.js', 'brevet.js'].map(f => fs.readFileSync(__dirname + '/../' + f, 'utf8')).join(';') + ';globalThis.L=[...QUIZ_MOUILLAGE,...QUIZ_GESTES,...BREV_RUBRIQUES,{id:"quiz",quiz:SEC_QUIZ}]', b); return b.L; })();
const qzOf = id => QUIZ.find(s => s.id === id).quiz;
const qzClick = (p, s) => p.$eval(s, e => e.click()).then(() => sleep(120));
async function qzStart(p, id) { await qzClick(p, '#crB [data-rub="' + id + '"]'); await qzClick(p, '#crB [data-play="' + id + '"]'); }
/* répond à la question affichée (juste ou faux) sans passer à la suivante ; rend la question */
async function qzAnswer(p, id, juste = true) {
  const t = await txt(p, '#crB h3'), q = qzOf(id).find(x => x.q === t); ok(q, 'question inconnue : ' + t);
  const l = await p.$$eval('#crB .schoix b', a => a.map(b => b.textContent)); ok(l.length === 3, 'trois réponses attendues');
  await sleep(620); /* un appui trop rapide est ignoré exprès */
  await qzClick(p, '#crB .schoix[data-k="' + l.indexOf(juste ? q.bon : q.faux1) + '"]'); return q;
}
/* joue toute la série avec « fautes » erreurs, jusqu'au résultat */
async function qzPlay(p, id, fautes = 0) {
  await qzStart(p, id);
  for (let n = 0; n < qzOf(id).length; n++) { await qzAnswer(p, id, n >= fautes); await qzClick(p, '#qzN'); }
  await sleep(620); return txt(p, '#qzEnd');
}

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
  return p;
});
T('A5', "Accueil : l'annonce n'est jamais cachée en haut (écran court de navigateur)", async () => {
  const p = await page({ width: 390, height: 600, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW, news: { a: { t: 'Annonce', at: Date.now() } } } });
  const top = await p.$eval('#newsS', e => e.getBoundingClientRect().top); ok(top >= 40, 'annonce trop haut : ' + top + ' px');
  await p.$eval('.spc', e => e.scrollTop = 9999); await sleep(200);
  ok(await vis(p, '#goCrew'), 'bouton « Préparer ensemble » inatteignable');
  await shot(p, 'A5'); return p;
});
T('A6', 'Accueil : pas de prix, tuile « îles à explorer »', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  const t = await txt(p, '#sfig'); ok(/îles à explorer/.test(t), 'tuile îles absente'); ok(!/€/.test(t), 'un prix est affiché sur l\'accueil');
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
  await p.click('#goInfo'); await sleep(600);
  const groupes = await p.$$eval('#itabs [data-ig]', a => a.map(e => e.dataset.ig));
  ok(groupes.join() === 'depart,abord,secu', 'groupes Infos : ' + groupes.join());
  const tabs = await p.$$eval('#itabs [data-t]', a => a.map(e => e.dataset.t));
  await noOverflow(p, 'onglets Infos');
  await p.$eval('#itabs [data-ig="secu"]', e => e.click()); await sleep(300);
  ok(await p.$eval('#itabs [data-t="urg"]', e => e.classList.contains('on') && !!e.offsetParent), 'Sécurité n\'ouvre pas les urgences');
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
  await p.click('#goInfo'); await sleep(500); await p.click('#inX'); await sleep(300);
  await crew(p); const t = await txt(p, '#crB'); ok(t && t.length > 30, 'panneau équipage vide');
  return p;
});

/* =================== ESPACE ÉQUIPAGE =================== */
T('E1', 'Équipage : première ouverture, on demande le prénom et on l\'ajoute', async () => {
  const p = await page(); await open(p, { db: { crew: CREW }, wait: 3500 });
  ok(await cls(p, '#whoM', 'on'), 'pas de fenêtre « Bienvenue à bord »');
  await p.type('#whoF input', 'Nicolas'); await p.click('#whoF .btn'); await sleep(500);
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
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await crew(p, 'docs');
  await p.type('#crB form[data-f="doc"] [name="t"]', 'Vol test Orly'); await p.type('#crB form[data-f="doc"] [name="ref"]', 'ABC123'); await p.click('#crB form[data-f="doc"] button:not([type="button"])'); await sleep(400);
  ok(/Vol test Orly/.test(await txt(p, '#crB')), 'résa non ajoutée');
  await p.click('#crB [data-a2="docE"]'); await sleep(300); ok(/Modifier/.test(await txt(p, '#crB')), 'formulaire de modification absent');
  await p.click('#crB [data-a2="docX"]').catch(() => {}); await sleep(300);
  await p.click('#crB [data-a2="docD"]'); await sleep(400); ok(!/Vol test Orly/.test(await txt(p, '#crB')), 'résa non supprimée');
  return p;
});
T('E8', 'Idées : proposer une idée près d\'une escale, puis 👍', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await crew(p, 'ideas');
  await p.click('#crB [data-a="newIdea"]'); await sleep(500);
  await p.type('#ideaF [name="t"]', 'Taverne test'); await p.select('#ideaF [name="near"]', await p.$eval('#ideaF [name="near"] option:nth-child(2)', o => o.value));
  await p.click('#ideaF .acts .btn:not(.s)'); await sleep(700);
  ok(await cls(p, '#sheet', 'on') && /Taverne test/.test(await txt(p, '#shB')), 'fiche de l\'idée non affichée');
  const db = await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo'))); const i = Object.values(db.ideas).find(x => x.t === 'Taverne test');
  ok(i && i.likes && i.likes.paul, 'idée non enregistrée ou sans 👍 de l\'auteur');
  return p;
});
T('E9', 'Idées : recherche avec autocomplétion, nom grec translittéré', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } }); await crew(p, 'ideas');
  await p.click('#crB [data-a2="explore"]'); await sleep(500);
  await p.type('#xpQ', 'taverne'); await sleep(1200);
  const s = await p.$$eval('#xpS [data-xs]', a => a.map(e => e.textContent)); ok(s.length >= 1, 'aucune suggestion');
  ok(!/[α-ωΑ-Ω]/.test(s.join(' ')), 'nom resté en grec : ' + s.join(' | '));
  await p.click('#xpS [data-xs="0"]'); await sleep(900);
  ok(!!(await p.$('#ideaF')), 'le formulaire d\'idée ne s\'ouvre pas'); ok((await p.$eval('#ideaF [name="t"]', e => e.value)).length > 2, 'nom non prérempli');
  await shot(p, 'E9'); return p;
});

/* =================== MODE SKIPPER =================== */
T('S1', 'Skipper : publier puis retirer une annonce', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await crew(p, 'crew');
  await p.type('#crB form[data-f="news"] textarea', 'Annonce test skipper'); await p.click('#crB form[data-f="news"] .btn'); await sleep(400);
  ok(/Annonce test skipper/.test(await txt(p, '#crB')), 'annonce absente de la liste');
  await p.click('#crT [data-home]'); await sleep(600); ok(/Annonce test skipper/.test(await txt(p, '#newsS')), 'annonce absente de l\'accueil');
  await crew(p, 'crew'); await p.click('#crB [data-a2="delN"]'); await sleep(400); ok(!/Annonce test skipper/.test(await txt(p, '#crB')), 'annonce non retirée');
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
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await crew(p, 'crew');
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
  await crew(p, 'crew'); ok(!(await has(p, '#crB form[data-f="news"]')), 'formulaire d\'annonce visible après la bascule');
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
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await crew(p, 'crew');
  p.removeAllListeners('dialog'); p.on('dialog', d => d.dismiss());
  await p.click('#crB [data-a="skGoogle"]'); await sleep(700);
  ok(!(await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')).meta.owner)), 'propriétaire enregistré malgré « Annuler »');
  ok(!(await p.evaluate(() => localStorage.getItem('ion27:gg'))), 'compte Google pas détaché');
  ok(await vis(p, '#crB .btn[data-a="skGoogle"]'), 'impossible de réessayer');
  return p;
});
T('S9', 'Skipper Google : le reste après rechargement et hors ligne', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await crew(p, 'crew');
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
  ok(!(await vis(p, '#goCrew')), '« Préparer ensemble » visible pour un visiteur');
  ok(!/budget/i.test(await txt(p, '#goInfo')), 'le bouton promet un budget au visiteur');
  /* le carnet reste à l'équipage ; les urgences restent ouvertes à tous */
  await p.$eval('#goUrg', e => e.click()); await sleep(600);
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
  ok(await has(p, '#podium') && await has(p, '#crB [data-rub="vocab"]'), 'retour à la liste des épreuves');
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

/* =================== RECETTE =================== */
T('R1', 'Recette : bandeau, données et hors-ligne séparés de la production', async () => {
  // site de test complet (production + recette/) servi sur un second port
  const os = require('os'), path = require('path'), cp = require('child_process');
  const root = path.join(__dirname, '..', '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ion27rec-'));
  for (const f of ['index.html', 'sw.js', 'fb.js', 'config.js', 'manifest.webmanifest']) fs.copyFileSync(path.join(root, f), path.join(dir, f));
  for (const d of ['icons', 'photos', 'vendor']) fs.cpSync(path.join(root, d), path.join(dir, d), { recursive: true });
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
    if (await cls(p, '#whoM', 'on')) { await p.$eval('#whoX', e => e.click()); await sleep(500); }
    await crew(p, 'crew');
    if (await cls(p, '#whoM', 'on')) { await p.$eval('#whoX', e => e.click()); await sleep(600); }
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
    const closeWho = async () => { if (await cls(p, '#whoM', 'on')) { await p.$eval('#whoX', e => e.click()); await sleep(500); } };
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
    await p.$eval('#itabs [data-t="carnet"]', e => e.click()); await sleep(400);
    ok(!/planté/.test(await txt(p, '#cnB')) && /Essai :/.test(await txt(p, '#cnB')), 'carnet avec les données d\'essai');
    await p.screenshot({ path: SHOTS + '/R1-essai.png' });
    await p.$eval('#demoB [data-demo="clear"]', e => e.click()); await sleep(1200);
    d = await db();
    ok(!(d.boat || {}).fiche, 'la fiche du bateau fictive est restée');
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
  const html = fs.readFileSync(path.join(dir, 'recette/regles.html')), { empreinte } = require('../scripts/regles/regles.js');
  const p = await page(), url = BASE + '/recette/regles.html', appels = [];
  p.removeAllListeners('request'); p.on('request', r => { if (r.url() === url) return r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: html }); appels.push(r.url()); r.abort(); });
  const ouvrir = async mem => { await p.goto(url); await p.evaluate(m => { localStorage.clear(); for (const k in m) localStorage.setItem(k, m[k]); }, mem); await p.reload(); await sleep(300); };
  const copie = async b => { await p.click(b); await sleep(300); return p.$eval('#texte', e => e.value); };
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
  await p.click('#goInfo'); await sleep(700); await p.click('#itabs [data-ig="secu"]'); await sleep(500);
  ok(await has(p, '#urgP a[href="tel:112"]') && await has(p, '#urgP a[href="tel:+302645022322"]'), 'numéros absents');
  ok(/à vérifier/.test(await txt(p, '#urgP')), 'rien à vérifier signalé');
  ok(/Base de Ligia/.test(await txt(p, '#urgP')) && await has(p, '#urgP a[href="tel:+306900000000"]'), 'contact de l\'équipage absent');
  await noOverflow(p, 'urgences'); await shot(p, 'I3-urgences');
  return p;
});
T('I4', 'Mon sac : coché, compté, retenu après rechargement', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW } });
  await p.click('#goInfo'); await sleep(700); await p.$eval('#itabs [data-t="sac"]', e => e.click()); await sleep(400);
  await p.$eval('#sacP [data-sac="frontale"]', e => e.click()); await sleep(200);
  ok(/1 sur/.test(await txt(p, '#sacP')), 'compteur');
  await p.reload({ waitUntil: 'load' }); await sleep(1500);
  await p.click('#goInfo'); await sleep(700); await p.$eval('#itabs [data-t="sac"]', e => e.click()); await sleep(400);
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
  const w = MOCK[1][1]; MOCK[1][1] = () => ({ hourly: { time: H, temperature_2m: H.map(() => 27), weather_code: H.map(() => 1), precipitation_probability: H.map(() => 0), wind_speed_10m: H.map(() => 16), wind_direction_10m: H.map(() => 180), wind_gusts_10m: H.map(() => 24) } });
  try {
    await p.evaluate(() => { localStorage.removeItem('ion27:met:sarakiniko'); Date.now = () => new Date('2027-08-24T10:00:00').getTime(); });
    await p.click('#shX'); await sleep(400); await sheet(); await sleep(700);
    ok(/Vent exposé prévu cette nuit : 16 nœuds, rafales 24/.test(await txt(p, '#shelB')), await txt(p, '#shelB'));
    await p.$eval('#shelB', e => e.scrollIntoView({ block: 'center' })); await shot(p, 'F1-abri');
  } finally { H.splice(0, H.length, ...saved); MOCK[1][1] = w; }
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
  ok(/Dimanche 22/.test(await txt(p, '#cnB')) && /Premier bain/.test(await txt(p, '#cnB')), 'carnet vide');
  await shot(p, 'E15-carnet');
  /* le carnet publié est le même pour un équipier, sans les boutons de gestion */
  await open(p, { me: 'paul', db: d2 }); await carnet(p);
  ok(/Dimanche 22/.test(await txt(p, '#cnB')) && /Premier bain/.test(await txt(p, '#cnB')), 'publication invisible pour un équipier');
  ok(!(await has(p, '#cnB [data-cn="del"]')), 'un équipier peut retirer du carnet');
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
  await (await p.$('#cnB input[name="file"]')).uploadFile(__dirname + '/photo-essai.heif');
  await p.waitForSelector('#cnB .cnprev', { timeout: 20000 });
  await p.$eval('#cnB form[data-f="carnet"] .acts .btn', e => e.click()); await sleep(600);
  const db = await p.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')));
  ok(Object.values(db.carnet)[0].img.startsWith('data:image/jpeg'), 'photo non enregistrée');
  await open(p, { me: 'paul', db }); await carnet(p);
  ok(await p.$eval('#cnB .cne img', e => e.naturalWidth > 0), 'photo invisible pour un équipier');
  await p.click('#cnB .cne'); await sleep(300);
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
  await press('#cnB [data-cn="edit"][data-id="c1"]'); await press('#cnB [data-cn="rmphoto"]'); await type(' '); await save();
  ok(/un mot ou une photo/.test(await txt(p, '#toast')), 'souvenir vide accepté');
  await type('Sans photo'); await save(); d = await read();
  ok(d.carnet.c1.img === '' && d.carnet.c1.text === 'Sans photo', 'photo non retirée');
  await shot(p, 'E27-carnet-modifie');
  return p;
});
T('E28', 'Fermer « Préparer ensemble » ou les infos ramène à l\'écran d\'où l\'on vient', async () => {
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
T('E23', 'Équipage : 4 onglets visibles sans défilement à 360 px, chaque rubrique à un geste', async () => {
  const p = await page({ width: 360, height: 740, isMobile: true, hasTouch: true });
  await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=prep' }); await crew(p);
  const G = { idees: ['ideas', 'polls'], listes: [], groupe: ['docs', 'crew'], jeu: [] };
  const fits = () => p.$$eval('#crT [data-cg], #crT [data-ct]', a => a.every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && e.scrollWidth <= e.clientWidth + 1; }));
  ok((await p.$$eval('#crT [data-cg]', a => a.map(e => e.dataset.cg))).join() === Object.keys(G).join(), 'onglets inattendus');
  for (const [g, subs] of Object.entries(G)) {
    await p.click('#crT [data-cg="' + g + '"]'); await sleep(300);
    ok((await p.$$eval('#crT [data-ct]', a => a.map(e => e.dataset.ct))).join() === subs.join(), 'rubriques de ' + g);
    ok(await fits(), 'libellé coupé ou hors écran dans ' + g);
    for (const s of subs) { await p.click('#crT [data-ct="' + s + '"]'); await sleep(200); ok(await cls(p, '#crT [data-ct="' + s + '"]', 'on'), 'rubrique ' + s + ' non affichée'); }
    await noOverflow(p, g);
  }
  /* la rubrique quittée est retrouvée en revenant sur l'onglet */
  await p.click('#crT [data-cg="groupe"]'); await sleep(300);
  ok(await cls(p, '#crT [data-ct="crew"]', 'on'), 'dernière rubrique oubliée');
  await shot(p, 'E23-onglets');
  /* à bord : on arrive sur les résas, qui passent avant l'équipage */
  await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=trip' }); await crew(p);
  ok(await cls(p, '#crT [data-ct="docs"]', 'on'), 'à bord, les résas ne sont pas la première rubrique');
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
  await p.$eval('#envyB [data-rm]', e => e.click()); await sleep(800);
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
  ok(/Épreuve réussie/.test(await qzPlay(p, 'quiz')), 'quiz non terminé');
  for (const id of ['ordre', 'epeler']) {
    await p.$eval('#crB [data-play="' + id + '"]', e => e.click()); await sleep(200);
    let fautes = 0;
    for (let n = 0; n < 60 && await p.$('#crB .schoix'); n++) {
      /* essaie les choix l'un après l'autre : une erreur laisse réessayer */
      const ks = await p.$$eval('#crB .schoix:not(:disabled)', l => l.map(b => b.dataset.k));
      const avant = await txt(p, '#crB');
      for (const k of ks) { await p.$eval('#crB .schoix[data-k="' + k + '"]', e => e.click()); await sleep(40); if (/Pas tout à fait|Essaie encore|Pas encore/.test(await txt(p, '#crB'))) fautes++; else if ((await txt(p, '#crB')) !== avant) break; }
    }
    ok(/Épreuve réussie/.test(await txt(p, '#crB')), id + ' non terminée');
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
  ok(/1 sur 19/.test(await txt(p, '#crB .bdg')), 'badge d\'un autre équipier invisible');
  await ctab(p, 'jeu');
  await p.$eval('#crB [data-rub="vocab"]', e => e.click()); await sleep(200);
  ok((await p.$$('#crB details.sfic')).length >= 4, 'fiches absentes');
  await qzClick(p, '#crB [data-rub=""]');
  ok(/Épreuve réussie/.test(await qzPlay(p, 'vocab')), 'rubrique non terminée');
  ok((await DB(p)).crew.lea.badges.join() === 'vocab', 'badge non écrit sur la fiche');
  await ctab(p, 'crew');
  ok((await p.$$('#crB .bdg')).length === 2, 'les deux équipiers devraient montrer leurs badges');
  await shot(p, 'I9-badges');
  return p;
});
T('E20', 'Bouton Propositions coupé : une idée qu\'on vient d\'ajouter disparaît aussi de la carte', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW } }); await enter(p);
  /* comme à la main : bouton 💡, toucher la carte, garder « Juste une idée » */
  await p.click('#ideaB'); await sleep(500); await p.mouse.click(120, 330); await sleep(800);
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
  const db = await DB(p); ok(!(db.days && db.days.dim), 'journée non effacée');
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
    await crew(p, 'ideas'); await p.click('#crB [data-a2="explore"]'); await sleep(500);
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
    await crew(p, 'ideas'); await p.click('#crB [data-a2="explore"]'); await sleep(500);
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
    ok(await vis(p, '#pinB'), 'pas de bouton sur la carte');
    /* appui long au doigt, sur un endroit libre de la carte */
    const libre = () => p.evaluate(() => { for (let y = 200; y < 420; y += 14) for (let x = 40; x < 320; x += 14) { const h = document.elementFromPoint(x, y); if (h && h.closest('#map') && !h.closest('[data-id]')) return { x, y }; } });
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
    await p.click('#pinB'); await sleep(900); const q = await libre(); await p.touchscreen.tap(q.x, q.y); await sleep(5500);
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

T('E34', 'Accueil « Infos et sécurité » et bouton « Urgences » ; carnet dans À bord, jeu dans son onglet', async () => {
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { me: 'paul', db: { crew: CREW } });
  ok((await txt(p, '#goInfo')) === 'Infos et sécurité', 'libellé : ' + await txt(p, '#goInfo'));
  await noOverflow(p, 'accueil');
  await p.$eval('#goUrg', e => e.click()); await sleep(600);
  ok(await cls(p, '#itabs [data-t="urg"]', 'on') && /Ambulance/.test(await txt(p, '#urgP')), 'les urgences ne s\'ouvrent pas');
  await p.$eval('#inX', e => e.click()); await sleep(600); ok(!(await cls(p, '#splash', 'off')), 'pas revenu à l\'accueil');
  await carnet(p); ok(/Carnet de bord/.test(await txt(p, '#cnB')), 'carnet absent de À bord');
  await noOverflow(p, 'Infos, carnet');
  await p.$eval('#inX', e => e.click()); await sleep(500);
  await crew(p); ok(!(await has(p, '#crT [data-cg="carnet"]')) && await has(p, '#crT [data-cg="jeu"]'), 'onglets');
  await ctab(p, 'jeu'); ok(await has(p, '#crB [data-rub="quiz"]'), 'jeu absent de son onglet');
  /* sans invitation : le jeu reste jouable, le carnet ne montre rien */
  const q = await page(); await open(q, { hash: 'x=1' }); await crew(q); await ctab(q, 'jeu');
  ok(await has(q, '#crB [data-rub="quiz"]'), 'jeu fermé sans invitation'); await q.$eval('#crX', e => e.click()); await sleep(500);
  await carnet(q); ok(/invitation/.test(await txt(q, '#cnB')), 'carnet sans invitation');
  ok(await q.$eval('#cnB', e => !e.querySelector('form, .cne')), 'contenu du carnet sans invitation');
  await q.ctx.close();
  return p;
});

T('E43', 'Infos : la demande de prénom ne recouvre ni les urgences ni une fiche', async () => {
  const p = await page(); await open(p, { db: { crew: CREW }, wait: 200 });
  await p.$eval('#goUrg', e => e.click()); await sleep(3000);
  ok(await cls(p, '#infoP', 'on') && !(await cls(p, '#whoM', 'on')), 'la fenêtre recouvre les urgences');
  await p.$eval('#inX', e => e.click()); await sleep(2800);
  ok(await cls(p, '#whoM', 'on'), 'prénom jamais demandé ensuite');
  return p;
});
T('E44', 'Accueil 360 × 640 avec une annonce non lue : « Urgences » visible sans défiler', async () => {
  const db = { news: { n1: { t: 'Pensez à prendre l’assurance annulation avant le 15 mars et à m’envoyer vos pièces d’identité, merci à tous.', at: Date.now() } } };
  const p = await page({ width: 360, height: 640, isMobile: true, hasTouch: true }); await open(p, { db });
  ok(await has(p, '.newsb'), 'annonce absente');
  const b = await p.$eval('#goUrg', e => e.getBoundingClientRect().bottom);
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
  const [k1, k2] = qzOf('chaine').map(q => 'chaine_' + q.id);
  const quiz = { ana: { a: { [k1]: 150, [k2]: 150 } }, bob: { a: { [k1]: 140 } }, cleo: { a: { [k1]: 130 } }, dan: { a: { [k1]: 120 } }, eve: { a: { [k1]: 110, pirate: 150, [k2]: '<b>' } }, parti: { a: { [k1]: 150, [k2]: 149 } } };
  const p = await page(); await open(p, { me: 'eve', db: { crew: crewDb, quiz } }); await crew(p); await ctab(p, 'jeu');
  const pod = await p.$$eval('#podium li', l => l.map(e => e.textContent)); ok(pod.length === 3 && /ANA300 points/.test(pod[0]) && /CLEO/.test(pod[2]), 'podium : ' + pod);
  ok(/Ta place : 5e, 110 points/.test(await txt(p, '#myRank')), 'place : ' + await txt(p, '#myRank'));
  ok(!/DAN/.test(await txt(p, '#crB')) && !(await has(p, '#tally')) && !/badges? sur/.test(await txt(p, '#crB')), 'la 4e place ou le compteur se voit');
  await shot(p, 'E47'); await noOverflow(p, 'Jeu');
  /* le score d'un autre arrive : le podium suit */
  await p.evaluate(k => { const x = JSON.parse(localStorage.getItem('ion27db:demo')); x.quiz.dan.a[k] = 150; localStorage.setItem('ion27db:demo', JSON.stringify(x)); dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })); }, k2);
  await sleep(400); ok(/DAN270/.test(await p.$eval('#podium li:nth-child(2)', e => e.textContent)), 'podium figé');
  const q = await page(); await open(q, { hash: 'x=1' }); await crew(q); await ctab(q, 'jeu'); ok(!(await has(q, '#podium')), 'podium sans voyage'); await q.ctx.close();
  return p;
});
T('Q1', 'Quiz : une série de bout en bout, choix de l\'équipage après la réponse, badge à une erreur, rejouer sans points', async () => {
  const quiz = { paul: { a: Object.fromEntries(qzOf('chaine').map(q => ['chaine_' + q.id, 1])) } };
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, quiz } }); await crew(p); await ctab(p, 'jeu');
  await qzStart(p, 'chaine');
  ok(await has(p, '#qzT') && !(await has(p, '#crB .schoix span')) && !(await has(p, '#qzN')), 'choix des autres visibles avant de répondre');
  await shot(p, 'Q1-question');
  /* une donnée reçue en pleine question ne change ni la question ni l'ordre des réponses */
  const vue = await p.$$eval('#crB h3, #crB .schoix b', l => l.map(e => e.textContent).join('|'));
  await p.evaluate(() => { const x = JSON.parse(localStorage.getItem('ion27db:demo')); x.crew.zoe = { name: 'Zoé' }; localStorage.setItem('ion27db:demo', JSON.stringify(x)); dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })); });
  await sleep(300); ok(vue === await p.$$eval('#crB h3, #crB .schoix b', l => l.map(e => e.textContent).join('|')), 'question redessinée autrement');
  const q0 = await qzAnswer(p, 'chaine', false);
  ok(/Raté/.test(await txt(p, '#crB')) && (await txt(p, '#crB')).includes(q0.pourquoi), 'explication absente');
  ok((await p.$$eval('#crB .schoix span', l => l.map(e => e.textContent).sort().join())) === '0 sur 2,0 sur 2,2 sur 2', 'choix de l\'équipage');
  ok(await p.evaluate(() => document.activeElement.id) === 'qzN', 'focus perdu après la réponse');
  await p.$$eval('#crB .schoix', l => l.forEach(b => b.click())); /* on ne répond pas deux fois */
  await shot(p, 'Q1-reponse'); await qzClick(p, '#qzN');
  for (let n = 1; n < 5; n++) { await qzAnswer(p, 'chaine'); await qzClick(p, '#qzN'); }
  await sleep(620);
  ok(/Épreuve réussie.*4 bonnes réponses sur 5/.test(await txt(p, '#qzEnd')), 'résultat : ' + await txt(p, '#qzEnd'));
  const a = (await DB(p)).quiz.lea.a, v = Object.values(a);
  ok(v.length === 5 && a['chaine_' + q0.id] === 1 && v.filter(n => n >= 140 && n <= 150).length === 4, 'réponses écrites : ' + JSON.stringify(a));
  ok((await DB(p)).crew.lea.badges.join() === 'chaine', 'badge non écrit');
  await qzPlay(p, 'chaine'); ok(JSON.stringify((await DB(p)).quiz.lea.a) === JSON.stringify(a), 'rejouer a changé les points');
  ok(/^Ta place : 1re, (5\d\d|600) points/.test(await txt(p, '#myRank')), 'place : ' + await txt(p, '#myRank'));
  await shot(p, 'Q1-fin');
  return p;
});
T('Q2', 'Quiz : quitter ne relance pas le chrono, 20 s passées on répond encore, deux erreurs ne donnent pas le badge', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW } }); await crew(p); await ctab(p, 'jeu');
  await qzStart(p, 'orin'); const vue = await txt(p, '#crB h3');
  /* la question a été affichée il y a plus de 20 s, puis l'appli fermée */
  await p.evaluate(() => { const k = 'ion27:qt:demo', t = JSON.parse(localStorage.getItem(k)); for (const x in t) t[x] -= 30000; localStorage.setItem(k, JSON.stringify(t)); });
  await p.reload({ waitUntil: 'load' }); await sleep(1500); await crew(p); await ctab(p, 'jeu'); await qzStart(p, 'orin');
  let bon = 0;
  for (let n = 0; n < 5; n++) {
    const t = await txt(p, '#crB h3'), q = qzOf('orin').find(x => x.q === t);
    if (t === vue) { ok(/Temps écoulé|^0 s/.test(await txt(p, '#qzT')), 'chrono relancé : ' + await txt(p, '#qzT')); await qzAnswer(p, 'orin'); ok((await DB(p)).quiz.lea.a['orin_' + q.id] === 100, 'une bonne réponse lente vaut 100'); }
    else await qzAnswer(p, 'orin', bon++ > 1);
    await qzClick(p, '#qzN');
  }
  ok(/3 bonnes réponses sur 5.*Il en faut 4/.test(await txt(p, '#qzEnd')), 'résultat : ' + await txt(p, '#qzEnd'));
  ok(!(await DB(p)).crew.lea.badges, 'badge donné avec deux erreurs');
  ok((await p.evaluate(() => localStorage.getItem('ion27:qt:demo'))) === '{}', 'heures de départ non nettoyées');
  return p;
});
T('Q3', 'Quiz : après le départ on joue encore, le classement ne bouge plus', async () => {
  const quiz = { paul: { a: { ['chaine_' + qzOf('chaine')[0].id]: 130 } } };
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, quiz }, query: '?local&phase=trip' }); await crew(p); await ctab(p, 'jeu');
  ok(/Classement final/.test(await txt(p, '#qzWhen')) && /Paul/.test(await txt(p, '#podium')), 'classement final');
  await qzStart(p, 'poser'); ok(!(await has(p, '#qzT')) && /arrêté/.test(await txt(p, '#crB')), 'chrono après le départ');
  await sleep(620); await qzClick(p, '#crB [data-quit]'); ok(/Épreuve réussie/.test(await qzPlay(p, 'poser')), 'série non jouable');
  const db = await DB(p); ok(!db.quiz.lea && db.crew.lea.badges.join() === 'poser', 'points après le départ, ou badge perdu');
  return p;
});
T('Q4', 'Quiz : jouable hors ligne, et sans voyage (sans points ni place)', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW }, wait: 4000 }); await p.reload({ waitUntil: 'load' }); await sleep(2500);
  await p.setOfflineMode(true); await p.reload({ waitUntil: 'load' }).catch(() => {}); await sleep(1500);
  await crew(p); await ctab(p, 'jeu'); ok(/Épreuve réussie/.test(await qzPlay(p, 'relever')), 'série non jouable hors ligne');
  ok(Object.keys((await DB(p)).quiz.lea.a).length === 5, 'réponses perdues hors ligne'); await p.setOfflineMode(false);
  p.errs = p.errs.filter(e => !/Failed to load|net::|fetch/i.test(e));
  const q = await page(); await open(q, { hash: 'x=1' }); await crew(q); await ctab(q, 'jeu');
  await qzStart(q, 'chaine'); ok(!(await has(q, '#qzT')), 'chrono sans voyage'); await sleep(620); await qzClick(q, '#crB [data-quit]');
  ok(/Épreuve réussie/.test(await qzPlay(q, 'chaine')) && !/point/.test(await txt(q, '#qzEnd')), 'fin sans voyage'); ok(!q.errs.length, q.errs.join(' | ')); await q.ctx.close();
  return p;
});
T('Q5', 'Quiz : questions maudites dès trois joueurs, podium envoyé au groupe, fiche « relever l\'ancre »', async () => {
  const k = qzOf('orin').map(q => 'orin_' + q.id), quiz = { fran: { a: { [k[0]]: 1, [k[1]]: 120 } }, paul: { a: { [k[0]]: 2, [k[2]]: 1 } }, lea: { a: { [k[0]]: 140, [k[1]]: 130 } } };
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, quiz } });
  await p.evaluate(() => { window.__c = ''; Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__c = t; } }, configurable: true }); });
  await crew(p); await ctab(p, 'jeu'); const avant = JSON.stringify((await DB(p)).quiz);
  await qzClick(p, '#crB [data-qshare]'); const m = await p.evaluate(() => window.__c); ok(/1\. Léa, 270 points/.test(m) && !/#k=/.test(m), 'message : ' + m);
  await qzClick(p, '#crB [data-play="maudites"]'); ok(/1 sur 1/.test(await txt(p, '#crB .hint2')) && await txt(p, '#crB h3') === qzOf('orin')[0].q, 'mauvaise question maudite');
  await qzAnswer(p, 'orin'); await qzClick(p, '#qzN');
  await sleep(620);
  const db = await DB(p); ok(JSON.stringify(db.quiz) === avant && !db.crew.lea.badges, 'les questions maudites ont écrit quelque chose');
  await qzClick(p, '#crB [data-rub="relever"]'); ok((await p.$$('#crB details.sfic ol li')).length === 6, 'fiche en six étapes');
  return p;
});
T('Q6', 'Quiz : prénom et réponses reçues exigés avant de jouer pour les points, double appui sans effet', async () => {
  const p = await page(); await open(p, { db: { crew: CREW } }); if (await has(p, '#whoX')) await p.$eval('#whoX', e => e.click());
  await crew(p); await sleep(500); await p.$eval('#whoX', e => e.click()).catch(() => {}); await ctab(p, 'jeu');
  await qzStart(p, 'chaine'); ok(await cls(p, '#whoM', 'on') && !(await has(p, '#crB .schoix')), 'les réponses se voient sans prénom');
  await p.$eval('#whoD [data-me="lea"]', e => e.click()); await sleep(500); ok(await has(p, '#qzT'), 'la série ne démarre pas après le prénom');
  await p.$eval('#crB .schoix', e => e.click()); await sleep(100); ok(!(await has(p, '#qzN')), 'double appui sur « Jouer » pris pour une réponse');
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
T('Q7', 'Quiz : départ pendant une question, écriture refusée, changement de prénom, fiche sans prénom', async () => {
  const p = await page(); await open(p, { me: 'lea', db: { crew: { ...CREW, vide: { sk: true } }, quiz: { vide: { a: { ['chaine_' + qzOf('chaine')[0].id]: 150 } } } } }); await crew(p); await ctab(p, 'jeu');
  ok(/podium est vide/.test(await txt(p, '#podium')), 'fiche sans prénom au podium');
  /* refus de la base : ni points annoncés, ni écriture */
  await qzStart(p, 'orin'); await p.evaluate(() => localStorage.setItem('ion27:deny', '1')); await qzAnswer(p, 'orin');
  ok(/pas enregistré/.test(await txt(p, '#crB')) && !/\+1\d\d/.test(await txt(p, '#crB')), 'points annoncés malgré le refus'); await p.evaluate(() => localStorage.removeItem('ion27:deny'));
  /* la même partie ne continue pas sous un autre prénom */
  await qzClick(p, '#qzN'); await ctab(p, 'crew'); await p.$eval('#crB [data-a="who"]', e => e.click()); await sleep(200);
  await p.$eval('#whoD [data-me="paul"]', e => e.click()); await sleep(400); await ctab(p, 'jeu'); ok(!(await has(p, '#crB .schoix')), 'partie poursuivie par un autre');
  /* question ouverte avant le départ, réponse après */
  await qzStart(p, 'poser'); ok(await has(p, '#qzT'), 'chrono absent'); const t0 = JSON.stringify((await DB(p)).quiz);
  await p.evaluate(() => { const n = Date.now; Date.now = () => n() + 400 * 864e5; }); await qzAnswer(p, 'poser');
  ok(JSON.stringify((await DB(p)).quiz) === t0, 'réponse comptée après le départ');
  return p;
});
T('Q8', 'Quiz : séries rangées par familles repliées, nombre à jouer juste, choix gardé quand une donnée arrive', async () => {
  const quiz = { lea: { a: Object.fromEntries(['chaine', 'poser', 'relever', 'orin'].flatMap(s => qzOf(s).map(q => [s + '_' + q.id, 120]))) } };
  const cr = JSON.parse(JSON.stringify(CREW)); cr.lea.badges = ['chaine', 'vocab'];
  const p = await page(); await open(p, { me: 'lea', db: { crew: cr, quiz } }); await crew(p); await ctab(p, 'jeu');
  ok(/1re, 2.400 points/.test(await txt(p, '#myRank')) && (await p.$$('#crB .sgame.ok')).length === 2, 'points ou badges d\'avant changés : ' + await txt(p, '#myRank'));
  const fam = () => p.$$eval('#crB .qfam', l => l.map(d => (d.open ? '+' : '-') + d.querySelector('summary i').textContent).join('|'));
  ok(await fam() === '+1 sur 5 à jouer|-4 sur 4 à jouer|-2 sur 2 à jouer|-6 sur 6 à jouer', 'familles : ' + await fam());
  await shot(p, 'Q8'); await noOverflow(p, 'Jeu');
  await p.click('#crB [data-fam="f-mouillage"] summary'); await p.click('#crB [data-fam="f-eau"] summary');
  await p.evaluate(() => { const x = JSON.parse(localStorage.getItem('ion27db:demo')); x.crew.zoe = { name: 'Zoé' }; localStorage.setItem('ion27db:demo', JSON.stringify(x)); dispatchEvent(new StorageEvent('storage', { key: 'ion27db:demo' })); });
  await sleep(400); ok(/^-1 .*\|-4 .*\|\+2 .*\|-6 /.test(await fam()), 'familles rouvertes ou refermées toutes seules : ' + await fam());
  await p.click('#crB [data-rub="annexe"]'); await sleep(200); ok(/annexe/i.test(await txt(p, '#crB h3')), 'série non ouverte');
  await qzClick(p, '#crB [data-rub=""]'); ok(/\|\+2 /.test(await fam()), 'famille refermée au retour');
  /* un autre prénom, qui n'a rien joué : la liste s'ouvre pour lui */
  await ctab(p, 'crew'); await p.$eval('#crB [data-a="who"]', e => e.click()); await sleep(200);
  await p.$eval('#whoD [data-me="paul"]', e => e.click()); await sleep(400); await ctab(p, 'jeu');
  ok(/^\+5 sur 5/.test(await fam()), 'familles de la personne précédente : ' + await fam());
  return p;
});
T('Q9', 'Quiz : « Série suivante » mène à la prochaine série à jouer, et disparaît quand tout est joué', async () => {
  const a = Object.fromEntries(QUIZ.flatMap(s => s.quiz.map(q => [s.id + '_' + q.id, 120]))); for (const s of ['quai', 'souffle']) for (const q of qzOf(s)) delete a[s + '_' + q.id];
  const p = await page(); await open(p, { me: 'lea', db: { crew: CREW, quiz: { lea: { a } } } }); await crew(p); await ctab(p, 'jeu');
  /* le voisin de liste (voiles) est déjà joué : il est sauté */
  ok(/Série suivante : D'où ça souffle/.test(await qzPlay(p, 'quai')), 'suivante : ' + await txt(p, '#qzEnd')); await shot(p, 'Q9'); await noOverflow(p, 'Résultat');
  await p.click('#qzEnd [data-rub]'); await sleep(200); ok(/souffle/.test(await txt(p, '#crB h3')) && await has(p, '#crB [data-play="souffle"]'), 'mauvaise série ouverte');
  const notes = (await DB(p)).quiz.lea.a; ok(qzOf('quai').every(q => notes['quai_' + q.id] >= 100 && notes['quai_' + q.id] <= 150), 'points d\'une nouvelle série');
  await qzClick(p, '#crB [data-rub=""]');
  ok(!/Série suivante/.test(await qzPlay(p, 'souffle')) && (await p.$$eval('#crB .qfam i', l => l.filter(i => /tout joué/.test(i.textContent)).length)) === 4, 'il reste une série à jouer');
  return p;
});
T('E48', 'Rejoindre : une clé à tiret (voyage d\'essai) n\'est pas coupée', async () => {
  const p = await page(); await open(p, { hash: 'x=1', k: 'none' }); await crew(p);
  await p.type('#joinF input', 'Viens : https://exemple/recette/#k=essai-abc234'); await p.$eval('#joinF button', e => e.click()); await sleep(1500);
  ok((await p.evaluate(() => localStorage.getItem('ion27:k'))) === 'essai-abc234', 'clé : ' + await p.evaluate(() => localStorage.getItem('ion27:k')));
  return p;
});
T('R4', 'Recette : un voyage d\'essai non déclaré dit pourquoi rien ne s\'enregistre', async () => {
  const p = await page(); await p.evaluateOnNewDocument(() => { window.RECETTE = true; });
  await open(p, { hash: 'k=essai-test', k: 'essai-test', wait: 3000 });
  await p.evaluate(() => localStorage.setItem('ion27:deny', '1'));
  /* la demande de prénom de la première ouverture est déjà à l'écran : on y répond */
  ok(await cls(p, '#whoM', 'on'), 'pas de demande de prénom');
  await p.type('#whoF input', 'Paul'); await p.$eval('#whoF button', e => e.click()); await sleep(700);
  ok(/pas déclaré/.test(await txt(p, '#toast')), 'message : ' + await txt(p, '#toast'));
  await crew(p); await ctab(p, 'crew'); const g = await p.$('#crB [data-a="skGoogle"]'); if (g) { await g.evaluate(e => e.click()); await sleep(1200); }
  ok(!/pas le skipper/.test(await txt(p, '#toast')) && /pas déclaré/.test(await txt(p, '#crB')), 'message après Google : ' + await txt(p, '#toast'));
  return p;
});

T('E60', 'Un souci ? : le message et l\'erreur partent sans clé ; absent pour le visiteur', async () => {
  const p = await page(); await open(p, { sk: true, me: 'paul', db: { crew: { paul: { name: 'Paul' } } } });
  ok(await vis(p, '#spRet'), 'bouton absent de l\'accueil');
  await p.click('#spRet'); await sleep(300);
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
  ok(!(await vis(v, '#spRet')), 'bouton visible pour le visiteur');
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
  await p.$eval('#infoB', e => e.click()); await sleep(600); await p.click('#inX'); await sleep(700);
  ok((await p.evaluate(() => (history.state || {}).ion)) === 0, 'entrée restée après ✕');
  return p;
});
T('E94', '« Retour » depuis la carte ramène à l\'accueil avant et après la croisière, pas à bord (#198)', async () => {
  const p = await page();
  const ion = () => p.evaluate(() => (history.state || {}).ion);
  const accueil = async () => !(await cls(p, '#splash', 'off'));
  for (const phase of ['prep', 'soon', 'after']) {
    await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=' + phase });
    await enter(p); ok(await ion() === 1, phase + ' : la carte n\'a pas sa page');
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
  await p.click('#goCrew'); await sleep(700);
  await retour(p); ok(await accueil() && await ion() === 0, '« Préparer ensemble » demande plus d\'un « retour »');
  /* une fiche : d'abord elle, puis l'accueil */
  await enter(p); await card(p);
  await retour(p); ok(!(await cls(p, '#sheet', 'on')) && !(await accueil()), 'la fiche n\'est pas fermée seule');
  await retour(p); ok(await accueil(), 'pas revenu à l\'accueil après la fiche');
  /* par « ⌂ Accueil » : rien ne reste, le « retour » suivant quittera */
  await enter(p); await p.click('#homeB'); await sleep(900);
  ok(await accueil() && await ion() === 0, 'entrée restée après « Accueil »');
  /* panneau ouvert depuis l'accueil : un seul « retour » */
  await p.click('#goInfo'); await sleep(700);
  await retour(p); ok(await accueil() && await ion() === 0, 'les infos demandent plus d\'un « retour »');
  /* rechargement sur la carte : l'accueil revient, sans entrée en trop */
  await enter(p); await p.reload({ waitUntil: 'load' }); await sleep(1800);
  ok(await accueil() && await ion() === 0, 'entrée restée après rechargement');
  /* à bord */
  await open(p, { me: 'paul', db: { crew: CREW }, query: '?local&phase=trip' });
  await enter(p); ok(await ion() === 0, 'à bord, la carte ne doit pas retenir « retour »');
  return p;
});
T('E62', 'Fermer un formulaire rempli demande confirmation ; vide, non (#158)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'paul', db: { crew: CREW } });
  let reponse = false, demandes = 0; p.removeAllListeners('dialog'); p.on('dialog', d => { demandes++; reponse ? d.accept() : d.dismiss(); });
  await crew(p, 'docs'); await p.click('#crX'); await sleep(600);
  ok(!demandes && !(await cls(p, '#crewP', 'on')), 'formulaire vide : question posée');
  await crew(p, 'docs'); await p.type('#crB form[data-f="doc"] input[name="t"]', 'Vol aller');
  await p.click('#crX'); await sleep(600);
  ok(demandes === 1 && await cls(p, '#crewP', 'on'), 'fermé malgré « Annuler »');
  await retour(p); ok(demandes === 2 && await cls(p, '#crewP', 'on'), 'le « retour » ferme sans demander');
  reponse = true; await p.click('#crX'); await sleep(600);
  ok(!(await cls(p, '#crewP', 'on')), 'pas fermé après accord');
  /* idée en cours dans la fiche */
  reponse = false; demandes = 0;
  await crew(p, 'ideas'); await p.$eval('#crB [data-a="newIdea"]', e => e.click()); await sleep(600);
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
  ok(await has(p, '#cnB .cnprev'), 'photo perdue');
  return p;
});

T('E64', 'Placer sur la carte puis renoncer rend la saisie ; « Annuler » d\'une résa demande ; « retour » ferme le journal d\'abord (#58, #158)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'paul', db: { crew: CREW, docs: { d1: { cat: 'vol', t: 'Vol aller', note: '', by: 'paul', at: 1 } } } });
  let reponse = false, demandes = 0; p.removeAllListeners('dialog'); p.on('dialog', d => { demandes++; reponse ? d.accept() : d.dismiss(); });
  await crew(p, 'ideas'); await p.$eval('#crB [data-a="newIdea"]', e => e.click()); await sleep(600);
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
  reponse = true; await p.click('#crX'); await sleep(500); demandes = 0;
  /* Échap pendant « Placer sur la carte » rend la saisie (ordinateur) */
  await crew(p, 'ideas'); await p.$eval('#crB [data-a="newIdea"]', e => e.click()); await sleep(600);
  await p.type('#ideaF input[name="t"]', 'Crique');
  await p.$eval('#shB [data-a="ideaPlace"]', e => e.click()); await sleep(400);
  await p.keyboard.press('Escape'); await sleep(600);
  ok(!demandes && await p.$eval('#ideaF input[name="t"]', e => e.value).catch(() => '') === 'Crique', 'Échap : saisie perdue');
  await p.click('#shX'); await sleep(600);
  /* fiche du bateau refusée (MMSI faux) : la fermer demande encore */
  await p.$eval('#infoB', e => e.click()); await sleep(500);
  await p.$eval('#itabs [data-t="sec"]', e => e.click()); await sleep(300); await p.$eval('#secP [data-sec="bateau"]', e => e.click()); await sleep(300);
  await p.$eval('#boatF input[name="mmsi"]', e => { e.value = '12345'; }); await p.$eval('#boatF', f => f.requestSubmit()); await sleep(400);
  reponse = false; demandes = 0; await p.click('#inX'); await sleep(500); ok(demandes === 1, 'fiche refusée fermée sans demander'); reponse = true; await p.click('#inX'); await sleep(500);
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

T('E70', 'Atokos : l\'avertissement d\'approche est sur la carte de l\'escale et sur celle du jour (#160)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await enter(p);
  await p.click('#dayBar [data-d="mar"]'); await sleep(900);
  ok(/Atokos : approche à moins de 300 m/.test(await txt(p, '#cards .ovc')), 'absent de la carte du jour');
  const c = await p.evaluate(() => { const c = [...document.querySelectorAll('#cards .card:not(.ovc)')].find(e => /Atokos/.test(e.textContent)), a = c && c.querySelector('.alr'); if (!a) return null; c.scrollIntoView({ inline: 'center' }); const r = a.getBoundingClientRect(), k = c.getBoundingClientRect(); return { t: a.textContent, dedans: r.height > 0 && r.bottom <= k.bottom + 1 }; });
  ok(c && /300 m/.test(c.t) && c.dedans, 'absent ou coupé sur la carte d\'Atokos : ' + JSON.stringify(c));
  await sleep(900); await shot(p, 'E70-atokos');
  /* le skipper vide « À vérifier » : l'avertissement part */
  await arrive(p, db => { db.prog = { atokos: { warn: '' } }; });
  ok(!/300 m/.test(await txt(p, '#cards')), 'avertissement resté après vérification');
  return p;
});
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
  await crew(p, 'docs');
  await p.select('#crB form[data-f="doc"] [name="cat"]', 'taxi'); await p.select('#crB form[data-f="doc"] [name="who"]', 'lea');
  await p.type('#crB form[data-f="doc"] [name="t"]', 'Taxi aéroport'); await p.type('#crB form[data-f="doc"] [name="ref"]', 'AB12'); await p.type('#crB form[data-f="doc"] [name="note"]', 'Porte 3');
  await p.$eval('#crB form[data-f="doc"] [name="note"]', e => e.setSelectionRange(2, 2));
  await arrive(p, db => { db.bring = { b1: { t: 'Masque', at: 1 } }; db.docs = { d9: { cat: 'vol', t: 'Vol de Léa', by: 'lea', at: 2 } }; });
  ok(/Vol de Léa/.test(await txt(p, '#crB')), 'ajout de l\'autre pas affiché');
  const l = []; for (const n of ['cat', 'who', 't', 'ref', 'note']) l.push(await val('doc', n));
  ok(l.join('|') === 'taxi|lea|Taxi aéroport|AB12|Porte 3', 'champs perdus : ' + l.join('|'));
  await p.keyboard.type('X'); ok(await val('doc', 'note') === 'PoXrte 3', 'curseur déplacé : ' + await val('doc', 'note'));
  await p.$eval('#crB form[data-f="doc"]', f => f.requestSubmit()); await sleep(600);
  ok(await val('doc', 't') === '' && /Taxi aéroport/.test(await txt(p, '#crB .docs')), 'formulaire pas vidé après l\'envoi');
  /* résa modifiée puis validée au clavier : l'ancien texte ne revient pas dans « Ajouter » */
  await p.$eval('#crB [data-a2="docE"][data-id="d9"]', e => e.click()); await sleep(400);
  await p.focus('#crB form[data-f="doc"] [name="t"]'); await p.keyboard.press('End'); await p.keyboard.type(' bis'); await p.keyboard.press('Enter'); await sleep(600);
  ok(await val('doc', 't') === '' && /Vol de Léa bis/.test(await txt(p, '#crB .docs')), 'ancien titre revenu : ' + await val('doc', 't'));
  await ctab(p, 'polls'); await p.type('#crB form[data-f="poll"] [name="q"]', 'Dîner ?'); await p.type('#crB form[data-f="poll"] [name="o"]', 'Port');
  await arrive(p, db => { db.polls = { p1: { q: 'Autre vote', opts: ['a', 'b'], votes: {}, by: 'lea', at: 1, closed: false } }; });
  ok(await val('poll', 'q') === 'Dîner ?' && await val('poll', 'o') === 'Port', 'vote perdu');
  await p.$eval('#crB form[data-f="poll"]', f => f.reset());
  await ctab(p, 'crew'); await p.type('#crB form[data-f="news"] textarea', 'Rendez-vous à midi'); await p.evaluate(() => document.activeElement.blur());
  await arrive(p, db => { db.crew.zoe = { name: 'Zoé' }; });
  ok(/Zoé/.test(await txt(p, '#crB')) && await val('news', 't') === 'Rendez-vous à midi', 'annonce perdue');
  return p;
});
T('E73', 'Nouveau spot depuis une journée modifiée : la journée garde ses changements (#139)', async () => {
  const p = await page(); await open(p, { sk: true, me: 'fran', db: { crew: CREW } }); await enter(p);
  await p.click('#dayBar [data-d="lun"]'); await sleep(700); await p.$eval('#cards [data-eday="lun"]', e => e.click()); await sleep(500);
  const titre = () => p.$eval('#dayF [name="t"]', e => e.value).catch(() => null);
  await p.$eval('#dayF [name="t"]', e => { e.value = 'Lundi changé'; e.dispatchEvent(new Event('input', { bubbles: true })); });
  const poser = async () => { await p.$eval('#shB [data-a="newSpot"]', e => e.click()); await sleep(500); await p.mouse.click(200, 250); await sleep(700); ok(await has(p, '#edF'), 'fiche du nouveau spot pas ouverte'); };
  let demandes = 0; p.on('dialog', () => demandes++);
  await poser(); await p.$eval('#shB [data-a="cancel"]', e => e.click()); await sleep(500);
  ok(!demandes, '« Annuler » sans saisie demande confirmation');
  ok(await titre() === 'Lundi changé', 'journée perdue après « Annuler »');
  await poser(); await p.$eval('#shB [data-a="move"]', e => e.click()); await sleep(500); await p.mouse.click(180, 260); await sleep(700);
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
  await p.$eval('#crT [data-ct="crew"]', e => e.click()); await sleep(300); await p.$eval('#crT [data-ct="docs"]', e => e.click()); await sleep(300);
  ok(!demandes, 'question posée sans saisie');
  await p.type(T1, 'Taxi'); const garde = async (s, n) => { await p.$eval(s, e => e.click()); await sleep(300); ok(demandes === n && await p.$eval(T1, e => e.value).catch(() => '') === 'Taxi', s + ' : saisie perdue ou pas de question (' + demandes + ')'); };
  await garde('#crT [data-ct="crew"]', 1); await garde('#crT [data-cg="listes"]', 2); await garde('#crB [data-a2="docE"]', 3);
  await garde('#crT [data-ct="docs"]', 3); await garde('#crT [data-cg="groupe"]', 3); /* même rubrique : rien à perdre */
  reponse = true; await p.$eval('#crT [data-cg="listes"]', e => e.click()); await sleep(300);
  ok(demandes === 4 && await has(p, '#crB form[data-f="bring"]'), 'pas changé après accord');
  await ctab(p, 'docs'); ok(await p.$eval(T1, e => e.value) === '', 'saisie abandonnée revenue');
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
  await p.click('#crX'); await sleep(500); await p.$eval('#infoB', e => e.click()); await sleep(400); await p.$eval('#itabs [data-t="urg"]', e => e.click()); await sleep(300);
  ok(/306912345/.test(await txt(p, '#urgP')), 'téléphone perdu dans Urgences');
  return p;
});
T('E76', 'Deux touchers sur « Proposer » : une seule idée (#140)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  await crew(p, 'ideas'); await p.$eval('#crB [data-a="newIdea"]', e => e.click()); await sleep(600);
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
  await crew(p, 'docs'); await p.type('#crB form[data-f="doc"] [name="t"]', 'Taxi');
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
  await p.type('#whoF input', 'lea'); await p.click('#whoF .btn'); await sleep(400);
  ok(msg.length === 1 && /Léa.*C'est toi/.test(msg[0]) && !(await moi()) && await cls(p, '#whoM', 'on'), 'fiche reprise sans question : ' + msg);
  await p.type('#whoF input', ' B'); await p.click('#whoF .btn'); await sleep(400); ok(msg.length === 1 && await moi() === 'lea-b', 'nouveau prénom refusé : ' + await moi());
  const q = await page(); await open(q, { db: { crew: { lea: { name: 'Léa', uids: ['autre'] } } }, wait: 3000 });
  await q.type('#whoF input', 'Léa'); await q.click('#whoF .btn'); await sleep(400); ok(await q.evaluate(() => localStorage.getItem('ion27:me:demo')) === 'lea', 'accord sans effet');
  /* fiche au prénom abîmé : retaper son prénom la répare */
  const r = await page(); await open(r, { db: { crew: { paul: { name: { x: 1 } } } }, wait: 3000 });
  await r.type('#whoF input', 'Paul'); await r.click('#whoF .btn'); await sleep(400); ok(await r.evaluate(() => JSON.parse(localStorage.getItem('ion27db:demo')).crew.paul.name) === 'Paul', 'fiche pas réparée'); await r.ctx.close();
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

T('E87', 'Petit écran : « Urgences » visible sans défiler, même avec une annonce et la demande de prénom (#101)', async () => {
  let p;
  for (const [w, h, me] of [[320, 568, null], [640, 360, 'paul'], [320, 568, 'paul']]) {
    if (p) await p.ctx.close();
    p = await page({ width: w, height: h, isMobile: true, hasTouch: true });
    await open(p, { me, db: { crew: CREW, news: { a: { t: 'Pensez à l\'assurance annulation', at: Date.now() } } } });
    const r = await p.evaluate(() => { const b = document.getElementById('urgTop'), r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { dessus: e === b, bas: r.bottom, h: innerHeight }; });
    ok(r.dessus && r.bas <= r.h, w + '×' + h + ' : Urgences cachée ' + JSON.stringify(r));
    const c = await p.$eval('#spCount', e => { const r = e.getBoundingClientRect(), n = document.getElementById('newsS').getBoundingClientRect(); return { haut: r.top, bas: r.bottom, sous: n.top, t: e.textContent }; });
    ok(c.haut >= 0 && c.bas <= c.sous + 1 && c.bas < 70, w + '×' + h + ' : compte à rebours caché ' + JSON.stringify(c));
  }
  /* « Un souci ? Une idée ? » reste touchable en bas de l'accueil */
  for (const [w, h] of [[375, 667], [360, 640], [320, 568]]) {
    await p.ctx.close(); p = await page({ width: w, height: h, isMobile: true, hasTouch: true });
    await open(p, { me: 'paul', db: { crew: CREW, news: { a: { t: 'Annonce', at: Date.now() } } } });
    await p.$eval('.spc', e => { e.scrollTop = 9999; }); await sleep(300);
    ok(await p.$eval('#spRet', b => { const r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; }), w + '×' + h + ' : « Un souci ? » recouvert');
  }
  await shot(p, 'E87');
  await p.click('#urgTop'); await sleep(900);
  ok(await cls(p, '#infoP', 'on') && await p.$eval('#itabs [data-t="urg"]', e => e.classList.contains('on')), 'les urgences ne s\'ouvrent pas');
  return p;
});

T('E88', 'Accueil et « Spots vérifiés » : nuits et milles suivent le programme (#105)', async () => {
  const p = await page(); await open(p, { me: 'paul', db: { crew: CREW } });
  const nuits = () => p.$$eval('#sfig div', a => a.find(e => /nuits au mouillage/.test(e.textContent)).querySelector('b').textContent);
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
  await crew(p, 'ideas'); await p.$eval('#crB [data-a2="explore"]', e => e.click()); await sleep(900);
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

T('E93', 'Police : un service qui ne répond pas ne retarde pas l\'ouverture (#173)', async () => {
  const p = await page(); const suspendues = [];
  p.removeAllListeners('request');
  p.on('request', r => { const u = r.url(); if (u.startsWith(BASE)) return r.continue(); if (/fonts\.googleapis/.test(u)) return suspendues.push(r); r.abort(); });
  const t0 = Date.now(); await p.goto(BASE + '/index.html?local#k=demo', { waitUntil: 'domcontentloaded', timeout: 8000 });
  await p.waitForSelector('#sfig div', { timeout: 5000 });
  ok(suspendues.length > 0, 'la police n\'est pas demandée');
  ok(Date.now() - t0 < 5000, 'ouverture en ' + (Date.now() - t0) + ' ms');
  for (const r of suspendues) r.abort().catch(() => {});
  return p;
});

/* ---------- exécution ---------- */
(async () => {
  browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
  let fail = 0;
  for (const t of TESTS) {
    if (ONLY && !t.id.startsWith(ONLY)) continue;
    const t0 = Date.now(); let err = null, note = '';
    try { const p = await t.fn(); if (p) { if (p.errs.length) err = new Error('erreurs JS : ' + p.errs.join(' | ')); note = p.note || ''; await p.ctx.close(); } }
    catch (e) { err = e; }
    const s = ((Date.now() - t0) / 1000).toFixed(1);
    if (err) fail++;
    console.log((err ? '✗ ' : '✓ ') + t.id + ' ' + t.name + ' (' + s + ' s)' + (err ? '\n    → ' + err.message.split('\n')[0] : '') + (note ? '\n    · ' + note : ''));
  }
  await browser.close();
  console.log('\n' + (fail ? fail + ' test(s) en échec' : 'Tous les tests passent') + '. Captures : ' + SHOTS);
  process.exit(fail ? 1 : 0);
})();
