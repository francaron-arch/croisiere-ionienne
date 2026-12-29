//~ Importer un voyage passé (3.0, ticket 396) : choix du fichier, aperçu, réencodage des images, envoi reprenable, bilan.
/* Seul le skipper importe. Un seul fichier par voyage, choisi sur le téléphone ; il n'est lu que par morceaux.
   D'abord ce qui va entrer (jours, étapes, photos, poids, ce qui est refusé et pourquoi), puis l'envoi, photo
   par photo. Chaque image est REFAITE par le navigateur (décodée, redessinée, réencodée) : sa position, sa date
   et tout tampon caché disparaissent ; le contrôle se fait sur les octets réellement envoyés. Jamais les octets
   d'origine ne partent. Le fichier n'est gardé nulle part : fermé, il faut le rechoisir pour reprendre. */

/* ---------- lire le paquet ---------- */
const vyOctets=async b=>new Uint8Array(await b.arrayBuffer());
/* un texte collé ou un fichier .txt rendu par une IA (#391) : ni photos, ni octets à lire */
function vyPaquetTexte(t){const f=voyTexteLu(t);
  return f.erreur||!f.ok?{erreur:f.erreur}:{v:f.v,refus:f.refus,nIgnores:f.nIgnores,notes:f.notes,images:{},ids:{},nImages:0,taille:t.length}}
async function vyPaquet(file){const n0=voyEnteteLong(),debut=await vyOctets(file.slice(0,n0)),e=voyEntete(debut);
  if(e.erreur){const s=new TextDecoder("utf-8").decode(debut);
    if(file.size<=voyMax().json&&!/-PAQUET /.test(s)){const t=new TextDecoder("utf-8").decode(await vyOctets(file));if(t.indexOf("{")>=0)return vyPaquetTexte(t)}
    return e}
  const j=voyJson(new TextDecoder("utf-8").decode(await vyOctets(file.slice(n0,n0+e.n))));if(j.erreur)return j;
  const t=voyTable(j.o.paquet,n0+e.n,file.size);if(t.erreur)return t;
  const f=voyFiltrer(j.o);if(!f.ok)return{erreur:f.erreur};
  const images={};for(const p of t.photos)images[p.id]=()=>vyOctets(file.slice(p.debut,p.fin));
  /* ids : toutes les photos que le fichier nomme, même écartées par le filtre (une relance ne les prend pas pour « disparues ») */
  const ids={};for(const k of voyCles(j.o.photos&&typeof j.o.photos==="object"?j.o.photos:{}))ids[k]=1;
  return{v:f.v,refus:f.refus,nIgnores:f.nIgnores,notes:f.notes,images,ids,nImages:t.photos.length,taille:file.size}}

/* ---------- refaire une image ---------- */
const vyHex=async o=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",o))].map(x=>x.toString(16).padStart(2,"0")).join("");
function vyDataUrl(o){let s="";for(let i=0;i<o.length;i+=0x8000)s+=String.fromCharCode.apply(null,o.subarray(i,i+0x8000));return"data:image/jpeg;base64,"+btoa(s)}
const vyBlob=(c,q)=>new Promise(ok=>c.toBlob(ok,"image/jpeg",q));
/* canevas réduit à « cote » → octets JPEG propres, sous « max » signes une fois en texte ; null si rien n'y fait */
async function vyJpeg(src,l,h,cote,max){
  for(let essai=0;essai<5;essai++){const k=Math.min(1,cote/Math.max(l,h)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(l*k));c.height=Math.max(1,Math.round(h*k));
    const g=c.getContext("2d");if(!g)return null;g.drawImage(src,0,0,c.width,c.height);
    for(const q of[.82,.72,.62,.5,.4]){const b=await vyBlob(c,q);if(!b)return null;
      if(b.size*4/3+40>max)continue;
      let o=await vyOctets(b);
      /* certains navigateurs ajoutent un profil de couleur : on retire tout segment en trop, puis on contrôle */
      if(!voyJpegPropre(o).ok)o=voyJpegNet(o);
      if(!o||!voyJpegPropre(o).ok)return null;
      const t=vyDataUrl(o);if(t.length<=max)return{t,l:c.width,h:c.height}}
    cote=Math.round(cote*.82)}
  return null}
