//~ Filtres, barre des jours, position, 👍, escales proposées et programme.
/* ---------- filtres de la légende : voir tous les mouillages, ports, randos, restos, idées ---------- */
const FLT={nuit:"Mouillages de nuit",port:"Ports",bain:"Bains & pauses",get base(){const n=nomBase();return n?"Base de "+n:"Base"},act:"Randos & visites",resto:"Restos & bars",idea:"Idées de l'équipage"};
S.flt=null;
function fltStops(){return["nuit","port","bain","base"].includes(S.flt)?STOPS.filter(s=>stopSousFiltre(s,S.flt,VOYAGE.roles.base)):[]}
function fltPoi(o){return S.flt==="act"?["rando","visite","vue"].includes(o.type):S.flt==="resto"?o.type==="resto":false}
/* ids ajoutés au programme depuis une proposition ou une idée : ils font partie de la semaine, donc on
   les montre aussi sur la vue « 7 j » (sinon une activité n'apparaît que dans sa journée) */
function validated(){return new Set(allIdeas().map(i=>i.prog).filter(id=>id&&BY[id]))}
/* place les activités validées parmi les escales de la semaine : après la dernière escale de leur journée */
function withValidated(ids){const out=ids.slice(),V=validated();DAYS.forEach(d=>{const seq=seqOf(S.long?eff(d):d),add=seq.filter(x=>V.has(x)&&!out.includes(x)&&(BY[x].day!=="long"||S.long));if(!add.length)return;
  let at=-1;seq.forEach(x=>{at=Math.max(at,out.lastIndexOf(x))});out.splice(at<0?out.length:at+1,0,...add)});return out}
function fltPts(){if(S.flt==="idea")return DATA.ideas.filter(i=>i.la!=null&&!ideaInProg(i,PROG)).map(i=>[i.la,i.lo]);return fltStops().concat(POIS.filter(fltPoi)).map(o=>[o.la,o.lo])}
function fltPuce(){const b=$("fltB");b.hidden=!S.flt;if(S.flt)b.innerHTML='Filtre : '+esc(FLT[S.flt])+' <span aria-hidden="true">✕</span>'}
function setFlt(f){S.flt=S.flt===f?null:f;S.sel=null;
  document.querySelectorAll("#legend [data-flt]").forEach(d=>d.classList.toggle("on",d.dataset.flt===S.flt));
  fltPuce();
  const pts=S.flt?fltPts():[];if(S.flt&&!pts.length)toast("Rien de ce type pour l'instant");
  if(pts.length){S.touched=true;/* couché, les boutons tiennent en une rangée en haut de la carte : le parcours filtré se cadre dessous (#326) */
    goV(fitPts(pts.length>1?pts:[pts[0],[pts[0][0]+.02,pts[0][1]+.02]],.75,matchMedia("(max-width:899px) and (max-height:516px)").matches?58:0))}else if(!S.flt){S.touched=false;goV(curView())}else draw();
  if(S.flt){$("legend").classList.remove("on");$("legB").setAttribute("aria-expanded",false)}}
{const L=$("legend"),rows=[...L.children],keys=["nuit","port","bain","base","act",null,"idea",null];
  rows.forEach((d,i)=>{const k=keys[i];if(!k)return;d.dataset.flt=k;d.setAttribute("role","button");d.tabIndex=0});
  const r=document.createElement("div");r.dataset.flt="resto";r.setAttribute("role","button");r.tabIndex=0;
  r.innerHTML='<svg viewBox="0 0 26 26"><rect x="6" y="6" width="14" height="14" rx="3" transform="rotate(45 13 13)" style="fill:'+OCH+';stroke:#fff;stroke-width:2"/></svg><span>Resto ou bar au programme</span>';
  if(rows[4])rows[4].after(r);
  L.insertAdjacentHTML("afterbegin",'<p class="lgh">Touche une ligne pour ne voir que ce type sur toute la semaine.</p>');
  L.addEventListener("click",e=>{const d=e.target.closest("[data-flt]");if(d)setFlt(d.dataset.flt)});
  L.addEventListener("keydown",e=>{const d=e.target.closest("[data-flt]");if(d&&(e.key==="Enter"||e.key===" ")){e.preventDefault();setFlt(d.dataset.flt)}});
  $("grip").insertAdjacentHTML("beforebegin",'<button id="fltB" class="fltb" hidden></button>');$("fltB").onclick=()=>setFlt(S.flt);
  /* la puce se pose au-dessus des fiches, à côté de « Réduire » : dans la colonne de gauche elle couvrait des escales (#314).
     Grand écran : les fiches sont sur le côté, elle se pose en haut au milieu de la carte, dans la marge que le cadrage laisse libre */
  const large=matchMedia("(min-width:900px)"),range=()=>{if(large.matches)$("mapbox").append($("fltB"));else $("grip").before($("fltB"));draw()};
  large.addEventListener("change",range);if(large.matches)range()}
