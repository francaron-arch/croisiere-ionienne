//~ L'entrée avec Google (#535) : première ouverture en pleine page, inscription, refus, « Qui a accès » du skipper.
//~ Sommaire : écrans · démarrage · connexion · skipper. Côté base : fb/porte.js ; choix de l'écran : porteSuite (core.js).

const PO={vue:"",prete:false,etat:"",occupe:false,membres:null,bannis:null,refusee:false,attente:false,lu:0,tourne:false,suit:false,
  pos:0,geste:false,sansLien:false,quandMeme:false,su:false,proche:false}; /* proche : lien en lecture seule (3.6, proches.js) */
/* le nom de l'appli et les deux citations de la page d'ouverture et de la première page (choix de François, 31/12) :
   écrits ici seulement */
const PO_APP={nom:"Kairos",grec:"καιρός",citations:[["Dans le temps est le kairos ; et dans le kairos un temps bref.","Hippocrate, Préceptes"],
  ["Les Grecs nommaient kairos l’art de saisir une occasion, au bon moment, et de prendre une décision limpide et assumée.","Sylvain Tesson, Un été avec Homère"]]};
const poCitations=()=>PO_APP.citations.map(([t,a])=>'<blockquote class="pocit"><p>« '+t+' »</p><cite>'+a+'</cite></blockquote>').join("");
/* le mot dessiné (#537) : chaque lettre grecque au-dessus de la nôtre, le soleil de l'icône à la place du « o ».
   Un lecteur d'écran lit le seul nom : le dessin lui est caché, sinon il l'épellerait. */
const poMot=()=>{const col=(t,c)=>[...t].map(l=>c==="l"&&l==="o"?'<span data-soleil></span>':'<span class="'+c+'">'+l+'</span>').join("");
  return'<h2 class="pomot"><span class="polu">'+PO_APP.nom+'</span><span class="pocles" aria-hidden="true">'+col(PO_APP.grec,"g")+'<span class="t"></span>'.repeat(6)+
    col(PO_APP.nom.toLowerCase(),"l")+'</span></h2>'};
const porteCle=n=>"ion27:"+n+":"+TK;
/* Première ouverture : tout de suite, sans attendre la base. Pas sur le faux Firebase ni en démonstration locale, sauf
   si un essai la demande. */
const porteIci=()=>LS.get("ion27:porte-essai")==="1"||
  !!(window.FIREBASE_CONFIG&&window.FIREBASE_CONFIG.apiKey&&!window.FIREBASE_EMU&&!new URLSearchParams(location.search).has("local")&&!window.DEMO);
const porteNeuf=()=>porteIci()&&!voyLienId(location.hash)&&doitPresenter({vis:VIS,tk:TK,me:ME,vu:LS.get(presKey())});
/* aucun voyage sur ce téléphone (#546) : l'intro aussi, avec ses trois chemins à la fin */
const porteSansLien=()=>porteIci()&&introSansLien({vis:VIS,tk:TK,me:ME,vu:LS.get("ion27:pres:sans")||TK&&LS.get(presKey()),recette:!!window.RECETTE,sk:skReel(),
  recu:!!LS.get("ion27:recu:"+TK),passes:!!LS.get("ion27:vyc")||coListe().length>0,voy:!!voyLienId(location.hash)});

/* ---------- écrans ---------- */
/* Porte éteinte ou pas encore posée : rien à demander à Google. La présentation reste, en trois pages (#535, #546). */
const poLibre=()=>!PO.sansLien&&(PO.etat==="off"||PO.etat==="absente");
const poGoogle=()=>PO.proche?(PO.prete&&!PO.attente?poBtn("google","Continuer avec Google","pog"):'<button type="button" class="btn pog" data-po="google" disabled>Un instant…</button>'):PO.attente?'<button type="button" class="btn pog" data-po="google" disabled>Connexion en cours…</button>':
  !PO.prete||!ME&&(!PO.etat||poLibre())?'<button type="button" class="btn pog" data-po="google" disabled>Un instant…</button>':poBtn("google",ME?"Continuer avec Google":"S’inscrire avec Google","pog");
