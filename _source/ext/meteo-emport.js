//~ Météo à emporter (#570) : télécharger tout le voyage, réponses en tête, jour par jour, prévisions gardées.
//~ Sommaire : rangement · lieux · télécharger · les réponses · ce qui est prêt · jour par jour · page et gestes.
/* Les prévisions gardées vivent dans un cache à part, hors des préfixes que sw.js efface et distinct en recette
   (même adresse de site) : la mémoire pleine s'y voit (erreur franche) et ne menace pas le programme hors ligne.
   Rien pour le visiteur ni la démo. Les calculs sont dans core.js (mt…). */
const EMP={cle:"",L:[],vu:0,run:null,msg:"",ouvert:false};
const EMP_CACHE=window.RECETTE?"meteo-ion27rec":"meteo-ion27";
/* ce qui s'ajoute à la météo emportée (la carte du vent, meteo-carte.js) : après un téléchargement, et sous la page */
const EMP_APRES=[],EMP_BLOCS=[],EMP_LUS=[];
const emportActif=()=>!VIS&&!window.DEMO&&!!window.caches&&!!TK;

/* ---------- rangement ---------- */
const emportAdresse=cle=>"meteo/"+encodeURIComponent(cle);
async function emportLire(cle){try{const r=await(await caches.open(EMP_CACHE)).match(emportAdresse(cle));const L=r?await r.json():[];return Array.isArray(L)?L.map(mtValide).filter(Boolean):[]}catch(_){return[]}}
async function emportEcrire(cle,L){await(await caches.open(EMP_CACHE)).put(emportAdresse(cle),new Response(JSON.stringify(L)))}
/* Effacer la météo d'un voyage : un téléchargement en cours est d'abord arrêté, pour qu'il ne réécrive pas après.
   Aussi les entrées « <clé>/… » (la carte, ou tous les voyages passés d'un compte). Les notes ion27:met: du voyage partent avec ses autres notes (coRetire). */
async function emportOte(cle){if(typeof carvOublie==="function")carvOublie(cle);if(EMP.run&&(EMP.run.cle===cle||EMP.run.cle.startsWith(cle+"/")))EMP.run.stop=true;if(EMP.cle===cle){EMP.L=[];EMP.vu=0}
  try{const c=await caches.open(EMP_CACHE),a=new URL(emportAdresse(cle),location.href).href;
    for(const k of await c.keys())if(k.url===a||k.url.startsWith(a+"%2F"))await c.delete(k)}catch(_){/* pas de cache : rien n'y est */}}

/* ---------- les lieux du voyage ---------- les escales de tous les jours, avec leur date */
function emportLieux(){const L=[];DAYS.forEach(d=>{const le=dateDuJour(d.id);d.stops.forEach(id=>{const o=BY[id];if(o&&NAV_T.includes(o.type))L.push({id,nom:o.short||o.name,la:o.la,lo:o.lo,jour:le})})});return L}
const emportAuj=()=>mtIci(Date.now(),VOYAGE.fuseau).date;
const emportChoix=()=>mtChoisit(emportLieux(),emportAuj());

/* ---------- télécharger ---------- tout ou rien : une réponse incomplète ne change rien */
async function emportDemande(url){const a=new AbortController(),t=setTimeout(()=>a.abort(),20000);
  try{const r=await fetch(url,{signal:a.signal});if(!r.ok)throw new Error("météo "+r.status);return await r.json()}finally{clearTimeout(t)}}
const EMP_VENT="temperature_2m,weather_code,precipitation_probability,wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=kn",EMP_VAGUES="wave_height,wave_direction,wave_period,sea_surface_temperature",EMP_COURANT=",ocean_current_velocity,ocean_current_direction";
/* La mer et le courant. Un service qui refuserait le courant ne fait pas perdre la mer : elle est redemandée seule. */
const emportMer=(q,demande)=>{const u="https://marine-api.open-meteo.com/v1/marine?"+q+"&cell_selection=sea&hourly="+EMP_VAGUES;/* redemandée sur un refus seulement : un service muet ne fait pas attendre deux fois */
  return demande(u+EMP_COURANT).catch(e=>{if(/^météo 400/.test(e&&e.message))return demande(u);throw e})};
