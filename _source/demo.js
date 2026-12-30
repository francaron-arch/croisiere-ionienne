/* =====================================================================
   demo.js : « Données d'essai », pour la RECETTE seulement.

   build_repo.py n'injecte ce fichier (après ext.js, dans la même fonction) que
   pour --recette : la vraie appli ne le contient pas. En recette, tout est écrit
   sous trips/rec_<clé> (tripPath, core.js).

   Sommaire
   - demoData ........ le faux équipage et ses ajouts (fonction pure, testée par unit.js)
   - demoFill ........ écrit ces données, avec des photos de l'appli
   - demoClear ....... retire ces seules données (identifiants « demo- »)
   - bloc à l'écran .. en haut de la rubrique Équipage
   ===================================================================== */

/* Tout identifiant créé ici commence par DEMO : c'est ce qui permet de retirer les données
   fictives sans toucher à ce qui a été saisi à la main. */
const DEMO="demo-";
/* now : date en ms ; photos : images JPEG intégrées (liste, éventuellement vide) ; keys : questions du quiz. */
function demoData(now,photos,keys){
  const ph=i=>photos.length?photos[i%photos.length]:"",H=36e5,id=(c,i)=>DEMO+c+i;
  const names=["Alice","Bastien","Chloé","Diego","Elsa","Farid","Gaëlle","Hugo"],m=i=>id("m",i%names.length);
  const out={crew:{},ideas:{},envies:{},polls:{},bring:{},docs:{},news:{},carnet:{},carnetp:{},quiz:{},manoeuvres:{},notes:{}};
  /* météo fictive des jours d'essai (#35) : les dates du voyage n'ont pas encore de relevé */
  const wx=(day,kn,dir,code,t)=>{out.carnet["meteo-"+day]={day,at:now,wx:{kn,dir,code,t},spot:"",auto:true,demo:true}};
  names.forEach((n,i)=>out.crew[m(i)]={name:n+" (essai)",uids:[],at:now-(20-i)*H,...(i<3?{badges:["quiz","ordre","epeler","vocab","noeuds"].slice(0,5-2*i)}:{})});
  const votes=l=>Object.fromEntries(l.map(i=>[m(i),true]));
  /* 3 escales proposées (nuit, port, bain) et 3 simples idées */
  [["Mouillage d'essai à Vliho","mouillage","nuit","dim",38.672,20.706,[0,1,2,3,4],[5]],
   ["Port d'essai à Spartochori","autre","port","lun",38.6555,20.7665,[1,3],[0,2]],
   ["Baignade d'essai à Dessimi","plage","bain","dim",38.6665,20.7125,[2,4,6],[]],
   ["Taverne d'essai à Kioni","resto","","mar",38.4480,20.6955,[0,1,5,6,7],[]],
   ["Balade d'essai à Kalamos","rando","","",38.6215,20.9295,[3],[4]],
   ["Bar d'essai à Fiskardo","bar","","s28",38.4597,20.5772,[],[]]
  ].forEach(([t,cat,stop,day,la,lo,yes,no],i)=>out.ideas[id("i",i)]={t,cat,note:"Idée fictive, pour essayer l'appli.",url:"",img:ph(i),imgc:ph(i)?"photo de l'appli":"",near:"",la,lo,stop,day,likes:votes(yes),nons:votes(no),by:m(i),at:now-(12-i)*H});
  const wish=[["skorpios","kioni"],["grotte","atokos"],["atokos","foki"],["kioni"],["gidaki","sarakiniko"],["abelike","atokos"],["foki"],["grotte","kioni"]];
  const nope=[[],["kalamos"],[],["vathyIth"],[],["kalamos"],["kastos"],[]];
  wish.forEach((s,i)=>out.envies[m(i)]={s,r:nope[i]});
  [["Essai : dîner de mercredi soir ?",["À bord","Au restaurant","Peu importe"],[0,1,1,1,0,2]],
   ["Essai : réveil à 7 h pour la rando ?",["Partant","Je dors"],[0,0,1,1,1]]
  ].forEach(([q,opts,v],i)=>out.polls[id("p",i)]={q,opts,votes:Object.fromEntries(v.map((c,k)=>[m(k),c])),by:m(i),at:now-(8-i)*H,closed:false});
  ["Essai : jeu de pétanque","Essai : guitare","Essai : hamac","Essai : filet de pêche","Essai : cafetière italienne"].forEach((t,i)=>out.bring[id("b",i)]={t,who:i<3?m(i+2):null,by:m(i),at:now-(9-i)*H});
  [["vol",m(0),"Essai : vol aller Orly → Préveza","2027-08-21T08:00"],["taxi","","Essai : taxi aéroport → Ligia","2027-08-21T12:30"],["hotel",m(1),"Essai : nuit à Lefkada","2027-08-20T18:00"]]
    .forEach(([cat,who,t,when],i)=>out.docs[id("d",i)]={cat,who,t,when,ref:"ESSAI"+i,tel:"",url:"",note:"Réservation fictive.",by:m(i),at:now-(6-i)*H});
  ["Essai : pensez à vos maillots de rechange.","Essai : rendez-vous à la marina à 16 h."].forEach((t,i)=>out.news[id("n",i)]={t,by:"skipper",at:now-(2-i)*H});
  [["sam","Arrivée à bord, on prend nos cabines."],["dim","Premier plongeon !"],["lun","Courses à Kalamos puis sieste."],["mar","Coucher de soleil sur les moulins."],["mer","Rando avant la chaleur."]]
    .forEach(([day,text],i)=>out.carnet[id("c",i)]={day,text:"Essai : "+text,img:ph(i+1),by:m(i),at:now-(5-i)*H});
  wx("sam",8,315,0,30);wx("dim",12,315,2,29);wx("lun",15,292,0,31);
  /* lieux notés et livre de bord d'essai (#315) : en recette, la position ne se lit que pendant la croisière */
  out.carnet["pos-"+DEMO+"1"]={day:"lun",at:now-3*H,pos:{la:38.700,lo:20.745}};
  out.carnet[id("c",2)].pos={la:38.622,lo:20.930};
  out.carnet["bord-lun"]={day:"lun",at:now,demo:true,dep:"09:30",arr:"16:10",moteur:1.5,voiles:"Grand-voile et génois",baro:1014,eau:"¾",gasoil:"plein",ev:{[DEMO+"e1"]:{h:"11:20",x:"Essai : dauphins à tribord."},[DEMO+"e2"]:{h:"16:10",x:"Essai : mouillage, ancre tenue."}}};
  [["jeu","Des dauphins devant l'étrave ?"],["ven","Dernière baignade."]]
    .forEach(([day,text],i)=>out.carnetp[id("q",i)]={day,text:"Essai : "+text,img:ph(i+6),by:m(i+5),at:now-(3-i)*H});
  /* notes d'escale : l'identifiant doit être <équipier>_<escale> (cleanNotes) */
  [[1,"kioni","Essai : s'amarrer cul à quai, côté église."],[4,"kioni","Essai : la taverne du bout pour le poisson."],[2,"atokos","Essai : arriver avant midi, il y a peu de place."]]
    .forEach(([i,s,t],n)=>out.notes[m(i)+"_"+s]={s,by:m(i),t,at:now-(4-n)*H});
  /* grand quiz : six joueurs, de plus en plus loin et de moins en moins justes */
  /* les trois premiers ont aussi des passages (barème 2.27, #410) : erreurs, étoile et temps à l'écran */
  const series=quizSeries(keys||[]),noms=Object.keys(series).slice(0,3);
  (keys||[]).length&&[54,40,30,20,12,5].forEach((n,i)=>out.quiz[m(i)]={a:Object.fromEntries(keys.slice(0,n).map((k,j)=>[k,(j*7+i*3)%10<7-i?105+(j*11+i*7)%45:1+(j+i)%2])),c:{},
    m:Object.fromEntries(i<3?noms.map((s,j)=>[s+":"+series[s].length+":"+(i+j)%3+":"+(38+i*9+j*4),1]):[])});
  return out}

