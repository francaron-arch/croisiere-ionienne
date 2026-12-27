//~ Bas de chaque journée, en liste (#316) : propositions du jour et « Ajouter à … ».
/* ---------- bas de journée (#316) ----------
   En liste seulement. Sous chaque jour : les idées datées pas encore au programme, et une ligne pour en
   proposer une. Ces blocs ne sont pas des cartes (.card) : la carte, la place de lecture et le défilement
   les ignorent. Rien pour le visiteur (et « comme mes proches »), un téléphone non relié, ni après la
   croisière. Indépendant de « Propositions », coupé par défaut à bord. */
var JOURNEE_PRET=true; /* « var » : un dessin plus tôt que ce fichier voit « pas prêt » au lieu de planter */
const JOUR_OUVERT=new Set();
const jourCourt=d=>DAY[d].D.split(" ").slice(0,2).join(" ").toLowerCase();
/* « Près de » : les escales du jour, la nuit choisie d'avance, sinon la première */
function escalesDuJour(day){const d=eff(DAY[day]),L=seqOf(d).filter(id=>STOPS.some(s=>s.id===id));return{liste:L,choix:L.includes(d.night)?d.night:L[0]||""}}
function blocHtml(day,titre){const L=ideesDuJour(DATA.ideas,day,PROG,crewSur(),(DAYO[day]||{}).ordre),tout=JOUR_OUVERT.has(day),vus=tout?L:L.slice(0,3),j=jourCourt(day);
  let h=titre?'<h2 class="dh">'+esc(DAY[day].D)+'</h2>':"";
  if(L.length)h+='<p class="jt">Proposé pour '+esc(j)+' · pas encore au programme</p>'+vus.map((i,k)=>ligneRang(day,i.id,k,L.length,'<button class="ji" data-ji="'+i.id+'"><span class="k">'+ideaIco(i)+'</span><span><b>'+esc(i.t)+'</b>'+(i.by?'<small>par '+esc(mName(i.by))+'</small>':'')+'</span></button>')).join("")
    +(L.length>vus.length?'<button class="jp" data-jplus="'+day+'">'+(L.length-vus.length)+' autre'+(L.length-vus.length>1?'s':'')+'</button>':'')
    +(SYNC.pending.ideas&&!navigator.onLine?'<p class="jt">Sans réseau : ce qui est nouveau partira à son retour.</p>':'');
  return'<div class="jour" data-j="'+day+'">'+h+'<button class="ja" data-jadd="'+day+'">＋ Ajouter à '+esc(j)+'</button></div>'}
/* le skipper range les idées d'un jour (#332) : deux flèches par ligne dès qu'il y en a deux */
function ligneRang(day,id,k,n,ligne){if(!ISSK||n<2)return ligne;
  const f=(pas,signe,nom,off)=>'<button class="jm" data-jm="'+pas+'" data-id="'+id+'" data-jd="'+day+'" aria-label="'+nom+'"'+(off?" disabled":"")+'>'+signe+'</button>';
  return'<div class="jr">'+ligne+f(-1,"▲","Monter",!k)+f(1,"▼","Descendre",k===n-1)+'</div>'}
function monteIdee(day,id,pas){if(!ISSK||progLock())return;
  const ids=ideesDuJour(DATA.ideas,day,PROG,crewSur(),(DAYO[day]||{}).ordre).map(i=>i.id);
  progSet("days",day,{ordre:deplaceId(ids,id,pas)});blocsRefresh()}
/* pose les blocs dans la liste déjà dessinée ; en vue semaine, une journée sans carte garde son titre */
function poseBlocs(){if(!JOURNEE_PRET)return;cardsEl.querySelectorAll(":scope>.jour").forEach(x=>x.remove());
  if(!VUEON||!TK||VIS||S.top||PHASE()==="after")return;
  const C=cartes();if(!C.length)return;
  if(S.day){cardsEl.insertAdjacentHTML("beforeend",blocHtml(S.day));return}
  const plan=planJours(S.list.map(it=>it.k==="st"?jourDe(it.id):""),DAYS.map(d=>d.id));
  /* de la fin vers le début : deux journées posées après la même carte restent dans l'ordre */
  plan.slice().reverse().forEach(p=>C[p.apres].insertAdjacentHTML("afterend",blocHtml(p.day,p.vide)))}
/* redessine les seuls blocs sans déplacer la lecture (idée reçue d'un autre téléphone, prénom, « N autres ») */
function blocsRefresh(){if(!JOURNEE_PRET||!VUEON)return;
  /* une idée devenue spot ailleurs ajoute une fiche à la semaine : tout redessiner */
  if(!S.day&&!S.top&&cardsList().map(carteKey).join()!==S.list.map(carteKey).join()){renderCards(null,true);return}
  const haut=cardsEl.getBoundingClientRect().top,sel=x=>x.matches(".card")?'.card[data-i="'+x.dataset.i+'"]':'.jour[data-j="'+x.dataset.j+'"]';
  const a=[...cardsEl.querySelectorAll(":scope>.card,:scope>.jour")].find(x=>x.getBoundingClientRect().bottom>haut+60),dy=a&&a.getBoundingClientRect().top-haut,q=a&&sel(a);
  poseBlocs();const b=q&&cardsEl.querySelector(q);if(b)cardsEl.scrollTop+=b.getBoundingClientRect().top-haut-dy}
cardsEl.addEventListener("click",e=>{const t=e.target.closest("[data-jadd],[data-ji],[data-jplus],[data-jm]");if(!t)return;
  if(t.dataset.jm){monteIdee(t.dataset.jd,t.dataset.id,+t.dataset.jm);return}
  if(t.dataset.ji){openIdea(t.dataset.ji);return}
  if(t.dataset.jplus){JOUR_OUVERT.add(t.dataset.jplus);blocsRefresh();return}
  const day=t.dataset.jadd;needMe(()=>ideaForm({from:day,day,near:escalesDuJour(day).choix}))});
addEventListener("online",blocsRefresh);addEventListener("offline",blocsRefresh);
