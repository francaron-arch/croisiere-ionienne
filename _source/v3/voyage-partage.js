//~ Partager un voyage passé (3.0, ticket 402) : désigner des personnes, « Par personne », lien direct, écran de refus, compte.
//~ Sommaire : état et gestes communs · déjà dans tes équipages (voyage passé, puis croisière à venir) · écran « Partager » ·
//~ par personne · envoyer le lien · ouvrir par un lien · compte.
/* Un voyage n'est lisible que des personnes désignées par leur adresse Google. « Partager » part du voyage, « Par
   personne » part de l'adresse : les deux lisent et écrivent les mêmes fiches (acces/). Chaque geste part seul, tout de
   suite ; raté, l'écran relit la base et montre ce qui est vrai. Sans réseau, rien n'est mis en attente.
   Le lien ne donne aucun droit : il dit quel voyage ouvrir, une fois connecté avec la bonne adresse. L'appli n'envoie
   rien elle-même, et le message ne contient ni titre, ni date, ni lieu.
   « Déjà dans tes équipages » : les personnes déjà désignées ailleurs ou inscrites à la croisière se cochent au lieu
   de se retaper ; les inscrits sont seulement lus.
   VYE.pa : {tous: [{id, v, a}] | null, etat, msg, saisie, doute, demande: {v, a} | {v, lot}, remis: {v, a}, occupe,
   membres: [{a, n}], choix: {adresse: vrai}, statutC} */

/* ---------- état et gestes communs ---------- */
/* Ce qui attend une réponse (rappel, correction, texte à copier) appartient à l'écran où on l'a demandé : en changer
   l'abandonne. Sinon l'accord donné sous le nom d'une personne servirait à une autre. */
function vyPaRange(){const P=VYE.pa;if(P)Object.assign(P,{demande:null,doute:"",remis:null,lien:"",msg:"",change:"",prenom:"",statut:""})}
const vyPaVue=()=>["partage","personnes","personne"].indexOf((vyHaut()||{}).vue)>=0;
/* la frappe en cours survit à un redessin (les inscrits arrivent après coup) : champ, texte et curseur sont repris */
function vyPaDessine(){if(!vyPaVue())return;const c=document.activeElement,id=c&&(c.id==="vyMel"||c.id==="vyPrenom")?c.id:"",v=id&&c.value,d=id&&c.selectionStart,a=id&&c.selectionEnd;
  vyDessine();const n=id&&$(id);if(!n)return;n.focus();
  /* un champ « email » ne dit pas où est le curseur : réécrire le texte le met à la fin */
  n.value="";n.value=v;if(typeof d==="number"&&n.type!=="email")n.setSelectionRange(d,a)}
/* les clés de mes autres croisières sur ce téléphone, du côté d'ici (#612) */
const vyPaCles=()=>[coPrincipal()].concat(coListe()).filter(x=>x&&x.k&&x.q!=="x").map(x=>(window.RECETTE?"rec_":"")+x.k);
/* les personnes d'un équipage à venir qui n'ont encore aucun accès passé, sans moi */
function vyPaAvenirSeuls(P){const B=vyBase();return voyConnus("",[],P.membres,{},[B&&B.compte?B.compte():""].concat((P.tous||[]).map(x=>x.a))).filter(x=>voyAdresse(x.a).a===x.a)}
async function vyPaCharge(){const P=VYE.pa,B=vyBase();if(!P)return;P.etat="charge";P.msg="";vyPaDessine();
  try{if(!B)throw voyErreur("reseau");P.tous=await voyAppel(B.tousAcces());
    /* les demandes reçues par le lien ; illisibles (règles pas encore publiées) : l'écran reste utilisable */
    if((vyHaut()||{}).vue==="partage"&&VYE.v)try{P.dem=porteFiches(await voyAppel(B.demandes(VYE.v.id)))}catch(_){P.dem=[]}
    P.etat="ok";
    /* les équipages à venir arrivent ensuite, sans retenir l'écran ; illisibles : la liste se passe d'eux */
    if(typeof ST==="object"&&ST&&ST.porte&&ST.porte.equipages)voyAppel(ST.porte.equipages(vyPaCles(),equipageCles,equipageGens)).then(m=>{P.membres=porteFiches(m);if(VYE.pa===P)vyPaDessine()},()=>{});if((vyHaut()||{}).vue==="partage"&&VYE.v&&P.tous.some(x=>x.v===VYE.v.id))vyPaQui(VYE.v.id,P.tous)}catch(e){P.etat=e&&e.code==="quota"?"quota":e&&e.code==="reseau"?"reseau":"panne"}
  if(VYE.pa===P)vyPaDessine()}
function vyPaOuvre(e){VYE.pa={tous:null,etat:"charge",msg:"",saisie:"",doute:"",demande:null,remis:null,occupe:false};vyVa(e);vyPaCharge()}
/* f : le geste, qui rend la nouvelle liste ; vrai : ce qu'on voulait est-il vrai dans une liste relue ? */
async function vyPaFais(f,vrai){const P=VYE.pa,B=vyBase(),h=vyHaut();if(!P||P.occupe||!P.tous)return false;
  if(!navigator.onLine||!B){P.msg="Il faut du réseau : rien n'est partagé ni retiré.";vyPaDessine();return false}
  P.occupe=true;P.msg="";vyPaDessine();let bon=true;
  try{P.tous=await f(B,P.tous)}
  catch(e){const i=voyIssue(e);let lu=false;try{P.tous=await B.tousAcces();lu=true}catch(_){/* relue plus tard */}
    bon=lu&&vrai(P.tous);
    if(!bon)P.msg=i==="adresse"?"Ce n'est pas une adresse e-mail (lettres sans accent, chiffres, un seul @).":i==="quota"?"La base a atteint sa limite pour aujourd'hui. Réessaie demain.":
      lu?"Ça n'a pas marché : la liste ci-dessous vient d'être relue, elle dit ce qui est vrai.":"On ne sait pas encore si c'est passé. Touche « Actualiser » une fois le réseau revenu.";
    /* on a changé d'écran : dit sans se coller sous le nom d'une autre personne */
    if(P.msg&&vyHaut()!==h){toast("Accès demandé juste avant : "+P.msg,7000);P.msg=""}}
  P.occupe=false;if(VYE.pa===P)vyPaDessine();return bon}
