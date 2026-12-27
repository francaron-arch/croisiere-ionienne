//~ Le bateau d'un voyage passé (ticket 488) : règles pures et envoi. Testé par unit.js, sur la base en mémoire.
//~ Sommaire : mesures · le paquet « .bateau » · filtre · page (HTML) · importer · retirer · ménage et effacement.
/* Ni écran, ni bibliothèque de base : VY est le même objet que dans voyage-moteur.js. Que des déclarations « function ».
   En base, dossier « traces » du voyage (lu par les personnes désignées, écrit par le propriétaire) :
   « bateau » = {format, v, nom, modele, blocs, annonce, photos: [{id, mot, credit, plan}]}, et une image par document,
   « bateau-<v>-NN » = {img}. La fiche du voyage porte bat: {v, nom} : c'est elle qui dit qu'un bateau existe.
   Ne JAMAIS lister « traces » : cela télécharge toutes les images d'un coup (6 Mo). */

function batMax(){return{format:1,photos:20,json:200000,paquet:40*1024*1024,blocs:30,lignes:40,vieux:36e5}}
function batIdV(v){return typeof v==="string"&&/^[a-z0-9]{6,12}$/.test(v)}
function batImgId(v,n){return"bateau-"+v+"-"+String(n+1).padStart(2,"0")}

/* ---------- le paquet ---------- « BATEAU-PAQUET 1\n », dix chiffres, « \n », le JSON, puis les images : même forme qu'un voyage */
function batEntete(o){if(!o||o.length<voyEnteteLong())return{erreur:"Ce fichier est vide ou coupé."};
  let s="";for(let i=0;i<voyEnteteLong();i++)s+=String.fromCharCode(o[i]);
  if(/^VOYAGE-PAQUET /.test(s))return{erreur:"C'est le fichier d'un voyage, pas d'un bateau : il s'ouvre par « Importer un voyage »."};
  const m=/^BATEAU-PAQUET (\d+)\n(\d{10})\n$/.exec(s);
  if(!m)return{erreur:"Ce fichier n'est pas un bateau préparé pour l'appli."};
  if(m[1]!=="1")return{erreur:"Ce fichier est d'une forme plus récente que l'appli. Mets l'appli à jour, puis recommence."};
  const n=+m[2];if(n<2||n>batMax().json)return{erreur:"Ce fichier est abîmé (texte du bateau trop long)."};
  return{n}}
/* la table des images : les limites du bateau d'abord, puis les mêmes contrôles qu'un voyage */
function batTable(table,debut,taille){
  if(Array.isArray(table)&&table.length>batMax().photos)return{erreur:"Trop de photos dans ce fichier ("+table.length+", "+batMax().photos+" au plus)."};
  if(taille>batMax().paquet)return{erreur:"Ce bateau pèse plus de 40 Mo."};
  return voyTable(table,debut,taille)}

/* ---------- filtre ----------
   Le même à l'import et à la relecture (base, copie du téléphone) : rend {ok:true, b} ou {ok:false, erreur}. Tout ou
   rien : une page à moitié bonne tromperait. Refusés, avec la raison : une adresse e-mail (les personnes désignées
   liraient celle du loueur), « {bateau} » (l'appli y mettrait le nom du bateau de 2027), « [[…]] » (caché à certains). */
function batNon(ou,quoi){throw new Error(ou+" : "+quoi)}
function batTxt(v,max,ou,vide){if(v===undefined&&vide)return"";if(typeof v!=="string")batNon(ou,"un texte est attendu");
  if(v.length>max*4)batNon(ou,"texte trop long ("+max+" au plus)");
  if(/\S@\S+\.\S/.test(v))batNon(ou,"adresse e-mail à retirer");
  if(/\[\[|\]\]/.test(v))batNon(ou,"« [[…]] » à retirer");if(/\{bateau\}/.test(v))batNon(ou,"« {bateau} » à remplacer par le nom");
  if(/https?:\/\/|www\./i.test(v))batNon(ou,"lien à retirer du texte");
  const s=voyTexte(v,max*4);if(s.length>max)batNon(ou,"texte trop long ("+max+" au plus)");if(!s&&!vide)batNon(ou,"texte vide");return s}
