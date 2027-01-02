//~ Second voyage (3.0, ticket 441) : l'écran d'attente, ce qui est propre à l'Ionienne, « À venir » dans « Mes voyages ».
//~ Sommaire : résumé reçu, lien coupé · écran d'attente · réglages de l'Ionienne · liste et carte des voyages à venir · changer.
/* Le choix du voyage est fait bien avant, dans tot/choix.js (CO : le second voyage ouvert, ou null). */

/* ---------- résumé reçu, lien coupé ---------- */
/* Le principal converti (4.0) garde son résumé dans sa propre note, jamais dans la liste des seconds voyages. */
function coGarde(o,f){if(!o.principal)return coAjoute(o,f);COL.pose(coConvCle(o.k),JSON.stringify(f));return cvJ(coConv(o.k))===cvJ(f)}
/* Appelé par contenu-base.js à chaque contenu vérifié. Rend vrai si l'appli va repartir : le voyage n'était pas encore
   connu ici, tout doit se recalculer sur ses jours et sa base. */
function coRecu(c,voy){const f=coResumeDe(c,voy,!!CO.principal),a=CO.f;if(!f||(a&&cvJ(a)===cvJ(f)))return false;
  const range=coGarde(CO,f);if(a){CO.f=range?f:a;return false} /* nom ou dates changés : « Afficher » (cvNouveau) recharge */
  if(!range){coEcran("Ce téléphone ne garde rien (navigation privée, ou mémoire pleine) : le voyage ne peut pas s'ouvrir ici.");return true}
  cvGarde(CV.doc); /* la copie est là dès le redémarrage */
  if(SS.get("ion27:cor")===cvJ(f)){coEcran("Ce voyage ne s'ouvre pas sur ce téléphone.");return true}
  SS.set("ion27:cor",cvJ(f));location.reload();return true}
/* la vitrine a disparu : le visiteur ne garde ni programme, ni dates */
function coCoupe(){coAjoute(CO,null);cvOublie();location.reload()}

/* le voyage s'est ouvert : la note qui empêche de recharger sans fin a servi. Sans cela, un voyage retiré puis rejoint serait refusé. */
if(CO&&CO.f)SS.set("ion27:cor",null);

/* ---------- écran d'attente ---------- il couvre l'appli tant qu'on ne sait rien du voyage : jamais l'Ionienne à la place */
function coEcran(t){if(!CO||CO.f)return;let e=$("coA");
  if(!e){e=document.createElement("div");e.id="coA";e.setAttribute("role","dialog");e.setAttribute("aria-label","Ouverture du voyage");document.body.appendChild(e);
    e.addEventListener("click",x=>{const b=x.target.closest("[data-co]");if(!b)return;const a=b.dataset.co;
      if(a==="encore")location.reload();else if(a==="ote")coRetire(CO);else coVa(a)})}
  const L=coAVenir().filter(v=>!v.ici);
  e.innerHTML='<h1 tabindex="-1">⛵ Ton voyage</h1><p role="status">'+esc(t||(navigator.onLine?"Je cherche ce voyage…":"Il faut du réseau pour ouvrir ce voyage la première fois."))+'</p><p><button class="btn" data-co="encore">Réessayer</button></p>'+
    (L.length?"<h2>Un autre voyage</h2>"+L.map(v=>'<p><button class="btn s" data-co="'+v.id+'">'+esc(v.titre)+"</button></p>").join(""):"")+'<p><button class="btn s sm" data-co="ote">Retirer ce voyage de ce téléphone</button></p>'}
if(CO&&!CO.f){coEcran();const tard=()=>coEcran(navigator.onLine?"Ce voyage ne répond pas. Le lien est peut-être incomplet ou coupé : redemande-le au skipper, ou réessaie.":undefined);
  let min=setTimeout(tard,navigator.onLine?15000:0);addEventListener("offline",()=>{clearTimeout(min);tard()});addEventListener("online",()=>{coEcran();clearTimeout(min);min=setTimeout(tard,15000)})}

/* ---------- réglages du voyage du code ---------- ce que le code suppose encore de lui, sans objet pour un autre voyage.
   Converti (4.0), le principal part du même point : son contenu redonne ensuite le nom du bateau et les canaux (cnvPropres). */
