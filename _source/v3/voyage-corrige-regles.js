//~ Voyages passés (3.0, tickets 404 à 406) : règles pures de « choisir », « corriger » et « ajouter ». Testées par unit.js.
//~ Sommaire : marques · couvertures et rangement d'une photo · corrections d'une journée · trajets et milles · résumé
//~   · relance d'import (ce qui reste) · ajouts (filtre, numéros, nom affiché).
/* Ni écran, ni base, ni téléphone. Que des déclarations « function » (voir voyage-format.js). */

/* ---------- marques ---------- */
/* marque de version d'un document corrigé : neuve à chaque écriture (un compteur pourrait revenir après une restauration) */
function voyMarque(h){const a="abcdefghijklmnopqrstuvwxyz0123456789";let s="";for(let i=0;i<10;i++)s+=a[Math.floor((h||Math.random)()*36)];return s}
/* l'heure de la fiche monte toujours, même si l'horloge du téléphone retarde */
function voyMaj(avant,maintenant){return maintenant>(avant||0)?maintenant:(avant||0)+1}
/* un champ comparé tel qu'en base : absent et null confondus */
function voyMemeChamps(doc,vu){for(const k of voyCles(vu))if(JSON.stringify(doc&&doc[k]!==undefined?doc[k]:null)!==JSON.stringify(vu[k]))return false;return true}

/* ---------- couvertures et rangement d'une photo (404) ---------- */
/* les couvertures qu'on voit encore : montrées, ni retirées, ni effacées */
function voyCouvVues(vedettes,photos){return(vedettes||[]).filter(id=>photos.some(p=>p.id===id&&p.ouverte))}
/* Mettre ou ôter une couverture → {vedettes} ou {erreur}. Trois au plus, parmi les photos montrées. */
function voyCouvBascule(vedettes,photos,id){const V=voyCouvVues(vedettes,photos),p=photos.find(x=>x.id===id);
  if(V.indexOf(id)>=0)return{vedettes:V.filter(x=>x!==id)};
  if(!p||!p.ouverte)return{erreur:"Une couverture doit d'abord être montrée."};
  if(V.length>=3)return{erreur:"Trois couvertures au plus : retires-en une d'abord."};
  return{vedettes:V.concat([id])}}
/* les endroits d'un jour où ranger une photo : le jour entier, puis chaque étape */
function voyRangements(jour,lieux,photos){const vues=voyJournee(jour,photos||[],lieux).etapes.map(x=>x.e.id);return[{id:"",nom:"Le jour entier"}].concat((jour&&jour.etapes||[]).filter(e=>vues.indexOf(e.id)>=0).map(e=>({id:e.id,lieu:e.lieu||"",nom:voyEtapeNom(e,lieux)})))}

/* ---------- corrections d'une journée (405) ---------- */
/* avant/après : les étapes d'un jour. Une étape dont le départ (l'étape d'avant) ou la position change n'a plus ni
   tracé ni milles : ils seraient faux. « entree » : l'étape d'où l'on arrive le matin ; bougees : lieux déplacés. */
function voyTrajetsSurs(avant,apres,entreeAvant,entreeApres,bougees){const prec=(L,i,e)=>i?L[i-1].id:e||"",de={};
  (avant||[]).forEach((e,i)=>{de[e.id]={p:prec(avant,i,entreeAvant),l:e.lieu||""}});
  return(apres||[]).map((e,i)=>{const a=de[e.id],p=prec(apres,i,entreeApres),dep=i?apres[i-1]:null,
      change=!a||a.p!==p||a.l!==(e.lieu||"")||!!(bougees&&(bougees[e.lieu]||(dep&&bougees[dep.lieu])));
    if(!change||!e.trajet)return e;
    const t=Object.assign({},e.trajet);delete t.mn;delete t.mnEstime;delete t.mnSource;delete t.source;delete t.points;
    const r=Object.assign({},e);if(voyCles(t).length)r.trajet=t;else delete r.trajet;return r})}
