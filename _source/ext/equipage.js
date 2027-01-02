//~ Membres et espace équipage : onglets, listes, votes.
/* ---------- membres ---------- */
const members=()=>DATA.crew.filter(m=>m.name) /* une fiche sans prénom ferait planter la liste */.sort((a,b)=>(a.name||"").localeCompare(b.name||"","fr"));
/* Les personnes de la liste (#370). null tant qu'elle n'est pas sûre : le serveur doit avoir répondu au moins
   une fois ici, sinon une copie partielle du téléphone cacherait les votes des autres. */
function crewSur(){if(!(SRV.crew||LS.get("ion27:got:crew:"+TK)))return null;const L=DATA.crew.filter(m=>m.name).map(m=>m.id);return L.length?L:null}
/* moi, retiré de la liste : le geste qui me fait revenir ne doit pas annuler mon ancien vote */
const retire=()=>{const L=crewSur();return!!(ME&&L&&!L.includes(ME))};
const mName=id=>{const m=DATA.crew.find(x=>x.id===id);return m?m.name:(id==="skipper"?"Skipper":"?")};
const mCol=id=>{const i=members().findIndex(x=>x.id===id);return AVC[(i<0?0:i)%AVC.length]};
const avCol=id=>"background:"+mCol(id)+";color:"+texteSur(mCol(id));
const av=id=>'<span class="av" style="'+avCol(id)+'">'+esc((mName(id)||"?").slice(0,1).toUpperCase())+'</span>';
let afterWho=null;
/* Un geste qui demande un prénom : on le reprend une fois le prénom donné. Prénom connu mais équipage pas encore
   arrivé : on ne redemande rien, on dit d'attendre. */
function needMe(cb){if(VIS){toast("Lecture seule : mode visiteur");return}
  if(!sansPrenom(ME,GOT.crew,DATA.crew)){if(GOT.crew){cb();return}toast("L'équipage n'est pas encore arrivé : réessaie dans un instant, avec du réseau",4000);return}
  afterWho=cb;openWho("court")}
/* ---------- qui es-tu (#346) ----------
   Une seule fenêtre, trois usages : « pres » (première ouverture : quatre pages à passer une à une, puis le prénom ;
   on ne la ferme qu'à la quatrième, #514), « court »
   (le prénom seul, au premier geste ou depuis « Qui es-tu ? ») et « relire » (depuis l'onglet Groupe, mêmes pages
   et même règle).
   Le prénom s'écrit, sans liste à toucher (choix de François) : un prénom déjà pris demande « C'est toi ? ». */
/* Le toucher qui ouvre la fenêtre, redoublé, tombait dessus : elle se refermait et le geste était perdu (#357).
   Dans la fenêtre, un toucher au même endroit qu'un toucher fait juste avant EN DEHORS d'elle ne fait rien. Deux
   touchers dedans passent (« OK », puis le prénom corrigé et « OK » de nouveau), le clavier aussi (detail 0).
   Le champ prend la main dès « mousedown », avant le clic : sans le retenir là aussi, le clavier montait seul (#381). */
let dernierDehors=null;
/* De même juste après « Suivant » : à la dernière page, le prénom prend sa place, et un second toucher montait le
   clavier (#514). */
const redouble=(e,t)=>$("whoM").contains(e.target)&&((presT>0&&t-presT<350)||doubleToucher({ici:dernierDehors},"qui",t,e.clientX,e.clientY));
document.addEventListener("mousedown",e=>{if(redouble(e,performance.now()))e.preventDefault()},true);
document.addEventListener("click",e=>{if(!e.detail)return;const t=performance.now();
  if(!$("whoM").contains(e.target)){dernierDehors={t,x:e.clientX,y:e.clientY};return}
  if(redouble(e,t)){e.preventDefault();e.stopImmediatePropagation();return}
  dernierDehors=null},true);
const presKey=()=>"ion27:pres:"+tripPath(TK,!!window.RECETTE);
/* La présentation, quatre pages : ce que fait l'appli, puis pourquoi l'installer et avoir un compte. */
const PRESP=[["⛵","Le voyage à venir","La semaine, jour par jour, avec la carte. Propose une idée, donne ton avis, prépare ton sac et dis qui apporte quoi."],
  ["🎓","Les jeux de l'équipage","Apprends les gestes du bord et le mouillage avec le quiz, et vois ta place au classement. Entraîne-toi aussi à la manœuvre."],
  ["📸","Les voyages passés","Les photos, les cartes et les étapes des croisières passées. Il faut te connecter avec ton compte Google."],
  ["📲","Installe l'appli, crée ton compte","Installée, elle s'ouvre d'un toucher. Ouvre-la une fois avec du réseau : ensuite le programme se lit même sans. Ton compte Google te reconnaît : « Mes voyages », en bas."]];
function presPages(){return PRESP.map(([i,t,x],k)=>'<section><i aria-hidden="true">'+i+'</i><h3>'+t+'</h3><p>'+x+'</p>'+
    (k===PRESP.length-1&&!isStandalone()&&!window.DEMO?'<button type="button" class="btn" data-pres="inst">📲 Installer l\'appli</button>':'')+'</section>').join("")}
