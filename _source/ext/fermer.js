//~ Fermer : confirmer avant de perdre une saisie (#158), « retour » d'Android (#58).
/* ---------- saisie non enregistrée ----------
   Dans la fiche (idée, spot, journée), les formulaires sont redessinés en cours de route : on note
   qu'ils ont été touchés (SALE). Dans les panneaux, on compare chaque champ à sa valeur de départ.
   Le carnet a son brouillon à part (cnDirty) : fermer le panneau ne le perd pas. */
var SALE=false; /* var : lu par des fonctions branchées avant ce fichier */
const QUIT_MSG="Fermer sans enregistrer ? Ta saisie sera perdue.";
/* à appeler avant d'ouvrir un éditeur : un redessin du même (S.editing) garde la marque */
function quitNew(){if(!S.editing)SALE=false}
function quitSheet(){
  /* recherche ouverte sur une saisie en attente, sans point à retrouver : partir la perdrait (#327) */
  if(xpOpen()&&(!XP.pin||XP.auto)&&XP.brouillon&&XP.sale){if(!confirm(QUIT_MSG))return false;XP.brouillon=null;return true}
  if(!(S.editing&&SALE))return true;if(!confirm(QUIT_MSG))return false;SALE=false;return true}
$("shB").addEventListener("input",e=>{if(e.target.closest("#ideaF,#edF,#dayF,#noteF"))SALE=true});
$("shB").addEventListener("change",e=>{if(e.target.closest("#ideaF,#edF,#dayF,#noteF"))SALE=true});
const fieldDirty=el=>el.type==="checkbox"||el.type==="radio"?el.checked!==el.defaultChecked:
  el.tagName==="SELECT"?[...el.options].some((o,i)=>o.selected!==(o.defaultSelected||(i===0&&![...el.options].some(x=>x.defaultSelected)))):
  el.type==="file"||el.type==="hidden"||el.tagName==="BUTTON"?false:el.value!==el.defaultValue;
const dirtyForms=root=>[...root.querySelectorAll('form:not(#joinF):not(#whoF):not([data-f="carnet"])')].filter(f=>[...f.elements].some(fieldDirty));
function quitPanel(root){const l=dirtyForms(root);if(!l.length)return true;if(!confirm(QUIT_MSG))return false;l.forEach(f=>f.reset());return true}
/* Nouveau spot ouvert depuis une journée : la croix, « retour » ou Échap font comme « Annuler », ils ramènent à la
   journée telle que tapée (#248). Vrai : c'est fait (ou refusé), la fiche ne se ferme pas. */
function spotRetour(){if(!(on("sheet")&&EDR&&EDR.afterDay&&$("edF")))return false;$("edF").querySelector('[data-a="cancel"]').click();return true}
/* les fermetures demandées à la main ; celles que fait l'appli (vers une fiche, la carte) ne passent pas ici */
function mayClose(t){
  if((t.closest("#shX,#shB [data-xx]")||t.id==="scrim")&&(xpRetour()||spotRetour()))return false;
  /* une autre rubrique de Sécurité efface la fiche du bateau en cours de saisie */
  const sb=t.closest("#secP [data-sec]");if(sb&&sb.dataset.sec!==SEC.tab)return quitPanel($("secP"));
  if(t.closest("#shX"))return quitSheet();
  /* dans le menu du skipper, reculer d'une page garde la saisie : rien à demander (#583) */
  if(t.closest("#crX"))return skNiveau()>0||quitPanel($("crewP"));
  if(t.closest("#inX"))return quitPanel($("infoP"));
  if(t.closest('[data-a2="docX"],[data-a2="docE"]'))return quitPanel($("crewP"));
  /* changer de rubrique efface le formulaire affiché (#165) ; retoucher la même, non */
  const ct=t.closest('#crT [data-ct],#crB [data-ct="crew"]'),cg=t.closest("#crT [data-cg]");
  if((ct&&ct.dataset.ct!==CT)||(cg&&cg.dataset.cg!==groupOf(CT)))return quitPanel($("crewP"));
  if(t.closest("#retX"))return quitPanel($("retM"));
  if(t.closest("[data-home]"))return quitPanel($("crewP"))&&quitPanel($("infoP"));
  if(t.id==="scrim"&&!S.editing)return quitPanel($("crewP"))&&quitPanel($("infoP"));
  return true}
