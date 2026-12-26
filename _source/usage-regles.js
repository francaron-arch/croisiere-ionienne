//~ « Ce qui sert » (#238) : les calculs, partagés entre l'appli, la page privée et le robot du jeudi.
/* ---------- usage-regles.js : calculs purs de « Ce qui sert » (#238) ----------
   Un seul nom, USR. Pas de base, pas de fichier, pas de require : ce texte est recollé dans l'appli et lu
   tel quel par Node (robot du jeudi, page privée, tests). La sauvegarde (backup/lib.js) n'en dépend pas.
   Sommaire : totaux de l'équipe et des semaines · fonctions suivies et jugements · ce que l'écran reçoit du
   téléphone. « null » veut dire « pas mesuré » et ne s'affiche jamais comme 0. */
/* global module */
const USR = (() => {
const DAY = 864e5;
/* ---------- mesure d'usage (#179) ----------
   Des nombres seulement : combien de personnes ont fait quelque chose, jamais qui. Le skipper est compté à part. */
/* Lundi (UTC) de la semaine d'un instant, « 2026-12-21 » : le nom d'une semaine, sans piège de fin d'année. */
function lundi(t) { const d = new Date(t); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (d.getUTCDay() + 6) % 7)).toISOString().slice(0, 10); }
/* Équipiers du skipper : ceux reliés au propriétaire Google. La marque « sk » n'est jamais retirée d'une fiche : elle
   ne sert que si aucune n'est reliée (prénom choisi avant la connexion Google, constaté le 25/12). */
function skippers(crew, owner) {
  const ids = Object.keys(crew || {}).filter(id => String(crew[id].name || '').trim());
  const lies = owner ? ids.filter(id => Array.isArray(crew[id].uids) && crew[id].uids.includes(owner)) : [];
  return lies.length ? lies : ids.filter(id => crew[id].sk === true);
}
/* Épreuves sans questions : elles ne se voient que par leur badge. */
const EPREUVES = ['ordre', 'epeler'];
/* Ce que la base contient déjà, en nombre de personnes. series = { id : [clés des questions actuelles] }.
   Le 👍 posé d'office sur sa propre idée et les votes retirés (false, null) ne sont pas des gestes. */