const vyPaDonne=(v,a,s,n)=>vyPaFais(async(B,L)=>{const id=await B.designer(v,a,s,n),R=L.some(x=>x.v===v&&x.a===a)?L:L.concat([{id,v,a,s,n}]);await vyPaQui(v,R);await vyPaSert(B,v,a);return R},L=>L.some(x=>x.v===v&&x.a===a));
/* accès donné : sa demande est servie. Ratée, elle reste affichée et « Accepter » la referme. */
async function vyPaSert(B,v,a){const P=VYE.pa,d=P&&(P.dem||[]).find(x=>x.a===a);if(!d||!VYE.v||VYE.v.id!==v)return;
  try{await B.refuser(v,d.id);P.dem=P.dem.filter(x=>x!==d);vyVeutNote(v,P.dem.length)}catch(_){/* rattrapée plus tard */}}
async function vyPaRefuse(v,d){const P=VYE.pa,B=vyBase();if(!P||P.occupe||!B)return;P.occupe=true;P.msg="";vyPaDessine();
  try{await B.refuser(v,d.id);P.dem=P.dem.filter(x=>x!==d);vyVeutNote(v,P.dem.length)}catch(_){P.msg="Il faut du réseau : la demande est toujours là."}
  P.occupe=false;if(VYE.pa===P)vyPaDessine()}
const vyVeutNote=(v,n)=>{if(!VYE.veut)return;if(n)VYE.veut[v]=n;else delete VYE.veut[v]};
const vyPaOte=x=>vyPaFais(async(B,L)=>{await B.retirerAcces(x.id);const R=L.filter(y=>y.id!==x.id);await vyPaQui(x.v,R);return R},L=>!L.some(y=>y.id===x.id));
/* changer de statut : en un seul envoi, la personne ne perd jamais son accès en route */
const vyPaStatut=(x,s)=>vyPaFais(async(B,L)=>{await B.changerStatut(x.id,s);const R=L.map(y=>y.id===x.id?Object.assign({},y,{s}):y);await vyPaQui(x.v,R);return R},L=>L.some(y=>y.id===x.id&&y.s===s));
/* la liste des prénoms suit ; ratée, l'accès reste bon et elle sera réécrite à la prochaine ouverture de « Partager » */
async function vyPaQui(v,L){try{await vyQuiEcrit(v,L)}catch(_){/* rattrapée plus tard */}VYE.plus=null}
/* Le choix à l'écran l'emporte, sur « Partager » comme sur une personne (#563). Sans choix, la personne garde le prénom
   et le statut qu'elle a ailleurs, sinon « Invité » (#483). */
function vyPaChoix(P,a){const x=(P.tous||[]).find(y=>y.a===a),h=(vyHaut()||{}).vue,ecran=h==="partage"||h==="personne";
  return{s:ecran&&P.statut||(h!=="partage"&&x?voyStatut(x.s):"invite"),n:ecran&&P.prenom||x&&x.n||(h==="personne"&&((P.membres||[]).find(m=>m.a===a&&m.n)||{}).n)||""}}
/* Donner un accès. Première personne d'un voyage : d'abord le rappel de prévenir celles qu'on voit sur les photos. */
async function vyPaVeut(v,a,prevenu,q){const P=VYE.pa;if(!P||P.occupe||!P.tous)return;P.msg="";
  q=q||vyPaChoix(P,a);if(!prevenu&&!P.tous.some(x=>x.v===v)){P.demande={v,a,q};vyPaDessine();return}
  P.demande=null;P.remis=null;if(await vyPaDonne(v,a,q.s,q.n)&&VYE.pa===P&&P.saisie.trim().toLowerCase()===a){P.saisie="";P.prenom="";P.statut="";vyPaDessine()}}
const vyPaRappel=P=>P.demande?'<div class="vyrt vyrap" role="alertdialog" aria-label="Avant de partager"><p><b>Avant de partager.</b> As-tu prévenu les personnes que l\'on voit sur les photos, enfants compris ? Chacune pourra faire retirer une photo d\'elle.</p><button class="btn skm sm" data-vy="pa-prev"'+(P.occupe?" disabled":"")+'>C\'est fait, donner l\'accès</button> <button class="btn s sm" data-vy="pa-plus">Pas encore</button></div>':"";
/* ---------- déjà dans tes équipages ---------- */
function vyPaConnus(P){const B=vyBase(),titres={};for(const v of VYE.liste||[])titres[v.id]=v.titre;
  return voyConnus(VYE.v.id,P.tous,P.membres,titres,[B&&B.compte?B.compte():""].concat((P.dem||[]).map(d=>d.a))).filter(x=>voyAdresse(x.a).a===x.a)}
const vyPaCoches=P=>vyPaConnus(P).filter(x=>(P.choix||{})[x.a]);
function vyPaConnusHtml(P){const L=vyPaConnus(P);if(!L.length)return"";const s=P.statutC||"invite",n=vyPaCoches(P).length;
  return'<h3>Déjà dans tes équipages</h3><ul class="vyacc vyco">'+L.map(x=>'<li><label><input type="checkbox" data-pac="'+esc(x.a)+'"'+((P.choix||{})[x.a]?" checked":"")+(P.occupe?" disabled":"")+'><span>'+(x.n?'<b>'+esc(x.n)+'</b><br>':"")+esc(x.a)+(x.ou.length?'<small>'+esc(x.ou.join(", "))+'</small>':"")+'</span></label></li>').join("")+'</ul>'+
    '<fieldset class="vyst"><legend>Leur statut</legend>'+["invite","equipier"].map(k=>'<label><input type="radio" name="vystc" value="'+k+'"'+(s===k?" checked":"")+'><span>'+VY_STATUT[k].join(" ")+'<small>'+VY_QUOI[k]+'</small></span></label>').join("")+'</fieldset>'+
    '<button class="btn skm vybc" data-vy="pa-lot"'+(P.occupe||!n?" disabled":"")+'>'+(n>1?"Donner l\'accès à "+n+" personnes":n?"Donner l\'accès à 1 personne":"Coche une personne")+'</button><h3>Quelqu\'un de nouveau</h3>'}
