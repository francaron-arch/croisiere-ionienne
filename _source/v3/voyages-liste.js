//~ « Mes voyages » (3.0, ticket 400) : le panneau, sa navigation et « retour », la liste, la carte de tous les voyages, les années.
//~ Dernier fichier de la 3.0 par ordre alphabétique : c'est lui qui démarre, une fois tous les autres lus.
/* ---------- état ----------
   Tout vit en mémoire et se lâche à la fermeture : rien du voyage dans le téléphone (ni localStorage, ni cache).
   pile : les écrans ouverts, du plus ancien au plus récent : {vue: "liste" | "cartes" | "annees" | "voyage" | "jour" | "carte" | "import", …}.
   Chaque écran compte pour un « retour » d'Android (LAYERS, fermer.js). */
let VYB=null;
const VYE={pile:[],liste:null,etat:"",couv:{},v:null,vEtat:"",grandes:{},photo:null,groupe:null,choix:null,imp:null,tour:0,tourV:0,msg:""}; /* tour : la liste ; tourV : le voyage ouvert */
const vyRec=()=>!!window.RECETTE;
/* La base des voyages : la vraie (accès réservé, ticket 395) quand elle est là, sinon celle en mémoire du mode démo.
   Un seul point de choix. Les essais donnent un état de départ et une identité (window.VY_GRAINE, VY_MOI, VY_PANNE). */
function vyBase(){if(VYB)return VYB;
  if(typeof ST==="object"&&ST&&ST.voyages)VYB=ST.voyages;
  else if(typeof ST==="object"&&ST&&ST.mode==="local")VYB=vyMemoire({graine:window.VY_GRAINE,moi:window.VY_MOI||{uid:ST.uid,google:ST.isGoogle(),mel:ST.isGoogle()?"moi@example.com":"",chef:ISSK},enLigne:()=>navigator.onLine,rec:vyRec(),panne:window.VY_PANNE,muet:window.VY_MUET});
  return VYB}
/* La vraie base s'ouvre à part et prend un instant (connexion des voyages, ticket 395) : on l'attend avant de
   demander « qui suis-je ». Faux : elle ne s'ouvre pas (pas de réseau), l'écran propose de réessayer. */
async function vyPrete(){
  /* l'appli elle-même finit peut-être de se connecter (ST pas encore posé) : on lui laisse une dizaine de secondes */
  for(let n=0;n<40&&!(typeof ST==="object"&&ST);n++)await new Promise(r=>setTimeout(r,300));
  if(!VYB&&typeof ST==="object"&&ST&&ST.mode!=="local"&&!ST.voyages&&ST.ouvrirVoyages){try{await ST.ouvrirVoyages()}catch(_){return false}}
  return!!vyBase()}
const vyHaut=()=>VYE.pile[VYE.pile.length-1]||null;
const vyProf=()=>VYE.pile.length+(VYE.photo?1:0);
const vyMo=n=>(n/1e6).toFixed(1).replace(".",",")+" Mo";
/* un message d'erreur, toujours le même pour refusé, absent ou retiré ; à part : le réseau */
const vyMsg=code=>code==="reseau"?"Il faut du réseau.":"Ce voyage ne peut pas s'ouvrir.";

/* ---------- panneau, navigation, « retour » ---------- */
function vyPanneau(){let p=$("vyP");if(p)return p;
  p=document.createElement("aside");p.id="vyP";p.className="panel";p.setAttribute("role","dialog");p.setAttribute("aria-modal","true");p.setAttribute("aria-label","Mes voyages");
  p.innerHTML='<div class="px"><button data-vy="retour" aria-label="Revenir en arrière">‹</button><button data-vy="fermer" aria-label="Fermer mes voyages">✕</button></div><div id="vyB"></div><div id="vyZ" hidden></div>';
  document.body.appendChild(p);
  p.addEventListener("click",vyClic);p.addEventListener("change",e=>{if(e.target.id==="vyFichier")vyChoisi(e.target)});
  return p}
function vyOuvrir(){const p=vyPanneau();VYE.pile=[{vue:"liste"}];VYE.msg="";p.classList.add("on");vyDessine();vyCharge();syncHist();
  setTimeout(()=>{const b=p.querySelector('[data-vy="fermer"]');if(b)b.focus()},60)}
/* à la fermeture, tout est lâché : liste, voyage ouvert, images, carte */
function vyFermer(){const p=$("vyP");VYE.pile=[];VYE.liste=null;VYE.couv={};VYE.v=null;VYE.grandes={};VYE.photo=null;VYE.groupe=null;VYE.choix=null;vyImpArret();VYE.tour++;VYE.tourV++;VYE.occupe=false;
  vyCarteOte();if(p){p.classList.remove("on");$("vyB").innerHTML="";$("vyZ").innerHTML="";$("vyZ").hidden=true}syncHist()}
