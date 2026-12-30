//~ La première ouverture (#546) : quatre pages qui suivent le doigt, avec le soleil, la mer et le bateau.
//~ Sommaire : pages · décor · geste. La logique d'entrée (quand, Google, base) reste dans porte.js, collé après :
//~ rien ici n'est lu au chargement.

/* ---------- pages ---------- */
const poL=(i,t,x)=>'<li><i aria-hidden="true">'+i+'</i><div><b>'+t+'</b><span>'+x+'</span></div></li>';
const poBtn=(a,t,c)=>'<button type="button" class="btn'+(c?" "+c:"")+'" data-po="'+a+'">'+t+'</button>';
const poTitre=t=>'<h2 class="popar" data-v=".45">'+t+'</h2>';
const poP1=()=>'<div class="popar" data-v=".55">'+poMot()+'</div><p class="posens popar" data-v=".3">'+PO_APP.sens[0]+'<span>'+PO_APP.sens[1]+'</span></p>';
const poP2=()=>poTitre("Avant et à bord")+'<ul>'+poL("🗺️","La semaine, jour par jour","Mouillages, ports, randos")+poL("👍","Les idées de l’équipage","On propose et on vote")+
  poL("🎒","Ton sac et les listes","Qui apporte quoi")+poL("🏆","Des jeux","Quiz, brevet du mousse, badges")+poL("📶","Même sans réseau","Une fois ouverte, elle se lit en mer")+'</ul>';
const poP3=()=>poTitre("Après, les voyages restent")+'<ul>'+poL("📸","Les photos","Jour par jour")+poL("🧭","La carte des traces","Tous les endroits où l’on est passé")+
  poL("🌤️","La météo qu’on a eue","Vent et mer, chaque jour")+'</ul><p class="ponote popar" data-v=".1">Visibles seulement des personnes désignées.</p>';
/* coller un lien : sur l'entrée sans lien, et sur « Ce lien n'est plus valable » */
const poColle=cache=>'<form class="pocolle"'+(cache?' hidden':'')+'><input name="l" type="text" placeholder="Colle le lien ici" aria-label="Lien d’invitation" autocomplete="off" autocapitalize="none" spellcheck="false"><button class="btn">Valider</button></form>';
const poChoix=(a,i,t,x)=>'<button type="button" class="pochoix" data-po="'+a+'"><i aria-hidden="true">'+i+'</i><span><b>'+t+'</b><small>'+x+'</small></span><em aria-hidden="true">›</em></button>';
/* la dernière page. Sans lien : trois chemins. Avec : « reconnue » seulement quand la base a répondu pour ce voyage, et
   rien sur Google tant qu'on ne sait pas si la porte est allumée. */
const poEntree=()=>PO.proche?'<h2>Tu es invité à regarder</h2><p class="ponote">Connecte-toi avec Google pour entrer. Tu verras le voyage, sans pouvoir le modifier.</p>'+
    '<p class="ponote popetit">Le skipper voit ton prénom et ton adresse. Aucun mot de passe à créer, et l’appli ne lit ni tes mails ni tes contacts.</p>'
  :PO.sansLien?'<h2>Quelqu’un a-t-il partagé un voyage avec toi ?</h2>'+(lienDit()?'<p class="ponote" role="status">'+LIENDIT+'</p>':'')+'<p class="ponote">Que souhaites-tu faire ?</p>'+
    poChoix("coller","⛵","Rejoindre le voyage d’un ami","J’ai son lien")+poColle(true)+poChoix("revoir","📸","Revoir un ancien voyage","On m’a désigné : je me connecte")+poChoix("demo","👀","Voir la démo","Un faux voyage, sans compte")+
    '<p class="ponote">'+(navigator.onLine===false?"Il faudra du réseau pour ces trois choix. ":"")+'Rejoindre ou revoir un voyage demande un compte Google, pour savoir qui monte à bord.</p>'
  :'<div class="pook" aria-hidden="true">✓</div><h2>'+(PO.etat==="on"?"Ton invitation est reconnue":"Ton invitation est là")+'</h2>'+
    '<p class="ponote">Il te faut un compte Google, pour que l’équipage sache qui monte à bord et que les photos restent entre nous.</p>'+
    '<p class="ponote">S’inscrire ou se connecter, c’est le même geste.</p>'+
    '<p class="ponote popetit">Le skipper voit ton adresse. Aucun mot de passe à créer, et l’appli ne lit ni tes mails ni tes contacts.</p>';

