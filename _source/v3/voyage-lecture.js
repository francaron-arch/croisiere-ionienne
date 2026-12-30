//~ Lire un voyage passé (3.0, ticket 397) : couverture et jours en photos, page d'un jour, photo en grand, « À vérifier » du skipper.
/* Comme le carnet de la croisière : une couverture, les jours en photos, puis la journée avec ses étapes dans
   l'ordre, d'où vient chaque information, la météo enregistrée. Les grandes images ne se lisent qu'au toucher.
   Une personne désignée voit les mêmes jours, étapes et météo, et les seules photos ouvertes ; elle n'a aucune
   commande. Tout texte venu de la base passe par esc(). */

/* ---------- ouvrir ----------
   Le serveur d'abord. Voyage gardé sur ce téléphone : hors ligne, la copie tout de suite ; en ligne, elle s'affiche si
   rien n'est venu quatre secondes après le toucher, et la lecture continue derrière (un refus tardif ferme tout). */
async function vyOuvreVoyage(id){if(VYE.occupe)return;VYE.occupe=true;vyLache(); /* double toucher : un seul écran */
  const tour=++VYE.tourV,la=()=>tour===VYE.tourV;VYE.v=null;VYE.plus=null;VYE.vEtat="charge";VYE.grandes={};VYE.msg="";vyVa({vue:"voyage",id});let mi=0;
  try{const C=await vyCopieLire(id);if(!la())return;
    if(C&&!navigator.onLine){vyPose(C);return}
    if(C)mi=setTimeout(()=>{if(la()&&!VYE.v&&vyCompteCle()===C.uid){vyPose(C);VYE.occupe=false}},4000);
    await vyLit(id,tour,C)}
  finally{clearTimeout(mi);if(la())VYE.occupe=false}
  if(la()&&VYE.v)vyCouverture(tour)}
/* la couverture en grand, une seule image, après le reste */
function vyCouverture(tour){const ved=VYE.v&&vyVedettes()[0];if(ved)vyGrandeDe(ved.id,tour)}
/* Lit le voyage sur le serveur et le pose à l'écran, suivi en direct compris. C : la copie du téléphone, ou null.
   doux : le voyage est déjà affiché ; un échec de réseau ne le retire pas. Rend vrai si le serveur a répondu et que l'écran est à jour. */
async function vyLit(id,tour,C,doux){const la=()=>tour===VYE.tourV;let code="",BS=null;
  try{if(!await vyPrete())throw voyErreur("reseau");if(!la())return false;const B=vyBase();
    if(C){if(B.prete&&!B.prete()&&!B.moi().google)throw voyErreur("reseau"); /* session pas encore relue : pas une réponse */
      /* un autre compte, ou plus aucun : la copie se ferme, sans être effacée ; l'autre compte a peut-être accès lui aussi */
      if(!B.moi().google||B.moi().uid!==C.uid){await vyCompteVu(B.moi().google?B.moi().uid:"");if(!la())return false;if(!B.moi().google){vySortListe("");return false}
        C=null;if(VYE.v&&VYE.v.copie){VYE.v=null;VYE.photo=null;$("vyZ").hidden=true;$("vyZ").innerHTML="";VYE.grandes={};VYE.vEtat="charge";vyVoyDessine();syncHist()}}}
    BS=vySuivie(B,tour);let v=await voyLire(BS,id,vyRec());if(!la())return false;
    /* ce que le suivi a dit pendant que le reste se lisait : accès retiré, ou photos plus récentes */
    const S=BS.s;if(S.erreur&&voyCode(S.erreur)==="refus")throw voyErreur("refus");if(S.liste)v=vyAvecPhotos(v,S.liste);S.pose=true;
    VYE.vuA=Date.now();vyPose(v);vyCopieMaj(v);return true}
  catch(e){code=e&&e.code||"panne"}
  /* lecture ratée : son suivi, jamais posé, ne servirait à rien ; arrêté, le prochain retour sur l'appli relit tout */
  if(BS&&BS.s&&!BS.s.pose){BS.s.fin();if(VYE.fin===BS.s.fin)VYE.fin=null}
  if(!la())return false;
  if(code==="refus"){const m=C?C.mien:VYE.v?VYE.v.mien:((VYE.liste||[]).find(x=>x.id===id)||{}).mien,s=await vyPourquoi(id,m);if(!la())return false;
    /* on ne sait pas pourquoi (le propriétaire, ou pas de réponse) : la copie reste lisible, elle peut être la dernière */
    if(s==="garder"&&C){if(!VYE.v||!VYE.v.copie)vyPose(C);return false}
    vySortRefus(s==="ferme"?"ferme":"refus");return false}
  if(C){if(!VYE.v)vyPose(C);return false}
  if(!doux||!VYE.v){VYE.vEtat=code;if((vyHaut()||{}).vue==="voyage")vyDessine()}
  return false}