function vyPaCocheConnu(c){const P=VYE.pa;if(!P)return;(P.choix=P.choix||{})[c.dataset.pac]=c.checked;vyPaDessine()}
/* Plusieurs accès d'un geste. Coupé en route, l'écran relit la base : les personnes servies quittent la liste, les
   autres restent cochées. */
async function vyPaLot(v,lot,s,prevenu){const P=VYE.pa;if(!P||P.occupe||!P.tous||!lot.length)return;P.msg="";
  if(!prevenu&&!P.tous.some(x=>x.v===v)){P.demande={v,lot,s};vyPaDessine();return}
  P.demande=null;P.remis=null;
  const ok=await vyPaFais(async(B,L)=>{const R=L.slice();
    for(const x of lot){const id=await B.designer(v,x.a,s,x.n);if(!R.some(y=>y.v===v&&y.a===x.a))R.push({id,v,a:x.a,s,n:x.n})}
    await vyPaQui(v,R);for(const x of lot)await vyPaSert(B,v,x.a);return R},L=>lot.every(x=>L.some(y=>y.v===v&&y.a===x.a)));
  /* les personnes servies sont décochées : retirées ensuite, elles ne reviennent pas prêtes à repartir */
  for(const x of lot)if((P.tous||[]).some(y=>y.v===v&&y.a===x.a))delete P.choix[x.a];
  if(!ok)await vyPaQui(v,P.tous||[]); /* coupé en route : les prénoms des personnes servies suivent quand même */
  if(VYE.pa===P)vyPaDessine()}

/* ---------- la même liste pour la croisière à venir ----------
   Menu skipper › « Qui a accès » (porte.js) : on coche, l'appli prépare un mail avec le lien d'invitation, les adresses
   en copie cachée. Rien n'est écrit ni accordé : le lien fait entrer, comme partout. Les accès des voyages passés ne se
   lisent qu'au toucher (connexion à part), et la liste n'est gardée qu'en mémoire, pour le compte qui l'a lue. */
const PI={liste:null,uid:"",lit:false,msg:"",choix:{}};
function vyInvitBloc(){const B=vyBase(),dedans=(PO.membres||[]).concat(PO.bannis||[]).map(m=>m.a); /* ni les inscrits, ni les retirés */
  if(PI.liste&&(!B||B.moi().uid!==PI.uid)){PI.liste=null;PI.choix={}}
  const h='<h3>Déjà dans tes équipages</h3>';
  if(!PI.liste)return h+(PI.msg?'<p class="alr" role="alert">'+esc(PI.msg)+'</p>':"")+'<p><button type="button" class="btn s skm" data-inv="voir"'+(PI.lit?" disabled":"")+'>'+(PI.lit?"Lecture…":"Choisir parmi mes anciens équipiers")+'</button></p>';
  const L=voyConnus("",PI.liste,[],PI.titres,[B.compte()].concat(dedans));
  if(!L.length)return h+'<p class="hint2">Personne d\'autre à proposer.</p>'+vyInvitRelit;
  const c=L.filter(x=>PI.choix[x.a]),n=c.length;
  return h+'<ul class="vyacc vyco">'+L.map(x=>'<li><label><input type="checkbox" data-inv-a="'+esc(x.a)+'"'+(PI.choix[x.a]?" checked":"")+'><span>'+(x.n?'<b>'+esc(x.n)+'</b><br>':"")+esc(x.a)+(x.ou.length?'<small>'+esc(x.ou.join(", "))+'</small>':"")+'</span></label></li>').join("")+'</ul>'+
    (n?'<p><a class="btn skm" id="invMail" href="'+esc(voyMailto(c.map(x=>x.a),"Rejoins l'équipage : "+VOYAGE.nom,"Rejoins l'équipage : "+VOYAGE.nom+"\n"+crewLink()))+'">Préparer le mail ('+n+')</a></p>'+(PO.etat==="on"?'<p><button type="button" class="btn s skm" data-inv="designer">Les désigner, sans lien ('+n+')</button></p>':""):'<p class="hint2">Coche les personnes à inviter.</p>')+
    '<p class="hint2">C\'est toi qui envoies. En touchant le lien puis avec Google, elles entrent en équipiers.</p>'+vyInvitRelit}
const vyInvitRelit='<p><button type="button" class="btn s sm" data-inv="voir">Actualiser cette liste</button></p>';
async function vyInvitVoit(){if(PI.lit)return;PI.lit=true;PI.msg="";renderCrew();
  try{if(!await vyPrete())throw new Error("base");const B=vyBase();
    if(!B.moi().google)PI.msg="Connecte-toi d'abord avec Google dans « Mes voyages », puis reviens ici.";
    else{const T=await voyAppel(B.tousAcces()),titres={};
      try{for(const v of await voyAppel(B.liste()))titres[v.id]=v.titre}catch(_){/* la liste se passe des titres */}
      Object.assign(PI,{liste:T,titres,uid:B.moi().uid})}}
  catch(e){console.warn("invit",e);PI.msg="Il faut du réseau pour lire cette liste."}
  PI.lit=false;if(CT==="skipper")renderCrew()}
/* les mêmes, désignés un par un (#551) : on s'arrête au premier échec, ceux déjà faits restent */
async function vyInvitDesigne(){const c=voyConnus("",PI.liste,[],PI.titres,[vyBase().compte()].concat((PO.membres||[]).concat(PO.bannis||[]).map(m=>m.a))).filter(x=>PI.choix[x.a]);
  for(const x of c){if(!await poDesigner(x.a,x.n))return;PI.choix[x.a]=false}}
$("crewP").addEventListener("click",e=>{if(e.target.closest('[data-inv="voir"]'))vyInvitVoit();else if(e.target.closest('[data-inv="designer"]'))vyInvitDesigne()});
$("crewP").addEventListener("change",e=>{const a=e.target.dataset&&e.target.dataset.invA;if(a){PI.choix[a]=e.target.checked;renderCrew()}});

