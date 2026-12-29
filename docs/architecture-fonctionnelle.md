# Architecture fonctionnelle

État au 28/12/2026. En service chez l'équipage : v3.3.10.

Ce document dit **qui** fait **quoi**. Les règles détaillées de chaque fonction sont dans [SPECS.md](../SPECS.md).

![Acteurs, domaines et droits](archi/1-fonctionnel.png)

## Les acteurs

| Acteur | Comment il entre | Ce qu'il est |
|---|---|---|
| Équipier | lien d'invitation, sans compte | un membre de l'équipage |
| Skipper | équipier qui se connecte avec son compte Google (ou, avant cet enregistrement, un lien skipper) | décide du programme |
| Visiteur | lien visiteur | un curieux à qui l'on montre l'appli, lecture seule |
| Curieux de la démo | adresse de la démo, sans lien ni compte | essaie l'appli sur des voyages inventés ; rien n'est gardé ni envoyé à la base |
| Robots | sans écran | sauvegardent, relèvent les retours, comptent l'usage |

Sans aucune invitation, le programme, la carte et les fiches restent visibles ; l'accueil dit alors qu'on n'est pas relié à l'équipage et propose de coller le lien.

## Les domaines

| Domaine | Fonctions | Rangées dans |
|---|---|---|
| Découvrir | première ouverture, accueil, carte (dont la vraie carte à télécharger), programme (carte ou liste), fiches, photos en grand, « Nouveau dans l'appli », démo | accueil, carte |
| Préparer | idées (filtre par famille), escales proposées, votes, qui apporte quoi, résas, sac, budget, quiz et badges, notes d'équipage, « ce qu'il te reste à faire » | espace équipage, Infos |
| Se souvenir et préparer d'autres voyages | voyages passés (lire, garder, compléter, partager, bateau, album, export pour une IA), second voyage (dont sa page « Le bateau »), passage en historique, contenu modifiable | « Mes voyages », menu du skipper |
| Vivre à bord | météo, urgences, sécurité et VHF, abri, position, carnet, météo de la journée, lieux notés et livre de bord, annonces, feuille de route | Infos, carte, accueil |
| Piloter | menu du skipper, « Ce qui sert », modifier fiches et journées, retenir une escale, publier une annonce ou le carnet, lien visiteur, voir comme mes proches, passer en équipier, fiche et photos du bateau, livre de bord | réservé au skipper |
| Entretenir | recette, sauvegarde, remarques sur l'appli, journal des versions | hors de l'écran de l'équipage, sauf les deux derniers |

## Les droits

