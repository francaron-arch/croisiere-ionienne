//~ Voyages passés (3.0, #395) : « qui peut lire », dans le menu du skipper de la recette quand la 3.0 est à l'essai.
/* ---------- qui peut lire un voyage passé ----------
   Sommaire : état de l'écran · vaMessage (que dire d'une erreur) · vaHtml (le bloc, fonction pure) · gestes.
   Le skipper se connecte avec Google dans la connexion À PART des voyages (ST.voyages, _source/v3/fb/), choisit
   un de ses voyages, désigne une personne par son adresse ou la retire. Une personne désignée y voit aussi les
   voyages qu'on lui a ouverts, et seulement ceux-là.
   Les adresses : celle du compte connecté n'est montrée qu'à lui ; celles des personnes désignées ne sont lues
   que par le propriétaire du voyage. Aucune n'est écrite dans un journal, ni rangée par l'appli sur le téléphone ;
   seule la session Google de Firebase y reste, jusqu'à « Se déconnecter » (ou « Ne plus essayer la 3.0 »).
   Ce fichier n'existe que dans la recette et ne fait rien tant que la 3.0 n'est pas à l'essai (V3). */
/* etat : null, "…", ou un code d'erreur ; pour : le compte dont viennent liste et accès ; remis : dernière adresse
   retirée, à remettre d'un geste ; saisie : l'adresse en cours de frappe (le bloc est redessiné souvent) */
const VA={etat:null,liste:null,v:null,acces:null,remis:null,saisie:"",pour:"",occupe:false,ecoute:false};
function vaBase(){return typeof ST==="object"&&ST&&ST.voyages||null}
function vaOublie(){VA.liste=null;VA.v=null;VA.acces=null;VA.remis=null;VA.saisie=""}
/* ce qu'on dit à la personne pour chaque code d'erreur : toujours quoi faire, jamais le détail de la base */
function vaMessage(c){
  return c==="unavailable"?"Pas de réseau : rien n'a changé. Réessaie une fois connecté.":
    c==="timeout"?"Pas de réponse à temps : touche « Actualiser » pour voir si c'est passé.":
    c==="permission-denied"?"La base a refusé. Vérifie que tu es connecté avec le bon compte Google.":
    c==="adresse"?"Ce n'est pas une adresse e-mail (lettres sans accent, chiffres, un seul @).":
    c==="popup-closed-by-user"||c==="cancelled-popup-request"||c==="user-cancelled"?"Fenêtre Google fermée : rien n'a changé.":
    c==="popup-blocked"?"Le téléphone a bloqué la fenêtre Google. Autorise-la, puis réessaie.":
    "Ça n'a pas marché. Réessaie dans un instant."}
/* Le bloc. E : état (VA) ; I : {ouvrable : la base sait ouvrir les voyages, base : c'est fait, lie : l'appareil a
   un compte Google dans « Mode skipper », moi : {google, adresse}, compte : l'adresse du compte connecté, rec :
   recette ou non} ; e : fonction qui protège un texte (esc de la page). Fonction pure. */
