//~ Le lien des proches, en lecture seule (3.6). Côté base : fb/proches.js ; règles : vues/ (firestore.rules).
//~ Sommaire : base · le proche (entrée, lecture, fin) · le skipper (bloc, publication, gestes).

const PR={api:null,apply:null,v:"",prenom:"",tour:0,liste:null,fiches:null,refusee:false,lit:null,lu:0,occupe:false,aPublier:false};
/* essais à l'écran seulement, sur la page locale : la base des proches est donnée par l'essai */
const prEssai=()=>new URLSearchParams(location.search).has("local")&&window.PROCHE_ESSAI||null;

/* ---------- le proche ---------- */
async function procheApiCharge(){if(PR.api)return PR.api;const e=prEssai();if(e&&e.visite)return PR.api=e.visite;
  const cfg=window.FIREBASE_CONFIG;if(!cfg||!cfg.apiKey||new URLSearchParams(location.search).has("local"))return null; /* démo : aucun appel à la base */
  await freshFb();const m=await import("./fb.js");return PR.api=await m.ouvreProche(cfg,window.FIREBASE_EMU||null,window.RECETTE?"recette":undefined,APERCU)}
/* la présentation, qui parle de l'appli et jamais d'un voyage ; vue une fois, on arrive droit à l'entrée */
function procheIntro(){if(APERCU)return;PO.proche=true;PO.prete=!!PR.api;poMontre(LS.get("ion27:pres:proche")?"p4":"p1")}
/* appelé par initVisitor, après la copie gardée sur le téléphone */
async function procheVisite(apply){PR.apply=apply;PR.v=vueLien(VK,true);
  if(!LS.get("ion27:pub:"+VK))procheIntro();
  addEventListener("online",()=>procheLit().catch(e=>console.warn("proche",e)));
  await procheLit()}
/* un seul passage à la fois ; hors ligne, rien ne change : la copie gardée reste */
async function procheLit(){const tour=++PR.tour;
  for(let w=2000;tour===PR.tour;w=Math.min(60000,w*2)){
    let r=null,api=null;
    try{api=await procheApiCharge();if(!api)return;if(PO.proche){PO.prete=true;poMaj()}r=await api.lire(PR.v)}catch(e){console.warn("proche",e)}
    if(tour!==PR.tour)return;
    if(r&&r.etat==="ok"){procheOuvre(r.page);return}
    if(r&&r.etat==="connexion"){if(APERCU){apEtat("Aperçu pas à jour");return}if(!PO.vue)procheIntro();else poMaj();return}
    if(PO.attente&&(!r||r.etat==="inconnu")){poAttend(false);toast("Connecté, mais la base ne répond pas : je réessaie",5000)}
    if(APERCU&&r&&(r.etat==="nouveau"||r.etat==="adresse")){apEtat("Aperçu pas à jour");return}
    /* jamais inscrit sans un geste : le prénom est proposé, la personne touche « Entrer » */
    if(r&&r.etat==="nouveau"){PO.proche=true;PR.prenom=PR.prenom||LS.get("ion27:visname")||api.compte().prenom;if(PO.vue!=="procheNom")poMontre("procheNom");return}
    if(r&&r.etat==="adresse"){PO.proche=true;poMontre("adresse");return}
    if(r&&r.etat==="coupe"){procheFin();return}
    if(APERCU)apEtat("Aperçu pas à jour");
    else if(!LS.get("ion27:pub:"+VK)&&!PO.vue)procheIntro();
    await retryWait(w)}}
function procheOuvre(page){if(PO.proche)poFerme();PO.proche=false;LS.set("ion27:pres:proche","1");
  if(page){if(!APERCU)LS.set("ion27:pub:"+VK,JSON.stringify(page));PR.apply(page);majRecu()}
  if(APERCU)apEtat(page&&page.at>=+SS.get("ion27:apat")?"Aperçu":"Aperçu pas à jour");else visBadge()}
/* la base a refusé : la copie du téléphone s'efface. Jamais sur une panne de réseau. */
function procheFin(){if(APERCU){apEtat("Aperçu pas à jour");return}LS.set("ion27:pub:"+VK,null);PR.apply({});PUBV=null;PO.proche=true;poMontre("procheFin")}
async function procheEntre(n){if(!n||PR.occupe)return;if(!navigator.onLine){toast("Il faut du réseau pour entrer");return}
  PR.occupe=true;PR.prenom=n.slice(0,40);LS.set("ion27:visname",PR.prenom);
  try{const r=await PR.api.entrer(PR.v,n);
    if(r.etat==="inconnu"){toast("Pas de réponse : réessaie avec du réseau",5000);poMontre("procheNom")}
    else if(r.etat==="adresse")poMontre("adresse");
    else{PR.occupe=false;const l=await PR.api.lire(PR.v);if(l.etat==="ok")procheOuvre(l.page);else if(l.etat==="inconnu")await procheLit();else procheFin()}}
  finally{PR.occupe=false}}