| Action | Équipier | Skipper | Visiteur |
|---|:-:|:-:|:-:|
| Voir programme, carte, fiches, météo | oui | oui | oui |
| Voir les idées | oui | oui | oui, sans les noms d'auteurs ni les photos de l'équipage (photos d'exemple à la place) |
| Voir le budget et les prix | oui | oui | non affiché |
| Listes, votes, résas, quiz, carnet, notes d'équipage | oui | oui | non |
| Proposer une idée, une escale, une photo du carnet | oui | oui | non |
| Modifier le programme, publier annonce ou carnet | non | oui | non |
| Créer ou couper le lien visiteur, retirer un équipier | non | oui | non |
| Voir l'appli comme ses proches | non | oui | non |
| Passer en équipier (l'appli sans ses boutons de skipper) | non | oui | non |
| Corriger ou noter la météo d'une journée du carnet | non | oui | non |
| Noter le lieu avec une photo du carnet du jour (décochable) | oui | oui | non |
| Tenir le livre de bord, « On est là » | non (il le lit) | oui | non |
| Remplacer une photo du bateau | non (il la voit) | oui | non (photos d'origine) |
| Voir « Ce qui sert » (totaux sans nom) | non | oui | non |
| Ranger les idées d'une journée (flèches) | non (il voit l'ordre) | oui | non |

Les règles de la base (le gardien, côté Google, qui accepte ou refuse chaque écriture) protègent le programme, les annonces, le carnet publié, la fiche et les photos du bateau, le livre de bord et le lien visiteur. Elles réservent aussi au skipper la lecture des totaux d'usage. Le détail est dans [ARCHITECTURE.md](../ARCHITECTURE.md), planches 1 et 5.

**Voyages passés** : seules les personnes que le skipper désigne par leur adresse Google les lisent, avec un des deux statuts :

| Statut | Lire (photos, album) | Ajouter une photo ou une note | Faire retirer une photo |
|---|:-:|:-:|:-:|
| Équipier | oui | oui | oui |
| Invité (proposé d'office) | oui | non | oui |

« Qui a accès » leur montre prénoms et statuts, jamais d'adresse. Un accès donné avant la 3.2 vaut « Équipier ». Importer, corriger, partager et passer la croisière en historique sont réservés au skipper. Règles : [SPECS.md](../SPECS.md), « Version 3.0 ».

## Les parcours clés

![Parcours clés](archi/2-parcours.png)

1. **Arriver** : le skipper envoie le lien ; l'équipier l'ouvre, passe les quatre pages d'accueil une à une, écrit son prénom, installe l'appli. Si l'appli installée ne connaît pas l'invitation (cas de l'iPhone), il colle son lien depuis l'accueil.
2. **D'une idée au programme** : un équipier propose un lieu (en liste, au bas de la journée voulue), les autres votent, le skipper le retient sur une journée ; carte et trajets se recalculent.
3. **Annoncer** : le skipper écrit un message court, chacun le lit sur l'accueil et touche « OK, vu ».
4. **Carnet** : on l'ouvre depuis l'accueil. Un équipier propose des photos (10 au plus d'un coup) ou un mot, seul le skipper publie, au besoin plusieurs propositions d'un toucher. Le carnet publié se lit comme « Notre semaine », puis jour par jour. Pendant la croisière, une photo du jour peut noter le lieu et le skipper peut toucher « On est là » : les escales où l'on est passé s'ajoutent à la journée, sans rien changer au programme. La météo de chaque journée finie (vent, ciel, houle, température de l'air et de l'eau, matin, midi et soir) est calculée par le téléphone du skipper quand il ouvre le carnet ; il peut la corriger. Fermer le panneau abandonne une correction non enregistrée ; une correction refusée revient à l'écran si le carnet est encore ouvert. La correction d'un souvenir (jour, mot, photo), elle, est gardée sur le téléphone tant qu'elle n'est pas enregistrée ou annulée.
5. **Signaler** : « Une remarque sur l'appli ? » (équipier et skipper, pas le visiteur) envoie un message qui devient un ticket ; les erreurs de l'appli partent aussi. Un souci et une erreur emportent le journal des 10 dernières minutes (ce qui a été touché et les erreurs, rien de ce qui est écrit), montré avant l'envoi d'un souci.

« **Voir comme mes proches** » : le skipper ouvre la vraie vue visiteur, puis revient. L'aperçu n'écrit rien dans la base ; juste avant, l'appli envoie la dernière version à la vitrine (et crée le lien, après accord, s'il n'existe pas).

« **Passer en équipier** » : le skipper utilise son appli comme un équipier. Ce qu'il y fait est réel, à son nom. Les boutons sont retirés à l'écran seulement : ce n'est pas une protection. Règles : [SPECS.md](../SPECS.md), « Passer en équipier ».

« **Programme modifié** » : quand le skipper change le programme, l'accueil et la journée concernée le disent aux autres (visiteur compris), avec le jour et l'heure, sans nom.

**Retirer un équipier** : ses votes, 👍 et 👎 ne sont plus comptés ni nommés, et ce qu'il apportait redevient libre. Rien n'est effacé. Règle : [SPECS.md](../SPECS.md), « Votes ».

## Les périodes

L'appli change selon la date :

| Période | Accueil | Espace équipage |
|---|---|---|
| Préparation | « Découvrir le programme » | s'ouvre sur les idées |
| 10 jours avant | « Découvrir le programme » | s'ouvre sur les résas et infos |
| Pendant | « Aujourd'hui : … », qui ouvre la journée (« Embarquer » hors des jours du programme) | s'ouvre sur les résas et infos |
| Après (sans autre voyage à venir) | « Nos voyages en mer » ; la carte de la croisière ouvre le carnet | s'ouvre sur les résas et infos ; le classement du quiz est figé |

Tant qu'un voyage est à venir ou en cours, la barre du bas de l'accueil et les onglets gardent la même place.

## Ce qu'un skipper doit savoir

- Modifier le programme demande que l'appli ait reçu le programme à jour depuis son ouverture, donc du réseau.
- Deux corrections de la même donnée : la dernière reçue l'emporte. Deux exceptions : une journée changée par un autre skipper pendant que tu la modifies (l'appli montre sa version et demande laquelle garder), et une résa supprimée pendant que tu la modifies (elle ne revient pas toute seule). Hors ligne des deux côtés, l'appli ne peut pas le voir.
- Un second voyage se crée depuis « Mes voyages » (compte Google et réseau), sans republier les règles de la base.
