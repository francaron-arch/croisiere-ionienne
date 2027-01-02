//~ Barre des jours et cartes d’escale.
/* ---------- jours ---------- */
/* le jour réel, pendant la croisière seulement (#275). Appelé aussi avant que la suite de l'appli soit prête. */
const auj=()=>{try{return PHASE()==="trip"?todayDay():null}catch(_){return null}};
let AUJ=null; /* jour marqué au dernier dessin : après minuit, on redessine au retour sur l'appli */
/* Appli restée ouverte (#249) : de retour un autre jour de croisière, on passe au jour du jour. Pas si une fiche est
   ouverte ou une saisie en cours : ce sera au retour suivant. JSUIVI : dernier jour montré ainsi, à part d'AUJ, que
   n'importe quel redessin met à jour. */
let JSUIVI;
document.addEventListener("visibilitychange",()=>{if(document.visibilityState!=="visible")return;const a=auj();
  if(a&&a!==JSUIVI&&!$("sheet").classList.contains("on")&&!S.editing&&!(XP&&XP.pin)&&!typing()){JSUIVI=a;S.top=false;S.day=a;pills();renderCards(null);return}
  if(a!==AUJ){pills();renderCards(null,true)}});
function pills(){
  if(LONGCOUPE)S.long=false;
  const cur=S.top?"top":S.day;
  $("pills").innerHTML=[{id:"",l:"Semaine",c:"#14a8bd"},{id:"top",l:"★",c:"#d99a00",t:"Incontournables",x:"tpill"}].map(it=>'<button class="pill'+(it.x?" "+it.x:"")+((cur||"")===it.id?" on":"")+'" data-d="'+it.id+'" style="'+cvar(it.c)+'"'+(it.t?' aria-label="'+it.t+'"':'')+'><i></i>'+esc(it.l)+(it.t?'&nbsp;<span class="pm">Top</span><span class="plt">'+it.t+'</span>':'')+'</button>').join("");
  if(!$("dayBar"))return; /* la barre est créée par ext/carte.js : un dessin plus tôt la saute */
  const L=DAYS.map(d0=>{const d=eff(d0),mn=dayLen(d);return{id:d.id,d:d.d,c:dayCol(d),mn,loin:!!d.loin,lg:!!d.lg,nuit:d.night&&BY[d.night]&&d.id!==VOYAGE.roles.premier&&d.id!==VOYAGE.roles.dernier?BY[d.night].type:""}});
  AUJ=auj();if(JSUIVI===undefined)JSUIVI=AUJ;$("dayBar").innerHTML=L.map(x=>'<button class="dseg'+(cur===x.id?" on":"")+(AUJ===x.id?" auj":"")+'" data-d="'+x.id+'" style="'+cvar(x.c)+';flex-grow:'+x.mn.toFixed(1)+'" aria-pressed="'+(cur===x.id)+'" aria-label="'+esc(x.d+(AUJ===x.id?", aujourd'hui":"")+(x.loin?", trajet non calculé":x.mn?", "+fmt(x.mn)+" milles":", "+mentionSansMilles(x.nuit)))+'"><b>'+esc(x.d.slice(0,2))+'</b><small>'+(x.loin?"?<i>MN</i>":x.mn?fmt(x.mn)+'<i>MN</i>':mentionSansMilles(x.nuit))+'</small></button>').join("");
  $("dayBar").insertAdjacentHTML("afterbegin",'<button class="dseg dall'+(!cur?" on":"")+'" data-d="" style="--c:#14a8bd;--t:#06202f" aria-label="Toute la semaine"><b>'+DAYS.filter(d=>d.id!==VOYAGE.roles.dernier).length+' j</b><small>tout</small></button>');
  $("dayBar").insertAdjacentHTML("beforeend",'<button class="dseg dtop'+(cur==="top"?" on":"")+'" data-d="top" style="--c:#d99a00;--t:#06202f" aria-label="Les incontournables"><b>★</b><small>top</small></button>');
  /* la barre peut dépasser de l'écran : le jour choisi reste visible */
  const B=$("dayBar"),o=B.querySelector(".on");if(o)B.scrollLeft=o.offsetLeft-B.offsetLeft-(B.clientWidth-o.offsetWidth)/2}