/* ---------- barre des jours : toute la semaine d'un coup d'œil, largeur selon les milles ---------- */
$("top").insertAdjacentHTML("beforeend",'<nav id="dayBar" aria-label="Jours, largeur selon les milles à faire"></nav>');
$("dayBar").addEventListener("click",e=>{const b=e.target.closest(".dseg");if(!b)return;const d=b.dataset.d,cur=S.top?"top":S.day;setDay(!d||cur===d?null:d)});
/* ---------- première ouverture : à quoi sert l'appli, puis le prénom (#346) ---------- */
/* Une fiche ou les infos (urgences comprises) sont à l'écran : la fenêtre ne doit pas les
   recouvrir, on repassera quand la personne aura fini. */
const reading=()=>["sheet","infoP","rubP"].some(i=>$(i).classList.contains("on")&&!(i==="rubP"&&navLarge()));
/* la présentation attend aussi la fin de ce qu'on fait dans l'espace équipage, sur la carte, l'aide d'installation ou « Une remarque ? » */
/* « PO.vue » : l'entrée avec Google s'efface le temps des « Urgences », l'ancienne présentation ne doit pas en profiter (#535) */
const occupe=()=>reading()||typeof PO!=="undefined"&&!!PO.vue||!!document.querySelector("#porte.on,#crewP.on,#instM.on,#retM.on,#nvM.on,#plusM.on")||!!S.placing;
let askedMe=false,amT=0;
/* « Urgences » a interrompu la présentation avant la fin (#514) : elle reviendra, à la même page, quand on aura fini. */
function presReprend(){askedMe=false;schedAskMe()}
/* Appelée à chaque réception de l'équipage : la fenêtre vient 1,8 s après, une seule fois par téléphone. */
function schedAskMe(){if(askedMe||!doitPresenter({vis:VIS,tk:TK,me:ME,vu:LS.get(presKey())}))return;clearTimeout(amT);amT=setTimeout(()=>{if(askedMe||ME)return;
  if(occupe()||PRN.occ){schedAskMe();return}
  if($("whoM").classList.contains("on")||S.editing)return;if(window.DBG)DBG.ev("présentation");openWho("pres")},1800)}
{const v=$("spVer");if(v)v.textContent=window.APPV||"?"}
initStore();

/* ---------- ma position sur la carte ----------
   Le GPS n'est lu que si on touche 📍, et coupé au second toucher ou quand l'appli passe en
   arrière-plan (batterie). La position reste en mémoire : ni stockage, ni envoi, ni journal. */
