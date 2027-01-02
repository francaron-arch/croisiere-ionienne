//~ Mode skipper : édition des fiches et des journées, branchements.
/* ---------- mode skipper : édition ---------- */
/* sur un autre voyage, les photos d'accueil de l'appli ne sont pas proposées pour un lieu (#549) */
const PHK=()=>Object.keys(PH).filter(k=>typeof CO==="undefined"||!(coAutre()?COSL.some(x=>x[0]===k):k==="fond"));
const F_NAV=[["name","Nom"],["short","Nom court (sur la carte)"],["when","Quand (ex. Me · 11:30)"],["pitch","En une phrase",2],["desc","Description",4],["moor","Mouillage & fonds",3],["serv","Sur place",2],["tip","Le bon plan",2],["warn","À vérifier",2],["navily","Lien Navily (https://www.navily.com/…)"]];
const F_ACT=[["name","Nom"],["short","Nom court (sur la carte)"],["when","Quand (ex. Me · 07:00)"],["dur","Durée"],["dist","Distance"],["dplus","Dénivelé"],["pitch","En une phrase",2],["desc","Description",4],["from","Départ",2],["need","À prévoir",2],["tip","Le bon plan",2],["warn","À vérifier",2]];
const F_RESTO=[["name","Nom"],["short","Nom court (sur la carte)"],["when","Quand (ex. Ma · 20:30)"],["pitch","En une phrase",2],["desc","Description",4],["from","Accès, réservation",2],["tip","Le bon plan",2],["warn","À vérifier",2]];
let EDR=null;
function skTop(id){return ISSK&&!S.editing?'<div class="skbar"><button class="btn sm skm" data-edit="'+id+'">✎ Modifier cette fiche</button></div>':''}
function dayOf(id){const d=DAYS.find(d=>seqOf(d).includes(id));return d?d.id:(BY[id]&&BY[id].day)||VOYAGE.roles.parDefaut}
function openEditor(id,draft){
  if(progLock())return;
  const base=draft||(id?{...BY[id]}:null);if(!base)return;quitNew();EDR={id,o:base,isNew:!BY[id]};S.editing=true;S.sheetId=id;
  const o=base,A=ACT_T.includes(o.type),R=o.type==="resto",F=R?F_RESTO:A?F_ACT:F_NAV,types=A?ACT_T:NAV_T,curD=o._day||(BY[o.id]?dayOf(o.id):(o.day||VOYAGE.roles.parDefaut)); /* _day : jour déjà choisi, à garder au retour de « Déplacer sur la carte » (#325) */
  const ta=(k,l,r)=>'<label>'+esc(l)+(r?'<textarea name="'+k+'" rows="'+r+'">'+esc(o[k]||"")+'</textarea>':'<input name="'+k+'" value="'+esc(o[k]||"")+'">')+'</label>';
  let h='<div class="edh sk"><h2>'+(EDR.isNew?"Nouveau spot":"Modifier la fiche")+'</h2><p>'+(EDR.isNew?"Il apparaîtra sur la carte et dans la journée choisie.":"Les changements sont visibles par tout l'équipage dès l'enregistrement.")+'</p></div><div class="edb"><form class="frm" id="edF">';
  /* un resto n'a ni « Niveau » ni « Jour » à côté de « Type » : la liste prend toute la ligne, sans rangée à deux colonnes (#331) */
  const typeSel='<label>Type<select name="type">'+types.map(t=>'<option value="'+t+'"'+(o.type===t?" selected":"")+'>'+esc(TY[t].l)+'</option>').join("")+'</select></label>';
  h+=R?typeSel:'<div class="r2">'+typeSel+(A?'<label>Niveau<select name="lvl">'+["","Facile","Moyen","Sportif"].map(l=>'<option'+(o.lvl===l?" selected":"")+'>'+l+'</option>').join("")+'</select></label>':'<label>Jour<select name="day">'+DAYS.map(d=>'<option value="'+d.id+'"'+(curD===d.id?" selected":"")+'>'+esc(d.d)+'</option>').join("")+'</select></label>')+'</div>';
  /* activités et restos : « Jour » est sur la ligne suivante, une seule fois (un second champ serait ignoré, #325) */
  if(A)h+='<div class="r2"><label>Jour<select name="day">'+DAYS.map(d=>'<option value="'+d.id+'"'+(curD===d.id?" selected":"")+'>'+esc(d.d)+'</option>').join("")+'</select></label><label>Depuis l\'escale<select name="near"><option value="">—</option>'+STOPS.map(s=>'<option value="'+s.id+'"'+(o.near===s.id?" selected":"")+'>'+esc(s.short)+'</option>').join("")+'</select></label></div>';
  F.forEach(f=>{h+=ta(f[0],f[1],f[2]);if(f[0]==="navily")h+='<button type="button" class="btn s sm" data-navily>🔎 Chercher sur Navily (par Google), puis coller l’adresse ici</button>'});
  h+='<label class="cb"><input type="checkbox" name="star"'+(o.star?" checked":"")+'> ★ Incontournable</label>';
  const phs=PHK();h+='<label>Photo<select name="ph"><option value="">Aucune</option>'+phs.map(k=>'<option value="'+k+'"'+(o.ph===k?" selected":"")+'>'+esc(PH[k].c||k)+'</option>').join("")+'<option value="url"'+(o.ph&&!PH[o.ph]?" selected":"")+'>Lien vers une image…</option></select></label><label>Lien de l\'image (https://…)<input name="phu" value="'+esc(o.ph&&!PH[o.ph]?o.ph:"")+'" placeholder="Seulement si « Lien vers une image »"></label>';
  h+='<button type="button" class="btn s sm" data-edph>🖼️ Photos libres autour du lieu</button><div id="edPh"></div>';
  h+='<div class="note" style="margin:0">Position : '+o.la.toFixed(4)+' N, '+o.lo.toFixed(4)+' E <button type="button" class="btn s sm" data-a="move" style="margin-left:8px">Déplacer sur la carte</button></div>';
  h+='<div class="acts"><button type="button" class="btn s" data-a="cancel">Annuler</button><button class="btn">Enregistrer</button></div>'+(EDR.isNew?'':id===VOYAGE.roles.base?'<p class="hint2">La base ne se supprime pas : le bateau en part et y revient. Pour partir d\'ailleurs, change son nom et déplace-la sur la carte.</p>':'<button type="button" class="btn d" data-a="del">Supprimer ce spot</button>')+'</form></div>';
  $("shB").innerHTML=h;$("sheet").classList.add("on");$("scrim").classList.add("on");$("sheet").scrollTop=0}
