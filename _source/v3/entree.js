//~ La 3.0 en préparation (#32, #33) : dans la seule appli de recette, jamais dans la vraie appli ni dans la démo.
/* « &v3=1 » à la fin d'un lien l'allume sur un téléphone sans menu du skipper (équipier, visiteur), « &v3=0 » l'éteint (#440) */
{const m=/[#&]v3=([01])(&|$)/.exec(location.hash);if(m)try{if(m[1]==="1")localStorage.setItem("ion27:v3","1");else localStorage.removeItem("ion27:v3")}catch(_){/* stockage refusé */}}
/* Éteinte tant qu'on n'a pas touché « Essayer la 3.0 » (le bouton arrive avec le premier écran de la 3.0) :
   les essais des versions 2.x ne sont pas brouillés. Tout écran de la 3.0 commence par tester V3. */
/* éteindre : l'adresse d'un lien reçu porte « &v3=1 », qui rallumerait la 3.0 au rechargement */
function v3Eteint(){localStorage.removeItem("ion27:v3");history.replaceState(history.state,"",location.pathname+location.search+location.hash.replace(/([#&])v3=1(?=&|$)/,(m,a)=>a==="#"?"#":""))}
const V3=(()=>{try{return localStorage.getItem("ion27:v3")==="1"}catch(_){return false}})(); /* stockage refusé : la 3.0 reste éteinte */
/* allumée, cela se voit sur tous les écrans (pastille en bas à gauche) : on ne valide pas une 2.x avec la 3.0 allumée sans le savoir */
if(V3)document.documentElement.classList.add("v3on");
/* Le journal de débogage de l'appli (app.html) range dans le téléphone tout avertissement de la console, et ne
   masque que les chemins de la croisière. Quand une écriture d'un voyage passé échoue, la bibliothèque Firebase
   écrit dans la console le chemin (voyage, fiche d'accès) et la requête, donc l'adresse de la personne désignée :
   ces messages sont remplacés ici (de même pour la création d'un voyage : la requête refusée porterait le code skipper), avant d'atteindre le journal (aussi une requête de liste, qui nomme le dossier
   sans barre). Un message illisible est masqué aussi. Limite connue : une erreur non rattrapée (événements « error »
   et « unhandledrejection » de app.html) ne passe pas par la console ; l'accès aux voyages rattrape tout pour cela. */
["log","info","debug","warn","error"].forEach(m=>{const f=console[m];if(typeof f!=="function")return;
  console[m]=function(...a){let t;try{t=a.map(x=>typeof x==="string"?x:x instanceof Error?x.name+" "+x.message+" "+(x.stack||""):JSON.stringify(x)).join(" ")}catch(_){t="voyages/"}
    return/(voyages|acces|declares)\/|\/(skkey|skdev)|collectionId\W{1,4}(voyages|acces)/.test(t)?f.call(console,"v3 : message de la base masqué (voyages passés)"):f.apply(console,a)}});
