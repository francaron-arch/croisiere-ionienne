//~ Démo à partager (#345) : la cale posée en tête de la page demo/, avant tout script de l'appli.
//~ Sommaire : mémoire isolée (rien lu ni écrit sur le téléphone), faux voyage, visite guidée.
(()=>{
/*@entree*/
__CONTENU__
const BASE=__BASE__;
window.DEMO_COTE=__COTE__;
/* window.name garde le rôle et le voyage d'un rechargement à l'autre ; une autre page a pu l'écrire : on n'en
   croit que des valeurs connues. Les données du faux voyage, elles, sont refaites à chaque ouverture. */
let w={};try{const x=JSON.parse(window.name);if(x&&x.demo===1)w=x}catch(_){}
const connu=(x,l)=>l.includes(x)?x:null;
/* le choix ne vaut que pour un rechargement : revenir à l'adresse de la démo ramène à « Mes voyages » */
const recharge=(performance.getEntriesByType("navigation")[0]||{}).type==="reload";
const role=recharge?connu(w.role,["equipier","skipper"]):null,voyage=recharge&&connu(w.v,["ion","nap"])||"ion",nap=voyage==="nap";
const pref=connu(w.pref,["equipier","skipper"]);let carteVue=w.carte===true,etape=0;
window.DEMO=true;window.DEMO_VOYAGE=voyage;window.DEMO_QUIZ=3;window.DEMO_RACINE="../";

/* ---------- mémoire isolée ----------
   La démo a la même origine que la vraie appli : sans ce qui suit, elle lirait la clé du voyage et écrirait dans la
   mémoire de l'équipier. Tout est remplacé par une mémoire de la seule page, et le service worker, la base du
   brouillon, les copies hors ligne et le stockage sont retirés. Si une seule coupure échoue, la page s'arrête. */
const s={};
const mem=store=>({getItem:k=>Object.prototype.hasOwnProperty.call(store,k)?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]},clear:()=>{for(const k in store)delete store[k]},key:i=>Object.keys(store)[i]||null,get length(){return Object.keys(store).length}});
try{
  const local=mem(s),session=mem({});
  Object.defineProperty(window,"localStorage",{configurable:true,value:local});
  Object.defineProperty(window,"sessionStorage",{configurable:true,value:session});
  for(const k of["indexedDB","caches"])Object.defineProperty(window,k,{configurable:true,value:undefined});
  delete Navigator.prototype.serviceWorker;
  Object.defineProperty(navigator,"storage",{configurable:true,value:undefined});
  if(window.localStorage!==local||window.sessionStorage!==session||window.indexedDB||window.caches||"serviceWorker" in navigator||navigator.storage)throw new Error("mémoire non isolée");
}catch(err){
  window.stop();document.documentElement.innerHTML='<body style="font:18px system-ui;padding:24px">La démo ne peut pas s\'ouvrir sur ce navigateur.</body>';
  throw err}

/* ---------- le faux voyage ---------- */
const C=DEMO_CONTENU,now=Date.now(),db=JSON.parse(JSON.stringify(BASE[voyage]));
const dater=o=>{if(o&&typeof o==="object")for(const k in o)if(k==="at"&&typeof o[k]==="number")o[k]+=now;else dater(o[k])};dater(db);
const moi=role==="skipper"?"demo-capitaine":"demo-m3";
if(role==="skipper"){db.crew[moi]={name:C.capitaine,uids:[],at:now,sk:true};db.meta={skkey:{code:"demoskipper"},dev:{ldemo:1},owner:{uid:"ldemo"}};s["ion27:sk:demo"]="1";s["ion27:gg"]="1"}
else db.meta={skkey:{code:"autre"},owner:{uid:"quelquun"}};
s["ion27:uid"]="ldemo";s["ion27:me:demo"]=moi;s["ion27:k"]="demo";s["ion27db:demo"]=JSON.stringify(db);
const garderNom=(r,v,p,c)=>{window.name=JSON.stringify({demo:1,role:r,v,pref:p,carte:c})};
const voile=document.createElement("style");voile.textContent="html{background:"+(role?"#0a3b58":"#fff")+"}body{visibility:hidden!important}";document.head.append(voile);
const montrerPage=()=>voile.remove();setTimeout(montrerPage,4000); /* filet : jamais d'écran vide plus de 4 s */
history.replaceState(history.state,"",location.pathname+"#k=demo");
/* changer de voyage ou de rôle recharge la page, et la démo n'a pas de copie hors ligne (#413) : sans réseau, le
   navigateur afficherait sa page d'erreur. On reste sur place et on le dit. */
const sansReseau=()=>{let m=document.getElementById("demoH");if(!m){m=document.createElement("p");m.id="demoH";m.setAttribute("role","status");document.body.append(m)}
  m.textContent="Pas de réseau : il en faut pour changer de voyage.";clearTimeout(m._t);m._t=setTimeout(()=>m.remove(),5000)};