/* ouvrir un écran : la place de lecture de celui qu'on quitte est retenue, pour y revenir au même endroit */
function vyVa(e){const h=vyHaut(),p=$("vyP");if(h)h.pos=p.scrollTop;
  /* liste, carte de tous les voyages, années : trois façons de voir le même écran, une seule à la fois */
  if((e.vue==="cartes"||e.vue==="annees")&&h&&(h.vue==="cartes"||h.vue==="annees"))VYE.pile.pop();
  /* carte, jour, carte, jour… : au-delà de six écrans on remplace le dernier, « retour » reste compté juste */
  if(VYE.pile.length>=6)VYE.pile.pop();
  VYE.pile.push(e);VYE.groupe=null;VYE.choix=null;vyCarteOte();vyDessine();p.scrollTop=0;syncHist()}
function vyRetour(){
  if(VYE.photo){vyPhotoFerme();return}
  const h=vyHaut();if(!h)return;
  /* pendant un import : on demande, et l'import reste reprenable */
  if(h.vue==="import"&&VYE.imp&&VYE.imp.encours&&!confirm("Arrêter l'import ? Ce qui est déjà entré reste, tu pourras le reprendre avec le même fichier."))return;
  if(h.vue==="import")vyImpArret();
  if(h.vue==="voyage"){VYE.v=null;VYE.grandes={};VYE.tourV++;VYE.occupe=false}
  VYE.pile.pop();VYE.groupe=null;VYE.choix=null;vyCarteOte();
  const n=vyHaut();if(!n){vyFermer();return}
  vyDessine();$("vyP").scrollTop=n.pos||0;syncHist();
  /* de retour sur la liste après un import ou un effacement : elle est relue */
  if(n.vue==="liste"&&VYE.relire){VYE.relire=false;vyCharge()}}
function vyDessine(){const h=vyHaut(),b=$("vyB");if(!h||!b)return;
  $("vyP").querySelector('[data-vy="retour"]').hidden=VYE.pile.length<2;
  b.className="vy-"+h.vue;
  b.innerHTML=h.vue==="voyage"?vyVoyageHtml():h.vue==="jour"?vyJourHtml(h.d):h.vue==="carte"?vyCarteHtml():h.vue==="import"?vyImportHtml():vyListeHtml(h.vue);
  if(h.vue==="carte")vyCarteApres()}
function vyClic(e){const t=e.target.closest("[data-vy]");if(!t||t.disabled)return;const a=t.dataset.vy,id=t.dataset.id;
  if(a==="fermer"){if(VYE.imp&&VYE.imp.encours&&!confirm("Arrêter l'import ? Ce qui est déjà entré reste, tu pourras le reprendre avec le même fichier."))return;vyFermer()}
  else if(a==="retour")history.back(); /* le même chemin que « retour » d'Android */
  else if(a==="mode"){if(id==="liste"){if(vyHaut().vue!=="liste")history.back()}else if(vyHaut().vue!==id)vyVa({vue:id})}
  else if(a==="avenir"){vyFermer();enter()}
  else if(a==="ouvrir")vyOuvreVoyage(id)
  else if(a==="groupe"){VYE.groupe=+id;vyDessine()}
  else if(a==="relire")vyCharge()
  else if(a==="google")vyGoogle()
  else if(a==="importer"){VYE.imp={etat:"choix"};vyVa({vue:"import"})}
  else vyClicVoyage(a,t)}
async function vyGoogle(){const B=vyBase();if(!B||VYE.gg)return;VYE.gg=true; /* son propre verrou : une fenêtre Google restée ouverte ne bloque pas la lecture */
  try{await B.connecter()}catch(_){toast("La connexion Google n'a pas abouti.")}
  VYE.gg=false;vyCharge()}

/* ---------- la liste ---------- */
/* Lit mes voyages. Un équipier sans compte Google n'interroge rien : il n'a aucun voyage passé à voir, et la
   base n'a pas à lui répondre « refusé ». */
