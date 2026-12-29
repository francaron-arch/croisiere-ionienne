//~ Retirer une photo d'un voyage passé (3.0, ticket 401) : le geste, « Annuler », les demandes chez le skipper, le suivi en direct.
//~ Sommaire : suivi en direct · pourquoi un voyage est refusé · retirer · annuler · écran du skipper · retour sur l'appli.
/* Toute personne du voyage fait disparaître une photo, tout de suite et pour tous, sans se justifier. Le skipper voit
   qui l'a demandé, puis « Effacer » (définitif) ou « Remettre ». Rien n'est mis en attente : sans réseau, rien ne part.
   Après une réponse perdue on relit la base avant de parler ; on ne dit jamais « rien n'a changé » sans le savoir.
   VYE.annuls : ce que je peux encore annuler, en mémoire seulement : [{v, id, mien, t, etat}]. */

/* ---------- suivi en direct ----------
   Il sert À LA PLACE de la lecture des photos (sinon on lirait tout deux fois) : la première réponse donne la liste,
   les suivantes font disparaître une photo retirée ailleurs, sans recharger. */
function vyLache(){const f=VYE.fin;VYE.fin=null;if(f)f()}
function vySuivie(B,tour){return Object.assign({},B,{s:null,photos(v,mien){return new Promise((oui,non)=>{
  if(tour!==VYE.tourV){non({code:"unavailable"});return}
  vyLache();let prem=true;const mi=setTimeout(()=>{if(prem){prem=false;vyLache();non({code:"unavailable"})}},12000),
    vif=()=>tour===VYE.tourV&&VYE.v&&VYE.v.id===v,
    /* jours et lieux peuvent arriver après les photos : ce que le suivi dit entre-temps attend ici, vyLit l'applique */
    S=this.s={liste:null,erreur:null,pose:false,fin:null};
  /* le suivi peut répondre avant de nous avoir rendu de quoi l'arrêter */
  let mort=false,stop=null;const fin=()=>{mort=true;clearTimeout(mi);if(stop)stop();if(prem){prem=false;non({code:"unavailable"})}}; /* arrêté avant de répondre : la lecture qui attend échoue, elle ne reste pas en suspens */
  VYE.fin=S.fin=fin;
  const rate=e=>{if(VYE.fin===fin)VYE.fin=null;if(prem){prem=false;non(e)}else if(!S.pose)S.erreur=e;else if(vif())vySuiviMort(e);fin()};
  stop=B.suivre(v,mien,{photos:L=>{if(mort)return;if(prem){prem=false;clearTimeout(mi);oui(L)}else if(!S.pose)S.liste=L;else if(vif())vyPhotosVives(L)},
    acces:a=>{if(!a&&!mort)rate({code:"permission-denied"})},erreur:e=>{if(!mort)rate(e)}});
  if(mort)stop()})}})}
/* une nouvelle liste est arrivée du serveur : l'écran la suit, sauf si rien de visible n'a bougé */
function vyAvecPhotos(a,L){const T=cleanVPhotos(L,a.fiche),n=Object.assign({},a,{photos:voyVisibles(T,a.mien)});if(a.mien)n.retirees=voyRetirees(T);return n}
function vyPhotosVives(L){const a=VYE.v,n=vyAvecPhotos(a,L);
  const cle=v=>JSON.stringify([v.photos,v.retirees]);if(cle(a)===cle(n))return;
  vyPose(n);vyCopieMaj(n)}
/* Poser une lecture plus récente du voyage ouvert : ce qui n'y est plus quitte la mémoire et l'écran, photo en grand
   comprise (sauf celle que je suis en train de retirer : vyRetire finit son geste). */
function vyPose(n){const a=VYE.v,z=VYE.photo;VYE.v=n;VYE.vEtat="ok";
  if(a&&a.id===n.id)for(const p of a.photos){const q=n.photos.find(x=>x.id===p.id);if(!q||q.src!==p.src)delete VYE.grandes[p.id];if(!q)vyCouvSans(n.id,p.id)}
  if(z&&!n.photos.some(p=>p.id===z.id)&&z.r!=="envoi"&&z.r!=="doute"){vyPhotoFerme();toast("Cette photo n'est plus visible.")}
  /* « 2 sur 3 » suit ; image changée : relue ; photo en cours de retrait : son écran ne bouge pas */
  else if(z&&n.photos.some(p=>p.id===z.id)){if(z.etat==="ok"&&!VYE.grandes[z.id])vyPhotoCharge();else if(z.etat!=="charge")vyPhotoDessine()}
  vyVoyDessine()}
