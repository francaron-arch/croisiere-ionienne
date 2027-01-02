//~ Un voyage converti (4.0, #574) : il porte dans la base ses trajets, ses photos, le dessin du vol et les photos du bateau.
//~ Sommaire : ce que le contenu redonne · photos de la base · changer de chemin · convertir · annuler · écran · copies à effacer.
/* Le voyage livré avec l'appli s'ouvre alors comme les autres (CO.principal, tot/choix.js). Les règles pures (format 2) sont
   dans contenu-format.js. Que des « function » et des « var » : contenu-base.js appelle ce fichier pendant l'ouverture,
   avant que sa lecture n'arrive ici. */

/* ---------- ce que le contenu redonne ---------- */
/* les trajets, jour après jour (leur nom commence par le jour), puis ceux de l'option longue : c'est aussi l'ordre du dessin */
function cnvTrajets(c){if(!c.traces)return;for(const k in ROUTES){delete ROUTES[k];delete LEN[k]}
  const J=c.voyage.jours.map(j=>j.id),rang=k=>{const i=J.indexOf(k.slice(0,3));return i<0?99:i};
  Object.keys(c.traces).sort((a,b)=>rang(a)-rang(b)||(a<b?-1:1)).forEach(k=>{ROUTES[k]=c.traces[k].map(p=>[p.la,p.lo]);LEN[k]=plen(ROUTES[k])})}
/* le nom du bateau, les canaux du coin, le vol et les photos du bateau. Se rejoue sans dommage. */
function cnvPropres(){const c=CV.c;if(!CO||!c||!c.traces)return;
  if(c.canaux){c.canaux.forEach(x=>{const i=SEC_CANAUX.findIndex(y=>y.id===x.id);if(i>=0)SEC_CANAUX.splice(i,1)});SEC_CANAUX.push(...cvCopie(c.canaux))}
  if(c.bateau)BOAT_CHAMPS.find(x=>x.id==="nom").defaut=c.bateau;
  const h=document.querySelector("#splash .sptop>span");if(h&&c.entete)h.innerHTML=cvTexte(c.entete);
  if(c.vol)dessineVol(c.vol);if(c.galerie)cnvGalerie(c.galerie);applyBoatName()}
/* la bande de photos du bateau : mêmes emplacements que la photo remplacée par le skipper (ext/bateau.js) */
function cnvGalerie(g){const d=$("boatGal"),j=cvJ(g);if(d.dataset.cnv===j)return;d.dataset.cnv=j;d.dataset.cred=g.credit;
  d.innerHTML=g.l.map(x=>'<figure class="'+(x.plan?"plan ":"")+(x.haut?"haut":"")+'"><img src="'+esc(img(x.f))+'" alt="'+esc(x.alt)+'" loading="lazy" data-zoom tabindex="0" role="button" data-nom="'+esc(x.f)+'"><figcaption>'+esc(x.mot)+"</figcaption></figure>").join("");
  boatRelit(g.aide)}

/* ---------- photos de la base ----------
   trips/<clé>/photos/<id> = {img, at} ; id est l'empreinte de l'image, elle ne change donc jamais. Chacune est gardée à part
   sur le téléphone, hors des copies que sw.js renouvelle. En attendant, le fichier livré avec l'appli, sinon le dégradé. */
function cpNom(){return window.RECETTE?"photos-ion27rec":"photos-ion27"}
function cpAdresse(k,id){return"photos-voyage/"+encodeURIComponent(k)+"/"+id}
async function cnvId(img){const h=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(img));return[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,"0")).join("").slice(0,24)}
function cnvImgOk(s){return typeof s==="string"&&s.length<=341000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s)}
var CP=null;
function cpE(){return CP||(CP={noms:{},u:{},run:false,d:0,t:0,fini:false})} /* u : empreinte → adresse de l'image dans cette page */
function cnvPhotos(c){if(!CO||!c.photos)return;const E=cpE();E.noms=c.photos;
  for(const n in c.photos)PHOTOS[n]=E.u[c.photos[n]]||PHOTOS[n]||PHOTOS.fond;
  if(!E.t)E.t=setTimeout(()=>{addEventListener("online",cpCharge);cpCharge()},1500)}
