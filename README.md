# Croisière Ionienne 2027

Carnet de bord de la croisière en catamaran (Lefkada, 21–28 août 2027), en appli web installable.

Comment l'appli est construite, avec des schémas : [ARCHITECTURE.md](ARCHITECTURE.md). Toute la documentation, rangée : [docs/](docs/README.md).

- **Programme, carte et fiches** : marchent sans réseau une fois l'appli ouverte.
- **Espace équipage** : qui apporte quoi, votes, résas. Partagé via Firebase (Firestore), accessible seulement avec le lien d'invitation.
- **Mode skipper** : modification du programme, annonces à l'équipage, activé par le lien skipper.
- **Lien visiteur** (`#v=…`) : vitrine en lecture seule (carte, programme, météo, idées sans prénoms), publiée par le skipper dans `pub/<clé>`.
- **Accueil** : bonjour personnalisé, annonces du skipper en carrousel, photos des escales.
- **Météo** : Open-Meteo (vent, rafales, mer), liens Navily et Windy sur chaque fiche d'escale, et Météo Consult quand un de ses points est proche.
- **Idées** : recherche avec autocomplétion (OpenStreetMap, Wikipédia), photos, votes 👍.
- **Résas & infos** : vols, taxis, locations partagés dans l'espace équipage.

## Sauvegarde

Une copie des données de l'équipage est faite chaque semaine dans un dépôt privé séparé (`_source/backup/`), avec purge après un mois et restauration à la demande.

## Recette

Une copie d'essai, avec ses propres données, est publiée dans le dépôt `croisiere-ionienne-recette`, à l'adresse `https://francaron-arch.github.io/croisiere-ionienne-recette/` (bandeau orange). La production n'est publiée que si les tests passent.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | l'appli (carte, programme, équipage) |
| `fb.js` | SDK Firebase (Firestore, connexion anonyme, et Google pour le skipper) |
| `config.js` | configuration Firebase du projet (identifiants publics) |
| `sw.js` | service worker : fonctionnement hors ligne |
| `_source/tests/` | tests unitaires (`unit.js`), tests de bout en bout (`e2e.js`) et catalogue (`TESTS.md`) |
| `_source/plans/` | plans des évolutions |
| `firestore.rules` | modèle des règles de sécurité (à remplir, voir plus bas) |

## Règles de sécurité

`firestore.rules` est un modèle : on n'écrit que dans les voyages déclarés, par l'empreinte de leur clé. `python3 _source/scripts/regles/page.py <dossier>` fabrique une page qui prépare le texte complet sur le téléphone du skipper. Puis : console Firebase › Firestore Database › Règles › tout remplacer › Publier.

Les données de l'équipage sont rangées sous `trips/<clé du lien d'invitation>` : sans le lien, on ne peut ni les lire ni les lister. Seul le compte Google enregistré comme skipper peut modifier le programme (ou, tant qu'aucun compte n'est enregistré, un appareil activé par le lien skipper).

## Sources

Le dossier `_source/` contient (reconstruction : `python3 _source/scripts/build_repo.py --fb`, avec les versions figées de `_source/outils-fb/`) de quoi reconstruire l'appli (gabarit, scripts, données géographiques). Les clés du lien d'invitation et du lien skipper ne sont pas dans ce dépôt.
