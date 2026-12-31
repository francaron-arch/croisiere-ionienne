//~ Navigation du voyage (#545) : la porte unique des pages, la liste des rubriques, le retour nommé.
/* ---------- navigation ----------
   L'arborescence vient d'arbre() (core.js). Les pages restent les panneaux Infos et Équipage : ici on choisit
   laquelle montrer. Au téléphone, une rubrique à plusieurs pages ouvre sa liste (#rubP), sous la page ;
   fermer la page la montre de nouveau. En écran large, #rubP reste à gauche et porte tout le menu (nav.css). */
let NAVK=null; /* rubrique dont la liste est ouverte ; "prep" : la liste « Me préparer » (#586), hors d'arbre() */
let NAVPREP=false; /* la rubrique ouverte vient de « Me préparer » : « retour » y revient */
/* les pages de l'onglet Jeux partagent la vue « jeu » : SEC.page dit laquelle */
const NAVJEU={jeux:"quiz",manoeuvre:"man",noeuds:"noeuds",classement:"rang",badges:"badges"};
/* var : closeInfo et closeCrew, lus avant ce fichier, s'en servent. Vrai : le panneau se ferme pour revenir à sa liste ou changer de page. */
var NAVGARDE=false;
/* L'appli ferme un panneau elle-même (vers la carte ou une fiche) : la liste restée dessous s'en va aussi. */
function navCede(){if(!NAVGARDE&&!navLarge())navFerme()}
function navGarde(f){const avant=NAVGARDE;NAVGARDE=true;try{return f()}finally{NAVGARDE=avant}}
const navLarge=()=>matchMedia("(min-width:1000px) and (min-height:600px) and (orientation:landscape)").matches;
const navArbre=()=>arbre({phase:PHASE(),joursAvant:joursAvant(departVoyage(),Date.now()),vis:VIS,ferme:infoFerme()});
const navDe=p=>navArbre().find(e=>e.pages.some(x=>x.id===p));
const NAVINFOS=["voyage","budget","bateau","sac","meteo","rythme","eau","carnet","urg"];
const NAVCREW={resas:"docs",crew:"crew",idees:"ideas",apporte:"bring",jeux:"jeu",manoeuvre:"jeu",noeuds:"jeu",classement:"jeu",badges:"jeu"};
const NAVSEC={reflex:"reflex",regles:"regles",vhf:"vhf",nbateau:"bateau"};
/* La page affichée, lue à l'écran : d'autres chemins que ce menu ouvrent aussi les panneaux (lien, notification). */
function navPage(){
  if($("infoP").classList.contains("on")){const o=document.querySelector("#infoP .ipane.on"),t=o&&o.dataset.p;
    if(t==="sec")return SEC.tab==="bateau"?"nbateau":SEC.tab;return t||""}
  if($("crewP").classList.contains("on")&&CT==="jeu")return Object.keys(NAVJEU).find(k=>NAVJEU[k]===SEC.page)||"";
  if($("crewP").classList.contains("on"))return Object.keys(NAVCREW).find(k=>NAVCREW[k]===(CT==="polls"?"ideas":CT))||"";
  return""}
/* La seule porte : une page fermée à cette personne ne s'ouvre pas, et une saisie en cours se confirme. */
function ouvrePage(id){
  if(!navDe(id))return false;
  if(!quitSheet()||!quitPanel($("crewP"))||!quitPanel($("infoP")))return false;
  NAVGARDE=true;
  if(S.placing)endPlacing();closeSheet();usFerme();
  if(NAVJEU[id])SEC.page=NAVJEU[id];
  if(NAVCREW[id]){closeInfo();if(!$("splash").classList.contains("off"))enter();openCrew(NAVCREW[id]);$("crewP").scrollTop=0}
  else{closeCrew();if(!$("splash").classList.contains("off"))enter();if(id==="carnet")CNVUE="";
    if(NAVSEC[id])SEC.tab=NAVSEC[id];openInfo(NAVSEC[id]?"sec":NAVINFOS.includes(id)?id:"urg")}
  NAVGARDE=false;
  /* mesure d'usage : mêmes noms qu'avant (usage.js) */
  if(id==="meteo")usage("meteo");if(id==="resas")usage("resas");if(Object.prototype.hasOwnProperty.call(USRUB,id))USRUB[id]();
  navDessine();return true}
