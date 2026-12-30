//~ La page d'ouverture avant tout le reste (#548) : posé par build_repo.py juste après elle, en tête de <body>. Il décide
//~ si elle reste, avec les mêmes règles que poOuvre (porte-ouverture.js), qui la fait vivre ensuite. Pas dans la démo.
(()=>{const D=document.getElementById("ouv"),root=document.documentElement;
  try{const g=k=>localStorage.getItem(k),s=k=>sessionStorage.getItem(k),h=location.hash,c=window.FIREBASE_CONFIG;
    /* porteIci (porte.js) */
    const ici=g("ion27:porte-essai")==="1"||!!(c&&c.apiKey&&!window.FIREBASE_EMU&&!new URLSearchParams(location.search).has("local"));
    /* un visiteur : même règle que visKey (core.js) */
    const vis=!/[#&]k=/.test(h)&&(/[#&](v=|x=pub|x=vues)/.test(h)||!g("ion27:k")&&!!g("ion27:v"));
    /* « secours » (ticket 466) : la 3.0 ne tournera pas, personne ne fermerait la page */
    if(ici&&!vis&&!s("ion27:ouvert")&&s("ion27:secours")==null){root.classList.add("aouv");
      /* filet : tout est lu et l'appli ne l'a pas prise en main, elle ne doit pas rester devant */
      addEventListener("load",()=>{if(!D.dataset.k){D.remove();root.classList.remove("aouv")}});
      /* « Urgences » touché avant que l'appli soit lue : retenu, poOuvre le rejoue */
      document.addEventListener("click",e=>{if(e.target.closest&&e.target.closest("#urgTop"))D.dataset.urg="1"},true);return}
  }catch(_){/* stockage refusé : poOuvre décidera */}
  D.remove()})();
