//~ « Mes voyages » (3.0, ticket 400) : le panneau, sa navigation et « retour », la liste, la carte de tous les voyages, les années.
//~ Dernier fichier de la 3.0 par ordre alphabétique : c'est lui qui démarre, une fois tous les autres lus.
/* ---------- état ----------
   Tout vit en mémoire et se lâche à la fermeture : rien du voyage dans le téléphone (ni localStorage, ni cache),
   sauf les voyages que la personne a choisi de garder (voyage-garder.js).
   pile : les écrans ouverts, du plus ancien au plus récent : {vue: "liste" | "cartes" | "annees" | "voyage" | "jour" | "carte" |
   "import" | "histo" (voyage-histoire.js) | "neuf" (second-creer.js) | "retraits" | "partage" | "personnes" | "personne" | "lien", …}.
   Chaque écran compte pour un « retour » d'Android (LAYERS, fermer.js). */
let VYB=null;
const VYE={pile:[],liste:null,etat:"",couv:{},v:null,vEtat:"",grandes:{},photo:null,groupe:null,choix:null,imp:null,tour:0,tourV:0,tourL:0,msg:"",
  /* fin : arrête le suivi en direct ; annuls, dec, auteurs : voyage-retrait.js ; pa, lien : voyage-partage.js ; qui : compte connu ; dem : demandes par voyage */
  fin:null,annuls:[],dec:null,ch:null,co:null,coM:[],fo:null,aj:null,br:[],monNom:"",defaire:[],auteurs:null,pa:null,lien:"",lienE:"",lienM:"",qui:"",dem:{},couvDe:{},couvManque:false,vuL:0,vuA:0}; /* tour : la liste ; tourV : le voyage ouvert ; tourL : le lien */
const vyRec=()=>!!window.RECETTE;
/* La base des voyages : la vraie (accès réservé, ticket 395) quand elle est là, sinon celle en mémoire des essais
   (essais/voyage-memoire.js : dans la recette seulement ; la vraie appli dit alors qu'il faut du réseau).
   Un seul point de choix. Les essais donnent un état de départ et une identité (window.VY_GRAINE, VY_MOI, VY_PANNE). */
const vyLocal=()=>/[?&]local\b/.test(location.search)||!(window.FIREBASE_CONFIG&&window.FIREBASE_CONFIG.apiKey);
function vyBase(){if(VYB)return VYB;
  if(typeof ST==="object"&&ST&&ST.voyages)VYB=ST.voyages;
  /* en mode démo, sans attendre l'appli : un visiteur n'a jamais de ST */
  else if(typeof vyMemoire==="function"&&vyLocal()&&(window.VY_MOI||(ST&&ST.mode==="local")))VYB=vyMemoire({graine:window.VY_GRAINE,moi:window.VY_MOI||{uid:ST.uid,google:ST.isGoogle(),mel:ST.isGoogle()?"moi@example.com":"",chef:ISSK},enLigne:()=>navigator.onLine,rec:vyRec(),panne:window.VY_PANNE,muet:window.VY_MUET});
  if(VYB){VYE.qui=VYB.moi().google?VYB.moi().uid:"";VYB.surChangement(()=>vyCompteChange(VYB))}
  return VYB}
/* La vraie base s'ouvre à part et prend un instant (connexion des voyages, ticket 395) : on l'attend avant de
   demander « qui suis-je ». Faux : elle ne s'ouvre pas (pas de réseau), l'écran propose de réessayer. */
async function vyPrete(){if(vyBase())return true;
  /* sans invitation 2027, ou chez un visiteur, l'appli n'ouvre pas la base : on ouvre la connexion des voyages seule */
  if((!TK||VIS)&&!vyLocal()){try{await freshFb();const m=await import("./fb.js");VYB=await m.ouvreVoyages(window.FIREBASE_CONFIG,window.FIREBASE_EMU||null,window.RECETTE?"recette":undefined)}catch(_){return false}
    VYE.qui=VYB.moi().google?VYB.moi().uid:"";VYB.surChangement(()=>vyCompteChange(VYB));return true}
  /* l'appli elle-même finit peut-être de se connecter (ST pas encore posé) : on lui laisse une dizaine de secondes */
  /* sans réseau, elle est prête tout de suite ou pas du tout : inutile de faire attendre */
  for(let n=0;n<(navigator.onLine?40:4)&&!(typeof ST==="object"&&ST);n++)await new Promise(r=>setTimeout(r,300));
  if(!VYB&&typeof ST==="object"&&ST&&ST.mode!=="local"&&!ST.voyages&&ST.ouvrirVoyages){try{await ST.ouvrirVoyages()}catch(_){return false}}
  return!!vyBase()}
const vyHaut=()=>VYE.pile[VYE.pile.length-1]||null;
const vyProf=()=>VYE.pile.length+(VYE.photo?1:0);
const vyMo=n=>(n/1e6).toFixed(1).replace(".",",")+" Mo";
/* un message d'erreur, toujours le même pour refusé, absent ou retiré ; à part : le réseau */
const vyMsg=code=>code==="reseau"?"Il faut du réseau.":code==="ferme"?"Ce voyage est en cours de remplacement par le skipper. Réessaie un peu plus tard.":"Ce voyage ne peut pas s'ouvrir.";

