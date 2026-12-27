//~ Écran d'essai de la 3.0 (#32, #395) : « Essayer la 3.0 » et « Vérifier mon compte », dans le menu du skipper de la recette.
/* un « retour » de l'appli (état gardé) vers une adresse d'avant ne la rallume pas ; un lien touché, lui, n'a pas d'état */
addEventListener("popstate",e=>{if(e.state&&!V3&&/[#&]v3=1(&|$)/.test(location.hash))v3Eteint()});
/* ---------- la 3.0 à l'essai ----------
   Ce fichier n'existe que dans la recette. Il ajoute un bloc au menu du skipper sans toucher au code des
   versions 2.x : il enveloppe tSkipper(). Rien n'est écrit en base. La vérification répond par oui ou non ;
   elle n'affiche et n'enregistre ni adresse ni identifiant de compte. */
let V3ETEINT=false; /* « Ne plus essayer la 3.0 » en cours : un seul à la fois */
let V3CPT=null; /* dernière vérification : null, "…" (en cours), "hs" (pas de réseau), "ko" (autre échec) ou le résultat */
/* Les lignes du résultat, [texte, oui/non/illisible, que faire si non]. Fonction pure. */
function v3Lignes(r){const o=v=>v===1||v===true?"oui":v===0||v===false?"non":"?";
  return[["Un compte Google est attaché à cet appareil",o(r.jeton.google),"Touche « Se connecter avec Google », plus haut dans ce menu (sous « Mode skipper »)."],
    ["Google donne ton adresse, vérifiée",o(r.jeton.adresse),"À signaler dans le fil : la 3.0 demandera alors de se reconnecter avec Google."],
    ["Recette : ton compte est le propriétaire du voyage",o(r.rec.proprio),"Dans la recette, deviens skipper avec le code, puis connecte-toi avec Google."],
    ["Recette : cet appareil est rattaché par le code skipper",o(r.rec.rattache),"Ouvre une fois la recette avec ton lien skipper (celui qui contient le code)."],
    ["Vrai voyage : ce même compte en est le propriétaire",o(r.vrai.proprio),"À signaler dans le fil : la recette et la vraie appli n'ont pas le même compte Google."],
    ["Vrai voyage : ce compte y est rattaché par le code skipper",o(r.vrai.rattache),"À signaler dans le fil : il faudra y redonner le code skipper une fois."]]}
function v3Bloc(){if(!ISSK)return"";
  let h='<h3>Version 3.0 (à l\'essai)</h3><p class="hint2">'+(V3?"Tu essaies la 3.0 sur cet appareil. Rien ne change pour l'équipage.":"Les écrans de la 3.0 sont éteints sur cet appareil.")+'</p>'+
    '<button class="btn s" data-v3t>'+(V3?"Ne plus essayer la 3.0":"Essayer la 3.0")+'</button>';
  if(!V3)return h;
  h+=' <button class="btn s" data-v3c>Vérifier mon compte</button>';
  if(V3CPT==="…")h+='<p class="hint2">Vérification en cours…</p>';
  else if(V3CPT==="hs")h+='<p class="hint2">Vérification impossible sans réseau. Réessaie une fois connecté.</p>';
  else if(V3CPT==="ko")h+='<p class="hint2">Vérification impossible pour l\'instant'+(window.DEMO||!ST||!ST.jeton?" : elle demande la vraie base, pas le mode démo.":". Réessaie dans un instant.")+'</p>';
  else if(V3CPT){const L=v3Lignes(V3CPT),ok=L.every(l=>l[1]==="oui");
    h+='<ul class="v3l">'+L.map(l=>'<li class="'+(l[1]==="oui"?"ok":"ko")+'">'+(l[1]==="oui"?"✅":l[1]==="non"?"❌":"❔")+" "+esc(l[0])+" : <b>"+l[1]+"</b>"+(l[1]==="non"?'<br><span class="hint2">'+esc(l[2])+"</span>":"")+"</li>").join("")+"</ul>"+
      '<p class="hint2">'+(ok?"Tout est bon : ce compte pourra passer un voyage en historique.":"Dis-moi dans le fil quelles lignes sont à « non ».")+"</p>"}
  return h}
/* le menu du skipper, avec le bloc de la 3.0 à la fin */
const v3TSkipper=tSkipper;
/* tSkipper est une fonction de la page (menu-skipper.js) : on la remplace ici plutôt que d'y écrire une ligne
   pour la 3.0, qui partirait dans la vraie appli. */
// eslint-disable-next-line no-func-assign
tSkipper=function(){return v3TSkipper()+(CV.vue?"":v3Bloc())}; /* pas sous les écrans du voyage (contenu-ecran.js) */
async function v3Verifier(){if(V3CPT==="…")return; /* déjà en cours */
  if(!navigator.onLine){V3CPT="hs";renderCrew();return}
  if(!ST||!ST.jeton){V3CPT="ko";renderCrew();return}
  V3CPT="…";renderCrew();
  try{const vrai=TK; /* la clé du lien : le vrai voyage, dont la recette est « rec_ » + cette clé */
    const[jeton,rec,v]=await Promise.all([ST.jeton(),ST.chefDe(),ST.chefDe(vrai)]);V3CPT={jeton,rec,vrai:v}}
  /* on ne note que le code de l'erreur : jamais son texte, qui pourrait nommer un compte */
  catch(e){console.warn("v3",e&&e.code||"erreur");V3CPT=navigator.onLine?"ko":"hs"}
  if(CT==="skipper")renderCrew()}
$("crewP").addEventListener("click",e=>{
  if(e.target.closest("[data-v3t]")){
    const bascule=()=>{try{if(V3)v3Eteint();else localStorage.setItem("ion27:v3","1")}catch(_){toast("Impossible de retenir ce choix sur cet appareil");return}location.reload()};
    /* Éteindre la 3.0 ferme d'abord la connexion des voyages passés (#395) : sinon sa session Google resterait
       sur le téléphone, sans plus aucun bouton pour en sortir. On attend qu'elle soit ouverte pour la fermer
       (5 s au plus) ; si ça rate, la 3.0 reste allumée et on le dit. */
    if(V3&&ST&&ST.ouvrirVoyages){if(V3ETEINT)return;V3ETEINT=true;
      /* vyQuitte demande l'accord si des voyages sont gardés, puis les efface (voyage-partage.js) */
      let mi=0;Promise.race([ST.ouvrirVoyages(),new Promise((_,non)=>{mi=setTimeout(non,5000)})]).then(B=>{clearTimeout(mi);return vyQuitte(B,true)}).then(ok=>{if(ok)bascule();else V3ETEINT=false},()=>{V3ETEINT=false;toast("Impossible de fermer la connexion des voyages passés. Réessaie dans un instant.")})}
    else bascule();return}
  if(e.target.closest("[data-v3c]"))v3Verifier()});
