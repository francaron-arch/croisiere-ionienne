//~ Ajouter sa photo ou sa note à un voyage passé (3.0, ticket 406) : bouton orange, brouillon, liste, retirer.
//~ Sommaire : brouillons du téléphone · formulaire · envoi · ajouts d'une journée · gestes · photos retirées du skipper.
/* Une personne désignée ajoute, sans relecture, avec son nom. Le brouillon reste sur le téléphone tant qu'il n'est
   pas parti (base à part, par compte et par voyage) ; il part une seule fois : un numéro déjà pris par le même contenu
   veut dire « déjà passé ». VYE.aj : la journée lue {v, d, L, noms, etat} ; VYE.fo : le formulaire ouvert. */

/* ---------- brouillons ---------- */
const vyBrNom=()=>vyRec()?"voyages-brouillons-rec":"voyages-brouillons";
function vyBrFais(mode,f){return new Promise((oui,non)=>{const r=indexedDB.open(vyBrNom(),1);r.onupgradeneeded=()=>r.result.createObjectStore("b",{keyPath:"k"});r.onerror=()=>non(r.error);
  r.onsuccess=()=>{const d=r.result,t=d.transaction("b",mode),q=f(t.objectStore("b"));t.oncomplete=()=>{d.close();oui(q&&q.result)};t.onerror=t.onabort=()=>{d.close();non(t.error)}}})}
async function vyBrouillons(uid){if(!window.indexedDB)return[];try{return((await vyBrFais("readonly",o=>o.getAll()))||[]).filter(b=>!uid||b.uid===uid)}catch(_){return[]}}
const vyBrPose=b=>vyBrFais("readwrite",o=>o.put(b)),vyBrOte=k=>vyBrFais("readwrite",o=>o.delete(k));
/* pendant un envoi : un brouillon jeté entre-temps n'est pas réécrit, et plus rien n'en part */
const vyBrExiste=async k=>!!await vyBrFais("readonly",o=>o.get(k)),vyBrMaj=async b=>{if(await vyBrExiste(b.k))await vyBrPose(b)};
async function vyBrouillonsCombien(uid){return(await vyBrouillons(uid)).length}
/* à la déconnexion (ce compte) ou pour tout ce téléphone (uid vide : tous) */
async function vyBrouillonsOte(uid){for(const b of await vyBrouillons(uid))try{await vyBrOte(b.k)}catch(_){/* la base part avec le site */}LS.set("ion27:vybr",null);VYE.br=[]}
/* le compte connecté ; sans la connexion (hors ligne), celui retenu avec les copies */
const vyBrMoi=()=>{const B=vyBase(),m=B&&B.moi();return m&&m.google?m.uid:vyCompteCle()||LS.get("ion27:vybr")||""};
/* ceux du compte connecté, pour les montrer sur « Mes voyages » et dans le voyage */
async function vyBrCharge(){const uid=vyBrMoi(),L=uid?await vyBrouillons(uid):[],avant=JSON.stringify(VYE.br);VYE.br=L.map(b=>({k:b.k,v:b.v,titre:b.titre,jour:b.jour,texte:b.texte,n:b.imgs.length,fait:b.fait,etat:b.etat,raison:b.raison||""}));return JSON.stringify(VYE.br)!==avant}
function vyBrHtml(v){const L=(VYE.br||[]).filter(b=>!v||b.v===v);if(!L.length)return"";
  return'<div class="vygarde"><h3>Pas encore envoyé</h3>'+L.map(b=>'<p><b>'+esc(b.titre||"Voyage")+'</b> · '+esc(voyJourNom(b.jour))+(b.n?" · "+(b.n-b.fait)+" photo(s)":"")+'<br><small>'+(b.etat==="refus"?esc(b.raison||"Refusé : tu n'as peut-être plus accès."):"Partira dès que le réseau sera là.")+'</small></p>'+
    (b.texte?'<textarea class="vylien" readonly rows="2" aria-label="Ton texte">'+esc(b.texte)+'</textarea>':"")+'<button class="btn s sm" data-vy="br-go" data-id="'+esc(b.k)+'">Envoyer</button> <button class="btn d sm" data-vy="br-ote" data-id="'+esc(b.k)+'">Jeter</button>').join("")+'</div>'}

