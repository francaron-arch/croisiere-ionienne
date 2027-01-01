//~ Vraie carte par zone (#242) : téléchargement, affichage sous le dessin, reste du monde en ligne ; voyage hors zone (#640).
/* Le fond détaillé (MapLibre, données OpenStreetMap) se glisse SOUS le dessin de l'appli : repères, routes,
   noms et gestes restent ceux de la carte SVG. Sans fichier, sans affichage 3D ou au moindre raté, la carte
   dessinée reste. Pour la zone, rien n'est demandé au réseau tant qu'on ne touche pas « Télécharger » (un voyage
   hors zone, lui, demande sa carte en ligne : voir plus bas).
   Un cache à part, hors des préfixes que sw.js efface (ion27-, ion27rec-), et distinct en recette (même
   adresse de site). La « marque » liste la dernière copie complète : elle sert jusqu'à ce qu'une nouvelle
   version soit entièrement reçue et vérifiée. */
/* global maplibregl, pmtiles -- chargés à la demande depuis la copie gardée (fondLibs) */
const FOND_CACHE=window.RECETTE?"cartes-ion27rec":"cartes-ion27",FOND_MONDE="https://tiles.openfreemap.org/planet";
/* la zone de carte du voyage affiché, cherchée à chaque fois (#435) */
const zoneVoyage=()=>ZONES.find(z=>z.id===VOYAGE.zone&&(window.DEMO||(window.CARTES||{})[z.id]));
/* marque : la copie prête ; map : le fond affiché ; gps : la vue a été cadrée sur la position */
const FOND={marque:null,map:null,taille:"",encours:false,fait:0,total:0,erreur:"",gps:false,monde:0,pause:0,libs:null,demande:false};
/* l'affichage 3D essayé pour de vrai : certains téléphones le connaissent et le refusent */
const FOND_3D=(()=>{try{const g=document.createElement("canvas").getContext("webgl2");if(!g)return false;const l=g.getExtension("WEBGL_lose_context");if(l)l.loseContext();return true}catch(_){return false}})();
const fondPossible=()=>!!zoneVoyage()&&FOND_3D&&(!!window.DEMO||!!window.caches&&!!(window.crypto&&crypto.subtle));
/* la démo a sa zone à elle (Naples) : ses bibliothèques et polices sont celles de la première zone de l'appli */
const fondVoulu=()=>window.DEMO?[[zoneVoyage().fichier],...Object.values(window.CARTES)[0].slice(1)]:window.CARTES[zoneVoyage().id];
const fondMarqueCle=()=>"cartes/marque-"+zoneVoyage().id;
const fondAJour=()=>carteAJour(FOND.marque,fondVoulu());
/* un fichier de la copie prête, par le début de son nom */
const fondFichier=debut=>FOND.marque.find(f=>f[0].startsWith(debut));
/* La démo (#345) ne garde rien : elle lit les fichiers sur le site, un cran plus haut, et de la zone seulement
   les morceaux affichés (un serveur sans lecture partielle renvoie tout : on découpe). */
async function fondDistant(f,o,l){const r=await fetch("../"+f[0],l?{headers:{Range:"bytes="+o+"-"+(o+l-1)}}:{});if(!r.ok)throw new Error("réponse "+r.status);
  const b=await r.blob();return l&&r.status!==206?b.slice(o,o+l):b}
async function fondBlob(f){if(window.DEMO)return fondDistant(f);const r=await(await caches.open(FOND_CACHE)).match(carteCle(f));return r?r.blob():null}

/* ---------- ce qui est gardé ---------- */
/* La marque n'est crue que si tous ses fichiers sont encore là, à la bonne taille : un téléphone qui manque
   de place peut en effacer. */
async function fondLire(){try{const c=await caches.open(FOND_CACHE),r=await c.match(fondMarqueCle());if(!r)return null;
  const m=await r.json();if(!carteMarqueOk(m))return null;
  for(const f of m){const g=await c.match(carteCle(f));if(!g||(await g.blob()).size!==f[1])return null}
  return m}catch(_){return null}}
const fondEmpreinte=async b=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",b))].map(x=>x.toString(16).padStart(2,"0")).join("").slice(0,16);
/* Lit la réponse par morceaux pour montrer l'avancement, puis vérifie taille et empreinte : une page de
   portail wifi répond « OK » elle aussi. */
