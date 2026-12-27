# L'Ionienne dans la base, modifiable depuis l'appli (v2.27.15, 3.0 en recette)

Ticket 440. Demandé par François le 26/12/2026 : les infos « en base de données pour qu'on puisse […] les modifier », et l'Ionienne « passe aussi en base dès maintenant ». Tout est dans `_source/v3/`, donc absent de la vraie appli, et éteint tant qu'on n'a pas touché « Essayer la 3.0 ».

## But
Le contenu du voyage vit dans un document de la base ; le code en garde une copie de secours. Le skipper change un titre, un texte, un lieu ou une photo depuis son téléphone.

## Données (`trips/<clé>/voyage`, règle déjà en service : l'équipage lit, le skipper écrit)
- `contenu` : `{format:1, voy:"ionienne", rev, at, src, c:{…}, histo:[…]}`. **Tout le contenu dans un seul document** (environ 60 Ko) : il remplace le précédent en entier, jamais à moitié. `c` = fiche du voyage, escales, sorties, trajets entre escales, journées, option longue, crédits photo, photos d'accueil, abris, liens Navily et Google Maps, météo, vérifications, sac, urgences, budget, eau, textes de l'accueil et des pages Infos.
- `histo` : les vingt derniers changements (valeur d'avant et d'après, en texte), dans le même document, bornés à 250 000 signes : le changement et son retour arrière ne peuvent pas se séparer.
- `ph-<lieu>` `{im, mot, o, maj}` et `im-<hasard>` `{img, at}` : la photo du téléphone d'un lieu, vingt-quatre au plus. L'image remplacée reste tant qu'un geste gardé peut la rendre. Le programme (`prog`) n'en sait rien : une version sans la 3.0 montre la photo d'origine.
- `g-<date>-<hasard>` : un geste sur des fiches ou des journées (avant, après), écrit dans le même envoi qu'elles ; vingt gardés.
- Formes acceptées par Firestore : horaires `{h,x}`, aucun tableau dans un tableau.
- Restent dans le code : côte, tracés, zone de carte, fichiers des photos, fiches sécurité, quiz, listes de départ.

## Un seul chemin par information
- Fiches (lieux) et journées : toujours les écrans « Modifier » d'aujourd'hui, qui écrivent `prog` et `days` par-dessus le contenu. L'écran nouveau n'y touche pas.
- Nom du voyage, accueil, pages Infos, vérifications, sac : l'écran nouveau, dans `contenu`.

## Lecture
- Un filtre pur (`contenu-format.js`) lit tout ou refuse tout : types, longueurs, dates, mêmes jours que le code (un lieu ajouté plus tard dans le code est admis), renvois entre jours, escales, trajets et photos.
- Au démarrage, la dernière copie reçue (gardée sur le téléphone) remplace les données du code **avant le premier dessin**. Rien n'est complété par le code.
- Une nouvelle version reçue est gardée (écriture vérifiée), puis la page se recharge une fois si l'on est encore sur l'accueil sans rien faire ; sinon une pastille « Afficher » attend. Deux copies sur le téléphone : une version qui empêche l'appli de s'ouvrir laisse la place à la précédente. Tout est ainsi redessiné : légende, bouton d'accueil, carte.
- Base muette et aucune copie : le contenu du code, avec une ligne « Copie de secours ». Contenu illisible : la dernière copie bonne reste.
- Textes : petits blocs (titre, paragraphe, liste, étapes…), avec `**gras**`, `[[caché aux visiteurs]]`, `[lien](https://…)` et `{bateau}`. Jamais de HTML dans la base ; tout passe par `esc()`.

## Écran « Le voyage » (menu du skipper)
- « Copier l'Ionienne dans la base », une fois ; puis les rubriques, chacune avec un formulaire simple ; « Derniers changements », chacun avec « Annuler ».
- Enregistrer demande du réseau : relecture et écriture dans la même transaction. Seul le champ changé est posé ; s'il a changé ailleurs entre-temps, l'écran montre les deux versions.
- « Remettre le contenu d'origine » recopie celui du code (annulable).
- Fiche d'un lieu : « Prendre une photo de mon téléphone ».

## Visiteur
La vitrine reçoit le contenu dans le même envoi, sans budget, sans passages cachés, et sans photo du téléphone (la photo d'origine à la place).

## Ce qui pourrait casser, et ce qu'on attend
| Cas | Attendu |
|---|---|
| 3.0 éteinte, vraie appli, démo | rien ne change |
| hors ligne, base muette | dernière copie, sinon secours annoncé |
| document abîmé ou d'une version plus récente | ignoré, dernière copie bonne |
| deux skippers en même temps | champs différents : les deux restent ; même champ : choix |
| saisie en cours chez un équipier | jamais de rechargement |
| annuler un changement recouvert par un autre | refusé, avec la raison |
| retour à la version d'avant | elle ignore le dossier `voyage` ; votes, idées, carnet inchangés |
| équipier ou visiteur qui écrit | refusé par la base |
| texte piégé, lien `javascript:` | affiché comme du texte |

## Tests
Unitaires (filtre, textes, champs, annulation, vitrine), écran sur la construction de recette (mêmes écrans avant et après la copie pour skipper, équipier et visiteur), émulateur avec les vraies règles.

## Limites, pour le second voyage (#441)
Constantes simples du code (région Navily, météo du large, photos d'exemple des visiteurs), titre de la page, carte du vol, listes de départ ; ajout ou retrait d'un bloc de page Infos. À reprendre aussi : l'identifiant « ionienne » et les jours attendus viennent du code ; la copie de secours est l'Ionienne ; cadre et noms de la carte, aéroport, carte détaillée et ligne « option longue » de la légende sont fixés au chargement. Tant que le contenu est en base, ne pas retirer du code une photo ou un tracé, ni changer les jours.

## Bilan

En production le 27/12 avec la 3.0.8 (étiquette `prod/20261227-173605-v3.0.8`).