function vaHtml(E,I,e){
  let h="<h3>Voyages passés : qui peut lire</h3>";const err=E.etat&&E.etat!=="…"?'<p class="hint2 vaErr" role="status">'+e(vaMessage(E.etat))+"</p>":"";
  if(!I.base&&!I.ouvrable)return h+'<p class="hint2">Indisponible ici : il faut la vraie base, pas le mode démo.</p>';
  if(E.etat==="…")return h+'<p class="hint2" role="status">Un instant…</p>';
  if(!I.base)return h+'<p class="hint2">La connexion des voyages passés n\'est pas encore ouverte.</p><button class="btn s" data-va="ou">Ouvrir</button>'+err;
  const moi=I.moi||{};
  if(!moi.google){
    /* Se connecter ici AVANT d'avoir relié Google dans « Mode skipper » créerait un second compte : relier ensuite
       ferait changer l'appareil d'identité, et le code skipper serait à redonner. */
    if(!I.lie)return h+'<p class="hint2">Connecte-toi d\'abord avec Google dans « Mode skipper », plus haut dans ce menu. Reviens ensuite ici, avec le même compte.</p>';
    return h+'<p class="hint2">Les voyages passés ont leur propre connexion. Elle ne change rien à ta place dans la croisière. Prends le même compte Google que dans « Mode skipper ».</p>'+
      '<button class="btn s" data-va="co">Se connecter avec Google</button>'+err}
  h+='<p class="hint2">Connecté pour les voyages passés avec <b>'+e(I.compte||"un compte sans adresse")+'</b>.</p>'+
    '<button class="btn s" data-va="ch">Changer de compte</button> <button class="btn s" data-va="de">Se déconnecter</button>';
  if(!moi.adresse)h+='<p class="hint2 vaErr">Google ne donne pas d\'adresse vérifiée pour ce compte : il ne pourra rien lire.</p>';
  if(!E.liste)return h+err+'<p><button class="btn s" data-va="li">Voir mes voyages passés</button></p>';
  const miens=E.liste.filter(f=>f.mien),ouverts=E.liste.filter(f=>!f.mien);
  h+=' <button class="btn s" data-va="li">Actualiser</button>'+err;
  if(ouverts.length)h+="<h4>On t'a ouvert</h4><ul class=\"val\">"+ouverts.map(f=>"<li>"+e(f.titre||"Voyage sans titre")+"</li>").join("")+"</ul>";
  h+="<h4>Tes voyages</h4>";
  if(!miens.length)h+='<p class="hint2">Aucun voyage passé à toi ici.</p>'+(I.rec?'<button class="btn s" data-va="inv">Créer un voyage inventé (essai)</button>':"");
  else h+='<div class="vav">'+miens.map(f=>'<button class="btn s" data-va="v" data-id="'+e(f.id)+'" aria-pressed="'+(E.v===f.id)+'">'+e(f.titre||"Voyage sans titre")+"</button>").join(" ")+"</div>";
  const v=miens.find(f=>f.id===E.v);
  if(v&&E.acces){
    h+="<h4>Qui peut lire « "+e(v.titre||"ce voyage")+" »</h4>"+
      (E.acces.length?'<ul class="val">'+E.acces.map(a=>"<li><span>"+e(a.a)+'</span> <button class="btn s" data-va="ret" data-id="'+e(a.id)+'" aria-label="Retirer '+e(a.a)+'">Retirer</button></li>').join("")+"</ul>":'<p class="hint2">Personne pour l\'instant : toi seul le vois.</p>')+
      (E.remis?'<p class="hint2">Accès retiré. <button class="btn s" data-va="rem">Remettre</button></p>':"")+
      '<p><label for="vaMel">Adresse Google de la personne</label><br><input id="vaMel" type="email" inputmode="email" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="254" value="'+e(E.saisie||"")+'"> <button class="btn s" data-va="add">Désigner</button></p>'+
      '<p class="hint2">Elle se connecte avec Google, avec cette adresse précise. Elle voit ce voyage et pas les autres, et jamais les adresses des autres personnes.</p>'}
  return h}
/* le menu du skipper : le bloc s'ajoute après celui de la 3.0 à l'essai (essai.js), seulement 3.0 allumée */
const vaTSkipper=tSkipper;
// eslint-disable-next-line no-func-assign
tSkipper=function(){if(!V3||!ISSK)return vaTSkipper();const B=vaBase(),ok=typeof ST==="object"&&!!ST;
  if(B){
    /* compte changé depuis la dernière lecture (autre onglet, session expirée) : ce qui est affiché n'est plus à lui */
    if(!VA.occupe&&B.moi().uid!==VA.pour){vaOublie();VA.pour=B.moi().uid}
    if(!VA.ecoute){VA.ecoute=true;B.surChangement(()=>{if(!VA.occupe)vaDessine()})}}
  /* la connexion à part s'ouvre toute seule au démarrage : dès qu'elle est prête, le bloc se redessine */
  else if(ok&&ST.ouvrirVoyages&&!VA.occupe&&!VA.etat)ST.ouvrirVoyages().then(vaDessine,()=>{});
  return vaTSkipper()+vaHtml(VA,{ouvrable:ok&&!!ST.ouvrirVoyages,base:!!B,lie:ok&&!!ST.isGoogle&&ST.isGoogle(),moi:B?B.moi():null,compte:B?B.compte():"",rec:!!window.RECETTE},esc)};
