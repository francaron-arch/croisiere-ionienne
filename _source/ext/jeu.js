//~ Grand quiz et brevet du mousse.
/* ---------- grand quiz de l'équipage (v1.28, barème de la 2.27, #410) ----------
   Des séries de questions rangées par familles (brevet.js, securite.js) et deux épreuves plus anciennes.
   Une question se réessaie jusqu'à la trouver : 10 points, moins 2 par mauvaise réponse. Rejouer est
   libre ; le meilleur passage de chaque série compte (dossier « quiz », voir core.js). Badge avec une
   mauvaise réponse au plus sur la série, étoile « sans faute » avec aucune. Le classement s'arrête au
   départ (departVoyage, core.js). Le podium se voit de tous ; place, erreurs et étoiles seulement sur son téléphone. */
const QMAP=Object.fromEntries(SERIES.flatMap(s=>s.quiz.map(q=>[s.id+"_"+q.id,q])));
/* seulement les fiches avec un prénom : une fiche vide n'a pas sa place sur le podium */
const quizIds=()=>DATA.crew.filter(m=>m.name).map(m=>m.id);
const quizOpen=()=>["prep","soon"].includes(PHASE());
const QSER=quizSeries(Object.keys(QMAP));
const quizDoc=()=>DATA.quiz.find(d=>d.id===ME)||{a:{},c:{},m:{}};
const quizMine=()=>quizVus(quizDoc());
/* tout ce qui compte à l'écran, passages d'après le départ compris */
const quizVu=s=>quizBest(quizDoc(),s.id,QSER[s.id],true);
const quizDay=()=>new Date(departVoyage()).toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric",timeZone:VOYAGE.fuseau});
const fmtPts=n=>n.toLocaleString("fr-FR")+" point"+(n>1?"s":"");
/* Un résultat n'est gardé que si l'on sait qui joue et ce qu'il a déjà fait : tant que l'équipage et
   le quiz n'ont pas été reçus une première fois (nouveau téléphone), rien n'est noté. Après le départ,
   il est gardé hors classement. */
const quizKnown=()=>!!(ST&&!UNDECL&&meCrew()&&GOT.crew&&GOT.quiz);
const quizCounts=()=>quizKnown()&&quizOpen();
/* Avant une série, tant que le classement est ouvert : il faut un prénom et ses résultats déjà reçus,
   pour ne pas jouer un passage qui ne serait pas gardé. Sans invitation, voyage non déclaré ou après
   le départ : on joue librement. */
function quizGate(id){if(!TK||VIS||UNDECL||!quizOpen()||quizCounts())return true;
  if(!ST||!GOT.crew||!GOT.quiz){toast("Il faut du réseau une première fois sur ce téléphone pour jouer au classement",5000);return false}
  /* la fiche qu'on vient de créer arrive un instant après */
  const go=n=>meCrew()||n>30?gameStart(id):setTimeout(()=>go(n+1),100);needMe(()=>go(0));return false}
/* Un double appui sur « Jouer », « Question suivante » ou « Voir le résultat » ne doit pas toucher
   ce qui vient d'apparaître dessous : rien n'est pris pendant 0,6 s. */
let qzHold=0;const quizHold=()=>{qzHold=performance.now()+600};
let qzTick=0;
/* Prépare la question affichée : pour une série, son chrono part. */
function quizShow(){clearInterval(qzTick);const g=SEC.game,it=g&&!g.fini&&g.items[g.i];if(!it||!it.key)return;
  if(it.t0==null)it.t0=now();
  if(g.libre||it.pick!=null)return;
  /* seul le chrono est redessiné ; il s'arrête de lui-même quand la question est trouvée ou quittée */
  qzTick=setInterval(()=>{if(SEC.game!==g||g.items[g.i]!==it||it.pick!=null){clearInterval(qzTick);return}const e=$("qzT");if(e)e.lastElementChild.textContent=quizChrono(g)},250)}
/* Temps du passage : les questions trouvées, plus celle qu'on cherche. La lecture des explications
   ne compte pas. */
const quizChrono=g=>{const it=g.items[g.i];return quizTemps(Math.round((g.ms+(it.pick==null?Math.max(0,now()-it.t0):0))/1000))};
/* Une réponse : fausse, elle est grisée et on cherche encore ; juste, la question est finie. Le premier
   choix d'une question jamais vue est gardé, pour « combien ont choisi » et les questions maudites. */
function quizPick(g,it,k){const choix=it.c[k];if(it.pick!=null||it.bad.includes(choix))return;
  if(!it.bad.length&&quizCounts()&&!(it.key in quizMine()))ST.set("quiz",ME,{c:{[it.key]:choix||100}},true);
  if(choix){it.bad.push(choix);g.err++;return}
  it.pick=0;g.ms+=Math.max(0,now()-it.t0);if(!it.bad.length)g.ok++}

