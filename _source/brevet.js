/* =====================================================================
   brevet.js : CONTENU des rubriques du « Brevet du mousse » (données pures, aucun code).

   Sommaire
   - BREV_RUBRIQUES ... six rubriques : des fiches à lire, puis des questions pour le badge
     vocab (mots du bord), manoeuvres, noeuds, roles (à la manœuvre), vent (vent et allures),
     bord (eau, toilettes, électricité, gaz, pompes, moteurs)
   - QUIZ_MOUILLAGE ... quatre séries du grand quiz : chaine, poser, relever, orin
   - QUIZ_GESTES ...... huit séries du grand quiz : quai, port, annexe, baignade, winch, voiles, virer, souffle
   - QUIZ_FAMILLES .... rangement des séries à l'écran, et ordre de « Série suivante »

   Les trois premières épreuves (quiz de sécurité, ordre, alphabet radio) restent dans securite.js.
   Règle : ni HTML, ni fonction, ni tableau directement dans un tableau, un identifiant stable par
   élément. « bon » est la bonne réponse, « faux1 » et « faux2 » les autres ; l'appli les mélange.
   « sur:false » affiche « à vérifier ». Ne remplace pas le briefing du skipper.
   Sources : manœuvres de port en catamaran (yacht.de), usage des nœuds (Figaro Nautisme),
   capacités du Lagoon 39 (Wikipédia ; eau douce : 600 L, comme ailleurs dans l'appli),
   rejets en mer (Figaro Nautisme : les règles grecques sont à demander sur place).
   ===================================================================== */