/* redessiner sans déranger : seulement un écran qui montre des photos, jamais une saisie en cours */
function vyVoyDessine(){if(["voyage","jour","retraits","choix"].indexOf((vyHaut()||{}).vue)<0)return;
  const o=!!document.querySelector("#vyB .vysup[open]");vyDessine();const d=document.querySelector("#vyB .vysup");if(o&&d)d.open=true}
/* la couverture d'une carte de la liste ne montre pas une photo retirée */
function vyCouvSans(v,id){if(VYE.couvDe[v]!==id)return;VYE.couvManque=true;delete VYE.couv[v];delete VYE.couvDe[v];document.querySelectorAll('#vyB [data-couv="'+v+'"]').forEach(el=>{el.innerHTML=""})}
/* le suivi s'est arrêté : refus (accès retiré, voyage en cours de remplacement) ou panne, reprise au retour sur l'appli */
async function vySuiviMort(e){if(voyCode(e)!=="refus")return;const v=VYE.v,tour=VYE.tourV,s=await vyPourquoi(v.id,v.mien);
  if(tour===VYE.tourV)vySortRefus(s==="ferme"?"ferme":"refus")}

/* ---------- refusé : pourquoi ? ----------
   Rend « ferme » (l'accès est là, le skipper remplace le voyage), « effacer » (l'accès n'existe plus : la copie du
   téléphone, s'il y en a une, vient d'être effacée) ou « garder » (on ne sait pas). La décision est dans voyCopieSort. */
async function vyPourquoi(id,mien){const B=vyBase();if(!B)return"garder";const uid=B.moi().uid;let etat="",fiche="",acces=null;
  mien=mien||await vyCopieAMoi(uid,id); /* la copie sait si le voyage est à moi, même quand la fiche a disparu */
  try{const e=await voyAppel(B.etatFiche(id));etat=e.etat;fiche=e.fiche&&e.fiche.etat||""}catch(_){/* pas de réponse : etat reste vide */}
  if(etat==="refusee"&&!mien)try{acces=(await voyAppel(B.mesAcces())).indexOf(id)>=0}catch(_){/* on ne sait pas */}
  const s=voyCopieSort({mien:!!mien,etat,fiche,acces,meme:!!uid&&B.moi().uid===uid});
  if(s==="effacer")await vyCopieOte(uid,id);
  return s}

/* ---------- retirer ---------- */
/* les boutons sous la photo en grand ; z.r : "" | confirme | envoi | hs | doute | encore | quota | panne */
function vyRetireHtml(z,v){const b=(a,t,c)=>'<button class="btn '+(c||"s")+' sm" data-vy="'+a+'">'+t+'</button>',r=z.r||"";
  if(z.etat==="absente")return"";
  if(r==="confirme")return'<div class="vyrt" role="alertdialog" aria-label="Retirer cette photo ?"><p><b>Retirer cette photo ?</b> Elle disparaît tout de suite pour tout le monde.'+(v.mien?" Tu pourras la remettre ou l'effacer dans « Photos retirées ».":" Le skipper verra que la demande vient de toi.")+
    ' Les copies de sécurité la gardent encore au moins 31 jours.</p>'+b("ret-oui","Retirer pour tous","d")+b("ret-non","Garder la photo")+'</div>';
  if(r==="envoi")return'<div class="vyrt"><p role="status">⏳ Je la retire…</p></div>';
  const m={hs:"Il faut du réseau : rien n'est parti, la photo est toujours là.",doute:"On ne sait pas encore si c'est passé.",encore:"Pas encore : la photo est toujours visible.",quota:"La base a atteint sa limite pour aujourd'hui. Réessaie demain.",panne:"Ça n'a pas marché : la photo est toujours là."}[r];
  return'<div class="vyrt">'+(m?'<p role="alert">'+m+'</p>':"")+(r==="doute"?b("ret-ver","Vérifier"):b("ret",r?"Réessayer":"Retirer cette photo"))+'</div>'}
