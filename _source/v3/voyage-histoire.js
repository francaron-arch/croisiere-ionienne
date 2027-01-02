//~ Passer la croisière en historique (3.0, ticket 407) : la marque suivie en direct, l'écran fermé, la lecture seule, le passage.
//~ Sommaire : état · ajouts en attente (téléphone) · base (mode démo, lecture seule) · la marque · écran fermé · chez le skipper
//~   · la copie · le passage, finir, annuler · écran « Passer en historique » · démarrage.
/* La marque histoire/<empreinte de la clé> est posée par le skipper propriétaire, quand il le décide, jamais à une date.
   Tant qu'elle existe, la base ne laisse plus rien lire ni écrire avec le lien d'équipage (firestore.rules) : cet écran ne
   fait que l'expliquer. Rien de trips/ n'est effacé : le voyage passé est une
   copie (dossier voyages/), et supprimer la marque rouvre tout.
   ion27:hist:<voyage> sur le téléphone : « 1 » fermé, reste à vider ; « vide » fermé et vidé ; « mien » : je suis le propriétaire. */

/* ---------- état ----------
   run : ce qui est en route {txt, fait, total, fin: ne plus arrêter, stop} ; copie : la fiche du voyage passé, ou null. */
const HI={marque:undefined,mien:false,ferme:false,id:"",copie:null,acces:null,equipage:null,etat:"",run:null,msg:"",dit:"",manque:null,range:false,L:[],fin:null};
const hiVoy=()=>tripPath(TK,!!window.RECETTE),hiCle=()=>hiNom(hiVoy());
/* un voyage de ce téléphone est-il en historique ? (« Mes voyages ») */
function hiNom(v){return"ion27:hist:"+v}
function hiDe(k){return k?LS.get(hiNom(tripPath(k,!!window.RECETTE)))||"":""} /* « function » : lue dès le démarrage quand un second voyage est ouvert */

/* ---------- ajouts en attente ----------
   Firebase garde une écriture faite sans réseau, mais si la base la refuse après une fermeture de l'appli, plus personne
   n'est prévenu : le texte serait perdu en silence. Chacune est donc aussi notée ici, puis effacée quand la base a tout
   traité ET que le voyage est vérifié ouvert. Dans IndexedDB, à cause des photos. « refuse » : à montrer jusqu'à « C'est noté ». */
function hiJ(mode,f){return new Promise((oui,non)=>{const o=indexedDB.open("ion27-attente"+(window.RECETTE?"-rec":""),1);o.onupgradeneeded=()=>o.result.createObjectStore("a");o.onerror=()=>non(o.error);
  o.onsuccess=()=>{const db=o.result;try{const t=db.transaction("a",mode),r=f(t.objectStore("a"));t.oncomplete=()=>{db.close();oui(r&&r.result)};t.onabort=()=>{db.close();non(t.error)}}catch(e){db.close();non(e)}}})}
const hiPlage=()=>IDBKeyRange.bound(hiVoy()+"/",hiVoy()+"/\uffff"),hiAutre=x=>!x.k.startsWith(hiVoy()+"/");
let HIN=0;
const HIDEBUT=now(); /* une note plus vieille vient d'une ouverture précédente */
/* rend la suite à appeler une fois l'écriture faite : elle reçoit l'identifiant d'un ajout */
function hiNote(col,geste,v,id,fusion){v=geste==="del"?v:hiSuivi(col,v);if(v===null&&col==="crew"&&geste!=="del")return 0;const d=(Array.isArray(DATA[col])?DATA[col]:[]).find(x=>x&&x.id===id);
  /* avant d'écrire, ce que la base montrait, tel quel : pas DATA, que les filtres de core.js complètent. Pas trouvée dans un dossier reçu du serveur : fiche neuve. */
  const brut=(RAW[col]||[]).find(x=>x.id===id),avant=id?brut||(SRV[col]?null:undefined):null;
  const e=hiAttente(col,geste,v,d)||(hiQuoi(col)?{quoi:hiQuoi(col),texte:"",img:"",muet:true}:null);if(!e||HI.ferme||!ST.histoire)return 0; /* muet : rien à montrer, mais la fiche a changé (#423) */
  return r=>{const i=id||r,k=hiVoy()+"/"+now()+"-"+String(++HIN).padStart(4,"0")+rid(4);if(typeof i==="string")Object.assign(e,{ou:[col,i],veut:hiVeut(geste,v,fusion,avant)});
    hiJ("readwrite",s=>s.put(Object.assign(e,{at:now()}),k)).then(()=>{hiRange();
      /* « su » : la base a répondu pendant que l'appli était ouverte, un refus a déjà été annoncé (ST.onError) */
      return ST.confirmed&&ST.confirmed().then(()=>hiJ("readwrite",s=>{s.get(k).onsuccess=q=>{const x=q.target.result;if(x)s.put(Object.assign(x,{su:true}),k)}}))}).catch(()=>{/* téléphone sans rangement : comme avant */})}}
/* Après la réouverture (#423) : ce qui attendait encore quand l'appli s'est fermée est-il bien dans la base ? Une fiche que l'on
   vient de retoucher n'est pas regardée : son refus s'annonce tout seul. Une panne de lecture remonte : on réessaiera.
   Rend la phrase à dire, ou "" : c'est hiDire qui l'affiche, avec celles des autres voyages. */
async function hiReverifie(L,v){const cle=x=>x.ou.join("/"),neuves=l=>l.filter(x=>x.k.startsWith(v+"/")&&x.ou&&x.at>=HIDEBUT).map(cle),
    su=x=>x.su||L.some(y=>y.su&&y.ou&&y.at>=x.at&&cle(y)===cle(x)), /* la file part dans l'ordre : une réponse vaut pour ce qui précède */
    A=L.filter(x=>x.ou&&x.veut&&x.at<HIDEBUT&&!su(x));if(!A.length||!ST.relire)return"";
  const lus={};for(const c of new Set(A.map(cle)))try{lus[c]=await ST.relire(...A.find(x=>cle(x)===c).ou,v)}catch(e){if(!e||e.code!=="permission-denied")throw e}
  const N=neuves(await hiNotes(true)),P=hiPerdues(A,lus).filter(x=>!N.includes(cle(x)));if(!P.length)return"";
  console.warn("écriture refusée après une fermeture : "+P.length);
  return hiDitPerdues(P)+(v===hiVoy()?"":", dans un autre voyage")}
