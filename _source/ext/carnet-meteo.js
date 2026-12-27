//~ Météo du carnet : calcul après coup, saisie du skipper, graphe de la semaine et météo d'un jour (#35, #315).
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
const wxPassee=day=>wxFinie(dateDuJour(day),new Date().toLocaleString("sv-SE",{timeZone:VOYAGE.fuseau}).slice(0,13).replace(" ","T"));
/* programme à jour : reçu du serveur, sans écriture en attente. Sinon le mouillage serait peut-être l'ancien. */
const wxProg=()=>progReady()&&!!FRESH.prog&&!!FRESH.days;
/* la journée chez Open-Meteo, au mouillage prévu : relevé si elle est passée, prévision sinon */
async function wxDemande(day){const o=BY[wxSpot(day)];if(!o)return null;
  const date=dateDuJour(day),a=new AbortController();setTimeout(()=>a.abort(),8000);
  const base=wxArchive(date,Date.now())?"https://archive-api.open-meteo.com/v1/archive":"https://api.open-meteo.com/v1/forecast";
  const q="?latitude="+o.la.toFixed(3)+"&longitude="+o.lo.toFixed(3)+"&timezone="+encodeURIComponent(VOYAGE.fuseau)+"&start_date="+date+"&end_date="+date+"&hourly=";
  /* la mer est un plus, avec sa propre limite de temps : muette, elle ne fait pas perdre le vent */
  const am=new AbortController();setTimeout(()=>am.abort(),6000);
  const mer=fetch("https://marine-api.open-meteo.com/v1/marine"+q+"wave_height,sea_surface_temperature&cell_selection=sea",{signal:am.signal}).then(m=>m.ok?m.json():null).catch(()=>null);
  const r=await fetch(base+q+"temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=kn",{signal:a.signal});
  if(!r.ok)throw new Error("météo "+r.status);
  let s=wxSummary((await r.json()).hourly,date);const m=await mer;if(s&&m)s={...s,...wxMer(m.hourly,date)};
  return s&&{day,at:now(),wx:s,spot:o.id,auto:true}}
async function wxFetch(day){return wxPassee(day)?wxDemande(day):null}
/* Ajout à la main : le formulaire s'ouvre prérempli, pour n'avoir qu'à ajuster. D'abord la journée
   elle-même (prévision gardée sur le téléphone, puis Open-Meteo s'il répond), sinon le jour noté le
   plus proche. Rien n'est enregistré sans « Enregistrer », et ce qui est déjà tapé n'est pas remplacé. */
function wxPropose(day){const o=BY[wxSpot(day)],c=o&&metStored(o),s=c&&wxSummary(c.a.hourly,dateDuJour(day)),p=wxProche(DATA.wx,day);
  const e=WXE={day,v:{},avant:DATA.wx[day],base:s||(p?DATA.wx[p]:null),src:s?"D'après la prévision pour ce jour gardée sur ton téléphone, "+metAge(c.t,Date.now()).text+" : à ajuster.":p?"Repris du "+dayName(p).toLowerCase()+" : à ajuster.":""};
  if(!o||!navigator.onLine)return;
  wxDemande(day).then(v=>{const a=document.activeElement; /* un champ en main ne change pas sous le doigt */
    if(!v||WXE!==e||DATA.wx[day]||Object.keys(e.v).length||a&&a.form&&a.form.dataset.f==="wx")return;
    e.base=v.wx;e.src="D'après Open-Meteo pour ce jour : à ajuster.";renderCrew()}).catch(err=>console.warn("météo du carnet",err))}
/* Écriture de toutes les journées finies. Il faut le rôle confirmé, le programme et le carnet à jour :
   une valeur calculée sur une vieille copie resterait fausse. */
