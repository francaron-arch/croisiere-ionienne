//~ La page « Le bateau » d'un voyage passé (3.0, ticket 488) : lecture, import d'un fichier « .bateau », aperçu, remplacement, retrait.
//~ Sommaire : état · ouvrir et lire · photos · page · lire un fichier · envoyer · retirer · gestes et sortie.
/* Les règles (forme du fichier, filtre, ordre des écritures, ménage) sont dans voyage-bateau-regles.js, testées à part.
   Même dessin et même visionneuse que « Le bateau » de l'Ionienne. Tout le monde lit ; seul le propriétaire importe,
   remplace ou retire, avec du réseau. Rien ne part avant qu'il ait vu la page telle qu'elle sera, toutes photos prêtes :
   une seule image illisible et le fichier est refusé. */

/* ---------- état ----------
   id : voyage affiché ; etat : "charge" | "ok" | "sans" | code d'erreur ; b : bateau relu en base ; img : images déjà lues ;
   tour : lecture en cours, une plus récente l'annule ; occ : retrait en cours.
   imp : {etat: "lecture" | "apercu" | "encours" | "pause" | "erreur", b, images, v, …}, null hors import. */
const BT={id:"",etat:"",b:null,img:{},tour:0,occ:false,msg:"",imp:null};
const btIci=()=>(vyHaut()||{}).vue==="bateau";
const btDessine=()=>{if(btIci())vyDessine()};
/* qui peut importer : le propriétaire, en ligne, sur un voyage complet (jamais depuis la copie du téléphone) */
const btGere=()=>{const v=VYE.v;return!!(v&&v.mien&&!v.copie&&v.fiche.etat==="complet")};
/* le voyage quitté ou changé : textes et images se lâchent, un envoi en cours s'arrête entre deux photos */
function btLache(){BT.tour++;if(BT.imp)BT.imp.stop=true;Object.assign(BT,{id:"",etat:"",b:null,img:{},occ:false,msg:"",imp:null})}

/* ---------- ouvrir et lire ---------- */
function btOuvre(){const v=VYE.v;if(!v||btIci())return;if(BT.id!==v.id)btLache();BT.id=v.id;BT.msg="";
  vyVa({vue:"bateau"});btCharge()}
/* Le texte d'abord, puis les photos une à une. Un bateau remplacé depuis (autre téléphone) est relu : la marque de la fiche fait foi. */
async function btCharge(){const v=VYE.v,m=v&&v.fiche.bat;if(!v)return;
  if(!v.copie&&navigator.onLine&&btGere()&&btLaisses().some(e=>e.id===v.id))btRattrape(v.id);
  if(!m){BT.b=null;BT.img={};BT.etat="sans";btDessine();return}
  if(BT.b&&BT.b.v===m.v){BT.etat="ok";btDessine();btPhotos();return}
  const tour=++BT.tour,la=()=>tour===BT.tour&&VYE.v&&VYE.v.id===BT.id;BT.b=null;BT.img={};BT.etat="charge";btDessine();
  try{const b=await btLit(VYE.v);if(!la())return;BT.b=b;BT.etat=b?"ok":"absent"}
  catch(e){if(!la())return;BT.etat=e&&e.code||"panne"}
  btDessine();btPhotos()}
async function btLit(v){if(v.copie)return v.bateau||null;const B=vyBase();if(!B)throw voyErreur("reseau");return cleanBat(await voyAppel(B.trace(v.id,"bateau")))}

/* ---------- photos ---------- */
async function btPhotos(){const b=BT.b,tour=BT.tour,v=VYE.v,la=()=>tour===BT.tour&&BT.b===b&&VYE.v&&VYE.v.id===BT.id&&btIci();if(!b||BT.etat!=="ok"||BT.lit===b)return;
  BT.lit=b;let manque=false;
  try{for(const p of b.photos){if(BT.img[p.id])continue;if(!la())return;let s=null;
      try{s=await btImage(v,p)}catch(e){if(e&&e.code==="reseau"){if(la()){BT.sans=true;btManque()}return}}
      if(!la())return;if(s){BT.img[p.id]=s;btPose(p.id,s)}else manque=true}
    BT.sans=manque;btManque()}
  finally{if(BT.lit===b)BT.lit=null}}