/* dans le geste même : la fenêtre Google ne s'ouvre pas après une attente */
function procheConnecte(){if(PR.occupe||!PR.api){toast("Encore un instant : la connexion se prépare");return}
  if(!navigator.onLine){toast("Il faut du réseau pour se connecter");return}
  PR.occupe=true;LS.set("ion27:pres:proche","1");
  PR.api.connecter().then(()=>{PR.occupe=false;poAttend();return procheLit()})
    .catch(e=>{console.warn("proche",e);toast("La connexion Google n'a pas abouti",5000)}).finally(()=>{PR.occupe=false;if(PO.attente)poAttend(false)})}
/* un téléphone d'équipage qui a touché le lien : de quoi revenir à son voyage */
const procheRetour=()=>LS.get("ion27:k")?poBtn("revoyage","Revenir à mon voyage","lnk"):"";
function procheRevient(){LS.set("ion27:v",null);history.replaceState({ion:0},"",location.pathname+location.search);location.reload()}
function procheChange(){PR.api.changer().then(()=>{LS.set("ion27:pub:"+VK,null);LS.set("ion27:visname",null);location.reload()},()=>toast("Il faut du réseau"))}

/* ---------- le skipper ---------- */
/* null : pas de lien des proches ici (second voyage, démo, pas le propriétaire) */
function prochesBase(){if(coAutre()||window.DEMO)return null;const e=prEssai();return e&&e.skipper||(ST&&ST.proches&&OWNER===UID?ST.proches:null)}
/* la base répond sur les proches : sinon (règles d'avant, hors ligne) l'ancien lien garde tous ses boutons */
function prochesEnService(){if(!prochesBase())return false;if(PR.liste===null)prochesLire();return Array.isArray(PR.liste)}
const prLien=v=>location.origin+location.pathname+"#x=vues/"+v;
/* une seule lecture à la fois ; appelée pendant qu'une autre tourne, elle rend la même */
function prochesLire(){const B=prochesBase();if(!B)return Promise.resolve();
  return PR.lit||(PR.lit=(async()=>{
    try{const L=await B.liste(),c=prochesCourant(L);PR.fiches=c?await B.visiteurs(c.v):[];PR.liste=L;PR.refusee=false}
    catch(e){console.warn("proches",e);PR.refusee=!!e&&e.code==="permission-denied";if(!Array.isArray(PR.liste))PR.liste=false}
    PR.lu=Date.now();PR.lit=null;if(CT==="skipper")renderCrew()})())}
function prochesBloc(){if(!ISSK||!prochesBase())return"";
  if(PR.liste===null){prochesLire();return'<h3>Proches, lecture seule</h3><p class="hint2">Lecture de la liste…</p>'}
  if(Date.now()-PR.lu>15000)prochesLire();
  const tete='<h3>Proches, lecture seule</h3>';
  if(PR.liste===false)return tete+'<p class="hint2">'+(PR.refusee?"La base refuse la lecture. Les règles Firebase sont-elles à jour ?":"Liste illisible sans réseau.")+'</p><button type="button" class="btn s sm" data-pr="relire">Réessayer</button>';
  const c=prochesCourant(PR.liste);
  if(!c)return tete+'<p class="hint2">Un lien à part : la personne se connecte avec Google et regarde le voyage, sans rien modifier. Tu vois qui est entré.</p><button type="button" class="btn s skm" data-pr="creer">Créer le lien des proches</button>';
  const F=(PR.fiches||[]).slice().sort((a,b)=>(a.at||0)-(b.at||0)),dedans=F.filter(f=>!f.r),sortis=F.filter(f=>f.r),
    ligne=(f,b)=>'<li><div class="tx"><b>'+esc(f.n||"Sans prénom")+'</b><span>'+esc(f.a)+(f.at&&!f.r?" · "+new Date(f.at).toLocaleDateString("fr-FR",{day:"numeric",month:"short"}):"")+'</span></div>'+b+'</li>';
  return tete+'<p class="hint2">'+(c.etat==="plein"?"Plus personne ne peut entrer. Ceux qui sont là regardent encore. ":c.nb>=60?"Le lien est plein (60 personnes). ":"")+(dedans.length?"":"Personne pour l'instant.")+'</p>'+
    (dedans.length?'<ul class="lst">'+dedans.map(f=>ligne(f,'<button type="button" class="btn s sm" data-pr="retirer" data-h="'+esc(f.h)+'">Retirer</button>')).join("")+'</ul>':"")+
    (sortis.length?'<h3>Proches retirés</h3><ul class="lst">'+sortis.map(f=>ligne(f,'<button type="button" class="btn s sm" data-pr="remettre" data-h="'+esc(f.h)+'">Remettre</button>')).join("")+'</ul>':"")+
    '<div class="pa"><button type="button" class="btn s skm" data-pr="envoyer">Envoyer le lien des proches</button><button type="button" class="btn s skm" data-pr="voir">👀 Voir comme eux</button>'+
    '<button type="button" class="btn s sm" data-pr="'+(c.etat==="plein"?"ouvrir":"fermer")+'">'+(c.etat==="plein"?"Laisser entrer à nouveau":"Ne plus laisser entrer")+'</button><button type="button" class="btn d sm" data-pr="couper">Couper pour tous</button></div>'}
