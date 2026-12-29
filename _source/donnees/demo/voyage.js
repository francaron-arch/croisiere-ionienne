//~ Démo à partager (#345) : la semaine réduite à 3 jours, et Naples (inventé, photos sans personne). Posé avant le
//~ premier applyProg(), seulement dans la page demo/ : la vraie appli ne contient pas ce fichier.
{
const court=t=>{const m=String(t||"").match(/^.*?[.!?](\s|$)/);return m?m[0].trim():t||""};
const garder=(a,ids)=>{const k=ids.map(id=>a.find(o=>o.id===id));a.splice(0,a.length,...k);
  k.forEach(o=>{o.desc=court(o.desc);delete o.tip; /* les conseils citent le bateau et l'équipage réels */for(const f of["moor","warn","serv","from","hist","tips"])if(typeof o[f]==="string")o[f]=court(o[f])})};
/* ni jour de départ, ni option longue : les rôles du voyage suivent les jours gardés */
const roles=Object.assign(VOYAGE.roles,{premier:"sam",dernier:"aucun",finNav:"aucun",parDefaut:"dim",avantLongues:"dim",longues:[],debutLongue:{escales:[],sorties:[]}});
if(window.DEMO_VOYAGE!=="nap"){
  garder(STOPS0,["ligia","skorpios","abelike","kalamos"]);STOPS0[1].star=1;STOPS0[0].when="Sa 21 · soir";garder(POIS0,["katomeri","kalVillage"]);
  DAYS0.splice(3);
  /* la photo de la base montre le vrai bateau : la démo en prend une autre (#478) */
  STOPS0[0].ph=DAYS0[0].ph="fiskardo";
  Object.assign(DAYS0[1],{t:"Skorpios et Meganisi",stops:["skorpios","abelike"],seq:["skorpios","abelike","katomeri"],segs:[],tl:[["09:00","Départ"],["10:00","Bain à Skorpios"],["15:00","Nuit à l'ancre à Abelike"]]});
  Object.assign(DAYS0[2],{t:"Kalamos et retour",stops:["kalamos","abelike"],seq:["kalamos","kalVillage","abelike"],segs:[],night:"abelike",ph:"portLeone",tl:[["09:30","Départ d'Abelike"],["11:30","Kalamos : eau et courses"],["16:00","Retour à l'ancre à Abelike"]]});
  DAYS0[0].tl=[["14:00","Arrivée à bord"],["17:00","Courses"],["20:00","Dîner au port, nuit au ponton"]];
  VOYAGE.retour="2027-08-23T21:00";VOYAGE.jours.splice(3);
}else{
  Object.assign(VOYAGE,{nom:"Escapade à Naples",zone:"naples",depart:"2025-08-02T14:00",retour:"2025-08-03T21:00",jours:[{id:"sam",le:"2025-08-02"},{id:"dim",le:"2025-08-03"}]});
  roles.base="procida";
  VOYAGE.photos={semaine:"np3",incontournables:"np1"};delete VOYAGE.vent; /* le vent de Grèce n'est pas celui de Naples */
  for(const[k,c]of[["np1","Procida"],["np2","Ischia Ponte"],["np3","Au mouillage au couchant"],["np4","La mer formée devant Ischia"]]){PHOTOS[k]="photos/"+k+".jpg";PH[k]={c,a:"photo du bord",u:"#"}}
  const e=(id,type,day,la,lo,short,name,when,pitch,ph,star)=>({id,type,day,la,lo,short,name,when,pitch,desc:pitch,ph,star});
  STOPS0.splice(0,STOPS0.length,
    e("procida","nuit","sam",40.7665,14.0320,"Procida","Corricella, Procida","Sa · 16:00","Le port aux maisons de toutes les couleurs.","np1",1),
    e("ponte","bain","dim",40.7280,13.9690,"Ischia Ponte","Ischia Ponte","Di · 11:00","Le château aragonais au bout de sa digue.","np2",1),
    e("angelo","nuit","dim",40.6920,13.8930,"Sant'Angelo","Sant'Angelo, Ischia","Di · 18:30","Le soir à l'ancre.","np3"));
  POIS0.splice(0,POIS0.length);
  DAYS0.splice(0,DAYS0.length,
    {id:"sam",d:"Sa 2",D:"Samedi 2 août",c:"#ce3d48",t:"Procida",stops:["procida"],seq:["procida"],segs:[],ph:"np1",night:"procida",tl:[["14:00","Départ"],["16:00","Corricella"]]},
    {id:"dim",d:"Di 3",D:"Dimanche 3 août",c:"#3b8bd4",t:"Ischia",stops:["ponte","angelo"],seq:["ponte","angelo"],segs:[],ph:"np2",night:"angelo",tl:[["09:15","Départ de Procida"],["11:00","Ischia Ponte"],["18:30","Sant'Angelo"]]});
  for(const k in ROUTES)delete ROUTES[k];for(const k in LEN)delete LEN[k];for(const k in SEGS)delete SEGS[k];
  LAND.splice(0,LAND.length,...window.DEMO_COTE);
  LANDLBL.splice(0,LANDLBL.length,["ISCHIA",40.722,13.910,0],["PROCIDA",40.752,14.012,0]);
  SEALBL.splice(0,SEALBL.length,["GOLFE DE NAPLES",40.735,14.16,0]);
  /* la carte et les routes en mer se cadrent sur la baie */
  window.CADRE_CARTE=[40.88,13.80,40.62,14.30];window.CADRE_MER={la0:40.6,lo0:13.75,dla:0.0015,dlo:0.0019,h:220,w:360};
}
for(const k in LONGD)delete LONGD[k];
delete PH.ligia; /* son crédit cite l'annonce du vrai bateau : absent des deux démos (#478) */
/* les routes en mer se calculent dès le premier applyProg(), avant que core.js n'ait posé son cadre */
SEA=window.CADRE_MER||{la0:38.2,lo0:20.35,dla:0.0015,dlo:0.0019,h:534,w:422};
}