/* la copie du téléphone d'abord, sinon le serveur ; tout repasse par le contrôle des images */
async function btImage(v,p,version){const c=await vyCopieImage(v,{id:p.id,src:version||BT.b.v});if(c)return c;if(v.copie&&!vyBase())throw voyErreur("reseau");
  const d=await voyAppel(vyBase().trace(v.id,p.id));return d&&voyImgOk(d.img,voyMax().grande*2)?d.img:null}
function btPose(id,s){document.querySelectorAll('#vyB img[data-bat="'+id+'"]').forEach(el=>{el.src=s;el.dataset.zoom="";el.tabIndex=0;el.setAttribute("role","button")})}
/* des photos qui ne viennent pas : le dire sous la page, avec de quoi réessayer */
function btManque(){const el=$("btM");if(el)el.innerHTML=btManqueHtml()}
const btManqueHtml=()=>BT.sans?'<p class="alr" role="status">Des photos manquent : vérifie le réseau. <button class="btn s sm" data-vy="bt-photos">Réessayer</button></p>':"";
/* après chaque dessin : photos déjà lues à toucher, celles en hauteur gardent leurs proportions */
function btApres(){const b=$("vyB");b.querySelectorAll("img[data-bat]").forEach(im=>{im.addEventListener("load",()=>vzSens(im));if(im.getAttribute("src")){im.dataset.zoom="";im.tabIndex=0;im.setAttribute("role","button")}})}

/* ---------- page ---------- */
const btChamp='<input type="file" id="btFichier" class="vyfile" aria-label="Choisir le fichier du bateau">';
const btChoix=(txt,cls)=>'<label class="btn '+cls+' vylab">'+txt+btChamp+'</label>';
function btErreurTxt(c){return c==="reseau"?"il faut du réseau.":c==="quota"?"la base a atteint sa limite pour aujourd'hui. Reprends demain.":c==="etat"?"ce voyage est en cours d'import ou d'effacement. Finis-le d'abord.":
  c==="refus"?"la base a refusé. Vérifie que tu es connecté avec le compte Google du voyage.":c==="image"||c==="format"?"une photo ou un texte du fichier n'est pas accepté.":"la base n'a pas répondu comme prévu. Réessaie dans un instant."}
function btHtml(){const v=VYE.v,I=BT.imp;if(!v)return"";
  const f=v.fiche,tete='<h1>Le bateau</h1><p class="vyres"><b>'+esc(f.titre)+'</b> · '+esc(voyPeriode(f.debut,f.fin))+'</p>',msg=BT.msg?'<p class="alr" role="status">'+esc(BT.msg)+'</p>':"";
  if(I)return tete+btImpHtml(I);
  if(BT.etat==="charge")return tete+'<p class="hint2" role="status">⏳ J\'ouvre la page du bateau…</p>';
  const gere=btGere();
  if(BT.etat==="sans")return tete+msg+(gere?'<p class="vytxt">Choisis le fichier du bateau, préparé à part. Tu verras la page avant que rien ne soit envoyé.</p>'+btChoix("Ajouter le bateau","skm"):'<p class="hint2">Pas de page du bateau pour ce voyage.</p>');
  if(BT.etat!=="ok"||!BT.b)return tete+msg+'<div class="empty">'+(BT.etat==="reseau"?"Il faut du réseau pour ouvrir la page du bateau.":BT.etat==="quota"?"La base a atteint sa limite pour aujourd'hui. Réessaie demain.":"La page du bateau ne s'ouvre pas.")+'<br><button class="btn s sm" data-vy="bt-relire">Réessayer</button></div>'+
    /* illisible : le propriétaire peut toujours la remplacer */
    (gere&&BT.etat==="absent"?btChoix("Remplacer le bateau","s"):"");
  return tete+msg+'<div class="btpage">'+batHtml(BT.b,p=>BT.img[p.id]||"")+'</div><div id="btM">'+btManqueHtml()+'</div>'+
    (gere?'<div class="btgere">'+(BT.occ?'<p class="hint2" role="status">⏳ Je retire le bateau…</p>':btChoix("Remplacer le bateau","s")+' <button type="button" class="btn s" data-vy="bt-ia">Exporter pour une IA</button> <button class="btn d" data-vy="bt-ote">Retirer le bateau</button>')+'</div>':"")}
