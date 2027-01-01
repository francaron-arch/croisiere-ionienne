//~ Corriger une journée d'un voyage passé (3.0, ticket 405), chez le skipper seul : textes, météo, étapes, trajets, points.
//~ Sommaire : état et historique · écran · carte (détaillée, sinon dessin simple) · gestes · enregistrer · conflit.
/* On travaille sur une copie de la journée : rien ne part avant « Enregistrer ». « Annuler » défait les gestes dans
   l'ordre ; une fois enregistré, « Annuler l'enregistrement » remet ce qu'il y avait.
   Pas de chemin en mer calculé : la côte simple n'a pas la plupart des îles, un trait la traverserait en se disant
   sûr. Les milles se tapent ; la distance à vol d'oiseau est proposée et nommée comme telle.
   Plusieurs points d'un coup (ticket 511) : on coche, puis on retire, on change le type ou le transport, ou on dit
   « vérifié » ; un seul « Annuler » défait le geste.
   VYE.co : {d, rev, base: {jour, lieux}, jour, lieux, mnTape, sel, deplace, coches, sur, histo: [], hors, msg, conflit, envoi, cadre} */
const vyCoCopie=x=>JSON.parse(JSON.stringify(x));
function vyCoEtat(d){const v=VYE.v,j=vyCoCopie(v.jours[d]||{}),L={};for(const e of j.etapes||[])if(e.lieu&&v.lieux[e.lieu])L[e.lieu]=vyCoCopie(v.lieux[e.lieu]);
  return{d,rev:(v.jours[d]&&v.jours[d].rev)||"",base:{jour:vyCoCopie(j),lieux:vyCoCopie(L)},jour:j,lieux:L,mnTape:undefined,sel:"",deplace:false,coches:{},sur:{},memo:{},histo:[],hors:{},msg:"",conflit:false,envoi:false}}
function vyCoOuvre(d){const v=VYE.v;if(!v||!v.mien||v.copie)return;VYE.co=vyCoEtat(d);vyVa({vue:"corriger",d})}
const vyCoChange=()=>{const C=VYE.co;return!!C&&(C.mnTape!==undefined||voyCles(C.hors).length>0||voyCles(C.sur).length>0||JSON.stringify([C.jour,C.lieux])!==JSON.stringify([C.base.jour,C.base.lieux]))};
/* avant un geste : de quoi revenir en arrière (la saisie continue d'un même champ ne fait qu'un cran) */
function vyCoPoint(cle){const C=VYE.co,h=C.histo[C.histo.length-1];
  voyTrajetsNote(C.memo,vyCoEtapes(),vyCoEntree(),Object.assign({},VYE.v.lieux,C.lieux));if(cle&&h&&h.cle===cle)return;
  C.histo.push({cle:cle||"",e:vyCoCopie([C.jour,C.lieux]),sur:vyCoCopie(C.sur),mn:C.mnTape});if(C.histo.length>60)C.histo.shift()}
const vyCoEtapes=()=>VYE.co.jour.etapes||[];
const vyCoEtape=id=>vyCoEtapes().find(e=>e.id===id);
const vyCoLieu=e=>e&&e.lieu?VYE.co.lieux[e.lieu]||VYE.v.lieux[e.lieu]:null;
/* le dernier lieu de la veille, d'où part le premier trajet du jour */
function vyCoVeille(d,jours){let r=null;for(const x of voyDates(VYE.v.fiche.debut,VYE.v.fiche.fin)){if(x>=d)break;const E=jours[x]&&jours[x].etapes;if(E&&E.length)r=E[E.length-1]}return r}

/* le titre d'une étape pendant la correction : un point de trajet se dit, il n'apparaît pas dans la journée */
function vyCoNom(e){const L=Object.assign({},VYE.v.lieux,VYE.co.lieux);return voyPointTrajet(e,L)?"Point de trajet":voyEtapeNom(e,L)}

