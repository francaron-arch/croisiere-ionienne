/* =====================================================================
   securite.js : CONTENU de l'onglet Infos « Sécurité » (données pures, aucun code).

   Sommaire
   - SEC_REFLEXES ... six fiches d'urgence, lisibles sans réseau
   - SEC_REGLES ..... règles de vie à bord
   - SEC_VHF_* ...... droit d'utiliser la radio, canaux, les trois mots, touche de détresse
   - SEC_MESSAGES ... exemples à lire (les {champs} viennent de la fiche du bateau)
   - SEC_ALPHABET ... alphabet radio
   - BOAT_CHAMPS .... champs de la fiche du bateau (remplie par le skipper dans l'appli)
   - SEC_QUIZ, SEC_ORDRES ... questions du jeu « Brevet du mousse »

   Règle : ni HTML, ni fonction, ni tableau directement dans un tableau (Firestore les refuse),
   et un identifiant stable par élément. Ne remplace ni le briefing du skipper ni la
   documentation du bateau. Sources : ANFR (manuel CRR), SNSM, OMI A.814, règlement des
   radiocommunications art. 30.2. Canaux grecs : sources non officielles, marqués « à vérifier ».
   ===================================================================== */

const SEC_REFLEXES=[
 {id:"homme",icone:"🛟",titre:"Homme à la mer",note:"Personne ne saute à l'eau sans ordre du skipper.",etapes:[
  "Crier « Un homme à la mer ! »",
  "Une personne le montre du doigt et ne le quitte plus des yeux",
  "Lancer la bouée ou tout ce qui flotte",
  "Appuyer sur la touche MOB du GPS",
  "Le skipper manœuvre. Si on le perd de vue ou qu'on ne peut pas le remonter : MAYDAY",
  "Près de la personne : les deux hélices arrêtées (moteurs débrayés ou coupés)",
  "À bord : allonger, couvrir, ne pas frictionner, demander un avis médical"]},
 {id:"feu",icone:"🔥",titre:"Incendie",note:"Jamais d'eau sur l'huile ou l'électricité.",etapes:[
  "Crier « Au feu ! », gilets, tout le monde dehors",
  "Couper le gaz et les moteurs",
  "Extincteur à la base des flammes, couverture anti-feu pour la cuisine",
  "Feu moteur : ne pas ouvrir grand la trappe",
  "Si le feu ne s'éteint pas tout de suite : MAYDAY"]},
 {id:"eau",icone:"💧",titre:"Voie d'eau",note:"",etapes:[
  "Prévenir le skipper",
  "Pomper (pompes de cale)",
  "Chercher d'où ça vient : passe-coques, vannes, tuyaux",
  "Fermer la vanne ou boucher (pinoche, linge)",
  "Gilets. MAYDAY si l'eau gagne, PAN PAN si elle est maîtrisée mais qu'il faut de l'aide"]},
 {id:"abandon",icone:"🚨",titre:"Abandon du bateau",note:"Seulement sur ordre du skipper. Tant que le bateau flotte, on reste à bord.",etapes:[
  "MAYDAY, gilets, vêtements",
  "Prendre eau, VHF portable, téléphones étanches, fusées, médicaments",
  "Attacher le radeau au bateau avant de le mettre à l'eau, puis tirer le bout pour le gonfler",
  "Embarquer, compter, rester ensemble"]},
 {id:"derape",icone:"⚓",titre:"Le mouillage dérape",note:"Ni mains ni pieds près de la chaîne et du guindeau.",etapes:[
  "Réveiller le skipper, tout le monde sur le pont",
  "Surveiller la côte et les voisins, annoncer les distances",
  "Le skipper démarre les moteurs et remonte l'ancre"]},
 {id:"blesse",icone:"⛑️",titre:"Blessé ou coup de chaleur",note:"",etapes:[
  "Protéger, puis prévenir le skipper",
  "Choc à la tête ou au dos : ne pas déplacer",
  "Saignement : appuyer fort avec un linge propre",
  "Coup de chaleur (confusion, peau brûlante) : ombre, linges mouillés, boire si la personne est consciente",
  "Appeler le 112, ou PAN PAN à la VHF (MAYDAY si la vie est en danger)"]}];