/* refusé, absent, retiré : le même message, retour à la liste, relue (le voyage n'y est plus) */
function vySortRefus(code){vySortListe(vyMsg(code||"refus"))}
function vySortListe(msg){btLache();vyFoSauve();vyLache();vyGStop();VYE.tourV++;VYE.occupe=false;VYE.msg=msg;VYE.v=null;VYE.plus=null;VYE.grandes={};VYE.photo=null;VYE.pa=null;$("vyZ").hidden=true;$("vyZ").innerHTML="";
  while(vyHaut()&&["liste","cartes","annees"].indexOf(vyHaut().vue)<0)VYE.pile.pop();
  if(!vyHaut())VYE.pile=[{vue:"liste"}];vyCarteOte();vyDessine();syncHist();vyCharge()}
/* La grande image : celle de la copie du téléphone si elle y est (même empreinte), sinon le serveur. */
async function vyGrandeLit(v,id){const c=await vyCopieImage(v,v.photos.find(p=>p.id===id));if(c)return c;
  if(v.copie&&!vyBase())throw voyErreur("reseau");return voyGrande(vyBase(),v.id,id)}
const VY_DEMANDES=new Set(); /* lectures en cours : un écran redessiné ne relit pas la même image */
async function vyGrandeDe(photo,tour){const v=VYE.v,cle=tour+" "+photo;if(!v||VYE.grandes[photo]||VY_DEMANDES.has(cle))return;VY_DEMANDES.add(cle);
  try{const g=await vyGrandeLit(v,photo);if(tour!==VYE.tourV||!g||!VYE.v||!VYE.v.photos.some(p=>p.id===photo))return;VYE.grandes[photo]=g;
    document.querySelectorAll('#vyB img[data-grande="'+photo+'"]').forEach(el=>{el.src=g})}catch(_){/* la vignette reste */}finally{VY_DEMANDES.delete(cle)}}
/* les photos vedettes qu'on a le droit de voir, sinon la première photo visible */
function vyVedettes(){const v=VYE.v,L=(v.fiche.vedettes||[]).map(id=>v.photos.find(p=>p.id===id)).filter(Boolean);return L.length?L:v.photos.slice(0,1)}
/* la photo qui représente un jour : sa vedette si on la voit, sinon sa première photo visible */
function vyPhotoJour(d){const v=VYE.v,L=voyPhotosDuJour(v.photos,d),j=v.jours[d];return(j&&j.vedette&&L.find(p=>p.id===j.vedette))||L[0]||null}
const vyImg=(p,cls)=>'<img'+(cls?' class="'+cls+'"':"")+' src="'+esc(VYE.grandes[p.id]||p.img)+'" data-grande="'+esc(p.id)+'" alt="'+esc(p.legende||"")+'" loading="lazy" decoding="async">';

/* ---------- couverture et jours ---------- */
/* une ligne par jour navigué : d'où à où, les milles, le temps qu'il a fait */
function vyTrajetsHtml(v,dates){return dates.map(d=>{const j=v.jours[d],J=voyJournee(j,[],v.lieux),N=J.etapes.map(x=>x.nom);if(!N.length)return"";
  const de=N[0],a=N[N.length-1],M=voyMillesJour(j),meteo=voyMeteoJour(j&&j.meteo),niv=voyNiveauJour(j&&j.meteo);
  return'<button class="vytraj'+(niv?" cnv"+(niv-1):"")+'" data-vy="jour" data-id="'+d+'"><b>'+esc(voyJourNom(d))+' · '+esc(de===a?de:de+" → "+a)+'</b><span>'+esc([j.moyen==="voilier"?voyMillesTexte(M):"",meteo||"météo inconnue"].filter(Boolean).join(" · "))+'</span></button>'}).join("")}
/* ---------- le menu d'un voyage (#582) ---------- */
const vyArbre=()=>{const v=VYE.v;return arbreVoyage({mien:v.mien,copie:!!v.copie,etat:v.fiche.etat,bat:!!v.fiche.bat},(v.retirees||[]).length+(v.ajCaches||[]).length)};
/* les pages qui sont des écrans de la pile à part ; les autres sont l'écran « voyage » avec sa page (h.p) */
const VY_ECRANS=["carte","bateau","qui","partage","choix","retraits"];
const VY_PAGES={jours:"Les jours",meteo:"Météo",album:"Album Google Photos",acces:"Accès et partage",photos:"Photos",gerer:"Ce voyage"};
/* une rubrique à une seule page l'ouvre directement ; sinon sa liste */
const vyVers=(e,un)=>{const p=un||e.pages.length===1?e.pages[0].id:e.k;return VY_ECRANS.includes(p)?'data-vy="'+p+'"':'data-vy="ong" data-id="'+p+'"'};
const vyAttente=k=>k==="acces"&&VYE.v.mien&&VYE.veut?VYE.veut[VYE.v.id]||0:k==="photos"?vyDemandes(VYE.v):0;
const vyPuce=n=>n?'<span class="cnt">'+n+'</span>':"";
/* la liste d'une rubrique à plusieurs pages */
function vyListeRubrique(k){const e=vyArbre().find(x=>x.k===k);if(!e)return"";
  return'<div class="vyrubl">'+e.pages.map(p=>'<button data-vy="'+p.id+'"><b>'+esc(p.t)+'</b>'+vyPuce(p.id==="partage"?vyAttente("acces"):p.id==="retraits"?vyDemandes(VYE.v):0)+'<em aria-hidden="true">›</em></button>').join("")+'</div>'}