/* ---------- écran ---------- */
const vyCoChamp=(c,lib,val,type,plus)=>'<label class="vych1"><span>'+lib+'</span>'+(type==="zone"?'<textarea rows="2" data-co="'+c+'"'+(plus||"")+' maxlength="600">'+esc(val||"")+'</textarea>':'<input data-co="'+c+'" '+(plus||"")+' type="'+(type||"text")+'"'+(type==="number"?' step="0.1" min="0" inputmode="decimal"':' maxlength="80"')+' value="'+esc(val===undefined?"":String(val))+'">')+'</label>';
const vyCoChoix=(c,lib,val,L,plus)=>'<label class="vych1"><span>'+lib+'</span><select data-co="'+c+'"'+(plus||"")+'>'+L.map(([k,t])=>'<option value="'+k+'"'+((val||"")===k?" selected":"")+'>'+t+'</option>').join("")+'</select></label>';
const VY_HORS="Nombre hors limites, il n'est pas pris : milles 0 à 400, vent 0 à 150 nœuds, houle 0 à 20 m.";
function vyCoMoyens(){return[["","(non dit)"]].concat(voyEnums().moyen.map(m=>[m,m]))}
function vyCorrigeHtml(d){const C=VYE.co;if(!C||C.d!==d||!VYE.v||!VYE.v.mien)return"";
  return'<h1>Corriger</h1><h2>'+esc(voyJourNom(d))+'</h2><div class="vycarte" id="vyCarte"><div id="vyFond"></div><div id="vyCoSvg"></div><small class="vycred" id="vyCred"></small></div><p class="hint2" id="vyCarteNote">Touche la carte pour ajouter un point, fais glisser un point pour le déplacer. La carte simple n\'a pas toutes les îles.</p><div id="vyCoL">'+vyCoListe()+'</div>'}
function vyCoListe(){const C=VYE.co,j=C.jour,m=j.meteo||{},E=vyCoEtapes(),dis=C.envoi?" disabled":"";
  let h=C.msg?'<p class="alr" role="alert">'+esc(C.msg)+'</p>':"";
  if(C.conflit){const lui=VYE.v.jours[C.d]||{};h+='<div class="vyrt" role="alertdialog" aria-label="Journée changée ailleurs"><p><b>Enregistré sur un autre appareil :</b> '+esc((lui.etapes||[]).map(e=>voyEtapeNom(e,VYE.v.lieux)).join(" · ")||"aucune étape")+(lui.titre?" · "+esc(lui.titre):"")+'</p><p class="hint2">« Appliquer » pose seulement ce que tu as changé ; le reste garde leur version.</p><button class="btn skm sm" data-vy="co-force">Appliquer quand même ma modification</button> <button class="btn s sm" data-vy="co-leur">Garder la leur</button></div>'}
  h+='<div class="vybar"><button class="btn skm" data-vy="co-ok"'+(vyCoChange()&&!C.envoi?"":" disabled")+'>'+(C.envoi?"⏳ J'enregistre…":"Enregistrer")+'</button> <button class="btn s sm" data-vy="co-undo"'+(C.histo.length&&!C.envoi?"":" disabled")+'>↶ Annuler</button></div>'+vyDefaireHtml("co-defaire")+
    vyCoChamp("titre","Titre du jour",j.titre)+vyCoChoix("moyen","Transport du jour",j.moyen,vyCoMoyens())+vyCoChamp("note","Note",j.note,"zone")+
    '<div class="vyduo">'+vyCoChamp("vent","Vent (nœuds)",m.vent,"number")+vyCoChamp("houle","Houle (m)",m.houle,"number")+'</div>'+
    vyCoChamp("mnj","Milles à la voile ce jour (vide : somme des trajets)",C.mnTape===undefined?(j.mnSource==="saisi"?j.mn:undefined):C.mnTape===null?undefined:C.mnTape,"number")+'<h3>Étapes</h3>';
  const douteux=e=>voyDouteux(e,vyCoLieu(e),VYE.v.suppose,C.d,C.sur),nbD=E.filter(douteux).length,nbC=E.filter(e=>C.coches[e.id]).length,
    lot=(a,txt,c)=>'<button class="btn '+(c||"s")+' sm" data-vy="'+a+'"'+dis+'>'+txt+'</button>';
  if(E.length>1||nbC)h+='<p class="hint2">Coche plusieurs points pour les retirer ou les changer d\'un coup.</p><p>'+lot("co-tout",nbC===E.length?"Tout décocher":"Tout cocher")+(nbD?lot("co-douteux","Cocher les douteux ("+nbD+")"):"")+'</p>';
  let avant=vyCoVeille(C.d,VYE.v.jours);
  E.forEach((e,i)=>{const t=e.trajet||{},l=vyCoLieu(e),moyen=t.moyen||j.moyen,pl=vyCoLieu(avant),vol=voyVol(pl,l),mn=t.mn!==undefined?t.mn:t.mnEstime,d=' data-e="'+esc(e.id)+'"',
      b=(a,txt,c,off)=>'<button class="btn '+(c||"s")+' sm" data-vy="'+a+'" data-id="'+esc(e.id)+'"'+(off||C.envoi?" disabled":"")+'>'+txt+'</button>';
    const doute=douteux(e),coche=!!C.coches[e.id];
    h+='<section class="vyet vyco'+(C.sel===e.id?" sel":"")+(coche?" coche":"")+'" data-etape="'+esc(e.id)+'"><h4><i>'+(i+1)+'</i> '+esc(vyCoNom(e))+'</h4>'+
      (doute?'<p class="vydoute">⚠ Douteux : '+esc(doute)+'</p>':"")+(E.length>1||doute||coche?'<button class="btn s sm" data-vy="co-coche" data-id="'+esc(e.id)+'" aria-pressed="'+coche+'"'+dis+'>'+(coche?"☑ Coché":"☐ Cocher")+'</button>':"")+
      vyCoChamp("nom","Nom",e.nom!==undefined?e.nom:l&&l.nom,"text",d)+'<div class="vyduo">'+vyCoChoix("type","Type",e.type,[["","(non dit)"],["depart","Départ"],["passage","Passage"],["bain","Baignade"],["port","Port"],["nuit","Nuit"]],d)+vyCoChamp("h","Heure",e.h,"time",d)+'</div>'+vyCoChamp("enote","Note",e.note,"zone",d)+
      (i||avant?'<div class="vyduo">'+vyCoChoix("tmoyen","Trajet pour y arriver",t.moyen,vyCoMoyens(),d)+(moyen==="voilier"?vyCoChamp("tmn","Milles",mn,"number",d):"")+'</div>'+(moyen==="voilier"&&mn===undefined?'<p class="hint2">À vérifier : milles inconnus.'+(vol?' '+b("co-vol","Reprendre "+String(vol).replace(".",",")+" (à vol d'oiseau)"):"")+'</p>':""):"")+
      (l?"":'<p class="hint2">Pas de position.</p>')+b("co-place",C.sel===e.id&&C.deplace?"Touche la carte…":l?"Déplacer":"Placer sur la carte")+b("co-haut","↑","s",!i)+b("co-bas","↓","s",i===E.length-1)+b("co-ote","Retirer","d")+'</section>';
    avant=e});
  if(nbC)h+='<div class="vylot" role="group" aria-label="Points cochés"><p><b>'+nbC+(nbC>1?" points cochés":" point coché")+'</b></p><div class="vyduo">'+
    vyCoChoix("lot-type","Changer le type",undefined,[["","Choisir…"],["depart","Départ"],["passage","Passage"],["bain","Baignade"],["port","Port"],["nuit","Nuit"]])+
    vyCoChoix("lot-moyen","Changer le trajet",undefined,[["","Choisir…"]].concat(voyEnums().moyen.map(m=>[m,m])))+'</div>'+
    lot("co-lot-sur","✓ Vérifiés")+lot("co-lot-ote","Retirer ("+nbC+")","d")+'</div>';
  return h+(E.length?"":'<p class="hint2">Aucune étape. Touche la carte pour en ajouter une.</p>')+'<p class="vybar"><button class="btn skm" data-vy="co-ok"'+(vyCoChange()&&!C.envoi?"":" disabled")+dis+'>Enregistrer</button></p>'}
