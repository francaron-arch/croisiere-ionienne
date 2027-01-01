//~ Préparer un nouveau voyage (3.0, ticket 441) : le formulaire, le brouillon du téléphone, l'envoi à la base.
//~ Sommaire : règles pures (dates, fuseau) · brouillon · écran · port · envoi.
/* Réservé à un skipper connecté avec Google, depuis n'importe lequel de ses voyages (4.0, #574) : la base ne laisse déclarer
   un voyage qu'à qui en a le droit (createurs/). Les écritures
   sont dans v3/fb/entree.js (S.creerVoyage) ; chacune regarde si elle est déjà faite, on peut donc toujours reprendre. */

/* ---------- règles pures ---------- */
const CNZ=[["Europe/Paris","France, Italie, Espagne, Croatie"],["Europe/Athens","Grèce"],["Europe/Istanbul","Turquie"],["Europe/Lisbon","Portugal"],["Europe/London","Royaume-Uni"],["Atlantic/Canary","Canaries"],["Atlantic/Azores","Açores"],["Atlantic/Cape_Verde","Cap-Vert"],["America/Martinique","Antilles"],["Indian/Reunion","La Réunion, Seychelles"],["Asia/Bangkok","Thaïlande"],["Pacific/Tahiti","Polynésie"]];
/* le fuseau proposé d'après le port ; la personne peut en choisir un autre */
function neFuseau(la,lo){if(la>30&&la<72&&lo>-12&&lo<45)return lo<-6.5&&la<43?"Europe/Lisbon":lo>26&&la<42.5?"Europe/Istanbul":lo>19.3&&la<41.8?"Europe/Athens":la>49.9&&lo<1.8?"Europe/London":"Europe/Paris";
  if(la>8&&la<20&&lo>-66&&lo<-58)return"America/Martinique";if(la<-10&&la>-28&&lo<-130)return"Pacific/Tahiti";return"Europe/Paris"}
