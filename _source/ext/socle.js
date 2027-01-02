//~ Trajets, utilitaires, clé d’équipage, stockage et synchro, rôle du skipper.

function applyProg(){
  const clone=o=>JSON.parse(JSON.stringify(o));
  const items=[...STOPS0,...POIS0].map(clone),byId=Object.fromEntries(items.map(o=>[o.id,o]));
  for(const id in PROG){const p=PROG[id];if(!p)continue;if(byId[id])Object.assign(byId[id],p);else if(p.type&&p.la!=null&&p.name){const o={id,...p};items.push(o);byId[id]=o}}
  /* la base ne se supprime pas : le bateau en part et y revient, et sans elle plus aucun trajet ne se calculait.
     Une suppression déjà enregistrée est ignorée. */
  if(byId[VOYAGE.roles.base])delete byId[VOYAGE.roles.base]._del;
  const live=items.filter(o=>!o._del&&(NAV_T.includes(o.type)||ACT_T.includes(o.type)));
  live.forEach(o=>{if(!o.short)o.short=o.name;if(!o.pitch)o.pitch="";if(!o.desc)o.desc="";if(!o.when)o.when=""});
  STOPS=live.filter(o=>NAV_T.includes(o.type));POIS=live.filter(o=>ACT_T.includes(o.type));
  ALL=[...STOPS,...POIS];BY=Object.fromEntries(ALL.map(o=>[o.id,o]));
  DAYS=DAYS0.map(clone);DAY=Object.fromEntries(DAYS.map(d=>[d.id,d]));
  DAYS.forEach((d,i)=>{const o=DAYO[d.id];
    if(o){if(o.t)d.t=o.t;if(Array.isArray(o.tl))d.tl=o.tl;
      if(Array.isArray(o.seq)){d.seq=o.seq.filter(x=>BY[x]);d.stops=d.seq.filter(x=>NAV_T.includes(BY[x].type));d.edited=1}}
    if(d.seq)d.seq=d.seq.filter(x=>BY[x]);d.stops=d.stops.filter(x=>BY[x])});
  routeDays(clone);
  /* escale « écartée » : plus dans aucune journée ; sa fiche est gardée, mais elle quitte la carte */
  const inSeq=new Set(DAYS.concat(Object.values(LONGD)).flatMap(d=>d.seq||d.stops));
  STOPS.forEach(o=>o.out=o.type!=="base"&&!inSeq.has(o.id));
  USED=new Set([VOYAGE.roles.premierSoir]);DAYS.forEach(d=>d.segs.forEach(k=>USED.add(k)));Object.values(LONGD).forEach(d=>d.segs.forEach(k=>USED.add(k)));
  const uniq=a=>a.filter((x,i)=>a.indexOf(x)===i);
  W_MAIN=uniq(DAYS.filter(d=>d.id!==VOYAGE.roles.dernier).flatMap(d=>d.stops));
  W_LONG=uniq(DAYS.filter(d=>d.id!==VOYAGE.roles.dernier).flatMap(d=>LONGD[d.id]?LONGD[d.id].stops:d.stops));
  TOT=DAYS.reduce((s,d)=>s+dayLen(d),0);
  TOTL=joursLongs().reduce((s,j)=>s-dayLen(DAY[j])+dayLen(LONGD[j]),TOT);
  legBase();
}
/* Refait les trajets de toute la semaine : chaque journée part de l'endroit où l'on a dormi la
   veille, même quand c'est la veille qui a changé. Les trajets dessinés à la main sont gardés tant
   que les deux escales n'ont pas bougé ; les autres sont calculés (seaRoute, core.js).
   Appelée dès le premier affichage : n'utiliser ici ni DATA ni les constantes de ce fichier. */
function routeDays(clone){
  Object.keys(ROUTES).forEach(k=>{if(k.includes("~")){delete ROUTES[k];delete LEN[k];SYN.delete(k)}});
  DAYS.forEach((d,i)=>{if(d.id===VOYAGE.roles.dernier){d.segs=[];return}
    /* le premier jour ne navigue pas, sauf si le skipper y a changé les étapes : le lendemain part alors de là */
    if(d.id===VOYAGE.roles.premier){d.segs=[];/* un second voyage importé (#572) peut naviguer dès le premier jour, depuis son port */
      if(d.edited||!BY[d.night]||coAutre()&&d.stops.length>1)resegment(d,VOYAGE.roles.base,d.id);return}const p=DAYS[i-1];resegment(d,p.night||p.stops[p.stops.length-1],d.id)});
  /* options longues : on repart toujours de l'original, puis on enchaîne depuis la veille */
  const L0=applyProg.long0||(applyProg.long0=clone(LONGD));let prev=joursLongs().length?DAY[VOYAGE.roles.avantLongues].night:null;
  joursLongs().forEach(id=>{const d=clone(L0[id]);d.seq=d.seq.filter(x=>BY[x]);d.stops=d.seq.filter(x=>NAV_T.includes(BY[x].type));resegment(d,prev,"L");prev=d.night;LONGD[id]=d});
  DAYS.forEach((d,i)=>{const b=DAYS0[i];
    d.stale=!(DAYO[d.id]&&DAYO[d.id].tl)&&(d.stops.join()!==b.stops.join()||(i>0&&d.id!==VOYAGE.roles.dernier&&DAYS[i-1].night!==DAYS0[i-1].night));
    d.alerts=dayAlerts({id:d.id,miles:dayLen(d),types:d.stops.map(x=>BY[x].type),night:d.night&&BY[d.night]?BY[d.night].type:""});
    /* jours sur place (#696) : le lendemain a des horaires à revoir tant qu'il n'est pas réenregistré ; si la nuit
       d'avant a changé depuis, on le dit sans rien réécrire */
    const p=DAYS[i-1],veille=p&&resteActif(DAYO[p.id]),ici=resteActif(DAYO[d.id]);
    if(veille&&d.id!==VOYAGE.roles.dernier&&!((DAYO[d.id]||{}).maj>veille.at))d.stale=true;
    if(ici&&p&&p.night!==ici.ou&&BY[ici.ou])d.alerts.push("La nuit d'avant n'est plus à "+BY[ici.ou].short+" : cette journée y retourne")});
  LONGCOUPE=!!joursLongs().length&&resteCoupeLongue(DAYO,[VOYAGE.roles.avantLongues,...joursLongs()])}