/* « Type » change de ou vers « Resto & bar » : le formulaire se redessine avec les cases du nouveau type (#384).
   Ce qui est tapé suit dans le brouillon ; les cases qui disparaissent gardent leur valeur. La photo et son
   lien sont reposés tels quels : « Lien vers une image » sans lien, ou « Aucune », ne se devinent pas.
   Une photo du téléphone en préparation serait perdue : le type attend. */
function typeChange(sel){if(!EDR)return;const avant=EDR.choisi||EDR.o.type; /* rando, visite, point de vue : rien à redessiner, mais le choix se retient */
  if((sel.value==="resto")===(EDR.o.type==="resto")){EDR.choisi=sel.value;return}
  if($("edF").querySelector(".acts .btn:not(.s)").disabled){sel.value=avant;toast("La photo se prépare : change le type juste après");return}
  const e=$("edF").elements,ph=e.ph.value,phu=e.phu.value,photos=[...e.ph.options];
  const d=readEditor(),{id,isNew,afterDay,fromIdea}=EDR,y=$("sheet").scrollTop;d.id=id;SALE=true;
  openEditor(isNew?null:id,d);Object.assign(EDR,{id,isNew,afterDay,fromIdea});spotSuite();
  const n=$("edF").elements;photos.forEach(o=>{if(![...n.ph.options].some(x=>x.value===o.value))n.ph.add(new Option(o.text,o.value),1)});n.ph.value=ph;n.phu.value=phu;n.ph.dispatchEvent(new Event("change"));
  $("sheet").scrollTop=y;n.type.focus({preventScroll:true})}
