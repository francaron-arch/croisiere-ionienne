//~ Voyages passés (3.0, tickets 404 et 405) : la seule porte d'écriture des corrections, et « Annuler ».
/* Chaque geste relit le voyage sur le serveur, calcule quoi écrire d'après ce qui est vraiment en base, puis envoie
   tout en une fois avec ce qu'il attendait y trouver (marque « rev », champs). Changé entre-temps : rien n'est écrit.
   La fiche porte toujours la nouvelle heure « maj » et, si les journées bougent, leur résumé recalculé.
   fait(vue) rend {E, attendus, annul(vue), resume, libelle} ou {erreur: code ou phrase}. Sans réseau, rien n'est
   mis en attente. VYE.defaire : de quoi annuler, en mémoire seulement : [{v, libelle, fait}]. */
const VYEC={occupe:false};
/* la phrase d'un code */
const vyEcMsg=c=>c==="hs"||c==="reseau"?"Il faut du réseau : rien n'est enregistré.":c==="inconnu"?"On ne sait pas encore si c'est passé : rouvre le voyage pour le voir.":c==="change"?"Changé sur un autre appareil : voici ce qui est enregistré.":
  c==="refus"?"Ça n'a pas pu être enregistré : ce voyage ne l'accepte pas en ce moment.":c==="quota"?"La base a atteint sa limite pour aujourd'hui. Réessaie demain.":c==="panne"?"Ça n'a pas marché : rien n'est enregistré.":c;
function vyEcCode(e){const i=voyIssue(e);return e&&e.code==="reseau"?"inconnu":i}
/* Un geste sur les photos ne relit que la fiche et la photo visée (le quota gratuit compte chaque lecture) ; le
   reste vient du voyage ouvert, et l'envoi vérifie ce qu'il attend. ph : "" (fiche seule) ou l'identifiant. */
async function vyVuePhoto(B,v,ph){const[f,p]=await voyAppel(Promise.all([B.fiche(v.id),ph?B.photo(v.id,ph):null]));if(!f)throw{code:"refus"};
  const vieux=v.photos.find(x=>x.id===ph),photos=!ph?v.photos:!p?v.photos.filter(x=>x.id!==ph):v.photos.map(x=>x.id===ph?Object.assign({},vieux,p,{id:ph}):x);
  return{fiche:Object.assign({},v.fiche,{etat:f.etat,maj:f.maj,vedettes:f.vedettes||[]}),photos,jours:v.jours,lieux:v.lieux,suppose:v.suppose}}
/* ce qui vient d'être écrit, posé sur le voyage ouvert */
function vyApplique(v,E){const pose=(o,d)=>{if(o)for(const k of Object.keys(d)){if(d[k]===null)delete o[k];else o[k]=d[k]}};
  for(const[c,id,d]of E){if(c==="fiche")pose(v.fiche,d);else if(c==="photos")pose(v.photos.find(x=>x.id===id),d);else if(c==="jours")pose(v.jours[id]||(v.jours[id]={}),d)}}
/* rend "" si c'est enregistré, sinon le code ou la phrase */
async function vyEcrit(fait,sansAnnul,ph){const v=VYE.v,B=vyBase();
  if(!v||!v.mien||v.copie||!B)return"refus";
  if(VYEC.occupe)return"Un instant, j'enregistre déjà."; /* double toucher : un seul envoi */
  if(!navigator.onLine)return"hs";
  VYEC.occupe=true;let annul=null,libelle="",perime=ph===undefined;
  try{
    for(let essai=0;essai<2;essai++){
      const frais=ph===undefined?await voyLire(B,v.id,vyRec()):await vyVuePhoto(B,v,ph);
      /* la fiche a bougé ailleurs : ce que j'ai en mémoire date, tout sera relu */
      if(ph!==undefined&&frais.fiche.maj!==v.fiche.maj)perime=true;if(frais.fiche.etat!=="complet")return"Ce voyage est en cours de remplacement : rien n'est enregistré.";
      const r=fait(frais);if(r.erreur)return r.erreur;
      const E=r.E.slice(),fiche={},deja=E.find(x=>x[0]==="fiche");if(deja){Object.assign(fiche,deja[2]);E.splice(E.indexOf(deja),1)}
      if(r.resume){const J=Object.assign({},frais.jours),L=Object.assign({},frais.lieux);
        for(const[c,id,d,mode]of E)if(c==="jours"||c==="lieux"){const o=c==="jours"?J:L;if(d===null)delete o[id];else o[id]=mode==="maj"?Object.assign({},o[id],d):d}
        Object.assign(fiche,voyResumeFiche(frais.fiche,J,L))}
      fiche.maj=voyMaj(frais.fiche.maj,Date.now());E.push(["fiche","",fiche,"maj"]);
      try{await B.corriger(v.id,E,(r.attendus||[]).concat([["fiche","",{maj:frais.fiche.maj||null}]]));annul=r.annul;libelle=r.libelle;if(ph!==undefined&&VYE.v&&VYE.v.id===v.id)vyApplique(VYE.v,E);break}
      catch(e){const c=vyEcCode(e);if(c==="change"&&!essai)continue; /* seule la fiche a bougé : on recommence sur le neuf */
        return c}}
    if(annul&&!sansAnnul){VYE.defaire=VYE.defaire.filter(x=>x.v===v.id).concat([{v:v.id,libelle,fait:annul,ph}]).slice(-30)}
    if(perime)await vyRelit();return""}
  catch(e){return e&&e.code==="refus"?"refus":e&&e.code==="reseau"?"reseau":e&&e.code==="quota"?"quota":"panne"}
  finally{VYEC.occupe=false}}
/* défaire la dernière action de ce voyage, puis la précédente */
const vyDefaisable=()=>VYE.v?VYE.defaire.filter(x=>x.v===VYE.v.id):[];
async function vyDefaire(){const L=vyDefaisable(),x=L[L.length-1];if(!x)return"";
  const c=await vyEcrit(x.fait,true,x.ph);
  if(!c||c==="change")VYE.defaire=VYE.defaire.filter(y=>y!==x);
  return c==="change"?"Changé entre-temps : cette action ne s'annule plus, rien n'est écrasé.":c}
const vyDefaireHtml=a=>{const L=vyDefaisable(),x=L[L.length-1];return x?'<p class="vyann"><button class="btn s sm" data-vy="'+a+'">↶ Annuler : '+esc(x.libelle)+'</button></p>':""};