/* « Me préparer » (#586) : au téléphone la liste des rubriques ; en large le menu les porte toutes, on ouvre la première. */
function navPrepare(){
  if(navLarge()){const e=navArbre().find(x=>x.k!=="quiz");if(e)navOuvre(e.k);return}
  if(!quitSheet()||!quitPanel($("crewP"))||!quitPanel($("infoP")))return;
  if(!$("splash").classList.contains("off"))enter();navGarde(()=>{closeSheet();closeCrew();closeInfo();usFerme()});
  NAVK="prep";NAVPREP=false;navDessine();$("rubP").classList.add("on");$("rubP").scrollTop=0}
/* un cran plus haut : de la liste d'une rubrique à « Me préparer » */
function navRemonte(){NAVK="prep";NAVPREP=false;navDessine();$("rubP").scrollTop=0;syncHist()}
/* Une rubrique touchée (accueil, menu) : sa page si elle n'en a qu'une, sinon sa liste. */
function navOuvre(k){const dePrep=NAVK==="prep"&&$("rubP").classList.contains("on"),e=navArbre().find(x=>x.k===k||k==="votes"&&x.k==="idees"||k==="idee"&&x.k==="idees");if(!e)return;
  const accueil=!$("splash").classList.contains("off"),seule=e.pages.length===1;
  /* venue de « Me préparer », la page se ferme sur cette liste, restée dessous */
  if(seule){if(ouvrePage(e.pages[0].id)&&accueil)FROMHOME=NAVCREW[e.pages[0].id]?"crew":"info";if(!dePrep){NAVK=null;if(!navLarge())$("rubP").classList.remove("on")}navDessine();return}
  if(navLarge()){NAVK=e.k;if(ouvrePage(e.pages[0].id)&&accueil)FROMHOME=NAVCREW[e.pages[0].id]?"crew":"info";return}
  if(!quitSheet()||!quitPanel($("crewP"))||!quitPanel($("infoP")))return;
  if(accueil)enter();navGarde(()=>{closeSheet();closeCrew();closeInfo();usFerme()});
  NAVPREP=dePrep;NAVK=e.k;navDessine();$("rubP").classList.add("on");$("rubP").scrollTop=0;syncHist()}
function navFerme(){NAVK=null;NAVPREP=false;$("rubP").classList.remove("on")}
/* Pastilles : ce qui attend un geste, sur son entrée. */
function navCompte(id){const ids=crewSur();
  /* les votes à donner, et les idées des autres sans mon pouce : comme l'ancien onglet */
  if(id==="idees")return ME?DATA.polls.filter(p=>!p.closed&&!(p.votes&&p.votes[ME]!=null)).length+DATA.ideas.filter(i=>!ideaInProg(i,PROG)&&!(i.likes&&i.likes[ME])&&i.by!==ME).length:0;
  if(id==="apporte")return DATA.bring.filter(b=>!porteurPresent(b.who,ids)).length;
  if(id==="carnet")return ISSK?DATA.carnetp.length:0;
  return 0}