/* le sommaire : la grande photo, les rubriques, puis les jours. En écran large il cède la place aux jours (voyages.css). */
function vySommaireHtml(v,alertes){const f=v.fiche,P=vyVedettes()[0],mi={mn:f.mn||0,connu:f.mnSur!==false};
  const bas=(vyPeutAjouter()?'<button data-vy="ajout">＋ Ma photo ou ma note</button>':"")+(vyAlbumHtml()?'<button data-vy="ong" data-id="album">📷 Album photos</button>':"");
  return'<div class="vysom">'+(P?vyImg(P):"")+'<div class="vysomb"><span class="vypill">'+esc(voyPeriode(f.debut,f.fin))+(f.zone?" · "+esc(f.zone):"")+'</span>'+
    '<p>'+esc(voyMillesTexte(mi))+(batNom(f)?" · "+esc(batNom(f)):"")+'</p><h2>'+esc(f.titre)+'</h2>'+alertes+
    '<div class="vyrub">'+vyArbre().map(e=>'<button '+vyVers(e)+'><i aria-hidden="true">'+e.i+'</i><b>'+esc(e.t)+'</b>'+vyPuce(vyAttente(e.k))+'</button>').join("")+'</div>'+
    (bas?'<div class="vybas">'+bas+'</div>':"")+vyBrHtml(v.id)+'<button class="btn s vyjrs" data-vy="ong" data-id="jours">Revoir les jours →</button></div></div>'}
/* le menu de gauche, en écran large : les jours, puis les mêmes rubriques, celle de la page dépliée */
function vyMenuHtml(){const v=VYE.v,h=vyHaut();if(!v||!h||!["voyage","jour","carte","bateau","qui","partage","choix","retraits","ajout","corriger"].includes(h.vue))return"";
  const ici=h.vue==="voyage"?h.p||"jours":h.vue==="jour"||h.vue==="corriger"||h.vue==="ajout"?"jours":h.vue,on=x=>x?' class="on" aria-current="page"':"";
  return'<button class="vymr" data-vy="mliste">‹ Mes voyages</button><p>'+esc(v.fiche.titre)+'</p><button data-vy="ong" data-id="jours"'+on(ici==="jours")+'><i>📅</i><b>Les jours</b></button>'+
    vyArbre().map(e=>{const seule=e.pages.length===1,dedans=!seule&&(e.k===ici||e.pages.some(p=>p.id===ici));
      return'<button '+vyVers(e,!seule)+on(seule&&e.pages[0].id===ici)+'><i>'+e.i+'</i><b>'+esc(e.t)+'</b>'+vyPuce(dedans?0:vyAttente(e.k))+(seule?"":'<em aria-hidden="true">'+(dedans?"▾":"›")+'</em>')+'</button>'+
        (dedans?'<div>'+e.pages.map(p=>'<button data-vy="'+p.id+'"'+on(p.id===ici)+'><b>'+esc(p.t)+'</b></button>').join("")+'</div>':"")}).join("")}
/* Un choix dans le menu de gauche remplace la page : on redescend au sommaire sans empiler. Faux : saisie gardée. */
function vyAuSommaire(){const i=VYE.pile.findIndex(x=>x.vue==="voyage"&&!x.p);if(i<0)return false;if(VYE.pile.length===i+1)return true;
  if(!vyPeutQuitter())return false;VYE.pile.length=i+1;VYE.co=VYE.fo=VYE.ch=null;VYE.pa=null;vyCarteOte();vyDessine();syncHist();return true}
