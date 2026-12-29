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
/* Un catamaran vu de dessus, étrave en haut, centré sur 0 : deux coques pointues, la nacelle, le trampoline, le roof et le
   mât. l et h sont exactement la largeur et la longueur qui comptent pour les chocs (core.js) : ce qui se voit est ce qui touche (#544). */
function manCata(l,h,roof){const x=l/2,y=h/2,c=l*.3, /* c : largeur d'une coque */
  coque=g=>'<path d="M'+g+' '+y+'V'+(-y*.45)+'Q'+g+' '+(-y*.85)+' '+(g+c/2)+' '+(-y)+'Q'+(g+c)+' '+(-y*.85)+' '+(g+c)+' '+(-y*.45)+'V'+y+'Z" fill="#fff" stroke="#0a3b58" stroke-width=".7" stroke-linejoin="round"/>';
  return'<rect x="'+(-x+c*.6)+'" y="'+(-y*.3)+'" width="'+(l-c*1.2)+'" height="'+y*1.14+'" fill="#eef3f5" stroke="#0a3b58" stroke-width=".5"/>'+
    '<path d="M'+(-x+c)+' '+(-y*.66)+'H'+(x-c)+'V'+(-y*.3)+'H'+(-x+c)+'ZM'+(-x+c)+' '+(-y*.48)+'H'+(x-c)+'M0 '+(-y*.66)+'V'+(-y*.3)+'" fill="none" stroke="#6b7c87" stroke-width=".35"/>'+
    coque(-x)+coque(x-c)+
    '<rect x="'+(-l*.27)+'" y="'+(-y*.2)+'" width="'+l*.54+'" height="'+y*.66+'" rx="'+l*.14+'" fill="'+roof+'" stroke="#0a3b58" stroke-width=".5"/>'+
    '<circle cy="'+(-y*.3)+'" r="'+l*.055+'" fill="#0a3b58"/>'+
    '<path d="M'+(-l*.16)+' '+y*.62+'H'+l*.16+'" stroke="#0a3b58" stroke-width=".8" stroke-linecap="round"/>'}
/* le port, fixe : l'eau, la place visée, les deux voisins amarrés arrière au quai avec leurs amarres, le quai */
const manPort=()=>'<rect width="100" height="140" class="vymer" fill="#bfe3f2"/>'+
  '<path d="M8 22q4-3 8 0t8 0M70 48q4-3 8 0t8 0M34 70q4-3 8 0t8 0M78 14q4-3 8 0t8 0" fill="none" stroke="#fff" stroke-width=".8" opacity=".7"/>'+
  '<rect x="36" y="102" width="28" height="32" fill="none" stroke="#1f7a52" stroke-width=".8" stroke-dasharray="2 2"/>'+
  '<rect y="134" width="100" height="6" fill="#8d8173"/><path d="M0 134H100M20 134V140M40 134V140M60 134V140M80 134V140" stroke="#6b6055" stroke-width=".6"/>'+
  MAN_VOISINS.map(([x,y,x2,y2],i)=>'<g class="manvois" transform="translate('+(x+x2)/2+' '+(y+y2)/2+')"><path d="M'+(x-x2)*.3+' '+(y2-y)/2+'v3M'+(x2-x)*.3+' '+(y2-y)/2+'v3" stroke="#3d352c" stroke-width=".6"/>'+manCata(x2-x,y2-y,i?"#d9a441":"#c65b45")+'</g>').join("")+
  '<path d="M38 136.5h2M60 136.5h2" stroke="#2c2620" stroke-width="2" stroke-linecap="round"/>';
function manHtml(){const s=MAN.s,f=MAN.fin,
  lev=(c,nom)=>'<div class="manlev" role="group" aria-label="Moteur '+nom+'"><b>'+nom+'</b>'+[[1,"▲ Avant"],[0,"● Point mort"],[-1,"▼ Arrière"]].map(([v,l])=>'<button type="button" class="btn s" data-man="'+c+v+'" aria-pressed="'+(s[c]===v)+'"'+(f?" disabled":"")+'>'+l+'</button>').join("")+'</div>';
  const txt={"":"Recule dans la place, puis arrête-toi.",voisin:"Tu as touché le bateau voisin. Au port, on s'approche tout doucement.",quai:"Tu as cogné le quai. Coupe les moteurs avant d'arriver.",
    large:"Tu es sorti du port.",ok:"Geste fait. À bord, fais-toi montrer : le vent et l'amarre changent tout."}[f];
  return'<button class="btn s sm" data-man="quit">← Les jeux</button><h3 class="manh">Arriver au quai</h3><p class="note'+(f==="ok"?" manok":"")+'" role="status">'+txt+'</p>'+
    '<svg class="manmer" viewBox="0 0 100 140" role="img" aria-label="Le port vu du dessus">'+manPort()+
    '<g id="manB" transform="'+manT2(s)+'">'+manCata(20,32,"#14a8bd")+'</g></svg>'+
    (f?'<button class="btn" data-man="go">Recommencer</button>':'<div class="manlevs">'+lev("l","Gauche")+lev("r","Droit")+'</div>')+
    '<p class="hint2">Simplifié : sans vent, sans courant, sans ancre. À bord, c\'est le skipper qui décide.</p>'}
$("crB").addEventListener("click",e=>{const b=e.target.closest("button[data-man]");if(!b)return;const a=b.dataset.man;
  if(a==="go")manLance();else if(a==="quit"){manStop();renderCrew()}
  else if(MAN&&!MAN.fin){MAN.s[a[0]]=+a.slice(1);$("crB").querySelectorAll('[data-man^="'+a[0]+'"]').forEach(x=>x.setAttribute("aria-pressed",x===b))}});