/* octets d'origine → {grande, vignette, l, h}, ou une raison de refus. L'image est tournée comme il faut par le navigateur. */
async function vyEncoder(oct){const M=voyMax(),blob=new Blob([oct],{type:"image/jpeg"});let src,l,h,url="";
  try{
    if(window.createImageBitmap){try{src=await createImageBitmap(blob,{imageOrientation:"from-image"})}catch(_){src=null}}
    if(!src){url=URL.createObjectURL(blob);src=await new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ko(new Error("image"));i.src=url})}
    l=src.width||src.naturalWidth;h=src.height||src.naturalHeight;
    if(!l||!h)throw{pourquoi:"image illisible"};
    const g=await vyJpeg(src,l,h,M.cote,M.grande),v=g&&await vyJpeg(src,l,h,M.coteVignette,M.vignette);
    if(!g||!v)throw{pourquoi:"le téléphone n'a pas pu la préparer (trop grande pour lui ?)"};
    return{grande:g.t,vignette:v.t,l:g.l,h:g.h}}
  catch(e){throw{pourquoi:e&&e.pourquoi||"image illisible"}}
  finally{if(url)URL.revokeObjectURL(url);if(src&&src.close)src.close()}}

/* ---------- écran ----------
   VYE.imp : {etat: "choix" | "lecture" | "apercu" | "encours" | "confirme" | "pause" | "fini" | "erreur", …} */