function readEditor(){const f=$("edF"),fd=new FormData(f),o={...EDR.o};
  ["type","lvl","near",...F_ACT.map(x=>x[0]),...F_NAV.map(x=>x[0])].forEach(k=>{if(f.elements[k])o[k]=String(fd.get(k)||"").trim()});
  o.star=fd.get("star")?1:0;const ph=fd.get("ph");o.ph=ph==="url"?String(fd.get("phu")||"").trim():ph;o._day=fd.get("day");return o}
function saveEditor(){if(!EDR)return;const jour=EDR.afterDay,o=readEditor(),id=EDR.id||("u"+rid(8)),day=o._day;delete o._day;delete o.id;
  if(!o.name){toast("Il faut un nom");return}
  const A=ACT_T.includes(o.type);
  /* adresses tapées à la main : gardées telles que les filtres les reliront, ou refusées avec un message (#385) */
  if(!A&&o.type!=="resto"){const u=lienSaisi(o.navily);if(u===null){lienRefuse($("edF").elements.navily);return}o.navily=u}
  if($("edF").elements.ph.value==="url"){ /* les autres choix (photo du téléphone comprise) sont des repères, pas des adresses */const u=lienSaisi(o.ph);if(u===null){lienRefuse($("edF").elements.phu);return}o.ph=u}
  const keys=["type","name","short","when","pitch","desc","star","ph","la","lo",...(A?["dur","dist","dplus","lvl","from","need","near"]:["moor","serv","navily"]),"tip","warn"];
  const patch={};keys.forEach(k=>{if(o[k]!==undefined)patch[k]=o[k]});
  /* rien de lisible avant, case laissée vide : ne pas écraser ce que la base garde (#385) */
  ["navily","ph"].forEach(k=>{if(!patch[k]&&!(BY[id]&&BY[id][k]))delete patch[k]});patch.day=A&&o.day==="long"?"long":day;
  if(!A&&patch.type!==(EDR.o.type))patch.type=o.type;
  const intacte=jour&&jour.base===dayKey(jour.id); /* avant mes écritures : personne d'autre n'a touché à la journée ouverte (#159) */
  progSet("prog",id,patch);
  const cur=dayOf(id);/* un lieu déjà dans la journée choisie (jour sur place, #696) ne quitte pas la veille */
  if((EDR.isNew||cur!==day)&&!seqOf(DAY[day]).includes(id)){const nd=DAY[day];const seqN=seqOf(nd).filter(x=>x!==id).concat([id]);const upd={[day]:seqN};
    /* un lieu présent dans plusieurs journées (jour sur place) n'est retiré d'aucune */
    if(!EDR.isNew&&DAY[cur]&&cur!==day&&DAYS.filter(k=>seqOf(k).includes(id)).length<2)upd[cur]=seqOf(DAY[cur]).filter(x=>x!==id);
    for(const d in upd)progSet("days",d,{seq:upd[d]})}
  if(EDR.fromIdea){keepLinked(EDR.fromIdea);ST.upd("ideas",EDR.fromIdea,{prog:id});if(window.DBG)DBG.log("idée ajoutée au programme","type:"+patch.type,"jour:"+patch.day)}
  S.editing=false;EDR=null;toast("Enregistré");
  setTimeout(()=>{applyProg();if(jour){if(intacte)jour.base=dayKey(jour.id);if(jour.id===day&&!jour.seq.includes(id))jour.seq.push(id);backToDay(jour)}else if(BY[id])openSheet(id)},80)}
/* Nouveau spot créé depuis une journée en cours de modification : on revient à cette journée, avec
   ce qui y était déjà changé (#139). Fermer redemandera, tant qu'elle n'est pas enregistrée. */
function backToDay(dd,sale=true){EDR=null;DED=dd;S.editing=true;S.sheetId=null;SALE=sale;renderDayEditor()}
/* La nuit sort du programme (spot supprimé ou retiré) : la pause bain qui lui avait cédé la place
   la reprend, sinon la journée resterait sans mouillage. Écrit les types, rend la journée concernée
   et les nuits « sorties de la journée » qu'il faut y remettre. */
