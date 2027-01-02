//~ Panneau Infos et accueil.
/* ---------- infos ---------- */
/* Infos ou l'espace équipage ouverts depuis l'accueil (« info » / « crew ») : les fermer y ramène.
   Toute autre ouverture, ou une fermeture faite par l'appli (vers une fiche, la carte), l'oublie. */
let FROMHOME=null,BARRE_DEPUIS=false; /* BARRE_DEPUIS : la barre vient de fermer un panneau lui-même ouvert depuis l'accueil */
const deLAccueil=()=>!$("splash").classList.contains("off")||BARRE_DEPUIS;
function userClose(which){if(which==="crew"&&skRetour())return;if(FROMHOME===which)goHome();else navGarde(which==="crew"?closeCrew:closeInfo)}
/* Première ouverture : le trajet avant le départ, la météo pendant la croisière ; ensuite on retrouve sa rubrique. */
let INFOVU=false;
/* Pas encore entré (aucun voyage sur ce téléphone, ou entrée avec Google en attente sans prénom) : seule « Sécurité » se
   montre (#535). Masquer n'est pas cacher : ces textes sont dans l'appli publiée. Déjà à bord, hors ligne compris : rien ne change. */
let INFOFERME=false;
const infoFerme=()=>document.documentElement.classList.contains("accR")||typeof PO!=="undefined"&&!!PO.vue&&!ME;
function openInfo(tab){FROMHOME=null;const f=infoFerme();if(tab||!INFOVU||f||INFOFERME)setTab(tab||infoHome());INFOVU=true;$("infoP").classList.add("on");$("scrim").classList.add("on");metAgain();APRES_INFOS.forEach(f=>f());setTimeout(()=>$("inX").focus({preventScroll:true}),60)} /* metAgain : panneau rouvert sur la Météo, la mer a pu manquer entre-temps (#170) */
function infoHome(){return PHASE()==="trip"?"meteo":"voyage"}
function closeInfo(){if($("infoP").classList.contains("on"))navCede();if(FROMHOME==="info")FROMHOME=null;$("infoP").classList.remove("on");if(!$("sheet").classList.contains("on")&&!$("crewP").classList.contains("on"))$("scrim").classList.remove("on");APRES_FERME_INFOS.forEach(f=>f())}
/* Onglets du panneau Infos. Ne touche qu'aux panneaux de #infoP : viser toutes les .ipane vidait aussi le panneau Équipage (bug corrigé). */
/* Deux lignes : trois groupes, puis les rubriques du groupe affiché. */
function setTab(t){INFOFERME=infoFerme();if(INFOFERME&&!document.querySelector('#itabs [data-g="secu"][data-t="'+t+'"]'))t="urg";
  document.querySelectorAll("#itabs [data-ig]").forEach(b=>{b.hidden=INFOFERME&&b.dataset.ig!=="secu"});
  const cur=document.querySelector('#itabs [data-t="'+t+'"]'),g=cur&&cur.dataset.g;
  document.querySelectorAll("#itabs [data-t]").forEach(b=>{b.classList.toggle("on",b.dataset.t===t);b.hidden=b.dataset.g!==g});
  document.querySelectorAll("#itabs [data-ig]").forEach(b=>b.classList.toggle("on",b.dataset.ig===g));
  document.querySelectorAll("#infoP .ipane").forEach(p=>p.classList.toggle("on",p.dataset.p===t));$("infoP").scrollTop=0;APRES_ONGLET.forEach(f=>f(t))}
