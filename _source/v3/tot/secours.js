//~ Ouverture de secours (ticket 466) : si l'appli n'a pas fini de s'ouvrir, elle se rouvre sans la 3.0 (« Mes voyages »).
//~ Posé par build_repo.py dans son propre <script>, juste après celui de l'appli. Pas dans la démo, qui n'a pas la 3.0.
//~ Sommaire : constat · nettoyage des choix du téléphone · page sans la 3.0 · lancement.
/* Tout le code de l'appli est dans un seul bloc : une erreur dans un fichier de la 3.0 arrêtait aussi la croisière.
   Le bloc pose window.OUVERT à sa dernière ligne. S'il manque, on recharge une fois avec la note « ion27:secours » : le
   bloc rend alors la main tout de suite, et son texte est relancé ici sans ce qui est entre les repères de la 3.0.
   Recharger d'abord, car le premier essai a déjà posé des écouteurs et modifié l'écran. Rien à télécharger : cela marche
   hors ligne. La note est retirée dès la lecture : à l'ouverture suivante, l'appli essaie de nouveau en entier. */
(()=>{
const bloc=document.currentScript.previousElementSibling,N="ion27:secours";
const lit=(s,k)=>{try{return s.getItem(k)}catch(_){return null}},pose=(s,k,v)=>{try{if(v==null)s.removeItem(k);else s.setItem(k,v)}catch(_){/* stockage refusé */}};
const enSecours=!!window.SECOURS;if(window.OUVERT&&!enSecours)return;

/* ---------- choix du téléphone ---------- le voyage principal, pour que la même panne ne revienne pas à chaque ouverture.
   La liste des voyages, elle, n'est pas touchée. Un lien de second voyage quitte l'adresse ; écrit à l'ancienne (#k=), il
   ouvrirait l'Ionienne sur les données d'un autre voyage. */
function principal(){pose(localStorage,"ion27:ici",null);pose(sessionStorage,"ion27:ici","-");
  let L=[];try{L=JSON.parse(lit(localStorage,"ion27:voys"))||[]}catch(_){/* illisible */}
  const h=location.hash,m=/[#&]([kv])=([^&]+)/.exec(h),p=m&&m[2]===lit(localStorage,"ion27:"+m[1]);
  if(/[#&][wx]=/.test(h)||(m&&!p&&Array.isArray(L)&&L.some(x=>x&&x.k===m[2])))history.replaceState(null,"",location.pathname+location.search)}

/* ---------- page sans la 3.0 ---------- UN_VOYAGE : ce que la démo répond déjà à la place de choix.js */
const UN_VOYAGE=__UN_VOYAGE__;
/* les badges et le sac d'un autre voyage ne se mélangent pas à ceux-ci (même règle que coNote, dans choix.js) */
const NOTES='{const g=k=>{try{return localStorage.getItem(k)}catch(_){return null}},a=g("ion27:premier"),h=/[#&]k=([^&]+)/.exec(location.hash),id=h?h[1]:/[#&]v=/.test(location.hash)?"":g("ion27:k")||"",n=k=>/^ion27:(brevet|brevetof|sac|props)$/.test(k)&&id&&a&&a!==id?k+":"+id:k;return{get:k=>l.get(n(k)),set:(k,v)=>l.set(n(k),v)}}';
/* sans la 3.0, l'appli ne connaît que le voyage écrit dans son code : le publier effacerait, chez les visiteurs, celui de la base */
const APRES='\npubNow=async function(){return"La vue visiteur attend que l\'appli s\'ouvre en entier"};'+
  'setTimeout(()=>toast("Une partie de l\'appli n\'a pas pu s\'ouvrir : « Mes voyages » manque et le programme peut dater. Ferme puis rouvre l\'appli pour réessayer.",9000),1500);\n';
function sansLa3(t){const coupe=(t,a,b,par)=>{const i=t.indexOf(a),j=t.indexOf(b,i);if(i<0||j<0)throw new Error("repère absent : "+a);return t.slice(0,i)+par+t.slice(j+b.length)};
  t=t.slice(t.indexOf("\n/*@appli*/\n"));
  return coupe(coupe(t,"/*@choix*/","/*@fin-choix*/",UN_VOYAGE.replace("coLS=l=>l","coLS=l=>"+NOTES)),"/*@v3*/","/*@fin-v3*/",APRES)}

/* ---------- lancement ---------- */
pose(sessionStorage,N,null);
if(!enSecours){principal();pose(sessionStorage,N,"1");if(lit(sessionStorage,N)==="1"){location.reload();return}
  /* stockage refusé : pas de rechargement, il tournerait en rond. On fait au mieux dans cette page. */
  document.documentElement.classList.remove("second")}
window.SECOURS=false;const s=document.createElement("script");s.textContent=sansLa3(bloc.textContent);document.body.appendChild(s);window.SECOURS=true;
})();