/* champ d'adresse, partagé par « Partager » et « Par personne » */
const vyPaChamp=(P,bouton)=>'<p class="vymel"><label for="vyMel">Adresse Google de la personne</label><input id="vyMel" type="text" inputmode="email" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="254" value="'+esc(P.saisie)+'"><button class="btn skm sm" data-vy="pa-add"'+(P.occupe?" disabled":"")+'>'+bouton+'</button></p>'+
  (P.doute?'<div class="vyrt" role="alertdialog" aria-label="Vérifier l\'adresse"><p>Tu voulais dire <b>'+esc(P.doute)+'</b> ?</p><button class="btn skm sm" data-vy="pa-cor">Oui, corriger</button> <button class="btn s sm" data-vy="pa-tel">Non, garder la mienne</button></div>':"");
const vyPaTete=P=>(P.msg?'<p class="alr" role="alert">'+esc(P.msg)+'</p>':"")+(P.etat==="charge"?'<p class="hint2" role="status">Je lis les accès…</p>':P.etat!=="ok"?'<div class="empty">'+(P.etat==="quota"?"La base a atteint sa limite pour aujourd'hui. Réessaie demain.":P.etat==="reseau"?"Il faut du réseau pour partager.":"Les accès ne se lisent pas pour l'instant.")+'<br><button class="btn s sm" data-vy="pa-act">Réessayer</button></div>':"");

/* ce que permet chaque statut, dit avant de donner l'accès */
const VY_QUOI={invite:"Lit le voyage, photos ouvertes et album. N'ajoute rien.",equipier:"Lit, et ajoute ses photos et ses notes."};
/* avant l'envoi : le prénom, le statut proposé (« Invité ») et ce que la personne verra */
function vyPaQuoi(P){const s=P.statut||"invite";
  return'<p class="vymel"><label for="vyPrenom">Son prénom (les autres le verront)</label><input id="vyPrenom" type="text" maxlength="40" autocomplete="off" value="'+esc(P.prenom||"")+'"></p>'+
    '<fieldset class="vyst"><legend>Son statut</legend>'+["invite","equipier"].map(k=>'<label><input type="radio" name="vyst" value="'+k+'"'+(s===k?" checked":"")+'><span>'+VY_STATUT[k].join(" ")+'<small>'+VY_QUOI[k]+'</small></span></label>').join("")+'</fieldset>'}

/* Une personne qui peut ouvrir. « Changer » déplie les deux statuts expliqués ; rien n'est écrit avant « Enregistrer »
   (#564 : avant, le bouton du statut basculait au premier toucher, sans le dire). */
function vyPaLigne(P,x){const s=voyStatut(x.s),o=P.occupe?" disabled":"",id=esc(x.id);
  const h='<li><span>'+(x.n?'<b>'+esc(x.n)+'</b><br>':"")+esc(x.a)+'<br>'+VY_STATUT[s].join(" ")+'</span><button class="btn s sm" data-vy="pa-st" data-id="'+id+'" aria-label="Changer le statut de '+esc(x.a)+'" aria-expanded="'+(P.change===x.id)+'"'+o+'>Changer</button><button class="btn s sm" data-vy="pa-ote" data-id="'+id+'" aria-label="Retirer '+esc(x.a)+'"'+o+'>Retirer</button></li>';
  if(P.change!==x.id)return h;
  return h+'<li class="vystm"><fieldset class="vyst"><legend>Statut de '+esc(x.n||x.a)+'</legend>'+["invite","equipier"].map(k=>'<label><input type="radio" name="vystm" value="'+k+'"'+((P.nouveau||s)===k?" checked":"")+o+'><span>'+VY_STATUT[k].join(" ")+'<small>'+VY_QUOI[k]+'</small></span></label>').join("")+'</fieldset><button class="btn skm sm" data-vy="pa-st-ok" data-id="'+id+'"'+o+'>Enregistrer</button> <button class="btn s sm" data-vy="pa-st-non"'+o+'>Annuler</button></li>'}

/* ---------- écran « Partager » d'un voyage ---------- */
function vyPartageHtml(){const v=VYE.v,P=VYE.pa;if(!v||!P||!v.mien||v.copie)return"";
  const vues=v.photos.filter(p=>p.ouverte).length,fermees=v.photos.length-vues,ret=(v.retirees||[]).length,L=P.tous?P.tous.filter(x=>x.v===v.id).sort((a,b)=>a.a<b.a?-1:1):[];
  let h='<h1>Partager</h1><h2>'+esc(v.fiche.titre)+'</h2><p class="vytxt"><b>Seules les personnes désignées peuvent ouvrir.</b> Le lien transféré à quelqu\'un d\'autre ne montre rien, pas même le titre.</p>'+
    '<p class="vyres">'+(vues?vues+(vues>1?" photos visibles":" photo visible"):"0 photo visible : elles liraient les jours, les étapes et la carte, sans image")+(fermees?" · "+fermees+(fermees>1?" fermées":" fermée")+" (toi seul)":"")+(ret?" · "+ret+(ret>1?" retirées":" retirée"):"")+'</p>';
  if(v.fiche.etat!=="complet")h+='<p class="alr" role="status">'+(v.id===HI.id&&!HI.mien?'La croisière n\'est pas encore en historique : les personnes ajoutées ici la reliront après le passage.':'Ce voyage est en cours de remplacement ou d\'effacement : personne d\'autre que toi ne le lit pour l\'instant.')+'</p>';
  h+=vyPaTete(P);if(P.etat!=="ok")return h;
  if(P.dem&&P.dem.length)h+='<h3>Attendent ta réponse ('+P.dem.length+')</h3><ul class="vyacc">'+P.dem.map(x=>'<li><span>'+(x.n?'<b>'+esc(x.n)+'</b><br>':"")+esc(x.a)+'</span><button class="btn skm sm" data-vy="pa-acc" data-id="'+esc(x.id)+'"'+(P.occupe?" disabled":"")+'>Accepter</button> <button class="btn s sm" data-vy="pa-refu" data-id="'+esc(x.id)+'"'+(P.occupe?" disabled":"")+'>Refuser</button></li>').join("")+'</ul>';
  h+='<h3>Peuvent ouvrir ('+L.length+')</h3>'+(L.length?'<ul class="vyacc">'+L.map(x=>vyPaLigne(P,x)).join("")+'</ul>':'<p class="hint2">Personne pour l\'instant : toi seul le vois.</p>');
  if(P.remis&&P.remis.v===v.id)h+='<p class="hint2" role="status">Accès retiré. <button class="btn s sm" data-vy="pa-rem"'+(P.occupe?" disabled":"")+'>Remettre</button></p>';
  h+=P.demande?vyPaRappel(P):vyPaConnusHtml(P)+vyPaQuoi(P)+vyPaChamp(P,"Donner l'accès");
  if(v.fiche.etat==="complet")h+='<button class="btn vybc" data-vy="lien-env" data-id="'+esc(v.id)+'">Envoyer le lien</button><p class="hint2">Il ouvre ce voyage après connexion avec Google'+(L.length?', avec une adresse ci-dessus. Les autres peuvent te demander à le lire.':'. La personne peut alors te demander à le lire.')+' C\'est toi qui l\'envoies, l\'appli n\'écrit à personne.</p>'+vyLienTexte(v.id);
  return h+'<button class="btn s vybc" data-vy="pa-act">Actualiser</button><p class="hint2">Un accès retiré ferme le voyage tout de suite. Une copie gardée sur un téléphone s\'efface quand il retrouve du réseau : un téléphone jamais reconnecté garde sa copie.</p>'}