function vyImportHtml(){const I=VYE.imp||{etat:"choix"},champ='<input type="file" id="vyFichier" class="vyfile" aria-label="Choisir le fichier du voyage">';
  let h='<h1>Importer un voyage</h1>';
  if(I.etat==="choix"||I.etat==="erreur")return h+'<p class="vytxt">Choisis le fichier du voyage, préparé à part (un seul fichier par voyage). Rien n\'est envoyé avant que tu aies vu ce qui va entrer.</p>'+
    (I.erreur?'<p class="alr" role="alert">'+esc(I.erreur)+'</p>':"")+'<label class="btn skm vylab">Choisir le fichier'+champ+'</label>'+
    '<h3>Avec une IA</h3><p class="hint2">Ce que tu donnes à ton IA part chez son éditeur. Elle ne rend pas de photos.</p><button type="button" class="btn s" data-vy="ia-mode">Télécharger la demande à lui donner</button>'+
    '<label class="vyia">Ou colle ici sa réponse<textarea id="vyColle" rows="4"></textarea></label><button type="button" class="btn s" data-vy="imp-colle">Lire ce texte</button>';
  if(I.etat==="lecture")return h+'<p class="hint2" role="status">⏳ Je lis le fichier…</p>';
  /* un voyage qui finit aujourd'hui ou plus tard entre comme voyage à venir (#572) ; une reprise d'envoi reste un souvenir */
  if(I.etat==="apercu"&&vavAVenir(I.p.v,Date.now()))return vavHtml(I);
  const P=I.p,v=P.v,nb=x=>voyCles(x).length,pl=(n,mot)=>'<li><b>'+n+'</b> '+mot+(n>1?"s":"")+'</li>',R=I.bilan?I.bilan.refus:P.refus,et=voyResume(v).nbEtapes;
  const refus=R.length?'<details class="vysup"'+(R.length<6?" open":"")+'><summary>Refusé ou corrigé ('+R.length+')</summary><ul>'+R.map(r=>'<li><b>'+esc(r.ou)+'</b> : '+esc(r.pourquoi)+'</li>').join("")+'</ul></details>':"";
  h+='<h2>'+esc(v.voyage.titre)+'</h2><p class="vyres">'+esc(voyPeriode(v.voyage.debut,v.voyage.fin))+'</p>';
  if(I.etat==="apercu"){const sansImg=voyCles(v.photos).filter(i=>!P.images[i]).length;
    return h+'<ul class="vybil">'+pl(voyDates(v.voyage.debut,v.voyage.fin).length,"jour")+pl(et,"étape")+pl(nb(v.lieux),"lieu").replace("lieus","lieux")+pl(nb(v.photos)-sansImg,"photo")+'<li><b>'+vyMo(P.taille)+'</b> dans le fichier</li></ul>'+
      (v.suppose.length?'<p class="hint2">'+v.suppose.length+' points supposés à la reprise : tu les retrouveras dans « À vérifier ».</p>':"")+
      (P.nIgnores?'<p class="hint2">'+P.nIgnores+' champs inconnus ignorés.</p>':"")+(P.notes.liens?'<p class="hint2">'+P.notes.liens+' liens ou adresses retirés des textes.</p>':"")+refus+
      '<p class="vytxt">Chaque photo est refaite par ton téléphone, sans position ni date cachées, puis entre <b>visible de toi seul</b>. Garde l\'appli ouverte pendant l\'envoi.</p>'+
      '<button class="btn skm" data-vy="imp-go">Importer</button> <label class="btn s vylab">Autre fichier'+champ+'</label>'}
  if(I.etat==="confirme")return h+'<p class="alr" role="alert">Ce voyage est déjà entré.</p><p class="vytxt">Le relancer remplace ses textes, ses étapes et ses images par ceux du fichier. Ce que tu as réglé dans l\'appli reste : les photos ouvertes, cachées ou retirées ne changent pas'+
      (I.info.retraits?' ('+I.info.retraits+' retirées ne reviendront pas)':"")+'. Une photo dont l\'image a changé se referme : tu la rouvriras toi-même. Les journées que tu as corrigées dans l\'appli, tes couvertures et les photos que tu as ajoutées restent aussi. Pendant le remplacement, tu es seul à voir le voyage.'+(I.info.photosRetirees||I.info.joursRetires?' Ce qui n\'est plus dans le fichier sera retiré : <b>'+I.info.photosRetirees+' photos, '+I.info.joursRetires+' jours</b>.':"")+'</p>'+
      '<button class="btn skm" data-vy="imp-oui">Remplacer</button> <button class="btn s" data-vy="imp-non">Ne rien changer</button>';
  if(I.etat==="encours")return h+'<p class="vyenc" role="status" id="vyAv">'+esc(I.av||"⏳ Préparation…")+'</p><progress id="vyPr" max="'+(I.total||1)+'" value="'+(I.fait||0)+'"></progress><p class="hint2">Garde l\'appli ouverte et l\'écran allumé. Si l\'envoi s\'arrête, tu le reprendras où il en est.</p>';
  if(I.etat==="pause")return h+'<p class="alr" role="alert">'+esc(I.raison)+'</p><p class="vytxt">'+esc(I.ou||"")+' Ce qui est entré est gardé ; personne d\'autre que toi ne voit le voyage tant qu\'il n\'est pas complet.</p>'+
    /* le fichier ne se lit plus : il faut le rechoisir, l'import reprendra où il en est */
    (I.rechoisir?'<label class="btn skm vylab">Rechoisir le fichier'+champ+'</label>':'<button class="btn skm" data-vy="imp-go">Reprendre</button>');
  const b=I.bilan;
  /* des photos refusées : « complet » ne se dit pas sans réserve */
  const manque=I.total-(b.photos||0)-(b.dejaLa||0)-(b.gardees||0);
  return h+'<p class="vyok" role="status">'+(b.annule?"Rien n'a été changé.":manque>0?"⚠️ Entré, sauf "+manque+(manque>1?" photos":" photo"):"✅ Complet")+'</p>'+(b.annule?"":
    (manque>0?'<p class="alr" role="alert">'+(manque>1?manque+" photos n'ont pas pu entrer":"Une photo n'a pas pu entrer")+' : la raison est dans la liste ci-dessous. Corrige le fichier puis relance l\'import.</p>':"")+
    '<ul class="vybil">'+pl(voyDates(v.voyage.debut,v.voyage.fin).length,"jour")+pl(b.etapes,"étape")+pl(b.photos+b.dejaLa,"photo")+'<li><b>'+vyMo(b.octets)+'</b> utilisés</li></ul>'+
    (b.refermees?'<p class="hint2">'+b.refermees+(b.refermees>1?" photos ont changé d'image et se sont refermées":" photo a changé d'image et s'est refermée")+' : rouvre-les si tu veux les montrer.</p>':"")+
    (b.dejaLa?'<p class="hint2">'+b.dejaLa+' photos étaient déjà entrées, inchangées.</p>':"")+(b.gardees?'<p class="hint2">'+b.gardees+' photos retirées dans l\'appli ne sont pas revenues.</p>':"")+(b.retirees?'<p class="hint2">'+b.retirees+' photos absentes du fichier ont été retirées.</p>':"")+
    (b.corriges?'<p class="hint2">'+b.corriges+(b.corriges>1?" journées corrigées dans l\'appli sont restées":" journée corrigée dans l\'appli est restée")+'.</p>':"")+
    (b.suppose?'<p class="hint2">'+b.suppose+' points supposés : liste « À vérifier » dans le voyage.</p>':"")+refus+
    '<p class="vytxt">'+(b.existait?"Les personnes que tu as désignées, s'il y en a, le lisent maintenant.":"Tu es seul à le voir.")+' Pense à effacer le fichier de ton téléphone.</p><button class="btn" data-vy="ouvrir" data-id="'+esc(b.id)+'" data-imp="1">Voir le voyage</button>')+
    ' <button class="btn s" data-vy="retour">Retour à mes voyages</button>'}
