//~ Lire un voyage passé (3.0, ticket 397) : couverture et jours en photos, page d'un jour, photo en grand, « À vérifier » du skipper.
/* Comme le carnet de la croisière : une couverture, les jours en photos, puis la journée avec ses étapes dans
   l'ordre, d'où vient chaque information, la météo enregistrée. Les grandes images ne se lisent qu'au toucher.
   Une personne désignée voit les mêmes jours, étapes et météo, et les seules photos ouvertes ; elle n'a aucune
   commande. Tout texte venu de la base passe par esc(). */

/* ---------- ouvrir ---------- */
async function vyOuvreVoyage(id){const B=vyBase();if(!B||VYE.occupe)return;VYE.occupe=true; /* double toucher : un seul écran */
  const tour=++VYE.tourV;VYE.v=null;VYE.vEtat="charge";VYE.grandes={};VYE.msg="";vyVa({vue:"voyage",id});
  try{const v=await voyLire(B,id,vyRec());if(tour!==VYE.tourV)return;VYE.v=v;VYE.vEtat="ok"}
  catch(e){if(tour!==VYE.tourV)return;VYE.vEtat=e&&e.code==="reseau"?"reseau":"refus"}
  finally{if(tour===VYE.tourV)VYE.occupe=false}
  /* refusé, absent, retiré : le même message, retour à la liste, relue (le voyage n'y est plus) */
  if(VYE.vEtat==="refus"){vySortRefus();return}
  if((vyHaut()||{}).vue==="voyage")vyDessine();
  /* la couverture en grand, une seule image, après le reste */
  const ved=VYE.v&&vyVedettes()[0];if(ved)vyGrandeDe(ved.id,tour)}
function vySortRefus(){VYE.msg=vyMsg("refus");VYE.v=null;VYE.photo=null;$("vyZ").hidden=true;$("vyZ").innerHTML="";
  while(vyHaut()&&["liste","cartes","annees"].indexOf(vyHaut().vue)<0)VYE.pile.pop();
  if(!vyHaut())VYE.pile=[{vue:"liste"}];vyCarteOte();vyDessine();syncHist();vyCharge()}
async function vyGrandeDe(photo,tour){const B=vyBase(),v=VYE.v;if(!v||VYE.grandes[photo])return;
  try{const g=await voyGrande(B,v.id,photo);if(tour!==VYE.tourV||!g)return;VYE.grandes[photo]=g;
    document.querySelectorAll('#vyB img[data-grande="'+photo+'"]').forEach(el=>{el.src=g})}catch(_){/* la vignette reste */}}
/* les photos vedettes qu'on a le droit de voir, sinon la première photo visible */
function vyVedettes(){const v=VYE.v,L=(v.fiche.vedettes||[]).map(id=>v.photos.find(p=>p.id===id)).filter(Boolean);return L.length?L:v.photos.slice(0,1)}
/* la photo qui représente un jour : sa vedette si on la voit, sinon sa première photo visible */
function vyPhotoJour(d){const v=VYE.v,L=voyPhotosDuJour(v.photos,d),j=v.jours[d];return(j&&j.vedette&&L.find(p=>p.id===j.vedette))||L[0]||null}
const vyImg=(p,cls)=>'<img'+(cls?' class="'+cls+'"':"")+' src="'+esc(VYE.grandes[p.id]||p.img)+'" data-grande="'+esc(p.id)+'" alt="'+esc(p.legende||"")+'" loading="lazy" decoding="async">';