async function fondRecevoir(f){const stop=new AbortController();let t;const veille=()=>{clearTimeout(t);t=setTimeout(()=>stop.abort(),30000)},bouts=[];
  try{veille();const r=await fetch(f[0]+"?h="+f[2],{cache:"no-store",signal:stop.signal});if(!r.ok)throw new Error("réponse "+r.status);
    const lu=r.body.getReader();for(;;){const{done,value}=await lu.read();if(done)break;veille();bouts.push(value);FOND.fait+=value.length;fondAvance()}}
  finally{clearTimeout(t)}
  const b=new Blob(bouts);if(b.size!==f[1]||await fondEmpreinte(await b.arrayBuffer())!==f[2])throw new Error("fichier abîmé");return b}
async function fondTelecharger(){if(FOND.encours||!fondPossible())return;
  FOND.encours=true;FOND.erreur="";const voulu=fondVoulu();FOND.total=voulu.reduce((s,f)=>s+f[1],0);FOND.fait=0;fondDessine();
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
    const c=await caches.open(FOND_CACHE),gardees=[];
    /* reprise : ce qui est déjà arrivé, entier, n'est pas redemandé */
    for(const f of voulu){const g=await c.match(carteCle(f));if(g&&(await g.blob()).size===f[1]){gardees.push(carteCle(f));FOND.fait+=f[1]}}
    for(const f of carteAPrendre(voulu,gardees))await c.put(carteCle(f),new Response(await fondRecevoir(f)));
    await c.put(fondMarqueCle(),new Response(JSON.stringify(voulu)));
    /* la nouvelle copie est complète : l'ancienne peut partir */
    const utiles=voulu.map(f=>new URL(carteCle(f),location.href).href).concat(new URL(fondMarqueCle(),location.href).href);
    for(const k of await c.keys())if(!utiles.includes(k.url))await c.delete(k);
    fondEteindre();FOND.libs=null;FOND.marque=voulu;FOND.encours=false;fondDessine();await fondAllumer();
    if(FOND.map)toast("Carte détaillée prête, même sans réseau");else{FOND.erreur="La carte est reçue, mais ce téléphone n'arrive pas à l'afficher : la carte habituelle reste.";toast(FOND.erreur,6000);fondDessine()}}
  catch(e){FOND.encours=false;FOND.erreur=e&&e.name==="QuotaExceededError"?"Pas assez de place sur ce téléphone.":!navigator.onLine?"Pas de réseau : réessaie quand il revient, ce qui est reçu est gardé.":"Le téléchargement n'est pas arrivé au bout. Réessaie avec un meilleur réseau : ce qui est reçu est gardé.";
    if(window.DBG)DBG.ev("carte détaillée : échec");if(window.DBG)DBG.log("carte détaillée : échec",String(e&&e.message||e));if(!$("fondM").classList.contains("on"))toast(FOND.erreur,6000);fondDessine()}}
async function fondRetirer(){if(FOND.encours)return;fondEteindre();FOND.marque=null;FOND.libs=null;FOND.erreur="";
  try{await caches.delete(FOND_CACHE)}catch(_){}fondDessine();toast("Carte détaillée retirée")}

/* ---------- affichage ---------- */
const fondScript=blob=>new Promise((ok,ko)=>{const s=document.createElement("script"),u=URL.createObjectURL(blob);s.src=u;s.onload=()=>{URL.revokeObjectURL(u);ok()};s.onerror=()=>ko(new Error("bibliothèque illisible"));document.head.appendChild(s)});
/* bibliothèques, puis les deux façons de lire ce qui est gardé : les tuiles (un extrait du fichier à la
   demande) et les polices des noms (une plage absente est rendue vide, sans demander au réseau) */
async function fondLibs(){if(FOND.libs)return FOND.libs;
  for(const d of["cartes/lib/maplibre-gl","cartes/lib/pmtiles"])await fondScript((await fondBlob(fondFichier(d))).slice(0,undefined,"text/javascript"));
  const carte=FOND.marque[0],zone=window.DEMO?null:await fondBlob(carte),proto=new pmtiles.Protocol();
  proto.add(new pmtiles.PMTiles({getKey:()=>"zone",getBytes:async(o,l)=>({data:await(zone?zone.slice(o,o+l):await fondDistant(carte,o,l)).arrayBuffer()})}));
  maplibregl.addProtocol("pmtiles",proto.tile);
  maplibregl.addProtocol("police",async q=>{const[p,plage]=q.url.slice(9).split("/"),f=fondFichier("cartes/polices/"+decodeURIComponent(p).split(",")[0].replace(/ /g,"-")+"/"+plage+".");
    return{data:f?await(await fondBlob(f)).arrayBuffer():new ArrayBuffer(0)}});
  return FOND.libs=true}