/* les boutons du bas, selon la page */
function poBas(n){const demo=poBtn("demo","Voir la démo","lnk")+(PO.proche?procheRetour():"");
  if(ME)return poGoogle()+demo;
  if(n===4)return PO.sansLien?poBtn("plustard","Plus tard","lnk"):poGoogle()+demo;
  if(n===3&&poLibre())return poBtn("fin","Commencer");
  return poBtn("suite","Suivant")+(n>1?poBtn("passer","Passer la présentation","lnk"):poLibre()?'':poBtn("passer","Déjà inscrit ? Se connecter","lnk"))}
const PO_VUES={
  messagerie:()=>'<h2>Ouvre la page dans Safari ou Chrome</h2><p class="pon">Depuis cette messagerie, la connexion Google ne marche pas toujours. Touche ••• puis « Ouvrir dans le navigateur ».</p><div class="pob">'+poBtn("copier","Copier le lien")+poBtn("quandmeme","Essayer quand même","s")+poBtn("demo","Voir la démo","s")+(ME?'':poBtn("p3","Revenir à la présentation","lnk"))+'</div>',
  lien:()=>'<h2>Ce lien n\'est plus valable</h2><p class="pon">Demande le nouveau lien au skipper, puis touche-le, ou colle-le ici.</p>'+poColle()+'<div class="pob">'+poBtn("demo","Voir la démo","s")+poBtn("changer","Changer de compte","s")+'</div>',
  adresse:()=>'<h2>Google ne donne pas ton adresse</h2><p class="pon">Ce compte n\'a pas d\'adresse vérifiée. Prends-en un autre.</p><div class="pob">'+poBtn("changer","Changer de compte")+poBtn("demo","Voir la démo","s")+'</div>',
  /* lien des proches (3.6) : aucun nom de voyage sur ces écrans */
  procheFin:()=>'<h2>Ce lien n\'est plus actif</h2><p class="pon">Demande un nouveau lien à la personne qui te l\'a envoyé.</p><div class="pob">'+poBtn("demo","Voir la démo")+poBtn("changer","Changer de compte","lnk")+procheRetour()+'</div>',
  procheNom:()=>'<h2>Comment tu t\'appelles ?</h2><p class="pon">Le skipper voit ton prénom et ton adresse.</p><form class="addf" id="prNomF"><input name="n" maxlength="40" placeholder="Ton prénom" aria-label="Ton prénom" autocomplete="given-name" value="'+esc(PR.prenom)+'" required><button class="btn">Entrer</button></form><div class="pob">'+poBtn("changer","Changer de compte","lnk")+procheRetour()+'</div>',
  refus:()=>'<h2>Ce voyage ne t\'est pas ouvert</h2><p class="pon">Vois avec le skipper si c\'est une erreur.</p><div class="pob">'+poBtn("demo","Voir la démo","s")+poBtn("changer","Changer de compte","s")+'</div>'};
/* le nombre de pages suit l'état de la porte ; quelqu'un déjà à bord n'a que la dernière */
const poNb=()=>ME?1:poLibre()?3:4;
const poSection=(k,n,x)=>'<section class="popage'+(k===4?" poentree":"")+'" data-p="'+k+'" aria-label="Page '+k+' sur '+n+'">'+x+'</section>';
function poScene(D){const L=ME?[4]:poLibre()?[1,2,3]:[1,2,3,4],V=[poP1,poP2,poP3,poEntree];
  D.innerHTML=poMer()+'<div class="popiste">'+L.map(k=>poSection(k,L.length,V[k-1]())).join("")+'</div><div class="posoleil" aria-hidden="true"></div>'+
    '<div class="pohaut"><button type="button" data-po="retour" aria-label="Page précédente">←</button><div class="pobarres" role="img">'+(ME?'':L.map(()=>'<span><b></b></span>').join(""))+'</div></div><div class="pob"></div>';D.dataset.n=L.length;poLarge(D)}
/* les boutons du bas et la dernière page changent quand la base répond ; jamais sous un champ où l'on écrit */
function poMaj(){const D=$("porte");if(!D||!D.classList.contains("intro"))return;
  const k=ME?4:+PO.vue[1],B=D.querySelector(":scope>.pob"),h=poBas(k),E=D.querySelector(".poentree");
  if(B.innerHTML!==h)B.innerHTML=h;
  if(E&&!E.querySelector("input:focus")){const t=poEntree();if(E.dataset.h!==t){E.dataset.h=t;E.innerHTML=t}}
  poDessine()}