/* ---------- panneau, navigation, « retour » ---------- */
function vyPanneau(){let p=$("vyP");if(p)return p;
  p=document.createElement("aside");p.id="vyP";p.className="panel";p.setAttribute("role","dialog");p.setAttribute("aria-modal","true");p.setAttribute("aria-label","Mes voyages");
  p.innerHTML='<div class="px"><button data-vy="retour" aria-label="Revenir en arrière">‹</button><button data-vy="fermer" aria-label="Fermer mes voyages">✕</button></div><nav id="vyM" aria-label="Le voyage" hidden></nav><div id="vyB"></div><div id="vyA" hidden></div><div id="vyZ" hidden></div>';
  document.body.appendChild(p);
  p.addEventListener("click",vyClic);p.addEventListener("change",e=>{const t=e.target,d=t.dataset;if(t.id==="vyFichier")vyChoisi(t);else if(d.pav)vyPaCoche(t);else if(d.pac)vyPaCocheConnu(t);else if(d.pak)vyPaAvenirCoche(t);
    else if(d.ch==="fichiers")vyChFichiers(t);else if(d.ch==="range")vyChRange(d.id,t.value);else if(t.id==="btFichier")btChoisi(t);else if(d.co)vyCoSaisie(t);else if(d.fo)vyFoSaisie(t);else if(d.aj)vyAjNomme(t)});
  p.addEventListener("input",neSaisie);p.addEventListener("change",neSaisie);
  p.addEventListener("input",e=>{if(e.target.id==="vyPrenom"&&VYE.pa)VYE.pa.prenom=e.target.value;if(e.target.name==="vyst"&&VYE.pa)VYE.pa.statut=e.target.value;if(e.target.name==="vystc"&&VYE.pa)VYE.pa.statutC=e.target.value;if(e.target.name==="vystm"&&VYE.pa)VYE.pa.nouveau=e.target.value;if(e.target.id==="vyMel"&&VYE.pa){VYE.pa.saisie=e.target.value;VYE.pa.doute=""}
    /* le formulaire d'ajout retient la frappe sans se redessiner */
    if(e.target.dataset.co&&e.target.tagName!=="SELECT")vyCoSaisie(e.target);
    const c=e.target.dataset.fo;if((c==="texte"||c==="nom")&&VYE.fo)VYE.fo[c]=e.target.value});
  p.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.id==="vyMel"){e.preventDefault();vyPaAjoute()}});
  return p}
function vyOuvrir(){const p=vyPanneau();VYE.pile=[{vue:"liste"}];VYE.msg="";p.classList.add("on");vyDessine();vyCharge();syncHist();
  setTimeout(()=>{const b=p.querySelector('[data-vy="fermer"]');if(b)b.focus()},60)}
/* à la fermeture, tout est lâché : liste, voyage ouvert, images, carte */
function vyFermer(){const p=$("vyP");btLache();vyLache();vyGStop();vyLienOte();VYE.pa=null;VYE.dec=null;VYE.auteurs=null;VYE.dem={};VYE.veut={};VYE.couvDe={};VYE.tourL++;VYE.etat="";VYE.pile=[];VYE.liste=null;VYE.couv={};VYE.v=null;VYE.grandes={};VYE.photo=null;VYE.groupe=null;VYE.choix=null;VYE.ch=null;VYE.co=null;VYE.fo=null;VYE.aj=null;VYE.defaire=[];vyImpArret();VYE.tour++;VYE.tourV++;VYE.occupe=false;vyBilOte();
  if(HI.recharge){location.reload();return} /* téléphone vidé pendant que ce panneau était ouvert */
  vyCarteOte();VYC.vue=null;if(p){p.classList.remove("on");$("vyM").innerHTML="";$("vyM").hidden=true;$("vyB").innerHTML="";$("vyZ").innerHTML="";$("vyZ").hidden=true}syncHist();if(typeof accDessine==="function")accDessine()}
/* ouvrir un écran : la place de lecture de celui qu'on quitte est retenue, pour y revenir au même endroit */
function vyVa(e){const h=vyHaut(),p=$("vyP");if(h)h.pos=p.scrollTop;
  /* liste, carte de tous les voyages, années : trois façons de voir le même écran, une seule à la fois */
  if((e.vue==="cartes"||e.vue==="annees")&&h&&(h.vue==="cartes"||h.vue==="annees"))VYE.pile.pop();
  /* carte, jour, carte, jour… : au-delà de huit écrans on remplace le dernier, « retour » reste compté juste */
  if(VYE.pile.length>=8)VYE.pile.pop();
  vyPaRange();if(e.vue==="annees")vyBilRates();VYE.pile.push(e);if(e.vue==="voyage"&&!e.p){VYE.aj=null}if(e.vue==="voyage"){VYG.ask=null;VYG.msg=""}VYE.groupe=null;VYE.choix=null;vyCarteOte();vyDessine();p.scrollTop=0;syncHist()}
