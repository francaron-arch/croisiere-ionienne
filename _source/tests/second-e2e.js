/* Essais d'écran d'un second voyage (3.0, tickets 351 et 441), sur la construction de RECETTE, en mode démo.
   Voyages et équipages inventés. Les droits se prouvent ailleurs : second-emu.mjs (vraies règles).
   Lancer : node _source/tests/second-e2e.js [E4421]   (REC=<dossier> : recette déjà construite)
   Sommaire : outils · badges et sac par voyage · créer · ouvrir et revenir · visiteur · liens · téléphone neuf · liste et carte. */
const puppeteer = require('puppeteer-core');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), cp = require('child_process'), vm = require('vm');
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/opt/pw-browsers/chromium', '/usr/bin/chromium'].find(f => fs.existsSync(f));
const SHOTS = process.env.SHOTS || '/tmp/ion27-shots', ONLY = process.argv[2] || '', ROOT = path.resolve(__dirname, '../..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MOB = { width: 390, height: 844, isMobile: true, hasTouch: true };
let BASE = '', browser, DIR = '', PANNE = false; /* les carreaux simulés tombent en panne (E6400) */
function ok(c, msg) { if (!c) throw new Error(msg); }

/* ---------- outils ---------- */
function construit() {
  if (process.env.REC) { DIR = process.env.REC; return; }
  DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'co-rec-'));
  cp.execFileSync('python3', [path.join(ROOT, '_source/scripts/build_repo.py'), '--recette=' + DIR], { stdio: 'ignore', env: { ...process.env, BUILD: ROOT } });
}
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
const sert = () => new Promise(res => {
  const s = http.createServer((q, r) => { if (q.url.startsWith('/carreau/')) { r.writeHead(q.url.startsWith('/carreau/ok/') && !PANNE ? 204 : 500); return r.end(); }
    const f = path.join(DIR, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(fs.readFileSync(f)); })
    .listen(0, '127.0.0.1', () => { BASE = 'http://127.0.0.1:' + s.address().port; res(s); }); });

/* le contenu et la vitrine d'un second voyage inventé, faits par le code de l'appli */
const F = (() => { const b = { console }; vm.createContext(b); vm.runInContext(fs.readFileSync(path.join(__dirname, '../v3/contenu-format.js'), 'utf8') + ';globalThis.F={cvNeuf,cvDepart,cvCtxLibre,cvVisiteur}', b); return b.F; })();
const K1 = 'ionienneessai1', K2 = 'secondvoyageinvente1', K3 = 'autrecroisiere22', V2 = 'vitrineinventee1';
const RESUME = { voy: 'vinvente1', nom: 'Tour des îles inventées', jours: ['01', '02', '03', '04'].map((n, i) => ({ id: 'j' + n, le: '2031-05-' + (30 + i > 31 ? '' : 30 + i) })).map((j, i) => ({ id: j.id, le: ['2031-05-30', '2031-05-31', '2031-06-01', '2031-06-02'][i] })),
  base: { id: 'base', la: 47.5, lo: -3.1, nom: 'Port Inventé', court: 'Port Inventé' }, depart: '2031-05-30T12:00', retour: '2031-06-02T18:00', fuseau: 'Europe/Paris', decalage: '+02:00' };
const contenu = F.cvNeuf(F.cvDepart(RESUME), F.cvCtxLibre({ voy: RESUME.voy, c: F.cvDepart(RESUME) }), 1, 'revision01').doc;
const VITRINE = { v: 1, at: 1, prog: {}, days: {}, ideas: [], voyage: F.cvVisiteur(contenu.c, 'revision01', F.cvCtxLibre(contenu, '')) };
const CREW = { fran: { name: 'Skipper', sk: true }, paul: { name: 'Équipier' } };
/* rien de l'Ionienne à l'écran : ni lieu, ni date, ni prix, ni numéro */
const IONIE = /ionien|lefkad|ligia|meganisi|kalamos|kastos|ithaque|c[ée]phalonie|fiskardo|kioni|nydri|pr[ée]veza|orly|skorpios|atokos|21 août|28 août|août 2027|\+30|1 840|maistro/i;

let ouverts = [];
async function tel(vp = MOB) {
  const ctx = await browser.createBrowserContext(), p = await ctx.newPage(); await p.setViewport(vp);
  p.errs = []; p.carreaux = []; p.dialogues = []; p.reponse = true; p.ctx = ctx; ouverts.push(p);
  p.on('pageerror', e => p.errs.push('JS : ' + e.message));
  p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/Failed to load resource|@firebase\//.test(t)) p.errs.push('console : ' + t.slice(0, 200)); });
  p.on('dialog', d => { p.dialogues.push(d.message()); if (p.reponse) d.accept(); else d.dismiss(); });
  await p.setRequestInterception(true);
  p.on('request', r => { const u = r.url(); if (p.ports && u.startsWith('https://photon.komoot.io/')) return r.respond({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(p.ports) });
    if (u.startsWith(BASE + '/carreau/')) p.carreaux.push(u);
    if (u.startsWith(BASE) || /^(data|blob):/.test(u)) return r.continue();
    /* la carte du monde, simulée : la fiche des carreaux puis des carreaux vides ; p.monde « panne » : carreaux refusés.
       Carte saine : aucun carreau avant le zoom 12, car l'interception en laisse parfois un sans suite (carte jamais finie). */
    if (u.startsWith('https://tiles.openfreemap.org/')) { p.carreaux.push(u); const tete = { 'Access-Control-Allow-Origin': '*' };
      if (p.monde && /\/planet$/.test(u)) return r.respond({ status: 200, contentType: 'application/json', headers: tete, body: JSON.stringify({ tilejson: '3.0.0', tiles: [BASE + '/carreau/' + (p.monde === true ? 'ok' : 'panne') + '/{z}/{x}/{y}.pbf'], minzoom: 0, maxzoom: 14, ...(p.monde === true ? { minzoom: 12 } : {}) }) }); }
    r.abort(); });
  return p;
}
/* un téléphone : notes de départ, puis l'adresse ouverte */
async function ouvre(p, hash, ls = {}, ms = 1500) {
  await p.goto(BASE + '/fb.js'); await p.evaluate(ls => { localStorage.clear(); sessionStorage.clear(); for (const k in ls) localStorage.setItem('rec:' + k, ls[k]); }, ls);
  await va(p, hash, ms);
}
async function va(p, hash, ms = 1500) { await p.goto('about:blank'); await p.goto(BASE + '/index.html?local' + hash, { waitUntil: 'load' }); await sleep(ms); }
/* l'équipage de l'Ionienne d'essai sur ce téléphone ; le mode démo range chaque base sous sa clé */
const ion = (role, x = {}) => Object.assign({ 'ion27:k': K1, 'ion27:visskip': '1', ['ion27:garde:' + K1]: '1', ['ion27:garde:' + K2]: '1', ['ion27:me:' + K1]: role === 'sk' ? 'fran' : 'paul', ['ion27db:' + K1]: JSON.stringify({ crew: CREW, polls: { v1: { q: 'Vote ionien ?', opts: ['a', 'b'], votes: { paul: 1 }, at: 1 } } }) },
  role === 'sk' ? { ['ion27:sk:' + K1]: '1', ['ion27:s:' + K1]: 'codeskipper123' } : {}, x);
const second = (x = {}) => Object.assign({ ['ion27db:' + K2]: JSON.stringify({ voyage: { contenu } }) }, x);
const lien = '#w=trips/rec_' + K2;
const note = (p, k) => p.evaluate(k => localStorage.getItem(k), k);
const txt = (p, s) => p.$eval(s, e => e.innerText.trim()).catch(() => '');
const clic = async (p, s, ms = 400) => { await p.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('absent : ' + s); e.click(); }, s); await sleep(ms); };
const met = (p, s, v) => p.$eval(s, (e, v) => { e.value = v; e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); }, v);
const titre = p => txt(p, '#splash .spc h1');
const sac = p => p.evaluate(() => window.COT.sac());
const mesVoyages = async p => { await clic(p, '#goVoy', 700); };
/* tout le texte de la page, panneaux fermés compris, sauf ce qui est commun à toute l'appli (journal des versions, sécurité) */
const toutTexte = p => p.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll('script,style,#secP,#dbgBox,#chgBox,#vyP,.flight,#boatGal').forEach(e => e.remove()); return document.title + ' ' + c.textContent.replace(/\s+/g, ' '); });
const sansIonienne = async (p, ou) => { const t = await toutTexte(p), m = IONIE.exec(t); ok(!m, ou + ' : de l\'Ionienne à l\'écran, « …' + (m && t.slice(Math.max(0, m.index - 60), m.index + 40)) + '… »'); };