/* photo déjà refermée : un échec se dit quand même, sinon on la croirait retirée */
function vyRetireEtat(z,r){z.r=r;if(VYE.photo===z)vyPhotoDessine();else if(["doute","encore","quota","panne"].indexOf(r)>=0&&vyBase()&&vyBase().moi().uid===z.uid)toast(r==="doute"?"On ne sait pas encore si la photo est retirée : rouvre le voyage pour le voir.":"La photo n'a pas été retirée : elle est toujours visible. Réessaie.",7000)}
async function vyRetire(){const z=VYE.photo,v=VYE.v,B=vyBase();if(!z||!v||z.r==="envoi")return; /* double toucher : un seul envoi */
  if(!navigator.onLine||!B){vyRetireEtat(z,"hs");return}
  vyRetireEtat(z,"envoi");z.uid=B.moi().uid;const t=Date.now(); /* l'heure d'avant l'envoi : le délai affiché ne dépasse jamais celui du serveur */
  try{await B.cacher(v.id,z.id,v.mien)}
  catch(e){const i=voyIssue(e);if(i==="inconnu"||i==="refus")await vyRetireVerifie(z,v,i,t);else vyRetireEtat(z,i==="quota"?"quota":"panne");return}
  vyPartie(v,z,true,t)}
/* Réponse perdue ou refus : on relit la photo. Plus visible : c'est fait (par moi si la réponse s'est perdue, par
   quelqu'un d'autre si la base a refusé). Voyage devenu illisible : retour à la liste. */
async function vyRetireVerifie(z,v,i,t){const B=vyBase();let p;z.r="envoi";z.i=i;z.t=t;
  try{p=await voyAppel(B.photo(v.id,z.id));
    if(!p&&!v.mien&&(await voyAppel(B.etatFiche(v.id))).etat!=="lue"){const s=await vyPourquoi(v.id,false);if(VYE.v&&VYE.v.id===v.id)vySortRefus(s==="ferme"?"ferme":"refus");return}}
  catch(_){vyRetireEtat(z,"doute");return}
  if(p&&p.cachee!==true)vyRetireEtat(z,i==="refus"?"panne":"encore");else vyPartie(v,z,i==="inconnu",t)}
/* La photo est retirée : elle quitte l'écran, la mémoire, la couverture et la copie du téléphone. moi : je peux annuler. */
function vyPartie(v,z,moi,t){z.r="";const id=z.id,a=VYE.v,B=vyBase();vyCopieSans(z.uid,v.id,id);
  if(!B||B.moi().uid!==z.uid)return; /* compte changé entre-temps : rien de ce geste ne se montre à l'autre */
  if(moi)VYE.annuls=VYE.annuls.filter(x=>!(x.v===v.id&&x.id===id)).concat([{v:v.id,id,mien:v.mien,t,etat:""}]);
  if(VYE.photo===z)vyPhotoFerme();
  if(a&&a.id===v.id){const n=Object.assign({},a,{photos:a.photos.filter(p=>p.id!==id)});vyPose(n);vyCopieMaj(n)}
  else{delete VYE.grandes[id];vyCouvSans(v.id,id)}
  if(!moi)toast("Cette photo n'est plus visible : quelqu'un l'avait déjà retirée.",5000);
  vyAnnulDessine()}

/* ---------- annuler ---------- */
let VYAT=0;
/* une ligne en bas de l'écran, tant que le serveur accepte ; elle suit d'un écran à l'autre */
function vyAnnulDessine(){const el=$("vyA");if(!el)return;const n=Date.now();clearTimeout(VYAT);
  VYE.annuls=VYE.annuls.filter(x=>x.etat==="envoi"||x.fini||voyAnnulable(x.t,n));
  el.hidden=!VYE.annuls.length||!!VYE.photo;
  el.innerHTML=VYE.annuls.map((x,i)=>'<p role="status"><span>'+esc(x.etat==="envoi"?"⏳ Je la remets…":x.etat||"Photo retirée")+'</span>'+(x.fini||x.etat==="envoi"?"":'<button class="btn s sm" data-vy="annuler" data-id="'+i+'">Annuler</button>')+(x.fini?'<button class="btn s sm" data-vy="annul-ok" data-id="'+i+'">Fermer</button>':"")+'</p>').join("");
  if(VYE.annuls.length)VYAT=setTimeout(vyAnnulDessine,20000)}