/* toucher un groupe ouvre sa première rubrique (les urgences pour « Sécurité ») */
$("itabs").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.t)setTab(b.dataset.t);else if(b.dataset.ig)setTab(document.querySelector('#itabs [data-g="'+b.dataset.ig+'"]').dataset.t)});
$("infoB").onclick=()=>openInfo();$("inX").onclick=()=>userClose("info");
$("scrim").onclick=()=>{if(S.editing)return;const w=!$("sheet").classList.contains("on")&&FROMHOME;SKRET=false;/* le fond ferme tout : pas de retour à l'équipage (#363) */closeSheet();if(w)userClose(w);closeInfo();closeCrew();usFerme()};
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if($("whoM").classList.contains("on")&&!$("instM").classList.contains("on")){if(!presBloque())$("whoM").classList.remove("on")}else if(S.placing){$("placeX").click()}else if($("plusM").classList.contains("on"))$("plusM").classList.remove("on");else if($("instM").classList.contains("on")){$("instM").classList.remove("on")}else if($("sheet").classList.contains("on")){if(!S.editing)closeSheet()}else if($("crewP").classList.contains("on"))userClose("crew");else if($("infoP").classList.contains("on"))userClose("info");else if($("rubP").classList.contains("on")&&!navLarge())goHome();else if(!$("splash").classList.contains("off")&&$("goB").offsetParent)$("goB").click()/* comme le bouton : « retour » ramène à l'accueil (#213) */}});
/*@inclure donnees/vol.js*/
/* le vol sur la carte d'Europe ; le cadre s'élargit si une des deux villes en sort */
function dessineVol(v){
 const W=600,H=340,lo0=Math.min(-6,v.a.lo-4,v.b.lo-4),lo1=Math.max(26,v.a.lo+4,v.b.lo+4),la0=Math.max(52,v.a.la+3,v.b.la+3),la1=Math.min(35.5,v.a.la-3,v.b.la-3),kx=W/(lo1-lo0),ky=H/(la0-la1);
 const Q=(la,lo)=>[((lo-lo0)*kx).toFixed(1),((la0-la)*ky).toFixed(1)];
 let g='<rect width="600" height="340" fill="#0d4a6e"/>'+EUROPE.map(r=>'<path d="M'+r.map(p=>Q(p[0],p[1]).join(" ")).join("L")+'Z" fill="#1d6a8f" stroke="#3a86ab" stroke-width=".8"/>').join("");
 const A=[v.a.la,v.a.lo],B=[v.b.la,v.b.lo],r=Math.PI/180,pts=[];
 const s=(la,lo)=>[Math.cos(la*r)*Math.cos(lo*r),Math.cos(la*r)*Math.sin(lo*r),Math.sin(la*r)],a=s(...A),b=s(...B),om=Math.acos(Math.min(1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2]))||1e-6;
 for(let i=0;i<=40;i++){const t=i/40,s1=Math.sin((1-t)*om)/Math.sin(om),s2=Math.sin(t*om)/Math.sin(om),x=s1*a[0]+s2*b[0],y=s1*a[1]+s2*b[1],z=s1*a[2]+s2*b[2];pts.push(Q(Math.atan2(z,Math.hypot(x,y))/r,Math.atan2(y,x)/r))}
 g+='<path d="M'+pts.map(p=>p.join(" ")).join("L")+'" fill="none" stroke="#ff6a3d" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>';
 const pa=Q(...A),pb=Q(...B),pm=pts[20];
 g+='<circle cx="'+pa[0]+'" cy="'+pa[1]+'" r="6" fill="#fff"/><circle cx="'+pb[0]+'" cy="'+pb[1]+'" r="7" fill="#ff6a3d" stroke="#fff" stroke-width="2"/>';
 g+='<g font-family="Figtree,system-ui,sans-serif" font-weight="800" fill="#fff"><text x="'+(+pa[0]+10)+'" y="'+(+pa[1]-8)+'" font-size="18">'+esc(v.de)+'</text><text x="'+(+pb[0]-12)+'" y="'+(+pb[1]+24)+'" font-size="18" text-anchor="end">'+esc(v.vers)+'</text>';
 g+='<text x="'+pm[0]+'" y="'+(+pm[1]-14)+'" font-size="15" text-anchor="middle" fill="#ffd2c2">'+(v.dit?"✈ "+esc(v.dit):"")+'</text></g>';
 $("fmap").innerHTML=g;$("fmap").setAttribute("aria-label","Trajet en avion de "+v.de+" à "+v.vers)}
dessineVol(VOL);
renderNights();
/*@inclure donnees/budget.js*/
$("water").innerHTML=EAU.map(w=>'<i class="'+w[1]+'" title="'+esc(w[2]||"")+'"><em>'+w[0]+(w[2]?" 💧":"")+'</em></i>').join("");
{const boat=(BUDGET.paye+BUDGET.pack)/BUDGET.parts,fl=BUDGET.vol,tot=boat+fl;$("perPers").textContent="≈ "+Math.round(tot)+" €";
 $("bars").innerHTML=[["Bateau (part de "+BUDGET.parts+")",boat,"#14a8bd"],["Avion aller-retour",fl,"#ff6a3d"]].map(b=>'<div class="bar"><span>'+esc(b[0])+'</span><b>'+Math.round(b[1])+' €</b><div><span style="width:'+(b[1]/tot*100).toFixed(1)+'%;background:'+b[2]+'"></span></div></div>').join("");
 $("btab").innerHTML=[...BUDGET.lignes,["Soit par personne (÷ "+BUDGET.parts+")",Math.round(boat)+" €"]].map((r,i,a)=>'<tr'+(i===a.length-1?' class="t"':'')+'><td>'+esc(r[0])+'</td><td>'+esc(r[1])+'</td></tr>').join("")}
