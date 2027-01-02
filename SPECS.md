# Comment marche l'appli

Les règles de chaque fonction, pour relire ou décider sans lire le code.

État au **02/01/2027** · équipage : **v4.4.14** · recette : voir le journal des versions (elle peut être en avance)

✅ dans l'appli de l'équipage · 🧪 en recette, pas encore chez l'équipage

Voir aussi : les schémas dans [ARCHITECTURE.md](ARCHITECTURE.md), les règles de travail dans [CLAUDE.md](CLAUDE.md), les vérifications dans le [catalogue de tests](_source/tests/TESTS.md).

## Chaîne de travail et retours (24/12/2026, ✅, pas une version de l'appli)

- Un ticket lancé par le skipper avance seul jusqu'à la recette ; l'idée, la recette et la mise en production restent ses décisions.
- La recette refuse une version sans relecture de test et de sécurité, avec une doc en retard ou un test au rouge.
- **Totaux d'usage** (#179, 25/12) : chaque semaine, un robot compte dans la base combien de personnes ont proposé, voté ou joué, sans nom ni clé, dans un dépôt privé. Quand François écrit « point usage », l'agent `analytics` les lit et donne trois conseils au plus.
- ✅ **« Ce qui sert » dans l'appli** (#238, 26/12, v2.22) : bouton du menu Skipper (#363). Résumé, Fonctions et le détail de chacune, Équipage, Jeux. Aucun prénom. Équipier et visiteur : rien, et la base leur refuse les totaux.
  - **Équipage et Jeux** : comptés à l'ouverture sur les données déjà reçues. Les écarts « depuis 4 semaines » n'existent que si le skipper avait ouvert l'écran à l'époque.
  - **Fonctions** : seulement les semaines closes (lundi + 10 jours), 26 au plus, gardées sur le téléphone ; lisibles hors ligne. Une semaine pas reçue est dite « pas reçue » et ne vaut jamais zéro. Moins de 3 semaines : « pas assez de recul ».
  - En recette et en démo, un bouton « Voir un exemple » montre des chiffres inventés, marqués comme tels, jamais gardés.
  - « Passer en équipier » retire le bouton (même compte : la base, elle, ne le refuse pas).
  - Les règles Firebase doivent être republiées avant que les semaines s'affichent.