const BREV_RUBRIQUES=[
 {id:"vocab",nom:"Les mots du bord",icone:"📖",intro:"Les mots qu'on entendra toute la semaine.",
  fiches:[
   {id:"sens",t:"Se repérer",x:"Proue ou étrave : l'avant. Poupe : l'arrière. Bâbord : à gauche quand on regarde vers l'avant (feu rouge). Tribord : à droite (feu vert)."},
   {id:"coques",t:"Le catamaran",x:"Deux coques, reliées par la nacelle. À l'avant, le trampoline. Les jupes sont les marches à l'arrière des coques."},
   {id:"greement",t:"Voiles et cordages",x:"Grand-voile et génois (la voile d'avant). La bôme tient le bas de la grand-voile. Une drisse hisse une voile, une écoute la règle. À bord on dit « un bout » (on prononce le t)."},
   {id:"materiel",t:"Le matériel",x:"Winch : le treuil à main. Taquet : la pièce à deux cornes où l'on tourne une amarre. Pare-battage : la bouée qui protège la coque. Guindeau : le treuil de l'ancre. Gaffe : la perche à crochet."}],
  quiz:[
   {id:"v-babord",q:"Bâbord, c'est :",bon:"À gauche en regardant vers l'avant",faux1:"À droite en regardant vers l'avant",faux2:"Toujours le côté du quai",pourquoi:"Bâbord à gauche, tribord à droite, quel que soit le sens où tu te tiens."},
   {id:"v-ecoute",q:"Le bout qui règle une voile s'appelle :",bon:"Une écoute",faux1:"Une drisse",faux2:"Une amarre",pourquoi:"La drisse hisse, l'écoute règle, l'amarre tient le bateau."},
   {id:"v-pare",q:"Qu'est-ce qui protège la coque contre le quai ?",bon:"Un pare-battage",faux1:"Un taquet",faux2:"Un winch",pourquoi:"On les place avant d'arriver, à la bonne hauteur."},
   {id:"v-guindeau",q:"Le guindeau sert à :",bon:"Relever l'ancre",faux1:"Hisser l'annexe",faux2:"Régler le génois",pourquoi:"C'est le treuil de la chaîne de mouillage."},
   {id:"v-proue",q:"La proue, c'est :",bon:"L'avant du bateau",faux1:"L'arrière du bateau",faux2:"Le haut du mât",pourquoi:"Proue devant, poupe derrière."}]},

 {id:"manoeuvres",nom:"Les manœuvres",icone:"⛵",intro:"Ce qui se passe quand ça bouge. Le skipper commande, on écoute.",
  fiches:[
   {id:"depart",t:"Quitter le quai",x:"Briefing d'abord. On largue les amarres dans l'ordre annoncé, en dernier celle qui retient le bateau face au vent. Rien ne doit traîner dans l'eau près des hélices."},
   {id:"quai",t:"Arriver à quai, l'arrière d'abord",x:"Pare-battages en place, amarres prêtes. On recule vers le quai, on lance ou on tend l'amarre sans sauter."},
   {id:"mouillage",t:"Mouiller l'ancre",x:"Face au vent, le skipper choisit l'endroit, l'ancre descend, on recule en filant la chaîne. On vérifie ensuite avec des repères à terre que le bateau ne bouge pas."},
   {id:"coffre",t:"Prendre une bouée",x:"Approche lente face au vent. L'équipier à l'avant attrape le bout avec la gaffe et montre la distance avec le bras."},
   {id:"virer",t:"Virer et empanner",x:"Virer : l'avant du bateau passe face au vent. Empanner : c'est l'arrière, et la bôme traverse vite. Tête baissée, on reste à l'écart."},
   {id:"ris",t:"Prendre un ris",x:"Réduire la grand-voile quand le vent monte. Mieux vaut le faire trop tôt que trop tard."}],
  quiz:[
   {id:"m-ancre",q:"Au mouillage, le bateau se présente :",bon:"Face au vent au moment de mouiller",faux1:"Travers au vent",faux2:"N'importe comment",pourquoi:"On laisse ensuite le bateau reculer pour étendre la chaîne."},
   {id:"m-empan",q:"Quelle manœuvre fait traverser la bôme le plus vite ?",bon:"L'empannage",faux1:"Le virement de bord",faux2:"La prise de ris",pourquoi:"Le vent passe par l'arrière : on baisse la tête et on reste à l'écart."},
   {id:"m-quai",q:"On arrive à quai. Tu as l'amarre :",bon:"Tu attends d'être près pour la passer, sans sauter",faux1:"Tu sautes sur le quai le plus tôt possible",faux2:"Tu la jettes dans l'eau",pourquoi:"Un saut raté entre le bateau et le quai fait mal."},
   {id:"m-ris",q:"Quand prend-on un ris ?",bon:"Dès qu'on y pense, avant que ça force",faux1:"Quand la voile se déchire",faux2:"Une fois au port",pourquoi:"Réduire tôt est facile, réduire dans le vent fort l'est beaucoup moins."},
   {id:"m-bouee",q:"Qui guide l'approche d'une bouée ?",bon:"L'équipier à l'avant, avec le bras",faux1:"La personne la plus loin de l'avant",faux2:"Personne",pourquoi:"De la barre, le skipper ne voit plus la bouée au dernier moment."}]},

 {id:"noeuds",nom:"Les nœuds",icone:"🪢",intro:"Cinq nœuds suffisent. Entraîne-toi avec un bout, les mains valent mieux que l'écran.",
  fiches:[
   {id:"huit",t:"Nœud en huit",x:"Sert de butée au bout d'une écoute, pour qu'elle ne file pas dans la poulie. Faire une boucle, passer le bout derrière le brin long, puis le repasser dans la boucle."},
   {id:"chaise",t:"Nœud de chaise",x:"Une boucle qui ne se resserre pas et se défait même après une forte charge. Faire une petite boucle, le bout sort de la boucle, tourne autour du brin long, puis redescend dans la boucle."},
   {id:"cabestan",t:"Nœud de cabestan",x:"Pour suspendre un pare-battage à un balcon. Deux tours autour de la barre, le second passe sous lui-même. Sur une barre lisse, ajouter une demi-clé."},
   {id:"tourmort",t:"Tour mort et deux demi-clés",x:"Pour l'annexe, un anneau ou un pare-battage. Un tour complet autour de l'anneau, puis deux demi-clés autour du brin tendu."},
   {id:"taquet",t:"Tourner une amarre au taquet",x:"Un tour à la base, des huit sur les deux cornes, puis une boucle retournée pour bloquer. Jamais les doigts entre l'amarre tendue et le taquet."}],
  quiz:[
   {id:"n-boucle",q:"Quel nœud fait une boucle qui ne se resserre pas ?",bon:"Le nœud de chaise",faux1:"Le nœud de huit",faux2:"Le cabestan",pourquoi:"La chaise reste ouverte et se défait après la charge."},
   {id:"n-butee",q:"Au bout d'une écoute, pour qu'elle ne s'échappe pas :",bon:"Un nœud en huit",faux1:"Un nœud de chaise",faux2:"Rien du tout",pourquoi:"Le huit fait butée sur la poulie."},
   {id:"n-pare",q:"Pour accrocher vite un pare-battage au balcon :",bon:"Un nœud de cabestan",faux1:"Un nœud en huit",faux2:"Une simple boucle posée",pourquoi:"Il se règle en hauteur et se défait vite."},
   {id:"n-taquet",q:"En tournant une amarre au taquet :",bon:"Je garde les doigts loin de l'amarre tendue",faux1:"Je fais le plus de tours possible",faux2:"Je tiens la corne avec la main",pourquoi:"Une amarre qui file peut coincer les doigts."}]},

 {id:"roles",nom:"Les rôles à la manœuvre",icone:"🧑‍🤝‍🧑",intro:"Chacun son poste, annoncé avant. On parle fort et court, on répète l'ordre reçu.",
  fiches:[
   {id:"barre",t:"Barre et moteurs",x:"Le skipper. Personne d'autre ne touche les commandes pendant la manœuvre."},
   {id:"avant",t:"À l'avant",x:"Guindeau, ancre, gaffe et bouée. Montre avec le bras où va la chaîne ou la bouée, et annonce les distances."},
   {id:"amarres",t:"Aux amarres",x:"Une personne par amarre. Elle la prépare avant d'arriver, la largue ou la tourne seulement sur ordre."},
   {id:"pare",t:"Aux pare-battages",x:"En place avant l'arrivée, puis une personne avec un pare-battage volant, prête à le glisser là où ça va toucher. Jamais un pied ou une main entre deux bateaux."},
   {id:"repos",t:"Les autres",x:"Assis, hors du passage, sans boucher la vue de la barre. C'est un vrai rôle."}],
  quiz:[
   {id:"r-commandes",q:"Qui touche aux moteurs pendant la manœuvre ?",bon:"Le skipper",faux1:"Celui qui est le plus près",faux2:"La personne à l'avant",pourquoi:"Une seule personne aux commandes."},
   {id:"r-toucher",q:"Le bateau va toucher un voisin :",bon:"Je glisse un pare-battage volant",faux1:"Je repousse avec le pied",faux2:"Je retiens avec la main",pourquoi:"Un catamaran pèse plusieurs tonnes : on ne met jamais un membre entre deux."},
   {id:"r-ordre",q:"Le skipper annonce « largue à bâbord ». Tu :",bon:"Répètes l'ordre puis le fais",faux1:"Le fais sans rien dire",faux2:"Attends un deuxième ordre",pourquoi:"Répéter montre qu'on a entendu."},
   {id:"r-rien",q:"Tu n'as pas de poste :",bon:"Je reste assis hors du passage",faux1:"J'aide partout à la fois",faux2:"Je filme debout devant la barre",pourquoi:"Le skipper doit voir."}]},

 {id:"vent",nom:"Vent et allures",icone:"🌬️",intro:"D'où vient le vent décide de tout.",
  fiches:[
   {id:"face",t:"Face au vent",x:"Aucun voilier n'avance droit contre le vent : les voiles battent. Il faut zigzaguer en virant de bord."},
   {id:"allures",t:"Les allures",x:"Près : le bateau remonte vers le vent. Travers : le vent vient du côté. Largue : de trois quarts arrière. Vent arrière : dans le dos. Un catamaran remonte moins bien au vent qu'un monocoque."},
   {id:"lof",t:"Lofer et abattre",x:"Lofer : tourner vers le vent. Abattre : s'en écarter."},
   {id:"amures",t:"Qui passe ?",x:"Entre deux voiliers à la voile : qui reçoit le vent par bâbord s'écarte de qui le reçoit par tribord ; à vent du même côté, celui qui est au vent s'écarte. Qui rattrape l'autre s'écarte toujours. Au moteur, les règles changent : le skipper décide."},
   {id:"beaufort",t:"La force du vent",x:"Échelle Beaufort : force 3, petite brise agréable (7 à 10 nœuds) ; force 5, ça bouge (17 à 21 nœuds). Un nœud vaut un mille (1,852 km) par heure."}],
  quiz:[
   {id:"a-face",q:"Le vent vient pile de la destination. Le voilier :",bon:"Doit tirer des bords",faux1:"Avance droit dessus à la voile",faux2:"Recule",pourquoi:"On zigzague, ou on met les moteurs."},
   {id:"a-travers",q:"Au « travers », le vent vient :",bon:"Du côté",faux1:"De derrière",faux2:"De face",pourquoi:"C'est souvent l'allure la plus confortable et rapide."},
   {id:"a-lof",q:"Lofer, c'est :",bon:"Tourner vers le vent",faux1:"S'écarter du vent",faux2:"Réduire la voile",pourquoi:"L'inverse, c'est abattre."},
   {id:"a-noeud",q:"Un nœud de vitesse, c'est :",bon:"Un mille marin par heure",faux1:"Un kilomètre par heure",faux2:"Une boucle dans un bout",pourquoi:"Un mille vaut 1,852 km."}]},

 {id:"bord",nom:"Les systèmes du bord",icone:"🔧",intro:"Ce qui fait que le bateau reste vivable. Le loueur montrera où tout se trouve.",
  fiches:[
   {id:"eau",t:"Eau douce",x:"600 litres à bord pour tout le monde, refaits aux escales : ça part vite. Douche courte, robinet fermé pendant le savonnage."},
   {id:"wc",t:"Toilettes et eaux noires",x:"Toilettes marines : pomper, rien d'autre que ce qui sort du corps, le papier à la poubelle. Elles vont dans une cuve qu'on ne vide ni au port ni au mouillage. Après usage, remettre le levier comme le loueur l'a montré. Règles grecques à lui demander.",sur:false},
   {id:"elec",t:"Électricité",x:"Au mouillage, tout vient des batteries : le frigo en prend beaucoup. On éteint les lumières et on charge les téléphones quand les moteurs tournent ou au quai."},
   {id:"gaz",t:"Gaz",x:"Ouvrir le robinet pour cuisiner, le fermer juste après. Odeur de gaz : pas de flamme, aucun interrupteur ni appareil électrique, pas de moteur ; fermer le robinet, aérer, prévenir le skipper."},
   {id:"cale",t:"Pompes et vannes",x:"Chaque coque a des fonds où l'eau peut s'accumuler, avec des pompes de cale. Les vannes sont des robinets sur les passages à travers la coque : savoir où elles sont."},
   {id:"moteurs",t:"Moteurs",x:"Deux moteurs diesel, un par coque, et environ 400 litres de gasoil. Avant de démarrer : rien qui traîne à l'eau, personne en train de nager."}],
  quiz:[
   {id:"b-wc",q:"Le papier toilette va :",bon:"À la poubelle",faux1:"Dans les toilettes",faux2:"Par-dessus bord",pourquoi:"Une toilette marine bouchée, c'est pour tout le monde."},
   {id:"b-cuve",q:"La cuve des eaux noires se vide :",bon:"Jamais au port ni au mouillage : au large, sur ordre du skipper",faux1:"Dans la crique où l'on se baigne",faux2:"Au quai, discrètement",pourquoi:"On se baigne là, les voisins aussi. Le skipper dit où et quand."},
   {id:"b-batt",q:"Au mouillage, ce qui vide le plus les batteries :",bon:"Le frigo et les appareils branchés",faux1:"L'ancre",faux2:"Les voiles",pourquoi:"Pas de prise à terre : on économise."},
   {id:"b-eau",q:"Sous la douche du bord :",bon:"On coupe l'eau en se savonnant",faux1:"On laisse couler",faux2:"On se douche deux fois par jour",pourquoi:"La réserve est limitée et se refait aux escales."},
   {id:"b-gaz",q:"Après avoir cuisiné :",bon:"Je ferme le robinet de gaz",faux1:"Je laisse ouvert pour le suivant",faux2:"Je coupe l'eau seulement",pourquoi:"Une fuite de gaz s'accumule dans les fonds."}]}];

