//~ Carnet raconté : « Notre semaine », la page d'un jour, leurs cartes et la publication en série (#315).
/* ---------- où l'on est dans le carnet ----------
   "" : la semaine ; un identifiant de jour : sa page ; "relire" : les propositions en attente.
   « retour » d'Android revient à la semaine (LAYERS, fermer.js). */
let CNVUE="",CNSERIE="";
const cnDansUneVue=()=>!!CNVUE&&$("carnetP").classList.contains("on");
/* La feuille d'ajout masque le carnet. CNRANGE : mise de côté avec sa saisie, qui reste sur le téléphone. */
let CNRANGE=false,CNRAISON="";
const cnSaisie=()=>!!(CNE.text||CNE.img||CNE.imgs.length||CNP);
const cnFeuille=()=>!CNRANGE&&(CNW||cnSaisie());
const cnFeuilleVue=()=>cnFeuille()&&$("carnetP").classList.contains("on");
/* « ‹ Voir le carnet » et « retour » : la saisie d'un ajout est gardée ; une correction abandonnée se confirme */
function cnRanger(){CNGPS=null; /* rouverte plus tard, la feuille relit la position */
  if(CNE.edit){if(cnDirty()&&!confirm(QUIT_MSG))return;cnReset()}else if(cnSaisie())CNRANGE=true;else cnReset();renderCrew()}
function cnAller(v){CNVUE=v;CNH=null;renderCrew();renderCarnet();const p=$("infoP");p.scrollTop=0;$("carnetP").scrollTop=0;syncHist()}
/* ---------- lieux et photos ---------- */
const cnStops=d=>seqOf(eff(DAY[d])).map(id=>BY[id]).filter(o=>o&&!isAct(o));
const cnNum=d=>DAY[d].D.split(" ")[1]; /* le numéro du jour, samedi du retour compris */
const cnNoms=d=>cnStops(d).map(o=>o.short||o.name).join(" · ");
const cnMilles=L=>Math.round(L.reduce((s,d)=>s+dayLen(eff(DAY[d])),0));
/* Une photo du lieu n'est jamais présentée comme la nôtre : elle porte sa mention et son crédit. */
function cnPhotoLieu(k,cls){const src=img(k);if(!src)return"";const c=phm(k);
  return'<figure class="'+cls+'"><img src="'+esc(src)+'" alt="'+esc(c.c)+'" loading="lazy" decoding="async"><figcaption>Photo du lieu'+(c.a?' · '+esc(c.a):'')+'</figcaption></figure>'}
/* ---------- carte ----------
   La route prévue et les lieux numérotés, sur le même trait de côte que la carte (hors ligne). */
let CNTERRE="";
const cnTrace=pts=>pts.map((p,i)=>{const q=P(p[0],p[1]);return(i?"L":"M")+q[0].toFixed(2)+" "+q[1].toFixed(2)}).join("");
function cnCarte(jours,reperes,label){
  const segs=jours.flatMap(d=>eff(DAY[d]).segs).filter(k=>ROUTES[k]);
  const pts=segs.flatMap(k=>ROUTES[k]).concat(reperes.map(r=>[r.o.la,r.o.lo])).map(p=>P(p[0],p[1]));
  if(!pts.length)return"";
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
  let x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  /* cadre au format 4/3, avec une marge, et jamais trop serré */
  const w=Math.max((x1-x0)*1.25,(y1-y0)*1.25*4/3,6),h=w*3/4,cx=(x0+x1)/2,cy=(y0+y1)/2,r=w/28;
  if(!CNTERRE)CNTERRE=LAND.map(l=>'<path class="landp" d="'+cnTrace(l)+'Z" vector-effect="non-scaling-stroke"/>').join("");
  return'<svg class="cncarte" viewBox="'+(cx-w/2).toFixed(2)+' '+(cy-h/2).toFixed(2)+' '+w.toFixed(2)+' '+h.toFixed(2)+'" role="img" aria-label="'+esc(label)+'"><rect x="'+(cx-w/2)+'" y="'+(cy-h/2)+'" width="'+w+'" height="'+h+'" style="fill:var(--sea)"/>'+CNTERRE+
    segs.map(k=>'<path class="cnroute" style="stroke:'+segCol(k)+'" vector-effect="non-scaling-stroke" d="'+cnTrace(ROUTES[k])+'"/>').join("")+
    reperes.map((x,i)=>{const q=P(x.o.la,x.o.lo);
      /* deux nuits au même endroit (le 21 et la veille du retour) : côte à côte */
      q[0]+=reperes.slice(0,i).filter(y=>y.o===x.o).length*r*1.9;return'<circle cx="'+q[0]+'" cy="'+q[1]+'" r="'+r+'" style="fill:'+x.c+';stroke:#fff;stroke-width:2" vector-effect="non-scaling-stroke"/><text x="'+q[0]+'" y="'+(q[1]+r*.36)+'" text-anchor="middle" font-size="'+r+'" font-weight="800" style="fill:'+texteSur(x.c)+'">'+esc(x.n)+'</text>'}).join("")+'</svg>'}
