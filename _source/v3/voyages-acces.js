//~ Voyages passés (3.0, #395) : « qui peut lire », dans le menu du skipper.
/* ---------- qui peut lire un voyage passé ----------
   Sommaire : état de l'écran · vaMessage (que dire d'une erreur) · vaHtml (le bloc, fonction pure) · gestes.
   Le skipper se connecte avec Google dans la connexion À PART des voyages (ST.voyages, _source/v3/fb/), choisit
   un de ses voyages, désigne une personne par son adresse ou la retire. Une personne désignée y voit aussi les
   voyages qu'on lui a ouverts, et seulement ceux-là.
   Les adresses : celle du compte connecté n'est montrée qu'à lui ; celles des personnes désignées ne sont lues
   que par le propriétaire du voyage. Aucune n'est écrite dans un journal, ni rangée par l'appli sur le téléphone ;
   seule la session Google de Firebase y reste, jusqu'à « Se déconnecter ». */
/* etat : null, "…", ou un code d'erreur ; pour : le compte dont viennent liste et accès ; remis : dernière adresse
   retirée, à remettre d'un geste ; saisie : l'adresse en cours de frappe (le bloc est redessiné souvent) */
const VA={etat:null,liste:null,v:null,acces:null,remis:null,saisie:"",pour:"",occupe:false,ecoute:false,foyer:null};
function vaBase(){return typeof ST==="object"&&ST&&ST.voyages||null}
function vaOublie(){VA.liste=null;VA.v=null;VA.acces=null;VA.remis=null;VA.saisie=""}
/* ce qu'on dit à la personne pour chaque code d'erreur : toujours quoi faire, jamais le détail de la base */
function vaMessage(c){
  /* sans réseau, on ne promet pas « rien n'a changé » : la demande a pu partir juste avant la coupure */
  return c==="unavailable"||c==="network-request-failed"?"Pas de réseau. Réessaie une fois connecté, puis touche « Actualiser » pour voir où tu en es.":
    c==="timeout"?"Pas de réponse à temps : touche « Actualiser » pour voir si c'est passé.":
    c==="autre"?"Ça n'a pas marché : la fenêtre Google n'a pas répondu. Réessaie.":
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
  if(I.autre)h+='<p class="hint2 vaErr">Ce n\'est pas le compte Google de « Mode skipper » sur cet appareil : tes voyages ne sont pas sous ce compte.</p>';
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
      '<p><label for="vaMel">Adresse Google de la personne</label><br><input id="vaMel" type="text" inputmode="email" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="254" value="'+e(E.saisie||"")+'"> <button class="btn s" data-va="add">Désigner</button></p>'+
      '<p class="hint2">Elle se connecte avec Google, avec cette adresse précise. Elle voit ce voyage et pas les autres, et jamais les adresses des autres personnes.</p>'}
  return h}
/* le menu du skipper : le bloc s'ajoute après « Mon compte » (mon-compte.js) */
const vaTSkipper=tSkipper;
// eslint-disable-next-line no-func-assign
tSkipper=function(){if(!ISSK||CV.vue||HI.mien)return vaTSkipper(); /* croisière rangée : « Partager » suffit */
  const B=vaBase(),ok=typeof ST==="object"&&!!ST;
  /* le champ d'adresse était actif : après le redessin il le reste, curseur à la même place (champ de type texte :
     un champ « email » refuse qu'on replace le curseur, et la suite de la frappe partirait au début) */
  {const c=document.activeElement;VA.foyer=c&&c.id==="vaMel"?[c.selectionStart,c.selectionEnd]:null}
  if(B){
    /* compte changé depuis la dernière lecture (autre onglet, session expirée) : ce qui est affiché n'est plus à lui */
    if(!VA.occupe&&B.moi().uid!==VA.pour){vaOublie();VA.etat=null;VA.pour=B.moi().uid}
    if(!VA.ecoute){VA.ecoute=true;B.surChangement(()=>{if(!VA.occupe)vaDessine()})}}
  /* la connexion à part s'ouvre avec ce menu, jamais au lancement de l'appli : dès qu'elle est prête, le bloc se redessine */
  else if(ok&&ST.ouvrirVoyages&&!VA.occupe&&!VA.etat)ST.ouvrirVoyages().then(vaDessine,()=>{});
  return vaTSkipper()+vaHtml(VA,{ouvrable:ok&&!!ST.ouvrirVoyages,base:!!B,lie:ok&&!!ST.isGoogle&&ST.isGoogle(),moi:B?B.moi():null,compte:B?B.compte():"",autre:!!B&&B.moi().google&&ok&&!!ST.uid&&B.moi().uid!==ST.uid,rec:!!window.RECETTE},esc)};
