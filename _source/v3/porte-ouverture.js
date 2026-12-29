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
/* Ce que la page contient. build_repo.py l'écrit aussi en tête de <body> : la page Kairos est ainsi dessinée avant que
   l'appli (2 Mo) ne soit lue, sinon l'accueil passait un instant devant (#548, retour de François sur la 3.5.1). */
const poOuvHtml=()=>poMer()+poMot()+'<p class="posens">'+PO_APP.sens[0]+'<span>'+PO_APP.sens[1]+'</span></p><blockquote class="pocit"><p>« Dans chronos il y a kairos, et dans kairos il y a peu de chronos. »</p><cite>Hippocrate, Préceptes</cite></blockquote><p class="poveille" role="status"></p><div class="pob"><button type="button" class="btn" disabled>Chargement…</button></div>';
/* une fois par lancement : le retour de Google, un lien collé ou une mise à jour rechargent la page sans la remontrer */
function poOuvre(){let D=$("ouv");const root=document.documentElement,retire=()=>{if(D)D.remove();root.classList.remove("aouv")};
  if(!porteIci()||VIS||window.DEMO||SS.get("ion27:ouvert"))return retire();
  /* déjà à l'écran (v3/tot/ouverture.js) ; sinon (stockage refusé, page lue très lentement) on la pose ici */
  if(!D){D=document.createElement("div");D.id="ouv";D.innerHTML=poOuvHtml();document.body.appendChild(D)}
  D.setAttribute("role","dialog");D.setAttribute("aria-modal","true");D.setAttribute("aria-label","Ouverture de Kairos");root.classList.add("aouv");
  const debut=Date.now(),B=D.querySelector("button"),P=D.querySelector(".poveille");
  /* « Entrer » : la page se fond vers ce qui est dessous (accueil ou intro), sans retenir le doigt. La minuterie des
     photos repart de zéro (slide ne fait rien tant que la page est là) : aucune ne change juste après l'arrivée. */
  const ferme=vite=>{SS.set("ion27:ouvert","1");clearInterval(t);root.classList.remove("aouv");
    const S0=$("splash");if(S0&&!S0.classList.contains("off"))startSlides();
    if(vite||poCalme()){D.remove();return}
    D.inert=true;D.classList.add("part");setTimeout(()=>D.remove(),450)};
  /* revu deux fois par seconde tant qu'elle est là : le réseau peut revenir, la vérification finir après coup */
  const voit=()=>{const k=ouvertureEtat({ms:Date.now()-debut,su:poSu(),reseau:navigator.onLine!==false,deja:poDeja()}),[b,p]=PO_OUV[k];
    if(D.dataset.k===k)return;D.dataset.k=k;B.textContent=b;B.disabled=k==="charge";P.textContent=p;
    if(!B.disabled)B.focus({preventScroll:true})}; /* le clavier et le lecteur d'écran restent sur la page, pas derrière */
  const t=setInterval(voit,200);voit();
  B.addEventListener("click",()=>ferme());
  /* « Urgences » est devant : la page s'efface et les numéros s'ouvrent */
  $("urgTop").addEventListener("click",()=>{if(D.isConnected)ferme(true)},true);
  /* au tour suivant : l'intro (porte.js, juste après) doit être là pour se ranger devant les numéros */
  if(D.dataset.urg)setTimeout(()=>$("urgTop").click(),0)}
