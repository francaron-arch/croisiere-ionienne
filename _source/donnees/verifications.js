//~ Liste « Spots vérifiés » (onglet Infos). Données du voyage.
// [état, titre, texte, source, prix] : le prix, facultatif, n'est jamais montré aux visiteurs.
const CHECKS=[
 ["ok","Samedi : nuit à Ligia","Coucher du soleil vers 20 h 25 : avec un départ vers 20 h, on dort au ponton et on part dimanche à 8 h 30.","Horaires solaires Lefkada"],
 ["ok","Des étapes courtes","≈ "+Math.round(TOT)+" MN sur la semaine, 13 à 25 MN par jour : on navigue le matin, avant le Maistro.","Calcul sur la carte"],
 ["ok","Les mouillages vont au cata","1,2 m de tirant d'eau : aucun fond trop court. Abelike, Kioni et Foki se font ancre + amarres à terre.","Fiche Lagoon 39, CruisersWiki"],
 ["ok","Port Leone & Sarakiniko","Deux baies abritées sur fond de sable ou d'herbes. Sarakiniko est ouverte au sud : repli sur Vathy si vent de sud.","CruisersWiki, Navily"],
 ["ok","Eau et courses","Ports courts à Kalamos (lundi) et Vathy (mercredi) : eau au quai, épiceries ou supermarchés.","CruisersWiki"],
 ["warn","Atokos, à vérifier","Arrêté 2025 : interdiction d'approcher à 300 m de mai à octobre, peut-être limitée depuis aux bateaux d'excursion. Plan B : crique au nord d'Ithaque.","Navily, SailingIssues, SailGreeceGuide"],
 ["warn","Skorpios","Île privée : baignade au mouillage, aucun débarquement, rester au large si on nous le demande.","Guides de charter"],
 ["warn","Août = monde","Abelike, Kioni et Foki se remplissent l'après-midi : le programme prévoit d'arriver vers 15 h au plus tard.","Récits de plaisanciers"],
 ["no","Egremni par la terre : fermé","Escalier fermé (éboulements 2025–2026) : seulement par la mer, avec l'option longue.","vasiliki.eu"],
 ["warn","Vols, à confirmer","Jour, horaires et prix pas encore confirmés pour août 2027. Horaires utilisés ici : 14:15 → 18:05, retour 18:50 → 20:55.","Transavia, Kayak","Budget visé : 234 € l'aller-retour."]
];
