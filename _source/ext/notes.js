//~ Notes d'équipage sur une escale (#144) ; accueil : « pas relié à l'équipage » (#272), invitation, « à faire » et nouveautés (#143, #280).
/* ---------- notes d'équipage ----------
   Un document par personne et par escale (notes/<équipier>_<escale>), lu par cleanNotes : deux
   personnes ne s'écrasent jamais. Corriger ou retirer « la sienne » n'est tenu que par l'écran : comme
   pour les idées, les règles Firebase laissent l'équipage écrire dans ce dossier. */
const noteId=s=>ME+"_"+s;
/* texte envoyé, par personne et par escale : si la base refuse, on le retrouve dans le formulaire ;
   oublié dès que la base l'a accepté, sinon il écraserait une correction faite sur un autre téléphone */
const NOTEP={};
const noteRecu=()=>{if(!SYNC.pending.notes)DATA.notes.forEach(n=>{if(NOTEP[n.id]===n.t)delete NOTEP[n.id]})};
const noteTexte=m=>{const p=NOTEP[noteId(NOTED)];return p!=null?p:m?m.t:""};
function notesBlock(o){if(!TK||VIS)return"";const L=DATA.notes.filter(n=>n.s===o.id).sort((a,b)=>a.at-b.at),mine=L.find(n=>n.by===ME);
  return'<div id="notesB"><h3 class="sec">Notes de l\'équipage</h3>'+(L.length?'<ul class="lst">'+L.map(n=>'<li><div class="tx"><b>'+esc(mName(n.by))+'</b><span class="ntx">'+esc(n.t)+'</span></div></li>').join("")+'</ul>':'')+
    (mine&&SYNC.pending.notes?'<p class="hint2">Ta note partira au retour du réseau.</p>':'')+
    '<div class="pa" style="margin:8px 0 14px"><button class="btn s sm" data-note="'+esc(o.id)+'">'+(mine?"✎ Corriger ma note":"＋ Écrire une note")+'</button></div></div>'}
/* une note arrive : seul ce bloc est redessiné, la fiche ne saute pas */
function notesRefresh(){noteRecu();const b=$("notesB");if(b&&S.sheetId&&!S.editing&&BY[S.sheetId])b.outerHTML=notesBlock(BY[S.sheetId])}
let NOTED=null;
function noteForm(s){const o=BY[s];if(!o)return;quitNew();S.editing=true;NOTED=s;const m=DATA.notes.find(n=>n.id===noteId(s));
  $("shB").innerHTML='<div class="edh"><h2>Ma note sur '+esc(o.short)+'</h2><p>Tout l\'équipage la lira, avec ton prénom.</p></div><div class="edb"><form class="frm" id="noteF"><label>Note<textarea name="t" rows="5" maxlength="400" placeholder="Où s\'amarrer, la table à demander, ce qu\'on a adoré…">'+esc(noteTexte(m))+'</textarea></label><div class="acts"><button type="button" class="btn s" data-note-x>Annuler</button><button class="btn">Enregistrer</button></div>'+
    (m?'<button type="button" class="btn d sm" data-note-d>Retirer ma note</button>':'')+'</form></div>';$("sheet").scrollTop=0;$("noteF").elements.t.focus()}
function noteEnd(msg){const s=NOTED;NOTED=null;SALE=false;S.editing=false;if(msg)toast(msg);if(BY[s]){openSheet(s,true);const b=$("notesB");if(b)b.scrollIntoView({block:"center"})}else closeSheet()}
function noteDel(){const s=NOTED;delete NOTEP[noteId(s)];ST.del("notes",noteId(s));noteEnd("Note retirée")}
$("shB").addEventListener("click",e=>{const b=e.target.closest("[data-note]");if(b){needMe(()=>noteForm(b.dataset.note));return}
  if(!NOTED)return;
  if(e.target.closest("[data-note-x]")){if(quitSheet())noteEnd()}
  else if(e.target.closest("[data-note-d]")&&confirm("Retirer ta note ?"))noteDel()});
