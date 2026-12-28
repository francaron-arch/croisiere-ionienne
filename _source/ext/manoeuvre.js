//~ « À la manœuvre » (#240) : mettre le catamaran à quai en marche arrière, en le pilotant avec ses deux moteurs, en 2D.
/* La physique (pas, bateaux voisins, quai) est dans core.js, testée à part. Ici : l'écran et les boutons. Sans points
   ni badge ni chrono, tout sur le téléphone, rien d'écrit. La scène est volontairement simplifiée et le dit. */
var MAN=null,manT=0; /* var : tJeu et renderCrew peuvent les lire avant ce fichier */
const manBouton=()=>'<h3>À la manœuvre</h3><button class="sgame" data-man="go"><span>⛵</span><b>Arriver au quai</b><i>Pilote les deux moteurs</i></button>';
function manStop(){clearInterval(manT);manT=0;MAN=null}
function manLance(){manStop();MAN={s:manDepart(),fin:""};manT=setInterval(manTic,50);renderCrew();$("crewP").scrollTop=0}
/* le bateau avance tant que la scène est à l'écran : panneau fermé ou autre onglet, il attend */
function manTic(){if(!MAN)return manStop();const b=$("manB");if(!b||MAN.fin||!$("crewP").classList.contains("on")||document.hidden)return;
  MAN.s=manPas(MAN.s,.05);MAN.fin=manFin(MAN.s);manPose();if(MAN.fin)renderCrew()}
const manT2=s=>"translate("+s.x.toFixed(2)+" "+s.y.toFixed(2)+") rotate("+s.h.toFixed(1)+")";
function manPose(){const b=$("manB");if(b){b.setAttribute("transform",manT2(MAN.s));b.man=MAN.s}} /* b.man : l'état du bateau, lu par les essais */
function manHtml(){const s=MAN.s,f=MAN.fin,
  lev=(c,nom)=>'<div class="manlev" role="group" aria-label="Moteur '+nom+'"><b>'+nom+'</b>'+[[1,"▲ Avant"],[0,"● Point mort"],[-1,"▼ Arrière"]].map(([v,l])=>'<button type="button" class="btn s" data-man="'+c+v+'" aria-pressed="'+(s[c]===v)+'"'+(f?" disabled":"")+'>'+l+'</button>').join("")+'</div>';
  const txt={"":"Amène l'arrière du bateau dans la place, puis arrête-toi.",voisin:"Tu as touché le bateau voisin. Au port, on s'approche tout doucement.",quai:"Tu as cogné le quai. Coupe les moteurs avant d'arriver.",
    large:"Tu es sorti du port.",ok:"Geste fait. À bord, fais-toi montrer : le vent et l'amarre changent tout."}[f];
  return'<button class="btn s sm" data-man="quit">← Le jeu</button><h3>Arriver au quai en marche arrière</h3><p class="note'+(f==="ok"?" manok":"")+'" role="status">'+txt+'</p>'+
    '<svg class="manmer" viewBox="0 0 100 140" role="img" aria-label="Le port vu du dessus"><rect width="100" height="140" class="vymer" fill="#bfe3f2"/>'+
    '<rect y="134" width="100" height="6" fill="#8d8173"/><rect x="38" y="122" width="24" height="12" fill="none" stroke="#1f7a52" stroke-width=".8" stroke-dasharray="2 2"/>'+
    MAN_VOISINS.map(([x,y,x2,y2])=>'<rect x="'+x+'" y="'+y+'" width="'+(x2-x)+'" height="'+(y2-y)+'" rx="7" fill="#c9c2b4" stroke="#6b6458"/>').join("")+
    '<g id="manB" transform="'+manT2(s)+'"><path d="M-7 11.5V-6L-4.5-11.5-2-6V6H2V-6L4.5-11.5 7-6V11.5Z" fill="#fff" stroke="#0a3b58" stroke-width=".9"/><rect x="-4" y="-2" width="8" height="10" fill="#14a8bd"/></g></svg>'+
    (f?'<button class="btn" data-man="go">Recommencer</button>':'<div class="manlevs">'+lev("l","Gauche")+lev("r","Droit")+'</div>')+
    '<p class="hint2">Simplifié : sans vent, sans courant, sans ancre. À bord, c\'est le skipper qui décide.</p>'}
$("crB").addEventListener("click",e=>{const b=e.target.closest("button[data-man]");if(!b)return;const a=b.dataset.man;
  if(a==="go")manLance();else if(a==="quit"){manStop();renderCrew()}
  else if(MAN&&!MAN.fin){MAN.s[a[0]]=+a.slice(1);$("crB").querySelectorAll('[data-man^="'+a[0]+'"]').forEach(x=>x.setAttribute("aria-pressed",x===b))}});
