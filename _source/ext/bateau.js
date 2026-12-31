//~ Photos du bateau : le skipper en remplace une depuis son téléphone (#299).
/* Les photos livrées avec l'appli restent la base. Le skipper peut en mettre une autre à la même
   place : document « photo-<emplacement> » du dossier « boat » (l'équipage lit, le skipper seul écrit,
   règles inchangées). « Remettre » écrit une image vide plutôt que d'effacer : un effacement fait sans
   réseau ne serait pas vu comme « en attente », et passerait pour réussi. Le visiteur ne lit pas ce
   dossier. L'emplacement est le nom du fichier d'origine ; le plan du bateau ne se change pas. */
/* BPH est relue quand un voyage converti redessine la bande (4.0, contenu-converti.js) */
const boatLit=()=>[...document.querySelectorAll("#boatGal figure:not(.plan) img")].map(im=>{const fig=im.closest("figure");
  const slot=im.dataset.nom||im.getAttribute("src").replace(/^.*\//,"").replace(/\.\w+$/,"");im.dataset.slot=slot;
  return{slot,im,fig,src:im.getAttribute("src"),alt:im.alt,mot:fig.querySelector("figcaption").textContent}});
const BPH=boatLit();
const BPH_AIDE=$("boatAide");let BPH_AIDE0=BPH_AIDE.textContent;
function boatRelit(aide){BPH.splice(0,BPH.length,...boatLit());BPH_AIDE0=aide;posePhotos()}
/* reçue du dossier « boat » (socle.js) : pose les photos, et rafraîchit la photo en grand ouverte */
function boatPhotos(l){DATA.boatPh=cleanBoatPh(l,BPH.map(b=>b.slot));posePhotos()}
function posePhotos(){let autre=false;
  BPH.forEach(b=>{const p=DATA.boatPh[b.slot];if(p)autre=true;
    const src=p?p.img:b.src;if(b.im.getAttribute("src")!==src)b.im.src=src;
    b.im.alt=p?p.mot||"Photo du bateau":b.alt;
    const cap=b.fig.querySelector("figcaption"),mot=p?p.mot:b.mot;cap.textContent=mot;
    /* seul le skipper sait ce qui n'est pas encore parti, photo par photo */
    const att=ISSK&&ATT.boat&&ATT.boat.has(boatPhId(b.slot));
    if(att){const s=document.createElement("span");s.className="phatt";s.textContent=(mot?" · ":"")+"pas encore envoyée";cap.appendChild(s)}
    cap.hidden=!mot&&!att;
    if(p)b.fig.dataset.cred="Photo : équipage";else delete b.fig.dataset.cred});
  BPH_AIDE.textContent=autre?"Photos de l'annonce SamBoat et de l'équipage. Glisse pour toutes les voir.":BPH_AIDE0;
  vzRafraichit()}
/* Le champ de fichier vit hors de la photo en grand : redessinée pendant le choix, il perdrait la photo (#97).
   Le numéro écarte une préparation abandonnée ou remplacée entre-temps. */
let BPHF=null,BPHN=0,BPHS="";
function boatChoisir(slot){BPHS=slot;
  if(!BPHF){BPHF=document.createElement("input");BPHF.type="file";BPHF.accept="image/*";BPHF.id="bphF";BPHF.hidden=true;document.body.appendChild(BPHF);BPHF.onchange=boatChoisie}
  BPHF.value="";BPHF.click()}
function boatChoisie(){const file=BPHF.files[0],slot=BPHS,n=++BPHN;if(!file||!VZ)return;
  const attente="Préparation de la photo…";toast(attente,2500);
  shrink(file,1600,340000).then(img=>{const im=new Image();im.onload=()=>{if(n!==BPHN||!VZ||VZ.l[VZ.i].slot!==slot)return;
      const b=BPH.find(x=>x.slot===slot),p=DATA.boatPh[slot];
      /* le message d'attente couvrirait les boutons de l'aperçu sur un petit téléphone (#383) */
      const t=$("toast");if(t.textContent===attente)t.classList.remove("on");
      VZ.pre={slot,img,mot:p?p.mot:b.mot};vzView();vzFocus("non")};im.src=img})
    .catch(err=>{console.warn(err);if(n===BPHN)toast(PHERR,6000)})}
/* img vide : remettre la photo d'origine. Sans réseau, la base garde l'envoi pour plus tard ; un refus
   passe par ST.onError, et la photo d'avant revient d'elle-même. */
function boatEcrire(slot,img,mot){if(!ISSK||!ST){toast("Pas encore connecté : réessaie dans un instant");return false}
  const avant=WFAILS;ST.set("boat",boatPhId(slot),{img,mot:String(mot||"").trim().slice(0,120),at:now()});
  if(WFAILS===avant)toast(!navigator.onLine?"Pas encore envoyée : elle partira avec le réseau":img?"Photo enregistrée, envoi en cours":"Photo d'origine remise, envoi en cours",4000);
  return true}