/* Une étape qui retrouve le départ et la place qu'elle avait à l'ouverture de la journée (montée puis redescendue)
   reprend son trajet : sinon ses milles et son tracé restaient perdus. « avant » : les étapes d'avant le geste ; seules
   celles qui s'étaient éloignées de « base » sont rendues, un nombre effacé exprès le reste. */
function voyTrajetsRendus(base,avant,apres,entree,lieuxBase,lieux){const ou=(L,e)=>{const i=L.findIndex(x=>x.id===e.id);return i<0?null:{e:L[i],d:i?L[i-1]:null,p:i?L[i-1].id:entree||""}},
    pos=(T,id)=>{const l=id&&T[id];return l?l.a+","+l.o:""},
    meme=(a,b)=>!!(a&&b)&&a.p===b.p&&(a.e.lieu||"")===(b.e.lieu||"")&&pos(lieux,a.e.lieu)===pos(lieuxBase,b.e.lieu)&&(!a.d||pos(lieux,a.d.lieu)===pos(lieuxBase,a.d.lieu));
  return(apres||[]).map(e=>{const b=ou(base||[],e),a=ou(apres,e),v=ou(avant||[],e),t=e.trajet||{};
    if(!b||!b.e.trajet||!meme(a,b)||meme(v,b)||t.mn!==undefined||t.points||(t.moyen||"")!==(b.e.trajet.moyen||""))return e;
    const rendu=Object.assign({},e,{trajet:JSON.parse(JSON.stringify(b.e.trajet))}),sans=x=>JSON.stringify(Object.keys(x).sort().map(k=>[k,x[k]]));
    return sans(rendu)===sans(b.e)?JSON.parse(JSON.stringify(b.e)):rendu})}
function voyMonte(L,id,pas){const i=L.findIndex(e=>e.id===id),j=i+pas;if(i<0||j<0||j>=L.length)return L;const r=L.slice();r[i]=L[j];r[j]=L[i];return r}
/* distance à vol d'oiseau en milles marins, au dixième : une aide à la saisie, jamais écrite seule */
function voyVol(A,B){if(!A||!B)return 0;const R=Math.PI/180,x=Math.sin((B.a-A.a)*R/2),y=Math.sin((B.o-A.o)*R/2),h=x*x+Math.cos(A.a*R)*Math.cos(B.a*R)*y*y;
  return Math.round(2*3440.065*Math.asin(Math.sqrt(h))*10)/10}
/* les milles du jour après correction : le nombre tapé, sinon les trajets (un ancien total qui ne tient plus part) */
function voyMnJour(avant,apres,tape){const r=Object.assign({},apres);
  if(tape!==undefined){if(tape===null){delete r.mn;delete r.mnSource}else{r.mn=tape;r.mnSource="saisi"}return r}
  if(r.mnSource!=="saisi"&&JSON.stringify((avant&&avant.etapes||[]).map(e=>[e.id,e.lieu||"",e.trajet||0]))!==JSON.stringify((r.etapes||[]).map(e=>[e.id,e.lieu||"",e.trajet||0]))){delete r.mn;delete r.mnSource}
  return r}
/* le résumé de la fiche, depuis les journées telles qu'elles sont en base : champs absents → null (effacés) */
function voyResumeFiche(fiche,jours,lieux){
  /* un total tapé dans le fichier du voyage reste celui-là */
  const r=voyResume({voyage:{debut:fiche.debut,fin:fiche.fin,mn:fiche.mn,mnSource:fiche.mnSource},jours,lieux});
  return{mn:r.mn,mnSur:r.mnSur,nbJours:r.nbJours,nbEtapes:r.nbEtapes,centre:r.centre||null,meteo:r.meteo||null}}
/* ce qui n'est plus « supposé » : les entrées qui visent un des chemins corrigés (« jours/<date>/etapes/<id> »…) */
function voyAVerifier(liste,chemins){return(liste||[]).filter(s=>!chemins.some(c=>s.ou===c||String(s.ou||"").indexOf(c+"/")===0))}

