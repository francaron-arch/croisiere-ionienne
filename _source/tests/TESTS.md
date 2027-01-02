# Catalogue de tests

Chaque test a un identifiant (F1 et S10 servent deux fois : le titre les distingue). Les tests marqués **unit** sont les tests unitaires de `_source/tests/unit.js` (fonctions pures de `_source/core.js`, sans navigateur, moins d'une seconde). Les tests marqués **auto** sont joués par `_source/tests/e2e.js` (l'appli dans un vrai navigateur, comme un utilisateur). Les tests marqués **main** se font à la main sur un vrai téléphone, parce qu'ils dépendent du réseau réel, de Firebase ou d'Android.

## Lancer les tests

```
node --test _source/tests/unit.js                      # tests unitaires
python3 _source/scripts/build_repo.py
python3 -m http.server 8765 &                          # à la racine du dépôt
NODE_PATH=/home/user/build/node_modules node _source/tests/e2e.js      # tout
NODE_PATH=/home/user/build/node_modules node _source/tests/e2e.js E    # seulement les tests E…
```

Il faut `puppeteer-core` (npm) et Chrome ou Chromium (variable `CHROME` si le chemin est différent). Les captures vont dans `/tmp/ion27-shots` (variable `SHOTS`). Sur GitHub, les contrôles complets prennent 6 minutes environ : tous les essais longs sont répartis sur 12 machines (`ecrans.yml`). Une suite `…-e2e.js` accepte `LOT=0/4` : un quart de ses essais.