$("pills").addEventListener("click",e=>{const b=e.target.closest(".pill");if(b)setDay(b.dataset.d||null)});

/* ---------- liste ou carte (#109) ----------
   Sur un petit écran, les mêmes cartes se lisent aussi de haut en bas, par-dessus la carte. Le choix est
   gardé sur le téléphone (ion27:vue). Placer un point, ou chercher autour d'un point, demande la carte :
   la liste s'efface le temps de le faire, puis revient à sa place. VUEON : la liste est à l'écran. */
let VUEON=false,VUEA=null;
const liste=()=>!desk()&&S.vue==="liste"&&!S.placing&&!(XP&&XP.pin);
const vertical=()=>desk()||VUEON;
const cartes=()=>[...cardsEl.querySelectorAll(":scope>.card")]; /* sans les titres de jour */
const carteKey=it=>it.k==="ov"?"ov:"+it.d:it.id;
/* place de lecture : la première carte visible et sa hauteur à l'écran */
function vueAncre(){const top=cardsEl.getBoundingClientRect().top,L=cartes(),v=L.findIndex(c=>c.getBoundingClientRect().bottom>top+60),
    i=v<0?L.length-1:v; /* lecture sous la dernière fiche (bas de journée) : elle reste le repère */
  return i<0||!S.list[i]?null:{i,k:carteKey(S.list[i]),suite:S.list.slice(i+1).map(carteKey),dy:L[i].getBoundingClientRect().top-top}}
/* fiche retirée entre-temps par un autre : la suivante prend sa place */
function vueRemet(a){const K=S.list.map(carteKey),i=a?K.indexOf([a.k,...a.suite].find(k=>K.includes(k))):-1,c=cartes()[i];if(!c)return false;
  cardsEl.scrollTop+=c.getBoundingClientRect().top-cardsEl.getBoundingClientRect().top-a.dy;return true}
/* à appeler dès que S.vue, S.placing, XP.pin ou la largeur de l'écran change */
function syncVue(){const on=liste(),b=$("vueB"),pris=!!S.placing||!!(XP&&XP.pin);
  if(on!==VUEON){
    if(VUEON&&!desk()){VUEA=vueAncre();const r=cartes()[S.act],h=cardsEl.getBoundingClientRect(),q=r&&r.getBoundingClientRect();
      /* la carte se cadre sur la fiche touchée si elle est encore à l'écran, sinon sur celle du haut */
      if(VUEA&&!(q&&S.act&&q.bottom>h.top+60&&q.top<h.bottom-60))S.act=VUEA.i;if(VUEA)VUEA.act=carteKey(S.list[S.act])}
    VUEON=on;$("app").classList.toggle("liste",on);dock.classList.toggle("mini",S.mini&&!on);
    if(on){$("legend").classList.remove("on");$("legB").setAttribute("aria-expanded",false)}
    const it=S.list[S.act],a=VUEA;renderCards(it&&it.k==="st"?it.id:null,!on&&pris);
    if(on&&a&&S.list[S.act]&&a.act===carteKey(S.list[S.act]))vueRemet(a)}
  b.hidden=desk();b.disabled=pris;b.textContent=on?"🗺 Carte":"☰ Liste";b.setAttribute("aria-label",on?"Voir le programme sur la carte":"Voir le programme en liste")}
function setVue(v){S.vue=v;try{localStorage.setItem("ion27:vue",v)}catch(_){}syncVue()}
$("vueB").onclick=()=>setVue(VUEON?"carte":"liste");
matchMedia("(min-width:900px)").addEventListener("change",syncVue);
/* un titre devant la première carte de chaque jour, en vue semaine */
function dayTitle(i){const de=j=>{const it=S.list[j];if(!it||it.k!=="st")return null;return DAY[jourDe(it.id)]||null},d=de(i),p=de(i-1);
  return d&&d!==p?'<h2 class="dh">'+(d.id===auj()?"Aujourd'hui · ":"")+esc(d.D)+'</h2>':""}