/* les sources, dites à l'écran (#692). Le courant vient d'un modèle à 8 km : à ne pas suivre près des côtes. */
const EMP_SOURCE="Vent : Open-Meteo (modèle choisi selon la zone). Mer : Open-Meteo Marine.",EMP_SOURCE_COURANT="Courants : modèle SMOC de Météo-France (Copernicus Marine), maille de 8 km, marées comprises : peu fiable près des côtes et dans les forts courants de marée. Il ne remplace pas l'atlas des courants.";
const emportKn=c=>String(c.kn).replace(".",",")+" nd"+(c.dir===null?"":" vers "+dirTxt(c.dir));
/* Pour l'alerte d'abri de la fiche de nuit et le carnet, qui veulent chaque heure : la copie habituelle (ion27:met:),
   pour les nuits que la prévision couvre. Rend faux si le téléphone n'a pas tout enregistré. */
function emportNuits(A,M,lieux,t){const auj=emportAuj(),fin=mtPlus(auj,MT_JOURS-1);let ok=true;
  DAYS.forEach(d=>{const le=dateNuit(d.id),o=BY[d.night];if(!o||!le||le<auj||le>fin)return;const i=lieux.findIndex(x=>x.id===d.night);if(i<0||!metOk(A[i]))return;
    LS.set("ion27:met:"+o.id,JSON.stringify({t,p:metPos(o),a:{hourly:A[i].hourly},m:M[i]&&M[i].hourly?{hourly:M[i].hourly,hourly_units:M[i].hourly_units}:null}));
    const c=metStored(o);if(!c||c.t!==t)ok=false});
  return ok}
async function emportTelecharger(){if(EMP.run||!emportActif())return;
  if(navigator.onLine===false){EMP.msg="Il faut du réseau. Rien n'a changé.";emportDessine();return}
  const run={cle:TK,stop:false};EMP.run=run;EMP.msg="";emportDessine();
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
    const lieux=emportChoix().pris;if(!lieux.length){EMP.msg="Aucun lieu à télécharger dans ce programme.";return}
    const q=mtQuery(lieux,VOYAGE.fuseau,3);
    const[a,m]=await Promise.all([emportDemande("https://api.open-meteo.com/v1/forecast?"+q+"&hourly="+EMP_VENT),
      emportMer(q,emportDemande).catch(()=>null)]);
    const t=Date.now(),p=mtPrevision(lieux,a,m,t,VOYAGE.fuseau);if(!p)throw new Error("météo incomplète");
    const avant=await emportLire(run.cle);if(mtMerPerdue(m,avant,emportAuj()))throw new Error("météo sans mer");
    const L=mtGarde(avant,p);if(run.stop)return;
    await emportEcrire(run.cle,L);if(run.stop){await emportOte(run.cle);return}
    EMP.L=L;EMP.vu=0;
    /* l'alerte des nuits d'abord : la carte et son image, plus lentes, ne la retardent pas */
    const nuits=emportNuits([].concat(a),m?[].concat(m):[],lieux,t);run.t=t;
    for(const f of EMP_APRES)await f(run,lieux,VOYAGE.fuseau); /* un ajout qui rate n'annule pas les lieux */
    if(run.stop)return;
    if(run.msg)EMP.msg=run.msg;
    if(!nuits)EMP.msg="Prévisions gardées, sauf pour l'alerte de vent des nuits : la mémoire du téléphone est pleine.";
    else if(!run.msg)toast("Météo emportée : elle se lit sans réseau",4000);
    renderMeteo()} /* le tableau heure par heure montre aussi la nouvelle prévision */
  catch(e){console.warn("météo à emporter",e);EMP.msg=e&&e.message==="météo sans mer"?"La mer n'est pas arrivée : rien n'a changé, réessaie.":e&&e.name==="QuotaExceededError"?"Pas assez de place sur ce téléphone : rien n'a été enregistré.":"Le téléchargement n'est pas arrivé au bout : rien n'a changé, réessaie."}
  finally{if(EMP.run===run)EMP.run=null;emportDessine();if(typeof vyMtDessine==="function")vyMtDessine()}}

