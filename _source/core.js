/* =====================================================================
   core.js : fonctions pures de l'appli, sans DOM ni Firebase.
   Injecté par build_repo.py juste avant ext.js, dans la même fonction : tout ce
   qui est déclaré ici est visible du reste de l'appli.
   Testé par _source/tests/unit.js (node --test), qui charge ce fichier seul.
   Dépendances lues au moment de l'appel (définies dans app.html) :
   NAV_T, ACT_T (types d'escales et d'activités), PHOTOS, PH (photos connues).
   ===================================================================== */

/* ---------- sécurité : on ne fait confiance à aucune donnée reçue du serveur ----------
   Tout ce qui vient de Firestore (ou de la vitrine visiteur) passe par ces filtres avant
   d'être affiché : identifiants courts, liens https uniquement, images en https ou JPEG
   intégré, champs connus seulement. Un équipier malveillant ou une donnée abîmée ne peut
   donc ni injecter du HTML ni casser l'affichage. Tout nouveau champ doit être ajouté ici. */
const okId=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,64}$/.test(x);
const okUrl=x=>typeof x==="string"&&/^https:\/\/[^\s"'<>`\\]+$/.test(x);
/* Lien collé par quelqu'un (idée) : une apostrophe droite est courante (« l'île ») et désigne la même page une fois
   écrite %27. La convertir plutôt que de jeter le lien (#380) ; le reste passe par okUrl, et aucune apostrophe ne sort d'ici. */
const okLien=x=>{const u=typeof x==="string"?x.replace(/'/g,"%27"):"";return okUrl(u)?u:""};
/* Adresse tapée à la main (#385). Le clavier met parfois une majuscule (« Https:// ») : le début, quel qu'il soit, devient
   « https:// » une seule fois (ce qui répare aussi un « https://Https://… » déjà enregistré). */
function avecHttps(x){const t=String(x==null?"":x).trim();if(!t)return"";
  const u="https://"+t.replace(/^https?:\/\/(https?:\/\/)*/i,"");return u}
/* Un lieu d'OpenStreetMap liste parfois plusieurs sites (« a ; b ») : seul le premier fait un lien. */
function premierSite(x){return String(x||"").trim().split(/[;\s]+/)[0]}
/* Ancienne saisie de « Https:// » enregistrée en « https://Https://… » : réparée à la lecture, sans rien réécrire. */
function sansDouble(x){return typeof x==="string"&&/^https:\/\/https?:\/\//i.test(x)?avecHttps(x):x}
/* Ce qu'un formulaire doit enregistrer : "" (case vide), l'adresse gardée, ou null si les filtres la jetteraient
   à la lecture : le formulaire doit alors le dire et garder la saisie, jamais enregistrer sans elle. */
function lienSaisi(x){const u=avecHttps(x);return u?okLien(u)||null:""}
/* Une rando devenue « Resto & bar » garde en base sa durée, sa distance, son dénivelé, son niveau, « À prévoir »
   et son tracé : rien de cela ne s'affiche sur un resto, et tout revient si la fiche redevient une rando (#384).
   Pour l'affichage seulement : ne jamais enregistrer ce que cette fonction rend. */
function sansRando(o){if(!o||o.type!=="resto")return o;const r={...o};["dur","dist","dplus","lvl","need","path"].forEach(k=>delete r[k]);return r}
/* Découpe un texte libre en morceaux [texte, est-une-adresse] pour ne rendre touchables que les adresses https
   (« Le bon plan » d'une escale née d'une idée, #336). La ponctuation qui suit une adresse reste du texte ;
   une parenthèse reste dans l'adresse si elle s'y ouvre (pages Wikipédia). Les morceaux recollés redonnent le texte. */
function morceauxLiens(s){const t=String(s==null?"":s),out=[],re=/https:\/\/[^\s"'<>`\\«»]+/g;let fin=0,m;
  const nb=(u,c)=>u.split(c).length-1;
  while((m=re.exec(t))){let u=m[0];
    for(;;){const c=u.slice(-1);if(/[.,;:!?…]/.test(c)||(c===")"&&nb(u,")")>nb(u,"("))||(c==="]"&&nb(u,"]")>nb(u,"[")))u=u.slice(0,-1);else break}
    if(!/^https:\/\/\w/i.test(u)&&!/^https:\/\/[\u0080-\uffff]/.test(u))continue;
    if(m.index>fin)out.push([t.slice(fin,m.index),false]);
    out.push([u,true]);fin=m.index+u.length}
  if(fin<t.length)out.push([t.slice(fin),false]);
  return out}
const okImg=x=>okUrl(x)||(typeof x==="string"&&x.length<350000&&/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(x));
const okDocs=l=>(Array.isArray(l)?l:[]).filter(d=>d&&okId(d.id));
const STOP_T=["nuit","port","bain"],COK=["fond","vent","prof","large"];
/* ---------- dates du voyage (#435) ----------
   Calculées à chaque appel, jamais gardées au chargement : la 3.0.0 pourra remplacer le contenu de VOYAGE
   (sur place) par celui de la base et tout nouveau calcul suivra. Ce qui est dessiné une seule fois au chargement
   (bouton de l'accueil selon la phase, boutons de la carte détaillée) sera à redessiner à ce moment-là. Pas de
   « const X=…VOYAGE… » en tête de fichier (U435 le vérifie). Des « function » et non des constantes :
   app/infos.js s'en sert avant que ce fichier-ci ne soit déroulé. */
/* date d'un moment « AAAA-MM-JJTHH:MM », à l'heure du téléphone. Découpé à la main : « new Date(texte) » a
   longtemps varié d'un navigateur à l'autre. */
function voyageLe(t){const[a,m,j,h,n]=t.split(/\D/).map(Number);return new Date(a,m-1,j,h,n)}
function departVoyage(){return voyageLe(VOYAGE.depart).getTime()}
function finVoyage(){return voyageLe(VOYAGE.retour).getTime()}
/* identifiants des jours du voyage, dans l'ordre, et de ceux ouverts aux escales (ni l'arrivée ni le départ) */
function joursVoyage(){return VOYAGE.jours.map(j=>j.id)}
function joursEscale(){return joursVoyage().filter(d=>d!==VOYAGE.roles.premier&&d!==VOYAGE.roles.dernier)}
/* jours à option longue ; aucun : ni interrupteur, ni total, ni légende (#448) */
function joursLongs(){return VOYAGE.roles.longues||[]}
/* date d'un jour (« 2027-08-22 »), et de sa nuit : le dernier matin n'en a pas ; sinon "" */
function dateDuJour(day){const j=VOYAGE.jours.find(x=>x.id===day);return j?j.le:""}
function dateNuit(day){return day===VOYAGE.roles.dernier?"":dateDuJour(day)}
/* nom d'un jour d'après sa date (« vendredi »), et les jours où une escale se propose (« du dimanche au vendredi ») (#113) */
function nomJour(day){const t=dateDuJour(day);return t?["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"][voyageLe(t+"T12:00").getDay()]:""}
function plageEscale(){const J=joursEscale();return J.length>1?"du "+nomJour(J[0])+" au "+nomJour(J[J.length-1]):J.length?"le "+nomJour(J[0]):"entre l'arrivée et le départ"}
/* jour du voyage à une date du téléphone, qui change à minuit ; le carnet, lui, attend 4 h (cnJour) */
function jourLe(d){const n=x=>String(x).padStart(2,"0"),le=d.getFullYear()+"-"+n(d.getMonth()+1)+"-"+n(d.getDate()),j=VOYAGE.jours.find(x=>x.le===le);return j?j.id:""}
/* « 21 – 28 août 2027 », « 28 août – 4 septembre 2027 », « 30 décembre 2027 – 2 janvier 2028 » (#315, #448) */
function periode(a,b,sep){const M=["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
  const[A,B]=[a,b].map(t=>t.split("-").map(Number)),an=A[0]!==B[0];
  return A[2]+(an||A[1]!==B[1]?" "+M[A[1]-1]:"")+(an?" "+A[0]:"")+" "+sep+" "+B[2]+" "+M[B[1]-1]+" "+B[0]}
function periodeVoyage(sep){const J=VOYAGE.jours;return periode(J[0].le,J[J.length-1].le,sep)}
/* le jour d'une idée (#316) : une escale se propose entre l'arrivée et le départ, une simple idée n'importe quel jour du voyage */
const jourIdee=(stop,day)=>(stop?joursEscale():joursVoyage()).includes(day)?day:"";
/* un texte reste un texte, un nombre le devient ; tout le reste (objet, liste, vrai/faux) est vidé */
const txtOf=v=>typeof v==="string"?v:typeof v==="number"&&isFinite(v)?String(v):"";
const numOf=v=>typeof v==="number"&&Math.abs(v)<=864e13?v:0; /* au-delà, ce n'est plus une date */
const okVotes=v=>v&&typeof v==="object"&&!Array.isArray(v)?v:{};
const P_STR=["name","short","when","pitch","desc","moor","serv","tip","warn","navily","dur","dist","dplus","from","need","day","near","lvl","ph"];
function cleanProg(src){const out={};if(!src||typeof src!=="object")return out;
  for(const id in src){const p=src[id];if(!okId(id)||!p||typeof p!=="object")continue;const q={};
    for(const k in p){const v=p[k];
      if(k==="la"||k==="lo"){if(typeof v==="number"&&isFinite(v))q[k]=v}
      else if(k==="star"||k==="_del"||k==="prop"){q[k]=v?1:0}
      else if(k==="cok"){if(Array.isArray(v))q[k]=COK.filter(x=>v.includes(x))}
      else if(k==="type"){if(NAV_T.includes(v)||ACT_T.includes(v))q[k]=v}
      else if(k==="rep"){if(okId(v))q[k]=v} /* nuit que cette escale a remplacée */
      else if(k==="span"){if(typeof v==="number"&&v>0&&v<50)q[k]=v}
      else if(k==="path"){if(Array.isArray(v)&&v.every(a=>Array.isArray(a)&&a.length===2&&a.every(n=>typeof n==="number"&&isFinite(n))))q[k]=v}
      else if(k==="maj"){if(numOf(v)>0)q[k]=v} /* date du dernier changement du skipper (#275) */
      else if(P_STR.includes(k)&&typeof v==="string")q[k]=v}
    if(q.ph&&!PHOTOS[q.ph]&&!PH[q.ph]&&!okUrl(q.ph))q.ph="";
    if(q.navily)q.navily=okLien(sansDouble(q.navily)); /* apostrophe gardée, comme pour une idée (#385) */
    if(q.near&&!okId(q.near))q.near="";
    if(q.lvl&&!["Facile","Moyen","Sportif"].includes(q.lvl))q.lvl="";
    out[id]=q}
  return out}
/* Firestore refuse un tableau dans un tableau, et la valeur undefined. Renvoie ce qui cloche, ou "" :
   le mode démo s'en sert pour refuser ce que la vraie base refuserait. */
function fsProblem(v,inArr){
  if(v===undefined)return"valeur absente (undefined)";
  if(Array.isArray(v)){if(inArr)return"tableau dans un tableau";for(const x of v){const e=fsProblem(x,true);if(e)return e}return""}
  if(v&&typeof v==="object")for(const k in v){const e=fsProblem(v[k],false);if(e)return e}
  return""}
/* Fusion comme Firestore (set avec merge) : les objets simples se complètent, le reste (tableau,
   nombre, null) est remplacé. Sert au mode démo, qui doit se comporter comme la vraie base. */
function mergeDeep(o,v){const map=x=>!!x&&typeof x==="object"&&!Array.isArray(x),r={...(map(o)?o:{})};
  for(const k in v)r[k]=map(v[k])&&Object.keys(v[k]).length?mergeDeep(r[k],v[k]):v[k];return r}
/* Journée telle qu'on l'enregistre : les horaires [[heure, quoi]] de l'appli deviennent horaires:[{h,x}].
   Nom de champ nouveau exprès : un téléphone resté sur une ancienne version l'ignore et garde le
   déroulé d'origine, au lieu d'en afficher un vide. */
function packDay(d){const{tl,...r}=d||{};if(tl)r.horaires=tl.map(([h,x])=>({h:String(h),x:String(x)}));return r}
function cleanDays(src){const out={};if(!src||typeof src!=="object")return out;
  for(const id in src){const d=src[id];if(!okId(id)||!d||typeof d!=="object")continue;const q={};
    if(typeof d.t==="string")q.t=d.t;
    const s=v=>String(v==null?"":v),h=Array.isArray(d.horaires)?d.horaires:d.tl; /* tl : ancienne forme du mode démo */
    if(Array.isArray(h))q.tl=h.filter(r=>r&&typeof r==="object").map(r=>Array.isArray(r)?[s(r[0]),s(r[1])]:[s(r.h),s(r.x)]);
    if(Array.isArray(d.seq))q.seq=d.seq.filter(okId);
    if(Array.isArray(d.ordre))q.ordre=d.ordre.filter(okId);
    if(numOf(d.maj)>0)q.maj=d.maj;
    out[id]=q}
  return out}
const GENRES_IDEE=["mouillage","plage","resto","bar","rando","visite","autre"]; /* les clés d'ICAT (ext/phases.js), vérifiées par U2240 */
function cleanIdeas(l){return okDocs(l).filter(i=>typeof i.la!=="number"||isFinite(i.la)).map(({from,catAvant,...i})=>({...i,
  ...(STOP_T.includes(i.stop)&&GENRES_IDEE.includes(catAvant)?{catAvant}:{}), /* #224 : le genre d'avant l'escale */t:txtOf(i.t),note:txtOf(i.note),cat:typeof i.cat==="string"?i.cat:"autre",
  ...(i.ex===undefined?{}:{ex:okId(i.ex)?i.ex:""}),near:okId(i.near)?i.near:"",url:okLien(sansDouble(i.url)),img:okImg(i.img)?i.img:"",imgc:typeof i.imgc==="string"?i.imgc.slice(0,160):"",
  la:typeof i.la==="number"&&typeof i.lo==="number"&&isFinite(i.lo)?i.la:null,lo:typeof i.lo==="number"?i.lo:null,
  likes:okVotes(i.likes),nons:okVotes(i.nons),stop:STOP_T.includes(i.stop)?i.stop:"",day:jourIdee(STOP_T.includes(i.stop)?i.stop:"",i.day),by:okId(i.by)?i.by:null,prog:okId(i.prog)?i.prog:null,del:typeof i.del==="number"&&isFinite(i.del)&&i.del>0?i.del:0}))}
/* Listes, votes, résas, annonces et réglages (#145) : une ligne sans texte est ignorée, un champ du
   mauvais type est vidé, le reste de l'onglet s'affiche. */
function cleanBring(l){return okDocs(l).map(b=>({...b,t:txtOf(b.t),who:okId(b.who)?b.who:null,by:okId(b.by)?b.by:null,at:numOf(b.at)})).filter(b=>b.t)}
/* les choix ne sont jamais retirés : un vote désigne son choix par sa place dans la liste */
function cleanPolls(l){return okDocs(l).map(p=>({...p,q:txtOf(p.q),opts:(Array.isArray(p.opts)?p.opts:[]).map(txtOf),votes:okVotes(p.votes),by:okId(p.by)?p.by:null,at:numOf(p.at),closed:p.closed===true})).filter(p=>p.q)}
const DOC_STR=["cat","who","t","when","ref","tel","url","note"];
/* notes d'une escale (#144) : un document par personne et par escale. L'identifiant doit être exactement
   <équipier>_<escale>, sinon quelqu'un pourrait avoir deux notes, ou signer pour un autre par erreur. */
function cleanNotes(l){return okDocs(l).filter(n=>okId(n.by)&&okId(n.s)&&n.id===n.by+"_"+n.s).map(n=>({id:n.id,s:n.s,by:n.by,t:txtOf(n.t).trim().slice(0,400),at:numOf(n.at)})).filter(n=>n.t)}
/* ---------- accueil : l'invitation, les rubriques, ce qui est nouveau (#143, #280, #538) ---------- */
/* L'arborescence du voyage (#545) : les rubriques, dans l'ordre, et leurs pages (deux niveaux au plus). La même liste sert
   au sommaire de l'accueil, au menu et à la porte des pages (ouvrePage) : ce qui n'y est pas ne s'ouvre pas.
   « à bord » : toujours là, remonté en tête à 7 jours du départ et pendant (choix de François). Un visiteur ne voit
   que ce qu'il avait déjà ; « ferme » (pas encore entré) : la sécurité seule, sans « Notre bateau » (#535). */
function arbre({phase,joursAvant,vis,ferme}){
  const E=(k,i,t,...p)=>({k,i,t,pages:p.filter(Boolean).map(([id,t])=>({id,t}))});
  const secu=E("secu","🛟","Sécurité",["urg","Urgences"],["reflex","Réflexes"],["regles","Règles"],["vhf","VHF"],!ferme&&!vis&&["nbateau","Notre bateau"]);
  if(ferme)return[secu];
  const vols=E("vols","✈️",vis?"Trajet":"Trajet et résas",["voyage","Trajet"],!vis&&["resas","Résas & infos"],!vis&&["budget","Budget"]),
    bateau=E("bateau","⛵","Le bateau",["bateau","Le bateau"]),sac=E("sac","🎒","Mon sac",["sac","Ma liste"],!vis&&["apporte","Qui apporte"]),
    abord=E("abord","🧭","À bord",["meteo","Météo"],["rythme","Mouillages & ports"],["eau","Eau & courses"],!vis&&["carnet","Carnet"]),
    crew=E("crew","👥","Qui vient",["crew","Qui vient"]),idees=E("idees","💡","Idées",["idees","Idées"]),jeux=E("quiz","🎲","Jeux",["jeux","Jeux"]);
  const bientot=phase!=="trip"&&phase!=="after"&&joursAvant<=7; /* phase absente ou "prep", "soon" : avant le départ */
  let L=phase==="trip"?[abord,secu,crew,bateau,vols,idees,jeux,sac]:phase==="after"?[abord,crew,vols,bateau,idees,secu,jeux,sac]:[vols,bateau,crew,idees,sac,abord,secu,jeux];
  if(vis)L=(phase==="trip"?[abord,secu,bateau,vols,sac]:[vols,bateau,sac,abord,secu]);
  if(bientot)L=[abord,...L.filter(x=>x!==abord)];
  return L}
/* Le sommaire de l'accueil (#538) : les rubriques de l'arborescence, avec leurs petits textes. */
function rubriques({phase,joursAvant,vis,qui,sac,votes,equipage,nouv,quiz}){
  const R=(k,i,t,s)=>({k,i,t,s:s||""});
  const sous={secu:"que faire, VHF",crew:equipage?equipage+" à bord":"",quiz:quiz?"à toi de jouer":"",
    idees:votes?votes+(votes>1?" votes":" vote")+" à donner":"",sac:sac&&!vis?sac[0]+" sur "+sac[1]:""};
  const L=arbre({phase,joursAvant,vis}).map(e=>R(e.k==="idees"?(votes?"votes":"idee"):e.k,e.i,e.t,sous[e.k]));
  if(vis)return L;
  if(qui)L.unshift(R("qui","👋","Qui es-tu ?"));
  if(nouv&&phase!=="trip")L.push(R("vu","🆕",nouv+(nouv>1?" nouveautés":" nouveauté")));
  return L}
/* Quel accueil montrer (#479) ? L : les voyages de ce téléphone qui ne sont pas rangés en historique, sous la
   forme {ici, fin} ; fini : la croisière ouverte est terminée. Un autre voyage sans date connue compte comme à venir.
   "rien" : ni lien, ni voyage gardé, ni second voyage. "passes" : plus aucun voyage à venir. "" : l'accueil habituel. */
function accueilMode({vis,seul,garde,seconds,essai,historique,L,auj,fini}){if(vis)return"";
  if(seul&&!garde&&!seconds&&!essai)return"rien";
  if(historique)return""; /* le skipper d'une croisière rangée garde son accueil (#407) */
  if(L.some(v=>v.ici?!fini:!v.fin||v.fin>=auj))return"";
  return(seul?garde:L.length>0)?"passes":""}
/* Le grand cadre de l'accueil : le quiz tant que des réponses peuvent compter, sinon proposer une idée.
   Rien après le départ, ni tant que le quiz n'est pas reçu : on inviterait à tort à jouer. */
function accInvite({ouvert,recu,compte,reste}){return!ouvert||!recu?null:compte&&reste>0?"quiz":"idee"}
const vuIds=tout=>Object.keys(tout).flatMap(c=>tout[c].map(x=>c+":"+x.id));
/* ajouts des autres jamais vus sur ce téléphone, les plus récents d'abord */
function nouveautes(tout,vus,me){const V=new Set(vus);
  return Object.keys(tout).flatMap(c=>tout[c].filter(x=>x.by!==me&&!V.has(c+":"+x.id)).map(x=>({c,id:x.id,by:x.by,t:c==="polls"?x.q:x.t,at:x.at}))).sort((a,b)=>b.at-a.at)}
/* texte posé sur une couleur (#142) : blanc si le contraste atteint 4,5, sinon foncé */
function lum(h){const v=[1,3,5].map(i=>{const x=parseInt(h.slice(i,i+2),16)/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]}
function contraste(a,b){const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
/* fonctions, pas constantes : l'écran s'en sert avant que ce fichier soit lu */
function texteSur(c){return/^#[0-9a-f]{6}$/i.test(c)&&contraste("#ffffff",c)<4.5?"#06202f":"#ffffff"}
function cleanDocs(l){return okDocs(l).map(d=>{const o={...d,by:okId(d.by)?d.by:null,at:numOf(d.at)};DOC_STR.forEach(k=>o[k]=txtOf(d[k]));return o}).filter(d=>d.t)}
/* Ordre de « Résas & infos » (#526) : les lignes datées d'abord, par date et heure ; les autres ensuite, dans l'ordre
   d'ajout. Pas de caractère bouche-trou : localeCompare range « ~ » avant les chiffres. */
function triResas(l){const q=x=>/^\d{4,}-\d\d-\d\d/.test(x.when||"")?x.when:"";
  return l.slice().sort((a,b)=>!q(a)-!q(b)||q(a).localeCompare(q(b))||(a.at||0)-(b.at||0))}
function cleanNews(l){return okDocs(l).map(n=>({...n,t:txtOf(n.t),at:numOf(n.at)})).filter(n=>n.t)}
function cleanConf(l){return okDocs(l).map(c=>({...c,vk:okId(c.vk)?c.vk:null,off:!!c.off}))}
/* Ce qu'un visiteur reçoit d'une idée : jamais le crédit d'une photo prise par l'équipage, car
   c'est le prénom de son auteur (#157). Les crédits des photos publiées ailleurs restent. */
const visCredit=(img,c)=>String(img||"").startsWith("data:")?"":c||"";
/* Lien visiteur (#256) : une photo prise par l'équipage (data:) ne sort pas, on peut y reconnaître des
   gens. À sa place, une photo d'exemple libre de droits, désignée par sa clé « ex » (liste « exemples »,
   donnees/photos.js), toujours la même pour une idée. Sert à la publication et à la lecture : une
   ancienne vitrine qui contient encore des photos ne les montre plus. */
function photoVisiteur(i,exemples){const perso=String(i.img||"").startsWith("data:");
  const k=exemples.includes(i.ex)?i.ex:perso&&exemples.length?exemples[[...String(i.id)].reduce((a,c)=>a+c.charCodeAt(0),0)%exemples.length]:"";
  return k||perso?{img:"",ex:k,imgc:""}:{img:i.img||"",ex:"",imgc:visCredit(i.img,i.imgc)}}
/* Une idée supprimée n'est pas effacée : elle porte « del » (date) et se range dans « Écartés ». */
function splitIdeas(l){return{on:l.filter(i=>!i.del),out:l.filter(i=>i.del).sort((a,b)=>b.del-a.del)}}

/* ---------- programme modifié (#275) ----------
   Chaque changement du skipper porte sa date (maj). Ce qu'on a vu se retient par changement
   (« dossier:id:maj »), pas par date : un changement fait hors ligne arrive avec une vieille heure. */
const MAJ_TUS=["cok","prop","rep","maj"]; /* coches et champs internes : pas un changement du programme */
const vide=v=>v==null||v===""||v===0||v===false;
const memeValeur=(a,b)=>vide(a)&&vide(b)||(typeof a==="boolean"||typeof b==="boolean"?!!a===!!b:JSON.stringify(a)===JSON.stringify(b));
/* ce qu'on enregistre change-t-il quelque chose à ce qui était affiché ? */
function majUtile(avant,patch){return Object.keys(patch).some(k=>!MAJ_TUS.includes(k)&&!memeValeur(avant&&avant[k],patch[k]))}
function majCles(prog,days){const de=(c,src)=>Object.keys(src).filter(id=>src[id].maj).map(id=>({k:c+":"+id+":"+src[id].maj,c,id,at:src[id].maj}));
  return de("prog",prog).concat(de("days",days))}
/* changements jamais vus sur ce téléphone, de moins de 30 jours, le plus récent d'abord */
function majNonVues(cles,vus,now){const V=new Set(vus);return cles.filter(x=>!V.has(x.k)&&now-x.at<=30*864e5).sort((a,b)=>b.at-a.at)}
/* journée d'un spot, même supprimé : listes = {jour:[ids]} du plus sûr au moins sûr, sinon le jour noté sur sa fiche */
function jourSpot(id,listes,noms){for(const L of listes)for(const d in L)if((L[d]||[]).includes(id))return d;return noms.find(n=>joursVoyage().includes(n))||""}
/* « mardi 8 h », « mardi 8 h 05 » ; au-delà de six jours, la date */
function quandMaj(at,now){const d=new Date(at),h=d.getHours()+" h"+(d.getMinutes()?" "+String(d.getMinutes()).padStart(2,"0"):"");
  return now-at<6*864e5?["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"][d.getDay()]+" "+h:
    "le "+d.getDate()+" "+["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"][d.getMonth()]+" à "+h}

/* ---------- annonces du skipper ----------
   list : annonces triées de la plus récente à la plus ancienne. seen = {old, L} :
   old = date de la dernière annonce vue avec l'ancien système (v1.10, une seule date),
   L = dates des annonces marquées « OK, vu » une par une (v1.11+). Une annonce de plus
   de 30 jours n'est plus montrée sur l'accueil. */
function unreadNews(list,seen,now){return list.filter(n=>n.at>seen.old&&!seen.L.includes(n.at)&&now-n.at<=30*864e5)}

/* ---------- recette ----------
   En recette, les données vont sous trips/rec_<clé> : même ouverte avec le vrai lien
   d'invitation, la recette ne lit ni n'écrit jamais les données de l'équipage. */
function tripPath(k,rec){return rec?"rec_"+k:k}
/* Rôle skipper (v1.15). Dès qu'un propriétaire (compte Google) est enregistré pour le voyage,
   lui seul est skipper : les anciens appareils « skipper par code » redeviennent équipiers.
   Tant qu'il n'y en a pas, l'ancien mode par code reste valable, pour basculer sans se bloquer.
   owner : uid du propriétaire, null s'il n'y en a pas, undefined si on n'a pas pu le lire
   (hors ligne sans copie) : on garde alors l'état connu de l'appareil (wasSk). */
function skRole(o){if(o.owner===undefined)return o.wasSk?"keep":"no";if(o.owner)return o.owner===o.uid?"owner":"no";return o.device?"code":"no"}

/* Ce que le journal garde d'une connexion Google ratée (#534) : le code seul, jamais le message (il peut citer
   une adresse). Tout ce qui ne ressemble pas à un code est remplacé par « inconnue ». */
function googleRate(code){const c=typeof code==="string"&&/^(auth\/)?[a-z][a-z-]{0,48}$/.test(code)?code.replace("auth/",""):"inconnue";return"connexion Google ratée "+c}

/* ---------- prénom (#346) ---------- */
/* Faut-il demander qui on est ? Pas de prénom sur ce téléphone, ou l'équipage est arrivé sans ma fiche (retirée par
   le skipper). Tant qu'il n'est pas arrivé, un prénom gardé sur le téléphone suffit : sinon un réseau lent le redemanderait. */
function sansPrenom(me,recu,crew){return!me||(!!recu&&!crew.some(m=>m.id===me&&m.name))}
/* La présentation de la première ouverture : une fois par téléphone et par voyage, pour qui est relié et n'a jamais
   donné de prénom. Ni visiteur, ni personne sans lien. */
function doitPresenter({vis,tk,me,vu}){return!vis&&!!tk&&!me&&!vu}

/* ---------- textes ---------- */
/* Le même bonjour pour tout le monde : « Bonjour » suivi du prénom. */
function hello(n){return"Bonjour "+String(n||"").trim()+" !"}
/* Identifiant d'équipier tiré du prénom (« Léa » → « lea »). rid() vient de ext.js : appelé seulement si le prénom ne donne rien. */
const slug=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,30)||"m"+rid(4);
/* Translittération grec → latin pour les noms de lieux renvoyés par OpenStreetMap
   (« Ταβέρνα » → « Taverna »). Les digrammes (ου, μπ…) passent avant les lettres seules. */
const GRK={"ου":"ou","αι":"ai","ει":"ei","οι":"oi","αυ":"av","ευ":"ev","μπ":"b","ντ":"nt","γκ":"g","γγ":"ng","θ":"th","χ":"ch","ψ":"ps","ξ":"x","α":"a","β":"v","γ":"g","δ":"d","ε":"e","ζ":"z","η":"i","ι":"i","κ":"k","λ":"l","μ":"m","ν":"n","ο":"o","π":"p","ρ":"r","σ":"s","ς":"s","τ":"t","υ":"y","φ":"f","ω":"o"};
function latin(t){t=String(t||"");if(!/[\u0370-\u03ff\u1f00-\u1fff]/.test(t))return t;
  const n=t.normalize("NFD").replace(/[\u0300-\u036f]/g,"");let o="";
  for(let i=0;i<n.length;){const two=n.slice(i,i+2).toLowerCase(),one=n[i].toLowerCase();let r=null,k=1;
    if(GRK[two]){r=GRK[two];k=2}else if(GRK[one])r=GRK[one];
    if(r==null){o+=n[i];i++;continue}
    const up=n[i]!==n[i].toLowerCase();o+=up?r[0].toUpperCase()+r.slice(1):r;i+=k}
  return o.replace(/\bPerifereiaki Enotita\b|\bDimotiki Enotita\b|\bDimos\b|\bKoinotita\b/g,"").replace(/\s+/g," ").trim()}

/* ---------- position GPS ----------
   La position n'est jamais enregistrée ni envoyée : ces fonctions ne font que calculer. */
/* distance en milles marins entre deux points [latitude, longitude] (à vol d'oiseau) */
function distNm(a,b){const r=Math.PI/180,x=Math.sin((b[0]-a[0])*r/2),y=Math.sin((b[1]-a[1])*r/2);return 2*3440.1*Math.asin(Math.sqrt(x*x+Math.cos(a[0]*r)*Math.cos(b[0]*r)*y*y))}
/* Texte sous la carte. cible = escale choisie, sinon la plus proche des escales. Au-delà de
   60 MN on est hors de la zone : une distance n'aurait pas de sens pour la navigation. */
function gpsInfo(pos,stops,selId){const here=[pos.la,pos.lo],L=stops.map(o=>({o,d:distNm(here,[o.la,o.lo])})).sort((a,b)=>a.d-b.d);
  if(!L.length||L[0].d>60)return{far:true,text:"Tu es loin de la zone de la croisière."};
  const t=L.find(x=>x.o.id===selId)||L[0],nom=t.o.short||t.o.name;
  if(t.d<0.15)return{far:false,id:t.o.id,text:"Tu es à "+nom+"."};
  const min=Math.round(t.d/VOYAGE.noeuds*60/5)*5,dur=min<5?"moins de 5 min":min<60?"≈ "+min+" min":"≈ "+Math.floor(min/60)+" h"+(min%60?" "+String(min%60).padStart(2,"0"):"");
  return{far:false,id:t.o.id,text:nom+" à "+t.d.toFixed(1).replace(".",",")+" MN à vol d'oiseau, "+dur+" à "+String(VOYAGE.noeuds).replace(".",",")+" nœuds"}}

/* Position telle qu'elle se dit à la radio : degrés et minutes décimales (#146). L'arrondi se fait
   sur le total des dixièmes de minute, pour ne jamais dire « 60,0' ». */
function radioPos(la,lo){
  const un=(v,n,pos,neg)=>{const t=Math.round(Math.abs(v)*600),d=Math.floor(t/600),m=((t-d*600)/10).toFixed(1).replace(".",",");
    return String(d).padStart(n,"0")+"° "+m.padStart(4,"0")+"' "+(v<0?neg:pos)};
  return un(la,2,"Nord","Sud")+", "+un(lo,3,"Est","Ouest")}

/* ---------- âge d'une prévision météo (#138) ----------
   t et now en millisecondes. « old » après 24 h : on ne rassure plus avec elle. */
function metAge(t,now){const d=new Date(t),old=!(now-t<864e5); /* passé un jour, « mardi » seul tromperait */
  return{old,text:"reçue "+d.toLocaleDateString("fr-FR",old?{weekday:"long",day:"numeric",month:"long"}:{weekday:"long"})+" à "+d.getHours()+" h "+String(d.getMinutes()).padStart(2,"0")}}

/* ---------- 👍 sur le programme ----------
   Un document par équipier (envies/<son identifiant>) : {s:[identifiants d'escales]}. Chacun
   n'écrit que le sien, deux personnes ne s'écrasent donc jamais. */
function cleanEnvies(l){const ids=a=>Array.from(new Set((Array.isArray(a)?a:[]).filter(okId))).slice(0,100);return okDocs(l).map(d=>({id:d.id,s:ids(d.s),r:ids(d.r)}))}
/* qui veut cette escale, parmi les équipiers encore inscrits */
function envyWho(envies,id,crewIds){return envies.filter(d=>(!crewIds||crewIds.includes(d.id))&&d.s.includes(id)).map(d=>d.id)}
/* « à retirer » (champ r du même document) : qui voudrait enlever cette escale */
function outWho(envies,id,crewIds){return envies.filter(d=>(!crewIds||crewIds.includes(d.id))&&(d.r||[]).includes(id)).map(d=>d.id)}

/* ---------- équipier retiré (#370) ----------
   Les votes et les pouces sont gardés par identifiant de personne. On ne compte que ceux des personnes de la
   liste, à l'affichage seulement : rien n'est effacé, elle les retrouve en revenant. ids null : liste pas encore
   sûre, on compte tout (jamais de totaux remis à zéro au démarrage ou hors ligne). */
function voixPresentes(voix,ids){const o=voix||{};return ids?Object.fromEntries(Object.entries(o).filter(([k])=>ids.includes(k))):o}
/* qui s'occupe d'un objet : personne si elle n'est plus dans la liste, l'objet redevient libre */
const porteurPresent=(who,ids)=>who&&(!ids||ids.includes(who))?who:null;

/* ---------- abri de la nuit ----------
   sect = [de, à] en degrés : d'où vient le vent qui entre dans le mouillage (peut passer par 0).
   La nuit va de 18 h à 8 h le lendemain (heures locales, comme les prévisions reçues).
   Seuil : 12 nœuds établis ou 20 en rafales depuis ce secteur. covered = la prévision touche
   cette nuit ; complete = elle donne le vent à chacune de ses heures (sinon pas de « tout va bien »). */
const inSector=(d,s)=>s[0]<=s[1]?d>=s[0]&&d<=s[1]:d>=s[0]||d<=s[1];
/* la nuit du « date » est finie à 8 h le lendemain, heure du voyage : la même borne que nightRisk (#213) */
function nuitPassee(date,maintenant){return!!date&&maintenant>Date.parse(date+"T08:00:00"+VOYAGE.decalage)+864e5}
function nightRisk(h,date,sect,from){const next=new Date(Date.parse(date+"T12:00:00Z")+864e5).toISOString().slice(0,10);
  let covered=false,worst=null,heures=0;
  ((h&&h.time)||[]).forEach((t,i)=>{const d=t.slice(0,10),hr=+t.slice(11,13);if(!((d===date&&hr>=18)||(d===next&&hr<=8)))return;covered=true;
    if(!(from&&t.slice(0,13)<from)&&[h.wind_speed_10m,h.wind_gusts_10m,h.wind_direction_10m].every(x=>typeof(x&&x[i])==="number"))heures++;
    const kn=h.wind_speed_10m[i]||0,g=h.wind_gusts_10m[i]||0;
    if(inSector(h.wind_direction_10m[i],sect)&&(kn>=12||g>=20)&&(!worst||g>worst.gust))worst={kn:Math.round(kn),gust:Math.round(g),hour:hr}});
  /* toute la nuit, ou ce qu'il en reste quand elle est commencée (from, « AAAA-MM-JJTHH » heure grecque) */
  let reste=0;for(let k=18;k<=32;k++)if(!from||(k<24?date+"T"+k:next+"T"+String(k-24).padStart(2,"0"))>=from)reste++;
  return{covered,worst,complete:reste>0&&heures>=reste,...(reste?{}:{passed:true})}}
/* Une réponse météo sans aucune valeur de vent ne remplace pas la prévision gardée. */
const metOk=a=>!!(a&&a.hourly&&Array.isArray(a.hourly.time)&&a.hourly.time.length&&['wind_speed_10m','wind_gusts_10m','wind_direction_10m'].every(k=>Array.isArray(a.hourly[k]))&&a.hourly.wind_speed_10m.some(x=>typeof x==="number"));
/* La mer a-t-elle répondu ? Sans une seule hauteur de vagues, c'est « absente », pas « calme » (#170). */
const seaOk=m=>!!(m&&m.hourly&&Array.isArray(m.hourly.time)&&Array.isArray(m.hourly.wave_height)&&Array.isArray(m.hourly.sea_surface_temperature)&&m.hourly.wave_height.some(x=>typeof x==="number"));
/* Prévision gardée assez fraîche pour ne pas redemander ? Sans la mer, 2 minutes seulement. */
const metFresh=(c,now,maxAge)=>!!c&&now-c.t<(seaOk(c.m)?maxAge:Math.min(maxAge,2*60e3));
/* Journée dont on dort la nuit ici (#175) : c'est le programme qui le dit, pas le jour écrit sur la
   fiche. Deux nuits au même endroit : la première qui n'est pas finie. past(id) : nuit déjà passée. */
function sleepDay(days,id,past){const L=days.filter(d=>d.id!==VOYAGE.roles.dernier&&d.night===id).map(d=>d.id);return L.find(d=>!past(d))||L[L.length-1]||null}
/* ---------- que faire d'une liste reçue (#137) ----------
   sure : le serveur a confirmé (seul cas qui autorise à modifier). take : on l'affiche. Une liste
   vide venue de la seule copie de la base n'efface pas le programme gardé. */
function progDecide(n,cache,sure,kept){const s=!!(sure||!cache);return{sure:s,take:!!(n||s||!kept)}}

/* ---------- choix d'un vote (#472) ----------
   Un choix par ligne, huit au plus. Le même écrit deux fois (majuscules et espaces à part) partagerait les voix :
   le premier est gardé, tel qu'il est écrit. */
function choixVote(t){const vus=new Set();return String(t||"").split("\n").map(x=>x.trim().replace(/\s+/g," ")).filter(x=>{
  const c=x.normalize("NFC").toLocaleLowerCase("fr");if(!x||vus.has(c))return false;vus.add(c);return true}).slice(0,8)}

/* ---------- lien d'invitation collé ----------
   Rend la clé du voyage (et le code skipper) d'un lien ou d'un message qui le contient. Les
   voyages d'essai de la recette ont un tiret dans leur clé (« essai-… »). */
function parseInvite(v){const get=n=>{const m=String(v||"").match(new RegExp("[#&]"+n+"=([a-z0-9_-]+)","i"));return m?m[1].replace(/[-_]+$/,""):""};
  const k=get("k"),i=get("i");return k?{k,s:get("s"),...(i?{i}:{})}:null}
/* ---------- entrée avec Google (#535) ----------
   Que faire à l'ouverture ? porte : « off », « prepare », « on », « absente » ou « inconnue » (hors ligne). membre :
   true, false ou null (pas de réponse). On ne ferme que sur une réponse : hors ligne, la copie du téléphone reste lisible.
   « refus » : retiré. « connexion » : il faut Google. « inscrire » : connecté, pas encore inscrit. « rien ». */
function porteSuite({porte,google,membre,banni,proprio}){
  if(proprio||porte==="off"||porte==="absente"||porte==="inconnue")return"rien";
  if(banni)return"refus";
  if(!google)return porte==="on"?"connexion":"rien";
  return membre===false?"inscrire":"rien"}
/* Les messageries qui ouvrent les liens dans leur propre navigateur, où Google refuse souvent de se connecter.
   WhatsApp ne se reconnaît pas. */
function dansMessagerie(ua){return/FBAN|FBAV|Instagram|\bLine\//.test(String(ua||""))}
/* La page atteinte quand le doigt lâche (0 = la première, n pages) : la voisine si le geste a passé 22 % de la
   largeur, ou s'il a été vif ; sinon on revient. */
function porteArrivee(page,dx,dt,largeur,n){const passe=Math.abs(dx)>largeur*.22||Math.abs(dx)>30&&Math.abs(dx)/Math.max(1,dt)>.35;
  return Math.max(0,Math.min(n-1,page+(passe?(dx<0?1:-1):0)))}
/* La page d'ouverture (#548) : « charge » (bouton grisé), « entrer », ou quand le réseau manque ou traîne plus de cinq
   secondes, « hors » si quelqu'un est déjà entré sur ce téléphone, « premiere » sinon. Jamais bloquée. */
function ouvertureEtat({ms,su,reseau,deja}){const hors=deja?"hors":"premiere";return!reseau?hors:su?"entrer":ms>=5000?hors:"charge"}
/* L'intro sans lien (#546) : jamais vue, pas de prénom, et aucun voyage sur ce téléphone, ni passé gardé, ni second,
   ni lien de voyage passé en cours d'ouverture. */
function introSansLien({vis,tk,me,vu,recette,sk,recu,passes,voy}){return!me&&!vu&&!passes&&!voy&&pasRelie({vis,tk,recette,sk,recu})}
/* Les fiches de l'entrée (inscrits, retirés, demandes) : une adresse et un prénom, bornés ; le reste est écarté. */
function porteFiches(L){return(Array.isArray(L)?L:[]).filter(x=>x&&typeof x.a==="string"&&x.a&&x.a.length<=254).map(x=>({id:String(x.id||x.uid||"").slice(0,128),a:x.a,n:typeof x.n==="string"?x.n.slice(0,40):""}))}
/* « Déjà dans tes équipages » : les adresses que le skipper connaît et qui n'ont pas encore accès au voyage v.
   acces : tous les accès donnés [{v,a,n}] ; membres : les inscrits de la croisière (fiches filtrées par porteFiches) ;
   titres : {id de voyage : titre} ; ecarter : adresses à ne pas proposer (la sienne, les demandes en attente).
   Rend [{a,n,ou:[titres]}], par prénom puis adresse. Une adresse n'y est qu'une fois, sans égard à la casse. */
function voyConnus(v,acces,membres,titres,ecarter){const net=a=>String(a||"").trim().toLowerCase(),non=new Set((ecarter||[]).map(net)),par=new Map();
  for(const x of acces||[])if(x.v===v)non.add(net(x.a));
  const ajoute=(a,n,ou)=>{a=net(a);if(!a||non.has(a))return;const p=par.get(a)||{a,n:"",ou:[]};if(!p.n&&n)p.n=String(n).slice(0,40);if(ou&&p.ou.indexOf(ou)<0)p.ou.push(ou);par.set(a,p)};
  for(const x of acces||[])ajoute(x.a,x.n,titres&&titres[x.v]);
  for(const m of membres||[])ajoute(m.a,m.n,"Croisière à venir");
  return[...par.values()].sort((x,y)=>(x.n||x.a).localeCompare(y.n||y.a,"fr"))}
/* Entrer sans lien (#551). Les désignations lues en base (attendus/) → [{k, cle, t, v, p}], celles de ce côté seulement :
   la recette n'a que les clés « rec_ », la vraie appli jamais. k : la clé de la base ; cle : celle du lien, sans « rec_ ». */
function attendusMiens(L,rec){return(Array.isArray(L)?L:[]).filter(x=>x&&typeof x.k==="string"&&/^(rec_)?[A-Za-z0-9-]{1,64}$/.test(x.k)&&/^rec_/.test(x.k)===!!rec&&(x.t==="k"||x.t==="w"))
  .map(x=>({k:x.k,cle:x.k.replace(/^rec_/,""),t:x.t,v:typeof x.v==="string"?x.v.slice(0,80):"",p:String(x.p||"").slice(0,128)}))}
/* Les désignations d'une croisière pour son skipper : [{a, n}], sans ceux qui sont déjà entrés (membres) ni les retirés. */
function attendusRestants(L,k,membres,bannis){const dedans=new Set((membres||[]).concat(bannis||[]).map(x=>x.a));
  return porteFiches((Array.isArray(L)?L:[]).filter(x=>x&&x.k===k&&!dedans.has(x.a))).sort((a,b)=>(a.n||a.a).localeCompare(b.n||b.a,"fr"))}
/* Un mail tout prêt, les adresses en copie cachée : personne ne voit celles des autres. */
function voyMailto(adresses,objet,corps){return"mailto:?bcc="+(adresses||[]).map(a=>encodeURIComponent(a).replace(/%40/g,"@")).join(",")+"&subject="+encodeURIComponent(objet)+"&body="+encodeURIComponent(corps)}
/* La clé d'un lien visiteur collé au même endroit : on ouvre la vitrine au lieu de refuser (#282). */
function parseVitrine(v){const m=/[#&]v=([a-z0-9_-]+)/i.exec(String(v||""));return m?m[1].replace(/[-_]+$/,""):""}
/* Lien des proches (3.6) : « #x=vues/<v> », ou « vues:<v> » tel que le téléphone le garde. Rend <v>, sinon "". Un lien
   de recette (« rec- ») ne s'ouvre jamais dans la vraie appli. */
function vueLien(t,rec){const m=/(?:[#&]x=vues(?:\/|%2F)|^vues:)((?:rec-)?[a-z0-9]{24})(?![a-z0-9-])/.exec(String(t||""));return m&&(rec||!/^rec-/.test(m[1]))?m[1]:""}
/* Le lien des proches en service : le plus récent qui n'est pas coupé. L : [{v, etat, at}] */
function prochesCourant(L){return(Array.isArray(L)?L:[]).filter(x=>x&&x.etat!=="off"&&x.etat!=="prep").sort((a,b)=>(b.at||0)-(a.at||0))[0]||null}
/* Ce lien ne mène-t-il à aucun voyage (#282) ? Une clé coupée se lit sans erreur et rend des dossiers vides. Oui
   seulement si le serveur a répondu pour tous les dossiers attendus, tous vides, et qu'il n'y a pas de propriétaire.
   Jamais pour un skipper : il peut préparer un voyage neuf. n : fiches par dossier, absent tant que le serveur n'a
   rien dit ; owner : null s'il n'y en a pas, undefined si on n'a pas pu le lire. */
function lienVide({sk,code,owner,n,dossiers}){return!sk&&!code&&owner===null&&dossiers.every(c=>n[c]===0)}

/* Mode équipier (#297) : le skipper a-t-il mis ses droits de côté dans cette fenêtre ? Le repère nomme le
   voyage : un autre lien ouvert dans la même fenêtre ne l'hérite pas. Jamais pour un visiteur, ni sur un
   téléphone qui n'a pas le rôle skipper enregistré. */
const eqActif=o=>!o.vis&&!!o.voyage&&o.repere===o.voyage&&o.sk==="1";

/* Ce téléphone est-il hors de l'équipage (#272) ? Ni voyage connu, ni visiteur. En recette, le voyage
   d'essai que l'appli se crée toute seule compte aussi, sauf pour qui en est le skipper ou l'a reçu par un lien (#535). */
const pasRelie=o=>!o.vis&&(!o.tk||!!o.recette&&String(o.tk).startsWith("essai-")&&!o.sk&&!o.recu);

/* Lien touché alors que l'appli est déjà ouverte (#149) : mène-t-il ailleurs que là où l'on est ?
   ici = {k,s,v} : voyage, code skipper et vitrine ouverts en ce moment. */
function otherLink(hash,ici){const q=new URLSearchParams(String(hash||"").replace(/^#/,"")),k=q.get("k"),s=q.get("s"),v=q.get("v"),i=q.get("i");
  return k?k!==ici.k||!!(s&&s!==ici.s)||!!(i&&i!==ici.i):!!v&&v!==ici.v}
/* Vitrine à ouvrir : celle du lien, sinon la dernière gardée si ce téléphone n'est d'aucun équipage. */
const visKey=(k,v,myK,myV)=>k?null:v||(myK?null:myV||null);
/* Aperçu « comme mes proches » (#31) : un lien visiteur marqué ap=1 n'est un aperçu que sur un
   téléphone qui a son invitation. Ailleurs (lien transmis à un proche), c'est la vue visiteur ordinaire. */
const apercuDe=(ap,vk,myK)=>ap==="1"&&!!vk&&!!myK;

/* ---------- grand quiz de l'équipage (v1.28, barème de la 2.27, #410) ----------
   Un document par équipier. Trois cartes, jamais effacées, seulement complétées :
   a : réponses d'avant la 2.27 { <série>_<question> : 100 à 150 (bonne) | 1 | 2 (leurre) }, lue seulement ;
   c : premier choix de chaque question depuis la 2.27, même format (100 | 1 | 2) ;
   m : passages finis { "<série>:<questions>:<erreurs>:<secondes>[:h]" : 1 }, « h » = après le départ.
   Une clé par résultat : deux téléphones s'additionnent sans s'écraser, le meilleur se calcule à la lecture.
   10 points par question trouvée, moins 2 par mauvaise réponse ; à points égaux, le plus court devant. */
const QZ_OK=10,QZ_KO=2,QZ_TMAX=36000;
const quizPtsPassage=(n,e)=>QZ_OK*n-QZ_KO*e;
/* Secondes d'un passage : au moins 1, au plus 10 h (le temps court aussi appli en arrière-plan). */
const quizSec=ms=>Math.min(QZ_TMAX,Math.max(1,Math.round((+ms||0)/1000)))||1;
const quizTemps=t=>t<60?t+" s":Math.floor(t/60)+" min "+String(t%60).padStart(2,"0");
/* { série : [clés de ses questions] } à partir des clés connues « série_question ». */
function quizSeries(keys){const S={};keys.forEach(k=>{const s=k.split("_")[0];(S[s]=S[s]||[]).push(k)});return S}
/* keys : questions connues de cette version ; toute autre clé ou série est ignorée. Une série qui a
   changé de taille garde ses passages. */
function cleanQuiz(l,keys){const K=new Set(keys),S=quizSeries(keys);
  const choix=o=>{const a={},s=okVotes(o);for(const k in s)if(K.has(k)&&Number.isInteger(s[k])&&(s[k]===1||s[k]===2||(s[k]>=100&&s[k]<=150)))a[k]=s[k];return a};
  return okDocs(l).map(d=>{const m={},s=okVotes(d.m);
    for(const k in s){const x=/^([a-z0-9-]+):(\d{1,2}):(\d{1,2}):(\d{1,5})(:h)?$/.exec(k);
      if(x&&Object.prototype.hasOwnProperty.call(S,x[1])&&+x[2]>0&&+x[2]<=20&&+x[3]<=2*x[2]&&+x[4]>0&&+x[4]<=QZ_TMAX)m[k]=1}
    return{id:d.id,a:choix(d.a),c:choix(d.c),m}})}
/* Toutes les questions déjà vues, et le premier choix fait sur chacune. */
const quizVus=d=>d?{...d.a,...d.c}:{};
/* Ce qu'on sait d'une série : le meilleur passage (points, puis temps, puis erreurs), les erreurs
   de ce meilleur, l'étoile (un passage sans faute, gardée). tous : avec les passages d'après le départ.
   Les réponses d'avant la 2.27 comptent 10 par bonne, sans malus (la règle n'existait pas) ; leur temps
   se déduit du bonus de rapidité (30 s pour une mauvaise). Une ancienne série complète vaut un passage.
   Une réponse vue d'abord depuis la 2.27 (c) ne compte pas, même si une appli pas à jour la récrit dans a. */
function quizBest(d,serie,qk,tous){const L=[],a=(d&&d.a)||{},c=(d&&d.c)||{};
  for(const k in (d&&d.m)||{}){const p=k.split(":");if(p[0]!==serie||(p[4]&&!tous))continue;L.push({pts:quizPtsPassage(+p[1],+p[2]),e:+p[2],t:+p[3]})}
  const vus=qk.filter(k=>k in a&&!(k in c));
  if(vus.length){const bons=vus.filter(k=>a[k]>=100);
    L.push({pts:QZ_OK*bons.length,e:vus.length===qk.length?vus.length-bons.length:null,
      t:quizSec(vus.reduce((s,k)=>s+(a[k]>=100?(150-a[k])*600:30000),0))})}
  L.sort((x,y)=>y.pts-x.pts||x.t-y.t||(x.e==null?99:x.e)-(y.e==null?99:y.e));
  /* les erreurs montrées sont celles du meilleur passage, jamais d'un autre ; fini : un passage complet */
  return{joue:L.length>0,fini:L.some(x=>x.e!=null),pts:L.length?L[0].pts:0,t:L.length?L[0].t:0,e:L.length?L[0].e:null,etoile:L.some(x=>x.e===0)}}
/* Clé à écrire à la fin d'un passage, ou null s'il n'apporte rien : on n'écrit que le premier passage
   d'une série et ceux qui font mieux (points, temps à points égaux, première étoile). horsClassement :
   après le départ, comparé à tout, sinon aux seuls passages classés. */
function quizNouveau(d,serie,qk,e,t,horsClassement){const n=qk.length,pts=quizPtsPassage(n,e),b=quizBest(d,serie,qk,horsClassement),
    premier=!Object.keys((d&&d.m)||{}).some(k=>k.startsWith(serie+":")&&(horsClassement||!k.endsWith(":h")));
  return premier||pts>b.pts||(pts===b.pts&&t<b.t)||(e===0&&!b.etoile)?serie+":"+n+":"+e+":"+t+(horsClassement?":h":""):null}
/* Total d'un équipier au classement : somme des meilleurs passages de chaque série. */
function quizTotal(d,series){let pts=0,t=0;for(const s in series){const b=quizBest(d,s,series[s]);if(b.pts>0){pts+=b.pts;t+=b.t}}return{pts,t}}
/* Points encore à prendre : ce qui manque au meilleur de chaque série pour le maximum. */
function quizAPrendre(d,series){let n=0;for(const s in series)n+=Math.max(0,QZ_OK*series[s].length-quizBest(d,s,series[s]).pts);return n}
/* Classement des équipiers qui ont marqué : points, puis temps total le plus court. Les deux égaux :
   même place (1, 2, 2, 4). series : quizSeries(questions connues). */
function quizBoard(docs,ids,series){const L=docs.filter(d=>ids.includes(d.id)).map(d=>({id:d.id,...quizTotal(d,series)})).filter(x=>x.pts>0)
    .sort((x,y)=>y.pts-x.pts||x.t-y.t||(x.id<y.id?-1:1));
  L.forEach((x,i)=>x.rank=i&&L[i-1].pts===x.pts&&L[i-1].t===x.t?L[i-1].rank:i+1);return L}
/* Ce que « me » lit sous le podium (#178) : sa place, puis ce qu'il peut encore gagner. L = quizBoard.
   Les points des autres ne sortent jamais : l'écart n'est donné qu'avec la 3e place (publique), et
   seulement s'il reste assez à prendre. rest : points à prendre, null si on l'ignore encore ;
   badges : badges à gagner ; ouvert : le classement n'est pas arrêté ; joues : équipiers qui ont
   joué, même sans marquer. Rend des lignes de texte, la place en premier. */
function quizPlace(L,me,rest,badges,ouvert,joues=L.length){const x=L.find(e=>e.id===me),s=n=>n>1?"s":"",n=v=>v.toLocaleString("fr-FR"),out=[];
  const total=x&&n(x.pts)+" point"+s(x.pts)+" en "+quizTemps(x.t);
  if(x)out.push(L.length<2?(ouvert&&joues<2?"Premier à jouer : ":"Seul au classement : ")+total:
    (ouvert?"Ta place : ":"Ta place finale : ")+x.rank+(x.rank===1?"re":"e")+" sur "+L.length+" joueurs, "+total);
  if(!ouvert||rest==null)return out;
  const trois=x&&x.rank>3?L.filter(e=>e.rank<=3):[],seuil=trois.length?Math.min(...trois.map(e=>e.pts)):0,ecart=seuil?seuil-x.pts:0,b=badges+" badge"+s(badges);
  if(seuil&&!ecart)out.push("À égalité avec le podium : il faut aller plus vite.");
  else if(ecart>0&&ecart<=rest)out.push("Le podium est à "+n(ecart)+" point"+s(ecart)+" de toi.");
  if(rest)out.push("Il te reste "+n(rest)+" point"+s(rest)+" à prendre.");
  else if(badges)out.push("Tu as tous les points.","Il te reste "+b+" à gagner.");
  return out}
/* ---------- lien Google Maps d'un lieu (#234) ----------
   La fiche du lieu seulement pour un lieu de la liste (donnees/gmaps.js) resté à son nom et à sa place (à 300 m près) :
   une recherche par nom peut tomber ailleurs. Sinon la position seule : aucun texte saisi par l'équipage ne part. */
function gmapsLien(o,fiches){const base="https://www.google.com/maps/search/?api=1&query=",f=Object.prototype.hasOwnProperty.call(fiches,o.id)&&fiches[o.id];
  return f&&o.name===f.n&&Math.abs(o.la-f.la)<.003&&Math.abs(o.lo-f.lo)<.003?{fiche:true,url:base+encodeURIComponent(f.q)}:{fiche:false,url:base+o.la+","+o.lo}}
/* Combien d'équipiers ont choisi chaque réponse : [bonne, faux1, faux2]. */
function quizVotes(docs,ids,key){const v=[0,0,0];docs.forEach(d=>{const n=quizVus(d)[key];if(n&&ids.includes(d.id))v[n>=100?0:n]++});return v}
/* « Questions maudites » : les plus ratées, dès que trois personnes ont joué. Seulement celles que
   « me » a déjà passées, pour ne pas lui donner la réponse avant son essai qui compte. */
/* L'élément suivant de la liste L après « id » qui convient à ok, en repartant du début ; ni « id »
   lui-même, ni rien si aucun ne convient. Sert à « Série suivante ». */
function nextOf(L,id,ok){const i=L.indexOf(id);return[...L.slice(i+1),...L.slice(0,Math.max(0,i))].find(ok)}
function quizHard(docs,ids,me,max){const D=docs.filter(d=>ids.includes(d.id)&&Object.keys(quizVus(d)).length),m=D.find(d=>d.id===me);if(D.length<3||!m)return[];
  return Object.keys(quizVus(m)).map(k=>{const v=quizVotes(D,ids,k),bad=v[1]+v[2];return{k,bad,part:bad/(bad+v[0])}}).filter(x=>x.bad)
    .sort((x,y)=>y.part-x.part||y.bad-x.bad||(x.k<y.k?-1:1)).slice(0,max).map(x=>x.k)}

/* ---------- carnet de bord ----------
   carnet : ce qui est publié (skipper seul). carnetp : les propositions de l'équipage. */
function cleanCarnet(l){const J=joursVoyage();return okDocs(l).filter(d=>J.includes(d.day)).map(d=>({id:d.id,day:d.day,text:String(d.text==null?"":d.text).slice(0,400),img:okImg(d.img)?d.img:"",by:okId(d.by)?d.by:"",...(cnPos(d.pos)?{pos:cnPos(d.pos)}:{}),at:typeof d.at==="number"&&isFinite(d.at)?d.at:0}))
  .filter(d=>d.text||d.img).sort((a,b)=>J.indexOf(a.day)-J.indexOf(b.day)||a.at-b.at)}
/* ---------- position notée et livre de bord (#315) ----------
   La position est arrondie au millième de degré (environ 100 m) ; hors de la zone des escales, elle
   n'est pas gardée. « pos-<hasard> » : un « On est là » du skipper. « bord-<jour> » : le livre de bord. */
function cnPos(p){const n=(v,m)=>typeof v==="number"&&isFinite(v)&&Math.abs(v)<=m;return p&&n(p.la,90)&&n(p.lo,180)?{la:Math.round(p.la*1000)/1000,lo:Math.round(p.lo*1000)/1000}:null}
function cnDansZone(p,pts){if(!p||!pts.length)return false;const la=pts.map(x=>x[0]),lo=pts.map(x=>x[1]),m=.25;
  return p.la>=Math.min(...la)-m&&p.la<=Math.max(...la)+m&&p.lo>=Math.min(...lo)-m&&p.lo<=Math.max(...lo)+m}
/* l'escale à moins de 2 milles, la plus proche ; sinon rien (« en mer ») */
function cnPres(p,spots){let best=null,d=2;spots.forEach(o=>{const x=distNm([p.la,p.lo],[o.la,o.lo]);if(x<d){d=x;best=o}});return best}
function cleanIci(l){return okDocs(l).filter(d=>d.id.startsWith("pos-")&&joursVoyage().includes(d.day)&&cnPos(d.pos)).map(d=>({id:d.id,day:d.day,at:wxNum(d.at,0,1e14)?d.at:0,...cnPos(d.pos)})).sort((a,b)=>a.at-b.at)}
const BORDNIV=["plein","¾","½","¼","vide"],cnHeure=h=>typeof h==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(h)?h:"";
function cleanBord(l){const out={};okDocs(l).forEach(d=>{if(!joursVoyage().includes(d.day)||d.id!=="bord-"+d.day)return;const o={},txt=(v,n)=>typeof v==="string"?v.slice(0,n):"";
  ["dep","arr"].forEach(k=>{if(cnHeure(d[k]))o[k]=d[k]});
  if(wxNum(d.moteur,0,24))o.moteur=Math.round(d.moteur*10)/10;
  if(wxNum(d.baro,870,1085))o.baro=Math.round(d.baro);
  ["eau","gasoil"].forEach(k=>{if(BORDNIV.includes(d[k]))o[k]=d[k]});
  if(txt(d.voiles,80))o.voiles=txt(d.voiles,80);if(txt(d.quart,80))o.quart=txt(d.quart,80);
  const ev=Object.entries(d.ev&&typeof d.ev==="object"?d.ev:{}).filter(([id,e])=>okId(id)&&e&&txt(e.x,200)).map(([id,e])=>({id,h:cnHeure(e.h),x:txt(e.x,200)})).sort((a,b)=>a.h<b.h?-1:a.h>b.h?1:0);
  if(ev.length)o.ev=ev;
  if(Object.keys(o).length)out[d.day]=d.demo===true?{...o,demo:true}:o});return out} /* demo : livre des données d'essai, retirable */
/* « 6 h 40 » entre le départ et l'arrivée ; rien si l'un manque ou si l'arrivée précède */
function cnDuree(a,b){if(!cnHeure(a)||!cnHeure(b))return"";const m=h=>+h.slice(0,2)*60+ +h.slice(3),n=m(b)-m(a);return n>0?Math.floor(n/60)+" h"+(n%60?" "+String(n%60).padStart(2,"0"):""):""}
/* ---------- météo du carnet (#35) ----------
   Un document « meteo-<jour> » du carnet publié : skipper seul l'écrit (règles de « carnet »). Sans mot
   ni photo, cleanCarnet l'écarte : les versions d'avant l'ignorent. auto : calculée par l'appli, sinon
   saisie par le skipper. demo : données d'essai de la recette. */
const wxId=day=>"meteo-"+day;
const wxNum=(v,min,max)=>typeof v==="number"&&v>=min&&v<=max;
/* les champs ajoutés en 2.13 (#315) sont tous facultatifs : une fiche d'avant reste lue telle quelle,
   et une valeur abîmée est écartée sans écarter la journée */
function cleanWxPart(p){if(!p||!wxNum(p.kn,0,150)||!wxNum(p.code,0,99)||!wxNum(p.t,-30,60)||!(p.dir===null||wxNum(p.dir,0,360)))return null;
  const o={kn:Math.round(p.kn),dir:p.dir,code:Math.round(p.code),t:Math.round(p.t)};if(wxNum(p.gust,0,200))o.gust=Math.round(p.gust);return o}
function cleanWx(l){const out={};okDocs(l).forEach(d=>{const w=d.wx;
  if(!joursVoyage().includes(d.day)||d.id!==wxId(d.day)||!w||!wxNum(w.kn,0,150)||!wxNum(w.code,0,99)||!wxNum(w.t,-30,60)||!(w.dir===null||wxNum(w.dir,0,360)))return;
  const o=out[d.day]={day:d.day,kn:Math.round(w.kn),dir:w.dir,code:Math.round(w.code),t:Math.round(w.t),spot:okId(d.spot)?d.spot:"",auto:d.auto===true,demo:d.demo===true};
  if(wxNum(w.kmax,0,150))o.kmax=Math.round(w.kmax);
  if(wxNum(w.gust,0,200))o.gust=Math.round(w.gust);
  if(wxNum(w.wave,0,30))o.wave=Math.round(w.wave*10)/10;
  if(wxNum(w.sea,0,45))o.sea=Math.round(w.sea);
  const parts={};["m","d","s"].forEach(k=>{const x=w.parts&&cleanWxPart(w.parts[k]);if(x)parts[k]=x});
  if(Object.keys(parts).length)o.parts=parts});return out}
/* La journée d'un relevé horaire Open-Meteo, de 9 h à 19 h : vent moyen et maximal, direction moyenne
   (des vecteurs, pas des degrés), rafales, temps le plus marqué, température maximale, et l'état à
   9 h, 13 h et 18 h. Une seule heure sans valeur : rien, pour ne jamais figer un chiffre faux (les
   rafales, elles, sont facultatives). */
function wxSummary(h,date){const t=(h&&h.time)||[],num=a=>typeof a==="number"&&isFinite(a);let x=0,y=0,v=0,code=0,max=-99,n=0,kmax=0,gust=null;const parts={};
  for(let k=9;k<=19;k++){const i=t.indexOf(date+"T"+String(k).padStart(2,"0")+":00");if(i<0)return null;
    const [s,d,c,tp]=["wind_speed_10m","wind_direction_10m","weather_code","temperature_2m"].map(f=>h[f]&&h[f][i]),g=h.wind_gusts_10m&&h.wind_gusts_10m[i];
    if([s,d,c,tp].some(a=>!num(a)))return null;
    v+=s;x+=s*Math.sin(d*Math.PI/180);y+=s*Math.cos(d*Math.PI/180);code=Math.max(code,c);max=Math.max(max,tp);kmax=Math.max(kmax,s);if(num(g))gust=Math.max(gust||0,g);n++;
    const part={9:"m",13:"d",18:"s"}[k];
    if(part){parts[part]={kn:Math.round(s),dir:Math.round(d)%360,code:c,t:Math.round(tp)};if(num(g))parts[part].gust=Math.round(g)}}
  const o={kn:Math.round(v/n),dir:Math.hypot(x,y)<.5?null:Math.round(Math.atan2(x,y)*180/Math.PI+360)%360,code,t:Math.round(max),kmax:Math.round(kmax),parts};
  if(gust!==null)o.gust=Math.round(gust);return o}
/* La mer de la journée (relevé marin) : plus grande houle et température moyenne de l'eau, 9 h à 19 h.
   Ce qui manque n'est pas rendu. */
function wxMer(h,date){const t=(h&&h.time)||[],L=[];for(let k=9;k<=19;k++){const i=t.indexOf(date+"T"+String(k).padStart(2,"0")+":00");if(i>=0)L.push(i)}
  const val=f=>L.map(i=>h[f]&&h[f][i]).filter(a=>typeof a==="number"&&isFinite(a)),vg=val("wave_height"),eau=val("sea_surface_temperature"),o={};
  if(vg.length)o.wave=Math.round(Math.max(...vg)*10)/10;
  if(eau.length)o.sea=Math.round(eau.reduce((a,b)=>a+b,0)/eau.length);
  return o}
/* La journée en un mot, d'après le vent le plus fort : 0 calme, 1 tranquille, 2 agité, 3 musclé. */
const WXNIV=["calme","tranquille","agité","musclé"];
const wxVent=w=>w.kmax===undefined?w.kn:Math.max(w.kmax,w.kn);
const wxNiveau=kn=>kn<10?0:kn<16?1:kn<22?2:3;
/* Mouillage de la nuit d'un jour (le samedi du retour prend celle du vendredi) et
   journée finie : après 20 h, ici = « AAAA-MM-JJTHH » à l'heure grecque. */
function wxNuit(days,day){const d=days[day===VOYAGE.roles.dernier?VOYAGE.roles.finNav:day];return d&&d.night||""}
function wxFinie(date,ici){return ici>=date+"T20"}
/* Le jour noté le plus proche d'un jour sans météo (à égalité, le précédent) : sa météo est proposée à la saisie. */
function wxProche(wx,day){const J=joursVoyage(),i=J.indexOf(day);return J.filter(d=>d!==day&&wx[d]).sort((a,b)=>Math.abs(J.indexOf(a)-i)-Math.abs(J.indexOf(b)-i)||J.indexOf(a)-J.indexOf(b))[0]||""}
/* « Enregistrer » remplacerait-il la correction d'un autre ? Oui si la météo notée à la main a changé depuis
   l'ouverture du formulaire et diffère de la saisie. Une météo calculée se remplace sans demander. */
function wxConflit(avant,ici,saisie){const sig=w=>w?[w.kn,w.dir,w.code,w.t,w.kmax,w.wave].join():"";
  /* une houle non saisie n'est pas envoyée : elle ne compte pas comme un écart */
  return!!ici&&!ici.auto&&sig(ici)!==sig(avant)&&sig(ici)!==sig(saisie&&saisie.wave===undefined?{...saisie,wave:ici.wave}:saisie)}
/* La prévision garde environ 92 jours de passé ; au-delà, seule l'archive répond. */
function wxArchive(date,now){return now-Date.parse(date+"T12:00:00Z")>90*864e5}
function wxCiel(c){return c<=1?"soleil":c<=2?"éclaircies":c===3?"nuageux":c<=48?"brume":c<=67?"pluie":c<=77?"neige":c<=82?"averses":"orage"}
/* Modification d'un souvenir : on n'envoie que ce qui a changé par rapport à ce qu'on avait
   ouvert, pour ne pas écraser ce qu'un autre a corrigé entre-temps sur un autre champ. */
/* Corrections pas encore confirmées par le serveur (journal gardé sur le téléphone :
   {id:{day,text,img,k:[champs changés],c:liste corrigée}}). Proposition publiée sans elles (ou
   retirée) : « perdues », à rendre à leur auteur ; sinon, terminées. Une fiche du carnet (c
   "carnet") toujours là est terminée, même recorrigée depuis : la rendre ferait un doublon (#367).
   Sans mot ni photo, il n'y a rien à rendre. */
function cnPending(j,prop,pub){const done=[],lost=[];
  for(const id of Object.keys(j||{})){const e=j[id]||{},same=x=>(e.k||[]).every(k=>x[k]===e[k]),p=prop.find(x=>x.id===id),q=pub.find(x=>x.id===id);
    const arrivee=e.c==="carnet"?!!q:!!(p||(q&&same(q)));
    if(arrivee||!e.text&&!e.img)done.push(id);else lost.push(id)}
  return{done,lost}}
function cnPatch(base,next){const p={};for(const k of["day","text","img"])if(next[k]!==base[k])p[k]=next[k];return p}
/* le lieu noté vaut pour le jour où il a été lu : déplacer un souvenir l'en détache (#315) */
function cnSansAncienLieu(x,p){return p.day&&x.pos?{...p,pos:null}:p}
/* ---------- correction en cours, gardée sur le téléphone (#368) ----------
   {c, id, base : le souvenir ouvert, p : les seuls champs changés, reste : photo à rechoisir}.
   sansPhoto : une photo se préparait ou a échoué ; le champ vide n'est pas un retrait voulu. null : rien à garder. */
function cnAGarder(edit,cur,sansPhoto){const p=cnPatch(edit.base,cur);if(sansPhoto&&!cur.img)delete p.img;
  return Object.keys(p).length||sansPhoto?{c:edit.c,id:edit.id,base:edit.base,p,...(sansPhoto?{reste:1}:{})}:null}
/* Relue du téléphone : mêmes filtres que le reste, ou null. */
function cnRelu(d){if(!d||typeof d!=="object"||!["carnet","carnetp"].includes(d.c)||!okId(d.id))return null;
  const champs=o=>{const r={};if(o&&typeof o==="object"){if(joursVoyage().includes(o.day))r.day=o.day;if(typeof o.text==="string")r.text=o.text.slice(0,400);if(o.img===""||okImg(o.img))r.img=o.img}return r};
  const base=champs(d.base),p=champs(d.p);
  if(Object.keys(base).length<3||!Object.keys(p).length&&!d.reste)return null;
  return{c:d.c,id:d.id,base,p,...(d.reste?{reste:1}:{})}}
/* ---------- ajouter au carnet (#315) ----------
   Une feuille d'ajout prend jusqu'à CN_MAX photos, une proposition par photo. */
const CN_MAX=10;
/* Jour proposé : celui d'aujourd'hui, et avant 4 h du matin celui de la veille (la soirée). Hors de
   la croisière : aucun, c'est à la personne de choisir. */
function cnJour(t){return jourLe(new Date(t-4*3600e3))}
/* Brouillon relu du téléphone : mêmes filtres que le reste, ou null s'il n'y a rien à garder. */
function cnBrouillon(d){if(!d||typeof d!=="object")return null;
  const imgs=(Array.isArray(d.imgs)?d.imgs:[]).filter(x=>x&&okId(x.id)&&x.img&&okImg(x.img)).slice(0,CN_MAX).map(x=>({id:x.id,img:x.img}));
  const text=typeof d.text==="string"?d.text.slice(0,400):"";
  const reste=d.reste>0&&d.reste<=CN_MAX?Math.floor(d.reste):0;
  if(!imgs.length&&!text&&!reste)return null;
  /* lost : la correction refusée que ce brouillon remplace, à retirer du journal une fois envoyée */
  return{day:joursVoyage().includes(d.day)?d.day:"",text,imgs,...(reste?{reste}:{}),...(okId(d.lost)?{lost:d.lost}:{})}}
/* Identifiant qu'une proposition n'a pas le droit de prendre en entrant au carnet : la collection
   des propositions est ouverte à tous, elle ne doit écraser ni la météo, ni le livre de bord, ni un
   souvenir déjà publié. */
const cnReserve=(id,pub)=>/^(meteo|bord|pos)-/.test(id)||(pub||[]).some(x=>x.id===id);

/* ---------- trajets en mer (v1.20) ----------
   Une escale ajoutée ou déplacée n'a pas de trajet dessiné à la main : on le calcule sur le
   téléphone (aussi hors ligne), sur une grille d'environ 160 m qui contourne les terres
   (A*, avec une préférence pour rester au large). Indicatif : ce n'est pas une route de
   navigation (ni profondeurs, ni hauts-fonds, ni trafic). */
var SEA=globalThis.CADRE_MER||{la0:38.2,lo0:20.35,dla:0.0015,dlo:0.0019,h:534,w:422};
function seaGrid(land){const{la0,lo0,dla,dlo,h,w}=SEA,g=new Uint8Array(w*h);
  /* remplissage des polygones de terre ligne par ligne */
  for(const poly of land)for(let y=0;y<h;y++){const la=la0+y*dla,xs=[];
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[0]>la)!==(b[0]>la))xs.push(a[1]+(la-a[0])/(b[0]-a[0])*(b[1]-a[1]))}
    xs.sort((p,q)=>p-q);for(let i=0;i+1<xs.length;i+=2){const x0=Math.max(0,Math.ceil((xs[i]-lo0)/dlo)),x1=Math.min(w-1,Math.floor((xs[i+1]-lo0)/dlo));for(let x=x0;x<=x1;x++)g[y*w+x]=1}}
  /* 2 = en mer mais au ras de la côte */
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(!g[y*w+x])for(const[dy,dx]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const Y=y+dy,X=x+dx;if(Y>=0&&Y<h&&X>=0&&X<w&&g[Y*w+X]===1){g[y*w+x]=2;break}}
  /* traits de côte rangés par case : un pas d'une case à l'autre ne doit pas enjamber une langue
     de terre plus fine que la grille */
  const bk=new Map();for(const poly of land)for(let i=0,j=poly.length-1;i<poly.length;j=i++){const p=poly[j],q=poly[i],e=[p,q],n=Math.ceil(Math.max(Math.abs(q[0]-p[0])/dla,Math.abs(q[1]-p[1])/dlo)*3)||1;let last=-1;
    for(let t=0;t<=n;t++){const y=Math.round((p[0]+(q[0]-p[0])*t/n-la0)/dla),x=Math.round((p[1]+(q[1]-p[1])*t/n-lo0)/dlo),k=y*w+x;if(k===last||x<0||x>=w||y<0||y>=h)continue;last=k;let l=bk.get(k);if(!l)bk.set(k,l=[]);l.push(e)}}
  const at=k=>{const x=k%w;return[la0+(k-x)/w*dla,lo0+x*dlo]};
  const cut=(k,q)=>{const A=bk.get(k),B=bk.get(q);if(!A&&!B)return false;const a=at(k),b=at(q);return(A||[]).concat(B||[]).some(e=>segCross(a,b,e[0],e[1]))};
  /* la plus grande étendue d'eau reliée : on n'accroche pas une escale à une lagune fermée */
  const comp=new Int32Array(w*h);let best=0,bn=0,c=0;const st=[];
  for(let s=0;s<w*h;s++){if(g[s]===1||comp[s])continue;c++;let n=0;comp[s]=c;st.push(s);
    while(st.length){const k=st.pop();n++;const x=k%w,y=(k-x)/w;for(const q of[x>0?k-1:-1,x<w-1?k+1:-1,y>0?k-w:-1,y<h-1?k+w:-1])if(q>=0&&g[q]!==1&&!comp[q]&&!cut(k,q)){comp[q]=c;st.push(q)}}
    if(n>bn){bn=n;best=c}}
  return{g,comp,sea:best,land,cut}}
/* les segments a–b et p–q se croisent-ils ? */
function segCross(a,b,p,q){const side=(u,v,r)=>(v[1]-u[1])*(r[0]-u[0])-(v[0]-u[0])*(r[1]-u[1]);return side(a,b,p)*side(a,b,q)<0&&side(p,q,a)*side(p,q,b)<0}
/* le segment a–b coupe-t-il un trait de côte ? (test exact, pour les îles plus fines que la grille) */
function crossesLand(land,a,b){const x0=Math.min(a[1],b[1]),x1=Math.max(a[1],b[1]),y0=Math.min(a[0],b[0]),y1=Math.max(a[0],b[0]);
  for(const poly of land)for(let i=0,j=poly.length-1;i<poly.length;j=i++){const p=poly[i],q=poly[j];
    if(Math.max(p[1],q[1])<x0||Math.min(p[1],q[1])>x1||Math.max(p[0],q[0])<y0||Math.min(p[0],q[0])>y1)continue;
    if(segCross(a,b,p,q))return true}
  return false}
/* a, b : [latitude, longitude]. Rend la liste des points du trajet, extrémités comprises. */
function seaRoute(G,a,b){const{la0,lo0,dla,dlo,h,w}=SEA,{g,comp,sea}=G,N=w*h;
  const pt=k=>{const x=k%w;return[+(la0+(k-x)/w*dla).toFixed(4),+(lo0+x*dlo).toFixed(4)]};
  /* case d'eau libre la plus proche (les ports tombent souvent « dans » la terre). Une case derrière une
     pointe ne convient pas : le premier trait la traverserait (#374). On prend donc la plus proche qu'un trait
     droit atteint. Point dessiné à terre, ou rien d'atteint dans les 4 anneaux suivants : la plus proche. */
  const aTerre=p=>G.land.some(P=>{let d=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const u=P[i],v=P[j];if((u[0]>p[0])!==(v[0]>p[0])&&p[1]<u[1]+(p[0]-u[0])/(v[0]-u[0])*(v[1]-u[1]))d=!d}return d});
  const snap=p=>{const terre=aTerre(p),y=Math.round((p[0]-la0)/dla),x=Math.round((p[1]-lo0)/dlo);let secours=-1,fin=40;
    for(let r=0;r<fin;r++){const L=[];for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dy),Math.abs(dx))!==r)continue;const Y=y+dy,X=x+dx;if(Y<0||Y>=h||X<0||X>=w)continue;const k=Y*w+X;if(comp[k]===sea)L.push([dy*dy+dx*dx,k])}
      L.sort((u,v)=>u[0]-v[0]);
      for(const[,k]of L){if(terre||!crossesLand(G.land,p,pt(k)))return k;if(secours<0){secours=k;fin=Math.min(40,r+5)}}}
    return secours};
  const s=snap(a),t=snap(b);if(s<0||t<0)return[a,b];
  const cost=new Float64Array(N).fill(Infinity),from=new Int32Array(N).fill(-1),done=new Uint8Array(N),heap=[];
  const push=(f,k)=>{let i=heap.push([f,k])-1;while(i>0){const p=(i-1)>>1;if(heap[p][0]<=f)break;heap[i]=heap[p];i=p}heap[i]=[f,k]};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){let i=0;for(;;){let c=2*i+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=last[0])break;heap[i]=heap[c];i=c}heap[i]=last}return top[1]};
  const tx=t%w,ty=(t-tx)/w,H=k=>{const x=k%w;return Math.hypot(x-tx,(k-x)/w-ty)};
  cost[s]=0;push(H(s),s);
  while(heap.length){const k=pop();if(k===t)break;if(done[k])continue;done[k]=1;const x=k%w,y=(k-x)/w;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const X=x+dx,Y=y+dy;if(X<0||X>=w||Y<0||Y>=h)continue;const q=Y*w+X;if(g[q]===1||done[q]||G.cut(k,q))continue;
      const c=cost[k]+(dx&&dy?1.4142:1)*(g[q]===2?1.8:1);if(c<cost[q]){cost[q]=c;from[q]=k;push(c+H(q),q)}}}
  if(s!==t&&from[t]<0)return[a,b];
  const cells=[];for(let k=t;k>=0;k=from[k]){cells.push(k);if(k===s)break}cells.reverse();
  /* lissage : on saute les points intermédiaires quand la ligne droite reste au large */
  const open=(p,q)=>{const n=Math.ceil(Math.max(Math.abs(q[0]-p[0])/dla,Math.abs(q[1]-p[1])/dlo)*2);for(let i=1;i<n;i++){const y=Math.round((p[0]+(q[0]-p[0])*i/n-la0)/dla),x=Math.round((p[1]+(q[1]-p[1])*i/n-lo0)/dlo);if(g[y*w+x]!==0)return false}return!crossesLand(G.land,p,q)};
  const pts=cells.map(pt),out=[pts[0]];
  for(let i=0;i<pts.length-1;){let j=pts.length-1;while(j>i+1&&!open(pts[i],pts[j]))j--;out.push(pts[j]);i=j}
  return[a,...out,b]}

/* ---------- alertes d'une journée ----------
   d = {id, miles, types:[types des escales dans l'ordre], night: type de l'endroit où l'on dort}.
   Règles et phrases dans VOYAGE.regles (donnees/voyage.js) ; une règle absente ne dit rien (#113).
   Le jour du retour est nommé d'après sa date. */
function dayAlerts(d){const a=[],r=VOYAGE.roles,R=VOYAGE.regles||{};if(d.id===r.dernier)return a;
  if(R.milles&&d.miles>R.milles)a.push("Plus de "+R.milles+" MN dans la journée");
  if(R.premier&&d.id===r.premier&&d.miles>R.premier.milles)a.push(R.premier.dit);
  if(R.retour&&d.id===r.finNav){if(d.types[d.types.length-1]!=="base")a.push("Le "+nomJour(d.id)+" doit finir à la base");
    else if(d.miles/VOYAGE.noeuds+(d.types.length-1)*R.retour.escaleH>R.retour.heures)a.push(R.retour.dit)}
  if(R.nuit&&d.id!==r.premier&&d.night!=="nuit"&&d.night!=="base")a.push("Pas de nuit au mouillage");
  return a}
/* ---------- suppression d'une escale retenue (v1.20.5) ---------- */
/* Une idée n'est « au programme » que si sa fiche existe encore : supprimée, elle redevient à retenir. */
const ideaInProg=(i,prog)=>!!i.prog&&!(prog&&prog[i.prog]&&prog[i.prog]._del);
/* Les propositions d'un jour, sous la journée en liste (#316) : pas encore au programme, les plus soutenues
   d'abord, puis les plus anciennes. ordre : le rang choisi par le skipper (#332) passe devant ; une idée arrivée
   depuis se range à la suite, selon les voix. */
function ideesDuJour(ideas,day,prog,ids,ordre){const n=i=>Object.values(voixPresentes(i.likes,ids)).filter(Boolean).length,
  r=i=>{const k=(ordre||[]).indexOf(i.id);return k<0?1e9:k};
  return ideas.filter(i=>i.day===day&&!ideaInProg(i,prog)).sort((a,b)=>r(a)-r(b)||n(b)-n(a)||(a.at||0)-(b.at||0))}
/* Monter (-1) ou descendre (+1) une idée d'un rang ; aux deux bouts, rien ne bouge. */
function deplaceId(ids,id,pas){const L=ids.slice(),k=L.indexOf(id),n=k+pas;if(k<0||n<0||n>=L.length)return L;L[k]=L[n];L[n]=id;return L}
/* Où clore chaque journée dans la liste de la semaine (#316). cartes : le jour de chaque carte, dans l'ordre
   affiché ("" pour le résumé) ; jours : les jours du voyage. Rend, dans l'ordre des jours, la carte après
   laquelle poser la journée, et si elle n'a aucune carte (il lui faut alors son titre). */
function planJours(cartes,jours){let k=0;return jours.map(day=>{const der=cartes.lastIndexOf(day);if(der>k)k=der;return{day,apres:k,vide:der<0}})}
/* Supprimer la nuit d'une journée : les anciennes nuits passées en pause bain à sa place sont à rétablir.
   seqs : étapes de chaque journée ; home : étapes du jour de l'escale, si elle a déjà été retirée.
   Dans chaque journée qui n'aurait plus de nuit, on prend l'escale qui est aujourd'hui un bain et qui
   était une nuit à l'origine : d'abord avant la supprimée, sinon après (ordre changé à la main). */
function nightsBack(seqs,delId,typeOf,wasNight,home,repOf,gone){const out=[];if(typeOf(delId)!=="nuit")return out;
  /* la nuit remplacée est notée sur l'escale (rep) ; si elle a été supprimée, on remonte à la sienne */
  let rep=repOf&&repOf(delId);for(const vu=new Set();rep&&gone&&gone(rep)&&!vu.has(rep);rep=repOf(rep))vu.add(rep);
  /* nuit restée au programme : seulement si sa journée n'en a pas d'autre. Sortie du programme : elle
     revient si la journée de l'escale supprimée n'en a plus. Sinon, règle ci-dessous. */
  if(rep&&!(gone&&gone(rep))&&(typeOf(rep)==="bain"||typeOf(rep)==="nuit")){
    const autre=q=>q.some(x=>x!==delId&&x!==rep&&typeOf(x)==="nuit"),mine=seqs.filter(q=>q.includes(rep)),dest=seqs.filter(q=>q.includes(delId)),where=mine.length?mine:dest.length?dest:home?[home]:[];
    if(!where.some(autre)){if(!mine.length||typeOf(rep)==="bain")return[rep];return out}}
  const used=seqs.filter(q=>q.includes(delId));
  (used.length?used:home?[home]:[]).forEach(seq=>{if(seq.some(x=>x!==delId&&typeOf(x)==="nuit"))return;
    const at=seq.indexOf(delId),n=at<0?seq.length:at;
    const x=seq.slice(0,n).reverse().concat(seq.slice(n+1)).find(x=>typeOf(x)==="bain"&&wasNight(x));if(x)out.push(x)});
  return out}

/* Remettre une escale à sa place d'origine : après l'étape qui la précédait, sinon avant celle qui
   la suivait. orig : ordre d'origine de la journée. Une escale ne passe pas après la nuit ; une nuit
   vient après les autres escales. Rend null si l'ordre d'origine ne dit rien (escale ajoutée). */
function restoreSeq(seq,id,orig,isNav,night,asNight){const i=orig.indexOf(id);if(i<0)return null;
  const s=seq.filter(x=>x!==id),prev=orig.slice(0,i).reverse().find(x=>s.includes(x)),next=orig.slice(i+1).find(x=>s.includes(x));
  if(prev===undefined&&next===undefined)return null;
  let at=prev!==undefined?s.indexOf(prev)+1:s.indexOf(next);
  if(asNight){const last=s.reduce((m,x,k)=>isNav(x)?k:m,-1);at=Math.max(at,last+1)}
  else if(isNav(id)&&night&&s.includes(night))at=Math.min(at,s.indexOf(night));
  s.splice(at,0,id);return s}

/* « Revenir au programme d'origine » pour une journée. orig : ordre d'origine ; cur : ordre actuel ;
   others : ordres des autres journées ; fromIdea(x) : escale née d'une proposition.
   drop : propositions retenues ce jour-là, qui redeviennent à retenir ; nights : nuits d'origine
   passées en pause bain qu'il faut remettre en nuit, sinon la journée resterait sans mouillage. */
function dayReset(orig,cur,others,fromIdea,typeOf,origType){
  const drop=cur.filter(x=>!orig.includes(x)&&fromIdea(x)&&!others.some(q=>q.includes(x)));
  const nights=orig.some(x=>typeOf(x)==="nuit"||typeOf(x)==="base")?[]:orig.filter(x=>origType(x)==="nuit"&&typeOf(x)==="bain").slice(-1);
  return{drop,nights}}

/* Lieux autour d'un point [latitude, longitude] : distance en milles (nm), du plus près au plus
   loin, sans au-delà de max, et un seul exemplaire d'un même nom. */
function sortByDist(list,here,max){const vu=new Set();
  return list.map(r=>({...r,nm:distNm(here,[r.la,r.lo])})).filter(r=>r.nm<=max).sort((a,b)=>a.nm-b.nm)
    .filter(r=>{const k=r.t.toLowerCase();if(vu.has(k))return false;vu.add(k);return true})}

/* Court descriptif d'un lieu à partir des champs libres d'OpenStreetMap (extratags) : texte,
   cuisine connue, horaires. Rien d'inventé : sans ces champs, rend "". */
/* genre tapé en français → le mot qu'OpenStreetMap comprend ; sinon le mot tel quel. */
const GENRES={boulangerie:"bakery",patisserie:"pastry",supermarche:"supermarket",epicerie:"convenience",courses:"supermarket",pharmacie:"pharmacy",medecin:"doctors",distributeur:"atm",banque:"bank",essence:"fuel",carburant:"fuel",glacier:"ice cream",glaces:"ice cream",glace:"ice cream",plongee:"dive centre",kayak:"boat rental",bateau:"boat rental",marche:"marketplace",boucherie:"butcher",poissonnerie:"seafood",laverie:"laundry",toilettes:"toilets",eau:"drinking water",douches:"shower",taxi:"taxi",creperie:"crepe",eglise:"church",monastere:"monastery",musee:"museum",port:"marina"};
function genreTerm(t){const k=String(t||"").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");return Object.prototype.hasOwnProperty.call(GENRES,k)?GENRES[k]:String(t||"").trim()}
const CUISINE={greek:"cuisine grecque",seafood:"fruits de mer",fish:"poisson",pizza:"pizzas",italian:"cuisine italienne",mediterranean:"cuisine méditerranéenne",regional:"cuisine locale",coffee_shop:"café"};
function osmNote(x){x=x||{};const c=String(x.cuisine||"").split(";").map(k=>CUISINE[k.trim()]).filter(Boolean).join(", ");
  return[x["description:fr"]||x.description,c,x.opening_hours?"horaires : "+x.opening_hours:""].filter(Boolean).join(" · ").slice(0,200)}

/* Où glisser le point p dans la tournée [départ, escale 1, …] pour allonger le moins possible.
   Rend la position (0 = avant la première escale). max : on n'insère pas après cette position. */
function bestInsert(start,pts,p,max){let bi=0,bd=Infinity;const n=max==null?pts.length:max;
  for(let i=0;i<=n;i++){const a=i?pts[i-1]:start,b=pts[i],add=(a?distNm(a,p):0)+(b?distNm(p,b):0)-(a&&b?distNm(a,b):0);if(add<bd-1e-9){bd=add;bi=i}}
  return bi}

/* ---------- sécurité et VHF (v1.21) ----------
   Le contenu est dans securite.js ; ici, seulement les calculs. */

/* Fiche du bateau reçue : un seul document « fiche », seulement les champs connus, en texte court.
   Le MMSI n'est gardé que s'il a ses 9 chiffres : un numéro faux dans un MAYDAY serait pire que rien. */
function cleanBoat(l,champs){const d=(Array.isArray(l)?l:[]).find(x=>x&&x.id==="fiche")||{},o={};
  champs.forEach(c=>{let v=typeof d[c.id]==="string"?d[c.id].trim().slice(0,120):"";
    if(c.id==="mmsi"){v=v.replace(/[\s.]/g,"");if(!/^\d{9}$/.test(v))v=""}
    if(c.id==="indicatif")v=v.toUpperCase();
    if(v)o[c.id]=v});
  return o}
/* Photos du bateau remplacées par le skipper (#299) : un document « photo-<emplacement> » par image,
   dans le même dossier que la fiche. Seuls les emplacements présents sur la page sont gardés, et une
   image intégrée JPEG (jamais une adresse). Image vide : photo d'origine remise. */
function boatPhId(slot){return"photo-"+slot}
function cleanBoatPh(l,slots){const o={};okDocs(l).forEach(d=>{const s=(slots||[]).find(x=>boatPhId(x)===d.id);
  if(s&&typeof d.img==="string"&&d.img.startsWith("data:")&&okImg(d.img))o[s]={img:d.img,mot:txtOf(d.mot).trim().slice(0,120)}});
  return o}
/* Fiche complétée par les valeurs connues d'avance (nom du bateau, personnes à bord). */
function boatValues(boat,champs){const o={};champs.forEach(c=>o[c.id]=(boat&&boat[c.id])||c.defaut||"");return o}
/* Applique, lit, puis remet en état même si la lecture échoue : un aperçu ne laisse jamais de traces. */
function sansTrace(faire,defaire){try{return faire()}finally{defaire()}}
/* Remplace les {champs} d'un message ; ce qui manque se voit, pour ne pas lire un blanc à la radio. */
function fillMsg(s,v){return String(s).replace(/\{(\w+)\}/g,(_,k)=>v[k]||"[à relever]")}
/* Épelle un mot avec l'alphabet radio ; les chiffres restent des chiffres. */
function spellOut(word,alphabet){const A=alphabet.split(" ");
  return Array.from(String(word).normalize("NFD").toUpperCase()).map(ch=>/[A-Z]/.test(ch)?A[ch.charCodeAt(0)-65]:/\d/.test(ch)?ch:"").filter(Boolean)}
/* Mélange sans modifier l'original ; « rnd » est passé en paramètre pour les tests. */
function shuffled(a,rnd){const r=a.slice();for(let i=r.length-1;i>0;i--){const j=Math.floor((rnd||Math.random)()*(i+1));[r[i],r[j]]=[r[j],r[i]]}return r}

/* ---------- badges du Brevet du mousse ----------
   Ils sont écrits sur la fiche d'équipage (dossier ouvert à l'équipage) : on filtre ce qui en
   revient. cleanCrew ne garde que des identifiants simples, sans doublon. */
function cleanCrew(l){return okDocs(l).map(d=>({...d,name:txtOf(d.name).trim(),...(d.uids===undefined?{}:{uids:(Array.isArray(d.uids)?d.uids:[]).filter(x=>typeof x==="string")})})).map(d=>d.badges===undefined?d:{...d,badges:Array.from(new Set((Array.isArray(d.badges)?d.badges:[]).filter(okId))).slice(0,30)})}
/* L'état écrit d'un badge dans la liste (#181, #410) : « gagné » ou « à gagner », puis ce qu'on sait
   du meilleur passage. e : erreurs, null si inconnu ; aJouer : il reste des points à y prendre. */
function badgeEtat(gagne,etoile,e,aJouer,vus,total){const l1=gagne?"gagné":"à gagner";
  if(etoile)return[l1,"sans faute"];
  if(e)return[l1,e+" erreur"+(e>1?"s":"")];
  if(gagne)return aJouer?[l1,"à jouer"]:[l1];
  return vus?[l1,vus<total?vus+" sur "+total:"à rejouer"]:[l1]}
/* Super badges (#236) : une catégorie dont tous les badges sont gagnés. Calculé à partir des
   badges, rien n'est enregistré : un badge ajouté plus tard à une catégorie retire son super badge
   jusqu'à ce qu'il soit gagné. Un identifiant inconnu ou en double ne compte pas ; une catégorie
   vide n'est jamais validée. familles : [{id, nom, icone, badges:[identifiants]}]. */
function superBadges(familles,gagnes){const g=new Set(Array.isArray(gagnes)?gagnes:[]);
  return familles.map(f=>{const n=f.badges.filter(b=>g.has(b)).length;
    return{id:f.id,nom:f.nom,icone:f.icone,badges:f.badges,n,total:f.badges.length,fini:f.badges.length>0&&n===f.badges.length}})}
/* local : badges gardés sur le téléphone ; owner : à qui ils sont ; me : le membre choisi sur ce
   téléphone (null s'il n'est pas dans l'équipage) ; doc : badges de sa fiche.
   Rend ses badges (mine), s'il faut les écrire sur sa fiche (push) et le propriétaire à noter. */
function badgeState(local,owner,me,doc){const d=Array.isArray(doc)?doc:[];
  if(!me)return{mine:local,push:false,owner:owner||null};
  const loc=!owner||owner===me?local:[],mine=Array.from(new Set([...d,...loc]));
  return{mine,push:mine.some(x=>!d.includes(x)),owner:loc.length?me:owner||null}}

/* ---------- fichier Firebase périmé (#104) ----------
   Juste après une mise à jour, la page vient du réseau mais fb.js de l'ancienne copie hors ligne
   (le service worker en place le sert d'abord). L'ancienne copie est mise de côté, le nouveau
   fichier téléchargé, son empreinte vérifiée puis rangée ici même (sans compter sur le service
   worker, qui le fait sans qu'on puisse l'attendre). Sans réseau ou fichier inattendu, on remet
   l'ancienne : mieux qu'une appli sans base. Appli fermée en route : reprise à l'ouverture suivante.
   store = caches ; sha = empreinte d'un contenu ; get = téléchargement. Rend true si remplacé. */
async function dropStale(store,prefix,file,hash,sha,get){
  const side=file+".ancien",old=[];
  for(const n of await store.keys()){if(!n.startsWith(prefix))continue;
    const c=await store.open(n);let r=await c.match(file,{ignoreSearch:true});
    if(!r){r=await c.match(side);if(r)await c.put(file,r.clone())}
    if(r&&await sha(await r.clone().arrayBuffer())!==hash)old.push([c,r]);
    else await c.delete(side)}
  if(!old.length)return false;
  /* il faut l'effacer pour que le téléchargement passe : le service worker le servirait sinon */
  for(const[c,r]of old){await c.put(side,r.clone());await c.delete(file,{ignoreSearch:true})}
  let neuf=null;
  try{const r=await get(file+"?h="+hash);if(r&&r.ok&&await sha(await r.clone().arrayBuffer())===hash)neuf=r}catch(_){}
  for(const[c,r]of old){await c.delete(file,{ignoreSearch:true});await c.put(file,(neuf||r).clone());await c.delete(side)}
  return!!neuf}

/* ---------- retours (remarques sur l'appli et erreurs) ----------
   Ce qui part de l'appli finit dans un ticket : ni clé de lien ni chemin de base (il contient
   la clé du voyage), longueurs bornées. */
const masqueCles=s=>String(s==null?"":s).replace(/(vues:)[\w-]+/gi,"$1•••").replace(/([#&?](?:k|s|v)(?:=|%3D))[\w-]+/gi,"$1•••").replace(/(trips|pub|vues|voyages|acces|histoire|declares|skippers)(\/|%2F)[\w-]+/gi,"$1$2•••");
const masqueJournal=s=>masqueCles(s).replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g,"(e-mail)");
/* Une marque courte du voyage pour ses lignes de journal : la clé elle-même n'y est jamais écrite. */
const tagVoyage=k=>{let h=5381;for(const c of String(k))h=(h*33^c.charCodeAt(0))>>>0;return h.toString(36)};
/* Ce qui accompagne un souci (#507) : les lignes des 10 dernières minutes de ce voyage qui ont un texte à
   joindre (4e case), chacune précédée de son ancienneté ; 80 lignes et 4000 caractères au plus, les plus récentes. */
function journalRecent(lignes,maintenant,voy){
  const deux=n=>String(n).padStart(2,"0"),age=ms=>{const s=Math.max(0,Math.round(ms/1000));return"-"+deux(Math.floor(s/60))+":"+deux(s%60)};
  const l=(Array.isArray(lignes)?lignes:[]).filter(e=>Array.isArray(e)&&typeof e[3]==="string"&&e[3]&&e[4]===voy&&e[0]>=maintenant-6e5&&e[0]<=maintenant+5000)
    .map(e=>age(maintenant-e[0])+" "+masqueJournal(e[3]).replace(/\s+/g," ").slice(0,200)).slice(-80);
  while(l.join("\n").length>4000)l.shift();
  return l.join("\n")}
function retourDoc(kind,t,page,v,by,at,log){
  const txt=masqueCles(t).trim().slice(0,1000);if(!txt)return null;
  const d={kind:["souci","idee","erreur"].includes(kind)?kind:"souci",t:txt,page:String(page||"").slice(0,60),v:String(v||"").slice(0,60),by:String(by||"").slice(0,40),at};
  /* une idée n'est pas un bug : pas de journal */
  if(log&&d.kind!=="idee")d.log=masqueJournal(log).slice(-4000);
  return d}
/* Les remarques que la base n'a pas encore acceptées (#348) : une liste, la plus ancienne d'abord,
   car plusieurs peuvent être refusées avant qu'on rouvre la fenêtre. Une entrée = {id,k,t,a},
   a = 1 : à renvoyer. brut = la liste rangée sur le téléphone ; ancien = le message seul des
   versions d'avant, repris à la suite. Ce qui est illisible est écarté. */
function retFile(brut,ancien){
  const lire=s=>{try{return JSON.parse(s)}catch(_){return null}},ok=e=>!!e&&typeof e.t==="string"&&!!e.t;
  const l=lire(brut),f=(Array.isArray(l)?l:[]).filter(e=>ok(e)&&typeof e.id==="string"),o=lire(ancien);
  if(ok(o)){let n=0;while(f.some(e=>e.id==="a"+n))n++;f.push({id:"a"+n,k:o.k,t:o.t,a:o.a?1:0})}
  return f}
const retAvec=(f,e)=>f.some(x=>x.id===e.id)?f.map(x=>x.id===e.id?e:x):[...f,e];
const retSans=(f,id)=>f.filter(x=>x.id!==id);
/* À reproposer : tout sauf ce qui est parti depuis cette ouverture et attend sa réponse. */
const retAProposer=(f,enVol)=>f.filter(e=>e.a||!enVol.has(e.id));
/* Le jour du téléphone (« 2027-08-21 »), pas celui de Londres : à bord, le plafond repart à minuit (#129). */
const jourLocal=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
/* Une erreur à signaler est un défaut de l'appli, pas une coupure de réseau ni un refus de la base. */
function errUtile(m){return!!m&&!/failed to fetch|load failed|networkerror|network request failed|importing a module|dynamically imported module|network connection was lost|could not connect|network-request-failed|abort|share canceled|permission[- ]denied|insufficient permissions|unavailable|offline|timeout|quota|script error|resizeobserver|notallowederror/i.test(m)}
/* Au plus 5 erreurs par jour et par appareil, chacune une fois (les chiffres ne distinguent pas).
   etat = {j:"2027-08-21",s:[signatures]} ; rend le nouvel état, ou null s'il ne faut rien envoyer. */
function errGate(etat,m,jour){
  const sig=masqueCles(m).split("\n")[0].replace(/\d+/g,"N").slice(0,120),s=etat&&etat.j===jour&&Array.isArray(etat.s)?etat.s:[];
  return s.includes(sig)||s.length>=5?null:{j:jour,s:[...s,sig]}}

/* ---------- accueil (#124, #105) ---------- */
/* Jours calendaires avant le départ (dates locales du téléphone), pas des tranches de 24 h :
   sinon le matin du départ, avant l'heure prévue, on lisait encore « J − 1 ». */
function joursAvant(depart,maintenant){const j=t=>{const d=new Date(t);return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())};return Math.round((j(depart)-j(maintenant))/864e5)}
function compteARebours(depart,maintenant,retour){const n=joursAvant(depart,maintenant);if(retour&&joursAvant(retour,maintenant)<0)return"Croisière terminée";if(n>0)return"J − "+n;if(n===0)return"C'est le jour J !";return retour?"Jour "+(1-n)+" sur "+(joursAvant(retour,depart)+1):"Bon vent !"}
/* Où en est un voyage, d'après ses dates « AAAA-MM-JJ » (#473) : « avenir », « encours » (jour du retour
   compris) ou « fini ». Sans dates (voyage pas encore ouvert) : « avenir ». */
function momentVoyage(debut,fin,auj){return!debut?"avenir":fin&&fin<auj?"fini":debut<=auj?"encours":"avenir"}

/* La ligne de chiffres sous la date (#320) : milles et nuits au mouillage du programme affiché. Un nombre nul
   est tu : « 0 nuit au mouillage » ne donne envie à personne. Sans rien à dire, la ligne disparaît. */
function ligneChiffres(milles,nuits){const n=Math.round(milles);
  return[n>0?"≈ "+n+(n>1?" milles":" mille"):"",nuits>0?nuits+(nuits>1?" nuits":" nuit")+" au mouillage":""].filter(Boolean).join(" · ")}

/* ---------- type et genre d'une idée (#119) ---------- */
/* « Mouillage » n'est plus proposé comme genre (le type « Nuit au mouillage » le dit mieux), sauf à
   une idée qui le porte déjà : elle le garde tant qu'on n'en choisit pas un autre. */
function genresIdee(cles,actuel){return cles.filter(k=>k!=="mouillage"||actuel==="mouillage")}
/* Le genre coché : celui de l'idée s'il est proposé ; une baie trouvée par la recherche, ou une nuit
   repassée en simple idée, arrive en « mouillage » : on coche alors la plage. */
function genreCoche(proposes,cat){return proposes.includes(cat)?cat:cat==="mouillage"?"plage":"autre"}
/* Filtre de la page des idées (#449) : la famille d'une idée. Une escale se range par son type, sinon le genre. */
function familleIdee(i){const s=i&&i.stop,c=i&&i.cat;
  if(s==="bain")return"baigner";
  if(s==="nuit"||s==="port"||s==="base")return"bateau";
  /* un lieu à terre supprimé n'a que son type (rando, visite…) : il se range comme un genre */
  const g=s||c;
  return g==="resto"||g==="bar"?"manger":g==="plage"?"baigner":g==="rando"||g==="visite"||g==="vue"||g==="terre"?"marcher":g==="mouillage"?"bateau":"autres"}
/* Une escale n'a pas de genre à choisir : il découle de son type. */
function genreEnregistre(stop,choisi){return stop?({nuit:"mouillage",bain:"plage"})[stop]||"autre":choisi||"autre"}
/* Le genre d'avant l'escale (#224), à part de « cat » : une escale redevenue simple idée le retrouve.
   stop et choisi : ce que dit le formulaire ; base : l'idée enregistrée, null pour une neuve. Rend la valeur à écrire
   dans « catAvant », ou undefined pour ne rien écrire (la base refuse undefined : on n'envoie alors pas le champ).
   Une idée qui devient escale le retient ; d'une escale à l'autre il ne bouge pas ; redevenue idée, il est vidé.
   Une idée née escale ne le retient que si un genre a été choisi ou trouvé (« autre » est la case par défaut). */
function genreGarde(stop,choisi,base){if(!stop)return base&&base.catAvant?"":undefined;
  if(base)return base.stop?undefined:choisi||"autre";
  return choisi&&choisi!=="autre"?choisi:undefined}

/* ---------- lieu trouvé, saisie déjà commencée (#327) ---------- */
/* b : l'idée mise de côté pendant la recherche ; lieu : ce que le résultat propose (note, lien, photo).
   Ce qui a été tapé ou choisi à la main passe devant. « auto » retient ce que la recherche avait rempli :
   choisir un autre lieu le remplace, pour ne pas garder le lien ou la photo du lieu précédent.
   La photo et son crédit vont toujours ensemble. */
function lieuDansSaisie(b,lieu){const a=b.auto||{},tape=k=>!!b[k]&&b[k]!==a[k],
    auto={note:String(lieu.note||"").slice(0,400).trim(),url:String(lieu.url||"").trim(),img:lieu.img||""},photo=tape("img");
  return{stop:b.stop||"",note:tape("note")?b.note:auto.note,url:tape("url")?b.url:auto.url,
    img:photo?b.img:auto.img,imgc:photo?b.imgc||"":lieu.imgc||"",auto}}

/* ---------- feuille de route à imprimer (#90) ---------- */
/* Une ligne par journée. La nuit n'est écrite que si elle est prévue (mouillage ou port de base) :
   à défaut, le programme désigne la dernière escale, ce qui inventerait une nuit.
   jours : [{jour,escales:[{nom,type}],nuit:{nom,type}|null,mn,longue}] */
function lignesFeuille(jours){const m={port:" (port)",bain:" (bain)"};
  return jours.map(j=>({jour:j.jour,escales:j.escales.map(e=>e.nom+(m[e.type]||"")).join(" → ")||"—",
    nuit:j.nuit&&(j.nuit.type==="nuit"||j.nuit.type==="base")?j.nuit.nom:"—",mn:j.mn,longue:!!j.longue}))}
/* La date écrite sur la feuille (#228) : celle de la dernière réponse du serveur (`at`, 0 si jamais reçu),
   jamais celle de l'impression. Un Wi-Fi sans Internet ne se remarque pas toujours : `synchro` vrai ne
   prouve pas que le programme est à jour, on n'écrit donc jamais « à jour ». e : ce que l'appli sait, comme pour
   sa ligne de synchro (etatSync) : {pret, copie, horsLigne, erreur, enAttente} ; au moindre signe, « non synchronisé ». */
function feuilleDate(at,e){const synchro=e.pret&&!e.copie&&!e.horsLigne&&!e.erreur&&!e.enAttente;if(!(at>0))return"Programme d'origine (non synchronisé)";
  return"Programme reçu le "+new Date(at).toLocaleString("fr-FR",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})+(synchro?"":" (non synchronisé)")}
/* Chiffres de la semaine à partir des journées affichées : nuits au mouillage (le type de la
   dernière nuit de chaque jour), et milles : total, plus petite et plus grande journée.
   jours : [{nuit:"nuit"|"port"|"base"|…, mn}] ; les journées sans navigation ne comptent pas dans min. */
function chiffresSemaine(jours){const mn=jours.map(j=>j.mn).filter(x=>x>=1);
  return{nuits:jours.filter(j=>j.nuit==="nuit").length,total:Math.round(jours.reduce((s,j)=>s+j.mn,0)),min:mn.length?Math.round(Math.min(...mn)):0,max:mn.length?Math.round(Math.max(...mn)):0}}

/* ---------- état de la synchro, en clair (#172) ----------
   On ne promet « partiront » que si la base tient vraiment des modifications en file (enAttente) ;
   avant la première connexion, rien ne peut être gardé. Rend [couleur, texte]. */
function etatSync(e){
  if(e.demo)return["#3b8bd4",globalThis.DEMO?"Démo : rien n'est gardé":"Mode démo : données gardées sur cet appareil seulement"];
  if(e.erreur)return["#d64550",!e.connecte?"Pas encore connecté au serveur : nouvel essai en cours.":e.enAttente?"Pas de connexion au serveur pour l'instant. Tes modifications en attente partiront au retour du réseau.":"Pas de connexion au serveur pour l'instant."];
  if(e.enAttente)return["#f2a03d","Hors ligne : tes modifications partiront au retour du réseau"];
  if(e.copie||e.horsLigne)return["#9aa9b3","Hors ligne : affichage des dernières données reçues"];
  return["#2fa86e","À jour, synchronisé avec l'équipage"]}

/* ---------- suppression en attente (#186) ----------
   La base ne montre pas qu'une suppression attend : la fiche n'est plus dans la liste. On le note donc sur le
   téléphone (lire, ecrire), jusqu'à ce que la base ait répondu à tout ce qui était en file (confirmer : une
   promesse) ; une réponse de refus compte aussi. Seule une suppression pose la marque, jamais un compteur d'usage.
   Une suppression plus récente annule les réponses attendues avant elle. reprendre() : à la réouverture, et quand une
   autre fenêtre pose la marque (cette fenêtre attend alors à son tour, même si la première se ferme). */
function suppSuivi(lire,ecrire,confirmer,change){let n=0;
  const attendre=()=>{const g=n;confirmer().then(()=>{if(g!==n)return;ecrire(false);change()},()=>{})};
  return{attente:()=>!!lire(),noter(){n++;ecrire(true);change();attendre()},reprendre(){if(lire()){n++;attendre()}}}}

/* ---------- double toucher (#245) ----------
   Le second toucher d’un bouton à bascule, moins d’une demi-seconde après le premier, défaisait le choix. La liste
   peut avoir bougé entre les deux (vote raccourci, idées retriées) : le même endroit de l'écran (24 px)
   compte aussi, pas seulement le même bouton. vus : mémoire ; x, y à 0 : clavier. true = à ignorer. */
function doubleToucher(vus,cle,t,x=0,y=0){const d=vus.ici,pres=v=>t-v<450;
  if(cle in vus&&pres(vus[cle])||d&&(x||y)&&pres(d.t)&&Math.hypot(x-d.x,y-d.y)<24)return true;
  vus[cle]=t;vus.ici={t,x,y};return false}

/* ---------- mesure d'usage (#179) ---------- */
/* Date du lundi (UTC) de la semaine d'un instant : « 2026-12-21 ». C'est le nom de la fiche des totaux. */
function lundiDe(t){const d=new Date(t);return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()-(d.getUTCDay()+6)%7)).toISOString().slice(0,10)}
/* Que faut-il ajouter aux totaux ? m = repère gardé sur le téléphone {s: semaine, g: gestes déjà comptés,
   j: jours de la semaine où l'appli a été ouverte, 3 au plus} ; jour = 0 (lundi) à 6, pour « ouverte » seulement.
   Rend {m: nouveau repère, plus: [gestes]}, ou null si rien ne change. Une nouvelle semaine efface l'ancienne :
   pas d'historique sur le téléphone. « revenu » se décide à ce moment-là, quel que soit le premier geste,
   sinon le repère de la semaine d'avant serait perdu. « v2 » dit que ce téléphone sait compter les gestes de #276 :
   le relevé s'en sert pour distinguer « jamais fait » de « pas mesuré ». */
function usageDu(m,s,g,jour){const meme=!!m&&m.s===s&&Array.isArray(m.g),l=meme?m.g.slice():[],j=meme&&Array.isArray(m.j)?m.j.slice(0,3):[],plus=[];
  const avant=j.length,ajoute=x=>{if(!l.includes(x)){l.push(x);plus.push(x)}};
  ajoute("v2");
  if(!meme&&m&&Array.isArray(m.g)&&m.g.length&&m.s===lundiDe(Date.parse(s)-7*864e5))ajoute("revenu");
  if(g==="ouverte"&&Number.isInteger(jour)&&j.length<3&&!j.includes(jour))j.push(jour);
  if(j.length>=3)ajoute("jours3");
  ajoute(g);
  return plus.length||j.length!==avant?{m:{s,g:l,j},plus}:null}
/* Ce téléphone est-il sûrement celui d'un équipier ? Oui seulement si la base donne un propriétaire et que ce n'est pas
   lui. Sans réponse (undefined, hors ligne) : ce qu'on savait déjà. Sans propriétaire (null) : non, car une lecture
   ratée du rattachement par code ressemblerait à « pas skipper ». */
function usageSur(owner,uid,sk,avant){return sk||owner===null||owner===uid?false:owner?true:avant}

/* ---------- mode démo ---------- */
/* Écrit une valeur au bout d'un chemin « a.b.c », comme une mise à jour partielle de Firebase. Un chemin qui passe
   par __proto__, constructor ou prototype est abandonné : il écrirait sur les objets de base de la page (#131). */
/* Un nom (dossier, fiche, champ) qui ne désigne pas les objets de base de la page. */
const cleSure=k=>k!=="__proto__"&&k!=="constructor"&&k!=="prototype"&&!(k in Object.prototype);
function setP(o,path,v){const ks=String(path).split(".");let t=o;
  for(let i=0;i<ks.length;i++){const k=ks[i];if(!cleSure(k))return;
    if(i===ks.length-1){t[k]=v;return}
    if(!t[k]||typeof t[k]!=="object")t[k]={};t=t[k]}}

/* ---------- carte : projection (#242) ----------
   Mercator, comme le fond de carte : sinon l'itinéraire ne tombe pas sur les côtes. Une unité vaut un mille à
   38,6° de latitude. Des fonctions (et non des const) : la carte s'en sert avant que ce fichier soit lu. */
function carteK(){return 60*Math.cos(38.6*Math.PI/180)}
function carteMy(la){return Math.asinh(Math.tan(la*Math.PI/180))*180/Math.PI}
function carteXY(la,lo){return[(lo-20.40)*carteK(),(carteMy(38.98)-carteMy(la))*carteK()]}
function carteLL(x,y){const my=carteMy(38.98)-y/carteK();return[Math.atan(Math.sinh(my*Math.PI/180))*180/Math.PI,x/carteK()+20.40]}
/* Cadrage sans repère sous un bouton (#470). pts : repères à montrer, en unités de carte ; v : la vue prévue
   {x,y,w} ; W : largeur de l'écran en pixels ; bas : limite basse de la carte visible (au-dessus des fiches) ;
   boutons : rectangles {x,y,w,h} en pixels ; r : rayon d'un repère. Rend v si rien n'est caché ; sinon la vue
   la moins dézoomée, puis la moins décalée, où tous les repères sont dégagés. Aucune ne convient : v. */
function cadreLibre(pts,v,W,bas,boutons,r=15){
  const cx=v.x+v.w/2,cyk=v.y*W/v.w;
  for(let f=1;f<=2.2;f+=.08){
    const w=v.w*f,k=w/W,x0=cx-w/2,
      /* le dézoom se fait autour du milieu de la carte visible */
      y0=(cyk+bas/2)*v.w/W-bas/2*k,
      p=pts.map(q=>[(q[0]-x0)/k,(q[1]-y0)/k]);
    const libre=(dx,dy)=>p.every(q=>{const a=q[0]+dx,b=q[1]+dy;return a>=r&&a<=W-r&&b>=r&&b<=bas-r&&
      !boutons.some(o=>{const i=a-Math.max(o.x,Math.min(a,o.x+o.w)),j=b-Math.max(o.y,Math.min(b,o.y+o.h));return i*i+j*j<r*r})});
    if(f===1&&libre(0,0))return v; /* le cas courant : rien à chercher */
    let best=null;
    for(let dx=-W/2;dx<=W/2;dx+=6)for(let dy=-bas/2;dy<=bas/2;dy+=6){const d=Math.abs(dx)+Math.abs(dy);if((!best||d<best.d)&&libre(dx,dy))best={dx,dy,d}}
    if(best)return{x:x0-best.dx*k,y:y0-best.dy*k,w}}
  return v}
/* unités de carte pour un mille à la latitude la (barre d'échelle) */
function carteMille(la){return Math.cos(38.6*Math.PI/180)/Math.cos(la*Math.PI/180)}
/* zoom du fond de carte qui correspond à une vue de largeur w (unités) sur un écran de W pixels */
function carteZoom(w,W){return Math.log2(360*carteK()*W/(512*w))}
/* rectangle d'une zone [ouest,sud,est,nord] dans les unités de la carte */
function zoneRect(b){const a=carteXY(b[3],b[0]),c=carteXY(b[1],b[2]);return{x:a[0],y:a[1],w:c[0]-a[0],h:c[1]-a[1]}}
/* La personne est-elle sortie de la zone (dézoom franc ou centre ailleurs) ? Un simple débord sur les bords,
   qu'a toute vue d'ensemble sur un téléphone, ne compte pas : rien ne doit alors partir vers l'extérieur. */
function horsZone(v,h,b){const z=zoneRect(b),cx=v.x+v.w/2,cy=v.y+h/2;return v.w>z.w*1.25&&h>z.h*1.25||cx<z.x||cx>z.x+z.w||cy<z.y||cy>z.y+z.h}
/* Fichiers de carte : la marque dit quelle copie complète est gardée. aPrendre = ceux de la version publiée
   qui manquent ; aJeter = ceux qu'aucune version utile ne réclame plus. Une entrée : [adresse, taille, empreinte]. */
function carteCle(f){return f[0]+"?h="+f[2]}
function carteAPrendre(voulu,gardees){return voulu.filter(f=>!gardees.includes(carteCle(f)))}
function carteAJour(marque,voulu){return!!marque&&marque.length===voulu.length&&voulu.every(f=>marque.some(g=>carteCle(g)===carteCle(f)))}
function carteMarqueOk(m){return Array.isArray(m)&&m.length>0&&m.every(f=>Array.isArray(f)&&/^cartes\/[\w./-]+$/.test(f[0])&&!f[0].includes("..")&&f[1]>0&&/^[0-9a-f]{16}$/.test(f[2]))}
function poids(o){return o<1e6?Math.max(1,Math.round(o/1e3))+" Ko":(o/1e6).toFixed(o<1e7?1:0).replace(".",",")+" Mo"}
/* Photo en grand (#302) : où mène un doigt qui a glissé de dx, dy ? 1 la suivante (vers la gauche), -1 la
   précédente, 0 rien : geste court ou plutôt vertical, ou page agrandie (on se promène dans la photo). */
function glisse(dx,dy,zoom){return zoom>1.01||Math.abs(dx)<50||Math.abs(dx)<Math.abs(dy)*1.5?0:dx<0?1:-1}

/* ---------- journal des versions regroupé (#393) et « Nouveau dans l'appli » (#392) ----------
   journal.json donne les groupes, chacun avec sa version de départ « de » : une nouvelle entrée de CHANGELOG.md
   rejoint d'elle-même le groupe le plus récent. La fenêtre reprend les lignes de ce groupe. */
function verNum(v){const p=String(v).split(".");return(+p[0]||0)*1e6+(+p[1]||0)*1e3+(+p[2]||0)}
/* null si les groupes manquent : le journal s'affiche alors à plat, aucune version n'est perdue */
function grouperJournal(changes,groupes,prodv){
  const G=(Array.isArray(groupes)?groupes:[]).filter(g=>g&&g.de&&g.titre&&Array.isArray(g.lignes))
    .map(g=>({de:g.de,titre:g.titre,lignes:g.lignes.slice(0,3),entrees:[]})).sort((a,b)=>verNum(b.de)-verNum(a.de));
  if(!G.length)return null;
  let e=null;
  String(changes||"").split("\n").forEach(l=>{
    if(l.startsWith("## ")){e={titre:l.slice(3),v:l.slice(3).split(" ")[0],puces:[]};(G.find(g=>verNum(e.v)>=verNum(g.de))||G[G.length-1]).entrees.push(e)}
    else if(l.startsWith("- ")&&e)e.puces.push(l.slice(2))});
  const court=v=>v.split(".").slice(0,2).join(".");
  return G.filter(g=>g.entrees.length).map(g=>{const n=g.entrees.length,a=court(g.entrees[n-1].v),b=court(g.entrees[0].v),
      devant=prodv?g.entrees.filter(x=>verNum(x.v)>verNum(prodv)).length:0;
    return{...g,versions:n===1?"Version "+g.entrees[0].v:a===b?"Versions "+a:"Versions "+a+" à "+b,
      avance:!devant?"":devant===n?"pas encore dans la vraie appli":"en partie pas encore dans la vraie appli"}})}
/* de : départ du groupe le plus récent ; vu : celui que ce téléphone a noté. « noter » : on retient sans rien montrer
   (première fois, ou valeur illisible). */
function nouveauteAMontrer(de,vu){if(!de)return"rien";
  if(!/^\d+(\.\d+)*$/.test(String(vu)))return"noter";
  return verNum(de)>verNum(vu)?"montrer":"rien"}
/* le journal des versions est dessiné par un script à part (app.html), qui doit les trouver */
globalThis.grouperJournal=grouperJournal;
/* Menu du skipper en rubriques et pages (#583, avant : trois groupes, #476). Chaque fichier ajoute son bloc
   « <h3>titre</h3>… » à la suite ; ici on range les blocs, une fois le menu complet : [début du titre, rubrique,
   page]. Un bloc au titre inconnu a sa page dans « Le voyage » : rien ne disparaît. Sans le titre « Skipper »
   (écran des textes du voyage) : null, rien ne change. Les blocs sont à plat et les textes reçus échappés :
   couper aux <h3> est sûr. */
const SK_RUBS=[["annonce","📣","Annonce à l'équipage"],["acces","👥","Accès"],["carnet","📖","Carnet"],["voyage","🗺️","Le voyage"],["sert","📊","Ce qui sert"],["compte","👤","Mon compte"]];
const SK_BLOCS=[["Annonce à l","annonce","annonce"],["Qui a accès","acces","equipage","L'équipage"],["Retirés","acces","equipage","L'équipage"],["Sans lien","acces","equipage","L'équipage"],["Déjà dans tes","acces","equipage","L'équipage"],["Inviter","acces","equipage","L'équipage"],["Proches","acces","proches","Les proches, lecture seule"],
  ["Lien visiteur","acces","visiteur","Lien visiteur"],["Ancien lien","acces","visiteur","Ancien lien visiteur"],["Carnet","carnet","carnet"],["Le voyage","voyage","textes","Textes et photos"],
  ["Historique","voyage","histo","Historique"],["Voyages passés","voyage","passes","Voyages passés : qui peut lire"],["Suivi","sert","sert"],["Mode skipper","compte","compte"],["Mon compte","compte","compte"]];
function skMenu(h){if(h.indexOf("<h2>Skipper</h2>")<0)return null;const[tete,...B]=h.split(/(?=<h3>)/),R={};
  for(const b of B){const m=/^<h3>([\s\S]*?)<\/h3>/.exec(b);if(!m)continue;const x=SK_BLOCS.find(x=>m[1].startsWith(x[0]))||["","voyage","autre",m[1]];
    const rub=R[x[1]]||(R[x[1]]=[]),corps=b.slice(m[0].length),titre=x[3]||SK_RUBS.find(r=>r[0]===x[1])[2],deja=rub.find(p=>p.id===x[2]);
    /* deux blocs d'une même page (mode skipper et vérification du compte) : à la suite, sous leur sous-titre */
    if(deja)deja.h+="<h4>"+m[1]+"</h4>"+corps;else rub.push({id:x[2],t:titre,h:x[1]==="compte"?"<h4>"+m[1]+"</h4>"+corps:corps})}
  return{tete,rubs:SK_RUBS.filter(r=>R[r[0]]).map(([k,i,t])=>({k,i,t,pages:R[k]}))}}
/* Ce qu'on montre : ni rubrique (le sommaire), une rubrique (sa liste, si elle a plusieurs pages) ou une page.
   En écran large, le menu reste à côté : il y a toujours une page à l'écran. */
function skOu(M,r,p,large){let R=M.rubs.find(x=>x.k===r)||null;if(!R&&large)R=M.rubs[0]||null;
  if(!R)return{r:null,p:null};
  const P=R.pages.find(x=>x.id===p)||(R.pages.length===1||large?R.pages[0]:null);
  return{r:R.k,p:P?P.id:null}}
/* Ponctuation gardée avec son mot (#471) : le mot et son « ? » ou « : » ne se séparent pas en fin de ligne.
   Reçoit un texte DÉJÀ échappé ; le texte lu à l'écran reste le même, au caractère près. */
function insec(h){return h.replace(/((?:« )?[^\s<>]+(?: [?!:;»])+|« [^\s<>]+)/g,'<span class="nw">$1</span>')}

/* ---------- à la manœuvre (#240) ----------
   Port vu du dessus, 100 sur 140, quai en bas. s : {x, y, h (cap en degrés, 0 = étrave vers le haut), v, w, l, r} ;
   l et r : moteurs gauche et droit (1 avant, 0 point mort, -1 arrière). Simplifié : ni vent ni courant. */
const MAN_VOISINS=[[6,98,30,134],[70,98,94,134]];
function manDepart(){return{x:28,y:35,h:90,v:0,w:0,l:0,r:0}}
/* un pas de dt secondes : la vitesse et la rotation rejoignent peu à peu ce que demandent les moteurs (inertie).
   Moteur gauche en avant seul : l'étrave part à droite. */
function manPas(s,dt){const v=s.v+((s.l+s.r)*4-s.v)*dt*.8,w=s.w+((s.l-s.r)*18-s.w)*dt*1.5,h=(s.h+w*dt+360)%360,a=h*Math.PI/180;
  return{x:s.x+Math.sin(a)*v*dt,y:s.y-Math.cos(a)*v*dt,h,v,w,l:s.l,r:s.r}}
/* les quatre coins de la coque (20 sur 32), la taille dessinée à l'écran */
function manCoins(s){const a=s.h*Math.PI/180,f=[Math.sin(a),-Math.cos(a)],d=[Math.cos(a),Math.sin(a)];
  return[[1,1],[1,-1],[-1,1],[-1,-1]].map(([i,j])=>[s.x+f[0]*16*i+d[0]*10*j,s.y+f[1]*16*i+d[1]*10*j])}
/* "" en route ; "voisin", "quai" (arrivé trop vite), "large" (sorti) ; "ok" : arrière dans la place, droit, moteurs
   coupés et presque arrêté */
function manFin(s){const C=manCoins(s);
  /* un coin de ma coque chez le voisin, ou un coin du voisin dans ma coque */
  const a=s.h*Math.PI/180,dedans=(x,y)=>{const dx=x-s.x,dy=y-s.y;return Math.abs(dx*Math.sin(a)-dy*Math.cos(a))<16&&Math.abs(dx*Math.cos(a)+dy*Math.sin(a))<10};
  if(MAN_VOISINS.some(([x1,y1,x2,y2])=>C.some(([x,y])=>x>x1&&x<x2&&y>y1&&y<y2)||[[x1,y1],[x2,y1],[x1,y2],[x2,y2]].some(([x,y])=>dedans(x,y))))return"voisin";
  const bas=Math.max(...C.map(c=>c[1]));
  if(bas>134&&Math.abs(s.v)>2||bas>137)return"quai";
  if(C.some(([x,y])=>x<0||x>100||y<0))return"large";
  const droit=Math.min(s.h,360-s.h)<12;
  return droit&&Math.abs(s.x-50)<6&&bas>=124&&!s.l&&!s.r&&Math.abs(s.v)<1.5?"ok":""}

/* ---------- météo à emporter (#570) ----------
   Fonctions pures. Un lieu : {id, nom, la, lo, jour : « AAAA-MM-JJ » ou ""}. Une prévision gardée :
   {f : format, t : reçue le (ms), fuseau, l : [{id, nom, p : position, j : {date : 8 tranches de 3 h}}]}.
   Une tranche : [vent, rafales, direction, vagues, température, ciel] ; null = le service ne l'a pas dit. */
const MT_FORMAT=1,MT_MAX_LIEUX=40,MT_MAX_GARDEES=5,MT_JOURS=7;
const mtPos=(la,lo)=>(+la).toFixed(3)+","+(+lo).toFixed(3);
const mtPlus=(date,n)=>new Date(Date.parse(date+"T12:00Z")+n*864e5).toISOString().slice(0,10);
/* date et heure « au lieu du voyage » : la réponse du service est dans ce fuseau, pas dans celui du téléphone */
function mtIci(t,fuseau){let p;try{p=new Intl.DateTimeFormat("en-CA",{timeZone:fuseau,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",hourCycle:"h23"}).formatToParts(new Date(t))}
  catch(_){return mtIci(t,"UTC")}
  const v=k=>(p.find(x=>x.type===k)||{}).value;return{date:v("year")+"-"+v("month")+"-"+v("day"),heure:+v("hour")%24}}
/* Les lieux à télécharger : un par identifiant, les jours couverts d'abord, puis la suite, jamais les jours passés ;
   40 au plus, et les autres sont rendus pour être nommés à l'écran. */
function mtChoisit(lieux,auj,max){const fin=mtPlus(auj,MT_JOURS-1),rang=x=>!x.jour?2:x.jour<auj?3:x.jour<=fin?0:1,vus=new Map();
  for(const x of lieux){if(!x||typeof x.id!=="string"||!isFinite(x.la)||!isFinite(x.lo))continue;
    const d=vus.get(x.id);if(!d||rang(x)<rang(d)||(rang(x)===rang(d)&&x.jour<d.jour))vus.set(x.id,x)}
  const L=[...vus.values()].filter(x=>rang(x)<3).sort((a,b)=>rang(a)-rang(b)||String(a.jour).localeCompare(String(b.jour))),n=max||MT_MAX_LIEUX;
  return{pris:L.slice(0,n),laisses:L.slice(n)}}
const mtNombre=(v,min,max)=>typeof v==="number"&&isFinite(v)&&v>=min&&v<=max?v:null;
/* Heures « AAAA-MM-JJTHH:00 » → jours de 8 tranches. Vent, rafales et vagues : le plus fort de la tranche, pour qu'une
   pointe d'une heure ne disparaisse pas ; la direction est celle de l'heure du vent le plus fort ; ciel : le pire code. */
function mtTranches(a,m){const J={},H=a&&a.hourly,M=m&&m.hourly,mer=new Map();if(!H||!Array.isArray(H.time))return J;
  if(M&&Array.isArray(M.time)&&Array.isArray(M.wave_height))M.time.forEach((t,i)=>mer.set(t,M.wave_height[i]));
  const de=(k,i)=>Array.isArray(H[k])?H[k][i]:null,haut=(x,y)=>y===null?x:x===null||y>x?y:x;
  H.time.slice(0,24*16).forEach((t,i)=>{if(typeof t!=="string"||!/^\d{4}-\d\d-\d\dT\d\d/.test(t))return;const d=t.slice(0,10),s=Math.floor(+t.slice(11,13)/3);if(!(s>=0&&s<8))return;
    const jour=J[d]||(J[d]=[null,null,null,null,null,null,null,null]),x=jour[s]||(jour[s]=[null,null,null,null,null,null]);
    const v=mtNombre(de("wind_speed_10m",i),0,250),g=mtNombre(de("wind_gusts_10m",i),0,300),dir=mtNombre(de("wind_direction_10m",i),0,360);
    if(v!==null&&(x[0]===null||Math.round(v)>x[0])){x[0]=Math.round(v);x[2]=dir===null?null:Math.round(dir)}
    x[1]=haut(x[1],g===null?null:Math.round(g));
    const w=mtNombre(mer.get(t),0,40);x[3]=haut(x[3],w===null?null:Math.round(w*10)/10);
    const te=mtNombre(de("temperature_2m",i),-60,60);x[4]=haut(x[4],te===null?null:Math.round(te));
    const c=mtNombre(de("weather_code",i),0,99);x[5]=haut(x[5],c)});
  return J}
/* Réponses du service (un objet pour un seul lieu, une liste pour plusieurs) → la prévision à garder.
   Rend null si le vent manque pour un seul lieu : c'est tout ou rien. */
function mtPrevision(lieux,a,m,t,fuseau){const A=Array.isArray(a)?a:[a],M=Array.isArray(m)?m:m?[m]:[];if(A.length!==lieux.length)return null;
  const l=lieux.map((o,i)=>({id:o.id,nom:String(o.nom||"").slice(0,120),p:mtPos(o.la,o.lo),j:mtTranches(A[i],M[i])}));
  if(l.some(x=>!Object.values(x.j).some(j=>j.some(s=>s&&s[0]!==null))))return null;
  return{f:MT_FORMAT,t,fuseau,l}}
/* à la relecture : un format inconnu ou abîmé ne vaut rien, et chaque valeur repasse par les bornes */
function mtValide(p){if(!p||p.f!==MT_FORMAT||!(p.t>0)||typeof p.fuseau!=="string"||!Array.isArray(p.l))return null;
  const bornes=[[0,250],[0,300],[0,360],[0,40],[-60,60],[0,99]],l=[];
  for(const x of p.l.slice(0,MT_MAX_LIEUX)){if(!x||typeof x.id!=="string"||!x.j||typeof x.j!=="object")continue;const j={};
    for(const d of Object.keys(x.j).filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)).slice(0,16)){if(!Array.isArray(x.j[d]))continue;
      j[d]=Array.from({length:8},(_,i)=>{const s=x.j[d][i];return Array.isArray(s)?bornes.map(([a,b],k)=>mtNombre(s[k],a,b)):null})}
    l.push({id:x.id,nom:String(x.nom||"").slice(0,120),p:String(x.p||""),j})}
  return{f:MT_FORMAT,t:p.t,fuseau:p.fuseau.slice(0,40),l}}
/* une prévision gardée par demi-journée (la dernière remplace), la plus récente d'abord, 5 au plus */
const mtDemi=p=>{const x=mtIci(p.t,p.fuseau);return x.date+(x.heure<12?"m":"s")};
function mtGarde(L,p){return[p].concat((L||[]).filter(x=>mtDemi(x)!==mtDemi(p))).sort((a,b)=>b.t-a.t).slice(0,MT_MAX_GARDEES)}
/* jusqu'à quel jour va le vent (k = 0) ou la mer (k = 3), et les lieux sans mer */
function mtJusqua(p,k){const fins=p.l.map(x=>Object.keys(x.j).filter(d=>x.j[d].some(s=>s&&s[k]!==null)).sort().pop()).filter(Boolean);return fins.sort()[0]||""}
const mtSansMer=p=>p.l.filter(x=>!Object.values(x.j).some(j=>j.some(s=>s&&s[3]!==null))).map(x=>x.nom);
/* le plus fort sur des tranches [date, numéro] : vent, sa direction, rafales, vagues ; null s'il n'y a pas de vent */
function mtPeriode(lieu,tranches){let r=null,g=null,w=null;
  for(const[d,i]of tranches){const s=lieu&&lieu.j[d]&&lieu.j[d][i];if(!s)continue;
    if(s[0]!==null&&(!r||s[0]>r.kn))r={kn:s[0],dir:s[2]};
    if(s[1]!==null&&(g===null||s[1]>g))g=s[1];if(s[3]!==null&&(w===null||s[3]>w))w=s[3]}
  return r?{kn:r.kn,dir:r.dir,rafales:g,vague:w}:null}
/* Les trois réponses de la page : cet après-midi (12 h à 18 h), la nuit (21 h à 9 h), demain (6 h à 21 h). Le soir,
   l'après-midi est passé ; au petit matin, « cette nuit » est celle qui finit. */
function mtMoments(now,fuseau){const{date,heure}=mtIci(now,fuseau),demain=mtPlus(date,1),s=(d,a,b)=>Array.from({length:b-a},(_,i)=>[d,a+i]),R=[];
  if(heure<18)R.push({nom:"Cet après-midi",tranches:s(date,4,6)});
  R.push({nom:"Cette nuit (21 h – 9 h)",tranches:heure<9?s(date,0,3):s(date,7,8).concat(s(demain,0,3))});
  R.push({nom:"Demain",tranches:s(demain,2,7)});return R}
/* le mot à côté du chiffre */
const mtMot=kn=>kn<11?"faible":kn<17?"modéré":kn<22?"soutenu":kn<34?"fort":"très fort";
/* un jour au-delà de la prévision : à partir de quand le regarder */
const mtDes=date=>mtPlus(date,1-MT_JOURS);
/* les positions à demander, par paquets ; dec : 3 décimales, 2 pour un voyage passé */
function mtQuery(lieux,fuseau,dec){return"latitude="+lieux.map(o=>(+o.la).toFixed(dec)).join(",")+"&longitude="+lieux.map(o=>(+o.lo).toFixed(dec)).join(",")+"&timezone="+encodeURIComponent(fuseau)+"&forecast_days="+MT_JOURS}
/* grille de la carte du vent : rectangle des lieux plus une marge, pas d'au moins 0,2°, 80 points au plus */
function mtGrille(lieux){const L=lieux.filter(o=>isFinite(o.la)&&isFinite(o.lo));if(!L.length)return null;
  const la=L.map(o=>+o.la),lo=L.map(o=>+o.lo),s=Math.min(...la)-.25,n=Math.max(...la)+.25,o=Math.min(...lo)-.3,e=Math.max(...lo)+.3;
  let pas=.2;const nb=x=>Math.floor((x.n-x.s)/x.pas+1)*Math.floor((x.e-x.o)/x.pas+1);while(nb({s,n,o,e,pas})>80&&pas<5)pas+=.05;
  const pts=[];for(let y=s;y<=n+1e-9;y+=pas)for(let x=o;x<=e+1e-9;x+=pas)pts.push({la:Math.round(y*100)/100,lo:Math.round(x*100)/100});
  return{s,n,o,e,pts}}
/* La carte du vent : des points en grille, pour chaque date 8 tranches de [vent, direction] par point, au plus fort */
function mtCarte(pts,a,t,fuseau){const A=Array.isArray(a)?a:[a];if(!pts.length||A.length!==pts.length)return null;const T=A.map(x=>mtTranches(x,null)),j={};
  for(const d of Object.keys(T[0]))j[d]=Array.from({length:8},(_,i)=>T.map(x=>{const s=x[d]&&x[d][i];return s&&s[0]!==null?[s[0],s[2]]:null}));
  return Object.keys(j).length?{f:MT_FORMAT,t,fuseau,pts:pts.map(o=>[o.la,o.lo]),j}:null}
function mtCarteValide(c){if(!c||c.f!==MT_FORMAT||!(c.t>0)||typeof c.fuseau!=="string"||!Array.isArray(c.pts)||!c.pts.length||c.pts.length>100||!c.j)return null;
  const pts=c.pts.map(p=>[mtNombre(p&&p[0],-90,90),mtNombre(p&&p[1],-180,180)]);if(pts.some(p=>p[0]===null||p[1]===null))return null;const j={};
  for(const d of Object.keys(c.j).filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)).slice(0,16))j[d]=Array.from({length:8},(_,i)=>pts.map((_,k)=>{const s=c.j[d]&&c.j[d][i]&&c.j[d][i][k],v=s?mtNombre(s[0],0,250):null;return v===null?null:[v,mtNombre(s[1],0,360)]}));
  return{f:MT_FORMAT,t:c.t,fuseau:c.fuseau.slice(0,40),pts,j}}
/* les étapes d'un voyage rangé à partir d'aujourd'hui, comme des lieux à télécharger, à 2 décimales ; toutes : un même
   lieu revient à chaque passage, pour la liste jour par jour */
function mtEtapesAVenir(jours,lieux,auj,toutes){const L=[],vus=new Set();
  for(const d of Object.keys(jours||{}).filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)&&d>=auj).sort())for(const e of jours[d].etapes||[]){const l=e&&e.lieu&&lieux&&lieux[e.lieu];
    if(!l||typeof l.a!=="number"||typeof l.o!=="number"||!isFinite(l.a)||!isFinite(l.o)||(!toutes&&vus.has(e.lieu)))continue;vus.add(e.lieu);
    L.push({id:String(e.lieu),nom:String(l.nom||e.lieu).slice(0,120),la:Math.round(l.a*100)/100,lo:Math.round(l.o*100)/100,jour:d})}
  return L}
