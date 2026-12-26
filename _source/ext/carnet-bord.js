//~ Carnet : le lieu noté avec une photo ou « On est là », et le livre de bord du skipper (#315).
/* ---------- le lieu ----------
   Lu seulement pendant la croisière, pour le jour même, et gardé seulement dans la zone des escales,
   arrondi. Toujours annoncé avant l'envoi, avec une case à décocher, et retirable ensuite. */
let CNGPS=null,CNGPSW=false,CNSANSPOS=false;
/* la case décochée reste décochée si Android ferme l'appli ; elle revient cochée après l'envoi */
const CNSP="ion27-sanslieu"+(window.RECETTE?"-rec":"");
try{CNSANSPOS=localStorage.getItem(CNSP)==="1"}catch(e){}
const cnSansLieu=v=>{CNSANSPOS=v;try{v?localStorage.setItem(CNSP,"1"):localStorage.removeItem(CNSP)}catch(e){}};
const cnEscales=()=>Object.values(BY).filter(o=>!isAct(o));
const cnDuMomentJ=day=>!!day&&day===cnAujourdhui();
const cnOu=p=>{const o=cnPres(p,cnEscales());return o?"près de "+(o.short||o.name):"en mer"};
/* rend {la,lo}, ou {non:true} (refusée, indisponible), ou {loin:true} (hors zone) */
function cnGeo(age=60000){return new Promise(fin=>{if(!navigator.geolocation)return fin({non:true});
  navigator.geolocation.getCurrentPosition(r=>{const p=cnPos({la:r.coords.latitude,lo:r.coords.longitude});
    fin(p&&cnDansZone(p,cnEscales().map(o=>[o.la,o.lo]))?p:{loin:true})},()=>fin({non:true}),{enableHighAccuracy:true,timeout:15000,maximumAge:age})})}
const cnGpsFrais=()=>CNGPS&&now()-CNGPS.t<120000;
function cnChercher(){if(CNGPSW||cnGpsFrais())return;CNGPSW=true;cnGeo().then(p=>{CNGPSW=false;CNGPS={...p,t:now(),jour:cnAujourdhui()};renderCrew()})}
/* la ligne de la feuille d'ajout */
function cnLieuFeuille(day){if(!cnDuMomentJ(day))return"";cnChercher();
  if(!CNGPS)return'<p class="hint2 cnpos">📍 Recherche de ta position…</p>';
  if(CNGPS.non)return'<p class="hint2 cnpos">📍 Position non disponible : aucun lieu ne sera noté.</p>';
  if(CNGPS.loin)return'<p class="hint2 cnpos">📍 Hors de la zone de la croisière : aucun lieu ne sera noté.</p>';
  return'<label class="cnpos"><input type="checkbox" name="pos"'+(CNSANSPOS?'':' checked')+'> 📍 Noter le lieu : '+esc(cnOu(CNGPS))+'</label>'}
/* ce qui est annoncé sous la feuille est ce qui part, même si le mot a pris plus de deux minutes */
const cnLieuAEnvoyer=day=>cnDuMomentJ(day)&&!CNSANSPOS&&CNGPS&&CNGPS.jour===day&&CNGPS.la!==undefined?{la:CNGPS.la,lo:CNGPS.lo}:null;
/* « On est là » (skipper) : un point de plus, rien n'est écrit dans le programme */
let CNICIW=false;
async function cnOnEstLa(){const day=cnAujourdhui();if(!ISSK||!day||CNICIW)return;CNICIW=true;toast("Recherche de ta position…",15000);
  const p=await cnGeo(0);CNICIW=false; /* « On est là » : la position de maintenant, jamais une ancienne */
  if(p.non){toast("Position non disponible : rien n'est noté",5000);return}
  if(p.loin){toast("Tu es hors de la zone de la croisière : rien n'est noté",5000);return}
  const n=WFAILS;ST.set("carnet","pos-"+rid(12),{day,at:now(),pos:p});if(WFAILS===n)toast("Noté : "+cnOu(p),5000);renderCrew()}
const cnBtnIci=()=>ISSK&&cnAujourdhui()?'<button class="btn s" data-cn="ici">📍 On est là</button>':'';
/* ---------- les points d'une journée ---------- */
const cnPoints=d=>DATA.ici.filter(x=>x.day===d).concat(DATA.carnet.filter(x=>x.day===d&&x.pos).map(x=>x.pos));
/* les escales où l'on est passé sans qu'elles soient au programme du jour : elles s'ajoutent, rien n'est retiré */
function cnAjoutes(d,prevus){const vus=new Set(prevus.map(o=>o.id));
  return cnPoints(d).map(p=>cnPres(p,cnEscales())).filter(o=>o&&!vus.has(o.id)&&vus.add(o.id))}