const coFitPts=fitPts,coMcons=mcons;
if(CO){
  if(coAutre())document.title=(window.RECETTE?"Recette · ":"")+(CO.f?CO.f.nom:"Voyage");
  /* sans trajet au programme, la carte se cadre sur la base (l'Ionienne en a toujours) */
  // eslint-disable-next-line no-func-assign
  fitPts=function(pts,pad,haut){const b=VOYAGE.roles&&BY[VOYAGE.roles.base];return pts.length||!b?coFitPts(pts,pad,haut):coFitPts([[b.la-.12,b.lo-.15],[b.la+.12,b.lo+.15]],pad,haut)};
  // eslint-disable-next-line no-func-assign
  mcons=function(la,lo){return MCONS.length?coMcons(la,lo):null};
  /* son bateau n'est pas celui de l'Ionienne, ni ses canaux de port */
  BOAT_CHAMPS.find(c=>c.id==="nom").defaut="nom du bateau";applyBoatName();
  for(let i=SEC_CANAUX.length;i--;)if(/^(c12|c69)$/.test(SEC_CANAUX[i].id))SEC_CANAUX.splice(i,1);
  /* les listes de départ et les sondages sont ceux de l'Ionienne */
  // eslint-disable-next-line no-func-assign
  if(!CO.principal)seed=function(){};
  /* hors de la zone de l'Ionienne, les côtes sont celles, très grossières, du dessin de l'Europe : le dire sur la carte */
  if(window.CADRE_CARTE){const c=document.createElement("p");c.id="coC";c.textContent=LAND.length?"Côtes simplifiées":"Côtes non dessinées ici";$("mapbox").appendChild(c)}
  const h=document.querySelector("#splash .sptop>span");if(h)h.textContent="⛵ Notre bateau";
  cnvPropres()}

/* ---------- voyages à venir ---------- */
/* Ce que « Mes voyages » en montre : le principal (si le téléphone a son lien ; un visiteur, seulement s'il a un second voyage), puis les seconds. id : « p » ou « s<rang> »,
   jamais la clé, qui n'a rien à faire dans la page. */
function coAVenir(){const p=coPrincipal(),L=coListe(),R=[];
  if(CO?p.k||p.v:TK||(VIS&&L.length))R.push({id:"p",ici:!coAutre(),titre:COP.nom,debut:COP.jours[0].le,fin:COP.jours[COP.jours.length-1].le,centre:{a:COP.la,o:COP.lo},ph:COP.ph,vis:coAutre()?!p.k:VIS,hist:p.k?hiDe(p.k):""});
  L.forEach((x,i)=>{const f=x.f,ici=!!CO&&!CO.ap&&coId(x)===coId(CO);R.push({id:"s"+i,ici,titre:f?f.nom:"Voyage pas encore ouvert",debut:f?f.jours[0].le:"",fin:f?f.jours[f.jours.length-1].le:"",centre:f?{a:f.base.la,o:f.base.lo}:null,ph:"",vis:x.q==="x",hist:x.q==="w"?hiDe(x.k):""})});
  /* le programme en base peut avoir changé le nom ou les dates de l'Ionienne ouverte */
  if(!coAutre()&&R.length&&R[0].id==="p")Object.assign(R[0],{titre:VOYAGE.nom,debut:VOYAGE.jours[0].le,fin:VOYAGE.jours[VOYAGE.jours.length-1].le});
  return R}
function coCarte(v){return'<div class="coV"><button class="vyc vyav" data-vy="aller" data-id="'+v.id+'"><span class="vyci">'+(v.ph&&img(v.ph)?'<img src="'+esc(img(v.ph))+'" alt="">':"")+'</span><span class="vyct">'+(v.ici?"<i>Ouvert</i>":"")+"<b>"+esc(v.titre)+"</b><span>"+esc(v.debut?voyPeriode(v.debut,v.fin):"")+(v.vis?" · en visiteur":"")+"</span>"+(v.ici?"":"<em>Ouvrir ›</em>")+"</span></button>"+
    (v.id==="p"?"":'<button class="btn s sm" data-vy="aller-ote" data-id="'+v.id+'">Retirer de ce téléphone</button>')+"</div>"}
