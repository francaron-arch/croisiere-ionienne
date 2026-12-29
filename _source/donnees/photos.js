//~ Photos des escales : auteur, lien, légende (crédits). Données du voyage.
const FL="https://www.flickr.com/photos/";
/* lien visiteur (#256) : photos d'exemple à la place de celles de l'équipage, de Wikimedia Commons seulement (libres de droits) */
const EXEMPLES=["arkoudi","kioniMills","vassiliki"];
const PH={
 ligia:{a:"Annonce du bateau (SamBoat)",u:"https://www.samboat.fr/location-bateau/ligia/catamaran/226556",c:"Le catamaran au ponton de Ligia"},
 skorpios:{a:"ForceMajeureMontenegro",u:FL+"montenegrina/53659097281/",c:"Un catamaran au mouillage devant Skorpios"},
 grotte:{a:"Fil Fil",u:FL+"132940593@N08/20003523434/",c:"Dans la grotte de Papanikolis"},
 abelike:{a:"Petr Horák",u:FL+"petrhorak/43580547095/",c:"La baie de Vathy et Abelike, Meganisi"},
 meganisiPlage:{a:"Costas S. T.",u:FL+"60361932@N04/29189856517/",c:"Une crique de Meganisi"},
 kalamos:{a:"Charlotte Brett",u:FL+"140946603@N07/35295602544/",c:"Coucher de soleil sur le port de Kalamos"},
 portLeone:{a:"Richard Munden",u:FL+"rick-pic/28206302833/",c:"Port Leone, le village fantôme"},
 kastos:{a:"Dafydd Penguin",u:FL+"penguinsailor/52164480046/",c:"L'entrée du port de Kastos"},
 kastosSunrise:{a:"Dafydd Penguin",u:FL+"penguinsailor/52095177622/",c:"Lever de soleil depuis Kastos"},
 atokos:{a:"The Hobbit Hole",u:FL+"thehobbithole/43131547525/",c:"One House Bay, Atokos"},
 kioni:{a:"ForceMajeureMontenegro",u:FL+"montenegrina/52941783899/",c:"Le port de Kioni depuis une taverne"},
 gidaki:{a:"Panagiotis Papadopoulos",u:FL+"free3yourmind/52606499829/",c:"Gidaki, à l'entrée de la baie de Vathy"},
 vathyIth:{a:"Dafydd Penguin",u:FL+"penguinsailor/48966180986/",c:"Fin de journée sur le quai de Vathy"},
 sarakiniko:{a:"Panagiotis Papadopoulos",u:FL+"free3yourmind/52567481585/",c:"L'anse de Sarakiniko vue du ciel"},
 afales:{a:"Ian Edwards",u:FL+"143149001@N07/26056394028/",c:"Les falaises de la baie d'Afales"},
 foki:{a:"Andy Fogg",u:FL+"ndrwfgg/15392263025/",c:"Foki, juste au sud de Fiskardo"},
 fiskardo:{a:"Nektarios Karefyllakis",u:FL+"111267343@N05/22064343581/",c:"Le port de Fiskardo"},
 arkoudi:{a:"Tomisti",u:"https://commons.wikimedia.org/wiki/File:Arkoudi_island.jpg",c:"Arkoudi, devant Céphalonie",l:"CC BY-SA 4.0"},
 pk:{a:"Jan Bures",u:FL+"janbures_com/30064149912/",c:"Porto Katsiki, côte ouest de Lefkada"},
 egremni:{a:"Mathias Leon",u:FL+"mathiasleonfischer/55452871490/",c:"Egremni, galets blancs et eau turquoise"},
 melissani:{a:"Catalin Vlahos-Ionita",u:FL+"vlahos2003/29633172855/",c:"Le lac souterrain de Melissani"},
 phare:{a:"Maria-H",u:FL+"31693460@N06/55569215080/",c:"Les deux phares de Fiskardo"},
 anogi:{a:"Alona Azaria",u:FL+"aaz148/20633019405/",c:"L'arrivée sur Kioni par le sentier"},
 dimosari:{a:"Nikos Machairas",u:FL+"mcheras/5101333383/",c:"La vasque de Dimosari"},
 kioniMills:{a:"Ilkka Simomaa",u:"https://commons.wikimedia.org/wiki/File:Ruined_windmills_of_Kioni,_2022-06-21.jpg",c:"Les moulins à l'entrée de Kioni",l:"CC BY 4.0"},
 vassiliki:{a:"DominikCK1999",u:"https://commons.wikimedia.org/wiki/File:The_port_in_Vasiliki_Lefkada.jpg",c:"Le port de Vassiliki",l:"CC BY 4.0"}
};
