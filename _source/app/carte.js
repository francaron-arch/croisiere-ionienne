//~ Carte : base, gestes, dessin, légende.
/* ---------- carte : base ---------- */
const svg=$("map"),dock=$("dock"),cardsEl=$("cards");
/* cadre de la carte : [nord, ouest, sud, est] ; la démo cadre un autre lieu (#345) */
const EXT=(()=>{const[n,o,s,e]=window.CADRE_CARTE||[38.98,20.42,38.25,21.08],a=P(n,o),b=P(s,e);return{x:a[0],y:a[1],w:b[0]-a[0],h:b[1]-a[1]}})();
const sr=$("seaR");sr.setAttribute("x",EXT.x-80);sr.setAttribute("y",EXT.y-80);sr.setAttribute("width",EXT.w+160);sr.setAttribute("height",EXT.h+160);
const pathD=pts=>pts.map((p,i)=>{const q=P(p[0],p[1]);return(i?"L":"M")+q[0].toFixed(3)+" "+q[1].toFixed(3)}).join("");
$("landG").innerHTML=LAND.map(r=>'<path class="landp" d="'+pathD(r)+'Z"/>').join("");
drawRoutes();

function size(){const r=svg.getBoundingClientRect();return[r.width||1,r.height||1]}
function ob(){if(desk())return 0;const[,H]=size();return Math.min(H*.76,dock.getBoundingClientRect().height)}
/* Hauteur de carte vraiment visible au-dessus des cartes : [marge du haut, hauteur utile]. Sur un petit
   écran la marge se réduit, sinon une partie du parcours passerait sous les cartes. */
function freeH(){const free=size()[1]-ob(),top=free<260?free*.08:50;return[top,Math.max(60,free-top-(free<260?14:6))]}
/* haut : marge minimale en haut, en points d'écran, quand une rangée de boutons y est posée (#326) */
function fitPts(pts,pad,haut=0){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;pts.forEach(p=>{const q=P(p[0],p[1]);x0=Math.min(x0,q[0]);y0=Math.min(y0,q[1]);x1=Math.max(x1,q[0]);y1=Math.max(y1,q[1])});
  const[W]=size(),[t0,H0]=freeH(),top=Math.max(t0,haut),Ha=Math.max(40,H0-(top-t0)),w=x1-x0+2*pad,h=y1-y0+2*pad,s=Math.max(w/(W-20),h/Ha);return{x:(x0+x1)/2-W*s/2,y:(y0+y1)/2-(Ha/2+top)*s,w:W*s}}
function centerOn(la,lo,w){const[W,H]=size(),q=P(la,lo),k=w/W,Ha=H-ob(),sh=desk()&&$("sheet").classList.contains("on")?Math.min(520,innerWidth)/2:0;return{x:q[0]-(W/2-sh)*k,y:q[1]-(Ha/2+20)*k,w}}
/* Le dézoom maximal tient compte de la hauteur réellement visible (le dock des cartes en cache une partie) :
   sinon, sur un petit écran, la largeur demandée par fitPts était rabotée et la semaine sortait du champ. */