/* ---------- propositions ---------- */
const cnProps=d=>DATA.carnetp.filter(x=>!d||x.day===d);
function cnActions(x){return ISSK?cnBtn("pub",x.id,"Publier"," s skm")+cnBtn("edit",x.id,"Modifier"," s")+cnBtn("no",x.id,"Écarter"," s skm"):cnCanEdit("carnetp",x)?cnBtn("edit",x.id,"Modifier"," s")+cnBtn("no",x.id,"Retirer"," s"):""}
/* au-delà, les photos en attente alourdiraient l'écran : les suivantes viennent quand on en a traité */
const CNMONTRE=20;
/* les siennes d'abord : au-delà de la limite, un équipier ne verrait pas celle qu'il vient d'envoyer */
const cnVisibles=d=>{const L=cnProps(d),moi=x=>!ISSK&&x.by===ME;return L.filter(moi).concat(L.filter(x=>!moi(x))).slice(0,CNMONTRE)};
function cnListeProps(d){const L=cnProps(d);if(!L.length)return"";
  return'<h3>Propositions</h3>'+(L.length>CNMONTRE?'<p class="hint2">Les '+CNMONTRE+' premières sur '+L.length+'.</p>':'')+(ISSK&&(L.length>1||CNSERIE)?'<button class="btn skm" data-cn="pubtout" data-id="'+esc(d||"")+'"'+(CNSERIE?" disabled":"")+'>'+(CNSERIE?"⏳ "+esc(CNSERIE):"Publier les "+Math.min(L.length,CNMONTRE))+'</button>':'')+
    cnVisibles(d).map(x=>'<div class="cnp"><b>'+esc(dayName(x.day))+'</b>'+cnEntry(x,cnActions(x))+'</div>').join("")}
/* Une à une, pour voir où l'on en est : ce qui ne part pas reste en attente. */
async function cnPublierTout(d){if(CNPUB||CNSERIE)return;
  /* seulement celles qu'on a sous les yeux : rien n'est publié sans avoir été montré */
  const ids=cnVisibles(d).map(x=>x.id);
  if(!navigator.onLine){toast("Il faut du réseau pour publier : les "+ids.length+" propositions restent en attente.",5000);return}
  let ok=0;CNRAISON="";
  for(const id of ids){CNSERIE=ok+" sur "+ids.length+" publiées";renderCrew();
    const r=await cnPublish(id,true);if(r==="ok")ok++;else if(r==="reseau")break}
  CNSERIE="";toast(ok===ids.length?ok+" propositions publiées":(CNRAISON?CNRAISON+" ":"")+ok+" sur "+ids.length+" publiées"+(cnProps(d).length?" : les autres restent en attente":""),7000);renderCrew()}
/* ---------- la semaine ---------- */
const cnDuJour=d=>DATA.carnet.filter(x=>x.day===d);
/* « 21 – 28 août 2027 », d'après les fiches du voyage */
const cnDates=()=>periodeVoyage("–");
function cnTuile(d){const L=cnDuJour(d),x=L.find(y=>y.img),w=DATA.wx[d],j=DAY[d];
  return'<button class="cnjour'+(x?"":" lieu")+'" data-cn="jour" data-id="'+d+'">'+(x?'<img src="'+esc(x.img)+'" alt="" loading="lazy">':img(eff(j).ph)?'<img src="'+esc(img(eff(j).ph))+'" alt="" loading="lazy"><i>Photo du lieu'+(phm(eff(j).ph).a?' · '+esc(phm(eff(j).ph).a):'')+'</i>':'')+
    (w?'<em>'+WMO(w.code)+' '+w.t+'° · '+wxVent(w)+' nd max</em>':'')+'<b>'+esc(j.D.replace(/ [^ ]+$/,""))+'</b><span>'+esc(cnNoms(d))+(L.length?' · '+L.length+(L.length>1?' souvenirs':' souvenir'):'')+'</span></button>'}
function cnSemaine(){const ici=cnBtnIci();const x=DATA.carnet.find(y=>y.img),mn=cnMilles(joursVoyage());
  const reperes=joursVoyage().map(d=>{const n=eff(DAY[d]).night;return n&&BY[n]?{o:BY[n],c:DAY[d].c,n:cnNum(d)}:null}).filter(Boolean);
  let h=(x?'<figure class="cnhero"><img src="'+esc(x.img)+'" alt="">':cnPhotoLieu(eff(DAY[joursVoyage()[0]]).ph,"cnhero").replace("</figure>",""))+'<div><h2>Notre semaine</h2><span>'+esc(cnDates())+(mn?' · ≈ '+mn+' milles au programme':'')+'</span></div></figure>';
  if(!DATA.carnet.length&&!WXE)h+='<div class="empty">Le carnet se remplira pendant la croisière.</div>';
  h+=ici+cnGraphe();
  h+=cnCarte(joursVoyage(),reperes,"La route prévue pour la semaine");
  /* sous les jours, seul le skipper garde la ligne météo et ses boutons : l'équipage a le graphe */
  joursVoyage().forEach(d=>{h+=cnTuile(d);if(WXE&&WXE.day===d||ISSK&&(cnDuJour(d).length||DATA.wx[d]))h+=wxLine(d)});
  const n=DATA.carnetp.length;
  h+=n>6?'<button class="btn s" data-cn="relire">Propositions en attente ('+n+')</button>':cnListeProps("");
  return h}
