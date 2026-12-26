//~ Voyages passés (3.0, #395) : « qui peut lire », dans le menu du skipper de la recette quand la 3.0 est à l'essai.
/* ---------- qui peut lire un voyage passé ----------
   Sommaire : état de l'écran · vaMessage (que dire d'une erreur) · vaHtml (le bloc, fonction pure) · gestes.
   Le skipper se connecte avec Google dans la connexion À PART des voyages (ST.voyages, _source/v3/fb/), choisit
   un de ses voyages, désigne une personne par son adresse ou la retire. Une personne désignée y voit aussi les
   voyages qu'on lui a ouverts, et seulement ceux-là.
   Les adresses : celle du compte connecté n'est montrée qu'à lui ; celles des personnes désignées ne sont lues
   que par le propriétaire du voyage. Aucune n'est gardée sur le téléphone ni écrite dans un journal.
   Ce fichier n'existe que dans la recette et ne fait rien tant que la 3.0 n'est pas à l'essai (V3). */
const VA={etat:null,liste:null,v:null,acces:null,remis:null,occupe:false}; /* etat : null, "…", ou un code d'erreur ; remis : dernière adresse retirée, à remettre d'un geste */
function vaBase(){return typeof ST==="object"&&ST&&ST.voyages||null}
/* ce qu'on dit à la personne pour chaque code d'erreur : toujours quoi faire, jamais le détail de la base */
function vaMessage(c){
  return c==="unavailable"?"Pas de réseau : rien n'a changé. Réessaie une fois connecté.":
    c==="permission-denied"?"La base a refusé. Vérifie que tu es connecté avec le bon compte Google.":
    c==="adresse"?"Ce n'est pas une adresse e-mail.":
    c==="popup-closed-by-user"||c==="cancelled-popup-request"||c==="user-cancelled"?"Fenêtre Google fermée : rien n'a changé.":
    c==="popup-blocked"?"Le téléphone a bloqué la fenêtre Google. Autorise-la, puis réessaie.":
    "Ça n'a pas marché, rien n'a changé. Réessaie dans un instant."}
/* Le bloc. E : état (VA) ; moi : {google, adresse} ou null sans base ; compte : l'adresse du compte connecté ;
   rec : recette ou non ; e : fonction qui protège un texte (esc de la page). Fonction pure. */
function vaHtml(E,moi,compte,rec,e){
  let h="<h3>Voyages passés : qui peut lire</h3>";
  if(!moi)return h+'<p class="hint2">Indisponible ici : il faut la vraie base, pas le mode démo.</p>';
  if(!moi.google)return h+'<p class="hint2">Les voyages passés ont leur propre connexion. Elle ne change rien à ta place dans la croisière.</p>'+
    '<button class="btn s" data-va="co">Se connecter avec Google</button>'+(E.etat&&E.etat!=="…"?'<p class="hint2 vaErr">'+e(vaMessage(E.etat))+"</p>":"");
  h+='<p class="hint2">Connecté pour les voyages passés avec <b>'+e(compte||"un compte sans adresse")+'</b>.</p>'+
    '<button class="btn s" data-va="ch">Changer de compte</button> <button class="btn s" data-va="de">Se déconnecter</button>';
  if(!moi.adresse)h+='<p class="hint2 vaErr">Google ne donne pas d\'adresse vérifiée pour ce compte : il ne pourra rien lire.</p>';
  if(E.etat==="…")return h+'<p class="hint2">Un instant…</p>';
  if(E.etat)h+='<p class="hint2 vaErr">'+e(vaMessage(E.etat))+"</p>";
  if(!E.liste)return h+'<p><button class="btn s" data-va="li">Voir mes voyages passés</button></p>';
  const miens=E.liste.filter(f=>f.mien),ouverts=E.liste.filter(f=>!f.mien);
  h+=' <button class="btn s" data-va="li">Actualiser</button>';
  if(ouverts.length)h+="<h4>On t'a ouvert</h4><ul class=\"val\">"+ouverts.map(f=>"<li>"+e(f.titre||"Voyage sans titre")+"</li>").join("")+"</ul>";
  h+="<h4>Tes voyages</h4>";
  if(!miens.length)h+='<p class="hint2">Aucun voyage passé à toi ici.</p>'+(rec?'<button class="btn s" data-va="inv">Créer un voyage inventé (essai)</button>':"");
  else h+='<div class="vav">'+miens.map(f=>'<button class="btn s" data-va="v" data-id="'+e(f.id)+'" aria-pressed="'+(E.v===f.id)+'">'+e(f.titre||"Voyage sans titre")+"</button>").join(" ")+"</div>";
  const v=miens.find(f=>f.id===E.v);
  if(v&&E.acces){
    h+="<h4>Qui peut lire « "+e(v.titre||"ce voyage")+" »</h4>"+
      (E.acces.length?'<ul class="val">'+E.acces.map(a=>"<li><span>"+e(a.a)+'</span> <button class="btn s" data-va="ret" data-id="'+e(a.id)+'" aria-label="Retirer '+e(a.a)+'">Retirer</button></li>').join("")+"</ul>":'<p class="hint2">Personne pour l\'instant : toi seul le vois.</p>')+
      (E.remis?'<p class="hint2">Accès retiré. <button class="btn s" data-va="rem">Remettre</button></p>':"")+
      '<p><label for="vaMel">Adresse Google de la personne</label><br><input id="vaMel" type="email" inputmode="email" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="254"> <button class="btn s" data-va="add">Désigner</button></p>'+
      '<p class="hint2">Elle se connecte avec Google, avec cette adresse précise. Elle voit ce voyage et pas les autres, et jamais les adresses des autres personnes.</p>'}
  return h}
