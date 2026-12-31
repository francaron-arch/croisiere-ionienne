//~ Choisir les photos d'un voyage passé (3.0, ticket 404) : jour par jour et lieu par lieu, chez le skipper seul.
//~ Sommaire : écran · panneau d'une photo · plusieurs à la fois · gestes (montrer, couverture, photo du jour, ranger, retirer) · ajouter.
/* Une photo « Toi seul » est illisible des autres côté serveur (ouverte: false), pas seulement cachée à l'écran. On en
   montre une, ou plusieurs cochées (#504) : toujours après une confirmation qui dit combien.
   VYE.ch : {d: jour demandé ou "", sel, conf, coche: [id] | null (null : une par une), lotM: les photos de la confirmation, part: envoi en cours, fait: message gardé en bas, propose: {id: {vis, pourquoi}} | null, msg, envoi, lot: [fichiers]} */
function vyChOuvre(d){const v=VYE.v;if(!v||!v.mien||v.copie)return;VYE.ch={d:d||"",sel:"",conf:"",coche:null,lotM:null,part:false,fait:"",propose:null,msg:"",lot:null,envoi:""};vyVa({vue:"choix"});vyChPropose()}
/* pourquoi la photo a été proposée « pour toi seul » : lu à part, réservé au propriétaire */
async function vyChPropose(){const C=VYE.ch,v=VYE.v;try{const L=await voyAppel(vyBase().dossier(v.id,"prive")),x=L.find(d=>d.id==="photos");if(C&&VYE.ch===C){C.propose=x&&x.propose||{};vyChDessine()}}catch(_){/* reste inconnu : « Montrer » attend, et redemande */}}
function vyChDessine(){if((vyHaut()||{}).vue==="choix")vyDessine()}

/* ---------- écran ---------- */
/* les endroits d'un jour et leurs photos : chaque étape, puis « le jour entier » (ce qui n'est rangé nulle part) */
function vyChBlocs(d){const v=VYE.v,J=voyJournee(v.jours[d],voyPhotosDuJour(v.photos,d),v.lieux);
  return J.etapes.map(x=>({id:x.e.id,nom:x.nom,photos:x.photos})).concat([{id:"",nom:J.etapes.length?"Le jour, sans lieu":"Ce jour",photos:J.reste}])}