const wxPeut=()=>!!(ISSK&&SKSUR&&!VIS&&ST&&ST.create&&navigator.onLine&&wxProg()&&FRESH.carnet&&$("carnetP").classList.contains("on")&&$("infoP").classList.contains("on"));
async function wxAuto(){if(WXB||!wxPeut())return;
  const day=joursVoyage().find(d=>!WXVU.has(d)&&!DATA.wx[d]&&wxPassee(d)&&wxSpot(d));if(!day)return;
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
  let h=w?'<p class="cnwx" data-d="'+day+'">'+(o?'à '+esc(o.short)+' · ':'')+wxTexte(w)+' <em>'+(w.auto?"calculée":"notée par le skipper")+'</em></p>':'';
  return h+wxBoutons(day)}
/* ---------- ce qu'on en montre ---------- */
const wxDec=n=>String(n).replace(".",",");
/* Ce que veut dire le tiret du tableau, une seule fois dessous : les mots ne tiennent pas dans une colonne (#473) */
const wxSans=()=>{const L=joursVoyage().filter(d=>!DATA.wx[d]);if(!L.length)return'';const p=L.some(wxPassee),v=!L.every(wxPassee);
  return'<p class="cnleg cnsl">– : '+(p?"pas de relevé":"")+(p&&v?", ou ":"")+(v?"jour à venir":"")+'</p>'};
/* La semaine en barres : le vent le plus fort de chaque jour. Un jour passé sans relevé le dit. */
function cnGraphe(){if(!joursVoyage().some(d=>DATA.wx[d]||wxPassee(d)))return"";
  return'<div class="cngraf"><div class="cnbars">'+joursVoyage().map(d=>{const w=DATA.wx[d],v=w&&wxVent(w),lib=esc(DAY[d].D.slice(0,3).toLowerCase())+'<br>'+cnNum(d);
    return'<button data-cn="jour" data-id="'+d+'" aria-label="'+esc(DAY[d].D+(w?" : vent jusqu'à "+v+" nœuds, "+WXNIV[wxNiveau(v)]:wxPassee(d)?" : pas de relevé":""))+'">'+
      '<u>'+(w?'<i class="cnv'+wxNiveau(v)+'" style="height:'+(6+Math.round(Math.min(v,30)*1.6))+'px"></i>':'')+'</u><b>'+lib+'</b>'+
      (w?'<span>'+WMO(w.code)+'</span><span>'+(w.wave===undefined?"–":wxDec(w.wave)+" m")+'</span><span>'+(w.dir===null?"·":'<em style="transform:rotate('+Math.round(w.dir)+'deg)">↓</em>')+'</span><span>'+(w.dir===null?"var.":dirTxt(w.dir))+'</span><strong>'+v+'</strong><small>'+(w.auto&&w.gust!==undefined?w.gust:"–")+'</small>'
        :'<small class="cnsans">–</small>')+'</button>'}).join("")+'</div>'+wxSans()+
    '<p class="cnleg">'+WXNIV.map((n,i)=>'<span><i class="cnv'+i+'"></i>'+n+'</span>').join("")+'</p><p class="cnleg">jour · ciel · houle · vent d\'où il vient · <b>max en nœuds</b> · rafales</p></div>'}
/* La météo d'une journée sur sa page : en une phrase, puis matin, midi et soir quand elle est calculée. */
function cnMeteoJour(d){if(WXE&&WXE.day===d)return wxForm(d);
  const w=DATA.wx[d],o=w&&BY[w.spot];
  let h="";
  if(w){const v=wxVent(w),n=wxNiveau(v),ciel=wxCiel(w.code);
    h='<div class="cnmet cnv'+n+'"><b>'+WXNIV[n].charAt(0).toUpperCase()+WXNIV[n].slice(1)+'</b><p class="cnwx" data-d="'+d+'">'+esc([WMO(w.code)+" "+ciel.charAt(0).toUpperCase()+ciel.slice(1),
      w.wave===undefined?"":"houle "+wxDec(w.wave)+" m","vent "+(w.dir===null?"variable":dirTxt(w.dir))+" "+w.kn+" nds, jusqu'à "+v+" (force "+bft(v)+")"+(w.auto&&w.gust!==undefined?", rafales "+w.gust:""),
      w.t+" °C"+(w.sea===undefined?"":", eau "+w.sea+" °C")].filter(Boolean).join(" · "))+'</p><small>'+(o?'à '+esc(o.short)+' · ':'')+(w.auto?"calculée":"notée par le skipper")+'</small></div>';
    /* corrigée à la main : le détail calculé la contredirait */
    if(w.auto&&w.parts)h+='<div class="cnparts">'+[["m","Matin"],["d","Midi"],["s","Soir"]].filter(x=>w.parts[x[0]]).map(([k,l])=>{const p=w.parts[k];
      return'<div><b>'+l+'</b><span>'+WMO(p.code)+" "+wxCiel(p.code)+'</span><strong>'+p.t+' °C · '+(p.dir===null?"":dirTxt(p.dir)+" ")+p.kn+' nd</strong>'+(p.gust===undefined?"":'<small>rafales '+p.gust+'</small>')+'</div>'}).join("")+'</div>'}
  else if(wxPassee(d))h='<p class="cnwx hint2">Pas de relevé météo pour cette journée.</p>';
  return h+wxBoutons(d)}
