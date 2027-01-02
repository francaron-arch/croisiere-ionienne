
/* =====================================================================
   ext.js : tout ce qui est partagé ou modifiable (injecté dans app.html après core.js).

   Sommaire
   - retours ....................... « Une remarque sur l'appli ? » et envoi des erreurs
   - fermer ........................ confirmer avant de perdre une saisie, « retour » d'Android
   - applyProg, renderNights ....... applique au programme d'origine les modifs du skipper,
                                     recalcule les trajets en mer et les alertes
   - utilitaires ................... LS (localStorage sans erreur), rid, toast
   - clé d'équipage, stockage ...... lecture du lien (#k, #s, #v), makeLocal (mode démo),
                                     initStore (abonnement Firestore + filtrage), mode skipper
   - membres, espace équipage ...... onglets Idées, Votes, Résas, Qui apporte quoi,
                                     Équipage (render + clics + formulaires)
   - mode skipper : édition ........ éditeur de fiche et de journée, placement sur la carte
   - phases, idées ................. PHASE() (prép., juste avant, pendant, après), idées
   - escales proposées ............. votes, « retenir », retirer et remettre, carte
   - accueil, installation ......... goHome, aide à l'installation
   - Navily, météo, visiteur, annonces, résas, recherche d'idées, photos d'idées
   - notes ........................ notes d'équipage sur une escale ; « à faire » de l'accueil
   - journee ...................... bas de chaque journée en liste : propositions et « Ajouter à … »
   - bateau ........................ photos du bateau remplacées par le skipper (#299)
   - visionneuse, feuille ........... photo en grand (#110), feuille de route à imprimer (#90)
   - menu du skipper ............ bouton de l'accueil et écran « Skipper » (#363)
   - nouveautés ................... « Nouveau dans l'appli » à l'ouverture (#392)
   - mesure d'usage .............. usage("escale") : totaux par semaine, sans nom
   - « Ce qui sert » .............. l'écran du skipper (calculs : usage-regles.js, écrans : usage-vues.js)
   - filtres de la légende, barre des jours, prénom à la première ouverture

   Données : DATA.<collection> (listes déjà filtrées par core.js), PROG/DAYO (modifs du
   skipper). Écriture toujours via ST.set/add/upd/del, qui vise Firestore ou le mode démo.
   ===================================================================== */
/*@inclure usage-regles.js*/
/*@inclure usage-vues.js*/
/*@inclure ext/socle.js*/
/*@inclure ext/retours.js*/
/*@inclure ext/equipage.js*/
/*@inclure ext/skipper.js*/
/*@inclure ext/phases.js*/
/*@inclure ext/meteo-visiteur.js*/
/*@inclure ext/meteo-emport.js*/
/*@inclure ext/meteo-carte.js*/
/*@inclure ext/idees.js*/
/*@inclure ext/carte.js*/
/*@inclure ext/fond.js*/
/*@inclure ext/securite.js*/
/*@inclure ext/jeu.js*/
/*@inclure ext/manoeuvre.js*/
/*@inclure ext/noeuds.js*/
/*@inclure ext/carnet.js*/
/*@inclure ext/carnet-meteo.js*/
/*@inclure ext/carnet-recit.js*/
/*@inclure ext/carnet-bord.js*/
/*@inclure ext/notes.js*/
/*@inclure ext/journee.js*/
/*@inclure ext/modifs.js*/
/*@inclure ext/rester.js*/
/*@inclure ext/bateau.js*/
/*@inclure ext/nouveautes.js*/
/*@inclure ext/visionneuse.js*/
/*@inclure ext/feuille.js*/
/*@inclure ext/usage.js*/
/*@inclure ext/menu-skipper.js*/
/*@inclure ext/usage-ecran.js*/
/*@inclure ext/fermer.js*/
/*@inclure ext/accueil.js*/
/*@inclure ext/nav.js*/
