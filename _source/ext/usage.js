//~ Mesure d'usage : vingt gestes en totaux par semaine, sans nom ni téléphone.

/* ---------- mesure d'usage (#179) ----------
   La première fois de la semaine qu'un geste est fait ici, on ajoute 1 à un total commun à tout l'équipage
   (trips/<voyage>/usage/<lundi>). On n'écrit ni qui, ni quel téléphone, ni l'heure. Le repère « déjà compté »
   reste sur ce téléphone et ne vaut que pour la semaine. L'appli ne relit jamais ces totaux.
   Pas comptés : le skipper connecté, le visiteur, et tout téléphone dont on ne sait pas s'il est au skipper.
   Rien de ceci ne doit gêner : ni message, ni erreur, ni échec affiché. Liste des gestes : firestore.rules. */
const USQ=new Map();let USOK=false;
/* la recette et la démo ont leurs repères : un essai n'empêche pas de compter dans la vraie appli */
const usKey=n=>"ion27:"+n+":"+(ST.mode==="local"?"demo:":"")+tripPath(TK,!!window.RECETTE);
/* À la fin de skInit, et dès qu'on devient skipper : ce téléphone est-il compté ? (usageSur, core.js) */
function usageRole(owner){try{const k=usKey("passk"),s=usageSur(owner,UID,ISSK,LS.get(k)==="1");
  LS.set(k,s?"1":null);USOK=s;if(!s)USQ.clear();else usageEnvoi()}catch(_){}}
function usage(g){try{if(VIS||!TK||ISSK)return;const s=lundiDe(now());USQ.set(s+g,[s,g]);usageEnvoi()}catch(_){}}
function usageEnvoi(){if(!USOK||ISSK||UNDECL||!ST||!ST.plus)return; /* ST.plus absent : fb.js d'une version d'avant */
  if(LS.get(usKey("passk"))!=="1"){USQ.clear();return} /* devenu skipper dans un autre onglet */
  const k=usKey("us");
  for(const[s,g]of USQ.values()){let m=null;try{m=JSON.parse(LS.get(k))}catch(_){}
    const n=usageDu(m,s,g);if(!n)continue;
    /* téléphone qui ne garde rien (stockage plein ou bloqué) : on ne compte pas, plutôt que compter chaque fois */
    const t=JSON.stringify(n);LS.set(k,t);if(LS.get(k)===t)ST.plus("usage",s,g)}
  USQ.clear()}
usage("ouverte");if(isStandalone())usage("icone");
/* appli jamais fermée : revenir dessus la semaine suivante compte aussi */
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){usage("ouverte");if(isStandalone())usage("icone")}});
/* Écrans ouverts en touchant : on regarde ce qui est affiché juste après le toucher. Ainsi une synchro qui redessine,
   ne compte pas. Météo et Résas s'affichent aussi sans qu'on les demande (première rubrique de leur groupe,
   ou de la période) : il faut les avoir choisies, ou avoir touché quelque chose dans les résas. */
addEventListener("click",e=>{const t=e.target&&e.target.closest?e.target:null;if(!t)return;
  const lien=t.closest("a[href]"),resas=t.closest('[data-ct="docs"],[data-vu="docs"],[data-todo^="vol"]')||(CT==="docs"&&t.closest("#crB"));
  if(t.closest('[data-meteo],#itabs [data-t="meteo"]'))usage("meteo");
  if(t.closest("[data-newsok]"))usage("annonce");
  if(lien&&/(^|\.)(navily|windy|meteoconsult)\.(com|fr)$/.test(lien.hostname))usage("lien");
  setTimeout(()=>{
    if($("infoP").classList.contains("on")){const o=document.querySelector("#itabs [data-t].on"),v=o&&o.dataset.t;if(v==="sac")usage("sac");if(v==="carnet")usage("carnet")}
    if($("crewP").classList.contains("on")){usage("equipage");if(CT==="bring")usage("apporte");if(CT==="docs"&&resas)usage("resas")}},0)},true);