function vyRetour(){
  if(VYE.photo){vyPhotoFerme();return}
  const h=vyHaut();if(!h)return;
  /* pendant un import : on demande, et l'import reste reprenable */
  if(h.vue==="import"&&VYE.imp&&VYE.imp.encours&&!confirm("Arrêter l'import ? Ce qui est déjà entré reste, tu pourras le reprendre avec le même fichier."))return;
  if(h.vue==="import")vyImpArret();
  if(!vyPeutQuitter())return;
  if(h.vue==="corriger")VYE.co=null;
  if(h.vue==="ajout")VYE.fo=null;
  if(h.vue==="neuf"&&!NE.occ&&!NE.msg)neLache();
  if(h.vue==="choix")VYE.ch=null;
  /* ce qui a été corrigé dans le voyage se lit aussitôt dans la liste et dans « Bilan » */
  if(h.vue==="voyage"&&!h.p&&VYE.v&&!VYE.v.copie&&VYE.liste){const x=VYE.liste.find(x=>x.id===VYE.v.id);if(x&&!x.copie)Object.assign(x,VYE.v.fiche,{id:x.id,mien:x.mien});if(x&&!VYE.v.fiche.bat)delete x.bat}
  if(h.vue==="voyage"&&!h.p){btLache();vyLache();vyGStop();VYE.v=null;VYE.grandes={};VYE.tourV++;VYE.occupe=false}
  if(h.vue==="lien"){VYE.tourL++;vyLienOte()}
  VYE.pile.pop();if(!vyPaVue())VYE.pa=null;vyPaRange();VYE.groupe=null;VYE.choix=null;vyCarteOte();
  const n=vyHaut();if(!n){vyFermer();return}
  if(n.vue==="annees")vyBilRates();
  vyDessine();$("vyP").scrollTop=n.pos||0;syncHist();
  /* de retour sur la liste après un import ou un effacement : elle est relue */
  if(n.vue==="histo")hiCharge(); /* des accès ont pu changer */
  if(n.vue==="liste"&&(VYE.relire||(!VYE.liste&&!VYE.etat))){VYE.relire=false;vyCharge()}
  else vyCouvReviens()}
function vyDessine(){const h=vyHaut(),b=$("vyB");if(!h||!b)return;
  /* le bouton de retour dit où il mène */
  {const r=$("vyP").querySelector('[data-vy="retour"]'),t=vyRetourNom(h);r.hidden=VYE.pile.length<2;r.textContent=t;r.classList.toggle("mot",t!=="‹");r.setAttribute("aria-label",t==="‹"?"Revenir en arrière":t.slice(2))}
  b.className="vy-"+h.vue+(h.vue==="voyage"?" vyp-"+(h.p||"som"):"");
  b.innerHTML=h.vue==="voyage"?vyVoyageHtml(h.p):h.vue==="jour"?vyJourHtml(h.d):h.vue==="carte"?vyCarteHtml():h.vue==="qui"?vyQuiHtml():h.vue==="bateau"?btHtml():h.vue==="import"?vyImportHtml():h.vue==="neuf"?vyNeufHtml():h.vue==="histo"?hiHtml(h):h.vue==="retraits"?vyRetraitsHtml():h.vue==="choix"?vyChoixHtml():h.vue==="corriger"?vyCorrigeHtml(h.d):h.vue==="ajout"?vyAjoutHtml():h.vue==="partage"?vyPartageHtml():h.vue==="personnes"?vyPersonnesHtml():h.vue==="personne"?vyPersonneHtml(h.a):h.vue==="lien"?vyLienHtml():vyListeHtml(h.vue);
  {const m=$("vyM"),x=vyMenuHtml();if(m.innerHTML!==x)m.innerHTML=x;m.hidden=!x}
  vyAnnulDessine();if(h.vue==="voyage"&&VYE.v){vyGVoir();vyPlusVoir()}
  if(h.vue==="carte")vyCarteApres();if(h.vue==="cartes")vyToutesApres();if(h.vue==="annees")vyBilCharge();if(h.vue==="corriger")vyCoApres();if(h.vue==="bateau")btApres()}
function vyRetourNom(h){const p=VYE.pile[VYE.pile.length-2];if(!p)return"‹";
  if(p.vue==="voyage")return p.p?"‹ "+(VY_PAGES[p.p]||"Retour"):"‹ Le voyage";
  if(p.vue==="jour")return"‹ La journée";
  return h.vue==="voyage"?"‹ Mes voyages":"‹"}
/* quelque chose de tapé ou en train de partir : on demande avant de fermer l'écran */
function vyPeutQuitter(){const h=(vyHaut()||{}).vue,F=VYE.fo,C=VYE.ch;
  if(h==="histo")return hiQuitte();
  if(h==="bateau")return btQuitte();
  if(h==="neuf")return NE.occ?(toast("Création en cours : encore un instant"),false):!neSale()||confirm("Quitter sans créer le voyage ?");
  if(h==="corriger")return!VYE.co||!vyCoChange()||confirm("Quitter sans enregistrer ?");
  if(h==="ajout")return!F||!(F.texte||F.imgs.length)||confirm("Quitter sans envoyer ?");
  if(h==="choix"&&C&&C.coche&&C.coche.length&&!C.envoi)return confirm("Quitter et perdre les photos cochées ?");
  if(h==="choix"&&C&&C.envoi){if(!confirm("Arrêter l'ajout ? Les photos déjà envoyées restent."))return false;C.stop=true}
  return true}