const GPS={watch:null,pos:null,first:false};
function gpsStop(){if(GPS.watch!=null)navigator.geolocation.clearWatch(GPS.watch);GPS.watch=null;GPS.pos=null;gpsShow();draw()}
function gpsStart(){
  if(!navigator.geolocation){toast("Ce téléphone ne donne pas sa position");return}
  GPS.first=true;GPS.watch=navigator.geolocation.watchPosition(r=>{
    GPS.pos={la:r.coords.latitude,lo:r.coords.longitude,acc:r.coords.accuracy};gpsShow();
    /* au premier point, on cadre la carte sur soi et l'escale visée ; ensuite on laisse la main */
    if(GPS.first){GPS.first=false;usage("position");const i=gpsInfo(GPS.pos,activeStops(),S.sel);if(!i.far){FOND.gps=true;/* la vue va se cadrer sur soi */S.touched=true;goV(fitPts([[GPS.pos.la,GPS.pos.lo],[BY[i.id].la,BY[i.id].lo]],2));return}}
    draw()},
    err=>{gpsStop();toast(err.code===1?"Position refusée : autorise-la dans les réglages du téléphone":"Position introuvable pour l'instant")},
    {enableHighAccuracy:true,maximumAge:5000,timeout:30000});
  gpsShow()}
function gpsShow(){const b=$("gpsBox"),on=GPS.watch!=null;$("gpsB").classList.toggle("on",on);$("gpsB").setAttribute("aria-pressed",String(on));b.hidden=!on;
  if(!on)return;
  if(!GPS.pos){b.innerHTML='<b>Recherche de ta position…</b>';return}
  const i=gpsInfo(GPS.pos,activeStops(),S.sel);
  b.innerHTML='<b>'+esc(i.text)+'</b><span>Position à ± '+Math.round(GPS.pos.acc||0)+' m. Repère indicatif, pas pour naviguer.</span>'}
/* point bleu et cercle de précision, ajoutés par-dessus la carte (appelé par draw) */
function gpsMk(toS,ppn){if(!GPS.pos)return"";if(GPS.watch!=null)gpsShow();const p=toS(GPS.pos.la,GPS.pos.lo),r=Math.min(120,(GPS.pos.acc||0)/1852*ppn);
  return'<g class="me" pointer-events="none"><circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+Math.max(12,r)+'" style="fill:#1a73e8;opacity:.18"/><circle cx="'+p[0]+'" cy="'+p[1]+'" r="8" style="fill:#1a73e8;stroke:#fff;stroke-width:3"/></g>'}
$("gpsB").onclick=()=>GPS.watch!=null?gpsStop():gpsStart();
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&GPS.watch!=null)gpsStop()});

/* ---------- 👍 sur le programme ---------- */
/* bloc de la fiche : bouton et prénoms. Rien pour un visiteur ni sans voyage. */
/* Un seul bloc de vote partout : 👍 et 👎 côte à côte, avec leurs compteurs. Toucher l'un remplace
   l'autre, le retoucher annule. short : version sans les mots, pour les cartes et les listes. */
function voteHtml(n,m,up,down,aUp,aDown,short){const b=(on,cls,ico,word,count,attr)=>'<button type="button" class="vt '+cls+(on?" on":"")+'" '+attr+' aria-pressed="'+!!on+'" aria-label="'+word+(count?" : "+count:"")+'">'+ico+(short?" "+(count||""):" "+word+(count?" · "+count:""))+'</button>';
  return'<div class="votes'+(short?" sm":"")+'">'+b(up,"up","👍","Ça me tente",n,aUp)+b(down,"dn","👎","Pas pour moi",m,aDown)+'</div>'}
/* escales et activités : les votes sont dans envies (s = pour, r = contre) */
function stopVotes(id,short){const ids=crewSur(),who=envyWho(DATA.envies,id,ids),no=outWho(DATA.envies,id,ids);
  return voteHtml(who.length,no.length,!!ME&&who.includes(ME),!!ME&&no.includes(ME),'data-vote="s" data-id="'+esc(id)+'"','data-vote="r" data-id="'+esc(id)+'"',short)}
function envyBlock(o){if(!TK||VIS)return"";const ids=crewSur(),who=envyWho(DATA.envies,o.id,ids),no=outWho(DATA.envies,o.id,ids);
  return'<div class="envy" id="envyB">'+stopVotes(o.id)+(who.length?'<span>👍 '+esc(who.map(mName).join(", "))+'</span>':'')+(no.length?'<span>👎 '+esc(no.map(mName).join(", "))+'</span>':'')+outRow(o)+'</div>'}
