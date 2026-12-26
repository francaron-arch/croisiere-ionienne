//~ Nom du bateau, abri de la nuit, carnet de bord et sa météo.
/* ---------- nom du bateau ----------
   Il suit la fiche du skipper partout où l'appli l'affiche. Gardé sur le téléphone pour l'accueil
   avant la synchro et hors ligne. Les visiteurs ne voient pas la fiche : nom par défaut. */
const BOATKEY="ion27:boatname:"+TK;
function applyBoatName(recu){const def=boatValues({},BOAT_CHAMPS).nom;
  if(recu&&!VIS&&TK)LS.set(BOATKEY,DATA.boat.nom||"");
  const n=(!VIS&&TK&&(DATA.boat.nom||LS.get(BOATKEY)))||def;
  document.querySelectorAll("[data-boat]").forEach(e=>{e.textContent=n})}
applyBoatName();

/* ---------- abri de la nuit ----------
   Sur les mouillages dont une source donne le secteur exposé. La prévision n'arrive qu'à une
   semaine : avant, on rappelle seulement d'où vient le danger. Ne remplace pas le skipper. */
/*@inclure donnees/abris.js*/
const nightDate=d=>VOYAGE.annee+"-"+String(VOYAGE.mois+1).padStart(2,"0")+"-"+DAYNUM[d];
/* la nuit où l'on dort ici d'après le programme (option longue comprise), finie à 8 h le lendemain, heure grecque */
const sleepHere=o=>sleepDay(DAYS.map(eff),o.id,d=>Date.parse(nightDate(d)+"T08:00:00+03:00")+864e5<Date.now());
/* La nuit est nommée partout où l'on dort au mouillage, même sans source sur l'exposition (#175). */
function shelterBlock(o){const x=ABRIS[o.id],nuit=o.type==="nuit"||x?sleepHere(o):null;if(!nuit&&!DAYNUM[o.day]||!x&&o.type!=="nuit")return"";
  if(x&&nuit)setTimeout(()=>shelterCheck(o,nuit),0);
  return'<div class="note" id="shelB"><b>Abri de la nuit</b><br>'+(x?'Exposé au vent '+esc(x.vent)+' (source : '+esc(x.source)+').':'Exposition au vent non renseignée pour ce mouillage : à voir avec le skipper.')+
    '<div id="shelR"><span class="hint2">'+(nuit?'Nuit du '+esc(DAY[nuit].D.toLowerCase())+'.':'Aucune nuit prévue ici dans le programme.')+'</span></div></div>'}
/* Une alerte de vent reste affichée même ancienne, avec son âge ; le « tout va bien » demande une
   prévision de moins de 24 h couvrant toute la nuit (choix de François, #138). */
function shelterCheck(o,nuit){const date=nightDate(nuit),D=DAY[nuit].D.toLowerCase(),away=(Date.parse(date+"T18:00:00")-Date.now())/864e5;
  const out=t=>{const r=$("shelR");if(r&&S.sheetId===o.id)r.innerHTML=t};
  if(away< -1){out('<span class="hint2">La nuit du '+esc(D)+' est passée.</span>');return}
  if(away>7){out('<span class="hint2">La prévision pour la nuit du '+esc(D)+' arrive une semaine avant.</span>');return}
  const ici=new Date().toLocaleString("sv-SE",{timeZone:"Europe/Athens"}).slice(0,13).replace(" ","T");
  const show=res=>{const n=nightRisk(res.a.hourly,date,[ABRIS[o.id].de,ABRIS[o.id].a],ici),age=metAge(res.t,Date.now()),quand='<span class="hint2">Nuit du '+esc(D)+'. Prévision '+esc(age.text)+'.</span>';
    if(n.passed){out('<span class="hint2">La nuit du '+esc(D)+' est passée.</span>');return}
    out((n.worst?'<p class="shw">⚠️ Vent exposé prévu cette nuit : '+n.worst.kn+' nœuds, rafales '+n.worst.gust+' vers '+n.worst.hour+' h. Voir un repli avec le skipper.</p>':
      !n.covered?'<span class="hint2">Pas encore de prévision pour cette nuit.</span><br>':
      age.old||!n.complete?'<p class="shw">Prévision '+(age.old?"trop ancienne":"incomplète")+' pour juger cette nuit. À revérifier avec du réseau.</p>':
      '<p class="shok">Pas de vent prévu du côté exposé cette nuit. À revérifier le soir.</p>')+quand)};
  const c=metStored(o);if(c)show(c);
  getMet(o).then(show).catch(()=>{if(!c)out('<span class="hint2">Prévision indisponible : il faut du réseau.</span>')})}

/* ---------- carnet de bord ----------
   L'équipage propose une photo et un mot ; le skipper publie (ou écrit directement). Le
   brouillon est gardé à part : un rafraîchissement de la page ne doit pas perdre les photos. */
/* imgs : les photos à envoyer ({id,img}) ; img : la seule photo d'un souvenir qu'on modifie.
   CNW : formulaire déplié ; CNP : "wait" ou "err" pour les photos choisies. */
let CNE={day:"",text:"",img:"",imgs:[]},CNW=false,CNP="";
/* Ajout à montrer : l'écran y est amené dès qu'il est dessiné (avec Firebase, il n'arrive pas
   forcément au rafraîchissement qui suit l'envoi). */
let CNF=null,CNS=0,CNH=null; /* CNH : souvenir encadré quelques secondes, à chaque redessin */
function cnFocus(){if(!$("carnetP").classList.contains("on"))return;const at=id=>id&&$("cnB").querySelector('[data-cnid="'+id+'"]'),h=at(CNH);if(h)h.classList.add("cnew");
  const el=at(CNF);if(!el)return;CNH=CNF;CNF=null;el.classList.add("cnew");el.scrollIntoView({block:"center"});setTimeout(()=>{CNH=null;const x=$("cnB").querySelector(".cnew");if(x)x.classList.remove("cnew")},4000)}
