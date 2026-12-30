//~ Carte du vent (#570), sous la météo emportée : une grille de flèches chiffrées sur les côtes, heure par pas de 3 h.
/* Retirable d'un bloc : cette ligne d'inclusion, et rien d'autre ne l'appelle (elle s'accroche à meteo-emport.js).
   Demandée avec les lieux au bouton « Télécharger », gardée à part (la dernière seulement) ; si elle rate, les lieux
   restent. Jamais de flèche sans chiffre du service. */
const CARV={m:new Map(),h:new Map()}; /* h : l'heure regardée, par voyage */ /* une carte par voyage : le voyage ouvert et un voyage rangé ne se mêlent pas */
const carvAdresse=cle=>emportAdresse(cle)+"%2Fcarte";
EMP_LUS.push(async cle=>{let c=null;try{const r=await(await caches.open(EMP_CACHE)).match(carvAdresse(cle));c=r?mtCarteValide(await r.json()):null}catch(_){/* pas de carte */}
  CARV.m.set(cle,c)});
EMP_APRES.push(async(run,lieux,fuseau)=>{try{const g=mtGrille(lieux);if(!g)return;
  const a=await emportDemande("https://api.open-meteo.com/v1/forecast?"+mtQuery(g.pts,fuseau,2)+"&hourly=wind_speed_10m,wind_direction_10m&wind_speed_unit=kn");
  const c=mtCarte(g.pts,a,Date.now(),fuseau);if(!c||run.stop)return;
  await(await caches.open(EMP_CACHE)).put(carvAdresse(run.cle),new Response(JSON.stringify(c)));
  if(run.stop){await emportOte(run.cle);return}CARV.m.set(run.cle,c);CARV.h.delete(run.cle)}
  catch(e){console.warn("carte du vent",e);run.msg="Les lieux sont emportés, mais pas la carte du vent : réessaie plus tard."}});
/* toutes les tranches gardées, dans l'ordre : [date, numéro] ; au départ celle de maintenant */
const carvTemps=c=>Object.keys(c.j).sort().flatMap(d=>c.j[d].map((_,i)=>[d,i]));
function carvIndex(c,T,cle){if(!CARV.h.has(cle)){const x=mtIci(Date.now(),c.fuseau),k=T.findIndex(([d,i])=>d===x.date&&i===Math.floor(x.heure/3));CARV.h.set(cle,Math.max(0,k))}
  return Math.min(Math.max(CARV.h.get(cle),0),T.length-1)}
/* les côtes : le dessin détaillé de l'appli si toutes les escales sont dans sa zone, sinon celui d'Europe, grossier
   (toujours pour un voyage passé, dont la clé commence par « s: ») */
function carvCotes(c,passe){const z=zoneVoyage(),b=!passe&&z&&z.bbox,dans=b&&emportLieux().every(o=>o.lo>=b[0]&&o.lo<=b[2]&&o.la>=b[1]&&o.la<=b[3]);
  const s=Math.min(...c.pts.map(p=>p[0])),n=Math.max(...c.pts.map(p=>p[0])),o=Math.min(...c.pts.map(p=>p[1])),e=Math.max(...c.pts.map(p=>p[1]));
  return(dans?LAND:EUROPE).filter(P=>P.some(q=>q[0]>s-1.5&&q[0]<n+1.5&&q[1]>o-2&&q[1]<e+2))}
function carvDessin(c,[d,i],passe){const la=c.pts.map(p=>p[0]),lo=c.pts.map(p=>p[1]),s=Math.min(...la)-.12,n=Math.max(...la)+.12,o=Math.min(...lo)-.14,e=Math.max(...lo)+.14,
    k=Math.cos((s+n)/2*Math.PI/180),W=340,f=W/((e-o)*k),H=Math.round((n-s)*f),X=x=>((x-o)*k*f),Y=y=>((n-y)*f),cotes=carvCotes(c,passe);
  const colonnes=new Set(lo).size,r=Math.max(8,Math.min(15,W/colonnes/3.4));
  return'<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Carte du vent">'+cotes.map(P=>'<path class="terre" d="M'+P.map(q=>X(q[1]).toFixed(1)+" "+Y(q[0]).toFixed(1)).join("L")+'Z"/>').join("")+
    c.pts.map((p,j)=>{const v=c.j[d][i][j];if(!v)return"";const x=X(p[1]).toFixed(1),y=Y(p[0]).toFixed(1);
      return'<g transform="translate('+x+' '+y+')">'+(v[1]===null?"":'<path class="fleche" transform="rotate('+((v[1]+180)%360)+')" d="M0 '+(-r-11).toFixed(1)+'l5.5 10.5h-11z"/>')+
        '<circle r="'+r.toFixed(1)+'" fill="'+bftCol(bft(v[0]))+'"/><text text-anchor="middle" y="4">'+v[0]+'</text></g>'}).join("")+'</svg>'+
    (cotes.length?"":'<p class="hint2">Pas de dessin des côtes pour cette région.</p>')}
/* la carte est celle de la dernière prévision : elle se cache quand on en lit une ancienne */
EMP_BLOCS.push((cle,vu)=>{const c=CARV.m.get(cle);if(!c||vu>0)return"";const T=carvTemps(c),n=carvIndex(c,T,cle),[d,i]=T[n],vieux=metAge(c.t,Date.now()).old;
  return'<div class="mtc mtcarte" data-cle="'+esc(cle)+'"><h4>Carte du vent</h4><p class="hint2 mtage">'+esc(emportQuand(c.t))+' · en nœuds</p>'+(vieux?'<p class="shw">⚠️ Carte de plus de 24 h : à ne pas suivre sans la rafraîchir.</p>':"")+
    '<div class="'+(vieux?"mtvieux":"")+'">'+carvDessin(c,T[n],cle.slice(0,2)==="s:")+'</div><div class="mtheure"><button class="btn s sm" data-carv="-1"'+(n?"":" disabled")+' aria-label="3 heures plus tôt">‹ 3 h</button><b>'+esc(voyageLe(d+"T12:00").toLocaleDateString("fr-FR",{weekday:"long",day:"numeric"}))+', '+i*3+' h à '+(i*3+3)+' h</b><button class="btn s sm" data-carv="1"'+(n<T.length-1?"":" disabled")+' aria-label="3 heures plus tard">3 h ›</button></div>'+
    '<p class="hint2">Le plus fort sur 3 h. Près des côtes, le vent réel peut différer. Ne remplace pas le bulletin officiel.</p></div>'});
document.addEventListener("click",e=>{const b=e.target.closest("[data-carv]");if(!b)return;const cle=b.closest(".mtcarte").dataset.cle,c=CARV.m.get(cle);if(!c)return;const passe=!!b.closest("#vyMt"),P=$(passe?"vyP":"infoP"),y=P.scrollTop,T=carvTemps(c);
  CARV.h.set(cle,carvIndex(c,T,cle)+ +b.dataset.carv);if(passe)vyMtDessine();else emportDessine();P.scrollTop=y});
