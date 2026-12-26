# Lire les voyages passés : importer, lire, carte, « Mes voyages » (v3.0.0, lot « lire »)

Demandé par François le 26/12/2026 : « Fais une grosse version 3.0.0, relis bien tout plusieurs fois. » Tickets 396, 397, 398, 400 (code) et 399 (contenu, hors dépôt).

## But
Le skipper fait entrer un ancien voyage depuis un fichier, le retrouve dans « Mes voyages », le lit jour par jour et le voit sur une carte. Une personne qu'il a désignée voit la même chose, sans les commandes. La croisière 2027 ne change pas.

## Ce qui change
Tout le code est neuf, sous `_source/v3/`, recollé dans la seule construction de recette et éteint tant qu'on n'a pas touché « Essayer la 3.0 » (`V3`). Aucun fichier existant de l'appli n'est modifié.

| Fichier | Rôle |
|---|---|
| `voyage-format.js` | Fonctions pures : lecture du paquet, filtre strict du format 1, documents à écrire, lots, milles, ordre des étapes, tri des photos, synthèse météo, contrôle des segments d'un JPEG, filtres de ce qui est relu en base. Testé par `unit.js`. |
| `voyage-memoire.js` | L'objet `VY` en mémoire, pour le mode démo et les essais d'écran : mêmes noms et mêmes refus que les règles (propriétaire, désigné, photo fermée ou cachée). Le vrai `VY` vient avec l'accès réservé (ticket 395). |
| `voyage-import.js` | Import : choix du fichier, aperçu, réencodage des images, écriture reprenable, effacement. |
| `voyage-lecture.js` | Couverture, jours, journée, photo en grand, liste « À vérifier » du skipper. |
| `voyage-carte.js` | Carte d'un voyage et carte de tous les voyages : dessin simple toujours, fond détaillé en plus avec du réseau. |
| `voyages-liste.js` | « Mes voyages » : liste, carte, années ; bouton d'entrée sur l'accueil ; « retour ». |
| `voyages.css` | Styles, clair et sombre par `light-dark()`. |

**Le fichier d'un voyage** (« paquet », un seul fichier) : une ligne d'en-tête, la longueur puis le texte du `voyage.json` au format 1 avec la table des photos, puis les images à la suite. Fabriqué hors du dépôt. L'appli le lit par morceaux, sans tout charger.

**Filtre** : numéro de format inconnu refusé avec un message ; textes bornés, nombres dans leurs limites, dates dans le voyage, renvois (jour, étape, lieu, photo) qui existent, 60 points au plus par trajet, champ inconnu ignoré et compté ; aucun lien ni adresse gardé. Une étape sans preuve s'affiche « Étape inconnue ».

**En base** (emplacements de la section 3.0 des règles ; identifiants venus du fichier, minuscules, chiffres et tirets, 40 au plus) :

| Dossier | Identifiant | Champs | Qui lit |
|---|---|---|---|
| fiche `voyages/<v>` | calculé : (`rec-`) + début de l'empreinte de « compte : clé du fichier » | `proprio`, `etat`, `reprise`, `format`, `titre`, `debut`, `fin`, `zone`, `bateau`, `resume`, `vedettes` (identifiants), `mn`, `mnSur`, `centre`, `meteo`, `nbJours`, `nbEtapes`, `maj` ; ni image, ni nombre de photos, ni nom de fichier | propriétaire, désignés |
| `jours/<date>` | la date | `ordre`, `titre`, `moyen`, `note`, `mn`, `meteo`, `vedette`, `etapes` (liste : `id`, `lieu`, `nom`, `type`, `h`, `note`, `preuve`, `trajet` avec ses `points` en liste d'objets) | propriétaire, désignés |
| `lieux/<id>` | du fichier | `nom`, `a`, `o`, `type`, `preuve` | propriétaire, désignés |
| `photos/<id>` | du fichier | `img` (vignette), `jour`, `etape`, `lieu`, `ordre`, `legende`, `genre`, `l`, `h`, `src` (empreinte de l'image d'origine), `ouverte`, `cachee` | propriétaire ; désigné si ouverte et non cachée |
| `grandes/<id>` | celui de la photo | `img` | comme la photo, une par une |
| `prive/import` | fixe | `cle`, nombres et poids de tout le voyage, refus | propriétaire |
| `prive/suppose`, `prive/photos` | fixes | ce qui est supposé ; proposition « voyage ou moi » et sa raison, par photo | propriétaire |
| `retraits/<id>` | celui de la photo | marque | propriétaire |

Les nombres de la fiche (milles, météo, centre, jours, étapes) sortent d'une seule fonction pure, `voyResume`, que le lot « corriger » rappellera.

**Écritures**, dans cet ordre, chacune rejouable ; la reprise se lit dans la base, jamais dans la mémoire du téléphone :
1. fiche créée seule (`etat: "import"`, titre, dates, format) ; si elle existe déjà et qu'elle est complète : avertissement, puis `reprise: true` sans changer l'état ;
2. marques `retraits` relues : ce qui porte une marque n'est pas réécrit ;
3. `jours`, `lieux`, `prive/*` par lots de 3 Mo au plus (mesurés en octets) ;
4. chaque photo : image réencodée par le navigateur (grande ≤ 300 000 signes, vignette ≤ 30 000), puis contrôlée sur les octets écrits (aucun segment caché, rien après la fin de l'image ; jamais les octets d'origine) ; `photos/<id>` et `grandes/<id>` partent dans le même envoi. **Toute photo entre fermée** (`ouverte: false`, `cachee: false`). Une photo déjà en base et inchangée (`src`) est sautée ; changée, elle est écrite par fusion, sans jamais toucher `ouverte`, `cachee` ni leurs signatures ;
5. tout à la fin : ce qui a disparu du fichier est retiré (nombre annoncé dans l'aperçu ; une photo seulement refusée sur ce téléphone n'est jamais retirée), puis la fiche : `etat: "complet"`, `reprise` ôté, nombres.

Effacer : `etat: "retrait"` d'abord, puis accès retirés, dossiers vidés par lots (les grandes par les identifiants des photos, sans les lire), fiche vidée puis `etat: "retire"` ; reprenable (« Effacement inachevé »). Les marques `retraits` sont gardées : une photo retirée ne revient pas si le voyage est réimporté. Depuis la recette, seuls les voyages « rec- » se listent, s'écrivent et s'effacent.

**Lecture** : toute lecture d'écran passe par une seule fonction (le lot « garder pour la mer » s'y branchera). Rien n'est gardé sur le téléphone (ni cache, ni mémoire du navigateur) ; à la fermeture, les données sont lâchées. Une personne désignée ne voit qu'un voyage `complet`. Refus, voyage absent et accès retiré donnent le même message ; sans réseau, « Il faut du réseau ». Les erreurs sont réduites à des codes neutres. Rien du voyage (titre, lieu, identifiant) dans le journal technique, les retours ni la mesure d'usage.

