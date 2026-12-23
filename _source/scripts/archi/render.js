// Refait les images des schémas d'ARCHITECTURE.md à partir de schemas.html.
//   node _source/scripts/archi/render.js        (demande playwright ou puppeteer-core ; CHROME = navigateur)
const path = require('path');
const root = path.join(__dirname, '..', '..', '..');
(async () => {
  let browser, page, pw;
  try { pw = require('playwright'); } catch (_) { /* repli sur puppeteer-core, utilisé par les tests */ }
  if (pw) { browser = await pw.chromium.launch(); page = await browser.newPage({ deviceScaleFactor: 2 }); }
  else {
    browser = await require('puppeteer-core').launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
    page = await browser.newPage(); await page.setViewport({ width: 500, height: 800, deviceScaleFactor: 2 });
  }
  await page.goto('file://' + path.join(__dirname, 'schemas.html'));
  for (const s of await page.$$('section')) {
    const id = await s.evaluate(e => e.id), file = path.join(root, 'docs', 'archi', id + '.png');
    await s.screenshot({ path: file }); console.log('docs/archi/' + id + '.png');
  }
  await browser.close();
})();