const TESTS = [];
const T = (id, nom, f) => TESTS.push([id, nom, f]);

/* ---------- badges et sac par voyage (ticket 351) ---------- */
T('E4910', 'Bateau d’un second voyage : importé par le skipper après aperçu, vu par l’équipier, retiré ; rien pour le visiteur (#491)', async () => {
  const bat = JSON.stringify({ format: 1, nom: 'La Bernache', modele: 'Voilier inventé', blocs: [{ b: 'h2', x: 'La Bernache' }, { b: 'p', x: 'Un bateau qui n’existe pas.' }], annonce: '', photos: [] });
  const f = path.join(os.tmpdir(), 'e4910.txt'); fs.writeFileSync(f, 'Voici :\n' + bat);
  const p = await tel(); await ouvre(p, lien, ion('sk', second({ ['ion27:sk:' + K2]: '1' })), 4000);
  const page = async () => { await clic(p, '#goInfo', 800); await p.evaluate(() => document.querySelector('#itabs [data-t="bateau"]').click()); await sleep(600); };
  const vu = () => txt(p, '#infoP .ipane[data-p="bateau"]');
  await page(); ok(/Importer le fichier du bateau/.test(await vu()), 'pas de bouton : ' + await vu());
  await (await p.$('#baFichier')).uploadFile(f); await sleep(800); ok(/Aperçu/.test(await vu()) && /La Bernache/.test(await vu()), 'aperçu : ' + await vu());
  ok(!(await note(p, 'ion27db:' + K2)).includes('Bernache'), 'écrit avant « Ajouter »');
  await clic(p, '#baP [data-ba="non"]'); ok(!/Bernache/.test(await vu()) && /À écrire/.test(await vu()), 'annulé : la page d’avant ne revient pas');
  await (await p.$('#baFichier')).uploadFile(f); await sleep(800); await clic(p, '#baP [data-ba="oui"]', 800);
  ok(/Un bateau qui n’existe pas/.test(await vu()) && !/À écrire/.test(await vu()) && /Remplacer/.test(await vu()), 'page après ajout : ' + await vu());
  await p.evaluate((k) => localStorage.setItem('rec:ion27:me:' + k, 'paul'), K2); await p.evaluate(() => sessionStorage.clear());
  await clic(p, '#baP [data-ba="ote"]', 800); ok(/À écrire/.test(await vu()) && !(await note(p, 'ion27db:' + K2)).includes('Bernache'), 'retrait : ' + await vu());
  return p;
});
T('E3511', 'Badges, sac et propositions : à part dans l’autre voyage, retrouvés en revenant, les anciennes notes intactes', async () => {
  const p = await tel(), notes = { 'ion27:brevet': '["quiz"]', 'ion27:brevetof': 'paul', 'ion27:sac': '["frontale"]', 'ion27:props': '0' };
  await ouvre(p, '#k=' + K1, ion('eq', second(notes))); await sac(p);
  ok(await p.$eval('#sacP [data-sac="frontale"]', e => e.checked), 'sac de l’Ionienne');
  await va(p, lien, 3500);
  ok(await titre(p) === RESUME.nom, 'le second voyage est ouvert : ' + await titre(p)); await sac(p);
  ok(!await p.$eval('#sacP [data-sac="frontale"]', e => e.checked), 'la coche de l’Ionienne est dans le sac du second');
  await p.$eval('#sacP [data-sac="gourde"]', e => { e.checked = true; e.dispatchEvent(new Event('change', { bubbles: true })); });
  ok(await note(p, 'ion27:sac:' + K2) === '["gourde"]', 'sac du second');
  for (const k in notes) ok(await note(p, k) === notes[k], k + ' de l’Ionienne a changé : ' + await note(p, k));
  ok(await note(p, 'ion27:brevet:' + K2) === null, 'badges repris dans l’autre voyage');
  await va(p, '#k=' + K1); await sac(p); ok(await p.$eval('#sacP [data-sac="frontale"]', e => e.checked) && !await p.$eval('#sacP [data-sac="gourde"]', e => e.checked), 'sac retrouvé');
  ok(await note(p, 'ion27:k') === K1, 'clé de l’Ionienne'); return p;
});
T('E3512', 'Mise à jour en ouvrant d’abord un autre voyage : les anciens badges restent à l’Ionienne', async () => {
  const p = await tel(); await ouvre(p, '#k=' + K3, ion('eq', { 'ion27:brevet': '["quiz"]', 'ion27:brevetof': 'paul' }));
  ok(await note(p, 'ion27:premier') === K1 && await note(p, 'ion27:brevet') === '["quiz"]', 'propriétaire des anciennes notes : ' + await note(p, 'ion27:premier')); await sac(p);
  await p.$eval('#sacP [data-sac="gourde"]', e => { e.checked = true; e.dispatchEvent(new Event('change', { bubbles: true })); });
  ok(await note(p, 'ion27:sac:' + K3) === '["gourde"]' && await note(p, 'ion27:sac') === null, 'note de l’autre voyage à part'); return p;
});