/* ---------- par personne ---------- */
const vyMiens=()=>(VYE.liste||[]).filter(v=>v.mien&&!v.copie);
function vyPersonnesHtml(){const P=VYE.pa;if(!P)return"";let h='<h1>Par personne</h1><p class="vytxt">Choisis une personne, puis coche les voyages qu\'elle a faits.</p>'+vyPaTete(P);if(P.etat!=="ok")return h;
  const G=voyParPersonne(P.tous),V=vyPaAvenirSeuls(P);
  return h+(V.length?'<h3>Équipages à venir</h3>'+V.map(x=>'<button class="vyan" data-vy="pa-qui" data-id="'+esc(x.a)+'"><b>'+esc(x.n||x.a)+'</b><span>'+(x.n?esc(x.a):"Aucun voyage passé")+'</span></button>').join("")+(G.length?'<h3>Déjà un accès</h3>':""):"")+G.map(g=>{const n=Object.keys(g.voyages).length;return'<button class="vyan" data-vy="pa-qui" data-id="'+esc(g.a)+'"><b>'+esc(g.a)+'</b><span>'+n+(n>1?" voyages":" voyage")+'</span></button>'}).join("")+(G.length||V.length?"":'<p class="hint2">Personne n\'a encore d\'accès.</p>')+'<h3>Une autre personne</h3>'+vyPaChamp(P,"Continuer")}
function vyPersonneHtml(a){const P=VYE.pa;if(!P)return"";let h='<h1>Donner un accès</h1><h2>'+esc(a)+'</h2><p class="vytxt">Choisis le prénom et le statut, puis coche : chaque case est enregistrée tout de suite.</p>'+vyPaTete(P);if(P.etat!=="ok")return h;
  {const c=vyPaChoix(P,a);h+='<p><input id="vyPrenom" maxlength="40" placeholder="Prénom (facultatif)" aria-label="Prénom" value="'+esc(P.prenom||c.n)+'"></p><fieldset class="vyst"><legend>Statut pour les voyages passés que tu coches</legend>'+["invite","equipier"].map(k=>'<label><input type="radio" name="vyst" value="'+k+'"'+(c.s===k?" checked":"")+'><span>'+VY_STATUT[k].join(" ")+'<small>'+VY_QUOI[k]+'</small></span></label>').join("")+'</fieldset>'}
  h+=vyPaAvenir(P,a);
  for(const v of vyMiens()){const x=P.tous.find(y=>y.v===v.id&&y.a===a),e=vyEtatTxt(v);
    h+='<div class="vycase"><label><input type="checkbox" data-pav="'+esc(v.id)+'"'+(x?" checked":"")+(P.occupe?" disabled":"")+'><span><b>'+esc(v.titre)+'</b><small>'+esc(voyPeriode(v.debut,v.fin))+(e?" · "+esc(e):"")+(x?" · "+VY_STATUT[voyStatut(x.s)].join(" "):"")+'</small></span></label>'+(x?'<button class="btn s sm" data-vy="lien-env" data-id="'+esc(v.id)+'">Envoyer le lien</button>':"")+'</div>'+
      (P.demande&&P.demande.v===v.id&&P.demande.a===a?vyPaRappel(P):"")+vyLienTexte(v.id)}
  return h+'<p class="hint2">Seules les personnes désignées peuvent ouvrir. Elle se connecte avec Google, avec cette adresse précise, et ne voit jamais celles des autres.</p>'}
/* La croisière à venir (#563) : toujours « Équipier ». Seul son propriétaire la voit ici, porte ouverte. Entrée faite, la
   case ne se décoche plus : le retrait d'un inscrit reste dans « Qui a accès ». */
function vyPaAvenir(P,a){if(!poPeutDesigner())return"";
  if(P.att===undefined){P.att=null;vyPaAvenirLit(P)}
  if(!P.att)return'<p class="hint2">'+(P.att===false?"La croisière à venir est illisible : pas de réseau, ou règles Firebase à mettre à jour.":"Je lis la croisière à venir…")+'</p>';
  const dedans=P.att.m.some(x=>x.a===a),attendu=P.att.d.some(x=>x.a===a&&x.k===(window.RECETTE?"rec_":"")+TK.replace(/^rec_/,""));
  return'<div class="vycase"><label><input type="checkbox" data-pak="'+esc(a)+'"'+(dedans||attendu?" checked":"")+(dedans||P.occupe?" disabled":"")+'><span><b>'+esc(VOYAGE.nom)+'</b><small>À venir · Équipier'+(dedans?" · à bord":attendu?" · attendu, pas encore entré":"")+'</small></span></label>'+
    (attendu&&!dedans?'<a class="btn s sm" href="'+esc(poPrevenir(a))+'">Prévenir</a>':"")+'</div>'}