/* ---------- séries « mouillage » du grand quiz (v1.28) ----------
   Relues par le skipper le 25/12/2026 (longueurs de chaîne : les siennes, plus courtes que les sources).
   Série neuve : « relu:false » l'annonce à l'écran, à retirer une fois relue (la fiche garde « sur:false »
   tant qu'il ne l'a pas vue).
   Corriger une question :
   - un mot, une tournure, l'explication : changer le texte, garder « id » ;
   - la bonne réponse change, ou un leurre prend un autre sens : changer aussi « id », sinon les
     réponses déjà données (1 = faux1, 2 = faux2) seraient lues de travers. Ne pas inverser les leurres.
   Les scores sont rangés par « série_question » : ne jamais renommer une série, pas de « _ » dedans.
   Sources lues le 24/12/2026 : Figaro Nautisme (art du mouillage, longueur de chaîne, guindeau,
   ancre coincée), bateaux.com (orin, feu de mouillage), multihulls-world (patte d'oie), OQLF (« à pic »),
   catamaranguru.com (mouillage en catamaran), yacht.de (chaînes croisées en Grèce).
   À vérifier avec le loueur : longueur de chaîne à bord, patte d'oie et orin fournis ou non. */
const QUIZ_MOUILLAGE=[
 {id:"chaine",nom:"La chaîne",icone:"⛓️",intro:"Combien en mettre, et pourquoi ce n'est jamais au hasard.",
  fiches:[],
  quiz:[
   {id:"nuitcalme",q:"On passe la nuit au mouillage, par temps calme, avec des voisins. Combien de chaîne ?",bon:"3 à 4 fois la hauteur",faux1:"De quoi toucher le fond",faux2:"Toute la chaîne, par principe",pourquoi:"Plus long, on tournerait trop large. Pour une courte pause, 2 à 3 fois. Si du vent est prévu, ou s'il n'y a personne et que c'est grand : 6 fois. Le skipper tranche."},
   {id:"davier",q:"Cette hauteur se mesure du fond jusqu'où ?",bon:"Au davier, là où la chaîne quitte le bateau",faux1:"À la surface de l'eau",faux2:"En haut du mât",pourquoi:"On ajoute donc la hauteur du davier à la profondeur, 1 m par exemple."},
   {id:"calcul",q:"4 m d'eau, davier 1 m au-dessus. Du vent est prévu : on met 6 fois la hauteur. Combien de mètres ?",bon:"30 m",faux1:"24 m",faux2:"10 m",pourquoi:"(4 + 1) × 6 = 30. Avec 24 m, tu as oublié le davier."},
   {id:"plat",q:"Pourquoi plus de chaîne tient-il mieux ?",bon:"Elle tire plus à plat sur l'ancre",faux1:"Elle freine le vent",faux2:"Elle fait peur aux voisins",pourquoi:"Si la chaîne tire vers le haut, elle finit par arracher l'ancre."},
   {id:"evitage",q:"Alors pourquoi ne pas mettre toute la chaîne partout ?",bon:"Le bateau tourne plus large et peut toucher les voisins",faux1:"La chaîne s'use au soleil",faux2:"Le bateau coulerait de l'avant",pourquoi:"Ce cercle s'appelle l'évitage. Dans une baie pleine, il décide de tout."}]},
 {id:"poser",nom:"Poser l'ancre",icone:"⚓",intro:"Du bon endroit jusqu'au feu qu'on allume pour la nuit.",
  fiches:[],
  quiz:[
   {id:"sable",q:"Où pose-t-on l'ancre ?",bon:"Dans une tache de sable",faux1:"Dans l'herbier, c'est plus mou",faux2:"Sur la roche, c'est plus solide",pourquoi:"L'herbier est fragile et tient mal. Sur la roche, l'ancre se coince ou lâche."},
   {id:"reculer",q:"La chaîne est sortie. Et maintenant ?",bon:"On recule au moteur, doucement puis plus fort",faux1:"On coupe tout, apéro",faux2:"On avance pour tendre la chaîne",pourquoi:"C'est le vrai test : si l'ancre lâche maintenant, elle aurait lâché cette nuit."},
   {id:"reperes",q:"Comment savoir que le bateau ne bouge pas ?",bon:"On aligne deux repères à terre",faux1:"Le skipper a l'air détendu",faux2:"La chaîne ne fait pas de bruit",pourquoi:"Un arbre et une maison, par exemple. Si l'alignement s'ouvre peu à peu, on prévient le skipper."},
   {id:"patte",q:"Sur un catamaran au mouillage, la patte d'oie sert à :",bon:"Limiter les embardées et soulager le guindeau",faux1:"Hisser l'annexe",faux2:"Éloigner les canards",pourquoi:"C'est un cordage en V entre les deux coques et la chaîne."},
   {id:"feu",q:"Il fait nuit, on dort à l'ancre. Quel feu allumer ?",bon:"Un feu blanc visible de partout",faux1:"Les feux rouge et vert",faux2:"Aucun, ça attire les moustiques",pourquoi:"Rouge et vert disent « j'avance ». Le feu blanc dit « je suis là, je ne bouge pas »."}]},
 {id:"relever",nom:"Relever l'ancre",icone:"🏗️",intro:"Quand remonter la chaîne, et comment le faire sans casse.",
  fiches:[
   {id:"relever-etapes",t:"Relever l'ancre en six étapes",x:"Le guindeau est réservé au skipper ou à la personne qu'il a formée.",sur:false,etapes:[
    "Moteurs en marche, chacun à son poste, signes convenus avec le skipper.",
    "Le bateau avance doucement vers l'ancre.",
    "Le guindeau ramasse la chaîne détendue. On retire la patte d'oie quand elle arrive.",
    "Chaîne verticale : on annonce « à pic ».",
    "Le bateau décroche l'ancre, pas le guindeau.",
    "L'ancre est remontée et bloquée. On annonce que le bateau est libre."]}],
  quiz:[
   {id:"signal",q:"Quand commence-t-on à remonter la chaîne ?",bon:"Au signal du skipper, moteur en marche",faux1:"Dès que le café est prêt",faux2:"Une fois les moteurs coupés, pour le silence",pourquoi:"Le guindeau électrique vide la batterie si le moteur ne tourne pas."},
   {id:"moteur",q:"Qu'est-ce qui fait avancer le bateau vers l'ancre ?",bon:"Le moteur, doucement",faux1:"Le guindeau, il est là pour ça",faux2:"Tout l'équipage, en tirant",pourquoi:"Le guindeau ramasse la chaîne détendue. Il n'est pas fait pour tirer le bateau."},
   {id:"pic",q:"« L'ancre est à pic ! » Ça veut dire :",bon:"La chaîne est verticale, l'ancre va décrocher",faux1:"L'ancre est rangée",faux2:"L'ancre pique, attention aux doigts",pourquoi:"À partir de là, le bateau n'est presque plus tenu : le skipper doit le savoir tout de suite."},
   {id:"coincee",q:"L'ancre refuse de remonter. Premier réflexe ?",bon:"On arrête le guindeau et on prévient le skipper",faux1:"On insiste, elle finira par céder",faux2:"On coupe la chaîne",pourquoi:"Forcer peut casser le guindeau. Le skipper se place au-dessus de l'ancre, puis essaie sous un autre angle."},
   {id:"doigts",q:"La chaîne coince dans le guindeau. Tu :",bon:"Fais tout arrêter, sans y mettre les doigts",faux1:"La débloques vite à la main",faux2:"Donnes un coup de pied dedans",pourquoi:"Une chaîne en tension ne prévient pas. Mains et pieds restent loin."}]},
 {id:"orin",nom:"L'orin et les pièges",icone:"🎣",intro:"Le petit cordage qui évite de perdre une ancre, et le grand classique des ports grecs.",
  fiches:[],
  quiz:[
   {id:"def",q:"C'est quoi, un orin ?",bon:"Un cordage entre l'ancre et une bouée",faux1:"Un poisson de la mer Ionienne",faux2:"Le trou où passe la chaîne",pourquoi:"La bouée flotte à la verticale de l'ancre."},
   {id:"role",q:"À quoi sert l'orin ?",bon:"À dégager l'ancre si elle se coince",faux1:"À mettre plus de chaîne",faux2:"À attacher l'annexe",pourquoi:"On tire l'ancre par l'autre bout, et elle bascule. Il montre aussi aux voisins où elle est."},
   {id:"quand",q:"Quand installe-t-on l'orin ?",bon:"Avant de mouiller l'ancre",faux1:"Quand l'ancre est coincée",faux2:"Le lendemain matin",pourquoi:"Une fois l'ancre coincée au fond, il est trop tard."},
   {id:"long",q:"Le risque avec un orin trop long ?",bon:"Il se prend dans une hélice",faux1:"L'ancre remonte toute seule",faux2:"La bouée s'ennuie",pourquoi:"Sa longueur idéale est la profondeur, pas plus."},
   {id:"croisee",q:"Au port, ton ancre remonte avec la chaîne du voisin. On fait quoi ?",bon:"On reste calme et on dégage sa chaîne avec un bout",faux1:"On tire plus fort que lui",faux2:"On part avec, il suivra",pourquoi:"Cela arrive souvent en Grèce, où chacun pose son ancre devant le quai. On soutient sa chaîne avec un bout, on libère la nôtre, puis on relâche la sienne."}]}];