const SEC_REGLES=[
 {id:"gilets",icone:"🦺",titre:"Gilets",texte:"La nuit, par gros temps, en annexe, et dès que le skipper le demande."},
 {id:"deplacer",icone:"🚶",titre:"Se déplacer",texte:"Une main pour le bateau. Attention à la bôme. On ne va pas seul à l'avant de nuit ou par mer formée."},
 {id:"soleil",icone:"☀️",titre:"Soleil et chaleur",texte:"Boire souvent, chapeau, ombre aux heures chaudes."},
 {id:"baignade",icone:"🏊",titre:"Baignade",texte:"Prévenir quelqu'un, jamais avec les moteurs en route, échelle descendue, attention aux bateaux qui passent."},
 {id:"annexe",icone:"🚤",titre:"Annexe",texte:"Gilet, coupe-circuit attaché au pilote, rien qui traîne près de l'hélice, lampe la nuit."},
 {id:"gaz",icone:"🔥",titre:"Gaz",texte:"Fermer le robinet après chaque usage. Odeur de gaz : pas de flamme, prévenir le skipper."},
 {id:"feu",icone:"🚭",titre:"Feu",texte:"Pas de flamme ni de cigarette près du carburant. On fume sous le vent, jamais à l'intérieur."},
 {id:"winchs",icone:"🪢",titre:"Winchs",texte:"Sur consigne seulement, doigts à l'écart, cheveux attachés."},
 {id:"guindeau",icone:"⚓",titre:"Guindeau",texte:"Réservé au skipper ou à la personne qu'il a formée."}];

const SEC_VHF_DROIT=[
 {id:"certificat",texte:"Hors des eaux françaises, l'ANFR indique qu'il faut un certificat au moins équivalent au CRR pour utiliser la VHF. Le permis plaisance ne suffit pas."},
 {id:"grece",texte:"En Grèce, des loueurs demandent qu'au moins une personne à bord ait ce certificat (à vérifier avec le loueur)."},
 {id:"detresse",texte:"En détresse, un navire peut utiliser tous les moyens pour appeler à l'aide : chaque mousse apprend le MAYDAY."},
 {id:"essai",texte:"Jamais d'essai de détresse sur une vraie radio."}];

const SEC_CANAUX=[
 {id:"c16",canal:"16",usage:"Détresse et appel. Écoute permanente.",sur:true},
 {id:"c70",canal:"70",usage:"Alerte numérique (ASN) seulement, jamais à la voix",sur:true},
 {id:"cbateaux",canal:"06, 08, 72, 77",usage:"Entre bateaux",sur:false},
 {id:"c12",canal:"12",usage:"Police portuaire grecque",sur:false},
 {id:"c69",canal:"69",usage:"Marina de Lefkada (Lefkas Marina)",sur:false}];

const SEC_MOTS=[
 {id:"mayday",mot:"MAYDAY",quand:"Danger grave et immédiat pour le bateau ou une vie"},
 {id:"panpan",mot:"PAN PAN",quand:"Urgence, sans danger immédiat"},
 {id:"securite",mot:"SÉCURITÉ",quand:"Prévenir les autres d'un danger pour la navigation ou la météo"}];

const SEC_ASN=[
 {id:"capot",texte:"Soulever le capot rouge DISTRESS"},
 {id:"maintenir",texte:"Maintenir le bouton (souvent 5 secondes, à vérifier sur la VHF du bord)"},
 {id:"voix",texte:"Puis lire le MAYDAY sur le canal 16, à pleine puissance"},
 {id:"fausse",texte:"Fausse alerte : ne pas se taire. L'annuler sur la radio si elle le propose, puis le dire sur le canal 16"}];

/* Exemples entièrement rédigés. Les situations et positions sont inventées pour l'exercice.
   « dit » : ce qu'on lit à la radio, en anglais ; « sens » : la traduction. */