function gameStart(id){if(rubOf(id)&&!quizGate(id))return;const g={id,i:0,msg:"",ok:0,err:0,ms:0,wf:WFAILS,libre:id==="maudites"};
  const item=key=>({key,q:QMAP[key],c:shuffled([0,1,2]),bad:[]});
  if(id==="maudites")g.items=quizHard(DATA.quiz,quizIds(),ME,5).map(item);
  else if(rubOf(id))g.items=shuffled(rubOf(id).quiz).map(q=>item(id+"_"+q.id));
  if(id==="ordre")g.items=SEC_ORDRES.map(o=>({o,c:shuffled(o.etapes.map((_,i)=>i)),fait:0}));
  if(id==="epeler"){const A=SEC_ALPHABET.split(" "),lettres=n=>spellOut(n,SEC_ALPHABET).filter(w=>A.includes(w));
    /* un nom sans lettre latine (grec…) ne s'épelle pas : on joue avec le nom d'origine */
    let nom=boatValues(DATA.boat,BOAT_CHAMPS).nom;if(!lettres(nom).length)nom=boatValues({},BOAT_CHAMPS).nom;
    g.items=lettres(nom).map(w=>({l:w[0],bon:w,c:shuffled([w,...shuffled(SEC_LEURRES[w[0]]).slice(0,2)])}));g.nom=nom}
  if(!g.items||!g.items.length)return;
  /* une série qui peut encore rapporter des points : la rejouer pour rien ne compte ni comme commencée ni comme finie */
  if(rubOf(id)&&quizCounts()&&quizTodo(rubOf(id))){g.compte=true;usage("quiz")}
  SEC.page="quiz";SEC.game=g;if(g.items[0].key)quizHold();quizShow();renderCrew();$("crewP").scrollTop=0}
/* Fin d'un passage de série : erreurs et temps, puis le passage est écrit s'il fait mieux (quizNouveau).
   Une série quittée en route n'écrit rien. */
function quizFin(g){const qk=QSER[g.id],n=g.items.length,t=quizSec(g.ms),r={n,e:g.err,t,pts:quizPtsPassage(n,g.err),garde:quizKnown(),ouvert:quizOpen()};
  if(r.garde){const d=quizDoc(),avant=quizBest(d,g.id,qk,!r.ouvert),cle=quizNouveau(d,g.id,qk,g.err,t,!r.ouvert);
    r.avant=avant.joue?avant:null;r.mieux=!avant.joue||r.pts>avant.pts||(r.pts===avant.pts&&t<avant.t);
    if(cle)ST.set("quiz",ME,{m:{[cle]:1}},true)}
  r.etoile=!g.err||r.garde&&quizVu(rubOf(g.id)).etoile;g.res=r}
/* Fin d'une partie : badge à une mauvaise réponse au plus. Les deux autres épreuves laissent
   réessayer chaque étape : les finir suffit. */
function gameNext(){const g=SEC.game;g.i++;g.msg="";
  /* aussi à la fin d'une épreuve : un double appui ne doit pas toucher « Rejouer » (#285) */
  if(rubOf(g.id)||g.libre||g.i>=g.items.length)quizHold();
  if(g.i>=g.items.length){g.fini=true;if(g.compte)usage("quiz_ok");if(rubOf(g.id))quizFin(g);g.badge=!g.libre&&(!rubOf(g.id)||g.err<=1);
    /* lu avant d'écrire le badge : rejouer une série gagnée ne le refête pas (#181) */
    if(g.badge){const avant=superBadges(CATEGORIES,myBadges().mine);g.deja=myBadges().mine.includes(g.id);winBadge(g.id);
      /* équipage pas encore reçu (téléphone neuf, #285) ou prénom pas choisi (#377) : le badge est peut-être déjà gagné
         ailleurs, on ne l'annonce pas. Il est gardé ici et suivra sur la fiche (syncBadges). */
      g.inconnu=!!TK&&!UNDECL&&!g.deja&&(!GOT.crew||!VIS&&!meCrew());
      /* décidé ici, une fois : recalculé à l'affichage, il changerait à la synchro (#236) */
      g.sup=g.deja||g.inconnu?null:superBadges(CATEGORIES,myBadges().mine).find((c,i)=>c.fini&&!avant[i].fini)||null}}
  quizShow()}
function gamePick(k){const g=SEC.game;if(!g||g.fini)return;const it=g.items[g.i];
  if(it.key){quizPick(g,it,k);renderCrew();const n=$("qzN")||document.querySelector("#crB .schoix.qz:not(:disabled)");if(n)n.focus({preventScroll:true});return}
  if(g.id==="epeler"){if(it.c[k]===it.bon)gameNext();else g.msg="Essaie encore."}
  else if(k===it.fait){it.fait++;g.msg="";if(it.fait===it.o.etapes.length)gameNext()}else g.msg="Pas encore : quelle étape vient avant ?";
  renderCrew()}
/* Les erreurs en pastilles, toujours avec le mot (#410). */
const qzErr=e=>'<span class="qerr" aria-hidden="true">'+"●".repeat(Math.min(e,5))+'</span> '+e+' erreur'+(e>1?'s':'');
/* Ce qu'on rejoue : pour l'étoile quand la série a été finie sans l'avoir. Quittée en route, elle
   repart de la première question : « Jouer ». */