/* les mêmes boutons sur les cartes du programme */
function envyTag(id){if(!TK||VIS)return"";return'<div class="envyT">'+stopVotes(id,true)+'</div>'}
/* 👍 (champ s) et 👎 (champ r) s'excluent : cocher l'un décoche l'autre */
function toggleEnvy(id,field="s",e){if(rebond("envie:"+field+":"+id,e))return;const revient=retire();needMe(()=>{const d=DATA.envies.find(x=>x.id===ME)||{},s=d.s||[],r=d.r||[],cur=field==="s"?s:r,on=revient||!cur.includes(id),other=field==="s"?r:s;
  const v={[field]:on?cur.filter(x=>x!==id).concat(id):cur.filter(x=>x!==id)};if(on){v[field==="s"?"r":"s"]=other.filter(x=>x!==id);usage("vote")}ST.set("envies",ME,v,true)})}
/* on ne redessine que ce qui montre les 👍, pour ne pas faire sauter la fiche ou la liste */
function envyRefresh(){if(S.vb)draw();const b=$("envyB");if(b&&S.sheetId&&BY[S.sheetId])b.outerHTML=envyBlock(BY[S.sheetId]);
  cartes().forEach((el,i)=>{const it=S.list[i];if(!it||it.k!=="st")return;const t=el.querySelector(".envyT");if(t)t.remove();const im=el.querySelector(".im");if(im)im.insertAdjacentHTML("beforeend",envyTag(it.id))})}
$("shB").addEventListener("click",e=>{const b=e.target.closest("[data-vote],[data-rm],[data-cok]");if(!b)return;
  if(b.dataset.vote)toggleEnvy(b.dataset.id,b.dataset.vote,e);else if(b.dataset.rm)removeStop(b.dataset.rm);else toggleCheck(b.dataset.cok,b.dataset.k)});
/* sur une carte, voter ne doit pas ouvrir la fiche : on intercepte avant l'écouteur des cartes */
cardsEl.addEventListener("click",e=>{const b=e.target.closest("[data-vote]");if(!b)return;e.stopImmediatePropagation();toggleEnvy(b.dataset.id,b.dataset.vote,e)},true);

/* ---------- escales proposées, retenues, écartées (v1.20) ----------
   Une proposition est une idée qui porte un type d'escale (champ stop). L'équipage vote, le skipper
   retient : l'escale entre alors dans prog et days, que les règles Firestore réservent au skipper.
   Retirer une escale l'enlève des journées sans rien effacer : on peut la remettre. */
const STOPL={nuit:TY.nuit.l,port:TY.port.l,bain:TY.bain.l};
/* le dessin d'une idée suit son type (#119) : une escale proposée ne porte pas l'icône d'un genre */
const STOPE={nuit:"⚓",port:"🛍️",bain:"🌊"};
const ideaIco=i=>i.stop?STOPE[i.stop]:(ICAT[i.cat]||ICAT.autre)[0];
const ideaGenre=i=>i.stop?STOPL[i.stop]:(ICAT[i.cat]||ICAT.autre)[1];
const COKL={fond:"Fond et tenue de l'ancre",vent:"Abri du vent",prof:"Profondeur (1,21 m de tirant d'eau)",large:"Place pour 6,79 m de large"};
const isProp=i=>!!i.stop&&!ideaInProg(i,PROG)&&i.la!=null;
const nopeN=i=>pouces(i,"nons").length;
/* Ce que changerait une modif du programme, sans rien enregistrer : on l'applique, on lit, on revient. */
function tryProg(prog,days){const P0=PROG,D0=DAYO;
  return sansTrace(()=>{PROG={...PROG};DAYO={...DAYO};
    for(const id in prog)PROG[id]={...PROG[id],...prog[id]};for(const id in days)DAYO[id]={...DAYO[id],...days[id]};
    applyProg();return Object.fromEntries(DAYS.map(d=>[d.id,{miles:dayLen(d),alerts:d.alerts}]))},
    ()=>{PROG=P0;DAYO=D0;applyProg()})}
