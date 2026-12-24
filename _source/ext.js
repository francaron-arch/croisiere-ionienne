
/* =====================================================================
   ext.js : tout ce qui est partagé ou modifiable (injecté dans app.html après core.js).

   Sommaire
   - applyProg, renderNights ....... applique au programme d'origine les modifs du skipper,
                                     recalcule les trajets en mer et les alertes
   - utilitaires ................... LS (localStorage sans erreur), rid, toast
   - clé d'équipage, stockage ...... lecture du lien (#k, #s, #v), makeLocal (mode démo),
                                     initStore (abonnement Firestore + filtrage), mode skipper
   - membres, espace équipage ...... onglets Idées, Votes, Résas, Qui apporte quoi,
                                     Équipage (render + clics + formulaires)
   - mode skipper : édition ........ éditeur de fiche et de journée, placement sur la carte
   - phases, idées ................. PHASE() (prép., juste avant, pendant, après), idées
   - escales proposées ............. votes, « retenir », retirer et remettre, carte
   - accueil, installation ......... goHome, aide à l'installation
   - Navily, météo, visiteur, annonces, résas, recherche d'idées, photos d'idées
   - filtres de la légende, barre des jours, prénom à la première ouverture

   Données : DATA.<collection> (listes déjà filtrées par core.js), PROG/DAYO (modifs du
   skipper). Écriture toujours via ST.set/add/upd/del, qui vise Firestore ou le mode démo.
   ===================================================================== */

function applyProg(){
  const clone=o=>JSON.parse(JSON.stringify(o));
  const items=[...STOPS0,...POIS0].map(clone),byId=Object.fromEntries(items.map(o=>[o.id,o]));
  for(const id in PROG){const p=PROG[id];if(!p)continue;if(byId[id])Object.assign(byId[id],p);else if(p.type&&p.la!=null&&p.name){const o={id,...p};items.push(o);byId[id]=o}}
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
  USED=new Set(["sam1"]);DAYS.forEach(d=>d.segs.forEach(k=>USED.add(k)));Object.values(LONGD).forEach(d=>d.segs.forEach(k=>USED.add(k)));
  const uniq=a=>a.filter((x,i)=>a.indexOf(x)===i);
  W_MAIN=uniq(DAYS.filter(d=>d.id!=="s28").flatMap(d=>d.stops));
  W_LONG=uniq(DAYS.filter(d=>d.id!=="s28").flatMap(d=>LONGD[d.id]?LONGD[d.id].stops:d.stops));
  TOT=DAYS.reduce((s,d)=>s+dayLen(d),0);
  TOTL=TOT-dayLen(DAY.jeu)-dayLen(DAY.ven)+dayLen(LONGD.jeu)+dayLen(LONGD.ven);
}
/* Refait les trajets de toute la semaine : chaque journée part de l'endroit où l'on a dormi la
   veille, même quand c'est la veille qui a changé. Les trajets dessinés à la main sont gardés tant
   que les deux escales n'ont pas bougé ; les autres sont calculés (seaRoute, core.js).
   Appelée dès le premier affichage : n'utiliser ici ni DATA ni les constantes de ce fichier. */
function routeDays(clone){
  Object.keys(ROUTES).forEach(k=>{if(k.includes("~")){delete ROUTES[k];delete LEN[k];SYN.delete(k)}});
  DAYS.forEach((d,i)=>{if(d.id==="sam"||d.id==="s28"){d.segs=[];return}const p=DAYS[i-1];resegment(d,p.night||p.stops[p.stops.length-1],d.id)});
  /* options longues : on repart toujours de l'original, puis on enchaîne depuis la veille */
  const L0=applyProg.long0||(applyProg.long0=clone(LONGD));let prev=DAY.mer.night;
  ["jeu","ven"].forEach(id=>{const d=clone(L0[id]);d.seq=d.seq.filter(x=>BY[x]);d.stops=d.seq.filter(x=>NAV_T.includes(BY[x].type));resegment(d,prev,"L");prev=d.night;LONGD[id]=d});
  DAYS.forEach((d,i)=>{const b=DAYS0[i];
    d.stale=!(DAYO[d.id]&&DAYO[d.id].tl)&&(d.stops.join()!==b.stops.join()||(i>0&&d.id!=="s28"&&DAYS[i-1].night!==DAYS0[i-1].night));
    d.alerts=dayAlerts({id:d.id,miles:dayLen(d),types:d.stops.map(x=>BY[x].type),night:d.night&&BY[d.night]?BY[d.night].type:""})})}
function stopMoved(id){const o=STOPS0.find(x=>x.id===id);return!!o&&(o.la!==BY[id].la||o.lo!==BY[id].lo)}
function resegment(d,start,tag){
  const long=tag==="L";let prev=start;const segs=[];
  d.stops.forEach(s=>{if(!prev||s===prev){prev=s;return}
    let k=Object.keys(SEGS).find(x=>(x[0]==="L")===long&&SEGS[x][0]===prev&&SEGS[x][1]===s&&ROUTES[x]&&!stopMoved(prev)&&!stopMoved(s));
    if(k&&!long&&k.slice(0,3)!==d.id){const a=d.id+"~"+prev+"~"+s;ROUTES[a]=ROUTES[k];LEN[a]=LEN[k];k=a}
    if(!k){const A=BY[prev],B=BY[s];if(!A||!B){prev=s;return}
      const key=[A.la,A.lo,B.la,B.lo].join(),memo=applyProg.memo||(applyProg.memo={});
      if(!memo[key])memo[key]=seaRoute(applyProg.grid||(applyProg.grid=seaGrid(LAND)),[A.la,A.lo],[B.la,B.lo]);
      k=(long?"L":d.id)+"~"+prev+"~"+s;ROUTES[k]=memo[key];LEN[k]=plen(memo[key]);SYN.add(k)}
    segs.push(k);prev=s});
  d.segs=segs;
  const nights=d.stops.filter(x=>["nuit","base"].includes(BY[x].type));d.night=nights.length?nights[nights.length-1]:(d.stops[d.stops.length-1]||start);
}
function drawRoutes(){$("rtG").innerHTML=RK().map(k=>{const d=pathD(ROUTES[k]),dash=k[0]==="L"||k==="sam1"||SYN.has(k);return'<g class="seg" data-s="'+k+'"><path class="rt case" d="'+d+'"/><path class="rt ln'+(dash?" dash":"")+'" style="stroke:'+segCol(k)+'" d="'+d+'"/></g>'}).join("")}
function renderNights(){const rows=[];DAYS.forEach(d=>{d.stops.forEach(id=>{const o=BY[id];if(o.type==="port")rows.push([d,o,"port"])});if(d.night&&BY[d.night]&&d.id!=="s28")rows.push([d,BY[d.night],BY[d.night].type==="base"?"base":"nuit"])});
  $("nights").innerHTML=rows.map(([d,o,t])=>'<div style="--c:'+d.c+'"><span class="k'+(t==="base"?" h":"")+'" style="'+(t==="port"?"border-radius:9px":"")+'">'+ico(TY[t].i)+'</span><div><b>'+esc(d.d)+' · '+esc(o.name)+'</b><span>'+esc(TY[t].l)+(o.pitch?' — '+esc(o.pitch):'')+'</span></div></div>').join("")}

/* ---------- utilitaires ---------- */
const LS={get(k){try{return localStorage.getItem(k)}catch(_){return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(_){}}};
const rid=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return[...a].map(x=>"abcdefghijkmnpqrstuvwxyz23456789"[x%32]).join("")};

const AVC=["#e4572e","#17a398","#3b8bd4","#8e5bc0","#ee7f2d","#c2588e","#2fa86e","#d99a00","#0a3b58","#6b7787","#b5651d","#12a5a0"];
function toast(t,ms){let el=$("toast");if(!el){el=document.createElement("div");el.id="toast";el.className="toast";document.body.appendChild(el)}el.textContent=t;el.classList.add("on");clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove("on"),ms||2400)}
const now=()=>Date.now();

/* ---------- clé d'équipage, stockage ----------
   Le lien d'invitation porte la clé du voyage dans le hash (#k=…), jamais envoyé au serveur
   web. #s=… ajoute le code skipper, #v=… ouvre la vitrine visiteur. Les clés sont gardées
   dans le localStorage pour que l'appli installée s'en souvienne :
   ion27:k (voyage), ion27:s:<k> (code skipper), ion27:me:<k> (qui je suis),
   ion27:sk:<k> (appareil skipper), ion27:news2:<k> (annonces vues), ion27:visname (visiteur). */
const QS=new URLSearchParams(location.hash.slice(1));
const VK=QS.get("v")&&!QS.get("k")?QS.get("v"):null,VIS=!!VK;
let TK=VIS?null:(QS.get("k")||LS.get("ion27:k")),SKC=QS.get("s")||LS.get("ion27:s:"+(QS.get("k")||LS.get("ion27:k")));
/* Recette sans invitation : un voyage d'essai propre à cet appareil, pour tout essayer (dont
   la connexion Google du skipper) sans avoir de lien à retrouver. */
if(window.RECETTE&&!VIS&&!TK){TK="essai-"+rid(16);LS.set("ion27:k",TK)}
if(QS.get("k")){LS.set("ion27:k",TK);if(QS.get("s"))LS.set("ion27:s:"+TK,QS.get("s"))}
let WFAILS=0;
let ST=null,UID=null,ME=TK?LS.get("ion27:me:"+TK):null,ISSK=TK?LS.get("ion27:sk:"+TK)==="1":false;
const SYNC={ready:false,pending:{},cache:true,online:navigator.onLine,err:null,mode:""};
/* shop et exp (courses et caisse, retirées en 1.24) restent dans la base et la sauvegarde,
   mais l'appli ne les lit plus. */
const DATA={crew:[],bring:[],polls:[],ideas:[],ideasOut:[],docs:[],news:[],conf:[],envies:[],carnet:[],carnetp:[],boat:{},quiz:[]};
/* dossiers reçus au moins une fois depuis l'ouverture (copie du téléphone comprise) */
const GOT={};
/* Une liste vide venue de la seule copie du téléphone ne prouve rien (hors ligne, dossier jamais
   reçu) : elle ne vaut que si le serveur a déjà répondu une fois ici. */
function gotIt(c,l){const k="ion27:got:"+c+":"+TK;if(!SYNC.cache&&!GOT[c])LS.set(k,"1");if(l.length||!SYNC.cache||LS.get(k)==="1")GOT[c]=1}
const crewLink=()=>location.origin+location.pathname+"#k="+TK;
const skLink=()=>crewLink()+"&s="+SKC;

/* Mode démo (?local) : même interface que makeFire (fb-entry.js), mais tout reste dans le
   localStorage de l'appareil (clé ion27db:<k>). Sert aux tests et aux essais sans Firebase. */
function makeLocal(K){
  const key="ion27db:"+K;let db={};const load=()=>{try{db=JSON.parse(localStorage.getItem(key))||{}}catch(_){db={}}};load();
  const L={},fail=e=>{console.warn("write",e);if(S.onError)S.onError(e)},save=()=>{try{localStorage.setItem(key,JSON.stringify(db))}catch(e){fail(e)}};
  const bad=v=>{const e=fsProblem(v);if(e)fail(new Error(e));return!!e||denied()};
  /* essai d'un voyage non déclaré (tests) : la base refuse, comme les règles Firebase */
  const denied=()=>{if(LS.get("ion27:deny")!=="1")return false;fail({code:"permission-denied"});return true};
  const emit=c=>(L[c]||[]).forEach(cb=>cb(Object.entries(db[c]||{}).map(([id,v])=>({id,...v})),{pending:!navigator.onLine /* comme Firebase : hors ligne, rien n'est confirmé */,cache:LS.get("ion27:cache")==="1" /* tests : rien reçu du serveur */}));
  addEventListener("storage",e=>{if(e.key===key){load();Object.keys(L).forEach(emit)}});
  let uid=LS.get("ion27:uid");if(!uid){uid="l"+rid(10);LS.set("ion27:uid",uid)}
  const setP=(o,path,v)=>{const ks=path.split(".");let t=o;for(let i=0;i<ks.length-1;i++){if(!t[ks[i]]||typeof t[ks[i]]!=="object")t[ks[i]]={};t=t[ks[i]]}t[ks[ks.length-1]]=v};
  const S={uid,mode:"local",
    sub(c,cb){(L[c]=L[c]||[]).push(cb);setTimeout(()=>emit(c))},
    set(c,id,v,merge){if(bad(v))return;db[c]=db[c]||{};db[c][id]=merge?mergeDeep(db[c][id],v):v;save();emit(c)},
    add(c,v){const id=rid(12);S.set(c,id,v);return id},
    upd(c,id,p){if(bad(p))return;db[c]=db[c]||{};const o=db[c][id]||{};for(const k in p)setP(o,k,p[k]);db[c][id]=o;save();emit(c)},
    del(c,id){if(db[c])delete db[c][id];save();emit(c)},
    move(from,to,id,v){if(bad(v))return;S.set(to,id,v);S.del(from,id)},
    async publish(from,to,id,make){load();const d=db[from]&&db[from][id];if(!d)return false;const v=make(d);if(bad(v))return false;S.move(from,to,id,v);return true},
    async createKey(code){if(db.meta&&db.meta.skkey)return false;db.meta=db.meta||{};db.meta.skkey={code};save();return true},
    async addDevice(code){if(!(db.meta&&db.meta.skkey&&db.meta.skkey.code===code))return false;(db.meta.dev=db.meta.dev||{})[uid]=1;save();return true},
    async isDevice(){return!!(db.meta&&db.meta.dev&&db.meta.dev[uid])},
    // connexion Google simulée : en démo, « Se connecter avec Google » réussit toujours
    isGoogle(){return LS.get("ion27:gg")==="1"},email(){return"skipper@example.com"},async unlink(){LS.set("ion27:gg",null)},async google(){LS.set("ion27:gg","1");return{ok:true}},
    async getOwner(){return db.meta&&db.meta.owner?db.meta.owner.uid:null},
    async claimOwner(){if(LS.get("ion27:deny")==="1")throw{code:"permission-denied"};if(db.meta&&db.meta.owner)throw new Error("déjà un propriétaire");if(db.meta&&db.meta.skkey&&!ISSK)throw new Error("code skipper requis");if(!S.isGoogle())throw new Error("Google requis");db.meta=db.meta||{};db.meta.owner={uid};save();return true}};
  return S}

/* Recette : le voyage d'essai créé par l'appareil n'est pas déclaré dans les règles Firebase,
   qui refusent alors toute écriture (#74). On dit pourquoi, au lieu d'un échec muet. */
const UNDECL_MSG="Ce voyage d'essai n'est pas déclaré dans la base : rien ne s'y enregistre. Ouvre plutôt l'invitation de la recette.";
let UNDECL=false;
function undeclared(e){if(!(window.RECETTE&&TK&&TK.startsWith("essai-")&&e&&e.code==="permission-denied"))return false;
  UNDECL=true;toast(UNDECL_MSG,9000);renderCrew();return true}

/* Démarrage de la synchro. Chaque collection est suivie en direct (ST.sub) ; en cas
   d'erreur réseau, on réessaie avec un délai qui double (2 s → 60 s max) et tout de suite
   au retour sur l'appli. Les données reçues passent par les filtres de core.js avant
   d'aller dans DATA, puis l'affichage est redessiné au prochain rafraîchissement d'écran. */
async function initStore(){if(window.DBG)DBG.log("démarrage, version "+window.APPV,"invitation:"+!!TK,"skipper:"+ISSK,"visiteur:"+VIS,"phase:"+PHASE());
  if(VIS){initVisitor();return}
  if(!TK){SYNC.ready=true;renderCrew();return}
  const cfg=window.FIREBASE_CONFIG;
  if(cfg&&cfg.apiKey&&!new URLSearchParams(location.search).has("local")){
    try{const m=await import("./fb.js");ST=await m.makeFire(cfg,tripPath(TK,!!window.RECETTE),window.FIREBASE_EMU||null,window.RECETTE?"recette":undefined)}
    catch(e){console.warn("Firebase",e);SYNC.err=String(e&&e.message||e);renderCrew();
      addEventListener("online",()=>{if(!ST)location.reload()},{once:true});return}
  }else ST=makeLocal(TK);
  /* après le « Enregistré » affiché par l'action elle-même, pour que l'échec ait le dernier mot */
  ST.onError=e=>(WFAILS++,setTimeout(()=>{if(!undeclared(e))toast("Échec : ce changement n'a pas été enregistré",6000)},0));
  UID=ST.uid;SYNC.mode=ST.mode;if(window.DBG)DBG.log("connecté",ST.mode,"uid "+String(UID).slice(0,6));
  const ERRS={},RETRY={};
  const fix=(c,cb,delay)=>{try{ST.sub(c,(list,meta)=>{if(ERRS[c]){delete ERRS[c];if(!Object.keys(ERRS).length)SYNC.err=null}SYNC.pending[c]=!!meta.pending;SYNC.cache=!!meta.cache;FRESH[c]=!meta.cache&&!meta.pending;cb(list);if(c.startsWith("carnet"))cnCheck();updDot()},err=>{console.warn("sync",c,err);ERRS[c]=1;SYNC.err=String(err&&err.message||err);renderCrew();updDot();
    const d=Math.min(60000,(delay||2000)*2);clearTimeout(RETRY[c]);RETRY[c]=setTimeout(()=>fix(c,cb,d),d);RETRY[c+"_f"]=()=>fix(c,cb,2000)})}catch(e){console.warn(e)}};
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")Object.keys(ERRS).forEach(c=>{clearTimeout(RETRY[c]);const f=RETRY[c+"_f"];if(f)f()})});
  fix("prog",l=>{PROG=cleanProg(Object.fromEntries(okDocs(l).map(d=>{const{id,...r}=d;return[id,r]})));schedRefresh();schedCrew();schedPub()});
  fix("days",l=>{DAYO=cleanDays(Object.fromEntries(okDocs(l).map(d=>{const{id,...r}=d;return[id,r]})));schedRefresh();schedPub()});
  ["crew","bring","polls","ideas","docs","news","conf","envies","carnet","carnetp","boat","quiz"].forEach(c=>fix(c,l=>{gotIt(c,l);l=c==="quiz"?cleanQuiz(l,QKEYS):c==="boat"?cleanBoat(l,BOAT_CHAMPS):c==="ideas"?cleanIdeas(l):c==="envies"?cleanEnvies(l):c.startsWith("carnet")?cleanCarnet(l):c==="crew"?cleanCrew(l):okDocs(l);if(c==="crew"){setTimeout(syncBadges,0);schedAskMe();setTimeout(showNews,0)}if(c==="ideas")setIdeas(l);else DATA[c]=l;schedCrew();if(c==="envies")envyRefresh();if(c==="docs")renderUrg();if(c==="boat"){applyBoatName(!SYNC.cache||!!DATA.boat.nom);renderSec(true)}if(c==="ideas"&&S.vb)draw();if(c==="ideas"||c==="conf")schedPub();if(c==="news")showNews()}));
  SYNC.ready=true;
  skInit();
  renderCrew();updDot()}
/* Bloc « skipper » de l'onglet Équipage : propriétaire Google, ancien mode à relier, ou
   simple lien discret pour le skipper qui ouvre l'appli sur un nouvel appareil. */
function skBlock(){const G=!!(ST&&ST.isGoogle&&ST.isGoogle());
  if(ISSK&&OWNER===UID)return'<h3>Mode skipper ✓</h3><p class="hint2">Connecté avec ton compte Google : toi seul peux modifier le programme (bouton « Modifier » sur chaque fiche et chaque journée). Sur un autre appareil, ouvre le lien d\'invitation puis connecte-toi avec le même compte.</p>';
  if(ISSK)return'<h3>Mode skipper ✓</h3><p class="hint2">Tu peux modifier le programme : bouton « Modifier » sur chaque fiche et chaque journée. Connecte ton compte Google : il remplacera le code skipper, et plus personne d\'autre ne pourra devenir skipper.</p><button class="btn" data-a="skGoogle">Se connecter avec Google</button>';
  if(!ST||!ST.google)return'';
  if(UNDECL)return'<p class="note">'+esc(UNDECL_MSG)+'</p><button class="btn s sm" data-a="skGoogle">Se connecter avec Google</button>';
  // en recette, la connexion est ce qu'on vient essayer : bouton bien visible
  if(window.RECETTE&&OWNER===null)return'<h3>Essai du mode skipper</h3><p class="hint2">Connecte-toi avec ton compte Google pour devenir le skipper de ce voyage d\'essai.</p><button class="btn" data-a="skGoogle">Se connecter avec Google</button>';
  return'<p class="hint2 skg">Tu es le skipper ? <button class="lnk" data-a="skGoogle">Se connecter avec Google</button>'+(G?' (compte Google relié, mais pas skipper de ce voyage)':'')+'</p>'}
/* Qui est skipper (v1.15, voir skRole dans core.js). 1) S'il existe un propriétaire Google,
   lui seul l'est. 2) Sinon, ancien mode par code (lien #s= ou appareil déjà rattaché).
   3) Un appareil skipper connecté avec Google enregistre tout seul son compte comme
   propriétaire : c'est la bascule, sans code à retrouver. Hors ligne, on garde l'état connu. */
let OWNER=null;
async function skInit(){if(!ST||!ST.getOwner)return;
  const owner=await ST.getOwner();OWNER=owner;
  if(owner===null){if(SKC&&!ISSK)await claimSkipper();else if(SKC)await attach();else if(!ISSK&&ST.isDevice&&await ST.isDevice().catch(()=>false))setSk(true)}
  const r=skRole({owner,uid:UID,device:ISSK,wasSk:ISSK});if(window.DBG)DBG.log("rôle skipper",r,"google:"+ST.isGoogle());
  if(r==="owner"){if(!ISSK)setSk(true)}else if(r==="no"&&ISSK)setSk(false);
  if(owner===null&&ISSK&&ST.isGoogle())await claimOwner();
  renderCrew()}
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
  try{await ST.claimOwner();OWNER=UID;if(!ISSK)setSk(true);toast("Compte Google enregistré : toi seul es skipper");if(window.DBG)DBG.log("propriétaire enregistré")}
  catch(e){console.warn("propriétaire",e);undeclared(e)}}
async function googleSk(){if(!ST||!ST.google){toast("Il faut être connecté à Firebase");return}
  if(!navigator.onLine){toast("Il faut du réseau pour se connecter");return}
  // sans le code gardé sur l'appareil, un changement de compte ferait perdre le mode skipper
  if(OWNER===null&&ISSK&&!SKC){toast("Ouvre d'abord ton lien skipper sur ce téléphone, puis reconnecte-toi");return}
  const r=await ST.google();
  if(!r.ok){toast(/popup-blocked|cancelled|closed/.test(r.code)?"Fenêtre Google fermée ou bloquée : réessaie":r.code==="auth/operation-not-allowed"?"Connexion Google pas encore activée dans Firebase":"Échec de la connexion Google");console.warn("google",r.code);return}
  if(r.switched){location.reload();return}
  await skInit();
  // voyage sans code skipper (essai tout neuf) : le premier compte Google en devient propriétaire,
  // les règles refusent sinon
  if(OWNER===null&&!ISSK){await claimOwner();renderCrew()}
  if(!ISSK)toast(UNDECL?UNDECL_MSG:"Connecté avec Google, mais ce compte n'est pas le skipper de ce voyage",UNDECL?9000:undefined)}
function setSk(v){ISSK=v;LS.set("ion27:sk:"+TK,v?"1":null);document.documentElement.classList.toggle("isSk",v);if(ME&&v)ST.set("crew",ME,{sk:true},true);renderCrew();refreshProg();showNews()}
/* Mode skipper : le premier appareil qui ouvre le lien skipper crée la clé skipper du voyage
   (et remplit les listes d'exemple), les suivants s'y rattachent avec le même code. Les
   règles Firestore n'autorisent l'écriture de prog, days et news qu'aux appareils rattachés. */
async function claimSkipper(){
  try{const first=await ST.createKey(SKC);if(first)seed();const ok=await ST.addDevice(SKC);if(ok){setSk(true);toast("Mode skipper activé sur cet appareil")}}
  catch(e){console.warn("skipper",e);toast("Mode skipper : connexion nécessaire la première fois")}}
function seed(){
  [["b1","Enceinte étanche"],["b2","Masques et tubas"],["b3","Jeux de cartes, Uno"],["b4","Trousse à pharmacie"],["b5","Frontales"],["b6","Multiprise USB 12 V"],["b7","Glacière souple pour l'annexe"],["b8","Appareil photo étanche"]].forEach(([id,t],i)=>ST.set("bring",id,{t,who:null,at:now()+i,by:"skipper"}));
  ST.set("polls","p1",{q:"Option longue côte ouest jeudi–vendredi ?",opts:["Oui, on y va","Non, on reste à l'est","Selon la météo"],votes:{},by:"skipper",at:now(),closed:false});
  ST.set("polls","p2",{q:"Rando Anogi → Kioni mercredi à 7 h : qui vient ?",opts:["Je viens","Je dors"],votes:{},by:"skipper",at:now()+1,closed:false});
  ST.set("polls","p3",{q:"Jeudi soir à Fiskardo",opts:["Resto sur le port","Dîner à bord à Foki"],votes:{},by:"skipper",at:now()+2,closed:false})}

let rT=0,cT=0;
function schedRefresh(){cancelAnimationFrame(rT);rT=requestAnimationFrame(refreshProg)}
function schedCrew(){cancelAnimationFrame(cT);cT=requestAnimationFrame(renderCrew)}
function refreshProg(){
  applyProg();drawRoutes();pills();renderNights();
  const cur=S.list[S.act];const fid=cur&&cur.k==="st"?cur.id:null;
  if(S.day&&!DAY[S.day])S.day=null;
  renderCards(fid&&BY[fid]?fid:null,true);
  if($("sheet").classList.contains("on")&&S.sheetId&&!S.editing){if(BY[S.sheetId])openSheet(S.sheetId,true);else closeSheet()}
}
function updDot(){const d=$("crewDot");if(!d)return;const pend=Object.values(SYNC.pending).some(Boolean);
  d.className="dot "+(!TK?"off":SYNC.err?"wait":pend?"wait":(SYNC.mode==="local"||!SYNC.cache)?"ok":"off");
  const s=$("syncL");if(s)s.outerHTML=syncLine()}
function syncLine(){const pend=Object.values(SYNC.pending).some(Boolean);
  let c="#2fa86e",t="À jour, synchronisé avec l'équipage";
  if(SYNC.mode==="local"){c="#3b8bd4";t="Mode démo : données gardées sur cet appareil seulement"}
  else if(SYNC.err){c="#d64550";t="Pas de connexion au serveur pour l'instant. Tes ajouts sont gardés et partiront au retour du réseau."}
  else if(pend){c="#f2a03d";t="Hors ligne : tes modifications partiront au retour du réseau"}
  else if(SYNC.cache||!navigator.onLine){c="#9aa9b3";t="Hors ligne : affichage des dernières données reçues"}
  return'<div class="syncL" id="syncL"><i style="background:'+c+'"></i><span>'+esc(t)+'</span></div>'}
addEventListener("online",()=>{SYNC.online=true;updDot()});addEventListener("offline",()=>{SYNC.online=false;updDot()});

/* ---------- membres ---------- */
const members=()=>DATA.crew.filter(m=>m.name) /* une fiche sans prénom ferait planter la liste */.sort((a,b)=>(a.name||"").localeCompare(b.name||"","fr"));
const mName=id=>{const m=DATA.crew.find(x=>x.id===id);return m?m.name:(id==="skipper"?"Skipper":"?")};
const mCol=id=>{const i=members().findIndex(x=>x.id===id);return AVC[(i<0?0:i)%AVC.length]};
const av=id=>'<span class="av" style="background:'+mCol(id)+'">'+esc((mName(id)||"?").slice(0,1).toUpperCase())+'</span>';
let afterWho=null;
function needMe(cb){if(VIS){toast("Lecture seule : mode visiteur");return}if(ME&&DATA.crew.some(m=>m.id===ME)){cb();return}afterWho=cb;openWho()}
function openWho(){const ms=members();
  $("whoD").innerHTML='<h2>Bienvenue à bord !</h2><p>'+(ms.length?'Ajoute-toi à l\'équipage : touche ton prénom s\'il est déjà là, sinon écris-le.':'Ajoute-toi à l\'équipage : ton prénom, pour que chacun sache qui fait quoi.')+'</p>'+(ms.length?'<div class="namechips">'+ms.map(m=>'<button data-me="'+esc(m.id)+'">'+esc(m.name)+'</button>').join("")+'</div>':'')+
  '<form class="addf" id="whoF" style="margin-bottom:6px"><input name="n" placeholder="Ton prénom" maxlength="24" autocomplete="given-name"><button class="btn">OK</button></form><button class="btn s sm" id="whoX" style="margin-top:6px">Plus tard</button>';
  $("whoM").classList.add("on")}
