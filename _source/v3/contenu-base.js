//~ L'Ionienne dans la base (3.0, ticket 440) : prendre le contenu du code, le remplacer par celui de la base, le garder,
//~ suivre ses changements. L'écran du skipper est dans contenu-ecran.js, les règles dans contenu-format.js.
//~ Sommaire : lire le code · mettre un contenu en place · refaire l'écran · copie du téléphone · démarrage · nouveautés
//~   · base · visiteur · photos des lieux · gestes à défaire.
/* Ce fichier passe après toute l'appli et avant start() (app.html) : l'essentiel est déjà calculé avec les données du
   code, on les remplace sur place (ce sont des constantes) puis on refait ce qui en dépend, avant la première image. */
const CVOK=!window.DEMO&&!!(TK||VIS);
/* etat : « code » (contenu livré avec l'appli) ou « base » ; doc : dernier document reçu de la base, vérifié */
const CV={etat:"code",rev:"",doc:null,illisible:"",vu:false,attend:"",plein:false,ko:false,docs:[],neuve:false,photos:{},gestes:[],pre:null,pages:{},cache:0};

/* ---------- lire le code ---------- */
const cvDuo=l=>l.map(([h,x])=>({h,x}));
/* un élément de page → texte à balises légères ; une balise inconnue arrête la copie plutôt que de perdre du texte */
function cvDuTexte(el){let r="";el.childNodes.forEach(n=>{if(n.nodeType===3)r+=n.data.replace(/\s+/g," ");else if(n.nodeType!==1);
    else if(n.matches("[data-boat]"))r+="{bateau}";else if(n.matches("b"))r+="**"+cvDuTexte(n)+"**";else if(n.matches("span.nvis"))r+="[["+cvDuTexte(n)+"]]";
    else if(n.matches("a[href]"))r+="["+cvDuTexte(n)+"]("+n.getAttribute("href")+")";else throw new Error("balise inconnue dans une page : "+n.tagName)});return r}
const cvPane=p=>document.querySelector('#infoP .ipane[data-p="'+p+'"]');
/* l'enfant de la page qui contient un élément fixe */
function cvTop(pane,w){let e=$(w);while(e&&e.parentNode!==pane)e=e.parentNode;return e}
function cvBlocs(p){const pane=cvPane(p),fixes=cvPagesFixes()[p].map(w=>[w,cvTop(pane,w)]),S=cvStyles(),t=(e,s)=>{const x=e.querySelector(s);return x?cvDuTexte(x).trim():""};
  return[...pane.children].map((e,i)=>{const id="b"+(i+1),f=fixes.find(x=>x[1]===e);if(f)return{id,b:"fixe",w:f[0]};
    const st=e.getAttribute("style"),s=st?{s:Object.keys(S).find(k=>S[k]===st)}:{},l=g=>[...e.children].map(g),x=()=>cvDuTexte(e).trim();if(st&&!s.s)throw new Error("apparence inconnue : "+st);
    /* le reste d'une ligne, sans ses parties nommées */
    const reste=(y,s)=>{const c=y.cloneNode(true);c.querySelectorAll(s).forEach(z=>z.remove());return cvDuTexte(c).trim()};
    if(e.matches("h2,h3,p"))return{id,b:e.tagName.toLowerCase(),x:x(),...s};if(e.matches(".note"))return{id,b:"note",x:x(),...s};
    if(e.matches("ul.bl"))return{id,b:"puces",...s,l:l(y=>({x:cvDuTexte(y).trim()}))};
    if(e.matches("ol.tline"))return{id,b:"etapes",...s,l:l(y=>({a:t(y,"time"),x:reste(y,"time,small"),s:t(y,"small")}))};
    if(e.matches(".legs"))return{id,b:"volets",...s,l:l(y=>({a:cvDuTexte(y.children[0]).trim(),x:t(y,"b"),s:cvDuTexte(y.children[2]).trim()}))};
    if(e.matches(".tips"))return{id,b:"conseils",...s,l:l(y=>({a:t(y,"b"),x:cvDuTexte([...y.childNodes].slice(1).reduce((d,n)=>{d.appendChild(n.cloneNode(true));return d},document.createElement("p"))).trim()}))};
    if(e.matches(".specs"))return{id,b:"mesures",...s,l:l(y=>({a:t(y,"b"),x:t(y,"span")}))};
    if(e.matches(".eq"))return{id,b:"etiquettes",...s,l:l(y=>({x:cvDuTexte(y).trim()}))};
    throw new Error("bloc inconnu dans une page : "+e.className)})}
const cvAcc=()=>({k:document.querySelector("#newsS + .kick"),h:document.querySelector("#splash .spc h1"),p:document.querySelector("#splash .spc h1 + p")});
/* le contenu du code, à prendre AVANT tout remplacement. L'option longue vient de l'original gardé par applyProg :
   LONGD, elle, porte déjà les changements du skipper. */