/* la copie montrée suit les modifications du skipper, comme la vitrine (schedPub) ; jamais toute seule en recette */
let prT=0;
/* pourquoi ne pas publier maintenant : le contenu pas encore reçu ne doit pas remplacer la bonne page */
const prGarde=()=>(typeof cvPubGarde==="function"?cvPubGarde():"")||(pubPret()?"":PUB_ATTENTE);
async function prochesPublie(){const B=prochesBase(),non=prGarde();if(!B)return PUB_ATTENTE;if(non)return non;
  await prochesLire(); /* un lien créé ou coupé sur un autre appareil */
  const c=prochesCourant(PR.liste);if(!c)return"Aucun lien des proches";
  try{const d=pubData();await B.publier(c.v,d);PUBAT=d.at;PR.aPublier=false;return""}
  catch(e){console.warn("proches",e);PR.aPublier=true;return e&&e.code==="permission-denied"?"La base refuse la publication : vérifie les règles Firebase":"La vue des proches n'est pas partie : réseau absent ou trop lent"}}
addEventListener("online",()=>{if(PR.aPublier)prochesPublie()});
const prSchedPub=schedPub;
// eslint-disable-next-line no-func-assign
schedPub=function(){prSchedPub();if(window.RECETTE||VIS||!ISSK)return;
  /* le rôle de propriétaire peut arriver après les données : jugé au moment de publier */
  clearTimeout(prT);prT=setTimeout(()=>{if(prochesBase()&&pubPret())prochesPublie()},5000)};
const PR_GESTES={
  async relire(){PR.liste=null},
  /* les trois gestes qui publient attendent d'abord la fin de la lecture (#566) */
  async creer(){if(pubEnLecture()){await pubPatiente();if(!surSkipper())return}const non=prGarde();if(non){toast(non,5000);return}toast("Création du lien…",40000);
    await prochesBase().creer(pubData());toast("Lien créé. Envoie-le à tes proches.",5000);PR.liste=null},
  async envoyer(){if(pubEnLecture()){await pubPatiente();if(!surSkipper())return}const c=prochesCourant(PR.liste),err=await prochesPublie();if(err){toast(err,8000);return}shareLink(prLien(c.v),VOYAGE.nom+" (lecture seule)")},
  async voir(){if(pubEnLecture()){await pubPatiente();if(!surSkipper())return}const c=prochesCourant(PR.liste);toast("Préparation de l'aperçu…",40000);const err=await prochesPublie();if(err){toast(err,8000);return}
    if(!surSkipper()||on("sheet")||typing()||!quitPanel($("crewP")))return;
    SS.set("ion27:apat",String(PUBAT));SS.set("ion27:apret","1");
    history.replaceState({ion:0,ap:1},"",location.pathname+location.search+"#x=vues/"+c.v+"&ap=1");location.reload()},
  async retirer(h){const f=PR.fiches.find(x=>x.h===h);if(!f||!confirm("Retirer "+(f.n||f.a)+" ? Cette adresse ne pourra plus regarder."))return;
    await prochesBase().retirer(prochesCourant(PR.liste).v,h,true);PR.liste=null},
  async remettre(h){await prochesBase().retirer(prochesCourant(PR.liste).v,h,false);PR.liste=null},
  async fermer(){await prochesBase().etat(prochesCourant(PR.liste).v,"plein");PR.liste=null},
  async ouvrir(){await prochesBase().etat(prochesCourant(PR.liste).v,"on");PR.liste=null},
  async couper(){if(!confirm("Couper le lien des proches ? Plus personne ne pourra regarder avec ce lien, et il ne se rouvrira pas."))return;
    await prochesBase().couperTout();toast("Lien coupé");PR.liste=null}};
$("crewP").addEventListener("click",async e=>{const b=e.target.closest("[data-pr]");if(!b)return;
  if(navigator.onLine===false){toast("Pas de réseau : rien n'a changé. Réessaie avec du réseau.",5000);return}
  if(PR.occupe)return;PR.occupe=true;
  try{await PR_GESTES[b.dataset.pr](b.dataset.h)}
  catch(x){console.warn("proches",x);PR.liste=null;toast(x&&x.code==="permission-denied"?"La base refuse : rien n'a changé (règles Firebase à jour ?)":x&&x.code==="timeout"?"Pas de réponse : on ne sait pas si c'est passé. Vérifie la liste.":"Rien n'a changé : réessaie avec du réseau",6000)}
  PR.occupe=false;renderCrew()});
