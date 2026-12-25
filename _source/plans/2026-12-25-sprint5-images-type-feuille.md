# Voir en grand, type d'escale, feuille de route (v2.4.0)

Demandé par François le 25/12/2026 : « On met tout » (sprint 5 : #110, #119, #90).

## But
Voir les photos en grand, ne plus confondre mouillage et port à la saisie d'une idée, et avoir sur papier la semaine et les urgences.

## Ce qui change
- #110 : toucher une photo du bateau, le plan, ou la grande photo d'une fiche ou d'une idée l'ouvre en plein écran (✕, ‹ ›, compteur, crédit ou « annonce SamBoat », pincement natif). Même habillage que le carnet. « Retour » et Échap la ferment sans rien perdre. Les vignettes du programme, de l'accueil et des listes gardent leur geste actuel ; le lien d'un crédit ouvre le lien.
- #119 : formulaire d'idée avec un seul choix de type (simple idée, nuit au mouillage, escale au port, bain et pause ; « base » reste réservée au programme du skipper). Le genre ne s'affiche que pour une simple idée. Le dessin (liste, fiche, carte) suit le type. Une ancienne idée « Mouillage » garde son genre tant qu'on n'en choisit pas un autre. Changer une idée déjà retenue ne change pas le programme, et l'écran le dit. Aucun champ nouveau, règles inchangées.
- #90 : bouton « Feuille de route » dans Infos › Départ, avec une invitation d'équipage seulement. Page à part à imprimer par le navigateur : la date du programme affiché, une ligne par jour (escales, nuit quand elle est prévue, milles, option longue si active), puis VHF et numéros publics d'urgence avec « à vérifier ». Ni photos, ni notes, ni horaires, ni prénoms, ni contacts privés, ni position, ni indicatif du bateau, ni prix. Rien d'autre que la feuille ne s'imprime, et l'adresse imprimée ne porte pas la clé. Deux pages A4 au plus.
- Code : nouveaux fichiers `ext/visionneuse.js` et `ext/feuille.js`, fonctions pures (lignes de la feuille, genre enregistré) dans `core.js`.

## Ce qui pourrait casser
- « Retour » d'Android et Échap (ordre des fenêtres), carnet plein écran, saisie d'idée en cours.
- Hors ligne : photo pas encore chargée (la fenêtre le dit). Visiteur : pas de feuille de route, aucune donnée privée.
- Cas tordus : ancienne idée de genre « Mouillage » modifiée ; passer d'escale à simple idée et retour ; programme modifié par le skipper ; petit écran.

## Tests
- Unitaires U140+ (lignes de la feuille, genres proposés), bout en bout E130+ (les trois tickets).
- À la main, sur téléphone : une vraie impression ou un PDF (adresse comprise), le pincement puis la fermeture, « Retour » Android.
