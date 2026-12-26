//~ Le voyage : nom et dates (mois compté à partir de 0, comme en JavaScript). Données seules.
const VOYAGE={nom:"La croisière Ionienne 2027",annee:2027,mois:7,
 depart:{j:21,h:14,min:15},retour:{j:28,h:21,min:0},
 jours:{21:"sam",22:"dim",23:"lun",24:"mar",25:"mer",26:"jeu",27:"ven",28:"s28"},
 /* heure sur place en août */
 fuseau:"Europe/Athens",decalage:"+03:00",
 /* rôle de chaque jour et escale : le code lit le rôle, pas l'identifiant.
    premier : jour d'arrivée (étape courte) ; dernier : jour du départ (ni trajet ni nuit) ;
    finNav : doit finir à la base ; parDefaut : jour proposé quand rien n'est choisi ;
    longues : jours à option longue, qui repartent de la nuit de avantLongues ;
    debutLongue : escales et sorties de l'option longue rangées au premier de ces jours (les autres au second) */
 roles:{premier:"sam",dernier:"s28",finNav:"ven",parDefaut:"dim",avantLongues:"mer",longues:["jeu","ven"],base:"ligia",
  debutLongue:{escales:["agiaEfi","vassiliki"],sorties:["agiaEfi"]}}};