function nightFix(id){
  const back=nightsBack(DAYS.map(d=>seqOf(d)),id,x=>BY[x]&&BY[x].type,x=>STOPS0.some(s=>s.id===x&&s.type==="nuit")||allIdeas().some(i=>i.prog===x&&i.stop==="nuit"),
    DAY[BY[id]&&BY[id].day]&&seqOf(DAY[BY[id].day]),x=>BY[x]?BY[x].rep:PROG[x]&&PROG[x].rep,x=>!!(PROG[x]&&PROG[x]._del));
  back.forEach(x=>progSet("prog",x,{type:"nuit"}));
  return{d:DAYS.find(q=>seqOf(q).includes(id))||DAY[BY[id]&&BY[id].day],lost:back.filter(x=>!DAYS.some(q=>seqOf(q).includes(x)))}}
function putBack(d,seq,lost){const orig=(DAYS0.find(q=>q.id===d.id)||{});
  lost.forEach(x=>{seq=restoreSeq(seq,x,orig.seq||orig.stops||[],y=>!!BY[y]&&NAV_T.includes(BY[y].type),null,true)||seq.concat(x)});return seq}
function delEditor(){if(!confirm("Supprimer « "+EDR.o.name+" » du programme ? Tu pourras le remettre (Idées, « Écartés »)."))return;const id=EDR.id;
  const{d,lost}=nightFix(id);
  if(d&&lost.length)progSet("days",d.id,{seq:putBack(d,seqOf(d).filter(x=>x!==id),lost)});
  const idee=!!(PROG[id]&&PROG[id].prop)||allIdeas().some(i=>i.prog===id);
  progSet("prog",id,{_del:true});S.editing=false;EDR=null;closeSheet();toast(idee?"Spot supprimé : l'idée est de nouveau proposée":"Spot supprimé : il est dans « Écartés »")}
/* ---------- poser un point sur la carte (#333) ----------
   Par défaut : une épingle visible, qu'on glisse ou qu'on repose en touchant la carte, puis « Placer ici ».
   o.at : position actuelle ; o.seed : position proposée, qu'il faut confirmer par un geste ; sans l'une ni
   l'autre, pas d'épingle avant le premier toucher. o.direct : un seul toucher (recherche autour d'un point,
   son épingle se déplace après coup).
   back : rouvre le formulaire d'où l'on vient si on renonce à placer (#158). */
function startPlacing(msg,cb,back,o={}){const pt=o.at||o.seed||null;
  placeT0=0;placeAvant=null; /* rien ne se garde d'un placement à l'autre */
  S.placing={cb,back:back||(S.placing&&S.placing.back),msg,direct:!!o.direct,pt,pret:!!o.at};
  $("placeB").classList.add("on");$("placeB").classList.toggle("pose",!o.direct);$("app").classList.toggle("pose",!o.direct);$("placeOk").hidden=!!o.direct;
  placeBar();svg.classList.add("placing");closeSheetRaw();syncVue();
  if(pt)goV(placeView(Math.min(S.vb.w,o.at?3:5)));else draw()}
function endPlacing(){S.placing=null;S.finPose=Date.now();$("placeB").classList.remove("on","pose");$("app").classList.remove("pose");svg.classList.remove("placing");syncVue();draw()}
function closeSheetRaw(){$("sheet").classList.remove("on");if(!$("infoP").classList.contains("on")&&!$("crewP").classList.contains("on"))$("scrim").classList.remove("on")}
function placeBar(){const p=S.placing;$("placeT").textContent=p.pt&&!p.direct?"Glisse l'épingle ou touche la carte":p.msg;$("placeOk").disabled=!p.pret}
/* la vue qui met l'épingle au milieu de ce qui reste au-dessus de la barre */
function placeView(w){const[W,H]=size(),q=P(S.placing.pt[0],S.placing.pt[1]),k=w/W;return{x:q[0]-W/2*k,y:q[1]-(H-$("placeB").offsetHeight)/2*k,w}}
/* la pointe de l'épingle, en pixels dans la carte ; null sans épingle */
function placeXY(){const p=S.placing;if(!p||!p.pt||!S.vb)return null;const q=P(p.pt[0],p.pt[1]),k=S.vb.w/size()[0];return[(q[0]-S.vb.x)/k,(q[1]-S.vb.y)/k]}
/* cx, cy : position à l'écran */
function placeMove(cx,cy){if(!S.placing)return; /* Échap en plein glissement */const r=svg.getBoundingClientRect(),k=S.vb.w/size()[0],x=S.vb.x+(cx-r.left)*k,y=S.vb.y+(cy-r.top)*k;
  S.placing.pt=carteLL(x,y).map(n=>+n.toFixed(5));S.placing.pret=true;placeBar();draw()}