/* couleurs reprises de la carte dessinée, donc du thème choisi */
function fondCouleurs(){const de=(el,p)=>getComputedStyle(el)[p],l=document.querySelector("#landG .landp");
  const mer=de($("mapbox"),"backgroundColor"),sombre=(mer.match(/\d+/g)||[255,255,255]).slice(0,3).reduce((s,n)=>s+ +n,0)<300;
  return{mer,terre:de(l,"fill"),cote:de(l,"stroke"),route:sombre?"#41544a":"#ffffff",sable:sombre?"#5a5236":"#f6d98f",nom:sombre?"#cfdccf":"#6b5c35",eau:sombre?"#6aa2c2":"#3f7a98",halo:sombre?"#16262a":"#f7f1de"}}
function fondStyle(){const C=fondCouleurs(),F=["Noto Sans Regular"],B=["Noto Sans Medium"];
  /* un nom en lettres latines quand il en existe un (carte_zone.py en ajoute aux noms seulement grecs) */
  const nom=["coalesce",["get","name:fr"],["get","name:en"],["get","name:latin"],["get","name"]];
  const txt=(id,couche,filter,font,size,color,minzoom)=>({id,type:"symbol",source:"z","source-layer":couche,filter,minzoom,layout:{"text-field":nom,"text-font":font,"text-size":size,"text-max-width":7},paint:{"text-color":color,"text-halo-color":C.halo,"text-halo-width":1.3}});
  const trait=(id,sortes,largeur,minzoom)=>({id,type:"line",source:"z","source-layer":"roads",minzoom,filter:["in",["get","kind"],["literal",sortes]],paint:{"line-color":C.route,"line-width":largeur}});
  return{version:8,glyphs:"police://{fontstack}/{range}",sources:{z:{type:"vector",url:"pmtiles://zone"}},layers:[
    {id:"terre",type:"fill",source:"z","source-layer":"earth",paint:{"fill-color":C.terre,"fill-outline-color":C.cote}},
    {id:"sable",type:"fill",source:"z","source-layer":"landuse",filter:["in",["get","kind"],["literal",["beach","sand"]]],paint:{"fill-color":C.sable}},
    {id:"eau",type:"fill",source:"z","source-layer":"water",filter:["==",["geometry-type"],"Polygon"],paint:{"fill-color":C.mer,"fill-outline-color":C.cote}},
    trait("route",["highway","major_road","medium_road"],["interpolate",["linear"],["zoom"],9,.6,14,3],9),
    trait("rue",["minor_road","path"],1,12),
    txt("baie","water",["all",["==",["geometry-type"],"Point"],["in",["get","kind"],["literal",["bay","strait"]]]],F,11,C.eau,11),
    txt("village","places",["all",["==",["get","kind"],"locality"],["!=",["get","kind_detail"],"hamlet"]],B,["interpolate",["linear"],["zoom"],9,11,14,14],C.nom,9.5),
    txt("hameau","places",["==",["get","kind_detail"],"hamlet"],F,11,C.nom,12),
    txt("lieu","pois",["in",["get","kind"],["literal",["beach","peak","ferry_terminal","marina","attraction"]]],F,10.5,C.nom,12.5)]}}