/* branché ici, après les variables du carnet : un rendu plus tôt au démarrage ne les lit pas */
APRES_CREW.push(()=>{renderCarnet();cnFocus();if(CNV)cnView()});
/* Carnet de bord (dans Infos › À bord depuis la 1.24). Redessiné avec l'espace équipage, à chaque
   donnée reçue ; le champ en cours de saisie retrouve le curseur. */
function renderCarnet(){const P=$("cnB");if(!P)return;
  /* la feuille d'ajout et la vue du carnet sont des couches de « retour » : l'historique suit le dessin */
  queueMicrotask(syncHist);
  const ae=document.activeElement,keep=ae&&ae.name&&P.contains(ae)?ae.name:null,at=keep&&ae.selectionStart;
  const vu=$("carnetP").classList.contains("on")&&$("infoP").classList.contains("on");
  if(!vu){cnPastille();return}
  let h;
  if(!TK)h='<h2>Carnet de bord</h2><p>Le carnet est celui de l\'équipage : ouvre le lien d\'invitation envoyé par le skipper.</p>';
  else if(!ST)h='<h2>Carnet de bord</h2>'+syncLine();
  else try{h=tCarnet()}catch(err){console.error("carnet",err);signaleErreur(err);h='<h2>Oups, le carnet a planté</h2><button class="btn" data-dbg>🐞 Ouvrir le journal</button>'}
  /* une saisie météo entamée garde son formulaire : un champ redessiné perdrait un « - » seul (#321) */
  const meteo=P.querySelector('form[data-f="wx"]');
  /* le sélecteur de photos ouvert est rattaché à ce champ : redessiné, son choix serait perdu (#97) */
  const file=P.querySelector('form[data-f="carnet"] input[type=file]');
  P.innerHTML=h;
  if(FRESH.carnet)for(const d in WXS)if(wxPrise(WXS[d]))delete WXS[d]; /* la base l'a prise */
  wxRestore(P,meteo);wxAuto();
  const neuf=file&&P.querySelector('form[data-f="carnet"] input[type=file]');if(neuf&&neuf.multiple===file.multiple)neuf.replaceWith(file);
  if(keep){const el=P.querySelector('form [name="'+keep+'"]');if(el){el.focus({preventScroll:true});if(at!=null)try{el.setSelectionRange(at,at)}catch(_){}}}
  cnPastille()}
/* propositions à relire : le skipper les voit sur la rubrique et sur « À bord » */
function cnPastille(){const n=ISSK?DATA.carnetp.length:0;
  document.querySelectorAll('#itabs [data-t="carnet"],#itabs [data-ig="abord"]').forEach(b=>{let c=b.querySelector(".cnt");if(!n){if(c)c.remove();return}if(!c){c=document.createElement("span");c.className="cnt";b.appendChild(c)}c.textContent=n})}
APRES_INFOS.push(()=>{if($("carnetP").classList.contains("on"))renderCarnet()});
APRES_ONGLET.push(t=>{queueMicrotask(syncHist);if(t==="carnet"){WXVU.clear();renderCarnet();cnFocus()}});
const dayName=id=>DAY[id]?DAY[id].D:id;
/* ---------- météo de la journée (#35) ----------
   Calculée par le téléphone du skipper quand la journée est finie, au mouillage de la nuit prévu au
   programme (l'option longue, affichage de chacun, ne compte pas). Le samedi du retour prend la nuit
   du vendredi. Jamais recalculée ensuite, sauf à la demande. */
let WXE=null,WXB=false; /* WXE : saisie en cours ; WXB : un calcul à la fois */
/* saisies envoyées, pas encore confirmées par la base, par jour ; et les refusées qui attendent que le
   formulaire se libère (#321) */
let WXS={},WXK=[];
const WXR=new Set(); /* « Revenir au calcul » : un à la fois par jour */
const WXVU=new Set(); /* jours déjà essayés depuis l'ouverture du carnet : pas de boucle sur un échec */
const wxSpot=day=>{const id=wxNuit(DAY,day);return BY[id]?id:""};
const wxPassee=day=>wxFinie(wxDate(day,VOYAGE),new Date().toLocaleString("sv-SE",{timeZone:"Europe/Athens"}).slice(0,13).replace(" ","T"));
/* programme à jour : reçu du serveur, sans écriture en attente. Sinon le mouillage serait peut-être l'ancien. */
const wxProg=()=>progReady()&&!!FRESH.prog&&!!FRESH.days;
/* la journée chez Open-Meteo, au mouillage prévu : relevé si elle est passée, prévision sinon */
async function wxDemande(day){const o=BY[wxSpot(day)];if(!o)return null;
  const date=wxDate(day,VOYAGE),a=new AbortController();setTimeout(()=>a.abort(),8000);
  const base=wxArchive(date,Date.now())?"https://archive-api.open-meteo.com/v1/archive":"https://api.open-meteo.com/v1/forecast";
  const r=await fetch(base+"?latitude="+o.la.toFixed(3)+"&longitude="+o.lo.toFixed(3)+"&timezone=Europe%2FAthens&start_date="+date+"&end_date="+date+
    "&hourly=temperature_2m,weather_code,wind_speed_10m,wind_direction_10m&wind_speed_unit=kn",{signal:a.signal});
  if(!r.ok)throw new Error("météo "+r.status);
  const s=wxSummary((await r.json()).hourly,date);
  return s&&{day,at:now(),wx:s,spot:o.id,auto:true}}
async function wxFetch(day){return wxPassee(day)?wxDemande(day):null}
/* Ajout à la main : le formulaire s'ouvre prérempli, pour n'avoir qu'à ajuster. D'abord la journée
   elle-même (prévision gardée sur le téléphone, puis Open-Meteo s'il répond), sinon le jour noté le
   plus proche. Rien n'est enregistré sans « Enregistrer », et ce qui est déjà tapé n'est pas remplacé. */
