/* =====================================================================
   page.js : fabrique la page privée « Ce qui sert » (#238), un seul fichier HTML sans rien d'extérieur.

     node _source/backup/page.js <usage.json> <repère du vrai voyage> <sortie.html>

   Sommaire : contenu du quiz et date du départ · dessins (barres) · écrans · page · ligne de commande.

   La sortie porte des chiffres : elle ne s'écrit jamais dans ce dépôt, qui est public. Tout texte
   passe par esc(). Aucune police, image ni bibliothèque chargée d'ailleurs.
   ===================================================================== */
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { tableau } = require('./tableau.js');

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

/* ---------- petits dessins ---------- */
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MOIS = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const jourDe = t => { const d = new Date(t); return d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()]; };
const court = s => +s.slice(8) + '/' + +s.slice(5, 7);
const semaineDe = s => 'semaine du ' + jourDe(Date.parse(s)) + ' au ' + jourDe(Date.parse(s) + 6 * 864e5);
const CHIP = { sert: 'Sert', peu: 'Peu', jamais: 'Jamais', saison: 'Plus tard', recul: 'Trop tôt' };
const chip = k => `<span class="chip ${k}">${CHIP[k]}</span>`;
const ou = v => v === null ? '<i>pas mesuré</i>' : v;
/* petite courbe en barres ; un trou (null) reste vide */
function spark(vals) {
  const v = vals.slice(-8), m = Math.max(7, ...v.map(x => x || 0)), w = 64 / Math.max(v.length, 1);
  return `<svg class="spark" width="64" height="26" viewBox="0 0 64 26" aria-hidden="true">${v.map((x, i) => x === null ? '' :
    `<rect x="${(i * w).toFixed(1)}" y="${(26 - Math.max(x / m * 26, 1.5)).toFixed(1)}" width="${Math.max(w - 2, 2).toFixed(1)}" height="${Math.max(x / m * 26, 1.5).toFixed(1)}" rx="1" class="${i === v.length - 1 ? 'fort' : 'pale'}"/>`).join('')}</svg>`;
}
/* barres : [{t: étiquette, total, part}] ; part (foncée) est contenue dans total (claire) */
function barres(liste, titre, cote) {
  const m = Math.max(4, ...liste.map(b => Math.max(b.total || 0, b.part || 0)));
  const h = v => Math.round((v || 0) / m * 110);
  return `<div class="barres" role="img" aria-label="${esc(titre + ' : ' + liste.map(b => b.t + ' ' + (b.total === null ? 'pas mesuré' : b.total)).join(', '))}">${liste.map(b => {
    const haut = b.total === null ? '—' : cote && b.part !== null ? b.part + '/' + b.total : b.total;
    const corps = b.total === null ? '' : cote
      ? `<div class="duo"><div class="clair" style="height:${h(b.total)}px"></div><div class="fonce" style="height:${h(b.part)}px"></div></div>`
      : b.part === null ? `<div class="inconnu" style="height:${h(b.total)}px"></div>`
      : `<div class="clair" style="height:${h(b.total - Math.min(b.part || 0, b.total))}px"></div><div class="fonce" style="height:${h(Math.min(b.part || 0, b.total))}px"></div>`;
    return `<div class="col"><b>${haut}</b>${corps}<span>${b.t}</span></div>`;
  }).join('')}</div>`;
}
const cle = (c, t) => `<span><i class="pastille ${c}"></i>${t}</span>`;
const titre = (t, s = '') => `<div class="titre"><h2>${t}</h2><span>${s}</span></div>`;
const boite = (t, d, cls = '') => `<div class="boite ${cls}"><b>${t}</b><p>${d}</p></div>`;
const jauge = (n, v, sur, extra = '') => `<div class="jauge"><div><span>${n}</span><span>${extra} <b>${v} sur ${sur}</b></span></div><div class="fond"><div style="width:${sur ? Math.min(100, v / sur * 100) : 0}%"></div></div></div>`;
const plus = d => d > 0 ? `<small>+${d} en 4 sem.</small>` : '';

