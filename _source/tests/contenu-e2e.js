/* Essais d'écran de l'Ionienne rangée en base (3.0, ticket 440), sur la construction de RECETTE, en mode démo.
   Équipage et textes inventés ; le voyage est celui livré avec l'appli.
   Lancer : node _source/tests/contenu-e2e.js [E4401]   (construit la recette dans un dossier temporaire et la sert)
   Sommaire : outils (construction, serveur, téléphones, relevé de l'écran) · copie · modifier et annuler · secours
              · nouvelle version · lieux et photos · visiteur · copie fidèle. */
/* global CVT */
const puppeteer = require('puppeteer-core');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), cp = require('child_process');
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/opt/pw-browsers/chromium', '/usr/bin/chromium'].find(f => fs.existsSync(f));
const SHOTS = process.env.SHOTS || '/tmp/ion27-shots', ONLY = process.argv[2] || '', ROOT = path.resolve(__dirname, '../..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MOB = { width: 390, height: 844, isMobile: true, hasTouch: true }, PETIT = { width: 320, height: 568, isMobile: true, hasTouch: true };
const CREW = { fran: { name: 'Skipper', sk: true }, paul: { name: 'Équipier' } };
let BASE = '', browser, DIR = '';
function ok(c, msg) { if (!c) throw new Error(msg); }

/* ---------- construction et serveur ---------- */
function construit() {
  if (process.env.REC) { DIR = process.env.REC; return; } /* recette déjà construite */
  DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'cv-rec-'));
  cp.execFileSync('python3', [path.join(ROOT, '_source/scripts/build_repo.py'), '--recette=' + DIR], { stdio: 'ignore', env: { ...process.env, BUILD: ROOT } });
}
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
const sert = () => new Promise(res => {
  const s = http.createServer((q, r) => { const f = path.join(DIR, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(fs.readFileSync(f)); })
    .listen(0, '127.0.0.1', () => { BASE = 'http://127.0.0.1:' + s.address().port; res(s); }); });

/* ---------- téléphones ---------- */
let ouverts = [];
async function tel(vp = MOB) {
  const ctx = await browser.createBrowserContext(), p = await ctx.newPage(); await p.setViewport(vp);
  p.errs = []; p.dialogues = []; p.charges = 0; p.reponse = true; p.ctx = ctx; ouverts.push(p);
  p.on('pageerror', e => p.errs.push('JS : ' + e.message));
  p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/Failed to load resource|@firebase\//.test(t)) p.errs.push('console : ' + t.slice(0, 200)); });
  p.on('dialog', d => { p.dialogues.push(d.message()); if (p.reponse) d.accept(); else d.dismiss(); });
  p.on('load', () => p.charges++);
  await p.setRequestInterception(true);
  p.on('request', r => { const u = r.url(); if (p.page && u.startsWith(BASE + '/index.html')) return r.respond({ status: 200, contentType: TYPES.html, body: p.page });
    if (u.startsWith(BASE) || /^(data|blob):/.test(u)) return r.continue(); r.abort(); });
  return p;
}
/* ouvre la recette. base : état de la base d'essai ; pub : vitrine reçue par un visiteur ; ls : autres notes du téléphone */
async function ouvre(p, { role = 'sk', base = null, pub = null, ls = {}, k = 'demo', attend = 1300 } = {}) {
  await p.goto('about:blank'); await p.goto(BASE + '/index.html?local#k=none', { waitUntil: 'load' });
  await p.evaluate((k, me, db, pub, ls) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('ion27:garde:' + k, '1'); localStorage.setItem('ion27:visskip', '1');
    if (pub) localStorage.setItem('ion27:pub:vitrine-essai', JSON.stringify(pub)); else { localStorage.setItem('ion27db:' + k, JSON.stringify(db)); localStorage.setItem('ion27:me:' + k, me); }
    for (const x in ls) localStorage.setItem(x, ls[x]); }, k, role === 'sk' ? 'fran' : 'paul', Object.assign({ crew: CREW }, base || {}), pub, ls);
  p.url0 = BASE + '/index.html?local#' + (role === 'vis' ? 'v=vitrine-essai' : 'k=' + k + (role === 'sk' ? '&s=codeskipper123' : ''));
  await rouvre(p, attend);
}
async function rouvre(p, ms = 1300) { await p.goto('about:blank'); await p.goto(p.url0, { waitUntil: 'load' }); await sleep(ms); }
const txt = (p, s) => p.$eval(s, e => e.innerText.trim()).catch(() => '');
const has = (p, s) => p.$(s).then(Boolean);
/* trouver et toucher en un seul temps : entre les deux de « $eval », l'écran peut se redessiner et le geste se perd sur l'ancien bouton (E4404, #458) */
const geste = (p, s, f) => p.evaluate((s, f) => { const e = document.querySelector(s); if (!e) throw new Error('absent : ' + s); e[f](); }, s, f);
const clic = async (p, s, ms = 300) => { await geste(p, s, 'click'); await sleep(ms); };
const cv = (p, a, d, ms = 350) => clic(p, '#crB [data-cv="' + a + '"]' + (d === undefined ? '' : '[data-d="' + d + '"]'), ms);
/* trouvé et rempli d'un seul geste : en deux temps ($eval), un redessin entre les deux donnait l'ancien formulaire, détaché, et rien ne partait */
const met = (p, s, v) => p.evaluate((s, v) => { const e = document.querySelector(s); if (!e) throw new Error('absent : ' + s); e.value = v; e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); }, s, v);
const attend = async (p, f, msg, ms = 8000, ...a) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(f, ...a).catch(() => false)) return; await sleep(100); } throw new Error('attendu en vain : ' + msg); };
const base = (p, k = 'demo') => p.evaluate(k => JSON.parse(localStorage.getItem('ion27db:' + k)), k);
const shot = async (p, n) => { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: SHOTS + '/' + n + '.png' }); };
const retour = async p => { await p.evaluate(() => history.back()); await sleep(500); };
const sansDebord = async (p, ou) => { const o = await p.evaluate(() => { const b = document.getElementById('crB'); return Math.max(document.documentElement.scrollWidth - innerWidth, b.scrollWidth - b.clientWidth); }); ok(o <= 1, ou + ' : déborde de ' + o + ' px'); };
/* le menu du skipper, depuis l'accueil */
const menu = async p => { await p.evaluate(() => CVT.menu()); await sleep(400); };
/* une base où l'Ionienne est déjà copiée, avec d'éventuels changements de contenu */
let COPIE = null;
async function copiee(change) {
  if (!COPIE) { const p = await tel(); await ouvre(p); COPIE = await p.evaluate(() => { const r = CVT.neuf(CVT.prendre(), CVT.ctx(), 1000, 'rev000000a'); if (!r.doc) throw new Error('copie impossible : ' + r.dit); return r.doc; }); await p.ctx.close(); }
  const d = JSON.parse(JSON.stringify(COPIE)); if (change) change(d); return { voyage: { contenu: d } };
}
/* tout ce que l'écran montre du voyage : accueil, pages, légende, jours, cartes, fiches. Ce qui change tout seul
   (compte à rebours, diapositive du moment, météo) est laissé de côté. */
