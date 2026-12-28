//~ « Ce qui sert » (#238) : l'écran du skipper, ses lectures et ce que le téléphone garde.

/* ---------- « Ce qui sert » (#238) ----------
   Réservé au skipper. Équipage et Jeux : calculés ici sur les données déjà reçues. Fonctions : totaux des semaines
   closes, lus du serveur et gardés sur le téléphone (une semaine close ne change plus). Les calculs sont dans
   usage-regles.js (USR), les écrans dans usage-vues.js (USV). Une semaine pas reçue n'est jamais un 0. */
let USVUE="resume",USRET="fonctions",USLU={},USETAT="",USEX=false,USLIT=false;
const usPeut=()=>ISSK&&!VIS&&!!TK;
const usEssai=()=>!!window.RECETTE||(!!ST&&ST.mode==="local");
const usJson=k=>{try{return JSON.parse(LS.get(k))}catch(_){return null}};
/* Relu comme une donnée inconnue : des dates à lire, des gestes connus, des entiers. */
function usRelu(){const g=usJson(usKey("usclos"))||{},out={};
  for(const s of USR.aLire(now())){const d=g[s];if(d===null)out[s]=null;else if(d&&typeof d==="object")out[s]=Object.fromEntries(USR.GESTES.filter(k=>Number.isInteger(d[k])&&d[k]>=0).map(k=>[k,d[k]]))}
  return out}
/* Seules les réponses de la base sont gardées (une fiche, ou « aucune ») : un échec se redemande. */
async function usLire(){if(!usPeut()||!ST)return;
  if(USLIT){USETAT="lecture";usDessine();return} /* écran rouvert pendant la lecture */
  if(!ST.usageSemaine){USETAT="ancien";usDessine();return} /* fb.js d'une version d'avant */
  USLU=usRelu();const reste=USR.aLire(now()).filter(s=>USLU[s]===undefined);
  if(!reste.length){USETAT="";usDessine();return}
  USLIT=true;USETAT="lecture";usDessine();let refus=0,rates=0;const lu={};
  await Promise.all(reste.map(async s=>{try{lu[s]=await ST.usageSemaine(s)}catch(e){rates++;if(e&&e.code==="permission-denied")refus++}}));
  USLIT=false;if(!usPeut())return; /* rôle perdu pendant la lecture : rien n'est gardé */
  const k=usKey("usclos");LS.set(k,JSON.stringify({...usRelu(),...lu}));USLU=usRelu();
  /* une seule semaine refusée peut venir d'une horloge en avance ; toutes, des règles pas encore publiées */
  USETAT=refus===reste.length&&refus>1?"refus":rates?"reseau":"";usDessine()}
/* Le contenu (séries, épreuves, date du départ), pris dans l'appli elle-même. */
function usContenu(){return{depart:Date.parse(VOYAGE.depart.slice(0,10)) /* minuit à Londres, comme page.js */,
  series:SERIES.map(s=>({id:s.id,nom:s.nom,questions:Object.fromEntries(s.quiz.map(q=>[s.id+"_"+q.id,q.q]))})),
  epreuves:[{id:"ordre",nom:"Dans le bon ordre"},{id:"epeler",nom:"Alphabet radio"}]}}
/* Les totaux de l'équipe, comme le robot, plus des instantanés d'avant (pour les écarts sur 4 semaines). Rien
   n'est calculé tant que les dossiers ne sont pas tous reçus ; rien n'est gardé tant que le serveur ne les a pas
   tous confirmés. */
function usExistant(c){const D=USR.DOSSIERS;if(!D.every(n=>GOT[n]))return{};
  /* propriétaire : la réponse du serveur, sinon la dernière connue ; jamais connu : on n'en dit rien */
  const kp=usKey("usprop");if(SKSUR)LS.set(kp,OWNER||"-");const p=LS.get(kp),owner=p&&p!=="-"?p:null;
  const e={...USR.usageExistant(USR.enFiches({...DATA,ideas:allIdeas()}),USR.QUIZ_CLES(c.series),owner),proprietaire:p?!!owner:null,releve:new Date(now()).toISOString().slice(0,10)};
  const k=usKey("usinst"),garde=USR.instantanes(usJson(k)),s=USR.lundi(now());
  if(D.every(n=>SRV[n])&&!SYNC.pending.crew){garde[s]=USR.instantane(e);LS.set(k,JSON.stringify(USR.instantanes(garde)))}
  return{...garde,[s]:e}}
function usTableau(){const c=usContenu(),r=USR.semainesRecues(USLU,now());let semaines=r.semaines,ex=false;
  if(usEssai()&&USEX&&!USETAT){semaines=USR.exemple(now());ex=true} /* inventé, jamais gardé */
  const T=USR.tableau({semaines,existant:usExistant(c)},c,now());
  return{T,ex,manquent:ex?0:r.manquent.length,aucune:!ex&&!Object.keys(r.semaines).length}}
