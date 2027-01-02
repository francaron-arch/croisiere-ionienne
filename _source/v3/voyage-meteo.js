//~ Météo à emporter d'un voyage rangé qui n'est pas fini (#570) : dans son onglet « Météo ».
//~ Sommaire : lieux et état · écran · télécharger · gestes.
/* Seules les étapes d'aujourd'hui et à venir, positions arrondies à 2 décimales. Il faut d'abord garder le voyage sur ce
   téléphone : la météo suit la copie et s'efface avec elle (vyCopieOte, vyCopiesOte). Clé « s:compte/voyage ».
   Le format d'un voyage passé ne dit pas son fuseau : le service répond avec celui des lieux, qu'on garde. */
const VYMT={cle:"",v:"",L:[],vu:0,msg:"",lieu:"",copie:null};
const vyMtFuseau=()=>VYMT.L[0]?VYMT.L[0].fuseau:(Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC");
const vyMtCle=(uid,id)=>"s:"+uid+(id?"/"+id:"");
const vyMtLieux=v=>mtEtapesAVenir(v.jours,v.lieux,mtIci(Date.now(),vyMtFuseau()).date);
const vyMtActif=v=>!window.DEMO&&!!window.caches&&vyMtLieux(v).length>0;

/* ---------- écran ---------- redessiné seul, sans toucher au reste de la page du voyage */
function vyMtHtml(v){if(!vyMtActif(v))return"";vyMtCharge(v);return'<div id="vyMt">'+vyMtDedans(v)+'</div>'}
function vyMtDessine(){const el=$("vyMt"),v=VYE.v;if(el&&v&&v.id===VYMT.v)el.innerHTML=vyMtDedans(v)}
/* toujours relu dans le téléphone : la copie a pu être effacée depuis */
async function vyMtCharge(v){const uid=vyCompteCle();if(VYMT.v!==v.id)Object.assign(VYMT,{v:v.id,cle:"",L:[],vu:0,msg:"",lieu:"",copie:null});
  let copie=false;if(uid)try{copie=!!await vyGFais("readonly",o=>o("voyages").getKey(uid+"/"+v.id))}catch(_){/* rangement illisible */}
  const cle=copie?vyMtCle(uid,v.id):"",L=cle?await emportLire(cle):[];if(cle)for(const f of EMP_LUS)await f(cle);
  if(VYMT.v!==v.id)return;Object.assign(VYMT,{cle,L,copie});if(VYMT.vu>=L.length)VYMT.vu=0;vyMtDessine()}
function vyMtDedans(v){if(VYMT.v!==v.id||VYMT.copie===null)return"";
  let h='<h3>Météo à emporter</h3>';
  if(!VYMT.copie)return h+'<p class="hint2">Pour la lire sans réseau, garde d\'abord ce voyage sur ce téléphone.</p><button class="btn s vybc" data-vy="ong" data-id="gerer">Aller le garder</button>';
  const C=mtChoisit(vyMtLieux(v),mtIci(Date.now(),vyMtFuseau()).date),tous=C.pris,fuseau=vyMtFuseau();if(!tous.length)return"";
  const o=tous.find(x=>x.id===VYMT.lieu)||tous[0],g=VYMT.L[VYMT.vu],l=emportLieuDe(g,o),auj=mtIci(Date.now(),fuseau).date;
  if(VYMT.vu>0&&g)h+='<div class="note mtancien">Tu lis une prévision ancienne, '+esc(emportQuand(g.t))+'. <button class="btn s sm" data-mts="voir" data-i="0">Revenir à la dernière</button></div>';
  h+='<label class="mtlieu">Lieu <select data-mtlieu>'+tous.map(x=>'<option value="'+esc(x.id)+'"'+(x.id===o.id?" selected":"")+'>'+esc(x.nom)+'</option>').join("")+'</select></label>'+
    emportReponses(o,l?{t:g.t,l}:null,VYMT.L,VYMT.vu,fuseau)+'<p class="hint2">'+EMP_SOURCE+' Ne remplace pas le bulletin officiel. Les positions des escales à venir sont envoyées à Open-Meteo, et leur région à OpenFreeMap pour l\'image de la carte.</p>'+
    emportEtat(C,VYMT.L,VYMT.vu,VYMT.msg,"data-mts",Object.keys(v.jours),auj)+EMP_BLOCS.map(f=>f(VYMT.cle,VYMT.vu,VYMT.L)).join("");
  /* jour par jour : au dernier lieu de chaque jour */
  const jours=new Map();for(const x of mtEtapesAVenir(v.jours,v.lieux,auj,true))jours.set(x.jour,x);
  return h+'<h3>Jour par jour</h3>'+[...jours].map(([le,x])=>{const lx=emportLieuDe(g,x),r=lx&&mtPeriode(lx,[2,3,4,5,6].map(i=>[le,i]));
    return'<button class="mtj'+(r?metAge(g.t,Date.now()).old?" mtvieux":"":" mtloin")+'" data-mts="lieu" data-i="'+esc(x.id)+'"><span><b>'+esc(emportJour(le))+'</b><br>'+esc(x.nom)+'</span><span>'+
      (r?emportPastille(r.kn)+' '+esc(dirTxt(r.dir))+(r.rafales===null?"":'<br><small>rafales '+r.rafales+'</small>')+(r.courant?'<br><small>courant '+esc(emportKn(r.courant))+'</small>':""):le>mtPlus(auj,MT_JOURS-1)?'Pas encore prévu<br><small>à regarder dès le '+esc(emportJour(mtDes(le)))+'</small>':'Pas sur ce téléphone')+'</span></button>'}).join("")}

/* ---------- télécharger ---------- tout ou rien, comme pour le voyage ouvert */
async function vyMtTelecharger(){const v=VYE.v;if(!v||EMP.run||!VYMT.cle||VYMT.v!==v.id)return;
  if(navigator.onLine===false){VYMT.msg="Il faut du réseau. Rien n'a changé.";vyMtDessine();return}
  const run={cle:VYMT.cle,stop:false},pour=()=>VYMT.v===v.id;EMP.run=run;VYMT.msg="";vyMtDessine();
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
    const lieux=mtChoisit(vyMtLieux(v),mtIci(Date.now(),vyMtFuseau()).date).pris;if(!lieux.length)return;
    const q=mtQuery(lieux,"auto",2);
    /* tous les lieux à la même heure : celle du premier, redemandée si le service en a rendu plusieurs */
    const vent=x=>emportDemande("https://api.open-meteo.com/v1/forecast?"+x+"&hourly="+EMP_VENT);
    let a=await vent(q);const fuseau=String([].concat(a)[0].timezone||"UTC"),qf=mtQuery(lieux,fuseau,2);
    if([].concat(a).some(x=>x.timezone&&x.timezone!==fuseau))a=await vent(qf);
    const m=await emportMer(qf,emportDemande).catch(()=>null);
    const p=mtPrevision(lieux,a,m,Date.now(),fuseau);if(!p)throw new Error("météo incomplète");
    const avant=await emportLire(run.cle);if(mtMerPerdue(m,avant,mtIci(Date.now(),fuseau).date))throw new Error("météo sans mer");
    const L=mtGarde(avant,p);if(run.stop)return;
    await emportEcrire(run.cle,L);if(run.stop){await emportOte(run.cle);return}
    if(pour()){VYMT.L=L;VYMT.vu=0}
    run.t=p.t;for(const f of EMP_APRES)await f(run,lieux,fuseau);
    if(run.stop)return;
    if(run.msg){if(pour())VYMT.msg=run.msg}else toast("Météo emportée : elle se lit sans réseau",4000)}
  catch(e){console.warn("météo à emporter",e);if(pour())VYMT.msg=e&&e.message==="météo sans mer"?"La mer n'est pas arrivée : rien n'a changé, réessaie.":e&&e.name==="QuotaExceededError"?"Pas assez de place sur ce téléphone : rien n'a été enregistré.":"Le téléchargement n'est pas arrivé au bout : rien n'a changé, réessaie."}
  finally{if(EMP.run===run)EMP.run=null;vyMtDessine();emportDessine()}}

/* ---------- gestes ---------- */
document.addEventListener("click",e=>{const b=e.target.closest("[data-mts]");if(!b)return;const a=b.dataset.mts;
  if(a==="telecharger")vyMtTelecharger();
  else if(a==="voir"){VYMT.vu=+b.dataset.i||0;vyMtDessine()}
  else if(a==="lieu"){VYMT.lieu=b.dataset.i;vyMtDessine();$("vyP").scrollTop=0}});
document.addEventListener("change",e=>{if(e.target.matches("[data-mtlieu]")){VYMT.lieu=e.target.value;vyMtDessine()}});