async function vyPaAvenirLit(P){try{const[m,d]=await Promise.all([ST.porte.membres(),ST.porte.attendus()]);P.att={m:porteFiches(m),d}}
  catch(e){console.warn("à venir",e);P.att=false}
  if(VYE.pa===P)vyPaDessine()}
async function vyPaAvenirCoche(c){const P=VYE.pa;if(!P||P.occupe)return;const a=c.dataset.pak;P.occupe=true;vyPaDessine();
  if(c.checked)await poDesigner(a,P.prenom||vyPaChoix(P,a).n);
  else if(confirm("Retirer "+a+" de la croisière à venir ? Cette adresse ne pourra plus entrer."))try{await ST.porte.retirer(a);PO.membres=null;P.membres=(P.membres||[]).filter(x=>x.a!==a)}catch(e){console.warn("porte",e);toast("Rien n'a changé : réessaie avec du réseau",5000)}
  P.occupe=false;P.att=undefined;if(VYE.pa===P)vyPaDessine()}
/* le bouton du champ : on vérifie la forme, puis la faute de frappe courante, avant d'envoyer quoi que ce soit */
function vyPaAjoute(sur){const P=VYE.pa;if(!P||P.occupe)return;P.msg="";const r=voyAdresse(P.saisie),h=vyHaut();
  if(!r.a){P.doute="";P.msg="Ce n'est pas une adresse e-mail (lettres sans accent, chiffres, un seul @).";vyPaDessine();return}
  if(r.doute&&!sur){P.doute=r.doute;P.douteDe=r.a;vyPaDessine();return}
  P.doute="";
  if(h.vue==="personnes"){P.saisie="";vyVa({vue:"personne",a:r.a});return}
  if(P.tous&&P.tous.some(x=>x.v===VYE.v.id&&x.a===r.a)){P.saisie="";P.msg="Cette personne peut déjà ouvrir ce voyage.";vyPaDessine();return}
  vyPaVeut(VYE.v.id,r.a)}

/* ---------- envoyer le lien ---------- */
const vyLienDe=id=>voyLien(location.origin+location.pathname,id);
/* ni partage ni presse-papiers : le texte s'affiche, à copier à la main */
const vyLienTexte=id=>VYE.pa&&VYE.pa.lien===id?'<textarea class="vylien" readonly rows="4" aria-label="Message à copier">'+esc(voyMessage(vyLienDe(id)))+'</textarea>':"";
async function vyLienEnvoie(id){const t=voyMessage(vyLienDe(id));
  if(navigator.share)try{await navigator.share({text:t});return}catch(e){if(e&&e.name==="AbortError")return}
  try{await navigator.clipboard.writeText(t);toast("Message copié : colle-le dans une messagerie.",4000)}catch(_){if(VYE.pa){VYE.pa.lien=id;vyPaDessine()}}}

/* ---------- ouvrir par un lien ----------
   La fin de l'adresse (#voy?v=…) reste jusqu'à l'ouverture du voyage : elle survit à un rechargement et à la connexion.
   Elle n'est posée que sur la page de l'écran du lien : aucune page d'avant ne la garde, « retour » n'y revient pas.
   Voyage ouvert, ou écran quitté : elle est ôtée. Rien d'autre ne retient l'identifiant du voyage. */
const vyLienNet=()=>{if(voyLienId(location.hash))history.replaceState(history.state,"",location.pathname+location.search)};
function vyLienOte(){VYE.lien="";vyLienNet()}
/* après les pages ajoutées par syncHist (fermer.js) ; un « retour » encore en route (HWAIT) : on repasse */
function vyLienPose(){if(!VYE.lien||(vyHaut()||{}).vue!=="lien"||voyLienId(location.hash))return;if(HWAIT){setTimeout(vyLienPose,200);return}
  history.replaceState(history.state,"",voyLien(location.pathname+location.search,VYE.lien))}
function vyLienOuvre(id){const p=vyPanneau();vyLienNet();vyImpArret();vyGStop();vyLache();VYE.tourV++;VYE.occupe=false;VYE.v=null;VYE.photo=null;$("vyZ").hidden=true;$("vyZ").innerHTML="";
  VYE.lien=id;VYE.msg="";VYE.liste=null;VYE.etat="";VYE.pile=[{vue:"liste"},{vue:"lien"}];p.classList.add("on");vyDessine();syncHist();vyLienPose();vyLien()}
async function vyLien(){const id=VYE.lien,tour=++VYE.tourL,la=()=>tour===VYE.tourL&&(vyHaut()||{}).vue==="lien",dit=e=>{if(la()){VYE.lienE=e;vyDessine()}};
  if(!id)return;
  dit("charge");
  /* un voyage gardé s'ouvre comme depuis la liste : copie sans réseau ou réseau muet, et ses propres vérifications */
  const C=await vyCopieLire(id);if(!la())return;
  if(C&&(!navigator.onLine||!vyBase()||vyBase().moi().uid===C.uid)){vyLienVa(id);return}
  if(!navigator.onLine){dit("reseau");return}
  if(!await vyPrete()){dit("reseau");return}
  if(!la())return;const B=vyBase();
  if(!B.moi().google){dit(B.prete&&!B.prete()?"reseau":"google");return}
  await vyCompteVu(B.moi().uid);if(!la())return; /* les copies d'un autre compte ne se lisent plus */
  if(!voyIciOk(id,vyRec())){dit("refus");return}
  try{const e=await voyAppel(B.etatFiche(id));
    if(e.etat==="lue"&&(e.fiche.etat!=="retire")){if(la())vyLienVa(id);return}
    dit(await vyPourquoi(id,false)==="ferme"?"ferme":"refus")}
  catch(e){dit(e&&e.code==="quota"?"quota":e&&e.code==="reseau"?"reseau":"panne")}}