function vyCoMaj(){if((vyHaut()||{}).vue!=="corriger"||!$("vyCoL"))return;/* redessiné : les champs montrent les valeurs gardées, un nombre refusé disparaît ; on le dit */
  if(voyCles(VYE.co.hors).length){VYE.co.msg=VY_HORS;toast(VY_HORS,6000)}else if(VYE.co.msg===VY_HORS)VYE.co.msg="";VYE.co.hors={};$("vyCoL").innerHTML=vyCoListe();vyCoPoints()}

/* ---------- carte ---------- */
function vyCoReperes(){return vyCoEtapes().map((e,i)=>({e,i,l:vyCoLieu(e)})).filter(x=>x.l)}
function vyCoCadre(){const C=VYE.co,P=vyCoReperes().map(x=>[x.l.a,x.l.o]),veille=vyCoLieu(vyCoVeille(C.d,VYE.v.jours));if(veille)P.push([veille.a,veille.o]);
  if(!P.length){const c=VYE.v.fiche.centre;if(c)P.push([c.a-.5,c.o-.5],[c.a+.5,c.o+.5])}
  return P.length?voyCadre(P,.35):[35,-5,46,28]}
/* dessin simple : la même projection que les autres cartes, à l'envers pour lire un toucher */
function vyCoInv(cadre,x,y){const[s,w,n,e]=cadre,W=360,H=300,k=Math.cos((s+n)/2*Math.PI/180),ech=Math.min(W/((e-w)*k),H/(n-s));
  return{a:+((s+n)/2-(y-H/2)/ech).toFixed(5),o:+((w+e)/2+(x-W/2)/(k*ech)).toFixed(5)}}