/* la mer demandée n'est pas venue alors que la dernière prévision gardée l'a encore pour aujourd'hui : on ne l'écrase pas */
const mtMerPerdue=(m,L,auj)=>!m&&!!(L&&L[0])&&mtJusqua(L[0],3)>=auj&&mtJusqua(L[0],3)!=="";
/* le premier jour du voyage (à partir d'aujourd'hui) que la prévision ne couvre pas, ou "" */
const mtPasPrevu=(p,dates,auj)=>dates.filter(d=>d&&d>=auj&&d>mtJusqua(p,0)).sort()[0]||"";
/* ---------- manœuvres de port (3.10, #585) : le moteur du jeu, sans écran ----------
   Bateaux, forces, abris, chocs, chaînes, amarres, pendille, ports, niveaux, trafic, marinero, un instant
   de jeu. Unités : mètres, secondes, degrés. Les ports et les noms de niveaux sont inventés : aucun
   contenu de voyage. Essayé d'abord sur maquette avec le skipper. */
/* Cap 0 = étrave vers le haut de la scène. u : vitesse vers l'avant, v : de côté (vers tribord), r : rotation
   (positive vers la droite). u et v sont comptées par rapport à l'eau : le courant s'ajoute au-dessus.
   Les nombres sont réglés à la main pour la sensation, pas mesurés sur un vrai bateau. */