function vyChoixHtml(){const v=VYE.v,C=VYE.ch;if(!v||!C||!v.mien||v.copie)return"";const T=v.photos.concat(v.retirees||[]),vus=voyCouvVues(v.fiche.vedettes,v.photos);
  let h='<h1>Choisir les photos</h1><p class="vytxt">« Montrée » : vue des personnes désignées. « Toi seul » : personne d\'autre ne peut la lire.</p>'+
    '<p class="vyres">'+v.photos.filter(p=>p.ouverte).length+' montrées sur '+v.photos.length+' · '+vus.length+' en couverture · '+T.length+' sur '+voyMax().photos+' au plus, '+vyMo(T.reduce((n,p)=>n+(p.po||0),0))+'</p>';
  if(C.msg&&!C.coche)h+='<p class="alr" role="status">'+esc(C.msg)+'</p>';
  if(C.envoi)h+='<p class="vyenc" role="status">⏳ '+esc(C.envoi)+'</p>';
  if(!C.coche&&!C.fait)h+=vyDefaireHtml("ch-defaire");
  const M=C.coche;if(!M&&v.photos.some(p=>!p.ouverte))h+='<button class="btn s sm vymbtn" data-vy="ch-multi">Montrer plusieurs photos</button>';
  if(M)h+='<p class="vytxt">Touche les photos à montrer.</p>';
  for(const d of voyDates(v.fiche.debut,v.fiche.fin).filter(x=>!C.d||x===C.d)){
    h+='<h3>'+esc(voyJourNom(d))+'</h3>';
    if(M){const L=vyChDuJour(d),tout=L.length&&L.every(p=>M.indexOf(p.id)>=0);
      if(L.length)h+='<button class="btn s sm vymbtn" data-vy="ch-tout" data-d="'+esc(d)+'" aria-pressed="'+!!tout+'">'+(tout?"Décocher le jour":"Tout le jour ("+L.length+")")+'</button>'}
    const blocs=vyChBlocs(d);
    for(const b of blocs){
      /* sans étape à l'écran (aucune, ou que des points de trajet), « Ce jour » reste : c'est là qu'on ajoute */
      if(!b.id&&!b.photos.length&&blocs.length>1)continue;
      if(M&&!b.photos.length)continue;
      const cle=d+"/"+b.id;
      h+='<section class="vyet"><h4>'+esc(b.nom)+'</h4>'+(b.photos.length?'<div class="cngrille vygr3">'+b.photos.map(p=>{const couv=vus.indexOf(p.id)>=0,j=v.jours[d]&&v.jours[d].vedette===p.id;
          const k=M?M.indexOf(p.id)>=0:C.sel===p.id;
          return'<button class="vyph'+(k?" sel":"")+'" data-vy="'+(M?"ch-coche":"ch-sel")+'" data-id="'+esc(p.id)+'" aria-pressed="'+k+'"'+(M&&p.ouverte?" disabled":"")+'  aria-label="Photo '+esc(p.legende||"")+', '+(p.ouverte?"montrée":"toi seul")+'"><img src="'+esc(p.img)+'" alt="" loading="lazy">'+(M&&k?'<b class="vyok" aria-hidden="true">✓</b>':"")+'<small>'+(p.ouverte?"Montrée":M&&C.propose&&C.propose[p.id]&&C.propose[p.id].vis==="moi"?"🔒 Réservée":"🔒 Toi seul")+(couv?" · ★":"")+(j?" · jour":"")+'</small></button>'}).join("")+'</div>':'<p class="hint2">Aucune photo ici.</p>')+
        (M?"":(b.photos.some(p=>p.id===C.sel)?vyChPanneau(d):"")+vyChAjoutHtml(d,b,cle))+'</section>'}}
  /* la barre du bas porte les messages : en haut de page, on ne les verrait pas */
  return M?h+vyChBarre():C.fait?h+'<div class="vymulti"><p role="status">'+esc(C.fait)+'</p>'+vyDefaireHtml("ch-defaire")+'<button class="btn s sm" data-vy="ch-mok">Fermer</button></div>':h}

/* ---------- plusieurs à la fois (#504) ----------
   Seules les photos « Toi seul » se cochent. La barre reste en bas de l'écran pendant qu'on fait défiler. */
const vyChMax=300; /* un envoi de la base prend 400 écritures au plus */
const vyChDuJour=d=>vyChBlocs(d).flatMap(b=>b.photos).filter(p=>!p.ouverte);
/* celles cochées qui sont encore à montrer, et parmi elles les « proposées pour toi seul » */
function vyChCochees(){const C=VYE.ch,L=VYE.v.photos.filter(p=>!p.ouverte&&C.coche.indexOf(p.id)>=0).map(p=>p.id);
  return{L,moi:L.filter(id=>C.propose&&C.propose[id]&&C.propose[id].vis==="moi")}}
function vyChBarre(){const C=VYE.ch,ph=x=>x+(x>1?" photos":" photo"),msg=C.msg?'<p class="alr" role="status">'+esc(C.msg)+'</p>':"";
  if(C.part)return'<div class="vymulti"><p class="vyenc" role="status">⏳ J\'enregistre…</p></div>';
  if(C.conf==="multi"){const{L,moi}=C.lotM,n=L.length,k=moi.length;
    return'<div class="vymulti" role="alertdialog" aria-label="Montrer ces photos ?">'+msg+'<p><b>Montrer '+ph(n)+' ?</b> Les personnes désignées les verront.'+
    (k?' Dont '+k+(k>1?' proposées':' proposée')+' pour toi seul.':"")+'</p><button class="btn skm sm" data-vy="ch-moui">'+(n>1?"Oui, montrer les "+n:"Oui, la montrer")+'</button>'+
    (k&&n>k?'<button class="btn s sm" data-vy="ch-msans">'+(n-k>1?"Seulement les "+(n-k)+" autres":"Seulement l\'autre")+'</button>':"")+'<button class="btn s sm" data-vy="ch-non">Non</button></div>'}
  const n=vyChCochees().L.length;
  return'<div class="vymulti">'+msg+'<button class="btn skm sm" data-vy="ch-mmontre"'+(n?"":" disabled")+'>Montrer '+ph(n)+'</button><button class="btn s sm" data-vy="ch-mfin">Terminer</button></div>'}