/* ---------- décor ---------- */
/* la couleur du ciel passe d'une page à l'autre en continu */
const PO_CIELS=[[10,59,88],[13,86,104],[30,70,100],[52,52,96]];
/* trois vagues qui ne vont pas à la même vitesse, pour sentir le glissement : couleur, hauteur, vitesse */
const PO_VAGUES=[["#14a8bd",38,110],["#0f7f98",18,220],["#0a2c44",0,360]];
function poMer(){let p="M0 15";for(let x=0;x<1200;x+=100)p+="q25 -12 50 0t50 0";
  return'<div class="pomer" aria-hidden="true">'+PO_VAGUES.map(([c,b],k)=>'<div class="pofond" style="height:calc(var(--mer) + '+(b+1)+'px);background:'+c+'"></div><svg class="povague" data-k="'+k+'" style="bottom:calc(var(--mer) + '+b+'px)" viewBox="0 0 1200 30" preserveAspectRatio="none"><path d="'+p+'V30H0z" fill="'+c+'"/></svg>').join("")+
    '<svg class="pobateau" viewBox="70 40 372 370"><path d="M244 66V344H86z" fill="#fff"/><path d="M270 224L394 62L352 224zM270 244H348L432 344H344z" fill="#cfe9f1"/><path d="M82 362H430L398 400H114z" fill="#fff"/></svg></div>'}
const poCalme=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
/* place tout selon PO.pos (0 = première page, à virgule pendant un geste) */
function poDessine(){const D=$("porte");if(!D||!D.classList.contains("intro"))return;
  const pages=D.querySelectorAll(".popage"),n=pages.length,L=D.clientWidth,H=D.clientHeight,calme=poCalme(),ici=Math.round(PO.pos);
  /* animations réduites : les pages suivent le doigt, le décor ne change qu'une fois la page atteinte */
  const p=Math.max(0,Math.min(3,ME?3:calme?ici:PO.pos));
  pages.forEach((pg,k)=>{const d=ME?0:k-PO.pos;pg.style.transform="translateX("+d*L+"px)";pg.inert=!ME&&k!==ici;pg.classList.toggle("ici",ME?true:k===ici);
    if(calme)return;pg.querySelectorAll(".popar").forEach(e=>{e.style.transform="translateX("+d*L*e.dataset.v+"px)"});
    pg.querySelectorAll("li").forEach((e,i)=>{e.style.transform="translateX("+Math.max(0,d)*(70+i*85)+"px)"})});
  const i=Math.min(2,Math.floor(p)),t=p-i,mix=(a,b)=>a+(b-a)*t;
  D.style.backgroundColor="rgb("+PO_CIELS[i].map((c,k)=>Math.round(mix(c,PO_CIELS[i+1][k]))).join(",")+")";
  D.querySelectorAll(".pobarres b").forEach((b,k)=>{b.style.transform="scaleX("+Math.max(0,Math.min(1,p-k+1))+")"});
  D.querySelector(".pobarres").setAttribute("aria-label","Page "+(ici+1)+" sur "+n);
  const r=D.querySelector('[data-po="retour"]');r.style.visibility=ici&&!ME?"visible":"hidden";
  /* le soleil part du « o » de Kairos, traverse le ciel, puis se couche derrière la mer à la dernière page */
  const o=D.querySelector("[data-soleil]"),A=D.getBoundingClientRect(),s=D.querySelector(".posoleil"),petit=H<700;let o0={x:L/2,y:H*.3,r:30};
  if(o){const c=o.getBoundingClientRect();o0={x:c.left-A.left+c.width/2+(calme?ici:PO.pos*1.55)*L,y:c.top-A.top+c.height*.6,r:parseFloat(getComputedStyle(o.parentNode).fontSize)*.52}}
  const S=[o0,{x:L*.84,y:petit?76:116,r:petit?32:40},{x:L*.3,y:H*.58,r:56},{x:L*.74,y:H-(petit?182:218),r:petit?76:96}],a=S[i],b=S[i+1],d=mix(a.r,b.r);
  s.style.width=s.style.height=d+"px";s.style.transform="translate("+(mix(a.x,b.x)-d/2)+"px,"+(mix(a.y,b.y)-Math.sin(Math.PI*t)*(calme?0:60)-d/2)+"px)";
  s.style.zIndex=p>2.3?0:2;
  D.querySelector(".pobateau").style.transform="translateX("+(18+(L-122)*p/3)+"px) rotate("+Math.sin(p*Math.PI*3)*5+"deg)";
  D.querySelectorAll(".povague").forEach(v=>{v.style.transform="translateX("+-((p*PO_VAGUES[v.dataset.k][2])%(L*.75))+"px)"});
  poLargeDessine(D,p,ici)}