/* ---------- les réponses ---------- */
const emportQuand=t=>metAge(t,Date.now()).text;
const emportLieuDe=(p,o)=>p&&p.l.find(x=>x.id===o.id&&x.p===mtPos(o.la,o.lo));
/* La source affichée pour un lieu : la prévision ancienne qu'on a ouverte, sinon la plus récente entre la
   dernière gardée et la copie que la page vient de recevoir. */
function emportSource(o){const g=EMP.L[EMP.vu];
  if(EMP.vu>0){const l=emportLieuDe(g,o);return l?{t:g.t,l}:null}
  const l=emportLieuDe(g,o),c=metStored(o);
  /* la copie de la page, plus récente mais sans mer, ne masque pas la mer gardée */
  const j=c&&mtTranches(c.a,c.m);
  if(c&&(!l||(c.t>g.t&&(seaOk(c.m)||!Object.values(l.j).some(j=>j.some(x=>x&&x[3]!==null))))))return{t:c.t,l:{id:o.id,j}};
  return l?{t:g.t,l}:null}
/* la prévision d'avant : la plus récente gardée d'une demi-journée antérieure à celle qu'on lit */
function emportAvant(L,t,fuseau){const d=mtDemi({t,fuseau});return L.find(p=>p.t<t&&mtDemi(p)!==d)||null}
const emportPastille=(kn)=>'<span class="wd mtkn" style="background:'+bftCol(bft(kn))+'">'+kn+' nds</span>';
function emportReponses(o,s,L,vu,fuseau){
  if(!s)return'<p class="hint2">'+(vu>0?"Ce lieu n'est pas dans cette prévision.":"Pas encore de prévision pour ce lieu sur ce téléphone.")+'</p>';
  const vieux=metAge(s.t,Date.now()).old,av=emportAvant(L,s.t,fuseau),al=emportLieuDe(av,o);
  let h='<p class="hint2 mtage">Prévision '+esc(emportQuand(s.t))+'</p>';
  if(vieux)h+='<p class="shw mtperime">⚠️ Cette prévision a plus de 24 h : à ne pas suivre sans la rafraîchir.</p>';
  h+='<div class="'+(vieux?"mtvieux":"")+'">'+mtMoments(Date.now(),fuseau).map(m=>{const r=mtPeriode(s.l,m.tranches),a=al&&mtPeriode(al,m.tranches);
    return'<div class="mtc"><h4>'+esc(m.nom)+'</h4>'+(r?'<p class="mtbig">'+emportPastille(r.kn)+' '+esc(dirTxt(r.dir))+' · '+mtMot(r.kn)+'</p><p>'+
      (r.rafales===null?"":"rafales "+r.rafales+" · ")+(r.vague===null?"mer absente":"mer "+String(r.vague).replace(".",",")+" m"+(r.houle===undefined?"":" "+mtDirMots(r.houle)))+'</p>'+(r.courant?'<p class="mtcour">courant '+esc(emportKn(r.courant))+'</p>':""):'<p>Pas de prévision.</p>')+
      (av&&r?'<p class="mtavant">'+(a?esc(emportQuand(av.t))+" : "+a.kn+" nds "+esc(dirTxt(a.dir)):"pas de comparaison pour ce lieu")+'</p>':"")+'</div>'}).join("")+'</div>';
  return h+(mtACourant(s.l)?'<p class="hint2">'+esc(EMP_SOURCE_COURANT)+'</p>':"")}

/* ---------- ce qui est prêt ---------- toujours relu dans le téléphone */
const emportJour=d=>d?new Date(d+"T12:00").toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"}):"";
/* les nuits couvertes dont l'alerte de vent n'a pas la prévision gardée (mémoire pleine) */
function emportSansAlerte(g){const auj=emportAuj(),fin=mtPlus(mtIci(g.t,g.fuseau).date,MT_JOURS-1);
  return DAYS.filter(d=>{const le=dateNuit(d.id),o=BY[d.night];if(!o||!le||le<auj||le>fin||!g.l.some(l=>l.id===d.night))return false;const c=metStored(o);return !c||c.t<g.t}).map(d=>BY[d.night].short||BY[d.night].name)}