const MV_SCENE={l:40,h:56,quai:52};
/* moteurs : c = la commande qui le pilote, y = écart à l'axe ; vent : prise de travers ; nez : tendance à abattre */
const MV_CATA={id:"cata",nom:"Catamaran",large:6.79,long:11.74,moteurs:[{c:"l",y:-2.75},{c:"r",y:2.75}],F:.28,arriere:.75,rg2:9,vent:.006,quille:.6,nez:1.8};
const MV_MONO={id:"mono",nom:"Monocoque",large:3.8,long:11,moteurs:[{c:"l",y:0}],F:.42,arriere:.65,rg2:8,vent:.0045,quille:.8,nez:2.8,safran:true};
const MV_BATEAUX=[MV_CATA,{...MV_MONO,id:"etrave",nom:"Mono + propulseur",etrave:true},MV_MONO];
const MV_CRAN=.18,MV_ND=.5144;
/* levier p de -1 à 1 vers poussée : rien au cran, puis du ralenti (25 %) à pleine */
function mvPousse(p){const a=Math.abs(p||0);return a<MV_CRAN-1e-9?0:Math.sign(p)*(.25+.75*Math.min(1,(a-MV_CRAN)/(1-MV_CRAN)))}
const mvAxes=h=>{const a=h*Math.PI/180;return{f:[Math.sin(a),-Math.cos(a)],d:[Math.cos(a),Math.sin(a)]}};
/* un point du bateau (av : vers l'avant, lat : vers tribord) dans la scène */
function mvPoint(s,av,lat){const{f,d}=mvAxes(s.h);return[s.x+f[0]*av+d[0]*lat,s.y+f[1]*av+d[1]*lat]}
function mvCourant(env){const c=env.courant;if(!c)return[0,0];const a=c.vers*Math.PI/180,s=c.nd*MV_ND;return[Math.sin(a)*s,-Math.cos(a)*s]}
function mvVent(env){const w=env.vent;if(!w)return[0,0];const a=w.de*Math.PI/180,s=w.nd*MV_ND;return[-Math.sin(a)*s,Math.cos(a)*s]}
/* vitesse sur le fond : celle dans l'eau, plus le courant */
function mvFond(s,env){const{f,d}=mvAxes(s.h),c=mvCourant(env);return[f[0]*s.u+d[0]*s.v+c[0],f[1]*s.u+d[1]*s.v+c[1]]}
/* une amarre ou une chaîne tendue : rien tant qu'elle est molle, puis elle retient (ressort amorti) */
function mvLien(s,env,B,L){const p=mvPoint(s,L.av,L.lat),dx=L.x-p[0],dy=L.y-p[1],dist=Math.hypot(dx,dy),trop=dist-L.long;
  if(trop<=0||!dist)return[0,0,0];const n=[dx/dist,dy/dist],g=mvFond(s,env),a=s.r,{f,d}=mvAxes(s.h),
    vx=g[0]+a*(d[0]*L.av-f[0]*L.lat),vy=g[1]+a*(d[1]*L.av-f[1]*L.lat),
    A=Math.min(1.5,Math.max(0,1.2*trop-1.5*(vx*n[0]+vy*n[1]))),X=A*(n[0]*f[0]+n[1]*f[1]),Y=A*(n[0]*d[0]+n[1]*d[1]);
  return[X,Y,(L.av*Y-L.lat*X)/(B.rg2*2)]}