/* Tout dire d'un coup : un second message remplacerait le premier à l'écran (#485). */
async function hiDire(D){D=D.filter(Boolean);if(!D.length)return;
  /* appli cachée : on attend qu'elle revienne, et les notes avec nous */
  if(document.visibilityState!=="visible")await new Promise(o=>{const f=()=>{if(document.visibilityState!=="visible")return;document.removeEventListener("visibilitychange",f);o()};document.addEventListener("visibilitychange",f)});
  toast(D.join(". "),6000+4000*D.length)}
/* lus avec leur clé : [{k, quoi, texte, img, at, refuse}] ; tout : ceux de tous les voyages de ce téléphone */
async function hiNotes(tout){const L=[];await hiJ("readonly",s=>{const c=s.openCursor(tout?null:hiPlage());c.onsuccess=()=>{const x=c.result;if(x){L.push(Object.assign({k:x.key},x.value));x.continue()}}});return L}
/* relue avant d'être effacée : une autre fenêtre a pu la marquer « refuse » entre-temps */
const hiOteNote=(s,k)=>{s.get(k).onsuccess=e=>{const x=e.target.result;if(x&&!x.refuse)s.delete(k)}};
/* La base a-t-elle tout reçu ? Une seule attente à la fois ; sans réseau, elle dure jusqu'au retour du réseau. Les voyages du
   téléphone partagent une même file : celle d'un autre voyage part aussi d'ici, et son refus ne serait dit nulle part. On
   regarde donc maintenant s'il est rangé ; plus tard, le skipper a pu le rouvrir, et tout aurait l'air d'être passé. */
async function hiRange(){if(HI.range||HI.ferme||!ST||!ST.confirmed||!ST.histoire)return;HI.range=true;let encore=false,ici=false;const dits=[],apres=[]; /* les notes ne sont effacées qu'une fois les refus dits */
  try{await retryWait(1500);const T=(await hiNotes(true)).filter(x=>!x.refuse),L=T.filter(x=>!hiAutre(x));if(T.length)await ST.confirmed();
    for(const v of new Set(T.filter(hiAutre).map(x=>x.k.slice(0,x.k.indexOf("/")))))try{const a=await ST.histoire.etatDe(v),N=T.filter(x=>x.k.startsWith(v+"/"));if(!a)dits.push(await hiReverifie(N,v));
      apres.push(()=>hiJ("readwrite",s=>{N.forEach(({k,...x})=>{if(a&&a.p!==ST.uid&&!x.muet)s.put(Object.assign(x,{refuse:true}),k);else hiOteNote(s,k)})}))}catch(_){/* pas de réponse : ses notes restent */}
    if(L.length){const m=await ST.histoire.etat();
      if(m)hiRecu(m);else if(!HI.ferme){dits.push(await hiReverifie(L,hiVoy()));apres.push(()=>hiJ("readwrite",s=>{L.forEach(x=>hiOteNote(s,x.k))}));ici=true}}}
  catch(_){/* pas de réponse : ce qui est noté reste ; on reprend à la prochaine écriture, au retour du réseau ou à l'ouverture */}
  try{await hiDire(dits);for(const f of apres)await f();if(ici)encore=(await hiNotes()).some(x=>!x.refuse)}catch(_){/* rangement en panne : on reprendra */}
  HI.range=false;if(encore)hiRange()}
async function hiRefuse(){const L=(await hiNotes()).filter(x=>!x.refuse);if(L.length)await hiJ("readwrite",s=>{L.forEach(({k,...x})=>{if(x.muet)s.delete(k);else s.put(Object.assign(x,{refuse:true}),k)})})}

/* ---------- base ---------- */
/* mode démo : la marque est une note du téléphone (ion27:histl:<clé>), partagée entre les fenêtres. Pannes d'essai, note
   ion27:histpanne : « 1 » base muette, « 2 » réponse perdue juste après la marque, « fb » fb.js de la version d'avant */
function hiOutils(){if(ST.histoire||ST.mode!=="local"||LS.get("ion27:histpanne")==="fb")return;const c="ion27:histl:"+TK,lu=()=>{try{return JSON.parse(LS.get(c))}catch(_){return null}},
    net=()=>{if(!navigator.onLine)throw{code:"unavailable"};if(LS.get("ion27:histpanne")==="1")throw{code:"timeout"}},
    chef=async()=>{net();if(!ST.isGoogle())throw{code:"google"};if(await ST.getOwner()!==ST.uid)throw{code:"pas-chef"}};
  /* note d'essai ion27:relire = « 1 » : lecture en panne */
  ST.relire=async(c,id,v)=>{net();if(LS.get("ion27:relire")==="1")throw{code:"unavailable"};return(JSON.parse(LS.get("ion27db:"+(v||TK).replace(/^rec_/,""))||"{}")[c]||{})[id]||null};
  ST.histoire={async etat(){net();return lu()},async etatDe(v){net();try{return JSON.parse(LS.get("ion27:histl:"+v.replace(/^rec_/,"")))}catch(_){return null}},
    async enlever(L){await chef();const n="ion27db:"+TK,db=JSON.parse(LS.get(n)||"{}");L.forEach(([c,id])=>{if(db[c])delete db[c][id]});LS.set(n,JSON.stringify(db))},
    suivre(cb){const dit=()=>{if(navigator.onLine)cb(lu())};setTimeout(dit);addEventListener("online",dit);addEventListener("storage",e=>{if(e.key&&e.key.endsWith(c))dit()});return()=>{}},
    async lire(cols){net();const db=JSON.parse(LS.get("ion27db:"+TK)||"{}");return Object.fromEntries(cols.map(x=>[x,Object.entries(db[x]||{}).map(([id,v])=>({id,...v}))]))},
    async rev(){net();return((JSON.parse(LS.get("ion27db:"+TK)||"{}").voyage||{}).contenu||{}).rev||""},
    async poser(){await chef();if(LS.get("ion27:histpanne")==="2"){LS.set("ion27:histpanne","1");LS.set(c,JSON.stringify({p:ST.uid}));throw{code:"timeout"}}if(!lu())LS.set(c,JSON.stringify({p:ST.uid}));return true},
    async oter(){await chef();LS.set(c,null);return true},async vider(){return true}}}