async function vyChoisi(input){const f=input.files&&input.files[0];input.value="";if(!f||!VYE.imp||VYE.imp.encours)return;
  /* après une pause, on ne reprend sans aperçu que le MÊME voyage ; un autre fichier repasse par l'aperçu */
  const cle=VYE.imp.etat==="pause"&&VYE.imp.p?VYE.imp.p.v.voyage.cle:"",I=VYE.imp={etat:"lecture"};vyDessine();
  let p;try{p=await vyPaquet(f)}catch(_){p={erreur:"Ce fichier ne se lit pas sur ce téléphone."}}
  if(VYE.imp!==I)return;
  VYE.imp=p.erreur?{etat:"erreur",erreur:p.erreur}:{etat:"apercu",p};vyDessine();
  /* fichier rechoisi après une pause : on reprend aussitôt, sans repasser par l'aperçu */
  if(cle&&!p.erreur&&p.v.voyage.cle===cle&&!vavAVenir(p.v,Date.now()))vyImporte()}
/* le texte donné à l'IA : le voyage ouvert, ou un exemple vide pour en préparer un neuf */
function vyTelecharge(nom,t){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([t],{type:"text/plain;charset=utf-8"}));a.download=nom;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1e4)}
/* dates d'exemple calculées (dans un an) : aucune date de voyage n'est écrite dans le code */
function vyModele(){const[a,b]=[365,366].map(n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10));
  return{format:1,voyage:{titre:"Titre du voyage",debut:a,fin:b},lieux:{"port-exemple":{nom:"Port",a:38.5,o:20.7,type:"port"}},jours:{[a]:{moyen:"voilier",etapes:[{id:"e1",lieu:"port-exemple",type:"depart",h:"10:00"}]}}}}
function vyExporte(){const v=VYE.v;if(!v||!v.mien)return;
  if(confirm("Ce fichier contient les lieux et les notes du voyage. Ce que tu donnes à ton IA part chez son éditeur. Continuer ?"))vyTelecharge("voyage-pour-ia.txt",voyExportTexte(voyExport(v)))}
function vyClicImport(a){
  if(a==="exporter"){vyExporte();return}
  if(a==="ia-mode"){vyTelecharge("voyage-pour-ia.txt",voyExportTexte(vyModele()));return}
  const I=VYE.imp;if(!I)return;
  if(a==="imp-colle"){const t=($("vyColle")||{}).value||"",p=vyPaquetTexte(t);
    VYE.imp=p.erreur?{etat:"erreur",erreur:p.erreur}:{etat:"apercu",p};vyDessine();return}
  if(a==="imp-go")vyImporte();
  else if(a==="imp-oui"||a==="imp-non"){const r=I.repond;I.repond=null;if(r)r(a==="imp-oui")}}
/* l'envoi : un seul à la fois (double toucher sans effet), avancement à l'écran, pause dès que la base ne répond plus */
/* Un refus : quelle écriture a été refusée (#469) ? etape : la dernière annoncée par le moteur (« fiche » : créer le voyage ;
   « reprise » : il existait déjà) ; vide, le refus vient d'avant toute écriture, de l'appli et non de la base. Fonction pure. */
