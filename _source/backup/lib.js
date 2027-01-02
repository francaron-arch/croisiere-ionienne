/* =====================================================================
   Sauvegarde : fonctions pures (testées par _source/tests/unit.js).
   Aucune donnée personnelle ne doit sortir de summary() : seulement des nombres.
   ===================================================================== */
const COLLECTIONS = ['crew', 'bring', 'shop', 'polls', 'exp', 'ideas', 'docs', 'news', 'conf', 'prog', 'days', 'envies', 'carnet', 'carnetp', 'boat', 'quiz', 'notes', 'photos', 'voyage', 'manoeuvres'];
/* Dossiers que l'appli écrit et que la sauvegarde laisse exprès (#274, un test vérifie que rien d'autre ne manque) :
   retours et usage sont relevés par leurs robots ; meta et skdev sont des droits (de « meta »,
   seul le propriétaire est gardé, à part, #308) ;
   pub et skippers sont hors du voyage, le téléphone du skipper les refait. */
const EXCLUS = ['retours', 'usage', 'meta', 'skdev', 'pub', 'skippers'];
const SKIPPER_ONLY = ['prog', 'days', 'news', 'carnet', 'boat', 'conf', 'voyage', 'photos']; // écriture réservée au skipper (« voyage » : à fermer dans les règles avant que l'appli l'écrive, #32)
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
function ouvrir(gz, revivre) { // revivre : rend les dates Firestore (fire.mjs), pour réécrire
  try { return JSON.parse(require('node:zlib').gunzipSync(gz), revivre); } catch (_) { throw new Error('Copie illisible (fichier abîmé).'); }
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
  return Object.entries(trips || {}).map(([k, data]) => {
    let at = 0; for (const c of COLLECTIONS) for (const d of Object.values((data && data[c]) || {})) if (typeof d.at === 'number' && d.at > at && d.at < 4e12) at = d.at;
    return { rep: repere(k), crew: Object.keys((data && data.crew) || {}).length, total: summary(data).total, at };
  }).sort((a, b) => b.crew - a.crew || b.total - a.total).map((t, i) => '  voyage ' + (i + 1) + ' (repère ' + t.rep + ') : ' + t.crew + ' équipiers, ' + t.total + ' éléments, dernier ajout ' + (t.at ? new Date(t.at).toISOString().slice(0, 10) : 'inconnu'));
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
const range = v => Array.isArray(v) ? v.map(range) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, range(v[k])])) : v;
function ecarts(a, b) {
  const out = {};
  for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) for (const c of COLLECTIONS) {
    const x = ((a || {})[k] || {})[c] || {}, y = ((b || {})[k] || {})[c] || {};
    for (const id of new Set([...Object.keys(x), ...Object.keys(y)])) if (JSON.stringify(range(x[id])) !== JSON.stringify(range(y[id]))) out[c] = (out[c] || 0) + 1;
  }
  return out;
}
/* Repère d'un voyage dans le fichier des totaux : on ne peut en retrouver ni la clé, ni l'empreinte des règles. */
function repere(k) { return require('node:crypto').createHash('sha256').update('usage:' + k).digest('hex').slice(0, 8); }
/* Un seul voyage de la copie, désigné par son repère (#441) : le reste de la copie n'existe plus pour la restauration, petits
   dossiers de la racine compris. Rend null si le repère ne désigne pas exactement un voyage. */
function unVoyage(trips, racine, rep) {
  const K = Object.keys(trips || {}).filter(k => repere(k) === rep); if (K.length !== 1) return null;
  const sha = t => require('node:crypto').createHash('sha256').update(t).digest('hex'), id = { histoire: sha(K[0]), declares: sha(K[0].replace(/^rec_/, '')) }, out = {};
  for (const c of RACINE) { const d = ((racine || {})[c] || {})[id[c]]; if (d) out[c] = { [id[c]]: d }; }
  return { trips: { [K[0]]: trips[K[0]] }, racine: out };
}
/* Écritures d'une restauration, en lots que Firestore accepte : 400 opérations au plus (limite 500) et
   environ 8 Mo (limite 10), sinon une centaine de photos fait refuser tout le lot (#323). */
const LOT_OPS = 400, LOT_OCTETS = 3e6; // le faux Firebase de la répétition se bloque sans un mot au-delà de 4 Mo (#408)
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
/* ---------- voyages passés (voyages/<id>, #408) ----------
   Rangés hors de trips/, dans un fichier à part de la copie (voyages.json.gz), une ligne par document : les photos
   de tous les voyages ne tiendraient pas dans un seul texte. Une restauration ne redonne jamais un accès : seuls les
   dossiers de VOY_CONTENU sont remis. Tout autre dossier est copié, compté, mais jamais remis (un nom nouveau ou
   changé reste donc fermé tant qu'on ne l'a pas ajouté ici). */