function vyCoSvg(){const el=$("vyCoSvg"),C=VYE.co;if(!el)return;C.cadre=C.cadre||vyCoCadre();
  el.innerHTML=vySvg({cadre:C.cadre,points:vyCoReperes().map(x=>({a:x.l.a,o:x.l.o,n:String(x.i+1),i:x.e.id,nom:voyEtapeNom(x.e,Object.assign({},VYE.v.lieux,C.lieux)),on:C.sel===x.e.id})),traits:[],action:"co-pt",label:"Carte de la journée"})+
    '<div class="vyzoom"><button class="btn s sm" data-vy="co-zin" aria-label="Agrandir">+</button><button class="btn s sm" data-vy="co-zout" aria-label="Réduire">−</button></div>';
  const svg=el.querySelector("svg");let pris=null,bouge=false,debut=null;
  /* un point se glisse ; ailleurs le doigt fait défiler l'écran */
  svg.addEventListener("touchstart",ev=>{if(ev.target.closest(".vypt"))ev.preventDefault()},{passive:false});
  const ici=ev=>{const r=svg.getBoundingClientRect();return{x:(ev.clientX-r.left)*360/r.width,y:(ev.clientY-r.top)*300/r.height}};
  svg.addEventListener("pointerdown",ev=>{const g=ev.target.closest(".vypt");pris=g?{id:g.dataset.id,g,...ici(ev)}:null;debut=ici(ev);bouge=false;if(g){ev.preventDefault();svg.setPointerCapture(ev.pointerId)}});
  svg.addEventListener("pointermove",ev=>{if(!pris)return;const p=ici(ev);if(!bouge&&Math.hypot(p.x-pris.x,p.y-pris.y)<8)return;bouge=true;pris.g.setAttribute("transform","translate("+(p.x-pris.x)+" "+(p.y-pris.y)+")")});
  svg.addEventListener("pointerup",ev=>{const p=ici(ev),x=pris;pris=null;
    if(x){if(bouge)vyCoDeplace(x.id,vyCoInv(C.cadre,p.x,p.y));return}
    if(debut&&Math.hypot(p.x-debut.x,p.y-debut.y)<8)vyCoTouche(vyCoInv(C.cadre,p.x,p.y));debut=null});
  svg.addEventListener("pointercancel",()=>{debut=null;if(pris){pris=null;vyCoSvg()}});
  /* le clic qui suit un toucher sur un point ne sert qu'à le choisir */
  svg.addEventListener("click",ev=>{ev.stopPropagation();const g=ev.target.closest(".vypt");if(g&&!bouge)vyCoChoisit(g.dataset.id)})}
/* les points sur la carte détaillée, si elle est là ; sinon le dessin est refait */
function vyCoPoints(){const m=VYC.map,C=VYE.co;if(!C)return;if(!m||VYC.etat!=="ok"){vyCoSvg();return}
  (VYE.coM||[]).forEach(x=>x.remove());VYE.coM=vyCoReperes().map(x=>{const b=document.createElement("button");b.className="vymk"+(C.sel===x.e.id?" on":"");b.textContent=x.i+1;b.setAttribute("aria-label",voyEtapeNom(x.e,Object.assign({},VYE.v.lieux,C.lieux)));
    b.addEventListener("click",ev=>{ev.stopPropagation();vyCoChoisit(x.e.id)});const k=new window.maplibregl.Marker({element:b,draggable:true}).setLngLat([x.l.o,x.l.a]).addTo(m);
    k.on("dragend",()=>{const p=k.getLngLat();vyCoDeplace(x.e.id,{a:+p.lat.toFixed(5),o:+p.lng.toFixed(5)})});return k})}
