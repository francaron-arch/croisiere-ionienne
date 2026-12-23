/* ESLint : ne cherche que les vraies erreurs (variable inexistante, code mort, doublon…), pas le style :
   le code de l'appli est volontairement compact.

   Sommaire
   - assemble ........ recolle app.html + core.js + ext.js comme build_repo.py, en gardant pour chaque
                       ligne son fichier d'origine (ext.js seul serait illisible pour ESLint)
   - cibles .......... l'appli assemblée, le service worker, Firebase, la sauvegarde, les tests
   - référence ....... eslint-baseline.json liste les alertes déjà connues : elles s'affichent sans
                       bloquer. Seule une alerte NOUVELLE fait échouer le contrôle. Après correction,
                       « node _source/scripts/lint.mjs --maj » retire les lignes devenues inutiles.

   Usage : npm run lint  (eslint, @eslint/js et globals sont dans les devDependencies) */
import {readFileSync, writeFileSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import {Linter} from 'eslint';
import js from '@eslint/js';
import globals from 'globals';

const R = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASE = join(R, '_source/scripts/eslint-baseline.json');
const lines = f => readFileSync(join(R, f), 'utf8').split('\n').map((t, i) => ({f, n: i + 1, t}));

/* contenu : les fichiers de données, transformés en constantes comme le fait build_repo.py */
const contenu = () => readdirSync(join(R, '_source/data')).filter(f => f.endsWith('.json')).sort().flatMap(f =>
  Object.entries(JSON.parse(readFileSync(join(R, '_source/data', f), 'utf8'))).map(([k, v]) => ({f: '_source/data/' + f, n: 1, t: 'const ' + k + '=' + JSON.stringify(v) + ';'})));

/* assemble : un morceau par <script> en ligne de app.html, avec EXTJS remplacé par core.js puis ext.js */
function assemble() {
  const out = []; let cur = null;
  for (const l of lines('_source/app.html')) {
    if (l.t.trim() === '<script>') cur = [];
    else if (l.t.trim() === '</script>' && cur) { out.push(cur); cur = null; }
    else if (cur) {
      if (l.t.trim() === '/*CONTENU*/') cur.push(...contenu());
      else if (l.t.trim() === '/*EXTJS*/') cur.push(...lines('_source/core.js'), ...lines('_source/ext.js'));
      else cur.push(l);
    }
  }
  return out;
}

const browser = {...globals.browser};
const node = {...globals.node};
/* posés par build_repo.py à la place de DATA (sauf DBG) */
const data = {LAND: 'readonly', ROUTES: 'readonly', EUROPE: 'readonly', PHOTOS: 'readonly', DBG: 'readonly'}; /* DBG : journal technique, posé sur window par le 1er script */
const list = d => readdirSync(join(R, d)).filter(f => /\.m?js$/.test(f)).map(f => d + '/' + f);

const targets = [
  ...assemble().map(src => ({src, sourceType: 'script', globals: {...browser, ...data}})),
  {src: lines('_source/sw.js'), sourceType: 'script', globals: {...globals.serviceworker, __FILES__: 'readonly'}},
  {src: lines('_source/fb-entry.js'), sourceType: 'module', globals: browser},
  ...list('_source/backup').map(f => ({src: lines(f), sourceType: 'module', globals: node})),
  /* les tests contiennent du code exécuté dans la page : globales navigateur en plus de Node */
  ...list('_source/tests').map(f => ({src: lines(f), sourceType: f.endsWith('.mjs') ? 'module' : 'commonjs', globals: {...node, ...browser}})),
];

const rules = {
  ...js.configs.recommended.rules,
  'no-empty': ['error', {allowEmptyCatch: true}],            // « catch(_){} » est voulu (stockage indisponible)
  'no-unused-vars': ['error', {args: 'none', caughtErrors: 'none'}],
  'no-useless-escape': 'off',                                // style, pas une erreur
  'no-func-assign': 'off',                                   // voulu : ext.js complète des fonctions en les réassignant
};

const found = [];
for (const {src, sourceType, globals: g} of targets) {
  const msgs = new Linter({configType: 'flat'}).verify(src.map(l => l.t).join('\n'),
    [{languageOptions: {ecmaVersion: 'latest', sourceType, globals: g}, rules}]);
  for (const m of msgs) {
    const l = src[m.line - 1] || src[0];
    found.push({file: l.f, line: l.n, col: m.column, rule: m.ruleId || 'syntaxe', msg: m.message,
      /* clé sans numéro de ligne : une alerte connue le reste quand le code autour bouge */
      key: `${l.f} | ${m.ruleId || 'syntaxe'} | ${m.message}`});
  }
}

if (process.argv.includes('--maj')) {
  writeFileSync(BASE, JSON.stringify(found.map(x => x.key).sort(), null, 1) + '\n');
  console.log(`Référence mise à jour : ${found.length} alerte(s) connue(s).`);
  process.exit(0);
}
let known = []; try { known = JSON.parse(readFileSync(BASE, 'utf8')); } catch { /* pas de référence */ }
let news = 0;
for (const x of found) {
  const i = known.indexOf(x.key);
  if (i >= 0) known.splice(i, 1); else news++;
  console.log(`${i >= 0 ? 'connue ' : 'NOUVELLE'} ${x.file}:${x.line}:${x.col} [${x.rule}] ${x.msg}`);
}
if (known.length) console.log(`${known.length} alerte(s) de la référence ont disparu : lancer avec --maj.`);
console.log(`ESLint : ${found.length} alerte(s), dont ${news} nouvelle(s).`);
process.exit(news ? 1 : 0);