const cnHeureDe=t=>new Date(t).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"});
function cnNotes(d){const L=DATA.ici.filter(x=>x.day===d);if(!ISSK||!L.length)return"";
  return'<h3>Lieux notés</h3><ul class="cnnotes">'+L.map(x=>'<li><span>'+esc(cnHeureDe(x.at)+" · "+cnOu(x))+'</span><button class="btn s sm" data-cn="icino" data-id="'+esc(x.id)+'">Retirer</button></li>').join("")+'</ul>'}
/* ---------- livre de bord ----------
   Tout est facultatif, une case vide ne s'affiche pas. Le skipper seul le remplit ; seuls les champs
   changés partent, et chaque événement a son identifiant : deux téléphones ne s'écrasent pas. */
let CNBE=null,CNBOPEN="",CNBENVOI=null; /* CNBE : saisie en cours {day,base,v} ; CNBENVOI : la dernière envoyée */
const BORDCH=["dep","arr","moteur","voiles","baro","eau","gasoil","quart"];
function cnBord(d){const b=DATA.bord[d]||{},has=Object.keys(b).length;if(!has&&!ISSK)return"";
  const w=DATA.wx[d],mn=cnMilles([d]),route=cnDuree(b.dep,b.arr),h=n=>String(n).replace(".",",")+" h";
  const tuile=(l,v)=>v?'<div><small>'+l+'</small><b>'+esc(v)+'</b></div>':'';
  const puces=[b.voiles,b.baro&&b.baro+" hPa",b.eau&&"Eau "+b.eau,b.gasoil&&"Gasoil "+b.gasoil,b.quart&&"Quart : "+b.quart].filter(Boolean);
  return'<details class="cnbord"'+(CNBOPEN===d?" open":"")+' data-jour="'+d+'"><summary>🧭 Livre de bord<span>'+esc([mn?"≈ "+mn+" milles":"",b.moteur!==undefined?"moteur "+h(b.moteur):""].filter(Boolean).join(" · "))+'</span></summary>'+
    '<div class="cnbtuiles">'+tuile("Milles au programme",mn?"≈ "+mn:"")+tuile("En route",route)+tuile("Vent",w?(w.dir===null?"":dirTxt(w.dir)+" ")+wxVent(w)+" nds":"")+tuile("Moteur",b.moteur!==undefined?h(b.moteur):"")+'</div>'+
    (b.dep||b.arr?'<p class="hint2">'+esc([b.dep?"Départ "+b.dep:"",b.arr?"Arrivée "+b.arr:""].filter(Boolean).join(" · "))+'</p>':'')+
    (puces.length?'<p class="cnbpuces">'+puces.map(x=>'<span>'+esc(x)+'</span>').join("")+'</p>':'')+
    (b.ev?'<ul class="cnbev">'+b.ev.map(e=>'<li><small>'+esc(e.h)+'</small> '+esc(e.x)+'</li>').join("")+'</ul>':'')+
    (ISSK?'<button class="btn s" data-cn="bord" data-id="'+d+'">＋ Noter</button>':'')+'</details>'}
function cnBordOuvre(day){if(!ISSK)return;const b=DATA.bord[day]||{},v={};BORDCH.forEach(k=>{v[k]=b[k]===undefined?"":String(b[k])});
  const t=cnDuMomentJ(day)?new Date(now()).toTimeString().slice(0,5):"";
  CNBE={day,base:{...v},v:{...v,evh:t,evx:""},h0:t};renderCrew();$("infoP").scrollTop=$("carnetP").scrollTop=0}
