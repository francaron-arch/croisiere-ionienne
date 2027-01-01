# Prévenir le skipper des nouveaux inscrits (v4.2.0)

Demandé par François le 01/01/2027 : « une notification au skipper ou un mail à chaque fois qu'un nouvel équipier connecte son compte Google ».

## But
Le skipper sait qui vient d'entrer, et repère vite un inconnu qui aurait son lien.

## Ce qui change
- Accueil du skipper : carte « Nouveau à bord » (lecture de la liste des inscrits, déjà permise à lui seul).
- Dépôt privé : le passage « Retours » ouvre une fiche avec les prénoms, que GitHub envoie par mail.
- Ni règle Firebase, ni donnée nouvelle, ni secret.

## Ce qui pourrait casser
- Le relevé des remarques (même passage) : les nouvelles étapes ne l'arrêtent pas.
- Cas : première fois, sans prénom, retiré, hors ligne, deux appareils du skipper, équipier, recette.

## Tests
- U6360, U6361, E6360, `backup-emu.mjs`.

## Bilan (après le push)
