//~ Garder un voyage passé sur le téléphone, pour la mer (3.0, ticket 403) : copie, reprise, vérification, effacement.
//~ Sommaire : rangement (IndexedDB) · compte retenu · lire une copie · tenir à jour · copier · écran · vérifier · tout effacer.
/* Rangé à part, dans « voyages-gardes » (« -rec » en recette), hors des copies « ion27- » que les mises à jour vident.
   Deux tiroirs : « voyages » (textes et vignettes, clé compte/voyage) et « images » (grandes images, clé de voyCleImage).
   Tant que rien n'est gardé, cette base n'est même pas créée. On y met ce que la personne a le droit de voir, passé par
   les filtres à l'écriture ET à la relecture ; jamais les notes du skipper, une photo retirée, ni une adresse.
   ion27:vyc (stockage de la page) : le compte dont les copies se lisent hors ligne (son identifiant, jamais son adresse),
   ou « 1 » : pas de compte, mais « Mes voyages » reste sur l'accueil (téléphone sans invitation 2027). */
const VYG={bd:null,run:null,ask:null,etat:null,verif:{}},VYGF=1; /* VYGF : numéro de format d'une copie */
/* connecté en ce moment avec un autre compte : celles du compte retenu ne se lisent pas, même hors ligne */
const vyCompteCle=()=>{const x=LS.get("ion27:vyc"),B=vyBase(),m=B&&B.moi();return x&&x!=="1"&&!(m&&m.google&&m.uid!==x)?x:""};

/* ---------- rangement ---------- */
const vyGNom=()=>"voyages-gardes"+(window.RECETTE?"-rec":"");
function vyGBase(){if(!VYG.bd)VYG.bd=new Promise((oui,non)=>{const r=indexedDB.open(vyGNom(),1);
    r.onupgradeneeded=()=>{r.result.createObjectStore("voyages");r.result.createObjectStore("images")};
    r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>{d.close();VYG.bd=null};d.onclose=()=>{VYG.bd=null};oui(d)};
    r.onerror=()=>non(r.error);r.onblocked=()=>non(new Error("bloquée"))}).catch(e=>{VYG.bd=null;throw e});
  return VYG.bd}
/* une transaction : f reçoit de quoi ouvrir un tiroir et rend une demande dont on veut le résultat (ou rien) */
async function vyGFais(mode,f){const d=await vyGBase();return new Promise((oui,non)=>{let r=null;const t=d.transaction(["voyages","images"],mode);
  t.oncomplete=()=>oui(r?r.result:undefined);t.onabort=()=>non(t.error||new Error("annulé"));
  try{r=f(n=>t.objectStore(n),t)||null}catch(e){try{t.abort()}catch(_){/* déjà fermée */}non(e)}})}
const vyGPlage=pre=>IDBKeyRange.bound(pre,pre+"\uffff");
/* une image rangée en octets (un quart de moins qu'en texte) */
function vyGOctets(s){const b=atob(s.slice(s.indexOf(",")+1)),o=new Uint8Array(b.length);for(let i=0;i<b.length;i++)o[i]=b.charCodeAt(i);return o}

/* ---------- compte retenu ----------
   Appelé quand Firebase a répondu pour de bon : les copies d'un autre compte (ou d'un compte sorti) ne se lisent plus,
   sans être effacées ; elles reviennent si ce compte revient. */
async function vyCompteVu(uid){if(!LS.get("ion27:vyc")||vyCompteCle()===uid)return;
  let n=0;if(uid)try{n=await vyGFais("readonly",o=>o("voyages").count(vyGPlage(uid+"/")))}catch(_){/* rangement illisible */}
  LS.set("ion27:vyc",n?uid:"1")}

