//~ Carte d'un voyage passé (3.0, ticket 398) : le dessin simple (toujours, sans réseau), et le fond détaillé par-dessous quand il y a du réseau.
/* Le dessin simple se fait avec les côtes d'Europe déjà dans la page (EUROPE) : une seule carte large pour tous
   les voyages. Aucun fichier ni cadre par voyage dans le site : leur liste trahirait les destinations.
   Avec du réseau, un fond détaillé (MapLibre, publié avec le site et vérifié par son empreinte ; tuiles
   OpenFreeMap) remplace le dessin. Ce service reçoit les carreaux de la région regardée (avec l'adresse
   réseau du téléphone, comme tout site), jamais le voyage, ses étapes ni qui regarde. Au moindre raté, le
   dessin simple reste.
   Traits : voile en trait plein ; autres moyens en tirets ; trajet sans tracé enregistré en pointillé
   (ligne droite, « estimé ») ; après un jour inconnu, pas de trait. */
const VYC={map:null,tour:0,etat:"",cle:"",vue:null};
/* projection simple (plate, resserrée selon la latitude du milieu) dans un cadre [sud, ouest, nord, est] */
function vyProj(cadre,W,H){const[s,w,n,e]=cadre,k=Math.cos((s+n)/2*Math.PI/180),ech=Math.min(W/((e-w)*k),H/(n-s)),cx=(w+e)/2,cy=(s+n)/2;
  return(la,lo)=>[W/2+(lo-cx)*k*ech,H/2-(la-cy)*ech]}
/* o : {cadre, points:[{a,o,n,i,nom,on}], traits:[{sorte,pts}], action, label}. Les points sont des boutons. */
function vySvg(o){const W=360,H=o.h||300,P=vyProj(o.cadre,W,H),f=p=>P(p[0],p[1]).map(x=>x.toFixed(1)).join(",");
  let h='<svg class="vymap" viewBox="0 0 '+W+' '+H+'" role="group" aria-label="'+esc(o.label)+'"><rect width="'+W+'" height="'+H+'" class="vymer"/>';
  for(const r of EUROPE)h+='<polygon class="vyterre" points="'+r.map(f).join(" ")+'"/>';
  for(const t of o.traits)h+='<polyline class="vyt vyt-'+t.sorte+(t.vent?t.niv?" vytv"+(t.niv-1):" vytn":"")+'" points="'+t.pts.map(f).join(" ")+'"/>';
  /* les flèches du vent, à mi-chemin du trait : elles pointent où va le vent, la queue du côté d'où il vient */
  for(const t of o.traits){if(typeof t.cap!=="number")continue;const Q=t.pts.map(p=>P(p[0],p[1])),L=Q.slice(1).map((q,i)=>Math.hypot(q[0]-Q[i][0],q[1]-Q[i][1]));
    let r=L.reduce((a,b)=>a+b,0)/2,i=0;while(i<L.length-1&&r>L[i])r-=L[i++];const k=L[i]?r/L[i]:0,x=Q[i][0]+(Q[i+1][0]-Q[i][0])*k,y=Q[i][1]+(Q[i+1][1]-Q[i][1])*k;
    h+='<path class="vyfl vytv'+(t.niv-1)+'" transform="translate('+x.toFixed(1)+' '+y.toFixed(1)+') rotate('+t.cap+')" d="M-2.5-10H2.5V1H8L0 11-8 1H-2.5Z"/>'}
  for(const p of o.points){const[x,y]=P(p.a,p.o);
    h+='<g class="vypt'+(p.on?" on":"")+'" data-vy="'+o.action+'" data-id="'+p.i+'" role="button" tabindex="0" aria-label="'+esc(p.nom)+'"><circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="20" class="vyzone"/><circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+(p.n?10:7)+'"/>'+
      (p.n?'<text x="'+x.toFixed(1)+'" y="'+(y+4).toFixed(1)+'" text-anchor="middle">'+esc(p.n)+'</text>':"")+'</g>'}
  return h+'</svg>'}
function vyCarteModele(){const v=VYE.v,f=v.fiche;return voyCarte(v.jours,v.lieux,voyDates(f.debut,f.fin),v.photos)}
function vyLegende(K){const S=k=>K.traits.some(t=>t.sorte===k),L=[];
  if(S("voile"))L.push('<span><i class="vyl vyl-voile"></i>à la voile</span>');
  if(S("autre"))L.push('<span><i class="vyl vyl-autre"></i>ferry, taxi, à pied…</span>');
  if(S("estime"))L.push('<span><i class="vyl vyl-estime"></i>trajet estimé, en ligne droite</span>');
  return'<p class="vyleg">'+L.join("")+'</p>'}