const qzBouton=(b,gagne)=>b.etoile?"Rejouer":b.fini?"Rejouer pour l'étoile":gagne?"Rejouer":"Jouer";
/* Une série : les fiches à lire s'il y en a, son meilleur passage, puis le bouton qui lance les questions. */
function secRub(r,ok){const b=quizVu(r);
  return'<button class="btn s sm" data-rub="">← Les séries</button><h3>'+r.icone+' '+insec(esc(r.nom))+'</h3><p class="hint2">'+insec(esc(r.intro))+(r.relu===false?' <em>Questions pas encore relues par le skipper.</em>':'')+'</p>'+
  r.fiches.map(f=>'<details class="sfic" data-f="'+f.id+'"><summary>'+esc(f.t)+'</summary>'+(f.etapes?'<ol>'+sLi(f.etapes)+'</ol>':'')+'<p>'+insec(esc(f.x))+sSur(f.sur!==false)+'</p></details>').join("")+
  '<p class="note">'+r.quiz.length+' questions. '+QZ_OK+' points par question trouvée, −'+QZ_KO+' par mauvaise réponse, on réessaie jusqu\'à trouver. Badge avec une mauvaise réponse au plus, sans faute : une étoile. À points égaux, le plus rapide passe devant.</p>'+
  (b.joue?'<p class="qbest" id="qzBest">Ton meilleur : <b>'+fmtPts(b.pts)+'</b> en '+quizTemps(b.t)+(b.etoile?' · ★ sans faute':b.e?' · '+qzErr(b.e):'')+'</p>':'')+
  '<button class="btn" data-play="'+r.id+'">'+qzBouton(b,ok)+'</button>'}
const quizDone=s=>{const a=quizMine();return s.quiz.filter(q=>(s.id+"_"+q.id) in a).length};
/* points encore à prendre, toutes séries */
const quizReste=()=>quizAPrendre(quizDoc(),QSER);
/* Reste-t-il à y gagner ? Des points tant que le classement compte, sinon le badge. */
const quizTodo=s=>quizCounts()?quizBest(quizDoc(),s.id,QSER[s.id]).pts<QZ_OK*s.quiz.length:!myBadges().mine.includes(s.id);
const famOf=id=>QUIZ_FAMILLES.find(f=>f.series.includes(id));
/* Une épreuve n'a pas de questions : il reste à la jouer tant que son badge manque. */
const badgeTodo=id=>{const s=rubOf(id);return s?quizTodo(s):!myBadges().mine.includes(id)};
/* Catégorie ouverte d'office : la première où il reste à jouer, les épreuves en dernier. */
const famOpen=()=>{if(SEC.fam)return SEC.fam;const f=CATEGORIES.find(x=>x.badges.some(badgeTodo));return f?[f.id]:[]};
/* La prochaine série où il reste à gagner, en repartant du début après la dernière. */
const quizNext=id=>rubOf(nextOf(QUIZ_FAMILLES.flatMap(f=>f.series),id,x=>quizTodo(rubOf(x))));
/* Podium : les trois premières places, ex æquo compris. Les places suivantes ne sont montrées
   qu'à la personne concernée. */
/* un seul classement pour les Jeux (#585) : quiz et manœuvres additionnés */
const jeuxL=()=>jeuxBoard(DATA.quiz,DATA.manoeuvres,quizIds(),QSER);
const quizTop=()=>jeuxL().filter(x=>x.rank<=3);
/* le classement additionne deux dossiers : tant que l'un manque (hors ligne après une mise à jour), ni podium,
   ni place, ni partage, qui seraient faux */
function quizPodium(){if(VIS||!ST)return'';
  if(UNDECL)return'<p class="note">'+esc(UNDECL_MSG)+'</p>';
  if(!jeuxRecus(TK,GOT))return'<p class="note" id="podium">Classement en cours de réception.</p>';
  const top=quizTop(),on=quizOpen();
  return(top.length?'<ol class="qpod" id="podium">'+top.map(x=>'<li class="r'+x.rank+'"><i role="img" aria-label="Place '+x.rank+'">'+["🥇","🥈","🥉"][x.rank-1]+'</i><b>'+esc(mName(x.id))+'</b><span>'+fmtPts(x.pts)+'<small>⏱ '+quizTemps(x.t)+'</small></span></li>').join("")+'</ol>':on?'<p class="note" id="podium">Le podium est vide : la première place est à prendre.</p>':'')+
    quizMaPlace()+
    (top.length?'<button class="btn s sm" data-qshare>Envoyer le podium au groupe</button>':'')}
/* Ma place et ce qu'il reste à prendre : sur « Classement », et sous le résultat d'une série. */
function quizMaPlace(){if(VIS||!ST||UNDECL||!jeuxRecus(TK,GOT))return'';
  const L=jeuxL(),me=L.find(x=>x.id===ME),on=quizOpen();
  /* ce qu'il reste à prendre n'est annoncé qu'une fois ses résultats reçus (quizCounts) */
  const rest=quizCounts()&&mnKnown()?quizReste()+mvAPrendre(mnServeur()):null,done=myBadges().mine,ids=quizIds(),
    joues=ids.filter(id=>[...DATA.quiz,...DATA.manoeuvres].some(d=>d.id===id&&(Object.keys(quizVus(d)).length||Object.keys(d.m||{}).length))).length,
    lignes=meCrew()?quizPlace(L,ME,rest,BREVETS.filter(b=>!done.includes(b.id)).length,on,joues):[];
  /* sans point : d'abord comment entrer au classement, puis, s'il a tout raté, ce qu'il lui reste */
  const entree=me?'':!on?(meCrew()?'Tu n\'es pas au classement.':''):!meCrew()?'Choisis ton prénom pour entrer au classement. <button class="btn s sm" data-a="who">Choisir</button>':Object.keys(quizMine()).length?'Pas encore de points : finis une série ou une manœuvre.':'Joue une série ou une manœuvre pour entrer au classement.';
  return'<div class="qme" id="myRank">'+(entree?'<p>'+entree+'</p>':'')+lignes.map(t=>'<p>'+esc(t)+'</p>').join("")+
    (me?'<p class="hint2" id="qzOff"'+(navigator.onLine===false?'':' hidden')+'>Hors ligne : place calculée avec les derniers résultats reçus.</p>':'')+'</div>'}