/* en ligne avec la carte détaillée, on peut dézoomer et s'éloigner au-delà de la croisière (BORNES.large) */
/* largeur de vue permise : [la plus petite, la plus grande] */
function bornesW(){const[W]=size();return[BORNES.min,Math.max(EXT.w,EXT.h*W/freeH()[1])*BORNES.large]}
function clampV(v){const[W,H]=size(),m=(BORNES.large-1.15)*EXT.w,[mi,ma]=bornesW();v.w=Math.min(ma,Math.max(mi,v.w));const h=v.w*H/W;v.x=Math.min(EXT.x+EXT.w+m-v.w*.3,Math.max(EXT.x-m-v.w*.7,v.x));v.y=Math.min(EXT.y+EXT.h+m-h*.2,Math.max(EXT.y-m-h*.8,v.y));return v}
function setV(v){S.vb=clampV(v);const[W,H]=size();svg.setAttribute("viewBox",S.vb.x+" "+S.vb.y+" "+S.vb.w+" "+(S.vb.w*H/W));APRES_VUE.forEach(f=>f());draw()}
let anim=0;
function goV(t){if(!S.vb){setV(t);return}const a={...S.vb},st=performance.now(),dur=reduced()?0:650,id=++anim;const f=now=>{if(id!==anim)return;const k=dur?Math.min(1,(now-st)/dur):1,e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;setV({x:a.x+(t.x-a.x)*e,y:a.y+(t.y-a.y)*e,w:a.w+(t.w-a.w)*e});if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)}
const visKeys=()=>RK().filter(k=>!horsProg(k)&&(k[0]!=="L"||S.long));
const home=()=>fitPts(visKeys().flatMap(k=>ROUTES[k]),.8);
const actPts=d=>seqOf(d).map(i=>BY[i]).filter(o=>isAct(o)&&(o.day!=="long"||S.long)).map(o=>[o.la,o.lo]);
const dayView=id=>{const d=eff(DAY[id]),pts=d.segs.flatMap(k=>ROUTES[k]).concat(d.segs.length?actPts(d):[]);if(!pts.length){
  /* un jour sans trajet a son cadre dans le voyage ; sans lui, et dans la démo de Naples, on cadre ses escales */
  /* seuls l'arrivée et le départ ont ce cadre : un jour sur place au milieu de la semaine montre son mouillage (#698) */
  const c=!window.CADRE_CARTE&&VOYAGE.cadres&&(id===VOYAGE.roles.dernier?VOYAGE.cadres.dernier:id===VOYAGE.roles.premier&&VOYAGE.cadres.premier);
  return c?fitPts(c.map(p=>[p.la,p.lo]),1.5):fitPts(d.stops.filter(i=>BY[i]).flatMap(i=>[[BY[i].la-.03,BY[i].lo-.03],[BY[i].la+.03,BY[i].lo+.03]]),1.2)}/* aucun repère du jour sous un bouton de la carte (#470) */
  /* repères du jour : ses escales et les bouts de ses trajets (le mouillage d'où l'on part n'est pas dans la journée) */
  const reperes=seqOf(d).filter(i=>BY[i]&&(BY[i].day!=="long"||S.long)).map(i=>[BY[i].la,BY[i].lo]).concat(d.segs.flatMap(k=>[ROUTES[k][0],ROUTES[k][ROUTES[k].length-1]]));
  return degage(fitPts(pts,1),reperes.map(p=>P(p[0],p[1])))};
/* les boutons des deux colonnes, mesurés à l'écran ; la légende ouverte ne compte pas */
function degage(v,pts){const[W]=size(),o=svg.getBoundingClientRect(),
  boutons=[...document.querySelectorAll(".mtl>.scale,#legB,.mtr>button,.mctl>button")].map(e=>e.getBoundingClientRect()).filter(b=>b.width).map(b=>({x:b.x-o.x,y:b.y-o.y,w:b.width,h:b.height}));
  return cadreLibre(pts,v,W,size()[1]-ob(),boutons)};
