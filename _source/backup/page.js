/* =====================================================================
   page.js : fabrique la page privée « Ce qui sert » (#238), un seul fichier HTML sans rien d'extérieur.

     node _source/backup/page.js <usage.json> <repère du vrai voyage> <sortie.html>

   Sommaire : contenu du quiz et date du départ · page (les écrans sont dans ../usage-vues.js) · ligne de commande.

   La sortie porte des chiffres : elle ne s'écrit jamais dans ce dépôt, qui est public. Tout texte
   passe par esc(). Aucune police, image ni bibliothèque chargée d'ailleurs.
   ===================================================================== */
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { tableau } = require('../usage-regles.js');
const { resume, fonctions, detail, equipage, jeu, boite, semaineDe, jourDe, esc } = require('../usage-vues.js');

/* ---------- contenu : mêmes séries et même date de départ que l'appli ---------- */
function contenu(dossier) {
  const src = f => fs.readFileSync(path.join(dossier, f), 'utf8');
  return JSON.parse(vm.runInNewContext(src('donnees/voyage.js') + '\n' + src('securite.js') + '\n' + src('brevet.js') + `
    ;JSON.stringify({
      depart: Date.UTC(VOYAGE.annee, VOYAGE.mois, VOYAGE.depart.j),
      series: [...QUIZ_MOUILLAGE, ...QUIZ_GESTES, ...BREV_RUBRIQUES, {id:"quiz", nom:"Quiz du bord", quiz:SEC_QUIZ}]
        .map(s => ({id:s.id, nom:s.nom, questions:Object.fromEntries(s.quiz.map(q => [s.id + "_" + q.id, q.q]))})),
      epreuves: [{id:"ordre", nom:"Dans le bon ordre"}, {id:"epeler", nom:"Alphabet radio"}]
    })`));
}