async function quizShare(){const t='🏆 Les Jeux de l\'équipage\n'+quizTop().map(x=>x.rank+'. '+mName(x.id)+', '+fmtPts(x.pts)+' en '+quizTemps(x.t)).join('\n')+'\n'+(quizOpen()?'À toi de jouer dans l\'appli, onglet Jeux, jusqu\'au '+quizDay()+' !':'Classement final. Bravo !');
  try{if(navigator.share){await navigator.share({text:t});return}}catch(_){return}
  copy(t);toast("Message copié : colle-le dans le groupe")}
/* La mention « hors ligne » suit le réseau sans redessiner l'écran. */
["online","offline"].forEach(t=>addEventListener(t,()=>{const e=$("qzOff");if(e)e.hidden=navigator.onLine!==false}));
/* Les pages de l'onglet Jeux (#586). Une série ou une épreuve en cours, sa fiche et son résultat vivent dans
   « Le grand quiz ». */
function tJeu(){
  if(SEC.page==="man")return mnListe();
  if(SEC.page==="noeuds")return tNoeuds();
  if(SEC.page==="rang")return tRang();
  if(SEC.page==="badges")return tBadges();
  if(SEC.game&&!SEC.game.fini||!SEC.game&&rubOf(SEC.rub))return secJeu();
  return'<h2>Le grand quiz</h2>'+(SEC.game?secFin(SEC.game)+quizMaPlace():"")+quizQuand()+quizJouer()+secJeu()}
const quizQuand=()=>VIS||!ST||UNDECL?"":'<p class="hint2" id="qzWhen">'+(quizOpen()?'Le classement est ouvert jusqu\'au '+quizDay()+'.':'Classement final, arrêté au départ. Tu peux toujours jouer pour t\'entraîner.')+'</p>';
const tRang=()=>'<h2>Classement</h2>'+quizQuand()+quizPodium()+quizJouer();
const quizMesPoints=()=>{const x=jeuxL().find(y=>y.id===ME);return x?x.pts:0};
/* Ta prochaine série (#475) : la première, dans l'ordre des familles, où il reste à gagner. Tout joué : rien, les séries
   restent à rejouer dans la liste. */
function quizJouer(){const s=QUIZ_FAMILLES.flatMap(f=>f.series).map(rubOf).find(x=>x&&quizTodo(x));
  return s?'<div class="qproch"><small>Ta prochaine série</small><b>'+s.icone+' '+esc(s.nom)+'</b><span>'+s.quiz.length+' questions'+(quizCounts()?' · '+fmtPts(QZ_OK*s.quiz.length-quizBest(quizDoc(),s.id,QSER[s.id]).pts)+' à prendre':'')+'</span><button class="btn main qgo" data-play="'+s.id+'"><i class="rond" aria-hidden="true">▶</i>Jouer</button></div>':''}
/* Le badge en grand, avec son nom : le moment où on le gagne doit se voir (#181). */
function badgeGagne(g){const b=BREVETS.find(x=>x.id===g.id);
  return'<div class="bwin'+(g.res&&!g.res.e?' net':'')+'"><span class="med" aria-hidden="true">'+b.icone+'</span><b>'+(g.deja?'Badge déjà gagné':!g.inconnu?'Badge gagné':(rubOf(g.id)?'Série':'Épreuve')+' réussie')+' : '+esc(b.nom)+'</b>'+(g.sup?'<p class="bsup"><span class="med sup on" aria-hidden="true">'+g.sup.icone+'</span><b>Super badge gagné : '+esc(g.sup.nom)+'</b></p>':'')+'</div>'}
/* Résultat d'un passage de série : erreurs, calcul, temps, et ce qu'il change. */
function qzBilan(g){const r=g.res,a=r.avant;
  return'<p class="qbest">'+r.n+' sur '+r.n+' · '+(r.e?qzErr(r.e):'★ Sans faute !')+'</p><p>'+(r.e?quizPtsPassage(r.n,0)+' − '+QZ_KO*r.e+' = ':'')+'<b>'+fmtPts(r.pts)+'</b> en <b>'+quizTemps(r.t)+'</b>. '+
    (!r.garde?'Ce passage n\'est pas gardé.':WFAILS>g.wf?'Il n\'a pas été enregistré : il ne compte pas.':!r.ouvert?'Hors classement, arrêté au départ.':r.mieux?'Nouveau meilleur passage'+(a?' (avant : '+fmtPts(a.pts)+' en '+quizTemps(a.t)+')':'')+'.':'Ton meilleur reste '+fmtPts(a.pts)+' en '+quizTemps(a.t)+'.')+'</p>'}
/* Résultat d'une partie, en tête de l'accueil du jeu. */
function secFin(g){const n=g.items.length,serie=!!rubOf(g.id),nx=serie&&quizNext(g.id),sansEtoile=serie&&!g.res.etoile;
  const rejouer='<div class="pa"><button class="btn'+(sansEtoile?'':' s')+' sm" data-play="'+g.id+'">'+(sansEtoile?'Rejouer pour l\'étoile':'Rejouer')+'</button>'+(nx?'<button class="btn'+(sansEtoile?' s':'')+' sm" data-rub="'+nx.id+'">Série suivante : '+esc(nx.nom)+'</button>':'')+'</div>';
  /* une épreuve : son badge et « Rejouer », sans compte de réponses */
  return'<div class="note" id="qzEnd" role="status">'+(g.badge?badgeGagne(g):'')+(!serie&&!g.libre?rejouer:
    (serie?qzBilan(g):g.ok+' sur '+n+' trouvées du premier coup.')+
    (g.libre||g.badge?'':myBadges().mine.includes(g.id)?' Ton badge reste gagné.':' Une mauvaise réponse au plus pour le badge : tu peux rejouer tout de suite.')+rejouer)+'</div>'}
