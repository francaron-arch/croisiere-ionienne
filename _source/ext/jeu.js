//~ Grand quiz et brevet du mousse.
/* ---------- grand quiz de l'équipage (v1.28) ----------
   Des séries de questions rangées par familles (brevet.js, securite.js) et deux épreuves plus anciennes. Un badge par
   série : une erreur au plus, sans limite de temps ni d'essais. Les points ne comptent qu'au
   premier essai (dossier « quiz », voir core.js) ; le classement s'arrête au départ (DEP).
   Le podium se voit de tous ; sa propre place ne s'affiche que sur son téléphone. */
const QMAP=Object.fromEntries(SERIES.flatMap(s=>s.quiz.map(q=>[s.id+"_"+q.id,q])));
/* seulement les fiches avec un prénom : une fiche vide n'a pas sa place sur le podium */
const quizIds=()=>DATA.crew.filter(m=>m.name).map(m=>m.id);
const quizOpen=()=>["prep","soon"].includes(PHASE());
const quizMine=()=>(DATA.quiz.find(d=>d.id===ME)||{a:{}}).a;
const quizDay=()=>new Date(DEP).toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric"});
const fmtPts=n=>n.toLocaleString("fr-FR")+" point"+(n>1?"s":"");
/* Les réponses ne comptent que si l'on sait qui joue et ce qu'il a déjà répondu : tant que
   l'équipage et le quiz n'ont pas été reçus une première fois (nouveau téléphone), rien n'est
   noté, pour ne pas écraser un vrai premier essai. */
const quizCounts=()=>!!(ST&&!UNDECL&&meCrew()&&GOT.crew&&GOT.quiz&&quizOpen());
/* Heure d'affichage de chaque question, gardée sur le téléphone par personne : quitter puis
   revenir ne relance pas le chrono. */
const qtKey=()=>"ion27:qt:"+TK;
const qtGet=()=>{try{return okVotes(JSON.parse(LS.get(qtKey())))}catch(_){return{}}};
function qtStart(key){const t=qtGet(),k=ME+" "+key;if(typeof t[k]!=="number"){t[k]=now();LS.set(qtKey(),JSON.stringify(t))}return t[k]}
function qtDone(key){const t=qtGet();delete t[ME+" "+key];LS.set(qtKey(),JSON.stringify(t))}
/* Avant une série qui peut rapporter des points : il faut un prénom et les réponses déjà données.
   Sinon on verrait les bonnes réponses sans que l'essai compte, puis on rejouerait pour les points.
   Sans invitation, voyage non déclaré ou après le départ : on joue librement, sans points. */
function quizGate(id){if(!TK||VIS||UNDECL||!quizOpen()||quizCounts())return true;
  if(!ST||!GOT.crew||!GOT.quiz){toast("Il faut du réseau une première fois sur ce téléphone pour jouer au classement",5000);return false}
  /* la fiche qu'on vient de créer arrive un instant après */
  const go=n=>meCrew()||n>30?gameStart(id):setTimeout(()=>go(n+1),100);needMe(()=>go(0));return false}
/* Un double appui sur « Jouer », « Question suivante » ou « Voir le résultat » ne doit pas toucher
   ce qui vient d'apparaître dessous : rien n'est pris pendant 0,6 s. */
let qzHold=0;const quizHold=()=>{qzHold=performance.now()+600};
let qzTick=0;
/* Prépare la question affichée : compte-t-elle ? Si oui, le chrono part. */
function quizShow(){clearInterval(qzTick);const g=SEC.game,it=g&&!g.fini&&g.items[g.i];if(!it||!it.key)return;
  it.live=!g.libre&&quizCounts()&&!(it.key in quizMine());if(!it.live)return;
  it.me=ME;it.t0=qtStart(it.key);
  /* seul le chrono est redessiné ; il s'arrête de lui-même quand on quitte la question */
  qzTick=setInterval(()=>{const e=$("qzT");if(!e||!$("crewP").classList.contains("on")||SEC.game!==g||g.items[g.i]!==it||it.pick!=null){clearInterval(qzTick);return}quizClock(e,it)},250)}