/* ---------- couverture et jours ---------- */
function vyVoyageHtml(){const v=VYE.v;
  if(VYE.vEtat==="charge")return'<p class="hint2 vyatt" role="status">J\'ouvre le voyage…</p>';
  if(VYE.vEtat==="reseau"||!v)return'<div class="empty">Il faut du réseau pour ouvrir ce voyage.<br><button class="btn s sm" data-vy="reessayer">Réessayer</button></div>';
  const f=v.fiche,V=vyVedettes(),dates=voyDates(f.debut,f.fin),mi={mn:f.mn||0,connu:f.mnSur!==false},e=v.mien?vyEtatTxt(f):"";
  let h='<figure class="cnhero vyhero">'+(V[0]?'<button class="vyph" data-vy="photo" data-id="'+esc(V[0].id)+'" aria-label="Ouvrir la photo">'+vyImg(V[0])+'</button>':'<div class="vysans"></div>')+
    '<div><h2>'+esc(f.titre)+'</h2><span>'+esc(voyPeriode(f.debut,f.fin))+(f.bateau?' · '+esc(f.bateau):"")+'</span></div></figure>';
  if(V.length>1)h+='<div class="vyved">'+V.slice(1,3).map(p=>'<button class="vyph" data-vy="photo" data-id="'+esc(p.id)+'" aria-label="Ouvrir la photo">'+vyImg(p)+'</button>').join("")+'</div>';
  if(e)h+='<p class="alr" role="status">'+esc(e)+(f.etat==="retrait"?' : touche « Effacer ce voyage » pour finir.':' : reprends-le avec le même fichier, depuis « Importer un voyage ».')+'</p>';
  h+='<p class="vyres">'+(f.zone?'<b>'+esc(f.zone)+'</b> · ':"")+esc(voyMillesTexte(mi))+' · '+esc(voyMeteoTexte(f.meteo))+'</p>';
  if(f.resume)h+='<p class="vytxt">'+esc(f.resume)+'</p>';
  h+='<button class="btn s vybc" data-vy="carte">🗺️ Carte du voyage</button>';
  /* les jours en photos ; un jour dont on ne voit aucune photo s'affiche comme un jour sans photo */
  h+=dates.map(d=>{const j=v.jours[d],p=vyPhotoJour(d),n=voyPhotosDuJour(v.photos,d).length,J=voyJournee(j,[],v.lieux),noms=[];
    for(const x of J.etapes)if(noms.indexOf(x.nom)<0)noms.push(x.nom);
    const m=j&&j.meteo;
    return'<button class="cnjour'+(p?"":" lieu vyjs")+'" data-vy="jour" data-id="'+d+'">'+(p?'<img src="'+esc(p.img)+'" alt="" loading="lazy">':"")+
      (m&&voyNombre(m.vent,0,150)?'<em>'+(m.ciel?esc(m.ciel)+' · ':"")+Math.round(m.vent)+' nd</em>':"")+
      '<b>'+esc(voyJourNom(d))+'</b><span>'+esc(noms.join(" · ")||"Rien de connu ce jour-là")+(n?' · '+n+(n>1?" photos":" photo"):"")+'</span></button>'}).join("");
  /* pour le skipper seul : ce qui a été supposé à la reprise, la place prise, effacer */
  if(v.mien){
    if(v.suppose.length)h+='<details class="vysup"><summary>À vérifier ('+v.suppose.length+')</summary><p class="hint2">Ce qui a été supposé en reprenant ce voyage. Tu es seul à voir cette liste ; tu pourras corriger plus tard.</p><ul>'+
      v.suppose.map(s=>'<li>'+esc(s.quoi)+(s.ou?' <small>'+esc(s.ou)+'</small>':"")+'</li>').join("")+'</ul></details>';
    h+='<p class="hint2 vypl">'+v.entree.nbPhotos+(v.entree.nbPhotos>1?" photos":" photo")+', '+vyMo(v.entree.octets)+' utilisés. Toutes les photos sont visibles de toi seul tant que tu ne les as pas ouvertes.</p>'+
      '<button class="btn d vyeff" data-vy="effacer"'+(VYE.eff?" disabled":"")+'>'+(VYE.eff?"⏳ "+esc(VYE.eff):f.etat==="retrait"?"Finir d'effacer ce voyage":"Effacer ce voyage")+'</button>'}
  return h}

/* ---------- un jour ---------- */
function vyTypeTxt(t){return{depart:"Départ",passage:"Passage",bain:"Baignade",port:"Port",nuit:"Nuit"}[t]||""}
function vyVignettes(L){return'<div class="cngrille vygr3">'+L.map(p=>'<button class="vyph" data-vy="photo" data-id="'+esc(p.id)+'" aria-label="Ouvrir la photo'+(p.legende?" : "+esc(p.legende):"")+'"><img src="'+esc(p.img)+'" alt="'+esc(p.legende||"")+'" loading="lazy">'+
  (VYE.v.mien&&(!p.ouverte||p.cachee)?'<small title="Visible de toi seul">'+(p.cachee?"🙈":"🔒")+'</small>':"")+'</button>').join("")+'</div>'}