/* rond plein : gagné ; rond vide en pointillé : à gagner. L'état est aussi écrit, pour qui ne voit pas le rond. */
function carteBadge(b){const s=rubOf(b.id),gagne=myBadges().mine.includes(b.id),m=s&&ST&&!VIS?quizVu(s):null,net=!!(m&&m.etoile),
  lignes=badgeEtat(gagne,net,m&&m.e,!!s&&quizTodo(s),s&&ST?quizDone(s):0,s?s.quiz.length:0);
  return'<button class="sgame sbdg'+(gagne?" ok":"")+(net?" net":"")+'" '+(s?'data-rub':'data-play')+'="'+b.id+'"><span class="med" aria-hidden="true">'+(gagne?b.icone:'')+'</span><b>'+insec(esc(b.nom))+'</b><i>'+lignes.map((t,i)=>'<span>'+(i&&!net&&m&&m.e?'<span class="qerr" aria-hidden="true">'+"●".repeat(Math.min(m.e,5))+'</span> ':'')+t+'</span>').join("")+'</i></button>'}
/* ---------- « Mes badges » : tout sur une page ----------
   Deux sortes, deux formes : « Savoir » (carrés, quiz et épreuves) et « Manœuvres » (ronds avec leur avancement).
   « Les miens » ou « À bord » (combien d'équipiers ont chaque badge). Toucher un badge remplit la fiche du bas. */
const mbCle=f=>"man:"+f.nom;
/* ce que chaque équipier a, quiz et manœuvres mêlés */
const mbFiches=()=>members().map(m=>({id:m.id,badges:badgesDe(m).map(b=>b.id).concat(NDS.map(n=>n.id).filter(id=>brutsDe(m).includes(id)),mvFamilles(m.id===ME?mnDoc():DATA.manoeuvres.find(d=>d.id===m.id)||{m:{}}).filter(f=>f.fini).map(mbCle))}));
function tBadges(){const done=myBadges().mine,F=mvFamilles(mnDoc()),miens=earned(done).map(b=>b.id).concat(F.filter(f=>f.fini).map(mbCle),NDS.map(n=>n.id).filter(id=>done.includes(id))),
  cles=CATEGORIES.flatMap(c=>c.badges).concat(F.map(mbCle),NDS.map(n=>n.id)),total=cles.length,
  /* « À bord » seulement quand l'équipage est là ; nouveau téléphone : pas de « premier badge » à qui en a peut-être */
  equipe=!!TK&&!UNDECL&&members().length>0,sur=!TK||UNDECL||GOT.crew,bord=equipe&&SEC.mbv==="bord",
  par=badgesABord(cles,equipe?mbFiches():[]),n=k=>(par[k]||[]).length,
  sel=cles.includes(SEC.mbs)?SEC.mbs:bord?badgesRares(cles,par)[0]:cles.find(k=>!miens.includes(k))||cles[0],
  couverts=l=>l.filter(k=>n(k)).length,
  attrs=(k,nom)=>' type="button" data-mbk="'+esc(k)+'" aria-pressed="'+(k===sel)+'" aria-label="'+esc(nom+(bord?", "+n(k)+" à bord":miens.includes(k)?", gagné":", à gagner"))+'"',
  nb=k=>bord?'<em'+(n(k)<=2?' class="rare"':'')+'>'+n(k)+'</em>':'';
  const quiz=CATEGORIES.flatMap(c=>c.badges),etoiles=ST&&!VIS?quiz.filter(id=>rubOf(id)&&quizVu(rubOf(id)).etoile).length:0;
  const savoir=CATEGORIES.map(c=>{const fini=c.badges.every(id=>done.includes(id));
    return'<div class="mbr" data-cat="'+c.id+'"><u'+(!bord&&fini?' class="fini" title="Super badge gagné"':'')+'>'+esc(c.court||c.nom)+(!bord&&fini?' ✓':'')+'</u>'+c.badges.map(id=>{const b=BREVETS.find(x=>x.id===id),a=bord?n(id):done.includes(id);
      return'<button class="mbt'+(a?" ok":"")+'"'+attrs(id,b.nom)+'><span aria-hidden="true">'+b.icone+'</span>'+nb(id)+'</button>'}).join("")+'</div>'}).join("");
  const manoeuvres=F.map(f=>{const k=mbCle(f),p=bord?(members().length?n(k)/members().length:0):f.n/f.total;
    return'<button class="mbo'+((bord?n(k):f.fini)?" ok":"")+'"'+attrs(k,f.nom)+'><i style="--p:'+Math.round(p*100)+'"><span aria-hidden="true">'+mnIco[f.nom]+'</span>'+nb(k)+'</i>'+esc(mnCourt[f.nom]||f.nom)+(bord?'':'<small>'+f.n+'/'+f.total+'</small>')+'</button>'}).join("");
  const noeuds=NDS.map(x=>'<button class="mbo'+((bord?n(x.id):done.includes(x.id))?" ok":"")+'"'+attrs(x.id,x.nom)+'><i style="--p:'+(bord?Math.round(n(x.id)/members().length*100):done.includes(x.id)?100:0)+'"><span aria-hidden="true">'+x.icone+'</span>'+nb(x.id)+'</i>'+esc(x.nom.replace("Nœud de ","").replace("Nœud en ","").replace(/^./,c=>c.toUpperCase()))+'</button>').join(""),
    nds=NDS.map(x=>x.id);
  return'<div class="mbp"><h2 id="mesBadges">'+(bord?'À bord : '+couverts(cles)+' sur '+total:miens.length?'Mes badges : '+miens.length+' sur '+total:sur?'Gagne ton premier badge':'Mes badges')+'</h2>'+
    (!bord&&miens.length===total?'<p class="sbrevet">Mousse paré !</p>':'')+
    (equipe?'<div class="mbsw">'+[["moi","Les miens"],["bord","À bord"]].map(([v,t])=>'<button type="button" data-mbvue="'+v+'" aria-pressed="'+((v==="bord")===bord)+'">'+t+'</button>').join("")+'</div>':'')+
    '<h3>🧠 Savoir <small>'+(bord?couverts(quiz)+' sur '+quiz.length+' couverts':quiz.filter(id=>done.includes(id)).length+' sur '+quiz.length+(etoiles?' · '+etoiles+' ★':''))+'</small></h3><div class="mbs">'+savoir+'</div>'+
    '<h3>⚓ Manœuvres <small>'+(bord?couverts(F.map(mbCle))+' sur '+F.length+' couverts':F.filter(f=>f.fini).length+' sur '+F.length)+'</small></h3><div class="mbm">'+manoeuvres+'</div>'+
    '<h3>🪢 Nœuds <small>'+(bord?couverts(nds)+' sur '+nds.length+' couverts':nds.filter(id=>done.includes(id)).length+' sur '+nds.length)+'</small></h3><div class="mbm">'+noeuds+'</div>'+
    mbFiche(sel,{bord,par,cles,F,done,miens})+'</div>'}
