//~ « Ce qui sert » (#238) : les écrans, en texte HTML, communs à l'appli et à la page privée.
/* ---------- usage-vues.js : les écrans de « Ce qui sert » (#238) ----------
   Un seul nom, USV. Des fonctions qui reçoivent le tableau (usage-regles.js) et rendent du HTML. Tout texte venu
   de la base ou des contenus passe par esc(). Ni base, ni page : recollé dans l'appli et lu par page.js.
   Sommaire : petits dessins (barres) · Résumé · Fonctions et détail · Équipage · Jeux. */
const USV = (() => {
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
  const o = T.ouverte;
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
  if (!j || j.joue === null) return boite('Rien à montrer', 'Aucun relevé des jeux pour le moment.');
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
return { resume, fonctions, detail, equipage, jeu, boite, semaineDe, jourDe, esc };
})();
if (typeof module !== 'undefined') module.exports = USV;
