# Passer un voyage en historique (v2.27.18, 3.0 en recette)

Ticket 407. François, 26/12/2026 : « Après la croisière on garde tout mais ça passe en historique quand on demande à le passer en historique ». Ensuite, lecture « uniquement avec Google », par les personnes désignées. Tout est dans `_source/v3/`, absent de la vraie appli, éteint tant qu'on n'a pas touché « Essayer la 3.0 ». Aucune règle Firebase à recoller : elles prévoient déjà la marque `histoire/<empreinte de la clé>`.

## But
Le skipper range la croisière quand il le décide : elle rejoint ses voyages passés, plus rien ne change par erreur, et il peut revenir en arrière.

## Le passage
Écran « Passer en historique », ouvert depuis le menu du skipper. Proposé une fois la croisière finie (dernier jour passé) ; en recette, tout de suite, pour l'essayer. Jamais tout seul.
1. **Préparer la copie** (rien ne change pour l'équipage). La croisière est relue sur le serveur, puis recopiée dans `voyages/<v>` par le moteur d'import (reprenable, repris au même point). Identifiant calculé sur le compte et la clé : refaire la copie retombe sur le même voyage.
2. **Qui pourra la relire** : l'écran « Partager » d'aujourd'hui. On voit les prénoms de l'équipage à côté des adresses désignées, et combien, au moins, perdraient l'accès. La base ne relie pas un prénom à une adresse : c'est au skipper de les comparer.
3. **Confirmer** : ce qui se relira, ce qui est gardé sans se relire, qui perd l'accès, le lien visiteur coupé pour de bon. Au « oui » : la copie est refaite sur les dernières données et relue sur le serveur ; ma fiche de skipper désigne ce voyage ; la vitrine est coupée ; la marque est posée. L'équipage ne peut plus écrire : la croisière est relue, la copie refaite si quoi que ce soit a changé (contenu comparé, pas seulement les nombres), puis ouverte aux personnes désignées **en tout dernier**. Avant ce moment, personne d'autre que le skipper ne la lit. Chaque étape regarde si elle est déjà faite. Interrompu avant la marque : l'équipage garde tout, seul le lien visiteur a pu être coupé. Interrompu après : « Passage à finir » chez le skipper.

Rien de `trips/` n'est effacé ni modifié, sauf `conf/pub` (lien visiteur coupé).

## Ce qui est recopié
| Croisière | Voyage passé |
|---|---|
| programme de chaque jour (option normale) | journée : titre, étapes avec leur lieu, trajet, milles au programme |
| « On est là », position d'un souvenir | étape « d'après la position » ; ajoutée si elle n'était pas au programme |
| photos publiées du carnet | photos **ouvertes** |
| photos proposées, jamais publiées | photos **fermées** (le skipper seul) |
| mots du carnet, notes d'équipage, livre de bord, prénoms | dossier `textes`, affiché dans la journée ou sur la page du voyage |
| météo du carnet | météo du jour |
Une proposition qui n'a qu'un mot n'est pas recopiée ; le skipper en voit le nombre. Les étapes viennent du programme : la liste « À vérifier » le dit. Votes, listes, idées, résas, quiz restent en base, sans se relire dans l'historique.
Un seul moteur d'écriture : celui de l'import, étendu au dossier `textes` et à l'ouverture des photos publiées. Refaire la copie garde les corrections, les photos fermées, cachées ou retirées.

## Après
- **Équipier** : la marque est suivie en direct, réponse du serveur seulement. Posée : écran « rangée en historique, connecte-toi avec Google », sans titre ni photo ; ce que le téléphone gardait de la base (dernier programme, contenu, copie Firebase) est vidé, après avoir laissé partir ou refuser ce qui attendait. Son prénom, ses badges et son sac restent, pour l'annulation. Une panne ou l'absence de réseau ne ferme rien ; une fois fermé, l'écran reste, même hors ligne.
- **Ajout en attente refusé** : texte et photo sont notés sur le téléphone dès l'écriture, et effacés une fois la base d'accord et le voyage vérifié ouvert. Appli fermée ou non entre-temps, ils sont montrés sur cet écran, avec « Copier » et « Enregistrer la photo ». Si la croisière est rouverte, ils sont encore montrés, jusqu'à « C'est noté ».
- Cet écran et la lecture seule ne dépendent pas de « Essayer la 3.0 » : la base refuse de toute façon.
- **Skipper propriétaire** : l'accueil met « Mes voyages » en premier et dit « En historique · lecture seule ». Il peut tout revoir ; toute écriture est arrêtée avec un message. Autre appareil sans son compte : l'écran des équipiers, avec « Tu es le skipper ? ».
- **Visiteur** : comme un lien coupé aujourd'hui.
- « Mes voyages » : la croisière quitte « À venir » et la carte ; une ligne « En historique » la rouvre (skipper) ou mène à l'écran de connexion.

## Annuler
« Rouvrir la croisière » referme d'abord la copie aux personnes désignées (elle reste, vue du skipper seul, avec ses accès ; il peut l'effacer), vérifie que le lien visiteur est bien coupé, puis supprime la marque et vérifie qu'elle est partie. L'empreinte supprimée est toujours celle du voyage ouvert. Tout se rouvre, sauf le lien visiteur : le skipper en refait un s'il veut.