/* ---------- créer ---------- */
T('E549', 'Voyage encore vide : le skipper voit par quoi commencer, l’équipage qu’il s’en occupe, des photos défilent (#549)', async () => {
  const p = await tel({ width: 390, height: 780, isMobile: true, hasTouch: true }); p.ports = { features: [{ properties: { name: 'Port Inventé', city: 'Ville', country: 'France' }, geometry: { coordinates: [-3.1, 47.5] } }] };
  await ouvre(p, '#k=' + K1, ion('sk')); await mesVoyages(p); await clic(p, '[data-vy="ne"]', 700);
  await met(p, '[data-ne="nom"]', 'Bretagne 2031'); await met(p, '[data-ne="debut"]', '2031-05-30'); await met(p, '[data-ne="fin"]', '2031-06-02'); await met(p, '[data-ne="port"]', 'port inv'); await clic(p, '[data-vy="ne-port"]', 900); await clic(p, '[data-vy="ne-pris"]');
  await clic(p, '[data-vy="ne-cree"]', 1500); await p.$$eval('#vyB [data-vy="aller"]', l => l[1].click()); await sleep(3500);
  const home = async () => { await p.reload(); await sleep(3500); await p.evaluate(() => { const m = document.getElementById('whoM'); if (m) m.classList.remove('on'); }); await sleep(300); };
  await home();
  const lit = s => p.$eval(s, e => e.innerText.replace(/\s+/g, ' ')), cles = () => p.$$eval('#todoH [data-todo]', l => l.map(e => e.dataset.todo).filter(k => k !== 'qui').join());
  ok(await cles() === 'escales,inviter,photo', 'rubriques du skipper : ' + await cles());
  ok(/Préparer le programme/.test(await lit('#goB')), 'bouton : ' + await lit('#goB'));
  ok(await p.$$eval('#slides img', l => l.length) > 1, 'aucune photo ne défile');
  await p.$eval('[data-todo="photo"]', e => e.click()); await sleep(1500); ok(/Photo de mon téléphone/.test(await lit('#crewP')), 'pas d’explication sur les photos');
  /* « retour » recule d'un cran dans « Modifier le voyage » au lieu de fermer le panneau (#586) */
  await p.goBack(); await sleep(900); ok(await p.$eval('#crewP', e => e.classList.contains('on')), '« retour » depuis la photo a fermé tout le panneau');
  await home(); await p.$eval('[data-todo="escales"]', e => e.click()); await sleep(1500); ok(/Nouveau spot sur la carte/.test(await p.$eval('#sheet', e => e.innerText)), 'la journée ne s’ouvre pas en modification');
  await p.goBack(); await sleep(700); await p.goBack(); await sleep(900);
  ok(await p.$eval('#splash', e => !e.classList.contains('off')), '« retour » après « Ajouter des escales » ne ramène pas à l’accueil');
  ok(await p.$eval('#spCred', e => e.getClientRects().length > 0 && /©/.test(e.textContent)), 'photos sans crédit');
  await p.$eval('[data-skmenu]', e => e.click()); await sleep(600); await p.$eval('[data-cv="va"][data-d="acc"]', e => e.click()); await sleep(500); await p.$eval('[data-cv="va"][data-d="p:accueil"]', e => e.click()).catch(() => {}); await sleep(500);
  await p.$eval('[data-cv="va"][data-d="c:voyage.nom"]', e => e.click()); await sleep(600); ok(await p.$('#cvF textarea'), 'un texte du voyage ne s’ouvre plus en modification');
  const q = await tel({ width: 360, height: 640, isMobile: true, hasTouch: true }); await ouvre(q, lien, second({ 'ion27:visskip': '1', ['ion27:garde:' + K2]: '1' }), 4000);
  ok(await q.$eval('#todoH .attente', e => e.getClientRects().length > 0), 'équipier, petit écran : message masqué');
  const eq = await txt(q, '#todoH'); ok(/Le skipper prépare le programme/.test(eq) && !/Ajouter des escales/.test(eq), 'équipier : ' + eq);
  ok(/Découvrir le programme/.test(await txt(q, '#goB')), 'équipier, bouton : ' + await txt(q, '#goB')); return p;
});
T('E4421', 'Le skipper prépare un voyage : refus expliqués, port trouvé, un seul voyage créé, ouvert depuis la liste', async () => {
  const p = await tel(); p.ports = { features: [{ properties: { name: 'Port Inventé', city: 'Ville', country: 'France' }, geometry: { coordinates: [-3.1, 47.5] } }] };
  await ouvre(p, '#k=' + K1, ion('sk')); await mesVoyages(p); await clic(p, '[data-vy="ne"]', 700);
  await clic(p, '[data-vy="ne-cree"]'); ok(/nom au voyage/.test(await txt(p, '#vyB .alr')), 'nom demandé');
  await met(p, '[data-ne="nom"]', 'Tour <b>inventé</b>'); await met(p, '[data-ne="debut"]', '2031-05-30');
  for (const [fin, re] of [['2031-05-30', /au moins deux jours/], ['2031-05-01', /avant le premier/], ['2031-08-30', /40 jours/]]) { await met(p, '[data-ne="fin"]', fin); await clic(p, '[data-vy="ne-cree"]'); ok(re.test(await txt(p, '#vyB .alr')), fin + ' : ' + await txt(p, '#vyB .alr')); }
  await met(p, '[data-ne="fin"]', '2031-06-02'); await met(p, '[data-ne="port"]', 'port inv'); await clic(p, '[data-vy="ne-port"]', 900); await p.screenshot({ path: SHOTS + '/E4421-form.png' });
  await clic(p, '[data-vy="ne-pris"]'); ok(await p.$eval('[data-ne="la"]', e => e.value) === '47.5000', 'position du port');
  ok(await note(p, 'ion27:voyneuf') === null, 'rien n’est écrit avant « Créer »');
  await p.evaluate(() => { const b = document.querySelector('[data-vy="ne-cree"]'); b.click(); document.querySelector('[data-vy="ne-cree"]').click(); }); await sleep(1200);
  const L = JSON.parse(await note(p, 'ion27:voys')); ok(L.length === 1 && await note(p, 'ion27:voyneuf') === null, 'un seul voyage, brouillon parti');
  await p.screenshot({ path: SHOTS + '/E4421-liste.png' }); ok(await p.$$eval('#vyB .coV', l => l.length) === 2, 'deux voyages à venir'); ok(await p.$('#vyB .coV b b') === null, 'nom échappé');
  await p.$$eval('#vyB [data-vy="aller"]', l => l[1].click()); await sleep(3500);
  ok(await titre(p) === 'Tour <b>inventé</b>', 'ouvert : ' + await titre(p)); ok(await p.evaluate(() => document.documentElement.classList.contains('isSk')), 'je suis skipper du nouveau');
  await sansIonienne(p, 'voyage créé'); await p.screenshot({ path: SHOTS + '/E4421-ouvert.png' });
  await p.$eval('[data-skmenu]', e => e.click()); await sleep(600); ok(!await p.$('[data-histo]') && /seule la croisière principale peut passer en historique/.test(await p.$eval('#crB', e => e.textContent)), 'passage en historique proposé en recette (#407)'); await p.evaluate(() => history.back()); await sleep(600);
  await clic(p, '#goB', 1500); await p.screenshot({ path: SHOTS + '/E4421-carte.png' }); return p;
});
T('E4422', 'Création coupée : elle se reprend avec la même clé ; sans réseau, rien n’est commencé ; un équipier n’a pas le bouton', async () => {
  const p = await tel(); await ouvre(p, '#k=' + K1, ion('sk', { 'ion27:deny': 'coupe' })); await mesVoyages(p); await clic(p, '[data-vy="ne"]', 600);
  for (const [c, v] of [['nom', 'Reprise'], ['debut', '2031-05-30'], ['fin', '2031-06-02'], ['port', 'Port'], ['la', '47,5'], ['lo', '-3,1']]) await met(p, '[data-ne="' + c + '"]', v);
  await p.setOfflineMode(true); await clic(p, '[data-vy="ne-cree"]'); ok(/réseau/.test(await txt(p, '#vyB .alr')) && await note(p, 'ion27:voyneuf') === null, 'hors ligne'); await p.setOfflineMode(false);
  await clic(p, '[data-vy="ne-cree"]', 1200); const b = JSON.parse(await note(p, 'ion27:voyneuf')); ok(b && b.k.length === 24 && /Reprendre/.test(await txt(p, '#vyB')), 'brouillon gardé : ' + await txt(p, '#vyB'));
  ok(!(await toutTexte(p)).includes(b.k) && !(await note(p, 'ion27:log')).includes(b.k), 'clé écrite à l’écran ou dans le journal');
  await p.evaluate(() => localStorage.removeItem('ion27:deny')); await va(p, '', 1500); await mesVoyages(p); await clic(p, '[data-vy="ne-envoi"]', 1200);
  ok(JSON.parse(await note(p, 'ion27:voys'))[0].k === b.k && await note(p, 'ion27:voyneuf') === null, 'repris avec la même clé');
  const q = await tel(); await ouvre(q, '#k=' + K1, ion('eq')); await mesVoyages(q); ok(!await q.$('[data-vy="ne"]'), 'bouton chez un équipier'); return p;
});