async function vyCoApres(){const C=VYE.co,el=$("vyFond"),tour=++VYC.tour;if(!C||!el)return;VYE.coM=[];C.cadre=vyCoCadre();vyCoSvg();
  if(!navigator.onLine||typeof FOND_3D==="undefined"||!FOND_3D)return;
  try{if(!(await vyMapLibre())||tour!==VYC.tour||!$("vyFond"))return;const c=C.cadre,M=window.maplibregl,
      m=VYC.map=new M.Map({container:el,style:vyFondStyle(),bounds:[[c[1],c[0]],[c[3],c[2]]],attributionControl:false,fadeDuration:0,maxZoom:15,cooperativeGestures:true,dragRotate:false,pitchWithRotate:false});
    const garde=setTimeout(()=>{if(VYC.map===m&&VYC.etat!=="ok")vyCarteOte()},10000);
    m.on("error",()=>{if(VYC.map===m&&VYC.etat!=="ok"){clearTimeout(garde);vyCarteOte()}});
    m.on("click",e=>vyCoTouche({a:+e.lngLat.lat.toFixed(5),o:+e.lngLat.lng.toFixed(5)}));
    m.on("load",()=>{clearTimeout(garde);if(VYC.map!==m)return;VYC.etat="ok";$("vyCarte").classList.add("vrai");$("vyCred").textContent="© OpenStreetMap · OpenFreeMap © OpenMapTiles";vyCoPoints()})}
  catch(_){vyCarteOte()}}

/* ---------- gestes ---------- */
function vyCoChoisit(id){const C=VYE.co;C.sel=id;C.deplace=false;vyCoMaj();const s=document.querySelector('#vyB [data-etape="'+id+'"]');if(s)s.scrollIntoView({block:"nearest"})}
/* un geste qui change les étapes : les trajets qui ne tiennent plus perdent tracé et milles tout de suite ; ce
   qui est tapé ensuite est gardé */
function vyCoEntree(){const veille=vyCoVeille(VYE.co.d,VYE.v.jours);return veille&&veille.id||""}
function vyCoRefait(apres,bougees){const C=VYE.co,ev=vyCoEntree(),avant=vyCoEtapes();
  C.jour.etapes=voyTrajetsRendus(C.memo,avant,voyTrajetsSurs(avant,apres,ev,ev,bougees),ev,Object.assign({},VYE.v.lieux,C.lieux))}
/* un toucher sur la carte : place l'étape choisie, ou en ajoute une à la fin */
function vyCoTouche(p){const C=VYE.co;if(!C||C.envoi||!voyNombre(p.a,-90,90)||!voyNombre(p.o,-180,180))return;
  if(C.deplace&&vyCoEtape(C.sel)){C.deplace=false;vyCoDeplace(C.sel,p);return}
  if(vyCoEtapes().length>=voyMax().etapes){C.msg="Trop d'étapes ce jour-là.";vyCoMaj();return}
  vyCoPoint();const id="e"+voyMarque(),l="l"+voyMarque();C.lieux[l]={a:p.a,o:p.o,type:"site",preuve:"saisi"};
  C.jour.etapes=vyCoEtapes().concat([{id,lieu:l,type:"passage",preuve:"saisi"}]);C.sel=id;vyCoMaj();toast("Point ajouté. Sans nom, il ne fait que tracer la route.")}
/* déplacer : un lieu que d'autres étapes citent n'est pas bougé, l'étape en reçoit un neuf */
function vyCoDeplace(id,p){const C=VYE.co,e=vyCoEtape(id);if(!e||!voyNombre(p.a,-90,90)||!voyNombre(p.o,-180,180))return;vyCoPoint();
  const ailleurs=e.lieu&&voyCles(VYE.v.jours).some(d=>(d===C.d?vyCoEtapes():VYE.v.jours[d].etapes||[]).some(x=>x.id!==id&&x.lieu===e.lieu));
  const i=vyCoEtapes().indexOf(e),avant=vyCoLieu(e),neuf=!e.lieu||ailleurs?"l"+voyMarque():e.lieu;
  C.lieux[neuf]=Object.assign({type:"site"},avant,{a:p.a,o:p.o,preuve:"saisi"});delete C.lieux[neuf].rev;const E=vyCoEtapes().slice();E[i]=Object.assign({},e,{lieu:neuf,preuve:"saisi"},e.type==="inconnu"?{type:"passage"}:{});vyCoRefait(E,{[neuf]:1});C.sel=id;vyCoMaj()}
/* pendant la frappe on ne redessine rien : le champ garderait ni le curseur ni le toucher suivant */
function vyCoBoutons(){const C=VYE.co;document.querySelectorAll('#vyCoL [data-vy="co-ok"]').forEach(b=>{b.disabled=!vyCoChange()||C.envoi});
  const u=document.querySelector('#vyCoL [data-vy="co-undo"]');if(u)u.disabled=!C.histo.length||C.envoi}