const stopView=id=>{const o=sansRando(BY[id]);if(isAct(o)&&o.path)return fitPts(o.path,1.2+(o.span||3)/4);if(isAct(o))return centerOn(o.la,o.lo,Math.max(4,(o.span||3)*1.6));return centerOn(o.la,o.lo,Math.max(5,Math.min(9,S.vb?S.vb.w:9)))};
function zoomAt(f,cx,cy){const v=S.vb,[W]=size(),px=v.x+cx/W*v.w,py=v.y+cy/W*v.w;setV(vueZoom(px,py,cx,cy,W,v.w*f,...bornesW()))}
/* pendant un placement, on zoome autour de l'épingle (#333) */
const zoomC=()=>{const[W,H]=size(),q=placeXY();return q&&q[0]>0&&q[0]<W&&q[1]>0&&q[1]<H?q:[W/2,(H-ob())/2]};
$("zIn").onclick=()=>{anim++;S.touched=true;zoomAt(.6,...zoomC())};
$("zOut").onclick=()=>{anim++;S.touched=true;zoomAt(1/.6,...zoomC())};
$("zFit").onclick=()=>{if(placeXY()){goV(placeView(Math.min(S.vb.w,5)));return}S.touched=false;goV(curView())};
/* sur un petit téléphone, 💡 rejoint la colonne de gauche (#253) */
const petit=matchMedia("(max-width:899px) and (max-height:826px) and (min-height:517px)");
function rangeIdee(){const b=$("ideaB");if(petit.matches)document.querySelector(".mtr").appendChild(b);else document.querySelector(".mctl").insertBefore(b,$("zFit"))}
petit.addEventListener("change",rangeIdee);rangeIdee();
/* place prise par les boutons posés sur la carte : aucun nom ne s'écrit dessous (#253) */
function sousBoutons(){const o=svg.getBoundingClientRect();return[...document.querySelectorAll(".mtl .scale,.mtl button,.mctl button,#gripRow button,#mapbox>#fltB")].map(e=>e.getBoundingClientRect()).filter(r=>r.width).map(r=>({x:r.x-o.x,y:r.y-o.y,w:r.width,h:r.height}))}
svg.addEventListener("wheel",e=>{e.preventDefault();anim++;S.touched=true;const r=svg.getBoundingClientRect();zoomAt(Math.exp(e.deltaY*(e.deltaMode?0.05:0.0015)),e.clientX-r.left,e.clientY-r.top)},{passive:false});
const ptrs=new Map();let drag=null,moved=0;
/* Gestes sur la carte : glisser, pincer, toucher. La cible du toucher est notée au pointerdown (drag.t) : après setPointerCapture, e.target devient le SVG et le repère touché serait perdu. Un toucher = moins de 7 px de déplacement. */
svg.addEventListener("pointerdown",e=>{ptrs.set(e.pointerId,[e.clientX,e.clientY]);anim++;moved=0;drag={vb:{...S.vb},pts:new Map(ptrs),t:e.target.closest&&e.target.closest("[data-id]")};
  /* épingle « autour d'un point » saisie (ext.js) : on garde l'écart entre le doigt et sa pointe */
  if(ptrs.size===1&&!S.placing&&e.target.closest&&e.target.closest(".xppin")){const q=pinScreen();drag.pin=[q[0]-e.clientX,q[1]-e.clientY]}
  /* épingle du placement saisie (#333) : même principe */
  if(ptrs.size===1&&e.target.closest&&e.target.closest(".plpin")){const q=placeXY(),r=svg.getBoundingClientRect();drag.place=[q[0]+r.left-e.clientX,q[1]+r.top-e.clientY];placeSaisie()}holdStart(e);try{svg.setPointerCapture(e.pointerId)}catch(_){}});
svg.addEventListener("pointermove",e=>{if(!ptrs.has(e.pointerId)||!drag)return;ptrs.set(e.pointerId,[e.clientX,e.clientY]);const[W]=size(),s=drag.vb.w/W,r=svg.getBoundingClientRect(),a=[...drag.pts.values()],b=[...ptrs.values()];
  if(a.length>=2&&b.length>=2){S.touched=true;const d0=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]),d1=Math.hypot(b[0][0]-b[1][0],b[0][1]-b[1][1]),f=d0/Math.max(d1,1),m0=[(a[0][0]+a[1][0])/2-r.left,(a[0][1]+a[1][1])/2-r.top],m1=[(b[0][0]+b[1][0])/2-r.left,(b[0][1]+b[1][1])/2-r.top],px=drag.vb.x+m0[0]*s,py=drag.vb.y+m0[1]*s,nw=drag.vb.w*f;moved=99;setV(vueZoom(px,py,m1[0],m1[1],W,nw,...bornesW()))}
  else{const p0=a[0],dx=e.clientX-p0[0],dy=e.clientY-p0[1];moved=Math.max(moved,Math.hypot(dx,dy));if(moved>=7)holdEnd();if(drag.place){if(moved>5)placeMove(e.clientX+drag.place[0],e.clientY+drag.place[1])}else if(drag.pin){if(moved>5)pinDrag(e.clientX+drag.pin[0],e.clientY+drag.pin[1])}else if(moved>5){S.touched=true;svg.classList.add("drag");setV({x:drag.vb.x-dx*s,y:drag.vb.y-dy*s,w:drag.vb.w})}}});
const endP=e=>{if(!ptrs.has(e.pointerId))return;holdEnd();ptrs.delete(e.pointerId);svg.classList.remove("drag");if(!ptrs.size)pinDrop();if(ptrs.size){drag={vb:{...S.vb},pts:new Map(ptrs)};moved=99;return}
  /* toucher l'épingle sans la glisser ne la déplace pas */
  if(drag&&drag.place){drag=null;return}
  if(drag&&moved<7&&S.placing){placeAt(e);drag=null;return}
  if(drag&&moved<7){const t=drag.t||(e.target.closest&&e.target.closest("[data-id]"));if(t)tapId(t.dataset.id)}drag=null};