**Les vraies données ne sont jamais touchées.** Les tests tournent en mode démo (`?local`, base dans le `localStorage` d'un profil de navigateur jetable). Toute requête qui ne vise pas le serveur local est soit simulée (Open-Meteo, Photon, Nominatim, Wikipédia, Commons), soit bloquée, y compris Firebase.

Un test échoue aussi s'il y a une erreur JavaScript ou une erreur dans la console pendant son déroulement.

## Tests unitaires (core.js)

| Id | Vérifie | Type |
|---|---|---|
| U7 | Filtres : identifiants, liens https seulement, images https ou JPEG intégré de taille limitée | unit |
| U8 | Programme reçu : champs inconnus, liens piégés, types et niveaux invalides retirés | unit |
| U9 | Journées reçues : horaires en texte, étapes à identifiant valide seulement | unit |
| U10 | Idées reçues : liens, images, positions, auteur et légende nettoyés | unit |
| U11 | Documents reçus : identifiant valide obligatoire | unit |
| U534 | Connexion Google ratée : le journal ne garde que le code d'erreur, jamais un message ni une adresse (#534) | unit |
| U12 | Annonces non lues : vues une par une, ancien format, plus de 30 jours | unit |
| U13 | Bonjour : « Bonjour » suivi du prénom saisi, le même pour tous | unit |
| U14 | Identifiant tiré du prénom (accents, tirets, espaces, alphabet non latin) | unit |
| U15 | Grec → latin (digrammes, majuscules, mots administratifs retirés) | unit |
| U16 | Recette : données sous `trips/rec_<clé>`, jamais celles de l'équipage | unit |
| U17 | Sauvegarde, purge : plus de 31 jours supprimés, toujours les 4 plus récentes gardées (0, 3, 10 copies, batch en panne) | unit |
| U18 | Sauvegarde : nombre de jours depuis la dernière copie (alerte au-delà de 9) | unit |
| U19 | Sauvegarde : le résumé du journal ne contient que des nombres | unit |
| U20 | Restauration : documents à remettre et à retirer, noms des copies | unit |
| U21 | Rôle skipper : propriétaire Google, ancien code, hors ligne | unit |
| U24 | Sauvegarde de tous les voyages : totaux seulement, aucune clé dans le résumé | unit |
| U25 | Journées : enregistrées sans tableaux imbriqués (refusés par Firebase), relues à l'identique | unit |
| U23 | Journal de sauvegarde : une ligne par voyage, sans clé ni contenu | unit |
| U26 | Position : distance à l'escale choisie ou la plus proche, hors zone | unit |
| U27 | 👍 : données reçues nettoyées, équipiers partis non comptés | unit |
| U28 | Abri de la nuit : vent du secteur exposé entre 18 h et 8 h | unit |
| U29 | Carnet : données reçues nettoyées, triées par jour | unit |
| U30 | Trajet en mer : contourne les terres, proche des trajets dessinés à la main | unit |
| U31 | Alertes de journée : 25 MN, premier samedi, retour du vendredi, nuit | unit |
| U32 | Insertion d'une escale : détour le plus court, jamais après la nuit | unit |
| U33 | Propositions d'escale : type, jour, votes et « à vérifier » nettoyés | unit |
| U34 | « À retirer » : compté à part du 👍, équipiers partis ignorés | unit |
| U35 | Fiche du bateau : champs connus seulement, MMSI à 9 chiffres, valeurs par défaut | unit |
| U36 | VHF : messages complétés, champ manquant visible, nom épelé | unit |
| U37 | Contenu sécurité : identifiants uniques, ni HTML ni tableaux imbriqués | unit |
| U38 | Escale supprimée : idée à retenir de nouveau, ancienne nuit rétablie | unit |
| U39 | Données d'essai (recette) : identifiants « demo- », acceptées par les filtres, comptes justes | unit |
| U40 | Carnet modifié : seuls les champs changés sont envoyés, photo retirée comprise | unit |
| U42 | Nuit remplacée : celle notée sur l'escale redevient la nuit | unit |
| U43 | Escale remise à sa place d'origine | unit |
| U44 | Champ reçu « rep » filtré | unit |
| U45 | Règles à coller : invitation lue dans un texte collé (ponctuation, autre site, lien visiteur), même empreinte pour la vraie appli et la recette | unit |
| U47 | Règles à coller : tous les voyages connus du téléphone listés, le dernier ouvert repéré, clés d'essai signalées | unit |
| U46 | Règles à coller : texte complet, liste vide ou empreinte abîmée refusée, retour arrière | unit |
| U48 | Badges : fiche d'équipage filtrée (identifiants simples, sans doublon) | unit |
| U49 | Badges : ils suivent la personne, pas le téléphone | unit |
| U50 | Rubriques du Brevet : identifiants uniques, questions complètes, ni HTML ni tableaux imbriqués | unit |
| U51 | Idée écartée : « del » filtré, liste à part | unit |
| U52 | Retour à l'origine d'une journée : propositions à retenir et nuit à rétablir | unit |
| U58 | Descriptif d'un lieu OpenStreetMap : champs connus seulement | unit |
| U59 | Genre tapé à la main : mots français traduits pour la recherche | unit |
| U60 | Quiz : 10 par question, −2 par mauvaise réponse, temps borné et écrit en clair | unit |
| U61 | Quiz reçu : questions, séries et nombres permis seulement | unit |
| U62 | Quiz : votes par premier choix et questions maudites | unit |
| U63 | Mode démo : fusion comme Firestore | unit |
| U64 | Séries du mouillage et des gestes : questions complètes, identifiants uniques, chaque série dans une seule famille | unit |
| U65 | Quiz : prochaine série à jouer, en repartant du début | unit |
| U68 | Aperçu d’une escale : le programme est remis en place même si le calcul échoue | unit |
| U90 | Répétition de restauration : écarts entre deux copies comptés par collection | unit |
| U91 | Copies datées par leur publication (pas par le dernier commit) ; copie abîmée signalée sans citer son contenu | unit |
| U92 | Rotation des copies : rien d'effacé pendant une restauration ; brouillons et copies d'avant restauration ne faussent ni la purge ni l'alerte | unit |
| U93 | Restauration : un dossier inconnu de la copie est laissé, un dossier vide est vidé (#114) | unit |
| U94 | Fichier Firebase périmé : remplacé et vérifié, gardé sans réseau ou si le fichier reçu est faux, repris après une coupure (#104) | unit |
| U95 | Position radio : degrés et minutes, hémisphères, arrondi au degré suivant (#146) | unit |
| U96 | Âge d'une prévision : ancienne à partir de 24 h, jour et heure affichés (#138) | unit |
| U97 | Abri de la nuit : prévision complète seulement avec toutes les heures de 18 h à 8 h (#138) | unit |
| U98 | Liste reçue : modification permise après le serveur seulement, réponse vide de la copie ignorée (#137) | unit |
| U99 | Météo sans valeur de vent refusée ; nuit commencée jugée sur les heures restantes (#138) | unit |
| U100 | Données abîmées : champ du mauvais type vidé, ligne sans texte ignorée, choix d'un vote gardés à leur place (#145) | unit |
| U101 | Vitrine : jamais le crédit d'une photo de l'équipage (#157) | unit |
| U102 | Mer absente reconnue, redemandée après 2 minutes (#170) | unit |
| U103 | Abri : la nuit dormie vient du programme (#175) | unit |
| U280 | Invitation de l'accueil : quiz tant qu'il compte, sinon idée ; rien après le départ ni avant réception (#280) | unit |
| U231 | Aperçu « comme mes proches » : seulement sur un téléphone qui a son invitation (#31) | unit |
| U285 | Sous le podium : écart hors de portée, égalité avec le 3e, « Seul au classement » (#285, #410) | unit |
| U410 | Quiz : meilleur passage, étoile gardée, anciens résultats, rien d'écrit pour moins bien (#410) | unit |
| U370 | Équipier retiré : votes, pouces et objet non comptés, liste pas sûre on compte tout, rien d'effacé (#370) | unit |
| U297 | Mode équipier : repère du même voyage, téléphone skipper, jamais un visiteur (#297) | unit |
| U104 | Lien touché appli ouverte ; visiteur qui revient par l'icône (#149) | unit |
| U105 | Compte à rebours en jours calendaires, juste le matin du départ (#124) | unit |
| U106 | Chiffres de la semaine : nuits au mouillage, milles total, plus petite et plus grande journée (#105) | unit |
| U344 | Heure du voyage : compte à rebours, « aujourd’hui », carnet à 4 h et noms des jours identiques sur un téléphone à l’heure de Paris, d’Athènes, de Tahiti ou d’Auckland (#344) | unit |
| U186 | Suppression en attente : gardée jusqu'à la réponse de la base, à la réouverture aussi ; rien sans suppression (#186) | unit |
| U107 | Synchro : « partiront » seulement avec des modifications en file, jamais avant la connexion (#172) | unit |
| U120 | Notes d'équipage : une par personne et par escale, identifiant vérifié, texte borné (#144) | unit |
| U538 | Rubriques de l’accueil selon la phase et la personne (remplace U121, « à faire ») (#538) | unit |
| U635 | Bandeau d’installation : jamais dans l’appli installée, en démo, en visiteur ni après la croix (#635) | unit |
| U545 | Arborescence : tout s'atteint à chaque période ; visiteur et pas encore entré ne voient que ce qui leur est ouvert (#545) | unit |
| U122 | Nouveautés : ajouts des autres jamais vus, même avec une vieille date (#143) | unit |
| U140 | Genre d'une idée : « mouillage » seulement pour qui l'a déjà ; une escale le déduit de son type (#119) | unit |
| U141 | Feuille de route : une ligne par jour, aucune nuit inventée (#90) | unit |
| U4090 | Feuille de route : date de la dernière réponse du serveur, jamais « à jour » (#228) | unit |
| U142 | Pas relié à l'équipage : sans voyage ou voyage d'essai de la recette, jamais un visiteur (#272) | unit |
| U123 | Texte sur une couleur : contraste de 4,5 sur chaque jour et type (#142) | unit |
| U130 | Mesure d'usage : l'appli et le robot donnent la même date de lundi | unit |
| U131 | Mesure d'usage : un geste une fois par semaine, repère abîmé repris à zéro, ancienne semaine effacée | unit |
| U132 | Mesure d'usage : compté seulement si l'on est sûr de ne pas être le skipper ; hors ligne, ce qu'on savait | unit |
| U133 | Mesure d'usage : les trente-trois gestes sont les mêmes dans les règles, le robot et l'appli | unit |
| U134 | Mesure d'usage : semaines closes après dix jours, sans trou, rattrapées, jamais refaites | unit |
| U177 | Mesure d'usage : « revenu » une fois, au premier geste de la semaine qui suit (#276) | unit |
| U178 | Mesure d'usage : « trois jours » au troisième jour différent, une seule fois (#276) | unit |
| U179 | Mesure d'usage : le relevé ne montre un nouveau geste que s'il était mesuré, et plus les trois abandonnés (#276) | unit |
| U135 | Ma place : joueurs, écart au podium à portée seulement, tout pris, seul, après le départ | unit |
| U236 | Super badge : catégorie entière seulement ; vide, inconnu ou en double ne comptent pas (#236) | unit |
| U2750 | Toute écriture de prog ou days passe par `progSet` (#275) | unit |
| U2751 | Reçu : la date de modification n'est gardée que si c'est un nombre (#275) | unit |
| U2752 | Changé ou non : champs vides, coches et champs internes ne comptent pas (#275) | unit |
| U2753 | Changements non vus : par changement, 30 jours au plus, le plus récent d'abord (#275) | unit |
| U2754 | Journée d'un spot, même supprimé (#275) | unit |
| U2755 | « mardi 8 h », puis la date (#275) | unit |
| U256 | Vitrine : photo de l'équipage jamais publiée, photo d'exemple à la place (#256) | unit |
| U181 | Badge : « gagné » ou « à gagner » dans la liste, avec le meilleur passage | unit |
| U2880 | La page construite porte la marque de fin exigée par `sw.js` pour la garder hors ligne (#288) | unit |
| U327 | Lieu trouvé : ce qui est déjà saisi passe devant, ce que la recherche avait rempli est remplacé (#327) | unit |
| U3160 | Bas de journée : propositions du jour, sans le programme, les plus soutenues d'abord (#316) | unit |
| U3161 | Bas de journée : les 8 jours ont leur place dans la semaine, même sans fiche (#316) | unit |
| U1310 | Démo : une mise à jour par chemin n’écrit jamais sur les objets de base (#131) | unit |
| U1311 | Démo : ni dossier, ni fiche, ni compteur nommé « __proto__ » ne touche les objets de base (#131) | unit |
| U129 | Le plafond des erreurs automatiques suit le jour du téléphone (#129) | unit |
| U348 | Remarques en attente : liste, reprise du message unique, envois en vol écartés (#348) | unit |
| U433 | Remarques sans réponse : lesquelles repartent seules, lesquelles sont reproposées, numéro gardé (#433) | unit |
| U346 | Quand demander qui on est, et quand présenter l’appli (#346) | unit |
| U3361 | « Le bon plan » : seules les adresses https sont des liens, ponctuation exclue, texte recollé inchangé (#336) | unit |
| U378 | « Le bon plan » : apostrophe au milieu d'une adresse gardée, autour elle reste du texte ; des milliers de signes collés ne figent rien (#378) | unit |
| U484 | Résas : seuls les champs que j'ai changés partent ; un même champ changé des deux côtés est signalé ; ce que le formulaire montre autrement que la base ne compte pas (#484) | unit |
| U380 | Lien d'idée avec une apostrophe gardé en %27 ; http, guillemets, chevrons et espaces refusés (#380) | unit |
| U385 | « Https:// » reconnu, adresse impossible à garder signalée, lien Navily à apostrophe gardé (#385) | unit |
| U302 | Glisser en plein écran : gauche suivante, droite précédente ; rien si le geste est court, vertical ou la photo agrandie (#302) | unit |
| X288 | Hors ligne : fausse page « OK », autre fichier ouvert en page, fausse photo, faux réglages : la bonne copie reste ; une page plus récente est gardée (#288) | auto |
| U3150 | Carnet : jour proposé, avant 4 h la veille, aucun hors croisière (#315) | unit |
| U3670 | Correction du skipper : fiche du carnet retirée = perdue, toujours là = arrivée, rien à rendre = terminée (#367) | unit |
| U3680 | Carnet : correction en cours gardée (seuls les champs changés), relue filtrée (#368) | unit |
| U3151 | Carnet : brouillon relu filtré, identifiants refusés à la publication (#315) | unit |
| U3152 | carnet : la période de la semaine, sur un ou deux mois | unit |
| U3155 | position notée : arrondie, dans la zone seulement, près d'une escale ou en mer ; points reçus filtrés | unit |
| U3156 | livre de bord reçu : champs connus et bornés, événements triés ; durée | unit |
| U3154 | météo : une houle ou un vent maximum corrigé ailleurs fait demander avant de remplacer | unit |
| U3153 | météo du carnet : vent le plus fort, rafales, mer, matin midi soir ; champs abîmés écartés | unit |
| U3230 | Restauration : cent photos partent en lots que la base accepte (#323) | unit |
| U161 | Copie hors ligne : la liste de `sw.js` donne l'empreinte exacte de chaque fichier publié, appli et recette (#161) | unit |
| U190 | Météo du carnet reçue : identifiant du jour, chiffres bornés, sinon rien ; les souvenirs ne la prennent pas pour un des leurs | unit |
| U308 | Rôle skipper à la restauration : remis seulement là où il manque, même projet, jamais d'écrasement ; journal sans identifiant (#308) | unit |
| U408 | Voyages passés : plan de restauration sans accès ni photo retirée, ajouts jamais effacés, journal en nombres (#408) | unit |
| U4082 | `restaurer.yml` refuse un ancien voyage avec toute la croisière, sauf base perdue ; repère vérifié avant d'écrire (#408) | unit |
| U4081 | Rotation : le fichier des voyages part avec la copie ; sa panne se voit sans perdre la copie (#408) | unit |
| U320 | Ligne de chiffres de l'accueil : milles arrondis, singuliers, un nombre nul tu | unit |
| U191 | Météo calculée de 9 h à 19 h : vent moyen, direction, temps le plus marqué, température maximale ; une heure vide : rien | unit |
| U192 | Météo d'une journée passée : archive au-delà de 90 jours seulement ; le ciel en un mot | unit |
| U194 | Météo ajoutée à la main : jour noté le plus proche, le précédent à égalité | unit |
| U321 | Météo du carnet : quand « Enregistrer » demande avant de remplacer (#321) | unit |
| U330 | Photos du bateau reçues : emplacement connu, JPEG intégré seulement, image vide ignorée (#299) | unit |
| U193 | Météo : date du jour, mouillage de la nuit (samedi du retour : celui du vendredi), journée finie à 20 h | unit |
| U170 | Voyage : aucun identifiant de la 2.17 (jours, escales, sorties, trajets, photos) ne disparaît, et chaque rôle désigne un jour ou une escale qui existe | unit |
| U435 | Dates du voyage relues à chaque appel : les valeurs d'avant pour l'Ionienne, tout suit si le voyage change après le chargement, aucune constante de tête de fichier ne garde une date (#435) | unit |
| U448 | Voyage sur deux mois ou deux années : jours dans l'ordre, dates, période écrite, jour courant (minuit) et jour du carnet (4 h) ; la fiche du voyage passe dans la base telle quelle, et DAYS0 dit les mêmes jours (#448) | unit |
| U450 | Règles de journée lues dans le voyage : une règle absente ne dit rien, le bon jour est nommé, vitesse du bateau (#450) | unit |
| U3201 | La 3.0 dans la vraie appli (#461) : tous ses fichiers y sont, sans interrupteur ni outil d'essai ; la connexion des voyages ne s'ouvre pas au lancement ; la démo n'en porte rien | unit |
| U3202 | « Vérifier mon compte » : oui, non ou illisible pour chaque point ; la vraie appli ne parle ni de recette ni d'un autre voyage | unit |
| U4660 | Ouverture de secours : les repères de la 3.0 sont dans la page, ce qui reste ne porte aucune de ses fonctions et se lit ; la démo n'a rien de tout cela (#466) | unit |
| U4830 | Qui a accès : prénoms et statuts sans adresse, équipier par défaut (#483) | unit |
| U4831 | Manœuvres : 37 niveaux, trois bateaux dans l'ordre voulu, chaque départ libre avec chaque bateau (#585) | unit |
| U6630 | Manœuvres : demi-tour du monocoque de 13,5 m environ ; jet de l'hélice sur le safran ; rien sans moteur (#663) | unit |
| U6740 | Manœuvres : poids de la chaîne et de la pendille molles ; l'ancre tirée trop fort prévient puis glisse (#674) | unit |
| U6850 | Manœuvres : force du propulseur, du bon côté, plus rien à 3 nœuds (#663) | unit |
| U4832 | Manœuvres : poussée des leviers ; moteurs opposés ; le monocoque sans vitesse ne tourne pas à la barre (#585) | unit |
| U4833 | Manœuvres : un contact doux ne coûte rien ; trop vite, une seule faute par contact, bateau repoussé, la 4e perd le niveau (#585, #608) | unit |
| U4834 | Manœuvres : barème, 518 au plus, réglages de base seuls classés (#585) | unit |
| U4835 | Manœuvres : meilleur passage gardé, après le départ hors classement, données piégées écartées (#585) | unit |
| U4836 | Classement des Jeux : quiz et manœuvres additionnés (#585) | unit |
| U4837 | Manœuvres : ce qui est écrit est relu ; un document gonflé est réduit (#585) | unit |
| U4838 | Manœuvres : niveaux figés, familles et badges, bateaux débloqués (#585) | unit |
| U4839 | Manœuvres : pas de temps plafonné ; le quai cogné trop vite est une faute (#585) | unit |
| U4841 | Manœuvres : points et badges de la 3.10 gardés quand un niveau est remplacé (#608) | unit |
| U4842 | Manœuvres : la jambe sur un bateau qui bouge est une faute (#608) | unit |
| U4843 | Manœuvres : passer, raccourcir, allonger, fixer, défaire une ligne ; pendille portée ou lâchée (#608) | unit |
| U4844 | Manœuvres : pare-battages limités ou volant, ancre à 25 m du quai (#608) | unit |
| U4845 | Manœuvres : suivre la consigne mène à la réussite, neuf niveaux, trois bateaux (#608) | unit |
| U4846 | Mouillage : suivre la consigne mène à la réussite ; herbier, chaîne courte, limite de chaîne (#600) | unit |
| U4847 | Manœuvres : amarres passées dans n'importe quel ordre, la consigne répond toujours (#608) | unit |
| U4848 | Manœuvres : plaqué par le courant, le moteur dégage le bateau (#608) | unit |
| U6550 | Manœuvres, débuts : suivre le pas à pas mène à la réussite sans faute, six niveaux, avec les trois bateaux (#655) | unit |
| U6552 | Manœuvres : « Au vent d'abord » vient après les bases et se gagne en suivant la consigne (#655) | unit |
| U6551 | Manœuvres, débuts : l'erre nez en haut d'abord ; arrivée plus large sur trois niveaux seulement (#655) | unit |
| U6553 | Manœuvres : chapitres entiers, départs à 13 m, volant et pare-battages du tableau, port d'ouverture, badge de chapitre gardé (#655) | unit |
| U4849 | Manœuvres : « Tenir », suivre la consigne mène à la réussite, trois bateaux (#608) | unit |
| U6310 | « Bilan » : une case par jour, jamais zéro quand on ne sait pas ; nom et modèle du bateau (#631) | unit |
| U4850 | Pendilles : « − 1 m » reprend tout le mou même loin du quai, puis on recule jusqu'à 1 m, trois bateaux (#630) | unit |
| U6360 | « Nouveau à bord » : rien à la première lecture, puis les seuls pas encore vus, jamais le skipper (#636) | unit |
| U6361 | Robot des inscrits : prénom nettoyé, une annonce par adresse, prénom attendu un quart d'heure, titre du mail de 1 à 40 inscrits (#636) | unit |
| U4851 | La jambe : arrêté et collé, on s'écarte sans faute, tous les niveaux à voisins, pare-battages ou non, trois bateaux (#637) | unit |
| U4852 | La jambe : le quai aussi ; hors de portée, la distance est dite ; coincé des deux bords, c'est dit (#637) | unit |
| U4853 | « Pendille avec courant » : suivre la consigne mène à la réussite, même plaqué contre le voisin, sans demander la jambe sur un bateau qui bouge, trois bateaux ; à 4 m, réussite exigée du catamaran seulement (#633) | unit |
| U6481 | Mention hors ligne : aujourd'hui, hier, jour de la semaine puis date ; rien si rien reçu (#648) | unit |
| U4854 | Manœuvres : bloqué contre un obstacle, moteur au ralenti ou vent sans pare-battage, immobile : aucune faute (#637) | unit |
| U4855 | La jambe ne pardonne rien : moteurs à fond pendant la poussée, le quai heurté est une faute (#637) | unit |
| U5990 | Nœuds : huit, chaise et cabestan comparés à un modèle en volume (#599) | unit |
| U690 | Prénom retrouvé dans un nouveau voyage : ma fiche, inscription d'office, homonyme et téléphone sans compte laissés à valider (#690) | unit |
| U654 | Badge d'un nœud (de mémoire, une erreur au plus, sans démonstration) et cinq ronds des manœuvres (#654) | unit |
| U5991 | Nœuds : le bout ne saute pas de brin et s'arrête avant un choix (#599) | unit |
| U4840 | Le classement des Jeux attend l'équipage, le quiz et les manœuvres (#585) | unit |
| U5121 | Sauvegarde : la clé des albums n’est jamais copiée (#512) | unit |
| U5420 | Carte « Météo » d'un voyage passé : niveau de chaque trajet, une flèche par jour, jour sans météo neutre (#542) | unit |
| U2240 | Genre d'avant une escale : retenu, gardé, vidé, filtré ; même liste que les boutons (#224) | unit |
| U3600 | Lien des proches : lecture du lien, lien de recette refusé, lien en service, masquage | unit |
| U5110 | Anciens voyages : points douteux signalés ; un geste sur les points cochés ne touche pas les autres (#511) | unit |
| U5111 | Anciens voyages : seules les alertes des points vraiment changés sont levées (#511) | unit |
| U5120 | Album : lien Google Photos seul accepté, chiffré avec une clé par voyage (#512) | unit |
| U3910 | Un voyage exporté pour une IA se relit à l’identique sous une clé neuve ; bavardage ignoré (#391) | unit |
| U472 | Vote : le même choix écrit deux fois ne compte qu'une fois, tel qu'écrit d'abord (#472) | unit |
| U2820 | Lien d'invitation : faux seulement si la base a tout dit vide, sans propriétaire, et jamais pour un skipper ; clé d'un lien visiteur (#282) | unit |
| U2821 | Lien pas encore vérifié : on note ce que le téléphone ouvrait, on y revient s'il est faux (#282) | unit |
| U485 | Refus tardifs : prénom et score suivis ; le changement d'un autre n'est pas pris pour un refus (#485) | unit |
| U423 | Refus après une fermeture : ce qui manque dans la base est trouvé, jamais une écriture arrivée ou retouchée (#423) | unit |
| U3951 | « Qui peut lire » un voyage passé (#395) : boutons selon la connexion (mode démo, connexion pas ouverte, pas de compte Google dans « Mode skipper », déconnecté, connecté, voyage choisi), saisie gardée au redessin, titres et adresses protégés, adresse retirée jamais réaffichée, voyage inventé proposé en recette seulement, un message qui dit quoi faire pour chaque erreur (sans promettre « rien n'a changé » hors réseau), compte différent de celui du mode skipper signalé ; les messages de la base sur un voyage passé sont masqués avant le journal de l'appli ; réponse perdue : geste reconnu passé si la liste relue montre l'adresse | unit |
| U3960 | Voyages passés, 3.0 (#396) : paquet : vide, coupé, autre forme, trop long ; table des photos qui ne tombe pas juste | unit |
| U3961 | Voyages passés, 3.0 (#396) : filtre : le voyage inventé passe entier ; format inconnu refusé avec un message | unit |
| U3962 | Voyages passés, 3.0 (#396) : filtre : champs piégés, HTML, liens, nombres hors limites, champs inconnus comptés | unit |
| U3963 | Voyages passés, 3.0 (#396) : filtre : dates hors voyage et renvois cassés nommés, le reste entre | unit |
| U3964 | Voyages passés, 3.0 (#396) : documents à écrire : fiche sans image ni nombre de photos, photos sans la raison privée, lots de 3 Mo | unit |
| U3965 | Voyages passés, 3.0 (#396) : JPEG : rien de caché ne passe (position, tampon, commentaire, suite) ; nettoyage puis contrôle | unit |
| U3966 | Voyages passés, 3.0 (#396) : import : complet, toute photo fermée, fiche « complet » en dernier, nombres du bilan | unit |
| U3967 | Voyages passés, 3.0 (#396) : import coupé à chaque écriture puis repris : jamais « complet » avant la fin, aucun doublon, rien renvoyé deux fois | unit |
| U3968 | Voyages passés, 3.0 (#396) : relance : avertissement d'abord, droits gardés, photo retirée jamais revenue, disparu du fichier retiré | unit |
| U3969 | Voyages passés, 3.0 (#396) : effacer : accès, photos et dossiers vidés, fiche « retire » ; coupé puis repris ; depuis la recette, jamais un vrai voyage | unit |
| U3970 | Voyages passés, 3.0 (#397) : lecture : étapes dans l'ordre avec leurs photos, preuve en clair, « Étape inconnue » jamais devinée | unit |
| U3971 | Voyages passés, 3.0 (#397) : lecture : tri des photos, seules les ouvertes et non cachées pour une personne désignée | unit |
| U3972 | Voyages passés, 3.0 (#397) : relecture de la base : fiche, jours, lieux et photos abîmés écartés ou réduits, jamais affichés tels quels | unit |
| U3973 | Voyages passés, 3.0 (#397) : lecture par rôle : propriétaire tout, désigné les seules photos ouvertes et non cachées, les autres le même refus | unit |
| U3975 | Voyages passés, 3.0 (#396) : filtres durcis : identifiant « constructor », texte énorme, valeur mal écrite nommée, milles au dixième, ferry sans tracé, en-tête d'image avec vignette | unit |
| U3976 | Voyages passés, 3.0 (#396) : relance, photo qui ne peut pas rentrer : déjà en base, elle se referme et ses textes suivent le fichier ; un raté de lecture ne referme rien ; contenu trop lourd refusé avant que le voyage ne se ferme aux personnes désignées | unit |
| U3974 | Voyages passés, 3.0 (#396) : relance durcie : champ ôté du fichier effacé en base, image changée refermée, illisible des désignés pendant le remplacement, photo écartée par le filtre jamais retirée | unit |
| U4010 | Voyages passés, 3.0 : retirer (#401) : délai d'annulation un peu plus court que celui du serveur, demandes d'abord, sens de chaque échec | unit |
| U4020 | Voyages passés, 3.0 : partager (#402) : adresse mise en forme, fautes de frappe signalées, une ligne par personne, lien sans titre et masquable | unit |
| U4030 | Voyages passés, 3.0 : garder (#403) : complet se compte sur les images présentes ; une copie ne s'efface que sur une réponse sûre du serveur | unit |
| U4040 | Voyages passés, 3.0 (#404) : trois couvertures montrées au plus, une retirée ne compte plus, rangements d'un jour | unit |
| U4050 | Voyages passés, 3.0 (#405) : un trajet dont le départ change perd milles et tracé ; milles tapés gardés ; vol d'oiseau | unit |
| U6270 | Voyages passés : une étape revenue à son départ reprend son trajet ; un nombre effacé exprès le reste ; un point déplacé non (#627) | unit |
| U6271 | Textes : une adresse sans « http » ni « www » est retirée, une phrase reste entière (#627) | unit |
| U6272 | Aucun message de l'appli ne renvoie « dans le fil » (#627) | unit |
| U6273 | Panne après l'ouverture : seules les fautes de code passées par la 3.0 comptent (#627) | unit |
| U6470 | Carré autour d'un point : le rayon en milles, élargi en longitude (#647) | unit |
| U4051 | Voyages passés, 3.0 (#405) : relance d'import après des corrections : journées et lieux corrigés, couvertures et photos ajoutées restent | unit |
| U666 | Lien Google Maps d'un lieu trouvé (adresse, sinon le point), ancien lien réparé, étiquettes de distance sans recouvrement (#666) | unit |
| U528 | Mot cherché et nom d'une idée : recherche en cours, ratée ou partielle, le nom reste ; « quand même », mot introuvable, autre mot tapé ou idée sans nom, le mot le remplace (#528) | unit |
| U4052 | Voyages passés, 3.0 (#405) : écriture refusée si le document a changé, rien n'est écrit à moitié | unit |
| U4053 | Voyages passés, 3.0 (#405) : « appliquer quand même » ne pose que ce qui a été changé ; un total de milles tapé reste | unit |
| U4054 | Voyages passés, 3.0 (#404) : relance d'import coupée deux fois : les couvertures choisies restent | unit |
| U4055 | Voyages passés, 3.0 (#405) : fusion étape par étape de deux corrections | unit |
| U4060 | Voyages passés, 3.0 (#406) : filtre de relecture des ajouts, nom affiché, numéros, envoi déjà passé | unit |
| U4401 | L'Ionienne en base, 3.0 : contenu d'un voyage : lu en entier, quel que soit l'ordre des champs ; un champ inconnu est laissé de côté (#440) | unit |
| U4402 | L'Ionienne en base, 3.0 : contenu refusé en entier au premier défaut : format, voyage, taille, types, renvois, liens (#440) | unit |
| U4403 | L'Ionienne en base, 3.0 : textes à balises légères : gras, caché, lien, nom du bateau ; tout le reste s'affiche tel quel (#440) | unit |
| U4404 | L'Ionienne en base, 3.0 : changer un texte : noté avec son ancienne valeur ; changé ailleurs, rien n'est écrasé ; une valeur refusée ne passe pas (#440) | unit |
| U4405 | L'Ionienne en base, 3.0 : annuler : pas à pas jusqu'au premier texte, et l'annulation s'annule ; remettre l'origine aussi (#440) | unit |
| U5740 | Convertir : le contenu porte ses trajets et ses photos, se lit sans les données du code, l'original est gardé entier, l'annulation nomme les textes changés, la vitrine reste au format 1 (#574) | unit |
| U5741 | Contenu converti abîmé ou piégé (trajet, photo, vol, canal) : refusé en entier (#574) | unit |
| U4411 | L'Ionienne en base, 3.0 : contenu copié par une version plus ancienne : un lieu, une photo ou un trajet ajoutés ensuite dans le code ne le rendent pas illisible (#440) | unit |
| U4070 | En historique, 3.0 : la croisière devient un voyage accepté par le filtre, sans rien perdre ni montrer de trop (#407) | unit |
| U4071 | En historique, 3.0 : météo, noms de document, tracé réduit (#407) | unit |
| U4072 | En historique, 3.0 : copie prête lue du seul skipper, puis complète ; publiée ensuite, une photo s'ouvre ; un mot retiré s'en va (#407) | unit |
| U4073 | En historique, 3.0 : coupée à chaque écriture, la copie se reprend et finit identique (#407) | unit |
| U4074 | En historique, 3.0 : ce qui reste d'un ajout refusé ; combien perdent l'accès (#407) | unit |
| U4075 | Lecture seule, 3.0 : aucune méthode qui écrit n'échappe à la croisière rangée, et une nouvelle doit être classée : chaque méthode du vrai accès à la base est essayée sur une fausse bibliothèque Firebase (#462) | unit |
| U4076 | Lecture seule, 3.0 : une méthode inconnue est arrêtée d'office ; un geste n'est noté qu'une fois (#462) | unit |
| U4077 | En historique, 3.0 : chaque photo de la copie se rattache à sa photo du carnet ; une demande de retrait survit à l'effacement d'un voyage importé, et arrête celui de la copie de la croisière tant qu'elle n'est pas tranchée (relecture de la 3.0.0) | unit |
| U4406 | L'Ionienne en base, 3.0 : l'historique est borné : en nombre et en octets, les plus vieux partent (#440) | unit |
| U4407 | L'Ionienne en base, 3.0 : vitrine des visiteurs : sans budget, sans passage caché, sans prix, sans historique ni photo du téléphone (#440) | unit |
| U4408 | L'Ionienne en base, 3.0 : photos des lieux : une vraie image JPEG, un lieu au nom sûr, une légende courte ; une image reste tant qu'un geste peut la rendre (#440) | unit |
| U4409 | L'Ionienne en base, 3.0 : défaire un geste : la fiche d'avant revient ; changée depuis, on n'y touche pas ; un lieu ajouté est écarté (#440) | unit |
| U4410 | L'Ionienne en base, 3.0 : les textes pris dans les pages du code tiennent dans les blocs connus ; chaque champ de l'écran existe (#440) | unit |
| U4421 | Second voyage, 3.0 : liens d'un second voyage : écrits puis relus ; un lien de recette refusé par la vraie appli ; aucun masque d'avant ne laisse voir la clé (#441) | unit |
| U4422 | Second voyage, 3.0 : quel voyage s'ouvre : l'adresse, puis la fenêtre, puis le téléphone ; le principal sinon (#441) | unit |
| U4423 | Second voyage, 3.0 : notes du téléphone par voyage : celles d'avant restent à qui les a écrites, rien n'est emprunté (#351) | unit |
| U4424 | Second voyage, 3.0 : résumé d'un voyage : tout ou rien (#441) | unit |
| U4425 | Second voyage, 3.0 : contenu de départ : accepté par la lecture normale, relu à l'identique, sans rien de l'Ionienne (#441) | unit |
| U4426 | Second voyage, 3.0 : formulaire « Nouveau voyage » : ce qui est refusé, et l'heure sur place (#441) | unit |
| U4427 | Second voyage, 3.0 : cadre de la carte autour de la base : elle est au milieu, même loin de l'équateur (#441) | unit |
| U4428 | Second voyage, 3.0 : restauration d'un seul voyage : lui seul, avec ses petits dossiers ; repère inconnu ou douteux : rien (#441) | unit |
| U3980 | Voyages passés, 3.0 (#398) : carte : voile en trait plein, autres moyens à part, tracé absent « estimé », jour inconnu = trait interrompu | unit |
| U3981 | Voyages passés, 3.0 (#398) : milles : la voile seulement ; « au moins » quand un jour en voilier n'a pas de nombre | unit |
| U3982 | Voyages passés, 3.0 (#457) : météo jour par jour : une colonne par jour, picto du ciel, vent en toutes lettres, niveau nommé comme au carnet, force, eau de mer, jour sans météo laissé vide | unit |
| U3983 | Voyages passés, 3.0 (#464) : matin, midi, soir : gardés par le filtre et relus de la base, dans l'ordre, moments connus seulement ; un voyage sans eux reste lisible | unit |
| U4692 | Chef d'une croisière (#469) : propriétaire ET rattaché, lus tous les deux ; un doute ne suffit pas | unit |
| U4693 | « Vérifier mon compte », création de voyages (#469) : chaque condition de la base sur sa ligne, oui, non ou illisible, avec le geste ; ni clé ni compte | unit |
| U4694 | Import refusé (#469) : le message nomme l'écriture refusée ; créer et rouvrir sont distingués ; avant toute écriture, il parle du fichier, pas du compte | unit |
| U4695 | Fiche du skipper (#469) : bonne si elle nomme une croisière dont on est le chef, et la vraie aussi pour une recette ; une clé de recette ou mal formée n'y entre jamais | unit |
| U4700 | bateau (#488), filtre : page complète gardée, lien nettoyé ; e-mail, passage caché, {bateau}, lien piégé, trop de photos refusés avec la raison | unit |
| U4701 | bateau (#488), fichier : un voyage est nommé pour ce qu'il est ; vide, coupé, plus récent, trop long, trop de photos | unit |
| U4702 | bateau (#488), page : même dessin que l'Ionienne, tout échappé, sans l'identifiant de sa galerie ni nom rempli par l'appli | unit |
| U4703 | bateau (#488), importer, remplacer, retirer : la mention d'avant revient, aucune image ni note ne reste | unit |
| U4704 | bateau (#488), coupure à chaque écriture, réponse perdue ou non : l'ancien entier ou le nouveau entier, puis reprise, abandon ou retrait sans rien d'inutile | unit |
| U4705 | bateau (#488), deux téléphones en même temps : un seul bateau, toutes ses photos ; un envoi abandonné puis rattrapé ne bascule plus | unit |
| U4706 | bateau (#488), voyage effacé pendant un envoi : l'envoi s'arrête, rien du bateau ne reste ; une personne désignée ne change rien | unit |
| U4707 | le fichier d’un bateau donné à « Importer un voyage » est refusé avec la marche à suivre (#488) | unit |
| U4708 | bateau (#488) resté en base sans sa marque (ancienne version, copie restaurée) : il se remplace au lieu de tourner en rond | unit |
| U4709 | bateau (#488), envoi abandonné : ses images partent aussitôt, l’ancien bateau reste ; si la bascule était passée, rien n’est ôté | unit |
| U4710 | bateau (#488), abandon coupé entre la note et les images : recommencé, il les retire quand même | unit |
| U5701 | météo à emporter (#570) : lieux à télécharger (un par identifiant, jours couverts d'abord, pas de jour passé, 40 au plus) | unit |
| U5702 | météo à emporter (#570) : tranches de 3 h, le plus fort de la tranche, direction du vent le plus fort, mer absente | unit |
| U5703 | météo à emporter (#570) : tout ou rien, un lieu sans vent refuse la prévision | unit |
| U5704 | météo à emporter (#570) : relecture filtrée et bornée, format inconnu refusé | unit |
| U5705 | météo à emporter (#570) : une prévision par demi-journée, 5 au plus, jusqu'à quel jour, lieux sans mer | unit |
| U5706 | météo à emporter (#570) : cet après-midi, cette nuit, demain au fuseau du voyage | unit |
| U5707 | météo à emporter (#570) : demande au service et grille de la carte, 80 points au plus | unit |
| U5708 | carte du vent (#570) : vent et direction par point et par tranche, relecture bornée | unit |
| U5709 | voyage rangé (#570) : étapes d'aujourd'hui et à venir seulement, positions à 2 décimales | unit |
| U5710 | météo à emporter (#570) : mer non reçue, rien n'est écrasé ; premier jour du voyage pas encore prévu | unit |
| U575 | météo à emporter (#575) : les notes qui partent avec un voyage retiré du téléphone | unit |
| U5721 | importer un voyage à venir : escales, nuits, visite, base, horaires, longues notes entières (#572) | unit |
| U5722 | importer un voyage à venir : refus dits, et ce qui compte comme « à venir » (#572) | unit |
| U5723 | position hors du cadre des côtes connues (#572) | unit |
| U5724 | import à venir : le lieu quitté ne compte pas pour la nuit, brouillon masqué dans les envois, détour absurde non calculé (#572) | unit |
| U5820 | menu d’un voyage passé (#582) : pages permises selon le rôle, la copie et l’état du voyage | unit |
| U5859 | « Mes badges », à bord : qui a chaque badge, les moins répandus (3.10.2) | unit |
| U5860 | point de trajet (passage sans nom) : ni ligne ni repère ; trait plein s'il est posé à la main, pointillé s'il vient d'un fichier (3.10.2) | unit |
| E5820 | voyage passé (#582) : sommaire sans onglets, « Le bateau » en un geste, retours nommés, grand écran avec menu à gauche | auto (voyages-e2e.js) |
| U476 | menu du skipper (#476, #583) : six rubriques et leurs pages, aucun bloc perdu, rubrique à une page ouverte directement, grand écran toujours sur une page | unit |
| E5870 | voyage passé en grand écran (#587) : la croix et « Urgences » entiers, chacun répond à son toucher (jours, bateau, carte, « Partager ») ; les numéros se voient devant le voyage, « retour » les ferme, « Que faire » mène à la sécurité | auto (voyages-e2e.js) |
| E6230 | « Mes voyages » ouvert depuis le programme ou la carte (390, 320, 1280) : « Urgences » entier, les numéros devant, « retour » rend le voyage ; rien sur la carte seule au téléphone ni sur une photo en grand (#623) | auto (voyages-e2e.js) |
| E5830 | page Skipper (#583) : sommaire, pages, retours nommés et « retour » un cran à la fois, saisie gardée, menu à gauche en grand écran, rotation | auto |
| U479 | Accueil (#479) : « aucun voyage », « nos voyages en mer » ou l'accueil habituel selon ce que le téléphone a | unit |
| U4000 | Voyages passés, 3.0 (#400) : « Mes voyages » : météo de la semaine ou « météo inconnue », années, voyages au même endroit groupés | unit |
| U1110 | Plan du bateau : image entière, plus haute que large | unit |
| U162 | Restauration : le lien visiteur du jour n'est ni écrit ni supprimé ; base perdue il est remis coupé ; clé mal formée ignorée (#274) | unit |
| U163 | Sauvegarde : tout dossier que l'appli lit ou écrit est copié ou exclu exprès, et « Restaurer » les propose tous (#274) | unit |
| U53 | Lieux autour d'un point : triés par distance, sans doublon ni lieu lointain | unit |
| U54 | Lien collé : clé avec tiret gardée entière, code skipper à part | unit |
| U55 | Classement du quiz : meilleurs passages, à points égaux le plus court, hors équipage ignorés (remplace le compteur de badges) | unit |
| U56 | Correction en attente : terminée, ou perdue si publiée sans elle | unit |
| U57 | Alphabet radio : au moins deux leurres par lettre, même initiale, hors de l'alphabet | unit |
| U66 | Retours : ni clé ni chemin, longueurs bornées, message vide refusé | unit |
| U507 | Journal joint à un souci : 10 dernières minutes, ce voyage, texte écrit par l’appli seulement, clés, chemins et e-mails masqués, borné (#507) | unit |
| U67 | Erreurs signalées : pas le réseau, une fois chacune, 5 par jour | unit |

## Faux Firebase et comparaison d'écrans (filet de la refonte)

`emu-e2e.js` : l'appli branchée à l'émulateur Firebase avec les vraies règles (contrôles GitHub). `ecrans.js <avant> <après>` : compare 16 écrans de deux copies de l'appli, à lancer autour d'un rangement.

| Id | Vérifie | Type |
|---|---|---|
| F1 | Journée modifiée par le skipper : écrite dans la base, relue par un autre téléphone | auto (émulateur) |
| F2 | Escale retenue : programme écrit, visible ailleurs | auto (émulateur) |
| F3 | Vote d'un équipier : compté dans la base et chez les autres | auto (émulateur) |
| F4 | Carnet : proposition publiée par transaction, lue par l'équipage | auto (émulateur) |
| F6 | Lien visiteur : sans prénom, coupé pour de bon même avec une publication en route, échec dit sans réseau, vitrine déjà absente acceptée, pas recréée à la réouverture (#136, #157) | auto (émulateur) |
| F8 | « Voir comme mes proches » : lien créé sans envoi, vue à jour, rien gardé, « Revenir » et « retour » ramènent en skipper, saisie commencée pendant la préparation gardée (#31), ouvert d'un seul toucher après « Revenir » (#566) | auto (émulateur) |
| F29 | Lien visiteur touché avant la fin de la lecture : attente puis partage ; base muette, « Pas encore synchronisé » et rien de publié ; partage refusé, dit à l'écran ; menu quitté, rien de partagé (#566) | auto (émulateur) |
| F30 | « Embarquer » sur la vraie connexion : téléphone vierge, déjà à bord, second voyage, autre compte (#551, #566) | auto (émulateur) |
| F12 | Mode équipier avec la vraie base : droits non rendus, vote à son nom, rien compté, retour (#297) | auto (émulateur) |
| F10 | Recette : sa vue des proches part au toucher seulement, avec sa propre empreinte (#31) | auto (émulateur) |
| F7 | Lien coupé : le téléphone d'un autre skipper, revenu en ligne, ne le rouvre pas (#136) | auto (émulateur) |
| F11 | Météo du carnet : créée par le skipper sous les vraies règles, lue par l'équipage, correction jamais recouverte (#35) | auto (émulateur) |
| F13 | « Vérifier mon compte » en recette : six réponses par oui ou non, sans adresse ni identifiant, sans rien écrire dans le vrai voyage (#32) | auto (émulateur) |
| F16 | Recette, 3.0 (#395) : pas de connexion proposée sans compte Google relié dans « Mode skipper » ; le skipper se connecte aux voyages passés avec le même identifiant, sans changer l'identité de l'appareil ; connexion ratée et refus de la base dits à l'écran ; double toucher : un seul voyage inventé, un seul accès ; saisie gardée après un refus ; changement de compte raté : on reste connecté ; « Se déconnecter » ferme la session des voyages ; réseau coupé : message, rien dans le journal du téléphone (ni adresse ni chemin), rien ne part au retour ; champ d'adresse qui garde la main et son curseur au redessin ; voyage inventé avec ses dates ; « Actualiser » montre un accès donné ailleurs ; adresse refusée, adresse en majuscules rangée en minuscules ; retirer puis remettre ; la personne désignée voit le voyage et aucune adresse d'un autre ; accès retiré puis compte jamais désigné : rien ; déconnexion : rien à l'écran ni dans le téléphone | auto CI |
| F17 | Recette, 3.0, plusieurs téléphones : le skipper désigne et envoie le lien ; il ouvre le voyage sans invitation 2027, et rien à une autre personne ; une photo retirée disparaît chez l’autre sans recharger ; accès retiré, l’écran se ferme et la copie s’efface (#401, #402, #403) | auto (émulateur) |
| F18 | Recette, 3.0 : le skipper copie l'Ionienne dans la base et change un texte ; un équipier le voit à l'ouverture ; changé ailleurs, rien n'est écrasé ; base muette, la copie du téléphone (#440) | auto (émulateur) |
| F19 | Recette, 3.0 : le skipper passe la croisière en historique ; l'équipier est fermé, son ajout parti trop tard lui est rendu, même appli rouverte, et la copie du téléphone est vidée ; la personne désignée la relit avec Google ; annulé, tout revient ; la vraie croisière n'a pas bougé ; l'appli d'aujourd'hui reste debout devant la marque (#407) | auto (émulateur) |
| F20 | Vraie appli, 3.0, vraies règles : sans Google ou sans accès, aucun voyage passé ; une personne désignée voit le sien, jamais un voyage de la recette ; rien pour un visiteur ; quatre lignes « Vérifier mon compte » ; la croisière n'a pas bougé (#461) | auto (émulateur) |
| F21 | Recette ouverte sur une autre clé que la vraie appli : l'import d'un voyage neuf passe, la fiche du skipper écrite par la vraie appli n'est pas écrasée ; « Vérifier mon compte » y dit que la création est possible, et le geste quand la fiche est écrasée ou absente (#469) | auto (émulateur) |
| F22 | Vraie appli, la 3.0 plante au démarrage : le skipper modifie une journée, enregistrée en base ; la vitrine déjà publiée n'est ni refaite ni coupée (#466) | auto (émulateur) |
| F23 | Vraie appli, skipper propriétaire, lien visiteur actif : à l'ouverture, la fiche du skipper est réécrite avec cette croisière (#469) | auto (émulateur) |
| F26 | Recette sur sa propre clé, fiche du skipper restée sur la recette : « Importer » y remet la croisière de la vraie appli du téléphone et l'import passe ; pas chef de cette croisière, la fiche ne bouge pas (#469) | auto (émulateur) |
| F15 | Recette, 3.0, page branchée à l'émulateur avec les vraies règles et le vrai accès à la base : le skipper se connecte à part, importe un voyage inventé depuis « Mes voyages » (images sans donnée cachée, toutes fermées), le lit, voit sa carte ; une personne désignée le lit avec la seule photo ouverte, sans commande ; un compte non désigné ne voit rien ; rien n'est rangé dans les téléphones (#396, #397, #398, #400) | auto CI |
| F14 | Suppression seule sans réseau, vraie base : annoncée, encore après réouverture, puis envoyée (#186) | auto (émulateur) |
| F433 | Remarques sans réseau puis appli fermée, vraie base : renvoyées seules, une fiche chacune ; rejeu accepté (#433) | auto (émulateur) |
| F25 | Écrit sans réseau, appli fermée, refusé par les règles à la réouverture : l'échec est dit ; accepté : rien (#423) | auto (émulateur) |
| F24 | Lien coupé, vraie base : téléphone relié gardé, téléphone neuf invité à recoller ; base muette : jamais déclaré faux (#282) | auto (émulateur) |
| F9 | Mesure d'usage : deux téléphones s'additionnent, hors ligne compris ; avec un ancien `fb.js`, rien ne bloque et rien n'est compté (#179) | auto (émulateur) |
| F5 | Aucune différence de texte ni d'image entre deux copies de l'appli | à la demande |

## Contrôles bloquants

`python3 _source/tests/controles-test.py` : chaque contrôle de `_source/scripts/controles.py` (secret, même encodé ; dépendance, y compris adresse en morceaux, service appelé depuis app.html et installation inhabituelle ; test retiré ou vidé ; correctif sans test) refuse un cas fautif, et une exception avec raison le laisse passer. Joué par GitHub Actions.

## Accueil

**Depuis la 3.9.0 (#586)** : l'accueil n'a plus que « Me préparer » et les jeux ont leur onglet. A5, E23, E105, E372, E412, E420, E5455, E5456, E5100, E479, E4791, E533, E538, E150 passent par ce chemin ; Q1 à Q9, I10, E47, E134, E236, E285, E2400 et E475 par les quatre pages de Jeux. E5455 couvre aussi les retours à trois étages et E5456 le menu des jeux en grand écran ; U545 et U538 la liste des pages et « Me préparer ».

| Id | Vérifie | Type |
|---|---|---|
| A1 | L'accueil se charge sans erreur, la version `vX.Y.Z · jj/mm hh:mm` est affichée | auto |
| A2 | Les photos défilent, y compris avec « réduire les animations » (fondu sans zoom) | auto |
| A3 | Bonjour fixe : « Bonjour Léa », « Bonjour capitaine » pour le skipper sans prénom | auto |
| A4 | Annonces non lues en carrousel (1/2), « OK, vu » une par une, retenu après rechargement, annonce de plus de 30 jours ignorée | auto |
| A5 | Écran court de navigateur : l'annonce n'est pas sous la barre d'adresse, l'accueil défile jusqu'aux boutons | auto |
| A6 | Pas de prix sur l'accueil, la ligne des milles et des nuits | auto |
| A7 | Sur Android dans Chrome, avec la barre d'adresse : rien de caché en haut | main |

## Programme et carte

| Id | Vérifie | Type |
|---|---|---|
| P1 | Barre des jours (un segment par jour, largeur selon les milles), « 7 j tout » et « ★ top », pas de débordement | auto |
| P2 | Toucher une carte d'escale ouvre sa fiche | auto |
| P3 | Toucher un repère sur la carte ouvre sa fiche | auto |
| P4 | La légende filtre la carte, le bandeau « Filtre : … ✕ » retire le filtre | auto |
| P5 | Chaque fiche a un lien Navily et un lien météo (Météo Consult, sinon Windy) | auto |
| P8 | Liens Navily et Météo Consult : ils ouvrent la bonne page (réseau réel) | main |
| P7 | Sur un petit écran (375×553, 390×660), tout le parcours de la semaine est visible au-dessus des cartes | auto |
| E242 | Carte détaillée : rien demandé avant « Télécharger », fenêtre avec zone et poids, fond affiché, crédit, aucun appel au service en ligne sur la vue d'ensemble, réouverture sans rien redemander, retrait (#242) | auto |
| E2421 | Carte détaillée : réponse abîmée refusée puis reprise, copie amputée non utilisée (#242) | auto |
| E2422 | Carte détaillée : après une nouvelle version publiée et sans réseau l’ancienne copie sert, le thème garde le zoom, monde demandé au dézoom seulement, service en panne sans effet (#242) | auto |
| E414 | Carte détaillée au téléphone : dézoom à fond en pinçant et à la molette, la croisière reste à l’écran, la butée ne déplace plus la carte, un doigt la glisse toujours (#414) | auto |
| E2423 | Carte détaillée : le bouton « Hors ligne » se voit sur un grand écran, quitte la carte d’un petit, sans cacher d’escale ni de bouton ; il s’efface sous un filtre | auto |
| U2420 | Projection Mercator et son retour, échelle (#242) | unit |
| U2421 | Sortie de zone : un débord ne compte pas (#242) | unit |
| U2422 | Marque de la copie, fichiers à prendre, adresses refusées (#242) | unit |
| U414 | Zoom de la carte : largeur bornée avant de placer la vue (#414) | unit |
| P6 | Ma position (GPS simulé) : point et distance à la demande, rien d'enregistré, coupé au second toucher | auto |
| F1 | Abri de la nuit : rappel loin du départ, alerte quand la prévision vient du côté exposé | auto |

## Infos et météo

| Id | Vérifie | Type |
|---|---|---|
| I1 | Chaque onglet Infos s'affiche seul, la météo se dessine avec les données Open-Meteo | auto |
| I2 | Infos puis Équipage : le panneau équipage n'est pas vide (ancien bug) | auto |
| I13 | Météo avec le vrai Open-Meteo, hors ligne : message clair | main |
| I3 | Urgences : numéros à appeler, « à vérifier », contacts repris des résas | auto |
| I4 | Mon sac : coché, compté, retenu après rechargement | auto |
| I5 | Eau douce : 600 L affichés (bateau et conseils), plus de 300 L ni de « à vérifier » | auto |
| I6 | Sécurité : fiches sans passer par le jeu, exemples VHF avec le bateau, texte échappé, équipier sans saisie | auto |
| I7 | Fiche du bateau saisie par le skipper et reprise dans les exemples, MMSI faux refusé | auto |
| I8 | Brevet du mousse : trois épreuves, erreur sans blocage, badges gardés | auto |
| I9 | Brevet : rubrique à lire puis badge, visible par tous à côté du prénom | auto |
| I10 | Brevet : retour à la liste, copie complète des badges, pas d'écriture sans fin | auto |
| E5702 | Météo à emporter (#570) : coupé, rien n'a changé ; téléchargée, prêt, carte ; hors ligne après relance ; rien chez le visiteur | auto |
| E5750 | Météo à emporter (#575) : retirer le voyage des notes d'origine efface sa météo par escale, celle des autres reste | auto |
| E5751 | Météo à emporter (#575) : mémoire pleine, l'échec est dit, jamais « prêt » ; programme et carnet lisibles hors ligne | auto |
| E5752 | Météo à emporter (#575) : voyage retiré pendant le téléchargement, rien de lui n'est réécrit | auto |
| E5753 | Météo à emporter (#575) : prévision d'avant à côté de la nouvelle ; bandeau sur une ancienne ; la nuit lit la dernière | auto |
| E6380 | Programme au téléphone : le doigt posé sur le texte d’un résumé fait défiler la liste, et passe à la carte suivante (#638) | auto |

## Espace équipage

| Id | Vérifie | Type |
|---|---|---|
| E1 | Première ouverture : la fenêtre « Bienvenue à bord » demande le prénom et l'ajoute à l'équipage | auto |
| E3461 | Présentation puis prénom sans liste, une seule fois ; « Qui es-tu ? » ensuite ; « C'est toi ? » rend la fiche | auto |
| E3462 | Présentation relue dans Groupe : même règle qu'à la première ouverture, sans redemander le prénom ; rien pour le visiteur ni sans lien | auto |
| E3463 | Sans prénom, un geste le demande et repart ; prénom retiré : « Qui es-tu ? » | auto |
| E3464 | Présentation entière sur 320 × 568, « Urgences » touchable | auto |
| E3465 | Présentation après l'espace équipage ; fermée à côté, elle ne revient pas ; prénom non latin retrouvé | auto |
| E5141 | Première ouverture : une page par « Suivant » ; ni croix, ni à côté, ni Échap, ni « retour » avant la quatrième ; croix en haut à droite ensuite (#514) | auto |
| E5142 | Présentation interrompue : rechargement, « Urgences » (même page), geste qui demande un prénom (#514) | auto |
| E3466 | Sans prénom : double toucher sur « Je prends » (trois tailles d'écran), la fenêtre reste ouverte et rien n'est choisi ; le prénom écrit prend ensuite l'objet | auto |
| E13 | Texte piégé dans une annonce, un apport ou une idée : affiché tel quel, jamais exécuté | auto |
| E2 | Tous les onglets s'affichent sans planter, sans annonce en tête, sans débordement | auto |
| E3 | Qui apporte quoi : ajouter, « je prends » | auto |
| E5 | Votes : créer un vote à deux choix, voter | auto |
| E7 | Résas & infos : ajouter, modifier, supprimer | auto |
| E8 | Idées : proposer près d'une escale, l'auteur a son 👍 | auto |
| E9 | Recherche d'idées : autocomplétion, nom grec translittéré, formulaire prérempli | auto |
| E10 | Synchro entre deux téléphones (Firebase réel) : un ajout apparaît chez l'autre | main |
| E11 | Photo d'idée : « Photos du coin » (Commons réel) et « Ma photo » depuis la galerie | main |
| E14 | 👍 sur le programme : depuis la fiche, compté, pastille sur la carte, retiré, absent chez le visiteur | auto |
| E15 | Carnet : un équipier propose, le skipper publie, lui seul | auto |
| E16 | Escale proposée : sur la carte, bouton Propositions, vote pour ou contre, pas de « retenir » pour un équipier | auto |
| E3361 | Lien d'une idée sur la fiche de l'escale : touchable (escale déjà au programme ou retenue à l'instant), nouvel onglet, texte inchangé, rien d'autre touchable, visiteur compris (#336) | auto |
| E378 | Le bon plan : adresse à apostrophe entière ; hors ligne « il faut du réseau » sous le texte, qui part au retour sans rouvrir la fiche ; rien sans lien ; texte absurde sans blocage (#378) | auto |
| E484 | Résas : le changement d'un autre n'est plus écrasé ; même champ changé des deux côtés : sa version montrée, garder la sienne ou écraser, et l'avertissement revient s'il rechange (#484) | auto |
| E380 | Idée déjà enregistrée ou saisie avec un lien à apostrophe : « Voir le lien » est là et pointe la bonne page (#380) | auto |
| E385 | Idée, fiche du skipper, réservation : « Https:// » gardé, refus avec message et saisie intacte (#385) | auto |
| E17 | Le skipper retient une escale : aperçu des milles, programme, « à vérifier », alerte et horaires à revoir | auto |
| E18 | Voter 👎 sur une escale, la retirer puis la remettre | auto |
| E19 | Votes 👍 👎 réellement touchables sur petit écran (360 × 640), équipier et skipper : cartes du programme, fiches d'escale et d'activité, liste et fiche d'une proposition | auto |
| E21 | Idée validée (resto, balade) : visible sur la vue des 7 jours, carte et fiches, même « Propositions » coupé | auto |
| E26 | Escale retenue puis supprimée : la proposition redevient à retenir, l'ancienne nuit redevient une nuit | auto |
| E20 | Bouton Propositions coupé : une idée qu'on vient d'ajouter disparaît aussi de la carte, puis revient | auto |
| E23 | 4 onglets sans défilement à 360 px, chaque rubrique à un geste, retenue ; à bord, résas avant l'équipage | auto |
| E24 | Carnet : l'ajout est amené à l'écran ; un refus d'écriture garde le brouillon et se voit | auto |
| E27 | Carnet : modifier (skipper tout, équipier sa proposition), photo retirée, souvenir vide refusé, proposition publiée entre-temps | auto |
| E4490 | Idées : menu « Voir » à partir de dix, filtre gardé après un vote, oublié en quittant la page (#449) | auto |
| E4160 | Messages de l'accueil : double toucher sur « OK » sans effet derrière, « OK, vu » tient quand la mémoire refuse, fenêtre qui défile (#416) | auto |
| E655 | Manœuvres, débuts : « Prise en main » d'abord, consigne puis geste à faire, arrivée plus large (#655) | auto |
| E6630 | Manœuvres : safran qui suit la barre en monocoque ; boutons du propulseur lisibles en sombre, bâbord et tribord, état (#663) | auto |
| E6740 | Manœuvres : sillon de l'ancre qui glisse (#674) | auto |
| E2400 | Manœuvres : la liste, deux doigts sur les deux leviers, un niveau gagné compte et ouvre le monocoque, classement commun (#585) | auto |
| E2401 | Manœuvres : un réglage changé fait un entraînement ; « retour » ; téléphone couché (#585) | auto |
| E2402 | Manœuvres : bateau et consigne jamais cachés à l'arrivée au port ; « À venir » et « Choisir mon prénom » ferment la partie (#585) | auto |
| E2403 | Manœuvres : les boutons gardent leur place dans tous les niveaux, debout, couché, tablette (#608) | auto |
| E2404 | Manœuvres : passer, fixer, défaire une amarre jusqu'à la réussite ; refusée loin du quai (#608) | auto |
| E2405 | Manœuvres : alerte rouge, points en moins, 4e faute ; pare-battages visibles (#608) | auto |
| E2406 | Manœuvres : mouiller, filer, patte d'oie refusée trop tôt (#600, #608) | auto |
| E2407 | Nœuds : au doigt, de mémoire, démonstration ; ni guidé, ni deux erreurs ne donnent le badge (#599, #654) | auto |
| E690 | Nouveau voyage : le prénom connu n'est pas redemandé, et un homonyme garde sa fiche (#690) | auto |
| E654 | Équipage : rond du nœud gagné de mémoire, ronds des manœuvres, « Mes badges » (#654) | auto |
| E2408 | Manœuvres, la jambe : collé sans pare-battage, pousser écarte sans faute ; hors de portée, la distance est dite (#637) | auto |
| E2240 | Idée « Resto » au port puis la nuit puis simple idée : « Resto » retrouvé (#224) | auto |
| E3600 | Proche : présentation sans nom de voyage, Google, prénom, lecture seule ; retiré ; sans réseau la copie reste | auto |
| E3601 | Skipper : lien des proches créé, liste, retirer, remettre, fermer, couper | auto |
| E5410 | Croix d'une fiche à droite ; « Zoom » et « Dézoom » retirés au doigt sur téléphone (#541) | auto |
| E5430 | Point vert de connexion caché ; action principale en orange (#543) | auto |
| E5440 | « Retour » et carte : zoom gardé, lien retouché, « Avancer », recherche autour d'un point, Échap, météo demandée une fois (#213) | auto |
| E3320 | Liste : le skipper range les idées d’un jour avec les flèches, l’ordre reste, rien pour un équipier (#332) | auto |
| E4950 | Grand écran (ordinateur, tablette) : accueil et barre centrés ; le téléphone ne change pas (#495) | auto |
| E5100 | La même barre en bas partout : écran ouvert surligné, boutons en double partis, « Plus » par-dessus, saisie commencée protégée, libellés entiers à 320 (#510) | auto |
| E5101 | La barre du bas reste dans « Mes voyages » et un voyage passé ; un onglet en sort (#510) | auto (voyages-e2e.js) |
| E28 | Fermer « Préparer ensemble » ou les infos ramène à l'accueil ou au programme selon l'origine (✕, Échap, rechargement, après une fiche), sans montrer la carte | auto |
| E29 | Le nom du bateau saisi dans la fiche suit sur l'accueil et la page Le bateau, y compris à la réouverture | auto |
| E30 | La nuit remplacée redevient la nuit ; escales retirées puis remises à leur place | auto |
| E32 | Infos : première ouverture sur le trajet avant le départ, sur la météo pendant la croisière | auto |
| E33 | Caisse et courses retirées : plus de rubrique à aucune période ; anciennes données laissées en base, y compris en retirant quelqu'un | auto |
| E370 | Équipier retiré : totaux et noms sans lui (sondages ouverts et clos, idées, « qui apporte »), rien d'effacé, retour avec le même prénom, liste pas sûre inchangée (#370) | auto |
| E34 | Accueil « Infos et sécurité » et « Urgences » ; carnet dans Infos › À bord ; jeu dans son onglet | auto |
| E35 | Journée vidée : la nuit remise en premier reste une nuit | auto |
| E36 | Retirer la nuit retenue : l'ancienne redevient la nuit | auto |
| E37 | Revenir au programme d'origine : nuit rétablie, proposition à retenir | auto |
| E38 | Idée supprimée : « Écartés » replié, hors carte, remise avec note et votes | auto |
| E39 | Écartés : spot supprimé et escale retirée, remis par le skipper seul | auto |
| E40 | Autour d'un point : tri, carte et liste, proposer, hors ligne, visiteur | auto |
| E41 | Retraits en chaîne puis remise : les nuits reviennent à leur place | auto |
| E49 | Petit écran : épingle visible et déplaçable, photo, descriptif et crédit sur chaque résultat | auto |
| E50 | Épingle depuis la carte (bouton, appui long), genres en plus et genre tapé, photo du coin, banque d'images occupée | auto |
| E42 | Idée écartée pendant que sa fiche est ouverte : message, pas d'erreur | auto |
| E43 | La demande de prénom ne recouvre ni les urgences ni une fiche | auto |
| E506 | Installer : grand bouton, ou case de la barre sur écran court, sans repousser le bouton principal (#506) | auto |
| E635 | Bandeau d’installation : ne couvre rien aux quatre tailles, « Installer », croix jusqu’à l’ouverture suivante, absent une fois installée (#635) | auto |
| E44 | Accueil 360 × 640 avec annonce non lue : « Urgences » visible sans défiler | auto |
| E45 | Carnet : publier garde la correction pas encore reçue ; hors ligne, message et rien de publié | auto |
| E3670 | Carnet : la correction du skipper refusée après coup lui est rendue (proposition et page publiée), sans rien republier ni écraser une saisie en cours (#367) | auto |
| E3680 | Carnet : la correction d'un souvenir survit au rechargement (jour, mot, photo), sans doublon, même avant l'arrivée des souvenirs (#368) | auto |
| E3150 | Carnet : bouton sur l'accueil, plusieurs photos, brouillon gardé après rechargement, double toucher, « à envoyer » hors ligne (#315) | auto |
| E3151 | Carnet : proposition à l'identifiant réservé ou déjà au carnet, rien n'est écrasé (#315) | auto |
| E3153 | Carnet raconté : « Notre semaine », page du jour, « retour » par étapes, photo du lieu signalée, grand texte (#315) | auto |
| E3154 | Carnet : publication en série, hors ligne et un refus ; retrait depuis la photo en grand (#315) | auto |
| E340 | Carnet : liseré doré et ⚓ sur les boutons que seul le skipper a, aucun chez l'équipier (#340) | auto |
| E371 | Carnet : proposition publiée ailleurs pendant sa correction, « Enregistrer » prend le repère du skipper, saisie gardée (#371) | auto |
| E372 | Rubriques « À bord » : noms entiers à 320, 360, 390 et 412 points, avec 0, 1, 3 ou 21 à relire, sans se toucher ni passer sous la pastille ; rubriques de l’équipage non rognées à 320 (#372) | auto |
| E377 | Fin d'épreuve sans prénom : « Épreuve réussie », ni badge ni super badge ; le badge suit sur la fiche au choix du prénom (#377) | auto |
| E3155 | Carnet à 100 photos : rien de dessiné fermé, une photo par jour en semaine (#315) | auto |
| E3156 | Carnet : feuille d'ajout rangée sans rien perdre, « retour » après un ajout, météo saisie qui suit, propositions bornées (#315) | auto |
| E3157 | Carnet : graphe de la semaine, matin midi soir, « pas de relevé », correction par fusion (#315) | auto |
| E3158 | Carnet : lieu noté annoncé, décochable, retirable ; « On est là » du skipper ; hors zone rien (#315) | auto |
| E3159 | Carnet : livre de bord du skipper, facultatif, deux téléphones sans écrasement, « retour » confirmé (#315) | auto |
| E3280 | Carnet, restes : grand texte, « à envoyer » sur le livre de bord, publier depuis la semaine, lieu relu après dix minutes (#328) | auto |
| E3152 | Carnet : après la croisière, la carte reste à un toucher, « retour » ramène à l'accueil ; photos non préparées signalées à la réouverture (#315) | auto |
| E46 | Carnet : correction hors ligne rendue si la proposition a été publiée entre-temps | auto |
| E47 | Quiz : podium des trois premiers, sa place pour soi seul, compteur de badges retiré | auto |
| Q1 | Quiz : réessayer jusqu'à trouver, 48 avec une erreur, 50 et l'étoile, le meilleur reste (#410) | auto |
| Q2 | Quiz : série quittée sans effet, deux mauvaises réponses sans badge, erreurs dans la liste | auto |
| Q3 | Quiz : après le départ on joue encore, le classement ne bouge plus | auto |
| Q4 | Quiz : jouable hors ligne, et sans voyage (sans points ni place) | auto |
| Q5 | Quiz : questions maudites, podium envoyé au groupe, fiche « relever l'ancre » | auto |
| Q6 | Quiz : prénom et réponses reçues exigés avant les points, double appui sans effet | auto |
| Q7 | Quiz : départ pendant une série, écriture refusée, changement de prénom, fiche sans prénom | auto |
| Q8 | Quiz : familles repliées, nombre à jouer juste, choix gardé quand une donnée arrive | auto |
| Q9 | Quiz : « Série suivante » saute ce qui est joué et disparaît à la fin | auto |
| E48 | Rejoindre : clé à tiret pas coupée | auto |
| I11 | Météo sans réseau : message en français | auto |
| I12 | Alphabet radio : trois mots de même initiale | auto |
| R4 | Recette : voyage d'essai non déclaré, message clair même après la connexion Google | auto |
| E25 | Carnet : photo HEIF lue, fichier illisible signalé et envoi bloqué, visible et ouvert en grand par un équipier | auto |
| E60 | Remarque sur l'appli : message et erreur partent sans clé ; absent pour le visiteur | auto |
| E61 | « Retour » d’Android ferme la fenêtre du dessus, pas l’appli (#58) | auto |
| E62 | Fermer un formulaire rempli demande confirmation ; vide, non (#158) | auto |
| E6360 | Skipper : « Nouveau à bord » sur l'accueil, « OK, vu » tient, « Voir » ouvre « Qui a accès », rien chez l'équipier (#636) | auto |
| E63 | Carnet : la photo choisie reste quand une donnée arrive pendant le choix (#97) | auto |
| E64 | Placer sur la carte puis renoncer rend la saisie ; « Annuler » d’une résa demande ; « retour » ferme le journal d’abord (#58, #158) | auto |
| E65 | Dernier programme reçu affiché quand la base ne répond pas, sans modification possible (#137) | auto |
| E6482 | Démarrage : aucun bandeau avec du réseau ; sans réseau une mention qui ne couvre ni ne déplace rien (#648) | auto |
| E66 | Ma position pour la radio : degrés et minutes à la demande, rien d'enregistré (#146) | auto |
| E507 | Un souci emporte le journal récent : montré avant d’envoyer, sans texte tapé ni prénom ; une idée n’en emporte pas (#507) | auto |
| E67 | Météo sans réseau : prévision gardée affichée avec sa date, périmée après 24 h (#138) | auto |
| E69 | Météo : sans réponse sur la mer, aucune hauteur de vagues (#138) | auto |
| E71 | Visiteur : aucun montant ; l'équipage les voit (#64) | auto |
| E72 | Résa, vote, annonce : tous les champs restent quand un autre écrit (#139) | auto |
| E73 | Nouveau spot depuis une journée modifiée : la journée garde ses changements, « Annuler » sans saisie ne demande rien (#139) | auto |
| E74 | Changer de rubrique avec un formulaire rempli demande confirmation (#165) | auto |
| E75 | Données abîmées : chaque onglet s'ouvre (#145) | auto |
| E76 | Deux touchers sur « Proposer » : une seule idée (#140) | auto |
| E77 | Lien touché appli ouverte ; saisie en cours, on demande ; même lien : rien ne se ferme ; « retour » ne rouvre pas l'ancien voyage (#149) | auto |
| E78 | Visiteur par l'icône : toujours visiteur ; un équipier, non (#149) | auto |
| E79 | Prénom déjà pris : « C'est toi ? » (#149) | auto |
| E80 | Mer absente dite, redemandée au retour du réseau et quand on rouvre Infos (#170) | auto |
| E81 | Abri : la nuit jugée est celle du programme, nommée même sans exposition connue (#175) | auto |
| E85 | Démo visiteur : aucun appel à la vraie base (#130) | auto |
| E86 | Compte à rebours : en jours, juste le matin du départ, et à jour quand l'appli reste ouverte (#124) | auto |
| E344 | Heure du voyage : un téléphone à l’heure de Paris ou de Tahiti affiche à 0 h 30 grecque le jour grec (#344) | auto |
| E435 | Voyage changé après le chargement (comme le fera la 3.0.0) : phase, compte à rebours, date de fin du quiz et jours proposés pour une idée suivent (#435) | auto |
| E448 | Voyage du 28 août au 4 septembre, puis au nouvel an : barre des jours, « Aujourd'hui », carte « La semaine », période du carnet, jour proposé à 2 h du matin et prévision de l'abri pour la bonne nuit (#448) | auto |
| E4481 | Voyage sans option longue (liste vide ou absente) : ni interrupteur ni légende, aucun plantage, même avec une escale restée « longue » (#448) | auto |
| E450 | Phrases de la semaine : identiques pour l'Ionienne ; un autre voyage nomme sa base, ses jours et son vent, ou se tait (#450) | auto |
| E454 | Base renommée par le skipper : légende et filtre suivent aussitôt et après réouverture, puis reviennent avec l'ancien nom (#454) | auto |
| E87 | Petit écran : « Urgences » visible sans défiler, même avec une annonce et la demande de prénom (#101) | auto |
| E88 | Accueil et « Spots vérifiés » : nuits et milles suivent le programme (#105) | auto |
| E89 | Éditeur de journée : le texte dit que le trajet contourne la terre (#106) | auto |
| E90 | Recherche d'idées : le champ reste visible et libre quand la liste défile (#112) | auto |
| E91 | Étiquettes des fiches et couleurs des « Spots vérifiés » intactes malgré le quiz (#141) | auto |
| E186 | Hors ligne : une suppression seule est annoncée, après réouverture aussi ; rien à la consultation ; refus sans attente qui reste (#186) | auto |
| E92 | Hors ligne : revenir au programme d'origine, puis relancer, ne fait pas réapparaître l'ancienne journée (#171) | auto |
| E93 | Police : un service qui ne répond pas ne retarde pas l'ouverture (#173) | auto |
| E231 | « Voir comme mes proches » : skipper seul, grisé sans réseau, aperçu sans rien garder, bandeau sans rien couvrir, lien transmis ordinaire (#31) | auto |
| E94 | « Retour » depuis la carte ouverte par l'accueil y ramène avant et après la croisière ; à bord, il quitte (#198) | auto |
| E100 | Fiche : Google Maps ouvre la fiche d'un lieu vérifié, sinon le point ; sans réseau, on le dit (#102, #234) | auto |
| U3170 | Lien Google Maps : fiche seulement pour un lieu vérifié resté à son nom et à sa place (#234) | unit |
| U349 | Traits du parcours : aucun à terre sur la carte détaillée ni sur la carte dessinée, hors sortie et entrée de port (#349) | unit |
| U373 | Escales au mouillage et au port sur l'eau (carte détaillée), chaque trait part et arrive près de son escale (#373) | unit |
| U471 | La ponctuation reste avec son mot sans changer le texte lu (#471) | unit |
| U473 | Voyage à venir, en cours, fini ; plus de « Bon vent ! » après le retour (#473) | unit |
| U537 | L'appli s'appelle Kairos : manifeste, titre, aide d'installation, recette (#537) ; les deux citations, plus « le moment opportun » (#604) | unit |
| U470 | Cadrage : un repère sous un bouton fait décaler ou dézoomer la vue, sinon elle ne bouge pas (#470) | unit |
| U374 | Escale ajoutée : la route calculée d'une escale à l'autre ne passe à terre sur aucune des deux cartes, hors départ et arrivée (#374) | unit |
| U3741 | Escale posée librement autour des 4 endroits : les routes ne mordent aucune côte à cet endroit, sur les deux cartes (#374) | unit |
| E101 | Un seul « Proposer » dans Idées, vers l'écran unique ; météo, le tableau avant les liens (#144, #647) | auto |
| E102 | Notes d'équipage : écrire, corriger, retirer, hors ligne, absentes pour le visiteur (#144) | auto |
| E103 | Programme en liste : choix gardé, titres de jour, place gardée, carte cadrée, grand écran inchangé (#109) | auto |
| E104 | Liste : placer une idée passe par la carte puis revient ; en croisière, jour en cours (#109) | auto |
| E333 | Placer un point : épingle visible et glissable, « Placer ici » ; annuler, double toucher et zoom ne la déplacent pas (#333) | auto |
| E105 | Accueil : une rangée de pastilles (quiz ou idée d'abord, votes, sac), bonjour et annonces en haut, rien sur les vols, « Urgences » visible, boutons bas deux par deux, pastilles et version sur une ligne (#143, #280) | auto |
| E412 | Accueil : pastilles sur une seule rangée, entières et touchables, de 320 à 430 de large, avec « 12 votes » et une police plus large ; forme d'origine quand la place suffit (#412) | auto |
| E106 | Accueil : nouveautés gardées jusqu'à « OK, vu » (#143) | auto |
| E107 | Contrastes, tailles de 44 points, boutons de la carte à 360 × 640, clair et sombre (#142) | auto |
| E108 | Repère « skipper » sur ce que lui seul peut faire, nulle part ailleurs (#80) | auto |
| E109 | Un seul nom d'espace, « Nydri », Résas en liste d'abord, adresse longue coupée, message annoncé (#150) | auto |
| E479 | Accueil à bord : « Aujourd'hui : <mouillage du soir> » ouvre la journée ; « Plus » s'ouvre et « retour » la ferme (#479) | auto |
| E4791 | Accueil après la croisière : le dernier voyage, « Revoir ce voyage », barre Voyages · Carte · Plus, tout reste atteignable (#479) | auto |
| E420 | Accueil : ce qui est affiché ne bouge pas quand le quiz, les votes et les nouveautés s'ajoutent (#420) | auto |
| E110 | Mesure d'usage : une visite complète compte chaque geste une fois, refaire ne change rien, aucun nom (#179) | auto |
| E111 | Mesure d'usage : idée et quiz commencés puis finis, recherche vide ; modifier, rejouer ou une panne ne comptent pas (#179) | auto |
| E112 | Mesure d'usage : skipper, propriétaire inconnu, visiteur, stockage bloqué, météo d'office et synchro ne comptent pas ; retour la semaine suivante, Ma position (#179) | auto |
| E113 | Mesure d'usage : ouverte par l'icône ; un envoi refusé ne se voit pas et ne crée aucun retour (#179) | auto |
| E240 | Mesure d'usage : rubriques d'Infos choisies, feuille de route, liste, Google Maps, photo en grand, revenu, trois jours, sans réseau ; ni Urgences ni Sécurité (#276) | auto |
| E114 | Mesure d'usage : Mon sac ouvert depuis l'accueil compte ; météo et résas affichées d'office, position refusée, panne partielle et skipper connecté dans un autre onglet ne comptent pas (#179) | auto |
| E130 | Photos en grand : bateau, plan entier à 360×640, fiche ; Échap, « retour » et le lien du crédit (#110) ; les 18 photos de l'annonce puis le plan, toutes lisibles (#300) | auto |
| E131 | Idée : un seul type, genre pour une simple idée, dessin selon le type, idée retenue signalée (#119) | auto |
| E132 | Feuille de route : équipage seulement, sans privé, deux pages au plus, clé hors de l'adresse (#90) ; date de réception et non d'impression (#228) | auto |
| E133 | Affichage : Sombre et Clair forcés et gardés, Auto suit le téléphone, visiteur en Auto (#50) | auto |
| E134 | Quiz : ma place, les joueurs, le podium à portée, ce qu'il reste à gagner, hors ligne et après le départ (#178) | auto |
| E151 | Navigateur ancien sans `light-dark()` : panneaux opaques en clair, Urgences lisible, même avec Sombre choisi (#270) | auto |
| E152 | Hébergeur en erreur (503, 404) : la copie gardée passe devant ; sans copie, la réponse du serveur (#271) | auto |
| U691 | Météo : le menu « Où » garde bains et dernier jour, une fois chacun ; « pas ta semaine » jugé à la date (#691) | unit |
| U6960 | Rester une nuit de plus : journée écrite sans tableau imbriqué, filtre de `reste`, retour proposé tant que la journée n'a pas changé (#696) | unit |
| U6961 | Rester une nuit de plus : jours refusés, retour bloqué, option longue coupée, « à l'ancre » sans milles (#696, #698) | unit |
| E691 | Météo : autant de choix dans « Où » que de lieux téléchargés ; la phrase la veille, plus le premier jour (#691) | auto |
| U692 | Courants : unité annoncée, sinon rien ; jamais de zéro inventé ; anciennes prévisions à six valeurs (#692) | unit |
| U6920 | Carte du vent : cadre autour des escales, points en mer, une carte par prévision, résumé (#692) | unit |
| U6921 | Carte du vent : la pointe montre où va le vent, le courant reste « vers où » (#692) | unit |
| U6922 | Houle : direction de la plus haute gardée, sur la carte aussi ; ancienne prévision lisible (#692) | unit |
| E6920 | Carte du vent : image gardée et relue hors ligne ; image ratée, dessin des côtes et écran qui le dit ; sens de la flèche (#692) | auto |
| E692 | Carte du vent : escales nommées, jours, heures, escale touchée, courant, ancienne prévision, hors ligne ; sans courant rien d'affiché (#692) | auto |
| E6960 | Rester une nuit de plus : aperçu, annulation, jour sur place, lendemain à revoir, option longue retirée, retour à l'identique (#696, #698) | auto |
| E6961 | Rester deux nuits : retour dans l'ordre, vendredi refusé, sortie gardée (#696) | auto |
| E6962 | Jour sur place chez l'équipier : lisible, sans bouton (#696) | auto |
| E6963 | Jour sur place retouché ensuite, second skipper pendant l'aperçu, proches : option longue absente (#696) | auto |
| E647 | Proposer un lieu : même écran depuis la carte et une journée, distance par ligne, 3 MN puis 8, fiche ouverte en haut, épingle retirée à la fermeture (#647, #641) | auto |
| E6470 | Proposer un lieu : aucune saisie perdue (idée sans jour qui attend, « Montrer l'endroit », nom tapé ou introuvable, hors ligne) (#647) | auto |
| E666 | Lieu trouvé : « Google Maps » porte sur le nom et l'adresse, sinon le point ; ancien lien réparé à l'affichage ; les distances ne cachent aucun numéro (#666) | auto |
| U454 | Ligne « base » de la légende ; le filtre « base » prend aussi l'escale désignée comme base du voyage (#454) | unit |
| U668 | Type d'un nouveau spot d'après le lieu choisi : un commerce n'est jamais une nuit (#668) | unit |
| E668 | Nouveau spot depuis une journée : même écran de recherche (ports, baies), le lieu choisi remplit la fiche, fermer ramène à la journée (#668) | auto |
| U689 | Fiche d'un nouveau spot complétée : l'article du lieu, le « sur place » et le crédit de la photo (#689) | unit |
| E689 | Nouveau spot : bouton Navily, cases vides complétées et marquées « à vérifier », photos libres au choix avec crédit, photo du téléphone dès la création (#689) | auto |
| E232 | Carte à 360×640 et 375×548 : aucune escale sous un bouton, aucun nom sur un autre, « Proposer » à gauche, toujours là (#253, #647) | auto |
| E153 | Sans invitation : l'accueil le dit, coller le lien fait rejoindre ; autre texte refusé ; ni équipier ni visiteur ne voient la ligne (#272) | auto |
| E282 | Lien coupé collé : l'appli dit qu'il ne mène à aucun voyage et laisse recoller ; bon lien ; lien visiteur (#282) | auto |
| E2820 | Lien coupé touché sur un téléphone relié : voyage, prénom et données gardés ; jamais pour le skipper, ni sans réponse (#282) | auto |
| E2821 | Lien touché hors ligne : jamais déclaré faux ; « Revenir à mon voyage » (#282) | auto |
| E2822 | « Revenir à mon voyage » au moment où le réseau revient : rien n'est dit de faux (#630) | auto |
| E249 | Appli restée ouverte la nuit : au retour, le jour du jour ; pas pendant une fiche ou une saisie (#249) | auto |
| E248 | « Nouveau spot » depuis une journée : croix, retour et Échap ramènent à la journée telle que tapée (#248) | auto |
| E2480 | Fiche du bateau en cours de saisie : ce qui arrive ne l'efface pas et n'est pas écrasé ; autre rubrique : on demande (#248) | auto |
| E2481 | Nouvelle version : pas de rechargement tant qu'un brouillon attend, même panneau fermé (#248) | auto |
| E485 | Refus de deux voyages, prénom et idée écartée dits à la réouverture ; double toucher dans Résas ; lien collé gardé à l'arrivée d'une version (#485) | auto |
| E472 | Vote : choix en double ; Résas : liste seule, formulaire à la demande et gardé (#472) | auto |
| E150 | Bouton de remarque entier en 375×667, 390×844 et 412×915, crédit qui ne recouvre rien ; fenêtre sans clavier d'office, « Plutôt dans Idées » (texte gardé, « retour »), même nom dans Équipage, hors ligne (#177) | auto |
| E363 | Menu du skipper : bouton à côté du bonjour (360×640 et couché, annonce, long prénom), écran sans onglets, carnet à relire, Équipage allégé, retour (✕, « retour », Échap, fond gris), annonce commencée protégée, hors ligne, rien pour un équipier ni après retrait du rôle (#363) | auto |
| E285 | Fin d'épreuve : « Rejouer » (double appui sans effet), « Épreuve réussie » avant l'équipage, sous le podium après le départ, sans point et seul classé (#285) ; depuis la 2.26, écart et égalité au nouveau barème, et dix erreurs dans la liste à 360 px (#410) ; Q1 et I8 suivent | auto |
| E297 | Passer en équipier : plus de bouton skipper, vote sous son nom, rien compté, hors ligne et rechargement, retour, autre voyage, équipier sans le bouton, bouton de retour sans couvrir l'accueil ni les boutons du carnet (#297) | auto |
| E358 | Mode équipier en 568×320, 320×480 et 360×640 : aucun bouton sous le bouton de retour, à l'accueil ni sur « Installer l'appli », « OK » touchable (#358) | auto |
| E284 | Accueil couché (667×375, 844×390) et petit écran (320×568, 360×640), relié, pas relié, visiteur ou avec message : bouton principal et « Urgences » sans défiler, « Coller mon lien » visible, un espace sous le titre (#284) | auto |
| E320 | Accueil : la ligne « milles · nuits au mouillage » sous la date, à côté des pastilles, suit le programme, cède à une annonce et au téléphone couché (#320) | auto |
| E305 | Accueil sur 375×812, 390×844 et 412×915, avant, à bord et après, avec une ou deux annonces dont une de 400 caractères : « Urgences » entier sans défiler, une seule fois, non recouvert ; l'annonce se ferme par « OK, vu » et « Urgences » reste (#305) | auto |
| E254 | Carte : un mot sous chaque bouton, « à quai » le samedi, « Équipage » et « Infos » écrits, à 390 et 320 points (#254) | auto |
| E470 | Carte à 390, 360 et 320 points : aucun repère du jour sous un bouton ; crédit OpenStreetMap en bas à droite (#470) | auto |
| E474 | « Proposer » sur la carte ouvre la recherche par nom, « un point sur la carte » au choix ; fermée, la carte est comme avant ; sans réseau, l'écran le dit (#474) | auto |
| E471 | Photos du bateau à la même hauteur, bandeau derrière « Accueil » et la croix, menu Skipper dégagé à 320, boutons décollés (#471) | auto |
| E538 | Nouvel accueil : sommaire sans défiler à 360 × 640 ; onglets en haut dans le voyage, « Liste » et carnet sur « Programme » seulement ; « retour » ferme « Mon profil » avant les voyages passés (#538) | auto |
| E549 | Voyage encore vide : rubriques du skipper, message à l’équipier, photos qui défilent (#549) | auto (second-e2e.js) |
| E539 | Après la croisière, les onglets du voyage restent ; sans voyage, le lien copié est l’adresse nue (#538, #546) | auto |
| E533 | L'endroit s'appelle « Jeux » : pastille, onglet, retour de la manœuvre, première ouverture, texte partagé ; « quiz » reste le nom des questions (#533) | auto |
| E475 | « Jouer la série suivante » visible sans défiler à 390 et 320, ouvre la série (#475) | auto |
| E473 | Carnet : frise sur une ligne, météo manquante en tiret expliqué une fois, plus de « Bon vent ! » (#473) | auto |
| E476 | « Retirer du programme » dernier bouton ; menu Skipper en six rubriques ; rien pour un équipier (#476) | auto |
| E314 | Carte à 481×451, 360×500, 667×375, 844×390, 932×430 : chaque bouton se touche, aucune escale sous la puce du filtre ; fiches réduites sur écran très bas, choix « Photos » gardé en tournant (#314) | auto |
| E326 | Carte couchée (667×375, 640×360, 740×350, 568×320) : recherche autour d'un point, filtre et « Ma position » : chaque bouton se touche, chaque ligne des bandeaux se lit, aucune escale filtrée sous un bouton (#326) | auto |
| E3261 | Les mêmes gestes debout (320×480, 360×500, 320×568, 390×710) et sur grand écran (950×700) (#326) | auto |
| E236 | Badges par catégorie : total, super badge à la dernière série et pas au rejeu, équipage, petit écran (#236) | auto |
| E2750 | À bord : jour réel marqué et retrouvé, milles avec leur unité, « Nuit » ouvre la fiche ; rien hors croisière (#275) | auto |
| E2751 | Programme modifié : accueil et jour concerné, « OK, vu », rien à la première visite, spot supprimé (#275) | auto |
| E2752 | Skipper : date posée seulement sur un vrai changement, rien sur son téléphone, retour à l'origine (#275) | auto |
| E2753 | Visiteur : mêmes repères (#275) | auto |
| E465 | Base supprimée autrefois : elle reste ; étape retirée, ordre et nuit changés déplacent le trait, les milles et le départ du lendemain (#465) | auto |
| E4650 | Nuit du premier samedi changée : le dimanche part de là, base gardée ou non ; base retirée puis remise le vendredi : le samedi la garde ; enregistrer sans rien toucher ne change aucun trait (#465) | auto |
| E4660 | Panne provoquée au démarrage de la 3.0, à cinq endroits : la croisière s'ouvre, sans « Mes voyages », avec le prénom (#466) | auto |
| E4661 | Second voyage qui plante, choisi sur le téléphone ou ouvert par son lien : retour à la croisière ; à l'ouverture d'après, plus de panne et « Mes voyages » est là (#466) | auto |
| E4662 | Panne hors ligne ; téléphone qui refuse de rien garder : l'appli s'ouvre, sans recharger en boucle (#466) | auto |
| E4664 | Fichier de la 3.0 qui ne se lit pas du tout (faute d'écriture, nom en double) : un seul rechargement, l'appli s'ouvre ; dans l'appli elle-même, pas de boucle (#466) | auto |
| E4665 | Panne et croisière rangée en historique : rien ne s'ouvre en écriture, « Réessayer » ; un visiteur garde sa vue (#466) | auto |
| E4663 | Panne chez le skipper : il le reste ; une panne de l'appli elle-même ne recharge qu'une fois (#466) | auto |
| E238 | Skipper : « Ce qui sert », quatre chapitres, détail, retour, sans prénom ni débordement (#238) | auto |
| E2381 | « Ce qui sert » : rien pour un équipier, mêmes chiffres hors ligne, refus sans faux zéros (#238) | auto |
| E2382 | « Ce qui sert » sans semaine, puis exemple marqué et jamais gardé (#238) | auto |
| E256 | Lien visiteur : photo d'exemple créditée au lieu de celle de l'équipage, aucun prénom sur la page du bateau (#256) | auto |
| E181 | Badge gagné en grand avec son nom, hors ligne aussi, « déjà gagné » au rejeu ; dans la liste, rond vide en pointillé ou plein avec coche (#181) | auto |
| E190 | Météo du carnet calculée pour les journées finies qui ont un souvenir, lue par l'équipage sans bouton, hors ligne aussi (#35) | auto |
| E191 | Météo du carnet : corriger, saisir, revenir au calcul ; relevé troué ; samedi du retour ; proposition à l'identifiant d'une météo refusée (#35) | auto |
| E193 | Météo du carnet : rôle illisible au démarrage, rien n'est calculé ; redemandé à la réouverture du panneau (#35) | auto |
| E194 | Météo du carnet : « Ajouter » prérempli avec la journée, sinon le jour noté le plus proche, hors ligne aussi ; rien d'enregistré sans « Enregistrer » ; vide sans rien de connu ; saisie commencée jamais remplacée (#35) | auto |
| E293 | Météo du carnet : saisie abandonnée en fermant le panneau (✕, « retour ») ; enregistrement refusé, tout de suite ou après coup, saisie gardée ; correction reçue pendant « Revenir au calcul » (#293) | auto |
| E321 | Météo du carnet, cas rares : dernier souvenir retiré pendant la saisie ; « - » gardé quand une donnée arrive ; double toucher sur « Revenir au calcul » ; correction d'un autre téléphone, demande avant de remplacer ; deux refus, les deux saisies reviennent (#321) | auto |
| E325 | Skipper : une seule liste « Jour » sur la fiche d'un resto, d'une activité ou d'une escale ; le jour choisi est gardé à l'enregistrement et à la réouverture (#325) | auto |
| E331 | Skipper : sur la fiche d'un resto, neuve ou existante, la liste « Type » prend toute la largeur ; rando et escale gardent deux colonnes (#331) | auto |
| E384 | Skipper : les cases suivent le « Type » choisi sans perdre la saisie, « Annuler » demande confirmation, un resto né d'une rando n'affiche rien d'elle et la retrouve en redevenant rando (#384) | auto |
| E129 | Remarque : refus tardif, texte gardé ; erreur automatique refusée muette ; clé visiteur masquée ; toucher à côté ferme sans perdre (#129) | auto |
| E348 | Remarques : deux messages refusés reviennent tous les deux ; « Annuler » n'abandonne que celui affiché (#348) | auto |
| E433 | Remarques parties sans réponse : renvoyées à la réouverture, une fois chacune ; refusées, le texte revient (#433) | auto |
| E159 | Deux skippers : journée changée ailleurs non écrasée sans avertir (garder ou écraser) ; résa supprimée ailleurs qui ne revient pas seule (#159) | auto |
| E324 | Mode d'essai : une fiche absente modifiée n'est pas créée et l'échec est annoncé ; une fiche existante change (#324) | auto |
| E322 | Accueil, petit téléphone debout : annonce trop longue, une ombre dit la suite ; courte, rien de plus (#322) | auto |
| E329 | Accueil couché (568×320, 640×360, 667×375), avant, à bord et après, une ou deux annonces : à chaque cran du défilement, « Urgences » ne couvre aucun texte du message ni son compteur et reste touchable (#329) | auto |
| E387 | Accueil couché très bas (568×320 à 568×350), longue annonce, skipper et équipier, avant et à bord : le bouton principal est entier au-dessus de la barre sans défiler ; l'annonce défile jusqu'au bout et « OK, vu » se touche ; avec « Programme modifié », la pastille attend « OK, vu » ; 640×360 garde ses blancs (#387) | auto |
| E521 | Depuis une journée, envoyer une autre idée alors qu’une saisie attend : la première revient (jour, texte), « Annuler » demande, double toucher et hors ligne (#521) | auto |
| E330 | Idée sans jour alors qu'une saisie d'une journée attend : question avant de l'abandonner, refus sans perte, puis lieu choisi sans le jour ni la note d'avant (#330) | auto |
| E520 | Idée neuve sans jour, sans réseau : « Chercher un lieu » laisse sur l'idée, saisie gardée, et dit que la recherche demande du réseau (#520) | auto |
| E528 | Idée neuve sans jour, réseau muet : « Chercher un lieu » puis recherche ratée ; « Fermer » et « Revenir à mon idée » rendent la fiche entière ; « Écrire sans chercher » et « Montrer l'endroit » gardent le nom tapé dans la fiche, « Proposer « … » quand même » prend le mot cherché, sans question (#528) | auto |
| E526 | Résas : les lignes sans date viennent après les datées, et une ligne qu'on date prend sa place aussitôt (#526) | auto |
| E327 | Depuis une journée, recherche d'un lieu fermée (croix, « Fermer », Échap, à côté, retour, bandeau, placement annulé) : la saisie revient ; accueil : on demande ; un lieu choisi garde type, lien et « Pourquoi » ; chargement lent, double toucher, jour abandonné, recherche relancée après un point (#327) | auto |
| E316 | Liste : « Ajouter à … » sous chaque jour (les 8), formulaire court prérempli, annuler, texte piégé, retour à la liste, jour sur la fiche (#316) | auto |
| E3162 | Bas de journée : idées reçues sans saut, 3 puis « N autres », « Propositions » coupé, samedi, escale un samedi refusée, visiteur et après la croisière sans rien (#316) | auto |
| E3164 | Bas de journée : idée neuve visible après 3 autres, saisie gardée en cherchant un lieu, autour d'un point, hors ligne, supprimer puis remettre, journée vidée et option longue (#316) | auto |
| E3163 | Bas de journée : placer sur la carte et chercher un lieu gardent le jour ; « Ajouter au programme » le reprend (#316) | auto |
| E247 | Recherche d'idées : un programme reçu garde la liste ; réseau muet : message en 10 s et « Réessayer », au mot, au genre, autour d'un point (#247) | auto |
| E356 | Recherche d'idées : une source muette ou en panne n'arrête pas l'autre ; « Liste incomplète » après un seul délai ; « À voir » garde les autres escales ; hors ligne dit tout de suite (#356) | auto |
| E379 | Recherche d'idées : un mot ou un genre déjà cherché n'est pas redemandé à Nominatim, une demande ratée repart, hors ligne dit tout de suite ; le message du genre raté part avec le filtre, « Il faut du réseau » reste (#379) | auto |
| E245 | Deux touchers rapprochés : « Je prends », un vote, un 👍 restent ; plus tard on peut annuler ; 👎 juste après un 👍 pris en compte (#245) | auto |
| E192 | Météo du carnet ouverte bien plus tard : demandée à l'archive (#35) ; la recette est dans R1 | auto |
| I14 | Impression réelle ou PDF depuis un téléphone (adresse comprise), pincement puis fermeture, « retour » Android | main |
| E68 | Réseau qui ne répond plus : l'appli gardée s'ouvre en quelques secondes (#137) | auto |
| E2990 | Photos du bateau : le skipper change et remet, légende et crédit suivent, hors ligne « pas encore envoyée », refus dit ; l'équipage voit sans bouton (#299) | auto |
| E302 | Photos du bateau : photos en hauteur et plan entiers dans la bande ; glisser en plein écran (rien aux deux bouts, ni court, ni vertical, ni photo agrandie ; hors ligne pareil) ; téléphone couché, photo à la hauteur, croix et flèches sur les côtés (#302) | auto |
| E3610 | Photos du bateau : « retour », Échap et la croix demandent avant de perdre l'aperçu ; « Annuler » ne demande rien ; une photo reçue garde la place du clavier ; deux remplacements croisés (#361) | auto |
| E3611 | Sécurité dessinée dès la première réception du bateau puis seulement si la fiche change ; le visiteur garde les photos d'origine, sans bouton (#361) | auto |
| E3830 | Photos du bateau, aperçu : le message d'attente ne couvre ni la légende ni les boutons sur petit téléphone, le clavier reste sur un bouton, le lien d'un autre voyage demande avant (#383) | auto |

## Mode skipper

| Id | Vérifie | Type |
|---|---|---|
| S1 | Publier une annonce (visible sur l'accueil), puis la retirer | auto |
| S2 | Modifier une fiche et l'enregistrer | auto |
| S3 | Un équipier n'a ni « Modifier » ni le formulaire d'annonce | auto |
| S10 | Skipper : le déroulé d'une journée s'enregistre sous une forme acceptée par Firebase et revient après rechargement | auto |
| S11 | Un enregistrement raté affiche un message clair | auto |
| S4 | Connexion Google : propriétaire enregistré, le code ne donne plus rien sur un autre appareil | auto |
| S5 | Un équipier ne voit qu'un lien discret « Tu es le skipper ? » | auto |
| S10 | Skipper par code dont le compte change : reste skipper, le nouveau compte est rattaché | auto |
| S7 | Un mousse connecté à Google sur un voyage avec code skipper ne devient pas skipper | auto |
| S8 | Mauvais compte Google : « Annuler » à la confirmation n'enregistre rien et permet de réessayer | auto |
| S9 | Skipper Google : le reste après rechargement et hors ligne | auto |
| B3 | Règles sur émulateur (`owner-emu.mjs`) : ancien code avant et après la bascule, mousse Google, mauvais code, propriétaire ni remplacé ni supprimé, second appareil, vitrine, déconnecté | auto CI |
| B4 | Règles sur émulateur (`rules-emu.mjs`, lancé avec B3) : une vitrine se lit avec son lien mais ne se liste jamais, pas de liste des voyages, programme et annonces fermés à l'équipage, code et appareils skipper illisibles, rien sans connexion | auto CI |
| B5 | Règles sur émulateur (dans `rules-emu.mjs`) : voyage non déclaré = aucune écriture (liste, code, propriétaire, appareil, vitrine) ; voyage déclaré et sa recette = équipage normal ; lecture inchangée ; modèle non rempli refusé ; retour arrière | auto CI |
| B7 | Règles sur émulateur (dans `rules-emu.mjs`) : totaux d'usage, +0 ou +1 seulement, geste connu, vrai lundi, semaine ouverte ; ni lecture d'une semaine ouverte ni suppression, skipper compris ; voyage non déclaré refusé ; fiche pleine des 33 noms : ajouts, retrait, virgule, ancien téléphone (#276) | auto (émulateur) |
| B508 | Règles sur émulateur (dans `rules-emu.mjs`) : remarques sur l'appli en dépôt seul (#508) : ni lecture, ni liste, ni changement, ni effacement, skipper et recette compris ; même envoi rejoué accepté ; voyage non déclaré ou sans connexion refusés | auto (émulateur) |
| B31 | Règles de la 3.0 sur émulateur (`voyages-emu.mjs`, lancé avec B3) : contenu du voyage en base (`trips/<clé>/voyage`) : l'équipage lit, le skipper seul écrit | auto (émulateur) |
| B32 | Règles de la 3.0 sur émulateur (`voyages-emu.mjs`, lancé avec B3) : fiche d'un voyage passé : créée par le chef d'un voyage déclaré, jamais donnée ni supprimée, listée par son propriétaire seul, même refus qu'elle existe ou non | auto (émulateur) |
| B33 | Règles de la 3.0 sur émulateur (`voyages-emu.mjs`, lancé avec B3) : accès par personne : posé et retiré par le propriétaire, jamais modifié ; adresse en minuscules, sans espace ; lu par le propriétaire et par la personne (Google, adresse vérifiée) ; compte par mot de passe et adresse non vérifiée refusés | auto (émulateur) |
| B34 | Règles de la 3.0 sur émulateur (`voyages-emu.mjs`, lancé avec B3) : contenu d'un voyage passé (jours, lieux, traces, équipage, textes) lu par les désignés, écrit par le propriétaire ; dossier privé ; dossier inventé refusé | auto (émulateur) |
| B35 | Règles de la 3.0 sur émulateur (`voyages-emu.mjs`, lancé avec B3) : photos : un désigné ne lit que les ouvertes non cachées (listes filtrées), en cache une et annule dans les 10 minutes, ne remet pas ce que le propriétaire a caché ; image entière lue une par une | auto (émulateur) |
| B36 | Règles de la 3.0 sur émulateur (`voyages-emu.mjs`, lancé avec B3) : ajouts des désignés : identifiant à soi (100 au plus), champs fermés, sans adresse ; cachés par toute personne désignée, remis par le propriétaire ; marque de retrait ; qui a écrit, lu par le propriétaire seul | auto (émulateur) |
| B37 | Règles de la 3.0 sur émulateur (`voyages-emu.mjs`, lancé avec B3) : historique : marqueur posé par le chef, vitrine coupée d'abord ; le lien d'équipage ne lit ni n'écrit plus, la vitrine est fermée, la recette a le sien ; annuler rouvre, sans la vitrine ; propriétaire sans code sans aucun droit | auto (émulateur) |
| B38 | Règles de la 3.0 sur émulateur (`voyages-emu.mjs`, lancé avec B3) : voyage déclaré en base par le chef d'un voyage de la liste : marche comme un autre, compteurs d'usage pleins compris ; ni chaîne, ni depuis la recette | auto (émulateur) |
| B39 | Accès aux voyages passés sur émulateur (`acces-emu.mjs`, lancé avec B3) : le fichier que charge la recette (`_source/v3/fb/voyages.js`) avec les règles de la 3.0. A1 créer sans écraser, remplir, relire ; A2 désigner par adresse et lire ce qui est ouvert, rien écrire, voyage inachevé invisible ; A3 non désigné et anonyme ; A4 retirer puis redonner ; A5 recette et vraie appli séparées (`rec-`) ; A6 hors réseau « unavailable », erreurs réduites à un code ; A7 se connecter, fenêtre fermée, se déconnecter ; A8 réseau coupé puis rétabli (relais) : un accès donné ou retiré, une fiche ou un lot annoncés ratés ne partent pas après coup ; A9 données mal formées ou code piégé : un code d'une liste fermée, jamais le chemin | auto CI |
| S6 | Recette, sur le téléphone de François : connexion Google dans l'appli installée, puis mode avion | main |

### Entrer avec son compte Google (#535)

| N° | Ce qui est vérifié | Comment |
|---|---|---|
| U5351 | Entrée avec Google : on ne ferme que sur une réponse de la base ; skipper jamais dehors ; retiré, connexion, inscription | unit |
| U5352 | Messageries qui gênent Google reconnues ; le lien porte son code | unit |
| U5353 | Lien refait pris appli ouverte ; fiches de l'entrée bornées | unit |
| U580 | « Qui a accès » suit l'état de la porte : Google quand elle est allumée ; état inconnu, le lien n'est pas dit suffisant (#580) | unit |
| U5354 | Première ouverture : glisser change de page dans les deux sens, pas sur un petit geste | unit |
| U5481 | Page d'ouverture : bouton grisé tant que ça charge ; hors ligne ou réseau qui traîne, on entre quand même (#548) | unit |
| U5482 | La page d’ouverture est écrite en tête de la page, pas dans la démo ; la police ne change pas de forme (#548) | unit |
| U5541 | Une seule connexion Google : reprise du compte de l'appli, fermée s'il change, jamais contre « Se déconnecter » ou un autre compte choisi (#554) | unit |
| U5542 | Reprise fermée quand le compte de l’appli n’est plus là : session rendue, copies de l’ancien compte illisibles (#554) | unit |
| U5461 | Intro sans lien : seulement sans aucun voyage sur le téléphone, et une fois (#546) | unit |
| F27 | Vraies règles : porte allumée par le skipper, équipier arrêté puis entré avec Google, retiré en direct | auto (emu-e2e.js) |
| F28 | Recette : entré par le lien d'un voyage d'essai, l'accueil ne redemande pas le lien (#535) | auto (emu-e2e.js) |
| E5351 | Entrée par le lien : pleine page tout de suite, quatre pages qui suivent le doigt (boutons compris), jeux sans devise ; « Passer » ; invitation reconnue et Google ; prénom prérempli (#546) | auto |
| E5352 | Lien coupé, puis adresse retirée : message clair, rien n'est inscrit | auto |
| E5353 | Déjà dans l'équipage : une seule connexion ; porte « off » : rien n'est demandé | auto |
| E580 | « Qui vient » : porte allumée, éteinte et état inconnu disent chacun la bonne règle (#580) | auto |
| E5354 | Skipper : la porte s'allume seule ; « Qui a accès » retire et coupe le lien | auto |
| E5356 | Pas encore entré : « Infos » ne montre que « Sécurité » ; à bord, tout revient (#535) | auto |
| E5355 | Porte éteinte ou pas posée : la présentation reste, en trois pages, sans Google ni l'ancienne en quatre écrans (#535, #546) | auto |
| E5463 | Porte sans réponse : le bouton Google reste utilisable ; animations réduites : changement immédiat, rien d'autre ne bouge (#546) | auto |
| E5451 | Intro sur tablette couchée et ordinateur : décor « depuis la mer », l'appli dans un cadre à côté du texte sans le couvrir, boutons touchables, les trois chemins sans lien ; téléphone et tablette debout inchangés (#545) | auto |
| E5455 | Navigation au téléphone (#545) : depuis l'accueil, chaque page s'atteint en deux touchers, sans onglets ni pastilles ; entrées de 44 px à 360 x 640 sans débordement ; le retour dit où il mène, « retour » d'Android compris ; saisie confirmée ; programme avec retour et « Liste / Carte » ; visiteur : rien de fermé | auto |
| E5456 | Navigation en grand écran (#545) : menu général, sous-menu et page côte à côte, sans fond ni croix ; la carte reste avec le programme ; « Urgences » dans le menu ; tablette tournée puis recouchée | auto |
| E5481 | Page d'ouverture : « Entrer » quand tout est chargé, sans minuterie ; hors ligne et réseau muet ; « Urgences » ; une fois par lancement ; l'intro dessous pour un nouveau (#548) ; les deux citations vues au-dessus du bouton à trois tailles (#604) | auto |
| E5482 | Page d’ouverture dessinée avant l’accueil et avant l’appli, voilier et vagues animés (arrêtés si animations réduites), fondu qui ne bloque pas (#548) | auto |
| E5461 | Sans lien : intro avec trois chemins ; faux lien refusé ; « Plus tard » et « Revoir » ; elle ne revient pas (#546) | auto |
| E5462 | Sans lien : un lien collé rouvre sur l'invitation ; pas d'intro pour un lien de voyage passé ni pour qui a un voyage (#546) | auto |
| E4029 | Voyage passé : « Demander au skipper » ne donne aucun droit ; le skipper voit la demande, l'accepte, la personne ouvre | auto (voyages-e2e.js) |
| B535 | Règles : portes, inscrits, retirés, demandes (a à f) | émulateur (portes-emu.mjs) |

## Voyages passés (3.0)

L'Ionienne en base : `node _source/tests/contenu-e2e.js [E4401]` (même principe, tickets 440) ; vraies règles : `contenu-emu.mjs`.

Un second voyage : `node _source/tests/second-e2e.js [E4421]` (même principe, tickets 351 et 441) ; vraies règles : `second-emu.mjs`.

Passer en historique : `node _source/tests/histoire-e2e.js [E4071]` (même principe, ticket 407) ; vraies règles : `histoire-emu.mjs`, et F19 pour les quatre téléphones.

Écrans : `node _source/tests/voyages-e2e.js` (construit la recette dans un dossier temporaire, mode démo, voyage inventé de `voyage-invente.js`, images dessinées par le navigateur puis chargées d'une position, d'un tampon caché et d'octets en trop). Vraies règles : `npx firebase emulators:exec --project demo-ion27 "node _source/tests/lire-emu.mjs"`. Pas encore branchés dans les contrôles GitHub.

| N° | Vérification | Type |
|---|---|---|
| E4910 | Bateau d’un second voyage : importé après aperçu, remplace la page d’attente, retiré (#491) | auto (second-e2e.js) |
| E3910 | Import : la réponse d’une IA collée entre sans photos, après aperçu ; export du voyage (#391) | auto (voyages-e2e.js) |
| E3961 | Import : aperçu avant tout envoi, envoi, bilan ; les images parties ne portent ni position, ni tampon, ni octets en trop ; toutes fermées (#396) | auto (voyages-e2e.js) |
| E3962 | Import coupé par le réseau : pause dite à l'écran, voyage « inachevé » invisible d'un désigné, reprise sans doublon jusqu'à « Complet » (#396) | auto (voyages-e2e.js) |
| E3963 | Relance sur un voyage complet : prévenu avant, « Ne rien changer » ne change rien ; « Remplacer » garde les droits et retire ce qui a disparu du fichier (#396) | auto (voyages-e2e.js) |
| E3964 | Fichiers refusés : pas un voyage, coupé, format plus récent, chacun avec sa phrase et sans rien écrire ; une photo illisible est refusée seule (#396) | auto (voyages-e2e.js) |
| E3965 | Effacer un voyage : question posée, puis plus rien dans la liste, dossiers vidés, fiche gardée « retirée » ; un désigné ne le voit plus (#396) | auto (voyages-e2e.js) |
| E3966 | Double toucher sur « Importer » : un seul import ; quitter l'écran pendant l'envoi demande confirmation et l'arrête (#396) | auto (voyages-e2e.js) |
| E3967 | Quitter pendant l'avertissement de relance : l'import s'arrête sans rien changer et l'écran n'attend plus (#396) | auto (voyages-e2e.js) |
| E3968 | Fermer pendant qu'un voyage se charge : à la réouverture, le voyage s'ouvre encore (#397) | auto (voyages-e2e.js) |
| E3971 | Lecture par le skipper : liste, voyage, journée, photo en grand, puis un « retour » par écran jusqu'à l'accueil (#397) | auto (voyages-e2e.js) |
| E3972 | Personne désignée : lit le voyage, ne voit que les photos ouvertes et non cachées, ni import, ni effacement, ni « À vérifier » ; une photo fermée ne s'obtient pas (#397) | auto (voyages-e2e.js) |
| E3973 | Sans droit : désigné ailleurs, compte Google non désigné, équipier sans Google, voyage inachevé d'un autre : aucun voyage, aucune fuite de titre (#397) | auto (voyages-e2e.js) |
| E3974 | Petit écran, mode sombre, texte agrandi, paysage : rien ne déborde sur la liste, le voyage, la journée, la carte et l'import (#397) | auto (voyages-e2e.js) |
| E3975 | Sans réseau : la liste le dit et propose de réessayer, la croisière en cours s'ouvre quand même ; une photo en grand le dit aussi (#397) | auto (voyages-e2e.js) |
| E3976 | Rien du voyage ne reste dans le téléphone : ni stockage, ni cache, ni journal, après import, lecture et fermeture (#397) | auto (voyages-e2e.js) |
| E3977 | Voyage : météo jour par jour en barres comme le carnet, carte du trajet dans la page ; journée : encadré du niveau, carte du jour (#457) | auto (voyages-e2e.js) |
| E3978 | Journée : matin, midi et soir en trois cases quand le fichier les donne, seulement les moments connus ; une journée sans eux se lit comme avant (#464) | auto (voyages-e2e.js) |
| E4691 | Import refusé par la base avant toute écriture (#469) : le message renvoie à « Vérifier mon compte » ; coupé par le réseau, non | auto (voyages-e2e.js) |
| E4692 | Import refusé, fiche du skipper à refaire (#469) : « Reprendre » relit la fiche et la réécrit, puis l'import va au bout | auto (voyages-e2e.js) |
| E4693 | Import fermé pendant que la fiche du skipper se prépare (#469) : rien n'est créé, et un nouvel import passe | auto (voyages-e2e.js) |
| E3981 | Carte d'un voyage : tracé, points numérotés, légende, liste des étapes ; toucher un point montre l'étape (#398) | auto (voyages-e2e.js) |
| E3982 | Carte du voyage : toucher un point ou une ligne de la liste montre l'étape ; fond détaillé demandé sans rien dire du voyage, et le dessin simple reste s'il ne vient pas (#398) | auto (voyages-e2e.js) |
| E3983 | Carte : chaque numéro est au bout du trait de son lieu (dessin simple) ; sur le fond détaillé, une pastille est accrochée au coin de la carte, pas rangée dessous (#463) | auto (voyages-e2e.js) |
| E6311 | « Bilan » : bateau, modèle, photo et vent de chaque jour ; toucher et revenir ; sans réseau ; autre compte (#631) | auto (voyages-e2e.js) |
| E4001 | Liste, carte de tous les voyages et Bilan : la croisière en cours en tête, un point par endroit, deux voyages au même endroit se choisissent (#400) | auto (voyages-e2e.js) |
| U5221 | Carte dessinée (#522) : de la terre loin de l'Europe (Russie, Sahara, Antilles…), aucun bord de découpe en ligne droite ; U5220 (dans U3980 et suite) : un endroit seul est cadré sur sa région | unit |
| U526 | Résas (#526) : les lignes datées d'abord par heure, les sans date (ou date illisible) ensuite dans l'ordre d'ajout | unit |
| E4002 | La croisière en cours ne change pas tant qu'on n'a pas touché « Mes voyages » : aucune adresse nouvelle appelée, aucune note de voyage passé, aucune connexion en plus (#400, #461) | auto (voyages-e2e.js) |
| E4003 | L'entrée « Mes voyages » : là pour le skipper et l'équipage dès l'ouverture, absente pour un visiteur et en aperçu ; plus d'interrupteur ; pas d'outil d'essai dans la page de l'équipage (#400, #461) | auto (voyages-e2e.js) |
| E4011 | Retirer une photo : confirmation à l'écran, elle quitte l'écran, la mémoire et la couverture ; « Annuler » la ramène, sans laisser de nom (#401) | auto (voyages-e2e.js) |
| E4012 | Retirer : sans réseau rien ne part ; réponse perdue mais écrite, on propose « Annuler » ; réponse perdue et rien d'écrit, on le dit ; déjà retirée par un autre, sans « Annuler » (#401) | auto (voyages-e2e.js) |
| E4013 | En direct : une photo retirée ailleurs disparaît sans recharger, même affichée en grand ; accès retiré : retour à la liste avec le message commun ; voyage en cours de remplacement : dit comme tel (#401) | auto (voyages-e2e.js) |
| E4014 | Skipper : demandes de retrait signalées sur la liste et dans le voyage, qui et quand ; « Remettre » efface le nom ; « Effacer » confirme, marque et supprime ; demande changée entre-temps : rien n'est écrit (#401) | auto (voyages-e2e.js) |
| E4015 | « Annuler » trop tard, ou décidé par le skipper entre-temps : dit « demande au skipper » ; au bout de neuf minutes et demie, le bouton n'est plus proposé (#401) | auto (voyages-e2e.js) |
| E4016 | Retrait raté alors que la photo est déjà refermée : l'échec est dit, jamais de silence (#401) | auto (voyages-e2e.js) |
| E4017 | Couverture retirée : la carte de la liste en montre une autre au retour ; retirée ailleurs, liste restée ouverte, elle part au retour sur l'appli (#401) | auto (voyages-e2e.js) |
| E4018 | Retirée, ou accès retiré, pendant que le voyage finit de s'ouvrir : la photo n'apparaît pas, le voyage ne s'affiche pas ; voyage remplacé entre-temps : relu au retour (#401) | auto (voyages-e2e.js) |
| E4019 | Retour sur l'appli : la liste reste à l'écran pendant la relecture et si le réseau rate ; une relecture ratée d'un voyage ouvert n'empêche pas une photo retirée de partir au retour suivant (#401) | auto (voyages-e2e.js) |
| E4021 | Partager : nombre de photos vues, rappel avant le premier accès, adresse mal écrite ou douteuse signalée avant l'envoi, doublon compté une fois, retirer puis remettre, lien sans titre (#402) | auto (voyages-e2e.js) |
| E4040 | Partager : un redessin pendant la frappe garde texte et curseur (adresse, prénom) | auto (voyages-e2e.js) |
| E6121 | Équipage à venir proposé dans « Donner un accès » et « Partager » d'un ancien voyage | auto (voyages-e2e.js) |
| E4022 | Partager sans réseau ou avec une réponse perdue : rien n'est dit fait à tort, rien ne part en retard (#402) | auto (voyages-e2e.js) |
| E4023 | Par personne : cocher deux voyages, la même chose se lit depuis chaque voyage ; décocher retire (#402) | auto (voyages-e2e.js) |
| E3521 | Partager : les personnes déjà désignées ailleurs se cochent, rappel avant le premier accès, un statut pour toutes, elles quittent la liste (3.5.2) | auto (voyages-e2e.js) |
| U3521 | Déjà dans tes équipages : une personne par adresse, sans celles qui ont déjà accès, ni soi, ni les demandes en attente (3.5.2) | unit |
| E3522 | Croisière à venir : dans « Qui a accès », cocher d'anciens équipiers prépare un mail avec le lien en copie cachée ; ceux déjà entrés ne sont pas proposés ; rien n'est écrit (3.5.2) | auto (voyages-e2e.js) |
| E3541 | Sans lien : le skipper désigne une adresse, la voit « Attendu », la prévient puis la retire | auto (voyages-e2e.js) |
| E3542 | Sans lien : la personne désignée voit « Tu es attendu à bord » et embarque | auto (voyages-e2e.js) |
| E3631 | Donner un accès depuis la page des voyages : prénom et statut avant de cocher, croisière à venir en « Équipier » | auto (voyages-e2e.js) |
| E3632 | Personne retirée redésignée depuis « Donner un accès » : confirmation demandée | auto (voyages-e2e.js) |
| U3522 | Mail d'invitation : adresses en copie cachée, lien et texte encodés (3.5.2) | unit |
| U6121 | Équipages à venir : un seul côté (recette ou vraie appli), sans retirés ni historique | unit |
| U3541 | Entrer sans lien : désignations filtrées par côté (recette ou vraie appli), fiche mal formée écartée | unit |
| U3542 | Désignations du skipper : cette croisière seulement, sans les entrés ni les retirés | unit |
| E4830 | Statuts et « Qui a accès » : Invité proposé, aucune adresse montrée, invité sans ajout, passage en Équipier (#483) | auto (voyages-e2e.js) |
| E5120 | Album Google Photos chiffré, ouvert par la personne désignée, hors ligne, ôté (#512) | auto (voyages-e2e.js) |
| E4550 | Gabarit des voyages passés : retour nommé, Urgences, onglets Jours, Carte, Météo, Gérer (#455) | auto (voyages-e2e.js) |
| E4024 | Lien direct : connecté, on arrive sur le voyage ; l'adresse est nettoyée, l'identifiant ne reste nulle part ; « retour » mène à la liste puis à l'accueil ; touché appli ouverte, il ouvre sans recharger (#402) | auto (voyages-e2e.js) |
| E4025 | Lien direct sans droit : même écran que le voyage existe ou non, ni titre ni nombre, le compte utilisé est montré ; sans Google, connexion d'abord ; sans réseau, jamais l'écran de refus (#402) | auto (voyages-e2e.js) |
| E4026 | Lien direct : il ouvre le voyage dès le premier toucher ; chez un visiteur, il ouvre sans l'inscrire, et « Mes voyages » reste sur l'accueil (#402) | auto (voyages-e2e.js) |
| E4027 | Par personne : le rappel demandé pour une personne ne reste pas quand on passe à une autre ; l'accès ne part jamais à la mauvaise adresse (#402) | auto (voyages-e2e.js) |
| E4028 | Adresse retouchée après « Tu voulais dire » : elle n'est pas perdue ; un échec dit après changement de personne ne se colle pas sous un autre nom (#402) | auto (voyages-e2e.js) |
| E4031 | Garder : poids avant, avancement, copie complète ; hors ligne la liste, le voyage, les jours, la carte et les grandes photos s'ouvrent ; ni adresse, ni note du skipper, ni photo retirée dans la copie (#403) | auto (voyages-e2e.js) |
| U445 | La page de démo dit son encodage dans les 1024 premiers octets : accents lisibles même sans en-tête du serveur (#445) | unit |
| E4450 | Voyage gardé : avant, à la confirmation, une fois gardé et sur la journée lue sans réseau, l'écran dit que les photos et notes ajoutées n'y sont pas ; un ajout pas parti se voit une seule fois (#445) | auto (voyages-e2e.js) |
| E4032 | Copie interrompue : « N photos manquent », « Reprendre » ne relit que le reste ; « Ne plus garder » rend la place et le voyage reste lisible (#403) | auto (voyages-e2e.js) |
| E4033 | Copie et droits : accès retiré, elle s'efface à la prochaine ouverture avec réseau ; panne, réseau muet, quota ou voyage en cours de remplacement ne l'effacent pas ; une photo retirée en sort (#403) | auto (voyages-e2e.js) |
| E4034 | Réseau muet : au bout de quatre secondes la copie s'affiche ; un refus tardif la ferme (#403) | auto (voyages-e2e.js) |
| E4035 | Changer de compte : les voyages gardés par l'autre ne se voient pas, hors ligne compris ; se déconnecter les efface après accord (#403) | auto (voyages-e2e.js) |
| E4036 | Téléphone plein : dit avant si la place manque ; en route, ce que l'essai a pris est rendu, message clair (#403) | auto (voyages-e2e.js) |
| E4037 | Mise à jour de l'appli : deux versions servies l'une après l'autre, la copie est toujours là ; puis l'appli rechargée sans aucun réseau ouvre le voyage gardé (#403) | auto (voyages-e2e.js) |
| E4038 | Petit écran, paysage et mode sombre : rien ne déborde sur retirer, photos retirées, partager, par personne, lien refusé et copie du téléphone ; tout bouton fait 44 points de haut ou plus (#403) | auto (voyages-e2e.js) |
| E4039 | Appli restée ouverte : l'accès retiré efface la copie dès que « Mes voyages » se rouvre avec du réseau, sans redémarrer (#403) | auto (voyages-e2e.js) |
| E4041 | Le skipper ouvre son propre lien, la fiche a disparu de la base : sa copie, peut-être la dernière, reste et s'ouvre (#403) | auto (voyages-e2e.js) |
| E4042 | Photo retirée alors que l'écran montre encore la copie : elle quitte aussi le téléphone, grande image comprise (#403) | auto (voyages-e2e.js) |
| E4043 | Compte refusé par un lien, puis réseau coupé : la copie gardée par l'autre compte ne se voit pas ; elle n'est pas effacée (#403) | auto (voyages-e2e.js) |
| E4044 | « Se déconnecter » chez une personne invitée : demande l'accord quand un voyage est gardé ; refusé, rien ne change ; accepté, copies effacées et compte fermé (#403) | auto (voyages-e2e.js) |
| E4045 | Changer de compte pendant que la fenêtre Google attend, un voyage rouvert entre-temps : il quitte l'écran ; un voyage lu par un autre compte ne se garde pas (#403) | auto (voyages-e2e.js) |
| E4046 | Effacer un voyage puis en ouvrir un autre avant la fin : l'autre reste à l'écran, même en chargement ; la liste ne propose plus l'effacé et reste utilisable (#400) | auto (voyages-e2e.js) |
| E5701 | Météo d'un voyage rangé pas fini (#570) : garder d'abord, étapes à venir, coupure, hors ligne, effacée avec la copie | auto (voyages-e2e.js) |
| E4047 | « Se déconnecter » quand le téléphone refuse d'effacer les copies : l'appli le dit, et la marque des copies reste (#403) | auto (voyages-e2e.js) |
| E4048 | Changer de compte avec « Par personne » ouvert : les adresses de l'ancien compte quittent l'écran ; pendant qu'un voyage s'efface, la page d'un autre le dit ; un voyage effacé n'est plus à cocher et ne reçoit plus d'accès (#402) | auto (voyages-e2e.js) |
| E4049 | Choisir : montrer une par une (photo proposée « toi seul » : raison et accord), trois couvertures au plus, ranger ailleurs, annuler ; hors ligne rien n'est écrit (#404) | auto (voyages-e2e.js) |
| E4051 | Corriger : titre, nom, ordre, retirer puis annuler, ajouter un point ; saisie au doigt ; enregistrer puis annuler ; journée changée ailleurs : on choisit ; aucun bouton chez la personne désignée (#405) | auto (voyages-e2e.js) |
| E5110 | Corriger : cocher plusieurs points (ou les douteux), changer leur type, les retirer d'un coup, annuler, enregistrer ; les points non touchés gardent leur alerte ; aucun bouton chez la personne désignée (#511) | auto (voyages-e2e.js) |
| E4061 | Ajouter : photo et note avec son nom, sans position ; hors ligne « pas encore envoyé » puis un seul envoi ; la même note sur une autre étape est un second ajout ; retirer et annuler ; le skipper nomme et retire (#406) | auto (voyages-e2e.js) |
| E6270 | Corriger : une étape montée puis redescendue retrouve ses milles ; un vent hors limites est dit dès qu'on touche une flèche (#627) | auto (voyages-e2e.js) |
| E6271 | Retirer un ajout, changer de jour puis revenir : « Annuler le retrait » est encore là (#627) | auto (voyages-e2e.js) |
| E6272 | « Retour » avec des photos cochées : on demande avant de les perdre ; sans coche, rien (#627) | auto (voyages-e2e.js) |
| E6273 | Panne de la 3.0 après l'ouverture : dite à l'écran ; « Rouvrir sans Mes voyages » rouvre l'appli (#627) | auto (voyages-e2e.js) |
| E4062 | Ajout écrit sans réseau, appli fermée puis rouverte avec du réseau : il part seul, sans ouvrir « Mes voyages », puis plus rien ne rouvre la connexion (#461) | auto (voyages-e2e.js) |
| E4731 | Journée d'un voyage passé : photo de tête en grand ; sans réseau, la vignette reste, sans message (#498) | auto (voyages-e2e.js) |
| E4730 | Voyage passé de 21 jours : frise sur une ligne qui montre le jour ouvert, météo inconnue en tiret (#473) | auto (voyages-e2e.js) |
| E4740 | Choisir : plusieurs photos ou tout un jour montrés après une seule confirmation, réservées laissables de côté, annulables d'un coup ; hors ligne rien n'est écrit (#504) | auto (voyages-e2e.js) |
| E4401 | L'Ionienne en base : copier l'Ionienne puis rouvrir : les mêmes écrans, pour le skipper, un équipier, un visiteur et sans la 3.0 (#440) | auto (contenu-e2e.js) |
| E590 | « Modifier le voyage » : les deux boutons retour nomment l'écran où ils mènent, jusqu'à un champ et retour, saisie refusée puis acceptée ; grand écran (#590) | auto (contenu-e2e.js) |
| E4402 | L'Ionienne en base : un texte changé : enregistré avec ce qu'il remplace, vu par un équipier à l'ouverture suivante, puis remis d'un toucher (#440) | auto (contenu-e2e.js) |
| E4403 | L'Ionienne en base : une liste : ligne ajoutée, montée, retirée ; ligne vide jetée ; saisie gardée quand la base répond ; quitter demande (#440) | auto (contenu-e2e.js) |
| E4404 | L'Ionienne en base : deux téléphones sur le même texte : le second voit l'autre version et choisit ; sur deux textes différents, rien ne se perd (#440) | auto (contenu-e2e.js) |
| E4405 | L'Ionienne en base : sans réseau ou refusé par la base : rien d'enregistré, la saisie reste, la raison est dite (#440) | auto (contenu-e2e.js) |
| E4406 | L'Ionienne en base : base muette : la copie du téléphone, sinon le voyage du code, complet et annoncé « copie de secours » (#440) | auto (contenu-e2e.js) |
| E4407 | L'Ionienne en base : contenu illisible, bancal ou piégé en base : l'appli garde la dernière version bonne et le dit ; le skipper peut remettre l'origine (#440) | auto (contenu-e2e.js) |
| E4408 | L'Ionienne en base : une nouvelle version arrive : sur l'accueil l'appli se rouvre une fois ; pendant une lecture ou une saisie, une pastille attend (#440) | auto (contenu-e2e.js) |
| E4409 | L'Ionienne en base : fiche d'un lieu et journée modifiées : chaque geste se défait d'un toucher, sauf si la fiche a changé depuis (#440) | auto (contenu-e2e.js) |
| E4410 | L'Ionienne en base : photo du téléphone sur un lieu : l'équipage la voit ; le programme garde la photo d'origine, pour une version d'avant ; on la retire (#440) | auto (contenu-e2e.js) |
| E4420 | Première photo du téléphone sur un lieu sans photo : enregistrée, pas prise pour une adresse (#385) | auto (contenu-e2e.js) |
| E4411 | L'Ionienne en base : visiteur : ni budget, ni passage caché, ni historique ; lien coupé, la copie part (#440) | auto (contenu-e2e.js) |
| E4412 | L'Ionienne en base : copiée, l'appli montre la même chose qu'avant ; votes, idées et carnet intacts (#440) | auto (contenu-e2e.js) |
| E4413 | L'Ionienne en base : petit écran : chaque texte s'ouvre sans déborder, et « retour » remonte d'un cran à la fois (#440) | auto (contenu-e2e.js) |
| E4414 | L'Ionienne en base : une mise à jour de l'appli connaît un lieu de plus que le contenu en base : les textes du skipper restent ; un contenu d'une version plus récente ne s'écrase pas (#440) | auto (contenu-e2e.js) |
| E4417 | L'Ionienne en base : une photo livrée avec l'appli a changé depuis la copie : la nouvelle image porte son crédit, pas celui gardé en base (#478) | auto (contenu-e2e.js) |
| E4415 | L'Ionienne en base : la pastille « Le voyage a changé » laisse libres « Placer ici » et les boutons d'une fiche en cours de saisie (#440) | auto (contenu-e2e.js) |
| E4416 | L'Ionienne en base : une page Infos du code que la copie ne sait pas lire : l'appli s'ouvre quand même, avec son contenu (#440) | auto (contenu-e2e.js) |
| E5741 | Convertir le voyage : mêmes écrans avant et après (« Mes voyages », trajet lointain et choix de photos compris), pour le skipper et un équipier ; ce que lit une version d'avant n'a pas bougé (#574) | auto (contenu-e2e.js) |
| E5742 | Annuler la conversion : l'original revient tel quel ; un texte changé depuis est nommé avant ; un refus ne change rien (#574) | auto (contenu-e2e.js) |
| E5743 | Conversion coupée pendant l'envoi des photos, ou refusée : rien ne change, on recommence ; sans copie en base au départ, l'annulation rend le voyage de l'appli (#574) | auto (contenu-e2e.js) |
| E5744 | Copie convertie abîmée, panne au départ, téléphone plein, conversion annulée ailleurs, entrée retirée pendant qu'une photo arrive : jamais de page vide ni de rechargement sans fin, plus rien de gardé après un retrait (#574) | auto (contenu-e2e.js) |
| E5745 | Retour à une version d'avant : elle garde sa dernière copie et s'ouvre comme avant (#574 ; `AVANT=<recette 3.12 construite>`, sinon sauté) | auto (contenu-e2e.js) |
| E3511 | Second voyage : badges, sac et propositions : à part dans l'autre voyage, retrouvés en revenant, les anciennes notes intactes (#351) | auto (second-e2e.js) |
| E3512 | Second voyage : mise à jour en ouvrant d'abord un autre voyage : les anciens badges restent à l'Ionienne (#351) | auto (second-e2e.js) |
| E4421 | Second voyage : le skipper prépare un voyage : refus expliqués, port trouvé, un seul voyage créé, ouvert depuis la liste (#441) | auto (second-e2e.js) |
| E4422 | Second voyage : création coupée : elle se reprend avec la même clé ; sans réseau, rien n'est commencé ; un équipier n'a pas le bouton (#441) | auto (second-e2e.js) |
| E4423 | Second voyage : téléphone neuf, un seul toucher : le second voyage s'ouvre, sans une donnée de l'Ionienne ; base muette ensuite, la copie du téléphone (#441) | auto (second-e2e.js) |
| E4424 | Second voyage : aller et retour : mon prénom, mes votes et mes badges de l'Ionienne m'attendent ; la fenêtre garde son voyage (#441) | auto (second-e2e.js) |
| E4425 | Second voyage : version d'avant (2.27.15) encore sur un téléphone : le lien du second voyage ouvre l'Ionienne et n'écrit rien (#441) | auto (second-e2e.js) |
| E4426 | Second voyage : visiteur du second voyage : lecture seule, sans donnée de l'Ionienne ; l'icône ramène l'équipier chez lui ; lien coupé, plus rien (#441) | auto (second-e2e.js) |
| E4427 | Second voyage : lien collé, dans les deux sens ; liens partagés du second voyage ; lien faux : écran d'attente (#441) | auto (second-e2e.js) |
| E4428 | Second voyage : « Mes voyages » : deux voyages dans la liste et sur la carte ; retirer du téléphone ; petit écran (#441) | auto (second-e2e.js) |
| E4429 | Second voyage : voyage retiré puis rejoint dans la même fenêtre : il se rouvre ; rien de lui ne restait sur le téléphone (#441) | auto (second-e2e.js) |
| E4430 | Un vieux lien d'essai (« &v3=1 » ou « &v3=0 ») ouvre le bon voyage, comme un lien d'aujourd'hui (#461) | auto (second-e2e.js) |
| E4432 | Importer un voyage à venir : aperçu, création coupée puis reprise, programme dans le voyage, trajet loin « non calculé » ; un fichier passé reste un souvenir (#572) | auto (second-e2e.js) |
| E4611 | Mise à jour de la 2.27.15 à la 3.0 sur la page de l'équipage : badges, sac, votes et prénom restent à l'Ionienne, par son lien, par l'icône ou en ouvrant d'abord le lien d'un second voyage (#461) | auto (second-e2e.js) |
| E4431 | Second voyage : base dans la zone de l'Ionienne : la carte détaillée reste proposée ; ailleurs non ; petit écran : l'accueil donne les dates (#441) | auto (second-e2e.js) |
| E6400 | Voyage hors des zones préparées : vraie carte en ligne, dessin hors ligne ou en panne ; rien de demandé depuis l'accueil ni pour l'Ionienne (#640) | auto (second-e2e.js) |
| E4071 | En historique : le skipper prépare, voit qui perd l'accès, confirme : l'accueil change, la croisière se relit, rien n'est modifié en base (#407) | auto (histoire-e2e.js) |
| E4072 | En historique : en historique, le skipper ne modifie plus rien par erreur ; rouvrir rend tout ; repasser retombe sur la même copie (#407) | auto (histoire-e2e.js) |
| E4073 | En historique : équipier, simple code skipper : pas de bouton ; hors ligne ou base muette : refus expliqué, rien de changé, puis ça reprend (#407) | auto (histoire-e2e.js) |
| E4074 | En historique : une photo qui n'entre pas : arrêt avant la marque, dite, « Continuer quand même » ; double toucher : un seul passage (#407) | auto (histoire-e2e.js) |
| E4075 | En historique : la marque arrive : l'équipier voit l'écran fermé, sans rien de la croisière, même hors ligne ; annulée, tout revient (#407) | auto (histoire-e2e.js) |
| E4076 | En historique : un ajout refusé par le passage est montré, texte et photo ; il survit à la fermeture, à l'annulation, et s'efface à la demande (#407) | auto (histoire-e2e.js) |
| E4077 | En historique : ajout accepté : la note du téléphone s'efface toute seule ; panne ou silence de la base : ni fermé, ni effacé (#407) | auto (histoire-e2e.js) |
| E4078 | En historique : « Mes voyages » : la croisière rangée quitte « À venir » ; « retour » d'Android remonte écran par écran (#407) | auto (histoire-e2e.js) |
| E4079 | En historique : petit écran : l'écran fermé tient en largeur, sans bouton mort ; chez le skipper, « lecture seule » se voit (#407) | auto (histoire-e2e.js) |
| E4080 | En historique : un manque apparu après la fermeture est dit ; un accord ne vaut que pour le manque montré ; réponse perdue : l'appli dit qu'elle ne sait pas (#407) | auto (histoire-e2e.js) |
| E4081 | En historique : « Je m'en occupe », vote et photos d'un brouillon : rendus aussi quand la croisière est fermée (#407) | auto (histoire-e2e.js) |
| E4082 | En historique : deux fenêtres chez l'équipier : la seconde se ferme avec la première, et se rouvre avec elle (#407) | auto (histoire-e2e.js) |
| E4083 | En historique : skipper, 3.0 éteinte : « Gérer l'historique » reste dans le menu ; un souvenir ou une question tapés en lecture seule ne sont pas perdus (#407) | auto (histoire-e2e.js) |
| E4084 | En historique : textes changés sur un autre appareil : la copie s'arrête et demande de rouvrir ; fb.js d'avant : la croisière marche (#407) | auto (histoire-e2e.js) |
| E4085 | Croisière rangée : le menu du skipper ne garde que ce qui sert ; aucune méthode de l'appli n'écrit ; rouverte, tout le menu revient (#462) | auto (histoire-e2e.js) |
| E4086 | Rouvrir la croisière ne remontre pas une photo retirée de la copie : demande à trancher d'abord ; effacée, elle quitte aussi le carnet, après accord, copie fermée pendant la question ; refus : rien ne bouge, la copie se rouvre (relecture de la 3.0.0) | auto (histoire-e2e.js) |
| E4087 | Écrit dans la croisière sans réseau, refusé pendant qu'un autre voyage est ouvert : gardé, puis montré une fois la croisière rouverte (relecture de la 3.0.0) | auto (histoire-e2e.js) |
| E423 | Écrit sans réseau, appli fermée, refusé après la réouverture : dit une fois ; accepté : rien ; base illisible : on garde (#423) | auto (histoire-e2e.js) |
| L1 | Lot « lire » sur émulateur (`lire-emu.mjs`), moteur d'import et de lecture avec les vraies règles : import complet du voyage inventé, mêmes documents que la base en mémoire des essais d'écran | auto (émulateur) |
| L2 | Lot « lire » sur émulateur (`lire-emu.mjs`), moteur d'import et de lecture avec les vraies règles : qui lit quoi : non désigné, anonyme, désigné (photos ouvertes et non cachées seulement, aucune écriture), rien pendant un import inachevé | auto (émulateur) |
| L3 | Lot « lire » sur émulateur (`lire-emu.mjs`), moteur d'import et de lecture avec les vraies règles : import coupé après chaque écriture puis repris : jamais « complet » avant la fin, même résultat qu'un import d'une traite | auto (émulateur) |
| L4 | Lot « lire » sur émulateur (`lire-emu.mjs`), moteur d'import et de lecture avec les vraies règles : relance sur un voyage complet : avertissement, droits gardés, photo disparue du fichier retirée | auto (émulateur) |
| L5 | Lot « lire » sur émulateur (`lire-emu.mjs`), moteur d'import et de lecture avec les vraies règles : effacement coupé puis repris : fiche « retirée », dossiers vidés, accès retirés, plus rien pour personne | auto (émulateur) |
| S12 | Recette, sur le téléphone de François : importer un vrai voyage préparé (fichier unique), écran allumé jusqu'au bilan ; fond de carte détaillé affiché avec du réseau | main |
| G1 | Lot « partager et garder » (`partager-emu.mjs`), chaque scénario sur la vraie base d'essai avec les vraies règles et sur la base en mémoire : cacher, annuler, décider : signé et daté par le serveur, dix minutes, « a changé » n'écrit rien (#401, #402, #403) | auto (émulateur) |
| G2 | Lot « partager et garder » (`partager-emu.mjs`), chaque scénario sur la vraie base d'essai avec les vraies règles et sur la base en mémoire : suivre en direct : photo cachée, accès retiré, arrêt (#401, #402, #403) | auto (émulateur) |
| G3 | Lot « partager et garder » (`partager-emu.mjs`), chaque scénario sur la vraie base d'essai avec les vraies règles et sur la base en mémoire : accès : tous les accès donnés, les miens, désigner, retirer (#401, #402, #403) | auto (émulateur) |
| G4 | Lot « partager et garder » (`partager-emu.mjs`), chaque scénario sur la vraie base d'essai avec les vraies règles et sur la base en mémoire : silence et session absente : jamais une liste vide à la place d'une panne (#401, #402, #403) | auto (émulateur) |
| G5 | Lot « partager et garder » (`partager-emu.mjs`), chaque scénario sur la vraie base d'essai avec les vraies règles et sur la base en mémoire : restauration après un retrait : la photo effacée ne revient pas (#401, #402, #403) | auto (émulateur) |
| G6 | Lot « partager et garder » (`partager-emu.mjs`), chaque scénario sur la vraie base d'essai avec les vraies règles et sur la base en mémoire : sans invitation : la connexion des voyages s'ouvre seule (#401, #402, #403) | auto (émulateur) |
| C1 | Lot « corriger et ajouter » (`corriger-emu.mjs`), vraies règles et base en mémoire : refus : photo fermée, écriture d'un jour, ajout d'une autre personne, identifiant usurpé, personne non désignée (#404, #405, #406) | auto (émulateur) |
| C2 | Lot « corriger et ajouter » (`corriger-emu.mjs`), vraies règles et base en mémoire : ajouter, cacher, annuler, retirer ; un numéro retiré ne se reprend pas (#406) | auto (émulateur) |
| C3 | Lot « corriger et ajouter » (`corriger-emu.mjs`), vraies règles et base en mémoire : version changée entre-temps : rien n'est écrit (#405) | auto (émulateur) |
| C4 | Lot « corriger et ajouter » (`corriger-emu.mjs`), vraies règles et base en mémoire : une restauration ne ramène pas un ajout retiré et ne rouvre pas un ajout caché (#406) | auto (émulateur) |
| K1 | L'Ionienne en base (`contenu-emu.mjs`), vraies règles : le skipper copie, change une fiche avec son geste à défaire, range une photo ; la base rend le contenu à l'identique (#440) | auto (émulateur) |
| K2 | L'Ionienne en base (`contenu-emu.mjs`), vraies règles : équipier et inconnu refusés sur `contenu`, photos et gestes : écrire, changer, supprimer, en lot (#440) | auto (émulateur) |
| K3 | L'Ionienne en base (`contenu-emu.mjs`), vraies règles : deux skippers en même temps : deux textes différents restent, le même texte est signalé (#440) | auto (émulateur) |
| K4 | L'Ionienne en base (`contenu-emu.mjs`), vraies règles : vitrine avec le contenu, lue sans invitation, pas modifiable par un équipier (#440) | auto (émulateur) |
| V1 | Conversion (`conversion-emu.mjs`), vraies règles : les règles d'avant sont reconnues avant la première photo (#574) | auto (émulateur) |
| V2 | Conversion, vraies règles : photos relues, contenu et original écrits ensemble, conversion double refusée, annulation à l'identique (#574) | auto (émulateur) |
| V3 | Conversion, vraies règles : l'équipage lit les photos, le skipper seul écrit, JPEG seulement, taille bornée (#574) | auto (émulateur) |
| V4 | Droit de créer un voyage (`createurs/`) : accepté, refusé, jamais listé ni pris pour un autre, valable depuis un second voyage (#574) | auto (émulateur) |
| V5 | Photos du lien des proches : lues par qui est entré, coupées avec le lien (#574) | auto (émulateur) |
| V6 | Voyage converti passé en historique : photos fermées à l'équipage (#574) | auto (émulateur) |
| N1 | Second voyage (`second-emu.mjs`), vraies règles, clé de la vraie appli puis de recette : le skipper le crée sans recoller les règles ; déclaration, code, appareil, propriétaire, contenu relu bon ; sans Google ou sans être skipper de l'Ionienne, refusé (#441) | auto (émulateur) |
| N2 | Second voyage (`second-emu.mjs`), vraies règles, clé de la vraie appli puis de recette : coupé après chacune des cinq étapes, la reprise finit ; un programme déjà écrit reste (#441) | auto (émulateur) |
| N3 | Second voyage (`second-emu.mjs`), vraies règles, clé de la vraie appli puis de recette : deux appels à la fois : un seul voyage, complet (#441) | auto (émulateur) |
| N4 | Second voyage (`second-emu.mjs`), vraies règles, clé de la vraie appli puis de recette : avec le lien, un équipier lit et vote, n'écrit ni contenu, ni programme, ni rôle ; le code seul ne donne pas l'écriture ; vitrine lue sans invitation (#441) | auto (émulateur) |
| N5 | Second voyage (`second-emu.mjs`), vraies règles, clé de la vraie appli puis de recette : ni équipier ni inconnu ne déclare, ne liste, ne retire ; voyage pris par un autre : arrêt ; rien d'écrit chez l'Ionienne (#441) | auto (émulateur) |
| H1 | En historique (`histoire-emu.mjs`), vraies règles, clé de la vraie appli puis de recette : refus : sans Google, sans propriété, simple code, propriétaire de la seule recette, équipier, inconnu, hors ligne ; aucune marque (#407) | auto (émulateur) |
| H2 | En historique (`histoire-emu.mjs`), vraies règles, clé de la vraie appli puis de recette : passage : croisière identique élément par élément, vitrine coupée, suivi en direct, deuxième toucher sans effet (#407) | auto (émulateur) |
| H3 | En historique (`histoire-emu.mjs`), vraies règles, clé de la vraie appli puis de recette : ensuite : équipier, nouveau téléphone et inconnu ne lisent, n'écrivent ni n'annulent ; le code skipper ne rouvre rien ; la vitrine ne se refait pas ; le propriétaire relit (#407) | auto (émulateur) |
| H4 | En historique (`histoire-emu.mjs`), vraies règles, clé de la vraie appli puis de recette : coupé après chaque étape : l'équipage écrit encore, la reprise finit (#407) | auto (émulateur) |
| H5 | En historique (`histoire-emu.mjs`), vraies règles, clé de la vraie appli puis de recette : deux gestes à la fois : une seule marque, une seule annulation (#407) | auto (émulateur) |
| H6 | En historique (`histoire-emu.mjs`), vraies règles, clé de la vraie appli puis de recette : annuler : tout revient, l'équipier écrit, la vitrine reste coupée (#407) | auto (émulateur) |
| H7 | En historique (`histoire-emu.mjs`), vraies règles, clé de la vraie appli puis de recette : recette : la vraie croisière et sa marque intactes ; la connexion de recette refuse la vraie clé (#407) | auto (émulateur) |
| H8 | En historique (`histoire-emu.mjs`), vraies règles, clé de la vraie appli puis de recette : base perdue puis remise, marque d'abord : l'équipage reste dehors pendant la remise, puis l'annulation marche (#407) | auto (émulateur) |
| H9 | En historique (`histoire-emu.mjs`), vraies règles, clé de la vraie appli : base entière perdue, puis remise par les vrais outils de sauvegarde (croisière, voyage passé, marque) ; l'équipier ne lit rien pendant ni après ; le propriétaire rouvre sans code (#462) | auto (émulateur) |
| H10 | En historique (`histoire-emu.mjs`), vraies règles : croisière rangée, le propriétaire ôte du carnet une photo effacée de la copie, et rien d'autre ; la marque d'un autre voyage du téléphone se lit avec sa clé (relecture de la 3.0.0) | auto (émulateur) |
| E4880 | Bateau (#488) : ajouté par le skipper après aperçu, photos sans position, en grand puis « retour » ; gardé à la relance du voyage ; remplacé, puis retiré | auto (voyages-e2e.js) |
| E4881 | Bateau : envoi coupé puis abandonné sans réseau ; les images parties sont retirées au retour sur la page (#488) | auto (voyages-e2e.js) |

## Démo à partager

| Id | Vérifie | Type |
|---|---|---|
| U345 | La page de démo n'a ni base ni manifeste, est cachée des moteurs, isole la mémoire avant tout script ; rien d'elle dans la vraie appli (#345) | unit |
| U3450 | Photos de la démo : copies réduites et nettes (1 200 px au plus), sans lieu ni appareil cachés (#345) | unit |
| U3451 | La copie hors ligne ne prend jamais la démo (#345) | unit |
| E392 | Nouveau dans l'appli : rien la première fois, trois lignes une seule fois, OK, croix, retour, Échap et « Voir le détail » (#392) | auto |
| E3920 | Nouveau dans l'appli : rien par-dessus une autre fenêtre ou après un toucher, rien pour le visiteur (#392) | auto |
| E393 | Journal regroupé : replié, déroulé, refermé, liste à plat sans groupes, 320×568 (#393) | auto |
| E345 | Démo : entrée « Mes voyages », visite en équipier sans rechargement, mémoire du téléphone intacte, aucune base jointe, ni bateau loué ni prix réel (#345) | auto |
| E413 | Démo à 320 px : la languette ne recouvre aucun bouton de la carte, en équipier et en skipper, de 420 à 640 px de haut (#413) | auto |
| E4130 | Démo sans réseau : « Voyages », « Terminer » et le choix d'un voyage laissent sur place avec un message, puis remarchent (#413) | auto |
| E3450 | Démo : en skipper, puis Naples avec sa carte et son carnet (#345) | auto |

## Lien visiteur

| Id | Vérifie | Type |
|---|---|---|
| V1 | Prénom demandé, bonjour fixe, rien d'écrit dans l'équipage, pas de « Préparer ensemble », prénom retenu | auto |
| V2 | Vitrine réelle : le lien publié par le skipper montre le programme à jour | main |

## Sauvegarde

Lancé sur un faux Firebase (émulateur Firestore et Auth, vraies règles `firestore.rules`) : `npm run test:backup`.

| Id | Vérifie | Type |
|---|---|---|
| B7 | Restauration et lien visiteur (#274) : un lien coupé le reste, le lien du jour ne change pas, base perdue il revient coupé et ses vues en ligne sont supprimées (pas celles d'un autre voyage), rien de tel quand on restaure un autre dossier | émulateur |
| B8 | Répétition avec un lien actif dans la copie : passe, et échoue si la base relue a un lien ouvert ; base vide acceptée seulement avec l'option | émulateur |
| B1 | Sauvegarde par compte de service (tous les voyages, recette ignorée), journal sans prénom ni clé ni contenu, restauration de la caisse seule puis des annonces, base vide qui fait échouer au lieu de produire une copie vide | émulateur |
| U110 | Mesure d'usage : une semaine porte la date de son lundi (UTC), dimanche soir et fin d'année compris | unit |
| U111 | Mesure d'usage : nombre de personnes par geste, skipper à part, 👍 posé d'office et votes retirés non comptés, aucun nom | unit |
| U112 | Mesure d'usage : repère de voyage court et stable, sans rapport visible avec la clé | unit |
| U245 | Double toucher : même bouton ou même endroit ignoré une demi-seconde, pas un autre (#245) | unit |
| B6 | Totaux d'usage sur émulateur (dans `backup-emu.mjs`) : ni clé, ni prénom, ni titre ; recette ignorée ; deux voyages séparés ; un relevé déjà fait ne change plus ; semaines closes seulement ; fichier abîmé laissé tel quel | auto (émulateur) |
| B9 | Rôle skipper sur émulateur (dans `backup-emu.mjs`) : gardé par la copie sans identifiant au journal, remis par la restauration complète, jamais écrasé ; par parties, autre projet, copie ancienne et fiche illisible dits au journal ; répétition qui compare (#308) | auto (émulateur) |
| B10 | Voyages passés sur émulateur (dans `backup-emu.mjs`) : aucun voyage = copie comme avant ; un seul voyage remis, les autres et la croisière intacts ; accès jamais redonné, photo retirée jamais revenue, même marquée dans la copie ; 25 grosses photos ; dates rendues ; second fichier impossible à écrire ; copie ancienne, fichier coupé, repère inconnu et autre projet sans effet ; base perdue ; dates gardées ; journal sans titre, lieu, adresse ni identifiant ; répétition qui compare et refuse un accès (#408) | auto (émulateur) |
| B11 | Un seul voyage à venir restauré sur émulateur (dans `backup-emu.mjs`) : l'autre et sa déclaration ne bougent pas ; repère inconnu ou vide : rien d'écrit ; ni clé ni prénom au journal (#441) | auto (émulateur) |
| U328 | Tableau d'usage (#238) : sert, peu, jamais, plus tard ; en hausse ou en baisse seulement pour 2 de plus | unit |
| U329 | Tableau : sans recul ni compte skipper aucun verdict, « pas mesuré » jamais 0, gestes récents comparés à `v2` | unit |
| U330 | Tableau, jeu : séries et questions des listes du code seulement, ratées dès 3 réponses ; anciens relevés « pas mesuré » | unit |
| U331 | Page du tableau : rien d'extérieur, textes échappés, aucun pourcentage, repère inconnu refusé, jamais écrite dans le dépôt | unit |
| U3840 | Un resto n'affiche aucun champ de rando, sans rien effacer de la fiche (#384) | unit |
| U332 | Relevé : badges des listes du code, réponses ratées à partir de 3 seulement | unit |
| U333 | Page : revenus non mesurés en gris, semaines vides hors du recul, fonction de saison utilisée jugée, mêmes épreuves que l'appli, tout geste rangé | unit |
| U2380 | Semaines à lire : closes seulement, 26 au plus (#238) | unit |
| U2381 | Semaine pas reçue jamais comptée zéro ; rien avant la première fiche (#238) | unit |
| U2382 | Totaux de l'équipe : le téléphone trouve les mêmes chiffres que le robot (#238) | unit |
| U2383 | Instantané gardé : entiers seulement, ni réponses ratées ni texte, 26 semaines au plus (#238) | unit |
| U392 | Nouveautés : rien la première fois ni sur une valeur abîmée, puis une fois par groupe plus récent (#392) | unit |
| U393 | Journal regroupé : chaque version dans un groupe et un seul (#393) | unit |
| U3931 | Journal regroupé : mention de recette par groupe (#393) | unit |
| U3932 | Fichier des groupes : ordre, titre, une à trois lignes, aucun groupe vide (#393) | unit |
| U4490 | Famille d'une idée : le type d'escale passe avant le genre (#449) | unit |
| U2384 | Exemple de recette : cinq semaines closes, gestes connus (#238) | unit |
| U2130 | Nuit passée : finie à 8 h le lendemain, heure du voyage (#213) | unit |
| B2 | Premier vrai passage dans le dépôt privé : release créée, journal lisible, purge | main |

## Recette

| Id | Vérifie | Type |
|---|---|---|
| R1 | Recette : bandeau orange, titre « Recette », icône orange « RECETTE », ne voit ni la clé ni l'équipage de la production, localStorage préfixé `rec:`, service worker et caches séparés dans les deux sens ; sans lien, voyage d'essai et bouton Google ; le journal signale ce qui n'est pas encore en production ; données d'essai : présentes en recette, absentes des fichiers de la vraie appli, « Remplir » puis « Retirer » sans reste ni perte des saisies | auto |
| R3 | Page des règles : trouve seule les voyages du téléphone, ne montre aucune clé, n'appelle rien, refuse la copie sans la vraie appli, lien collé dans une phrase, dernier lien ouvert = un essai, retour arrière | auto |
| R2 | Recette sur le téléphone : ouverture de `…/croisiere-ionienne-recette/`, installation à côté de l'appli de l'équipage | main |

## Technique

| Id | Vérifie | Type |
|---|---|---|
| X5 | Journal des versions : « Fermer » reste en haut, mise à jour réservée au skipper | auto |
| X1 | Toucher la version : journal des versions (sans mention de recette en production), puis journal technique | auto |
| X2 | Hors ligne après une première visite : accueil et programme s'affichent | auto |
| X3 | Aucun débordement horizontal à 360, 390, 820 et 1280 px de large | auto |
| X4 | Aucune requête externe non prévue pendant les tests | auto |
| X9 | Mise à jour : après un push, la nouvelle version arrive à la réouverture, ou avec « Forcer la mise à jour » | main |
| X6 | Appli installée sur Android : icône, ouverture plein écran, invitation conservée | main |
| X7 | « Forcer la mise à jour » ne supprime que les copies hors ligne de cette appli (la recette et les polices restent) | auto |
| X8 | « Forcer la mise à jour » avec l'appli ouverte deux fois : la copie hors ligne reste complète | auto |
| X10 | Mise à jour : seuls les fichiers changés, manquants ou abîmés sont redemandés, une photo retirée n'est pas gardée, recette et polices intactes ; accueil, programme et photos sans réseau ensuite (#161) | auto |
| X11 | Mise à jour coupée, ou fichier au contenu inattendu : l'ancienne copie s'ouvre, puis la mise à jour reprend sans redemander ce qui est reçu (#161) | auto |
| X12 | « Forcer la mise à jour » redemande tout, même pendant une installation, sans remplacer une bonne copie par une mauvaise (#161) | auto |
| X290 | Journal technique : une mise à jour automatique ratée est écrite avec sa raison, une réussie non ; recherche impossible écrite une fois (#290) | auto |

## Historique

| Date | Version | Résultat |
|---|---|---|
| 23/12/2026 | v1.12.4 | 30 tests auto sur 30 passent. Corrigé pendant la campagne : photos figées avec « réduire les animations » (v1.12.3), crédit photo par-dessus les boutons de l'accueil sur petit écran (v1.12.4). |
| 23/12/2026 | v1.12.5 | Ajout du contrôle automatique de la doc (`check_docs.py`, hook avant push, GitHub Actions). Pas de changement de l'appli. |
| 23/12/2026 | v1.12.6 | Méthode : plans d'évolution dans `_source/plans/`, exigés par le contrôle à chaque nouvelle version mineure. Pas de changement de l'appli. |
| 23/12/2026 | v1.12.7 | Fonctions pures isolées dans `core.js`, 15 tests unitaires ajoutés (15/15), code commenté. 30 tests auto sur 30 passent après le déplacement. |
| 23/12/2026 | v1.13.0 | Recette et livraison : 16 tests unitaires et 31 tests auto (R1 ajouté) au vert. |
| 23/12/2026 | v1.13.1 | Icône de la recette orange avec « RECETTE » (R1 complété). |
| 23/12/2026 | v1.14.0 | Sauvegarde : 20 tests unitaires, B1 sur émulateur, 31 tests auto au vert. |
| 23/12/2026 | v1.15.0 | Connexion Google du skipper : 21 tests unitaires, B1 et B3 sur émulateur, 33 tests auto. Recette dans son propre dépôt. |
| 23/12/2026 | v1.15.1 | Confirmation avant d'enregistrer le skipper Google ; scénarios ajoutés : 22 tests unitaires, 38 tests auto, B1 et B3 sur émulateur. |
| 23/12/2026 | v1.14.1 | Sauvegarde par compte de service : 21 tests unitaires, B1 sur émulateur. |
| 23/12/2026 | v1.14.2 | Sauvegarde : publication corrigée (GH_REPO), ligne par voyage dans le journal ; 22 tests unitaires, B1. |
| 23/12/2026 | v1.14.3 | Règle particulière sur un prénom retirée : tests unitaires et de bout en bout au vert. |
| 23/12/2026 | v1.15.2 | Recette réalignée sur la version en ligne (même bonjour pour tous, nouvelle chaîne). |
| 23/12/2026 | v1.16.0 | Journal des versions : 24 tests unitaires, tests de bout en bout et émulateur au vert. |
| 23/12/2026 | v1.17.0 | Audit : carte sur petit écran, vols et eau « à confirmer », « Forcer la mise à jour » limité à son appli, vitrines non listables, journées enregistrables (S10, S11) ; tests unitaires et de bout en bout, B1, B3 et B4 sur émulateur, version en ligne essayée avec les nouvelles règles. |
| 23/12/2026 | v1.18.0 | Position, urgences, mon sac, 👍, abri de la nuit, carnet : 28 tests unitaires, 44 tests auto, B1 et B3 sur émulateur ; vraie appli (1.14.3) essayée avec les nouvelles règles sur émulateur. |
| 23/12/2026 | v1.20.0 | Escales proposées et votes : 34 tests unitaires, toute la suite de bout en bout au vert (dont E16 à E18). Règles Firestore inchangées. |
| 23/12/2026 | v1.20.1 | Eau douce 600 L (confirmé par le skipper, I5 ajouté) : tests unitaires et de bout en bout au vert. |
| 23/12/2026 | v1.20.2 | Un seul bloc 👍 👎 : tests unitaires et toute la suite de bout en bout (dont E19). |
| 23/12/2026 | v1.20.2 | Bascule avec un compte Google déjà connu : rattachement du téléphone skipper (S10, B3 complété). |
| 23/12/2026 | v1.20.3 | Idée qui restait sur la carte : E20 (en échec avant la correction) et E1x. |
| 23/12/2026 | v1.20.3 | Copie hors ligne après « Forcer la mise à jour » (X8, en échec avant), traces du journal, correctif de connexion skipper ; toute la suite. |
| 23/12/2026 | v1.20.4 | Validées visibles sur la vue 7 jours : E21 (en échec avant), toute la suite. |
| 23/12/2026 | v1.20.4 | Mise en production : R1 ne suppose plus que la recette est en avance sur la production. |
| 23/12/2026 | v1.20.4 | Contrôles bloquants (chaîne, sans changement de l'appli) : controles-test.py. |
| 23/12/2026 | v1.20.4 | Écriture limitée aux voyages déclarés (règles, sans changement de l'appli) : unitaires, B1, B3, B4, B5, R3. Corrigé après relecture : ponctuation prise dans la clé, voyage précédent oublié. Versions 1.14.3, 1.20.4 et 1.23.0 essayées sur émulateur avec le texte sorti de la page : inscription, ajout, ajout hors ligne, vitrine visiteur, voyage inventé refusé. |
| 23/12/2026 | v1.21.0 | 4 onglets, carnet à lire, photos HEIF : tests unitaires et toute la suite de bout en bout (dont E23 à E25). |
| 23/12/2026 | v1.22.0 | Sécurité à bord, VHF, fiche du bateau, jeu : U35 à U37 et I6 à I8 ajoutés, toute la suite au vert. |
| 23/12/2026 | recette | Données d'essai (recette seulement) : U39 ajouté, R1 complété. |
| 23/12/2026 | v1.20.5 | Escale retenue puis supprimée : E26 et U38 (E26 en échec avant la correction) ; toute la suite. |
| 23/12/2026 | v1.22.1 | Correctif #40 repris dans la recette (E26, U38) ; toute la suite. |
| 23/12/2026 | v1.23.0 | Carnet modifiable et retour à l'écran d'origine : U40, E27 à E29 ; I1 (Infos en 4 onglets) et I8 (Brevet dans Préparer ensemble) adaptés ; toute la suite. |
| 23/12/2026 | v1.23.2 | Infos en 3 onglets : I1 adapté, E32 ; toute la suite. |
| 23/12/2026 | v1.23.1 | Caisse, nuit remplacée, ordre des escales : U41 à U44, E30, E31 ; E28 complété (pas de flash) ; toute la suite. |
| 24/12/2026 | v1.24.0 | Retrait de la caisse et de la liste de courses : E33 ; accueil, onglet Jeu et carnet dans À bord : E34, V1 complété, I1, I8, E15, E27, E29 adaptés ; U1 à U6, U22, U41, E4, E6, E12, E31 retirés avec la fonction ; E23 adapté ; toute la suite. |
| 24/12/2026 | v1.25.0 | Brevet du mousse : six rubriques et badges visibles : I9, I10, U48 à U50 ; I8 adapté (neuf badges) ; X5 (haut du journal des versions) ; toute la suite. |
| 24/12/2026 | v1.26.0 | Sprint itinéraire : U51 à U53, E35 à E42 ; toute la suite. |
| 24/12/2026 | v1.27.0 | Sprint 2 : U54 à U57, E43 à E48, I11, I12, R4, V1 complété ; contrôles bloquants renforcés (16 cas) ; suite complète. |
| 24/12/2026 | v1.27.1 | Autour d'un point : épingle visible et déplaçable, distances sur la carte, photos et descriptifs : U58, E49, E40 adapté (la liste s'ouvre par le bandeau) ; toute la suite. |
| 24/12/2026 | outillage (v1.27.1) | Barrière de recette et retours : `agentique-test.py` (10 cas) ; sauvegarde complétée (lecture des retours) ; tests unitaires. |
| 24/12/2026 | v1.27.2 | Épingle depuis la carte, genres, photos du coin : U59, E50 ; toute la suite. |
| 24/12/2026 | v1.28.0 | Grand quiz : Q1 à Q7, U60 à U64 ; E47 et U55 portent sur le classement qui remplace le compteur ; I8, I9, I10, E34 adaptés (badge à une erreur au plus, treize badges) ; règles : dossier quiz ; toute la suite. |
| 24/12/2026 | refonte (#66) | Filet avant la refonte : F1 à F4 (émulateur), F5 stable trois fois de suite et sensible à un titre changé. Aucun changement de l'appli. |
| 24/12/2026 | refonte (#70, #72) | Fonctions réécrites remplacées par des appels écrits ; aperçu remis en état (U68). Toute la suite (98 tests), F1 à F4 répétés 6 fois (attente de la fiche d'équipage ajoutée), F5. |
| 24/12/2026 | outillage (v1.28.0) | Garde-fou des envois joué par git (`.githooks/pre-push`) : 5 cas ajoutés à `agentique-test.py`, avec de vrais envois vers des dépôts jetables ; contrôles bloquants. |
| 24/12/2026 | outillage (v1.28.0) | Entrée dans main par demande de fusion : envoi sur `livraison` refusé (l'effacer reste possible), contrôle du workflow (`agentique-test.py`, 1 cas ajouté, 2 complétés). |
| 24/12/2026 | outillage (v1.28.0) | Mesures et répétitions : U90 à U92, B1 complété (copie identique acceptée, élément manquant refusé), `agentique-test.py` (2 cas ajoutés), premier essai des agents (`agents/ESSAIS.md`). |
| 24/12/2026 | v1.29.0 | Quiz, six thèmes de plus et familles : Q8, Q9, U65, U64 étendu ; I8 et I9 adaptés (dix-neuf badges) ; toute la suite. |
| 24/12/2026 | v2.0.0 | Refonte (#27 C, D1, E) : page identique pour les textes, puis 16 écrans identiques avant, au départ, pendant et après la croisière ; contrôle du contenu écrit en dur (20 essais des contrôles). |
| 24/12/2026 | v2.1.0 | « Un souci ? » et envoi des erreurs : U66, U67, E60 ; suite complète. |
| 24/12/2026 | outillage (v2.1.0) | CLAUDE.md rangé par sujet : contrôle de sa longueur et des règles non citées (`agentique-test.py`, 1 cas complété) ; aucune ligne perdue, comparaison ligne à ligne. |
| 24/12/2026 | outillage (v2.1.0) | Architecte et échanges entre agents : avis d'architecte exigé avant tout envoi (`agentique-test.py`, 2 cas ajoutés), nouveau cas `cas-echange.md` ; trois fiches réessayées, seules puis en échange (`agents/ESSAIS.md`). |
| 24/12/2026 | outillage (v2.1.0) | Audit complet : 63 tests unitaires, 101 parcours, B1, B3 à B5 et F1 à F4 au vert, sans changement de l'appli. `ecrans.js` ouvrait la météo au lieu des urgences : corrigé, 16 écrans identiques. Identifiants en double renumérotés (I13, P8, X9). |
| 24/12/2026 | outillage (v2.1.0) | Chaîne agentique documentée : carte contrôlée par `check_docs.py`, nouveautés pour l'équipage (`agentique-test.py`, 1 cas ajouté, 1 complété). |
| 24/12/2026 | outillage (v2.1.0) | Suites de l'audit de la chaîne : F3 et F4 échouaient par moments parce que le test touchait un bouton déjà remplacé (5 échecs sur 9 en local, puis 0 sur 46 une fois corrigé) ; accord exigé pour publier, bugs trouvés, attente de la recette (`agentique-test.py`, 3 cas ajoutés). |
| 25/12/2026 | v2.1.1 | Sprint 1, lot A : U93, U94, E61 à E64 (E63 échoue sans la correction) ; passage de la 2.1.0 installée à un fb.js neuf, essayé à la main dans un navigateur ; toute la suite. |
| 25/12/2026 | v2.2.0 | Sprint 1, lot B : U95 à U99, E65 à E69 (E68 : 8 s avant, 1 s après) ; toute la suite. |
| 25/12/2026 | v2.2.1 | Sprint 2 : U100 à U104, E70 à E81, F6, F7 ; toute la suite. |
| 25/12/2026 | outillage (v2.2.0) | Tickets qui avancent seuls (#180) : tickets cités, étapes après un envoi, une recette, une mise en production ou un retour arrière, recette sans numéro refusée, déclencheur du suivi (`agentique-test.py`, 41 cas au total) ; le choix du ticket suivant est essayé dans le dépôt privé (28 cas). |
| 25/12/2026 | v2.2.2 | Sprint 3, petits défauts : U105 à U107, E85 à E93 (E92 échoue sans la correction) ; toute la suite. |
| 25/12/2026 | outillage (v2.2.0) | Retours relevés toutes les deux heures et mis en tickets par GitHub (`agentique-test.py`, 1 cas ajouté). |
| 25/12/2026 | outillage (v2.2.0) | Mesure d'usage, étape 1 (#179) : totaux de l'existant, U110 à U112 et B6 ; agent `analytics` essayé sur des totaux inventés. |
| 25/12/2026 | v2.2.3 | « Retour » depuis la carte vers l'accueil (#198) : E94 (échoue sans la correction), E61 joué à bord ; toute la suite. |
| 25/12/2026 | v2.3.0 | Sprint écrans, quiz relu (30 s, séries port et virer), E70 retiré avec le #160 : U120 à U123, E100 à E109, B5 étendu aux notes ; toute la suite. |
| 25/12/2026 | v2.4.0 | Sprint 5 : photos en grand, type d'une idée, feuille de route (hors ligne comprise) : U140, U141, E130 à E132 ; toute la suite. I14 (impression et pincement sur téléphone) reste à faire à la main. |
| 25/12/2026 | v2.4.1 | Quiz « Arriver au port » : trois textes corrigés par le skipper ; U64, séries Q ; toute la suite sur GitHub. |
| 25/12/2026 | v2.5.0 | Mesure d'usage (#179) : U130 à U134, E110 à E114, F9, B7, B6 étendu ; toute la suite. |
| 25/12/2026 | v2.6.0 | Affichage Auto, Clair ou Sombre (#50) : E133 ; toute la suite. |
| 25/12/2026 | v2.6.1 | Ma place au quiz (#178) : U135, E134 ; E47, Q1 et Q8 suivent le nouveau texte ; toute la suite. |
| 25/12/2026 | v2.6.2 | Bouton de remarque et fenêtre (#177) : E150 ; E60, E61, E87, E107 ; toute la suite. |
| 25/12/2026 | v2.6.3 | Grand audit, partie 2 (#270, #271, #272) : U142, E151 à E153 (E151 et E152 échouent sans la correction) ; toute la suite. |
| 25/12/2026 | v2.6.4 | Badges qu'on voit gagner (#181) : U181, E181 ; I8, I9 et les séries Q suivent « Badge gagné » ; toute la suite. |
| 25/12/2026 | v2.6.5 | Mise à jour plus légère (#161) : U161, X10 à X12 (les trois X échouent avec l'ancien comportement) ; passage réel depuis la 2.6.2 et la 2.6.4 : 0,23 Mo au lieu de 3,8 ; toute la suite. |
| 25/12/2026 | outillage (v2.6.0) | Suites du grand audit (#269) : robots de la base sur la dernière étiquette de production, étape jouée sur un dépôt jetable (`agentique-test.py`, 2 cas ajoutés, 1 durci) ; fiches d’agents réessayées. |
| 25/12/2026 | v2.7.0 | « Voir comme mes proches » (#31) : U231, E231, F8, F10, règles sur émulateur ; toute la suite e2e sur la base 2.6.4, puis unitaires et parcours touchés après reprise de la 2.6.5. |
| 25/12/2026 | outillage (v2.6.4) | Flux tiré (#294, #287) : recette dépassée par une plus récente (`agentique-test.py`, 1 cas ajouté) ; min et max du robot essayés dans le dépôt privé. |
| 26/12/2026 | v2.22.0 | Carnet, restes des relectures (#328) : E3280 ; E3157 (houle gardée), R1 (lieux et livre de bord d'essai), U39 ; toute la suite. |
| 26/12/2026 | outillage (v2.7.0) | Restauration (#274) : U162, U163, B7, B8 ; B1 et B3 sur émulateur ; trois relectures. |
| 26/12/2026 | outillage (v2.7.0) | Vérification après mise en production (#286) : chaque fichier publié comparé au site, rejoué sur un site local dont un fichier est changé ou absent (`agentique-test.py`, 5 cas ajoutés) ; essai à blanc sur GitHub : 45 fichiers sur 45 identiques au site en ligne. |
| 25/12/2026 | outillage (v2.7.0) | Recette groupée (#306) : `agentique-test.py`, 7 cas ajoutés ; tests d'écran répartis sur 4 machines (`ecrans.yml`) ; deux chantiers jamais sur le même module, essayé dans le dépôt privé. |
| 26/12/2026 | outillage (v2.7.0) | X11 intermittent (#312) : rechargement au moment où un panneau s'ouvre seul, la page finissait blanche. Préparation commune des tests de mise à jour (`siteMaj`) : on attend ce panneau. 12 pages blanches sur 200 avant, 0 sur 177 après. |
| 25/12/2026 | v2.8.0 | Météo du jour dans le carnet (#35) : U190 à U193, E190 à E193, F11 ; U39 et R1 suivent la météo d'essai ; toute la suite. |
| 25/12/2026 | v2.8.1 | Accueil plus léger (#280) : U280 nouveau, U121 et E105 suivent (plus de vols) ; toute la suite. |
| 25/12/2026 | v2.8.2 | Météo ajoutée à la main préremplie (#35) : U194, E194 ; toute la suite. |
| 25/12/2026 | v2.8.3 | Plan du bateau entier (#111) : U1110 (échoue avec l'ancienne image) ; les 18 photos de l'annonce (#300) : E130. |
| 26/12/2026 | v2.8.4 | Accueil : boutons resserrés (#280) : E105 complété ; toute la suite. |
| 26/12/2026 | v2.8.5 | Boutons et noms de la carte sur petit téléphone (#253) : E232 ; toute la suite. |
| 26/12/2026 | v2.9.0 | Mesure d'usage (#276) : U177 à U179, E240, B7 étendu (33 noms, fiche pleine, nombre à virgule), U131, U133, U134, E110 à E113 et F9 suivent ; unitaires, règles, E11x, E240 et F9 en local, le reste par GitHub. |
| 26/12/2026 | v2.9.1 | Hors ligne : une fausse réponse « OK » ne remplace plus la copie (#288) : X288 (échoue avec l'ancien `sw.js`), U2880 ; toute la suite. |
| 26/12/2026 | v2.9.2 | Accueil en deux zones, boutons moins hauts (#280) : E105 mesure la zone touchable (44 points) et la place des deux zones ; toute la suite. |
| 26/12/2026 | v2.9.3 | Accueil sur téléphone couché et petit écran (#284) : E284, qui échoue sans la correction ; toute la suite. |
| 26/12/2026 | v2.9.6 | Carte sur écran très bas ou couché (#314) : E314 ; toute la suite. |
| 26/12/2026 | v2.9.4 | Météo du carnet, petits restes (#293) : E293 ; toute la suite. |
| 26/12/2026 | v2.9.5 | Météo du carnet, cas rares (#321) : E321, U321. |
| 26/12/2026 | v2.10.0 | Bas de journée en liste (#316) : E316, E3162, E3163, E3164, U3160, U3161 ; U33 suit (un samedi est gardé pour une simple idée, effacé pour une escale) ; toute la suite. |
| 26/12/2026 | v2.11.0 | Carnet, trouver et remplir (#315, #323) : U3150, U3151, U3230, E3150, E3151, E3152 ; E25, E63, E94 et E105 suivent le nouvel écran. |
| 26/12/2026 | v2.11.1 | « Urgences » sous une longue annonce (#305) : E305, qui échoue sans la correction ; toute la suite. |
| 26/12/2026 | v2.11.2 | Recherche d'un lieu depuis une journée (#327) : E327, U327 ; toute la suite. |
| 26/12/2026 | v2.11.3 | Une seule liste « Jour » sur la fiche d'un resto (#325) : E325, qui échoue sans la correction ; toute la suite. |
| 26/12/2026 | v2.12.0 | Carnet raconté, livraison 2 (#315) : E3153 à E3156, U3152 ; E15, E25, E27, E34, E191, E293, E3150 et R1 suivent les nouveaux écrans ; toute la suite. |
| 26/12/2026 | v2.13.0 | Badges par catégorie et super badges (#236) : U236, E236 ; Q8 compte la cinquième catégorie ; toute la suite. |
| 26/12/2026 | v2.13.1 | Annonce coupée (#322) : E322, qui échoue sans la correction ; mode démo (#131) : U1310, U1311 ; toute la suite. |
| 26/12/2026 | v2.20.0 | Carnet, position et livre de bord, livraison 4 (#315) : E3158, E3159, U3155, U3156 ; toute la suite. |
| 26/12/2026 | v2.14.0 | Carnet, météo complète, livraison 3 (#315) : E3157, U3153, U3154 ; E190 à E192 et E293 suivent (toutes les journées finies) ; toute la suite. |
| 26/12/2026 | v2.14.0 | Fiche Google Maps des lieux vérifiés (#234) : U3170, E100 complété ; tests unitaires et E100. |
| 26/12/2026 | v2.14.0 | Lien visiteur sans photos de l'équipage (#256) : U256, E256 ; toute la suite. |
| 26/12/2026 | v2.15.0 | Épingle au placement (#333) : E333 ajouté ; E104, E3163, E325 et les essais de placement touchent « Placer ici ». |
| 26/12/2026 | v2.16.0 | Repères à bord (#275) : U2750 à U2755, E2750 à E2753 ; E23 vérifie la place fixe des onglets et boutons ; U163 connaît `ext/modifs.js` ; toute la suite. |
| 26/12/2026 | v2.15.1 | Deux skippers (#159) : E159 ; « Un souci ? » (#129) : E129, U129 ; toute la suite. |
| 26/12/2026 | v2.16.1 | Accueil : ligne des milles et des nuits (#320) : E320, U320 ; A6, E88, E93 et E284 suivent la ligne ; toute la suite. |
| 26/12/2026 | v2.16.1 | Recherche d'idées et double toucher (#247, #245) : E247 (liste gardée, réseau lent et muet), E245, U245 |
| 26/12/2026 | v2.17.0 | « Passer en équipier » (#297) : U297, E297, F12 ; U (122), E231 et les parcours sur émulateur au vert. |
| 26/12/2026 | v2.17.1 | La sauvegarde garde le rôle skipper (#308) : U308, B9 (`npm run test:backup`, faux Firebase) ; tests unitaires et de sauvegarde. |
| 26/12/2026 | outillage (v2.17.1) | « Retour ouvert » : une publication sans la correction ne remet plus un ticket « En recette » (`agentique-test.py`, 1 cas). |
| 26/12/2026 | v2.18.0 | Carte détaillée par zone (#242) : E242, E2421, U2420 à U2422 ; toute la suite (188 sur 190 au premier passage), puis E232 et E314 corrigés et rejoués. |
| 26/12/2026 | v2.19.0 | Photos du bateau (#299) : U330, E2990 ; unitaires, E2990 et E130 en local, le reste par GitHub. |
| 26/12/2026 | v2.20.1 | Mise à jour ratée écrite au journal technique (#290) : X290 (échoue avec l'ancien code) ; toute la suite par GitHub à la recette. |
| 26/12/2026 | sans version | Page privée « Ce qui sert » (#238) : U328 à U333, B6 complété ; toute la suite unitaire. |
| 26/12/2026 | v2.21.0 | Traits hors de la terre (#349) : U349 (échoue avec les anciens tracés), U30 ; tests unitaires, toute la suite par GitHub à la recette. |
| 26/12/2026 | v2.20.2 | Carnet, repère du skipper (#340) : E340, qui échoue sans la correction ; toute la suite. |
| 26/12/2026 | v2.21.0 | Première ouverture (#346) : U346, E3461 à E3465 ; E1872, notes et quiz écrivent le prénom au lieu de le toucher ; toute la suite. |
| 26/12/2026 | v2.21.0 | « Urgences » et message sur téléphone couché (#329) : E329, qui échoue sans la correction ; accueil (E305, E322, E284) ; toute la suite par GitHub à la recette. |
| 26/12/2026 | v2.21.0 | Jours et fuseau du voyage lus par leur rôle (#73) : U170 ; toute la suite et comparaison des écrans avant et après. |
| 26/12/2026 | v2.22.0 | « Ce qui sert » dans l'appli (#238) : U2380 à U2384, E238, E2381, E2382, règles (lecture d'une semaine close) ; toute la suite unitaire. |
| 26/12/2026 | v2.21.0 | Mode d'essai : modifier une fiche absente échoue (#324) : E324, qui échoue sans la correction ; toute la suite. |
| 26/12/2026 | v2.24.0 | Démo à partager (#345) : U345, U3450, U3451, E345, E3450 ; toute la suite. |
| 26/12/2026 | v2.23.0 | Menu du skipper (#363) : E363, E238, E2381, E2382 (« Ce qui sert » ouvert depuis le menu) ; S1, S4, S8, S9, E72, E108, E231, E297 et F6, F7, F8, F10, F12 adaptés au déménagement des commandes. Unitaires (142) et toute la suite d'écran en local (huit échecs attendus, rejoués au vert après adaptation) ; émulateur par GitHub. |
| 26/12/2026 | v2.22.2 | Recherche d'idées, service muet ou en panne (#356) : E356 (échoue avec l'ancien code) ; E247, E3164, E327. |
| 26/12/2026 | v2.21.0 | Finitions des photos du bateau (#302) : U302, E302 ; E2990 suit (plus d'avertissement « en hauteur ») ; toute la suite par GitHub à la recette. |
| 26/12/2026 | v2.22.2 | Lien touchable dans « Le bon plan » (#336) : U3361, E3361 (échoue sans la correction) ; toute la suite par GitHub à la recette. |
| 26/12/2026 | v2.22.0 | Rubriques lisibles sur petit écran (#372) : E372, qui échoue sans la correction ; unitaires et E372 en local, toute la suite par GitHub à la recette. |
| 26/12/2026 | v2.23.0 | Fin d'épreuve et phrases sous le podium (#285) : U285, E285 ; unitaires, I8, Q, E181, E236, E178 et E153 en local, le reste par GitHub. |
| 26/12/2026 | v2.24.1 | Liste « Type » d'un resto sur toute la largeur (#331) : E331, qui échoue sans la correction ; E325. |
| 26/12/2026 | v2.23.1 | Double toucher et fenêtre du prénom (#357) : E3466, qui échouait avant. |
| 26/12/2026 | v2.27.6 | Second toucher et clavier (#381) : E3466 vérifie que le champ du prénom ne prend pas la main (échouait avant). |
| 26/12/2026 | v2.24.0 | Fin d'épreuve et phrases sous le podium (#285) : U285, E285 ; unitaires, I8, Q, E181, E236, E178 et E153 en local, le reste par GitHub. |
| 26/12/2026 | v2.24.0 | Fin d'épreuve et phrases sous le podium (#285) : U285, E285 ; unitaires, I8, Q, E181, E236, E178 et E153 en local, le reste par GitHub. |
| 26/12/2026 | v2.24.1 | Restes des photos du bateau (#361) : E3610, qui échoue sans la correction, et E3611 (essai qui manquait) ; E2990 vérifie le message d'envoi ; E2990, E302 et E130 en local, le reste par GitHub. |
| 26/12/2026 | v2.24.1 | Lien d'idée avec apostrophe (#380) : U380, E380 (échouent sans la correction) ; unitaires, E380 et E3361 en local, toute la suite par GitHub à la recette. |
| 26/12/2026 | v2.24.4 | Démo, fiches inventées (#345) : E345, E3450, unitaires en local ; toute la suite par GitHub à la recette. |
| 26/12/2026 | v2.24.2 | Bouton de retour du mode équipier sur petit écran (#358) : E358 (échouait avant), E297 ; toute la suite par GitHub à la recette. |
| 26/12/2026 | v2.24.3 | Routes calculées hors de la terre (#374), dont le premier trait d’une escale posée près d’une pointe : U374 et U3741, qui échouent sans la correction ; U30, U349 et tous les unitaires ; toute la suite par GitHub à la recette. |
| 26/12/2026 | v2.24.5 | Bouton « Carte » visible sur tout écran (#242) : E2423 ; E242, E2421, E2422, E232, E314, E333. |
| 26/12/2026 | v2.25.0 | Journal regroupé (#393) et « Nouveau dans l'appli » (#392) : U392, U393, U3931, U3932, E392, E3920, E393 ; X1, X5, R1 et unitaires en local ; toute la suite par GitHub à la recette. |
| 26/12/2026 | v2.25.1 | Démo, photos nettes et vraie carte (#345) : U3450 change (copies réduites de 1 200 px au plus, au lieu de vignettes de 240 px, à la demande de François), E3450 vérifie la carte des Ioniennes et de Naples. |
| 26/12/2026 | v2.25.2 | Accueil, pastilles sur une ligne (#412) : E412 nouveau ; le cas « deux rangées » sort d'E105. |
| 26/12/2026 | v2.26.0 | « Tout est gardé » (#394) : E394, E3941 ; A3, A4, A5, E305, E322 et E346 en local. Sauvegarde des futurs voyages (#408) : U408, U4081, U4082, B10 (`npm run test:backup`) ; toute la suite par GitHub à la recette. |
| 26/12/2026 | v2.27.0 | Barème du quiz (#410) : U410 ; U55, U60 à U62, U135, U181, U285, E47, E105, E134, E181, E285, Q1 à Q9 suivent le nouveau barème ; toute la suite. |
| 26/12/2026 | v2.27.0 | Barème du quiz (#410) : U410 ; U55, U60 à U62, U135, U181, U285, E47, E134, E181, E285, Q1 à Q9 suivent le nouveau barème ; toute la suite. |
| 26/12/2026 | v2.27.1 | Règles de la 3.0 et écran d'essai en recette (#32) : B31 à B38 (nouveaux, avec B3, B4, B5, B7 inchangés), U3201, U3202, F13 ; toute la suite émulateur (12 parcours) et les unitaires en local ; trois tours de relecture (testeur : 47 puis 140 attaques). Rien dans la vraie appli : page et `fb.js` identiques à la 2.27.0. |
| 26/12/2026 | v2.27.1 (3.0 en préparation) | Voyages passés, lot « lire » (#396, #397, #398, #400) : U3960 à U3973, U3980, U3981, U4000 (nouveaux) ; E3961 à E3966, E3971 à E3976, E3981, E3982, E4001 à E4003 (`voyages-e2e.js`, nouveaux) ; L1 à L5 (`lire-emu.mjs`, nouveaux) ; unitaires, lint et contrôles en local. Le fond de carte détaillé et l'import sur un vrai téléphone restent à la main (S12). |
| 26/12/2026 | v2.27.1 (3.0 en préparation) | Lot « lire », après relecture par architecte, securite et testeur : U3974, U3975, E3967 (nouveaux), L4 complété (lecture en panne, relance coupée, champ ôté, vols réservés) ; 194 unitaires, 18 essais d'écran et L1 à L5 au vert en local. |
| 26/12/2026 | v2.27.1 | Équipier retiré plus compté (#370) : U370, E370 ; unitaires et E370 en local, toute la suite par GitHub à la recette. |
| 26/12/2026 | v2.27.2 | Règles de la 3.0 et écran d'essai en recette (#32) : B31 à B38 (nouveaux, avec B3, B4, B5, B7 inchangés), U3201, U3202, F13 ; toute la suite émulateur (12 parcours) et les unitaires en local ; trois tours de relecture (testeur : 47 puis 140 attaques). Rien dans la vraie appli : page et `fb.js` identiques à la 2.27.0. |
| 26/12/2026 | v2.27.3 | Retrait de « Tout est gardé » (#394, demande de François) : E394 et E3941 partent avec lui, A4 vérifie son absence ; #408 et #410 gardés ; toute la suite par GitHub. |
| 26/12/2026 | v2.27.4 | Carnet, correction gardée au rechargement (#368) : U3680, E3680 ; E24, E27, E315x et toute la suite carnet. |
| 26/12/2026 | v2.27.5 | Suppression en attente annoncée (#186) : U186, E186, F14 ; toute la suite. |
| 26/12/2026 | v2.27.7 | Correction du skipper refusée après coup (#367) : U3670, E3670 ; E46, E3680 et la suite carnet. |
| 26/12/2026 | v2.27.8 | « Une remarque » garde tous les messages non acceptés (#348) : U348, E348, E129, E60 ; unitaires et remarques en local, toute la suite par GitHub à la recette. |
| 26/12/2026 | v2.27.9 | Accès par personne aux voyages passés, en recette (#395) : U3951, F16, B39 (A1 à A9) nouveaux ; unitaires, B39 et F16 en local, toute la suite par GitHub à la recette. Rien dans la vraie appli : `fb.js` identique. |
| 26/12/2026 | v2.27.9 (3.0 en préparation) | Lot « lire » branché au vrai accès à la base (#395) : F15 (nouveau), L1 à L5 joués avec `fb/voyages.js` ; échelle de météo 1 à 4 (U3975) ; import à blanc des 12 voyages préparés, hors dépôt : 97 jours, 190 étapes, 110 lieux, 162 photos, 1 833 milles, aucun refus (#399). |
| 26/12/2026 | v2.27.9 (3.0 en préparation) | Lot « lire », seconde relecture de securite : U3976, E3968 (nouveaux) ; fichier rechoisi après une pause repris sans aperçu seulement si c'est le même voyage ; 197 unitaires, 19 essais d'écran |
| 26/12/2026 | v2.27.10 (3.0 en préparation) | Lot « partager et garder » (#401, #402, #403) : U4010, U4020, U4030, E4011 à E4019, E4021 à E4028, E4031 à E4044, G1 à G6, F17 (nouveaux) ; B31 à B38 rejoués après la précision de la règle d'annulation. Rien dans la vraie appli : `index.html`, `fb.js` et `sw.js` identiques. |
| 26/12/2026 | v2.27.10 (3.0 en préparation) | Relectures du lot réuni : E4045 à E4048 (nouveaux), E4028, F16, U3951 et B33, B35, B36 complétés ; 204 unitaires, 53 essais d'écran 3.0 et suites de l'émulateur en local, toute la suite par GitHub à la recette. |
| 26/12/2026 | v2.27.11 | Dates du voyage relues à chaque appel (#435) : U435, E435 (nouveaux, E435 échoue sur la 2.27.9) ; toute la suite ; écrans comparés à la 2.27.9 en équipier et en skipper, avant, à bord et après (96 vues) : seul l'ordre de dessin des noms de la carte varie, comme de la 2.27.9 à elle-même. |
| 26/12/2026 | v2.27.10 (3.0 en préparation) | Lot « corriger et ajouter » (#404, #405, #406) : U4040, U4050 à U4055, U4060, E4049, E4051, E4061, C1 à C4 (nouveaux) ; deux tours de relecture (testeur, sécurité). Pas en recette, rien dans la vraie appli. |
| 26/12/2026 | v2.27.12 | Voyage sur deux mois, avec ou sans option longue (#448) : U448, E448, E4481 (nouveaux) ; U193, U3150, U3152, U170, U435, E435 lisent la nouvelle forme, mêmes valeurs attendues ; toute la suite ; écrans comparés à la 2.27.11, cinq écrans de plus (premier et dernier jour, option longue, légende), trois fuseaux. |
| 26/12/2026 | v2.27.13 (3.0 en préparation) | « Corriger et ajouter » (#404, #405, #406) réuni aux 2.27.11 et 2.27.12 : unitaires, essais d'écran 3.0 et émulateur en local, toute la suite par GitHub à la recette. |
| 26/12/2026 | v2.27.14 | Règles et phrases de la semaine dans les données du voyage (#450) : U450, E450 (nouveaux) ; U31 inchangé et vert ; écrans comparés à la 2.27.12, puis 2.27.13 reprise. |
| 27/12/2026 | v2.27.15 (3.0 en préparation) | L'Ionienne en base (#440) : U4401 à U4411, E4401 à E4416 (`contenu-e2e.js`), K1 à K4 (`contenu-emu.mjs`), F18 (nouveaux) ; écrans comparés avant et après la copie, pour skipper, équipier et visiteur (accueil, pages, sept jours, toutes les fiches) ; toute la suite par GitHub à la recette. |
| 27/12/2026 | 3.0 en préparation | Retour sur le premier voyage importé (#457) : U3982, E3977 (nouveaux) ; mots du niveau alignés sur le carnet (calme, tranquille, agité, musclé), force du vent dans la phrase du jour : attentes de U3980, U3975 et U4000 mises à jour en conséquence |
| 27/12/2026 | v2.27.17 (3.0 en préparation) | Un second voyage (#441), badges et sac par voyage (#351) : U4421 à U4428, E3511, E3512, E4421 à E4431 (`second-e2e.js`), N1 à N5 (`second-emu.mjs`), B11 (nouveaux) ; U23 et U4082 suivent le repère ; E4001 compte l'Ionienne sur la carte ; I10 inchangé et vert ; page de la vraie appli identique, à la version près. |
| 27/12/2026 | v2.27.18 (3.0 en préparation) | Passer la croisière en historique (#407) : U4070 à U4074, E4071 à E4084 (`histoire-e2e.js`), H1 à H8 (`histoire-emu.mjs`), F19 (nouveaux) ; légende d'une photo portée de 200 à 500 signes (attente de U3962 adaptée) ; suites des voyages passés, du second voyage et de l'Ionienne en base rejouées. |
| 27/12/2026 | 3.0 en préparation | Trajets figés après la suppression de la base (#465) : E465 et E4650 (nouveaux), qui échouent sans la correction. |
| 27/12/2026 | 3.0 en préparation | Finitions du passage en historique (#462) : U4075, U4076, E4085, H9 (nouveaux). L'essai de U4075 vérifié à l'envers : une méthode ajoutée à `fb-entry.js`, une écriture rangée par erreur dans les lectures, cachée dans un objet, posée après coup ou dans un suivi le fait échouer. |
| 27/12/2026 | 3.0 en préparation | Numéros loin de leurs lieux sur le fond détaillé (#463, vu par François sur son téléphone) : E3983 (nouveau). Le fond détaillé ne se charge pas dans les essais d'écran : l'essai pose des pastilles comme le moteur et vérifie la règle ; la mesure sur le vrai fond (écart nul, avant et après zoom) a été faite à la main |
| 27/12/2026 | 3.0 en préparation | Matin, midi, soir dans la météo d'un voyage passé (#464) : U3983, E3978 (nouveaux) |
| 27/12/2026 | v3.0.0 | La 3.0 entre dans l'appli, sans bouton d'essai (#461, #432) : F20, E4611, E4062 (nouveaux) ; trajets (#465) : E465, E4650 ; U3201, U3202, F13, F16, E4002, E4003, E4026, E4044, E4047, E4410, E4412, E4425, E4430 réécrits pour une 3.0 toujours présente ; E23 et E105 comptent le bouton « Mes voyages » de l'accueil ; E435 suit la fin de l'appli. Unitaires, écrans de l'appli et des voyages, et suites émulateur au vert. |
| 27/12/2026 | v3.0.1 | Ouverture de secours (#466) : U4660, E4660 à E4665, F22 (nouveaux), qui échouent sans elle ; la mise en production rejoue les mêmes essais que la demande de fusion (`agentique-test.py`, 1 cas ajouté) ; phrase sur la base : E465. F18 : gestes faits en un seul temps, un envoi se perdait sur un formulaire redessiné (vu sur GitHub). |
| 27/12/2026 | v3.0.1 | Relecture d'ensemble de la 3.0.0 (#462) : ce qui n'apparaît qu'une fois les lots réunis : U4077, E4086, E4087, H10 (nouveaux) ; U3951 (clé du lien jamais au journal) et U4075 complétés. Six parcours croisés joués à la main sur le faux Firebase, dont la mise à jour d'un téléphone en 2.27.15 avec une écriture en attente. |
| 27/12/2026 | v3.0.1 | Création de voyage refusée dans une recette ouverte sur une autre clé que la vraie appli (#469) : fiche du skipper plus écrasée par l'import, le second voyage ni la copie de l'historique ; message de l'import : U4692, E4691, F21, N7 de second-emu.mjs (nouveaux) |
| 27/12/2026 | outillage (v2.27.15) | Recettes et mises en production plus courtes (#458) : `agentique-test.py`, 5 cas ajoutés (essais tous joués par les robots, voyages et faux Firebase répartis, tests déjà passés en recette, fichier fabriqué en retard nommé) ; U349 et U374 plus rapides, mêmes réponses vérifiées sur 63 000 points. |
| 27/12/2026 | v3.0.2 | « Vérifier mon compte » lit ce que la base regarde pour créer un voyage, le message d'import nomme l'écriture refusée (#469) : U4693, U4694, F23 (nouveaux), E4691 et F21 (complétés) |
| 27/12/2026 | outillage (v2.27.15) | E4404, rouge une fois sur `main` : le geste partait parfois sur un formulaire que l'appli venait de redessiner. Trouver et toucher se font maintenant en un seul temps (`contenu-e2e.js`) ; reproduit une fois sur cinq sous charge avant, 15 passages verts sous charge après. |
| 27/12/2026 | v3.0.3 | Audit de la 3.0.0, premier lot (#282, #249, #423, #248, #472) : U472, U423, U2820, U2821, E282, E2820, E2821, E249, E248, E2480, E2481, E472, E423, F24, F25 (nouveaux). E7, E72, E74, E109 et les autres essais des résas ouvrent d'abord le formulaire, qui ne s'affiche plus d'office ; E153 colle un texte sans lien, un lien visiteur étant désormais accepté (E282). |
| 27/12/2026 | v3.0.4 | Carte et loupe (#470, #373, #474, #254) : U373, U470, E254, E470, E474 (nouveaux) ; E2423, E242, E2422, E50, E314, E327 adaptés au bouton « Hors ligne » et à la loupe par nom ; E232, E314, E107, E316, E333 rejoués. |
| 27/12/2026 | v3.0.5 | Fiche du skipper remise par la recette avant toute création (#469) : U4695, E4692, E4693, F26 (nouveaux ; F26 s'appelait F24 dans sa branche, identifiant pris par la 3.0.3) ; réuni à la 3.0.4 |
| 27/12/2026 | v3.0.6 | Bateau des voyages passés (#488) : U4700 à U4710, E4880, E4881 (nouveaux) ; L6 de `lire-emu.mjs` sous les vraies règles. |
| 27/12/2026 | v3.0.7 | Audit de la 3.0.0, troisième lot (#471, #473, #475, #476) : U471, U473, U476, E471, E473, E475, E476, E4730, E4731 (nouveaux ; le dernier pour #498, photo de tête d'une journée). |
| 27/12/2026 | v3.0.8 | Nouvel accueil (#479, #420) : U479, E479, E4791, E420 nouveaux. Les essais qui touchaient les anciens boutons suivent la barre, « Plus » et le « Urgences » du haut (E23, E34, E87, E105, E109, E150, E153, E284, E412, R1 entre autres) ; aucun retiré. |
| 27/12/2026 | v3.0.9 | Montrer plusieurs photos d'un coup (#504) : E4740 nouveau ; corriger-emu.mjs gagne C5 (300 photos en un envoi, avec les règles). |
| 27/12/2026 | v3.1.0 | Installation dès l'accueil (#506) et journal joint aux soucis (#507) : U507, E507 nouveaux, plus les essais de l'installation. |
| 28/12/2026 | v3.2.0 | Barre du bas partout (#510), messages de l’accueil (#416), super badges (#355), filtre des idées (#449) : E5100, E5101, E4160, E4490, U4490 nouveaux ; unitaires, suites des voyages et essais touchés rejoués ; la série complète passe sur GitHub à la recette. |
| 28/12/2026 | v3.3.0 | Présentation à passer page par page (#514) : E5141, E5142 nouveaux ; E3461, E3463 à E3466, E1 et les essais qui fermaient la présentation la parcourent d’abord ; E3464 ajoute le téléphone couché. |
| 28/12/2026 | v3.3.1 | Chercher un lieu depuis une idée sans jour (#330) : E330 nouveau (échoue avec l’ancien code) ; E327 et unitaires rejoués. |
| 28/12/2026 | v3.3.3 | Carte de « Mes voyages » coupée en ligne droite (#522) : U5220, U5221 nouveaux (U5221 échoue avec les anciennes côtes) ; voyages-e2e.js et unitaires rejoués. |
| 28/12/2026 | v3.3.2 | Restes de l'aperçu d'une photo du bateau (#383) : E3830 nouveau (échoue avec l'ancien code) ; E2990 et E3610 rejoués en local, le reste par GitHub. |
| 28/12/2026 | v3.3.4 | Carnet, proposition publiée pendant sa correction (#371) : E371, qui échoue sans la correction ; E340. |
| 28/12/2026 | v3.3.3 | Restes de l'aperçu d'une photo du bateau (#383) : E3830 nouveau (échoue avec l'ancien code) ; E2990 et E3610 rejoués en local, le reste par GitHub. |
| 28/12/2026 | v3.3.3 | Champs selon le type d'une fiche (#384) : U3840 et E384 ajoutés, qui échouent sans la correction. |
| 28/12/2026 | v3.3.2 | Restes de l'aperçu d'une photo du bateau (#383) : E3830 nouveau (échoue avec l'ancien code) ; E2990 et E3610 rejoués en local, le reste par GitHub. |
| 28/12/2026 | v3.3.5 | Relecture de la présentation avec la même règle qu'à la première ouverture (#514) : E3462 étendu. |
| 28/12/2026 | v3.3.6 | Chercher un lieu sans réseau depuis une idée sans jour (#520) : E520 nouveau (échoue avec l’ancien code) ; E330, E327 et unitaires rejoués. |
| 28/12/2026 | v3.3.7 | Ordre de Résas & infos (#526) : U526, E526 nouveaux (échouent avec l'ancien tri) ; E7, E472 et unitaires rejoués. |
| 28/12/2026 | v3.3.8 | Cas rares de la carte (#326) : E326, E3261 (nouveaux) ; E314, E232, E107, E2423, E231 et les essais E2… |
| 28/12/2026 | v3.3.9 | Badge tu sans prénom choisi (#377) : E377 nouveau (échoue avec l'ancien code) ; unitaires, E181, E236, E285, E178, E134, I8 et Q rejoués en local, le reste par GitHub. |
| 28/12/2026 | v3.3.9 | Adresses saisies (#385) : U385, E385 (échouent sans la correction) ; unitaires et essais voisins en local, toute la suite par GitHub à la recette. |
| 29/12/2026 | v3.4.0 | Entrée avec Google (#535, #534) et Kairos (#537) : E5351 à E5354, E4029, U5351 à U5354, B535 ; tests unitaires, essais sur faux Firebase et essais d'écran visés en local, toute la suite par GitHub. |
| 29/12/2026 | v3.4.1 | Retours d'essai de la 3.4 (#535) : E5355, E5356, F28 (nouveaux) ; U142, E5353, E5354 complétés. |
| 29/12/2026 | v3.5.0 | Nouvel accueil, barre et « Mon profil » (#538), intro (#546) : E538, U538 (remplace U121) ; essais de navigation adaptés à la nouvelle barre ; unitaires et toutes les séries en mode démo en local, faux Firebase par GitHub. |
| 29/12/2026 | (avec la version suivante) | « Jeux » à la place de « Jeu » (#533) : E533 nouveau ; E105 et E238 rejoués. |
| 29/12/2026 | v3.5.2 | Premier affichage et « Urgences » (#548), connexion unique (#554), intro grand écran (#545) : U5482, U5541, U5542, E5482, E5451 ; F16 et flux Google de emu-e2e adaptés ; suite complète. |
| 29/12/2026 | v3.5.2 (préparation) | Partage avec les anciens équipiers : U3521, U3522, E3521, E3522 (nouveaux) ; E4021 à E4029 rejoués. |
| 29/12/2026 | v3.5.4 | Accès sans lien, « Donner un accès », « Changer » (#551, #563, #564) : U3541, U3542, E3541, E3542, E3631, E3632, B551 ; E4830 adapté au bouton « Changer » |
| 29/12/2026 | v3.6.0 | Relectures finales : E4024 à E4026, E5440, E5455, E5456 au vert ; lien des proches (B36, U3600, E3600, E3601), audit design (E5410, E5430), « retour » et carte (E5440, U2130), jeu et météo : essais touchés au vert ici, unitaires 304/304 ; toute la suite par GitHub avant la recette |
| 29/12/2026 | outils (sans version) | Mises en recette : `recette.py` reprend sa propre recette sans attendre (4 essais neufs dans `agentique-test.py`) ; F8 retouche « Voir » tant que le voyage en base n'est pas relu (#566, 10 réussites sur 10) ; F25 dit ce qu'il voit s'il échoue. |
| 29/12/2026 | v3.7.0 | Météo à emporter (#570) : U5701 à U5709, E5701, E5702 ; essais météo existants rejoués en local, série complète chez GitHub. |
| 30/12/2026 | v3.9.0 | Tests unitaires : 315 sur 315. Lint sans nouvelle alerte. Essais de l'accueil, des jeux, de la barre et de la navigation réécrits pour le nouveau chemin, joués avec les suites « second », « voyages », « histoire » et « contenu » : tous passent. La suite complète est jouée par GitHub à la mise en recette. |
| 30/12/2026 | v3.10.0 | Manœuvres (#585) : unitaires 324 sur 324 ; les 321 essais de bout en bout passés (suite coupée par l'arrêt du serveur d'essai, les 46 restants rejoués) ; faisabilité par calcul : les niveaux sans recherche de place et les deux premiers ports avec les trois bateaux, le reste des ports en partie ou pas vérifié. |
| 30/12/2026 | v3.10.1 | Liste des manœuvres en volets (#585) : E236, E2400 à E2402 rejoués ici, toute la suite par GitHub. |
| 30/12/2026 | v3.10.2 | « Mes badges » sur une page, points de trajet, champs de « Corriger » : U5859 et U5860 nouveaux, E236 complété ; unitaires et essais ciblés ici, toute la suite par GitHub. |
| 31/12/2026 | v3.10.3 | Deux citations sur la page d'introduction (#604) : U537 et E5481 complétés ; unitaires et essais de la porte ici, toute la suite par GitHub. |
| 31/12/2026 | v3.11.0 | Manœuvres refaites, mouillage et nœuds (#608, #599, #600) : U4841 à U4849, U5990, U5991, E2403 à E2407 nouveaux, U4831 à U4839 et E2400 à E2402 suivent le nouveau barème ; unitaires et essais des Jeux ici, toute la suite par GitHub. Ports complets depuis l'entrée non prouvés par calcul. |
| 31/12/2026 | v3.11.3 | Équipage à venir sur les anciens voyages (#612) : U6121, E6121 ; U4075 connaît la lecture ajoutée. |
| 31/12/2026 | v3.11.1 | Heure du voyage et non du téléphone (#344) : U344 et E344 nouveaux ; U105, U435, U448, U473, U3150 écrits à l'heure grecque ; unitaires à plusieurs fuseaux et essais de date ici, toute la suite par GitHub. |
| 31/12/2026 | v3.11.2 | Saisie en attente gardée à l’envoi d’une autre idée (#521) : E521 nouveau (échoue avec l’ancien code) ; E316, E3163, E3164, E327, E330, E520 et unitaires rejoués ici, toute la suite par GitHub. |
| 31/12/2026 | v3.11.4 | #344 et #521 remis après la livraison de la 3.11.3 (retrait annulé), sans nouveau code. |
| 31/12/2026 | v3.11.5 | Bouton principal sous la barre, couché 568×320 (#387) : E387 nouveau (échoue sans la correction) ; accueil (E305, E322, E329, E506) ici, toute la suite par GitHub. |
| 31/12/2026 | v3.11.6 | Lien du « bon plan » (#378) : U378 et E378 nouveaux (échouent sans la correction) ; U3361, E3361 rejoués ici, toute la suite par GitHub. |
| 31/12/2026 | v3.11.6 | Réponses de Nominatim gardées en mémoire, message du genre effacé au changement de filtre (#379) : E379 nouveau (échoue avec l'ancien code) ; E247 et E356 cherchent un mot ou un point neuf pour provoquer leurs pannes. |
| 31/12/2026 | v3.12.0 | Importer un voyage à venir (#572) : U5721 à U5724, E4432. |
| 31/12/2026 | v3.12.1 | Résas modifiées à deux (#484) : U484 et E484 nouveaux (échouent sans la correction) ; E7, E64, E72, E159, E526 rejoués ici, toute la suite par GitHub. |
| 01/01/2027 | v3.12.2 | Remarques en dépôt seul (#508) : règle `retours` ; B508 nouveau dans `rules-emu.mjs` et refus « porte allumée » dans `portes-emu.mjs` (lecture, liste, changement, effacement refusés, skipper compris ; même envoi rejoué accepté), E150 vérifie la nouvelle phrase. |
| 31/12/2026 | v4.0.0 | L'Ionienne convertie en voyage ordinaire (#574) : U5740, U5741, E5741 à E5745, V1 à V6 nouveaux ; U2821, U4075, E4414 et N7 suivent le nouveau code ; contenu, seconds voyages, historique, sauvegarde et droits rejoués ici, toute la suite par GitHub. |
| 01/01/2027 | v4.0.1 | Voyage passé en grand écran (#587) : E5870 nouveau (croix et « Urgences », numéros devant le voyage) ; E5820, E5101 et les tests unitaires rejoués ici, toute la suite par GitHub. |
| 01/01/2027 | v4.0.2 | Dézoom de la carte (#414) : U414 et E414 nouveaux (E414 échoue sans la correction : 0 repère à l'écran) ; unitaires et essais de carte ici, toute la suite par GitHub. |
| 01/01/2027 | v4.0.2 | Contrôle des bibliothèques de la carte (#350), sans changement de l'appli : controles-test.py, 21 cas au vert (le nouveau échoue sans la correction). |
| 01/01/2027 | v4.0.3 | Restes des voyages passés, premier lot (#627) : U6270 à U6273 et E6270 à E6273 nouveaux ; unitaires, E4051, E4061, E4062, E4740 et E5110 rejoués ici, toute la suite par GitHub. |
| 01/01/2027 | v4.0.4 | Reprendre tout le mou d'une pendille (#630) : U4850 nouveau (échoue sans la correction) ; unitaires et E2403 à E2405 ici. E2821 rouge par moments depuis la 3.0.3 : vraie course dans l'appli, corrigée, E2822 nouveau (échoue sans la correction), toute la suite par GitHub. |
| 01/01/2027 | v4.1.0 | « Bilan » à la place d'« Années », vraie carte de tous les voyages (#631) : U6310 et E6311 nouveaux, E4001 suit le nouveau nom ; `voyages-e2e.js` et unitaires ici, toute la suite par GitHub. Le fond de carte réel reste à essayer sur téléphone. |
| 01/01/2027 | v4.1.1 | La jambe (#637) et « Pendille avec courant » (#633) : U4851 à U4855 et E2408 nouveaux (échouent sans la correction) ; U4842 mesure l'écart au lieu de l'élan, la poussée durant maintenant 3 secondes ; unitaires et E2403 à E2405 ici, toute la suite par GitHub. |
| 01/01/2027 | v4.2.0 | « Nouveau à bord » et mail au skipper (#636) : U6360, U6361, E6360 nouveaux, nouveaux inscrits dans `backup-emu.mjs` ; unitaires, E5354, E6360 et émulateur ici, toute la suite par GitHub. |
| 01/01/2027 | v4.3.0 | Vraie carte pour un voyage hors zone (#640) : E6400 nouveau (carte du monde simulée), essayée aussi avec les vrais carreaux sur Dunkerque ; unitaires et essais ciblés ici, toute la suite par GitHub. |
| 01/01/2027 | v4.2.0 | Défilement bloqué depuis le texte des résumés (#638) : E6380 nouveau (échoue sans la correction) ; lui et les unitaires ici, toute la suite par GitHub. |
| 01/01/2027 | v4.2.0 | Plus de bandeau « Programme reçu » au démarrage, mention hors ligne sur l'accueil (#648) : U6481 et E6482 nouveaux ; unitaires, E65, E68, E132 et E6482 ici, toute la suite par GitHub. |
| 01/01/2027 | v4.3.0 | Bandeau d'installation à l'ouverture (#635) : U635, E635 ; unitaires et essais de bout en bout ici, corrections des relectures rejouées ; suite complète par GitHub. |
| 01/01/2027 | v4.4.0 | 13 badges dans l'équipage (#654) : U654 et E654 nouveaux, I9, E236 et E2407 suivent ; unitaires et essais ciblés ici, toute la suite par GitHub. |
| 02/01/2027 | v4.4.7 | Chaîne molle, ancre qui glisse (#674) : U6740 et E6740 nouveaux ; unitaires, essais des manœuvres et simulation des niveaux d'ancre et de pendille ici. |
| 01/01/2027 | v4.4.1 | Débuts des manœuvres plus faciles (#655) : U6550, U6551 et E655 nouveaux, U4838 et U4841 suivent le nouvel ordre ; unitaires et essais des manœuvres ici, toute la suite par GitHub. |
| 01/01/2027 | v4.4.0 | Un seul écran « Proposer un lieu » (#647, #641, #642) : U6470, E647 et E6470 nouveaux ; toute la suite ici (299 sur 335 au premier passage, essais adaptés au nouveau parcours puis rejoués), puis par GitHub. |
| 02/01/2027 | v4.4.5 | Lien Google Maps et étiquettes de distance (#666), recherche pour un nouveau spot (#668) : U666, U668, E666 et E668 nouveaux ; E73 et E549 suivent le nouvel écran ; essais ciblés ici, toute la suite par GitHub. |
| 02/01/2027 | v4.4.20 | Nouveau spot complété, photos au choix, Navily (#689) : U689 et E689 nouveaux ; essais ciblés ici, toute la suite par GitHub. |
| 02/01/2027 | v4.4.3 | Monocoque moins agile, safran, propulseur (#663) : U6630 et E6630 nouveaux ; essais ciblés ici, toute la suite par GitHub. |
| 02/01/2027 | v4.4.4 | « Urgences » dans les voyages passés ouverts depuis le programme ou la carte (#623) : E6230 nouveau (échoue sans la correction) ; lui, E5870, E5101 et E4550 ici, toute la suite par GitHub. |
| 02/01/2027 | v4.4.2 | « Passés » devient « Mes voyages » dans la barre (#665) : E479 et E105 vérifient le libellé, entier à 360, 341 et 320 points. |
| 02/01/2027 | v4.4.6 | « Qui a accès » dit qu'il faut Google quand la porte est allumée (#580) : U580 et E580 nouveaux ; unitaires, E580 et essais de l'entrée ici, toute la suite par GitHub. |
| 02/01/2027 | v4.4.8 | Attente avant de publier la vue des proches (#566) : F8 sans sa retouche (10 réussites sur 10), F29 et F30 nouveaux, X290 accepte une seconde tentative réelle ; tout emu-e2e ici, toute la suite par GitHub à la recette. |
| 02/01/2027 | v4.4.10 | Le nom déjà tapé d'une idée reste quand la recherche échoue, réseau muet (#528) : E528 nouveau (échoue sans la correction) ; lui et ses voisins ici, toute la suite par GitHub. |
| 02/01/2027 | v4.4.11 | Petits restes des refus tardifs (#485) : U485 et E485 nouveaux (E485 échoue sans la correction). |
| 02/01/2027 | v4.4.12 | Voyage gardé, ajouts annoncés comme absents (#445) : E4450 nouveau, E4031, E4032 et F17 suivent le nouveau texte ; essais « garder » et ajouts ici, toute la suite par GitHub. U445 nouveau (encodage de la démo, cause du rouge de E345). |
| 02/01/2027 | v4.4.13 | Légende et filtre de la base (#454) : U454 et E454 nouveaux, E3450 essaie le filtre « base » de Naples (E454 et E3450 échouent sans la correction) ; eux, E450 et E4481 ici, toute la suite par GitHub. |
| 02/01/2027 | v4.4.14 | X288 rouge au hasard (#653) : il attend le panneau automatique après chaque chargement, et un échec dit l'étape et la page ; 64 passages de suite ici, machine chargée (6 échecs sur 64 avant). Essai seul, appli inchangée. |
| 02/01/2027 | v4.4.14 | Une remarque envoyée sans réseau repart seule à la réouverture (#433) : U433, E433, F433, E60, E129, E348, E507 en local ; toute la suite par GitHub. |
| 02/01/2027 | outillage (v4.4.14) | Journal des versions : un titre avalé par une fusion est refusé (`agentique-test.py`, 1 cas complété) ; titre de la 4.4.0 remis. Appli inchangée. |
| 02/01/2027 | outillage (v4.4.14) | E110 rouge au hasard sur GitHub (« not clickable », #628) : un toucher est repris 5 s si l'écran se redessine, et l'échec nomme le bouton. Non reproduit ici. Seconde cause, vue ici (2 échecs sur 15, attente de 30 s) : il passe par une page vide avant de rouvrir l'appli ; essais ciblés ici, toute la suite par GitHub. Essai seul, appli inchangée. |
| 02/01/2027 | v4.4.16 | Propulseur plus fort, jet d'eau à l'étrave (#663) : U6850 nouveau, E6630 complété ; unitaires et niveaux monocoque avec propulseur |
| 02/01/2027 | v4.4.15 | Retour du skipper (#655) : « Au vent d'abord » plus tard et moins venté ; U6552 nouveau, U4838 suit l'ordre ; unitaires et essais des manœuvres ici, toute la suite par GitHub. |
| 02/01/2027 | v4.4.17 | Noms des boutons retour de « Modifier le voyage » (#590) : E590 nouveau (échoue sans la correction), E5830 resserré ; essais ciblés ici, toute la suite par GitHub. |
| 02/01/2027 | v4.4.18 | Prénom retrouvé d'un voyage à l'autre (#690) : U690 et E690 nouveaux, U4075 classe la nouvelle lecture ; unitaires et essais d'entrée ici, toute la suite par GitHub. La lecture par le compte Google sur la vraie base reste à essayer. |
| 02/01/2027 | outillage (v4.4.14) | Journal des versions : un titre avalé par une fusion est refusé (`agentique-test.py`, 1 cas complété) ; titre de la 4.4.0 remis. Appli inchangée. |
| 02/01/2027 | outillage (v4.4.14) | E110 rouge au hasard sur GitHub (« not clickable », #628) : un toucher est repris 5 s si l'écran se redessine, et l'échec nomme le bouton. Non reproduit ici. Seconde cause, vue ici (2 échecs sur 15, attente de 30 s) : il passe par une page vide avant de rouvrir l'appli ; essais ciblés ici, toute la suite par GitHub. Essai seul, appli inchangée. |
| 02/01/2027 | v4.4.19 | Météo : tout lieu téléchargé se choisit (#691) : U691, E691 nouveaux ; unitaires et essais météo ici, toute la suite par GitHub. |
| 02/01/2027 | v4.5.1 | Manœuvres réordonnées (#655) : U6553 nouveau ; U4831, U4834, U4838, U4841, U4844, U6550, U6551, U6552, U654, E2400 et E655 suivent les demandes du skipper (37 niveaux, un badge par chapitre, fixes à sortir, départs à 13 m) ; unitaires, essais des manœuvres et pilote ici, toute la suite par GitHub. |
| 02/01/2027 | v4.5.0 | Carte du vent refaite, courants, sources (#692) : U692, U6920, U6921, U6922, E692, E6920 nouveaux ; unitaires et essais météo ici, toute la suite par GitHub. |
| 02/01/2027 | v4.6.0 | Rester une nuit de plus (#696) : U6960, U6961, E6960 à E6963 nouveaux ; unitaires et essais nouveaux ici, toute la suite par GitHub. |
| 02/01/2027 | v4.6.0 | Restes de la météo à emporter (#575) : U575 et E5750 (échoue sans la correction) à E5753 nouveaux ; essais météo ici, toute la suite par GitHub. |