/* centre et zoom du fond pour la vue S.vb de la carte dessinée */
function fondVue(){const v=S.vb,[W,H]=size(),h=v.w*H/W,[la,lo]=carteLL(v.x+v.w/2,v.y+h/2);return{center:[lo,la],zoom:carteZoom(v.w,W)}}
async function fondAllumer(){if(!FOND.marque||FOND.map)return;
  try{await fondLibs();if(!FOND.marque||FOND.map||!S.vb)return;
    let d=$("fond");if(!d){d=document.createElement("div");d.id="fond";d.setAttribute("aria-hidden","true");$("mapbox").insertBefore(d,svg)}
    FOND.map=new maplibregl.Map({container:d,style:fondStyle(),...fondVue(),interactive:false,attributionControl:false,fadeDuration:0,maxZoom:18});
    FOND.taille=size().join();FOND.style=false;
    FOND.map.on("load",()=>{FOND.style=true;fondSuit()});
    /* affichage 3D perdu (mémoire, retour d'arrière-plan) : la carte dessinée reprend */
    FOND.map.on("webglcontextlost",()=>{fondEteindre();fondDessine()});
    FOND.map.on("error",e=>{if(e&&e.sourceId==="m"&&FOND.monde===1){FOND.pause=Date.now()+60000;fondMonde(false)}if(window.DBG)DBG.log("carte détaillée",String(e&&e.error&&e.error.message))});
    FOND.map.on("sourcedata",e=>{if(e.sourceId==="m"&&FOND.monde===1&&FOND.map.isSourceLoaded("m"))fondMondeArrive()});
    /* démo : rien n'est gardé, les morceaux viennent du réseau. La carte dessinée reste entière tant qu'ils ne
       sont pas arrivés, et revient s'ils manquent : jamais une mer sans terre. */
    if(window.DEMO){const m=FOND.map;FOND.attente=true;m.once("idle",()=>{if(FOND.map!==m)return;FOND.attente=false;$("mapbox").classList.add("vrai");fondDecoupe()});
      m.on("error",e=>{if(FOND.map===m&&e&&e.sourceId==="z"){fondEteindre();FOND.libs=null;fondDessine()}})}
    else $("mapbox").classList.add("vrai");
    fondBornes();setV(S.vb);fondDessine()}
  catch(e){if(window.DBG)DBG.ev("carte détaillée : affichage impossible");if(window.DBG)DBG.log("carte détaillée : affichage impossible",String(e&&e.message||e));fondEteindre();fondDessine()}}
function fondEteindre(){FOND.style=false;if(FOND.map){const m=FOND.map;FOND.map=null;try{m.remove()}catch(_){}}FOND.monde=0;
  $("mapbox").classList.remove("vrai","monde");$("landG").removeAttribute("clip-path");const d=$("fond");if(d)d.remove();fondBornes();if(S.vb)setV(S.vb)}
/* zoom bien plus près avec le fond ; dézoom au-delà de la croisière seulement avec du réseau */
function fondBornes(){BORNES.min=FOND.map?.4:2;BORNES.large=FOND.map&&navigator.onLine&&!window.DEMO?12:1.15}

/* ---------- le reste du monde, en ligne ----------
   Demandé à OpenFreeMap seulement quand on sort franchement de la zone, et jamais sur une vue cadrée sur
   « Ma position » (il apprendrait où l'on est). Rien n'est gardé. 0 : rien ; 1 : demandé ; 2 : affiché. */
function fondMonde(oui){const m=FOND.map;if(!m||!FOND.style)return; /* style pas encore lu : « load » rappellera */
  if(oui&&!FOND.monde){const C=fondCouleurs(),[o,s,e,n]=zoneVoyage().bbox,dehors=["!",["within",{type:"Polygon",coordinates:[[[o,s],[e,s],[e,n],[o,n],[o,s]]]}]];
    FOND.monde=1;m.addSource("m",{type:"vector",url:FOND_MONDE});
    m.addLayer({id:"m-eau",type:"fill",source:"m","source-layer":"water",paint:{"fill-color":C.mer,"fill-outline-color":C.cote}},"terre");
    m.addLayer({id:"m-nom",type:"symbol",source:"m","source-layer":"place",filter:["all",["in",["get","class"],["literal",["country","state","city","town"]]],dehors],
      layout:{"text-field":["coalesce",["get","name:fr"],["get","name:latin"],["get","name"]],"text-font":["Noto Sans Medium"],"text-size":12},paint:{"text-color":C.nom,"text-halo-color":C.halo,"text-halo-width":1.3}})}
  else if(!oui&&FOND.monde){FOND.monde=0;$("mapbox").classList.remove("monde");["m-nom","m-eau","m-terre"].forEach(l=>{if(m.getLayer(l))m.removeLayer(l)});if(m.getSource("m"))m.removeSource("m");fondCredit();fondDecoupe()}}