async function cpCache(){try{return window.caches?await caches.open(cpNom()):null}catch(_){return null}}
/* une image : du téléphone, sinon de la base ; une image qui n'est pas celle annoncée n'est ni montrée ni gardée */
async function cpUne(C,id){const a=cpAdresse(CO.k,id);try{const r=C&&await C.match(a);if(r)return await r.blob()}catch(_){/* copie illisible : on redemande */}
  if(!ST||!ST.photo||navigator.onLine===false)return null;const d=await ST.photo(id);if(!d||!cnvImgOk(d.img)||await cnvId(d.img)!==id)return null;
  const b=await(await fetch(d.img)).blob();if(C&&!cpE().fini)try{await C.put(a,new Response(b,{headers:{"content-type":"image/jpeg"}}))}catch(_){/* mémoire pleine : montrée quand même */}return b}
/* trois à la fois, celles de l'accueil et du programme d'abord ; ce qui manque se redemande, de moins en moins souvent */
async function cpCharge(){const E=cpE();if(E.run||E.fini||!CV.c||!CV.c.photos)return;E.run=true;let manque=0;const C=await cpCache(),c=CV.c,
    L=[...new Set(c.slides.concat(c.jours.map(d=>d.ph),c.stops.map(o=>o.ph),Object.keys(c.photos)))].filter(n=>c.photos[n]&&!E.u[c.photos[n]]
      &&(C||PHOTOS[n]===PHOTOS.fond)); /* rien ne se garde ici (navigation privée) : on ne redemande pas à chaque ouverture ce que l'appli a déjà */
  const un=async()=>{for(let n;!E.fini&&(n=L.shift());){let b=null;try{b=await cpUne(C,c.photos[n])}catch(_){/* pas de réponse */}if(b)cpPose(n,b);else manque++}};
  await Promise.all([un(),un(),un()]);E.run=false;if(E.fini)return;
  if(manque){E.d=Math.min(6e5,(E.d||2500)*2);setTimeout(cpCharge,E.d)}}
/* change l'image partout où elle est déjà dessinée, sans redessiner l'écran */
function cpPose(n,b){const E=cpE(),av=PHOTOS[n],u=E.u[E.noms[n]]=URL.createObjectURL(b);PHOTOS[n]=u;
  if(av!==PHOTOS.fond)document.querySelectorAll("img").forEach(i=>{if(i.getAttribute("src")===av)i.src=u});else{cvSlides();schedRefresh()}
  const x=BPH.find(y=>y.slot===n);if(x){x.src=u;posePhotos()}else document.querySelectorAll('#boatGal img[data-nom="'+n+'"]').forEach(i=>{i.src=u})}
/* voyage ouvert : plus rien ne se télécharge ensuite, une photo en route n'est pas gardée */
async function cpOte(k){if(CO&&k===CO.k)cpE().fini=true;const C=await cpCache();if(!C)return;const p=new URL(cpAdresse(k,""),location.href).href;try{for(const r of await C.keys())if(r.url.startsWith(p))await C.delete(r)}catch(_){/* rien n'y est */}}

/* ---------- changer de chemin ---------- */
/* Un contenu converti est arrivé, ce téléphone ouvre encore le voyage à l'ancienne : on range la copie et le résumé, puis on
   repart ; les photos arrivent après, les fichiers de l'appli servent en attendant (à revoir avant de les ôter, 4.2). Rien n'est ôté de ce que lit une version d'avant. Un téléphone qui ne garde rien reste sur l'ancien chemin, avec
   les textes de l'appli : il le dit. */
function cnvBascule(d){const c=coCopie2(TK),f=coResumeDe(d.c,d.voy,true),t=JSON.stringify({format:2,voy:d.voy,rev:d.rev,c:d.c});
  if(!f||COL.lit(c+":ko")===d.rev){CV.ko=true;return}
  COL.pose(c,t);COL.pose(coConvCle(TK),JSON.stringify(f));
  if(COL.lit(c)!==t||!coConv(TK)){COL.pose(coConvCle(TK),null);COL.pose(c,null);CV.plein=true;return}
  CV.plein=false;if(CV.attend!==d.rev)cvNouveau(d.rev)}
