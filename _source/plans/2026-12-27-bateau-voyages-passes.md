# Le bateau d'un voyage passé, par un import séparé (#488, version à fixer)

Demandé par François le 27/12/2026 : « pouvoir indiquer les informations du bateau utilisé, très exactement comme pour les Ioniennes, avec un import séparé qui peut remplacer dans l'historique ou un nouveau voyage ». **Accepté par François le 27/12** (voyages passés d'abord, puis voyages à venir), puis relu par architecte, testeur et securite.

## But
Chaque voyage passé a sa page « Le bateau », la même que celle de l'Ionienne : nom et modèle, texte, photos qui se feuillettent, plan, mesures, équipements, remarques, lien de l'annonce. Elle entre par un petit fichier à part : le voyage n'est pas réimporté.

Lecture retenue : le bateau vise un voyage au choix, passé ou à venir ; il s'ajoute s'il n'y en a pas, sinon il remplace.

## Ce qui change
- **Fichier** : un `.bateau` par bateau, même principe que `.voyage` (en-tête, numéro de format, texte, images JPEG ; 20 images au plus). Blocs permis : titres, texte, mesures, étiquettes, puces, galerie. Refusés avec la raison : `{bateau}`, `[[…]]`, blocs fixes de l'Ionienne, adresse e-mail, lien avec `@` ; les paramètres d'un lien sont ôtés. Même filtre à la relecture en base et de la copie du téléphone.
- **Écran** (skipper) : « Importer un bateau », depuis la page d'un voyage ; aperçu de toute la page et des photos ; avant de remplacer, le titre et les dates du voyage, l'ancien et le nouveau bateau. « Retirer le bateau » sur la page.
- **Code** : `voyage-bateau-regles.js` (pur) et `voyage-bateau.js` (écran, galerie propre, sans `#boatGal`) ; simples branchements dans le moteur, la lecture et la copie pour la mer.
- **Base** : `voyages/<v>/traces`, permis par les règles en service et vide. `bateau` : texte, version, liste exacte des images ; `bateau-<version>-NN` : une image. **Aucune règle à recoller.** Dans la fiche du voyage, `bat:{v, nom}` dit qu'un bateau existe et son nom ; `fiche.bateau` ne change pas et revient si on le retire.
- **Lecture** : images lues une par une, à l'ouverture de la page ; jamais le dossier entier.
- **Prix et caution** : dans la page, comme pour l'Ionienne (François, 27/12) ; les personnes désignées les lisent.
- **Seconde étape, voyages à venir** : ticket #491, même fichier, autre rangement, prix cachés aux visiteurs.
- **Reprise** : rien à convertir ; une version sans cette page ignore ces documents.

## Ordre d'un import
1. Tout est décodé et réduit sur le téléphone : une image illisible, rien ne part.
2. La liste des images prévues est notée dans `prive`, puis les images partent, chaque envoi exigeant un voyage complet.
3. Texte et `bat` sont posés dans une seule transaction, si le bateau remplacé est toujours celui qu'on a vu ; sinon on relit et on redemande.
4. On ôte les images de l'ancienne liste absentes de la nouvelle, puis la note. Réponse perdue : on relit la base avant tout ménage.

## Ce qui pourrait casser
- Réimport du voyage : `bat` gardé aux deux endroits où la fiche est récrite.
- Deux téléphones, double toucher, coupure à chaque écriture : l'ancien bateau entier ou le nouveau entier, aucune image orpheline.
- Effacer un voyage : images ôtées par leur nom, sans les télécharger ; un import en cours s'arrête.
- Copie pour la mer : bateau compté dans le poids et dans « Complet », gardé aux mises à jour, ôté s'il est retiré ; le numéro de forme de la copie ne change pas.
- Hors ligne : importer et retirer le disent, rien ne part plus tard.
- Limite : restaurer une ancienne sauvegarde ramène un bateau retiré depuis (à écrire dans la spec et `sauvegarde.md`).

## Tests
- Unitaires : filtre du fichier, ajout, remplacement, reprise après coupure, réimport du voyage.
- Bout en bout : ajouter, remplacer, retirer, lire en personne désignée, hors ligne.
- Vraies règles (émulateur) : une personne désignée lit, n'écrit pas ; un inconnu ne lit rien.

## Bilan (après le push)

En production le 27/12 avec la 3.0.8 (étiquette `prod/20261227-173605-v3.0.8`).
