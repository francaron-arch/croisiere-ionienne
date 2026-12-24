# Écriture réservée aux voyages déclarés (règles, sans version)

Demandé par François le 23/12/2026 : « Ok pour la 1 » (ticket #74).

## But
Empêcher un inconnu de remplir la base avec des voyages inventés et d'épuiser le quota gratuit. Pour l'équipage, rien ne change.

## Ce qui change
- `firestore.rules` : toute écriture sous un voyage demande que l'empreinte (SHA-256) de sa clé soit dans la liste. La recette (`rec_<clé>`) suit la même empreinte.
- Le fichier devient un modèle ; la page `_source/scripts/regles/` met les empreintes sur le téléphone du skipper et copie le texte complet. Clé jamais affichée ni envoyée.
- Appli : aucun changement, donc pas de nouvelle version.

## Ce qui pourrait casser
- Mauvaise empreinte : l'équipage lit mais n'écrit plus, et un ajout refusé est perdu. D'où une page qui lit la clé dans la mémoire de la vraie appli, et un bouton « règles d'avant ».
- Équipier resté sur un ancien lien : son voyage n'est plus accepté. À vérifier avant de publier (la sauvegarde compte 2 voyages).
- Recette ouverte sans invitation sur un autre téléphone : ajouts refusés, avec le message d'échec.
- Anciennes versions, hors ligne, visiteur, sauvegarde : mêmes chemins, essayés.

## Tests
- U41, U42, R3, B5 ; B1, B3, B4 rejoués avec les règles remplies.
- Versions 1.14.3, 1.20.4 et 1.23.0 sur émulateur, avec le texte sorti de la page.

## Bilan (après la publication)
Règles publiées par François le 24/12/2026. Ajouts essayés par lui dans la recette et dans la vraie appli (1.23.2) : enregistrés. Page retirée du dépôt recette ensuite.
Écart avec le plan : la page prenait la ponctuation collée au lien pour la clé, et oubliait un voyage ouvert auparavant ; trouvé par les relectures avant publication, tests U41, U43 et R3 ajoutés. Non essayé : un ajout depuis le téléphone d'un équipier (jugé inutile par François).