/* le voyage n'est plus converti (rev), ou sa copie ne s'ouvre pas ici (sans rev : on repart tout de suite). « :ko » reste :
   la même copie ne sera pas réessayée. */
function cnvOublie(k){const c=coCopie2(k);COL.pose(coConvCle(k),null);if(COL.lit(coConvCle(k))!=null)return false;["",":av",":es",":non"].forEach(s=>COL.pose(c+s,null));return true}
function cnvQuitte(rev){if(!cnvOublie(CO.k))return;if(rev)cvNouveau(rev);else location.reload()}

/* ---------- convertir ---------- geste du skipper, avec du réseau. Les photos partent d'abord, chacune relue et comparée ;
   le contenu change ensuite en une fois, l'original rangé dans « voyage/avant ». Coupé en route : rien n'a changé pour
   l'équipage, on recommence et les photos déjà là ne repartent pas. */
function cnvDit(t){CV.cnv=t;const e=$("cnvS");if(e)e.textContent=t}
const cnvPanne=c=>({google:"Connecte-toi d'abord avec Google dans « Mode skipper ».","pas-chef":"Seul le propriétaire du voyage, avec son compte Google, peut le faire.",historique:"Ce voyage est en historique : rouvre-le d'abord.",
  regles:"La base n'est pas encore prête : les nouvelles règles Firebase ne sont pas en place.",photo:"Une photo relue n'est pas celle envoyée. Rien n'a changé : recommence."}[c]);
/* avant d'écrire quoi que ce soit : qui je suis, et ce que la base accepte, demandés au serveur */
async function cnvPret(){if(!navigator.onLine)throw{code:"unavailable"};if(ST.mode==="local")return;
  if(!ST.isGoogle())throw{code:"google"};const c=await ST.chefDe();if(c.proprio<0)throw{code:"unavailable"};if(!c.proprio)throw{code:"pas-chef"};
  if(await ST.histoire.etat())throw{code:"historique"};if(!await ST.createur())throw{code:"regles"}}
/* ce que l'appli gardait pour ce voyage. Les photos sont celles des fichiers, jamais celles que le skipper a mises depuis. */
async function cnvPlus(){const photos={},haut={},P=Object.keys(PHOTOS);let n=0;
  for(const k of P){cnvDit("Photo "+(++n)+" sur "+P.length+"…");const b=await(await fetch(PHOTOS[k])).blob(),
      im=await new Promise((ok,non)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).replace(/^data:[^;,]*/,"data:image/jpeg"));r.onerror=non;r.readAsDataURL(b)});
    if(!cnvImgOk(im))throw new Error("photo "+k);const id=await cnvId(im),t=await createImageBitmap(b);haut[k]=t.height>t.width;t.close();await ST.photoPose(id,im);photos[k]=id}
  const G=$("boatGal"),nom=i=>i.dataset.slot||i.getAttribute("src").replace(/^.*\//,"").replace(/\.\w+$/,""),
    l=[...G.querySelectorAll("figure")].map(f=>{const i=f.querySelector("img"),b=BPH.find(x=>x.im===i),k=nom(i),o={f:k,alt:b?b.alt:i.alt,mot:b?b.mot:f.querySelector("figcaption").textContent};if(haut[k]||f.matches(".plan"))o.haut=true;if(f.matches(".plan"))o.plan=true;return o});
  const x={traces:{},photos,vol:VOL,entete:cvDuTexte(document.querySelector("#splash .sptop>span")).trim(),bateau:BOAT_CHAMPS.find(y=>y.id==="nom").defaut,canaux:SEC_CANAUX.filter(y=>/^(c12|c69)$/.test(y.id))};
  for(const k in ROUTES)if(!k.includes("~"))x.traces[k]=ROUTES[k].map(([la,lo])=>({la,lo}));
  if(l.length)x.galerie={credit:G.dataset.cred||"",aide:BPH_AIDE0,l};return x}
async function cnvFait(f){if(CV.occ||!ST||!ST.contenu)return;CV.occ=true;CV.cnvE="";cvDessine();let r;
  try{await cnvPret();r=await f()}catch(e){console.warn("v3 conversion",e&&e.code||"erreur");r={erreur:"panne",dit:cnvPanne(e&&e.code)||cvPanne(e)}}
  CV.occ=false;CV.cnv="";if(!r||r.erreur){CV.cnvE=r?r.dit:"";cvDessine();return}
  cvRecoit(r.doc||null);cvDessine();toast("C'est fait",3000);
  /* ce téléphone repart par le nouveau chemin ; s'il ne peut rien garder, il reste comme il est */
  if(CV.attend)setTimeout(()=>{SS.set("ion27:cvr",CV.attend);location.reload()},1200)}
