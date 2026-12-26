/* =====================================================================
   Sauvegarde : fonctions pures (testées par _source/tests/unit.js).
   Aucune donnée personnelle ne doit sortir de summary() : seulement des nombres.
   ===================================================================== */
const COLLECTIONS = ['crew', 'bring', 'shop', 'polls', 'exp', 'ideas', 'docs', 'news', 'conf', 'prog', 'days', 'envies', 'carnet', 'carnetp', 'boat', 'quiz', 'notes'];
/* Dossiers que l'appli écrit et que la sauvegarde laisse exprès (#274, un test vérifie que rien d'autre ne manque) :
   retours et usage sont relevés par leurs robots et jamais relus par l'appli ; meta et skdev sont des droits (de « meta »,
   seul le propriétaire est gardé, à part, #308) ;
   pub et skippers sont hors du voyage, le téléphone du skipper les refait. */
const EXCLUS = ['retours', 'usage', 'meta', 'skdev', 'pub', 'skippers'];
const SKIPPER_ONLY = ['prog', 'days', 'news', 'carnet', 'boat', 'conf']; // écriture réservée au skipper (règles Firestore)
const DAY = 864e5, AVANT = /avant-restauration/;

/* Nom d'une copie, d'après sa date UTC : sauvegarde-2027-01-04 (suffixe -2, -3… si plusieurs le même jour). */
function backupName(date, existing = []) {
  const base = 'sauvegarde-' + new Date(date).toISOString().slice(0, 10);
  let n = base, i = 2; while (existing.includes(n)) n = base + '-' + i++;
  return n;
}
/* Copies d'après « gh release list ». Date = publishedAt : createdAt est celle du dernier commit du dépôt, la même
   pour toutes les copies tant que rien n'y est modifié ; la purge et l'alerte se tromperaient. */
function copies(releases) {
  return releases.filter(r => r.tagName.startsWith('sauvegarde-')).map(r => ({ name: r.tagName, at: Date.parse(r.publishedAt) }))
    .filter(c => c.at); // un brouillon (envoi interrompu) n'a pas de date : il fausserait le tri et rendrait l'alerte muette
}
/* Contenu d'une copie (.json.gz). Le message d'origine de JSON.parse cite un extrait, qui finirait dans le journal. */
function ouvrir(gz) {
  try { return JSON.parse(require('node:zlib').gunzipSync(gz)); } catch (_) { throw new Error('Copie illisible (fichier abîmé).'); }
}
/* Copies à supprimer : plus de 31 jours, mais on garde toujours les 4 plus récentes
   (jamais zéro copie, même après plusieurs semaines d'échec). list = [{name, at}] */
function backupsToPurge(list, now, { maxAgeDays = 31, keep = 4 } = {}) {
  // une copie d'avant restauration peut contenir l'erreur qu'on annule : elle ne compte pas parmi les gardées
  const sorted = list.slice().sort((a, b) => b.at - a.at), gardees = sorted.filter(b => !AVANT.test(b.name)).slice(0, keep);
  return sorted.filter(b => !gardees.includes(b) && now - b.at > maxAgeDays * DAY).map(b => b.name);
}
/* Trou dans les sauvegardes : la précédente a plus de maxDays jours (ou il n'y en a pas). */
function gapDays(tout, now) {
  const list = tout.filter(b => !AVANT.test(b.name || '')); // une restauration ne prouve pas que le passage du lundi marche
  if (!list.length) return null;
  return Math.floor((now - Math.max(...list.map(b => b.at))) / DAY);
}
/* Résumé pour le journal : nombre d'éléments par collection, rien d'autre. */
function summary(data) {
  const out = {}; let total = 0;
  for (const c of COLLECTIONS) { const n = Object.keys((data && data[c]) || {}).length; out[c] = n; total += n; }
  return { counts: out, total };
}
/* Même résumé pour toute la copie : total par collection sur tous les voyages, sans leurs clés. */
function summaryAll(trips) {
  const counts = Object.fromEntries(COLLECTIONS.map(c => [c, 0])); let total = 0;
  for (const data of Object.values(trips || {})) { const s = summary(data); total += s.total; for (const c of COLLECTIONS) counts[c] += s.counts[c]; }
  return { trips: Object.keys(trips || {}).length, counts, total };
}
/* Une ligne par voyage, pour reconnaître le vrai sans montrer sa clé : nombre d'équipiers,
   d'éléments et date du dernier ajout. Les plus fournis en premier. */