function setMe(id,name){SEC.game=null;SEC.fam=null; /* une partie appartient à une seule personne */ ME=id;LS.set("ion27:me:"+TK,id);const ex=DATA.crew.find(m=>m.id===id);
  const uids=Array.from(new Set([...(ex&&ex.uids||[]),UID]));ST.set("crew",id,{name:ex?ex.name:name,uids,at:ex&&ex.at||now(),...(ISSK?{sk:true}:{})},true);
  $("whoM").classList.remove("on");toast(hello(ex?ex.name:name));showNews();const cb=afterWho;afterWho=null;if(cb)setTimeout(cb,50);renderCrew()}

/* ---------- espace équipage ----------
   Quatre onglets (v1.22), chacun avec ses rubriques sur une seconde ligne : les huit onglets
   à la suite ne tenaient pas sur un téléphone. CT reste la rubrique affichée. */
let CT=null;
/* Sécurité : rubrique affichée. Jeu : partie en cours (le Brevet du mousse a son onglet depuis la 1.24). */
const SEC={tab:"reflex",game:null,rub:"",fam:null}; /* fam : familles de séries ouvertes à l'écran (null : pas encore choisi) */
const GROUPS={idees:["Idées",["ideas","polls"]],listes:["Listes",["bring"]],groupe:["Groupe",["crew","docs"]],jeu:["Jeu",["jeu"]]};
const LASTSUB={};
const groupOf=k=>Object.keys(GROUPS).find(g=>GROUPS[g][1].includes(k));
/* Rubriques d'un onglet, dans l'ordre utile selon la période (voir tabOrder). */
const subsOf=g=>tabOrder().filter(k=>GROUPS[g][1].includes(k));
function groupOrder(){const p=PHASE();return p==="prep"?["idees","listes","groupe","jeu"]:p==="soon"||p==="trip"?["groupe","listes","idees","jeu"]:["groupe","idees","listes","jeu"]}
function openCrew(t){if(window.DBG)DBG.log("ouvre équipage",t||CT||"","TK:"+!!TK,"ST:"+!!ST,"prêt:"+SYNC.ready,"err:"+(SYNC.err||"-"));CT=t||CT||tabOrder()[0];FROMHOME=null;SEC.game=null;SEC.rub="";$("crewP").classList.add("on");$("scrim").classList.add("on");renderCrew();setTimeout(()=>$("crX").focus({preventScroll:true}),60);if(TK&&SYNC.ready&&ST&&!ME&&!$("whoM").classList.contains("on"))setTimeout(()=>needMe(()=>{}),350)}
function closeCrew(){if(FROMHOME==="crew")FROMHOME=null;$("crewP").classList.remove("on");if(!$("sheet").classList.contains("on")&&!$("infoP").classList.contains("on"))$("scrim").classList.remove("on")}
function renderCrew(){
  const P=$("crewP");if(!P)return;
  const free=DATA.bring.filter(b=>!b.who).length,toVote=ME?DATA.polls.filter(p=>!p.closed&&!(p.votes&&p.votes[ME]!=null)).length:DATA.polls.filter(p=>!p.closed).length;
  const nIdea=DATA.ideas.filter(i=>!ideaInProg(i,PROG)&&ME&&!(i.likes&&i.likes[ME])&&i.by!==ME).length;
  const TB={ideas:["Idées",nIdea],bring:["Qui apporte",free],polls:["Votes",toVote],docs:["Résas & infos",0],crew:["Équipage",0],jeu:["Jeu",0]};
  if(!CT)CT=tabOrder()[0];const cg=groupOf(CT);LASTSUB[cg]=CT;
  if(CT!=="jeu"){SEC.game=null;SEC.rub=""}
  const cnt=n=>n?'<span class="cnt">'+n+'</span>':'',on=c=>c?' class="on" aria-current="true"':'';
  $("crT").innerHTML='<div class="crg"><button class="hmt" data-home aria-label="Revenir à l\'accueil">⌂</button>'+
    groupOrder().map(g=>'<button data-cg="'+g+'"'+on(g===cg)+'>'+GROUPS[g][0]+cnt(GROUPS[g][1].reduce((n,k)=>n+TB[k][1],0))+'</button>').join("")+'</div>'+
    (GROUPS[cg][1].length>1?'<div class="crs">'+subsOf(cg).map(k=>'<button data-ct="'+k+'"'+on(k===CT)+'>'+TB[k][0]+cnt(TB[k][1])+'</button>').join("")+'</div>':'');
  const ae=document.activeElement,keep=ae&&ae.closest&&ae.closest("#crB")&&ae.name?{n:ae.name,f:ae.form&&ae.form.dataset.f,v:ae.value}:null;
  let h="";
  if(CT==="jeu")h=tJeu(); /* le jeu marche sans invitation ni connexion */
  else if(!TK)h=noTrip();
  else if(!ST)h='<h2>Connexion…</h2>'+syncLine()+(SYNC.err?'<p class="hint2">Détail : '+esc(SYNC.err)+'</p><p>La première ouverture a besoin du réseau. Ensuite l\'appli marche hors ligne.</p>':'');
  else{try{h=({ideas:tIdeas,bring:tBring,polls:tPolls,docs:tDocs,crew:tCrew})[CT]()}catch(err){console.error("onglet "+CT,err);h='<h2>Oups, cet onglet a planté</h2><p>Le détail est dans le journal technique. Envoie-le au skipper.</p><button class="btn" data-dbg>🐞 Ouvrir le journal</button>'}}
  if(!h)console.warn("onglet vide",CT,"TK:"+!!TK,"ST:"+!!ST,"mode:"+SYNC.mode);
  const nx=ae&&ae.id==="qzN";
  const open=[...$("crB").querySelectorAll("details.sfic[open]")].map(d=>d.dataset.f);
  $("crB").innerHTML=h;
  open.forEach(id=>{const d=$("crB").querySelector('details[data-f="'+id+'"]');if(d)d.open=true});
  if(nx&&$("qzN"))$("qzN").focus({preventScroll:true});
  if(keep){const el=$("crB").querySelector((keep.f?'form[data-f="'+keep.f+'"] ':'')+'[name="'+keep.n+'"]');if(el){el.value=keep.v;el.focus({preventScroll:true})}}
  updDot()}
function noTrip(){return'<h2>Rejoindre l\'équipage</h2><p>Pour partager les listes et les votes, ouvre le lien d\'invitation envoyé par le skipper. Tu peux aussi le coller ici :</p><form class="addf" id="joinF"><input name="l" placeholder="https://…#k=…" autocomplete="off"><button class="btn">Rejoindre</button></form><p class="hint2">Le programme, la carte et les fiches marchent sans invitation.</p>'+installHelp()}
function tBring(){const L=DATA.bring.slice().sort((a,b)=>(a.at||0)-(b.at||0));
  return'<h2>Qui apporte quoi</h2><p class="hint2">Ajoute ce qui serait utile à bord, et prends ce que tu peux apporter.</p><form class="addf" data-f="bring"><input name="t" placeholder="Ex. enceinte étanche" maxlength="80" required><button class="btn">Ajouter</button></form>'+
  (L.length?'<ul class="lst">'+L.map(b=>'<li><div class="tx"><b>'+esc(b.t)+'</b>'+(b.who?'<span class="who">'+av(b.who)+esc(mName(b.who))+' s\'en occupe</span>':'<span>Personne pour l\'instant</span>')+'</div>'+(!b.who?'<button class="btn sm" data-a="take" data-id="'+b.id+'">Je prends</button>':b.who===ME?'<button class="btn s sm" data-a="drop" data-id="'+b.id+'">Je lâche</button>':'')+'<button class="x" data-a="delB" data-id="'+b.id+'" aria-label="Supprimer">✕</button></li>').join("")+'</ul>':'<div class="empty">Rien pour l\'instant.</div>')}
function tPolls(){const L=DATA.polls.slice().sort((a,b)=>(a.closed-b.closed)||(b.at||0)-(a.at||0));
  let h='<h2>Les votes</h2><p class="hint2">Touche ton choix ; touche-le encore pour l\'annuler.</p>';
  h+=L.map(p=>{const v=p.votes||{},n=(p.opts||[]).map((_,i)=>Object.keys(v).filter(k=>v[k]===i)),tot=n.reduce((s,a)=>s+a.length,0),mine=ME!=null?v[ME]:null,can=p.by===ME||ISSK;
    return'<div class="poll'+(p.closed?" closed":"")+'"><h3>'+esc(p.q)+'</h3><div class="meta">'+tot+' vote'+(tot>1?"s":"")+(p.closed?' · clos':'')+(p.by&&p.by!=="skipper"?' · proposé par '+esc(mName(p.by)):'')+'</div>'+
    (p.opts||[]).map((o,i)=>'<button class="opt'+(mine===i?" me":"")+'" data-a="vote" data-id="'+p.id+'" data-i="'+i+'"'+(p.closed?' disabled':'')+'><i style="width:'+(tot?n[i].length/tot*100:0).toFixed(0)+'%"></i><b>'+esc(o)+'</b><span>'+(n[i].length?esc(n[i].map(mName).join(", ")):"—")+'</span><em>'+n[i].length+'</em></button>').join("")+
    (can?'<div class="pa"><button class="btn s sm" data-a="close" data-id="'+p.id+'">'+(p.closed?"Rouvrir":"Clore le vote")+'</button><button class="btn d sm" data-a="delP" data-id="'+p.id+'">Supprimer</button></div>':'')+'</div>'}).join("")||'<div class="empty">Aucun vote en cours.</div>';
  h+='<h3>Proposer un vote</h3><form class="frm" data-f="poll"><label>Question<input name="q" maxlength="120" required placeholder="Ex. Dîner de vendredi"></label><label>Choix, un par ligne<textarea name="o" rows="3" required placeholder="Poisson grillé au port&#10;Barbecue à bord"></textarea></label><button class="btn">Lancer le vote</button></form>';return h}
function installHelp(){const ios=/iphone|ipad|ipod/i.test(navigator.userAgent),standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
  if(standalone)return'<h3>Appli installée ✓</h3><p class="hint2">Elle s\'ouvre depuis ton écran d\'accueil et marche sans réseau.</p>';
  return'<h3>Installer l\'appli</h3><button class="btn" data-a="install">📲 Installer sur ce téléphone</button>'+'<p class="hint2">Ouvre-la une fois avec du réseau avant de partir : ensuite tout marche hors ligne.</p>'}
/* Badges d'un membre, à côté de son prénom. La liste reste alphabétique : seul le podium du quiz classe. */
function crewBadges(m){const l=earned(m.badges);if(!l.length)return'';
  return'<button class="bdg" data-a="bdg" data-id="'+esc(m.id)+'">'+l.map(b=>'<i role="img" aria-label="'+esc(b.nom)+'" title="'+esc(b.nom)+'">'+b.icone+'</i>').join("")+' '+(l.length===BREVETS.length?'Mousse paré':l.length+' sur '+BREVETS.length)+'</button>'}
function tCrew(){
  const ms=members();
  let h='<h2>L\'équipage</h2>'+syncLine();
  h+='<div class="lst" style="margin-bottom:10px">'+(ME&&DATA.crew.some(m=>m.id===ME)?'<li><div class="tx"><b>Tu es '+esc(mName(ME))+'</b><span>Sur cet appareil</span></div><button class="btn s sm" data-a="who">Changer</button></li>':'<li><div class="tx"><b>Tu n\'as pas encore choisi ton prénom</b></div><button class="btn sm" data-a="who">Choisir</button></li>')+'</div>';
  h+=ms.length?'<ul class="lst">'+ms.map(m=>'<li><span class="av" style="background:'+mCol(m.id)+';width:30px;height:30px;font-size:14px;border-radius:15px">'+esc(m.name.slice(0,1).toUpperCase())+'</span><div class="tx"><b>'+esc(m.name)+(m.sk?' · skipper':'')+'</b>'+crewBadges(m)+'</div>'+(ISSK&&m.id!==ME?'<button class="x" data-a="delM" data-id="'+esc(m.id)+'" aria-label="Retirer">✕</button>':'')+'</li>').join("")+'</ul>':'<div class="empty">Personne pour l\'instant.</div>';
  h+='<h3>Inviter</h3><p class="hint2">Envoie ce lien aux mousses (WhatsApp, SMS…). Il donne accès aux listes et aux votes : ne le publie pas.</p><button class="btn" data-a="share">Partager le lien d\'invitation</button>';
  h+=skBlock();
  return h+installHelp()+'<p class="hint2" style="margin-top:18px"><button class="btn s sm" data-dbg>🐞 Journal technique</button></p><p class="hint2">Version '+(window.APPV||'?')+' · '+esc(SYNC.mode||'–')+(UID?' · '+UID.slice(0,6):'')+'</p>'}

/* actions de l'espace équipage */
function onCrewClick(e){const t=e.target.closest("[data-ct],[data-cg],[data-a],[data-me]");if(!t)return;
  if(t.dataset.cg){const g=t.dataset.cg;SEC.rub="";SEC.game=null;CT=LASTSUB[g]||subsOf(g)[0];renderCrew();$("crewP").scrollTop=0;return}
  if(t.dataset.ct){CT=t.dataset.ct;renderCrew();$("crewP").scrollTop=0;return}
  if(t.dataset.me){setMe(t.dataset.me);return}
  const a=t.dataset.a,id=t.dataset.id;
  const act={
    bdg:()=>{const m=DATA.crew.find(x=>x.id===id);if(m)toast(m.name+" : "+earned(m.badges).map(b=>b.nom).join(", "),5000)},
    take:()=>needMe(()=>ST.upd("bring",id,{who:ME})),drop:()=>ST.upd("bring",id,{who:null}),
    delB:()=>{if(confirm("Supprimer cet élément ?"))ST.del("bring",id)},
    vote:()=>needMe(()=>{const p=DATA.polls.find(x=>x.id===id),i=+t.dataset.i,cur=p.votes?p.votes[ME]:null;ST.upd("polls",id,{["votes."+ME]:cur===i?null:i})}),
    close:()=>{const p=DATA.polls.find(x=>x.id===id);ST.upd("polls",id,{closed:!p.closed})},
    delP:()=>{if(confirm("Supprimer ce vote ?"))ST.del("polls",id)},
    delM:()=>{if(confirm("Retirer "+mName(id)+" de l'équipage ?"))ST.del("crew",id)},
    who:()=>{afterWho=null;openWho()},
    share:()=>shareLink(crewLink(),"Rejoins l'équipage de la croisière Ionienne"),
    skshare:()=>{copy(skLink());toast("Lien skipper copié : garde-le pour toi")},
    skGoogle:()=>googleSk(),
    install:()=>doInstall()}[a];
  if(act)act()}
function onCrewSubmit(e){const f=e.target;e.preventDefault();const fd=new FormData(f);
  if(f.id==="joinF"){const i=parseInvite(fd.get("l"));if(!i){toast("Ce lien ne contient pas d'invitation");return}LS.set("ion27:k",i.k);if(i.s)LS.set("ion27:s:"+i.k,i.s);location.hash="k="+i.k+(i.s?"&s="+i.s:"");location.reload();return}
  if(f.id==="whoF"){const n=String(fd.get("n")||"").trim();if(!n)return;const id=slug(n);setMe(id,n);return}
  const k=f.dataset.f;
  needMe(()=>{
    if(k==="bring"){const t=String(fd.get("t")||"").trim();if(t)ST.add("bring",{t,who:null,by:ME,at:now()})}
    else if(k==="poll"){const q=String(fd.get("q")||"").trim(),o=String(fd.get("o")||"").split("\n").map(x=>x.trim()).filter(Boolean).slice(0,8);if(!q||o.length<2){toast("Il faut au moins deux choix");return}ST.add("polls",{q,opts:o,votes:{},by:ME,at:now(),closed:false})}
    f.reset();const i=f.querySelector("input");if(i&&k!=="poll")i.focus({preventScroll:true})})}
async function shareLink(url,title){try{if(navigator.share){await navigator.share({title,text:title,url});return}}catch(_){return}copy(url);toast("Lien copié")}
function copy(t){try{navigator.clipboard.writeText(t)}catch(_){const a=document.createElement("textarea");a.value=t;document.body.appendChild(a);a.select();document.execCommand("copy");a.remove()}}
let DEFERRED=null;addEventListener("beforeinstallprompt",e=>{e.preventDefault();DEFERRED=e;renderCrew()});

/* les idées écartées comptent encore pour ce qu'elles ont mis au programme */
function allIdeas(){return DATA.ideas.concat(DATA.ideasOut)}
function setIdeas(l){const s=splitIdeas(l);DATA.ideas=s.on;DATA.ideasOut=s.out}

/* l'idée va changer de fiche : l'ancienne, supprimée, ne doit pas reparaître seule dans « Écartés » */
function keepLinked(iid){const i=allIdeas().find(x=>x.id===iid);if(i&&i.prog&&PROG[i.prog]&&PROG[i.prog]._del)ST.set("prog",i.prog,{prop:1},true)}

/* ---------- mode skipper : édition ---------- */
const PHK=()=>Object.keys(PH);
const F_NAV=[["name","Nom"],["short","Nom court (sur la carte)"],["when","Quand (ex. Me · 11:30)"],["pitch","En une phrase",2],["desc","Description",4],["moor","Mouillage & fonds",3],["serv","Sur place",2],["tip","Le bon plan",2],["warn","À vérifier",2],["navily","Lien Navily (https://www.navily.com/…)"]];
const F_ACT=[["name","Nom"],["short","Nom court (sur la carte)"],["when","Quand (ex. Me · 07:00)"],["dur","Durée"],["dist","Distance"],["dplus","Dénivelé"],["pitch","En une phrase",2],["desc","Description",4],["from","Départ",2],["need","À prévoir",2],["tip","Le bon plan",2],["warn","À vérifier",2]];
const F_RESTO=[["name","Nom"],["short","Nom court (sur la carte)"],["when","Quand (ex. Ma · 20:30)"],["pitch","En une phrase",2],["desc","Description",4],["from","Accès, réservation",2],["tip","Le bon plan",2],["warn","À vérifier",2]];
let EDR=null;
function skTop(id){return ISSK&&!S.editing?'<div class="skbar"><button class="btn sm" data-edit="'+id+'">✎ Modifier cette fiche</button></div>':''}
function dayOf(id){const d=DAYS.find(d=>seqOf(d).includes(id));return d?d.id:(BY[id]&&BY[id].day)||"dim"}
function openEditor(id,draft){
  const base=draft||(id?{...BY[id]}:null);if(!base)return;EDR={id,o:base,isNew:!BY[id]};S.editing=true;S.sheetId=id;
  const o=base,A=ACT_T.includes(o.type),R=o.type==="resto",F=R?F_RESTO:A?F_ACT:F_NAV,types=A?ACT_T:NAV_T,curD=BY[o.id]?dayOf(o.id):(o.day||"dim");
  const ta=(k,l,r)=>'<label>'+esc(l)+(r?'<textarea name="'+k+'" rows="'+r+'">'+esc(o[k]||"")+'</textarea>':'<input name="'+k+'" value="'+esc(o[k]||"")+'">')+'</label>';
  let h='<div class="edh"><h2>'+(EDR.isNew?"Nouveau spot":"Modifier la fiche")+'</h2><p>'+(EDR.isNew?"Il apparaîtra sur la carte et dans la journée choisie.":"Les changements sont visibles par tout l'équipage dès l'enregistrement.")+'</p></div><div class="edb"><form class="frm" id="edF">';
  h+='<div class="r2"><label>Type<select name="type">'+types.map(t=>'<option value="'+t+'"'+(o.type===t?" selected":"")+'>'+esc(TY[t].l)+'</option>').join("")+'</select></label>'+(A&&!R?'<label>Niveau<select name="lvl">'+["","Facile","Moyen","Sportif"].map(l=>'<option'+(o.lvl===l?" selected":"")+'>'+l+'</option>').join("")+'</select></label>':'<label>Jour<select name="day">'+DAYS.map(d=>'<option value="'+d.id+'"'+(curD===d.id?" selected":"")+'>'+esc(d.d)+'</option>').join("")+'</select></label>')+'</div>';
  if(A)h+='<div class="r2"><label>Jour<select name="day">'+DAYS.map(d=>'<option value="'+d.id+'"'+(curD===d.id?" selected":"")+'>'+esc(d.d)+'</option>').join("")+'</select></label><label>Depuis l\'escale<select name="near"><option value="">—</option>'+STOPS.map(s=>'<option value="'+s.id+'"'+(o.near===s.id?" selected":"")+'>'+esc(s.short)+'</option>').join("")+'</select></label></div>';
  F.forEach(f=>h+=ta(f[0],f[1],f[2]));
  h+='<label class="cb"><input type="checkbox" name="star"'+(o.star?" checked":"")+'> ★ Incontournable</label>';
  const phs=PHK();h+='<label>Photo<select name="ph"><option value="">Aucune</option>'+phs.map(k=>'<option value="'+k+'"'+(o.ph===k?" selected":"")+'>'+esc(PH[k].c||k)+'</option>').join("")+'<option value="url"'+(o.ph&&!PH[o.ph]?" selected":"")+'>Lien vers une image…</option></select></label><label>Lien de l\'image (https://…)<input name="phu" value="'+esc(o.ph&&!PH[o.ph]?o.ph:"")+'" placeholder="Seulement si « Lien vers une image »"></label>';
  h+='<div class="note" style="margin:0">Position : '+o.la.toFixed(4)+' N, '+o.lo.toFixed(4)+' E <button type="button" class="btn s sm" data-a="move" style="margin-left:8px">Déplacer sur la carte</button></div>';
  h+='<div class="acts"><button type="button" class="btn s" data-a="cancel">Annuler</button><button class="btn">Enregistrer</button></div>'+(EDR.isNew?'':'<button type="button" class="btn d" data-a="del">Supprimer ce spot</button>')+'</form></div>';
  $("shB").innerHTML=h;$("sheet").classList.add("on");$("scrim").classList.add("on");$("sheet").scrollTop=0}
function readEditor(){const f=$("edF"),fd=new FormData(f),o={...EDR.o};
  ["type","lvl","near",...F_ACT.map(x=>x[0]),...F_NAV.map(x=>x[0])].forEach(k=>{if(f.elements[k])o[k]=String(fd.get(k)||"").trim()});
  o.star=fd.get("star")?1:0;const ph=fd.get("ph");o.ph=ph==="url"?String(fd.get("phu")||"").trim():ph;o._day=fd.get("day");return o}
function saveEditor(){const o=readEditor(),id=EDR.id||("u"+rid(8)),day=o._day;delete o._day;delete o.id;
  if(!o.name){toast("Il faut un nom");return}
  const A=ACT_T.includes(o.type),keys=["type","name","short","when","pitch","desc","star","ph","la","lo",...(A?["dur","dist","dplus","lvl","from","need","near"]:["moor","serv","navily"]),"tip","warn"];
  const patch={};keys.forEach(k=>{if(o[k]!==undefined)patch[k]=o[k]});patch.day=A&&o.day==="long"?"long":day;
  if(!A&&patch.type!==(EDR.o.type))patch.type=o.type;
  ST.set("prog",id,patch,true);
  const cur=dayOf(id);if(EDR.isNew||cur!==day){const nd=DAY[day];const seqN=seqOf(nd).filter(x=>x!==id).concat([id]);const upd={[day]:seqN};
    if(!EDR.isNew&&DAY[cur]&&cur!==day)upd[cur]=seqOf(DAY[cur]).filter(x=>x!==id);
    for(const d in upd)ST.set("days",d,{seq:upd[d]},true)}
  if(EDR.fromIdea){keepLinked(EDR.fromIdea);ST.upd("ideas",EDR.fromIdea,{prog:id});if(window.DBG)DBG.log("idée ajoutée au programme","type:"+patch.type,"jour:"+patch.day)}
  S.editing=false;EDR=null;toast("Enregistré");
  setTimeout(()=>{applyProg();if(BY[id])openSheet(id)},80)}
/* La nuit sort du programme (spot supprimé ou retiré) : la pause bain qui lui avait cédé la place
   la reprend, sinon la journée resterait sans mouillage. Écrit les types, rend la journée concernée
   et les nuits « sorties de la journée » qu'il faut y remettre. */
function nightFix(id){
  const back=nightsBack(DAYS.map(d=>seqOf(d)),id,x=>BY[x]&&BY[x].type,x=>STOPS0.some(s=>s.id===x&&s.type==="nuit")||allIdeas().some(i=>i.prog===x&&i.stop==="nuit"),
    DAY[BY[id]&&BY[id].day]&&seqOf(DAY[BY[id].day]),x=>BY[x]?BY[x].rep:PROG[x]&&PROG[x].rep,x=>!!(PROG[x]&&PROG[x]._del));
  back.forEach(x=>ST.set("prog",x,{type:"nuit"},true));
  return{d:DAYS.find(q=>seqOf(q).includes(id))||DAY[BY[id]&&BY[id].day],lost:back.filter(x=>!DAYS.some(q=>seqOf(q).includes(x)))}}
function putBack(d,seq,lost){const orig=(DAYS0.find(q=>q.id===d.id)||{});
  lost.forEach(x=>{seq=restoreSeq(seq,x,orig.seq||orig.stops||[],y=>!!BY[y]&&NAV_T.includes(BY[y].type),null,true)||seq.concat(x)});return seq}
function delEditor(){if(!confirm("Supprimer « "+EDR.o.name+" » du programme ? Tu pourras le remettre (Idées, « Écartés »)."))return;const id=EDR.id;
  const{d,lost}=nightFix(id);
  if(d&&lost.length)ST.set("days",d.id,{seq:putBack(d,seqOf(d).filter(x=>x!==id),lost)},true);
  const idee=!!(PROG[id]&&PROG[id].prop)||allIdeas().some(i=>i.prog===id);
  ST.set("prog",id,{_del:true},true);S.editing=false;EDR=null;closeSheet();toast(idee?"Spot supprimé : l'idée est de nouveau proposée":"Spot supprimé : il est dans « Écartés »")}
function startPlacing(msg,cb){S.placing={cb};$("placeT").textContent=msg;$("placeB").classList.add("on");svg.classList.add("placing");closeSheetRaw()}
function endPlacing(){S.placing=null;$("placeB").classList.remove("on");svg.classList.remove("placing")}
function closeSheetRaw(){$("sheet").classList.remove("on");if(!$("infoP").classList.contains("on")&&!$("crewP").classList.contains("on"))$("scrim").classList.remove("on")}
function placeAt(e){const r=svg.getBoundingClientRect(),[W]=size(),k=S.vb.w/W,x=S.vb.x+(e.clientX-r.left)*k,y=S.vb.y+(e.clientY-r.top)*k;const lo=x/(60*COS)+LON0,la=LAT0-y/60;const cb=S.placing.cb;endPlacing();cb(+la.toFixed(5),+lo.toFixed(5))}

/* éditeur de journée */
let DED=null;
function openDayEditor(id){const d=DAY[id];if(!d)return;if(S.long&&LONGD[id]){toast("Désactive l'option longue pour modifier cette journée");return}
  DED=DED&&DED.id===id?DED:{id,t:d.t,tl:d.tl.map(x=>x.slice()),seq:seqOf(d).slice()};S.editing=true;S.sheetId=null;renderDayEditor()}
function renderDayEditor(){const d=DAY[DED.id];
  let h='<div class="edh"><h2>'+esc(d.D)+'</h2><p>Titre, horaires et ordre des étapes. Les distances sont recalculées ; un trajet nouveau est tracé en ligne droite, à titre indicatif.</p></div><div class="edb"><form class="frm" id="dayF">';
  h+='<label>Titre de la journée<input name="t" value="'+esc(DED.t)+'"></label>';
  h+='<label>Déroulé</label><div class="tlE">'+DED.tl.map((r,i)=>'<div><input data-tl="'+i+'" data-c="0" value="'+esc(r[0])+'" aria-label="Heure"><input data-tl="'+i+'" data-c="1" value="'+esc(r[1])+'" aria-label="Quoi"><button type="button" data-a="tlDel" data-i="'+i+'" aria-label="Supprimer la ligne">✕</button></div>').join("")+'</div><button type="button" class="btn s sm" data-a="tlAdd">＋ Ajouter une ligne</button>';
  h+='<label style="margin-top:8px">Escales et activités, dans l\'ordre</label><div class="seqL">'+DED.seq.map((x,i)=>{const o=BY[x];if(!o)return"";const A=isAct(o);return'<div style="--c:'+stopCol(o)+'"><i class="'+(A?"a":"")+'"></i><b>'+esc(o.name)+'</b><button type="button" data-a="up" data-i="'+i+'" aria-label="Monter"'+(i?"":" disabled")+'>↑</button><button type="button" data-a="dn" data-i="'+i+'" aria-label="Descendre"'+(i<DED.seq.length-1?"":" disabled")+'>↓</button><button type="button" data-a="rm" data-i="'+i+'" aria-label="Retirer de la journée">✕</button></div>'}).join("")+'</div>';
  const others=ALL.filter(o=>!DED.seq.includes(o.id)&&o.day!=="long").sort((a,b)=>a.name.localeCompare(b.name,"fr"));
  h+='<div class="addf" style="margin:4px 0 0"><select id="addSel" aria-label="Ajouter un spot existant"><option value="">Ajouter un spot existant…</option>'+others.map(o=>'<option value="'+o.id+'">'+esc(o.name)+' ('+esc(TY[o.type].l)+')</option>').join("")+'</select><button type="button" class="btn s" data-a="seqAdd">Ajouter</button></div><button type="button" class="btn s sm" data-a="newSpot">＋ Nouveau spot sur la carte</button>';
  h+='<div class="acts"><button type="button" class="btn s" data-a="dcancel">Annuler</button><button class="btn">Enregistrer</button></div>'+(DAYO[DED.id]?'<button type="button" class="btn d" data-a="dreset">Revenir au programme d\'origine</button>':'')+'</form></div>';
  $("shB").innerHTML=h;$("sheet").classList.add("on");$("scrim").classList.add("on")}