const VOY_CONTENU = ['jours', 'lieux', 'traces', 'equipage', 'textes', 'photos', 'grandes', 'ajouts', 'retraits', 'prive'];
/* La clé des albums (#512) ne sort jamais de la base : une copie ne doit pas ouvrir les liens qu'elle contient. Ni les
   demandes de lecture (#535) : des adresses en attente d'une réponse. */
const voyACopier = v => Object.fromEntries(Object.entries(v).filter(([c]) => c !== 'cle' && c !== 'demandes'));
/* Petits dossiers à la racine : histoire (voyage fermé à son lien) et declares (voyages à venir acceptés par les règles), rangés par empreinte ; createurs (qui peut créer un voyage, 4.0), par compte.
   Le dossier « acces » de la racine (qui voit quoi) n'est ni copié ni remis. */
const RACINE = ['histoire', 'declares', 'createurs'];
const VOY_RETIRABLE = ['photos', 'grandes', 'ajouts']; // une marque « retraits » du même identifiant les tient à l'écart
const VOY_FICHE = '_fiche'; // la fiche du voyage lui-même, rangée comme un dossier d'un seul document
/* Repère d'un voyage dans les journaux : ni son titre, ni son identifiant, qu'on ne peut pas retrouver. */
const repereVoyage = id => require('node:crypto').createHash('sha256').update('voyage:' + id).digest('hex').slice(0, 8);
/* Plan pour un voyage. actuel, copie : { dossier: { id: document } }. L'état d'aujourd'hui l'emporte sur la copie :
   - une photo ou un ajout retiré (marque du même identifiant dans « retraits », aujourd'hui ou dans la copie) reste comme
     aujourd'hui : ni remis, ni réaffiché, même après une base perdue ;
   - une photo cachée, ou refermée par le skipper, le reste ;
   - les ajouts de l'équipage ne sont ni effacés ni remplacés, les marques de retrait non plus ;
   - le propriétaire en place ne change pas, un voyage retiré par le skipper reste retiré. Base sans ce voyage : tout est remis, sauf les accès. */
function planVoyage(actuel, copie) {
  const act = actuel || {}, connu = !!Object.keys(act[VOY_FICHE] || {}).length, ici = { ...(copie || {}).retraits, ...act.retraits }, out = {};
  let retenus = 0, fermes = 0;
  for (const c of Object.keys(copie || {})) if (c !== VOY_FICHE && !VOY_CONTENU.includes(c)) fermes += Object.keys(copie[c]).length;
  for (const c of [...VOY_CONTENU, VOY_FICHE]) { // la fiche en dernier : tant qu'elle manque, le voyage n'existe pas pour l'appli
    if (!copie || !copie[c]) continue; // dossier inconnu de la copie : on n'y touche pas
    const cur = act[c] || {}, docs = { ...copie[c] }, plan = restorePlan(cur, docs);
    if (VOY_RETIRABLE.includes(c)) { const n = plan.write.length; plan.write = plan.write.filter(id => !(id in ici)); plan.del = plan.del.filter(id => !(id in ici)); retenus += n - plan.write.length; }
    // cachée ou refermée depuis la copie : elle le reste, même remise
    if (VOY_RETIRABLE.includes(c)) for (const id of plan.write) { const x = cur[id]; if (!x) continue;
      if (x.cachee === true) for (const k of ['cachee', 'cacheePar', 'cacheeAt']) { docs[id] = { ...docs[id], [k]: x[k] }; if (x[k] === undefined) delete docs[id][k]; }
      if (x.ouverte === false) docs[id] = { ...docs[id], ouverte: false }; }
    // une photo ajoutée dans l'appli depuis la copie n'est dans aucun fichier d'import : jamais supprimée, ni sa grande image
    if (c === 'photos' || c === 'grandes') { const neuves = (act.photos) || {}; plan.del = plan.del.filter(id => !(neuves[id] && neuves[id].ajoutee === true)); }
    if (c === 'ajouts' || c === 'retraits') { plan.del = []; plan.write = connu && c === 'retraits' ? [] : plan.write.filter(id => !(id in cur)); }
    if (c === VOY_FICHE) { plan.del = []; for (const id of plan.write) if (cur[id]) {
      docs[id] = { ...docs[id] }; for (const x of ['proprio', 'uid', 'p']) if (uidOk(cur[id][x])) docs[id][x] = cur[id][x];
      if (/^retir/.test(cur[id].etat)) docs[id].etat = cur[id].etat; } }
    out[c] = { docs, write: plan.write, del: plan.del };
  }
  return { dossiers: out, connu, retenus, fermes };
}
/* Lignes du journal : repère et nombres seulement. */
const ligneVoyage = (id, v) => { const n = c => Object.keys((v || {})[c] || {}).length;
  return '  voyage passé ' + repereVoyage(id) + ' : ' + n('jours') + ' jours, ' + n('lieux') + ' lieux, ' + n('photos') + ' photos, ' + n('ajouts') + ' ajouts'; };
