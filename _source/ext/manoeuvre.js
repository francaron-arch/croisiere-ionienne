//~ Manœuvres de port (3.10, #585) : la liste des niveaux (page « Manœuvres » des Jeux) et l'écran de jeu en plein écran.
//~ Contenu : points gardés · liste · dessin · caméra · commandes (leviers, barre, propulseur, gestes, clavier) · une partie.
/* Le moteur (bateaux, ports, chocs, points) est dans core.js, testé à part. Ici : ce qui se voit et se touche. */

/* ---------- ce que la personne a réussi ---------- */
/* var : la page Jeux et le classement peuvent les lire avant ce fichier. MNLOC : réussites qu'on ne peut pas écrire
   (sans prénom, résultats pas encore reçus), gardées le temps de la visite pour débloquer les bateaux. */
var MN=null,MNLOC={};
const mnServeur=()=>DATA.manoeuvres.find(d=>d.id===ME)||{m:{}};
const mnDoc=()=>({id:ME,m:{...mnServeur().m,...Object.fromEntries(Object.keys(MNLOC).filter(k=>!MNLOC[k]||MNLOC[k]===ME).map(k=>[k,1]))}});
/* même règle que le quiz : on ne note un passage que si l'on sait qui joue et ce qu'il a déjà fait */
const mnKnown=()=>!!(ST&&!UNDECL&&meCrew()&&GOT.crew&&GOT.manoeuvres);
const mnIco={"Les bases":"🕹️","La pendille":"🪢","Ports à l'aveugle":"🙈","Le marinero":"🚤","Ça circule":"🔁","Sur ancre":"⚓"};
const mnNom=id=>({cata:"Catamaran",etrave:"Monocoque avec propulseur",mono:"Monocoque sans propulseur"})[id];
const mnBat=id=>MV_BATEAUX.find(b=>b.id===id);

/* ---------- la liste des niveaux ---------- */
function mnListe(){const d=mnDoc(),tot=mvTotal(d).pts,F=mvFamilles(d);
  const pastille=(n,B)=>{const b=mvBest(d,n.id,B.id,true),ouvert=mvOuvert(d,n.id,B.id),cata=B.id==="cata",txt=cata?(b.joue?b.pts:MV_PTS):"+"+MV_BONUS,
      fait=b.pts>0,etat=fait?"gagné":b.joue?"réussi avec un choc, bonus à prendre":ouvert?"à jouer":"pas encore débloqué";
    return'<button type="button" class="mnp'+(fait?" ok":"")+'" data-man="'+n.id+':'+B.id+'"'+(ouvert?"":" disabled")+' aria-label="'+esc(n.nom+", "+mnNom(B.id)+", "+txt+" points, "+etat)+'">'+txt+'</button>'};
  const joue=n=>mvBest(d,n.id,"cata",true).joue,proche=MV_NIVEAUX.find(n=>!joue(n)),jouees=MV_NIVEAUX.filter(joue).length,
    ouvertes=SEC.mnf||(proche?[proche.groupe]:[]);
  return'<h2>Manœuvres</h2><p class="hint2" id="mnTot">'+tot+' point'+(tot>1?'s':'')+' sur '+mvMax()+'. Catamaran '+MV_PTS+', monocoque avec propulseur +'+MV_BONUS+', sans +'+MV_BONUS+'.</p>'+
    (proche?'<div class="qproch"><small>Ta prochaine manœuvre</small><b>'+mnIco[proche.groupe]+' '+esc(proche.nom)+'</b><button class="btn main qgo" data-man="'+proche.id+':cata"><i class="rond" aria-hidden="true">▶</i>Jouer</button></div>':'')+
    '<div class="qav"><b>'+jouees+' manœuvre'+(jouees>1?'s':'')+' sur '+MV_NIVEAUX.length+' jouée'+(jouees>1?'s':'')+'</b><progress max="'+MV_NIVEAUX.length+'" value="'+jouees+'" aria-label="Manœuvres jouées"></progress></div>'+
    /* les mêmes volets que les familles du quiz */
    '<div class="mnfam">'+F.map(f=>{const L=MV_NIVEAUX.filter(n=>n.groupe===f.nom),r=L.filter(n=>!joue(n)).length;
      return'<details class="qfam" data-mnfam="'+esc(f.nom)+'"'+(ouvertes.includes(f.nom)?' open':'')+'><summary><span class="med sup'+(f.fini?' on':'')+'" aria-hidden="true">'+mnIco[f.nom]+'</span><span class="cat"><b>'+esc(f.nom)+'</b><span>'+(f.fini?'<em>Badge gagné</em> · ':'')+f.n+' sur '+f.total+' en catamaran</span><i>'+(r?r+' sur '+f.total+' à jouer':'✓ tout joué')+'</i></span></summary><ol>'+
        L.map(n=>'<li><span>'+(MV_NIVEAUX.indexOf(n)+1)+'. '+esc(n.nom)+'</span>'+MV_BATEAUX.map(B=>pastille(n,B)).join("")+'</li>').join("")+'</ol></details>'}).join("")+'</div>'+
    '<p class="hint2">Simplifié, et réglé à la main : à bord, c\'est le skipper qui décide.</p>'}