function cvPrendre(){const L=applyProg.long0||LONGD,A=cvAcc(),jour=({tl,...d})=>({...d,horaires:cvDuo(tl)}),pages={};for(const p in cvPagesFixes())pages[p]=cvBlocs(p);
  return cvCopie({voyage:VOYAGE,stops:STOPS0,pois:POIS0.map(o=>o.path?{...o,path:o.path.map(([la,lo])=>({la,lo}))}:o),segs:SEGS,jours:DAYS0.map(jour),longues:Object.fromEntries(Object.entries(L).map(([k,d])=>[k,jour(d)])),
    ph:PH,slides:SLIDES,abris:ABRIS,navily:NAVILY,gmaps:GMAPS,mcons:MCONS.map(([n,la,lo,u])=>({n,la,lo,u})),checks:CHECKS.map(([e,t,x,s,p])=>p?{e,t,x,s,p}:{e,t,x,s}),
    sacg:SAC_GROUPES,sac:SAC,urgg:URG_GROUPES,urg:URG,budget:{...BUDGET,lignes:BUDGET.lignes.map(([n,v])=>({n,v}))},eau:EAU.map(([j,f,x])=>({j,f,x:x||""})),
    accueil:{accroche:cvDuTexte(A.k).trim(),titre:cvDuTexte(A.h).trim(),texte:cvDuTexte(A.p).trim()},pages})}

/* ---------- mettre un contenu en place ---------- */
/* la base rend les fiches par ordre alphabétique : celles du code gardent leur rang (crédits des photos, réglages) */
const cvListe=(a,b)=>{a.length=0;b.forEach(x=>a.push(x))},cvFiche=(a,b)=>{const K=Object.keys(a);K.forEach(k=>delete a[k]);K.concat(Object.keys(b)).forEach(k=>{if(k in b)a[k]=b[k]})};
function cvMettre(c0){const c=cvCopie(c0),jour=({horaires,...d})=>({...d,tl:horaires.map(r=>[r.h,r.x])});
  cvFiche(VOYAGE,c.voyage);if(CO)VOYAGE.zone=CO.zone;cvListe(STOPS0,c.stops);cvListe(POIS0,c.pois.map(o=>o.path?{...o,path:o.path.map(q=>[q.la,q.lo])}:o));cvFiche(SEGS,c.segs);cnvTrajets(c);cvListe(DAYS0,c.jours.map(jour));
  applyProg.long0=null;cvFiche(LONGD,Object.fromEntries(Object.entries(c.longues).map(([k,d])=>[k,jour(d)])));
  cvFiche(PH,Object.assign({},c.ph,CV0.ph)); /* l'image d'une photo livrée avec l'appli vient du code : son crédit aussi, même si la base en a copié un plus ancien (#478) */
  cvListe(SLIDES,c.slides);
  /* un voyage neuf n'a que le dessin « Photo à venir » : des photos défilent quand même (#549), celles de l'accueil
     livrées avec l'appli, avec leur crédit ; jamais celles d'un voyage passé */
  const defaut=coAutre()&&SLIDES.join()==="fond"&&COSL.length>0;document.documentElement.classList.toggle("phl",defaut); /* « phl » : leur crédit reste affiché */
  if(defaut){cvListe(SLIDES,COSL.map(x=>x[0]));COSL.forEach(([k,p])=>{PH[k]={a:p.a,u:p.u,c:"Photo d'illustration"}})} /* sans le nom du lieu : ce n'est pas la destination */
  cvFiche(ABRIS,c.abris);cvFiche(NAVILY,c.navily);cvFiche(GMAPS,c.gmaps);cvListe(MCONS,c.mcons.map(m=>[m.n,m.la,m.lo,m.u]));
  cvListe(CHECKS,c.checks.map(x=>[x.e,x.t,x.x,x.s].concat(x.p?[x.p]:[])));cvListe(SAC_GROUPES,c.sacg);cvListe(SAC,c.sac);cvListe(URG_GROUPES,c.urgg);cvListe(URG,c.urg);
  cvFiche(BUDGET,{...c.budget,lignes:c.budget.lignes.map(r=>[r.n,r.v])});cvListe(EAU,c.eau.map(r=>r.x?[r.j,r.f,r.x]:[r.j,r.f]));
  CV.c=c0;cnvPhotos(c)}

/* ---------- refaire l'écran ---------- tout ce qui a été calculé au chargement ; les cartes et la barre des jours
   viennent ensuite, par start(). La légende garde ses lignes (des filtres y sont accrochés) : la ligne de la base
   est réécrite par applyProg (legBase), l'option longue ici. */