const navPuce=n=>n?'<span class="cnt">'+n+'</span>':"";
/* Le menu : au téléphone la liste d'une rubrique, en large toutes les rubriques, celle de la page dépliée. */
function navDessine(){
  const large=navLarge(),A=navArbre(),ici=navPage(),dIci=navDe(ici),ouvert0=$("infoP").classList.contains("on")||$("crewP").classList.contains("on");
  let h="";
  const jeux=A.find(e=>e.k==="quiz"),enJeux=large&&ouvert0&&dIci&&dIci.k==="quiz";
  if(enJeux){ /* l'onglet Jeux a son propre menu */
    h='<h2>Jeux</h2>'+jeux.pages.map(p=>'<button data-page="'+p.id+'"'+(p.id===ici?' class="on" aria-current="page"':"")+'><b>'+esc(p.t)+'</b></button>').join("")+navTotal()}
  else if(large){
    /* pas encore entré (#535) : la sécurité seule, pas de programme */
    h=(infoFerme()?"":'<button data-page="programme"'+(ouvert0?"":' class="on" aria-current="page"')+'><i>🗺️</i><b>Programme</b></button>')+A.filter(e=>e.k!=="quiz").map(e=>{
      const seule=e.pages.length===1,ouvert=!seule&&(dIci&&dIci.k===e.k),n=ouvert?0:e.pages.reduce((s,p)=>s+navCompte(p.id),0),on=seule&&e.pages[0].id===ici;
      return'<button data-rub="'+e.k+'"'+(on?' class="on" aria-current="page"':"")+(seule?"":' aria-expanded="'+!!ouvert+'"')+'><i>'+e.i+'</i><b>'+esc(e.t)+'</b>'+navPuce(n)+(seule?"":'<em aria-hidden="true">'+(ouvert?"▾":"›")+'</em>')+'</button>'+
        (ouvert?'<div class="navs">'+e.pages.map(p=>'<button data-page="'+p.id+'"'+(p.id===ici?' class="on" aria-current="page"':"")+'><b>'+esc(p.t)+'</b>'+navPuce(navCompte(p.id))+'</button>').join("")+'</div>':"")}).join("")}
  else if(NAVK==="prep")h='<h2>'+esc(libPrep(PHASE()))+'</h2>'+prepListe().filter(x=>navArbre().some(e=>e.k===navCle(x.k))).map(x=>{const e=A.find(y=>y.k===navCle(x.k));
    return'<button data-rub="'+x.k+'"><i>'+x.i+'</i><b>'+esc(x.t)+(x.s?'<small>'+esc(x.s)+'</small>':"")+'</b>'+navPuce(e.pages.reduce((s,p)=>s+navCompte(p.id),0))+'<em aria-hidden="true">›</em></button>'}).join("");
  else{const e=A.find(x=>x.k===NAVK),j=NAVK==="quiz";
    if(e)h='<h2>'+esc(e.t)+'</h2>'+(j?navTotal():"")+e.pages.map(p=>'<button data-page="'+p.id+'"><b>'+esc(p.t)+(j&&p.id==="jeux"&&navInvite()?'<small>à toi de jouer</small>':"")+'</b>'+navPuce(navCompte(p.id))+'<em aria-hidden="true">›</em></button>').join("")}
  if(large){const sk=skMenuLarge();if(sk)h=sk} /* la page Skipper a son propre menu (#583) */
  if($("rubB").innerHTML!==h)$("rubB").innerHTML=h;
  /* la liste Jeux est le premier étage de son onglet : pas de retour à l'écran */
  $("rubX").hidden=NAVK==="quiz";$("rubX").textContent="‹ "+(NAVPREP&&NAVK!=="prep"?libPrep(PHASE()):"Accueil");$("rubX").setAttribute("aria-label","Revenir : "+$("rubX").textContent.slice(2));
  /* en large, le menu est toujours là dans le voyage ; la place change : la carte se redessine */
  const dedans=large&&$("splash").classList.contains("off")&&!document.documentElement.classList.contains("aporte")&&!($("vyP")&&$("vyP").classList.contains("on"));
  if(document.documentElement.classList.contains("navG")!==dedans){document.documentElement.classList.toggle("navG",dedans);$("rubP").classList.toggle("on",dedans);setTimeout(()=>dispatchEvent(new Event("resize")))}
  else if(large)$("rubP").classList.toggle("on",dedans);
  navRetour()}
