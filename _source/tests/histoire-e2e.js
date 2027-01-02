/* Essais d'écran du passage en historique (3.0, ticket 407), sur la construction de RECETTE, en mode démo.
   Croisière et équipage inventés ; la marque est simulée (ion27:histl). Les droits se prouvent ailleurs : histoire-emu.mjs.
   Lancer : node _source/tests/histoire-e2e.js [E4071]   (REC=<dossier> : recette déjà construite)
   Sommaire : outils · passer, relire, annuler · refus et reprises · l'équipier fermé · ajouts refusés · « Mes voyages » · retour. */
const puppeteer = require('puppeteer-core');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), cp = require('child_process');
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/opt/pw-browsers/chromium', '/usr/bin/chromium'].find(f => fs.existsSync(f));
const SHOTS = process.env.SHOTS || '/tmp/ion27-shots', ONLY = process.argv[2] || '', ROOT = path.resolve(__dirname, '../..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MOB = { width: 390, height: 844, isMobile: true, hasTouch: true };
let BASE = '', browser, DIR = '';
function ok(c, msg) { if (!c) throw new Error(msg); }

/* ---------- outils ---------- */
function construit() {
  if (process.env.REC) { DIR = process.env.REC; return; }
  DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'hi-rec-'));
  cp.execFileSync('python3', [path.join(ROOT, '_source/scripts/build_repo.py'), '--recette=' + DIR], { stdio: 'ignore', env: { ...process.env, BUILD: ROOT } });
}
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
const sert = () => new Promise(res => {
  const s = http.createServer((q, r) => { const f = path.join(DIR, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(fs.readFileSync(f)); })
    .listen(0, '127.0.0.1', () => { BASE = 'http://127.0.0.1:' + s.address().port; res(s); }); });

let ouverts = [];
async function tel(vp = MOB) {
  const ctx = await browser.createBrowserContext(), p = await ctx.newPage(); await p.setViewport(vp);
  p.errs = []; p.dialogues = []; p.reponse = true; p.ctx = ctx; ouverts.push(p);
  p.on('pageerror', e => p.errs.push('JS : ' + e.message));
  p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/Failed to load resource|@firebase\//.test(t)) p.errs.push('console : ' + t.slice(0, 200)); });
  p.on('dialog', d => { p.dialogues.push(d.message()); if (p.reponse) d.accept(); else d.dismiss(); });
  await p.setRequestInterception(true);
  p.on('request', r => { const u = r.url(); if (p.ports && u.startsWith('https://photon.komoot.io/')) return r.respond({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(p.ports) });
    if (u.startsWith(BASE) || /^(data|blob):/.test(u)) return r.continue(); r.abort(); });
  return p;
}
/* un téléphone : notes de départ, puis l'adresse ouverte */
async function ouvre(p, hash, ls = {}, ms = 1500) {
  await p.goto(BASE + '/fb.js'); await p.evaluate(ls => { localStorage.clear(); sessionStorage.clear(); for (const k in ls) localStorage.setItem('rec:' + k, ls[k]); }, ls);
  await va(p, hash, ms);
}
async function va(p, hash, ms = 1500) { await p.goto('about:blank'); await p.goto(BASE + '/index.html?local' + hash, { waitUntil: 'load' }); await sleep(ms); }

/* ---------- la croisière d'essai ---------- */
const K1 = 'croisiereessai1', JPG = 'data:image/jpeg;base64,' + Buffer.from(require('./voyage-invente.js').jpeg({ l: 320, h: 240 })).toString('base64');
const BASE_K1 = photo => ({ crew: { fran: { name: 'Skipper', sk: true }, paul: { name: 'Équipier' }, lea: { name: 'Équipière' } }, meta: { owner: { uid: 'lskipper01' } }, polls: { v1: { q: 'Vote d’essai ?', opts: ['a', 'b'], votes: { paul: 1 }, at: 1 } },
  carnet: { c1: { day: 'dim', text: 'Premier bain', img: photo, by: 'paul', at: 1 }, c2: { day: 'dim', text: 'Sans photo', by: 'fran', at: 2 } }, carnetp: { c3: { day: 'lun', text: 'Pas publiée', img: photo, by: 'paul', at: 3 } }, notes: {} });
const tel1 = (role, photo, x = {}) => Object.assign({ 'ion27:k': K1, 'ion27:visskip': '1', ['ion27:garde:' + K1]: '1', ['ion27:pres:' + K1]: '1', ['ion27:pres:rec_' + K1]: '1', ['ion27:me:' + K1]: role === 'sk' ? 'fran' : 'paul', ['ion27db:' + K1]: JSON.stringify(BASE_K1(photo)) },
  role === 'sk' ? { 'ion27:uid': 'lskipper01', 'ion27:gg': '1', ['ion27:sk:' + K1]: '1', ['ion27:s:' + K1]: 'codeskipper123' } : { 'ion27:uid': 'lequipier1' }, x);
const MARQUE = JSON.stringify({ p: 'lskipper01' }), HISTL = 'ion27:histl:' + K1, DRAP = 'ion27:hist:rec_' + K1;
const note = (p, k) => p.evaluate(k => localStorage.getItem(k), k), pose = (p, k, v) => p.evaluate((k, v) => v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v), k, v);
const txt = (p, s) => p.$eval(s, e => e.innerText.trim()).catch(() => '');
const clic = async (p, s, ms = 500) => { await p.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('absent : ' + s); e.click(); }, s); await sleep(ms); };
/* tout le menu du skipper, page par page : le texte de chacune, montrée ou non (#583) */
const menuTout = p => p.$eval('#crB', e => [...e.querySelectorAll(':scope > *')].map(x => x.textContent).join('\n')).catch(() => '');
async function jusque(f, quoi, ms = 12000) { const fin = Date.now() + ms; for (;;) { const r = await f().catch(() => null); if (r) return r; if (Date.now() > fin) throw new Error('jamais vu : ' + quoi); await sleep(100); } }
/* une vraie petite image, faite par le navigateur : la copie la réencode pour de bon */
const image = p => p.evaluate(() => { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const g = c.getContext('2d'); g.fillStyle = '#28a'; g.fillRect(0, 0, 640, 480); g.fillStyle = '#fc5'; g.fillRect(100, 100, 200, 90); return c.toDataURL('image/jpeg', .8); });
async function skipper(x) { const p = await tel(); await p.goto(BASE + '/fb.js'); const ph = await image(p); await ouvre(p, '#k=' + K1, tel1('sk', ph, x), 2500); return p; }
const histo = async p => { await p.evaluate(() => document.querySelector('[data-skmenu]').click()); await sleep(500); await clic(p, '[data-histo]', 900); };
const pret = async p => { await histo(p); await clic(p, '[data-vy="hi-copie"]', 300); await jusque(async () => /Prête/.test(await txt(p, '#vyB')), 'copie prête'); };
const trips = p => p.evaluate(k => { const d = JSON.parse(localStorage.getItem('ion27db:' + k)); delete d.usage; return JSON.stringify(d); }, K1);