/* Où mettre une escale dans la journée day. type "nuit" : à la fin, et l'ancienne nuit devient un
   bain (old="bain") ou sort de la journée (old="rm"). Sinon : là où le détour est le plus court,
   sans jamais passer après l'endroit où l'on dort. */
/* la nuit d'un jour sur place est aussi celle de la veille : elle n'est jamais changée en pause bain (#696) */
const nuitPartagee=(id,day)=>DAYS.some(x=>x.id!==day&&seqOf(x).includes(id));
function planStop(id,o,day,old){const d=DAY[day],prog={},i=DAYS.indexOf(d);let seq=seqOf(d).filter(x=>x!==id);
  const night=d.night&&BY[d.night]&&seq.includes(d.night)?d.night:null;
  if(o.type==="nuit"){if(night&&BY[night].type==="nuit"){const part=nuitPartagee(night,day);if(old==="rm"||!part)prog[id]={rep:night};if(old==="rm")seq=seq.filter(x=>x!==night);else if(!part)prog[night]={type:"bain"}}
    seq=seq.concat(id)}
  else{const navs=seq.filter(x=>NAV_T.includes(BY[x].type)),p=DAYS[i-1],start=p&&BY[p.night]?[BY[p.night].la,BY[p.night].lo]:null;
    const at=bestInsert(start,navs.map(x=>[BY[x].la,BY[x].lo]),[o.la,o.lo],night?navs.indexOf(night):navs.length);
    if(at<navs.length)seq.splice(seq.indexOf(navs[at]),0,id);else seq.push(id)}
  return{prog,days:{[day]:{seq}}}}
let RET=null;
function newStopOf(i){return{type:i.stop,name:i.t,short:i.t.length>22?i.t.slice(0,21)+"…":i.t,pitch:i.note?i.note.split(/[.!?]/)[0]:"",desc:i.note||"",la:i.la,lo:i.lo,when:"",tip:i.url?"Lien : "+i.url:"",prop:1,cok:[]}}
function retainPanel(i){if(!RET||RET.idea!==i.id||RET.jour!==i.day)RET={jour:i.day,idea:i.id,id:"u"+rid(8),day:i.day||(i.near&&joursEscale().includes(dayOf(i.near))?dayOf(i.near):VOYAGE.roles.parDefaut),old:"bain"};
  return'<div class="ret" id="retB">'+retainBody(i)+'</div>'}
function retainBody(i){const d=DAY[RET.day],night=d.night&&BY[d.night],o=newStopOf(i);
  const before=dayLen(d),stops=planStop(RET.id,o,RET.day,RET.old),after=tryProg({...stops.prog,[RET.id]:o},stops.days)[RET.day];
  return'<h3>Retenir cette escale</h3><label>Journée<select id="retDay">'+joursEscale().map(k=>'<option value="'+k+'"'+(k===RET.day?" selected":"")+'>'+esc(DAY[k].D)+'</option>').join("")+'</select></label>'+
    (o.type==="nuit"&&night&&night.type==="nuit"?'<label>La nuit prévue à '+esc(night.short)+'<select id="retOld"><option value="bain"'+(RET.old==="bain"?" selected":"")+'>'+(nuitPartagee(night.id,RET.day)?"Reste aussi dans la journée":"Devient une pause bain")+'</option><option value="rm"'+(RET.old==="rm"?" selected":"")+'>Sort de la journée</option></select></label>':'')+
    '<p class="retm">'+fmt(before)+' MN → <b>'+fmt(after.miles)+' MN</b> ce jour-là</p>'+after.alerts.map(a=>'<p class="alr">⚠ '+esc(a)+'</p>').join("")+
    '<button class="btn s skm" data-a="retain" data-id="'+i.id+'">✓ Retenir au programme</button>'}
$("shB").addEventListener("change",e=>{const t=e.target;if(!RET||(t.id!=="retDay"&&t.id!=="retOld"))return;if(t.id==="retDay")RET.day=t.value;else RET.old=t.value;
  const i=DATA.ideas.find(x=>x.id===RET.idea);if(i)$("retB").innerHTML=retainBody(i)});