function vyChPanneau(d){const v=VYE.v,C=VYE.ch,p=v.photos.find(x=>x.id===C.sel);if(!p)return"";const dis=VYEC.occupe?" disabled":"",b=(a,t,c)=>'<button class="btn '+(c||"s")+' sm" data-vy="'+a+'" data-id="'+esc(p.id)+'"'+dis+'>'+t+'</button>',
    moi=C.propose&&C.propose[p.id]&&C.propose[p.id].vis==="moi"?C.propose[p.id]:null,couv=voyCouvVues(v.fiche.vedettes,v.photos).indexOf(p.id)>=0;
  let h='<div class="vypan"><img src="'+esc(VYE.grandes[p.id]||p.img)+'" data-grande="'+esc(p.id)+'" alt="'+esc(p.legende||"Photo choisie")+'">';
  if(moi&&!p.ouverte)h+='<p class="alr">Proposée pour toi seul'+(moi.pourquoi?' : '+esc(moi.pourquoi):"")+'.</p>';
  if(C.conf===p.id)h+='<div class="vyrt" role="alertdialog" aria-label="Montrer cette photo ?"><p><b>Montrer cette photo ?</b> Les personnes désignées la verront.</p>'+b("ch-oui","Oui, la montrer","skm")+b("ch-non","Non")+'</div>';
  else h+=b("ch-montre",p.ouverte?"Ne plus la montrer":"Montrer",p.ouverte?"s":"skm")+b("ch-couv",couv?"Retirer de la couverture":"Mettre en couverture")+(p.ouverte?b("ch-jour","Photo du jour"):"")+b("ch-retire","Retirer la photo","d");
  h+='<label class="vysel">Ranger dans <select data-ch="range" data-id="'+esc(p.id)+'"'+dis+'>'+voyRangements(v.jours[d],v.lieux,voyPhotosDuJour(v.photos,d)).map(r=>'<option value="'+esc(r.id)+'"'+((p.etape||"")===r.id?" selected":"")+'>'+esc(r.nom)+'</option>').join("")+'</select></label>';
  return h+'</div>'}
function vyChAjoutHtml(d,b,cle){const C=VYE.ch;
  if(C.lot&&C.lot.cle===cle)return'<div class="vyrt" role="alertdialog" aria-label="Ajouter ces photos"><p><b>'+C.lot.f.length+(C.lot.f.length>1?" photos":" photo")+'</b> à ajouter. Leur position et leur date sont retirées.</p><button class="btn skm sm" data-vy="ch-ajm">Ajouter et montrer</button> <button class="btn s sm" data-vy="ch-ajs">Ajouter pour moi seul</button> <button class="btn s sm" data-vy="ch-ajn">Annuler</button></div>';
  return'<label class="btn s sm vylab">Ajouter une photo<input type="file" class="vyfile" accept="image/*" multiple data-ch="fichiers" data-id="'+esc(cle)+'" aria-label="Ajouter des photos : '+esc(b.nom)+'"></label>'}

