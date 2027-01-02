# Architecture solution

État au 02/01/2027. En service chez l'équipage : v4.4.14.

Ce document dit quelles **briques** composent le tout et **qui parle à qui**. Il n'y a pas de serveur à nous : des services gratuits de GitHub et de Google, et l'appli sur chaque téléphone.

![Composants et échanges](archi/3-solution.png)

## Les briques

| Brique | Rôle |
|---|---|
| Appli (équipage et skipper) | écrans, carte, calculs ; tourne sur le téléphone |
| Gardien hors ligne (*service worker*) | garde une copie de l'appli et des photos sur le téléphone ; à une nouvelle version, ne retélécharge que les fichiers changés ; ne remplace une copie que par le fichier attendu |
| Copie locale de la base | garde les données et les écritures en attente |
| Hébergement de l'appli (GitHub Pages) | distribue les fichiers |
| Recette | même appli à une autre adresse, données d'essai |
| Démo (`demo/`) | la même appli avec des voyages inventés ; aucune base, rien n'est gardé ; vraie carte lue en ligne |
| Vraie carte (`cartes/`) | fichier de la zone, bibliothèques et polices, téléchargés à la demande et gardés à part sur le téléphone |
| Connexion (Firebase Authentication) | identifie chaque appareil, et le compte Google de chacun |
| Base de données (Firestore) | données de l'équipage, liste des inscrits, vitrine visiteur et voyages passés, filtrées par des règles |
| Connexion Google des voyages passés | à part de celle de la croisière, mais reprend son compte sans le redemander |
| Voyage gardé sur le téléphone | copie d'un voyage passé, sur demande, pour le relire sans réseau ; les photos et notes de la rubrique « Ajouts » des journées n'y sont pas |
| Vitrine visiteur et page des proches | copies en lecture seule, sans les noms d'auteurs ni les photos de l'équipage |
| Météo gardée sur le téléphone | prévisions du voyage, téléchargées à la demande pour la mer |
| Services publics | météo, recherche de lieux, photos libres, police |
| Robots | contrôler, publier, sauvegarder, relever les retours, compter |
| Suivi (dépôt privé) | tickets et tableau kanban |

## Les échanges