/* Ma fiche de skipper (une par compte, commune à la vraie appli et à la recette) ne prend le nom de la croisière ouverte que
   si j'en suis le chef, et en recette celui de la vraie aussi (#469). Sinon, en recette : si la fiche ne nomme pas déjà une
   croisière dont je suis le chef, on y remet celle de la vraie appli de ce téléphone, si j'en suis le chef. La recette n'a
   pas à attendre que la vraie appli soit rouverte, ni dans quel ordre. */
async function vyFiche(){if(!ST||!ST.regSkipper||!ST.chefDe)return;
  const[c,v]=await Promise.all([ST.chefDe(),window.RECETTE?ST.chefDe(TK):null]);if(voyChef(c)&&(!window.RECETTE||voyChef(v))){await ST.regSkipper();return}
  if(!window.RECETTE||!ST.ficheChef||!ST.ficheVers)return;
  const f=await ST.ficheChef();if(voyFicheBonne(f))return;const k=vyCleVraie();if(k)await ST.ficheVers(k)}
/* La clé de la croisière ouverte par la vraie appli sur ce téléphone, lue par la recette : même adresse, donc même mémoire,
   où la recette range ses réglages sous « rec: ». La page de la recette préfixe getItem : on lit donc le nom tel quel.
   La clé ne sort pas du téléphone : elle ne va que dans ma propre fiche, où la vraie appli l'écrit déjà. */
function vyCleVraie(){try{return voyCleVraie(localStorage["ion27:k"])}catch(_){return""}}
function vyClic(e){const t=e.target.closest("[data-vy]");if(!t||t.disabled)return;const a=t.dataset.vy,id=t.dataset.id;
  if(t.closest("#vyM")&&a!=="ong"&&a!=="mliste"&&!vyAuSommaire())return;
  if(a==="fermer"){if(VYE.imp&&VYE.imp.encours&&!confirm("Arrêter l'import ? Ce qui est déjà entré reste, tu pourras le reprendre avec le même fichier."))return;if(vyPeutQuitter())vyFermer()}
  else if(a==="retour")history.back(); /* le même chemin que « retour » d'Android */
  else if(a==="mode"){if(id==="liste"){if(vyHaut().vue!=="liste")history.back()}else if(vyHaut().vue!==id)vyVa({vue:id})}
  else if(a==="aller")coVa(id)
  else if(a==="aller-ote"){const x=coListe()[+id.slice(1)];if(x)coRetire(x)}
  else if(/^ne(-|$)/.test(a))neClic(a,id)
  else if(/^hi-/.test(a))hiClic(a)
  else if(a==="ouvrir")vyOuvreVoyage(id)
  else if(a==="groupe"){VYE.groupe=+id;vyGroupeMontre()}
  else if(a==="relire")vyCharge()
  else if(a==="google")vyGoogle()
  else if(a==="embarquer")vyEmbarquer(id)
  else if(a==="importer"){
    VYE.imp={etat:"choix"};vyVa({vue:"import"})}
  else vyClicVoyage(a,t)}
async function vyGoogle(){const B=vyBase();if(!B||VYE.gg)return;VYE.gg=true; /* son propre verrou : une fenêtre Google restée ouverte ne bloque pas la lecture */
  try{await vyChange(B);await vyCompteVu(B.moi().uid)}catch(_){toast("La connexion Google n'a pas abouti.")}
  VYE.gg=false;vyCharge()}

/* ---------- embarquer, sans lien (#551) ---------- */
/* les croisières où le skipper m'attend et qui ne sont pas déjà sur ce téléphone */
const vyAttendus=()=>VYE.etat==="anonyme"?[]:(VYE.att||[]).filter(x=>x.cle!==TK&&x.k!==TK&&x.cle!==coPrincipal().k&&!coListe().some(y=>y.k===x.cle||y.k===x.k));
const vyAttendusHtml=()=>vyAttendus().map(x=>'<div class="vyatt"><p>Tu es attendu à bord</p><b>'+esc(x.v||"Une croisière")+'</b><button class="btn" data-vy="embarquer" data-id="'+esc(x.k)+'">Embarquer</button></div>').join("");
async function vyEmbarquer(k){const x=vyAttendus().find(y=>y.k===k),B=vyBase();if(!x||!B||!B.embarquer||VYE.emb)return;
  if(!navigator.onLine){toast("Il faut du réseau pour embarquer");return}
  VYE.emb=true;
  try{const r=await B.embarquer(skReel()&&!(ST&&ST.isGoogle&&ST.isGoogle()));
    if(r.autre)toast("Ce téléphone est déjà à bord avec "+r.autre+" : embarque avec ce compte-là, ou sur un autre téléphone.",9000);
    else if(r.garde)toast("Ce téléphone est skipper par code : connecte-le d'abord avec Google dans « Mode skipper ».",9000);
    else{LS.set("ion27:i:"+x.cle,null);SS.set("ion27:porte-attente","1");SS.set("ion27:porte-entree","1");
      rejoindre(x.t==="w"?coEcrit({q:"w",k:x.cle,s:""},vyRec()):"#k="+x.cle)}}
  catch(e){console.warn("embarquer",e);toast("Rien n'a changé : réessaie avec du réseau",5000)}
  VYE.emb=false}

