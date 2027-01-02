//~ Écran « L'Ionienne » du skipper (3.0, ticket 440) : copier le voyage dans la base, modifier ses textes, annuler ;
//~ et « photo de mon téléphone » dans la fiche d'un lieu.
//~ Sommaire : vues · formulaires · enregistrer · clics et saisie · photo d'un lieu.
/* L'écran prend la place du menu du skipper dans le même panneau. CV.vue : null (le menu), "acc", "p:<page>", "c:<champ>"
   ou "hist". CV.ed : ce qu'on est en train d'écrire {ch, vu, v, conflit, msg, envoi}. */
CV.vue=null;CV.ed=null;CV.occ=false;
const cvBtn=(a,t,c,d,off)=>'<button type="button" class="btn '+(c||"s")+'" data-cv="'+a+'"'+(d!==undefined?' data-d="'+esc(d)+'"':"")+(off?" disabled":"")+">"+t+"</button>";
const cvC=()=>CV.doc?CV.doc.c:null;
const cvChamp=ch=>cvChamps(cvC()).find(x=>x.ch===ch);
const cvPageNom=p=>(cvPagesNoms().find(x=>x[0]===p)||["",""])[1];
/* valeur d'écran d'une photo d'accueil */
const cvPhotoNom=k=>k.startsWith("l_")?"📷 "+((BY[k.slice(2)]||{}).short||k.slice(2))+" (téléphone)":(PH[k]||{}).c||k;

/* ---------- vues ---------- */
function cvBloc0(){return'<h3>Le voyage</h3><p class="hint2">Titres, textes et photos de la croisière.</p>'+cvBtn("va","Modifier le voyage ›","s skm","acc")}
/* Un cran en arrière : où il mène, et son nom. Un seul calcul pour les deux boutons retour et pour « retour » (#590). */
const cvVers=()=>{const v=CV.vue;if(v==="acc"||!CV.doc)return"menu";if(!v.startsWith("c:"))return"acc";const x=cvChamp(v.slice(2));return x?"p:"+x.page:"menu"};
/* « menu » n'est pas le sommaire du skipper : c'est la page d'où l'on est entré, restée dessous */
const cvVersNom=r=>r==="menu"?skPageNom():r==="acc"?"Le voyage":cvPageNom(r.slice(2));
function cvEcran(){const v=CV.vue,tete=t=>{const r=cvVers();return'<p>'+cvBtn("va","‹ "+esc(cvVersNom(r)),"s sm",r)+"</p><h2>"+t+"</h2>"};
  if(!v||v==="acc"||!CV.doc)return tete("Le voyage")+cvAccueil();
  if(v==="hist")return tete("Derniers changements")+cvHist();
  if(v.startsWith("p:")){const p=v.slice(2);return tete(esc(cvPageNom(p)))+'<div class="cvl">'+cvChamps(cvC()).filter(x=>x.page===p).map(x=>'<button type="button" data-cv="va" data-d="c:'+esc(x.ch)+'"><small>'+esc(x.lib)+"</small><span>"+(esc(cvApercu(x))||"<i>vide</i>")+"</span></button>").join("")+"</div>"}
  const x=cvChamp(v.slice(2));return x?tete(esc(x.lib))+cvForm(x):tete("Le voyage")+cvAccueil()}
