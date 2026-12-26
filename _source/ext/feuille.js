//~ Feuille de route à imprimer (#90).
/* Une page à part : la semaine telle que le programme l'affiche, la VHF et les numéros publics.
   Ni photo, ni note, ni horaire, ni prénom, ni contact privé, ni position, ni indicatif, ni prix :
   elle peut traîner sur la table à cartes ou partir chez un proche. Équipage seulement. */
let FRADR=""; /* l'adresse complète, retirée tant que la feuille est ouverte */
const frQuand=t=>new Date(t).toLocaleString("fr-FR",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});
const frProg=()=>progReady()&&!SYNC.cache&&navigator.onLine?"Programme à jour au "+frQuand(now()):SNAP.at?"Programme reçu le "+frQuand(SNAP.at)+" (non synchronisé)":"Programme d'origine (non synchronisé)";
const frVerif=x=>x.sur?"":" <b>(à vérifier)</b>";
function frHtml(){
  const L=lignesFeuille(DAYS.map(eff).map(d=>({jour:d.D,escales:d.stops.filter(x=>BY[x]).map(x=>({nom:BY[x].short,type:BY[x].type})),
    nuit:d.id!==VOYAGE.roles.dernier&&d.night&&BY[d.night]?{nom:BY[d.night].short,type:BY[d.night].type}:null,mn:dayLen(d),longue:d.lg})));
  return'<div class="frp"><div class="fra"><button type="button" data-fr="p">🖨️ Imprimer ou PDF</button><button type="button" data-fr="x">Fermer</button></div>'+
    '<p class="frh">Si rien ne se passe, ouvre l\'appli dans le navigateur du téléphone, avec ton lien d\'invitation.</p>'+
    '<h1>'+esc(VOYAGE.nom)+' · feuille de route</h1><p>'+esc(frProg())+'</p>'+
    '<table><thead><tr><th>Jour</th><th>Escales</th><th>Nuit</th><th>MN</th></tr></thead><tbody>'+
    L.map(l=>'<tr><td>'+esc(l.jour)+(l.longue?"<br><i>option longue</i>":"")+'</td><td>'+esc(l.escales)+'</td><td>'+esc(l.nuit)+'</td><td>'+(l.mn>=.5?fmt(l.mn):"—")+'</td></tr>').join("")+
    '</tbody></table><h2>VHF</h2><ul>'+SEC_CANAUX.map(c=>'<li><b>Canal '+esc(c.canal)+'</b> : '+esc(c.usage)+frVerif(c)+'</li>').join("")+'</ul>'+
    URG_GROUPES.map(g=>{const l=URG.filter(u=>u.groupe===g.id&&u.feuille!==false);return l.length?'<h2>Urgences · '+esc(g.titre)+'</h2><ul>'+l.map(u=>'<li>'+esc(u.nom)+' : <b>'+esc(u.tel)+'</b>'+frVerif(u)+'</li>').join("")+'</ul>':''}).join("")+'</div>'}
function frOpen(){if($("feuille")||!TK||VIS)return;
  usage("feuille");
  const v=document.createElement("div");v.id="feuille";v.setAttribute("role","dialog");v.setAttribute("aria-modal","true");v.setAttribute("aria-label","Feuille de route");
  v.innerHTML=frHtml();v.onclick=e=>{const b=e.target.closest("[data-fr]");if(!b)return;if(b.dataset.fr==="x")frClose();else window.print()};
  document.body.appendChild(v);document.body.classList.add("impfeuille");
  /* Le navigateur peut imprimer l'adresse en pied de page : sans la fin, la clé n'y est pas. Fait
     après l'entrée de « retour » (fermer.js), pour que l'entrée d'en dessous garde l'adresse entière. */
  FRADR=location.href;syncHist();history.replaceState(history.state,"",location.pathname+location.search);
  v.querySelector('[data-fr="p"]').focus({preventScroll:true})}
function frClose(){const v=$("feuille");if(!v)return;
  history.replaceState(history.state,"",FRADR);v.remove();document.body.classList.remove("impfeuille");
  if($("feuilleB"))$("feuilleB").focus({preventScroll:true})}
if($("feuilleB")){$("feuilleB").hidden=!TK||VIS;$("feuilleB").onclick=frOpen}