const wxBoutons=day=>{const w=DATA.wx[day];return ISSK?'<div class="pa cnwxa">'+cnBtn("wxedit",day,w?"Corriger la météo":"Ajouter la météo"," s skm")+(w&&wxPassee(day)&&(!w.auto||w.kmax===undefined||w.wave===undefined)?cnBtn("wxauto",day,w.auto?"Refaire le calcul":"Revenir au calcul"," s skm"):"")+'</div>':''};
const wxTexte=w=>(w.dir===null?'vent ':dirTxt(w.dir)+' ')+w.kn+' nds · '+WMO(w.code)+' '+wxCiel(w.code)+' · '+w.t+'°';
/* le ciel et la direction proposés à la saisie : des codes Open-Meteo et huit directions */
const WXCIELS=[0,2,3,45,61,71,80,95];
/* les valeurs proposées sont figées à l'ouverture : « Enregistrer » écrit ce qu'on a sous les yeux */
function wxForm(day){const w=WXE.base,dir=w&&w.dir!==null?Math.round(w.dir/45)%8*45:"",code=w?WXCIELS.find(c=>wxCiel(c)===wxCiel(w.code)):0;
  const opt=(v,l,sel)=>'<option value="'+v+'"'+(v===sel?" selected":"")+'>'+l+'</option>';
  return'<form class="frm" data-f="wx"><h3>Météo du '+esc(dayName(day).toLowerCase())+'</h3>'+(WXE.src?'<p class="hint2 wxsrc">'+esc(WXE.src)+'</p>':'')+'<label>Vent moyen (nœuds)<input name="wxkn" type="number" inputmode="numeric" min="0" max="150" required value="'+(w?w.kn:"")+'"></label>'+
    '<label>Vent le plus fort (facultatif)<input name="wxkmax" type="number" inputmode="numeric" min="0" max="150" value="'+(w&&w.kmax!==undefined?w.kmax:"")+'"></label>'+
    '<label>Direction<select name="wxdir">'+opt("","Variable",dir)+[0,45,90,135,180,225,270,315].map(d=>opt(d,dirTxt(d),dir)).join("")+'</select></label>'+
    '<label>Temps<select name="wxcode">'+WXCIELS.map(c=>opt(c,WMO(c)+" "+wxCiel(c),code)).join("")+'</select></label>'+
    '<label>Température (°C)<input name="wxt" type="number" inputmode="numeric" min="-30" max="60" required value="'+(w?w.t:"")+'"></label>'+
    '<label>Houle en mètres (facultatif)<input name="wxwave" type="number" inputmode="decimal" min="0" max="30" step="0.1" value="'+(w&&w.wave!==undefined?w.wave:"")+'"></label>'+
    '<div class="acts"><button class="btn skm">Enregistrer</button><button type="button" class="btn s" data-cn="wxno">Annuler</button></div></form>'}