/* Première ouverture et relecture (#514) : les pages sont empilées au même endroit et une seule est visible. Rien à faire glisser,
   rien à toucher ni à atteindre au clavier sur les pages suivantes, et tourner le téléphone ne coupe pas une page.
   presK : la page atteinte, gardée si « Urgences » interrompt. presT : contre le double toucher sur « Suivant ». */
let presK=0,presT=0;
function presUne(){return'<div class="pres un" id="presS" aria-live="polite">'+presPages()+'</div><div class="presd" id="presD" role="img">'+PRESP.map(()=>'<span></span>').join("")+'</div>'}
/* La fenêtre refuse-t-elle de se fermer ? À la première ouverture comme à la relecture, avant la dernière page, et si
   elle se voit : cachée par un écran d'attente, elle ne doit retenir ni « retour » ni Échap. */
function presBloque(){const w=$("whoM");return w.classList.contains("on")&&!!w.querySelector("#presS.un")&&presK<PRESP.length-1&&getComputedStyle(w).display!=="none"}
/* Montre la page presK. À la dernière : le prénom et la croix remplacent « Suivant », et la présentation est notée
   comme vue (avant, l'appli refermée ou rechargée la remontre). */
function presMontre(){const fin=presK===PRESP.length-1;
  $("presS").querySelectorAll("section").forEach((s,k)=>s.classList.toggle("ici",k===presK));
  $("presD").setAttribute("aria-label","Page "+(presK+1)+" sur "+PRESP.length);
  [...$("presD").children].forEach((d,k)=>d.classList.toggle("ici",k===presK));
  $("presN").classList.toggle("cache",fin);$("presF").classList.toggle("cache",!fin);$("whoX").classList.toggle("cache",!fin);
  if(fin){LS.set(presKey(),"1");$("whoM").firstElementChild.scrollTop=0}}
$("whoM").addEventListener("click",e=>{const b=e.target.closest("[data-pres]");if(!b)return;
  if(b.dataset.pres==="inst"){doInstall();return}
  const t=performance.now();if(t-presT<350||presK>=PRESP.length-1)return;presT=t;presK++;presMontre()});
function openWho(mode){
  /* un prénom demandé avant d'avoir vu les quatre pages passe par elles ; le geste qui attendait est gardé */
  const demande=mode==="court";
  if(demande&&doitPresenter({vis:VIS,tk:TK,me:ME,vu:LS.get(presKey())}))mode="pres";
  const court=mode==="court",relire=mode==="relire",connu=!sansPrenom(ME,GOT.crew,DATA.crew);
  /* présentation ou relecture : aucun geste n'attend (Urgences ou l'accueil ont pu fermer la fenêtre sans l'abandonner) */
  if(!demande)afterWho=null;
  askedMe=true; /* une demande courte vaut pour l'ouverture : la présentation ne surgit pas derrière */
  const form='<form class="addf" id="whoF"><input name="n" placeholder="Ton prénom" aria-label="Ton prénom" maxlength="24" autocomplete="given-name"><button class="btn">OK</button></form>';
  const qui='<p class="qui">Toi, c\'est qui ?</p><p class="presn">Déjà inscrit ? Écris le même prénom.</p>'+form;
  /* la relecture repart de la page 1, avec la même règle qu'à la première ouverture (retour de François, 28/12) */
  if(relire)presK=0;
  if(!court)$("whoD").innerHTML='<button type="button" class="nvx cache" id="whoX" aria-label="Fermer">✕</button><h2 class="presh">Bienvenue à bord !</h2>'+presUne()+
    '<div class="presb"><button type="button" class="btn" id="presN" data-pres="suite">Suivant</button><div id="presF" class="cache">'+(relire&&connu?'':qui)+'</div></div>';
  else $("whoD").innerHTML='<h2>Toi, c\'est qui ?</h2><p>Ton prénom, pour que chacun sache qui fait quoi. Déjà inscrit ? Écris le même.</p>'+form+
    '<button class="btn s skip" id="whoX">Plus tard</button>';
  prnRemplit();
  $("whoM").setAttribute("aria-label",court?"Qui es-tu ?":"À quoi sert l'appli");
  $("whoM").classList.add("on");if(!court)presMontre()}
function setMe(id,name){SEC.game=null;SEC.fam=null;NO=null; /* une partie appartient à une seule personne */ ME=id;LS.set("ion27:me:"+TK,id);const ex=DATA.crew.find(m=>m.id===id);
  prnRetient(ex&&ex.name||name);
  const uids=Array.from(new Set([...(ex&&ex.uids||[]),UID]));ST.set("crew",id,{name:ex&&ex.name||name,uids,at:ex&&ex.at||now(),...(skReel()?{sk:true}:{})},true);
  /* le prénom suit dans « Qui a accès » (#535) */
  if(ST.porte&&ST.porte.google()){ST.porte.nommer(ex&&ex.name||name);ST.porte.noter()}
  $("whoM").classList.remove("on");toast(hello(ex&&ex.name||name));showNews();const cb=afterWho;afterWho=null;if(cb)setTimeout(cb,50);renderCrew()}