/* ---------- formulaire ---------- */
const vyPeutAjouter=()=>!!VYE.v&&!VYE.v.mien&&VYE.v.fiche.etat==="complet"&&(VYE.plus&&VYE.plus.v===VYE.v.id&&VYE.plus.statut||VYE.v.statut)!=="invite"; /* la copie du téléphone garde le statut */
function vyFoOuvre(d){const v=VYE.v;if(!vyPeutAjouter())return;if(!vyBrMoi())return;
  VYE.fo={v:v.id,uid:vyBrMoi(),titre:v.fiche.titre,d:d||v.fiche.debut,etape:"",nom:VYE.monNom||"",texte:"",imgs:[],msg:"",occupe:false};vyVa({vue:"ajout"})}
function vyAjoutHtml(){const F=VYE.fo,v=VYE.v;if(!F||!v)return"";const M=voyAjoutMax(),E=(v.jours[F.d]&&v.jours[F.d].etapes||[]).filter(e=>!voyPointTrajet(e,v.lieux)||voyPhotosDuJour(v.photos,F.d).some(p=>p.etape===e.id));
  return'<h1>Ajouter</h1><p class="vytxt">Les personnes du voyage le verront tout de suite, avec ton nom. Le skipper verra aussi ton adresse ; les autres, seulement ton nom.</p>'+(F.msg?'<p class="alr" role="alert">'+esc(F.msg)+'</p>':"")+
    vyCoChoix("jour","Quel jour",F.d,voyDates(v.fiche.debut,v.fiche.fin).map(d=>[d,esc(voyJourNom(d))])).replace("data-co","data-fo")+
    (E.length?vyCoChoix("etape","Où (facultatif)",F.etape,[["","Le jour entier"]].concat(E.map(e=>[esc(e.id),esc(voyEtapeNom(e,v.lieux))]))).replace("data-co","data-fo"):"")+
    '<label class="btn s vylab">'+(F.imgs.length?F.imgs.length+" photo(s) prête(s) : en ajouter":"Choisir des photos")+'<input type="file" class="vyfile" accept="image/*" multiple data-fo="fichiers" aria-label="Choisir des photos"></label>'+
    (F.imgs.length?'<div class="cngrille vygr3">'+F.imgs.map((s,i)=>'<button class="vyph" data-vy="fo-ote" data-id="'+i+'" aria-label="Enlever la photo '+(i+1)+'"><img src="'+esc(s)+'" alt=""><small>✕</small></button>').join("")+'</div>':"")+
    '<p class="hint2">Photo dans un album partagé ? Enregistre-la d\'abord depuis Google Photos. '+M.photos+' photos au plus par personne.</p>'+
    '<label class="vych1"><span>Une note</span><textarea rows="3" data-fo="texte" maxlength="'+M.texte+'">'+esc(F.texte)+'</textarea></label>'+
    '<label class="vych1"><span>Ton nom</span><input data-fo="nom" maxlength="'+M.nom+'" autocomplete="off" value="'+esc(F.nom)+'"></label>'+
    '<button class="btn skm vybc" data-vy="fo-ok"'+(F.occupe?" disabled":"")+'>'+(F.occupe?"⏳ Un instant…":"Envoyer")+'</button>'}
function vyFoDessine(){if((vyHaut()||{}).vue==="ajout")vyDessine()}
function vyFoSaisie(el){const F=VYE.fo;if(!F)return;const c=el.dataset.fo;
  if(c==="fichiers"){vyFoFichiers(el);return}
  if(c==="jour"){F.d=el.value;F.etape="";vyFoDessine()}else F[c]=el.value}