/* après chaque dessin du menu (liste de la page, prévue pour cela) : rendre la main au champ d'adresse */
APRES_CREW.push(()=>{if(VA.foyer){const c=$("vaMel");if(c&&document.activeElement!==c){c.focus();try{c.setSelectionRange(VA.foyer[0],VA.foyer[1])}catch(_){/* curseur en fin de champ */}}}});
function vaDessine(){if(CT==="skipper")renderCrew()}
/* Un geste à la fois : pendant qu'il tourne, les autres touchers sont ignorés. Une erreur devient son code
   (jamais son texte, qui pourrait nommer un compte), montré par vaMessage. f reçoit la base (nulle avant « Ouvrir »). */
async function vaFais(f){if(VA.occupe)return;
  VA.occupe=true;VA.etat="…";vaDessine();
  try{await f(vaBase());VA.etat=null}catch(x){VA.etat=x&&x.code||"erreur"}
  const B=vaBase();if(B&&B.moi().uid!==VA.pour){vaOublie();VA.pour=B.moi().uid} /* le geste a raté en route et le compte a changé */
  VA.occupe=false;vaDessine()}
/* « Actualiser » : la liste des voyages ET les accès du voyage choisi (un autre appareil a pu en donner ou en retirer).
   Si le compte change pendant la lecture (autre onglet), rien n'est gardé : ce serait la liste d'un autre. */
async function vaCharge(B){const moi=B.moi().uid,L=await B.liste();if(B.moi().uid!==moi)return;
  VA.pour=moi;VA.liste=L.filter(f=>f.etat!=="retire"); /* un voyage effacé garde sa fiche dans la base */VA.remis=null;
  if(!VA.liste.some(f=>f.mien&&f.id===VA.v)){VA.v=null;VA.acces=null}else{const A=await B.acces(VA.v);if(B.moi().uid===moi)VA.acces=A}}
/* Après un geste raté sur les accès : relire la liste si c'est possible, pour que l'écran dise ce qui est vrai
   (demande partie juste avant la coupure, personne déjà retirée depuis un autre appareil). L'erreur du geste reste dite. */
async function vaAcces(B,f){try{await f()}catch(x){try{VA.acces=await B.acces(VA.v)}catch(_){/* pas de réseau : l'écran garde ce qu'il avait */}throw x}VA.acces=await B.acces(VA.v)}
/* la fenêtre Google : un délai dépassé n'a pas de bouton « Actualiser » à proposer */
async function vaGoogle(B){try{await vyChange(B)}catch(x){throw x&&x.code==="timeout"?{code:"autre"}:x}vaOublie();await vaCharge(B)}
/* Geste raté (réponse perdue en route) : si la liste relue montre l'adresse, il est passé quand même ; on ne
   laisse alors ni l'erreur, ni la saisie, ni « Remettre ». Fonction pure. */
function vaPassee(acces,adresse){const a=typeof adresse==="string"?adresse.trim().toLowerCase():"";return!!a&&Array.isArray(acces)&&acces.some(y=>y&&y.a===a)}
/* Le voyage inventé, assez complet pour essayer lire, retirer, partager et garder sans aucune vraie donnée : deux jours,
   deux lieux en pleine mer, quatre images dessinées ici (trois ouvertes, une fermée). */
