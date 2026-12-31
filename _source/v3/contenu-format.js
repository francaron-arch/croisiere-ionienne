//~ Le contenu d'un voyage à venir, rangé en base (3.0, ticket 440) : règles pures. Testées par unit.js.
//~ Sommaire : outils · textes à balises légères · filtre (tout ou rien) · blocs → HTML · champs modifiables
//~   · changer, annuler, remettre l'origine · vitrine des visiteurs · contenu de départ d'un second voyage · conversion (4.0).
/* Ni écran, ni base, ni téléphone. Que des déclarations « function » (voir voyage-format.js).
   Le document « contenu » de trips/<clé>/voyage : {format, voy, rev, at, src, c, histo}. Il porte TOUT le contenu : il
   remplace le précédent en entier, on ne complète jamais ce qui manque avec les données du code.
   Deux formats se lisent (4.0, #574) : 1, qui s'appuie sur les trajets et les photos de l'appli ; 2, converti, qui les
   porte lui-même (traces, photos, vol, galerie, canaux, nom du bateau). On ne passe à 2 que par la conversion. */

/* ---------- outils ---------- */
/* format : celui des contenus neufs ; lu : le plus récent que cette version comprend */
function cvMax(){return{format:1,lu:2,c:200000,doc:700000,histo:250000,gestes:20,changements:20,lieux:24,image:200000}}
/* texte d'une valeur, clés rangées : la base ne rend pas les champs dans l'ordre où on les a écrits */
function cvJ(v){return JSON.stringify(v,(_,x)=>x&&typeof x==="object"&&!Array.isArray(x)?Object.keys(x).sort().reduce((r,k)=>{r[k]=x[k];return r},{}):x)}
function cvCopie(v){return JSON.parse(JSON.stringify(v))}
/* empreinte courte d'un texte : reconnaître un contenu, pas le protéger */
function cvEmpreinte(t){let a=2166136261,b=5381;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b,33)^c}return(a>>>0).toString(36)+(b>>>0).toString(36)}
function cvNon(ou,quoi){throw new Error(ou+" : "+quoi)}
function cvEsc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}

/* ---------- textes à balises légères ----------
   **gras**, [[caché aux visiteurs]], [texte](https://…), {bateau}. Rien d'autre n'est compris : le reste s'affiche
   tel quel, échappé. */