async function vyFoFichiers(input){const F=VYE.fo,f=[...input.files||[]],M=voyAjoutMax();input.value="";if(!F||!f.length||F.occupe)return;
  F.occupe=true;F.msg="";vyFoDessine();let rate=0;
  for(const x of f){if(F.imgs.length>=M.photos){F.msg=M.photos+" photos au plus.";break}
    try{const o=await vyOctets(x),url=URL.createObjectURL(new Blob([o]));
      try{const i=await new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=ko;i.src=url});const j=await vyJpeg(i,i.naturalWidth,i.naturalHeight,1200,M.img);if(j)F.imgs.push(j.t);else rate++}finally{URL.revokeObjectURL(url)}}
    catch(_){rate++}}
  F.occupe=false;if(rate)F.msg=rate+" photo(s) que le téléphone n'a pas pu préparer.";if(VYE.fo===F)vyFoDessine()}
async function vyFoEnvoie(){const F=VYE.fo,v=VYE.v;if(!F||!v||F.occupe)return;
  const nom=voyTexte(F.nom,voyAjoutMax().nom),texte=voyTexte(F.texte,voyAjoutMax().texte),uid=F.uid;
  if(!nom){F.msg="Écris ton nom : il signe ton ajout.";vyFoDessine();return}
  if(!texte&&!F.imgs.length){F.msg="Ajoute une photo ou une note.";vyFoDessine();return}
  F.occupe=F.envoi=true;vyFoDessine();VYE.monNom=nom;
  const b={k:uid+"|"+v.id+"|"+voyMarque(),uid,v:v.id,titre:v.fiche.titre,jour:F.d,etape:F.etape,nom,texte,imgs:F.imgs,fait:0,etat:"attente"};
  try{await vyBrPose(b)}catch(_){F.occupe=false;F.msg="Ce téléphone ne permet pas de garder le brouillon.";vyFoDessine();return}
  LS.set("ion27:vybr",uid); /* pour remontrer le brouillon après un redémarrage sans réseau */
  const r=await vyBrEnvoie(b.k);if(VYE.fo!==F)return;
  VYE.fo=null;VYE.aj=null;await vyBrCharge();if(r===""&&!(await vyBrouillons(uid)).length)LS.set("ion27:vybr",null);
  toast(r===""?"Ajouté.":r==="refus"?"Refusé : ton texte est gardé sous « Pas encore envoyé ».":"Pas encore envoyé : je le garde.",5000);
  if((vyHaut()||{}).vue==="ajout")history.back()}

/* le voyage se ferme pendant la saisie (accès retiré) : le texte et les photos restent en brouillon */
function vyFoSauve(){const F=VYE.fo,M=voyAjoutMax();VYE.fo=null;if(!F||F.envoi||(!F.texte&&!F.imgs.length))return;
  vyBrPose({k:F.uid+"|"+F.v+"|"+voyMarque(),uid:F.uid,v:F.v,titre:F.titre,jour:F.d,etape:F.etape,nom:voyTexte(F.nom,M.nom),texte:voyTexte(F.texte,M.texte),imgs:F.imgs,fait:0,etat:"refus",raison:"Le voyage s'est fermé avant l'envoi."}).then(vyBrCharge).then(()=>vyDessine(),()=>{})}

/* ---------- envoi ---------- */
const VYEN={enCours:{},file:Promise.resolve()};
/* un seul envoi à la fois, tous brouillons confondus : deux envois prendraient le même numéro */
function vyBrEnvoie(k){if(VYEN.enCours[k])return Promise.resolve("attente");VYEN.enCours[k]=true;
  const p=VYEN.file.then(()=>vyBrEnvoi1(k)).finally(()=>{delete VYEN.enCours[k]});VYEN.file=p.catch(()=>{});return p}