/* les badges des manœuvres, sur « Mes badges » : calculés à partir des réussites, rien sur la fiche d'équipage */
function mnBadges(){const F=mvFamilles(mnDoc()),tous=F.every(f=>f.fini);
  return'<section class="bcat" data-cat="manoeuvres-port"><h3><span class="med sup'+(tous?' on':'')+'" aria-hidden="true">🧭</span>Capitaine de port<small>'+(tous?'<em>Super badge gagné</em> · ':'')+F.filter(f=>f.fini).length+' sur '+F.length+'</small></h3><div class="bgr">'+
    F.map(f=>'<button class="sgame sbdg'+(f.fini?" ok":"")+'" data-manvoir><span class="med" aria-hidden="true">'+(f.fini?mnIco[f.nom]:'')+'</span><b>'+esc(f.nom)+'</b><i><span>'+(f.fini?"Gagné":f.n+" sur "+f.total+" en catamaran")+'</span></i></button>').join("")+'</div></section>'}

/* ---------- le dessin ---------- */
/* Un catamaran vu de dessus, étrave en haut, centré sur 0, dessiné dans 20 sur 32 puis mis à la taille des chocs. */
function manCata(l,h,roof){const x=l/2,y=h/2,c=l*.3, /* c : largeur d'une coque */
  coque=g=>'<path d="M'+g+' '+y+'V'+(-y*.45)+'Q'+g+' '+(-y*.85)+' '+(g+c/2)+' '+(-y)+'Q'+(g+c)+' '+(-y*.85)+' '+(g+c)+' '+(-y*.45)+'V'+y+'Z" fill="#fff" stroke="#0a3b58" stroke-width=".7" stroke-linejoin="round"/>';
  return'<rect x="'+(-x+c*.6)+'" y="'+(-y*.3)+'" width="'+(l-c*1.2)+'" height="'+y*1.14+'" fill="#eef3f5" stroke="#0a3b58" stroke-width=".5"/>'+
    '<path d="M'+(-x+c)+' '+(-y*.66)+'H'+(x-c)+'V'+(-y*.3)+'H'+(-x+c)+'ZM'+(-x+c)+' '+(-y*.48)+'H'+(x-c)+'M0 '+(-y*.66)+'V'+(-y*.3)+'" fill="none" stroke="#6b7c87" stroke-width=".35"/>'+
    coque(-x)+coque(x-c)+
    '<rect x="'+(-l*.27)+'" y="'+(-y*.2)+'" width="'+l*.54+'" height="'+y*.66+'" rx="'+l*.14+'" fill="'+roof+'" stroke="#0a3b58" stroke-width=".5"/>'+
    '<circle cy="'+(-y*.3)+'" r="'+l*.055+'" fill="#0a3b58"/>'+
    '<path d="M'+(-l*.16)+' '+y*.62+'H'+l*.16+'" stroke="#0a3b58" stroke-width=".8" stroke-linecap="round"/>'}
function mnCoque(large,long,cata,roof){if(cata)return'<g transform="scale('+large/20+' '+long/32+')">'+manCata(20,32,roof)+'</g>';
  const x=large/2,y=long/2;return'<path d="M0 '+-y+'C'+x*.9+' '+-y*.6+' '+x+' '+-y*.2+' '+x+' '+y*.2+'L'+x*.8+' '+y+'H'+-x*.8+'L'+-x+' '+y*.2+'C'+-x+' '+-y*.2+' '+-x*.9+' '+-y*.6+' 0 '+-y+'Z" fill="#fff" stroke="#0a3b58" stroke-width=".22"/><rect x="'+-x*.55+'" y="'+-y*.25+'" width="'+x*1.1+'" height="'+y*.8+'" rx=".8" fill="'+roof+'"/><circle cy="'+-y*.3+'" r=".3" fill="#0a3b58"/>'}
const mnq=s=>$("manP").querySelector(s);
const mnNb=(x,d)=>x.toFixed(d).replace(".",",");
/* ce qui ne bouge pas pendant la partie : l'eau (hors du plan d'eau, on reste sur le fond grisé), murs, voisins */
function mnDecor(){const{partie,niv,B,s}=MN,but=niv.but,Q=partie.q,ancre=but.type==="amarre",voir=but.type!=="port"||s.annonce;
  let h='<rect width="'+partie.l+'" height="'+partie.h+'" fill="#bfe3f2" stroke="#8fc3da" stroke-width=".25"/><g class="mnflux" stroke="#fff" stroke-linecap="round" fill="none"></g>';
  if(but.type==="zone")h+='<circle cx="'+but.x+'" cy="'+but.y+'" r="'+but.rayon+'" fill="none" stroke="#1f7a52" stroke-width=".35" stroke-dasharray="1 .8"/>';
  else if(voir)h+='<rect x="'+(partie.place-4.3)+'" y="'+(Q-12.6)+'" width="8.6" height="12.6" fill="none" stroke="#1f7a52" stroke-width=".3" stroke-dasharray="1 .8"/>';
  /* les voisins et leurs chaînes (foncée : haute, près de l'étrave) */
  for(const v of partie.voisins){if(niv.chaines||ancre)h+='<path d="M'+v.x+' '+v.haut[0][1]+'V'+v.chaine[1][1]+'" stroke="#5d7b8c" stroke-width=".2" stroke-dasharray=".5 .5"/><path d="M'+v.x+' '+v.haut[0][1]+'V'+v.haut[1][1]+'" stroke="#3d352c" stroke-width=".5" stroke-dasharray=".7 .3"/>';
    if(but.type==="pendille"||but.pendille)h+='<path d="M'+v.haut[0]+'v-5" stroke="#7d5ba6" stroke-width=".25" stroke-dasharray=".6 .3"/>';
    h+='<g class="manvois" transform="translate('+v.x+' '+v.y+')">'+mnCoque(v.large,v.long,v.cata,v.cata?"#c65b45":"#d9a441")+'</g>'}
  h+=partie.mobiles.map(m=>{const t=MV_TYPES[m.type];return'<g class="mob">'+mnCoque(t.large,t.long,false,m.type==="annexe"?"#e0662f":"#4c8c5a")+'</g>'}).join("");
  h+='<polyline class="mnsil" fill="none" stroke="#fff" stroke-width=".5" stroke-dasharray=".3 .9" stroke-linecap="round"/><g class="mnombre" opacity=".88"></g>';
  /* les murs se voient toujours : ce sont eux qui cachent le reste */
  for(const[a,b,c,d]of partie.abris.murs)h+='<rect x="'+a+'" y="'+b+'" width="'+(c-a)+'" height="'+(d-b)+'" fill="#8d8173" stroke="#6b6055" stroke-width=".25"/>';
  if(but.type!=="zone"&&voir)h+='<path d="M'+(partie.place-B.large/2-.6)+' '+(Q+1)+'h.8M'+(partie.place+B.large/2-.2)+' '+(Q+1)+'h.8" stroke="#2c2620" stroke-width=".8" stroke-linecap="round"/>';
  h+='<g class="mnmar" style="display:none">'+mnCoque(1.7,3.2,false,"#e0662f")+'<circle r=".55" fill="#ffd23f" stroke="#0c2333" stroke-width=".2"/><text y="-2.6" font-size="2.4" font-weight="800" text-anchor="middle" fill="#0c2333" stroke="#fff" stroke-width=".6" paint-order="stroke">Ici !</text></g>';
  h+='<g class="mnliens" fill="none"></g><g id="manB">'+mnCoque(B.large,B.long,B.id==="cata","#14a8bd")+'</g>';
  h+='<circle class="mntenu" r="1.6" fill="none" stroke="#1f7a52" stroke-width=".7"/><g class="mnrose" font-size="1.7" font-weight="800" fill="#0c2333" stroke="#bfe3f2" stroke-width=".5" paint-order="stroke"></g>';
  mnq(".mnmer").innerHTML=h}