/* ---------- la liste ---------- */
/* Lit mes voyages. Un équipier sans compte Google n'interroge rien : il n'a aucun voyage passé à voir, et la
   base n'a pas à lui répondre « refusé ».
   Des voyages gardés sur ce téléphone ? Hors ligne, ils s'affichent sans attendre Firebase ; en ligne, le serveur
   d'abord, et eux si rien n'est venu quatre secondes après le toucher (la lecture continue derrière). */
/* doux : la liste est déjà à l'écran (retour sur l'appli) ; elle reste telle quelle pendant la relecture et si elle échoue */
async function vyCharge(doux){const tour=++VYE.tour,la=()=>tour===VYE.tour,sur=()=>["liste","cartes","annees"].indexOf((vyHaut()||{}).vue)>=0,dessine=()=>{if(sur())vyDessine()};
  if(!doux){VYE.liste=null;VYE.couv={};VYE.couvDe={};VYE.etat="charge";VYE.dem={};VYE.veut={};dessine()}
  /* les brouillons sont sur le téléphone : montrés même sans réseau */
  vyBrCharge().then(c=>{if(c&&la())dessine()});
  let G=vyCompteCle()?await vyCopies():[];if(!la())return;
  const copies=()=>{if(!la()||!G.length)return false;VYE.liste=G.map(c=>Object.assign({id:c.id,mien:c.mien,copie:true},c.fiche)).sort((a,b)=>a.debut<b.debut?1:-1);VYE.etat="copie";
      for(const c of G){const p=(c.fiche.vedettes||[]).map(id=>c.photos.find(x=>x.id===id)).filter(Boolean)[0]||c.photos[0];if(p){VYE.couv[c.id]=p.img;VYE.couvDe[c.id]=p.id}}
      dessine();return true},
    rate=e=>{if(!la()||doux)return;if(!copies()){VYE.etat=e;dessine()}};
  if(!navigator.onLine&&(doux||copies()))return;
  const mi=G.length&&!doux?setTimeout(copies,4000):0;
  try{
    /* pas de base du tout (appli pas connectée, ou version sans les voyages) : la même phrase que sans réseau, avec « Réessayer » */
    if(!await vyPrete()){rate("reseau");return}
    if(!la())return;const B=vyBase(),connue=!B.prete||B.prete();
    /* Firebase n'a pas fini de relire la session : ce n'est pas « déconnecté » */
    if(!connue&&!B.moi().google){rate("reseau");return}
    const uid=B.moi().google?B.moi().uid:"";if(uid!==vyCompteCle())G=[]; /* les copies d'un autre compte ne se montrent pas */
    await vyCompteVu(uid);if(!la())return;
    if(!uid){VYE.etat="anonyme";VYE.liste=null;VYE.couv={};VYE.couvDe={};dessine();return}
    /* les croisières où l'on m'attend (#551), à part : un refus (règles d'avant) ne prive pas des voyages passés */
    /* redessiné seulement si la réponse change quelque chose ; les cartes d'un autre compte partent tout de suite */
    if(VYE.attDe!==uid){VYE.att=[];VYE.attDe=uid}
    if(B.mesCroisieres)B.mesCroisieres().then(l=>{if(!la())return;const n=attendusMiens(l,vyRec()),neuf=JSON.stringify(n)!==JSON.stringify(VYE.att||[]);VYE.att=n;if(neuf)dessine()},()=>{});
    let L;try{L=await voyListe(B,vyRec())}catch(e){rate(e&&e.code==="reseau"?"reseau":e&&e.code==="quota"?"quota":"vide");return}
    if(!la())return;clearTimeout(mi);const change=!doux||JSON.stringify(L)!==JSON.stringify(VYE.liste);VYE.liste=L;VYE.etat="ok";VYE.vuL=Date.now();VYE.couvManque=false;if(change){VYE.groupe=null;dessine()}
    await vyCouvertures(B,L,tour);await vyDemandesDe(B,L,tour);if(la()){vyVerifie();vyBrVide()}}
  finally{clearTimeout(mi)}}
/* une couverture retirée entre-temps : la vedette suivante, ou la même si elle est revenue */
function vyCouvReviens(){if(!VYE.couvManque||VYE.etat!=="ok"||["liste","cartes","annees"].indexOf((vyHaut()||{}).vue)<0)return;
  VYE.couvManque=false;vyCouvertures(vyBase(),(VYE.liste||[]).filter(v=>!VYE.couv[v.id]),VYE.tour)}