function usageExistant(data, series, owner) {
  const D = c => Object.entries((data && data[c]) || {}).filter(([, d]) => d && typeof d === 'object');
  const crew = Object.fromEntries(D('crew')), sk = skippers(crew, owner), gens = Object.keys(crew).filter(id => String(crew[id].name || '').trim() && !sk.includes(id));
  const oui = (o, id) => !!o && o[id] != null && o[id] !== false, objet = o => (o && typeof o === 'object') ? o : {};
  /* premier choix de chaque question : « c » depuis la 2.27, « a » avant ; « m » : passages finis (#410) */
  const quiz = Object.fromEntries(D('quiz').map(([id, d]) => [id, { ...objet(d.a), ...objet(d.c) }])), passes = Object.fromEntries(D('quiz').map(([id, d]) => [id, Object.keys(objet(d.m))]));
  const passe = (id, s) => (passes[id] || []).some(k => k.startsWith(s + ':'));
  const rep = (id, s) => series[s].filter(q => (quiz[id] || {})[q] != null).length; // une question retirée depuis ne compte plus
  const noms = Object.keys(series || {}), finie = (id, s) => passe(id, s) || series[s].length > 0 && rep(id, s) === series[s].length;
  const gestes = {
    idee: id => D('ideas').some(([, i]) => i.by === id),
    vote_idee: id => D('ideas').some(([, i]) => i.by !== id && (oui(i.likes, id) || oui(i.nons, id))),
    envie_programme: id => D('envies').some(([e, d]) => e === id && ['s', 'r'].some(c => Array.isArray(d[c]) && d[c].length)),
    sondage: id => D('polls').some(([, p]) => oui(p.votes, id)),
    apporte: id => D('bring').some(([, b]) => b.who === id),
    carnet: id => [...D('carnetp'), ...D('carnet')].some(([, c]) => c.by === id),
    quiz_joue: id => noms.some(s => rep(id, s) > 0 || passe(id, s)),
    quiz_serie_finie: id => noms.some(s => finie(id, s)),
  };
  /* autres écrits signés : pas de chiffre à part, mais la personne a bien laissé une trace */
  const signe = id => ['polls', 'bring', 'docs'].some(c => D(c).some(([, d]) => d.by === id)) || Object.keys(quiz[id] || {}).length > 0 || (passes[id] || []).length > 0;
  const personnes = Object.fromEntries(Object.entries(gestes).map(([g, f]) => [g, gens.filter(f).length]));
  /* #238 : badges par série et épreuve, et réponses ratées par question. Les listes viennent du code, jamais de la
     base (un équipier peut y écrire n'importe quoi). Une question n'est donnée qu'à partir de 3 réponses : en
     dessous, on lirait la réponse de quelqu'un. */
  const badges = Object.fromEntries([...noms, ...EPREUVES].map(b => [b, gens.filter(id => Array.isArray(crew[id].badges) && crew[id].badges.includes(b)).length]).filter(([, v]) => v));
  const rate = Object.fromEntries(noms.flatMap(s => series[s]).map(q => {
    const r = gens.map(id => (quiz[id] || {})[q]).filter(v => v === 1 || v === 2 || (Number.isInteger(v) && v >= 100 && v <= 150));
    return [q, [r.filter(v => v < 100).length, r.length]];
  }).filter(([, [, n]]) => n >= 3));
  return { badges, rate, equipiers: gens.length, fiches_skipper: sk.length, personnes, sans_trace: gens.filter(id => !signe(id) && !Object.values(gestes).some(f => f(id))).length,
    quiz: Object.fromEntries(noms.map(s => [s, { joue: gens.filter(id => rep(id, s) > 0 || passe(id, s)).length, fini: gens.filter(id => finie(id, s)).length }]).filter(([, v]) => v.joue)) };
}
/* Les gestes que les règles acceptent : même liste que firestore.rules (vérifié par U133). On n'en retire jamais :
   un téléphone pas à jour serait refusé sans message. */
const GESTES = ['ouverte', 'icone', 'journee', 'escale', 'meteo', 'sac', 'idee', 'idee_ok', 'explorer', 'recherche', 'vote', 'apporte', 'resas', 'carnet', 'equipage', 'quiz', 'quiz_ok', 'annonce', 'position', 'lien', 'revenu', 'jours3', 'hors_reseau', 'v2', 'voyage', 'bateau', 'budget', 'rythme', 'eau', 'feuille', 'liste', 'gmaps', 'photo'];
/* Ceux de #276 (2.9) : absents d'une semaine où aucun d'eux n'est arrivé (« v2 » en tête), pour ne pas lire « 0 »
   là où rien n'était mesuré. */
const GESTES_V2 = GESTES.slice(GESTES.indexOf('revenu'));
/* Encore acceptés, plus relevés : ils n'aidaient à aucune décision. */
const NON_RELEVES = ['equipage', 'annonce', 'lien'];
/* Semaines à relever : docs = fiches de la base { lundi : totaux }, deja = semaines déjà relevées. Une semaine n'est
   relevée qu'après lundi + 10 jours, quand la base n'accepte plus rien pour elle. De la première semaine mesurée à la
   dernière close, sans trou : une semaine sans fiche vaut des zéros. On ne garde que des gestes connus et des entiers ; les noms présents dans une
   semaine sont ceux qui y étaient mesurés. */
function semainesCloses(docs, deja, now) {
  const vrai = s => /^20\d\d-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s)) && lundi(Date.parse(s)) === s, out = {};
  const debut = [...Object.keys(docs || {}), ...Object.keys(deja || {})].filter(vrai).sort()[0]; if (!debut) return out;
  for (let t = Date.parse(debut); t + 10 * DAY <= now; t += 7 * DAY) {
    const s = lundi(t), d = (docs || {})[s] || {}; if ((deja || {})[s]) continue;
    const n = g => Number.isInteger(d[g]) && d[g] > 0 ? d[g] : 0, v2 = GESTES_V2.some(n);
    out[s] = Object.fromEntries(GESTES.filter(g => !NON_RELEVES.includes(g) && (v2 || !GESTES_V2.includes(g))).map(g => [g, n(g)]));
  }
  return out;
}
/* g : geste compté ; n : nom ; gr : groupe ; saison : n'a de sens qu'à l'approche du départ ;
   compte / autre / question : textes du détail. */