function cvRefait(){const c=CV.c;
  if(VIS){if(PUBV){PROG=cleanProg(PUBV.prog);DAYO=cleanDays(PUBV.days);setIdeas(cleanIdeas(PUBV.ideas).map(visIdee))}}
  else{if(Array.isArray(SNAP.prog))PROG=cleanProg(toMap(SNAP.prog));if(Array.isArray(SNAP.days))DAYO=cleanDays(toMap(SNAP.days))}
  cvPhotosAttente();applyProg();drawRoutes();
  const L=[...$("legend").children].map(d=>d.querySelector("span")).filter(Boolean),pose=(re,t)=>{const s=L.find(x=>re.test(x.cv0||x.textContent));if(s){s.cv0=s.cv0||s.textContent;s.textContent=t}};
  /* ligne absente : le voyage converti n'était pas encore là quand la légende a été dessinée */
  if(VOYAGE.longue){if(!L.some(x=>/^Option longue/.test(x.cv0||x.textContent))){$("legend").insertAdjacentHTML("beforeend",legLongue());const s=$("legend").lastElementChild.querySelector("span");s.cv0="Option longue";L.push(s)}pose(/^Option longue/,VOYAGE.longue.legende)}
  const A=cvAcc();[[A.k,c.accueil.accroche],[A.h,c.accueil.titre],[A.p,c.accueil.texte]].forEach(([e,t])=>{const h=cvTexte(t);if(e.innerHTML!==h)e.innerHTML=h});
  for(const p in c.pages)cvPageFait(p,c.pages[p]);
  renderNights();
  $("water").innerHTML=EAU.map(w=>'<i class="'+(w[1]==="f"?"f":"")+'" title="'+esc(w[2]||"")+'"><em>'+esc(w[0])+(w[2]?" 💧":"")+"</em></i>").join("");
  const boat=(BUDGET.paye+BUDGET.pack)/BUDGET.parts,fl=BUDGET.vol,tot=boat+fl;$("perPers").textContent="≈ "+Math.round(tot)+" €";
  $("bars").innerHTML=[["Bateau (part de "+BUDGET.parts+")",boat,"#14a8bd"],["Avion aller-retour",fl,"#ff6a3d"]].map(b=>'<div class="bar"><span>'+esc(b[0])+"</span><b>"+Math.round(b[1])+' €</b><div><span style="width:'+(b[1]/(tot||1)*100).toFixed(1)+"%;background:"+b[2]+'"></span></div></div>').join("");
  $("btab").innerHTML=[...BUDGET.lignes,["Soit par personne (÷ "+BUDGET.parts+")",Math.round(boat)+" €"]].map((r,i,a)=>"<tr"+(i===a.length-1?' class="t"':"")+"><td>"+esc(r[0])+"</td><td>"+esc(r[1])+"</td></tr>").join("");
  renderFigures();renderCount();
  const der=$("creds").lastElementChild.outerHTML;$("creds").innerHTML=Object.keys(PH).filter(k=>k!=="fond").map(k=>"<li>"+esc(PH[k].c)+' — <a href="'+esc(PH[k].u)+'" target="_blank" rel="noopener">'+esc(PH[k].a)+"</a></li>").join("")+der;
  cvSlides();renderSac();renderUrg();cnvPropres();applyBoatName()}
function cvSlides(){si=0;$("slides").innerHTML=SLIDES.map((k,i)=>'<div class="sl'+(i?"":" on")+'"><img src="'+img(k)+'" alt="'+esc(PH[k].c)+'"'+(i?' loading="lazy"':"")+"></div>").join("");
  $("dots").innerHTML=SLIDES.map((_,i)=>"<i"+(i?"":' class="on"')+"></i>").join("");setCred()}
/* une page déjà comme il faut n'est pas touchée ; les éléments fixes (carte du vol, photos du bateau, boutons) sont
   déplacés, jamais refaits : d'autres fichiers y ont branché leurs gestes */
function cvPageFait(p,B){const j=cvJ(B);if(CV.pages[p]===j)return;const pane=cvPane(p),N={};cvPagesFixes()[p].forEach(w=>{N[w]=cvTop(pane,w)});
  const d=document.createElement("div");d.innerHTML=cvHtml(B);d.querySelectorAll("[data-cvw]").forEach(x=>x.replaceWith(N[x.dataset.cvw]));pane.replaceChildren(...d.childNodes);CV.pages[p]=j}

/* ---------- copie du téléphone ----------
   Deux copies : la dernière reçue et la précédente. Avant d'afficher une copie on note qu'on l'essaie ; si l'appli n'a
   pas fini de s'ouvrir, elle est écartée et l'on reprend la précédente, sinon le contenu du code. Un visiteur a sa
   propre clé : il ne lit jamais la copie de l'équipage. L'aperçu ne garde rien au-delà de la fenêtre. */
const CVMEM=APERCU?SS:LS,/* converti (4.0), le principal a sa copie à part : celle d'avant reste telle quelle pour une version d'avant */
  CVK=VIS?"ion27:cvp:"+VK:CO&&CO.principal?coCopie2(CO.k):"ion27:cv:"+(TK?tripPath(TK,!!window.RECETTE):"");
