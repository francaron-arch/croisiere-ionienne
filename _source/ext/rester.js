//~ Rester une nuit de plus (#696) : le skipper remplace la journée qui vient par « On reste à … », voit avant de
//~ valider ce que ça change, et peut revenir comme avant. Les calculs sont dans core.js (resteDoc, resteBloque).
const RESTE_NON={ailleurs:"une escale sautée a été replacée depuis. Retire-la d'abord de son nouveau jour.",
  suite:"le lendemain est aussi sur place. Reviens d'abord sur lui."};
const PROCHE_MN=1.5; /* une sortie partant de ce mouillage, ou à moins de cette distance, est proposée cochée */
let RST=null;
const resteVeille=day=>DAYS[DAYS.findIndex(d=>d.id===day)-1];
function resteEmpeche(day,r){const i=DAYS.findIndex(d=>d.id===day);
  return resteBloque(r,DAYS.filter(d=>d.id!==day).map(d=>seqOf(d)),DAYS[i+1]&&DAYO[DAYS[i+1].id])}
/* le bouton de la carte d'une journée (skipper) : revenir si elle est sur place, rester sinon */
function resteBouton(day){if(!ISSK||resteRefus(day,joursVoyage(),VOYAGE.roles)==="premier")return"";
  if(resteActif(DAYO[day]))return'<button class="btn s sm skd skm" data-revenir="'+day+'" style="margin-top:8px">↩ Revenir comme avant</button>';
  const p=resteVeille(day),x=p&&BY[p.night];
  return x&&!resteDepuis(DAYO[day])?'<button class="btn sm skd skm" data-reste="'+day+'" style="margin-top:8px">'+ico("anchor")+' Rester à '+esc(x.short)+' une nuit de plus</button>':""}
/* ce dont dépend l'aperçu : changé ailleurs entre-temps, il se refait au lieu d'écrire */
const resteVu=day=>JSON.stringify(DAYS.map(d=>[d.id,seqOf(d),d.night]).concat([[dayKey(day)]]));
function openReste(day){if(!DAY[day]||!ISSK||progLock()||resteDepuis(DAYO[day]))return;
  const p=resteVeille(day),x=p&&BY[p.night];if(!x)return;
  const sorties=seqOf(DAY[day]).filter(id=>isAct(BY[id]));
  RST={day,ou:x.id,garde:new Set(sorties.filter(id=>BY[id].near===x.id||distNm([BY[id].la,BY[id].lo],[x.la,x.lo])<=PROCHE_MN))};
  S.sheetId=null;renderReste()}