function coListeHtml(){const T=coAVenir(),L=T.filter(v=>!v.hist),H=T.filter(v=>v.hist); /* en historique (ticket 407) : relue plus bas, dans les voyages passés */
  /* rangés d'après leurs dates (#473) ; la création vient après « À venir » */
  const auj=new Date().toLocaleDateString("sv-SE"),part=(m,t)=>{const l=L.filter(v=>momentVoyage(v.debut,v.fin,auj)===m);return l.length?"<h3>"+t+"</h3>"+l.map(coCarte).join(""):""};
  return part("encours","En cours")+part("avenir","À venir")+coNeufCarte()+part("fini","Terminé")+(H.length?'<p class="hint2">'+H.map(v=>esc(v.titre)+" : en historique"+(v.hist==="mien"?', <button class="lnk" data-vy="aller" data-id="'+v.id+'">revoir la croisière en lecture seule</button>':"")).join("<br>")+"</p>":"")}
/* pour la carte de tous les voyages (vyToutesHtml) : même forme qu'un voyage passé */
function coPoints(){return coAVenir().filter(v=>v.centre&&!v.hist).map(v=>({...v,etat:"complet",avenir:true}))}

/* ---------- changer de voyage ---------- */
function coVa(id){const v=coAVenir().find(x=>x.id===id);if(!v)return;if(v.ici){if($("vyP")&&on("vyP")){vyFermer();enter()}return}
  if(CNPUB||CNSERIE){toast("Une publication du carnet est en cours : réessaie dans un instant",5000);return}
  if(typing()&&!confirm("Changer de voyage ? Ce que tu es en train de saisir peut être perdu."))return;
  coVers(id==="p"?null:coListe()[+id.slice(1)])}
function coRetire(o){const x=coListe().find(y=>y.q===o.q&&y.k===o.k);if(!x)return;
  if(!confirm("Retirer « "+(x.f?x.f.nom:"ce voyage")+" » de ce téléphone ? Rien n'est effacé en base, mais tes badges et tes coches du sac de ce voyage, gardés ici seulement, partent aussi. Il faudra son lien pour le rouvrir"+(LS.get("ion27:sk:"+x.k)==="1"?" : partage-le d'abord avec toi-même.":".")))return;
  coRange(coListe().filter(y=>coId(y)!==coId(x)));
  const meteo=emportOte(x.k); /* la météo emportée de ce voyage (#570), qui n'est pas une note */
  ["ion27:cv:"+tripPath(x.k,!!window.RECETTE),"ion27:cvp:"+x.k].forEach(c=>["",":av",":es",":ko",":non"].forEach(s=>LS.set(c+s,null)));
  /* tout ce que ce téléphone gardait de lui porte sa clé à la fin du nom : code, prénom, dernier programme, vitrine, badges,
     sac. En recette, les noms commencent par « rec: », ajouté tout seul par la page. Restent : une remarque ou une correction de souvenir pas
     encore partie, et la coupure de vitrine pas confirmée, qui empêche de la republier. */
  /* et la météo par escale du voyage qui a écrit les notes d'origine (coNote) : elle n'a pas de clé dans son nom. Ce ne
     sont que des prévisions, redemandées au besoin (#575). */
  const origine=COL.lit("ion27:premier")===x.k;
  try{Object.keys(localStorage).forEach(n=>{const k=window.RECETTE?/^rec:/.test(n)?n.slice(4):"":n;if(/^ion27:(?!(ret[bl]|cnp|pubcut):)/.test(k)&&[":",":rec_",":pub-"].some(d=>k.endsWith(d+x.k))||origine&&/^ion27:met:[\w-]+$/.test(k))COL.pose(k,null)})}catch(_){/* stockage refusé : rien n'y est */}
  if(COL.lit("ion27:ici")===coId(x))COL.pose("ion27:ici",null);
  /* la page se recharge : on laisse à l'effacement le temps de finir (1 s au plus) */
  if(CO&&coId(CO)===coId(x))Promise.race([meteo,new Promise(r=>setTimeout(r,1000))]).then(()=>coVers(null));else vyDessine()}
