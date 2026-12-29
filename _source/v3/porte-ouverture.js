//~ La page d'ouverture (#548) : à chaque lancement, Kairos attend qu'on touche « Entrer », grisé tant que l'appli charge.
//~ Elle ne décide rien : porte.js prépare l'écran qu'elle recouvre (l'accueil, ou l'intro qui commence par la même
//~ image). Ce que dit le bouton : ouvertureEtat (core.js).

/* la connexion est vérifiée, et il y a quelque chose derrière : l'intro, ou le voyage reçu */
const poSu=()=>(VIS||!TK||PO.sansLien||PO.su||!!ST&&!ST.porte)&&(VIS||!TK||!!PO.vue||!!GOT.crew);
/* quelqu'un est-il déjà entré sur ce téléphone ? Sinon, hors ligne, il n'y a rien à ouvrir. (La marque « recu » ne
   convient pas : le seul lien touché la pose.) */
const poDeja=()=>!!ME||!!LS.get(presKey())||!!LS.get("ion27:vyc")||coListe().length>0;
const PO_OUV={charge:["Chargement…",""],entrer:["Entrer",""],hors:["Entrer hors ligne","Pas de réseau, ou trop lent : voici ce qui est sur ton téléphone."],
  premiere:["Voir la présentation","La première fois, il faut un bon réseau pour entrer."]};
/* une fois par lancement : le retour de Google, un lien collé ou une mise à jour rechargent la page sans la remontrer */
function poOuvre(){if(!porteIci()||VIS||window.DEMO||SS.get("ion27:ouvert"))return;
  const D=document.createElement("div");D.id="ouv";D.setAttribute("role","dialog");D.setAttribute("aria-modal","true");D.setAttribute("aria-label","Ouverture de Kairos");
  D.innerHTML=poMer()+poMot()+'<p class="posens">'+PO_APP.sens[0]+'<span>'+PO_APP.sens[1]+'</span></p><p class="poveille" role="status"></p><div class="pob"><button type="button" class="btn" disabled></button></div>';
  document.body.appendChild(D);document.documentElement.classList.add("aouv");
  const debut=Date.now(),B=D.querySelector("button"),P=D.querySelector(".poveille");
  const ferme=()=>{SS.set("ion27:ouvert","1");clearInterval(t);D.remove();document.documentElement.classList.remove("aouv")};
  /* revu deux fois par seconde tant qu'elle est là : le réseau peut revenir, la vérification finir après coup */
  const voit=()=>{const k=ouvertureEtat({ms:Date.now()-debut,su:poSu(),reseau:navigator.onLine!==false,deja:poDeja()}),[b,p]=PO_OUV[k];
    if(D.dataset.k===k)return;D.dataset.k=k;B.textContent=b;B.disabled=k==="charge";P.textContent=p;
    if(!B.disabled)B.focus({preventScroll:true})}; /* le clavier et le lecteur d'écran restent sur la page, pas derrière */
  const t=setInterval(voit,200);voit();
  B.addEventListener("click",ferme);
  /* « Urgences » est devant : la page s'efface et les numéros s'ouvrent */
  $("urgTop").addEventListener("click",()=>{if(D.isConnected)ferme()},true)}