/* le monde est arrivé : on peint la terre dessous et la carte dessinée s'efface ; avant, elle reste */
function fondMondeArrive(){const m=FOND.map;if(!m.getLayer("m-terre"))m.addLayer({id:"m-terre",type:"background",paint:{"background-color":fondCouleurs().terre}},"m-eau");
  FOND.monde=2;$("mapbox").classList.add("monde");fondCredit();fondDecoupe()}
/* Sans le monde, le fond s'arrête au bord de la zone et la carte dessinée prend le relais : on découpe
   l'un et l'autre au même rectangle, pour ne jamais voir deux côtes superposées. */
function fondDecoupe(){const d=$("fond");if(!d||!FOND.map||!S.vb||FOND.attente)return;
  if(FOND.monde===2){d.style.clipPath="";$("landG").removeAttribute("clip-path");return}
  const z=zoneRect(zoneVoyage().bbox),[W]=size(),k=S.vb.w/W,x=(z.x-S.vb.x)/k,y=(z.y-S.vb.y)/k,w=z.w/k,h=z.h/k,px=n=>n.toFixed(1)+"px";
  d.style.clipPath="polygon("+[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(p=>px(p[0])+" "+px(p[1])).join(",")+")";
  let c=$("horsZone");if(!c){svg.insertAdjacentHTML("afterbegin",'<defs><clipPath id="horsZone"><path clip-rule="evenodd"/></clipPath></defs>');c=$("horsZone")}
  c.firstChild.setAttribute("d","M-9999 -9999H9999V9999H-9999ZM"+z.x+" "+z.y+"h"+z.w+"v"+z.h+"h"+-z.w+"Z");
  $("landG").setAttribute("clip-path","url(#horsZone)")}
/* à chaque vue de la carte (setV) */
function fondSuit(){const m=FOND.map;if(!m||!S.vb)return;
  const t=size().join();if(t!==FOND.taille){FOND.taille=t;m.resize()}
  m.jumpTo(fondVue());
  const[W,H]=size();fondMonde(navigator.onLine&&!window.DEMO&&!FOND.gps&&!(Date.now()<FOND.pause)&&horsZone(S.vb,S.vb.w*H/W,zoneVoyage().bbox));fondDecoupe()}

/* ---------- bouton, fenêtre et crédit ---------- */
function fondCredit(){const c=$("osmC");c.hidden=!FOND.map;
  c.innerHTML='<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>'+(FOND.monde===2?' · OpenFreeMap © OpenMapTiles':'')}
/* Le crédit de la carte détaillée se tient tout en bas à droite, sous les fiches ; sur grand écran elles sont
   à côté, il va donc dans le coin de la carte (#470) */
{const large=matchMedia("(min-width:900px)"),poser=()=>$(large.matches?"mapbox":"dock").append($("osmC"));large.addEventListener("change",poser);poser()}
/* la zone, dessinée sur la carte de l'appli */
function fondApercu(){const zone=zoneVoyage(),z=zoneRect(zone.bbox),m=z.w*.25,v=[z.x-m,z.y-m,z.w+2*m,z.h+2*m];
  return'<svg class="fzone" viewBox="'+v.join(" ")+'" role="img" aria-label="'+esc("Zone téléchargée : "+zone.nom)+'">'+$("landG").innerHTML+'<rect x="'+z.x+'" y="'+z.y+'" width="'+z.w+'" height="'+z.h+'"/></svg>'}
function fondDessine(){const b=$("fondB"),l=$("fondL");if(!b)return;
  if(window.DEMO){b.hidden=true;fondCredit();return} /* rien à télécharger ni à gérer */const ok=fondPossible(),pret=!!FOND.marque,maj=pret&&!fondAJour();
  b.hidden=!ok||pret&&!maj&&!FOND.encours;b.textContent=FOND.encours?"⬇ "+Math.floor(100*FOND.fait/FOND.total)+" %":maj?"↻ Hors ligne":"⬇ Hors ligne"; /* « Carte » est déjà le bouton de la vue (#254) ; court : « Mettre à jour » couvrait « recadrer » */
  if(l){l.hidden=!ok;l.textContent=maj?"Carte détaillée : à mettre à jour":pret?"Carte détaillée ✓ : gérer":FOND.encours?"Carte détaillée : en cours…":"Carte détaillée : télécharger"}
  fondCredit();if($("fondM").classList.contains("on"))fondFenetre()}
function fondFenetre(){const pret=!!FOND.marque,maj=pret&&!fondAJour(),total=fondVoulu().reduce((s,f)=>s+f[1],0);
  $("fondD").innerHTML='<h2>Carte détaillée</h2><p><b>'+esc(zoneVoyage().nom)+'</b> : la zone encadrée. Côtes, villages et rues, même sans réseau. '+(pret&&!maj?"Elle est sur ce téléphone.":poids(total)+" à télécharger.")+'</p>'+fondApercu()+
    (FOND.encours?'<progress id="fondP" max="'+FOND.total+'" value="'+FOND.fait+'"></progress><p id="fondT">'+esc(poids(FOND.fait)+" sur "+poids(FOND.total))+'</p>':'')+
    (FOND.erreur?'<p class="alr" role="alert">'+esc(FOND.erreur)+'</p>':'')+
    '<p class="fpet">Carte de tous les jours, sans profondeurs ni balisage : elle ne sert pas à naviguer. En ligne, dézoomer hors de la zone demande le reste de la carte à OpenFreeMap, sans rien garder.</p>'+
    (!FOND.encours&&(!pret||maj)?'<button class="btn" data-fond="dl">⬇ '+(maj?"Mettre à jour":"Télécharger")+' ('+poids(total)+')</button>':'')+
    (!FOND.encours&&(pret||FOND.erreur)?'<button class="btn d" data-fond="rm">Retirer de ce téléphone</button>':'')+
    '<button class="btn s" data-fond="x">'+(FOND.encours?"Fermer (le téléchargement continue)":"Fermer")+'</button>'}
function fondAvance(){const p=$("fondP");if(p){p.value=FOND.fait;$("fondT").textContent=poids(FOND.fait)+" sur "+poids(FOND.total)}$("fondB").textContent="⬇ "+Math.floor(100*FOND.fait/FOND.total)+" %"}
function fondOuvrir(){$("legend").classList.remove("on");$("legB").setAttribute("aria-expanded",false);FOND.erreur=FOND.encours?"":FOND.erreur;$("fondM").classList.add("on");fondFenetre()}
if(fondPossible()){
  /* thème changé : le fond reprend les nouvelles couleurs */
  const teinte=()=>{const m=FOND.map;if(!m)return;fondMonde(false);FOND.style=false;
    m.once("style.load",()=>{FOND.style=true;fondSuit()});m.setStyle(fondStyle(),{diff:false})};
  new MutationObserver(teinte).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change",teinte);
}
if(fondPossible()&&window.DEMO){
  /* démo : la carte détaillée s'affiche seule, sans bouton, et suit la carte dessinée */
  APRES_VUE.push(fondSuit);FOND.marque=fondVoulu();fondDessine();if(navigator.onLine)requestAnimationFrame(fondAllumer);
  addEventListener("offline",()=>{fondEteindre();FOND.libs=null;fondDessine()});addEventListener("online",fondAllumer);
}else if(fondPossible()){
  $("legend").insertAdjacentHTML("afterbegin",'<button type="button" id="fondL" class="btn s sm"></button>');
  /* sur téléphone les boutons de gauche n'ont plus de place : le bouton passe sur la ligne de « Réduire » */
  const etroit=matchMedia("(max-width:899px)"),mtr=$("fondB").parentNode,
    poser=()=>etroit.matches?$("gripRow").insertBefore($("fondB"),$("grip")):mtr.appendChild($("fondB"));
  etroit.addEventListener("change",poser);poser();
  $("fondB").onclick=$("fondL").onclick=e=>{e.stopPropagation();fondOuvrir()};
  $("fondD").addEventListener("click",e=>{const a=e.target.closest("[data-fond]");if(!a)return;
    if(a.dataset.fond==="dl")fondTelecharger();else if(a.dataset.fond==="rm"){if(confirm("Retirer la carte détaillée de ce téléphone ?"))fondRetirer()}else $("fondM").classList.remove("on")});
  APRES_VUE.push(fondSuit);
  /* un geste sur la carte rend la vue à la personne : le reste du monde peut de nouveau être demandé */
  const geste=()=>{FOND.gps=false};["pointerdown","wheel","dblclick"].forEach(t=>svg.addEventListener(t,geste,{capture:true,passive:true}));
  ["zIn","zOut","zFit"].forEach(id=>$(id).addEventListener("click",geste,true));
  ["online","offline"].forEach(t=>addEventListener(t,()=>{fondBornes();if(!S.vb)return;const[W,H]=size();
    if(t==="offline"&&FOND.map&&horsZone(S.vb,S.vb.w*H/W,zoneVoyage().bbox))goV(curView());else setV(S.vb)}));
  fondLire().then(m=>{FOND.marque=m;fondDessine();if(m)requestAnimationFrame(fondAllumer)})}

/* ---------- voyage hors des zones préparées : la carte du monde, en ligne (#640) ----------
   Un voyage ailleurs n'a pas de carte à télécharger, et son dessin est trop grossier pour poser une épingle.
   Avec du réseau, OpenFreeMap est demandé pour la région affichée, carte à l'écran seulement (ni accueil, ni
   liste, ni panneau par-dessus). Après un cadrage sur « Ma position » (il apprendrait où l'on est), rien n'est
   demandé tant qu'on n'a pas touché la carte. Rien n'est gardé : sans réseau, ou au moindre raté, même après
   l'affichage (carreaux refusés ou muets : la mer aurait la couleur de la terre), la carte dessinée reprend.
   window.CADRE_CARTE : posé par tot/choix.js pour un voyage hors zone (et par la démo, qui a sa zone). */
const fondPartout=()=>!!window.CADRE_CARTE&&!window.DEMO&&!zoneVoyage()&&FOND_3D;
/* la carte est-elle à l'écran ? Regardé pour de vrai, au tiers de sa hauteur (les fiches couvrent le bas) :
   l'accueil, la liste ou un panneau peuvent la recouvrir sans la réduire. */
const fondVisible=()=>{const r=svg.getBoundingClientRect();return r.width>1&&$("mapbox").contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/3))};
/* couleurs de la carte dessinée ; sans aucune côte dessinée (hors d'Europe), on en pose une vide pour les lire */
function fondPartoutCouleurs(){if(document.querySelector("#landG .landp"))return fondCouleurs();
  $("landG").innerHTML='<path class="landp"/>';const C=fondCouleurs();$("landG").innerHTML="";return C}
