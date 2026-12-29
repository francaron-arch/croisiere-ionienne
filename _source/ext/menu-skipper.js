//~ Menu du skipper (#363) : bouton de l'accueil, écran « Skipper ».
/* ---------- menu du skipper ----------
   Les commandes générales du skipper quittent l'onglet Équipage. L'écran est une rubrique sans
   onglets du panneau Équipage (CT="skipper") : ses formulaires, « retour » et la saisie gardée
   sont ceux de l'équipage. Rien n'en existe pour les autres (ISSK). */
let SKRET=false; /* ouvert depuis Équipage : on propose d'y revenir */
const skARelire=()=>DATA.carnetp.length;
/* ✕ ou « retour » d'un menu ouvert depuis Équipage : on y revient, le panneau reste */
function skRetour(){if(CT!=="skipper"||!SKRET)return false;CT="crew";renderCrew();$("crewP").scrollTop=0;return true}
/* bouton de l'accueil, à côté du bonjour (dessiné par showNews) ; l'ancre vient de .skm */
function skBouton(){const n=skARelire();return'<button type="button" class="kick visb skm skhome" data-skmenu aria-label="Menu du skipper'+(n?", "+n+" à relire au carnet":"")+'">Skipper'+(n?' · '+n:'')+' ›</button>'}
function openSkipper(depuisEquipage){if(!ISSK)return;SKRET=!!depuisEquipage;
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
/* le bouton est là dès l'ouverture, avant toute donnée reçue et sans réseau */
setTimeout(showNews);
addEventListener("online",()=>{if(CT==="skipper")renderCrew()});addEventListener("offline",()=>{if(CT==="skipper")renderCrew()});