async function vyAnnule(x){const B=vyBase();if(!x||!B||x.etat==="envoi"||x.fini)return;
  if(!navigator.onLine){x.etat="Il faut du réseau pour annuler.";vyAnnulDessine();return}
  const dit=(t,fini)=>{x.etat=t;x.fini=!!fini;vyAnnulDessine()},
    faite=()=>{VYE.annuls=VYE.annuls.filter(y=>y!==x);vyAnnulDessine();toast("La photo est revenue.");
      /* le suivi en direct la ramène ; sans suivi (réseau revenu entre-temps), on relit */
      if(VYE.v&&VYE.v.id===x.v&&!VYE.fin)vyRelit();
      if(!VYE.couvDe[x.v])VYE.couvManque=true;vyCouvReviens()};
  x.etat="envoi";vyAnnulDessine();
  try{await B.annulerCacher(x.v,x.id);faite()}
  catch(e){const i=voyIssue(e);
    try{const p=await voyAppel(B.photo(x.v,x.id));if(p&&p.cachee===false){faite();return}
      if(i==="inconnu"){dit("Pas encore remise. Réessaie.");return}
      if(i==="refus"){/* le voyage se lit-il ? oui : trop tard, ou le skipper a déjà décidé ; non : il est en cours de remplacement */
        const f=await voyAppel(B.etatFiche(x.v));
        dit(f.etat==="lue"?"Trop tard pour annuler : demande au skipper de la remettre.":(await vyPourquoi(x.v,x.mien))==="ferme"?"Le skipper remplace ce voyage : demande-lui de la remettre.":"Ce voyage ne s'ouvre plus avec ce compte.",true);return}}
    catch(_){dit("On ne sait pas encore si elle est revenue. Réessaie.");return}
    dit(i==="quota"?"Limite de la base atteinte pour aujourd'hui : demande au skipper.":"Ça n'a pas marché. Réessaie.")}}