/* "" : tout est parti ; "attente" : à reprendre ; "refus" */
async function vyBrEnvoi1(k){
  let b=null;try{b=(await vyBrouillons()).find(x=>x.k===k);if(!b)return"";
    if(!navigator.onLine||!vyBase())return"attente";const B=vyBase();
    if(B.moi().uid!==b.uid)return"attente"; /* jamais sous un autre compte */
    const miens=await B.ajouts(b.v,false,{moi:true}),pris={},M=voyAjoutMax(),total=Math.max(1,b.imgs.length);for(const a of miens)pris[a.id]=1;
    /* les numéros réservés par mes autres brouillons */
    for(const x of await vyBrouillons(b.uid))if(x.k!==k&&x.v===b.v&&x.num)pris[x.num]=1;
    let photos=miens.filter(a=>a.img).length,n=0;
    while(b.fait<total){if(!await vyBrExiste(k))return"";
      const img=b.imgs[b.fait],d={nom:b.nom,texte:b.fait?"":b.texte,jour:b.jour};if(b.etape)d.etape=b.etape;if(img)d.img=img;
      let id="";
      /* b.num : un envoi était parti sous ce numéro. Pris ou identique : il est passé (même caché ou effacé depuis) */
      if(b.num){const s=await B.numeroAjout(b.v,b.num);if(s==="libre")id=b.num;else if(s==="pris"||voyMemeAjout(s,Object.assign({par:b.uid},d))){delete b.num;b.fait++;await vyBrMaj(b);continue}}
      if(img&&photos>=M.photos){b.etat="refus";b.raison="Déjà "+M.photos+" photos de toi dans ce voyage.";await vyBrMaj(b);return"refus"}
      for(;!id&&n<M.numeros;n++){const x=voyAjoutId(b.uid,n);if(!pris[x]&&await B.numeroAjout(b.v,x)==="libre")id=x}
      if(!id){b.etat="refus";b.raison="Plus de place pour tes ajouts dans ce voyage.";await vyBrMaj(b);return"refus"}
      b.num=id;await vyBrMaj(b);await B.ajouter(b.v,id,d);pris[id]=1;delete b.num;
      if(img)photos++;b.fait++;await vyBrMaj(b)}
    await vyBrOte(k);return""}
  catch(e){const i=voyIssue(e);if(b&&i==="refus"){b.etat="refus";b.raison="";try{await vyBrMaj(b)}catch(_){/* gardé tel quel */}return"refus"}return"attente"}}
/* au retour du réseau, et à l'ouverture de « Mes voyages » : les brouillons en attente partent, une fois */
async function vyBrVide(){if(!navigator.onLine||!vyBase())return;const uid=vyBase().moi().google?vyBase().moi().uid:"";if(!uid)return;let parti=false;
  for(const b of await vyBrouillons(uid))if(b.etat==="attente"&&await vyBrEnvoie(b.k)==="")parti=true;
  if(LS.get("ion27:vybr")===uid&&!(await vyBrouillons(uid)).length)LS.set("ion27:vybr",null); /* plus rien à envoyer : la connexion ne se rouvre plus pour rien */
  const change=await vyBrCharge();if(parti){VYE.aj=null;toast("Tes ajouts en attente sont partis.",4000)}
  if((parti||change)&&["liste","cartes","annees","voyage","jour"].indexOf((vyHaut()||{}).vue)>=0)vyDessine()}

/* ---------- les ajouts d'une journée ---------- */
/* le dernier retrait de chaque journée, en mémoire : « Annuler le retrait » reste proposé en revenant sur le jour */
const VY_ANNULS={};
async function vyAjCharge(d){const v=VYE.v,B=vyBase();if(!v||!B||v.copie)return;const cle=(B.moi().uid||"")+"|"+v.id+"|"+d,A=VYE.aj={v:v.id,d,cle,annul:VY_ANNULS[cle]||null,L:[],noms:{},etat:"charge",sel:"",conf:"",msg:""};
  try{const[L,N]=await voyAppel(Promise.all([B.ajouts(v.id,v.mien,{jour:d}),B.dossier(v.id,"equipage")]));if(VYE.aj!==A)return;A.L=cleanVAjouts(L,v.fiche).filter(a=>!a.cachee);A.noms=voyNoms(N);A.etat="ok"}
  catch(_){if(VYE.aj!==A)return;A.etat="reseau"}
  if((vyHaut()||{}).vue==="jour")vyDessine()}