/* ---------- la caméra ---------- */
/* ce que les commandes posées sur la mer en cachent, en pixels : [gauche, droite, bas]. Debout, la barre du
   monocoque compte par le bas ; le reste par les côtés. Mesuré quand la taille de la mer change, pas à chaque image. */
function mnCache(svg){const R=svg.getBoundingClientRect(),cle=R.width+"x"+R.height;if(MN.cache&&MN.cache.cle===cle)return MN.cache.g;
  const g=[0,0,0],couche=R.width>R.height;
  for(const e of $("manP").querySelectorAll(".mncol,.mnbas button")){const r=e.getBoundingClientRect();
    if(!r.width||r.bottom<=R.top||r.top>=R.bottom||r.right<=R.left||r.left>=R.right)continue;
    if(!couche&&e.classList.contains("mnb"))g[2]=Math.max(g[2],R.bottom-r.top);
    else if(r.left+r.width/2<R.left+R.width/2)g[0]=Math.max(g[0],r.right-R.left);else g[1]=Math.max(g[1],R.right-r.left)}
  MN.cache={cle,g};return g}
/* La vue remplit l'écran, debout comme couché : au moins 56 sur 63 mètres visibles. Le cadrage se fait sur la partie
   que les commandes laissent libre : plan d'eau plus petit, centré ; plus grand, la vue suit le bateau, quitte à
   dépasser le bord du port, pour que ni lui ni sa place ne passent dessous. */
function mnCamera(){const{partie,s}=MN,svg=mnq(".mnmer"),w=svg.clientWidth||320,h=svg.clientHeight||480,k=Math.min(w/56,h/63),W=w/k,H=h/k,
    suit=(p,long,vue,part,marge)=>long+2*marge<=vue?(long-vue)/2:Math.max(-marge,Math.min(long+marge-vue,p-vue*part));
  const[g,d,bas]=mnCache(svg).map(x=>x/k);
  MN.cam=[suit(s.x,partie.l,Math.max(12,W-g-d),.5,8)-g,suit(s.y,partie.h,Math.max(20,H-bas),.4,4),W,H];
  svg.setAttribute("viewBox",MN.cam.map(x=>x.toFixed(2)).join(" "))}
/* derrière un mur, vu du bateau, on ne voit rien */
function mnOmbres(){const{partie,niv,s}=MN;let h="";if(niv.port){const loin=([x,y])=>[x+(x-s.x)*60,y+(y-s.y)*60];
  for(const m of partie.murs){const C=mvRect(m);for(let i=0;i<4;i++){const a=C[i],b=C[(i+1)%4];h+='<polygon points="'+[a,b,loin(b),loin(a)].join(" ")+'" fill="#3c5568"/>'}}}
  mnq(".mnombre").innerHTML=h}
/* les traits qui filent : longs pour le vent, points pour le courant ; ils s'effacent dans les abris, et restent
   immobiles si l'on a demandé moins d'animations */
function mnFlux(){const{env,partie,s,cam}=MN,calme=matchMedia("(prefers-reduced-motion: reduce)").matches;let h="";
  for(const[q,i]of[["vent",0],["courant",1]]){const e=env[q];if(!e)continue;const a=(q==="vent"?e.de+180:e.vers)*Math.PI/180,dx=Math.sin(a),dy=-Math.cos(a),d=calme?0:s.t*e.nd*(i?.5:.35);
    for(let k=0;k<14;k++){const m=(x,n)=>((x%n)+n)%n,x=cam[0]+m(k*13.7+i*5+dx*d-cam[0],cam[2]),y=cam[1]+m(k*7.3+i*3+dy*d-cam[1],cam[3]),L=i?.05:1.8,f=mvAbri([x,y],[dx,dy],partie.abris,q);
      h+='<path d="M'+x.toFixed(2)+' '+y.toFixed(2)+'l'+(dx*L).toFixed(2)+' '+(dy*L).toFixed(2)+'" stroke-width="'+(i?.6:.2)+'" opacity="'+(.9*f*f).toFixed(2)+'"/>'}}
  mnq(".mnflux").innerHTML=h}