/* ---------- gestes ---------- */
async function vyChFais(fait,ph){const C=VYE.ch;if(!C)return;C.msg="";const c=await vyEcrit(fait,false,ph);if(VYE.ch===C){C.msg=c?vyEcMsg(c):"";if(c==="change"||c==="inconnu")await vyRelit();vyChDessine()}}
/* montrer ou refermer ; refermer retire des couvertures */
function vyChMontre(id,oui){return vyChFais(f=>{const p=f.photos.find(x=>x.id===id);if(!p)return{erreur:"Cette photo n'est plus là."};
  const av={ouverte:p.ouverte},E=[["photos",id,{ouverte:oui},"maj"]],ved=f.fiche.vedettes||[],r={E,libelle:oui?"photo montrée":"photo refermée",attendus:[["photos",id,{ouverte:p.ouverte,cachee:false}]]};
  const otee=!oui&&ved.indexOf(id)>=0;if(otee)E.push(["fiche","",{vedettes:ved.filter(x=>x!==id),choisi:true},"maj"]);
  r.annul=g=>{const E2=[["photos",id,av,"maj"]];if(otee)E2.push(["fiche","",{vedettes:ved,choisi:true},"maj"]);return{E:E2,libelle:r.libelle,attendus:[["photos",id,{ouverte:oui,cachee:false}]]}};
  return r},id)}
/* plusieurs d'un coup : tout ou rien (une photo changée depuis la confirmation arrête tout), et un seul « Annuler » */
async function vyChMontrePlusieurs(F){const C=VYE.ch;if(!C||!F.length||C.part)return;const libelle=F.length+(F.length>1?" photos montrées":" photo montrée");
  C.part=true;C.msg="";vyChDessine();
  await vyChFais(f=>{if(F.some(id=>{const p=f.photos.find(x=>x.id===id);return!p||p.cachee||p.ouverte}))return{erreur:"change"};
    return{E:F.map(id=>["photos",id,{ouverte:true},"maj"]),libelle,attendus:F.map(id=>["photos",id,{ouverte:false,cachee:false}]),
      /* annuler referme celles encore ouvertes, même retirées entre-temps (sinon « remettre » les rouvrirait), et ôte leurs couvertures */
      annul:g=>{const R=g.photos.concat(g.retirees||[]).filter(p=>p.ouverte&&F.indexOf(p.id)>=0).map(p=>p.id),ved=g.fiche.vedettes||[],reste=ved.filter(x=>F.indexOf(x)<0),
          E=R.map(id=>["photos",id,{ouverte:false},"maj"]);
        if(reste.length!==ved.length)E.push(["fiche","",{vedettes:reste,choisi:true},"maj"]);return{E,libelle,attendus:R.map(id=>["photos",id,{ouverte:true}])}}}});
  C.part=false;if(VYE.ch!==C)return;
  if(!C.msg){C.coche=null;C.fait=libelle+"."}else{const L=vyChCochees().L;C.coche=L}
  vyChDessine()}
function vyChCouv(id){return vyChFais(f=>{const r=voyCouvBascule(f.fiche.vedettes,f.photos,id);if(r.erreur)return r;const av=f.fiche.vedettes||[];
  return{E:[["fiche","",{vedettes:r.vedettes,choisi:true},"maj"]],libelle:"couverture",attendus:[],
    annul:g=>JSON.stringify(g.fiche.vedettes||[])!==JSON.stringify(r.vedettes)?{erreur:"change"}:{E:[["fiche","",{vedettes:av,choisi:true},"maj"]],libelle:"couverture",attendus:[]}}},"")}
function vyChJour(id){return vyChFais(f=>{const p=f.photos.find(x=>x.id===id);if(!p||!p.ouverte)return{erreur:"La photo du jour doit être montrée."};
  const d=p.jour,j=f.jours[d],av=j&&j.vedette||null,m=j?[["jours",d,{vedette:id,vch:true},"maj"]]:[["jours",d,{vedette:id,vch:true}]];
  return{E:m,libelle:"photo du jour",attendus:[["jours",d,j?{rev:j.rev||null}:null]],annul:g=>({E:[["jours",d,{vedette:av},"maj"]],libelle:"photo du jour",attendus:[["jours",d,{vedette:id}]]})}},id)}