const HILECT="En historique : lecture seule. Pour modifier, rouvre d'abord la croisière.";
/* Toute écriture passe ici (hiEnveloppe, voyage-histoire-regles.js). Chez le propriétaire d'une croisière rangée, rien ne
   part : la base, elle, le laisserait écrire, et ses gestes automatiques (météo, badges) changeraient ce que l'on veut
   garder. Le message ne vient que d'un vrai geste. */
function hiBranche(){if(!ST||ST.hi)return;ST.hi=true;hiOutils();
  const non=()=>{WFAILS++; /* les écrans qui vident leur saisie regardent ce compteur : elle reste */
    if(navigator.userActivation&&navigator.userActivation.isActive)setTimeout(()=>toast(HILECT,6000),0)},
    geste={set:"set",add:"set",upd:"upd",del:"del"};
  hiEnveloppe(ST,()=>HI.mien,m=>{if(m!=="plus")non();return m==="add"?rid(12):undefined},(m,a)=>{
    /* au journal (#507) : le geste et le dossier, jamais l'identifiant ni le contenu */
    if(m!=="plus"&&window.DBG)DBG.ev("envoi "+m+(typeof a[0]==="string"&&/^[a-z]+$/.test(a[0])?" "+a[0]:""));
    if(geste[m])return hiNote(a[0],geste[m],m==="add"?a[1]:a[2],m==="add"?"":a[1],m==="set"&&a[3]);if(m==="move")return hiNote(a[1],"set",a[3],a[2]);
    if(m!=="lot")return 0;const F=a[0].map(([c,id,v,f])=>hiNote(c,v?"set":"del",v,id,f)).filter(Boolean);return()=>F.forEach(f=>f())});
  /* rangée : un formulaire n'est pas envoyé, sinon plusieurs se vident ou disent « Enregistré ». Restent la recherche et la remarque. */
  document.addEventListener("submit",e=>{if(!HI.mien||!e.target.closest("#crewP,#infoP,#sheet,#secP")||/^(xpG|xpF|retF|visF|cvF)$/.test(e.target.id))return;e.preventDefault();e.stopImmediatePropagation();non()},true);
  /* un fb.js resté de la version d'avant : ni marque, ni notes, mais la croisière marche */
  if(!ST.histoire)return;
  if(ST.isGoogle())hiId();
  hiSuit(2000);hiRange();addEventListener("online",hiRange)}

/* ---------- la marque ---------- */
function hiSuit(d){if(HI.fin)HI.fin();HI.fin=ST.histoire.suivre(m=>{d=2000;hiRecu(m)},e=>{console.warn("v3 historique",e&&e.code||"erreur");if(e&&e.code==="recette")return;HI.fin=null;setTimeout(()=>hiSuit(Math.min(60000,d*2)),d)})}
/* le serveur a répondu : {p} ou null */
function hiRecu(m){HI.marque=m;if(HI.doute){HI.doute=false;HI.msg=""}const avant=LS.get(hiCle());
  if(HI.run&&HI.run.fin){HI.vu={m};return} /* le passage ou l'annulation en cours sait ce qu'il fait ; rejoué à la fin (hiFais) */
  if(!m){if(avant){LS.set(hiCle(),null);SS.set("ion27:histr",null);location.reload()}else hiReste();return}
  if(m.p===ST.uid){if(avant!=="mien")LS.set(hiCle(),"mien");if(HI.ferme){location.reload();return}hiMien();if((vyHaut()||{}).vue==="histo")hiCharge();return}
  if(HI.mien){HI.mien=false;LS.set(hiCle(),"1");location.reload();return} /* ce n'est plus mon compte */
  hiFerme(true);hiVide()}

/* ---------- écran fermé ---------- */
/* vif : pendant que l'appli est ouverte ; ce qui était en cours de saisie est alors gardé */
function hiFerme(vif){if(HI.ferme)return;HI.ferme=true;if(!LS.get(hiCle()))LS.set(hiCle(),"1");
  document.documentElement.classList.add("hiF");
  const L=vif?hiSaisies():[];
  Promise.resolve(L.length?hiJ("readwrite",s=>{L.forEach((x,i)=>s.put(x,hiVoy()+"/"+now()+"-s"+i+rid(4)))}):0).catch(()=>{/* pas de rangement */}).then(hiRefuse).catch(()=>{}).then(hiEcran);hiEcran()}
/* ce qui était en train d'être tapé dans un formulaire : gardé avec le reste. Le souvenir commencé a déjà son brouillon. */
function hiSaisies(){const L=[];for(const id of["crewP","infoP","sheet"]){const r=$(id);if(!r)continue;for(const f of dirtyForms(r)){const t=[...f.elements].filter(e=>/^(TEXTAREA|INPUT)$/.test(e.tagName)&&!/^(checkbox|radio|hidden|file|submit)$/.test(e.type)&&e.value.trim()).map(e=>e.value.trim());if(t.length)L.push({quoi:"En cours de saisie",texte:t.join(" · ").slice(0,1200),img:"",at:now(),refuse:true})}}return L}
/* Vider ce que ce téléphone gardait de la croisière : seulement après une marque confirmée par le serveur, et une fois ce qui
   attendait parti ou refusé. Restent la clé, le prénom, les badges, le sac et les brouillons : si le skipper rouvre, tout revient. */
let HIV=false;
async function hiVide(){if(HIV||LS.get(hiCle())==="vide")return;HIV=true;const ote=copiesOte;ote();setTimeout(ote,8000); /* deux fois : la copie Firebase a pu réécrire le dernier programme au démarrage */
  if(SS.get("ion27:histr")===hiVoy()){HIV=false;return} /* déjà essayé dans cette fenêtre : à la prochaine ouverture, pour garder la marque suivie en direct */
  try{await hiRefuse();
    /* un second voyage partage la même copie Firebase : la vider l'effacerait aussi. La base refuse de toute façon de relire celle-ci. */
    const seul=!coAutre()&&!coListe().length;if(seul&&await ST.histoire.vider())LS.set(hiCle(),"vide");
    /* une seule fois par ouverture : la page garde encore l'ancien affichage sous l'écran, et la base vidée ne sert plus */
    SS.set("ion27:histr",hiVoy());if(SS.get("ion27:histr")){if(!vyHaut())location.reload();else HI.recharge=true}}
  catch(_){/* pas de réponse : à la prochaine ouverture */}
  HIV=false}