/* en haut de la vue : d'où ça vient, ce qu'on en reçoit là où l'on est, et la vitesse */
function mnRose(){const{env,partie,s,B,cam}=MN,loc=mvLocal(s,env,partie.abris,B).env;let r="",y=3;
  for(const[q,nom]of[["vent","Vent"],["courant","Courant"]]){const e=env[q];if(!e)continue;const cap=q==="vent"?e.de+180:e.vers,ici=loc[q].nd;
    r+='<g transform="translate('+cam[2]*.33+' '+y+')"><path transform="rotate('+cap+')" d="M0 1.6V-1.6M-.8 -.6L0 -1.6L.8 -.6" fill="none" stroke="#0c2333" stroke-width=".35"/><text x="2.2" y=".6">'+nom+" "+mnNb(e.nd,e.nd%1?1:0)+" nd"+(e.nd-ici>e.nd*.1?" · ici "+mnNb(ici,q==="vent"?0:1):"")+'</text></g>';y+=4.2}
  r+='<text x="'+cam[2]/2+'" y="'+y+'" text-anchor="middle">'+mnNb(Math.hypot(...mvFond(s,loc))/MV_ND,1)+' nd</text>';
  const g=mnq(".mnrose");g.setAttribute("transform","translate("+cam[0]+" "+cam[1]+")");g.innerHTML=r}
/* tout ce qui bouge */
function mnPose(){const{partie,niv,B,s}=MN,P=$("manP");mnCamera();mnOmbres();
  mnq('[data-mn="jambe"]').disabled=!!s.fin||!mvProche(s,partie,B);
  P.querySelectorAll(".mob").forEach((g,i)=>{const m=mvMobile(partie.mobiles[i],s.mob[i]);g.setAttribute("transform","translate("+m.x.toFixed(2)+" "+m.y.toFixed(2)+") rotate("+m.h.toFixed(0)+")")});
  if(s.mar){const g=mnq(".mnmar");g.style.display="";g.setAttribute("transform","translate("+s.mar[0].toFixed(2)+" "+s.mar[1].toFixed(2)+")")}
  const b=$("manB");b.setAttribute("transform","translate("+s.x.toFixed(2)+" "+s.y.toFixed(2)+") rotate("+s.h.toFixed(1)+")");b.man=s; /* b.man : l'état du bateau, lu par les essais */
  mnq(".mnsil").setAttribute("points",MN.sillage.join(" "));
  /* les pare-battages sortis : des ronds le long de la coque */
  let pb="";if(niv.parebat){const x=B.large/2+.35,y=B.long/2;for(const[k,pts]of[["bab",[[.45*y,-x],[0,-x],[-.6*y,-x]]],["tri",[[.45*y,x],[0,x],[-.6*y,x]]],["ar",[[-y-.35,-x/2],[-y-.35,x/2]]]])if(s.pb[k])for(const[a,l]of pts){const p=mvPoint(s,a,l);pb+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r=".5" fill="#22406b" stroke="#fff" stroke-width=".15"/>'}}
  /* ma chaîne ou la pendille (molle : pointillée) et mes amarres */
  let l="";const t0=mvRaide(s,B),devant=mvPoint(s,B.long/2,0),ligne=(a,c,coul,w,tirets)=>'<path d="M'+a+'L'+c+'" stroke="'+coul+'" stroke-width="'+w+'"'+(tirets?' stroke-dasharray=".6 .4"':'')+'/>';
  if(s.ancre)l+=ligne(s.ancre,devant,"#3d352c",.35,!t0)+'<text x="'+s.ancre[0]+'" y="'+(s.ancre[1]+.8)+'" font-size="2.6" text-anchor="middle">⚓</text>';
  if(niv.but.type==="pendille"||niv.but.pendille&&s.annonce){const c=mvCorps(partie),q=[partie.place,partie.q];
    l+='<circle cx="'+c[0]+'" cy="'+c[1]+'" r=".9" stroke="#3d352c" stroke-width=".4"/>';
    if(!s.prise)l+=ligne(q,c,"#7d5ba6",.3,true);
    /* portée le long du bord, de l'arrière vers l'avant */
    else{const main=t0?devant:mvPoint(s,B.long*(s.prise-.5),B.large/2);l+=ligne(c,main,"#7d5ba6",.45,!t0)+'<circle cx="'+main[0]+'" cy="'+main[1]+'" r=".7" fill="#7d5ba6"/>'}}
  for(const x of s.liens)if(x.nom!=="chaine")l+=ligne(mvPoint(s,x.av,x.lat),[x.x,x.y],"#a5532a",.4);
  mnq(".mnliens").innerHTML=l+pb;
  const t=mnq(".mntenu"),c=2*Math.PI*1.6,d=niv.but.type==="amarre"||niv.but.type==="pendille"||niv.but.pendille?3:2;t.setAttribute("transform","translate("+s.x+" "+s.y+") rotate(-90)");t.style.strokeDasharray=Math.min(1,s.tenu/d)*c+" "+c;t.style.display=s.tenu?"":"none";
  mnRose()}

/* ---------- les commandes ---------- */
const MN_PAS=[-1,-.8,-.6,-.4,-MV_CRAN,0,MV_CRAN,.4,.6,.8,1];
const mnDit=p=>!p?"Point mort":(p>0?"Avant":"Arrière")+(Math.abs(p)<=MV_CRAN+.02?" ralenti":" "+Math.round(Math.abs(mvPousse(p))*100)+" %");
/* entrer ou sortir du point mort se sent : vibration (pas sur iPhone) et trait qui s'allume */
function mnCran(id,ms){try{navigator.vibrate&&navigator.vibrate(ms)}catch(_){}const n=mnq('[data-mnl="'+id+'"] .n');if(n){n.classList.add("clac");setTimeout(()=>n.classList.remove("clac"),180)}}
function mnLevier(c,p){p=Math.max(-1,Math.min(1,p));if(Math.abs(p)<MV_CRAN*.6)p=0;else if(Math.abs(p)<MV_CRAN)p=Math.sign(p)*MV_CRAN;
  if(!p!==!MN.cmd[c])mnCran(c,p?15:40);
  MN.cmd[c]=p;const e=mnq('[data-mnl="'+c+'"]');e.querySelector(".knob").style.top="calc(50% - "+p+" * (50% - 33px))";e.nextElementSibling.textContent=mnDit(p);
  e.setAttribute("aria-valuenow",Math.round(p*100));e.setAttribute("aria-valuetext",mnDit(p))}
/* la barre reste où on la laisse, avec un cran au milieu */
function mnBarre(p){p=Math.max(-1,Math.min(1,p));if(Math.abs(p)<.1)p=0;MN.cmd.barre=p;const e=mnq(".barre"),t=!p?"Barre droite":(p<0?"À gauche ":"À droite ")+Math.round(Math.abs(p)*100)+" %";
  e.querySelector(".knob").style.left="calc(50% + "+p+" * (50% - 30px))";e.nextElementSibling.textContent=t;e.setAttribute("aria-valuenow",Math.round(p*100));e.setAttribute("aria-valuetext",t)}
function mnEtrave(v){MN.cmd.etr=v;$("manP").querySelectorAll("[data-e]").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.e===v))}
function mnPM(){mnLevier("l",0);mnLevier("r",0);mnEtrave(0)}
/* les boutons du bas : pare-battages et gestes d'amarrage, selon le niveau et ce qui est fait */
function mnGestes(){const{niv,s}=MN,ancre=niv.but.type==="amarre",pend=niv.but.type==="pendille"||niv.but.pendille&&s.annonce,
    G=k=>mnq('[data-g="'+k+'"]');
  for(const k of["bab","ar","tri"]){const b=mnq('[data-pb="'+k+'"]');b.hidden=!niv.parebat;b.setAttribute("aria-pressed",s.pb[k])}
  G("ancre").hidden=G("reprendre").hidden=!ancre;G("pendille").hidden=!pend;G("bab").hidden=G("tri").hidden=!(ancre||pend);
  G("ancre").textContent=s.ancre?"Remonter l'ancre":"Mouiller l'ancre";
  /* un seul bouton pour la pendille : la prendre, puis la raidir */
  G("pendille").textContent=!s.prise?"Prendre la pendille":s.prise<1?"Elle va à l'avant…":"Reprendre le mou";
  for(const k of["bab","tri"])G(k).setAttribute("aria-pressed",s.liens.some(x=>x.nom===k))}
