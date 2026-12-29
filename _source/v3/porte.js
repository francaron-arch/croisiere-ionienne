//~ L'entrée avec Google (#535) : première ouverture en pleine page, inscription, refus, « Qui a accès » du skipper.
//~ Sommaire : écrans · démarrage · connexion · skipper. Côté base : fb/porte.js ; choix de l'écran : porteSuite (core.js).

const PO={vue:"",prete:false,etat:"",occupe:false,membres:null,bannis:null,refusee:false,attente:false,lu:0,tourne:false,suit:false};
/* le nom de l'appli, ses deux sens et sa devise (choix de François, 28 et 29/12) : écrits ici seulement ; l'aperçu du
   lien (app.html, icons/partage.png) les reprend, U537 vérifie l'accord */
const PO_APP={nom:"Kairos",grec:"καιρός",sens:["le moment opportun","le temps qu’il fait"],devise:"Le bon moment, le bon endroit, les bonnes personnes."};
/* le mot dessiné (#537) : chaque lettre grecque au-dessus de la nôtre, le soleil de l'icône à la place du « o ».
   Un lecteur d'écran lit le seul nom : le dessin lui est caché, sinon il l'épellerait. */
const poMot=()=>{const col=(t,c)=>[...t].map(l=>c==="l"&&l==="o"?'<span data-soleil></span>':'<span class="'+c+'">'+l+'</span>').join("");
  return'<h2 class="pomot"><span class="polu">'+PO_APP.nom+'</span><span class="pocles" aria-hidden="true">'+col(PO_APP.grec,"g")+'<span class="t"></span>'.repeat(6)+
    col(PO_APP.nom.toLowerCase(),"l")+'</span></h2>'};
const porteCle=n=>"ion27:"+n+":"+TK;
/* Première ouverture : tout de suite, sans attendre la base. Pas sur le faux Firebase ni en démonstration locale, sauf
   si un essai la demande. */
const porteNeuf=()=>doitPresenter({vis:VIS,tk:TK,me:ME,vu:LS.get(presKey())})&&(LS.get("ion27:porte-essai")==="1"||
  !!(window.FIREBASE_CONFIG&&window.FIREBASE_CONFIG.apiKey&&!window.FIREBASE_EMU&&!new URLSearchParams(location.search).has("local")&&!window.DEMO));