/* ---------- prénom retrouvé ----------
   On ne redemande pas à quelqu'un qu'on connaît : sa fiche par son compte, sinon son prénom d'un autre voyage (gardé
   sur ce téléphone, ou retrouvé par son compte Google, qui ne lit que ce qui est à lui). La règle : prenomRetrouve
   (core.js). Appelé à chaque réception de l'équipage ; jamais sur la seule copie du téléphone. */
const PRNCLE="ion27:monprenom";
const PRN={occ:false,nom:"",compte:undefined}; /* compte : la réponse de Google, demandée une fois */
/* le prénom gardé sur ce téléphone, avec le compte qui l'a donné : « compte|prénom » */
function prnGarde(){const v=String(LS.get(PRNCLE)||""),k=v.indexOf("|");return k<0?{u:"",n:""}:{u:v.slice(0,k),n:v.slice(k+1)}}
const prnRetient=n=>{if(UID&&n)LS.set(PRNCLE,UID+"|"+n)};
/* remplit une case vide, jamais pour qui est déjà identifié (« Changer » : on tape un autre prénom) ; « pro » la
   distingue d'une saisie commencée */
function prnRemplit(nom){if(!sansPrenom(ME,GOT.crew,DATA.crew))return;const i=$("whoD").querySelector("#whoF input"),n=nom||PRN.nom||prnGarde().n;if(i&&!i.value&&n)i.value=i.dataset.pro=n}
async function prenomCherche(){
  /* déjà identifié : retenu pour les voyages suivants s'il n'y a rien (un retrait par le skipper reste : on redemande) */
  if(ME){const m=DATA.crew.find(m=>m.id===ME&&m.name);if(m&&!prnGarde().n)prnRetient(m.name);return}
  if(VIS||!TK||!ST||!SRV.crew||PRN.occ)return;
  const p=ST.porte,google=!!(p&&p.google()),g=prnGarde();
  let nom=g.u===UID?g.n:"",sur=!!nom;
  const voir=()=>prenomRetrouve({crew:DATA.crew,uid:UID,nom:nom||g.n,sur,google,skipper:ISSK});
  if(!sur&&google&&p.mesPrenoms&&!voir().id){
    if(PRN.compte===undefined){PRN.occ=true;PRN.compte=await p.mesPrenoms().catch(()=>"");PRN.occ=false}
    if(PRN.compte){nom=PRN.compte;sur=true}}
  if(ME)return;
  const r=voir();PRN.nom=r.nom||r.propose||r.inscrire||"";
  /* on ne ferme pas la présentation en cours de lecture, ni une saisie commencée : le prénom y est proposé */
  const i=$("whoD").querySelector("#whoF input"),ouverte=$("whoM").classList.contains("on"),
    occupee=ouverte&&(!!$("presF")||!!(i&&i.value&&i.value!==i.dataset.pro));
  if(occupee||!(r.id||r.inscrire)){if(ouverte)prnRemplit();return}
  setMe(r.id||slug(r.inscrire),r.nom||r.inscrire)}

/* ---------- espace équipage ----------
   Quatre onglets (v1.22), chacun avec ses rubriques sur une seconde ligne : les huit onglets
   à la suite ne tenaient pas sur un téléphone. CT reste la rubrique affichée. */
let CT=null,CTAV=null; /* CTAV : la rubrique quittée pour le menu du skipper, rendue à « Espace équipage » (#363) */
/* Sécurité : rubrique affichée. Jeu : partie en cours (le Brevet du mousse a son onglet depuis la 1.24). */
const SEC={tab:"reflex",game:null,rub:"",fam:null,page:"quiz"}; /* page : celle de l'onglet Jeux (#586) ; fam : familles de séries ouvertes à l'écran (null : pas encore choisi) */
const GROUPS={idees:["Idées",["ideas","polls"]],listes:["Listes",["bring"]],groupe:["Groupe",["docs","crew"]],jeu:["Jeux",["jeu"]]};
const LASTSUB={};
const groupOf=k=>Object.keys(GROUPS).find(g=>GROUPS[g][1].includes(k));
/* Onglets et rubriques gardent la même place avant, à bord et après (#275) ; seule la rubrique
   d'ouverture suit la période (rubriqueUtile, ext/phases.js). */