/* ranger ailleurs : une étape du jour, ou le jour entier */
function vyChRange(id,etape){return vyChFais(f=>{const p=f.photos.find(x=>x.id===id);if(!p)return{erreur:"Cette photo n'est plus là."};
  const e=etape?(f.jours[p.jour]&&f.jours[p.jour].etapes||[]).find(x=>x.id===etape):null;if(etape&&!e)return{erreur:"change"};
  const av={etape:p.etape||null,lieu:p.lieu||null,place:p.place||null},neuf={etape:e?e.id:null,lieu:e&&e.lieu||null,place:true};
  const j=f.jours[p.jour];
  return{E:[["photos",id,neuf,"maj"]],libelle:"photo rangée ailleurs",attendus:[["photos",id,{etape:av.etape,lieu:av.lieu}]].concat(e?[["jours",p.jour,{rev:j.rev||null}]]:[]),
    annul:g=>({E:[["photos",id,av,"maj"]],libelle:"photo rangée ailleurs",attendus:[["photos",id,{etape:neuf.etape,lieu:neuf.lieu}]]})}},id)}
async function vyChRetire(id){const C=VYE.ch,v=VYE.v;if(!C||!v||!confirm("Retirer cette photo ? Elle disparaît pour tout le monde ; tu pourras la remettre dans « Photos retirées »."))return;
  if(!navigator.onLine){C.msg=vyEcMsg("hs");vyChDessine();return}
  try{await vyBase().cacher(v.id,id,true);C.msg="Photo retirée.";C.sel="";
    VYE.defaire=VYE.defaire.filter(x=>x.v===v.id).concat([{v:v.id,libelle:"photo retirée",fait:()=>({E:[["photos",id,{cachee:false,cacheePar:null,cacheeAt:null},"maj"]],libelle:"photo retirée",attendus:[["photos",id,{cachee:true}]]})}])}catch(e){C.msg=vyEcMsg(vyEcCode(e))}
  await vyRelit();if(VYE.ch===C)vyChDessine()}

/* ---------- ajouter depuis le téléphone ----------
   Chez le skipper, la photo va avec celles du voyage, marquée « ajoutee » (une relance d'import ne la retire pas).
   Refaite par le téléphone comme à l'import : ni position, ni date. */
function vyChFichiers(input){const C=VYE.ch,f=[...input.files||[]];input.value="";if(!C||!f.length||C.envoi)return;
  const T=VYE.v.photos.length+(VYE.v.retirees||[]).length;
  if(T+f.length>voyMax().photos){C.msg="Plafond du voyage : "+voyMax().photos+" photos, "+T+" sont déjà là.";vyChDessine();return}
  C.lot={cle:input.dataset.id,f};C.msg="";vyChDessine()}
async function vyChAjoute(montre){const C=VYE.ch,v=VYE.v,B=vyBase();if(!C||!C.lot||C.envoi)return;
  if(!navigator.onLine){C.msg=vyEcMsg("hs");vyChDessine();return}
  const{cle,f}=C.lot,[d,etape]=cle.split("/"),e=etape&&(v.jours[d]&&v.jours[d].etapes||[]).find(x=>x.id===etape);
  C.lot=null;C.stop=false;let ok=0,rate=0,deja=0,arret="";
  for(let i=0;i<f.length&&!C.stop;i++){C.envoi="Photo "+(i+1)+" sur "+f.length;vyChDessine();
    let img;try{img=await vyEncoder(await vyOctets(f[i]))}catch(_){rate++;continue}
    /* l'identifiant vient de l'image : une réponse perdue puis un second essai ne la mettent pas deux fois */
    const emp=(await vyHex(await vyOctets(new Blob([img.grande])))).slice(0,32),id="a"+emp.slice(0,24);
    if(v.photos.concat(v.retirees||[]).some(p=>p.id===id)){deja++;continue}
    const 
      doc={jour:d,ordre:9999,img:img.vignette,l:img.l,h:img.h,po:img.grande.length+img.vignette.length,src:emp,ouverte:montre,cachee:false,ajoutee:true};
    if(e){doc.etape=e.id;if(e.lieu)doc.lieu=e.lieu}
    try{await B.lot(v.id,[["retraits",id,null],["photos",id,doc],["grandes",id,{img:img.grande}]]);ok++}catch(x){arret=vyEcCode(x);break}}
  C.envoi="";C.msg=(ok?ok+(ok>1?" photos ajoutées":" photo ajoutée")+(montre?", montrées.":", pour toi seul."):"")+(rate?" "+rate+" illisible"+(rate>1?"s":"")+".":"")+(deja?" "+deja+" déjà dans le voyage.":"")+(arret?" "+vyEcMsg(arret):"");
  /* la fiche change d'heure : les copies gardées des autres se mettent à jour */
  if(ok){try{const f=await B.fiche(v.id);await B.majFiche(v.id,{maj:voyMaj(f&&f.maj,Date.now())})}catch(_){C.msg+=" Les copies gardées se mettront à jour plus tard."}await vyRelit()}
  if(VYE.ch===C)vyChDessine()}