function wxPropose(day){const o=BY[wxSpot(day)],c=o&&metStored(o),s=c&&wxSummary(c.a.hourly,wxDate(day,VOYAGE)),p=wxProche(DATA.wx,day);
  const e=WXE={day,v:{},avant:DATA.wx[day],base:s||(p?DATA.wx[p]:null),src:s?"D'après la prévision pour ce jour gardée sur ton téléphone, "+metAge(c.t,Date.now()).text+" : à ajuster.":p?"Repris du "+dayName(p).toLowerCase()+" : à ajuster.":""};
  if(!o||!navigator.onLine)return;
  wxDemande(day).then(v=>{const a=document.activeElement; /* un champ en main ne change pas sous le doigt */
    if(!v||WXE!==e||DATA.wx[day]||Object.keys(e.v).length||a&&a.form&&a.form.dataset.f==="wx")return;
    e.base=v.wx;e.src="D'après Open-Meteo pour ce jour : à ajuster.";renderCrew()}).catch(err=>console.warn("météo du carnet",err))}
/* Écriture seule des journées qui ont un souvenir publié. Il faut le rôle confirmé, le programme et le
   carnet à jour : une valeur calculée sur une vieille copie resterait fausse. */
const wxPeut=()=>!!(ISSK&&SKSUR&&!VIS&&ST&&ST.create&&navigator.onLine&&wxProg()&&FRESH.carnet&&$("carnetP").classList.contains("on")&&$("infoP").classList.contains("on"));
async function wxAuto(){if(WXB||!wxPeut())return;
  const day=CDAYS.find(d=>!WXVU.has(d)&&!DATA.wx[d]&&DATA.carnet.some(x=>x.day===d)&&wxPassee(d)&&wxSpot(d));if(!day)return;
  WXB=true;WXVU.add(day);
  let v=null;
  try{v=await wxFetch(day)}catch(e){console.warn("météo du carnet",e)} /* pas de relevé : aucune ligne, sans message */
  /* une écriture refusée, elle, se signale comme les autres */
  if(v&&wxPeut()&&!DATA.wx[day]&&v.spot===wxSpot(day))try{await ST.create("carnet",wxId(day),v)}
    catch(e){console.warn("météo du carnet",e);if(e&&e.code==="permission-denied"&&ST.onError)ST.onError(e)} /* réseau trop lent : on réessaiera, sans message */
  WXB=false;wxAuto()}
/* panneau rouvert ou réseau revenu : les journées restées sans météo sont réessayées */
function wxReprise(){WXVU.clear();
  /* rôle illisible au démarrage (réseau faible) : on le redemande, sinon plus de météo jusqu'à la relance */
  if(!SKSUR&&ISSK&&ST&&navigator.onLine)skInit().then(wxAuto).catch(e=>console.warn("rôle",e));else wxAuto()}
APRES_INFOS.push(wxReprise);addEventListener("online",wxReprise);
function wxLine(day){const w=DATA.wx[day],o=w&&BY[w.spot];
  if(WXE&&WXE.day===day)return wxForm(day);
  let h=w?'<p class="cnwx">'+(o?'à '+esc(o.short)+' · ':'')+wxTexte(w)+' <em>'+(w.auto?"calculée":"notée par le skipper")+'</em></p>':'';
  if(ISSK)h+='<div class="pa cnwxa">'+cnBtn("wxedit",day,w?"Corriger la météo":"Ajouter la météo"," s skm")+(w&&!w.auto&&wxPassee(day)?cnBtn("wxauto",day,"Revenir au calcul"," s skm"):"")+'</div>';
  return h}
const wxTexte=w=>(w.dir===null?'vent ':dirTxt(w.dir)+' ')+w.kn+' nds · '+WMO(w.code)+' '+wxCiel(w.code)+' · '+w.t+'°';
/* le ciel et la direction proposés à la saisie : des codes Open-Meteo et huit directions */
const WXCIELS=[0,2,3,45,61,71,80,95];
/* les valeurs proposées sont figées à l'ouverture : « Enregistrer » écrit ce qu'on a sous les yeux */
function wxForm(day){const w=WXE.base,dir=w&&w.dir!==null?Math.round(w.dir/45)%8*45:"",code=w?WXCIELS.find(c=>wxCiel(c)===wxCiel(w.code)):0;
  const opt=(v,l,sel)=>'<option value="'+v+'"'+(v===sel?" selected":"")+'>'+l+'</option>';
  return'<form class="frm" data-f="wx"><h3>Météo du '+esc(dayName(day).toLowerCase())+'</h3>'+(WXE.src?'<p class="hint2 wxsrc">'+esc(WXE.src)+'</p>':'')+'<label>Vent (nœuds)<input name="wxkn" type="number" inputmode="numeric" min="0" max="150" required value="'+(w?w.kn:"")+'"></label>'+
    '<label>Direction<select name="wxdir">'+opt("","Variable",dir)+[0,45,90,135,180,225,270,315].map(d=>opt(d,dirTxt(d),dir)).join("")+'</select></label>'+
    '<label>Temps<select name="wxcode">'+WXCIELS.map(c=>opt(c,WMO(c)+" "+wxCiel(c),code)).join("")+'</select></label>'+
    '<label>Température (°C)<input name="wxt" type="number" inputmode="numeric" min="-30" max="60" required value="'+(w?w.t:"")+'"></label>'+
    '<div class="acts"><button class="btn">Enregistrer</button><button type="button" class="btn s" data-cn="wxno">Annuler</button></div></form>'}
/* un redessin (donnée reçue) ne doit pas effacer ce qui est en train d'être saisi */
function wxRestore(P,vieux){const f=P.querySelector('form[data-f="wx"]');if(!f||!WXE)return;
  if(vieux&&vieux.wxe===WXE&&Object.keys(WXE.v).length){f.replaceWith(vieux);return}
  f.wxe=WXE;for(const k in WXE.v)f.elements[k].value=WXE.v[k]}