addEventListener("click",e=>{if(e.target.closest&&!mayClose(e.target)){e.preventDefault();e.stopImmediatePropagation()}},true);
addEventListener("keydown",e=>{if(e.key!=="Escape")return;
  /* plein écran : Échap la ferme, et elle seule */
  if(VZ||$("feuille")){e.preventDefault();e.stopImmediatePropagation();if(VZ)vzClose();else frClose();return}
  if(MN&&!on("infoP")){e.preventDefault();e.stopImmediatePropagation();mnFerme();return}
    /* petite fenêtre ou placement au-dessus : Échap ne concerne pas le panneau */
    if(on("fondM")){e.preventDefault();e.stopImmediatePropagation();$("fondM").classList.remove("on");return}
    if(on("nvM")){e.preventDefault();e.stopImmediatePropagation();$("nvM").classList.remove("on");return}
    if(on("whoM")||on("instM")||on("plusM")||S.placing)return;
    if(xpRetour()||spotRetour()){e.preventDefault();e.stopImmediatePropagation();return}
    const r=$("retM")&&$("retM").classList.contains("on")?$("retM"):
    !$("sheet").classList.contains("on")?$("crewP").classList.contains("on")?$("crewP"):$("infoP").classList.contains("on")?$("infoP"):null:null;
  if(r&&!quitPanel(r)){e.preventDefault();e.stopImmediatePropagation()}},true);

/* ---------- « retour » d'Android ----------
   Chaque fenêtre ouverte ajoute une entrée à l'historique du navigateur : « retour » l'enlève, et on
   ferme la fenêtre du dessus. Quand plus rien n'est ouvert, « retour » quitte l'appli comme avant.
   Les entrées sont ajoutées à l'ouverture (donc après un toucher) : Chrome ignore celles ajoutées sans. */
const on=id=>!!$(id)&&$(id).classList.contains("on");
/* de la plus haute à la plus basse : ouverte ?, comment la fermer (false : la personne a refusé) */
const shown=id=>!!$(id)&&$(id).style.display!=="none";
/* photo en grand */
const VZCOUCHE=[()=>!!VZ,()=>vzClose()];
/* dernière des petites fenêtres : « Mes voyages » range ses écrans juste en dessous (voyages-liste.js) */
const FONDCOUCHE=[()=>on("fondM"),()=>$("fondM").classList.remove("on")];
/* le panneau Équipage : « Modifier le voyage » (v3/contenu-ecran.js) range ses crans juste avant */
const CREWCOUCHE=[()=>on("crewP"),()=>{if(quitPanel($("crewP")))userClose("crew")}];
const LAYERS=[
  /* les journaux (technique, versions) couvrent tout */
  [()=>shown("dbgBox"),()=>$("dbgBox").querySelector('[data-d="x"]').click()],
  [()=>shown("chgBox"),()=>{$("chgBox").style.display="none"}],
  [()=>!!CNV,()=>{CNV=null;cnView()}],
  /* photo en grand et feuille de route : plein écran, par-dessus la fiche ou le panneau */
  VZCOUCHE,
  /* une manœuvre en plein écran (#585) : « retour » revient à la liste, sauf sous « Urgences » */
  [()=>!!MN&&!on("infoP"),()=>mnFerme()],
  [()=>!!$("feuille"),()=>frClose()],
  [()=>on("retM"),()=>{if(quitPanel($("retM")))$("retM").classList.remove("on")}],
  [()=>on("nvM"),()=>$("nvM").classList.remove("on")],
  [()=>on("instM"),()=>$("instM").classList.remove("on")],
  [()=>on("plusM"),()=>plusFerme()],
  FONDCOUCHE,
  /* première ouverture (#514) : comptée comme ouverte, mais « retour » ne la ferme pas avant la dernière page */
  [()=>on("whoM"),()=>{if(presBloque())return;$("whoM").classList.remove("on");afterWho=null}],
  [()=>!!S.placing,()=>$("placeX").click()],
  [()=>on("sheet"),()=>{if(!xpRetour()&&!spotRetour()&&quitSheet())closeSheet()}],
  /* recherche autour d'un point, lieux sur la carte : « retour » la termine d'abord (#213) */
  [()=>!!XP.pin&&!on("sheet")&&!on("infoP")&&!on("crewP")&&!on("usP")&&(navLarge()||!on("rubP"))&&$("splash").classList.contains("off"),()=>pinEnd()],
  /* « Ce qui sert » : le détail d'une fonction revient d'où l'on vient, puis l'écran se ferme */
  [()=>on("usP")&&USVUE.startsWith("f-"),()=>usVa(USRET)],
  [()=>on("usP"),()=>usFerme()],
  /* carnet : la page d'un jour revient à la semaine (#315) */
  [()=>on("infoP")&&cnBordVu(),()=>cnBordFermer()],
  [()=>on("infoP")&&cnFeuilleVue(),()=>cnRanger()],
  [()=>on("infoP")&&cnDansUneVue(),()=>cnAller("")],
  [()=>on("infoP"),()=>{if(quitPanel($("infoP")))userClose("info")}],
  /* menu du skipper : un cran par niveau avant de fermer le panneau (#583, menu-skipper.js) */
  [()=>skNiveau()>1,()=>skRecule()],
  [()=>skNiveau()>0,()=>skRecule()],
  /* dans une série ou une fiche de série : « retour » revient au grand quiz avant de fermer (#586) */
  [()=>on("crewP")&&jeuDedans(),()=>jeuRecule()],
  CREWCOUCHE,
  /* la liste d'une rubrique, sous sa page (#545) ; en large, le menu est toujours là et ne compte pas */
  /* venue de « Me préparer » : un cran de plus (#586) */
  [()=>on("rubP")&&!navLarge()&&NAVPREP&&NAVK!=="prep",()=>navRemonte()],
  [()=>on("rubP")&&!navLarge(),()=>goHome()],
  /* tout en bas : la carte ouverte par le bouton principal de l'accueil (#198) */
  [()=>VENU&&$("splash").classList.contains("off"),()=>goHome()],
];
/* Avant et après la croisière, « retour » sur cette carte ramène à l'accueil ; à bord, il quitte (choix de
   François). Seul le bouton principal compte : un panneau ouvert depuis l'accueil y revient déjà quand on le
   ferme ; si l'on en sort vers la carte (une idée, une escale), « retour » quitte.
   syncHist est rappelé ici : l'observateur peut passer avant que VENU soit posé. */
