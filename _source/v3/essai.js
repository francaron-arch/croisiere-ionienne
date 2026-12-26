//~ Écran d'essai de la 3.0 (#32, #395) : « Essayer la 3.0 » et « Vérifier mon compte », dans le menu du skipper de la recette.
/* ---------- la 3.0 à l'essai ----------
   Ce fichier n'existe que dans la recette. Il ajoute un bloc au menu du skipper sans toucher au code des
   versions 2.x : il enveloppe tSkipper(). Rien n'est écrit en base. La vérification répond par oui ou non ;
   elle n'affiche et n'enregistre ni adresse ni identifiant de compte. */
let V3CPT=null; /* dernière vérification : null, "…" (en cours), "hs" (pas de réseau) ou le résultat */
/* Les lignes du résultat, [texte, oui/non/illisible, que faire si non]. Fonction pure. */
function v3Lignes(r){const o=v=>v===1||v===true?"oui":v===0||v===false?"non":"?";
  return[["Un compte Google est attaché à cet appareil",o(r.jeton.google),"Connecte-toi avec Google, dans « Compte du skipper » ci-dessus."],
    ["Google donne ton adresse, vérifiée",o(r.jeton.adresse),"À me signaler : la 3.0 te demandera alors de te reconnecter avec Google."],
    ["Recette : ton compte est le propriétaire du voyage",o(r.rec.proprio),"Dans la recette, deviens skipper avec le code, puis connecte-toi avec Google."],
    ["Recette : cet appareil est rattaché par le code skipper",o(r.rec.rattache),"Ouvre une fois la recette avec ton lien skipper (celui qui contient le code)."],
    ["Vrai voyage : ce même compte en est le propriétaire",o(r.vrai.proprio),"À me signaler : la recette et la vraie appli n'ont pas le même compte Google."],
    ["Vrai voyage : ce compte y est rattaché par le code skipper",o(r.vrai.rattache),"À me signaler : il faudra y redonner le code une fois."]]}
function v3Bloc(){if(!ISSK)return"";
  let h='<h3>Version 3.0 (à l\'essai)</h3><p class="hint2">'+(V3?"Tu essaies la 3.0 sur cet appareil. Rien ne change pour l'équipage.":"Les écrans de la 3.0 sont éteints sur cet appareil.")+'</p>'+
    '<button class="btn s sm" data-v3t>'+(V3?"Ne plus essayer la 3.0":"Essayer la 3.0")+'</button>';
  if(!V3)return h;
  h+=' <button class="btn s sm" data-v3c>Vérifier mon compte</button>';
  if(V3CPT==="…")h+='<p class="hint2">Vérification en cours…</p>';
  else if(V3CPT==="hs")h+='<p class="hint2">Vérification impossible sans réseau. Réessaie une fois connecté.</p>';
  else if(V3CPT){const L=v3Lignes(V3CPT),ok=L.every(l=>l[1]==="oui");
    h+='<ul class="v3l">'+L.map(l=>'<li class="'+(l[1]==="oui"?"ok":"ko")+'">'+(l[1]==="oui"?"✅":l[1]==="non"?"❌":"❔")+" "+esc(l[0])+" : <b>"+l[1]+"</b>"+(l[1]==="non"?'<br><span class="hint2">'+esc(l[2])+"</span>":"")+"</li>").join("")+"</ul>"+
      '<p class="hint2">'+(ok?"Tout est bon : ce compte pourra passer un voyage en historique.":"Dis-moi dans le fil quelles lignes sont à « non ».")+"</p>"}
  return h}
/* le menu du skipper, avec le bloc de la 3.0 à la fin */
const v3TSkipper=tSkipper;
/* tSkipper est une fonction de la page (menu-skipper.js) : on la remplace ici plutôt que d'y écrire une ligne
   pour la 3.0, qui partirait dans la vraie appli. */
// eslint-disable-next-line no-func-assign
tSkipper=function(){return v3TSkipper()+v3Bloc()};
async function v3Verifier(){if(!ST||!ST.jeton||!navigator.onLine){V3CPT="hs";renderCrew();return}
  V3CPT="…";renderCrew();
  try{const vrai=TK; /* la clé du lien : le vrai voyage, dont la recette est « rec_ » + cette clé */
    V3CPT={jeton:await ST.jeton(),rec:await ST.chefDe(),vrai:await ST.chefDe(vrai)}}
  catch(e){console.warn("v3",e);V3CPT="hs"}
  if(CT==="skipper")renderCrew()}
$("crewP").addEventListener("click",e=>{
  if(e.target.closest("[data-v3t]")){if(V3)localStorage.removeItem("ion27:v3");else localStorage.setItem("ion27:v3","1");location.reload();return}
  if(e.target.closest("[data-v3c]"))v3Verifier()});