**Carte** : le dessin simple (côtes d'Europe déjà dans la page, étapes, trajets) marche sans réseau. Avec du réseau, un fond détaillé (MapLibre déjà publié avec le site, OpenFreeMap) se met dessous ; au moindre raté le dessin simple reste. Aucun fichier ni cadre par voyage dans le site. Voile : trait plein ; autres moyens : tirets ; trajet sans tracé : pointillé « estimé » ; jour inconnu : pas de trait. Milles : voile seulement.

**« Mes voyages »** : la croisière 2027 en tête, puis les voyages qu'on peut ouvrir. Bascule carte (un point par voyage, deux voyages au même endroit se choisissent dans une liste) et bascule années avec la météo de la semaine. Un équipier 2027 sans voyage passé ne voit que 2027, sans nombre ni refus. Visiteur et démo : ni liste ni bouton.

## Choix pris sans attendre (faciles à changer, notés aux tickets)
- Toute photo entre fermée, comme le dit le ticket 396 ; la proposition « voyage ou moi » du fichier est gardée de côté pour le lot « partager », qui donnera le geste d'ouverture.
- Les côtes du dessin simple sont celles, grossières, déjà dans la page : la légende dit « côtes simplifiées » ; un trait de côte plus fin pour la Méditerranée fait l'objet d'un ticket.
- À l'ouverture d'un voyage, seules la couverture et une vignette par jour sont lues ; les autres photos au toucher du jour.
- Le fond détaillé est demandé dès l'ouverture de la carte quand il y a du réseau.
- Sans réseau, les voyages passés ne s'ouvrent pas tant que « Garder pour la mer » (lot suivant) n'existe pas.
- Entrée par l'accueil seulement ; l'entrée par le carnet viendra avec l'historique.

## Ce qui pourrait casser
- La croisière 2027 : prouvé par la suite d'essais entière rejouée avec `V3` éteint puis allumé, et par l'absence du code dans la vraie appli et la démo (U3201).
- Import coupé (réseau, appli fermée, mise à jour) : chaque étape est rejouable, la fiche reste « import ».
- Deux téléphones du skipper qui importent le même voyage : mêmes identifiants, la dernière écriture gagne, pas de doublon.
- Image illisible, trop lourde, absente du paquet, ou en trop : refusée et nommée, le reste entre.
- Données abîmées en base : filtrées à la lecture, jamais affichées sans `esc()`.
- Petits écrans (320 × 568), téléphone couché, texte agrandi, sombre ; « retour » d'Android depuis chaque écran ; double toucher sur « Importer » et « Effacer ».
- Fond détaillé indisponible (pas d'affichage 3D, réseau muet) : le dessin simple reste.

## Tests
- Unitaires (U33xx) : paquet vide, coupé, format 2, champs piégés, dates hors voyage, renvois cassés, milles, ordre des étapes, tri des photos ouvertes, lots, segments JPEG, synthèse météo, filtres de relecture.
- Écran (sur une construction de recette, mode démo, voyage inventé) : import complet, coupé puis repris, relance, effacer, photo refusée ; lecture skipper et désigné ; carte ; « Mes voyages » ; rôles (désigné ailleurs, équipier 2027, visiteur) ; retour d'Android ; trois tailles, clair et sombre ; sans réseau ; rien gardé après fermeture.
- Les mêmes scénarios de droits sont joués sur la version en mémoire et sur l'émulateur : un écart échoue.
- Émulateur, vraies règles : import coupé à chaque étape puis repris ; propriétaire, désigné, désigné ailleurs, anonyme, non désigné ; photo fermée ou cachée introuvable par liste comme par lecture directe.
- À la main : fond détaillé avec réseau, ce qui part vers OpenFreeMap.

## Bilan (après le push)
À compléter.