svg.addEventListener("pointerup",endP);svg.addEventListener("pointercancel",e=>{holdEnd();ptrs.delete(e.pointerId);drag=null;pinDrop()});
svg.addEventListener("dblclick",e=>{placeUndo();const r=svg.getBoundingClientRect();anim++;S.touched=true;zoomAt(.5,e.clientX-r.left,e.clientY-r.top)});
svg.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){const t=e.target.closest("[data-id]");if(t){e.preventDefault();tapId(t.dataset.id)}}});

/* ---------- carte : dessin ---------- */
const cv=document.createElement("canvas").getContext("2d");
const tw=(t,fs,w)=>{cv.font=(w||800)+" "+fs+"px Figtree,system-ui,sans-serif";return cv.measureText(t).width};
const hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
const activeStops=()=>STOPS.filter(s=>!s.out&&(s.day!=="long"||S.long));
function inDay(id){if(!S.day)return S.top?!!(BY[id]&&BY[id].star):true;const d=eff(DAY[S.day]);if(seqOf(d).includes(id))return true;return d.segs.some(k=>(SEGS[k]||k.split("~").slice(1)).includes(id))||(S.day===VOYAGE.roles.dernier&&id===VOYAGE.roles.base)}
function segDim(k){if(horsProg(k))return true;if(S.day){return!eff(DAY[S.day]).segs.includes(k)}return S.long&&(joursLongs().some(j=>k.startsWith(j)))}
const RR={nuit:13,base:13,port:12,bain:10.5};
function marker(o,p,sel,dim,big){const c=stopCol(o),r=RR[o.type]*(big?1.12:1),t=o.type;let g='<g class="mk" data-id="'+o.id+'" tabindex="0" role="button" aria-label="'+esc(TY[t].l+" : "+o.name)+'"'+(dim?' opacity=".35"':'')+'><circle class="hc" cx="'+p[0]+'" cy="'+p[1]+'" r="'+(r+11)+'"/>';
  if(sel)g+='<circle class="pulse" cx="'+p[0]+'" cy="'+p[1]+'" r="'+(r+8)+'" style="stroke:'+c+'"/><circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+(r+6)+'" style="fill:'+c+';opacity:.22"/>';
  const fill=t==="bain"?"var(--bg)":c,stroke=t==="bain"?c:"#fff",sw=t==="bain"?2.6:2;
  g+=(t==="port"||t==="base")?'<rect x="'+(p[0]-r)+'" y="'+(p[1]-r)+'" width="'+2*r+'" height="'+2*r+'" rx="'+r*.42+'" style="fill:'+fill+';stroke:'+stroke+';stroke-width:'+sw+'"/>':'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+r+'" style="fill:'+fill+';stroke:'+stroke+';stroke-width:'+sw+'"/>';
  const s=r*1.42/24;g+='<path class="ico" d="'+IC[TY[t].i]+'" transform="translate('+(p[0]-r*.71)+' '+(p[1]-r*.71)+') scale('+s+')" style="stroke:'+(t==="bain"?c:"#fff")+'"/></g>';return g}
function actMk(o,p,sel,dim){const r=sel?12.5:10,c=OCH,s=r*1.3/24;let g='<g class="mk act" data-id="'+o.id+'" tabindex="0" role="button" aria-label="'+esc(TY[o.type].l+" : "+o.name)+'"'+(dim?' opacity=".4"':'')+'><circle class="hc" cx="'+p[0]+'" cy="'+p[1]+'" r="'+(r+10)+'"/>';
  if(sel)g+='<circle class="pulse" cx="'+p[0]+'" cy="'+p[1]+'" r="'+(r+8)+'" style="stroke:'+c+'"/>';
  g+='<rect x="'+(p[0]-r*.78)+'" y="'+(p[1]-r*.78)+'" width="'+r*1.56+'" height="'+r*1.56+'" rx="'+r*.28+'" transform="rotate(45 '+p[0]+' '+p[1]+')" style="fill:'+c+';stroke:#fff;stroke-width:2"/>';
  g+='<path class="ico" d="'+IC[TY[o.type].i]+'" transform="translate('+(p[0]-r*.65)+' '+(p[1]-r*.65)+') scale('+s+')" style="stroke:#fff"/>';
  if(o.star)g+='<circle cx="'+(p[0]+r*.85)+'" cy="'+(p[1]-r*.85)+'" r="4.6" style="fill:#ffd23f;stroke:#fff;stroke-width:1.6"/>';
  return g+'</g>'}