function stopMoved(id){const o=STOPS0.find(x=>x.id===id);return!!o&&(o.la!==BY[id].la||o.lo!==BY[id].lo)}
function resegment(d,start,tag){
  if(!BY[start])start=undefined; /* nuit de la veille supprimée : la journée part de sa première étape */
  const long=tag==="L";let prev=start;const segs=[];d.loin=0;
  d.stops.forEach(s=>{if(!prev||s===prev){prev=s;return}
    let k=Object.keys(SEGS).find(x=>(x[0]==="L")===long&&SEGS[x][0]===prev&&SEGS[x][1]===s&&ROUTES[x]&&!stopMoved(prev)&&!stopMoved(s));
    if(k&&!long&&k.slice(0,3)!==d.id){const a=d.id+"~"+prev+"~"+s;ROUTES[a]=ROUTES[k];LEN[a]=LEN[k];k=a}
    if(!k){const A=BY[prev],B=BY[s];if(!A||!B){prev=s;return}
      /* second voyage, loin de son port de départ : la route passerait à travers les terres */
      if(coAutre()&&(horsGrille(SEA,A)||horsGrille(SEA,B))){d.loin=1;prev=s;return}
      const key=[A.la,A.lo,B.la,B.lo].join(),memo=applyProg.memo||(applyProg.memo={});
      if(!memo[key])memo[key]=seaRoute(applyProg.grid||(applyProg.grid=seaGrid(LAND)),[A.la,A.lo],[B.la,B.lo]);
      if(coAutre()&&grandDetour(memo[key])){d.loin=1;prev=s;return}
      k=(long?"L":d.id)+"~"+prev+"~"+s;ROUTES[k]=memo[key];LEN[k]=plen(memo[key]);SYN.add(k)}
    segs.push(k);prev=s});
  d.segs=segs;
  const nights=d.stops.filter(x=>["nuit","base"].includes(BY[x].type));const fin=d.stops[d.stops.length-1];d.night=nights.length?nights[nights.length-1]:(fin||start);
  if(d.night&&BY[d.night]&&BY[d.night].type==="base"&&fin&&fin!==d.night)d.night=fin; /* parti de la base pour une autre escale : on ne dort plus à la base */
}
function drawRoutes(){$("rtG").innerHTML=RK().map(k=>{const d=pathD(ROUTES[k]),dash=k[0]==="L"||horsProg(k)||SYN.has(k);return'<g class="seg" data-s="'+k+'"><path class="rt case" d="'+d+'"/><path class="rt ln'+(dash?" dash":"")+'" style="stroke:'+segCol(k)+'" d="'+d+'"/></g>'}).join("")}
function renderNights(){const rows=[];DAYS.forEach(d=>{d.stops.forEach(id=>{const o=BY[id];if(o.type==="port")rows.push([d,o,"port"])});if(d.night&&BY[d.night]&&d.id!==VOYAGE.roles.dernier)rows.push([d,BY[d.night],BY[d.night].type==="base"?"base":"nuit"])});
  $("nights").innerHTML=rows.map(([d,o,t])=>'<div style="'+cvar(d.c)+'"><span class="k'+(t==="base"?" h":"")+'" style="'+(t==="port"?"border-radius:9px":"")+'">'+ico(TY[t].i)+'</span><div><b>'+esc(d.d)+' · '+esc(o.name)+'</b><span>'+esc(TY[t].l)+(o.pitch?' — '+esc(o.pitch):'')+'</span></div></div>').join("")}

/* ---------- utilitaires ---------- */
const LS=coLS({get(k){try{return localStorage.getItem(k)}catch(_){return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(_){}}});
const rid=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return[...a].map(x=>"abcdefghijkmnpqrstuvwxyz23456789"[x%32]).join("")};

const AVC=["#e4572e","#17a398","#3b8bd4","#8e5bc0","#ee7f2d","#b84a82","#2fa86e","#d99a00","#0a3b58","#6b7787","#a05616","#12a5a0"];
function toast(t,ms){const el=$("toast");el.textContent="";el.textContent=t;el.classList.add("on");clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove("on"),ms||2400)}
const now=()=>Date.now();

/* ---------- clé d'équipage, stockage ----------
   Le lien d'invitation porte la clé du voyage dans le hash (#k=…), jamais envoyé au serveur
   web. #s=… ajoute le code skipper, #v=… ouvre la vitrine visiteur. Les clés sont gardées
   dans le localStorage pour que l'appli installée s'en souvienne :
   ion27:k (voyage), ion27:s:<k> (code skipper), ion27:me:<k> (qui je suis),
   ion27:pres:<voyage> (présentation déjà montrée), ion27:supp:<voyage> (suppression pas encore reçue par la base), ion27:v (vitrine d'un visiteur ; jamais écrite en aperçu), ion27:sk:<k> (appareil skipper), ion27:news2:<k> (annonces vues), ion27:inscrits:<k> (skipper : inscrits déjà vus), ion27:visname (visiteur),
   ion27:avant (ce que le téléphone ouvrait avant un lien pas encore vérifié, v3/tot/choix.js),
   ion27:us:<voyage> (gestes déjà comptés cette semaine), ion27:passk:<voyage> (pas le skipper, vérifié), ion27:theme (affichage clair ou sombre). */