const TESTS = [];
const T = (id, nom, f) => TESTS.push([id, nom, f]);

/* ---------- passer, relire, annuler ---------- */
T('E4071', 'Le skipper prépare, voit qui perd l’accès, confirme : l’accueil change, la croisière se relit, rien n’est modifié en base', async () => {
  const p = await skipper(); await histo(p); let t = await txt(p, '#vyB');
  ok(/1\. Préparer la copie/i.test(t) && !await p.$('[data-vy="hi-demande"]'), 'on peut passer sans copie : ' + t); ok(/recette, tu peux essayer/i.test(t), 'essai pas annoncé');
  await p.screenshot({ path: SHOTS + '/E4071-debut.png' }); const avant = await trips(p);
  await clic(p, '[data-vy="hi-copie"]', 300); await jusque(async () => /Prête : 2 photos/.test(await txt(p, '#vyB')), 'copie prête');
  t = await txt(p, '#vyB'); ok(/Équipier\s+Équipière/.test(t) && /Toi seul/.test(t) && /Au moins 2 équipiers perdraient/.test(t), 'qui perd l’accès : ' + t); ok(await note(p, HISTL) === null, 'marque posée par la copie');
  await p.screenshot({ path: SHOTS + '/E4071-prete.png', fullPage: true });
  await clic(p, '[data-vy="hi-qui"]', 900); ok(/Peuvent ouvrir/i.test(await txt(p, '#vyB')), 'partage : ' + await txt(p, '#vyB'));
  await p.$eval('#vyMel', e => { e.value = 'ami@example.com'; e.dispatchEvent(new Event('input', { bubbles: true })); }); await clic(p, '[data-vy="pa-add"]', 500); await clic(p, '[data-vy="pa-prev"]', 700);
  await p.evaluate(() => history.back()); await jusque(async () => /ami@example\.com/.test(await txt(p, '#vyB')) && /Au moins 1 équipier perdrait/.test(await txt(p, '#vyB')), 'accès compté au retour');
  await clic(p, '[data-vy="hi-demande"]', 600); t = await txt(p, '#vyB'); ok(/votes, listes, idées/.test(t) && /lien visiteur est coupé/i.test(t.replace(/\n/g, ' ')), 'confirmation : ' + t); await p.screenshot({ path: SHOTS + '/E4071-confirme.png', fullPage: true });
  ok(await note(p, HISTL) === null, 'marque posée avant le oui'); await clic(p, '[data-vy="hi-oui"]', 200); await jusque(async () => /La croisière est en historique/.test(await txt(p, '#vyB')), 'passage'); ok(JSON.parse(await note(p, HISTL)).p === 'lskipper01', 'marque');
  await p.screenshot({ path: SHOTS + '/E4071-fini.png' }); ok(await trips(p) === avant, 'la croisière a changé en base');
  await clic(p, '[data-vy="hi-voir"]', 1200); t = await txt(p, '#vyB'); ok(/milles à la voile/.test(t), 'voyage relu : ' + t.slice(0, 300)); await clic(p, '#vyB .vyjrs', 600); t = await txt(p, '#vyB'); ok(/L.équipage/i.test(t), 'les jours : ' + t.slice(0, 300)); await p.screenshot({ path: SHOTS + '/E4071-voyage.png', fullPage: true });
  await p.evaluate(() => [...document.querySelectorAll('#vyB [data-vy="jour"]')].find(b => /Dimanche/i.test(b.textContent)).click()); await sleep(600); t = await txt(p, '#vyB'); ok(/Sans photo/.test(t) && /Souvenir/i.test(t), 'mot sans photo : ' + t); await p.screenshot({ path: SHOTS + '/E4071-jour.png', fullPage: true });
  await clic(p, '[data-vy="fermer"]', 600); await p.evaluate(() => history.back()); await jusque(async () => /En historique/.test(await txt(p, '#hiL')), 'accueil'); ok(await p.evaluate(() => document.querySelector('#splash .sbt').firstElementChild.id) === 'goVoy', '« Mes voyages » n’est pas en premier'); await p.screenshot({ path: SHOTS + '/E4071-accueil.png' }); return p;
});
T('E4072', 'En historique, le skipper ne modifie plus rien par erreur ; rouvrir rend tout ; repasser retombe sur la même copie', async () => {
  const p = await skipper({ [HISTL]: MARQUE, [DRAP]: 'mien' }); const avant = await trips(p); ok(await p.$('#hiL') && !await p.$('#hiA'), 'lecture seule dès l’ouverture');
  await p.evaluate(() => { document.querySelector('#goCrew').click(); }); await sleep(600); await p.evaluate(() => document.querySelector('[data-ct="polls"]').click()); await sleep(400);
  const b = await p.$('#crB [data-a="vote"], #crB .opt, #crB [data-v]'); ok(b, 'pas de vote à toucher : ' + await p.$eval('#crB', e => e.innerHTML.slice(0, 600))); await b.scrollIntoView(); await b.tap(); await sleep(500); ok(/lecture seule/i.test(await txt(p, '#toast')), 'message : ' + await txt(p, '#toast')); ok(await trips(p) === avant, 'vote écrit');
  await p.evaluate(() => document.querySelector('#crewP .px button, #crewP [data-close]').click()); await sleep(500);
  await histo(p); await jusque(async () => /Passage à finir/.test(await txt(p, '#vyB')), 'passage à finir'); await clic(p, '[data-vy="hi-finir"]', 300); await jusque(async () => /C.est fini/.test(await txt(p, '#vyB')), 'fini');
  await clic(p, '[data-vy="hi-annuler"]', 3500); ok(p.dialogues.some(d => /Rouvrir la croisière/.test(d)), 'pas de question'); ok(await note(p, HISTL) === null && await note(p, DRAP) === null, 'marque restée'); ok(!await p.$('#hiL') && await trips(p) === avant, 'tout n’est pas revenu'); return p;
});
/* ---------- refus et reprises ---------- */
T('E4073', 'Équipier, simple code skipper : pas de bouton ; hors ligne ou base muette : refus expliqué, rien de changé, puis ça reprend', async () => {
  const p = await tel(); await ouvre(p, '#k=' + K1, tel1('eq', JPG), 2000); ok(!await p.$('[data-histo]') && !await p.$('[data-skmenu]'), 'bouton chez l’équipier');
  const c = await tel(), db = BASE_K1(JPG); delete db.meta.owner; await ouvre(c, '#k=' + K1, tel1('sk', JPG, { 'ion27:gg': null, ['ion27db:' + K1]: JSON.stringify(db) }), 2000); await c.evaluate(() => localStorage.removeItem('ion27:gg')); await va(c, '#k=' + K1, 2000);
  await c.evaluate(() => document.querySelector('[data-skmenu]').click()); await sleep(500); ok(!await c.$('[data-histo]') && /connecte d.abord ton compte Google/.test(await menuTout(c)), 'simple code : ' + await menuTout(c));
  const s = await skipper(); await pret(s); await clic(s, '[data-vy="hi-demande"]'); await s.setOfflineMode(true); await sleep(200); await clic(s, '[data-vy="hi-oui"]', 900); ok(/réseau/.test(await txt(s, '#vyB')) && /rien n.a changé/.test(await txt(s, '#vyB')) && await note(s, HISTL) === null, 'hors ligne : ' + await txt(s, '#vyB'));
  await s.setOfflineMode(false); await pose(s, 'ion27:histpanne', '1'); await clic(s, '[data-vy="hi-oui"]', 1500); ok(await note(s, HISTL) === null && /rien n.a changé/.test(await txt(s, '#vyB')), 'base muette : ' + await txt(s, '#vyB'));
  await pose(s, 'ion27:histpanne', null); await clic(s, '[data-vy="hi-oui"]', 200); await jusque(async () => /est en historique/.test(await txt(s, '#vyB')), 'reprise'); return s;
});
T('E4074', 'Une photo qui n’entre pas : arrêt avant la marque, dite, « Continuer quand même » ; double toucher : un seul passage', async () => {
  const p = await tel(), db = BASE_K1('data:image/jpeg;base64,AAAA'); db.carnetp = {}; await ouvre(p, '#k=' + K1, tel1('sk', '', { ['ion27db:' + K1]: JSON.stringify(db) }), 2500);
  await pret(p); await clic(p, '[data-vy="hi-demande"]'); await clic(p, '[data-vy="hi-oui"]', 200); await jusque(async () => /Il manque dans la copie : 1 photo/.test(await txt(p, '#vyB')), 'manque dit'); ok(await note(p, HISTL) === null, 'marque posée malgré le manque'); await p.screenshot({ path: SHOTS + '/E4074-manque.png', fullPage: true });
  await p.$eval('[data-vy="hi-force"]', e => { e.click(); e.click(); }); await jusque(async () => /est en historique/.test(await txt(p, '#vyB')), 'passage forcé'); return p;
});
/* ---------- l'équipier fermé ---------- */
T('E4075', 'La marque arrive : l’équipier voit l’écran fermé, sans rien de la croisière, même hors ligne ; annulée : tout revient', async () => {
  const p = await tel(); await ouvre(p, '#k=' + K1, tel1('eq', JPG, { ['ion27:snap:rec_' + K1]: '{"at":5,"prog":[]}', 'ion27:sac': '["frontale"]' }), 2000); ok(!await p.$('#hiA'), 'fermé sans marque');
  const q = await p.ctx.newPage(); await q.goto(BASE + '/fb.js'); await pose(q, 'rec:' + HISTL, MARQUE); await q.close(); await p.bringToFront(); await jusque(async () => await p.$('#hiA'), 'écran fermé en direct'); await sleep(3500);
  let t = await txt(p, '#hiA'); ok(/rangée en historique/.test(t) && /Google/.test(t) && !/2027|Premier bain|Équipier/.test(t), 'écran : ' + t); await p.screenshot({ path: SHOTS + '/E4075-ferme.png' });
  ok(await note(p, DRAP) === 'vide' && !/"id"/.test(await note(p, 'ion27:snap:rec_' + K1) || ''), 'programme resté'); ok(await note(p, 'ion27:sac') === '["frontale"]' && await note(p, 'ion27:me:' + K1) === 'paul' && await note(p, 'ion27:k') === K1, 'sac, prénom ou clé perdus');
  await p.evaluateOnNewDocument(() => { if (sessionStorage.getItem('essaiHL')) Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false, configurable: true }); }); await p.evaluate(() => sessionStorage.setItem('essaiHL', '1')); await p.reload(); await sleep(1500); ok(await p.$('#hiA'), 'rouvert hors ligne');
  await clic(p, '[data-hi="voy"]', 900); ok(await p.evaluate(() => document.querySelector('#vyP').classList.contains('on')), '« Mes voyages » ne s’ouvre pas'); await p.evaluate(() => history.back()); await sleep(600); ok(await p.$('#hiA') && !await p.$eval('#vyP', e => e.classList.contains('on')), 'retour');
  await p.evaluate(() => sessionStorage.removeItem('essaiHL')); await pose(p, HISTL, null); await p.reload(); await sleep(3500); ok(!await p.$('#hiA') && await note(p, DRAP) === null, 'pas rouvert'); return p;
});
T('E4076', 'Un ajout refusé par le passage est montré, texte et photo ; il survit à la fermeture, à l’annulation, et s’efface à la demande', async () => {
  const p = await tel(); await ouvre(p, '#k=' + K1, tel1('eq', JPG), 2000); await p.setOfflineMode(true); await sleep(200);
  await p.evaluate(img => window.HIT.st().add('carnetp', { day: 'dim', text: 'Écrit au large', by: 'paul', at: 9, img }), JPG); await sleep(2500); ok((await p.evaluate(() => window.HIT.notes())).length === 1, 'pas noté sur le téléphone');
  await pose(p, HISTL, MARQUE); await p.setOfflineMode(false); await jusque(async () => /Écrit au large/.test(await txt(p, '#hiA')), 'ajout montré'); await sleep(2500); ok(/Écrit au large/.test(await txt(p, '#hiA')) && await p.$('#hiA img') && await p.$('#hiA a[download]'), 'perdu au rechargement'); await p.screenshot({ path: SHOTS + '/E4076-refuse.png' });
  await pose(p, HISTL, null); await p.reload(); await jusque(async () => /est rouverte/.test(await txt(p, '#hiA')) && /Écrit au large/.test(await txt(p, '#hiA')), 'montré après l’annulation');
  await clic(p, '[data-hi="note"]', 700); ok(!(await p.evaluate(() => window.HIT.notes())).length, 'liste pas effacée'); await clic(p, '[data-hi="ok"]'); ok(!await p.$('#hiA'), 'écran resté'); return p;
});
T('E4077', 'Ajout accepté : la note du téléphone s’efface toute seule ; panne ou silence de la base : ni fermé, ni effacé', async () => {
  const p = await tel(); await ouvre(p, '#k=' + K1, tel1('eq', JPG), 2000); await p.evaluate(() => window.HIT.st().add('ideas', { t: 'Idée reçue', by: 'paul', at: 1 })); await jusque(async () => !(await p.evaluate(() => window.HIT.notes())).length, 'note effacée');
  await pose(p, 'ion27:histpanne', '1'); await p.evaluate(() => window.HIT.st().add('ideas', { t: 'Idée sans réponse', by: 'paul', at: 1 })); await sleep(3000); ok((await p.evaluate(() => window.HIT.notes())).length === 1 && !await p.$('#hiA'), 'effacé ou fermé sur une panne'); return p;
});
/* ---------- « Mes voyages », retour ---------- */
T('E4078', '« Mes voyages » : la croisière rangée quitte « À venir » ; « retour » d’Android remonte écran par écran', async () => {
  const p = await skipper(); await pret(p); await clic(p, '[data-vy="hi-demande"]'); await p.evaluate(() => history.back()); await sleep(500); ok(/3\. Passer/i.test(await txt(p, '#vyB')), 'retour de la confirmation'); await p.evaluate(() => history.back()); await sleep(900); let t = await txt(p, '#vyB'); ok(/^Mes voyages/.test(t) && /À venir/i.test(t) && /Copie de la croisière, prête/i.test(t), 'liste : ' + t);
  await p.evaluate(() => history.back()); await sleep(600); ok(!await p.$eval('#vyP', e => e.classList.contains('on')), 'panneau resté'); await histo(p); await sleep(600); await clic(p, '[data-vy="hi-demande"]'); await clic(p, '[data-vy="hi-oui"]', 200); await jusque(async () => /est en historique/.test(await txt(p, '#vyB')), 'passage');
  await p.evaluate(() => history.back()); await sleep(500); await p.evaluate(() => history.back()); await sleep(1200); t = await txt(p, '#vyB'); ok(!/À venir/i.test(t) && /en historique/.test(t) && !/prête/i.test(t), 'liste après : ' + t); await p.screenshot({ path: SHOTS + '/E4078-liste.png', fullPage: true }); return p;
});
T('E4079', 'Petit écran : l’écran fermé tient en largeur, sans bouton mort ; chez le skipper, « lecture seule » se voit', async () => {
  const p = await tel({ width: 320, height: 568, isMobile: true, hasTouch: true }); await ouvre(p, '#k=' + K1, tel1('eq', JPG, { [HISTL]: MARQUE }), 5000); ok(await p.$('#hiA') && await p.$eval('#hiA', e => e.scrollWidth <= e.clientWidth), 'déborde'); ok(await p.$eval('#urgTop', e => getComputedStyle(e).display) === 'none', '« Urgences » sans effet sous l’écran fermé'); await p.screenshot({ path: SHOTS + '/E4079-320.png' });
  const s = await tel({ width: 360, height: 640, isMobile: true, hasTouch: true }); await ouvre(s, '#k=' + K1, tel1('sk', JPG, { [HISTL]: MARQUE, [DRAP]: 'mien' }), 2500); ok(/En historique/.test(await txt(s, '#hiL')), 'ligne cachée'); await s.screenshot({ path: SHOTS + '/E4079-360.png' }); return p;
});