function tripLines(trips) {
  return Object.values(trips || {}).map(data => {
    let at = 0; for (const c of COLLECTIONS) for (const d of Object.values((data && data[c]) || {})) if (typeof d.at === 'number' && d.at > at && d.at < 4e12) at = d.at;
    return { crew: Object.keys((data && data.crew) || {}).length, total: summary(data).total, at };
  }).sort((a, b) => b.crew - a.crew || b.total - a.total).map((t, i) => '  voyage ' + (i + 1) + ' : ' + t.crew + ' équipiers, ' + t.total + ' éléments, dernier ajout ' + (t.at ? new Date(t.at).toISOString().slice(0, 10) : 'inconnu'));
}
/* Plan de restauration d'une collection : documents à écrire et à supprimer. */
function restorePlan(current, saved) {
  const cur = current || {}, sav = saved || {};
  return { write: Object.keys(sav).sort(), del: Object.keys(cur).filter(id => !(id in sav)).sort() };
}
/* ---------- lien visiteur (conf/pub, #274) ----------
   Une restauration ne rouvre ni ne ferme un lien : ce que la base dit aujourd'hui reste. Si elle n'a plus
   la fiche (base perdue), on ne sait pas si le lien a été coupé depuis la copie : il revient coupé. */
const coupe = d => ({ vk: null, off: true, ...(typeof d.at === 'number' ? { at: d.at } : {}) });
/* Plan pour le dossier « conf ». docs : ce qui s'écrit ; perdu : la base n'a plus la fiche du lien, les vues
   en ligne du voyage sont alors à supprimer (ancien : la clé connue de la copie, sinon null). */
function planConf(current, saved) {
  const cur = current || {}, sav = saved || {}, plan = restorePlan(cur, sav), perdu = !cur.pub;
  const docs = perdu && sav.pub ? { ...sav, pub: coupe(sav.pub) } : sav;
  if (!perdu) { plan.write = plan.write.filter(id => id !== 'pub'); plan.del = plan.del.filter(id => id !== 'pub'); }
  const vk = sav.pub && sav.pub.vk;
  return { ...plan, docs, perdu, ancien: typeof vk === 'string' && /^[\w-]{1,128}$/.test(vk) ? vk : null };
}
/* ---------- rôle skipper (meta/owner, #308) ----------
   La copie garde, par voyage, le compte Google propriétaire (« proprietaire », "" s'il n'y en a pas) et le projet
   Firebase d'où il vient. Une restauration complète le remet seulement là où la base n'en a plus : jamais d'écrasement,
   et jamais dans un autre projet, où cet identifiant ne désignerait personne et bloquerait le skipper pour de bon. */
const uidOk = u => typeof u === 'string' && /^[\w-]{1,128}$/.test(u);
/* actuel : propriétaire dans la base ("" si aucun) ; copie : champ du voyage dans la copie (absent = copie ancienne). */
function planRole(actuel, copie, memeProjet) {
  if (copie === undefined) return actuel ? 'garde' : 'ancienne'; // rôle en place : rien à dire
  if (!uidOk(copie)) return 'sans';
  if (actuel) return actuel === copie ? 'deja' : 'autre';
  return memeProjet ? 'ecrire' : 'projet';
}
/* Répétition : combien de voyages avaient un propriétaire, combien le retrouvent. connu : faux pour une copie ancienne. */
function rolesRendus(a, b) {
  const avec = Object.entries(a || {}).filter(([, t]) => t && uidOk(t.proprietaire));
  return { connu: Object.values(a || {}).some(t => t && t.proprietaire !== undefined), attendus: avec.length,
    rendus: avec.filter(([k, t]) => ((b || {})[k] || {}).proprietaire === t.proprietaire).length };
}
/* Lignes du journal d'une restauration : des nombres seulement. La marche à suivre vient en dernier, pour être lue. */
function journalRole(n, complet) {
  const v = x => x + ' voyage(s)', out = [];
  if (n.ecrire) out.push('Rôle skipper : remis (' + v(n.ecrire) + ').');
  if (n.deja) out.push('Rôle skipper : déjà en place (' + v(n.deja) + ').');
  if (n.sans) out.push('Rôle skipper : aucun dans la copie (' + v(n.sans) + ').');
  if (n.ancienne) out.push('Rôle skipper : la copie ne le garde pas, elle est trop ancienne (' + v(n.ancienne) + ') : le reprendre dans l\'appli.');
  if (n.projet) out.push('Rôle skipper : NON remis, la copie vient d\'un autre projet (' + v(n.projet) + ') : le reprendre dans l\'appli.');
  if (!complet && n.ecrire0) out.push('Rôle skipper : NON remis, restauration par parties (' + v(n.ecrire0) + ') : relancer avec parties=tout, ou le reprendre dans l\'appli.');
  if (n.abimee) out.push('ATTENTION : la fiche du skipper est illisible (' + v(n.abimee) + ') : dans la console Firebase, supprimer meta/owner, puis relancer « Restaurer » avec parties=tout et la même copie (ce qui a été saisi depuis serait effacé).');
  if (n.autre) out.push('ATTENTION : un autre compte tient le rôle skipper (' + v(n.autre) + '). Si ce n\'est pas voulu : dans la console Firebase, supprimer la fiche meta/owner du voyage, puis relancer aussitôt « Restaurer » avec parties=tout et la même copie (ce qui a été saisi depuis la copie serait effacé).');
  return out;
}
/* Ce qu'une restauration sur une base vide doit redonner : la copie, liens visiteur coupés (répétition). */
const attendu = trips => Object.fromEntries(Object.entries(trips || {}).map(([k, t]) =>
  [k, t && t.conf && t.conf.pub ? { ...t, conf: { ...t.conf, pub: coupe(t.conf.pub) } } : t]));