function btImpHtml(I){const v=VYE.v;
  if(I.etat==="lecture")return'<p class="hint2" role="status" id="btAv">'+esc(I.av)+'</p>';
  if(I.etat==="erreur")return'<p class="alr" role="alert">'+esc(I.erreur)+'</p><p class="vytxt">Rien n\'a été envoyé.</p>'+btChoix("Autre fichier","s")+' <button class="btn s" data-vy="bt-non">Annuler</button>';
  if(I.etat==="encours")return'<p class="vyenc" role="status" id="btAv">'+esc(I.av)+'</p><progress id="btPr" max="'+(I.b.photos.length||1)+'" value="'+(I.fait||0)+'"></progress><p class="hint2">Garde l\'appli ouverte et l\'écran allumé.</p>';
  if(I.etat==="pause")return'<p class="alr" role="alert">Envoi en pause : '+esc(I.raison)+'</p><p class="vytxt">« Reprendre » termine l\'envoi. « Abandonner » retire ce qui est parti.</p><button class="btn skm" data-vy="bt-go">Reprendre</button> <button class="btn s" data-vy="bt-non">Abandonner</button>';
  /* aperçu : la vraie page, telle qu'elle sera ; ancien et nouveau nommés avant de remplacer, pour ne pas se tromper de voyage */
  const nom=x=>'<b>'+esc(x)+'</b>';
  return(I.alerte?'<p class="alr" role="alert">'+esc(I.alerte)+'</p>':"")+'<div class="btav" role="status"><p>'+(I.vu?nom(I.ancien||"Le bateau actuel")+' sera remplacé par '+nom(I.b.nom)+'.':nom(I.b.nom)+' sera ajouté à ce voyage.')+' Les personnes que tu as désignées verront cette page, prix compris s\'il y en a.</p>'+
    '<button class="btn skm" data-vy="bt-go">'+(I.vu?"Remplacer":"Ajouter")+'</button> <button class="btn s" data-vy="bt-non">Ne rien changer</button></div>'+
    '<p class="hint2">Aperçu, rien n\'est encore envoyé :</p><div class="btpage">'+batHtml(I.b,p=>I.images[p.id]||"")+'</div>'+
    '<div class="btgere"><button class="btn skm" data-vy="bt-go">'+(I.vu?"Remplacer":"Ajouter")+' dans « '+esc(v.fiche.titre)+' »</button></div>'}

/* ---------- lire un fichier ---------- */
/* le texte rendu par une IA (#391) : la page sans photos, par le même filtre */
function btPaquetTexte(t){const j=voyTexteObjet(t);if(j.erreur)return j;j.o.photos=[];const f=batFiltre(j.o);return f.ok?{b:f.b,lire:null}:{erreur:f.erreur}}
function btExporte(){const b=BT.b;if(!b||!btGere())return;
  if(!confirm("Ce que tu donnes à ton IA part chez son éditeur. Continuer ?"))return;
  vyTelecharge("bateau-pour-ia.txt",["PAGE D'UN BATEAU, format 1. Modifie-la, ou écris celle d'un autre bateau au même format.",
    "Règles : réponds par UN SEUL bloc JSON complet. Ni lien, ni adresse e-mail dans les textes. N'invente aucune mesure.","",
    JSON.stringify({format:1,nom:b.nom,modele:b.modele,blocs:b.blocs,annonce:b.annonce,photos:[]},null,1)].join("\n"))}