/* « Demander au skipper » (#535) : la demande ne donne aucun droit, elle attend sa réponse */
async function vyLienDemande(){const id=VYE.lien,B=vyBase();if(!id||!B||VYE.gg)return;VYE.gg=true;VYE.lienM="";
  try{await B.demander(id);VYE.lienE="demande"}catch(e){VYE.lienM=voyIssue(e)==="reseau"?"Il faut du réseau.":"La demande n'a pas pu partir : le lien est peut-être périmé."}
  VYE.gg=false;if(VYE.lien===id&&(vyHaut()||{}).vue==="lien")vyDessine()}
/* le voyage s'ouvre : l'écran du lien lui laisse la place, « retour » mène à la liste */
function vyLienVa(id){vyLienOte();if((!TK||VIS)&&!LS.get("ion27:vyc")){LS.set("ion27:vyc","1");vyEntree()}
  VYE.pile=[{vue:"liste"}];vyOuvreVoyage(id)}
function vyLienHtml(){const e=VYE.lienE||"charge",B=vyBase(),b=(a,t,c)=>'<button class="btn '+(c||"s")+'" data-vy="'+a+'">'+t+'</button> ',c=B&&B.compte?B.compte():"";
  let h='<h1>Voyage partagé</h1>';
  if(e==="demande")return h+'<p class="vytxt" role="status">Demande envoyée. Quand le skipper aura accepté, reviens avec ce lien ou ouvre « Mes voyages ».</p>'+b("lien-re","Vérifier"," ");
  if(e==="charge")return h+'<p class="hint2" role="status">J\'ouvre le voyage…</p>';
  if(e==="google")return h+'<p class="vytxt">Connecte-toi avec Google, avec l\'adresse que tu as donnée au skipper.</p>'+b("lien-g","Se connecter avec Google"," ")+(VYE.lienM?'<p class="alr" role="alert">'+esc(VYE.lienM)+'</p>':"");
  if(e==="refus")return h+'<p class="alr" role="alert">Ce voyage ne peut pas s\'ouvrir avec ce compte.</p><p class="vytxt">'+(c?"Compte utilisé : <b>"+esc(c)+"</b>. Demande au skipper de te l'ouvrir, ou change de compte.":"Google ne donne pas d'adresse vérifiée pour ce compte : prends-en un autre.")+'</p>'+(c?b("lien-dem","Demander au skipper"," "):"")+b("lien-g","Changer de compte",c?"s":" ")+b("lien-re","Réessayer")+(VYE.lienM?'<p class="alr" role="alert">'+esc(VYE.lienM)+'</p>':"");
  return h+'<p class="alr" role="alert">'+esc(e==="ferme"?vyMsg("ferme"):e==="reseau"?"Il faut du réseau pour ouvrir ce voyage.":e==="quota"?"La base a atteint sa limite pour aujourd'hui. Réessaie demain.":"Ça n'a pas marché. Réessaie dans un instant.")+'</p>'+b("lien-re","Réessayer"," ")}
/* un lien touché alors que l'appli est ouverte ne change que la fin de l'adresse (nos propres remplacements ne
   préviennent pas) : on ouvre sans recharger */
addEventListener("hashchange",()=>{const id=voyLienId(location.hash);if(!id||(typeof APERCU!=="undefined"&&APERCU))return;
  if(VYE.imp&&VYE.imp.encours&&!confirm("Un import tourne. L'arrêter pour ouvrir ce voyage ? Tu pourras le reprendre.")){vyLienNet();return}
  vyLienOuvre(id)});

/* ---------- compte ----------
   La connexion des voyages est à part de la croisière : en sortir ne change rien à la place de la personne à bord. */
function vyCompteHtml(){const B=vyBase();if(!B||!B.moi().google)return"";const c=B.compte?B.compte():"";
  return'<div class="vycpt"><p class="hint2">Voyages passés : connecté avec <b>'+esc(c||"un compte sans adresse vérifiée")+'</b>.</p><button class="btn s sm" data-vy="cpt-ch">Changer de compte</button> <button class="btn s sm" data-vy="cpt-de">Se déconnecter</button></div>'}
/* La seule sortie : après accord, on ferme la session PUIS on efface les copies de ce compte (fermeture ratée : rien
   n'est effacé). Rend faux si la personne renonce. */
async function vyQuitte(B){const uid=B.moi().uid||vyCompteCle(),n=uid?await vyCopiesCombien(uid):0;
  if(n&&!confirm((n>1?"Les "+n+" voyages gardés sur ce téléphone seront effacés":"Le voyage gardé sur ce téléphone sera effacé")+(navigator.onLine?"":", et sans réseau tu ne pourras pas les reprendre")+". Continuer ?"))return false;
  if(await vyBrouillonsCombien(uid)&&!confirm("Des ajouts ne sont pas encore envoyés : ils seront perdus. Continuer ?"))return false;
  vyGStop();await B.deconnecter();VYE.qui="";await vyCopiesOte(uid);await vyBrouillonsOte(uid);VYE.annuls=[];return true}
/* Changer : la fenêtre Google d'abord (fermée, on garde le compte d'avant). Un autre compte : ses voyages, pas ceux de l'ancien. */
/* Le compte a changé d'ici : tout ce qui montrait l'ancien (liste, voyage, adresses désignées) quitte l'écran et la
   mémoire. L'écran d'un lien reste : il se relit avec le nouveau compte. */
async function vyChange(B){const avant=B.moi().uid;
  try{await B.connecter()}catch(e){if(window.DBG)DBG.ev(googleRate(e&&e.code));throw e} /* #534 : tous les chemins de « Mes voyages » passent ici */
  const apres=B.moi().uid;VYE.qui=B.moi().google?apres:""; /* changement fait d'ici : vyCompteChange n'a rien à fermer */
  if(avant===apres)return;
  VYE.liste=null;VYE.pa=null;VYE.auteurs=null;if(vyHaut()&&vyHaut().vue!=="lien")vySortListe("");
  if(!avant){await vyCompteVu(apres);return} /* session expirée : le compte retenu peut être un autre */
  vyGStop();VYE.annuls=[];const n=await vyCopiesCombien(avant);
  if(n&&confirm("Effacer de ce téléphone "+(n>1?"les "+n+" voyages gardés":"le voyage gardé")+" avec l'ancien compte ?\nOK : effacer. Annuler : les garder, invisibles, jusqu'à son retour."))await vyCopiesOte(avant);
  await vyCompteVu(apres)}