/* C : les lieux à emporter ; dates : les jours du voyage ; alerte : les nuits sans la copie de l'alerte */
function emportEtat(C,L,vu,msg,att,dates,auj,alerte){const g=L[0],manque=C.pris.filter(x=>!(g&&g.l.some(l=>l.id===x.id&&l.p===mtPos(x.la,x.lo)))),n=C.pris.length-manque.length,noms=L=>L.map(x=>x.nom).join(", ");
  if(!C.pris.length)return'<div class="mtc mtpret"><p>'+(dates.some(d=>d&&d>=auj)?"Aucun lieu à télécharger dans ce programme.":"Le voyage est passé : plus rien à télécharger.")+'</p></div>';
  let h='<div class="mtc mtpret">';
  if(g){const mer=mtJusqua(g,3),sans=mtSansMer(g),loin=mtPasPrevu(g,dates,auj),vieux=metAge(g.t,Date.now()).old,
      presque=manque.length||C.laisses.length||!mer||(alerte&&alerte.length);
    h+='<p><b>'+(vieux?"🕐 À rafraîchir":presque?"⚠️ Presque prêt":loin?"⚠️ Emportée, mais pas pour tous les jours":"✅ Prêt pour la mer")+'</b> : '+n+' lieu'+(n>1?"x":"")+' sur '+C.pris.length+', '+esc(emportQuand(g.t))+'.</p>';
    h+='<p>Vent jusqu\'au '+esc(emportJour(mtJusqua(g,0)))+' · '+(mer?"mer jusqu'au "+esc(emportJour(mer)):"mer absente")+'</p>';
    if(loin)h+='<p class="shw">Pas encore prévu à partir du '+esc(emportJour(loin))+' : à regarder dès le '+esc(emportJour(mtDes(loin)))+'.</p>';
    if(sans.length&&mer)h+='<p class="shw">Mer absente : '+esc(sans.join(", "))+'</p>';
    if(alerte&&alerte.length)h+='<p class="shw">Alerte de vent des nuits pas à jour (mémoire du téléphone pleine ?) : '+esc(alerte.join(", "))+'</p>';
    if(manque.length)h+='<p class="shw">À retélécharger : '+esc(noms(manque))+'</p>'}
  else h+='<p><b>Rien d\'emporté</b> : sans réseau, seuls les lieux déjà ouverts ont une prévision.</p>';
  if(C.laisses.length)h+='<p class="hint2">Non emportés (40 lieux au plus) : '+esc(noms(C.laisses))+'</p>';
  if(/iPad|iPhone|iPod/.test(navigator.userAgent)&&!navigator.standalone)h+='<p class="hint2">Sur iPhone, télécharge depuis l\'icône de l\'appli : Safari ne partage pas sa mémoire avec elle.</p>';
  h+='<button class="btn" '+att+'="telecharger"'+(EMP.run?" disabled":"")+'>'+(EMP.run?"⏳ Téléchargement…":"⬇ Télécharger la météo du voyage")+'</button>';
  if(msg)h+='<p class="shw" role="status">'+esc(msg)+'</p>';
  h+='</div>';
  if(L.length>1)h+='<details class="mtgardees"'+(EMP.ouvert?" open":"")+'><summary>Prévisions gardées ('+L.length+')</summary>'+L.map((p,i)=>'<button class="btn s sm" '+att+'="voir" data-i="'+i+'"'+(i===vu?' aria-current="true"':"")+'>'+esc(emportQuand(p.t))+(i?"":" (dernière)")+'</button>').join("")+'</details>';
  return h}