/* distance au premier obstacle en remontant vers d'où vient le flux (rayon contre rectangle), Infinity sinon */
function mvRayon(p,dir,R){let t0=0,t1=Infinity;for(let i=0;i<2;i++){const a=R[i],b=R[i+2];if(!dir[i]){if(p[i]<a||p[i]>b)return Infinity;continue}
  let x=(a-p[i])/dir[i],y=(b-p[i])/dir[i];if(x>y)[x,y]=[y,x];t0=Math.max(t0,x);t1=Math.min(t1,y);if(t0>t1)return Infinity}return t0}
/* part du vent ou du courant qui arrive en p : un quai ou une digue abrite beaucoup, un bateau un peu, et l'effet
   s'efface avec la distance. abris : {murs, bateaux}, rectangles [x0,y0,x1,y1] */
function mvAbri(p,flux,abris,quoi){const n=Math.hypot(...flux);if(!abris||!n)return 1;const dir=[-flux[0]/n,-flux[1]/n],
  K=quoi==="courant"?{m:[.1,25],b:[.75,30]}:{m:[.2,30],b:[.55,25]};let k=1;
  for(const[L,[base,portee]]of[[abris.murs,K.m],[abris.bateaux,K.b]])for(const R of L){const d=mvRayon(p,dir,R);if(d<Infinity)k=Math.min(k,base+d/portee)}return k}