function wxSave(f){const e=WXE,day=e.day,w=DATA.wx[day],kn=Number(f.elements.wxkn.value),t=Number(f.elements.wxt.value),dir=f.elements.wxdir.value;
  const v={};for(const k of ["wxkn","wxdir","wxcode","wxt"])v[k]=f.elements[k].value;
  const wx={kn:Math.round(kn),dir:dir===""?null:Number(dir),code:Number(f.elements.wxcode.value),t:Math.round(t)};
  /* corrigée sur un autre téléphone pendant la saisie : on ne l'écrase pas sans le demander (#321) */
  if(wxConflit(e.avant,w,wx)){if(!confirm("La météo de ce jour vient d'être corrigée sur un autre téléphone : "+wxTexte(w)+". La remplacer par la tienne ?"))return;e.avant=w}
  const n=WFAILS;/* envoi précédent pas encore confirmé : l'avant reste celui d'avant mes envois */
  WXS[day]={day,v,wx,avant:WXS[day]&&wxPrise(WXS[day])?WXS[day].avant:w};ST.set("carnet",wxId(day),{day,at:now(),wx,spot:w?w.spot:wxSpot(day),auto:false});
  if(WFAILS!==n){delete WXS[day];return}WXE=null;toast("Météo enregistrée");wxSuivante();renderCrew()}
/* la saisie refusée suivante reprend le formulaire libre */
function wxSuivante(){const s=!WXE&&WXK.shift();if(s)WXE={day:s.day,rendu:s,v:s.v,avant:s.avant,base:DATA.wx[s.day]||null,src:"Pas enregistrée : voici ta saisie."}}
/* la météo envoyée est-elle celle du carnet ? Par les valeurs : le filtre ne garde pas l'heure d'envoi */
const wxPrise=s=>{const w=DATA.wx[s.day];return!!w&&!w.auto&&["kn","dir","code","t"].every(k=>w[k]===s.wx[k])};
/* Refus arrivé après coup (Firebase répond plus tard, et remet l'ancienne valeur) : le formulaire revient
   avec la saisie, si le carnet est encore ouvert. Plusieurs refus, ou une autre saisie en cours : elles
   reviennent l'une après l'autre. */
function wxRefus(e){if(!e||e.code!=="permission-denied"||!Object.keys(WXS).length)return;
  setTimeout(()=>{const R=Object.values(WXS).filter(s=>!wxPrise(s)); /* prise : le refus visait autre chose */
    R.forEach(s=>delete WXS[s.day]);if(!R.length||!$("infoP").classList.contains("on"))return;
    /* formulaire du même jour ouvert sans rien de tapé : la saisie refusée le remplace ; entamé, il est plus récent */
    R.forEach(s=>{const ouvert=WXE&&WXE.day===s.day;
      /* entamé : il repart de la valeur d'avant l'envoi refusé, sinon « Enregistrer » croirait à une autre correction */
      if(ouvert&&Object.keys(WXE.v).length){WXE.avant=s.avant;return}
      WXK=WXK.filter(x=>x.day!==s.day);if(ouvert){WXE=null;WXK.unshift(s)}else WXK.push(s)});wxSuivante();renderCrew()},500)}
/* « Corriger » : une saisie rendue et laissée là retourne attendre ; celle qui attend pour ce jour s'ouvre */
function wxOuvre(day){if(WXE&&WXE.rendu&&WXE.day!==day)WXK.unshift(WXE.rendu);
  const i=WXK.findIndex(x=>x.day===day);
  if(i>=0){WXK.unshift(WXK.splice(i,1)[0]);WXE=null;wxSuivante()}
  else if(DATA.wx[day])WXE={day,v:{},avant:DATA.wx[day],base:DATA.wx[day],src:""};
  else wxPropose(day)}
/* panneau refermé pendant la saisie : elle est abandonnée, on retrouvera la ligne météo (#293) */
APRES_FERME_INFOS.push(()=>{WXK=[];if(WXE){WXE=null;renderCarnet()}});
/* le relevé d'abord, le remplacement ensuite : sans réponse, la saisie du skipper reste */
async function wxRevenir(day){const net="Il faut du réseau pour refaire le calcul : ta version reste.";
  if(!navigator.onLine){toast(net,5000);return}
  if(!wxProg()||!FRESH.carnet){toast("Le programme n'est pas encore synchronisé : ta version reste. Réessaie dans un instant.",5000);return}
  if(WXR.has(day))return;WXR.add(day); /* un second toucher comparerait avec le calcul du premier (#321) */
  const avant=JSON.stringify(DATA.wx[day]);
  try{const v=await wxFetch(day);if(!v){toast("Pas de météo disponible pour cette journée : ta version reste.",5000);return}
    /* corrigée ailleurs pendant l'attente : la correction l'emporte */
    if(JSON.stringify(DATA.wx[day])===avant&&!(WXE&&WXE.day===day)&&v.spot===wxSpot(day))ST.set("carnet",wxId(day),v);
    else toast("La météo ou le programme vient de changer : rien n'a été remplacé.",5000)}
  catch(e){console.warn("météo du carnet",e);toast(net,5000)}
  finally{WXR.delete(day)}}
/* Page du carnet en grand : la photo plein écran, le mot dessous, et les flèches pour
   feuilleter les souvenirs publiés (ou les propositions) dans l'ordre. */
let CNV=null; /* {c:collection, id} */
function cnView(){let v=$("cnV");const L=CNV?DATA[CNV.c]:[],i=CNV?L.findIndex(x=>x.id===CNV.id):-1;
  if(i<0){CNV=null;if(v)v.remove();return}
  if(!v){v=document.createElement("div");v.id="cnV";v.setAttribute("role","dialog");v.setAttribute("aria-modal","true");v.setAttribute("aria-label","Souvenir du carnet");document.body.appendChild(v);v.onclick=cnViewClick}
  const x=L[i];v.innerHTML='<button class="cnx" data-v="x" aria-label="Fermer le souvenir">✕</button><div class="cnpg">'+(x.img?'<img src="'+esc(x.img)+'" alt="Photo du '+esc(dayName(x.day))+'">':'')+'<h3>'+esc(dayName(x.day))+'</h3>'+(x.text?'<p>'+esc(x.text)+'</p>':'')+'<small>'+esc(x.by?mName(x.by):"")+'</small>'+cnGestion(CNV.c,x)+'</div><div class="cnnav"><button data-v="-1"'+(i?"":" disabled")+' aria-label="Souvenir précédent">‹</button><span>'+(i+1)+' / '+L.length+'</span><button data-v="1"'+(i<L.length-1?"":" disabled")+' aria-label="Souvenir suivant">›</button></div>'}