/* ---------- nouveaux inscrits (#636, equipiers.mjs) ----------
   Le skipper est prévenu par une fiche GitHub du dépôt privé : le prénom seul, jamais l'adresse. */
/* Le prénom vient d'un inconnu : lettres, espaces, apostrophes et traits d'union seulement, pour qu'il ne puisse
   ni nommer quelqu'un, ni poser un lien, ni mettre en forme le message. */
const prenomSur = n => Array.from((typeof n === 'string' ? n : '').replace(/\S+@\S+\.\S+/g, ' ') /* une adresse saisie comme prénom ne sort pas */
  .replace(/[^\p{L}\p{M} '’-]/gu, ' ').replace(/\s+/g, ' ').trim()).slice(0, 24).join('');
/* Empreinte d'un inscrit (croisière et adresse) : c'est tout ce que le fichier d'état garde. */
const marqueInscrit = (k, a) => require('node:crypto').createHash('sha256').update(k + '\n' + a).digest('hex').slice(0, 24);
/* fiches : [{k, a, n, at}] ; vus : empreintes déjà annoncées. Un prénom arrive quelques instants après l'inscription :
   sans lui, on attend le passage suivant pendant un quart d'heure. Les partis restent connus. */
function inscritsNeufs(fiches, vus, now) {
  const connus = new Set(vus), neufs = [];
  for (const f of fiches || []) {
    if (!f || typeof f.a !== 'string' || !f.a) continue;
    const m = marqueInscrit(f.k, f.a), n = prenomSur(f.n);
    if (connus.has(m) || (!n && now - f.at < 9e5)) continue;
    connus.add(m); neufs.push(n);
  }
  return { neufs, vus: [...connus] };
}
/* Titre du mail : qui, puis quoi. Le prénom d'abord, car GitHub met déjà le nom du dépôt devant et un téléphone coupe la suite. */
const titreInscrits = noms => { const n = noms.length, qui = n > 4 ? noms[0] + ' et ' + (n - 1) + ' autres' : n > 1 ? noms.slice(0, -1).join(', ') + ' et ' + noms[n - 1] : noms[0];
  return qui[0].toUpperCase() + qui.slice(1) + (n > 1 ? ' viennent' : ' vient') + ' de s’inscrire sur Kairos'; };
/* La fiche à créer, ou null. premier : premier passage, qui sert aussi à vérifier que les mails arrivent. */
function motInscrits(neufs, premier, qui) {
  if (!premier && !neufs.length) return null;
  const noms = neufs.map(n => n || 'quelqu’un sans prénom'), s = noms.length > 1 ? 's' : '';
  const titre = premier ? 'Le robot des inscrits veille' : titreInscrits(noms);
  const dit = premier ? 'Premier passage : ' + (noms.length ? noms.length + ' personne' + s + ' déjà inscrite' + s + ' (' + noms.join(', ') + ')' : 'personne d’inscrit pour l’instant') + '.\nSi ce message t’arrive par mail, tout marche.'
    : noms.join(', ') + (noms.length > 1 ? ' se sont inscrits' : ' s’est inscrit') + ' avec Google.';
  return { title: titre.slice(0, 200), body: '@' + qui + '\n\n' + dit + '\n\nPour voir qui c’est : appli › Skipper › Qui a accès. Une personne inconnue : « Retirer ».\n' };
}
module.exports = { prenomSur, marqueInscrit, inscritsNeufs, motInscrits, voyACopier, unVoyage, RACINE, VOY_RETIRABLE, range, VOY_CONTENU, VOY_FICHE, repereVoyage, planVoyage, ligneVoyage, planRole, rolesRendus, journalRole, lots, EXCLUS, planConf, attendu, liensActifs, COLLECTIONS, SKIPPER_ONLY, backupName, backupsToPurge, gapDays, summary, summaryAll, tripLines, restorePlan, connus, ecarts, copies, ouvrir, repere };