/* arrivé sur une page, au doigt ou au bouton. Depuis une messagerie, la dernière page propose d'abord d'en sortir. */
function poArrive(k){PO.vue="p"+(k+1);if(k===3&&!PO.sansLien&&!PO.quandMeme&&dansMessagerie(navigator.userAgent)){poMontre("messagerie");return}poMaj()}
function poMontre(v){let D=$("porte");if(!D){D=document.createElement("div");D.id="porte";D.setAttribute("role","dialog");D.setAttribute("aria-modal","true");document.body.appendChild(D);D.addEventListener("click",poClic);D.addEventListener("submit",poCollage);poGlissable(D)}
  const page=/^p[1-4]$/.test(v),deja=page&&D.classList.contains("intro")&&D.classList.contains("on")&&+D.dataset.n===poNb();
  PO.vue=v;D.setAttribute("aria-label","Entrer à bord");D.classList.toggle("intro",page);D.classList.add("on");document.documentElement.classList.add("aporte");
  /* les écrans des proches gardent le décor de Kairos : fond bleu, mer, voilier */
  const mer=/^proche/.test(v);D.classList.toggle("kairos",mer);
  if(!page){D.style.backgroundColor="";D.innerHTML=(mer?poMer():"")+PO_VUES[v]();D.scrollTop=0;return}
  const k=ME?3:Math.min(+v[1],poNb())-1;PO.vue="p"+(k+1);
  if(!deja){poScene(D);PO.pos=ME?0:k}
  poArrive(k);if(PO.vue!=="messagerie"&&deja&&!PO.geste&&Math.round(PO.pos)!==k)poVa(k)}
/* après la fenêtre Google, plusieurs échanges avec la base : sans un mot, l'écran semblait figé.
   PO.attente : la page peut être redessinée entre-temps, l'attente doit y rester. */
function poAttend(oui=true){PO.attente=oui;if(PO.vue==="p4")poMaj()}
function poFerme(){const D=$("porte");if(D)D.classList.remove("on");PO.vue="";document.documentElement.classList.remove("aporte")}
/* « Urgences » reste ouvert à tous : l'écran s'efface le temps de les lire, puis revient. */
document.addEventListener("click",e=>{if(!PO.vue||!e.target.closest("#urgTop"))return;const D=$("porte");D.classList.remove("on");
  document.documentElement.classList.remove("aporte");const t=setInterval(()=>{if($("infoP").classList.contains("on"))return;clearInterval(t);if(PO.vue){D.classList.add("on");document.documentElement.classList.add("aporte")}},600)},true);

/* « Passer » et « Déjà inscrit » : droit à l'entrée ; porte éteinte, il n'y en a pas */
const poAuBout=()=>poLibre()?poFini(false):poMontre("p4");
/* le code du lien suit celui de la base : après une coupure, un inscrit ne partage pas un lien mort */
async function poCode(){const c=await ST.porte.codeLire();if(typeof c==="string")LS.set("ion27:i:"+TK,c||null)}

/* ---------- démarrage ---------- */
/* un seul passage à la fois ; appelé pendant qu'un autre tourne, il repasse après lui (la connexion a pu changer) */
/* « sans lien » : la porte du voyage d'essai de la recette ne doit ni fermer ni redessiner l'intro */
async function porteDemarre(){if(VIS||!TK||!ST||!ST.porte||PO.sansLien)return;
  if(PO.tourne){await PO.tourne.catch(()=>{});return porteDemarre()}
  PO.tourne=porteVoit().finally(()=>{PO.tourne=false});return PO.tourne}
/* « Qui vient » dit la règle d'entrée du moment (#580). La phrase seule est refaite : redessiner toute la page ferait
   perdre ce qu'on est en train d'y écrire. */
function porteDitQui(){QA_ETAT=PO.etat;const q=$("quiAcces");if(q)q.textContent=quiAccesTexte()}
/* les trois premières lectures partent ensemble : l'une après l'autre, l'attente s'additionnait en 4G (#535) */
/* retiré par le skipper, dit par le serveur : ce téléphone ne garde plus ni contenu, ni programme, ni photos du voyage (4.0) */
function poRefuse(){LS.set(porteCle("refus"),"1");copiesOte();
  setTimeout(()=>{if(LS.get(porteCle("refus")))copiesOte()},8000);poMontre("refus")} /* deux fois : la copie Firebase a pu réécrire le programme entre-temps */