/* ---------- écrans ---------- */
const poL=(i,t,x)=>'<li><i aria-hidden="true">'+i+'</i><div><b>'+t+'</b>'+(x?'<span>'+x+'</span>':'')+'</div></li>';
const poBtn=(a,t,c)=>'<button type="button" class="btn'+(c?" "+c:"")+'" data-po="'+a+'">'+t+'</button>';
/* Porte éteinte ou pas encore posée : rien à demander à Google. La présentation reste, en deux pages (#535, retour de recette). */
const poLibre=()=>PO.etat==="off"||PO.etat==="absente";
const poPoints=n=>{const L=poLibre()?[1,2]:[1,2,3];return'<p class="popts" role="img" aria-label="Page '+n+' sur '+L.length+'">'+L.map(k=>'<span'+(k===n?' class="ici"':'')+'></span>').join("")+'</p>'};
const poGoogle=()=>(PO.attente?'<button type="button" class="btn pog" data-po="google" disabled>Connexion en cours…</button>':poBtn("google",PO.prete?"Continuer avec Google":"Un instant…","pog"))+poBtn("demo","Voir la démo","s");
const PO_VUES={
  p1:()=>poMot()+'<p class="posens">'+PO_APP.sens[0]+'<span>'+PO_APP.sens[1]+'</span></p><div class="pob">'+poPoints(1)+poBtn("p2","Suivant")+(poLibre()?'':poBtn("p3","Déjà inscrit ? Se connecter","lnk"))+'</div>',
  p2:()=>'<h2>Ce que tu peux faire</h2><ul>'+poL("🗺️","Suivre la semaine, jour par jour","Mouillages, ports, randos")+poL("👍","Proposer des idées","Et donner ton avis")+poL("🎒","Préparer ton sac","Et dire qui apporte quoi")+poL("📶","Lire sans réseau","Une fois ouverte, elle se lit en mer")+'</ul><div class="pob">'+poPoints(2)+(poLibre()?poBtn("fin","Commencer"):poBtn("p3","Suivant"))+'</div>',
  p3:()=>'<h2>Pourquoi Google ?</h2><ul>'+poL("👥","Savoir qui monte à bord","Le skipper voit ton adresse")+poL("🔒","Garder les photos entre nous","")+poL("📱","Te reconnaître","Sur un autre téléphone aussi")+'</ul><p class="pon">Aucun mot de passe à créer. L\'appli ne lit ni tes mails ni tes contacts.</p><div class="pob">'+(ME?'':poPoints(3))+poGoogle()+'</div>',
  messagerie:()=>'<h2>Ouvre la page dans Safari ou Chrome</h2><p class="pon">Depuis cette messagerie, la connexion Google ne marche pas toujours. Touche ••• puis « Ouvrir dans le navigateur ».</p><div class="pob">'+poBtn("copier","Copier le lien")+poBtn("p3b","Essayer quand même","s")+poBtn("demo","Voir la démo","s")+'</div>',
  lien:()=>'<h2>Ce lien n\'est plus valable</h2><p class="pon">Demande le nouveau lien au skipper, puis touche-le.</p><div class="pob">'+poBtn("demo","Voir la démo","s")+poBtn("changer","Changer de compte","s")+'</div>',
  adresse:()=>'<h2>Google ne donne pas ton adresse</h2><p class="pon">Ce compte n\'a pas d\'adresse vérifiée. Prends-en un autre.</p><div class="pob">'+poBtn("changer","Changer de compte")+poBtn("demo","Voir la démo","s")+'</div>',
  refus:()=>'<h2>Ce voyage ne t\'est pas ouvert</h2><p class="pon">Vois avec le skipper si c\'est une erreur.</p><div class="pob">'+poBtn("demo","Voir la démo","s")+poBtn("changer","Changer de compte","s")+'</div>'};
function poMontre(v){let D=$("porte");if(!D){D=document.createElement("div");D.id="porte";D.setAttribute("role","dialog");D.setAttribute("aria-modal","true");document.body.appendChild(D);D.addEventListener("click",poClic);poGlissable(D)}
  PO.vue=v;D.setAttribute("aria-label","Entrer à bord");D.innerHTML=PO_VUES[v]();D.classList.toggle("p1",v==="p1");D.classList.add("on");D.scrollTop=0;document.documentElement.classList.add("aporte")}
/* le doigt fait comme « Suivant » et « retour » ; pas pour quelqu'un déjà à bord, qui n'a que la page de Google */
function poGlissable(D){let x=null,y=0;
  D.addEventListener("pointerdown",e=>{x=e.clientX;y=e.clientY});D.addEventListener("pointercancel",()=>{x=null});
  D.addEventListener("pointerup",e=>{if(x===null||ME)return;const v=porteGlisse(PO.vue,e.clientX-x,e.clientY-y);x=null;
    if(v==="p3")poP3();else if(v)poMontre(v)})}
/* après la fenêtre Google, plusieurs échanges avec la base : sans un mot, l'écran semblait figé.
   PO.attente : la page peut être redessinée entre-temps, l'attente doit y rester. */
function poAttend(oui=true){PO.attente=oui;if(PO.vue==="p3")poMontre("p3")}
function poFerme(){const D=$("porte");if(D)D.classList.remove("on");PO.vue="";document.documentElement.classList.remove("aporte")}
/* « Urgences » reste ouvert à tous : l'écran s'efface le temps de les lire, puis revient. */
document.addEventListener("click",e=>{if(!PO.vue||!e.target.closest("#urgTop"))return;const D=$("porte");D.classList.remove("on");
  document.documentElement.classList.remove("aporte");const t=setInterval(()=>{if($("infoP").classList.contains("on"))return;clearInterval(t);if(PO.vue){D.classList.add("on");document.documentElement.classList.add("aporte")}},600)},true);

/* « Pourquoi Google ? », ou d'abord la sortie de la messagerie */
const poP3=()=>poLibre()?poFini(false):poMontre(dansMessagerie(navigator.userAgent)?"messagerie":"p3");
/* le code du lien suit celui de la base : après une coupure, un inscrit ne partage pas un lien mort */
async function poCode(){const c=await ST.porte.codeLire();if(typeof c==="string")LS.set("ion27:i:"+TK,c||null)}