/* un redessin (donnée reçue) ne doit pas effacer ce qui est en train d'être saisi */
function wxRestore(P,vieux){const f=P.querySelector('form[data-f="wx"]');if(!f||!WXE)return;
  if(vieux&&vieux.wxe===WXE&&Object.keys(WXE.v).length){f.replaceWith(vieux);return}
  f.wxe=WXE;for(const k in WXE.v)f.elements[k].value=WXE.v[k]}
function wxSave(f){const e=WXE,day=e.day,w=DATA.wx[day],kn=Number(f.elements.wxkn.value),t=Number(f.elements.wxt.value),dir=f.elements.wxdir.value;
  const v={};for(const k of ["wxkn","wxkmax","wxdir","wxcode","wxt","wxwave"])v[k]=f.elements[k].value;
  const wx={kn:Math.round(kn),dir:dir===""?null:Number(dir),code:Number(f.elements.wxcode.value),t:Math.round(t)};
  /* jamais moins que le vent moyen ; laissé vide, il le vaut */
  wx.kmax=Math.max(wx.kn,Math.round(Number(f.elements.wxkmax.value)||0));
  if(f.elements.wxwave.value!=="")wx.wave=Math.round(Number(f.elements.wxwave.value)*10)/10;
  else if(e.avant&&e.avant.wave!==undefined)wx.wave=null; /* champ vidé exprès : la houle est retirée */
  /* corrigée sur un autre téléphone pendant la saisie : on ne l'écrase pas sans le demander (#321) */
  if(wxConflit(e.avant,w,wx)){if(!confirm("La météo de ce jour vient d'être corrigée sur un autre téléphone : "+wxTexte(w)+(w.kmax===undefined?"":", vent jusqu'à "+w.kmax+" nds")+(w.wave===undefined?"":", houle "+wxDec(w.wave)+" m")+". La remplacer par la tienne ?"))return;e.avant=w}
  const n=WFAILS;/* envoi précédent pas encore confirmé : l'avant reste celui d'avant mes envois */
  WXS[day]={day,v,wx,avant:WXS[day]&&wxPrise(WXS[day])?WXS[day].avant:w};ST.set("carnet",wxId(day),{day,at:now(),wx,spot:w?w.spot:wxSpot(day),auto:false,demo:false},true); /* par fusion : rien de ce qui a été noté ne s'efface */
  if(WFAILS!==n){delete WXS[day];return}WXE=null;toast("Météo enregistrée");wxSuivante();renderCrew()}
/* la saisie refusée suivante reprend le formulaire libre */
function wxSuivante(){const s=!WXE&&WXK.shift();if(s)WXE={day:s.day,rendu:s,v:s.v,avant:s.avant,base:DATA.wx[s.day]||null,src:"Pas enregistrée : voici ta saisie."}}
/* la météo envoyée est-elle celle du carnet ? Par les valeurs : le filtre ne garde pas l'heure d'envoi */
const wxPrise=s=>{const w=DATA.wx[s.day];return!!w&&!w.auto&&["kn","dir","code","t","kmax","wave"].every(k=>s.wx[k]===undefined||w[k]===(k==="wave"&&s.wx[k]===null?undefined:s.wx[k]))};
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
    /* la mer muette ne fait pas perdre la houle et l'eau déjà notées */
    const garde=DATA.wx[day]||{};
    /* une houle saisie à la main ne devient pas une houle « calculée » : la version du skipper reste */
    if(garde.auto===false&&garde.wave!==undefined&&v.wx.wave===undefined){toast("La mer n'a pas répondu : ta version reste.",5000);return}
    ["wave","sea"].forEach(k=>{if(v.wx[k]===undefined&&garde[k]!==undefined)v.wx[k]=garde[k]});
    /* corrigée ailleurs pendant l'attente : la correction l'emporte */
    if(JSON.stringify(DATA.wx[day])===avant&&!(WXE&&WXE.day===day)&&v.spot===wxSpot(day))ST.set("carnet",wxId(day),v);
    else toast("La météo ou le programme vient de changer : rien n'a été remplacé.",5000)}
  catch(e){console.warn("météo du carnet",e);toast(net,5000)}
  finally{WXR.delete(day)}}