/* la fiche du badge touché : ce qu'il est, où j'en suis, qui d'autre l'a */
function mbFiche(k,o){const f=o.F.find(x=>mbCle(x)===k),nd=NDS.find(x=>x.id===k),b=f?{nom:f.nom,icone:mnIco[f.nom]}:nd||BREVETS.find(x=>x.id===k),s=f||nd?null:rubOf(k),m=s&&ST&&!VIS?quizVu(s):null,
  qui=o.par[k]||[],nom=id=>esc(mName(id)),autres=qui.filter(id=>id!==ME),N=members().length,
  /* trois noms au plus : la fiche et son bouton doivent tenir au-dessus de la barre du bas */
  liste=l=>l.length>4?l.slice(0,3).join(", ")+" et "+(l.length-3)+" autres":l.join(", ");
  if(o.bord){const rares=badgesRares(o.cles,o.par),autre=rares.includes(k)&&rares.find(x=>x!==k),
      titre=x=>{const g=o.F.find(y=>mbCle(y)===x);return g?g.nom:(NDS.find(y=>y.id===x)||BREVETS.find(y=>y.id===x)).nom};
    return'<div class="mbf" role="status"><b>'+b.icone+' '+esc(b.nom)+' · '+qui.length+' sur '+N+'</b><p>'+(!qui.length?'Personne à bord pour l\'instant.':!autres.length?'Il n\'y a que toi à bord : explique aux autres.':'<s>'+liste(qui.map(id=>id===ME?"toi":nom(id)))+'</s>')+'</p>'+(autre&&qui.length<=2?'<p>Aussi rare : '+esc(titre(autre))+'.</p>':'')+'</div>'}
  const gagne=o.miens.includes(k),c=f||nd?null:superBadges(CATEGORIES,o.done).find(x=>x.badges.includes(k)),
    etat=f?(gagne?"gagné":f.n+" sur "+f.total+" en catamaran"):badgeEtat(gagne,!!(m&&m.etoile),m&&m.e,!!s&&quizTodo(s),s&&ST?quizDone(s):0,s?s.quiz.length:0).join(" · ");
  return'<div class="mbf" role="status"><button type="button" class="btn s sm" '+(f?'data-manvoir>Voir':nd?'data-novu="'+nd.noeud+'">Voir':s?'data-rub="'+k+'">Voir la série':'data-play="'+k+'">'+(gagne?'Rejouer':'Jouer'))+'</button><b>'+b.icone+' '+esc(b.nom)+'</b><p><s>'+etat+'</s>'+(!gagne&&!f?'. '+(nd?'Pour le badge : finis-le « De mémoire », avec une erreur au plus.':s?'Pour le badge : une mauvaise réponse au plus.':'Pour le badge : finis l\'épreuve.'):'')+'</p>'+
    (m&&m.joue?'<p>Ton meilleur : <s>'+fmtPts(m.pts)+' en '+quizTemps(m.t)+'</s></p>':'')+
    (c?'<p>'+(c.fini?'Super badge gagné : ':'Super badge ')+esc(c.nom)+(c.fini?'':' : '+c.n+' sur '+c.total)+'</p>':'')+
    (N?'<p>'+(autres.length?'Aussi à bord : <s>'+liste(autres.map(nom))+'</s>':'Personne d\'autre à bord pour l\'instant.')+'</p>':'')+'</div>'}