/* ---------- jour par jour ---------- au mouillage de chaque nuit, à partir d'aujourd'hui */
function emportJours(){const auj=emportAuj(),R=[];
  DAYS.forEach(d=>{const le=dateNuit(d.id),o=BY[d.night];if(!o||!le||le<auj)return;const s=emportSource(o),r=s&&mtPeriode(s.l,[2,3,4,5,6].map(i=>[le,i]));
    R.push('<button class="mtj'+(r?metAge(s.t,Date.now()).old?" mtvieux":"":" mtloin")+'" data-mt="lieu" data-i="'+esc(d.night)+'"><span><b>'+esc(emportJour(le))+'</b><br>'+esc(o.short||o.name)+'</span><span>'+
      (r?emportPastille(r.kn)+' '+esc(dirTxt(r.dir))+(r.rafales===null?"":'<br><small>rafales '+r.rafales+'</small>')+(r.courant?'<br><small>courant '+esc(emportKn(r.courant))+'</small>':""):le>mtPlus(auj,MT_JOURS-1)?'Pas encore prévu<br><small>à regarder dès le '+esc(emportJour(mtDes(le)))+'</small>':'Pas sur ce téléphone')+'</span></button>')});
  return R.length?'<h3>Jour par jour</h3>'+R.join(""):""}

/* ---------- page et gestes ---------- on ajoute nos blocs à la page Météo sans toucher à son tableau, qui passe dessous */
function emportDessine(){const P=$("meteoP"),sel=$("metSel");if(!P||!sel||!emportActif())return;const o=BY[MET.at];if(!o)return;
  let z=$("mtZ");
  if(!z){z=document.createElement("div");z.id="mtZ";const tete=P.querySelector("h2"),choix=sel.closest("label"),detail=$("metB");
    tete.after(choix,z);
    /* le reste (avertissement, détail heure par heure, liens) suit, dans son ordre */
    for(const e of [...P.children])if(e!==tete&&e!==choix&&e!==z&&e!==detail)P.appendChild(e);
    const h=document.createElement("h3");h.textContent="Heure par heure";P.insertBefore(h,z.nextSibling);h.after(detail)}
  const g=EMP.L[EMP.vu];
  z.innerHTML=(EMP.vu>0&&g?'<div class="note mtancien">Tu lis une prévision ancienne, '+esc(emportQuand(g.t))+'. <button class="btn s sm" data-mt="voir" data-i="0">Revenir à la dernière</button></div>':"")+
    (metAvant()?'<p class="hint2">C\'est la météo d\'aujourd\'hui, pas celle de ta semaine.</p>':"")+
    emportReponses(o,emportSource(o),EMP.L,EMP.vu,VOYAGE.fuseau)+'<p class="hint2">'+EMP_SOURCE+' Ne remplace pas le bulletin officiel.</p><p class="hint2">Télécharger envoie les positions des escales à Open-Meteo, et leur région à OpenFreeMap pour l\'image de la carte.</p>'+emportEtat(emportChoix(),EMP.L,EMP.vu,EMP.msg,"data-mt",DAYS.map(d=>dateNuit(d.id)),emportAuj(),EMP.L[0]?emportSansAlerte(EMP.L[0]):[])+EMP_BLOCS.map(f=>f(TK,EMP.vu,EMP.L)).join("")+emportJours()}
async function emportOuvre(){if(!emportActif())return;const cle=TK;if(EMP.cle!==cle){EMP.cle=cle;EMP.L=[];EMP.vu=0;EMP.msg=""}
  emportDessine();const L=await emportLire(cle);for(const f of EMP_LUS)await f(cle);if(EMP.cle!==cle)return;EMP.L=L;if(EMP.vu>=L.length)EMP.vu=0;emportDessine()}
/* la page Météo se redessine (choix d'un lieu, réception) : nos blocs la suivent */
const metPage=renderMeteo,metTableau=drawMet;
/* eslint-disable-next-line no-func-assign */
renderMeteo=function(){metPage();emportOuvre()};
/* eslint-disable-next-line no-func-assign */
drawMet=function(r,vieux){metTableau(r,vieux);emportDessine()};
document.addEventListener("click",e=>{const b=e.target.closest("[data-mt]");if(!b)return;const a=b.dataset.mt;
  if(a==="telecharger")emportTelecharger();
  else if(a==="voir"){EMP.vu=+b.dataset.i||0;emportDessine()}
  else if(a==="lieu"){MET.at=b.dataset.i;renderMeteo();$("infoP").scrollTop=0}});

/* la liste des prévisions gardées reste ouverte quand la page se redessine */
document.addEventListener("toggle",e=>{if(e.target.classList&&e.target.classList.contains("mtgardees"))EMP.ouvert=e.target.open},true);