/* ---------- cartes d'escale ---------- */
/* le jour d'une carte : le premier qui passe par son escale */
const jourDe=id=>{const d=DAYS.find(d=>seqOf(eff(d)).includes(id));return d?d.id:""};
function cardsList(){if(S.top)return[{k:"ov",d:"top"}].concat(mustList().map(id=>({k:"st",id})));if(!S.day){const rang=id=>{const k=DAYS.findIndex(d=>d.id===jourDe(id));return k<0?DAYS.length:k}; /* les fiches d'un jour restent ensemble */
    return[{k:"ov",d:"week"}].concat(withValidated(S.long?W_LONG:W_MAIN).map((id,i)=>({id,i})).sort((a,b)=>rang(a.id)-rang(b.id)||a.i-b.i).map(x=>({k:"st",id:x.id})))}const d=eff(DAY[S.day]);return[{k:"ov",d:d.id}].concat(seqOf(d).filter(id=>BY[id]&&(BY[id].day!=="long"||S.long)).map(id=>({k:"st",id})))}
const actsNear=o=>POIS.filter(a=>a.near===o.id&&(a.day!=="long"||S.long));
const chips=o=>'<div class="chips">'+[[o.dur,"⏱"],[o.dist,"↔"],[o.dplus,"⛰"]].filter(x=>x[0]).map(x=>'<span>'+x[1]+' '+esc(x[0])+'</span>').join("")+(o.lvl?'<span class="lv-'+o.lvl+'">'+esc(o.lvl)+'</span>':'')+'</div>';
const starB=o=>o.star?'<span class="star">★ Incontournable</span>':'';
const dayTag=o=>{if(!S.top)return"";const d=isAct(o)?dayOfAct(o):(o.day==="long"?jourLong(o.id,"escales"):o.day);return DAY[d]?DAY[d].d+" · ":""};
const tyBadge=o=>'<span class="ty t-'+o.type+'"><b>'+ico(TY[o.type].i)+'</b>'+esc(TY[o.type].l)+'</span>';
/* rien quand le voyage n'a pas d'option longue (#448) */
const longToggle=lbl=>!joursLongs().length||LONGCOUPE?'':'<button class="tg'+(S.long?" on":"")+'" data-long="1"><span class="sw"></span><span>'+esc(lbl)+'</span></button>';
function stopCard(o,i){const c=stopCol(o),ph=img(o.ph),dl=S.top&&dayTag(o)?(/^(Lu|Ma|Me|Je|Ve|Sa|Di) ·/.test(o.when)?o.when.replace(/^\w\w/,dayTag(o).slice(0,-3)):dayTag(o)+o.when):o.when,A=isAct(o);const short=A?(o.from||"").split(/[,(]/)[0]:(o.moor||o.serv||"").split(/[.,;]/)[0];const an=A?[]:actsNear(o).filter(a=>!S.day||seqOf(eff(DAY[S.day])).includes(a.id)).length?actsNear(o):[];
  const ft=A?'<span>'+ico("walk")+' '+esc(short)+'</span>':(an.length&&!S.day?'<span>'+ico("walk")+' '+an.length+' à faire à terre</span>':'<span>'+(o.moor?ico("anchor")+" ":"")+esc(short)+'</span>');
  return'<article class="card'+(A?" ac":"")+'" data-i="'+i+'" style="'+cvar(c)+'" aria-label="'+esc(o.name)+'"><div class="im">'+(ph?'<img src="'+ph+'" alt="'+esc(phm(o.ph).c)+'" decoding="async">':'<div class="noph">'+ico(TY[o.type].i)+'</div>')+tyBadge(o)+envyTag(o.id)+'<span class="when">'+esc(dl)+'</span>'+starB(o)+(ph&&phm(o.ph).a?'<span class="cred">© '+esc(phm(o.ph).a)+'</span>':'')+'</div><div class="bd"><h3>'+esc(o.name)+'</h3>'+(A?chips(sansRando(o)):'')+'<p>'+esc(o.pitch)+'</p>'+'<div class="ft">'+ft+'<button class="more" data-open="'+o.id+'">Fiche</button></div></div></article>'}
/* autre journée affichée pendant la croisière : un toucher pour revenir */
function retourAuj(id){const a=auj();return a&&a!==id&&DAY[a]?'<button class="btn s sm aujr" data-day="'+a+'">↩ Aujourd\'hui ('+esc(DAY[a].d)+')</button>':""}
const ligneMaj=id=>{try{return majLigne(id)}catch(_){return""}};
function ovCard(it,i){
  if(it.d==="top"){const L=mustList(),na=L.filter(id=>isAct(BY[id])).length;
    return'<article class="card ovc" data-i="'+i+'" style="--c:#d99a00;--t:#06202f"><div class="im"><img src="'+img(VOYAGE.photos.incontournables)+'" alt="'+esc(phm(VOYAGE.photos.incontournables).c)+'" decoding="async"><div class="ovt"><small>La sélection du skipper</small><h3>★ Les incontournables</h3></div></div><div class="bd"><div class="stats"><span>'+ico("walk")+' '+na+' à terre</span><span>'+ico("wave")+' '+(L.length-na)+' en mer</span></div><div class="must">'+L.map(id=>{const o=BY[id],dd=isAct(o)?dayOfAct(o):(o.day==="long"?jourLong(id,"sorties"):o.day),D=DAY[dd];return'<button data-go="'+id+'" style="'+cvar(isAct(o)?OCH:stopCol(o))+'"><i></i><b>'+esc(D?D.d.slice(0,2):"")+'</b><span>'+esc(o.name)+'</span><em>'+esc(isAct(o)?(sansRando(o).dur||TY[o.type].l):TY[o.type].l)+'</em></button>'}).join("")+'</div><p class="hint">Randos : chaussures fermées, 1,5 L d\'eau chacun, départ avant 9 h ou après 17 h. Les tracés sont indicatifs : suivre le balisage sur place.</p></div></article>'}
  if(it.d==="week"){const tot=S.long?TOTL:TOT,js=DAYS.map(eff),
      nuits=chiffresSemaine(js.filter(d=>d.id!==VOYAGE.roles.dernier).map(d=>({nuit:d.night&&BY[d.night]?BY[d.night].type:"",mn:dayLen(d)}))).nuits,
      ports=js.reduce((n,d)=>n+d.stops.filter(x=>BY[x]&&BY[x].type==="port").length,0);
    return'<article class="card ovc" data-i="'+i+'" style="--c:#14a8bd;--t:#06202f"><div class="im"><img src="'+img(VOYAGE.photos.semaine)+'" alt="'+esc(phm(VOYAGE.photos.semaine).c)+'" decoding="async"><div class="ovt"><small>'+periodeVoyage("→")+'</small><h3>La semaine en un coup d\'œil</h3></div></div><div class="bd"><div class="stats"><span>'+ico("anchor")+' '+nuits+' nuit'+(nuits>1?'s':'')+' au mouillage</span><span>'+ico("bag")+' '+ports+' escale'+(ports>1?'s':'')+' au port</span><span>≈ '+Math.round(tot)+' MN'+(js.some(d=>d.loin)?' + trajets non calculés':'')+'</span><button class="topb" data-day="top">★ '+mustList().length+' incontournables</button></div><div class="wk">'+DAYS.filter(d=>d.segs.length||d.loin||resteDepuis(DAYO[d.id])).map(d0=>{const d=eff(d0);return'<button data-day="'+d.id+'" style="'+cvar(dayCol(d))+'"><i></i><b>'+esc(d.d.slice(0,2))+'</b><span>'+esc(d.t.replace(/^Option longue : /,""))+'</span><em>'+(d.alerts&&d.alerts.length&&!d.lg?"⚠ ":"")+(d.loin?'non calculé':fmt(dayLen(d))+' MN')+'</em></button>'}).join("")+'</div>'+longToggle(VOYAGE.longue&&VOYAGE.longue.semaine)+'</div></article>'}
  const d=eff(DAY[it.d]),c=dayCol(d),mn=dayLen(d),nt=d.night?BY[d.night]:null;
  const stats=(d.loin?'<span>trajet non calculé</span>':mn?'<span>'+fmt(mn)+' MN</span><span>'+navH(mn)+' de mer</span>':'')+(nt?'<button class="nuitb" data-open="'+nt.id+'" aria-label="'+esc("Nuit : "+nt.short+", ouvrir la fiche")+'">'+ico(TY[nt.type].i)+' Nuit : '+esc(nt.short)+' ›</button>':'<span>'+ico("walk")+' Dernier matin</span>');
  return'<article class="card ovc" data-i="'+i+'" style="'+cvar(c)+'"><div class="im"><img src="'+img(d.ph)+'" alt="'+esc(phm(d.ph).c)+'" decoding="async">'+(d.id===auj()?'<span class="aujb">Aujourd\'hui</span>':'')+'<div class="ovt"><small>'+esc(d.D)+'</small><h3>'+esc(d.t)+'</h3></div></div><div class="bd"><div class="stats">'+stats+'</div>'+retourAuj(d.id)+ligneMaj(d.id)+(d.lg?'':(d.alerts||[]).map(a=>'<div class="alr">⚠ '+esc(a)+'</div>').join("")+(d.stale?'<div class="alr s">Horaires à revoir : les escales ont changé</div>':''))+'<ol class="tl">'+d.tl.map(x=>'<li><time>'+esc(x[0])+'</time>'+esc(x[1])+'</li>').join("")+'</ol>'+(ISSK&&!(S.long&&LONGD[d.id])?resteBouton(d.id)+'<button class="btn sm skd skm" data-eday="'+d.id+'" style="margin-top:8px">✎ Modifier la journée</button>':'')+(LONGD[d.id]&&joursLongs().includes(d.id)?longToggle(VOYAGE.longue.jours[d.id]):'')+'</div></article>'}
/* noFly : simple rafraîchissement ; en liste, la lecture ne bouge pas */
function renderCards(focusId,noFly){const a=VUEON&&noFly?vueAncre():null;
  S.list=cardsList();const jours=VUEON&&!S.day&&!S.top;cardsEl.innerHTML=S.list.map((it,i)=>it.k==="ov"?ovCard(it,i):(jours?dayTitle(i):"")+stopCard(BY[it.id],i)).join("");
  poseBlocs(); /* bas de chaque journée (ext/journee.js) */
  let i=focusId?S.list.findIndex(x=>x.id===focusId):0;if(i<0)i=0;if(!vueRemet(a))jumpTo(i);activate(i,noFly)}
function cardOffset(i){const el=cartes()[i];if(!el)return 0;return vertical()?el.offsetTop-12:el.offsetLeft-(cardsEl.clientWidth-el.offsetWidth)/2}
function jumpTo(i){const o=cardOffset(i);if(vertical())cardsEl.scrollTop=o;else cardsEl.scrollLeft=o}
let progScroll=0;
function scrollToCard(i){const o=cardOffset(i);progScroll=Date.now();cardsEl.scrollTo(vertical()?{top:o,behavior:reduced()?"auto":"smooth"}:{left:o,behavior:reduced()?"auto":"smooth"})}
function curView(){const it=S.list[S.act];if(it&&it.k==="st")return stopView(it.id);return S.day?dayView(S.day):home()}
function activate(i,noFly){S.act=i;cartes().forEach((el,j)=>el.classList.toggle("act",j===i));const it=S.list[i];S.sel=it&&it.k==="st"?it.id:null;if(!noFly&&!VUEON){S.touched=false;goV(curView())}else draw();snap()}
let scT=0;
cardsEl.addEventListener("scroll",()=>{if(vertical())return;clearTimeout(scT);scT=setTimeout(()=>{const r=cardsEl.getBoundingClientRect(),cx=r.left+r.width/2;let bi=0,bd=1e9;cartes().forEach((el,i)=>{const b=el.getBoundingClientRect(),d=Math.abs(b.left+b.width/2-cx);if(d<bd){bd=d;bi=i}});if(bi!==S.act)activate(bi)},110)},{passive:true});
cardsEl.addEventListener("click",e=>{
  const lg=e.target.closest("[data-long]");if(lg){e.stopPropagation();S.long=!S.long;pills();const cur=S.list[S.act];renderCards(cur&&cur.k==="st"?cur.id:null,VUEON);return}
  const ed=e.target.closest("[data-eday]");if(ed){openDayEditor(ed.dataset.eday);return}
  const rs=e.target.closest("[data-reste]");if(rs){openReste(rs.dataset.reste);return}
  const rv=e.target.closest("[data-revenir]");if(rv){resteRevenir(rv.dataset.revenir);return}
  const mv=e.target.closest("[data-majok]");if(mv){majVu(mv.dataset.majok);return}
  const dy=e.target.closest("[data-day]");if(dy){setDay(dy.dataset.day);return}
  const gg=e.target.closest("[data-go]");if(gg){const j=S.list.findIndex(x=>x.id===gg.dataset.go);if(j>=0){if(vertical())activate(j);scrollToCard(j)}return}
  const op=e.target.closest("[data-open]");if(op){openSheet(op.dataset.open);return}
  const c=e.target.closest(".card");if(!c)return;const i=+c.dataset.i,it=S.list[i];
  if(i!==S.act){if(vertical())activate(i);else scrollToCard(i);if(it.k!=="st")return}
  if(it.k==="st")openSheet(it.id)});
cardsEl.addEventListener("keydown",e=>{if(e.key==="ArrowRight"||e.key==="ArrowDown"){e.preventDefault();go(1)}else if(e.key==="ArrowLeft"||e.key==="ArrowUp"){e.preventDefault();go(-1)}});
function go(n){const i=Math.max(0,Math.min(S.list.length-1,S.act+n));if(vertical())activate(i);scrollToCard(i)}
function setDay(id,focusId){if(id&&id!=="top"&&!focusId)usage("journee");S.top=id==="top";S.day=S.top?null:(id||null);pills();renderCards(focusId)}
function tapId(id){if(id.indexOf("xp:")===0){renderExplore();const el=$("xpi"+id.slice(3));if(el)el.scrollIntoView({block:"center"});return}if(id.indexOf("idea:")===0){openIdea(id.slice(5));return}const o=BY[id];if(!o)return;
  let i=S.list.findIndex(x=>x.id===id);
  if(i<0){let d=isAct(o)?dayOfAct(o):o.day;if(o.day==="long"){S.long=joursLongs().length>0&&!LONGCOUPE;if(!isAct(o))d=jourLong(id,"escales")}setDay(d,id);setTimeout(()=>openSheet(id),300);return}
  openSheet(id)}
function dockMini(on){S.mini=on;dock.classList.toggle("mini",on&&!$("app").classList.contains("liste"));$("gripT").textContent=on?"Photos":"Réduire";$("grip").setAttribute("aria-expanded",!on)}
/* Écran très peu haut (téléphone couché) : des fiches pleines cacheraient les boutons de la carte, elles s'ouvrent donc réduites.
   « Photos » les rouvre ; ce choix-là est ensuite gardé quand le téléphone tourne (#314). */
const bas=matchMedia("(max-width:899px) and (max-height:606px)");let dockChoisi=false;
function dockSelonEcran(){if(!dockChoisi&&S.mini!==bas.matches)dockMini(bas.matches)}
/* recherche « autour d'un point » en cours : les fiches restent réduites, pinEnd les rouvrira. En liste, la place de lecture ne bouge pas. */
bas.addEventListener("change",()=>{if(!dockChoisi&&!bas.matches&&XP&&XP.pin){pinMini=true;return}dockSelonEcran();requestAnimationFrame(()=>{if(!VUEON)jumpTo(S.act);if(!S.touched&&S.vb)goV(curView())})});dockSelonEcran();
$("grip").onclick=()=>{dockChoisi=true;dockMini(!S.mini);requestAnimationFrame(()=>{jumpTo(S.act);if(!S.touched)goV(curView());else draw()})};