/* les journées telles qu'elles seraient, sans rien écrire */
const resteEssai=()=>tryProg({},{[RST.day]:{seq:[RST.ou,...RST.garde],tl:[]}});
function renderReste(dit){const d=DAY[RST.day],x=BY[RST.ou],i=DAYS.findIndex(k=>k.id===d.id);
  let h;
  /* un autre skipper a validé pendant qu'on regardait : recommencer effacerait la journée d'avant */
  if(resteDepuis(DAYO[d.id]))h='<div class="edh sk"><h2>Déjà sur place '+esc(nomJour(d.id))+'</h2><p>Le programme vient de changer : ce jour-là, on reste déjà.</p></div><div class="edb"><button class="btn" data-a="rcancel">Compris</button></div>';
  else if(resteRefus(d.id,joursVoyage(),VOYAGE.roles)==="retour")
    h='<div class="edh sk"><h2>Impossible de rester '+esc(nomJour(d.id))+'</h2><p>Le bateau doit être rentré '+esc(nomJour(VOYAGE.roles.finNav))+' soir.</p></div><div class="edb"><p class="note">Pour un cas particulier, « Modifier la journée » reste possible.</p><button class="btn" data-a="rcancel">Compris</button></div>';
  else{
    const apres=resteEssai(),seq=seqOf(d),escales=seq.filter(id=>id!==RST.ou&&!isAct(BY[id])),sorties=seq.filter(id=>isAct(BY[id]));
    const idees=DATA.ideas.filter(q=>q.day===d.id&&!ideaInProg(q,PROG)).length;
    const nuit=x.type==="nuit"?", au mouillage":x.type==="port"?", au port":"";
    const suite=DAYS.slice(i+1).filter(k=>k.id!==VOYAGE.roles.dernier).map((k,n)=>{const a=apres[k.id],avant=dayLen(k),change=Math.abs(a.miles-avant)>=.05;
      return n&&!change&&!a.alerts.length?"":'<dt>'+esc(k.D)+'</dt><dd>'+(change?'<b>'+fmt(a.miles)+' MN</b> au lieu de '+fmt(avant):'inchangé, '+fmt(avant)+' MN')+(n?'':', horaires à revoir')+a.alerts.map(t=>'<br><span class="rsta">⚠ '+esc(t)+'</span>').join("")+'</dd>'}).join("");
    h='<div class="edh sk"><h2>On reste à '+esc(x.short)+' '+esc(nomJour(d.id))+' ?</h2></div><div class="edb">'+(dit?'<div class="note" role="alert">Le programme vient de changer : revois avant de valider.</div>':'')+
      '<dl class="rstl"><dt>Nuit de '+esc(nomJour(d.id))+'</dt><dd>'+esc(x.name)+nuit+'</dd>'+
      '<dt>Sautent</dt><dd>'+(escales.length?escales.map(id=>esc(BY[id].short)).join(", ")+'<br><small>Elles vont dans « Écartés ».</small>':'aucune escale')+'</dd>'+
      (sorties.length?'<dt>Sorties à garder</dt><dd>'+sorties.map(id=>'<label class="rstg"><input type="checkbox" data-garde="'+esc(id)+'"'+(RST.garde.has(id)?" checked":"")+'> '+esc(BY[id].short)+'</label>').join("")+'</dd>':'')+
      suite+(idees?'<dt>Idées datées</dt><dd>'+idees+', elles restent ce jour-là</dd>':'')+'</dl>'+
      '<p class="note">La journée s\'appellera « On reste à '+esc(x.short)+' », sans horaires.'+(joursLongs().length&&[VOYAGE.roles.avantLongues,...joursLongs()].includes(d.id)?" L'option longue disparaît pour tout le monde.":'')+'</p>'+
      '<div class="acts"><button type="button" class="btn s" data-a="rcancel">Annuler</button><button type="button" class="btn skm" data-a="rok">On reste</button></div></div>';
    RST.vu=resteVu(d.id)}
  $("shB").innerHTML=h;$("sheet").classList.add("on");$("scrim").classList.add("on")}
function resteValider(){if(!RST||!ISSK||progLock())return;const{day,ou}=RST,d=DAY[day],x=BY[ou];
  if(!x){closeSheet();return}
  if(resteDepuis(DAYO[day])){renderReste();return}
  if(RST.vu!==resteVu(day)){renderReste(true);return}
  const gardees=[...RST.garde].filter(id=>seqOf(d).includes(id)),ailleurs=DAYS.filter(k=>k.id!==day).map(k=>seqOf(k));
  /* escales (et sorties non gardées) qui ne seront plus dans aucune journée */
  const sortis=seqOf(d).filter(id=>id!==ou&&!gardees.includes(id)&&!ailleurs.some(s=>s.includes(id)));
  progRetour(day,resteDoc(DAYO[day],ou,x.short,gardees,sortis,now()));
  RST=null;closeSheet();toast("On reste à "+x.short+(navigator.onLine?"":" : ce sera envoyé au retour du réseau"));setTimeout(()=>setDay(day),120)}
/* la journée entière est remplacée : il faut du réseau et un programme à jour, comme pour « Annuler » */
function resteRevenir(day){const r=resteActif(DAYO[day]);if(!r||!ISSK||progLock())return;
  if(!navigator.onLine||!FRESH.prog||!FRESH.days){toast("Il faut du réseau pour revenir comme avant",5000);return}
  const non=resteEmpeche(day,r);if(non){toast("Impossible : "+RESTE_NON[non],7000);return}
  if(!confirm("Revenir comme avant "+nomJour(day)+" ?"))return;
  const o=DAYO[day].ordre;progRetour(day,{...packDay(r.avant),...(o?{ordre:o}:{})});
  toast("C'est comme avant");setTimeout(()=>setDay(day),120)}
$("shB").addEventListener("click",e=>{const b=e.target.closest('[data-a="rok"],[data-a="rcancel"]');if(!b)return;
  if(b.dataset.a==="rok")resteValider();else{RST=null;closeSheet()}});
$("shB").addEventListener("change",e=>{const id=e.target.dataset&&e.target.dataset.garde;if(!id||!RST)return;
  if(e.target.checked)RST.garde.add(id);else RST.garde.delete(id);renderReste(RST.vu!==resteVu(RST.day))});