function vyClicChoix(a,t){const id=t.dataset.id,C=VYE.ch;
  if(a==="choix")vyChOuvre(t.dataset.d||"");
  else if(!C)return false;
  else if(a==="ch-multi"){C.fait="";C.coche=[];C.sel="";C.conf="";C.lot=null;C.msg="";vyChDessine()}
  else if(a==="ch-mok"){C.fait="";vyChDessine()}
  else if(C.part)return true;
  else if(a==="ch-mfin"){C.coche=null;C.conf="";vyChDessine()}
  else if(a==="ch-coche"||a==="ch-tout"){if(!C.coche)return true;const L=a==="ch-coche"?[id]:vyChDuJour(t.dataset.d).map(p=>p.id),ote=L.every(x=>C.coche.indexOf(x)>=0),reste=C.coche.filter(x=>L.indexOf(x)<0);
    C.conf="";C.msg="";if(ote)C.coche=reste;else if(reste.length+L.length>vyChMax)C.msg=vyChMax+" photos au plus à la fois"+(reste.length?" : montre celles-ci d'abord.":" : coche-les une par une.");else C.coche=reste.concat(L);
    vyChDessine()}
  else if(a==="ch-mmontre"){if(!C.coche||!vyChCochees().L.length)return true;
    /* sans savoir lesquelles sont réservées, on n'ouvre rien */
    if(!C.propose){C.msg="Un instant : je lis ce qui est réservé.";vyChDessine();vyChPropose()}else{C.lotM=vyChCochees();C.conf="multi";C.msg="";vyChDessine()}}
  else if(a==="ch-moui"||a==="ch-msans"){if(!C.coche||C.conf!=="multi")return true;const{L,moi}=C.lotM;C.conf="";vyChMontrePlusieurs(a==="ch-moui"?L:L.filter(x=>moi.indexOf(x)<0))}
  else if(a==="ch-sel"){C.sel=C.sel===id?"":id;C.conf="";vyChDessine();if(C.sel&&!VYE.grandes[C.sel])vyGrandeDe(C.sel,VYE.tourV)}
  else if(a==="ch-montre"){const p=VYE.v.photos.find(x=>x.id===id);if(!p)return true;
    if(!p.ouverte&&C.propose&&C.propose[id]&&C.propose[id].vis==="moi"){C.conf=id;vyChDessine()}else if(!p.ouverte&&!C.propose){C.msg="Un instant : je lis ce qui est réservé.";vyChDessine();vyChPropose()}else vyChMontre(id,!p.ouverte)}
  else if(a==="ch-oui"){C.conf="";vyChMontre(id,true)}
  else if(a==="ch-non"){C.conf="";vyChDessine()}
  else if(a==="ch-couv")vyChCouv(id);
  else if(a==="ch-jour")vyChJour(id);
  else if(a==="ch-retire")vyChRetire(id);
  else if(a==="ch-ajm")vyChAjoute(true);
  else if(a==="ch-ajs")vyChAjoute(false);
  else if(a==="ch-ajn"){C.lot=null;vyChDessine()}
  else if(a==="ch-defaire")vyDefaire().then(c=>{if(VYE.ch===C){const m=c?vyEcMsg(c):"Annulé.";if(C.fait)C.fait=m;else C.msg=m;vyChDessine()}});
  else return false;
  return true}