const quizLeft=it=>Math.min(QZ_MS,Math.max(0,QZ_MS-(now()-it.t0)));
function quizClock(e,it){const l=quizLeft(it);e.firstElementChild.style.width=(l/QZ_MS*100)+"%";e.lastElementChild.textContent=l?Math.ceil(l/1000)+" s":"Temps écoulé : réponds quand même, 100 points à prendre"}
function quizPick(g,it,k){if(it.pick!=null)return;it.pick=it.c[k];const good=it.pick===0;if(good)g.ok++;
  if(it.live&&it.me===ME&&quizCounts()&&!(it.key in quizMine())){it.pts=good?quizPts(now()-it.t0):0;g.pts+=it.pts;qtDone(it.key);
    ST.set("quiz",ME,{a:{[it.key]:good?it.pts:it.pick}},true)}
  else it.live=false}

function gameStart(id){if(rubOf(id)&&!quizGate(id))return;const g={id,i:0,msg:"",ok:0,pts:0,wf:WFAILS,libre:id==="maudites"};
  const item=key=>({key,q:QMAP[key],c:shuffled([0,1,2])});
  if(id==="maudites")g.items=quizHard(DATA.quiz,quizIds(),ME,5).map(item);
  else if(rubOf(id))g.items=shuffled(rubOf(id).quiz).map(q=>item(id+"_"+q.id));
  if(id==="ordre")g.items=SEC_ORDRES.map(o=>({o,c:shuffled(o.etapes.map((_,i)=>i)),fait:0}));
  if(id==="epeler"){const A=SEC_ALPHABET.split(" "),lettres=n=>spellOut(n,SEC_ALPHABET).filter(w=>A.includes(w));
    /* un nom sans lettre latine (grec…) ne s'épelle pas : on joue avec le nom d'origine */
    let nom=boatValues(DATA.boat,BOAT_CHAMPS).nom;if(!lettres(nom).length)nom=boatValues({},BOAT_CHAMPS).nom;
    g.items=lettres(nom).map(w=>({l:w[0],bon:w,c:shuffled([w,...shuffled(SEC_LEURRES[w[0]]).slice(0,2)])}));g.nom=nom}
  if(!g.items||!g.items.length)return;
  /* une série qui peut encore rapporter des points : rejouer ne compte ni comme commencée ni comme finie */
  if(rubOf(id)&&quizCounts()&&quizDone(rubOf(id))<rubOf(id).quiz.length){g.compte=true;usage("quiz")}
  SEC.game=g;if(g.items[0].key)quizHold();quizShow();renderCrew();$("crewP").scrollTop=0}
/* Fin d'une série de questions : badge à une erreur au plus. Les deux autres épreuves laissent
   réessayer chaque étape : les finir suffit. */
function gameNext(){const g=SEC.game;g.i++;g.msg="";
  /* aussi à la fin d'une épreuve : un double appui ne doit pas toucher « Rejouer » (#285) */
  if(rubOf(g.id)||g.libre||g.i>=g.items.length)quizHold();
  if(g.i>=g.items.length){g.fini=true;if(g.compte)usage("quiz_ok");g.badge=!g.libre&&(!rubOf(g.id)||g.ok>=g.items.length-1);
    /* lu avant d'écrire le badge : rejouer une série gagnée ne le refête pas (#181) */
    if(g.badge){const avant=superBadges(CATEGORIES,myBadges().mine);g.deja=myBadges().mine.includes(g.id);winBadge(g.id);
      /* équipage pas encore reçu (téléphone neuf) : le badge est peut-être déjà gagné ailleurs, on ne l'annonce pas (#285) */
      g.inconnu=!!TK&&!UNDECL&&!GOT.crew&&!g.deja;
      /* décidé ici, une fois : recalculé à l'affichage, il changerait à la synchro (#236) */
      g.sup=g.deja||g.inconnu?null:superBadges(CATEGORIES,myBadges().mine).find((c,i)=>c.fini&&!avant[i].fini)||null}}
  quizShow()}