var VENU=false;
/* après la croisière, ce bouton ouvre le carnet (#315) : un panneau, pas la carte */
$("goB").addEventListener("click",()=>{VENU=PHASE()!=="trip"&&!(PHASE()==="after"&&TK&&!VIS);syncHist()});
const openCount=()=>LAYERS.filter(l=>l[0]()).length;
/* après un rechargement, les entrées d'avant sont encore là : syncHist les retire */
let HN=history.state&&history.state.ion||0,HWAIT=0;
if(!history.state)history.replaceState({ion:0},""); /* reconnaît une page déjà ouverte par l'appli */
function syncHist(){if(HWAIT)return;const n=openCount();
  if(n>HN){while(HN<n)history.pushState({ion:++HN},"")}
  else if(n<HN){const d=HN-n;HN=n;HWAIT=setTimeout(()=>{HWAIT=0;syncHist()},1000);history.go(-d)}}
addEventListener("popstate",()=>{
  /* en aperçu (#31), reculer jusqu'à une adresse sans « ap=1 », c'est revenir en skipper */
  if(APERCU&&!/[#&]ap=1(&|$)/.test(location.hash)){location.reload();return}
  /* Adresse d'un autre voyage. Entrée neuve (sans état) : un lien touché, voir hashchange (socle.js).
     Entrée déjà vue : « retour » après un lien accepté ; on ne rouvre pas l'ancien voyage, on recule encore. */
  if(linkElsewhere()){if(history.state){history.replaceState(history.state,"",HASH0||coAdresse());history.back()}return}
  /* le lien de son propre voyage, retouché : une page de plus, rien à fermer ni à recharger */
  /* le navigateur vient d'ajouter une page : on la reprend, sinon le « retour » suivant ne ferait rien (#213) */
  /* seulement pour le lien d'équipage : un lien de voyage passé ou de rubrique doit garder sa page */
  if(!history.state){if(/^#k=/.test(location.hash))history.back();else history.replaceState({ion:HN},"");return}
  if(HWAIT){clearTimeout(HWAIT);HWAIT=0;syncHist();return}
  const k=history.state&&history.state.ion||0;
  if(k>HN)HN=k; /* « Avancer » : l'entrée retrouvée sans fenêtre sera retirée par syncHist (#213) */
  else if(k<HN){HN=k;if(openCount()>k){const top=LAYERS.find(l=>l[0]());if(top)top[1]()}}
  syncHist()});
{const mo=new MutationObserver(syncHist),watch=el=>mo.observe(el,{attributes:true,attributeFilter:["class"]});
  ["sheet","infoP","crewP","rubP","usP","whoM","nvM","instM","plusM","fondM","placeB","xpB","splash"].forEach(id=>watch($(id)));
  /* le souvenir en grand et la fenêtre de remarque sont créés à la demande, au bout de la page */
  const creee=n=>{if(n.id==="retM")watch(n);else if(n.id==="dbgBox"||n.id==="chgBox")mo.observe(n,{attributes:true,attributeFilter:["style"]})};
  ["dbgBox","chgBox"].forEach(id=>{if($(id))creee($(id))});
  new MutationObserver(l=>{l.forEach(m=>m.addedNodes.forEach(creee));syncHist()}).observe(document.body,{childList:true})}
syncHist();