function vyAutreCompte(B){if(!vyHaut()||!VYE.v||VYE.v.copie||VYE.v.uid===B.moi().uid)return false;vySortListe("");return true}
async function vyCompteFais(f){if(VYE.gg)return;VYE.gg=true;const B=vyBase();
  try{await f(B)}catch(e){toast(voyIssue(e)==="inconnu"?"Pas de réponse. Réessaie.":"La connexion Google n'a pas abouti.")}
  VYE.gg=false;
  /* un voyage ouvert avec un autre compte (rouvert pendant que la fenêtre Google attendait) quitte l'écran */
  if(vyAutreCompte(B))return;
  if(vyHaut()&&["liste","cartes","annees"].indexOf(vyHaut().vue)>=0)vyCharge()}
/* prévenu par Firebase, y compris d'un autre onglet : le voyage d'un autre compte quitte l'écran et la mémoire */
function vyCompteChange(B){const u=B.moi().google?B.moi().uid:"";if(VYE.qui===u)return;VYE.qui=u;vyBilOte();
  if(VYG.run&&VYG.run.uid!==u)VYG.run.stop=true;VYE.annuls=[];VYE.br=[];VYE.monNom="";VYE.auteurs=null;VYE.pa=null;PI.liste=null;PI.choix={};vyAnnulDessine();
  const h=vyHaut();if(h&&h.vue==="lien"){vyCompteVu(u).then(()=>{if(!VYE.gg)vyLien()});return}
  vyCompteVu(u).then(()=>{if(VYE.gg)return; /* geste d'ici : il redessine lui-même */ if(vyHaut())vySortListe("")})}

/* ---------- gestes ---------- rend vrai si le bouton est à ce fichier */
function vyClicPartage(a,t){const id=t.dataset.id,P=VYE.pa;
  if(a==="partage"){if(VYE.v&&VYE.v.mien&&!VYE.v.copie)vyPaOuvre({vue:"partage"})}
  else if(a==="personnes")vyPaOuvre({vue:"personnes"});
  else if(a==="lien-g"){VYE.lienM="";if(VYE.gg)return true;VYE.gg=true;const B=vyBase(); /* la fenêtre s'ouvre dans le toucher lui-même : l'iPhone la bloquerait sinon */
    vyChange(B).then(()=>{VYE.gg=false;if(!vyAutreCompte(B))vyLien()},e=>{VYE.gg=false;VYE.lienM=e&&/^(popup-closed-by-user|cancelled-popup-request|user-cancelled)$/.test(e.code)?"Fenêtre Google fermée. Réessaie quand tu veux.":"La connexion Google n'a pas abouti. Si tu lis ce lien dans une messagerie, ouvre-le dans Safari ou Chrome.";if((vyHaut()||{}).vue==="lien")vyDessine()})}
  else if(a==="lien-re"){VYE.lienM="";vyLien()}
  else if(a==="lien-env")vyLienEnvoie(id);
  else if(a==="lien-dem")vyLienDemande();
  else if(a==="pa-acc"||a==="pa-refu"){const d=P&&(P.dem||[]).find(x=>x.id===id);if(d&&VYE.v)a==="pa-acc"?vyPaVeut(VYE.v.id,d.a,false,{s:"invite",n:d.n}):vyPaRefuse(VYE.v.id,d)}
  else if(a==="cpt-ch")vyCompteFais(vyChange);
  else if(a==="cpt-de")vyCompteFais(B=>vyQuitte(B));
  else if(!P)return false;
  else if(a==="pa-act")vyPaCharge();
  else if(a==="pa-add")vyPaAjoute();
  else if(a==="pa-cor"){if(P.doute){P.saisie=P.doute;vyPaAjoute(true)}else vyPaAjoute()} /* adresse retouchée depuis : elle repasse au contrôle */
  else if(a==="pa-tel"){const r=voyAdresse(P.saisie);vyPaAjoute(!!r.a&&r.a===P.douteDe)} /* retouchée depuis : contrôlée de nouveau */
  else if(a==="pa-prev"){const d=P.demande;if(d)d.lot?vyPaLot(d.v,d.lot,d.s,true):vyPaVeut(d.v,d.a,true,d.q)}
  else if(a==="pa-lot"){if(VYE.v)vyPaLot(VYE.v.id,vyPaCoches(P),P.statutC||"invite")}
  else if(a==="pa-plus"){P.demande=null;vyPaDessine()}
  else if(a==="pa-ote"){const x=(P.tous||[]).find(y=>y.id===id);if(x)vyPaOte(x).then(ok=>{if(ok&&VYE.pa===P){P.remis={v:x.v,a:x.a,q:{s:x.s,n:x.n}};vyPaDessine()}})}
  else if(a==="pa-rem"){if(P.remis)vyPaVeut(P.remis.v,P.remis.a,true,P.remis.q)}
  else if(a==="pa-st"){P.change=P.change===id?"":id;P.nouveau="";P.msg="";vyPaDessine()}
  else if(a==="pa-st-non"){P.change="";vyPaDessine()}
  else if(a==="pa-st-ok"){const x=(P.tous||[]).find(y=>y.id===id),n=P.nouveau;P.change="";
    if(x&&n&&n!==voyStatut(x.s))vyPaStatut(x,n);else vyPaDessine()}
  else if(a==="pa-qui"){P.msg="";vyVa({vue:"personne",a:id})}
  else return false;
  return true}
/* cocher ou décocher un voyage ; la case suit la base, pas le doigt : redessinée après la réponse */
function vyPaCoche(c){const P=VYE.pa,h=vyHaut();if(!P||!P.tous||h.vue!=="personne")return;const v=c.dataset.pav,x=P.tous.find(y=>y.v===v&&y.a===h.a);
  if(c.checked&&!x)vyPaVeut(v,h.a);else if(!c.checked&&x)vyPaOte(x);else vyPaDessine()}