function vyVoyageHtml(p){const v=VYE.v;
  if(VYE.vEtat==="charge")return'<p class="hint2 vyatt" role="status">J\'ouvre le voyage…</p>';
  if(!v)return'<div class="empty">'+(VYE.vEtat==="quota"?"La base a atteint sa limite pour aujourd'hui. Réessaie demain.":VYE.vEtat==="panne"?"Ça n'a pas marché. Réessaie dans un instant.":"Il faut du réseau pour ouvrir ce voyage.")+'<br><button class="btn s sm" data-vy="reessayer">Réessayer</button></div>';
  const f=v.fiche,V=vyVedettes(),dates=voyDates(f.debut,f.fin),mi={mn:f.mn||0,connu:f.mnSur!==false},e=v.mien?vyEtatTxt(Object.assign({id:v.id},f)):"",copie=v.id===HI.id&&f.etat==="import";
  let h='<figure class="cnhero vyhero">'+(V[0]?'<button class="vyph" data-vy="photo" data-id="'+esc(V[0].id)+'" aria-label="Ouvrir la photo">'+vyImg(V[0])+'</button>':'<div class="vysans"></div>')+
    '<div><h2>'+esc(f.titre)+'</h2><span>'+esc(voyPeriode(f.debut,f.fin))+(batNom(f)?' · '+esc(batNom(f)):"")+'</span></div></figure>';
  if(V.length>1)h+='<div class="vyved">'+V.slice(1,3).map(p=>'<button class="vyph" data-vy="photo" data-id="'+esc(p.id)+'" aria-label="Ouvrir la photo">'+vyImg(p)+'</button>').join("")+'</div>';
  if(v.copie)h+='<p class="alr vycop" role="status">Copie du téléphone</p>';
  if(e)h+='<p class="alr" role="status">'+esc(e)+(copie?' : toi seul la lis pour l\'instant.':f.etat==="retrait"?' : touche « Effacer ce voyage » pour finir.':' : reprends-le avec le même fichier, depuis « Importer un voyage ».')+'</p>';
  h+='<p class="vyres">'+(f.zone?'<b>'+esc(f.zone)+'</b> · ':"")+esc(voyMillesTexte(mi))+' · '+esc(voyMeteoTexte(f.meteo))+'</p>';
  {const eau=voyEau(v.jours);if(eau!==null)h+='<p class="vyeau">💧 Eau de mer : <b>'+eau+' °C</b></p>'}
  if(f.resume)h+='<p class="vytxt">'+esc(f.resume)+'</p>';
  h+='<div id="vyAlb">'+vyAlbumHtml()+'</div>';
  if(vyPeutAjouter())h+='<button class="btn vybc" data-vy="ajout">＋ Ajouter ma photo ou ma note</button>';
  h+=vyBrHtml(v.id);
  /* une demande de retrait à traiter se voit dès l'arrivée, pas seulement dans « Photos » */
  const dem=v.mien&&!v.copie?vyDemandes(v):0;if(dem)h+=vyRetraitsBouton(v);
  /* les jours en photos ; un jour dont on ne voit aucune photo s'affiche comme un jour sans photo */
  h+=dates.map(d=>{const j=v.jours[d],p=vyPhotoJour(d),n=voyPhotosDuJour(v.photos,d).length,J=voyJournee(j,[],v.lieux),noms=[];
    for(const x of J.etapes)if(noms.indexOf(x.nom)<0)noms.push(x.nom);
    const m=j&&j.meteo;
    return'<button class="cnjour'+(p?"":" lieu vyjs")+'" data-vy="jour" data-id="'+d+'">'+(p?'<img src="'+esc(p.img)+'" alt="" loading="lazy">':"")+
      vyPastille(m)+
      '<b>'+esc(voyJourNom(d))+'</b><span>'+esc(noms.join(" · ")||"Rien de connu ce jour-là")+(n?' · '+n+(n>1?" photos":" photo"):"")+'</span></button>'}).join("");
  h+=vyTextesHtml(voyTextesSansJour(v.textes,v.jours));
  const titre=t=>'<h1>'+t+'</h1>';
  if(p==="meteo")return titre("Météo")+vyMtHtml(v)+(vyMeteoHtml(v.jours,dates)||'<div class="empty">Météo inconnue pour ce voyage.</div>')+vyMiniCarte(null,true)+vyTrajetsHtml(v,dates);
  if(p==="album")return titre("Album Google Photos")+'<div id="vyAlb">'+vyAlbumHtml()+'</div>';
  if(p==="acces"||p==="photos")return titre(vyArbre().some(x=>x.k===p)?esc(vyArbre().find(x=>x.k===p).t):VY_PAGES[p])+vyListeRubrique(p);
  if(p==="gerer"){const mien=v.mien&&!v.copie;let g=titre(mien?"Ce voyage":"Sur ce téléphone");
  if(mien)g+=(f.etat==="complet"?'<button class="btn s vybc" data-vy="exporter">Exporter pour une IA</button>':"");
  g+='<div id="vyG" class="vygarde">'+vyGHtml()+'</div>';
  /* pour le skipper seul : ce qui a été supposé à la reprise, la place prise, effacer */
  if(v.mien&&!v.copie){
    if(v.suppose.length)g+='<details class="vysup"><summary>À vérifier ('+v.suppose.length+')</summary><p class="hint2">Ce qui a été supposé en reprenant ce voyage. Tu es seul à voir cette liste ; tu pourras corriger plus tard.</p><ul>'+
      v.suppose.map(s=>'<li>'+esc(s.quoi)+(s.ou?' <small>'+esc(s.ou)+'</small>':"")+'</li>').join("")+'</ul></details>';
    /* comptées sur ce qui est là : une photo effacée depuis l'import ne compte plus */
    const T=v.photos.concat(v.retirees||[]);g+='<p class="hint2 vypl">'+T.length+(T.length>1?" photos":" photo")+', '+vyMo(T.reduce((n,p)=>n+(p.po||0),0)||v.entree.octets)+' utilisés. Une photo fermée n\'est visible que de toi.</p>'+
      '<button class="btn d vyeff" data-vy="effacer"'+(VYE.eff?" disabled":"")+'>'+(VYE.eff?"⏳ "+(VYE.effDe===v.id?esc(VYE.eff):"Un autre voyage s'efface…"):f.etat==="retrait"?"Finir d'effacer ce voyage":"Effacer ce voyage")+'</button>'}
  return g}
  if(p==="jours")return h;
  /* ce qui ne doit pas attendre qu'on ouvre une rubrique */
  const alertes=(v.copie?'<p class="alr vycop" role="status">Copie du téléphone</p>':"")+(e?'<p class="alr" role="status">'+esc(e)+'</p>':"")+(dem?vyRetraitsBouton(v):"");
  return vySommaireHtml(v,alertes)+'<div class="vysomj">'+h+'</div>'}