function gamePick(k){const g=SEC.game;if(!g||g.fini)return;const it=g.items[g.i];
  if(it.key){quizPick(g,it,k);renderCrew();const n=$("qzN");if(n)n.focus({preventScroll:true});return}
  if(g.id==="epeler"){if(it.c[k]===it.bon)gameNext();else g.msg="Essaie encore."}
  else if(k===it.fait){it.fait++;g.msg="";if(it.fait===it.o.etapes.length)gameNext()}else g.msg="Pas encore : quelle étape vient avant ?";
  renderCrew()}
/* Une série : les fiches à lire s'il y en a, puis le bouton qui lance les questions. */
function secRub(r,ok){const n=quizDone(r),st=quizCounts()&&n<r.quiz.length;
  return'<button class="btn s sm" data-rub="">← Les séries</button><h3>'+r.icone+' '+esc(r.nom)+'</h3><p class="hint2">'+esc(r.intro)+(r.relu===false?' <em>Questions pas encore relues par le skipper.</em>':'')+'</p>'+
  r.fiches.map(f=>'<details class="sfic" data-f="'+f.id+'"><summary>'+esc(f.t)+'</summary>'+(f.etapes?'<ol>'+sLi(f.etapes)+'</ol>':'')+'<p>'+esc(f.x)+sSur(f.sur!==false)+'</p></details>').join("")+
  '<p class="note">'+r.quiz.length+' questions. Badge avec une erreur au plus, à refaire autant que tu veux.'+(st?' Les points comptent au premier essai : '+QZ_MS/1000+' secondes par question, plus tu es rapide, plus tu en gagnes.':'')+'</p>'+
  '<button class="btn" data-play="'+r.id+'">'+(ok||n===r.quiz.length?'Rejouer':'Jouer')+'</button>'}
const quizDone=s=>{const a=quizMine();return s.quiz.filter(q=>(s.id+"_"+q.id) in a).length};
/* questions encore sans réponse, toutes séries */
const quizReste=()=>SERIES.reduce((n,s)=>n+s.quiz.length-quizDone(s),0);
/* Reste-t-il à y gagner ? Des points si ses réponses comptent, sinon le badge. */
const quizTodo=s=>quizCounts()?quizDone(s)<s.quiz.length:!myBadges().mine.includes(s.id);
const famOf=id=>QUIZ_FAMILLES.find(f=>f.series.includes(id));
/* Une épreuve n'a pas de questions : il reste à la jouer tant que son badge manque. */
const badgeTodo=id=>{const s=rubOf(id);return s?quizTodo(s):!myBadges().mine.includes(id)};
/* Catégorie ouverte d'office : la première où il reste à jouer, les épreuves en dernier. */
const famOpen=()=>{if(SEC.fam)return SEC.fam;const f=CATEGORIES.find(x=>x.badges.some(badgeTodo));return f?[f.id]:[]};
/* La prochaine série où il reste à gagner, en repartant du début après la dernière. */
const quizNext=id=>rubOf(nextOf(QUIZ_FAMILLES.flatMap(f=>f.series),id,x=>quizTodo(rubOf(x))));
/* Podium : les trois premières places, ex æquo compris. Les places suivantes ne sont montrées
   qu'à la personne concernée. */
