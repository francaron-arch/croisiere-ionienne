/* Compare les écrans principaux de deux copies de l'appli, avant et après un rangement (#66).
 * Pas d'images de référence gardées (instables d'une machine à l'autre) : les deux copies sont
 * photographiées dans la même passe, horloge figée, mode démo, réseau coupé.
 *
 *   git worktree add /tmp/avant <commit>
 *   node _source/tests/ecrans.js /tmp/avant .        (NODE_PATH vers puppeteer-core)
 *
 * Affiche la liste des écrans qui diffèrent (texte ou image) ; code de sortie 1 s'il y en a.
 * Les captures restent dans SHOTS (défaut /tmp/ion27-ecrans) sous avant/ et apres/.
 */
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path');
const [AVANT, APRES] = process.argv.slice(2);
if (!AVANT || !APRES) { console.error('usage : node ecrans.js <dossier avant> <dossier après>'); process.exit(2); }
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/opt/pw-browsers/chromium', '/usr/bin/chromium'].find(f => fs.existsSync(f));
const OUT = process.env.SHOTS || '/tmp/ion27-ecrans';
const BASE = 'http://appli.test';
const sleep = ms => new Promise(r => setTimeout(r, ms));
// toujours la même heure ; HEURE=2027-08-24T10:00:00Z pour regarder pendant ou après la croisière
const HEURE = process.env.HEURE ? Date.parse(process.env.HEURE) : Date.UTC(2027, 4, 15, 10, 0, 0);
// HASH='k=demo&s=codeskipper123' : les mêmes écrans vus par le skipper ; TAILLE=320x568 : un petit téléphone (#435)
const HASH = process.env.HASH || 'k=demo';
const [LARGE, HAUT] = (process.env.TAILLE || '390x844').split('x').map(Number);
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png', jpg: 'image/jpeg', css: 'text/css' };
const DB = {
  crew: { fran: { name: 'François', sk: true }, paul: { name: 'Paul' } },
  ideas: { s1: { t: 'Sivota', cat: 'mouillage', stop: 'nuit', day: 'dim', note: 'Baie abritée.', la: 38.6228, lo: 20.6845, likes: { paul: true }, nons: {}, by: 'paul', at: 1 } },
  news: { n1: { text: 'Annonce d’essai', at: 1 } }, carnet: { c1: { day: 'dim', text: 'Premier bain', by: 'paul', at: 1 } },
};
const clic = async (p, s) => { await p.$eval(s, e => e.click()); await sleep(700); };
const entrer = p => clic(p, '#goB');
const infos = async (p, t) => { await entrer(p); await clic(p, '#infoB'); await p.$eval('#itabs [data-ig]', () => 0); if (!(await p.$('#itabs [data-t="' + t + '"]'))) { for (const g of await p.$$eval('#itabs [data-ig]', l => l.map(e => e.dataset.ig))) { await clic(p, '#itabs [data-ig="' + g + '"]'); if (await p.$('#itabs [data-t="' + t + '"]')) break; } } await clic(p, '#itabs [data-t="' + t + '"]'); };
const equipage = async (p, g) => { await clic(p, '#goCrew'); await clic(p, '#crT [data-cg="' + g + '"]'); };
/* [nom, élément dont on compare le texte, gestes pour y arriver] */
const ECRANS = [
  ['accueil', '#splash', async () => {}],
  ['programme', '#app', entrer],
  ['jour', '#app', async p => { await entrer(p); await clic(p, '#dayBar [data-d="lun"]'); }],
  ['fiche', '#sheet', async p => { await entrer(p); await clic(p, '#dayBar [data-d="lun"]'); await clic(p, '#cards .card:not(.ovc)'); }],
  /* les jours sans trajet ont leur cadre de carte, et l'option longue ses trajets et ses totaux (#448) */
  ['premier-jour', '#app', async p => { await entrer(p); await clic(p, '#dayBar [data-d="sam"]'); }],
  ['dernier-jour', '#app', async p => { await entrer(p); await clic(p, '#dayBar [data-d="s28"]'); }],
  ['option-longue', '#app', async p => { await entrer(p); await clic(p, '#cards [data-long]'); }],
  ['jour-long', '#app', async p => { await entrer(p); await clic(p, '#dayBar [data-d="jeu"]'); await clic(p, '#cards [data-long]'); }],
  ['legende', '#app', async p => { await entrer(p); await clic(p, '#legB'); }],
  ['infos-voyage', '#infoP', p => infos(p, 'voyage')],
  ['infos-carnet', '#infoP', p => infos(p, 'carnet')],
  ['infos-bateau', '#infoP', p => infos(p, 'bateau')],
  ['infos-rythme', '#infoP', p => infos(p, 'rythme')],
  ['infos-eau', '#infoP', p => infos(p, 'eau')],
  ['infos-budget', '#infoP', p => infos(p, 'budget')],
  ['urgences', '#infoP', async p => { await clic(p, '#urgTop'); }],
  ['idees', '#crewP', p => equipage(p, 'idees')],
  ['listes', '#crewP', p => equipage(p, 'listes')],
  ['groupe', '#crewP', p => equipage(p, 'groupe')],
  ['jeu', '#crewP', p => equipage(p, 'jeu')],
  ['visiteur', '#app', entrer, { hash: 'v=visiteur1234' }],
];

