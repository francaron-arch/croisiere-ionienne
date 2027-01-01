//~ Urgences, mon sac, sécurité à bord.
/* ---------- urgences et contacts ----------
   Numéros publics seulement (dépôt public). « ok » : source officielle ou deux sources ;
   sinon affiché « à vérifier ». Les contacts privés (base, taxi réservé) viennent des
   « Résas & infos » de l'équipage, jamais du code. Relevés le 23/12/2026. */
/*@inclure donnees/urgences.js*/
const telL=n=>'<a href="tel:'+esc(String(n).replace(/[^\d+]/g,""))+'">📞 '+esc(n)+'</a>';
function renderUrg(){const P=$("urgP");if(!P)return;const mine=VIS?[]:DATA.docs.filter(d=>d.tel);
  P.innerHTML='<h2>Urgences et contacts</h2><p>Touche un numéro pour appeler. La page marche sans réseau, l\'appel a besoin du téléphone. En mer, la VHF <b>canal 16</b> reste le premier réflexe.</p><button class="btn s" data-open-sec>🛟 Que faire, et quoi dire à la VHF</button>'+
    radioBlock()+URG_GROUPES.map(g=>'<h3>'+esc(g.titre)+'</h3><ul class="urg">'+URG.filter(x=>x.groupe===g.id).map(x=>'<li><span>'+esc(x.nom)+(x.sur?'':' <em>à vérifier</em>')+'</span>'+telL(x.tel)+'</li>').join("")+'</ul>').join("")+
    (VIS?'':'<h3>Nos contacts</h3>'+(mine.length?'<ul class="urg">'+mine.map(d=>'<li><span>'+esc(d.t)+'</span>'+telL(d.tel)+'</li>').join("")+'</ul>':'<p class="hint2">Ajoute la base, le taxi ou le loueur avec leur téléphone dans « Résas & infos » (espace équipage) : ils apparaîtront ici, même hors ligne.</p>'))}

/* ---------- ma position pour la radio (#146) ----------
   Lue à la demande, gardée en mémoire seulement (le panneau se redessine) : ni stockée ni envoyée. */
let RADIO=null; /* {wait} | {err} | {la,lo,acc,t} */
function radioBlock(){const r=RADIO||{};let h='<div class="radio" id="radioP"><button class="btn main" data-radio'+(r.wait?" disabled":"")+'>📍 '+(r.wait?"Recherche de ta position…":"Ma position pour la radio")+'</button>';
  if(r.err)h+='<p class="shw">'+esc(r.err)+(r.la!=null?" (ci-dessous, la position précédente)":"")+'</p>';
  if(r.la!=null){const d=new Date(r.t);h+='<p class="radiop"><b>'+esc(radioPos(r.la,r.lo))+'</b><br>relevée '+(d.toDateString()===new Date().toDateString()?"":d.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})+" ")+'à '+d.getHours()+' h '+String(d.getMinutes()).padStart(2,"0")+', précision ± '+Math.round(r.acc||0)+' m</p>'}
  return h+'</div>'}
function radioAsk(){
  if(!navigator.geolocation){RADIO={err:"Ce téléphone ne donne pas sa position"};renderUrg();return}
  const p=RADIO&&RADIO.la!=null?{la:RADIO.la,lo:RADIO.lo,acc:RADIO.acc,t:RADIO.t}:{}; /* gardée tant qu'on n'a pas mieux */
  RADIO={...p,wait:1};renderUrg();
  navigator.geolocation.getCurrentPosition(r=>{RADIO={la:r.coords.latitude,lo:r.coords.longitude,acc:r.coords.accuracy,t:r.timestamp||Date.now()};renderUrg()},
    e=>{RADIO={...p,err:e.code===1?"Position refusée : autorise-la dans les réglages du téléphone":"Position introuvable pour l'instant : réessaie dehors"};renderUrg()},
    {enableHighAccuracy:true,maximumAge:0,timeout:30000})}

/* ---------- mon sac ----------
   Liste personnelle, gardée sur ce téléphone seulement. */
/*@inclure donnees/sac.js*/
const sacGet=()=>{try{const v=JSON.parse(LS.get("ion27:sac"));return Array.isArray(v)?v.filter(x=>typeof x==="string"):[]}catch(_){return[]}};
function renderSac(){const P=$("sacP");if(!P)return;const done=sacGet(),n=SAC.filter(x=>done.includes(x.id)).length;
  P.innerHTML='<h2>Mon sac</h2><p>'+n+' sur '+SAC.length+' prêts. Ta liste reste sur ce téléphone.</p>'+
    SAC_GROUPES.map(g=>'<h3>'+esc(g.titre)+'</h3><ul class="sac">'+SAC.filter(x=>x.groupe===g.id).map(x=>'<li><label><input type="checkbox" data-sac="'+x.id+'"'+(done.includes(x.id)?" checked":"")+'><span>'+esc(x.nom)+'</span></label></li>').join("")+'</ul>').join("")}