$("shB").addEventListener("submit",e=>{if(e.target.id!=="noteF")return;e.preventDefault();e.stopImmediatePropagation();if(!NOTED)return;
  const s=NOTED,t=e.target.elements.t.value.trim(),had=DATA.notes.some(n=>n.id===noteId(s));
  if(!t){if(had)noteDel();else noteEnd();return}
  NOTEP[noteId(s)]=t;ST.set("notes",noteId(s),{s,by:ME,t,at:now()});noteEnd(navigator.onLine===false?"Note gardée : elle partira au retour du réseau":"Note enregistrée")},true);

/* ---------- accueil : pas relié à l'équipage (#272) ----------
   Une appli installée sur iPhone ne connaît pas le lien ouvert dans Safari : sans un mot, on croit
   voir le programme de l'équipage. La ligne ne vaut que pour qui n'est ni relié ni visiteur. En
   recette, le voyage d'essai créé tout seul (« essai-… ») compte comme non relié, sauf pour qui s'en
   est fait le skipper : c'est le seul moyen d'essayer la ligne. */
function renderLien(){const B=$("lienH");if(!B)return;
  /* un nouveau lien attend la réponse du serveur, et le téléphone ouvrait déjà un voyage : ne pas l'y enfermer (#282) */
  const a=LIENV!==2&&!VIS&&lienAvant();
  if(a&&(a.k||a.v||a.ici)&&(LIENT||navigator.onLine===false)){if(!$("lienR"))B.innerHTML='<p><b>Nouveau lien, pas encore vérifié.</b> Il faut du réseau pour ouvrir son voyage. Le tien est toujours sur ce téléphone.</p><button id="lienR">Revenir à mon voyage</button>';return}
  if(!pasRelie({vis:VIS,tk:TK,recette:!!window.RECETTE,sk:skReel(),recu:!!LS.get("ion27:recu:"+TK)})){B.innerHTML="";return}
  /* aucun voyage sur ce téléphone : c'est tout l'accueil (voyages-mon-accueil.js pose « accR ») */
  /* « Nos voyages en mer » : rien à dire du « programme d'origine », qui n'y est pas montré */
  const rien=document.documentElement.classList.contains("accR"),passes=document.documentElement.classList.contains("accP");
  if(!$("lienF")||B.dataset.acc!==String(rien)+passes){B.dataset.acc=String(rien)+passes;
    B.innerHTML=(lienDit()?'<p role="status">'+LIENDIT+'</p>':'')+(rien?'<h1>Où partons-nous&nbsp;?</h1><p>Le skipper t\'a envoyé un lien ? Colle-le ici.</p>':passes?'<p>Le skipper t\'a envoyé un lien ? Colle-le ici.</p>':'<p><b>Tu n\'es pas relié à l\'équipage.</b> Tu vois le programme d\'origine, sans les changements du skipper, les résas ni les annonces.</p>')+'<p id="lienOff">Il faudra du réseau pour rejoindre.</p><button id="lienB">'+(rien?"Coller mon lien d\'invitation":"Coller mon lien")+'</button><form id="lienF" hidden><input name="l" placeholder="https://…#k=…" autocomplete="off" aria-label="Mon lien d\'invitation"><button>Rejoindre</button></form>'}
  $("lienOff").hidden=navigator.onLine!==false}
/* un lien collé sur l'accueil et pas encore envoyé : une nouvelle version ne doit pas recharger la page dessous (#485) */
function lienColle(){const f=$("lienF");return!!(f&&!f.hidden&&!$("splash").classList.contains("off")&&f.elements.l.value.trim())}
$("lienH").addEventListener("click",e=>{if(e.target.id==="lienR"){if(!typing()||confirm("Revenir à ton voyage ? Ta saisie en cours sera perdue."))lienRemet(false);return}
  if(e.target.id!=="lienB")return;const f=$("lienF");f.hidden=false;e.target.hidden=true;f.elements.l.focus()});