/* sous la journée : les ajouts, lus une fois à l'ouverture */
function vyAjoutsHtml(d){const v=VYE.v;if(!v)return"";const bouton=vyPeutAjouter()?'<button class="btn vybc" data-vy="ajout" data-d="'+d+'">＋ Ajouter ma photo ou ma note</button>':"";
  if(v.copie)return bouton+'<p class="hint2">La rubrique « Ajouts » (photos et notes déjà envoyées, par toi ou les autres) n\'est pas dans la copie : il faut du réseau pour la voir.</p>'+vyBrHtml(v.id);
  const A=VYE.aj;if(!A||A.v!==v.id||A.d!==d){vyAjCharge(d);return bouton+'<p class="hint2" role="status">Je lis les ajouts…</p>'}
  let h="";
  if(A.msg)h+='<p class="alr" role="status">'+esc(A.msg)+'</p>';
  if(A.annul)h+='<p class="vyann"><button class="btn s sm" data-vy="aj-annul">↶ Annuler le retrait</button></p>';
  if(A.etat==="charge")h+='<p class="hint2" role="status">Je lis les ajouts…</p>';
  else if(A.etat==="reseau")h+='<p class="hint2">Les ajouts demandent du réseau. <button class="btn s sm" data-vy="aj-re" data-id="'+d+'">Réessayer</button></p>';
  else if(A.L.length){const moi=vyBase().moi().uid;h+='<section class="vyet"><h3>Ajouts</h3>'+A.L.map(a=>{const sien=a.par===moi,qui=voyNomAjout(a,A.noms),e=(v.jours[d]&&v.jours[d].etapes||[]).find(x=>x.id===a.etape),b=(x,t,c)=>'<button class="btn '+(c||"s")+' sm" data-vy="'+x+'" data-id="'+esc(a.id)+'">'+t+'</button>';
      let c='<article class="vyaj">'+(a.img?'<img src="'+esc(a.img)+'" alt="'+esc("Photo ajoutée par "+qui)+'" loading="lazy">':"")+(a.texte?'<p class="vytxt">'+esc(a.texte)+'</p>':"")+'<small>Ajouté par '+esc(qui)+(e?' · '+esc(voyEtapeNom(e,v.lieux)):"")+'</small> ';
      if(A.conf===a.id)c+='<div class="vyrt" role="alertdialog" aria-label="Retirer cet ajout ?"><p><b>Retirer ?</b> Il disparaît pour tout le monde.'+(sien||v.mien?"":" Le skipper verra que la demande vient de toi.")+'</p>'+b("aj-oui","Retirer","d")+b("aj-non","Garder")+'</div>';
      else c+=b("aj-ret",sien?"Retirer mon ajout":a.img?"Retirer cette photo":"Retirer cet ajout");
      if(v.mien)c+='<label class="vych1"><span>Nom de cette personne</span><input data-aj="'+esc(a.par)+'" maxlength="40" value="'+esc(A.noms["u:"+a.par]||"")+'" placeholder="'+esc(a.nom)+'"></label>';
      return c+'</article>'}).join("")+'</section>'}
  return h+bouton+(v.mien?'<button class="btn skm vybc" data-vy="choix" data-d="'+d+'">＋ Ajouter des photos</button>':"")+vyBrHtml(v.id)}