/* le menu du skipper : le bloc s'ajoute après celui de la 3.0 à l'essai (essai.js), seulement 3.0 allumée */
const vaTSkipper=tSkipper;
// eslint-disable-next-line no-func-assign
tSkipper=function(){if(!V3||!ISSK)return vaTSkipper();const B=vaBase();
  return vaTSkipper()+vaHtml(VA,B?B.moi():null,B?B.compte():"",!!window.RECETTE,esc)};
function vaDessine(){if(CT==="skipper")renderCrew()}
/* Un geste à la fois : pendant qu'il tourne, les autres touchers sont ignorés. Une erreur devient son code
   (jamais son texte, qui pourrait nommer un compte), montré par vaMessage. */
async function vaFais(f){if(VA.occupe)return;const B=vaBase();if(!B)return;
  VA.occupe=true;VA.etat="…";vaDessine();
  try{await f(B);VA.etat=null}catch(x){VA.etat=x&&x.code||"erreur"}
  VA.occupe=false;vaDessine()}
async function vaCharge(B){VA.liste=await B.liste();if(!VA.liste.some(f=>f.mien&&f.id===VA.v)){VA.v=null;VA.acces=null}}
/* l'identifiant du voyage inventé de ce compte, en recette : « rec- » en tête, lettres et chiffres seulement */
function vaInvente(uid){return"rec-essai-"+String(uid).toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,20)}
$("crewP").addEventListener("click",ev=>{const b=ev.target.closest("[data-va]");if(!b||!V3)return;const g=b.dataset.va,id=b.dataset.id;
  const oublie=()=>{VA.liste=null;VA.v=null;VA.acces=null;VA.remis=null};
  if(g==="co")vaFais(async B=>{await B.connecter();await vaCharge(B)});
  else if(g==="ch")vaFais(async B=>{oublie();await B.deconnecter();await B.connecter();await vaCharge(B)});
  else if(g==="de")vaFais(async B=>{oublie();await B.deconnecter()}); /* plus rien d'un voyage passé ne reste à l'écran */
  else if(g==="li")vaFais(vaCharge);
  else if(g==="v")vaFais(async B=>{VA.remis=null;VA.acces=null;VA.v=id;VA.acces=await B.acces(id)});
  else if(g==="add"){const a=($("vaMel")||{}).value||"";vaFais(async B=>{await B.designer(VA.v,a);VA.remis=null;VA.acces=await B.acces(VA.v)})}
  else if(g==="ret"){const a=(VA.acces||[]).find(x=>x.id===id);vaFais(async B=>{await B.retirerAcces(id);VA.remis=a?a.a:null;VA.acces=await B.acces(VA.v)})}
  else if(g==="rem")vaFais(async B=>{const a=VA.remis;if(a)await B.designer(VA.v,a);VA.remis=null;VA.acces=await B.acces(VA.v)});
  else if(g==="inv")vaFais(async B=>{const uid=B.moi().uid,v=vaInvente(uid);
    try{await B.creer(v,{proprio:uid,titre:"Voyage inventé (essai)",etat:"import"})}catch(x){if(!x||x.code!=="existe")throw x}
    await B.lot(v,[["jours","j1",{titre:"Jour inventé"}]]);await B.majFiche(v,{etat:"complet"});await vaCharge(B)})});