const quizTop=()=>quizBoard(DATA.quiz,quizIds()).filter(x=>x.rank<=3);
function quizPodium(){if(VIS||!ST)return'';
  if(UNDECL)return'<p class="note">'+esc(UNDECL_MSG)+'</p>';
  const L=quizBoard(DATA.quiz,quizIds()),top=quizTop(),me=L.find(x=>x.id===ME),on=quizOpen();
  /* ce qu'il reste à jouer n'est annoncé qu'une fois ses réponses reçues (quizCounts) */
  const rest=quizCounts()?quizReste():null,done=myBadges().mine,
    /* ce qui reste à prendre (une question déjà ouverte a son chrono entamé) et qui a joué, même sans marquer */
    t=qtGet(),debuts={};for(const k in t)if(k.startsWith(ME+" "))debuts[k.slice(ME.length+1)]=t[k];
  const max=quizMaxi(Object.keys(QMAP),quizMine(),debuts,now()),ids=quizIds(),
    joues=DATA.quiz.filter(d=>ids.includes(d.id)&&Object.keys(d.a).length).length,
    lignes=meCrew()?quizPlace(L,ME,rest,BREVETS.filter(b=>!done.includes(b.id)).length,on,max,joues):[];
  /* sans point : d'abord comment entrer au classement, puis, s'il a tout raté, ce qu'il lui reste */
  const entree=me?'':!on?(meCrew()&&(!TK||GOT.crew&&GOT.quiz)?'Tu n\'es pas au classement.':''):!meCrew()?'Choisis ton prénom pour entrer au classement. <button class="btn s sm" data-a="who">Choisir</button>':rest===0?'Tu n\'es pas au classement : aucun point marqué.':Object.keys(quizMine()).length?'Pas encore de points : une bonne réponse suffit.':'Joue une série pour entrer au classement.';
  return'<p class="hint2" id="qzWhen">'+(on?'Le classement est ouvert jusqu\'au '+quizDay()+'.':'Classement final, arrêté au départ. Tu peux toujours jouer pour t\'entraîner.')+'</p>'+
    (top.length?'<ol class="qpod" id="podium">'+top.map(x=>'<li class="r'+x.rank+'"><i role="img" aria-label="Place '+x.rank+'">'+["🥇","🥈","🥉"][x.rank-1]+'</i><b>'+esc(mName(x.id))+'</b><span>'+fmtPts(x.pts)+'</span></li>').join("")+'</ol>':on?'<p class="note" id="podium">Le podium est vide : la première place est à prendre.</p>':'')+
    '<div class="qme" id="myRank">'+(entree?'<p>'+entree+'</p>':'')+lignes.map(t=>'<p>'+esc(t)+'</p>').join("")+
      (me?'<p class="hint2" id="qzOff"'+(navigator.onLine===false?'':' hidden')+'>Hors ligne : place calculée avec les derniers résultats reçus.</p>':'')+'</div>'+
    (top.length?'<button class="btn s sm" data-qshare>Envoyer le podium au groupe</button>':'')}
async function quizShare(){const t='🏆 Le grand quiz de l\'équipage\n'+quizTop().map(x=>x.rank+'. '+mName(x.id)+', '+fmtPts(x.pts)).join('\n')+'\n'+(quizOpen()?'À toi de jouer dans l\'appli, onglet Jeu, jusqu\'au '+quizDay()+' !':'Classement final. Bravo !');
  try{if(navigator.share){await navigator.share({text:t});return}}catch(_){return}
  copy(t);toast("Message copié : colle-le dans le groupe")}
/* La mention « hors ligne » suit le réseau sans redessiner l'écran. */
["online","offline"].forEach(t=>addEventListener(t,()=>{const e=$("qzOff");if(e)e.hidden=navigator.onLine!==false}));
/* Accueil du jeu : podium, ma place, séries, épreuves. */
function tJeu(){if(SEC.game&&!SEC.game.fini||!SEC.game&&rubOf(SEC.rub))return secJeu();
  return'<h2>Le grand quiz</h2>'+(SEC.game?secFin(SEC.game):'')+quizPodium()+secJeu()}