/* ---------- un jour ---------- */
function vyTypeTxt(t){return{depart:"Départ",passage:"Passage",bain:"Baignade",port:"Port",nuit:"Nuit"}[t]||""}
function vyVignettes(L){return'<div class="cngrille vygr3">'+L.map(p=>'<button class="vyph" data-vy="photo" data-id="'+esc(p.id)+'" aria-label="Ouvrir la photo'+(p.legende?" : "+esc(p.legende):"")+'"><img src="'+esc(p.img)+'" alt="'+esc(p.legende||"")+'" loading="lazy">'+
  (VYE.v.mien&&!p.ouverte?'<small title="Visible de toi seul">🔒</small>':"")+'</button>').join("")+'</div>'}
/* matin, midi, soir : les trois cases du carnet, pour les moments connus seulement */
function vyMomentsHtml(m){const L=voyMoments(m);if(!L.length)return"";
  return'<div class="cnparts vyparts">'+L.map(x=>'<div><b>'+esc(x.nom)+'</b>'+(x.ciel?'<span>'+(x.ico?x.ico+" ":"")+esc(x.ciel)+'</span>':"")+(x.ligne?'<strong>'+esc(x.ligne)+'</strong>':"")+(x.rafales===null?"":'<small>rafales '+x.rafales+'</small>')+'</div>').join("")+'</div>'}
/* la pastille d'un bandeau de jour : icône du ciel, température, vent le plus fort ; ce qu'on ne sait pas n'y est pas */
function vyPastille(m){if(!m)return"";const ic=voyCielIco(m.ciel),P=[];
  if(voyNombre(m.tmax,-30,60))P.push(Math.round(m.tmax)+"°");if(voyNombre(m.vent,0,150))P.push(Math.round(m.vent)+" nd max");else if(voyNombre(m.rafales,0,200))P.push("rafales "+Math.round(m.rafales));
  const t=(ic?ic+" ":m.ciel&&!P.length?esc(m.ciel):"")+P.join(" · ");return t?'<em'+(m.ciel?' title="'+esc(m.ciel)+'"':"")+'>'+t+'</em>':""}
/* La météo de la semaine, dessinée comme le graphe du carnet de la croisière (mêmes classes, mêmes couleurs, mêmes
   mots) : barre du vent le plus fort, jour, ciel, houle, flèche et côté d'où vient le vent, vent, rafales. Un jour
   sans météo garde sa colonne et le dit : on ne devine rien. */
function vyMeteoHtml(jours,dates){const T=voyMeteoTable(jours,dates);if(!T)return"";
  return'<div class="cngraf vygraf"><div class="cnbars">'+T.map(x=>'<button data-vy="jour" data-id="'+x.d+'" aria-label="'+esc(voyJourNom(x.d)+" : "+(voyMeteoJour(jours[x.d]&&jours[x.d].meteo)||"météo inconnue"))+'">'+
    '<u>'+(x.niv?'<i class="cnv'+(x.niv-1)+'" style="height:'+(6+Math.round((x.haut||0)*48))+'px"></i>':"")+'</u><b>'+esc(voyJourNom(x.d,true))+'<br>'+(+x.d.slice(8))+'</b>'+
    ("haut"in x?'<span>'+(x.ico||"·")+'</span><span>'+(x.houle?esc(x.houle)+" m":"–")+'</span><span>'+(x.cap===null?"·":'<em style="transform:rotate('+x.cap+'deg)">↓</em>')+'</span><span>'+(esc(x.de)||"·")+'</span><strong>'+(x.vent===null?"–":x.vent)+'</strong><small>'+(x.raf===null?"–":x.raf)+'</small>'
      :'<small class="cnsans">–</small>')+'</button>').join("")+'</div>'+(T.some(x=>!("haut"in x))?'<p class="cnleg cnsl">– : météo inconnue</p>':"")+
    '<p class="cnleg">'+[1,2,3,4].map(n=>'<span><i class="cnv'+(n-1)+'"></i>'+esc(voyNiveauNom(n).toLowerCase())+'</span>').join("")+'</p><p class="cnleg">jour · ciel · houle · vent d\'où il vient · <b>max en nœuds</b> · rafales</p></div>'}
