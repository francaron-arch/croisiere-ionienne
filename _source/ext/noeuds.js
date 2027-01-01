//~ Les nœuds au doigt (3.11, #599) : la page « Nœuds » des Jeux. Trois nœuds, guidé ou de mémoire, sans points, un badge chacun.
//~ Contenu : la partie · le dessin · la page · le doigt, dessus ou dessous · la démonstration.
/* Tracés et croisements : NOEUDS, noCourbe, noCroise, noQuestion et noTire dans core.js, testés à part. La partie
   vit le temps de la visite ; seul le badge est gardé (noGagne, #654), avec ceux du quiz (winBadge). */

/* « Nœud en huit » : « Huit », pour les boutons */
const noCourt=n=>n.nom.replace("Nœud de ","").replace("Nœud en ","").replace(/^./,c=>c.toUpperCase());
/* ---------- la partie ---------- */
/* k : le nœud, S : son chemin, X : ses croisements, pos : où en est le bout, faits : les croisements déjà réglés,
   demo : la démonstration en cours, memoire : le niveau sans le chemin */
var NO=null;
function noNeuf(id,memoire){if(NO)cancelAnimationFrame(NO.demo);const k=NOEUDS.find(n=>n.id===id)||NOEUDS[0],S=noCourbe(k);
  NO={k,S,X:noCroise(S),debut:S.findIndex(p=>p.e>=0),faits:new Set,erreurs:0,rate:"",doigt:null,demo:0,memoire:!!memoire};NO.pos=NO.debut}
const noEtape=()=>NO.pos>=NO.S.length-1?NO.k.etapes.length:NO.S[NO.pos+1].e;
/* de mémoire, il faut dire dessus ou dessous avant de franchir un brin ou la barre */
const noAttend=()=>NO.memoire&&!NO.demo?noQuestion(NO.k,NO.S,NO.X,NO.pos,NO.faits):null;

/* ---------- le dessin ---------- */
function noDessin(){const{k,S,pos,debut}=NO,trait=(a,b,l,c,bout)=>'<path d="M'+a.x.toFixed(1)+' '+a.y.toFixed(1)+'L'+b.x.toFixed(1)+' '+b.y.toFixed(1)+'" stroke="'+c+'" stroke-width="'+l+'" stroke-linecap="'+bout+'"/>';let h="";
  /* hauteur par hauteur : le contour sombre d'un brin de devant coupe celui de derrière */
  for(const z of[-1,0,1,2]){
    if(z===0&&k.barre){const[x,y,l,e]=k.barre;h+='<rect x="'+x+'" y="'+y+'" width="'+l+'" height="'+e+'" rx="'+e/2+'" fill="#b9c4cc" stroke="#46545f" stroke-width=".8"/><path d="M'+(x+8)+' '+(y+4)+'h'+(l-16)+'" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>'}
    let bord="",ame="";for(let i=0;i<pos;i++)if(S[i].z===z){bord+=trait(S[i],S[i+1],7.4,"#0c2333","butt");ame+=trait(S[i],S[i+1],5.4,i<debut?"#e8d3a8":"#f2a83b","round")}
    h+=bord+ame}
  const e=noEtape();
  if(e<k.etapes.length){let but=pos;while(but<S.length-1&&S[but+1].e===e)but++;
    /* guidé : le chemin de l'étape en pointillés, avec son but */
    if(!NO.memoire||NO.demo)h+='<circle cx="'+S[but].x+'" cy="'+S[but].y+'" r="2.6" fill="none" stroke="#0d7a8c" stroke-width="1"/><polyline points="'+S.slice(pos,but+1).map(p=>p.x.toFixed(1)+","+p.y.toFixed(1)).join(" ")+'" fill="none" stroke="#0d7a8c" stroke-width="1.3" stroke-dasharray="1.5 2.5" stroke-linecap="round"/>'}
  return h+'<circle class="nobout" cx="'+S[pos].x+'" cy="'+S[pos].y+'" r="'+(NO.doigt===null?5.5:7)+'" fill="#ff6a3d" stroke="#fff" stroke-width="1.4"/>'}
function noDit(){const{k,erreurs,rate}=NO,e=noEtape(),n=k.etapes.length;
  return e>=n?"✅ "+k.fin+(NO.vu?"":erreurs?" "+erreurs+" erreur"+(erreurs>1?"s":"")+".":" Sans erreur !")+
    (NO.badge==="neuf"?" 🏅 Badge gagné !":NO.badge==="deja"?" Badge déjà gagné.":""):noAttend()?"👉 "+rate+"Ici ça croise : par-dessus ou par-dessous ?":
    "👉 "+(e+1)+"/"+n+" · "+(NO.memoire&&!NO.demo?"Guide le point orange, de mémoire.":k.etapes[e].d)}
const noFait=()=>Math.round(100*(NO.pos-NO.debut)/(NO.S.length-1-NO.debut));
/* la partie vient de finir : le badge, une seule fois par partie (noMaj repasse à chaque geste) */
function noFin(){if(NO.fini||noEtape()<NO.k.etapes.length)return;NO.fini=true;
  const id=noGagne(NO.k.id,NO.memoire,NO.vu,NO.erreurs);if(!id||VIS)return;
  const deja=myBadges().mine.includes(id);
  /* comme au quiz : équipage pas reçu ou prénom pas choisi, le badge est peut-être déjà gagné ailleurs */
  NO.badge=deja?"deja":!!TK&&!UNDECL&&(!GOT.crew||!meCrew())?"":"neuf";winBadge(id)}
/* redessine sans refaire la page : le doigt reste sur le bout */
function noMaj(){const s=$("noS");if(!s)return;noFin();s.innerHTML=noDessin();s.setAttribute("aria-valuenow",noFait());
  const t=noDit(),z=$("noD");if(z.textContent!==t)z.textContent=t;for(const b of document.querySelectorAll("[data-noz]"))b.disabled=!noAttend()}