async function hiEcran(){let e=$("hiA");
  if(!e){e=document.createElement("div");e.id="hiA";e.setAttribute("role","dialog");e.setAttribute("aria-label","Croisière rangée en historique");document.body.appendChild(e);e.addEventListener("click",hiToucher)}
  let L=[];try{L=(await hiNotes()).filter(x=>x.refuse);const b=await cnIdb("readonly",s=>s.get(TK));if(b){const I=(b.imgs||[]).map(x=>x&&x.img).concat(b.img||[]).filter(okImg);if(b.text||I.length)L.push({quoi:"Souvenir commencé",texte:b.text||"",img:I[0]||"",brouillon:true});I.slice(1).forEach(img=>L.push({quoi:"Souvenir commencé",texte:"",img,brouillon:true}))}}catch(_){/* rien à montrer */}
  HI.L=L;const A=coAVenir().filter(v=>!v.ici&&!v.hist);
  e.innerHTML=(HI.ferme?'<h1 tabindex="-1">🗄️ Cette croisière est rangée en historique</h1><p>Le lien d\'équipage ne l\'ouvre plus. Elle se relit avec un compte Google, si le skipper t\'a donné l\'accès : demande-lui.</p><p><button class="btn" data-hi="voy">Relire avec Google</button></p>'+
      (A.length?"<h2>Un autre voyage</h2>"+A.map(v=>'<p><button class="btn s" data-hi="va" data-id="'+v.id+'">'+esc(v.titre)+"</button></p>").join(""):"")
      :'<h1 tabindex="-1">La croisière est rouverte</h1>')+
    (L.length?'<h2>Pas enregistré</h2><p class="hint2">'+(HI.ferme?"La croisière a été rangée avant que ceci soit confirmé. Copie ce que tu veux garder.":"Ceci n'avait pas pu partir. Copie-le, puis remets-le à sa place.")+'</p><ul class="hil">'+L.map((x,i)=>'<li><b>'+esc(x.quoi)+'</b>'+(x.texte?'<p>'+esc(x.texte)+'</p>':"")+(okImg(x.img)?'<img src="'+esc(x.img)+'" alt="Photo pas envoyée"><a class="btn s sm" href="'+esc(x.img)+'" download="souvenir-'+(i+1)+'.jpg">Enregistrer la photo</a> ':"")+(x.texte?'<button class="btn s sm" data-hi="copie" data-id="'+i+'">Copier</button>':"")+'</li>').join("")+'</ul>'+(L.some(x=>!x.brouillon)?'<p><button class="btn s" data-hi="note">C\'est noté, effacer cette liste</button></p>':""):"")+
    (HI.ferme?(ST&&ST.google?'<p class="hint2">Tu es le skipper ? <button class="lnk" data-hi="sk">Se connecter avec Google</button></p>':""):'<p><button class="btn" data-hi="ok">Ouvrir la croisière</button></p>');
  const h=e.querySelector("h1");if(!on("vyP")&&!e.contains(document.activeElement))h.focus()}
/* croisière rouverte (ou jamais fermée) : ce qui avait été refusé est encore montré, une fois par ouverture */
async function hiReste(){if(HI.ferme||SS.get("ion27:histn")===hiVoy())return;let L=[];try{L=(await hiNotes()).filter(x=>x.refuse)}catch(_){return}if(L.length)hiEcran()}
async function hiToucher(e){const b=e.target.closest("[data-hi]");if(!b)return;const a=b.dataset.hi;
  if(a==="voy")vyOuvrir();else if(a==="va")coVa(b.dataset.id);else if(a==="sk")googleSk();
  else if(a==="ok"){SS.set("ion27:histn",hiVoy());$("hiA").remove()}
  else if(a==="copie"){const t=HI.L[+b.dataset.id].texte;try{await navigator.clipboard.writeText(t);toast("Copié")}catch(_){prompt("Copie ce texte :",t)}}
  else if(a==="note"){if(!confirm("Effacer cette liste de ce téléphone ? Les textes et photos que tu n'as pas copiés seront perdus."))return;
    try{const L=(await hiNotes()).filter(x=>x.refuse);await hiJ("readwrite",s=>{L.forEach(x=>s.delete(x.k))})}catch(_){/* rien à ôter */}hiEcran()}}

/* ---------- chez le skipper ---------- « Mes voyages » d'abord, et la croisière dite en lecture seule */
function hiMien(){HI.mien=true;if(HI.ferme||$("hiL"))return;const s=document.querySelector("#splash .sbt");if(!s)return;
  vyEntree();const p=document.createElement("p");p.id="hiL";p.textContent="🗄️ En historique · lecture seule";s.insertAdjacentElement("beforebegin",p);
  s.prepend($("goVoy"));$("goVoy").className="cta";$("goVoy").hidden=false;$("goB").className="ghost";$("goB").textContent="Le programme";document.documentElement.classList.add("hiM");showNews();renderCrew()}
/* dans le menu du skipper : propriétaire Google seulement, une fois la croisière finie (en recette : tout de suite, pour l'essai) */
function hiBloc(){if(!ISSK||!ST||!ST.histoire)return"";
  const h='<h3>Historique</h3>';
  if(HI.mien)return h+'<p class="hint2">'+HILECT+'</p><button class="btn s skm" data-histo>Gérer l\'historique</button>';
  if(coAutre()&&window.RECETTE)return h+'<p class="hint2">En recette, seule la croisière principale peut passer en historique.</p>';
  if(OWNER!==UID)return h+'<p class="hint2">Pour passer cette croisière en historique, connecte d\'abord ton compte Google, plus haut.</p>';
  if(!window.RECETTE&&finVoyage()>now())return"";
  return h+'<p class="hint2">Elle rejoint tes voyages passés quand tu le décides. Rien ne se fait tout seul.</p><button class="btn s skm" data-histo>Passer en historique…</button>'}
/* Croisière rangée : le menu ne garde que ce qui sert encore. Ni annonce, ni propositions à relire, ni lien visiteur, ni
   textes à modifier, ni « Passer en équipier » : tout cela serait refusé. L'historique passe en premier : c'est la sortie. */