const releve = p => p.evaluate(async () => {
  const R = {}, net = h => h.replace(/ style="opacity[^"]*"/g, '').replace(/\bsrc="data:[^"]{200,}"/g, 'src="data"');
  const q = (n, s) => { R[n] = [...document.querySelectorAll(s)].map(e => net(e.innerHTML)).join('\n'); };
  q('accueil', '#splash .spc h1, #splash .spc h1 + p, #newsS + .kick'); q('slides', '#slides'); q('dots', '#dots'); q('legende', '#legend'); q('jours', '#dayBar');
  /* chaque page est ouverte : certaines ne se dessinent qu'à ce moment-là */
  document.getElementById('infoB').click(); for (const b of [...document.querySelectorAll('#itabs [data-t]')]) b.click(); await new Promise(r => setTimeout(r, 300));
  document.querySelectorAll('#infoP .ipane').forEach(e => { R['page ' + e.dataset.p] = net(e.innerHTML); });
  const D = CVT.donnees(), rang = v => JSON.stringify(v, (_, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x);
  for (const k in D) R['donnees ' + k] = rang(D[k]);
  document.getElementById('goB').click(); await new Promise(r => setTimeout(r, 300));
  for (const d of D.DAYS.map(x => x.id)) { CVT.jour(d); await new Promise(r => setTimeout(r, 60)); R['cartes ' + d] = net(document.getElementById('cards').innerHTML); }
  for (const o of D.STOPS.concat(D.POIS)) { CVT.fiche(o.id); R['fiche ' + o.id] = net(document.getElementById('shB').innerHTML); }
  return R; });
function pareil(a, b, ou) { const K = [...new Set(Object.keys(a).concat(Object.keys(b)))]; ok(K.length > 40, ou + ' : relevé trop court (' + K.length + ')');
  const E = []; for (const k of K) if (a[k] !== b[k]) { let i = 0; while (a[k] && b[k] && a[k][i] === b[k][i]) i++; E.push('« ' + k + ' » diffère : ' + String(a[k]).slice(Math.max(0, i - 60), i + 80) + ' ≠ ' + String(b[k]).slice(Math.max(0, i - 60), i + 80)); }
  if (E.length) throw new Error(ou + ' : ' + E.length + ' différences. ' + E.slice(0, 6).join('\n    ')); }

const TESTS = [];
const T = (id, name, fn) => TESTS.push({ id, name, fn });

/* =================== COPIE =================== */
T('E4401', 'Copier l\'Ionienne puis rouvrir : les mêmes écrans, pour le skipper, un équipier, un visiteur et sans la 3.0', async () => {
  const p = await tel(); await ouvre(p); const av = await releve(p); await rouvre(p);
  await menu(p); await cv(p, 'va', 'acc'); await shot(p, 'E4401-avant'); ok(/encore dans l'appli/.test(await txt(p, '#crB')), 'écran avant la copie');
  await cv(p, 'copie', undefined, 900); const d = (await base(p)).voyage.contenu; ok(d && d.voy === 'ionienne' && d.format === 1, 'pas copié');
  await sansDebord(p, 'après copie'); await shot(p, 'E4401-copie');
  await rouvre(p); ok(await p.evaluate(() => CVT.CV.etat) === 'base', 'pas ouvert depuis la base');
  pareil(av, await releve(p), 'skipper');
  const pub = await p.evaluate(() => CVT.vitrine()); ok(pub.voyage && !/"histo"|\[\[/.test(JSON.stringify(pub.voyage)), 'vitrine');
  const B = { voyage: { contenu: d } }, e1 = await tel(), e2 = await tel(); await ouvre(e1, { role: 'eq' }); const a1 = await releve(e1);
  await ouvre(e2, { role: 'eq', base: B }); await rouvre(e2); ok(await e2.evaluate(() => CVT.CV.etat) === 'base', 'équipier : pas la base'); pareil(a1, await releve(e2), 'équipier');
  const v1 = await tel(), v2 = await tel(), sans = Object.assign({}, pub); delete sans.voyage; await ouvre(v1, { role: 'vis', pub: sans }); const w1 = await releve(v1);
  await ouvre(v2, { role: 'vis', pub }); await rouvre(v2); ok(await v2.evaluate(() => CVT.CV.etat) === 'base', 'visiteur : pas la base');
  const w2 = await releve(v2); pareil(visible(w1), visible(w2), 'visiteur');
  return [p, e1, e2, v1, v2];
});
/* ce qu'un visiteur voit vraiment : le budget et les passages cachés sont dans le code d'origine, masqués par le style */
function visible(R) { const r = { ...R }; delete r['page budget']; Object.keys(r).filter(k => k.startsWith('donnees')).forEach(k => delete r[k]); for (const k in r) r[k] = r[k].replace(/<span class="nvis">.*?<\/span>/g, '').replace(/<(small|b|span|em)[^>]*class="[^"]*nvis[^"]*"[^>]*>.*?<\/\1>/g, '').replace(/\s+/g, ''); return r; }

/* =================== MODIFIER, ANNULER =================== */
const champ = async (p, page, ch) => { await cv(p, 'va', 'p:' + page); await cv(p, 'va', 'c:' + ch); };
const envoie = async (p, ms = 500) => { await geste(p, '#cvF', 'requestSubmit'); await sleep(ms); };
const contenu = async p => (await base(p)).voyage.contenu;
T('E590', 'Boutons retour de « Modifier le voyage » : les deux nomment l\'écran où ils mènent, jusqu\'à un champ et retour, saisie refusée puis acceptée (#590)', async () => {
  const p = await tel(); await ouvre(p, { base: await copiee() }); await menu(p);
  await clic(p, '#crB [data-skr="voyage"]'); await clic(p, '#crB [data-skp="textes"]'); await clic(p, '#crB section[data-sk="voyage/textes"] [data-cv="va"]', 500);
  const haut = () => txt(p, '#crX'), dans = () => p.$eval('#crB [data-cv="va"]', b => b.textContent);
  const deux = async (nom, ou) => ok(await haut() === '‹ ' + nom && await dans() === '‹ ' + nom, ou + ' : « ' + await haut() + ' » en haut, « ' + await dans() + ' » dans l\'écran, attendu « ‹ ' + nom + ' »');
  const touche = async s => { await p.click(s); await sleep(600); };
  await deux('Textes et photos', 'Le voyage'); await shot(p, 'E590-voyage');
  await cv(p, 'va', 'p:accueil'); await deux('Le voyage', 'rubrique'); await shot(p, 'E590-rubrique');
  await cv(p, 'va', 'c:voyage.nom'); await deux('Accueil', 'champ'); await shot(p, 'E590-champ');
  await met(p, '#cvF textarea, #cvF input[type="text"]', ''); await envoie(p);
  ok(/Pas enregistré/.test(await txt(p, '#cvF')), 'nom vide accepté'); await deux('Accueil', 'saisie refusée');
  await met(p, '#cvF textarea, #cvF input[type="text"]', 'Voyage renommé'); await envoie(p);
  ok((await contenu(p)).c.voyage.nom === 'Voyage renommé', 'pas enregistré'); await deux('Le voyage', 'après enregistrement, la rubrique');
  await cv(p, 'va', 'c:voyage.nom'); await touche('#crX'); await deux('Le voyage', 'bouton du haut : champ vers rubrique');
  await cv(p, 'va', 'c:voyage.nom'); await cv(p, 'va', 'p:accueil'); await deux('Le voyage', 'bouton de l\'écran : champ vers rubrique');
  await touche('#crB [data-cv="va"]'); await deux('Textes et photos', 'retour au voyage');
  await cv(p, 'va', 'hist'); await deux('Le voyage', 'derniers changements'); await touche('#crX'); await deux('Textes et photos', 'retour au voyage');
  await touche('#crX'); ok(await haut() === '‹ Le voyage' && /Textes et photos/.test(await txt(p, '#crB section.skpg:not([hidden]) h2')), 'page « Textes et photos » : ' + await haut());
  /* grand écran : le menu reste à côté, le bouton du haut dit « Accueil » et y mène */
  await p.setViewport({ width: 1280, height: 800, isMobile: true, hasTouch: true }); await sleep(600);
  await clic(p, '#crB section[data-sk="voyage/textes"] [data-cv="va"]', 500); ok(await haut() === '‹ Accueil' && await dans() === '‹ Textes et photos', 'grand écran : ' + await haut() + ' / ' + await dans());
  await touche('#crX'); ok(!await p.$eval('#crewP', e => e.classList.contains('on')) && !await p.$eval('#splash', e => e.classList.contains('off')), 'grand écran : « Accueil » n\'y mène pas');
  return p;
});
T('E4402', 'Un texte changé : enregistré avec ce qu\'il remplace, vu par un équipier à l\'ouverture suivante, puis remis d\'un toucher', async () => {
  const p = await tel(); await ouvre(p, { base: await copiee() }); await menu(p); await cv(p, 'va', 'acc');
  await champ(p, 'accueil', 'accueil.titre'); const avant = await p.$eval('#cvF textarea', e => e.value);
  await met(p, '#cvF textarea', '<img src=x onerror=alert(1)> **Titre d\'essai**'); await shot(p, 'E4402-texte'); await envoie(p);
  let d = await contenu(p); ok(d.c.accueil.titre.includes('Titre d\'essai') && d.histo.length === 1, 'pas enregistré');
  ok(await has(p, '#cvN'), 'nouvelle version pas annoncée'); await rouvre(p);
  ok(/<b>Titre d'essai<\/b>/.test(await p.$eval('#splash .spc h1', e => e.innerHTML)) && !await has(p, '#splash .spc h1 img'), 'titre : ' + await p.$eval('#splash .spc h1', e => e.innerHTML));
  const q = await tel(); await ouvre(q, { role: 'eq', base: { voyage: { contenu: d } } }); await rouvre(q);
  ok(/Titre d'essai/.test(await txt(q, '#splash .spc h1')), 'équipier : ' + await txt(q, '#splash .spc h1'));
  ok(!/Le voyage/.test(await q.evaluate(() => { CVT.menu(); return document.getElementById('crB').innerText; })), 'écran du skipper montré à un équipier');
  await menu(p); await cv(p, 'va', 'acc'); await cv(p, 'va', 'hist'); await shot(p, 'E4402-histo'); await cv(p, 'annule', d.histo[0].r, 600);
  d = await contenu(p); ok(d.c.accueil.titre === avant, 'pas remis : ' + d.c.accueil.titre); ok(d.histo.length === 1 && d.histo[0].nul === 1, 'annulation notée');
  await cv(p, 'annule', d.histo[0].r, 600); ok(/Titre d'essai/.test((await contenu(p)).c.accueil.titre), 'annulation pas annulable');
  return [p, q];
});
T('E4403', 'Une liste : ligne ajoutée, montée, retirée ; ligne vide jetée ; saisie gardée quand la base répond ; quitter demande', async () => {
  const p = await tel(PETIT); await ouvre(p, { base: await copiee() }); await menu(p); await cv(p, 'va', 'acc'); await cv(p, 'va', 'p:sac'); await cv(p, 'va', 'c:sac');
  const n0 = await p.$$eval('#cvF fieldset', e => e.length); await cv(p, 'plus'); await cv(p, 'plus');
  const noms = () => p.$$eval('#cvF input[name$=".nom"]', e => e.map(x => x.name)); let N = await noms(); ok(N.length === n0 + 2, 'lignes : ' + N.length);
  await met(p, '#cvF [name="' + N[n0] + '"]', 'Chapeau d\'essai');
  await p.evaluate(() => CVT.st().set('crew', 'paul', { name: 'Autre nom' })); await sleep(700);
  ok(await p.$eval('#cvF [name="' + N[n0] + '"]', e => e.value) === 'Chapeau d\'essai', 'saisie perdue');
  await cv(p, 'haut', N[n0].split('.')[0]); N = await noms(); ok(await p.$eval('#cvF [name="' + N[n0 - 1] + '"]', e => e.value) === 'Chapeau d\'essai', 'pas montée');
  await cv(p, 'ote', N[0].split('.')[0]); await sansDebord(p, 'liste'); await shot(p, 'E4403-liste');
  p.reponse = false; await cv(p, 'va', 'p:sac'); ok(p.dialogues.length === 1 && await has(p, '#cvF'), 'quitté sans demander'); p.reponse = true;
  await envoie(p); const c = (await contenu(p)).c; ok(c.sac.length === n0 && c.sac[n0 - 2].nom === 'Chapeau d\'essai' && c.sac.every(x => x.nom && x.id), 'liste : ' + JSON.stringify(c.sac.slice(-3)));
  await rouvre(p); await clic(p, '#goB'); await clic(p, '#infoB'); await clic(p, '#itabs [data-t="sac"]'); ok(/Chapeau d'essai/.test(await txt(p, '#infoP')), 'pas dans Mon sac');
});
T('E4404', 'Deux téléphones sur le même texte : le second voit l\'autre version et choisit ; sur deux textes différents, rien ne se perd', async () => {
  const p = await tel(); await ouvre(p, { base: await copiee() }); await menu(p); await cv(p, 'va', 'acc');
  const ailleurs = (ch, v) => p.evaluate((ch, v) => { const st = CVT.st(), d = JSON.parse(localStorage.getItem('ion27db:demo')).voyage.contenu, k = ch.split('.'), r = CVT.change(d, ch, d.c[k[0]][k[1]], v, CVT.ctx(), Date.now(), 'ailleurs' + Math.random().toString(36).slice(2, 8)); st.set('voyage', 'contenu', r.doc); }, ch, v);
  await champ(p, 'accueil', 'accueil.texte'); await met(p, '#cvF textarea', 'Ma version'); await ailleurs('accueil.accroche', 'Accroche ailleurs'); await sleep(300); await envoie(p);
  let c = (await contenu(p)).c; ok(c.accueil.texte === 'Ma version' && c.accueil.accroche === 'Accroche ailleurs', 'un des deux perdu');
  await cv(p, 'va', 'c:accueil.texte'); await met(p, '#cvF textarea', 'Ma suite'); await ailleurs('accueil.texte', 'La leur'); await envoie(p);
  /* on attend l'écran plutôt qu'un délai fixe : sur une machine chargée il arrive plus tard (#458) */
  const conflit = v => attend(p, v => { const t = (document.querySelector('#cvF') || {}).innerText || ''; return /Changé entre-temps/.test(t) && t.includes(v); }, 'conflit pas dit', 8000, v), lu = (v, msg) => attend(p, v => JSON.parse(localStorage.getItem('ion27db:demo')).voyage.contenu.c.accueil.texte === v, msg, 8000, v);
  await conflit('La leur'); ok((await contenu(p)).c.accueil.texte === 'La leur', 'écrasé'); await shot(p, 'E4404-conflit');
  await cv(p, 'mienne', undefined, 600); await lu('Ma suite', 'la mienne pas mise'); await attend(p, () => !document.querySelector('#cvF'), 'formulaire resté ouvert'); ok((await contenu(p)).c.accueil.texte === 'Ma suite', 'la mienne pas mise');
  await cv(p, 'va', 'c:accueil.texte'); await met(p, '#cvF textarea', 'Encore'); await ailleurs('accueil.texte', 'La leur 2'); await envoie(p); await conflit('La leur 2'); await cv(p, 'sienne', undefined, 500);
  c = (await contenu(p)).c; ok(c.accueil.texte === 'La leur 2', 'la leur pas gardée'); ok(!await has(p, '#cvF'), 'resté sur le formulaire');
});
T('E4405', 'Sans réseau ou refusé par la base : rien d\'enregistré, la saisie reste, la raison est dite', async () => {
  const p = await tel(); await ouvre(p, { base: await copiee() }); await menu(p); await cv(p, 'va', 'acc'); await champ(p, 'accueil', 'accueil.texte'); await met(p, '#cvF textarea', 'Pas parti');
  await p.setOfflineMode(true); await envoie(p); ok(/il faut du réseau/.test(await txt(p, '#cvF')), 'hors ligne : ' + await txt(p, '#cvF')); ok(await p.$eval('#cvF textarea', e => e.value) === 'Pas parti', 'saisie perdue'); await p.setOfflineMode(false);
  await p.evaluate(() => localStorage.setItem('ion27:deny', '1')); await envoie(p); ok(/seul le skipper/.test(await txt(p, '#cvF')), 'refus : ' + await txt(p, '#cvF'));
  await p.evaluate(() => localStorage.removeItem('ion27:deny')); ok(!(await contenu(p)).histo.length, 'écrit quand même');
  await met(p, '#cvF textarea', 'Un [[ mal fermé'); await envoie(p); ok(/Pas enregistré/.test(await txt(p, '#cvF .alr')), 'texte bancal accepté');
  await envoie(p); ok(!(await contenu(p)).histo.length, 'bancal enregistré');
});

/* =================== SECOURS =================== */
T('E4406', 'Base muette : la copie du téléphone, sinon le voyage du code, complet et annoncé « copie de secours »', async () => {
  const p = await tel(); await ouvre(p, { role: 'eq', ls: { 'ion27:cache': '1' } }); await p.setOfflineMode(false);
  await p.evaluateOnNewDocument(() => Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false, configurable: true })); await rouvre(p, 2500);
  ok(/Copie de secours/.test(await txt(p, '#cvS')), 'pas annoncée : ' + await txt(p, '#cvS')); await shot(p, 'E4406-secours'); await clic(p, '#goB'); ok(await has(p, '#cards .card'), 'voyage vide');
  const q = await tel(); await ouvre(q, { role: 'eq', base: await copiee(d => { d.c.accueil.titre = 'Titre gardé'; }) }); await rouvre(q);
  await q.evaluate(() => { localStorage.setItem('ion27:cache', '1'); }); await q.evaluateOnNewDocument(() => Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false, configurable: true })); await rouvre(q, 2500);
  ok(await txt(q, '#splash .spc h1') === 'Titre gardé', 'copie du téléphone perdue'); ok(!await has(q, '#cvS'), 'annoncée à tort : ' + await txt(q, '#cvS'));
});
T('E4407', 'Contenu illisible, bancal ou piégé en base : l\'appli garde la dernière version bonne et le dit ; le skipper peut remettre l\'origine', async () => {
  for (const [nom, casse] of [['format', d => { d.format = 9; }], ['renvoi', d => { d.c.jours[0].stops = ['nulle-part']; }], ['photo', d => { d.c.ph[Object.keys(d.c.ph)[0]].u = 'javascript:alert(1)'; }], ['vide', d => { d.c = {}; }]]) {
    const p = await tel(); await ouvre(p, { base: await copiee(casse) }); await rouvre(p); ok(await p.evaluate(() => CVT.CV.etat) === 'code', nom + ' : affiché'); ok(/Copie de secours/.test(await txt(p, '#cvS')), nom + ' : pas dit');
    if (nom === 'renvoi') { await menu(p); await cv(p, 'va', 'acc'); ok(/illisible/.test(await txt(p, '#crB')), 'skipper pas prévenu'); await cv(p, 'origine', undefined, 700); const d = await contenu(p); ok(d.c.jours[0].stops[0] !== 'nulle-part', 'origine pas remise'); ok(!await has(p, '#cvS'), 'encore dit illisible : ' + await txt(p, '#cvS')); }
    ok(!p.errs.length, nom + ' : ' + p.errs.join()); await p.ctx.close(); }
  /* une version qui empêche l'appli de s'ouvrir : essayée trois fois, puis la précédente */
  const q = await tel(); await ouvre(q, { role: 'eq', base: await copiee(d => { d.c.accueil.titre = 'Bonne'; }) }); await rouvre(q);
  await q.evaluate(async d => { CVT.st().set('voyage', 'contenu', d); }, (await copiee(d => { d.rev = 'mauvaise1'; d.c.accueil.titre = 'Mauvaise'; })).voyage.contenu); await sleep(2500);
  /* noté depuis une page vide : une appli bien ouverte efface cette note en se fermant */
  await q.goto('about:blank'); await q.goto(BASE + '/index.html?local#k=none', { waitUntil: 'load' }); await q.evaluate(() => { const k = Object.keys(localStorage).find(x => /^(rec:)?ion27:cv:[^:]+$/.test(x)); localStorage.setItem(k.replace(/^rec:/, '') + ':es', 'mauvaise1:3'); }); await rouvre(q, 2000);
  ok(await txt(q, '#splash .spc h1') === 'Bonne', 'pas revenu à la précédente : ' + await txt(q, '#splash .spc h1')); ok(/précédente est affichée/.test(await txt(q, '#cvS')), 'pas dit : ' + await txt(q, '#cvS'));
  await rouvre(q, 2000); ok(await txt(q, '#splash .spc h1') === 'Bonne', 'la mauvaise est revenue');
});

/* =================== NOUVELLE VERSION =================== */
const recoit = async (p, titre, rev) => { const d = (await copiee(d => { d.rev = rev; d.c.accueil.titre = titre; })).voyage.contenu; await p.evaluate(d => { CVT.st().set('voyage', 'contenu', d); }, d); };
T('E4408', 'Une nouvelle version arrive : sur l\'accueil l\'appli se rouvre une fois ; pendant une lecture ou une saisie, une pastille attend', async () => {
  const p = await tel(); await ouvre(p, { role: 'eq', base: await copiee() }); let n = p.charges;
  await recoit(p, 'Deuxième', 'rev000000b'); await sleep(2500); ok(p.charges === n + 1, 'rechargée ' + (p.charges - n) + ' fois'); ok(await txt(p, '#splash .spc h1') === 'Deuxième', 'pas affichée'); ok(!await has(p, '#cvN'), 'pastille de trop');
  await clic(p, '#goB'); n = p.charges; await recoit(p, 'Troisième', 'rev000000c'); await sleep(1500); ok(p.charges === n && await has(p, '#cvN'), 'sur la carte : pastille attendue'); await shot(p, 'E4408-pastille');
  await clic(p, '#cvN', 2000); ok(await txt(p, '#splash .spc h1') === 'Troisième', 'pastille sans effet'); ok(!await has(p, '#cvN'), 'pastille restée');
  /* mémoire pleine : la version ne peut pas être gardée, l'appli ne se recharge pas en boucle */
  await p.evaluate(() => { let t = 'x'.repeat(1e6); for (let i = 0; t.length > 1000; i++) try { localStorage.setItem('bourre' + i, t); } catch (_) { t = t.slice(0, t.length / 2); } });
  n = p.charges; await p.evaluate(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/^(rec:)?ion27db/.test(k)) return; return o.call(this, k, v); }; });
  await recoit(p, 'Quatrième ' + 'y'.repeat(60), 'rev000000d'); await sleep(2500); ok(p.charges - n <= 1, 'en boucle : ' + (p.charges - n));
});

/* =================== LIEUX, JOURNÉES, PHOTOS =================== */
const lieu = p => p.evaluate(() => CVT.donnees().STOPS.find(s => s.type === 'nuit').id);
T('E4420', 'Première photo du téléphone sur un lieu qui n\'en avait pas : enregistrée, jamais prise pour une adresse (#385)', async () => {
  const f = path.join(os.tmpdir(), 'cv-photo2.png'); const p = await tel(), b0 = await copiee(), s = b0.voyage.contenu.c.stops.find(s => s.type === 'nuit'); s.ph = ''; await ouvre(p, { base: b0 }); await clic(p, '#goB');
  fs.writeFileSync(f, Buffer.from((await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 600; c.getContext('2d').fillRect(100, 100, 300, 200); return c.toDataURL('image/png'); })).split(',')[1], 'base64'));
  await p.evaluate(id => CVT.editeur(id), s.id); await sleep(300); await (await p.$('#cvPhF')).uploadFile(f); await attend(p, () => { const i = document.getElementById('cvPhI'); return i && !i.hidden && /^data:/.test(i.src); }, 'aperçu');
  await geste(p, '#edF', 'requestSubmit'); await sleep(700); const b = await base(p), ph = b.voyage['ph-' + s.id];
  ok(!!ph && /^data:image\/jpeg/.test(b.voyage[ph.im].img), 'photo pas écrite'); ok(!(b.prog && b.prog[s.id] && b.prog[s.id].ph), 'repère pris pour une adresse : ' + JSON.stringify(b.prog));
});
T('E4409', 'Fiche d\'un lieu et journée modifiées : chaque geste se défait d\'un toucher, sauf si la fiche a changé depuis', async () => {
  const p = await tel(), prog0 = { avant: { name: 'Lieu ajouté', type: 'visite', la: 38.7, lo: 20.7, day: 'dim', add: 1 } }; await ouvre(p, { base: Object.assign(await copiee(), { prog: prog0 }) }); await clic(p, '#goB'); const id = await lieu(p);
  const modif = async v => { await p.evaluate(id => CVT.editeur(id), id); await sleep(300); await met(p, '#edF [name="short"]', v); await geste(p, '#edF', 'requestSubmit'); await sleep(600); };
  await modif('Nom essai'); let b = await base(p); ok(b.prog[id].short === 'Nom essai', 'pas écrit'); let g = Object.keys(b.voyage).filter(k => k.startsWith('g-')); ok(g.length === 1, 'gestes : ' + g.length);
  const ap = JSON.stringify(b.days || {}); await menu(p); await cv(p, 'va', 'acc'); await cv(p, 'va', 'hist'); await shot(p, 'E4409-histo'); await cv(p, 'defait', g[0], 600);
  b = await base(p); ok(!b.prog[id].short, 'pas défait : ' + JSON.stringify(b.prog[id])); ok(b.prog.avant.name === 'Lieu ajouté', 'autre fiche touchée'); ok(ap.length >= JSON.stringify(b.days || {}).length - 60, 'journées');
  await clic(p, '#crewP .x, #crewP [data-close]', 300).catch(() => {});
  await modif('Un'); await modif('Deux'); b = await base(p); g = Object.entries(b.voyage).filter(([k]) => k.startsWith('g-')).sort((x, y) => x[1].at - y[1].at).map(x => x[0]);
  await menu(p); await cv(p, 'va', 'acc'); await cv(p, 'va', 'hist'); await cv(p, 'defait', g[g.length - 2], 500); ok((await base(p)).prog[id].short === 'Deux', 'a défait un changement recouvert');
});
T('E4410', 'Photo du téléphone sur un lieu : l\'équipage la voit ; le programme garde la photo d\'origine, pour une version d\'avant ; on la retire', async () => {
  const f = path.join(os.tmpdir(), 'cv-photo.png'); const p = await tel(); await ouvre(p, { base: await copiee() }); await clic(p, '#goB'); const id = await lieu(p);
  fs.writeFileSync(f, Buffer.from((await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 600; const g = c.getContext('2d'); g.fillStyle = '#0a7'; g.fillRect(0, 0, 900, 600); g.fillStyle = '#fff'; g.fillRect(100, 100, 300, 200); return c.toDataURL('image/png'); })).split(',')[1], 'base64'));
  await p.evaluate(id => CVT.editeur(id), id); await sleep(300); await (await p.$('#cvPhF')).uploadFile(f); await attend(p, () => { const i = document.getElementById('cvPhI'); return i && !i.hidden && /^data:/.test(i.src); }, 'aperçu');
  await met(p, '#cvPhM', 'Légende d\'essai'); await shot(p, 'E4410-editeur'); ok(!Object.keys((await base(p)).voyage).some(k => k.startsWith('ph-')), 'partie avant « Enregistrer »');
  await geste(p, '#edF', 'requestSubmit'); await sleep(700); const b = await base(p); const im = b.voyage['ph-' + id].im; ok(/^data:image\/jpeg/.test(b.voyage[im].img), 'pas écrite'); ok(!(b.prog && b.prog[id] && b.prog[id].ph), 'photo dans prog');
  const q = await tel(); await ouvre(q, { role: 'eq', base: b }); await clic(q, '#goB'); await q.evaluate(id => CVT.fiche(id), id); await sleep(300); ok(/^data:/.test(await q.$eval('#shB figure img', e => e.src)) && /Légende d'essai/.test(await txt(q, '#shB')), 'équipier'); await shot(q, 'E4410-fiche');
  /* choisir une autre photo dans une version d'avant la 3.0 : ce choix plus récent l'emporte */
  const z = await tel(); await ouvre(z, { role: 'eq', base: Object.assign({}, b, { prog: { [id]: { ph: Object.keys((await contenu(p)).c.ph).find(k => k !== b.voyage.contenu.c.stops.find(s => s.id === id).ph), maj: 9 } } }) }); await clic(z, '#goB'); await z.evaluate(id => CVT.fiche(id), id); await sleep(300); ok(!/^data:/.test(await z.$eval('#shB figure img', e => e.src)), 'choix plus récent ignoré');
  /* rouvrir la fiche et l'enregistrer sans toucher à la photo la garde */
  const enreg = async () => { await geste(p, '#edF', 'requestSubmit'); await sleep(700); }, montre = async () => { await p.evaluate(id => CVT.fiche(id), id); await sleep(300); return p.$eval('#shB figure img', e => e.src); };
  await p.evaluate(id => CVT.editeur(id), id); await sleep(300); await met(p, '#edF [name="short"]', 'Autre'); await enreg(); ok((await base(p)).voyage['ph-' + id].im === im, 'photo perdue');
  /* une description changée avant la photo, puis défaite : la photo reste */
  const dg = await tel(); await ouvre(dg, { base: await copiee() }); await clic(dg, '#goB'); const sauve = async f => { await dg.evaluate(id => CVT.editeur(id), id); await sleep(300); await f(); await geste(dg, '#edF', 'requestSubmit'); await sleep(700); };
  await sauve(() => met(dg, '#edF [name="pitch"]', 'Phrase essai')); const g1 = Object.keys((await base(dg)).voyage).find(k => k.startsWith('g-'));
  await sauve(async () => { await met(dg, '#edF [name="short"]', 'Nom et photo'); await (await dg.$('#cvPhF')).uploadFile(f); await attend(dg, () => /^data:/.test(document.getElementById('cvPhI').src), 'aperçu'); });
  ok(/fiche et photo$/.test(await dg.evaluate(() => CVT.CV.gestes[0].nom)), 'nom du geste : ' + await dg.evaluate(() => CVT.CV.gestes[0].nom));
  await sauve(() => met(dg, '#edF [name="short"]', (b.voyage.contenu.c.stops.find(s => s.id === id) || {}).short)); await menu(dg); await cv(dg, 'va', 'acc'); await cv(dg, 'va', 'hist'); await cv(dg, 'defait', g1, 700); ok(!/Phrase essai/.test(JSON.stringify((await base(dg)).prog)), 'phrase pas défaite');
  await dg.evaluate(id => CVT.fiche(id), id); await sleep(300); ok(/^data:/.test(await dg.$eval('#shB figure img', e => e.src)), 'photo disparue avec la phrase');
  /* photo d'origine remise, puis annulée : la mienne revient */
  await menu(p); await cv(p, 'va', 'acc'); await cv(p, 'phorig', id, 600); ok(!/^data:/.test(await montre()), 'encore montrée'); const mienne = b.voyage[im].img;
  const dernier = async () => { await menu(p); await cv(p, 'va', 'acc'); await cv(p, 'va', 'hist'); await cv(p, 'defait', await p.$eval('#crB [data-cv="defait"]', e => e.dataset.d), 700); };
  ok(/: photo/.test(await p.evaluate(() => CVT.CV.gestes[0].nom)), 'geste pas nommé'); await dernier(); ok(await montre() === mienne, 'ma photo pas revenue');
  /* une photo du catalogue à la place, dans la fiche, puis annulée */
  await p.evaluate(id => CVT.editeur(id), id); await sleep(300); await p.$eval('#edF [name="ph"]', e => { e.value = [...e.options].map(o => o.value).find(v => v && v !== 'url' && !v.startsWith('l_')); e.dispatchEvent(new Event('change', { bubbles: true })); }); await enreg(); ok(!/^data:/.test(await montre()), 'catalogue pas montré'); await dernier(); ok(await montre() === mienne, 'ma photo pas revenue après le catalogue');
});

