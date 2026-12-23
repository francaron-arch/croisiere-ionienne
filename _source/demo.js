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
/* now : date en ms ; photos : images JPEG intégrées (liste, éventuellement vide). */
function demoData(now,photos){
  const ph=i=>photos.length?photos[i%photos.length]:"",H=36e5,id=(c,i)=>DEMO+c+i;
  const names=["Alice","Bastien","Chloé","Diego","Elsa","Farid","Gaëlle","Hugo"],m=i=>id("m",i%names.length);
  const out={crew:{},ideas:{},envies:{},polls:{},bring:{},shop:{},exp:{},docs:{},news:{},carnet:{},carnetp:{}};
  names.forEach((n,i)=>out.crew[m(i)]={name:n+" (essai)",uids:[],at:now-(20-i)*H});
  const votes=l=>Object.fromEntries(l.map(i=>[m(i),true]));
  /* 3 escales proposées (nuit, port, bain) et 3 simples idées */
  [["Mouillage d'essai à Vliho","mouillage","nuit","dim",38.672,20.706,[0,1,2,3,4],[5]],
   ["Port d'essai à Spartochori","autre","port","lun",38.6555,20.7665,[1,3],[0,2]],
   ["Baignade d'essai à Dessimi","plage","bain","dim",38.6665,20.7125,[2,4,6],[]],
   ["Taverne d'essai à Kioni","resto","","",38.4480,20.6955,[0,1,5,6,7],[]],
   ["Balade d'essai à Kalamos","rando","","",38.6215,20.9295,[3],[4]],
   ["Bar d'essai à Fiskardo","bar","","",38.4597,20.5772,[],[]]
  ].forEach(([t,cat,stop,day,la,lo,yes,no],i)=>out.ideas[id("i",i)]={t,cat,note:"Idée fictive, pour essayer l'appli.",url:"",img:ph(i),imgc:ph(i)?"photo de l'appli":"",near:"",la,lo,stop,day,likes:votes(yes),nons:votes(no),by:m(i),at:now-(12-i)*H});
  const wish=[["skorpios","kioni"],["grotte","atokos"],["atokos","foki"],["kioni"],["gidaki","sarakiniko"],["abelike","atokos"],["foki"],["grotte","kioni"]];
  const nope=[[],["kalamos"],[],["vathyIth"],[],["kalamos"],["kastos"],[]];
  wish.forEach((s,i)=>out.envies[m(i)]={s,r:nope[i]});
  [["Essai : dîner de mercredi soir ?",["À bord","Au restaurant","Peu importe"],[0,1,1,1,0,2]],
   ["Essai : réveil à 7 h pour la rando ?",["Partant","Je dors"],[0,0,1,1,1]]
  ].forEach(([q,opts,v],i)=>out.polls[id("p",i)]={q,opts,votes:Object.fromEntries(v.map((c,k)=>[m(k),c])),by:m(i),at:now-(8-i)*H,closed:false});
  ["Essai : jeu de pétanque","Essai : guitare","Essai : hamac","Essai : filet de pêche","Essai : cafetière italienne"].forEach((t,i)=>out.bring[id("b",i)]={t,who:i<3?m(i+2):null,by:m(i),at:now-(9-i)*H});
  [["sam:ligia","Essai : 6 packs d'eau"],["sam:ligia","Essai : café et thé"],["lun:kalamos","Essai : tomates et feta"],["lun:kalamos","Essai : pain"],["mer:vathyIth","Essai : glaçons"],["autre","Essai : charbon"]]
    .forEach(([g,t],i)=>out.shop[id("s",i)]={t,g,done:i%3===0,doneBy:i%3===0?m(i):null,by:m(i),at:now-(9-i)*H});
  /* montants en centimes ; for vide = tout le monde */
  [["Courses du samedi",18640,0,[]],["Essence de l'annexe",3250,1,[]],["Taverne",21000,2,[0,1,2,3,4]],["Glaces",1875,3,[3,4,5]]]
    .forEach(([l,amt,p,f],i)=>out.exp[id("e",i)]={l:"Essai : "+l,amt,payer:m(p),for:f.map(m),by:m(p),at:now-(7-i)*H});
  [["vol",m(0),"Essai : vol aller Orly → Préveza","2027-08-21T08:00"],["taxi","","Essai : taxi aéroport → Ligia","2027-08-21T12:30"],["hotel",m(1),"Essai : nuit à Lefkada","2027-08-20T18:00"]]
    .forEach(([cat,who,t,when],i)=>out.docs[id("d",i)]={cat,who,t,when,ref:"ESSAI"+i,tel:"",url:"",note:"Réservation fictive.",by:m(i),at:now-(6-i)*H});
  ["Essai : pensez à vos maillots de rechange.","Essai : rendez-vous à la marina à 16 h."].forEach((t,i)=>out.news[id("n",i)]={t,by:"skipper",at:now-(2-i)*H});
  [["sam","Arrivée à bord, on prend nos cabines."],["dim","Premier plongeon !"],["lun","Courses à Kalamos puis sieste."],["mar","Coucher de soleil sur les moulins."],["mer","Rando avant la chaleur."]]
    .forEach(([day,text],i)=>out.carnet[id("c",i)]={day,text:"Essai : "+text,img:ph(i+1),by:m(i),at:now-(5-i)*H});
  [["jeu","Des dauphins devant l'étrave ?"],["ven","Dernière baignade."]]
    .forEach(([day,text],i)=>out.carnetp[id("q",i)]={day,text:"Essai : "+text,img:ph(i+6),by:m(i+5),at:now-(3-i)*H});
  return out}