/* ---------- lire une copie ---------- */
/* la fiche rangée → un voyage pour l'écran, repassé par les filtres ; null si sa forme n'est pas la nôtre */
function vyGRelit(uid,r){if(!r||r.f!==VYGF||typeof r.id!=="string")return null;const fiche=cleanVFiche(r.fiche);if(!fiche||fiche.etat!=="complet")return null;delete fiche.proprio;
  const l=o=>Object.keys(o||{}).map(k=>Object.assign({},o[k],{id:k})),mien=r.mien===true;
  const bateau=fiche.bat&&r.bateau?cleanBat(r.bateau):null;
  return{id:r.id,uid,mien,copie:true,statut:r.statut==="invite"?"invite":"",fiche,bateau:bateau&&bateau.v===fiche.bat.v?bateau:null,jours:cleanVJours(l(r.jours),fiche),lieux:cleanVLieux(l(r.lieux)),textes:cleanVTextes(r.textes,fiche),photos:voyVisibles(cleanVPhotos(r.photos,fiche),mien)}}
async function vyCopies(){const uid=vyCompteCle();if(!uid)return[];
  try{return(await vyGFais("readonly",o=>o("voyages").getAll(vyGPlage(uid+"/")))).map(r=>vyGRelit(uid,r)).filter(Boolean)}catch(_){return[]}}
async function vyCopieLire(id){const uid=vyCompteCle();if(!uid)return null;
  try{return vyGRelit(uid,await vyGFais("readonly",o=>o("voyages").get(uid+"/"+id)))}catch(_){return null}}
/* la grande image d'une photo gardée (même empreinte), ou null */
async function vyCopieImage(v,p){const uid=vyCompteCle();if(!uid||!p||(v.uid&&v.uid!==uid))return null;
  try{const o=await vyGFais("readonly",s=>s("images").get(voyCleImage(uid,v.id,p)));if(!o)return null;const t=vyDataUrl(o);return voyImgOk(t,voyMax().grande*2)?t:null}catch(_){return null}}

/* ---------- tenir à jour ----------
   v vient d'être lu sur le serveur : si ce voyage est gardé, la copie le suit. Une photo retirée, fermée ou changée en
   sort aussitôt ; une nouvelle compte comme manquante. */
const vyGFiche=v=>({f:VYGF,id:v.id,mien:!!v.mien,fiche:v.fiche,jours:v.jours,lieux:v.lieux,textes:v.textes||[],photos:v.photos,bateau:v.bateau||null,statut:v.statut||VY_ST[v.id]||"",quand:Date.now()});
/* le statut « Invité » reste avec la copie : sans réseau, pas de bouton d'ajout non plus (#483) */
async function vyGNote(id,statut){const uid=vyCompteCle();if(!uid)return;const k=uid+"/"+id;
  try{await vyGFais("readwrite",o=>{const g=o("voyages").get(k);g.onsuccess=()=>{if(g.result)o("voyages").put(Object.assign(g.result,{statut}),k)}})}catch(_){/* pas de copie */}}
/* le bateau (ticket 488) se garde avec le voyage : son texte dans la fiche rangée, ses photos avec les autres,
   sous la version du bateau en guise d'empreinte. Un bateau remplacé ou retiré sort de la copie comme une photo. */
const vyGToutes=(photos,b)=>photos.concat(b?b.photos.map(p=>({id:p.id,src:b.v,bat:true})):[]);
/* le bateau du voyage v : déjà lu (même version) ou relu sur le serveur ; null s'il n'y en a pas ou s'il est illisible */
async function vyGBateau(B,v,la){const m=v.fiche.bat;if(!m)return null;if(la&&la.v===m.v)return la;
  const b=cleanBat(await voyAppel(B.trace(v.id,"bateau")));return b&&b.v===m.v?b:null}