/* La carte dans la page (dessin simple, sans réseau) : tout le voyage, ou les étapes d'un jour. La toucher ouvre la grande carte. */
function vyMiniCarte(d,vent){const v=VYE.v,K=vyCarteModele(),R=d?K.reperes.filter(r=>r.jours.indexOf(d)>=0):K.reperes,B=d?K.traits.filter(t=>t.jour===d):K.traits,T=vent?voyTraitsVent(B,v.jours):B;
  if(!R.length&&!T.length)return"";const cadre=voyCadre(R.map(r=>[r.a,r.o]).concat(...T.map(t=>t.pts)),d?.35:.15);if(!cadre)return"";
  /* dans une journée, les numéros sont ceux des étapes du jour (1, 2, 3), pas ceux du voyage */
  /* un lieu où l'on passe deux fois dans la journée porte ses deux numéros (« 1·3 ») */
  const num=r=>{if(!d)return String(r.n);const E=voyJournee(v.jours[d],voyPhotosDuJour(v.photos,d),v.lieux).etapes.map(x=>x.e),N=[];for(let k=0;k<E.length;k++)if(r.etapes.indexOf(E[k].id)>=0)N.push(k+1);return N.length?N.join("·"):String(r.n)};
  return'<div class="vycarte vymini" data-vy="carte" role="button" tabindex="0" aria-label="Ouvrir la grande carte">'+vySvg({cadre,h:d?170:300,points:R.map(r=>({a:r.a,o:r.o,n:num(r),i:K.reperes.indexOf(r),nom:num(r)+". "+r.nom})),traits:T,action:"carte",label:d?"Carte de la journée":"Carte du voyage"})+'</div>'+
    (T.some(t=>t.niv)?'<p class="hint2 vyvent">Chaque trajet a la couleur de son vent'+(T.some(t=>typeof t.cap==="number")?' ; la flèche part du côté d\'où il vient':"")+'.</p>':"")}
function vyJourHtml(d){const v=VYE.v;if(!v)return"";setTimeout(friseCale);
  /* la photo de tête en grand (la vignette d'une photo en hauteur, étirée, est floue) : demandée à chaque ouverture, la vignette reste sans réseau */
  {const t=vyPhotoJour(d);if(t)vyGrandeDe(t.id,VYE.tourV)}const f=v.fiche,dates=voyDates(f.debut,f.fin),j=v.jours[d],P=voyPhotosDuJour(v.photos,d),J=voyJournee(j,P,v.lieux),p=vyPhotoJour(d),mi=voyMillesJour(j);
  let h='<nav class="cnfrise vyfr" aria-label="Les jours">'+dates.map(k=>'<button data-vy="jour" data-id="'+k+'"'+(k===d?' class="on" aria-current="true"':"")+' aria-label="'+esc(voyJourNom(k))+'"><small>'+esc(voyJourNom(k,true))+'</small>'+(+k.slice(8))+(voyPhotosDuJour(v.photos,k).length?'<i></i>':"")+'</button>').join("")+'</nav>'+
    '<figure class="cnhero vyhero">'+(p?'<button class="vyph" data-vy="photo" data-id="'+esc(p.id)+'" aria-label="Ouvrir la photo du jour">'+vyImg(p)+'</button>':'<div class="vysans"></div>')+'<div><h2>'+esc(voyJourNom(d))+'</h2><span>'+esc(j&&j.titre||"")+'</span></div></figure>';
  /* ce qui manque est dit, sans trou ni erreur */
  {const m=j&&j.meteo,nv=voyNiveauJour(m),mil=j&&j.moyen==="voilier"?(mi.connu?String(mi.mn).replace(".",",")+" milles":"milles inconnus"):"";
    /* l'encadré du carnet : le niveau en un mot, à sa couleur, puis la phrase */
    h+=(m&&(nv||voyMeteoJour(m))?'<div class="cnmet'+(nv?" cnv"+(nv-1):"")+'">'+(nv?'<b>'+esc(voyNiveauNom(nv))+'</b>':"")+'<p class="cnwx">'+(voyCielIco(m.ciel)?voyCielIco(m.ciel)+" ":"")+esc(voyMeteoJour(m))+'</p>'+(mil?'<small>'+esc(mil)+'</small>':"")+'</div>':'<p class="vyres">'+(voyMoments(m).length?"":"Météo inconnue"+(mil?" · ":""))+(mil?esc(mil):"")+'</p>')+vyMomentsHtml(m)+vyMiniCarte(d)}
  if(j&&j.note)h+='<p class="vytxt">'+esc(j.note)+'</p>';
  if(!J.etapes.length&&!(j&&j.etapes&&j.etapes.length))h+='<div class="empty">Aucune étape connue ce jour-là.</div>';
  h+=J.etapes.map((x,i)=>'<section class="vyet'+(voyEtapeInconnue(x.e)?" inc":"")+'"><h3><i>'+(i+1)+'</i> '+esc(x.nom)+'</h3>'+(v.mien&&!voyEtapeInconnue(x.e)&&voyDouteux(x.e,v.lieux[x.e.lieu],v.suppose,d)?'<p class="vydoute">⚠ Douteux : '+esc(voyDouteux(x.e,v.lieux[x.e.lieu],v.suppose,d))+'</p>':"")+'<p class="vypr">'+esc([voyEtapeInconnue(x.e)?"":vyTypeTxt(x.e.type),x.e.h||"",voyEtapeInconnue(x.e)?"Ni position ni photo ce jour-là : rien n'est deviné.":x.preuve].filter(Boolean).join(" · "))+'</p>'+
    (x.e.note&&!voyEtapeInconnue(x.e)?'<p class="vytxt">'+esc(x.e.note)+'</p>':"")+(x.photos.length?vyVignettes(x.photos):"")+'</section>').join("");
  if(J.reste.length)h+='<section class="vyet"><h3>'+(J.etapes.length?"Autres photos du jour":"Photos du jour")+'</h3>'+vyVignettes(J.reste)+'</section>';
  if(!P.length)h+='<p class="hint2 vynp">Pas de photo ce jour-là.</p>';
  return h+vyTextesHtml(voyTextesDuJour(v.textes,d,j))+vyAjoutsHtml(d)+(v.mien&&!v.copie&&f.etat==="complet"?'<button class="btn s vybc" data-vy="corriger" data-d="'+d+'">✏️ Corriger cette journée</button><button class="btn s vybc" data-vy="choix" data-d="'+d+'">Choisir les photos de ce jour</button>':"")+'<button class="btn s vybc" data-vy="carte">🗺️ Carte du voyage</button>'}

