//~ Démo à partager (#345) : textes, voyages présentés à l'entrée et visite guidée. Tout est inventé sauf les deux voyages ouvrables.
const DEMO_CONTENU={
 roles:[["equipier","En équipier","équipier"],["skipper","En skipper","skipper"]],
 capitaine:"Capitaine",
 entree:{titres:["Mes voyages","La carte des voyages"],note:"Démo : la vraie appli, équipage inventé, rien n'est gardé.",
  invente:"Voyage inventé : dans la démo, seuls les Ioniennes et Naples s'ouvrent.",
  /* à préparer : carte = [ouest, est, sud, nord] ; j = [année, mois depuis 0, jour] pour le compte à rebours */
  avenir:[{id:"ion",nom:"Îles Ioniennes",sous:"21 → 23 août 2027",img:"ionienne",j:[2027,7,21],h:150},
   {id:"x",nom:"Bretagne",sous:"week-end · 12 → 13 juin 2027",carte:[-5.5,-2,46.8,49],j:[2027,5,12],h:92},
   {id:"x",nom:"Sardaigne",sous:"mai 2028 · dates à voter",carte:[7,11,38.8,41.4],badge:"2028",h:92}],
  souvenirs:[{id:"nap",nom:"Naples",sous:"août 2025",img:"naples"},{id:"x",nom:"Croatie",sous:"2024",carte:[14.5,18.5,42,44.6]},{id:"x",nom:"Corse",sous:"2023",carte:[7.5,10.5,41.3,43.1]}],
  /* la carte : [latitude, longitude, à venir ?, nom, dx, dy, ancrage, identifiant] */
  cadre:[-6,23,37,49],
  points:[[38.65,20.75,1,"Ioniennes",-8,24,"middle","ion"],[47.9,-4,1,"Bretagne",12,-8,"start","x"],[40.1,9,1,"Sardaigne",-6,26,"middle","x"],
   [40.75,14,0,"Naples",12,0,"start","nap"],[43.3,16.4,0,"Croatie",12,0,"start","x"],[42.2,9,0,"Corse",-12,-6,"end","x"]],
  annees:[["2028",[["x",1,"Sardaigne","mai · dates à voter"]]],["2027",[["ion",1,"Îles Ioniennes","21 → 23 août"],["x",1,"Bretagne","12 → 13 juin"]]],
   ["2025 et avant",[["nap",0,"Naples","août 2025 · 9 milles"],["x",0,"Croatie","2024"],["x",0,"Corse","2023"]]]]},
 voyages:{
  ion:{dates:"21 → 23 août 2027 · îles Ioniennes",etapes:[
   ["L'accueil","Les annonces du skipper, le compte à rebours et les raccourcis. Touche ce que tu veux.",[]],
   ["Le programme et la carte","Trois jours, avec les nuits au mouillage et le port.",["#goB"]],
   ["Les idées et les votes","Chacun propose et vote. Le skipper ajoute au programme ce qui plaît.",["#goCrew"]],
   ["Le jeu et les badges","Le quiz du bord, le classement et les badges à gagner.",["#goCrew",'#crT [data-cg="jeu"]']],
   ["Le carnet de bord","La météo et les souvenirs de chaque jour.",["#goB","#infoB",'#itabs [data-t="carnet"]']]],
   finSemaine:["le samedi suivant","le lundi"],finCourse:["sam. 28 août","lun. 23 août"],
   premierJour:"<h3>Samedi 21 : on ne va pas loin</h3><p>Arrivée le soir, dîner au port, nuit au ponton.</p>"},
  nap:{dates:"2 → 3 août 2025 · baie de Naples",titre:"Deux jours dans la baie de Naples",etapes:[
   ["Naples, un voyage passé","Le voyage est fini : l'accueil le raconte. Touche ce que tu veux.",[]],
   ["La route et les escales","Les deux jours sur la carte, avec les nuits au mouillage.",["#goB",'[data-cn="carte"]']],
   ["Le carnet de bord","La météo, les mots et les photos de chaque jour.",["#goB","#infoB",'#itabs [data-t="carnet"]']]]}},
 noms:{ion:"Démo ",nap:"Démo Naples"}};
