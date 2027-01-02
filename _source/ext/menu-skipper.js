//~ Menu du skipper (#363) : bouton de l'accueil, écran « Skipper ».
/* ---------- menu du skipper ----------
   Les commandes générales du skipper quittent l'onglet Équipage. L'écran est une rubrique sans
   onglets du panneau Équipage (CT="skipper") : ses formulaires, « retour » et la saisie gardée
   sont ceux de l'équipage. Rien n'en existe pour les autres (ISSK). */
let SKRET=false; /* ouvert depuis Équipage : on propose d'y revenir */
const skARelire=()=>DATA.carnetp.length;
/* La rubrique et la page regardées (#583) ; rien : le sommaire. SKM : le menu du dernier dessin. */
let SKR=null,SKP=null,SKM=null;
const skLa=()=>$("crewP").classList.contains("on")&&CT==="skipper"&&ISSK;
/* dans les écrans « Modifier le voyage » (contenu-ecran.js) : ils s'ouvrent au-dessus de la page, les crans d'en dessous restent comptés */
const skSousTextes=()=>typeof CV!=="undefined"&&!!CV.vue;
/* Un cran en arrière, au téléphone : de la page à sa liste, de la liste (ou d'une page seule) au sommaire.
   En large le menu reste à côté, il n'y a pas de cran. Faux : déjà en haut. */
function skNiveau(){if(!skLa()||navLarge()||!SKM)return 0;const R=SKM.rubs.find(x=>x.k===SKR);return!R?0:R.pages.length>1&&SKP?2:1}
function skRecule(){const n=skNiveau();if(!n)return false;if(skSousTextes()){cvRecule();return true}if(n===2)SKP=null;else SKR=SKP=null;skDessine();return true}
function skDessine(){renderCrew();$("crewP").scrollTop=0;syncHist()}
/* la page du menu restée sous « Modifier le voyage » (contenu-ecran.js) */
function skPageNom(){const R=SKM&&SKM.rubs.find(x=>x.k===SKR),P=R&&R.pages.find(x=>x.id===SKP);return P?P.t:"Skipper"}
/* le nom de l'écran d'en dessous, pour le bouton de retour (nav.js) */
function skDessous(){const n=skNiveau();if(n&&skSousTextes())return cvVersNom(cvVers());return n===2?SKM.rubs.find(x=>x.k===SKR).t:n===1?"Skipper":""}
/* ✕ ou « retour » : un cran dans le menu ; puis, ouvert depuis Équipage, on y revient, le panneau reste */
function skRetour(){if(skRecule())return true;if(CT!=="skipper"||!SKRET)return false;CT="crew";renderCrew();$("crewP").scrollTop=0;return true}
/* Une rubrique ou une page touchée. « Ce qui sert » n'a qu'un écran : il s'ouvre tout de suite (data-a="usEcran"). */
function skVa(r,p){if(skSousTextes()){if(!quitPanel($("crewP")))return;CV.vue=CV.ed=null}SKR=r;SKP=p||null;skDessine()}
document.addEventListener("click",e=>{const b=e.target.closest("#crB [data-skr],#rubB [data-skr]");if(b)skVa(b.dataset.skr,b.dataset.skp)});
/* dans le menu de gauche, « Ce qui sert » est hors du panneau : son bouton n'y est pas entendu */
$("rubP").addEventListener("click",e=>{if(e.target.closest('[data-a="usEcran"]'))usOuvrir()});
/* bouton de l'accueil, à côté du bonjour (dessiné par showNews) ; l'ancre vient de .skm */
function skBouton(){const n=skARelire();return'<button type="button" class="kick visb skm skhome" data-skmenu aria-label="Menu du skipper'+(n?", "+n+" à relire au carnet":"")+'">Skipper'+(n?' · '+n:'')+' ›</button>'}
function openSkipper(depuisEquipage){if(!ISSK)return;SKRET=!!depuisEquipage;SKR=SKP=null;
  if(depuisEquipage){CTAV=CT;CT="skipper";renderCrew()}else{enter();openCrew("skipper");FROMHOME="crew"}
  $("crewP").scrollTop=0}
document.addEventListener("click",e=>{if(e.target.closest("[data-skmenu]"))openSkipper(false)});

/* le carnet à relire est dans Infos : on y va, en gardant le chemin du retour vers l'accueil */
function skCarnet(){if(!quitPanel($("crewP")))return;const accueil=FROMHOME==="crew";navGarde(closeCrew);CNVUE="relire";openInfo();setTab("carnet");if(accueil)FROMHOME="info"}
$("crewP").addEventListener("click",e=>{if(!e.target.closest("[data-skc]"))return;e.stopImmediatePropagation();skCarnet()},true);