function fondPartoutStyle(){const C=fondPartoutCouleurs(),F=["Noto-Sans-Medium"],nom=["coalesce",["get","name:fr"],["get","name:latin"],["get","name"]];
  const txt=(id,couche,filter,size,color,minzoom,plus)=>({id,type:"symbol",source:"m","source-layer":couche,filter,minzoom,layout:{"text-field":nom,"text-font":F,"text-size":size,"text-max-width":7,...plus},paint:{"text-color":color,"text-halo-color":C.halo,"text-halo-width":1.3}});
  const trait=(id,sortes,largeur,minzoom)=>({id,type:"line",source:"m","source-layer":"transportation",minzoom,filter:["in",["get","class"],["literal",sortes]],paint:{"line-color":C.route,"line-width":largeur}});
  return{version:8,glyphs:new URL("cartes/polices/",location.href).href+"{fontstack}/{range}.pbf",sources:{m:{type:"vector",url:FOND_MONDE}},layers:[
    {id:"terre",type:"background",paint:{"background-color":C.terre}},
    {id:"sable",type:"fill",source:"m","source-layer":"landcover",filter:["==",["get","class"],"sand"],paint:{"fill-color":C.sable}},
    {id:"eau",type:"fill",source:"m","source-layer":"water",paint:{"fill-color":C.mer,"fill-outline-color":C.cote}},
    /* jetées et quais : ce qu'on cherche pour poser une épingle dans un port */
    trait("jetee",["pier"],["interpolate",["linear"],["zoom"],12,1,16,5],11),
    trait("route",["motorway","trunk","primary","secondary","tertiary"],["interpolate",["linear"],["zoom"],9,.6,14,3],8),
    trait("rue",["minor","service","path","track"],1,12),
    txt("baie","water_name",["==",["geometry-type"],"Point"],11,C.eau,10),
    txt("ville","place",["in",["get","class"],["literal",["country","city","town","village","island"]]],["interpolate",["linear"],["zoom"],4,11,14,14],C.nom,0),
    txt("quartier","place",["in",["get","class"],["literal",["suburb","hamlet","islet"]]],11,C.nom,11),
    txt("port","poi",["in",["get","class"],["literal",["harbor","marina"]]],10.5,C.nom,11)]}}