function vyCarteHtml(){const v=VYE.v;if(!v)return"";const K=vyCarteModele(),f=v.fiche,c=VYE.choix===null?null:K.reperes[VYE.choix];
  let h='<h2 class="vych">'+esc(f.titre)+'</h2><p class="vyres">'+esc(voyMillesTexte({mn:f.mn||0,connu:f.mnSur!==false}))+'</p>';
  if(!K.reperes.length)return h+'<div class="empty">Aucune étape de ce voyage n\'a de position connue.</div>'+vyEtapesListe(K);
  const cadre=voyCadre(K.reperes.map(r=>[r.a,r.o]).concat(...K.traits.map(t=>t.pts)),.15);
  h+='<div class="vycarte" id="vyCarte"><div id="vyFond" aria-hidden="true"></div>'+vySvg({cadre,points:K.reperes.map((r,i)=>({a:r.a,o:r.o,n:String(r.n),i,nom:r.n+". "+r.nom,on:i===VYE.choix})),traits:K.traits,action:"repere",label:"Carte du voyage"})+'<small class="vycred" id="vyCred"></small></div>'+
    vyLegende(K)+'<p class="hint2" id="vyCarteNote">Côtes simplifiées. Le trait s\'interrompt quand un jour est inconnu.</p>';
  /* un lieu où l'on est passé plusieurs jours : on choisit le jour */
  if(c)h+='<div class="vygr" role="status"><b>'+esc(c.n+". "+c.nom)+'</b>'+c.jours.map(d=>'<button class="btn s sm" data-vy="jour" data-id="'+d+'">'+esc(voyJourNom(d))+'</button>').join("")+'</div>';
  return h+vyEtapesListe(K)}
/* les étapes en liste, sous la carte : toujours là, même si la carte ne dit rien (position abîmée, hors du dessin) */
function vyEtapesListe(K){return'<ol class="vyol">'+K.reperes.map(r=>'<li><button class="btn s sm" data-vy="jour" data-id="'+r.jours[0]+'">'+esc(r.nom)+'</button> <small>'+esc(r.jours.map(d=>voyJourNom(d,true)+" "+(+d.slice(8))).join(", "))+'</small></li>').join("")+'</ol>'}
/* toucher une étape : sa journée ; plusieurs jours au même endroit : le choix s'affiche sous la carte */
function vyRepere(i){const K=vyCarteModele(),r=K.reperes[i];if(!r)return;
  if(r.jours.length===1){vyVa({vue:"jour",d:r.jours[0]});return}
  VYE.choix=i;const pos=$("vyP").scrollTop;vyCarteOte();vyDessine();$("vyP").scrollTop=pos}
function vyCarteOte(){VYC.tour++;if(VYC.map){const m=VYC.map;VYC.map=null;
  /* la carte de tous les voyages retrouve sa place et son zoom après un redessin (cle : les mêmes points) */
  if(VYC.cle&&VYC.etat==="ok")try{VYC.vue={cle:VYC.cle,c:m.getCenter(),z:m.getZoom()}}catch(_){/* carte déjà défaite */}
  try{m.remove()}catch(_){/* déjà retirée */}}VYC.etat="";VYC.cle=""}

/* ---------- le fond détaillé, en plus ----------
   Seulement avec du réseau, un affichage 3D qui marche, et la bibliothèque du site reçue entière (taille et
   empreinte vérifiées, comme pour la carte de la croisière). */
async function vyMapLibre(){if(window.maplibregl)return true;
  const f=Object.values(window.CARTES||{}).flat().find(x=>x[0].indexOf("cartes/lib/maplibre-gl")===0);if(!f)return false;
  const r=await fetch(f[0]+"?h="+f[2]);if(!r.ok)return false;const b=await r.blob();
  if(b.size!==f[1]||await fondEmpreinte(await b.arrayBuffer())!==f[2])return false;
  await fondScript(b.slice(0,undefined,"text/javascript"));return!!window.maplibregl}