function cvLienOk(u){return/^https:\/\/[^\s"'<>`\\()[\]]+$/.test(u)}
/* un « [[ » mal fermé partirait en clair chez les visiteurs : le texte est refusé ; pas de passage caché dans un autre */
function cvBalisesOk(x){return!/\[\[|\]\]/.test(String(x).replace(/\[\[(?:(?!\[\[|\]\]).)+\]\]/g,""))}
function cvTexte(x){return cvEsc(x).replace(/\[([^[\]]+)\]\((https:\/\/[^\s()]+)\)/g,(m,t,u)=>!/&(?!amp;)/.test(u)&&cvLienOk(u.replace(/&amp;/g,"&"))?'<a href="'+u+'" target="_blank" rel="noopener">'+t+"</a>":m)
  .replace(/\[\[(.+?)\]\]/g,'<span class="nvis">$1</span>').replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/\{bateau\}/g,"<span data-boat></span>")}
function cvPublic(x){return String(x).replace(/\[\[.+?\]\]/g,"")}

/* ---------- filtre ---------- un petit langage : chaque type est une fonction (valeur, où) → valeur propre, ou refus */
function cvT(max,min){return(v,ou)=>{if(typeof v!=="string")cvNon(ou,"un texte est attendu");if(v.length>max)cvNon(ou,"texte trop long ("+max+" au plus)");if(min&&v.trim().length<min)cvNon(ou,"texte vide");
  // eslint-disable-next-line no-control-regex
  if(/[\u0000-\u0008\u000b-\u001f\u202a-\u202e\u2066-\u2069]/.test(v))cvNon(ou,"caractère interdit");return v}}
/* texte qui comprend les balises légères */
function cvTB(max,min){const t=cvT(max,min);return(v,ou)=>{v=t(v,ou);if(!cvBalisesOk(v))cvNon(ou,"« [[ » sans « ]] »");return v}}
/* texte affiché tel quel : « [[…]] » n'y cacherait rien aux visiteurs, il est donc refusé */
function cvTS(max,min){const t=cvT(max,min);return(v,ou)=>{v=t(v,ou);if(/\[\[|\]\]/.test(v))cvNon(ou,"« [[…]] » ne cache rien ici : retire-le");return v}}
function cvR(re,quoi){return(v,ou)=>typeof v==="string"&&re.test(v)?v:cvNon(ou,quoi||"forme inattendue")}
function cvN(a,b){return(v,ou)=>typeof v==="number"&&v>=a&&v<=b?v:cvNon(ou,"nombre entre "+a+" et "+b)}
function cvB(){return(v,ou)=>v===true||v===false||v===0||v===1?v:cvNon(ou,"oui ou non")}
function cvParmi(L){return(v,ou)=>L.includes(v)?v:cvNon(ou,"valeur inconnue")}
function cvIdOk(v){return typeof v==="string"&&/^[A-Za-z0-9_-]{1,64}$/.test(v)&&!["__proto__","constructor","prototype"].includes(v)}
function cvId(){return(v,ou)=>cvIdOk(v)?v:cvNon(ou,"identifiant")}
function cvL(t,max,min){return(v,ou)=>{if(!Array.isArray(v)||v.length>max||v.length<(min||0))cvNon(ou,"liste de "+(min||0)+" à "+max);return v.map((x,i)=>t(x,ou+"["+i+"]"))}}
function cvM(t,max){return(v,ou)=>{if(!v||typeof v!=="object"||Array.isArray(v))cvNon(ou,"fiche attendue");const K=Object.keys(v).sort(),r={};if(K.length>max)cvNon(ou,"trop long");for(const k of K){if(!cvIdOk(k))cvNon(ou,"identifiant");r[k]=t(v[k],ou+"."+k)}return r}}
/* une fiche : « k? » facultatif ; un champ inconnu est laissé de côté, jamais recopié */
function cvO(d){return(v,ou)=>{if(!v||typeof v!=="object"||Array.isArray(v))cvNon(ou,"fiche attendue");const r={};
  for(const k0 in d){const k=k0.replace("?","");if(v[k]===undefined){if(k===k0)cvNon(ou+"."+k,"manque");continue}r[k]=d[k0](v[k],ou+"."+k)}return r}}
function cvNul(t){return(v,ou)=>v===null?null:t(v,ou)}

function cvPagesFixes(){return{voyage:["fmap","feuilleB"],rythme:["nights","checks"],eau:["water"],bateau:["boatGal","boatAide","creds"],budget:["perPers","bars","btab"]}}
/* apparences permises : jamais un style venu de la base */
function cvStyles(){return{gris:"color:var(--muted);margin:0",gris2:"margin:4px 0 0;color:var(--muted)",serre:"margin:0 0 8px",petit:"font-size:13px;color:var(--muted);margin-top:12px",air28:"margin-top:28px",air22:"margin-top:22px"}}
/* par type de bloc : les champs d'une ligne, avec leur nom à l'écran */
function cvLignes(){return{puces:[["x","Ligne",600]],etapes:[["a","Heure",20],["x","Quoi",300],["s","Précision",300]],volets:[["a","Au-dessus",120],["x","En gros",120],["s","En dessous",200]],conseils:[["a","Titre",80],["x","Texte",600]],mesures:[["a","Mesure",40],["x","De quoi",80]],etiquettes:[["x","Étiquette",80]]}}
function cvBloc(page){return(v,ou)=>{const b=v&&v.b,F=cvLignes()[b],id=cvId();
  if(b==="fixe")return cvO({id,b:cvT(20),w:cvParmi(cvPagesFixes()[page])})(v,ou);
  const s=cvParmi(Object.keys(cvStyles()));
  if(["h2","h3","p","note"].includes(b))return cvO({id,b:cvT(20),x:cvTB(1200),"s?":s})(v,ou);
  if(!F)cvNon(ou,"bloc inconnu");
  const l={};F.forEach(([k,,m])=>{l[k]=cvTB(m)});return cvO({id,b:cvT(20),"s?":s,l:cvL(cvO(l),40)})(v,ou)}}

/* les champs du format 2 (4.0) ; en format 1, ils sont laissés de côté comme tout champ inconnu */
function cvForme(format){const jour=cvR(/^[a-z0-9]{3}$/,"identifiant de jour"),date=cvR(/^20\d\d-\d\d-\d\d$/,"date"),heure=cvR(/^20\d\d-\d\d-\d\dT\d\d:\d\d$/,"date et heure"),
  la=cvN(-90,90),lo=cvN(-180,180),pt=cvO({la,lo}),t=cvT(3000),court=cvT(120),dit=cvT(300,1),coul=cvR(/^#[0-9a-f]{6}$/i,"couleur"),cle=cvId(),url=(v,ou)=>cvLienOk(v)?v:cvNon(ou,"lien https attendu"),
  horaires=cvL(cvO({h:cvT(40),x:cvT(300)}),40),
  lieu=x=>cvO(Object.assign({id:cle,la,lo,short:cvT(60,1),name:cvT(120,1),day:cvR(/^([a-z0-9]{3}|long)$/,"jour"),when:court,pitch:cvT(400),desc:t,"ph?":cvT(64),"span?":cvN(0.1,50),"star?":cvB(),"tip?":cvT(1000),"warn?":cvT(1000)},x)),
  spot=lieu({type:cvParmi(["base","nuit","port","bain"]),"moor?":cvT(1000),"serv?":cvT(1000),"navily?":url}),
  sortie=lieu({type:cvParmi(["rando","visite","vue","resto"]),near:cle,"dur?":court,"dist?":court,"dplus?":court,"lvl?":cvParmi(["","Facile","Moyen","Sportif"]),"from?":cvT(600),"need?":cvT(600),"path?":cvL(pt,200)}),
  trajet=(v,ou)=>{const r=cvL(cle,2,2)(v,ou);return r},groupes=cvL(cvO({id:cle,titre:cvT(60,1)}),12);
  const pages={};for(const p in cvPagesFixes())pages[p]=cvL(cvBloc(p),40);
  return cvO(Object.assign(format===2?cvForme2(cle,pt):{},{
    voyage:cvO({nom:cvTS(80,1),zone:cle,depart:heure,retour:heure,jours:cvL(cvO({id:jour,le:date}),40,2),fuseau:cvR(/^[A-Za-z_]+(\/[A-Za-z_+-]+){0,2}$/,"fuseau"),decalage:cvR(/^[+-](0\d|1[0-4]):[0-5]\d$/,"décalage horaire"),
      roles:cvO({premier:jour,dernier:jour,finNav:jour,parDefaut:jour,"avantLongues?":jour,"longues?":cvL(jour,2),base:cle,"premierSoir?":cle,"debutLongue?":cvO({"escales?":cvL(cle,20),"sorties?":cvL(cle,20)})}),
      "longue?":cvO({legende:court,semaine:court,jours:cvM(court,2)}),"cadres?":cvO({"premier?":cvL(pt,20,2),"dernier?":cvL(pt,20,2)}),noeuds:cvN(1,30),
      "regles?":cvO({"milles?":cvN(1,300),"nuit?":cvB(),"premier?":cvO({milles:cvN(0,300),dit}),"retour?":cvO({heures:cvN(0,24),escaleH:cvN(0,24),dit})}),
      "vent?":cvO({"avant?":cvT(600),"pendant?":cvT(600),"mer?":cvT(600)}),photos:cvO({semaine:cle,incontournables:cle})}),
    stops:cvL(spot,80,1),pois:cvL(sortie,80),segs:cvM(trajet,120),
    jours:cvL(cvO({id:jour,d:cvT(12,1),D:cvT(60,1),c:coul,t:cvT(120,1),stops:cvL(cle,12),"seq?":cvL(cle,20),segs:cvL(cle,12),ph:cvT(64),"night?":cvNul(cle),horaires}),40,2),
    longues:cvM(cvO({t:cvT(120,1),stops:cvL(cle,12),seq:cvL(cle,20),segs:cvL(cle,12),ph:cvT(64),night:cle,horaires}),2),
    ph:cvM(cvO({a:cvT(120),u:url,c:cvT(200),"l?":cvT(40)}),200),slides:cvL(cvT(66,1),12,1),
    abris:cvM(cvO({de:cvN(0,360),a:cvN(0,360),vent:court,source:court}),80),navily:cvM(cvR(/^[a-z]+\/[a-z0-9-]+\/\d+$/,"adresse Navily"),80),
    gmaps:cvM(cvO({n:court,la,lo,q:court}),80),mcons:cvL(cvO({n:court,la,lo,u:url}),60),
    checks:cvL(cvO({e:cvParmi(["ok","warn","no"]),t:cvTS(80,1),x:cvTS(600),s:cvTS(200),"p?":cvTS(200)}),40),
    sacg:groupes,sac:cvL(cvO({id:cle,groupe:cle,nom:cvTS(100,1)}),80),
    urgg:groupes,urg:cvL(cvO({id:cle,groupe:cle,nom:cvT(80,1),tel:cvR(/^\+?[0-9 ]{2,20}$/,"numéro"),sur:cvB(),"feuille?":cvB()}),40,1),
    budget:cvO({paye:cvN(0,1e6),pack:cvN(0,1e6),vol:cvN(0,1e5),parts:cvN(1,50),lignes:cvL(cvO({n:court,v:court}),20)}),eau:cvL(cvO({j:cvT(6,1),f:cvParmi(["f",""]),x:cvT(40)}),40),
    accueil:cvO({accroche:cvTB(80),titre:cvTB(90,1),texte:cvTB(400)}),pages:cvO(pages)}))}
function cvForme2(cle,pt){return{
  traces:cvM(cvL(pt,400,2),120),
  /* photos : nom dans « ph » ou dans la galerie → fiche du dossier photos/ (l'empreinte de l'image : jamais réécrite) */
  photos:cvM(cvR(/^[a-f0-9]{24}$/,"photo"),120),
  "vol?":cvO({de:cvT(40,1),vers:cvT(40,1),a:pt,b:pt,dit:cvT(60)}),
  "galerie?":cvO({credit:cvT(120),aide:cvT(200),l:cvL(cvO({f:cle,alt:cvT(160),mot:cvT(120),"haut?":cvB(),"plan?":cvB()}),40,1)}),
  "entete?":cvTB(80,1),"bateau?":cvT(60,1),
  "canaux?":cvL(cvO({id:cle,canal:cvR(/^\d{1,2}[AB]?$/,"canal"),usage:cvT(120,1),sur:cvB()}),10)}}

/* ctx : {id, jours, lieux, sorties : ce que le code connaît ; traces, photos : ce que l'appli sait dessiner} */
function cvLire(brut,ctx){try{
  if(!brut||typeof brut!=="object")cvNon("contenu","vide");
  if(brut.format!==1&&brut.format!==2)cvNon("contenu","version plus récente que l'appli");
  if(brut.voy!==ctx.id)cvNon("contenu","autre voyage");
  if(typeof brut.rev!=="string"||!/^[a-z0-9]{6,20}$/.test(brut.rev))cvNon("contenu","version illisible");
  if(JSON.stringify(brut.c||0).length>cvMax().c)cvNon("contenu","trop gros");
  return{c:cvAccorde(cvForme(brut.format)(brut.c,"contenu"),ctx),rev:brut.rev}}catch(e){return{erreur:e.message}}}
/* les renvois : un contenu bien formé mais bancal ferait planter le dessin */
function cvAccorde(c,ctx){const V=c.voyage,R=V.roles,ids=V.jours.map(j=>j.id),J={},S={},T={},uns=(L,ou)=>{const r={};L.forEach(x=>{if(r[x.id])cvNon(ou,"identifiant en double ("+x.id+")");r[x.id]=x});return r};
  uns(V.jours,"voyage.jours");Object.assign(J,uns(c.jours,"jours"));Object.assign(S,uns(c.stops,"escales"));Object.assign(T,S,uns(c.pois,"sorties"));
  c.pois.forEach(p=>{if(S[p.id])cvNon("sorties","identifiant en double ("+p.id+")")});
  if(ids.join()!==c.jours.map(d=>d.id).join())cvNon("jours","pas les mêmes que ceux du voyage");
  if(ids.join()!==ctx.jours.join())cvNon("jours","l'équipage en désigne d'autres");
  /* un lieu du code absent d'ici est admis : une version plus récente de l'appli peut en avoir ajouté un, les textes
     déjà en base doivent rester lisibles. Il ne peut pas changer de genre : ses fiches modifiées n'iraient plus. */
  ctx.lieux.forEach(x=>{if(T[x]&&!!S[x]!==!ctx.sorties.includes(x))cvNon("escales","« "+x+" » a changé de genre")});
  V.jours.forEach((j,i)=>{const d=new Date(j.le+"T12:00:00Z");if(isNaN(d)||d.toISOString().slice(0,10)!==j.le||(i&&Date.parse(j.le)-Date.parse(V.jours[i-1].le)!==864e5))cvNon("voyage.jours","dates qui ne se suivent pas")});
  [V.depart,V.retour].forEach(x=>{if(isNaN(Date.parse(x+":00Z")))cvNon("voyage","date de départ ou de retour")});if(V.depart>=V.retour)cvNon("voyage","retour avant le départ");
  try{new Intl.DateTimeFormat("fr",{timeZone:V.fuseau})}catch(_){cvNon("voyage.fuseau","inconnu")}
  const jour=(x,ou)=>{if(!J[x])cvNon(ou,"jour inconnu")},photo=(x,ou)=>{if(x&&!(c.ph[x]&&ctx.photos.includes(x)))cvNon(ou,"photo inconnue ("+x+")")};
  [R.premier,R.dernier,R.finNav,R.parDefaut].forEach(x=>jour(x,"voyage.roles"));if(!S[R.base]||S[R.base].type!=="base")cvNon("voyage.roles.base","ce n'est pas une base");
  const L=R.longues||[];L.forEach(x=>jour(x,"voyage.roles.longues"));
  if(Object.keys(c.longues).sort().join()!==L.slice().sort().join())cvNon("option longue","jours qui ne vont pas ensemble");
  if(L.length){jour(R.avantLongues,"voyage.roles.avantLongues");if(!V.longue)cvNon("voyage.longue","manque");L.forEach(x=>{if(!V.longue.jours[x])cvNon("voyage.longue","libellé manquant")})}
  if(R.premierSoir&&!ctx.traces.includes(R.premierSoir))cvNon("voyage.roles.premierSoir","trajet inconnu");
  /* « tranquil » (trajet du premier soir) n'est pas une escale : un trajet peut mener à un point sans fiche */
  for(const k in c.segs)if(!ctx.traces.includes(k))cvNon("trajets","tracé inconnu ("+k+")");
  const journee=(d,ou)=>{d.stops.forEach(x=>{if(!S[x])cvNon(ou,"escale inconnue ("+x+")")});(d.seq||[]).forEach(x=>{if(!T[x])cvNon(ou,"lieu inconnu ("+x+")")});d.segs.forEach(x=>{if(!c.segs[x])cvNon(ou,"trajet inconnu ("+x+")")});if(d.night&&!S[d.night])cvNon(ou,"nuit inconnue");photo(d.ph,ou)};
  c.jours.forEach(d=>journee(d,"jour "+d.id));for(const k in c.longues)journee(c.longues[k],"option longue "+k);
  c.stops.concat(c.pois).forEach(o=>{if(o.day!=="long")jour(o.day,o.id);else if(!L.length)cvNon(o.id,"option longue absente");photo(o.ph,o.id);if(o.near&&!S[o.near])cvNon(o.id,"escale voisine inconnue")});
  photo(V.photos.semaine,"photos");photo(V.photos.incontournables,"photos");
  c.slides.forEach(x=>{if(x.indexOf("l_")===0){if(!T[x.slice(2)])cvNon("photos d'accueil","lieu inconnu")}else photo(x,"photos d'accueil")});
  [["sacg","sac"],["urgg","urg"]].forEach(([g,l])=>{const G=uns(c[g],l);uns(c[l],l);c[l].forEach(x=>{if(!G[x.groupe])cvNon(l,"groupe inconnu")})});
  if(c.galerie)c.galerie.l.forEach(x=>{if(!c.photos[x.f])cvNon("photos du bateau","photo inconnue ("+x.f+")")});if(c.canaux)uns(c.canaux,"canaux radio");
  const F=cvPagesFixes();for(const p in F){uns(c.pages[p],"page "+p);if(c.pages[p].filter(b=>b.b==="fixe").map(b=>b.w).sort().join()!==F[p].slice().sort().join())cvNon("page "+p,"un élément manque")}
  return c}

/* ---------- blocs → HTML ---------- les éléments « fixes » (carte du vol, photos du bateau…) sont remis en place par contenu-base.js */
function cvHtml(B){const S=cvStyles(),x=cvTexte;return B.map(b=>{const s=b.s&&S[b.s]?' style="'+S[b.s]+'"':"",l=f=>b.l.map(f).join("");
  return{h2:()=>"<h2"+s+">"+x(b.x)+"</h2>",h3:()=>"<h3"+s+">"+x(b.x)+"</h3>",p:()=>"<p"+s+">"+x(b.x)+"</p>",note:()=>'<div class="note"'+s+">"+x(b.x)+"</div>",
    puces:()=>'<ul class="bl"'+s+">"+l(i=>"<li>"+x(i.x)+"</li>")+"</ul>",
    etapes:()=>'<ol class="tline"'+s+">"+l(i=>"<li><time>"+x(i.a)+"</time>"+x(i.x)+(i.s?"<small>"+x(i.s)+"</small>":"")+"</li>")+"</ol>",
    volets:()=>'<div class="legs"'+s+">"+l(i=>"<div><span>"+x(i.a)+"</span><b>"+x(i.x)+"</b><span>"+x(i.s)+"</span></div>")+"</div>",
    conseils:()=>'<div class="tips"'+s+">"+l(i=>"<div><b>"+x(i.a)+"</b>"+x(i.x)+"</div>")+"</div>",
    mesures:()=>'<div class="specs"'+s+">"+l(i=>"<div><b>"+x(i.a)+"</b><span>"+x(i.x)+"</span></div>")+"</div>",
    etiquettes:()=>'<div class="eq"'+s+">"+l(i=>"<span>"+x(i.x)+"</span>")+"</div>",
    fixe:()=>'<i data-cvw="'+cvEsc(b.w)+'"></i>'}[b.b]()}).join("")}

/* ---------- champs modifiables ---------- {ch, page, lib, genre, x|cols}. Fiches et journées n'y sont pas : elles se
   modifient par leurs écrans, qui écrivent prog et days (un seul chemin par information). */
function cvPagesNoms(){return[["accueil","Accueil"],["voyage","Trajet"],["bateau","Le bateau"],["sac","Mon sac"],["budget","Budget"],["rythme","Mouillages et ports"],["eau","Eau et courses"]]}
function cvChamps(c){const F=cvLignes(),L=[
    {ch:"voyage.nom",page:"accueil",lib:"Nom du voyage",genre:"texte",max:80},{ch:"accueil.accroche",page:"accueil",lib:"Ligne au-dessus du titre",genre:"texte",max:80},{ch:"accueil.titre",page:"accueil",lib:"Grand titre",genre:"texte",max:90},
    {ch:"accueil.texte",page:"accueil",lib:"Texte sous le titre",genre:"texte",max:400},{ch:"slides",page:"accueil",lib:"Photos qui défilent",genre:"photos"}];
  for(const p in cvPagesFixes())c.pages[p].forEach(b=>{if(b.b==="fixe"){if(b.w==="checks")L.push({ch:"checks",page:p,lib:"Spots vérifiés",genre:"liste",cols:[["e","État",[["ok","✓ bon"],["warn","! à confirmer"],["no","✕ non"]]],["t","Titre",80],["x","Texte",600],["s","Source",200],["p","Prix (caché aux visiteurs)",200]]});return}
    const t=b.l?(b.b==="etiquettes"?"Équipements":b.b==="mesures"?"Mesures":"Liste"):{h2:"Titre",h3:"Sous-titre",p:"Texte",note:"Encadré"}[b.b];L.push({ch:"pages."+p+"."+b.id,page:p,lib:t,genre:b.l?"liste":"texte",cols:F[b.b],max:1200})});
  L.push({ch:"sac",page:"sac",lib:"Mon sac",genre:"liste",cols:[["groupe","Où",c.sacg.map(g=>[g.id,g.titre])],["nom","Quoi",100]]});
  return L}
function cvLit(c,ch){const k=ch.split(".");if(k[0]==="pages"){const b=(c.pages[k[1]]||[]).find(x=>x.id===k[2]);return b?b.l||b.x:undefined}
  return k.length>1?(c[k[0]]||{})[k[1]]:c[ch]}
function cvPose(c0,ch,v){const c=cvCopie(c0),k=ch.split(".");if(!cvChamps(c).some(x=>x.ch===ch))return null;
  if(k[0]==="pages"){const b=c.pages[k[1]].find(x=>x.id===k[2]);if(b.l)b.l=v;else b.x=v}else if(k.length>1)c[k[0]][k[1]]=v;else c[ch]=v;return c}
/* ce que dit une valeur en une ligne, pour la liste des changements */
function cvExtrait(v){const t=typeof v==="string"?v:Array.isArray(v)?v.map(x=>typeof x==="string"?x:x.nom||x.t||[x.a,x.x].filter(Boolean).join(" ")).join(" · "):"";return t.length>90?t.slice(0,88)+"…":t}

/* ---------- changer, annuler ---------- doc : tel que lu en base ; rend {doc} ou {erreur}. L'historique est borné en
   octets, pas seulement en nombre : au-delà d'un mégaoctet la base refuserait tout. */
function cvNote(doc,c,note,at,rev){let H=(Array.isArray(doc.histo)?doc.histo:[]).concat([Object.assign({r:rev,at},note)]).slice(-cvMax().changements);
  while(H.length>1&&JSON.stringify(H).length>cvMax().histo)H=H.slice(1);
  return Object.assign({},doc,{c,rev,at,histo:H})}
function cvFini(doc,ctx){const r=cvLire(doc,ctx);if(r.erreur)return{erreur:"invalide",dit:r.erreur.replace(/^contenu[^:]* : /,"")};return JSON.stringify(doc).length>cvMax().doc?{erreur:"invalide",dit:"le contenu est trop gros"}:{doc:Object.assign({},doc,{c:r.c})}}
function cvNeuf(c,ctx,at,rev){return cvFini({format:cvMax().format,voy:ctx.id,rev,at,src:cvEmpreinte(cvJ(c)),c:cvCopie(c),histo:[]},ctx)}
/* vu : la valeur affichée quand on a commencé à écrire. Changée ailleurs depuis : on ne pose rien, on rend la leur. */
function cvChange(doc,ch,vu,v,ctx,at,rev){const lu=cvLire(doc,ctx);if(lu.erreur)return{erreur:"illisible",dit:lu.erreur};
  const la=cvLit(lu.c,ch);if(la===undefined)return{erreur:"parti"};if(cvJ(la)!==cvJ(vu))return{erreur:"change",la};
  if(cvJ(la)===cvJ(v))return{erreur:"pareil"};const c=cvPose(lu.c,ch,v);
  return cvFini(cvNote(doc,c,{ch,av:cvJ(la),ap:cvJ(v)},at,rev),ctx)}
/* av vide : le contenu d'avant était illisible, ce geste-là ne se défait pas (l'écran prévient) */
function cvOrigine(doc,c0,ctx,at,rev){const av=cvLire(doc,ctx),r=cvLire({format:cvMax().format,voy:ctx.id,rev,c:cvCopie(c0)},ctx);if(r.erreur)return{erreur:"invalide",dit:r.erreur};
  const d=cvNote(Object.assign({},doc,{format:cvMax().format,voy:ctx.id}),r.c,{ch:"*",av:av.erreur?"":cvJ(av.c),ap:cvEmpreinte(cvJ(r.c))},at,rev);d.src=cvEmpreinte(cvJ(c0));return cvFini(d,ctx)}
/* On ne défait que ce qui est encore en place : la valeur d'aujourd'hui doit être celle que ce changement avait posée.
   Annuler le dernier rend donc le précédent annulable à son tour, pas à pas. L'annulation prend la place du changement
   dans la liste et s'annule aussi. « * » (tout le contenu) se reconnaît à son empreinte. */
function cvAnnule(doc,r,ctx,at,rev){const n=(Array.isArray(doc.histo)?doc.histo:[]).find(x=>x&&x.r===r),tout=n&&n.ch==="*",lu=cvLire(doc,ctx);let av;
  if(!n)return{erreur:"recouvert",dit:"ce changement n'est plus dans la liste"};if(!n.av)return{erreur:"recouvert",dit:"la version d'avant était illisible"};
  try{av=JSON.parse(n.av)}catch(_){return{erreur:"recouvert",dit:"changement illisible"}}
  if(lu.erreur)return{erreur:"illisible",dit:lu.erreur};
  const la=tout?lu.c:cvLit(lu.c,n.ch);if(la===undefined)return{erreur:"parti",dit:"ce texte n'existe plus"};
  if((tout?cvEmpreinte(cvJ(la)):cvJ(la))!==n.ap)return{erreur:"recouvert",dit:"un changement plus récent le recouvre : annule d'abord celui-là"};
  const c=tout?av:cvPose(lu.c,n.ch,av);if(!c)return{erreur:"parti",dit:"ce texte n'existe plus"};
  return cvFini(cvNote(Object.assign({},doc,{histo:doc.histo.filter(x=>x!==n)}),c,Object.assign({ch:n.ch,av:cvJ(la),ap:tout?cvEmpreinte(cvJ(c)):n.av},n.nul?{}:{nul:1}),at,rev),ctx)}

/* ---------- vitrine des visiteurs ---------- c vient du filtre : seuls les champs connus y sont. On ôte le budget, les
   passages cachés, les prix et les photos du téléphone ; l'historique n'y entre jamais. */
function cvVisiteur(c0,rev,ctx){const c=cvCopie(c0),net=o=>{for(const k in o)if(typeof o[k]==="string")o[k]=cvPublic(o[k]);else if(o[k]&&typeof o[k]==="object")net(o[k])};
  net(c.accueil);net(c.pages);c.voyage.nom=cvPublic(c.voyage.nom);c.checks.forEach(x=>{delete x.p});
  c.budget={paye:0,pack:0,vol:0,parts:1,lignes:[]};c.pages.budget=c.pages.budget.filter(b=>b.b==="fixe");
  c.slides=c.slides.filter(x=>x.indexOf("l_")!==0);if(!c.slides.length)c.slides=[c.voyage.photos.semaine];
  if(!c.accueil.titre.trim())c.accueil.titre=c.voyage.nom||"Croisière";
  /* toujours au format 1, même converti (4.0) : le visiteur a encore les trajets et les photos dans l'appli, et une version d'avant le lit */
  const d={format:1,voy:ctx.id,rev,c},r=cvLire(d,ctx);return r.erreur?null:Object.assign(d,{c:r.c})}

/* ---------- photos d'un lieu ----------
   « ph-<lieu> » {im, mot, o, maj} dit quelle image montrer ; « im-<hasard> » {img, at} porte l'image. Changer de photo
   ne remplace donc jamais une image : l'ancienne reste tant qu'un geste de la liste peut la rendre. im vide = photo
   d'origine. o : la photo choisie dans la fiche (prog) à ce moment-là ; si elle a changé depuis, par une version sans
   la 3.0, c'est ce choix plus récent qui compte. */
function cvPhotos(L){const I={},r={};if(!Array.isArray(L))return r;
  L.forEach(d=>{if(d&&/^im-[a-z0-9]{8,20}$/.test(d.id)&&typeof d.img==="string"&&d.img.length<=cvMax().image+1000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.img))I[d.id]=d.img});
  for(const d of L){const m=d&&/^ph-([A-Za-z0-9_-]{1,60})$/.exec(d.id);if(m&&cvIdOk(m[1])&&typeof d.im==="string"&&I[d.im])r[m[1]]={im:d.im,img:I[d.im],mot:typeof d.mot==="string"?d.mot.slice(0,120):"",o:typeof d.o==="string"?d.o:""}}
  return r}
/* images que plus rien ne montre ni ne peut rendre : ni un lieu, ni un geste gardé */
function cvImagesPerdues(docs,gestes){const V=new Set(),note=o=>{if(o&&typeof o.im==="string")V.add(o.im)};docs.forEach(d=>{if(/^ph-/.test(d.id))note(d)});
  gestes.forEach(g=>g.e.forEach(x=>{if(x.c==="voyage")[x.av,x.ap].forEach(t=>{try{note(t&&JSON.parse(t))}catch(_){/* illisible */}})}));
  return docs.filter(d=>/^im-/.test(d.id)&&!V.has(d.id)).map(d=>d.id)}

/* ---------- gestes sur les fiches et les journées ---------- un document « g-<date>-<hasard> » par geste :
   {at, nom, e:[{c, id, av, ap}]} ; av et ap sont les fiches entières (prog, days, ou photo d'un lieu dans voyage), en texte (av vide : pas de fiche) */
function cvGestes(L){return(Array.isArray(L)?L:[]).filter(d=>d&&/^g-[a-z0-9-]{8,30}$/.test(d.id)&&typeof d.at==="number"&&d.at>0&&d.at<4e12&&Array.isArray(d.e)&&d.e.length&&d.e.length<=40&&
    d.e.every(x=>x&&(["prog","days"].includes(x.c)||x.c==="voyage"&&/^ph-/.test(x.id))&&cvIdOk(x.id)&&typeof x.av==="string"&&typeof x.ap==="string"))
  .map(d=>({id:d.id,at:d.at,nom:typeof d.nom==="string"?d.nom.slice(0,120):"",e:d.e})).sort((a,b)=>b.at-a.at||(a.id<b.id?1:-1))}
function cvSansDate(o){const r=Object.assign({},o);delete r.maj;delete r.id;return cvJ(r)}
/* de quoi défaire un geste : {e:[[dossier, id, fiche entière]]} ou {dit}. actuel(c,id) : la fiche telle qu'en base.
   origine : lieux du contenu ; un lieu ajouté par ce geste est rangé dans « Écartés », comme s'il était supprimé. */
function cvDefait(g,actuel,origine,at){const e=[];for(const x of g.e){let av,ap;try{av=x.av?JSON.parse(x.av):null;ap=JSON.parse(x.ap)}catch(_){return{dit:"changement illisible"}}
    const la=actuel(x.c,x.id);if(cvSansDate(la||{})!==cvSansDate(ap||{}))return{dit:"cette fiche a changé depuis : annule d'abord le changement plus récent"};
    const r=av?Object.assign({},av):x.c==="prog"&&!origine.includes(x.id)?Object.assign({},ap,{_del:true}):{};delete r.id;r.maj=at;e.push([x.c,x.id,r])}
  return{e}}

/* ---------- second voyage (ticket 441) ---------- */
/* Le contenu d'un second voyage n'est pas dans le code : ce qu'on attend de lui (jours, photos) vient de lui-même. voy :
   son identifiant une fois connu ; à la première réception, n'importe lequel, sauf l'Ionienne. */
function cvCtxLibre(d,voy){const c=d&&d.c||{},J=c.voyage&&Array.isArray(c.voyage.jours)?c.voyage.jours:[],v=voy||(d&&cvIdOk(d.voy)&&d.voy!=="ionienne"?d.voy:"");
  const noms=x=>d&&d.format===2&&x&&typeof x==="object"?Object.keys(x):[];
  return{id:v,jours:J.map(j=>j&&j.id),lieux:[],sorties:[],traces:noms(c.traces),photos:["fond"].concat(noms(c.photos))}}
/* Le contenu de départ : les jours vides autour de la base. Le même sert à créer le voyage et, sur chaque téléphone, à
   dessiner l'appli avant que le vrai contenu ne soit posé. f : résumé vérifié (coResume, tot/choix.js). */
function cvDepart(f){const C=["#e4572e","#17a398","#3b8bd4","#8e5bc0","#ee7f2d","#b84a82","#2fa86e","#d99a00"],n=f.jours.length,b=f.base.id,
  dit=(le,o)=>{const t=new Intl.DateTimeFormat("fr-FR",{timeZone:"UTC",...o}).format(new Date(le+"T12:00:00Z"));return t[0].toUpperCase()+t.slice(1)},
  /* l'accueil d'un petit écran ne garde que cette ligne : des dates, vraies avant, pendant et après */
  court=i=>(i?"":"Du ")+dit(f.jours[i].le,{day:"numeric",month:"long"}),
  jours=f.jours.map((j,i)=>{const p=!i,d=i===n-1,nom=dit(j.le,{weekday:"long"});return{id:j.id,d:nom.slice(0,2)+" "+Number(j.le.slice(8)),D:dit(j.le,{weekday:"long",day:"numeric",month:"long"}),c:C[i%C.length],t:p?"Arrivée au port":d?"Retour":"Journée à écrire",
    stops:p||d?[b]:[],segs:[],ph:"fond",night:p?b:null,horaires:p?[{h:f.depart.slice(11),x:"Départ du voyage"}]:d?[{h:f.retour.slice(11),x:"Fin du voyage"}]:[]}}),
  pages={},fixes=cvPagesFixes(),bloc=(id,b,x)=>({id,b,x});
  for(const p in fixes)pages[p]=fixes[p].map((w,i)=>({id:"f"+(i+1),b:"fixe",w}));
  pages.voyage.unshift(bloc("b1","h2","Comment on y va"),bloc("b2","p","À écrire par le skipper : vols, trains, rendez-vous."));
  pages.rythme.unshift(bloc("b1","h2","Nos nuits"));pages.eau.unshift(bloc("b1","h2","Eau et courses"),bloc("b2","p","À écrire par le skipper."));
  pages.bateau.unshift(bloc("b1","h2","Le bateau"),bloc("b2","p","À écrire par le skipper."));pages.budget.unshift(bloc("b1","h2","Budget"),bloc("b2","p","À écrire par le skipper."));
  return{voyage:{nom:f.nom,zone:"aucune",depart:f.depart,retour:f.retour,jours:f.jours.map(j=>({id:j.id,le:j.le})),fuseau:f.fuseau,decalage:f.decalage,
      roles:{premier:f.jours[0].id,dernier:f.jours[n-1].id,finNav:f.jours[Math.max(0,n-2)].id,parDefaut:f.jours[Math.min(1,n-1)].id,base:b},noeuds:5.5,photos:{semaine:"fond",incontournables:"fond"}},
    stops:[{id:b,type:"base",la:f.base.la,lo:f.base.lo,short:f.base.court,name:f.base.nom,day:f.jours[0].id,when:"",pitch:"Le port de départ.",desc:"",ph:"fond"}],pois:[],segs:{},jours,longues:{},
    ph:{fond:{a:"Dessin de l'appli",u:"https://github.com/francaron-arch/croisiere-ionienne",c:"Photo à venir"}},slides:["fond"],abris:{},navily:{},gmaps:{},mcons:[],checks:[],
    sacg:[{id:"papiers",titre:"Papiers et argent"},{id:"bord",titre:"Sur le bateau"},{id:"terre",titre:"À terre"}],
    sac:[["identite","papiers","Carte d'identité ou passeport"],["sac-souple","bord","Sac souple (pas de valise rigide)"],["frontale","bord","Lampe frontale"],["creme","bord","Crème solaire"],["pull","bord","Un pull pour le soir"],["medicaments","bord","Médicaments personnels et mal de mer"],["gourde","terre","Gourde"]].map(([id,groupe,nom])=>({id,groupe,nom})),
    urgg:[{id:"mer",titre:"En mer et à terre"}],urg:[{id:"europe",groupe:"mer",nom:"Urgence (Europe)",tel:"112",sur:true}],
    budget:{paye:0,pack:0,vol:0,parts:1,lignes:[]},eau:[],accueil:{accroche:court(0)+" au "+court(n-1)+" "+f.jours[n-1].le.slice(0,4),titre:f.nom,texte:"Le programme s'écrit petit à petit."},pages}}

/* ---------- conversion (4.0, #574) ---------- le voyage livré avec l'appli devient un voyage comme les autres : son contenu
   porte ce que l'appli gardait pour lui. doc : le document en base, ou null ; c0 : le contenu du code, seulement si la base
   n'en a pas ; plus : {traces, photos, vol, galerie, entete, bateau, canaux} pris dans l'appli. Rend {doc, avant} : avant
   garde l'original entier, avec son format ; si la base n'avait rien, doc est null et c dit d'où l'on est parti. */
function cvConvertit(doc,c0,plus,ctx,at,rev){if(doc&&doc.format===2)return{erreur:"deja",dit:"ce voyage est déjà converti"};
  const lu=doc?cvLire(doc,ctx):cvLire({format:1,voy:ctx.id,rev,c:cvCopie(c0)},ctx);if(lu.erreur)return{erreur:"illisible",dit:lu.erreur};
  const c=Object.assign(cvCopie(lu.c),cvCopie(plus));
  /* « contenu entier » : un retour au format 1 par la liste perdrait les trajets ; seul « Annuler la conversion » le fait */
  const n=Object.assign({},doc||{src:cvEmpreinte(cvJ(lu.c))},{format:2,voy:ctx.id,rev,at,c,histo:(doc&&Array.isArray(doc.histo)?doc.histo:[]).filter(x=>x&&x.ch!=="*")}),r=cvFini(n,cvCtxLibre(n,ctx.id));
  return r.erreur?r:{doc:r.doc,avant:Object.assign({at,doc:doc||null},doc?{}:{c:lu.c})}}
/* ce qui a changé depuis la conversion, en clair : on le montre avant de l'annuler. avant : le document gardé */
function cvDepuis(doc,avant){const b=avant.doc?avant.doc.c:avant.c,noms=Object.fromEntries(cvPagesNoms());
  return cvChamps(doc.c).filter(x=>cvJ(cvLit(doc.c,x.ch))!==cvJ(cvLit(b,x.ch))).map(x=>noms[x.page]+" · "+x.lib)}