function retainIdea(iid){const i=DATA.ideas.find(x=>x.id===iid);if(!i||!ISSK||!RET||RET.idea!==iid||progLock())return;
  const{id,day,old}=RET,o={...newStopOf(i),day},plan=planStop(id,o,day,old);
  if(window.DBG)DBG.ev("escale retenue au programme");
  progSet("prog",id,o);for(const k in plan.prog)progSet("prog",k,plan.prog[k]);
  progSet("days",day,plan.days[day]);keepLinked(iid);ST.upd("ideas",iid,{prog:id});RET=null;closeSheet();toast("Escale ajoutée au programme");
  setTimeout(()=>{if(BY[id])openSheet(id)},150)}
function removeStop(id){const o=BY[id],ds=DAYS.filter(d=>seqOf(d).includes(id));if(!o||!ISSK||!ds.length||progLock())return;
  if(!confirm("Retirer « "+o.name+" » du programme ? Tu pourras la remettre."))return;
  const{d:jour,lost}=nightFix(id);
  Object.keys(PROG).filter(x=>x!==id&&PROG[x].rep===id).forEach(x=>progSet("prog",x,{rep:(PROG[id]&&PROG[id].rep)||""}));
  ds.forEach(d=>{const seq=seqOf(d).filter(x=>x!==id);progSet("days",d.id,{seq:jour&&d.id===jour.id?putBack(d,seq,lost):seq})});
  if(jour&&lost.length&&!ds.includes(jour))progSet("days",jour.id,{seq:putBack(jour,seqOf(jour),lost)});
  closeSheet();toast("Escale écartée : elle est dans « Écartés » (onglet Idées)")}
function restoreStop(id){const o=BY[id];if(!o||!ISSK||progLock())return;
  /* escale d'origine : sa journée et sa place d'origine ; sinon au plus court */
  const home=DAYS0.find(x=>joursEscale().includes(x.id)&&(x.seq||x.stops).includes(id)),day=joursEscale().includes(o.day)?o.day:home?home.id:VOYAGE.roles.parDefaut,d=DAY[day];let seq=seqOf(d).slice();
  /* la nuit de CETTE journée : d.night peut être celle de la veille (journée vidée) ou l'escale elle-même */
  let night=seq.slice().reverse().find(x=>x!==id&&BY[x]&&BY[x].type==="nuit")||null;
  if(o.type==="nuit"&&night&&o.rep===night){if(!nuitPartagee(night,day))progSet("prog",night,{type:"bain"});night=null}
  const asNight=o.type==="nuit"&&!night;
  const was=home&&home.id===day&&restoreSeq(seq,id,home.seq||home.stops,x=>!!BY[x]&&NAV_T.includes(BY[x].type),night,asNight);
  if(was)seq=was;else if(asNight)seq.push(id);
  else seq=planStop(id,{...o,type:"bain"},day).days[day].seq;
  if(o.type==="nuit"&&night)progSet("prog",id,{type:"bain"}); /* une seule nuit par jour */
  progSet("days",day,{seq});toast("Escale remise au programme ("+d.d+")")}
/* Tout ce qui a été écarté, dans une liste repliée, sans votes : idées supprimées, escales retirées
   du programme, spots supprimés. Une fiche née d'une proposition n'y est pas : l'idée la représente. */
var OUTOPEN=false; /* var : un premier dessin peut arriver avant cette ligne, quand un spot est déjà écarté */
function deletedSpots(){const linked=new Set(allIdeas().map(i=>i.prog).filter(Boolean));
  return Object.keys(PROG).filter(id=>PROG[id]._del&&id!==VOYAGE.roles.base&&!PROG[id].prop&&!linked.has(id)).map(id=>({...[...STOPS0,...POIS0].find(o=>o.id===id),...PROG[id],id})).filter(o=>o.type&&o.name)}