/* « Appliquer quand même » : ma version ne vaut que pour ce que j'ai changé depuis « base » ; le reste est le leur */
function voyFusion(base,mien,leur){const r=Object.assign({},leur);
  for(const k of voyCles(Object.assign({},base,mien)))if(JSON.stringify(mien[k])!==JSON.stringify(base[k])){if(mien[k]===undefined)delete r[k];else r[k]=mien[k]}
  return r}

/* un point douteux, et pourquoi (ticket 511) : étape inconnue, sans position, ou supposée à la reprise du voyage ;
   "" sinon. « sur » : les étapes que le skipper vient de dire vérifiées. */
function voyDouteux(e,lieu,suppose,d,sur){if(voyEtapeInconnue(e))return"étape inconnue";if(!lieu)return"pas de position";if(sur&&sur[e.id])return"";
  const C=["jours/"+d+"/etapes/"+e.id,"lieux/"+e.lieu],s=(suppose||[]).find(x=>{const o=String(x.ou||"");return C.some(c=>o===c||o.indexOf(c+"/")===0)});return s?s.quoi:""}
/* Un geste sur plusieurs points cochés : « type », « moyen » (du trajet) ou « sur » (vérifié). Les autres ne bougent
   pas ; « avecDepart » : le premier point a un trajet (on arrive de la veille). */
function voyLot(etapes,coches,quoi,val,avecDepart){return(etapes||[]).map((e,i)=>{if(!coches[e.id])return e;const r=Object.assign({},e);
  if(quoi==="type"){if(e.type===val)return e;r.type=val;r.preuve="saisi"}
  else if(quoi==="moyen"){if(!i&&!avecDepart)return e;const t=Object.assign({},e.trajet);if((t.moyen||"")===val)return e;t.moyen=val;delete t.points;delete t.source;r.trajet=t}
  else if(quoi==="sur"&&voyEtapeInconnue(e)){r.preuve="saisi";if(r.type==="inconnu")r.type="passage"}
  return r})}

/* les alertes « supposé » que lève un enregistrement (chemins). Une étape n'est touchée que si on l'a changée
   elle-même : le trajet effacé parce que le départ a bougé ne compte pas ; des milles ou un transport choisis ne
   lèvent que l'alerte du trajet. L'alerte du lieu (souvent partagé) ne part que si l'étape est neuve, vérifiée ou change
   de lieu, ou quand on retire la dernière étape qui le cite (« cites »). */
function voyAlertesLevees(d,avant,apres,sur,cites){const C=[],A={},ici={},J=JSON.stringify,sans=e=>{const r=Object.assign({},e);delete r.trajet;return J(r)},
    base="jours/"+d+"/etapes/",lieu=id=>{if(id&&C.indexOf("lieux/"+id)<0)C.push("lieux/"+id)};
  for(const e of avant||[])A[e.id]=e;
  for(const e of apres||[]){ici[e.id]=1;const a=A[e.id],t=e.trajet||{},u=a&&a.trajet||{};
    if(!a||sur&&sur[e.id]||sans(a)!==sans(e)){C.push(base+e.id);if(!a||sur&&sur[e.id]||a.lieu!==e.lieu)lieu(e.lieu);if(a&&a.lieu!==e.lieu&&!(cites||{})[a.lieu])lieu(a.lieu)}
    else if(t.mn!==undefined&&t.mn!==u.mn||t.moyen!==u.moyen)C.push(base+e.id+"/trajet")}
  for(const e of avant||[])if(!ici[e.id]){C.push(base+e.id);if(!(cites||{})[e.lieu])lieu(e.lieu)}
  return C}

/* les étapes, une par une : mes ajouts, retraits et champs changés par-dessus les leurs ; l'ordre est le mien
   seulement si je l'ai changé */