/* Sous la photo : ce qu'on a le droit d'en faire, et sinon à qui demander son retrait. */
function cnGestion(c,x){const b=(a,l)=>'<button class="cnact" data-act="'+a+'">'+l+'</button>';
  if(cnCanEdit(c,x))return'<div class="cngest">'+b("edit","Modifier")+(c==="carnetp"&&ISSK?b("pub","Publier")+b("no","Écarter"):c==="carnetp"?b("no","Retirer"):b("del","Retirer du carnet"))+'</div>';
  const sk=DATA.crew.find(m=>m.sk);
  const[il,le]=x.img?["elle","la"]:["il","le"];
  return'<p class="cnretrait">Tu préfères qu\''+il+' n\'y soit pas ? Demande à '+esc(sk?sk.name:"ton skipper")+' de '+le+' retirer : '+il+' disparaîtra du carnet pour tout le monde.</p>'}
function cnGerer(a){const{c,id}=CNV;
  if(a==="edit"){CNV=null;cnView();cnEdit(id)}
  else if(a==="pub"&&ISSK){CNV=null;cnView();cnPublish(id)}
  else if(a==="no"&&confirm("Retirer cette proposition ?")){CNV=null;cnForget(id);ST.del(c,id);cnView()}
  else if(a==="del"&&ISSK&&confirm("Retirer du carnet ?")){CNV=null;ST.del("carnet",id);cnView()}}
function cnViewClick(e){const g=e.target.closest("[data-act]");if(g){cnGerer(g.dataset.act);return}const b=e.target.closest("[data-v]");if(!b)return;if(b.dataset.v==="x")CNV=null;else{const L=DATA[CNV.c],y=L[L.findIndex(x=>x.id===CNV.id)+ +b.dataset.v];if(y)CNV.id=y.id}cnView()}
addEventListener("keydown",e=>{if(e.key==="Escape"&&CNV){e.stopImmediatePropagation();CNV=null;cnView()}},true);
/* « à envoyer » : écrit sans réseau par ce téléphone, pas encore reçu par le serveur (#315) */
const cnAttend=id=>["carnet","carnetp"].some(c=>ATT[c]&&ATT[c].has(id));
function cnEntry(x,actions){return'<article class="cne" data-cnid="'+esc(x.id)+'" tabindex="0" role="button" aria-label="Ouvrir ce souvenir">'+(x.img?'<img src="'+esc(x.img)+'" alt="Photo du '+esc(dayName(x.day))+'" loading="lazy">':'')+(x.text?'<p>'+esc(x.text)+'</p>':'')+'<small>'+esc(x.by?mName(x.by):"")+'</small>'+(cnAttend(x.id)?'<small class="cnatt">⏳ à envoyer</small>':'')+(actions?'<div class="pa">'+actions+'</div>':'')+'</article>'}
/* Qui peut modifier : le skipper tout ; un équipier sa propre proposition tant qu'elle n'est pas
   publiée. Le carnet publié est verrouillé par les règles Firebase ; le « sien » d'une
   proposition ne tient qu'à l'écran, comme les idées et les listes. */
const cnCanEdit=(c,x)=>ISSK||(c==="carnetp"&&!!ME&&x.by===ME);
const cnBlank=()=>({day:"",text:"",img:"",imgs:[]});
const cnAujourdhui=()=>cnJour(now(),VOYAGE.annee,VOYAGE.mois,VOYAGE.jours);
/* du travail en cours serait perdu : photo en préparation, saisie, ou correction d'un souvenir */
const cnDirty=()=>!!(CNP||(CNE.edit?Object.keys(cnPatch(CNE.edit.base,CNE)).length:(CNE.text||CNE.img||CNE.imgs.length)));
function cnReset(){CNRANGE=false;if(CNE.lost)cnForget(CNE.lost);CNE=cnBlank();CNW=false;CNP="";CNS++;cnSauve();cnCheck()}
/* ---------- brouillon gardé sur le téléphone (#315) ----------
   Android ferme souvent l'appli pendant qu'on choisit ses photos : la saisie en cours (jour, mot,
   photos) est gardée dans IndexedDB, le stockage simple étant trop petit pour dix photos. Sans
   IndexedDB, elle ne tient qu'en mémoire, comme avant. La recette a sa base à part. */
const CNDB="ion27-brouillon"+(window.RECETTE?"-rec":"");
function cnIdb(mode,f){return new Promise((ok,ko)=>{const o=indexedDB.open(CNDB,1);
  o.onupgradeneeded=()=>o.result.createObjectStore("b");o.onerror=()=>ko(o.error);
  o.onsuccess=()=>{const db=o.result;try{const t=db.transaction("b",mode),r=f(t.objectStore("b"));
    t.oncomplete=()=>{db.close();ok(r.result)};t.onabort=()=>{db.close();ko(t.error)}}catch(e){db.close();ko(e)}}})}
let CNT2=0;
/* une correction en cours n'est pas un brouillon : elle ne touche pas à ce qui est gardé */
function cnSauve(){clearTimeout(CNT2);CNT2=0;if(!TK||VIS||CNE.edit)return;
  const d={day:CNE.day,text:CNE.text,imgs:CNE.imgs,reste:CNE.reste||0,lost:CNE.lost||""};
  cnIdb("readwrite",b=>d.text||d.imgs.length||d.reste?b.put(d,TK):b.delete(TK)).catch(e=>console.warn("brouillon",e))}
/* la frappe n'écrit pas les photos à chaque lettre */
function cnSauveTard(){clearTimeout(CNT2);CNT2=setTimeout(cnSauve,400)}
document.addEventListener("visibilitychange",()=>{if(CNT2&&document.visibilityState==="hidden")cnSauve()});
if(TK&&!VIS)cnIdb("readonly",b=>b.get(TK)).then(d=>{const x=cnBrouillon(d);if(!x||cnDirty()||CNE.edit)return;const{reste,...garde}=x;Object.assign(CNE,garde);
  if(reste){toast(reste>1?reste+" photos n'étaient pas prêtes : choisis-les à nouveau":"Une photo n'était pas prête : choisis-la à nouveau",9000);cnSauve()}
  renderCrew()}).catch(e=>console.warn("brouillon",e));