$("sacP").addEventListener("change",e=>{const c=e.target.closest("[data-sac]");if(!c)return;const s=new Set(sacGet());if(c.checked)s.add(c.dataset.sac);else s.delete(c.dataset.sac);LS.set("ion27:sac",JSON.stringify([...s]));renderSac()});
APRES_ONGLET.push(t=>{if(t==="urg")renderUrg();if(t==="sac")renderSac();if(t==="sec")renderSec()});
$("urgP").addEventListener("click",e=>{if(e.target.closest("[data-open-sec]")){
  /* urgences ouvertes depuis les voyages passés (#587) : les consignes s'ouvriraient derrière. On ferme les voyages par leur
     croix, cachée ou non, qui demande d'abord si un import ou une saisie est en cours ; « non » laisse sur les numéros */
  const v=$("vyP");if(v&&v.classList.contains("on")){v.querySelector('[data-vy="fermer"]').click();if(v.classList.contains("on"))return}
  /* sans onglets (#545) : au téléphone la liste de Sécurité, en large la page, avec le menu à côté */if(navLarge())setTab("sec");else navOuvre("secu")}else if(e.target.closest("[data-radio]"))radioAsk()});

/* ---------- sécurité à bord et VHF ----------
   Contenu dans securite.js. Cinq rubriques ; les fiches d'urgence sont la première, sans passer
   par le jeu. La fiche du bateau est saisie par le skipper (collection « boat », règles
   Firestore) et remplit les exemples de messages ; elle n'est pas publiée aux visiteurs. */
const secBadges=()=>{try{const v=JSON.parse(LS.get("ion27:brevet"));return Array.isArray(v)?v.filter(x=>typeof x==="string"):[]}catch(_){return[]}};
/* Les séries à questions du grand quiz, puis les deux épreuves sans questions : un badge chacune. */
const SERIES=[...QUIZ_MOUILLAGE,...QUIZ_GESTES,...BREV_RUBRIQUES,{id:"quiz",nom:"Quiz du bord",icone:"❓",intro:"Sécurité et bons réflexes. Les fiches sont dans Infos, Sécurité.",fiches:[],quiz:SEC_QUIZ}];
/* la démo (#345) raccourcit les séries du quiz */
/* la démo (#345) : ni le nom du vrai bateau ni l'effectif, même si la fiche du bateau est vidée */
if(window.DEMO)BOAT_CHAMPS.forEach(c=>{if(c.id==="nom")c.defaut="Alizé";if(c.id==="pers")c.defaut="5"});
if(window.DEMO_QUIZ)SERIES.forEach(s=>s.quiz.splice(window.DEMO_QUIZ));
const BREVETS=[...SERIES,{id:"ordre",nom:"Dans le bon ordre",icone:"🔢"},{id:"epeler",nom:"Alphabet radio",icone:"🔤"}];
const QKEYS=SERIES.flatMap(s=>s.quiz.map(q=>s.id+"_"+q.id));
const rubOf=id=>SERIES.find(r=>r.id===id);
const earned=ids=>BREVETS.filter(b=>(ids||[]).includes(b.id));
/* Catégories de badges : les familles du quiz (brevet.js), puis les épreuves sans questions.
   Liste à part : QUIZ_FAMILLES ne range que des séries (« Série suivante » s'y promène). */
const CATEGORIES=[...QUIZ_FAMILLES.map(f=>({id:f.id,nom:f.nom,icone:f.icone,badges:f.series})),
  {id:"f-epreuves",nom:"Les épreuves du bord",court:"Épreuves",icone:"🎯",badges:BREVETS.filter(b=>!rubOf(b.id)).map(b=>b.id)}];
/* Les badges appartiennent à une personne : ils sont notés sur sa fiche d'équipage, donc vus par
   tous. Le téléphone en garde une copie (ion27:brevet) avec son propriétaire (ion27:brevetof),
   pour qu'un téléphone prêté ne donne pas les badges de l'un à l'autre (voir badgeState). */
const meCrew=()=>ME?DATA.crew.find(m=>m.id===ME):null;
/* Une fiche supprimée ne « possède » plus rien : sa personne garde ses badges en revenant. */
const badgeOwner=()=>{const o=LS.get("ion27:brevetof");return o&&DATA.crew.some(m=>m.id===o)?o:null};
function myBadges(){const m=meCrew();return badgeState(secBadges(),badgeOwner(),m?ME:null,m&&m.badges)}
/* sentB : une seule écriture par contenu. Sans cela, une écriture refusée (ou une fiche déjà
   pleine) repartirait à chaque synchro, sans fin. Le téléphone garde aussi la liste complète. */
let sentB="";
function syncBadges(){if(VIS||!ST||!meCrew())return;const b=myBadges();
  if(b.owner===ME&&b.mine.length){LS.set("ion27:brevet",JSON.stringify(b.mine));LS.set("ion27:brevetof",ME)}
  const key=ME+":"+b.mine.join();if(!b.push||key===sentB)return;sentB=key;LS.set("ion27:brevetof",b.owner);ST.upd("crew",ME,{badges:b.mine})}