/* images : celles d'un bateau qu'on vient d'envoyer, rangées sans les retélécharger */
async function vyCopieMaj(v,images){const uid=vyCompteCle(),B=vyBase();if(!uid||!v||v.copie||v.uid!==uid||!B||B.moi().uid!==uid||v.fiche.etat!=="complet")return;
  try{const k=uid+"/"+v.id,avant=await vyGFais("readonly",o=>o("voyages").get(k));if(!avant)return; /* pas gardé */
    let bateau=null;try{bateau=await vyGBateau(B,v,avant.bateau&&cleanBat(avant.bateau))}catch(_){/* relu à la prochaine ouverture */}
    await vyGFais("readwrite",o=>{const g=o("voyages").getKey(k);g.onsuccess=()=>{if(g.result===undefined)return;
      /* « Mes voyages » relit sans le statut : on garde celui déjà noté sur la copie (#483) */
      const f=vyGFiche(Object.assign({},v,{bateau}));if(v.statut===undefined&&VY_ST[v.id]===undefined&&avant.statut)f.statut=avant.statut;
      o("voyages").put(f,k);const c=o("images").getAllKeys(vyGPlage(k+"/"));c.onsuccess=()=>{for(const x of voyCopieEtat(uid,v.id,vyGToutes(v.photos,bateau),c.result).enTrop)o("images").delete(x)}}})}
  catch(_){/* la copie d'avant reste ; la prochaine ouverture recommence */}
  if(images&&v.fiche.bat)try{const k=uid+"/"+v.id;if(await vyGFais("readonly",o=>o("voyages").getKey(k)))
    await vyGFais("readwrite",o=>{for(const i of Object.keys(images))o("images").put(vyGOctets(images[i]),voyCleImage(uid,v.id,{id:i,src:v.fiche.bat.v}))})}catch(_){/* « Reprendre » les reprendra */}
  vyGVoir()}
/* une photo que je viens de retirer quitte la copie, même si l'écran montrait la copie ou s'est fermé entre-temps */
async function vyCopieSans(uid,v,p){if(!uid||!LS.get("ion27:vyc"))return;const k=uid+"/"+v;
  try{await vyGFais("readwrite",o=>{const g=o("voyages").get(k);g.onsuccess=()=>{if(g.result)o("voyages").put(Object.assign({},g.result,{photos:(g.result.photos||[]).filter(x=>x.id!==p)}),k)};o("images").delete(vyGPlage(k+"/"+p+"/"))})}catch(_){/* la prochaine vérification s'en charge */}}
async function vyCopieAMoi(uid,id){if(!uid||!LS.get("ion27:vyc"))return false;try{const r=await vyGFais("readonly",o=>o("voyages").get(uid+"/"+id));return!!r&&r.mien===true}catch(_){return false}}
async function vyCopieOte(uid,id){await emportOte(vyMtCle(uid,id)); /* sa météo emportée (#570) part avec lui */
  if(!LS.get("ion27:vyc"))return;if(VYG.run&&VYG.run.id===id)VYG.run.stop=true;
  try{await vyGFais("readwrite",o=>{o("voyages").delete(uid+"/"+id);o("images").delete(vyGPlage(uid+"/"+id+"/"))})}catch(_){/* rien à ôter */}
  await vyGReste(uid);vyGVoir()}
/* plus aucune copie : le compte n'est plus retenu, et sur le téléphone d'un équipier il ne reste aucune marque */
async function vyGReste(uid){let K=[uid+"/"];try{K=await vyGFais("readonly",o=>o("voyages").getAllKeys())}catch(_){/* on ne sait pas : on garde la marque */}
  if(vyCompteCle()===uid&&!K.some(k=>k.startsWith(uid+"/")))LS.set("ion27:vyc",TK&&!VIS&&!K.length?null:"1")}

/* ---------- copier ----------
   Une image à la fois ; ce qui est entré reste, « Reprendre » ne relit que ce qui manque. Chaque image est rangée dans
   la même transaction que le contrôle de la fiche : si la copie a été effacée entre-temps, rien n'est rangé. */
