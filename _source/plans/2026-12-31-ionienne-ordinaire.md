# L'Ionienne devient un voyage comme les autres, étape 1 : la conversion (v4.0.0, #574)

Demandé par François le 29/12/2026 : « On ne laisse rien dans le code, ionnienne devra être comme n'importe quelle autre croisière ». Codage lancé le 31/12 ; la conversion des vraies données et la mise en production attendent son accord, à part.

## But
Le voyage livré avec l'appli porte encore dans le code ses trajets, ses photos, le dessin du vol et les photos du bateau. On les met dans la base, sur place, sans que l'équipage voie de différence, avec un bouton pour revenir en arrière. Trois versions : 4.0.0 convertit, 4.1.0 exporte et réimporte (#573), 4.2.0 retire le contenu du code.

Depuis le 01/01/2027 : la 4.2.0 a été prise par le bandeau d'installation (#635) ; ce qui était prévu pour elle ci-dessous passe à la 4.3.0.

## Ce qui change
- **Contenu** (`v3/contenu-format.js`) : format 2 = format 1 + trajets, photos (nom → empreinte), vol, photos et nom du bateau, canaux du coin. L'appli lit les deux ; la vitrine et le lien des proches restent au format 1.
- **Base** : `trips/<clé>/photos/<empreinte>` (une photo par fiche), `trips/<clé>/voyage/avant` (l'original, pour annuler), `createurs/<compte>` (droit de créer un voyage, qui ne dépend plus du voyage ouvert).
- **Appli** (`v3/contenu-converti.js`) : « Modifier le voyage » propose « Convertir ce voyage », puis « Annuler la conversion ». Une fois le contenu converti reçu, relu et rangé, le téléphone ouvre le voyage par le chemin des seconds voyages (`CO.principal`) ; ses photos se rangent ensuite, celles de l'appli servent en attendant.
- **Règles** : à recoller une fois. **Sauvegarde** : `photos` et `createurs` copiés ; `restaurer.yml` à recopier dans le dépôt privé.

## Ce qui pourrait casser
- Coupure pendant l'envoi : les photos partent d'abord et sont relues, le contenu et l'original s'écrivent ensemble à la fin. Avant cette écriture, rien n'a changé.
- Règles pas encore recollées : l'appli le voit avant la première photo et s'arrête.
- **Règles d'avant** : une fois un voyage converti, ne jamais y revenir telles quelles. `photos` y retomberait dans le bloc général et tout l'équipage pourrait y écrire. Le texte de retour arrière de la page des règles garde `photos` exclu.
- **`createurs/<compte>` ne se retire pas depuis l'appli.** Pour retirer ce droit à quelqu'un : console Firebase, Firestore, collection `createurs`, supprimer la fiche de ce compte. Il ne se pose que par le chef d'un voyage écrit dans les règles ; tant qu'il le reste, il peut la reposer.
- Retour à une 3.x : elle ne lit pas le format 2, garde sa dernière copie du format 1 et s'ouvre. Pour revenir vraiment : annuler la conversion d'abord.
- Copie abîmée ou téléphone plein : le voyage livré avec l'appli s'ouvre comme avant.
- Texte modifié entre la conversion et l'annulation : perdu ; l'écran nomme ces textes avant de confirmer.
- Équipier, visiteur, proche : pas de bouton ; les visiteurs et les proches gardent l'ancien chemin jusqu'à la 4.2.0.
- Historique : la conversion est refusée, et les copies du téléphone s'effacent, photos comprises.

## Tests
U5740, U5741, E5741 à E5745, V1 à V6 (`conversion-emu.mjs`). Rejoués : contenu, seconds voyages, historique, sauvegarde, droits.

## Bilan (après le push)
Écarts : la publication des photos dans le lien des proches passe à la 4.2.0 (sa règle est déjà posée, pour ne coller qu'une fois) ; les photos restent dans la base après une annulation.