/* ---------- un jour ---------- */
/* La frise tient sur une ligne qui défile (#473) : après le dessin, le jour ouvert est amené au milieu. */
function friseCale(){document.querySelectorAll(".cnfrise").forEach(n=>{const b=n.querySelector(".on");if(b)n.scrollLeft=b.offsetLeft-(n.clientWidth-b.offsetWidth)/2})}
function cnPage(d){setTimeout(friseCale);const j=DAY[d],L=cnDuJour(d),x=L.find(y=>y.img),stops=cnStops(d),mn=cnMilles([d]),plus=cnAjoutes(d,stops);
  let h='<nav class="cnfrise" aria-label="Les jours">'+joursVoyage().map(k=>'<button data-cn="jour" data-id="'+k+'"'+(k===d?' class="on" aria-current="true"':'')+' aria-label="'+esc(DAY[k].D)+'"><small>'+esc(DAY[k].D.slice(0,2))+'</small>'+cnNum(k)+(cnDuJour(k).length?'<i></i>':'')+'</button>').join("")+'</nav>'+
    '<button class="btn s sm" data-cn="semaine">‹ La semaine</button>'+
    (x?'<figure class="cnhero cne" data-cnid="'+esc(x.id)+'" tabindex="0" role="button" aria-label="Ouvrir la photo du jour"><img src="'+esc(x.img)+'" alt="Photo du '+esc(dayName(d))+'">':cnPhotoLieu(eff(j).ph,"cnhero").replace("</figure>",""))+'<div><h2>'+esc(j.D)+'</h2><span>'+esc(cnNoms(d))+'</span></div></figure>'+
    '<p class="cnprogj">Au programme'+(mn?' · ≈ '+mn+' milles':'')+' : '+esc(cnNoms(d)||"rien de noté")+'</p>'+cnMeteoJour(d);
  h+=L.filter(y=>y.text).map(y=>'<article class="cne cnq" data-cnid="'+esc(y.id)+'" tabindex="0" role="button" aria-label="Ouvrir ce souvenir"><p>« '+esc(y.text)+' »</p><small>'+esc(y.by?mName(y.by):"")+'</small>'+(cnAttend(y.id)?'<small class="cnatt">⏳ à envoyer</small>':'')+'</article>').join("");
  const ph=L.filter(y=>y.img);
  if(ph.length)h+='<div class="cngrille">'+ph.map(y=>'<button class="cne" data-cnid="'+esc(y.id)+'" aria-label="Ouvrir la photo'+(y.by?' de '+esc(mName(y.by)):'')+'"><img src="'+esc(y.img)+'" alt="Photo du '+esc(dayName(d))+'" loading="lazy">'+(cnAttend(y.id)?'<small class="cnatt">⏳</small>':'')+'</button>').join("")+'</div>';
  if(!L.length&&!cnProps(d).length)h+='<div class="empty">Rien de '+esc(j.D.split(" ")[0].toLowerCase())+' pour l\'instant. La première photo fera la couverture de la journée.</div>';
  h+=(d===cnAujourdhui()?cnBtnIci():"")+cnCarte([d],stops.map((o,i)=>({o,c:j.c,n:String(i+1)})).concat(plus.map(o=>({o,c:"#c0392b",n:"+"}))),"La route prévue ce jour-là");
  h+=stops.map((o,i)=>'<div class="cnlieu">'+cnPhotoLieu(o.ph,"cnhero")+'<b>'+(i+1)+'. '+esc(o.name)+'</b><span>'+esc([o.when,o.pitch].filter(Boolean).join(" · "))+'</span></div>').join("");
  h+=plus.map(o=>'<div class="cnlieu">'+cnPhotoLieu(o.ph,"cnhero")+'<b>＋ '+esc(o.name)+'</b><span>Nous y étions, hors programme.</span></div>').join("");
  return h+cnNotes(d)+cnBord(d)+cnListeProps(d)}
/* le corps du carnet, hors feuille d'ajout */
/* La météo en cours de saisie suit d'une vue à l'autre : cachée, elle serait perdue sans question. */
function cnRecit(){return(WXE&&CNVUE&&CNVUE!==WXE.day?wxForm(WXE.day):"")+cnVue()}
function cnVue(){if(CNVUE==="relire")return'<button class="btn s sm" data-cn="semaine">‹ La semaine</button>'+(cnListeProps("")||'<div class="empty">Plus rien à relire.</div>');
  return CNVUE&&DAY[CNVUE]?cnPage(CNVUE):cnSemaine()}