/* « idee » et « votes » sont les noms de la rubrique Idées dans la liste « Me préparer » */
const navCle=k=>k==="votes"||k==="idee"?"idees":k;
/* le total de la personne au quiz, seulement quand ses résultats sont reçus */
const navTotal=()=>quizKnown()&&mnKnown()?'<p class="navtot">Ton total : '+fmtPts(quizMesPoints())+' sur '+(QZ_OK*Object.keys(QMAP).length+mvMax()).toLocaleString("fr-FR")+'</p>':"";
const navInvite=()=>accInvite({ouvert:quizOpen(),recu:!!GOT.quiz,compte:quizCounts(),reste:quizReste()})==="quiz";
const navPageCrew=()=>{const id=CT==="jeu"?navPage()||"jeux":Object.keys(NAVCREW).find(k=>NAVCREW[k]===(CT==="polls"?"ideas":CT)),e=id&&navDe(id);return e?e.pages.find(x=>x.id===id).t:"L'équipage"};
/* Le bouton de retour dit où il mène. Il reste le bouton de fermeture du panneau (#inX, #crX). */
function navRetour(){
  const liste=!navLarge()&&$("rubP").classList.contains("on")&&(NAVK==="prep"?{t:libPrep(PHASE())}:navArbre().find(x=>x.k===NAVK));
  for(const [id,qui] of [["inX","info"],["crX","crew"]]){
    /* « Urgences » posé sur une page de l'équipage : on revient à elle */
    const dessous=qui==="info"&&$("crewP").classList.contains("on")?(CT==="skipper"?"Menu skipper":navPageCrew()):qui==="crew"?skDessous():"";
    const n=dessous||(qui==="crew"&&!navLarge()&&jeuDedans()?"Le grand quiz":liste?liste.t:FROMHOME===qui?"Accueil":qui==="crew"&&CT==="skipper"&&SKRET?"L'équipage":"Programme"),t="‹ "+n,b=$(id);
    if(b.textContent!==t){b.textContent=t;b.setAttribute("aria-label","Revenir : "+n)}}}
$("rubB").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
  if(b.dataset.rub)navOuvre(b.dataset.rub);
  else if(b.dataset.page==="programme"){if(infoFerme()||!quitSheet()||!quitPanel($("crewP"))||!quitPanel($("infoP")))return;navFerme();$("goProg").click();closeCrew();closeInfo();closeSheet();navDessine()}
  else ouvrePage(b.dataset.page)});
$("rubX").onclick=()=>{if(NAVPREP&&NAVK!=="prep")navRemonte();else goHome()};
/* L'appli installée peut pivoter sur tablette (manifest sans « portrait », #545) ; un téléphone, lui, reste debout.
   Refusé par le navigateur hors appli installée : sans importance. */
if(isStandalone()&&Math.min(screen.width,screen.height)<600&&screen.orientation&&screen.orientation.lock)screen.orientation.lock("portrait").catch(()=>{});
/* le menu et les retours suivent ce qui est à l'écran et ce qui arrive */
{let prevu=0;const redit=()=>{if(prevu)return;prevu=1;queueMicrotask(()=>{prevu=0;navDessine();barreEtat();syncHist()})};
  const mo=new MutationObserver(redit);for(const id of ["infoP","crewP","splash","rubP"])mo.observe($(id),{attributes:true,attributeFilter:["class"]});
  new MutationObserver(redit).observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
  $("infoP").addEventListener("click",redit);APRES_CREW.push(redit);APRES_ONGLET.push(redit);
  setTimeout(redit);
  /* dans une série ou sa fiche, le bouton de retour remonte d'un cran, comme celui du téléphone (#586) */
  $("crX").addEventListener("click",e=>{if(!navLarge()&&jeuDedans()){e.stopImmediatePropagation();jeuRecule()}},true);
  matchMedia("(min-width:1000px) and (min-height:600px) and (orientation:landscape)").addEventListener("change",()=>{
    /* la liste du téléphone et le menu large sont le même panneau : la rubrique suit la rotation, dans les deux sens */
    const p=navPage(),e=p&&navDe(p);
    if(!navLarge()){/* la liste « Me préparer » restée dessous survit à la rotation */
      if(p&&NAVK!=="prep")NAVK=e&&e.pages.length>1&&FROMHOME===null?e.k:null;$("rubP").classList.toggle("on",!!NAVK&&$("splash").classList.contains("off"));document.documentElement.classList.remove("navG")}
    else if(NAVK&&!p&&$("rubP").classList.contains("on")&&!$("crewP").classList.contains("on")&&!$("infoP").classList.contains("on")){/* un panneau ouvert par-dessus (menu skipper) reste en place */const x=navArbre().find(y=>NAVK==="prep"?y.k!=="quiz":y.k===NAVK);if(x){if(NAVK!=="prep")NAVK=x.k;ouvrePage(x.pages[0].id)}}
    navDessine()})}