const QS=coQS(new URLSearchParams(location.hash.slice(1)));
/* lien des proches (3.6) : lu comme un lien visiteur, avec une clé « vues:<v> » */
{const u=vueLien(location.hash,!!window.RECETTE);if(u){QS.delete("k");QS.delete("x");QS.set("v","vues:"+u)}}
const VK=visKey(QS.get("k"),QS.get("v"),LS.get("ion27:k"),LS.get("ion27:v")),VIS=!!VK;
/* aperçu du skipper (#31) : la vraie vue visiteur, sans rien en garder sur le téléphone */
const APERCU=VIS&&apercuDe(QS.get("ap"),QS.get("v"),LS.get("ion27:k"));
/* mémoire de la seule fenêtre ouverte : ce que l'aperçu et le retour se disent ; oubliée à la fermeture */
const SS={get:k=>{try{return sessionStorage.getItem(k)}catch(_){return null}},set:(k,v)=>{try{v==null?sessionStorage.removeItem(k):sessionStorage.setItem(k,v)}catch(_){}}};
/* un visiteur qui rouvre l'appli par l'icône, sans la fin du lien, reste visiteur (#149) */
if(VIS){if(!APERCU)LS.set("ion27:v",VK)}else if(QS.get("k"))LS.set("ion27:v",null);
/* global poseAffichage -- défini dans l'en-tête d'app.html, avant les styles */
if(VIS)poseAffichage(""); /* visiteur : toujours Auto, même sur le téléphone d'un équipier qui avait choisi (#50) */
/* choix changé dans un autre onglet : celui-ci suit sans recharger */
else addEventListener("storage",()=>{poseAffichage(LS.get("ion27:theme"));document.querySelectorAll("[data-aff]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.aff===(document.documentElement.dataset.theme||"")))});
let TK=VIS?null:(QS.get("k")||LS.get("ion27:k")),SKC=QS.get("s")||LS.get("ion27:s:"+(QS.get("k")||LS.get("ion27:k")));
/* Recette sans invitation : un voyage d'essai propre à cet appareil, pour tout essayer (dont
   la connexion Google du skipper) sans avoir de lien à retrouver. */
if(window.RECETTE&&!VIS&&!TK){TK="essai-"+rid(16);LS.set("ion27:k",TK)}
if(window.DBG&&TK)DBG.voyage(tagVoyage(TK)); /* les lignes du journal sont rangées par voyage (#507) */
if(QS.get("k")){LS.set("ion27:k",TK);if(QS.get("s"))LS.set("ion27:s:"+TK,QS.get("s"));if(QS.get("i"))LS.set("ion27:i:"+TK,QS.get("i"));LS.set("ion27:recu:"+TK,"1")}
/* Lien touché alors que l'appli est ouverte : le navigateur ne change que la fin de l'adresse, sans
   recharger. On recharge nous-mêmes, après accord si une saisie est en cours (refus : on revient). */
const linkElsewhere=()=>coAilleurs(location.hash,{k:TK,s:SKC,v:VK,i:LS.get("ion27:i:"+TK)});
/* VZ.pre : photo du bateau en aperçu, pas encore envoyée (#383) */
const typing=()=>!!(VZ&&VZ.pre)||(S.editing&&SALE)||xpAttend()||!!S.placing||cnDirty()||cnBordChange()||["crewP","infoP","retM"].some(id=>$(id)&&dirtyForms($(id)).length);
const HASH0=location.hash;
addEventListener("hashchange",()=>{if(!linkElsewhere()||history.state)return; /* avec un état : « retour », voir fermer.js */
  if(typing()&&!confirm("Ouvrir ce lien ? Ta saisie en cours sera perdue.")){history.back();return}
  location.reload()});
let WFAILS=0;
/* ---------- mode équipier (#297) ----------
   Le skipper utilise son appli comme un équipier : même prénom, mêmes votes, sans ses boutons. ISSK est faux
   en mémoire seulement : le rôle enregistré (ion27:sk) et la base ne changent pas, le contrôle du rôle est
   sauté et rien n'est compté. Ce n'est pas une protection. Le repère ne vit que dans cette fenêtre. */
const EQKEY="ion27:eq",EQV=TK?tripPath(TK,!!window.RECETTE):"";
const EQ=eqActif({repere:SS.get(EQKEY),voyage:EQV,sk:TK?LS.get("ion27:sk:"+TK):null,vis:VIS});
let ST=null,UID=null,ME=TK?LS.get("ion27:me:"+TK):null,ISSK=!EQ&&!!TK&&LS.get("ion27:sk:"+TK)==="1";
/* le rôle réel, mode équipier compris : la fiche d'équipage et l'accueil le gardent */
const skReel=()=>EQ||ISSK;
/* Passer en équipier ou redevenir skipper : on recharge, pour que tout l'écran reparte du même rôle. */
function eqPasser(on){
  if(CNPUB||CNSERIE){toast("Une publication du carnet est en cours : réessaie dans un instant",5000);return}
  if(typing()&&!confirm((on?"Passer en équipier":"Redevenir skipper")+" ? Ce que tu es en train de saisir peut être perdu."))return;
  SS.set(EQKEY,on?EQV:null);
  if((SS.get(EQKEY)===EQV)!==on){toast("Ce téléphone ne permet pas le mode équipier",6000);return}
  location.reload()}
if(EQ){document.documentElement.classList.add("isEq");
  const b=document.createElement("button");b.id="eqB";b.type="button";b.innerHTML="<span>Mode équipier</span> · <b>Redevenir skipper</b>";b.onclick=()=>eqPasser(false);document.body.appendChild(b)}
const SYNC={ready:false,pending:{},cache:true,online:navigator.onLine,err:null,mode:""};
/* shop et exp (courses et caisse, retirées en 1.24) restent dans la base et la sauvegarde,
   mais l'appli ne les lit plus. */
const DATA={boatPh:{},crew:[],bring:[],polls:[],ideas:[],ideasOut:[],docs:[],news:[],conf:[],envies:[],carnet:[],carnetp:[],wx:{},bord:{},ici:[],notes:[],boat:{},quiz:[],manoeuvres:[]};
/* dossiers reçus au moins une fois depuis l'ouverture (copie du téléphone comprise) */
const GOT={};
/* les mêmes, tels que la base les donne : ce qu'une écriture refusée laisserait en place (#485) */
const RAW={};
let BOATVU=0; /* la fiche du bateau a été reçue : ensuite, Sécurité ne se redessine que si elle change (#299) */
/* Une liste vide venue de la seule copie du téléphone ne prouve rien (hors ligne, dossier jamais
   reçu) : elle ne vaut que si le serveur a déjà répondu une fois ici. */
function gotIt(c,l){const k="ion27:got:"+c+":"+TK;if(!SYNC.cache&&!GOT[c])LS.set(k,"1");if(l.length||!SYNC.cache||LS.get(k)==="1")GOT[c]=1}
/* le code du lien (#535) voyage avec lui : sans lui, un lien coupé puis refait n'inscrirait personne */
const crewLink=()=>{const i=LS.get("ion27:i:"+TK);return location.origin+location.pathname+(TK?coFin("w",TK)+(i?"&i="+encodeURIComponent(i):""):"")};
const skLink=()=>location.origin+location.pathname+coFin("w",TK,SKC);

/* Mode démo (?local) : même interface que makeFire (fb-entry.js), mais tout reste dans le
   localStorage de l'appareil (clé ion27db:<k>). Sert aux tests et aux essais sans Firebase. */
function makeLocal(K){
  const key="ion27db:"+K;let db={};const load=()=>{try{db=JSON.parse(localStorage.getItem(key))||{}}catch(_){db={}}};load();
  const L={},fail=e=>{console.warn("write",e);if(S.onError)S.onError(e)},save=()=>{try{localStorage.setItem(key,JSON.stringify(db))}catch(e){fail(e)}};
  const bad=v=>{const e=fsProblem(v);if(e)fail(new Error(e));return!!e||denied()};
  /* essai d'un voyage non déclaré (tests) : la base refuse, comme les règles Firebase */
  const denied=()=>{if(LS.get("ion27:deny")!=="1")return false;fail({code:"permission-denied"});return true};
  /* documents écrits sans réseau par ce téléphone, comme « hasPendingWrites » de Firebase (#315) */
  const HL={},noter=(c,id)=>{if(!navigator.onLine)(HL[c]=HL[c]||new Set()).add(id)};
  addEventListener("online",()=>{const cs=Object.keys(HL);if(!cs.length)return;cs.forEach(c=>delete HL[c]);load();cs.forEach(c=>emit(c))});
  const emit=(c,supp,att)=>(L[c]||[]).forEach(cb=>cb(Object.entries(db[c]||{}).map(([id,v])=>({id,...v})),{att:[...(HL[c]||[])],pending:att===true||!supp&&!navigator.onLine /* comme Firebase : hors ligne, rien n'est confirmé, et une suppression n'est pas comptée */,cache:LS.get("ion27:cache")==="1"/* tests : rien reçu du serveur */||!!supp&&!navigator.onLine}));
  /* tests : refus arrivé après coup, comme Firebase (écriture montrée « en attente », puis défaite) */
  const vol={};let enVol=0; /* tant qu'une autre attend, rien n'est confirmé ; la défaite rend la dernière valeur confirmée */
  const tard=(c,id,v)=>{db[c]=db[c]||{};const k=c+"/"+id,q=vol[k]=vol[k]||{o:db[c][id],n:0};db[c][id]=v;q.n++;enVol++;emit(c,false,true);
    setTimeout(()=>{if(q.o===undefined)delete db[c][id];else db[c][id]=q.o;if(!--q.n)delete vol[k];emit(c,false,--enVol>0);fail({code:"permission-denied"})},300)};
  /* la même défaite pour une suppression refusée : la fiche revient, et Firebase ne la compte pas « en attente » */
  const tardDel=(c,id)=>{const o=db[c]&&db[c][id];if(o===undefined)return;delete db[c][id];enVol++;emit(c,true);
    setTimeout(()=>{db[c][id]=o;enVol--;emit(c);fail({code:"permission-denied"})},300)};
  addEventListener("storage",e=>{if(e.key===key){load();Object.keys(L).forEach(emit)}});
  addEventListener("online",()=>Object.keys(L).forEach(c=>emit(c))); /* comme Firebase : au retour du réseau, tout est confirmé */
  let uid=LS.get("ion27:uid");if(!uid){uid="l"+rid(10);LS.set("ion27:uid",uid)}
  const S={uid,mode:"local",
    sub(c,cb){(L[c]=L[c]||[]).push(cb);setTimeout(()=>emit(c))},
    set(c,id,v,merge){if(!cleSure(c)||!cleSure(id))return;if(LS.get("ion27:deny")==="apres")return tard(c,id,v);if(bad(v))return;db[c]=db[c]||{};db[c][id]=merge?mergeDeep(db[c][id],v):v;save();noter(c,id);emit(c)},
    add(c,v){const id=rid(12);S.set(c,id,v);return id},
    confirme(c,v,fixe){const non={code:"permission-denied"},id=fixe||rid(12),pris=p=>(p.fixe=!!fixe,p),avant=db[c]&&db[c][id];
      /* comme les règles des retours : une fiche en place ne se réécrit qu'à l'identique (#433) */
      if(!cleSure(c)||!cleSure(id)||fsProblem(v)||LS.get("ion27:deny")==="1"||avant&&JSON.stringify(avant)!==JSON.stringify(v))return pris(Promise.reject(non));
      db[c]=db[c]||{};db[c][id]=v;emit(c,false,true);
      if(LS.get("ion27:deny")==="apres")return pris(new Promise((_,ko)=>setTimeout(()=>{if(avant)db[c][id]=avant;else delete db[c][id];emit(c);ko(non)},300)));
      save();emit(c);
      /* tests : la réponse n'arrive jamais, comme une appli fermée hors ligne */
      return pris(LS.get("ion27:muet")==="1"?new Promise(()=>{}):Promise.resolve())},
    /* comme updateDoc : une fiche absente n'est pas créée, l'échec est annoncé (#324) */
    upd(c,id,p){
      /* tests : écriture montrée plus tard, comme Firebase ; entre-temps la fiche a pu être retirée (#367) */
      if(LS.get("ion27:lent")==="1")return void setTimeout(()=>{LS.set("ion27:lent",null);load();S.upd(c,id,p);emit(c)},200);
      if(bad(p)||!cleSure(c)||!cleSure(id))return;const o=db[c]&&db[c][id];if(!o)return fail({code:"not-found"});for(const k in p)setP(o,k,p[k]);save();noter(c,id);emit(c)},
    del(c,id){if(!cleSure(c)||!cleSure(id))return;if(LS.get("ion27:deny")==="apres")return tardDel(c,id);if(denied())return;if(db[c])delete db[c][id];save();emit(c,true)},
    /* comme waitForPendingWrites : réponse seulement avec du réseau, refus compris */
    confirmed(){return new Promise(ok=>{const v=()=>navigator.onLine&&!enVol?ok():setTimeout(v,200);v()})},
    /* comme la base : le skipper seul, et une semaine close (#238) ; hors ligne, pas de réponse */
    async usageSemaine(s){if(!navigator.onLine)throw new Error("hors ligne");if(!ISSK||LS.get("ion27:deny")==="1"||Date.parse(s)+10*864e5>now())throw{code:"permission-denied"};load();return(db.usage||{})[s]||null},
    plus(c,id,f){if(LS.get("ion27:deny")==="1"||![c,id,f].every(cleSure))return;const o=(db[c]=db[c]||{})[id]=db[c][id]||{};o[f]=(o[f]||0)+1;try{localStorage.setItem(key,JSON.stringify(db))}catch(_){}},
    move(from,to,id,v){if(bad(v))return;S.set(to,id,v);S.del(from,id)},
    async create(c,id,v){load();if(db[c]&&db[c][id])return false;if(bad(v))return false;S.set(c,id,v);return true},
    async publish(from,to,id,make){if(LS.get("ion27:deny")==="1")throw{code:"permission-denied"};load();const d=db[from]&&db[from][id];if(!d)return false;if(db[to]&&db[to][id])return"pris";const v=make(d);if(bad(v))return false;S.move(from,to,id,v);return true},
    async createKey(code){if(db.meta&&db.meta.skkey)return false;db.meta=db.meta||{};db.meta.skkey={code};save();return true},
    async addDevice(code){if(!(db.meta&&db.meta.skkey&&db.meta.skkey.code===code))return false;(db.meta.dev=db.meta.dev||{})[uid]=1;save();return true},
    async isDevice(){return!!(db.meta&&db.meta.dev&&db.meta.dev[uid])},
    // connexion Google simulée : en démo, « Se connecter avec Google » réussit toujours
    isGoogle(){return LS.get("ion27:gg")==="1"},email(){return"skipper@example.com"},async unlink(){LS.set("ion27:gg",null)},async google(){LS.set("ion27:gg","1");return{ok:true}},
    async getOwner(){if(LS.get("ion27:noowner")==="1")return undefined/* tests : rôle illisible */;return db.meta&&db.meta.owner?db.meta.owner.uid:null},
    /* essais de l'entrée avec Google (#535) : la porte du faux Firebase, seulement si l'essai la demande */
    porte:LS.get("ion27:porte-essai")!=="1"?undefined:(()=>{const G=()=>LS.get("ion27:gg")==="1",MEL="camille@example.com",P=()=>(db.porte=db.porte||{etat:"absente",code:null,membres:{},bannis:{}});
      return{async proprio(){load();return!!db.meta&&!!db.meta.owner&&db.meta.owner.uid===uid},async etat(){load();return P().etat},google:G,prenomGoogle:()=>G()?"Camille":"",
        async moi(){load();if(P().lent)await new Promise(r=>setTimeout(r,P().lent));return{membre:!!P().membres[uid],banni:!!P().bannis[MEL]}},
        async entrer(i){load();const p=P();if(p.bannis[MEL])throw{code:"banni"};if(!(p.attendus||{})[MEL]&&(p.code===null||String(i||"")!==p.code))throw{code:"lien"};p.membres[uid]={uid,a:MEL};save()},
        async nommer(n){load();if(P().membres[uid]){P().membres[uid].n=n;save()}},async noter(){},async mesPrenoms(){load();return G()?P().connu||"":""},async codeLire(){return P().code},async changer(){LS.set("ion27:gg",null)},
        async ouvrir(){load();const p=P();if(p.etat!=="absente")return false;if(p.code===null)p.code="";p.etat="on";save();return true},
        async membres(){load();if(P().refus)throw{code:"permission-denied"};return Object.values(P().membres)},async bannis(){load();return Object.entries(P().bannis).map(([id,x])=>({id,...x}))},
        async retirer(a){load();const p=P();for(const k in p.membres)if(p.membres[k].a===a)delete p.membres[k];if(p.attendus)delete p.attendus[a];p.bannis[a]={a};save()},
        async designer(x){load();const p=P();delete p.bannis[x.a];(p.attendus=p.attendus||{})[x.a]={a:x.a,n:x.n,v:x.v,t:x.t,k:(window.RECETTE?"rec_":"")+K.replace(/^rec_/,"")};save()},async attendus(){load();return Object.values(P().attendus||{})},
        async equipages(){load();return Object.values(P().membres).concat(Object.values(P().attendus||{})).map(x=>({a:x.a,n:x.n}))},
        async remettre(id){load();delete P().bannis[id];save()},async couper(){load();P().code=rid(12);save();return P().code},
        suivre(){return()=>{}}}})(),
    async claimOwner(){if(LS.get("ion27:deny")==="1")throw{code:"permission-denied"};if(db.meta&&db.meta.owner)throw new Error("déjà un propriétaire");if(db.meta&&db.meta.skkey&&!ISSK)throw new Error("code skipper requis");if(!S.isGoogle())throw new Error("Google requis");db.meta=db.meta||{};db.meta.owner={uid};save();return true}};
  return S}

/* Recette : le voyage d'essai créé par l'appareil n'est pas déclaré dans les règles Firebase,
   qui refusent alors toute écriture (#74). On dit pourquoi, au lieu d'un échec muet. */
const UNDECL_MSG="Ce voyage d'essai n'est pas déclaré dans la base : rien ne s'y enregistre. Ouvre plutôt l'invitation de la recette.";
let UNDECL=false;
function undeclared(e){if(!(window.RECETTE&&TK&&TK.startsWith("essai-")&&e&&e.code==="permission-denied"))return false;
  UNDECL=true;toast(UNDECL_MSG,9000);renderCrew();return true}

/* Remplace un fb.js resté de la version précédente avant de le charger (#104, voir dropStale). */
async function freshFb(){
  if(!window.FBH||!window.caches||!crypto.subtle)return;
  const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("").slice(0,16);
  /* réseau faible : au bout de 8 s on repart avec l'ancienne copie */
  const get=u=>{const a=new AbortController();setTimeout(()=>a.abort(),8000);return fetch(u,{signal:a.signal}).then(async r=>{if(r.ok)await r.clone().arrayBuffer();return r})};
  try{await dropStale(caches,window.RECETTE?"ion27rec-":"ion27-",new URL("fb.js",location.href).href,window.FBH,sha,get)}catch(e){console.warn("fb.js",e)}}

/* ---------- dernier programme reçu (#137) ----------
   Avec un réseau qui répond à peine, la base met des dizaines de secondes à s'ouvrir. On garde sur
   le téléphone les journées et le programme confirmés par le serveur, et on les affiche tout de
   suite au démarrage. La copie ne sert qu'à l'affichage : tant que la synchro n'est pas là
   (progReady), ni modification ni publication, pour ne rien écraser avec une vieille version. */
const RDY={};let SNAP={};
/* dossiers confirmés par le serveur au moins une fois depuis l'ouverture (#31), et leur nombre de fiches (#282) */
const SRV={},NSRV={};
/* documents pas encore reçus par le serveur, par dossier : « à envoyer » (#315) */
const ATT={};
const snapKey=()=>"ion27:snap:"+tripPath(TK,!!window.RECETTE);
const toMap=l=>Object.fromEntries(okDocs(l).map(d=>{const{id,...r}=d;return[id,r]}));
function progReady(){return!!(ST&&RDY.prog&&RDY.days)}
function progLock(){if(progReady())return false;toast("Le programme n'est pas encore synchronisé : réessaie avec du réseau",4000);return true}
function snapApply(){
  try{const s=JSON.parse(LS.get(snapKey()));if(s&&s.at>0)SNAP=s}catch(_){}
  if(!SNAP.at)return;
  if(Array.isArray(SNAP.prog))PROG=cleanProg(toMap(SNAP.prog));
  if(Array.isArray(SNAP.days))DAYO=cleanDays(toMap(SNAP.days));
  schedRefresh();
  horsLigneDit()}
/* Avec du réseau, aucun message : le programme se met à jour tout seul. Sans réseau, une ligne au-dessus de « Une
   remarque » dit de quand il date. Elle est hors de la mise en page : rien ne bouge quand le réseau change. */
function horsLigneDit(){const e=$("hlD");if(!e)return;const t=!navigator.onLine&&!VIS&&TK?mentionHorsLigne(SNAP.at,now()):"";
  e.textContent=t;e.hidden=!t}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")horsLigneDit()}); /* « d'aujourd'hui » devient « d'hier » */
/* Faut-il prendre ce qui arrive ? Une liste vide venue de la seule copie de la base ne prouve rien
   (elle effacerait le dernier programme) ; une liste vide confirmée par le serveur, si. */
function progTake(c,l,meta){
  const d=progDecide(l.length,meta.cache,RDY[c],Array.isArray(SNAP[c])&&SNAP[c].length);
  if(!d.take)return false;
  if(d.sure)RDY[c]=1;
  /* Une fois le serveur entendu, tout ce qui suit entre dans la copie, modifications faites hors ligne
     comprises (une suppression en file n'est même pas marquée « en attente » par la base). Sinon à la relance on
     revoyait l'ancienne journée et son bouton « Revenir… » (#171). La date reste celle du serveur. */
  const sure=!meta.cache&&!meta.pending;
  if(sure||RDY[c]){SNAP[c]=l;if(sure)SNAP.at=now();const s=JSON.stringify(SNAP);LS.set(snapKey(),s);if(LS.get(snapKey())!==s)LS.set(snapKey(),null)}
  return true}
/* attend le délai, ou moins si le réseau revient ou si l'on revient sur l'appli */
const retryWait=ms=>new Promise(ok=>{const fin=()=>{clearTimeout(t);removeEventListener("online",fin);document.removeEventListener("visibilitychange",vu);ok()},vu=()=>{if(document.visibilityState==="visible")fin()},t=setTimeout(fin,ms);
  addEventListener("online",fin);document.addEventListener("visibilitychange",vu)});

/* Une suppression partie sans réseau n'apparaît nulle part : on la note (suppSuivi, core.js). La marque est par
   voyage, gardée après fermeture. Un fb.js ancien sans confirmed() ne la pose pas : elle resterait pour toujours. */
let SUPP=null;
const suppKey=()=>"ion27:supp:"+tripPath(TK,!!window.RECETTE);
function suppBrancher(){if(!ST.confirmed)return;
  SUPP=suppSuivi(()=>LS.get(suppKey()),v=>LS.set(suppKey(),v?now()+"-"+rid(4):null) /* valeur neuve à chaque fois : les autres fenêtres sont prévenues */,()=>ST.confirmed(),()=>updDot());
  const del=ST.del;ST.del=(c,id)=>{del(c,id);SUPP.noter()};
  /* une autre fenêtre de l'appli ; en recette, la clé écrite est préfixée « rec: » */
  addEventListener("storage",e=>{if(!e.key||!e.key.endsWith(suppKey()))return;if(e.newValue)SUPP.reprendre();updDot()});
  SUPP.reprendre()}
/* quelque chose écrit sur ce téléphone n'est pas encore confirmé par la base */
const enAttente=()=>Object.values(SYNC.pending).some(Boolean)||!!(SUPP&&SUPP.attente());

/* ---------- lien qui ne mène à aucun voyage (#282) ----------
   Le lien ouvert est-il bon ? Une fiche ou un propriétaire lus sur le serveur : oui. Tout vide, confirmé par le serveur
   (lienVide, core.js) : il a été coupé. On remet le voyage d'avant s'il y en avait un, sinon on redemande le lien.
   Hors ligne on ne sait rien, donc on ne dit rien. LIENV : 0 pas encore su, 1 on revérifie, 2 bon. */
const DOSSIERS=["crew","bring","polls","ideas","docs","news","conf","envies","carnet","carnetp","boat","quiz","notes","manoeuvres"];
/* la phrase, sur l'accueil et dans l'espace équipage : ici, car les deux se dessinent dès l'ouverture */
const LIENDIT="<b>Ce lien ne mène à aucun voyage.</b> Il a sans doute été coupé : copie-le en entier, ou redemande-le au skipper.";
const lienDit=()=>SS.get("ion27:lienfaux")==="seul";
let LIENV=0,LIENT=false; /* LIENT : la réponse tarde, on propose de revenir */
const lienTout=()=>["prog","days",...DOSSIERS];
/* la note du lien pas encore vérifié ne parle que du voyage principal, pas d'un second voyage ouvert */
const lienAvant=()=>coAutre()?null:coAvant();
const lienFaux=owner=>lienVide({sk:skReel(),code:SKC,owner,n:NSRV,dossiers:lienTout()});
/* la note n'est levée que si une autre fenêtre n'a pas ouvert un autre lien entre-temps */
function lienBon(){LIENV=2;if(coAvant()){if(LS.get("ion27:k")===TK)LS.set("ion27:avant",null);if(NSRV.crew!==undefined){prenomCherche();schedAskMe()}}renderLien()}
let LIENR=0;
async function lienControle(){if(LIENV||!coRemet||coAutre()||!ST)return;
  /* sans vraie base (démo, essais), un voyage vide est normal ; les tests posent ion27:verif. Celui que la recette crée toute seule aussi */
  const sans=ST.mode==="local"&&LS.get("ion27:verif")!=="1"||window.RECETTE&&TK.startsWith("essai-");
  if(sans||SKC||skReel()||OWNER||lienTout().some(c=>NSRV[c]>0)){lienBon();return}
  if(!lienFaux(null))return;
  /* tout est vide : le propriétaire est redemandé ici, car celui du démarrage a pu être lu dans la copie du téléphone, ou pas
     du tout (hors ligne à l'ouverture). Pas de réponse : on réessaie, de moins en moins souvent, et au retour du réseau. */
  LIENV=1;const o=await ST.getOwner().catch(()=>undefined);LIENV=0;
  if(o){lienBon();return}
  if(o===undefined||navigator.onLine===false){clearTimeout(LIENR);LIENRN=Math.min(60000,LIENRN*2);LIENR=setTimeout(lienControle,LIENRN);return}
  if(!lienFaux(o))return;
  LIENV=1;console.warn("lien d'invitation : aucun voyage à cette adresse");lienRemet(true)}
let LIENRN=2000;addEventListener("online",()=>{LIENRN=2000;lienControle()});
/* revenir à ce que le téléphone ouvrait. faux : le lien est faux, on le dira après le rechargement (notes.js). Une seule
   fois : le réseau peut revenir pendant que la page s'en va, et le contrôle dirait « coupé » à qui vient de choisir (#630) */
let LIENP=false;
function lienRemet(faux){if(LIENP)return;LIENP=true;const garde=coRemet(TK);SS.set("ion27:lienfaux",faux?(garde?"garde":"seul"):null);
  history.replaceState({ion:0},"",location.pathname+location.search);location.reload()}
setTimeout(()=>{LIENT=true;renderLien()},8000);

/* Démarrage de la synchro. Chaque collection est suivie en direct (ST.sub) ; en cas
   d'erreur réseau, on réessaie avec un délai qui double (2 s → 60 s max) et tout de suite
   au retour sur l'appli. Les données reçues passent par les filtres de core.js avant
   d'aller dans DATA, puis l'affichage est redessiné au prochain rafraîchissement d'écran. */
async function initStore(){if(window.DBG)DBG.ev("démarrage, version "+window.APPV+" invitation:"+!!TK+" skipper:"+ISSK+" visiteur:"+VIS+" phase:"+PHASE());
  if(VIS){initVisitor();return}
  if(!TK){SYNC.ready=true;renderCrew();return}
  snapApply();
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  const cfg=window.FIREBASE_CONFIG;
  if(cfg&&cfg.apiKey&&!new URLSearchParams(location.search).has("local")){
    /* la connexion est réessayée sans recharger la page : 2 s, puis le double, 60 s au plus */
    let mod=null;
    for(let n=0,d=2000;!ST;n++,d=Math.min(60000,d*2)){
      try{await freshFb();mod=mod||await import("./fb.js"+(n?"?r="+n:""));ST=await mod.makeFire(cfg,tripPath(TK,!!window.RECETTE),window.FIREBASE_EMU||null,window.RECETTE?"recette":undefined);SYNC.err=null}
      catch(e){console.warn("Firebase",e);SYNC.err=String(e&&e.message||e);renderCrew();updDot();await retryWait(d)}}
  }else ST=makeLocal(TK);
  suppBrancher();
  /* après le « Enregistré » affiché par l'action elle-même, pour que l'échec ait le dernier mot */
  ST.onError=e=>(WFAILS++,wxRefus(e),setTimeout(()=>{if(!undeclared(e))toast("Échec : ce changement n'a pas été enregistré",6000)},0));
  UID=ST.uid;SYNC.mode=ST.mode;if(window.DBG)DBG.ev("connecté "+ST.mode);
  const ERRS={},RETRY={};
  const fix=(c,cb,delay)=>{try{ST.sub(c,(list,meta)=>{if(ERRS[c]){delete ERRS[c];if(!Object.keys(ERRS).length)SYNC.err=null}SYNC.pending[c]=!!meta.pending;SYNC.cache=!!meta.cache;ATT[c]=new Set(meta.att||[]);FRESH[c]=!meta.cache&&!meta.pending;if(!meta.cache)SRV[c]=1;if(FRESH[c])NSRV[c]=list.length;else delete NSRV[c];RAW[c]=list;cb(list,meta);lienControle();if(c.startsWith("carnet"))cnCheck();updDot()},err=>{console.warn("sync",c,err);ERRS[c]=1;SYNC.err=String(err&&err.message||err);renderCrew();updDot();
    const d=Math.min(60000,(delay||2000)*2);clearTimeout(RETRY[c]);RETRY[c]=setTimeout(()=>fix(c,cb,d),d);RETRY[c+"_f"]=()=>fix(c,cb,2000)})}catch(e){console.warn(e)}};
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")Object.keys(ERRS).forEach(c=>{clearTimeout(RETRY[c]);const f=RETRY[c+"_f"];if(f)f()})});
  fix("prog",(l,meta)=>{if(!progTake("prog",l,meta))return;PROG=cleanProg(toMap(l));if(progReady()&&FRESH.prog&&FRESH.days)majRecu();schedRefresh();schedCrew();schedPub();metPrefetch();wxAuto()});
  fix("days",(l,meta)=>{if(!progTake("days",l,meta))return;DAYO=cleanDays(toMap(l));if(progReady()&&FRESH.prog&&FRESH.days)majRecu();schedRefresh();schedPub();metPrefetch();wxAuto()});
  const CLEAN={crew:cleanCrew,bring:cleanBring,polls:cleanPolls,docs:cleanDocs,news:cleanNews,conf:cleanConf,notes:cleanNotes};
  DOSSIERS.forEach(c=>fix(c,l=>{gotIt(c,l);if(c==="carnet"){DATA.wx=cleanWx(l);DATA.bord=cleanBord(l);DATA.ici=cleanIci(l)} /* météo, livre de bord et lieux notés voyagent avec le carnet (#35, #315) */
    if(c==="boat")boatPhotos(l);const ficheAvant=c==="boat"&&BOATVU&&JSON.stringify(DATA.boat);if(c==="boat")BOATVU=1;l=c==="quiz"?cleanQuiz(l,QKEYS):c==="manoeuvres"?cleanMan(l):c==="boat"?cleanBoat(l,BOAT_CHAMPS):c==="ideas"?cleanIdeas(l):c==="envies"?cleanEnvies(l):c.startsWith("carnet")?cleanCarnet(l):(CLEAN[c]||okDocs)(l);if(c==="crew"){setTimeout(syncBadges,0);if(LIENV===2||!lienAvant())schedAskMe(); /* pas de prénom demandé pour un voyage qui n'existe peut-être pas (#282) */setTimeout(showNews,0)}if(c==="ideas")setIdeas(l);else DATA[c]=l;if(c==="crew"&&(LIENV===2||!lienAvant()))prenomCherche();if(c==="ideas"||c==="crew")blocsRefresh();schedCrew();if(c==="envies"||c==="crew")envyRefresh(); /* les pouces (carte, cartes du programme, fiche) suivent la liste (#370) */if(c==="notes")notesRefresh();if(c==="docs")renderUrg();if(c==="boat"){applyBoatName(!SYNC.cache||!!DATA.boat.nom);if(ficheAvant!==JSON.stringify(DATA.boat))renderSec(true)}if(c==="ideas"&&S.vb)draw();if(c==="ideas"||c==="conf")schedPub();if(c==="news"||c==="carnetp")showNews();usRafraichit()}));
  SYNC.ready=true;
  retRejouer();
  skInit();
  renderCrew();updDot();apRetour()}
/* Dans le menu du skipper : son compte et le mode équipier (#363). */
function skCompte(){
  if(window.DEMO)return''; /* la démo (#345) n'a ni compte ni lien d'invitation */
  if(ISSK&&OWNER===UID)return'<h3>Mode skipper ✓</h3><p class="hint2">Connecté avec ton compte Google : toi seul peux modifier le programme (bouton « Modifier » sur chaque fiche et chaque journée). Sur un autre appareil, ouvre le lien d\'invitation puis connecte-toi avec le même compte.</p>'+eqBouton();
  return'<h3>Mode skipper ✓</h3><p class="hint2">Tu peux modifier le programme : bouton « Modifier » sur chaque fiche et chaque journée. Connecte ton compte Google : il remplacera le code skipper, et plus personne d\'autre ne pourra devenir skipper.</p><button class="btn" data-a="skGoogle">Se connecter avec Google</button>'+eqBouton();
}
/* Bloc « skipper » de l'onglet Équipage : propriétaire Google, ancien mode à relier, ou
   simple lien discret pour le skipper qui ouvre l'appli sur un nouvel appareil. */
function skBlock(){if(EQ||ISSK||window.DEMO)return'';const G=!!(ST&&ST.isGoogle&&ST.isGoogle());
  if(!ST||!ST.google)return'';
  if(UNDECL)return'<p class="note">'+esc(UNDECL_MSG)+'</p><button class="btn s sm" data-a="skGoogle">Se connecter avec Google</button>';
  // en recette, la connexion est ce qu'on vient essayer : bouton bien visible
  if(window.RECETTE&&OWNER===null)return'<h3>Essai du mode skipper</h3><p class="hint2">Connecte-toi avec ton compte Google pour devenir le skipper de ce voyage d\'essai.</p><button class="btn" data-a="skGoogle">Se connecter avec Google</button>';
  return'<p class="hint2 skg">Tu es le skipper ? <button class="lnk" data-a="skGoogle">Se connecter avec Google</button>'+(G?' (compte Google relié, mais pas skipper de ce voyage)':'')+'</p>'}
const usBouton=()=>'<p><button class="btn s skm" data-a="usEcran">Ce qui sert</button></p>';
const eqBouton=()=>window.DEMO?'':'<p><button class="btn s skm" data-a="eqOn">Passer en équipier</button></p><p class="hint2">Ton appli sans tes boutons de skipper, avec ton prénom et tes votes. Ce que tu y fais est réel.</p>';
/* Qui est skipper (v1.15, voir skRole dans core.js). 1) S'il existe un propriétaire Google,
   lui seul l'est. 2) Sinon, ancien mode par code (lien #s= ou appareil déjà rattaché).
   3) Un appareil skipper connecté avec Google enregistre tout seul son compte comme
   propriétaire : c'est la bascule, sans code à retrouver. Hors ligne, on garde l'état connu. */
let OWNER=null,SKSUR=false; /* SKSUR : le serveur a répondu sur le rôle (#35) */
async function skInit(){if(EQ||!ST||!ST.getOwner)return; /* mode équipier : aucun contrôle ne rend les droits (#297) */
  const owner=await ST.getOwner();OWNER=owner;
  if(owner===null){if(SKC&&!ISSK)await claimSkipper();else if(SKC)await attach();else if(!ISSK&&ST.isDevice&&await ST.isDevice().catch(()=>false))setSk(true)}
  const r=skRole({owner,uid:UID,device:ISSK,wasSk:ISSK});if(window.DBG)DBG.ev("rôle skipper "+r+" google:"+ST.isGoogle());
  if(r==="owner"){if(!ISSK)setSk(true)}else if(r==="no"&&ISSK)setSk(false);
  if(owner===null&&ISSK&&ST.isGoogle())await claimOwner();
  SKSUR=owner!==undefined;usageRole(owner);renderCrew();lienControle()}
/* Un téléphone skipper par code doit rester rattaché sous son compte du moment. Ce compte change
   quand le compte Google était déjà connu (essai en recette, autre téléphone) : sans ce
   rattachement, l'appli se dirait skipper mais toutes ses écritures seraient refusées. Refait à
   chaque ouverture tant qu'il n'y a pas de propriétaire, donc réparable après un échec réseau. */
async function attach(){if(!SKC||!ISSK)return;try{if(!(await ST.isDevice()))await ST.addDevice(SKC)}catch(e){console.warn("rattachement",e)}}
/* Enregistre le compte Google comme propriétaire. Si l'appli a changé de compte (Google déjà
   relié ailleurs), ce nouveau compte doit d'abord se rattacher avec le code gardé sur
   l'appareil : sans cela les règles refuseraient. */
async function claimOwner(){
  // définitif : on fait confirmer, et on détache le compte Google s'il s'agit du mauvais
  if(!confirm("Faire de "+(ST.email()||"ce compte Google")+" le seul skipper de ce voyage ? C'est définitif.")){
    try{await ST.unlink()}catch(e){console.warn(e)}await attach();toast("Compte non enregistré : reconnecte-toi avec le bon");renderCrew();return}
  await attach();
  try{await ST.claimOwner();OWNER=UID;if(!ISSK)setSk(true);toast("Compte Google enregistré : toi seul es skipper");if(window.DBG)DBG.ev("propriétaire enregistré")}
  catch(e){console.warn("propriétaire",e);undeclared(e)}}
async function googleSk(){if(EQ)return; /* sans cela, « propriétaire définitif » serait proposé (#297) */
  if(!ST||!ST.google){toast("Il faut être connecté à Firebase");return}
  if(!navigator.onLine){toast("Il faut du réseau pour se connecter");return}
  // sans le code gardé sur l'appareil, un changement de compte ferait perdre le mode skipper
  if(OWNER===null&&ISSK&&!SKC){toast("Ouvre d'abord ton lien skipper sur ce téléphone, puis reconnecte-toi");return}
  const r=await ST.google();
  if(!r.ok){if(window.DBG)DBG.ev(googleRate(r.code));toast(/popup-blocked|cancelled|closed/.test(r.code)?"Fenêtre Google fermée ou bloquée : réessaie":r.code==="auth/operation-not-allowed"?"Connexion Google pas encore activée dans Firebase":"Échec de la connexion Google");console.warn("google",r.code);return}
  if(r.switched){location.reload();return}
  await skInit();
  // voyage sans code skipper (essai tout neuf) : le premier compte Google en devient propriétaire,
  // les règles refusent sinon
  if(OWNER===null&&!ISSK){await claimOwner();renderCrew()}
  if(!ISSK)toast(UNDECL?UNDECL_MSG:"Connecté avec Google, mais ce compte n'est pas le skipper de ce voyage",UNDECL?9000:undefined)}
function setSk(v){if(!v&&ISSK)usOublie();ISSK=v;LS.set("ion27:sk:"+TK,v?"1":null);document.documentElement.classList.toggle("isSk",v);if(ME&&v)ST.set("crew",ME,{sk:true},true);renderCrew();refreshProg();showNews();if(v)usageRole(UID)}
/* Mode skipper : le premier appareil qui ouvre le lien skipper crée la clé skipper du voyage
   (et remplit les listes d'exemple), les suivants s'y rattachent avec le même code. Les
   règles Firestore n'autorisent l'écriture de prog, days et news qu'aux appareils rattachés. */
async function claimSkipper(){
  try{const first=await ST.createKey(SKC);if(first)seed();const ok=await ST.addDevice(SKC);if(ok){setSk(true);toast("Mode skipper activé sur cet appareil")}}
  catch(e){console.warn("skipper",e);toast("Mode skipper : connexion nécessaire la première fois")}}
/*@inclure donnees/listes.js*/
function seed(){
  LISTE_BORD.forEach(([id,t],i)=>ST.set("bring",id,{t,who:null,at:now()+i,by:"skipper"}));
  SONDAGES.forEach(({id,q,opts},i)=>ST.set("polls",id,{q,opts,votes:{},by:"skipper",at:now()+i,closed:false}))}

let rT=0,cT=0;
function schedRefresh(){cancelAnimationFrame(rT);rT=requestAnimationFrame(refreshProg)}
function schedCrew(){cancelAnimationFrame(cT);cT=requestAnimationFrame(renderCrew)}
function refreshProg(){
  applyProg();drawRoutes();pills();renderNights();renderFigures();majRendu();
  const cur=S.list[S.act];const fid=cur&&cur.k==="st"?cur.id:null;
  if(S.day&&!DAY[S.day])S.day=null;
  renderCards(fid&&BY[fid]?fid:null,true);
  if($("sheet").classList.contains("on")&&S.sheetId&&!S.editing){if(BY[S.sheetId])openSheet(S.sheetId,true);else closeSheet()}
}
function updDot(){horsLigneDit();const d=$("crewDot");if(!d)return;const pend=enAttente();
  d.className="dot "+(!TK?"off":SYNC.err?"wait":pend?"wait":(SYNC.mode==="local"||!SYNC.cache)?"ok":"off");
  d.hidden=!TK; /* sans lien de voyage, il n'y a rien à synchroniser */
  /* l'onglet Équipage n'est pas sur l'accueil (#538) : « à envoyer » se voit aussi sur « À venir » */
  $("accDot").className="dot"+(TK&&(pend||SYNC.err)?" wait":"");
  const s=$("syncL");if(s)s.outerHTML=syncLine()}
function syncLine(){const[c,t]=etatSync({demo:SYNC.mode==="local",erreur:!!SYNC.err,connecte:!!ST,enAttente:enAttente(),copie:SYNC.cache,horsLigne:!navigator.onLine});
  return'<div class="syncL" id="syncL"><i style="background:'+c+'"></i><span>'+esc(t)+'</span></div>'}
addEventListener("online",()=>{SYNC.online=true;updDot()});addEventListener("offline",()=>{SYNC.online=false;updDot()});

