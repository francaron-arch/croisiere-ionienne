//~ Mesure d'usage : trente-trois gestes en totaux par semaine, sans nom ni téléphone.

/* ---------- mesure d'usage (#179) ----------
   La première fois de la semaine qu'un geste est fait ici, on ajoute 1 à un total commun à tout l'équipage
   (trips/<voyage>/usage/<lundi>). On n'écrit ni qui, ni quel téléphone, ni l'heure. Le repère « déjà compté »
   reste sur ce téléphone et ne vaut que pour la semaine. Seul l'écran « Ce qui sert » du skipper les relit, semaine close par semaine close (ext/usage-ecran.js).
   Pas comptés : le skipper connecté (mode équipier compris, #297), le visiteur, et tout téléphone dont on ne sait pas s'il est au skipper.
   Rien de ceci ne doit gêner : ni message, ni erreur, ni échec affiché. Liste des gestes : firestore.rules. Trois sont déduits du repère (v2, revenu, jours3 : usageDu, core.js). */
const USQ=new Map();let USOK=false;
/* la recette et la démo ont leurs repères : un essai n'empêche pas de compter dans la vraie appli */
const usKey=n=>"ion27:"+n+":"+(ST.mode==="local"?"demo:":"")+tripPath(TK,!!window.RECETTE);
/* À la fin de skInit, et dès qu'on devient skipper : ce téléphone est-il compté ? (usageSur, core.js) */
function usageRole(owner){try{const k=usKey("passk"),s=usageSur(owner,UID,ISSK,LS.get(k)==="1");
  LS.set(k,s?"1":null);USOK=s;if(!s)USQ.clear();else usageEnvoi()}catch(_){}}
/* Le jour (0 = lundi, en UTC comme la semaine) reste sur le téléphone : il sert à compter trois jours différents. */
function usage(g){try{if(VIS||!TK||ISSK||EQ)return;const t=now(),s=lundiDe(t),j=g==="ouverte"?(new Date(t).getUTCDay()+6)%7:null;USQ.set(s+g+j,[s,g,j]);usageEnvoi()}catch(_){}}
function usageEnvoi(){if(!USOK||ISSK||UNDECL||!ST||!ST.plus)return; /* ST.plus absent : fb.js d'une version d'avant */
  if(LS.get(usKey("passk"))!=="1"){USQ.clear();return} /* devenu skipper dans un autre onglet */
  const k=usKey("us");
  for(const[s,g,j]of USQ.values()){let m=null;try{m=JSON.parse(LS.get(k))}catch(_){}
    const n=usageDu(m,s,g,j);if(!n)continue;
    /* téléphone qui ne garde rien (stockage plein ou bloqué) : on ne compte pas, plutôt que compter chaque fois */
    const t=JSON.stringify(n.m);LS.set(k,t);if(LS.get(k)===t)n.plus.forEach(x=>ST.plus("usage",s,x))}
  USQ.clear()}
/* Sert-elle sans réseau ? Le téléphone dit seulement s'il n'a aucune connexion : un réseau muet n'est pas vu.
   L'ajout attend dans la file de la base et part au retour du réseau. */
function usageReseau(){if(navigator.onLine===false)usage("hors_reseau")}
function usageOuverte(){usage("ouverte");if(isStandalone())usage("icone");usageReseau()}
usageOuverte();
/* appli jamais fermée : revenir dessus la semaine suivante, ou un autre jour, compte aussi */
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")usageOuverte()});
addEventListener("offline",()=>{if(document.visibilityState==="visible")usageReseau()});
/* Rubriques d'Infos : comptées quand on les choisit, pas quand elles s'affichent d'office. Appels écrits un à un :
   Urgences et Sécurité ne peuvent pas partir par erreur. */
const USRUB={voyage:()=>usage("voyage"),bateau:()=>usage("bateau"),budget:()=>usage("budget"),rythme:()=>usage("rythme"),eau:()=>usage("eau")};
/* Écrans ouverts en touchant : on regarde ce qui est affiché juste après le toucher. Ainsi une synchro qui redessine
   ne compte pas. Météo et Résas s'affichent aussi sans qu'on les demande (première rubrique de leur groupe,
   ou de la période) : il faut les avoir choisies, ou avoir touché quelque chose dans les résas. */
addEventListener("click",e=>{const t=e.target&&e.target.closest?e.target:null;if(!t)return;
  const lien=t.closest("a[href]"),resas=t.closest('[data-ct="docs"],[data-vu="docs"]')||(CT==="docs"&&t.closest("#crB"));
  if(t.closest('[data-meteo],#itabs [data-t="meteo"]'))usage("meteo");
  const rub=t.closest("#itabs [data-t]");if(rub&&Object.prototype.hasOwnProperty.call(USRUB,rub.dataset.t)) /* pas Object.hasOwn : absent avant iOS 15.4 */USRUB[rub.dataset.t]();
  if(t.closest("[data-newsok]"))usage("annonce");
  if(lien&&/(^|\.)google\.com$/.test(lien.hostname)&&lien.pathname.startsWith("/maps"))usage("gmaps");
  if(lien&&/(^|\.)(navily|windy|meteoconsult)\.(com|fr)$/.test(lien.hostname))usage("lien");
  setTimeout(()=>{
    /* vue liste : comptée quand on s'en sert, pas tant qu'elle reste derrière l'accueil ou un panneau */
    if(liste()&&$("splash").classList.contains("off")&&!$("infoP").classList.contains("on")&&!$("crewP").classList.contains("on"))usage("liste");
    if($("infoP").classList.contains("on")){const o=document.querySelector("#itabs [data-t].on"),v=o&&o.dataset.t;if(v==="sac")usage("sac");if(v==="carnet")usage("carnet")}
    if($("crewP").classList.contains("on")){usage("equipage");if(CT==="bring")usage("apporte");if(CT==="docs"&&resas)usage("resas")}},0)},true);