/* deux jours d'il y a un an : aucune date écrite dans le code */
const VAJ=[366,365].map(n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10));
const vaFicheEssai=()=>({format:1,etat:"complet",titre:"Voyage inventé (essai)",debut:VAJ[0],fin:VAJ[1],zone:"Mer inventée",mn:14,mnSur:true,nbJours:2,nbEtapes:2,centre:{a:40,o:8},vedettes:["p1","p2"],maj:Date.now()});
function vaEssai(){const L=[["jours",VAJ[0],{titre:"Premier jour inventé",moyen:"voilier",mn:14,vedette:"p1",etapes:[{id:"e1",lieu:"l1",type:"depart",preuve:"saisi"}]}],["jours",VAJ[1],{titre:"Second jour inventé",vedette:"p3",etapes:[{id:"e2",lieu:"l2",type:"nuit",preuve:"saisi"}]}],
    ["lieux","l1",{nom:"Baie inventée",a:40,o:8}],["lieux","l2",{nom:"Cap inventé",a:40.2,o:8.1}]];
  ["#0a3b58","#14a8bd","#c2410c","#2a9d8f"].forEach((c,i)=>{const im=(l,h,q)=>{const k=document.createElement("canvas");k.width=l;k.height=h;const g=k.getContext("2d");g.fillStyle=c;g.fillRect(0,0,l,h);g.fillStyle="#fff";g.font="900 "+Math.round(l/7)+"px system-ui";g.fillText("Essai "+(i+1),l*.08,h*.4);return k.toDataURL("image/jpeg",q)},p=im(240,180,.6),gr=im(1200,900,.8),id="p"+(i+1);
    L.push(["photos",id,{jour:i<2?VAJ[0]:VAJ[1],etape:i<2?"e1":"e2",ordre:i,img:p,l:1200,h:900,po:p.length+gr.length,src:"0000000"+(i+1),legende:"Image d'essai "+(i+1),ouverte:i<3,cachee:false}],["grandes",id,{img:gr}])});
  return L}
/* l'identifiant du voyage inventé de ce compte, en recette : « rec- » en tête, lettres et chiffres seulement */
function vaInvente(uid){return"rec-essai-"+String(uid).toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,20)}
$("crewP").addEventListener("input",ev=>{if(ev.target&&ev.target.id==="vaMel")VA.saisie=ev.target.value});
$("crewP").addEventListener("click",ev=>{const b=ev.target.closest("[data-va]");if(!b)return;const g=b.dataset.va,id=b.dataset.id;
  if(g==="ou")vaFais(async()=>{await ST.ouvrirVoyages()});
  /* la fenêtre Google s'ouvre dans le toucher lui-même (pas après une attente : l'iPhone la bloquerait) */
  else if(g==="co")vaFais(vaGoogle);
  /* changer de compte : la fenêtre d'abord ; fermée, on reste connecté avec le compte d'avant et rien ne bouge */
  else if(g==="ch")vaFais(vaGoogle);
  else if(g==="de")vaFais(async B=>{if(await vyQuitte(B))vaOublie()}); /* plus rien d'un voyage passé ne reste à l'écran */
  else if(g==="li")vaFais(vaCharge);
  else if(g==="v")vaFais(async B=>{VA.remis=null;VA.acces=null;VA.saisie="";VA.v=id;VA.acces=await B.acces(id)});
  /* demande partie mais réponse perdue : si la relecture montre l'adresse, la saisie est vidée (elle est passée) */
  else if(g==="add")vaFais(async B=>{const a=VA.saisie;try{await vaAcces(B,async()=>{await B.designer(VA.v,a,"invite");VA.saisie="";VA.remis=null;await vyPaQui(VA.v,(await B.tousAcces()))})}catch(x){if(vaPassee(VA.acces,a)){VA.saisie="";VA.remis=null;return}throw x}});
  /* retirer : la ligne part de l'écran dès que la base a dit oui, même si la relecture échoue ensuite */
  else if(g==="ret"){const a=(VA.acces||[]).find(x=>x.id===id);vaFais(B=>vaAcces(B,async()=>{await B.retirerAcces(id);VA.acces=(VA.acces||[]).filter(x=>x.id!==id);VA.remis=a?a.a:null;VA.remisQ=a;await vyPaQui(VA.v,(VA.acces||[]).map(x=>Object.assign({},x,{v:VA.v})))}))}
  else if(g==="rem")vaFais(async B=>{const a=VA.remis;try{await vaAcces(B,async()=>{if(a)await B.designer(VA.v,a,VA.remisQ&&VA.remisQ.s,VA.remisQ&&VA.remisQ.n);VA.remis=null;await vyPaQui(VA.v,(await B.tousAcces()))})}catch(x){if(vaPassee(VA.acces,a)){VA.remis=null;return}throw x}});
  else if(g==="inv")vaFais(async B=>{const uid=B.moi().uid,v=vaInvente(uid);
    try{await B.creer(v,Object.assign(vaFicheEssai(),{proprio:uid,etat:"import"}))}catch(x){if(!x||x.code!=="existe")throw x}
    await B.lot(v,vaEssai());await B.majFiche(v,vaFicheEssai());await vaCharge(B)})});
