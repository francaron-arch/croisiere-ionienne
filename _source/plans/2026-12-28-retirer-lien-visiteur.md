# Retirer l'ancien lien visiteur (démo, étape 2, #418)

Suite de `2026-12-26-demo.md`. **En attente jusqu’après la croisière** : le 28/12/2026, François a choisi de garder le lien visiteur pendant la croisière. Rien n’est codé ; plan à revoir et à valider à la reprise.

## But
Un ancien lien visiteur ouvre la démo. Le programme tenu à jour par le skipper ne sort plus de l'équipage.

## Ce qui change
1. **Menu du skipper** : « Montrer la démo » remplace « Lien visiteur » et « Voir comme mes proches ».
2. **Anciens liens et anciennes icônes de visiteur** (voyage principal et second voyage) : ouvrent la démo ; la copie du programme gardée sur ce téléphone est effacée. Sans réseau : un message dit que le lien n'existe plus et que la démo demande du réseau.
3. **Code retiré** : publication et lecture de la vitrine `pub/`, vue visiteur, aperçu. La coupure faite au passage en historique et à la restauration reste. Les petites conditions « si visiteur » des autres modules restent : ménage dans un ticket à part.
4. **Données** : la vitrine est coupée avec le bouton actuel, en recette et dans la vraie appli, **avant** la mise en production.
5. **Règles Firebase** : lecture et écriture de `pub/` refusées **après** la mise en production seulement (règles communes à la recette et à la production). La suppression reste permise au skipper.

Version : 3.4.0, après ce qui attend déjà en recette.

## Ce qui pourrait casser
- Un proche qui rouvre son ancien lien ne voit plus le programme réel : voulu.
- Un équipier qui ouvre un lien visiteur arrive sur la démo ; son invitation reste gardée et rouvre son voyage.
- Une appli pas encore mise à jour : après la coupure, elle montre le programme d'origine.
- Retour arrière : la vitrine reste coupée tant que le skipper ne repartage pas à la main.
- Démo pas ouverte sur ce téléphone et pas de réseau : message, jamais le vrai programme.
- Passage en historique d'un voyage : il exige une vitrine coupée, à rejouer en test.
- Visiteur et mode équipier du skipper : « Montrer la démo » n'apparaît qu'au skipper.

## Tests
- Les tests du lien visiteur et de l'aperçu sont remplacés par ceux de la redirection (retrait à autoriser dans `controles.py`, à cause de la règle « test retiré »).
- Ajouts : ancien lien et ancienne icône, avec et sans réseau ; second voyage ; menu du skipper ; règles `pub/` sur émulateur ; historique et restauration inchangés.

## Avant de coder, après l'accord
Gros ticket : architecte, testeur et securite relisent ce plan puis le code (compétence `chantier`).

## Bilan (après le push)