$("lienH").addEventListener("submit",e=>{e.preventDefault();rejoindre(e.target.elements.l.value)});
["online","offline"].forEach(t=>addEventListener(t,renderLien));
APRES_CREW.push(renderLien);renderLien();
/* le lien d'avant était faux, et rien n'a changé ici : le dire une fois. Sans voyage d'avant, c'est écrit au-dessus du champ (#282). */
if(SS.get("ion27:lienfaux")==="garde"){SS.set("ion27:lienfaux",null);setTimeout(()=>toast("Ce lien ne mène à aucun voyage : il a sans doute été coupé. Tu gardes ton voyage.",9000),600)}

/* ---------- accueil : invitation, à faire et nouveautés ----------
   Les calculs sont dans core.js (accInvite, rubriques, nouveautes). Les éléments déjà vus sont gardés sur le
   téléphone par identifiant (ion27:vu:<clé>), pas par date : un ajout parti hors ligne arrive avec une
   vieille date et serait manqué. Rien pour le visiteur ni sans prénom, ni avant d'avoir tout reçu. */
const vuKey=()=>"ion27:vu:"+TK;
const vuGet=()=>{try{const v=JSON.parse(LS.get(vuKey()));return Array.isArray(v)?v:null}catch(_){return null}};
const vuTout=()=>({ideas:DATA.ideas,docs:DATA.docs,polls:DATA.polls,notes:DATA.notes});
/* on ajoute sans rien oublier : une idée écartée puis remise n'est pas une nouveauté */
const vuSet=()=>LS.set(vuKey(),JSON.stringify([...new Set([...(vuGet()||[]),...vuIds(vuTout())])]));
const VUL={ideas:n=>n+(n>1?" idées":" idée"),docs:n=>n+(n>1?" résas":" résa"),polls:n=>n+(n>1?" votes":" vote"),notes:n=>n+(n>1?" notes":" note")};
let VUO=false; /* liste des nouveautés dépliée */
/* L'accueil (#586) : « Me préparer » ouvre les rubriques (nav.js) ; restent ici « Qui es-tu ? », les nouveautés et, pour le
   skipper d'un voyage vide, ses trois gestes. Tout se dessine d'un coup avec ce que le téléphone sait ; à la réception,
   seules les pastilles et les nouveautés s'ajoutent : rien ne change de place (#420). */
/* les rubriques de « Me préparer » avec leurs petits textes (rubriques() dans core.js) */
function prepListe(){const p=PHASE(),recu=!VIS&&p!=="after"&&["crew","docs","polls","ideas","notes"].every(c=>GOT[c]);
  return rubriques({phase:p,joursAvant:joursAvant(departVoyage(),Date.now()),vis:VIS,votes:recu?votesADonner():0,equipage:GOT.crew?DATA.crew.length:0,
    sac:!VIS&&sansPrenom(ME,GOT.crew,DATA.crew)?null:[SAC.filter(x=>sacGet().includes(x.id)).length,SAC.length]})}