async function vyGarde(){const v=VYE.v,B=vyBase();VYG.ask=null;if(!v||VYG.run)return;
  if(!navigator.onLine||!B||v.copie){VYG.msg="Il faut du réseau pour garder un voyage.";vyGDessine();return}
  if(v.uid!==B.moi().uid){VYG.msg="Le compte Google a changé : rouvre ce voyage, puis réessaie.";vyGDessine();return} /* lu par un autre compte */
  /* le téléphone est prié de ne pas effacer cette copie de lui-même ; sans réponse, tant pis */
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  const uid=B.moi().uid,k=uid+"/"+v.id,R=VYG.run={id:v.id,uid,fait:0,total:v.photos.length,stop:false},neuves=[];VYG.msg="";vyGDessine();
  const meme=()=>!R.stop&&!!uid&&B.moi().uid===uid;let neuf=false,fin="";
  try{
    const bateau=await vyGBateau(B,v,null),L=vyGToutes(v.photos,bateau);R.total=L.length;
    await vyGFais("readwrite",o=>{const g=o("voyages").getKey(k);g.onsuccess=()=>{neuf=g.result===undefined;o("voyages").put(vyGFiche(Object.assign({},v,{bateau})),k)}});
    LS.set("ion27:vyc",uid);
    const la=new Set(await vyGFais("readonly",o=>o("images").getAllKeys(vyGPlage(k+"/"))));
    for(const p of L){const c=voyCleImage(uid,v.id,p);if(la.has(c)){R.fait++;continue}
      if(!meme())break;vyGAvance();
      /* la photo a pu être retirée depuis le début : absente ou refusée, on passe ; le suivi en direct a corrigé la fiche */
      let g;try{g=p.bat?await btImage(v,p,bateau.v):await voyGrande(B,v.id,p.id)}catch(e){if(e&&e.code==="refus")continue;throw e}
      if(!g)continue;if(!meme())break;
      await vyGFais("readwrite",(o,t)=>{const f=o("voyages").get(k);f.onsuccess=()=>{if(f.result&&vyGToutes(f.result.photos,f.result.bateau).some(x=>x.id===p.id))o("images").put(vyGOctets(g),c);else if(!f.result){R.stop=true;t.abort()}}});
      neuves.push(c);R.fait++}}
  catch(e){const plein=e&&(e.name==="QuotaExceededError"||/quota/i.test(e.name+" "+e.message));
    if(R.stop)fin="";
    else if(plein){fin="Le téléphone n'a plus de place : rien n'est ajouté. Libère de la place, puis réessaie.";
      /* on rend tout ce que cet essai a pris, pour ne pas étouffer le reste de l'appli */
      try{await vyGFais("readwrite",o=>{for(const c of neuves)o("images").delete(c);if(neuf)o("voyages").delete(k)})}catch(_){/* rien de plus à faire */}
      if(neuf)await vyGReste(uid)}
    else fin=e&&e.voy?(e.code==="reseau"?"Le réseau ne répond plus. Ce qui est entré est gardé : reprends plus tard.":e.code==="quota"?"La base a atteint sa limite pour aujourd'hui. Reprends demain.":"La copie s'est arrêtée. Réessaie."):"Ce téléphone ne permet pas de garder un voyage."}
  VYG.run=null;VYG.msg=fin;vyGVoir()}
const vyGStop=()=>{if(VYG.run)VYG.run.stop=true;VYG.ask=null;VYG.msg=""};

/* ---------- écran (bloc « Sur ce téléphone », dans la page d'un voyage) ---------- */
/* ce qui est vraiment rangé, compté sur les images présentes ; puis le bloc se redessine */
async function vyGVoir(){const v=VYE.v;if(!v)return;const uid=vyCompteCle();let e=null;
  if(uid)try{const k=uid+"/"+v.id,r=await vyGFais("readonly",o=>o("voyages").get(k));
    if(r){e=voyCopieEtat(uid,v.id,vyGToutes(v.photos,r.bateau),await vyGFais("readonly",o=>o("images").getAllKeys(vyGPlage(k+"/"))));
      /* le bateau du voyage n'est pas dans la copie : elle n'est pas complète */
      if(v.fiche.bat&&!(r.bateau&&r.bateau.v===v.fiche.bat.v))e.manque++}}catch(_){/* rangement illisible */}
  if(VYE.v&&VYE.v.id===v.id){VYG.etat=e?Object.assign({v:v.id},e):null;vyGDessine()}}