function voyFusionEtapes(base,mien,leur){const J=JSON.stringify,de=L=>{const r={};for(const e of L||[])r[e.id]=e;return r},B=de(base),M=de(mien),T=de(leur);
  if(J(mien||[])===J(base||[]))return leur||[];
  const ordre=L=>(L||[]).map(e=>e.id).filter(id=>B[id]&&M[id]&&T[id]),bouge=J(ordre(mien))!==J(ordre(base)),
    garde=id=>!!(M[id]&&T[id]||M[id]&&(!B[id]||J(M[id])!==J(B[id]))||T[id]&&!M[id]&&!B[id]),
    ids=((bouge?mien:leur)||[]).map(e=>e.id).filter(garde),autre=(bouge?leur:mien)||[];
  autre.forEach((e,i)=>{if(!garde(e.id)||ids.indexOf(e.id)>=0)return;const av=autre.slice(0,i).reverse().find(x=>ids.indexOf(x.id)>=0);ids.splice(av?ids.indexOf(av.id)+1:0,0,e.id)});
  const r=ids.map(id=>M[id]&&T[id]?voyFusion(B[id]||{},M[id],T[id]):M[id]||T[id]);
  /* un trajet dont le départ a changé ne vaut plus, sauf celui que j'ai saisi */
  return voyTrajetsSurs(leur,r,"","",{}).map(e=>{const m=M[e.id];return m&&m.trajet&&J(m.trajet)!==J((B[e.id]||{}).trajet)?Object.assign({},e,{trajet:m.trajet}):e})}
function voyFusionJour(base,mien,leur){const r=voyFusion(base,mien,leur),m=voyFusion(base.meteo||{},mien.meteo||{},leur.meteo||{}),e=voyFusionEtapes(base.etapes,mien.etapes,leur.etapes);
  if(voyCles(m).length)r.meteo=m;else delete r.meteo;if(e.length)r.etapes=e;else delete r.etapes;return r}

/* ---------- relance d'import : ce qui a été fait dans l'appli reste ---------- */
/* les lieux cités par des journées gardées ne sont jamais supprimés */
function voyLieuxCites(jours){const r={};for(const d of voyCles(jours))for(const e of jours[d].etapes||[])if(e.lieu)r[e.lieu]=1;return r}

/* ---------- ajouts (406) ---------- */
function voyAjoutMax(){return{photos:20,numeros:100,texte:2000,nom:40,img:150000}}
function voyAjoutId(uid,n){return uid+"_"+(n<10?"0":"")+n}
/* un ajout relu : rien d'autre qu'un vrai JPEG intégré et des textes nettoyés */
function cleanVAjouts(L,fiche){const out=[],dates=voyDates(fiche.debut,fiche.fin),M=voyAjoutMax();
  for(const d of Array.isArray(L)?L:[]){if(!d||typeof d.id!=="string"||!/^[A-Za-z0-9_-]{1,140}$/.test(d.id)||typeof d.par!=="string"||d.par.length>128||dates.indexOf(d.jour)<0)continue;
    const r={id:d.id,par:d.par,jour:d.jour,nom:voyTexte(d.nom,M.nom),texte:voyTexte(d.texte,M.texte),cachee:d.cachee!==false,at:voyHeure(d.at)};
    if(voyIdOk(d.etape))r.etape=d.etape;
    if(voyImgOk(d.img,300000))r.img=d.img;
    if(r.cachee){if(typeof d.cacheePar==="string"&&d.cacheePar.length<=128)r.cachePar=d.cacheePar;r.cacheLe=voyHeure(d.cacheeAt)}
    if(r.img||r.texte)out.push(r)}
  return out.sort((a,b)=>a.at-b.at||(a.id<b.id?-1:1))}
/* les noms donnés par le skipper : {compte: nom} */
function voyNoms(L){const r={};for(const x of Array.isArray(L)?L:[]){const n=x&&voyTexte(x.nom,40);if(n&&typeof x.id==="string")r["u:"+x.id]=n}return r}
function voyNomAjout(a,noms){return noms&&noms["u:"+a.par]||(a.nom?a.nom+" (nom donné par la personne)":"une personne du voyage")}
/* deux envois du même contenu : la réponse s'était perdue, on ne double pas */
function voyMemeAjout(a,b){return!!a&&!!b&&a.par===b.par&&a.jour===b.jour&&(a.etape||"")===(b.etape||"")&&(a.texte||"")===(b.texte||"")&&(a.img||"")===(b.img||"")}