function vyCoSaisie(el){const C=VYE.co;if(!C||C.envoi)return;const c=el.dataset.co,id=el.dataset.e,val=el.value,num=val===""?null:Number(val.replace(",",".")),e=id&&vyCoEtape(id),j=C.jour;
  if(c==="lot-type"||c==="lot-moyen"){if(val)vyCoLot(c.slice(4),val);return}
  /* un nombre illisible ou hors limites n'efface rien : il est signalé à l'enregistrement */
  if(el.type==="number"){const k=c+(id||""),max=c==="vent"?150:c==="houle"?20:400;if((el.validity&&el.validity.badInput)||(val!==""&&!voyNombre(num,0,max))){C.hors[k]=1;vyCoBoutons();return}delete C.hors[k]}
  vyCoPoint(c+(id||""));
  const pose=(o,k,x)=>{if(x===null||x===""||x===undefined||(typeof x==="number"&&!isFinite(x)))delete o[k];else o[k]=x};
  if(c==="titre")pose(j,"titre",val);else if(c==="moyen")pose(j,"moyen",val);else if(c==="note")pose(j,"note",val);
  else if(c==="vent"||c==="houle"){const m=Object.assign({},j.meteo);pose(m,c,voyNombre(num,0,c==="vent"?150:20)?num:null);if(voyCles(m).length)j.meteo=m;else delete j.meteo}
  else if(c==="mnj")C.mnTape=voyNombre(num,0,400)?num:null;
  else if(e){if(c==="nom"){e.nom=val;e.preuve="saisi"}else if(c==="type"){pose(e,"type",val);e.preuve="saisi"}else if(c==="h"){pose(e,"h",val);e.preuve="saisi"}else if(c==="enote")pose(e,"note",val);
    else{const t=Object.assign({},e.trajet);
      if(c==="tmoyen"){pose(t,"moyen",val);delete t.points;delete t.source}
      if(c==="tmn"){delete t.mnEstime;pose(t,"mn",voyNombre(num,0,400)?num:null);if(t.mn===undefined)delete t.mnSource;else t.mnSource="saisi"}
      if(voyCles(t).length)e.trajet=t;else delete e.trajet}}
  if(el.tagName==="SELECT")vyCoMaj();
  else{vyCoBoutons();if(c==="nom"){const h=el.closest(".vyco").querySelector("h4");h.lastChild.textContent=" "+vyCoNom(e)}}}
function vyCoRevient(){const C=VYE.co,h=C.histo.pop();if(!h)return;C.hors={};C.jour=h.e[0];C.lieux=h.e[1];C.mnTape=h.mn;C.sur=h.sur;C.deplace=false;vyCoMaj()}

/* le même changement sur tous les points cochés ; les coches restent, pour enchaîner */
function vyCoLot(quoi,val){const C=VYE.co,E=vyCoEtapes(),neuf=voyLot(E,C.coches,quoi,val,!!vyCoVeille(C.d,VYE.v.jours)),sur=Object.assign({},C.sur);
  if(quoi==="sur")for(const e of E)if(C.coches[e.id])sur[e.id]=1;
  if(JSON.stringify(neuf)!==JSON.stringify(E)||voyCles(sur).length!==voyCles(C.sur).length){vyCoPoint();C.jour.etapes=neuf;C.sur=sur}
  else if(quoi==="moyen"&&C.coches[(E[0]||{}).id]&&!vyCoVeille(C.d,VYE.v.jours))toast("Le premier point n'a pas de trajet.");
  vyCoMaj()}

/* ---------- enregistrer ---------- */
/* les textes repassent par le filtre avant de partir : ni lien, ni adresse, longueurs bornées */
function vyCoNet(j,lieux){const n=vyCoCopie(j),txt=(o,k,m)=>{if(o[k]===undefined)return;const s=voyTexte(o[k],m);if(s)o[k]=s;else delete o[k]};
  txt(n,"titre",80);txt(n,"note",600);for(const e of n.etapes||[]){txt(e,"nom",80);txt(e,"note",600)}
  delete n.rev;const L=vyCoCopie(lieux);for(const id of voyCles(L))txt(L[id],"nom",80);
  return{jour:n,lieux:L}}