function cnEdit(id){const c=DATA.carnet.some(x=>x.id===id)?"carnet":"carnetp",x=DATA[c].find(y=>y.id===id);if(!x||!cnCanEdit(c,x))return;
  if(cnDirty()&&!confirm(CNE.imgs.length?"Abandonner ton ajout en cours, photos comprises ?":"Abandonner ce que tu étais en train d'écrire ?"))return;
  const base={day:x.day,text:x.text,img:x.img};cnReset();CNE={...base,imgs:[],edit:{c,id,base}};CNW=true;CNRANGE=false;renderCrew();
  const f=$("cnB").querySelector('form[data-f="carnet"]');if(f)f.scrollIntoView({block:"start"})}
/* ---------- correction hors ligne ----------
   Une correction écrite sans réseau est refusée au retour si la proposition a été publiée
   entre-temps : on la garde ici (ion27:cnp:<voyage>) jusqu'à la confirmation du serveur. */
const cnKey=()=>"ion27:cnp:"+TK;
function cnJournal(){try{const j=JSON.parse(LS.get(cnKey())||"{}");return j&&typeof j==="object"?j:{}}catch(_){return{}}}
/* la photo ne tient pas toujours dans le stockage du téléphone : dans ce cas le mot au moins est gardé */
function cnStore(j){if(!Object.keys(j).length){LS.set(cnKey(),null);return}
  const s=JSON.stringify(j);LS.set(cnKey(),s);if(LS.get(cnKey())===s)return;
  for(const id in j)delete j[id].img;LS.set(cnKey(),JSON.stringify(j))}
function cnKeep(id,after,p){const j=cnJournal(),old=j[id]||{k:[]},k=Array.from(new Set([...old.k,...Object.keys(p)]));
  j[id]={day:after.day,text:after.text,k};if(k.includes("img"))j[id].img=after.img;cnStore(j)}
function cnForget(id){const j=cnJournal();delete j[id];cnStore(j)}
/* On ne juge que sur des données confirmées par le serveur (ni copie, ni écriture en attente),
   après un court délai qui laisse les deux listes arriver. */
const FRESH={};let cnT=0;
function cnCheck(){clearTimeout(cnT);if(!FRESH.carnet||!FRESH.carnetp)return;
  /* ce qui est arrivé à bon port sort tout de suite du journal */
  const j=cnJournal();cnPending(j,DATA.carnetp,DATA.carnet).done.forEach(id=>delete j[id]);cnStore(j);
  cnT=setTimeout(()=>{const J=cnJournal(),id=cnPending(J,DATA.carnetp,DATA.carnet).lost[0];
    /* un brouillon en cours n'est pas écrasé : on réessaiera quand il sera parti (cnReset) */
    if(!id||CNE.text||CNE.img||CNE.imgs.length||CNE.edit||CNP)return;
    /* l'entrée reste au journal : si l'appli est fermée avant l'envoi, le texte reviendra encore */
    const e=J[id];CNE={day:e.day,text:e.text||"",img:"",imgs:e.img?[{id:rid(20),img:e.img}]:[],lost:id};CNW=true;CNRANGE=false;
    toast("Ta correction n'est pas passée : le souvenir a été publié ou retiré entre-temps. Ton texte est dans le carnet, envoie-le à nouveau.",9000);renderCrew()},1500)}
function cnSave(text){const{c:from,id,base}=CNE.edit,img=CNE.img;
  /* une proposition publiée pendant que le skipper la corrigeait : on corrige la version publiée */
  const c=[from,ISSK?"carnet":from].find(k=>DATA[k].some(x=>x.id===id)),x=c&&DATA[c].find(y=>y.id===id);
  if(!x||!cnCanEdit(c,x)){delete CNE.edit;CNE.text=text;if(CNE.img){CNE.imgs=[{id:rid(20),img:CNE.img}];CNE.img=""}cnSauve();toast("Ce souvenir vient d'être publié ou retiré. Si tu l\'envoies, ce sera un nouveau souvenir. Ta saisie reste à l'écran",6000);renderCrew();return}
  const p=cnPatch(base,{day:CNE.day,text,img});
  if(!Object.keys(p).length){cnReset();renderCrew();return}
  const after={...x,...p};if(!after.text&&!after.img){toast("Garde un mot ou une photo");return}
  if(c==="carnetp"&&!ISSK)cnKeep(id,after,p);
  const n=WFAILS;ST.upd(c,id,p);if(WFAILS!==n)return;CNF=id;CNVUE=after.day;cnReset();toast("Souvenir modifié");renderCrew()}
const cnBtn=(a,id,l,cls)=>'<button class="btn sm'+(cls||"")+'" data-cn="'+a+'" data-id="'+id+'">'+l+'</button>';
/* Publier : la version écrite est celle du serveur (ST.publish), passée par les filtres. Hors
   ligne, on le dit au lieu de publier une version peut-être dépassée. */