async function vyCharge(){const tour=++VYE.tour;VYE.liste=null;VYE.couv={};
  if(!vyBase()){VYE.etat="charge";vyDessine();const pret=await vyPrete();if(tour!==VYE.tour)return;
    /* pas de base du tout (appli pas connectée, ou version sans les voyages) : la même phrase que sans réseau, avec « Réessayer » */
    if(!pret){VYE.etat="reseau";vyDessine();return}}
  const B=vyBase();
  if(!B.moi().google){VYE.etat="anonyme";vyDessine();return}
  VYE.etat="charge";vyDessine();
  try{const L=await voyListe(B,vyRec());if(tour!==VYE.tour)return;VYE.liste=L;VYE.etat="ok"}
  catch(e){if(tour!==VYE.tour)return;VYE.etat=e&&e.code==="reseau"?"reseau":e&&e.code==="quota"?"quota":"vide"}
  if(["liste","cartes","annees"].indexOf((vyHaut()||{}).vue)>=0)vyDessine();
  /* les couvertures, une par voyage, après la liste : une photo refusée (fermée, cachée) laisse la carte sans image */
  for(const v of VYE.liste||[]){const ph=v.vedettes&&v.vedettes[0];if(!ph||v.etat!=="complet")continue;
    try{const p=await B.photo(v.id,ph);if(tour!==VYE.tour)return;
      if(p&&voyImgOk(p.img,voyMax().vignette*2)&&(v.mien||(p.ouverte===true&&p.cachee===false))){VYE.couv[v.id]=p.img;
        document.querySelectorAll('#vyB [data-couv="'+v.id+'"]').forEach(el=>{el.innerHTML='<img src="'+esc(p.img)+'" alt="">'})}}
    catch(_){/* sans image */}}}
const vyTotal=L=>{let mn=0,sur=true;for(const v of L){mn+=v.mn||0;if(v.mnSur===false)sur=false}return{mn:Math.round(mn*10)/10,connu:sur}};
/* quitter l'import : il s'arrête entre deux photos ; une question restée à l'écran reçoit « non » (sinon l'import attendrait sans fin) */
function vyImpArret(){const I=VYE.imp;if(!I)return;I.stop=true;const r=I.repond;I.repond=null;if(r)r(false);VYE.imp=null}
/* une ligne d'état pour le skipper : import ou effacement resté en route */
const vyEtatTxt=v=>v.etat==="retrait"?"Effacement inachevé":v.reprise?"Remplacement inachevé":v.etat==="import"?"Import inachevé":"";
function vyCarteVoyage(v,ouvrir){const img=VYE.couv[v.id],e=vyEtatTxt(v);
  return'<button class="vyc" data-vy="ouvrir" data-id="'+esc(v.id)+'"><span class="vyci" data-couv="'+esc(v.id)+'">'+(img?'<img src="'+esc(img)+'" alt="">':"")+'</span><span class="vyct">'+
    (e?'<i>'+esc(e)+'</i>':"")+'<b>'+esc(v.titre)+'</b><span>'+esc(voyPeriode(v.debut,v.fin))+'</span><span>'+esc(voyMillesTexte({mn:v.mn||0,connu:v.mnSur!==false}))+'</span>'+(ouvrir===true?'<em>Ouvrir ›</em>':"")+'</span></button>'}