function cnvConvertit(){return cnvFait(async()=>{const plus=await cnvPlus();cnvDit("J'enregistre le voyage…");return ST.contenu(d=>cvConvertit(d,CV0,plus,CVCTX0,now(),cvRev()),{avant:true})})}

/* ---------- annuler ---------- l'original est remis tel quel. Ce qui a été changé depuis est nommé avant ; si la liste a
   bougé entre la question et l'écriture, on repose la question. */
function cnvAvant(){return(CV.docs||[]).find(d=>d.id==="avant"&&typeof d.at==="number")||null}
function cnvAnnule(){const a=cnvAvant();if(!a)return null;const su=!!CV.doc,L=su?cvDepuis(CV.doc,a):[]; /* illisible ici : on ne sait pas ce qui a changé, on le dit */
  if(!confirm("Remettre le voyage comme avant la conversion ?"+(L.length?" Ces textes changés depuis seront perdus :\n"+L.slice(0,12).join("\n")+(L.length>12?"\net "+(L.length-12)+" autres":""):su?" Aucun texte n'a changé depuis.":" Le contenu d'aujourd'hui est illisible : ce qui a changé depuis sera perdu.")))return null;
  return cnvFait(()=>ST.contenu((d,av)=>!d||d.format!==2?{erreur:"parti",dit:"Ce voyage n'est plus converti."}:!av?{erreur:"parti",dit:"L'original n'est plus gardé."}:
    su&&cvJ(cvDepuis(d,av))!==cvJ(L)?{erreur:"change",dit:"Un texte vient de changer : recommence pour voir lequel."}:Object.assign({avant:null},av.doc?{doc:av.doc}:{ote:true}),{avant:true}))}

/* ---------- écran ---------- au bas de « Modifier le voyage » */
function cnvBloc(){const e=(CV.occ&&CV.cnv!==undefined?'<p class="hint2" role="status" id="cnvS">'+esc(CV.cnv||"")+"</p>":"")+(CV.cnvE?'<p class="alr" role="alert">'+esc(CV.cnvE)+"</p>":"");
  if(CV.deux)return cnvAvant()?'<h3>Conversion</h3><p class="hint2">Trajets et photos sont dans la base. L\'original est gardé.</p>'+e+cvBtn("deconvertir","Annuler la conversion","s",undefined,CV.occ):"";
  if(CO)return"";
  return'<h3>Tout mettre dans la base</h3><p class="hint2">Trajets, photos et textes quittent l\'appli pour la base : ce voyage devient comme les autres. Rien ne change à l\'écran, et cela s\'annule.</p>'+e+cvBtn("convertir",CV.occ?"⏳ Un instant…":"Convertir ce voyage","s skm",undefined,CV.occ)}
function cnvClic(a){if(a==="deconvertir"){cnvAnnule();return}
  if(confirm("Convertir ce voyage ? Garde l'appli ouverte pendant l'envoi des photos, une minute ou deux avec un bon réseau."))cnvConvertit()}

/* ---------- copies à effacer ---------- voyage fermé, ou entrée refusée par le skipper : ce que ce téléphone gardait du
   voyage ouvert. Restent la clé, le prénom, les badges, le sac et les brouillons : tout revient si l'accès est rendu. */
function copiesOte(){const v=tripPath(TK,!!window.RECETTE);emportOte(TK);cpOte(TK);Object.keys(BY).forEach(k=>LS.set("ion27:met:"+k,null));
  LS.set(snapKey(),null);LS.set(BOATKEY,null);["",":av",":es",":ko",":non"].forEach(s=>{LS.set("ion27:cv:"+v+s,null);LS.set("ion27:cv2:"+v+s,null)});COL.pose(coConvCle(TK),null);
  Object.keys(DATA).concat(["prog","days"]).forEach(c=>LS.set("ion27:got:"+c+":"+TK,null))}