let CNPUB=false;
/* serie : sans message à chaque fois. Rend "ok", "reseau" (inutile de continuer) ou "non". */
async function cnPublish(id,serie){
  /* un identifiant réservé ou déjà au carnet écraserait la météo du jour (#35) ou un souvenir (#315) */
  const non="Cette proposition ne peut pas être publiée : écarte-la";
  if(cnReserve(id,DATA.carnet)){if(!serie)toast(non,5000);return"non"}
  if(CNPUB){toast("Une publication est en cours, réessaie dans un instant");return}if(!DATA.carnetp.some(y=>y.id===id))return;
  const net="Il faut du réseau pour publier : la proposition reste en attente.";
  if(!navigator.onLine){if(serie)CNRAISON="Il faut du réseau pour publier.";else toast(net,5000);return"reseau"}
  CNPUB=true;if(!serie)CNF=id;let r="non";
  try{const ok=await ST.publish("carnetp","carnet",id,d=>{const x=cleanCarnet([{id,...d}])[0];return{day:x.day,text:x.text,img:x.img,by:x.by,at:x.at}});
    if(ok===true)r="ok";else if(!serie)toast(ok==="pris"?non:"Cette proposition a déjà été publiée ou retirée",5000)}
  catch(e){console.warn("publier",e);const refus=e&&e.code==="permission-denied";if(!refus)r="reseau";
    /* en série, le compte final remplacerait le message : la raison lui est confiée */
    if(serie)CNRAISON=refus?"La base a refusé la publication.":navigator.onLine?"Réseau trop lent pour publier.":"Il faut du réseau pour publier.";
    else toast(refus?"Échec : ce changement n'a pas été enregistré":navigator.onLine?"Réseau trop lent pour publier : la proposition reste en attente.":net,6000)}
  CNPUB=false;renderCrew();return r}
/* Photos de la feuille d'ajout, avec de quoi en retirer une. */
function cnChoix(){const n=CNE.imgs.length;
  return(n?'<div class="cnimgs">'+CNE.imgs.map((x,i)=>'<span><img src="'+esc(x.img)+'" alt="Photo '+(i+1)+'"><button type="button" data-cn="rmimg" data-id="'+esc(x.id)+'" aria-label="Retirer la photo '+(i+1)+'">✕</button></span>').join("")+'</div>':'')+
    (n<CN_MAX&&CNP!=="wait"?'<label>'+(n?"Ajouter d'autres photos":"Photos (facultatif, "+CN_MAX+" au plus)")+'<input type="file" name="file" accept="image/*" multiple></label>':'')+
    (CNP==="wait"?'<p class="hint2 phwait">⏳ Préparation des photos…</p>':CNP==="err"?'<p class="pherr" role="alert">'+PHERR+'</p><button type="button" class="btn s sm" data-cn="nophoto">Continuer sans elle</button>':'')}
function cnEnvoi(){const n=CNE.imgs.length;if(ISSK)return n>1?"Publier "+n+" photos":"Publier";return n>1?"Envoyer "+n+" photos au skipper":n?"Envoyer la photo au skipper":"Proposer"}
function tCarnet(){const day=CNE.day||(CNE.edit?"":cnAujourdhui());
  /* la feuille d'ajout prend tout l'écran du carnet ; elle ne s'ouvre qu'à la demande, ou s'il reste un brouillon */
  const open=cnFeuille();
  const ed=CNE.edit;
  let h='';
  /* après la croisière, « Revivre la croisière » mène ici : la carte reste à un toucher */
  if(PHASE()==="after"&&!VIS&&!open&&!CNVUE)h+='<button class="btn s" data-cn="carte">🗺️ Revoir la carte et le programme</button>';
  if(open){h+='<h2>'+(ed?"Carnet de bord":"Ajouter au carnet")+'</h2><p class="hint2">'+(ISSK?"Tu publies ce qui entre dans le carnet, et tu peux y écrire toi-même.":"Propose des photos ou un mot : le skipper choisit ce qui entre dans le carnet.")+'</p><div class="acts">'+(!ed&&cnSaisie()?'<button class="btn s" data-cn="ranger">‹ Voir le carnet</button>':'')+'<button class="btn s" data-cn="write" aria-expanded="true">'+(ed?"Annuler la modification":cnSaisie()?"Effacer ma saisie":"Fermer")+'</button></div>';
    h+='<form class="frm" data-f="carnet">'+(ed?'<h3>Modifier le souvenir</h3>':'')+'<label>Jour<select name="day">'+(day?'':'<option value="" selected>Choisis le jour</option>')+CDAYS.map(d=>'<option value="'+d+'"'+(d===day?" selected":"")+'>'+esc(dayName(d))+'</option>').join("")+'</select></label><label>Un mot<textarea name="text" rows="3" maxlength="400" placeholder="Le moment du jour…">'+esc(CNE.text)+'</textarea></label>'+(ed?'<label>Photo (facultatif)<input type="file" name="file" accept="image/*"></label>'+(CNP==="wait"?'<p class="hint2 phwait">⏳ Préparation de la photo…</p>':CNP==="err"?'<p class="pherr" role="alert">'+PHERR+'</p><button type="button" class="btn s sm" data-cn="nophoto">Continuer sans photo</button>':CNE.img?'<img class="cnprev" src="'+esc(CNE.img)+'" alt="Photo choisie"><button type="button" class="btn s sm" data-cn="rmphoto">Retirer la photo</button>':''):cnChoix())+'<div class="acts"><button class="btn"'+(CNP==="err"?" disabled":"")+'>'+(ed?"Enregistrer":cnEnvoi())+'</button></div></form>';
    return h+(WXE?wxForm(WXE.day):"")}
  h+=cnRecit();
  /* le bouton reste sous le pouce ; sur une page de jour, il ajoute à ce jour-là */
  const j=CNVUE&&DAY[CNVUE];
  h+='<button class="btn cnplus" data-cn="write" aria-expanded="false">'+(cnSaisie()?'Reprendre mon ajout':'＋ Ajouter'+(j?' à '+esc(j.D.replace(/ [^ ]+$/,"").toLowerCase()):''))+'</button>';
  return h}
$("cnB").addEventListener("input",e=>{const f=e.target.form;if(f&&f.dataset.f==="wx"&&WXE)WXE.v[e.target.name]=e.target.value;if(!f||f.dataset.f!=="carnet")return;if(e.target.name==="day")CNE.day=e.target.value;if(e.target.name==="text"){CNE.text=e.target.value;if(!CNE.edit&&!CNE.day)CNE.day=cnAujourdhui()}cnSauveTard()});
$("cnB").addEventListener("change",e=>{if(e.target.name!=="file"||!e.target.form||e.target.form.dataset.f!=="carnet"||!e.target.files[0])return;
  if(!CNE.edit){const l=[...e.target.files];e.target.value="";cnPrendre(l);return}
  /* le numéro écarte la réponse d'une photo remplacée ou abandonnée entre-temps */
  const file=e.target.files[0],n=++CNS;e.target.value="";CNE.img="";CNP="wait";renderCrew();
  shrink(file).then(d=>{if(n!==CNS)return;CNE.img=d;CNP="";renderCrew()}).catch(err=>{console.warn(err);if(n!==CNS)return;CNP="err";renderCrew()})});
