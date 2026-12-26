//~ « Tout est gardé » (#394) : carte de l'accueil, vue une fois, et rappel dans Infos › Trajet.
/* ---------- tout est gardé après la croisière ----------
   Chacun doit savoir, avant d'ajouter ses photos et ses notes, qu'elles restent après le retour.
   La carte se range derrière les annonces du skipper (showNews) jusqu'à « OK, vu » ; le repère est
   gardé par voyage, sur ce téléphone. Rien pour un visiteur, sans invitation, ni dans la démo.
   Que des fonctions : showNews peut passer avant que ce fichier soit lu. */
function gardeKey(){return"ion27:garde:"+tripPath(TK,!!window.RECETTE)}
function gardeUtile(){return!!TK&&!VIS&&!window.DEMO}
function gardeCarte(rang){return'<div class="newsb"><b>📌 Tout est gardé'+rang+'</b><p>Après la croisière, vos photos, notes et votes restent dans l\'appli, lisibles par l\'équipage. Une photo à retirer ? Demande au skipper.</p><button data-gardeok>OK, vu</button></div>'}
function gardeAVoir(){return gardeUtile()&&!LS.get(gardeKey())}
document.addEventListener("click",e=>{if(!e.target.closest("[data-gardeok]"))return;LS.set(gardeKey(),"1");showNews()});
if(gardeUtile())$("gardeI").hidden=false;