/* ---------- gestes ---------- */
async function vyAjRetire(id){const A=VYE.aj,v=VYE.v,B=vyBase();if(!A||!v||A.occupe)return;const a=A.L.find(x=>x.id===id);if(!a)return;
  if(!navigator.onLine){A.msg="Il faut du réseau : rien n'est retiré.";A.conf="";vyDessine();return}
  A.occupe=true;const sien=a.par===B.moi().uid;
  try{
    /* le sien : supprimé avec sa marque ; celui d'un autre : caché, le skipper décidera */
    if(sien&&!v.mien){await B.oterAjout(v.id,id);A.annul={neuf:a}}
    else{await B.cacher(v.id,id,v.mien,"ajouts");A.annul={cache:id}}
    VY_ANNULS[A.cle]=A.annul;A.L=A.L.filter(x=>x.id!==id);A.msg="Retiré."}
  catch(e){A.msg=voyIssue(e)==="inconnu"?"On ne sait pas encore si c'est passé : rouvre la journée.":"Ça n'a pas marché."}
  A.occupe=false;A.conf="";if(VYE.aj===A)vyDessine()}
/* remettre : un ajout supprimé se réécrit sous un numéro neuf (l'ancien est marqué), un ajout caché redevient visible */
async function vyAjAnnule(){const A=VYE.aj,v=VYE.v,B=vyBase();if(!A||!A.annul||!v||A.occupe)return;const x=A.annul;
  if(!navigator.onLine){A.msg="Il faut du réseau pour annuler.";vyDessine();return}
  A.occupe=true;delete VY_ANNULS[A.cle]; /* tout de suite : revenir sur le jour pendant l'envoi ne le repropose pas */
  try{if(x.cache)await B.annulerCacher(v.id,x.cache,"ajouts");
    else{const a=x.neuf,b={k:a.par+"|"+v.id+"|"+voyMarque(),uid:a.par,v:v.id,titre:v.fiche.titre,jour:a.jour,etape:a.etape||"",nom:a.nom,texte:a.texte,imgs:a.img?[a.img]:[],fait:0,etat:"attente"};await vyBrPose(b);await vyBrEnvoie(b.k);await vyBrCharge()}
    A.annul=null;A.occupe=false;VYE.aj=null;vyDessine()}
  catch(e){A.occupe=false;A.msg="Trop tard pour annuler, ou pas de réseau.";
    if(voyIssue(e)==="refus")A.annul=null;else VY_ANNULS[A.cle]=x;vyDessine()}}
/* le skipper nomme une personne : ce nom remplace celui qu'elle s'est donné */
async function vyAjNomme(el){const A=VYE.aj,v=VYE.v,B=vyBase(),uid=el.dataset.aj,n=voyTexte(el.value,40);if(!A||!v||!v.mien)return;
  try{await B.lot(v.id,[["equipage",uid,n?{nom:n}:null]]);if(n)A.noms["u:"+uid]=n;else delete A.noms["u:"+uid]}catch(_){A.msg="Ce nom n'a pas pu être enregistré."}
  vyDessine()}

function vyClicAjout(a,t){const id=t.dataset.id,A=VYE.aj,F=VYE.fo;
  if(a==="ajout")vyFoOuvre(t.dataset.d);
  else if(a==="fo-ok")vyFoEnvoie();
  else if(a==="fo-ote"){if(F){F.imgs=F.imgs.filter((_,i)=>i!==+id);vyFoDessine()}}
  else if(a==="br-go")vyBrEnvoie(id).then(async r=>{if(r!=="")toast(r==="refus"?"Refusé.":"Pas de réseau : je le garde.",4000);else VYE.aj=null;await vyBrCharge();vyDessine()});
  else if(a==="br-ote"){if(confirm("Jeter ce brouillon ? Il n'a pas été envoyé."))vyBrOte(id).then(vyBrCharge).then(()=>vyDessine())}
  else if(a==="aj-re"){VYE.aj=null;vyDessine()}
  else if(!A)return false;
  else if(a==="aj-ret"){A.conf=id;vyDessine()}
  else if(a==="aj-non"){A.conf="";vyDessine()}
  else if(a==="aj-oui")vyAjRetire(id);
  else if(a==="aj-annul")vyAjAnnule();
  else return false;
  return true}