function placeDone(){const p=S.placing;if(!p||!p.pret||!p.pt)return;endPlacing();p.cb(p.pt[0],p.pt[1])}
/* un toucher sur la carte. On garde ce qu'il y avait avant : un double toucher zoome et ne doit rien déplacer */
let placeT0=0,placeAvant=null;
function placeAt(e){const p=S.placing;if(Date.now()-placeT0>500)placeAvant={pt:p.pt,pret:p.pret};placeT0=Date.now();placeMove(e.clientX,e.clientY);if(p.direct)placeDone()}
/* l'épingle saisie : ce qu'on avait avant un toucher ancien ne doit plus revenir par un double toucher */
function placeSaisie(){if(Date.now()-placeT0>500)placeAvant=null}
function placeUndo(){if(!S.placing||S.placing.direct||!placeAvant)return;Object.assign(S.placing,placeAvant);placeBar()}
function placeMk(toS){const p=S.placing;if(!p||!p.pt||p.direct)return"";const q=toS(p.pt[0],p.pt[1]);
  return'<g class="plpin" style="cursor:grab;pointer-events:all" aria-label="Épingle, à faire glisser"><circle cx="'+q[0]+'" cy="'+(q[1]-28)+'" r="24" style="fill:transparent"/>'+pinSvg(q)+'</g>'}
/* après « Placer ici », la ligne Position du formulaire reste à l'écran */
function voirPosition(sel){const b=$("shB").querySelector(sel);if(b)b.closest(".note").scrollIntoView({block:"center"})}

/* éditeur de journée */
let DED=null;
/* Ce que la journée contient en ce moment. Comparé à son contenu à l'ouverture de l'éditeur, pour ne
   pas écraser sans le dire ce qu'un autre skipper vient d'enregistrer (#159). Hors ligne des deux côtés,
   rien ne peut le voir : la dernière écriture arrivée gagne. */
function dayKey(id){const d=DAY[id];return JSON.stringify([d.t,d.tl,seqOf(d)])}
/* L'avertissement : la version de l'autre en quelques lignes, et les deux choix. */
function conflitJour(){const d=DAY[DED.id];
  return'<div class="note" id="dayC" role="alert"><b>Un autre skipper vient de modifier cette journée.</b><br>Sa version : '+esc(d.t)+d.tl.map(r=>'<br>'+esc(r[0])+" "+esc(r[1])).join("")+'<br>'+esc(seqOf(d).map(x=>BY[x]&&BY[x].name).filter(Boolean).join(" → "))+'</div><div class="acts"><button type="button" class="btn s" data-a="dtheirs">Garder la sienne</button><button type="button" class="btn" data-a="dmine">Écraser avec la mienne</button></div>'}
function openDayEditor(id){const d=DAY[id];if(!d||progLock())return;if(S.long&&LONGD[id]){toast("Désactive l'option longue pour modifier cette journée");return}
  DED=DED&&DED.id===id?DED:{id,t:d.t,tl:d.tl.map(x=>x.slice()),seq:seqOf(d).slice(),base:dayKey(id)};quitNew();S.editing=true;S.sheetId=null;renderDayEditor()}