/* les textes d'une croisière passée en historique (ticket 407) : souvenirs sans photo, notes d'équipage, livre de bord, équipage */
function vyTextesHtml(L){return L.length?'<section class="vyet vytx">'+L.map(t=>{const l=t.lieu&&VYE.v.lieux[t.lieu];return'<div><h3>'+esc({souvenir:"Souvenir",note:"Note"+(l?" · "+l.nom:""),bord:"Livre de bord",equipage:"L'équipage"}[t.genre])+'</h3><p class="vytxt">'+esc(t.texte)+(t.nom?' <small>— '+esc(t.nom)+'</small>':"")+'</p></div>'}).join("")+'</section>':""}

/* ---------- gestes dans un voyage ---------- */
function vyClicVoyage(a,t){const id=t.dataset.id;
  /* une page du voyage : toujours posée sur le sommaire, « retour » y ramène. « jours » en écran large est le sommaire lui-même. */
  if(a==="ong"){const h=vyHaut();if(!vyAuSommaire())return;
    if(!(id==="jours"&&navLarge()))vyVa({vue:"voyage",id:vyHaut().id||h.id,p:id});$("vyP").scrollTop=0;return}
  if(a==="mliste"){if(vyAuSommaire())history.back();return}
  if(a==="jour"){if(!VYE.v)return;const h=vyHaut();
    /* d'un jour à l'autre par la frise : on reste au même niveau, « retour » revient au voyage */
    if(h.vue==="jour"){h.d=id;vyDessine();$("vyP").scrollTop=0}else vyVa({vue:"jour",d:id})}
  else if(a==="carte"){if(VYE.v&&vyHaut().vue!=="carte")vyVa({vue:"carte"})}
  else if(a==="photo")vyPhoto(id)
  else if(a==="reessayer"){const h=vyHaut();VYE.occupe=false;VYE.pile.pop();vyOuvreVoyage(h.id)}
  else if(a==="effacer")vyEffacer()
  else if(a==="repere")vyRepere(+id)
  else if(a==="zx")history.back()
  else if(a==="zp"||a==="zs")vyPhotoPas(a==="zs"?1:-1)
  else if(a==="zr")vyPhotoCharge()
  else if(!btClic(a)&&!vyClicQui(a)&&!vyClicRetrait(a,t)&&!vyClicPartage(a,t)&&!vyClicGarde(a)&&!vyClicChoix(a,t)&&!vyClicCorriger(a,t)&&!vyClicAjout(a,t))vyClicImport(a,t)}

/* ---------- photo en grand ----------
   La grande image n'est lue qu'ici, au toucher. Si elle n'arrive pas, on le dit ; si l'accès a été retiré
   entre-temps, on revient à la liste avec le message commun. */
function vyPhoto(id){const v=VYE.v;if(!v||VYE.photo)return;const p=v.photos.find(x=>x.id===id);if(!p)return;
  VYE.photo={id,etat:"charge"};vyPhotoDessine();syncHist();vyPhotoCharge()}
function vyPhotoFerme(){VYE.photo=null;const z=$("vyZ");z.hidden=true;z.innerHTML="";vyAnnulDessine();syncHist()}
function vyPhotoSerie(){const v=VYE.v,h=vyHaut(),p=v.photos.find(x=>x.id===VYE.photo.id);return h.vue==="jour"&&p?voyPhotosDuJour(v.photos,p.jour):v.photos}
function vyPhotoPas(n){const L=vyPhotoSerie(),i=L.findIndex(x=>x.id===VYE.photo.id),s=L[i+n];if(!s)return;VYE.photo={id:s.id,etat:"charge"};vyPhotoDessine();vyPhotoCharge()}
async function vyPhotoCharge(){const z=VYE.photo,v=VYE.v,B=vyBase();if(!z||!v)return;const id=z.id;z.etat="charge";z.copie=!!v.copie;
  if(VYE.grandes[id]){z.etat="ok";vyPhotoDessine();return}
  vyPhotoDessine();
  try{const g=await vyGrandeLit(v,id);if(VYE.photo!==z)return;
    if(g){VYE.grandes[id]=g;z.etat="ok"}
    else{
      /* plus lisible : fermée ou cachée entre-temps, ou accès retiré. On vérifie le voyage : refusé → retour à la liste. */
      /* la fiche suffit à le savoir : on ne relit pas tout le voyage */
      let f=null,pb="";try{f=await voyAppel(B.fiche(v.id))}catch(e){pb=e&&e.code}
      if(VYE.photo!==z)return;if(!pb&&(!f||f.etat==="retire"||(!v.mien&&f.etat!=="complet"))){const s=await vyPourquoi(v.id,v.mien);if(VYE.photo===z&&!(v.copie&&s==="garder"))vySortRefus(s==="ferme"?"ferme":"refus");if(VYE.photo!==z)return}
      z.etat="absente"}}
  catch(e){if(VYE.photo!==z)return;if(e&&e.code==="refus"){vySortRefus();return}z.etat="reseau"}
  vyPhotoDessine()}