const F = (g, n, gr, compte, autre, question, saison) => ({ g, n, gr, compte, autre, question, saison: !!saison });
const FONCTIONS = [
  F('journee', 'Page d’une journée', 'naviguer', 'La page d’un jour ouverte.', 'On la lit une fois, puis on la connaît.', 'Que cherches-tu dans la page d’un jour ?'),
  F('escale', 'Fiche d’une escale', 'naviguer', 'La fiche d’un lieu ouverte.', 'Les escales changent peu : on ne revient pas tous les jours.', 'Quelle escale te fait envie ?'),
  F('meteo', 'Météo', 'naviguer', 'La météo choisie ou une escale changée (pas celle affichée d’office).', 'Trop tôt : la météo ne sert qu’au dernier moment.', 'Où regardes-tu la météo ?', true),
  F('position', 'Ma position', 'naviguer', 'Le bouton Ma position touché.', 'Ne sert qu’à bord.', 'As-tu vu le bouton Ma position ?', true),
  F('feuille', 'Feuille de route', 'naviguer', 'La feuille de route ouverte.', 'On l’imprime juste avant de partir.', 'Te servirait-elle sur papier ?', true),
  F('explorer', 'Recherche d’idées', 'envie', 'La recherche d’idées ouverte.', 'On a déjà assez d’idées.', 'Cherches-tu des idées ailleurs ?'),
  F('idee_ok', 'Proposer une idée', 'envie', 'Une idée envoyée.', 'On attend d’avoir lu celles des autres.', 'Qu’est-ce qui te retient de proposer ?'),
  F('vote', 'Vote', 'envie', 'Un vote donné.', 'Rien de nouveau à voter.', 'Vois-tu les nouvelles idées ?'),
  F('quiz', 'Quiz', 'envie', 'Une série commencée.', 'Toutes les questions sont déjà trouvées.', 'Le quiz te tente-t-il ?'),
  F('sac', 'Mon sac', 'preparer', 'La rubrique Mon sac ouverte.', 'Le départ est loin : on fait son sac plus tard.', 'As-tu trouvé la liste Mon sac ?'),
  F('apporte', 'Qui apporte quoi', 'preparer', 'La liste de ce qu’on apporte ouverte.', 'Tout est déjà réparti.', 'Sais-tu ce que tu apportes ?'),
  F('resas', 'Résas', 'preparer', 'Un toucher dans les réservations (les lire sans toucher ne compte pas).', 'On les lit sans rien toucher.', 'As-tu les infos de ton vol ?'),
  F('bateau', 'Fiche du bateau', 'preparer', 'La rubrique Bateau choisie.', 'Lue une fois, puis plus.', 'Connais-tu le bateau ?'),
  F('budget', 'Budget', 'preparer', 'La rubrique Budget choisie.', 'Le budget est connu.', 'Le budget est-il clair ?'),
  F('rythme', 'Rythme', 'preparer', 'La rubrique Rythme choisie.', 'Lue une fois, puis plus.', 'Sais-tu comment se passe une journée ?'),
  F('eau', 'Eau à bord', 'preparer', 'La rubrique Eau choisie.', 'Le sujet viendra à bord.', 'Sais-tu combien d’eau on a ?', true),
  F('photo', 'Photo en grand', 'souvenirs', 'Une photo ouverte en grand, hors carnet.', 'Les vignettes suffisent.', 'Regardes-tu les photos ?'),
  F('carnet', 'Carnet', 'souvenirs', 'Le carnet ouvert.', 'Le carnet se remplit pendant la croisière.', 'Que mettrais-tu dans le carnet ?', true),
];
const GROUPES = [
  ['naviguer', 'Naviguer', 'journées, escales, météo'],
  ['envie', 'Donner envie', 'idées, votes, quiz'],
  ['preparer', 'Se préparer', 'sac, résas, budget'],
  ['souvenirs', 'Souvenirs', 'photos, carnet'],
];
const PERSONNES = [['vote_idee', 'Ont voté sur une idée'], ['sondage', 'Ont répondu à un sondage'], ['quiz_joue', 'Ont joué au quiz'],
  ['idee', 'Ont proposé une idée'], ['apporte', 'Apportent quelque chose'], ['envie_programme', 'Ont mis une envie au programme'],
  ['quiz_serie_finie', 'Ont fini une série du quiz'], ['carnet', 'Ont écrit au carnet']];