function renderDayEditor(){const d=DAY[DED.id];
  let h='<div class="edh sk"><h2>'+esc(d.D)+'</h2><p>Titre, horaires et ordre des étapes. Les distances sont recalculées ; un trajet nouveau contourne la terre, à titre indicatif.</p></div><div class="edb"><form class="frm" id="dayF">';
  h+='<label>Titre de la journée<input name="t" value="'+esc(DED.t)+'"></label>';
  h+='<label>Déroulé</label><div class="tlE">'+DED.tl.map((r,i)=>'<div><input data-tl="'+i+'" data-c="0" value="'+esc(r[0])+'" aria-label="Heure"><input data-tl="'+i+'" data-c="1" value="'+esc(r[1])+'" aria-label="Quoi"><button type="button" data-a="tlDel" data-i="'+i+'" aria-label="Supprimer la ligne">✕</button></div>').join("")+'</div><button type="button" class="btn s sm" data-a="tlAdd">＋ Ajouter une ligne</button>';
  h+='<label style="margin-top:8px">Escales et activités, dans l\'ordre</label><div class="seqL">'+DED.seq.map((x,i)=>{const o=BY[x];if(!o)return"";const A=isAct(o);return'<div style="--c:'+stopCol(o)+'"><i class="'+(A?"a":"")+'"></i><b>'+esc(o.name)+'</b><button type="button" data-a="up" data-i="'+i+'" aria-label="Monter"'+(i?"":" disabled")+'>↑</button><button type="button" data-a="dn" data-i="'+i+'" aria-label="Descendre"'+(i<DED.seq.length-1?"":" disabled")+'>↓</button><button type="button" data-a="rm" data-i="'+i+'" aria-label="Retirer de la journée">✕</button></div>'}).join("")+'</div>';
  const others=ALL.filter(o=>!DED.seq.includes(o.id)&&o.day!=="long").sort((a,b)=>a.name.localeCompare(b.name,"fr"));
  h+='<div class="addf" style="margin:4px 0 0"><select id="addSel" aria-label="Ajouter un spot existant"><option value="">Ajouter un spot existant…</option>'+others.map(o=>'<option value="'+o.id+'">'+esc(o.name)+' ('+esc(TY[o.type].l)+')</option>').join("")+'</select><button type="button" class="btn s" data-a="seqAdd">Ajouter</button></div><button type="button" class="btn s sm" data-a="newSpot">＋ Nouveau spot : chercher ou placer</button>';
  h+=(DED.vu?conflitJour():'<div class="acts"><button type="button" class="btn s" data-a="dcancel">Annuler</button><button class="btn">Enregistrer</button></div>')+(DAYO[DED.id]&&(DAYO[DED.id].t||DAYO[DED.id].tl||DAYO[DED.id].seq)?'<button type="button" class="btn d" data-a="dreset">Revenir au programme d\'origine</button>':'')+'</form></div>';
  $("shB").innerHTML=h;$("sheet").classList.add("on");$("scrim").classList.add("on")}
function syncDayInputs(){document.querySelectorAll("#dayF [data-tl]").forEach(inp=>{DED.tl[+inp.dataset.tl][+inp.dataset.c]=inp.value});const t=document.querySelector('#dayF [name="t"]');if(t)DED.t=t.value}
function saveDay(){if(!DED)return;syncDayInputs();const id=DED.id,seq=DED.seq.filter(x=>BY[x]);
  if(dayKey(id)!==DED.base){DED.vu=dayKey(id);SALE=true;renderDayEditor();$("dayC").scrollIntoView({block:"center"});return}
  const avant=seqOf(DAY[id]),venus=[];
  progSet("days",id,packDay({t:DED.t.trim()||DAY[id].t,tl:DED.tl.filter(r=>r[0].trim()||r[1].trim()).map(r=>[r[0].trim(),r[1].trim()]),seq}));
  /* seules les escales ajoutées à cette journée quittent les autres : la base, commune à plusieurs jours, y reste (#275, #465). Une écriture par journée. */
  seq.forEach(x=>{const o=BY[x];if(!avant.includes(x)&&x!==VOYAGE.roles.base&&!DAYS.some(q=>resteDepuis(DAYO[q.id])&&(DAYO[q.id].reste||{}).ou===x)&&o.day!==id&&o.day!=="long"){venus.push(x);progSet("prog",x,{day:id})}});
  DAYS.forEach(d=>{if(d.id===id)return;const reste=seqOf(d).filter(y=>!venus.includes(y));if(reste.length<seqOf(d).length)progSet("days",d.id,{seq:reste})});
  DED=null;S.editing=false;closeSheet();toast("Journée enregistrée");setTimeout(()=>setDay(id),120)}