function outList(fam){if(VIS)return"";const I=DATA.ideasOut.filter(i=>!fam||familleIdee(i)===fam),L=STOPS.filter(o=>o.out&&(!fam||familleIdee({stop:o.type})===fam)),D=deletedSpots().filter(o=>!fam||familleIdee({stop:o.type})===fam),n=I.length+L.length+D.length;if(!n)return"";
  const li=(txt,sub,attr,btn)=>'<li><div class="tx"'+attr+'><b>'+esc(txt)+'</b><span>'+esc(sub)+'</span></div>'+btn+'</li>',back=(a,id,sk)=>'<button class="btn s sm'+(sk?" skm":"")+'" data-a="'+a+'" data-id="'+id+'">Remettre</button>';
  const bloc=(titre,rows)=>rows.length?'<h4>'+titre+'</h4><ul class="lst">'+rows.join("")+'</ul>':'';
  return'<details class="outd" id="outD"'+(OUTOPEN?" open":"")+'><summary>Écartés ('+n+')</summary>'+
    bloc("Idées",I.map(i=>li(ideaIco(i)+" "+i.t,i.by?"proposée par "+mName(i.by):"Idée","",ISSK||(ME&&i.by===ME)?back("restoreIdea",i.id):"")))+
    bloc("Escales écartées",L.map(o=>li(o.name,TY[o.type].l,' data-a="showStop" data-id="'+o.id+'"',ISSK?back("restore",o.id,1):"")))+
    bloc("Spots supprimés",D.map(o=>li(o.name,(TY[o.type]||{}).l||"","",ISSK?back("restoreSpot",o.id,1):"")))+'</details>'}
$("crewP").addEventListener("toggle",e=>{if(e.target.id==="outD")OUTOPEN=e.target.open},true);
/* Remettre un spot supprimé : la fiche revient, puis une escale reprend sa place au programme. */
function restoreSpot(id){if(!ISSK||!PROG[id]||progLock())return;/* écrit avant d'appliquer : progSet compare à l'affiché */
  progSet("prog",id,{_del:false});PROG={...PROG,[id]:{...PROG[id],_del:0}};applyProg();
  const o=BY[id];if(!o){schedRefresh();return}
  if(NAV_T.includes(o.type)&&o.type!=="base"&&o.day!=="long")restoreStop(id);else toast("Spot remis");schedRefresh();schedCrew()}
/* sur la fiche d'une escale : « écartée » se lit avec les votes ; le bouton du skipper qui la retire est
   tout en bas de la fiche, loin du pouce qui vote (#476). Les votes, eux, ne font que conseiller. */
function outRow(o){return!isAct(o)&&o.type!=="base"&&o.out?'<div class="outr"><span class="tagout">Écartée du programme</span></div>':''}
function retireRow(o){return!ISSK||isAct(o)||o.type==="base"||o.out||!DAYS.some(d=>seqOf(d).includes(o.id))?'':
  '<div class="outr bas"><button class="btn d sm skm" data-rm="'+esc(o.id)+'">Retirer du programme</button></div>'}
/* escale ajoutée par l'équipage : « à vérifier » tant que le skipper n'a pas coché les quatre points */
function checkBlock(o){if(!o.prop||VIS)return"";const ok=o.cok||[];if(ok.length>=4)return"";
  return'<div class="cok"><b>⚠ À vérifier avant d\'y aller</b>'+Object.entries(COKL).map(([k,l])=>ISSK?'<button class="skm" data-cok="'+esc(o.id)+'" data-k="'+k+'" aria-pressed="'+ok.includes(k)+'">'+(ok.includes(k)?"☑":"☐")+' '+esc(l)+'</button>':'<span>'+(ok.includes(k)?"☑":"☐")+' '+esc(l)+'</span>').join("")+'</div>'}