/* la météo telle qu'elle est là où se trouve le bateau : courant au milieu, vent à l'étrave (av) et à l'arrière (ar) */
function mvLocal(s,env,abris,B){const c=mvCourant(env),w=mvVent(env),av=mvAbri(mvPoint(s,B.long*.4,0),w,abris),ar=mvAbri(mvPoint(s,-B.long*.4,0),w,abris),
  k=mvAbri([s.x,s.y],c,abris,"courant");
  return{env:{vent:env.vent&&{...env.vent,nd:env.vent.nd*(av+ar)/2},courant:env.courant&&{...env.courant,nd:env.courant.nd*k}},av,ar}}
/* un pas de dt secondes. cmd : {l,r} leviers ; {barre,etr} pour le monocoque. reg.erre > 1 : bateau plus lourd */
function mvPas(s,cmd,env,dt,reg,B,abris){B=B||MV_CATA;reg=reg||{};const loc=mvLocal(s,env,abris,B);env=loc.env;const erre=reg.erre||1,force=reg.pousse||MV_REG.pousse,{f,d}=mvAxes(s.h);
  let X=0,Y=0,N=0,T0=0;for(const m of B.moteurs){let T=mvPousse(cmd[m.c])*B.F*force;if(T<0)T*=B.arriere;X+=T;T0+=T;N-=T*m.y/B.rg2}
  if(B.safran){ /* la barre n'agit que si le bateau avance ou recule : sans vitesse, on ne tourne pas */
    N+=(cmd.barre||0)*.2*s.u;
    /* pas d'hélice : en marche arrière, l'arrière part un peu à bâbord */
    if(T0<0)N-=T0*.06}
  if(B.etrave&&cmd.etr){const k=Math.max(0,1-Math.abs(s.u)/1.2);N+=cmd.etr*.1*k;Y+=cmd.etr*.08*k}
  /* vent apparent, décomposé dans les axes du bateau : la dérive de travers l'emporte, et le nez tombe sous le vent */
  const g=mvFond(s,env),w=mvVent(env),ax=w[0]-g[0],ay=w[1]-g[1],n=env.vent?Math.hypot(ax,ay):0,
    wu=.0012*n*(ax*f[0]+ay*f[1]),wv=B.vent*n*(ax*d[0]+ay*d[1]);
  X+=wu;Y+=wv;N+=wv*B.nez/B.rg2;
  /* une extrémité abritée et pas l'autre : le bateau pivote */
  if(env.vent&&loc.av+loc.ar>0)N+=wv*(loc.av-loc.ar)/(loc.av+loc.ar)*B.long*.35/B.rg2;
  for(const L of s.liens||[]){const F=mvLien(s,env,B,L);X+=F[0];Y+=F[1];N+=F[2]}
  const u=s.u+(X-.08*s.u-.05*s.u*Math.abs(s.u))/erre*dt,
    v=s.v+(Y-B.quille*s.v)/erre*dt,
    r=s.r+(N-.4*s.r)/erre*dt,
    h=(s.h+r*dt*180/Math.PI+360)%360;
  const n2={...s,u,v,r,h},p=mvFond(n2,env);
  /* un monocoque ne tourne pas autour de son milieu : un peu en avant de celui-ci en marche avant (juste derrière le mât),
     vers l'arrière (le cockpit) en marche arrière ou au propulseur. Le centre dessiné se décale donc en tournant */
  if(B.safran){const av=B.long*(B.etrave&&cmd.etr&&Math.abs(u)<.3?-.3:u>=0?.08*Math.min(1,u/.5):.25*Math.max(-1,u/.5)),w=mvAxes(h).d;p[0]-=r*av*w[0];p[1]-=r*av*w[1]}
  n2.x=s.x+p[0]*dt;n2.y=s.y+p[1]*dt;n2.t=(s.t||0)+dt;return n2}