/* ---------- chez le skipper : photos retirées ---------- */
const vyDemandes=v=>(v.retirees||[]).filter(p=>p.par).length+(v.ajCaches||[]).filter(a=>a.cachePar).length;
const vyDemTxt=n=>n+(n>1?" demandes de retrait":" demande de retrait");
/* le bouton dans la page du voyage */
function vyRetraitsBouton(v){const R=(v.retirees||[]).concat(v.ajCaches||[]),n=vyDemandes(v);return R.length?'<button class="btn '+(n?"skm":"s")+' vybc" data-vy="retraits">'+(n?"🙈 "+vyDemTxt(n):"🙈 Photos retirées ("+R.length+")")+'</button>':""}
function vyQuand(t){return t?new Date(t).toLocaleString("fr-FR",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"}):""}
function vyRetraitsHtml(){const v=VYE.v;if(!v||!v.mien||v.copie)return"";const R=v.retirees||[],D=VYE.dec||{},b=(a,t,c,id)=>'<button class="btn '+c+' sm" data-vy="'+a+'" data-id="'+esc(id)+'"'+(D.envoi?" disabled":"")+'>'+t+'</button>';
  let h='<h1>Photos retirées</h1><p class="hint2">Plus personne ne les voit, sauf toi ici. « Effacer » est définitif : ni un import, ni une sauvegarde ne la ramène dans l\'appli. « Remettre » efface aussi le nom et la date de la demande.</p>';
  if(D.msg)h+='<p class="alr" role="status">'+esc(D.msg)+'</p>';
  const AJ=v.ajCaches||[];
  if(!R.length&&!AJ.length)return h+'<div class="empty">Aucune photo retirée.</div>';
  return h+AJ.map(a=>'<div class="vyrr">'+(a.img?'<img src="'+esc(a.img)+'" alt="Ajout retiré">':"")+'<div><b>'+(a.cachePar?"Demandé par "+esc(VYE.auteurs&&VYE.auteurs[a.cachePar]||"une personne du voyage"):"Retiré par toi")+'</b><small>'+esc([vyQuand(a.cacheLe),voyJourNom(a.jour)+" du voyage","ajout de "+(a.nom||"quelqu'un")].filter(Boolean).join(" · "))+'</small>'+(a.texte?'<p>'+esc(a.texte)+'</p>':"")+b("dec-aj-eff","Effacer","s",a.id)+b("dec-aj-rem","Remettre","s",a.id)+'</div></div>').join("")+R.map(p=>{const qui=p.par?"Demandé par "+(VYE.auteurs&&VYE.auteurs[p.par]||"une personne du voyage"):"Retirée par toi";
    return'<div class="vyrr"><img src="'+esc(p.img)+'" alt="'+esc(p.legende||"Photo retirée")+'"><div><b>'+esc(qui)+'</b><small>'+esc([vyQuand(p.le),voyJourNom(p.jour)+" du voyage"].filter(Boolean).join(" · "))+'</small>'+
      (D.id===p.id&&D.envoi?'<p role="status">⏳ Un instant…</p>':D.id===p.id&&D.conf?'<p>Effacer pour de bon ? Les copies de sécurité la gardent encore au moins 31 jours.</p>'+b("dec-oui","Oui, effacer","d",p.id)+b("dec-non","Non","s",p.id):b("dec-eff","Effacer","s",p.id)+b("dec-rem","Remettre","s",p.id))+'</div></div>'}).join("")}
async function vyRetraits(){const v=VYE.v;if(!v||!v.mien)return;VYE.dec=null;VYE.auteurs=null;vyVa({vue:"retraits"});
  /* qui : les adresses laissées par les personnes, lues par le seul propriétaire ; absentes après une restauration */
  try{const A=await voyAppel(vyBase().dossier(v.id,"auteurs")),o={};for(const x of A)if(typeof x.a==="string"&&x.a.length<255)o[x.id]=x.a;VYE.auteurs=o}catch(_){return}
  if((vyHaut()||{}).vue==="retraits")vyDessine()}
async function vyDecide(id,geste){const v=VYE.v,B=vyBase(),p=v&&(v.retirees||[]).find(x=>x.id===id),dessine=()=>{if((vyHaut()||{}).vue==="retraits")vyDessine()};
  if(!p||!B||(VYE.dec&&VYE.dec.envoi))return;
  if(!navigator.onLine){VYE.dec={msg:"Il faut du réseau : rien n'est fait."};dessine();return}
  const D=VYE.dec={id,envoi:true};dessine();
  try{await B.decider(v.id,id,{par:p.par||"",le:p.le||0},geste);D.msg=geste==="effacer"?"Photo effacée.":"Photo remise.";
    /* le suivi en direct le dira aussi ; ici tout de suite, même s'il est coupé */
    const a=VYE.v;if(a&&a.id===v.id){const n=Object.assign({},a,{retirees:a.retirees.filter(x=>x.id!==id)});
      if(geste==="remettre"&&!a.photos.some(x=>x.id===id)){const q=Object.assign({},p,{cachee:false});delete q.par;delete q.le;n.photos=voyTri(a.photos.concat([q]))}
      VYE.v=n;vyCopieMaj(n)}
    VYE.annuls=VYE.annuls.filter(x=>!(x.v===v.id&&x.id===id));VYE.relire=true}
  catch(e){const i=voyIssue(e);D.msg=i==="change"?"La demande a changé entre-temps : rien n'est fait, voici où elle en est.":i==="inconnu"?"On ne sait pas encore si c'est passé : la liste vient d'être relue.":i==="quota"?"La base a atteint sa limite pour aujourd'hui. Réessaie demain.":"Ça n'a pas marché : la liste vient d'être relue.";if(!await vyRelit()&&i!=="quota")D.msg="On ne sait pas encore si c'est passé : la liste ne se relit pas, il faut du réseau."}
  D.envoi=false;D.id="";dessine();vyAnnulDessine()}

/* un ajout retiré : « Effacer » est définitif, « Remettre » le montre de nouveau */
async function vyDecideAjout(id,geste){const v=VYE.v,B=vyBase(),a=v&&(v.ajCaches||[]).find(x=>x.id===id);if(!a||!B||(VYE.dec&&VYE.dec.envoi))return;
  if(geste==="effacer"&&!confirm("Effacer cet ajout pour de bon ?"))return;
  if(!navigator.onLine){VYE.dec={msg:"Il faut du réseau : rien n'est fait."};vyDessine();return}
  const D=VYE.dec={envoi:true};
  try{await B.decider(v.id,id,{par:a.cachePar||"",le:a.cacheLe||0},geste,"ajouts");D.msg=geste==="effacer"?"Ajout effacé.":"Ajout remis."}
  catch(e){D.msg=voyIssue(e)==="change"?"La demande a changé entre-temps : voici où elle en est.":"Ça n'a pas marché : la liste vient d'être relue."}
  D.envoi=false;await vyRelit();if((vyHaut()||{}).vue==="retraits")vyDessine()}

/* ---------- relire, revenir sur l'appli ---------- */
/* le voyage ouvert, relu sur le serveur sans quitter l'écran (suivi en direct relancé) */
async function vyRelit(){const v=VYE.v;return!!v&&await vyLit(v.id,VYE.tourV,v.copie?v:null,true)}
/* De retour sur l'appli ou sur le réseau : le suivi mort est relancé ; vivant, la fiche est vérifiée, une fois par
   minute au plus (un voyage remplacé ou un accès retiré pendant qu'on n'était pas là). */
async function vyReveil(){const v=VYE.v,B=vyBase();if(document.hidden||!navigator.onLine)return;
  /* sur la liste : elle est relue (couverture retirée ailleurs, accès retiré), une fois par minute au plus */
  if(!v){if(["liste","cartes","annees"].indexOf((vyHaut()||{}).vue)>=0&&VYE.etat==="ok"&&Date.now()-(VYE.vuL||0)>=60000)vyCharge(true);return}
  if(VYE.eff)return; /* effacement en cours : rien à relire */
  if(v.copie||!VYE.fin){vyRelit();return}
  const t=Date.now();if(t-(VYE.vuA||0)<60000)return;VYE.vuA=t;
  try{const e=await voyAppel(B.etatFiche(v.id));if(!VYE.v||VYE.v.id!==v.id)return;
    /* même voyage, mais remplacé pendant qu'on n'était pas là : jours et textes ont changé aussi */
    if(e.etat==="lue"){if(e.fiche.maj!==v.fiche.maj)vyRelit();return}
    const s=await vyPourquoi(v.id,v.mien);if(VYE.v&&VYE.v.id===v.id&&s!=="garder")vySortRefus(s==="ferme"?"ferme":"refus")}catch(_){/* pas de réponse : rien ne change */}}

/* ---------- gestes ---------- rend vrai si le bouton est à ce fichier */
function vyClicRetrait(a,t){const id=t.dataset.id,z=VYE.photo;
  if(a==="ret"){if(z&&z.r!=="envoi")vyRetireEtat(z,navigator.onLine?"confirme":"hs")}
  else if(a==="ret-oui")vyRetire();
  else if(a==="ret-non"){if(z)vyRetireEtat(z,"")}
  else if(a==="ret-ver"){if(z&&VYE.v){const i=z.i,h=z.t;vyRetireEtat(z,"envoi");vyRetireVerifie(z,VYE.v,i,h)}}
  else if(a==="annuler")vyAnnule(VYE.annuls[+id]);
  else if(a==="annul-ok"){VYE.annuls.splice(+id,1);vyAnnulDessine()}
  else if(a==="retraits")vyRetraits();
  else if(a==="dec-aj-eff")vyDecideAjout(id,"effacer");
  else if(a==="dec-aj-rem")vyDecideAjout(id,"remettre");
  else if(a==="dec-eff"){VYE.dec={id,conf:true};vyDessine()}
  else if(a==="dec-non"){VYE.dec=null;vyDessine()}
  else if(a==="dec-oui")vyDecide(id,"effacer");
  else if(a==="dec-rem")vyDecide(id,"remettre");
  else return false;
  return true}