/* Le badge en grand, avec son nom : le moment où on le gagne doit se voir (#181). */
function badgeGagne(g){const b=BREVETS.find(x=>x.id===g.id);
  return'<div class="bwin"><span class="med" aria-hidden="true">'+b.icone+'</span><b>'+(g.deja?'Badge déjà gagné':!g.inconnu?'Badge gagné':(rubOf(g.id)?'Série':'Épreuve')+' réussie')+' : '+esc(b.nom)+'</b>'+(g.sup?'<p class="bsup"><span class="med sup on" aria-hidden="true">'+g.sup.icone+'</span><b>Super badge gagné : '+esc(g.sup.nom)+'</b></p>':'')+'</div>'}
/* Résultat d'une partie, en tête de l'accueil du jeu. */
function secFin(g){const n=g.items.length,nx=rubOf(g.id)&&quizNext(g.id),
    rejouer='<div class="pa"><button class="btn s sm" data-play="'+g.id+'">Rejouer</button>'+(nx?'<button class="btn sm" data-rub="'+nx.id+'">Série suivante : '+esc(nx.nom)+'</button>':'')+'</div>';
  return'<div class="note" id="qzEnd" role="status">'+(g.badge?badgeGagne(g):'')+(!rubOf(g.id)&&!g.libre?rejouer:g.ok+' bonne'+(g.ok>1?'s':'')+' réponse'+(g.ok>1?'s':'')+' sur '+n+'.'+(WFAILS>g.wf?' Des réponses n\'ont pas été enregistrées : elles ne comptent pas.':g.pts?' +'+fmtPts(g.pts)+'.':'')+
    (g.libre||g.badge?'':myBadges().mine.includes(g.id)?' Ton badge reste gagné.':' Il en faut '+(n-1)+' pour le badge : tu peux rejouer tout de suite.')+rejouer)+'</div>'}
function secJeu(){const g=SEC.game,done=myBadges().mine;
  if(!g&&rubOf(SEC.rub))return secRub(rubOf(SEC.rub),done.includes(SEC.rub));
  /* une fois qu'on sait qui joue et ce qu'il a répondu, la famille ouverte d'office ne change plus toute seule */
  if(!SEC.fam&&(quizCounts()||!TK||UNDECL||!quizOpen()))SEC.fam=famOpen();
  if(!g||g.fini){const miens=earned(done),all=miens.length===BREVETS.length,sup=superBadges(CATEGORIES,done),dur=VIS?[]:quizHard(DATA.quiz,quizIds(),ME,5);
    /* rond plein : gagné ; rond vide en pointillé : à gagner. L'état est aussi écrit, pour qui ne voit pas le rond. */
    const carte=b=>{const s=rubOf(b.id),gagne=done.includes(b.id);
      return'<button class="sgame sbdg'+(gagne?" ok":"")+'" '+(s?'data-rub':'data-play')+'="'+b.id+'"><span class="med" aria-hidden="true">'+(gagne?b.icone:'')+'</span><b>'+esc(b.nom)+'</b><i>'+badgeEtat(gagne,!!s&&quizTodo(s),s&&ST?quizDone(s):0,s?s.quiz.length:0)+'</i></button>'};
    /* nouveau téléphone : tant que l'équipage n'est pas reçu, on ne dit pas « premier badge » à qui en a peut-être */
    const sur=!TK||UNDECL||GOT.crew;
    return'<h3 id="mesBadges">🎖️ '+(miens.length?'Mes badges : '+miens.length+' sur '+BREVETS.length:sur?'Gagne ton premier badge':'Mes badges')+'</h3>'+
    (all?'<p class="sbrevet">Mousse paré !</p>':'')+
    '<p class="hint2">'+(all?'':'Série : une erreur au plus. Épreuve du bord : la finir. Les points ne comptent pas. ')+'Toute une catégorie donne un super badge'+(miens.length?' ('+sup.filter(c=>c.fini).length+' sur '+sup.length+')':'')+'. '+(meCrew()?'Tes badges se voient à côté de ton prénom dans l\'équipage.':'Tes badges sont gardés sur ce téléphone.')+'</p>'+
    /* une ligne par catégorie : son super badge, ses badges, et les séries où il reste à jouer */
    sup.map(c=>{const r=c.badges.filter(badgeTodo).length,quiz=!!rubOf(c.badges[0]);
      return'<details class="qfam" data-fam="'+c.id+'"'+(famOpen().includes(c.id)?' open':'')+'><summary><span class="med sup'+(c.fini?' on':'')+'" aria-hidden="true">'+c.icone+'</span><span class="cat"><b>'+esc(c.nom)+'</b><span>'+(c.fini?'<em>Super badge gagné</em> · ':'')+c.n+' sur '+c.total+' badge'+(c.total>1?'s':'')+'</span><i>'+(r?r+" sur "+c.total+" à jouer":quiz?"✓ tout joué":"✓ tout gagné")+'</i></span></summary>'+c.badges.map(id=>carte(BREVETS.find(b=>b.id===id))).join("")+'</details>'}).join("")+
    (dur.length?'<h3>Nos questions maudites</h3><button class="sgame" data-play="maudites"><span>😈</span><b>Celles que l\'équipage rate le plus</b><i>sans points</i></button>':'')}
  const it=g.items[g.i],head='<button class="btn s sm" data-quit>← Les séries</button><p class="hint2">'+(g.i+1)+' sur '+g.items.length+(it.key?'':' · Exercice : seule la réussite est notée.')+'</p>';
  if(it.key)return head+quizView(g,it);
  const ch=(txt,k,off)=>'<button class="schoix" data-k="'+k+'"'+(off?' disabled':'')+'>'+esc(txt)+'</button>';
  let h="";
  if(g.id==="epeler")h='<h3>Épelle « '+esc(g.nom)+' » : la lettre <span class="slettre">'+it.l+'</span></h3>'+it.c.map((x,k)=>ch(x,k)).join("");
  else h='<h3>'+esc(it.o.titre)+' : touche les étapes dans l\'ordre</h3>'+it.c.map(k=>ch((k<it.fait?(k+1)+". ":"")+it.o.etapes[k],k,k<it.fait)).join("");
  return head+h+(g.msg?'<p class="note" role="status">'+esc(g.msg)+'</p>':'')}