function vyJourHtml(d){const v=VYE.v;if(!v)return"";const f=v.fiche,dates=voyDates(f.debut,f.fin),j=v.jours[d],P=voyPhotosDuJour(v.photos,d),J=voyJournee(j,P,v.lieux),p=vyPhotoJour(d),mi=voyMillesJour(j);
  let h='<nav class="cnfrise vyfr" aria-label="Les jours">'+dates.map(k=>'<button data-vy="jour" data-id="'+k+'"'+(k===d?' class="on" aria-current="true"':"")+' aria-label="'+esc(voyJourNom(k))+'"><small>'+esc(voyJourNom(k,true))+'</small>'+(+k.slice(8))+(voyPhotosDuJour(v.photos,k).length?'<i></i>':"")+'</button>').join("")+'</nav>'+
    '<button class="btn s sm" data-vy="retour">‹ Le voyage</button>'+
    '<figure class="cnhero vyhero">'+(p?'<button class="vyph" data-vy="photo" data-id="'+esc(p.id)+'" aria-label="Ouvrir la photo du jour">'+vyImg(p)+'</button>':'<div class="vysans"></div>')+'<div><h2>'+esc(voyJourNom(d))+'</h2><span>'+esc(j&&j.titre||"")+'</span></div></figure>';
  /* ce qui manque est dit, sans trou ni erreur */
  h+='<p class="vyres">'+esc(voyMeteoJour(j&&j.meteo)||"Météo inconnue")+(j&&j.moyen==="voilier"?' · '+esc(mi.connu?String(mi.mn).replace(".",",")+" milles":"milles inconnus"):"")+'</p>';
  if(j&&j.note)h+='<p class="vytxt">'+esc(j.note)+'</p>';
  if(!J.etapes.length)h+='<div class="empty">Aucune étape connue ce jour-là.</div>';
  h+=J.etapes.map((x,i)=>'<section class="vyet'+(voyEtapeInconnue(x.e)?" inc":"")+'"><h3><i>'+(i+1)+'</i> '+esc(x.nom)+'</h3><p class="vypr">'+esc([voyEtapeInconnue(x.e)?"":vyTypeTxt(x.e.type),x.e.h||"",voyEtapeInconnue(x.e)?"Ni position ni photo ce jour-là : rien n'est deviné.":x.preuve].filter(Boolean).join(" · "))+'</p>'+
    (x.e.note&&!voyEtapeInconnue(x.e)?'<p class="vytxt">'+esc(x.e.note)+'</p>':"")+(x.photos.length?vyVignettes(x.photos):"")+'</section>').join("");
  if(J.reste.length)h+='<section class="vyet"><h3>'+(J.etapes.length?"Autres photos du jour":"Photos du jour")+'</h3>'+vyVignettes(J.reste)+'</section>';
  if(!P.length)h+='<p class="hint2 vynp">Pas de photo ce jour-là.</p>';
  return h+'<button class="btn s vybc" data-vy="carte">🗺️ Carte du voyage</button>'}

/* ---------- gestes dans un voyage ---------- */
function vyClicVoyage(a,t){const id=t.dataset.id;
  if(a==="jour"){if(!VYE.v)return;const h=vyHaut();
    /* d'un jour à l'autre par la frise : on reste au même niveau, « retour » revient au voyage */
    if(h.vue==="jour"){h.d=id;vyDessine();$("vyP").scrollTop=0}else vyVa({vue:"jour",d:id})}
  else if(a==="carte"){if(VYE.v&&vyHaut().vue!=="carte")vyVa({vue:"carte"})}
  else if(a==="photo")vyPhoto(id)
  else if(a==="reessayer"){const h=vyHaut();VYE.pile.pop();vyOuvreVoyage(h.id)}
  else if(a==="effacer")vyEffacer()
  else if(a==="repere")vyRepere(+id)
  else if(a==="zx")history.back()
  else if(a==="zp"||a==="zs")vyPhotoPas(a==="zs"?1:-1)
  else if(a==="zr")vyPhotoCharge()
  else vyClicImport(a,t)}

/* ---------- photo en grand ----------
   La grande image n'est lue qu'ici, au toucher. Si elle n'arrive pas, on le dit ; si l'accès a été retiré
   entre-temps, on revient à la liste avec le message commun. */
function vyPhoto(id){const v=VYE.v;if(!v||VYE.photo)return;const p=v.photos.find(x=>x.id===id);if(!p)return;
  VYE.photo={id,etat:"charge"};vyPhotoDessine();syncHist();vyPhotoCharge()}