/* retirer la carte du monde : fondDessine enlève aussi le crédit */
const fondPartoutOte=()=>{fondEteindre();fondDessine()};
function fondPartoutCredit(){$("mapbox").classList.add("vrai","monde");FOND.monde=2;fondCredit()}
async function fondPartoutAllumer(){
  const voulu=()=>!FOND.map&&navigator.onLine&&!FOND.gps&&!(Date.now()<FOND.pause)&&!!S.vb&&fondVisible();
  if(FOND.demande||!voulu())return;
  FOND.demande=true;
  try{if(!(await vyMapLibre()))throw new Error("bibliothèque absente");
    if(!voulu())return;
    let d=$("fond");if(!d){d=document.createElement("div");d.id="fond";d.setAttribute("aria-hidden","true");$("mapbox").insertBefore(d,svg)}
    const m=FOND.map=new maplibregl.Map({container:d,style:fondPartoutStyle(),...fondVue(),interactive:false,attributionControl:false,fadeDuration:0,maxZoom:18});
    FOND.taille=size().join();let pret=false,rate=false;
    /* muet ou en panne avant d'être affiché : on le retire, une minute de répit, le dessin reste */
    const abandon=()=>{if(FOND.map!==m)return;FOND.pause=Date.now()+60000;fondPartoutOte();setTimeout(fondPartoutSuit,61000)};
    FOND.abandon=abandon;
    const garde=setTimeout(()=>{if(!pret)abandon()},15000);
    /* seules les erreurs de la source comptent : une plage de lettres absente (nom en cyrillique) ne retire pas la carte */
    m.on("error",e=>{if(e&&e.sourceId==="m"){if(pret)abandon();else rate=true}if(window.DBG)DBG.log("carte du monde",String(e&&e.error&&e.error.message))});
    m.on("load",()=>{clearTimeout(garde);if(FOND.map!==m)return;
      /* un carreau manqué au premier affichage : de la terre à la place de la mer, jamais */
      if(rate)return abandon();
      pret=true;fondPartoutCredit()});
    m.on("webglcontextlost",abandon);
    fondBornes();setV(S.vb)}
  catch(e){FOND.pause=Date.now()+60000;if(window.DBG)DBG.log("carte du monde : affichage impossible",String(e&&e.message||e));fondPartoutOte()}
  finally{FOND.demande=false}}
