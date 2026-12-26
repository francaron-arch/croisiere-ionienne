/* Prépare le texte des règles Firestore à coller dans la console, à partir du modèle firestore.rules.
   Sommaire : 1. invitation tirée d'un lien, voyages du téléphone  2. empreinte d'une clé  3. règles complètes  4. retour arrière  5. texte court.
   Fonctions pures, partagées par la page (page.html), les tests unitaires et les tests sur émulateur :
   ce qui est essayé est donc ce qui sera collé. Aucun réseau. */
const REPERE = '@@EMPREINTES@@';

/* 1. Invitation contenue dans un texte collé : {cle, rec} (rec = lien de la recette), ou null.
   Strict exprès : une clé mal lue donnerait une fausse empreinte, et l'équipage serait coupé.
   Il faut l'adresse exacte d'une des deux applis ; ce qui est collé après le lien (point, parenthèse,
   tiret, soulignés d'un texte en italique) est ignoré : une clé finit par une lettre ou un chiffre. */
function lireLien(t) {
  const u = String(t || '').match(/https:\/\/francaron-arch\.github\.io\/(croisiere-ionienne(?:-recette)?)\/(?:index\.html)?#(\S+)/);
  const m = u && !/(?:^|&)v=/.test(u[2]) && u[2].match(/(?:^|&)k=([A-Za-z0-9](?:[A-Za-z0-9_-]*[A-Za-z0-9])?)(?=$|&|[-_*.,;:!?)\]}>»"”'’…]+$)/);
  return m ? { cle: m[1], rec: u[1].endsWith('-recette') } : null;
}

/* 1 bis. Voyages connus du téléphone, d'après la mémoire des deux applis (mem = {nom: valeur}).
   L'appli ne retient comme « actuel » que le dernier lien ouvert (ion27:k), mais garde une trace de
   chaque voyage rejoint : on les liste tous, pour ne pas en couper un sans le dire. */
function voyagesConnus(mem) {
  const L = [];
  for (const [pre, rec] of [['', false], ['rec:', true]]) {
    const vus = new Set(mem[pre + 'ion27:k'] ? [mem[pre + 'ion27:k']] : []);
    for (const n of Object.keys(mem)) for (const g of ['me', 'sk', 's']) {
      const p = pre + 'ion27:' + g + ':';
      if (n.startsWith(p) && n.length > p.length && n.slice(p.length) !== 'null') vus.add(n.slice(p.length));
    }
    for (const cle of vus) L.push({ cle, rec, actuel: cle === mem[pre + 'ion27:k'], moi: mem[pre + 'ion27:me:' + cle] || '', skipper: mem[pre + 'ion27:sk:' + cle] === '1',
      // clé d'essai (« test », « demo ») : devinable, la déclarer rouvrirait la porte
      courte: cle.length < 10 });
  }
  return L;
}

/* 2. SHA-256 en hexadécimal minuscule, comme dans les règles. Le préfixe de la recette est retiré. */
async function empreinte(cle) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(cle).replace(/^rec_/, '')));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

function decoupe(modele) {
  const p = modele.split(REPERE);
  if (p.length !== 2) throw new Error('modèle inattendu');
  return p;
}

/* 3. Règles complètes. Refuse une liste vide ou une empreinte abîmée : elles couperaient l'équipage. */
function remplir(modele, empreintes) {
  const L = [...new Set(empreintes)], [avant, apres] = decoupe(modele);
  if (!L.length || !L.every(e => /^[0-9a-f]{64}$/.test(e))) throw new Error('empreinte manquante ou abîmée');
  return court(sansAvis(avant) + L.map(e => "'" + e + "'").join(', ') + apres);
}

/* 4. Retour arrière : les mêmes règles, avec tous les voyages acceptés, comme avant ce changement. */
function ouvrir(modele) {
  const t = sansAvis(modele).replace(/return hashing\.sha256\([^\n]*@@EMPREINTES@@\];/, 'return true;');
  if (t.includes(REPERE) || !t.includes('return true;')) throw new Error('modèle inattendu');
  return court(t);
}

/* L'avis « ceci est un modèle » n'a plus de sens dans le texte prêt à coller. */
function sansAvis(t) { return t.replace(/\/\/\n\/\/ CE FICHIER EST UN MODÈLE[^\n]*\n(\/\/[^\n]*\n)*/, ''); }

/* 5. Texte court : le collage du téléphone s'arrête à 20 000 signes (constaté le 26/12/2026, Firebase refusait un texte
   coupé). On ôte les lignes de commentaire et les marges, rien d'autre : un « // » au milieu d'une ligne ferait échouer
   plutôt que de risquer d'abîmer une règle. Le titre reste, et la dernière ligne dit que tout est arrivé. */
const FIN = '// FIN DES RÈGLES', LIMITE = 19000;
function court(t) {
  const L = t.split('\n').map(l => l.trim()), code = L.filter(l => l && !l.startsWith('//'));
  if (code.some(l => l.includes('//') || l.includes('/*'))) throw new Error('commentaire en bout de ligne : le mettre sur sa propre ligne');
  const r = [L[0].startsWith('//') ? L[0] : '// RÈGLES DE SÉCURITÉ', ...code, FIN].join('\n');
  if (r.length > LIMITE) throw new Error('règles trop longues pour le collage du téléphone : ' + r.length);
  return r;
}

if (typeof module !== 'undefined') module.exports = { lireLien, voyagesConnus, empreinte, remplir, ouvrir, court, FIN, LIMITE };