/* Une question. Avant de répondre : rien sur les choix des autres. Après : la bonne réponse,
   pourquoi, et combien d'équipiers ont choisi chaque réponse (jamais qui). */
function quizView(g,it){const txt=[it.q.bon,it.q.faux1,it.q.faux2],fini=it.pick!=null,v=fini&&ST?quizVotes(DATA.quiz,quizIds(),it.key):null,tot=v?v[0]+v[1]+v[2]:0;
  let h='<h3>'+esc(it.q.q)+'</h3>';
  if(!fini)h+=it.live?'<div class="qclk" id="qzT"><i style="width:'+(quizLeft(it)/QZ_MS*100)+'%"></i><span>'+Math.ceil(quizLeft(it)/1000)+' s</span></div>':'<p class="hint2">Sans points'+(g.libre||!ST||(it.key in quizMine())?'':UNDECL?' : ce voyage n\'est pas déclaré':quizOpen()?'':' : le classement est arrêté')+'.</p>';
  h+=it.c.map((x,k)=>'<button class="schoix qz f'+k+(fini?x===0?' bon':x===it.pick?' non':'':'')+'" data-k="'+k+'"'+(fini?' disabled':'')+'><i aria-hidden="true">'+(fini&&x===0?"✓":fini&&x===it.pick?"✗":["▲","●","■"][k])+'</i><b>'+esc(txt[x])+'</b>'+(tot?'<span>'+v[x]+' sur '+tot+'</span>':'')+'</button>').join("");
  if(fini)h+='<p class="note" role="status"><b>'+(it.pick===0?'Bien vu !'+(!it.live?'':WFAILS>g.wf?' Mais ce n\'est pas enregistré.':' +'+fmtPts(it.pts)):'Raté. Réponse : '+esc(it.q.bon))+'</b><br>'+esc(it.q.pourquoi)+'</p><button class="btn" id="qzN" data-next>'+(g.i+1<g.items.length?'Question suivante':'Voir le résultat')+'</button>';
  return h}
