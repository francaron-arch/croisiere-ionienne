//~ « Tout est gardé » (#394) : carte de l'accueil, vue une fois, et rappel dans Infos › Trajet.
/* ---------- tout est gardé après la croisière ----------
   Chacun doit savoir, avant d'ajouter ses photos et ses notes, qu'elles restent après le retour.
   La carte se range derrière les annonces du skipper (showNews) jusqu'à « OK, vu » ; le repère est
   gardé par voyage, sur ce téléphone. Rien pour un visiteur, sans invitation, ni dans la démo.
   showNews peut passer avant que ce fichier soit lu : elle n'appelle ici que des fonctions. */
function gardeKey(){return"ion27:garde:"+tripPath(TK,!!window.RECETTE)}
function gardeUtile(){return!!TK&&!VIS&&!window.DEMO}
function gardeCarte(rang){return'<div class="newsb"><b>📌 Tout est gardé'+rang+'</b><p>Vos photos, notes et votes restent ici après la croisière, pour l\'équipage. Une photo à retirer : vois le skipper.</p><button data-gardeok>OK, vu</button></div>'}
function gardeAVoir(){return gardeUtile()&&!LS.get(gardeKey())}
/* un double toucher sur le « OK, vu » d'une annonce tombe sur cette carte, venue à sa place : il ne compte pas */
let GARDET=0;
document.addEventListener("click",e=>{if(e.target.closest("[data-newsok]")){GARDET=now();return}
  if(!e.target.closest("[data-gardeok]")||now()-GARDET<700)return;LS.set(gardeKey(),"1");showNews()});
if(gardeUtile())$("gardeI").hidden=false;