function vyFondStyle(el){const F=["Noto-Sans-Medium"],
    /* la couleur du thème, clair ou sombre, une fois calculée : le fond de carte ne comprend pas light-dark() */
    v=n=>{const e=el||$("vyFond");e.style.color="var("+n+")";const c=getComputedStyle(e).color;e.style.color="";return c};
  const nom=["coalesce",["get","name:fr"],["get","name:latin"],["get","name"]];
  return{version:8,glyphs:new URL("cartes/polices/",location.href).href+"{fontstack}/{range}.pbf",sources:{m:{type:"vector",url:FOND_MONDE}},layers:[
    {id:"terre",type:"background",paint:{"background-color":v("--land")}},
    {id:"eau",type:"fill",source:"m","source-layer":"water",paint:{"fill-color":v("--sea")}},
    {id:"noms",type:"symbol",source:"m","source-layer":"place",filter:["in",["get","class"],["literal",["country","city","town","village","island"]]],
      layout:{"text-field":nom,"text-font":F,"text-size":12,"text-max-width":7},paint:{"text-color":v("--landtxt"),"text-halo-color":v("--halo"),"text-halo-width":1.3}}]}}
/* monte le fond dans #vyFond, pour la carte d'un voyage et celle de tous : o = {cadre, cle, pret(carte, MapLibre), note}.
   Un redessin a pu remplacer le conteneur : la carte d'avant est d'abord retirée. */
async function vyFondMonte(o){vyCarteOte();const el=$("vyFond"),tour=VYC.tour;
  if(!el||!navigator.onLine||typeof FOND_3D==="undefined"||!FOND_3D)return;
  try{if(!(await vyMapLibre())||tour!==VYC.tour||$("vyFond")!==el)return;
    const c=o.cadre,M=window.maplibregl,vu=o.cle&&VYC.vue&&VYC.vue.cle===o.cle?VYC.vue:null;VYC.cle=o.cle||"";
    const m=VYC.map=new M.Map(Object.assign({container:el,style:vyFondStyle(),attributionControl:false,fadeDuration:0,maxZoom:15,dragRotate:false,pitchWithRotate:false},
      vu?{center:vu.c,zoom:vu.z}:{bounds:[[c[1],c[0]],[c[3],c[2]]]}));
    /* muet ou en panne : on le retire, le dessin simple reste */
    const garde=setTimeout(()=>{if(VYC.map===m&&VYC.etat!=="ok")vyCarteOte()},10000);
    m.on("error",()=>{if(VYC.map===m&&VYC.etat!=="ok"){clearTimeout(garde);vyCarteOte()}});
    m.on("load",()=>{clearTimeout(garde);if(VYC.map!==m)return;o.pret(m,M);
      VYC.etat="ok";$("vyCarte").classList.add("vrai");$("vyCred").textContent="© OpenStreetMap · OpenFreeMap © OpenMapTiles";$("vyCarteNote").textContent=o.note})}
  catch(_){vyCarteOte()}}
function vyCarteApres(){if(!VYE.v)return;const K=vyCarteModele();
  vyFondMonte({cadre:voyCadre(K.reperes.map(r=>[r.a,r.o]).concat(...K.traits.map(t=>t.pts)),.15),
    pret:(m,M)=>{m.addSource("t",{type:"geojson",data:{type:"FeatureCollection",features:K.traits.map(t=>({type:"Feature",properties:{s:t.sorte},geometry:{type:"LineString",coordinates:t.pts.map(p=>[p[1],p[0]])}}))}});
      const trait=(id,s,dash)=>m.addLayer({id,type:"line",source:"t",filter:["==",["get","s"],s],layout:{"line-cap":"round","line-join":"round"},paint:Object.assign({"line-color":s==="voile"?"#ff6a3d":"#0a3b58","line-width":3},dash?{"line-dasharray":dash}:{})});
      trait("voile","voile");trait("autre","autre",[2,2]);trait("estime","estime",[.2,2]);
      K.reperes.forEach((r,i)=>{const b=document.createElement("button");b.className="vymk";b.dataset.vy="repere";b.dataset.id=i;b.textContent=r.n;b.setAttribute("aria-label",r.n+". "+r.nom);new M.Marker({element:b}).setLngLat([r.o,r.a]).addTo(m)})},
    note:"Fond détaillé demandé à OpenFreeMap (il reçoit la région regardée, pas le voyage). Le trait s'interrompt quand un jour est inconnu."})}