/* ---------- démarrage ---------- */
/* un seul passage à la fois ; appelé pendant qu'un autre tourne, il repasse après lui (la connexion a pu changer) */
async function porteDemarre(){if(VIS||!TK||!ST||!ST.porte)return;
  if(PO.tourne){await PO.tourne.catch(()=>{});return porteDemarre()}
  PO.tourne=porteVoit().finally(()=>{PO.tourne=false});return PO.tourne}
/* les trois premières lectures partent ensemble : l'une après l'autre, l'attente s'additionnait en 4G (#535) */
async function porteVoit(){const[etat,rangee,pr]=await Promise.all([ST.porte.etat(),
    Promise.resolve(ST.histoire&&ST.histoire.etat()).catch(()=>false),ST.porte.proprio()]);PO.etat=etat;
  if(etat==="inconnue"){if(LS.get(porteCle("refus")))poMontre("refus");return}
  /* croisière rangée : ses propres écrans suffisent, personne ne s'y inscrit plus */
  if(rangee){poFerme();return}
  let proprio=pr;
  /* premier passage du skipper : son rôle se prend après la connexion, attendu dix secondes au plus */
  for(let n=0;n<50&&!proprio&&!SKSUR;n++)await new Promise(r=>setTimeout(r,200));
  proprio=!!proprio||OWNER===UID;
  if(proprio&&etat==="absente"){try{if(await ST.porte.ouvrir())PO.etat="on"}catch(e){console.warn("porte",e)}}
  const google=ST.porte.google(),moi=google?await ST.porte.moi():{membre:false,banni:false};
  const s=porteSuite({porte:PO.etat,google,membre:moi.membre,banni:moi.banni,proprio});
  if(s==="refus"){LS.set(porteCle("refus"),"1");poMontre("refus")}
  else if(s==="connexion"){if(!PO.vue){if(ME)poP3();else poMontre("p1")}}
  else if(s==="inscrire")await poEntrer();
  else{if(moi.membre){LS.set(porteCle("refus"),null);LS.set("ion27:recu:"+TK,"1");
      if(PO.etat==="on"&&!proprio&&!PO.suit){PO.suit=true;ST.porte.suivre(()=>{LS.set(porteCle("refus"),"1");poMontre("refus")})}
      const n=ME?mName(ME):"?";if(n!=="?"&&LS.get(porteCle("nomme"))!==n)ST.porte.nommer(n).then(ok=>{if(ok!==false)LS.set(porteCle("nomme"),n)})}
    if(moi.membre||proprio)poCode().catch(()=>{});
    /* porte éteinte ou pas encore posée : tout est comme avant, un nouveau téléphone n'a pas besoin de Google */
    /* les deux premières pages restent sous les yeux (les retirer ressortait l'ancienne présentation) ; la troisième n'a plus d'objet */
    if(PO.vue&&!google&&poLibre()){if(PO.vue==="p1"||PO.vue==="p2")poMontre(PO.vue);else poFini(false)}
    else if(PO.vue&&google)poFini(false);else if(PO.vue==="p3")poMontre("p3");
    poPrenom()}}
/* inscription, puis on recharge : les dossiers refusés jusque-là se relisent tous */
async function poEntrer(){try{await ST.porte.entrer(LS.get("ion27:i:"+TK)||"")}
  catch(e){if(e&&e.code==="banni"){LS.set(porteCle("refus"),"1");poMontre("refus")}else if(e&&e.code==="lien")poMontre("lien");else if(e&&e.code==="google")poMontre("adresse");else{console.warn("porte",e);toast("Entrée impossible pour l'instant : réessaie avec du réseau",5000)}return}
  LS.set(porteCle("refus"),null);LS.set("ion27:recu:"+TK,"1");await ST.porte.noter();if(ME)await ST.porte.nommer(mName(ME)==="?"?"":mName(ME));
  poFini(PO.etat==="on")}