async function btPaquet(file){const n0=voyEnteteLong(),debut=await vyOctets(file.slice(0,n0)),e=batEntete(debut);
  if(e.erreur){if(file.size<=batMax().json&&!/-PAQUET /.test(new TextDecoder("utf-8").decode(debut))){const t=new TextDecoder("utf-8").decode(await vyOctets(file));if(t.indexOf("{")>=0)return btPaquetTexte(t)}
    return e}
  const j=voyJson(new TextDecoder("utf-8").decode(await vyOctets(file.slice(n0,n0+e.n))));if(j.erreur)return{erreur:"Ce fichier est abîmé (texte du bateau illisible)."};
  const t=batTable(j.o.paquet,n0+e.n,file.size);if(t.erreur)return t;
  const f=batFiltre(j.o);if(!f.ok)return{erreur:f.erreur};
  const places={};for(const p of t.photos)places[p.id]=p;
  const sans=f.b.photos.find(p=>!places[p.id]);if(sans)return{erreur:"Il manque une image dans ce fichier ("+(sans.mot||sans.id)+")."};
  return{b:f.b,lire:id=>vyOctets(file.slice(places[id].debut,places[id].fin))}}
async function btChoisi(input){const f=input.files&&input.files[0];input.value="";if(!f||!btGere()||BT.occ||(BT.imp&&(BT.imp.etat==="lecture"||BT.imp.etat==="encours")))return;
  const I=BT.imp={etat:"lecture",av:"⏳ Je lis le fichier…"},la=()=>BT.imp===I&&!I.stop;BT.msg="";btDessine();
  const rate=x=>{if(la()){I.etat="erreur";I.erreur=x;btDessine()}};
  let P;try{P=await btPaquet(f)}catch(_){P={erreur:"Ce fichier ne se lit pas sur ce téléphone."}}
  if(!la())return;if(P.erreur){rate(P.erreur);return}
  /* chaque photo est refaite par le téléphone (sans position ni date cachées), toutes avant l'aperçu */
  const images={},N=P.b.photos.length;
  for(let n=0;n<N;n++){const p=P.b.photos[n],el=$("btAv");I.av="⏳ Je prépare la photo "+(n+1)+" sur "+N;if(el)el.textContent=I.av;
    try{const o=await P.lire(p.id),t=voyJpegTaille(o);if(!t||t.l*t.h>voyMax().pixels||t.l<16||t.h<16)throw{pourquoi:"image illisible ou trop grande"};
      images[p.id]=(await vyEncoder(o)).grande}
    catch(e){rate("Photo « "+(p.mot||p.id)+" » : "+(e&&e.pourquoi||"image illisible")+".");return}
    if(!la())return}
  Object.assign(I,{b:P.b,images,v:btVersion()});
  btApercu(I,!N&&BT.b&&BT.b.photos.length?"Ce texte n'a pas de photos : celles de la page actuelle seront retirées.":"")}
/* huit signes de l'heure et trois au hasard : deux téléphones ne tombent pas sur la même version */
function btVersion(){return Date.now().toString(36).slice(-8)+Math.floor(Math.random()*46656).toString(36).padStart(3,"0")}
/* l'aperçu retient le bateau en place à cet instant : s'il change avant la validation, l'envoi refuse et on redemande */
function btApercu(I,alerte){const m=VYE.v&&VYE.v.fiche.bat;I.vu=m?m.v:"";I.ancien=m?m.nom:"";I.alerte=alerte;I.etat="apercu";btDessine();if(btIci())$("vyP").scrollTop=0}