async function prendre(browser, racine, dir) {
  const out = {};
  fs.mkdirSync(dir, { recursive: true });
  for (const [nom, sel, aller, o = {}] of ECRANS) {
    const ctx = await browser.createBrowserContext(), p = await ctx.newPage(), errs = [];
    await p.setViewport({ width: LARGE, height: HAUT, isMobile: true, hasTouch: true });
    p.on('pageerror', e => errs.push(e.message));
    if (process.env.FUSEAU) await p.emulateTimezone(process.env.FUSEAU); // FUSEAU=America/New_York : l'heure du téléphone (#448)
    await p.setBypassServiceWorker(true);
    await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await p.setRequestInterception(true);
    p.on('request', r => {
      const u = new URL(r.url());
      if (u.origin !== BASE) return r.abort();
      const f = path.join(racine, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
      if (!f.startsWith(path.resolve(racine) + path.sep) || !fs.existsSync(f)) return r.respond({ status: 404, body: '' });
      r.respond({ status: 200, contentType: TYPES[f.split('.').pop()] || 'application/octet-stream', /* l'heure de fabrication diffère d'une copie à l'autre : elle est remplacée avant l'affichage */
        body: f.endsWith('.html') ? fs.readFileSync(f, 'utf8').replace(/window\.APPV="[^"]*"/, 'window.APPV="v0 · 00/00 00:00"') : fs.readFileSync(f) });
    });
    await p.evaluateOnNewDocument((t, db) => {
      const D = Date; const t0 = D.now();
      window.Date = class extends D { constructor(...a) { super(...(a.length ? a : [t + (D.now() - t0)])); } static now() { return t + (D.now() - t0); } };
      let n = 1; Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647;
      if (!sessionStorage.getItem('pret')) { sessionStorage.setItem('pret', '1'); localStorage.setItem('ion27db:demo', JSON.stringify(db)); localStorage.setItem('ion27:me:demo', 'paul'); }
    }, HEURE, DB);
    await p.goto(BASE + '/index.html?local#' + (o.hash || HASH), { waitUntil: 'load' });
    /* rien ne bouge pendant la photo ; les photos qui défilent à l'accueil sont masquées */
    await p.addStyleTag({ content: '*{animation:none!important;transition:none!important;caret-color:transparent!important}#splash img,#splash [style*="background-image"]{visibility:hidden!important}' });
    await sleep(1500);
    try {
      await aller(p); await sleep(800);
      const texte = await p.$eval(sel, e => e.innerText.replace(/\d\d\/\d\d \d\d:\d\d/g, '(date)'));
      /* la carte finit de se placer après le texte : on attend deux photos identiques de suite */
      let image = await p.screenshot();
      for (let i = 0; i < 10; i++) { await sleep(500); const suite = await p.screenshot(); const pareil = suite.equals(image); image = suite; if (pareil) break; }
      fs.writeFileSync(path.join(dir, nom + '.png'), image);
      out[nom] = { texte, image, errs };
    } catch (e) { out[nom] = { erreur: e.message.split('\n')[0], errs }; }
    await ctx.close();
  }
  return out;
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--font-render-hinting=none'] });
  const a = await prendre(browser, path.resolve(AVANT), path.join(OUT, 'avant'));
  const b = await prendre(browser, path.resolve(APRES), path.join(OUT, 'apres'));
  await browser.close();
  const diffs = [];
  for (const [nom] of ECRANS) {
    const x = a[nom], y = b[nom];
    if (x.erreur || y.erreur) diffs.push(nom + ' : écran non atteint (' + (x.erreur || y.erreur) + ')');
    else if (x.texte !== y.texte) diffs.push(nom + ' : texte différent');
    else if (!x.image.equals(y.image)) diffs.push(nom + ' : image différente');
    if (y.errs.length > x.errs.length) diffs.push(nom + ' : nouvelle erreur (' + y.errs[0] + ')');
  }
  console.log(diffs.length ? diffs.join('\n') : 'Aucune différence sur ' + ECRANS.length + ' écrans.');
  process.exit(diffs.length ? 1 : 0);
})();