function draw(){
  if(!S.vb)return;const v=S.vb,[W,H]=size(),k=v.w/W,toS=(la,lo)=>{const q=P(la,lo);return[(q[0]-v.x)/k,(q[1]-v.y)/k]},inV=p=>p[0]>-40&&p[0]<W+40&&p[1]>-40&&p[1]<H+40,ppn=1/k,out=[],boxes=[],lab=[];
  const nice=[.1,.2,.5,1,2,5,10,20,50,100,200],pm=ppn*carteMille(carteLL(v.x+v.w/2,v.y+H*k/2)[0]),sn=nice.find(n=>n*pm>=56)||200;$("scaleT").textContent=String(sn).replace(".",",")+" MN";$("scaleB").style.width=(sn*pm)+"px";
  const couvert=sousBoutons();
  document.querySelectorAll("#rtG .seg").forEach(g=>{const s=g.dataset.s;g.style.display=(s[0]==="L"&&!S.long)?"none":"";g.classList.toggle("dim",segDim(s))});
  const big=ppn>34,fsL=big?13.5:12.5;
  LANDLBL.forEach(L=>{const p=toS(L[1],L[2]);if(!inV(p))return;if((L[0]==="ARKOUDI"||L[0]==="SKORPIOS")&&ppn<40)return;const fs=Math.min(15,Math.max(10,ppn*.42));out.push('<text class="landl" x="'+p[0]+'" y="'+p[1]+'" font-size="'+fs+'" text-anchor="middle" stroke-width="0" transform="rotate('+L[3]+' '+p[0]+' '+p[1]+')">'+esc(L[0])+'</text>')});
  SEALBL.forEach(L=>{const p=toS(L[1],L[2]);if(!inV(p))return;const fs=Math.min(14,Math.max(10,ppn*.38));out.push('<text class="seal" x="'+p[0]+'" y="'+p[1]+'" font-size="'+fs+'" text-anchor="middle" stroke-width="0" transform="rotate('+L[3]+' '+p[0]+' '+p[1]+')">'+esc(L[0])+'</text>')});
  {const p=toS(38.9255,20.7653);if(inV(p)){out.push('<circle cx="'+p[0]+'" cy="'+p[1]+'" r="5" style="fill:var(--bg);stroke:#ff6a3d;stroke-width:2.5"/>');const b={x:p[0]+9,y:p[1]-8,w:tw("✈ Aéroport",12),h:16};boxes.push(b);lab.push('<text class="lbl" x="'+b.x+'" y="'+(p[1]+4)+'" font-size="12" stroke-width="3">✈ Aéroport</text>')}}
  const st=(S.flt?fltStops():activeStops()).map(s=>({s,p:toS(s.la,s.lo),dim:!S.flt&&S.day&&!inDay(s.id),sel:S.sel===s.id})).filter(o=>inV(o.p));
  st.forEach(o=>{const r=RR[o.s.type]+3;boxes.push({x:o.p[0]-r,y:o.p[1]-r,w:2*r,h:2*r})});
  const dseq=S.day?seqOf(eff(DAY[S.day])):null;
  const val=!S.day&&!S.flt&&!S.top?validated():new Set();
  const want=o=>{if(S.flt)return fltPoi(o);if(o.day==="long"&&!S.long)return false;if(S.sel===o.id||val.has(o.id))return true;if(dseq)return dseq.includes(o.id)||ppn>26;if(S.top)return!!o.star;return!!o.star&&ppn>9||ppn>26};
  const pois=[];POIS.filter(want).map(o=>({o,p:toS(o.la,o.lo),sel:S.sel===o.id,dim:!S.flt&&!!(dseq&&!dseq.includes(o.id)&&S.sel!==o.id)})).filter(o=>inV(o.p)).sort((a,b)=>(b.sel-a.sel)||((b.o.star||0)-(a.o.star||0))).forEach(o=>{
    const b={x:o.p[0]-11,y:o.p[1]-11,w:22,h:22};if(!o.sel&&!S.flt&&!val.has(o.o.id)&&boxes.some(q=>hit(q,b)))return;boxes.push(b);pois.push(o)});
  const trails=pois.filter(o=>sansRando(o.o).path&&(o.sel||(dseq&&!o.dim)||ppn>30));
  trails.forEach(({o,sel})=>{const d=o.path.map((q,i)=>{const t=toS(q[0],q[1]);return(i?"L":"M")+t[0].toFixed(1)+" "+t[1].toFixed(1)}).join("");out.push('<path d="'+d+'" style="fill:none;stroke:var(--halo);stroke-width:'+(sel?7:6)+';stroke-linecap:round;stroke-linejoin:round;opacity:.85"/><path d="'+d+'" style="fill:none;stroke:'+OCH+';stroke-width:'+(sel?3.6:3)+';stroke-dasharray:.1 6.5;stroke-linecap:round;stroke-linejoin:round"/>')});
  const place=(x,y,t,fs,r,force,wt)=>{const w=tw(t,fs,wt),h=fs+3,c=[[r+4,-h/2],[-r-4-w,-h/2],[-w/2,-r-3-h],[-w/2,r+3],[r*.7,-r*.7-h],[r*.7,r*.7],[-r*.7-w,-r*.7-h],[-r*.7-w,r*.7],
    /* un cran plus loin, avant de renoncer */
    [r+16,-h/2],[-r-16-w,-h/2],[-w/2,-r-15-h],[-w/2,r+15],[r+6,-h-8],[r+6,8],[-r-6-w,-h-8],[-r-6-w,8]];let best=null;
    /* sans place libre, le nom est omis plutôt qu'écrit sur un autre (#253) ; seul le repère choisi garde le sien */
    for(const[dx,dy]of c){const b={x:x+dx,y:y+dy,w,h};if(b.x<2||b.y<2||b.x+w>W-2||b.y+h>H-2)continue;const n=boxes.filter(q=>hit(q,b)).length+couvert.filter(q=>hit(q,b)).length;if(!n){best=b;break}if(force&&(!best||n<best.n))best={...b,n}}
    if(best)boxes.push(best);return best};
  st.sort((a,b)=>(b.sel-a.sel)||(a.dim-b.dim)).forEach(o=>{const t=big?o.s.name.replace(/ \(option longue\)/,""):o.s.short,fs=o.sel?fsL+2:fsL,b=place(o.p[0],o.p[1],t,fs,RR[o.s.type],o.sel);if(b)lab.push('<text class="lbl" x="'+b.x+'" y="'+(b.y+b.h/2)+'" dominant-baseline="central" font-size="'+fs+'" stroke-width="3.6"'+(o.dim?' opacity=".4"':'')+(o.sel?' style="fill:'+stopCol(o.s)+'"':'')+'>'+esc(t)+'</text>')});
  if(ppn>11)RK().forEach(kk=>{if((kk[0]==="L"&&!S.long)||segDim(kk))return;const m=mid(ROUTES[kk]),p=toS(m[0],m[1]);if(!inV(p))return;const t=fmt(LEN[kk])+" MN",w=tw(t,11.5)+12,b={x:p[0]-w/2,y:p[1]-10,w,h:20};if(boxes.some(q=>hit(q,b)))return;boxes.push(b);
    lab.push('<g pointer-events="none"><rect x="'+b.x+'" y="'+b.y+'" width="'+w+'" height="20" rx="10" style="fill:var(--bg);stroke:'+segCol(kk)+';stroke-width:2"/><text x="'+p[0]+'" y="'+(p[1]+.5)+'" font-size="11.5" font-weight="800" text-anchor="middle" dominant-baseline="central" stroke-width="0" style="fill:var(--ink)">'+esc(t)+'</text></g>')});
  const amk=pois.map(({o,p,sel,dim})=>{if(!dim&&(sel||dseq||S.top||S.flt||val.has(o.id)||ppn>30)){const t=sel&&big?o.name:o.short,b=place(p[0],p[1],t,11.5,11,sel,700);if(b)lab.push('<text x="'+b.x+'" y="'+(b.y+b.h/2)+'" dominant-baseline="central" font-size="11.5" font-style="italic" font-weight="700" stroke-width="3" style="fill:#8a4a14;fill:light-dark(#8a4a14,#eab06e)">'+esc(t)+'</text>')}return{sel,h:actMk(o,p,sel,dim)}});
  const mk=st.sort((a,b)=>a.sel-b.sel).map(o=>({sel:o.sel,h:marker(o.s,o.p,o.sel,o.dim,big)})).concat(amk).sort((a,b)=>a.sel-b.sel).map(x=>x.h);
  $("ov").setAttribute("transform","translate("+v.x+" "+v.y+") scale("+k+")");
  const IM=S.flt&&S.flt!=="idea"?[]:ideaMk(toS,inV,boxes,place,lab,ppn);
  $("ov").innerHTML=out.join("")+lab.join("")+IM.join("")+mk.join("")+propMk(toS,inV,lab,ppn,st.map(o=>o.s).concat(pois.map(o=>o.o)),b=>{if(boxes.concat(couvert).some(q=>hit(q,b)))return false;boxes.push(b);return true}).join("")+gpsMk(toS,ppn)+xpMk(toS)+placeMk(toS);
}
/* légende */
const legIc=(t,c)=>{const o={type:t,day:VOYAGE.roles.parDefaut,id:"x",name:""},r=10,f=t==="bain"?"var(--bg)":(t==="base"?NAVY:c),s=t==="bain"?c:"#fff";return'<svg viewBox="0 0 26 26">'+((t==="port"||t==="base")?'<rect x="3" y="3" width="20" height="20" rx="5" style="fill:'+f+';stroke:'+s+';stroke-width:2"/>':'<circle cx="13" cy="13" r="10" style="fill:'+f+';stroke:'+s+';stroke-width:2.4"/>')+'<path class="ico" d="'+IC[TY[t].i]+'" transform="translate(5.5 5.5) scale(.625)" style="fill:none;stroke:'+(t==="bain"?c:"#fff")+';stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round"/></svg>'};
const legLongue=()=>'<div><svg viewBox="0 0 26 26"><path d="M2 13h22" style="stroke:'+LONGC+';stroke-width:3.4;stroke-dasharray:5 4"/></svg><span>'+esc(VOYAGE.longue.legende)+'</span></div>'; /* aussi posée après coup : un voyage converti arrive plus tard (contenu-base.js) */
$("legend").innerHTML=[["nuit","Nuit au mouillage (on dort à l'ancre)"],["port","Escale au port : eau, courses, 1 à 3 h"],["bain","Bain ou pause dans la journée"],["base",""]].map(x=>'<div>'+legIc(x[0],"#3b8bd4")+'<span>'+esc(x[1])+'</span></div>').join("")+'<div><svg viewBox="0 0 26 26"><rect x="6" y="6" width="14" height="14" rx="3" transform="rotate(45 13 13)" style="fill:'+OCH+';stroke:#fff;stroke-width:2"/><circle cx="20.5" cy="5.5" r="4" style="fill:#ffd23f;stroke:#fff;stroke-width:1.4"/></svg><span>Rando, visite ou point de vue (★ incontournable)</span></div><div><svg viewBox="0 0 26 26"><path d="M2 13h22" style="stroke:'+OCH+';stroke-width:3.4;stroke-dasharray:.1 6;stroke-linecap:round"/></svg><span>Tracé de rando, indicatif</span></div><div><svg viewBox="0 0 26 26"><circle cx="13" cy="13" r="10" style="fill:var(--bg);stroke:#c5316a;stroke-width:2.4;stroke-dasharray:4 3"/></svg><span>Escale proposée, à voter</span></div><div><svg viewBox="0 0 26 26"><circle cx="13" cy="13" r="10" style="fill:#c5316a;stroke:#fff;stroke-width:2"/><text x="13" y="14" font-size="11" text-anchor="middle" dominant-baseline="central">💡</text></svg><span>Idée de l’équipage (à proposer avec 💡 ou dans Équipage)</span></div>'+(joursLongs().length?legLongue():'');
$("legend").children[3].querySelector("span").id="legBase";legBase();
/* la base peut être renommée par le skipper ou changer avec le contenu : sa ligne (et la puce du filtre) sont
   réécrites à chaque applyProg, pas seulement au chargement (#454). Appelée aussi avant que la légende existe */
function legBase(){const s=$("legBase");if(!s)return;s.textContent=baseLegende(nomBase(),nuitsBase());if(S.flt==="base")fltPuce()}
$("legB").onclick=()=>{const on=$("legend").classList.toggle("on");$("legB").setAttribute("aria-expanded",on);draw()};