T('E4414', 'Une mise à jour de l\'appli connaît un lieu de plus que le contenu en base : les textes du skipper restent ; un contenu d\'une version plus récente ne s\'écrase pas', async () => {
  const p = await tel(); await ouvre(p, { base: await copiee(d => { d.c.accueil.titre = 'À garder'; const pris = new Set(d.c.jours.concat(Object.values(d.c.longues)).flatMap(j => (j.seq || []).concat(j.stops))); d.c.pois = d.c.pois.filter((o, i) => i || pris.has(o.id)); d.c.pois.pop(); d.c.jours.concat(Object.values(d.c.longues)).forEach(j => { if (j.seq) j.seq = j.seq.filter(x => d.c.stops.concat(d.c.pois).some(o => o.id === x)); }); }) });
  await rouvre(p); ok(await txt(p, '#splash .spc h1') === 'À garder', 'rejeté : ' + await txt(p, '#cvS')); await clic(p, '#goB'); ok(await has(p, '#cards .card'), 'programme vide');
  const q = await tel(); await ouvre(q, { base: await copiee(d => { d.format = 3; }) }); await menu(q); await cv(q, 'va', 'acc'); ok(/à jour/.test(await txt(q, '#crB')) && !await has(q, '#crB [data-cv="origine"]'), 'écrasement proposé');
});
T('E4416', 'Une page Infos du code que la copie ne sait pas lire : l\'appli s\'ouvre quand même, avec son contenu', async () => {
  const p = await tel(), h = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8'), m = /<div[^>]*class="ipane[^>]*data-p="eau"[^>]*>/.exec(h) || /<[^>]*data-p="eau"[^>]*>/.exec(h); ok(m, 'page introuvable');
  p.page = h.replace(m[0], m[0] + '<table><tr><td>Forme inconnue</td></tr></table>'); await ouvre(p, { base: await copiee(d => { d.c.accueil.titre = 'En base'; }) }); await clic(p, '#goB'); ok(await has(p, '#cards .card'), 'appli bloquée'); ok(await p.evaluate(() => CVT.CV.hors === true), 'le test ne prouve rien'); await menu(p); ok(!await has(p, '#crB [data-cv]'), 'écran proposé');
});
T('E4415', 'La pastille « Le voyage a changé » laisse libres « Placer ici » et les boutons d\'une fiche en cours de saisie', async () => {
  const p = await tel({ width: 360, height: 640, isMobile: true, hasTouch: true }); await ouvre(p, { base: await copiee() }); await clic(p, '#goB'); const id = await lieu(p); await p.evaluate(id => CVT.editeur(id), id); await sleep(300);
  await recoit(p, 'Autre', 'rev000000z'); await sleep(900); const vu = () => p.$eval('#cvN', e => getComputedStyle(e).display !== 'none').catch(() => null); ok(await vu() === false, 'sur la fiche : ' + await vu());
  p.reponse = true; await p.evaluate(() => { document.querySelector('#edF').closest('#shB').querySelector('[data-a="cancel"]').click(); }); await sleep(500); ok(await vu() === true, 'pas revenue');
});

