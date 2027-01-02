//~ L'accueil quand il n'y a pas de voyage à venir (#479, #549) : le dernier voyage, ou « Où partons-nous ? ».
//~ Sommaire : quel accueil · les voyages de ce téléphone · dessin · gestes. Trié après voyages-liste.js, dont il se sert.
/* ---------- quel accueil ----------
   "" : l'accueil habituel. "rien" : aucun voyage (ni lien, ni voyage passé, ni second voyage). "passes" : tous les
   voyages de ce téléphone sont finis. Ne lit que ce que le téléphone sait : rien n'est demandé à la base. */
const accAuj=()=>jourLocal(new Date());
function accMode(){const vu=!!LS.get("ion27:vyc"),seul=pasRelie({vis:VIS,tk:TK,recette:!!window.RECETTE,sk:skReel(),recu:!!LS.get("ion27:recu:"+TK)});
  return accueilMode({vis:VIS||typeof APERCU!=="undefined"&&!!APERCU,seul,garde:vu,seconds:coListe().length>0,
    /* en recette, le voyage d'essai créé tout seul compte comme « aucun voyage », sauf si on demande à y entrer */
    essai:SS.get("ion27:essai")==="1",historique:document.documentElement.classList.contains("hiM"),
    L:coAVenir().filter(v=>!v.hist),auj:accAuj(),fini:PHASE()==="after"})}

/* ---------- les voyages de ce téléphone ----------
   Les croisières de ce téléphone qui sont finies, puis les voyages gardés pour la mer (voyage-garder.js). Les autres
   voyages passés sont dans « Tous tes voyages passés », qui seul interroge la base. */
let ACCG=[],accTour=0;
function accVoyages(){const L=coAVenir().filter(v=>!v.hist&&(v.ici?PHASE()==="after":!!v.fin&&v.fin<accAuj()))
    .map(v=>({id:v.id,titre:v.titre,debut:v.debut,fin:v.fin,img:v.ph?img(v.ph):"",ou:"tel"}));
  return L.concat(ACCG).sort((a,b)=>a.debut<b.debut?1:-1)}
async function accGardes(){const tour=++accTour;let G=[];try{G=await vyCopies()}catch(_){/* aucun gardé */}
  if(tour!==accTour)return;
  ACCG=G.map(c=>{const p=(c.fiche.vedettes||[]).map(id=>c.photos.find(x=>x.id===id)).filter(Boolean)[0]||c.photos[0];
    return{id:c.id,titre:c.fiche.titre,debut:c.fiche.debut,fin:c.fiche.fin,img:p&&okImg(p.img)?p.img:"",ou:"garde"}});
  if($("accP"))accCartes()}
/* « Rien à venir » (#549) : le dernier voyage de ce téléphone, ses accès, et le bouton pour le revoir. « Préparer un
   voyage » n'est proposé qu'à qui le peut (second-creer.js). Tant qu'aucun voyage n'est connu : le titre d'avant. */
function accCartes(){const A=$("accP"),C=$("accCta");if(!A||!C)return;const v=accVoyages()[0],
    mois=v&&v.fin?new Date(v.fin+"T12:00").toLocaleDateString("fr-FR",{month:"long",year:"numeric"}):"",
    h=(v?'<span class="kick visb">Dernier voyage'+(mois?" · "+esc(mois):"")+'</span><h1>'+esc(v.titre)+'</h1>':'<h1>Nos voyages <br>en mer</h1>')+
      '<div class="pas"><button data-acc="tous"><i>🕰️</i><b>Tous tes voyages passés</b></button>'+
      (typeof nePeut==="function"&&nePeut()?'<button data-acc="neuf"><i>📅</i><b>Préparer un voyage</b></button>':"")+'</div>';
  if(A.innerHTML!==h)A.innerHTML=h;
  C.dataset.acc=v?v.ou:"tous";C.dataset.id=v?v.id:"";
  C.firstChild.textContent=v?"Revoir ce voyage ":"Voir les voyages passés "}