/* à chaque vue de la carte (setV) */
function fondPartoutSuit(){const m=FOND.map;
  if(!m){fondPartoutAllumer();return}
  if(FOND.gps){fondPartoutOte();return}
  const t=size().join();if(t!==FOND.taille){FOND.taille=t;m.resize()}
  m.jumpTo(fondVue());
  /* un service muet ne dit rien : des carreaux toujours absents après 10 s valent une panne */
  clearTimeout(FOND.muet);FOND.muet=setTimeout(()=>{if(FOND.map===m&&FOND.monde===2&&!m.areTilesLoaded())FOND.abandon()},10000)}
if(fondPartout()){
  APRES_VUE.push(fondPartoutSuit);
  const geste=()=>{if(FOND.gps){FOND.gps=false;requestAnimationFrame(fondPartoutSuit)}};["pointerdown","wheel","dblclick"].forEach(t=>svg.addEventListener(t,geste,{capture:true,passive:true}));
  ["zIn","zOut","zFit"].forEach(id=>$(id).addEventListener("click",geste,true));
  addEventListener("online",()=>{FOND.pause=0;fondBornes();fondPartoutSuit()});
  addEventListener("offline",()=>{if(FOND.map)fondPartoutOte()});
  /* la carte apparaît (accueil fermé, liste quittée, écran tourné) sans que la vue change */
  new ResizeObserver(()=>{if(S.vb)fondPartoutSuit()}).observe($("mapbox"));
  /* ce qui la couvrait se ferme (accueil, liste, panneau, fenêtre) : toute classe changée dans la page */
  let revu=0;new MutationObserver(()=>{if(!FOND.map&&!revu)revu=requestAnimationFrame(()=>{revu=0;fondPartoutSuit()})}).observe(document.body,{subtree:true,attributes:true,attributeFilter:["class"]});
  /* thème changé : le fond est refait avec les nouvelles couleurs */
  const teinte=()=>{if(FOND.map&&FOND.monde===2)FOND.map.setStyle(fondPartoutStyle(),{diff:false})};
  new MutationObserver(teinte).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change",teinte);
}