const cvGet=s=>CVMEM.get(CVK+(s||"")),cvSet=(s,v)=>{CVMEM.set(CVK+s,v);return CVMEM.get(CVK+s)===v};
function cvLu(s){try{const t=cvGet(s);return t?JSON.parse(t):null}catch(_){return null}}
function cvOublie(){["",":av",":es",":ko"].forEach(s=>CVMEM.set(CVK+s,null))}
/* rend vrai si la copie est bien rangée : relue après écriture, un téléphone plein ne le dit pas autrement */
function cvGarde(d){const t=JSON.stringify({format:d.format,voy:d.voy,rev:d.rev,c:d.c}),av=cvGet("");if(av===t)return true;
  if(av&&CV.etat==="base"&&!cvSet(":av",av))CVMEM.set(CVK+":av",null);
  if(cvSet("",t))return true;CVMEM.set(CVK+":av",null);if(cvSet("",t))return true;if(av)cvSet("",av);return false}

/* ---------- démarrage ---------- */
let CVCTX=null,CVCTX0=null,CV0=null,COSL=[]; /* les photos d'accueil livrées avec l'appli (#549) */
/* ce qu'on attend d'un contenu : celui du code pour l'Ionienne ; pour un second voyage (ticket 441), voir cvCtxLibre */
function cvPour(d){if(CO)CVCTX=cvCtxLibre(d,CO.f&&CO.f.voy);else CVCTX=d&&d.format===2?cvCtxLibre(d,CVCTX0.id):CVCTX0;return CVCTX}
function cvDemarre(){
  /* second voyage : le contenu de départ, jamais les textes de la page, qui sont ceux de l'Ionienne */
  if(CO){if(!CO.principal)COSL=SLIDES.map(k=>[k,PH[k]]);CV0=cvDepart(CO.f||coAttente());cvPour({voy:CO.f&&CO.f.voy,c:CV0});cvMettre(CV0);cvRefait()}
  else{CV0=cvPrendre();CV.c=CV0;for(const p in CV0.pages)CV.pages[p]=cvJ(CV0.pages[p]);
  CVCTX=CVCTX0={id:"ionienne",jours:CV0.voyage.jours.map(j=>j.id),lieux:CV0.stops.concat(CV0.pois).map(o=>o.id),sorties:CV0.pois.map(o=>o.id),traces:Object.keys(ROUTES).filter(k=>!k.includes("~")),photos:Object.keys(PHOTOS)}}
  /* lien visiteur coupé : la copie gardée est partie, le contenu part avec */
  if(VIS&&!APERCU&&!LS.get("ion27:pub:"+VK))cvOublie();
  for(const s of["",":av"]){const d=cvLu(s),r=d&&cvLire(d,cvPour(d));if(!d)continue;if(r.erreur||cvGet(":ko")===r.rev){CV.ko=true;continue}
    const[er,n]=String(cvGet(":es")||"").split(":");if(er===r.rev&&+n>=3){cvSet(":ko",r.rev);CV.ko=true;continue}
    cvSet(":es",r.rev+":"+(er===r.rev?+n+1:1));
    try{cvMettre(r.c);cvRefait();CV.etat="base";CV.rev=r.rev;break}
    catch(e){console.warn("v3 contenu",e);cvSet(":ko",r.rev);CV.ko=true;cvMettre(CV0);cvRefait()}}
  if(CV.etat==="base")setTimeout(cvVerifie,900);else if(CO&&CO.principal)cnvQuitte()} /* aucune copie lisible : jamais une page vide, on rouvre comme avant la conversion */
/* l'accueil et les cartes sont là : la copie est bonne. Sinon elle est écartée et l'on repart, une seule fois. */
function cvVerifie(){if(document.querySelector("#cards .card")){CVMEM.set(CVK+":es",null);return}
  cvSet(":ko",CV.rev);if(!SS.get("ion27:cvrep")){SS.set("ion27:cvrep","1");if(SS.get("ion27:cvrep"))location.reload()}}

/* ---------- nouveautés ---------- un nouveau contenu ne s'affiche que par une ouverture : tout est alors redessiné
   (légende, bouton d'accueil, carte). On ne recharge seul que sur l'accueil, sans rien d'ouvert ni de saisi. */
function cvOccupe(){return S.editing||CNP==="wait"||!!CNPUB||!!CNSERIE||!!S.placing||typing()||lienColle()||!!document.querySelector(".panel.on:not(#rubP),.dlg.on,#vyP.on,#feuille")||!!VZ||!!CNV||
  !!(document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))}
/* une fois par version et par fenêtre : si cette note ne peut pas s'écrire, on ne recharge pas (sinon, en boucle) */
function cvRecharge(){const r=CV.attend;if(!r||SS.get("ion27:cvr")===r)return false;SS.set("ion27:cvr",r);if(SS.get("ion27:cvr")!==r)return false;location.reload();return true}
function cvNouveau(rev){CV.attend=rev;if(document.visibilityState==="visible"&&!$("splash").classList.contains("off")&&!cvOccupe()&&cvRecharge())return;cvPuce()}
function cvPuce(){let b=$("cvN");if(!CV.attend){if(b)b.remove();return}if(b)return;b=document.createElement("button");b.id="cvN";b.type="button";b.innerHTML="Le voyage a changé · <b>Afficher</b>";
  b.onclick=()=>{if((cvOccupe()&&(typing()||lienColle()||CNPUB||CNSERIE))&&!confirm("Afficher la nouvelle version ? Ce que tu es en train de saisir peut être perdu."))return;SS.set("ion27:cvr",CV.attend);location.reload()};document.body.appendChild(b)}