function cvApercu(x){const v=cvLit(cvC(),x.ch);return x.genre==="photos"?v.map(cvPhotoNom).join(" · "):cvExtrait(v)}
function cvAccueil(){let h="";
  if(!CV.vu)return'<p class="hint2">En attente de la base. Il faut du réseau pour modifier le voyage.</p>';
  if(CV.neuve)return'<p class="alr" role="alert">Le voyage a été modifié par une version plus récente de l\'appli. Mets l\'appli à jour pour le modifier d\'ici.</p>';
  if(CV.illisible)return'<p class="alr" role="alert">Le contenu en base est illisible par cette version ('+esc(CV.illisible)+'). L\'équipage voit la dernière version bonne reçue, sinon celle livrée avec l\'appli.</p>'+(CV.deux?cnvBloc():CO?"":cvBtn("origine","Remettre le contenu d'origine","d",undefined,CV.occ));
  if(!CV.doc&&CO)return'<p class="alr" role="alert">Ce voyage n\'a pas encore de contenu en base. Ouvre « Mes voyages » : la création s\'y reprend où elle s\'est arrêtée.</p>';
  if(!CV.doc)return'<p>Les textes du voyage sont encore dans l\'appli. Touche ce bouton une fois : tu pourras ensuite les modifier d\'ici. Rien ne change à l\'écran.</p>'+cvBtn("copie",CV.occ?"⏳ Un instant…":"Rendre ces textes modifiables","skm",undefined,CV.occ)+cnvBloc();
  if(CV.attend)h+='<p class="note">Une version plus récente est prête. '+cvBtn("affiche","Afficher","s sm")+"</p>";
  h+='<p class="hint2">L\'équipage voit tes changements à sa prochaine ouverture avec du réseau.'+(window.RECETTE?" En recette, la vue des proches part quand tu partages le lien.":"")+'</p><div class="cvl">'+cvPagesNoms().map(([p,n])=>'<button type="button" data-cv="va" data-d="p:'+p+'"><span>'+n+"</span></button>").join("")+"</div>"+
    '<p class="hint2">Un lieu ou une journée : ouvre sa fiche, puis « Modifier ». Sur un lieu, tu peux mettre une photo de ton téléphone.</p>';
  const P=Object.keys(CV.photos);if(P.length)h+="<h3>Photos de ton téléphone</h3>"+P.map(id=>'<p class="cvp"><img src="'+CV.photos[id].img+'" alt=""><span>'+esc((BY[id]||{}).name||id)+"</span>"+cvBtn("phorig","Remettre celle d'origine","s sm",id)+"</p>").join("");
  if(CV.gros)h+='<p class="alr" role="alert">La vue des proches est trop lourde : elle part sans tes textes modifiés.</p>';
  h+="<p>"+cvBtn("va","↶ Derniers changements ›","s","hist")+"</p>";
  if(!CO&&CV.doc.format===1&&CV.doc.src!==cvEmpreinte(cvJ(CV0)))h+='<p class="hint2">Les textes livrés avec l\'appli ont changé depuis la copie. « Remettre le contenu d\'origine » les reprend.</p>';
  /* un second voyage n'a pas de textes dans l'appli : rien d'origine à remettre */
  if(CO)return h+"<h3>Inviter</h3>"+'<p class="hint2">Le lien d\'équipage de ce voyage. Il s\'ajoute à « Mes voyages » du téléphone qui l\'ouvre.</p>'+cvBtn("lien","Partager ce lien","s")+cnvBloc();
  h+=cnvBloc();if(CV.doc.format===2)return h;
  return h+"<h3>Repartir de l'origine</h3>"+'<p class="hint2">Reprend tous les textes livrés avec l\'appli. Tes fiches et journées modifiées restent comme elles sont.</p>'+cvBtn("origine","Remettre le contenu d'origine","d",undefined,CV.occ)}
