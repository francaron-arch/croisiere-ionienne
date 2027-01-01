//~ Prises des essais d'écran : dans la recette seulement, jamais dans la vraie appli (build_repo.py, « essais »).
/* En mode démo (?local) ou sur le faux Firebase, elles laissent un essai regarder l'état sans passer par l'écran. Dernier fichier lu. */
/* « Mes voyages » (voyages-e2e.js) */
if(/[?&]local\b/.test(location.search))window.VYT={dessine:()=>vyDessine(),E:VYE,base:vyBase,haut:vyHaut,sommaire:vyAuSommaire,carte:()=>VYC.map,reperes:()=>vyCarteModele().reperes,photo:vyPhoto,st:()=>ST,annul:vyAnnulDessine,statuts:VY_ST,copieMaj:vyCopieMaj,copieLit:v=>vyGFais("readonly",o=>o("voyages").get(vyCompteCle()+"/"+v)),compte:vyCompteCle,redessine:()=>vyPaDessine()};
/* prises des essais d'écran (second-e2e.js), en mode démo seulement */
if(/[?&]local\b/.test(location.search))window.COT={rejoint:v=>rejoindre(v),lien:()=>crewLink(),etat:()=>CO,sac:()=>renderSac(),coupe:()=>{LS.set("ion27:pub:"+VK,null);PUBV=null;cvPub()},vhf:()=>secVhf()+secBateau(),zone:()=>[VOYAGE.zone,!!zoneVoyage()]};
/* prises des essais d'écran (contenu-e2e.js), en mode démo seulement */
if(/[?&]local\b/.test(location.search))window.CVT={CV,S,DATA,prendre:()=>CV0,ctx:()=>CVCTX,html:cvHtml,relu:cvBlocs,neuf:cvNeuf,change:cvChange,lire:cvLire,vitrine:()=>pubData(),publier:()=>pubNow(),jour:d=>setDay(d),fiche:id=>openSheet(id),menu:()=>openSkipper(),
  editeur:id=>openEditor(id),st:()=>ST,photos:()=>PHOTOS,convertit:cvConvertit,plus:cnvPlus,routes:()=>[ROUTES,LEN],vol:()=>$("fmap").outerHTML,recoit:cvRecoit,refuse:poRefuse,voyages:()=>vyOuvrir(),choixPhotos:()=>PHK().sort(),cleSnap:snapKey,donnees:()=>({VOYAGE,STOPS,POIS,DAYS,LONGD,SEGS,PH,SLIDES,ABRIS,NAVILY,GMAPS,MCONS,CHECKS,SAC,SAC_GROUPES,URG,URG_GROUPES,BUDGET,EAU})};
/* prise des essais d'écran (histoire-e2e.js), en mode démo ou sur le faux Firebase seulement */
if(/[?&]local\b/.test(location.search)||window.FIREBASE_EMU)window.HIT={st:()=>ST,notes:hiNotes,etat:()=>HI};