async function vyCoEnregistre(){const C=VYE.co;if(!C||C.envoi||!vyCoChange())return;
  if(voyCles(C.hors).length){vyCoMaj();return}
  const d=C.d,N=vyCoNet(C.jour,C.lieux),base=C.base,vu=C.rev,mnTape=C.mnTape,sur=C.sur;C.envoi=true;C.msg="";C.conflit=false;vyCoMaj();
  const code=await vyEcrit(f=>{const cur=f.jours[d];if(((cur&&cur.rev)||"")!==vu)return{erreur:"change"};
    const jour=vyCoCopie(N.jour),E=[],attendus=[],avant=[],rev=voyMarque(),
      bougees={};for(const id of voyCles(N.lieux)){const a=f.lieux[id],b=N.lieux[id];if(a&&(a.a!==b.a||a.o!==b.o))bougees[id]=1}
    const veille=vyCoVeille(d,f.jours),ev=veille&&veille.id||"";
    /* la photo du jour se choisit ailleurs et ne change pas « rev » : on garde celle de la base */
    for(const k of["vedette","vch"]){if(cur&&cur[k]!==undefined)jour[k]=cur[k];else delete jour[k]}
    if(jour.etapes&&!jour.etapes.length)delete jour.etapes;
    const neuf=voyMnJour(base.jour,jour,mnTape);neuf.rev=rev;
    E.push(["jours",d,neuf]);attendus.push(["jours",d,cur?{rev:cur.rev||null}:null]);avant.push(["jours",d,cur?vyCoCopie(cur):null]);
    /* le lendemain part d'où l'on a fini : si ce point change, son premier trajet ne vaut plus */
    const dern=L=>L&&L.length?L[L.length-1]:{},suiv=voyDates(f.fiche.debut,f.fiche.fin).find(x=>x>d&&f.jours[x]&&f.jours[x].etapes);
    if(suiv){const s=f.jours[suiv],a=dern(cur&&cur.etapes),b=dern(jour.etapes),ea=a.id||ev,eb=b.id||ev;
      if(ea!==eb||a.lieu!==b.lieu||bougees[b.lieu]){const E2=voyTrajetsSurs(s.etapes,s.etapes,ea,eb===ea?"?":eb,bougees);
        if(JSON.stringify(E2)!==JSON.stringify(s.etapes)){const s2=voyMnJour(s,Object.assign({},s,{etapes:E2}));s2.rev=voyMarque();E.push(["jours",suiv,s2]);attendus.push(["jours",suiv,{rev:s.rev||null}]);avant.push(["jours",suiv,vyCoCopie(s)])}}}
    const cites=voyLieuxCites({j:jour}),sans=o=>{const x=Object.assign({},o);delete x.rev;return JSON.stringify(x)};
    for(const id of voyCles(N.lieux)){const a=f.lieux[id],b=Object.assign({},N.lieux[id]);delete b.rev;
      /* ajouté puis retiré avant d'enregistrer, ou pas touché par moi (un autre a pu le changer) : rien à écrire */
      if(!cites[id]||(base.lieux[id]&&sans(base.lieux[id])===sans(b))||(a&&sans(a)===JSON.stringify(b)))continue;
      E.push(["lieux",id,Object.assign(b,{rev})]);if(a)attendus.push(["lieux",id,{rev:a.rev||null}]);avant.push(["lieux",id,a?vyCoCopie(a):null])}
    /* ce qui est corrigé ou dit vérifié n'est plus « supposé » ; les points non touchés gardent leur alerte */
    const S=f.suppose||[],chemins=voyAlertesLevees(d,base.jour.etapes,jour.etapes,sur,voyLieuxCites(Object.assign({},f.jours,{[d]:jour})))
        .concat(E.filter(x=>x[0]==="lieux").map(x=>"lieux/"+x[1])),
      reste=S.filter(x=>{const o=String(x.ou||"");return o!=="jours/"+d&&o!=="jours/"+d+"/etapes"&&!chemins.some(c=>o===c||o.indexOf(c+"/")===0)});
    if(reste.length!==S.length)E.push(["prive","suppose",{liste:reste}]);
    return{E,attendus,resume:true,libelle:"correction du "+voyJourNom(d,true)+" "+(+d.slice(8)),
      annul:g=>{const R=[],at=[];for(const[c,id,old]of avant){const now=(c==="jours"?g.jours:g.lieux)[id],ecrit=E.find(x=>x[0]===c&&x[1]===id)[2];
          if(c==="jours"&&old&&now)for(const k of["vedette","vch"]){if(now[k]!==undefined)old[k]=now[k];else delete old[k]}
          if(old===null){if(c==="jours")R.push([c,id,{rev:voyMarque()}]);else if(voyCles(g.jours).every(k=>k===d||!(g.jours[k].etapes||[]).some(e=>e.lieu===id)))R.push([c,id,null])}
          else R.push([c,id,Object.assign(vyCoCopie(old),{rev:voyMarque()})]);
          if(!now||now.rev!==ecrit.rev)return{erreur:"change"};at.push([c,id,{rev:ecrit.rev}])}
        if(reste.length!==S.length)R.push(["prive","suppose",{liste:S}]);
        return{E:R,attendus:at,resume:true,libelle:"correction"}}}});
  if(VYE.co!==C)return;C.envoi=false;
  if(!code){VYE.co=vyCoEtat(d);VYE.co.msg="Enregistré.";vyCarteOte();vyDessine();return}
  if(code==="change"){await vyRelit();if(VYE.co!==C)return;C.conflit=true}else C.msg=vyEcMsg(code);
  vyCoMaj()}

