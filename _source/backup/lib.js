/* =====================================================================
   Sauvegarde : fonctions pures (testées par _source/tests/unit.js).
   Aucune donnée personnelle ne doit sortir de summary() : seulement des nombres.
   ===================================================================== */
const COLLECTIONS = ['crew', 'bring', 'shop', 'polls', 'exp', 'ideas', 'docs', 'news', 'conf', 'prog', 'days', 'envies', 'carnet', 'carnetp', 'boat', 'quiz', 'notes'];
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
module.exports = { COLLECTIONS, SKIPPER_ONLY, backupName, backupsToPurge, gapDays, summary, summaryAll, tripLines, restorePlan, connus, ecarts, copies, ouvrir };