function resetDay(id){const o=DAYS0.find(q=>q.id===id),ideas=allIdeas();
  const r=dayReset(o.seq||o.stops,seqOf(DAY[id]),DAYS.filter(d=>d.id!==id).map(d=>seqOf(d)),x=>ideas.some(i=>i.prog===x),
    x=>BY[x]&&BY[x].type,x=>(STOPS0.find(s=>s.id===x)||{}).type);
  r.drop.forEach(x=>progSet("prog",x,{_del:true}));r.nights.forEach(x=>progSet("prog",x,{type:"nuit"}));
  progRetour(id)}
function onSheetEdit(e){const t=e.target.closest("[data-edit],[data-a],[data-eday]");if(!t)return false;
  if(t.dataset.edit){openEditor(t.dataset.edit);return true}
  if(t.dataset.eday){openDayEditor(t.dataset.eday);return true}
  const a=t.dataset.a;
  if(EDR&&$("edF")){if(a==="cancel"){if(!(EDR.afterDay&&SALE==="jour")&&!quitSheet())return true;if(EDR.afterDay){backToDay(EDR.afterDay,!!EDR.afterDay.touchee);return true}const id=EDR.id;S.editing=false;EDR=null;if(BY[id])openSheet(id);else closeSheet();return true}
    if(a==="del"){delEditor();return true}
    if(a==="move"){const d=readEditor();d.id=EDR.id;const{isNew,afterDay,fromIdea}=EDR,rouvre=()=>{openEditor(isNew?null:d.id,d);Object.assign(EDR,{isNew,afterDay,fromIdea});spotSuite()}; /* d'où l'on vient : gardé en déplaçant */startPlacing("Touche la carte au nouvel endroit",(la,lo)=>{d.la=la;d.lo=lo;SALE=true;rouvre();voirPosition('[data-a="move"]')},rouvre,{at:[d.la,d.lo]});return true}}
  if(DED&&$("dayF")){syncDayInputs();const i=+t.dataset.i;
    if(a==="tlAdd")DED.tl.push(["",""]);else if(a==="tlDel")DED.tl.splice(i,1);
    else if(a==="up"&&i>0)[DED.seq[i-1],DED.seq[i]]=[DED.seq[i],DED.seq[i-1]];else if(a==="dn"&&i<DED.seq.length-1)[DED.seq[i+1],DED.seq[i]]=[DED.seq[i],DED.seq[i+1]];
    else if(a==="rm")DED.seq.splice(i,1);
    else if(a==="seqAdd"){const v=$("addSel").value;if(v)DED.seq.push(v)}
    else if(a==="newSpot"){const dd=DED;dd.touchee=!!SALE;openSpot(dd);return true}
    else if(a==="dmine"){DED.base=DED.vu;DED.vu=null;saveDay();return true} /* changée encore entre-temps : l'avertissement revient */
    else if(a==="dtheirs"){const j=DED.id;DED=null;SALE=false;S.editing=false;closeSheet();toast("Sa version est gardée");setDay(j);return true}
    else if(a==="dcancel"){if(!quitSheet())return true;DED=null;S.editing=false;closeSheet();return true}
    else if(a==="dreset"){if(confirm("Effacer tes modifications de cette journée ? Les escales retenues ce jour-là redeviennent des propositions.")){resetDay(DED.id);DED=null;S.editing=false;closeSheet()}return true}
    else return false;
    SALE=true;renderDayEditor();return true}
  return false}
function onSheetSubmit(e){if(e.target.id==="edF"){e.preventDefault();saveEditor()}else if(e.target.id==="dayF"){e.preventDefault();saveDay()}}