/* les couvertures, une par voyage, après la liste ; une photo refusée (fermée, cachée) laisse la place à la vedette suivante */
async function vyCouvertures(B,L,tour){for(const v of L){if(v.etat!=="complet")continue;let vue=false,sue=true;
  for(const ph of v.vedettes||[]){let p=null;try{p=await B.photo(v.id,ph)}catch(e){if(voyCode(e)!=="refus")sue=false}if(tour!==VYE.tour)return;
    if(!p||!voyImgOk(p.img,voyMax().vignette*2)||p.cachee!==false||(!v.mien&&p.ouverte!==true))continue;
    VYE.couv[v.id]=p.img;VYE.couvDe[v.id]=ph;document.querySelectorAll('#vyB [data-couv="'+v.id+'"]').forEach(el=>{el.innerHTML='<img src="'+esc(p.img)+'" alt="">'});vue=true;break}
  /* plus aucune vedette visible, et le serveur l'a dit : l'image d'avant part (une panne la laisse) */
  if(!vue&&sue&&VYE.couvDe[v.id]){vyCouvSans(v.id,VYE.couvDe[v.id]);VYE.couvManque=false}}}
/* chez le skipper : combien de demandes de retrait attendent, voyage par voyage (repère sur la carte) */
async function vyDemandesDe(B,L,tour){const avant=JSON.stringify([VYE.dem,VYE.veut]);for(const v of L){if(!v.mien||v.etat!=="complet")continue;
    let R=[];try{R=(await B.cachees(v.id)).concat(await B.cachees(v.id,"ajouts"))}catch(_){continue}if(tour!==VYE.tour)return;const k=R.filter(p=>p.cacheePar).length;if(k)VYE.dem[v.id]=k;else delete VYE.dem[v.id];
    /* demandes de lecture reçues par le lien (#535) */
    let D=[];try{D=await B.demandes(v.id)}catch(_){continue}if(tour!==VYE.tour)return;(VYE.veut||(VYE.veut={}))[v.id]=D.length;if(!D.length)delete VYE.veut[v.id]}
  if(JSON.stringify([VYE.dem,VYE.veut])!==avant&&["liste","cartes","annees"].indexOf((vyHaut()||{}).vue)>=0)vyDessine()}
const vyVeutTxt=n=>n>1?n+" demandes de lecture":"1 demande de lecture";
const vyTotal=L=>{let mn=0,sur=true;for(const v of L){mn+=v.mn||0;if(v.mnSur===false)sur=false}return{mn:Math.round(mn*10)/10,connu:sur}};
/* quitter l'import : il s'arrête entre deux photos ; une question restée à l'écran reçoit « non » (sinon l'import attendrait sans fin) */
function vyImpArret(){const I=VYE.imp;if(!I)return;I.stop=true;const r=I.repond;I.repond=null;if(r)r(false);VYE.imp=null}
/* une ligne d'état pour le skipper : import ou effacement resté en route */
const vyEtatTxt=v=>v.id&&v.id===HI.id&&v.etat==="import"?(HI.mien?"Passage à finir":"Copie de la croisière, prête"):v.etat==="retrait"?"Effacement inachevé":v.reprise?"Remplacement inachevé":v.etat==="import"?"Import inachevé":"";
function vyCarteVoyage(v,ouvrir){const img=VYE.couv[v.id],e=vyEtatTxt(v);
  return'<button class="vyc" data-vy="ouvrir" data-id="'+esc(v.id)+'"><span class="vyci" data-couv="'+esc(v.id)+'">'+(img?'<img src="'+esc(img)+'" alt="">':"")+'</span><span class="vyct">'+
    (e?'<i>'+esc(e)+'</i>':"")+(VYE.dem[v.id]?'<i>'+vyDemTxt(VYE.dem[v.id])+'</i>':"")+(VYE.veut&&VYE.veut[v.id]?'<i>'+vyVeutTxt(VYE.veut[v.id])+'</i>':"")+'<b>'+esc(v.titre)+'</b><span>'+esc(voyPeriode(v.debut,v.fin))+'</span><span>'+esc(voyMillesTexte({mn:v.mn||0,connu:v.mnSur!==false}))+'</span>'+(ouvrir===true?'<em>Ouvrir ›</em>':"")+'</span></button>'}