/* ---------- envoyer ---------- */
async function btEnvoie(){const I=BT.imp,B=vyBase(),v=VYE.v;if(!I||!B||!btGere()||(I.etat!=="apercu"&&I.etat!=="pause"))return; /* double toucher sans effet */
  if(!navigator.onLine){I.etat="pause";I.raison=btErreurTxt("reseau");btDessine();return}
  I.etat="encours";I.av="⏳ Préparation…";I.fait=0;btDessine();
  let veille=null;try{veille=navigator.wakeLock?await navigator.wakeLock.request("screen"):null}catch(_){veille=null}
  const suivi=s=>{if(I.stop)throw voyErreur("arret");I.fait=s.fait;I.fin=s.fait>=s.total;I.av=s.fait<s.total?"Photo "+(s.fait+1)+" sur "+s.total:"Dernières écritures…";
    const el=$("btAv"),pr=$("btPr");if(el&&pr&&BT.imp===I){el.textContent=I.av;pr.value=I.fait}};
  try{I.course=batImporter(B,v.id,I.b,I.images,{v:I.v,vu:I.vu,quand:Date.now(),suivi});await I.course;
    VYE.relire=true; /* la fiche a changé : la liste la relira */
    if(BT.imp!==I||!VYE.v||VYE.v.id!==v.id)return;
    /* ce qui vient de partir s'affiche tel quel : inutile de le retélécharger */
    const photos=I.b.photos.map((p,n)=>Object.assign({},p,{id:batImgId(I.v,n)})),img={};I.b.photos.forEach((p,n)=>{img[photos[n].id]=I.images[p.id]});
    VYE.v.fiche.bat={v:I.v,nom:I.b.nom};BT.tour++;Object.assign(BT,{b:Object.assign({},I.b,{v:I.v,photos}),img,etat:"ok",sans:false,imp:null,msg:(I.vu?"Bateau remplacé.":"Bateau ajouté.")+" Pense à effacer le fichier de ton téléphone."});
    btDessine();if(btIci())$("vyP").scrollTop=0;vyCopieMaj(VYE.v,img)}
  catch(e){if(BT.imp!==I)return;const c=e&&e.code||"panne";
    /* changé depuis un autre téléphone : on relit, et l'aperçu redemande avec le bon « ancien » */
    if(c==="change"&&await btFiche()){if(BT.imp===I){btLaisses([...btLaisses(),{id:v.id,v:I.v}]);btRattrape(v.id);I.v=btVersion();btApercu(I,"Le bateau de ce voyage a changé entre-temps : vérifie avant de valider.")}return}
    if(BT.imp!==I)return;I.etat="pause";I.raison=btErreurTxt(c);btDessine()}
  finally{if(veille)try{veille.release()}catch(_){/* déjà relâché */}}}
/* la fiche relue, pour savoir quel bateau est en place ; faux si elle ne vient pas */
async function btFiche(){const v=VYE.v;try{const f=cleanVFiche(await voyAppel(vyBase().fiche(v.id)));if(!f||!VYE.v||VYE.v.id!==v.id)return false;if(f.bat)VYE.v.fiche.bat=f.bat;else delete VYE.v.fiche.bat;return true}catch(_){return false}}

/* ---------- retirer ---------- */
async function btOte(){const v=VYE.v,B=vyBase();if(BT.occ||BT.imp||!btGere()||!BT.b||!B)return;
  if(!navigator.onLine){toast("Il faut du réseau pour retirer le bateau.");return}
  if(!confirm("Retirer « "+BT.b.nom+" » de ce voyage ? La page et ses photos s'effacent pour tout le monde. Le reste du voyage ne bouge pas."))return;
  const vu=BT.b.v,ici=()=>!!VYE.v&&VYE.v.id===v.id&&BT.id===v.id;BT.occ=true;BT.msg="";btDessine();
  try{await batRetirer(B,v.id,{vu,quand:Date.now()});VYE.relire=true;if(!ici())return;
    delete VYE.v.fiche.bat;BT.tour++;Object.assign(BT,{b:null,img:{},etat:"sans",msg:"Bateau retiré."});vyCopieMaj(VYE.v)}
  catch(e){if(!ici())return;const c=e&&e.code||"panne";
    if(c==="change"&&await btFiche()){BT.occ=false;BT.msg="Le bateau a changé entre-temps : rien n'est retiré.";btCharge();return}
    /* réponse perdue : le retrait est peut-être passé, on ne dit pas « rien n'a changé » */
    BT.msg="Le retrait n'a pas abouti : "+btErreurTxt(c)}
  finally{BT.occ=false}
  btDessine()}