T('E4080', 'Un manque apparu après la fermeture est dit ; un accord ne vaut que pour le manque montré ; réponse perdue : l’appli dit qu’elle ne sait pas', async () => {
  const p = await skipper(), ajoute = (p, id) => p.evaluate((k, id) => { const d = JSON.parse(localStorage.getItem('ion27db:' + k)); d.carnet[id] = { day: 'dim', text: 'Arrivé tard', img: 'data:image/jpeg;base64,AAAA', by: 'paul', at: 9 }; localStorage.setItem('ion27db:' + k, JSON.stringify(d)); }, K1, id);
  await pret(p); await clic(p, '[data-vy="hi-demande"]'); await p.evaluate(() => { const h = window.HIT.st().histoire, f = h.poser; h.poser = async () => { const r = await f(); window.apres(); return r; }; }); await p.evaluate(k => { window.apres = () => { const d = JSON.parse(localStorage.getItem('ion27db:' + k)); d.carnet.tard = { day: 'dim', text: 'Arrivé tard', img: 'data:image/jpeg;base64,AAAA', by: 'paul', at: 9 }; localStorage.setItem('ion27db:' + k, JSON.stringify(d)); }; }, K1);
  await clic(p, '[data-vy="hi-oui"]', 200); await jusque(async () => /Il manque dans la copie : 1 photo/.test(await txt(p, '#vyB')) && /En historique/.test(await txt(p, '#vyB')), 'manque dit après la marque'); await p.screenshot({ path: SHOTS + '/E4080-manque.png', fullPage: true });
  /* deux photos manquent au lieu d'une : on redemande */
  const q = await skipper(); await ajoute(q, 'a1'); await pret(q); await clic(q, '[data-vy="hi-demande"]'); await clic(q, '[data-vy="hi-oui"]', 200); await jusque(async () => /1 photo\./.test(await txt(q, '#vyB')), 'premier manque'); await ajoute(q, 'a2'); await clic(q, '[data-vy="hi-force"]', 200); await jusque(async () => /2 photos\./.test(await txt(q, '#vyB')), 'nouveau manque'); ok(await note(q, HISTL) === null, 'accord repris pour un autre manque');
  const s = await skipper(); await pret(s); await pose(s, 'ion27:histpanne', '2'); await clic(s, '[data-vy="hi-demande"]'); await clic(s, '[data-vy="hi-oui"]', 200); await jusque(async () => /ne sais pas encore/.test(await txt(s, '#vyB')), 'doute dit'); ok(!/rien n.a changé|garde tout/.test(await txt(s, '#vyB')), 'affirme sans savoir');
  await clic(s, '[data-vy="hi-oui"]', 900); ok(/toujours pas/.test(await txt(s, '#vyB')) && !/rien n.a changé|garde tout/.test(await txt(s, '#vyB')), 'doute oublié au second essai : ' + await txt(s, '#vyB'));
  await pose(s, 'ion27:histpanne', null); await va(s, '#k=' + K1, 2500); ok(await s.$('#hiL'), 'marque reconnue ensuite'); return p;
});
T('E4081', '« Je m’en occupe », vote et photos d’un brouillon : rendus aussi quand la croisière est fermée', async () => {
  const p = await tel(), db = BASE_K1(JPG); db.bring = { b1: { t: 'Palmes', at: 1, who: null } }; await ouvre(p, '#k=' + K1, tel1('eq', JPG, { ['ion27db:' + K1]: JSON.stringify(db) }), 2000); await p.setOfflineMode(true); await sleep(200);
  await p.evaluate(() => { const s = window.HIT.st(); s.upd('bring', 'b1', { who: 'paul' }); s.upd('polls', 'v1', { 'votes.paul': 0 }); }); await sleep(1500); await pose(p, HISTL, MARQUE); await p.setOfflineMode(false);
  await jusque(async () => { const t = await txt(p, '#hiA'); return /Je m.en occupe : Palmes/.test(t) && /Mon vote « a » : Vote d.essai/.test(t); }, 'choix rendus');
  await p.evaluate((k, img) => new Promise((o, n) => { indexedDB.databases().then(L => { const r = indexedDB.open(L.find(d => /brouillon|carnet/.test(d.name)).name); r.onsuccess = () => { const t = r.result.transaction('b', 'readwrite'); t.objectStore('b').put({ day: 'dim', text: '', imgs: [{ id: 'a', img }, { id: 'b', img }] }, k); t.oncomplete = () => { r.result.close(); o(); }; }; r.onerror = n; }); }), K1, JPG);
  await p.reload(); await jusque(async () => (await p.$$('#hiA img')).length === 2, 'photos du brouillon'); await p.screenshot({ path: SHOTS + '/E4081.png' }); return p;
});
T('E4082', 'Deux fenêtres chez l’équipier : la seconde se ferme avec la première, et se rouvre avec elle', async () => {
  const p = await tel(); await ouvre(p, '#k=' + K1, tel1('eq', JPG), 2000); const q = await p.ctx.newPage(); q.errs = []; await q.goto(BASE + '/index.html?local#k=' + K1, { waitUntil: 'load' }); await sleep(1500);
  await q.evaluate(() => { window.HIT.st().histoire.etat = async () => { throw { code: 'timeout' }; }; }); /* sa base à elle ne répond plus */
  await p.evaluate(k => { localStorage.setItem('ion27:hist:rec_' + k, 'vide'); }, K1); await jusque(async () => await q.$('#hiA'), 'seconde fenêtre fermée'); await p.evaluate(k => localStorage.removeItem('ion27:hist:rec_' + k), K1); await jusque(async () => await q.evaluate(() => !document.querySelector('#hiA')), 'seconde fenêtre rouverte'); return p;
});
T('E4083', 'Skipper, croisière rangée : « Gérer l’historique » reste dans le menu ; un souvenir ou une question tapés en lecture seule ne sont pas perdus', async () => {
  const p = await skipper({ [HISTL]: MARQUE, [DRAP]: 'mien' }); const avant = await trips(p);
  await p.evaluate(() => document.querySelector('[data-skmenu]').click()); await sleep(500); ok(await p.$('#crB [data-histo]'), 'plus de sortie'); await clic(p, '[data-histo]', 900); await jusque(async () => await p.$('[data-vy="hi-annuler"]'), 'écran d’annulation');
  /* textes changés sur un autre appareil depuis l'ouverture : la vraie sortie est dite */
  await p.evaluate(k => { const d = JSON.parse(localStorage.getItem('ion27db:' + k)); d.voyage = { contenu: { rev: 'enbase0001' } }; localStorage.setItem('ion27db:' + k, JSON.stringify(d)); }, K1); await clic(p, '[data-vy="hi-finir"]', 300); await jusque(async () => /ont changé sur un autre appareil : ferme et rouvre/.test(await txt(p, '#vyB')), 'vraie sortie');
  await p.evaluate(k => { const d = JSON.parse(localStorage.getItem('ion27db:' + k)); delete d.voyage; localStorage.setItem('ion27db:' + k, JSON.stringify(d)); }, K1);
  /* un formulaire de l'espace équipage : rien d'envoyé, rien d'effacé */
  await va(p, '#k=' + K1, 2000); await p.evaluate(() => document.querySelector('#goCrew').click()); await sleep(500); await p.evaluate(() => document.querySelector('[data-ct="polls"]').click()); await sleep(500);
  ok(await p.evaluate(() => { const f = document.querySelector('#crB form'), x = f.querySelector('input,textarea'); x.value = 'Question tapée'; x.dispatchEvent(new Event('input', { bubbles: true })); f.requestSubmit(); return true; })); await sleep(500); ok(await p.evaluate(() => document.querySelector('#crB form input,#crB form textarea').value) === 'Question tapée', 'question effacée');
  await va(p, '#k=' + K1, 2000); await p.evaluate(() => { document.querySelector('#goInfo').click(); }); await sleep(500); await p.evaluate(() => document.querySelector('#itabs [data-t="carnet"]').click()); await sleep(600);
  if (!await p.$('#cnB [data-f="carnet"]')) { await p.evaluate(() => { document.querySelector('#cnB [data-cn="write"]').click(); }); await sleep(500); }
  await p.evaluate(() => { const f = document.querySelector('#cnB [data-f="carnet"]'), d = f.querySelector('[name="day"]'), x = f.querySelector('textarea'); if (d) { d.value = 'dim'; d.dispatchEvent(new Event('change', { bubbles: true })); } x.value = 'Un long souvenir'; x.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(400);
  await p.evaluate(() => document.querySelector('#cnB [data-f="carnet"]').requestSubmit()); await sleep(900); ok(await p.evaluate(() => (document.querySelector('#cnB textarea') || {}).value) === 'Un long souvenir', 'saisie perdue'); ok(await trips(p) === avant, 'écrit quand même'); return p;
});
T('E4084', 'Textes changés sur un autre appareil : la copie s’arrête et demande de rouvrir ; fb.js d’avant : la croisière marche', async () => {
  const p = await skipper(); await p.evaluate(k => { const d = JSON.parse(localStorage.getItem('ion27db:' + k)); d.voyage = { contenu: { rev: 'ailleurs01' } }; localStorage.setItem('ion27db:' + k, JSON.stringify(d)); }, K1);
  await histo(p); await clic(p, '[data-vy="hi-copie"]', 300); await jusque(async () => /ont changé sur un autre appareil/.test(await txt(p, '#vyB')), 'arrêt dit'); ok(await note(p, HISTL) === null, 'marque');
  const q = await tel(); await ouvre(q, '#k=' + K1, tel1('eq', JPG, { 'ion27:histpanne': 'fb' }), 2500); await q.evaluate(() => window.HIT.st().add('ideas', { t: 'Idée', by: 'paul', at: 1 })); await sleep(400); ok(!await q.$('#hiA') && /Idée/.test(await note(q, 'ion27db:' + K1)), 'croisière arrêtée par un ancien fb.js'); return p;
});
T('E4085', 'Croisière rangée : le menu du skipper ne garde que ce qui sert ; aucune méthode de l’appli n’écrit ; rouverte, tout le menu revient', async () => {
  const p = await skipper(), menu = async () => { await p.evaluate(() => document.querySelector('[data-skmenu]').click()); await sleep(600); return menuTout(p); };
  ok(/1/.test(await txt(p, '[data-skmenu]')), 'compte à relire absent avant'); let t = await menu(); ok(/Publier l.annonce/.test(t) && /Lien visiteur/i.test(t) && /Modifier le voyage/.test(t), 'menu ordinaire : ' + t);
  await pose(p, HISTL, MARQUE); await va(p, '#k=' + K1, 2500); ok(!/\d/.test(await txt(p, '[data-skmenu]')), 'compte à relire resté'); t = await menu();
  ok(!/annonce|visiteur|proches|à relire|Modifier le voyage|Passer en équipier|peux modifier|qui peut lire/i.test(t), 'menu pas allégé : ' + t); ok(/Gérer l.historique/.test(t) && /Ce qui sert/.test(t) && /Le voyage/.test(await txt(p, '#crB .skl button')), 'l’historique n’est pas en premier : ' + t); await p.screenshot({ path: SHOTS + '/E4085-menu.png' });
  /* propriétaire pas encore connu (réseau lent) : pas de menu ordinaire en attendant */
  await pose(p, 'ion27:noowner', '1'); await va(p, '#k=' + K1, 2000); t = await menu(); ok(!/peux modifier|Se connecter avec Google|Passer en équipier/.test(t) && /Gérer l.historique/.test(t), 'propriétaire inconnu : ' + t); await pose(p, 'ion27:noowner', null); await va(p, '#k=' + K1, 2500); await menu();
  /* toute l'interface de la base, telle qu'elle est branchée dans la page */
  const avant = await trips(p), oubli = await p.evaluate(async () => { const S = window.HIT.st(), R = []; for (const m of Object.keys(S)) { if (typeof S[m] !== 'function' || /^(sub|onError|google|unlink|addDevice|claimOwner|regSkipper|creerVoyage|ouvrirVoyages|suisContenu|confirmed)$/.test(m)) continue; const k = 'ion27db:croisiereessai1', a = localStorage.getItem('rec:' + k) || localStorage.getItem(k); try { await S[m]('carnet', 'c1', { text: 'non' }, 'x'); } catch (_) { /* refusée */ } if ((localStorage.getItem('rec:' + k) || localStorage.getItem(k)) !== a) R.push(m); } return R; });
  ok(!oubli.length && await trips(p) === avant, 'écrit malgré la lecture seule : ' + oubli);
  await clic(p, '[data-histo]', 900); await jusque(async () => await p.$('[data-vy="hi-annuler"]'), 'annuler'); await clic(p, '[data-vy="hi-annuler"]', 3500); t = await menu(); ok(/Publier l.annonce/.test(t) && /Lien visiteur/i.test(t), 'menu pas revenu : ' + t); return p;
});

/* ---------- relecture d'ensemble de la 3.0.0 ---------- */
T('E4086', 'Rouvrir ne remontre pas à l’équipage une photo retirée de la copie : demande à trancher d’abord ; effacée, elle quitte aussi le carnet, après accord', async () => {
  const p = await skipper(), carnet = async () => Object.keys(JSON.parse(await note(p, 'ion27db:' + K1)).carnet).sort().join(); await pret(p); await clic(p, '[data-vy="hi-demande"]'); await clic(p, '[data-vy="hi-oui"]', 200); await jusque(async () => /est en historique/.test(await txt(p, '#vyB')), 'passage');
  const ouvrir = async () => { await clic(p, '[data-vy="hi-voir"]', 1200); await clic(p, '#vyB .vyrub [data-id="photos"]', 500); await clic(p, '#vyB [data-vy="retraits"]', 900); }, revenir = async () => { for (let n = 0; n < 4 && !await p.$('[data-vy="hi-annuler"]'); n++) { await p.evaluate(() => history.back()); await sleep(700); } await jusque(async () => await p.$('[data-vy="hi-voir"]'), 'copie relue'); };
  await p.evaluate(async () => { const B = window.VYT.base(), id = (await B.liste())[0].id; await B.cacher(id, 'p-c1', true); }); await clic(p, '[data-vy="hi-annuler"]', 2500);
  ok(/attendent ta décision/.test(await txt(p, '#vyB')) && await note(p, HISTL), 'rouverte sans décision : ' + await txt(p, '#vyB')); ok(await carnet() === 'c1,c2', 'carnet touché');
  const etat = () => p.evaluate(async () => (await window.VYT.base().liste())[0].etat); ok(await etat() === 'complet', 'copie restée fermée après l’arrêt : ' + await etat());
  await revenir(); await ouvrir(); await clic(p, '[data-vy="dec-eff"]', 500); await clic(p, '[data-vy="dec-oui"]', 1200); ok(/Photo effacée/.test(await txt(p, '#vyB')), 'pas effacée : ' + await txt(p, '#vyB'));
  /* accord refusé à la seconde question : rien ne bouge */
  await revenir(); await p.evaluate(() => { const f = window.confirm, B = window.VYT.base(), m = B.dossier; B.dossier = async (i, c) => { if (c === 'retraits') window.__e = (await B.liste())[0].etat; return m.call(B, i, c); }; let n = 0; window.confirm = t => { window.__q = t; return ++n === 1; }; window.__f = f; }); await clic(p, '[data-vy="hi-annuler"]', 2500); ok(/carnet d.origine/.test(await p.evaluate(() => window.__q)), 'pas demandé'); ok(/reste rangée/.test(await txt(p, '#vyB')) && await note(p, HISTL) && await carnet() === 'c1,c2' && await etat() === 'complet', 'refus : ' + await txt(p, '#vyB')); ok(await p.evaluate(() => window.__e) === 'import', 'question posée copie ouverte'); await p.screenshot({ path: SHOTS + '/E4086-refus.png' });
  await p.evaluate(() => { window.confirm = window.__f; }); await clic(p, '[data-vy="hi-annuler"]', 3500); ok(await note(p, HISTL) === null, 'marque restée'); ok(await carnet() === 'c2', 'photo effacée encore dans le carnet : ' + await carnet()); return p;
});
T('E4087', 'Écrit dans la croisière sans réseau, refusé pendant qu’un autre voyage est ouvert : gardé, puis montré une fois la croisière rouverte', async () => {
  const p = await tel(), K2 = 'autrevoyage1'; await ouvre(p, '#k=' + K2, { 'ion27:k': K2, 'ion27:uid': 'lequipier1', ['ion27:garde:' + K2]: '1', ['ion27:pres:' + K2]: '1' }, 2500);
  await pose(p, HISTL, MARQUE); const lire = () => p.evaluate(() => new Promise(o => { const d = indexedDB.open('ion27-attente-rec', 1); d.onupgradeneeded = () => d.result.createObjectStore('a'); d.onsuccess = () => { const r = d.result.transaction('a').objectStore('a').getAll(); r.onsuccess = () => { d.result.close(); o(r.result); }; }; }));
  await p.evaluate(k => new Promise(o => { const d = indexedDB.open('ion27-attente-rec', 1); d.onupgradeneeded = () => d.result.createObjectStore('a'); d.onsuccess = () => { const t = d.result.transaction('a', 'readwrite'), s = t.objectStore('a'); s.put({ quoi: 'Souvenir', texte: 'Écrit au large', img: '', at: 1 }, 'rec_' + k + '/1-0001aaaa'); s.put({ quoi: 'Note', texte: 'Voyage resté ouvert', img: '', at: 1 }, 'rec_libre00001/1-0001bbbb'); t.oncomplete = () => { d.result.close(); o(); }; }; }), K1);
  await p.evaluate(() => dispatchEvent(new Event('online'))); await jusque(async () => (await lire()).length === 1, 'autres voyages traités'); const L = await lire(); ok(L[0].texte === 'Écrit au large' && L[0].refuse === true, 'refus pas noté : ' + JSON.stringify(L));
  /* le skipper a rouvert la croisière entre-temps : le texte est quand même rendu */
  await pose(p, HISTL, null); await p.evaluate((ls) => { for (const k in ls) localStorage.setItem(k, ls[k]); }, tel1('eq', JPG)); await va(p, '#k=' + K1, 3000); ok(/est rouverte[\s\S]*Écrit au large/.test(await txt(p, '#hiA')), 'texte perdu : ' + await txt(p, '#hiA')); return p;
});
T('E423', 'Écrit sans réseau, appli fermée, refusé après la réouverture : l’échec est dit une fois ; accepté : rien ; base illisible : on garde et on redemande', async () => {
  const p = await tel(), ST = f => p.evaluate(f), notes = async () => (await p.evaluate(() => window.HIT.notes())).length, dit = () => txt(p, '#toast');
  const ferme = async f => { await p.setOfflineMode(true); await sleep(200); await ST(f); await sleep(900); ok(await notes() > 0, 'rien de noté sur le téléphone'); await p.goto('about:blank').catch(() => {}); await p.setOfflineMode(false); };
  const retire = (c, id) => p.evaluate((k, c, t) => { const d = JSON.parse(localStorage.getItem(k)); for (const i in d[c]) if (d[c][i].t === t) delete d[c][i]; localStorage.setItem(k, JSON.stringify(d)); }, 'rec:ion27db:' + K1, c, id); /* page nue : la recette range ses notes sous « rec: » */
  await ouvre(p, '#k=' + K1, tel1('eq', JPG), 2000);
  /* refusé : la base ne l'a pas */
  await ferme(() => window.HIT.st().add('ideas', { t: 'Crique refusée', by: 'paul', at: 1 })); await p.goto(BASE + '/fb.js'); await retire('ideas', 'Crique refusée');
  await va(p, '#k=' + K1, 500); await jusque(async () => /Échec : un changement fait plus tôt n'a pas été enregistré \(.*Crique refusée/.test(await dit()), 'échec dit'); await p.screenshot({ path: SHOTS + '/E423-echec.png' }); await jusque(async () => !(await notes()), 'note oubliée une fois dite');
  await va(p, '#k=' + K1, 3500); ok(!/Échec/.test(await dit()), 'dit deux fois');
  /* accepté : pas un mot */
  await ferme(() => window.HIT.st().add('ideas', { t: 'Crique reçue', by: 'paul', at: 1 })); await va(p, '#k=' + K1, 1000); await jusque(async () => !(await notes()), 'note oubliée'); await sleep(500); ok(!/Échec/.test(await dit()), 'fausse alerte : ' + await dit());
  /* base illisible : rien d'inventé, la note reste ; elle répond : c'est dit */
  await ferme(() => window.HIT.st().add('ideas', { t: 'Crique muette', by: 'paul', at: 1 })); await p.goto(BASE + '/fb.js'); await retire('ideas', 'Crique muette'); await pose(p, 'rec:ion27:relire', '1'); await va(p, '#k=' + K1, 3500); ok(!/Échec/.test(await dit()) && await notes() === 1, 'panne prise pour un refus : ' + await dit());
  await pose(p, 'ion27:relire', null); await p.evaluate(() => dispatchEvent(new Event('online'))); await jusque(async () => /Crique muette/.test(await dit()), 'dit quand la base répond'); await jusque(async () => !(await notes()), 'note oubliée');
  /* ajouté puis changé de jour, tout accepté : pas de fausse alerte */
  await va(p, '#k=' + K1, 1500); await ferme(() => { const s = window.HIT.st(), id = s.add('carnetp', { day: 'lun', text: 'Bain du soir', by: 'paul', at: 5 }); s.upd('carnetp', id, { day: 'mar' }); }); await va(p, '#k=' + K1, 1000); await jusque(async () => !(await notes()), 'note oubliée'); await sleep(500); ok(!/Échec/.test(await dit()), 'fausse alerte : ' + await dit());
  /* rouvert sur un autre voyage : le refus est dit quand même */
  await ferme(() => window.HIT.st().add('ideas', { t: 'Crique d’ailleurs', by: 'paul', at: 1 })); await p.goto(BASE + '/fb.js'); await retire('ideas', 'Crique d’ailleurs'); await va(p, '#k=autrevoyage1', 500); await jusque(async () => /Crique d’ailleurs.*dans un autre voyage/.test(await dit()), 'refus dans l’autre voyage'); return p;
});

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true }); construit(); const s = await sert(); browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] }); let rate = 0;
  const [lot, lots] = (process.env.LOT || '0/1').split('/').map(Number); /* une part des essais, les autres sur d'autres machines (ecrans.yml) */
  for (const [id, nom, f] of TESTS.filter((t, i) => i % lots === lot && t[0].startsWith(ONLY))) { ouverts = [];
    try { await f(); const e = ouverts.flatMap(x => x.errs); ok(!e.length, 'erreurs JS : ' + e.join(' | ')); console.log('ok   ' + id + ' ' + nom); }
    catch (e) { rate++; console.log('RATÉ ' + id + ' ' + nom + ' : ' + e.message); for (const x of ouverts) { if (x.errs.length) console.log('     ' + x.errs.slice(0, 4).join(' | ')); await x.screenshot({ path: SHOTS + '/' + id + '-rate.png' }).catch(() => {}); } }
    for (const x of ouverts) await x.ctx.close().catch(() => {}); }
  await browser.close(); s.close(); if (!process.env.REC) fs.rmSync(DIR, { recursive: true, force: true }); console.log(rate ? rate + ' raté(s)' : 'Tout passe'); process.exit(rate ? 1 : 0);
})();
