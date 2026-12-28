//~ « Nouveau dans l'appli » (#392) : trois lignes à l'ouverture quand un groupe du journal est arrivé.
/* Gardé sur le téléphone seulement (ion27:nouv:<voyage>) : rien n'est envoyé, personne ne sait qui a lu.
   La première fois, on note sans rien montrer. « vu » est noté dès l'affichage : la fenêtre s'ouvre sans toucher,
   et Chrome ignore alors « retour », qui peut quitter l'appli ; elle ne doit pas revenir pour autant. */
const nvKey=()=>"ion27:nouv:"+tripPath(TK,!!window.RECETTE);
/* un toucher avant qu'elle arrive : la personne fait déjà quelque chose, ce sera pour la prochaine ouverture */
let nvTouche=false;
["pointerdown","keydown"].forEach(t=>addEventListener(t,()=>{nvTouche=true},{capture:true,once:true}));
function nvMontrer(){
  if(!TK||VIS||APERCU||window.DEMO)return;
  const g=(grouperJournal(window.CHANGES,window.GROUPES)||[])[0],quoi=nouveauteAMontrer(g&&g.de,LS.get(nvKey()));
  if(quoi==="noter")LS.set(nvKey(),g.de);
  if(quoi!=="montrer"||nvTouche||openCount()||occupe()||S.editing||on("placeB"))return;
  /* la présentation de la première ouverture (#346) passe avant : une seule fenêtre à la fois */
  if(doitPresenter({vis:VIS,tk:TK,me:ME,vu:LS.get(presKey())}))return;
  LS.set(nvKey(),g.de);
  $("nvD").innerHTML='<button class="nvx" data-nv="x" aria-label="Fermer">✕</button><h2>Nouveau dans l\'appli</h2><ul class="nvl">'+g.lignes.map(l=>'<li>'+esc(l)+'</li>').join("")+
    '</ul><button class="btn nvok" data-nv="ok">OK</button><button class="nvd" data-chg data-nv="detail">Voir le détail</button>';
  $("nvM").classList.add("on")}
/* « Voir le détail » : data-chg ouvre le journal (app.html), la fenêtre se ferme derrière */
let nvFerme=0;
$("nvM").addEventListener("click",e=>{if(e.target===$("nvM")||e.target.closest("[data-nv]")){$("nvM").classList.remove("on");nvFerme=Date.now()}},true);
/* un double toucher sur « OK » : le second tombait sur l'accueil découvert et ouvrait un autre écran (#416) */
addEventListener("click",e=>{if(e.isTrusted&&Date.now()-nvFerme<500){e.preventDefault();e.stopImmediatePropagation()}},true);
/* après les fichiers suivants (fermer.js, carte.js) */
addEventListener("load",()=>setTimeout(nvMontrer,900));
