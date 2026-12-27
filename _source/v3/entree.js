//~ Les voyages (3.0, #32, #33) : premier fichier de _source/v3/. Il masque dans le journal du téléphone ce qui nomme un voyage passé.
/* Le journal de débogage de l'appli (app.html) range dans le téléphone tout avertissement de la console, et ne
   masque que les chemins de la croisière. Quand une écriture d'un voyage passé échoue, la bibliothèque Firebase
   écrit dans la console le chemin (voyage, fiche d'accès) et la requête, donc l'adresse de la personne désignée :
   ces messages sont remplacés ici (de même pour la création d'un voyage ou un passage en historique : la requête porterait le code skipper ou la clé du lien), avant d'atteindre le journal (aussi une requête de liste, qui nomme le dossier
   sans barre). Un message illisible est masqué aussi. Limite connue : une erreur non rattrapée (événements « error »
   et « unhandledrejection » de app.html) ne passe pas par la console ; l'accès aux voyages rattrape tout pour cela. */
["log","info","debug","warn","error"].forEach(m=>{const f=console[m];if(typeof f!=="function")return;
  console[m]=function(...a){let t;try{t=a.map(x=>typeof x==="string"?x:x instanceof Error?x.name+" "+x.message+" "+(x.stack||""):JSON.stringify(x)).join(" ")}catch(_){t="voyages/"}
    return/(voyages|acces|declares|skippers)\/|\/(skkey|skdev)|collectionId\W{1,4}(voyages|acces)/.test(t)?f.call(console,"voyages passés : message de la base masqué"):f.apply(console,a)}});