const nb = v => Number.isInteger(v) && v >= 0 ? v : null;
const vraiLundi = s => /^20\d\d-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s)) && lundi(Date.parse(s)) === s;

/* En hausse ou en baisse seulement pour un écart d'au moins 2 avec le plus haut (ou le plus bas) des 4 semaines
   d'avant : à 8 téléphones, 1 de plus ne veut rien dire. Il faut 3 semaines, celle qu'on lit comprise. */
function tendance(vals) {
  if (vals.length < 3) return null;
  const v = vals[vals.length - 1], avant = vals.slice(-5, -1), bas = Math.min(...avant), haut = Math.max(...avant);
  return { mot: v - haut >= 2 ? 'hausse' : bas - v >= 2 ? 'baisse' : 'stable', bas, haut };
}
/* Sur les 4 dernières semaines où la fonction était mesurée. points = [{v, sur}], sur = téléphones de la semaine.
   Sert : au moins la moitié des téléphones, 2 semaines sur 4. Jamais : 0 partout. Sinon peu. */
function classer(points) {
  const p = points.filter(x => x.v !== null && x.sur > 0).slice(-4);
  if (p.length < 3) return 'recul';
  if (p.every(x => x.v === 0)) return 'jamais';
  return p.filter(x => x.v >= Math.max(2, x.sur / 2)).length >= 2 ? 'sert' : 'peu';
}

