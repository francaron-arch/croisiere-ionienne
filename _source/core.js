/* =====================================================================
   core.js : fonctions pures de l'appli, sans DOM ni Firebase.
   Injecté par build_repo.py juste avant ext.js, dans la même fonction : tout ce
   qui est déclaré ici est visible du reste de l'appli.
   Testé par _source/tests/unit.js (node --test), qui charge ce fichier seul.
   Dépendances lues au moment de l'appel (définies dans app.html) :
   NAV_T, ACT_T (types d'escales et d'activités), PHOTOS, PH (photos connues).
   ===================================================================== */

/* ---------- sécurité : on ne fait confiance à aucune donnée reçue du serveur ----------
   Tout ce qui vient de Firestore (ou de la vitrine visiteur) passe par ces filtres avant
   d'être affiché : identifiants courts, liens https uniquement, images en https ou JPEG
   intégré, champs connus seulement. Un équipier malveillant ou une donnée abîmée ne peut
   donc ni injecter du HTML ni casser l'affichage. Tout nouveau champ doit être ajouté ici. */
const okId=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,64}$/.test(x);
const okUrl=x=>typeof x==="string"&&/^https:\/\/[^\s"'<>`\\]+$/.test(x);
const okImg=x=>okUrl(x)||(typeof x==="string"&&x.length<350000&&/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(x));
const okDocs=l=>(Array.isArray(l)?l:[]).filter(d=>d&&okId(d.id));
const P_STR=["name","short","when","pitch","desc","moor","serv","tip","warn","navily","dur","dist","dplus","from","need","day","near","lvl","ph"];
function cleanProg(src){const out={};if(!src||typeof src!=="object")return out;
  for(const id in src){const p=src[id];if(!okId(id)||!p||typeof p!=="object")continue;const q={};
    for(const k in p){const v=p[k];
      if(k==="la"||k==="lo"){if(typeof v==="number"&&isFinite(v))q[k]=v}
      else if(k==="star"||k==="_del"){q[k]=v?1:0}
      else if(k==="type"){if(NAV_T.includes(v)||ACT_T.includes(v))q[k]=v}
      else if(k==="span"){if(typeof v==="number"&&v>0&&v<50)q[k]=v}
      else if(k==="path"){if(Array.isArray(v)&&v.every(a=>Array.isArray(a)&&a.length===2&&a.every(n=>typeof n==="number"&&isFinite(n))))q[k]=v}
      else if(P_STR.includes(k)&&typeof v==="string")q[k]=v}
    if(q.ph&&!PHOTOS[q.ph]&&!PH[q.ph]&&!okUrl(q.ph))q.ph="";
    if(q.navily&&!okUrl(q.navily))q.navily="";
    if(q.near&&!okId(q.near))q.near="";
    if(q.lvl&&!["Facile","Moyen","Sportif"].includes(q.lvl))q.lvl="";
    out[id]=q}
  return out}
/* Firestore refuse un tableau dans un tableau, et la valeur undefined. Renvoie ce qui cloche, ou "" :
   le mode démo s'en sert pour refuser ce que la vraie base refuserait. */
function fsProblem(v,inArr){
  if(v===undefined)return"valeur absente (undefined)";
  if(Array.isArray(v)){if(inArr)return"tableau dans un tableau";for(const x of v){const e=fsProblem(x,true);if(e)return e}return""}
  if(v&&typeof v==="object")for(const k in v){const e=fsProblem(v[k],false);if(e)return e}
  return""}
/* Journée telle qu'on l'enregistre : les horaires [[heure, quoi]] de l'appli deviennent horaires:[{h,x}].
   Nom de champ nouveau exprès : un téléphone resté sur une ancienne version l'ignore et garde le
   déroulé d'origine, au lieu d'en afficher un vide. */
function packDay(d){const{tl,...r}=d||{};if(tl)r.horaires=tl.map(([h,x])=>({h:String(h),x:String(x)}));return r}
function cleanDays(src){const out={};if(!src||typeof src!=="object")return out;
  for(const id in src){const d=src[id];if(!okId(id)||!d||typeof d!=="object")continue;const q={};
    if(typeof d.t==="string")q.t=d.t;
    const s=v=>String(v==null?"":v),h=Array.isArray(d.horaires)?d.horaires:d.tl; /* tl : ancienne forme du mode démo */
    if(Array.isArray(h))q.tl=h.filter(r=>r&&typeof r==="object").map(r=>Array.isArray(r)?[s(r[0]),s(r[1])]:[s(r.h),s(r.x)]);
    if(Array.isArray(d.seq))q.seq=d.seq.filter(okId);
    out[id]=q}
  return out}
function cleanIdeas(l){return okDocs(l).filter(i=>typeof i.la!=="number"||isFinite(i.la)).map(i=>({...i,t:String(i.t==null?"":i.t),cat:typeof i.cat==="string"?i.cat:"autre",
  near:okId(i.near)?i.near:"",url:okUrl(i.url)?i.url:"",img:okImg(i.img)?i.img:"",imgc:typeof i.imgc==="string"?i.imgc.slice(0,160):"",
  la:typeof i.la==="number"&&typeof i.lo==="number"&&isFinite(i.lo)?i.la:null,lo:typeof i.lo==="number"?i.lo:null,
  likes:i.likes&&typeof i.likes==="object"?i.likes:{},by:okId(i.by)?i.by:null,prog:okId(i.prog)?i.prog:null}))}

/* ---------- caisse de bord ----------
   exps : [{amt (centimes), payer, for:[ids] (vide = tout le monde)}], ids : membres actuels.
   Rend {bal: solde par membre en centimes (+ on lui doit, - il doit), tot, xf: virements
   [débiteur, créancier, centimes]}. Les centimes indivisibles vont aux premiers de la liste,
   pour que la somme des soldes reste exactement nulle. Les virements sont calculés en
   appariant les plus gros soldes, ce qui limite leur nombre. */
function splitExpenses(exps,ids){const bal={};ids.forEach(id=>bal[id]=0);let tot=0;
  (exps||[]).forEach(e=>{const amt=Math.round(e.amt||0),f=(e.for&&e.for.length?e.for:ids);if(!amt||!f.length)return;tot+=amt;bal[e.payer]=(bal[e.payer]||0)+amt;const share=Math.floor(amt/f.length);let rest=amt-share*f.length;f.forEach((id,i)=>{bal[id]=(bal[id]||0)-share-(i<rest?1:0)})});
  const pos=Object.entries(bal).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).map(x=>[...x]),neg=Object.entries(bal).filter(x=>x[1]<0).sort((a,b)=>a[1]-b[1]).map(x=>[...x]),xf=[];
  let i=0,j=0;while(i<pos.length&&j<neg.length){const m=Math.min(pos[i][1],-neg[j][1]);if(m>0)xf.push([neg[j][0],pos[i][0],m]);pos[i][1]-=m;neg[j][1]+=m;if(pos[i][1]<=0)i++;if(neg[j][1]>=0)j++}
  return{bal,tot,xf}}

