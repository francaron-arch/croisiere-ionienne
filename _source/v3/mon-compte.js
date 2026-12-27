//~ « Vérifier mon compte » (3.0, #395), en bas du menu du skipper.
/* ---------- mon compte ----------
   Passer la croisière en historique demande le propriétaire Google, rattaché par le code skipper. Cette vérification le
   dit d'avance, ligne par ligne. Rien n'est écrit en base ; elle répond par oui ou non et n'affiche ni n'enregistre
   adresse ou identifiant de compte. */
let CPT=null; /* dernière vérification : null, "…" (en cours), "hs" (pas de réseau), "ko" (autre échec) ou le résultat */
/* Les lignes du résultat, [texte, oui/non/illisible, que faire si non]. rec : en recette, la croisière d'essai et la vraie ont
   chacune leur propriétaire, et la base demande les deux. Fonction pure. */
function cptLignes(r,rec){const o=v=>v===1||v===true?"oui":v===0||v===false?"non":"?",ici=rec?"Recette : ":"",vrai=rec?"Vraie croisière : ":"";
  return[["Un compte Google est attaché à cet appareil",o(r.jeton.google),"Touche « Se connecter avec Google », plus haut dans ce menu (sous « Mode skipper »)."],
    ["Google donne ton adresse, vérifiée",o(r.jeton.adresse),"Reconnecte-toi avec Google, avec un compte dont l'adresse est vérifiée."],
    [ici+"ton compte est le propriétaire du voyage",o(r.ici.proprio),"Deviens skipper avec le code, puis connecte-toi avec Google."],
    [ici+"cet appareil est rattaché par le code skipper",o(r.ici.rattache),"Ouvre une fois l'appli avec ton lien skipper (celui qui contient le code)."],
    ...(rec?[[vrai+"ce même compte en est le propriétaire",o(r.vrai.proprio),"La recette et la vraie appli n'ont pas le même compte Google."],
    [vrai+"ce compte y est rattaché par le code skipper",o(r.vrai.rattache),"Ouvre une fois la vraie appli avec ton lien skipper."]]:[])]}
function cptBloc(){if(!ISSK)return"";
  let h='<h3>Mon compte</h3><button class="btn s" data-cpt>Vérifier mon compte</button>';
  if(CPT==="…")h+='<p class="hint2">Vérification en cours…</p>';
  else if(CPT==="hs")h+='<p class="hint2">Vérification impossible sans réseau. Réessaie une fois connecté.</p>';
  else if(CPT==="ko")h+='<p class="hint2">Vérification impossible pour l\'instant'+(window.DEMO||!ST||!ST.jeton?" : elle demande la vraie base, pas le mode démo.":". Réessaie dans un instant.")+'</p>';
  else if(CPT){const L=cptLignes(CPT,!!window.RECETTE),ok=L.every(l=>l[1]==="oui");
    h+='<ul class="cptl">'+L.map(l=>'<li class="'+(l[1]==="oui"?"ok":"ko")+'">'+(l[1]==="oui"?"✅":l[1]==="non"?"❌":"❔")+" "+esc(l[0])+" : <b>"+l[1]+"</b>"+(l[1]==="non"?'<br><span class="hint2">'+esc(l[2])+"</span>":"")+"</li>").join("")+"</ul>"+
      '<p class="hint2">'+(ok?"Tout est bon : ce compte pourra passer un voyage en historique.":"Règle les lignes à « non » dans l'ordre, puis vérifie à nouveau.")+"</p>"}
  return h}
/* le menu du skipper, avec ce bloc à la fin */
const cptTSkipper=tSkipper;
/* tSkipper est une fonction de la page (menu-skipper.js) : enveloppée ici, comme dans les autres fichiers des voyages. */
// eslint-disable-next-line no-func-assign
tSkipper=function(){return cptTSkipper()+(CV.vue?"":cptBloc())}; /* pas sous les écrans du voyage (contenu-ecran.js) */
async function cptVerifie(){if(CPT==="…")return; /* déjà en cours */
  if(!navigator.onLine){CPT="hs";renderCrew();return}
  if(!ST||!ST.jeton){CPT="ko";renderCrew();return}
  CPT="…";renderCrew();
  try{const vrai=window.RECETTE?ST.chefDe(TK):null; /* TK : la clé du lien, celle de la vraie croisière ; la recette est « rec_ » + cette clé */
    const[jeton,ici,v]=await Promise.all([ST.jeton(),ST.chefDe(),vrai]);CPT={jeton,ici,vrai:v}}
  /* on ne note que le code de l'erreur : jamais son texte, qui pourrait nommer un compte */
  catch(e){console.warn("compte",e&&e.code||"erreur");CPT=navigator.onLine?"ko":"hs"}
  if(CT==="skipper")renderCrew()}
$("crewP").addEventListener("click",e=>{if(e.target.closest("[data-cpt]"))cptVerifie()});