/* le contour de la coque telle qu'elle est dessinée : on ne heurte que ce qu'on voit (ni le vide autour des étraves,
   ni l'espace entre les deux coques d'un catamaran). Points [vers tribord, vers l'arrière] en parts de la demie largeur et longueur */
const MV_CONTOUR={cata:[[-1,1],[-1,-.45],[-.91,-.75],[-.7,-1],[-.49,-.75],[-.4,-.45],[-.4,-.3],[.4,-.3],[.4,-.45],[.49,-.75],[.7,-1],[.91,-.75],[1,-.45],[1,1],[.4,1],[.4,.84],[-.4,.84],[-.4,1]],
  mono:[[0,-1],[.46,-.72],[.78,-.45],[.95,-.18],[1,.2],[.8,1],[-.8,1],[-1,.2],[-.95,-.18],[-.78,-.45],[-.46,-.72]]};
function mvCoins(s,B){B=B||MV_CATA;const cata=B.cata===undefined?B.id==="cata":B.cata;return MV_CONTOUR[cata?"cata":"mono"].map(([l,a])=>mvPoint(s,-a*B.long/2,l*B.large/2))}
function mvDedans([x,y],C){let in_=false;for(let i=0,j=C.length-1;i<C.length;j=i++){const[a,b]=C[i],[c,d]=C[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)in_=!in_}return in_}
/* deux formes se touchent-elles ? rend le point de contact (un sommet entré dans l'autre, ou deux bords qui se coupent) */
function mvChoc(P,Q){const p=P.find(c=>mvDedans(c,Q));if(p)return p;const q=Q.find(c=>mvDedans(c,P));if(q)return q;
  for(let i=0;i<P.length;i++)for(let j=0;j<Q.length;j++){const a=P[i],b=P[(i+1)%P.length],c=Q[j],d=Q[(j+1)%Q.length];if(mvCroise(a,b,c,d))return[(a[0]+b[0])/2,(a[1]+b[1])/2]}return null}