function syncDayInputs(){document.querySelectorAll("#dayF [data-tl]").forEach(inp=>{DED.tl[+inp.dataset.tl][+inp.dataset.c]=inp.value});const t=document.querySelector('#dayF [name="t"]');if(t)DED.t=t.value}
function saveDay(){syncDayInputs();const id=DED.id,seq=DED.seq.filter(x=>BY[x]);
  ST.set("days",id,packDay({t:DED.t.trim()||DAY[id].t,tl:DED.tl.filter(r=>r[0].trim()||r[1].trim()).map(r=>[r[0].trim(),r[1].trim()]),seq}),true);
  seq.forEach(x=>{const o=BY[x];if(o.day!==id&&o.day!=="long"){DAYS.forEach(d=>{if(d.id!==id&&seqOf(d).includes(x))ST.set("days",d.id,{seq:seqOf(d).filter(y=>y!==x)},true)});ST.set("prog",x,{day:id},true)}});
  DED=null;S.editing=false;closeSheet();toast("Journée enregistrée");setTimeout(()=>setDay(id),120)}
function resetDay(id){const o=DAYS0.find(q=>q.id===id),ideas=allIdeas();
  const r=dayReset(o.seq||o.stops,seqOf(DAY[id]),DAYS.filter(d=>d.id!==id).map(d=>seqOf(d)),x=>ideas.some(i=>i.prog===x),
    x=>BY[x]&&BY[x].type,x=>(STOPS0.find(s=>s.id===x)||{}).type);
  r.drop.forEach(x=>ST.set("prog",x,{_del:true},true));r.nights.forEach(x=>ST.set("prog",x,{type:"nuit"},true));
  ST.del("days",id)}
function onSheetEdit(e){const t=e.target.closest("[data-edit],[data-a],[data-eday]");if(!t)return false;
  if(t.dataset.edit){openEditor(t.dataset.edit);return true}
  if(t.dataset.eday){openDayEditor(t.dataset.eday);return true}
  const a=t.dataset.a;
  if(EDR&&$("edF")){if(a==="cancel"){const id=EDR.id;S.editing=false;EDR=null;if(BY[id])openSheet(id);else closeSheet();return true}
    if(a==="del"){delEditor();return true}
    if(a==="move"){const d=readEditor();d.id=EDR.id;const isNew=EDR.isNew;startPlacing("Touche la carte au nouvel endroit",(la,lo)=>{d.la=la;d.lo=lo;openEditor(isNew?null:d.id,d);if(isNew)EDR.isNew=true});return true}}
  if(DED&&$("dayF")){syncDayInputs();const i=+t.dataset.i;
    if(a==="tlAdd")DED.tl.push(["",""]);else if(a==="tlDel")DED.tl.splice(i,1);
    else if(a==="up"&&i>0)[DED.seq[i-1],DED.seq[i]]=[DED.seq[i],DED.seq[i-1]];else if(a==="dn"&&i<DED.seq.length-1)[DED.seq[i+1],DED.seq[i]]=[DED.seq[i],DED.seq[i+1]];
    else if(a==="rm")DED.seq.splice(i,1);
    else if(a==="seqAdd"){const v=$("addSel").value;if(v)DED.seq.push(v)}
    else if(a==="newSpot"){const dd=DED;startPlacing("Touche la carte à l'endroit du nouveau spot",(la,lo)=>{const o={type:"nuit",name:"",short:"",la,lo,day:dd.id,when:""};EDR=null;openEditor(null,o);EDR.isNew=true;EDR.afterDay=dd});return true}
    else if(a==="dcancel"){DED=null;S.editing=false;closeSheet();return true}
    else if(a==="dreset"){if(confirm("Effacer tes modifications de cette journée ? Les escales retenues ce jour-là redeviennent des propositions.")){resetDay(DED.id);DED=null;S.editing=false;closeSheet()}return true}
    else return false;
    renderDayEditor();return true}
  return false}
function onSheetSubmit(e){if(e.target.id==="edF"){e.preventDefault();saveEditor()}else if(e.target.id==="dayF"){e.preventDefault();saveDay()}}

/* ---------- branchements ---------- */
$("crewB").onclick=()=>openCrew();$("crX").onclick=()=>userClose("crew");
$("crewP").addEventListener("click",onCrewClick);$("crewP").addEventListener("submit",onCrewSubmit);
$("whoM").addEventListener("click",e=>{if(e.target.id==="whoX"||e.target===$("whoM")){$("whoM").classList.remove("on");afterWho=null;return}const b=e.target.closest("[data-me]");if(b)setMe(b.dataset.me)});
$("whoM").addEventListener("submit",onCrewSubmit);
$("shB").addEventListener("submit",onSheetSubmit);
$("placeX").onclick=()=>{endPlacing();if(DED)renderDayEditor();pinBar()};
document.documentElement.classList.toggle("isSk",ISSK);
/* Mises à jour : le service worker (sw.js) est revérifié à chaque retour sur l'appli et
   toutes les 30 min. Quand une nouvelle version prend la main, on recharge seulement si
   personne n'est en train de saisir ou d'éditer ; sinon elle s'affichera à la prochaine
   ouverture. « Forcer la mise à jour » du journal technique retélécharge la copie hors ligne. */