function hiMenu(){return(SKRET?'<p><button class="btn s sm" data-ct="crew">‹ L\'équipage</button></p>':"")+"<h2>Skipper</h2>"+syncLine()+hiBloc()+"<h3>Suivi</h3>"+usBouton()+
  '<h3>Mode skipper ✓</h3><p class="hint2">'+(OWNER===UID?"Connecté avec ton compte Google : lui seul":"Seul le compte Google du skipper")+' peut rouvrir la croisière.</p>'+cptBloc()}
const hiTSkipper=tSkipper,hiSkBouton=skBouton;
// eslint-disable-next-line no-func-assign
tSkipper=function(){return HI.mien&&!CV.vue?hiMenu():hiTSkipper()+(CV.vue?"":hiBloc())};
/* sur l'accueil : plus de compte des propositions à relire, elles ne se publient plus */
// eslint-disable-next-line no-func-assign
skBouton=function(){return HI.mien?'<button type="button" class="kick visb skm skhome" data-skmenu aria-label="Menu du skipper">Skipper ›</button>':hiSkBouton()};
$("crewP").addEventListener("click",e=>{if(!e.target.closest("[data-histo]"))return;if(!quitPanel($("crewP")))return;vyOuvrir();HI.msg="";HI.manque=null;vyVa({vue:"histo"});hiCharge()});

/* ---------- la copie ---------- */
const hiHash=t=>vyHex(new TextEncoder().encode(t));
/* le même voyage passé à chaque fois, calculé : refaire la copie retombe dessus */
async function hiId(){if(!HI.id&&ST&&ST.uid)HI.id=voyIdDe(await hiHash(ST.uid+":croisiere:"+hiVoy()),vyRec());return HI.id}
/* la base des voyages, ouverte avec le même compte que la croisière ; sinon une raison à dire */
async function hiPret(){if(!navigator.onLine)throw{code:"reseau"};if(!await vyPrete())throw{code:"reseau"};const B=vyBase();
  if(!B.moi().google)throw{code:"google"};if(B.moi().uid!==ST.uid)throw{code:"compte"};if(OWNER!==ST.uid)throw{code:"pas-chef"};await hiId();return B}
/* Tout ce que la copie reprend, relu sur le serveur et passé par les filtres de l'appli. Les trajets du jour viennent du
   programme tel qu'il vient d'être relu (applyProg). */
async function hiSource(){if(await ST.histoire.rev()!==CV.rev&&!CV.illisible)throw{code:CV.plein||CV.ko?"plein":"contenu"}; /* textes, lieux et trajets viennent de l'écran : changés ailleurs, on recharge d'abord */
  const L=await ST.histoire.lire(["prog","days","carnet","carnetp","notes","crew","boat"]);
  PROG=cleanProg(toMap(L.prog));DAYO=cleanDays(toMap(L.days));applyProg();schedRefresh();
  const le=Object.fromEntries(VOYAGE.jours.map(j=>[j.id,j.le]));
  return{cle:"croisiere",titre:VOYAGE.nom,bateau:cleanBoat(L.boat,BOAT_CHAMPS).nom||"",
    jours:DAYS.map(d=>({id:d.id,le:le[d.id],t:d.t,seq:d.seq||d.stops,night:d.night,segs:d.segs.map(k=>({vers:SEGS[k]?SEGS[k][1]:k.split("~")[2],mn:LEN[k],pts:ROUTES[k]}))})),
    endroits:Object.fromEntries(Object.values(BY).map(o=>[o.id,{type:o.type,la:o.la,lo:o.lo,nom:o.name}])),
    carnet:cleanCarnet(L.carnet),propositions:cleanCarnet(L.carnetp),meteo:cleanWx(L.carnet),bord:cleanBord(L.carnet),points:cleanIci(L.carnet),notes:cleanNotes(L.notes),equipage:cleanCrew(L.crew).map(m=>({id:m.id,name:m.name}))}}
/* une image de la base (intégrée, ou à une adresse) → ses octets ; null : l'import dit laquelle n'a pas pu entrer */
async function hiOctets(s){let b;try{b=await(await fetch(s)).blob()}catch(e){if(/^data:/.test(s))return null;throw e} /* adresse muette : le moteur ne referme rien */
  try{return await vyOctets(b)}catch(_){return null}}
/* Écrit la copie puis la relit. Elle reste vue du skipper seul : hiOuvre l'ouvre aux personnes désignées, après la marque. */
async function hiCopie(B,R){hiAvance(R,"Je relis la croisière, photos comprises : plusieurs minutes si le réseau est faible…");const C=await hiSource(),x=hiConvertit(C),f=voyFiltrer(x.o);if(!f.ok)throw{code:"donnees"};
  await vyFiche().catch(()=>{/* la base dira ce qui manque */}); /* la base ne laisse créer un voyage passé qu'au skipper dont la fiche nomme une croisière dont il est le chef (#469) */
  f.v.textes=x.textes;const images={};for(const i of voyCles(x.images))images[i]=()=>hiOctets(x.images[i]);
  const b=await voyImporter(B,{v:f.v,images,refus:f.refus},{hex:await hiHash(ST.uid+":croisiere:"+hiVoy()),rec:vyRec(),quand:now(),encoder:vyEncoder,empreinte:async o=>(await vyHex(o)).slice(0,32),arret:()=>!!R.stop,ouvertes:x.ouvertes,prete:true,
    suivi:s=>hiAvance(R,s.etape==="photos"?"Photo "+((s.fait||0)+1)+" sur "+s.total:"Je copie…",s.fait,s.total)});
  hiAvance(R,"Je vérifie la copie…");const L=await voyLire(B,HI.id,vyRec()),ote=(await voyAppel(B.dossier(HI.id,"retraits"))).map(r=>r.id);
  HI.copie=L.fiche;const manque=hiManque(f.v,L,ote);if(b.refus.some(r=>/^photo /.test(r.ou))&&!manque.length)manque.push("des photos");return{emp:await hiHash(JSON.stringify(C)),manque,refus:b.refus,motsSeuls:x.motsSeuls,photos:voyCles(f.v.photos).length,textes:voyCles(x.textes).length}}