/* =================== VISITEUR, COPIE, RETOUR =================== */
T('E4411', 'Visiteur : ni budget, ni passage caché, ni historique ; lien coupé, la copie part', async () => {
  const p = await tel(); await ouvre(p, { base: await copiee(d => { d.c.accueil.texte = 'Public [[secret-essai]] fin'; d.histo = [{ r: 'x', at: 1, ch: 'accueil.texte', av: '"ancien-essai"', ap: '"y"' }]; }) }); await rouvre(p);
  const pub = await p.evaluate(() => CVT.vitrine()); const t = JSON.stringify(pub); ok(pub.voyage && !/secret-essai|ancien-essai/.test(t) && !pub.voyage.c.budget.lignes.length, 'fuite');
  /* la vue des proches attend le contenu, et ne part pas avec un contenu illisible */
  ok(/connecté à Firebase/.test(await p.evaluate(() => CVT.publier())), 'contenu reçu : publication retenue'); ok(/illisible/.test(await p.evaluate(() => { CVT.CV.illisible = 'essai'; return CVT.publier(); })), 'publiée malgré un contenu illisible'); ok(/synchronisé/.test(await p.evaluate(() => { CVT.CV.vu = false; return CVT.publier(); })), 'publiée avant le contenu');
  const v = await tel(); await ouvre(v, { role: 'vis', pub }); await rouvre(v); ok(/Public\s+fin/.test(await txt(v, '#splash .spc h1 + p')), 'texte : ' + await txt(v, '#splash .spc h1 + p')); ok(!/secret-essai/.test(await v.content()), 'dans la page');
  ok(await v.evaluate(() => Object.keys(localStorage).some(k => k.includes('ion27:cvp:'))), 'copie attendue');
  await v.evaluate(() => localStorage.removeItem('ion27:pub:vitrine-essai')); await rouvre(v); ok(!await v.evaluate(() => Object.keys(localStorage).some(k => k.includes('ion27:cvp:') && !k.endsWith(':non'))), 'copie gardée après coupure'); ok(await v.evaluate(() => CVT.CV.etat) === 'code', 'contenu gardé après coupure');
});
T('E4412', 'Contenu copié en base : l\'appli montre la même chose qu\'avant la copie ; votes, idées et carnet intacts', async () => {
  const autres = { ideas: { i1: { t: 'Idée essai', by: 'paul', at: 5, likes: { paul: true } } }, carnetp: { c1: { day: 'dim', text: 'Souvenir', by: 'paul', at: 1 } } };
  const p = await tel(), q = await tel(); await ouvre(p, { base: autres }); const a = await releve(p);
  await ouvre(q, { base: Object.assign(await copiee(), autres) }); await rouvre(q); pareil(a, await releve(q), 'après la copie');
  const b = await base(q); ok(JSON.stringify([b.ideas, b.carnetp]) === JSON.stringify([autres.ideas, autres.carnetp]), 'données touchées');
});
T('E4413', 'Petit écran : chaque texte s\'ouvre sans déborder, et « retour » remonte d\'un cran à la fois', async () => {
  const p = await tel(PETIT); await ouvre(p, { base: await copiee() }); await menu(p); await cv(p, 'va', 'acc'); await sansDebord(p, 'accueil');
  const pages = await p.$$eval('#crB [data-cv="va"][data-d^="p:"]', e => e.map(x => x.dataset.d)); ok(pages.length === 7, 'pages : ' + pages.length);
  for (const pg of pages) { await cv(p, 'va', pg, 80); await sansDebord(p, pg); const L = await p.$$eval('#crB [data-d^="c:"]', e => e.map(x => x.dataset.d)); ok(L.length, pg + ' vide');
    for (const c of L) { await cv(p, 'va', c, 50); await sansDebord(p, c); ok(await has(p, '#cvF'), c + ' : pas de formulaire'); await cv(p, 'va', pg, 50); } await cv(p, 'va', 'acc', 80); }
  await cv(p, 'va', 'p:voyage'); await cv(p, 'va', (await p.$eval('#crB [data-d^="c:"]', e => e.dataset.d))); await shot(p, 'E4413-petit');
  await retour(p); ok(!await has(p, '#cvF') && await has(p, '#crB [data-d^="c:"]'), 'retour 1'); await retour(p); ok(await has(p, '#crB [data-d="p:voyage"]'), 'retour 2'); await retour(p); ok(await has(p, '#crB [data-cv="va"][data-d="acc"]') && !await has(p, '#crB [data-d="hist"]'), 'retour 3');
  await retour(p); ok(!await p.$eval('#crewP', e => e.classList.contains('on')), 'retour 4');
});

