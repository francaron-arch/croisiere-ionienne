/* Prépare le texte des règles Firestore à coller dans la console, à partir du modèle firestore.rules.
   Sommaire : 1. clé tirée d'un lien  2. empreinte d'une clé  3. règles complètes  4. retour arrière.
   Fonctions pures, partagées par la page (page.html), les tests unitaires et les tests sur émulateur :
   ce qui est essayé est donc ce qui sera collé. Aucun réseau. */
const REPERE = '@@EMPREINTES@@';

/* 1. Clé du voyage dans un lien d'invitation (…#k=…), ou null. */
function cleDuLien(t) {
  const m = String(t || '').match(/[#&]k=([^&#\s]+)/);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch (_) { return null; }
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
  return sansAvis(avant) + L.map(e => "'" + e + "'").join(', ') + apres;
}

/* 4. Retour arrière : les mêmes règles, avec tous les voyages acceptés, comme avant ce changement. */
function ouvrir(modele) {
  const t = sansAvis(modele).replace(/return hashing\.sha256\([^\n]*@@EMPREINTES@@\];/, 'return true;');
  if (t.includes(REPERE) || !t.includes('return true;')) throw new Error('modèle inattendu');
  return t;
}

/* L'avis « ceci est un modèle » n'a plus de sens dans le texte prêt à coller. */
function sansAvis(t) { return t.replace(/\/\/\n\/\/ CE FICHIER EST UN MODÈLE[^\n]*\n(\/\/[^\n]*\n)*/, ''); }

if (typeof module !== 'undefined') module.exports = { cleDuLien, empreinte, remplir, ouvrir };
