//~ « Bilan » des voyages passés (#631) : à la place d'« Années », avec le bateau et le vent de chaque jour.
//~ Sommaire : mémoire · dessin · lecture d'un voyage · la file.
/* La liste s'affiche tout de suite avec ce que disait « Années » (la fiche suffit). Le reste (les jours, la fiche du bateau,
   une photo) est relu ensuite, un voyage après l'autre, et seulement quand « Bilan » est à l'écran. Rien de neuf n'est écrit
   en base ni sur le téléphone. La vue s'appelle toujours « annees » dans le code. */
const VYBI={de:"",D:{},gen:0,run:-1};
/* Ce qui est lu vaut pour un compte : à la fermeture ou à un autre compte, tout est oublié, et une réponse encore en
   route (gen) est jetée. */
function vyBilOte(){VYBI.D={};VYBI.de="";VYBI.gen++}
const vyBilCompte=()=>{const B=vyBase(),m=B&&B.moi();return(m&&m.google&&m.uid)||vyCompteCle()};
function vyBilDe(){const u=vyBilCompte();if(VYBI.de!==u){vyBilOte();VYBI.de=u}}
/* une correction, un bateau remplacé ou le passage à la copie du téléphone font relire */
const vyBilCle=v=>[v.maj||0,v.rev||"",v.bat&&v.bat.v||"",v.copie?"c":""].join(" ");
/* les lectures ratées, ou faites dans la copie faute de réseau, sont refaites à la prochaine visite et au retour du réseau */
function vyBilRates(){for(const id of Object.keys(VYBI.D))if(VYBI.D[id].err||VYBI.D[id].copie)delete VYBI.D[id]}

/* ---------- dessin ---------- */
function vyBilDedans(v){const D=VYBI.D[v.id],d=D&&D.cle===vyBilCle(v)?D:null,e=vyEtatTxt(v),b=d&&d.bat,img=d&&d.img;
  let h='<span class="vybt">'+(img?'<img src="'+esc(img)+'" alt="Photo du bateau">':'<span class="vybs" aria-hidden="true">⛵</span>')+'<span class="vybn">'+(e?'<i>'+esc(e)+'</i>':"")+
    '<b>'+esc(v.titre)+'</b><span>'+esc(voyPeriode(v.debut,v.fin))+'</span><span class="vybb">'+esc(voyBilanBateau(v,b))+'</span></span></span>';
  if(v.etat==="complet"){
    if(!d)h+='<span class="vybm">Je lis les jours…</span>';
    else if(d.err)h+='<span class="vybm">'+(d.err==="reseau"?"Jour par jour et bateau : il faut du réseau.":d.err==="quota"?"La base a atteint sa limite pour aujourd'hui.":"Les jours n'ont pas pu être lus.")+'</span>';
    else h+='<span class="vybj" role="list" aria-label="Vent de chaque jour, en nœuds">'+voyBilanJours(v.debut,v.fin,d.jours).map(j=>'<span role="listitem" class="'+(j.niv?"cnv"+(j.niv-1):"")+'" aria-label="'+esc(voyJourNom(j.d,true)+" "+(+j.d.slice(8))+" : "+(j.vent===null?"vent inconnu":j.vent+" nœuds")+(j.niv?", "+voyNiveauNom(j.niv).toLowerCase():""))+'">'+(j.vent===null?"–":j.vent)+'</span>').join("")+'</span>'}
  h+='<em>'+esc(voyMeteoTexte(v.meteo))+'</em>';
  if(d&&d.img&&d.credit)h+='<small class="vybc2">Photo : '+esc(d.credit)+'</small>';
  return h}
function vyBilHtml(L){vyBilDe();
  return'<p class="hint2 vybi">Vent de chaque jour, en nœuds. Météo indicative, pas un relevé de bord.</p><p class="cnleg">'+[1,2,3,4].map(n=>'<span><i class="cnv'+(n-1)+'"></i>'+esc(voyNiveauNom(n).toLowerCase())+'</span>').join("")+'</p>'+
    voyAnnees(L).map(([an,l])=>'<h3>'+esc(an)+'</h3>'+l.map(v=>'<button class="vyan vyb" data-vy="ouvrir" data-id="'+esc(v.id)+'" data-bil="'+esc(v.id)+'">'+vyBilDedans(v)+'</button>').join("")).join("")}
/* une lecture arrivée ne redessine que sa carte : la place de lecture ne bouge pas */
function vyBilPose(v){document.querySelectorAll('#vyB [data-bil]').forEach(el=>{if(el.dataset.bil===v.id)el.innerHTML=vyBilDedans(v)})}

/* ---------- lecture d'un voyage ----------
   Les mêmes portes et les mêmes filtres que la page du voyage et celle du bateau : ce qui est refusé là l'est ici.
   Sans réseau, avec un réseau muet, ou pour un voyage affiché depuis le téléphone : sa copie, si on l'a gardé. */
async function vyBilLit(v){if(!v.copie&&navigator.onLine)try{return await vyBilEnLigne(v)}
    catch(e){if(e&&e.code==="refus")throw e;const C=await vyCopieLire(v.id);if(!C)throw e;return vyBilRend(C,C.jours,C.bateau,true)}
  const C=await vyCopieLire(v.id);if(C)return vyBilRend(C,C.jours,C.bateau,!v.copie);
  if(!navigator.onLine)throw voyErreur("reseau");return vyBilEnLigne(v)}
async function vyBilEnLigne(v){if(!await vyPrete())throw voyErreur("reseau");const B=vyBase(),jours=cleanVJours(await voyAppel(B.dossier(v.id,"jours")),v);
  return vyBilRend(v,jours,v.bat?cleanBat(await voyAppel(B.trace(v.id,"bateau"))):null,false)}
/* une photo qui manque n'empêche pas le reste ; le plan n'est pas une photo */
async function vyBilRend(de,jours,bat,copie){const p=bat&&bat.photos.find(p=>!p.plan);let img=null;
  if(p)try{img=await btImage(de,p,bat.v)}catch(_){/* sans photo */}
  return{jours,bat,img,credit:p&&p.credit||"",copie}}

/* ---------- la file ---------- un seul voyage à la fois, une seule file par compte ouvert */
async function vyBilCharge(){vyBilDe();const gen=VYBI.gen;if(VYBI.run===gen)return;VYBI.run=gen;
  try{for(;;){if(gen!==VYBI.gen||(vyHaut()||{}).vue!=="annees")return;
      const v=(VYE.liste||[]).find(x=>x.etat==="complet"&&(VYBI.D[x.id]||{}).cle!==vyBilCle(x));if(!v)return;
      const cle=vyBilCle(v);let r;try{r=await vyBilLit(v)}catch(e){r={err:e&&e.code||"panne"}}
      if(gen!==VYBI.gen||VYBI.de!==vyBilCompte())return;
      VYBI.D[v.id]=Object.assign({cle},r);vyBilPose(v)}}
  finally{if(VYBI.run===gen)VYBI.run=-1}}
