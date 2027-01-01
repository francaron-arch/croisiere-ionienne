//~ Phases du voyage, idées du voyage, accueil et installation.
/* =====================================================================
   Phases du voyage et idées de l'équipage
   ===================================================================== */
/* Phase du voyage selon la date (ou ?phase=prep|soon|trip|after pour tester) : change la rubrique d'ouverture de l'espace équipage et les boutons de l'accueil. */
function PHASE(){const t=Date.now(),q=new URLSearchParams(location.search).get("phase");if(q)return q;const dep=departVoyage();return t<dep-10*864e5?"prep":t<dep?"soon":t<finVoyage()?"trip":"after"}
/* les idées pendant la préparation ; les résas et infos à l'approche, à bord et après */
const rubriqueUtile=()=>PHASE()==="prep"?"ideas":"docs";
IC.fork="M7 3v7M4.5 3v4a2.5 2.5 0 0 0 5 0V3M7 10v11M17 3c-2.2 0-3.5 2.3-3.5 5.5V13H17v8M17 3v18";
TY.resto={l:"Resto & bar",i:"fork"};
const ICAT={mouillage:["⚓","Mouillage","nuit"],plage:["🏖️","Plage, bain","bain"],resto:["🍽️","Resto","resto"],bar:["🍹","Bar, apéro","resto"],rando:["🥾","Balade, rando","rando"],visite:["🏛️","À visiter","visite"],autre:["✨","Autre","visite"]};
const PINK="#c5316a";
function ideaMk(toS,inV,boxes,place,lab,ppn){const out=[];if(S.placing||(ppn<7&&S.flt!=="idea"))return out;
  /* « Propositions » coupé = seulement le programme validé : les simples idées partent aussi (sinon celle qu'on vient
     d'ajouter reste là). Sauf si on filtre exprès sur les idées, ou sans bouton (visiteur, hors voyage). */
  if(!PROPS&&TK&&!VIS&&S.flt!=="idea")return out;
  DATA.ideas.forEach(i=>{if(i.la==null||ideaInProg(i,PROG)||i.stop)return;const p=toS(i.la,i.lo);if(!inV(p))return;const sel=S.sel==="idea:"+i.id,b={x:p[0]-10,y:p[1]-10,w:20,h:20};
    if(!sel&&ppn<30&&boxes.some(q=>hit(q,b)))return;boxes.push(b);const r=sel?12:9.5,em=(ICAT[i.cat]||ICAT.autre)[0];
    out.push('<g class="mk" data-id="idea:'+i.id+'" tabindex="0" role="button" aria-label="'+esc("Idée : "+i.t)+'"><circle class="hc" cx="'+p[0]+'" cy="'+p[1]+'" r="'+(r+9)+'"/>'+(sel?'<circle class="pulse" cx="'+p[0]+'" cy="'+p[1]+'" r="'+(r+7)+'" style="stroke:'+PINK+'"/>':'')+'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+r+'" style="fill:'+PINK+';stroke:#fff;stroke-width:2"/><text x="'+p[0]+'" y="'+(p[1]+.5)+'" font-size="'+(r*1.05)+'" text-anchor="middle" dominant-baseline="central" stroke-width="0">'+em+'</text></g>');
    if(ppn>26||sel){const t=i.t.length>28?i.t.slice(0,27)+"…":i.t,bb=place(p[0],p[1],t,11.5,r,sel,700);if(bb)lab.push('<text x="'+bb.x+'" y="'+(bb.y+bb.h/2)+'" dominant-baseline="central" font-size="11.5" font-weight="700" stroke-width="3" style="fill:#b02a5c;fill:light-dark(#b02a5c,#f58bb0)">'+esc(t)+'</text>')}});
  return out}
/* les pouces des seules personnes de la liste (#370) : champ « likes » (👍) ou « nons » (👎) */
const pouces=(i,champ)=>{const v=voixPresentes(i[champ],crewSur());return Object.keys(v).filter(k=>v[k])};
const likeN=i=>pouces(i,"likes").length;
const likeWho=i=>pouces(i,"likes").map(mName).join(", ");
function ideaNear(i){if(i.near&&BY[i.near])return BY[i.near].short;let best=null,bd=1e9;STOPS.forEach(s=>{const d=hav([s.la,s.lo],[i.la,i.lo]);if(d<bd){bd=d;best=s}});return best&&bd<4?best.short:""}
/* un seul bouton « Proposer » (#144), qui déplie le choix */
let PROPO=false;
/* Filtre par famille (#449) : à partir de 10 idées ; oublié en quittant la page, gardé après un vote. */
var IDF="";
const FAMILLES=[["manger","Manger et boire"],["baigner","Se baigner"],["marcher","Marcher et visiter"],["bateau","En bateau"],["autres","Autres"]];
const propoList=()=>'<div class="todo" id="propoL">'+[['data-a2="explore"',"🔎","Chercher un lieu","Restos, plages, balades près du parcours"],['data-a="newIdea"',"💡","Écrire une idée","Un nom, une photo, pourquoi ça vaut le coup"],['data-a="ideaMap"',"📍","Placer sur la carte","Touche l'endroit, puis décris-le"],['data-a="newStop"',"⚓","Une escale","Mouillage, port ou pause bain, à faire voter"]]
  .map(([a,i,t,d])=>'<button '+a+'><span class="k">'+i+'</span><div><b>'+t+'</b><span>'+d+'</span></div></button>').join("")+'</div>';
$("crewP").addEventListener("click",e=>{if(e.target.closest("[data-propo]")){PROPO=!PROPO;renderCrew();const b=$("crB").querySelector("[data-propo]");if(b)b.focus({preventScroll:true})}
  else if(e.target.closest("#propoL button")){PROPO=false;IDF=""}
  else if(e.target.closest("[data-tout]")){IDF="";renderCrew()}
  else if(e.target.closest("[data-ct],[data-cg]"))IDF=""},true);
$("crewP").addEventListener("change",e=>{if(e.target.id==="idf"){IDF=e.target.value;renderCrew()}}); /* le choix se replie pour la prochaine fois */
function tIdeas(){const TOUTES=DATA.ideas,N=TOUTES.length,compte=k=>TOUTES.filter(i=>familleIdee(i)===k).length;
  if(IDF&&(N<10||!compte(IDF)))IDF="";
  const L=TOUTES.filter(i=>!IDF||familleIdee(i)===IDF).sort((a,b)=>(ideaInProg(a,PROG)-ideaInProg(b,PROG))||(likeN(b)-likeN(a))||(b.at||0)-(a.at||0));
  let h='<h2>Les idées de l\'équipage</h2><p class="hint2">Un mouillage, une plage, un resto, une balade… Propose, et 👍 ce qui te tente : le skipper ajoute au programme les idées qui plaisent.</p><button class="btn main propo" data-propo aria-expanded="'+PROPO+'">＋ Proposer</button>';
  if(N>=10)h='<h2>Les idées de l\'équipage</h2><p class="hint2">Un mouillage, une plage, un resto, une balade… Propose, et 👍 ce qui te tente : le skipper ajoute au programme les idées qui plaisent.</p><div class="idbar"><button class="btn main propo" data-propo aria-expanded="'+PROPO+'">＋ Proposer</button><select id="idf" aria-label="Voir les idées"><option value="">Voir : Tout</option>'+FAMILLES.filter(f=>compte(f[0])).map(f=>'<option value="'+f[0]+'"'+(IDF===f[0]?" selected":"")+'>'+f[1]+' ('+compte(f[0])+')</option>').join("")+'</select></div>';
  h+=PROPO?propoList():"";
  if(IDF)h+='<p class="hint2 idn">'+L.length+' sur '+N+' <button class="btn s sm" data-tout>Tout voir</button></p>';
  h+=L.length?'<ul class="lst">'+L.map(i=>{const n=likeN(i),moi=retire()?null:ME,mine=moi&&i.likes&&i.likes[moi],near=ideaNear(i);
    const P=isProp(i);
    return'<li><button class="ib2" data-a="showIdea" data-id="'+i.id+'" aria-label="Voir l\'idée">'+ideaIco(i)+'</button><div class="tx" data-a="showIdea" data-id="'+i.id+'"><b>'+esc(i.t)+(ideaInProg(i,PROG)?' <span class="tagok">au programme ✓</span>':'')+'</b><span>'+esc([P?"Escale proposée : "+STOPL[i.stop]:ideaGenre(i),near?"près de "+near:"",i.day?DAY[i.day].d:"",i.by?"par "+mName(i.by):""].filter(Boolean).join(" · "))+'</span></div>'+voteHtml(n,nopeN(i),mine,!!moi&&!!i.nons[moi],'data-a="like" data-id="'+i.id+'"','data-a="nope" data-id="'+i.id+'"',true)+'</li>'}).join("")+'</ul>':'<div class="empty">Aucune idée pour l\'instant. Lance-toi !</div>';
  return h+outList(IDF)}
function ideasHere(o){if(!TK||isAct(o))return"";const L=DATA.ideas.filter(i=>!ideaInProg(i,PROG)&&(i.near===o.id||(!i.near&&i.la!=null&&hav([o.la,o.lo],[i.la,i.lo])<1.2)));
  return'<h3 class="sec">Idées de l\'équipage ici</h3><div class="pa" style="margin:0 0 8px"><button class="btn s sm" data-a3n="'+o.id+'">🔎 Chercher des idées autour</button></div>'+(L.length?'<div class="todo">'+L.map(i=>{return'<button data-a="showIdea" data-id="'+i.id+'"><span class="k" style="background:'+PINK+'">'+ideaIco(i)+'</span><div><b>'+esc(i.t)+'</b><span>'+esc(ideaGenre(i))+(likeN(i)?' · 👍 '+likeN(i):'')+(nopeN(i)?' · 👎 '+nopeN(i):'')+(i.by?' · par '+esc(mName(i.by)):'')+'</span></div></button>'}).join("")+'</div>':'')+'<div class="pa" style="margin:0 0 14px"><button class="btn s sm" data-a="newIdea" data-near="'+o.id+'">＋ Proposer un resto, une plage, une balade près d\'ici</button></div>'}
let IDR=null;
function openIdea(id){const i=DATA.ideas.find(x=>x.id===id);if(!i)return;S.sheetId=null;S.editing=false;EDR=null;DED=null;IDR=null;
  const n=likeN(i),moi=retire()?null:ME,mine=moi&&i.likes&&i.likes[moi],can=ISSK||i.by===ME,near=ideaNear(i);
  let h='<div style="--c:'+PINK+'"><figure class="hero2">'+(i.img&&(i.ex||okImg(i.img))?'<img src="'+esc(i.img)+'" alt="'+esc(i.ex&&PH[i.ex]?PH[i.ex].c:i.t)+'" data-zoom tabindex="0" role="button">'+(i.imgc?'<figcaption>Photo : '+esc(i.imgc)+'</figcaption>':''):'<div class="im" style="position:absolute;inset:0;background:linear-gradient(140deg,#f07aa3,#8c1f4b)"><div class="noph" style="font-size:64px">'+ideaIco(i)+'</div></div>')+'</figure><div class="sb">';
  h+='<div class="badges"><span class="bdg c" style="background:'+PINK+';color:#fff">'+(isProp(i)?"🗳 Escale proposée · "+esc(STOPL[i.stop]):"💡 Idée · "+esc(ideaGenre(i)))+'</span>'+(i.day?'<span class="bdg">'+esc(DAY[i.day].D)+'</span>':'')+(ideaInProg(i,PROG)?'<span class="bdg">Au programme ✓</span>':'')+'</div><h2 id="shT">'+esc(i.t)+'</h2><p class="lead">'+esc([near?"Près de "+near:"",i.by?"proposé par "+mName(i.by):""].filter(Boolean).join(", "))+'</p>'+(i.note?'<p>'+esc(i.note)+'</p>':'');
  if(i.url&&/^https:\/\//.test(i.url))h+='<p><a href="'+esc(i.url)+'" target="_blank" rel="noopener">Voir le lien ↗</a></p>';
  h+='<div class="envy">'+voteHtml(n,nopeN(i),mine,!!moi&&!!i.nons[moi],'data-a="like" data-id="'+i.id+'"','data-a="nope" data-id="'+i.id+'"')+'</div>'+(n?'<p class="hint2">👍 '+esc(likeWho(i))+'</p>':'')+(nopeN(i)?'<p class="hint2">👎 '+esc(pouces(i,"nons").map(mName).join(", "))+'</p>':'');
  if(isProp(i))h+='<div class="note">À vérifier avant d\'y aller : fond et tenue, abri du vent, profondeur (1,21 m de tirant d\'eau) et place pour 6,79 m de large.</div>';
  if(ISSK&&isProp(i))h+=retainPanel(i);
  else if(ISSK&&!ideaInProg(i,PROG))h+='<div class="skbar"><button class="btn sm skm" data-a="ideaProg" data-id="'+i.id+'">＋ Ajouter au programme</button></div>';
  if(can)h+='<div class="pa" style="margin:0 0 14px"><button class="btn s sm" data-a="editIdea" data-id="'+i.id+'">Modifier</button><button class="btn d sm" data-a="delIdea" data-id="'+i.id+'">Supprimer</button></div>';
  if(i.la!=null)h+=miniMap({id:"_idea",la:i.la,lo:i.lo,span:3,type:"bain",day:VOYAGE.roles.parDefaut}).replace("</svg>",'<circle cx="200" cy="115" r="11" style="fill:'+PINK+';stroke:#fff;stroke-width:2.5"/></svg>');
  $("shB").innerHTML=h+'</div></div>';closeCrew();$("sheet").classList.add("on");$("scrim").classList.add("on");$("sheet").scrollTop=0;
  if(i.la!=null){S.sel="idea:"+i.id;S.touched=false;goV(centerOn(i.la,i.lo,Math.max(5,Math.min(9,S.vb?S.vb.w:9))))}}
/* un seul choix de type (#119) ; le genre ne se demande que pour une simple idée */
const ideaHead=(d,stop)=>'<h2>'+(d.id?"Modifier":"Proposer")+(stop?" une escale":" une idée")+'</h2><p>'+(stop?"Tout l\'équipage la verra sur la carte et votera. Le skipper décide.":"L\'équipage et les proches qui ont le lien pourront la voir.")+'</p>'+(d.from&&d.day?'<p><b>Pour '+esc(jourCourt(d.day))+'</b></p>':'');
$("shB").addEventListener("change",e=>{const t=e.target;if((t.name!=="stop"&&t.name!=="day")||!t.closest("#ideaF"))return;
  const f=new FormData($("ideaF")),stop=f.get("stop")||"";
  $("ideaF").querySelectorAll("[data-genre]").forEach(x=>x.hidden=!!stop);$("shB").querySelector(".edh").innerHTML=ideaHead({...(IDR||{}),day:f.get("day")},stop)});
/* d.from : ouvert depuis le bas d'une journée (#316). Formulaire court : « Quoi », « Près de » (les escales du jour
   en tête), « Pourquoi » ; le reste se déplie. Jamais enregistré dans la base. */
function ideaForm(d){if(!d.id)usage("idee");quitNew();S.editing=true;IDR=d;const nearSel=STOPS.slice().sort((a,b)=>a.short.localeCompare(b.short,"fr"));
  const duJour=d.from?escalesDuJour(d.from).liste:[],court=!!d.from;
  if(court)nearSel.sort((a,b)=>duJour.includes(b.id)-duJour.includes(a.id));
  let h='<div class="edh">'+ideaHead(d,d.stop)+'</div><div class="edb"><form class="frm" id="ideaF">';
  if(d.id&&ideaInProg(d,PROG))h+='<div class="note" style="margin:0">Cette idée est déjà au programme : la modifier ici ne change pas le programme. Le skipper le fait depuis la fiche de l\'escale.</div>';
  h+='<label>Quoi<input name="t" maxlength="70" required value="'+esc(d.t||"")+'" placeholder="Ex. Taverne Spavento, à Kioni"></label>';
  const quoi=h;h="";
  h+='<label>Type</label><div class="tg2">'+[["","Juste une idée"]].concat(Object.entries(STOPL)).map(([k,l])=>'<label><input type="radio" name="stop" value="'+k+'"'+((d.stop||"")===k?" checked":"")+'>'+esc(l)+'</label>').join("")+'</div>';
  h+='<label>Quel jour<select name="day"><option value="">Peu importe</option>'+joursVoyage().map(k=>'<option value="'+k+'"'+(d.day===k?" selected":"")+'>'+esc(DAY[k].D)+'</option>').join("")+'</select></label>';
  /* « ancienne » = déjà enregistrée sans type : ce que dit la base, pas le formulaire en cours */
  const hid=d.stop?" hidden":"",o=d.id&&DATA.ideas.find(x=>x.id===d.id),genres=genresIdee(Object.keys(ICAT),o?o.stop?o.catAvant:o.cat:""),coche=genreCoche(genres,d.cat);
  h+='<label data-genre'+hid+'>Genre</label><div class="tg2" data-genre'+hid+'>'+genres.map(k=>'<label><input type="radio" name="cat" value="'+k+'"'+(coche===k?" checked":"")+'>'+ICAT[k][0]+' '+ICAT[k][1]+'</label>').join("")+'</div>';
  const reglages=h;h="";
  h+='<label>Pourquoi ça vaut le coup<textarea name="note" rows="3" maxlength="400" placeholder="Ce qu\'on en dit, le plat à prendre, l\'heure idéale…">'+esc(d.note||"")+'</textarea></label>';
  const pourquoi=h;h="";
  h+='<label>Lien (site, Google Maps, avis…)<input name="url" inputmode="url" value="'+esc(d.url||"")+'" placeholder="https://…"></label>';
  h+='<label>Photo (facultatif)</label><div class="phb"><input type="hidden" name="img" value="'+esc(d.img||"")+'"><input type="hidden" name="imgc" value="'+esc(d.imgc||"")+'"><div id="phPrev">'+phPrev(d.img,d.imgc)+'</div><div class="pa" style="margin-top:6px"><button type="button" class="btn s sm" data-ph="near">🖼️ Photos du coin</button><label class="btn s sm phup">📷 Ma photo<input type="file" accept="image/*" id="phFile" hidden></label>'+(d.img?'<button type="button" class="btn d sm" data-ph="none">Retirer</button>':'')+'</div><div id="phPick"></div></div>';
  const plus=h;h="";
  h+='<label>Près de quelle escale<select name="near"><option value="">—</option>'+nearSel.map(s=>'<option value="'+s.id+'"'+(d.near===s.id?" selected":"")+'>'+esc(s.short)+'</option>').join("")+'</select></label>';
  h+='<div class="note" style="margin:0">'+(d.la!=null?(o&&o.la===d.la&&o.lo===d.lo?'Position enregistrée ✓':'Position choisie sur la carte ✓'):'Sans position précise, l\'idée sera placée à côté de l\'escale choisie.')+' <button type="button" class="btn s sm" data-a="ideaPlace" style="margin-left:6px">'+(d.la!=null?"Déplacer":"Placer sur la carte")+'</button></div>';
  const lieu=h;
  h=quoi+(court?lieu+pourquoi+'<details class="plus"><summary>Plus de détails</summary>'+reglages+plus+'</details>':reglages+pourquoi+plus+lieu);
  h+='<div class="acts"><button type="button" class="btn s" data-a="ideaCancel">Annuler</button><button class="btn">'+(d.id?"Enregistrer":"Proposer")+'</button></div></form></div>';
  closeCrew();$("shB").innerHTML=h;$("sheet").classList.add("on");$("scrim").classList.add("on");$("sheet").scrollTop=0;
  if(!d.id)$("ideaF").insertAdjacentHTML("afterbegin",'<button type="button" class="btn s" data-a3="explore">🔎 Chercher un lieu (OpenStreetMap, Wikipédia)</button>')}
function readIdea(){const f=$("ideaF"),fd=new FormData(f);return{...IDR,t:String(fd.get("t")||"").trim(),cat:fd.get("cat")||"autre",note:String(fd.get("note")||"").trim(),url:String(fd.get("url")||"").trim(),img:String(fd.get("img")||"").trim(),imgc:String(fd.get("imgc")||"").trim(),near:fd.get("near")||"",stop:fd.get("stop")||"",day:fd.get("day")||""}}

/* Lien que l'appli ne peut pas garder : on le dit et la case, dépliée au besoin, garde la saisie (#385). Aussi pour la fiche du skipper. */
function lienRefuse(champ){const plus=champ.closest("details");if(plus)plus.open=true;champ.focus({preventScroll:true});champ.scrollIntoView({block:"center"}); /* au milieu : le message, en bas, ne la cache pas */
  toast("Ce lien ne peut pas être gardé : pas d'espace, de guillemets ni de < > dans l'adresse. Corrige-le ou vide la case.",6000)}
/* IDR est vidé dès l'envoi : un second toucher sur « Proposer » ne crée pas une seconde idée (#140) */
function saveIdea(){if(!IDR)return;const d=readIdea();if(!d.t){toast("Donne un nom à ton idée");return}
  const url=lienSaisi(d.url);if(url===null){lienRefuse($("ideaF").elements.url);return}
  /* lien enregistré mais illisible (la case est restée vide) : ne pas l'écraser en enregistrant autre chose (#385) */
  /* La base fait foi, pas le formulaire : un aller-retour par la carte y remplace IDR par la saisie, case vidée comprise. */
  const enBase=d.id&&DATA.ideas.find(x=>x.id===d.id),sansLien=!!enBase&&!url&&!enBase.url;d.url=url;
  if(d.img&&!okImg(d.img)){d.img="";d.imgc=""}
  if(d.stop&&d.day&&!joursEscale().includes(d.day)){toast("Une escale se propose "+plageEscale()+" : choisis un autre jour");return}
  if(d.stop&&d.la==null){toast("Pour une escale, place-la précisément sur la carte");return}
  if(d.la==null){const s=BY[d.near];if(!s){toast("Choisis une escale ou place l'idée sur la carte");return}d.la=+(s.la+0.003).toFixed(5);d.lo=+(s.lo+0.004).toFixed(5)}
  if(d.id&&!DATA.ideas.some(x=>x.id===d.id)){toast("Cette idée vient d'être écartée");return}
  needMe(()=>{const data={t:d.t,cat:genreEnregistre(d.stop,d.cat),note:d.note,url:d.url,img:d.img,imgc:d.img?d.imgc||"":"",near:d.near,la:d.la,lo:d.lo,stop:d.stop,day:jourIdee(d.stop,d.day)};
    if(sansLien)delete data.url;
    const garde=genreGarde(d.stop,d.cat,enBase||null);if(garde!==undefined)data.catAvant=garde; /* #224 */
    /* journal : le type et le jour seulement, jamais le texte ni le prénom */
    if(window.DBG)DBG.log(d.id?"idée modifiée":"idée ajoutée","type:"+(d.stop||"simple idée"),"jour:"+(data.day||"-"));
    if(d.id)ST.set("ideas",d.id,data,true);else{data.by=ME;data.at=now();data.likes={[ME]:true};d.id=ST.add("ideas",data);usage("idee_ok")}
    IDR=null;S.editing=false;toast(!navigator.onLine?"Gardée : elle sera partagée au retour du réseau":d.stop?"Merci ! À l'équipage de voter":"Merci ! L'idée est partagée");
    /* depuis une journée : on reste dans la liste, à la même place (#316) */
    /* l'idée neuve doit se voir : le jour s'ouvre en entier. Venu d'une recherche autour d'un point : on quitte le point, la liste revient */
    if(d.from){const attend=XP.from&&XP.brouillon&&XP.sale;JOUR_OUVERT.add(data.day);if(!attend)closeSheet();if(XP.pin)pinEnd();XP.from="";S.sel=null;blocsRefresh();draw();
      if(attend)rendreAttente();return}
    const id=d.id;setTimeout(()=>openIdea(id),150)})}
/* une autre idée attendait, mise de côté pour chercher un lieu : elle revient au lieu d'être abandonnée (#521).
   Son « Proposer » tombe sous le doigt qui vient d'envoyer : il reste sourd un instant (double toucher, #140). */
function rendreAttente(){xpReprend();const b=$("ideaF").querySelector(".acts .btn:not(.s)");b.disabled=true;setTimeout(()=>b.disabled=false,800);
  toast((navigator.onLine?"Idée partagée.":"Gardée pour le retour du réseau.")+" Voici celle qui attendait.",5000)}
function startIdeaPlacing(d){const s=BY[d.near],o=d.la!=null?{at:[d.la,d.lo]}:s?{seed:[+(s.la+0.003).toFixed(5),+(s.lo+0.004).toFixed(5)]}:{};
  startPlacing("Touche la carte à l'endroit de ton idée",(la,lo)=>{d.la=la;d.lo=lo;if(S.editing)SALE=true;ideaForm(d);voirPosition('[data-a="ideaPlace"]')},S.editing?()=>ideaForm(d):null,o)}
function onIdeaAction(t,e){const a=t.dataset.a,id=t.dataset.id;
  if(a==="newIdea"){needMe(()=>ideaForm({near:t.dataset.near||""}));return true}
  if(a==="ideaMap"){needMe(()=>{closeCrew();startIdeaPlacing({})});return true}
  if(a==="showIdea"){openIdea(id);return true}
  if(a==="showStop"){closeCrew();openSheet(id);return true}
  if(a==="restore"){restoreStop(id);return true}
  if(a==="retain"){retainIdea(id);return true}
  if(a==="newStop"){needMe(()=>ideaForm({stop:"nuit"}));return true}
  if((a==="like"||a==="nope"||a==="editIdea"||a==="ideaProg")&&!DATA.ideas.some(x=>x.id===id)){toast("Cette idée vient d'être écartée");return true}
  if(a==="like"||a==="nope"){if(!rebond(a+":"+id,e)){const revient=retire();needMe(()=>{const i=DATA.ideas.find(x=>x.id===id),m=a==="like"?"likes":"nons",on=revient||!(i[m]&&i[m][ME]),p={[m+"."+ME]:on};if(on){p[(a==="like"?"nons":"likes")+"."+ME]=false;usage("vote")}ST.upd("ideas",id,p);if($("sheet").classList.contains("on")&&!$("crewP").classList.contains("on"))setTimeout(()=>openIdea(id),60)})}return true}
  /* une escale s'ouvre sur son genre d'origine (#224) : repassée en simple idée, il est déjà coché */
  if(a==="editIdea"){const i=DATA.ideas.find(x=>x.id===id);ideaForm({...i,cat:i.catAvant||i.cat});return true}
  if(a==="delIdea"){if(confirm("Supprimer cette idée ? Elle ira dans « Écartés », d'où tu pourras la remettre.")){ST.upd("ideas",id,{del:now()});closeSheet();S.sel=null;draw();toast("Idée écartée")}return true}
  if(a==="restoreIdea"){const i=DATA.ideasOut.find(x=>x.id===id);if(i&&(ISSK||(ME&&i.by===ME))){ST.upd("ideas",id,{del:null});toast("Idée remise")}return true}
  if(a==="restoreSpot"){restoreSpot(id);return true}
  if(a==="ideaPlace"){const d=readIdea();startIdeaPlacing(d);return true}
  if(a==="ideaCancel"){if(!quitSheet())return true;IDR=null;S.editing=false;closeSheet();return true}
  if(a==="ideaProg"){if(progLock())return true;const i=DATA.ideas.find(x=>x.id===id),c=ICAT[i.cat]||ICAT.autre;const day=i.day||(i.near?dayOf(i.near):VOYAGE.roles.parDefaut);
    openEditor(null,{type:c[2],name:i.t,short:i.t.length>22?i.t.slice(0,21)+"…":i.t,pitch:i.note?i.note.split(/[.!?]/)[0]:"",desc:i.note||"",la:i.la,lo:i.lo,day,near:i.near||"",when:"",tip:i.url?"Lien : "+i.url:""});EDR.isNew=true;EDR.fromIdea=id;return true}
  return false}
/* branchements idées */
$("crewP").addEventListener("click",e=>{const t=e.target.closest("[data-a]");if(t&&["newIdea","ideaMap","showIdea","like","nope","newStop","restore","showStop","restoreIdea","restoreSpot"].includes(t.dataset.a)){e.stopImmediatePropagation();onIdeaAction(t,e)}},true);
$("shB").addEventListener("click",e=>{const t=e.target.closest("[data-a]");if(t&&/^(newIdea|showIdea|like|nope|retain|editIdea|delIdea|ideaPlace|ideaCancel|ideaProg)$/.test(t.dataset.a)){e.stopImmediatePropagation();onIdeaAction(t,e)}},true);
$("shB").addEventListener("submit",e=>{if(e.target.id==="ideaF"){e.preventDefault();e.stopImmediatePropagation();saveIdea()}},true);
$("ideaB").onclick=()=>{if(!TK){openCrew("crew");return}needMe(()=>startIdeaPlacing({}))};
/* accueil selon la phase */
/* rejoué par ctaJour (accueil.js) : l'appli restée ouverte à la fin de la croisière change de bouton (#502) */
/* un voyage à venir sans aucune escale (#549) : le skipper voit par quoi commencer, l'équipage qu'il s'en occupe */
function accVide(){return!VIS&&!window.DEMO&&typeof CO!=="undefined"&&!!(CO&&CO.f)&&/prep|soon/.test(PHASE())&&Object.values(BY).every(s=>s.type==="base")}
function ctaPhase(){const p=PHASE(),go=$("goB"),arrow=go.querySelector("svg");
  const lbl={prep:"Découvrir le programme",soon:"Découvrir le programme",trip:"Embarquer",after:"Revivre la croisière"}[p];
  go.textContent=(accVide()&&ISSK?"Préparer le programme":lbl)+" ";if(arrow)go.appendChild(arrow);
  /* après la croisière, « Revivre la croisière » ouvre le carnet (#315) */
  if(p==="after"&&TK&&!VIS)go.onclick=()=>goCarnet()}
ctaPhase();


/* =====================================================================
   Retour à l'accueil, installation
   ===================================================================== */
function goHome(){if(!quitSheet())return;
  if(MN)mnFerme(); /* une manœuvre en attente sous « Urgences » reviendrait par-dessus l'accueil (#585) */
  /* depuis un panneau, l'accueil doit le couvrir tout de suite : avec le fondu, on voyait la carte un instant */
  const sp=$("splash"),sec=$("crewP").classList.contains("on")||$("infoP").classList.contains("on");
  if(sec){sp.style.transition="none";sp.classList.remove("off");void sp.offsetWidth;sp.style.transition=""}
  VENU=false;
  if(S.placing)endPlacing();closeSheet();closeInfo();closeCrew();navFerme();usFerme();if(presBloque())presReprend();$("whoM").classList.remove("on");$("nvM").classList.remove("on");$("instM").classList.remove("on");plusFerme();$("scrim").classList.remove("on");
  sp.classList.remove("off");startSlides();updInst();renderTodo();ctaJour();if(typeof accDessine==="function")accDessine();snap()}
document.addEventListener("click",e=>{const h=e.target.closest("[data-home]");if(h){e.preventDefault();e.stopPropagation();goHome()}},true);
const isStandalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
/* le bouton de « Plus » et le grand bouton de l'accueil : visibles tant que l'appli n'est pas ouverte depuis son icône.
   Su dès l'ouverture, donc rien ne bouge ensuite sous le doigt (#420). La démo ne s'installe pas. */
function updInst(){const h=isStandalone()||!!window.DEMO;for(const id of ["goInst","instB"]){const b=$(id);if(b)b.hidden=h}
  $("instBan").hidden=!bandeauInstall({installee:isStandalone(),demo:!!window.DEMO,visiteur:!!VIS,ferme:IBFERME})}
/* le bandeau du haut (#635) : fermé (croix, ou installation acceptée) jusqu'à la prochaine ouverture ; rien n'est gardé sur le téléphone */
var IBFERME;
function ibFerme(){IBFERME=true;updInst()}
function doInstall(){if(DEFERRED){const d=DEFERRED;DEFERRED=null;d.prompt();d.userChoice.then(r=>{if(r&&r.outcome==="accepted"&&(IBFERME=true))toast("C'est installé : l'icône est sur ton écran d'accueil");updInst();renderCrew()}).catch(()=>{});return}openInstHelp()}
function openInstHelp(){const ua=navigator.userAgent,ios=/iphone|ipad|ipod/i.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1),android=/android/i.test(ua),safari=ios&&!/crios|fxios|edgios/i.test(ua);
  let steps;
  if(ios)steps=['Touche le bouton <b>Partager</b> <span class="kb">⬆︎</span> '+(safari?'en bas de Safari':'du navigateur'),'Fais défiler et choisis <b>« Sur l\'écran d\'accueil »</b>','Touche <b>Ajouter</b> : l\'icône du voilier apparaît'];
  else if(android)steps=['Touche le menu <span class="kb">⋮</span> en haut à droite de Chrome','Choisis <b>« Installer l\'application »</b> (ou « Ajouter à l\'écran d\'accueil »)','Confirme : l\'icône du voilier apparaît'];
  else steps=['Clique sur l\'icône d\'installation <span class="kb">⊕</span> à droite de la barre d\'adresse','Ou menu du navigateur › <b>« Installer Kairos »</b>'];
  let h='<h2>Installer l\'appli</h2><p>Une icône sur ton écran d\'accueil, et la carte, le programme et les photos marchent même sans réseau.</p><ol class="steps">'+steps.map(x=>'<li>'+x+'</li>').join("")+'</ol>';
  if(ios&&TK)h+='<p class="hint2">Sur iPhone, l\'appli installée ne connaît pas encore ton invitation : copie ton lien maintenant, et colle-le sur son accueil, avec « Coller mon lien ».</p><button class="btn s" data-a="instCopy" style="width:100%;margin-bottom:8px">Copier mon lien d\'invitation</button>';
  h+='<button class="btn" data-a="instOk" style="width:100%">OK</button>';
  $("instD").innerHTML=h;$("instM").classList.add("on")}
$("instM").addEventListener("click",e=>{const t=e.target.closest("[data-a]");if(e.target===$("instM")||(t&&t.dataset.a==="instOk")){$("instM").classList.remove("on");return}
  if(t&&t.dataset.a==="instCopy"){copy(ISSK&&SKC?skLink():crewLink());toast(ISSK?"Lien skipper copié":"Lien d'invitation copié")}});
$("goInst").onclick=doInstall;$("instB").onclick=doInstall;$("ibGo").onclick=doInstall;$("ibX").onclick=ibFerme;
addEventListener("appinstalled",()=>{DEFERRED=null;ibFerme();toast("C'est installé : l'icône est sur ton écran d'accueil")});
updInst();


/* accueil : jour du voyage, nouveautés à préparer */
function todayDay(){return jourLe(new Date())||null}