async function porteVoit(){const[etat,rangee,pr]=await Promise.all([ST.porte.etat(),
    Promise.resolve(ST.histoire&&ST.histoire.etat()).catch(()=>false),ST.porte.proprio()]);
  if(etat!=="inconnue"||!PO.etat)PO.etat=etat; /* le réseau coupé ne fait pas oublier une porte connue */
  porteDitQui();
  poMaj(); /* le bouton Google n'attend pas la suite (dix secondes au plus), ni une réponse qui ne vient pas */
  /* page d'ouverture : déjà connecté, ou rien à demander à Google, inutile d'attendre la suite */
  if(etat==="inconnue"||rangee||poLibre()||ST.porte.google())PO.su=true;
  if(etat==="inconnue"){if(LS.get(porteCle("refus")))poMontre("refus");return}
  /* croisière rangée : ses propres écrans suffisent, personne ne s'y inscrit plus */
  if(rangee){poFerme();return}
  let proprio=pr;
  /* premier passage du skipper : son rôle se prend après la connexion, attendu dix secondes au plus */
  for(let n=0;n<50&&!proprio&&!SKSUR;n++)await new Promise(r=>setTimeout(r,200));
  proprio=!!proprio||OWNER===UID;
  if(proprio&&etat==="absente"){try{if(await ST.porte.ouvrir()){PO.etat="on";porteDitQui()}}catch(e){console.warn("porte",e)}}
  const google=ST.porte.google(),moi=google?await ST.porte.moi():{membre:false,banni:false};
  const s=porteSuite({porte:PO.etat,google,membre:moi.membre,banni:moi.banni,proprio});
  PO.su=true; /* l'écran qui suit se dessine dans la foulée */
  if(s==="refus")poRefuse();
  else if(s==="connexion"){if(!PO.vue)poMontre(ME?"p4":"p1");else poMaj()}
  else if(s==="inscrire")await poEntrer();
  else{if(moi.membre){LS.set(porteCle("refus"),null);LS.set("ion27:recu:"+TK,"1");
      if(PO.etat==="on"&&!proprio&&!PO.suit){PO.suit=true;ST.porte.suivre(poRefuse)}
      const n=ME?mName(ME):"?";if(n!=="?"&&LS.get(porteCle("nomme"))!==n)ST.porte.nommer(n).then(ok=>{if(ok!==false)LS.set(porteCle("nomme"),n)})}
    if(moi.membre||proprio)poCode().catch(()=>{});
    /* « mes croisières » du compte : aussi pour le skipper et pour qui était à bord avant, sinon son prénom ne se
       retrouverait pas depuis un autre téléphone (#690) */
    if((moi.membre||proprio)&&google&&ME&&!PO.note){PO.note=true;ST.porte.noter()}
    if(proprio)showNews(); /* le rôle est connu : le skipper voit qui s'est inscrit (#636) */
    /* porte éteinte ou pas encore posée : tout est comme avant, un nouveau téléphone n'a pas besoin de Google */
    /* les pages de présentation restent sous les yeux (les retirer ressortait l'ancienne présentation) ; l'entrée n'a plus d'objet */
    if(PO.vue&&!google&&poLibre()){if(/^p[123]$/.test(PO.vue))poMontre(PO.vue);else poFini(false)}
    else if(PO.vue&&google)poFini(false);else poMaj();
    poPrenom()}}
/* inscription, puis on recharge : les dossiers refusés jusque-là se relisent tous */
async function poEntrer(){try{await ST.porte.entrer(LS.get("ion27:i:"+TK)||"")}
  catch(e){if(e&&e.code==="banni")poRefuse();else if(e&&e.code==="lien")poMontre("lien");else if(e&&e.code==="google")poMontre("adresse");else{console.warn("porte",e);toast("Entrée impossible pour l'instant : réessaie avec du réseau",5000)}return}
  LS.set(porteCle("refus"),null);LS.set("ion27:recu:"+TK,"1");await ST.porte.noter();if(ME)await ST.porte.nommer(mName(ME)==="?"?"":mName(ME));
  poFini(PO.etat==="on")}