document.addEventListener("visibilitychange",()=>{if(!CVOK)return;if(document.visibilityState!=="visible"){CV.cache=now();return}
  if(CV.attend&&CV.cache&&now()-CV.cache>3e5&&!cvOccupe())cvRecharge()});
/* d'où vient ce qu'on lit, quand ce n'est pas la dernière version : une ligne en bas de l'accueil */
function cvLigne(){let e=$("cvS");const t=CV.plein?"Mémoire du téléphone pleine : le voyage affiché n'est pas le plus récent.":CV.illisible||CV.ko?(CV.etat==="base"?"La dernière version du voyage est illisible ici : la précédente est affichée.":(CO?"La dernière version du voyage est illisible ici.":"Copie de secours : la dernière version du voyage est illisible ici.")):
    CV.secours?(CO?"Le programme n'est pas encore arrivé sur ce téléphone.":"Copie de secours : le voyage livré avec l'appli, en attendant le réseau."):"";
  if(!t){if(e)e.remove();return}if(!e){e=document.createElement("p");e.id="cvS";e.setAttribute("role","status");document.querySelector("#splash .spft").before(e)}e.textContent=t}
/* le contenu à l'écran, passé par le même filtre que celui de la base */
function cvNetC(){if(CV.net&&CV.net[0]===CV.c)return CV.net[1];const r=cvLire({format:CV.c.traces?2:1,voy:CVCTX.id,rev:"ecran0",c:CV.c},CVCTX);CV.net=[CV.c,r.c||null];return CV.net[1]}
/* l'appli quittée tout de suite après l'ouverture n'est pas une panne : les cartes étaient là */
addEventListener("pagehide",()=>{if(CVOK&&CV.etat==="base"&&document.querySelector("#cards .card"))CVMEM.set(CVK+":es",null)});
/* document vérifié, ou null : le voyage n'a pas (ou plus) de contenu en base */
function cvRecoit(d){if(!CV.vu&&!VIS)schedPub(); /* une publication a pu être refusée en attendant cette réponse, quelle qu'elle soit */
  CV.vu=true;CV.secours=false;CV.neuve=!!d&&d.format>cvMax().lu;CV.deux=!!d&&d.format===2;
  /* converti ou remis comme avant depuis un autre appareil (4.0) : ce téléphone change de chemin */
  if(CO&&CO.principal&&(!d||d.format===1)){CVMEM.set(CVK+":non",null);CV.doc=null;CV.illisible="";cnvQuitte(d&&d.rev||"aucun");return}
  /* conversion annulée avant que ce téléphone se soit rouvert : la copie convertie ne servira pas */
  if(!CO&&!VIS&&(!d||d.format===1))cnvOublie(TK);
  /* second voyage sans contenu : pas encore créé jusqu'au bout, ou lien faux. Rien à montrer à la place, on garde ce qu'on a. */
  if(!d&&CO){coEcran();cvLigne();return}
  if(!d){CV.doc=null;CV.illisible="";CVMEM.set(CVK+":non","1");if(CV.etat==="base"||cvGet("")){cvOublie();if(CV.etat==="base")cvNouveau("aucun")}cvLigne();return}
  CVMEM.set(CVK+":non",null);const r=cvLire(d,cvPour(d));if(r.erreur){CV.illisible=r.erreur;console.warn("v3 contenu illisible",r.erreur);if(CO)coEcran();cvLigne();return}
  CV.illisible="";CV.doc=Object.assign({},d,{c:r.c});
  /* second voyage : son résumé (nom, dates, base) sert dès le début du chargement ; neuf ou changé, on repart avec lui */
  if(CO&&!CO.ap&&coRecu(r.c,d.voy))return;
  /* la vue des proches suit le contenu : publiée avant qu'il arrive, elle partirait sans lui */
  if(!VIS&&CV.pub!==r.rev){CV.pub=r.rev;schedPub()}
  if(!CO&&!VIS&&d.format===2){cnvBascule(CV.doc);cvLigne();return}
  /* même contenu que celui à l'écran (juste après la copie, ou un changement annulé) : rien à montrer */
  const memes=cvJ(r.c)===cvJ(cvNetC());if(memes&&r.rev!==CV.rev&&cvGarde(CV.doc)){CV.rev=r.rev;CV.etat="base";CV.plein=false}
  if(r.rev===CV.rev){CV.attend="";CV.ko=false;cvPuce()}
  else if(cvGet(":ko")===r.rev)CV.ko=true;
  else if(cvGarde(CV.doc)){CV.plein=false;if(CV.attend!==r.rev)cvNouveau(r.rev)}else CV.plein=true;
  cvLigne()}