/* ---------- dessin ---------- */
let accVu="";
/* recu : appelé à chaque réception de l'équipage, sans relire les copies gardées (#502) */
function accDessine(recu){const m=accMode(),R=document.documentElement;
  R.classList.toggle("accR",m==="rien");R.classList.toggle("accP",m==="passes");
  /* sans aucun voyage, il ne reste que « Infos » (la sécurité) ; après la croisière, les onglets servent toujours dans le voyage (#538) */
  for(const id of ["goProg","goCrew","goInfo"])$(id).hidden=m==="rien"&&id!=="goInfo";
  $("plusEq").hidden=!(m==="passes"&&TK);$("plusInfo").hidden=!(m==="passes"&&TK);$("plusCn").hidden=!(m==="passes"&&TK&&!VIS);
  /* « Mes voyages » dans la barre : mêmes conditions qu'avant pour voir ses voyages ; jamais dans l'aperçu « comme mes proches » */
  $("goVoyB").hidden=(typeof APERCU!=="undefined"&&!!APERCU)||!((TK&&!VIS)||!!LS.get("ion27:vyc")||coListe().length>0);
  if(m!==accVu){accVu=m;renderLien()}
  let A=$("accP"),D=$("accR");const C=$("accCta");
  if(m==="passes"){
    if(!A){A=document.createElement("div");A.id="accP";$("duoH").before(A);
      $("goB").insertAdjacentHTML("afterend",'<button class="cta" id="accCta" data-acc="tous"><span></span><svg class="ic" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>')}
    accCartes();if(recu!==true||!ACCG.length)accGardes()}
  else{if(A)A.remove();if(C)C.remove()}
  if(m==="rien"){
    if(!D){D=document.createElement("div");D.id="accR";D.innerHTML='<a class="ghost" id="goDemo" href="demo/">Voir un voyage de démonstration</a>'+
      /* sans lien, une personne désignée retrouve ses voyages avec son compte Google (#496) */
      '<button class="ghost" data-acc="tous" id="goSso">Retrouver mes voyages avec Google</button>'+(window.RECETTE&&TK?'<button class="lnk" data-acc="essai">Voyage d\'essai (recette)</button>':"");
      $("splash").querySelector(".spft").before(D)}}
  else if(D)D.remove()}

/* ---------- gestes ---------- */
/* un onglet de la barre du bas quitte « Mes voyages » comme sa croix, avec les mêmes questions (#510) */
BARRE_QUITTE.push(()=>{if(!$("vyP")||!$("vyP").classList.contains("on"))return true;
  if(VYE.imp&&VYE.imp.encours&&!confirm("Arrêter l'import ? Ce qui est déjà entré reste, tu pourras le reprendre avec le même fichier."))return false;
  if(!vyPeutQuitter())return false;vyFermer();return true});
/* « Plus » reprend ce que les onglets du voyage remplacent quand il n'y a rien à venir */
$("plusCn").insertAdjacentHTML("afterend",'<button id="plusEq" hidden>👥 Équipage</button><button id="plusInfo" hidden>ℹ️ Infos et sécurité</button>');
$("goVoyB").onclick=()=>vyOuvrir();
$("plusEq").onclick=()=>$("goCrew").click();
$("plusInfo").onclick=()=>$("goInfo").click();
$("splash").addEventListener("click",e=>{
  /* la démo n'est jamais dans la copie hors ligne : le dire plutôt que d'ouvrir une page d'erreur */
  if(e.target.closest("#goDemo")){if(navigator.onLine===false){e.preventDefault();toast("La démonstration demande du réseau.")}return}
  const b=e.target.closest("[data-acc]");if(!b)return;const a=b.dataset.acc,id=b.dataset.id;
  if(a==="tous")vyOuvrir();
  else if(a==="neuf"){vyOuvrir();neClic("ne")}
  else if(a==="garde"){vyOuvrir();vyOuvreVoyage(id)}
  else if(a==="essai"){SS.set("ion27:essai","1");accDessine()}
  /* la croisière ouverte : son carnet (#315) ; une autre : on y passe */
  else if(a==="tel"){const v=coAVenir().find(x=>x.id===id);if(v&&v.ici){goCarnet();FROMHOME="info"}else coVa(id)}});
accDessine();APRES_CREW.push(()=>accDessine(true));
