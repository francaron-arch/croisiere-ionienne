/* =====================================================================
   brevet.js : CONTENU des rubriques du « Brevet du mousse » (données pures, aucun code).

   Sommaire
   - BREV_RUBRIQUES ... six rubriques : des fiches à lire, puis des questions pour le badge
     vocab (mots du bord), manoeuvres, noeuds, roles (à la manœuvre), vent (vent et allures),
     bord (eau, toilettes, électricité, gaz, pompes, moteurs)
   - QUIZ_MOUILLAGE ... quatre séries du grand quiz : chaine, poser, relever, orin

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
   PAS ENCORE RELUES par le skipper (24/12/2026) : à corriger librement ici.
   Une fois relues : retirer « relu:false » (et « sur:false » de la fiche), qui l'annoncent à l'écran.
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
 {id:"chaine",nom:"La chaîne",icone:"⛓️",intro:"Combien en mettre, et pourquoi ce n'est jamais au hasard.",relu:false,
  fiches:[],
  quiz:[
   {id:"nuit",q:"On passe la nuit au mouillage, par temps calme. Combien de chaîne ?",bon:"6 à 7 fois la hauteur",faux1:"2 fois la hauteur",faux2:"De quoi toucher le fond",pourquoi:"Pour une courte pause, 4 à 5 fois. Si le vent monte, davantage. Le skipper tranche."},
   {id:"davier",q:"Cette hauteur se mesure du fond jusqu'où ?",bon:"Au davier, là où la chaîne quitte le bateau",faux1:"À la surface de l'eau",faux2:"En haut du mât",pourquoi:"On ajoute donc la hauteur du davier à la profondeur, 1 m par exemple."},
   {id:"calcul",q:"4 m d'eau, davier 1 m au-dessus. On met 6 fois la hauteur. Combien de mètres ?",bon:"30 m",faux1:"24 m",faux2:"10 m",pourquoi:"(4 + 1) × 6 = 30. Avec 24 m, tu as oublié le davier."},
   {id:"plat",q:"Pourquoi plus de chaîne tient-il mieux ?",bon:"Elle tire plus à plat sur l'ancre",faux1:"Elle freine le vent",faux2:"Elle fait peur aux voisins",pourquoi:"Si la chaîne tire vers le haut, elle finit par arracher l'ancre."},
   {id:"evitage",q:"Alors pourquoi ne pas mettre toute la chaîne partout ?",bon:"Le bateau tourne plus large et peut toucher les voisins",faux1:"La chaîne s'use au soleil",faux2:"Le bateau coulerait de l'avant",pourquoi:"Ce cercle s'appelle l'évitage. Dans une baie pleine, il décide de tout."}]},
 {id:"poser",nom:"Poser l'ancre",icone:"⚓",intro:"Du bon endroit jusqu'au feu qu'on allume pour la nuit.",relu:false,
  fiches:[],
  quiz:[
   {id:"sable",q:"Où pose-t-on l'ancre ?",bon:"Dans une tache de sable",faux1:"Dans l'herbier, c'est plus mou",faux2:"Sur la roche, c'est plus solide",pourquoi:"L'herbier est fragile et tient mal. Sur la roche, l'ancre se coince ou lâche."},
   {id:"reculer",q:"La chaîne est sortie. Et maintenant ?",bon:"On recule au moteur, doucement puis plus fort",faux1:"On coupe tout, apéro",faux2:"On avance pour tendre la chaîne",pourquoi:"C'est le vrai test : si l'ancre lâche maintenant, elle aurait lâché cette nuit."},
   {id:"reperes",q:"Comment savoir que le bateau ne bouge pas ?",bon:"Repères à terre et alarme de mouillage",faux1:"Le skipper a l'air détendu",faux2:"La chaîne ne fait pas de bruit",pourquoi:"On aligne deux choses à terre, un arbre et une maison par exemple. Si l'alignement s'ouvre peu à peu, on prévient le skipper."},
   {id:"patte",q:"Sur un catamaran au mouillage, la patte d'oie sert à :",bon:"Limiter les embardées et soulager le guindeau",faux1:"Hisser l'annexe",faux2:"Éloigner les canards",pourquoi:"C'est un cordage en V entre les deux coques et la chaîne."},
   {id:"feu",q:"Il fait nuit, on dort à l'ancre. Quel feu allumer ?",bon:"Un feu blanc visible de partout",faux1:"Les feux rouge et vert",faux2:"Aucun, ça attire les moustiques",pourquoi:"Rouge et vert disent « j'avance ». Le feu blanc dit « je suis là, je ne bouge pas »."}]},
 {id:"relever",nom:"Relever l'ancre",icone:"🏗️",intro:"Quand remonter la chaîne, et comment le faire sans casse.",relu:false,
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
 {id:"orin",nom:"L'orin et les pièges",icone:"🎣",intro:"Le petit cordage qui évite de perdre une ancre, et le grand classique des ports grecs.",relu:false,
  fiches:[],
  quiz:[
   {id:"def",q:"C'est quoi, un orin ?",bon:"Un cordage entre l'ancre et une bouée",faux1:"Un poisson de la mer Ionienne",faux2:"Le trou où passe la chaîne",pourquoi:"La bouée flotte à la verticale de l'ancre."},
   {id:"role",q:"À quoi sert l'orin ?",bon:"À dégager l'ancre si elle se coince",faux1:"À mettre plus de chaîne",faux2:"À attacher l'annexe",pourquoi:"On tire l'ancre par l'autre bout, et elle bascule. Il montre aussi aux voisins où elle est."},
   {id:"quand",q:"Quand installe-t-on l'orin ?",bon:"Avant de mouiller l'ancre",faux1:"Quand l'ancre est coincée",faux2:"Le lendemain matin",pourquoi:"Une fois l'ancre coincée au fond, il est trop tard."},
   {id:"long",q:"Le risque avec un orin trop long ?",bon:"Il se prend dans une hélice",faux1:"L'ancre remonte toute seule",faux2:"La bouée s'ennuie",pourquoi:"Sa longueur idéale est la profondeur, pas plus."},
   {id:"croisee",q:"Au port, ton ancre remonte avec la chaîne du voisin. On fait quoi ?",bon:"On reste calme et on dégage sa chaîne avec un bout",faux1:"On tire plus fort que lui",faux2:"On part avec, il suivra",pourquoi:"Cela arrive souvent en Grèce, où chacun pose son ancre devant le quai. On soutient sa chaîne avec un bout, on libère la nôtre, puis on relâche la sienne."}]}];