let poAnim=0;
/* aller à la page k (0 à 3) ; sans animation si demandé ou si le téléphone les réduit */
function poVa(k,net){cancelAnimationFrame(poAnim);const de=PO.pos,d=net||poCalme()?0:380;
  if(!d){PO.pos=k;poDessine();return}
  const t0=performance.now();(function pas(t){const x=Math.max(0,Math.min(1,(t-t0)/d));PO.pos=de+(k-de)*(1-Math.pow(1-x,3));poDessine();if(x<1)poAnim=requestAnimationFrame(pas)})(t0)}

/* ---------- geste ----------
   Le doigt tire la page depuis n'importe où, boutons compris : on ne dépend pas du défilement du navigateur. Après
   un glissement, le clic qui suit est avalé, pour qu'un bouton parti sous le doigt ne se déclenche pas. */
function poGlissable(D){let g=null,glisse=false;
  D.addEventListener("pointerdown",e=>{glisse=false;if(ME||!D.classList.contains("intro")||e.target.closest("input"))return;cancelAnimationFrame(poAnim);
    g={x:e.clientX,y:e.clientY,s:PO.pos,n:Math.round(PO.pos),t:e.timeStamp,id:e.pointerId,pris:false}});
  D.addEventListener("pointermove",e=>{if(!g||e.pointerId!==g.id)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;
    if(!g.pris){if(Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy))return;g.pris=glisse=true;PO.geste=true;try{D.setPointerCapture(g.id)}catch(_){/* geste simulé */}}
    PO.pos=Math.max(0,Math.min(D.querySelectorAll(".popage").length-1,g.s-dx/D.clientWidth));poDessine()});
  const lache=e=>{if(!g||e.pointerId!==g.id)return;const G=g;g=null;PO.geste=false;
    /* un toucher pendant une animation : elle reprend vers la page annoncée, pas la plus proche */
    if(!G.pris){const k=+PO.vue[1]-1;if(Math.abs(PO.pos-k)>.001)poVa(k);return}
    setTimeout(()=>{glisse=false},50); /* seul le clic né du geste est avalé, pas la touche Entrée suivante */
    const k=e.type==="pointerup"?porteArrivee(G.n,e.clientX-G.x,e.timeStamp-G.t,D.clientWidth,D.querySelectorAll(".popage").length):G.n;
    poVa(k);poArrive(k)};
  D.addEventListener("pointerup",lache);D.addEventListener("pointercancel",lache);
  D.addEventListener("click",e=>{if(glisse){glisse=false;e.stopPropagation();e.preventDefault()}},true);
  addEventListener("resize",poDessine)}