function openCrew(t){IDF="";if(window.DBG)DBG.ev("ouvre équipage "+(t||CT||""));if(window.DBG)DBG.log("état équipage","TK:"+!!TK,"ST:"+!!ST,"prêt:"+SYNC.ready,"err:"+(SYNC.err||"-"));if(t==="skipper"&&CT!=="skipper")CTAV=CT;CT=t||(CT!=="skipper"&&CT!=="jeu"&&CT)||(CTAV!=="jeu"&&CTAV)||rubriqueUtile();docRange();FROMHOME=null;SEC.game=null;SEC.rub="";$("crewP").classList.add("on");$("scrim").classList.add("on");renderCrew();setTimeout(()=>$("crX").focus({preventScroll:true}),60)}
function closeCrew(){if($("crewP").classList.contains("on"))navCede();if(FROMHOME==="crew")FROMHOME=null;$("crewP").classList.remove("on");if(!$("sheet").classList.contains("on")&&!$("infoP").classList.contains("on"))$("scrim").classList.remove("on")}
function renderCrew(){dessinCrew();APRES_CREW.forEach(f=>f())}
/* Ce que je suis en train d'écrire survit au redessin (#139) : chaque donnée reçue refait l'onglet, on
   relève donc tous les champs touchés, pas seulement celui sous le doigt. CTD : rubrique dessinée. */
let CTD=null;
function crbKeep(){const ae=document.activeElement;
  return[...$("crB").querySelectorAll("[name]")].filter(el=>el.type!=="file"&&(el===ae||(el.form&&fieldDirty(el)))).map(el=>{let sel=null;try{sel=[el.selectionStart,el.selectionEnd]}catch(_){}
    return{f:el.form&&(el.form.dataset.f||el.form.id),n:el.name,v:el.value,c:el.checked,foc:el===ae,sel,d:!el.form||fieldDirty(el)}})}
function crbBack(k){const el=[...$("crB").querySelectorAll('[name="'+k.n+'"]')].find(e=>(e.form&&(e.form.dataset.f||e.form.id))===k.f&&(e.type!=="radio"||e.value===k.v));if(!el)return;
  /* champ actif mais pas touché : on rend le doigt, pas la valeur (sinon l'ancien texte d'une résa modifiée revient) */
  if(!k.d);
  else if(el.type==="checkbox"||el.type==="radio")el.checked=k.c;
  else if(el.tagName!=="SELECT"||[...el.options].some(o=>o.value===k.v))el.value=k.v; /* un choix disparu entre-temps ne vide pas la liste */
  if(k.foc){el.focus({preventScroll:true});if(k.sel&&k.sel[0]!=null)try{el.setSelectionRange(k.sel[0],k.sel[1])}catch(_){}}}
/* après un envoi : vide le formulaire affiché (il a pu être redessiné depuis l'appui sur le bouton) */
function crbReset(k){const f=$("crB").querySelector('form[data-f="'+k+'"]');if(f)f.reset();return f}
function dessinCrew(){
  const P=$("crewP");if(!P)return;
  const ids=crewSur(),free=DATA.bring.filter(b=>!porteurPresent(b.who,ids)).length,toVote=ME?DATA.polls.filter(p=>!p.closed&&!(p.votes&&p.votes[ME]!=null)).length:DATA.polls.filter(p=>!p.closed).length;
  const nIdea=DATA.ideas.filter(i=>!ideaInProg(i,PROG)&&ME&&!(i.likes&&i.likes[ME])&&i.by!==ME).length;
  const TB={ideas:["Idées",nIdea],bring:["Qui apporte",free],polls:["Votes",toVote],docs:["Résas & infos",0],crew:["Équipage",0],jeu:["Jeux",0]};
  /* « skipper » : le menu du skipper (#363), une rubrique sans onglets ; rôle perdu, on revient à l'équipage */
  if(!CT)CT=rubriqueUtile();if(CT==="skipper"&&!ISSK)CT="crew";
  const sk=CT==="skipper",cg=groupOf(CT);if(cg)LASTSUB[cg]=CT;
  if(CT!=="jeu"){SEC.game=null;SEC.rub=""}
  const cnt=n=>n?'<span class="cnt">'+n+'</span>':'',on=c=>c?' class="on" aria-current="true"':'';
  $("crT").innerHTML=sk?'':'<div class="crg"><button class="hmt" data-home aria-label="Revenir à l\'accueil">⌂</button>'+
    Object.keys(GROUPS).map(g=>'<button data-cg="'+g+'"'+on(g===cg)+'>'+GROUPS[g][0]+cnt(GROUPS[g][1].reduce((n,k)=>n+TB[k][1],0))+'</button>').join("")+'</div>'+
    (GROUPS[cg][1].length>1?'<div class="crs">'+GROUPS[cg][1].map(k=>'<button data-ct="'+k+'"'+on(k===CT)+'>'+TB[k][0]+cnt(TB[k][1])+'</button>').join("")+'</div>':'');
  $("crT").hidden=sk;
  if(CTD!==CT)docRange();
  const ae=document.activeElement,keep=CTD===CT?crbKeep():[];CTD=CT;
  let h="";
  if(CT==="jeu")h=tJeu(); /* le jeu marche sans invitation ni connexion */
  else if(!TK)h=noTrip();
  else if(!ST)h='<h2>Connexion…</h2>'+syncLine()+(SYNC.err?'<p class="hint2">Détail : '+esc(SYNC.err)+'</p><p>La première ouverture a besoin du réseau. Ensuite l\'appli marche hors ligne.</p>':'');
  else{try{h=({ideas:tIdeesVotes,bring:tBring,polls:tIdeesVotes,docs:tDocs,crew:tCrew,skipper:tSkipper})[CT]();if(sk)h=skHtml(h)}catch(err){console.error("onglet "+CT,err);signaleErreur(err);h='<h2>Oups, cet onglet a planté</h2><p>Le détail est dans le journal technique. Envoie-le au skipper.</p><button class="btn" data-dbg>🐞 Ouvrir le journal</button>'}}
  /* relire la présentation (#346) : dans Groupe, sur les deux rubriques */
  if(cg==="groupe"&&TK&&ST)h='<button class="btn s apropos" data-a="apropos">❓ À quoi sert l\'appli ?</button>'+h;
  if(!h)console.warn("onglet vide",CT,"TK:"+!!TK,"ST:"+!!ST,"mode:"+SYNC.mode);
  const nx=ae&&ae.id==="qzN";
  const open=[...$("crB").querySelectorAll("details.sfic[open]")].map(d=>d.dataset.f);
  $("crB").innerHTML=h;
  open.forEach(id=>{const d=$("crB").querySelector('details[data-f="'+id+'"]');if(d)d.open=true});
  if(nx&&$("qzN"))$("qzN").focus({preventScroll:true});
  keep.forEach(crbBack);
  updDot()}