/* ---------- la page ---------- */
function tNoeuds(){if(!NO)noNeuf("huit");const q=!noAttend();
  const a=VIS?[]:myBadges().mine;
  return'<h2>Nœuds</h2><div class="mbsw">'+NOEUDS.map(n=>'<button type="button" data-noeud="'+n.id+'" aria-pressed="'+(n===NO.k)+'">'+esc(noCourt(n))+(a.includes("nd-"+n.id)?' <span role="img" aria-label="badge gagné">✓</span>':'')+'</button>').join("")+'</div>'+
    '<div class="mbsw">'+[["","Guidé"],["1","De mémoire"]].map(([v,t])=>'<button type="button" data-nomode="'+v+'" aria-pressed="'+(!!v===NO.memoire)+'">'+t+'</button>').join("")+'</div>'+
    /* de mémoire, les deux réponses sont au-dessus du dessin : on le voit en choisissant, même sur un petit téléphone */
    (NO.memoire?'':'<p class="hint2">'+esc(NO.k.nom)+' : '+esc(NO.k.sert)+'.</p>')+'<p class="nodit" id="noD" role="status">'+esc(noDit())+'</p>'+
    (NO.memoire?'<div class="nob">'+[[1,"Par-dessus"],[-1,"Par-dessous"]].map(([z,t])=>'<button type="button" class="btn" data-noz="'+z+'"'+(q?' disabled':'')+'>'+t+'</button>').join("")+'</div>':'')+
    '<svg class="nod" id="noS" viewBox="0 0 100 132" tabindex="0" role="slider" aria-label="Le bout : suis le chemin avec le doigt, ou les flèches" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+noFait()+'">'+noDessin()+'</svg>'+
    '<div class="nob"><button type="button" class="btn s" data-novoir>Montre-moi</button><button type="button" class="btn s" data-nore>Recommencer</button></div>'+
    '<p class="hint2">Badge : finis le nœud « De mémoire », avec une erreur au plus.</p><p class="hint2">Pour apprendre le geste. À bord, refais-le avec un vrai bout.</p>'}

/* ---------- le doigt, dessus ou dessous ---------- */
/* le bout avance vers p tant qu'il trouve plus près devant lui, et s'arrête avant un croisement pas encore choisi */
function noVers(p){for(;;){const q=noAttend(),n=noTire(NO.S,NO.pos,p,q?q.j:undefined);if(n===NO.pos)break;NO.pos=n}noMaj()}
const noPoint=ev=>new DOMPoint(ev.clientX,ev.clientY).matrixTransform($("noS").getScreenCTM().inverse());
/* sur le panneau, pas sur le dessin : la page peut être redessinée pendant qu'on joue */
$("crB").addEventListener("pointerdown",ev=>{if(!NO||NO.demo||!ev.target.closest("#noS"))return;const p=noPoint(ev),b=NO.S[NO.pos];
  if(Math.hypot(b.x-p.x,b.y-p.y)>13)return;NO.doigt=ev.pointerId;try{$("noS").setPointerCapture(ev.pointerId)}catch(_){}noMaj()});
$("crB").addEventListener("pointermove",ev=>{if(NO&&NO.doigt===ev.pointerId&&$("noS"))noVers(noPoint(ev))});
for(const t of["pointerup","pointercancel"])addEventListener(t,ev=>{if(NO&&NO.doigt===ev.pointerId){NO.doigt=null;noMaj()}});
$("crB").addEventListener("keydown",ev=>{if(!NO||NO.demo||ev.target.id!=="noS"||!["ArrowRight","ArrowUp"].includes(ev.key))return;ev.preventDefault();
  const q=noAttend(),n=Math.min(NO.S.length-1,NO.pos+3,q?Math.max(NO.pos,q.j-2):Infinity);NO.pos=n;noMaj()});
$("crB").addEventListener("click",ev=>{const b=ev.target.closest("button");if(!b)return;const d=b.dataset;
  /* « Voir » depuis « Mes badges » : le nœud, « De mémoire », là où le badge se gagne */
  if(d.novu){noNeuf(d.novu,true);SEC.page="noeuds";renderCrew();$("crewP").scrollTop=0;return}
  if(!NO)return;
  if("noeud" in d||"nomode" in d){noNeuf(d.noeud||NO.k.id,"nomode" in d?!!d.nomode:NO.memoire);const sel="noeud" in d?'[data-noeud="'+d.noeud+'"]':'[data-nomode="'+d.nomode+'"]';renderCrew();const f=$("crB").querySelector(sel);if(f)f.focus({preventScroll:true})}
  else if("nore" in d){noNeuf(NO.k.id,NO.memoire);noMaj()}
  else if("novoir" in d)noMontre();
  else if(d.noz){const q=noAttend();if(!q)return;if(+d.noz===q.z){NO.faits.add(q.cle);NO.rate=""}else{NO.erreurs++;NO.rate="Non, essaie encore. "}noMaj()}});

/* ---------- la démonstration ---------- */
/* le nœud se fait tout seul ; elle s'arrête si l'on quitte la page */
function noMontre(){if(NO.demo)return;const M=NO;noNeuf(M.k.id,M.memoire);const N=NO;N.vu=true;let der=0;
  const pas=t=>{if(NO!==N)return;if(navPage()!=="noeuds"){noNeuf(N.k.id,N.memoire);return}
    if(t-der>45){der=t;N.pos++}if(N.pos>=N.S.length-1){N.pos=N.S.length-1;N.demo=0}else N.demo=requestAnimationFrame(pas);noMaj()};
  N.demo=requestAnimationFrame(pas)}