/* ---------- base ---------- */
/* deux écoutes : le contenu seul, pour qu'un texte changé n'attende pas les photos sur un réseau faible ; puis tout le dossier */
function cvBranche(){if(!ST){setTimeout(cvBranche,300);return}cvOutils();
  const suis=(lance,recu,d)=>{const rate=e=>{console.warn("v3 contenu",e&&e.code||"erreur");setTimeout(()=>suis(lance,recu,Math.min(60000,d*2)),d)};try{lance((x,m)=>{d=2000;recu(x,m)},rate)}catch(e){rate(e)}},maj=()=>{if(CT==="skipper")schedCrew()};
  /* seule la réponse du serveur compte : la copie de Firebase peut être vide ou vieille */
  suis((f,e)=>ST.suisContenu(f,e),(d,m)=>{if(!m.cache&&!m.pending)cvRecoit(d);maj()},2000);
  suis((f,e)=>ST.sub("voyage",f,e),l=>{CV.docs=l;cvPhotosRecues(l);CV.gestes=cvGestes(l);baDessine();maj()},2000)}
/* ce que le mode démo n'a pas : relire puis remplacer en une fois, et plusieurs écritures en un envoi (v3/fb/entree.js) */
function cvOutils(){if(ST.contenu||ST.mode!=="local")return;const refuse=()=>LS.get("ion27:deny")==="1";
  /* les photos d'un voyage converti ne tiendraient pas dans la petite mémoire où ce mode range sa base */
  const boite=()=>caches.open("photos-essai"),ou=id=>"photos-essai/"+encodeURIComponent(TK)+"/"+id;
  ST.photo=async id=>{const r=await(await boite()).match(ou(id));return r?{img:await r.text(),at:1}:null};
  ST.photoPose=async(id,img)=>{if(refuse())throw{code:"permission-denied"};if(LS.get("ion27:deny")==="photo")throw{code:"unavailable"};await(await boite()).put(ou(id),new Response(img));return true};
  ST.contenu=async(make,o)=>{if(!navigator.onLine)throw{code:"unavailable"};if(refuse())throw{code:"permission-denied"};
    const db=JSON.parse(LS.get("ion27db:"+TK)||"{}"),V=db.voyage||{},r=make(V.contenu||null,V.avant||null);if(o&&o.avant){if(r.ote)ST.del("voyage","contenu");if(r.avant)ST.set("voyage","avant",r.avant);else if(r.avant===null)ST.del("voyage","avant")}if(r.doc){const e=fsProblem(r.doc);if(e)throw new Error(e);if(JSON.stringify(r.doc).length>1048576)throw{code:"invalid-argument"};ST.set("voyage","contenu",r.doc)}return r};
  ST.suisContenu=f=>ST.sub("voyage",(l,m)=>{const d=l.find(x=>x.id==="contenu");f(d||null,m)});
  ST.lot=L=>L.forEach(([c,id,v,m])=>v?ST.set(c,id,v,m):ST.del(c,id))}

/* ---------- visiteur ---------- la vitrine porte le contenu, sans budget ni passages cachés (cvVisiteur) */
const cvPubData=pubData,cvPubNow=pubNow;
// eslint-disable-next-line no-func-assign
pubNow=async function(){return cvPubGarde()||cvPubNow()};
/* pourquoi ne rien publier maintenant ("" : on peut) ; vaut pour la vitrine et pour le lien des proches */
function cvPubGarde(){return CVOK&&!VIS&&!CV.hors&&(!CV.vu||CO&&(!CO.f||!CV.doc))?PUB_ATTENTE:CVOK&&!VIS&&CV.illisible?"Le voyage en base est illisible par cette version : la vue des proches reste comme elle est":""}
// eslint-disable-next-line no-func-assign
pubData=function(){const d=cvPubData();if(!CVOK||VIS||!CV.doc)return d;const v=cvVisiteur(CV.doc.c,CV.doc.rev,CVCTX);if(!v)return d;
  /* une vitrine de plus d'un mégaoctet serait refusée en entier : le programme passe d'abord */
  const t=Object.assign({},d,{voyage:v});CV.gros=new Blob([JSON.stringify(t)]).size>950000;return CV.gros?d:t};
let CVPUB=null;
function cvPub(){if(!VIS||PUBV===CVPUB)return;const avant=CVPUB;CVPUB=PUBV;
  if(!PUBV){if(CO){if(avant)coCoupe();return}if(avant||CV.etat==="base"){cvOublie();if(CV.etat==="base")cvNouveau("aucun")}return}
  /* pas de contenu dans la vitrine (publiée par un appareil sans la 3.0) : on garde le dernier reçu */
  if(PUBV.voyage)cvRecoit(PUBV.voyage);else{CV.vu=true;CV.secours=false;cvLigne()}}
const cvRefreshProg=refreshProg;
// eslint-disable-next-line no-func-assign
refreshProg=function(){cvRefreshProg();if(CVOK)cvPub()};