function vyListeHtml(vue){neDemo();const V=coPoints(),L=VYE.liste||[],B=vyBase(),moi=B?B.moi():{},bt=(m,t,ic)=>'<button data-vy="mode" data-id="'+m+'" aria-pressed="'+(vue===m)+'" aria-label="'+t+'">'+ic+'<span>'+t+'</span></button>';
  let h='<h1>Mes voyages</h1>';
  /* pas de compte Google : le dire tout en haut et en grand, avant la liste */
  if(VYE.etat==="anonyme"){
    /* le skipper se connecte ici avec le compte Google déjà relié à son appareil dans « Mode skipper » ; sans ce
       compte, on l'y envoie d'abord (le relier après changerait l'identité de l'appareil) */
    const lie=typeof ST==="object"&&ST&&ST.isGoogle&&ST.isGoogle();
    h+='<div class="vysso"><b>🔐 Connexion Google obligatoire</b><p>Les voyages passés ne s\'affichent qu\'une fois connecté avec ton compte Google.</p>';
    if(ISSK)h+='<p>'+(lie||!B||B.memoire?"Pour importer ou relire un voyage passé, connecte-toi avec ton compte Google.":"Pour importer ou relire un voyage passé, connecte-toi d'abord avec Google dans « Mode skipper ».")+'</p>';
    if(B&&B.connecter&&(!ISSK||lie||B.memoire))h+='<p class="vyinv">Invité à relire un ancien voyage ? <button class="btn" data-vy="google">Se connecter avec Google</button></p>';
    h+='</div>'}
  if(L.length||V.length>1)h+='<div class="vyseg" role="group" aria-label="Façon de voir">'+bt("liste","Liste","☰")+bt("cartes","Carte","🗺️")+bt("annees","Bilan","⛵")+'</div>';
  if(VYE.msg)h+='<p class="alr" role="status">'+esc(VYE.msg)+'</p>';
  h+=vyBrHtml("")+vyAttendusHtml();
  /* en haut : le geste du skipper qui donne un accès, sans ouvrir chaque voyage (#563) */
  if((VYE.etat==="ok"||VYE.etat==="vide")&&(L.some(v=>v.mien)||typeof poPeutDesigner==="function"&&poPeutDesigner()))h+='<button class="btn skm vydonner" data-vy="personnes">Donner un accès</button>';
  /* la croisière en cours, toujours en tête ; elle s'ouvre sans réseau */
  if(vue==="liste"||(vue==="annees"&&TK))h+=coListeHtml();else if(vue==="cartes"&&(V.length||L.length))h+=vyToutesHtml();
  if(VYE.etat==="charge")h+='<p class="hint2" role="status">Je cherche tes voyages passés…</p>';
  else if(VYE.etat==="copie")h+='<p class="hint2" role="status">'+(navigator.onLine?"Le réseau ne répond pas : ":"Sans réseau : ")+'voici les voyages gardés sur ce téléphone. <button class="btn s sm" data-vy="relire">Réessayer</button></p>';
  /* sans réseau : la même phrase pour toute personne connectée avec Google, qu'elle ait des voyages ou non */
  else if(VYE.etat==="reseau")h+='<div class="empty">Les voyages passés demandent du réseau.<br><button class="btn s sm" data-vy="relire">Réessayer</button></div>';
  else if(VYE.etat==="quota")h+='<div class="empty">La base a atteint sa limite pour aujourd\'hui. Réessaie demain.<br><button class="btn s sm" data-vy="relire">Réessayer</button></div>';
  if(VYE.etat==="ok"||VYE.etat==="vide"||VYE.etat==="copie"){
    if(!L.length)h+='<p class="hint2">Aucun voyage passé pour ce compte.</p>';
    else if(vue==="cartes"){/* déjà dessinée, avec les voyages à venir */}
    else if(vue==="annees")h+=vyBilHtml(L);
    else h+='<h3>Voyages passés</h3>'+L.map(v=>vyCarteVoyage(v)).join("");
    if(L.length){const t=vyTotal(L.filter(v=>v.etat==="complet"));h+='<p class="vytot">'+L.length+(L.length>1?" voyages":" voyage")+' · '+esc(voyMillesTexte(t))+(L.length>1?" en tout":"")+'</p>'}}
  /* seul le skipper importe */
  if(ISSK&&B&&moi.google)h+='<button class="btn s skm vyimp" data-vy="importer">Importer un voyage</button>';
  if(VYE.etat!=="charge")h+=vyCompteHtml();
  return h}
/* carte de tous les voyages : un point par endroit ; deux voyages au même endroit se choisissent dans la liste dessous.
   Le dessin d'abord, toujours ; avec du réseau, le fond détaillé de la carte d'un voyage par-dessus. */
function vyToutesModele(){const L=coPoints().concat(VYE.liste||[]),G=voyGroupes(L.filter(v=>v.etat==="complet"),.6);
  return{G,cadre:G.length?voyCadre(G.map(g=>[g.a,g.o]),.25,8):null,sans:L.filter(v=>!v.centre||v.etat!=="complet")}}
const vyGroupeNom=g=>g.voyages.map(v=>v.titre).join(", ");
const vyGroupeHtml=g=>g?'<div class="vygr" role="status">'+g.voyages.map(v=>v.avenir?coCarte(v):vyCarteVoyage(v,true)).join("")+'</div>':"";
function vyToutesHtml(){const{G,cadre,sans}=vyToutesModele();
  if(!G.length)return'<div class="empty">Aucun de ces voyages n\'a de position connue : passe par la liste.</div>';
  let h='<div class="vycarte" id="vyCarte"><div id="vyFond" aria-hidden="true"></div>'+vySvg({cadre,points:G.map((x,i)=>({a:x.a,o:x.o,n:x.voyages.length>1?String(x.voyages.length):"",i,nom:vyGroupeNom(x),on:i===VYE.groupe})),traits:[],action:"groupe",label:"Carte de mes voyages"})+
    '<small class="vycred" id="vyCred"></small></div><p class="hint2" id="vyCarteNote">Touche un point pour voir le voyage. Côtes simplifiées.</p><div id="vyGr">'+vyGroupeHtml(VYE.groupe===null?null:G[VYE.groupe])+'</div>';
  if(sans.length)h+='<h3>Sans position ou inachevés</h3>'+sans.map(v=>vyCarteVoyage(v)).join("");
  return h}