/* ---------- page ---------- */
const CSS = `:root{--bg:#fff;--ink:#0c2333;--muted:#4f6778;--panel:#eef5f8;--line:#d6e4eb;--fort:#0a3b58;--sur:#fff;--clair:#9bdbe5;--pale:#8fb4c6}
@supports (color:light-dark(#000,#fff)){:root{color-scheme:light dark;--bg:light-dark(#fff,#0a1822);--ink:light-dark(#0c2333,#e7eff5);--muted:light-dark(#4f6778,#9db2c1);--panel:light-dark(#eef5f8,#102230);--line:light-dark(#d6e4eb,#20394a);--fort:light-dark(#0a3b58,#bfe3f1);--sur:light-dark(#fff,#06202f);--clair:light-dark(#9bdbe5,#2b7d8d);--pale:#8fb4c6}}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.35 Figtree,system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:430px;margin:0 auto;padding:16px;display:flex;flex-direction:column;gap:12px}
section{display:flex;flex-direction:column;gap:12px}[hidden]{display:none!important}
h1{margin:0;font-size:26px;font-weight:900}h2{margin:0;font-size:18px;font-weight:800}p{margin:0}small{display:block;font-size:12.5px;color:var(--muted)}i{color:var(--muted)}
.note{font-size:12.5px;color:var(--muted)}a{color:inherit;text-decoration:none}
nav{display:flex;gap:4px;background:var(--panel);padding:4px;border-radius:26px}
nav a{flex:1;display:flex;align-items:center;justify-content:center;height:44px;border-radius:22px;font-weight:700;font-size:14px}nav a[aria-current]{background:#0a3b58;color:#fff;background:light-dark(#0a3b58,#14a8bd);color:light-dark(#fff,#06202f)}
.titre{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px}.titre>span{font-size:12.5px;color:var(--muted);text-align:right}
.hero{background:#0a3b58;color:#fff;border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:8px}.hero .note{color:#cfe3ec}
.chiffre{display:flex;align-items:center;gap:12px}.chiffre b{font-size:56px;font-weight:900;line-height:1}.chiffre span{font-size:16px;font-weight:700}
.tendance{display:inline-block;background:#9bdbe5;color:#06202f;border-radius:10px;padding:3px 10px;font-weight:800;font-size:13px;margin-right:6px}
.carte{background:var(--panel);border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px}
.barres{display:flex;align-items:flex-end;gap:5px}.col{flex:1;max-width:44px;display:flex;flex-direction:column;align-items:center;gap:3px}.col b{font-size:12px}.col>span{font-size:12px;color:var(--muted)}
.col>div{width:100%}.duo{display:flex;align-items:flex-end;gap:2px}.duo div{flex:1}
.inconnu{background:var(--pale);border-radius:4px 4px 0 0}.clair{background:var(--clair);border-radius:4px 4px 0 0}.fonce{background:var(--fort)}
.legende{display:flex;gap:14px;flex-wrap:wrap;font-size:12.5px;color:var(--muted)}.pastille{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:5px}
.faire{display:flex;gap:12px;align-items:center;border:1px solid var(--line);border-radius:14px;padding:12px}.faire i{width:6px;align-self:stretch;border-radius:3px;background:#ff6a3d}.faire span{flex:1}em{font-style:normal;font-size:22px;color:var(--muted)}
.ligne{display:flex;align-items:center;gap:10px;min-height:52px;border-bottom:1px solid var(--line)}.ligne>span:first-child{flex:1}.val{font-weight:700;white-space:nowrap}.fin{width:80px;display:flex;flex-direction:column;align-items:flex-end;gap:3px}
.spark{flex:none}.spark .fort{fill:var(--fort)}.spark .pale{fill:var(--pale)}
.chip{display:inline-block;padding:3px 9px;border-radius:10px;border:1px solid var(--line);font-size:12px;font-weight:700;white-space:nowrap}
.chip.sert{background:var(--fort);color:var(--sur);border-color:var(--fort)}.chip.jamais{background:#ffe3d9;color:#7a2408;border-color:#ffe3d9}.chip.saison,.chip.recul{background:var(--panel);color:var(--muted)}
.sec{display:flex;align-items:center;gap:8px;margin-top:6px;font-size:12.5px;color:var(--muted)}
.boite{border:1px solid var(--line);border-radius:14px;padding:12px}.boite p{font-size:13px;color:var(--muted)}.alerte{border:3px solid var(--fort)}.gros b{font-size:20px}
.jauge>div:first-child{display:flex;justify-content:space-between;gap:8px;margin-bottom:5px}.jauge small{display:inline}.fond{position:relative;height:8px;border-radius:4px;background:var(--line);overflow:hidden}.fond>div{height:8px;border-radius:4px;background:var(--fort)}
.pret{display:flex;justify-content:space-between;gap:10px;align-items:center;border:1px solid var(--line);border-radius:14px;padding:12px}
.serie{display:flex;flex-direction:column;gap:5px;padding-bottom:9px;border-bottom:1px solid var(--line)}.serie>div:first-child{display:flex;justify-content:space-between;gap:8px}.serie .fond{height:10px}.serie .fond div{position:absolute;left:0;top:0;height:10px}.serie .c{background:var(--clair)}.serie .f{background:var(--fort)}
.retour{display:flex;align-items:center;min-height:44px;font-weight:700}.grand{font-size:40px;font-weight:900}.bloc{border-top:1px solid var(--line);padding-top:10px}`;