/* « +02:00 » : l'écart avec l'heure universelle, dans ce fuseau, à midi ce jour-là */
function neEcart(fuseau,le){const d=new Date(le+"T12:00:00Z"),p={};new Intl.DateTimeFormat("en-GB",{timeZone:fuseau,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(d).forEach(x=>{p[x.type]=x.value});
  const m=Math.round((Date.UTC(+p.year,p.month-1,+p.day,+p.hour,+p.minute)-d)/6e4),a=Math.abs(m);return(m<0?"-":"+")+String(Math.floor(a/60)).padStart(2,"0")+":"+String(a%60).padStart(2,"0")}
function neJours(a,b){const n=Math.round((Date.parse(b)-Date.parse(a))/864e5)+1;return Array.from({length:Math.max(0,Math.min(60,n))},(_,i)=>({id:"j"+String(i+1).padStart(2,"0"),le:new Date(Date.parse(a)+i*864e5).toISOString().slice(0,10)}))}
/* « 38,79 » ou « 38.79 » ; vide ou autre chose : NaN */
function neDegre(t){const x=String(t==null?"":t).trim().replace(",",".");return/^-?\d{1,3}(\.\d+)?$/.test(x)?+x:NaN}
/* le formulaire → un résumé prêt (f), ou ce qui ne va pas (dit). voy : identifiant tiré au hasard. */
function neVerifie(n,voy,jour){const date=/^20\d\d-\d\d-\d\d$/,nom=String(n.nom||"").replace(/\s+/g," ").trim(),port=String(n.port||"").replace(/\s+/g," ").trim(),la=neDegre(n.la),lo=neDegre(n.lo);
  if(!nom)return{dit:"Donne un nom au voyage."};if(/\[\[|\]\]/.test(nom+port))return{dit:"Pas de crochets doubles dans les noms."};
  if(!date.test(n.debut||"")||!date.test(n.fin||"")||isNaN(Date.parse(n.debut))||isNaN(Date.parse(n.fin)))return{dit:"Choisis le premier et le dernier jour."};
  if(n.fin<n.debut)return{dit:"Le dernier jour est avant le premier."};if(n.fin===n.debut)return{dit:"Un voyage dure au moins deux jours."};
  if(Math.round((Date.parse(n.fin)-Date.parse(n.debut))/864e5)+1>40)return{dit:"Un voyage dure au plus 40 jours."};
  if(n.fin<jour)return{dit:"Ce voyage est déjà passé : utilise plutôt « Importer un voyage »."};
  if(!port)return{dit:"Donne le port de départ."};if(isNaN(la)||isNaN(lo)||Math.abs(la)>75||Math.abs(lo)>180)return{dit:"Choisis le port dans la liste, ou écris sa position."};
  if(!CNZ.some(z=>z[0]===n.fuseau))return{dit:"Choisis l'heure sur place."};
  const jours=neJours(n.debut,n.fin),f=coResume({voy,nom:nom.slice(0,80),jours,base:{id:"base",la:+la.toFixed(5),lo:+lo.toFixed(5),nom:port.slice(0,120),court:port.split(",")[0].slice(0,24).trim()||"Port"},depart:n.debut+"T12:00",retour:n.fin+"T18:00",fuseau:n.fuseau,decalage:neEcart(n.fuseau,n.debut)});
  return f?{f}:{dit:"Ces réponses ne vont pas ensemble : relis les dates et le port."}}
/* l'heure change pendant le voyage : l'appli n'a qu'un écart, on le dit */
function neChange(f){return neEcart(f.fuseau,f.jours[0].le)!==neEcart(f.fuseau,f.jours[f.jours.length-1].le)}

/* ---------- brouillon ---------- {k, s, f, rev} : rangé avant la première écriture. Le code skipper ne se relit pas en
   base : sans ce brouillon, une création coupée laisserait un voyage sans skipper. Jamais dans le journal. */
/* Un voyage importé (#572) a sa propre note, avec son contenu « c » : une version d'avant ne la voit pas, et ne peut
   donc pas la « reprendre » en créant un voyage vide. */
function neBrouillon(){return neLuBrouillon("ion27:voyneuf")||neLuBrouillon("ion27:voyimp")}
function neLuBrouillon(nom){let b;try{b=JSON.parse(COL.lit(nom))}catch(_){b=null}const f=b&&coResume(b.f),imp=nom==="ion27:voyimp";
  if(!f||!/^[a-z0-9]{20,64}$/.test(b.k)||!/^[a-z0-9]{20,64}$/.test(b.s)||!/^[a-z0-9]{6,20}$/.test(b.rev))return null;
  if(!imp)return{k:b.k,s:b.s,f,rev:b.rev};
  const lu=cvLire({format:cvMax().format,voy:f.voy,rev:b.rev,c:b.c},cvCtxLibre({voy:f.voy,c:b.c}));return lu.erreur?null:{k:b.k,s:b.s,f,rev:b.rev,c:b.c}}
const NE={n:null,L:null,msg:"",occ:false,tour:0};
const nePeut=()=>ISSK&&!EQ&&!!ST;

/* ---------- écran ---------- */
/* sous « À venir » : le bouton, ou la création restée en route */
function coNeufCarte(){const b=neBrouillon();if(!nePeut())return"";
  return b?'<div class="note"><b>'+esc(b.f.nom)+"</b> n'est pas fini de créer.<br><button class=\"btn sm\" data-vy=\"ne-envoi\""+(NE.occ?" disabled":"")+">"+(NE.occ?"⏳ Création…":"Reprendre")+'</button> <button class="btn s sm" data-vy="ne-oubli"'+(NE.occ?" disabled":"")+">Abandonner</button>"+(NE.msg?'<p class="alr" role="alert">'+esc(NE.msg)+"</p>":"")+"</div>"
    :'<button class="btn s skm vyimp" data-vy="ne">Préparer un nouveau voyage</button>'}
function vyNeufHtml(){const n=NE.n||(NE.n={nom:"",debut:"",fin:"",port:"",la:"",lo:"",fuseau:"Europe/Paris"}),ch=(c,t,x)=>"<label>"+t+'<input data-ne="'+c+'" value="'+esc(n[c])+'" '+x+"></label>",r=neVerifie(n,"essai",new Date().toISOString().slice(0,10));
  return'<h1>Nouveau voyage</h1><p class="hint2">Un voyage à part : ses dates, son équipage, ses votes, son carnet. Tes autres voyages ne changent pas. Le programme s\'écrit ensuite, journée par journée.</p>'+(NE.msg?'<p class="alr" role="alert">'+esc(NE.msg)+"</p>":"")+
    '<div class="frm" id="neF">'+ch("nom","Nom du voyage",'maxlength="80" placeholder="Ex. Une semaine en mer"')+ch("debut","Premier jour",'type="date"')+ch("fin","Dernier jour",'type="date"')+
    ch("port","Port de départ",'maxlength="120" autocomplete="off" placeholder="Nom du port ou de la ville"')+'<button class="btn s sm" data-vy="ne-port"'+(NE.cherche?" disabled":"")+">"+(NE.cherche?"⏳ Recherche…":"Chercher ce port")+'</button><div id="neL">'+nePorts()+"</div>"+
    "<details"+(n.la!==""?" open":"")+'><summary>Position</summary><p class="hint2">En degrés : nord et est positifs.</p>'+ch("la","Latitude",'inputmode="text" maxlength="12"')+ch("lo","Longitude",'inputmode="text" maxlength="12"')+"</details>"+
    '<label>Heure sur place<select data-ne="fuseau">'+CNZ.map(z=>'<option value="'+z[0]+'"'+(z[0]===n.fuseau?" selected":"")+">"+esc(z[1])+"</option>").join("")+"</select></label>"+
    '<p class="hint2" id="neH">'+esc(r.f&&neChange(r.f)?NEH:"")+'</p><p class="hint2">Les dates ne se changent plus ensuite depuis l\'appli.</p><button class="btn skm" data-vy="ne-cree"'+(NE.occ?" disabled":"")+">"+(NE.occ?"⏳ Création…":"Créer le voyage")+"</button></div>"}
const NEH="L'heure change pendant ce voyage : l'appli gardera celle du premier jour.";
function nePorts(){return NE.L===null?"":NE.L.length?NE.L.map((p,i)=>'<button class="vyan" data-vy="ne-pris" data-id="'+i+'"><b>'+esc(p.t)+"</b><span>"+esc(p.sub)+"</span></button>").join(""):'<p class="hint2">Rien trouvé : essaie le nom de la ville, ou écris la position.</p>'}
function neSaisie(e){if(e.target.id==="vavFuseau"){if(e.type==="change"&&VYE.imp){VYE.imp.fuseau=e.target.value;vyDessine()}return}const c=e.target.dataset&&e.target.dataset.ne;if(!c||!NE.n)return;NE.n[c]=e.target.value;
  const r=neVerifie(NE.n,"essai",new Date().toISOString().slice(0,10)),h=$("neH");if(h)h.textContent=r.f&&neChange(r.f)?NEH:""}
const neSale=()=>!!NE.n&&["nom","debut","fin","port","la","lo"].some(c=>NE.n[c]);
function neLache(){NE.n=null;NE.L=null;NE.msg="";NE.cherche=false;NE.tour++}

/* ---------- port ---------- même service que « Chercher des idées » (Photon, OpenStreetMap), sans limite de zone */
async function neCherche(){const q=String(NE.n.port||"").trim(),t=++NE.tour;if(q.length<2){NE.msg="Écris d'abord le nom du port.";vyDessine();return}
  if(!navigator.onLine){NE.msg="Il faut du réseau pour chercher. Tu peux écrire la position.";vyDessine();return}
  NE.cherche=true;NE.msg="";vyDessine();let L=null;
  try{const r=await lire("https://photon.komoot.io/api/?limit=6&lang=fr&q="+encodeURIComponent(q));if(r.ok&&r.j)L=(r.j.features||[]).map(f=>{const p=f.properties||{},c=f.geometry&&f.geometry.coordinates||[];return{t:latin(String(p.name||"")).slice(0,100),sub:latin([p.city,p.state,p.country].filter(x=>x&&x!==p.name).join(", ")).slice(0,120),la:+c[1],lo:+c[0]}}).filter(x=>x.t&&isFinite(x.la)&&isFinite(x.lo))}catch(_){/* pas de réponse */}
  if(t!==NE.tour||(vyHaut()||{}).vue!=="neuf")return;NE.cherche=false;NE.L=L;if(!L)NE.msg="La recherche ne répond pas. Réessaie, ou écris la position.";vyDessine()}
function nePris(i){const p=(NE.L||[])[i];if(!p)return;Object.assign(NE.n,{port:p.t,la:p.la.toFixed(4),lo:p.lo.toFixed(4),fuseau:neFuseau(p.la,p.lo)});NE.L=null;vyDessine()}

/* ---------- envoi ---------- */
function neCree(){if(NE.occ||neBrouillon())return;const r=neVerifie(NE.n,"v"+rid(12),new Date().toISOString().slice(0,10));
  if(r.dit){NE.msg=r.dit;vyDessine();$("vyP").scrollTop=0;return}
  if(!navigator.onLine){NE.msg="Il faut du réseau pour créer un voyage.";vyDessine();return}
  const b={k:rid(24),s:rid(24),f:r.f,rev:rid(10)};COL.pose("ion27:voyneuf",JSON.stringify(b));
  /* relu avant d'écrire quoi que ce soit en base */
  if(cvJ(neBrouillon())!==cvJ(b)){COL.pose("ion27:voyneuf",null);NE.msg="Ce téléphone ne garde rien (navigation privée, ou mémoire pleine) : crée le voyage depuis un autre.";vyDessine();return}
  neEnvoi()}
const neDit=c=>c==="google"?"Connecte-toi d'abord avec Google dans « Mode skipper ».":c==="pas-chef"?"La base ne te reconnaît pas encore le droit de créer un voyage. "+(coAutre()?"Ouvre d'abord ton premier voyage dans « Mes voyages », puis recommence.":"« Vérifier mon compte », dans le menu du skipper, dit ce qui manque."):
  c==="pris"?"Ce voyage a déjà un autre skipper. Abandonne ce brouillon et recommence.":c==="permission-denied"?"La base refuse. Réessaie dans un instant ; si cela dure, signale-le par « Une remarque sur l'appli ».":"Le réseau n'a pas suivi. Touche « Reprendre » : rien ne sera créé en double.";
async function neEnvoi(){const b=neBrouillon();if(!b||NE.occ||!nePeut())return;NE.occ=true;NE.msg="";vyDessine();let err="";
  try{if(!ST.creerVoyage)throw{code:"unavailable"};/* ma fiche nomme le voyage ouvert : depuis un autre que le principal, on n'y touche pas */if(!coAutre())await vyFiche().catch(()=>{/* la création dira ce qui manque */});const c=b.c||cvDepart(b.f),d=cvNeuf(c,cvCtxLibre({voy:b.f.voy,c}),now(),b.rev);if(!d.doc)throw new Error("contenu de départ");await ST.creerVoyage(b.k,b.s,d.doc)}
  catch(e){err=e&&e.code||"erreur";console.warn("v3 nouveau voyage",err)} /* le code seul : un message de la base nommerait la clé */
  NE.occ=false;if(err){NE.msg=neDit(err);if((vyHaut()||{}).vue==="neuf"){neGarde();history.back()}else vyDessine();return}
  /* tout est passé : le voyage entre dans la liste, avec le code de ce téléphone, et le brouillon s'en va */
  COL.pose("ion27:s:"+b.k,b.s);COL.pose("ion27:sk:"+b.k,"1");if(!coAjoute({q:"w",k:b.k},b.f)){NE.msg="Créé, mais ce téléphone est plein : fais de la place, puis touche « Reprendre ».";vyDessine();return}
  neEfface(b);NE.n=null;NE.L=null;if((vyHaut()||{}).vue==="neuf")history.back();else vyDessine();toast("« "+b.f.nom+(b.c?" » est créé, avec son programme.":" » est créé. Ouvre-le pour écrire son programme."),7000)}
/* l'erreur se lit sur la liste, à côté de « Reprendre » : le formulaire n'est plus à perdre */
function neGarde(){NE.n=null;NE.L=null}
function neOubli(){const b=neBrouillon();if(!b||NE.occ||!confirm("Abandonner « "+b.f.nom+" » ? Ce qui est déjà en base reste vide et sans lien ; tu ne pourras plus le reprendre."))return;neEfface(b);NE.msg="";vyDessine()}
function neEfface(b){COL.pose(b.c?"ion27:voyimp":"ion27:voyneuf",null)}
function neClic(a,id){if(a==="ne"){if(!nePeut()||neBrouillon())return;NE.msg="";vyVa({vue:"neuf"})}else if(a==="ne-port")neCherche();else if(a==="ne-pris")nePris(+id);else if(a==="ne-cree")neCree();else if(a==="ne-imp")vavCree();else if(a==="ne-envoi")neEnvoi();else if(a==="ne-oubli")neOubli()}
/* le mode démo : le voyage est créé dans le stockage du téléphone ; « ion27:deny » joue le refus */
function neDemo(){if(!ST||ST.creerVoyage||ST.mode!=="local")return;ST.creerVoyage=async(k,s,doc)=>{if(!navigator.onLine)throw{code:"unavailable"};const d=COL.lit("ion27:deny");if(d==="1")throw{code:"permission-denied"};if(d==="coupe")throw{code:"timeout"};
  const c="ion27db:"+k;if(!COL.lit(c))COL.pose(c,JSON.stringify({meta:{skkey:{code:s},dev:{[ST.uid]:1}},voyage:{contenu:doc}}))}}