/* lien de l'annonce : https, un vrai nom de site sans « compte@ » ; ce qui suit « ? » ou « # » peut porter un numéro de réservation */
function batLien(v){if(v===undefined||v==="")return"";
  const m=typeof v==="string"&&v.length<=400&&/^https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)(\/[A-Za-z0-9\-._~%/]*)?(?:[?#]\S*)?$/.exec(v);
  if(!m)batNon("lien de l'annonce","adresse https simple attendue");return"https://"+m[1]+(m[2]||"")}
function batBlocs(L){const M=batMax();if(!Array.isArray(L)||!L.length||L.length>M.blocs)batNon("page","de 1 à "+M.blocs+" blocs");
  let gal=0;const R=L.map((b,i)=>{const ou="bloc "+(i+1),t=b&&b.b;
    if(t==="galerie"){if(gal++)batNon(ou,"une seule galerie");return{b:t}}
    if(["h2","h3","p"].indexOf(t)>=0)return{b:t,x:batTxt(b.x,t==="p"?1200:120,ou)};
    if(["mesures","etiquettes","puces"].indexOf(t)<0)batNon(ou,"genre inconnu");
    if(!Array.isArray(b.l)||!b.l.length||b.l.length>M.lignes)batNon(ou,"de 1 à "+M.lignes+" lignes");
    return{b:t,l:b.l.map(x=>t==="mesures"?{a:batTxt(x&&x.a,40,ou),x:batTxt(x&&x.x,80,ou)}:{x:batTxt(x&&x.x,t==="puces"?600:80,ou)})}});
  if(!gal)R.splice(Math.min(2,R.length),0,{b:"galerie"});return R}
function batFiltre(o){try{const M=batMax();
  if(!o||typeof o!=="object"||Array.isArray(o))batNon("bateau","texte illisible");
  if(o.format!==M.format)return{ok:false,erreur:voyEntier(o.format,2,999)?"Ce bateau est au format "+o.format+", plus récent que l'appli. Mets l'appli à jour.":"Ce bateau n'a pas de numéro de format connu."};
  const P=o.photos===undefined?[]:o.photos,vus={};if(!Array.isArray(P)||P.length>M.photos)batNon("photos",M.photos+" au plus");
  const b={format:M.format,nom:batTxt(o.nom,40,"nom"),modele:batTxt(o.modele,60,"modèle",true),blocs:batBlocs(o.blocs),annonce:batLien(o.annonce),
    photos:P.map((p,i)=>{const ou="photo "+(i+1);if(!p||!voyIdOk(p.id)||vus["p:"+p.id])batNon(ou,"identifiant absent, mal écrit ou en double");vus["p:"+p.id]=1;
      const r={id:p.id,mot:batTxt(p.mot,120,ou,true),credit:batTxt(p.credit,80,ou,true)};if(p.plan===true)r.plan=true;return r})};
  return{ok:true,b}}catch(e){return{ok:false,erreur:"Bateau refusé. "+e.message+"."}}}
/* ce qui est relu en base : en plus, la version, et des images qui portent bien cette version */
function cleanBat(d){const r=batFiltre(d);if(!r.ok||!batIdV(d.v)||r.b.photos.some(p=>p.id.indexOf("bateau-"+d.v+"-")!==0))return null;return Object.assign({v:d.v},r.b)}
function cleanBatFiche(x){if(!x||!batIdV(x.v)||typeof x.nom!=="string")return undefined;const nom=voyTexte(x.nom,40);return nom?{v:x.v,nom}:undefined}
/* le nom montré sous le titre du voyage : celui du bateau importé, sinon la mention du voyage */
function batNom(fiche){return fiche&&fiche.bat&&fiche.bat.nom||fiche&&fiche.bateau||""}

/* ---------- page ---------- même dessin que « Le bateau » de l'Ionienne (classes gal, specs, eq, bl). img(p) : l'adresse
   d'une image, ou "" si elle n'est pas encore là. Aucun id : la galerie de 2027 garde le sien. */
function batEsc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function batRiche(s){return batEsc(s).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>")}
function batHtml(b,img){const x=batRiche,l=(B,f)=>B.l.map(f).join("");
  return b.blocs.map(B=>({h2:()=>"<h2>"+x(B.x)+"</h2>",h3:()=>"<h3>"+x(B.x)+"</h3>",p:()=>"<p>"+x(B.x)+"</p>",
    mesures:()=>'<div class="specs">'+l(B,i=>"<div><b>"+x(i.a)+"</b><span>"+x(i.x)+"</span></div>")+"</div>",
    etiquettes:()=>'<div class="eq">'+l(B,i=>"<span>"+x(i.x)+"</span>")+"</div>",
    puces:()=>'<ul class="bl">'+l(B,i=>"<li>"+x(i.x)+"</li>")+"</ul>",
    galerie:()=>!b.photos.length?"":'<div class="gal batgal">'+b.photos.map(p=>{const s=img(p);
      return'<figure'+(p.plan?' class="plan haut"':"")+' data-cred="'+batEsc(p.credit?"Photo : "+p.credit:"")+'"><img data-bat="'+batEsc(p.id)+'"'+(s?' src="'+batEsc(s)+'"':"")+' alt="'+batEsc(p.mot||"Photo du bateau")+'"><figcaption>'+batEsc(p.mot)+"</figcaption></figure>"}).join("")+"</div>"})[B.b]()).join("")+
    (b.annonce?'<p><a href="'+batEsc(b.annonce)+'" target="_blank" rel="noopener">L\'annonce complète ↗</a></p>':"")}

/* ---------- importer ----------
   b : bateau filtré ; images : {id du fichier: image déjà réduite}, toutes prêtes (une image illisible : rien ne part).
   o : {v: version neuve, gardée pour une reprise ; vu: version du bateau montré avant de valider, "" sans bateau ; quand ; suivi}.
   La note « prive/bateau-<v> » nomme les images avant qu'elles partent : coupé n'importe où, le ménage les retrouve. */
async function batImporter(VY,id,b,images,o){const suivi=o.suivi||(()=>{}),v=o.v,note="bateau-"+v,complet=["fiche",id,{etat:"complet"}];
  const lue=async()=>{const f=await voyAppel(VY.fiche(id));if(!f||f.proprio!==VY.moi().uid)throw voyErreur("refus");return f};
  const f=await lue(),la=f.bat&&f.bat.v||"";
  /* reprise après une réponse perdue : le bateau est déjà là, il ne reste que le ménage */
  if(la===v){await batMenage(VY,id,o.quand);return{deja:true}}
  if(f.etat!=="complet")throw voyErreur("etat");if(la!==(o.vu||""))throw voyErreur("change");
  if(b.photos.some(p=>!voyImgOk(images[p.id],voyMax().grande)))throw voyErreur("image");
  const photos=b.photos.map((p,n)=>Object.assign({},p,{id:batImgId(v,n)})),doc=Object.assign({},b,{v,photos});
  if(!cleanBat(doc))throw voyErreur("format");
  await batMenage(VY,id,o.quand,v);
  await voyAppel(VY.corriger(id,[["prive",note,{v,ids:photos.map(p=>p.id),at:o.quand}]],[complet]));
  for(let n=0;n<photos.length;n++){suivi({fait:n,total:photos.length});
    await voyAppel(VY.corriger(id,[["traces",photos[n].id,{img:images[b.photos[n].id]}]],[complet,["prive",note,{v}]]))}
  suivi({fait:photos.length,total:photos.length});
  /* lu même sans marque sur la fiche : une version d'avant, ou une copie restaurée, peut avoir laissé un bateau */
  const av=await voyAppel(VY.trace(id,"bateau"));
  /* la bascule, d'un coup : texte, marque de la fiche, et la note désigne désormais les images de l'ancien bateau */
  await voyAppel(VY.corriger(id,[["traces","bateau",doc],["fiche",id,{bat:{v,nom:b.nom},maj:o.quand},"maj"],["prive",note,batNote(v,av,o.quand)]],
    [["fiche",id,{etat:"complet",bat:f.bat||null}],["prive",note,{v}],["traces","bateau",av?{v:av.v}:null]]));
  /* à partir d'ici le bateau est bon : un ménage raté se refera au prochain geste */
  try{await batMenage(VY,id,o.quand)}catch(_){/* la note reste */}
  return{deja:false,photos:photos.length}}
/* envoi abandonné : ses images partent tout de suite. Rend "pose" si la bascule était en fait passée (réponse perdue). */
async function batAbandonner(VY,id,v){const la=await voyAppel(VY.trace(id,"bateau"));if(la&&la.v===v)return"pose";
  /* note déjà marquée finie : un retrait précédent s'est arrêté avant d'ôter les images */
  /* par son nom : une note marquée finie ne porte plus sa version */
  const n=(await batNotes(VY,id)).find(x=>x.id==="bateau-"+v);if(n){if(n.fini!==true)await voyAppel(VY.corriger(id,[["prive",n.id,{v:"",ids:n.ids,at:n.at,fini:true}]],[["prive",n.id,{v,fini:null}]]));}
  else return"";
  await voyAppel(VY.lot(id,n.ids.filter(voyIdOk).map(i=>["traces",i,null]).concat([["prive",n.id,null]])));return""}
function batNote(v,av,quand){const ids=(av&&Array.isArray(av.photos)?av.photos:[]).map(p=>p&&p.id).filter(voyIdOk);return{v,ids,at:quand,fini:true}}

/* ---------- retirer ---------- */
async function batRetirer(VY,id,o){const f=await voyAppel(VY.fiche(id));if(!f||f.proprio!==VY.moi().uid)throw voyErreur("refus");
  const la=f.bat&&f.bat.v||"";if(!la){await batMenage(VY,id,o.quand);return true}
  if(f.etat!=="complet")throw voyErreur("etat");if(la!==o.vu)throw voyErreur("change");
  const av=await voyAppel(VY.trace(id,"bateau"));
  /* note à part : « bateau-<v> » nomme peut-être encore les images du bateau d'avant (ménage coupé) */
  await voyAppel(VY.corriger(id,[["traces","bateau",null],["fiche",id,{bat:null,maj:o.quand},"maj"],["prive","bateau-"+la+"-fin",batNote(la,av,o.quand)]],
    [["fiche",id,{etat:"complet",bat:f.bat}]].concat(av?[["traces","bateau",{v:la}]]:[])));
  try{await batMenage(VY,id,o.quand)}catch(_){/* la note reste */}
  return true}

/* ---------- ménage ---------- chaque note nomme des images à ôter, sauf celles du bateau en place. Une note d'envoi
   (sans « fini ») n'est suivie qu'au bout d'une heure : un autre téléphone est peut-être en train d'envoyer. Si ce
   téléphone n'était que lent, sa note manque et sa bascule échoue : jamais un bateau dont les photos sont parties. */
async function batNotes(VY,id){return(await voyAppel(VY.dossier(id,"prive"))).filter(d=>/^bateau-/.test(d.id)&&Array.isArray(d.ids))}
async function batMenage(VY,id,quand,sauf){const N=(await batNotes(VY,id)).filter(n=>n.v!==sauf&&(n.fini===true||!(quand-n.at<batMax().vieux)));if(!N.length)return;
  const la=await voyAppel(VY.trace(id,"bateau")),garde={};for(const p of la&&la.photos||[])garde["p:"+p.id]=1;
  for(const n of N){
    /* la note d'abord marquée finie : un envoi lent ne peut plus basculer pendant qu'on ôte ses images */
    if(n.fini!==true&&!(la&&la.v===n.v))await voyAppel(VY.corriger(id,[["prive",n.id,{v:"",ids:n.ids,at:n.at,fini:true}]],[["prive",n.id,{v:n.v,at:n.at,fini:null}]]));
    await voyAppel(VY.lot(id,n.ids.filter(i=>voyIdOk(i)&&!garde["p:"+i]).map(i=>["traces",i,null]).concat([["prive",n.id,null]])))}}
/* effacement du voyage (déjà « retrait », donc plus aucun envoi ne passe) : par les noms, sans rien télécharger */
async function batVider(VY,id){const la=await voyAppel(VY.trace(id,"bateau")),L={};
  for(const n of await batNotes(VY,id))for(const i of n.ids)if(voyIdOk(i))L[i]=1;for(const p of la&&la.photos||[])if(voyIdOk(p.id))L[p.id]=1;
  for(const lot of voyLots(Object.keys(L).map(i=>["traces",i,null]).concat([["traces","bateau",null]])).lots)await voyAppel(VY.lot(id,lot))}