function winBadge(id){const m=meCrew(),of=badgeOwner(),base=m&&of&&of!==ME?[]:secBadges();
  LS.set("ion27:brevet",JSON.stringify([...new Set([...base,id])]));if(m)LS.set("ion27:brevetof",ME);syncBadges()}
const sLi=a=>a.map(x=>'<li>'+esc(x)+'</li>').join("");
const sSur=ok=>ok?'':' <em>à vérifier</em>';
function secReflex(){return'<p class="note">Le briefing du skipper et la documentation du bateau passent avant l\'appli.</p>'+
  SEC_REFLEXES.map(f=>'<details class="sfic" data-f="'+f.id+'"><summary>'+f.icone+' '+esc(f.titre)+'</summary><ol>'+sLi(f.etapes)+'</ol>'+(f.note?'<p><b>'+esc(f.note)+'</b></p>':'')+'</details>').join("")}
function secRegles(){return'<div class="tips">'+SEC_REGLES.map(r=>'<div><b>'+r.icone+' '+esc(r.titre)+'</b>'+esc(r.texte)+'</div>').join("")+'</div>'}
function secVhf(){const v=boatValues(DATA.boat,BOAT_CHAMPS),spell=w=>spellOut(w,SEC_ALPHABET).join(" · ");
  return'<h3>Qui a le droit</h3><ul class="bl">'+sLi(SEC_VHF_DROIT.map(x=>x.texte))+'</ul>'+
  '<h3>Canaux</h3><ul class="scan">'+SEC_CANAUX.map(c=>'<li><b>'+esc(c.canal)+'</b><span>'+esc(c.usage)+sSur(c.sur)+'</span></li>').join("")+'</ul>'+
  '<h3>Les trois mots (dits trois fois)</h3><ul class="scan">'+SEC_MOTS.map(m=>'<li><b>'+m.mot+'</b><span>'+esc(m.quand)+'</span></li>').join("")+'</ul>'+
  '<h3>La touche de détresse</h3><ol class="bl">'+sLi(SEC_ASN.map(x=>x.texte))+'</ol>'+
  '<h3>Exemples à lire</h3><p class="hint2">Situations inventées, pour s\'entraîner. On appuie sur la pédale pour parler, on la lâche pour écouter.</p>'+
  SEC_MESSAGES.map(m=>'<details class="sfic smsg" data-m="'+m.id+'"><summary>'+esc(m.titre)+'</summary><p class="hint2">'+esc(m.situation)+' <b>'+esc(m.canal)+'.</b></p>'+
    m.lignes.map(l=>'<div class="sdit '+(l.qui==="eux"?"eux":"nous")+'"><small>'+(l.qui==="eux"?"Réponse":"Nous")+'</small><b lang="en">'+esc(fillMsg(l.dit,v))+'</b><span>'+esc(fillMsg(l.sens,v))+'</span></div>').join("")+'</details>').join("")+
  '<h3>Épeler notre bateau</h3><p><b>'+esc(v.nom)+'</b> : '+esc(spell(v.nom))+(v.indicatif?'<br><b>'+esc(v.indicatif)+'</b> : '+esc(spell(v.indicatif)):'')+'</p>'+
  '<h3>Alphabet radio</h3><p class="salpha">'+SEC_ALPHABET.split(" ").map(w=>'<span><b>'+w[0]+'</b>'+w.slice(1)+'</span>').join("")+'</p>'}
function secBateau(){const v=boatValues(DATA.boat,BOAT_CHAMPS),G=[{id:"radio",titre:"Pour la radio"},{id:"materiel",titre:"Où est le matériel"}];
  if(ISSK&&ST)return'<p class="hint2">Remplis à la base, avec le loueur. L\'équipage le voit, les exemples VHF le reprennent. Pas les visiteurs.</p><form class="frm" id="boatF">'+
    G.map(g=>'<h3>'+g.titre+'</h3>'+BOAT_CHAMPS.filter(c=>c.groupe===g.id).map(c=>'<label>'+esc(c.nom)+'<input name="'+c.id+'" maxlength="120" value="'+esc(v[c.id])+'"'+(c.ex?' placeholder="Ex. '+esc(c.ex)+'"':'')+(c.id==="mmsi"||c.id==="pers"?' inputmode="numeric"':'')+'></label>').join("")).join("")+
    '<div class="acts"><button class="btn s skm">Enregistrer la fiche</button></div></form>';
  return'<p class="hint2">Remplie par le skipper à la base.</p>'+G.map(g=>'<h3>'+g.titre+'</h3><ul class="scan">'+BOAT_CHAMPS.filter(c=>c.groupe===g.id).map(c=>'<li data-ch="'+c.id+'"><b>'+esc(c.nom)+'</b><span>'+(v[c.id]?esc(v[c.id]):'<em>à relever</em>')+'</span></li>').join("")+'</ul>').join("")}