function vaDessine(){if(CT==="skipper")renderCrew()}
/* Un geste à la fois : pendant qu'il tourne, les autres touchers sont ignorés. Une erreur devient son code
   (jamais son texte, qui pourrait nommer un compte), montré par vaMessage. f reçoit la base (nulle avant « Ouvrir »). */
async function vaFais(f){if(VA.occupe)return;
  VA.occupe=true;VA.etat="…";vaDessine();
  try{await f(vaBase());VA.etat=null}catch(x){VA.etat=x&&x.code||"erreur"}
  const B=vaBase();if(B&&B.moi().uid!==VA.pour){vaOublie();VA.pour=B.moi().uid} /* le geste a raté en route et le compte a changé */
  VA.occupe=false;vaDessine()}
async function vaCharge(B){const L=await B.liste();VA.pour=B.moi().uid;VA.liste=L;if(!L.some(f=>f.mien&&f.id===VA.v)){VA.v=null;VA.acces=null}}
/* l'identifiant du voyage inventé de ce compte, en recette : « rec- » en tête, lettres et chiffres seulement */
function vaInvente(uid){return"rec-essai-"+String(uid).toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,20)}
$("crewP").addEventListener("input",ev=>{if(ev.target&&ev.target.id==="vaMel")VA.saisie=ev.target.value});
$("crewP").addEventListener("click",ev=>{const b=ev.target.closest("[data-va]");if(!b||!V3)return;const g=b.dataset.va,id=b.dataset.id;
  if(g==="ou")vaFais(async()=>{await ST.ouvrirVoyages()});
  /* la fenêtre Google s'ouvre dans le toucher lui-même (pas après une attente : l'iPhone la bloquerait) */
  else if(g==="co")vaFais(async B=>{await B.connecter();vaOublie();await vaCharge(B)});
  /* changer de compte : la fenêtre d'abord ; fermée, on reste connecté avec le compte d'avant et rien ne bouge */
  else if(g==="ch")vaFais(async B=>{await B.connecter();vaOublie();await vaCharge(B)});
  else if(g==="de")vaFais(async B=>{vaOublie();await B.deconnecter()}); /* plus rien d'un voyage passé ne reste à l'écran */
  else if(g==="li")vaFais(vaCharge);
  else if(g==="v")vaFais(async B=>{VA.remis=null;VA.acces=null;VA.saisie="";VA.v=id;VA.acces=await B.acces(id)});
  else if(g==="add")vaFais(async B=>{await B.designer(VA.v,VA.saisie);VA.saisie="";VA.remis=null;VA.acces=await B.acces(VA.v)});
  /* retirer : la ligne part de l'écran dès que la base a dit oui, même si la relecture échoue ensuite */
  else if(g==="ret"){const a=(VA.acces||[]).find(x=>x.id===id);vaFais(async B=>{await B.retirerAcces(id);VA.acces=(VA.acces||[]).filter(x=>x.id!==id);VA.remis=a?a.a:null;VA.acces=await B.acces(VA.v)})}
  else if(g==="rem")vaFais(async B=>{const a=VA.remis;if(a)await B.designer(VA.v,a);VA.remis=null;VA.acces=await B.acces(VA.v)});
  else if(g==="inv")vaFais(async B=>{const uid=B.moi().uid,v=vaInvente(uid);
    try{await B.creer(v,{proprio:uid,titre:"Voyage inventé (essai)",etat:"import"})}catch(x){if(!x||x.code!=="existe")throw x}
    await B.lot(v,[["jours","j1",{titre:"Jour inventé"}]]);await B.majFiche(v,{etat:"complet"});await vaCharge(B)})});
