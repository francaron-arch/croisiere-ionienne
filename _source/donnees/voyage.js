//~ Le voyage : nom, dates, rôle de chaque jour. Données seules, dans une forme que la base accepte
//~ (jamais un tableau dans un tableau) : la 3.0.0 les y rangera telles quelles (#448).
const VOYAGE={nom:"La croisière Ionienne 2027",zone:"ionienne",
 /* « AAAA-MM-JJTHH:MM », lus à l'heure du téléphone (départ et arrivée à Orly) */
 depart:"2027-08-21T14:15",retour:"2027-08-28T21:00",
 /* dans l'ordre, sur un ou deux mois ; mêmes jours que DAYS0 (itineraire.js). Un identifiant a trois caractères :
    les trajets commencent par lui */
 jours:[{id:"sam",le:"2027-08-21"},{id:"dim",le:"2027-08-22"},{id:"lun",le:"2027-08-23"},{id:"mar",le:"2027-08-24"},
  {id:"mer",le:"2027-08-25"},{id:"jeu",le:"2027-08-26"},{id:"ven",le:"2027-08-27"},{id:"s28",le:"2027-08-28"}],
 /* heure sur place en août */
 fuseau:"Europe/Athens",decalage:"+03:00",
 /* rôle de chaque jour et escale : le code lit le rôle, pas l'identifiant.
    premier : jour d'arrivée (étape courte) ; dernier : jour du départ (ni trajet ni nuit) ;
    finNav : doit finir à la base ; parDefaut : jour proposé quand rien n'est choisi ;
    longues : jours à option longue, qui repartent de la nuit de avantLongues (absent ou vide : pas d'option longue) ;
    premierSoir : trajet montré en pointillé, hors programme (facultatif) ;
    debutLongue : escales et sorties de l'option longue rangées au premier de ces jours (les autres au second) */
 roles:{premier:"sam",dernier:"s28",finNav:"ven",parDefaut:"dim",avantLongues:"mer",longues:["jeu","ven"],base:"ligia",premierSoir:"sam1",
  debutLongue:{escales:["agiaEfi","vassiliki"],sorties:["agiaEfi"]}},
 /* ce que l'écran dit de l'option longue : légende, carte « La semaine », puis chaque jour long */
 longue:{legende:"Option longue côte ouest",semaine:"Option longue côte ouest (jeudi–vendredi)",
  jours:{jeu:"Option longue : Céphalonie → Vassiliki",ven:"Option longue : Porto Katsiki & Egremni"}},
 /* ce que montre la carte un jour sans trajet (facultatif : sinon, ses escales) */
 cadres:{premier:[{la:38.7884,lo:20.7209},{la:38.9255,lo:20.7653}],
  dernier:[{la:38.6005,lo:20.546},{la:38.6990,lo:20.68},{la:38.8440,lo:20.7215},{la:38.9255,lo:20.7653}]}};