/* « retour » depuis une série ou sa fiche : la liste du grand quiz */
const jeuDedans=()=>CT==="jeu"&&SEC.page==="quiz"&&!!(SEC.game?!SEC.game.fini:rubOf(SEC.rub)); /* série finie : on est revenu à la liste */
function jeuRecule(){SEC.game=null;SEC.rub="";renderCrew();$("crewP").scrollTop=0;syncHist()}
function secJeu(){const g=SEC.game,done=myBadges().mine;
  if(!g&&rubOf(SEC.rub))return secRub(rubOf(SEC.rub),done.includes(SEC.rub));
  /* une fois qu'on sait qui joue et ce qu'il a répondu, la famille ouverte d'office ne change plus toute seule */
  if(!SEC.fam&&(quizCounts()||!TK||UNDECL||!quizOpen()))SEC.fam=famOpen();
  if(!g||g.fini){const sup=superBadges(CATEGORIES,done),dur=VIS?[]:quizHard(DATA.quiz,quizIds(),ME,5),series=QUIZ_FAMILLES.flatMap(f=>f.series),
      jouees=ST&&!VIS?series.filter(id=>quizVu(rubOf(id)).joue).length:0;
    /* une ligne par catégorie : son super badge, ses séries, et ce qu'il y reste à jouer */
    return(ST&&!VIS?'<div class="qav"><b>'+jouees+' série'+(jouees>1?'s':'')+' sur '+series.length+' jouée'+(jouees>1?'s':'')+'</b><progress max="'+series.length+'" value="'+jouees+'" aria-label="Séries jouées"></progress></div>':'')+
    sup.map(c=>{const r=c.badges.filter(badgeTodo).length,quiz=!!rubOf(c.badges[0]);
      return'<details class="qfam" data-fam="'+c.id+'"'+(famOpen().includes(c.id)?' open':'')+'><summary><span class="med sup'+(c.fini?' on':'')+'" aria-hidden="true">'+c.icone+'</span><span class="cat"><b>'+esc(c.nom)+'</b><span>'+(c.fini?'<em>Super badge gagné</em> · ':'')+c.n+' sur '+c.total+' badge'+(c.total>1?'s':'')+'</span><i>'+(r?r+" sur "+c.total+" à jouer":quiz?"✓ tout joué":"✓ tout gagné")+'</i></span></summary>'+c.badges.map(id=>carteBadge(BREVETS.find(b=>b.id===id))).join("")+'</details>'}).join("")+
    (dur.length?'<h3>Nos questions maudites</h3><button class="sgame" data-play="maudites"><span>😈</span><b>Celles que l\'équipage rate le plus</b><i>sans points</i></button>':'')}
  const it=g.items[g.i],head='<button class="btn s sm" data-quit>← Les séries</button><p class="hint2">'+(g.i+1)+' sur '+g.items.length+(it.key?'':' · Exercice : seule la réussite est notée.')+'</p>';
  if(it.key)return head+quizView(g,it);
  const ch=(txt,k,off)=>'<button class="schoix" data-k="'+k+'"'+(off?' disabled':'')+'>'+esc(txt)+'</button>';
  let h="";
  if(g.id==="epeler")h='<h3>Épelle « '+esc(g.nom)+' » : la lettre <span class="slettre">'+it.l+'</span></h3>'+it.c.map((x,k)=>ch(x,k)).join("");
  else h='<h3>'+esc(it.o.titre)+' : touche les étapes dans l\'ordre</h3>'+it.c.map(k=>ch((k<it.fait?(k+1)+". ":"")+it.o.etapes[k],k,k<it.fait)).join("");
  return head+h+(g.msg?'<p class="note" role="status">'+esc(g.msg)+'</p>':'')}
/* Une question. Tant qu'elle n'est pas trouvée : seules les réponses ratées sont marquées, rien sur
   les choix des autres. Trouvée : les points, pourquoi, et combien d'équipiers ont choisi chaque
   réponse en premier (jamais qui). */
function quizView(g,it){const txt=[it.q.bon,it.q.faux1,it.q.faux2],fini=it.pick!=null,v=fini&&ST?quizVotes(DATA.quiz,quizIds(),it.key):null,tot=v?v[0]+v[1]+v[2]:0;
  let h='<h3>'+insec(esc(it.q.q))+'</h3>';
  if(!g.libre)h+='<div class="qclk" id="qzT">⏱ <span>'+quizChrono(g)+'</span></div>';
  h+=it.c.map((x,k)=>{const rate=it.bad.includes(x),bon=fini&&x===0;
    return'<button class="schoix qz f'+k+(bon?' bon':rate?' non':'')+'" data-k="'+k+'"'+(fini||rate?' disabled':'')+'><i aria-hidden="true">'+(bon?"✓":rate?"✗":["▲","●","■"][k])+'</i><b>'+insec(esc(txt[x]))+'</b>'+(tot?'<span>'+v[x]+' sur '+tot+'</span>':'')+'</button>'}).join("");
  if(fini)h+='<p class="note" role="status"><b>'+(it.bad.length?'Trouvé !':'Bien vu !')+(g.libre?'':' +'+fmtPts(QZ_OK-QZ_KO*it.bad.length))+'</b><br>'+insec(esc(it.q.pourquoi))+'</p><button class="btn" id="qzN" data-next>'+(g.i+1<g.items.length?'Question suivante':'Voir le résultat')+'</button>';
  else if(it.bad.length)h+='<p class="note" role="status"><b>Raté'+(g.libre?'':', −'+QZ_KO)+'. Essaie encore.</b></p>';
  return h}
