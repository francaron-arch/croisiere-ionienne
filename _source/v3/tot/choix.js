//~ Quel voyage ouvrir ? (3.0, tickets 351 et 441). Posé par build_repo.py au repère « @demo » d'app/base.js : avant tout calcul.
//~ La page demo/ n'a qu'un voyage : demo-page/un-voyage.js y répond aux mêmes noms.
//~ Sommaire : liens · choix · résumé d'un voyage · voyage converti (4.0) · notes du téléphone · lien pas encore vérifié · ce que l'appli demande · données du voyage.
/* Le voyage principal est celui du lien d'aujourd'hui (#k=, ion27:k) : rien ne change pour lui. Un second voyage a un
   autre lien et sa place dans une liste du téléphone. Quand il est ouvert, l'appli demande « la clé du voyage » comme
   d'habitude (ion27:k) et reçoit la sienne ; la vraie note n'est jamais écrite.
   Converti (4.0, #574), le principal s'ouvre par ce même chemin (CO.principal) : il garde son lien #k=, ses notes et ses
   droits ; seules ses données viennent de la base. « Est-ce un AUTRE voyage ? » se demande donc par coAutre(), pas par CO.
   À ce point du chargement, seules les fonctions existent : ni LS, ni les réglages d'ext/. */

/* ---------- liens ----------
   #w=trips/<clé>[-<code skipper>] pour l'équipage, #x=pub/<clé> pour les visiteurs. Sous ces deux formes, le journal des
   versions sans la 3.0 masque déjà la clé, et ces versions n'y voient pas un voyage : elles ouvrent l'Ionienne. */