## Recette et vraie appli
Même base. L'accès à la base refuse, en recette, toute clé qui ne commence pas par `rec_`, et la règle exige que la marque soit celle du voyage noté sur la fiche du skipper. Un geste en recette ne touche donc que `trips/rec_…`, `voyages/rec-…` et la marque de la recette. En recette, un second voyage ne peut pas passer en historique : l'écran le dit.

## Ce qui pourrait casser, et ce qu'on attend
| Cas | Attendu |
|---|---|
| hors ligne, équipier, simple code skipper, autre compte Google | pas de bouton, ou refus expliqué ; la base refuse aussi |
| coupure à chaque étape, réponse perdue, double toucher | on relit, on reprend, une seule marque |
| photo illisible ou nombres différents | arrêt avant la marque ; « Continuer quand même » nomme ce qui manque (l'original reste) |
| équipier qui écrit pendant la copie | gardé en base ; « Refaire la copie » reste proposé |
| deux fenêtres, saisie en cours | texte récupérable, puis écran fermé |
| annulation pendant que l'équipier est fermé | l'écran s'en va dès que le serveur le dit |
| vraie appli d'aujourd'hui, démo à partager | rien ne change |
| téléphone du skipper resté sur une ancienne version | la base le laisse encore écrire dans sa croisière : sans effet sur la copie, « Refaire la copie » reste proposé |
| second voyage sur le même téléphone | la copie Firebase est commune aux deux : elle n'est pas vidée, l'écran reste fermé |
| autre fenêtre ouverte pendant le vidage | refait à l'ouverture suivante |
| téléphone jamais reconnecté | il garde ce qu'il avait : dit dans la confirmation |
| « retour » d'Android | confirmation, écran, liste, accueil |

## Fichiers
`v3/voyage-histoire-regles.js` (pur : conversion, comptes, textes), `v3/voyage-histoire.js` (écrans), `v3/fb/entree.js` (relire, poser, retirer, suivre la marque, vider) ; retouches de `voyage-moteur.js`, `voyage-format.js`, `voyage-lecture.js`, `voyage-garder.js` (dossier `textes`), `second-ecran.js`, `voyages-liste.js`.

## Tests
Unitaires (conversion, idempotence, comptes, textes en attente) ; écran sur la construction de recette (skipper, équipier fermé, annulation, hors ligne, « retour ») ; émulateur avec les vraies règles : passage complet depuis la recette et depuis la vraie appli, coupure après chaque étape puis reprise, refus (équipier, code seul, autre compte), `trips/` identique élément par élément avant et après passage puis annulation, restauration d'une base perdue (marque avant contenu), vraie croisière intacte après un passage en recette, vitrine fermée et pas rouverte, attente hors ligne refusée et récupérée.

Clés du téléphone par voyage (ticket 351) : fait en 2.27.17. Écrit dans `firebase.md` : ne jamais retirer l'empreinte de l'Ionienne des règles.

## Bilan
Fait en 2.27.18 (recette), sans règle à recoller. Précisions par rapport au plan : le mot d'une photo est sa légende (limite portée à 500 signes), il part donc avec elle ; textes de la croisière changés sur un autre appareil, la copie s'arrête et demande de rouvrir ; le vidage du téléphone s'essaie une fois par ouverture ; « Gérer l'historique » reste visible même 3.0 éteinte. Restent dans le ticket #462 : une restauration complète avec le vrai outil, un contrôle que toute écriture passe par la lecture seule, le menu du skipper à épurer en historique.

En production le 27/12 avec la 3.0.8 (étiquette `prod/20261227-173605-v3.0.8`).