function vyRefusDit(etape){return"Import en pause : "+(etape==="fiche"?"la base a refusé de créer ce voyage. « Vérifier mon compte », dans le menu du skipper, dit ce qui manque.":
  etape==="reprise"?"la base a refusé de rouvrir ce voyage déjà entré.":etape==="contenu"?"les jours et les lieux ont été refusés.":etape==="photos"?"une photo a été refusée.":etape==="fin"?"les dernières écritures ont été refusées.":
  "ce fichier ne peut pas entrer tel quel (un jour, un lieu ou une note trop gros, ou voyage d'une autre appli). Rien n'a été envoyé.")}
async function vyImporte(){const I=VYE.imp,B=vyBase();if(!I||I.encours||!I.p||!B)return;
  I.encours=true;I.etat="encours";I.av="⏳ Préparation…";I.fait=0;I.total=voyCles(I.p.v.photos).length;vyDessine();
  /* écran gardé allumé si le téléphone le permet */
  let veille=null;try{veille=navigator.wakeLock?await navigator.wakeLock.request("screen"):null}catch(_){veille=null}
  I.etape="";const suivi=s=>{if(VYE.imp!==I)return;I.etape=s.etape||"";I.fait=s.fait||0;I.av=s.etape==="photos"?"Photo "+(I.fait+1)+" sur "+s.total:s.etape==="fin"?"Dernières écritures…":s.etape==="contenu"?"Jours et lieux…":"⏳ Préparation…";
    const el=$("vyAv"),pr=$("vyPr");if(el&&I.etat==="encours"){el.textContent=I.av;pr.max=s.total||1;pr.value=I.fait}};
  try{const hex=await vyHex(new TextEncoder().encode(B.moi().uid+":"+I.p.v.voyage.cle));
    /* Ma fiche de skipper est remise avant la création, à chaque envoi : « Reprendre » la retente aussi (#469). 25 s au plus :
       au-delà, la base dira elle-même ce qui manque. Avec un second voyage ouvert, la fiche n'est pas la sienne : on n'y touche pas. */
    if(!CO)await Promise.race([vyFiche().catch(()=>{/* l'import dira ce qui manque */}),new Promise(r=>setTimeout(r,25000))]);
    if(VYE.imp!==I)return; /* fermé pendant l'attente : rien n'est créé */
    const bilan=await voyImporter(B,I.p,{hex,rec:vyRec(),quand:Date.now(),encoder:vyEncoder,empreinte:async o=>(await vyHex(o)).slice(0,32),suivi,arret:()=>VYE.imp!==I||!!I.stop,
      /* voyage déjà entré : on prévient avant tout remplacement, et on attend la réponse */
      confirmer:info=>new Promise(ok=>{if(VYE.imp!==I||I.stop){ok(false);return}I.etat="confirme";I.info=info;I.repond=ok;vyDessine()}).then(r=>{if(VYE.imp===I){I.etat="encours";vyDessine()}return r})});
    if(VYE.imp!==I)return;
    I.bilan=bilan;I.etat="fini";VYE.relire=true}
  catch(e){if(VYE.imp!==I)return;I.bilan=e&&e.bilan;
    /* au journal technique : le code et l'étape seulement, jamais le texte de la base (il nomme des chemins) */
    console.warn("import en pause : "+(e&&typeof e.code==="string"?e.code:"erreur")+", étape "+(I.etape||"avant toute écriture"));const b=I.bilan||{photos:0,dejaLa:0};
    I.etat="pause";I.ou=(b.photos+b.dejaLa)+" photos sur "+I.total+" sont traitées.";I.rechoisir=!!(e&&e.code==="fichier");
    I.raison=e&&e.code==="reseau"?"Import en pause : le réseau ne répond plus.":e&&e.code==="retrait"?"Ce voyage est en cours d'effacement : finis de l'effacer d'abord, depuis sa page.":
      e&&e.code==="fichier"?"Import en pause : le téléphone ne lit plus le fichier.":e&&e.code==="quota"?"Import en pause : la base a atteint sa limite pour aujourd'hui. Reprends demain.":e&&e.code==="refus"?vyRefusDit(I.etape):"Import en pause : la base n'a pas répondu comme prévu. Reprends dans un instant.";VYE.relire=true}
  finally{I.encours=false;if(veille)try{veille.release()}catch(_){/* déjà relâché */}}
  if(VYE.imp===I&&(vyHaut()||{}).vue==="import")vyDessine()}