/* ---------- gestes et sortie ---------- */
function btClic(a){
  if(a==="bateau")btOuvre();else if(a==="bt-relire")btCharge();else if(a==="bt-photos"){BT.sans=false;btManque();btPhotos()}
  else if(a==="bt-go")btEnvoie();else if(a==="bt-ia")btExporte();else if(a==="bt-ote")btOte();
  else if(a==="bt-non"){const I=BT.imp;if(I&&I.etat!=="encours"){const en=I.etat==="pause";I.stop=true;BT.imp=null;btCharge();if(en)btLaisse(I)}}
  else return false;
  return true}
/* quitter la page : demander si un envoi part ou si un aperçu attend sa réponse */
function btQuitte(){const I=BT.imp;if(!I)return true;
  if(I.etat==="encours"&&I.fin){toast("Dernières écritures : encore un instant");return false}
  if(I.etat==="encours"&&!confirm("Arrêter l'envoi ? Le bateau ne changera pas."))return false;
  if((I.etat==="apercu"||I.etat==="pause")&&!confirm("Quitter sans "+(I.vu?"remplacer":"ajouter")+" le bateau ?"))return false;
  if(I.etat==="encours"||I.etat==="pause")btLaisse(I);I.stop=true;BT.imp=null;return true}
/* envoi laissé en route : ses images partent. Noté sur le téléphone tant que ce n'est pas fait : sans réseau, le
   retrait se fait au prochain passage sur la page du bateau (sinon les images resteraient une heure au moins). */
async function btLaisse(I){const v=VYE.v;if(!v||!I.v)return;I.stop=true;btLaisses([...btLaisses(),{id:v.id,v:I.v}]);
  if(I.course)await I.course.catch(()=>{});
  if(await btRattrape(v.id))toast("Sans réseau : ce qui est parti sera retiré plus tard, en revenant sur la page du bateau.");
  else if(await btFiche()){VYE.relire=true;if(btIci()&&!BT.imp)btCharge()}}
/* la liste des envois à retirer : lue, ou réécrite */
let BTAB=null; /* la même liste en mémoire : un téléphone qui refuse d'écrire ne doit pas l'oublier */
function btLaisses(L){if(L){BTAB=L;LS.set("ion27:batab",L.length?JSON.stringify(L):null)}
  try{const x=BTAB||JSON.parse(LS.get("ion27:batab")||"[]");return Array.isArray(x)?x.filter(e=>e&&voyIdOk(e.v)&&typeof e.id==="string"):[]}catch(_){return[]}}
/* retire les envois notés pour ce voyage ; vrai s'il en reste */
async function btRattrape(id){const B=vyBase();
  for(const e of btLaisses().filter(x=>x.id===id)){if(!B)return true;
    try{const r=await batAbandonner(B,id,e.v);btLaisses(btLaisses().filter(x=>x.v!==e.v));
      /* la dernière écriture était passée sans réponse : le dire, et mettre la copie du téléphone d'accord */
      if(r==="pose"&&VYE.v&&VYE.v.id===id&&await btFiche()){VYE.relire=true;toast("Le bateau était déjà enregistré.");vyCopieMaj(VYE.v);if(btIci()&&!BT.imp)btCharge()}}
    catch(_){return true}}
  return false}