/* toucher un point : seuls la liste dessous et le repère changent, la carte reste où on l'a mise */
function vyGroupeMontre(){const el=$("vyGr"),g=vyToutesModele().G[VYE.groupe];if(!el)return;el.innerHTML=vyGroupeHtml(g);
  document.querySelectorAll('#vyB [data-vy="groupe"]').forEach(p=>p.classList.toggle("on",+p.dataset.id===VYE.groupe))}
function vyToutesApres(){const{G,cadre}=vyToutesModele();if(!G.length)return;
  vyFondMonte({cadre,cle:G.map(g=>g.a+" "+g.o).join("|"),
    pret:(m,M)=>{$("vyFond").removeAttribute("aria-hidden"); /* ici les points de la carte sont le seul accès : le dessin est caché */
      G.forEach((g,i)=>{const b=document.createElement("button");b.className="vymk"+(i===VYE.groupe?" on":"");b.dataset.vy="groupe";b.dataset.id=i;b.textContent=g.voyages.length>1?g.voyages.length:"";b.setAttribute("aria-label",vyGroupeNom(g));new M.Marker({element:b}).setLngLat([g.o,g.a]).addTo(m)})},
    note:"Touche un point pour voir le voyage. Fond détaillé demandé à OpenFreeMap : il reçoit les régions regardées, pas tes voyages."})}

/* ---------- démarrage ----------
   Le bouton d'entrée sur l'accueil : pour l'équipage, et sur tout téléphone où un voyage passé s'est déjà ouvert ou est
   gardé (ion27:vyc). Jamais dans l'aperçu « comme mes proches ». Rien n'est demandé à la base ni à Google tant qu'on ne
   l'a pas touché : la croisière en cours ne change pas. */
function vyEntree(){if($("goVoy"))return;
  const b=document.createElement("button");b.className="ghost";b.id="goVoy";b.onclick=()=>vyOuvrir();
  /* avec un second voyage à venir, l'écran ne montre pas que des voyages passés (#479) */
  b.textContent=coListe().length?"⛵ Autre voyage à venir ›":"⛵ Mes voyages passés ›";
  /* sur l'accueil, « Mes voyages » de la barre suffit (#538) : le bouton ne reste que s'il y a un autre voyage à venir,
     ou chez un visiteur, qui ne l'a pas toujours */
  b.hidden=!VIS&&!coListe().length;
  $("goB").insertAdjacentElement("afterend",b);
  $("goVoyB").hidden=false} /* « Mes voyages » de la barre : la même entrée, y compris pour un visiteur arrivé par le lien d'un voyage */
function vyDemarre(){if(typeof APERCU!=="undefined"&&APERCU)return;
  const lien=voyLienId(location.hash);
  /* « retour » d'Android : un cran par écran ouvert, au-dessus de l'appli mais sous les photos, journaux et petites
     fenêtres, qui s'ouvrent par-dessus « Mes voyages » (« Mon profil » de la barre, « Une remarque », #538) */
  /* les urgences sont devant (voyages.css) : « retour » les ferme avant de reculer dans les voyages (#587) */
  const ecrans=[];for(let k=1;k<=9;k++)ecrans.unshift([()=>vyProf()>=k,()=>{if($("infoP").classList.contains("on")&&$("urgP").classList.contains("on"))userClose("info");else vyRetour()}]);
  LAYERS.splice(LAYERS.indexOf(FONDCOUCHE)+1,0,...ecrans);
  /* Échap : comme « retour » */
  addEventListener("keydown",e=>{if(e.key!=="Escape"||!vyProf())return;e.preventDefault();e.stopImmediatePropagation();history.back()},true);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)vyReveil()});addEventListener("online",async()=>{vyReveil();if((vyHaut()||{}).vue==="annees"){vyBilRates();vyDessine()}
    /* un ajout attend le réseau : la connexion des voyages s'ouvre pour lui, même si « Mes voyages » n'est pas ouvert */
    if(!vyBase()&&LS.get("ion27:vybr"))await vyPrete();
    vyBrVide();if(VYE.etat==="copie"&&(vyHaut()||{}).vue==="liste")vyCharge()});
  if((TK&&!VIS)||LS.get("ion27:vyc")||coListe().length)vyEntree();
  /* un ajout écrit sans réseau, appli fermée depuis : il part à la réouverture, comme promis à l'écran. Un peu après le reste. */
  if(navigator.onLine&&LS.get("ion27:vybr"))setTimeout(async()=>{if(await vyPrete())vyBrVide()},3000);
  if(lien)vyLienOuvre(lien)}
vyDemarre();