function poFini(recharger){LS.set(presKey(),"1");if(!ME)LS.set(porteCle("prenom"),"1");poFerme();if(recharger)location.reload();else poPrenom()}
/* le prénom, après la connexion : la fenêtre habituelle, préremplie avec celui du compte Google */
function poPrenom(){if(ME||!LS.get(porteCle("prenom")))return;
  if(!GOT.crew){setTimeout(poPrenom,500);return}
  LS.set(porteCle("prenom"),null);openWho("court");const i=document.querySelector("#whoF input");if(i&&ST.porte)i.value=ST.porte.prenomGoogle()}

/* ---------- connexion ---------- */
function poClic(e){const b=e.target.closest("[data-po]");if(!b)return;const a=b.dataset.po;
  if(a==="p2")poMontre("p2");
  else if(a==="p3")poP3();
  else if(a==="fin")poFini(false);
  else if(a==="p3b")poMontre("p3");
  else if(a==="demo"){if(!navigator.onLine){toast("La démo demande du réseau");return}location.href="demo/"}
  else if(a==="copier"){copy(crewLink());toast("Lien copié")}
  else if(a==="changer")ST.porte.changer().then(()=>{LS.set(porteCle("refus"),null);location.reload()},()=>toast("Il faut du réseau"));
  else if(a==="google")poConnecte()}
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
    '<p>'+poBtn("envoyer","Envoyer le lien")+' '+poBtn("couper","Couper ce lien","s")+'</p>'}
let poLit=false;
async function porteLire(){if(poLit)return;poLit=true;
  try{const[m,b]=await Promise.all([ST.porte.membres(),ST.porte.bannis()]);PO.membres=porteFiches(m);PO.bannis=porteFiches(b);await poCode()}
  catch(e){console.warn("porte",e);if(!Array.isArray(PO.membres)){PO.membres=false;PO.refusee=!!e&&e.code==="permission-denied"}}
  PO.lu=Date.now();poLit=false;if(CT==="skipper")renderCrew()}
async function poCouper(){const code=await ST.porte.couper();LS.set("ion27:i:"+TK,code);toast("Lien coupé. Envoie le nouveau à ceux qui ne sont pas encore entrés.",7000)}
$("crewP").addEventListener("click",e=>{const b=e.target.closest("[data-po]");if(!b)return;const a=b.dataset.po;
  const rate=x=>{console.warn("porte",x);toast("Rien n'a changé : réessaie avec du réseau",5000)},relis=()=>{PO.membres=null;renderCrew()};
  /* « Réessayer » allume aussi la porte, si les règles viennent d'être collées */
  if(a==="relire"){relis();porteDemarre().catch(x=>console.warn("porte",x))}
  else if(a==="envoyer")shareLink(crewLink(),"Rejoins l'équipage : "+VOYAGE.nom);
  else if(a==="couper"){if(confirm("Couper ce lien ? Il ne fera plus entrer personne. Ceux qui sont déjà entrés restent."))poCouper().catch(rate)}
  else if(a==="remettre")ST.porte.remettre(b.dataset.id).then(relis,rate);
  else if(a==="retirer"){const mel=b.dataset.aMel;if(!confirm("Retirer "+mel+" ? Cette adresse ne pourra plus lire ni écrire. Ce qui est déjà sur son téléphone y reste."))return;
    ST.porte.retirer(mel).then(async()=>{if(confirm("Couper aussi le lien ? Sinon la personne peut revenir avec un autre compte Google."))
      await poCouper().catch(x=>{console.warn("porte",x);toast("Retiré, mais le lien n'est pas coupé : réessaie avec du réseau",6000)});relis()}).catch(rate)}});

addEventListener("online",()=>{if(PO.prete)porteDemarre().catch(e=>console.warn("porte",e))});
/* première ouverture tout de suite ; la suite dès que la base répond */
if(porteNeuf()){if(SS.get("ion27:porte-attente")){SS.set("ion27:porte-attente",null);poMontre("p3");poAttend()}else poMontre("p1")}
{const t=setInterval(()=>{if(!ST)return;clearInterval(t);PO.prete=true;if(PO.vue==="p3")poMontre("p3");porteDemarre().catch(e=>console.warn("porte",e)).finally(()=>{if(PO.attente&&!PO.occupe)poAttend(false)})},200)} /* un toucher en cours efface lui-même son attente */