T('E4417', 'Photo livrée avec l\'appli changée depuis la copie : la nouvelle image s\'affiche avec son crédit, pas celui gardé en base', async () => {
  const B = await copiee(d => { d.c.ph.ligia = { a: 'Ancien auteur', u: 'https://example.org/ancienne', c: 'Ancienne légende' }; });
  const p = await tel(); await ouvre(p, { base: B }); await rouvre(p); ok(await p.evaluate(() => CVT.CV.etat) === 'base', 'pas ouvert depuis la base');
  const h = await p.$eval('#creds', e => e.textContent); ok(h.includes('Le catamaran au ponton de Ligia') && !h.includes('Ancien'), 'crédit : ' + h.slice(0, 200));
});

/* =================== CONVERSION (4.0, #574) =================== */
/* une photo de la base a une adresse « blob: » : on la ramène au fichier dont elle est la copie. La bande du bateau redessinée
   porte une marque de plus, et les fiches de la base arrivent par ordre alphabétique (crédits, « Photo à venir » en plus). L'espace insécable du code est une simple espace en base depuis la 3.0. */
const P574 = p => p.evaluate(() => { const P = CVT.photos(), r = {}; for (const k of Object.keys(P)) r[P[k]] = 'photos/' + k + '.jpg'; return r; });
async function releve574(p) { const R = await releve(p), B = await P574(p);
  for (const k in R) { R[k] = R[k].replace(/blob:[^"]+/g, u => B[u] || u).replace(/ data-(nom|slot|cred|cnv|ph)="[^"]*"/g, '').replace(/ class="([^"]*)"/g, (_, c) => c.trim() ? ' class="' + c.trim() + '"' : '').replace(/ (data-zoom|tabindex|role|loading)="[^"]*"/g, '').replace(/ id="boatGal"/, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').replace(/ ?(<[^>]+>) ?/g, '$1');
    if (k === 'page bateau') R[k] = R[k].replace(/(<ul [^>]*id="creds"[^>]*>)([\s\S]*?)(<\/ul>)/, (_, a, l, z) => a + l.split('</li>').sort().join('</li>') + z);
    if (k === 'donnees PH') { const o = JSON.parse(R[k]); delete o.fond; R[k] = JSON.stringify(o); } }
  R.vol = await p.evaluate(() => CVT.vol()); R.routes = await p.evaluate(() => { const [A, L] = CVT.routes(); return JSON.stringify(Object.keys(A).filter(k => !k.includes('~')).sort().map(k => [k, A[k], L[k]])); });
  R.entete = await p.$eval('#splash .sptop', e => e.innerText.split('\n')[0]); return R; }
const conv574 = p => p.evaluate(() => { const r = {}; for (const k of Object.keys(localStorage)) { const n = k.replace(/^rec:/, ''); if (/^ion27:(cv|cv2|conv|voys)\b/.test(n)) r[n] = Storage.prototype.getItem.call(localStorage, n); } return r; });
const photos574 = (p, n = 45) => attend(p, n => Object.values(CVT.photos()).filter(u => /^blob:/.test(u)).length >= n, 'photos de la base', 15000, n);
async function convertit574(p) { await menu(p); await cv(p, 'va', 'acc'); await cv(p, 'convertir'); await attend(p, () => window.CVT && CVT.CV.etat === 'base' && !!CVT.CV.c.traces, 'voyage converti', 30000); await sleep(1300); }

/* une étape ajoutée au bout du monde : son trajet ne doit pas disparaître après la conversion. « Mes voyages » : ouvert, et le toucher ne recharge pas. */
const LOIN574 = { prog: { 'c-loin': { name: 'Loin essai', type: 'nuit', la: 43.2, lo: 5.3, day: 'mar', at: 1 } }, days: { mar: { seq: ['c-loin'], at: 1 } } };
async function mes574(p) { const r = { titre: await p.title(), trajets: await p.evaluate(() => { const [A, L] = CVT.routes(); return JSON.stringify(Object.keys(A).filter(k => k.includes('~')).sort().map(k => [k, L[k]])); }), choix: await p.evaluate(() => JSON.stringify(CVT.choixPhotos())) };
  ok(r.trajets.includes('c-loin'), 'trajet lointain absent : ' + r.trajets); await p.evaluate(() => CVT.voyages()); await sleep(500); r.liste = await txt(p, '.vyav[data-id="p"]'); p.charges = 0; await clic(p, '.vyav[data-id="p"]', 1200); ok(!p.charges, 'rechargé en touchant le voyage ouvert'); await rouvre(p); return r; }

T('E5741', 'Convertir le voyage : les mêmes écrans avant et après, pour le skipper et un équipier ; ce que lit une version d\'avant n\'a pas bougé', async () => {
  const p = await tel(); await ouvre(p, { base: Object.assign(await copiee(), LOIN574) }); await rouvre(p); const a = await releve574(p), m0 = await mes574(p), n0 = await conv574(p); await rouvre(p);
  await menu(p); await cv(p, 'va', 'acc'); await shot(p, 'E5741-avant'); await sansDebord(p, 'avant');
  await rouvre(p); await convertit574(p); const d = (await base(p)).voyage; ok(d.contenu.format === 2 && d.avant.doc.format === 1 && Object.keys(d.contenu.c.photos).length === 45, 'base');
  await photos574(p); pareil(a, await releve574(p), 'converti'); const m1 = await mes574(p); for (const k in m0) ok(m0[k] === m1[k], k + ' : ' + m0[k] + ' ≠ ' + m1[k]); ok(/Ouvert/.test(m0.liste), 'le test ne prouve rien'); const n1 = await conv574(p);
  ok(n1['ion27:cv:rec_demo'] === n0['ion27:cv:rec_demo'] && n1['ion27:voys'] === n0['ion27:voys'] && n1['ion27:conv:demo'] && n1['ion27:cv2:rec_demo'], 'notes : ' + Object.keys(n1));
  await rouvre(p); await menu(p); await cv(p, 'va', 'acc'); await sansDebord(p, 'après'); ok(await has(p, '#crB [data-cv="deconvertir"]') && !await has(p, '#crB [data-cv="origine"]'), 'boutons'); await shot(p, 'E5741-apres');
  ok((await p.evaluate(() => location.hash)).startsWith('#k=demo'), 'adresse changée');
  /* un équipier qui avait l'ancienne copie passe tout seul au nouveau chemin, et voit la même chose */
  const e = await tel(); await ouvre(e, { role: 'eq', base: await copiee() }); await rouvre(e); const b = await releve574(e);
  await e.evaluate(async (d, k) => { const r = JSON.parse(localStorage.getItem('ion27db:demo')); r.voyage = d; localStorage.setItem('ion27db:demo', JSON.stringify(r)); }, d);
  await rouvre(e, 3500); ok(await e.evaluate(() => !!CVT.CV.c.traces), 'équipier resté sur l\'ancien chemin'); pareil(b, await releve574(e), 'équipier');
  /* ce que verraient les proches ne change pas : même vitrine, au format 1 */
  const v = await p.evaluate(() => CVT.vitrine()); ok(v.voyage.format === 1 && !v.voyage.c.traces && !/"histo"|\[\[/.test(JSON.stringify(v.voyage)), 'vitrine');
  const w = await tel(); await ouvre(w, { role: 'vis', pub: v }); await rouvre(w); ok(await w.evaluate(() => CVT.CV.etat) === 'base', 'visiteur');
});

T('E5742', 'Annuler la conversion : l\'original revient tel quel ; un texte changé depuis est nommé avant ; un refus ne change rien', async () => {
  const p = await tel(), B = await copiee(); await ouvre(p, { base: B }); await rouvre(p); const a = await releve574(p); await rouvre(p); await convertit574(p);
  await menu(p); await cv(p, 'va', 'acc'); await champ(p, 'accueil', 'accueil.titre'); await met(p, '#cvF textarea', 'Titre changé après'); await envoie(p, 700); ok((await contenu(p)).format === 2, 'format perdu en modifiant');
  await rouvre(p); ok(/Titre changé après/.test(await txt(p, '#splash .spc h1')), 'texte modifié pas montré'); await menu(p); await cv(p, 'va', 'acc');
  p.reponse = false; p.dialogues = []; await cv(p, 'deconvertir'); ok(/Accueil · Grand titre/.test(p.dialogues[0]), 'texte changé pas nommé : ' + p.dialogues[0]); ok((await contenu(p)).format === 2, 'annulé malgré le non');
  p.reponse = true; await cv(p, 'deconvertir', undefined, 2800); const d = (await base(p)).voyage; ok(JSON.stringify(d.contenu) === JSON.stringify(B.voyage.contenu) && !d.avant, 'original pas remis');
  await rouvre(p); ok(await p.evaluate(() => window.COT.etat()) === null, 'encore sur le nouveau chemin'); pareil(a, await releve574(p), 'remis');
  const n = await conv574(p); ok(!n['ion27:conv:demo'] && !n['ion27:cv2:rec_demo'], 'copies restées : ' + Object.keys(n));
});
T('E5743', 'Conversion coupée pendant l\'envoi des photos, ou refusée : rien ne change, on recommence ; sans copie en base au départ, l\'annulation rend le voyage de l\'appli', async () => {
  const p = await tel(); await ouvre(p); await p.evaluate(() => localStorage.setItem('ion27:deny', 'photo')); await menu(p); await cv(p, 'va', 'acc'); await cv(p, 'convertir', undefined, 1500);
  ok(await has(p, '#crB .alr') && !(await base(p)).voyage, 'coupure : ' + await txt(p, '#crB')); await shot(p, 'E5743-coupee');
  await p.evaluate(() => localStorage.setItem('ion27:deny', '1')); await cv(p, 'convertir', undefined, 1500); ok(/refuse/.test(await txt(p, '#crB .alr')), 'refus pas dit');
  await p.evaluate(() => localStorage.removeItem('ion27:deny')); await rouvre(p); await convertit574(p); const d = (await base(p)).voyage; ok(d.contenu.format === 2 && d.avant.doc === null && d.avant.c, 'avant');
  await rouvre(p); await menu(p); await cv(p, 'va', 'acc'); await cv(p, 'deconvertir', undefined, 2800); ok(!(await base(p)).voyage.contenu, 'contenu resté'); await rouvre(p);
  ok(await p.evaluate(() => CVT.CV.etat) === 'code' && await p.evaluate(() => window.COT.etat()) === null, 'pas revenu au voyage de l\'appli');
});
T('E5744', 'Copie convertie abîmée, téléphone plein, entrée retirée : jamais de page vide ni de rechargement sans fin, et plus rien n\'est gardé après un retrait', async () => {
  const p = await tel(); await ouvre(p, { base: await copiee() }); await rouvre(p); await convertit574(p); await rouvre(p); const s = 'rec:ion27:cv2:rec_demo';
  await p.evaluate(s => Storage.prototype.setItem.call(localStorage, s.replace(/^rec:/, ''), '{'), s); p.charges = 0; await rouvre(p, 4000);
  ok(p.charges <= 5 && await p.evaluate(() => document.querySelectorAll('#cards .card').length > 3), 'copie abîmée : ' + p.charges + ' chargements');
  /* déjà rechargé une fois pour cette version dans cette fenêtre : c'est la personne qui touche « Afficher » */
  if (await has(p, '#cvN')) { await clic(p, '#cvN', 2500); } ok(await p.evaluate(() => !!CVT.CV.c.traces), 'copie refaite');
  /* plus de place : l'ancien chemin, avec un mot */
  const q = await tel(); await ouvre(q, { base: { voyage: (await base(p)).voyage } });
  await q.evaluate(() => { for (const k of ['ion27:conv:demo', 'ion27:cv2:rec_demo']) localStorage.removeItem(k); });
  await q.evaluateOnNewDocument(() => { const f = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/ion27:cv2:/.test(k)) throw new Error('plein'); return f.call(this, k, v); }; });
  await rouvre(q, 3000); ok(await q.evaluate(() => window.COT.etat() === null && CVT.CV.plein && document.querySelectorAll('#cards .card').length > 3), 'téléphone plein'); ok(/pleine/.test(await txt(q, '#cvS')), 'pas dit');
  /* la mise en place de départ échoue : retour à l'ancien chemin, sans y repasser pour cette version */
  const z = await tel(), h = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8'), mot = 'CV0=cvDepart('; ok(h.includes(mot), 'repère perdu'); await ouvre(z, { role: 'eq', base: { voyage: (await base(p)).voyage } }); await rouvre(z);
  z.page = h.replace(mot, 'CV0=essaiPanne('); z.charges = 0; await rouvre(z, 4500); ok(z.charges <= 3 && await z.evaluate(() => window.COT.etat() === null && document.querySelectorAll('#cards .card').length > 3), 'panne au départ : ' + z.charges);
  /* conversion annulée ailleurs avant la réouverture : la copie convertie ne ressort pas */
  const w = await tel(), av = (await copiee()).voyage; await ouvre(w, { role: 'eq', base: { voyage: av } }); await rouvre(w); await clic(w, '#goB'); const conv = (await base(p)).voyage.contenu;
  await w.evaluate(d => CVT.recoit(d), conv); ok((await conv574(w))['ion27:conv:demo'], 'le test ne prouve rien'); await w.evaluate(d => CVT.recoit(d), av.contenu); ok(!(await conv574(w))['ion27:conv:demo'], 'copie annulée gardée');
  /* entrée retirée par le skipper, pendant qu'une photo arrive ; la copie Firebase réécrit le programme juste après */
  await p.evaluate(async () => { for (const r of await (await caches.open('photos-ion27rec')).keys()) await (await caches.open('photos-ion27rec')).delete(r); }); await rouvre(p, 100);
  await p.evaluate(() => { const S = CVT.st(), f = S.photo; S.photo = async id => { await new Promise(r => setTimeout(r, 1500)); return f.call(S, id); }; }); await sleep(2300);
  await p.evaluate(() => CVT.refuse()); await sleep(300); await p.evaluate(() => localStorage.setItem(CVT.cleSnap(), '{}')); await sleep(8600);
  const r = await p.evaluate(async () => [Object.keys(localStorage).filter(k => /ion27:(cv|cv2|conv|snap):/.test(k) && !/voys/.test(k)), (await (await caches.open('photos-ion27rec')).keys()).length]);
  ok(!r[0].length && !r[1], 'gardé après le retrait : ' + r);
});
T('E5745', 'Retour à une version d\'avant : elle garde sa dernière copie du voyage et s\'ouvre comme avant, sans rien montrer du nouveau format', async () => {
  const p = await tel(); await ouvre(p, { base: await copiee() }); await rouvre(p); const a = await releve574(p); await rouvre(p); await convertit574(p); if (!process.env.AVANT) { console.log('  E5745 SAUTÉ pour la version d\'avant : donner AVANT=<recette 3.12 construite>'); return; }
  p.page = fs.readFileSync(path.join(process.env.AVANT, 'index.html')); await rouvre(p, 2500); ok(await p.evaluate(() => CVT.CV.etat === 'base' && /plus récente/.test(CVT.CV.illisible)), 'version d\'avant');
  const L = ['accueil', 'slides', 'jours', 'page voyage', 'page bateau', 'donnees STOPS', 'donnees DAYS'], b = await (async () => { const R = await releve(p); return R; })(); for (const k of L.filter(k => /donnees/.test(k))) ok(a[k] === b[k], 'version d\'avant : ' + k);
  p.page = null; await rouvre(p, 2500); ok(await p.evaluate(() => !!CVT.CV.c.traces), 'pas repris au retour de la 4.0');
});

(async () => {
  construit(); const srv = await sert();
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  let rouge = 0;
  const [lot, lots] = (process.env.LOT || '0/1').split('/').map(Number); /* une part des essais, les autres sur d'autres machines (ecrans.yml) */
  for (const t of TESTS.filter((_, i) => i % lots === lot)) { if (ONLY && !t.id.startsWith(ONLY)) continue;
    const t0 = Date.now(); ouverts = [];
    try { await t.fn(); const E = ouverts.flatMap(p => p.errs); if (E.length) throw new Error('erreurs de page : ' + E.join(' | '));
      console.log('✓ ' + t.id + ' ' + t.name + ' (' + (Date.now() - t0) + ' ms)'); }
    catch (e) { rouge++; console.log('✗ ' + t.id + ' ' + t.name + '\n    ' + (e && e.message) + '\n    ' + ouverts.flatMap(p => p.errs).join(' | ').slice(0, 600)); }
    for (const p of ouverts) await p.ctx.close().catch(() => {}); }
  await browser.close(); srv.close(); if (!process.env.REC) fs.rmSync(DIR, { recursive: true, force: true });
  console.log(rouge ? rouge + ' en échec' : 'tout passe'); process.exit(rouge ? 1 : 0);
})();
