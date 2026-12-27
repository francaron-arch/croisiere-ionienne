//~ Accueil (#479, #420) : barre du bas, fenêtre « Plus », bouton « Aujourd'hui » à bord.
//~ Sommaire : classes du téléphone · fenêtre « Plus » · barre du bas · bouton principal. Les accueils sans voyage
//~ à venir sont dans v3/voyages-mon-accueil.js.
/* ---------- ce que le téléphone sait dès l'ouverture ----------
   La mise en page de l'accueil ne dépend que de ces deux classes, jamais de ce qui arrive après : sinon les
   boutons bougeaient sous le doigt (#420). « lie » : la place du « Bonjour » est gardée ; « avant » : le titre
   cède la place aux pastilles sur un écran court. */
document.documentElement.classList.toggle("lie",!!TK&&!VIS);
document.documentElement.classList.toggle("avant",!!TK&&!VIS&&(PHASE()==="prep"||PHASE()==="soon"));

/* ---------- « Plus » ---------- */
const plusFerme=()=>$("plusM").classList.remove("on");
function plusOuvre(){const moi=!!TK&&!VIS;$("plusCn").hidden=!moi;updInst();$("plusM").classList.add("on");setTimeout(()=>$("plusX").focus({preventScroll:true}),60)}
$("goPlus").onclick=plusOuvre;
/* le fond ferme ; un choix ferme aussi, avant que son propre geste (déjà branché sur le bouton) n'agisse */
$("plusM").addEventListener("click",e=>{if(e.target===$("plusM")||e.target.closest("button"))plusFerme()});
$("plusCn").onclick=()=>{goCarnet();FROMHOME="info"};
$("plusJ").onclick=()=>$("spVer").click();

/* ---------- barre du bas ---------- */
/* « Programme » : la carte et la semaine, comme le bouton principal avant le départ (« retour » ramène ici, #198) */
$("goProg").onclick=()=>{enter();VENU=PHASE()!=="trip";syncHist()};

/* ---------- bouton principal à bord ----------
   « Aujourd'hui : <mouillage du soir> » ouvre la carte sur la journée. Hors des jours du programme (rare), il
   reste « Embarquer ». Refait quand le programme change et quand le jour tourne ; en historique, le bouton
   est pris par voyage-histoire.js. */
let ctaAvant=null; /* le bouton d'avant « Aujourd'hui », rendu si la croisière finit appli ouverte */
function ctaJour(){const go=$("goB");if(document.documentElement.classList.contains("hiM"))return;
  if(PHASE()!=="trip"){if(ctaAvant){go.innerHTML=ctaAvant.h;go.onclick=ctaAvant.c;delete go.dataset.t;ctaAvant=null}return}
  const j=todayDay(),d=j&&DAY[j],s=d&&d.night&&BY[d.night],
    t=d?"☀️ Aujourd'hui"+(s?" : "+s.short:""):"Embarquer";
  if(go.dataset.t===t)return;if(!ctaAvant)ctaAvant={h:go.innerHTML,c:go.onclick};go.dataset.t=t;
  go.innerHTML='<span>'+esc(t)+'</span> <svg class="ic" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  go.onclick=()=>{const k=todayDay();enter();if(k&&DAY[k])setDay(k)}}
ctaJour();setInterval(ctaJour,60e3);document.addEventListener("visibilitychange",()=>{if(!document.hidden)ctaJour()});