const mnMsg=t=>{mnq(".mnmsg").textContent=t};

/* ---------- l'écran ---------- */
/* Créé à la première manœuvre, hors des panneaux : plein écran, barre du bas cachée dessous. */
function mnEcran(){if($("manP"))return;const P=document.createElement("div");P.id="manP";P.setAttribute("role","dialog");P.setAttribute("aria-modal","true");P.setAttribute("aria-label","Manœuvre");
  const manche=(c,nom,aria)=>'<div class="mncol mn'+c+'"><b>'+nom+'</b><div class="lev" data-mnl="'+c+'" role="slider" tabindex="0" aria-label="'+aria+'" aria-orientation="vertical" aria-valuemin="-100" aria-valuemax="100"><span class="av">AVANT</span><span class="n"></span><span class="ar">ARRIÈRE</span><div class="knob">≡</div></div><div class="etat"></div></div>',
    bt=(a,t)=>'<button type="button" '+a+'>'+t+'</button>';
  P.innerHTML='<header>'+bt('data-mn="retour"',"‹ Manœuvres")+'<div><b class="mntitre"></b><small class="mnsous"></small></div>'+bt('data-mn="regler" aria-label="Astuce et réglages" aria-expanded="false"',"⚙")+bt('data-mn="urg" class="mnurg"',"🆘 Urgences")+'</header>'+
    '<p class="mnmsg" role="status"></p>'+
    '<div class="mnz"><svg class="mnmer" role="img" aria-label="Le port vu du dessus"></svg>'+
      manche("l","Bâbord","Moteur bâbord (gauche)")+manche("r","Tribord","Moteur tribord (droit)")+
      '<div class="mncol mnb"><b>Barre</b><div class="barre" role="slider" tabindex="0" aria-label="Barre" aria-valuemin="-100" aria-valuemax="100"><div class="knob">≡</div></div><div class="etat"></div><div class="etr">'+bt('data-e="-1" aria-label="Propulseur, étrave à gauche"',"◀")+bt('data-e="1" aria-label="Propulseur, étrave à droite"',"▶")+'</div></div>'+
      '<div class="mnfin" hidden></div>'+
      '<div class="mnreg" hidden><p class="mnastuce"></p>'+[["erre","Erre",.5,2],["pousse","Moteurs",.5,3],["meteo","Vent, courant",0,2]].map(([k,n,a,b])=>'<label>'+n+' <input type="range" data-reg="'+k+'" min="'+a+'" max="'+b+'" step="0.1"><output></output></label>').join("")+
        '<p class="hint2">Un réglage changé : la partie devient un entraînement, sans points.</p><p class="hint2">Clavier : Z et S, flèches haut et bas pour les moteurs ; en monocoque, flèches gauche et droite pour la barre, Q et D maintenus pour le propulseur. Espace : point mort. R : recommencer.</p></div>'+
    '</div>'+
    '<div class="mnbas">'+bt('data-g="ancre"',"")+bt('data-g="bab"',"Amarre bâbord")+bt('data-g="reprendre"',"Reprendre le mou")+bt('data-g="pendille"',"")+bt('data-g="tri"',"Amarre tribord")+
      bt('data-pb="bab"',"Pare-battage bâbord")+bt('data-pb="ar"',"Pare-battage arrière")+bt('data-pb="tri"',"Pare-battage tribord")+
      bt('data-mn="jambe"',"Pousser à la jambe")+bt('data-mn="pm"',"Point mort")+bt('data-mn="re"',"Recommencer")+'</div>';
  document.body.appendChild(P);
  /* un doigt par commande : chacune suit son propre pointeur, donc les deux pouces marchent ensemble (#585) */
  const glisseur=(e,suit)=>{let doigt=null;e.addEventListener("pointerdown",ev=>{if(doigt!==null)return;doigt=ev.pointerId;e.setPointerCapture(doigt);suit(ev,e.getBoundingClientRect());ev.preventDefault()});
    e.addEventListener("pointermove",ev=>{if(ev.pointerId===doigt)suit(ev,e.getBoundingClientRect())});
    for(const t of["pointerup","pointercancel","lostpointercapture"])e.addEventListener(t,ev=>{if(ev.pointerId===doigt)doigt=null})};
  for(const e of P.querySelectorAll(".lev"))glisseur(e,(ev,b)=>MN&&mnLevier(e.dataset.mnl,(b.top+b.height/2-ev.clientY)/(b.height/2-33)));
  glisseur(mnq(".barre"),(ev,b)=>MN&&mnBarre((ev.clientX-b.left-b.width/2)/(b.width/2-30)));
  /* le propulseur agit tant qu'on appuie */
  for(const b of P.querySelectorAll("[data-e]")){const v=+b.dataset.e;b.addEventListener("pointerdown",ev=>{b.setPointerCapture(ev.pointerId);mnEtrave(v);ev.preventDefault()});
    for(const t of["pointerup","pointercancel","lostpointercapture"])b.addEventListener(t,()=>{if(MN&&MN.cmd.etr===v)mnEtrave(0)});
    b.addEventListener("keydown",ev=>{if(ev.key===" "||ev.key==="Enter"){mnEtrave(v);ev.preventDefault()}});b.addEventListener("keyup",()=>mnEtrave(0))}
  /* les boutons répondent à l'appui, même si l'autre pouce tient un levier ; au clavier (detail vaut 0), au clic */
  for(const b of P.querySelectorAll("[data-pb],[data-g],[data-mn=pm],[data-mn=jambe]")){b.addEventListener("pointerdown",()=>mnAgir(b));b.addEventListener("click",e=>{if(!e.detail)mnAgir(b)})}
  P.addEventListener("click",e=>{const b=e.target.closest("button");if(!b||!MN||performance.now()<MN.attente)return;const a=b.dataset.mn;
    if(a==="retour")mnFerme();
    else if(a==="re")mnDepart();
    else if(a==="regler"){const r=mnq(".mnreg");r.hidden=!r.hidden;b.setAttribute("aria-expanded",!r.hidden)}
    /* la manœuvre attend derrière le panneau : elle reprend quand on le ferme */
    else if(a==="urg")openInfo("urg");
    else if(b.dataset.va){const[n,bat]=b.dataset.va.split(":");mnOuvre(n,bat)}
    else if("who" in b.dataset){mnFerme();needMe(()=>renderCrew())}});
  P.addEventListener("input",e=>{const k=e.target.dataset.reg;if(!k||!MN)return;const v=+e.target.value;e.target.nextElementSibling.textContent="×"+mnNb(v,1);
    if(k==="meteo"){MN.meteo=v;mnMeteo()}else MN.reg[k]=v;
    if(!mvClasse(MN.reg,MN.meteo))MN.essai=true;mnEntete()})}