const cnBordChange=()=>!!CNBE&&(BORDCH.some(k=>CNBE.v[k]!==CNBE.base[k])||!!CNBE.v.evx.trim());
function cnBordFermer(){if(cnBordChange()&&!confirm(QUIT_MSG))return;CNBE=null;renderCrew()}
const cnBordVu=()=>!!CNBE&&$("carnetP").classList.contains("on");
function cnBordForm(){const v=CNBE.v,b=DATA.bord[CNBE.day]||{};
  const ch=(k,l,attr)=>'<label>'+l+'<input name="'+k+'" '+attr+' value="'+esc(v[k])+'"></label>';
  const niv=(k,l)=>'<label>'+l+'<select name="'+k+'"><option value="">–</option>'+BORDNIV.map(n=>'<option'+(v[k]===n?" selected":"")+'>'+n+'</option>').join("")+'</select></label>';
  return'<h2>Livre de bord</h2><p class="hint2">'+esc(dayName(CNBE.day))+' · tout est facultatif, l\'équipage le lit.</p><button class="btn s" data-cn="bordno">Fermer</button><form class="frm" data-f="bord">'+
    ch("evh","Heure","type=\"time\"")+ch("evx","Événement","maxlength=\"200\" placeholder=\"Mouillage, dauphins à tribord…\"")+
    (b.ev?'<ul class="cnbev">'+b.ev.map(e=>'<li><small>'+esc(e.h)+'</small> '+esc(e.x)+' <button type="button" class="btn s sm" data-cn="evno" data-id="'+esc(e.id)+'" aria-label="Retirer : '+esc(e.x)+'">Retirer</button></li>').join("")+'</ul>':'')+
    ch("dep","Départ","type=\"time\"")+ch("arr","Arrivée","type=\"time\"")+ch("moteur","Heures moteur","inputmode=\"decimal\"")+ch("voiles","Voiles","maxlength=\"80\"")+ch("baro","Baromètre (hPa)","inputmode=\"numeric\"")+niv("eau","Eau")+niv("gasoil","Gasoil")+ch("quart","Quart","maxlength=\"80\"")+
    '<div class="acts"><button class="btn">Enregistrer</button></div></form>'}
function cnBordSauve(){const{day,v,base}=CNBE,o={},nb=k=>Number(v[k].replace(",","."));
  for(const [k,min,max] of [["moteur",0,24],["baro",870,1085]])if(v[k]!==base[k]){if(v[k]&&!(nb(k)>=min&&nb(k)<=max)){toast(k==="moteur"?"Heures moteur : entre 0 et 24":"Baromètre : entre 870 et 1085 hPa",5000);return}o[k]=v[k]?nb(k):null}
  ["dep","arr","voiles","eau","gasoil","quart"].forEach(k=>{if(v[k]!==base[k])o[k]=v[k].trim()||null});
  if(v.evx.trim())o.ev={[rid(12)]:{h:v.evh,x:v.evx.trim()}};
  if(Object.keys(o).length){const n=WFAILS;ST.set("carnet","bord-"+day,{day,at:now(),...o},true);if(WFAILS!==n)return;CNBENVOI={s:CNBE,o};toast("Livre de bord noté")}
  CNBE=null;CNBOPEN=day;renderCrew()}
/* l'envoi est-il dans le livre ? Sinon la base l'a refusé, et c'est lui que le refus vise */
const cnBordPris=(day,o)=>{const b=DATA.bord[day]||{};return Object.keys(o).every(k=>k==="ev"?Object.keys(o.ev).every(id=>(b.ev||[]).some(x=>x.id===id)):b[k]===(o[k]===null?undefined:o[k]))};
/* refus arrivé après coup (la base remet l'ancienne valeur) : la saisie revient à l'écran, sauf si une
   autre est en cours. Un refus qui visait une autre écriture ne rouvre rien. */
function cnBordRefus(e){const E=CNBENVOI;if(!e||e.code!=="permission-denied"||!E)return;
  setTimeout(()=>{if(cnBordPris(E.s.day,E.o))return;CNBENVOI=null;if(!CNBE){CNBE=E.s;renderCrew()}},500)}
function cnBordRetirer(id){if(!ISSK||!CNBE||!confirm("Retirer cet événement ?"))return;ST.set("carnet","bord-"+CNBE.day,{day:CNBE.day,at:now(),ev:{[id]:null}},true);renderCrew()}
$("cnB").addEventListener("input",e=>{if(CNBE&&e.target.form&&e.target.form.dataset.f==="bord")CNBE.v[e.target.name]=e.target.value});
$("cnB").addEventListener("change",e=>{if(e.target.name==="pos")cnSansLieu(!e.target.checked);else if(CNBE&&e.target.form&&e.target.form.dataset.f==="bord")CNBE.v[e.target.name]=e.target.value});
$("cnB").addEventListener("submit",e=>{if(e.target.dataset.f!=="bord")return;e.preventDefault();e.stopImmediatePropagation();if(ISSK&&CNBE)cnBordSauve()});
$("cnB").addEventListener("reset",e=>{if(e.target.dataset.f==="bord"){CNBE=null;renderCrew()}});
/* le livre de bord replié ou ouvert le reste d'un dessin à l'autre */
$("cnB").addEventListener("toggle",e=>{const d=e.target;if(d.classList&&d.classList.contains("cnbord"))CNBOPEN=d.open?d.dataset.jour:""},true);