function toggleCheck(id,k){const o=BY[id];if(!o||!ISSK||progLock())return;const ok=o.cok||[];progSet("prog",id,{cok:ok.includes(k)?ok.filter(x=>x!==k):ok.concat(k)})}
/* ---------- propositions et votes sur la carte ---------- */
/* affichés pendant la préparation, masqués pendant la croisière ; le choix du bouton est retenu */
let PROPS=LS.get("ion27:props")?LS.get("ion27:props")==="1":PHASE()!=="trip";
function propBtn(){const b=$("propB");b.hidden=!TK||VIS;b.setAttribute("aria-pressed",PROPS);b.innerHTML='🗳<small>Votes'+(PROPS?" ✓":"")+'</small>'}
$("propB").onclick=()=>{PROPS=!PROPS;if(window.DBG)DBG.ev("propositions "+(PROPS?"affichées":"cachées"));LS.set("ion27:props",PROPS?"1":"0");propBtn();draw()};
function pillSvg(x,y,t,bg){const w=tw(t,11.5)+14;return'<g pointer-events="none"><rect x="'+(x-w/2)+'" y="'+(y-10)+'" width="'+w+'" height="20" rx="10" style="fill:'+bg+';stroke:#fff;stroke-width:1.5"/><text x="'+x+'" y="'+(y+.5)+'" font-size="11.5" font-weight="800" text-anchor="middle" dominant-baseline="central" stroke-width="0" style="fill:#fff">'+esc(t)+'</text></g>'}
const voteTxt=(n,m)=>[n?"👍 "+n:"",m?"👎 "+m:""].filter(Boolean).join("  ");
/* shown : escales et activités réellement dessinées, pour ne pas poser de votes dans le vide */
function propMk(toS,inV,lab,ppn,shown,libre){const out=[];if(!PROPS||VIS||!TK||S.placing)return out;const navF=["nuit","port","bain","base"].includes(S.flt);
  DATA.ideas.forEach(i=>{if(i.la==null||ideaInProg(i,PROG))return;const p=toS(i.la,i.lo);if(!inV(p))return;const t=voteTxt(likeN(i),nopeN(i));
    /* idée simple : son repère est dessiné par ideaMk, on n'ajoute que les votes */
    if(!i.stop){if(t&&ppn>=7&&(!S.flt||S.flt==="idea"))out.push(pillSvg(p[0],p[1]+21,t,PINK));return}
    if(S.flt&&S.flt!=="idea"&&!(navF&&i.stop===S.flt))return;const sel=S.sel==="idea:"+i.id,r=sel?14:12;
    out.push('<g class="mk prop" data-id="idea:'+i.id+'" tabindex="0" role="button" aria-label="'+esc("Escale proposée : "+i.t)+'"><circle class="hc" cx="'+p[0]+'" cy="'+p[1]+'" r="'+(r+9)+'"/><circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+r+'" style="fill:var(--bg);stroke:'+PINK+';stroke-width:2.6;stroke-dasharray:4 3"/><path d="'+IC[TY[i.stop].i]+'" transform="translate('+(p[0]-r*.65)+' '+(p[1]-r*.65)+') scale('+(r*1.3/24)+')" style="fill:none;stroke:'+PINK+';stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke"/></g>');
    /* son nom suit la règle des autres noms (#253) : à gauche du repère, sinon à droite, sinon rien */
    const n=i.t.length>18?i.t.slice(0,17)+"…":i.t,w=tw(n,12),g=(ppn>9||sel)&&[p[0]-r-4-w,p[0]+r+4].find(x=>libre({x,y:p[1]-8,w,h:16}));
    if(g!==undefined&&g!==false||sel)out.push('<text class="lbl" x="'+(typeof g==="number"?g:p[0]-r-4-w)+'" y="'+p[1]+'" dominant-baseline="central" font-size="12" stroke-width="3.4" style="fill:'+PINK+'">'+esc(n)+'</text>');
    if(t)out.push(pillSvg(p[0],p[1]+r+11,t,PINK))});
  const ids=crewSur();shown.forEach(o=>{const t=voteTxt(envyWho(DATA.envies,o.id,ids).length,outWho(DATA.envies,o.id,ids).length),p=toS(o.la,o.lo);if(t&&inV(p))out.push(pillSvg(p[0],p[1]+22,t,"#0a3b58"))});
  return out}
propBtn();