function tSkipper(){const n=skARelire();
  return(SKRET?'<p><button class="btn s sm" data-ct="crew">‹ L\'équipage</button></p>':'')+'<h2>Skipper</h2>'+syncLine()+newsBlock(true)+
    '<h3>Carnet</h3>'+(n?'<button class="btn s skm" data-skc>📖 '+n+' proposition'+(n>1?"s":"")+' à relire ›</button>':'<p class="hint2">Rien à relire.</p>')+
    '<h3>Suivi</h3>'+usBouton()+(typeof porteBloc==="function"?porteBloc():"")+(typeof prochesBloc==="function"?prochesBloc():"")+visBlock()+skCompte()}
/* les lignes d'une liste : rubriques du sommaire, ou pages d'une rubrique */
const skLigne=(attr,t,n)=>'<button type="button" '+attr+'><b>'+esc(t)+'</b>'+navPuce(n||0)+'<em aria-hidden="true">›</em></button>';
/* Le menu complet, découpé : le sommaire, la liste, et toutes les pages, une seule montrée. Elles restent toutes
   là pour qu'une saisie tienne d'une page à l'autre (crbKeep, equipage.js) et que les redessins ne changent pas. */
function skHtml(h){const M=skMenu(h);if(!M)return h; /* écran des textes : SKM, SKR et SKP restent */
  SKM=M;
  const large=navLarge(),o=skOu(SKM,SKR,SKP,large);SKR=o.r;SKP=o.p;
  const R=SKM.rubs.find(x=>x.k===o.r),cache=b=>b?"":" hidden",n=k=>k==="carnet"?skARelire():0;
  /* avant le titre : « ‹ L'équipage » ; après lui : l'état de la synchro, gardé sur chaque écran */
  const[avant,apres]=SKM.tete.split("<h2>Skipper</h2>");
  return'<div'+cache(!R)+'>'+avant+'<h2>Skipper</h2></div>'+apres+
    '<nav class="skl"'+cache(!R)+'>'+SKM.rubs.map(x=>skLigne(x.k==="sert"?'data-a="usEcran"':'data-skr="'+x.k+'"',x.i+" "+x.t,n(x.k))).join("")+'</nav>'+
    (R&&!o.p?'<h2>'+esc(R.t)+'</h2><nav class="skl">'+R.pages.map(p=>skLigne('data-skr="'+R.k+'" data-skp="'+p.id+'"',p.t)).join("")+'</nav>':"")+
    SKM.rubs.map(x=>x.pages.map(p=>'<section class="skpg" data-sk="'+x.k+'/'+p.id+'"'+cache(x.k===o.r&&p.id===o.p)+'><h2>'+esc(p.t)+'</h2>'+p.h+'</section>').join("")).join("")}
/* en écran large, le menu du skipper prend la place des rubriques du voyage (nav.js) */
function skMenuLarge(){if(!skLa()||!SKM)return"";const on=c=>c?' class="on" aria-current="page"':"";
  return'<h2>Skipper</h2>'+SKM.rubs.map(x=>{const seule=x.pages.length===1,ouvert=!seule&&x.k===SKR;
    return'<button '+(x.k==="sert"?'data-a="usEcran"':'data-skr="'+x.k+'"')+on(seule&&x.k===SKR)+'><i>'+x.i+'</i><b>'+esc(x.t)+'</b>'+navPuce(x.k==="carnet"?skARelire():0)+(seule?"":'<em aria-hidden="true">'+(ouvert?"▾":"›")+'</em>')+'</button>'+
      (ouvert?'<div class="navs">'+x.pages.map(p=>'<button data-skr="'+x.k+'" data-skp="'+p.id+'"'+on(p.id===SKP)+'><b>'+esc(p.t)+'</b></button>').join("")+'</div>':"")}).join("")}
/* tablette tournée : la liste du téléphone devient le menu de gauche, sur la même page */
matchMedia("(min-width:1000px) and (min-height:600px) and (orientation:landscape)").addEventListener("change",()=>{if(CT==="skipper")skDessine()});
/* le bouton est là dès l'ouverture, avant toute donnée reçue et sans réseau */
setTimeout(showNews);
addEventListener("online",()=>{if(CT==="skipper")renderCrew()});addEventListener("offline",()=>{if(CT==="skipper")renderCrew()});