/* ---------- annonces du skipper ----------
   list : annonces triées de la plus récente à la plus ancienne. seen = {old, L} :
   old = date de la dernière annonce vue avec l'ancien système (v1.10, une seule date),
   L = dates des annonces marquées « OK, vu » une par une (v1.11+). Une annonce de plus
   de 30 jours n'est plus montrée sur l'accueil. */
function unreadNews(list,seen,now){return list.filter(n=>n.at>seen.old&&!seen.L.includes(n.at)&&now-n.at<=30*864e5)}

/* ---------- recette ----------
   En recette, les données vont sous trips/rec_<clé> : même ouverte avec le vrai lien
   d'invitation, la recette ne lit ni n'écrit jamais les données de l'équipage. */
function tripPath(k,rec){return rec?"rec_"+k:k}
/* Rôle skipper (v1.15). Dès qu'un propriétaire (compte Google) est enregistré pour le voyage,
   lui seul est skipper : les anciens appareils « skipper par code » redeviennent équipiers.
   Tant qu'il n'y en a pas, l'ancien mode par code reste valable, pour basculer sans se bloquer.
   owner : uid du propriétaire, null s'il n'y en a pas, undefined si on n'a pas pu le lire
   (hors ligne sans copie) : on garde alors l'état connu de l'appareil (wasSk). */
function skRole(o){if(o.owner===undefined)return o.wasSk?"keep":"no";if(o.owner)return o.owner===o.uid?"owner":"no";return o.device?"code":"no"}

/* ---------- textes ---------- */
/* Le même bonjour pour tout le monde : « Bonjour » suivi du prénom. */
function hello(n){return"Bonjour "+String(n||"").trim()+" !"}
/* Identifiant d'équipier tiré du prénom (« Léa » → « lea »). rid() vient de ext.js : appelé seulement si le prénom ne donne rien. */
const slug=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,30)||"m"+rid(4);
/* Translittération grec → latin pour les noms de lieux renvoyés par OpenStreetMap
   (« Ταβέρνα » → « Taverna »). Les digrammes (ου, μπ…) passent avant les lettres seules. */
const GRK={"ου":"ou","αι":"ai","ει":"ei","οι":"oi","αυ":"av","ευ":"ev","μπ":"b","ντ":"nt","γκ":"g","γγ":"ng","θ":"th","χ":"ch","ψ":"ps","ξ":"x","α":"a","β":"v","γ":"g","δ":"d","ε":"e","ζ":"z","η":"i","ι":"i","κ":"k","λ":"l","μ":"m","ν":"n","ο":"o","π":"p","ρ":"r","σ":"s","ς":"s","τ":"t","υ":"y","φ":"f","ω":"o"};
function latin(t){t=String(t||"");if(!/[\u0370-\u03ff\u1f00-\u1fff]/.test(t))return t;
  const n=t.normalize("NFD").replace(/[\u0300-\u036f]/g,"");let o="";
  for(let i=0;i<n.length;){const two=n.slice(i,i+2).toLowerCase(),one=n[i].toLowerCase();let r=null,k=1;
    if(GRK[two]){r=GRK[two];k=2}else if(GRK[one])r=GRK[one];
    if(r==null){o+=n[i];i++;continue}
    const up=n[i]!==n[i].toLowerCase();o+=up?r[0].toUpperCase()+r.slice(1):r;i+=k}
  return o.replace(/\bPerifereiaki Enotita\b|\bDimotiki Enotita\b|\bDimos\b|\bKoinotita\b/g,"").replace(/\s+/g," ").trim()}

/* Montant saisi à la caisse (« 12,50 », « 1 200 ») → centimes ; null si vide, nul, négatif ou illisible. */
function parseAmount(t){const c=Math.round(parseFloat(String(t||"").replace(/\s/g,"").replace(",","."))*100);return c>0&&c<1e9?c:null}