function vyPhotoDessine(){const z=VYE.photo,el=$("vyZ"),v=VYE.v;if(!z||!v)return;const p=v.photos.find(x=>x.id===z.id)||{},L=vyPhotoSerie(),i=L.findIndex(x=>x.id===z.id);vyAnnulDessine();
  el.hidden=false;
  el.innerHTML='<button class="vyzx" data-vy="zx" aria-label="Fermer la photo">✕</button>'+
    (z.etat==="ok"?'<img class="vyzi" src="'+esc(VYE.grandes[z.id])+'" alt="'+esc(p.legende||"Photo du voyage")+'">':
     p.img&&z.etat!=="absente"?'<img class="vyzi flou" src="'+esc(p.img)+'" alt="">':"")+
    '<div class="vyzb">'+(z.etat==="charge"?'<p role="status">⏳ La photo arrive…</p>':z.etat==="reseau"?'<p role="alert">La photo n\'arrive pas : il faut du réseau. <button class="btn s sm" data-vy="zr">Réessayer</button></p>':z.etat==="absente"?'<p role="alert">Cette photo ne peut pas s\'afficher.</p>':"")+
    (p.legende?'<p class="vyzl">'+esc(p.legende)+'</p>':"")+
    '<div class="vyzn"><button class="btn s sm" data-vy="zp"'+(i>0?"":" disabled")+' aria-label="Photo précédente">‹</button><span>'+(i>=0?(i+1)+" sur "+L.length:"")+'</span><button class="btn s sm" data-vy="zs"'+(i>=0&&i<L.length-1?"":" disabled")+' aria-label="Photo suivante">›</button></div>'+vyRetireHtml(z,v)+'</div>'}

/* ---------- effacer (skipper) ---------- */
async function vyEffacer(){const v=VYE.v,B=vyBase();if(!v||!v.mien||VYE.eff)return;
  if(!confirm("Effacer ce voyage ? Ses jours, ses photos et ses accès sont retirés pour tout le monde. Les autres voyages ne bougent pas."))return;
  vyLache();vyGStop();VYE.eff="Effacement…";VYE.effDe=v.id;vyDessine();
  try{await voyEffacer(B,v.id,vyRec(),e=>{VYE.eff={retrait:"Je ferme le voyage…",acces:"Je retire les accès…",photos:"Je retire les photos…",dossiers:"Je vide le reste…",fiche:"Dernière étape…"}[e]||"Effacement…";const b=document.querySelector("#vyB .vyeff");if(b&&VYE.v&&VYE.v.id===v.id)b.textContent="⏳ "+VYE.eff});
    await vyCopieOte(B.moi().uid,v.id);VYE.annuls=VYE.annuls.filter(x=>x.v!==v.id);VYE.eff="";
    /* il quitte aussi les listes déjà lues, ici et dans le menu du skipper : on ne lui donne plus d'accès */
    if(VYE.liste)VYE.liste=VYE.liste.filter(x=>x.id!==v.id);if(VA.liste)VA.liste=VA.liste.filter(x=>x.id!==v.id);if(VA.v===v.id){VA.v=null;VA.acces=null;VA.remis=null}vaDessine();
    if(VYE.pile.some(h=>h.vue==="voyage"&&h.id===v.id)){vySortListe("Voyage effacé.");return}
    /* parti ailleurs pendant ce temps (liste, autre voyage même encore en chargement, import) : cet écran reste */
    toast("Voyage effacé.");const h=vyHaut();
    if(h&&["liste","cartes","annees"].indexOf(h.vue)>=0)vyCharge();else{VYE.relire=true;if(VYE.pa&&VYE.pa.tous)VYE.pa.tous=VYE.pa.tous.filter(x=>x.v!==v.id);if(h&&(h.vue==="voyage"&&VYE.v||h.vue==="personnes"||h.vue==="personne"))vyDessine()}}
  catch(e){VYE.eff="";toast(e&&e.code==="reseau"?"Effacement inachevé : il faut du réseau. Relance-le depuis le voyage.":e&&e.code==="demandes"?"Rien n'est effacé : des photos retirées attendent ta décision. Ouvre « Photos retirées », puis recommence.":"L'effacement n'a pas abouti.",6000);
    /* où en est-il vraiment ? on relit le voyage plutôt que de le supposer */
    if(VYE.v){const id=VYE.v.id;try{const v=await voyLire(B,id,vyRec());if(VYE.v&&VYE.v.id===id)VYE.v=v}catch(_){/* illisible pour l'instant */}vyDessine()}}}