const SEC_TABS=[{id:"reflex",nom:"Réflexes"},{id:"regles",nom:"Règles"},{id:"vhf",nom:"VHF"},{id:"bateau",nom:"Notre bateau"}];
/* sync : appel venu de la synchro ; on ne redessine pas un formulaire en cours de saisie. */
function renderSec(sync){const P=$("secP");if(!P)return;
  if(sync&&SEC.tab==="bateau"&&P.contains(document.activeElement))return;
  const open=[...P.querySelectorAll("details[open]")].map(d=>d.dataset.f||d.dataset.m);
  if(VIS&&SEC.tab==="bateau")SEC.tab="reflex";
  P.innerHTML='<h2>Sécurité à bord</h2><div class="stabs">'+SEC_TABS.filter(t=>!(VIS&&t.id==="bateau")).map(t=>'<button data-sec="'+t.id+'" aria-pressed="'+(t.id===SEC.tab)+'">'+t.nom+'</button>').join("")+'</div>'+
    ({reflex:secReflex,regles:secRegles,vhf:secVhf,bateau:secBateau})[SEC.tab]();
  open.forEach(id=>{const d=P.querySelector('[data-f="'+id+'"],[data-m="'+id+'"]');if(d)d.open=true})}
$("secP").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.sec){SEC.tab=d.sec;renderSec()}});
/* Une famille ouverte ou fermée le reste quand l'écran se redessine. Le clic arrive avant que le
   navigateur bascule le volet, d'où l'état inversé. Un double appui sur « Voir le résultat » est ignoré. */
$("crB").addEventListener("click",e=>{const s=e.target.closest("details.qfam>summary");if(!s)return;
  if(performance.now()<qzHold){e.preventDefault();return}
  const d=s.parentElement,id=d.dataset.fam,o=famOpen();SEC.fam=d.open?o.filter(x=>x!==id):[...o,id]});
$("crB").addEventListener("click",e=>{const b=e.target.closest("button");if(!b||(performance.now()<qzHold&&!("quit" in b.dataset)))return;const d=b.dataset;
  if("rub" in d){if(d.rub)SEC.fam=[...new Set([...famOpen(),famOf(d.rub).id])];SEC.rub=d.rub;SEC.game=null;renderCrew();$("crewP").scrollTop=0}
  /* « Rejouer » : un double appui ne doit pas toucher l'épreuve relancée (#285) */
  else if(d.play){const encore=b.closest("#qzEnd");gameStart(d.play);if(encore)quizHold()}
  else if("next" in d){const g=SEC.game;if(g&&!g.fini&&g.items[g.i].pick!=null){gameNext();renderCrew();$("crewP").scrollTop=0}}
  else if("qshare" in d)quizShare();
  else if("quit" in d){SEC.game=null;SEC.rub="";renderCrew()}
  else if("k" in d)gamePick(+d.k)});
$("secP").addEventListener("submit",e=>{e.preventDefault();if(e.target.id!=="boatF"||!ISSK||!ST)return;
  const fd=new FormData(e.target),o={};BOAT_CHAMPS.forEach(c=>o[c.id]=String(fd.get(c.id)||"").trim().slice(0,120));
  const bad=o.mmsi&&!/^\d{9}$/.test(o.mmsi.replace(/[\s.]/g,""));if(bad){toast("Le MMSI doit avoir 9 chiffres",5000);return}
  /* enregistré : ce qui est à l'écran devient la valeur de départ, sinon le fermer demanderait (#158) */
  [...e.target.elements].forEach(x=>{if(x.name)x.defaultValue=x.value});
  ST.set("boat","fiche",o);DATA.boat=cleanBoat([{id:"fiche",...o}],BOAT_CHAMPS);applyBoatName(true);toast("Fiche du bateau enregistrée")});

