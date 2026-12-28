//~ Accueil (#479, #420) : barre du bas, fenêtre « Plus », bouton « Aujourd'hui » à bord.
//~ Sommaire : classes du téléphone · fenêtre « Plus » · barre du bas · bouton principal. Les accueils sans voyage
//~ à venir sont dans v3/voyages-mon-accueil.js.
/* ---------- ce que le téléphone sait dès l'ouverture ----------
   La mise en page de l'accueil ne dépend que de ces deux classes, jamais de ce qui arrive après : sinon les
   boutons bougeaient sous le doigt (#420). « lie » : la place du « Bonjour » est gardée ; « avant » : le titre
   cède la place aux pastilles sur un écran court. */
document.documentElement.classList.toggle("lie",!!TK&&!VIS);
document.documentElement.classList.toggle("avant",!!TK&&!VIS&&(PHASE()==="prep"||PHASE()==="soon"));

/* ---------- « Plus » ---------- */
const plusFerme=()=>$("plusM").classList.remove("on");
/* « Mes réglages » (#235) : ce qui ne vaut que pour ce téléphone, au même endroit ; rien pour un visiteur */
function regDessine(){const nom=TK&&!VIS&&ME&&DATA.crew.some(m=>m.id===ME),aff=affBlock();
  $("regS").innerHTML=nom||aff?'<h2>Mes réglages</h2>'+(nom?'<div class="regq"><span>Tu es <b>'+esc(mName(ME))+'</b></span><button type="button" class="btn s sm" data-reg="who">Changer</button></div>':'')+aff:""}
function plusOuvre(){const moi=!!TK&&!VIS;$("plusCn").hidden=!moi;updInst();regDessine();$("plusM").classList.add("on");setTimeout(()=>$("plusX").focus({preventScroll:true}),60)}
$("goPlus").onclick=plusOuvre;
/* le fond ferme ; un choix ferme aussi, avant que son propre geste (déjà branché sur le bouton) n'agisse */
$("plusM").addEventListener("click",e=>{const a=e.target.closest("[data-aff]");if(a){choisirAffichage(a.dataset.aff);return} /* la fenêtre reste : on voit l'effet */
  if(e.target===$("plusM")||e.target.closest("button"))plusFerme();
  if(e.target.closest("[data-reg]")){afterWho=null;openWho("court")}});
$("plusCn").onclick=()=>{const h=deLAccueil();goCarnet();if(h)FROMHOME="info"};
$("plusJ").onclick=()=>$("spVer").click();

/* ---------- barre du bas (#510) ----------
   La même sur tous les écrans. Toucher un onglet quitte d'abord l'écran en cours, avec les mêmes questions que
   sa croix (saisie non enregistrée), puis le bouton agit. BARRE_QUITTE : ce que d'autres modules ont à quitter
   (« Mes voyages », absent de la démo), appelé en dernier ; faux : la personne reste. */
var BARRE_QUITTE=[];
function barreQuitte(accueil){
  if(!quitSheet()||!quitPanel($("crewP"))||!quitPanel($("infoP"))||!BARRE_QUITTE.every(f=>f()))return false;
  if(accueil)return true;
  if(S.placing)endPlacing();closeSheet();closeCrew();closeInfo();usFerme();plusFerme();return true}
/* « Plus » s'ouvre par-dessus l'écran et « Installer » aussi : eux ne quittent rien. Le carnet, lui, change d'écran. */
for(const id of ["accB","plusM"])$(id).addEventListener("click",e=>{const b=e.target.closest("button");
  if(!b||!(id==="accB"?!["goPlus","instT"].includes(b.id):b.id==="plusCn"))return;
  /* lu avant de quitter : fermer un panneau oublie qu'il venait de l'accueil */
  BARRE_DEPUIS=!!FROMHOME&&($("crewP").classList.contains("on")||$("infoP").classList.contains("on"));
  if(!barreQuitte(b.id==="goAcc")){e.preventDefault();e.stopImmediatePropagation()}},true);
$("goAcc").onclick=()=>goHome();
/* l'onglet de l'écran affiché ; « passés » : sans voyage à venir, « Voyages » est un onglet */
function barreEtat(){
  const on=id=>!!$(id)&&$(id).classList.contains("on"),accueil=!$("splash").classList.contains("off"),
    k=on("vyP")?($("goVoyB")&&!$("goVoyB").hidden?"goVoyB":"goAcc"):on("infoP")?"goInfo":on("crewP")?"goCrew":on("usP")?"":accueil?"goAcc":"goProg",
    A=$("accB"),seul=on("vyP")||on("infoP")||on("crewP")||on("usP")||!accueil;
  A.querySelectorAll("button").forEach(b=>{const la=b.id===k;b.classList.toggle("on",la);if(la)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
  /* « Installer » ne prend une case qu'à l'accueil ; elle remplace alors « Accueil », sinon six cases ne tiennent pas */
  A.classList.toggle("ailleurs",seul);$("goAcc").hidden=!seul&&!$("instT").hidden&&!document.querySelector(".isVis")}
{const mo=new MutationObserver(barreEtat),voit=id=>{if($(id))mo.observe($(id),{attributes:true,attributeFilter:["class","hidden"]})};
  ["splash","crewP","infoP","usP","instT","goVoyB"].forEach(voit);
  new MutationObserver(l=>l.forEach(m=>m.addedNodes.forEach(n=>{if(n.id==="vyP"){voit("vyP");barreEtat()}}))).observe(document.body,{childList:true});
  setTimeout(()=>{voit("goVoyB");barreEtat()})}
/* « Programme » : la carte et la semaine, comme le bouton principal avant le départ (« retour » ramène ici, #198) */
$("goProg").onclick=()=>{enter();VENU=PHASE()!=="trip";syncHist()};

/* ---------- bouton principal à bord ----------
   « Aujourd'hui : <mouillage du soir> » ouvre la carte sur la journée. Hors des jours du programme (rare), il
   reste « Embarquer ». Refait quand le programme change et quand le jour tourne ; en historique, le bouton
   est pris par voyage-histoire.js. */
let ctaAvant=null; /* le bouton d'avant « Aujourd'hui », rendu si la croisière finit appli ouverte */
function ctaJour(){const go=$("goB");if(document.documentElement.classList.contains("hiM"))return;
  if(PHASE()!=="trip"){if(ctaAvant){go.innerHTML=ctaAvant.h;go.onclick=ctaAvant.c;delete go.dataset.t;ctaAvant=null}ctaPhase();return}
  const j=todayDay(),d=j&&DAY[j],s=d&&d.night&&BY[d.night],
    t=d?"☀️ Aujourd'hui"+(s?" : "+s.short:""):"Embarquer";
  if(go.dataset.t===t)return;if(!ctaAvant)ctaAvant={h:go.innerHTML,c:go.onclick};go.dataset.t=t;
  go.innerHTML='<span>'+esc(t)+'</span> <svg class="ic" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  go.onclick=()=>{const k=todayDay();enter();if(k&&DAY[k])setDay(k)}}
ctaJour();setInterval(ctaJour,60e3);document.addEventListener("visibilitychange",()=>{if(!document.hidden)ctaJour()});