if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost")){
  const hadCtrl=!!navigator.serviceWorker.controller;let reloading=false;
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(!hadCtrl||reloading)return;
    if(window.DBG)DBG.log("nouvelle version installée");
    const busy=S.editing||document.querySelector(".panel.on")||(document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
    if(!busy){reloading=true;location.reload()}else toast("Nouvelle version prête : elle s'affichera à la prochaine ouverture")});
  /* à chaque ouverture : répare une copie hors ligne incomplète (fichiers manquants seulement) */
  navigator.serviceWorker.ready.then(reg=>{if(navigator.onLine&&reg.active)reg.active.postMessage({remplir:false})});
  addEventListener("load",()=>navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).then(reg=>{
    const up=()=>reg.update().catch(()=>{});setInterval(up,30*60e3);
    document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")up()})}).catch(e=>console.warn("service worker",e)))}

/* =====================================================================
   Phases du voyage et idées de l'équipage
   ===================================================================== */
const DEP=new Date(2027,7,21,14,15).getTime(),END=new Date(2027,7,28,21,0).getTime();
/* Phase du voyage selon la date (ou ?phase=prep|soon|trip|after pour tester) : change l'ordre des onglets et les boutons de l'accueil. */
function PHASE(){const t=Date.now(),q=new URLSearchParams(location.search).get("phase");if(q)return q;return t<DEP-10*864e5?"prep":t<DEP?"soon":t<END?"trip":"after"}
function tabOrder(){const p=PHASE();return p==="prep"?["ideas","polls","docs","bring","crew","jeu"]:p==="soon"?["docs","bring","polls","ideas","crew","jeu"]:p==="trip"?["docs","polls","ideas","bring","crew","jeu"]:["docs","ideas","polls","bring","crew","jeu"]}
IC.fork="M7 3v7M4.5 3v4a2.5 2.5 0 0 0 5 0V3M7 10v11M17 3c-2.2 0-3.5 2.3-3.5 5.5V13H17v8M17 3v18";
TY.resto={l:"Resto & bar",i:"fork"};
const ICAT={mouillage:["⚓","Mouillage","nuit"],plage:["🏖️","Plage, bain","bain"],resto:["🍽️","Resto","resto"],bar:["🍹","Bar, apéro","resto"],rando:["🥾","Balade, rando","rando"],visite:["🏛️","À visiter","visite"],autre:["✨","Autre","visite"]};
const PINK="#e0457b";
function ideaMk(toS,inV,boxes,place,lab,ppn){const out=[];if(S.placing||(ppn<7&&S.flt!=="idea"))return out;
  /* « Propositions » coupé = seulement le programme validé : les simples idées partent aussi (sinon celle qu'on vient
     d'ajouter reste là). Sauf si on filtre exprès sur les idées, ou sans bouton (visiteur, hors voyage). */
  if(!PROPS&&TK&&!VIS&&S.flt!=="idea")return out;
  DATA.ideas.forEach(i=>{if(i.la==null||ideaInProg(i,PROG)||i.stop)return;const p=toS(i.la,i.lo);if(!inV(p))return;const sel=S.sel==="idea:"+i.id,b={x:p[0]-10,y:p[1]-10,w:20,h:20};
    if(!sel&&ppn<30&&boxes.some(q=>hit(q,b)))return;boxes.push(b);const r=sel?12:9.5,em=(ICAT[i.cat]||ICAT.autre)[0];
    out.push('<g class="mk" data-id="idea:'+i.id+'" tabindex="0" role="button" aria-label="'+esc("Idée : "+i.t)+'"><circle class="hc" cx="'+p[0]+'" cy="'+p[1]+'" r="'+(r+9)+'"/>'+(sel?'<circle class="pulse" cx="'+p[0]+'" cy="'+p[1]+'" r="'+(r+7)+'" style="stroke:'+PINK+'"/>':'')+'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+r+'" style="fill:'+PINK+';stroke:#fff;stroke-width:2"/><text x="'+p[0]+'" y="'+(p[1]+.5)+'" font-size="'+(r*1.05)+'" text-anchor="middle" dominant-baseline="central" stroke-width="0">'+em+'</text></g>');
    if(ppn>26||sel){const t=i.t.length>28?i.t.slice(0,27)+"…":i.t,bb=place(p[0],p[1],t,11.5,r,sel,700);if(bb)lab.push('<text x="'+bb.x+'" y="'+(bb.y+bb.h/2)+'" dominant-baseline="central" font-size="11.5" font-weight="700" stroke-width="3" style="fill:light-dark(#b02a5c,#f58bb0)">'+esc(t)+'</text>')}});
  return out}
const likeN=i=>Object.keys(i.likes||{}).filter(k=>i.likes[k]).length;
const likeWho=i=>Object.keys(i.likes||{}).filter(k=>i.likes[k]).map(mName).join(", ");
function ideaNear(i){if(i.near&&BY[i.near])return BY[i.near].short;let best=null,bd=1e9;STOPS.forEach(s=>{const d=hav([s.la,s.lo],[i.la,i.lo]);if(d<bd){bd=d;best=s}});return best&&bd<4?best.short:""}
function tIdeas(){const L=DATA.ideas.slice().sort((a,b)=>(ideaInProg(a,PROG)-ideaInProg(b,PROG))||(likeN(b)-likeN(a))||(b.at||0)-(a.at||0));
  let h='<h2>Les idées de l\'équipage</h2><p class="hint2">Un mouillage, une plage, un resto, une balade… Propose, et 👍 ce qui te tente : le skipper ajoute au programme les idées qui plaisent.</p><div class="pa" style="margin:0 0 14px"><button class="btn" data-a="newIdea">＋ Proposer une idée</button><button class="btn s" data-a="ideaMap">💡 Placer sur la carte</button><button class="btn s" data-a="newStop">⚓ Proposer une escale</button></div>';
  h+=L.length?'<ul class="lst">'+L.map(i=>{const c=ICAT[i.cat]||ICAT.autre,n=likeN(i),mine=ME&&i.likes&&i.likes[ME],near=ideaNear(i);
    const P=isProp(i);
    return'<li><button class="ib2" data-a="showIdea" data-id="'+i.id+'" aria-label="Voir l\'idée">'+c[0]+'</button><div class="tx" data-a="showIdea" data-id="'+i.id+'"><b>'+esc(i.t)+(ideaInProg(i,PROG)?' <span class="tagok">au programme ✓</span>':'')+'</b><span>'+esc([P?"Escale proposée : "+STOPL[i.stop]:c[1],near?"près de "+near:"",P&&i.day?DAY[i.day].d:"",i.by?"par "+mName(i.by):""].filter(Boolean).join(" · "))+'</span></div>'+voteHtml(n,nopeN(i),mine,!!ME&&!!i.nons[ME],'data-a="like" data-id="'+i.id+'"','data-a="nope" data-id="'+i.id+'"',true)+'</li>'}).join("")+'</ul>':'<div class="empty">Aucune idée pour l\'instant. Lance-toi !</div>';
  return h+outList()}
function ideasHere(o){if(!TK||isAct(o))return"";const L=DATA.ideas.filter(i=>!ideaInProg(i,PROG)&&(i.near===o.id||(!i.near&&i.la!=null&&hav([o.la,o.lo],[i.la,i.lo])<1.2)));
  return'<h3 class="sec">Idées de l\'équipage ici</h3>'+(L.length?'<div class="todo">'+L.map(i=>{const c=ICAT[i.cat]||ICAT.autre;return'<button data-a="showIdea" data-id="'+i.id+'"><span class="k" style="background:'+PINK+'">'+c[0]+'</span><div><b>'+esc(i.t)+'</b><span>'+esc(c[1])+(likeN(i)?' · 👍 '+likeN(i):'')+(nopeN(i)?' · 👎 '+nopeN(i):'')+(i.by?' · par '+esc(mName(i.by)):'')+'</span></div></button>'}).join("")+'</div>':'')+'<div class="pa" style="margin:0 0 14px"><button class="btn s sm" data-a="newIdea" data-near="'+o.id+'">＋ Proposer un resto, une plage, une balade près d\'ici</button></div>'}
let IDR=null;
function openIdea(id){const i=DATA.ideas.find(x=>x.id===id);if(!i)return;S.sheetId=null;S.editing=false;EDR=null;DED=null;IDR=null;
  const c=ICAT[i.cat]||ICAT.autre,n=likeN(i),mine=ME&&i.likes&&i.likes[ME],can=ISSK||i.by===ME,near=ideaNear(i);
  let h='<div style="--c:'+PINK+'"><figure class="hero2">'+(i.img&&okImg(i.img)?'<img src="'+esc(i.img)+'" alt="">'+(i.imgc?'<figcaption>Photo : '+esc(i.imgc)+'</figcaption>':''):'<div class="im" style="position:absolute;inset:0;background:linear-gradient(140deg,#f07aa3,#8c1f4b)"><div class="noph" style="font-size:64px">'+c[0]+'</div></div>')+'</figure><div class="sb">';
  h+='<div class="badges"><span class="bdg c" style="background:'+PINK+';color:#fff">'+(isProp(i)?"🗳 Escale proposée · "+esc(STOPL[i.stop]):"💡 Idée · "+esc(c[1]))+'</span>'+(isProp(i)&&i.day?'<span class="bdg">'+esc(DAY[i.day].D)+'</span>':'')+(ideaInProg(i,PROG)?'<span class="bdg">Au programme ✓</span>':'')+'</div><h2 id="shT">'+esc(i.t)+'</h2><p class="lead">'+esc([near?"Près de "+near:"",i.by?"proposé par "+mName(i.by):""].filter(Boolean).join(", "))+'</p>'+(i.note?'<p>'+esc(i.note)+'</p>':'');
  if(i.url&&/^https:\/\//.test(i.url))h+='<p><a href="'+esc(i.url)+'" target="_blank" rel="noopener">Voir le lien ↗</a></p>';
  h+='<div class="envy">'+voteHtml(n,nopeN(i),mine,!!ME&&!!i.nons[ME],'data-a="like" data-id="'+i.id+'"','data-a="nope" data-id="'+i.id+'"')+'</div>'+(n?'<p class="hint2">👍 '+esc(likeWho(i))+'</p>':'')+(nopeN(i)?'<p class="hint2">👎 '+esc(Object.keys(i.nons).filter(k=>i.nons[k]).map(mName).join(", "))+'</p>':'');
  if(isProp(i))h+='<div class="note">À vérifier avant d\'y aller : fond et tenue, abri du vent, profondeur (1,21 m de tirant d\'eau) et place pour 6,79 m de large.</div>';
  if(ISSK&&isProp(i))h+=retainPanel(i);
  else if(ISSK&&!ideaInProg(i,PROG))h+='<div class="skbar"><button class="btn sm" data-a="ideaProg" data-id="'+i.id+'">＋ Ajouter au programme</button></div>';
  if(can)h+='<div class="pa" style="margin:0 0 14px"><button class="btn s sm" data-a="editIdea" data-id="'+i.id+'">Modifier</button><button class="btn d sm" data-a="delIdea" data-id="'+i.id+'">Supprimer</button></div>';
  if(i.la!=null)h+=miniMap({id:"_idea",la:i.la,lo:i.lo,span:3,type:"bain",day:"dim"}).replace("</svg>",'<circle cx="200" cy="115" r="11" style="fill:'+PINK+';stroke:#fff;stroke-width:2.5"/></svg>');
  $("shB").innerHTML=h+'</div></div>';closeCrew();$("sheet").classList.add("on");$("scrim").classList.add("on");$("sheet").scrollTop=0;
  if(i.la!=null){S.sel="idea:"+i.id;S.touched=false;goV(centerOn(i.la,i.lo,Math.max(5,Math.min(9,S.vb?S.vb.w:9))))}}
function ideaForm(d){S.editing=true;IDR=d;const nearSel=STOPS.slice().sort((a,b)=>a.short.localeCompare(b.short,"fr"));
  let h='<div class="edh"><h2>'+(d.id?"Modifier":"Proposer")+(d.stop?" une escale":" une idée")+'</h2><p>'+(d.stop?"Tout l\'équipage la verra sur la carte et votera. Le skipper décide.":"Tout l\'équipage la verra sur la carte et pourra la soutenir.")+'</p></div><div class="edb"><form class="frm" id="ideaF">';
  h+='<label>Quoi<input name="t" maxlength="70" required value="'+esc(d.t||"")+'" placeholder="Ex. Taverne Spavento, à Kioni"></label>';
  h+='<label>Type d\'escale</label><div class="tg2">'+[["","Juste une idée"]].concat(Object.entries(STOPL)).map(([k,l])=>'<label><input type="radio" name="stop" value="'+k+'"'+((d.stop||"")===k?" checked":"")+'>'+esc(l)+'</label>').join("")+'</div>';
  h+='<label>Quel jour, si c\'est une escale<select name="day"><option value="">Peu importe</option>'+PDAYS.map(k=>'<option value="'+k+'"'+(d.day===k?" selected":"")+'>'+esc(DAY[k].D)+'</option>').join("")+'</select></label>';
  h+='<label>Genre</label><div class="tg2">'+Object.keys(ICAT).map(k=>'<label><input type="radio" name="cat" value="'+k+'"'+((d.cat||"resto")===k?" checked":"")+'>'+ICAT[k][0]+' '+ICAT[k][1]+'</label>').join("")+'</div>';
  h+='<label>Pourquoi ça vaut le coup<textarea name="note" rows="3" maxlength="400" placeholder="Ce qu\'on en dit, le plat à prendre, l\'heure idéale…">'+esc(d.note||"")+'</textarea></label>';
  h+='<label>Lien (site, Google Maps, avis…)<input name="url" inputmode="url" value="'+esc(d.url||"")+'" placeholder="https://…"></label>';
  h+='<label>Photo (facultatif)</label><div class="phb"><input type="hidden" name="img" value="'+esc(d.img||"")+'"><input type="hidden" name="imgc" value="'+esc(d.imgc||"")+'"><div id="phPrev">'+phPrev(d.img,d.imgc)+'</div><div class="pa" style="margin-top:6px"><button type="button" class="btn s sm" data-ph="near">🖼️ Photos du coin</button><label class="btn s sm phup">📷 Ma photo<input type="file" accept="image/*" id="phFile" hidden></label>'+(d.img?'<button type="button" class="btn d sm" data-ph="none">Retirer</button>':'')+'</div><div id="phPick"></div></div>';
  h+='<label>Près de quelle escale<select name="near"><option value="">—</option>'+nearSel.map(s=>'<option value="'+s.id+'"'+(d.near===s.id?" selected":"")+'>'+esc(s.short)+'</option>').join("")+'</select></label>';
  h+='<div class="note" style="margin:0">'+(d.la!=null?'Position choisie sur la carte ✓':'Sans position précise, l\'idée sera placée à côté de l\'escale choisie.')+' <button type="button" class="btn s sm" data-a="ideaPlace" style="margin-left:6px">'+(d.la!=null?"Déplacer":"Placer sur la carte")+'</button></div>';
  h+='<div class="acts"><button type="button" class="btn s" data-a="ideaCancel">Annuler</button><button class="btn">'+(d.id?"Enregistrer":"Proposer")+'</button></div></form></div>';
  closeCrew();$("shB").innerHTML=h;$("sheet").classList.add("on");$("scrim").classList.add("on");$("sheet").scrollTop=0}
function readIdea(){const f=$("ideaF"),fd=new FormData(f);return{...IDR,t:String(fd.get("t")||"").trim(),cat:fd.get("cat")||"autre",note:String(fd.get("note")||"").trim(),url:String(fd.get("url")||"").trim(),img:String(fd.get("img")||"").trim(),imgc:String(fd.get("imgc")||"").trim(),near:fd.get("near")||"",stop:fd.get("stop")||"",day:fd.get("day")||""}}

function saveIdea(){const d=readIdea();if(!d.t){toast("Donne un nom à ton idée");return}
  if(d.url&&!/^https:\/\//.test(d.url))d.url="https://"+d.url.replace(/^https?:\/\//,"");if(d.img&&!okImg(d.img)){d.img="";d.imgc=""}
  if(d.stop&&d.la==null){toast("Pour une escale, place-la précisément sur la carte");return}
  if(d.la==null){const s=BY[d.near];if(!s){toast("Choisis une escale ou place l'idée sur la carte");return}d.la=+(s.la+0.003).toFixed(5);d.lo=+(s.lo+0.004).toFixed(5)}
  if(d.id&&!DATA.ideas.some(x=>x.id===d.id)){toast("Cette idée vient d'être écartée");return}
  needMe(()=>{const data={t:d.t,cat:d.cat,note:d.note,url:d.url,img:d.img,imgc:d.img?d.imgc||"":"",near:d.near,la:d.la,lo:d.lo,stop:d.stop,day:d.stop?d.day:""};
    /* journal : le type et le jour seulement, jamais le texte ni le prénom */
    if(window.DBG)DBG.log(d.id?"idée modifiée":"idée ajoutée","type:"+(d.stop||"simple idée"),"jour:"+(data.day||"-"));
    if(d.id)ST.set("ideas",d.id,data,true);else{data.by=ME;data.at=now();data.likes={[ME]:true};d.id=ST.add("ideas",data)}
    IDR=null;S.editing=false;toast(d.stop?"Merci ! À l'équipage de voter":"Merci ! L'idée est partagée");const id=d.id;setTimeout(()=>openIdea(id),150)})}
function startIdeaPlacing(d){startPlacing("Touche la carte à l'endroit de ton idée",(la,lo)=>{d.la=la;d.lo=lo;ideaForm(d)})}
function onIdeaAction(t){const a=t.dataset.a,id=t.dataset.id;
  if(a==="newIdea"){needMe(()=>ideaForm({near:t.dataset.near||""}));return true}
  if(a==="ideaMap"){needMe(()=>{closeCrew();startIdeaPlacing({})});return true}
  if(a==="showIdea"){openIdea(id);return true}
  if(a==="showStop"){closeCrew();openSheet(id);return true}
  if(a==="restore"){restoreStop(id);return true}
  if(a==="retain"){retainIdea(id);return true}
  if(a==="newStop"){needMe(()=>ideaForm({stop:"nuit",cat:"mouillage"}));return true}
  if((a==="like"||a==="nope"||a==="editIdea"||a==="ideaProg")&&!DATA.ideas.some(x=>x.id===id)){toast("Cette idée vient d'être écartée");return true}
  if(a==="like"||a==="nope"){needMe(()=>{const i=DATA.ideas.find(x=>x.id===id),m=a==="like"?"likes":"nons",on=!(i[m]&&i[m][ME]),p={[m+"."+ME]:on};if(on)p[(a==="like"?"nons":"likes")+"."+ME]=false;ST.upd("ideas",id,p);if($("sheet").classList.contains("on")&&!$("crewP").classList.contains("on"))setTimeout(()=>openIdea(id),60)});return true}
  if(a==="editIdea"){const i=DATA.ideas.find(x=>x.id===id);ideaForm({...i});return true}
  if(a==="delIdea"){if(confirm("Supprimer cette idée ? Elle ira dans « Écartés », d'où tu pourras la remettre.")){ST.upd("ideas",id,{del:now()});closeSheet();S.sel=null;draw();toast("Idée écartée")}return true}
  if(a==="restoreIdea"){const i=DATA.ideasOut.find(x=>x.id===id);if(i&&(ISSK||(ME&&i.by===ME))){ST.upd("ideas",id,{del:null});toast("Idée remise")}return true}
  if(a==="restoreSpot"){restoreSpot(id);return true}
  if(a==="ideaPlace"){const d=readIdea();startIdeaPlacing(d);return true}
  if(a==="ideaCancel"){IDR=null;S.editing=false;closeSheet();return true}
  if(a==="ideaProg"){const i=DATA.ideas.find(x=>x.id===id),c=ICAT[i.cat]||ICAT.autre;const day=i.near?dayOf(i.near):"dim";
    openEditor(null,{type:c[2],name:i.t,short:i.t.length>22?i.t.slice(0,21)+"…":i.t,pitch:i.note?i.note.split(/[.!?]/)[0]:"",desc:i.note||"",la:i.la,lo:i.lo,day,near:i.near||"",when:"",tip:i.url?"Lien : "+i.url:""});EDR.isNew=true;EDR.fromIdea=id;return true}
  return false}
/* branchements idées */
$("crewP").addEventListener("click",e=>{const t=e.target.closest("[data-a]");if(t&&["newIdea","ideaMap","showIdea","like","nope","newStop","restore","showStop","restoreIdea","restoreSpot"].includes(t.dataset.a)){e.stopImmediatePropagation();onIdeaAction(t)}},true);
$("shB").addEventListener("click",e=>{const t=e.target.closest("[data-a]");if(t&&/^(newIdea|showIdea|like|nope|retain|editIdea|delIdea|ideaPlace|ideaCancel|ideaProg)$/.test(t.dataset.a)){e.stopImmediatePropagation();onIdeaAction(t)}},true);
$("shB").addEventListener("submit",e=>{if(e.target.id==="ideaF"){e.preventDefault();e.stopImmediatePropagation();saveIdea()}},true);
$("ideaB").onclick=()=>{if(!TK){openCrew("crew");return}needMe(()=>startIdeaPlacing({}))};
/* accueil selon la phase */
(function(){const p=PHASE(),go=$("goB"),cr=$("goCrew"),arrow=go.querySelector("svg");
  const lbl={prep:"Découvrir le programme",soon:"Découvrir le programme",trip:"Embarquer",after:"Revivre la croisière"}[p];
  go.textContent=lbl+" ";if(arrow)go.appendChild(arrow);
  cr.textContent=p==="trip"||p==="after"?"Espace équipage":"Préparer ensemble";
  if(p==="prep"||p==="soon"){cr.classList.add("hl");go.after(cr)}})();


/* =====================================================================
   Retour à l'accueil, installation
   ===================================================================== */
function goHome(){if(S.editing&&!confirm("Quitter sans enregistrer tes modifications ?"))return;
  /* depuis un panneau, l'accueil doit le couvrir tout de suite : avec le fondu, on voyait la carte un instant */
  const sp=$("splash"),sec=$("crewP").classList.contains("on")||$("infoP").classList.contains("on");
  if(sec){sp.style.transition="none";sp.classList.remove("off");void sp.offsetWidth;sp.style.transition=""}
  if(S.placing)endPlacing();closeSheet();closeInfo();closeCrew();$("whoM").classList.remove("on");$("instM").classList.remove("on");$("scrim").classList.remove("on");
  sp.classList.remove("off");startSlides();updInst();snap()}
document.addEventListener("click",e=>{const h=e.target.closest("[data-home]");if(h){e.preventDefault();e.stopPropagation();goHome()}},true);
const isStandalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
function updInst(){const b=$("goInst");if(b)b.hidden=isStandalone()}
function doInstall(){if(DEFERRED){const d=DEFERRED;DEFERRED=null;d.prompt();d.userChoice.then(r=>{if(r&&r.outcome==="accepted")toast("C'est installé : l'icône est sur ton écran d'accueil");updInst();renderCrew()}).catch(()=>{});return}openInstHelp()}
function openInstHelp(){const ua=navigator.userAgent,ios=/iphone|ipad|ipod/i.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1),android=/android/i.test(ua),safari=ios&&!/crios|fxios|edgios/i.test(ua);
  let steps;
  if(ios)steps=['Touche le bouton <b>Partager</b> <span class="kb">⬆︎</span> '+(safari?'en bas de Safari':'du navigateur'),'Fais défiler et choisis <b>« Sur l\'écran d\'accueil »</b>','Touche <b>Ajouter</b> : l\'icône du voilier apparaît'];
  else if(android)steps=['Touche le menu <span class="kb">⋮</span> en haut à droite de Chrome','Choisis <b>« Installer l\'application »</b> (ou « Ajouter à l\'écran d\'accueil »)','Confirme : l\'icône du voilier apparaît'];
  else steps=['Clique sur l\'icône d\'installation <span class="kb">⊕</span> à droite de la barre d\'adresse','Ou menu du navigateur › <b>« Installer Croisière Ionienne »</b>'];
  let h='<h2>Installer l\'appli</h2><p>Une icône sur ton écran d\'accueil, et la carte, le programme et les photos marchent même sans réseau.</p><ol class="steps">'+steps.map(x=>'<li>'+x+'</li>').join("")+'</ol>';
  if(ios&&TK)h+='<p class="hint2">Sur iPhone, l\'appli installée ne connaît pas encore ton invitation : copie ton lien maintenant, et colle-le dans Groupe › Équipage si elle te le demande.</p><button class="btn s" data-a="instCopy" style="width:100%;margin-bottom:8px">Copier mon lien d\'invitation</button>';
  h+='<button class="btn" data-a="instOk" style="width:100%">OK</button>';
  $("instD").innerHTML=h;$("instM").classList.add("on")}
$("instM").addEventListener("click",e=>{const t=e.target.closest("[data-a]");if(e.target===$("instM")||(t&&t.dataset.a==="instOk")){$("instM").classList.remove("on");return}
  if(t&&t.dataset.a==="instCopy"){copy(ISSK&&SKC?skLink():crewLink());toast(ISSK?"Lien skipper copié":"Lien d'invitation copié")}});
$("goInst").onclick=doInstall;
addEventListener("appinstalled",()=>{DEFERRED=null;updInst();toast("C'est installé : l'icône est sur ton écran d'accueil")});
updInst();


/* accueil : jour du voyage, nouveautés à préparer */
function todayDay(){const n=new Date(),d=n.getDate(),m=n.getMonth();if(n.getFullYear()!==2027||m!==7)return null;return{21:"sam",22:"dim",23:"lun",24:"mar",25:"mer",26:"jeu",27:"ven",28:"s28"}[d]||null}
function updCrewBtn(){const b=$("goCrew");if(!b||!TK)return;const p=PHASE();if(p==="trip"||p==="after")return;
  const v=ME?DATA.polls.filter(x=>!x.closed&&!(x.votes&&x.votes[ME]!=null)).length:0,i=ME?DATA.ideas.filter(x=>!ideaInProg(x,PROG)&&x.by!==ME&&!(x.likes&&x.likes[ME])).length:0,n=v+i;
  b.innerHTML='Préparer ensemble'+(n?' <span class="cnt">'+n+'</span>':'');b.setAttribute("aria-label","Préparer ensemble"+(n?", "+n+" nouveautés":""))}
const _rc=renderCrew;renderCrew=function(){_rc();updCrewBtn()};

/* =====================================================================
   Navily, météo, mode visiteur, annonces, résas, recherche d'idées
   ===================================================================== */
const NAVILY={ligia:"port/ligia-fishing-shelter/24985",skorpios:"mouillage/nsis-skorpios/17701",grotte:"mouillage/papanikolis/30179",abelike:"mouillage/abelake-bay/18128",
  kalamos:"port/kalamos-marina/1450",portLeone:"mouillage/port-leone-kalamos/66092",kastos:"port/kastos-marina/1451",atokos:"mouillage/atoko-one-house-bay/18344",
  kioni:"port/kioni/20640",gidaki:"mouillage/gidaki-beach/27275",vathyIth:"port/ithaka-citykai/4788",sarakiniko:"mouillage/sarakiniko-beach/42746",
  afales:"mouillage/afales-beach/51180",foki:"mouillage/foki-beach/31751",agiaEfi:"port/agia-effimia/22678",vassiliki:"port/vasiliki-marina/1438",
  pk:"mouillage/katziki/42867",egremni:"mouillage/egremni-beach/20394"};
const NAVILY_REG="https://www.navily.com/fr/region/lonian-islands/10520";
const gmaps=(q,la,lo)=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(q+(la!=null?" @"+la.toFixed(5)+","+lo.toFixed(5):""));
const windy=(la,lo)=>"https://www.windy.com/"+la.toFixed(3)+"/"+lo.toFixed(3)+"?"+la.toFixed(3)+","+lo.toFixed(3)+",11";
const MCONS=[["Lefkas", 38.833, 20.711, "https://marine.meteoconsult.fr/meteo-marine/bulletin-detaille/port-1208/previsions-meteo-lefkas-marina-aujourdhui"], ["Nydri", 38.707, 20.712, "https://marine.meteoconsult.fr/meteo-marine/bulletin-detaille/port-1491/previsions-meteo-nydri-aujourdhui"], ["Spartochori", 38.664, 20.765, "https://marine.meteoconsult.fr/meteo-marine/bulletin-detaille/port-1968/previsions-meteo-spartakhori-aujourdhui"], ["Abelaki Bay", 38.671, 20.789, "https://marine.meteoconsult.fr/meteo-marine/bulletin-detaille/mouillage-782/previsions-meteo-abelaki-bay-aujourdhui"], ["Kioni", 38.447, 20.695, "https://marine.meteoconsult.fr/meteo-marine/bulletin-detaille/port-1613/previsions-meteo-port-kioni-aujourdhui"], ["Polis, Ithaque", 38.454, 20.632, "https://marine.meteoconsult.fr/meteo-marine/bulletin-detaille/mouillage-657/previsions-meteo-port-polis-ithaca-aujourdhui"], ["Vassiliki", 38.63, 20.607, "https://marine.meteoconsult.fr/meteo-marine/bulletin-detaille/port-1517/previsions-meteo-vasiliki-port-aujourdhui"]];
const MC_LARGE="https://marine.meteoconsult.fr/meteo-marine/navigation-mediterranee-orientale-18/previsions-meteo-large",MC_MAP="https://marine.meteoconsult.fr/carte-marine/carte-interactive";
function mcons(la,lo){const m=MCONS.slice().sort((a,b)=>hav([la,lo],[a[1],a[2]])-hav([la,lo],[b[1],b[2]]))[0];return hav([la,lo],[m[1],m[2]])<=5.5?m:null}
function navilyUrl(o){if(o.navily&&/^https:\/\//.test(o.navily))return o.navily;const p=NAVILY[o.id];return p?"https://www.navily.com/fr/"+p:null}
function navBtns(o){if(isAct(o))return"";const u=navilyUrl(o);
  return'<div class="extl">'+(u?'<a class="btn s sm" href="'+esc(u)+'" target="_blank" rel="noopener">⚓ Fiche Navily ↗</a>':'<a class="btn s sm" href="'+NAVILY_REG+'" target="_blank" rel="noopener">⚓ Chercher dans Navily ↗</a>')+
  (mcons(o.la,o.lo)?'<a class="btn s sm" href="'+mcons(o.la,o.lo)[3]+'" target="_blank" rel="noopener">🌊 Météo Consult · '+esc(mcons(o.la,o.lo)[0])+' ↗</a>':'')+'<a class="btn s sm" href="'+windy(o.la,o.lo)+'" target="_blank" rel="noopener">🌬️ Windy ↗</a><button class="btn s sm" data-meteo="'+esc(o.id)+'">⛅ Météo</button></div>'}
document.addEventListener("click",e=>{const b=e.target.closest("[data-meteo]");if(!b)return;e.preventDefault();MET.at=b.dataset.meteo;closeSheet();openInfo("meteo")});

/* ---------- météo skipper (Open-Meteo) ---------- */
const MET={at:null,cache:{},busy:false};
const DIRS=["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSO","SO","OSO","O","ONO","NO","NNO"];
const dirTxt=d=>d==null?"–":DIRS[Math.round(d/22.5)%16];
const BFT=[1,4,7,11,17,22,28,34,41,48,56,64];
const bft=kn=>{let i=0;while(i<BFT.length&&kn>=BFT[i])i++;return i};
const bftCol=b=>["#9fd8e8","#9fd8e8","#7cc9a4","#5bbf6a","#b7cf3b","#f2c12e","#f28c28","#e4572e","#c62f4b","#9b2c8f","#6b2a8f","#4a1d6e","#2b0f45"][b];
const WMO=c=>c==null?"":c<=1?"☀️":c<=2?"🌤️":c===3?"☁️":c<=48?"🌫️":c<=67?"🌧️":c<=77?"🌨️":c<=82?"🌦️":"⛈️";
function metSpots(){const L=[],seen=new Set();DAYS.forEach(d=>{if(d.id==="s28")return;d.stops.forEach(id=>{const o=BY[id];if(o&&!seen.has(id)&&["nuit","port","base"].includes(o.type)){seen.add(id);L.push([id,d.d+" · "+o.short])}})});return L}
function defMetSpot(){const t=PHASE()==="trip"&&todayDay();const d=t&&DAY[t];if(d&&d.night&&BY[d.night])return d.night;return"abelike"}
async function getMet(o){const key=o.id,c=MET.cache[key];if(c&&Date.now()-c.t<30*60e3)return c;
  const q="latitude="+o.la.toFixed(3)+"&longitude="+o.lo.toFixed(3)+"&timezone=Europe%2FAthens&forecast_days=7";
  const [a,m]=await Promise.all([
    fetch("https://api.open-meteo.com/v1/forecast?"+q+"&hourly=temperature_2m,weather_code,precipitation_probability,wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=kn").then(r=>r.ok?r.json():Promise.reject(new Error("météo "+r.status))),
    fetch("https://marine-api.open-meteo.com/v1/marine?"+q+"&hourly=wave_height,wave_direction,wave_period,sea_surface_temperature&cell_selection=sea").then(r=>r.ok?r.json():null).catch(()=>null)]);
  const res={t:Date.now(),a,m};MET.cache[key]=res;LS.set("ion27:met:"+key,JSON.stringify(res));return res}
function renderMeteo(){const P=$("meteoP");if(!P)return;
  if(!MET.at||!BY[MET.at])MET.at=defMetSpot();const o=BY[MET.at];
  const spots=metSpots();if(!spots.some(s=>s[0]===MET.at))spots.unshift([MET.at,o.short]);
  const phase=PHASE();
  let h='<h2>Météo skipper</h2><p>Vent, rafales et mer pour les 7 prochains jours, au mouillage choisi. Données Open-Meteo (modèles ECMWF, ICON…), à recouper avant de partir.</p>';
  if(phase==="prep"||phase==="soon")h+='<div class="note">On est loin du départ : ce sont les prévisions <b>d\'aujourd\'hui</b>, pour prendre la main. Le vrai suivi commence une semaine avant. En août, comptez sur le Maistro : nord-ouest 10 à 20 nœuds l\'après-midi, calme le matin, mer à 25–26 °C. On navigue le matin, on se baigne à midi, on mouille avant 15 h.</div>';
  else h+='<p class="hint2">Le Maistro (nord-ouest, 10 à 20 nœuds) se lève vers 12–14 h et tombe au coucher du soleil. On navigue le matin, on se baigne à midi, on mouille avant 15 h.</p>';
  h+='<label class="metsel">Où<select id="metSel">'+spots.map(s=>'<option value="'+s[0]+'"'+(s[0]===MET.at?" selected":"")+'>'+esc(s[1])+'</option>').join("")+'</select></label>';
  const mc=mcons(o.la,o.lo);h+='<div class="extl">'+(mc?'<a class="btn sm" href="'+mc[3]+'" target="_blank" rel="noopener">🌊 Météo Consult · '+esc(mc[0])+' ↗</a>':'<a class="btn sm" href="'+windy(o.la,o.lo)+'" target="_blank" rel="noopener">🌬️ Windy ici ↗</a>')+'<a class="btn s sm" href="'+MC_LARGE+'" target="_blank" rel="noopener">Météo Consult large ↗</a><a class="btn s sm" href="'+MC_MAP+'" target="_blank" rel="noopener">Carte Météo Consult ↗</a><a class="btn s sm" href="'+windy(o.la,o.lo)+'" target="_blank" rel="noopener">Windy ↗</a><a class="btn s sm" href="https://poseidon.hcmr.gr/" target="_blank" rel="noopener">Poseidon (HCMR) ↗</a><a class="btn s sm" href="https://www.meteo.gr/" target="_blank" rel="noopener">meteo.gr ↗</a></div>';
  h+='<div id="metB"><p class="hint2">Chargement…</p></div>';
  h+='<h3>Lire le tableau</h3><ul class="bl"><li><b>Vent</b> en nœuds, avec la direction d\'où il vient. La couleur suit l\'échelle de Beaufort : vert jusqu\'à force 4, orange à partir de 6.</li><li><b>Rafales</b> : au-delà de 25 nœuds, on prend un ris et on choisit un mouillage abrité.</li><li><b>Mer</b> : hauteur des vagues en mètres. Au-dessus de 1 m, les côtes exposées au nord-ouest (Porto Katsiki, Egremni) sont à éviter l\'après-midi.</li></ul>';
  P.innerHTML=h;
  const cached=LS.get("ion27:met:"+o.id);if(cached&&!MET.cache[o.id]){try{MET.cache[o.id]=JSON.parse(cached);MET.cache[o.id].t=0}catch(_){}}
  if(MET.cache[o.id])drawMet(MET.cache[o.id],true);
  getMet(o).then(r=>{if(MET.at===o.id)drawMet(r)}).catch(e=>{console.warn("meteo",e);const b=$("metB");if(b&&!MET.cache[o.id])b.innerHTML='<div class="note">Prévisions indisponibles pour l\'instant. Il faut du réseau.</div>';else if(b)b.insertAdjacentHTML("afterbegin",'<p class="hint2">Hors ligne : dernières prévisions reçues.</p>')})}
function drawMet(r,stale){const b=$("metB");if(!b||!r||!r.a||!r.a.hourly)return;const H=r.a.hourly,M0=r.m&&r.m.hourly,M=M0&&M0.time&&M0.wave_height&&M0.sea_surface_temperature?M0:null,mi={};
  if(M)M.time.forEach((t,i)=>mi[t]=i);
  const days={};H.time.forEach((t,i)=>{const d=t.slice(0,10),hr=+t.slice(11,13);(days[d]=days[d]||[]).push(i)});
  const fmtD=d=>new Date(d+"T12:00").toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"});
  let h=stale?'<p class="hint2">Dernières prévisions gardées sur l\'appareil, mise à jour en cours…</p>':'';
  Object.keys(days).forEach(d=>{const ix=days[d];
    const mx=Math.max(...ix.map(i=>H.wind_speed_10m[i]||0)),gx=Math.max(...ix.map(i=>H.wind_gusts_10m[i]||0));
    const wv=M?Math.max(...ix.map(i=>{const j=mi[H.time[i]];return j!=null&&M.wave_height[j]!=null?M.wave_height[j]:0})):null;
    const sst=M?ix.map(i=>{const j=mi[H.time[i]];return j!=null?M.sea_surface_temperature[j]:null}).filter(x=>x!=null):[];
    h+='<div class="metd"><div class="metdh"><b>'+esc(fmtD(d))+'</b><span>Vent max '+Math.round(mx)+' nds · rafales '+Math.round(gx)+(wv!=null?' · mer '+wv.toFixed(1)+' m':'')+(sst.length?' · eau '+Math.round(sst[0])+' °C':'')+'</span></div><div class="metr">';
    ix.filter(i=>{const hr=+H.time[i].slice(11,13);return hr>=6&&hr<=21&&hr%3===0}).forEach(i=>{const kn=H.wind_speed_10m[i],g=H.wind_gusts_10m[i],dir=H.wind_direction_10m[i],bf=bft(kn||0),j=mi[H.time[i]],w=M&&j!=null?M.wave_height[j]:null;
      h+='<div class="meth"><time>'+H.time[i].slice(11,13)+' h</time><span class="wx">'+WMO(H.weather_code[i])+'</span><span class="wd" style="background:'+bftCol(bf)+'"><i style="transform:rotate('+((dir||0)+180)+'deg)">↑</i>'+Math.round(kn||0)+'</span><small>'+dirTxt(dir)+' · '+Math.round(g||0)+'</small>'+(w!=null?'<small>🌊 '+w.toFixed(1)+' m</small>':'')+'<small>'+Math.round(H.temperature_2m[i])+'°'+(H.precipitation_probability[i]>30?' · 💧'+H.precipitation_probability[i]+'%':'')+'</small></div>'});
    h+='</div></div>'});
  b.innerHTML=h}
document.addEventListener("change",e=>{if(e.target.id==="metSel"){MET.at=e.target.value;renderMeteo()}});
{const _st=setTab;setTab=function(t){_st(t);if(t==="meteo")renderMeteo()}}

/* ---------- mode visiteur ---------- */
let PUBV=null,pT=0;
const visLink=v=>location.origin+location.pathname+"#v="+v;
function pubConf(){return DATA.conf.find(c=>c.id==="pub")||null}
/* Vitrine visiteur : l'appareil du skipper republie pub/<clé visiteur> quelques secondes après chaque modif du programme ou des idées (sans prénoms, images limitées en taille). */
function schedPub(){if(window.RECETTE||!ISSK||!ST||!ST.pubSet)return;clearTimeout(pT);pT=setTimeout(publishPub,5000)}
function pubData(){let room=600000;const pimg=i=>{const x=i.img||"";if(!x.startsWith("data:"))return x;if(x.length>room)return"";room-=x.length;return x};return{prog:PROG,days:Object.fromEntries(Object.entries(DAYO).map(([k,d])=>[k,packDay(d)])),ideas:DATA.ideas.filter(i=>i.la!=null&&!isProp(i)).map(i=>({id:i.id,t:i.t,cat:i.cat,note:i.note||"",url:i.url||"",img:pimg(i),imgc:pimg(i)?i.imgc||"":"",near:i.near||"",la:i.la,lo:i.lo,prog:i.prog||null,n:likeN(i)})).concat(DATA.ideasOut.filter(i=>i.prog).map(i=>({id:i.id,t:"",prog:i.prog,del:i.del}))),at:Date.now()}}
/* empreinte de la clé du voyage : prouve aux règles Firebase que la vitrine appartient à ce voyage, sans révéler la clé */
async function tripHash(){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(TK));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
async function publishPub(force){const c=pubConf();if(!c||!c.vk||c.off||!ST||!ST.pubSet)return false;
  try{await ST.regSkipper();await ST.pubSet(c.vk,{...pubData(),kh:await tripHash()});return true}catch(e){console.warn("pub",e);if(force)toast("Échec : mets d'abord à jour les règles Firebase");return false}}
async function makeVisLink(){if(!ST||!ST.pubSet){toast("Il faut être connecté à Firebase");return}
  let c=pubConf();const vk=c&&c.vk&&!c.off?c.vk:rid(16);if(!c||c.vk!==vk||c.off)ST.set("conf","pub",{vk,off:false,at:now()});
  DATA.conf=DATA.conf.filter(x=>x.id!=="pub").concat([{id:"pub",vk,off:false}]);
  toast("Publication de la vitrine…");const ok=await publishPub(true);if(!ok)return;
  shareLink(visLink(vk),"La croisière Ionienne 2027 (lecture seule)")}
async function stopVisLink(){const c=pubConf();if(!c||!c.vk)return;if(!confirm("Couper le lien visiteur ? Ceux qui l'ont ne pourront plus voir l'appli."))return;
  try{await ST.regSkipper();await ST.pubDel(c.vk)}catch(e){console.warn(e)}ST.set("conf","pub",{vk:null,off:true,at:now()});toast("Lien visiteur coupé")}
async function initVisitor(){document.documentElement.classList.add("isVis");SYNC.mode="visiteur";SYNC.ready=true;
  const apply=d=>{if(!d||typeof d!=="object")return;PROG=cleanProg(d.prog);DAYO=cleanDays(d.days);setIdeas(cleanIdeas(d.ideas).map(i=>({...i,likes:{},by:null})));PUBV=d;schedRefresh();if(S.vb)draw()};
  try{const c=LS.get("ion27:pub:"+VK);if(c)apply(JSON.parse(c))}catch(_){}
  const cfg=window.FIREBASE_CONFIG;if(!cfg||!cfg.apiKey)return;
  try{const m=await import("./fb.js");const d=await m.readPub(cfg,VK,window.FIREBASE_EMU||null);
    if(!d){toast("Ce lien visiteur n'est plus actif");return}LS.set("ion27:pub:"+VK,JSON.stringify(d));apply(d)}
  catch(e){console.warn("visiteur",e);if(!PUBV)toast("Pas de réseau : programme d'origine affiché")}}
function visBadge(){const k=$("newsS");if(!k)return;const n=LS.get("ion27:visname")||"";k.innerHTML=(n?'<span class="kick visb">👋 '+esc(hello(n).replace(/ !$/,""))+'</span> ':'')+'<span class="kick visb">👀 Aperçu en lecture seule</span> '}
function openVisWho(){$("whoD").innerHTML='<h2>Bienvenue !</h2><p>Tu regardes l\'appli de notre croisière en lecture seule. Comment tu t\'appelles ?</p><form class="addf" id="visF" style="margin-bottom:6px"><input name="n" placeholder="Ton prénom" maxlength="24" autocomplete="given-name"><button class="btn">OK</button></form><button class="btn s sm" id="visX" style="margin-top:6px">Passer</button>';
  $("whoM").classList.add("on");setTimeout(()=>{const i=$("whoD").querySelector("input");if(i)i.focus()},100)}
if(VIS){document.documentElement.classList.add("isVis");visBadge();
  document.addEventListener("submit",e=>{if(e.target.id!=="visF")return;e.preventDefault();e.stopImmediatePropagation();const n=String(new FormData(e.target).get("n")||"").trim().slice(0,24);if(!n)return;LS.set("ion27:visname",n);$("whoM").classList.remove("on");toast(hello(n));visBadge()},true);
  document.addEventListener("click",e=>{if(e.target.id==="visX"){LS.set("ion27:visname","");LS.set("ion27:visskip","1");$("whoM").classList.remove("on")}});
  const ask=()=>reading()?setTimeout(ask,1500):openVisWho();
  if(!LS.get("ion27:visname")&&!LS.get("ion27:visskip"))setTimeout(ask,1500)}

/* ---------- annonces du skipper ---------- */
function newsList(){return DATA.news.slice().sort((a,b)=>(b.at||0)-(a.at||0))}

/* Annonces vues sur cet appareil : ancien format (une date, ion27:news:<k>) et nouveau (liste de dates, ion27:news2:<k>). Voir unreadNews dans core.js. */
function newsSeen(){const old=+(LS.get("ion27:news:"+TK)||0);let L=[];try{L=JSON.parse(LS.get("ion27:news2:"+TK)||"[]")}catch(_){}return{old,L:Array.isArray(L)?L:[]}}
function newsUnread(){return unreadNews(newsList(),newsSeen(),Date.now())}
function showNews(){if(window.DBG)DBG.log("annonces",DATA.news.length,"invitation:"+!!TK);const el=$("newsS");if(!el||VIS)return;const U=newsUnread();
  const me=ME&&DATA.crew.find(m=>m.id===ME),hb=(me||ISSK)?'<span class="kick visb hello">👋 '+esc(me?hello(me.name).replace(/ !$/,""):"Bonjour capitaine")+'</span>':'';
  if(!U.length){el.innerHTML=hb;return}
  el.innerHTML=hb+'<div class="newsc">'+U.map((n,i)=>'<div class="newsb"><b>📣 Le skipper'+(U.length>1?'<span class="newsn">'+(i+1)+'/'+U.length+'</span>':'')+'</b><p>'+esc(n.t)+'</p><button data-newsok="'+n.at+'">OK, vu</button>'+(U.length>1&&i<U.length-1?'<span class="newsh">glisse pour la suivante →</span>':'')+'</div>').join("")+'</div>'}
document.addEventListener("click",e=>{const b=e.target.closest("[data-newsok]");if(!b)return;const S=newsSeen(),keep=new Set(DATA.news.map(n=>n.at));const L=S.L.filter(a=>keep.has(a));L.push(+b.dataset.newsok);LS.set("ion27:news2:"+TK,JSON.stringify(L));showNews()});
function newsBlock(){const L=newsList().slice(0,5);let h='';
  if(ISSK)h+='<h3>Annonce à l\'équipage</h3><p class="hint2">Ton message s\'affiche sur l\'accueil de chacun, jusqu\'à ce qu\'il le marque comme vu.</p><form class="frm" data-f="news"><textarea name="t" rows="3" maxlength="400" required placeholder="Ex. Pensez à prendre l\'assurance annulation avant le 15 mars"></textarea><div class="acts"><button class="btn">📣 Publier l\'annonce</button></div></form>';
  if(L.length)h+=(ISSK?'':'<h3>Annonces du skipper</h3>')+'<ul class="lst">'+L.map(n=>'<li><div class="tx"><b>'+esc(n.t)+'</b><span>'+new Date(n.at).toLocaleDateString("fr-FR",{day:"numeric",month:"short"})+'</span></div>'+(ISSK?'<button class="btn d sm" data-a2="delN" data-id="'+n.id+'">Retirer</button>':'')+'</li>').join("")+'</ul>';
  return h}
function visBlock(){if(!ISSK)return"";const c=pubConf(),on=c&&c.vk&&!c.off;
  return'<h3>Lien visiteur (lecture seule)</h3><p class="hint2">Pour montrer l\'appli à d\'autres : ils voient la carte, le programme, les fiches, la météo et les idées (sans les prénoms), mais ni l\'équipage, ni les votes, ni les résas, et ils ne peuvent rien modifier. La vitrine se met à jour toute seule quand tu modifies le programme.</p><div class="pa"><button class="btn" data-a2="vis">'+(on?"Partager le lien visiteur":"Créer le lien visiteur")+'</button>'+(on?'<button class="btn d sm" data-a2="visOff">Couper le lien</button>':'')+'</div>'}
{const _tc=tCrew;tCrew=function(){const h=_tc(),i=h.indexOf('<h3>Inviter</h3>');const add=newsBlock()+visBlock();return i<0?h+add:h.slice(0,i)+add+h.slice(i)}}

/* ---------- résas & infos pratiques ---------- */
const DCAT={vol:["✈️","Vol"],taxi:["🚕","Taxi, transfert"],loc:["🚗","Location"],hotel:["🏨","Hébergement"],bateau:["⛵","Bateau"],autre:["📄","Autre"]};
let DOCE=null;
function tDocs(){const ms=members(),L=DATA.docs.slice().sort((a,b)=>String(a.when||"~").localeCompare(String(b.when||"~"))||(a.at||0)-(b.at||0));
  let h='<h2>Résas & infos pratiques</h2><p class="hint2">Vols, taxis, location, hébergement : les infos utiles au même endroit, visibles par tout l\'équipage et gardées hors ligne.</p><div class="note">Pas de numéro de passeport, de carte bancaire ni de mot de passe ici : tout l\'équipage voit cette liste.</div>';
  const e=DOCE||{};
  h+='<h3>'+(e.id?"Modifier":"Ajouter une info")+'</h3><form class="frm" data-f="doc"><div class="r2"><label>Type<select name="cat">'+Object.keys(DCAT).map(k=>'<option value="'+k+'"'+((e.cat||"vol")===k?" selected":"")+'>'+DCAT[k][0]+' '+DCAT[k][1]+'</option>').join("")+'</select></label><label>Pour qui<select name="who"><option value="">Tout le monde</option>'+ms.map(m=>'<option value="'+esc(m.id)+'"'+(e.who===m.id?" selected":"")+'>'+esc(m.name)+'</option>').join("")+'</select></label></div>'+
    '<label>Quoi<input name="t" maxlength="80" required value="'+esc(e.t||"")+'" placeholder="Ex. Vol Transavia TO 4220 Orly → Préveza"></label>'+
    '<div class="r2"><label>Quand<input name="when" type="datetime-local" value="'+esc(e.when||"")+'"></label><label>N° de réservation<input name="ref" maxlength="40" value="'+esc(e.ref||"")+'"></label></div>'+
    '<div class="r2"><label>Téléphone<input name="tel" inputmode="tel" maxlength="30" value="'+esc(e.tel||"")+'" placeholder="+30 …"></label><label>Lien<input name="url" inputmode="url" value="'+esc(e.url||"")+'" placeholder="https://…"></label></div>'+
    '<label>Note<textarea name="note" rows="2" maxlength="400" placeholder="Terminal, point de rendez-vous, bagages…">'+esc(e.note||"")+'</textarea></label>'+
    '<div class="acts">'+(e.id?'<button type="button" class="btn s" data-a2="docX">Annuler</button>':'')+'<button class="btn">'+(e.id?"Enregistrer":"Ajouter")+'</button></div></form>';
  if(L.length){h+='<h3>Ce qui est noté</h3><ul class="lst docs">'+L.map(d=>{const c=DCAT[d.cat]||DCAT.autre,can=ISSK||d.by===ME,w=d.when?new Date(d.when):null;
    return'<li><span class="ib2">'+c[0]+'</span><div class="tx"><b>'+esc(d.t)+'</b><span>'+esc([w&&!isNaN(w)?w.toLocaleString("fr-FR",{weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):"",d.who?"pour "+mName(d.who):"tout le monde",d.ref?"réf. "+d.ref:""].filter(Boolean).join(" · "))+'</span>'+(d.note?'<span>'+esc(d.note)+'</span>':'')+
    '<span class="dl">'+(d.tel?'<a href="tel:'+esc(d.tel.replace(/[^\d+]/g,""))+'">📞 '+esc(d.tel)+'</a>':'')+(d.url&&/^https:\/\//.test(d.url)?'<a href="'+esc(d.url)+'" target="_blank" rel="noopener">Lien ↗</a>':'')+(d.by?'<em>ajouté par '+esc(mName(d.by))+'</em>':'')+'</span></div>'+
    (can?'<div class="pa"><button class="btn s sm" data-a2="docE" data-id="'+d.id+'">Modifier</button><button class="btn d sm" data-a2="docD" data-id="'+d.id+'">Suppr.</button></div>':'')+'</li>'}).join("")+'</ul>'}
  else h+='<div class="empty">Rien pour l\'instant. Commence par ton vol !</div>';
  return h}

/* actions supplémentaires de l'espace équipage */
$("crewP").addEventListener("click",e=>{const t=e.target.closest("[data-a2]");if(!t)return;e.stopImmediatePropagation();const a=t.dataset.a2,id=t.dataset.id;
  if(a==="vis")makeVisLink();else if(a==="visOff")stopVisLink();
  else if(a==="delN"){if(confirm("Retirer cette annonce ?"))ST.del("news",id)}
  else if(a==="docE"){DOCE={...DATA.docs.find(d=>d.id===id)};renderCrew();$("crewP").scrollTop=0}
  else if(a==="docX"){DOCE=null;renderCrew()}
  else if(a==="docD"){if(confirm("Supprimer cette info ?"))ST.del("docs",id)}
  else if(a==="explore")openExplore(t.dataset.near||"")},true);
$("crewP").addEventListener("submit",e=>{const f=e.target,k=f.dataset.f;if(k!=="news"&&k!=="doc")return;e.preventDefault();e.stopImmediatePropagation();const fd=new FormData(f);
  if(k==="news"){const t=String(fd.get("t")||"").trim();if(!t)return;ST.add("news",{t,by:ME||"skipper",at:now()});f.reset();toast("Annonce publiée");return}
  needMe(()=>{const g=n=>String(fd.get(n)||"").trim();let url=g("url");if(url&&!/^https:\/\//.test(url))url="https://"+url.replace(/^https?:\/\//,"");
    const d={cat:g("cat")||"autre",who:g("who"),t:g("t"),when:g("when"),ref:g("ref"),tel:g("tel"),url,note:g("note")};if(!d.t){toast("Donne un titre");return}
    if(DOCE&&DOCE.id)ST.set("docs",DOCE.id,d,true);else ST.add("docs",{...d,by:ME,at:now()});DOCE=null;toast("Enregistré");renderCrew()})},true);

/* ---------- banque d'idées : recherche OpenStreetMap + Wikipédia ---------- */
const BOX="20.40,38.95,21.10,38.20";
const XCAT={resto:["🍽️ Restos","restaurant"],bar:["🍹 Bars & cafés","bar"],plage:["🏖️ Plages","beach"],voir:["🏛️ À voir","wiki"],glace:["🍦 Glaces","ice cream"],courses:["🛒 Courses","supermarket"],pain:["🥖 Boulangerie","bakery"],pharma:["💊 Pharmacie","pharmacy"],dab:["🏧 Distributeur","atm"],carbu:["⛽ Carburant","fuel"]};
/* le mot envoyé à OpenStreetMap pour un genre : celui de la liste, ou celui que l'équipier a tapé */
const genreQ=k=>k==="libre"?genreTerm(XP.lib):XCAT[k][1];
var XP={near:"",cat:"resto",q:"",res:[],sug:[],busy:false,err:"",browse:false};
function osmCat(r){const c=r.category||r.class,t=r.type;if(c==="amenity"&&/restaurant|fast_food|taverna/.test(t))return"resto";if(c==="amenity"&&/bar|pub|cafe|ice_cream/.test(t))return"bar";if(t==="beach"||c==="natural"&&/beach|bay/.test(t))return t==="bay"?"mouillage":"plage";if(c==="historic"||t==="museum"||t==="attraction"||t==="viewpoint"||c==="tourism")return"visite";if(t==="peak"||c==="leisure")return"rando";return"autre"}
async function nomi(q,box){const u="https://nominatim.openstreetmap.org/search?format=jsonv2&limit=15&extratags=1&accept-language=fr&bounded=1&viewbox="+box+"&q="+encodeURIComponent(q);
  const r=await fetch(u);if(!r.ok)throw new Error("OpenStreetMap "+r.status);const L=await r.json();
  return L.map(x=>({src:"osm",t:latin((x.namedetails&&x.namedetails.name)||x.name||String(x.display_name||"").split(",")[0]),sub:latin(String(x.display_name||"").split(",").slice(1,3).join(",").trim()),la:+x.lat,lo:+x.lon,cat:osmCat(x),note:osmNote(x.extratags),web:x.extratags&&(x.extratags.website||x.extratags["contact:website"])||"",wp:x.extratags&&x.extratags.wikipedia||"",img:x.extratags&&/^https:\/\/upload\.wikimedia\.org\//.test(x.extratags.image||"")?x.extratags.image:""})).filter(x=>x.t)}
async function wikiNear(la,lo,lang){const u="https://"+lang+".wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch&ggscoord="+la+"%7C"+lo+"&ggsradius=10000&ggslimit=20&prop=pageimages%7Cextracts%7Ccoordinates%7Cinfo&inprop=url&piprop=thumbnail&pithumbsize=640&exintro=1&explaintext=1&exsentences=2&exlimit=20";
  const r=await fetch(u);if(!r.ok)throw new Error("Wikipédia "+r.status);const j=await r.json();if(j.error)throw new Error("Wikipédia "+j.error.code);const P=j.query&&j.query.pages?Object.values(j.query.pages):[];
  return P.filter(p=>p.coordinates).map(p=>({src:"wiki",t:p.title,sub:"Wikipédia",note:p.extract||"",la:p.coordinates[0].lat,lo:p.coordinates[0].lon,cat:"visite",url:p.fullurl,img:p.thumbnail&&p.thumbnail.source||""}))}
async function wikiSum(tag){const m=/^([a-z-]+):(.+)$/.exec(tag||"");if(!m)return null;try{const r=await fetch("https://"+m[1]+".wikipedia.org/api/rest_v1/page/summary/"+encodeURIComponent(m[2].replace(/ /g,"_")));if(!r.ok)return null;const j=await r.json();return{note:j.extract||"",img:j.thumbnail&&j.thumbnail.source||"",url:j.content_urls&&j.content_urls.desktop&&j.content_urls.desktop.page||""}}catch(_){return null}}

const stopLbl=s=>String(s.name||s.short).split(",")[0].replace(/ \(option longue\)/,"");
function nearStop(la,lo){let best=null,bd=1e9;STOPS.forEach(s=>{if(s.day==="long")return;const d=hav([s.la,s.lo],[la,lo]);if(d<bd){bd=d;best=s}});return best&&bd<8?best:null}
function photonCat(p){return osmCat({category:p.osm_key,type:p.osm_value})}
async function photon(q){const b=BOX.split(","),u="https://photon.komoot.io/api/?limit=10&lang=fr&bbox="+b[0]+","+b[3]+","+b[2]+","+b[1]+"&lat=38.6&lon=20.75&q="+encodeURIComponent(q);
  const r=await fetch(u);if(!r.ok)throw new Error("recherche "+r.status);const j=await r.json();
  return(j.features||[]).filter(f=>{const p=f.properties||{};return p.osm_key!=="boundary"&&!(p.osm_key==="place"&&/^(state|region|county|municipality)$/.test(p.osm_value))}).map(f=>{const p=f.properties||{},c=f.geometry&&f.geometry.coordinates||[];return{src:"osm",t:latin(p.name||""),sub:latin([p.street,p.city||p.locality||p.district].filter(Boolean).join(", ")),la:+c[1],lo:+c[0],cat:photonCat(p),web:p.extent?"":"",wp:""}}).filter(x=>x.t&&isFinite(x.la))}
function openExplore(near){if(XP.pin)pinEnd();XP={pin:null,near:near||"",cat:XP.cat&&XP.cat!=="libre"?XP.cat:"resto",q:"",res:[],sug:[],busy:false,err:"",browse:!!near};S.editing=false;closeCrew();renderExplore();if(near)runExplore();setTimeout(()=>{const i=$("xpQ");if(i&&!near)i.focus()},120)}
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
function xpItem(r,i){const c=ICAT[r.cat]||ICAT.autre,dup=DATA.ideas.some(x=>x.t.toLowerCase()===r.t.toLowerCase()),ns=nearStop(r.la,r.lo);
  return'<div class="xpi" id="xpi'+i+'">'+(r.img?'<img src="'+esc(r.img)+'" alt="" loading="lazy">':'<span class="xpe">'+c[0]+'</span>')+'<div><b>'+(XP.pin?(i+1)+'. ':'')+esc(r.t)+'</b>'+(XP.pin?'<span class="xpd">'+(r.nm<.1?"tout près":"à "+fmt(r.nm)+" MN")+' de ton point</span>':'')+'<span>'+esc([c[1],r.sub,ns&&!(r.sub||"").includes(ns.short)?"près de "+stopLbl(ns):""].filter(Boolean).join(" · "))+'</span>'+(r.note?'<p>'+esc(r.note)+'</p>':r.done?'<p class="xpno">Pas de description publiée.</p>':'')+
  '<small class="xpcr">'+(r.img?"Photo : "+esc(r.imgc||"Wikipédia / Wikimedia Commons")+(r.loin?" · vue du coin, pas ce lieu":r.autour?" · prise à proximité, pas forcément ce lieu":""):r.done?"Pas de photo libre par ici.":r.fail?"Photo pas reçue (banque d’images occupée ou réseau faible).":"Recherche d'une photo…")+'</small>'+
  '<div class="pa"><button class="btn sm" data-xi="'+i+'"'+(dup?' disabled':'')+'>'+(dup?"Déjà proposé":"💡 Proposer")+'</button><a class="btn s sm" href="'+esc(gmaps(r.t,r.la,r.lo))+'" target="_blank" rel="noopener">Google Maps ↗</a>'+(/^https?:\/\//.test(r.web||"")?'<a class="btn s sm" href="'+esc(r.web)+'" target="_blank" rel="noopener">Site ↗</a>':'')+(r.url?'<a class="btn s sm" href="'+esc(r.url)+'" target="_blank" rel="noopener">Wikipédia ↗</a>':'')+'</div></div></div>'}
function xpResults(){if(XP.busy)return'<p class="hint2">Recherche…</p>';if(XP.err&&!(XP.pin&&XP.res.length))return'<div class="note">'+esc(XP.err)+'</div>';
  if(XP.q&&!XP.res.length)return'<div class="empty">Rien trouvé pour « '+esc(XP.q)+' ». Essaie un autre mot, ou parcours par genre ci-dessous.</div>';
  if(XP.pin&&XP.res.length)return(XP.err?'<div class="note">'+esc(XP.err)+'</div>':'')+'<button type="button" class="btn s xpmap" data-xm>🗺️ Voir les '+XP.res.length+' lieux sur la carte</button><div class="xpl">'+XP.res.map(xpItem).join("")+'</div>';
  if(XP.pin&&XP.f&&!XP.res.length)return'<div class="empty">Rien de ce genre près de ton point. '+(XP.f==="libre"?"Vide le champ « Autre genre » et valide":"Retouche le genre")+' pour tout revoir.</div>';
  if(!XP.res.length)return XP.browse?'<div class="empty">Rien trouvé ici. Essaie un autre endroit.</div>':'';
  return'<div class="xpl">'+XP.res.map(xpItem).join("")+'</div>'}
function renderExplore(){const stops=STOPS.filter(s=>s.day!=="long").slice().sort((a,b)=>a.short.localeCompare(b.short,"fr"));
  let h='<div class="edh"><h2>Chercher des idées</h2><p>Tape un nom de resto, de plage ou de village : les suggestions arrivent en tapant, sur toute la zone de la croisière. Ou parcours par genre. « Proposer » l\'ajoute aux idées, et l\'équipage vote.</p></div><div class="edb">';
  h+='<form class="xpf" id="xpF" autocomplete="off"><input id="xpQ" name="q" value="'+esc(XP.q)+'" placeholder="Ex. taverne Kioni, plage Meganisi…" autocomplete="off" enterkeyhint="search"><div id="xpS"></div></form>';
  h+='<div id="xpR">'+(XP.q?xpResults():'')+'</div>';
  if(!XP.pin)h+='<button type="button" class="btn xppb" data-xp>📍 Chercher autour d’un point de la carte</button>';
  h+='<h3 class="sec">Parcourir par genre</h3><div class="tg2 xpcat">'+Object.keys(XCAT).map(k=>'<button type="button" class="'+((XP.pin?XP.f===k:XP.browse&&XP.cat===k&&!XP.q)?"on":"")+'" data-xc="'+k+'">'+XCAT[k][0]+'</button>').join("")+'</div>';
  const libre=XP.pin?XP.f==="libre":XP.cat==="libre"&&XP.browse&&!XP.q;
  h+='<form class="xpg" id="xpG" autocomplete="off"><input name="g" id="xpGQ" maxlength="40" value="'+(libre?esc(XP.lib):"")+'" placeholder="Autre genre : plongée, crêpes…" aria-label="Autre genre à chercher" enterkeyhint="search"'+(libre?' class="on"':'')+'><button class="btn s">Chercher</button></form>';
  h+='<div class="xpc"><label>Où<select id="xpNear"><option value="">Tout le parcours</option>'+(XP.pin?'<option value="__ici" selected>📍 Autour de ton point</option>':'')+'<option value="__pin">📍 Un point sur la carte</option>'+stops.map(s=>'<option value="'+s.id+'"'+(s.id===XP.near&&!XP.pin?" selected":"")+'>Autour de '+esc(s.short)+'</option>').join("")+'</select></label></div>';
  if(!XP.q)h+=xpResults();
  h+='<p class="hint2">Avis des visiteurs : bouton Google Maps. Données © contributeurs OpenStreetMap, textes et photos Wikipédia / Wikimedia Commons.</p><div class="acts"><button type="button" class="btn s" data-xx>Fermer</button></div></div>';
  $("shB").innerHTML=h;$("sheet").classList.add("on");$("scrim").classList.add("on");pinBar();if(!XP.busy)enrich()}
let xpLast=0,acT=0,acN=0;
function showSug(){const s=$("xpS");if(!s)return;s.innerHTML=XP.sug.length?'<ul class="xps">'+XP.sug.map((r,i)=>{const c=ICAT[r.cat]||ICAT.autre,ns=nearStop(r.la,r.lo);return'<li><button type="button" data-xs="'+i+'"><span>'+c[0]+'</span><b>'+esc(r.t)+'</b><small>'+esc([r.sub,ns&&!(r.sub||"").includes(ns.short)?"près de "+stopLbl(ns):""].filter(Boolean).join(" · "))+'</small></button></li>'}).join("")+'</ul>':''}
function onXpInput(v){clearTimeout(acT);v=v.trim();if(v.length<3){XP.sug=[];showSug();return}const n=++acN;
  acT=setTimeout(async()=>{try{const R=await photon(v);if(n!==acN)return;XP.sug=R.slice(0,8);showSug()}catch(e){console.warn("suggestions",e)}},350)}
/* ---------- autour d'un point posé sur la carte (ticket #34) ----------
   Rien n'est enregistré : le point et les lieux trouvés restent en mémoire tant que la recherche est
   ouverte. Mêmes sources libres que la recherche (Wikipédia, OpenStreetMap), une requête à la fois. */
const PIN_MAX=5,PIN_ERR="Il faut du réseau pour chercher autour de ton point. Le point reste sur la carte : réessaie dès que le réseau revient.";
/* sur téléphone les cartes du bas prennent la moitié de l'écran : on les replie pendant la recherche
   autour d'un point, et on les rouvre à la fin si c'est nous qui les avons repliées */
let pinMini=false;
function dockMini(on){S.mini=on;dock.classList.toggle("mini",on);$("gripT").textContent=on?"Photos":"Réduire";$("grip").setAttribute("aria-expanded",!on)}
function pinAt(la,lo){if(!desk()&&!S.mini){dockMini(true);pinMini=true}XP={...XP,pin:[la,lo],near:"",q:"",res:[],all:[],f:"",sug:[],browse:true,fit:true};S.touched=false;goV(centerOn(la,lo,5));runPin()}
function startPin(){startPlacing("Touche la carte à l'endroit à explorer",pinAt)}
/* depuis la carte : le bouton, ou un doigt tenu 0,6 s sans bouger (comme dans les applis de cartes).
   Jamais pour un visiteur. */
const pinOk=()=>!!TK&&!VIS;
$("pinB").onclick=()=>{if(S.placing)return;if(XP.pin)pinEnd();XP.err="";startPin()};
let holdT=0;
function holdEnd(){clearTimeout(holdT);holdT=0}
function holdStart(e){holdEnd();if(!pinOk()||S.placing||S.editing||ptrs.size!==1||e.pointerType==="mouse"||e.target.closest("[data-id],.xppin"))return;
  const x=e.clientX,y=e.clientY;
  holdT=setTimeout(()=>{if(ptrs.size!==1||moved>=7||!drag||S.placing)return;const r=svg.getBoundingClientRect(),k=S.vb.w/size()[0];
    drag=null;moved=99;if(navigator.vibrate)try{navigator.vibrate(30)}catch(_){}
    pinAt(+(LAT0-(S.vb.y+(y-r.top)*k)/60).toFixed(5),+((S.vb.x+(x-r.left)*k)/(60*COS)+LON0).toFixed(5))},600)}
svg.addEventListener("contextmenu",e=>e.preventDefault());
let pinN=0;
/* la liste n'est redessinée que si elle est encore à l'écran : sinon la fenêtre se rouvrirait seule */
const xpOpen=()=>!!$("xpF")&&$("sheet").classList.contains("on");
async function runPin(){const here=XP.pin,n=++pinN,fin=()=>n===pinN&&XP.pin===here;if(!here)return;
  XP.busy=true;XP.err="";if(xpOpen())renderExplore();pinBar();draw();
  let R=[],ok=0,gko=false;
  const take=async f=>{try{R=R.concat(await f());ok++}catch(e){console.warn("autour",e)}};
  if(navigator.onLine!==false){const[la,lo]=here,box=(lo-0.065)+","+(la+0.05)+","+(lo+0.065)+","+(la-0.05);
    await take(()=>wikiNear(la,lo,"fr"));
    const g=XP.f&&!PIN_G[XP.f]?XP.f:"";
    for(const q of["restaurant","beach","bar"].concat(g?[genreQ(g)]:[])){const wait=Math.max(0,1100-(Date.now()-xpLast));if(wait)await new Promise(r=>setTimeout(r,wait));if(!fin())return;xpLast=Date.now();
      if(g&&q===genreQ(g))try{R=(await nomi(q,box)).map(x=>({...x,g})).concat(R);ok++}catch(e){gko=true;console.warn("autour",e)}else await take(()=>nomi(q,box))}}
  if(!fin())return;
  if(ok)XP.all=sortByDist(R,here,PIN_MAX);pinFilter();XP.busy=false;if(!ok)XP.err=PIN_ERR;else if(gko)XP.err="Ce genre n’a pas pu être cherché (réseau faible ou service occupé). Réessaie.";
  if(xpOpen())renderExplore();pinBar();
  /* premier résultat : on cadre le point et les lieux, sauf si la carte a été bougée entre-temps */
  if(XP.fit){XP.fit=false;if(!xpOpen()){if(!S.touched&&XP.res.length)goV(pinFit([here,...XP.res.map(r=>[r.la,r.lo])]));toast(XP.err||"Fais glisser l'épingle pour la déplacer",5000)}}
  draw()}
/* glisser l'épingle : les distances suivent le doigt, la recherche repart quand on la lâche */
function pinScreen(){const q=P(XP.pin[0],XP.pin[1]),r=svg.getBoundingClientRect(),k=S.vb.w/size()[0];return[r.left+(q[0]-S.vb.x)/k,r.top+(q[1]-S.vb.y)/k]}
function pinDrag(cx,cy){const r=svg.getBoundingClientRect(),k=S.vb.w/size()[0],x=S.vb.x+(cx-r.left)*k,y=S.vb.y+(cy-r.top)*k;
  XP.pin=[+(LAT0-y/60).toFixed(5),+(x/(60*COS)+LON0).toFixed(5)];XP.dragged=true;XP.fit=false;(XP.all||[]).forEach(o=>o.nm=distNm(XP.pin,[o.la,o.lo]));draw()}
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
const PIN_G={resto:["resto"],bar:["bar"],plage:["plage","mouillage"],voir:["visite","rando"]};
function pinFilter(){XP.res=(XP.all||[]).filter(r=>!XP.f||(PIN_G[XP.f]?PIN_G[XP.f].includes(r.cat):r.g===XP.f)).slice(0,30)}
/* bandeau sur la carte : il permet de rouvrir la liste après l'avoir fermée pour regarder la carte */
function pinBar(){const b=$("xpB");$("pinB").hidden=!!XP.pin||!pinOk();b.classList.toggle("on",!!XP.pin&&!S.placing);if(XP.pin)$("xpBT").textContent="📍 "+(XP.busy?"Recherche…":XP.err?"Il faut du réseau":XP.res.length+" lieu"+(XP.res.length>1?"x":"")+" autour")}
function pinMap(){closeSheet();if(XP.pin){S.touched=false;goV(pinFit([XP.pin,...XP.res.map(r=>[r.la,r.lo])]))}draw()}
function pinEnd(){if(pinMini){pinMini=false;if(S.mini)dockMini(false)}pinN++;XP.pin=null;XP.res=[];XP.busy=false;pinBar();draw()}
$("xpBL").onclick=()=>{if($("xpBL")&&XP.pin){renderExplore();if(XP.err&&navigator.onLine!==false)runPin()}};
$("xpBX").onclick=pinEnd;
/* repères du point et des lieux trouvés (numéros de la liste), ajoutés à la carte par draw() */
function xpMk(toS){if(!XP||!XP.pin||S.placing)return"";const p=toS(XP.pin[0],XP.pin[1]);
  const pris=[],dist=XP.res.map(r=>{const q=toS(r.la,r.lo),y=[q[1]+21,q[1]-21].find(y=>!pris.some(b=>Math.abs(b[0]-q[0])<54&&Math.abs(b[1]-y)<21));if(y===undefined)return"";pris.push([q[0],y]);
    return'<g class="xpkm">'+pillSvg(q[0],y,fmt(r.nm)+" MN","#0a3b58")+'</g>'});
  return XP.res.map((r,i)=>{const q=toS(r.la,r.lo);return'<g class="mk" data-id="xp:'+i+'" tabindex="0" role="button" aria-label="'+esc(r.t)+'"><circle class="hc" cx="'+q[0]+'" cy="'+q[1]+'" r="18"/><circle cx="'+q[0]+'" cy="'+q[1]+'" r="10" style="fill:'+PINK+';stroke:#fff;stroke-width:2"/><text x="'+q[0]+'" y="'+(q[1]+.5)+'" font-size="11" font-weight="900" text-anchor="middle" dominant-baseline="central" stroke-width="0" style="fill:#fff">'+(i+1)+'</text></g>'}).reverse().join("")+dist.join("")+
    /* la pointe marque le lieu exact ; zone de saisie large pour le doigt */
    '<g class="xppin" style="cursor:grab;pointer-events:all" aria-label="Ton épingle, à faire glisser"><circle cx="'+p[0]+'" cy="'+(p[1]-28)+'" r="19" style="fill:transparent"/><path d="M'+p[0]+' '+p[1]+'c-5 -11 -15 -16 -15 -28a15 15 0 1 1 30 0c0 12 -10 17 -15 28z" style="fill:#e5322d;stroke:#fff;stroke-width:2.5"/><circle cx="'+p[0]+'" cy="'+(p[1]-28)+'" r="5.5" style="fill:#fff"/></g>'}
{const _t=tapId;tapId=function(id){if(id.indexOf("xp:")!==0)return _t(id);renderExplore();const el=$("xpi"+id.slice(3));if(el)el.scrollIntoView({block:"center"})}}
async function runExplore(){const o=BY[XP.near];if(XP.pin)pinEnd();const n=++pinN;XP.busy=true;XP.err="";XP.sug=[];renderExplore();
  const wait=Math.max(0,1100-(Date.now()-xpLast));if(wait)await new Promise(r=>setTimeout(r,wait));xpLast=Date.now();
  try{let R;const d=0.05,box=o?(o.lo-d)+","+(o.la+d)+","+(o.lo+d)+","+(o.la-d):BOX;
    if(XP.q){try{R=await photon(XP.q)}catch(_){R=[]}if(!R.length)R=await nomi(XP.q,BOX)}
    else if(XP.cat==="voir"){const pts=o?[o]:STOPS.filter(s=>s.day!=="long"&&["nuit","port","base"].includes(s.type));R=[];
      for(const s of pts.slice(0,o?1:8)){const add=await wikiNear(s.la,s.lo,"fr");add.forEach(x=>{if(!R.some(y=>y.t===x.t))R.push(x)})}
      if(o&&R.length<4)R=R.concat((await wikiNear(o.la,o.lo,"en")).filter(x=>!R.some(y=>Math.abs(y.la-x.la)<1e-3&&Math.abs(y.lo-x.lo)<1e-3)))}
    else{R=await nomi(genreQ(XP.cat),box);if(XP.cat==="bar"){await new Promise(r=>setTimeout(r,1100));R=R.concat(await nomi("cafe",box))}
      if(!o)R=R.filter(x=>nearStop(x.la,x.lo))}
    if(o)R.sort((a,b)=>hav([o.la,o.lo],[a.la,a.lo])-hav([o.la,o.lo],[b.la,b.lo]));
    if(n!==pinN)return;XP.res=R.slice(0,30)}catch(e){if(n!==pinN)return;console.warn("recherche",e);XP.err="Recherche impossible pour l'instant. Il faut du réseau."}
  XP.busy=false;if(xpOpen())renderExplore()}
async function pickExplore(r){let x={...r};if(r.wp&&(!r.img||!r.note)){const w=await wikiSum(r.wp);if(w)x={...x,note:x.note||w.note,img:x.img||w.img,url:x.url||w.url}}
  const ns=nearStop(x.la,x.lo),near=ns?ns.id:"";
  needMe(()=>ideaForm({t:x.t.slice(0,70),cat:x.cat,note:(x.note||"").slice(0,400),url:x.url||x.web||gmaps(x.t,x.la,x.lo),img:/^https:\/\//.test(x.img||"")?x.img:"",imgc:x.img?((x.imgc||"Wikipédia / Wikimedia Commons")+(x.loin?" (vue du coin)":x.autour?" (prise à proximité)":"")).slice(0,160):"",near,la:+x.la.toFixed(5),lo:+x.lo.toFixed(5)}))}
$("shB").addEventListener("click",e=>{const t=e.target.closest("[data-xc],[data-xi],[data-xx],[data-xs],[data-xm],[data-xp]");if(!t||!$("xpF"))return;e.stopImmediatePropagation();
  if(t.dataset.xm!=null){pinMap();return}
  if(t.dataset.xs!=null){const r=XP.sug[+t.dataset.xs];XP.sug=[];if(r)pickExplore(r)}
  else if(t.dataset.xp!=null){startPin()}
  else if(t.dataset.xc&&XP.pin){XP.f=XP.f===t.dataset.xc?"":t.dataset.xc;if(XP.f&&!PIN_G[XP.f])runPin();else{pinFilter();renderExplore();draw()}}
  else if(t.dataset.xc){XP.cat=t.dataset.xc;XP.q="";XP.browse=true;runExplore()}else if(t.dataset.xi!=null){pickExplore(XP.res[+t.dataset.xi])}else closeSheet()},true);
/* genre saisi à la main */
$("shB").addEventListener("submit",e=>{if(e.target.id!=="xpG")return;e.preventDefault();e.stopImmediatePropagation();
  const v=String(new FormData(e.target).get("g")||"").trim().slice(0,40);if(!v){if(XP.pin&&XP.f){XP.f="";pinFilter();renderExplore();draw()}return}XP.lib=v;XP.q="";
  if(XP.pin){XP.f="libre";runPin()}else{XP.cat="libre";XP.browse=true;runExplore()}},true);
$("shB").addEventListener("submit",e=>{if(e.target.id!=="xpF")return;e.preventDefault();e.stopImmediatePropagation();XP.q=String(new FormData(e.target).get("q")||"").trim();runExplore()},true);
$("shB").addEventListener("change",e=>{if(e.target.id==="xpNear"){const v=e.target.value;if(v==="__pin"){startPin();return}if(v==="__ici")return;XP.near=v;XP.q="";XP.browse=true;runExplore()}});
$("shB").addEventListener("input",e=>{if(e.target.id==="xpQ")onXpInput(e.target.value)});
{const _ti=tIdeas;tIdeas=function(){return _ti().replace('<div class="pa" style="margin:0 0 14px">','<div class="pa" style="margin:0 0 14px"><button class="btn" data-a2="explore">🔎 Chercher des idées</button>')}}
{const _if=ideaForm;ideaForm=function(d){_if(d);const f=$("ideaF");if(f&&!d.id)f.insertAdjacentHTML("afterbegin",'<button type="button" class="btn s" data-a3="explore">🔎 Chercher un lieu (OpenStreetMap, Wikipédia)</button>')}}
$("shB").addEventListener("click",e=>{const t=e.target.closest("[data-a3]");if(!t)return;e.stopImmediatePropagation();openExplore("")},true);
{const _ih=ideasHere;ideasHere=function(o){const h=_ih(o);return h?h.replace('<h3 class="sec">Idées de l\'équipage ici</h3>','<h3 class="sec">Idées de l\'équipage ici</h3><div class="pa" style="margin:0 0 8px"><button class="btn s sm" data-a3n="'+o.id+'">🔎 Chercher des idées autour</button></div>'):h}}
$("shB").addEventListener("click",e=>{const t=e.target.closest("[data-a3n]");if(!t)return;e.stopImmediatePropagation();needMe(()=>openExplore(t.dataset.a3n))},true);
if(TK&&!VIS)setTimeout(showNews,0);

/* ---------- photo d'une idée : Wikimedia Commons autour du lieu, ou la sienne ---------- */
function phPrev(img,c){return img&&okImg(img)?'<div class="php"><img src="'+esc(img)+'" alt=""><span>'+esc(c||"")+'</span></div>':'<p class="hint2" style="margin:0">Pas encore de photo.</p>'}
function setPh(img,c){const f=$("ideaF");if(!f)return;f.elements.img.value=img||"";f.elements.imgc.value=c||"";$("phPrev").innerHTML=phPrev(img,c);$("phPick").innerHTML=""}
const strip=h=>String(h||"").replace(/<[^>]*>/g,"").replace(/\s+/g," ").trim();
let PHL=[];
/* Wikimedia signale ses erreurs dans une réponse 200 : on réessaie deux fois, puis on le dit.
   Les réponses réussies sont gardées le temps de la visite (les restos d'un village partagent la même). */
const WM=new Map();
async function wmJson(u){if(WM.has(u))return WM.get(u);
  for(let essai=0;;essai++){const res=await fetch(u);if(!res.ok&&res.status!==429&&res.status!==503)throw new Error("Wikimedia "+res.status);const j=res.ok?await res.json():{error:{code:res.status}};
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
function heifLib(){return HEIF||(HEIF=new Promise((ok,ko)=>{const s=document.createElement("script");s.src="vendor/libheif-bundle.js";
  s.onload=()=>{Promise.resolve(typeof window.libheif==="function"?window.libheif():window.libheif).then(ok,ko)};s.onerror=()=>{HEIF=null;s.remove();ko(new Error("décodeur HEIF indisponible"))};document.head.appendChild(s)}))}
async function heifCanvas(buf){const lib=await heifLib(),img=new lib.HeifDecoder().decode(new Uint8Array(buf))[0];if(!img)throw new Error("HEIF illisible");
  const c=document.createElement("canvas");c.width=img.get_width();c.height=img.get_height();const x=c.getContext("2d"),d=x.createImageData(c.width,c.height);
  await new Promise((ok,ko)=>img.display(d,r=>r?ok():ko(new Error("HEIF illisible"))));x.putImageData(d,0,0);return c}
const loadImg=file=>new Promise((ok,ko)=>{const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{URL.revokeObjectURL(u);ok(im)};im.onerror=()=>{URL.revokeObjectURL(u);ko(new Error("image"))};im.src=u});
function toJpeg(src){let w=src.naturalWidth||src.width,h=src.naturalHeight||src.height;const k=Math.min(1,900/Math.max(w,h));w=Math.round(w*k);h=Math.round(h*k);
  const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d").drawImage(src,0,0,w,h);let q=.72,out=c.toDataURL("image/jpeg",q);while(out.length>240000&&q>.35){q-=.1;out=c.toDataURL("image/jpeg",q)}return out}
async function shrink(file){let src;
  try{src=await loadImg(file)}catch(err){const buf=await file.arrayBuffer();if(!isHeif(buf))throw err;src=await heifCanvas(buf)}
  return toJpeg(src)}
const PHERR="Impossible de lire cette photo. Essaie-en une autre, ou une capture d'écran de la photo.";
$("shB").addEventListener("click",e=>{const t=e.target.closest("[data-ph],[data-phi]");if(!t||!$("ideaF"))return;e.preventDefault();e.stopImmediatePropagation();
  if(t.dataset.phi!=null){const x=PHL[+t.dataset.phi];if(x)setPh(x.img,x.c)}else if(t.dataset.ph==="near")pickNear();else if(t.dataset.ph==="none")setPh("","")},true);
$("shB").addEventListener("change",async e=>{if(e.target.id!=="phFile"||!e.target.files[0])return;
  const f=$("ideaF"),file=e.target.files[0],go=f.querySelector(".acts .btn:not(.s)");e.target.value="";go.disabled=true;
  $("phPrev").innerHTML='<p class="hint2 phwait" style="margin:0">⏳ Préparation de la photo…</p>';
  try{const d=await shrink(file);setPh(d,ME?mName(ME):"l'équipage")}
  catch(err){console.warn(err);if(f.isConnected)$("phPrev").innerHTML=phPrev(f.elements.img.value,f.elements.imgc.value)+'<p class="pherr" role="alert">'+PHERR+'</p>'}
  go.disabled=false});
/* ---------- filtres de la légende : voir tous les mouillages, ports, randos, restos, idées ---------- */
const FLT={nuit:"Mouillages de nuit",port:"Ports",bain:"Bains & pauses",base:"Base de Ligia",act:"Randos & visites",resto:"Restos & bars",idea:"Idées de l'équipage"};
S.flt=null;
function fltStops(){return["nuit","port","bain","base"].includes(S.flt)?STOPS.filter(s=>s.type===S.flt):[]}
function fltPoi(o){return S.flt==="act"?["rando","visite","vue"].includes(o.type):S.flt==="resto"?o.type==="resto":false}
/* ids ajoutés au programme depuis une proposition ou une idée : ils font partie de la semaine, donc on
   les montre aussi sur la vue « 7 j » (sinon une activité n'apparaît que dans sa journée) */
function validated(){return new Set(allIdeas().map(i=>i.prog).filter(id=>id&&BY[id]))}
/* place les activités validées parmi les escales de la semaine : après la dernière escale de leur journée */
function withValidated(ids){const out=ids.slice(),V=validated();DAYS.forEach(d=>{const seq=seqOf(S.long?eff(d):d),add=seq.filter(x=>V.has(x)&&!out.includes(x)&&(BY[x].day!=="long"||S.long));if(!add.length)return;
  let at=-1;seq.forEach(x=>{at=Math.max(at,out.lastIndexOf(x))});out.splice(at<0?out.length:at+1,0,...add)});return out}
function fltPts(){if(S.flt==="idea")return DATA.ideas.filter(i=>i.la!=null&&!ideaInProg(i,PROG)).map(i=>[i.la,i.lo]);return fltStops().concat(POIS.filter(fltPoi)).map(o=>[o.la,o.lo])}
function setFlt(f){S.flt=S.flt===f?null:f;S.sel=null;
  document.querySelectorAll("#legend [data-flt]").forEach(d=>d.classList.toggle("on",d.dataset.flt===S.flt));
  const b=$("fltB");b.hidden=!S.flt;if(S.flt)b.innerHTML='Filtre : '+esc(FLT[S.flt])+' <span aria-hidden="true">✕</span>';
  const pts=S.flt?fltPts():[];if(S.flt&&!pts.length)toast("Rien de ce type pour l'instant");
  if(pts.length){S.touched=true;goV(fitPts(pts.length>1?pts:[pts[0],[pts[0][0]+.02,pts[0][1]+.02]],.75))}else if(!S.flt){S.touched=false;goV(curView())}else draw();
  if(S.flt){$("legend").classList.remove("on");$("legB").setAttribute("aria-expanded",false)}}
{const L=$("legend"),rows=[...L.children],keys=["nuit","port","bain","base","act",null,"idea",null];
  rows.forEach((d,i)=>{const k=keys[i];if(!k)return;d.dataset.flt=k;d.setAttribute("role","button");d.tabIndex=0});
  const r=document.createElement("div");r.dataset.flt="resto";r.setAttribute("role","button");r.tabIndex=0;
  r.innerHTML='<svg viewBox="0 0 26 26"><rect x="6" y="6" width="14" height="14" rx="3" transform="rotate(45 13 13)" style="fill:'+OCH+';stroke:#fff;stroke-width:2"/></svg><span>Resto ou bar au programme</span>';
  if(rows[4])rows[4].after(r);
  L.insertAdjacentHTML("afterbegin",'<p class="lgh">Touche une ligne pour ne voir que ce type sur toute la semaine.</p>');
  L.addEventListener("click",e=>{const d=e.target.closest("[data-flt]");if(d)setFlt(d.dataset.flt)});
  L.addEventListener("keydown",e=>{const d=e.target.closest("[data-flt]");if(d&&(e.key==="Enter"||e.key===" ")){e.preventDefault();setFlt(d.dataset.flt)}});
  $("legB").insertAdjacentHTML("afterend",'<button id="fltB" class="fltb" hidden></button>');$("fltB").onclick=()=>setFlt(S.flt)}
/* ---------- barre des jours : toute la semaine d'un coup d'œil, largeur selon les milles ---------- */
$("top").insertAdjacentHTML("beforeend",'<nav id="dayBar" aria-label="Jours, largeur selon les milles à faire"></nav>');
{const _p=pills;pills=function(){
  const cur=S.top?"top":S.day;
  $("pills").innerHTML=[{id:"",l:"Semaine",c:"#14a8bd"},{id:"top",l:"★",c:"#d99a00",t:"Incontournables",x:"tpill"}].map(it=>'<button class="pill'+(it.x?" "+it.x:"")+((cur||"")===it.id?" on":"")+'" data-d="'+it.id+'" style="--c:'+it.c+'"'+(it.t?' aria-label="'+it.t+'"':'')+'><i></i>'+esc(it.l)+(it.t?'&nbsp;<span class="pm">Top</span><span class="plt">'+it.t+'</span>':'')+'</button>').join("");
  const L=DAYS.map(d0=>{const d=eff(d0),mn=dayLen(d);return{id:d.id,d:d.d,c:dayCol(d),mn,lg:!!d.lg}});
  $("dayBar").innerHTML=L.map(x=>'<button class="dseg'+(cur===x.id?" on":"")+'" data-d="'+x.id+'" style="--c:'+x.c+';flex-grow:'+x.mn.toFixed(1)+'" aria-pressed="'+(cur===x.id)+'" aria-label="'+esc(x.d+(x.mn?", "+fmt(x.mn)+" milles":", à terre"))+'"><b>'+esc(x.d.slice(0,2))+'</b><small>'+(x.mn?fmt(x.mn):"⚓")+'</small></button>').join("");
  $("dayBar").insertAdjacentHTML("afterbegin",'<button class="dseg dall'+(!cur?" on":"")+'" data-d="" style="--c:#14a8bd" aria-label="Toute la semaine"><b>7 j</b><small>tout</small></button>');
  $("dayBar").insertAdjacentHTML("beforeend",'<button class="dseg dtop'+(cur==="top"?" on":"")+'" data-d="top" style="--c:#d99a00" aria-label="Les incontournables"><b>★</b><small>top</small></button>')}}
$("dayBar").addEventListener("click",e=>{const b=e.target.closest(".dseg");if(!b)return;const d=b.dataset.d,cur=S.top?"top":S.day;setDay(!d||cur===d?null:d)});
/* ---------- première ouverture : on demande à chacun de s'ajouter à l'équipage ---------- */
/* Une fiche ou les infos (urgences comprises) sont à l'écran : la fenêtre ne doit pas les
   recouvrir, on repassera quand la personne aura fini. */
const reading=()=>["sheet","infoP"].some(i=>$(i).classList.contains("on"));
let askedMe=false,amT=0;
/* Première ouverture : si l'appareil n'est pas encore dans l'équipage, on propose de s'y ajouter une fois la liste reçue (1,8 s), une seule fois par ouverture. */
function schedAskMe(){if(askedMe||VIS||!TK)return;clearTimeout(amT);amT=setTimeout(()=>{if(askedMe)return;
  if(reading()){schedAskMe();return}
  if(ME&&DATA.crew.some(m=>m.id===ME))return;
  if($("whoM").classList.contains("on")||S.editing)return;askedMe=true;if(window.DBG)DBG.log("demande du prénom");openWho()},1800)}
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
    if(GPS.first){GPS.first=false;const i=gpsInfo(GPS.pos,activeStops(),S.sel);if(!i.far){S.touched=true;goV(fitPts([[GPS.pos.la,GPS.pos.lo],[BY[i.id].la,BY[i.id].lo]],2));return}}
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
const crewIds=()=>DATA.crew.map(m=>m.id);
/* bloc de la fiche : bouton et prénoms. Rien pour un visiteur ni sans voyage. */
/* Un seul bloc de vote partout : 👍 et 👎 côte à côte, avec leurs compteurs. Toucher l'un remplace
   l'autre, le retoucher annule. short : version sans les mots, pour les cartes et les listes. */
function voteHtml(n,m,up,down,aUp,aDown,short){const b=(on,cls,ico,word,count,attr)=>'<button type="button" class="vt '+cls+(on?" on":"")+'" '+attr+' aria-pressed="'+!!on+'" aria-label="'+word+(count?" : "+count:"")+'">'+ico+(short?" "+(count||""):" "+word+(count?" · "+count:""))+'</button>';
  return'<div class="votes'+(short?" sm":"")+'">'+b(up,"up","👍","Ça me tente",n,aUp)+b(down,"dn","👎","Pas pour moi",m,aDown)+'</div>'}
/* escales et activités : les votes sont dans envies (s = pour, r = contre) */
function stopVotes(id,short){const ids=crewIds(),who=envyWho(DATA.envies,id,ids),no=outWho(DATA.envies,id,ids);
  return voteHtml(who.length,no.length,!!ME&&who.includes(ME),!!ME&&no.includes(ME),'data-vote="s" data-id="'+esc(id)+'"','data-vote="r" data-id="'+esc(id)+'"',short)}
function envyBlock(o){if(!TK||VIS)return"";const ids=crewIds(),who=envyWho(DATA.envies,o.id,ids),no=outWho(DATA.envies,o.id,ids);
  return'<div class="envy" id="envyB">'+stopVotes(o.id)+(who.length?'<span>👍 '+esc(who.map(mName).join(", "))+'</span>':'')+(no.length?'<span>👎 '+esc(no.map(mName).join(", "))+'</span>':'')+outRow(o)+'</div>'}
/* les mêmes boutons sur les cartes du programme */
function envyTag(id){if(!TK||VIS)return"";return'<div class="envyT">'+stopVotes(id,true)+'</div>'}
/* 👍 (champ s) et 👎 (champ r) s'excluent : cocher l'un décoche l'autre */
function toggleEnvy(id,field="s"){needMe(()=>{const d=DATA.envies.find(x=>x.id===ME)||{},s=d.s||[],r=d.r||[],cur=field==="s"?s:r,on=!cur.includes(id),other=field==="s"?r:s;
  const v={[field]:on?cur.concat(id):cur.filter(x=>x!==id)};if(on)v[field==="s"?"r":"s"]=other.filter(x=>x!==id);ST.set("envies",ME,v,true)})}
/* on ne redessine que ce qui montre les 👍, pour ne pas faire sauter la fiche ou la liste */
function envyRefresh(){if(S.vb)draw();const b=$("envyB");if(b&&S.sheetId&&BY[S.sheetId])b.outerHTML=envyBlock(BY[S.sheetId]);
  [...cardsEl.children].forEach((el,i)=>{const it=S.list[i];if(!it||it.k!=="st")return;const t=el.querySelector(".envyT");if(t)t.remove();const im=el.querySelector(".im");if(im)im.insertAdjacentHTML("beforeend",envyTag(it.id))})}
$("shB").addEventListener("click",e=>{const b=e.target.closest("[data-vote],[data-rm],[data-cok]");if(!b)return;
  if(b.dataset.vote)toggleEnvy(b.dataset.id,b.dataset.vote);else if(b.dataset.rm)removeStop(b.dataset.rm);else toggleCheck(b.dataset.cok,b.dataset.k)});
/* sur une carte, voter ne doit pas ouvrir la fiche : on intercepte avant l'écouteur des cartes */
cardsEl.addEventListener("click",e=>{const b=e.target.closest("[data-vote]");if(!b)return;e.stopImmediatePropagation();toggleEnvy(b.dataset.id,b.dataset.vote)},true);

/* ---------- escales proposées, retenues, écartées (v1.20) ----------
   Une proposition est une idée qui porte un type d'escale (champ stop). L'équipage vote, le skipper
   retient : l'escale entre alors dans prog et days, que les règles Firestore réservent au skipper.
   Retirer une escale l'enlève des journées sans rien effacer : on peut la remettre. */
const STOPL={nuit:"Nuit au mouillage",port:"Port, 2 à 3 h",bain:"Bain & pause"};
const COKL={fond:"Fond et tenue de l'ancre",vent:"Abri du vent",prof:"Profondeur (1,21 m de tirant d'eau)",large:"Place pour 6,79 m de large"};
const isProp=i=>!!i.stop&&!ideaInProg(i,PROG)&&i.la!=null;
const nopeN=i=>Object.keys(i.nons||{}).filter(k=>i.nons[k]).length;
/* Ce que changerait une modif du programme, sans rien enregistrer : on l'applique, on lit, on revient. */
function tryProg(prog,days){const P0=PROG,D0=DAYO;PROG={...PROG};DAYO={...DAYO};
  for(const id in prog)PROG[id]={...PROG[id],...prog[id]};for(const id in days)DAYO[id]={...DAYO[id],...days[id]};
  applyProg();const r=Object.fromEntries(DAYS.map(d=>[d.id,{miles:dayLen(d),alerts:d.alerts}]));PROG=P0;DAYO=D0;applyProg();return r}
/* Où mettre une escale dans la journée day. type "nuit" : à la fin, et l'ancienne nuit devient un
   bain (old="bain") ou sort de la journée (old="rm"). Sinon : là où le détour est le plus court,
   sans jamais passer après l'endroit où l'on dort. */
function planStop(id,o,day,old){const d=DAY[day],prog={},i=DAYS.indexOf(d);let seq=seqOf(d).filter(x=>x!==id);
  const night=d.night&&BY[d.night]&&seq.includes(d.night)?d.night:null;
  if(o.type==="nuit"){if(night&&BY[night].type==="nuit"){prog[id]={rep:night};if(old==="rm")seq=seq.filter(x=>x!==night);else prog[night]={type:"bain"}}
    seq=seq.concat(id)}
  else{const navs=seq.filter(x=>NAV_T.includes(BY[x].type)),p=DAYS[i-1],start=p&&BY[p.night]?[BY[p.night].la,BY[p.night].lo]:null;
    const at=bestInsert(start,navs.map(x=>[BY[x].la,BY[x].lo]),[o.la,o.lo],night?navs.indexOf(night):navs.length);
    if(at<navs.length)seq.splice(seq.indexOf(navs[at]),0,id);else seq.push(id)}
  return{prog,days:{[day]:{seq}}}}
let RET=null;
function newStopOf(i){return{type:i.stop,name:i.t,short:i.t.length>22?i.t.slice(0,21)+"…":i.t,pitch:i.note?i.note.split(/[.!?]/)[0]:"",desc:i.note||"",la:i.la,lo:i.lo,when:"",tip:i.url?"Lien : "+i.url:"",prop:1,cok:[]}}
function retainPanel(i){if(!RET||RET.idea!==i.id)RET={idea:i.id,id:"u"+rid(8),day:i.day||(i.near&&PDAYS.includes(dayOf(i.near))?dayOf(i.near):"dim"),old:"bain"};
  return'<div class="ret" id="retB">'+retainBody(i)+'</div>'}
function retainBody(i){const d=DAY[RET.day],night=d.night&&BY[d.night],o=newStopOf(i);
  const before=dayLen(d),stops=planStop(RET.id,o,RET.day,RET.old),after=tryProg({...stops.prog,[RET.id]:o},stops.days)[RET.day];
  return'<h3>Retenir cette escale</h3><label>Journée<select id="retDay">'+PDAYS.map(k=>'<option value="'+k+'"'+(k===RET.day?" selected":"")+'>'+esc(DAY[k].D)+'</option>').join("")+'</select></label>'+
    (o.type==="nuit"&&night&&night.type==="nuit"?'<label>La nuit prévue à '+esc(night.short)+'<select id="retOld"><option value="bain"'+(RET.old==="bain"?" selected":"")+'>Devient une pause bain</option><option value="rm"'+(RET.old==="rm"?" selected":"")+'>Sort de la journée</option></select></label>':'')+
    '<p class="retm">'+fmt(before)+' MN → <b>'+fmt(after.miles)+' MN</b> ce jour-là</p>'+after.alerts.map(a=>'<p class="alr">⚠ '+esc(a)+'</p>').join("")+
    '<button class="btn" data-a="retain" data-id="'+i.id+'">✓ Retenir au programme</button>'}
$("shB").addEventListener("change",e=>{const t=e.target;if(!RET||(t.id!=="retDay"&&t.id!=="retOld"))return;if(t.id==="retDay")RET.day=t.value;else RET.old=t.value;
  const i=DATA.ideas.find(x=>x.id===RET.idea);if(i)$("retB").innerHTML=retainBody(i)});
function retainIdea(iid){const i=DATA.ideas.find(x=>x.id===iid);if(!i||!ISSK||!RET||RET.idea!==iid)return;
  const{id,day,old}=RET,o={...newStopOf(i),day},plan=planStop(id,o,day,old);
  if(window.DBG)DBG.log("escale retenue au programme","type:"+o.type,"jour:"+day);
  ST.set("prog",id,o,true);for(const k in plan.prog)ST.set("prog",k,plan.prog[k],true);
  ST.set("days",day,plan.days[day],true);keepLinked(iid);ST.upd("ideas",iid,{prog:id});RET=null;closeSheet();toast("Escale ajoutée au programme");
  setTimeout(()=>{if(BY[id])openSheet(id)},150)}
function removeStop(id){const o=BY[id],ds=DAYS.filter(d=>seqOf(d).includes(id));if(!o||!ISSK||!ds.length)return;
  if(!confirm("Retirer « "+o.name+" » du programme ? Tu pourras la remettre."))return;
  const{d:jour,lost}=nightFix(id);
  Object.keys(PROG).filter(x=>x!==id&&PROG[x].rep===id).forEach(x=>ST.set("prog",x,{rep:(PROG[id]&&PROG[id].rep)||""},true));
  ds.forEach(d=>{const seq=seqOf(d).filter(x=>x!==id);ST.set("days",d.id,{seq:jour&&d.id===jour.id?putBack(d,seq,lost):seq},true)});
  if(jour&&lost.length&&!ds.includes(jour))ST.set("days",jour.id,{seq:putBack(jour,seqOf(jour),lost)},true);
  closeSheet();toast("Escale écartée : elle est dans « Écartés » (onglet Idées)")}
function restoreStop(id){const o=BY[id];if(!o||!ISSK)return;
  /* escale d'origine : sa journée et sa place d'origine ; sinon au plus court */
  const home=DAYS0.find(x=>PDAYS.includes(x.id)&&(x.seq||x.stops).includes(id)),day=PDAYS.includes(o.day)?o.day:home?home.id:"dim",d=DAY[day];let seq=seqOf(d).slice();
  /* la nuit de CETTE journée : d.night peut être celle de la veille (journée vidée) ou l'escale elle-même */
  let night=seq.slice().reverse().find(x=>x!==id&&BY[x]&&BY[x].type==="nuit")||null;
  if(o.type==="nuit"&&night&&o.rep===night){ST.set("prog",night,{type:"bain"},true);night=null}
  const asNight=o.type==="nuit"&&!night;
  const was=home&&home.id===day&&restoreSeq(seq,id,home.seq||home.stops,x=>!!BY[x]&&NAV_T.includes(BY[x].type),night,asNight);
  if(was)seq=was;else if(asNight)seq.push(id);
  else seq=planStop(id,{...o,type:"bain"},day).days[day].seq;
  if(o.type==="nuit"&&night)ST.set("prog",id,{type:"bain"},true); /* une seule nuit par jour */
  ST.set("days",day,{seq},true);toast("Escale remise au programme ("+d.d+")")}
/* Tout ce qui a été écarté, dans une liste repliée, sans votes : idées supprimées, escales retirées
   du programme, spots supprimés. Une fiche née d'une proposition n'y est pas : l'idée la représente. */
let OUTOPEN=false;
function deletedSpots(){const linked=new Set(allIdeas().map(i=>i.prog).filter(Boolean));
  return Object.keys(PROG).filter(id=>PROG[id]._del&&!PROG[id].prop&&!linked.has(id)).map(id=>({...[...STOPS0,...POIS0].find(o=>o.id===id),...PROG[id],id})).filter(o=>o.type&&o.name)}
function outList(){if(VIS)return"";const I=DATA.ideasOut,L=STOPS.filter(o=>o.out),D=deletedSpots(),n=I.length+L.length+D.length;if(!n)return"";
  const li=(txt,sub,attr,btn)=>'<li><div class="tx"'+attr+'><b>'+esc(txt)+'</b><span>'+esc(sub)+'</span></div>'+btn+'</li>',back=(a,id)=>'<button class="btn s sm" data-a="'+a+'" data-id="'+id+'">Remettre</button>';
  const bloc=(titre,rows)=>rows.length?'<h4>'+titre+'</h4><ul class="lst">'+rows.join("")+'</ul>':'';
  return'<details class="outd" id="outD"'+(OUTOPEN?" open":"")+'><summary>Écartés ('+n+')</summary>'+
    bloc("Idées",I.map(i=>li((ICAT[i.cat]||ICAT.autre)[0]+" "+i.t,i.by?"proposée par "+mName(i.by):"Idée","",ISSK||(ME&&i.by===ME)?back("restoreIdea",i.id):"")))+
    bloc("Escales écartées",L.map(o=>li(o.name,TY[o.type].l,' data-a="showStop" data-id="'+o.id+'"',ISSK?back("restore",o.id):"")))+
    bloc("Spots supprimés",D.map(o=>li(o.name,(TY[o.type]||{}).l||"","",ISSK?back("restoreSpot",o.id):"")))+'</details>'}
$("crewP").addEventListener("toggle",e=>{if(e.target.id==="outD")OUTOPEN=e.target.open},true);
/* Remettre un spot supprimé : la fiche revient, puis une escale reprend sa place au programme. */
function restoreSpot(id){if(!ISSK||!PROG[id])return;PROG={...PROG,[id]:{...PROG[id],_del:0}};applyProg();ST.set("prog",id,{_del:false},true);
  const o=BY[id];if(!o){schedRefresh();return}
  if(NAV_T.includes(o.type)&&o.type!=="base"&&o.day!=="long")restoreStop(id);else toast("Spot remis");schedRefresh();schedCrew()}
/* sur la fiche d'une escale : le skipper peut la retirer (les votes, eux, ne font que conseiller) */
function outRow(o){if(isAct(o)||o.type==="base")return"";if(o.out)return'<div class="outr"><span class="tagout">Écartée du programme</span></div>';
  return ISSK&&DAYS.some(d=>seqOf(d).includes(o.id))?'<div class="outr"><button class="btn d sm" data-rm="'+esc(o.id)+'">Retirer du programme</button></div>':''}
/* escale ajoutée par l'équipage : « à vérifier » tant que le skipper n'a pas coché les quatre points */
function checkBlock(o){if(!o.prop||VIS)return"";const ok=o.cok||[];if(ok.length>=4)return"";
  return'<div class="chk"><b>⚠ À vérifier avant d\'y aller</b>'+Object.entries(COKL).map(([k,l])=>ISSK?'<button data-cok="'+esc(o.id)+'" data-k="'+k+'" aria-pressed="'+ok.includes(k)+'">'+(ok.includes(k)?"☑":"☐")+' '+esc(l)+'</button>':'<span>'+(ok.includes(k)?"☑":"☐")+' '+esc(l)+'</span>').join("")+'</div>'}
function toggleCheck(id,k){const o=BY[id];if(!o||!ISSK)return;const ok=o.cok||[];ST.set("prog",id,{cok:ok.includes(k)?ok.filter(x=>x!==k):ok.concat(k)},true)}
/* ---------- propositions et votes sur la carte ---------- */
/* affichés pendant la préparation, masqués pendant la croisière ; le choix du bouton est retenu */
let PROPS=LS.get("ion27:props")?LS.get("ion27:props")==="1":PHASE()!=="trip";
function propBtn(){const b=$("propB");b.hidden=!TK||VIS;$("pinB").hidden=b.hidden;b.setAttribute("aria-pressed",PROPS);b.textContent="🗳 Propositions"+(PROPS?" ✓":"")}
$("propB").onclick=()=>{PROPS=!PROPS;if(window.DBG)DBG.log("propositions "+(PROPS?"affichées":"cachées"));LS.set("ion27:props",PROPS?"1":"0");propBtn();draw()};
function pillSvg(x,y,t,bg){const w=tw(t,11.5)+14;return'<g pointer-events="none"><rect x="'+(x-w/2)+'" y="'+(y-10)+'" width="'+w+'" height="20" rx="10" style="fill:'+bg+';stroke:#fff;stroke-width:1.5"/><text x="'+x+'" y="'+(y+.5)+'" font-size="11.5" font-weight="800" text-anchor="middle" dominant-baseline="central" stroke-width="0" style="fill:#fff">'+esc(t)+'</text></g>'}
const voteTxt=(n,m)=>[n?"👍 "+n:"",m?"👎 "+m:""].filter(Boolean).join("  ");
/* shown : escales et activités réellement dessinées, pour ne pas poser de votes dans le vide */
function propMk(toS,inV,lab,ppn,shown){const out=[];if(!PROPS||VIS||!TK||S.placing)return out;const navF=["nuit","port","bain","base"].includes(S.flt);
  DATA.ideas.forEach(i=>{if(i.la==null||ideaInProg(i,PROG))return;const p=toS(i.la,i.lo);if(!inV(p))return;const t=voteTxt(likeN(i),nopeN(i));
    /* idée simple : son repère est dessiné par ideaMk, on n'ajoute que les votes */
    if(!i.stop){if(t&&ppn>=7&&(!S.flt||S.flt==="idea"))out.push(pillSvg(p[0],p[1]+21,t,PINK));return}
    if(S.flt&&S.flt!=="idea"&&!(navF&&i.stop===S.flt))return;const sel=S.sel==="idea:"+i.id,r=sel?14:12;
    out.push('<g class="mk prop" data-id="idea:'+i.id+'" tabindex="0" role="button" aria-label="'+esc("Escale proposée : "+i.t)+'"><circle class="hc" cx="'+p[0]+'" cy="'+p[1]+'" r="'+(r+9)+'"/><circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+r+'" style="fill:var(--bg);stroke:'+PINK+';stroke-width:2.6;stroke-dasharray:4 3"/><text x="'+p[0]+'" y="'+(p[1]+1)+'" font-size="15" font-weight="900" text-anchor="middle" dominant-baseline="central" stroke-width="0" style="fill:'+PINK+'">?</text></g>');
    if(ppn>9||sel)out.push('<text class="lbl" x="'+(p[0]-r-4)+'" y="'+p[1]+'" text-anchor="end" dominant-baseline="central" font-size="12" stroke-width="3.4" style="fill:'+PINK+'">'+esc(i.t.length>18?i.t.slice(0,17)+"…":i.t)+'</text>');
    if(t)out.push(pillSvg(p[0],p[1]+r+11,t,PINK))});
  const ids=crewIds();shown.forEach(o=>{const t=voteTxt(envyWho(DATA.envies,o.id,ids).length,outWho(DATA.envies,o.id,ids).length),p=toS(o.la,o.lo);if(t&&inV(p))out.push(pillSvg(p[0],p[1]+22,t,"#0a3b58"))});
  return out}
propBtn();

/* ---------- urgences et contacts ----------
   Numéros publics seulement (dépôt public). « ok » : source officielle ou deux sources ;
   sinon affiché « à vérifier ». Les contacts privés (base, taxi réservé) viennent des
   « Résas & infos » de l'équipage, jamais du code. Relevés le 23/12/2026. */
const URG_GROUPES=[{id:"mer",titre:"En mer"},{id:"sante",titre:"Santé"},{id:"terre",titre:"À terre"}];
const URG=[
 {id:"europe",groupe:"mer",nom:"Urgence (Europe)",tel:"112",sur:true},
 {id:"gardecotes",groupe:"mer",nom:"Garde-côtes",tel:"108",sur:true},
 {id:"port-lefkada",groupe:"mer",nom:"Police portuaire de Lefkada",tel:"+30 26450 22322",sur:true},
 {id:"port-nydri",groupe:"mer",nom:"Police portuaire de Nydri",tel:"+30 26450 92509",sur:true},
 {id:"port-vathy",groupe:"mer",nom:"Police portuaire de Vathy (Ithaque)",tel:"+30 26740 32909",sur:true},
 {id:"port-fiskardo",groupe:"mer",nom:"Police portuaire de Fiskardo",tel:"+30 26740 41400",sur:false},
 {id:"ambulance",groupe:"sante",nom:"Ambulance",tel:"166",sur:true},
 {id:"hopital-lefkada",groupe:"sante",nom:"Hôpital de Lefkada",tel:"+30 26450 38200",sur:true},
 {id:"sante-meganisi",groupe:"sante",nom:"Centre de santé de Meganisi",tel:"+30 26450 51304",sur:false},
 {id:"sante-vathy",groupe:"sante",nom:"Centre de santé de Vathy (Ithaque)",tel:"+30 26740 32222",sur:false},
 {id:"police",groupe:"terre",nom:"Police",tel:"100",sur:true},
 {id:"pompiers",groupe:"terre",nom:"Pompiers",tel:"199",sur:true},
 {id:"taxi-lefkada",groupe:"terre",nom:"Taxi à Lefkada",tel:"+30 26450 21200",sur:false},
 {id:"taxi-ithaque",groupe:"terre",nom:"Taxi à Ithaque",tel:"+30 26740 33030",sur:false}];
const telL=n=>'<a href="tel:'+esc(String(n).replace(/[^\d+]/g,""))+'">📞 '+esc(n)+'</a>';
function renderUrg(){const P=$("urgP");if(!P)return;const mine=VIS?[]:DATA.docs.filter(d=>d.tel);
  P.innerHTML='<h2>Urgences et contacts</h2><p>Touche un numéro pour appeler. La page marche sans réseau, l\'appel a besoin du téléphone. En mer, la VHF <b>canal 16</b> reste le premier réflexe.</p><button class="btn s" data-open-sec>🛟 Que faire, et quoi dire à la VHF</button>'+
    URG_GROUPES.map(g=>'<h3>'+esc(g.titre)+'</h3><ul class="urg">'+URG.filter(x=>x.groupe===g.id).map(x=>'<li><span>'+esc(x.nom)+(x.sur?'':' <em>à vérifier</em>')+'</span>'+telL(x.tel)+'</li>').join("")+'</ul>').join("")+
    (VIS?'':'<h3>Nos contacts</h3>'+(mine.length?'<ul class="urg">'+mine.map(d=>'<li><span>'+esc(d.t)+'</span>'+telL(d.tel)+'</li>').join("")+'</ul>':'<p class="hint2">Ajoute la base, le taxi ou le loueur avec leur téléphone dans « Résas & infos » (espace équipage) : ils apparaîtront ici, même hors ligne.</p>'))}

/* ---------- mon sac ----------
   Liste personnelle, gardée sur ce téléphone seulement. */
const SAC_GROUPES=[{id:"papiers",titre:"Papiers et argent"},{id:"bord",titre:"Sur le bateau"},{id:"terre",titre:"À terre"}];
const SAC=[
 {id:"identite",groupe:"papiers",nom:"Carte d'identité ou passeport"},
 {id:"ceam",groupe:"papiers",nom:"Carte européenne d'assurance maladie"},
 {id:"especes",groupe:"papiers",nom:"Espèces pour les petites îles"},
 {id:"sac-souple",groupe:"bord",nom:"Sac souple (pas de valise rigide)"},
 {id:"frontale",groupe:"bord",nom:"Lampe frontale"},
 {id:"masque",groupe:"bord",nom:"Masque et tuba"},
 {id:"chaussures-eau",groupe:"bord",nom:"Chaussures d'eau"},
 {id:"serviette",groupe:"bord",nom:"Serviette de bain qui sèche vite"},
 {id:"creme",groupe:"bord",nom:"Crème solaire minérale"},
 {id:"casquette",groupe:"bord",nom:"Casquette et lunettes de soleil"},
 {id:"pull",groupe:"bord",nom:"Un pull pour le soir"},
 {id:"medicaments",groupe:"bord",nom:"Médicaments personnels et mal de mer"},
 {id:"marche",groupe:"terre",nom:"Chaussures de marche"},
 {id:"gourde",groupe:"terre",nom:"Gourde"},
 {id:"batterie",groupe:"terre",nom:"Chargeur et batterie externe"}];
const sacGet=()=>{try{const v=JSON.parse(LS.get("ion27:sac"));return Array.isArray(v)?v.filter(x=>typeof x==="string"):[]}catch(_){return[]}};
function renderSac(){const P=$("sacP");if(!P)return;const done=sacGet(),n=SAC.filter(x=>done.includes(x.id)).length;
  P.innerHTML='<h2>Mon sac</h2><p>'+n+' sur '+SAC.length+' prêts. Ta liste reste sur ce téléphone.</p>'+
    SAC_GROUPES.map(g=>'<h3>'+esc(g.titre)+'</h3><ul class="sac">'+SAC.filter(x=>x.groupe===g.id).map(x=>'<li><label><input type="checkbox" data-sac="'+x.id+'"'+(done.includes(x.id)?" checked":"")+'><span>'+esc(x.nom)+'</span></label></li>').join("")+'</ul>').join("")}
$("sacP").addEventListener("change",e=>{const c=e.target.closest("[data-sac]");if(!c)return;const s=new Set(sacGet());if(c.checked)s.add(c.dataset.sac);else s.delete(c.dataset.sac);LS.set("ion27:sac",JSON.stringify([...s]));renderSac()});
{const _st=setTab;setTab=function(t){_st(t);if(t==="urg")renderUrg();if(t==="sac")renderSac();if(t==="sec")renderSec()}}
$("urgP").addEventListener("click",e=>{if(e.target.closest("[data-open-sec]"))setTab("sec")});

/* ---------- sécurité à bord et VHF ----------
   Contenu dans securite.js. Cinq rubriques ; les fiches d'urgence sont la première, sans passer
   par le jeu. La fiche du bateau est saisie par le skipper (collection « boat », règles
   Firestore) et remplit les exemples de messages ; elle n'est pas publiée aux visiteurs. */
const secBadges=()=>{try{const v=JSON.parse(LS.get("ion27:brevet"));return Array.isArray(v)?v.filter(x=>typeof x==="string"):[]}catch(_){return[]}};
/* Les séries à questions du grand quiz, puis les deux épreuves sans questions : un badge chacune. */
const SERIES=[...QUIZ_MOUILLAGE,...QUIZ_GESTES,...BREV_RUBRIQUES,{id:"quiz",nom:"Quiz du bord",icone:"❓",intro:"Sécurité et bons réflexes. Les fiches sont dans Infos, Sécurité.",fiches:[],quiz:SEC_QUIZ}];
const BREVETS=[...SERIES,{id:"ordre",nom:"Dans le bon ordre",icone:"🔢"},{id:"epeler",nom:"Alphabet radio",icone:"🔤"}];
const QKEYS=SERIES.flatMap(s=>s.quiz.map(q=>s.id+"_"+q.id));
const rubOf=id=>SERIES.find(r=>r.id===id);
const earned=ids=>BREVETS.filter(b=>(ids||[]).includes(b.id));
/* Les badges appartiennent à une personne : ils sont notés sur sa fiche d'équipage, donc vus par
   tous. Le téléphone en garde une copie (ion27:brevet) avec son propriétaire (ion27:brevetof),
   pour qu'un téléphone prêté ne donne pas les badges de l'un à l'autre (voir badgeState). */
const meCrew=()=>ME?DATA.crew.find(m=>m.id===ME):null;
/* Une fiche supprimée ne « possède » plus rien : sa personne garde ses badges en revenant. */
const badgeOwner=()=>{const o=LS.get("ion27:brevetof");return o&&DATA.crew.some(m=>m.id===o)?o:null};
function myBadges(){const m=meCrew();return badgeState(secBadges(),badgeOwner(),m?ME:null,m&&m.badges)}
/* sentB : une seule écriture par contenu. Sans cela, une écriture refusée (ou une fiche déjà
   pleine) repartirait à chaque synchro, sans fin. Le téléphone garde aussi la liste complète. */
let sentB="";
function syncBadges(){if(VIS||!ST||!meCrew())return;const b=myBadges();
  if(b.owner===ME&&b.mine.length){LS.set("ion27:brevet",JSON.stringify(b.mine));LS.set("ion27:brevetof",ME)}
  const key=ME+":"+b.mine.join();if(!b.push||key===sentB)return;sentB=key;LS.set("ion27:brevetof",b.owner);ST.upd("crew",ME,{badges:b.mine})}
function winBadge(id){const m=meCrew(),of=badgeOwner(),base=m&&of&&of!==ME?[]:secBadges();
  LS.set("ion27:brevet",JSON.stringify([...new Set([...base,id])]));if(m)LS.set("ion27:brevetof",ME);syncBadges()}
const sLi=a=>a.map(x=>'<li>'+esc(x)+'</li>').join("");
const sSur=ok=>ok?'':' <em>à vérifier</em>';
function secReflex(){return'<p class="note">Le briefing du skipper et la documentation du bateau passent avant l\'appli.</p>'+
  SEC_REFLEXES.map(f=>'<details class="sfic" data-f="'+f.id+'"><summary>'+f.icone+' '+esc(f.titre)+'</summary><ol>'+sLi(f.etapes)+'</ol>'+(f.note?'<p><b>'+esc(f.note)+'</b></p>':'')+'</details>').join("")}
function secRegles(){return'<div class="tips">'+SEC_REGLES.map(r=>'<div><b>'+r.icone+' '+esc(r.titre)+'</b>'+esc(r.texte)+'</div>').join("")+'</div>'}
function secVhf(){const v=boatValues(DATA.boat,BOAT_CHAMPS),spell=w=>spellOut(w,SEC_ALPHABET).join(" · ");
  return'<h3>Qui a le droit</h3><ul class="bl">'+sLi(SEC_VHF_DROIT.map(x=>x.texte))+'</ul>'+
  '<h3>Canaux</h3><ul class="scan">'+SEC_CANAUX.map(c=>'<li><b>'+esc(c.canal)+'</b><span>'+esc(c.usage)+sSur(c.sur)+'</span></li>').join("")+'</ul>'+
  '<h3>Les trois mots (dits trois fois)</h3><ul class="scan">'+SEC_MOTS.map(m=>'<li><b>'+m.mot+'</b><span>'+esc(m.quand)+'</span></li>').join("")+'</ul>'+
  '<h3>La touche de détresse</h3><ol class="bl">'+sLi(SEC_ASN.map(x=>x.texte))+'</ol>'+
  '<h3>Exemples à lire</h3><p class="hint2">Situations inventées, pour s\'entraîner. On appuie sur la pédale pour parler, on la lâche pour écouter.</p>'+
  SEC_MESSAGES.map(m=>'<details class="sfic smsg" data-m="'+m.id+'"><summary>'+esc(m.titre)+'</summary><p class="hint2">'+esc(m.situation)+' <b>'+esc(m.canal)+'.</b></p>'+
    m.lignes.map(l=>'<div class="sdit '+(l.qui==="eux"?"eux":"nous")+'"><small>'+(l.qui==="eux"?"Réponse":"Nous")+'</small><b lang="en">'+esc(fillMsg(l.dit,v))+'</b><span>'+esc(fillMsg(l.sens,v))+'</span></div>').join("")+'</details>').join("")+
  '<h3>Épeler notre bateau</h3><p><b>'+esc(v.nom)+'</b> : '+esc(spell(v.nom))+(v.indicatif?'<br><b>'+esc(v.indicatif)+'</b> : '+esc(spell(v.indicatif)):'')+'</p>'+
  '<h3>Alphabet radio</h3><p class="salpha">'+SEC_ALPHABET.split(" ").map(w=>'<span><b>'+w[0]+'</b>'+w.slice(1)+'</span>').join("")+'</p>'}
function secBateau(){const v=boatValues(DATA.boat,BOAT_CHAMPS),G=[{id:"radio",titre:"Pour la radio"},{id:"materiel",titre:"Où est le matériel"}];
  if(ISSK&&ST)return'<p class="hint2">Remplis à la base, avec le loueur. L\'équipage le voit, les exemples VHF le reprennent. Pas les visiteurs.</p><form class="frm" id="boatF">'+
    G.map(g=>'<h3>'+g.titre+'</h3>'+BOAT_CHAMPS.filter(c=>c.groupe===g.id).map(c=>'<label>'+esc(c.nom)+'<input name="'+c.id+'" maxlength="120" value="'+esc(v[c.id])+'"'+(c.ex?' placeholder="Ex. '+esc(c.ex)+'"':'')+(c.id==="mmsi"||c.id==="pers"?' inputmode="numeric"':'')+'></label>').join("")).join("")+
    '<div class="acts"><button class="btn">Enregistrer la fiche</button></div></form>';
  return'<p class="hint2">Remplie par le skipper à la base.</p>'+G.map(g=>'<h3>'+g.titre+'</h3><ul class="scan">'+BOAT_CHAMPS.filter(c=>c.groupe===g.id).map(c=>'<li data-ch="'+c.id+'"><b>'+esc(c.nom)+'</b><span>'+(v[c.id]?esc(v[c.id]):'<em>à relever</em>')+'</span></li>').join("")+'</ul>').join("")}

/* ---------- grand quiz de l'équipage (v1.28) ----------
   Des séries de questions rangées par familles (brevet.js, securite.js) et deux épreuves plus anciennes. Un badge par
   série : une erreur au plus, sans limite de temps ni d'essais. Les points ne comptent qu'au
   premier essai (dossier « quiz », voir core.js) ; le classement s'arrête au départ (DEP).
   Le podium se voit de tous ; sa propre place ne s'affiche que sur son téléphone. */
const QMAP=Object.fromEntries(SERIES.flatMap(s=>s.quiz.map(q=>[s.id+"_"+q.id,q])));
/* seulement les fiches avec un prénom : une fiche vide n'a pas sa place sur le podium */
const quizIds=()=>DATA.crew.filter(m=>m.name).map(m=>m.id);
const quizOpen=()=>["prep","soon"].includes(PHASE());
const quizMine=()=>(DATA.quiz.find(d=>d.id===ME)||{a:{}}).a;
const quizDay=()=>new Date(DEP).toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric"});
const fmtPts=n=>n.toLocaleString("fr-FR")+" point"+(n>1?"s":"");
/* Les réponses ne comptent que si l'on sait qui joue et ce qu'il a déjà répondu : tant que
   l'équipage et le quiz n'ont pas été reçus une première fois (nouveau téléphone), rien n'est
   noté, pour ne pas écraser un vrai premier essai. */
const quizCounts=()=>!!(ST&&!UNDECL&&meCrew()&&GOT.crew&&GOT.quiz&&quizOpen());
/* Heure d'affichage de chaque question, gardée sur le téléphone par personne : quitter puis
   revenir ne relance pas le chrono. */
const qtKey=()=>"ion27:qt:"+TK;
const qtGet=()=>{try{return okVotes(JSON.parse(LS.get(qtKey())))}catch(_){return{}}};
function qtStart(key){const t=qtGet(),k=ME+" "+key;if(typeof t[k]!=="number"){t[k]=now();LS.set(qtKey(),JSON.stringify(t))}return t[k]}
function qtDone(key){const t=qtGet();delete t[ME+" "+key];LS.set(qtKey(),JSON.stringify(t))}
/* Avant une série qui peut rapporter des points : il faut un prénom et les réponses déjà données.
   Sinon on verrait les bonnes réponses sans que l'essai compte, puis on rejouerait pour les points.
   Sans invitation, voyage non déclaré ou après le départ : on joue librement, sans points. */
function quizGate(id){if(!TK||VIS||UNDECL||!quizOpen()||quizCounts())return true;
  if(!ST||!GOT.crew||!GOT.quiz){toast("Il faut du réseau une première fois sur ce téléphone pour jouer au classement",5000);return false}
  /* la fiche qu'on vient de créer arrive un instant après */
  const go=n=>meCrew()||n>30?gameStart(id):setTimeout(()=>go(n+1),100);needMe(()=>go(0));return false}
/* Un double appui sur « Jouer », « Question suivante » ou « Voir le résultat » ne doit pas toucher
   ce qui vient d'apparaître dessous : rien n'est pris pendant 0,6 s. */
let qzHold=0;const quizHold=()=>{qzHold=performance.now()+600};
let qzTick=0;
/* Prépare la question affichée : compte-t-elle ? Si oui, le chrono part. */
function quizShow(){clearInterval(qzTick);const g=SEC.game,it=g&&!g.fini&&g.items[g.i];if(!it||!it.key)return;
  it.live=!g.libre&&quizCounts()&&!(it.key in quizMine());if(!it.live)return;
  it.me=ME;it.t0=qtStart(it.key);
  /* seul le chrono est redessiné ; il s'arrête de lui-même quand on quitte la question */
  qzTick=setInterval(()=>{const e=$("qzT");if(!e||!$("crewP").classList.contains("on")||SEC.game!==g||g.items[g.i]!==it||it.pick!=null){clearInterval(qzTick);return}quizClock(e,it)},250)}
const quizLeft=it=>Math.min(QZ_MS,Math.max(0,QZ_MS-(now()-it.t0)));
function quizClock(e,it){const l=quizLeft(it);e.firstElementChild.style.width=(l/QZ_MS*100)+"%";e.lastElementChild.textContent=l?Math.ceil(l/1000)+" s":"Temps écoulé : réponds quand même, 100 points à prendre"}
function quizPick(g,it,k){if(it.pick!=null)return;it.pick=it.c[k];const good=it.pick===0;if(good)g.ok++;
  if(it.live&&it.me===ME&&quizCounts()&&!(it.key in quizMine())){it.pts=good?quizPts(now()-it.t0):0;g.pts+=it.pts;qtDone(it.key);
    ST.set("quiz",ME,{a:{[it.key]:good?it.pts:it.pick}},true)}
  else it.live=false}

function gameStart(id){if(rubOf(id)&&!quizGate(id))return;const g={id,i:0,msg:"",ok:0,pts:0,wf:WFAILS,libre:id==="maudites"};
  const item=key=>({key,q:QMAP[key],c:shuffled([0,1,2])});
  if(id==="maudites")g.items=quizHard(DATA.quiz,quizIds(),ME,5).map(item);
  else if(rubOf(id))g.items=shuffled(rubOf(id).quiz).map(q=>item(id+"_"+q.id));
  if(id==="ordre")g.items=SEC_ORDRES.map(o=>({o,c:shuffled(o.etapes.map((_,i)=>i)),fait:0}));
  if(id==="epeler"){const A=SEC_ALPHABET.split(" "),lettres=n=>spellOut(n,SEC_ALPHABET).filter(w=>A.includes(w));
    /* un nom sans lettre latine (grec…) ne s'épelle pas : on joue avec le nom d'origine */
    let nom=boatValues(DATA.boat,BOAT_CHAMPS).nom;if(!lettres(nom).length)nom=boatValues({},BOAT_CHAMPS).nom;
    g.items=lettres(nom).map(w=>({l:w[0],bon:w,c:shuffled([w,...shuffled(SEC_LEURRES[w[0]]).slice(0,2)])}));g.nom=nom}
  if(!g.items||!g.items.length)return;
  SEC.game=g;if(g.items[0].key)quizHold();quizShow();renderCrew();$("crewP").scrollTop=0}
/* Fin d'une série de questions : badge à une erreur au plus. Les deux autres épreuves laissent
   réessayer chaque étape : les finir suffit. */
function gameNext(){const g=SEC.game;g.i++;g.msg="";
  if(rubOf(g.id)||g.libre)quizHold();
  if(g.i>=g.items.length){g.fini=true;g.badge=!g.libre&&(!rubOf(g.id)||g.ok>=g.items.length-1);if(g.badge)winBadge(g.id)}
  quizShow()}
function gamePick(k){const g=SEC.game;if(!g||g.fini)return;const it=g.items[g.i];
  if(it.key){quizPick(g,it,k);renderCrew();const n=$("qzN");if(n)n.focus({preventScroll:true});return}
  if(g.id==="epeler"){if(it.c[k]===it.bon)gameNext();else g.msg="Essaie encore."}
  else if(k===it.fait){it.fait++;g.msg="";if(it.fait===it.o.etapes.length)gameNext()}else g.msg="Pas encore : quelle étape vient avant ?";
  renderCrew()}
/* Une série : les fiches à lire s'il y en a, puis le bouton qui lance les questions. */
function secRub(r,ok){const n=quizDone(r),st=quizCounts()&&n<r.quiz.length;
  return'<button class="btn s sm" data-rub="">← Les séries</button><h3>'+r.icone+' '+esc(r.nom)+'</h3><p class="hint2">'+esc(r.intro)+(r.relu===false?' <em>Questions pas encore relues par le skipper.</em>':'')+'</p>'+
  r.fiches.map(f=>'<details class="sfic" data-f="'+f.id+'"><summary>'+esc(f.t)+'</summary>'+(f.etapes?'<ol>'+sLi(f.etapes)+'</ol>':'')+'<p>'+esc(f.x)+sSur(f.sur!==false)+'</p></details>').join("")+
  '<p class="note">'+r.quiz.length+' questions. Badge avec une erreur au plus, à refaire autant que tu veux.'+(st?' Les points comptent au premier essai : 20 secondes par question, plus tu es rapide, plus tu en gagnes.':'')+'</p>'+
  '<button class="btn" data-play="'+r.id+'">'+(ok||n===r.quiz.length?'Rejouer':'Jouer')+'</button>'}
const quizDone=s=>{const a=quizMine();return s.quiz.filter(q=>(s.id+"_"+q.id) in a).length};
/* Reste-t-il à y gagner ? Des points si ses réponses comptent, sinon le badge. */
const quizTodo=s=>quizCounts()?quizDone(s)<s.quiz.length:!myBadges().mine.includes(s.id);
const famOf=id=>QUIZ_FAMILLES.find(f=>f.series.includes(id));
const famOpen=()=>{if(SEC.fam)return SEC.fam;const f=QUIZ_FAMILLES.find(x=>x.series.some(id=>quizTodo(rubOf(id))));return f?[f.id]:[]};
/* La prochaine série où il reste à gagner, en repartant du début après la dernière. */
const quizNext=id=>rubOf(nextOf(QUIZ_FAMILLES.flatMap(f=>f.series),id,x=>quizTodo(rubOf(x))));
/* Podium : les trois premières places, ex æquo compris. Les places suivantes ne sont montrées
   qu'à la personne concernée. */
const quizTop=()=>quizBoard(DATA.quiz,quizIds()).filter(x=>x.rank<=3);
function quizPodium(){if(VIS||!ST)return'';
  if(UNDECL)return'<p class="note">'+esc(UNDECL_MSG)+'</p>';
  const L=quizBoard(DATA.quiz,quizIds()),top=quizTop(),me=L.find(x=>x.id===ME),on=quizOpen();
  return'<p class="hint2" id="qzWhen">'+(on?'Le classement est ouvert jusqu\'au '+quizDay()+'.':'Classement final, arrêté au départ. Tu peux toujours jouer pour t\'entraîner.')+'</p>'+
    (top.length?'<ol class="qpod" id="podium">'+top.map(x=>'<li class="r'+x.rank+'"><i role="img" aria-label="Place '+x.rank+'">'+["🥇","🥈","🥉"][x.rank-1]+'</i><b>'+esc(mName(x.id))+'</b><span>'+fmtPts(x.pts)+'</span></li>').join("")+'</ol>':on?'<p class="note" id="podium">Le podium est vide : la première place est à prendre.</p>':'')+
    '<p class="qme" id="myRank">'+(!meCrew()?'Choisis ton prénom pour entrer au classement. <button class="btn s sm" data-a="who">Choisir</button>':me?'Ta place : <b>'+me.rank+(me.rank===1?'re':'e')+'</b>, '+fmtPts(me.pts):on?Object.keys(quizMine()).length?'Pas encore de points : une bonne réponse suffit.':'Joue une série pour entrer au classement.':'Tu n\'es pas au classement.')+'</p>'+
    (top.length?'<button class="btn s sm" data-qshare>Envoyer le podium au groupe</button>':'')}
async function quizShare(){const t='🏆 Le grand quiz de l\'équipage\n'+quizTop().map(x=>x.rank+'. '+mName(x.id)+', '+fmtPts(x.pts)).join('\n')+'\n'+(quizOpen()?'À toi de jouer dans l\'appli, onglet Jeu, jusqu\'au '+quizDay()+' !':'Classement final. Bravo !');
  try{if(navigator.share){await navigator.share({text:t});return}}catch(_){return}
  copy(t);toast("Message copié : colle-le dans le groupe")}
/* Accueil du jeu : podium, ma place, séries, épreuves. */
function tJeu(){if(SEC.game&&!SEC.game.fini||!SEC.game&&rubOf(SEC.rub))return secJeu();
  return'<h2>Le grand quiz</h2>'+(SEC.game?secFin(SEC.game):'')+quizPodium()+secJeu()}
/* Résultat d'une partie, en tête de l'accueil du jeu. */
function secFin(g){const n=g.items.length,nx=rubOf(g.id)&&quizNext(g.id);
  return'<div class="note" id="qzEnd" role="status">'+(g.badge?'<b>Épreuve réussie !</b> ':'')+(!rubOf(g.id)&&!g.libre?'':g.ok+' bonne'+(g.ok>1?'s':'')+' réponse'+(g.ok>1?'s':'')+' sur '+n+'.'+(WFAILS>g.wf?' Des réponses n\'ont pas été enregistrées : elles ne comptent pas.':g.pts?' +'+fmtPts(g.pts)+'.':'')+
    (g.libre||g.badge?'':' Il en faut '+(n-1)+' pour le badge : tu peux rejouer tout de suite.')+'<div class="pa"><button class="btn s sm" data-play="'+g.id+'">Rejouer</button>'+(nx?'<button class="btn sm" data-rub="'+nx.id+'">Série suivante : '+esc(nx.nom)+'</button>':'')+'</div>')+'</div>'}
function secJeu(){const g=SEC.game,done=myBadges().mine;
  if(!g&&rubOf(SEC.rub))return secRub(rubOf(SEC.rub),done.includes(SEC.rub));
  /* une fois qu'on sait qui joue et ce qu'il a répondu, la famille ouverte d'office ne change plus toute seule */
  if(!SEC.fam&&(quizCounts()||!TK||UNDECL||!quizOpen()))SEC.fam=famOpen();
  if(!g||g.fini){const all=BREVETS.every(b=>done.includes(b.id)),dur=VIS?[]:quizHard(DATA.quiz,quizIds(),ME,5);
    const carte=b=>{const s=rubOf(b.id),n=s&&ST?quizDone(s):0;
      return'<button class="sgame'+(done.includes(b.id)?" ok":"")+'" '+(s?'data-rub':'data-play')+'="'+b.id+'"><span>'+b.icone+'</span><b>'+esc(b.nom)+'</b><i>'+(done.includes(b.id)?"✓ badge"+(s&&quizTodo(s)?", à jouer":""):n===0||n===(s&&s.quiz.length)?(n?"à rejouer":"à jouer"):n+" sur "+s.quiz.length)+'</i></button>'};
    return(all?'<p class="sbrevet">🎖️ Mousse paré !</p>':'<p class="hint2">Un badge par série, avec une erreur au plus. '+(meCrew()?'Tes badges se voient à côté de ton prénom dans l\'équipage.':'Tes badges sont gardés sur ce téléphone.')+'</p>')+
    '<h3>Les séries</h3>'+QUIZ_FAMILLES.map(f=>{const L=f.series.map(rubOf),r=L.filter(quizTodo).length;
      return'<details class="qfam" data-fam="'+f.id+'"'+(famOpen().includes(f.id)?' open':'')+'><summary>'+f.icone+' '+esc(f.nom)+'<i>'+(r?r+" sur "+L.length+" à jouer":"✓ tout joué")+'</i></summary>'+L.map(carte).join("")+'</details>'}).join("")+
    (dur.length?'<h3>Nos questions maudites</h3><button class="sgame" data-play="maudites"><span>😈</span><b>Celles que l\'équipage rate le plus</b><i>sans points</i></button>':'')+
    '<h3>Les épreuves du bord</h3>'+BREVETS.filter(b=>!rubOf(b.id)).map(carte).join("")}
  const it=g.items[g.i],head='<button class="btn s sm" data-quit>← Les séries</button><p class="hint2">'+(g.i+1)+' sur '+g.items.length+(it.key?'':' · Exercice : seule la réussite est notée.')+'</p>';
  if(it.key)return head+quizView(g,it);
  const ch=(txt,k,off)=>'<button class="schoix" data-k="'+k+'"'+(off?' disabled':'')+'>'+esc(txt)+'</button>';
  let h="";
  if(g.id==="epeler")h='<h3>Épelle « '+esc(g.nom)+' » : la lettre <span class="slettre">'+it.l+'</span></h3>'+it.c.map((x,k)=>ch(x,k)).join("");
  else h='<h3>'+esc(it.o.titre)+' : touche les étapes dans l\'ordre</h3>'+it.c.map(k=>ch((k<it.fait?(k+1)+". ":"")+it.o.etapes[k],k,k<it.fait)).join("");
  return head+h+(g.msg?'<p class="note" role="status">'+esc(g.msg)+'</p>':'')}
/* Une question. Avant de répondre : rien sur les choix des autres. Après : la bonne réponse,
   pourquoi, et combien d'équipiers ont choisi chaque réponse (jamais qui). */
function quizView(g,it){const txt=[it.q.bon,it.q.faux1,it.q.faux2],fini=it.pick!=null,v=fini&&ST?quizVotes(DATA.quiz,quizIds(),it.key):null,tot=v?v[0]+v[1]+v[2]:0;
  let h='<h3>'+esc(it.q.q)+'</h3>';
  if(!fini)h+=it.live?'<div class="qclk" id="qzT"><i style="width:'+(quizLeft(it)/QZ_MS*100)+'%"></i><span>'+Math.ceil(quizLeft(it)/1000)+' s</span></div>':'<p class="hint2">Sans points'+(g.libre||!ST||(it.key in quizMine())?'':UNDECL?' : ce voyage n\'est pas déclaré':quizOpen()?'':' : le classement est arrêté')+'.</p>';
  h+=it.c.map((x,k)=>'<button class="schoix qz f'+k+(fini?x===0?' bon':x===it.pick?' non':'':'')+'" data-k="'+k+'"'+(fini?' disabled':'')+'><i aria-hidden="true">'+(fini&&x===0?"✓":fini&&x===it.pick?"✗":["▲","●","■"][k])+'</i><b>'+esc(txt[x])+'</b>'+(tot?'<span>'+v[x]+' sur '+tot+'</span>':'')+'</button>').join("");
  if(fini)h+='<p class="note" role="status"><b>'+(it.pick===0?'Bien vu !'+(!it.live?'':WFAILS>g.wf?' Mais ce n\'est pas enregistré.':' +'+fmtPts(it.pts)):'Raté. Réponse : '+esc(it.q.bon))+'</b><br>'+esc(it.q.pourquoi)+'</p><button class="btn" id="qzN" data-next>'+(g.i+1<g.items.length?'Question suivante':'Voir le résultat')+'</button>';
  return h}
const SEC_TABS=[{id:"reflex",nom:"Réflexes"},{id:"regles",nom:"Règles"},{id:"vhf",nom:"VHF"},{id:"bateau",nom:"Notre bateau"}];
/* sync : appel venu de la synchro ; on ne redessine pas un formulaire en cours de saisie. */
function renderSec(sync){const P=$("secP");if(!P)return;
  if(sync&&SEC.tab==="bateau"&&P.contains(document.activeElement))return;
  const open=[...P.querySelectorAll("details[open]")].map(d=>d.dataset.f||d.dataset.m);
  if(VIS&&SEC.tab==="bateau")SEC.tab="reflex";
  P.innerHTML='<h2>Sécurité à bord</h2><div class="stabs">'+SEC_TABS.filter(t=>!(VIS&&t.id==="bateau")).map(t=>'<button data-sec="'+t.id+'" aria-pressed="'+(t.id===SEC.tab)+'">'+t.nom+'</button>').join("")+'</div>'+
    ({reflex:secReflex,regles:secRegles,vhf:secVhf,bateau:secBateau})[SEC.tab]();
  open.forEach(id=>{const d=P.querySelector('[data-f="'+id+'"],[data-m="'+id+'"]');if(d)d.open=true})}
$("secP").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.sec){SEC.tab=d.sec;renderSec()}});
/* Une famille ouverte ou fermée le reste quand l'écran se redessine. Le clic arrive avant que le
   navigateur bascule le volet, d'où l'état inversé. Un double appui sur « Voir le résultat » est ignoré. */
$("crB").addEventListener("click",e=>{const s=e.target.closest("details.qfam>summary");if(!s)return;
  if(performance.now()<qzHold){e.preventDefault();return}
  const d=s.parentElement,id=d.dataset.fam,o=famOpen();SEC.fam=d.open?o.filter(x=>x!==id):[...o,id]});
$("crB").addEventListener("click",e=>{const b=e.target.closest("button");if(!b||(performance.now()<qzHold&&!("quit" in b.dataset)))return;const d=b.dataset;
  if("rub" in d){if(d.rub)SEC.fam=[...new Set([...famOpen(),famOf(d.rub).id])];SEC.rub=d.rub;SEC.game=null;renderCrew();$("crewP").scrollTop=0}
  else if(d.play)gameStart(d.play);
  else if("next" in d){const g=SEC.game;if(g&&!g.fini&&g.items[g.i].pick!=null){gameNext();renderCrew();$("crewP").scrollTop=0}}
  else if("qshare" in d)quizShare();
  else if("quit" in d){SEC.game=null;SEC.rub="";renderCrew()}
  else if("k" in d)gamePick(+d.k)});
$("secP").addEventListener("submit",e=>{e.preventDefault();if(e.target.id!=="boatF"||!ISSK||!ST)return;
  const fd=new FormData(e.target),o={};BOAT_CHAMPS.forEach(c=>o[c.id]=String(fd.get(c.id)||"").trim().slice(0,120));
  const bad=o.mmsi&&!/^\d{9}$/.test(o.mmsi.replace(/[\s.]/g,""));if(bad){toast("Le MMSI doit avoir 9 chiffres",5000);return}
  ST.set("boat","fiche",o);DATA.boat=cleanBoat([{id:"fiche",...o}],BOAT_CHAMPS);applyBoatName(true);toast("Fiche du bateau enregistrée")});

/* ---------- nom du bateau ----------
   Il suit la fiche du skipper partout où l'appli l'affiche. Gardé sur le téléphone pour l'accueil
   avant la synchro et hors ligne. Les visiteurs ne voient pas la fiche : nom par défaut. */
const BOATKEY="ion27:boatname:"+TK;
function applyBoatName(recu){const def=boatValues({},BOAT_CHAMPS).nom;
  if(recu&&!VIS&&TK)LS.set(BOATKEY,DATA.boat.nom||"");
  const n=(!VIS&&TK&&(DATA.boat.nom||LS.get(BOATKEY)))||def;
  document.querySelectorAll("[data-boat]").forEach(e=>{e.textContent=n})}
applyBoatName();

/* ---------- abri de la nuit ----------
   Sur les mouillages dont une source donne le secteur exposé. La prévision n'arrive qu'à une
   semaine : avant, on rappelle seulement d'où vient le danger. Ne remplace pas le skipper. */
const ABRIS={
 portLeone:{de:35,a:100,vent:"de nord-est à est",source:"CruisersWiki"},
 kioni:{de:45,a:90,vent:"d'est-nord-est",source:"Törnfinder"},
 sarakiniko:{de:150,a:210,vent:"de sud",source:"CruisersWiki, Navily"}};
const DAYNUM={sam:21,dim:22,lun:23,mar:24,mer:25,jeu:26,ven:27};
function shelterBlock(o){const x=ABRIS[o.id];if(!x||!DAYNUM[o.day])return"";setTimeout(()=>shelterCheck(o),0);
  return'<div class="note" id="shelB"><b>Abri de la nuit</b><br>Exposé au vent '+esc(x.vent)+' (source : '+esc(x.source)+').<div id="shelR"></div></div>'}
function shelterCheck(o){const date="2027-08-"+DAYNUM[o.day],away=(Date.parse(date+"T18:00:00")-Date.now())/864e5;
  const out=t=>{const r=$("shelR");if(r&&S.sheetId===o.id)r.innerHTML=t};
  if(away>7||away< -1){out('<span class="hint2">La prévision pour cette nuit arrive une semaine avant.</span>');return}
  getMet(o).then(res=>{const n=nightRisk(res.a.hourly,date,[ABRIS[o.id].de,ABRIS[o.id].a]);
    out(!n.covered?'<span class="hint2">Pas encore de prévision pour cette nuit.</span>':n.worst?'<p class="shw">⚠️ Vent exposé prévu cette nuit : '+n.worst.kn+' nœuds, rafales '+n.worst.gust+' vers '+n.worst.hour+' h. Voir un repli avec le skipper.</p>':'<p class="shok">Pas de vent prévu du côté exposé cette nuit. À revérifier le soir.</p>')})
  .catch(()=>out('<span class="hint2">Prévision indisponible : il faut du réseau.</span>'))}

/* ---------- carnet de bord ----------
   L'équipage propose une photo et un mot ; le skipper publie (ou écrit directement). Le
   brouillon est gardé à part : un rafraîchissement de la page ne doit pas perdre la photo. */
let CNE={day:"",text:"",img:""},CNW=false,CNP=""; /* CNW : formulaire déplié ; CNP : "wait" ou "err" pour la photo choisie */
/* Ajout à montrer : l'écran y est amené dès qu'il est dessiné (avec Firebase, il n'arrive pas
   forcément au rafraîchissement qui suit l'envoi). */
let CNF=null,CNS=0,CNH=null; /* CNH : souvenir encadré quelques secondes, à chaque redessin */
function cnFocus(){if(!$("carnetP").classList.contains("on"))return;const at=id=>id&&$("cnB").querySelector('[data-cnid="'+id+'"]'),h=at(CNH);if(h)h.classList.add("cnew");
  const el=at(CNF);if(!el)return;CNH=CNF;CNF=null;el.classList.add("cnew");el.scrollIntoView({block:"center"});setTimeout(()=>{CNH=null;const x=$("cnB").querySelector(".cnew");if(x)x.classList.remove("cnew")},4000)}
/* branché ici, après les variables du carnet : un rendu plus tôt au démarrage ne les lit pas */
{const _r=renderCrew;renderCrew=function(){_r();renderCarnet();cnFocus();if(CNV)cnView()}}
/* Carnet de bord (dans Infos › À bord depuis la 1.24). Redessiné avec l'espace équipage, à chaque
   donnée reçue ; le champ en cours de saisie retrouve le curseur. */
function renderCarnet(){const P=$("cnB");if(!P)return;
  const ae=document.activeElement,keep=ae&&ae.name&&P.contains(ae)?ae.name:null,at=keep&&ae.selectionStart;
  let h;
  if(!TK)h='<h2>Carnet de bord</h2><p>Le carnet est celui de l\'équipage : ouvre le lien d\'invitation envoyé par le skipper.</p>';
  else if(!ST)h='<h2>Carnet de bord</h2>'+syncLine();
  else try{h=tCarnet()}catch(err){console.error("carnet",err);h='<h2>Oups, le carnet a planté</h2><button class="btn" data-dbg>🐞 Ouvrir le journal</button>'}
  P.innerHTML=h;
  if(keep){const el=P.querySelector('form [name="'+keep+'"]');if(el){el.focus({preventScroll:true});if(at!=null)try{el.setSelectionRange(at,at)}catch(_){}}}
  /* propositions à relire : le skipper les voit sur la rubrique et sur « À bord » */
  const n=ISSK?DATA.carnetp.length:0;
  document.querySelectorAll('#itabs [data-t="carnet"],#itabs [data-ig="abord"]').forEach(b=>{let c=b.querySelector(".cnt");if(!n){if(c)c.remove();return}if(!c){c=document.createElement("span");c.className="cnt";b.appendChild(c)}c.textContent=n})}
{const _st=setTab;setTab=function(t){_st(t);if(t==="carnet"){renderCarnet();cnFocus()}}}
const dayName=id=>DAY[id]?DAY[id].D:id;
/* Page du carnet en grand : la photo plein écran, le mot dessous, et les flèches pour
   feuilleter les souvenirs publiés (ou les propositions) dans l'ordre. */
let CNV=null; /* {c:collection, id} */
function cnView(){let v=$("cnV");const L=CNV?DATA[CNV.c]:[],i=CNV?L.findIndex(x=>x.id===CNV.id):-1;
  if(i<0){CNV=null;if(v)v.remove();return}
  if(!v){v=document.createElement("div");v.id="cnV";v.setAttribute("role","dialog");v.setAttribute("aria-modal","true");v.setAttribute("aria-label","Souvenir du carnet");document.body.appendChild(v);v.onclick=cnViewClick}
  const x=L[i];v.innerHTML='<button class="cnx" data-v="x" aria-label="Fermer le souvenir">✕</button><div class="cnpg">'+(x.img?'<img src="'+esc(x.img)+'" alt="Photo du '+esc(dayName(x.day))+'">':'')+'<h3>'+esc(dayName(x.day))+'</h3>'+(x.text?'<p>'+esc(x.text)+'</p>':'')+'<small>'+esc(x.by?mName(x.by):"")+'</small></div><div class="cnnav"><button data-v="-1"'+(i?"":" disabled")+' aria-label="Souvenir précédent">‹</button><span>'+(i+1)+' / '+L.length+'</span><button data-v="1"'+(i<L.length-1?"":" disabled")+' aria-label="Souvenir suivant">›</button></div>'}
function cnViewClick(e){const b=e.target.closest("[data-v]");if(!b)return;if(b.dataset.v==="x")CNV=null;else{const L=DATA[CNV.c],y=L[L.findIndex(x=>x.id===CNV.id)+ +b.dataset.v];if(y)CNV.id=y.id}cnView()}
addEventListener("keydown",e=>{if(e.key==="Escape"&&CNV){e.stopImmediatePropagation();CNV=null;cnView()}},true);
function cnEntry(x,actions){return'<article class="cne" data-cnid="'+esc(x.id)+'" tabindex="0" role="button" aria-label="Ouvrir ce souvenir">'+(x.img?'<img src="'+esc(x.img)+'" alt="Photo du '+esc(dayName(x.day))+'" loading="lazy">':'')+(x.text?'<p>'+esc(x.text)+'</p>':'')+'<small>'+esc(x.by?mName(x.by):"")+'</small>'+(actions?'<div class="pa">'+actions+'</div>':'')+'</article>'}
/* Qui peut modifier : le skipper tout ; un équipier sa propre proposition tant qu'elle n'est pas
   publiée. Le carnet publié est verrouillé par les règles Firebase ; le « sien » d'une
   proposition ne tient qu'à l'écran, comme les idées et les listes. */
const cnCanEdit=(c,x)=>ISSK||(c==="carnetp"&&!!ME&&x.by===ME);
const cnBlank=()=>({day:"",text:"",img:""});
function cnReset(){if(CNE.lost)cnForget(CNE.lost);CNE=cnBlank();CNW=false;CNP="";CNS++;cnCheck()}
function cnEdit(id){const c=DATA.carnet.some(x=>x.id===id)?"carnet":"carnetp",x=DATA[c].find(y=>y.id===id);if(!x||!cnCanEdit(c,x))return;
  const e=CNE.edit,dirty=CNP||(e?Object.keys(cnPatch(e.base,CNE)).length:(CNE.text||CNE.img));
  if(dirty&&!confirm("Abandonner ce que tu étais en train d'écrire ?"))return;
  const base={day:x.day,text:x.text,img:x.img};cnReset();CNE={...base,edit:{c,id,base}};CNW=true;renderCrew();
  const f=$("cnB").querySelector('form[data-f="carnet"]');if(f)f.scrollIntoView({block:"start"})}
/* ---------- correction hors ligne ----------
   Une correction écrite sans réseau est refusée au retour si la proposition a été publiée
   entre-temps : on la garde ici (ion27:cnp:<voyage>) jusqu'à la confirmation du serveur. */
const cnKey=()=>"ion27:cnp:"+TK;
function cnJournal(){try{const j=JSON.parse(LS.get(cnKey())||"{}");return j&&typeof j==="object"?j:{}}catch(_){return{}}}
/* la photo ne tient pas toujours dans le stockage du téléphone : dans ce cas le mot au moins est gardé */
function cnStore(j){if(!Object.keys(j).length){LS.set(cnKey(),null);return}
  const s=JSON.stringify(j);LS.set(cnKey(),s);if(LS.get(cnKey())===s)return;
  for(const id in j)delete j[id].img;LS.set(cnKey(),JSON.stringify(j))}
function cnKeep(id,after,p){const j=cnJournal(),old=j[id]||{k:[]},k=Array.from(new Set([...old.k,...Object.keys(p)]));
  j[id]={day:after.day,text:after.text,k};if(k.includes("img"))j[id].img=after.img;cnStore(j)}
function cnForget(id){const j=cnJournal();delete j[id];cnStore(j)}
/* On ne juge que sur des données confirmées par le serveur (ni copie, ni écriture en attente),
   après un court délai qui laisse les deux listes arriver. */
const FRESH={};let cnT=0;
function cnCheck(){clearTimeout(cnT);if(!FRESH.carnet||!FRESH.carnetp)return;
  /* ce qui est arrivé à bon port sort tout de suite du journal */
  const j=cnJournal();cnPending(j,DATA.carnetp,DATA.carnet).done.forEach(id=>delete j[id]);cnStore(j);
  cnT=setTimeout(()=>{const J=cnJournal(),id=cnPending(J,DATA.carnetp,DATA.carnet).lost[0];
    /* un brouillon en cours n'est pas écrasé : on réessaiera quand il sera parti (cnReset) */
    if(!id||CNE.text||CNE.img||CNE.edit||CNP)return;
    /* l'entrée reste au journal : si l'appli est fermée avant l'envoi, le texte reviendra encore */
    const e=J[id];CNE={day:e.day,text:e.text||"",img:e.img||"",lost:id};CNW=true;
    toast("Ta correction n'est pas passée : le souvenir a été publié ou retiré entre-temps. Ton texte est dans le carnet, envoie-le à nouveau.",9000);renderCrew()},1500)}
function cnSave(text){const{c:from,id,base}=CNE.edit,img=CNE.img;
  /* une proposition publiée pendant que le skipper la corrigeait : on corrige la version publiée */
  const c=[from,ISSK?"carnet":from].find(k=>DATA[k].some(x=>x.id===id)),x=c&&DATA[c].find(y=>y.id===id);
  if(!x||!cnCanEdit(c,x)){delete CNE.edit;CNE.text=text;toast("Ce souvenir vient d'être publié ou retiré. Si tu l\'envoies, ce sera un nouveau souvenir. Ta saisie reste à l'écran",6000);renderCrew();return}
  const p=cnPatch(base,{day:CNE.day,text,img});
  if(!Object.keys(p).length){cnReset();renderCrew();return}
  const after={...x,...p};if(!after.text&&!after.img){toast("Garde un mot ou une photo");return}
  if(c==="carnetp"&&!ISSK)cnKeep(id,after,p);
  const n=WFAILS;ST.upd(c,id,p);if(WFAILS!==n)return;CNF=id;cnReset();toast("Souvenir modifié");renderCrew()}
const cnBtn=(a,id,l,cls)=>'<button class="btn sm'+(cls||"")+'" data-cn="'+a+'" data-id="'+id+'">'+l+'</button>';
/* Publier : la version écrite est celle du serveur (ST.publish), passée par les filtres. Hors
   ligne, on le dit au lieu de publier une version peut-être dépassée. */
let CNPUB=false;
async function cnPublish(id){if(CNPUB){toast("Une publication est en cours, réessaie dans un instant");return}if(!DATA.carnetp.some(y=>y.id===id))return;
  const net="Il faut du réseau pour publier : la proposition reste en attente.";
  if(!navigator.onLine){toast(net,5000);return}
  CNPUB=true;CNF=id;
  try{const ok=await ST.publish("carnetp","carnet",id,d=>{const x=cleanCarnet([{id,...d}])[0];return{day:x.day,text:x.text,img:x.img,by:x.by,at:x.at}});
    if(!ok)toast("Cette proposition a déjà été publiée ou retirée",5000)}
  catch(e){console.warn("publier",e);toast(e&&e.code==="permission-denied"?"Échec : ce changement n'a pas été enregistré":net,6000)}
  CNPUB=false;renderCrew()}
function tCarnet(){const day=CNE.day||todayDay()||"sam",pub=DATA.carnet,prop=DATA.carnetp;
  let h='<h2>Carnet de bord</h2><p class="hint2">'+(ISSK?"Tu publies ce qui entre dans le carnet, et tu peux y écrire toi-même.":"Propose une photo ou un mot : le skipper choisit ce qui entre dans le carnet.")+'</p>';
  /* le carnet s'ouvre sur les souvenirs : le formulaire ne se déplie qu'à la demande (ou s'il reste un brouillon) */
  const open=CNW||!!(CNE.text||CNE.img||CNP);
  const ed=CNE.edit;
  h+='<button class="btn'+(open?" s":"")+'" data-cn="write" aria-expanded="'+open+'">'+(ed?"Annuler la modification":open?"Fermer":ISSK?"✍️ Écrire":"✍️ Proposer")+'</button>';
  if(open)h+='<form class="frm" data-f="carnet">'+(ed?'<h3>Modifier le souvenir</h3>':'')+'<label>Jour<select name="day">'+CDAYS.map(d=>'<option value="'+d+'"'+(d===day?" selected":"")+'>'+esc(dayName(d))+'</option>').join("")+'</select></label><label>Un mot<textarea name="text" rows="3" maxlength="400" placeholder="Le moment du jour…">'+esc(CNE.text)+'</textarea></label><label>Photo (facultatif)<input type="file" name="file" accept="image/*"></label>'+(CNP==="wait"?'<p class="hint2 phwait">⏳ Préparation de la photo…</p>':CNP==="err"?'<p class="pherr" role="alert">'+PHERR+'</p><button type="button" class="btn s sm" data-cn="nophoto">Continuer sans photo</button>':CNE.img?'<img class="cnprev" src="'+esc(CNE.img)+'" alt="Photo choisie"><button type="button" class="btn s sm" data-cn="rmphoto">Retirer la photo</button>':'')+'<div class="acts"><button class="btn"'+(CNP?" disabled":"")+'>'+(ed?"Enregistrer":ISSK?"Publier":"Proposer")+'</button></div></form>';
  CDAYS.forEach(d=>{const L=pub.filter(x=>x.day===d);if(L.length)h+='<h3>'+esc(dayName(d))+'</h3>'+L.map(x=>cnEntry(x,ISSK?cnBtn("edit",x.id,"Modifier"," s")+cnBtn("del",x.id,"Retirer"," d"):"")).join("")});
  if(!pub.length)h+='<div class="empty">Le carnet se remplira pendant la croisière.</div>';
  if(prop.length)h+='<h3>Propositions</h3>'+prop.map(x=>'<div class="cnp"><b>'+esc(dayName(x.day))+'</b>'+cnEntry(x,(ISSK?cnBtn("pub",x.id,"Publier")+cnBtn("edit",x.id,"Modifier"," s")+cnBtn("no",x.id,"Écarter"," s"):cnCanEdit("carnetp",x)?cnBtn("edit",x.id,"Modifier"," s")+cnBtn("no",x.id,"Retirer"," s"):""))+'</div>').join("");
  return h}
$("cnB").addEventListener("input",e=>{const f=e.target.form;if(!f||f.dataset.f!=="carnet")return;if(e.target.name==="day")CNE.day=e.target.value;if(e.target.name==="text")CNE.text=e.target.value});
$("cnB").addEventListener("change",e=>{if(e.target.name!=="file"||!e.target.form||e.target.form.dataset.f!=="carnet"||!e.target.files[0])return;
  /* le numéro écarte la réponse d'une photo remplacée ou abandonnée entre-temps */
  const file=e.target.files[0],n=++CNS;e.target.value="";CNE.img="";CNP="wait";renderCrew();
  shrink(file).then(d=>{if(n!==CNS)return;CNE.img=d;CNP="";renderCrew()}).catch(err=>{console.warn(err);if(n!==CNS)return;CNP="err";renderCrew()})});
$("cnB").addEventListener("submit",e=>{if(e.target.dataset.f!=="carnet")return;e.preventDefault();e.stopImmediatePropagation();
  const fd=new FormData(e.target),day=String(fd.get("day")),text=String(fd.get("text")||"").trim(),img=CNE.img;
  if(CNP)return;
  if(CNE.edit){CNE.day=day;cnSave(text);return}
  if(!text&&!img){toast("Ajoute un mot ou une photo");return}
  /* un refus immédiat garde le brouillon et n'annonce rien ; ST.onError affiche l'échec */
  const save=()=>{const n=WFAILS,id=ST.add(ISSK?"carnet":"carnetp",{day,text,img,by:ME,at:now()});if(WFAILS!==n)return;CNF=id;if(CNE.lost)cnForget(CNE.lost);CNE=cnBlank();CNW=false;toast(ISSK?"Publié dans le carnet":"Proposé au skipper");renderCrew()};
  if(ISSK)save();else needMe(save)},true);
const cnOpen=a=>{const id=a.dataset.cnid;CNV={c:DATA.carnet.some(x=>x.id===id)?"carnet":"carnetp",id};cnView();$("cnV").querySelector(".cnx").focus()};
$("cnB").addEventListener("keydown",e=>{const a=e.target.closest(".cne");if(a&&e.target===a&&(e.key==="Enter"||e.key===" ")){e.preventDefault();cnOpen(a)}});
$("cnB").addEventListener("click",e=>{const t=e.target.closest("[data-cn]");if(!t){const a=e.target.closest(".cne");if(a)cnOpen(a);return}const a=t.dataset.cn,id=t.dataset.id;
  if(a==="write"){if(t.getAttribute("aria-expanded")==="true")cnReset();else CNW=true;renderCrew();return}
  if(a==="nophoto"){CNP="";renderCrew()}
  else if(a==="rmphoto"){CNE.img="";CNS++;renderCrew()}
  else if(a==="edit")cnEdit(id);
  else if(a==="pub"&&ISSK)cnPublish(id);
  else if(a==="no"&&confirm("Retirer cette proposition ?")){cnForget(id);ST.del("carnetp",id)}
  else if(a==="del"&&ISSK&&confirm("Retirer du carnet ?"))ST.del("carnet",id)});
