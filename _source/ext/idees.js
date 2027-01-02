//~ Banque d’idées, autour d’un point, photos.
/* ---------- banque d'idées : recherche OpenStreetMap + Wikipédia ---------- */
const BOX=coBoite("20.40,38.95,21.10,38.20");
const XCAT={resto:["🍽️ Restos","restaurant"],bar:["🍹 Bars & cafés","bar"],plage:["🏖️ Plages","beach"],voir:["🏛️ À voir","wiki"],glace:["🍦 Glaces","ice cream"],courses:["🛒 Courses","supermarket"],pain:["🥖 Boulangerie","bakery"],pharma:["💊 Pharmacie","pharmacy"],dab:["🏧 Distributeur","atm"],carbu:["⛽ Carburant","fuel"]};
/* le mot envoyé à OpenStreetMap pour un genre : celui de la liste, ou celui que l'équipier a tapé */
const genreQ=k=>k==="libre"?genreTerm(XP.lib):(XCAT[k]||XSPOT[k])[1];
/* deux genres de plus pour un spot du programme (XP.spot, la journée en cours de modification) : où dormir et s'arrêter (#668) */
const XSPOT={port:["⚓ Ports & marinas","marina"],baie:["🏝️ Baies","bay"]};
/* un spot n'est ni une pharmacie ni un distributeur : ces genres ne sont pas offerts */
const xpGenres=()=>XP.spot?{...XSPOT,resto:XCAT.resto,bar:XCAT.bar,plage:XCAT.plage,voir:XCAT.voir}:XCAT;
var XP={near:"",cat:"resto",q:"",res:[],sug:[],busy:false,err:"",browse:false};
/* rayons proposés autour d'un point, en milles : le premier, puis « Chercher plus loin » */
const XP_R=3,XP_RMAX=8;
function osmCat(r){const c=r.category||r.class,t=r.type;if(c==="amenity"&&/restaurant|fast_food|taverna/.test(t))return"resto";if(c==="amenity"&&/bar|pub|cafe|ice_cream/.test(t))return"bar";if(t==="beach"||c==="natural"&&/beach|bay/.test(t))return t==="bay"?"mouillage":"plage";if(c==="historic"||t==="museum"||t==="attraction"||t==="viewpoint"||c==="tourism")return"visite";if(t==="peak"||c==="leisure")return"rando";return"autre"}
/* une demande en ligne abandonnée après ms (10 s par défaut), lecture de la réponse comprise : sur un réseau
   qui ne répond pas, fetch peut attendre sans fin (#247). Chaque demande a ses dix secondes : un réseau lent qui répond aboutit toujours. */
const abandon=e=>!!e&&e.name==="AbortError"; /* pas de réponse à temps : inutile de demander la suite */
async function lire(u){const c=new AbortController(),t=setTimeout(()=>c.abort(),10000);
  try{const r=await fetch(u,{signal:c.signal});return{ok:r.ok,status:r.status,j:r.ok?await r.json():null}}finally{clearTimeout(t)}}
/* Les règles d'usage de Nominatim demandent de garder les réponses (#379) : une réponse réussie reste en mémoire
   tant que l'appli est ouverte, rien n'est écrit sur le téléphone. C'est la demande elle-même qui est gardée, donc
   deux recherches identiques en même temps n'en envoient qu'une ; ratée ou illisible, elle est oubliée et repartira. */
const NOMI=new Map();
const nomiUrl=(q,box)=>"https://nominatim.openstreetmap.org/search?format=jsonv2&limit=15&extratags=1&addressdetails=1&accept-language=fr&bounded=1&viewbox="+box+"&q="+encodeURIComponent(q);
function nomiBrut(u){let p=NOMI.get(u);
  if(!p){p=lire(u).then(r=>{if(!r.ok||!Array.isArray(r.j))throw new Error("OpenStreetMap "+r.status);return r.j});NOMI.set(u,p);p.catch(()=>NOMI.delete(u))}
  return p}
