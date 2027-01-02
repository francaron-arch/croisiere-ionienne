//~ La page « Le bateau » d'un voyage à venir (#491) : le même fichier « .bateau » (ou le texte d'une IA) que pour un voyage passé.
//~ Sommaire : lire ce qui est en base · page · importer après aperçu · retirer · gestes.
/* Rangée avec le contenu de ce voyage (dossier « voyage » : la fiche « bateau » et une image par document
   « bateau-<version>-NN ») : toute l'équipe lit, le skipper seul écrit, sans règle nouvelle. Le ménage des images
   du contenu ne touche que « im-… ». Le visiteur ne lit pas ce dossier : sa page ne change pas. */
/* « var » et « function » : le contenu du voyage peut arriver quand l'ouverture a échoué avant ce fichier (#466) */
var BA={imp:null};
/* un voyage converti (4.0) garde sa bande de photos du bateau : pas de seconde page à côté */
function baIci(){return!!BA&&!!(CO&&CO.f)&&!VIS&&!(CV.c&&CV.c.galerie)}
const baDoc=id=>(CV.docs||[]).find(d=>d.id===id);
function baLu(){const d=baDoc("bateau");return d?cleanBat(d):null}
const baImg=p=>{const d=baDoc(p.id);return d&&voyImgOk(d.img,voyMax().grande*2)?d.img:""};

/* ---------- page ---------- */
function baDessine(){const S=document.querySelector('#infoP .ipane[data-p="bateau"]');if(!S)return;
  if(!baIci())return;
  let P=$("baP");if(!P){P=document.createElement("div");P.id="baP";S.appendChild(P);P.addEventListener("click",baClic);P.addEventListener("change",e=>{if(e.target.id==="baFichier")baChoisi(e.target)})}
  const b=baLu(),I=BA.imp,champ='<input type="file" id="baFichier" class="vyfile" aria-label="Choisir le fichier du bateau">',choix=(t,c)=>'<label class="btn '+c+' vylab">'+t+champ+'</label>';
  let h="";
  if(I&&I.etat==="lecture")h='<p class="hint2" role="status">⏳ Je lis le fichier…</p>';
  else if(I&&I.etat==="erreur")h='<p class="alr" role="alert">'+esc(I.erreur)+'</p>'+choix("Autre fichier","s")+' <button type="button" class="btn s" data-ba="non">Annuler</button>';
  else if(I)h='<p role="status"><b>Aperçu, rien n\'est encore enregistré.</b>'+(b&&b.photos.length&&!I.b.photos.length?' Ce texte n\'a pas de photos : celles de la page actuelle seront retirées.':"")+'</p>'+
    '<button type="button" class="btn skm" data-ba="oui">'+(b?"Remplacer":"Ajouter")+'</button> <button type="button" class="btn s" data-ba="non">Ne rien changer</button><div class="btpage">'+batHtml(I.b,p=>I.images[p.id]||"")+'</div>';
  else{if(b)h='<div class="btpage">'+batHtml(b,baImg)+'</div>';
    if(ISSK)h+='<div class="btgere">'+choix(b?"Remplacer le bateau":"Importer le fichier du bateau",b?"s":"skm")+(b?' <button type="button" class="btn d" data-ba="ote">Retirer le bateau</button>':"")+'</div>'}
  /* la page importée remplace la page d'attente ; l'aperçu aussi, le temps de la réponse */
  S.classList.toggle("baOn",!!(b||I&&I.etat==="apercu"));
  if(P.dataset.h===h)return;P.dataset.h=h;P.innerHTML=h;
  P.querySelectorAll("img[data-bat]").forEach(im=>{im.addEventListener("load",()=>vzSens(im));if(im.getAttribute("src")){im.dataset.zoom="";im.tabIndex=0;im.setAttribute("role","button")}})}
APRES_ONGLET.push(t=>{if(t==="bateau")baDessine()});

/* ---------- importer ---------- */
async function baChoisi(input){const f=input.files&&input.files[0];input.value="";if(!f||!ISSK||!baIci())return;
  const I=BA.imp={etat:"lecture"};baDessine();
  const rate=x=>{if(BA.imp===I){I.etat="erreur";I.erreur=x;baDessine()}};
  let P;try{P=await btPaquet(f)}catch(_){P={erreur:"Ce fichier ne se lit pas sur ce téléphone."}}
  if(P.erreur){rate(P.erreur);return}
  const images={};
  for(const p of P.b.photos){try{images[p.id]=(await vyEncoder(await P.lire(p.id))).grande}catch(e){rate("Photo « "+(p.mot||p.id)+" » : "+(e&&e.pourquoi||"image illisible")+".");return}
    if(BA.imp!==I)return}
  if(BA.imp!==I)return;Object.assign(I,{etat:"apercu",b:P.b,images});baDessine()}
/* les images d'abord, la fiche ensuite, les anciennes images à la fin : coupé au milieu, la page d'avant reste entière */
function baEnregistre(){const I=BA.imp;if(!I||I.etat!=="apercu"||!ISSK)return;
  const v=btVersion(),vieux=(baLu()||{photos:[]}).photos,photos=I.b.photos.map((p,n)=>Object.assign({},p,{id:batImgId(v,n)}));
  I.b.photos.forEach((p,n)=>ST.set("voyage",photos[n].id,{img:I.images[p.id]},false));
  ST.set("voyage","bateau",Object.assign({},I.b,{v,photos}),false);
  vieux.forEach(p=>ST.del("voyage",p.id));
  BA.imp=null;baDessine();toast(navigator.onLine?"Bateau enregistré. Pense à effacer le fichier de ton téléphone.":"Bateau gardé : il partira au retour du réseau.",4000)}

/* ---------- retirer, gestes ---------- */
function baOte(){const b=baLu();if(!b||!ISSK||!confirm("Retirer « "+b.nom+" » de ce voyage ? La page et ses photos s'effacent pour tout le monde."))return;
  ST.del("voyage","bateau");b.photos.forEach(p=>ST.del("voyage",p.id));baDessine()}
function baClic(e){const t=e.target.closest("[data-ba]");if(!t)return;const a=t.dataset.ba;
  if(a==="oui")baEnregistre();else if(a==="ote")baOte();else{BA.imp=null;baDessine()}}
