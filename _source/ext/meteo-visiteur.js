//~ Liens Navily et météo, météo, mode visiteur, aperçu du skipper, annonces, résas.
/* =====================================================================
   Navily, météo, mode visiteur, annonces, résas, recherche d'idées
   ===================================================================== */
/*@inclure donnees/navily.js*/
const windy=(la,lo)=>"https://www.windy.com/"+la.toFixed(3)+"/"+lo.toFixed(3)+"?"+la.toFixed(3)+","+lo.toFixed(3)+",11";
/*@inclure donnees/meteoconsult.js*/
function mcons(la,lo){const m=MCONS.slice().sort((a,b)=>hav([la,lo],[a[1],a[2]])-hav([la,lo],[b[1],b[2]]))[0];return hav([la,lo],[m[1],m[2]])<=5.5?m:null}
function navilyUrl(o){if(o.navily&&/^https:\/\//.test(o.navily))return o.navily;const p=NAVILY[o.id];return p?"https://www.navily.com/fr/"+p:null}
/* Voir le lieu dans Google Maps : sa fiche s'il est dans la liste vérifiée, sinon le point (gmapsLien). Jamais la position du téléphone.
   Hors ligne, le lien ne mènerait nulle part : on le dit à la place (#102). */
/*@inclure donnees/gmaps.js*/
function mapsBtn(o){const l=gmapsLien(o,GMAPS);return navigator.onLine===false?'<span class="gml" data-gm="'+esc(o.id)+'">Google Maps : il faut du réseau</span>':
  '<a class="btn s sm gml" data-gm="'+esc(o.id)+'" href="'+esc(l.url)+'" target="_blank" rel="noopener">📍 '+(l.fiche?'Fiche Google Maps':'Voir dans Google Maps')+' ↗</a>'}
["online","offline"].forEach(t=>addEventListener(t,()=>document.querySelectorAll(".gml").forEach(e=>{const o=BY[e.dataset.gm];if(o)e.outerHTML=mapsBtn(o)})));
function navBtns(o){if(isAct(o))return'<div class="extl">'+mapsBtn(o)+'</div>';const u=navilyUrl(o);
  return'<div class="extl">'+(u?'<a class="btn s sm" href="'+esc(u)+'" target="_blank" rel="noopener">⚓ Fiche Navily ↗</a>':'<a class="btn s sm" href="'+NAVILY_REG+'" target="_blank" rel="noopener">⚓ Chercher dans Navily ↗</a>')+
  (mcons(o.la,o.lo)?'<a class="btn s sm" href="'+mcons(o.la,o.lo)[3]+'" target="_blank" rel="noopener">🌊 Météo Consult · '+esc(mcons(o.la,o.lo)[0])+' ↗</a>':'')+'<a class="btn s sm" href="'+windy(o.la,o.lo)+'" target="_blank" rel="noopener">🌬️ Windy ↗</a><button class="btn s sm" data-meteo="'+esc(o.id)+'">⛅ Météo</button>'+mapsBtn(o)+'</div>'}
document.addEventListener("click",e=>{const b=e.target.closest("[data-meteo]");if(!b)return;e.preventDefault();MET.at=b.dataset.meteo;closeSheet();openInfo("meteo")});

/* ---------- météo skipper (Open-Meteo) ---------- */
const MET={at:null,cache:{},busy:false};
const DIRS=["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSO","SO","OSO","O","ONO","NO","NNO"];
const dirTxt=d=>d==null?"–":DIRS[Math.round(d/22.5)%16];
const BFT=[1,4,7,11,17,22,28,34,41,48,56,64];
const bft=kn=>{let i=0;while(i<BFT.length&&kn>=BFT[i])i++;return i};
const bftCol=b=>["#9fd8e8","#9fd8e8","#7cc9a4","#5bbf6a","#b7cf3b","#f2c12e","#f28c28","#e4572e","#c62f4b","#9b2c8f","#6b2a8f","#4a1d6e","#2b0f45"][b];
const WMO=c=>c==null?"":c<=1?"☀️":c<=2?"🌤️":c===3?"☁️":c<=48?"🌫️":c<=67?"🌧️":c<=77?"🌨️":c<=82?"🌦️":"⛈️";
const metSpots=()=>mtMenu(DAYS,BY,NAV_T);
const metAvant=()=>mtAvantVoyage(mtIci(Date.now(),VOYAGE.fuseau).date,dateDuJour(joursVoyage()[0]));
function defMetSpot(){const t=PHASE()==="trip"&&todayDay();const d=t&&DAY[t];if(d&&d.night&&BY[d.night])return d.night;
  /* d'office un mouillage de nuit, un port ou la base plutôt qu'un bain */
  const L=metSpots();return BY.abelike?"abelike":(L.find(s=>BY[s[0]].type!=="bain")||L[0]||[""])[0]} /* un autre voyage (la démo à Naples, #345) n'a pas ce mouillage */
/* Prévision gardée sur le téléphone : {t:reçue le,p:position,a,m}. Une escale déplacée ne
   reprend pas la prévision de son ancien endroit. */
const metPos=o=>o.la.toFixed(3)+","+o.lo.toFixed(3);
function metStored(o){try{const c=JSON.parse(LS.get("ion27:met:"+o.id));return c&&c.p===metPos(o)&&c.t>0&&metOk(c.a)?c:null}catch(_){return null}}
/* Fraîche de moins de 30 min (2 min s'il y manque la mer) : telle quelle. Sinon on redemande (8 s au plus) ; sans réponse,
   la copie gardée, avec sa vraie date. maxAge sert au préchargement. */
/* une demande en route pour ce lieu sert aussi à ceux qui la redemandent (#213) */
const METV=new Map();
function getMet(o,maxAge){const k=o.id+"|"+metPos(o);if(!METV.has(k))METV.set(k,metAsk(o,maxAge).finally(()=>METV.delete(k)));return METV.get(k)}
async function metAsk(o,maxAge){const c=metStored(o);if(metFresh(c,Date.now(),maxAge||30*60e3))return c;
  const q="latitude="+o.la.toFixed(3)+"&longitude="+o.lo.toFixed(3)+"&timezone="+encodeURIComponent(VOYAGE.fuseau)+"&forecast_days=7";
  const ask=u=>{const a=new AbortController();setTimeout(()=>a.abort(),8000);return fetch(u,{signal:a.signal}).then(r=>r.ok?r.json():Promise.reject(new Error("météo "+r.status)))};
  try{const [a,m]=await Promise.all([
      ask("https://api.open-meteo.com/v1/forecast?"+q+"&hourly=temperature_2m,weather_code,precipitation_probability,wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=kn"),
      emportMer(q,ask).catch(()=>null)]);
    if(!metOk(a))throw new Error("météo vide");
    const res={t:Date.now(),p:metPos(o),a,m}; /* jamais la mer d'avant sous une date neuve : sans réponse, pas de vagues */LS.set("ion27:met:"+o.id,JSON.stringify(res));return res}
  catch(e){if(c)return{...c,offline:1};throw e}}
/* Pendant la croisière, avec du réseau : garder la météo des nuits à venir, une escale après l'autre. */
let metPT=0;
function metPrefetch(){clearTimeout(metPT);if(VIS||PHASE()!=="trip")return;
  metPT=setTimeout(async()=>{const k=todayDay(),i=DAYS.findIndex(d=>d.id===k);if(i<0||navigator.onLine===false)return;
    for(const id of Array.from(new Set(DAYS.slice(i).map(d=>d.night).filter(Boolean)))){const o=BY[id],c=o&&metStored(o);
      /* la mer manque : la page Météo insiste toutes les 2 min, pas le préchargement (données, batterie) */
      if(o&&!(c&&Date.now()-c.t<30*60e3))await getMet(o,3*36e5).catch(()=>{})}},3000)}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")metPrefetch()});
addEventListener("online",metPrefetch);
function renderMeteo(){const P=$("meteoP");if(!P)return;
  if(!MET.at||!BY[MET.at])MET.at=defMetSpot();const o=BY[MET.at];
  const spots=metSpots();if(!spots.some(s=>s[0]===MET.at))spots.unshift([MET.at,o.short]);
  const V=VOYAGE.vent||{}; /* phrases du voyage (#113) */
  let h='<h2>Météo skipper</h2><p>Vent, rafales et mer pour les 7 prochains jours, au mouillage choisi. Données Open-Meteo (modèles ECMWF, ICON…), à recouper avant de partir.</p>';
  if(metAvant())h+='<div class="note">On est loin du départ : ce sont les prévisions <b>d\'aujourd\'hui</b>, pour prendre la main. Le vrai suivi commence une semaine avant.'+(V.avant?' '+esc(V.avant):'')+'</div>';
  else if(V.pendant)h+='<p class="hint2">'+esc(V.pendant)+'</p>';
  h+='<label class="metsel">Où<select id="metSel">'+spots.map(s=>'<option value="'+s[0]+'"'+(s[0]===MET.at?" selected":"")+'>'+esc(s[1])+'</option>').join("")+'</select></label>';
  h+='<div id="metB"><p class="hint2">Chargement…</p></div>';
  const mc=mcons(o.la,o.lo);h+='<h3>Pour recouper</h3><div class="extl">'+(mc?'<a class="btn sm" href="'+mc[3]+'" target="_blank" rel="noopener">🌊 Météo Consult · '+esc(mc[0])+' ↗</a>':'<a class="btn sm" href="'+windy(o.la,o.lo)+'" target="_blank" rel="noopener">🌬️ Windy ici ↗</a>')+'<a class="btn s sm" href="'+MC_LARGE+'" target="_blank" rel="noopener">Météo Consult large ↗</a><a class="btn s sm" href="'+MC_MAP+'" target="_blank" rel="noopener">Carte Météo Consult ↗</a><a class="btn s sm" href="'+windy(o.la,o.lo)+'" target="_blank" rel="noopener">Windy ↗</a><a class="btn s sm" href="https://poseidon.hcmr.gr/" target="_blank" rel="noopener">Poseidon (HCMR) ↗</a><a class="btn s sm" href="https://www.meteo.gr/" target="_blank" rel="noopener">meteo.gr ↗</a></div>';
  h+='<h3>Lire le tableau</h3><ul class="bl"><li><b>Vent</b> en nœuds, avec la direction d\'où il vient. La couleur suit l\'échelle de Beaufort : vert jusqu\'à force 4, orange à partir de 6.</li><li><b>Rafales</b> : au-delà de 25 nœuds, on prend un ris et on choisit un mouillage abrité.</li><li><b>Mer</b> : hauteur des vagues en mètres.'+(V.mer?' '+esc(V.mer):'')+'</li></ul>';
  P.innerHTML=h;
  const c=metStored(o);if(c)drawMet(c,true);
  getMet(o).then(r=>{if(MET.at===o.id)drawMet(r)}).catch(e=>{console.warn("meteo",e);const b=$("metB");if(b&&!c)b.innerHTML='<div class="note">Prévisions indisponibles pour l\'instant. Il faut du réseau.</div>'})}
function drawMet(r,stale){const b=$("metB");if(!b||!r||!r.a||!r.a.hourly)return;const H=r.a.hourly,M=seaOk(r.m)?r.m.hourly:null,mi={};
  if(M)M.time.forEach((t,i)=>mi[t]=i);
  const cour=mtCourants(r.m); /* vide si la réponse n'en donne pas : rien d'affiché, jamais 0 */
  const days={};H.time.forEach((t,i)=>{const d=t.slice(0,10),hr=+t.slice(11,13);(days[d]=days[d]||[]).push(i)});
  const fmtD=d=>new Date(d+"T12:00").toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"});
  const age=metAge(r.t,Date.now());
  let h='<p class="hint2 metage">Prévision '+esc(age.text)+(r.offline?(navigator.onLine===false?" · hors ligne":" · pas pu la rafraîchir"):stale&&Date.now()-r.t>30*60e3?" · mise à jour en cours…":"")+'</p>'+
    (M||(stale&&navigator.onLine!==false)?'':'<p class="shw" id="metSea">🌊 Données de mer absentes : '+(navigator.onLine===false?'elles seront redemandées dès que le réseau revient.':'nouvel essai dans 2 minutes.')+'</p>')+
    (age.old?'<p class="shw">⚠️ Cette prévision a plus de 24 h : à ne pas suivre sans la rafraîchir.</p>':'')+
    '<p class="hint2">'+EMP_SOURCE+(cour.size?" "+EMP_SOURCE_COURANT:"")+'</p>';
  Object.keys(days).forEach(d=>{const ix=days[d];
    const vus=ix.filter(i=>typeof H.wind_speed_10m[i]==="number"); /* sans valeur : rien, jamais « 0 nœud » */
    const mx=Math.max(...vus.map(i=>H.wind_speed_10m[i])),gx=Math.max(...vus.map(i=>H.wind_gusts_10m[i]||0));
    const vg=M?ix.map(i=>{const j=mi[H.time[i]];return j!=null?M.wave_height[j]:null}).filter(x=>x!=null):[],wv=vg.length?Math.max(...vg):null;
    /* d'où vient la plus haute houle du jour (#692) */
    const wi=wv===null?null:ix.map(i=>mi[H.time[i]]).find(j=>j!=null&&M.wave_height[j]===wv),wd=wi!=null&&M.wave_direction?M.wave_direction[wi]:null;
    const sst=M?ix.map(i=>{const j=mi[H.time[i]];return j!=null?M.sea_surface_temperature[j]:null}).filter(x=>x!=null):[];
    h+='<div class="metd"><div class="metdh"><b>'+esc(fmtD(d))+'</b><span>'+(vus.length?'Vent max '+Math.round(mx)+' nds · rafales '+Math.round(gx):'Vent non prévu')+(wv!=null?' · mer '+wv.toFixed(1)+' m'+(typeof wd==="number"?' '+mtDirMots(wd):''):M?' · mer non prévue':'')+(sst.length?' · eau '+Math.round(sst[0])+' °C':'')+'</span></div><div class="metr">';
    vus.filter(i=>{const hr=+H.time[i].slice(11,13);return hr>=6&&hr<=21&&hr%3===0}).forEach(i=>{const kn=H.wind_speed_10m[i],g=H.wind_gusts_10m[i],dir=H.wind_direction_10m[i],bf=bft(kn||0),j=mi[H.time[i]],w=M&&j!=null?M.wave_height[j]:null;
      h+='<div class="meth"><time>'+H.time[i].slice(11,13)+' h</time><span class="wx">'+WMO(H.weather_code[i])+'</span><span class="wd" style="background:'+bftCol(bf)+'"><i style="transform:rotate('+((dir||0)+180)+'deg)">↑</i>'+Math.round(kn||0)+'</span><small>'+dirTxt(dir)+' · '+Math.round(g||0)+'</small>'+(w!=null?'<small>🌊 '+w.toFixed(1)+' m'+(M.wave_direction&&typeof M.wave_direction[j]==="number"?' '+dirTxt(M.wave_direction[j]):'')+'</small>':'')+(cour.has(H.time[i])?'<small>↝ '+esc(emportKn({kn:cour.get(H.time[i])[0],dir:cour.get(H.time[i])[1]}))+'</small>':'')+'<small>'+Math.round(H.temperature_2m[i])+'°'+(H.precipitation_probability[i]>30?' · 💧'+H.precipitation_probability[i]+'%':'')+'</small></div>'});
    h+='</div></div>'});
  b.innerHTML=h;
  clearTimeout(metRT);if(!M&&!stale)metRT=setTimeout(metAgain,2*60e3+1000)}
/* mer absente ou prévision vieillie, page météo sous les yeux : on redemande au retour du réseau (#170) */
let metRT=0;
const metShown=()=>$("infoP").classList.contains("on")&&!!$("metB")&&$("metB").getClientRects().length>0;
function metAgain(){const o=BY[MET.at];if(o&&metShown()&&navigator.onLine!==false&&!metFresh(metStored(o),Date.now(),30*60e3))getMet(o).then(r=>{if(MET.at===o.id)drawMet(r)}).catch(()=>{})}
/* réseau revenu : le message change tout de suite, même si la demande attend les 2 minutes */
addEventListener("online",()=>{const c=metShown()&&BY[MET.at]&&metStored(BY[MET.at]);if(c&&!seaOk(c.m))drawMet(c);metAgain()});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")metAgain()});
document.addEventListener("change",e=>{if(e.target.id==="metSel"){usage("meteo");MET.at=e.target.value;renderMeteo()}});
APRES_ONGLET.push(t=>{if(t==="meteo")renderMeteo()});

/* ---------- mode visiteur ---------- */
let PUBV=null,pT=0;
const visLink=v=>location.origin+location.pathname+coFin("x",v);
function pubConf(){return DATA.conf.find(c=>c.id==="pub")||null}
/* Vitrine visiteur : l'appareil du skipper republie pub/<clé visiteur> quelques secondes après chaque modif du programme ou des idées (sans prénoms ni photos de l'équipage). */
/* La vue des proches ne part que programme, idées et lien confirmés par la base : sinon elle pouvait
   partir sans idées, ou un nouveau lien remplacer celui déjà envoyé. */
const pubPret=()=>progReady()&&!!SRV.ideas&&!!SRV.conf;
/* en recette, pas de publication automatique : sa vue part au toucher seulement (aperçu, partage) */
function schedPub(){if(window.RECETTE||!ISSK||!pubPret()||!ST.pubSet)return;clearTimeout(pT);pT=setTimeout(publishPub,5000)}
function pubData(){return{prog:PROG,days:Object.fromEntries(Object.entries(DAYO).map(([k,d])=>[k,packDay(d)])),ideas:DATA.ideas.filter(i=>i.la!=null&&!isProp(i)).map(i=>({id:i.id,t:i.t,cat:i.cat,note:i.note||"",url:i.url||"",...photoVisiteur(i,EXEMPLES),near:i.near||"",la:i.la,lo:i.lo,prog:i.prog||null,n:likeN(i)})).concat(DATA.ideasOut.filter(i=>i.prog).map(i=>({id:i.id,t:"",prog:i.prog,del:i.del}))),at:Date.now()}}
/* empreinte de la clé du voyage : prouve aux règles Firebase que la vitrine appartient à ce voyage, sans révéler la clé */
async function tripHash(){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(tripPath(TK,!!window.RECETTE)));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
/* Publier et couper passent l'un après l'autre (#136) : une publication en route recréait la vitrine
   juste après sa suppression. PUBCUT : vitrine à ne plus publier, même si la coupure a échoué ; gardée sur le téléphone, sinon la
   prochaine ouverture la recréerait. */
let PUBQ=Promise.resolve(),PUBCUT=LS.get("ion27:pubcut:"+TK);
function pubCut(vk){PUBCUT=vk;LS.set("ion27:pubcut:"+TK,vk)}
const pubSerie=f=>(PUBQ=PUBQ.then(f,f));
const publishPub=()=>pubSerie(pubNow);
/* rend "" quand la vue est publiée, sinon la raison à dire ; PUBAT : date de la dernière vue publiée */
let PUBAT=0;
const PUB_ATTENTE="Pas encore synchronisé : réessaie avec du réseau";
/* Encore en train de lire (#566) : juste après l'ouverture ou le retour d'un aperçu, le programme ou le voyage en base
   (cvPubGarde, contenu-base.js) n'est pas arrivé. Les boutons patientent 8 s au plus avant de dire « pas synchronisé » ;
   hors ligne, rien n'arrivera. Un voyage illisible n'est pas une attente : pubNow dit sa raison. */
const pubEnLecture=()=>!pubPret()||(typeof cvPubGarde==="function"&&cvPubGarde()===PUB_ATTENTE);
async function pubPatiente(){
  if(pubEnLecture()&&navigator.onLine!==false)toast("Un instant : l'appli relit le voyage…",9000);
  for(let t=0;t<8000&&pubEnLecture()&&navigator.onLine!==false;t+=200)await new Promise(ok=>setTimeout(ok,200));
  return!pubEnLecture()}
async function pubNow(){const c=pubConf();
  if(!ST||!ST.pubSet)return"Il faut être connecté à Firebase";
  if(!pubPret())return PUB_ATTENTE;
  if(!c||!c.vk||c.off)return"Le lien visiteur n'existe pas ou a été coupé";
  if(c.vk===PUBCUT)return"La coupure de ce lien n'est pas confirmée : coupe-le, ou touche « Partager le lien visiteur » pour le garder";
  try{await ST.regSkipper();const d={...pubData(),kh:await tripHash()};await ST.pubSet(c.vk,d);PUBAT=d.at;return""}
  catch(e){console.warn("pub",e);
    if(undeclared(e)||UNDECL)return UNDECL_MSG;
    if(e&&e.code==="permission-denied")return"La base refuse la publication : vérifie les règles Firebase";
    return/coupé ou remplacé/.test(e&&e.message)?"Le lien visiteur vient d'être coupé ou remplacé":"La vue visiteur n'est pas partie : réseau absent ou trop lent"}}
/* garde le lien en cours ou en crée un, puis publie ; rend {vk, err} */
async function creeVis(){pubCut(null);
  let c=pubConf();const vk=c&&c.vk&&!c.off?c.vk:rid(16);if(!c||c.vk!==vk||c.off)ST.set("conf","pub",{vk,off:false,at:now()});
  DATA.conf=DATA.conf.filter(x=>x.id!=="pub").concat([{id:"pub",vk,off:false}]);
  toast("Publication de la vitrine…",40000);return{vk,err:await publishPub()}}
/* toujours sur le menu du skipper, d'où partent ces boutons (un autre onglet du même panneau compte comme parti) */
const surSkipper=()=>on("crewP")&&CT==="skipper";
let VISBUSY=false; /* un second toucher pendant l'attente n'ouvre pas un second partage */
async function makeVisLink(){if(!ST||!ST.pubSet){toast("Il faut être connecté à Firebase");return}
  if(VISBUSY||APBUSY)return;VISBUSY=true;
  try{
    if(pubEnLecture()&&!await pubPatiente()){toast(PUB_ATTENTE,4000);return}
    if(!surSkipper())return; /* parti pendant l'attente : pas de partage qui surgit ailleurs */
    const{vk,err}=await creeVis();if(err){toast(err,8000);return}
    shareLink(visLink(vk),VOYAGE.nom+" (lecture seule)")}
  finally{VISBUSY=false}}

/* ---------- voir comme mes proches (#31) ----------
   L'aperçu est la vraie vue visiteur, ouverte dans la même appli avec « ap=1 ». L'adresse remplace
   l'entrée en cours de l'historique : « retour » retrouve donc l'entrée du skipper (voir fermer.js). */
let APBUSY=false;
async function voirCommeProches(){if(APBUSY||VISBUSY||navigator.onLine===false)return;
  if(!ST||!ST.pubSet){toast("Il faut être connecté à Firebase");return}
  APBUSY=true;apBouton();
  try{
    if(pubEnLecture()&&!await pubPatiente()){toast(PUB_ATTENTE,5000);return}
    const c=pubConf();let vk=c&&!c.off&&c.vk,err;
    /* les deux questions avant de rien faire : un refus ne crée rien et ne perd rien */
    if(!surSkipper())return;
    if(cnDirty()){toast("Un texte du carnet n'est pas envoyé : termine-le avant l'aperçu",5000);return}
    if(!vk&&!confirm("Créer le lien visiteur ? Il n'est envoyé à personne."))return;
    if(!surSkipper()||!quitPanel($("crewP")))return;
    if(!vk)({vk,err}=await creeVis());
    else{toast("Préparation de l'aperçu…",40000);err=await publishPub()}
    if(err){toast(err,8000);return}
    /* la préparation peut durer : panneau quitté ou saisie commencée entre-temps, on ne recharge pas */
    if(!surSkipper()||on("sheet")||typing()){toast("Aperçu annulé : touche à nouveau quand tu as fini",5000);return}
    SS.set("ion27:apat",String(PUBAT));SS.set("ion27:apret","1");
    history.replaceState({ion:0,ap:1},"",location.pathname+location.search+coFin("x",vk)+"&ap=1");location.reload()}
  finally{APBUSY=false;apBouton()}}
function apTexte(){return navigator.onLine===false?"👀 Voir comme mes proches · Réseau nécessaire":APBUSY?"Préparation…":"👀 Voir comme mes proches"}
/* seul le bouton est retouché : redessiner l'onglet effacerait une annonce en cours de saisie */
function apBouton(){const b=document.querySelector('#crB [data-a2="ap"]');if(!b)return;b.textContent=apTexte();b.disabled=APBUSY||navigator.onLine===false}
addEventListener("online",apBouton);addEventListener("offline",apBouton);
/* quitter l'aperçu : on recule vers l'entrée du skipper ; ouvert autrement, on enlève la fin du lien */
function apRevenir(){if(history.state&&history.state.ap&&history.length>1){history.back();setTimeout(apSortir,700)}else apSortir()}
function apSortir(){if(!/[#&]ap=1(&|$)/.test(location.hash)){location.reload();return}history.replaceState({ion:0},"",location.pathname+location.search);location.reload()}
/* de retour en skipper : on rouvre l'onglet d'où l'on est parti */
function apRetour(){if(SS.get("ion27:apret")!=="1"||!ISSK)return;SS.set("ion27:apret",null);goCrewTab("skipper")}

/* « Coupé » ne s'affiche que si la base a confirmé la suppression ; sinon le lien reste noté, pour
   pouvoir réessayer. */
async function stopVisLink(){const c=pubConf();if(!c||!c.vk)return;
  if(navigator.onLine===false){toast("Pas de réseau : le lien visiteur n'est pas coupé. Réessaie avec du réseau.",6000);return}
  if(!confirm("Couper le lien visiteur ? Ceux qui l'ont ne verront plus tes modifications, seulement le programme d'origine."))return;
  clearTimeout(pT);pubCut(c.vk);toast("Coupure du lien…",70000);
  const ok=await pubSerie(async()=>{try{await ST.regSkipper();await ST.pubDel(c.vk,{vk:null,off:true,at:now()});return true}catch(e){console.warn("coupure",e);return false}});
  if(!ok){toast("Coupure pas confirmée : le lien visiteur marche peut-être encore. Réessaie avec du réseau.",8000);return}
  DATA.conf=DATA.conf.filter(x=>x.id!=="pub").concat([{id:"pub",vk:null,off:true}]);
  toast("Lien visiteur coupé");renderCrew()}
/* une idée telle que le visiteur la voit : ni votes ni auteur ; la photo d'exemple est lue dans l'appli (hors ligne compris) */
function visIdee(i){const p=photoVisiteur(i,EXEMPLES);
  return{...i,likes:{},by:null,img:p.ex?img(p.ex):p.img,imgc:p.ex?PH[p.ex].a+" / Wikimedia Commons ("+PH[p.ex].l+") · photo d'exemple : "+PH[p.ex].c:p.imgc,ex:p.ex}}
async function initVisitor(){document.documentElement.classList.add("isVis");SYNC.mode="visiteur";SYNC.ready=true;
  const apply=d=>{if(!d||typeof d!=="object")return;PROG=cleanProg(d.prog);DAYO=cleanDays(d.days);setIdeas(cleanIdeas(d.ideas).map(visIdee));PUBV=d;schedRefresh();if(S.vb)draw()};
  if(!APERCU)try{const c=LS.get("ion27:pub:"+VK);if(c){apply(JSON.parse(c));if(new URLSearchParams(location.search).has("local"))majRecu() /* démo : la copie fait foi */}}catch(_){}
  /* lien des proches (3.6) : la suite est dans v3/proches.js, lu après ce passage */
  if(vueLien(VK,true)){setTimeout(()=>{if(typeof procheVisite==="function")procheVisite(apply)},0);return}
  const cfg=window.FIREBASE_CONFIG;if(!cfg||!cfg.apiKey||new URLSearchParams(location.search).has("local"))return; /* démo : aucun appel à la base (#130) */
  for(let n=0,w=2000,m=null;;n++,w=Math.min(60000,w*2)){
  try{await freshFb();m=m||await import("./fb.js"+(n?"?r="+n:""));const d=await m.readPub(cfg,VK,window.FIREBASE_EMU||null);
    /* lien coupé : la copie gardée part aussi, on revient au programme d'origine (#136) */
    if(!d){if(!APERCU)LS.set("ion27:pub:"+VK,null);apply({});PUBV=null;if(APERCU)apEtat("Aperçu pas à jour");toast("Ce lien visiteur n'est plus actif : programme d'origine affiché",6000);return}
    if(!APERCU)LS.set("ion27:pub:"+VK,JSON.stringify(d));apply(d);majRecu();
    /* plus ancien que ce qu'on vient de publier : la copie de la base, pas la vue des proches */
    if(APERCU)apEtat(d.at>=+SS.get("ion27:apat")?"Aperçu":"Aperçu pas à jour");return}
  catch(e){console.warn("visiteur",e);if(APERCU)apEtat("Aperçu pas à jour");if(!PUBV&&!n)toast("Pas de réseau : programme d'origine affiché");await retryWait(w)}}}
function apEtat(t){const b=$("apB");if(b)b.firstElementChild.textContent=t}
function visBadge(){const k=$("newsS");if(!k)return;const n=APERCU?"":LS.get("ion27:visname")||"";k.innerHTML=(n?'<span class="kick visb">👋 '+esc(hello(n).replace(/ !$/,""))+'</span> ':'')+'<span class="kick visb">👀 '+(vueLien(VK,true)&&!APERCU?"":"Aperçu en ")+(vueLien(VK,true)&&!APERCU?"L":"l")+'ecture seule</span> '}
function openVisWho(){$("whoD").innerHTML='<h2>Bienvenue !</h2><p>Tu regardes l\'appli de notre croisière en lecture seule. Comment tu t\'appelles ?</p><form class="addf" id="visF" style="margin-bottom:6px"><input name="n" placeholder="Ton prénom" maxlength="24" autocomplete="given-name"><button class="btn">OK</button></form><button class="btn s sm" id="visX" style="margin-top:6px">Passer</button>';
  $("whoM").classList.add("on");setTimeout(()=>{const i=$("whoD").querySelector("input");if(i)i.focus()},100)}
if(VIS){document.documentElement.classList.add("isVis");visBadge();
  document.addEventListener("submit",e=>{if(e.target.id!=="visF")return;e.preventDefault();e.stopImmediatePropagation();const n=String(new FormData(e.target).get("n")||"").trim().slice(0,24);if(!n)return;LS.set("ion27:visname",n);$("whoM").classList.remove("on");toast(hello(n));visBadge()},true);
  document.addEventListener("click",e=>{if(e.target.id==="visX"){LS.set("ion27:visname","");LS.set("ion27:visskip","1");$("whoM").classList.remove("on")}});
  const ask=()=>reading()?setTimeout(ask,1500):openVisWho();
  if(APERCU){document.documentElement.classList.add("isAp");
    const b=document.createElement("button");b.id="apB";b.type="button";b.innerHTML="<span>Aperçu</span> · <b>Revenir</b>";b.onclick=apRevenir;document.body.appendChild(b)}
  else if(!vueLien(VK,true)&&!LS.get("ion27:visname")&&!LS.get("ion27:visskip"))setTimeout(ask,1500)}

/* ---------- annonces du skipper ---------- */
function newsList(){return DATA.news.slice().sort((a,b)=>(b.at||0)-(a.at||0))}

/* Annonces vues sur cet appareil : ancien format (une date, ion27:news:<k>) et nouveau (liste de dates, ion27:news2:<k>). Voir unreadNews dans core.js. */
function newsSeen(){const old=+(LS.get("ion27:news:"+TK)||0);let L=[];try{L=JSON.parse(LS.get("ion27:news2:"+TK)||"[]")}catch(_){}return{old,L:Array.isArray(L)?L:[]}}
/* « OK, vu » tient jusqu'à la fermeture de l'appli, même quand la mémoire du téléphone refuse d'enregistrer (#416) */
const NEWSVU=new Set();
function newsUnread(){return unreadNews(newsList().filter(n=>!NEWSVU.has(n.at)),newsSeen(),Date.now())}
function showNews(){if(window.DBG)DBG.log("annonces",DATA.news.length,"invitation:"+!!TK);const el=$("newsS");if(!el||VIS)return;const U=newsUnread();
  const me=ME&&DATA.crew.find(m=>m.id===ME),hi=(me||ISSK)?'<span class="kick visb hello">👋 '+esc(me?hello(me.name).replace(/ !$/,""):"Bonjour capitaine")+'</span>':'';
  const hb=ISSK?'<div class="skh">'+hi+skBouton()+'</div>':hi;
  const neufs=typeof porteNouveaux==="function"?porteNouveaux(U.length):""; /* skipper seul : qui vient de s'inscrire (#636) */
  if(!U.length&&!neufs){el.innerHTML=hb;return}
  el.innerHTML=hb+'<div class="newsc">'+neufs+U.map((n,i)=>'<div class="newsb"><b>📣 Le skipper'+(U.length>1?'<span class="newsn">'+(i+1)+'/'+U.length+'</span>':'')+'</b><p>'+esc(n.t)+'</p><button data-newsok="'+n.at+'">OK, vu</button>'+(U.length>1&&i<U.length-1?'<span class="newsh">glisse pour la suivante →</span>':'')+'</div>').join("")+'</div>'}
document.addEventListener("click",e=>{const b=e.target.closest("[data-newsok]");if(!b)return;const S=newsSeen(),keep=new Set(DATA.news.map(n=>n.at));const L=S.L.filter(a=>keep.has(a));L.push(+b.dataset.newsok);NEWSVU.add(+b.dataset.newsok);LS.set("ion27:news2:"+TK,JSON.stringify(L));showNews()});
/* sk : dans le menu du skipper, avec de quoi publier et retirer ; dans Équipage, chacun ne fait que lire (#363) */
function newsBlock(sk){const L=newsList().slice(0,5);let h='';
  if(sk)h+='<h3>Annonce à l\'équipage</h3><p class="hint2">Ton message s\'affiche sur l\'accueil de chacun, jusqu\'à ce qu\'il le marque comme vu.</p><form class="frm" data-f="news"><textarea name="t" rows="3" maxlength="400" required placeholder="Ex. Rendez-vous à 14 h à la marina"></textarea><div class="acts"><button class="btn s skm">📣 Publier l\'annonce</button></div></form>';
  if(L.length)h+=(sk?'':'<h3>Annonces du skipper</h3>')+'<ul class="lst">'+L.map(n=>'<li><div class="tx"><b>'+esc(n.t)+'</b><span>'+new Date(n.at).toLocaleDateString("fr-FR",{day:"numeric",month:"short"})+'</span></div>'+(sk?'<button class="btn d sm skm" data-a2="delN" data-id="'+n.id+'">Retirer</button>':'')+'</li>').join("")+'</ul>';
  return h}
function visBlock(){if(!ISSK||window.DEMO)return""; /* la démo (#345) n'a pas de lien à partager */
  const c=pubConf(),on=c&&c.vk&&!c.off;
  /* avec le lien des proches (3.6), l'ancien lien sans compte ne se crée plus : on le partage encore, ou on le coupe */
  if(typeof prochesEnService==="function"&&prochesEnService())return on?'<h3>Ancien lien visiteur (sans compte)</h3><p class="hint2">Il marche encore : qui l\'a voit le voyage sans se connecter. Coupe-le quand tes proches ont le nouveau.</p><div class="pa"><button class="btn s skm" data-a2="vis">Partager l\'ancien lien</button><button class="btn d sm skm" data-a2="visOff">Couper le lien</button></div>':"";
  return'<h3>Lien visiteur (lecture seule)</h3><p class="hint2">Pour montrer l\'appli à d\'autres : ils voient la carte, le programme, les fiches, la météo et les idées (sans les prénoms ; vos photos y sont remplacées par des photos d\'exemple, les titres et les notes partent tels quels), mais ni l\'équipage, ni les votes, ni les résas, et ils ne peuvent rien modifier. Ce qu\'ils voient se met à jour tout seul quand tu modifies le programme.</p><div class="pa"><button class="btn s skm" data-a2="vis">'+(on?"Partager le lien visiteur":"Créer le lien visiteur")+'</button><button class="btn s skm" data-a2="ap"'+(APBUSY||navigator.onLine===false?" disabled":"")+'>'+apTexte()+'</button>'+(on?'<button class="btn d sm skm" data-a2="visOff">Couper le lien</button>':'')+'</div>'}

/* ---------- résas & infos pratiques ---------- */
const DCAT={vol:["✈️","Vol"],taxi:["🚕","Taxi, transfert"],loc:["🚗","Location"],hotel:["🏨","Hébergement"],bateau:["⛵","Bateau"],autre:["📄","Autre"]};
/* null : la liste seule ; {} : ajouter ; une fiche : la modifier (#472). garde : fiche supprimée par un autre pendant la
   saisie, à ne pas perdre. En modification (#484) : base, la fiche à l'ouverture ; vu, ce que le formulaire montrait ;
   conflit, les champs changés des deux côtés, en attente d'un choix. */
let DOCE=null;
/* juste après « Ajouter » ou « Enregistrer », la liste reprend sa place sous le doigt : un double toucher ouvrirait une
   autre fiche (#485) */
let DOCFIN=0;
function docOuvre(d){const vu=docChamps(d);if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(vu.when))vu.when=""; /* une date illisible laisse la case vide */return{...d,base:{...d},vu}}
const DNOM={cat:"Type",who:"Pour qui",t:"Quoi",when:"Quand",ref:"N° de réservation",tel:"Téléphone",url:"Lien",note:"Note"};
/* L'avertissement (#484) : sa version des seuls champs en cause, et les deux choix. */
function conflitResa(c){const val=k=>{const x=c.sienne[k];return!x?"(vide)":k==="cat"?(DCAT[x]||DCAT.autre)[1]:k==="who"?mName(x):k==="when"?x.replace(/^(\d+)-(\d\d)-(\d\d)T(\d\d):(\d\d).*$/,"$3/$2/$1 à $4 h $5"):x};
  return'<div class="note" id="docC" role="alert"><b>Quelqu\'un d\'autre vient aussi de changer cette info.</b><br>Sa version :'+c.cles.map(k=>'<br>'+DNOM[k]+' : '+esc(val(k))).join("")+'</div><div class="acts"><button type="button" class="btn s" data-a2="docX">Annuler</button><button type="button" class="btn s" data-a2="docSienne">Garder la sienne</button><button type="button" class="btn" data-a2="docMienne">Écraser avec la mienne</button></div>'}
/* rubrique quittée ou rouverte : on revient à la liste, sauf si une saisie s'y trouve encore */
function docRange(){if(DOCE&&!DOCE.garde&&!dirtyForms($("crB")).some(f=>f.dataset.f==="doc"))DOCE=null}
function tDocs(){const ms=members(),L=triResas(DATA.docs);
  let h='<h2>Résas & infos pratiques</h2><p class="hint2">Vols, taxis, location, hébergement : les infos utiles au même endroit, visibles par tout l\'équipage et gardées hors ligne.</p><div class="note">Pas de numéro de passeport, de carte bancaire ni de mot de passe ici : tout l\'équipage voit cette liste.</div>';
  /* la liste d'abord (#150) ; le formulaire ne vient qu'à la demande, devant elle (#472) */
  const e=DOCE||{};let form='<h3>'+(e.id?"Modifier":"Ajouter une info")+'</h3><form class="frm" data-f="doc"><div class="r2"><label>Type<select name="cat">'+Object.keys(DCAT).map(k=>'<option value="'+k+'"'+((e.cat||"autre")===k?" selected":"")+'>'+DCAT[k][0]+' '+DCAT[k][1]+'</option>').join("")+'</select></label><label>Pour qui<select name="who"><option value="">Tout le monde</option>'+ms.map(m=>'<option value="'+esc(m.id)+'"'+(e.who===m.id?" selected":"")+'>'+esc(m.name)+'</option>').join("")+'</select></label></div>'+
    '<label>Quoi<input name="t" maxlength="80" required value="'+esc(e.t||"")+'" placeholder="Ex. Vol aller, avec son numéro"></label>'+
    '<div class="r2"><label>Quand<input name="when" type="datetime-local" value="'+esc(e.when||"")+'"></label><label>N° de réservation<input name="ref" maxlength="40" value="'+esc(e.ref||"")+'"></label></div>'+
    '<div class="r2"><label>Téléphone<input name="tel" inputmode="tel" maxlength="30" value="'+esc(e.tel||"")+'" placeholder="+30 …"></label><label>Lien<input name="url" inputmode="url" value="'+esc(e.url||"")+'" placeholder="https://…"></label></div>'+
    '<label>Note<textarea name="note" rows="2" maxlength="400" placeholder="Terminal, point de rendez-vous, bagages…">'+esc(e.note||"")+'</textarea></label>'+
    (e.conflit?conflitResa(e.conflit):'<div class="acts"><button type="button" class="btn s" data-a2="docX">Annuler</button><button class="btn">'+(e.id?"Enregistrer":"Ajouter")+'</button></div>')+'</form>';
  let liste="";
  if(L.length){liste='<h3>Ce qui est noté</h3><ul class="lst docs">'+L.map(d=>{const c=DCAT[d.cat]||DCAT.autre,can=ISSK||d.by===ME,w=d.when?new Date(d.when):null;
    return'<li><span class="ib2">'+c[0]+'</span><div class="tx"><b>'+esc(d.t)+'</b><span>'+esc([w&&!isNaN(w)?w.toLocaleString("fr-FR",{weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):"",d.who?"pour "+mName(d.who):"tout le monde",d.ref?"réf. "+d.ref:""].filter(Boolean).join(" · "))+'</span>'+(d.note?'<span>'+esc(d.note)+'</span>':'')+
    '<span class="dl">'+(d.tel?'<a href="tel:'+esc(d.tel.replace(/[^\d+]/g,""))+'">📞 '+esc(d.tel)+'</a>':'')+(d.url&&/^https:\/\//.test(d.url)?'<a href="'+esc(sansDouble(d.url))+'" target="_blank" rel="noopener">Lien ↗</a>':'')+(d.by?'<em>ajouté par '+esc(mName(d.by))+'</em>':'')+'</span></div>'+
    (can?'<div class="pa"><button class="btn s sm" data-a2="docE" data-id="'+d.id+'">Modifier</button><button class="btn d sm" data-a2="docD" data-id="'+d.id+'">Suppr.</button></div>':'')+'</li>'}).join("")+'</ul>'}
  else liste='<div class="empty">Rien pour l\'instant. Commence par ton vol !</div>';
  return h+(DOCE?form+liste:'<button class="btn main" data-a2="docN">＋ Ajouter une info</button>'+liste)}

/* actions supplémentaires de l'espace équipage */
$("crewP").addEventListener("click",e=>{if(performance.now()<DOCFIN&&e.target.closest("#crB .docs a")){e.preventDefault();return} /* ni appel ni page ouverte au second toucher */
  const t=e.target.closest("[data-a2]");if(!t)return;e.stopImmediatePropagation();const a=t.dataset.a2,id=t.dataset.id;
  if((a==="docE"||a==="docD"||a==="docN")&&performance.now()<DOCFIN)return;
  if(a==="vis")makeVisLink();else if(a==="ap")voirCommeProches();else if(a==="visOff")stopVisLink();
  else if(a==="delN"){if(confirm("Retirer cette annonce ?"))ST.del("news",id)}
  else if(a==="docE"){DOCE=docOuvre(DATA.docs.find(d=>d.id===id));renderCrew();$("crewP").scrollTop=0}
  else if(a==="docN"){DOCE={};renderCrew();const f=$("crB").querySelector('form[data-f="doc"]');const h=f.previousElementSibling;
    h.style.scrollMarginTop=Math.max(0,$("crT").getBoundingClientRect().bottom-$("crewP").getBoundingClientRect().top)+8+"px"; /* les onglets restent collés en haut : ne pas glisser dessous */
    h.scrollIntoView({behavior:reduced()?"auto":"smooth"});f.elements.t.focus({preventScroll:true})}
  else if(a==="docX"){DOCE=null;renderCrew()}
  else if((a==="docSienne"||a==="docMienne")&&DOCE&&DOCE.conflit){const f=t.closest("form");
    /* saisie refusée par le formulaire : l'avertissement reste, ses boutons aussi */
    if(!f.reportValidity())return;if(!f.elements.t.value.trim()){toast("Donne un titre");return}
    /* seuls les champs montrés sont tranchés : un autre champ changé des deux côtés sera encore demandé */
    const c=DOCE.conflit;DOCE.conflit=null;
    c.cles.forEach(k=>{DOCE.base[k]=c.cur[k];
      /* « la sienne » entre dans le formulaire et compte comme non touchée : elle ne repartira pas, même après un second avertissement */
      if(a==="docSienne"){f.elements[k].value=c.sienne[k];DOCE.vu[k]=f.elements[k].value;DOCE.gardee=true}});
    f.requestSubmit()}
  else if(a==="docD"){if(confirm("Supprimer cette info ?"))ST.del("docs",id)}
  else if(a==="explore")openExplore(t.dataset.near||"")},true);
$("crewP").addEventListener("submit",e=>{const f=e.target,k=f.dataset.f;if(k!=="news"&&k!=="doc")return;e.preventDefault();e.stopImmediatePropagation();const fd=new FormData(f);
  if(k==="news"){const t=String(fd.get("t")||"").trim();if(!t)return;ST.add("news",{t,by:ME||"skipper",at:now()});f.reset();toast("Annonce publiée");return}
  needMe(()=>{const g=n=>String(fd.get(n)||"").trim();const url=avecHttps(g("url"));
    const d={cat:g("cat")||"autre",who:g("who"),t:g("t"),when:g("when"),ref:g("ref"),tel:g("tel"),url,note:g("note")};if(!d.t){toast("Donne un titre");return}
    /* supprimée par quelqu'un d'autre pendant que je l'écrivais : elle ne renaît pas toute seule, ma saisie
       reste dans le formulaire, qui propose de l'ajouter (#159) */
    if(DOCE&&DOCE.id&&!DATA.docs.some(x=>x.id===DOCE.id)){DOCE={...d,garde:true};toast("Quelqu'un vient de la supprimer : « Ajouter » pour la recréer",6000);renderCrew();return}
    if(DOCE&&DOCE.id){
      /* seuls les champs que j'ai changés partent (#484) : les autres gardent ce qu'un autre a pu y mettre */
      const cur=DATA.docs.find(x=>x.id===DOCE.id),r=docFusion(DOCE.base,cur,DOCE.vu,d);
      if(r.conflits.length){DOCE.conflit={cles:r.conflits,cur:{...cur},sienne:docChamps(cur)};renderCrew();$("docC").scrollIntoView({block:"center"});return}
      /* upd et non set : supprimée ailleurs sans que ce téléphone le sache, elle ne renaît pas en morceau sans titre,
         l'échec est annoncé */
      if(Object.keys(r.patch).length)ST.upd("docs",DOCE.id,r.patch)}
    else ST.add("docs",{...d,by:ME,at:now()});const msg=DOCE&&DOCE.gardee?"Sa version est gardée":"Enregistré";DOCE=null;DOCFIN=performance.now()+500;crbReset("doc");toast(msg);renderCrew()})},true);