const SEC_MESSAGES=[
 {id:"port",titre:"Appeler un port",canal:"Canal du port (ex. 69, Lefkas Marina)",situation:"On arrive en fin d'après-midi et on demande une place.",lignes:[
  {id:"p1",qui:"nous",dit:"Lefkas Marina, Lefkas Marina, this is {nom}, {nom}. Over.",sens:"Marina de Lefkada, ici {nom}. À vous."},
  {id:"p2",qui:"eux",dit:"{nom}, this is Lefkas Marina. Go ahead. Over.",sens:"{nom}, ici la marina. Parlez."},
  {id:"p3",qui:"nous",dit:"Lefkas Marina, {nom}. We are a twelve metre catamaran, {pers} persons on board. We request a berth for tonight, and water. Over.",sens:"Catamaran de douze mètres, {pers} à bord. Nous demandons une place pour ce soir, et de l'eau."},
  {id:"p4",qui:"eux",dit:"{nom}, we have a berth for you. Call us at the entrance. Over.",sens:"Nous avons une place. Rappelez-nous à l'entrée."},
  {id:"p5",qui:"nous",dit:"Lefkas Marina, {nom}. Roger, we will call at the entrance. Thank you. Out.",sens:"Bien reçu, nous rappellerons à l'entrée. Merci. Terminé."}]},
 {id:"mayday",titre:"MAYDAY : voie d'eau",canal:"Canal 16, pleine puissance",situation:"L'eau monte dans une coque, au sud de Meganisi.",lignes:[
  {id:"m1",qui:"nous",dit:"MAYDAY, MAYDAY, MAYDAY.",sens:"Détresse."},
  {id:"m2",qui:"nous",dit:"This is {nom}, {nom}, {nom}. Call sign {indicatif}. MMSI {mmsi}.",sens:"Ici {nom}, indicatif, numéro MMSI."},
  {id:"m3",qui:"nous",dit:"MAYDAY {nom}, call sign {indicatif}, MMSI {mmsi}.",sens:"On redit qui est en détresse."},
  {id:"m4",qui:"nous",dit:"My position is two miles south of Meganisi, 38 degrees 35 minutes north, 020 degrees 45 minutes east.",sens:"Position : deux milles au sud de Meganisi."},
  {id:"m5",qui:"nous",dit:"We are taking on water. We require immediate assistance.",sens:"Voie d'eau, besoin d'aide immédiate."},
  {id:"m6",qui:"nous",dit:"{pers} persons on board. White catamaran, twelve metres. Over.",sens:"{pers} à bord, catamaran blanc de douze mètres."}]},
 {id:"panpan",titre:"PAN PAN : panne de moteurs",canal:"Canal 16",situation:"Les deux moteurs sont arrêtés, on dérive lentement. Personne n'est en danger immédiat.",lignes:[
  {id:"n1",qui:"nous",dit:"PAN PAN, PAN PAN, PAN PAN. All stations, all stations, all stations.",sens:"Urgence, à tous."},
  {id:"n2",qui:"nous",dit:"This is {nom}, {nom}, {nom}. Call sign {indicatif}. MMSI {mmsi}.",sens:"Ici {nom}."},
  {id:"n3",qui:"nous",dit:"My position is one mile west of Kalamos. Both engines failed, we are drifting.",sens:"Un mille à l'ouest de Kalamos, moteurs en panne, nous dérivons."},
  {id:"n4",qui:"nous",dit:"We require a tow. {pers} persons on board. Over.",sens:"Besoin d'un remorquage."}]},
 {id:"securite",titre:"SÉCURITÉ : objet flottant",canal:"Annonce sur le 16",situation:"Un gros tronc flotte sur la route entre Meganisi et Kalamos.",lignes:[
  {id:"s1",qui:"nous",dit:"SECURITE, SECURITE, SECURITE. All stations, all stations, all stations.",sens:"Avis de sécurité, à tous (se prononce « sécurité »)."},
  {id:"s2",qui:"nous",dit:"This is {nom}. Large floating log, one mile east of Meganisi. Danger to navigation. Out.",sens:"Gros tronc flottant à un mille à l'est de Meganisi."}]}];

const SEC_ALPHABET="Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu";

/* Jeu « Alphabet radio » : les mauvaises réponses commencent par la même lettre que la bonne,
   pour qu'on ne devine pas à l'initiale. Aucun mot de l'alphabet radio ici. */
const SEC_LEURRES={A:["Ancre","Avocat","Amarre"],B:["Bouée","Banane","Bâbord"],C:["Cordage","Citron","Cabine"],D:["Dauphin","Drisse","Dorade"],
 E:["Encre","Escale","Espadon"],F:["Fanion","Figue","Filet"],G:["Gouvernail","Gilet","Grappin"],H:["Hublot","Hauban","Homard"],I:["Iode","Iguane","Igloo"],
 J:["Jumelles","Jetée","Jambon"],K:["Kayak","Kiwi","Koala"],L:["Lagon","Lanterne","Latte"],M:["Mouette","Melon","Mouillage"],N:["Nageoire","Noix","Nuage"],
 O:["Olive","Orage","Oursin"],P:["Pagaie","Poulpe","Pastis"],Q:["Quille","Quai","Quiche"],R:["Rame","Récif","Radeau"],S:["Sardine","Sel","Safran"],
 T:["Tuba","Taquet","Tomate"],U:["Ukulélé","Urne","Usine"],V:["Vague","Voile","Varech"],W:["Wagon","Wallaby","Wasabi"],X:["Xénon","Xylophone","Xérès"],
 Y:["Yaourt","Yole","Yeti"],Z:["Zeste","Zodiac","Zigzag"]};

