//~ Carte du vent (#570, refaite en #692) : la vraie carte autour des escales, le vent en mer, les heures et les prévisions gardées.
//~ Sommaire : rangement · télécharger (vent, courant, image) · dessin · page · gestes.
/* Retirable d'un bloc : cette ligne d'inclusion, et rien d'autre ne l'appelle (elle s'accroche à meteo-emport.js).
   Demandée avec les lieux au bouton « Télécharger » ; si elle rate, les lieux restent. Jamais de flèche sans chiffre
   du service. */
const CARV={m:new Map(),fond:new Map(),vue:new Map()}; /* cartes et image par voyage ; vue : ce qu'on regarde */

/* ---------- rangement ---------- sous « <voyage>/… » : emportOte les efface avec le reste. « /carte » garde la dernière
   seule, au format d'avant, pour qu'un retour à la version précédente la lise. */
const carvAdresse=(cle,nom)=>emportAdresse(cle)+"%2F"+(nom||"carte");
function carvOublie(cle){for(const k of [...CARV.m.keys()])if(k===cle||k.startsWith(cle+"/")){CARV.m.delete(k);const f=CARV.fond.get(k);if(f)URL.revokeObjectURL(f.url);CARV.fond.delete(k);CARV.vue.delete(k)}}
async function carvCartes(cle){const c=await caches.open(EMP_CACHE),json=async n=>{try{const r=await c.match(carvAdresse(cle,n));return r?await r.json():null}catch(_){return null}};
  const L=await json("cartes"),une=mtCarteValide(await json("carte"));
  const cartes=(Array.isArray(L)?L.map(mtCarteValide).filter(Boolean):[]);if(une&&!mtCarteDe(cartes,une))cartes.unshift(une);
  return cartes}
async function carvLire(cle){const cartes=await carvCartes(cle);
  let fond=null;try{const r=await(await caches.open(EMP_CACHE)).match(carvAdresse(cle,"fond")),cadre=r&&mtCadreValide(JSON.parse(r.headers.get("x-cadre")));
    if(cadre)fond={cadre,theme:r.headers.get("x-theme")==="dark"?"dark":"light",url:URL.createObjectURL(await r.blob())}}catch(_){/* pas d'image */}
  return{cartes,fond}}
function carvPose(cle,{cartes,fond}){const f=CARV.fond.get(cle);if(f)URL.revokeObjectURL(f.url);CARV.m.set(cle,cartes);CARV.fond.set(cle,fond)}
EMP_LUS.push(async cle=>{try{carvPose(cle,await carvLire(cle))}catch(_){/* pas de cache */}});