/* ---------- photos des lieux ---------- comme celles du bateau : « ph-<lieu> » dans le dossier voyage. Le programme
   (prog) n'en sait rien : une version sans la 3.0 montre la photo d'origine. Les entrées ajoutées à PH et PHOTOS ne
   s'énumèrent pas : ni les crédits ni la liste de l'éditeur ne les voient. */
const cvPhCle=id=>"l_"+id,cvCache=(o,k,v)=>Object.defineProperty(o,k,{value:v,enumerable:false,configurable:true,writable:true});
function cvPhotoOrig(id){const o=STOPS0.concat(POIS0).find(x=>x.id===id);return o&&o.ph||VOYAGE.photos.semaine}
function cvPhotoPose(id){const p=CV.photos[id],k=cvPhCle(id),o=cvPhotoOrig(id);cvCache(PHOTOS,k,p?p.img:PHOTOS[o]);cvCache(PH,k,p?{a:"l'équipage",u:"",c:p.mot}:PH[o])}
/* une photo d'accueil prise au téléphone arrive après l'ouverture : celle d'origine en attendant */
function cvPhotosAttente(){SLIDES.filter(k=>k.startsWith("l_")).forEach(k=>cvPhotoPose(k.slice(2)))}
function cvPhotosRecues(l){const P=cvPhotos(l);if(cvJ(P)===cvJ(CV.photos))return;const ids=[...new Set(Object.keys(P).concat(Object.keys(CV.photos)))];CV.photos=P;ids.forEach(cvPhotoPose);
  if(SLIDES.some(k=>k.startsWith("l_")&&ids.includes(k.slice(2))))cvSlides();schedRefresh()}
/* la photo de la fiche, sans celle du téléphone : enregistrer une fiche recopie toujours la photo d'origine dans prog,
   on compare donc la photo vue, pas le champ */
const cvProgPh=id=>(PROG[id]||{}).ph||(STOPS0.concat(POIS0).find(x=>x.id===id)||{}).ph||"";
const cvApplyProg=applyProg;
// eslint-disable-next-line no-func-assign
applyProg=function(){cvApplyProg();if(CVOK&&!VIS)Object.keys(CV.photos).forEach(id=>{if(BY[id]&&cvProgPh(id)===CV.photos[id].o)BY[id].ph=cvPhCle(id)})};
Object.assign(applyProg,cvApplyProg); /* ce que la fonction garde sur elle-même (option longue d'origine, trajets déjà calculés) */
const cvOpenSheet=openSheet;
// eslint-disable-next-line no-func-assign
openSheet=function(id,...a){const r=cvOpenSheet(id,...a),f=CVOK&&CV.photos[id]&&!S.editing&&$("shB").querySelector("figure.hero2 figcaption");if(f&&BY[id]&&BY[id].ph===cvPhCle(id))f.textContent=(CV.photos[id].mot?CV.photos[id].mot+" · ":"")+"photo de l'équipage";return r};

/* ---------- gestes à défaire ---------- un toucher sur « Enregistrer » écrit souvent plusieurs fiches : tout part en un
   seul envoi, avec de quoi le défaire (fiches d'avant et d'après). Rien d'autre ne change dans l'écriture. */
let CVG=null;
const cvBrut=(c,id)=>{const d=(c==="voyage"?CV.docs:SNAP[c]||[]).find(x=>x.id===id);if(!d)return null;const r=Object.assign({},d);delete r.id;return r};
function cvNomGeste(c,id,patch){return c==="voyage"?((BY[id.slice(3)]||{}).name||id.slice(3))+" : photo":c==="days"?"Journée du "+(DAY[id]?DAY[id].D.toLowerCase():id):(patch.name||(BY[id]||{}).name||(cvBrut(c,id)||{}).name||"Une fiche")}
function cvEcrit(c,id,v,merge){if(!CVG){CVG={L:[],e:{},nom:""};queueMicrotask(cvEnvoie)}
  const k=c+"/"+id,av=cvBrut(c,id),x=CVG.e[k]||(CVG.e[k]={c,id,av:av?cvJ(av):"",cur:av});if(!CVG.nom||c==="prog"&&CVG.nomC==="days"){CVG.nom=cvNomGeste(c,id,v);CVG.nomC=c}
  x.cur=merge?mergeDeep(x.cur,v):v;CVG.L.push([c,id,v,merge])}
function cvEnvoie(){const G=CVG;CVG=null;const e=Object.values(G.e).filter(x=>cvSansDate(x.av?JSON.parse(x.av):{})!==cvSansDate(x.cur)).map(x=>({c:x.c,id:x.id,av:x.av,ap:cvJ(x.cur)}));
  if(e.some(x=>x.c==="voyage")&&e.some(x=>x.c!=="voyage"))G.nom=G.nom.replace(/ : photo$/,"")+" : fiche et photo";
  if(e.length)G.L.push(...cvNoteGeste(G.nom,e));ST.lot(G.L)}