function vyPhotoFerme(){VYE.photo=null;const z=$("vyZ");z.hidden=true;z.innerHTML="";syncHist()}
function vyPhotoSerie(){const v=VYE.v,h=vyHaut(),p=v.photos.find(x=>x.id===VYE.photo.id);return h.vue==="jour"&&p?voyPhotosDuJour(v.photos,p.jour):v.photos}
function vyPhotoPas(n){const L=vyPhotoSerie(),i=L.findIndex(x=>x.id===VYE.photo.id),s=L[i+n];if(!s)return;VYE.photo={id:s.id,etat:"charge"};vyPhotoDessine();vyPhotoCharge()}
async function vyPhotoCharge(){const z=VYE.photo,v=VYE.v,B=vyBase();if(!z||!v)return;const id=z.id;z.etat="charge";
  if(VYE.grandes[id]){z.etat="ok";vyPhotoDessine();return}
  vyPhotoDessine();
  try{const g=await voyGrande(B,v.id,id);if(VYE.photo!==z)return;
    if(g){VYE.grandes[id]=g;z.etat="ok"}
    else{
      /* plus lisible : fermée ou cachée entre-temps, ou accès retiré. On vérifie le voyage : refusé → retour à la liste. */
      /* la fiche suffit à le savoir : on ne relit pas tout le voyage */
      let f=null,pb="";try{f=await voyAppel(B.fiche(v.id))}catch(e){pb=e&&e.code}
      if(VYE.photo!==z)return;if(pb!=="reseau"&&pb!=="quota"&&(!f||f.etat==="retire"||(!v.mien&&f.etat!=="complet"))){vySortRefus();return}
      z.etat="absente";if(!v.mien)v.photos=v.photos.filter(x=>x.id!==id)}}
  catch(e){if(VYE.photo!==z)return;if(e&&e.code==="refus"){vySortRefus();return}z.etat="reseau"}
  vyPhotoDessine()}
function vyPhotoDessine(){const z=VYE.photo,el=$("vyZ"),v=VYE.v;if(!z||!v)return;const p=v.photos.find(x=>x.id===z.id)||{},L=vyPhotoSerie(),i=L.findIndex(x=>x.id===z.id);
  el.hidden=false;
  el.innerHTML='<button class="vyzx" data-vy="zx" aria-label="Fermer la photo">✕</button>'+
    (z.etat==="ok"?'<img class="vyzi" src="'+esc(VYE.grandes[z.id])+'" alt="'+esc(p.legende||"Photo du voyage")+'">':
     p.img&&z.etat!=="absente"?'<img class="vyzi flou" src="'+esc(p.img)+'" alt="">':"")+
    '<div class="vyzb">'+(z.etat==="charge"?'<p role="status">⏳ La photo arrive…</p>':z.etat==="reseau"?'<p role="alert">La photo n\'arrive pas : il faut du réseau. <button class="btn s sm" data-vy="zr">Réessayer</button></p>':z.etat==="absente"?'<p role="alert">Cette photo ne peut pas s\'afficher.</p>':"")+
    (p.legende?'<p class="vyzl">'+esc(p.legende)+'</p>':"")+
    '<div class="vyzn"><button class="btn s sm" data-vy="zp"'+(i>0?"":" disabled")+' aria-label="Photo précédente">‹</button><span>'+(i>=0?(i+1)+" sur "+L.length:"")+'</span><button class="btn s sm" data-vy="zs"'+(i>=0&&i<L.length-1?"":" disabled")+' aria-label="Photo suivante">›</button></div></div>'}

/* ---------- effacer (skipper) ---------- */
async function vyEffacer(){const v=VYE.v,B=vyBase();if(!v||!v.mien||VYE.eff)return;
  if(!confirm("Effacer ce voyage ? Ses jours, ses photos et ses accès sont retirés pour tout le monde. Les autres voyages ne bougent pas."))return;
  VYE.eff="Effacement…";vyDessine();
  try{await voyEffacer(B,v.id,vyRec(),e=>{VYE.eff={retrait:"Je ferme le voyage…",acces:"Je retire les accès…",photos:"Je retire les photos…",dossiers:"Je vide le reste…",fiche:"Dernière étape…"}[e]||"Effacement…";const b=document.querySelector("#vyB .vyeff");if(b)b.textContent="⏳ "+VYE.eff});
    VYE.eff="";VYE.msg="Voyage effacé.";VYE.v=null;VYE.tourV++;
    while(vyHaut()&&vyHaut().vue!=="liste")VYE.pile.pop();vyDessine();syncHist();vyCharge()}
  catch(e){VYE.eff="";toast(e&&e.code==="reseau"?"Effacement inachevé : il faut du réseau. Relance-le depuis le voyage.":"L'effacement n'a pas abouti.",6000);
    /* où en est-il vraiment ? on relit le voyage plutôt que de le supposer */
    if(VYE.v){const id=VYE.v.id;try{const v=await voyLire(B,id,vyRec());if(VYE.v&&VYE.v.id===id)VYE.v=v}catch(_){/* illisible pour l'instant */}vyDessine()}}}