function mnAgir(b){if(!MN||MN.s.fin)return;const d=b.dataset;
  if(d.pb){MN.s={...MN.s,pb:{...MN.s.pb,[d.pb]:!MN.s.pb[d.pb]}};mnGestes()}
  else if(d.mn==="pm")mnPM();
  else if(d.mn==="jambe"){const r=mvPousser(MN.s,MN.partie,MN.B);MN.s=r.s;mnMsg(r.msg)}
  else{const r=mvGeste(MN.s,d.g==="pendille"&&MN.s.prise?"reprendre":d.g,MN.partie,MN.B);MN.s=r.s;mnMsg(r.msg);mnGestes()}
  mnPose()}

/* ---------- une partie ---------- */
function mnMeteo(){const k=MN.meteo,P=MN.partie;MN.env={abris:P.abris};for(const q of["vent","courant"])if(P.env[q]&&k)MN.env[q]={...P.env[q],nd:P.env[q].nd*k}}
function mnEntete(){const{niv,B,essai}=MN,i=MV_NIVEAUX.indexOf(niv);mnq(".mntitre").textContent=(i+1)+" · "+niv.nom;
  mnq(".mnsous").textContent=mnNom(B.id)+" · "+(essai?"entraînement":B.id==="cata"?MV_PTS+" points":"+"+MV_BONUS+" points sans choc")}
