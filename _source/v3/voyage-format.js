//~ Voyages passés (3.0) : fonctions pures, sans écran ni base. Testées par unit.js (U396x à U400x).
//~ Sommaire : limites · paquet (un fichier par voyage) · filtre strict du format 1 · documents à écrire et lots
//~   · relecture de la base · milles, résumé, météo · étapes et photos d'un jour · traits de la carte · JPEG sans rien de caché.
/* Tout ce qui entre (fichier choisi sur le téléphone) et tout ce qui est relu en base passe par ces filtres :
   champs connus seulement, textes bornés, nombres dans leurs limites, renvois qui existent. Un champ inconnu
   est ignoré et compté ; un numéro de format inconnu est refusé avec un message.
   Que des déclarations « function » ici : les fichiers de _source/v3/ sont recollés par ordre alphabétique,
   et d'autres s'en servent avant que celui-ci soit lu. */

/* ---------- limites ---------- */
function voyMax(){return{
  json:2*1024*1024,      /* texte du voyage dans le paquet */
  paquet:60*1024*1024,   /* un voyage entier */
  origine:8*1024*1024,   /* une image du paquet, avant réduction */
  grande:300000,vignette:16000, /* en signes, image comprise (les règles du lot : 300 000 et 30 000) */
  cote:1600,coteVignette:240,pixels:40e6,
  lot:3*1000*1000,ecritures:400,doc:1000*1000, /* en octets */
  jours:62,lieux:300,photos:400,etapes:30,points:60,suppose:300}}

/* ---------- petits outils ---------- */
/* identifiant venu du fichier : sert de nom de document. Ni « / », ni « . », ni « __proto__ », ni un nom que tout
   objet porte déjà (« constructor », « valueof »…) : il passerait pour un lieu ou une photo qui existe. */
function voyIdOk(s){return typeof s==="string"&&/^[a-z0-9][a-z0-9-]{0,39}$/.test(s)&&!(s in {})}
/* une vraie date « AAAA-MM-JJ » (le 30 février n'existe pas) */
function voyDateOk(s){if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+"T12:00:00Z");return!isNaN(d)&&d.toISOString().slice(0,10)===s&&s>="1970-01-01"&&s<="2100-12-31"}
/* toutes les dates du voyage, du premier au dernier jour */
function voyDates(debut,fin){const L=[];if(!voyDateOk(debut)||!voyDateOk(fin)||fin<debut)return L;
  for(let t=Date.parse(debut+"T12:00:00Z");L.length<voyMax().jours;t+=864e5){const s=new Date(t).toISOString().slice(0,10);L.push(s);if(s===fin)return L}
  return[]} /* plus de deux mois : pas un voyage */