/* ---------- ouvrir et revenir ---------- */
T('E4423', 'Téléphone neuf, un seul toucher : le second voyage s’ouvre, sans une donnée de l’Ionienne ; base muette ensuite, la copie du téléphone', async () => {
  const p = await tel(); await ouvre(p, lien, second({ 'ion27:visskip': '1', ['ion27:garde:' + K2]: '1' }), 4000);
  ok(await titre(p) === RESUME.nom, 'ouvert : ' + await titre(p)); await sansIonienne(p, 'téléphone neuf'); ok(await note(p, 'ion27:k') === null && await note(p, 'ion27:s:' + K2) === null, 'aucun voyage d’essai créé');
  await p.screenshot({ path: SHOTS + '/E4423-accueil.png' }); await clic(p, '#whoM button.s', 300).catch(() => {}); await clic(p, '#goB', 1500); await p.screenshot({ path: SHOTS + '/E4423-carte.png' });
  ok(await p.$$eval('#cards .card', l => l.length) > 0, 'cartes des jours'); ok(await p.$eval('#map', e => !/NaN/.test(e.getAttribute('viewBox'))), 'cadre de la carte');
  /* sécurité et feuille de route : ni le bateau de l'Ionienne, ni ses canaux de port (les phrases d'exemple citent encore la Grèce) */
  const vhf = await p.evaluate(() => window.COT.vhf() + [...document.querySelectorAll('[data-boat]')].map(e => e.textContent)); ok(!/Deep Blue/i.test(vhf) && /MAYDAY nom du bateau/i.test(vhf), 'nom du bateau de l’Ionienne'); ok(!/Police portuaire grecque|Marina de Lefkada \(/.test(vhf) && /Détresse/.test(vhf), 'canaux de port de l’Ionienne');
  ok(!/Ionienne/.test(await p.evaluate(() => localStorage.getItem('ion27db:secondvoyageinvente1'))), 'l’Ionienne écrite en base');
  await va(p, '', 2000); ok(await titre(p) === RESUME.nom, 'par l’icône, sans la fin du lien');
  await p.evaluate(k => localStorage.removeItem(k), 'ion27db:' + K2); await va(p, '', 2000); ok(await titre(p) === RESUME.nom && !await p.$('#coA') && await p.$$eval('#cards .card', l => l.length) > 0, 'base muette : la copie du téléphone'); return p;
});
T('E4424', 'Aller et retour : mon prénom, mes votes et mes badges de l’Ionienne m’attendent ; la fenêtre garde son voyage', async () => {
  const p = await tel(); await ouvre(p, '#k=' + K1, ion('eq', second({ 'ion27:brevet': '["quiz"]', 'ion27:brevetof': 'paul' }))); await va(p, lien, 4000);
  ok(await titre(p) === RESUME.nom, 'second ouvert'); await mesVoyages(p); ok(await p.$$eval('#vyB .coV', l => /Ouvert/.test(l[1].textContent) && !/Ouvert/.test(l[0].textContent)), 'le voyage ouvert est marqué'); await p.screenshot({ path: SHOTS + '/E4424-liste.png' });
  /* une autre fenêtre du même téléphone ouvre l'Ionienne : celle-ci, rechargée, garde le sien */
  const q = await p.ctx.newPage(); await q.setViewport(MOB); await q.goto(BASE + '/index.html?local#k=' + K1, { waitUntil: 'load' }); await sleep(1500); ok(/Ionienne|voile|catamaran/i.test(await titre(q)) && await titre(q) !== RESUME.nom, 'autre fenêtre : ' + await titre(q));
  await p.reload({ waitUntil: 'load' }); await sleep(1500); ok(await titre(p) === RESUME.nom, 'la fenêtre rechargée a changé de voyage'); await q.close();
  await mesVoyages(p); await p.$$eval('#vyB [data-vy="aller"]', l => l[0].click()); await sleep(2500);
  ok(await titre(p) !== RESUME.nom && await p.evaluate(() => location.hash) === '#k=' + K1, 'revenu à l’Ionienne'); await p.reload({ waitUntil: 'load' }); await sleep(1500); ok(await titre(p) !== RESUME.nom, 'rechargée : toujours l’Ionienne');
  const db = JSON.parse(await note(p, 'ion27db:' + K1)); ok(db.polls.v1.votes.paul === 1 && await note(p, 'ion27:me:' + K1) === 'paul' && await note(p, 'ion27:brevet') === '["quiz"]', 'votes, prénom, badges');
  ok(!JSON.parse(await note(p, 'ion27db:' + K2)).polls, 'sondages de l’Ionienne dans le second'); return p;
});
/* Les versions d'avant : la vraie page 2.27.15, relue dans l'historique, servie à côté de la page de l'équipage (jamais la recette :
   c'est chez l'équipage que la mise à jour se fait). avant : la page d'avant ; apres : la 3.0, même adresse, mêmes notes. */
async function miseAJour(p, hash, ls, geste) {
  const v = cp.execFileSync('git', ['show', 'prod/20261227-080914-v2.27.15:index.html'], { cwd: ROOT, maxBuffer: 1e8 }), n = fs.readFileSync(path.join(ROOT, 'index.html')), f = path.join(DIR, 'equipage.html'), ou = BASE + '/equipage.html?local';
  const lance = async h => { await p.goto('about:blank'); await p.goto(ou + h, { waitUntil: 'load' }); await sleep(2000); };
  fs.writeFileSync(f, v); await p.goto(BASE + '/fb.js'); await p.evaluate(ls => { localStorage.clear(); sessionStorage.clear(); for (const k in ls) localStorage.setItem(k, ls[k]); }, ls); await lance(hash);
  ok(/2\.27\.15/.test(await p.evaluate(() => window.APPV)), 'pas la version d’avant'); if (geste) await geste(lance);
  fs.writeFileSync(f, n); return lance;
}
T('E4425', 'Version d’avant (2.27.15) encore sur un téléphone : le lien du second voyage ouvre l’Ionienne et n’écrit rien', async () => {
  const p = await tel(); let avant;
  await miseAJour(p, '#k=' + K1, ion('eq'), async lance => { avant = await note(p, 'ion27db:' + K1); await lance('#w=trips/' + K2); ok(await titre(p) !== RESUME.nom && await note(p, 'ion27:k') === K1 && await note(p, 'ion27db:' + K1) === avant && await note(p, 'ion27db:' + K2) === null && await note(p, 'ion27:voys') === null, 'l’Ionienne a changé'); });
  ok(!(await note(p, 'ion27:log') || '').includes(K2), 'clé dans le journal'); return p;
});
T('E4611', 'Mise à jour de la 2.27.15 à la 3.0 sur la page de l’équipage : badges, sac, votes et prénom restent à l’Ionienne, par son lien, par l’icône ou en ouvrant d’abord le lien d’un second voyage', async () => {
  for (const [nom, h] of [['son lien', '#k=' + K1], ['l’icône', ''], ['le second voyage', '#w=trips/' + K2]]) { const p = await tel();
    const lance = await miseAJour(p, '#k=' + K1, ion('eq', second({ 'ion27:brevet': '["quiz"]', 'ion27:brevetof': 'paul', 'ion27:sac': '["gourde"]' })));
    await lance(h); ok(/^v?[3-9]\.\d/.test(await p.evaluate(() => window.APPV)) && !await p.evaluate(() => window.RECETTE), nom + ' : pas la page de l’équipage'); ok((await titre(p) === RESUME.nom) === /#w/.test(h), nom + ' : mauvais voyage : ' + await titre(p));
    if (/#w/.test(h)) { ok(await note(p, 'ion27:brevet:' + K2) === null && await note(p, 'ion27:sac:' + K2) === null, nom + ' : notes copiées'); await lance('#k=' + K1); }
    const db = JSON.parse(await note(p, 'ion27db:' + K1)); ok(await titre(p) !== RESUME.nom && db.polls.v1.votes.paul === 1 && await note(p, 'ion27:me:' + K1) === 'paul' && await note(p, 'ion27:brevet') === '["quiz"]' && await note(p, 'ion27:sac') === '["gourde"]' && await note(p, 'ion27:k') === K1 && await note(p, 'ion27:premier') === K1, nom + ' : notes perdues');
    ok(await p.$('#goVoy'), nom + ' : « Mes voyages » absent'); ok(!await p.$eval('#whoM', e => e.classList.contains('on')), nom + ' : prénom redemandé'); }
  return ouverts[ouverts.length - 1];
});

/* ---------- visiteur ---------- */
T('E4426', 'Visiteur du second voyage : lecture seule, sans donnée de l’Ionienne ; l’icône ramène l’équipier chez lui ; lien coupé, plus rien', async () => {
  const p = await tel(); await ouvre(p, '#x=pub/' + V2, { ['ion27:pub:' + V2]: JSON.stringify(VITRINE), 'ion27:visskip': '1', 'ion27:visname': 'Tante' }, 4000);
  ok(await titre(p) === RESUME.nom && await p.evaluate(() => document.documentElement.classList.contains('isVis') || !document.querySelector('#goCrew')?.offsetParent), 'vue visiteur : ' + await titre(p)); await sansIonienne(p, 'visiteur'); await p.screenshot({ path: SHOTS + '/E4426.png' });
  await va(p, '', 1800); ok(await titre(p) === RESUME.nom, 'par l’icône, il le retrouve');
  const q = await tel(); await ouvre(q, '#x=pub/' + V2, ion('eq', { ['ion27:pub:' + V2]: JSON.stringify(VITRINE) }), 3500); ok(await titre(q) === RESUME.nom, 'chez un équipier');
  const r = await q.ctx.newPage(); await r.setViewport(MOB); await r.goto(BASE + '/index.html?local', { waitUntil: 'load' }); await sleep(1500); ok(await titre(r) !== RESUME.nom, 'l’icône ouvre toujours l’Ionienne');
  await p.evaluate(() => window.COT.coupe()); await sleep(2500); ok(await p.$('#coA') && !(await txt(p, 'body')).includes(RESUME.nom) && JSON.parse(await note(p, 'ion27:voys'))[0].f === null && !await p.evaluate(() => Object.keys(localStorage).some(k => /ion27:cvp:/.test(k) && !/:non$/.test(k))), 'lien coupé : quelque chose reste'); return p;
});

/* ---------- liens ---------- */
T('E4427', 'Lien collé, dans les deux sens ; liens partagés du second voyage ; lien faux : écran d’attente', async () => {
  const p = await tel(); await ouvre(p, '#k=' + K1, ion('eq', second())); await p.evaluate(l => { history.replaceState(null, '', location.pathname + location.search); window.rejoindreEssai = l; }, lien);
  await p.evaluate(l => { document.querySelector('#goCrew').click(); }, lien); await sleep(500);
  await p.evaluate(l => window.COT.rejoint(l), BASE + '/index.html' + lien); await sleep(3500); ok(await titre(p) === RESUME.nom, 'collé : second voyage');
  ok(await p.evaluate(() => window.COT.lien()) === BASE + '/index.html' + lien, 'lien d’équipage : ' + await p.evaluate(() => window.COT.lien()));
  await p.evaluate(l => window.COT.rejoint(l), BASE + '/index.html#k=' + K3); await sleep(2500); ok(await note(p, 'ion27:k') === K3 && await titre(p) !== RESUME.nom, 'collé : retour à une croisière');
  const q = await tel(); await ouvre(q, '#w=trips/rec_inconnuinconnu12', ion('eq'), 2500); ok(await q.$('#coA') && await q.$eval('#whoM', e => getComputedStyle(e).display === 'none') && /cherche|répond/.test(await txt(q, '#coA')), 'attente : ' + await txt(q, '#coA')); 
  await q.screenshot({ path: SHOTS + '/E4427-attente.png' }); await clic(q, '#coA [data-co="p"]', 2500); ok(!await q.$('#coA') && await note(q, 'ion27:k') === K1, 'retour à l’Ionienne'); return p;
});

/* ---------- liste et carte ---------- */
T('E4428', '« Mes voyages » : deux voyages dans la liste et sur la carte ; retirer du téléphone ; petit écran', async () => {
  const p = await tel({ width: 320, height: 568, isMobile: true, hasTouch: true }); await ouvre(p, '#k=' + K1, ion('eq', second({ 'ion27:voys': JSON.stringify([{ q: 'w', k: K2, f: RESUME }]) }))); await mesVoyages(p);
  ok(await p.$$eval('#vyB .coV', l => l.length) === 2, 'liste'); await clic(p, '[data-vy="mode"][data-id="cartes"]', 800);
  const n = await p.$$eval('#vyB svg [data-vy="groupe"]', l => l.length); ok(n === 2, 'points sur la carte : ' + n); await p.screenshot({ path: SHOTS + '/E4428-carte.png' });
  await p.$$eval('#vyB svg [data-vy="groupe"]', l => l[1].dispatchEvent(new MouseEvent('click', { bubbles: true }))); await sleep(400); ok((await txt(p, '#vyB .vygr')).includes(RESUME.nom), 'point touché'); ok(await p.evaluate(() => document.querySelector('#vyP').scrollWidth <= innerWidth), 'débordement');
  await p.goBack().catch(() => {}); await sleep(500); await clic(p, '[data-vy="aller-ote"]', 500); ok(await note(p, 'ion27:voys') === null && await note(p, 'ion27db:' + K2) !== null, 'retiré du téléphone, pas de la base'); return p;
});
T('E4429', 'Voyage retiré puis rejoint dans la même fenêtre : il se rouvre ; rien de lui ne restait sur le téléphone', async () => {
  const p = await tel(); await ouvre(p, lien, ion('eq', second()), 4000); ok(await titre(p) === RESUME.nom, 'ouvert'); await p.evaluate(k => { localStorage.setItem('ion27:s:' + k, 'codeinvente1'); localStorage.setItem('ion27:brevet:' + k, '["quiz"]'); }, K2);
  await mesVoyages(p); await clic(p, '[data-vy="aller-ote"]', 2500); ok(await titre(p) !== RESUME.nom, 'retour à l’Ionienne');
  const reste = await p.evaluate(k => Object.keys(localStorage).filter(x => x.includes(k) && !/^rec:ion27db:/.test(x)), K2); ok(!reste.length, 'restes : ' + reste); ok(await note(p, 'ion27:me:' + K1) === 'paul' && await note(p, 'ion27:garde:' + K1) === '1', 'notes de l’Ionienne effacées');
  await p.evaluate(l => window.COT.rejoint(l), BASE + '/index.html' + lien); await sleep(4500); ok(await titre(p) === RESUME.nom && !await p.$('#coA'), 'ne se rouvre plus : ' + await txt(p, '#coA'));
  /* un visiteur : ses notes portent « pub- » ; un souvenir pas encore parti n'est jamais effacé */
  const q = await tel(); await ouvre(q, '#x=pub/' + V2, ion('eq', { ['ion27:pub:' + V2]: JSON.stringify(VITRINE), ['ion27:sac:pub-' + V2]: '["gourde"]', ['ion27:cnp:' + V2]: '{}' }), 4000);
  await mesVoyages(q); await clic(q, '[data-vy="aller-ote"]', 2500); ok(await note(q, 'ion27:sac:pub-' + V2) === null && await note(q, 'ion27:pub:' + V2) === null && await note(q, 'ion27:cnp:' + V2) === '{}', 'notes du visiteur'); return p;
});
T('E4430', 'Un vieux lien d’essai (« &v3=1 » ou « &v3=0 ») ouvre le bon voyage, comme un lien d’aujourd’hui', async () => {
  const p = await tel(); await ouvre(p, lien + '&v3=0', ion('eq', second()), 4000); ok(await titre(p) === RESUME.nom, 'second voyage'); await va(p, '#k=' + K1 + '&v3=1', 2000); ok(await titre(p) !== RESUME.nom && await note(p, 'ion27:k') === K1 && await note(p, 'ion27:v3') === null, 'Ionienne'); return p;
});
T('E4431', 'Base dans la zone de l’Ionienne : la carte détaillée reste proposée ; ailleurs non ; petit écran : l’accueil donne les dates', async () => {
  const R = { ...RESUME, base: { id: 'base', la: 38.7, lo: 20.75, nom: 'Port Inventé', court: 'Port Inventé' } }, c = F.cvNeuf(F.cvDepart(R), F.cvCtxLibre({ voy: R.voy, c: F.cvDepart(R) }), 1, 'revision01').doc;
  const p = await tel({ width: 320, height: 568, isMobile: true, hasTouch: true }); await ouvre(p, lien, ion('eq', { ['ion27db:' + K2]: JSON.stringify({ voyage: { contenu: c } }) }), 4000); ok((await p.evaluate(() => window.COT.zone()))[1] === true, 'zone perdue : ' + await p.evaluate(() => window.COT.zone()));
  ok(/30 mai au 2 juin 2031/i.test(await txt(p, '#splash')), 'accueil : ' + await txt(p, '#splash')); await p.screenshot({ path: SHOTS + '/E4431-320.png' });
  const q = await tel(); await ouvre(q, lien, ion('eq', second()), 4000); ok((await q.evaluate(() => window.COT.zone()))[1] === false, 'zone de l’Ionienne ailleurs'); return p;
});

T('E6400', 'Voyage hors des zones préparées : vraie carte en ligne, dessin hors ligne ou en panne ; rien de demandé depuis l’accueil ni pour l’Ionienne (#640)', async () => {
  const etat = p => p.evaluate(() => ({ monde: document.getElementById('mapbox').classList.contains('monde'), terre: getComputedStyle(document.getElementById('landG')).display !== 'none', credit: (e => e.hidden ? '' : e.textContent)(document.getElementById('osmC')), simpl: (e => !!e && getComputedStyle(e).display !== 'none')(document.getElementById('coC')) }));
  /* la fenêtre de présentation couvre la carte : on la ferme */
  const sansPres = p => p.evaluate(() => { const m = document.getElementById('whoM'); if (m) m.classList.remove('on'); });
  const p = await tel(); p.monde = true; await ouvre(p, lien, ion('eq', second()), 4000); await sansPres(p);
  ok(!p.carreaux.length, 'demandé depuis l’accueil : ' + p.carreaux[0]);
  /* la carte arrive quand elle veut : on l'attend, 20 s au plus */
  /* sur une machine chargée, la présentation peut s'ouvrir après coup et recouvrir la carte : refermée à chaque regard */
  const arrive = () => p.waitForFunction(() => { const m = document.getElementById('whoM'); if (m) m.classList.remove('on'); return document.getElementById('mapbox').classList.contains('monde'); }, { timeout: 30000, polling: 300 }).catch(() => {});
  /* ce qu'il faut savoir quand la carte ne vient pas */
  const pourquoi = () => p.evaluate(() => { const r = document.getElementById('map').getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 3); return JSON.stringify({ au_dessus: t && (t.closest('[id]') || {}).id, fond: !!document.getElementById('fond'), trois_d: !!document.createElement('canvas').getContext('webgl2'), biblio: !!window.maplibregl }); });
  ok(await p.evaluate(() => !!document.createElement('canvas').getContext('webgl2')), 'pas d\'affichage 3D sur cette machine : la carte du monde ne peut pas être essayée');
  await clic(p, '#goB', 500); await arrive(); let e = await etat(p); ok(e.monde && !e.terre && !e.simpl && /OpenStreetMap.*OpenFreeMap/.test(e.credit), 'carte du monde absente : ' + JSON.stringify(e) + ' ' + await pourquoi() + ' demandes ' + p.carreaux.length);
  ok(!p.carreaux.some(u => /invent|47\.5|-3\.1/i.test(u)), 'le voyage part dans une adresse'); await p.screenshot({ path: SHOTS + '/E6400.png' });
  await p.setOfflineMode(true); await sleep(800); e = await etat(p); ok(!e.monde && e.terre && e.simpl && !e.credit, 'hors ligne : ' + JSON.stringify(e));
  await p.setOfflineMode(false); await arrive(); e = await etat(p); ok(e.monde && !e.terre, 'réseau revenu : ' + JSON.stringify(e));
  /* le service lâche après l'affichage : le dessin reprend, jamais de la terre à la place de la mer */
  PANNE = true; for (let i = 0; i < 8; i++) await clic(p, '#zIn', 300);
  await p.waitForFunction(() => !document.getElementById('mapbox').classList.contains('monde'), { timeout: 20000 }).catch(() => {}); e = await etat(p); PANNE = false;
  ok(!e.monde && e.terre && !e.credit, 'panne après affichage : ' + JSON.stringify(e)); p.errs = p.errs.filter(x => !/AJAXError|Failed to fetch|net::ERR|carreau/i.test(x));
  /* un panneau ouvert depuis l'accueil recouvre la carte : rien n'est demandé */
  const u = await tel(); u.monde = true; await ouvre(u, lien, ion('eq', second()), 4000); await sansPres(u);
  await clic(u, '#goInfo', 2500); ok(!u.carreaux.length, 'demandé sous un panneau : ' + u.carreaux[0]);
  const q = await tel(); q.monde = 'panne'; await ouvre(q, lien, ion('eq', second()), 4000); await sansPres(q); await clic(q, '#goB', 3500); e = await etat(q);
  ok(q.carreaux.length && !e.monde && e.terre && !e.credit, 'carreaux refusés : ' + JSON.stringify(e)); q.errs = q.errs.filter(x => !/AJAXError|Failed to fetch|net::ERR|openfreemap/i.test(x));
  const s = await tel(); await ouvre(s, lien, ion('eq', second()), 4000); await sansPres(s); await clic(s, '#goB', 3500); e = await etat(s); /* la fiche des carreaux elle-même refusée */
  ok(s.carreaux.length && !e.monde && e.terre && !e.credit, 'service muet : ' + JSON.stringify(e)); s.errs = s.errs.filter(x => !/AJAXError|Failed to fetch|net::ERR|openfreemap/i.test(x));
  const r = await tel(); r.monde = true; await ouvre(r, '#k=' + K1, ion('eq'), 2500); await clic(r, '#goB', 2000); ok(!r.carreaux.length, 'Ionienne : ' + r.carreaux[0]); return p;
});

T('E4432', 'Importer un voyage à venir : aperçu, création coupée puis reprise, programme dans le voyage ; un fichier passé reste un souvenir', async () => {
  const paquet = o => { const j = JSON.stringify({ format: 1, paquet: [], photos: {}, ...o }), f = path.join(os.tmpdir(), 'essai-' + o.voyage.cle + '.voyage'); fs.writeFileSync(f, 'VOYAGE-PAQUET 1\n' + String(Buffer.byteLength(j)).padStart(10, '0') + '\n' + j); return f; };
  const lieux = { port: { nom: 'Port Inventé', a: 47.5, o: -3.1, type: 'port' }, anse: { nom: 'Anse <b>Inventée', a: 47.45, o: -3.2, type: 'mouillage' }, loin: { nom: 'Île Lointaine', a: 45, o: -6, type: 'mouillage' } };
  const jours = { '2031-05-30': { etapes: [{ id: 'a', lieu: 'port', type: 'depart', h: '14:00' }, { id: 'b', lieu: 'anse', type: 'nuit', h: '18:00', note: 'Mouiller dans le sable.' }] }, '2031-05-31': { titre: 'Vers le large', etapes: [{ id: 'c', lieu: 'loin', type: 'nuit' }] } };
  const fichier = paquet({ voyage: { cle: 'avenir', titre: 'Essai à venir', debut: '2031-05-30', fin: '2031-06-02' }, lieux, jours }), p = await tel();
  await p.evaluateOnNewDocument(() => { window.VY_MOI = { uid: 'u-skipper', google: true, mel: 'skipper@example.com', chef: true }; });
  await ouvre(p, '#k=demo&s=codeskipper123', {}, 3500); await mesVoyages(p); await clic(p, '[data-vy="importer"]', 700);
  await (await p.$('#vyFichier')).uploadFile(fichier); await sleep(1500);
  const a = await txt(p, '#vyB'); ok(/Voyage à venir/.test(a) && /14:00, Port Inventé/.test(a) && /seront lus par ton équipage/.test(a), 'aperçu : ' + a); await p.screenshot({ path: SHOTS + '/E4432-apercu.png', fullPage: true });
  await p.evaluate(() => localStorage.setItem('ion27:deny', 'coupe')); await clic(p, '[data-vy="ne-imp"]', 1500);
  ok(await note(p, 'ion27:voyimp') && /Reprendre/.test(await txt(p, '#vyB')), 'brouillon : ' + await txt(p, '#vyB')); ok(!await note(p, 'ion27:voyneuf'), 'ancienne note utilisée');
  await p.evaluate(() => localStorage.removeItem('ion27:deny')); await clic(p, '[data-vy="ne-envoi"]', 1500);
  ok(!await note(p, 'ion27:voyimp') && await p.$$eval('#vyB .coV', l => l.length) === 2, 'créé une fois');
  const c = await p.evaluate(() => { for (const k in localStorage) if (/ion27db:/.test(k)) { const d = JSON.parse(localStorage.getItem(k.replace(/^rec:/, ''))); if (d.voyage && d.voyage.contenu && d.voyage.contenu.c.voyage.nom === 'Essai à venir') return d.voyage.contenu.c; } });
  ok(c && c.stops.length === 3 && c.jours[0].horaires.some(h => /sable/.test(h.x)), 'programme : ' + JSON.stringify(c && c.stops));
  await p.evaluate(() => [...document.querySelectorAll('#vyB .coV [data-vy="aller"]')].pop().click()); await sleep(4500); ok(await titre(p) === 'Essai à venir', 'ouvert : ' + await titre(p));
  await clic(p, '#whoM button.s', 300).catch(() => {}); await clic(p, '#goB', 1500); const un = await toutTexte(p); ok(/Anse <b>Inventée/.test(un), 'escales : ' + un.slice(0, 600)); await clic(p, '#dayBar .dseg[data-d="j02"]', 1200); const deux = await toutTexte(p); ok(/trajet non calculé/.test(deux) && /Vers le large/.test(deux), 'jour 2 : ' + deux.slice(0, 600)); ok(!/Horaires à revoir/.test(deux), 'jour 2 : dit à revoir sans changement'); await p.screenshot({ path: SHOTS + '/E4432-voyage.png' });
  const q = await tel(); await q.evaluateOnNewDocument(() => { window.VY_MOI = { uid: 'u-skipper', google: true, mel: 'skipper@example.com', chef: true }; });
  await ouvre(q, '#k=demo&s=codeskipper123', {}, 3500); await mesVoyages(q); await clic(q, '[data-vy="importer"]', 700); await (await q.$('#vyFichier')).uploadFile(paquet({ voyage: { cle: 'passe', titre: 'Essai passé', debut: '2020-05-30', fin: '2020-06-02' }, lieux, jours: {} })); await sleep(1500);
  ok(await q.$('[data-vy="imp-go"]') && !await q.$('[data-vy="ne-imp"]'), 'fichier passé : ' + await txt(q, '#vyB')); return p;
});

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true }); construit(); const s = await sert(); browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] }) /* affichage 3D simulé, la carte du monde (E6400) */; let rate = 0;
  const [lot, lots] = (process.env.LOT || '0/1').split('/').map(Number); /* une part des essais, les autres sur d'autres machines (ecrans.yml) */
  for (const [id, nom, f] of TESTS.filter((t, i) => i % lots === lot && t[0].startsWith(ONLY))) { ouverts = [];
    try { await f(); const e = ouverts.flatMap(x => x.errs); ok(!e.length, 'erreurs JS : ' + e.join(' | ')); console.log('ok   ' + id + ' ' + nom); }
    catch (e) { rate++; console.log('RATÉ ' + id + ' ' + nom + ' : ' + e.message); for (const x of ouverts) { if (x.errs.length) console.log('     ' + x.errs.slice(0, 4).join(' | ')); await x.screenshot({ path: SHOTS + '/' + id + '-rate.png' }).catch(() => {}); } }
    for (const x of ouverts) await x.ctx.close().catch(() => {}); }
  await browser.close(); s.close(); if (!process.env.REC) fs.rmSync(DIR, { recursive: true, force: true }); console.log(rate ? rate + ' raté(s)' : 'Tout passe'); process.exit(rate ? 1 : 0);
})();