/* deux segments se croisent-ils ? */
function mvCroise(a,b,c,d){const k=(p,q,r)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]));return k(a,b,c)*k(a,b,d)<0&&k(c,d,a)*k(c,d,b)<0}
function mvPres(p,a,b){const x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y)));return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y)}
/* les voisins, amarrés arrière à un quai dont le bord est à l'ordonnée q. haut : la partie de leur chaîne près de la surface */
const MV_PLACES=[6.5,15.5,24.5,33.5];
function mvVoisin(x,i,q){const l=i%2?3.8:6.79,L=i%2?11:11.74,y=q-.6-L/2,etrave=y-L/2;
  const cata=!(i%2);return{x,y,large:l,long:L,cata,coins:mvCoins({x,y,h:0},{large:l,long:L,cata}),boite:[x-l/2,etrave,x+l/2,y+L/2],
    haut:[[x,etrave],[x,etrave-6]],chaine:[[x,etrave],[x,etrave-27]]}}
const mvRect=([a,b,c,d])=>[[a,b],[c,b],[c,d],[a,d]];
/* les ports à l'aveugle : murs [x0,y0,x1,y1], q le bord du quai des places, x les places, annonce : la ligne d'entrée */
const MV_PORTS={ /* larges : même plein, un port garde de quoi s'arrêter, attendre et faire demi-tour */
 simple:{l:56,h:84,q:80,annonce:20,x:[10,19,28,37,46],depart:{x:28,y:7,h:180,u:.8},murs:[[0,14,18,16],[38,14,56,16]]},
 passe:{l:70,h:100,q:96,annonce:26,x:[12.5,21.5,30.5,39.5,48.5,57.5],depart:{x:35,y:8,h:180,u:.8},murs:[[0,21,25,23],[45,21,70,23]]},
 chicane:{l:70,h:100,q:96,annonce:28,x:[12.5,21.5,30.5,39.5,48.5,57.5],depart:{x:56,y:8,h:180,u:.8},murs:[[0,22,42,24],[28,52,70,54]]},
 mole:{l:74,h:100,q:96,annonce:26,x:[8,17,26,51,60,69],depart:{x:56,y:8,h:180,u:.8},murs:[[0,21,38,23],[37,66,40,96]]},
 epi:{l:70,h:90,q:62,annonce:20,x:[9.5,18.5,27.5,36.5],depart:{x:62,y:8,h:270,u:.8},murs:[[0,62,46,65],[0,15,46,17]]}};
/* les niveaux. but "place" : cul à quai ; "zone" : s'arrêter ; "port" : place annoncée à l'entrée ; "amarre" : sur ancre ;
   "pendille" : sur la chaîne fixe du port. groupe : le titre dans le menu */
/* le trafic : chaque bateau va et vient le long de sa route */
const MV_TRAFIC={
 passe:[{type:"annexe",v:1.6,route:[[8,62],[62,62]]},{type:"voilier",v:.8,route:[[14,36],[14,54],[56,74]]}],
 chicane:[{type:"voilier",v:.8,route:[[8,38],[62,38]]},{type:"annexe",v:1.8,route:[[62,70],[8,70]]}],
 epi:[{type:"voilier",v:.9,route:[[8,33],[44,33]]},{type:"annexe",v:1.7,route:[[64,78],[64,26]]},{type:"annexe",v:1.2,route:[[26,25],[52,40]]}]};
const MV_TYPES={annexe:{large:1.7,long:3.2,cata:false},voilier:{large:3.6,long:10.5,cata:false}};
/* où en est un bateau du trafic après d mètres parcourus */
function mvMobile(m,d){const R=m.route,T=R.slice(1).map((p,i)=>Math.hypot(p[0]-R[i][0],p[1]-R[i][1])),L=T.reduce((a,b)=>a+b,0);let k=d%(2*L);const retour=k>L;if(retour)k=2*L-k;
  let i=0;while(i<T.length-1&&k>T[i])k-=T[i++];const a=R[i],b=R[i+1],t=k/T[i];
  return{x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,h:(Math.atan2(b[0]-a[0],a[1]-b[1])*180/Math.PI+(retour?540:360))%360,...MV_TYPES[m.type],type:m.type}}
const MV_NIVEAUX=[
 {id:"manettes",nom:"Les manettes",depart:{x:12,y:18,h:90},env:{},but:{type:"place",x:20},
  consigne:"Entre dans la place en marche arrière et tiens-la 2 secondes.",astuce:"Un moteur en avant, l'autre en arrière : le catamaran tourne sur place. En monocoque, pas de vitesse, pas de virage ; et l'arrière part à gauche en marche arrière."},
 {id:"erre",nom:"L'erre",depart:{x:20,y:14,h:180,u:1.8},env:{},but:{type:"zone",x:20,y:22,rayon:3.5},
  consigne:"Tu arrives lancé. Arrête-toi dans le rond, au point mort.",astuce:"Un bateau n'a pas de frein : au point mort il continue. Un coup d'arrière l'arrête."},
 {id:"vent",nom:"Le vent de travers",depart:{x:10,y:16,h:90},env:{vent:{de:270,nd:12}},but:{type:"place",x:20},
  consigne:"Vent de la gauche. Entre dans la place et tiens-la 2 secondes.",astuce:"Vise un peu au vent de ta place : le vent te ramène. Le nez tombe plus vite que l'arrière."},
 {id:"courant",nom:"Le courant",depart:{x:28,y:16,h:270},env:{courant:{vers:90,nd:.5}},but:{type:"place",x:20},
  consigne:"Le courant longe le quai vers la droite. Entre dans la place et tiens-la 2 secondes.",astuce:"Le courant emporte tout le bateau, moteurs ou pas : vise en amont."},
 {id:"voisins",nom:"Les voisins",depart:{x:10,y:16,h:90},env:{vent:{de:270,nd:6}},occupe:[0,1,3],but:{type:"place",x:24.5},
  consigne:"Une seule place libre. Entre sans cogner : un contact très doux passe, les pare-battages sont là.",astuce:"Présente-toi bien dans l'axe avant de reculer : entre deux bateaux, on ne tourne plus."},
 {id:"chaines",nom:"Les chaînes",depart:{x:6,y:30,h:90},env:{vent:{de:90,nd:6}},occupe:[0,2,3],but:{type:"place",x:15.5},chaines:true,
  consigne:"Les voisins sont sur ancre. Près de leur étrave, la chaîne est haute : n'y passe qu'au point mort.",astuce:"Une chaîne prise dans l'hélice immobilise le bateau. Passe au large, ou débraye et laisse courir."},
 {id:"port",nom:"Arrivée au port",depart:{x:20,y:7,h:180,u:.8},env:{},but:{type:"port"},chaines:true,
  consigne:"Entre dans le port : on va t'annoncer ta place.",astuce:"Avant de savoir où aller, avance doucement et garde de la place pour tourner."},
 {id:"amarrage",nom:"L'amarrage",depart:{x:24.5,y:21,h:0},env:{vent:{de:270,nd:8}},occupe:[0,1,3],but:{type:"amarre",x:24.5},
  consigne:"Mouille l'ancre à 25 m au moins du quai, recule, passe les deux amarres, puis raidis la chaîne : un mètre en avant, on reprend, on recule.",astuce:"L'amarre au vent d'abord : c'est de ce côté que le vent t'emporte. Puis point mort, la chaîne retient l'avant."}];