/* ---------- branchements ---------- */
/* un panneau qu'on a fait défiler : « Accueil » et la croix passent sur un bandeau (#471) */
document.addEventListener("scroll",e=>{const p=e.target;if(p.classList&&p.classList.contains("panel"))p.classList.toggle("defile",p.scrollTop>8)},true);
$("crewB").onclick=()=>openCrew();$("crX").onclick=()=>userClose("crew");
$("crewP").addEventListener("click",onCrewClick);$("crewP").addEventListener("submit",onCrewSubmit);
$("whoM").addEventListener("click",e=>{if((e.target.id==="whoX"||e.target===$("whoM"))&&!presBloque()){$("whoM").classList.remove("on");afterWho=null}});
$("whoM").addEventListener("submit",onCrewSubmit);
$("shB").addEventListener("submit",onSheetSubmit);
$("shB").addEventListener("change",e=>{if(e.target.name==="type"&&e.target.closest("#edF"))typeChange(e.target)});
$("placeOk").onclick=placeDone;
$("placeX").onclick=()=>{const back=S.placing&&S.placing.back;endPlacing();if(back)back();else if(DED)renderDayEditor();pinBar()};
document.documentElement.classList.toggle("isSk",ISSK);
/* Mises à jour : le service worker (sw.js) est revérifié à chaque retour sur l'appli et
   toutes les 30 min. Quand une nouvelle version prend la main, on recharge seulement si
   personne n'est en train de saisir ou d'éditer ; sinon elle s'affichera à la prochaine
   ouverture. « Forcer la mise à jour » du journal technique retélécharge la copie hors ligne. */
if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost")){
  const hadCtrl=!!navigator.serviceWorker.controller;let reloading=false;
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(!hadCtrl||reloading)return;
    if(window.DBG)DBG.ev("nouvelle version installée");
    /* typing : aussi un brouillon de carnet ou une saisie dont le panneau est fermé (#248) */
    const busy=S.editing||typing()||lienColle()||CNP==="wait"||document.querySelector(".panel.on:not(#rubP),#whoM.on,#nvM.on,#vyP.on")||(document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
    if(!busy){reloading=true;location.reload()}else toast("Nouvelle version prête : elle s'affichera à la prochaine ouverture")});
  /* à chaque ouverture : répare une copie hors ligne incomplète (fichiers manquants seulement) */
  navigator.serviceWorker.ready.then(reg=>{if(navigator.onLine&&reg.active)reg.active.postMessage({remplir:false})});
  /* Une mise à jour automatique ratée laisse une ligne au journal technique (#290). La raison vient du service
     worker, juste avant qu'il abandonne : la ligne s'écrit à son arrivée, même si l'échec a précédé « load ».
     S'il est coupé sans rien dire, son abandon l'écrit quand même. La page peut déjà être la nouvelle (réseau
     d'abord) : on dit ce qui n'a pas été refait, la copie, et la version à l'écran. */
  let dit=0,muet=false;const vus=new WeakSet();
  const gardee=()=>" · version à l'écran : "+(window.APPV||"?");
  const ratee=raison=>{dit=Date.now();console.warn((navigator.serviceWorker.controller?"mise à jour ratée : copie hors ligne non refaite, l'ancienne est gardée":"copie hors ligne non installée")+gardee()+" · raison : "+raison)};
  navigator.serviceWorker.addEventListener("message",e=>{if(e.data&&typeof e.data.majRatee==="string")ratee(e.data.majRatee)});
  /* le même service worker arrive par register() et par « updatefound » : suivi une seule fois */
  const suivre=w=>{if(!w||vus.has(w))return;vus.add(w);const debut=Date.now();let prete=w.state!=="installing";
    w.addEventListener("statechange",()=>{if(w.state!=="redundant"){prete=true;return}if(prete)return;
      /* le message et l'abandon arrivent par deux chemins : on laisse au premier le temps d'arriver */
      setTimeout(()=>{if(dit<debut-2000)ratee("inconnue")},500)})};
  addEventListener("load",()=>navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).then(reg=>{
    suivre(reg.installing);reg.addEventListener("updatefound",()=>suivre(reg.installing));
    /* recherche ratée alors que le téléphone se dit en ligne (réseau faible) : écrite une fois par ouverture */
    const up=()=>reg.update().catch(err=>{if(muet||!navigator.onLine||!reg.active)return;muet=true; /* sans copie installée, rien à mettre à jour */
      console.warn("recherche de mise à jour impossible"+gardee()+" · raison : "+(err&&err.message||err))});setInterval(up,30*60e3);
    document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")up()})}).catch(e=>console.warn("service worker",e)))}