function mnDepart(){const niv=MN.niv,P=MN.partie=mvPartie(niv),mono=!!MN.B.safran;MN.s=mvDepart(P);MN.sillage=[];MN.annonce=false;MN.prise=0;MN.avant=0;MN.der=0;
  MN.essai=!mvClasse(MN.reg,MN.meteo);
  const E=$("manP");E.classList.toggle("mono",mono);mnq(".mnl b").textContent=mono?"Moteur":"Bâbord";mnq('[data-mnl="l"]').setAttribute("aria-label",mono?"Moteur":"Moteur bâbord (gauche)");
  mnq(".mnr").hidden=mono;mnq(".mnb").hidden=!mono;mnq(".etr").hidden=!MN.B.etrave;mnq('[data-mn="pm"]').textContent=mono?"Point mort":"Les deux au point mort";
  mnq(".mnfin").hidden=true;mnPM();mnBarre(0);mnMeteo();mnEntete();mnMsg(niv.consigne);mnq(".mnastuce").textContent=niv.astuce;mnDecor();mnGestes();mnPose();mnFlux()}
/* Comme au quiz : tant que le classement est ouvert, il faut un prénom et ses résultats déjà reçus. */
function mnGate(go){if(!TK||VIS||UNDECL||!quizOpen()||mnKnown())return go();
  if(!ST||!GOT.crew||!GOT.manoeuvres)return toast("Il faut du réseau une première fois sur ce téléphone pour jouer au classement",5000);
  const attend=n=>meCrew()||n>30?go():setTimeout(()=>attend(n+1),100);needMe(()=>attend(0))}
function mnOuvre(nivId,batId){const niv=MV_NIVEAUX.find(n=>n.id===nivId),B=mnBat(batId);if(!niv||!B||!mvOuvert(mnDoc(),nivId,batId))return;
  mnGate(()=>{mnEcran();const neuf=!MN,reg=MN?MN.reg:{...MV_REG},meteo=MN?MN.meteo:MV_REG.meteo;
    MN={niv,B,reg:{erre:reg.erre,pousse:reg.pousse},meteo,cmd:{l:0,r:0,barre:0,etr:0},attente:0};
    const E=$("manP");E.classList.add("on");mnq(".mnreg").hidden=true;mnq('[data-mn="regler"]').setAttribute("aria-expanded","false");
    for(const i of E.querySelectorAll("[data-reg]")){const v=i.dataset.reg==="meteo"?MN.meteo:MN.reg[i.dataset.reg];i.value=v;i.nextElementSibling.textContent="×"+mnNb(+v,1)}
    mnDepart();
    if(neuf){mnCouche(true);requestAnimationFrame(mnBoucle);setTimeout(()=>MN&&mnq('[data-mn="retour"]').focus({preventScroll:true}),60);syncHist()}})}
function mnFerme(){if(!MN)return;MN=null;$("manP").classList.remove("on","cache");mnCouche(false);renderCrew()}
/* L'appli installée reste debout sur un téléphone, sauf pendant une manœuvre : couché, les leviers sont aux bords. */
function mnCouche(oui){const o=screen.orientation;if(!isStandalone()||Math.min(screen.width,screen.height)>=600||!o||!o.lock)return;
  try{if(oui)o.unlock();else o.lock("portrait").catch(()=>{})}catch(_){}}
/* La partie avance à l'image. Elle attend quand l'appli passe derrière, sous « Urgences » ou sous les réglages. */
function mnBoucle(ms){const M=MN;if(!M)return;requestAnimationFrame(mnBoucle);
  const E=$("manP"),couvert=$("infoP").classList.contains("on");E.classList.toggle("cache",couvert);
  const dt=Math.min(.1,(ms-(M.der||ms))/1000);M.der=ms;
  if(couvert||document.hidden||M.s.fin||!mnq(".mnreg").hidden)return;
  for(let k=0,n=Math.ceil(dt/.02);k<n&&!M.s.fin;k++)M.s=mvTour(M.s,M.cmd,M.partie,dt/n,M.reg,M.B,M.env);
  const s=M.s;
  /* la pendille arrive à l'avant */
  if(s.prise>=1&&M.prise<1&&!s.fin){mnMsg("Pendille au taquet, encore molle : avance d'un mètre, reprends le mou, puis recule.");mnGestes()}M.prise=s.prise;
  if(s.t-M.avant>.4){M.avant=s.t;M.sillage.push(s.x.toFixed(1)+","+s.y.toFixed(1));if(M.sillage.length>40)M.sillage.shift()}
  if(s.annonce&&!M.annonce){M.annonce=true;mnDecor();mnMsg((M.partie.marinero?"Le marinero : « Là ! Place ":"Capitainerie : « Place ")+(M.partie.libre+1)+" en partant de la gauche, "+(M.partie.quai?"au quai du fond":"sur l'épi")+", sur pendille. »");mnGestes();try{navigator.vibrate&&navigator.vibrate([60,60,60])}catch(_){}}
  mnFlux();mnPose();if(s.fin)mnFin()}