/* Fiche du bateau. « defaut » ne sert qu'aux champs connus d'avance. */
const BOAT_CHAMPS=[
 {id:"nom",groupe:"radio",nom:"Nom du bateau",defaut:"Deep Blue",ex:""},
 {id:"indicatif",groupe:"radio",nom:"Indicatif radio",defaut:"",ex:"SV1234"},
 {id:"mmsi",groupe:"radio",nom:"MMSI (9 chiffres)",defaut:"",ex:"237000000"},
 {id:"pers",groupe:"radio",nom:"Personnes à bord",defaut:"9",ex:""},
 {id:"vhf",groupe:"radio",nom:"VHF : modèle et emplacement",defaut:"",ex:"Table à cartes"},
 {id:"portable",groupe:"radio",nom:"VHF portable",defaut:"",ex:""},
 {id:"balise",groupe:"radio",nom:"Balise de détresse",defaut:"",ex:""},
 {id:"gilets",groupe:"materiel",nom:"Gilets",defaut:"",ex:"Coffre du carré"},
 {id:"extincteurs",groupe:"materiel",nom:"Extincteurs",defaut:"",ex:""},
 {id:"couverture",groupe:"materiel",nom:"Couverture anti-feu",defaut:"",ex:""},
 {id:"radeau",groupe:"materiel",nom:"Radeau de survie",defaut:"",ex:""},
 {id:"fusees",groupe:"materiel",nom:"Fusées",defaut:"",ex:""},
 {id:"trousse",groupe:"materiel",nom:"Trousse de secours",defaut:"",ex:""},
 {id:"gaz",groupe:"materiel",nom:"Robinet de gaz",defaut:"",ex:""},
 {id:"vannes",groupe:"materiel",nom:"Vannes et passe-coques",defaut:"",ex:""},
 {id:"pompes",groupe:"materiel",nom:"Pompes de cale",defaut:"",ex:""},
 {id:"batteries",groupe:"materiel",nom:"Coupe-batteries",defaut:"",ex:""}];

/* « bon » est la bonne réponse, « faux1 » et « faux2 » les autres ; l'appli les mélange. */
const SEC_QUIZ=[
 {id:"q-homme",q:"Quelqu'un tombe à l'eau. Que fais-tu en premier ?",bon:"Je crie et je le montre du doigt",faux1:"Je saute le chercher",faux2:"Je vais chercher mon téléphone",pourquoi:"Ne jamais le perdre de vue, et ne pas faire deux personnes à l'eau."},
 {id:"q-canal",q:"Quel canal pour la détresse à la voix ?",bon:"16",faux1:"70",faux2:"72",pourquoi:"Le 70 est réservé à l'alerte numérique."},
 {id:"q-pan",q:"Moteurs en panne, personne en danger immédiat. Quel mot ?",bon:"PAN PAN",faux1:"MAYDAY",faux2:"SÉCURITÉ",pourquoi:"MAYDAY est réservé au danger grave et immédiat."},
 {id:"q-huile",q:"L'huile prend feu dans la poêle.",bon:"Couverture anti-feu et gaz coupé",faux1:"Un seau d'eau",faux2:"Je jette la poêle à la mer",pourquoi:"L'eau sur l'huile projette les flammes."},
 {id:"q-abandon",q:"Quand monte-t-on dans le radeau ?",bon:"Sur ordre du skipper, en dernier recours",faux1:"Dès qu'il y a de l'eau dans la coque",faux2:"Quand on a peur",pourquoi:"Le bateau qui flotte reste le meilleur refuge."},
 {id:"q-vanne",q:"Il faut fermer la vanne des eaux noires. Que fais-tu ?",bon:"Je demande laquelle avant de toucher à quoi que ce soit",faux1:"Je ferme la première vanne que je trouve",faux2:"Je coupe l'arrivée d'essence, ça fera pareil",pourquoi:"Histoire vraie : en s'occupant des eaux noires, on a coupé l'arrivée d'essence. Aucun nom ne sera donné."},
 {id:"q-baignade",q:"Avant de te baigner au mouillage :",bon:"Je préviens quelqu'un et les moteurs sont arrêtés",faux1:"Je plonge du trampoline sans rien dire",faux2:"Je prends l'annexe",pourquoi:"Quelqu'un doit savoir que tu es dans l'eau."}];

const SEC_ORDRES=[
 {id:"o-homme",titre:"Homme à la mer",etapes:["Crier « Un homme à la mer ! »","Le montrer du doigt","Lancer la bouée","Appuyer sur MOB"]},
 {id:"o-mayday",titre:"Message MAYDAY",etapes:["MAYDAY, trois fois","Nom du bateau, trois fois","Position","Nature de la détresse","Nombre de personnes à bord"]}];