/* Lien d'invitation collé (onglet Équipage et accueil, #272) : on recharge avec lui.
   Autre chose qu'un lien : on le dit, et rien ne change. */
function rejoindre(v){SS.set("ion27:lienfaux",null);
  /* un proche colle son lien (3.6) */
  const u=vueLien(v,!!window.RECETTE);if(u){location.hash="x=vues/"+u;location.reload();return}
  if(coRejoint(v))return;const i=parseInvite(v),vit=i?"":parseVitrine(v);
  /* un proche colle son lien visiteur ici : on lui ouvre la vue visiteur (#282) */
  if(vit){location.hash="v="+vit;location.reload();return}
  if(!i){toast("Ce n'est pas un lien d'invitation : rien n'est changé",4000);return}
  /* la clé est gardée au redémarrage, comme pour un lien touché : c'est là qu'on note le voyage d'avant (coNouveauLien) */
  location.hash="k="+i.k+(i.s?"&s="+i.s:"")+(i.i?"&i="+i.i:"");location.reload()}
function noTrip(){return'<h2>Rejoindre l\'équipage</h2>'+(lienDit()?'<p class="note" role="status">'+LIENDIT+'</p>':'')+'<p>Pour partager les listes et les votes, ouvre le lien d\'invitation envoyé par le skipper. Tu peux aussi le coller ici :</p><form class="addf" id="joinF"><input name="l" placeholder="https://…#k=…" autocomplete="off"><button class="btn">Rejoindre</button></form><p class="hint2">Le programme, la carte et les fiches marchent sans invitation.</p>'+affBlock()+installHelp()}
function tBring(){const ids=crewSur(),L=DATA.bring.map(b=>({...b,who:porteurPresent(b.who,ids)})).sort((a,b)=>(a.at||0)-(b.at||0));
  return'<h2>Qui apporte quoi</h2><p class="hint2">Ajoute ce qui serait utile à bord, et prends ce que tu peux apporter.</p><form class="addf" data-f="bring"><input name="t" placeholder="Ex. enceinte étanche" maxlength="80" required><button class="btn main">Ajouter</button></form>'+
  (L.length?'<ul class="lst">'+L.map(b=>'<li><div class="tx"><b>'+esc(b.t)+'</b>'+(b.who?'<span class="who">'+av(b.who)+esc(mName(b.who))+' s\'en occupe</span>':'<span>Personne pour l\'instant</span>')+'</div>'+(!b.who?'<button class="btn sm" data-a="take" data-id="'+b.id+'">Je prends</button>':b.who===ME?'<button class="btn s sm" data-a="drop" data-id="'+b.id+'">Je lâche</button>':'')+'<button class="x" data-a="delB" data-id="'+b.id+'" aria-label="Supprimer">✕</button></li>').join("")+'</ul>':'<div class="empty">Rien pour l\'instant.</div>')}