/* Les photos choisies sont préparées une à une (mémoire du téléphone) et gardées au fur et à mesure.
   Leur identifiant est fixé ici : renvoyer le même brouillon ne crée pas de doublon. */
async function cnPrendre(files){const libre=CN_MAX-CNE.imgs.length,n=++CNS;let rate=0;
  if(files.length>libre)toast(CN_MAX+" photos au plus à la fois : les suivantes au prochain envoi",5000);
  if(!CNE.day)CNE.day=cnAujourdhui();
  const L=files.slice(0,libre);
  /* « reste » : noté avant de préparer, pour le dire si l'appli est fermée en route */
  CNE.reste=L.length;CNP="wait";cnSauve();renderCrew();
  for(const f of L){
    try{const img=await shrink(f);if(n!==CNS)return;CNE.imgs.push({id:rid(20),img});CNE.reste--;cnSauve();renderCrew()}
    catch(err){console.warn(err);if(n!==CNS)return;rate++;CNE.reste--}}
  CNE.reste=0;CNP=rate?"err":"";cnSauve();renderCrew()}
/* Envoi de la feuille : une proposition par photo, le mot avec la première. Ce qui est refusé tout de
   suite reste dans le brouillon ; ST.onError affiche l'échec. */
function cnEnvoyer(day,text){const c=ISSK?"carnet":"carnetp",L=CNE.imgs.length?CNE.imgs:[{id:rid(20),img:""}],t=now();let k=0,id="";
  for(const x of L){const n=WFAILS;ST.set(c,x.id,{day,text:k?"":text,img:x.img,by:ME,at:t+k});if(WFAILS!==n)break;id=id||x.id;k++}
  if(k<L.length){if(k){CNE.imgs=CNE.imgs.slice(k);CNE.text="";cnSauve();renderCrew()}return}
  CNF=id;CNVUE=day;if(CNE.lost)cnForget(CNE.lost);CNE=cnBlank();CNW=false;cnSauve();
  toast(ISSK?"Publié dans le carnet":k>1?k+" photos proposées au skipper":"Proposé au skipper");renderCrew()}
/* fermeture confirmée (quitPanel) : le formulaire est remis à zéro, la saisie aussi */
$("cnB").addEventListener("reset",e=>{if(e.target.dataset.f==="wx"){WXE=null;WXK=[];renderCrew()}});
$("cnB").addEventListener("submit",e=>{if(e.target.dataset.f==="wx"){e.preventDefault();e.stopImmediatePropagation();if(ISSK&&WXE)wxSave(e.target);return}if(e.target.dataset.f!=="carnet")return;e.preventDefault();e.stopImmediatePropagation();
  const fd=new FormData(e.target),day=String(fd.get("day")),text=String(fd.get("text")||"").trim();
  if(CNP){toast(CNP==="wait"?"Les photos se préparent encore : un instant":"Une photo est illisible : choisis-en une autre ou continue sans elle",4000);return}
  if(CNE.edit){CNE.day=day;cnSave(text);return}
  if(!text&&!CNE.imgs.length){toast("Ajoute un mot ou une photo");return}
  if(!day){toast("Choisis le jour");return}
  CNE.day=day;CNE.text=text;
  /* needMe peut répondre plus tard : on envoie le brouillon tel qu'il sera alors, une seule fois */
  const save=()=>{if(CNE.edit||!CNE.text&&!CNE.imgs.length)return;cnEnvoyer(CNE.day,CNE.text.trim())};
  if(ISSK)save();else needMe(save)},true);
const cnOpen=a=>{const id=a.dataset.cnid;CNV={c:DATA.carnet.some(x=>x.id===id)?"carnet":"carnetp",id};cnView();$("cnV").querySelector(".cnx").focus()};
$("cnB").addEventListener("keydown",e=>{const a=e.target.closest(".cne");if(a&&e.target===a&&(e.key==="Enter"||e.key===" ")){e.preventDefault();cnOpen(a)}});
$("cnB").addEventListener("click",e=>{const t=e.target.closest("[data-cn]");if(!t){const a=e.target.closest(".cne");if(a)cnOpen(a);return}const a=t.dataset.cn,id=t.dataset.id;
  if(a==="carte"){VENU=true;closeInfo();syncHist();return}
  if(a==="ranger"){cnRanger();return}
  if(a==="jour"){cnAller(id);return}
  if(a==="semaine"){cnAller("");return}
  if(a==="relire"){cnAller("relire");return}
  if(a==="pubtout"){if(ISSK)cnPublierTout(id);return}
  if(a==="write"){if(t.getAttribute("aria-expanded")==="true"){if(cnDirty()&&!confirm(QUIT_MSG))return;cnReset()}else{CNRANGE=false;CNW=true;if(DAY[CNVUE]&&!cnSaisie())CNE.day=CNVUE}renderCrew();$("infoP").scrollTop=$("carnetP").scrollTop=0;return}
  if(a==="nophoto"){CNP="";renderCrew()}
  else if(a==="rmphoto"){CNE.img="";CNS++;renderCrew()}
  else if(a==="rmimg"){CNE.imgs=CNE.imgs.filter(x=>x.id!==id);cnSauve();renderCrew()}
  else if(a==="edit")cnEdit(id);
  else if(a==="wxedit"&&ISSK){wxOuvre(id);renderCrew()}
  else if(a==="wxno"){WXE=null;wxSuivante();renderCrew()}
  else if(a==="wxauto"&&ISSK)wxRevenir(id);
  else if(a==="pub"&&ISSK)cnPublish(id);
  else if(a==="no"&&confirm("Retirer cette proposition ?")){cnForget(id);ST.del("carnetp",id)}});