/* ---------- télécharger ---------- */
/* clair ou sombre à l'écran : les repères posés sur l'image gardent les couleurs du thème où elle a été dessinée */
const carvTheme=()=>{const t=document.documentElement.dataset.theme;return t==="dark"||t==="light"?t:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"};
/* L'image du fond, dessinée une fois avec OpenStreetMap (OpenFreeMap) et gardée : des côtes précises sans réseau, pour
   toute région. Un carreau manqué ou muet, pas d'affichage 3D : pas d'image, l'ancien dessin des côtes sert. */
async function carvImage(cadre){if(typeof FOND_3D==="undefined"||!FOND_3D||!(await vyMapLibre()))return null;
  const d=document.createElement("div");d.setAttribute("aria-hidden","true");d.style.cssText="position:fixed;left:-9999px;top:0;width:"+MT_W*2+"px;height:"+MT_H*2+"px;color:transparent";document.body.appendChild(d);
  let m=null;
  try{const style=vyFondStyle(d);delete style.glyphs;style.layers=style.layers.filter(l=>l.id!=="noms"); /* les noms sont ceux des escales */
    const c=d.style;c.color="var(--coast)";const cote=getComputedStyle(d).color;c.color="transparent";
    style.layers.push({id:"rues",type:"line",source:"m","source-layer":"transportation",filter:["in",["get","class"],["literal",["motorway","trunk","primary","secondary","tertiary","pier"]]],paint:{"line-color":cote,"line-width":1.4,"line-opacity":.6}},
      {id:"rive",type:"line",source:"m","source-layer":"water",paint:{"line-color":cote,"line-width":1.6}});
    m=new window.maplibregl.Map({container:d,style,bounds:[[cadre.o,cadre.s],[cadre.e,cadre.n]],interactive:false,attributionControl:false,fadeDuration:0,pixelRatio:1,canvasContextAttributes:{preserveDrawingBuffer:true}});
    await new Promise((ok,non)=>{const t=setTimeout(()=>non(new Error("image trop lente")),15000);
      m.on("error",e=>{clearTimeout(t);non(new Error("carte : "+(e&&e.error&&e.error.message)))});m.once("idle",()=>{clearTimeout(t);ok()})});
    if(!m.areTilesLoaded())return null;
    return await new Promise(ok=>m.getCanvas().toBlob(ok,"image/png"))}
  finally{if(m)m.remove();d.remove()}}
EMP_APRES.push(async(run,lieux,fuseau)=>{try{const cadre=mtCadre(lieux),g=cadre&&mtGrille(lieux,cadre);if(!g)return;
  const q=mtQuery(g.pts,fuseau,2);
  const[a,m]=await Promise.all([emportDemande("https://api.open-meteo.com/v1/forecast?"+q+"&cell_selection=sea&hourly=wind_speed_10m,wind_direction_10m&wind_speed_unit=kn"),
    emportMer(q,emportDemande).catch(()=>null)]);
  const c=mtCarte(g.pts,a,run.t,fuseau,m);if(!c||run.stop)return;
  const cache=await caches.open(EMP_CACHE),cartes=mtCartesGarde(await carvCartes(run.cle),c,await emportLire(run.cle));
  await cache.put(carvAdresse(run.cle,"cartes"),new Response(JSON.stringify(cartes)));await cache.put(carvAdresse(run.cle),new Response(JSON.stringify(c)));
  /* vingt-cinq secondes en tout, bibliothèque comprise : un réseau figé ne laisse pas « Téléchargement… » à l'écran */
  try{const theme=carvTheme(),img=await Promise.race([carvImage(cadre),new Promise((_,non)=>setTimeout(()=>non(new Error("image trop lente")),25000))]);
    if(img&&!run.stop)await cache.put(carvAdresse(run.cle,"fond"),new Response(img,{headers:{"content-type":"image/png","x-cadre":JSON.stringify(cadre),"x-theme":theme}}))}
  catch(e){console.warn("image de la carte",e)}
  if(run.stop){await emportOte(run.cle);return}
  carvPose(run.cle,await carvLire(run.cle));CARV.vue.delete(run.cle)}
  catch(e){console.warn("carte du vent",e);run.msg="Les lieux sont emportés, mais pas la carte du vent : réessaie plus tard."}});

/* ---------- dessin ---------- */
const carvTemps=c=>Object.keys(c.j).sort().flatMap(d=>c.j[d].map((_,i)=>[d,i]).filter(([,i])=>c.j[d][i].some(Boolean)));
/* l'heure regardée ; au départ, celle de maintenant. Une autre prévision garde la même heure si elle l'a. */
function carvVue(cle,c){const T=carvTemps(c);if(!T.length)return null;let v=CARV.vue.get(cle);if(!v){v={d:"",i:0,mode:"vent",lieu:""};CARV.vue.set(cle,v)}
  if(!T.some(([d,i])=>d===v.d&&i===v.i)){const x=mtIci(Date.now(),c.fuseau),ici=T.find(([d,i])=>d===x.date&&i===Math.floor(x.heure/3))||T.find(([d])=>d===(v.d||x.date))||T[0];v.d=ici[0];v.i=ici[1]}
  return{v,T}}
/* les lieux de la prévision, avec leur position et leur type (inconnu pour un voyage rangé) */
const carvLieux=g=>g.l.map(l=>{const[la,lo]=String(l.p).split(",").map(Number),o=BY[l.id];return{id:l.id,nom:(o&&o.short)||l.nom,type:o&&o.type,la,lo,j:l.j}}).filter(l=>isFinite(l.la)&&isFinite(l.lo));
/* la pastille : la pointe montre où part le vent (ou le courant) ; le chiffre reste droit */
function carvPastille(x,y,val,dir,coul,r,courant){return'<g transform="translate('+x.toFixed(1)+' '+y.toFixed(1)+')">'+(dir===null||dir===undefined?'<circle r="'+r+'"':'<path transform="rotate('+Math.round(mtCap(dir,courant))+')" d="M0 '+(-r*1.75).toFixed(1)+'L'+(r*.86).toFixed(1)+' '+(-r*.5).toFixed(1)+'A'+r+' '+r+' 0 1 1 '+(-r*.86).toFixed(1)+' '+(-r*.5).toFixed(1)+'Z"')+
  ' fill="'+coul+'" class="past"/><text class="val" text-anchor="middle" y="4">'+esc(val)+'</text></g>'}
const CARV_COUR="#8fd0ff",CARV_HOULE="#c4b5fd";
/* les trois vues de la carte, une à la fois : où lire le chiffre et sa direction, en mer (point de grille) et à une escale */
const CARV_VUES={vent:{nom:"Vent",titre:"Carte du vent",mer:s=>[s[0],s[1]],escale:s=>s[0]===null?null:[s[0],s[2]]},
  houle:{nom:"Houle",titre:"Carte de la houle",mer:s=>typeof s[4]==="number"?[s[4],s[5]]:null,escale:s=>typeof s[3]==="number"?[s[3],s[8]]:null},
  cur:{nom:"Courant",titre:"Carte des courants",mer:s=>typeof s[2]==="number"?[s[2],s[3]]:null,escale:s=>typeof s[6]==="number"?[s[6],s[7]]:null}};
/* les côtes sans image : le dessin détaillé de l'appli si le cadre est dans sa zone, sinon celui d'Europe, grossier */
function carvCotes(cadre,passe){const z=zoneVoyage(),b=!passe&&z&&z.bbox,dans=b&&cadre.o>=b[0]&&cadre.e<=b[2]&&cadre.s>=b[1]&&cadre.n<=b[3];
  return(dans?LAND:EUROPE).filter(P=>P.some(q=>q[0]>cadre.s-1.5&&q[0]<cadre.n+1.5&&q[1]>cadre.o-2&&q[1]<cadre.e+2))}
function carvPlan(c,v,lieux,fond,passe){
  /* l'image gardée ne sert que si toutes les escales de cette prévision y tiennent : jamais des flèches à côté des côtes */
  const f=fond&&lieux.every(l=>mtDans(fond.cadre,l.la,l.lo))?fond:null,cadre=f?f.cadre:mtCadre(lieux);if(!cadre)return"";
  const cur=v.mode==="cur",vent=v.mode==="vent",vue=CARV_VUES[v.mode],cotes=f?[]:carvCotes(cadre,passe),pris=[];
  const libre=(x,y,d)=>x>14&&x<MT_W-14&&y>20&&y<MT_H-14&&!pris.some(p=>Math.hypot(p[0]-x,p[1]-y)<d);
  const valeur=s=>s&&vue.mer(s);
  const chiffre=n=>String(n).replace(".",","),coul=v=>vent?mtBande(v):cur?CARV_COUR:CARV_HOULE;
  /* 1. les escales : la pastille, ou un simple point quand une voisine est déjà là (la toucher donne ses chiffres) */
  let reperes="",noms="";const boites=[],P=lieux.map(l=>{const[x,y]=mtXY(cadre,l.la,l.lo);return{l,x,y}});
  for(const p of P){const{l,x,y}=p,s=l.j[v.d]&&l.j[v.d][v.i],val=s&&vue.escale(s),seul=!pris.some(q=>Math.hypot(q[0]-x,q[1]-y)<24);
    if(val&&seul)pris.push([x,y]);boites.push(val&&seul?[x-13,y-13,x+13,y+13]:[x-4,y-4,x+4,y+4]);
    reperes+='<g class="carl'+(l.id===v.lieu?" on":"")+'" data-carl="'+esc(l.id)+'" tabindex="0" role="button" aria-label="'+esc(l.nom)+'"><circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+(val&&seul?22:14)+'" class="cible"/>'+
      (val&&seul?carvPastille(x,y,chiffre(val[0]),val[1],coul(val[0]),13,cur):'<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="4" class="pt"/>')+'</g>'}
  /* 2. les noms, là où ils ne recouvrent rien : dessous, dessus, à droite, à gauche ; sinon pas de nom. L'escale touchée
     d'abord, puis les ports et la base : ce sont eux qui restent quand la place manque. */
  const rang=p=>p.l.id===v.lieu?0:p.l.type==="port"||p.l.type==="base"?1:2;
  for(const{l,x,y}of[...P].sort((a,b)=>rang(a)-rang(b))){const texte=(l.type==="port"||l.type==="base"?"⚓ ":l.type?"☾ ":"")+l.nom,w=texte.length*6.2+4;
    const essais=[[x,y+27,"middle",x-w/2],[x,y-18,"middle",x-w/2],[x+16,y+4,"start",x+16],[x-16,y+4,"end",x-16-w],
      [x+9,y-11,"start",x+9],[x-9,y-11,"end",x-9-w],[x+9,y+17,"start",x+9],[x-9,y+17,"end",x-9-w],[x,y+41,"middle",x-w/2],[x,y-31,"middle",x-w/2]];
    const e=essais.find(([,ty,,g])=>g>=2&&g+w<=MT_W-2&&ty>12&&ty<MT_H-4&&!boites.some(b=>g<b[2]&&g+w>b[0]&&ty-10<b[3]&&ty+3>b[1]));
    if(!e&&l.id!==v.lieu)continue;const[tx,ty,ancre,g]=e||essais[0];boites.push([g,ty-10,g+w,ty+3]);
    noms+='<text class="nom" data-carl="'+esc(l.id)+'" x="'+tx.toFixed(1)+'" y="'+ty.toFixed(1)+'" text-anchor="'+ancre+'">'+esc(texte)+'</text>'}
  /* 3. la mer, là où il reste de la place */
  let mer="";c.pts.forEach((p,j)=>{const val=valeur(c.j[v.d][v.i][j]);if(!val)return;const[x,y]=mtXY(cadre,p[0],p[1]);
    if(!libre(x,y,36)||boites.some(b=>x+13>b[0]&&x-13<b[2]&&y+13>b[1]&&y-13<b[3]))return;pris.push([x,y]);
    mer+=carvPastille(x,y,chiffre(val[0]),val[1],coul(val[0]),11,cur)});
  const fondSvg=f?'<image href="'+esc(f.url)+'" width="'+MT_W+'" height="'+MT_H+'" preserveAspectRatio="none"/>':cotes.map(P=>'<path class="terre" d="M'+P.map(q=>mtXY(cadre,q[0],q[1]).map(n=>n.toFixed(1)).join(" ")).join("L")+'Z"/>').join("");
  return'<svg class="mtplan"'+(f?' data-th="'+f.theme+'"':"")+' viewBox="0 0 '+MT_W+' '+MT_H+'" role="img" aria-label="'+vue.titre+'">'+fondSvg+mer+reperes+noms+'</svg>'+
    (f?'<p class="mtcred">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · OpenFreeMap © OpenMapTiles</p>':'<p class="hint2">'+(cotes.length?"Dessin simplifié des côtes : pas d\'image de la carte sur ce téléphone.":"Pas de dessin des côtes pour cette région.")+'</p>')}

/* ---------- page ---------- */
const carvJourNom=(d,court)=>new Date(d+"T12:00").toLocaleDateString("fr-FR",court?{weekday:"short",day:"numeric"}:{weekday:"long",day:"numeric"});
/* l'escale touchée : la journée par tranches de 3 h */
function carvTable(l,d){const J=l.j[d]||[],avecC=J.some(s=>s&&typeof s[6]==="number"),n=x=>String(x).replace(".",",");
  const R=J.map((s,i)=>s&&s[0]!==null?'<tr><th scope="row">'+i*3+' h</th><td><span class="mtkn" style="background:'+mtBande(s[0])+'">'+s[0]+'</span></td><td>'+(s[1]===null?"–":s[1])+'</td><td>'+dirTxt(s[2])+'</td><td>'+(s[3]===null?"–":n(s[3])+" m"+(typeof s[8]==="number"?"<br><small>"+dirTxt(s[8])+"</small>":""))+'</td>'+(avecC?'<td>'+(typeof s[6]==="number"?n(s[6])+"<br><small>"+dirTxt(s[7])+"</small>":"–")+'</td>':"")+'</tr>':"").join("");
  return'<div class="mtesc"><p><b>'+esc(l.nom)+'</b> · '+esc(carvJourNom(d))+'</p>'+(R?'<table><tr><th>Heure</th><th>Vent</th><th>Raf.</th><th>D\'où</th><th>Houle<br><small>d\'où</small></th>'+(avecC?'<th>Courant<br><small>vers</small></th>':"")+'</tr>'+R+'</table>':'<p>Pas de prévision ce jour-là.</p>')+'</div>'}
function carvBloc(cle,vu,L){const cartes=CARV.m.get(cle)||[],g=L&&L[vu];if(!g||!cartes.length)return"";
  const c=mtCarteDe(cartes,g);
  /* les prévisions gardées, de la plus ancienne à la dernière */
  const nav=L.length>1?'<div class="mtheure"><button class="btn s sm" data-carp="'+(vu+1)+'"'+(vu<L.length-1?"":" disabled")+' aria-label="Prévision plus ancienne">‹</button><b>Prévision '+esc(emportQuand(g.t))+'<br><small>'+(vu?(L.length-vu)+" sur "+L.length+" gardées":"la dernière")+'</small></b><button class="btn s sm" data-carp="'+(vu-1)+'"'+(vu?"":" disabled")+' aria-label="Prévision plus récente">›</button></div>':"";
  const tete='<div class="mtc mtcarte" data-cle="'+esc(cle)+'"><h4>Carte du vent</h4>';
  const vue=c&&carvVue(cle,c);if(!vue)return tete+nav+'<p class="hint2">Pas de carte gardée pour cette prévision.</p></div>';
  const{v,T}=vue,lieux=carvLieux(g),vieux=metAge(g.t,Date.now()).old,avecCour=c.pts.some((p,j)=>T.some(([d,i])=>c.j[d][i][j]&&typeof c.j[d][i][j][2]==="number"))||lieux.some(mtACourant);
  /* la houle sans direction ne dit pas grand-chose : la vue n'existe que si la prévision en donne une */
  const avecHoule=c.pts.some((p,j)=>T.some(([d,i])=>c.j[d][i][j]&&typeof c.j[d][i][j][5]==="number"))||lieux.some(l=>Object.values(l.j).some(J=>J.some(s=>s&&typeof s[8]==="number")));
  if(!CARV_VUES[v.mode]||(v.mode==="cur"&&!avecCour)||(v.mode==="houle"&&!avecHoule))v.mode="vent";
  const cur=v.mode==="cur",vent=v.mode==="vent",mode=CARV_VUES[v.mode];
  /* les valeurs à l'écran : en mer et aux escales */
  const a=(d,i)=>c.j[d][i].map(s=>s&&mode.mer(s)).concat(lieux.map(l=>{const s=l.j[d]&&l.j[d][i];return s&&mode.escale(s)})).filter(Boolean);
  const maxi=(d,i)=>{const x=a(d,i);return x.length?Math.max(...x.map(y=>y[0])):null},n=x=>String(x).replace(".",",");
  const ici=a(v.d,v.i),mx=ici.length?Math.max(...ici.map(x=>x[0])):null,mn=ici.length?Math.min(...ici.map(x=>x[0])):null;
  const resume=!ici.length?(cur?"pas de courant prévu":vent?"":"pas de houle prévue"):cur?"courant de "+(mn===mx?n(mx):n(mn)+" à "+n(mx))+" nd":vent?mtResume(ici):"houle de "+mtResume(ici,"m");
  const jours=[...new Set(T.map(x=>x[0]))],coul=k=>vent?mtBande(k):cur?CARV_COUR:CARV_HOULE,haut=Math.max(1,...T.filter(x=>x[0]===v.d).map(([d,i])=>maxi(d,i)||0),vent?20:1);
  const choisi=lieux.find(l=>l.id===v.lieu);
  return tete.replace("Carte du vent",mode.titre)+'<p class="hint2 mtage">'+esc(emportQuand(g.t))+' · en '+(v.mode==="houle"?"mètres":"nœuds")+' · se lit sans réseau</p>'+nav+(vieux?'<p class="shw">⚠️ Carte de plus de 24 h : à ne pas suivre sans la rafraîchir.</p>':"")+
    (avecCour||avecHoule?'<div class="mtmode">'+["vent"].concat(avecHoule?"houle":[],avecCour?"cur":[]).map(k=>'<button class="btn s sm" data-carm="'+k+'" aria-pressed="'+(k===v.mode)+'">'+CARV_VUES[k].nom+'</button>').join("")+'</div>':"")+
    '<p class="mtbig mtres">'+esc(carvJourNom(v.d))+', '+v.i*3+' h à '+(v.i*3+3)+' h : '+esc(resume)+'</p>'+
    '<div class="'+(vieux?"mtvieux":"")+'">'+carvPlan(c,v,lieux,CARV.fond.get(cle),cle.slice(0,2)==="s:")+'</div>'+
    (!vent?"":'<div class="mtleg">'+MT_BANDES.map(b=>'<span style="background:'+b[0]+'">'+b[1]+'<br>'+b[2]+'</span>').join("")+'</div>')+
    '<p class="hint2">'+(vent?"La pointe montre où va le vent ; le texte dit d\'où il vient.":cur?"La pointe montre où porte le courant ; le texte aussi.":"La pointe montre où va la houle ; le texte dit d\'où elle vient. Vagues du vent et houle réunies.")+' Le plus fort sur 3 h.</p>'+
    '<div class="mtdays">'+jours.map(d=>{const k=Math.max(-1,...T.filter(x=>x[0]===d).map(([d,i])=>{const m=maxi(d,i);return m===null?-1:m}));return'<button data-carj="'+d+'" aria-pressed="'+(d===v.d)+'">'+esc(carvJourNom(d,true))+(k<0?"":'<b style="border-color:'+coul(k)+'">'+n(k)+'</b>')+'</button>'}).join("")+'</div>'+
    '<div class="mtbars">'+T.filter(x=>x[0]===v.d).map(([d,i])=>{const k=maxi(d,i);return'<button data-carh="'+i+'" aria-pressed="'+(i===v.i)+'" aria-label="'+i*3+' h"><b>'+(k===null?"–":n(k))+'</b><i style="height:'+Math.round((k||0)/haut*44+3)+'px;background:'+coul(k||0)+'"></i><span>'+i*3+' h</span></button>'}).join("")+'</div>'+
    (choisi?carvTable(choisi,v.d):'<p class="hint2">Touche une escale sur la carte pour sa journée.</p>')+
    '<p class="hint2">'+EMP_SOURCE+(avecCour?" "+EMP_SOURCE_COURANT:"")+' Près des côtes, le vent réel peut différer. Ne remplace pas le bulletin officiel.</p></div>'}
EMP_BLOCS.push(carvBloc);

/* ---------- gestes ---------- la page se redessine sans bouger de place */
/* au clavier, une escale de la carte se choisit comme un bouton */
document.addEventListener("keydown",e=>{const g=(e.key==="Enter"||e.key===" ")&&e.target.closest&&e.target.closest(".mtplan [data-carl]");if(!g)return;e.preventDefault();g.dispatchEvent(new MouseEvent("click",{bubbles:true}))});
document.addEventListener("click",e=>{const b=e.target.closest("[data-carh],[data-carj],[data-carm],[data-carl],[data-carp]");if(!b)return;const bloc=b.closest(".mtcarte");if(!bloc)return;
  const cle=bloc.dataset.cle,passe=!!bloc.closest("#vyMt"),P=$(passe?"vyP":"infoP"),y=P.scrollTop,v=CARV.vue.get(cle),d=b.dataset;
  if(d.carp!==undefined){if(passe)VYMT.vu=+d.carp;else EMP.vu=+d.carp}
  else if(!v)return;
  else if(d.carh!==undefined)v.i=+d.carh;
  else if(d.carj!==undefined)v.d=d.carj;
  else if(d.carm!==undefined)v.mode=d.carm;
  else v.lieu=v.lieu===d.carl?"":d.carl;
  if(passe)vyMtDessine();else emportDessine();P.scrollTop=y});