/* ---------- le passage, finir, annuler ---------- */
const hiSur=()=>(vyHaut()||{}).vue==="histo",hiDessine=()=>{if(hiSur())vyDessine()};
function hiAvance(R,txt,fait,total){R.txt=txt;R.fait=fait||0;R.total=total||0;const t=$("hiAv"),p=$("hiPr");if(!t||HI.run!==R)return;t.textContent=txt;p.max=R.total||1;p.value=R.fait}
const hiRaison=c=>c==="reseau"||c==="unavailable"||c==="timeout"?"Le réseau ne répond pas.":c==="quota"||c==="resource-exhausted"?"La base a atteint sa limite pour aujourd'hui : reprends demain.":c==="google"?"Connecte-toi d'abord avec Google.":c==="compte"?"Tu es connecté avec un autre compte Google que celui du skipper.":
  c==="pas-chef"?HI.mien?"La base demande le compte Google du propriétaire de la croisière.":"La base demande le propriétaire Google de la croisière, rattaché par le code skipper. Dans le menu Skipper, « Vérifier mon compte » dit ce qui manque.":c==="recette"?"Impossible depuis cette version de l'appli.":c==="retrait"?"L'ancienne copie est en cours d'effacement : finis de l'effacer, dans « Mes voyages ».":c==="plein"?"Ce téléphone n'arrive pas à charger les derniers textes de la croisière : fais de la place, ou reprends depuis un autre appareil.":c==="fichier"?"Trois photos de suite ne se laissent pas lire, sans doute le réseau. Réessaie plus tard.":c==="contenu"?"Les textes ou les lieux de la croisière ont changé sur un autre appareil : ferme et rouvre l'appli, puis reprends.":c==="rouverte"?"La croisière a été rouverte depuis un autre appareil.":c==="doute"?"Le réseau a lâché au moment de fermer : je ne sais pas encore si c'est passé. Ouvre à nouveau cet écran avec du réseau.":c==="demandes"?"Des photos retirées attendent ta décision. Dans « Mes voyages », ouvre la copie, puis « Photos retirées » : efface ou remets chacune, puis reviens rouvrir.":c==="garde"?"Rien n'a changé : la croisière reste rangée.":c==="arret"?"Arrêté. Ce qui est copié reste.":c==="donnees"?"La croisière ne se laisse pas copier : signale-le par « Une remarque sur l'appli ».":"La base a refusé.";
/* un seul geste à la fois ; quoi qu'il arrive, l'écran dit où l'on en est vraiment */
async function hiFais(f,fin){if(HI.run)return false;const R=HI.run={txt:"⏳ Préparation…",fait:0,total:0,fin:!!fin,stop:false};HI.msg="";HI.dit="";hiDessine();
  let veille=null,bon=false;try{veille=navigator.wakeLock?await navigator.wakeLock.request("screen"):null}catch(_){veille=null}
  try{await f(await hiPret(),R);bon=true}catch(e){HI.msg=hiRaison(e&&e.code);if(e&&e.code==="doute")HI.doute=true;else if(HI.doute&&!HI.mien)HI.msg+=" Je ne sais toujours pas si la croisière est déjà fermée.";else if(!HI.mien)HI.msg+=R.coupe?" L'équipage garde tout, mais le lien visiteur est peut-être déjà coupé.":" Pour l'équipage, rien n'a changé."}
  if(veille)try{veille.release()}catch(_){/* déjà relâché */}
  HI.run=null;if(HI.vu){const v=HI.vu;HI.vu=null;hiRecu(v.m)}hiDessine();await hiCharge();return bon}
const hiPrepare=()=>hiFais(async(B,R)=>{VYE.relire=true;HI.bilan=await hiCopie(B,R)}); /* la liste, dessous, sera relue */
/* Le passage : copie refaite, vérifiée ; lien visiteur coupé et marque posée (base) ; puis la fin. force : le skipper a vu ce
   qui manque et continue, les originaux restent dans la croisière. */
const hiPasse=force=>{const cle=b=>b.manque.concat(b.refus.map(r=>r.ou)).join(),su=force&&HI.manque&&HI.bilan?cle(HI.bilan):"";return hiFais(async(B,R)=>{VYE.relire=true;const b=HI.bilan=await hiCopie(B,R);
  if(b.manque.length&&cle(b)!==su){HI.manque=b.manque;return} /* l'accord ne vaut que pour le manque qui a été montré */
  HI.manque=null;if(R.stop)throw{code:"arret"};R.fin=true;hiAvance(R,"Je ferme le lien d'équipage…");
  R.coupe=true;try{await ST.histoire.poser()}catch(e){const vu=await hiVerifie();if(!HI.mien)throw vu?e:{code:"doute"}}
  HI.marque={p:ST.uid};LS.set(hiCle(),"mien");hiMien();await hiFinit(B,R,b.emp);HI.dit="La croisière est en historique."})};
/* Après la marque, l'équipage n'écrit plus : ce qui est arrivé entre-temps est repris, puis la copie s'ouvre. */
async function hiFinit(B,R,emp){hiAvance(R,"Dernière vérification…");const n=await hiHash(JSON.stringify(await hiSource()));
  if(n!==emp)HI.bilan=await hiCopie(B,R);await hiOuvre(B)}
/* ouvrir la copie aux personnes désignées, seulement si la marque est toujours là (annulée ailleurs entre-temps ?) */
async function hiOuvre(B){const m=await ST.histoire.etat();if(!m||m.p!==ST.uid)throw{code:"rouverte"};await voyAppel(B.majFiche(HI.id,{etat:"complet",reprise:false,maj:now()}));VYE.relire=true}
const hiTermine=()=>hiFais(async(B,R)=>{R.fin=true;HI.bilan=await hiCopie(B,R);await hiOuvre(B);HI.dit=HI.bilan.manque.length?"":"C'est fini."},true);
async function hiVerifie(){try{const m=await ST.histoire.etat();HI.marque=m;HI.doute=false;if(m&&m.p===ST.uid){LS.set(hiCle(),"mien");hiMien()}return true}catch(_){return false}} /* faux : on ne sait pas, le suivi en direct le dira */
/* Une photo retirée de la copie est encore dans le carnet d'origine : rouvrir la remontrerait à tout l'équipage. Effacée pour de
   bon, elle quitte aussi le carnet, avec son mot, après accord ; demande pas encore tranchée : le skipper décide d'abord. */