/* la présentation est vue : ici, et sous la clé du voyage (celle d'essai en recette), sinon l'ancienne ressortait */
function poVu(){if(PO.sansLien)LS.set("ion27:pres:sans","1");if(TK)LS.set(presKey(),"1")}
/* lien collé : rejoindre() juge et recharge ; la marque fait rouvrir sur l'entrée. Elle accepte aussi un lien de voyage passé. */
function poCollage(e){e.preventDefault();if(e.target.id==="prNomF"){procheEntre(String(e.target.elements.n.value||"").trim());return}const v=String(e.target.elements.l.value||"").trim(),h=(/#voy\?v=[a-z0-9]+/i.exec(v)||[""])[0],voy=voyLienId(h);
  if(!voy&&!vueLien(v,!!window.RECETTE)&&!coLien(v,!!window.RECETTE)&&!parseInvite(v)&&!parseVitrine(v)){toast("Ce n'est pas un lien d'invitation : rien n'est changé",4000);return}
  if(navigator.onLine===false){toast("Il faut du réseau pour rejoindre");return}
  if(voy){poVu();location.hash=h;location.reload();return}
  SS.set("ion27:porte-entree","1");rejoindre(v)}
function poFini(recharger){LS.set(presKey(),"1");if(!ME)LS.set(porteCle("prenom"),"1");poFerme();if(recharger)location.reload();else poPrenom()}
/* le prénom, après la connexion : la fenêtre habituelle, préremplie avec celui du compte Google */
function poPrenom(){if(ME||!LS.get(porteCle("prenom")))return;
  if(!GOT.crew||PRN.occ){setTimeout(poPrenom,500);return}
  LS.set(porteCle("prenom"),null);openWho("court");const i=document.querySelector("#whoF input");if(i&&ST.porte)prnRemplit(PRN.nom||ST.porte.prenomGoogle())}

/* ---------- connexion ---------- */
function poClic(e){const b=e.target.closest("[data-po]");if(!b)return;const a=b.dataset.po;
  const D=$("porte");
  if(a==="revoyage")procheRevient();
  else if(a==="suite"){const k=+PO.vue[1];poVa(k);poArrive(k)}
  else if(a==="retour"){const k=Math.max(0,+PO.vue[1]-2);poVa(k);poArrive(k)}
  else if(a==="passer")poAuBout();
  else if(a==="fin")poFini(false);
  else if(a==="p3")poMontre("p3");
  else if(a==="quandmeme"){PO.quandMeme=true;poMontre("p4")}
  else if(a==="coller"){const f=D.querySelector(".pocolle");f.hidden=false;f.elements.l.focus()}
  /* sans lien : sortir de l'intro sans rien demander ; « Revoir » ouvre « Mes voyages », qui propose Google */
  else if(a==="revoir"&&!PO.quandMeme&&dansMessagerie(navigator.userAgent))poMontre("messagerie");
  else if(a==="plustard"||a==="revoir"){poVu();poFerme();PO.sansLien=false;if(a==="revoir")vyOuvrir()}
  else if(a==="demo"){if(!navigator.onLine){toast("La démo demande du réseau");return}location.href="demo/"}
  else if(a==="copier"){copy(PO.proche?prLien(PR.v):crewLink());toast("Lien copié")}
  else if(a==="changer"&&PO.proche)procheChange();
  else if(a==="changer")ST.porte.changer().then(()=>{LS.set(porteCle("refus"),null);location.reload()},()=>toast("Il faut du réseau"));
  else if(a==="google"){if(PO.proche)procheConnecte();else poConnecte()}}
function poConnecte(){if(PO.occupe)return;if(!PO.prete||!ST){toast("Encore un instant : la connexion se prépare");return}
  if(!navigator.onLine){toast("Il faut du réseau pour se connecter");return}
  PO.occupe=true;
  /* la fenêtre Google s'ouvre dans le geste même : rien ne doit la précéder */
  ST.google().then(async r=>{if(!r.ok){if(window.DBG)DBG.ev(googleRate(r.code));toast(/popup-blocked|cancelled|closed/.test(r.code)?"Fenêtre Google fermée ou bloquée : réessaie":"La connexion Google n'a pas abouti",5000);return}
      poAttend();
      /* compte déjà connu : l'appli se recharge, et reprend sur la même page */
      if(r.switched){SS.set("ion27:porte-attente","1");location.reload();return}
      await porteDemarre()})
    .catch(e=>{console.warn("porte",e);toast("La connexion Google n'a pas abouti")}).finally(()=>{PO.occupe=false;if(PO.attente)poAttend(false)})}

/* ---------- skipper : qui a accès ---------- */
function porteBloc(){if(!ISSK||OWNER!==UID||!ST||!ST.porte)return"";
  /* relue quand le menu se rouvre, l'ancienne liste restant à l'écran pendant ce temps */
  if(PO.membres!==null&&Date.now()-PO.lu>15000)porteLire();
  if(PO.membres===null){porteLire();return'<h3>Qui a accès</h3><p class="hint2">Lecture de la liste…</p>'}
  if(PO.membres===false)return'<h3>Qui a accès</h3><p class="hint2">'+(PO.refusee?"La base refuse la lecture. Les règles Firebase sont-elles à jour ?":"Liste illisible sans réseau.")+'</p>'+poBtn("relire","Réessayer","s sm");
  const vus={},L=PO.membres.filter(m=>!vus[m.a]&&(vus[m.a]=1));
  return'<h3>Qui a accès</h3><p class="hint2">Entrés par ton lien. '+(L.length?"":"Personne pour l'instant.")+'</p><ul class="lst">'+
    L.map(m=>'<li><div class="tx"><b>'+esc(m.n||"Sans prénom")+'</b><span>'+esc(m.a)+'</span></div><button type="button" class="btn s sm" data-po="retirer" data-a-mel="'+esc(m.a)+'">Retirer</button></li>').join("")+'</ul>'+
    (PO.bannis&&PO.bannis.length?'<h3>Retirés</h3><ul class="lst">'+PO.bannis.map(x=>'<li><div class="tx"><span>'+esc(x.a||"")+'</span></div><button type="button" class="btn s sm" data-po="remettre" data-id="'+esc(x.id)+'">Remettre</button></li>').join("")+'</ul>':'')+
    (prochesEnService()?'<p class="hint2">Le lien d\'équipage permet de modifier ; pour regarder seulement, sers-toi du lien des proches, plus bas.</p>':'')+'<p>'+poBtn("envoyer",prochesEnService()?"Envoyer le lien d'équipage":"Envoyer le lien")+' '+poBtn("couper","Couper ce lien","s")+'</p>'+poSansLienBloc()+vyInvitBloc()}
/* ---------- désigner sans lien (#551) : la personne se connecte avec Google et embarque depuis « Mes voyages » ---------- */
/* désigner n'a de sens que porte ouverte, et pour le seul propriétaire */
function poPeutDesigner(){return!!(ST&&ST.porte&&ISSK&&OWNER===UID&&PO.etat==="on")}
function poSansLienBloc(){if(PO.etat!=="on")return""; /* porte ouverte à tous : un retrait ne fermerait rien */
  const L=attendusRestants(PO.att,(window.RECETTE?"rec_":"")+TK.replace(/^rec_/,""),PO.membres,PO.bannis);
  return'<h3>Sans lien</h3><p class="hint2">Donne son adresse Google : la personne se connecte et trouve la croisière.</p>'+
    (PO.attRefus?'<p class="alr" role="alert">La base refuse. Les règles Firebase sont-elles à jour ?</p>':"")+
    (L.length?'<ul class="lst">'+L.map(x=>'<li><div class="tx"><b>'+esc(x.n||x.a)+'</b><span>'+(x.n?esc(x.a)+" · ":"")+'Attendu, pas encore entré</span></div><a class="btn s sm" href="'+esc(poPrevenir(x.a))+'">Prévenir</a><button type="button" class="btn s sm" data-po="oublier" data-a-mel="'+esc(x.a)+'">Retirer</button></li>').join("")+'</ul>':"")+
    '<form class="addf" id="attF"><input name="m" type="email" autocomplete="off" placeholder="adresse@gmail.com" aria-label="Adresse Google" required><input name="n" maxlength="40" placeholder="Prénom (facultatif)" aria-label="Prénom"><button class="btn">Désigner</button></form>'}
/* le message à envoyer : l'adresse de l'appli et le compte attendu, sans nom de croisière */
const poPrevenir=a=>voyMailto([a],"Tu es attendu à bord","Ouvre "+location.origin+location.pathname+" et va dans « Mes voyages » (à la toute première ouverture : « Déjà inscrit ? Se connecter », puis « Revoir un ancien voyage » ; sinon, sans voyage sur ton téléphone, « Retrouver mes voyages avec Google »). Connecte-toi avec Google, avec "+a+" : la croisière t'attend en tête, avec « Embarquer ».");
let poEnvoi=false;
async function poDesigner(a,n){const m=voyAdresse(a).a;if(!m){toast("Cette adresse n'a pas la bonne forme : rien n'est enregistré",5000);return false}
  if(!navigator.onLine){toast("Il faut du réseau : rien n'est enregistré",5000);return false}
  if(poEnvoi)return false;poEnvoi=true;let ok=false;
  try{
    /* les retirés et les inscrits sont relus ici : « Donner un accès » n'a pas forcément ouvert le menu du skipper */
    const[mm,bb]=await Promise.all([ST.porte.membres(),ST.porte.bannis()]);
    if(porteFiches(mm).some(x=>x.a===m)){toast(m+" est déjà à bord.",5000);poEnvoi=false;return true}
    if(porteFiches(bb).some(x=>x.a===m)&&!confirm("Tu avais retiré "+m+". La désigner de nouveau ?")){poEnvoi=false;return false}
    await ST.porte.designer({a:m,n:String(n||"").trim().slice(0,40),v:VOYAGE.nom,t:coAutre()?"w":"k"});ok=true;toast(m+" est attendu. Touche « Prévenir » pour lui écrire.",5000);PO.membres=null;renderCrew()}
  catch(e){console.warn("désigner",e);toast(e&&e.code==="permission-denied"?"La base refuse : rien n'est enregistré (croisière en historique, ou règles Firebase à mettre à jour).":e&&e.code==="timeout"?"Pas de réponse : on ne sait pas si c'est passé. Rouvre « Qui a accès » avec du réseau.":"Rien n'est enregistré : réessaie avec du réseau",7000)}
  poEnvoi=false;return ok}
$("crewP").addEventListener("submit",e=>{if(e.target.id!=="attF")return;e.preventDefault();poDesigner(e.target.elements.m.value,e.target.elements.n.value)});
let poLit=false;
async function porteLire(){if(poLit)return;poLit=true;
  try{const[m,b,a]=await Promise.all([ST.porte.membres(),ST.porte.bannis(),
      ST.porte.attendus().then(l=>{PO.attRefus=false;return l},e=>{PO.attRefus=!!e&&e.code==="permission-denied";return[]})]);PO.att=a;PO.membres=porteFiches(m);PO.bannis=porteFiches(b);await poCode();
      /* retiré ici même : la carte « Nouveau à bord » suit tout de suite (#636) */
      if(PN&&PN.L.length){PN.L=PN.L.filter(x=>PO.membres.some(y=>y.id===x.id));showNews()}}
  catch(e){console.warn("porte",e);if(!Array.isArray(PO.membres)){PO.membres=false;PO.refusee=!!e&&e.code==="permission-denied"}}
  PO.lu=Date.now();poLit=false;if(CT==="skipper")renderCrew()}
async function poCouper(){const code=await ST.porte.couper();LS.set("ion27:i:"+TK,code);if(CT==="skipper")renderCrew(); /* le mail préparé porte le lien */toast("Lien coupé. Envoie le nouveau à ceux qui ne sont pas encore entrés.",7000)}
$("crewP").addEventListener("click",e=>{const b=e.target.closest("[data-po]");if(!b)return;const a=b.dataset.po;
  const rate=x=>{console.warn("porte",x);toast("Rien n'a changé : réessaie avec du réseau",5000)},relis=()=>{PO.membres=null;renderCrew()};
  /* « Réessayer » allume aussi la porte, si les règles viennent d'être collées */
  if(a==="relire"){relis();porteDemarre().catch(x=>console.warn("porte",x))}
  else if(a==="envoyer")shareLink(crewLink(),"Rejoins l'équipage : "+VOYAGE.nom);
  else if(a==="couper"){if(confirm("Couper ce lien ? Il ne fera plus entrer personne. Ceux qui sont déjà entrés restent, et les personnes désignées pourront encore entrer."))poCouper().catch(rate)}
  else if(a==="remettre")ST.porte.remettre(b.dataset.id).then(relis,rate);
  else if(a==="retirer"||a==="oublier"){const mel=b.dataset.aMel;if(!confirm("Retirer "+mel+" ? Cette adresse ne pourra plus "+(a==="oublier"?"entrer.":"lire ni écrire. Ce qui est déjà sur son téléphone y reste.")))return;
    ST.porte.retirer(mel).then(async()=>{if(confirm("Couper aussi le lien ? Sinon la personne peut revenir avec un autre compte Google."))
      await poCouper().catch(x=>{console.warn("porte",x);toast("Retiré, mais le lien n'est pas coupé : réessaie avec du réseau",6000)});relis()}).catch(rate)}});

/* ---------- skipper : qui vient de s'inscrire (#636) ---------- */
/* var : showNews peut passer avant la lecture de ce fichier. lu : dernière lecture (une par minute au plus) ;
   vus : gardés sur le téléphone, identifiants seuls (ni adresse ni prénom) */
var PN;
const poNEtat=()=>PN||(PN={lu:0,L:[],vus:null});
const poNCle=()=>porteCle("inscrits");
const poNSkipper=()=>!!(ISSK&&OWNER===UID&&ST&&ST.porte);
function poNVus(){const e=poNEtat();try{const v=JSON.parse(LS.get(poNCle()));if(Array.isArray(v))e.vus=v}catch(_){}return e.vus}
function poNGarde(v){poNEtat().vus=v;LS.set(poNCle(),JSON.stringify(v.slice(-200)))}
/* hors ligne ou refus : rien n'est montré ni retenu, on relira dans dix secondes. Redessiné aussi quand la liste se vide
   (personne retirée depuis). */
async function poNLire(){const e=poNEtat();try{const m=porteFiches(await ST.porte.membres()),r=nouveauxInscrits(m,poNVus(),UID),avant=JSON.stringify(e.L);
    poNGarde(r.vus);e.L=r.neufs;if(JSON.stringify(e.L)!==avant)showNews()}catch(_){e.lu=Date.now()-50000}}
/* la carte de l'accueil, dessinée avec les annonces ; suite : il y a des annonces derrière */
function porteNouveaux(suite){if(!poNSkipper())return"";const e=poNEtat();
  if(Date.now()-e.lu>60000){e.lu=Date.now();poNLire()}
  if(!e.L.length)return"";
  const noms=e.L.map(m=>m.n||"quelqu’un sans prénom"),qui=noms.length>1?noms.slice(0,-1).join(", ")+" et "+noms[noms.length-1]:noms[0];
  return'<div class="newsb neuf"><b>👋 Nouveau à bord</b><p>'+esc(qui.charAt(0).toUpperCase()+qui.slice(1))+(noms.length>1?" se sont inscrits":" s’est inscrit")+' avec Google.</p><button type="button" data-neuf="ok">OK, vu</button> <button type="button" class="neufv" data-neuf="voir">Voir qui a accès</button>'+(suite?'<span class="newsh">glisse pour la suite →</span>':'')+'</div>'}
function poNVu(){const e=poNEtat();poNGarde((poNVus()||[]).concat(e.L.map(m=>m.id)));e.L=[];showNews()}
document.addEventListener("click",e=>{const b=e.target.closest("[data-neuf]");if(!b)return;const voir=b.dataset.neuf==="voir";poNVu();
  if(voir){PO.membres=null;openSkipper(false);skVa("acces","equipage")}});
/* l'appli reprise après un moment : on regarde de nouveau */
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&poNSkipper())showNews()});
addEventListener("online",()=>{if(poNSkipper()){poNEtat().lu=0;showNews()}});

addEventListener("online",()=>{if(PO.prete)porteDemarre().catch(e=>console.warn("porte",e))});
/* première ouverture tout de suite ; la suite dès que la base répond */
poOuvre();
{const entree=SS.get("ion27:porte-entree");SS.set("ion27:porte-entree",null);
  if(porteSansLien()){PO.sansLien=true;poMontre(lienDit()?"p4":"p1")}
  else if(porteNeuf()){if(SS.get("ion27:porte-attente")){SS.set("ion27:porte-attente",null);poMontre("p4");poAttend()}else poMontre(entree?"p4":"p1")}}
{const t=setInterval(()=>{if(!ST)return;clearInterval(t);PO.prete=true;poMaj();porteDemarre().catch(e=>console.warn("porte",e)).finally(()=>{if(PO.attente&&!PO.occupe)poAttend(false)})},200)} /* un toucher en cours efface lui-même son attente */