/* « Idées » (#545) : une seule page, les votes en tête tant qu'un vote est ouvert. CT reste « ideas » ou « polls ». */
function tIdeesVotes(){return DATA.polls.some(p=>!p.closed)?tPolls()+tIdeas():tIdeas()+tPolls()}
function tPolls(){const L=DATA.polls.slice().sort((a,b)=>(a.closed-b.closed)||(b.at||0)-(a.at||0));
  let h='<h2>Les votes</h2><p class="hint2">Touche ton choix ; touche-le encore pour l\'annuler.</p>';
  const ids=crewSur();
  h+=L.map(p=>{const v=voixPresentes(p.votes,ids),n=(p.opts||[]).map((_,i)=>Object.keys(v).filter(k=>v[k]===i)),tot=n.reduce((s,a)=>s+a.length,0),mine=ME!=null?v[ME]:null,can=p.by===ME||ISSK;
    return'<div class="poll'+(p.closed?" closed":"")+'"><h3>'+esc(p.q)+'</h3><div class="meta">'+tot+' vote'+(tot>1?"s":"")+(p.closed?' · clos':'')+(p.by&&p.by!=="skipper"?' · proposé par '+esc(mName(p.by)):'')+'</div>'+
    (p.opts||[]).map((o,i)=>'<button class="opt'+(mine===i?" me":"")+'" data-a="vote" data-id="'+p.id+'" data-i="'+i+'"'+(p.closed?' disabled':'')+'><i style="width:'+(tot?n[i].length/tot*100:0).toFixed(0)+'%"></i><b>'+esc(o)+'</b><span>'+(n[i].length?esc(n[i].map(mName).join(", ")):"—")+'</span><em>'+n[i].length+'</em></button>').join("")+
    (can?'<div class="pa"><button class="btn s sm" data-a="close" data-id="'+p.id+'">'+(p.closed?"Rouvrir":"Clore le vote")+'</button><button class="btn d sm" data-a="delP" data-id="'+p.id+'">Supprimer</button></div>':'')+'</div>'}).join("")||'<div class="empty">Aucun vote en cours.</div>';
  h+='<h3>Proposer un vote</h3><form class="frm" data-f="poll"><label>Question<input name="q" maxlength="120" required placeholder="Ex. Dîner de '+esc(nomJour(VOYAGE.roles.finNav)||nomJour(VOYAGE.roles.parDefaut))+'"></label><label>Choix, un par ligne<textarea name="o" rows="3" required placeholder="Poisson grillé au port&#10;Barbecue à bord"></textarea></label><button class="btn">Lancer le vote</button></form>';return h}
/* Affichage (#50) : Auto, Clair ou Sombre, gardé sur ce téléphone seulement ; un visiteur reste en Auto. */
/* navigateur ancien (#270) : sans light-dark() l'appli reste en clair, le choix ne ferait rien : on ne le montre pas */
function affBlock(){if(VIS||!(window.CSS&&CSS.supports("color","light-dark(#000,#fff)")))return"";const c=document.documentElement.dataset.theme||"";
  return'<h3>Affichage</h3><div class="aff" role="group" aria-label="Affichage">'+[["","Auto"],["light","Clair"],["dark","Sombre"]].map(([v,l])=>'<button type="button" class="btn s" data-aff="'+v+'" aria-pressed="'+(c===v)+'">'+l+'</button>').join("")+'</div><p class="hint2">Auto suit le réglage du téléphone. Ton choix reste sur ce téléphone.</p>'}