const votesADonner=()=>PHASE()!=="trip"?DATA.polls.filter(x=>!x.closed&&!(x.votes&&x.votes[ME]!=null)).length:0;
function renderTodo(){const B=$("todoH");if(!B)return;const p=PHASE();ctaJour();
  const r=document.querySelector("#duoH .rem");if(r)r.hidden=VIS||!TK;
  if(!TK&&!VIS){B.innerHTML="";return}
  const qui=!VIS&&sansPrenom(ME,GOT.crew,DATA.crew),recu=!qui&&!VIS&&p!=="after"&&["crew","docs","polls","ideas","notes"].every(c=>GOT[c]);
  let N=[],h="",votes=0;
  if(recu){
    votes=votesADonner();
    let vu=vuGet();if(!vu){vuSet();vu=vuGet()||[]}
    N=nouveautes(vuTout(),vu,ME)}
  const vide=accVide(),skVide=vide&&ISSK;
  if(skVide)ctaPhase();
  const L=(qui?[{k:"qui",i:"👋",t:"Qui es-tu ?"}]:[]).concat(skVide?[{k:"escales",i:"🗺️",t:"Ajouter des escales"},{k:"inviter",i:"👥",t:"Inviter l'équipage"},{k:"photo",i:"🖼️",t:"Choisir une photo"}]:[]);
  const par=Object.keys(VUL).map(c=>[c,N.filter(x=>x.c===c).length]).filter(x=>x[1]),
    detail="Depuis ta dernière visite : "+par.map(([c,n])=>VUL[c](n)).join(", ");
  const bouton=x=>'<button data-todo="'+x.k+'"><i>'+x.i+'</i><b>'+x.t+'</b></button>';
  const pastille=N.length?'<button class="neuf" data-todo="vu" aria-expanded="'+VUO+'" aria-label="'+esc(detail)+'">🆕 '+N.length+(N.length>1?" nouveautés":" nouveauté")+'</button>':"";
  if(N.length&&VUO)h='<div class="vul"><span>'+esc(detail)+'</span>'+N.slice(0,12).map(x=>'<button data-vu="'+x.c+'" data-id="'+esc(x.id)+'"><b>'+esc(x.t)+'</b>'+(x.by?' <span>'+esc(mName(x.by))+'</span>':'')+'</button>').join("")+(N.length>12?'<span>et '+(N.length-12)+' de plus</span>':'')+'<button data-todo="ok">OK, vu</button></div>';
  h=pastille+h+(vide&&!ISSK?'<p class="attente">Le skipper prépare le programme.</p>':"")+(L.length?'<div class="pas">'+L.map(bouton).join("")+'</div>':"")+
    (skVide?"":'<button class="prep" data-todo="prep"><i aria-hidden="true">🧳</i><b>'+libPrep(p)+'</b>'+(votes?'<span class="cnt" aria-label="'+votes+(votes>1?" votes":" vote")+' à donner">'+votes+'</span>':"")+'<em aria-hidden="true">›</em></button>');
  if(B.innerHTML!==h)B.innerHTML=h}
$("todoH").addEventListener("click",e=>{const v=e.target.closest("[data-vu]"),t=e.target.closest("[data-todo]"),dep=()=>{$("splash").classList.add("off")};
  if(v){const id=v.dataset.id,c=v.dataset.vu;
    if(c==="notes"){const n=DATA.notes.find(x=>x.id===id);if(n&&BY[n.s]){dep();openSheet(n.s)}}
    else if(c==="ideas"){dep();openIdea(id)}else goCrewTab(c);return}
  if(!t)return;const k=t.dataset.todo;
  if(k==="vu")VUO=!VUO;else if(k==="ok"){vuSet();VUO=false}
  else if(k==="escales"){const d=DAYS[1]||DAYS[0];enter();VENU=true;setDay(d.id);openDayEditor(d.id);syncHist();return} /* « retour » ramène à l'accueil */
  else if(k==="inviter"){shareLink(crewLink(),"Rejoins l'équipage : "+VOYAGE.nom);return}
  else if(k==="photo"){openSkipper(false);cvVa("c:slides");return}
  else if(k==="prep"){navPrepare();return}
  else if(k==="qui"){afterWho=null;openWho("court");return}
  renderTodo()});
/* comme le bouton de l'accueil (fermer y ramène), mais à la bonne rubrique */
/* de même pour une rubrique des Infos */
APRES_CREW.push(renderTodo);
/* l'accueil n'attend pas la première donnée pour montrer le carnet (#315) */
setTimeout(renderTodo);
function goCarnet(){const h=deLAccueil();if(ouvrePage("carnet")&&h)FROMHOME="info"}
function goCrewTab(t){$("goCrew").click();CT=t;renderCrew()}