/* ---------- séries « gestes du bord » du grand quiz (v1.29) ----------
   Thèmes choisis par François le 24/12/2026, relus le 25/12, avec « port » et « virer »
   demandées ce jour-là. Se corrigent comme
   les séries du mouillage (mode d'emploi en tête de QUIZ_MOUILLAGE).
   Sources lues le 24/12/2026 : bateaux.com (cul à quai, winch, orages), yacht.de (particularités de la
   Grèce, manœuvres de port, catamaran de location, enrouleur, croisière au départ de Lefkada),
   Figaro Nautisme (annexe, lire le vent, se baigner du bateau), FFVoile (moteur d'annexe), MAIF
   (hisser et affaler), theyachtmarket.com (winchs), Filovent (orage), ANSES (méduses, vives),
   manuel MSD (oursins).
   À vérifier avec le skipper ou le loueur : qui conduit l'annexe, winchs électriques ou non. */
const QUIZ_GESTES=[
 {id:"quai",nom:"Quai à la grecque",icone:"🏘️",intro:"L'arrière au quai, l'ancre devant, et la taverne à trois pas.",
  fiches:[],
  quiz:[
   {id:"avant",q:"Au quai du village, ni bouée ni amarre fixe devant. Qu'est-ce qui retient l'avant du bateau ?",bon:"Notre ancre, posée avant de reculer",faux1:"Les pare-battages",faux2:"Une amarre tenue par le serveur de la taverne",pourquoi:"On pose l'ancre au large du quai, puis on recule en laissant filer la chaîne. Si le vent vient de travers, on la pose légèrement au vent."},
   {id:"hauteurs",q:"À quelle distance du quai pose-t-on l'ancre ?",bon:"Environ 6 fois la hauteur d'eau",faux1:"Une fois la hauteur d'eau",faux2:"Au pied du quai, pour la surveiller",pourquoi:"Dans 5 m d'eau, environ 30 m. Trop près, elle tient mal. Le skipper ajuste selon la place et le vent."},
   {id:"preparer",q:"Quand prépare-t-on les amarres et les pare-battages ?",bon:"Avant d'entrer dans le port",faux1:"Une fois l'arrière contre le quai",faux2:"Après l'apéro",pourquoi:"Dans le port, tout va vite et la place manque. Mieux vaut avoir les mains libres."},
   {id:"auvent",q:"Le vent pousse le bateau de côté. Quelle amarre passe-t-on en premier ?",bon:"Celle du côté d'où vient le vent",faux1:"Celle du côté opposé au vent",faux2:"La plus neuve, pour la photo",pourquoi:"Elle empêche le vent de nous pousser sur le voisin. En partant, c'est l'inverse : on la largue en dernier."},
   {id:"croiser",q:"Amarré, l'arrière se balance de gauche à droite. L'astuce ?",bon:"Croiser les deux amarres arrière",faux1:"N'en garder qu'une",faux2:"Demander à tout le monde de ne plus bouger",pourquoi:"Chaque amarre va du bateau vers l'autre côté sur le quai : elles forment un X et freinent le balancement. Le skipper regarde d'abord si rien ne gêne à l'arrière."}]},
 {id:"port",nom:"Arriver au port",icone:"🛟",intro:"La manœuvre la plus stressante de la semaine. Préparée, elle devient presque ennuyeuse.",
  fiches:[],
  quiz:[
   {id:"briefing",q:"Juste avant d'entrer dans le port, on fait un briefing tous ensemble. À quoi sert-il ?",bon:"À se détendre et à prévoir ce qui peut arriver",faux1:"À choisir la taverne",faux2:"À désigner un coupable à l'avance",pourquoi:"Qui fait quoi, de quel côté, et quoi faire si ça ne se passe pas comme prévu : quand tout est dit avant, tout le monde est plus calme. C'est le moment de poser ses questions."},
   {id:"allure",q:"À quelle vitesse approche-t-on du quai ?",bon:"Doucement, mais en gardant de quoi manœuvrer",faux1:"Vite, pour être débarrassé",faux2:"Presque à l'arrêt, pour ne prendre aucun risque",pourquoi:"Trop vite, le moindre choc casse. Trop lent, le bateau ne répond plus et le vent le pousse où il veut. Le skipper garde juste assez de vitesse."},
   {id:"rater",q:"Devant notre place au port, une rafale nous met de travers. Le bon réflexe ?",bon:"Ressortir et recommencer",faux1:"Accélérer pour finir quand même",faux2:"Repousser le voisin avec les pieds",pourquoi:"Recommencer n'est pas un échec : tous les bons skippers le font."},
   {id:"anneau",q:"Quelqu'un prend notre amarre sur le quai. Que lui demande-t-on ?",bon:"De la passer dans l'anneau et de nous la rendre",faux1:"De tirer de toutes ses forces",faux2:"De la garder à la main jusqu'à demain",pourquoi:"Le bout revient à bord : on le règle, puis on le largue au départ, sans descendre à terre."},
   {id:"aleau",q:"En pleine marche arrière, une amarre tombe à l'eau. Tu :",bon:"Préviens le skipper tout de suite, très fort",faux1:"La ramasses discrètement plus tard",faux2:"Sautes à l'eau la chercher",pourquoi:"Une amarre prise dans l'hélice bloque le moteur au pire moment. Le skipper met au point mort, puis on la remonte."}]},
 {id:"annexe",nom:"L'annexe",icone:"🚤",intro:"Notre taxi entre le bateau et la plage. Petit bateau, vrais risques.",
  fiches:[],
  quiz:[
   {id:"monter",q:"Comment monte-t-on dans l'annexe ?",bon:"Un par un, les sacs passés à part",faux1:"Tous ensemble, pour l'équilibre",faux2:"En sautant, c'est plus élégant",pourquoi:"Une première personne monte et stabilise. On démarre une fois tout le monde assis, gilet déjà mis."},
   {id:"lanceur",q:"Avant de tirer sur le lanceur du moteur, on vérifie :",bon:"Point mort, coupe-circuit, hélice dans l'eau",faux1:"Marche avant, pour partir plus vite",faux2:"Que tout le monde regarde",pourquoi:"Si une vitesse est enclenchée, l'annexe part d'un coup et quelqu'un peut tomber. Le moteur est bien descendu : il ne tourne jamais l'hélice hors de l'eau."},
   {id:"cordon",q:"Le cordon du coupe-circuit, tu l'attaches où ?",bon:"À toi, si c'est toi qui pilotes",faux1:"À la poignée du moteur",faux2:"Au sac des courses",pourquoi:"Si le pilote tombe à l'eau, le cordon s'arrache et le moteur s'arrête. L'annexe ne lui revient pas dessus."},
   {id:"neuf",q:"On est 9 à terre après le dîner. On rentre comment ?",bon:"En plusieurs voyages, gilets mis",faux1:"Tous d'un coup, en se serrant",faux2:"À la nage, ça réveille",pourquoi:"La charge maximale est écrite sur la plaque de l'annexe. Et celui qui pilote n'a pas bu."},
   {id:"nuit",q:"On part dîner à terre, retour de nuit. Que vérifie-t-on en quittant le bateau ?",bon:"Que le feu blanc de mouillage est allumé",faux1:"Que les feux rouge et vert sont allumés",faux2:"Que la musique tourne encore",pourquoi:"Les autres nous voient, et nous retrouvons notre bateau dans le noir. On emporte aussi une lampe."}]},
 {id:"baignade",nom:"Baignade et petites bêtes",icone:"🏊",intro:"Pour que le seul souvenir soit la couleur de l'eau. Ces conseils ne remplacent pas un avis médical.",
  fiches:[],
  quiz:[
   {id:"echelle",q:"Avant le premier plongeon, que met-on à l'eau ?",bon:"L'échelle",faux1:"L'annexe, moteur en marche",faux2:"Les glaçons",pourquoi:"Sans elle, remonter à bord est bien plus dur, surtout fatigué. On vérifie aussi la profondeur avant de plonger."},
   {id:"garde",q:"Tout le monde veut se baigner en même temps. On fait comment ?",bon:"Une personne reste à bord et surveille",faux1:"Tout le monde saute, le bateau est ancré",faux2:"On laisse un mot sur la table",pourquoi:"Elle voit les bateaux qui passent et le nageur qui dérive avec le courant. On se relaie."},
   {id:"meduse",q:"Une méduse t'a piqué. On rince avec :",bon:"De l'eau de mer",faux1:"De l'eau douce",faux2:"Un fond d'ouzo",pourquoi:"L'eau douce est déconseillée, et on ne frotte pas. Malaise ou difficulté à respirer : appeler le 112."},
   {id:"vive",q:"Tu marches dans le sable et ça pique très fort : sans doute une vive. On soulage avec :",bon:"De l'eau chaude, 42 °C au plus",faux1:"Des glaçons",faux2:"Du citron et de l'huile d'olive",pourquoi:"On teste avec la main : bien chaude, jamais brûlante. Malaise : appeler le 112. Avec des chaussures d'eau, on évite le problème."},
   {id:"oursin",q:"Tu as posé le pied sur un oursin. Et maintenant ?",bon:"On retire les épines sans attendre",faux1:"On attend qu'elles sortent toutes seules",faux2:"On retrouve l'oursin pour s'excuser",pourquoi:"Sans creuser, puis on désinfecte. Si une épine est enfoncée profondément, on va voir un médecin."}]},
 {id:"winch",nom:"Les winchs",icone:"🌀",intro:"Ces gros tambours en métal tirent bien plus fort que toi. À manier sur consigne du skipper.",
  fiches:[],
  quiz:[
   {id:"sens",q:"Vu de dessus, dans quel sens enroule-t-on le bout sur un winch ?",bon:"Celui des aiguilles d'une montre",faux1:"L'inverse des aiguilles d'une montre",faux2:"En huit, comme sur un taquet",pourquoi:"Dans l'autre sens, le tambour tourne tout seul et ne retient rien. Dans le doute, on le fait tourner à la main."},
   {id:"choque",q:"« Choque l'écoute ! » Tu :",bon:"Donnes du mou en gardant le contrôle",faux1:"Retires tous les tours d'un coup",faux2:"Trinques avec ton voisin",pourquoi:"Choquer, c'est relâcher. Si on retire les tours, le bout part très vite et brûle les mains."},
   {id:"main",q:"Pour donner du mou sans à-coup, ta main sur le winch est :",bon:"La paume à plat contre les tours",faux1:"Les doigts glissés entre les tours",faux2:"Dans ta poche",pourquoi:"La paume retient les tours, l'autre main relâche peu à peu. Des doigts entre les tours se font coincer."},
   {id:"coince",q:"La manivelle devient très dure d'un coup. Tu :",bon:"Arrêtes et cherches ce qui coince",faux1:"Appelles quelqu'un pour forcer à deux",faux2:"Lui parles gentiment",pourquoi:"Un winch est assez puissant pour déchirer une voile. On regarde en l'air, puis on prévient le skipper."},
   {id:"manivelle",q:"Tu as fini de tourner. La manivelle, tu en fais quoi ?",bon:"Tu la ranges à sa place",faux1:"Tu la laisses sur le winch",faux2:"Tu la poses sur le pont",pourquoi:"Oubliée, elle tombe à l'eau ou blesse quelqu'un si le winch se met à tourner."}]},
 {id:"voiles",nom:"Les voiles",icone:"🪁",intro:"Hisser, rouler, comprendre ce qu'elles racontent.",
  fiches:[],
  quiz:[
   {id:"face",q:"Pour hisser la grand-voile, le bateau est :",bon:"Face au vent, ou presque",faux1:"Le vent dans le dos",faux2:"Amarré à la taverne",pourquoi:"Face au vent, la voile ne se gonfle pas : elle monte sans se coincer."},
   {id:"ecoute",q:"Et l'écoute de grand-voile, pendant qu'on hisse ?",bon:"Bien relâchée",faux1:"Tendue à fond",faux2:"Rangée dans son sac",pourquoi:"Tendue, elle retient la voile vers le bas et le vent la gonfle trop tôt."},
   {id:"lattes",q:"La grand-voile monte. Que surveille-t-on en l'air ?",bon:"Que les lattes ne se prennent pas dans les lazy-jacks",faux1:"Que l'ancre monte en même temps",faux2:"Que la voile soit bien repassée",pourquoi:"Les lattes raidissent la voile, les lazy-jacks sont les cordages qui la guident. Si ça accroche, on crie stop."},
   {id:"rouler",q:"On roule le génois. Son écoute, on la :",bon:"Relâche, en gardant une légère tension",faux1:"Tend à fond au winch",faux2:"Détache de la voile",pourquoi:"Trop tendue, la voile ne se roule pas. Sans aucune tension, elle se roule en faisant des plis."},
   {id:"faseye",q:"« Le génois faseye. » Ça veut dire :",bon:"Il bat au vent comme un drapeau",faux1:"Il est gonflé au maximum",faux2:"Il est déchiré",pourquoi:"Il ne tire plus. On tend un peu l'écoute, ou le barreur s'écarte du vent."}]},
 {id:"virer",nom:"Virer et empanner",icone:"🔄",intro:"Changer de côté sans perdre ni sa vitesse, ni son chapeau.",
  fiches:[],
  quiz:[
   {id:"face",q:"Dans un virement de bord, qu'est-ce qui passe face au vent ?",bon:"L'avant du bateau",faux1:"L'arrière du bateau",faux2:"Le skipper, pour réfléchir",pourquoi:"Virer : l'avant passe face au vent. Empanner : c'est l'arrière, avec le vent dans le dos."},
   {id:"pare",q:"« Paré à virer ? » Quand réponds-tu « Paré ! » ?",bon:"Quand ton écoute est prête et ton poste dégagé",faux1:"Tout de suite, pour faire plaisir",faux2:"Une fois le virement terminé",pourquoi:"Le skipper ne tourne qu'après la réponse de chacun. Pas prêt ? On le dit aussi."},
   {id:"genois",q:"On vire. Quand relâche-t-on l'écoute de génois ?",bon:"Au signal, quand l'avant passe face au vent",faux1:"Bien avant de commencer à tourner",faux2:"Une fois arrivés au port",pourquoi:"Trop tôt, le bateau perd son élan. Sur un catamaran, on attend parfois que le vent pousse le génois à l'envers : il aide à finir de tourner."},
   {id:"elan",q:"En plein virement, le catamaran s'arrête face au vent. Comment l'éviter ?",bon:"Prendre de la vitesse avant de tourner",faux1:"Tourner la barre d'un coup sec",faux2:"Mettre tout le monde à l'avant",pourquoi:"Un catamaran perd vite son élan, et une barre trop braquée le freine. Au besoin, le skipper aide avec un moteur."},
   {id:"centrer",q:"Avant d'empanner, que fait-on de la grand-voile ?",bon:"On la ramène vers le milieu avec l'écoute",faux1:"On la relâche en grand",faux2:"On la laisse, elle sait ce qu'elle fait",pourquoi:"La bôme traverse alors sur un petit trajet, sans claquer. On relâche ensuite l'écoute en douceur, tête baissée tout du long."}]},
 {id:"souffle",nom:"D'où ça souffle ?",icone:"🍃",intro:"Lire le vent sur l'eau et dans le ciel, sans aucun écran.",
  fiches:[],
  quiz:[
   {id:"heure",q:"L'été autour de Lefkada, le vent se lève le plus souvent :",bon:"En fin de matinée",faux1:"Au lever du soleil",faux2:"À l'heure du digestif",pourquoi:"Il vient souvent du nord-ouest, force 3 à 4, et tombe vers 18 h. C'est une habitude, pas une promesse : on lit la météo chaque jour."},
   {id:"risee",q:"Une tache sombre et ridée glisse sur l'eau vers nous. C'est :",bon:"Une risée : du vent qui arrive",faux1:"Un haut-fond",faux2:"Un banc de sardines pressées",pourquoi:"Le vent ride l'eau et l'assombrit. On prévient la personne à la barre quelques secondes avant."},
   {id:"moutons",q:"La mer se couvre de petites crêtes blanches, les « moutons ». Le vent souffle :",bon:"À une dizaine de nœuds, ou plus",faux1:"À moins de 5 nœuds",faux2:"Dans une bergerie",pourquoi:"Quelques moutons : une bonne brise pour naviguer. S'il y en a partout, il est temps de penser à réduire la voile."},
   {id:"apparent",q:"Pas un souffle d'air, on avance au moteur, et tu sens du vent de face. Pourquoi ?",bon:"C'est le bateau qui avance",faux1:"Le vent vient de se lever",faux2:"Le skipper soupire",pourquoi:"Le vent ressenti à bord mélange le vrai vent et celui de notre vitesse. On l'appelle le vent apparent."},
   {id:"orage",q:"Au mouillage, le ciel noircit et ça gronde. On fait quoi ?",bon:"Tout le monde à bord, plus de baignade ni d'annexe",faux1:"On finit la baignade, on est déjà mouillés",faux2:"On file en annexe à la taverne",pourquoi:"Un orage peut lever d'un coup des rafales très fortes. Le skipper surveille l'ancre et les voisins."}]}];

/* Rangement des séries à l'écran. L'ordre est aussi celui de « Série suivante ».
   Toute nouvelle série doit figurer ici, une seule fois (vérifié par les tests). */
const QUIZ_FAMILLES=[
 {id:"f-mouillage",nom:"Mouillage et quai",icone:"⚓",series:["chaine","poser","relever","orin","quai","port"]},
 {id:"f-voile",nom:"Voiles et vent",icone:"⛵",series:["voiles","virer","winch","souffle","vent"]},
 {id:"f-eau",nom:"À l'eau",icone:"🏖️",series:["annexe","baignade"]},
 {id:"f-bord",nom:"La vie à bord",icone:"🧭",series:["vocab","manoeuvres","noeuds","roles","bord","quiz"]}];