/* ---------- écrans ---------- */
function resume(T) {
  const o = T.ouverte;
  if (!o) return boite('Aucune semaine relevée', 'La première arrive une dizaine de jours après son début. L’onglet Équipage marche déjà.', 'gros') +
    (T.personnes.length ? titre('Déjà lisible', 'personnes') + T.personnes.slice(0, 3).map(p => jauge(p.n, p.v, T.equipiers)).join('') : '');
  const t = o.tendance, mot = t && { hausse: '↗ En hausse', baisse: '↘ En baisse', stable: '→ Stable' }[t.mot];
  const t0 = T.ouverte.v === 0 ? '<p class="note">Personne n’a ouvert l’appli cette semaine-là.</p>' : '';
  let h = `<div class="hero"><div class="chiffre"><b>${o.v}</b><span>${o.v > 1 ? 'téléphones ont' : 'téléphone a'} ouvert l’appli la ${semaineDe(T.sem)}</span></div>` +
    (T.recul && mot ? `<p><span class="tendance">${mot}</span> d’habitude ${t.bas === t.haut ? t.bas : t.bas + ' à ' + t.haut}</p>` : `<p>Pas assez de recul : ${T.semainesLues} semaine${T.semainesLues > 1 ? 's' : ''} sur 3 pour juger.</p>`) +
    (o.icone ? `<p class="note">Au plus ${o.v} : un iPhone peut compter deux fois.</p>` : '') + '</div>';
  h += t0 + `<div class="carte">${barres(T.barres.map(b => ({ t: court(b.s), total: b.v, part: b.revenus })), 'Téléphones par semaine')}<div class="legende">${cle('fonce', 'Revenus de la semaine d’avant')}${cle('clair', 'Les autres')}${T.barres.some(b => b.revenus === null) ? cle('inconnu', 'Pas mesuré') : ''}</div></div>`;
  h += titre('À faire', '3 au plus') + (T.faire.length ? T.faire.map(a => `<a class="faire" href="#${a.vers}"><i></i><span><b>${esc(a.t)}</b><small>${esc(a.d)}</small></span><em>›</em></a>`).join('') : `<p class="note">${T.recul ? 'Rien à changer sur ces chiffres.' : 'Pas assez de recul pour conseiller.'}</p>`);
  if (T.recul) h += titre('Ce qui sert', '4 usages') + T.groupes.map(g => `<a class="ligne" href="#fonctions"><span><b>${g.nom}</b><small>${g.detail}</small></span>${spark(g.points)}<span class="fin">${chip(g.classe)}<small>${g.v === null ? 'pas mesuré' : g.sur ? g.v + ' sur ' + g.sur : '0'}</small></span></a>`).join('') +
    '<p class="note">« Sur » : la fonction la plus utilisée du groupe, parmi les téléphones de la semaine.</p>';
  return h;
}
function fonctions(T) {
  if (!T.sem) return boite('Aucune semaine relevée', 'Les fonctions s’affichent au premier relevé.');
  const ligne = f => `<a class="ligne" href="#f-${f.g}"><span><b>${f.n}</b></span>${spark(f.points.map(p => p.v))}<span class="val">${ou(f.v)}</span><em>›</em></a>`;
  const why = { sert: 'la moitié des téléphones, souvent', peu: 'à rendre plus visible, ou à garder ainsi', jamais: 'aucun téléphone en 4 semaines', saison: 'attendu à l’approche du départ', recul: 'moins de 3 semaines mesurées' };
  return `<p class="note">Sur les 4 dernières semaines. Le chiffre est celui de la ${semaineDe(T.sem)}, en téléphones.</p>` +
    Object.keys(why).map(k => { const l = T.fonctions.filter(f => f.classe === k).sort((a, b) => (b.v || 0) - (a.v || 0));
      return l.length ? `<div class="sec">${chip(k)}<span>${why[k]}</span></div>` + l.map(ligne).join('') : ''; }).join('') +
    '<p class="note">Urgences et Sécurité ne sont pas comptées, exprès.</p>';
}
function detail(T, f) {
  const d = f.points.slice(-8);
  return `<a class="retour" href="#fonctions">‹ Fonctions</a><div class="titre"><h1>${f.n}</h1>${chip(f.classe)}</div>` +
    `<p><b class="grand">${ou(f.v)}</b>${f.v === null ? '' : ` téléphone${f.v > 1 ? 's' : ''}${f.sur ? ' sur ' + f.sur : ''}, ${semaineDe(T.sem)}`}</p>` +
    `<div class="carte">${barres(d.map(p => ({ t: court(p.s), total: p.v === null ? null : Math.max(p.sur, p.v), part: p.v })), f.n)}<div class="legende">${cle('fonce', esc(f.n))}${cle('clair', 'Toute l’appli')}</div></div>` +
    `<p><b>Utilisée ${f.present} semaine${f.present > 1 ? 's' : ''} sur ${f.mesurees} mesurée${f.mesurees > 1 ? 's' : ''}.</b></p>` +
    [['Ce qui est compté', f.compte], ['Autre explication possible', f.autre], ['Question à poser à l’équipage', '« ' + f.question + ' »']]
      .map(([t, x]) => `<div class="bloc"><small>${t}</small><p>${x}</p></div>`).join('');
}
function equipage(T) {
  if (!T.personnes.length) return boite('Rien à montrer', 'Aucun relevé de l’équipage pour le moment.');
  const o = T.ouverte, f = g => T.fonctions.find(x => x.g === g);
  let h = titre('Qui a participé', 'personnes, depuis le début') + '<div class="carte">' + T.personnes.map(p => jauge(p.n, p.v, T.equipiers, plus(p.delta))).join('') + '</div>' +
    '<p class="note">Toi à part. Sans trace ne veut pas dire absent : on peut lire sans rien écrire.</p>';
  if (o) {
    const pret = (n, v, d, sur) => `<div class="pret"><span><b>${n}</b><small>${d}</small></span><b class="val">${v === null ? '<i>pas mesuré</i>' : v + ' sur ' + sur}</b></div>`;
    h += titre('Prêts pour la mer ?', 'téléphones, ' + semaineDe(T.sem)) + pret('Passent par l’icône', o.icone, 'appli installée', o.v) + pret('Ouverte sans réseau', T.horsReseau ? T.horsReseau.v : null, 'au moins une fois', T.horsReseau ? T.horsReseau.sur : 0);
  }
  return h;
}
function jeu(T) {
  const j = T.jeu;
  if (!j || j.joue === null) return boite('Rien à montrer', 'Aucun relevé du jeu pour le moment.');
  let h = `<div class="hero"><div class="chiffre"><b>${j.joue}</b><span>équipier${j.joue > 1 ? 's' : ''} sur ${T.equipiers} ${j.joue > 1 ? 'ont' : 'a'} joué au quiz</span></div>` +
    (j.delta > 0 ? `<p><span class="tendance">+${j.delta} en 4 semaines</span></p>` : '') +
    `<p>${j.fini || 0} ${j.fini > 1 ? 'ont' : 'a'} fini une série${j.badges === null ? '' : ' · ' + j.badges + ' badge' + (j.badges > 1 ? 's gagnés' : ' gagné')}</p></div>`;
  if (j.semaines.length) h += titre('Chaque semaine', 'téléphones') + `<div class="carte">${barres(j.semaines.map(s => ({ t: court(s.s), total: s.commence, part: s.fini })), 'Séries commencées et finies', true)}<div class="legende">${cle('clair', 'Commencent une série')}${cle('fonce', 'En finissent une')}</div></div>`;
  h += titre('Les séries', 'personnes, depuis le début') + (j.series.length ? j.series.map(s => `<div class="serie"><div><b>${esc(s.nom)}</b>${s.joue >= 3 && s.fini * 2 < s.joue ? '<span class="chip jamais">Laissée en route</span>' : ''}</div>` +
    `<div class="fond"><div class="c" style="width:${Math.min(100, s.joue / Math.max(T.equipiers, 1) * 100)}%"></div><div class="f" style="width:${Math.min(100, s.fini / Math.max(T.equipiers, 1) * 100)}%"></div></div>` +
    `<small>${s.joue} ${s.joue > 1 ? 'jouent' : 'joue'} · ${s.fini} ${s.fini > 1 ? 'finissent' : 'finit'}${s.badges === null ? '' : ' · ' + s.badges + ' badge' + (s.badges > 1 ? 's' : '')}</small></div>`).join('') : '<p class="note">Aucune série jouée.</p>');
  if (j.jamais.length) h += boite(`${j.jamais.length} série${j.jamais.length > 1 ? 's' : ''} sur ${j.total} jamais ouverte${j.jamais.length > 1 ? 's' : ''}`, esc(j.jamais.map(s => s.nom).join(', ')));
  h += titre('Les plus ratées', 'dès 3 réponses') + (j.ratees === null ? '<p class="note">Pas encore mesuré : au premier relevé après la prochaine mise en production.</p>'
    : j.ratees.length ? j.ratees.map(q => `<div class="ligne"><span>${esc(q.q)}</span><span class="val">${q.r} sur ${q.n}</span></div>`).join('') : '<p class="note">Aucune pour le moment.</p>');
  h += titre('Les deux épreuves sans questions', 'badges') + (j.epreuves === null ? '<p class="note">Pas encore mesuré : au premier relevé après la prochaine mise en production.</p>'
    : '<div class="carte">' + j.epreuves.map(e => jauge(e.nom, e.v, T.equipiers)).join('') + '<p class="note">Seuls les badges se voient : un essai raté n’est pas mesuré.</p></div>');
  return h;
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
  const s = T.sem, w = s ? voyage.semaines[s] : {};
  /* geste récent : il se compare aux téléphones qui savent le compter (v2), pas à tous */
  T.horsReseau = Number.isInteger(w.hors_reseau) && w.v2 > 0 ? { v: w.hors_reseau, sur: w.v2 } : null;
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
