// Refait les planches d'ARCHITECTURE.md : docs/archi/<nom>.svg (net à tous les zooms) et .png.
//   node _source/scripts/archi/render.js        (demande playwright ou puppeteer-core ; CHROME = navigateur)
// Les planches sont décrites dans planches.js, les primitives de dessin dans lib.js.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..', '..'), out = path.join(root, 'docs', 'archi');
(async () => {
  let browser, page, pw;
  try { pw = require('playwright'); } catch (_) { /* repli sur puppeteer-core, utilisé par les tests */ }
  if (pw) { browser = await pw.chromium.launch(); page = await browser.newPage({ deviceScaleFactor: 2 }); }
  else {
    browser = await require('puppeteer-core').launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
    page = await browser.newPage(); await page.setViewport({ width: 1700, height: 900, deviceScaleFactor: 2 });
  }
  await page.setContent('<!DOCTYPE html><body style="margin:0"></body>');
  for (const f of ['lib.js', 'planches.js']) await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, f), 'utf8') });
  const sheets = await page.evaluate(() => PLANCHES.map(f => { const s = f(); return { id: s.id, svg: s.svg() }; }));
  for (const { id, svg } of sheets) {
    fs.writeFileSync(path.join(out, id + '.svg'), svg);
    await page.evaluate(s => { document.body.innerHTML = s; }, svg);
    await (await page.$('svg')).screenshot({ path: path.join(out, id + '.png') });
    console.log('docs/archi/' + id);
  }
  await browser.close();
})().catch(e => { console.error(e.message); process.exit(1); });