const SEC_TABS=[{id:"reflex",nom:"Réflexes"},{id:"regles",nom:"Règles"},{id:"vhf",nom:"VHF"},{id:"bateau",nom:"Notre bateau"}];
/* sync : appel venu de la synchro ; on ne redessine pas sous le doigt. Un champ modifié dans la fiche du bateau garde ce
   qu'on y a tapé, les autres prennent ce qui vient d'arriver : enregistrer ne l'écrase donc pas (#248). */
function renderSec(sync){const P=$("secP");if(!P)return;
  const f0=$("boatF"),tape=f0?[...f0.elements].filter(x=>x.name&&fieldDirty(x)).map(x=>[x.name,x.value]):[];
  if(sync&&SEC.tab==="bateau"&&P.contains(document.activeElement)){boatRecu(f0);return}
  const open=[...P.querySelectorAll("details[open]")].map(d=>d.dataset.f||d.dataset.m);
  if(VIS&&SEC.tab==="bateau")SEC.tab="reflex";
  P.innerHTML='<h2>Sécurité à bord</h2><div class="stabs">'+SEC_TABS.filter(t=>!(VIS&&t.id==="bateau")).map(t=>'<button data-sec="'+t.id+'" aria-pressed="'+(t.id===SEC.tab)+'">'+t.nom+'</button>').join("")+'</div>'+
    ({reflex:secReflex,regles:secRegles,vhf:secVhf,bateau:secBateau})[SEC.tab]();
  if($("boatF"))tape.forEach(([n,v])=>{$("boatF").elements[n].value=v});
  open.forEach(id=>{const d=P.querySelector('[data-f="'+id+'"],[data-m="'+id+'"]');if(d)d.open=true})}
/* un champ de la fiche a le doigt : le formulaire reste en place, seuls les champs pas touchés sont remis à jour */
function boatRecu(f){if(!f)return;const v=boatValues(DATA.boat,BOAT_CHAMPS);
  BOAT_CHAMPS.forEach(c=>{const x=f.elements[c.id];if(!x)return;if(!fieldDirty(x))x.value=v[c.id];x.defaultValue=v[c.id]})}
$("secP").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.sec){SEC.tab=d.sec;renderSec()}});
/* Une famille ouverte ou fermée le reste quand l'écran se redessine. Le clic arrive avant que le
   navigateur bascule le volet, d'où l'état inversé. Un double appui sur « Voir le résultat » est ignoré. */
$("crB").addEventListener("click",e=>{const s=e.target.closest("details.qfam>summary");if(!s)return;
  if(performance.now()<qzHold){e.preventDefault();return}
  const d=s.parentElement;
  /* les volets des manœuvres ont leur propre liste d'ouverts */
  if("mnfam" in d.dataset){const l=[...$("crB").querySelectorAll("details[data-mnfam][open]")].map(x=>x.dataset.mnfam),n=d.dataset.mnfam;SEC.mnf=d.open?l.filter(x=>x!==n):[...l,n];return}
  const id=d.dataset.fam,o=famOpen();SEC.fam=d.open?o.filter(x=>x!==id):[...o,id]});
$("crB").addEventListener("click",e=>{const b=e.target.closest("button");if(!b||(performance.now()<qzHold&&!("quit" in b.dataset)))return;const d=b.dataset;
  if("rub" in d)SEC.page="quiz";
  if("rub" in d){if(d.rub)SEC.fam=[...new Set([...famOpen(),famOf(d.rub).id])];SEC.rub=d.rub;SEC.game=null;renderCrew();$("crewP").scrollTop=0}
  /* « Rejouer » : un double appui ne doit pas toucher l'épreuve relancée (#285) */
  else if(d.play){const encore=b.closest("#qzEnd");gameStart(d.play);if(encore)quizHold()}
  else if("next" in d){const g=SEC.game;if(g&&!g.fini&&g.items[g.i].pick!=null){gameNext();renderCrew();$("crewP").scrollTop=0}}
  else if(d.mbk){SEC.mbs=d.mbk;renderCrew();
    /* dix ronds : sur un petit téléphone, la fiche passe sous la barre du bas ; sans ça, toucher un badge ne montrait rien */
    const f=$("crB").querySelector(".mbf");if(f)f.scrollIntoView({block:"nearest"})}
  else if(d.mbvue){SEC.mbv=d.mbvue;SEC.mbs="";renderCrew()}
  else if("qshare" in d)quizShare();
  else if("quit" in d){SEC.game=null;SEC.rub="";renderCrew()}
  else if("k" in d)gamePick(+d.k)});
$("secP").addEventListener("submit",e=>{e.preventDefault();if(e.target.id!=="boatF"||!ISSK||!ST)return;
  const fd=new FormData(e.target),o={};BOAT_CHAMPS.forEach(c=>o[c.id]=String(fd.get(c.id)||"").trim().slice(0,120));
  const bad=o.mmsi&&!/^\d{9}$/.test(o.mmsi.replace(/[\s.]/g,""));if(bad){toast("Le MMSI doit avoir 9 chiffres",5000);return}
  /* enregistré : ce qui est à l'écran devient la valeur de départ, sinon le fermer demanderait (#158) */
  [...e.target.elements].forEach(x=>{if(x.name)x.defaultValue=x.value});
  ST.set("boat","fiche",o);DATA.boat=cleanBoat([{id:"fiche",...o}],BOAT_CHAMPS);applyBoatName(true);toast("Fiche du bateau enregistrée")});