function coLien(h,rec){const m=/[#&](w|x)=(trips|pub)(?:\/|%2F)(rec_)?([a-z0-9]{8,64})(?:-([a-z0-9]{10,64}))?(?=$|[&\s])/i.exec(String(h||""));
  if(!m||(m[1].toLowerCase()==="w")!==(m[2].toLowerCase()==="trips")||(m[1].toLowerCase()==="x"&&(m[3]||m[5])))return null;
  /* un voyage créé en recette ne s'ouvre jamais dans la vraie appli : sa clé n'y a ni code ni propriétaire */
  if(m[3]&&!rec)return null;return{q:m[1].toLowerCase(),k:m[4],s:m[5]||"",ap:/[#&]ap=1(&|$)/.test(h)}}
function coEcrit(o,rec){return o.q==="w"?"#w=trips/"+(rec?"rec_":"")+o.k+(o.s?"-"+o.s:""):"#x=pub/"+o.k}

/* ---------- choix ---------- pur : rend le voyage à ouvrir, ou null (le principal).
   L'adresse d'abord, puis la fenêtre (« - » : le principal), puis le téléphone. */
function coChoisit({hash,fen,tel,liste,rec}){const L=coLien(hash,rec),m=/[#&]([kv])=([^&]+)/.exec(String(hash||""));
  if(L)return L;
  /* un lien des proches (3.6) : lu à part (ext/socle.js) ; il n'ouvre aucun voyage gardé */
  if(/[#&]x=vues(\/|%2F)/i.test(String(hash||"")))return null;
  /* la clé d'un second voyage écrite à l'ancienne : elle ne doit pas ouvrir l'Ionienne sur ses données */
  if(m){const d=m[1]==="k"&&liste.find(x=>x.q==="w"&&x.k===m[2]);return d?{q:"w",k:d.k,s:"",ap:false}:null}
  const id=fen||tel,d=id&&id!=="-"&&liste.find(x=>x.q+":"+x.k===id);return d?{q:d.q,k:d.k,s:"",ap:false}:null}
function coId(o){return o?o.q+":"+o.k:"-"}

/* ---------- résumé d'un voyage ---------- gardé sur le téléphone pour la liste et pour le chargement : {voy, nom, jours,
   base, depart, retour, fuseau, decalage}. Tout ou rien : illisible, on attend le contenu de la base. */
/* principal : le voyage principal converti, seul à pouvoir porter l'identifiant « ionienne » */
function coResume(f,principal){const t=(v,n)=>typeof v==="string"&&v.length>0&&v.length<=n,o=f&&typeof f==="object"&&f,b=o&&o.base,J=o&&o.jours;
  if(!o||!t(o.voy,64)||!/^[A-Za-z0-9_-]+$/.test(o.voy)||o.voy==="ionienne"&&!principal||!t(o.nom,80)||!b||!t(b.id,64)||!/^[A-Za-z0-9_-]+$/.test(b.id)||!t(b.nom,120)||!t(b.court,60))return null;
  if(!(typeof b.la==="number"&&Math.abs(b.la)<=90&&typeof b.lo==="number"&&Math.abs(b.lo)<=180))return null;
  if(!Array.isArray(J)||J.length<2||J.length>40||new Set(J.map(j=>j&&j.id)).size!==J.length||!J.every((j,i)=>j&&/^[a-z0-9]{3}$/.test(j.id)&&/^20\d\d-\d\d-\d\d$/.test(j.le)&&!isNaN(Date.parse(j.le))&&(!i||Date.parse(j.le)-Date.parse(J[i-1].le)===864e5)))return null;
  if(![o.depart,o.retour].every(x=>/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(x)&&!isNaN(Date.parse(x)))||o.depart>=o.retour||!/^[+-](0\d|1[0-4]):[0-5]\d$/.test(o.decalage)||!t(o.fuseau,60))return null;
  try{new Intl.DateTimeFormat("fr",{timeZone:o.fuseau})}catch(_){return null}
  return{voy:o.voy,nom:o.nom,jours:J.map(j=>({id:j.id,le:j.le})),base:{id:b.id,la:b.la,lo:b.lo,nom:b.nom,court:b.court},depart:o.depart,retour:o.retour,fuseau:o.fuseau,decalage:o.decalage}}
/* le même résumé, tiré d'un contenu vérifié */
function coResumeDe(c,voy,principal){const V=c.voyage,b=c.stops.find(s=>s.id===V.roles.base);
  return coResume({voy,nom:V.nom,jours:V.jours,base:{id:b.id,la:b.la,lo:b.lo,nom:b.name,court:b.short},depart:V.depart,retour:V.retour,fuseau:V.fuseau,decalage:V.decalage},principal)}

/* ---------- voyage converti ---------- (4.0, #574) ion27:conv:<clé> : le résumé du voyage principal, noté quand son contenu
   converti est arrivé ici. Une version d'avant ne connaît ni cette note ni la copie ion27:cv2: : elle garde sa dernière
   copie et s'ouvre comme avant. Sans copie lisible, on reste sur l'ancien chemin, qui la redemandera. */
const coConvCle=k=>"ion27:conv:"+k,coCopie2=k=>"ion27:cv2:"+(window.RECETTE?"rec_":"")+k;
function coConv(k){if(!k||!COL.lit(coCopie2(k)))return null;try{return coResume(JSON.parse(COL.lit(coConvCle(k))),true)}catch(_){return null}}

/* ---------- notes du téléphone ---------- (ticket 351)
   Quatre notes n'avaient pas de voyage dans leur nom : badges, à qui ils sont, sac, propositions affichées. Elles restent
   telles quelles pour le voyage qui les a écrites (« a ») ; tout autre voyage a les siennes. Rien n'est copié ni effacé :
   une version d'avant retrouve tout. id : clé du voyage ouvert ; vide pour un visiteur de l'Ionienne ou avant toute
   invitation : les notes d'origine. second : jamais les notes d'origine, même si personne ne les a encore prises. */
function coNote(nom,a,id,second){return/^ion27:(brevet|brevetof|sac|props|met:[\w-]+)$/.test(nom)&&id&&(second||(a&&a!==id))?nom+":"+id:nom}

const COL={lit:k=>{try{return localStorage.getItem(k)}catch(_){return null}},pose:(k,v)=>{try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(_){/* stockage refusé */}},
  fen:()=>{try{return sessionStorage.getItem("ion27:ici")}catch(_){return null}},poseFen:v=>{try{sessionStorage.setItem("ion27:ici",v)}catch(_){/* stockage refusé */}}};
/* la liste : [{q, k, f : résumé ou null}] ; ce qui est illisible est laissé de côté */
function coListe(){let L;try{L=JSON.parse(COL.lit("ion27:voys"))}catch(_){L=null}
  return(Array.isArray(L)?L:[]).filter(x=>x&&(x.q==="w"||x.q==="x")&&/^[a-z0-9]{8,64}$/i.test(x.k)).slice(0,100).map(x=>({q:x.q,k:x.k,f:coResume(x.f)}))}
function coRange(L){COL.pose("ion27:voys",L.length?JSON.stringify(L):null)}
/* garde ou remplace un voyage de la liste ; rend vrai s'il est bien rangé (téléphone plein ou navigation privée : non) */
function coAjoute(o,f){const L=coListe(),d=L.find(x=>x.q===o.q&&x.k===o.k);if(d){if(f!==undefined)d.f=f}else L.push({q:o.q,k:o.k,f:f||null});coRange(L);
  const r=coListe().find(x=>x.q===o.q&&x.k===o.k);return!!r&&(f===undefined||cvJ(r.f)===cvJ(f))}
/* la clé et la vitrine du voyage principal, telles qu'elles sont vraiment rangées */
const coPrincipal=()=>({k:COL.lit("ion27:k"),v:COL.lit("ion27:v")});

/* ---------- lien pas encore vérifié (#282) ----------
   Un lien d'invitation coupé s'ouvre comme un bon : la base ne dit rien, tout est vide. Avant qu'un nouveau lien ne
   remplace ce que le téléphone ouvrait, on le note (ion27:avant : {k, v, ici}) ; on l'oublie dès que le serveur a
   montré que le lien est bon (lienControle, socle.js), on y revient s'il est faux. */
function coAvant(){try{const a=JSON.parse(COL.lit("ion27:avant"));return a&&typeof a==="object"?a:null}catch(_){return null}}
/* à appeler avant de changer quoi que ce soit. Un lien avec le code skipper n'est jamais mis en doute. Un second lien
   touché avant la réponse ne remplace pas la note : c'est au dernier voyage sûr qu'on reviendra. */
function coNouveauLien(k,s){const p=coPrincipal(),a=coAvant();
  if(s||a&&a.k===k)COL.pose("ion27:avant",null);
  else if(!a&&k!==p.k)COL.pose("ion27:avant",JSON.stringify({k:p.k,v:p.v,ici:COL.lit("ion27:ici")}))}
/* le lien de la clé k est faux, ou l'on y renonce : le téléphone rouvrira ce qu'il ouvrait. Rend vrai s'il ouvrait un
   voyage. Les notes d'origine (badges, sac) ne restent pas au nom d'un voyage qui n'existe pas. */
function coRemet(k){const a=coAvant(),b=a||{},p=coPrincipal();
  if(p.k!==k){const i=COL.lit("ion27:ici");COL.poseFen(i||"-");return!!(p.k||p.v||i)} /* une autre fenêtre l'a déjà fait : ne pas effacer le bon voyage */
  COL.pose("ion27:avant",null);COL.pose("ion27:k",b.k||null);COL.pose("ion27:v",b.v||null);
  if(COL.lit("ion27:premier")===k)COL.pose("ion27:premier",null);
  if(a)COL.pose("ion27:ici",b.ici||null);COL.poseFen(b.ici||"-");return!!(b.k||b.v||b.ici)}

/* CO : le voyage ouvert dont les données viennent de la base {q, k, s, ap, f, parent, principal}, ou null : le second voyage,
   ou le principal converti. COID : le voyage dont on lit et écrit les notes. */
let CO=null,COID="";
/* un autre voyage que le principal est-il ouvert ? */
function coAutre(){return!!CO&&!CO.principal}
{ /* à qui sont les notes d'origine : noté à la première ouverture, avant qu'un lien ne change ion27:k. Un voyage d'essai de la
     recette (« essai-… ») ne les prend pas : elles iront à la première vraie invitation. */
  const h=/[#&]k=([^&]+)/.exec(location.hash),prem=coPrincipal().k||(h&&h[1])||"";
  if(!COL.lit("ion27:premier")&&prem&&!/^essai-/.test(prem))COL.pose("ion27:premier",prem);
  {const liste=coListe(),fen=COL.fen(),o=coChoisit({hash:location.hash,fen,tel:COL.lit("ion27:ici"),liste,rec:!!window.RECETTE});
    if(o&&o.ap&&/^w:/.test(fen||"")){ /* aperçu « comme mes proches » du second voyage : ni liste, ni choix ne changent */
      const p=liste.find(x=>coId(x)===fen);CO={...o,f:p?p.f:null,parent:p?p.k:null}}
    else if(o){o.ap=false;if(coLien(location.hash,!!window.RECETTE))coAjoute(o);
      CO={...o,f:(coListe().find(x=>coId(x)===coId(o))||{f:null}).f,parent:null};COL.poseFen(coId(o));
      /* un lien de visiteur ne change pas ce qu'ouvre l'icône d'un téléphone d'équipage */
      if(o.q==="w"||(!coPrincipal().k&&!liste.some(x=>x.q==="w")))COL.pose("ion27:ici",coId(o))}
    else{if(h)coNouveauLien(h[1],/[#&]s=[^&]/.test(location.hash));COL.poseFen("-");if(h||(!location.hash&&!fen))COL.pose("ion27:ici",null);
      /* ni visiteur, ni lien des proches : ceux-là lisent la vitrine */
      const k=h?h[1]:/[#&](v|x)=/.test(location.hash)?"":coPrincipal().k,f=coConv(k);if(f)CO={q:"w",k,s:"",ap:false,f,parent:null,principal:true}}}
  /* le voyage dont on lit et écrit les notes */
  COID=CO?(CO.q==="w"?CO.k:CO.parent||"pub-"+CO.k):h?h[1]:/[#&]v=/.test(location.hash)?"":coPrincipal().k||""}

/* ---------- ce que l'appli demande ---------- appelé par app.html et ext/ */
/* le stockage de l'appli (LS) : la clé du voyage ouvert à la place de celle du principal, et les notes par voyage */
function coLS(l){return{get:k=>{
      if(coAutre()&&k==="ion27:k")return CO.q==="w"?CO.k:CO.parent;if(coAutre()&&k==="ion27:v")return CO.q==="x"?CO.k:null;return l.get(coNote(k,COL.lit("ion27:premier"),COID,coAutre()))},
    set:(k,v)=>{if(coAutre()&&(k==="ion27:k"||k==="ion27:v"))return undefined;return l.set(coNote(k,COL.lit("ion27:premier"),COID,coAutre()),v)}}}
/* l'adresse (QS) : le lien d'un second voyage est lu comme un lien d'aujourd'hui */
function coQS(q){if(!coAutre())return q;["k","s","v","w","x","ap"].forEach(c=>q.delete(c));
  if(CO.q==="w"){q.set("k",CO.k);if(CO.s)q.set("s",CO.s)}else{q.set("v",CO.k);if(CO.ap)q.set("ap","1")}return q}
/* une adresse touchée pendant que l'appli est ouverte mène-t-elle ailleurs ? */
/* le code d'un lien d'équipage (&i=, #535) */
function parseCodeLien(t){const m=/[#&]i=([a-z0-9]+)/i.exec(String(t||""));return m?m[1]:""}
function coAilleurs(h,ici){const u=vueLien(h,!!window.RECETTE);if(u)return coAutre()||ici.v!=="vues:"+u;
  const L=coLien(h,!!window.RECETTE);
  if(L){const i=parseCodeLien(h);return!coAutre()||L.q!==CO.q||L.k!==CO.k||!!(L.s&&L.s!==ici.s)||!!(i&&i!==ici.i)} /* #535 : lien coupé puis refait */
  return otherLink(h,coAutre()?{k:null,s:null,v:null}:ici)}
/* la fin des liens à partager, et l'adresse de la page. */
function coFin(q,k,s){return coAutre()?coEcrit({q,k,s},!!window.RECETTE):(q==="w"?"#k=":"#v=")+k+(s?"&s="+s:"")}
function coAdresse(){const p=coPrincipal();return coAutre()?coEcrit(CO,!!window.RECETTE):p.k?"#k="+p.k:p.v?"#v="+p.v:""}
/* un lien collé dans « Rejoindre » : ouvre un second voyage, ou revient au principal ; faux si ce n'en est pas un */
function coRejoint(v){const L=coLien(v,!!window.RECETTE),i=L?null:parseInvite(v);
  if(L){const c=parseCodeLien(v);if(c)COL.pose("ion27:i:"+L.k,c);COL.pose("ion27:recu:"+L.k,"1");coVers(L)}else if(i&&coAutre()){coNouveauLien(i.k,i.s);COL.pose("ion27:k",i.k);COL.pose("ion27:recu:"+i.k,"1");if(i.i)COL.pose("ion27:i:"+i.k,i.i);if(i.s)COL.pose("ion27:s:"+i.k,i.s);coVers(null)}else return false;return true}
/* change de voyage : l'adresse est remise d'accord avant de recharger, sinon elle ramènerait au précédent */
function coVers(o){if(o)coAjoute(o);COL.poseFen(coId(o));if(!o)COL.pose("ion27:ici",null);
  const p=coPrincipal(),a=o?coEcrit(o,!!window.RECETTE)+(o.ap?"&ap=1":""):p.k?"#k="+p.k:p.v?"#v="+p.v:"";
  history.replaceState({ion:0},"",location.pathname+location.search+a);location.reload()}
/* clés et codes à retirer d'une remarque ou d'une erreur envoyée, en plus de ceux du voyage ouvert */
function coCles(){const p=coPrincipal(),L=coListe().flatMap(x=>[x.k,COL.lit("ion27:s:"+x.k)]);const B=["ion27:voyneuf","ion27:voyimp"].flatMap(n=>{try{const b=JSON.parse(COL.lit(n));return b?[b.k,b.s]:[]}catch(_){return[]}});
  const a=coAvant()||{};return[p.k,p.v,p.k&&COL.lit("ion27:s:"+p.k),a.k,a.v,a.k&&COL.lit("ion27:s:"+a.k),...L,...B].filter(x=>typeof x==="string")}
/* la recherche de lieux se fait autour de la base du voyage */
function coBoite(b){if(!CO||!CO.f)return b;const{la,lo}=CO.f.base,d=.4,e=d/Math.max(.2,Math.cos(la*Math.PI/180)),m=.1,A=STOPS0.map(o=>o.la),O=STOPS0.map(o=>o.lo); /* et tous ses lieux, avec un peu de marge */
  return[Math.min(lo-e,...O.map(x=>x-m)),Math.max(la+d,...A.map(x=>x+m)),Math.max(lo+e,...O.map(x=>x+m)),Math.min(la-d,...A.map(x=>x-m))].map(x=>x.toFixed(2)).join(",")}
function coCentre(c){return CO&&CO.f?"&lat="+CO.f.base.la.toFixed(2)+"&lon="+CO.f.base.lo.toFixed(2):c}

/* ---------- données du voyage ---------- */
/* de quoi dessiner sous l'écran d'attente quand on ne sait encore rien du voyage */
function coAttente(){const j=n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10);
  return{voy:"attente",nom:"Voyage",jours:[{id:"j01",le:j(60)},{id:"j02",le:j(61)}],base:{id:"base",la:45,lo:-3,nom:"Port",court:"Port"},depart:j(60)+"T12:00",retour:j(61)+"T12:00",fuseau:"Europe/Paris",decalage:"+01:00"}}
/* le cadre de la carte autour de la base, et la grille des trajets en mer (environ 500 m par case) */
function coCadre(la,lo){const d=.8,e=Math.min(3,d/Math.max(.2,Math.cos(la*Math.PI/180))),h=320,w=340;
  return{carte:[la+d,lo-e,la-d,lo+e],mer:{la0:+(la-d).toFixed(4),lo0:+(lo-e).toFixed(4),dla:2*d/h,dlo:2*e/w,h,w}}}
/* le voyage principal, pour « Mes voyages » quand un autre est ouvert : converti, son résumé ; sinon, celui du code */
const COP=coCop(coAutre()?coConv(coPrincipal().k):null);
function coCop(f){return f?{nom:f.nom,jours:f.jours,ph:DAYS0[0].ph,la:f.base.la,lo:f.base.lo}:{nom:VOYAGE.nom,jours:cvCopie(VOYAGE.jours),ph:DAYS0[0].ph,la:STOPS0.find(o=>o.id===VOYAGE.roles.base).la,lo:STOPS0.find(o=>o.id===VOYAGE.roles.base).lo}}
if(CO){const f=CO.f||coAttente(),c=cvDepart(f),z=ZONES.find(q=>{const[o,s,e,n]=q.bbox,b=f.base;return b.la>s&&b.la<n&&b.lo>o&&b.lo<e}),vide=o=>{for(const k in o)delete o[k]};
  /* « second » cache le vol et les photos du bateau, qui seraient ceux d'un autre ; converti, le principal porte les siens */
  if(!CO.principal)document.documentElement.classList.add("second");
  /* aucune donnée livrée avec l'appli : ni programme, ni trajets. Le reste (sac, urgences, pages…) l'est par contenu-base.js. */
  PHOTOS.fond=coFond();PH.fond=c.ph.fond;
  vide(VOYAGE);Object.assign(VOYAGE,cvCopie(c.voyage));CO.zone=z?z.id:"aucune";VOYAGE.zone=CO.zone; /* cvMettre la remet : le contenu en base ne connaît pas les cartes de l'appli */
  STOPS0.splice(0,STOPS0.length,...cvCopie(c.stops));POIS0.splice(0);DAYS0.splice(0,DAYS0.length,...cvCopie(c.jours).map(({horaires,...d})=>({...d,tl:horaires.map(r=>[r.h,r.x])})));
  [LONGD,SEGS,ROUTES,LEN].forEach(vide);
  /* dans la zone de l'Ionienne, sa carte ; ailleurs, les côtes simplifiées d'Europe et un cadre autour de la base */
  if(!z){const m=coCadre(f.base.la,f.base.lo);window.CADRE_CARTE=m.carte;window.CADRE_MER=m.mer;SEA=m.mer;LANDLBL.splice(0);SEALBL.splice(0);
    const[n,o,s,e]=m.carte;LAND.splice(0,LAND.length,...EUROPE.filter(P=>P.some(q=>q[0]>s-2&&q[0]<n+2&&q[1]>o-3&&q[1]<e+3)))}}
/* pas de photo sans photo : un dégradé de mer, dessiné ici, en attendant celles du voyage */
function coFond(){return"data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" preserveAspectRatio="none"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd0dc"/><stop offset=".45" stop-color="#2a93ad"/><stop offset="1" stop-color="#0a3b58"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/></svg>')}