function cvNoteGeste(nom,e,sauf){const t=now(),G=CV.gestes.filter(g=>g.id!==sauf);return[["voyage","g-"+t.toString(36)+"-"+rid(6),{at:t,nom,e}]].concat(G.slice(cvMax().gestes-1).map(g=>["voyage",g.id,null]),sauf?[["voyage",sauf,null]]:[],
    cvImagesPerdues(CV.docs,G.slice(0,cvMax().gestes-1).concat({e})).map(id=>["voyage",id,null]))}
const cvProgSet=progSet,cvProgRetour=progRetour,cvActif=()=>CVOK&&ISSK&&ST&&!!ST.lot;
// eslint-disable-next-line no-func-assign
progSet=function(c,id,patch){if(!cvActif()){cvProgSet(c,id,patch);return}
  if(c==="prog"&&patch.ph!==undefined)patch=cvPhotoChoisie(id,patch);
  if(majUtile(progAffiche(c,id),patch)){const t=now();patch={...patch,maj:t};majNoter([c+":"+id+":"+t])}
  cvEcrit(c,id,patch,true)};
// eslint-disable-next-line no-func-assign
progRetour=function(id,doc){if(!cvActif()){cvProgRetour(id,doc);return}const t=now();majNoter(["days:"+id+":"+t]);cvEcrit("days",id,{...doc,maj:t},false)};
/* la photo du téléphone ne passe jamais dans prog ; choisir une autre photo dans la fiche l'enlève. Elle fait partie du
   geste : « Annuler » rend la précédente. */
function cvPhotoChoisie(id,patch){const p=CV.pre,k=cvPhCle(id),{ph,...r}=patch;
  if(ph===k){if(p&&p.id===id){const a=CV.photos[id],neuve=!a||a.img!==p.img,im=neuve?"im-"+rid(12):a.im;cvEcrit("voyage","ph-"+id,{im,mot:p.mot||"",o:cvProgPh(id),maj:now()},false);
      if(neuve)CVG.L.push(["voyage",im,{img:p.img,at:now()}]);CV.pre=null}return r}
  if(CV.photos[id])cvPhotoRetire(id);return patch}
function cvPhotoRetire(id){cvEcrit("voyage","ph-"+id,{im:"",mot:"",o:"",maj:now()},false)}
function cvDefaire(id){const g=CV.gestes.find(x=>x.id===id);if(!g||!cvActif()||progLock())return;
  /* la fiche entière est remplacée : sans réseau, on effacerait sans le voir un changement fait ailleurs */
  if(!navigator.onLine||!FRESH.prog||!FRESH.days){toast("Il faut du réseau pour annuler",5000);return}
  const r=cvDefait(g,cvBrut,STOPS0.concat(POIS0).map(o=>o.id),now());
  if(r.dit){toast("Pas annulé : "+r.dit,7000);return}
  /* défaire un « On reste » depuis l'historique : même contrôle que « Revenir comme avant » (#696) */
  for(const x of g.e){const r0=x.c==="days"&&resteActif(cleanDays({a:JSON.parse(x.ap)}).a);if(r0&&resteEmpeche(x.id,r0)){toast("Pas annulé : "+RESTE_NON[resteEmpeche(x.id,r0)],7000);return}}
  if(r.e.some(([c,,v])=>c==="voyage"&&v.im&&!CV.docs.some(d=>d.id===v.im))){toast("Pas annulé : cette photo n'est plus gardée",7000);return}
  majNoter(r.e.filter(x=>x[0]!=="voyage").map(([c,i,v])=>c+":"+i+":"+v.maj));
  const inv=r.e.map(([c,i,v],n)=>({c,id:i,av:g.e[n].ap,ap:cvJ(v)})),nom=/^Annulé : /.test(g.nom)?g.nom.slice(9):"Annulé : "+g.nom;
  ST.lot(r.e.map(([c,i,v])=>[c,i,v,false]).concat(cvNoteGeste(nom,inv,g.id)));toast(/^Annulé : /.test(nom)?"Annulé : l'équipage voit la version d'avant":"Remis : l'annulation est annulée",4000)}

/* Une page du code que cvPrendre ne sait pas lire ne doit jamais empêcher l'appli de s'ouvrir : elle marche alors sans
   la base, avec son propre contenu. */
if(CVOK)try{cvDemarre()}catch(e){console.warn("v3 contenu",e);CV.hors=true;
  /* converti (4.0) : cette copie est écartée et l'on rouvre comme avant la conversion */
  if(CO&&CO.principal){const d=cvLu("");if(d)cvSet(":ko",d.rev);cnvQuitte()}}
if(CVOK&&!CV.hors){
  if(VIS){if(PUBV)setTimeout(cvPub)}else cvBranche();
  /* la base se tait et rien n'a jamais été reçu ici : dire que c'est la copie du code */
  setTimeout(()=>{if(!CV.vu&&CV.etat==="code"&&CVMEM.get(CVK+":non")!=="1"){CV.secours=true;cvLigne();if(!CO&&$("splash").classList.contains("off"))toast("Copie de secours : le voyage livré avec l'appli, en attendant le réseau",5000)}},navigator.onLine?12000:1500);cvLigne()}