const cvQuand=t=>new Date(t).toLocaleString("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
function cvHist(){const H=(CV.doc.histo||[]).filter(x=>x&&x.r&&typeof x.at==="number").map(x=>{let ap="";try{ap=x.ch==="*"?"":cvExtrait(JSON.parse(x.ap))}catch(_){/* illisible */}const c=x.ch==="*"?null:cvChamp(x.ch);
      return{at:x.at,a:x.av?"annule":"",d:x.r,t:(x.nul?"Annulé : ":"")+(x.ch==="*"?"Contenu d'origine remis":(c?cvPageNom(c.page)+" · "+c.lib:x.ch)),s:ap}}),
    L=H.concat(CV.gestes.map(g=>({at:g.at,a:"defait",d:g.id,t:g.nom,s:""}))).sort((a,b)=>b.at-a.at);
  return L.length?L.map(x=>'<div class="cvh"><span><b>'+esc(x.t)+"</b><small>"+esc(cvQuand(x.at))+(x.s?" · "+esc(x.s):"")+"</small></span>"+(x.a?cvBtn(x.a,"Annuler","s sm",x.d,CV.occ):"")+"</div>").join("")+
    '<p class="hint2">Tout l\'équipage peut techniquement lire ces anciens textes.</p>'+cvBtn("efface","Effacer cette liste","s sm",undefined,CV.occ):'<p class="hint2">Aucun changement.</p>'}

/* ---------- formulaires ---------- les lignes portent un numéro à elles : le panneau se redessine à chaque donnée reçue
   et remet ce qui était tapé d'après le nom du champ */
let CVN=0;
function cvOuvre(ch){const x=cvChamp(ch),v=cvLit(cvC(),ch);CV.ed={ch,genre:x.genre,cols:x.cols,vu:cvCopie(v),conflit:undefined,msg:"",v:x.genre==="texte"?v:x.genre==="photos"?v.map(k=>({n:++CVN,k})):v.map(l=>({n:++CVN,l:cvCopie(l)}))}}
function cvValeur(){const E=CV.ed;if(E.genre==="texte")return E.v.replace(/\s+/g," ").trim();if(E.genre==="photos")return E.v.map(r=>r.k);
  const choix=E.cols.filter(c=>Array.isArray(c[2])).map(c=>c[0]);
  return E.v.map(r=>{const o={};E.cols.forEach(([k])=>{o[k]=String(r.l[k]||"").replace(/\s+/g," ").trim()});if(E.ch==="checks"&&!o.p)delete o.p;return E.ch==="sac"?{id:r.l.id||"s"+rid(8),...o}:o})
    .filter(o=>Object.keys(o).some(k=>k!=="id"&&!choix.includes(k)&&o[k]))}
const cvAide=ch=>/^(accueil|pages)\./.test(ch)?'<p class="hint2">**gras** · [[caché aux visiteurs]] · [texte](https://…) · {bateau} pour son nom</p>':"";
function cvForm(x){if(!CV.ed||CV.ed.ch!==x.ch)cvOuvre(x.ch);const E=CV.ed,off=E.envoi?" disabled":"";
  let h='<form class="frm" id="cvF" data-f="cv-'+esc(x.ch)+'"><input type="checkbox" name="touche" hidden tabindex="-1" aria-hidden="true">'+(E.msg?'<p class="alr" role="alert">'+esc(E.msg)+"</p>":"");
  if(E.conflit!==undefined)return h+'<div class="note" role="alert"><b>Changé entre-temps sur un autre téléphone.</b><br>Là-bas : '+esc(x.genre==="photos"?E.conflit.map(cvPhotoNom).join(" · "):cvExtrait(E.conflit))+"<br>Ici : "+esc(x.genre==="photos"?cvValeur().map(cvPhotoNom).join(" · "):cvExtrait(cvValeur()))+'</div><div class="acts">'+cvBtn("sienne","Garder l'autre","s")+cvBtn("mienne","Mettre la mienne","skm")+"</div></form>";
  const lieux=cvC().stops.concat(cvC().pois).map(o=>o.id),ph=Object.keys(cvC().ph).concat(Object.keys(CV.photos).filter(id=>lieux.includes(id)).map(cvPhCle)); /* un lieu ajouté n'est pas dans le contenu : il ne peut pas être photo d'accueil */
  /* un voyage neuf n'a encore aucune photo à proposer : dire comment en ajouter (#549) */
  if(x.genre==="photos"&&ph.every(k=>k==="fond"))h+='<p class="hint2">Pour mettre les tiennes : ouvre un lieu, « Modifier », puis « Photo de mon téléphone ». En attendant, les photos de l\'appli défilent.</p>';
  if(x.genre==="texte")h+='<label>'+esc(x.lib)+'<textarea name="x" rows="5" maxlength="'+x.max+'"'+off+">"+esc(E.v)+"</textarea></label>";
  else h+=E.v.map((r,i)=>'<fieldset class="cvr"><legend>'+(i+1)+"</legend>"+(x.genre==="photos"?'<select name="'+r.n+'.k" aria-label="Photo '+(i+1)+'"'+off+">"+ph.concat(ph.includes(r.k)?[]:[r.k]).map(k=>'<option value="'+esc(k)+'"'+(k===r.k?" selected":"")+">"+esc(cvPhotoNom(k))+"</option>").join("")+"</select>":
      x.cols.map(([k,t,m])=>"<label>"+esc(t)+(Array.isArray(m)?'<select name="'+r.n+"."+k+'"'+off+">"+m.map(([a,b])=>'<option value="'+esc(a)+'"'+(r.l[k]===a?" selected":"")+">"+esc(b)+"</option>").join("")+"</select>":
        m>120?'<textarea name="'+r.n+"."+k+'" rows="2" maxlength="'+m+'"'+off+">"+esc(r.l[k]||"")+"</textarea>":'<input name="'+r.n+"."+k+'" maxlength="'+m+'" value="'+esc(r.l[k]||"")+'"'+off+">")+"</label>").join(""))+
      '<span class="cvb">'+cvBtn("haut","↑","s sm",r.n,!i||E.envoi).replace(">↑",' aria-label="Monter la ligne '+(i+1)+'">↑')+cvBtn("bas","↓","s sm",r.n,i===E.v.length-1||E.envoi).replace(">↓",' aria-label="Descendre la ligne '+(i+1)+'">↓')+cvBtn("ote","✕","s sm",r.n,E.envoi||(x.genre==="photos"&&E.v.length<2)).replace(">✕",' aria-label="Retirer la ligne '+(i+1)+'">✕')+"</span></fieldset>").join("")+
    "<p>"+cvBtn("plus","＋ Ajouter une "+(x.genre==="photos"?"photo":"ligne"),"s sm",undefined,E.envoi)+"</p>";
  return h+cvAide(x.ch)+'<div class="acts">'+cvBtn("va","Annuler","s","p:"+x.page,E.envoi)+'<button class="btn skm"'+off+">"+(E.envoi?"⏳ Envoi…":"Enregistrer")+"</button></div></form>"}
/* la case cachée dit que le formulaire a été touché, même quand une ligne ajoutée le redessine : « ✕ » et « retour » demandent alors */
function cvTouche(){const f=$("cvF");if(f)f.elements.touche.checked=true}
function cvDessine(haut){renderCrew();if(haut)$("crewP").scrollTop=0;syncHist()}

/* ---------- enregistrer ---------- */
const cvRev=()=>rid(10);
function cvPanne(e){const c=e&&e.code;return c==="timeout"||c==="deadline-exceeded"?"La réponse tarde : on ne sait pas si c'est enregistré. Regarde dans un instant avant de recommencer.":c==="permission-denied"?"La base refuse : seul le skipper du voyage peut le modifier.":"Pas enregistré : il faut du réseau. Réessaie dans un instant."}
/* le document écrit est repris tout de suite : l'écran n'attend pas la réponse en direct de la base */
async function cvFais(make,dit){if(CV.occ||!ST||!ST.contenu)return null;CV.occ=true;cvDessine();let r;
  try{r=await ST.contenu(make)}catch(e){console.warn("v3 contenu",e&&e.code||"erreur");r={erreur:"panne",dit:cvPanne(e)}}
  CV.occ=false;if(r.doc){cvRecoit(r.doc);schedPub();if(dit)toast(dit,5000)}return r}
async function cvSauve(vu){const E=CV.ed;if(!E||E.envoi)return;const v=cvValeur();if(cvJ(v)===cvJ(E.vu)&&vu===undefined){cvFin(E);return}
  E.envoi=true;E.msg="";E.conflit=undefined;const ch=E.ch,base=vu===undefined?E.vu:vu,r=await cvFais(d=>d?cvChange(d,ch,base,v,CVCTX,now(),cvRev()):{erreur:"parti"},"Enregistré");E.envoi=false;
  if(CV.ed!==E)return;if(!r)return cvDessine();
  if(r.doc||r.erreur==="pareil"){cvFin(E);return}
  if(r.erreur==="change")E.conflit=r.la;else E.msg=r.erreur==="invalide"?"Pas enregistré : "+r.dit:r.erreur==="panne"?r.dit:"Pas enregistré : ce texte n'existe plus en base.";
  cvDessine(true);cvTouche()}
function cvFin(E){const f=$("cvF");if(f)f.elements.touche.checked=false;const x=cvChamp(E.ch);CV.ed=null;CV.vue=x?"p:"+x.page:"acc";cvDessine(true)}

/* ---------- clics et saisie ---------- */
function cvVa(v){if(!quitPanel($("crewP")))return false;CV.ed=null;CV.vue=v==="menu"?null:v;cvDessine(true);return true}
/* un cran en arrière, pour « retour » d'Android */
function cvRecule(){return cvVa(cvVers())}
async function cvClic(a,d){const E=CV.ed,i=E&&Array.isArray(E.v)?E.v.findIndex(r=>String(r.n)===d):-1;
  if(a==="va"){cvVa(d);return}
  if(a==="affiche"){SS.set("ion27:cvr",CV.attend);location.reload();return}
  if(a==="lien"){shareLink(crewLink(),VOYAGE.nom);return}
  if(a==="convertir"||a==="deconvertir"){cnvClic(a);return}
  if((CO||CV.deux)&&(a==="copie"||a==="origine"))return;
  if(a==="copie"){const r=await cvFais(x=>x?{erreur:"deja",la:x}:cvNeuf(CV0,CVCTX,now(),cvRev()),"C'est fait : les textes sont modifiables");if(r&&r.erreur)toast(r.erreur==="deja"?"Déjà copié depuis un autre téléphone":r.dit||"Pas copié",6000);if(r&&r.la)cvRecoit(r.la);cvDessine(true);return}
  if(a==="origine"){if(!confirm(CV.illisible?"Remettre tous les textes livrés avec l'appli ? Le contenu illisible sera perdu, sans retour possible.":"Remettre tous les textes livrés avec l'appli ? Tu pourras l'annuler dans « Derniers changements »."))return;
    const r=await cvFais(x=>x&&x.format!==cvMax().format?{erreur:"neuve",dit:"mets d'abord l'appli à jour"}:x&&x.voy===CVCTX.id?cvOrigine(x,CV0,CVCTX,now(),cvRev()):cvNeuf(CV0,CVCTX,now(),cvRev()),"Contenu d'origine remis");if(r&&r.erreur)toast("Pas fait : "+r.dit,6000);cvDessine();return}
  if(a==="annule"){const r=await cvFais(x=>x?cvAnnule(x,d,CVCTX,now(),cvRev()):{erreur:"parti",dit:"le contenu n'est plus en base"},"Annulé : la version d'avant est remise");if(r&&r.erreur)toast("Pas annulé : "+r.dit,7000);cvDessine();return}
  if(a==="defait"){cvDefaire(d);return}
  if(a==="efface"){if(!confirm("Effacer la liste ? Ces changements ne pourront plus être annulés."))return;
    const r=await cvFais(x=>x?cvFini(Object.assign({},x,{histo:[],rev:x.rev}),CVCTX):{erreur:"parti",dit:"le contenu n'est plus en base"},"Liste effacée");if(r&&r.doc)ST.lot(CV.gestes.map(g=>["voyage",g.id,null]).concat(cvImagesPerdues(CV.docs,[]).map(id=>["voyage",id,null])));else if(r)toast("Pas effacée : "+r.dit,6000);cvDessine();return}
  if(a==="phorig"){cvPhotoRetire(d);toast("Photo d'origine remise",4000);return}
  if(!E||E.envoi)return;
  if(a==="sienne"){cvFin(E);return}
  if(a==="mienne"){cvSauve(E.conflit);return}
  if(a==="plus"){const max=E.genre==="photos"?12:E.ch==="sac"?80:40;if(E.v.length>=max){toast("Pas plus de "+max+" lignes");return}
    E.v.push(E.genre==="photos"?{n:++CVN,k:Object.keys(PH)[0]}:{n:++CVN,l:Object.fromEntries(E.cols.map(([k,,m])=>[k,Array.isArray(m)?m[0][0]:""]))})}
  else if(i<0)return;else if(a==="ote")E.v.splice(i,1);else if(a==="haut"&&i)[E.v[i-1],E.v[i]]=[E.v[i],E.v[i-1]];else if(a==="bas"&&i<E.v.length-1)[E.v[i+1],E.v[i]]=[E.v[i],E.v[i+1]];
  cvTouche();cvDessine();cvTouche()}
function cvSaisie(e){const E=CV.ed;if(!E||!e.target.closest("#cvF")||!e.target.name||e.target.name==="touche")return;const[n,k]=e.target.name.split("."),v=e.target.value;
  if(E.genre==="texte")E.v=v;else{const r=E.v.find(x=>String(x.n)===n);if(!r)return;if(E.genre==="photos")r.k=v;else r.l[k]=v}cvTouche()}
if(CVOK&&!VIS&&!CV.hors){
  const P=$("crewP");
  P.addEventListener("click",e=>{const b=e.target.closest("[data-cv]");if(!b)return;e.stopImmediatePropagation();e.preventDefault();if(ISSK)cvClic(b.dataset.cv,b.dataset.d)},true);
  P.addEventListener("submit",e=>{if(e.target.id!=="cvF")return;e.stopImmediatePropagation();e.preventDefault();cvSauve()},true);
  P.addEventListener("input",cvSaisie);P.addEventListener("change",cvSaisie);
  P.addEventListener("reset",e=>{if(e.target.id==="cvF")CV.ed=null},true); /* saisie abandonnée (✕, « retour ») */
  const cvTSkipper=tSkipper,cvOpenSkipper=openSkipper;
  // eslint-disable-next-line no-func-assign
  tSkipper=function(){return CV.vue?cvEcran():cvTSkipper()+cvBloc0()};
  // eslint-disable-next-line no-func-assign
  openSkipper=function(x){CV.vue=null;CV.ed=null;cvOpenSkipper(x)};
  /* « retour » d'Android : un cran dans cet écran avant de fermer le panneau */
  LAYERS.splice(LAYERS.indexOf(CREWCOUCHE),0, /* avant le panneau Équipage : par son nom, un compte depuis la fin se décale (#586) */[()=>on("crewP")&&CT==="skipper"&&ISSK&&!!CV.vue,()=>cvRecule()],
    [()=>on("crewP")&&CT==="skipper"&&ISSK&&!!CV.vue&&CV.vue!=="acc",()=>{}],[()=>on("crewP")&&CT==="skipper"&&ISSK&&!!CV.vue&&CV.vue.startsWith("c:"),()=>{}]);

  /* ---------- photo d'un lieu ---------- dans la fiche en cours de modification ; elle ne part qu'avec « Enregistrer » */
  const cvOpenEditor=openEditor;
  // eslint-disable-next-line no-func-assign
  openEditor=function(id,draft){if(!S.editing)CV.pre=null;cvOpenEditor(id,draft);const s=$("edF")&&$("edF").elements.ph;if(!s||!EDR||!cvActif())return;
    /* un spot neuf reçoit son identifiant dès la fiche, pour que la photo le suive (#689) */
    if(!EDR.id)EDR.id=EDR.o._id||"u"+rid(8);if(EDR.isNew)EDR.o._id=EDR.id;const lieu=EDR.id; /* _id suit le brouillon quand la fiche est redessinée */
    if(CV.pre&&CV.pre.id!==lieu)CV.pre=null;
    const p=CV.pre||CV.photos[lieu],k=cvPhCle(lieu),pose=()=>{let o=[...s.options].find(x=>x.value===k);if(!o){o=new Option("Photo de mon téléphone",k,true);s.add(o,1)}s.value=k};
    /* sans cette ligne, la liste retomberait sur « Aucune » et l'enregistrement effacerait la photo */
    if(p&&(CV.pre||EDR.o.ph===k))pose();
    const z=document.createElement("div");z.className="cvph";z.innerHTML='<button type="button" class="btn s sm" id="cvPhB">📷 Prendre une photo de mon téléphone</button><input type="file" accept="image/*" id="cvPhF" hidden><img id="cvPhI" alt="Aperçu de la photo choisie"'+(p?' src="'+p.img+'"':" hidden")+'><label>Légende<input id="cvPhM" maxlength="120" value="'+esc(p&&p.mot||"")+'"></label>';
    s.closest("label").after(z);const lab=z.querySelector("label"),maj=()=>{const oui=s.value===k;lab.hidden=!oui;$("cvPhI").hidden=!oui||!$("cvPhI").getAttribute("src")};maj();s.addEventListener("change",maj);
    $("cvPhB").onclick=()=>$("cvPhF").click();
    $("cvPhM").oninput=()=>{SALE=true;const c=CV.pre||CV.photos[lieu];if(c)CV.pre={id:lieu,img:c.img,mot:$("cvPhM").value.trim()}};
    $("cvPhF").onchange=async()=>{const f=$("cvPhF").files[0];if(!f)return;if(!CV.photos[lieu]&&Object.keys(CV.photos).length>=cvMax().lieux){toast("Pas plus de "+cvMax().lieux+" photos de téléphone : remets-en une d'origine d'abord",6000);return}
      const go=$("edF").querySelector(".acts .btn:not(.s)");go.disabled=true;toast("Préparation de la photo…",2500);
      try{const img=await shrink(f,1200,cvMax().image);if(!z.isConnected)return;CV.pre={id:lieu,img,mot:$("cvPhM").value.trim()};SALE=true;pose();$("cvPhI").src=img;maj();s.dispatchEvent(new Event("change",{bubbles:true}))}catch(err){console.warn(err);toast(PHERR,6000)}finally{go.disabled=false}}}}