function vyClicCorriger(a,t){const id=t.dataset.id,C=VYE.co;
  if(a==="corriger"){vyCoOuvre(t.dataset.d);return true}
  if(!C)return false;
  if(a==="co-pt")return true; /* le dessin gère ses points */
  if(a==="co-ok")vyCoEnregistre();
  else if(a==="co-undo")vyCoRevient();
  else if(a==="co-coche"){if(C.coches[id])delete C.coches[id];else C.coches[id]=1;vyCoMaj()}
  else if(a==="co-tout"){const E=vyCoEtapes(),tout=E.every(e=>C.coches[e.id]);C.coches={};if(!tout)for(const e of E)C.coches[e.id]=1;vyCoMaj()}
  else if(a==="co-douteux"){C.coches={};for(const e of vyCoEtapes())if(voyDouteux(e,vyCoLieu(e),VYE.v.suppose,C.d,C.sur))C.coches[e.id]=1;vyCoMaj()}
  else if(a==="co-lot-sur")vyCoLot("sur");
  else if(a==="co-lot-ote"){vyCoPoint();vyCoRefait(vyCoEtapes().filter(e=>!C.coches[e.id]));if(C.coches[C.sel])C.sel="";C.coches={};C.deplace=false;vyCoMaj()}
  else if(a==="co-defaire"){if(!vyCoChange()||confirm("Ce que tu n'as pas enregistré sera perdu. Continuer ?"))vyDefaire().then(c=>{if(VYE.co!==C)return;const d=C.d;VYE.co=vyCoEtat(d);VYE.co.msg=c?vyEcMsg(c):"Enregistrement annulé.";vyCarteOte();vyDessine()})}
  else if(a==="co-force"){const cur=VYE.v.jours[C.d],N=vyCoEtat(C.d);C.jour=voyFusionJour(C.base.jour,C.jour,N.jour);C.lieux=voyFusion(C.base.lieux,C.lieux,N.lieux);
    C.rev=cur&&cur.rev||"";
    /* « vérifié » ne vaut pas pour un point que l'autre appareil a changé : on ne l'a pas vu */
    for(const e of C.base.jour.etapes||[])if(C.sur[e.id]&&JSON.stringify(e)!==JSON.stringify((N.jour.etapes||[]).find(x=>x.id===e.id)))delete C.sur[e.id];
    C.base=N.base;C.histo=[];C.conflit=false;if(vyCoChange())vyCoEnregistre();else{C.msg="Ce point a changé ailleurs : revérifie-le.";vyCoMaj()}}
  else if(a==="co-leur"){VYE.co=vyCoEtat(C.d);vyCarteOte();vyDessine()}
  else if(a==="co-zin"||a==="co-zout"){const[s,w,n,e]=C.cadre||vyCoCadre(),k=a==="co-zin"?.25:-.5,sel=vyCoLieu(vyCoEtape(C.sel)),la=sel?sel.a:(s+n)/2,lo=sel?sel.o:(w+e)/2,h=(n-s)*(1-k)/2,l=(e-w)*(1-k)/2;C.cadre=[la-h,lo-l,la+h,lo+l];vyCoSvg()}
  else if(a==="co-place"){if(C.sel===id&&C.deplace)C.deplace=false;else{C.sel=id;C.deplace=true;$("vyP").scrollTop=0}vyCoMaj()}
  else if(a==="co-haut"||a==="co-bas"){vyCoPoint();vyCoRefait(voyMonte(vyCoEtapes(),id,a==="co-haut"?-1:1));vyCoMaj()}
  else if(a==="co-ote"){vyCoPoint();vyCoRefait(vyCoEtapes().filter(e=>e.id!==id));if(C.sel===id)C.sel="";vyCoMaj()}
  else if(a==="co-vol"){const e=vyCoEtape(id),i=vyCoEtapes().indexOf(e),av=i?vyCoEtapes()[i-1]:vyCoVeille(C.d,VYE.v.jours),vol=voyVol(vyCoLieu(av),vyCoLieu(e));if(e&&vol){vyCoPoint();e.trajet=Object.assign({},e.trajet,{mn:vol,mnSource:"saisi"});delete e.trajet.mnEstime;vyCoMaj()}}
  else return false;
  return true}