/* navigation par l'adresse (#fonctions) : le bouton retour du téléphone marche ; l'âge des chiffres se calcule à l'ouverture */
const SCRIPT = `function voir(){var h=location.hash.slice(1)||"resume";if(!document.getElementById("s-"+h))h="resume";
document.querySelectorAll("section").forEach(function(s){s.hidden=s.id!=="s-"+h});
var o=h.indexOf("f-")===0?"fonctions":h;document.querySelectorAll("nav a").forEach(function(a){a.getAttribute("href")==="#"+o?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current")});
document.querySelector("header").hidden=h.indexOf("f-")===0;scrollTo(0,0)}
var venu=false;addEventListener("hashchange",function(e){venu=/#f-/.test(location.hash)&&/#fonctions$/.test(e.oldURL);voir()});voir();
/* « ‹ Fonctions » remplace le détail dans l'historique : sinon le retour du téléphone y revient */
document.querySelectorAll(".retour").forEach(function(a){a.onclick=function(){if(venu){history.back()}else{location.replace("#fonctions")}return false}});
var v=document.getElementById("vieux");if(v){var j=Math.floor((Date.now()-Number(v.dataset.releve))/864e5);if(j>10){v.querySelector("b").textContent="Attention : chiffres vieux de "+j+" jours";v.hidden=false}}`;

function page(voyage, c, maintenant) {
  const T = tableau(voyage, c, maintenant);
  const s = T.sem;
  /* sans date de relevé (avant la mise en production de #238), le robot étant passé le jeudi : lundi + 3 jours */
  const quand = T.releve ? Date.parse(T.releve) + (T.releveExact ? 0 : 3 * 864e5) : null;
  const sous = [s ? semaineDe(s).replace(/^s/, 'S') : 'Aucune semaine relevée', quand ? 'relevé ' + (T.releveExact ? 'le ' : 'vers le ') + jourDe(quand) : ''].filter(Boolean).join(' · ');
  const sec = (id, h) => `<section id="s-${id}">${h}</section>`;
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ce qui sert</title><meta name="claude:search" content="Tableau de bord d’usage d’une appli d’équipage : ce qui sert, les fonctions, la participation et le jeu, en totaux anonymes. Onglets et barres, pensé pour le téléphone."><style>${CSS}</style></head>
<body><main>
<header style="display:flex;flex-direction:column;gap:10px"><div><h1>Ce qui sert</h1><small>${sous} · toi à part</small></div>
<nav>${[['resume', 'Résumé'], ['fonctions', 'Fonctions'], ['equipage', 'Équipage'], ['jeu', 'Jeu']].map(([i, n]) => `<a href="#${i}">${n}</a>`).join('')}</nav>
${quand ? `<div class="boite alerte" id="vieux" data-releve="${quand}" hidden><b></b><p>Le robot du jeudi ou la mise à jour de la page ne tourne peut-être plus.</p></div>` : ''}
${T.alertes.map(([t, d]) => boite(esc(t), esc(d), 'alerte')).join('')}</header>
${sec('resume', resume(T))}${sec('fonctions', fonctions(T))}${sec('equipage', equipage(T))}${sec('jeu', jeu(T))}${T.sem ? T.fonctions.map(f => sec('f-' + f.g, detail(T, f))).join('') : ''}
</main><script>${SCRIPT}</script></body></html>
`;
}
module.exports = { page, contenu };

/* ---------- ligne de commande ---------- */
if (require.main === module) {
  const [entree, repere, sortie] = process.argv.slice(2), stop = m => { console.error(m); process.exit(1); };
  if (!sortie) stop('usage : node page.js <usage.json> <repère du vrai voyage> <sortie.html>');
  const depot = path.resolve(__dirname, '..', '..'), cible = path.resolve(sortie);
  if (cible === depot || cible.startsWith(depot + path.sep)) stop('La page porte des chiffres : elle ne s’écrit pas dans le dépôt de l’appli, qui est public.');
  let voyage; try { voyage = JSON.parse(fs.readFileSync(entree, 'utf8')).voyages[repere]; } catch (_) { stop('Totaux illisibles : la page n’est pas refaite.'); }
  if (!voyage) stop('Repère de voyage inconnu : la page n’est pas refaite (un nouveau lien d’invitation change le repère, voir usage/README.md).');
  fs.writeFileSync(cible, page(voyage, contenu(path.join(__dirname, '..')), Date.now()));
  console.log('Page écrite.');
}