/* Fiche du bateau fictive (rubrique Sécurité). Un seul document, sans « demo- » : on ne l'écrit
   que si elle est vide, et on ne la retire que si rien n'y a été changé. Le nom et le nombre
   de personnes, connus d'avance, ne sont pas touchés. */
const DEMOBOAT={indicatif:"SVESSAI",mmsi:"237000000",vhf:"Essai : table à cartes",gilets:"Essai : coffre du carré",extincteurs:"Essai : cuisine et cabines",radeau:"Essai : à l'arrière",trousse:"Essai : sous la banquette"};
const isDemoBoat=b=>{const k=Object.keys(b||{});return k.length===Object.keys(DEMOBOAT).length&&k.every(x=>b[x]===DEMOBOAT[x])};

/* ----- écran (absent des tests unitaires, qui chargent ce fichier sans navigateur) ----- */
if(typeof document!=="undefined"&&window.RECETTE===true){
  /* dossiers que seul le skipper peut écrire (règles Firestore) */
  const SKONLY=["news","carnet"],noBoat=()=>!Object.keys(DATA.boat).length;
  let busy=false;
  const ready=()=>!!(ST&&TK&&SYNC.ready&&!VIS);
  /* photos réelles de l'appli, réduites comme une photo du téléphone ; une photo illisible est sautée */
  const demoPhotos=async()=>{const out=[];
    for(const k of ["kioni","atokos","grotte","foki","abelike","gidaki","kastosSunrise","phare"].filter(k=>PHOTOS[k]))
      try{const img=new Image();img.src=PHOTOS[k];await img.decode();out.push(toJpeg(img))}catch(e){console.warn("photo d'essai",k,e)}
    return out};
  const demoFill=async()=>{if(!ready()||busy)return;busy=true;renderCrew();
    try{const d=demoData(Date.now(),await demoPhotos(),QKEYS),n=WFAILS;
      for(const c in d)if(ISSK||!SKONLY.includes(c))for(const id in d[c]){
        if(d[c][id].wx&&DATA.wx[d[c][id].day]||id.startsWith("bord-")&&DATA.bord[d[c][id].day])continue; /* météo ou livre déjà là : pas écrasés */
        ST.set(c,id,d[c][id])}
      if(ISSK&&noBoat())ST.set("boat","fiche",DEMOBOAT);
      if(WFAILS===n)toast(ISSK?"Données d'essai ajoutées":"Ajoutées, sans annonces, carnet publié ni fiche du bateau (réservés au skipper)",5000)}
    finally{busy=false;renderCrew()}};
  const demoClear=()=>{if(!ready()||!confirm("Retirer toutes les données d'essai ? Ce que tu as saisi toi-même reste."))return;
    /* une escale fictive retenue au programme en sort aussi (jamais une escale d'origine) */
    if(ISSK)allIdeas().filter(i=>i.id.startsWith(DEMO)&&i.prog&&![...STOPS0,...POIS0].some(o=>o.id===i.prog)).forEach(i=>ST.del("prog",i.prog));
    for(const c in demoData(0,[]))if(ISSK||!SKONLY.includes(c))(c==="ideas"?allIdeas():DATA[c]).filter(x=>x.id.startsWith(DEMO)).forEach(x=>ST.del(c,x.id));
    if(ISSK)Object.values(DATA.wx).filter(w=>w.demo).forEach(w=>ST.del("carnet",wxId(w.day))); /* corrigée à la main, elle n'est plus d'essai */
    if(ISSK){DATA.ici.filter(x=>x.id.startsWith("pos-"+DEMO)).forEach(x=>ST.del("carnet",x.id));Object.entries(DATA.bord).filter(([,b])=>b.demo).forEach(([day])=>ST.del("carnet","bord-"+day))}
    if(ISSK&&isDemoBoat(DATA.boat))ST.del("boat","fiche");
    toast("Données d'essai retirées")};
  const demoBlock=()=>{const has=DATA.crew.some(x=>x.id.startsWith(DEMO));
    return'<div class="note" id="demoB"><b>🧪 Données d\'essai (recette seulement)</b><br>Un faux équipage avec idées, votes, listes, résas, annonces, carnet et fiche du bateau. La vraie appli n\'est pas touchée.'+
      '<div class="pa" style="margin-top:8px"><button type="button" class="btn sm" data-demo="fill"'+(busy||!SYNC.ready?" disabled":"")+'>'+(busy?"Ajout en cours…":"Remplir")+'</button>'+
      '<button type="button" class="btn s sm" data-demo="clear"'+(busy||!has?" disabled":"")+'>Retirer</button></div>'+
      '<div class="pa" style="margin-top:8px"><button type="button" class="btn s sm" data-demo="nouv">Revoir « Nouveau dans l\'appli »</button></div></div>'};
  TETE_CREW.push(demoBlock);
  $("crewP").addEventListener("click",e=>{const t=e.target.closest("[data-demo]");if(!t)return;if(t.dataset.demo==="fill")demoFill();
    /* la fenêtre ne passe qu'une fois par nouveauté (#392) : ici on l'oublie, pour l'essayer */
    else if(t.dataset.demo==="nouv"){LS.set(nvKey(),"0");location.reload()}else demoClear()});
}