/* les seules clés propres d'un objet simple ; tout le reste (tableau, null, texte) donne une liste vide */
function voyCles(o){return o&&typeof o==="object"&&!Array.isArray(o)?Object.keys(o):[]}
function voyNombre(v,min,max){return typeof v==="number"&&isFinite(v)&&v>=min&&v<=max}
function voyEntier(v,min,max){return voyNombre(v,min,max)&&Math.floor(v)===v}
/* Texte borné, sans lien ni adresse : le fichier ne doit en porter aucun (ni album, ni mail). R compte ce qui a été ôté. */
function voyTexte(v,max,R){if(typeof v!=="string")return"";
  /* un texte énorme est coupé avant tout travail (il gèlerait le téléphone) ; la coupe fine vient après */
  if(v.length>max*4+400){v=v.slice(0,max*4+400);if(R)R.coupes++}
  /* caractères de commande ôtés (sauf saut de ligne), espaces resserrés */
  let s="";for(const c of v){const n=c.codePointAt(0);s+=n===10?"\n":n<32||n===127?" ":c}
  /* adresses e-mail d'abord (sinon leur domaine partirait seul). Puis les liens : écrits avec « http » ou « www »,
     suivis d'un chemin (un album, une carte), ou nus en minuscules avec une terminaison qui n'est pas un mot. */
  const sans=s.replace(/\b(?:https?:\/\/|www\.)\S+/gi,"").replace(/\S+@\S+\.\S+/g,"")
    .replace(/(^|[\s("'«:])(?:[A-Za-z0-9-]+\.)+(?:com|fr|gr|gl|org|net|io|ly|app|me|eu|be|it|co|info|ch|de)\/\S*/g,"$1")
    .replace(/(^|[\s("'«:])(?:[A-Za-z0-9-]+\.)+(?:com|fr|gr|org)(?![\p{L}\p{N}_-])(?:[?#]\S+)?/gu,"$1");
  if(sans!==s&&R)R.liens++;
  s=sans.replace(/[ \t]+/g," ").trim();
  if(s.length>max){if(R)R.coupes++;s=Array.from(s).slice(0,max).join("").trim()}
  return s}

/* ---------- le paquet : un seul fichier par voyage ----------
   « VOYAGE-PAQUET 1\n », dix chiffres (longueur du texte en octets), « \n », le texte JSON du voyage au
   format 1 avec la table « paquet » [{id, octets}], puis les images à la suite, dans l'ordre de la table.
   L'appli ne lit que l'en-tête, puis le texte, puis chaque image par morceau : jamais tout le fichier d'un coup. */
function voyEnteteLong(){return 27}
/* début du fichier (27 octets) → {n: longueur du texte} ou {erreur} ; aucune mémoire prise sur une taille annoncée */
function voyEntete(o){const M=voyMax();if(!o||o.length<voyEnteteLong())return{erreur:"Ce fichier est vide ou coupé."};
  let s="";for(let i=0;i<voyEnteteLong();i++)s+=String.fromCharCode(o[i]);
  const m=/^VOYAGE-PAQUET (\d+)\n(\d{10})\n$/.exec(s);
  if(/^BATEAU-PAQUET /.test(s))return{erreur:"C'est le fichier d'un bateau, pas d'un voyage : ouvre le voyage, puis « Ajouter le bateau »."};
  if(!m)return{erreur:"Ce fichier n'est pas un voyage préparé pour l'appli."};
  if(m[1]!=="1")return{erreur:"Ce fichier est d'une forme plus récente que l'appli. Mets l'appli à jour, puis recommence."};
  const n=+m[2];if(n<2||n>M.json)return{erreur:"Ce fichier est abîmé (texte du voyage trop long)."};
  return{n}}
/* table des images : où chacune commence, sans chevauchement, et le fichier a exactement la bonne taille */
function voyTable(table,debut,taille){const M=voyMax(),L=[],vus={};let pos=debut;
  if(!Array.isArray(table))return{erreur:"Ce fichier est abîmé (table des photos absente)."};
  if(table.length>M.photos)return{erreur:"Trop de photos dans ce fichier ("+table.length+", "+M.photos+" au plus)."};
  for(const x of table){
    if(!x||!voyIdOk(x.id)||vus["p:"+x.id]||!voyEntier(x.octets,1,M.origine))return{erreur:"Ce fichier est abîmé (table des photos)."};
    vus["p:"+x.id]=1;L.push({id:x.id,debut:pos,fin:pos+x.octets});pos+=x.octets}
  if(pos!==taille)return{erreur:pos>taille?"Ce fichier est coupé : il manque la fin. Renvoie-le sur le téléphone.":"Ce fichier est abîmé (trop long)."};
  if(taille>M.paquet)return{erreur:"Ce voyage pèse plus de 60 Mo."};
  return{photos:L}}
/* le texte du voyage → objet, ou une erreur neutre (le message du navigateur citerait un extrait du texte) */
function voyJson(t){try{const o=JSON.parse(t);return o&&typeof o==="object"&&!Array.isArray(o)?{o}:{erreur:"Ce fichier est abîmé (texte du voyage illisible)."}}catch(_){return{erreur:"Ce fichier est abîmé (texte du voyage illisible)."}}}

/* ---------- filtre strict du format 1 ----------
   Rend {ok:true, v, refus:[{ou, pourquoi}], ignores:[noms], notes:{liens, coupes}} ou {ok:false, erreur}.
   « v » a la forme exacte de ce qui sera écrit ; ce qui est refusé est nommé, jamais deviné. */
function voyEnums(){return{
  moyen:["voilier","avion","train","voiture","pied","ferry","bus","taxi","autre"],
  type:["depart","passage","bain","port","nuit","inconnu"],preuve:["position","photo","saisi","aucune"],
  lieu:["mouillage","port","ville","site"],preuveLieu:["position","photo","saisi"],
  genre:["gens","lieu","interet","paysage"],vis:["voyage","moi"],source:["positions","estime"],
  mnSource:["calcul","saisi","positions","estime"],
  vent:["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSO","SO","OSO","O","ONO","NO","NNO"]}}
/* Recopie les champs permis de o d'après un modèle {champ: fonction(valeur) → valeur ou undefined}.
   Un champ absent, vide ou hors limites est omis (jamais 0 ni une valeur devinée) ; un champ inconnu est compté. */
function voyChamps(o,modele,ctx,ou){const out={};
  for(const k of voyCles(o)){if(!Object.prototype.hasOwnProperty.call(modele,k)){if(ctx.ignores.indexOf(ou+"."+k)<0&&ctx.ignores.length<40)ctx.ignores.push(ou+"."+k);ctx.nIgnores++;continue}
    const v=modele[k](o[k]);if(v!==undefined&&v!==""&&v!==null)out[k]=v;
    /* une valeur donnée mais mal écrite (preuve inconnue, heure impossible, nombre hors limites) est écartée, et on le dit */
    else if(o[k]!==undefined&&o[k]!==null&&o[k]!==""&&o[k]!==false&&ctx.ecarts&&typeof o[k]!=="object"){const n=ou+"."+k;ctx.nEcarts++;if(ctx.ecarts.indexOf(n)<0&&ctx.ecarts.length<40)ctx.ecarts.push(n)}}
  return out}
function voyModeles(ctx){const E=voyEnums(),R=ctx.notes,
  txt=n=>v=>voyTexte(v,n,R)||undefined,num=(a,b)=>v=>voyNombre(v,a,b)?v:undefined,ent=(a,b)=>v=>voyEntier(v,a,b)?v:undefined,
  parmi=L=>v=>L.indexOf(v)>=0?v:undefined,oui=v=>v===true?true:undefined;
  /* matin, midi, soir (facultatif) : {ciel, t, vent, ventDe, rafales} pour chacun ; un moment vide ou inconnu n'est pas gardé */
  const moment=v=>{const m=voyChamps(v,{ciel:txt(40),t:num(-30,60),vent:num(0,150),rafales:num(0,200),ventDe:parmi(E.vent)},ctx,"meteo.moments");return voyCles(m).length?m:undefined};
  const moments=v=>{if(!v||typeof v!=="object"||Array.isArray(v))return undefined;const o={};
    for(const k of voyCles(v)){if(VOY_MOMENTS.indexOf(k)<0){ctx.nIgnores++;if(ctx.ignores.indexOf("meteo.moments."+k)<0&&ctx.ignores.length<40)ctx.ignores.push("meteo.moments."+k);continue}const x=moment(v[k]);if(x)o[k]=x}
    return voyCles(o).length?o:undefined};
  const meteo=v=>{const m=voyChamps(v,{ciel:txt(40),tmin:num(-30,60),tmax:num(-30,60),vent:num(0,150),rafales:num(0,200),ventDe:parmi(E.vent),houle:num(0,20),eau:num(-2,40),niveau:ent(1,4),moments},ctx,"meteo");return voyCles(m).length?m:undefined};
  const points=v=>{if(!Array.isArray(v))return undefined;const L=[];
    for(const p of v.slice(0,voyMax().points))if(p&&voyNombre(p.a,-90,90)&&voyNombre(p.o,-180,180))L.push({a:p.a,o:p.o});
    if(v.length>voyMax().points)R.coupes++;return L.length?L:undefined};
  const trajet=v=>{const t=voyChamps(v,{moyen:parmi(E.moyen),mn:num(0,400),mnEstime:num(0,400),mnSource:parmi(E.mnSource),source:parmi(E.source),points},ctx,"trajet");return voyCles(t).length?t:undefined};
  return{
    voyage:{cle:v=>voyIdOk(v)?v:undefined,titre:txt(80),debut:v=>voyDateOk(v)?v:undefined,fin:v=>voyDateOk(v)?v:undefined,zone:txt(80),bateau:txt(40),resume:txt(600),
      vedettes:v=>Array.isArray(v)?v.filter(voyIdOk).slice(0,3):undefined,mn:num(0,9999),mnSource:parmi(E.mnSource),eau:txt(80),
      vols:v=>{if(!Array.isArray(v))return undefined;const L=v.slice(0,10).map(x=>voyTexte(x,120,R)).filter(Boolean);return L.length?L:undefined}},
    jour:{ordre:ent(1,99),titre:txt(80),moyen:parmi(E.moyen),note:txt(600),mn:num(0,400),mnSource:parmi(E.mnSource),meteo,etapes:v=>v},
    etape:{id:v=>voyIdOk(v)?v:undefined,lieu:v=>voyIdOk(v)?v:undefined,nom:txt(80),type:parmi(E.type),h:v=>typeof v==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v)?v:undefined,note:txt(600),preuve:parmi(E.preuve),trajet},
    lieu:{nom:txt(80),a:num(-90,90),o:num(-180,180),type:parmi(E.lieu),preuve:parmi(E.preuveLieu)},
    photo:{jour:v=>voyDateOk(v)?v:undefined,etape:v=>voyIdOk(v)?v:undefined,lieu:v=>voyIdOk(v)?v:undefined,ordre:ent(0,9999),legende:txt(500),genre:parmi(E.genre),
      vis:parmi(E.vis),pourquoiMoi:txt(80),l:ent(1,20000),h:ent(1,20000),octets:ent(1,voyMax().origine),vedette:oui,choisie:oui},
    suppose:{ou:txt(120),quoi:txt(300)}}}
function voyFiltrer(o){const M=voyMax(),ctx={ignores:[],nIgnores:0,ecarts:[],nEcarts:0,notes:{liens:0,coupes:0}},refus=[],non=(ou,pourquoi)=>{if(refus.length<200)refus.push({ou,pourquoi})};
  if(!o||typeof o!=="object"||Array.isArray(o))return{ok:false,erreur:"Ce fichier est abîmé (texte du voyage illisible)."};
  if(o.format!==1)return{ok:false,erreur:voyEntier(o.format,2,999)?"Ce fichier est au format "+o.format+", plus récent que l'appli. Mets l'appli à jour, puis recommence.":"Ce fichier n'a pas de numéro de format connu : rien n'est importé."};
  const Mo=voyModeles(ctx);
  for(const k of voyCles(o))if(["format","voyage","jours","lieux","photos","suppose","paquet"].indexOf(k)<0){ctx.ignores.push(k);ctx.nIgnores++}
  const voyage=voyChamps(o.voyage,Mo.voyage,ctx,"voyage");
  if(!voyage.cle)return{ok:false,erreur:"Ce fichier ne dit pas de quel voyage il s'agit (clé absente ou mal écrite)."};
  if(!voyage.titre)return{ok:false,erreur:"Ce voyage n'a pas de titre."};
  const dates=voyDates(voyage.debut,voyage.fin);
  if(!dates.length)return{ok:false,erreur:"Les dates de ce voyage manquent, sont à l'envers ou couvrent plus de deux mois."};
  /* lieux : sans position, un lieu ne sert à rien sur la carte */
  const lieux={};
  for(const id of voyCles(o.lieux)){
    if(!voyIdOk(id)){non("lieu","identifiant mal écrit");continue}
    if(voyCles(lieux).length>=M.lieux){non("lieu "+id,"trop de lieux ("+M.lieux+" au plus)");continue}
    const l=voyChamps(o.lieux[id],Mo.lieu,ctx,"lieu");
    if(l.a===undefined||l.o===undefined){non("lieu "+id,"position absente ou impossible");continue}
    lieux[id]=l}
  /* jours : la date est dans le voyage ; étapes dans l'ordre du fichier, identifiant unique dans tout le voyage */
  const jours={},etapeJour={};
  for(const d of voyCles(o.jours)){
    if(!voyDateOk(d)||dates.indexOf(d)<0){non("jour "+(voyDateOk(d)?d:"?"),"date hors du voyage");continue}
    const j=voyChamps(o.jours[d],Mo.jour,ctx,"jour"),brut=Array.isArray(j.etapes)?j.etapes:[];delete j.etapes;const L=[];
    for(const x of brut){
      if(L.length>=M.etapes){non("jour "+d,"trop d'étapes ("+M.etapes+" au plus)");break}
      const e=voyChamps(x,Mo.etape,ctx,"etape");
      if(!e.id){non("étape du "+d,"identifiant absent ou mal écrit");continue}
      if(etapeJour[e.id]){non("étape "+e.id,"identifiant en double");continue}
      if(e.lieu&&!lieux[e.lieu]){non("étape "+e.id,"lieu inconnu, étape gardée sans lieu");delete e.lieu}
      etapeJour[e.id]=d;L.push(e)}
    if(L.length)j.etapes=L;jours[d]=j}
  /* photos : jour dans le voyage (même sans étape ce jour-là) ; renvois cassés ôtés, la photo reste */
  const photos={};
  for(const id of voyCles(o.photos)){
    if(!voyIdOk(id)){non("photo","identifiant mal écrit");continue}
    if(voyCles(photos).length>=M.photos){non("photo "+id,"trop de photos ("+M.photos+" au plus)");continue}
    const p=voyChamps(o.photos[id],Mo.photo,ctx,"photo");
    if(!p.jour||dates.indexOf(p.jour)<0){non("photo "+id,"jour absent ou hors du voyage");continue}
    if(p.etape&&etapeJour[p.etape]!==p.jour){non("photo "+id,"étape inconnue ce jour-là, photo gardée sur le jour");delete p.etape}
    if(p.lieu&&!lieux[p.lieu]){non("photo "+id,"lieu inconnu, photo gardée sur le jour");delete p.lieu}
    /* dans le doute, pour le skipper seul */
    if(p.vis!=="voyage")p.vis="moi";
    photos[id]=p}
  /* vedettes : des photos qui existent, jamais une photo « moi » */
  if(voyage.vedettes){const V=voyage.vedettes.filter(id=>photos[id]&&photos[id].vis==="voyage");if(V.length<voyage.vedettes.length)non("vedettes","photo absente ou gardée pour le skipper");if(V.length)voyage.vedettes=V;else delete voyage.vedettes}
  const suppose=[];
  if(Array.isArray(o.suppose))for(const x of o.suppose.slice(0,M.suppose)){const s=voyChamps(x,Mo.suppose,ctx,"suppose");if(s.quoi)suppose.push(s)}
  for(const n of ctx.ecarts)non(n,"valeur mal écrite, écartée (le reste est gardé)");
  return{ok:true,v:{voyage,jours,lieux,photos,suppose},refus,ignores:ctx.ignores,nIgnores:ctx.nIgnores,notes:ctx.notes}}

/* ---------- avec une IA (#391) ----------
   L'export est un texte : la demande à donner à l'IA, puis le voyage au format 1, sans photos. Au retour, seul le
   bloc JSON est lu (le bavardage autour est ignoré) et repasse par voyFiltrer, la même porte que le fichier. */
function voyExport(v){const ctx={ignores:[],nIgnores:0,notes:{liens:0,coupes:0}},Mo=voyModeles(ctx),voyage=voyChamps(v.fiche,Mo.voyage,ctx,"voyage");delete voyage.vedettes;
  const jours={},lieux={};
  for(const d of voyCles(v.jours)){const j=voyChamps(v.jours[d],Mo.jour,ctx,"jour");if(j.etapes)j.etapes=j.etapes.map(e=>voyChamps(e,Mo.etape,ctx,"etape"));jours[d]=j}
  for(const id of voyCles(v.lieux))lieux[id]=voyChamps(v.lieux[id],Mo.lieu,ctx,"lieu");
  return{format:1,voyage,jours,lieux}}
function voyExportTexte(o){return["VOYAGE EN BATEAU, format 1. Modifie ce voyage, ou prépares-en un autre au même format.",
  "Règles : réponds par UN SEUL bloc JSON complet. Dates AAAA-MM-JJ, deux mois au plus. Identifiants en minuscules, chiffres et tirets.",
  "lieux : nom, a (latitude), o (longitude), type (mouillage, port, ville, site). jours : une entrée par date, avec titre, moyen (voilier, ferry, avion, voiture, pied…), note et etapes.",
  "etapes : id (unique dans tout le voyage), lieu (un identifiant de lieux), type (depart, passage, bain, port, nuit), h (HH:MM), note.",
  "N'invente rien : sans position sûre, ne crée pas le lieu. Ni adresse web ni adresse e-mail.","",JSON.stringify(o,null,1)].join("\n")}
/* le texte rendu par l'IA → {o} ou {erreur}. cle : toujours neuve, tirée du texte, pour ne jamais écraser un
   voyage existant et ses photos ; le même texte redonne la même clé. */
function voyTexteObjet(t){const a=String(t||"").indexOf("{"),b=String(t||"").lastIndexOf("}");
  return a<0||b<a?{erreur:"Je ne trouve pas de bloc JSON complet dans ce texte : copie toute la réponse."}:voyJson(String(t).slice(a,b+1))}
function voyTexteCle(t){let h=2166136261;for(let i=0;i<t.length;i++)h=Math.imul(h^t.charCodeAt(i),16777619);return"ia-"+(h>>>0).toString(36)}
function voyTexteLu(t){const j=voyTexteObjet(t);if(j.erreur)return j;const o=j.o;
  o.voyage=Object.assign({},o.voyage,{cle:voyTexteCle(JSON.stringify(o))});delete o.voyage.vedettes;o.photos={};delete o.paquet;
  return voyFiltrer(o)}

/* ---------- milles, résumé, météo ----------
   Milles : la voile seulement. Un jour en voilier compte ses milles saisis (jours.mn), sinon la somme de ses
   trajets en voilier ; un jour en voilier sans aucun nombre rend le total « au moins ». */
function voyMillesJour(j){if(!j)return{mn:0,connu:true};
  const T=(j.etapes||[]).map(e=>e.trajet).filter(t=>t&&(t.moyen||j.moyen)==="voilier"), /* sans moyen écrit : celui du jour, comme sur la carte */somme=T.reduce((s,t)=>s+(voyNombre(t.mn,0,400)?t.mn:voyNombre(t.mnEstime,0,400)?t.mnEstime:0),0),
    tous=T.every(t=>voyNombre(t.mn,0,400)||voyNombre(t.mnEstime,0,400));
  if(j.moyen==="voilier"){if(voyNombre(j.mn,0,400))return{mn:j.mn,connu:true};return T.length?{mn:somme,connu:tous}:{mn:0,connu:false}}
  /* jour à terre, en avion… : seuls ses trajets en voilier comptent, s'il en a */
  return{mn:somme,connu:tous}}
function voyMilles(v){let mn=0,connu=true;for(const d of voyCles(v.jours)){const r=voyMillesJour(v.jours[d]);mn+=r.mn;if(!r.connu)connu=false}
  /* total saisi par le skipper : il l'emporte sur le calcul */
  if(v.voyage&&v.voyage.mnSource==="saisi"&&voyNombre(v.voyage.mn,0,9999))return{mn:Math.round(v.voyage.mn*10)/10,connu:true};
  return{mn:Math.round(mn),connu}}
function voyMillesTexte(r){return r.mn||r.connu?(r.connu?"":"au moins ")+String(Math.round(r.mn*10)/10).replace(".",",")+" milles à la voile":"milles inconnus"}
/* la météo de la semaine, d'après les jours qui en ont une ; null : inconnue */
function voyMeteo(jours){let n=0,vent=-1,raf=-1,houle=-1,niv=-1,tmin=99,tmax=-99;
  for(const d of voyCles(jours)){const m=jours[d]&&jours[d].meteo;if(!m)continue;n++;
    if(voyNombre(m.vent,0,150))vent=Math.max(vent,m.vent);if(voyNombre(m.rafales,0,200))raf=Math.max(raf,m.rafales);
    if(voyNombre(m.houle,0,20))houle=Math.max(houle,m.houle);if(voyEntier(m.niveau,1,4))niv=Math.max(niv,m.niveau);
    if(voyNombre(m.tmin,-30,60))tmin=Math.min(tmin,m.tmin);if(voyNombre(m.tmax,-30,60))tmax=Math.max(tmax,m.tmax)}
  if(!n||(vent<0&&houle<0&&niv<0))return null;
  const r={};if(vent>=0)r.vent=vent;if(raf>=0)r.rafales=raf;if(houle>=0)r.houle=houle;
  /* sans niveau écrit, celui du vent le plus fort (mêmes seuils que le carnet : 10, 16, 22 nœuds) */
  r.niveau=niv>=1?niv:vent<10?1:vent<16?2:vent<22?3:4;if(tmin<=tmax){r.tmin=tmin;r.tmax=tmax}return r}
/* niveau : 1 calme, 2 tranquille, 3 agité, 4 musclé : les mots du carnet de la croisière (WXNIV), pour l'échelle 1 à 4 des fichiers */
function voyMeteoTexte(m){if(!m||!voyEntier(m.niveau,1,4))return"météo inconnue";
  const P=["Au plus fort : "+["calme","tranquille","agité","musclé"][m.niveau-1]];
  if(voyNombre(m.vent,0,150)&&m.vent>0)P.push("vent jusqu'à "+Math.round(m.vent)+" nd"+(voyNombre(m.rafales,0,200)&&m.rafales>m.vent?", rafales "+Math.round(m.rafales):""));
  else if(voyNombre(m.rafales,0,200)&&m.rafales>0)P.push("rafales jusqu'à "+Math.round(m.rafales)+" nd");
  if(voyNombre(m.houle,0,20))P.push("houle jusqu'à "+String(Math.round(m.houle*10)/10).replace(".",",")+" m");
  return P.join(" · ")}
/* Météo d'un jour, comme sur la maquette : le ciel en picto, le vent « d'où il vient » en toutes lettres, le niveau nommé. */
function voyCielIco(c){const t=String(c||"").toLowerCase();
  return/orage/.test(t)?"⛈️":/neige/.test(t)?"🌨️":/pluie|averse|bruine/.test(t)?"🌧️":/brume|brouillard/.test(t)?"🌫️":/clairc|voil|variable|partiel/.test(t)?"⛅":/nuage|couvert|gris/.test(t)?"☁️":/soleil|beau|clair|dégagé/.test(t)?"☀️":""}
/* les 16 côtés que le filtre accepte : nom en toutes lettres et cap en degrés (pour la flèche) */
const VOY_VENTS={N:["du nord",0],NNE:["du nord-nord-est",22.5],NE:["du nord-est",45],ENE:["d'est-nord-est",67.5],E:["d'est",90],ESE:["d'est-sud-est",112.5],SE:["du sud-est",135],SSE:["du sud-sud-est",157.5],
  S:["du sud",180],SSO:["du sud-sud-ouest",202.5],SO:["du sud-ouest",225],OSO:["d'ouest-sud-ouest",247.5],O:["d'ouest",270],ONO:["d'ouest-nord-ouest",292.5],NO:["du nord-ouest",315],NNO:["du nord-nord-ouest",337.5]};
const voyVentConnu=d=>typeof d==="string"&&Object.prototype.hasOwnProperty.call(VOY_VENTS,d); /* « constructor » n'est pas un vent */
function voyVentNom(d){return voyVentConnu(d)?VOY_VENTS[d][0]:""}
/* niveau d'un jour : celui du fichier, sinon celui du vent (mêmes seuils que la semaine) ; 0 : inconnu */
function voyNiveauJour(m){if(!m)return 0;if(voyEntier(m.niveau,1,4))return m.niveau;return voyNombre(m.vent,0,150)?(m.vent<10?1:m.vent<16?2:m.vent<22?3:4):0 /* des rafales seules ne disent pas le niveau */}
/* force Beaufort d'un vent en nœuds ; cap d'où vient le vent, en degrés (pour la flèche) ; eau de mer moyenne du voyage */
function voyForce(kn){const B=[1,4,7,11,17,22,28,34,41,48,56,64];let i=0;while(i<B.length&&kn>=B[i])i++;return i}
function voyVentCap(d){return voyVentConnu(d)?VOY_VENTS[d][1]:null}
function voyEau(jours){let s=0,n=0;for(const d of voyCles(jours||{})){const m=jours[d]&&jours[d].meteo;if(m&&voyNombre(m.eau,-2,40)){s+=m.eau;n++}}return n?Math.round(s/n):null}
function voyNiveauNom(n){return["","Calme","Tranquille","Agité","Musclé"][n]||""}
function voyMeteoJour(m){if(!m)return"";const P=[];
  if(m.ciel)P.push(m.ciel);if(voyNombre(m.houle,0,20))P.push("houle "+String(m.houle).replace(".",",")+" m");
  if(voyNombre(m.vent,0,150))P.push("vent"+(voyVentNom(m.ventDe)?" "+voyVentNom(m.ventDe):"")+" "+Math.round(m.vent)+" nd (force "+voyForce(m.vent)+")"+(voyNombre(m.rafales,0,200)?", rafales "+Math.round(m.rafales):""));
  else if(voyNombre(m.rafales,0,200))P.push("rafales "+Math.round(m.rafales)+" nd");
  if(voyNombre(m.tmax,-30,60))P.push((voyNombre(m.tmin,-30,60)&&Math.round(m.tmin)!==Math.round(m.tmax)?Math.round(m.tmin)+" à ":"")+Math.round(m.tmax)+" °C");
  if(voyNombre(m.eau,-2,40))P.push("eau "+Math.round(m.eau)+" °C");return P.join(" · ")}
/* Matin, midi, soir d'un jour, dans cet ordre, pour l'écran : [{nom, ico, ciel, ligne, rafales}]. Seuls les moments
   connus sont rendus ; un voyage importé sans eux rend une liste vide. */
const VOY_MOMENTS=["matin","midi","soir"];
function voyMoments(m){const M=m&&m.moments,L=[];if(!M||typeof M!=="object")return L;
  for(const k of VOY_MOMENTS){const x=Object.prototype.hasOwnProperty.call(M,k)&&M[k];if(!x||typeof x!=="object")continue;const P=[];
    if(voyNombre(x.t,-30,60))P.push(Math.round(x.t)+" °C");
    if(voyNombre(x.vent,0,150))P.push((voyVentConnu(x.ventDe)?x.ventDe+" ":"")+Math.round(x.vent)+" nd");
    const ciel=typeof x.ciel==="string"?x.ciel:"",raf=voyNombre(x.rafales,0,200)?Math.round(x.rafales):null;
    if(!ciel&&!P.length&&raf===null)continue;
    L.push({nom:k.charAt(0).toUpperCase()+k.slice(1),ico:voyCielIco(ciel),ciel,ligne:P.join(" · "),rafales:raf})}
  return L}
/* Le tableau de la semaine : une colonne par jour ({d, niv, ico, houle, de, vent, raf, haut}), « haut » de 0 à 1
   pour la barre (rafales, sinon vent, rapportés au plus fort de la semaine). null : aucun jour n'a de météo. */
function voyMeteoTable(jours,dates){let max=0,n=0;const L=dates.map(d=>{const m=jours&&jours[d]&&jours[d].meteo;if(!m)return{d};n++;
    const vent=voyNombre(m.vent,0,150)?Math.round(m.vent):null,raf=voyNombre(m.rafales,0,200)?Math.round(m.rafales):null,f=Math.max(raf||0,vent||0);max=Math.max(max,f);
    return{d,niv:voyNiveauJour(m),ico:voyCielIco(m.ciel),houle:voyNombre(m.houle,0,20)?String(Math.round(m.houle*10)/10).replace(".",","):"",de:voyVentNom(m.ventDe)?m.ventDe:"",cap:voyVentCap(m.ventDe),tmax:voyNombre(m.tmax,-30,60)?Math.round(m.tmax):null,vent,raf,f}});
  if(!n)return null;for(const x of L)if("f"in x){x.haut=max?Math.max(.15,x.f/max):.15;delete x.f}return L}
/* Ce que la fiche dit du voyage : une seule fonction, rappelée après toute correction (lot « corriger »). */
function voyResume(v){const mi=voyMilles(v),m=voyMeteo(v.jours),P=[];let nbEtapes=0;
  for(const d of voyCles(v.jours))for(const e of v.jours[d].etapes||[]){nbEtapes++;const l=e.lieu&&v.lieux[e.lieu];if(l)P.push([l.a,l.o])}
  if(!P.length)for(const id of voyCles(v.lieux))P.push([v.lieux[id].a,v.lieux[id].o]);
  const r={mn:mi.mn,mnSur:mi.connu,nbJours:voyDates(v.voyage.debut,v.voyage.fin).length,nbEtapes};
  if(P.length)r.centre={a:+(P.reduce((s,p)=>s+p[0],0)/P.length).toFixed(3),o:+(P.reduce((s,p)=>s+p[1],0)/P.length).toFixed(3)};
  if(m)r.meteo=m;return r}

/* ---------- documents à écrire ----------
   {fiche, jours:{date:doc}, lieux:{id:doc}, photos:{id:doc sans image}, prive:{import, suppose, photos}}.
   La fiche est lue par les personnes désignées : ni image, ni nombre de photos, ni nom du fichier. */
function voyVedetteJour(photos,d){const L=voyPhotosDuJour(photos,d);return(L.find(p=>p.vedette)||L.find(p=>p.vis==="voyage")||L[0]||{}).id||""}
function voyDocs(v,uid,quand){const R=voyResume(v),V=v.voyage,fiche={proprio:uid,etat:"import",format:1,titre:V.titre,debut:V.debut,fin:V.fin,maj:quand};
  /* les vols restent au skipper (dossier réservé) : aucun écran ne les montre aux personnes désignées */
  for(const k of["zone","bateau","resume","eau","vedettes"])if(V[k]!==undefined)fiche[k]=V[k];
  Object.assign(fiche,R);
  if(V.mnSource==="saisi"&&voyNombre(V.mn,0,9999))fiche.mnSource="saisi";
  const jours={};for(const d of voyCles(v.jours)){jours[d]=Object.assign({},v.jours[d]);const ve=voyVedetteJour(v.photos,d);if(ve)jours[d].vedette=ve}
  /* un jour qui n'a que des photos existe aussi : la lecture le montre « sans étape connue » */
  for(const id of voyCles(v.photos)){const d=v.photos[id].jour;if(!jours[d]){jours[d]={};const ve=voyVedetteJour(v.photos,d);if(ve)jours[d].vedette=ve}}
  /* textes : la croisière passée en historique seulement (ticket 407), jamais un fichier. La fiche le dit, pour ne lire ce dossier que s'il existe. */
  const textes=v.textes||{};if(voyCles(textes).length)fiche.textes=true;
  const photos={},propose={};
  for(const id of voyCles(v.photos)){const p=v.photos[id],doc={jour:p.jour,ordre:p.ordre===undefined?9999:p.ordre};
    for(const k of["etape","lieu","legende","genre"])if(p[k]!==undefined)doc[k]=p[k];
    photos[id]=doc;
    /* proposition « voyage ou moi » et sa raison : pour le skipper seul, jamais dans la photo */
    propose[id]=p.pourquoiMoi?{vis:p.vis,pourquoi:p.pourquoiMoi}:{vis:p.vis}}
  return{fiche,jours,lieux:v.lieux,photos,textes,prive:{suppose:{liste:v.suppose},photos:{propose},voyage:{vols:V.vols||[]}}}}
/* identifiant du voyage : calculé, pour que deux téléphones du même skipper tombent sur le même voyage.
   hex : SHA-256 de « compte:clé du fichier ». En recette, « rec- » devant. */
function voyIdDe(hex,rec){return typeof hex==="string"&&/^[0-9a-f]{20,}$/.test(hex)?(rec?"rec-":"")+hex.slice(0,20):""}
/* depuis la recette, seuls les voyages « rec- » se listent, s'écrivent et s'effacent ; depuis la vraie appli, jamais */
function voyIciOk(id,rec){return typeof id==="string"&&/^[a-z0-9][a-z0-9-]{0,39}$/.test(id)&&(id.slice(0,4)==="rec-")===!!rec}
/* poids d'une écriture en octets (un accent compte double) */
function voyPoids(x){const s=JSON.stringify(x);let n=s.length;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);if(c>127)n+=c>0x7FF?2:1}return n}
/* [[col, id, données ou null, mode]] → lots de 3 Mo et 400 écritures au plus. « liees » : nombre d'écritures
   à ne jamais séparer (photo et grande image : 2). Une écriture de plus de 1 Mio est refusée : {erreur}. */
function voyLots(E,liees){const M=voyMax(),k=liees||1,L=[];let lot=[],poids=0;
  for(let i=0;i<E.length;i+=k){const g=E.slice(i,i+k);let p=0;
    for(const e of g){const q=e[2]===null?100:voyPoids(e[2])+100;if(q>M.doc)return{erreur:"doc",ou:e[0]};p+=q}
    if(lot.length&&(poids+p>M.lot||lot.length+g.length>M.ecritures)){L.push(lot);lot=[];poids=0}
    lot=lot.concat(g);poids+=p}
  if(lot.length)L.push(lot);return{lots:L}}

/* marque d'un document corrigé dans l'appli (jamais acceptée d'un fichier) */
function voyRevOk(v){return typeof v==="string"&&/^[a-z0-9]{4,20}$/.test(v)?v:undefined}

/* ---------- relecture de la base ----------
   Ce qui revient de la base repasse par les mêmes modèles : une donnée abîmée est omise, jamais affichée telle quelle. */
function voyImgOk(s,max){return typeof s==="string"&&s.length<=max&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(s)}
function voyEtats(){return["import","complet","retrait","retire"]}
function cleanVFiche(d){if(!d||typeof d!=="object")return null;const ctx={ignores:[],nIgnores:0,notes:{liens:0,coupes:0}},Mo=voyModeles(ctx);
  const f=voyChamps(d,Object.assign({},Mo.voyage,{etat:v=>voyEtats().indexOf(v)>=0?v:undefined,reprise:v=>v===true?true:undefined,format:v=>voyEntier(v,1,999)?v:undefined,
    proprio:v=>typeof v==="string"&&v.length<=128?v:undefined,mnSur:v=>v===true||v===false?v:undefined,nbJours:v=>voyEntier(v,0,99)?v:undefined,nbEtapes:v=>voyEntier(v,0,9999)?v:undefined,
    maj:v=>voyNombre(v,0,1e14)?v:undefined,rev:voyRevOk,choisi:v=>v===true?true:undefined,textes:v=>v===true?true:undefined,
    centre:v=>v&&voyNombre(v.a,-90,90)&&voyNombre(v.o,-180,180)?{a:v.a,o:v.o}:undefined,
    bat:cleanBatFiche,
    meteo:v=>{if(!v||typeof v!=="object")return undefined;const m={};for(const k of["vent","rafales","houle","tmin","tmax"])if(voyNombre(v[k],-30,200))m[k]=v[k];if(voyEntier(v.niveau,1,4))m.niveau=v.niveau;return m.niveau===undefined?undefined:m}}),ctx,"fiche");
  /* mnSur est un oui ou non : « faux » ne doit pas être pris pour « absent » */
  if(d.mnSur===false)f.mnSur=false;
  if(!f.etat||!f.titre||!voyDates(f.debut,f.fin).length)return null;
  return f}
function cleanVJours(L,fiche){const ctx={ignores:[],nIgnores:0,notes:{liens:0,coupes:0}},Mo=voyModeles(ctx),dates=voyDates(fiche.debut,fiche.fin),out={},vus={};
  for(const d of Array.isArray(L)?L:[]){if(!d||dates.indexOf(d.id)<0)continue;
    const j=voyChamps(d,Object.assign({},Mo.jour,{id:()=>undefined,vedette:v=>voyIdOk(v)?v:undefined,rev:voyRevOk,vch:v=>v===true?true:undefined}),ctx,"jour"),E=[];
    for(const x of Array.isArray(j.etapes)?j.etapes.slice(0,voyMax().etapes):[]){const e=voyChamps(x,Mo.etape,ctx,"etape");if(e.id&&!vus[e.id]){vus[e.id]=1;E.push(e)}}
    if(E.length)j.etapes=E;else delete j.etapes;out[d.id]=j}
  return out}
function cleanVLieux(L){const ctx={ignores:[],nIgnores:0,notes:{liens:0,coupes:0}},Mo=voyModeles(ctx),out={};
  for(const d of Array.isArray(L)?L:[]){if(!d||!voyIdOk(d.id))continue;const l=voyChamps(d,Object.assign({},Mo.lieu,{id:()=>undefined,rev:voyRevOk}),ctx,"lieu");if(l.a!==undefined&&l.o!==undefined)out[d.id]=l}
  return out}
/* une photo relue : sa vignette doit être un vrai JPEG intégré, sinon la photo est écartée */
function cleanVPhotos(L,fiche){const ctx={ignores:[],nIgnores:0,notes:{liens:0,coupes:0}},Mo=voyModeles(ctx),dates=voyDates(fiche.debut,fiche.fin),out=[];
  for(const d of Array.isArray(L)?L:[]){if(!d||!voyIdOk(d.id)||dates.indexOf(d.jour)<0)continue;
    const p=voyChamps(d,{jour:Mo.photo.jour,etape:Mo.photo.etape,lieu:Mo.photo.lieu,ordre:Mo.photo.ordre,legende:Mo.photo.legende,genre:Mo.photo.genre,l:Mo.photo.l,h:Mo.photo.h,
      img:v=>voyImgOk(v,voyMax().vignette*2)?v:undefined,src:v=>typeof v==="string"&&/^[0-9a-f]{8,64}$/.test(v)?v:undefined,id:()=>undefined,po:v=>voyNombre(v,1,1e7)?v:undefined,ouverte:()=>undefined,cachee:()=>undefined,cacheePar:()=>undefined,cacheeAt:()=>undefined,place:v=>v===true?true:undefined,ajoutee:v=>v===true?true:undefined},ctx,"photo");
    if(!p.img)continue;p.id=d.id;p.ouverte=d.ouverte===true;p.cachee=d.cachee!==false;
    /* qui a caché, et quand : pour décider (seul le propriétaire reçoit une photo cachée) */
    if(p.cachee){if(typeof d.cacheePar==="string"&&d.cacheePar.length<=128)p.par=d.cacheePar;const t=voyHeure(d.cacheeAt);if(t)p.le=t}
    out.push(p)}
  return voyTri(out)}
function cleanVSuppose(d){const ctx={ignores:[],nIgnores:0,notes:{liens:0,coupes:0}},Mo=voyModeles(ctx),out=[];
  for(const x of d&&Array.isArray(d.liste)?d.liste.slice(0,voyMax().suppose):[]){const s=voyChamps(x,Mo.suppose,ctx,"suppose");if(s.quoi)out.push(s)}
  return out}

/* ---------- étapes et photos d'un jour ---------- */
function voyTri(L){return L.slice().sort((a,b)=>(a.jour<b.jour?-1:a.jour>b.jour?1:0)||(a.ordre===undefined?9999:a.ordre)-(b.ordre===undefined?9999:b.ordre)||(a.id<b.id?-1:a.id>b.id?1:0))}
/* photos d'un jour, d'après un objet {id: photo} (fichier) ou une liste [{id,…}] (base), dans l'ordre */
function voyPhotosDuJour(photos,d){const L=Array.isArray(photos)?photos:voyCles(photos).map(id=>Object.assign({id},photos[id]));return voyTri(L.filter(p=>p.jour===d))}
/* ce qu'une personne voit : jamais une photo cachée ; le propriétaire tout le reste, une personne désignée les photos ouvertes */
function voyVisibles(L,mien){return L.filter(p=>p.cachee===false&&(mien||p.ouverte===true))}
/* Une étape sans preuve n'est jamais devinée : « Étape inconnue ». */
function voyEtapeInconnue(e){return!e||!e.preuve||e.preuve==="aucune"||e.type==="inconnu"}
function voyPreuveTexte(e){return voyEtapeInconnue(e)?"Étape inconnue":e.preuve==="position"?"D'après la position":e.preuve==="photo"?"D'après une photo":"Saisie par le skipper"}
function voyEtapeNom(e,lieux){if(voyEtapeInconnue(e))return"Étape inconnue";const l=e.lieu&&lieux[e.lieu];return e.nom||(l&&l.nom)||"Étape sans nom"}
/* Un point de trajet : un « passage » sans nom ni note. Il ne sert qu'à dessiner la route : ni numéro, ni ligne, ni
   repère. Il reste dans la journée, et « Corriger cette journée » le montre comme les autres. */
function voyPointTrajet(e,lieux){const l=e&&e.lieu&&lieux[e.lieu];return!!l&&!voyEtapeInconnue(e)&&e.type==="passage"&&!e.nom&&!l.nom&&!e.note}
/* Les étapes d'un jour dans l'ordre, chacune avec ses photos ; « reste » : les photos du jour sans étape.
   Une photo va à l'étape qu'elle cite, sinon à la première étape du jour au même lieu. */
function voyJournee(jour,photosDuJour,lieux){const E=(jour&&jour.etapes||[]).map(e=>({e,nom:voyEtapeNom(e,lieux),preuve:voyPreuveTexte(e),photos:[]})),reste=[];
  for(const p of photosDuJour){const x=E.find(x=>p.etape&&x.e.id===p.etape)||E.find(x=>p.lieu&&x.e.lieu===p.lieu&&!voyEtapeInconnue(x.e));if(x)x.photos.push(p);else reste.push(p)}
  /* un point de trajet qui porte des photos reste une étape : elles ne doivent pas changer de place */
  return{etapes:E.filter(x=>x.photos.length||!voyPointTrajet(x.e,lieux)),reste}}
/* « 18 – 25 octobre 2025 », « 28 août – 4 septembre 2025 », « 29 décembre 2024 – 5 janvier 2025 » */
function voyMois(){return["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"]}
function voyPeriode(a,b){if(!voyDateOk(a)||!voyDateOk(b))return"";const M=voyMois(),ja=+a.slice(8),jb=+b.slice(8),ma=M[+a.slice(5,7)-1],mb=M[+b.slice(5,7)-1],ya=a.slice(0,4),yb=b.slice(0,4);
  const j=n=>n===1?"1er":String(n);
  return ya!==yb?j(ja)+" "+ma+" "+ya+" – "+j(jb)+" "+mb+" "+yb:ma!==mb?j(ja)+" "+ma+" – "+j(jb)+" "+mb+" "+yb:a===b?j(ja)+" "+ma+" "+ya:j(ja)+" – "+j(jb)+" "+mb+" "+yb}
function voyJourNom(d,court){if(!voyDateOk(d))return"";const n=new Date(d+"T12:00:00Z").getUTCDay(),J=["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"][n],j=+d.slice(8);
  return court?J.slice(0,3):J[0].toUpperCase()+J.slice(1)+" "+(j===1?"1er":j)+" "+voyMois()[+d.slice(5,7)-1]}

/* ---------- traits de la carte ----------
   Repères (une étape située, hors points de trajet) et traits, jour par jour. Sorte d'un trait : « voile » (trait
   plein : tracé enregistré, ou tracé à la main par le skipper avec un point de trajet posé à un bout), « autre »
   (tirets : ferry, taxi, marche…, avec ou sans tracé), « estime » (pointillé : à la voile ou moyen inconnu, sans tracé
   enregistré, en ligne droite). Après un jour
   sans étape située, pas de trait : la route s'interrompt. */
function voyCarte(jours,lieux,dates,photos){const reperes=[],traits=[];let avant=null,pose=false,trou=false,n=0;
  for(const d of dates){const E=jours[d]&&jours[d].etapes||[];let situe=false;
    const vues=voyJournee(jours[d],voyPhotosDuJour(photos||[],d),lieux).etapes.map(x=>x.e);
    for(const e of E){const l=!voyEtapeInconnue(e)&&e.lieu&&lieux[e.lieu];
      if(!l){trou=true;continue}
      const ici=[l.a,l.o],t=e.trajet,meme=avant&&avant[0]===ici[0]&&avant[1]===ici[1];situe=true;
      /* posé à la main : seul un point de trajet « saisi » le dit, un trajet estimé à l'import reste en pointillé */
      const main=voyPointTrajet(e,lieux)&&e.preuve==="saisi";
      if(avant&&!trou&&!meme){const pts=t&&t.points?t.points.map(p=>[p.a,p.o]):null,moyen=t&&t.moyen||jours[d].moyen||"";
        traits.push({jour:d,moyen,sorte:moyen==="voilier"?(pts||(main||pose)&&!(t&&t.source==="estime")?"voile":"estime"):moyen||pts?"autre":"estime",pts:pts?[avant].concat(pts,[ici]):[avant,ici]})}
      /* le même lieu revient (nuit puis départ) : un seul repère, qui retient ses jours */
      avant=ici;pose=main;trou=false;
      if(vues.indexOf(e)<0)continue;
      const deja=reperes.find(r=>r.a===ici[0]&&r.o===ici[1]);
      if(deja){if(deja.jours.indexOf(d)<0)deja.jours.push(d);deja.etapes.push(e.id);
        /* deux lieux différents sur le même point : les deux noms restent lisibles (#431) */
        const nom=voyEtapeNom(e,lieux);if(deja.noms.indexOf(nom)<0){deja.noms.push(nom);deja.nom=deja.noms.join(" · ")}}
      else reperes.push({n:++n,a:ici[0],o:ici[1],nom:voyEtapeNom(e,lieux),noms:[voyEtapeNom(e,lieux)],jours:[d],etapes:[e.id]})}
    /* jour inconnu (aucune étape située) : le trait s'interrompt */
    if(!situe)trou=true}
  return{reperes,traits}}
/* Les trajets de la carte « Météo » (#542) : chacun prend le niveau de vent de son jour (0 : inconnu, il reste neutre).
   Une seule flèche par jour, sur son plus long trait : « cap » est le côté d'où vient le vent, en degrés, sinon null. */
function voyTraitsVent(traits,jours){const long=t=>t.pts.reduce((n,p,i)=>i?n+Math.hypot(p[0]-t.pts[i-1][0],p[1]-t.pts[i-1][1]):0,0),fl={};
  for(const t of traits){const a=fl[t.jour];if(!a||long(t)>long(a))fl[t.jour]=t}
  return traits.map(t=>{const m=jours[t.jour]&&jours[t.jour].meteo,niv=voyNiveauJour(m);
    return Object.assign({},t,{vent:true,niv,cap:niv&&fl[t.jour]===t?voyVentCap(m.ventDe):null})})}
/* cadre [sud, ouest, nord, est] autour de points [[lat, lon]], avec une marge ; null sans point */
/* « mini » : hauteur et largeur les plus petites du cadre, en degrés (sinon un seul endroit remplit la carte de 11 km) */
function voyCadre(P,marge,mini){if(!P.length)return null;let s=90,w=180,n=-90,e=-180;for(const p of P){s=Math.min(s,p[0]);n=Math.max(n,p[0]);w=Math.min(w,p[1]);e=Math.max(e,p[1])}
  const m=Math.max((n-s)*(marge||.2),(e-w)*(marge||.2),.05),h=Math.max(0,((mini||0)-(n-s))/2-m),l=Math.max(0,((mini||0)-(e-w))/2-m);return[s-m-h,w-m-l,n+m+h,e+m+l]}
/* voyages de la liste rangés pour la carte : ceux dont les centres sont à moins de « pas » degrés forment un groupe */
function voyGroupes(L,pas){const G=[];
  for(const v of L){if(!v.centre)continue;const g=G.find(g=>Math.abs(g.a-v.centre.a)<pas&&Math.abs(g.o-v.centre.o)<pas);if(g)g.voyages.push(v);else G.push({a:v.centre.a,o:v.centre.o,voyages:[v]})}
  return G}
/* voyages par année, la plus récente d'abord */
function voyAnnees(L){const A={};for(const v of L){const y=String(v.debut||"").slice(0,4);(A[y]=A[y]||[]).push(v)}
  return Object.keys(A).sort().reverse().map(y=>[y,A[y].slice().sort((a,b)=>a.debut<b.debut?1:-1)])}

/* « Bilan » (#631) : une case par jour de la semaine, vent null quand on ne le sait pas (jamais zéro) ; le nom montré du
   bateau, avec son modèle quand la fiche du bateau est lue (sans répéter le nom s'il est déjà dans le modèle) */
function voyBilanJours(debut,fin,jours){return voyDates(debut,fin).map(d=>{const m=jours&&jours[d]&&jours[d].meteo;return{d,vent:m&&voyNombre(m.vent,0,150)?Math.round(m.vent):null,niv:voyNiveauJour(m)}})}
function voyBilanBateau(fiche,b){if(b&&b.nom)return!b.modele?b.nom:b.modele.indexOf(b.nom)>=0?b.modele:b.nom+" · "+b.modele;
  return(fiche&&fiche.bat&&fiche.bat.nom)||(fiche&&fiche.bateau)||"Bateau non renseigné"}

/* ---------- JPEG sans rien de caché ----------
   Une image réencodée par le navigateur ne porte plus ni position, ni date, ni tampon. On le vérifie sur les
   octets réellement écrits : seuls restent l'en-tête JFIF, les tables et l'image ; rien après la fin. */
function voyJpegSegments(o){const S=[];if(!o||o.length<4||o[0]!==0xFF||o[1]!==0xD8)return null;let i=2;
  for(;;){if(i+4>o.length||o[i]!==0xFF)return null;const m=o[i+1];
    if(m===0xFF){i++;continue} /* bourrage permis entre deux segments */
    const n=o[i+2]*256+o[i+3];if(n<2||i+2+n>o.length)return null;
    S.push({m,debut:i,fin:i+2+n});i+=2+n;
    if(m===0xDA){ /* l'image elle-même : jusqu'à la marque de fin, en sautant les octets doublés et les reprises */
      for(;;){if(i+1>=o.length)return null;
        if(o[i]!==0xFF){i++;continue}const x=o[i+1];
        if(x===0||(x>=0xD0&&x<=0xD7)||x===0xFF){i+=x===0xFF?1:2;continue}
        if(x===0xD9)return{segments:S,fin:i+2};
        /* image progressive : d'autres tables et d'autres passes suivent */
        break}}}}
/* Les seuls segments permis : l'en-tête JFIF tout court (16 octets, sans vignette intégrée), les tables, le
   cadre de l'image, l'image. Liste fermée : tout le reste (application, commentaire, marque réservée) est refusé. */
function voyJpegPermis(o,s){const m=s.m;
  if(m===0xE0)return s.fin-s.debut===18&&String.fromCharCode(o[s.debut+4],o[s.debut+5],o[s.debut+6],o[s.debut+7])==="JFIF";
  return m===0xDB||m===0xC4||m===0xC0||m===0xC1||m===0xC2||m===0xDD||m===0xDA}
/* {ok} ou {ok:false, pourquoi} : rien d'autre que l'image, rien après la fin */
function voyJpegPropre(o){const r=voyJpegSegments(o);if(!r)return{ok:false,pourquoi:"image illisible"};
  if(r.fin!==o.length)return{ok:false,pourquoi:"données après la fin de l'image"};
  for(const s of r.segments)if(!voyJpegPermis(o,s))return{ok:false,pourquoi:s.m===0xFE?"commentaire caché":s.m>=0xE0&&s.m<=0xEF?"données cachées (segment "+(s.m-0xE0)+")":"segment inattendu ("+s.m.toString(16)+")"};
  return{ok:true}}
/* Retire tout segment non permis et ce qui suit la fin : certains navigateurs ajoutent un profil de couleur en
   réencodant. Rend les octets nettoyés, ou null si l'image est illisible. */
function voyJpegNet(o){const r=voyJpegSegments(o);if(!r)return null;const garde=[[0,2]];let i=2;
  for(const s of r.segments){if(!voyJpegPermis(o,s)){if(s.debut>i)garde.push([i,s.debut]);i=s.fin}}
  garde.push([i,r.fin]);
  const n=garde.reduce((t,g)=>t+g[1]-g[0],0),out=new Uint8Array(n);let p=0;
  for(const g of garde){out.set(o.subarray(g[0],g[1]),p);p+=g[1]-g[0]}return out}
/* largeur et hauteur lues dans l'en-tête, avant tout décodage : une image géante est refusée sans être ouverte */
function voyJpegTaille(o){const r=voyJpegSegments(o);if(!r)return null;
  const s=r.segments.find(s=>s.m>=0xC0&&s.m<=0xCF&&s.m!==0xC4&&s.m!==0xC8&&s.m!==0xCC);if(!s||s.fin-s.debut<9)return null;
  return{h:o[s.debut+5]*256+o[s.debut+6],l:o[s.debut+7]*256+o[s.debut+8]}}
/* Le menu d'un voyage passé (#582), comme arbre() pour la croisière à venir : des rubriques, chacune avec ses pages,
   et seulement celles que cette personne peut ouvrir. v : {mien, copie, etat, bat} ; retraits : photos et ajouts retirés.
   Une page sans droit ne doit pas figurer ici : l'écran s'en sert aussi avant de la dessiner. */
function arbreVoyage(v,retraits){const E=(k,i,t,...p)=>({k,i,t,pages:p.filter(Boolean).map(([id,t])=>({id,t}))});
  const complet=v.etat==="complet",ligne=!v.copie,mien=!!v.mien&&ligne;
  return[E("carte","🗺️","La carte",["carte","La carte"]),E("meteo","🌤️","Météo",["meteo","Météo"]),
    E("bateau","⛵",v.bat?"Le bateau":"Ajouter le bateau",(v.bat||mien&&complet)&&["bateau","Le bateau"]),
    E("acces","👥",mien?"Accès et partage":"Qui a accès",ligne&&complet&&["qui","Qui a accès"],mien&&(complet||v.etat==="import")&&["partage","Partager ce voyage"]),
    E("photos","📷","Photos",mien&&complet&&["choix","Choisir les photos"],mien&&retraits>0&&["retraits","Photos retirées"]),
    E("gerer","🧳",mien?"Ce voyage":"Sur ce téléphone",["gerer",mien?"Ce voyage":"Sur ce téléphone"])].filter(e=>e.pages.length)}