async function hiRetirees(B){const ids=async p=>(await voyAppel(p)).map(x=>x.id),cachees=await ids(B.cachees(HI.id)),otees=await ids(B.dossier(HI.id,"retraits"));if(!cachees.length&&!otees.length)return;
  const L=await ST.histoire.lire(["carnet","carnetp"]),de=hiOrigines(VOYAGE.jours,cleanCarnet(L.carnet),cleanCarnet(L.carnetp));
  if(cachees.some(i=>de[i]))throw{code:"demandes"};const S=otees.filter(i=>de[i]).map(i=>de[i]);if(!S.length)return;
  if(!confirm((S.length>1?S.length+" photos que tu as effacées sont encore dans le carnet d'origine. Elles vont en être enlevées, avec leur mot.":"Une photo que tu as effacée est encore dans le carnet d'origine. Elle va en être enlevée, avec son mot.")+" Continuer ?"))throw{code:"garde"};
  await ST.histoire.enlever(S)}
/* Annuler : la copie se referme d'abord aux personnes désignées, puis la marque part. Coupé entre les deux : « à finir ».
   Les photos retirées se regardent une fois la copie refermée : plus personne ne peut en cacher une pendant la question. Arrêt : elle se rouvre. */
const hiAnnule=()=>hiFais(async(B,R)=>{hiAvance(R,"Je rouvre la croisière…");const f=await voyAppel(B.fiche(HI.id));const etat=e=>f&&f.etat==="complet"?voyAppel(B.majFiche(HI.id,{etat:e})):null;await etat("import");
  try{if(f)await hiRetirees(B)}catch(e){await etat("complet");throw e}
  await ST.histoire.oter();HI.mien=false;HI.marque=null;LS.set(hiCle(),null);SS.set("ion27:histo","1");location.reload()},true);
/* où en est-on : la copie, les accès, l'équipage. Une lecture ratée laisse ce qu'on savait. */
async function hiCharge(){if(HI.run||!hiSur())return;HI.etat=HI.acces?"":"charge";hiDessine();
  try{const B=await hiPret(),c=cleanVFiche(await voyAppel(B.fiche(HI.id)));HI.copie=c&&c.etat!=="retire"?c:null;HI.acces=HI.copie?(await voyAppel(B.acces(HI.id))).map(a=>a.a).sort():[];HI.equipage=DATA.crew.filter(m=>m.name&&m.id!==ME).map(m=>m.name);HI.etat=""}
  catch(e){HI.etat=e&&e.code||"panne"}
  hiDessine()}
/* « Partager » d'aujourd'hui, sur la copie : il lui faut le voyage ouvert */
async function hiQui(){if(HI.run)return;try{const B=await hiPret(),v=await voyLire(B,HI.id,vyRec());if(!hiSur())return;VYE.v=v;vyPaOuvre({vue:"partage"})}catch(e){HI.msg=hiRaison(e&&e.code);hiDessine()}}

/* ---------- écran ---------- h.oui : la confirmation */
function hiHtml(h){const R=HI.run,c=HI.copie,n=(HI.acces||[]).length,E=HI.equipage||[],per=hiPerdent(E.length,n),b=HI.bilan,
    bt=(a,t,s)=>'<button class="btn '+(s===undefined?"s":s)+' vybc" data-vy="hi-'+a+'">'+t+'</button>',
    qui='<div class="hiq"><div><h3>L\'équipage</h3><p>'+(E.length?E.map(esc).join("<br>"):"Personne d'inscrit")+'</p></div><div><h3>Peuvent relire</h3><p>'+(n?HI.acces.map(esc).join("<br>"):"Toi seul")+'</p></div></div>'+
      '<p class="'+(per?"alr":"hint2")+'">'+(per?"Au moins "+per+(per>1?" équipiers ":" équipier ")+(HI.mien?per>1?"n'ont plus":"n'a plus":per>1?"perdraient":"perdrait")+" l'accès.":"Assez d'adresses pour tout l'équipage.")+' L\'appli ne sait pas à qui est chaque adresse : compare les deux listes.</p>';
  let t='<h1>'+(HI.mien?"En historique":h.oui?"Passer en historique ?":"Passer en historique")+'</h1><h2>'+esc(VOYAGE.nom)+'</h2>';
  if(R)return t+'<p class="vyenc" role="status" id="hiAv">'+esc(R.txt)+'</p><progress id="hiPr" max="'+(R.total||1)+'" value="'+R.fait+'"></progress><p class="hint2">Garde l\'appli ouverte et l\'écran allumé. Si ça s\'arrête, tu reprendras où tu en es.</p>';
  if(HI.dit)t+='<p class="vyok" role="status">✅ '+esc(HI.dit)+'</p>';
  if(HI.msg)t+='<p class="alr" role="alert">'+esc(HI.msg)+'</p>';
  if(HI.etat==="charge")return t+'<p class="hint2" role="status">Je regarde où tu en es…</p>';
  if(HI.etat==="google")return t+'<p class="vytxt">Connecte-toi avec le compte Google du skipper.</p>'+bt("google","Se connecter avec Google","");
  if(HI.etat&&!HI.acces)return t+'<p class="alr" role="alert">'+esc(hiRaison(HI.etat))+'</p>'+bt("encore","Réessayer");
  const reste=b&&b.motsSeuls?'<p class="hint2">'+b.motsSeuls+(b.motsSeuls>1?" propositions sans photo, jamais publiées, ne sont pas recopiées : elles restent":" proposition sans photo, jamais publiée, n'est pas recopiée : elle reste")+' dans la croisière.</p>':"";
  const refus=b&&b.refus.length?'<details class="vysup" open><summary>Ce qui n\'est pas entré</summary><ul>'+b.refus.slice(0,40).map(r=>'<li>'+esc(r.ou+" : "+r.pourquoi)+'</li>').join("")+'</ul></details>':"";
  if(HI.mien)return t+(b&&b.manque.length?'<p class="alr" role="alert">Il manque dans la copie : '+esc(b.manque.join(", "))+'. L\'original reste dans la croisière : « Refaire la copie » réessaie.</p>'+refus:"")+(!c||c.etat!=="complet"?'<p class="alr" role="status">Passage à finir : le lien d\'équipage est fermé, mais personne d\'autre que toi ne lit encore la copie.</p>'+bt("finir","Finir le passage",""):
      '<p class="vytxt">Le lien d\'équipage n\'ouvre plus rien. Seules les personnes désignées la relisent, avec Google.</p>'+bt("voir","Voir le voyage",""))+(c?qui+bt("qui","Changer qui peut relire"):"")+
      (c&&c.etat==="complet"?bt("finir","Refaire la copie")+'<p class="hint2">À refaire si tu crois qu\'il manque quelque chose. Tes corrections restent. Pendant ce temps, toi seul la lis.</p>':"")+
      '<h3>Annuler</h3><p class="vytxt">La croisière se rouvre pour l\'équipage avec tout ce qu\'elle contenait, sauf les photos que tu as effacées de la copie. Le lien visiteur, lui, reste coupé : tu en feras un neuf si tu veux.</p>'+bt("annuler","Rouvrir la croisière");
  /* textes en base illisibles ici : la copie prendrait ceux de l'écran, on le dit avant */
  if(h.oui&&CV.illisible)t+='<p class="alr" role="status">Les derniers textes de la croisière ne se lisent pas sur ce téléphone : la copie prendra ceux que tu vois à l\'écran.</p>';
  if(h.oui)return t+(HI.manque?'<p class="alr" role="alert">Il manque dans la copie : '+esc(HI.manque.join(", "))+'. L\'original reste dans la croisière.</p>'+refus+bt("oui","Réessayer","")+bt("force","Continuer quand même"):
      '<ul class="hik"><li><b>Se relit</b> : jours, étapes, météo, photos et mots du carnet, notes, livre de bord et prénoms de l\'équipage. Les photos mises sur un lieu restent dans la croisière.</li><li><b>Gardé, sans se relire</b> : votes, listes, idées, réservations, quiz. Ils reviennent si tu annules.</li><li><b>Le lien d\'équipage</b> n\'ouvre plus rien, sur aucun téléphone. Un téléphone jamais reconnecté garde ce qu\'il avait.</li><li><b>Le lien visiteur</b> est coupé pour de bon.</li></ul>'+qui+reste+
      '<p class="vytxt">Tu peux annuler plus tard.</p>'+bt("oui","Oui, passer en historique",""))+bt("non","Pas maintenant");
  return t+'<p class="vytxt">La croisière rejoint tes voyages passés. L\'équipage n\'y entre plus avec son lien : seules les personnes que tu désignes la relisent, avec Google. Rien n\'est effacé, et tu peux annuler.</p>'+
    (finVoyage()>now()?'<p class="alr" role="status">Elle n\'est pas finie. Ici, dans la recette, tu peux essayer : la vraie croisière ne bouge pas.</p>':"")+
    '<h3>1. Préparer la copie</h3>'+(c?'<p class="vyok">✅ Prête'+(b?" : "+b.photos+(b.photos>1?" photos, ":" photo, ")+b.textes+(b.textes>1?" textes":" texte"):"")+'</p>':"")+'<p class="hint2">Rien ne change pour l\'équipage. Elle sera remise à jour au moment du passage.</p>'+reste+bt("copie",c?"Refaire la copie":"Préparer la copie",c?"s":"")+
    '<h3>2. Choisir qui pourra la relire</h3>'+(c?qui+bt("qui","Donner des accès"):'<p class="hint2">Après la copie.</p>')+
    '<h3>3. Passer en historique</h3>'+(c?bt("demande","Passer en historique…",""):'<p class="hint2">Après la copie.</p>')}