function usNote(t,d,cls){return USV.boite(USV.esc(t),USV.esc(d),cls||"")}
function usDessine(){if(!$("usP")||!on("usP"))return;if(!usPeut()){usFerme();return}
  const{T,ex,manquent,aucune}=usTableau(),detail=USVUE.startsWith("f-")&&T.sem&&T.fonctions.find(f=>"f-"+f.g===USVUE);
  if(USVUE.startsWith("f-")&&!detail)USVUE="fonctions";
  const notes=[];
  if(USETAT==="lecture")notes.push('<p class="note">Lecture des semaines…</p>');
  if(USETAT==="ancien")notes.push(usNote("Semaines pas encore lisibles","Ferme puis rouvre l'appli avec du réseau pour finir sa mise à jour.","alerte"));
  if(USETAT==="refus")notes.push(usNote("La base refuse de donner les semaines","Les nouvelles règles ne sont peut-être pas encore publiées. Équipage et Jeux marchent.","alerte"));
  /* rien reçu du tout : on ne sait pas combien de semaines existent, donc pas de nombre */
  else if(manquent&&USETAT!=="lecture"&&USETAT!=="ancien")notes.push(usNote(aucune?"Semaines pas reçues":manquent+(manquent>1?" semaines pas reçues":" semaine pas reçue"),aucune?"Rouvre cet écran avec du réseau.":"Elles ne comptent pas. Rouvre cet écran avec du réseau.","alerte"));
  /* semaines pas lues : ne pas dire qu'il n'y en a aucune */
  const inconnu=aucune&&!!(manquent||USETAT);
  if(!USR.DOSSIERS.every(n=>GOT[n]))notes.push(usNote("Équipage et Jeux en attente","Les données de l'équipage ne sont pas encore toutes arrivées."));
  if(ex)notes.push(usNote("Exemple : chiffres inventés","Ils servent à juger l'écran. Résumé et Fonctions ne parlent pas de ton équipage.","alerte"));
  notes.push(...T.alertes.map(([t,d])=>usNote(t,d,"alerte")));
  const sous=T.sem?"Semaines closes jusqu'à la "+USV.semaineDe(T.sem)+" · toi à part":(inconnu?"Semaines pas encore lues":"Aucune semaine close")+" · toi à part";
  const essai=usEssai()&&!USETAT?'<p><button class="btn s sm" data-usx>'+(USEX?"Cacher l'exemple":"Voir un exemple")+'</button></p>':"";
  const tete=detail?"":'<h2 class="ust">Ce qui sert</h2><p class="note">'+USV.esc(sous)+'</p><nav class="usn">'+[["resume","Résumé"],["fonctions","Fonctions"],["equipage","Équipage"],["jeu","Jeux"]].map(([i,n])=>'<a href="#'+i+'"'+(USVUE===i?' aria-current="page"':'')+'>'+n+'</a>').join("")+'</nav>';
  const corps=inconnu&&(USVUE==="resume"||USVUE==="fonctions")?'<p class="note">Rien à montrer tant que les semaines ne sont pas lues. Équipage et Jeux restent à jour.</p>':detail?USV.detail(T,detail):USV[["resume","fonctions","equipage","jeu"].includes(USVUE)?USVUE:"resume"](T);
  const h=tete+notes.join("")+corps+essai,B=$("usB");if(B.innerHTML!==h)B.innerHTML=h}
function usVa(v){if(v.startsWith("f-")&&!USVUE.startsWith("f-"))USRET=USVUE;USVUE=v;usDessine();$("usP").scrollTop=0;syncHist()}
function usOuvrir(){if(!usPeut())return;USVUE="resume";USLU=usRelu();USETAT="";$("usP").classList.add("on");$("scrim").classList.add("on");usDessine();usLire();setTimeout(()=>$("usX").focus({preventScroll:true}),60)}
function usFerme(){if(!on("usP"))return;$("usP").classList.remove("on");if(!on("sheet")&&!on("infoP")&&!on("crewP"))$("scrim").classList.remove("on")}
/* une donnée arrive pendant qu'on regarde */
let usT;const usRafraichit=()=>{if($("usP")&&on("usP")){clearTimeout(usT);usT=setTimeout(usDessine,150)}};
/* rôle perdu : ce que ce téléphone avait gardé est effacé */
function usOublie(){["usclos","usinst","usprop"].forEach(n=>LS.set(usKey(n),null));USLU={};USEX=false;usFerme()}
$("usX").addEventListener("click",usFerme);
$("usB").addEventListener("click",e=>{const a=e.target.closest('a[href^="#"]');
  if(a){e.preventDefault();usVa(a.getAttribute("href").slice(1));return}
  if(e.target.closest("[data-usx]")){USEX=!USEX;usDessine()}});
addEventListener("keydown",e=>{if(e.key!=="Escape"||!on("usP"))return;e.preventDefault();e.stopImmediatePropagation();if(USVUE.startsWith("f-"))usVa(USRET);else usFerme()},true);
