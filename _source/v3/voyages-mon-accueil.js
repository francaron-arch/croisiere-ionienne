//~ L'accueil quand il n'y a pas de voyage à venir (#479) : « Nos voyages en mer » ou « Aucun voyage pour l'instant ».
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
   voyages passés sont dans « Voir tous les voyages », qui seul interroge la base. */
let ACCG=[],accTour=0;
function accVoyages(){const L=coAVenir().filter(v=>!v.hist&&(v.ici?PHASE()==="after":!!v.fin&&v.fin<accAuj()))
    .map(v=>({id:v.id,titre:v.titre,debut:v.debut,fin:v.fin,img:v.ph?img(v.ph):"",ou:"tel"}));
  return L.concat(ACCG).sort((a,b)=>a.debut<b.debut?1:-1).slice(0,2)}
async function accGardes(){const tour=++accTour;let G=[];try{G=await vyCopies()}catch(_){/* aucun gardé */}
  if(tour!==accTour)return;
  ACCG=G.map(c=>{const p=(c.fiche.vedettes||[]).map(id=>c.photos.find(x=>x.id===id)).filter(Boolean)[0]||c.photos[0];
    return{id:c.id,titre:c.fiche.titre,debut:c.fiche.debut,fin:c.fiche.fin,img:p&&okImg(p.img)?p.img:"",ou:"garde"}});
  if($("accP"))accCartes()}
function accCartes(){const B=$("accPL");if(!B)return;const h=accVoyages().map(v=>'<button class="accv" data-acc="'+v.ou+'" data-id="'+esc(v.id)+'">'+(v.img?'<img src="'+esc(v.img)+'" alt="">':'<i>⛵</i>')+'<span><b>'+esc(v.titre)+'</b><small>'+esc(v.debut?voyPeriode(v.debut,v.fin):"")+'</small></span><em>›</em></button>').join("");
  if(B.innerHTML!==h)B.innerHTML=h}

/* ---------- dessin ---------- */
let accVu="";
/* recu : appelé à chaque réception de l'équipage, sans relire les copies gardées (#502) */
function accDessine(recu){const m=accMode(),R=document.documentElement;
  R.classList.toggle("accR",m==="rien");R.classList.toggle("accP",m==="passes");
  /* la barre du bas : ce qui a un sens sans voyage à venir. « Équipage » et « Infos » passent alors dans « Plus ». */
  $("goProg").hidden=!!m;$("goCrew").hidden=!!m;$("goInfo").hidden=m==="passes";
  for(const [id,ou] of [["goVoyB",m==="passes"],["goCarteB",m==="passes"]])$(id).hidden=!ou;
  $("plusEq").hidden=!(m==="passes"&&TK);$("plusInfo").hidden=!(m==="passes"&&TK);
  if(m!==accVu){accVu=m;renderLien()}
  let A=$("accP"),D=$("accR");
  if(m==="passes"){
    if(!A){A=document.createElement("div");A.id="accP";A.innerHTML='<h1>Nos voyages <br>en mer</h1><div id="accPL"></div><button class="cta" data-acc="tous">Voir tous les voyages <svg class="ic" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>';
      $("splash").querySelector(".spft").before(A)}
    accCartes();if(recu!==true||!ACCG.length)accGardes()}
  else if(A)A.remove();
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
/* la barre gagne deux onglets, cachés tant qu'il y a un voyage à venir ; « Plus » reprend ce qu'ils remplacent */
$("goProg").insertAdjacentHTML("beforebegin",'<button id="goVoyB" hidden><i>⛵</i><span>Voyages</span></button><button id="goCarteB" hidden><i>🗺️</i><span>Carte</span></button>');
$("plusCn").insertAdjacentHTML("afterend",'<button id="plusEq" hidden>👥 Équipage</button><button id="plusInfo" hidden>ℹ️ Infos et sécurité</button>');
$("goVoyB").onclick=()=>vyOuvrir();
$("goCarteB").onclick=()=>{vyOuvrir();vyVa({vue:"cartes"})};
$("plusEq").onclick=()=>$("goCrew").click();
$("plusInfo").onclick=()=>$("goInfo").click();
$("splash").addEventListener("click",e=>{
  /* la démo n'est jamais dans la copie hors ligne : le dire plutôt que d'ouvrir une page d'erreur */
  if(e.target.closest("#goDemo")){if(navigator.onLine===false){e.preventDefault();toast("La démonstration demande du réseau.")}return}
  const b=e.target.closest("[data-acc]");if(!b)return;const a=b.dataset.acc,id=b.dataset.id;
  if(a==="tous")vyOuvrir();
  else if(a==="garde"){vyOuvrir();vyOuvreVoyage(id)}
  else if(a==="essai"){SS.set("ion27:essai","1");accDessine()}
  /* la croisière ouverte : son carnet (#315) ; une autre : on y passe */
  else if(a==="tel"){const v=coAVenir().find(x=>x.id===id);if(v&&v.ici){goCarnet();FROMHOME="info"}else coVa(id)}});
accDessine();APRES_CREW.push(()=>accDessine(true));