/* Nombre de voyages avec un lien visiteur actif : contrôle de la répétition, qui ne dépend pas de « attendu ». */
const liensActifs = trips => Object.values(trips || {}).filter(t => { const p = t && t.conf && t.conf.pub; return !!(p && p.vk && !p.off); }).length;
/* Dossiers à restaurer (#114) : une copie faite avant la création d'un dossier (le quiz par exemple) ne le connaît pas.
   Elle ne dit rien de son contenu : on n'y touche pas. Un dossier présent mais vide, lui, est bien vidé. */
const connus = (saved, cols) => cols.filter(c => saved && Object.prototype.hasOwnProperty.call(saved, c));
/* Différences entre deux copies, par collection : nombre d'éléments absents, en trop ou changés. Jamais de clé ni de
   contenu, le résultat va dans un journal. L'ordre des champs ne compte pas : Firestore ne le garde pas. */
function ecarts(a, b) {
  const range = v => Array.isArray(v) ? v.map(range) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, range(v[k])])) : v;
  const out = {};
  for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) for (const c of COLLECTIONS) {
    const x = ((a || {})[k] || {})[c] || {}, y = ((b || {})[k] || {})[c] || {};
    for (const id of new Set([...Object.keys(x), ...Object.keys(y)])) if (JSON.stringify(range(x[id])) !== JSON.stringify(range(y[id]))) out[c] = (out[c] || 0) + 1;
  }
  return out;
}
/* ---------- mesure d'usage (#179) ----------
   Des nombres seulement : combien de personnes ont fait quelque chose, jamais qui. Le skipper est compté à part. */
/* Lundi (UTC) de la semaine d'un instant, « 2026-12-21 » : le nom d'une semaine, sans piège de fin d'année. */
function lundi(t) { const d = new Date(t); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (d.getUTCDay() + 6) % 7)).toISOString().slice(0, 10); }
/* Repère d'un voyage dans le fichier des totaux : on ne peut en retrouver ni la clé, ni l'empreinte des règles. */
function repere(k) { return require('node:crypto').createHash('sha256').update('usage:' + k).digest('hex').slice(0, 8); }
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
  const oui = (o, id) => !!o && o[id] != null && o[id] !== false, quiz = Object.fromEntries(D('quiz').map(([id, d]) => [id, (d.a && typeof d.a === 'object') ? d.a : {}]));
  const rep = (id, s) => series[s].filter(q => (quiz[id] || {})[q] != null).length; // une question retirée depuis ne compte plus
  const noms = Object.keys(series || {}), finie = (id, s) => series[s].length > 0 && rep(id, s) === series[s].length;
  const gestes = {
    idee: id => D('ideas').some(([, i]) => i.by === id),
    vote_idee: id => D('ideas').some(([, i]) => i.by !== id && (oui(i.likes, id) || oui(i.nons, id))),
    envie_programme: id => D('envies').some(([e, d]) => e === id && ['s', 'r'].some(c => Array.isArray(d[c]) && d[c].length)),
    sondage: id => D('polls').some(([, p]) => oui(p.votes, id)),
    apporte: id => D('bring').some(([, b]) => b.who === id),
    carnet: id => [...D('carnetp'), ...D('carnet')].some(([, c]) => c.by === id),
    quiz_joue: id => noms.some(s => rep(id, s) > 0),
    quiz_serie_finie: id => noms.some(s => finie(id, s)),
  };
  /* autres écrits signés : pas de chiffre à part, mais la personne a bien laissé une trace */
  const signe = id => ['polls', 'bring', 'docs'].some(c => D(c).some(([, d]) => d.by === id)) || Object.keys(quiz[id] || {}).length > 0;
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
    quiz: Object.fromEntries(noms.map(s => [s, { joue: gens.filter(id => rep(id, s) > 0).length, fini: gens.filter(id => finie(id, s)).length }]).filter(([, v]) => v.joue)) };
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
/* Écritures d'une restauration, en lots que Firestore accepte : 400 opérations au plus (limite 500) et
   environ 8 Mo (limite 10), sinon une centaine de photos fait refuser tout le lot (#323). */
const LOT_OPS = 400, LOT_OCTETS = 8e6;
function lots(ops, poids) {
  const out = []; let lot = [], p = 0;
  for (const op of ops) {
    const n = poids(op);
    if (lot.length && (lot.length >= LOT_OPS || p + n > LOT_OCTETS)) { out.push(lot); lot = []; p = 0; }
    lot.push(op); p += n;
  }
  if (lot.length) out.push(lot);
  return out;
}
module.exports = { planRole, rolesRendus, journalRole, lots, EXCLUS, planConf, attendu, liensActifs, COLLECTIONS, SKIPPER_ONLY, backupName, backupsToPurge, gapDays, summary, summaryAll, tripLines, restorePlan, connus, ecarts, copies, ouvrir, lundi, repere, skippers, usageExistant, GESTES, GESTES_V2, NON_RELEVES, semainesCloses };