/* voyage = une entrée de usage.json ; contenu = { depart (ms), series: [{id, nom, questions: {clé: texte}}], epreuves: [{id, nom}] } */
function tableau(voyage, contenu, maintenant) {
  const ex = Object.fromEntries(Object.entries((voyage && voyage.existant) || {}).filter(([s, d]) => vraiLundi(s) && d));
  const brut = Object.fromEntries(Object.entries((voyage && voyage.semaines) || {}).filter(([s, d]) => vraiLundi(s) && d));
  const datesEx = Object.keys(ex).sort(), dernier = datesEx.length ? ex[datesEx[datesEx.length - 1]] : null;
  /* sans compte skipper relié, l'appli ne compte personne : les zéros relevés ne veulent rien dire */
  const relie = s => { const e = ex[s] || dernier; return !e || e.proprietaire !== false; };
  /* une semaine avec des ouvertures prouve que le compte était relié alors ; sans « ouverte » lisible, elle ne se lit pas */
  const sems = Object.keys(brut).sort().filter(s => nb(brut[s].ouverte) !== null && (brut[s].ouverte > 0 || relie(s)));
  const val = (s, g) => nb(brut[s][g]);
  const ouv = s => val(s, 'ouverte') || 0;
  /* les gestes ajoutés depuis la 2.9 se comparent aux téléphones qui savent les compter (v2) */
  const sur = (s, g) => GESTES_V2.includes(g) ? val(s, 'v2') || 0 : ouv(s);
  const sem = sems[sems.length - 1] || null, /* la dernière peut être vide : on le dit */ joursAvantDepart = Math.ceil((contenu.depart - maintenant) / DAY);
  const semainesLues = sems.filter(s => ouv(s) > 0).length, recul = semainesLues >= 3;

  const fonctions = FONCTIONS.map(f => {
    const points = sems.map(s => ({ s, v: val(s, f.g), sur: sur(s, f.g) }));
    let classe = classer(points);
    const lues = points.filter(p => p.v !== null).slice(-4);
    /* « plus tard » seulement pour une fonction de saison restée à 0 : utilisée, elle se juge comme les autres */
    if (f.saison && joursAvantDepart > 30 && lues.length && lues.every(p => p.v === 0)) classe = 'saison';
    else if (!recul) classe = 'recul';
    const mesurees = points.filter(p => p.v !== null);
    return { ...f, points, classe, v: sem ? val(sem, f.g) : null, sur: sem ? sur(sem, f.g) : 0, mesurees: mesurees.length, present: mesurees.filter(p => p.v > 0).length };
  });
  const rang = { sert: 4, peu: 3, jamais: 2, saison: 1, recul: 0 };
  const groupes = GROUPES.map(([id, nom, detail]) => {
    const l = fonctions.filter(f => f.gr === id), tete = l.filter(f => f.v !== null).sort((a, b) => b.v - a.v)[0];
    return { id, nom, detail, classe: l.map(f => f.classe).sort((a, b) => rang[b] - rang[a])[0], v: tete ? tete.v : null, sur: tete ? tete.sur : 0,
      points: sems.map(s => Math.max(0, ...l.map(f => val(s, f.g) || 0))) };
  });

  /* revenus : la première semaine « v2 » est partielle, on ne la lit pas */
  const premiereV2 = sems.find(s => val(s, 'v2') > 0);
  const barres = sems.slice(-8).map(s => ({ s, v: ouv(s), revenus: s === premiereV2 ? null : val(s, 'revenu') }));
  const ouverte = sem ? { v: ouv(sem), icone: val(sem, 'icone'), tendance: tendance(sems.map(ouv).filter(v => v > 0)) } : null;

  const equipiers = dernier ? nb(dernier.equipiers) || 0 : 0;
  /* comparaison avec le relevé d'il y a 4 semaines au moins, s'il existe */
  const ancienne = datesEx.length ? datesEx.filter(s => Date.parse(datesEx[datesEx.length - 1]) - Date.parse(s) >= 28 * DAY).pop() : null;
  const delta = f => ancienne && f(dernier) !== null && f(ex[ancienne]) !== null ? f(dernier) - f(ex[ancienne]) : null;
  const pers = k => e => nb((e.personnes || {})[k]);
  const trace = e => nb(e.equipiers) !== null && nb(e.sans_trace) !== null ? e.equipiers - e.sans_trace : null;
  const personnes = dernier ? [['trace', 'Ont laissé une trace', trace], ...PERSONNES.map(([k, n]) => [k, n, pers(k)])]
    .map(([k, n, f]) => ({ k, n, v: f(dernier), delta: delta(f) })).filter(p => p.v !== null) : [];

  /* jeu : séries et questions prises dans les listes du code, jamais dans les clés venues de la base */
  const quiz = (dernier && dernier.quiz) || {}, badges = dernier && dernier.badges && typeof dernier.badges === 'object' ? dernier.badges : null;
  const series = contenu.series.map(s => ({ id: s.id, nom: s.nom, joue: nb((quiz[s.id] || {}).joue) || 0, fini: nb((quiz[s.id] || {}).fini) || 0, badges: badges ? nb(badges[s.id]) || 0 : null }));
  const textes = Object.assign({}, ...contenu.series.map(s => s.questions));
  const rate = dernier && dernier.rate && typeof dernier.rate === 'object' ? dernier.rate : null;
  const ratees = rate ? Object.keys(textes).map(k => ({ q: textes[k], r: nb((rate[k] || [])[0]), n: nb((rate[k] || [])[1]) }))
    .filter(x => x.r > 0 && x.n >= 3).sort((a, b) => b.r / b.n - a.r / a.n || b.n - a.n).slice(0, 3) : null;
  const jeu = dernier ? {
    joue: pers('quiz_joue')(dernier), delta: delta(pers('quiz_joue')), fini: pers('quiz_serie_finie')(dernier),
    badges: badges ? Object.values(badges).reduce((t, v) => t + (nb(v) || 0), 0) : null,
    semaines: sems.slice(-8).map(s => ({ s, commence: val(s, 'quiz'), fini: val(s, 'quiz_ok') })),
    series: series.filter(s => s.joue).sort((a, b) => b.joue - a.joue || b.fini - a.fini),
    jamais: series.filter(s => !s.joue), total: series.length, ratees,
    epreuves: badges ? contenu.epreuves.map(e => ({ nom: e.nom, v: nb(badges[e.id]) || 0 })) : null,
  } : null;

  /* trois choses à faire au plus, la plus utile avant le départ d'abord */
  const faire = [], f = g => fonctions.find(x => x.g === g);
  if (ouverte && recul && ouverte.icone !== null && ouverte.v - ouverte.icone >= 3)
    faire.push({ t: 'Faire installer l’icône', d: ouverte.icone + (ouverte.icone > 1 ? ' téléphones sur ' : ' téléphone sur ') + ouverte.v + (ouverte.icone > 1 ? ' passent' : ' passe') + ' par elle', vers: 'equipage' });
  if (dernier && nb(dernier.sans_trace) > 0)
    faire.push({ t: 'Relancer l’équipage', d: dernier.sans_trace + ' sur ' + equipiers + (dernier.sans_trace > 1 ? ' n’ont' : ' n’a') + ' encore rien écrit', vers: 'equipage' });
  const rech = sem ? val(sem, 'recherche') : null, expl = sem ? val(sem, 'explorer') : null;
  if (recul && rech >= 2 && expl !== null && rech * 2 >= expl)
    faire.push({ t: 'Revoir la recherche d’idées', d: 'Sans résultat pour ' + rech + ' téléphones sur ' + expl, vers: 'f-explorer' });
  const ecart = sems.slice(-4).filter(s => val(s, 'idee') - val(s, 'idee_ok') >= 2).length;
  if (recul && ecart >= 2) faire.push({ t: 'Simplifier « Proposer une idée »', d: 'Plus commencée qu’envoyée, ' + ecart + ' semaines sur 4', vers: 'f-idee_ok' });
  const dort = fonctions.find(x => x.classe === 'jamais');
  if (dort) faire.push({ t: 'Demander pour « ' + dort.n + ' »', d: 'Aucun téléphone en 4 semaines', vers: 'f-' + dort.g });

  const alertes = [];
  if (dernier && !relie(datesEx[datesEx.length - 1])) alertes.push(['Gestes non mesurés', 'Sans ton compte Google relié au voyage, l’appli ne compte personne.']);
  if (dernier && dernier.proprietaire !== null && nb(dernier.fiches_skipper) !== 1) alertes.push(['À vérifier : ' + (nb(dernier.fiches_skipper) || 0) + ' fiche' + (dernier.fiches_skipper > 1 ? 's' : '') + ' skipper', 'Il en faut une seule : sinon tu es compté, ou un équipier manque.']);
  /* date du relevé : écrite par le robot depuis #238 ; avant, seul le lundi de la semaine est connu */
  const releve = dernier ? (/^20\d\d-\d\d-\d\d$/.test(dernier.releve) ? dernier.releve : datesEx[datesEx.length - 1]) : null;

  /* geste récent : il se compare aux téléphones qui savent le compter (v2), pas à tous */
  const w = sem ? brut[sem] : {}, horsReseau = nb(w.hors_reseau) !== null && w.v2 > 0 ? { v: w.hors_reseau, sur: w.v2 } : null;
  return { horsReseau, sem, releve, releveExact: !!(dernier && dernier.releve), semainesLues, recul, ouverte, barres, fonctions, groupes,
    faire: faire.slice(0, 3), alertes, equipiers, personnes, jeu, f };
}