function vyGDessine(){const el=$("vyG");if(el)el.innerHTML=vyGHtml()}
function vyGAvance(){const R=VYG.run,el=$("vyGa"),p=$("vyGp");if(!R||!el)return;el.textContent=vyGTxt(R);p.value=R.fait}
const vyGTxt=R=>R.fait+(R.fait>1?" photos":" photo")+" sur "+R.total;
const vyInstallee=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
function vyGHtml(){const v=VYE.v,R=VYG.run,E=VYG.etat&&VYG.etat.v===v.id?VYG.etat:null,A=VYG.ask,b=(a,t,c)=>'<button class="btn '+(c||"s")+' sm" data-vy="'+a+'">'+t+'</button>';
  if(!v||v.fiche.etat!=="complet")return"";
  let h='<h3>Sur ce téléphone</h3>';
  if(R&&R.id===v.id)return h+'<p id="vyGa" role="status">'+vyGTxt(R)+'</p><progress id="vyGp" max="'+(R.total||1)+'" value="'+R.fait+'"></progress><p class="hint2">Reste sur ce voyage, l\'écran allumé.</p>'+b("g-stop","Arrêter");
  if(VYG.msg)h+='<p class="alr" role="alert">'+esc(VYG.msg)+'</p>';
  if(A&&A.v===v.id){if(A.etat==="…")return h+'<p role="status">Un instant…</p>';
    return h+(v.photos.length?"":'<p class="hint2">Aucune photo visible pour l\'instant : seuls les textes et la carte simple seront gardés.</p>')+'<p>Environ <b>'+(A.poids<1e5?"moins de 0,1 Mo":vyMo(A.poids))+'</b> à copier'+(A.libre?", "+(A.libre>=1e9?(A.libre/1e9).toFixed(1).replace(".",",")+" Go":vyMo(A.libre))+" libres sur ce téléphone":"")+'.</p><p class="hint2">Sans les photos et notes ajoutées (rubrique « Ajouts » des journées).</p>'+(A.plein?'<p class="alr" role="alert">Il n\'y a pas assez de place : libère-en un peu, puis réessaie.</p>'+b("g-non","Fermer"):b("g-oui","Garder"," ")+b("g-non","Pas maintenant"))+
      (vyInstallee()?"":'<p class="hint2">La copie sera lisible dans ce navigateur, pas depuis l\'icône de l\'appli. Le téléphone peut l\'effacer après quelques semaines sans visite.</p>')}
  /* les ajouts sous les journées (#406) ne sont pas dans la copie : le dire avant, pendant et après (#445). Nommer la
     rubrique « Ajouts » : les photos du voyage, affichées sous les mêmes journées, sont bien gardées. */
  if(E)return h+'<p role="status">'+(E.manque?"⚠️ "+E.manque+(E.manque>1?" photos manquent":" photo manque"):"✅ Il s'ouvre sans réseau, sauf les photos et notes ajoutées.")+'</p><p class="hint2">'+(E.manque?"Les photos et notes":"Celles")+' de la rubrique « Ajouts » des journées, par toi ou les autres, ne sont pas dans la copie.</p>'+(E.manque?b("g-rep","Reprendre"," "):"")+b("g-ote","Ne plus garder")+
    '<p class="hint2">'+(v.mien?"":"Si le skipper retire ton accès, la copie s'efface à la prochaine ouverture avec du réseau. ")+'Un téléphone jamais reconnecté garde sa copie.</p>';
  return h+'<p class="hint2">Pour le relire en mer, sans réseau. Les photos et notes ajoutées (rubrique « Ajouts » des journées) ne seront pas gardées.</p>'+b("garder","Garder sur ce téléphone")}
/* le poids et la place, avant tout téléchargement */
async function vyGDemande(){const v=VYE.v;if(!v)return;if(VYG.run){VYG.msg="La copie d'avant finit de s'arrêter : réessaie dans un instant.";vyGDessine();return}VYG.msg="";const A=VYG.ask={v:v.id,etat:"…"};vyGDessine();let e={},ok=true;
  try{await vyGBaseEssai()}catch(_){ok=false}
  try{if(navigator.storage&&navigator.storage.estimate)e=await navigator.storage.estimate()}catch(_){/* place inconnue */}
  if(VYG.ask!==A)return;
  if(!ok){VYG.ask=null;VYG.msg="Ce téléphone ne permet pas de garder un voyage.";vyGDessine();return}
  let la=new Set();if(vyCompteCle())try{la=new Set(await vyGFais("readonly",o=>o("images").getAllKeys(vyGPlage(vyCompteCle()+"/"+v.id+"/"))))}catch(_){/* rien de rangé */}
  let bat=null;try{const B=vyBase();if(B)bat=await vyGBateau(B,v,null)}catch(_){/* poids sans le bateau */}
  if(VYG.ask!==A)return;
  A.poids=voyPoidsPhotos(vyGToutes(v.photos,bat).filter(p=>!la.has(voyCleImage(vyCompteCle(),v.id,p))));A.libre=e.quota?Math.max(0,e.quota-(e.usage||0)):0;
  /* une marge reste pour les mises à jour de l'appli et la carte de la croisière */
  A.plein=!!e.quota&&A.libre<A.poids+30e6;A.etat="";vyGDessine()}
