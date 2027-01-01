//~ Ouverture de secours (ticket 466) : si l'appli n'a pas fini de s'ouvrir, elle se rouvre sans la 3.0 (« Mes voyages »).
//~ Posé par build_repo.py dans son propre <script>, juste après celui de l'appli. Pas dans la démo, qui n'a pas la 3.0.
//~ Sommaire : constat · nettoyage des choix du téléphone · croisière rangée · page sans la 3.0 · lancement.
/* Tout le code de l'appli est dans un seul bloc : une erreur dans un fichier de la 3.0 arrêtait aussi la croisière.
   Le bloc pose window.OUVERT à sa dernière ligne. S'il manque, on recharge une fois avec la note « ion27:secours » : le
   bloc rend alors la main tout de suite, et son texte est relancé ici sans ce qui est entre les repères de la 3.0.
   Recharger d'abord, car le premier essai a déjà posé des écouteurs et modifié l'écran. Rien à télécharger : cela marche
   hors ligne. La note est retirée dès la lecture : à l'ouverture suivante, l'appli essaie de nouveau en entier. */
(()=>{
const bloc=document.currentScript.previousElementSibling,N="ion27:secours";
/* un navigateur qui bloque les données du site refuse jusqu'au mot « sessionStorage » : il n'est lu que dans le try */
const LO=()=>localStorage,SE=()=>sessionStorage,lit=(s,k)=>{try{return s().getItem(k)}catch(_){return null}},pose=(s,k,v)=>{try{if(v==null)s().removeItem(k);else s().setItem(k,v)}catch(_){/* stockage refusé */}};
/* la note est relue ici : un bloc qui ne se lit pas du tout (faute d'écriture, vieux navigateur) n'a pas pu poser SECOURS */
const enSecours=!!window.SECOURS||lit(SE,N)!=null;

/* ---------- choix du téléphone ---------- le voyage principal, pour que la même panne ne revienne pas à chaque ouverture.
   La liste des voyages, elle, n'est pas touchée. Un lien de second voyage quitte l'adresse ; écrit à l'ancienne (#k=), il
   ouvrirait l'Ionienne sur les données d'un autre voyage. */
function principal(){pose(LO,"ion27:ici",null);pose(SE,"ion27:ici","-");
  let L=[];try{L=JSON.parse(lit(LO,"ion27:voys"))||[]}catch(_){/* illisible */}
  const h=location.hash,m=/[#&]([kv])=([^&]+)/.exec(h),p=m&&m[2]===lit(LO,"ion27:"+m[1]);
  if(/[#&][wx]=/.test(h)||(m&&!p&&Array.isArray(L)&&L.some(x=>x&&x.k===m[2])))history.replaceState(null,"",location.pathname+location.search)}

/* ---------- croisière rangée ---------- la lecture seule de l'historique est dans la 3.0 (voyage-histoire.js). Sans elle, le
   skipper pourrait modifier une croisière déjà copiée, et l'ajout d'un équipier serait refusé sans être mis de côté :
   on n'ouvre rien, on propose de réessayer. */
function rangee(){const h=location.hash,m=/[#&]k=([^&]+)/.exec(h);if(!m&&/[#&]v=/.test(h))return false;const k=m?m[1]:lit(LO,"ion27:k");
  if(!k||lit(LO,"ion27:hist:"+(window.RECETTE?"rec_":"")+k)==null)return false;
  const e=document.createElement("div");e.id="hiA";e.setAttribute("role","alert");e.innerHTML="<h1>🗄️ Cette croisière est rangée en historique</h1><p>Elle ne s'est pas ouverte cette fois. Rien n'est perdu.</p><p><button class=\"btn\">Réessayer</button></p>";
  e.querySelector("button").onclick=()=>location.reload();document.body.appendChild(e);
  document.documentElement.classList.add("hiF"); /* comme l'écran d'historique : pas de bouton « Urgences », il serait mort */
  return true}

/* ---------- page sans la 3.0 ---------- UN_VOYAGE : ce que la démo répond déjà à la place de choix.js */
const UN_VOYAGE=__UN_VOYAGE__;
/* les badges et le sac d'un autre voyage ne se mélangent pas à ceux-ci (même règle que coNote, dans choix.js) */
const NOTES='{const g=k=>{try{return localStorage.getItem(k)}catch(_){return null}},a=g("ion27:premier"),h=/[#&]k=([^&]+)/.exec(location.hash),id=h?h[1]:/[#&]v=/.test(location.hash)?"":g("ion27:k")||"",n=k=>/^ion27:(brevet|brevetof|sac|props|met:[\\w-]+)$/.test(k)&&id&&a&&a!==id?k+":"+id:k;return{get:k=>l.get(n(k)),set:(k,v)=>l.set(n(k),v)}}';
/* sans la 3.0, l'appli ne connaît que le voyage écrit dans son code : le publier effacerait, chez les visiteurs, celui de la base */
const APRES='\n{const non="La vue visiteur attend que l\'appli s\'ouvre en entier";pubNow=async()=>non;creeVis=async()=>({err:non});}'+
  /* après le message « Programme reçu… » du départ sans réseau (3 s, socle.js), qui l'effacerait */
  'setTimeout(()=>toast("Une partie de l\'appli n\'a pas pu s\'ouvrir"+(VIS?"":" : « Mes voyages » manque et le programme peut dater")+". Ferme puis rouvre l\'appli pour réessayer.",9000),3300);'+
  /* la première page n'a pas eu le temps d'envoyer l'erreur : elle part d'ici, comme les autres (retours.js) */
  'signaleErreur("Ouverture de secours : "+(window.PANNE||"cause inconnue"));\n';
/* les clés des autres voyages du téléphone sont masquées dans une remarque, comme le fait coCles dans choix.js */
const CLES='()=>{const g=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(_){return null}},s=k=>{try{return localStorage.getItem("ion27:s:"+k)}catch(_){return null}},L=g("ion27:voys"),b=g("ion27:voyneuf")||{},c=g("ion27:voyimp")||{};return(Array.isArray(L)?L:[]).filter(Boolean).flatMap(x=>[x.k,s(x.k)]).concat(b.k,b.s,c.k,c.s).filter(x=>typeof x==="string")}';
function sansLa3(t){const coupe=(t,a,b,par)=>{const i=t.indexOf(a),j=t.indexOf(b,i);if(i<0||j<0)throw new Error("repère absent : "+a);return t.slice(0,i)+par+t.slice(j+b.length)};
  /* les données d'abord dans la page ne se posent qu'une fois : on les reprend seulement si rien n'a été lu */
  if(window.APPV)t=t.slice(t.indexOf("\n/*@appli*/\n"));
  return coupe(coupe(t,"/*@choix*/","/*@fin-choix*/",UN_VOYAGE.replace("coLS=l=>l","coLS=l=>"+NOTES).replace("coCles=()=>[]","coCles="+CLES)),"/*@v3*/","/*@fin-v3*/",APRES)}

/* ---------- panne après l'ouverture (ticket 627) ---------- l'appli a fini de s'ouvrir, puis une faute de code passe par
   la 3.0 (arrivée des données, carte d'un second voyage) : l'écran pouvait rester figé sans un mot. On le dit, et on
   propose de rouvrir sans elle ; rien ne se recharge sans un toucher et un accord. Seules
   les fautes de code comptent (pas un réseau qui manque), reconnues aux noms de fonctions de la 3.0 dans la pile. */
function panne3(e){return!!e&&/^(TypeError|ReferenceError|RangeError|SyntaxError)$/.test(e.name)&&!/fetch|network|load failed/i.test(e.message||"")&&
  /(?:^|\n)\s*(?:at (?:async )?(?:[\w$]+\.)?)?(?:voy|vy|vav|cv|co|hi|bt|ne)[A-Z][\w$]*(?: \(|@)/.test(String(e.stack||""))}
function dire(e){if(/[#&]v=/.test(location.hash)||!panne3(e)||$P("pa3"))return; /* un visiteur n'a pas « Mes voyages » */const b=document.createElement("div");b.id="pa3";b.setAttribute("role","alert");
  b.style.cssText="position:fixed;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top));z-index:9998;background:var(--panel);color:var(--ink);border:2px solid #e0795f;border-radius:14px;padding:12px;box-shadow:0 6px 24px rgba(0,0,0,.35)";
  b.innerHTML='<p style="margin:0 0 8px">Une partie de l\'appli a eu une panne. Si l\'écran ne répond plus, rouvre-la sans « Mes voyages ».</p><button class="btn sm" data-pa="1">Rouvrir sans « Mes voyages »</button> <button class="btn s sm" data-pa="0">Continuer</button>';
  b.addEventListener("click",x=>{const t=x.target.closest("[data-pa]");if(!t)return;if(t.dataset.pa==="0"){b.remove();return}
    if(!confirm("Ce que tu es en train de saisir sera perdu. Rouvrir ?"))return;
    principal();const c=String(e.message||"panne").slice(0,200);pose(SE,N,c);if(lit(SE,N)!==c){b.remove();return} /* stockage refusé : elle rouvrirait à l'identique */
    location.reload()});
  document.body.appendChild(b)}
const $P=id=>document.getElementById(id);
if(window.OUVERT&&!enSecours){addEventListener("error",x=>dire(x.error));addEventListener("unhandledrejection",x=>dire(x.reason));return}

/* ---------- lancement ---------- */
const NOTE=lit(SE,N);pose(SE,N,null);
if(!enSecours){principal();const cause=String(window.PANNE||"?").slice(0,200);pose(SE,N,cause);if(lit(SE,N)===cause){location.reload();return}
  /* stockage refusé : pas de rechargement, il tournerait en rond. On fait au mieux dans cette page. */
  document.documentElement.classList.remove("second")}
else window.PANNE=NOTE||window.PANNE;
if(rangee())return;
window.SECOURS=false;const s=document.createElement("script");s.textContent=sansLa3(bloc.textContent);document.body.appendChild(s);window.SECOURS=true;
})();