/* la liste est refaite à chaque fois : les fiches sont complétées après coup (photo, distance) */
async function nomi(q,box){const L=await nomiBrut(nomiUrl(q,box));
  return L.map(x=>({src:"osm",t:latin((x.namedetails&&x.namedetails.name)||x.name||String(x.display_name||"").split(",")[0]),sub:latin(String(x.display_name||"").split(",").slice(1,3).join(",").trim()),la:+x.lat,lo:+x.lon,cat:osmCat(x),port:x.type==="marina",commerce:x.category==="shop"||x.category==="amenity",adr:adresseDe(x.address),note:osmNote(x.extratags),web:x.extratags&&(x.extratags.website||x.extratags["contact:website"])||"",wp:x.extratags&&x.extratags.wikipedia||"",img:x.extratags&&/^https:\/\/upload\.wikimedia\.org\//.test(x.extratags.image||"")?x.extratags.image:""})).filter(x=>x.t)}
async function wikiNear(la,lo,lang){const u="https://"+lang+".wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch&ggscoord="+la+"%7C"+lo+"&ggsradius=10000&ggslimit=20&prop=pageimages%7Cextracts%7Ccoordinates%7Cinfo&inprop=url&piprop=thumbnail&pithumbsize=640&exintro=1&explaintext=1&exsentences=2&exlimit=20";
  const r=await lire(u);if(!r.ok)throw new Error("Wikipédia "+r.status);const j=r.j;if(j.error)throw new Error("Wikipédia "+j.error.code);const P=j.query&&j.query.pages?Object.values(j.query.pages):[];
  return P.filter(p=>p.coordinates).map(p=>({src:"wiki",t:p.title,sub:"Wikipédia",note:p.extract||"",la:p.coordinates[0].lat,lo:p.coordinates[0].lon,cat:"visite",url:p.fullurl,img:p.thumbnail&&p.thumbnail.source||""}))}
async function wikiSum(tag){const m=/^([a-z-]+):(.+)$/.exec(tag||"");if(!m)return null;try{const r=await lire("https://"+m[1]+".wikipedia.org/api/rest_v1/page/summary/"+encodeURIComponent(m[2].replace(/ /g,"_")));if(!r.ok)return null;const j=r.j;return{note:j.extract||"",img:j.thumbnail&&j.thumbnail.source||"",url:j.content_urls&&j.content_urls.desktop&&j.content_urls.desktop.page||""}}catch(_){return null}}

const stopLbl=s=>String(s.name||s.short).split(",")[0].replace(/ \(option longue\)/,"");
function nearStop(la,lo){let best=null,bd=1e9;STOPS.forEach(s=>{if(s.day==="long")return;const d=hav([s.la,s.lo],[la,lo]);if(d<bd){bd=d;best=s}});return best&&bd<8?best:null}
function photonCat(p){return osmCat({category:p.osm_key,type:p.osm_value})}
async function photon(q){const b=BOX.split(","),u="https://photon.komoot.io/api/?limit=10&lang=fr&bbox="+b[0]+","+b[3]+","+b[2]+","+b[1]+coCentre("&lat=38.6&lon=20.75")+"&q="+encodeURIComponent(q);
  const r=await lire(u);if(!r.ok)throw new Error("recherche "+r.status);const j=r.j;
  return(j.features||[]).filter(f=>{const p=f.properties||{};return p.osm_key!=="boundary"&&!(p.osm_key==="place"&&/^(state|region|county|municipality)$/.test(p.osm_value))}).map(f=>{const p=f.properties||{},c=f.geometry&&f.geometry.coordinates||[];return{src:"osm",t:latin(p.name||""),sub:latin([p.street,p.city||p.locality||p.district].filter(Boolean).join(", ")),la:+c[1],lo:+c[0],cat:photonCat(p),port:p.osm_value==="marina",commerce:p.osm_key==="shop"||p.osm_key==="amenity",adr:adresseDe(p),web:p.extent?"":"",wp:""}}).filter(x=>x.t&&isFinite(x.la))}
/* L'écran « Proposer un lieu », le même depuis partout. near : l'escale d'où l'on cherche (autour d'elle,
   avec distances) ; sans elle, toute la zone. from : le jour, quand on vient d'une journée. */
function openExplore(near,from,spot){usage("explorer");if(XP.pin)pinEnd();pickN++; /* un lieu encore en chargement ne s'applique plus à la recherche neuve */
  /* une saisie encore en attente (point gardé, puis autre recherche) suit la nouvelle recherche (#327), avec ou sans jour */
  const attente=xpAttend()?{brouillon:XP.brouillon,sale:true}:{};
  XP={...attente,pin:null,near:"",cat:XP.cat&&XP.cat!=="libre"?XP.cat:"resto",q:"",res:[],sug:[],busy:false,err:"",browse:false,from:from||"",spot:spot||null};
  /* en mode spot, la journée reste « en cours de modification » : quitter par la barre, l'accueil ou le menu le demande (#668) */
  S.editing=!!spot;if(spot)SALE=!!spot.touchee;closeCrew();
  const s=BY[near];if(s)pinAt(s.la,s.lo,s.id,spot);
  renderExplore()}
/* une idée commencée et pas envoyée attend derrière la recherche : la seule règle pour ne pas la perdre */
function xpAttend(){return!!(XP&&XP.brouillon&&XP.sale)}
/* d'où part le « Proposer » de la carte : l'escale ouverte, sinon la nuit du jour affiché, sinon toute la zone */
function proposerIci(){if(spotEnCours())return;const id=BY[S.sel]&&!isAct(BY[S.sel])?S.sel:S.day&&DAY[S.day]?escalesDuJour(S.day).choix:"";openExplore(id,S.day&&DAY[S.day]?S.day:"")}
/* ---------- chercher un nouveau spot depuis la modification d'une journée (#668) ----------
   Le même écran ; le lieu choisi remplit la fiche « Nouveau spot », et fermer ramène à la journée telle que tapée. */
/* la carte reste touchable au-dessus de la recherche : un repère ou « Proposer » remplacerait la journée sans rien demander (#668) */
function spotEnCours(){if(!(xpOpen()&&XP.spot))return false;toast("Choisis le spot, ou ferme la recherche pour revenir à la journée");return true}
function openSpot(dd){if(progLock())return;const ici=escalesDuJour(dd.id).choix||VOYAGE.roles.base;openExplore(BY[ici]?ici:"","",dd)}
function spotJournee(){const dd=XP.spot;XP.spot=null;if(XP.pin)pinEnd();backToDay(dd,!!dd.touchee)}
function spotFiche(dd,o){XP.spot=null;if(XP.pin)pinEnd();EDR=null;openEditor(null,{type:"nuit",name:"",short:"",day:dd.id,when:"",...o});EDR.isNew=true;EDR.afterDay=dd;SALE=dd.touchee&&"jour"} /* « jour » : seule la journée a changé, Annuler y ramène sans question */
/* placer soi-même, avec le nom déjà tapé s'il y en a un ; « Annuler » revient à la recherche */
function spotPlacer(dd,nom){const near=BY[XP.near]?XP.near:"";XP.spot=null;if(XP.pin)pinEnd();
  startPlacing("Touche la carte à l'endroit du nouveau spot",(la,lo)=>spotFiche(dd,{la,lo,name:nom,short:nom.slice(0,22)}),()=>openExplore(near,"",dd))}
async function spotPris(r){const dd=XP.spot,n=++pickN;
  if(r.wp&&(!r.img||!r.note)){const w=await wikiSum(r.wp);if(w)r={...r,note:r.note||w.note,img:r.img||w.img}}
  if(n!==pickN||XP.spot!==dd||!xpOpen())return;
  const t=r.t.slice(0,70),type=typeSpot(r);
  /* une photo « du coin » n'est pas ce lieu : pas reprise ; le crédit suit la photo reprise */
  const photo=okU(r.img)&&!r.autour&&!r.loin?r.img:"";
  spotFiche(dd,{type,name:t,short:t.length>22?t.slice(0,21)+"…":t,la:+r.la.toFixed(5),lo:+r.lo.toFixed(5),pitch:r.note?r.note.split(/[.!?]/)[0].slice(0,160):"",desc:r.note||"",ph:photo,tip:photo?"Photo : "+(r.imgc||"Wikipédia / Wikimedia Commons"):"",_cred:photo?r.imgc||"Wikipédia / Wikimedia Commons":"",_cimg:photo,_web:{nom:t,v:{}}});
  spotSuite()}
/* ---------- compléter la fiche avec le web (#689) ----------
   Seules les cases vides sont remplies, une fois la fiche à l'écran : l'article Wikipédia dont le titre est dans le nom du
   lieu (la commune d'une plage, par exemple), et ce qu'OpenStreetMap montre à moins d'un kilomètre. Tout est marqué
   « à vérifier » ; « Mouillage & fonds » n'est jamais rempli : rien de fiable en ligne. */
/* après chaque dessin de la fiche (premier, changement de type, « Déplacer ») : les photos, puis les cases à compléter */
function spotSuite(){if(!EDR||!$("edF"))return;if(EDR.isNew&&EDR.afterDay||EDR.o._web)edPhotos(); /* tout spot neuf, placé à la main compris */
  if(EDR.o._web)spotRemplit()}
async function spotRemplit(){const f=$("edF"),o=EDR&&EDR.o,w=o&&o._web;if(!f||!w)return;const la=o.la,lo=o.lo,nom=w.nom;
  /* le point a bougé : ce que le web avait écrit pour l'ancien endroit s'efface, sauf si on l'a retouché */
  if(w.la!=null&&(w.la!==la||w.lo!==lo)){for(const k in w.v){const e=f.elements[k];if(e&&e.value.trim()===w.v[k])e.value=""}w.v={}}
  w.la=la;w.lo=lo;if(navigator.onLine===false)return;
  const vide=n=>f.isConnected&&f.elements[n]&&!f.elements[n].value.trim(),met=(n,v)=>{if(v&&vide(n)){f.elements[n].value=w.v[n]=v;return true}return false};
  const note=()=>{const x=f.elements.warn;if(x&&!x.value.includes(SPOT_WEB))x.value=(x.value.trim()?x.value.trim()+" ":"")+SPOT_WEB};
  try{if(vide("desc")){const a=articleDuLieu(nom,await wikiNear(la,lo,"fr"));
    if(a){const d=met("desc",a.t+" : "+a.note+" (Wikipédia)");met("pitch",a.note.split(/[.!?]/)[0].slice(0,160));if(d)note()}}}catch(e){console.warn("fiche",e)}
  try{if(vide("serv")){const box=boiteAutour(la,lo,.55),vu=[];
    for(const q of["restaurant","supermarket","bakery"]){await new Promise(r=>setTimeout(r,Math.max(0,1100-(Date.now()-xpLast))));if(!f.isConnected)return;xpLast=Date.now();vu.push((await nomi(q,box)).length)}
    if(met("serv",surPlaceTexte(vu)))note()}}catch(e){console.warn("fiche",e)}}
const SPOT_WEB="Infos reprises du web, à vérifier.";
/* ---------- photos autour du lieu, au choix (#689) ---------- */
let EDPH=[],edPhN=0;
async function edPhotos(){const box=$("edPh");if(!box||!EDR)return;const la=EDR.o.la,lo=EDR.o.lo,n=++edPhN,ici=()=>n===edPhN&&box.isConnected;
  box.innerHTML='<p class="hint2">Recherche de photos autour…</p>';
  try{let L=await commonsNear(la,lo,800);if(L.length<6)L=L.concat((await commonsNear(la,lo,4000)).filter(x=>!L.some(y=>y.img===x.img)));if(!ici())return;EDPH=L.slice(0,6);
    box.innerHTML=EDPH.length?'<p class="hint2">Photos libres prises près du lieu, pas forcément le lieu lui-même. Touche celle qui convient.</p><div class="phg">'+EDPH.map((x,i)=>'<button type="button" data-edphi="'+i+'" aria-label="Photo '+(i+1)+'"><img src="'+esc(x.img)+'" alt="" loading="lazy"></button>').join("")+'</div>':'<p class="hint2">Aucune photo libre près d’ici.</p>'}
  catch(e){console.warn("photos",e);if(ici())box.innerHTML='<p class="hint2">Recherche de photos impossible. Il faut du réseau.</p>'}}
/* le crédit suit la photo : il part dès qu'une autre est choisie (liste, adresse tapée, téléphone) */
function edCredit(c,img){const f=$("edF"),o=EDR&&EDR.o;if(!f||!o)return;const e=f.elements,url=e.ph.value==="url"?e.phu.value.trim():"";
  /* fiche déjà enregistrée avec une photo du web : sa dernière ligne « Photo : » est son crédit */
  if(o._cred===undefined&&!EDR.isNew&&/^https:/.test(o.ph||"")){const m=String(o.tip||"").match(/(?:^|\n)Photo : (.*)$/);o._cred=m?m[1]:"";o._cimg=o.ph}
  if(c){o._cimg=img;if(e.tip)e.tip.value=creditPhoto(e.tip.value,o._cred,c);o._cred=c}
  else if(o._cred&&url!==o._cimg){if(e.tip)e.tip.value=creditPhoto(e.tip.value,o._cred,"");o._cred=""}
  $("edPh")&&$("edPh").querySelectorAll("[data-edphi]").forEach(b=>b.setAttribute("aria-pressed",EDPH[+b.dataset.edphi].img===url))}
function edPhotoPrise(x){const f=$("edF");if(!f||!x)return;const e=f.elements;e.ph.value="url";e.phu.value=x.img;e.ph.dispatchEvent(new Event("change",{bubbles:true}));edCredit(x.c,x.img);SALE=true}
$("shB").addEventListener("change",e=>{if(e.target.closest("#edF")&&(e.target.name==="ph"||e.target.name==="phu"))edCredit()});
$("shB").addEventListener("click",e=>{const t=e.target.closest("[data-edph],[data-edphi],[data-navily]");if(!t||!$("edF"))return;e.preventDefault();e.stopImmediatePropagation();
  if(t.dataset.edph!=null)edPhotos();else if(t.dataset.edphi!=null)edPhotoPrise(EDPH[+t.dataset.edphi]);
  else{const nom=$("edF").elements.name.value.trim();if(!nom){toast("Mets d'abord le nom du lieu");return}
    /* Navily n'offre pas de recherche par lien : on passe par une recherche web, seul le nom part */
    window.open("https://www.google.com/search?q="+encodeURIComponent("navily "+nom),"_blank","noopener")}},true);
/* le nom du point de départ, tel qu'il s'écrit à l'écran */
const xpDepart=()=>BY[XP.near]?BY[XP.near].short:"ton point";
/* la fenêtre se ferme : une recherche ouverte depuis une escale (pas un point posé à la main) ne laisse pas d'épingle */
function xpFerme(){XP.spot=null;if(XP.auto&&XP.pin){XP.auto=false;pinEnd()}}
/* Complète les résultats après leur affichage : page Wikipédia du lieu s'il en a une, sinon une
   photo libre de Wikimedia Commons prise à moins de 150 m, signalée comme telle. Quatre requêtes à
   la fois ; chaque fiche est redessinée seule, pour ne pas faire sauter la liste. */
async function enrich(){const file=XP.res.filter(r=>!r.done&&!r.doing);
  const un=async()=>{for(let r;(r=file.shift());){if(!XP.res.includes(r))continue;r.doing=true;r.fail=false;
    if(r.wp&&(!r.img||!r.note)){const w=await wikiSum(r.wp);if(w){r.note=r.note||w.note;r.img=r.img||w.img;r.url=r.url||w.url}else r.fail=true}
    /* à 150 m du lieu, sinon une vue du coin (800 m, puis 4 km), de préférence pas déjà montrée */
    if(!r.img)try{let ph,prem,d=0;for(const ray of[150,800,4000]){const L=await commonsNear(+r.la.toFixed(ray>150?3:5),+r.lo.toFixed(ray>150?3:5),ray),pris=new Set(XP.res.map(x=>x.img));
        if(L[0]&&!prem){prem=L[0];d=ray}ph=L.find(p=>!pris.has(p.img));if(ph){d=ray;break}}
      ph=ph||prem;if(ph){r.img=ph.img;r.imgc=ph.c;r.autour=true;r.loin=d>150}}catch(e){console.warn("photo",e);r.fail=true}
    r.doing=false;r.done=!r.fail;const i=XP.res.indexOf(r),el=$("xpi"+i);if(i>=0&&el)el.outerHTML=xpItem(r,i)}};
  await Promise.all([un(),un()])}
/* Distance d'un lieu : depuis le point de départ s'il y en a un, sinon depuis l'escale la plus proche, nommée. */
function xpLoin(r){const d=XP.pin||XP.ctr;if(d){const m=distNm(d,[r.la,r.lo]);return m<.25?"tout près":fmt(m)+" MN"}
  let s=null,m=1e9;STOPS.forEach(x=>{if(x.day==="long")return;const n=distNm([x.la,x.lo],[r.la,r.lo]);if(n<m){m=n;s=x}});
  return s?fmt(m)+" MN de "+stopLbl(s):""}
/* une ligne par lieu : nom, distance et « Choisir » ; le reste (texte, liens) se déplie */
function xpItem(r,i){const c=r.port?["⚓","Port, marina"]:ICAT[r.cat]||ICAT.autre,dup=!XP.spot&&DATA.ideas.some(x=>x.t.toLowerCase()===r.t.toLowerCase());
  return'<div class="xpi" id="xpi'+i+'">'+(r.img?'<img src="'+esc(r.img)+'" alt="" loading="lazy">':'<span class="xpe">'+c[0]+'</span>')+'<div class="xpt"><b>'+(XP.pin?(i+1)+'. ':'')+esc(r.t)+'</b><span class="xpd">'+esc(xpLoin(r))+'</span><span>'+esc([c[1],r.sub].filter(Boolean).join(" · "))+'</span>'+
  '<small class="xpcr">'+(r.img?"Photo : "+esc(r.imgc||"Wikipédia / Wikimedia Commons")+(r.loin?" · vue du coin, pas ce lieu":r.autour?" · prise à proximité, pas forcément ce lieu":""):r.done?"Pas de photo libre par ici.":r.fail?"Photo pas reçue (banque d’images occupée ou réseau faible).":"Recherche d'une photo…")+'</small></div>'+
  '<button class="btn sm" data-xi="'+i+'"'+(dup?' disabled':'')+'>'+(dup?"Déjà proposé":"Choisir")+'</button>'+
  '<details class="xpdet"><summary>Détails et avis</summary>'+(r.note?'<p>'+esc(r.note)+'</p>':r.done?'<p class="xpno">Pas de description publiée.</p>':'')+'<div class="pa"><a class="btn s sm" href="'+esc(gmapsLieu(r.t,r.adr,r.la,r.lo))+'" target="_blank" rel="noopener">Google Maps ↗</a>'+(/^https?:\/\//.test(premierSite(r.web))?'<a class="btn s sm" href="'+esc(premierSite(r.web))+'" target="_blank" rel="noopener">Site ↗</a>':'')+(r.url?'<a class="btn s sm" href="'+esc(r.url)+'" target="_blank" rel="noopener">Wikipédia ↗</a>':'')+'</div></details></div>'}
const XP_ERR="Recherche impossible pour l'instant. Il faut du réseau.";
const XP_RETRY='<button type="button" class="btn s xpmap" data-xr>↻ Réessayer</button>';
/* une source a répondu et une autre non (#356) : ce qui est arrivé reste affiché, en le disant */
const XP_PART="Liste incomplète : une recherche n’a pas répondu (réseau faible ou service occupé), des lieux peuvent manquer.";
function xpResults(){if(XP.busy)return'<p class="hint2">Recherche…</p>';if(XP.err&&!(XP.pin&&XP.res.length))return'<div class="note">'+esc(XP.err)+'</div>'+XP_RETRY+xpQuandMeme();
  return(XP.part&&!XP.err?'<div class="note">'+esc(XP_PART)+'</div>'+XP_RETRY:'')+xpListe()}
/* ce qui est cherché, et jusqu'où : dit au-dessus de la liste */
function xpTitre(){const n=XP.res.length,l=n+" lieu"+(n>1?"x":"");
  if(XP.pin)return l+" à moins de "+XP.r+" MN de "+xpDepart();
  return XP.q?l+" dans toute la zone du voyage"+(XP.ctr?", depuis "+xpDepart():""):l}
const xpBande=()=>'<p class="xpb"><b>'+esc(xpTitre())+'</b><span>à vol d’oiseau</span></p>';
/* « Proposer quand même » : le nom tapé ne doit pas se perdre parce que les cartes libres l'ignorent */
const xpQuandMeme=()=>XP.q?'<button type="button" class="btn xpmap" '+(XP.spot?'data-xmap>📍 Placer « '+esc(XP.q)+' » sur la carte':'data-xn="q">Proposer « '+esc(XP.q)+' » quand même')+'</button>':'';
const xpPlusLoin=()=>XP.pin&&XP.r<XP_RMAX&&!XP.busy?'<button type="button" class="btn s xpmap" data-xl>Chercher plus loin ('+XP_RMAX+' MN)</button>':'';
function xpListe(){
  if(XP.q&&!XP.res.length)return'<div class="empty">Rien trouvé pour « '+esc(XP.q)+' », même dans toute la zone du voyage.</div>'+xpQuandMeme();
  if(XP.pin&&XP.res.length)return(XP.err?'<div class="note">'+esc(XP.err)+'</div>'+XP_RETRY:'')+xpBande()+(XP.spot?'':'<button type="button" class="btn s xpmap" data-xm>🗺️ Voir les '+XP.res.length+' lieux sur la carte</button>')+'<div class="xpl">'+XP.res.map(xpItem).join("")+'</div>'+xpPlusLoin();
  if(XP.pin&&XP.f&&!XP.res.length)return'<div class="empty">Rien de ce genre à moins de '+XP.r+' MN. '+(XP.f==="libre"?"Vide le champ « Autre genre » et valide":"Retouche le genre")+' pour tout revoir.</div>'+xpPlusLoin();
  if(XP.pin)return'<div class="empty">Rien trouvé à moins de '+XP.r+' MN de '+esc(xpDepart())+'.</div>'+xpPlusLoin();
  if(!XP.res.length)return XP.browse?'<div class="empty">Rien trouvé ici. Essaie un autre endroit.</div>':'';
  return xpBande()+'<div class="xpl">'+XP.res.map(xpItem).join("")+'</div>'}
function renderExplore(){const stops=STOPS.filter(s=>s.day!=="long").slice().sort((a,b)=>a.short.localeCompare(b.short,"fr"));
  const ici=(XP.pin||XP.ctr)&&!BY[XP.near],depart=XP.pin||XP.ctr?XP.near:"";
  let h=(!XP.spot&&xpAttend()?'<button type="button" class="btn s" data-xb>✍️ Revenir à mon idée</button>':'')+'<div class="edh'+(XP.spot?' sk':'')+'"><h2>'+(XP.spot?"Nouveau spot":"Proposer un lieu")+'</h2>'+(XP.spot?'<p><b>Pour '+esc(jourCourt(XP.spot.id))+'</b></p>':XP.from&&DAY[XP.from]?'<p><b>Pour '+esc(jourCourt(XP.from))+'</b></p>':'')+
    '<div class="xpc"><label>Autour de<select id="xpNear"><option value="">Toute la zone</option>'+(ici?'<option value="__ici" selected>📍 Ton point</option>':'')+(XP.spot?'':'<option value="__pin">📍 Un point sur la carte</option>')+stops.map(s=>'<option value="'+s.id+'"'+(s.id===depart?" selected":"")+'>'+esc(s.short)+'</option>').join("")+'</select></label></div></div><div class="edb">';
  h+='<div class="note" id="xpOff" role="status"'+(navigator.onLine===false?'':' hidden')+'>Pas de réseau : pas de recherche. '+(XP.spot?"Tu peux placer le spot sur la carte.":"Tu peux quand même proposer, ta proposition partira au retour du réseau.")+'</div>';
  /* .xpm : tant qu'on cherche autour d'un point, la fenêtre laisse la carte visible au-dessus d'elle */
  h+='<form class="xpf'+(XP.pin?' xpm':'')+'" id="xpF" autocomplete="off"><input id="xpQ" name="q" value="'+esc(XP.q)+'" placeholder="Nom d’un resto, d’une plage, d’un village…" autocomplete="off" enterkeyhint="search"><div id="xpS"></div></form>';
  h+='<div class="tg2 xpcat">'+Object.keys(xpGenres()).map(k=>'<button type="button" class="'+((XP.pin?XP.f===k:XP.browse&&XP.cat===k&&!XP.q)?"on":"")+'" data-xc="'+k+'">'+xpGenres()[k][0]+'</button>').join("")+'</div>';
  h+='<div id="xpR">'+(XP.q?xpResults():'')+'</div>';
  if(!XP.q)h+=xpResults();
  const libre=XP.pin?XP.f==="libre":XP.cat==="libre"&&XP.browse&&!XP.q;
  h+='<form class="xpg" id="xpG" autocomplete="off"><input name="g" id="xpGQ" maxlength="40" value="'+(libre?esc(XP.lib):"")+'" placeholder="Autre genre : plongée, crêpes…" aria-label="Autre genre à chercher" enterkeyhint="search"'+(libre?' class="on"':'')+'><button class="btn s">Chercher</button></form>';
  h+='<h3 class="sec">Pas dans la liste ?</h3>'+(XP.spot?'':'<button type="button" class="btn s xpmap" data-xn>✍️ Écrire sans chercher</button>')+'<button type="button" class="btn s xpmap" data-xmap>📍 Montrer l’endroit sur la carte</button>';
  h+='<p class="hint2">Avis des visiteurs : « Détails et avis ». Données © contributeurs OpenStreetMap, textes et photos Wikipédia / Wikimedia Commons.</p><div class="acts"><button type="button" class="btn s" data-xx>Fermer</button></div></div>';
  /* la fenêtre n'est plus la fiche d'avant : sinon un programme reçu la rouvre par-dessus la liste (#247) */
  /* les résultats arrivent pendant qu'on tape : le nom en cours et le clavier restent (#647) */
  const av=$("sheet").classList.contains("on")&&$("xpQ"),tape=av&&(av.value!==av.defaultValue&&av.value.trim()!==XP.q||!XP.q&&!av.value&&document.activeElement===av)?{v:av.value,f:document.activeElement===av,a:av.selectionStart,b:av.selectionEnd}:null;
  S.sheetId=null;$("shB").innerHTML=h;$("sheet").classList.add("on");$("scrim").classList.add("on");pinBar();
  if(tape){const q=$("xpQ");q.value=tape.v;if(tape.f){q.focus({preventScroll:true});q.setSelectionRange(tape.a,tape.b)}showSug()}if(!XP.busy)enrich()}
let xpLast=0,acT=0,acN=0;
function showSug(){const s=$("xpS");if(!s)return;s.innerHTML=XP.sug.length?'<ul class="xps">'+XP.sug.map((r,i)=>{const c=ICAT[r.cat]||ICAT.autre,ns=nearStop(r.la,r.lo);return'<li><button type="button" data-xs="'+i+'"><span>'+c[0]+'</span><b>'+esc(r.t)+'</b><small>'+esc([r.sub,ns&&!(r.sub||"").includes(ns.short)?"près de "+stopLbl(ns):""].filter(Boolean).join(" · "))+'</small></button></li>'}).join("")+'</ul>':''}
function onXpInput(v){clearTimeout(acT);v=v.trim();if(v.length<3){XP.sug=[];showSug();return}const n=++acN;
  acT=setTimeout(async()=>{try{const R=await photon(v);if(n!==acN)return;XP.sug=R.slice(0,8);showSug()}catch(e){console.warn("suggestions",e)}},350)}
/* ---------- autour d'un point posé sur la carte (ticket #34) ----------
   Rien n'est enregistré : le point et les lieux trouvés restent en mémoire tant que la recherche est
   ouverte. Mêmes sources libres que la recherche (Wikipédia, OpenStreetMap), une requête à la fois par service. */
const PIN_ERR="Il faut du réseau pour chercher autour de ton point. Le point reste sur la carte : réessaie dès que le réseau revient.";
const PIN_GKO="Ce genre n’a pas pu être cherché (réseau faible ou service occupé). Réessaie.";
/* sur téléphone les cartes du bas prennent la moitié de l'écran : on les replie pendant la recherche
   autour d'un point, et on les rouvre à la fin si c'est nous qui les avons repliées */
let pinMini=false;
function pinAt(la,lo,escale,spot){spot=spot||(xpOpen()?XP.spot:null); /* une recherche lancée carte seule n'hérite pas d'un spot abandonné */usage("explorer");if(!desk()&&!S.mini){dockMini(true);pinMini=true}XP={...XP,spot,pin:[la,lo],ctr:null,near:escale||"",auto:!!escale,r:XP_R,q:"",res:[],all:[],f:"",sug:[],browse:true,fit:true};syncVue();S.touched=false;goV(centerOn(la,lo,5));runPin()}
/* la carte cadre le cercle de recherche dans la place laissée au-dessus de la fenêtre */
function xpCadre(){if(!XP.pin||!S.vb)return;if(desk()){goV(pinFit([XP.pin,...XP.res.map(r=>[r.la,r.lo])]));return}
  const[W]=size(),r=svg.getBoundingClientRect(),H=$("sheet").getBoundingClientRect().top-r.top;if(H<120)return;
  const c=P(XP.pin[0],XP.pin[1]),n=P(XP.pin[0]+XP.r/60,XP.pin[1]),R=Math.abs(c[1]-n[1]),w=2*R*W/Math.max(80,Math.min(W,H)-40);
  goV({x:c[0]-w/2,y:c[1]-H/2*w/W,w})}
/* annuler le placement rouvre la recherche si une saisie l'attend : sinon elle deviendrait introuvable (#327) */
function startPin(){startPlacing("Touche la carte à l'endroit à explorer",(la,lo)=>pinAt(la,lo),xpOpen()?renderExplore:null,{direct:true})}
/* depuis la carte : le bouton, ou un doigt tenu 0,6 s sans bouger (comme dans les applis de cartes).
   Jamais pour un visiteur. */
const pinOk=()=>!!TK&&!VIS;
/* la loupe ouvre la recherche par nom (#474) : « autour d'un point de la carte » y est proposé juste dessous */
/* l'ancien bouton loupe, gardé caché : le seul bouton « Proposer » de la carte (#ideaB) le remplace */
$("pinB").onclick=()=>{if(S.placing)return;openExplore()};
/* le réseau revient ou s'en va pendant que la recherche est ouverte : la mention suit */
["online","offline"].forEach(t=>addEventListener(t,()=>{const n=$("xpOff");if(n)n.hidden=navigator.onLine!==false}));
let holdT=0;
function holdEnd(){clearTimeout(holdT);holdT=0}
function holdStart(e){holdEnd();if(!pinOk()||S.placing||S.editing||ptrs.size!==1||e.pointerType==="mouse"||e.target.closest("[data-id],.xppin"))return;
  const x=e.clientX,y=e.clientY;
  holdT=setTimeout(()=>{if(ptrs.size!==1||moved>=7||!drag||S.placing)return;const r=svg.getBoundingClientRect(),k=S.vb.w/size()[0];
    drag=null;moved=99;if(navigator.vibrate)try{navigator.vibrate(30)}catch(_){}
    if(!(XP.brouillon&&XP.sale))XP.from=""; /* une recherche lancée de la carte ne garde pas le jour d'une précédente (#316), sauf saisie en attente (#327) */
    const[la,lo]=carteLL(S.vb.x+(x-r.left)*k,S.vb.y+(y-r.top)*k);pinAt(+la.toFixed(5),+lo.toFixed(5))},600)}
svg.addEventListener("contextmenu",e=>e.preventDefault());
let pinN=0;
/* la liste n'est redessinée que si elle est encore à l'écran : sinon la fenêtre se rouvrirait seule */
const xpOpen=()=>!!$("xpF")&&$("sheet").classList.contains("on");
async function runPin(){const here=XP.pin,n=++pinN,g=XP.f&&!PIN_G[XP.f]?XP.f:"",/* le genre demandé à cette recherche */fin=()=>n===pinN&&XP.pin===here;if(!here)return;
  XP.busy=true;XP.err="";XP.part=false;if(xpOpen())renderExplore();pinBar();draw();
  let W=[],O=[],G=[],ok=0,gko=false,rate=false; /* rate : une source en panne, la liste n'est pas sûre */
  if(navigator.onLine!==false){const[la,lo]=here,box=boiteAutour(la,lo,XP.r);
    /* les deux services sont interrogés chacun de son côté : un muet ne retient pas l'autre (#356) */
    const wiki=async()=>{try{W=await wikiNear(la,lo,"fr");ok++}catch(e){rate=true;console.warn("autour",e)}};
    const osm=async()=>{let su=!g,muet=false;
      for(const q of(g?[genreQ(g)]:[]).concat("restaurant","beach","bar",XP.spot?["marina","bay"]:[])){
        if(muet&&!NOMI.has(nomiUrl(q,box)))continue; /* après un silence, plus rien ne part : seul le gardé est relu (#379) */
        /* la pause d'une seconde ne sert qu'à ce qui part vraiment : pas à une réponse gardée */
        if(!NOMI.has(nomiUrl(q,box))){const wait=Math.max(0,1100-(Date.now()-xpLast));if(wait)await new Promise(r=>setTimeout(r,wait));if(!fin())return;xpLast=Date.now()}
        const genre=g&&q===genreQ(g);
        try{const L=await nomi(q,box);ok++;if(genre){G=L.map(x=>({...x,g}));su=true}else O=O.concat(L)}
        catch(e){console.warn("autour",e);if(!genre)rate=true;if(abandon(e)){rate=true;muet=true} /* muet : pas dix secondes de plus par demande */}}
      gko=!su};
    await Promise.all([wiki(),osm()])}
  if(!fin())return;
  if(ok)XP.all=sortByDist(G.concat(W,O),here,XP.r);pinFilter();XP.busy=false;XP.part=!!ok&&rate;if(!ok)XP.err=PIN_ERR;else if(gko){if(XP.f===g)XP.err=PIN_GKO /* filtre changé pendant la recherche : ce message ne le concerne plus */}else if(!XP.res.length&&!rate)usage("recherche");
  if(xpOpen())renderExplore();pinBar();
  /* premier résultat : on cadre le point et les lieux, sauf si la carte a été bougée entre-temps */
  if(XP.fit){XP.fit=false;if(!xpOpen()){if(!S.touched&&XP.res.length)goV(pinFit([here,...XP.res.map(r=>[r.la,r.lo])]));toast(XP.err||(XP.part?XP_PART:"Fais glisser l'épingle pour la déplacer"),5000)}else if(!S.touched)xpCadre()}
  draw()}
/* glisser l'épingle : les distances suivent le doigt, la recherche repart quand on la lâche */
function pinScreen(){const q=P(XP.pin[0],XP.pin[1]),r=svg.getBoundingClientRect(),k=S.vb.w/size()[0];return[r.left+(q[0]-S.vb.x)/k,r.top+(q[1]-S.vb.y)/k]}
function pinDrag(cx,cy){const r=svg.getBoundingClientRect(),k=S.vb.w/size()[0],x=S.vb.x+(cx-r.left)*k,y=S.vb.y+(cy-r.top)*k;
  XP.pin=carteLL(x,y).map(n=>+n.toFixed(5));XP.near="";XP.auto=false;XP.dragged=true;XP.fit=false;(XP.all||[]).forEach(o=>o.nm=distNm(XP.pin,[o.la,o.lo]));draw()}
function pinDrop(){if(!XP.dragged)return;XP.dragged=false;if(XP.pin){pinShow();runPin()}}
/* lâchée sous les cartes, sous les boutons ou hors champ : la carte glisse pour la remontrer */
function pinShow(){const[x,y]=pinScreen(),r=svg.getBoundingClientRect(),[W]=size(),[top,Ha]=freeH(),m=mapBtns(),lo=r.top+top+Ha;
  if(x>r.left+20&&x<r.right-20&&y>r.top+45&&y<lo&&!(x<m.right+20&&y<m.bottom+45))return;
  const q=P(XP.pin[0],XP.pin[1]),k=S.vb.w/W;goV({x:q[0]-W/2*k,y:q[1]-(top+Ha/2+20)*k,w:S.vb.w})}
/* le bas et le bord droit des boutons en haut à gauche de la carte */
function mapBtns(){const L=[...document.querySelectorAll(".mtl button")].map(b=>b.getBoundingClientRect()).filter(b=>b.height);return{bottom:Math.max(0,...L.map(b=>b.bottom)),right:Math.max(0,...L.map(b=>b.right))}}
/* cadre les points sous les boutons de la carte : l'épingle (45 px au-dessus de son point) reste
   à saisir. La largeur minimale est appliquée avant le centrage, sinon clampV décale la vue. */
function pinFit(pts){const q=pts.map(p=>P(p[0],p[1])),X=q.map(p=>p[0]),Y=q.map(p=>p[1]),x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y);
  const[W]=size(),[top,Ha]=freeH(),m=mapBtns().bottom-svg.getBoundingClientRect().top,
    T=Math.max(top,m+52),B=Math.max(T+60,top+Ha),w=Math.max(2,W*Math.max((x1-x0+1)/(W-60),(y1-y0+1)/(B-T)));
  return{x:(x0+x1)/2-w/2,y:(y0+y1)/2-(T+B)/2*w/W,w}}
/* les genres trient les lieux déjà trouvés : le point et les distances restent */
const PIN_G={resto:["resto"],bar:["bar"],plage:["plage","mouillage"],voir:["visite","rando"],port:[],baie:["mouillage"]};
function pinFilter(){XP.res=(XP.all||[]).filter(r=>!XP.f||(XP.f==="port"?r.port:PIN_G[XP.f]?PIN_G[XP.f].includes(r.cat):r.g===XP.f)).slice(0,30)}
/* changer de filtre sans rien redemander : le message du genre raté ne vaut plus (#379), « Il faut du réseau » reste */
function pinTri(f){XP.f=f;if(XP.err===PIN_GKO)XP.err="";pinFilter();renderExplore();draw()}
/* bandeau sur la carte : il permet de rouvrir la liste après l'avoir fermée pour regarder la carte */
function pinBar(){const b=$("xpB");b.classList.toggle("on",!!XP.pin&&!S.placing);if(XP.pin)$("xpBT").textContent="📍 "+(XP.busy?"Recherche…":XP.err&&(XP.err===PIN_ERR||!XP.res.length)?"Il faut du réseau":XP.res.length+" lieu"+(XP.res.length>1?"x":"")+(XP.part?" · incomplet":" autour"))}
function pinMap(){XP.auto=false;closeSheet();if(XP.pin){S.touched=false;goV(pinFit([XP.pin,...XP.res.map(r=>[r.la,r.lo])]))}draw()}
function pinEnd(){if(pinMini){pinMini=false;if(S.mini&&!(bas.matches&&!dockChoisi))dockMini(false)}pinN++;XP.pin=null;XP.res=[];XP.busy=false;syncVue();pinBar();draw()}
$("xpBL").onclick=()=>{if($("xpBL")&&XP.pin){renderExplore();if(XP.err&&navigator.onLine!==false)runPin()}};
/* la croix du bandeau termine la recherche : une saisie en attente revient à l'écran (#327) */
$("xpBX").onclick=()=>{if(XP.spot){spotJournee();return}pinEnd();if(xpAttend()&&!S.editing)xpReprend()};
/* repères du point et des lieux trouvés (numéros de la liste), ajoutés à la carte par draw() */
function xpMk(toS){if(!XP||!XP.pin||S.placing)return"";const p=toS(XP.pin[0],XP.pin[1]);
  /* les numéros, l'épingle et la portée du cercle passent avant les distances (#666) */
  const Q=XP.res.map(r=>toS(r.la,r.lo)),R=Math.abs(p[1]-toS(XP.pin[0]+XP.r/60,XP.pin[1])[1]);
  const pris=[...Q.map(q=>({x:q[0],y:q[1],w:22,h:22})),{x:p[0],y:p[1]-22,w:32,h:46},{x:p[0],y:p[1]+R,w:54,h:21}];
  const dist=placeEtiquettes(Q,pris).map((c,i)=>c?'<g class="xpkm">'+pillSvg(c[0],c[1],fmt(XP.res[i].nm)+" MN","#0a3b58")+'</g>':"");
  /* le cercle dit jusqu'où la recherche est allée */
  const cercle='<g pointer-events="none"><circle class="xpr" cx="'+p[0]+'" cy="'+p[1]+'" r="'+R+'" style="fill:#17a8bd14;stroke:#17a8bd;stroke-width:2;stroke-dasharray:6 5"/></g>'+pillSvg(p[0],p[1]+R,XP.r+" MN","#0a3b58");
  return cercle+XP.res.map((r,i)=>{const q=toS(r.la,r.lo);return'<g class="mk" data-id="xp:'+i+'" tabindex="0" role="button" aria-label="'+esc(r.t)+'"><circle class="hc" cx="'+q[0]+'" cy="'+q[1]+'" r="18"/><circle cx="'+q[0]+'" cy="'+q[1]+'" r="10" style="fill:'+PINK+';stroke:#fff;stroke-width:2"/><text x="'+q[0]+'" y="'+(q[1]+.5)+'" font-size="11" font-weight="900" text-anchor="middle" dominant-baseline="central" stroke-width="0" style="fill:#fff">'+(i+1)+'</text></g>'}).reverse().join("")+dist.join("")+
    /* la pointe marque le lieu exact ; zone de saisie large pour le doigt */
    '<g class="xppin" style="cursor:grab;pointer-events:all" aria-label="Ton épingle, à faire glisser"><circle cx="'+p[0]+'" cy="'+(p[1]-28)+'" r="19" style="fill:transparent"/>'+pinSvg(p)+'</g>'}
/* le dessin de l'épingle, pointe en p : commun à la recherche et au placement (#333) */
function pinSvg(p){return'<path d="M'+p[0]+' '+p[1]+'c-5 -11 -15 -16 -15 -28a15 15 0 1 1 30 0c0 12 -10 17 -15 28z" style="fill:#e5322d;stroke:#fff;stroke-width:2.5"/><circle cx="'+p[0]+'" cy="'+(p[1]-28)+'" r="5.5" style="fill:#fff"/>'}
async function runExplore(encore){if(XP.pin){XP.ctr=XP.pin;pinEnd()}const n=++pinN;
  /* « Réessayer » sur une liste incomplète : si rien ne répond cette fois, elle reste */
  const garde=encore&&XP.part?XP.res:null;XP.err="";XP.part=false;XP.sug=[];
  const echec=()=>{XP.busy=false;if(garde){XP.res=garde;XP.part=true;toast(XP_ERR,4000)}else{XP.res=[];XP.err=XP_ERR}};
  /* hors ligne : dit tout de suite, sans « Recherche… » ni attente */
  if(navigator.onLine===false){echec();renderExplore();return}
  XP.busy=true;renderExplore();
  const wait=Math.max(0,1100-(Date.now()-xpLast));if(wait)await new Promise(r=>setTimeout(r,wait));
  if(n!==pinN)return; /* une autre recherche l'a remplacée pendant l'attente : rien à envoyer */
  xpLast=Date.now();
  let rate=false; /* une source en panne : la liste n'est pas sûre */
  /* la demande suivante : si elle rate, on garde ce qui est déjà arrivé (#356) */
  const suite=async(f,L)=>{try{return await f()}catch(e){rate=true;console.warn("recherche",e);return L}};
  try{let R;
    /* au mot : le premier service muet ou en panne, on demande à l'autre */
    if(XP.q){const autre=nomi(XP.q,BOX).then(v=>({v}),e=>({e})); /* parti en même temps : deux services muets font dix secondes, pas vingt */
      R=await suite(()=>photon(XP.q),null);
      if(!R||!R.length){const x=await autre;if(!x.e)R=x.v;else if(!R)throw x.e;else{rate=true;console.warn("recherche",x.e)}}}
    else if(XP.cat==="voir"){const pts=STOPS.filter(s=>s.day!=="long"&&["nuit","port","base"].includes(s.type)).slice(0,8);
      /* quatre escales à la fois, comme les photos : une qui rate n'efface pas les autres ; si les premières
         restent muettes sans qu'aucune ait répondu, on n'attend pas dix secondes de plus (#356) */
      const L=[];let k=0,su=false,muet=false;
      const un=async()=>{for(let i;(su||!muet)&&(i=k++)<pts.length;)try{L[i]={value:await wikiNear(pts[i].la,pts[i].lo,"fr")};su=true}
        catch(e){L[i]={status:"rejected",reason:e};if(abandon(e))muet=true}};
      await Promise.all([un(),un(),un(),un()]);
      if(!su)throw L[0].reason;if(k<pts.length)rate=true;
      R=[];L.forEach(x=>{if(x.status==="rejected"){rate=true;console.warn("recherche",x.reason)}else x.value.forEach(y=>{if(!R.some(z=>z.t===y.t))R.push(y)})});}
    else{R=await nomi(genreQ(XP.cat),BOX);if(XP.cat==="bar"){await new Promise(r=>setTimeout(r,1100));if(n!==pinN)return;xpLast=Date.now();R=R.concat(await suite(()=>nomi("cafe",BOX),[]))}
      if(!XP.spot)R=R.filter(x=>nearStop(x.la,x.lo))} /* un nouveau spot peut être loin de toute escale */
    if(XP.ctr)R.sort((a,b)=>distNm(XP.ctr,[a.la,a.lo])-distNm(XP.ctr,[b.la,b.lo]));
    if(n!==pinN)return;XP.res=garde&&rate&&!R.length?garde:R.slice(0,30);XP.part=rate}catch(e){if(n!==pinN)return;console.warn("recherche",e);echec()}
  if(!XP.err&&!XP.res.length&&!rate&&!XP.part)usage("recherche"); /* une panne n'est pas « rien trouvé » */
  XP.busy=false;if(xpOpen())renderExplore()}
/* seul le dernier lieu touché compte, et plus aucun si la recherche a été fermée pendant le chargement (#327) */
let pickN=0;
async function pickExplore(r){if(XP.spot){spotPris(r);return}const n=++pickN,ouvert=xpOpen();let x={...r};if(r.wp&&(!r.img||!r.note)){const w=await wikiSum(r.wp);if(w)x={...x,note:x.note||w.note,img:x.img||w.img,url:x.url||w.url}}
  if(n!==pickN||ouvert&&!xpOpen())return;
  const ns=nearStop(x.la,x.lo),near=ns?ns.id:BY[XP.near]?XP.near:"";
  /* cherché depuis une journée : le jour et le retour à la liste suivent le lieu choisi (#316) */
  const saisie=XP.deFiche&&XP.brouillon,b=saisie||{},jour=XP.from?{from:XP.from,day:b.day===undefined?XP.from:b.day}:saisie&&b.day?{day:b.day}:{};
  /* ce qui était déjà saisi (type, lien, photo, « pourquoi ») passe devant ce que dit le lieu (#327) */
  const lieu={note:x.note||"",url:x.url||premierSite(x.web)||gmapsLieu(x.t,x.adr,x.la,x.lo),img:/^https:\/\//.test(x.img||"")?x.img:"",imgc:x.img?((x.imgc||"Wikipédia / Wikimedia Commons")+(x.loin?" (vue du coin)":x.autour?" (prise à proximité)":"")).slice(0,160):""};
  needMe(()=>{ideaForm({...jour,...lieuDansSaisie(b,lieu),t:x.t.slice(0,70),cat:x.cat,near,la:+x.la.toFixed(5),lo:+x.lo.toFixed(5)});
    /* la saisie est repassée dans le formulaire : fermer redemande, et la recherche ne la rend pas deux fois */
    if(saisie){SALE=true;XP.brouillon=null}})}
/* ---------- la saisie mise de côté pendant une recherche depuis une journée (#316, #327) ---------- */
/* fermer la recherche (✕, « Fermer », à côté, Échap, glisser, « retour ») revient à l'idée commencée ;
   rien de saisi : la recherche se ferme comme avant */
function xpRetour(){if(xpOpen()&&XP.spot){spotJournee();return true}if(!(xpOpen()&&xpAttend()))return false;xpReprend();return true}
function xpReprend(){const d=XP.brouillon;XP.brouillon=null;if(d){ideaForm(d);SALE=true}}
$("shB").addEventListener("click",e=>{const t=e.target.closest("[data-xc],[data-xi],[data-xx],[data-xs],[data-xm],[data-xr],[data-xl],[data-xn],[data-xmap]");if(!t||!$("xpF"))return;e.stopImmediatePropagation();
  if(t.dataset.xm!=null){pinMap();return}
  if(t.dataset.xr!=null){if(XP.pin)runPin();else runExplore(true);return}
  if(t.dataset.xl!=null){XP.r=XP_RMAX;XP.fit=true;S.touched=false;runPin();return}
  if(t.dataset.xn!=null){xpEcrire(t.dataset.xn==="q");return}
  if(t.dataset.xmap!=null){if(XP.spot)spotPlacer(XP.spot,String(($("xpQ")||{}).value||XP.q).trim().slice(0,70));else xpPlacer();return}
  if(t.dataset.xs!=null){const r=XP.sug[+t.dataset.xs];XP.sug=[];if(r)pickExplore(r)}
  else if(t.dataset.xc&&XP.pin){const f=XP.f===t.dataset.xc?"":t.dataset.xc;if(f&&!PIN_G[f]){XP.f=f;runPin()}else pinTri(f)}
  else if(t.dataset.xc&&XP.ctr){const f=t.dataset.xc;pinAt(XP.ctr[0],XP.ctr[1],XP.near);XP.f=f;if(PIN_G[f])renderExplore();else runPin()}
  else if(t.dataset.xc){XP.cat=t.dataset.xc;XP.q="";XP.browse=true;runExplore()}else if(t.dataset.xi!=null){pickExplore(XP.res[+t.dataset.xi])}else closeSheet()},true);
/* écrire soi-même : le jour, l'escale ou le point de départ et le nom déjà tapé suivent dans la fiche.
   Le mot cherché ne remplace pas toujours le « Quoi » d'une saisie venue de la fiche : motRemplaceNom (core.js, #528). */
const xpNom=(b,nom,quandMeme)=>motRemplaceNom(b&&b.t,nom,XP,quandMeme)?{t:nom}:{};
function xpEcrire(cherche){const b=XP.brouillon,from=XP.from,o=XP.pin||XP.ctr,pt=o&&!BY[XP.near]?{la:o[0],lo:o[1]}:{},near=BY[XP.near]?XP.near:"",nom=String(($("xpQ")||{}).value||XP.q).trim().slice(0,70);
  needMe(()=>{if(b&&XP.deFiche){XP.brouillon=null;ideaForm({...b,...pt,...xpNom(b,nom,cherche)});SALE=true;return}
    ideaForm({near,...(from?{from,day:from}:{}),...(nom?{t:nom}:{}),...pt});if(nom)SALE=true})}
/* montrer l'endroit : la carte prend la place, puis la fiche s'ouvre avec le nom, le jour et ce point ; « Annuler » revient à l'écran.
   La saisie venue de la fiche reste en attente tant que le point n'est pas posé : quitter en route ne la perd pas. */
function xpPlacer(){const b=XP.deFiche?XP.brouillon:null,sale=XP.sale,from=XP.from,near=BY[XP.near]?XP.near:"",nom=String(($("xpQ")||{}).value||XP.q).trim().slice(0,70),titre=xpNom(b,nom); /* avant pinEnd, qui change XP */
  needMe(()=>{XP.auto=false;if(XP.pin)pinEnd();
    startIdeaPlacing({...(b||{near,...(from?{from,day:from}:{})}),...titre},()=>{openExplore(near,from);if(b){XP.brouillon=b;XP.sale=sale;XP.deFiche=true}renderExplore()},
      ()=>{if(b)XP.brouillon=null;if(b&&sale||nom)SALE=true})})}
/* genre saisi à la main */
$("shB").addEventListener("submit",e=>{if(e.target.id!=="xpG")return;e.preventDefault();e.stopImmediatePropagation();
  const v=String(new FormData(e.target).get("g")||"").trim().slice(0,40);if(!v){if(XP.pin&&XP.f)pinTri("");return}XP.lib=v;XP.q="";
  /* après une recherche par nom autour d'un point, le genre revient autour de ce point, comme les boutons */
  if(!XP.pin&&XP.ctr)pinAt(XP.ctr[0],XP.ctr[1],XP.near);
  if(XP.pin){XP.f="libre";runPin()}else{XP.cat="libre";XP.browse=true;runExplore()}},true);
$("shB").addEventListener("submit",e=>{if(e.target.id!=="xpF")return;e.preventDefault();e.stopImmediatePropagation();XP.q=String(new FormData(e.target).get("q")||"").trim();runExplore()},true);
$("shB").addEventListener("change",e=>{if(e.target.id==="xpNear"){const v=e.target.value;if(v==="__pin"){startPin();return}if(v==="__ici")return;XP.q="";const s=BY[v];
  if(s){pinAt(s.la,s.lo,s.id);return}
  if(XP.pin)pinEnd();XP.near="";XP.ctr=null;XP.res=[];XP.err="";XP.browse=false;renderExplore()}});
$("shB").addEventListener("input",e=>{if(e.target.id==="xpQ")onXpInput(e.target.value)});
$("shB").addEventListener("click",e=>{const t=e.target.closest("[data-a3]");if(!t)return;e.stopImmediatePropagation();
  /* sans réseau, la recherche est impossible : on reste dans le formulaire, avec ce qui est tapé, que l'idée ait un jour ou non (#520) */
  if(!navigator.onLine){toast("Sans réseau, pas de recherche : écris ton idée ici",4000);return}
  /* la saisie est mise de côté, avec son jour et son point (#316, #642) ; une autre qui attendait n'est pas remplacée sans le dire (#327) */
  if(XP.brouillon&&XP.sale&&!confirm("Une autre idée commencée attend. La remplacer par celle-ci ?"))return;
  const d=readIdea(),sale=SALE;SALE=false;openExplore(d.near,d.from);XP.brouillon=d;XP.sale=sale;XP.deFiche=true; /* la recherche continue cette saisie */
  if(d.la!=null&&!BY[d.near])pinAt(d.la,d.lo);renderExplore()},true);
$("shB").addEventListener("click",e=>{if(!e.target.closest("[data-xb]"))return;e.stopImmediatePropagation();xpReprend()},true);
$("shB").addEventListener("click",e=>{const t=e.target.closest("[data-a3n]");if(!t)return;e.stopImmediatePropagation();needMe(()=>openExplore(t.dataset.a3n))},true);
if(TK&&!VIS)setTimeout(showNews,0);

/* ---------- photo d'une idée : Wikimedia Commons autour du lieu, ou la sienne ---------- */
function phPrev(img,c){return img&&okImg(img)?'<div class="php"><img src="'+esc(img)+'" alt=""><span>'+esc(c||"")+'</span></div>':'<p class="hint2" style="margin:0">Pas encore de photo.</p>'}
function setPh(img,c){const f=$("ideaF");if(!f)return;SALE=true;f.elements.img.value=img||"";f.elements.imgc.value=c||"";$("phPrev").innerHTML=phPrev(img,c);$("phPick").innerHTML=""}
const strip=h=>String(h||"").replace(/<[^>]*>/g,"").replace(/\s+/g," ").trim();
let PHL=[];
/* Wikimedia signale ses erreurs dans une réponse 200 : on réessaie deux fois, puis on le dit.
   Les réponses réussies sont gardées le temps de la visite (les restos d'un village partagent la même). */
const WM=new Map();
async function wmJson(u){if(WM.has(u))return WM.get(u);
  for(let essai=0;;essai++){const res=await lire(u);if(!res.ok&&res.status!==429&&res.status!==503)throw new Error("Wikimedia "+res.status);const j=res.ok?res.j:{error:{code:res.status}};
    if(!j.error){WM.set(u,j);return j}
    if(essai>1)throw new Error("Wikimedia "+j.error.code);await new Promise(r=>setTimeout(r,1500*(essai+1)))}}
async function commonsNear(la,lo,r){const u="https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch&ggsnamespace=6&ggscoord="+la+"%7C"+lo+"&ggsradius="+r+"&ggslimit=30&prop=imageinfo&iiprop=url%7Cextmetadata%7Cmime&iiurlwidth=800";
  const j=await wmJson(u);
  return Object.values(j.query&&j.query.pages||{}).map(p=>{const ii=p.imageinfo&&p.imageinfo[0];if(!ii||!/jpeg|png/.test(ii.mime||""))return null;const m=ii.extmetadata||{};return{img:ii.thumburl||ii.url,c:(strip(m.Artist&&m.Artist.value)||"auteur inconnu").slice(0,80)+" · Wikimedia Commons"+(m.LicenseShortName?" ("+strip(m.LicenseShortName.value)+")":"")}}).filter(x=>x&&/^https:\/\//.test(x.img))}
async function pickNear(){const d=readIdea(),box=$("phPick");let la=d.la,lo=d.lo;if(la==null&&BY[d.near]){la=BY[d.near].la;lo=BY[d.near].lo}
  if(la==null){box.innerHTML='<p class="hint2">Choisis d\'abord une escale ou place l\'idée sur la carte.</p>';return}
  box.innerHTML='<p class="hint2">Recherche de photos autour…</p>';
  try{let L=await commonsNear(la,lo,800);if(L.length<6)L=L.concat((await commonsNear(la,lo,4000)).filter(x=>!L.some(y=>y.img===x.img)));PHL=L.slice(0,24);
    box.innerHTML=PHL.length?'<p class="hint2">Photos prises près du lieu (Wikimedia Commons). Touche celle qui convient.</p><div class="phg">'+PHL.map((x,i)=>'<button type="button" data-phi="'+i+'"><img src="'+esc(x.img)+'" alt="" loading="lazy"></button>').join("")+'</div>':'<p class="hint2">Aucune photo publiée près d\'ici. Ajoute la tienne avec « Ma photo ».</p>'}
  catch(e){console.warn("recherche",e);box.innerHTML='<p class="hint2">Recherche impossible. Il faut du réseau.</p>'}}
/* Photos choisies sur le téléphone : réduites à 900 px en JPEG (moins de 240 000 caractères).
   Certains Android (et les iPhone) enregistrent en HEIF, que Chrome ne sait pas lire : dans ce
   cas seulement on charge le décodeur libheif (LGPL, vendor/), gardé hors ligne par le service
   worker. */
function isHeif(buf){const b=new Uint8Array(buf,0,Math.min(12,buf.byteLength));return b.length===12&&String.fromCharCode(...b.slice(4,8))==="ftyp"&&/^(hei|hev|mif1|msf1)/.test(String.fromCharCode(...b.slice(8,12)))}
let HEIF=null;
function heifLib(){return HEIF||(HEIF=new Promise((ok,ko)=>{const s=document.createElement("script");s.src=(window.DEMO_RACINE||"")+"vendor/libheif-bundle.js";
  s.onload=()=>{Promise.resolve(typeof window.libheif==="function"?window.libheif():window.libheif).then(ok,ko)};s.onerror=()=>{HEIF=null;s.remove();ko(new Error("décodeur HEIF indisponible"))};document.head.appendChild(s)}))}
async function heifCanvas(buf){const lib=await heifLib(),img=new lib.HeifDecoder().decode(new Uint8Array(buf))[0];if(!img)throw new Error("HEIF illisible");
  const c=document.createElement("canvas");c.width=img.get_width();c.height=img.get_height();const x=c.getContext("2d"),d=x.createImageData(c.width,c.height);
  await new Promise((ok,ko)=>img.display(d,r=>r?ok():ko(new Error("HEIF illisible"))));x.putImageData(d,0,0);return c}
const loadImg=file=>new Promise((ok,ko)=>{const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{URL.revokeObjectURL(u);ok(im)};im.onerror=()=>{URL.revokeObjectURL(u);ko(new Error("image"))};im.src=u});
/* cote et max : réglage des idées et du carnet par défaut ; les photos du bateau, vues en grand, en demandent plus (#299).
   Au-delà de 900 points, une image encore trop lourde est aussi rétrécie, sinon le filtre la refuserait à la lecture. */
function toJpeg(src,cote=900,max=240000){let w=src.naturalWidth||src.width,h=src.naturalHeight||src.height;const k=Math.min(1,cote/Math.max(w,h));w=Math.round(w*k);h=Math.round(h*k);
  const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d").drawImage(src,0,0,w,h);let q=.72,out=c.toDataURL("image/jpeg",q);while(out.length>max&&q>.35){q-=.1;out=c.toDataURL("image/jpeg",q)}return cote>900&&out.length>max?toJpeg(src,Math.round(cote*.8),max):out}
async function shrink(file,cote,max){let src;
  try{src=await loadImg(file)}catch(err){const buf=await file.arrayBuffer();if(!isHeif(buf))throw err;src=await heifCanvas(buf)}
  return toJpeg(src,cote,max)}
const PHERR="Impossible de lire cette photo. Essaie-en une autre, ou une capture d'écran de la photo.";
$("shB").addEventListener("click",e=>{const t=e.target.closest("[data-ph],[data-phi]");if(!t||!$("ideaF"))return;e.preventDefault();e.stopImmediatePropagation();
  if(t.dataset.phi!=null){const x=PHL[+t.dataset.phi];if(x)setPh(x.img,x.c)}else if(t.dataset.ph==="near")pickNear();else if(t.dataset.ph==="none")setPh("","")},true);
$("shB").addEventListener("change",async e=>{if(e.target.id!=="phFile"||!e.target.files[0])return;
  const f=$("ideaF"),file=e.target.files[0],go=f.querySelector(".acts .btn:not(.s)");e.target.value="";go.disabled=true;
  $("phPrev").innerHTML='<p class="hint2 phwait" style="margin:0">⏳ Préparation de la photo…</p>';
  try{const d=await shrink(file);setPh(d,ME?mName(ME):"l'équipage")}
  catch(err){console.warn(err);if(f.isConnected)$("phPrev").innerHTML=phPrev(f.elements.img.value,f.elements.imgc.value)+'<p class="pherr" role="alert">'+PHERR+'</p>'}
  go.disabled=false});