const MN_FIN={trafic:"Tu as heurté un bateau qui manœuvrait. Laisse-le passer.",pendille:"La pendille est prise dans l'hélice. Pas de marche arrière tant qu'elle n'est pas raide.",digue:"Tu as heurté la digue à l'entrée du port.",quai:"Tu as cogné le quai : trop vite. Un coup dans l'autre sens avant d'arriver.",large:"Tu es sorti du plan d'eau.",voisin:"Tu as heurté un voisin. Au port, on s'approche tout doucement.",chaine:"La chaîne du voisin est prise dans ton hélice. Passe au point mort quand tu es dessus.",croisee:"Ta chaîne passe par-dessus celle d'un voisin : mouille droit devant ta place."};
/* Fin de partie : ce qui est arrivé, les points, ce qui est gardé, puis la suite proposée. */
function mnFin(){const{niv,B,s,essai}=MN,ok=s.fin==="ok",bouton=(v,t,plein)=>'<button type="button" class="btn'+(plein?'':' s')+'" data-va="'+v+'">'+t+'</button>';
  MN.attente=performance.now()+600;MN.der=0;mnPM();
  let h="";
  if(ok){const n=s.chocs,pts=mvPts(B.id,n),avantF=mvFamilles(mnDoc()),t=quizSec(s.t*1000);let note="";
    if(essai)note="Entraînement : rien n'est compté.";
    else{const hors=!quizOpen(),su=mnKnown(),cle=mvNouveau(su?mnServeur():mnDoc(),niv.id,B.id,n,s.t,hors);
      if(su){if(cle)ST.set("manoeuvres",ME,{m:{[cle]:1}},true);note=hors?"Hors classement, arrêté au départ.":cle?"Nouveau meilleur passage.":"Ton meilleur passage reste."}
      else{note="Ce passage n'est pas gardé."+(meCrew()||VIS?"":' <button type="button" class="btn s sm" data-who>Choisir mon prénom</button>')}
      /* gardé aussi ici : les bateaux et les badges s'ouvrent sans attendre, ou sans prénom */
      if(cle)MNLOC[cle]=meCrew()?ME:""}
    const gagne=mvFamilles(mnDoc()).find((f,i)=>f.fini&&!avantF[i].fini);
    h='<b>Réussi en '+quizTemps(t)+'</b><p class="mnpts">'+(essai?"":(B.id==="cata"?pts:"+"+pts)+" point"+(pts>1?"s":"")+" · ")+(n?n+" choc"+(n>1?"s":""):"sans choc")+'</p><p>'+note+'</p>'+
      (gagne?'<p class="mnbadge">'+mnIco[gagne.nom]+' Badge gagné : '+esc(gagne.nom)+'</p>':'');
    const suivant=MV_BATEAUX[MV_BATEAUX.findIndex(x=>x.id===B.id)+1],i=MV_NIVEAUX.indexOf(niv),apres=MV_NIVEAUX[i+1];
    if(suivant&&mvOuvert(mnDoc(),niv.id,suivant.id))h+=bouton(niv.id+":"+suivant.id,"En "+mnNom(suivant.id).toLowerCase(),false);
    if(apres)h+=bouton(apres.id+":cata","Niveau suivant",true)}
  else h='<b>'+esc(s.fin==="coque"?"Coque marquée "+{bab:"à bâbord",tri:"à tribord",ar:"à l'arrière"}[s.cote]+" : pas de pare-battage de ce côté.":MN_FIN[s.fin]||"Manqué.")+'</b>';
  h+='<button type="button" class="btn'+(ok?' s':'')+'" data-mn="re">'+(ok?"Refaire":"Recommencer")+'</button><button type="button" class="btn s" data-mn="retour">Manœuvres</button>';
  const f=mnq(".mnfin");f.innerHTML=h;f.hidden=false;mnMsg("");
  if(!ok)try{navigator.vibrate&&navigator.vibrate(120)}catch(_){}
  setTimeout(()=>MN&&!f.hidden&&f.querySelector(".btn").focus({preventScroll:true}),650)}
/* clavier : un cran par appui */
addEventListener("keydown",ev=>{if(!MN||$("manP").classList.contains("cache"))return;const k=ev.key.toLowerCase(),t=ev.target,mono=!!MN.B.safran;if(t.tagName==="INPUT")return;
  const cran=(c,d)=>{let i=MN_PAS.reduce((m,v,j)=>Math.abs(v-MN.cmd[c])<Math.abs(MN_PAS[m]-MN.cmd[c])?j:m,0);mnLevier(c,MN_PAS[Math.max(0,Math.min(MN_PAS.length-1,i+d))])};
  if(k==="z"||k==="w")cran("l",1);else if(k==="s")cran("l",-1);
  else if(k==="arrowup"||k==="arrowdown")cran(mono||t.dataset.mnl==="l"?"l":"r",k==="arrowup"?1:-1);
  else if(mono&&(k==="arrowleft"||k==="arrowright"))mnBarre(MN.cmd.barre+(k==="arrowleft"?-.25:.25));
  else if(MN.B.etrave&&(k==="q"||k==="a"||k==="d"))mnEtrave(k==="d"?1:-1);
  else if(k==="r")mnDepart();
  else if(k===" "&&t.tagName!=="BUTTON")mnPM();
  else return;
  ev.preventDefault()});
addEventListener("keyup",ev=>{if(MN&&"qad".includes(ev.key.toLowerCase()))mnEtrave(0)});
$("crB").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
  if(b.dataset.man){const[n,bat]=b.dataset.man.split(":");mnOuvre(n,bat)}
  else if("manvoir" in b.dataset){SEC.page="man";renderCrew();$("crewP").scrollTop=0}});
