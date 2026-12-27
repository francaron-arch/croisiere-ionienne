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
    [ici+"cet appareil est rattaché par le code skipper",o(r.ici.rattache),"Ne se refait pas une fois le propriétaire enregistré. Sans effet pour l'équipage."],
    ...(rec?[[vrai+"ce même compte en est le propriétaire",o(r.vrai.proprio),"Normal si cette recette n'a pas la même clé que la vraie appli."],
    [vrai+"ce compte y est rattaché par le code skipper",o(r.vrai.rattache),"Normal si cette recette n'a pas la même clé que la vraie appli."]]:[])]}
/* Ce que la base regarde vraiment avant de laisser créer ou importer un voyage (#469), condition par condition :
   [texte, oui/non/?, que faire si non]. d : ce qu'on a lu (null : voyages passés pas encore ouverts) ; memes :
   c'est le compte de la croisière (1, 0, -1). rec : dans la recette (le conseil change). d : {google, fiche (-2 : autre compte, non lue), rec, nommee, vraie}. Fonction pure. */
function cptCreer(d,memes,rec){const o=v=>v===1?"oui":v===0?"non":"?",
    V=rec?"La recette la remet d'elle-même quand tu touches « Importer un voyage », si la vraie appli est ouverte en skipper sur ce téléphone. Touche-le, puis vérifie à nouveau ici.":"Rouvre l'appli en skipper, avec du réseau et un lien visiteur actif. Attends dix secondes, puis vérifie à nouveau ici.",
    R="Ce rattachement ne se refait pas depuis l'appli : envoie cette capture.";
  if(!d)return[["Voyages passés : connexion ouverte","?","Ouvre « Mes voyages », connecte-toi avec Google, puis reviens vérifier."]];
  const L=[["Voyages passés : connecté avec Google",o(d.google),"Dans « Mes voyages », connecte-toi avec Google."],
    ["Voyages passés : même compte que la croisière",o(memes),"Dans « Mes voyages », change de compte : prends celui du skipper."],
    ["Ta fiche de skipper existe et nomme une croisière",o(d.fiche),V]];
  if(d.fiche===-2)L.pop(); /* un autre compte : la ligne du dessus dit déjà ce qui bloque */
  if(d.fiche===1){const n=d.nommee||{},v=d.vraie,q="La croisière qu'elle nomme"+(d.rec?" (une recette)":"");
    L.push([q+" : tu en es le propriétaire",o(n.proprio),V],[q+" : ce compte y est rattaché par le code",o(n.rattache),d.rec?V:R]);
    if(d.rec)L.push(["Sa vraie croisière : tu en es le propriétaire",o(v&&v.proprio),V],["Sa vraie croisière : ce compte y est rattaché par le code",o(v&&v.rattache),V])}
  return L}
function cptBloc(){if(!ISSK)return"";
  let h='<h3>Mon compte</h3><button class="btn s" data-cpt>Vérifier mon compte</button>';
  if(CPT==="…")h+='<p class="hint2">Vérification en cours…</p>';
  else if(CPT==="hs")h+='<p class="hint2">Vérification impossible sans réseau. Réessaie une fois connecté.</p>';
  else if(CPT==="ko")h+='<p class="hint2">Vérification impossible pour l\'instant'+(window.DEMO||!ST||!ST.jeton?" : elle demande la vraie base, pas le mode démo.":". Réessaie dans un instant.")+'</p>';
  else if(CPT){const L=cptLignes(CPT,!!window.RECETTE),ok=L.every(l=>l[1]==="oui");
    h+='<h4>Pour passer cette croisière en historique</h4><ul class="cptl">'+L.map(l=>'<li class="'+(l[1]==="oui"?"ok":"ko")+'">'+(l[1]==="oui"?"✅":l[1]==="non"?"❌":"❔")+" "+esc(l[0])+" : <b>"+l[1]+"</b>"+(l[1]==="non"?'<br><span class="hint2">'+esc(l[2])+"</span>":"")+"</li>").join("")+"</ul>"+
      '<p class="hint2">'+(ok?"Tout est bon : ce compte pourra passer cette croisière en historique.":"Un « non » ici n'empêche que de passer cette croisière en historique.")+"</p>"
    /* la création de voyages, à part : elle peut marcher avec des « non » au-dessus (recette ouverte sur une autre clé que la vraie appli) */
    const C=cptCreer(CPT.creer,CPT.memes,!!window.RECETTE),bon=C.every(l=>l[1]==="oui");
    h+='<h4>Pour créer ou importer un voyage</h4><ul class="cptc">'+C.map(l=>'<li class="'+(l[1]==="oui"?"ok":"ko")+'">'+(l[1]==="oui"?"✅":l[1]==="non"?"❌":"❔")+" "+esc(l[0])+" : <b>"+l[1]+"</b>"+(l[1]==="oui"?"":'<br><span class="hint2">'+esc(l[1]==="non"||C.length===1?l[2]:"Illisible pour l'instant : vérifie à nouveau.")+"</span>")+"</li>").join("")+"</ul>"+
      '<p class="hint2">'+(bon?"La base doit accepter la création d'un voyage. Si un import est encore refusé, envoie cette capture.":C.length>1?"La première de ces lignes qui ne dit pas « oui » est ce qui bloque la création.":"")+"</p>"}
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
    /* la connexion des voyages passés, à part : c'est elle qui crée un voyage ; connue seulement une fois « Mes voyages » ouvert */
    const B=ST.voyages||null,m=B&&B.moi?B.moi():null,u=m?m.uid:"";
    const[jeton,ici,v,f]=await Promise.all([ST.jeton(),ST.chefDe(),vrai,u&&ST.ficheChef?ST.ficheChef():null]);
    /* la fiche et les droits sont lus par la connexion de la croisière : ils ne valent pour les voyages passés que si c'est le même compte */
    CPT={jeton,ici,vrai:v,creer:u?Object.assign({google:m.google?1:0},u===ST.uid&&f?f:{fiche:-2}):null,memes:u?(u===ST.uid?1:0):-1}}
  /* on ne note que le code de l'erreur : jamais son texte, qui pourrait nommer un compte */
  catch(e){console.warn("compte",e&&e.code||"erreur");CPT=navigator.onLine?"ko":"hs"}
  if(CT==="skipper")renderCrew()}
$("crewP").addEventListener("click",e=>{if(e.target.closest("[data-cpt]"))cptVerifie()});