/*@inclure donnees/verifications.js*/
/* Chiffres de l'accueil et des « Spots vérifiés » : recalculés depuis le programme affiché, donc
   à jour quand le skipper le change (#105). Appelée au démarrage et par refreshProg. */
function renderFigures(){
  const c=chiffresSemaine(DAYS.filter(d=>d.id!==VOYAGE.roles.dernier).map(d=>({nuit:d.night&&BY[d.night]?BY[d.night].type:"",mn:dayLen(d)})));
  const mets=t=>t.replace(/\{(total|min|max)\}/g,(_,k)=>c[k]);
  $("checks").innerHTML=CHECKS.map(x=>'<div class="chk" style="--k:'+({ok:"#2fa86e",warn:"#f2a03d",no:"#d64550"})[x[0]]+'"><b>'+({ok:"✓ ",warn:"! ",no:"✕ "})[x[0]]+esc(x[1])+'</b><p>'+esc(mets(x[2]))+(x[4]?'<span class="nvis"> '+esc(x[4])+'</span>':'')+'</p><small>Source : '+esc(x[3])+'</small></div>').join("");
  $("sfig").textContent=ligneChiffres(TOT,c.nuits)}
renderFigures();
$("creds").innerHTML=Object.keys(PH).map(k=>'<li>'+esc(PH[k].c)+' — <a href="'+PH[k].u+'" target="_blank" rel="noopener">'+esc(PH[k].a)+'</a></li>').join("")+'<li>Photos trouvées sur Flickr et Wikimedia Commons, ou tirées de l\x27annonce du bateau, pour un usage privé entre nous.</li>';

/* ---------- accueil ---------- */
/*@inclure donnees/accueil.js*/
$("slides").innerHTML=SLIDES.map((k,i)=>'<div class="sl'+(i?"":" on")+'"><img src="'+img(k)+'" alt="'+esc(PH[k].c)+'"'+(i?' loading="lazy"':'')+'></div>').join("");
$("dots").innerHTML=SLIDES.map((_,i)=>'<i'+(i?"":' class="on"')+'></i>').join("");
/* compte à rebours : refait chaque minute et au retour sur l'appli, qui peut rester ouverte des jours */
function renderCount(){$("spCount").textContent=compteARebours(voyageLe(VOYAGE.depart),Date.now(),finVoyage())}
renderCount();setInterval(renderCount,60e3);document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")renderCount()});
let si=0,sT=0;const setCred=()=>{const k=SLIDES[si];$("spCred").textContent=PH[k].c+" · © "+PH[k].a};setCred();
/* pas de changement de photo derrière la page d'ouverture (#548) : on le verrait finir en arrivant */
function slide(){if($("ouv"))return;const sl=document.querySelectorAll(".sl"),dt=document.querySelectorAll("#dots i");sl[si].classList.remove("on");dt[si].classList.remove("on");si=(si+1)%SLIDES.length;sl[si].classList.add("on");dt[si].classList.add("on");setCred()}
function startSlides(){clearInterval(sT);sT=setInterval(slide,reduced()?8000:5200)}
let entered=false;
function enter(){$("splash").classList.add("off");clearInterval(sT);try{localStorage.setItem("ionien27","1")}catch(_){}
  if(!entered){entered=true;requestAnimationFrame(()=>{setV(home());goV(curView());if(!vertical()&&!reduced()&&S.act===0)setTimeout(()=>{cardsEl.scrollTo({left:cardsEl.scrollLeft+90,behavior:"smooth"});setTimeout(()=>cardsEl.scrollTo({left:cardOffset(0),behavior:"smooth"}),550)},900)})}else if(!S.touched)requestAnimationFrame(()=>goV(curView()));/* carte déplacée à la main : on la retrouve telle quelle (#213) */snap()}
$("goB").onclick=enter;$("goCrew").onclick=()=>{const h=deLAccueil();enter();openCrew();if(h)FROMHOME="crew"};$("goInfo").onclick=()=>{const h=deLAccueil();enter();openInfo(infoHome());if(h)FROMHOME="info"};
/* « Urgences » : toujours en haut de l'accueil (#479), et au-dessus des fenêtres d'ouverture (#101) */
$("urgTop").onclick=()=>{const h=!$("splash").classList.contains("off"),pres=presBloque();["whoM","nvM","instM","plusM","retM"].forEach(i=>{const e=$(i);if(e)e.classList.remove("on")});
  afterWho=null; /* comme « Plus tard » : l'action qui attendait le prénom est abandonnée */
  if(pres)presReprend();
  if(h)enter();openInfo("urg");if(h)FROMHOME="info"};
$("homeB").onclick=()=>goHome();