/* ----- écran (absent des tests unitaires, qui chargent ce fichier sans navigateur) ----- */
if(typeof document!=="undefined"&&window.RECETTE===true){
  /* dossiers que seul le skipper peut écrire (règles Firestore) */
  const SKONLY=["news","carnet"];
  let busy=false;
  const ready=()=>!!(ST&&TK&&SYNC.ready&&!VIS);
  /* photos réelles de l'appli, réduites comme une photo du téléphone ; une photo illisible est sautée */
  const demoPhotos=async()=>{const out=[];
    for(const k of ["kioni","atokos","grotte","foki","abelike","gidaki","kastosSunrise","phare"].filter(k=>PHOTOS[k]))
      try{const img=new Image();img.src=PHOTOS[k];await img.decode();out.push(toJpeg(img))}catch(e){console.warn("photo d'essai",k,e)}
    return out};
  const demoFill=async()=>{if(!ready()||busy)return;busy=true;renderCrew();
    try{const d=demoData(Date.now(),await demoPhotos()),n=WFAILS;
      for(const c in d)if(ISSK||!SKONLY.includes(c))for(const id in d[c])ST.set(c,id,d[c][id]);
      if(WFAILS===n)toast(ISSK?"Données d'essai ajoutées":"Ajoutées, sans annonces ni carnet publié (réservés au skipper)",5000)}
    finally{busy=false;renderCrew()}};
  const demoClear=()=>{if(!ready()||!confirm("Retirer toutes les données d'essai ? Ce que tu as saisi toi-même reste."))return;
    /* une escale fictive retenue au programme en sort aussi (jamais une escale d'origine) */
    if(ISSK)DATA.ideas.filter(i=>i.id.startsWith(DEMO)&&i.prog&&![...STOPS0,...POIS0].some(o=>o.id===i.prog)).forEach(i=>ST.del("prog",i.prog));
    for(const c in demoData(0,[]))if(ISSK||!SKONLY.includes(c))DATA[c].filter(x=>x.id.startsWith(DEMO)).forEach(x=>ST.del(c,x.id));
    toast("Données d'essai retirées")};
  const demoBlock=()=>{const has=DATA.crew.some(x=>x.id.startsWith(DEMO));
    return'<div class="note" id="demoB"><b>🧪 Données d\'essai (recette seulement)</b><br>Un faux équipage avec idées, votes, listes, dépenses, résas, annonces et carnet. La vraie appli n\'est pas touchée.'+
      '<div class="pa" style="margin-top:8px"><button type="button" class="btn sm" data-demo="fill"'+(busy||!SYNC.ready?" disabled":"")+'>'+(busy?"Ajout en cours…":"Remplir")+'</button>'+
      '<button type="button" class="btn s sm" data-demo="clear"'+(busy||!has?" disabled":"")+'>Retirer</button></div></div>'};
  {const _tc=tCrew;tCrew=function(){const h=_tc(),i=h.indexOf("</h2>")+5;return h.slice(0,i)+demoBlock()+h.slice(i)}}
  $("crewP").addEventListener("click",e=>{const t=e.target.closest("[data-demo]");if(!t)return;if(t.dataset.demo==="fill")demoFill();else demoClear()});
}