/* le rangement marche-t-il ? (navigation privée de certains navigateurs : non) */
async function vyGBaseEssai(){if(!window.indexedDB)throw new Error("absent");await vyGBase()}
function vyClicGarde(a){
  if(a==="garder"||a==="g-rep")vyGDemande();else if(a==="g-oui")vyGarde();else if(a==="g-non"){VYG.ask=null;vyGDessine()}
  else if(a==="g-stop"){if(VYG.run)VYG.run.stop=true}
  else if(a==="g-ote"){const v=VYE.v;if(v&&confirm("Ne plus garder ce voyage sur ce téléphone ? Il reste lisible avec du réseau.")){if(v.copie&&!navigator.onLine){toast("Sans réseau, tu ne pourrais plus le lire : attends d'en avoir.",5000);return true}VYG.msg="";vyCopieOte(vyCompteCle(),v.id)}}
  else return false;
  return true}

/* ---------- vérifier ----------
   À chaque ouverture de « Mes voyages » avec du réseau : une seule demande dit à quels voyages j'ai encore accès, et la
   copie d'un voyage qui n'y est plus s'efface (quel que soit son format). Puis chaque copie est relue sur le serveur
   (textes et vignettes, pas les grandes images), une fois par heure au plus : une appli installée reste des jours en
   mémoire. Dans le doute, la copie reste. */
async function vyVerifieAcces(uid,B){let R=[],A;try{R=await vyGFais("readonly",o=>o("voyages").getAll(vyGPlage(uid+"/")))}catch(_){return}
  if(!R.some(r=>r&&r.mien!==true))return;try{A=await voyAppel(B.mesAcces())}catch(_){return}
  for(const r of R)if(r&&r.mien!==true&&A.indexOf(r.id)<0&&B.moi().uid===uid)await vyPourquoi(r.id,false)}
async function vyVerifie(){const uid=vyCompteCle(),B=vyBase();if(!uid||!B||B.moi().uid!==uid||!navigator.onLine)return;
  await vyVerifieAcces(uid,B);
  for(const c of await vyCopies()){if(Date.now()-(VYG.verif[uid+c.id]||0)<36e5||VYG.run||B.moi().uid!==uid)continue;VYG.verif[uid+c.id]=Date.now();
    if(VYE.v&&VYE.v.id===c.id&&!VYE.v.copie)continue; /* ouvert et déjà suivi */
    try{const t=VYE.tourV,v=await voyLire(B,c.id,vyRec());
      if(t===VYE.tourV)await vyCopieMaj(v);else delete VYG.verif[uid+c.id]} /* un voyage ouvert ou fermé pendant la lecture : son suivi a pu dire plus récent */
    catch(e){if(e&&e.code==="refus")await vyPourquoi(c.id,c.mien);else delete VYG.verif[uid+c.id]}}}

/* ---------- tout effacer ---------- */
/* uid vide : tous les comptes */
async function vyCopiesCombien(uid){if(!LS.get("ion27:vyc"))return 0;try{return await vyGFais("readonly",o=>uid?o("voyages").count(vyGPlage(uid+"/")):o("voyages").count())}catch(_){return 0}}
async function vyCopiesOte(uid){vyGStop();if(uid)await emportOte(vyMtCle(uid));if(!uid||!LS.get("ion27:vyc"))return;
  await vyGFais("readwrite",o=>{o("voyages").delete(vyGPlage(uid+"/"));o("images").delete(vyGPlage(uid+"/"))}).catch(()=>toast("Les copies gardées n'ont pas pu être effacées de ce téléphone : efface les données de ce site dans ses réglages.",9000));await vyGReste(uid);vyGVoir()}