function vyListeHtml(vue){const L=VYE.liste||[],B=vyBase(),moi=B?B.moi():{},bt=(m,t,ic)=>'<button data-vy="mode" data-id="'+m+'" aria-pressed="'+(vue===m)+'" aria-label="'+t+'">'+ic+'<span>'+t+'</span></button>';
  let h='<h1>Mes voyages</h1>';
  if(L.length)h+='<div class="vyseg" role="group" aria-label="Façon de voir">'+bt("liste","Liste","☰")+bt("cartes","Carte","🗺️")+bt("annees","Années","📅")+'</div>';
  if(VYE.msg)h+='<p class="alr" role="status">'+esc(VYE.msg)+'</p>';
  /* la croisière en cours, toujours en tête ; elle s'ouvre sans réseau */
  if(TK&&vue!=="cartes")h+='<h3>À venir</h3><button class="vyc vyav" data-vy="avenir"><span class="vyci">'+(img(eff(DAY[joursVoyage()[0]]).ph)?'<img src="'+esc(img(eff(DAY[joursVoyage()[0]]).ph))+'" alt="">':"")+'</span><span class="vyct"><b>'+esc(VOYAGE.nom)+'</b><span>'+esc(cnDates())+'</span><span>S\'ouvre aussi sans réseau</span></span></button>';
  if(VYE.etat==="charge")h+='<p class="hint2" role="status">Je cherche tes voyages passés…</p>';
  /* sans réseau : la même phrase pour toute personne connectée avec Google, qu'elle ait des voyages ou non */
  else if(VYE.etat==="reseau")h+='<div class="empty">Les voyages passés demandent du réseau.<br><button class="btn s sm" data-vy="relire">Réessayer</button></div>';
  else if(VYE.etat==="quota")h+='<div class="empty">La base a atteint sa limite pour aujourd\'hui. Réessaie demain.<br><button class="btn s sm" data-vy="relire">Réessayer</button></div>';
  else if(VYE.etat==="anonyme"){
    /* le skipper se connecte ici avec le compte Google déjà relié à son appareil dans « Mode skipper » ; sans ce
       compte, on l'y envoie d'abord (le relier après changerait l'identité de l'appareil) */
    const lie=typeof ST==="object"&&ST&&ST.isGoogle&&ST.isGoogle();
    if(ISSK)h+='<p class="hint2">'+(lie||!B||B.memoire?"Pour importer ou relire un voyage passé, connecte-toi avec ton compte Google.":"Pour importer ou relire un voyage passé, connecte-toi d'abord avec Google dans « Mode skipper ».")+'</p>';
    if(B&&B.connecter&&(!ISSK||lie||B.memoire))h+='<p class="hint2 vyinv">Invité à relire un ancien voyage ? <button class="btn s sm" data-vy="google">Se connecter avec Google</button></p>'}
  else if(VYE.etat==="ok"||VYE.etat==="vide"){
    if(!L.length)h+='<p class="hint2">Aucun voyage passé pour ce compte.</p>';
    else if(vue==="cartes")h+=vyToutesHtml(L);
    else if(vue==="annees")h+=voyAnnees(L).map(([an,l])=>'<h3>'+esc(an)+'</h3>'+l.map(v=>'<button class="vyan" data-vy="ouvrir" data-id="'+esc(v.id)+'"><b>'+esc(v.titre)+'</b><span>'+esc(voyPeriode(v.debut,v.fin))+'</span><em>'+esc(voyMeteoTexte(v.meteo))+'</em></button>').join("")).join("");
    else h+='<h3>Voyages passés</h3>'+L.map(v=>vyCarteVoyage(v)).join("");
    if(L.length){const t=vyTotal(L.filter(v=>v.etat==="complet"));h+='<p class="vytot">'+L.length+(L.length>1?" voyages":" voyage")+' · '+esc(voyMillesTexte(t))+(L.length>1?" en tout":"")+'</p>'}}
  /* seul le skipper importe */
  if(ISSK&&B&&moi.google)h+='<button class="btn s skm vyimp" data-vy="importer">Importer un voyage</button>';
  return h}
/* carte de tous les voyages : un point par endroit ; deux voyages au même endroit se choisissent dans la liste dessous */
function vyToutesHtml(L){const G=voyGroupes(L.filter(v=>v.etat==="complet"),.6),sans=L.filter(v=>!v.centre||v.etat!=="complet");
  if(!G.length)return'<div class="empty">Aucun de ces voyages n\'a de position connue : passe par la liste.</div>';
  const cadre=voyCadre(G.map(g=>[g.a,g.o]),.25),g=VYE.groupe===null?null:G[VYE.groupe];
  let h=vySvg({cadre,points:G.map((x,i)=>({a:x.a,o:x.o,n:x.voyages.length>1?String(x.voyages.length):"",i,nom:x.voyages.map(v=>v.titre).join(", "),on:i===VYE.groupe})),traits:[],action:"groupe",label:"Carte de mes voyages"})+
    '<p class="hint2">Touche un point pour voir le voyage. Côtes simplifiées.</p>';
  if(g)h+='<div class="vygr" role="status">'+g.voyages.map(v=>vyCarteVoyage(v,true)).join("")+'</div>';
  if(sans.length)h+='<h3>Sans position ou inachevés</h3>'+sans.map(v=>vyCarteVoyage(v)).join("");
  return h}

/* ---------- démarrage ----------
   Le bouton d'entrée sur l'accueil, pour l'équipage seulement (ni visiteur, ni aperçu « comme mes proches »).
   Rien n'est demandé à la base ni à Google tant qu'on ne l'a pas touché : la croisière en cours ne change pas. */
function vyDemarre(){if(!V3||VIS||(typeof APERCU!=="undefined"&&APERCU)||!TK||$("goVoy"))return;
  const b=document.createElement("button");b.className="ghost";b.id="goVoy";b.textContent="Mes voyages";b.onclick=()=>vyOuvrir();
  $("goCrew").insertAdjacentElement("afterend",b);
  /* « retour » d'Android : un cran par écran ouvert, au-dessus de tout le reste */
  for(let k=1;k<=8;k++)LAYERS.unshift([()=>vyProf()>=k,()=>vyRetour()]);
  /* Échap : comme « retour » */
  addEventListener("keydown",e=>{if(e.key!=="Escape"||!vyProf())return;e.preventDefault();e.stopImmediatePropagation();history.back()},true)}
/* mode démo seulement (base en mémoire) : une prise pour les essais d'écran, qui regardent l'état sans passer par l'écran */
if(/[?&]local\b/.test(location.search))window.VYT={E:VYE,base:vyBase,haut:vyHaut};
vyDemarre();