/* ---------- ce que l'appli fournit (le robot, lui, lit la base) ---------- */
/* Les 9 dossiers que les totaux de l'équipe lisent. */
const DOSSIERS = ['crew', 'ideas', 'envies', 'polls', 'bring', 'docs', 'carnet', 'carnetp', 'quiz'];
/* Listes de l'appli ([{id, …}]) vers la forme de la base ({id: fiche}), celle que lit usageExistant. */
function enFiches(listes) {
  return Object.fromEntries(DOSSIERS.map(c => [c, Object.fromEntries(((listes && listes[c]) || []).filter(d => d && d.id != null).map(d => [String(d.id), d]))]));
}
const QUIZ_CLES = series => Object.fromEntries(series.map(s => [s.id, Object.keys(s.questions)]));
/* Les lundis dont les totaux ne changeront plus (lundi + 10 jours), du plus ancien au plus récent, 26 au plus. */
function aLire(now) {
  const out = [];
  for (let t = Date.parse(lundi(now)); out.length < 26; t -= 7 * DAY) if (t + 10 * DAY <= now) out.unshift(lundi(t));
  return out;
}
/* lus = { lundi : fiche | null (la base confirme : aucune) | absent de l'objet (pas reçue) }. Rien n'est compté avant la
   première fiche trouvée, mais toute semaine sans réponse est signalée ; ensuite une semaine sans fiche vaut des zéros, et une semaine pas reçue manque. */