function hiClic(a){
  if(a==="hi-copie")hiPrepare();else if(a==="hi-qui")hiQui();else if(a==="hi-encore")hiCharge();else if(a==="hi-finir")hiTermine();
  else if(a==="hi-voir")vyOuvreVoyage(HI.id);
  else if(a==="hi-demande"){HI.manque=null;HI.msg="";HI.dit="";vyVa({vue:"histo",oui:true})}
  else if(a==="hi-non")history.back();
  else if(a==="hi-oui"||a==="hi-force")hiPasse(a==="hi-force");
  else if(a==="hi-annuler"){if(confirm("Rouvrir la croisière ? L'équipage la retrouve avec son lien, et peut de nouveau la modifier. Les personnes désignées ne lisent plus la copie."))hiAnnule()}
  else if(a==="hi-google"){const B=vyBase();if(!B||VYE.gg)return;VYE.gg=true;
    vyChange(B).then(()=>vyCompteVu(B.moi().uid)).catch(()=>toast("La connexion Google n'a pas abouti.")).then(()=>{setTimeout(()=>{VYE.gg=false});VYE.relire=true;
      if((vyHaut()||{}).vue==="liste")vyVa({vue:"histo"}); /* changer de compte ramène à la liste (vyChange) : on revient ici */
      hiCharge()})}}
/* quitter l'écran : on arrête entre deux photos, sauf une fois la marque en route */
function hiQuitte(){if(!HI.run)return true;if(HI.run.fin){toast("Encore un instant : le passage se termine");return false}
  if(!confirm("Arrêter la copie ? Ce qui est copié reste."))return false;HI.run.stop=true;return true}

/* ---------- démarrage ---------- */
/* la vraie base arrive plus tard (initStore attend fb.js) : on se branche avec le suivi des suppressions, avant toute écriture */
const hiSupp=suppBrancher;
// eslint-disable-next-line no-func-assign
suppBrancher=function(){hiSupp();if(TK&&!VIS)hiBranche()};
if(TK&&!VIS&&!window.DEMO){const d=LS.get(hiCle());
  if(d==="mien")hiMien();else if(d)hiFerme();
  /* une autre fenêtre de ce téléphone s'est fermée ou rouverte : celle-ci suit, car le vidage lui a coupé la base */
  addEventListener("storage",e=>{if(!e.key||!e.key.endsWith(hiCle()))return;const v=LS.get(hiCle());if(v&&v!=="mien"&&!HI.mien)hiFerme(true);else if(!v&&HI.ferme){SS.set("ion27:histr",null);location.reload()}});
  if(SS.get("ion27:histo")){SS.set("ion27:histo",null);setTimeout(()=>toast("La croisière est rouverte pour l'équipage",6000),800)}
  if(ST)setTimeout(hiBranche)} /* mode démo : la base est déjà là, mais les fichiers suivants de la 3.0 ne sont pas encore lus */