| Qui appelle | Quoi | Quand | Sans réseau |
|---|---|---|---|
| Téléphone → hébergement | l'appli et ses mises à jour (seulement les fichiers changés) | à chaque ouverture | la copie locale sert : au bout d'une seconde si le réseau répond mal, ou si l'hébergeur répond par une erreur |
| Appli → Connexion | connexion anonyme, puis Google pour s'inscrire | à la première ouverture | les données déjà reçues restent lisibles |
| Skipper → sa messagerie | un mail tout prêt avec le lien, pour d'anciens équipiers ; c'est lui qui envoie | « Préparer le mail » | |
| Appli ↔ Base | lire et écrire les données | en direct tant que l'appli est ouverte | les ajouts et les suppressions attendent et partent au retour |
| Appli du skipper → Vitrine | publie programme et idées, sans noms d'auteurs ni photos de l'équipage, une fois ceux-ci et le lien reçus de la base | après une modification, et avant « Voir comme mes proches » ; en recette, au toucher seulement | au retour du réseau (l'aperçu demande du réseau) |
| Visiteur → Vitrine | lit | à chaque ouverture du lien | dernière copie reçue |
| Appli → météo (Open-Meteo) | vent, ciel, mer (houle, eau), température | quand on l'affiche ; les nuits à venir d'avance pendant la croisière ; la météo d'une journée du carnet (skipper) | dernière prévision, datée, périmée après 24 h |
| Appli → OpenStreetMap, Wikipédia, Wikimedia Commons | chercher un lieu, une photo | à la demande | message clair, rien d'autre ne casse ; une recherche de lieux sans réponse s'arrête au bout de 10 secondes environ, avec « Réessayer » |
| Appli → hébergement, vraie carte | le fichier de la zone (environ 10 Mo en tout) | quand on touche « ⬇ Carte » puis télécharger | une fois reçue, la carte marche sans réseau ; sinon la carte dessinée |
| Démo → hébergement, vraie carte | les seuls morceaux affichés du fichier de la zone ; rien n'est gardé, pas d'appel à OpenFreeMap | à l'ouverture de la démo | la carte dessinée |
| Appli → OpenFreeMap | la vraie carte hors de la zone | en ligne : en dézoomant hors de la zone (carte téléchargée), pour un voyage situé ailleurs, et sur « Carte » des voyages passés ; rien n'est gardé | la carte dessinée |
| Visiteur proche ↔ Base | se connecte avec Google, lit la page des proches | à chaque ouverture du lien | dernière copie reçue |
| Téléphone → Google Photos | ouvrir l'album d'un voyage passé (un lien, hors de l'appli) | quand on le touche | message « il demande du réseau » |
| Personne → une IA de son choix | un fichier texte du voyage ou du bateau, sans photos, qu'elle transmet elle-même ; la réponse se colle dans l'appli | « Exporter pour une IA » | |
| Appli → Google Fonts | la police des titres | à la première ouverture | police du téléphone |

L'appli n'envoie pas à ces services les données de l'équipage (l'export pour une IA part à la main, après un avertissement). OpenFreeMap voit toutefois l'adresse internet du téléphone et la région regardée. Le bouton Google Maps d'une fiche envoie la position du lieu ou, pour dix lieux choisis, son nom ; jamais la position du téléphone. Les liens vers Navily, Windy, les sites météo et les cartes marines s'ouvrent à part.

## Les robots et leurs rendez-vous

| Robot | Quand | Fait |
|---|---|---|
| Contrôles | envoi vers la recette ou vers la référence | tests et vérifications |
| Mise en production | lancé à la main, après l'accord du skipper | refait les tests, publie, compare chaque fichier publié |
| Suivi des tickets | à chaque mise en production | avance les tickets |
| Sauvegarde | lundi 3 h UTC ; programmée aussi chaque nuit du 21 au 29 août à 2 h UTC | copie la base dans le dépôt privé ; les voyages passés, quand il y en aura, vont dans un second fichier |
| Retours | toutes les 2 heures (souvent plus espacé en pratique) | transforme les remarques sur l'appli et les erreurs en tickets privés, avec le journal joint quand il y en a un |
| Nouveaux inscrits | greffé sur « Retours » | ouvre une fiche privée que GitHub envoie par mail au skipper ; **pas encore installé** (02/01/2027) |
| Usage | jeudi | relève des totaux sans nom, puis signale que la page privée « Ce qui sert » est à refaire (un fil la republie ; mise en route à vérifier) |
| Répétition | le 2 du mois | restaure la copie sur une fausse base et compare |
| Restauration | à la demande | remet les données d'une copie, sans rouvrir ni changer le lien visiteur |
| Dernière ouverture | à la demande | relève, par équipier, le jour de la dernière ouverture, montré au skipper sur une page privée ; vit dans le dépôt privé (mise en route à vérifier) |

*UTC* : l'heure de référence, une à deux heures de moins qu'à Paris.

## Une ouverture, puis une écriture sans réseau

![Connexion, hors ligne et synchronisation](archi/6-connexion-synchro.png)

1. La page s'ouvre, depuis le réseau ou la copie.
2. La page « Kairos » s'affiche ; dessous, le dernier programme confirmé se charge.
3. L'appli se connecte, puis suit la base en direct.
4. Sans réseau, un ajout s'affiche aussitôt et attend.
5. Au retour, il part ; la base accepte ou refuse, et l'appli le dit.

## Ce qui peut casser

- **GitHub ou Google indisponible** : les téléphones déjà ouverts une fois gardent l'essentiel ; la copie s'ouvre aussi quand l'hébergeur répond par une erreur.
- **Mise à jour coupée en route** : l'ancienne copie reste, ce qui manque est repris plus tard.
- **Un service public** (météo, lieux) : seule la fonction concernée manque.
- **Quotas gratuits dépassés** : les écritures ne sont acceptées que dans les voyages déclarés, pour l'éviter.