function semainesRecues(lus, now) {
  const dates = aLire(now), debut = dates.findIndex(s => lus && lus[s]);
  if (debut < 0) return { semaines: {}, manquent: dates.filter(s => !lus || lus[s] === undefined) };
  const depuis = dates.slice(debut), docs = {}; for (const s of depuis) if (lus[s]) docs[s] = lus[s];
  const manquent = dates.filter(s => lus[s] === undefined), tout = semainesCloses(docs, {}, now);
  return { semaines: Object.fromEntries(depuis.filter(s => tout[s] && !manquent.includes(s)).map(s => [s, tout[s]])), manquent };
}
/* Ce qui sort de la mémoire du téléphone : des entiers et des noms connus, rien d'autre. Les réponses ratées
   n'y sont jamais (la différence entre deux instantanés dirait qui a répondu quoi). */
function instantane(e) {
  if (!e || typeof e !== 'object') return null;
  const entiers = (o, noms) => Object.fromEntries(noms.filter(k => nb((o || {})[k]) !== null).map(k => [k, o[k]]));
  const q = e.quiz && typeof e.quiz === 'object' ? e.quiz : {}, b = e.badges && typeof e.badges === 'object' ? e.badges : {};
  return { ...entiers(e, ['equipiers', 'fiches_skipper', 'sans_trace']), personnes: entiers(e.personnes, PERSONNES.map(p => p[0]).concat('quiz_serie_finie')),
    quiz: Object.fromEntries(Object.keys(q).filter(k => /^\w{1,30}$/.test(k)).map(k => [k, entiers(q[k], ['joue', 'fini'])])),
    badges: entiers(b, Object.keys(b).filter(k => /^\w{1,30}$/.test(k))),
    proprietaire: typeof e.proprietaire === 'boolean' ? e.proprietaire : null };
}
/* Des instantanés d'avant : 26 semaines au plus, chacun relu. */
function instantanes(garde) {
  return Object.fromEntries(Object.keys(garde && typeof garde === 'object' ? garde : {}).filter(vraiLundi).sort().slice(-26)
    .map(s => [s, instantane(garde[s])]).filter(([, e]) => e));
}
/* Des semaines inventées, pour juger l'écran en recette et en démo seulement : jamais enregistrées. */
function exemple(now) {
  const base = { ouverte: 7, icone: 3, v2: 7, journee: 6, escale: 6, meteo: 2, sac: 3, idee: 3, idee_ok: 1, explorer: 4, recherche: 2, vote: 4, apporte: 3, carnet: 1, quiz: 4, quiz_ok: 2, revenu: 4, jours3: 2, hors_reseau: 1, voyage: 3, bateau: 2, photo: 2 };
  return Object.fromEntries(aLire(now).slice(-5).map((s, i) => [s, Object.fromEntries(GESTES.map(g => [g, Math.max(0, (base[g] || 0) - (i % 3 === 1 ? 1 : 0))]))]));
}
return { lundi, skippers, usageExistant, GESTES, GESTES_V2, NON_RELEVES, semainesCloses, FONCTIONS, GROUPES, tableau, classer, tendance,
  DOSSIERS, enFiches, QUIZ_CLES, aLire, semainesRecues, instantane, instantanes, exemple };
})();
if (typeof module !== 'undefined') module.exports = USR;