/* les niveaux de port et de pendille, fabriqués sur le même modèle ; la plupart des ports grecs et d'ailleurs ont des pendilles */
{const A="Trouve ta place. Cul à quai : les deux amarres, puis la pendille.",
  P="La pendille est un bout relié à une chaîne au fond : on la remonte du quai jusqu'à l'avant : pas de marche arrière pendant ce temps. Puis un mètre en avant, on reprend le mou, on recule.",
  place=occupe=>MV_PLACES[[0,1,2,3].find(i=>!occupe.includes(i))],
  quai=(id,nom,env,occupe,plus)=>{const x=place(occupe);return{id:"pendille-"+id,nom,groupe:"La pendille",env,occupe,parebat:true,depart:{x,y:24,h:0},but:{type:"pendille",x},
    consigne:"Pare-battages dehors, les deux amarres, puis la pendille.",astuce:P,...plus}},
  port=(id,groupe,nom,port,plus)=>({id,nom,groupe,port,parebat:true,but:{type:"port",pendille:true},consigne:A,
    astuce:"Sors les pare-battages avant d'entrer. Avance au ralenti : derrière une digue, tu découvres tout au dernier moment.",...plus});
 const digues={id:"port",nom:"Arrivée au port",groupe:"Ports à l'aveugle"};
 Object.assign(MV_NIVEAUX.find(n=>n.id==="port"),digues,{port:"simple",parebat:true,but:{type:"port",pendille:true},chaines:false,consigne:A,astuce:P});
 MV_NIVEAUX.forEach(n=>{if(!n.groupe&&!["port","amarrage"].includes(n.id))n.groupe="Les bases"});
 const ancre=MV_NIVEAUX.splice(MV_NIVEAUX.findIndex(n=>n.id==="amarrage"),1)[0];
 const arrivee=MV_NIVEAUX.pop();
 MV_NIVEAUX.push(quai("calme","Pendille par temps calme",{},[0,1,3]),quai("vent","Pendille, vent de travers",{vent:{de:270,nd:13}},[0,1,3]),
  quai("courant","Pendille avec courant",{vent:{de:90,nd:6},courant:{vers:90,nd:.6}},[0,2,3]),
  quai("parebat","Les pare-battages",{vent:{de:270,nd:15}},[0,1,3],{consigne:"Place étroite et vent de travers : protège le côté qui va toucher avant de reculer.",
    astuce:"Un côté sans pare-battage ne pardonne rien. Sous le vent, c'est là qu'on touche. N'oublie pas l'arrière, côté quai."}),
  arrivee,
  ...[["passe","La passe"],["chicane","La chicane"],["mole","Derrière le môle"],["epi","Le long de l'épi"]].map(([p,n])=>port("port-"+p,"Ports à l'aveugle",n,p)),
  ...[["passe","Le marinero à la passe"],["chicane","Le marinero dans la chicane"],["mole","Le marinero derrière le môle"]].map(([p,n])=>port("marinero-"+p,"Le marinero",n,p,{marinero:true,
    consigne:"Avance : un marinero en annexe te dira ta place au dernier moment.",astuce:"Tant que tu ne sais pas, va lentement et reste là où tu peux encore tourner."})),
  ...[["passe","Ça circule à la passe"],["chicane","Trafic dans la chicane"],["epi","Heure de pointe à l'épi"]].map(([p,n])=>port("trafic-"+p,"Ça circule",n,p,{mobiles:MV_TRAFIC[p],
    consigne:"D'autres bateaux manœuvrent. "+A,astuce:"Ils attendent si tu es juste devant eux, mais pas si tu leur coupes la route de côté. Laisse passer, au point mort ou d'un coup d'arrière."})),
  {...ancre,groupe:"Sur ancre",parebat:true})}
/* prépare une partie ; hasard (0 à 1) ne sert qu'aux arrivées au port : place libre, vent, courant */
function mvPartie(niv,hasard){const h=hasard||Math.random,pt=niv.port&&MV_PORTS[niv.port],P={niv,env:niv.env||{},l:MV_SCENE.l,h:MV_SCENE.h,q:MV_SCENE.quai,murs:[],annonce:0,place:niv.but.x,depart:niv.depart};
  let places=MV_PLACES,occupe=niv.occupe||[];
  if(pt){Object.assign(P,{l:pt.l,h:pt.h,q:pt.q,murs:pt.murs.slice(),annonce:pt.annonce,depart:pt.depart});places=pt.x}
  else if(niv.but.type==="port"){P.annonce=17;P.murs=[[0,12.2,13,13.8],[27,12.2,40,13.8]]}
  if(niv.but.type==="port"){const n=places.length,libre=Math.floor(h()*n)%n,de=h()<.5?270:90,nd=5+Math.round(h()*9),c=h();
    P.libre=libre;P.place=places[libre];occupe=places.map((_,i)=>i).filter(i=>i!==libre);
    P.env={vent:{de,nd},courant:pt&&c>.5?{vers:c>.75?90:270,nd:.4}:undefined}}
  P.voisins=occupe.map(i=>mvVoisin(places[i],i,P.q));P.mobiles=niv.mobiles||[];P.marinero=!!niv.marinero;
  /* le quai du fond ; l'épi, lui, est déjà dans les murs du port */
  P.quai=P.q===P.h-4?[0,P.q,P.l,P.h]:null;
  P.abris={murs:P.quai?[...P.murs,P.quai]:P.murs,bateaux:P.voisins.map(v=>v.boite)};return P}
function mvDepart(P){return{u:0,v:0,r:0,t:0,tenu:0,chocs:0,fin:"",liens:[],annonce:false,ancre:null,prise:0,mob:P.mobiles.map(()=>0),mar:null,
  /* pare-battages : déjà en place dans les niveaux où on ne les gère pas */
  pb:{bab:!P.niv.parebat,tri:!P.niv.parebat,ar:!P.niv.parebat},...P.depart}}
/* quel côté du bateau est au point de contact p : "bab", "tri", "ar" ou "av" */
function mvCote(s,p,B){const{f,d}=mvAxes(s.h),x=p[0]-s.x,y=p[1]-s.y,av=(x*f[0]+y*f[1])/(B.long/2),lat=(x*d[0]+y*d[1])/(B.large/2);
  return Math.abs(av)>Math.abs(lat)?(av<0?"ar":"av"):lat<0?"bab":"tri"}
/* la chaîne de la pendille est posée au fond, devant la place, à 19 m du quai */
const mvCorps=P=>[P.place,P.q-19];
/* distance entre l'étrave et le point d'attache au fond */
const mvMou=(s,x,B)=>{const p=mvPoint(s,B.long/2,0);return Math.hypot(p[0]-x[0],p[1]-x[1])};
/* la ligne d'avant est raide (à un demi-mètre près) */
const mvRaide=(s,B)=>s.liens.some(l=>l.nom==="chaine"&&mvMou(s,[l.x,l.y],B)>l.long-.5);
/* tout ce qu'on peut toucher : voisins, murs, trafic */
const mvAutour=(s,P)=>[...P.voisins.map(v=>v.coins),...P.murs.map(mvRect),...P.mobiles.map((m,i)=>{const b=mvMobile(m,(s.mob||[])[i]||0);return mvCoins(b,b)})];
/* le point d'un obstacle le plus proche de la coque, à moins de portee mètres (la jambe ou la gaffe), sinon null */
function mvProche(s,P,B,portee){let best=null,min=portee===undefined?1.2:portee;const coque=mvCoins(s,B);
  const vers=(p,a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y)));return[a[0]+t*x,a[1]+t*y]};
  const essaie=(point,sur)=>{const d=Math.hypot(point[0]-sur[0],point[1]-sur[1]);if(d<min){min=d;best=sur}};
  for(const c of mvAutour(s,P)){const touche=mvChoc(coque,c);if(touche)return touche;
    for(let i=0;i<c.length;i++)for(const q of coque)essaie(q,vers(q,c[i],c[(i+1)%c.length]));
    for(const q of c)for(let i=0;i<coque.length;i++){const sur=vers(q,coque[i],coque[(i+1)%coque.length]);const d=Math.hypot(q[0]-sur[0],q[1]-sur[1]);if(d<min){min=d;best=q}}}
  return best}
/* un équipier repousse le bateau d'à côté avec la jambe : un petit élan à l'opposé du contact */
function mvPousser(s,P,B){const p=mvProche(s,P,B);if(!p)return{s,msg:"Rien à portée de jambe."};
  const{f,d}=mvAxes(s.h),x=s.x-p[0],y=s.y-p[1],n=Math.hypot(x,y)||1,ex=x/n,ey=y/n,av=-(x*f[0]+y*f[1]),lat=-(x*d[0]+y*d[1]),X=ex*f[0]+ey*f[1],Y=ex*d[0]+ey*d[1];
  return{s:{...s,u:s.u+X*.35,v:s.v+Y*.45,r:s.r+Math.sign(av*Y-lat*X)*.04},msg:"Poussé à la jambe. En vrai : jamais le pied entre deux coques qui se referment, on pousse avec un pare-battage."}}
/* gestes d'amarrage. Rend le nouvel état et la phrase à dire */
function mvGeste(s,g,P,B){const q=P.q,a=B.long/2,l=B.large/2,dire=(e,msg)=>({s:e,msg});
  if(g==="ancre"){if(s.ancre)return dire({...s,ancre:null,liens:s.liens.filter(x=>x.nom!=="chaine")},"Ancre remontée.");
    const p=mvPoint(s,a,0);if(q-p[1]<25)return dire(s,"Trop près du quai ("+Math.round(q-p[1])+" m) : la chaîne ne tiendrait pas. Avance encore.");
    return dire({...s,ancre:p},"Ancre posée à "+Math.round(q-p[1])+" m du quai. Recule doucement, la chaîne file.")}
  if(g==="pendille"){const p=mvPoint(s,-a,0);if(s.prise)return dire(s,"Tu l'as déjà en main.");
    if(Math.hypot(P.place-p[0],q-p[1])>4)return dire(s,"La pendille se prend au quai : approche l'arrière.");
    return dire({...s,prise:.001},"Pendille en main : un équipier la porte à l'avant. Pas de marche arrière.")}
  /* on ne « tend » ni une pendille ni une chaîne à la main : on reprend le mou, et il en reste toujours un peu.
     Avancer d'un mètre, reprendre, puis reculer : c'est le bateau qui la raidit */
  if(g==="reprendre"){const ancre=P.niv.but.type==="amarre";
    if(ancre&&!s.ancre)return dire(s,"L'ancre n'est pas mouillée.");
    if(!ancre&&s.prise<1)return dire(s,s.prise?"La pendille n'est pas encore à l'avant.":"Prends d'abord la pendille.");
    const vieux=s.liens.find(l=>l.nom==="chaine"),x=ancre?s.ancre:mvCorps(P),long=Math.min(vieux?vieux.long:Infinity,mvMou(s,x,B)+.9);
    const gagne=vieux?vieux.long-long:1;
    return dire({...s,liens:[...s.liens.filter(l=>l.nom!=="chaine"),{nom:"chaine",av:a,lat:0,x:x[0],y:x[1],long}]},
      gagne>.2?"Mou repris au taquet. Recule doucement pour la raidir, puis point mort.":"Rien à reprendre : avance d'un mètre, reprends, puis recule.")}
  const c=g==="bab"?-1:1,nom=g==="bab"?"bâbord":"tribord",p=mvPoint(s,-a,c*l);
  /* le taquet à quai du même côté que ce coin, quand le bateau est cul à quai */
  const tx=P.place+c*(l+.2),dist=Math.hypot(tx-p[0],q-p[1]);
  if(dist>3.5)return dire(s,"Trop loin pour lancer l'amarre "+nom+" ("+Math.round(dist)+" m).");
  const w=P.env.vent,auVent=!w||(w.de>180)===(c<0),autre=s.liens.some(x=>x.nom==="bab"||x.nom==="tri");
  return dire({...s,liens:[...s.liens.filter(x=>x.nom!==g),{nom:g,av:-a,lat:c*l,x:tx,y:q,long:dist+1.3}]},
    "Amarre "+nom+" passée."+(!auVent&&!autre?" En vrai, commence par celle au vent : c'est elle qui t'empêche de partir.":""))}
/* un instant de jeu. fin : "", "ok", "quai", "large", "voisin", "digue", "chaine", "croisee", "pendille" */
function mvTour(s,cmd,P,dt,reg,B,env){B=B||MV_CATA;env=env||P.env;const but=P.niv.but;
  /* un pas trop grand (téléphone lent, retour du second plan) ferait sauter le bateau par-dessus les obstacles */
  dt=Math.min(dt,.05);let n=mvPas(s,cmd,env,dt,reg,B,P.abris),ici=mvLocal(n,env,P.abris,B).env,g=mvFond(n,ici);
  /* le trafic avance ; il attend si mon bateau est juste devant lui */
  const mob=P.mobiles.map((mm,i)=>{const d=(s.mob||[])[i]||0,la=mvMobile(mm,d),ap=mvMobile(mm,d+mm.v*dt),pres=Math.hypot(ap.x-n.x,ap.y-n.y);
    return pres<(B.long+la.long)/2+2&&pres<Math.hypot(la.x-n.x,la.y-n.y)?d:d+mm.v*dt});n.mob=mob;
  const C0=mvCoins(n,B),autour=[...P.voisins.map(v=>[v.coins,"voisin"]),...P.murs.map(r=>[mvRect(r),"digue"]),...P.mobiles.map((mm,i)=>[mvCoins(mvMobile(mm,mob[i]),mvMobile(mm,mob[i])),"trafic"])],
    choc=autour.reduce((t,[c,nom])=>{if(t)return t;const p=mvChoc(C0,c);return p&&[p,nom]},null);
  if(choc){const cote=mvCote(n,choc[0],B),protege=cote==="av"||n.pb[cote],vit=Math.hypot(...g);
    if(vit>.6||Math.abs(n.r)>.25)return{...n,fin:choc[1]};
    /* un côté sans pare-battage : au moindre choc un peu vif, la coque est marquée */
    if(!protege&&vit>.12)return{...n,fin:"coque",cote};
    /* contact doux : on ne reste jamais collé. On garde ce qui ne touche pas (glisser sans tourner, ou tourner sans
       avancer) ; à défaut on rebondit ; et si les coques se recouvraient déjà, on s'écarte un peu */
    /* un choc = un contact qui commence : rester contre le même voisin n'en fait qu'un (une seconde sans toucher avant d'en recompter un) */
    if(s.tc===undefined||n.t-s.tc>1)n.chocs=(s.chocs||0)+1;n.tc=n.t;
    const libre=e=>!autour.some(([c])=>mvChoc(mvCoins(e,B),c)),glisse={...n,h:s.h,r:0},tourne={...n,x:s.x,y:s.y,u:n.u*.5,v:n.v*.5};
    if(libre(glisse))n=glisse;else if(libre(tourne))n=tourne;
    else{const p=choc[0],d=Math.hypot(s.x-p[0],s.y-p[1])||1,k=libre(s)?0:.04;n={...n,x:s.x+(s.x-p[0])/d*k,y:s.y+(s.y-p[1])/d*k,h:s.h,u:-n.u*.3,v:-n.v*.3,r:-n.r*.3}}
    g=mvFond(n,ici)}
  let C=mvCoins(n,B),bas=Math.max(...C.map(c=>c[1]));
  if(P.quai&&bas>P.q){if(g[1]>.6)return{...n,fin:"quai"};
    if(!n.pb.ar&&g[1]>.12)return{...n,fin:"coque",cote:"ar"};
    /* accoster doucement est normal ; au-delà, le quai compte comme un choc */
    if(g[1]>.35){if(s.tc===undefined||n.t-s.tc>1)n.chocs=(s.chocs||0)+1;n.tc=n.t}
    const{f,d}=mvAxes(n.h),c=mvCourant(ici),ex=g[0]-c[0],ey=Math.min(g[1],0)-c[1];
    n={...n,y:n.y-(bas-P.q),u:ex*f[0]+ey*f[1],v:ex*d[0]+ey*d[1],r:n.r*.9};g=mvFond(n,ici);C=mvCoins(n,B)}
  if(C.some(([x,y])=>x<0||x>P.l||y<0||y>P.h))return{...n,fin:"large"};
  const helices=B.moteurs.map(m=>({T:mvPousse(cmd[m.c]),p:mvPoint(n,-B.long/2+1.5,m.y)}));
  /* hélice embrayée sur la partie haute d'une chaîne de voisin */
  if(P.niv.chaines||but.type==="amarre")for(const{T,p}of helices)if(T&&P.voisins.some(v=>mvPres(p,v.haut[0],v.haut[1])<.3))return{...n,fin:"chaine"};
  /* pendille en main et pas encore raide : la marche arrière l'avale */
  if(n.prise&&n.prise<1){if(helices.some(h=>h.T<0))return{...n,fin:"pendille"};n.prise=Math.min(1,n.prise+dt/4);
    /* arrivée à l'avant, elle est tournée au taquet, encore bien molle */
    if(n.prise===1){const x=mvCorps(P);n.liens=[...n.liens,{nom:"chaine",av:B.long/2,lat:0,x:x[0],y:x[1],long:mvMou(n,x,B)+1.8}]}}
  /* ma chaîne ne doit pas passer par-dessus celle d'un voisin */
  if(n.ancre&&P.voisins.some(v=>mvCroise(n.ancre,mvPoint(n,B.long/2,0),v.chaine[0],v.chaine[1])))return{...n,fin:"croisee"};
  /* à l'entrée du port, la capitainerie annonce la place (ligne franchie, quelle que soit la route) */
  if(but.type==="port"&&n.y>(P.marinero?P.q-30:P.annonce))n.annonce=true;
  /* le marinero surgit devant et file se poster à côté de la place */
  if(P.marinero&&n.annonce){const vers=[P.place+3.6,P.q-16],de=s.mar||[Math.max(3,Math.min(P.l-3,P.place+(P.place<P.l/2?16:-16))),P.q-18],x=vers[0]-de[0],y=vers[1]-de[1],d=Math.hypot(x,y),k=Math.min(1,3*dt/(d||1));n.mar=[de[0]+x*k,de[1]+y*k]}
  const vit=Math.hypot(...g),neutre=B.moteurs.every(m=>!mvPousse(cmd[m.c]))&&!cmd.etr,amarre=but.type==="amarre"||but.type==="pendille"||but.pendille;let bon,duree=2;
  if(but.type==="zone")bon=Math.hypot(n.x-but.x,n.y-but.y)<but.rayon&&vit<.2&&neutre;
  else if(amarre){bon=["bab","tri"].every(k=>n.liens.some(x=>x.nom===k))&&mvRaide(n,B)&&neutre&&vit<.25;duree=3}
  else{const poupe=Math.max(...C.map(c=>c[1]));bon=(but.type!=="port"||n.annonce)&&Math.abs(n.x-P.place)<1.2&&Math.min(n.h,360-n.h)<10&&poupe>P.q-2.5&&poupe<P.q+.5&&vit<.45}
  n.tenu=bon?s.tenu+dt:0;if(n.tenu>=duree)n.fin="ok";return n}
/* ---------- manœuvres : points et classement ----------
   Dossier « manoeuvres », un document par équipier, m : passages réussis "niveau:bateau:chocs:secondes[:h]",
   « h » = après le départ. Une clé par passage, comme le quiz : deux téléphones s'additionnent sans s'écraser.
   Barème du skipper : 10 points en catamaran, moins 2 par choc sans descendre sous 5 ; 2 de plus en monocoque
   avec propulseur et 2 de plus sans, seulement sans choc. Seuls les réglages de base comptent. */
const MV_PTS=10,MV_BONUS=2,MV_KO=2,MV_REG={erre:1,pousse:2,meteo:1};
const mvClasse=(reg,meteo)=>!!reg&&reg.erre===MV_REG.erre&&reg.pousse===MV_REG.pousse&&meteo===MV_REG.meteo;
const mvPts=(bateau,chocs)=>bateau==="cata"?Math.max(MV_PTS/2,MV_PTS-MV_KO*chocs):chocs?0:MV_BONUS;
const mvMax=()=>MV_NIVEAUX.length*(MV_PTS+MV_BONUS*(MV_BATEAUX.length-1));
/* passages de niveaux et de bateaux inconnus, ou mal formés : ignorés */
function cleanMan(l){const N=new Set(MV_NIVEAUX.map(n=>n.id)),B=new Set(MV_BATEAUX.map(b=>b.id));
  return okDocs(l).map(d=>{const g={},s=okVotes(d.m);
    /* un seul passage gardé par niveau, bateau et avant ou après le départ : un document gonflé ne ralentit rien */
    for(const k in s){const x=/^([a-z-]{1,24}):([a-z]{1,8}):(\d{1,2}):(\d{1,5})(:h)?$/.exec(k);
      if(!x||!N.has(x[1])||!B.has(x[2])||!(+x[4]>0&&+x[4]<=QZ_TMAX))continue;
      const c=x[1]+":"+x[2]+(x[5]||""),v={k,pts:mvPts(x[2],+x[3]),t:+x[4]};
      if(!g[c]||v.pts>g[c].pts||(v.pts===g[c].pts&&v.t<g[c].t))g[c]=v}
    return{id:d.id,m:Object.fromEntries(Object.values(g).map(v=>[v.k,1]))}})}
/* le meilleur passage d'un niveau avec un bateau : les points, puis le temps. tous : avec ceux d'après le départ */
function mvBest(d,niv,bateau,tous){let b=null;
  for(const k in (d&&d.m)||{}){const p=k.split(":");if(p[0]!==niv||p[1]!==bateau||(p[4]&&!tous))continue;
    const x={pts:mvPts(bateau,+p[2]),chocs:+p[2],t:+p[3]};if(!b||x.pts>b.pts||(x.pts===b.pts&&x.t<b.t))b=x}
  return b?{joue:true,...b}:{joue:false,pts:0,chocs:0,t:0}}
/* clé à écrire après un niveau réussi, ou null s'il n'apporte rien. secondes : le temps du moteur, à virgule */
function mvNouveau(d,niv,bateau,chocs,secondes,horsClassement){const c=Math.min(99,Math.max(0,Math.floor(chocs)||0)),t=quizSec(secondes*1000),
    b=mvBest(d,niv,bateau,horsClassement),pts=mvPts(bateau,c);
  return!b.joue||pts>b.pts||(pts===b.pts&&t<b.t)?niv+":"+bateau+":"+c+":"+t+(horsClassement?":h":""):null}
/* un bateau s'ouvre sur un niveau quand le précédent y est réussi ; un passage d'après le départ compte aussi */
function mvOuvert(d,niv,bateau){const i=MV_BATEAUX.findIndex(b=>b.id===bateau);return i===0||i>0&&mvBest(d,niv,MV_BATEAUX[i-1].id,true).joue}
/* les familles de niveaux et leur badge : tous les niveaux réussis en catamaran. Calculé, rien d'enregistré :
   des réussites venues de deux téléphones le donnent aussi */
function mvFamilles(d){const F=[];for(const n of MV_NIVEAUX){let f=F.find(x=>x.nom===n.groupe);if(!f)F.push(f={nom:n.groupe,n:0,total:0});
    f.total++;if(mvBest(d,n.id,"cata",true).joue)f.n++}
  return F.map(f=>({...f,fini:f.n===f.total}))}
/* points encore à prendre aux manœuvres */
const mvAPrendre=d=>mvMax()-mvTotal(d).pts;
/* total d'un équipier : les meilleurs passages ; un passage qui ne rapporte rien n'ajoute pas son temps */
function mvTotal(d){let pts=0,t=0;for(const n of MV_NIVEAUX)for(const B of MV_BATEAUX){const b=mvBest(d,n.id,B.id);if(b.pts){pts+=b.pts;t+=b.t}}return{pts,t}}
/* classement unique des Jeux : quiz et manœuvres additionnés, points puis temps total, ex æquo à la même place.
   quiz, man : les documents des deux dossiers, par équipier */
function jeuxBoard(quiz,man,ids,series){const par=l=>Object.fromEntries(l.map(d=>[d.id,d])),Q=par(quiz),M=par(man);
  const L=ids.map(id=>{const a=quizTotal(Q[id],series),b=mvTotal(M[id]);return{id,pts:a.pts+b.pts,t:a.t+b.t}}).filter(x=>x.pts>0)
    .sort((x,y)=>y.pts-x.pts||x.t-y.t||(x.id<y.id?-1:1));
  L.forEach((x,i)=>x.rank=i&&L[i-1].pts===x.pts&&L[i-1].t===x.t?L[i-1].rank:i+1);return L}
