# Sauvegarde automatique des données de l'équipage (v1.13.0)

Demandé par François le 23/12/2026 : « peut-être faire une sauvegarde automatique des données tous les 7 jours plutôt non ? Avec purge une fois par mois ».

**Statut : plan à valider par François avant de coder.**

## But

Pouvoir revenir en arrière si quelqu'un efface par erreur la caisse, les idées, les résas, ou si le programme est abîmé. Sans formule Blaze, sans rien à faire pour François au quotidien, et sans que les données personnelles de l'équipage sortent de l'endroit protégé où elles sont déjà.

## Où ranger les copies : choix proposé

**Dans Firebase, à côté des données, dans une zone réservée au skipper** (`trips/<clé>/backups/…`).

- Gratuit, sans Blaze. Une sauvegarde par semaine représente quelques dizaines d'écritures, très loin du quota gratuit (20 000 par jour).
- Les données restent là où elles sont déjà, avec les mêmes protections. Les règles Firestore réservent la lecture et l'écriture de `backups` aux appareils skipper : un équipier ne peut ni les lire ni les effacer.
- Restauration en deux touches depuis l'appli.

Écartés :
- **Dans le dépôt GitHub ou dans les « artefacts » GitHub** : le dépôt est public, les copies seraient lisibles par n'importe qui.
- **Sauvegarde automatique Firebase** : demande la formule Blaze.
- **Copie hors Firebase** (tâche GitHub programmée qui lit Firestore et range une copie chiffrée dans un dépôt privé) : protège aussi contre la perte du projet Firebase, mais demande de mettre la clé du voyage dans les secrets GitHub et un second dépôt. Gardée en option pour plus tard.

## Ce qui change

- **Déclenchement** : à chaque ouverture de l'appli par un appareil skipper, si la dernière sauvegarde a plus de 7 jours, une nouvelle est faite en arrière-plan. Bouton « Sauvegarder maintenant » en plus. Pas de serveur ni de tâche programmée : ça repose sur l'appareil du skipper. François ouvre l'appli au moins une fois par semaine, donc c'est suffisant. L'onglet Équipage du skipper affiche « Dernière sauvegarde : il y a N jours », en orange au-delà de 10 jours.
- **Contenu** : toutes les collections (équipage, idées, votes, qui apporte quoi, avitaillement, caisse, résas, annonces, réglages, programme et journées modifiés). Un document Firestore est limité à 1 Mo, donc on fait un document par collection et par sauvegarde (`backups/<date>-<collection>`), et les idées avec photos sont découpées en morceaux de 700 Ko. Un document d'en-tête `backups/<date>` porte la date, l'auteur, le nombre d'éléments par collection et la version de l'appli.
- **Purge** : à chaque sauvegarde, on supprime les sauvegardes de plus de 31 jours, **en gardant toujours les 4 plus récentes** (on ne se retrouve jamais sans copie, même si l'appli n'a pas été ouverte depuis longtemps).
- **Restauration** (skipper, onglet Équipage › Sauvegardes) : liste des sauvegardes avec la date et le nombre d'éléments, puis « Restaurer » pour tout, ou pour une seule collection (par exemple seulement la caisse). Avant de restaurer, l'appli fait une sauvegarde « avant restauration » de l'état actuel, ce qui permet d'annuler. Elle demande confirmation, en disant ce qui sera remplacé.
- **Règles Firestore** : ajout d'un bloc `backups` réservé au skipper. François devra coller les nouvelles règles (texte complet fourni, *Firestore Database › Règles › Publier*). Tant que ce n'est pas fait, la sauvegarde échoue sans gêner le reste de l'appli, avec un message pour le skipper.
- **Fichiers** : `core.js` (choix des sauvegardes à purger, échéance, découpage), `ext.js` (sauvegarde, purge, écran de restauration), `fb-entry.js` (lecture/suppression des sauvegardes), `firestore.rules`, CLAUDE.md, TESTS.md.

## Ce qui pourrait casser

- Restauration qui écrase des ajouts récents : d'où la sauvegarde « avant restauration » et la restauration par collection.
- Photos d'idées volumineuses : le découpage, testé avec des idées à la taille maximale.
- Règles mal collées : le reste de l'appli n'en dépend pas. Test des règles sur un faux serveur Firebase (émulateur) pour vérifier qu'un équipier ne lit pas les sauvegardes.
- Hors ligne : pas de sauvegarde sans réseau, on réessaie à la prochaine ouverture.
- Mode visiteur et équipiers : aucun changement visible.

## Tests

- Unitaires : `backupDue` (7 jours), `backupsToPurge` (plus de 31 jours, toujours les 4 dernières, cas avec 0, 3, 10 sauvegardes), découpage des idées sous 1 Mo, reconstitution après découpage.
- Bout en bout (mode démo) : sauvegarde faite à l'ouverture skipper, pas à l'ouverture équipier ; purge ; suppression d'une dépense puis restauration de la caisse seule ; sauvegarde « avant restauration » créée.
- Règles (émulateur) : un équipier ne peut ni lire ni écrire `backups` ; le skipper peut.
- À la main : une vraie sauvegarde sur le téléphone de François après qu'il a collé les règles.

## Bilan (après le push)

À compléter.