addEventListener("online",()=>{const m=document.getElementById("demoH");if(m)m.remove()});
const choisir=(r,v)=>{if(navigator.onLine===false)return sansReseau();garderNom(r||null,v||voyage,r?pref:role||pref,carteVue);location.reload()};

/* ---------- visite guidée ---------- */
addEventListener("DOMContentLoaded",()=>{
  const V=C.voyages[voyage],ETAPES=V.etapes;
  const st=document.createElement("style");
  /* « Voir comme mes proches » et « Une remarque » ne mènent nulle part ici : retirés */
  st.textContent=CSS_VISITE+CSS_ENTREE+'[data-ret],[data-a2="ap"],[data-a="skshare"],[data-a="eqOn"],#goInst{display:none!important}details.qfam~details.qfam~details.qfam{display:none}.tg{display:none!important}.ipane [hidden]{display:none!important}'
    +(nap?'#demoV{left:112px}.urgb,#urgTop{display:none!important}#vyP .px{padding-right:12px!important}' /* les numéros sont ceux de la Grèce */
      +'#itabs [data-t]:not([data-t="carnet"]),#itabs [data-ig]:not([data-ig="abord"]),#rubB [data-page]:not([data-page="carnet"],[data-page="programme"]),#rubB [data-rub]:not([data-rub="abord"]){display:none!important}':"");
  document.head.append(st);
  /* textes fixes de l'accueil et onglets qui ne concernent pas ce voyage */
  const semaine=/\d+ → \d+ \S+ \d{4}.*/;
  const acc=document.getElementById("splash");
  if(acc){const t2=document.createTreeWalker(acc,NodeFilter.SHOW_TEXT);for(let t;t=t2.nextNode();)if(semaine.test(t.nodeValue))t.nodeValue=V.dates;
    const h=acc.querySelector("h1");if(h&&V.titre)h.textContent=V.titre}
  /* à bord : seuls les repères généraux restent, la démo est courte */
  if(!nap){const r=document.querySelector('.ipane[data-p="rythme"]');if(r)r.querySelectorAll(".tips,h3,h3+p,#checks").forEach(x=>x.hidden=true)}
  if(!role){document.body.append(entreeDemo(C,pref,carteVue,choisir,(p,c)=>{carteVue=c;garderNom(null,voyage,p,c)}));montrerPage();return}
  if(acc){const b=document.createElement("button");b.id="demoV";b.type="button";b.textContent="⛵ Voyages";b.onclick=e=>{e.stopPropagation();choisir(null)};acc.append(b)}
  const p=document.createElement("button");p.id="demoP";p.type="button";p.innerHTML="DÉMO<span> · visite</span>"; /* « · visite » s'efface sur les petits écrans bas (entree.js) */
  const g=document.createElement("div");g.id="demoG";g.setAttribute("role","dialog");g.setAttribute("aria-label","Visite de la démo");
  const montrer=v=>{g.hidden=!v;p.hidden=v};
  /* la bulle garde la même place et la même taille d'une étape à l'autre : seul son texte change */
  g.innerHTML='<small></small><b></b><span></span><div><button type="button" data-a="role">⛵ Voyages</button><button type="button" data-a="ok">Essayer</button><button type="button" class="o" data-a="suite"></button></div>';
  const ecrire=()=>{const[titre,texte]=ETAPES[etape];
    g.querySelector("small").textContent=(nap?C.noms.nap:C.noms.ion+(role==="skipper"?"skipper":"équipier"))+" · "+(etape+1)+"/"+ETAPES.length;
    g.querySelector("b").textContent=titre;g.querySelector("span").textContent=texte;g.querySelector(".o").textContent=etape<ETAPES.length-1?"Suivant →":"Terminer"};
  /* passage d'une étape à l'autre : l'écran s'efface en douceur, change d'un coup derrière, puis revient */
  const fondu=document.createElement("div");fondu.id="demoF";
  const fige=document.createElement("style");fige.textContent="body *:not(#demoF){transition:none!important;animation:none!important;scroll-behavior:auto!important}";
  const sauter=()=>{document.getElementById("homeB").click(); /* le bouton « Accueil » de l'appli */for(const sel of ETAPES[etape][2]){const el=document.querySelector(sel);if(el)el.click()}};
  let occupe=false;
  const passer=()=>{if(occupe)return;occupe=true;fondu.classList.add("on");
    setTimeout(()=>{document.head.append(fige);ecrire();sauter();
      setTimeout(()=>{fondu.classList.remove("on");setTimeout(()=>{fige.remove();occupe=false},250)},450)},200)};
  p.onclick=()=>montrer(true);
  g.onclick=e=>{const a=e.target.dataset.a;if(a==="ok")montrer(false);if(a==="role")choisir(null);if(a==="suite"){if(etape<ETAPES.length-1){etape++;passer()}else choisir(null)}};
  ecrire();document.body.append(fondu,g,p);montrer(true);
  setTimeout(()=>requestAnimationFrame(()=>requestAnimationFrame(montrerPage)),450)});
})();
