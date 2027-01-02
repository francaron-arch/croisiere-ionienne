# Le kanban

État au 02/01/2027.

Le kanban est le **tableau de suivi** : une page privée, fabriquée à partir des tickets (une fiche par demande). On ne la modifie pas à la main. Elle n'est pas en direct : elle suit les changements quelques minutes après. Les règles exactes sont dans [tickets.md](../.claude/rules/tickets.md).

## Les colonnes

| Colonne | Ce qu'il y a dedans | Ta part |
|---|---|---|
| Idées | une demande pas encore travaillée | |
| En affinage | des questions sont posées | répondre |
| Idées affinées | analysée, pas encore décidée | décider |
| Attend ton « lance » | ne partira pas sans un mot de toi | ▶ |
| À faire | décidé, rangé par sprints (lots de travail) | ordonner |
| En cours | un fil code | |
| En relecture | codé, en cours de vérification | |
| En recette, à valider | à essayer sur ton téléphone | ✓ ou ✗ |
| En prod | en service, rangé par version | |
| Supprimé en attente | mis de côté, rien n'est effacé | |
| Annulé | abandonné | |

« Attend ton lance » et « En relecture » ne sont que des affichages : le ticket garde son étape réelle. Dans les colonnes d'idées, les **grosses** (une nouvelle fonction) sont en haut.

## Les boutons

| Bouton | Effet |
|---|---|
| → (colonne suivante) | demande à Claude d'avancer le ticket |
| ← Idées | le renvoie dans les idées |
| 🗑 Supprimé en attente / ✕ Annuler | le met de côté ou l'abandonne ; les deux se reprennent |
| Me reposer la question | Claude repose sa question |
| ▶ (deux appuis) | lance le ticket, même long ou sensible (le plan est alors montré d'abord) |
| ▲ ▼ | change l'ordre et le sprint dans « À faire » |
| Lancer le sprint | lance tout un lot, après confirmation |
| ✓ sur une carte en recette | la range dans « Prêt à livrer » |
| ✗ (deux appuis) | refuse la recette ; Claude demande pourquoi |
| Sortir de la version… | retire le ticket d'une version, puis nouvelle recette |
| Livrer | demande la mise en service d'une version ; montre d'abord une carte de confirmation |
| Actualiser l'avancement | demande où en sont les travaux |

**Aucun bouton ne vaut « OK prod »**, « Livrer » compris : rien ne part sans ton accord sur la carte de confirmation ou ton « OK prod » écrit pour cette version. « Livrer » reste grisé quand la recette est illisible ou contient du code d'un ticket abandonné.

## Lire une carte

- En haut : numéro, nature, origine, épopée (le grand thème), valeur, taille, score, « À toi » quand on attend quelque chose de toi.
- Dépliée : « En clair », un « Exemple », ce qu'on attend de toi, l'étape en cours.
- 🚩 elle attend un autre ticket. 🔑 elle en débloque d'autres.

| Signe | Sens |
|---|---|
| 👤 🐞 🧪 🔧 | demande, bug en service, défaut en recette, technique |
| 🙋 🤖 📱 | ton idée, proposée par les agents, envoyée depuis l'appli |
| Valeur | l'intérêt, noté pour chaque profil, plus l'urgence et le risque (1 à 68) ; posée à la création, revue quand la situation du ticket change |
| CFP+ | la taille du travail |
| Score | la valeur rapportée à la taille : plus il est haut, plus ça vaut de commencer par là |
| Tokens | ce que le travail consomme de l'abonnement ; ce ne sont pas des euros |

Les filtres permettent de trier et de ne garder qu'une version, une épopée, une nature ou les cartes « À toi ».

## Qui fait quoi

| Qui | Fait |
|---|---|
| Toi (le skipper) | les idées, l'ordre des sprints, l'essai, la mise en service |
| Fil du kanban | seul à publier la page ; traite les boutons |
| Fil qui code | signale l'avancement à 25, 50, 75 et 100 % |
| Agent `product` | propose valeurs, priorités et sprints ; tu valides |
| Agent `suivi` | cherche et corrige les incohérences |
| Robots GitHub | font avancer les tickets d'après les faits et peuvent lancer les petits |

## Ce qui avance seul

Un robot de GitHub tire les petits tickets sûrs quand un ticket change : il fait préparer des fiches tant que « À faire » a moins de 10 tickets prêts ou en préparation, et lance un ticket dès qu'une des 5 places est libre, sauf s'il touche au même module qu'un ticket en cours. Le reste attend ton « lance » ; avec lui, le robot peut aussi partir sur un ticket long, sensible ou incomplet. Le chat du projet, lui, n'a pas d'horloge. Le détail est dans la [chaîne agentique](../CHAINE-AGENTIQUE.md), « Comment une tâche démarre seule ».

- L'envoi du code fait passer « À faire » en « En cours » ; la recette publiée, en « En recette » ; la mise en service ferme le ticket.
- Un petit ticket prêt (une heure au plus, rien à attendre de toi, rien sur les données, les droits ou la navigation) peut partir seul ; venu de l'appli, il lui faut ton accord.
- Une petite idée jugée bonne, sans question pour toi, et un petit défaut entrent seuls dans « À faire », aux mêmes conditions.
- Un retour envoyé depuis l'appli est travaillé par les agents sans que tu le demandes ; le coder attend ton accord.
- Chaque colonne a un maximum par origine (agents / toi / boîte à idées) : en affinage 7/5/3, « À faire » 5/3/2, en cours 2/2/1, en recette 10/7/5 (une version que tu as entièrement validée ne compte pas). Ce que tu places ou lances toi-même n'est jamais bloqué.
- Tu signales un défaut sur un ticket en recette : il repasse « En cours » pendant la correction.
- Les tickets finis pendant qu'une recette est en test partent ensemble dans la suivante : une seule version à essayer.
- Un ticket posé à la main dans « En cours », sans départ ni avancement noté, est lancé après 3 heures sans nouvelle.
- Un « lance » resté sans départ, ou un commentaire de toi resté sans suite notée, est rappelé au fil du kanban.
- Écris **« Pause »** : plus rien ne démarre.