/* sans redessiner l'onglet : le doigt et la saisie en cours restent en place */
function choisirAffichage(v){LS.set("ion27:theme",v||null);poseAffichage(v);
  document.querySelectorAll("[data-aff]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.aff===v))}
function installHelp(){if(window.DEMO)return""; /* la démo (#345) ne s'installe pas et n'invite personne */
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent),standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
  if(standalone)return'<h3>Appli installée ✓</h3><p class="hint2">Elle s\'ouvre depuis ton écran d\'accueil et marche sans réseau.</p>';
  return'<h3>Installer l\'appli</h3><button class="btn" data-a="install">📲 Installer sur ce téléphone</button>'+'<p class="hint2">Ouvre-la une fois avec du réseau avant de partir : ensuite tout marche hors ligne.</p>'}
/* Badges d'un membre, à côté de son prénom. La liste reste alphabétique : seul le podium du quiz classe. */
/* Ses propres badges comptent comme dans l'onglet Jeu (copie du téléphone comprise), pour un même total. */
const badgesDe=m=>earned(m.id===ME?myBadges().mine:m.badges);
/* Trois rangées de ronds sous chaque prénom, toujours dans le même ordre (#355, #654) : quiz (les super
   badges), manœuvres et nœuds. En couleur si gagné, grisé en pointillé sinon. */
const brutsDe=m=>m.id===ME?myBadges().mine:m.badges||[];
function crewRonds(m){const moi=m.id===ME,doc=moi?mnDoc():DATA.manoeuvres.find(d=>d.id===m.id);
  return[{t:"Quiz",l:superBadges(CATEGORIES,badgesDe(m).map(b=>b.id))},
    /* manœuvres pas encore reçues : on ne dit pas « à gagner » à tort */
    {t:"Manœuvres",l:GOT.manoeuvres||moi&&Object.keys(doc.m).length?mvRonds(mvFamilles(doc||{m:{}})):null},
    {t:"Nœuds",l:NDS.map(n=>({nom:n.nom,icone:n.icone,fini:brutsDe(m).includes(n.id)}))}]}
/* touché : la carte se déplie et nomme ce qui est gagné, puis ce qui reste */
function crewDetail(R){const noms=(l,fini)=>l.filter(x=>x.fini===fini).map(x=>esc(x.nom)).join(", ");
  return'<div class="bdet">'+R.map(r=>'<p><b>'+r.t+'</b> '+(!r.l?'en cours de réception.':(noms(r.l,true)?'gagné : '+noms(r.l,true)+'. ':'')+(noms(r.l,false)?'À gagner : '+noms(r.l,false)+'.':''))+'</p>').join("")+'</div>'}
function crewBadges(m){const R=crewRonds(m),ouvert=SEC.bdg===m.id;
  return'<button class="bdg" data-a="bdg" data-id="'+esc(m.id)+'" aria-expanded="'+ouvert+'">'+R.map(r=>'<span class="brow"><u>'+r.t+'</u><span>'+(!r.l?'<em>…</em>':r.l.map(c=>{const t=c.nom+(c.fini?' : gagné':' : à gagner');return'<i class="med sup mini'+(c.fini?' on':'')+'" role="img" aria-label="'+esc(t)+'" title="'+esc(t)+'">'+c.icone+'</i>'}).join(""))+'</span></span>').join("")+'</button>'+(ouvert?crewDetail(R):'')}
/* État de la porte (« Qui a accès », #580), tenu par v3/porte.js. var : lu avant que ce fichier-là soit exécuté. */
var QA_ETAT="";
/* démo sans porte, ou base qui n'en a pas : le lien suffit ; base pas encore là : on ne sait pas */
const quiAccesTexte=()=>quiAccesDit(ST&&!ST.porte?"off":QA_ETAT);
function tCrew(){
  const ms=members();
  let h='<h2>L\'équipage</h2>'+TETE_CREW.map(f=>f()).join("")+syncLine()+(ISSK?'<p class="hint2 skleg"><span class="skm">Liseré doré</span> = réservé au skipper, les autres ne le voient pas.</p>':'');
  h+='<div class="lst" style="margin-bottom:10px">'+(ME&&DATA.crew.some(m=>m.id===ME)?'<li><div class="tx"><b>Tu es '+esc(mName(ME))+'</b><span>Sur cet appareil</span></div><button class="btn s sm" data-a="who">Changer</button></li>':'<li><div class="tx"><b>Tu n\'as pas encore choisi ton prénom</b></div><button class="btn sm" data-a="who">Choisir</button></li>')+'</div>';
  h+=ms.length?'<ul class="lst">'+ms.map(m=>'<li><span class="av" style="'+avCol(m.id)+';width:30px;height:30px;font-size:14px;border-radius:15px">'+esc(m.name.slice(0,1).toUpperCase())+'</span><div class="tx"><b>'+esc(m.name)+(m.sk?' · skipper':'')+'</b>'+crewBadges(m)+'</div>'+(ISSK&&m.id!==ME?'<button class="x skm" data-a="delM" data-id="'+esc(m.id)+'" aria-label="Retirer">✕</button>':'')+'</li>').join("")+'</ul>':'<div class="empty">Personne pour l\'instant.</div>';
  if(!window.DEMO&&!VIS&&TK)h+='<p class="hint2" id="quiAcces">'+esc(quiAccesTexte())+'</p>';
  h+=(ISSK?'<p><button class="btn s skm" data-a="skMenu">Menu skipper ›</button></p>':'')+newsBlock()+(window.DEMO?'':'<h3>Inviter</h3><p class="hint2">Envoie ce lien aux mousses (WhatsApp, SMS…). Il donne accès aux listes et aux votes : ne le publie pas.</p><button class="btn main" data-a="share">Partager le lien d\'invitation</button>');
  h+=skBlock();
  return h+installHelp()+'<p class="hint2" style="margin-top:18px"><button class="btn s sm" data-dbg>🐞 Journal technique</button>'+(VIS||!TK?"":' <button class="btn s sm" data-ret>💬 Une remarque sur l\'appli ?</button>')+'</p><p class="hint2">Version '+(window.APPV||'?')+' · '+esc(SYNC.mode||'–')+(UID?' · '+UID.slice(0,6):'')+'</p>'}

/* vrai pour le second toucher d'un même bouton à bascule : il est ignoré (#245) */
const VUS={},rebond=(cle,e)=>doubleToucher(VUS,cle,performance.now(),e&&e.clientX,e&&e.clientY);
/* actions de l'espace équipage */
function onCrewClick(e){const t=e.target.closest("[data-ct],[data-cg],[data-a],[data-aff]");if(!t)return;
  if("aff" in t.dataset){choisirAffichage(t.dataset.aff);return}
  if(t.dataset.cg){const g=t.dataset.cg;SEC.rub="";SEC.game=null;CT=LASTSUB[g]||GROUPS[g][1][0];renderCrew();$("crewP").scrollTop=0;return}
  if(t.dataset.ct){CT=t.dataset.ct;renderCrew();$("crewP").scrollTop=0;return}
  const a=t.dataset.a,id=t.dataset.id;
  /* « Je lâche » prend la place de « Je prends » : les deux comptent pour le même bouton (#245) */
  if((a==="take"||a==="drop")&&rebond("bring:"+id,e)||a==="vote"&&rebond("poll:"+id+":"+t.dataset.i,e))return;
  const act={
    bdg:()=>{SEC.bdg=SEC.bdg===id?"":id;renderCrew();const b=$("crB").querySelector('.bdg[data-id="'+CSS.escape(id)+'"]');if(b)b.focus({preventScroll:true})},
    take:()=>needMe(()=>ST.upd("bring",id,{who:ME})),drop:()=>ST.upd("bring",id,{who:null}),
    delB:()=>{if(confirm("Supprimer cet élément ?"))ST.del("bring",id)},
    vote:()=>{const revient=retire();needMe(()=>{const p=DATA.polls.find(x=>x.id===id),i=+t.dataset.i,cur=!revient&&p.votes?p.votes[ME]:null;if(cur!==i)usage("vote");ST.upd("polls",id,{["votes."+ME]:cur===i?null:i})})},
    close:()=>{const p=DATA.polls.find(x=>x.id===id);ST.upd("polls",id,{closed:!p.closed})},
    delP:()=>{if(confirm("Supprimer ce vote ?"))ST.del("polls",id)},
    delM:()=>{if(confirm("Retirer "+mName(id)+" de l'équipage ?"))ST.del("crew",id)},
    who:()=>{afterWho=null;openWho("court")},
    apropos:()=>openWho("relire"),
    share:()=>shareLink(crewLink(),(CO?"Rejoins l'équipage : "+VOYAGE.nom:"Rejoins l'équipage de la croisière Ionienne")),
    skshare:()=>{copy(skLink());toast("Lien skipper copié : garde-le pour toi")},
    skGoogle:()=>googleSk(),
    eqOn:()=>eqPasser(true),
    skMenu:()=>openSkipper(true),
    usEcran:()=>usOuvrir(),
    install:()=>doInstall()}[a];
  if(act)act()}
function onCrewSubmit(e){const f=e.target;e.preventDefault();const fd=new FormData(f);
  if(f.id==="joinF"){rejoindre(fd.get("l"));return}
  if(f.id==="whoF"){const n=String(fd.get("n")||"").trim();if(!n)return;/* sans liste à toucher (#346), le même prénom doit retrouver sa fiche : par l'identifiant, sinon par le
       prénom lui-même (un prénom sans lettre latine n'a pas d'identifiant stable) */
    const s=slug(n),ex=DATA.crew.find(m=>m.id===s&&m.name)||DATA.crew.find(m=>m.name&&m.name.trim().toLowerCase()===n.toLowerCase()),id=ex?ex.id:s;
    /* sans la liste de l'équipage, impossible de savoir si le prénom est pris */
    if(!GOT.crew){toast("L'équipage n'est pas encore arrivé : réessaie dans un instant, avec du réseau",4000);return}
    /* prénom déjà pris : deux personnes ne doivent pas partager une fiche (#149) */
    if(ex&&!(ex.uids||[]).includes(UID)&&!confirm("« "+ex.name+" » est déjà dans l'équipage. C'est toi ?")){toast("Ajoute une initiale pour vous distinguer, par exemple « "+n+" B. »",5000);return}
    setMe(id,n);return}
  const k=f.dataset.f;
  needMe(()=>{
    if(k==="bring"){const t=String(fd.get("t")||"").trim();if(t)ST.add("bring",{t,who:null,by:ME,at:now()})}
    else if(k==="poll"){const q=String(fd.get("q")||"").trim(),o=choixVote(fd.get("o"));if(!q||o.length<2){toast("Il faut au moins deux choix différents");return}ST.add("polls",{q,opts:o,votes:{},by:ME,at:now(),closed:false})}
    const g=crbReset(k),i=g&&g.querySelector("input");if(i&&k!=="poll")i.focus({preventScroll:true})})}
/* partage refusé parce que le toucher est trop ancien (publication longue) : on le dit, le toucher suivant partage.
   Pas de copie à la place : le presse-papiers refuse alors aussi, sans qu'on le voie (#566). Annulé : rien. */
async function shareLink(url,title){try{if(navigator.share){await navigator.share({title,text:title,url});return}}catch(e){if(e&&e.name==="NotAllowedError")toast("C'est prêt : touche à nouveau pour partager",6000);return}copy(url);toast("Lien copié")}
function copy(t){try{navigator.clipboard.writeText(t)}catch(_){const a=document.createElement("textarea");a.value=t;document.body.appendChild(a);a.select();document.execCommand("copy");a.remove()}}
let DEFERRED=null;addEventListener("beforeinstallprompt",e=>{e.preventDefault();DEFERRED=e;renderCrew()});

/* les idées écartées comptent encore pour ce qu'elles ont mis au programme */
function allIdeas(){return DATA.ideas.concat(DATA.ideasOut)}
function setIdeas(l){const s=splitIdeas(l);DATA.ideas=s.on;DATA.ideasOut=s.out}

/* l'idée va changer de fiche : l'ancienne, supprimée, ne doit pas reparaître seule dans « Écartés » */
function keepLinked(iid){const i=allIdeas().find(x=>x.id===iid);if(i&&i.prog&&PROG[i.prog]&&PROG[i.prog]._del)progSet("prog",i.prog,{prop:1})}

