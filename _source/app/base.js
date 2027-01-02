//~ Constantes de la carte, icônes, contenu du voyage, état.
/* Ce que les fichiers ajoutent à un écran du socle : ils s'inscrivent ici, au lieu de réécrire sa fonction. */
const APRES_CREW=[],APRES_ONGLET=[],APRES_INFOS=[],APRES_FERME_INFOS=[],TETE_CREW=[];
/*@inclure donnees/voyage.js*/
/*@inclure donnees/zones.js*/
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
/* ce que le fond de carte détaillée change à la carte (#242) : appelés à chaque vue, et ses bornes de zoom
   (min : largeur la plus petite, en milles ; large : fois la zone de la croisière) */
const APRES_VUE=[],BORNES={min:2,large:1.15};
/* projection : carteXY, dans core.js */
const P=(la,lo)=>carteXY(la,lo);
const fmt=x=>{const v=Math.round(x*2)/2;return(v%1?v.toFixed(1):String(v)).replace(".",",")};
const hav=(a,b)=>{const r=Math.PI/180,dl=(b[0]-a[0])*r/2,dn=(b[1]-a[1])*r/2,h=Math.sin(dl)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dn)**2;return 2*3440.1*Math.asin(Math.sqrt(h))};
const plen=p=>{let s=0;for(let i=1;i<p.length;i++)s+=hav(p[i-1],p[i]);return s};
const mid=p=>{const t=plen(p)/2;let a=0;for(let i=1;i<p.length;i++){const d=hav(p[i-1],p[i]);if(a+d>=t){const f=(t-a)/d;return[p[i-1][0]+f*(p[i][0]-p[i-1][0]),p[i-1][1]+f*(p[i][1]-p[i-1][1])]}a+=d}return p[p.length-1]};
const LEN={};for(const k in ROUTES)LEN[k]=plen(ROUTES[k]);
const osm=(la,lo)=>"https://map.openseamap.org/?zoom=15&lat="+la+"&lon="+lo;
/* couleur d'un jour ou d'un type, et celle du texte posé dessus (#142) : à mettre dans un style="…" */
const cvar=c=>"--c:"+c+";--t:"+texteSur(c);
const okU=k=>typeof k==="string"&&/^https:\/\/[^\s"'<>`\\]+$/.test(k);const img=k=>!k?"":PHOTOS[k]||(okU(k)?k:"");const phm=k=>PH[k]||{c:"",a:"",u:okU(k)?k:""};
const desk=()=>matchMedia("(min-width:900px)").matches;
const reduced=()=>matchMedia("(prefers-reduced-motion:reduce)").matches;

/* ---------- icônes ---------- */
const IC={
 anchor:"M12 6.2V20.5M8.2 10h7.6M5 14.2c.4 3.6 3.3 6.3 7 6.3s6.6-2.7 7-6.3M12 2.6a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 1 1 0-3.6",
 wave:"M3 9.5c1.5-1.7 3-1.7 4.5 0s3 1.7 4.5 0 3-1.7 4.5 0 3 1.7 4.5 0M3 15.5c1.5-1.7 3-1.7 4.5 0s3 1.7 4.5 0 3-1.7 4.5 0 3 1.7 4.5 0",
 bag:"M5.2 8.2h13.6l-1.2 12.3H6.4zM9 8.2V6.8a3 3 0 0 1 6 0v1.4",
 house:"M3.8 11.8 12 4.8l8.2 7M6.5 10.2v10h11v-10M10 20.2v-5h4v5",
 walk:"M13.5 4.5a1.6 1.6 0 1 1 0 .1M10 21l2.2-6.2L15 17v4M9.2 12.6l1.7-4.4 3.7 1.3 2 3M10.9 8.2 7.5 10v3.4",
 cols:"M3.5 9.5 12 4.5l8.5 5M5 9.5h14M6.5 9.5v8.5M10 9.5v8.5M14 9.5v8.5M17.5 9.5v8.5M4 20.5h16",
 sun:"M3 18.5h18M6.5 15.5a5.5 5.5 0 0 1 11 0M12 5.5v2.2M5.6 8.6l1.5 1.5M18.4 8.6l-1.5 1.5M2.8 15.5h1.6M19.6 15.5h1.6"
};
const ico=(k,st)=>'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"'+(st?' style="'+st+'"':'')+'><path d="'+IC[k]+'"/></svg>';
const TY={base:{l:"Port de base",i:"house"},nuit:{l:"Nuit au mouillage",i:"anchor"},port:{l:"Escale au port",i:"bag"},bain:{l:"Bain & pause",i:"wave"},terre:{l:"À terre",i:"walk"},rando:{l:"Rando",i:"walk"},visite:{l:"Visite",i:"cols"},vue:{l:"Point de vue",i:"sun"}};
const isAct=o=>!!o&&["rando","visite","vue","resto"].includes(o.type);const OCH="#c27a1e";

/* ---------- photos ---------- */
/*@inclure donnees/photos.js*/

/* ---------- jours ---------- */
/*@inclure donnees/itineraire.js*/
let DAYS=[],DAY={},PROG={},DAYO={},USED=new Set(),TOT=0,TOTL=0;const SYN=new Set();const NAV_T=["nuit","port","bain","base"],ACT_T=["rando","visite","vue","resto"];
const LONGC="#7a1faf",NAVY="#0a3b58";

/* ---------- escales ---------- */
/*@inclure donnees/escales.js*/
let W_MAIN=[],W_LONG=[]; /* escales de la semaine, sans et avec l'option longue : calculées par applyProg */
const LANDLBL=[["LEFKADA",38.73,20.64,-72],["MEGANISI",38.645,20.775,-35],["KALAMOS",38.635,20.885,-32],["KASTOS",38.575,20.935,-60],["ATOKOS",38.462,20.83,0],["ITHAQUE",38.42,20.672,-62],["CÉPHALONIE",38.34,20.575,-75],["ACARNANIE",38.80,20.93,0],["ARKOUDI",38.538,20.73,0],["SKORPIOS",38.705,20.765,0]];
const SEALBL=[["MER INTÉRIEURE",38.715,20.85,0],["MER IONIENNE",38.66,20.505,-75]];

/* ---------- état ---------- */
const S={placing:null,finPose:0,editing:false,sheetId:null,day:null,top:false,long:false,sel:null,vb:null,touched:false,act:0,list:[],mini:false};
let LONGCOUPE=false; /* un jour sur place retire l'option longue (#696) */
const eff=d=>S.long&&!LONGCOUPE&&LONGD[d.id]?{...d,...LONGD[d.id],lg:1}:d;
const dayLen=d=>d.segs.reduce((s,k)=>s+LEN[k],0);
/* la base du voyage, par son nom, et si on y dort la première et la dernière nuit (#450) */
const nomBase=()=>{const o=BY[VOYAGE.roles.base];return o?o.short:""};
const nuitsBase=()=>{const n=DAYS.map(d=>d.night).filter(Boolean);return n.length>1&&[n[0],n[n.length-1]].every(x=>x===VOYAGE.roles.base)};
/* le trajet du premier soir : toujours pâle et en pointillé, jamais dans le cadre de la carte */
const horsProg=k=>k===VOYAGE.roles.premierSoir;
const segDay=k=>k[0]==="L"?"long":k.slice(0,3);
const segCol=k=>{const d=segDay(k);return d==="long"?LONGC:DAY[d].c};
const stopCol=o=>isAct(o)?OCH:o.type==="base"?NAVY:o.day==="long"?LONGC:DAY[o.day].c;
/* jour d'une escale ou d'une sortie réservée à l'option longue */
/* (sans option longue : aucun, null) */
const jourLong=(id,genre)=>joursLongs()[((VOYAGE.roles.debutLongue||{})[genre]||[]).includes(id)?0:1]||null;
const dayOfAct=o=>o.day==="long"?jourLong(o.near,"sorties"):o.day;
const dayCol=d=>d.lg?LONGC:d.c;
const navH=mn=>{const h=mn/VOYAGE.noeuds;return h<1?"< 1 h":"≈ "+String(Math.round(h*2)/2).replace(".",",")+" h"};
const cardCol=it=>it.k==="ov"?(it.d==="week"?"#14a8bd":it.d==="top"?"#d99a00":dayCol(eff(DAY[it.d]))):stopCol(BY[it.id]);
const seqOf=d=>d.seq||d.stops;
function mustList(){const out=[];DAYS.forEach(d0=>seqOf(eff(d0)).forEach(id=>{if(BY[id]&&BY[id].star&&!out.includes(id))out.push(id)}));return out}

const RK=()=>Object.keys(ROUTES).filter(k=>USED.has(k));
/* la page demo/ (#345) remplace la ligne suivante par ses voyages inventés ; ici, rien */
/*@demo*/
applyProg();