- ✅ **Page privée « Ce qui sert »** (#238, 26/12) : pour le skipper seul, hors de l'appli, à partir des totaux ci-dessus. Onglets Résumé (téléphones de la semaine et tendance, trois choses à faire au plus, quatre usages), Fonctions (sert, peu, jamais, plus tard, avec le détail de chacune), Équipage (qui a participé, prêts pour la mer) et Jeux (qui joue, séries, badges, questions les plus ratées).
  - Sert : au moins la moitié des téléphones de la semaine (2 au minimum), 2 semaines sur les 4 dernières. Jamais : aucun. En hausse ou en baisse : au moins 2 téléphones de plus ou de moins que les 4 semaines d'avant. Moins de 3 semaines : « pas assez de recul », aucun verdict. Météo, feuille de route, position, eau et carnet restés à 0 : « plus tard » jusqu'à 30 jours du départ.
  - Un geste pas mesuré n'est jamais un 0. Aucun prénom, aucun pourcentage, le vrai voyage seulement. Alerte si les chiffres ont plus de 10 jours, sans compte skipper relié, ou si les fiches skipper ne sont pas une.
  - Badges et questions ratées (à partir de 3 réponses ; le fichier ne garde que le dernier état, l'historique du dépôt privé les précédents) : après la prochaine mise en production.
- ✅ v2.5.0 (règle de la base publiée le 25/12/2026) : l'appli ajoute vingt gestes, en totaux par semaine pour tout l'équipage : appli ouverte, ouverte par l'icône, journée, fiche, météo, Mon sac, carnet, Équipage, Qui apporte, Résas, recherche d'idées et recherche sans résultat, idée commencée et envoyée, vote, série de quiz commencée et finie, « OK, vu », Ma position, lien Navily ou météo.
  - Un téléphone compte une fois par geste et par semaine. Rien ne dit lequel, ni qui, ni quel jour. L'appli n'affiche pas ces totaux et ne les lit pas.
  - Pas comptés : le skipper connecté, le visiteur, un téléphone dont on ne sait pas encore s'il est au skipper, les pages Urgences et Sécurité, la météo et les résas affichées d'office (il faut les choisir, changer d'escale dans la météo ou toucher quelque chose dans les résas), une position refusée par le téléphone, un voyage sans propriétaire Google, une série déjà finie que l'on rejoue.
  - Hors ligne, le geste compte dans sa semaine s'il arrive avant le jeudi suivant. Le robot relève la semaine ce jour-là, une seule fois. La recette et la démo restent à part.
  - Un iPhone qui ouvre par Safari puis par l'icône compte deux fois ; un skipper pas encore connecté sur un téléphone neuf compte comme un équipier.
- ✅ v2.9.0 (règle de la base republiée le 26/12/2026) : treize gestes de plus, soit trente-trois. Appli ouverte aussi la semaine d'avant (« revenu ») ; ouverte trois jours différents dans la semaine ; ouverte sans aucune connexion ; rubriques d'Infos Le voyage, Le bateau, Budget, Rythme et Eau quand on les choisit ; feuille de route ; vue liste à l'écran (dès l'entrée, si elle était déjà choisie) ; lien Google Maps ; photo en grand ; et « ce téléphone sait compter ces nouveaux gestes ».
  - Le téléphone garde en plus, chez lui, les jours de la semaine où l'appli a été ouverte (trois au plus) ; la base ne reçoit toujours que des +1.
  - Les jours et les semaines sont comptés en temps universel. La première semaine d'une mise à jour est partielle. Un réseau présent mais muet ne compte pas comme « sans réseau ». Les photos du carnet ne sont pas comptées. « Le voyage », affiché d'office, est sous-compté.
  - Le relevé ne montre un nouveau geste que les semaines où il était mesuré, et ne montre plus Équipage, « OK, vu » ni le lien Navily ou météo (toujours acceptés).
- Les retours enregistrés par l'appli sont relevés toutes les deux heures dans un dépôt privé et deviennent des tickets « Idée » (10 au plus par passage, sans doublon).

## « Une remarque sur l'appli ? » (v2.1, ✅ ; 25/12, v2.6.2 ✅)

- ✅ v2.15.1 (#129) : le message reste sur le téléphone tant que la base ne l'a pas accepté (refus tardif, pas encore connecté) ; toucher à côté ferme sans le perdre, « Annuler » l'abandonne ; un envoi resté sans réponse est reproposé à l'ouverture suivante (depuis la 4.4.14, il repart seul : voir #433 plus bas) ; les deux choix sont côte à côte ; la clé du lien visiteur recopiée est masquée ; une erreur envoyée toute seule échoue en silence ; son plafond (5 par jour et par téléphone) repart à minuit.
- ✅ v3.1.0 (#507) : un souci et une erreur emportent le journal technique des 10 dernières minutes de ce téléphone, pour le voyage ouvert (80 lignes et 4 000 caractères au plus). Seulement des lignes écrites par l'appli : boutons et onglets touchés, ouverture, réseau, ajouts, modifications et suppressions (le geste et le dossier), genre et ligne des erreurs. Jamais de texte tapé ou reçu, de prénom, de message d'erreur, de clé ni d'adresse. La fenêtre le montre avant l'envoi (« Voir le journal joint »). Une idée n'en emporte pas. Un message gardé repart avec son journal d'origine. La collecte, qui prend le code de la dernière version en service, le recopie dans le ticket privé (pas encore vu sur un vrai ticket).
- ✅ v2.27.8 (#348) : plusieurs messages non acceptés sont tous gardés. La fenêtre les repropose un par un, le plus ancien d'abord, et dit combien attendent derrière ; « Annuler » n'abandonne que celui affiché ; vider la zone puis écrire autre chose n'écrase ni n'abandonne le message gardé. Le message unique d'une version d'avant est repris. Après une fermeture avant la réponse, chaque envoi resté sans réponse est reproposé (il a pu partir : à renvoyer ou annuler). Depuis la 4.4.14, voir ci-dessous.
- ✅ v4.4.14 (#433) : un message envoyé sans réponse (hors ligne, puis appli fermée) n'est plus reproposé. Le téléphone garde le message complet et le renvoie seul à l'ouverture suivante, sous le même numéro : la base ne le double pas. Accepté, le téléphone l'oublie ; refusé, un message le dit et le texte revient dans la fenêtre. Un message renvoyé à la main part sous un numéro neuf. Un message gardé par une version d'avant est reproposé comme avant.
- Pastille « Une remarque » sur l'accueil (✅ v3.0.8 ; avant, un bouton au pied) et bouton dans l'onglet Équipage (« Une remarque sur l'appli ? »), pour l'équipage et le skipper. Le visiteur et la personne sans invitation ne le voient pas. Sur l'accueil, le crédit de la photo suit le contenu et ne recouvre rien ; quand il y a des pastilles, le texte d'accueil (et le titre sur petit écran) s'efface sur un écran court pour remonter le bouton. Avec une annonce, le titre s'efface aussi (toutes tailles) ; sur un petit téléphone avec des nouveautés ou une annonce, le bouton peut rester à atteindre en défilant.
- La fenêtre propose « Plutôt dans Idées » pour une plage ou un resto (le texte commencé est gardé ; depuis l'accueil, « retour » y ramène), puis deux choix : « Ça ne marche pas » ou « Il manque, ou je ne trouve pas ». Le clavier ne s'ouvre pas seul.
- Elle dit que les messages et les erreurs partent avec le prénom, que les autres équipiers ne peuvent pas les lire, que ceux qui réparent l'appli les lisent, les gardent et en font des tickets sans le prénom.
- ✅ v3.12.2 (#508, règle publiée le 01/01/2027) : dans la base, une remarque se dépose et ne se relit pas. Personne, skipper compris, ne la lit, liste, change ou efface depuis l'appli. Rien n'est effacé tout seul.
- Le message (1 000 caractères au plus) est enregistré avec la version, l'écran et l'identifiant de la personne. Hors ligne, il part au retour du réseau.
- Les erreurs de l'appli sont envoyées sans rien demander : pas les coupures de réseau, chacune une fois, 5 par jour et par appareil au plus.
- Ni clé de lien ni code skipper ne partent. Depuis la règle de la 3.12.2 (#508), les autres équipiers ne peuvent plus lire ces messages ; ceux qui ont la console de la base et les tickets les lisent. L'appli ne les affiche nulle part.
- Ils ne sont ni sauvegardés chaque semaine ni créés par les données d'essai.

## Sommaire

1. [Chaîne de travail et retours](#chaîne-de-travail-et-retours-24122026--pas-une-version-de-lappli)
2. [« Une remarque sur l'appli ? »](#-une-remarque-sur-lappli---v21---2512-v262-)
3. [Qui a droit à quoi](#qui-a-droit-à-quoi)
4. [Accueil](#accueil)
5. [Programme et carte](#programme-et-carte)
6. [Fiches](#fiches)
7. [Infos et météo](#infos-et-météo)
8. [Rejoindre l'équipage](#rejoindre-léquipage)
9. [Idées](#idées)
10. [Votes](#votes)
11. [Qui apporte quoi](#qui-apporte-quoi)
12. [Résas et infos](#résas-et-infos)
13. [Onglet Équipage](#onglet-équipage) · [Menu du skipper](#menu-du-skipper)
14. [Annonces](#annonces)
15. [Mode skipper](#mode-skipper)
16. [Mode visiteur](#mode-visiteur) · [Voir comme mes proches](#voir-comme-mes-proches) · [Passer en équipier](#passer-en-équipier)
17. [Hors ligne et mises à jour](#hors-ligne-et-mises-à-jour)
18. [Sauvegarde](#sauvegarde)
19. [Recette](#recette)
20. [Ajouts de la 1.18](#ajouts-de-la-118)
21. [Sécurité à bord et VHF (1.22, ticket #25)](#sécurité-à-bord-et-vhf-122-ticket-25)
22. [Escales proposées et votes (1.20, ticket #28)](#escales-proposées-et-votes-120-ticket-28)

---

## Qui a droit à quoi

| Action | Équipier | Skipper | Visiteur |
|---|:-:|:-:|:-:|
| Voir programme, carte, fiches, météo | oui | oui | oui |
| Voir le budget | oui | oui | non (quelques prix restent visibles, ticket #64) |
| Voir les idées | oui | oui | oui, sans les prénoms |
| Listes, votes, résas | oui | oui | non |
| Modifier le programme | non | oui | non |
| Publier une annonce | non | oui | non |
| Créer ou couper le lien visiteur | non | oui | non |
| Voir l'appli comme ses proches (✅ v2.7.0) | non | oui | non |
| Passer en équipier sans ses boutons de skipper (v2.17.0) | non | oui | non |
| Retirer quelqu'un de l'équipage | non | oui | non |

- **Équipier** : a reçu le lien d'invitation. Aucun compte à créer.
- **Skipper** : un équipier avec des droits en plus.
- **Visiteur** : a reçu le lien visiteur.

---

## Accueil

- ✅ v2.2.2 : le compte à rebours compte en jours (« C'est le jour J ! » dès le matin du départ) et se met à jour si l'appli reste ouverte.
- ✅ v3.11.1 (31/12, #344) : **l'appli suit l'heure du voyage, pas celle du téléphone** (heure grecque pour l'Ionienne ; chaque voyage a son fuseau). Le compte à rebours, le jour ouvert comme « aujourd'hui » (et le jour proposé par le carnet, qui attend 4 h), le passage « à bord » puis « terminée », les noms des jours (carte du vent comprise) et la date du quiz sont les mêmes sur tous les téléphones, hors ligne aussi. Les heures de départ et de retour du voyage sont donc lues à l'heure sur place. Restent à l'heure du téléphone : les heures affichées (note du carnet, « reçue à ») et le classement des autres voyages en « à venir » ou « passés ».
- Les nuits au mouillage et les milles (accueil, « Spots vérifiés ») sont calculés depuis le programme affiché. Sur un petit écran, et pendant la demande du prénom, « Urgences » est en haut. La carte « La semaine en un coup d'œil » compte aussi les nuits et les escales au port depuis le programme.

✅

**À quoi ça sert** : donner envie, dire bonjour, faire passer les annonces.

**Qui** : tout le monde.

**Nouvel accueil et barre (#538, 3.5.0 ✅)**
- En haut : « kairos », le compte à rebours, « Urgences », le bonjour et l'annonce, la date et les chiffres, la phrase du voyage.
- Le sommaire : avant le départ, Vols, Le bateau, Qui vient, Idées, Mon sac, Sécurité, Jeux ; à bord, Météo, Sécurité, Carnet, Qui vient, Le bateau, Vols, Idées, Jeux (sans le sac, nouveautés en pastille). Le visiteur voit Vols, Le bateau, Mon sac, Sécurité. « Une remarque » et « Installer l'appli » restent sous le sommaire.
- En bas, partout : « À venir », « Mes voyages », « Mon profil » (prénom, compte Google, menu skipper, affichage, installation, remarque, journal).
- Les onglets du haut de la 3.5.0 (« Programme », « Équipage », « Infos ») n'existent plus : voir « Navigation dans le voyage ».
- À bord, sur un écran de 660 points de haut ou moins, la ligne des milles s’efface. « Mes voyages » (« Passés » avant la 4.4.2) ouvre la liste des voyages ; dans la démo, il dit qu'il n'y en a pas. Sous une annonce non lue en téléphone couché, le sommaire et les deux liens s'effacent jusqu'à « OK, vu ».

**Règles**
- Les photos défilent en continu, même avec l'option « réduire les animations » du téléphone (fondu sans zoom).
- Badge « 👋 Bonjour » suivi du prénom, le même pour tous. Un skipper sans prénom lit « Bonjour capitaine ».
- Les annonces non lues s'affichent ici (voir [Annonces](#annonces)).
- ✅ v2.16.1 (#320) : sous la date, une seule ligne « ≈ 104 milles · 5 nuits au mouillage », calculée depuis le programme affiché ; elle remplace les quatre cases (jours, milles, nuits, îles). Elle reste à côté des pastilles, et s'efface avec une annonce non lue, des nouveautés dépliées, un téléphone couché, ou la ligne « pas relié » sur un écran court. Les mots du titre et la ligne des dates ne se modifient pas dans l'appli : le skipper demande le changement.
- ✅ v2.9.3 : téléphone couché, les chiffres et le texte de présentation s'effacent, le titre tient sur une ligne et le bouton principal est à l'écran sans défiler, comme « Coller mon lien » ; avec un message du skipper, la date et le titre cèdent la place, l'annonce prend la largeur et, si elle est très longue, défile avec une ombre au bas du cadre. Sur petit écran, le titre garde un espace avec ce qui suit.
- ✅ v3.0.8 (27/12, #479), accueil avec un voyage à venir ou en cours. En haut : « 🆘 Urgences », toujours, puis le bonjour (et le bouton « Skipper ») et les annonces. En bas, sous le pouce : les pastilles, le bouton principal, « Mes voyages passés » (ou « Mes voyages » avec un second voyage à venir), le crédit de la photo, la version tout en bas, puis une barre « Programme · Équipage · Infos · Plus ». « Plus » ouvre une fenêtre : Carnet, Installer l'appli, Une remarque sur l'appli, Journal des versions (selon le cas) ; ✕, toucher à côté, Échap et « retour » la ferment. « Urgences » n'est plus qu'en haut. Le visiteur et la personne sans invitation ont la même barre, sans Carnet.

| Période | Bouton principal |
|---|---|
| Préparation et 10 jours avant | Découvrir le programme |
| Pendant la croisière | « ☀️ Aujourd'hui : <mouillage du soir> », qui ouvre la journée ; hors des jours du programme, « Embarquer » |
| Après, tant que la croisière n'est pas en historique | voir « Sans voyage à venir » |

- ✅ v3.0.8 (#479), sans voyage à venir. **Seulement des voyages passés** (croisière finie, ou copies gardées sur le téléphone) : « Nos voyages en mer », une carte par voyage gardé sur le téléphone (deux au plus, puis « Tous les voyages »), barre « Voyages · Carte · Plus » ; Carnet, Équipage et Infos passent dans « Plus ». Un voyage qui n'est pas sur le téléphone n'a pas de carte. **Aucun voyage** (pas d'invitation, aucune copie) : « Aucun voyage pour l'instant », « Coller mon lien d'invitation » et « Voir un voyage de démonstration » ; ni programme, ni quiz. En recette, un lien « Voyage d'essai » y ouvre l'ancien voyage d'essai.
- ✅ 3.5.0 (#538, remplace la barre « Plus » citée plus haut et plus bas) : la barre est « À venir · Passés · Mon profil » (« Passés » s’appelle « Mes voyages » depuis la 4.4.2) ; « Carnet », « Équipage » et « Infos » d’une croisière passée sont dans « Mon profil ».
- ✅ 3.5.1 (#549) : **Rien à venir** : « Dernier voyage · mois année », son nom, « Tous tes voyages passés », « Préparer un voyage » (au seul skipper connecté), bouton « Revoir ce voyage ». **Aucun voyage** : le titre devient « Où partons-nous ? », avec « Coller mon lien d'invitation » en orange, « Retrouver mes voyages avec Google » et « Voir un voyage de démonstration ». **Voyage encore vide** (aucune escale hors le port), avant le départ seulement : le skipper voit « Ajouter des escales » (ouvre une journée en modification), « Inviter l'équipage », « Choisir une photo » et « Préparer le programme » ; l'équipier lit « Le skipper prépare le programme ». Tant qu'il n'a pas de photos, celles livrées avec l'appli défilent. Pendant la croisière, le compteur dit « Jour N sur M ». Pas de « Choisir les dates » : elles sont données à la création et ne se changent pas encore.
- Le numéro de version est en bas. Le toucher ouvre le journal des versions ; le journal technique est derrière.
- ✅ v2.25.0 (#393), journal regroupé : les versions sont rangées en groupes (le plus récent en haut), chacun avec un titre, les versions couvertes et trois lignes au plus. « Voir les versions » déroule les entrées comme avant, « Refermer » les replie ; tout est replié à chaque ouverture. En recette, chaque version absente de la vraie appli reste signalée, et le groupe le dit (« pas encore » ou « en partie pas encore »).
- ✅ v2.25.0 (#392), « Nouveau dans l'appli » : quand un nouveau groupe du journal arrive, une fenêtre montre ses trois lignes, avec « OK » et « Voir le détail » (le journal). Une seule fois par groupe et par téléphone : la croix, « OK », à côté et Échap la ferment. Rien à la première ouverture (y compris la première après la mise à jour qui apporte la fenêtre), rien pour le visiteur, l'aperçu « mes proches » ni la démo, rien tant qu'une autre fenêtre est ouverte ou après un premier toucher (ce sera la fois suivante). Elle ne dit rien des changements du voyage, signalés comme avant. Rien n'est envoyé. Ouverte sans qu'on ait touché l'écran, le « retour » d'Android peut quitter l'appli au lieu de la fermer : elle ne revient pas pour autant. En recette, « Revoir « Nouveau dans l'appli » » (données d'essai) permet de l'essayer.
- Un bouton propose d'installer l'appli tant qu'elle ne l'est pas.
- ✅ v4.3.0 (#635) : à chaque ouverture, un bandeau en haut de l'accueil propose aussi d'installer l'appli, tant qu'elle n'est pas ouverte depuis son icône. « Installer » fait la même chose que le bouton ; sur iPhone, il montre les trois gestes. La croix le ferme jusqu'à la prochaine ouverture ; il ne couvre ni « Urgences » ni le reste. Pas en visiteur ni en démonstration. Ouverte dans le navigateur alors qu'elle est déjà installée, il revient : le téléphone ne le dit pas à la page. Il marche aussi hors ligne, et s'en va quand l'installation est acceptée. Téléphone couché, le compte à rebours lui laisse sa place. Fenêtre couchée de moins de 520 points ou navigateur très ancien : pas de bandeau, le bouton reste.

✅ v1.24 : l'accueil propose aussi « Infos et sécurité » (ex « Vol, bateau, budget ») et « 🆘 Urgences », qui ouvre directement les numéros.
- ✅ v1.27 : sur un petit téléphone avec une annonce non lue, les chiffres s'effacent et les boutons se tassent : « Urgences » reste visible sans défiler.

✅ v2.3.0 (#143), avant le départ, pour un équipier qui a choisi son prénom :
- ✅ v2.8.1 (25/12, #280) : au-dessus des boutons, une seule rangée de petites pastilles. D'abord l'invitation, mise en couleur : « Jeux » (« Quiz » avant le #533) tant que des questions peuvent encore rapporter des points, puis « Une idée ? », même si personne n'a encore rien proposé ; elle n'apparaît qu'une fois le quiz reçu, et plus après le départ. Puis les votes à donner, le sac à finir et le nombre de nouveautés.
- Le bonjour et les annonces sont en haut de l'écran ; les pastilles et les boutons restent en bas, sous le pouce.
- L'accueil ne parle plus des vols (ni « Noter ton vol », ni le compte du skipper) : un vol se note dans Espace équipage, Résas & infos.
- « Depuis ta dernière visite » : idées, résas, votes et notes ajoutés par les autres, pas encore vus sur ce téléphone. La pastille « 🆕 » déplie la liste, qui reste jusqu'à « OK, vu ». La première fois, tout est considéré comme vu. Pendant la croisière, seule cette ligne reste ; après, plus rien. Avec ces lignes, « 🆘 Urgences » passe en haut de l'écran, à toutes les tailles, et les chiffres laissent la place.
- Rien ne s'affiche avant que les données soient arrivées, ni pour un visiteur.

✅ v1.23 : « Espace équipage » (nom unique depuis la ✅ v2.3.0, #150 ; avant « Préparer ensemble ») et « Infos et sécurité » ouverts depuis l'accueil y ramènent quand on les ferme (✕, Échap, toucher à côté). Ouverts depuis le programme, ils y restent. Depuis la v2.1.1 (✅), le « retour » du téléphone fait de même.
- ✅ v2.8.4 (#280) : sur téléphone tenu debout (600 points de large au plus), des boutons bas (44 points au moins) : « Découvrir le programme » sur toute la largeur, les autres deux par deux ; la ligne de version tient sur une ligne.
- ✅ v2.9.2 (#280) : sur téléphone debout, deux zones : le bonjour, les messages, la date et le titre en haut, sans le paragraphe sous le titre ; les pastilles et les boutons en bas, avec peu de vide dessous. Les boutons sont dessinés plus bas (38 points) ; la zone qui répond au doigt reste de 44 points.
- ✅ v2.25.2 (26/12, #412) : les pastilles tiennent toujours sur une seule ligne. Quand la place manque (petit téléphone, grande police, textes longs comme « 12 votes »), elles se serrent, puis le picto passe au-dessus du texte.
- ✅ v3.0.8 (#479, #420) : les pastilles ont toutes la même forme (picto au-dessus), quel que soit leur nombre. Ordre fixe : « Qui es-tu ? », Carnet, Sac, « Une remarque » (connus dès l'ouverture), puis, à droite, Jeux ou idée, votes et nouveautés quand ils arrivent : rien de ce qui est affiché ne bouge. En très grands caractères, les mots passent à la ligne dans leur pastille.
- ✅ v2.11.1 (#305) : tant qu'une annonce n'est pas marquée « OK, vu », « Urgences » se tient en haut de l'accueil, sur tous les écrans, à la place du nom du bateau : une longue annonce ne le pousse plus hors de l'écran.
- ✅ v2.21.0 (#329) : sur un téléphone couché, l'accueil défile sous « Urgences » sans jamais passer derrière lui : le message du skipper et son compteur restent lisibles en entier.
- ✅ v3.11.5 (#387) : sur un téléphone couché très bas (568×320), sous une longue annonce non lue, « Découvrir le programme » ou « Embarquer » reste entier au-dessus de la barre du bas sans défiler ; les blancs de l'annonce se tassent, elle se lit toujours jusqu'au bout et « OK, vu » reste touchable ; la pastille « Programme modifié » attend ce « OK, vu ». Pas couvert : mode équipier du skipper, texte très agrandi.

- ✅ v3.2.0 (#431), carte simple des voyages passés : côtes plus fines (Natural Earth 10 m, domaine public, simplifiées à environ 600 m) ; deux lieux au même point portent les deux noms. Un trajet sans tracé reste en pointillé, annoncé « estimé, en ligne droite » : il peut couper une terre (sauf tracé à la main, voir 3.10.2).
- ✅ v3.3.3 (#522), carte simple des voyages passés : elle couvre le monde entier, sans découpe (fine en Méditerranée et en Manche, environ 700 m ; plus grossière ailleurs). La carte de tous les voyages montre au moins 8 degrés autour d'un endroit seul ; coins arrondis.
- ✅ v3.2.0 (#332), ordre des idées en liste : le skipper monte et descend les idées datées d’un jour avec deux flèches ; son ordre est gardé avec la journée (`days/{jour}.ordre`) et vu de tous. Une idée arrivée ensuite se range après, selon les voix. « Revenir au programme d’origine » efface l’ordre.
- ✅ v3.2.0 (#235), « Mes réglages » : dans « Plus », depuis tous les écrans, le prénom de ce téléphone (« Changer ») et l’affichage Auto, Clair ou Sombre, qui quitte l’onglet Équipage. Rien pour un visiteur.
- ✅ v3.2.0 (#391), avec une IA : « Exporter pour une IA » (voyage passé, ou page du bateau, par leur propriétaire) donne un fichier texte avec la demande et le contenu, sans photos, après avoir rappelé qu’il part chez l’éditeur de l’IA. Sa réponse se colle dans « Importer un voyage » (ou se choisit en fichier) : même filtre et même aperçu que le fichier, sous une clé neuve, recoller le même texte propose de remplacer ce voyage-là, après une question. Un bateau repris d’un texte perd les photos de la page remplacée, et l’aperçu le dit.
- ✅ v3.2.0 (#491), bateau d’un voyage à venir (second voyage) : dans Infos, « Le bateau », le skipper importe le même fichier « .bateau » qu’un voyage passé, ou le texte d’une IA, après aperçu ; la page remplace « À écrire par le skipper » pour l’équipage, et se retire. Le visiteur garde la page actuelle (choix de Claude).
- ✅ v3.11.0 (#608, avec #599 et #600), **manœuvres refaites, mouillage et nœuds** (31/12). Remplace, dans la 3.10.0 ci-dessous, la liste des niveaux, les commandes et les chocs.
  - (remplacé en 4.5.1, plus bas) 35 niveaux en dix familles : prise en main, pare-battages (dont un volant), amarres à quai, tenir et pivoter, pendilles, ancre et chaînes, ports à l'aveugle, le marinero, ça circule, mouillage (sable, vent, herbier, repartir). 490 points au plus, toujours moins que le quiz. Points et badges gagnés en 3.10 gardés.
  - Chaque ligne se passe, se raccourcit ou s'allonge d'un mètre, se fixe et se défait : orange passée, verte fixée, en pointillé tant qu'elle est molle. ✅ v4.0.4 (01/01, #630) : « − 1 m » reprend tout le mou d'une pendille à toute distance du quai (il s'arrêtait vers 7 m) ; en reculant au moteur, elle se laisse soulever et suit le bateau jusqu'au quai. Une seule consigne à la fois, le geste suivant (👉).
  - Les boutons ont la même place dans tous les niveaux, grisés quand ils ne servent pas. « Les deux ▲ », « Point mort » et « Les deux ▼ » agissent sur les deux moteurs. Les pare-battages sortis se voient sur le bateau.
  - Une faute (choc trop vif, coque sans pare-battage, jambe sur un bateau qui bouge trop) : grosse alerte rouge, 2 points de moins, bateau repoussé et arrêté, la partie continue. 10, 8, 6, puis 5 points ; la 4e faute perd le niveau. Un contact doux ne coûte rien. ✅ v4.1.1 (01/01, #637, #633) : bateau arrêté, la jambe écarte d'environ 1 m en 3 secondes d'un voisin, d'une digue ou du quai à 1,20 m au plus, sans faute même plaqué par le courant ; hors de portée, le bouton reste pâle et répond la distance. Un vrai choc pendant la poussée reste une faute, et un moteur embrayé l'arrête. Trop de côté contre un obstacle, la consigne dit de s'arrêter, puis de pousser à la jambe. Plaqué contre un voisin, on avance ou recule le long de lui. Sortir du plan d'eau, prendre une chaîne dans l'hélice, croiser sa chaîne ou toucher la plage arrête toujours le niveau.
  - **Nœuds**, nouvelle page des Jeux : huit, chaise, cabestan, au doigt. « Guidé » montre le chemin ; « De mémoire » demande à chaque croisement par-dessus ou par-dessous ; « Montre-moi » fait le nœud. Sans points ; depuis la 4.4.0, un badge par nœud.
- ✅ v4.4.7 (02/01, #674), **chaîne et ancre**. Une ligne encore molle pèse : la chaîne freine l'avant et le ramène vers l'ancre, de plus en plus en s'allongeant ; la pendille un peu ; les amarres à quai, rien. Ancre posée et chaîne tendue : plus de 70 % de gaz contre elle, ou plus de 35 % avec la chaîne à plus de 45° de côté, elle prévient puis glisse après 1,5 s, et continue tant qu'on tire à plus de 35 % ; elle ne recroche qu'une fois le gaz réduit, la patte d'oie saute, et son sillon reste dessiné jusqu'à ce qu'elle recroche. Sauf au niveau « Repartir ». Réglages estimés, pas mesurés.
- 🧪 v4.5.1 (02/01, #655), **niveaux réordonnés** (tableau validé par le skipper). Remplace, ci-dessus, l'ordre, les familles, les départs, le volant et les badges des manœuvres.
  - 37 niveaux en huit chapitres, un badge chacun : Prise en main (12 : deux erres, amarres, courant, manettes, vent, pare-battages), Mouillage, Tenir et pivoter, Pendilles, Ancre et chaînes, Ports à l'aveugle, Le marinero, Ça circule. 518 points au plus. Qui avait réussi tous les anciens niveaux d'un chapitre garde son badge ; sinon les anciens badges réunis reviennent avec le reste du chapitre.
  - Départ à 13 m : niveaux 8 à 10, 17, 19, 20 et 21. « Au vent d'abord » : 4 nœuds.
  - Volant : niveau 12 puis du 22 au 37. Pare-battages à sortir soi-même : trois aux niveaux 8, 11 et 21, deux au 10, ceux de l'arrière au 12 et à partir du 29, l'arrière et un côté du 22 au 28 ; la réussite les demande. Ailleurs l'appli les a sortis : dessinés en gris, boutons enfoncés et grisés ; rien au mouillage ni en pleine eau.
  - Nouveau port d'ouverture : environ 40 m, demi-tour, 4 nœuds de vent, pas de courant.
  - Consigne 👉 en monocoque aussi sur les deux erres, le courant, les manettes, le vent et les voisins.
- ✅ v3.10.0 (#585), **Manœuvres de port** (30/12), dans Jeux ; la liste reprend les volets du quiz (un par famille, avec badge et avancement) ; remplace « Arriver au quai ». 22 niveaux en six familles (les bases, la pendille, ports à l'aveugle, le marinero, ça circule, sur ancre), vus du dessus, avec vent, courant, voisins, chaînes et trafic. Deux leviers de moteur à deux doigts ; en monocoque, un levier, une barre et, selon le bateau, un propulseur. Le classement commun (podium, ta place, envoi) attend d'avoir reçu l'équipage, le quiz et les manœuvres ; d'ici là il le dit. Les commandes ne couvrent jamais le bateau : la vue se cadre sur la mer laissée libre.
- ✅ v4.4.3 (02/01, #663), **monocoque**. Barre toute, il fait demi-tour en 13,5 m environ en marche avant, quelle que soit la vitesse (réglage estimé, pas mesuré sur un bateau) ; en marche arrière le safran mord deux fois plus et le demi-tour prend 11 à 16 m selon les gaz et le bord ; en marche avant, un coup de gaz barre toute déplace l'arrière avant même d'avancer. Le safran est dessiné à l'arrière et suit la barre (les chocs suivent la coque seule). Propulseur : boutons « Étrave à bâbord » et « Étrave à tribord », lisibles en affichage sombre, et au-dessus son état (arrêté, ou le côté où va l'étrave). Il agit tant qu'on appuie.
- 🧪 v4.4.16 (02/01, #663), **propulseur**. Il tourne le nez de 90° sur place en 6 s environ (réglage estimé), perd son effet avec l'erre et ne fait plus rien à 3 nœuds. Tant qu'on appuie, un jet d'eau sort à l'étrave du côté opposé à celui où part le nez.
- ✅ v4.4.1 (01/01, #655), **débuts plus faciles** (ordre, familles et vents remplacés en 4.5.1). « Amarres à quai » est la première famille (niveaux n° 1 et 2). 🧪 v4.4.15 : « Au vent d’abord », de la même famille, n’est proposé qu’en n° 11, avant « Tenir et pivoter », avec 6 nœuds de vent au lieu de 10. Les niveaux 1 à 4 n’ont pas de vent, puis : « Le vent de travers » 4 nœuds, pare-battages 5, « Les voisins » et « Au vent d’abord » 6, « Tenir » 8 puis 10 (au lieu de 12). « Les manettes », « Le vent de travers » et « Le courant » : départ près de la place, arrivée acceptée à 2 m et 20° près (1,2 m et 10° ailleurs), vent ramené de 12 à 8 nœuds, courant de 0,5 à 0,3. « Les voisins » : départ près de la place, même précision demandée. En catamaran, ces trois niveaux, « L’erre » et « Les voisins » disent après la consigne le geste suivant (👉), un à la fois ; en monocoque, la consigne reste. Identifiants, familles, points et badges inchangés.
  - Trois bateaux, débloqués niveau par niveau : catamaran, monocoque avec propulseur, monocoque sans.
  - Points : 10 en catamaran, moins 2 par choc (un quai accosté trop fort compte), jamais sous 5 ; 2 de plus par monocoque, sans choc. 308 au plus (barème changé en 3.11.0), moins que le quiz. Meilleur passage gardé ; hors classement après le départ.
  - Un réglage changé (erre, moteurs, vent et courant) fait un entraînement : rien n'est compté.
  - Sans prénom après le départ, ou en visite, les réussites restent le temps de la visite.
  - Six badges (tous les niveaux d'une famille en catamaran) et le super badge « Capitaine de port », calculés, sur « Mes badges ».
  - Classement des Jeux : quiz et manœuvres additionnés.
  - Plein écran ; le téléphone installé peut se coucher pendant une manœuvre seulement. « Urgences » reste à portée : la partie attend.
  - Simplifié et réglé à la main : à bord, c'est le skipper qui décide.
- ✅ v3.2.0 (#483), partage et statuts des voyages passés : « Partager » demande le prénom et le statut ; « Invité » est proposé. Un invité lit (photos ouvertes, album) et peut faire retirer une photo, mais la base refuse ses ajouts. Un accès donné avant : « Équipier », droits inchangés. « Qui a accès » (dans « Gérer ») montre aux personnes désignées prénoms et statuts, jamais d’adresse ; ni visiteur ni porteur du lien d’équipage. Cette liste n’est pas gardée sur le téléphone : sans réseau, elle reste celle lue depuis l’ouverture de l’appli. Avant le départ, « Équipage » dit qui a accès ; ✅ v4.4.6 (#580) : porte allumée, il faut le lien d’équipage et une connexion Google ; porte éteinte, le lien ouvre aussi l’appli ; état pas encore connu (hors ligne), la phrase ne dit pas que le lien suffit. Le choix fait sur « Partager » l’emporte, même pour une personne déjà désignée ailleurs ; changer de statut se fait sans retirer l’accès. Un invité sans réseau n’a pas non plus le bouton d’ajout sur un voyage gardé. Règles Firebase collées le 28/12.
- ✅ v3.5.2 (29/12) : « Partager » un voyage passé propose « Déjà dans tes équipages » : les personnes déjà désignées sur un autre voyage, ou entrées dans la croisière avec Google (leur adresse est donc connue). On coche, on choisit un statut pour toutes, on donne l'accès d'un geste, avec le même rappel avant le premier accès. Sont écartées : soi, les personnes qui ont déjà accès et les demandes en attente. Qui n'est connu que par son prénom n'y est pas. Aucune règle ni donnée nouvelle.
- ✅ v3.5.2 (29/12) : pour la croisière à venir, menu Skipper › « Qui a accès » › « Choisir parmi mes anciens équipiers » (il faut être connecté avec Google dans « Mes voyages »). On coche, « Préparer le mail » ouvre un mail avec le lien d'invitation, les adresses en copie cachée. Rien n'est accordé ni écrit par ce geste : c'est le lien qui fait entrer, en équipier. Qui est déjà entré n'est pas proposé.
- ✅ v3.5.4 (29/12, #564) : chaque personne désignée a un bouton « Changer » : les deux statuts expliqués, puis « Enregistrer » ou « Annuler ». Rien n'est écrit avant « Enregistrer ».
- ✅ v3.5.4 (29/12, #563) : « Donner un accès » en haut de la page des voyages, pour le skipper. Pour une personne : prénom et statut choisis avant de cocher, le statut montré sur chaque voyage. La croisière à venir y est en « Équipier », tant que sa porte est ouverte ; une fois la personne entrée, son retrait se fait dans « Qui a accès ».
- ✅ v3.11.3 (31/12, #612) : « Donner un accès » liste les « Équipages à venir » (inscrits et désignés de toutes mes croisières) et « Partager » les propose avec « Croisière à venir ». Une personne sans adresse connue n'y figure pas. Les inscrits d'une croisière absente du téléphone et sans aucune désignation n'y sont pas.
- ✅ v3.2.0 (#512), album Google Photos : le propriétaire colle un lien `photos.app.goo.gl` ou `photos.google.com`. En base, il est chiffré (AES-GCM) avec une clé tirée au hasard pour ce voyage, rangée à part (`voyages/{v}/cle/album`), lisible des seules personnes désignées et jamais sauvegardée. Sans réseau : « il demande du réseau ». Après une base perdue, le lien est à recoller.
- ✅ v3.2.0 (#455), gabarit des voyages passés : retour nommé (« ‹ Mes voyages », « ‹ Le voyage »), barre commune en bas, onglets Jours, Carte, Météo, Gérer en haut (onglets remplacés en 3.7.1, #582, voir « Voyages passés : importer, lire »). « Météo » : le graphe de la semaine, la carte, puis un trajet par ligne. « Gérer » regroupe les actions.
- ✅ v4.0.1 (#587), grand écran (900 px et plus) : la croix qui ferme les voyages est à gauche d'« Urgences », les deux entiers ; au téléphone, pas de croix. À toute largeur, « Urgences » touché depuis les voyages affiche les numéros devant ; « retour » les ferme et on retrouve le voyage. « Que faire, et quoi dire à la VHF » quitte les voyages pour la sécurité (après confirmation si un import ou une saisie est en cours).
- ✅ v4.4.4 (#623) : « Urgences » est là aussi quand les voyages passés sont ouverts depuis le programme ou la carte de la croisière (au téléphone, il n'est toujours pas sur la carte elle-même ; en grand écran il reste dans le menu). Une photo ouverte en grand depuis un voyage passé n'a pas le bouton par-dessus ; il revient quand elle se ferme.
- ✅ v3.6 (#542) : dans « Météo » d'un voyage passé, chaque trajet de la carte prend la couleur du vent de son jour (mêmes teintes que la semaine), avec une flèche par jour qui part du côté d'où il vient. Un jour sans météo reste gris, sans flèche.
- ✅ v3.2.0 (#496), appli ouverte sans lien : la démonstration, et « Retrouver mes voyages avec Google » pour une personne désignée. « Coller mon lien » reste (l’appli installée sur iPhone en a besoin). Le lien visiteur n’est pas retiré (#418 attend la fin de la croisière).
- ✅ v3.2.0 (#511), corriger un voyage passé (skipper seul) : un point douteux est signalé avec sa raison (étape inconnue, pas de position, ou supposée à la reprise). On coche plusieurs points d’une journée (un par un, « Tout cocher » ou « Cocher les douteux ») pour les retirer, changer leur type ou leur transport, ou les dire « Vérifiés » ; un seul « Annuler » défait le geste, et rien ne part avant « Enregistrer ». Les points non touchés gardent leur alerte, et celle d’un lieu reste tant qu’on ne l’a pas dit « Vérifié », changé ou retiré.
- ✅ v3.2.0 (#495), grand écran (à partir de 700 × 600, ordinateur et tablette) : le contenu de l'accueil et la barre du bas sont centrés, les deux grands boutons côte à côte. Sur téléphone, rien ne change.
- ✅ v3.2.0 (#510), la même barre en bas sur tous les écrans : accueil, programme, fiches, équipage, infos, « Ce qui sert », voyages passés. L'écran ouvert est surligné. Un onglet quitte l'écran en cours ; si une saisie n'est pas enregistrée, l'appli demande d'abord. « Plus » s'ouvre par-dessus sans rien quitter. Sans voyage à venir, la barre montre Accueil, Voyages, Carte, Plus. Les boutons « Accueil », « Équipage » et « Infos » du haut et les croix en double sont partis ; sur écran large, les croix restent. La barre se cache pendant qu'on pose un point sur la carte, qu'on tape au clavier, et sur un téléphone couché avec une saisie ouverte.

## Navigation dans le voyage (#562, 3.5.5 ✅)

- **Plus d'onglets ni de rangées de pastilles** (demande de François, 29/12) ; remplace la barre du haut « Programme · Équipage · Infos » de la 3.5.0. Deux niveaux au plus : une rubrique, puis ses pages.
- Rubriques : Programme ; Trajet et résas (Trajet, Résas & infos, Budget) ; Le bateau ; Qui vient ; Idées (votes en tête tant qu'un vote est ouvert) ; Mon sac (Ma liste, Qui apporte) ; À bord (Météo, Mouillages & ports, Eau & courses, Carnet) ; Sécurité (Urgences, Réflexes, Règles, VHF, Notre bateau) ; Jeux.
- Ordre : avant le départ, comme ci-dessus ; « À bord » toujours là, en tête à partir de 7 jours avant le départ, pendant et après. Pendant et après, « Mon sac » passe en dernier. Le sommaire de l'accueil garde sa forme et suit ces rubriques.
- **Visiteur** : Trajet, Le bateau, Ma liste, À bord sans carnet, Sécurité sans « Notre bateau ». **Pas encore entré** : Sécurité seule. Une page fermée ne s'ouvre par aucun chemin.
- **Téléphone et tablette debout** : une rubrique à plusieurs pages ouvre sa liste ; le bouton en haut à gauche dit où il mène (« ‹ Accueil », « ‹ Sécurité », « ‹ Programme ») ; « retour » d'Android suit le même chemin ; « Urgences » reste en haut à droite des pages. Une saisie entamée se confirme.
- **Programme** : « ‹ Accueil », le point de synchro et « Liste / Carte » en haut.
- **Tablette couchée et ordinateur** (à partir de 1000 × 600, paysage) : « À venir · Mes voyages · Mon profil » à gauche, le menu du voyage à côté, la page à droite, sans fenêtre flottante ; « Urgences » en bas à gauche.

- L'appli installée pivote sur tablette ; un téléphone reste debout.
- Page d'ouverture et première page de présentation (✅ v3.10.3, 31/12) : sous le mot Kairos, en petit, deux citations (Hippocrate, Préceptes ; Sylvain Tesson, Un été avec Homère) et rien d'autre ; choix de François le 31/12. L'aperçu d'un lien partagé ne montre que le mot.

### Accueil « Me préparer » et onglet Jeux (#586)
✅ v3.9.0, remplace ci-dessus le sommaire de l'accueil, la barre à trois onglets et les jeux parmi les rubriques.
- L'accueil montre un seul bouton, « Me préparer » (« Tout le voyage » pendant et après), avec une pastille quand un vote attend. Restent : « Qui es-tu ? », les nouveautés, les gestes du skipper d'un voyage vide, « Une remarque », « Installer l'appli » et le bouton principal.
- « Me préparer » liste les rubriques, sans les jeux. Retour : de la page à la rubrique, à « Me préparer », puis à l'accueil, bouton du téléphone compris. En grand écran, il ouvre la première rubrique, menu à gauche.
- Barre du bas : À venir · Mes voyages · Jeux · Mon profil. Pas d'onglet Jeux pour un visiteur, ni avant d'être entré.
- ✅ v3.10.2 (30/12), **Mes badges** tient sur une page. Total sur 31 depuis la 3.11.0 (27 avant), 34 avec la rangée « Nœuds » de la 4.4.0 (✅) : « Savoir » (21 carrés, une rangée par famille, ✓ quand le super badge est gagné) et « Manœuvres » (10 ronds avec leur avancement). Un badge à gagner est grisé. Toucher un badge remplit la fiche du bas : état, meilleur passage, super badge, qui d'autre l'a, et le bouton vers sa série ou les manœuvres. « À bord » montre combien d'équipiers ont chaque badge (en orange : deux ou moins) et le nom de ceux qui l'ont ; visible dès que l'équipage est reçu.
- Onglet Jeux : sa liste, avec « Ton total », puis cinq pages. Le grand quiz (prochaine série, avancement, familles, questions maudites) ; Manœuvres (la liste des niveaux, voir 3.11.0) ; Nœuds (3.11.0) ; Classement (podium, ma place, envoyer le podium) ; Mes badges (voir 3.10.2). Sa place s'affiche aussi sous le résultat d'une série.
- Couleurs : boutons en bleu sombre (clairs en thème sombre) ; l'orange reste sous l'onglet ouvert et dans le rond du bouton principal.

## Programme et carte

- ✅ v2.21.0 (#73) : les jours d'arrivée, de départ et de l'option longue, et le fuseau sur place, sont désormais décrits avec le voyage et non plus supposés par le programme. Rien ne change à l'écran ; les identifiants déjà utilisés ne sont ni renommés ni retirés.
- ✅ v2.27.11 (#435) : les dates du voyage (départ, retour, jours, zone de carte) sont relues à chaque usage au lieu d'être gardées à l'ouverture. Rien ne change à l'écran, sauf un cas rare : si le téléphone change de fuseau pendant que l'appli est ouverte, la phase et la fin du quiz suivent la nouvelle heure sans rouvrir l'appli ; c'est la première petite préparation de la 3.0.0, qui lira le voyage dans la base.
- ✅ v2.27.12 (#448) : un voyage peut durer sur deux mois ou deux années, et ne pas avoir d'option longue (ni interrupteur, ni total, ni ligne dans la légende). Ses dates sont écrites en entier dans sa fiche, ses jours dans l'ordre. « Aujourd'hui » change à minuit ; le carnet propose la veille jusqu'à 4 h. Rien ne change pour la croisière d'août ; dans la démo, qui n'a pas d'option longue, la légende de la carte n'en parle plus.
- ✅ v2.27.14 (#450, tiré de #113) : les règles d'une journée (25 MN, départ tard, retour à la base, nuit au mouillage), la vitesse du bateau, les phrases sur le vent et les photos des cartes « La semaine » et « Les incontournables » sont écrites dans la fiche du voyage. Une règle absente ne dit rien ; les jours et la base sont nommés d'après le voyage. Rien ne change pour la croisière d'août ; dans la démo, la légende, l'exemple de vote et le refus d'une escale suivent son voyage ; Naples montre ses photos et ne parle plus du vent de Grèce.
- ✅ v2.16.0 (#275), repères à bord :
  - **Aujourd'hui** : pendant la croisière seulement (du départ au retour), un point marque le jour réel dans la barre des jours, sa carte et son titre dans la liste disent « Aujourd'hui », et la carte d'une autre journée propose « ↩ Aujourd'hui ».
  - ✅ v3.0.3 (#249) : appli laissée ouverte, puis reprise un autre jour de la croisière : elle affiche le jour du jour. Pas si une fiche est ouverte ou une saisie en cours : ce sera au retour suivant.
  - Les milles de la barre des jours portent « MN ». « Nuit : … » sur la carte d'une journée ouvre la fiche du mouillage.
  - **Programme modifié** : un changement du skipper (journée, escale, retrait, remise, retour au programme d'origine) est daté. L'accueil affiche « Programme modifié mardi 8 h », qui ouvre le jour ; la carte de ce jour le dit aussi, avec « OK, vu ». Visiteur compris, sans aucun nom. Rien à la première visite, ni pour un enregistrement sans changement ni pour une coche « à vérifier », ni sur le téléphone qui a fait le changement, ni après la croisière ou au-delà de 30 jours. Un changement fait depuis un téléphone resté en version antérieure n'est pas signalé.

- ✅ v2.2.2 : dans la recherche d'idées, le champ reste visible sous « Accueil » et ✕ quand la liste défile.

✅

**À quoi ça sert** : voir la semaine, jour par jour.

**Qui** : tout le monde.

**Règles**
- Barre des jours en haut : la largeur de chaque jour suit le nombre de milles. « 7 j tout » montre la semaine, « ★ top » les incontournables.
- Deux options longues, jeudi et vendredi, qu'on active avec un interrupteur. Elles ne sont pas le programme de base.
- Toucher une carte ou un repère ouvre sa fiche.
- La légende filtre la carte par type (mouillages de nuit, ports, bains, base, randos et visites, restos, idées). « Filtre : … ✕ » le retire.
- ✅ v4.4.13 (#454) : la ligne « base » de la légende et la puce du filtre suivent le nom de la base dès qu'il change. Le filtre « base » montre aussi l'escale désignée comme base du voyage, même si c'est un mouillage (Procida dans la démo de Naples).
- Mouillages et ports sont toujours distingués.
- Pendant la croisière, l'appli s'ouvre sur le jour en cours.
- ✅ v2.3.0 (#109) : sur un téléphone, le bouton « Liste » en haut montre les mêmes cartes de haut en bas, avec un titre par jour en vue semaine ; « Carte » revient à la carte, cadrée sur la fiche lue. La première ouverture se fait sur la carte, puis le dernier choix est gardé sur le téléphone. La place est gardée quand on ferme une fiche, revient de l'accueil, ou qu'un autre modifie le programme. Placer un point ou chercher autour d'un point montre la carte, puis la liste revient. Grand écran inchangé.
- ✅ v4.2.0 (#638) : le doigt fait défiler la liste, et passe d'une carte à l'autre, d'où qu'il parte, texte des résumés et liste des nouveautés de l'accueil compris ; un résumé plus haut que sa carte défile toujours.
- ✅ v2.3.0 (#142) : texte foncé sur les fonds clairs (contraste 4,5 au moins) ; jours, rubriques et ✕ à 44 points ; sur un téléphone étroit, la barre des jours défile et les boutons de la carte ne couvrent plus les escales.
- ✅ v2.9.6 (#314) : sur un écran très bas (540 points de haut au plus, dont les téléphones couchés), les fiches s'ouvrent réduites ; « Photos » les rouvre et ce choix est gardé tant que l'appli reste ouverte. « Réduire » se range à droite. Sur un téléphone de 420 de large au plus, avec un filtre posé, ce bouton ne montre plus que sa flèche. Sur une fiche réduite, les 👍 👎 ne s'affichent plus (ils sont dans la fiche ouverte). Sur un écran large et bas, les boutons de gauche se mettent en colonne. La puce « Filtre : » se pose au-dessus des fiches (en haut au milieu de la carte sur un écran de 900 de large ou plus) au lieu de la colonne de gauche. Sur le plus petit écran couché (568×320), l'échelle s'efface et une escale peut rester sous « Recentrer » : on la dégage en glissant la carte.
- ✅ v3.3.8 (#326), cas rares de la carte : les bandeaux « autour d'un point », « Touche la carte… » et « Ma position » ne couvrent aucun bouton et se lisent en entier. Fenêtre basse, ils passent sous la rangée de boutons (couché : à droite de la puce du filtre) ; jusqu'à 760 points de haut, « Ma position » s'efface pendant les deux autres ; debout très court et étroit, « Idée » quitte la carte (il reste dans Équipage) ; la semaine filtrée se cadre sous les boutons. Sur un très petit téléphone couché, les fiches réduites s'effacent tant qu'un filtre, une position ou une recherche est là (« Photos » les rouvre) ; sous 355 points de haut, couché, elles s'effacent même sans filtre.
- ✅ v2.8.5 (#253) : sur un petit téléphone, les boutons de la carte tiennent en une colonne de chaque côté (💡 passe à gauche ; sous 630 points de haut, ou sous 700 avec un filtre, il quitte la carte et reste dans Équipage › Idées). Légende ouverte, les autres boutons de gauche s'effacent. Sur tous les écrans, un nom qui n'a pas de place libre n'est pas écrit (sauf le repère choisi) : il revient en zoomant.
- ✅ v2.10.0 (#316) : en liste (téléphone), chaque journée se termine par les idées de ce jour « pas encore au programme » (3 lignes puis « N autres ») et par « ＋ Ajouter à … », pour les 8 jours, en vue d'un jour comme en vue semaine. Le formulaire s'ouvre avec le jour et une escale du jour ; « Quoi », « Près de » et « Pourquoi », le reste sous « Plus de détails ». Après l'envoi, on reste dans la liste. Ce bloc ne dépend pas de « Propositions ». Rien pour le visiteur, un téléphone non relié, ni après la croisière.
- ✅ v2.11.2 (#327) : depuis ce formulaire, « Chercher un lieu » met la saisie de côté. Fermer la recherche (✕, « Fermer », Échap, toucher à côté, glisser vers le bas, « retour », croix du bandeau d'un point) y revient ; « Accueil » demande avant de la perdre (avec un point posé sur la carte, elle attend dans la recherche, même relancée) ; rien de saisi, la recherche se ferme. ✅ v3.3.1 (#330) : depuis une idée sans jour, « Chercher un lieu » demande avant d'abandonner la saisie qui attend, et ne la mêle plus au lieu choisi. ✅ v3.3.6 (#520) : sans réseau, « Chercher un lieu » ne quitte plus le formulaire, que l'idée ait un jour ou non ; un message dit que la recherche demande du réseau. Choisir un lieu remplace « Quoi », le genre et la position, mais garde le type, le lien, la photo et le « Pourquoi » saisis à la main. ✅ v4.4.10 (#528) : quand la recherche d'un mot tourne encore, échoue ou reste incomplète (réseau muet) depuis une idée déjà nommée, « Écrire sans chercher » et « Montrer l'endroit » gardent ce nom ; seul « Proposer « … » quand même » le remplace par le mot cherché. Un autre nom tapé dans la recherche et introuvable, ou pas encore cherché, remplace toujours l'ancien (#647). ✅ v3.11.2 (#521) : envoyer une autre idée depuis une journée ne fait plus disparaître celle qui attend : elle se rouvre aussitôt, avec un message.
- ✅ v2.18.0 (#242) : **carte détaillée par zone**. Un bouton « ⬇ Carte » (sur un téléphone, à côté de « Réduire » ; il s'efface le temps qu'un filtre est affiché, et sur un écran court quand les grandes fiches sont dépliées (et couché sur un très petit téléphone), la ligne en tête de la légende reste) ouvre une fenêtre qui encadre la zone et dit son poids (environ 10 Mo) avant tout téléchargement. Une fois reçue : côtes précises, villages et rues sous l'itinéraire, même sans réseau, et zoom bien plus près. Repères, routes et noms ne changent pas. La carte dessinée reste partout ailleurs : avant le téléchargement, si le fichier est abîmé ou effacé par le téléphone, ou sur un téléphone trop ancien. « Retirer de ce téléphone » libère la place. Une mise à jour de l'appli ne l'efface pas. En ligne, dézoomer franchement hors de la zone affiche le reste du monde, demandé à OpenFreeMap sans rien garder ; ce service voit alors l'adresse internet du téléphone et la région regardée. Rien ne lui est demandé sur la vue d'ensemble, ni sur une vue cadrée sur « Ma position » tant qu'on n'a pas retouché la carte. Données © OpenStreetMap ; ni profondeurs ni balisage : ce n'est pas une carte marine.
- ✅ v2.21.0 (#349) : les traits du programme de départ et des options longues ne passent plus sur la terre, ni sur la carte détaillée ni sur la carte dessinée. Seul le bout entre un repère posé à terre et l'eau la plus proche reste. Les distances changent de 0,1 MN au plus. Les trajets tracés par l'appli pour une escale ajoutée suivent la carte dessinée seulement.
- ✅ v2.24.3 (#374) : la route que l'appli trace seule vers une escale ajoutée ou déplacée contourne aussi, près des escales du voyage, les îlots et les pointes de côte que la carte dessinée oubliait (entre Meganisi et Skorpios, entre Kalamos et Kastos, à l'est de Skorpios, au sud d'Ithaque). Ailleurs, un trait calculé peut encore mordre un bout de côte sur la carte détaillée : il reste indicatif.
- L'avertissement d'approche d'Atokos se lit dans sa fiche (« À vérifier »). L'essai de l'afficher aussi sur les cartes (v2.2.1, #160) est retiré en ✅ v2.3.0, à la demande de François.

- ✅ v3.0.4 (#254) : chaque bouton posé sur la carte porte son mot (Chercher, Votes, Idée, Zoom, Dézoom, Ma position, Tout voir), « Légende » devient « Légende et filtres », « Équipage » et « Infos » sont écrits en haut, le samedi passé au port dit « à quai » (l'ancre ne veut plus dire que mouillage) et le téléchargement s'appelle « ⬇ Hors ligne ». Sur un petit téléphone (360 de large au plus, ou 700 de haut au plus) les boutons sont plus bas, l'échelle s'efface et « Hors ligne » quitte la carte (il reste en tête de la légende). 💡 quitte la carte sous 560 de haut (au lieu de 630). Chercher et Idée réunis en « Proposer » en v4.4.0 (#647).
- ✅ v3.0.4 (#470) : à l'ouverture d'une journée, la vue se décale ou dézoome pour qu'aucun repère du jour ne soit sous un bouton. Le crédit « © OpenStreetMap » de la carte détaillée est tout en bas à droite, sous les fiches (dans le coin de la carte sur grand écran).
- ✅ v3.0.4 (#373) : Skorpios, Egremni, Arkoudi et Gidaki sont placés sur l'eau, et les traits partent et arrivent au repère de leur escale, plus à terre. Les journées affichent les milles recalculés (mercredi environ 1 MN de moins, à vérifier à bord : Sarakiniko).
- ✅ v4.0.2 (#414) : au dézoom maximal, la carte ne bouge plus quand on dézoome encore (pincement, molette, boutons). Avant, elle continuait de glisser et la croisière sortait de l'écran. On peut toujours la glisser d'un doigt.
- ✅ v3.0.7 (#471) : les photos du bateau ont toutes la même hauteur ; dès qu'on fait défiler une fiche, le menu Skipper ou un voyage passé, un bandeau passe derrière « Accueil » et la croix ; aucun bouton ne touche ce qui le suit ; « ? » et « : » restent avec leur mot dans le quiz et « Eau et courses ».
- ✅ v3.0.7 (#473) : la frise des jours (carnet et voyages passés) tient sur une ligne qui défile ; dans les graphes de météo, un jour sans relevé est un tiret, expliqué une fois dessous ; après le retour l'accueil dit « Croisière terminée » ; « Mes voyages » range en « En cours », « À venir », « Terminé ».
- ✅ v3.0.7 (#498) : à l'ouverture d'une journée d'un voyage passé, la photo de tête est demandée en grand (la vignette s'affiche d'abord, et reste sans réseau).
- ✅ v3.0.7 (#476) : « Retirer du programme » est tout en bas de la fiche d'une escale, avec la même confirmation ; le menu Skipper est rangé en « L'équipage », « Le voyage », « Mon compte » (remplacé en 3.7.1, #583) ; « Rendre ces textes modifiables » remplace « Copier l'Ionienne dans la base ».

### Rester une nuit de plus (🧪 v4.6.0, 02/01/2027, #696)

- **À quoi ça sert** : à bord, on garde le mouillage une nuit de plus sans retoucher les journées une par une.
- Skipper seul : sur la carte d'une journée, « Rester à … une nuit de plus » (le lieu est la nuit de la veille). Pas sur le jour d'arrivée ni le jour du départ. Le vendredi, l'appli explique que le bateau doit rentrer.
- Avant de valider : la nuit, les escales qui sautent, les sorties à garder (cochées si elles partent de ce mouillage), les milles et alertes des jours suivants, les idées datées. « Annuler » ne change rien.
- Après : la journée s'appelle « On reste à … », sans horaires ; les escales sautées sont dans « Écartés » ; le lendemain dit « Horaires à revoir » tant qu'il n'est pas réenregistré. La nuit de la veille ne bouge pas.
- L'option longue disparaît pour tout le monde si la journée sur place est l'une des siennes ou celle d'avant.
- « Revenir comme avant » (réseau demandé) rend la journée d'avant, retouches comprises. Refusé si une escale sautée a été replacée ailleurs, ou si le lendemain est lui aussi sur place. Une journée retouchée depuis ne le propose plus, mais reste « sur place » tant qu'elle contient le lieu (pas de bouton « Rester », option longue toujours retirée).
- Deux skippers : l'aperçu se refait si le programme change, et refuse si le jour est déjà sur place. Validé sans réseau, le changement remplace à son arrivée ce qu'un autre a modifié entre-temps ce jour-là.
- Les proches voient la journée, sans l'état de retour : seule la date du geste leur est publiée.
- La liste « Jour » d'une fiche ne retire plus un lieu présent dans plusieurs journées.
- Comme toute modification du programme : impossible tant que l'appli, rouverte sans réseau, n'est pas synchronisée. Réseau coupé ensuite : le changement part au retour.
- Une journée au mouillage sans navigation dit « à l'ancre » (#698).

## Fiches

- ✅ v2.2.2 : les étiquettes des fiches et les couleurs de « Spots vérifiés » ne sont plus écrasées par les styles du quiz.

✅

**À quoi ça sert** : tout savoir sur une escale ou une activité avant d'y aller.

**Qui** : tout le monde. Seul le skipper modifie.

**Contenu**
- Escale : photo créditée, description, mouillage et fonds, ce qu'on trouve sur place, le bon plan, ce qui reste à vérifier.
- Activité (rando, visite, resto) : durée, distance, dénivelé, niveau, départ, à prévoir.
- Une petite carte des environs.
- Les idées de l'équipage près de ce lieu.

**Règles**
- Liens Navily et météo sur chaque fiche d'escale (pas sur les activités).
- ✅ v2.3.0 (#102) : « Voir dans Google Maps » sur chaque fiche, activités comprises. Sans réseau : « Google Maps : il faut du réseau ».
- ✅ v2.14.0 (#234, 26/12) : dix lieux ont un bouton « Fiche Google Maps » qui cherche leur nom (ports, quelques mouillages et visites). Renommé, ou déplacé de plus de 300 m environ, le lieu revient au point. Tous les autres lieux, et ceux ajoutés par le skipper : la position seule part dans le lien.
- ✅ v2.3.0 (#144) : notes d'équipage. Chacun a une note par escale ou activité (400 signes), lue par tout l'équipage avec son prénom. Corriger ou retirer la sienne ; l'enregistrer vide la retire. Seul l'écran réserve la sienne à chacun : dans la base, l'équipage peut écrire toutes les notes, comme pour les idées. Sans réseau, elle est gardée et part au retour. Le visiteur ne les voit pas.
- ✅ v2.15.0 (#333) : pour placer un lieu sur la carte (idée, déplacement d'une fiche, nouveau lieu), une épingle s'affiche : sur la position actuelle, ou à côté de l'escale choisie (à confirmer en la touchant ailleurs ou en la glissant), sinon au premier toucher. On la glisse ou on touche l'endroit, puis « Placer ici » ; « Annuler » garde l'ancienne position. Les cartes des escales et les boutons d'ajout sont masqués le temps de le faire. Un double toucher ou le zoom ne déplacent pas l'épingle, le bouton de recentrage y ramène ; « retour » et Échap valent « Annuler ». La recherche autour d'un point garde son toucher unique.
- Windy est toujours proposé ; Météo Consult en plus si un de ses points est à moins de 5,5 milles.
- Uniquement des photos réelles, jamais fabriquées par IA.

## Infos et météo

✅

**À quoi ça sert** : les réponses pratiques sur le voyage.

**Qui** : tout le monde (✅ v2.2.1 : le visiteur ne voit ni la rubrique Budget, ni les montants de « Trajet », « Le bateau » et « Spots vérifiés » ; cachés à l'écran, pas secrets : le code est public. Le tarif d'entrée d'un site reste sur sa fiche).

**Onglets** : trois onglets avec rubriques (v1.23.2), détaillés dans « Sécurité à bord et VHF ».

**Météo**
- Vent, rafales, mer, température, sur 7 jours, au mouillage choisi (données Open-Meteo).
- Loin du départ, ce sont les prévisions du jour, pour prendre la main.
- ✅ v2.2.0 : la prévision affiche le jour et l'heure de sa réception ; après 24 h, elle est signalée périmée (avec sa date). Sans réseau, la copie gardée reste affichée. Pendant la croisière, avec du réseau, la météo des nuits à venir est gardée d'avance.
- ✅ v2.2.0 : sur une fiche de nuit, une alerte de vent reste affichée même ancienne, avec son âge ; « pas de vent prévu du côté exposé » demande une prévision de moins de 24 h couvrant toute la nuit, de 18 h à 8 h, ou ce qu'il en reste.
- ✅ v2.2.1 : quand les données de mer manquent, l'écran le dit. Elles sont redemandées au retour du réseau, ou 2 minutes plus tard, au lieu de 30.
- ✅ v2.3.0 : le tableau passe avant les liens vers les autres sites (#144).
- ✅ v1.27 : sans réseau et sans prévisions gardées, le message est en français, sans détail technique.

### Photos en grand (✅ v2.4.0, #110)

- Toucher une photo du bateau, le plan, ou la grande photo d'une fiche ou d'une idée l'ouvre en plein écran, entière, avec son crédit ; les photos du bateau se feuillettent (‹ › ou, ✅ v2.21.0 (#302), en glissant le doigt ; rien au-delà de la première et de la dernière, ni quand la photo est agrandie). On pince pour zoomer. ✅ v2.21.0 (#302) : dans la bande, les photos en hauteur et le plan sont entiers ; téléphone couché, la photo prend la hauteur, la croix et les flèches passent sur les côtés. ✅ v2.8.4 (#111) : le plan montre le bateau entier, de la pointe avant à l'arrière. ✅ v2.8.4 (#300) : les 18 photos de l'annonce, puis le plan.
- ✕, Échap ou « retour » la ferment, et elle seule. Les vignettes du programme, de l'accueil et des listes gardent leur geste ; le lien d'un crédit reste un lien.
- Sans réseau, une photo jamais chargée le dit.

### Changer une photo du bateau (✅ v2.19.0, #299)

- Le skipper seul : photo du bateau en grand, « Changer cette photo » (puis légende, « Utiliser cette photo » ou « Annuler ») et « Remettre la photo d'origine ». Le plan ne se change pas. ✅ v2.21.0 (#302) : une photo en hauteur reste entière dans la bande aussi.
- ✅ v2.24.1 (#361) : pendant l'aperçu, « retour », Échap et la croix demandent « Fermer sans enregistrer ? » ; « Annuler » et la croix sans aperçu ne demandent rien ; hors ligne, pareil. Une photo reçue pendant la vue en grand garde la place du clavier.
- ✅ v3.3.3 (#383) : pendant l'aperçu, ouvrir le lien d'un autre voyage demande avant de recharger (refuser garde l'aperçu) ; le clavier reste sur un bouton (« Annuler » à l'apparition, puis « Changer cette photo ») ; « Préparation de la photo… » s'efface dès que l'aperçu s'affiche.
- La photo est réduite sur le téléphone (1600 points au plus, sans la position GPS) et rangée avec la fiche du bateau ; aucune règle nouvelle. Crédit « Photo : équipage ».
- L'équipage la voit, hors ligne aussi une fois reçue. Le visiteur garde les photos d'origine.
- Hors ligne : « pas encore envoyée » sous la photo, envoi au retour du réseau. Refus : la photo d'avant revient avec un message, si l'appli est restée ouverte.
- Limites : la dernière photo envoyée gagne, même envoyée tard ; restaurer une sauvegarde de la fiche du bateau remet les photos de cette copie et retire les plus récentes.

### Feuille de route à imprimer (✅ v2.4.0, #90)

- Bouton dans Infos › Trajet, avec une invitation d'équipage seulement (pas pour le visiteur).
- Une page à part : date du programme affiché (voir ci-dessous), une ligne par jour (escales, nuit quand elle est prévue, milles, option longue si elle est affichée), VHF et numéros publics d'urgence, « à vérifier » compris. Deux pages A4 au plus.
- Ni photo, ni note, ni horaire, ni prénom, ni contact privé, ni position, ni indicatif du bateau, ni prix, ni taxi.
- Tant qu'elle est ouverte, l'adresse ne porte plus la clé ; rien d'autre ne s'imprime.
- ✅ v3.3.10 (#228) : la feuille écrit « Programme reçu le » avec la date et l'heure de la dernière réponse du serveur, jamais l'heure d'impression, et ne dit plus « à jour ». Si l'appli sait qu'elle n'est pas synchronisée : « (non synchronisé) ». Programme jamais reçu : « Programme d'origine (non synchronisé) ».

## Retour et formulaires (v2.1.1, ✅)

- Sur Android, le geste ou le bouton « retour » ferme la fenêtre du dessus : journal, souvenir en grand, demande de prénom, fiche, espace équipage, infos, journaux. Quand plus rien n'est ouvert, il quitte l'appli, sauf dans le cas ci-dessous.
- ✅ v2.2.3 : avant et après la croisière, la carte ouverte par le bouton principal de l'accueil (« Découvrir le programme ») compte comme une page : « retour » ramène à l'accueil, un second quitte. Pendant la croisière (« Embarquer »), « retour » sur la carte quitte. Le jour et le filtre choisis restent quand on revient à la carte ; le zoom est recadré.
- Fermer un formulaire rempli (✕, « Annuler », « retour », touche à côté) demande confirmation. Un formulaire vide se ferme sans question. Le brouillon du carnet reste quand on ferme le panneau.
- ✅ v2.2.1 : dans l'espace équipage, tous les champs touchés restent quand un autre écrit. Changer d'onglet ou de rubrique, ou modifier une autre résa, demande confirmation si un formulaire est rempli.
- ✅ v2.2.1 : « Nouveau spot » depuis une journée en cours de modification ramène à cette journée, avec ses changements, que le spot soit enregistré ou annulé.
- ✅ v3.0.3 (#248) : la croix, le retour du téléphone et Échap font comme « Annuler » : on retrouve la journée telle que tapée. Dans la fiche du bateau, une information reçue ne remplace pas un champ que j'ai modifié, met à jour les autres, et changer de rubrique avec une saisie demande d'abord. Une nouvelle version de l'appli attend tant qu'une saisie ou un brouillon n'est pas enregistré, même panneau fermé.
- ✅ v2.2.1 : une donnée abîmée ne bloque plus un onglet : le champ illisible est vidé, une ligne sans texte est ignorée.

## Entrer avec son compte Google (#535, 3.4.0 et 3.4.1 ✅ ; nouvelle intro #546, 3.5.0 ✅)

Demandé par François le 28/12. Un lien suffit pour une croisière à venir, à condition de se connecter avec Google ; un voyage passé demande son accord.

- **Première ouverture** (#546, 29/12) : pleine page, tout de suite, sans nom de voyage ni de bateau. Quatre pages qui suivent le doigt, même parti d'un bouton, avec soleil, mer et bateau ; immobiles si le téléphone réduit les animations. 1. « Kairos » et ses deux sens, sans devise ; 2. « Avant et à bord » (programme, idées, sac, jeux, sans réseau) ; 3. « Après, les voyages restent » ; 4. l'entrée. « Suivant », retour, « Passer la présentation » et « Déjà inscrit ? Se connecter ». « Urgences » reste touchable.
- **Sur tablette couchée et ordinateur** (#545, 3.5.2 ✅, 29/12) : à partir de 1000 points de large sur 600 de haut, en paysage, la même intro devient une scène « depuis la mer » : une journée passe (aube, midi, fin d'après-midi, soir), des îles, le soleil et le bateau suivent le doigt ; le texte est à gauche, et les pages 2 et 3 montrent l'appli dans un cadre de tablette, avec un voyage inventé (dessiné, sans photo). La page d'ouverture prend le même ciel. Mêmes textes, mêmes boutons, mêmes chemins ; téléphone et tablette debout inchangés ; immobile si l'appareil réduit les animations.
- **Page d'ouverture** (#548, 3.5.1 ✅, 29/12) : à chaque lancement, la page Kairos attend qu'on touche « Entrer », grisé avec « Chargement… » tant que la connexion et le voyage ne sont pas prêts. Sans réseau, ou après cinq secondes, « Entrer hors ligne » ; sur un téléphone jamais entré, « La première fois, il faut un bon réseau ». « Urgences » reste touchable. Elle ne revient ni en retournant dans l'appli ni après un rechargement ; pas pour la démo ni les visiteurs.
- **Premier affichage** (#548, 3.5.2 ✅, 29/12) : la page Kairos est la toute première chose dessinée (l'accueil ne passe plus devant), sa police ne change pas sous les yeux, le voilier et les vagues bougent doucement (immobiles si le téléphone réduit les animations), et « Entrer » fond vers ce qui est dessous sans bloquer le doigt. Les photos de l'accueil ne changent pas derrière elle, ni juste après. « Urgences » touché pendant le chargement s'ouvre dès que l'appli est lue.
- **Entrée avec un lien** : « Ton invitation est reconnue » (dit seulement une fois la base lue), le compte Google et pourquoi, « S'inscrire avec Google » ou « Voir la démo ». Ensuite le prénom, prérempli.
- **Entrée sans lien** (#546), pour un téléphone qui n'a aucun voyage : « Rejoindre le voyage d'un ami » (coller son lien, qui rouvre sur l'invitation), « Revoir un ancien voyage » (« Mes voyages », connexion Google), « Voir la démo » ou « Plus tard » (l'accueil). Vue une fois. Pas pour un lien de voyage passé ni pour un téléphone qui en a gardé un.
- **Attente** (3.4.1) : après la fenêtre Google, le bouton dit « Connexion en cours… » jusqu'à l'entrée.
- **Infos sans accès** (3.4.1) : tant qu'on n'est pas entré (aucun voyage, ou présentation en cours sans prénom), seul « Sécurité » se montre. Ce n'est pas un secret : ces textes sont dans l'appli publiée.
- **Déjà à bord** : une seule connexion, demandée à l'ouverture, sur la seule page d'entrée ; le prénom est gardé.
- **Porte éteinte ou pas encore posée** (3.4.1, #546) : les trois premières pages restent, la troisième finit par « Commencer » ; ni Google, ni l'ancienne présentation en quatre pages.
- **Porte** : elle s'allume seule à la première ouverture du skipper (`portes/<clé>`), sans bouton. `off` posé à la main dans la base : tout redevient comme avant.
- **Qui a accès** (menu du skipper) : la liste, « Retirer » (l'adresse ne peut plus revenir), « Remettre », « Envoyer le lien », « Couper ce lien » (les déjà entrés restent). Un refus de la base est dit comme tel, pas comme une panne de réseau ; « Réessayer » allume aussi la porte.
- **Nouveau à bord** (4.2.0, ✅, 01/01, #636) : à l'ouverture (ou à la reprise de l'appli), le skipper voit sur l'accueil « <prénom> s'est inscrit avec Google », avec « OK, vu » et « Voir qui a accès » (qui vaut aussi « vu »). Jamais d'adresse sur l'accueil. La première fois, ceux déjà inscrits sont tenus pour connus. « Déjà vu » est gardé sur le téléphone : un autre appareil du skipper l'annonce de son côté. Personne retirée : plus annoncée. Hors ligne : rien. Équipier, visiteur et « passer en équipier » : rien.
- **Mail au skipper** (#636, installé le 02/01/2027) : le passage « Retours » du dépôt privé lit les inscrits et y ouvre une fiche « <Prénom> vient de s’inscrire sur Kairos » (« Nouveau à bord : <prénom> » jusqu'à la prochaine mise en production), que GitHub envoie par mail ; GitHub met le nom du dépôt devant le titre et le numéro derrière. Prénoms seuls ; une fiche par passage au plus ; GitHub ne tient pas l'horaire (un passage toutes les 3 à 8 h constaté). La recette et le skipper sont ignorés. Quelqu'un de retiré puis remis n'est pas réannoncé. Si la lecture ou la fiche rate, une fiche « Le robot des inscrits ne passe plus » est ouverte, une seule ; le relevé des remarques continue.
- **Entrer sans lien** (#551, 3.5.4 ✅, 29/12) : porte ouverte, le skipper propriétaire désigne une adresse Google (saisie, ou parmi ses anciens équipiers). Il lit « Attendu, pas encore entré », « Prévenir » (un mail avec l'adresse de l'appli et le compte attendu, sans nom de croisière) et « Retirer ». La personne se connecte avec cette adresse dans « Mes voyages » (ou « Revoir un ancien voyage » à la première ouverture), voit « Tu es attendu à bord » et « Embarquer » : la connexion est reprise, sans second passage par Google, et elle entre en équipière. Retirée, elle ne peut plus entrer ; la désigner de nouveau demande confirmation. En historique, la désignation n'ouvre rien. Couper le lien ne retire pas les désignations. Sans réseau, rien n'est enregistré. Si le téléphone est déjà à bord avec un autre compte Google, il le dit et ne le remplace pas.
- **Messageries** Facebook, Instagram, Line : la page propose d'ouvrir dans le navigateur.
- **Hors ligne** : la copie du téléphone reste lisible ; seul un refus du serveur ferme.
- **Voyage passé** : `#voy?v=…`, connexion, puis « Demander au skipper ». Il voit « N demande de lecture » sur sa liste, et « Accepter » (en « Invité ») ou « Refuser » dans « Partager ».
- **Démo** : ouverte depuis l'appli, elle offre « Me connecter » pour revenir.
- **Sauvegarde** : ni inscrits, ni retirés, ni code, ni demandes, ni l'état de la porte. Après une base perdue, le skipper rouvre la porte en ouvrant l'appli ; les retirés peuvent revenir avec le lien.

## Nom et icône (#537, 3.4.0 ✅)

L'appli s'appelle Kairos, avec une nouvelle icône (choix de François, 28/12).

Première page : « Kairos » dessiné lettre à lettre sous le grec « καιρός », le soleil à la place du « o », puis les deux citations (voir « Page d'ouverture »). Police GFS Didot embarquée, lisible hors ligne. Un lien envoyé montre un aperçu avec le mot dessiné seul.

## Rejoindre l'équipage

✅

Depuis la 3.4.0, la première ouverture est celle de « Entrer avec son compte Google » : elle remplace la fenêtre en quatre pages décrite ci-dessous (3.1.0 à 3.3).

- Ouvrir le lien d'invitation une fois : le téléphone s'en souvient.
- ✅ v2.21.0 (#346) : à la première ouverture, une seule fenêtre dit à quoi sert l'appli (la semaine jour par jour, idées et avis, sac et qui apporte quoi, lecture hors réseau après une première ouverture), puis demande le prénom. Il s'écrit : aucune liste de prénoms. « Je regarde d'abord » la ferme.
- ✅ v3.1.0 (27/12) : cette fenêtre montre quatre pages à faire glisser (ou par les points) : le voyage à venir et ce qu'on y ajoute, les jeux et leur quiz, les voyages passés, puis « Installe l'appli, crée ton compte » avec son bouton. Tant que l'appli n'est pas installée, l'accueil porte un grand bouton jaune « Installer l'appli » (pas en visiteur ni en démonstration) ; sur écran court ou téléphone couché, c'est une case jaune « Installer » dans la barre du bas. Sans compte Google, « Mes voyages » l'annonce en grand, en haut : « Connexion Google obligatoire ».
- ✅ v3.3.0 (#514) : à la première ouverture, les quatre pages se passent une à une avec « Suivant » (plus de glissement, ni « Je regarde d'abord »). Avant la quatrième, rien ne ferme la fenêtre : ni toucher à côté, ni Échap, ni « retour » (au pire, « retour » quitte l'appli et la présentation revient). À la quatrième : le champ prénom et une croix en haut à droite. « Urgences » reste touchable à toute page ; la présentation revient ensuite à la même page. Un geste qui demande un prénom avant la fin passe par elle. ✅ Depuis la 3.3.5, la relecture dans Groupe suit la même règle de fermeture, à partir de la page 1 ; « Urgences » la ferme pour de bon (elle se rouvre par le même bouton).
- Elle ne s'affiche plus une fois sa quatrième page vue (avant la 3.3 : une fois affichée), par téléphone et par voyage. Elle attend que les infos (urgences comprises), la fiche, l'espace équipage, l'aide d'installation ou le placement sur la carte soient fermés. Un téléphone qui a déjà un prénom ne la voit pas.
- Ensuite, « 👋 Qui es-tu ? » reste sur l'accueil tant qu'on n'a pas de prénom (ou que le skipper l'a retiré), et un geste qui en a besoin (vote, idée, quiz, carnet…) le demande puis reprend. Ouvrir l'espace équipage ne demande plus rien.
- ✅ v2.23.1 (#357) : un double toucher sur le bouton qui demande le prénom ne referme pas la fenêtre et n'actionne aucun de ses boutons (un second toucher au même endroit, aussitôt après, est ignoré).
- ✅ v2.27.6 (#381) : ce second toucher ne donne pas non plus la main au champ du prénom : le clavier ne monte que si on touche le champ exprès.
- 🧪 v4.4.18 (#690) : **prénom retrouvé**. Dans un voyage où ce téléphone ne sait pas encore qui on est : la fiche d'équipage qui porte mon compte est reprise ; sinon mon prénom d'un autre voyage (gardé sur le téléphone, ou retrouvé par le compte Google, qui ne lit que ses propres fiches et désignations) m'inscrit d'office si je suis connecté avec Google et que l'équipage a déjà du monde, ou si je crée le voyage (équipage vide). Limite connue : retiré de l'équipage (sans être banni), je suis réinscrit si j'ouvre le voyage sur un autre appareil. Prénom déjà pris par un autre compte, ou ni Google ni création : la case est remplie, je valide (« C'est toi ? » pour un homonyme). Rien pour un visiteur. Quelqu'un retiré sur un téléphone qui le connaissait : redemandé, comme avant. Aucune règle Firebase ni donnée nouvelle.
- On la relit dans Espace équipage › Groupe, « À quoi sert l'appli ? ».
- Ni le visiteur ni la personne sans invitation ne la voient.
- ✅ v1.27 : un lien collé dans « Rejoindre » garde sa clé entière, tiret compris (voyages d'essai).
- ✅ v2.2.1 : un lien d'invitation touché alors que l'appli est déjà ouverte est pris en compte (avec confirmation si une saisie est en cours).
- ✅ v2.2.1 : un prénom déjà pris demande « C'est toi ? ». Non : l'appli propose d'ajouter une initiale. Pas de question sur un téléphone déjà lié à cette fiche.
- Sans invitation : le programme, la carte et les fiches marchent quand même.
- ✅ v2.6.3 (#272) : sans invitation connue (cas d'une appli installée sur iPhone, qui ne reçoit pas le lien ouvert dans Safari), la première ligne de l'accueil dit « Tu n'es pas relié à l'équipage » et propose « Coller mon lien ». Un autre texte qu'un lien d'invitation : un message le dit et rien ne change. Hors ligne, la ligne ajoute qu'il faudra du réseau pour rejoindre. Ni l'équipier ni le visiteur ne la voient. En recette, le voyage d'essai créé tout seul compte comme non relié (sauf pour son skipper).
- ✅ v3.0.3 (#282) : un lien d'invitation coupé ne mène à aucun voyage. L'appli le dit dès que la base a répondu, laisse recoller le lien, et un téléphone déjà relié garde son voyage, son prénom et ses données. Tant que la base n'a pas répondu (sans réseau, ou réseau lent), le lien n'est jamais déclaré faux : l'accueil dit « Nouveau lien, pas encore vérifié » et propose « Revenir à mon voyage ». Un lien visiteur collé au même endroit ouvre la vue visiteur. Jamais pour le skipper, ni pour un lien avec le code skipper. Aucune règle de la base ne change. Le lien d'un second voyage n'est pas concerné : « Mes voyages » permet de le retirer.
- Le lien d'invitation donne accès aux listes : il ne se publie pas.

## Idées

✅

**À quoi ça sert** : proposer un mouillage, une plage, un resto, un bar, une balade, une visite.

**Qui** : toute l'équipe.

**Règles**
- ✅ v4.4.0 (#647) : **un seul écran « Proposer un lieu »**, le même depuis le bouton « Proposer » de la carte (qui remplace « Chercher » et « Idée »), la page Idées, le bas d'une journée et la fiche d'une escale. En haut, « Autour de » dit d'où l'on cherche (une escale, un point posé sur la carte, ou toute la zone). Autour d'une escale ou d'un point, la carte reste visible au-dessus de la liste avec un cercle : 3 MN d'abord, « Chercher plus loin (8 MN) » ensuite (les sites à voir de Wikipédia s'arrêtent à 5 MN). Chaque ligne dit sa distance à vol d'oiseau ; sans point de départ, depuis l'escale la plus proche. Un nom tapé cherche dans toute la zone, du plus près au plus loin du point de départ. Rien trouvé ou sans réseau : « Proposer « … » quand même », « Écrire sans chercher » ou « Montrer l'endroit sur la carte ».
- ✅ v4.4.5 (#666) : « Google Maps » d'un lieu trouvé cherche son nom et son adresse quand la rue et la commune sont connues, sinon le point exact ; un lien déjà enregistré sous l'ancienne forme mène au point (rien n'est réécrit en base). Une étiquette de distance qui cacherait un numéro, l'épingle ou une autre étiquette se place ailleurs ou n'est pas dessinée.
- ✅ v4.4.5 (#668) : dans la modification d'une journée, « Nouveau spot » ouvre le même écran de recherche, autour de l'escale du soir, avec en plus « Ports & marinas » et « Baies ». Le lieu choisi remplit nom, type, position, phrase et photo (son crédit dans « Le bon plan »). « Montrer l'endroit sur la carte » place l'épingle à la main. Fermer ramène à la journée telle que tapée. Un commerce n'est jamais une nuit, et les genres de commerce ne sont pas proposés pour un spot ; pendant la recherche, la carte ne mène pas ailleurs.
- 🧪 v4.4.20 (#689) : la fiche d'un nouveau spot complète les cases vides (« Description » : article Wikipédia dont le titre est dans le nom du lieu ; « Sur place » : restos, supermarchés et boulangeries OpenStreetMap à environ un kilomètre) et l'écrit dans « À vérifier ». « Mouillage & fonds » n'est jamais rempli. Jusqu'à six photos Wikimedia Commons autour du lieu, au choix, avec crédit dans « Le bon plan », qui part avec la photo. Hors ligne, rien n'est rempli et la fiche s'enregistre ; « Annuler » ne garde ni spot ni photo. « Chercher sur Navily » ouvre une recherche web avec le nom du lieu (pas de lien direct connu). « Prendre une photo de mon téléphone » est proposé dès la création.
- ✅ v4.4.0 (#647) : la fiche d'une proposition neuve est courte (nom, endroit, type, jour, genre, « Pourquoi »), le lien et la photo se déplient. Elle s'ouvre en haut, y compris après « Placer ici » (#641). « Chercher ou changer de lieu » garde la saisie et le point posé (#642).
- Une idée a un nom, un type, et un lieu (une escale ou un point sur la carte). Note, lien et photo sont facultatifs.
- ✅ v2.24.1 (26/12, #380) : un lien qui contient une apostrophe est gardé (affiché avec `%27`, même page), y compris sur les idées déjà enregistrées. À la saisie, `http://` devient `https://` ; un lien avec un espace, des guillemets ou des chevrons reste écarté.
- ✅ v3.3.9 (#385) : une adresse tapée à la main (idée, réservation, lien Navily et lien d'image d'une fiche) qui commence par « Https:// » avec une majuscule est reconnue. Une adresse que l'appli ne peut pas garder (espace, guillemets, chevrons) n'est plus enregistrée sans elle : un message le dit et la saisie reste (idée, fiche du skipper ; une réservation la garde telle quelle). Un lien Navily avec une apostrophe est gardé.
- ✅ v2.10.0 (#316) : une simple idée peut avoir un jour, l'un des 8 ; une escale proposée, du dimanche au vendredi (l'envoi est refusé un samedi, sans effacer le choix). Le jour se lit dans la liste et sur la fiche, et « Ajouter au programme » le reprend. Pour une simple idée, le formulaire dit « L'équipage et les proches qui ont le lien pourront la voir » ; les proches ne reçoivent pas le jour.
- ✅ v3.6 (#224) : une idée qui devient une escale garde à part son genre (resto, bar, plage…). Repassée en simple idée, « Modifier » le montre coché, même après plusieurs changements d'escale. Tant qu'elle est une escale, son dessin ne change pas. Les genres perdus avant ne reviennent pas ; les proches ne reçoivent pas ce champ.
- ✅ v2.4.0 (#119) : un seul choix de type (simple idée, nuit au mouillage, escale au port, bain et pause ; « port de base » reste au programme du skipper). Le genre ne se demande que pour une simple idée, sans « Mouillage » sauf à une ancienne idée qui le porte. Le dessin (liste, fiche, carte) suit le type. Modifier une idée déjà retenue ne change pas le programme, et l'écran le dit.
- La recherche trouve un lieu dans toute la zone de la croisière (OpenStreetMap, Wikipédia).
- La photo vient de Wikimedia Commons autour du lieu, ou de la galerie du téléphone (elle est réduite).
- Chacun soutient avec 👍. L'auteur a le sien d'office. Les idées les plus soutenues sont en tête.
- Modifier ou supprimer : l'auteur ou le skipper.
- ✅ v1.26 : supprimer n'efface plus. L'idée va dans « Écartés (N) », une liste repliée en bas des Idées, sans votes. Elle quitte la carte, les listes et les compteurs. « Remettre » (auteur ou skipper) la rend avec sa photo, sa note et ses votes. Si elle était au programme, l'escale y reste. Les visiteurs ne voient pas cette liste.
- ✅ v1.26 : « Chercher des idées », « Où : un point sur la carte » : toucher la carte montre les lieux à moins de 3 MN (8 avec « Chercher plus loin », depuis la 4.4.0) (restos, bars, plages, lieux de Wikipédia), du plus près au plus loin, avec leur distance, en liste et en repères numérotés. « Proposer » prépare l'idée. Sources libres : ni notes ni avis du public. Il faut du réseau ; sans réseau, un message le dit et le point reste et les lieux déjà trouvés aussi. Rien n'est enregistré.
- ✅ v2.22.1 (26/12) : la recherche interroge deux services (lieux d'OpenStreetMap, Wikipédia). Quand l'un ne répond pas, ou échoue, les résultats de l'autre s'affichent avec « Liste incomplète » et « Réessayer », après une seule attente de 10 s au plus par service muet. « À voir » sur tout le parcours garde les escales qui ont répondu. Aucun service : « Il faut du réseau ». Hors ligne : dit tout de suite.
- ✅ v3.11.6 (#379) : un mot ou un genre déjà cherché au même endroit n'est pas redemandé au service des lieux d'OpenStreetMap : sa réponse reste en mémoire tant que l'appli est ouverte, rien n'est écrit sur le téléphone. Une demande ratée n'est pas gardée ; hors ligne, c'est dit tout de suite. Autour d'un point, le message « Ce genre n'a pas pu être cherché » s'efface quand on change de filtre ou qu'on vide « Autre genre » ; « Il faut du réseau » reste.
- ✅ v2.16.1 (#247) : la liste des lieux reste à l'écran quand le programme ou une journée change ailleurs. Sans réponse du réseau, la recherche (mot, genre ou point) s'arrête au bout de 10 secondes environ avec un message et « Réessayer ».
- ✅ v1.27.1 : la distance est écrite aussi sous les repères de la carte (quand ils sont trop serrés, seule la plus proche s'affiche : zoomer). Les genres (restos, plages…) trient les lieux autour du point sans le perdre.
- ✅ v1.27.1 : après avoir posé le point, on reste sur la carte ; l'épingle rouge se déplace en la faisant glisser, les distances suivent et la recherche repart. La liste s'ouvre par le bandeau « Liste ».
- ✅ v1.27.1 : chaque résultat de recherche a une photo libre avec son crédit et un court descriptif (Wikipédia, champs d'OpenStreetMap). Sans photo du lieu, une photo prise à moins de 150 m est montrée et signalée « prise à proximité ». Quand il n'y a rien, c'est écrit. Le nombre d'avis Google n'est pas affiché (clé payante).
- ✅ v1.27.2 : l'épingle se pose aussi depuis la carte : bouton « Proposer » de la carte depuis la 4.4.0, ou doigt tenu une demi-seconde. Pas pour les visiteurs.
- ✅ v3.0.4 (#474) : la loupe « Chercher » de la carte ouvre la recherche par nom, avec « 📍 Chercher autour d'un point de la carte » juste dessous ; fermer la recherche rend la carte telle quelle ; sans réseau, l'écran le dit. Remplacé en v4.4.0 par « Proposer un lieu » (#647).
- ✅ v1.27.2 : genres en plus (glaces, courses, boulangerie, pharmacie, distributeur, carburant) et champ « Autre genre » (plongée, crêpes…), sur tout le parcours, autour d'une escale ou de l'épingle. Les mots français courants sont compris ; les autres sont cherchés tels quels.
- ✅ v1.27.2 : sans photo à moins de 150 m, une photo prise jusqu'à 4 km est montrée, signalée « vue du coin, pas ce lieu » ; certains coins n'en ont aucune. Les restos n'ont presque jamais leur propre photo libre. Le site du lieu est proposé quand OpenStreetMap le connaît.
- Le skipper peut ajouter une idée au programme. Elle reste dans la liste, marquée « au programme ✓ ».
- ✅ v2.11.3 (#325) : la fiche « Nouveau spot » d'un resto ou d'un bar n'a qu'une liste « Jour », et le jour choisi est gardé, sur toute fiche, même après « Déplacer sur la carte ».
- ✅ v2.24.1 (#331) : sur la fiche d'un resto, la liste « Type » prend toute la largeur ; rando et escale gardent leurs deux colonnes.
- ✅ v3.3.3 (#384) : les cases du formulaire suivent le « Type » dès qu'on le choisit, sans perdre la saisie. Un resto n'affiche ni durée, distance, dénivelé, niveau, « À prévoir » ni tracé de rando (fiche, listes, carte) ; ces valeurs restent enregistrées et reviennent si la fiche redevient une rando.

- ✅ v3.2.0 (#416) : un double toucher sur « OK » de « Nouveau dans l'appli » ne touche rien derrière ; « OK, vu » retire l'annonce même si la mémoire du téléphone est pleine ; texte agrandi, la fenêtre défile.
- ✅ v3.2.0 (#449) : à partir de 10 idées, un menu « Voir » à côté de « Proposer » n'en montre qu'une famille (Manger et boire, Se baigner, Marcher et visiter, En bateau, Autres), avec « N sur M · Tout voir ». Les « Écartés » suivent. Le choix reste après un vote et s'oublie en quittant la page. Une idée écrite sans genre va dans « Autre ».
- ✅ v3.2.0 (#355) : dans Équipage, cinq ronds sous chaque prénom, un par super badge, en couleur s'il est gagné ; les toucher dit lesquels restent à gagner. Remplacé par les trois rangées de la 4.4.0.
- ✅ v4.4.0 (01/01/2027), **13 badges dans l'équipage** : trois rangées sous chaque prénom. « Quiz » (les cinq super badges), « Manœuvres » (cinq ronds, chacun pour deux familles de niveaux entières en catamaran : manettes et tenir-pivoter, pare-battages et amarres, pendilles et marinero, ports à l'aveugle et trafic, ancre et mouillage) et « Nœuds » (huit, chaise, cabestan). Les petits pictogrammes et le compte disparaissent. Toucher les ronds déplie la carte : ce qui est gagné, puis ce qui reste. Tant que les manœuvres des autres ne sont pas reçues, leur rangée montre « … ».
  - Nœud : badge quand il est fini « De mémoire » avec une erreur au plus, sans « Montre-moi ». Il est noté avec les badges du quiz sur la fiche d'équipage (hors ligne, prénom donné plus tard et téléphone prêté se comportent pareil), marqué ✓ sur la page Nœuds, et compté sur « Mes badges » (34 au total).

## Votes

✅

- Tout le monde peut lancer un vote : une question, de 2 à 8 choix.
- ✅ v3.0.3 (#472) : un choix écrit deux fois (majuscules et espaces à part) ne compte qu'une fois. S'il n'en reste qu'un, l'appli en demande un second et garde la saisie.
- Une voix par personne. On la change en touchant un autre choix, on l'annule en retouchant le même.
- On voit qui a voté quoi.
- Clore, rouvrir ou supprimer : l'auteur du vote ou le skipper.
- ✅ v2.27.1 (#370) : quand le skipper retire quelqu'un de l'équipage, ses votes, ses 👍 et ses 👎 ne sont plus comptés ni nommés (sondages ouverts et clos, idées, carte), et un objet qu'elle apportait redevient libre. Rien n'est effacé : en réécrivant le même prénom, elle retrouve tout, sauf un objet que quelqu'un d'autre a pris entre-temps (et sauf un prénom écrit sans aucune lettre latine, qui est repris comme une nouvelle personne). Cela vaut aussi pour les 👍 et 👎 des escales. Le résultat d'un sondage clos peut donc changer. Tant que la liste d'équipage n'est pas arrivée (première ouverture, hors ligne), rien n'est retiré des totaux.

## Qui apporte quoi

✅
- ✅ v2.16.1 (#245) : sur « Je prends » / « Je lâche », un choix de vote, 👍 et 👎, un second toucher dans la demi-seconde, sur le même bouton ou au même endroit de l’écran (la liste a pu bouger), est ignoré : toucher deux fois vite ne défait plus le choix.

- Tout le monde ajoute un objet utile à bord.
- « Je prends » : l'objet est à ton nom. Toi seul as le bouton « Je lâche ».
- Tout le monde peut supprimer une ligne (avec confirmation).

## Résas et infos

✅

- ✅ v3.0.3 (#472) : la rubrique montre la liste ; le formulaire ne s'ouvre qu'avec « Ajouter une info » ou « Modifier », et « Annuler » le referme. Une info reçue pendant la saisie ne le ferme pas.
- Vols, taxi, location, hébergement, bateau, autre.
- ✅ v2.3.0 (#150) : la liste d'abord ; une adresse longue se coupe.
- ✅ v3.3.7 (#526) : les lignes datées d'abord, par date et heure ; celles sans date ensuite, dans l'ordre d'ajout.
- Par ligne : quoi, quand, pour qui, n° de réservation, téléphone, lien, note.
- Modifier ou supprimer : l'auteur ou le skipper.
- ✅ v3.12.1 (#484) : « Enregistrer » n'envoie que les champs que tu as changés (et remet d'aplomb une adresse sans « https:// » ou une personne retirée de l'équipage) ; ce qu'un autre a changé ailleurs entre-temps reste. Si vous avez changé le même champ, l'appli montre sa version et demande : garder la sienne (tes autres changements sont enregistrés) ou écraser avec la tienne. Une ligne supprimée ailleurs sans que ton téléphone le sache encore ne revient pas : l'appli dit que le changement n'a pas été enregistré. Limite : deux téléphones hors ligne ne peuvent pas le voir ; sur un même champ, la dernière écriture arrivée gagne.
- Jamais de passeport, de carte bancaire ni de mot de passe : tout l'équipage voit la liste.

## Menu du skipper

✅ v2.23.0 (#363)

**À quoi ça sert** : retrouver depuis l'accueil les commandes générales du skipper, au lieu de les chercher dans Équipage.

**Qui** : le skipper seul. L'équipage, les visiteurs et le mode équipier ne voient rien.

**Règles**
- Bouton « Skipper » (liseré doré, ⚓) à côté du bonjour de l'accueil, présent dès l'ouverture, même sans réseau. Un long prénom est coupé. Il porte le nombre de propositions de carnet à relire, rien à zéro.
- L'écran « Skipper » réunit : annonce à l'équipage (publier, retirer), carnet à relire, « Ce qui sert » (#238), lien visiteur, « Voir comme mes proches », connexion Google, « Passer en équipier ».
- Ces commandes ne sont plus dans l'onglet Équipage, qui garde un bouton « Menu skipper », la liste des annonces en lecture, le lien d'invitation et la croix pour retirer un équipier.
- Rien n'est publié, créé ni partagé à l'ouverture de l'écran. Les modifications de fiches et de journées restent sur place.
- « Retour », Échap ou ✕ ramène là d'où l'on venait (l'accueil ou Équipage), toucher le fond gris ferme tout ; une annonce commencée est protégée. « Espace équipage » ne rouvre jamais ce menu et garde sa rubrique.

### En rubriques et pages (✅ v3.7.1, #583)
- La page s'ouvre sur six rubriques : Annonce à l'équipage, Accès, Carnet (avec le nombre à relire), Le voyage, Ce qui sert, Mon compte. Aucune commande n'a disparu.
- Une rubrique à plusieurs pages ouvre leur liste (Accès : L'équipage, Les proches, Lien visiteur ; Le voyage : Textes et photos, Historique, Voyages passés), sinon sa page s'ouvre tout de suite. « Ce qui sert » s'ouvre en un geste.
- Retour nommé (« ‹ Skipper », « ‹ Accès »), et le « retour » du téléphone remonte d'un cran à la fois ; du sommaire, il ferme la page comme avant.
- 🧪 v4.4.17 (#590) : dans « Modifier le voyage », les deux boutons retour (en haut et dans l'écran) nomment le même écran, celui où ils mènent : « ‹ Textes et photos », « ‹ Le voyage », ou la rubrique depuis un texte. En grand écran, le bouton du haut ne suit pas ces crans : il garde le nom de ce qu'il ferme vers (« Accueil », ou « L'équipage » si le menu a été ouvert de là).
- Ce qui est tapé reste quand on change de page.
- En grand écran : ce menu à gauche, à la place des rubriques du voyage, et la page à droite.


## Onglet Équipage

✅

- La liste de l'équipage, le prénom de ce téléphone (modifiable), le partage du lien d'invitation, l'installation de l'appli, le journal technique.
- Une pastille indique si les données sont synchronisées.
- ✅ v1.21 : l'espace a 4 onglets qui tiennent sur un petit téléphone : Idées (idées, votes), Listes (qui apporte quoi), Groupe (équipage, résas et infos) et Jeux (Brevet du mousse, v1.24 ; « Jeu » avant le #533). Les rubriques sont sur une seconde ligne ; les compteurs d'un onglet additionnent les leurs.
- ✅ v2.16.0 (#275) : les onglets (Idées, Listes, Groupe, Jeux) et leurs rubriques gardent la même place avant, à bord et après. Seule l'ouverture suit la période : les idées en préparation, les résas et infos à l'approche, à bord et après ; ensuite, la dernière rubrique quittée tant que l'appli reste ouverte.
- ✅ v3.0.7 (#475) : en haut de l'onglet Jeux, « Jouer la série suivante » ouvre directement la première série où il reste à gagner ; tout joué, le bouton disparaît.
- ✅ Un seul nom (#533) : l'endroit s'appelle « Jeux » partout (pastille de l'accueil, onglet, première ouverture, texte partagé, retour de la manœuvre, « Ce qui sert », guide de la démo) ; « quiz » ne désigne plus que les questions (« Le grand quiz », « Quiz du bord »).
- ✅ v2.6.0 (#50) : « Affichage » : Auto (comme le téléphone), Clair ou Sombre, gardé sur ce téléphone, carte et journal des versions compris, sans éclair de l'autre couleur à la réouverture, hors ligne aussi. Le choix est là même sans invitation. Les visiteurs restent en Auto et n'ont pas ce choix. La barre système du téléphone garde sa couleur ; la feuille de route reste une page blanche.
- ✅ v1.24 (24/12) : la caisse de bord et la liste de courses sont retirées (Tricount et Listonic le font mieux). Ce qui avait été saisi reste dans la base et dans les sauvegardes, mais ne s'affiche plus. L'appli retient la rubrique quittée.

## Annonces

✅

**Qui** : le skipper publie, tout le monde lit.

**Règles**
- 400 caractères au plus.
- Sur l'accueil, les non lues défilent une à une, chacune avec « OK, vu ». C'est retenu sur le téléphone.
- Après 30 jours, une annonce quitte l'accueil.
- ✅ v2.13.1 (#322) : sur un petit téléphone, une annonce qui ne tient pas en entier défile dans son cadre, avec une ombre au bas qui dit qu'il y a une suite ; courte, rien ne change.
- Les 5 dernières restent listées dans l'onglet Équipage, et nulle part en tête des autres onglets.
- Le skipper publie et retire depuis son menu (✅ v2.23.0).
- Pas de notification sur le téléphone : il faut ouvrir l'appli.

## Mode skipper

- ✅ v2.2.2 : l'éditeur de journée dit qu'un trajet nouveau contourne la terre.

✅ · connexion Google ✅ (ticket #8)

**À quoi ça sert** : tenir le programme à jour pour tout le monde.

**Ce qu'il permet**
- Modifier une fiche, ajouter ou retirer un spot, le déplacer sur la carte.
- Modifier une journée : titre, horaires, ordre des étapes. Un trajet nouveau est calculé en contournant les terres, à titre indicatif.
- ✅ 27/12/2026 (#465) : quand je retire une étape, change l'ordre ou la nuit, puis enregistre, le trait, les milles et le départ du lendemain suivent, premier samedi compris. La base ne se supprime plus : le bateau en part et y revient ; sa fiche dit comment partir d'ailleurs (changer son nom, la déplacer sur la carte). Si elle l'avait été, elle revient seule ; avant, cette suppression figeait tous les trajets.
- Revenir au programme d'origine pour une journée.
- ✅ v2.15.1 (#159) : si un autre skipper a changé la journée pendant que tu la modifiais, l'enregistrement montre sa version et demande : garder la sienne, ou écraser avec la tienne. Une résa supprimée ailleurs pendant sa modification ne revient pas toute seule : la saisie reste, avec « Ajouter ». Limite : deux téléphones hors ligne ne peuvent pas le voir, la dernière écriture arrivée gagne.
- Publier les annonces, gérer le lien visiteur, retirer quelqu'un de l'équipage.
- ✅ v2.3.0 (#80) : tout ce que lui seul peut faire porte un liseré doré et ⚓, expliqué une fois dans Équipage. Ce que l'auteur d'une idée ou d'une résa peut faire aussi ne le porte pas.
- ✅ v2.20.2 (#340, 26/12/2026) : au carnet aussi. Portent le repère « Publier », « Publier les N », « Écarter », pour un souvenir publié « Modifier », « Enregistrer », « Retirer le lieu » et « Retirer du carnet », le « Publier » de sa feuille d'ajout, l'« Enregistrer » de la météo, et au livre de bord « On est là », « ＋ Noter », « Retirer » et « Enregistrer ». Modifier ou retirer une proposition ne le porte pas : son auteur le peut.
- ✅ v3.3.4 (#371, 28/12/2026) : si la proposition qu'il corrige est publiée depuis un autre appareil, « Enregistrer » prend le repère aussitôt, sans effacer la saisie.

**Comment on le devient**
- ✅ Par un lien skipper, à garder pour soi.
- ✅ Par un compte Google, enregistré une seule fois. Une confirmation s'affiche avant, car c'est définitif. Il remplace alors le lien skipper.

## Mode visiteur

✅

**À quoi ça sert** : montrer l'appli à un curieux, sans rapport avec le voyage.

**Règles**
- Lecture seule : programme, carte, fiches, météo, idées sans les prénoms.
- Ni équipage, ni votes, ni résas, ni prix, ni 👍. ✅ v2.14.0 (#256) : la photo prise par un équipier ne part plus dans la vitrine ; à sa place, une photo d'exemple libre de droits (Wikimedia Commons), avec son auteur, sa licence et ce qu'elle montre vraiment (« photo d'exemple : … »), la même à chaque fois pour une idée. Les titres et les notes des idées partent tels qu'écrits. Aucun prénom sur la page du bateau. La vitrine déjà en ligne est remplacée à la prochaine publication par l'appli du skipper ; d'ici là, l'appli à jour n'y montre plus les photos.
- Le visiteur donne son prénom (facultatif), gardé sur son téléphone seulement. Il n'est pas inscrit dans l'équipage.
- La vitrine se met à jour quand le skipper modifie le programme.
- ✅ #157 : seul le skipper peut créer, changer ou couper le lien visiteur, dans l'appli et dans la base (règle publiée le 25/12/2026).
- Le skipper peut couper le lien quand il a du réseau. ✅ v2.2.1 : « coupé » ne s'affiche que si la base l'a confirmé ; sans réseau, l'appli dit que le lien n'est pas coupé ; sans confirmation, qu'il marche peut-être encore ; et on peut réessayer. Le téléphone d'un autre skipper, resté hors ligne, ne peut pas le rouvrir s'il a lui aussi la 2.2.1. À sa prochaine ouverture avec du réseau, un téléphone qui avait déjà ouvert le lien ne voit plus les modifications du skipper, seulement le programme d'origine.
- ✅ v2.2.1 : un visiteur qui rouvre l'appli par l'icône reste visiteur. Un téléphone de l'équipage qui a ouvert un lien visiteur revient à son équipage. Sur iPhone, l'appli installée ne connaît pas le lien ouvert dans Safari.

## Voir comme mes proches

✅ v2.7.0 (#31), 4.4.8 (attente pendant la lecture)

**À quoi ça sert** : le skipper vérifie ce que ses proches voient, sans chercher le lien.

**Règles**
- Bouton dans le menu du skipper (✅ v2.23.0 ; avant, dans Équipage), à côté du lien visiteur, pour le skipper seul. Grisé sans réseau, avec « Réseau nécessaire ».
- L'appli envoie d'abord la dernière version à la vitrine, puis ouvre la vraie vue visiteur, avec « Aperçu · Revenir ».
- « Revenir », ou « retour » d'Android depuis l'accueil, ramène en skipper, sur son menu. Appli fermée puis rouverte : skipper.
- Sans lien visiteur, l'appli demande avant d'en créer un ; il n'est envoyé à personne.
- L'aperçu n'écrit rien dans la base, ne demande pas de prénom et reste en affichage Auto.
- Panneau quitté ou texte commencé pendant la préparation : l'aperçu est annulé, rien n'est perdu.
- Tant que le programme, les idées, le lien et le voyage ne sont pas relus dans la base, rien n'est publié ni créé. En cas d'échec, on reste en skipper avec la raison.
- ✅ 4.4.8 : touché pendant cette lecture (juste après l'ouverture ou un « Revenir »), le bouton patiente 8 secondes au plus, puis continue seul. Hors ligne, ou si rien n'arrive : « Pas encore synchronisé ». Même chose pour « Partager le lien visiteur » et, côté proches, « Créer », « Envoyer » et « Voir comme eux ». Un voyage illisible garde son message. Parti du menu du skipper pendant l'attente : rien n'est partagé. Si le téléphone refuse d'ouvrir le partage après l'attente, l'appli le dit et le toucher suivant partage.
- Une adresse d'aperçu transmise à un proche ouvre la vue visiteur ordinaire.
- En recette, c'est la vue de la recette, jamais celle de la vraie appli.

## Démo à partager (#345)

Mise à jour le 26/12, v2.24.3 ✅.

- Adresse à part : celle de l'appli suivie de `demo/`. Le lien visiteur actuel n'est pas touché ; son remplacement viendra dans une seconde version.
- La vraie appli, avec ses écrans, et deux voyages inventés : les Ioniennes réduites à 3 jours, et 2 jours à Naples (photos sans personne).
- Entrée « Mes voyages » en liste, ou en carte par le petit bouton ; choix « En équipier » ou « En skipper ». Les autres voyages affichés sont inventés et ne s'ouvrent pas.
- Visite guidée en quelques étapes, sans rechargement ; « Essayer » la range, l'onglet « DÉMO · visite » la rouvre.
- Rien n'est gardé sur le téléphone ni envoyé à notre base : mémoire de la seule page, pas de copie hors ligne, ni carte à télécharger. La météo et les polices viennent de leurs services, comme dans l'appli. Il faut du réseau pour l'ouvrir.
- Bateau, vol, budget et eau sont inventés (fiches de `donnees/demo/` à la place des vraies) : ni nom du bateau loué, ni annonce, ni prix. Escales, lieux et numéros d'urgence publics restent réels.
- ✅ v4.4.9 (02/01) : sans réseau, changer de voyage ou de rôle (« ⛵ Voyages », « Terminer », un voyage de « Mes voyages ») ne recharge pas la page : un message dit qu'il faut du réseau. Sous 360 px de large, la languette « DÉMO · visite » passe au bord gauche, sous les boutons de la carte (#413).
- N'y sont pas : l'installation, les liens à partager (invitation, visiteur, skipper), « Voir comme mes proches », « Passer en équipier », « Une remarque », la feuille de route à imprimer, et les numéros d'urgence sur Naples.
- Revenir à l'adresse de la démo ramène à « Mes voyages » ; recharger garde le rôle et le voyage.
- ✅ v2.25.1 (26/12) : photos de Naples en copies réduites (1 200 px au plus), sans données cachées. Vraie carte détaillée (#242) affichée d'elle-même, sans bouton ni téléchargement à gérer : le téléphone ne lit que les morceaux affichés et ne garde rien ; aucun appel à la carte du monde. Naples a sa zone à elle (`donnees/demo/zones.js`), que l'appli ne connaît pas. Sans affichage 3D, sans réseau ou si les morceaux n'arrivent pas, la carte dessinée reste entière ; pas de dézoom au-delà de la croisière.

## Passer en équipier

✅ v2.17.0 (#297)

**À quoi ça sert** : le skipper utilise son appli comme un équipier, avec son prénom et ses votes, pour voir ce que les autres ont.

**Règles**
- Bouton « Passer en équipier » dans le bloc « Mode skipper » du menu du skipper (✅ v2.23.0 ; avant, dans Équipage). Il marche hors ligne.
- L'appli se recharge sans les boutons de skipper. Les votes, listes et propositions faits ainsi sont réels, sous son nom ; sa fiche garde « · skipper ».
- Un bouton fixe « Mode équipier · Redevenir skipper » rend tout, sans se reconnecter. Appli vraiment fermée puis rouverte : skipper. Une fenêtre que le téléphone restaure peut rester en équipier, bouton visible.
- ✅ v2.24.2 (#358) : le bouton ne couvre aucun autre bouton à l'accueil ni sur les fenêtres, petit écran compris : elles s'arrêtent au-dessus de lui et défilent.
- Les droits sont retirés à l'écran seulement : ce n'est pas une protection, la base reconnaît toujours le skipper.
- Pendant ce mode, ses gestes ne sont pas comptés, et la vue des proches comme la météo du carnet attendent son retour.
- Le mode ne vaut que pour ce voyage. Une saisie en cours est confirmée avant de recharger ; pendant une publication du carnet, le changement est refusé.

## Hors ligne et mises à jour

- ✅ v2.2.2 : les modifications encore en attente d'envoi font partie du programme gardé sur le téléphone (une journée remise à l'origine le reste après relance). « Partiront au retour du réseau » ne s'affiche que s'il y a des modifications en attente. ✅ v2.27.5 (#186) : une suppression seule en fait partie (le téléphone la note jusqu'à la réponse de la base, même après fermeture de l'appli) ; la consultation hors ligne n'affiche rien, et une suppression refusée donne le message d'échec (tant que l'appli est restée ouverte). La police vient après : elle ne retarde jamais l'ouverture. La démo (`?local`) n'appelle jamais la base, visiteur compris. ✅ 26/12, v2.21.0 : comme la vraie base, elle refuse de modifier une fiche absente (message d'échec, rien de créé).
- ✅ v3.0.3 (#423) : une modification faite sans réseau, puis refusée par la base après la fermeture de l'appli, est annoncée à la réouverture (« Échec : un changement fait plus tôt n'a pas été enregistré », avec ce que c'était). Le téléphone compare ce qu'il avait écrit à ce que la base contient ; s'il ne peut pas la lire, il ne dit rien et réessaie. ✅ v4.4.11 (#485) : le prénom et les scores du quiz sont couverts ; les refus de plusieurs voyages sont dits ensemble ; une chose changée par un autre avant ma réouverture n'est pas annoncée comme un échec. Une fiche supprimée depuis par un autre n'est pas annoncée non plus. Limite rare : si un autre a changé depuis ce que ma modification refusée visait, rien n'est dit.

✅

- Ouvrir l'appli une fois avec du réseau avant de partir. Ensuite, programme, carte, fiches, photos et listes marchent en mer.
- Les ajouts faits sans réseau partent à son retour.
- La recherche de lieux demande du réseau. La météo aussi, sauf la dernière prévision gardée.
- ✅ v2.2.0 : avec un réseau qui répond mal, l'appli s'ouvre depuis sa copie (environ une seconde) et affiche le dernier programme confirmé par le serveur. Le skipper ne peut ni modifier ni publier tant que le serveur n'a pas confirmé le programme depuis l'ouverture (donc pas non plus après une ouverture sans réseau). La connexion est réessayée toute seule, sans recharger la page.
- ✅ v4.2.0 (#648) : plus de bandeau « Programme reçu… » au démarrage. Avec du réseau, même lent, rien ne s'affiche et le programme se met à jour tout seul. Sans réseau, l'accueil écrit au-dessus de « Une remarque » : « Hors ligne · programme d'aujourd'hui 21 h 40 » (« d'hier », « de mardi », puis la date après six jours) ; la ligne ne couvre ni ne déplace aucun bouton, et disparaît au retour du réseau. Rien si aucun programme n'a encore été reçu, ni pour le visiteur, ni sur un téléphone couché avec une annonce à lire (#650).
- ✅ v2.2.0 : « Ma position pour la radio » (Urgences) donne degrés, minutes décimales et précision ; la position n'est ni enregistrée ni envoyée.
- ✅ v4.4.11 (#485) : un lien collé sur l'accueil et pas encore envoyé fait attendre une nouvelle version, comme une saisie. Dans Résas, juste après « Ajouter » ou « Enregistrer », un second toucher n'ouvre pas une autre fiche.
- Une nouvelle version arrive à la réouverture. « Forcer la mise à jour » est dans le journal technique : elle retélécharge la copie hors ligne sans la vider d'abord. À chaque ouverture, les fichiers manquants de cette copie sont repris.
- ✅ v2.6.3 (#271) : si l'hébergeur répond par une erreur (404, 503), c'est la copie gardée qui s'ouvre. Sans copie, on voit la réponse du serveur.
- ✅ v2.6.3 (#270) : sur un navigateur ancien, qui ne sait pas mélanger clair et sombre, l'appli s'affiche en clair, fonds opaques (sans le choix Sombre).
- ✅ v2.20.1 (#290, 26/12/2026) : une mise à jour automatique ratée sur le téléphone laisse une ligne au journal technique, avec la version à l'écran et la raison (dont le fichier en cause). La page peut déjà être la nouvelle : c'est la copie hors ligne qui n'a pas été refaite. À la première visite, la ligne dit que la copie hors ligne n'est pas installée. Une recherche de nouvelle version impossible alors que le téléphone se dit en ligne est écrite une fois par ouverture ; hors ligne, rien. Une mise à jour réussie n'écrit aucune ligne d'échec. Le numéro de la version refusée n'est pas connu du téléphone.
- ✅ v2.9.1 (#288, 26/12/2026) : la copie hors ligne n'accepte plus n'importe quelle réponse « OK ». La page n'est gardée que si c'est celle de l'appli, entière ; sinon la copie s'affiche. Les photos et autres fichiers doivent avoir l'empreinte attendue, et le fichier de réglages doit en être un. Ouvrir un autre fichier du site ne remplace plus la page. Une version plus récente est acceptée ; si le réseau met plus d'une seconde à livrer la page entière, la copie s'affiche et la nouvelle page sert à l'ouverture suivante.
- ✅ v2.6.5 (#161) : une nouvelle version ne retélécharge que les fichiers qui ont changé (environ 0,25 Mo quand seule la page change, au lieu de 3,8 Mo ; mesuré sur ordinateur le 25/12). Chaque version donne l'empreinte de ses fichiers ; le téléphone garde ses copies identiques et reprend les autres, y compris une copie abîmée ou manquante (un fichier manquant est aussi repris à chaque ouverture, un fichier abîmé seulement à la mise à jour ou avec « Forcer »). La recette, la vraie appli et les polices gardent leurs copies à part. Coupée en route, la mise à jour laisse l'ancienne copie et reprend plus tard ce qui manque. Un fichier au contenu inattendu est redemandé une fois, puis refusé : l'ancienne copie reste, nouvel essai au retour sur l'appli ou dans les 30 minutes.
- ✅ v2.6.5 (#161) : « Forcer la mise à jour » redemande toujours tout, mais ne remplace pas une bonne copie par un fichier au contenu inattendu. Exception, comme avant : la page elle-même, que chaque ouverture avec du réseau reprend du serveur sans la comparer (elle peut être plus récente que la liste).
- ✅ v2.1.1 : juste après une mise à jour, le fichier de connexion de l'ancienne version est remplacé avant d'être utilisé ; sans réseau, l'ancien est gardé.

## Sauvegarde

✅

- Chaque lundi, une copie des données de l'équipage est gardée à part, dans un espace privé.
- Les copies sont gardées environ un mois, et toujours les 4 dernières.
- La restauration se fait à la demande du skipper. Un dossier que la copie ne connaît pas (créé après elle) est laissé tel quel.
- ✅ v2.9.2 (#274) : une restauration ne rouvre pas un lien visiteur coupé et ne change pas celui d'aujourd'hui. Après une perte complète, le lien revient coupé et ce qu'il montrait est retiré : le skipper en crée un nouveau.
- ✅ v2.9.2 (#274) : après une perte complète, le skipper reprend son rôle avant de restaurer.
- ✅ v2.17.1 (#308) : la copie garde aussi qui est le skipper (un identifiant, sans nom ni adresse). Une restauration complète lui rend son rôle s'il a disparu, sans jamais remplacer un autre compte. Ne vaut que pour les copies faites après la mise en production de ce changement.
- ✅ v2.26.0 (#408) : la copie sait aussi garder les futurs voyages en base : un voyage par voyage, dans un second fichier privé. Aujourd'hui il n'y en a aucun, rien ne change. Une panne de ce second fichier n'empêche pas la copie de la croisière, et le skipper est prévenu.
- ✅ v2.26.0 (#408) : on peut remettre un seul voyage sans toucher aux autres ni à la croisière. Une photo retirée ne revient pas (sauf si toute la base est perdue et que le retrait est plus récent que la copie : à refaire), un ajout de l'équipage n'est ni effacé ni remplacé, et aucun accès n'est jamais redonné : après une perte complète, le skipper redésigne les personnes.
- La restauration a été essayée le 24/12/2026 sur une base jetable, avec une vraie copie : contenu identique. Elle est rejouée le 2 de chaque mois.
- À vérifier : le premier passage automatique du lundi (ticket #59).

## Recette

✅

**À quoi ça sert** : essayer une évolution sur un vrai téléphone avant l'équipage.

**Règles**
- Une appli à part, avec un bandeau orange, qu'on installe à côté de la vraie.
- Ses données sont des données d'essai : rien ne touche celles de l'équipage.
- Rien ne passe dans la vraie appli sans que le skipper le demande (ticket #9).
- ✅ v3.0.8 : ouverte sans invitation, elle montre « Aucun voyage pour l'instant » ; le lien « Voyage d'essai » crée un voyage propre au téléphone.
- ✅ Depuis le 24/12 (ticket #74), la base n'accepte d'ajouts que dans les voyages déclarés par le skipper. Pour l'équipage, rien ne change. Un voyage d'essai non déclaré refuse tout ajout (depuis la v1.27 un message dit pourquoi) ; un ajout fait hors ligne y est refusé au retour du réseau, donc perdu, et la connexion Google n'y rend pas skipper.
- Page « Règles de la base » pour le skipper, mise en ligne seulement le temps de publier des règles (nouveau voyage, règle modifiée) : elle liste les voyages connus de son téléphone, il coche ceux à garder et copie le texte à coller dans Firebase. Un voyage inconnu du téléphone s'ajoute en collant son lien d'invitation (liens visiteur, démo ou d'un autre site refusés). Une clé de moins de 10 caractères est décochée. Copie bloquée sans voyage de la vraie appli ; aucune clé affichée ni envoyée. Un second bouton copie les règles d'avant.

- ✅ v1.27 : sur un voyage d'essai non déclaré, un message dit que rien ne s'enregistre et conseille d'ouvrir l'invitation de la recette ; la connexion Google ne dit plus « ce compte n'est pas le skipper ».

**Données d'essai** (🧪, 23/12/2026, recette seulement, jamais dans la vraie appli). Dans Équipage, « Remplir » ajoute 8 faux équipiers marqués « (essai) », des idées et escales proposées, votes, listes, résas, annonces, carnet avec photos et, si elle est vide, la fiche du bateau. « Retirer » efface ces seules données : ce qui a été saisi à la main reste, et une escale fictive retenue au programme en sort. Sans le rôle skipper, pas d'annonces ni de carnet publié.

## Ajouts de la 1.18

✅ Dans l'appli de l'équipage depuis le 24/12/2026.

### Ma position (ticket #19)
- Bouton 📍 sur la carte : un point et la distance à vol d'oiseau jusqu'à l'escale.
- La position est lue seulement après avoir touché le bouton, jamais enregistrée ni envoyée. Un second toucher coupe.
- C'est un repère, pas un outil de navigation.

### « Ça me tente » (ticket #21)
- Un 👍 sur chaque escale et balade du programme, avec les prénoms. Le visiteur ne le voit pas.

### Urgences et contacts (ticket #20)
- Un onglet dans Infos, utilisable sans réseau. Les numéros non confirmés par une source officielle sont marqués « à vérifier ».
- Les contacts privés viennent des résas. Aucun numéro personnel dans le code.

### Mon sac (ticket #22)
- Une liste à cocher, gardée sur le téléphone seulement.

### Abri de la nuit (ticket #23)
- La fiche indique le côté exposé quand une source le dit, et alerte à moins de 7 jours si le vent prévu la nuit en vient.
- ✅ v2.2.1 : la nuit jugée est celle que le programme prévoit à cet endroit, modifications du skipper comprises, et elle est écrite (« Nuit du mercredi 25 août »), même quand l'exposition au vent du mouillage n'est pas connue. Un spot où l'on ne dort pas le dit, sans prévision.

### Carnet de bord (ticket #24)
- ✅ v1.24 : le carnet est dans Infos, sous « À bord » (rubrique « Carnet »), et non plus dans « Espace équipage ». Mêmes droits. Le skipper y voit le nombre de propositions à relire. Il demande l'invitation ; les visiteurs n'ont pas la rubrique.
- Chaque équipier propose une photo ou un mot pour un jour. Seul le skipper publie (les règles Firebase le font respecter).
- ✅ v1.21 : le carnet publié est le même pour l'équipage et le skipper, jour après jour ; seuls les boutons de gestion sont réservés au skipper. Les visiteurs n'y ont pas accès.
- ✅ Le formulaire se déplie avec « Écrire » (skipper) ou « Proposer » (équipier), « ＋ Ajouter » depuis la v2.11. Après l'envoi, l'écran va sur l'ajout.
- ✅ Toucher un souvenir l'ouvre en grand, avec des flèches pour feuilleter.
- ✅ Publier une proposition se fait en une seule écriture : si le serveur refuse, la proposition reste.
- ✅ v1.23, « Modifier » : jour, mot et photo (ou « Retirer la photo »). Le skipper modifie tout ; un équipier seulement sa proposition tant qu'elle n'est pas publiée (limite posée par l'écran, comme pour les idées ; le carnet publié, lui, est verrouillé par les règles Firebase).
- ✅ L'auteur et l'ordre dans la journée ne changent pas. Sans mot ni photo, l'enregistrement est refusé. Une photo remplacée ou retirée n'est pas récupérable.
- ✅ Seuls les champs changés sont envoyés : si deux personnes corrigent le même champ, la dernière l'emporte. Hors ligne, la correction s'affiche tout de suite et part au retour du réseau.
- ✅ Proposition publiée ou retirée pendant qu'on la corrige : un message, et la saisie reste à l'écran. Si la correction a été faite hors ligne, elle peut être perdue (jusqu'à la v1.25).
- ✅ v1.27 : une correction faite hors ligne est gardée sur le téléphone ; si la proposition a été publiée ou retirée sans elle, le texte revient dans le formulaire avec un message.
- ✅ v2.27.4 (#368) : une correction en cours (jour, mot, photo) est gardée sur le téléphone. Si la page se recharge, le formulaire « Modifier le souvenir » revient avec elle ; une photo qui n'était pas prête est redemandée. Elle s'efface quand on enregistre ou annule. Enregistrer avant que les souvenirs soient arrivés ne crée rien : un message demande de réessayer. Une ancienne version de l'appli n'y touche pas.
- ✅ v2.27.7 (#367) : le skipper a le même filet, sur une proposition comme sur une page publiée. Si la fiche a été retirée pendant que sa correction partait, le texte revient dans le formulaire, et rien n'est republié sans un nouvel envoi. Une page toujours là, même recorrigée ensuite ailleurs, ne revient pas. Une correction sans mot ni photo (le jour seul) n'est pas rendue.
- ✅ v1.27 : « Publier » relit la proposition sur le serveur au moment de publier, et garde donc la dernière correction reçue par la base. Il faut du réseau ; sinon un message le dit et la proposition reste en attente.

- ✅ v2.1.1 : la photo qu'on est en train de choisir reste, même si une donnée de l'équipage arrive au même moment.

**Raconter la semaine** (✅ v2.12.0, #315, livraison 2 sur 4)
- Le carnet s'ouvre sur « Notre semaine » : la couverture (notre première photo, sinon la photo du premier lieu), les dates, les milles « au programme », la carte de la route prévue avec la nuit de chaque jour, puis les huit jours, une photo chacun. Une photo qui n'est pas à nous porte « Photo du lieu ». Rien n'est présenté comme navigué.
- Toucher un jour ouvre sa page : la frise des jours, la couverture, « Au programme », la météo, les mots, nos photos, la carte du jour, puis chaque lieu avec sa photo et son crédit. Un jour sans souvenir le dit et reste affiché. « Retour » ramène à la semaine.
- « ＋ Ajouter » reste en bas de l'écran ; depuis une journée il dit « Ajouter à mardi » et propose ce jour. La feuille d'ajout occupe l'écran ; « ‹ Voir le carnet » ou « retour » la range sans rien perdre (« Reprendre mon ajout »), « Effacer ma saisie » la vide.
- Un souvenir publié se gère dans la photo en grand : le skipper le modifie ou le retire ; un équipier y lit à qui demander son retrait, qui le fait disparaître pour tout le monde.
- Le skipper publie plusieurs propositions d'un toucher (« Publier les N ») : une par une, avec « 2 sur 3 publiées ». Ce qui ne part pas reste en attente et visible. Au-delà de six, les propositions se relisent sur leur page. Vingt sont affichées à la fois et « Publier » ne publie que celles-là.
- Le carnet n'est dessiné que lorsqu'il est à l'écran.

**Trouver et remplir** (✅ v2.11.0, #315, livraison 1 sur 4)
- L'accueil porte toujours « 📖 Carnet », avec ou sans prénom, avant, pendant et après la croisière ; ni les visiteurs ni « Voir comme mes proches » ne l'ont. Après la croisière, « Revivre la croisière » ouvre le carnet, et « retour » ramène à l'accueil. Depuis le carnet, « Revoir la carte et le programme » y mène toujours.
- « ＋ Ajouter » (à la place de « Écrire » et « Proposer ») prend jusqu'à 10 photos : une proposition par photo, le mot avec la première. Chaque photo se retire avant l'envoi.
- Le jour proposé est celui d'aujourd'hui, celui de la veille avant 4 h. Hors croisière, il est à choisir.
- La saisie en cours (jour, mot, photos) reste sur le téléphone si l'appli se ferme, jusqu'à l'envoi ou à « Fermer ». Une nouvelle version ne recharge pas l'appli pendant la préparation des photos. Si l'appli est fermée avant que toutes soient prêtes, elle dit à la réouverture combien sont à rechoisir.
- « ⏳ à envoyer » marque chaque souvenir que ce téléphone a écrit et que la base n'a pas encore reçu. Toucher deux fois « Envoyer » n'envoie qu'une fois.
- Publier refuse une proposition dont l'identifiant est réservé à l'appli ou déjà au carnet : elle n'écrase rien.
- **Sauvegarde** (#323) : programmée chaque nuit du 21 au 29 août, en plus du lundi ; la restauration envoie par lots d'environ 8 Mo, pour passer même avec beaucoup de photos. Un souvenir retiré reste dans les copies de sauvegarde faites avant (31 jours, les quatre dernières au moins).

**Météo de la journée** (✅ v2.8.0, #35)
- Chaque journée qui a un souvenir publié peut porter une ligne : escale, direction et force du vent, temps, température. L'équipage la lit, hors ligne aussi ; les visiteurs n'ont pas le carnet.
- **Calculée** par le téléphone du skipper, avec du réseau, quand il ouvre le carnet et que la journée est finie (20 h, heure grecque). C'est une estimation d'Open-Meteo de 9 h à 19 h au mouillage de la nuit prévu au programme (le samedi du retour prend celui du vendredi), pas un relevé à bord : vent moyen, temps le plus marqué, température maximale. L'option longue affichée sur un téléphone ne compte pas.
- Une heure sans valeur, pas de réseau ou pas de réponse : aucune ligne, et l'appli réessaie à la prochaine ouverture du carnet. Une fois calculée, elle n'est pas refaite.
- Le skipper peut la **corriger** ou la **noter lui-même** : « notée par le skipper », jamais recalculée. « Revenir au calcul » demande du réseau ; sans réponse, sa version reste.
- ✅ v2.8.2 : « Ajouter la météo » s'ouvre prérempli : la journée elle-même (la prévision gardée sur le téléphone, avec son âge, puis Open-Meteo s'il répond), sinon le jour noté le plus proche, avec sa provenance. Rien n'est enregistré sans « Enregistrer ».
- ✅ v2.9.4 : fermer le panneau pendant une correction abandonne la saisie ; un enregistrement refusé la remet à l'écran, si le carnet est encore ouvert. Une correction reçue d'un autre téléphone pendant « Revenir au calcul » est gardée.
- ✅ v2.9.5 : une saisie en cours reste à l'écran quoi qu'il arrive au carnet (donnée reçue, dernier souvenir du jour retiré). Si ton téléphone a reçu entre-temps une correction faite sur un autre, « Enregistrer » montre sa valeur et demande avant de remplacer. Plusieurs enregistrements refusés reviennent l'un après l'autre. Toucher deux fois « Revenir au calcul » ne fait qu'un calcul.
- Au-delà de 90 jours, l'appli interroge les archives d'Open-Meteo.
- Sauvegardée avec le carnet. Restaurer une copie plus ancienne efface les météos plus récentes : les calculées reviennent, les corrections non.
- En recette, les données d'essai ajoutent une météo fictive (les dates du voyage n'ont pas encore de relevé).

**Météo complète** (✅ v2.14.0, #315, livraison 3 sur 4)
- Toutes les journées finies sont calculées, qu'elles aient un souvenir ou non. Une journée passée sans relevé dit « pas de relevé ».
- En plus du vent moyen : le vent le plus fort, les rafales, la houle, la température de l'eau, et matin (9 h), midi (13 h), soir (18 h). Sans réponse du relevé marin, la journée est notée sans la mer.
- « Notre semaine » montre les huit jours en barres (vent le plus fort ; calme sous 10 nœuds, tranquille sous 16, agité sous 22, musclé au-delà), avec ciel, houle, direction et rafales. Toucher un jour l'ouvre.
- La page d'un jour résume la météo en une phrase, puis matin, midi et soir.
- Saisie à la main : vent moyen, vent le plus fort et houle (facultatifs). Elle complète la fiche sans rien effacer ; une journée corrigée ne montre plus rafales ni matin, midi, soir, qui la contrediraient. « Revenir au calcul » remet tout le relevé. Une houle vidée est retirée. Une fiche calculée sans la mer (ou par une ancienne version) n'est jamais réécrite toute seule : « Refaire le calcul » la remplace par le relevé.
- Sous les jours de « Notre semaine », seul le skipper garde la ligne météo et ses boutons.
- Un téléphone resté sur une ancienne version écrit la météo sans les nouveaux champs : ils peuvent manquer après sa correction.

**Position et livre de bord** (✅ v2.20.0, #315, livraison 4 sur 4)
- **Lieu noté** : quand on ajoute un souvenir ou des photos pour le jour même, pendant la croisière, l'appli lit la position et l'annonce (« Noter le lieu : près de Kioni », ou « en mer »). La case se décoche. Elle n'est lue pour aucun autre jour.
- Gardée seulement dans la zone des escales (à un quart de degré près), arrondie à environ 100 m, lue par l'équipage, jamais par les visiteurs. « Retirer le lieu » depuis la photo en grand. Refusée, introuvable ou hors zone : c'est dit, rien n'est noté.
- **« On est là »** (skipper, pendant la croisière) : un point avec l'heure, retirable sous « Lieux notés » de la page du jour.
- **Page du jour** : une escale à moins de 2 milles d'un point noté et absente du programme du jour s'ajoute (« + » sur la carte). Rien n'est jamais retiré, rien n'est écrit dans le programme.
- **Livre de bord** : replié sur la page du jour, rempli par le skipper seul, lu par l'équipage. Tout est facultatif : départ, arrivée, heures moteur (0 à 24), voiles, baromètre (870 à 1085 hPa), eau, gasoil, quart, événements avec leur heure. Seuls les champs changés sont envoyés, et chaque événement à part : deux téléphones ne s'écrasent pas.
- La carte (« Ma position ») et la fiche VHF ne changent pas : leur position n'est ni enregistrée ni envoyée.
- Déplacer un souvenir à un autre jour lui retire son lieu. La case décochée le reste jusqu'à l'envoi.
- Un lieu retiré reste dans les copies de sauvegarde déjà faites ; restaurer le carnet peut le ramener.
- Un téléphone resté sur une ancienne version ne montre ni lieux ni livre de bord, et une proposition publiée par lui perd son lieu.

**Restes des relectures** (✅ v2.22.0, #328)
- Une publication depuis « Notre semaine » ouvre la journée du souvenir. Les photos pas prêtes à la réouverture restent dites dans la feuille d'ajout. Lieux notés et livre de bord pas encore reçus par la base : « à envoyer ». « Refaire » ou « Revenir au calcul » sans réponse sur la mer garde la houle et l'eau déjà notées.
- Recette : les données d'essai ajoutent un lieu noté et un livre de bord sur lundi ; « Retirer » les enlève (un livre modifié par le skipper reste).

### Photos (carnet et idées)
✅ v1.21
- La photo est réduite à 900 px sur le téléphone avant l'envoi.
- Le format HEIF (certains téléphones) est lu grâce à un décodeur libre (libheif, licence LGPL) servi avec l'appli, chargé seulement dans ce cas et disponible hors ligne.
- Pendant la préparation, le bouton d'envoi est bloqué. Si la photo est illisible, un message reste affiché et il faut en choisir une autre ou dire « Continuer sans photo ».

## Sécurité à bord et VHF (1.22, ticket #25)

✅ Dans l'appli de l'équipage depuis le 24/12/2026.

**Qui** : tout le monde lit ; le skipper remplit la fiche du bateau.

- Infos, onglet « Sécurité », rubrique « Que faire & VHF », utilisable sans réseau. Quatre parties : réflexes, règles, VHF, notre bateau.
- ✅ v1.23.2 : Infos a trois onglets : Départ (trajet, le bateau, mon sac, budget), À bord (météo, mouillages et ports avec les spots vérifiés, eau et courses, et le carnet depuis la v1.24), Sécurité (urgences, ouvertes en premier, puis que faire et VHF). La première ouverture montre le trajet avant le départ et la météo pendant la croisière.
- ✅ v2.22.0 (#372) : sur petit téléphone, les noms des rubriques d’Infos et de l’espace équipage restent entiers ; le nombre à relire se pose en coin, sans rien recouvrir. Un nom de plusieurs mots trop long pour la place passe à la ligne au lieu d’être rogné.
- ✅ v1.23 : le nom du bateau saisi dans la fiche remplace le nom d'origine sur l'accueil et la page Le bateau, et reste après réouverture. Les visiteurs voient le nom d'origine.
- Les fiches d'urgence sont la première rubrique, sans passer par le jeu. Le briefing du skipper et la documentation du bateau passent avant.
- Exemples à lire : appel au port, MAYDAY, PAN PAN, SÉCURITÉ, en anglais avec la traduction. Les situations sont inventées.
- La fiche du bateau (nom, indicatif, MMSI, personnes à bord, place du matériel) remplit les exemples. Ce qui manque s'affiche « à relever ».
- Les visiteurs ne voient pas la fiche du bateau.
- « Brevet du mousse » : trois épreuves, badges d'abord gardés sur le seul téléphone. ✅ v1.23 : il est dans « Espace équipage », Groupe, Équipage. ✅ v1.24 : il a son propre onglet « Jeu » dans « Espace équipage ». Les visiteurs n'y ont donc plus accès.
- ✅ v1.25 : six rubriques en plus des trois épreuves (mots du bord, manœuvres, nœuds, rôles à la manœuvre, vent et allures, systèmes du bord). Chacune se lit, puis ses questions donnent un badge : neuf badges en tout.
- ✅ v1.25 : les badges sont vus par tout l'équipage, à côté du prénom (Groupe, Équipage), dans l'ordre alphabétique. Les visiteurs ne les voient pas. Ils suivent la personne : un téléphone prêté ne donne pas ses badges à un autre prénom. Comme pour les votes, rien n'empêche un équipier de modifier la fiche d'un autre.
- ✅ v1.28 : le compteur « L'équipage a X badges sur Y » (v1.27) est remplacé par le grand quiz, ci-dessous. Treize badges en tout, dix-neuf depuis la v1.29, vingt et un depuis la ✅ v2.3.0.

### Le grand quiz

✅ v1.28 et v1.29. Podium et chrono décidés le 24/12/2026 (avant : ni rang, ni chrono).

- Dix-neuf séries, 94 questions, toutes ouvertes jusqu'au jour du départ : quatre sur le mouillage (la chaîne, poser l'ancre, relever l'ancre, l'orin et les pièges), six sur les gestes du bord (v1.29 : quai à la grecque, annexe, baignade et petites bêtes, winchs, voiles, lire le vent), les six rubriques et le quiz du bord. ✅ v2.3.0 : les cinquante questions des dix premières sont relues par le skipper (#151) ; à sa demande, « Arriver au port » et « Virer et empanner » s'ajoutent, dix questions relues aussi (v2.4.1).
- ✅ v1.29 : les séries sont rangées en quatre familles repliées (mouillage et quai, voiles et vent, à l'eau, la vie à bord) ; depuis la v2.13 les deux épreuves du bord en forment une cinquième. Chacune dit combien de séries il reste à jouer : celles où il reste des points à gagner, ou un badge si les points ne comptent pas. La première où il reste à jouer est ouverte. À la fin d'une série, « Série suivante » mène à la prochaine.
- « Dans le bon ordre » et « Alphabet radio » ne rapportent pas de points et n'ont pas d'étoile.
- ✅ v2.27.0 (#410, 26/12/2026), barème décidé par le skipper : trois réponses par question, mélangées ; on **réessaie jusqu'à trouver** (la réponse ratée est grisée, la bonne ne se montre qu'une fois trouvée). Alors : les points, pourquoi, et combien d'équipiers ont choisi chaque réponse en premier, jamais qui.
- **Points** : 10 par question trouvée, moins 2 par mauvaise réponse (5 questions avec une erreur : 48 ; sans faute : 50). Un passage ne compte que fini. Pour chaque série, le meilleur passage est gardé (le plus de points, puis le plus court) : rejouer ne fait jamais baisser.
- **Chrono** : il compte en montant, de l'affichage de chaque question à la bonne réponse (la lecture de l'explication ne compte pas ; l'appli en arrière-plan, si). Il se voit pendant la série, à la fin et au podium (temps total). À points égaux, le plus court passe devant.
- **Badge** : une mauvaise réponse au plus sur la série, sans limite d'essais. Les badges déjà gagnés restent. **Étoile « sans faute »** (médaille carrée, ★ et les mots) au premier passage sans erreur ; elle reste.
- **Erreurs** : en fin de série, sur la page de la série et dans la liste (celles du meilleur passage, en pastilles avec le mot ; cinq pastilles au plus, le nombre reste écrit ; rien si le meilleur vient d'une ancienne série incomplète). Une série quittée en route repart du début (« Jouer »). Chacun ne voit que les siennes et ses étoiles : c'est l'écran qui les cache, la base reste lisible (et modifiable) par l'équipage, comme pour les votes.
- **Résultats d'avant la 2.27** : 10 points par bonne réponse, sans malus ; temps reconstitué d'après le bonus de rapidité (30 s pour une mauvaise réponse). Une ancienne série complète vaut un passage (erreurs, et étoile si sans faute) ; une série à moitié faite ne donne que des points. Deux joueurs proches peuvent échanger leurs places. Une réponse vue d'abord depuis la 2.27 ne compte pas si une appli pas à jour la redemande.
- Une série à laquelle on ajoute une question garde son étoile de passage, et redevient « à jouer » (l'étoile d'une ancienne série, elle, est perdue jusqu'au prochain sans-faute). Retour à une version d'avant la 2.27 : les nouveaux résultats ne s'affichent plus mais restent dans la base.
- ✅ v2.6.4 (#181, 25/12/2026), le badge se voit : à la fin d'une série ou d'une épreuve réussie, son dessin en grand avec « Badge gagné : <nom> », ou « Badge déjà gagné » au rejeu, hors ligne aussi. Série ratée : « Une mauvaise réponse au plus pour le badge », sans badge (« Ton badge reste gagné » si on l'avait déjà). Dans la liste : rond plein avec une coche et « gagné » (depuis la v2.27 : « sans faute » ou le nombre d'erreurs), rond vide en pointillé et « à gagner » (avec les erreurs, « 2 sur 5 » ou « à rejouer » s'il a commencé). L'état est écrit en toutes lettres, lisible sans les couleurs et par un lecteur d'écran. Dessins et règles inchangés.
- **Podium** : les trois premières places, visibles de tout l'équipage, ex æquo compris. Chacun voit sa propre place et son score, pas ceux des autres. C'est l'écran qui les cache : les réponses sont dans la base, comme les votes.
- ✅ v2.13 (#236, 26/12/2026), badges par catégorie et super badges : sous le podium, « Mes badges : N sur 21 » (« Gagne ton premier badge » sans aucun, une fois l'équipage reçu), la règle en une phrase, puis une ligne par catégorie : son super badge, « N sur M badges » et les séries où il reste à jouer (« ✓ tout joué » ne veut pas dire tous les badges). Toute une catégorie gagnée donne un super badge doré, annoncé à la fin de la partie qui la termine (pas au rejeu), et montré dans Équipage à côté du prénom ; le toucher nomme d'abord les super badges, puis les badges (leur nombre seulement au-delà de huit). Rien n'est enregistré : le super badge se calcule à partir des badges, donc une série ajoutée plus tard à une catégorie le retire jusqu'à ce qu'elle soit gagnée. Avant v2.24.0, une épreuve finie avant que la fiche d'équipage soit reçue pouvait être annoncée comme nouvelle.
- ✅ v2.6.1 (#178), barème de la v2.27, sous le podium, pour soi seul : « Ta place : 5e sur 7 joueurs, 190 points en 3 min 10 » (seul classé : « Premier à jouer » ou « Seul au classement ») ; « Le podium est à N points de toi », seulement sous la 3e place et si les points à prendre suffisent ; à égalité de points avec le 3e, « il faut aller plus vite » ; puis « Il te reste N points à prendre », sinon les badges à gagner. Aucun point des places suivantes n'est montré. Hors ligne : « place calculée avec les derniers résultats reçus ». Après le départ : la place finale seule.
- ✅ v2.24.0 (#285, 26/12/2026) : « Rejouer » aussi après une épreuve du bord réussie (un double appui ne relance rien). Tant que l'équipage n'est pas reçu (téléphone neuf), la fin dit « Épreuve réussie » ou « Série réussie », sans « Badge gagné » ni super badge. Sous le podium : après le départ, plus d'invitation à choisir son prénom (sans prénom, rien n'est dit) ; toutes les questions jouées sans point, « Tu n'es pas au classement : aucun point marqué » ; une question ouverte puis quittée compte pour ce qu'elle vaut encore (100 après 30 s) ; « Seul au classement » si d'autres ont joué sans marquer. Depuis la 2.27 (#410), les deux phrases sur les points marqués et dégressifs n'ont plus d'objet : sans point, « Pas encore de points : finis une série. ».
- ✅ v3.3.9 (#377, 28/12/2026) : sans prénom choisi (téléphone avec invitation), la fin dit aussi « Épreuve réussie » ou « Série réussie », sans « Badge gagné » ni super badge. Le badge est gardé sur le téléphone et rejoint la fiche dès que le prénom est donné.
- Un bouton prépare le podium à coller dans le groupe (les trois premières places seulement). Pas de notification.
- **Questions maudites** : dès trois joueurs, les cinq questions les plus ratées au premier choix parmi celles que j'ai déjà vues. Elles se réessaient aussi, sans points ni badge.
- Au départ, le classement s'arrête ; on peut encore jouer, gagner badges et étoiles. Un passage fini hors ligne avant le départ compte même s'il arrive après.
- Hors ligne : tout est jouable, résultats et badges partent au retour du réseau. Sans invitation : on joue sans points ni place, le résultat n'est pas gardé. Avec une invitation, le prénom est demandé avant la première question, et il faut avoir eu du réseau une fois sur ce téléphone.
- Les visiteurs ne voient ni les jeux ni le classement.
- Deux téléphones : les passages s'additionnent, le meilleur reste.

### Le reste de la sécurité

- ✅ v1.27 : « Alphabet radio » propose trois mots de même initiale ; le quiz du bord a une question de plus (la vanne des eaux noires).
- À vérifier à la base : certificat radio exigé en Grèce, canaux des ports, matériel.

## Escales proposées et votes (1.20, ticket #28)

✅ Dans l'appli de l'équipage depuis le 24/12/2026.

**Qui** : l'équipage propose et vote, le skipper décide. Les votes conseillent : rien ne change tout seul.

### Proposer et voter
- Dans « Idées », « ⚓ Proposer une escale » : un nom, un point sur la carte, un type (nuit au mouillage, port de 2 à 3 h, bain) et un jour souhaité.
- Chacun vote 👍 ou 👎.
- La proposition est sur la carte : rond rose en pointillés avec « ? », votes en dessous.
- Le bouton « Propositions » affiche ou cache les escales proposées et les idées. Affichées par défaut pendant la préparation, cachées pendant la croisière.
- Les visiteurs ne voient ni les propositions ni les votes.

### Retenir (skipper)
- Sur la fiche de la proposition : choisir la journée, voir les milles avant et après et les alertes, puis confirmer.
- Une nouvelle nuit remplace celle du jour : l'ancienne devient une pause bain ou sort de la journée, au choix.
- Une escale de port ou de bain se glisse là où le détour est le plus court, avant la nuit.
- L'escale porte « À vérifier » tant que le skipper n'a pas coché : fond et tenue, abri du vent, profondeur (1,21 m de tirant d'eau), place pour 6,79 m de large.
- ✅ v2.22.2 (26/12, #336) : le lien de l'idée, recopié dans « Le bon plan » de l'escale, se touche et s'ouvre dans un nouvel onglet, y compris pour les escales déjà ajoutées. Seules les adresses en https deviennent touchables ; le reste du texte ne change pas. Visiteurs : même fiche, sans rien pouvoir modifier.
- ✅ v3.11.6 (31/12, #378) : une adresse qui contient une apostrophe s'ouvre en entier (une apostrophe autour ou à la fin reste du texte, comme le point final) ; sans réseau, « Pour ouvrir un lien, il faut du réseau » s'affiche sous le bon plan qui a un lien et disparaît au retour du réseau, sans rouvrir la fiche.

### 👍 et 👎 (1.20.2)
- Le même bloc partout : cartes du programme, fiches d'escale et d'activité, idées et propositions.
- Toucher l'un remplace l'autre, le retoucher annule.
- Sur la carte : « 👍 n 👎 n » sous les repères qui ont des votes, tant que « Propositions » est affiché.
- « Propositions » coupé : la carte ne montre que le programme validé, ni escales proposées ni idées (sauf en filtrant sur les idées dans la légende). Ce qui a été validé (ajouté au programme), resto et balade compris, se voit toujours sur la vue « 7 j », carte et fiches. Il est coupé au départ pendant la croisière.
- Les votes « à retirer » déjà enregistrés comptent comme des 👎.

### Enlever une escale
- Le skipper « Retire du programme » : l'escale quitte les journées et la carte. Rien n'est effacé.
- Elle est listée dans « Idées », « Escales écartées », avec « Remettre ». ✅ v1.23.1 : une escale d'origine retrouve sa place dans la journée.
- ✅ v1.26 : retirer la nuit rétablit celle qu'elle remplaçait. Remettre ensuite la nuit retirée reprend sa place, et l'autre redevient une pause bain.
- ✅ v1.26 : les escales retirées et les spots supprimés sont dans « Écartés », avec « Remettre » pour le skipper seul. Un spot né d'une proposition n'y est pas : la proposition redevient à retenir.
- ✅ v1.26 : « Revenir au programme d'origine » redonne sa nuit à la journée ; les escales retenues ce jour-là redeviennent des propositions.
- ✅ v1.26 : dans une journée vidée, la nuit remise en premier reste une nuit.
- La base ne peut pas être retirée. Les options longues de jeudi et vendredi ne se modifient pas.

### Trajets et alertes
- Un trajet nouveau est calculé sur le téléphone, même hors ligne, en contournant les terres. Il est indicatif : ni profondeurs, ni hauts-fonds.
- Chaque journée repart de l'endroit où l'on a dormi la veille.
- Alertes sur la journée : plus de 25 MN, départ tard le premier samedi, retour à la base tardif le vendredi, pas de nuit au mouillage.
- « Horaires à revoir » : les escales d'une journée ont changé, pas ses horaires. Le skipper les corrige avec « Modifier la journée ».
- « Supprimer ce spot » sur une escale retenue (1.20.5) : la proposition redevient à retenir, et la nuit qu'elle avait changée en pause bain redevient la nuit, même si l'escale avait d'abord été retirée. ✅ v1.23.1 : l'escale retenue note la nuit qu'elle remplace, qui redevient la nuit même si le skipper l'avait créée ou si la journée a changé. Elle revient aussi si elle était « sortie de la journée ». Pour une escale retenue avant, seule une nuit d'origine est rétablie. Une journée ne garde qu'une nuit.

## Version 3.0 (tickets #32, #395, #401, #402, #403, #406, #407, #461)

✅ v3.0.0, 27/12/2026 : la 3.0 est dans l'appli elle-même, sans bouton « Essayer la 3.0 ». Ses fichiers sont dans `_source/v3/` ; la démo n'en porte rien. La recette garde en plus sa base inventée et ses prises d'essai (`_source/v3/essais/`), que la vraie appli n'a pas. U3201 le vérifie.
- Quand la mise à jour arrive, je garde mon prénom, mes votes, mes badges et mon sac (E4611).
- La connexion des voyages passés ne s'ouvre pas au lancement : seulement par « Mes voyages », le menu du skipper, ou pour envoyer un ajout écrit sans réseau, à la réouverture ou au retour du réseau.
- ✅ v3.0.1, 27/12/2026, ouverture de secours (#466) : si l'appli ne finit pas de s'ouvrir, elle se recharge une fois et se rouvre sans la 3.0, sur la croisière principale, réseau ou pas. Un message dit que « Mes voyages » manque et que le programme peut dater. L'ouverture suivante réessaie en entier, sans rouvrir le second voyage qui était choisi ; il reste dans la liste. Pendant ce temps, le lien visiteur garde sa dernière vue, sans être republié (E4660 à E4665, F22, U4660). Une croisière rangée en historique ne s'ouvre pas dans ce mode : la lecture seule est dans la 3.0 ; un écran le dit et propose de réessayer. La panne est envoyée au skipper comme les autres erreurs (sauf croisière rangée). Ce mode couvre les pannes jusqu'à la fin de l'ouverture ; une panne plus tard ne le déclenche pas toute seule. ✅ v4.0.3 (#627) : si une faute de code passe par la 3.0 après l'ouverture, un encadré le dit et propose « Rouvrir sans « Mes voyages » » ou « Continuer » ; rien ne se recharge sans un toucher. Code : `_source/v3/tot/secours.js`, posé par `build_repo.py`.
- Équipier sans compte désigné : « Mes voyages » montre la croisière et l'invitation à se connecter, aucun voyage passé. Visiteur : pas de bouton (F20).

### Vérifier mon compte (skipper)
- Quand je touche « Vérifier mon compte », en bas du menu « Skipper », je vois quatre lignes en oui ou non : compte Google attaché, adresse donnée et vérifiée par Google, propriétaire et appareil rattaché. En recette, deux lignes de plus parlent du vrai voyage. Une ligne à « non » dit quoi faire. Ni adresse ni identifiant ne sont affichés ou enregistrés ; rien n'est écrit en base.
- Sans réseau : « Vérification impossible sans réseau ». Autre échec, ou mode démo : « Vérification impossible pour l'instant ».
- Un équipier ne voit pas ce bloc.

### Qui peut lire un voyage passé (skipper) · ✅ v2.27.9 (#395)
- Les voyages passés ont leur propre connexion Google, à part de la croisière : quand je m'y connecte, je garde mon prénom, mes votes et mes droits de la croisière, et rien de ce qui est lu d'un voyage passé n'est gardé sur le téléphone. Seule la session Google y reste, jusqu'à « Se déconnecter ».
- **Une seule connexion** (#554, 3.5.2 ✅, 29/12) : quand l'appli est déjà connectée avec Google sur ce téléphone, les voyages passés reprennent ce compte sans le redemander, à leur première ouverture après le lancement de l'appli. Jamais après un « Se déconnecter » fait depuis la 3.5.2 (avant, rien n'en gardait la trace) ni contre un autre compte choisi ici ; si le compte de l'appli change, la connexion reprise est fermée. Qui voit quoi ne change pas.
- Quand j'ouvre le menu « Skipper », je vois « Voyages passés : qui peut lire » et « Se connecter avec Google » ; si l'appareil n'a pas encore de compte Google dans « Mode skipper », l'écran demande de commencer par là. Connecté, je vois avec quelle adresse (montrée à moi seul), « Changer de compte » et « Se déconnecter ».
- Quand je touche un de mes voyages, je vois les adresses que j'ai désignées. J'en ajoute une (« Désigner ») : écrite avec des majuscules ou des espaces autour, elle est rangée en minuscules ; ce qui n'est pas une adresse est refusé avec un message. « Retirer » enlève l'accès, « Remettre » le rend d'un geste.
- Quand je suis une personne désignée, je vois sous « On t'a ouvert » les voyages qu'on m'a ouverts, et jamais l'adresse d'une autre personne. Quand mon accès est retiré, le voyage disparaît à l'actualisation suivante ; un compte jamais désigné ne voit rien, que le voyage existe ou non.
- Quand je ferme la fenêtre Google ou que la base refuse, un message dit quoi faire et rien n'a changé ; « Changer de compte » raté me laisse connecté ; la croisière marche toujours.
- Quand je n'ai pas de réseau, le geste échoue et l'écran le dit ; il ne part pas plus tard, au retour du réseau. Si le réseau tombe juste après l'envoi ou si la réponse tarde, on ne sait pas si c'est passé : l'écran dit de toucher « Actualiser », qui relit les voyages et les personnes désignées (aussi ce qu'un autre appareil a changé).
- L'adresse en cours de frappe n'est pas effacée quand l'écran se redessine ; le champ garde la main et le curseur reste à sa place. Si la réponse se perd en route mais que l'adresse est bien enregistrée, l'écran la montre dans la liste, vide le champ et n'affiche pas d'erreur.
- Rien d'un voyage passé (adresse désignée, nom de voyage) n'est rangé dans le journal de débogage du téléphone, même après un geste raté.
- Si je me connecte ici avec un autre compte Google que celui de « Mode skipper », l'écran le dit.
- Quand je me déconnecte, plus rien d'un voyage passé ne reste à l'écran.
- En recette seulement : « Créer un voyage inventé (essai) », pour essayer sans vrai voyage (un seul jour, daté du jour même, lisible dans « Mes voyages ») ; il porte un identifiant « rec- », que la vraie appli ne lit jamais.
- Si les règles de la base ne sont pas celles de la 3.0 (en service depuis le 26/12/2026), la base refuse et l’écran le dit (« La base a refusé »), dès « Voir mes voyages passés ».

### Lien des proches, en lecture seule · ✅ v3.6
- Skipper (propriétaire, menu « Skipper », « Proches, lecture seule ») : « Créer », « Envoyer », « Voir comme eux », liste (prénom, adresse, date) avec « Retirer » et « Remettre », « Ne plus laisser entrer », « Couper pour tous » (définitif). L'ancien lien sans compte ne se crée plus : on le partage encore, ou on le coupe.
- Proche : la présentation de Kairos, sans nom de voyage, puis « Continuer avec Google », son prénom et « Entrer ». Il voit ce que voyait le lien visiteur, avec « Lecture seule » à l'accueil.
- Retiré, ou lien coupé : « Ce lien n'est plus actif », sa copie est effacée. Une panne de réseau ne l'affiche jamais ; hors ligne, la dernière copie se lit.
- Limites : 60 entrées par lien, retirés compris ; au-delà, refaire un lien. La vue suit les changements quand l'appli du propriétaire est ouverte avec du réseau (en recette : au toucher d'« Envoyer » ou de « Voir comme eux »). Second voyage : pas encore, il garde l'ancien lien.
- Sans les règles de la 3.6 dans la base : la section le dit et l'ancien lien garde tous ses boutons.

- ✅ v3.6 (#541) : la croix d'une fiche est à droite ; rien ne se lit sous la barre du bas ; au doigt sur un téléphone, plus de boutons « Zoom » et « Dézoom » ; dans un voyage passé, les onglets sont au-dessus des jours, « Gérer » s'appelle « Ce voyage » pour qui n'en est pas propriétaire, et « Ajouter ma photo » est un bouton ordinaire.
- ✅ v3.6 (#543) : bouton orange pour l'action principale de l'écran (ajouter, proposer, partager, jouer, position radio), bleu nuit pour les autres ; le point de connexion ne se montre que quand l'envoi attend ou que la copie du téléphone est seule.
- ✅ v3.6 (#213) : la carte déplacée à la main revient telle quelle depuis l'accueil ; « retour » a toujours un effet (lien retouché, après « Avancer », recherche autour d'un point, Échap sur l'accueil) ; une nuit passée est dite passée ; la prévision d'un lieu n'est demandée qu'une fois à la fois.

### Droits de la 3.0 (règles en service depuis le 26/12/2026)
- Contenu d'un voyage à venir en base (`trips/<clé>/voyage`) : l'équipage lit, le skipper seul écrit.
- Voyage passé (`voyages/<v>`) : son propriétaire fait tout ; les personnes qu'il désigne par leur adresse Google lisent, et personne ne voit l'adresse d'un autre. La fiche ne se supprime pas (état « retiré »).
- Photos : une personne désignée ne voit que les photos ouvertes et non cachées ; elle peut en cacher une, et revenir sur son geste pendant 10 minutes. Ajouts : 100 au plus par personne, sans adresse ; tout le monde peut en cacher un, le propriétaire seul le remet.
- Historique : quand le skipper propriétaire le demande, le lien d'équipage ne lit ni n'écrit plus rien et la vitrine des proches est fermée ; le voyage se relit avec Google. Annuler rouvre le lien d'équipage, pas la vitrine.
- Un second voyage se déclare en base, sans republier les règles.

### L'Ionienne dans la base, modifiable depuis l'appli (#440)
✅ 27/12/2026, dans l'appli de l'équipage depuis la 3.0.8 (écrit en 2.27.15). Fichiers `_source/v3/contenu*` ; plan : `_source/plans/2026-12-26-ionienne-en-base.md`.

**Copier et lire**
- Quand je suis skipper, je vois « Modifier le voyage » dans le menu « Skipper ». La première fois, « Copier l'Ionienne dans la base » y range tout le contenu livré avec l'appli : rien ne change à l'écran, pour personne.
- ✅ v3.3.9 (#478) : le crédit et la légende d'une photo livrée avec l'appli viennent toujours de l'appli, comme l'image, même si une copie plus ancienne est en base. La photo de Ligia est celle du catamaran au ponton.
- Quand un équipier ou un visiteur ouvre l'appli, il voit le contenu de la base. Sans réseau, il voit le dernier reçu, complet. S'il n'a jamais rien reçu, le voyage livré avec l'appli, et l'accueil dit « Copie de secours ».
- Quand le contenu en base est illisible (abîmé, d'une version plus récente, un renvoi vers un lieu inconnu), il est ignoré en entier : la dernière version bonne reste et l'accueil le dit. Une version qui empêche l'appli de s'ouvrir est écartée après trois essais. Une mise à jour de l'appli qui ajoute un lieu ne rend pas le contenu déjà copié illisible.
- Quand une nouvelle version arrive, l'appli se rouvre seule si je suis sur l'accueil sans rien faire, une fois ; sinon une pastille « Le voyage a changé · Afficher » attend mon geste. Une saisie n'est jamais perdue.

**Modifier (skipper, avec du réseau)**
- Accueil (nom, ligne du haut, titre, texte, photos qui défilent), pages Infos, spots vérifiés, « Mon sac ». Dans les textes : `**gras**`, `[[caché aux visiteurs]]`, `[lien](https://…)`, `{bateau}` ; tout le reste s'affiche tel quel. Dans « Mon sac », les spots vérifiés et le nom du voyage, `[[…]]` est refusé : il n'y cacherait rien.
- Quand le même texte a changé sur un autre téléphone pendant que j'écrivais, je vois les deux et je choisis. Deux textes différents : les deux restent.
- Hors ligne, refus ou réponse qui tarde : l'écran le dit et garde ma saisie.
- Un lieu ou une journée se modifie comme avant, par sa fiche (`prog`, `days`). En plus, « Prendre une photo de mon téléphone », avec une légende ; une version sans la 3.0 et les visiteurs voient la photo d'origine.

**Annuler**
- « Derniers changements » liste les vingt derniers textes et les vingt derniers gestes sur les fiches, les journées et les photos, chacun avec « Annuler », qui s'annule aussi. Deux changements du même texte s'annulent l'un après l'autre. Il faut du réseau. Refusé, avec la raison, si un changement plus récent le recouvre.
- « Remettre le contenu d'origine » reprend les textes livrés avec l'appli (annulable, sauf si le contenu en base était illisible : l'écran prévient) ; les fiches et journées modifiées restent.
- « Effacer cette liste » retire les anciens textes de la base (tout l'équipage peut techniquement les lire).

**Visiteurs** : la vue des proches n'est publiée qu'une fois le contenu reçu ; la vitrine porte le contenu sans budget, passages cachés, prix, historique ni photo du téléphone. Lien coupé : la copie quitte le téléphone.
**Pas modifiable ici** : dates, numéros d'urgence, montants du budget, ajout ou retrait d'un bloc de page Infos.

### Convertir le voyage livré avec l'appli en voyage ordinaire (#574)
✅ v4.0.0, 31/12/2026. Fichiers `v3/contenu-converti.js`, `contenu-format.js`, `tot/choix.js` ; plan : `_source/plans/2026-12-31-ionienne-ordinaire.md`. Dans l'appli de l'équipage avec la 4.4.0 (mise en production du 02/01/2027) ; **les données de la croisière de l'Ionienne ne sont pas encore converties** au 02/01/2027 (accord à part). La conversion demande les règles Firestore de la 4.0 (publiées par le skipper le 01/01/2027).
- Quand je suis skipper et que je touche « Convertir ce voyage » dans « Modifier le voyage », les trajets, les photos, le dessin du vol et les photos du bateau partent dans la base. L'écran compte les photos envoyées. Rien ne change à l'écran, ni pour moi ni pour l'équipage, sauf deux textes, désormais ceux de tout voyage : l'exemple de la recherche d'idées et le message d'invitation, qui prend le nom du voyage.
- Quand l'envoi est coupé ou refusé, rien n'a changé et je peux recommencer ; les photos déjà parties ne repartent pas. Sans les nouvelles règles, l'appli s'arrête avant d'envoyer quoi que ce soit.
- Quand je touche « Annuler la conversion », les textes changés depuis me sont nommés, puis l'original revient tel quel. Les fiches et journées modifiées restent.
- Quand un équipier ouvre l'appli, son téléphone passe au voyage converti à l'ouverture suivante, puis range les photos ; celles livrées avec l'appli servent en attendant. Hors ligne, tout s'affiche.
- Quand la copie du téléphone est abîmée ou sa mémoire pleine, le voyage livré avec l'appli s'ouvre comme avant, et l'accueil le dit.
- Une version 3.x ouverte après la conversion garde sa dernière copie et ne montre pas les changements faits depuis.
- Visiteurs et proches : rien ne change en 4.0.0. Voyage en historique, équipier, hors ligne : pas de conversion.
- Un accès retiré ou un voyage fermé efface aussi les photos gardées sur le téléphone.
- Créer un voyage : une fois son droit enregistré, le skipper peut en créer depuis n'importe lequel de ses voyages.

### Un second voyage à venir (#441), badges et sac par voyage (#351)
✅ 27/12/2026, dans l'appli de l'équipage depuis la 3.0.8 (écrit en 2.27.17). Fichiers `_source/v3/tot/choix.js`, `second-ecran.js`, `second-creer.js`, posés par `_source/scripts/accroches_v3.py` ; plan : `_source/plans/2026-12-27-second-voyage.md`.

**Créer (skipper, avec Google et du réseau)**
- Quand je touche « Préparer un nouveau voyage » dans « Mes voyages », je donne son nom, son premier et son dernier jour (2 à 40 jours), son port de départ (cherché par son nom, ou en degrés) et l'heure sur place. Un refus dit pourquoi.
- Quand la création est coupée, « Mes voyages » propose « Reprendre » ou « Abandonner » ; reprendre finit le même voyage, jamais un second. Le voyage ne s'ouvre et son lien ne se montre qu'à la fin.
- Le voyage neuf contient ses jours vides, son port, un dégradé de mer à la place des photos, une liste de sac générale et le 112. Rien de l'Ionienne. Ses textes, ses lieux et ses journées se changent par les écrans de l'Ionienne.

**Passer de l'un à l'autre**
- « Mes voyages » montre les voyages à venir dans la liste et sur la carte ; en toucher un l'ouvre. Un visiteur de la seule Ionienne n'y voit pas l'Ionienne.
- Quand un autre voyage est ouvert, aucune donnée de l'Ionienne ne se voit : titre, accueil, légende, jours, urgences, budget, sac, partage. Sans copie sur le téléphone et sans réseau, un écran d'attente le dit.
- Chaque voyage garde son prénom, ses votes, ses badges, son sac et ses propositions affichées ; revenir à l'Ionienne les retrouve. Les badges d'avant restent à l'Ionienne, même si la mise à jour arrive en ouvrant un autre voyage. Prêter son téléphone dans un autre voyage n'y donne pas ses badges.
- Une fenêtre rechargée garde son voyage. L'icône rouvre le dernier voyage d'équipage ouvert.
- « Retirer de ce téléphone » enlève un second voyage de la liste avec le prénom, le code, le dernier programme, les badges et le sac gardés sur le téléphone ; un brouillon de carnet, une remarque ou une correction pas encore partis y restent. Rien n'est effacé en base. Son lien le rouvre.
- Le bateau s'appelle « nom du bateau » tant que le skipper n'a pas rempli sa fiche. Sur un petit écran, l'accueil donne les dates du voyage.
- Base dans la zone de l'Ionienne : la carte détaillée reste proposée. Hors de cette zone, sans réseau, la carte montre des côtes simplifiées et le dit.
- ✅ v4.3.0 (#640, 01/01/2027) : hors de cette zone, avec du réseau, la carte du programme (et le placement d'un spot) montre la vraie carte OpenStreetMap, demandée à OpenFreeMap pour la région affichée, seulement quand la carte est à l'écran. Rien n'est gardé : sans réseau, si elle ne vient pas ou si elle lâche en route (réseau faible), le dessin reprend. Quand « Ma position » cadre la vue sur soi, elle n'est pas redemandée tant qu'on n'a pas touché la carte. Fichier : `ext/fond.js`.

**Importer un voyage à venir (#572)** ✅ v3.12.0, 31/12/2026. Fichiers `v3/voyage-avenir.js`, `second-creer.js` ; plan : `_source/plans/2026-12-29-importer-un-voyage-a-venir.md`.
- Quand le skipper choisit dans « Importer un voyage » un fichier qui finit aujourd'hui ou plus tard, il voit un aperçu « Voyage à venir » : départ, port, retour, heure sur place (modifiable), ce qui entre, ce qui n'entre pas, et les notes, qui seront lues par l'équipage et les visiteurs. Rien n'est créé avant « Créer le voyage ». Un fichier passé entre comme souvenir, comme avant.
- Le voyage créé porte le programme : escales, nuits, visites, titres, horaires et notes. Les routes sont recalculées ; le dernier jour n'en trace pas. Photos, météo, vols, tracés et milles du fichier ne sont pas repris.
- Refus sans rien créer : un seul jour, plus de 40 jours, plus de 80 escales ou 80 visites, plus de 12 escales un jour, aucun port ni mouillage.
- Création coupée : « Reprendre » finit le même voyage, avec son programme. Une création déjà en cours bloque un nouvel import. Le même nom au même premier jour déjà dans la liste : l'appli demande avant d'en faire un second.
- Équipier, visiteur ou second voyage ouvert : pas de création. Hors ligne : l'aperçu s'affiche et dit que la création attend le réseau.
- Dans un second voyage, un trajet qui sort des côtes connues autour du port de départ n'est pas tracé : « trajet non calculé ».

**Liens** : `#w=trips/<clé>` (équipage), `#x=pub/<clé>` (visiteurs). Une version sans la 3.0 ouvre l'Ionienne et n'écrit rien. Un voyage créé en recette ne s'ouvre pas dans la vraie appli.
**Pas encore** : changer les dates ou supprimer un voyage créé ; carte détaillée hors ligne hors de l'Ionienne ; import d'un voyage passé depuis un second voyage. Des textes généraux (sécurité, quiz) citent encore la Grèce.
**Sauvegarde** : un seul voyage peut être restauré, par son repère ; les autres ne bougent pas.

### Passer la croisière en historique (#407)
✅ 27/12/2026, dans l'appli de l'équipage depuis la 3.0.8 (écrit en 2.27.18). Fichiers `_source/v3/voyage-histoire.js` (écrans, déroulé) et `voyage-histoire-regles.js` (calculs) ; accès à la base : `S.histoire` (`_source/v3/fb/entree.js`) ; plan : `_source/plans/2026-12-27-passer-en-historique.md`. Rien à recoller dans Firebase.

**Passer (skipper propriétaire, avec Google et du réseau)**
- Quand je touche « Passer en historique… » dans le menu du skipper, je vois trois étapes : préparer la copie, choisir qui pourra relire, passer. Rien ne se fait tout seul, ni à une date. Dans la vraie appli, le bouton n'apparaît qu'une fois la croisière finie ; en recette, tout de suite, pour essayer.
- Quand je prépare la copie, rien ne change pour l'équipage ; la croisière est recopiée dans « Mes voyages », vue de moi seul. Arrêtée, elle se reprend.
- Avant de confirmer, je vois ce qui se relira, ce qui est gardé sans se relire, les prénoms de l'équipage à côté des adresses désignées et combien d'équipiers, au moins, perdraient l'accès. L'appli ne sait pas à qui est chaque adresse.
- Quand je confirme, la copie est refaite et relue ; s'il manque une photo, je le vois avant que rien ne ferme, et je choisis « Réessayer » ou « Continuer quand même » (cet accord ne vaut que pour le manque montré). Un manque apparu ensuite est dit sur l'écran « En historique ». Textes ou lieux changés sur un autre appareil : je dois d'abord rouvrir l'appli. Puis le lien visiteur est coupé, l'équipage fermé, la copie ouverte aux personnes désignées, dans cet ordre.
- Interrompu avant la fermeture : l'équipage garde tout. Après : « Passage à finir », que je termine d'un toucher. Si le réseau lâche au moment de fermer, l'appli dit qu'elle ne sait pas encore.
- Hors ligne, équipier, simple code skipper ou autre compte Google : pas de bouton, ou un refus expliqué ; la base refuse aussi. En recette, un second voyage ne peut pas passer en historique, et la vraie croisière n'est jamais touchée.

**Après**
- Quand j'ouvre l'ancien lien d'équipage, je vois « Cette croisière est rangée en historique », sans rien d'elle, et « Relire avec Google ». Le voyage ne s'ouvre qu'aux personnes désignées. Le dernier programme gardé sur le téléphone est effacé (la copie Firebase attend si un second voyage s'y trouve ou si une autre fenêtre est ouverte ; toutes les fenêtres se ferment). Mon prénom, mon sac et mes badges restent, pour une annulation.
- Quand un ajout n'avait pas été confirmé avant la fermeture, je le vois sous « Pas enregistré », texte, photo ou choix (vote, « je m'en occupe »), avec « Copier » et « Enregistrer la photo », même si j'ai fermé l'appli entre-temps, jusqu'à « C'est noté ». Vaut aussi quand un autre voyage était ouvert au retour du réseau et que le skipper a rouvert la croisière depuis (relecture de la 3.0.0).
- Sans réseau ou si la base ne répond pas, rien ne se ferme ; un écran déjà fermé le reste.
- Skipper : l'accueil met « Mes voyages » en premier et dit « En historique · lecture seule ». Je revois tout ; aucune modification ne part, et ce que j'ai tapé reste dans son formulaire. « Gérer l'historique » reste dans le menu. Tant qu'elle est rangée, le menu ne propose plus ni annonce, ni proposition à relire, ni lien visiteur, ni texte à modifier, ni « Passer en équipier » ; tout revient quand je la rouvre (#462, 27/12/2026).
- La croisière quitte « À venir ». Dans « Mes voyages », je relis jours, étapes du programme, milles, météo, photos, mots, notes d'équipage et livre de bord. Le mot d'une photo est sa légende : photo fermée ou retirée, il part avec elle. Les photos publiées sont ouvertes, celles jamais publiées restent vues de moi seul. Votes, listes, idées, réservations et quiz restent en base, sans se relire.

**Annuler** : « Rouvrir la croisière » referme la copie aux personnes désignées, puis rend la croisière à l'équipage. Le lien visiteur reste coupé. **Photo retirée de la copie** (relecture de la 3.0.0) : une demande pas encore tranchée arrête la réouverture, le skipper efface ou remet d'abord ; une photo effacée quitte aussi le carnet d'origine avec son mot, après une question, et ne revient donc pas à l'équipage. La copie reste fermée aux personnes désignées pendant la question, et se rouvre si le skipper renonce. Effacer la copie demande aussi d'avoir tranché : sinon l'original d'une photo seulement demandée au retrait serait détruit. Tout le reste revient tel quel. Repasser retombe sur la même copie, corrections gardées. Après une base perdue puis remise, le propriétaire rouvre sans redonner le code skipper (#462) ; la ranger à nouveau demande d'avoir rouvert son lien skipper avant la remise.
**Pas encore** : un téléphone jamais reconnecté garde ce qu'il avait ; un autre appareil du skipper resté sur une ancienne version peut encore écrire dans la croisière, sans effet sur la copie.

### Voyages passés : importer, lire, carte, « Mes voyages » (#396, #397, #398, #400)
✅ 26/12/2026. Écrans dans `_source/v3/voyage*.js` et `voyages.css` ; plan : `_source/plans/2026-12-26-lire-voyages-passes.md`. Les écrans lisent la base par la connexion à part (#395) ; en mode démo, une base en mémoire la remplace. Le moteur est essayé avec les vraies règles (L1 à L5).

**« Mes voyages » (#400)**
- Je vois « Mes voyages » sur l'accueil, sous le bouton principal. L'aperçu « comme mes proches » ne l'a pas ; un visiteur ne l'a que si un voyage passé s'est déjà ouvert sur son téléphone par un lien (#402).
- Quand je l'ouvre, je vois la croisière en cours en tête (elle s'ouvre sans réseau), puis mes voyages passés, du plus récent au plus ancien, avec dates et milles à la voile (« au moins » quand un jour n'a pas de nombre).
- Quand je touche « Carte », je vois un point par endroit ; deux voyages au même endroit se choisissent sous la carte. ✅ v4.1.0 (#631) : avec du réseau, le fond est une vraie carte (OpenStreetMap, par OpenFreeMap, qui reçoit les régions regardées) ; sinon le dessin simple.
- ✅ v4.1.0 (#631) : « Bilan » (à la place d'« Années ») range les voyages par année ; chacun montre son titre, ses dates, son bateau (nom, modèle, photo), le vent de chaque jour à la couleur de son niveau (« – » si inconnu) et la phrase du jour le plus fort. Les jours et le bateau se lisent après la liste ; sans réseau, seuls les voyages gardés sur le téléphone les montrent. Une personne désignée n'y voit que ses voyages. Météo indicative, pas un relevé de bord.
- Sans compte Google, je vois seulement l'invitation à me connecter ; avec un compte qui n'a aucun voyage, « Aucun voyage passé pour ce compte ». Rien ne dit qu'il en existe pour d'autres.
- Sans réseau : les voyages gardés sur ce téléphone (#403), sinon « Les voyages passés demandent du réseau » et « Réessayer ».
- « Retour » d'Android recule d'un écran à la fois, jusqu'à l'accueil. À la fermeture, rien du voyage ne reste dans le téléphone, sauf si j'ai choisi de le garder (#403).
- Rien n'est demandé à la base ni à Google tant que je n'ai pas touché « Mes voyages ».

**Importer (#396), skipper seul**
- Quand je choisis le fichier d'un voyage (un seul fichier, préparé à part), je vois d'abord ce qui va entrer : jours, étapes, lieux, photos, poids, et ce qui est refusé avec la raison. Rien n'est écrit avant « Importer ».
- Un fichier qui n'est pas un voyage, coupé, ou d'un format plus récent est refusé avec sa phrase.
- Chaque image est refaite par le téléphone : ni position, ni date, ni tampon caché, ni octet après la fin. Une image illisible est refusée seule, le reste entre.
- **Toutes les photos entrent fermées (vues du skipper seul)** ; ce que le fichier propose (`vis`) est gardé dans le dossier réservé au skipper. Choix de Claude, à changer en ouvrant les photos (#404).
- Si l'envoi s'arrête (réseau, écran quitté), je vois « Import en pause » et où il en est ; « Reprendre » continue sans doublon. Tant qu'il n'est pas complet, je suis seul à voir le voyage, marqué « Import inachevé » dans ma liste.
- Un voyage déjà entré : je suis prévenu avant tout remplacement. « Remplacer » garde ce que j'ai réglé dans l'appli (photos ouvertes, cachées, retirées) et retire ce qui n'est plus dans le fichier, champ par champ (une légende ôtée disparaît). Une photo dont l'image a changé se referme. Pendant le remplacement, je suis seul à voir le voyage. Si je quitte l'écran sur l'avertissement, rien ne change.
- Le bilan donne les jours, les étapes, les photos et la place utilisée. Si des photos n'ont pas pu entrer, il dit « Entré, sauf N photos » et pourquoi ; si le téléphone ne lit plus le fichier, l'import se met en pause et me demande de le rechoisir.
- Une valeur mal écrite dans le fichier (preuve inconnue, heure impossible) est écartée et nommée dans l'aperçu.
- « Effacer ce voyage » demande confirmation, retire les accès, vide les dossiers, puis marque la fiche « retirée » (elle ne se supprime pas).
- Limites : grande image 300 000 signes, vignette 16 000, 60 Mo par voyage.

**Lire (#397)**
- Quand j'ouvre un voyage, je vois sa couverture (une à trois photos vedettes), son résumé (zone, milles, météo), puis un bandeau par jour ; un jour dont on ne sait rien dit « Rien de connu ce jour-là ».
- ✅ 27/12/2026 (#464) : le fichier d'un voyage peut donner, dans la météo d'un jour, le matin, le midi et le soir (champ facultatif `moments` : ciel, température, vent et son côté, rafales). La journée les montre dans les cases du carnet, pour les moments connus seulement. Un voyage importé sans ce champ se lit comme avant ; rien n'est deviné.
- ✅ 27/12/2026 (#469) : créer un voyage (import ou second voyage) demande d'être propriétaire Google et rattaché par le code d'une croisière déclarée, que la fiche du skipper nomme. Cette fiche (une par compte, commune à la vraie appli et à la recette) n'est réécrite par « Importer un voyage », par la création d'un second voyage et par la copie de l'historique que si le compte est chef de la croisière ouverte : une recette ouverte sur une autre clé que la vraie appli garde la fiche écrite par la vraie appli (à la publication de la page des proches), et les créations y passent. Un import refusé avant toute écriture renvoie à « Vérifier mon compte ». Reste connu : en recette, publier ou couper la page des proches réécrit encore la fiche. Tests U4692, E4691, F21, N7 de `second-emu.mjs`.
- ✅ 27/12/2026 (#469, suite) : « Vérifier mon compte » a deux parties. « Pour passer cette croisière en historique » : les lignes d'avant, dont un « non » n'empêche rien d'autre. « Pour créer ou importer un voyage » : une ligne par condition que la base regarde (voyages passés connectés avec Google ; même compte que la croisière ; la fiche du skipper existe ; propriétaire, puis rattaché par le code, dans la croisière qu'elle nomme, et dans sa vraie croisière si c'est une recette), chacune avec le geste qui répare ; la première qui ne dit pas « oui » est ce qui bloque. Ces lignes demandent d'avoir ouvert « Mes voyages ». Ni clé de voyage, ni identifiant de compte, ni adresse à l'écran. Un import refusé dit quelle écriture l'a été (créer le voyage, rouvrir un voyage déjà entré, jours et lieux, photo, dernières écritures) ; un fichier qui ne peut pas entrer tel quel est dit comme tel, sans parler du compte ; le journal technique note le code et l'étape. Tests U4693, U4694, E4691, F21, F23.
- ✅ 27/12/2026 (#469, réparation) : en recette, « Importer un voyage » et la création d'un second voyage remettent d'eux-mêmes la fiche du skipper sur la croisière de la vraie appli de ce téléphone, si la fiche ne nomme pas déjà une croisière dont il est le chef et s'il est le chef de celle-là (propriétaire Google et rattaché par le code, relus en base). Jamais une clé de recette. Plus besoin d'ouvrir la vraie appli d'abord. L'import attend cette fiche avant sa première écriture, dans la vraie appli aussi, 25 s au plus ; « Reprendre » retente la fiche, et fermer pendant l'attente ne crée rien. La clé est lue dans la mémoire du téléphone : si la recette et la vraie appli n'y partagent pas la même (icônes séparées sur iPhone, non essayé), la fiche n'est pas remise. Règles Firebase inchangées. Deux fiches séparées (vraie appli, recette) : plan `_source/plans/2026-12-27-deux-fiches-skipper.md`, prévu après la 3.0. Tests U4695, E4692, E4693, F26.
- ✅ 27/12/2026 (#463) : sur le fond détaillé de la grande carte et de l'écran de correction, chaque numéro est posé sur son lieu et suit la carte quand on la déplace ou qu'on zoome (ils se rangeaient en bas de la carte).
- ✅ 27/12/2026 (#457) : sous le résumé, la météo jour par jour dessinée comme le graphe du carnet (barre du vent à la couleur du niveau, ciel, houle, flèche et côté d'où vient le vent, vent, rafales ; légende calme, tranquille, agité, musclé ; un jour sans météo dit « météo inconnue »), la température de l'eau, puis la carte du trajet dans la page (dessin simple, sans réseau ; la toucher ouvre la grande carte). Chaque bandeau de jour porte l'icône du ciel, la température et le vent. Une journée s'ouvre sur l'encadré du carnet (mot du niveau à sa couleur, icône, force du vent) et la carte du jour, numérotée comme ses étapes.
- Quand j'ouvre un jour, je vois ses étapes dans l'ordre, avec pour chacune d'où on le sait (position, photo, saisi) et ses photos.
- Quand je touche une photo, la grande image se charge à ce moment-là ; sans réseau, l'écran le dit et propose de réessayer.
- Skipper : un cadenas sur les photos fermées, la liste « À vérifier » (ce qui a été supposé à la reprise) et « Effacer ce voyage ».
- Personne désignée : le même voyage, sans ces boutons, avec les seules photos ouvertes et non cachées. Refusé, absent ou retiré : le même message, « Ce voyage ne peut pas s'ouvrir ».

**Carte (#398)**
- Quand j'ouvre « Carte du voyage », je vois les étapes numérotées et le trajet : trait plein à la voile, tirets pour les autres moyens (avec ou sans tracé), pointillés pour un trajet à la voile sans tracé enregistré, dessiné en ligne droite (il peut couper une terre) ; le trait s'interrompt quand un jour est inconnu. Les milles ne comptent que la voile.
- ✅ v3.10.2 : un « Passage » sans nom ni note (et sans photo) est un point de trajet : ni numéro, ni ligne, ni repère, la route passe par lui. Posé à la main par le skipper, le trajet à la voile de part et d'autre est en trait plein ; ce qui est estimé dans un fichier importé reste en pointillé. « Corriger cette journée » le montre comme « Point de trajet », avec des champs en pleine largeur.
- La carte simple (côtes simplifiées) marche sans réseau une fois le voyage ouvert. Avec du réseau, un fond détaillé est demandé à OpenFreeMap : il reçoit la région regardée, jamais le voyage, ses étapes ni son identifiant. S'il ne vient pas, la carte simple reste.

**Menu d'un voyage passé (✅ v3.7.1, #582)**, le même que celui de la croisière à venir :
- Le voyage s'ouvre sur son sommaire : la grande photo, les rubriques (La carte, Météo, Le bateau, Accès et partage, Photos, Ce voyage), puis « Revoir les jours ». Plus d'onglets.
- Les rubriques suivent les droits : une personne désignée voit « Qui a accès » et « Sur ce téléphone », sans import, partage, choix des photos ni effacement ; une copie hors ligne ne propose que ce qu'elle peut montrer.
- Rubrique à plusieurs pages : leur liste ; sinon sa page. Retour nommé, un cran à la fois.
- En grand écran (paysage, 1000 × 600 et plus) : menu à gauche, les jours d'abord, sur toute la largeur.


### Voyages passés : retirer une photo, partager, garder pour la mer (#401, #402, #403)
✅ 26/12/2026, dans l'appli de l'équipage depuis la 3.0.8. Plan : `_source/plans/2026-12-26-partager-garder-voyages.md`. Code : `voyage-retrait.js`, `voyage-partage.js`, `voyage-garder.js`, et les règles pures dans `voyage-regles.js`.

**Retirer une photo (#401), toute personne du voyage**
- Quand j'ouvre une photo en grand et que je touche « Retirer cette photo », une confirmation dit qu'elle disparaît pour tous, que le skipper verra que la demande vient de moi, et que les copies de sécurité la gardent encore au moins 31 jours.
- Quand je confirme, la photo quitte l'écran, la couverture, la mémoire et la copie du téléphone. Sur les autres téléphones où le voyage est ouvert, elle disparaît sans recharger, même affichée en grand ; sur un téléphone resté sur « Mes voyages », la couverture part au retour sur l'appli (une relecture par minute au plus ; la liste reste à l'écran pendant ce temps, et si le réseau rate). Si le retrait échoue alors que j'ai déjà refermé la photo, un message le dit.
- « Photo retirée · Annuler » reste neuf minutes et demie en bas de « Mes voyages » (le serveur accepte dix minutes), tant que l'appli n'est pas fermée. Annuler ôte aussi mon nom et l'heure. Trop tard, ou décidé par le skipper : « demande au skipper de la remettre ».
- Sans réseau : « Il faut du réseau : rien n'est parti », et rien ne part plus tard. Réponse perdue : la photo est relue ; l'écran dit qu'elle est toujours visible, qu'elle est retirée (avec « Annuler »), ou « On ne sait pas encore si c'est passé » avec « Vérifier ».
- Déjà retirée par quelqu'un d'autre : elle disparaît, sans « Annuler ».
- Skipper : la carte du voyage et sa page portent « 1 demande de retrait ». « Photos retirées » montre chaque photo, qui l'a demandé (« une personne du voyage » si on ne sait plus) et quand. « Effacer » demande confirmation et est définitif : ni un import, ni une restauration ne la ramène. Effacer tout le voyage garde aussi la marque des photos retirées : un nouvel import ne les remontre pas. « Remettre » efface le nom et la date. Si la demande a changé entre-temps, rien n'est fait et l'écran montre où elle en est.
- Une photo retirée n'est plus dans le voyage du skipper non plus, seulement dans « Photos retirées ».

**Partager (#402), skipper**
- « Partager ce voyage » dit que seules les personnes désignées peuvent ouvrir, combien de photos sont visibles, fermées et retirées, et qui peut ouvrir. J'écris une adresse Google, puis « Donner l'accès ».
- Avant le premier accès d'un voyage, l'écran demande si j'ai prévenu les personnes que l'on voit, enfants compris.
- Une adresse mal écrite est refusée, une faute courante (« gmial.com ») est signalée dans « Partager », avant tout envoi ; un voyage effacé ne reçoit plus d'accès ; une adresse déjà désignée ne compte qu'une fois. « Retirer » agit tout de suite, « Remettre » le rend.
- « Partager, par personne », dans « Mes voyages » : une adresse, ses voyages à cocher ; chaque case part seule. La même chose se lit depuis chaque voyage.
- Sans réseau : « rien n'est partagé ni retiré », et rien ne part plus tard. Un geste raté : la liste est relue et dit ce qui est vrai.
- « Envoyer le lien » ouvre le partage du téléphone (sinon copie, sinon texte à copier). Le message n'a ni titre, ni date, ni lieu. L'appli n'écrit à personne.

**Ouvrir par un lien (#402)**
- Quand je touche le lien et que je suis connecté avec la bonne adresse, j'arrive sur le voyage ; « retour » mène à « Mes voyages ». Sinon l'écran demande la connexion Google d'abord. Il marche sans invitation 2027 et chez un visiteur, n'inscrit personne à la croisière et ne montre rien d'elle à un visiteur.
- Sans droit, le même écran que le voyage existe ou non : « Ce voyage ne peut pas s'ouvrir avec ce compte », le compte utilisé et « Changer de compte ». Le titre de l'onglet ne change jamais.
- Pas de réseau, limite de la base, panne, voyage en cours de remplacement : une phrase à part et « Réessayer », jamais l'écran de refus.
- Le lien est `…#voy?v=<voyage>` : cette partie n'est pas envoyée au serveur du site. Elle quitte l'adresse à l'ouverture et n'est rangée nulle part.
- En bas de « Mes voyages », toute personne connectée voit son compte, « Changer de compte » et « Se déconnecter ».
- Le rappel « Avant de partager » vaut pour la personne et le voyage affichés : changer d'écran l'abandonne.
- Un voyage gardé s'ouvre par son lien même quand le réseau est muet. Le lien n'efface jamais la copie du skipper.

**Garder pour la mer (#403), toute personne du voyage**
- « Garder sur ce téléphone », en bas de la page d'un voyage complet, dit le poids et la place libre avant de confirmer, puis « 7 photos sur 13 ». Ensuite : « Il s'ouvre sans réseau, sauf les photos et notes ajoutées », ou « 12 photos manquent » et « Reprendre », qui ne relit que le reste. La copie avance tant que je reste sur ce voyage.
- Les photos et notes de la rubrique « Ajouts » des journées (#406), par moi ou les autres, ne sont pas dans la copie ; les photos du voyage, affichées sous les mêmes journées, y sont. L'écran le dit avant de garder, à la confirmation, une fois gardé et sur la journée lue depuis la copie, où il faut du réseau pour les voir (✅ 4.4.12, 02/01).
- Sans réseau, la liste, le voyage, ses jours, sa carte simple et ses photos s'ouvrent depuis la copie, y compris après un rechargement de l'appli. Avec un réseau muet, la copie s'affiche au bout de quatre secondes et la vérification continue : un refus tardif ferme tout.
- Quand mon accès est retiré, la copie s'efface dès que « Mes voyages » s'ouvre avec du réseau, même si l'appli est restée ouverte. Le contenu des copies est relu une fois par heure au plus. Une panne, un réseau muet, la limite de la base ou un voyage en cours de remplacement ne l'effacent pas. La copie du skipper ne s'efface que s'il a effacé le voyage. Une photo retirée quitte la copie.
- « Ne plus garder » rend la place. « Se déconnecter » efface les copies après accord ; « Changer de compte » demande s'il faut les effacer. Les voyages gardés par un autre compte ne se voient pas, même hors ligne après un lien refusé.
- Téléphone plein : dit avant si la place manque (30 Mo de marge) ; en route, ce que l'essai a pris est rendu et la croisière 2027 n'est pas touchée.
- L'écran dit : « Un téléphone jamais reconnecté garde sa copie. » Dans un navigateur, il dit aussi que la copie ne se lira pas depuis l'icône.
- La copie est rangée à part (`voyages-gardes`), hors de ce que les mises à jour vident. Elle ne contient ni adresse, ni note du skipper, ni photo retirée. Garder un voyage n'ajoute aucune carte détaillée.

**Limites connues** : une photo déjà vue ou une capture d'écran ne se reprennent pas. « Annuler » ne survit pas à la fermeture de l'appli. Les photos s'ouvrent aux autres avec le ticket #404. Non vérifié : vrai téléphone, Safari, vraie fenêtre Google, lien ouvert depuis une messagerie.

### Voyages passés : le bateau (#488)
✅ v3.0.6. Plan : `_source/plans/2026-12-27-bateau-voyages-passes.md`. Code : `voyage-bateau-regles.js`, `voyage-bateau.js`.

- Sur un voyage, « Le bateau » ouvre une page comme celle de l'Ionienne : texte, prix, photos en grand, plan. Qui peut lire le voyage peut la lire.
- Le skipper seul voit « Ajouter le bateau », puis « Remplacer le bateau » et « Retirer le bateau ». Il choisit un fichier `.bateau`, voit un aperçu, puis confirme. L'ancien bateau reste en place tant que l'envoi n'est pas fini.
- Envoi coupé : « Reprendre » finit, « Abandonner » retire ce qui est parti. Pendant les dernières écritures, « Retour » attend.
- Un fichier de voyage, abîmé ou d'une version plus récente est refusé avec la raison. Un `.bateau` donné à « Importer un voyage » est refusé avec la marche à suivre.
- « Garder sur ce téléphone » emporte le bateau et ses photos. Effacer le voyage efface le bateau.
- Abandon sans réseau : le téléphone le note et retire les images au prochain passage sur la page du bateau.
- Limite : une vieille sauvegarde restaurée peut ramener un bateau retiré ; il se retire de nouveau dans l'appli.
- Base : `voyages/<v>/traces` (`bateau` et ses images), la fiche note `bat`, les envois en cours sont dans `prive`. Aucune règle à recoller.

### Voyages passés : choisir les photos, corriger une journée, ajouter (#404, #405, #406)
✅ dans l'appli de l'équipage depuis la 3.0.8 (écrit en 2.27.13). Plan : `_source/plans/2026-12-26-corriger-completer-voyages.md`. Code : `voyage-choix.js`, `voyage-corriger.js`, `voyage-ajouts.js`, `voyage-ecrire.js`, `voyage-corrige-regles.js`.

**Choisir les photos (#404), skipper**
- Quand je touche « Choisir les photos », je les vois jour par jour et lieu par lieu, « Montrée » ou « Toi seul ». Une photo proposée « pour toi seul » demande un accord, avec la raison.
- « Montrer plusieurs photos » (✅ 3.0.9, 27/12, #504) : je coche des photos « Toi seul », ou « Tout le jour », puis « Montrer N photos » et une seule confirmation (300 au plus à la fois). Si des photos proposées « pour toi seul » sont cochées, la confirmation le dit et permet de les laisser de côté. « Annuler » les referme toutes ; tout est enregistré ou rien. ✅ v4.0.3 (#627) : « retour » avec des photos cochées demande avant de les perdre. Les textes venus d'un fichier ou de la base perdent aussi les adresses écrites sans « http » ni « www ».
- Je mets jusqu'à trois couvertures parmi les photos montrées, je choisis la photo du jour, je range une photo dans une autre étape, j'en retire ou j'en ajoute depuis le téléphone (« Ajouter et montrer » ou « pour moi seul », 400 photos au plus par voyage).
- « Annuler » défait la dernière action, puis la précédente, tant que l'appli n'est pas fermée.

**Corriger une journée (#405), skipper**
- Titre, transport, note, vent, houle, milles du jour ; étapes : nom, type, heure, note, moyen et milles du trajet, ordre, retrait, ajout et déplacement d'un point sur la carte.
- Rien ne part avant « Enregistrer ». Un trajet dont le départ ou la position change perd ses milles ; ✅ v4.0.3 (#627) : il les retrouve si l'étape revient à son départ et à sa place avant l'enregistrement. Un vent, une houle ou des milles hors limites sont dits dès que l'écran se redessine. Aucun chemin en mer n'est calculé : les milles se tapent, la distance à vol d'oiseau est proposée.
- Journée changée sur un autre appareil : je choisis d'appliquer mes changements par-dessus, ou de garder les leurs.
- Une relance d'import ne remplace pas ce que j'ai corrigé, mes couvertures ni mes photos ajoutées.

**Ajouter (#406), personne désignée**
- « ＋ Ajouter ma photo ou ma note » : un jour, une étape si je veux, des photos (20 au plus, réduites, sans position ni date), une note, mon nom. Les personnes du voyage le voient tout de suite, sans relecture.
- Sans réseau, l'ajout reste « Pas encore envoyé » sur le téléphone et part au retour du réseau, une seule fois.
- ✅ v4.0.3 (#627) : « Annuler le retrait » reste proposé quand je change de jour et reviens.
- Je retire le mien (avec « Annuler ») ; toute personne du voyage peut cacher un ajout, le skipper décide dans « Photos retirées » et peut nommer les personnes.
- Les ajouts ne sont pas dans la copie gardée pour la mer. Le skipper n'ajoute pas de note : ses textes vont dans la journée.


### Météo à emporter en mer (#570)
✅ 3.7.0, 29/12. Plan : `_source/plans/2026-12-29-meteo.md`. Code : `ext/meteo-emport.js`, `v3/voyage-meteo.js`, carte du vent `ext/meteo-carte.js`, calculs `mt…` dans `core.js`.

- 🧪 v4.5.0 (#692) : la houle se lit avec sa direction (« d'où elle vient », comme le vent ; la flèche montre où elle va). Vue « Houle » de la carte, hauteur en mètres ; la direction suit la hauteur sur les cartes de réponses, la page du mouillage et le tableau de l'escale. Une prévision sans direction reste lisible, sans flèche. La valeur est la mer totale (vagues du vent et houle).
- 🧪 v4.5.0 (#692), **carte du vent refaite** : la vraie carte OpenStreetMap autour des escales (image préparée au téléchargement, lue sans réseau ; à défaut le dessin simplifié des côtes, et l'écran le dit), escales nommées (⚓ port ou base, ☾ mouillage ou bain), vent en mer et aux escales, flèche-pastille, quatre couleurs expliquées, phrase de résumé, jours puis tranches de 3 h à toucher. Toucher une escale : vent, rafales, direction, mer et courant de la journée. Les flèches ‹ › passent d'une prévision gardée à l'autre (5 au plus), chacune avec sa carte ; sans carte gardée, c'est dit.
- 🧪 v4.5.0 (#692), **courants** : force en nœuds et direction **vers** où il porte, partout où la météo d'un lieu s'affiche (réponses, heure par heure, jour par jour, voyage rangé, carte), seulement quand le service en donne ; bouton « Vent / Courant » sur la carte. Le carnet de bord n'en note pas. Source : modèle SMOC de Météo-France (Copernicus Marine), maille de 8 km, peu fiable près des côtes et dans les courants de marée : l'écran le dit.
- 🧪 v4.5.0 (#692), **sources** nommées sous la page et la carte. OpenFreeMap reçoit la région des escales au téléchargement.
- 🧪 v4.4.19 (#691) : le menu « Où » propose tous les lieux du programme (mouillages, ports, bains, base), une fois chacun ; un bain n'est pas proposé d'office. « C'est la météo d'aujourd'hui, pas celle de ta semaine » ne s'affiche qu'avant le premier jour du voyage.
- 🧪 v4.6.0 (#575) : « Retirer de ce téléphone », sur le voyage qui a écrit les notes d'origine (le premier ouvert ici), efface aussi ses prévisions par escale, qui n'ont pas sa clé dans leur nom. Celles des autres voyages restent.
- Sur la page Météo, « Télécharger la météo du voyage » enregistre les prévisions de tous les lieux du programme (40 au plus, les autres sont nommés). Tout ou rien : une coupure ne change rien. La mer peut manquer seule pour un lieu, qui est nommé ; si la mer ne vient pas du tout alors qu'on l'avait, rien n'est écrasé.
- En tête : cet après-midi, cette nuit, demain (vent, direction, mot, rafales, mer), heure de réception, avertissement après 24 h. Puis « Prêt pour la mer » (seulement si tous les jours à venir, la mer et l'alerte de vent des nuits sont là ; sinon « Presque prêt » ou « Emportée, mais pas pour tous les jours »), jour par jour au mouillage de la nuit, et « à regarder dès le » au-delà de 7 jours.
- Cinq prévisions gardées au plus, une par demi-journée ; chaque valeur est comparée à la précédente. L'alerte de vent de la fiche de nuit lit toujours la dernière, même quand une ancienne est ouverte.
- Carte du vent : flèches chiffrées sur les côtes, par pas de 3 h, 80 points au plus. Hors d'Europe, pas de dessin des côtes. Si elle rate, les lieux restent.
- Voyage rangé avec une étape aujourd'hui ou à venir : même chose dans son onglet Météo, après « Garder sur ce téléphone ». Positions arrondies à 2 décimales, et l'écran dit qu'elles partent chez Open-Meteo. La météo s'efface avec la copie.
- Skipper et équipier : pareil, chacun sur son téléphone. Visiteur et démo : ni bouton ni nouvelle donnée.
- Source : Open-Meteo (gratuit non commercial, CC BY 4.0). Ne remplace pas le bulletin officiel.
- Retour arrière : la version d'avant lit toujours la copie par lieu (`ion27:met:`) du voyage principal et ignore le reste. Un second voyage a ses propres copies (suffixe), qu'elle redemande.
