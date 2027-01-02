//~ Manœuvres (3.10, #585 ; refaites en 3.11, #608) : la liste des niveaux (page « Manœuvres » des Jeux) et l'écran de jeu en plein écran.
//~ Contenu : points gardés · liste · dessin · caméra · commandes (leviers, barre, propulseur, boutons, clavier) · alerte et points · une partie.
/* Le moteur (bateaux, ports, lignes, mouillage, fautes, points) est dans core.js, testé à part. Ici : ce qui se voit et se touche. */

/* ---------- ce que la personne a réussi ---------- */
/* var : la page Jeux et le classement peuvent les lire avant ce fichier. MNLOC : réussites qu'on ne peut pas écrire
   (sans prénom, résultats pas encore reçus), gardées le temps de la visite pour débloquer les bateaux. */
var MN=null,MNLOC={},MNAL=0; /* MNAL : minuteur de l'alerte rouge */
const mnServeur=()=>DATA.manoeuvres.find(d=>d.id===ME)||{m:{}};
const mnDoc=()=>({id:ME,m:{...mnServeur().m,...Object.fromEntries(Object.keys(MNLOC).filter(k=>!MNLOC[k]||MNLOC[k]===ME).map(k=>[k,1]))}});
/* même règle que le quiz : on ne note un passage que si l'on sait qui joue et ce qu'il a déjà fait */
const mnKnown=()=>!!(ST&&!UNDECL&&meCrew()&&GOT.crew&&GOT.manoeuvres);
const mnIco={"Prise en main":"🕹️","Tenir et pivoter":"🎯","Pendilles":"🪝","Ancre et chaînes":"⛓️","Ports à l'aveugle":"🙈","Le marinero":"🚤","Ça circule":"🔁","Mouillage":"⚓"};
const mnNom=id=>({cata:"Catamaran",etrave:"Monocoque avec propulseur",mono:"Monocoque sans propulseur"})[id];
const mnBat=id=>MV_BATEAUX.find(b=>b.id===id);

/* ---------- la liste des niveaux ---------- */
function mnListe(){const d=mnDoc(),tot=mvTotal(d).pts,F=mvFamilles(d);
  const pastille=(n,B)=>{const b=mvBest(d,n.id,B.id,true),ouvert=mvOuvert(d,n.id,B.id),cata=B.id==="cata",txt=cata?(b.joue?b.pts:MV_PTS):"+"+MV_BONUS,
      fait=b.pts>0,etat=fait?"gagné":b.joue?"réussi avec une faute, bonus à prendre":ouvert?"à jouer":"pas encore débloqué";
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
/* noms courts, sous les ronds de « Mes badges » */
const mnCourt={"Prise en main":"Base","Tenir et pivoter":"Pivoter","Ancre et chaînes":"Chaînes","Ports à l'aveugle":"Aveugle","Le marinero":"Marinero"};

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
/* le safran du monocoque, à l'arrière : il pivote avec la barre (#663). Dessiné seulement : les chocs suivent la coque */
const mnSafran=(long,barre)=>'<g class="mnsafran" transform="'+mnAngle(long,barre)+'"><path d="M0 0V2" stroke="#0a3b58" stroke-width=".7" stroke-linecap="round"/><path d="M0 0V2" stroke="#ff6a3d" stroke-width=".36" stroke-linecap="round"/><circle r=".3" fill="#0a3b58"/></g>';
/* barre à droite : le bout du safran part à droite (tribord) */
const mnAngle=(long,barre)=>"translate(0 "+(long/2-.6)+") rotate("+Math.round(-35*barre)+")";
/* le jet du propulseur : l'eau sort du tunnel d'étrave du côté opposé à celui où part le nez (nez à tribord, jet à bâbord) */
const mnJet=(large,long,etr)=>{if(!etr)return"";const c=-etr,x=c*large*.34,y=-long*.32,bout=(d,e)=>(x+c*d)+" "+(y+e),
    traits="M"+x+" "+y+"L"+bout(5.4,-2.2)+"M"+x+" "+y+"L"+bout(6.4,0)+"M"+x+" "+y+"L"+bout(5.4,2.2);
  return'<path class="mnjet0" d="'+traits+'"/><path d="'+traits+'"/>'+
    [[2.4,-.6,.75],[4.2,.8,1],[6.6,-1,.85],[7,1.4,.6]].map(([d,e,r])=>'<circle cx="'+(x+c*d)+'" cy="'+(y+e)+'" r="'+r+'"/>').join("")};
const mnq=s=>$("manP").querySelector(s);
const mnNb=(x,d)=>x.toFixed(d).replace(".",",");
/* ce qui ne bouge pas pendant la partie : l'eau (hors du plan d'eau, on reste sur le fond grisé), murs, voisins */
function mnDecor(){const{partie,niv,B,s}=MN,but=niv.but,Q=partie.q,ancre=but.type==="amarre",voir=but.type!=="port"||s.annonce,pend=(niv.lignes||[]).includes("pb");
  let h='<rect width="'+partie.l+'" height="'+partie.h+'" fill="#bfe3f2" stroke="#8fc3da" stroke-width=".25"/><g class="mnflux" stroke="#fff" stroke-linecap="round" fill="none"></g>';
  /* le mouillage : la plage en haut, les taches d'herbier où l'ancre ne tient pas */
  if(niv.mouil)h+='<rect width="'+partie.l+'" height="'+MV_MOUIL.plage+'" fill="#e8d29a"/>'+(niv.herbiers||[]).map(([x,y,a,b])=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+a+'" ry="'+b+'" fill="#2f6b57" opacity=".7"/>').join("");
  if(but.type==="zone")h+='<circle cx="'+but.x+'" cy="'+but.y+'" r="'+but.rayon+'" fill="none" stroke="#1f7a52" stroke-width=".35" stroke-dasharray="1 .8"/>';
  else if(voir){const e=niv.large?5.2:4.3;h+='<rect x="'+(partie.place-e)+'" y="'+(Q-12.6)+'" width="'+2*e+'" height="12.6" fill="none" stroke="#1f7a52" stroke-width=".3" stroke-dasharray="1 .8"/>'}
  /* les voisins et leurs chaînes (foncée : haute, près de l'étrave) */
  for(const v of partie.voisins){if(niv.chaines||ancre)h+='<path d="M'+v.x+' '+v.haut[0][1]+'V'+v.chaine[1][1]+'" stroke="#5d7b8c" stroke-width=".2" stroke-dasharray=".5 .5"/><path d="M'+v.x+' '+v.haut[0][1]+'V'+v.haut[1][1]+'" stroke="#3d352c" stroke-width=".5" stroke-dasharray=".7 .3"/>';
    if(pend)h+='<path d="M'+v.haut[0]+'v-5" stroke="#7d5ba6" stroke-width=".25" stroke-dasharray=".6 .3"/>';
    h+='<g class="manvois" transform="translate('+v.x+' '+v.y+')">'+mnCoque(v.large,v.long,v.cata,v.cata?"#c65b45":"#d9a441")+'</g>'}
  h+=partie.mobiles.map(m=>{const t=MV_TYPES[m.type];return'<g class="mob">'+mnCoque(t.large,t.long,false,m.type==="annexe"?"#e0662f":"#4c8c5a")+'</g>'}).join("");
  h+='<polyline class="mnsil" fill="none" stroke="#fff" stroke-width=".5" stroke-dasharray=".3 .9" stroke-linecap="round"/><g class="mnombre" opacity=".88"></g>';
  /* les murs se voient toujours : ce sont eux qui cachent le reste */
  for(const[a,b,c,d]of partie.abris.murs)h+='<rect x="'+a+'" y="'+b+'" width="'+(c-a)+'" height="'+(d-b)+'" fill="#8d8173" stroke="#6b6055" stroke-width=".25"/>';
  if(but.type!=="zone"&&voir)h+='<path d="M'+(partie.place-B.large/2-.6)+' '+(Q+1)+'h.8M'+(partie.place+B.large/2-.2)+' '+(Q+1)+'h.8" stroke="#2c2620" stroke-width=".8" stroke-linecap="round"/>';
  if(niv.bouee)h+='<circle class="mnbouee" cx="'+niv.bouee[0]+'" cy="'+niv.bouee[1]+'" r="1.1" fill="#e8452c" stroke="#fff" stroke-width=".35"/>';
  h+='<g class="mnmar" style="display:none">'+mnCoque(1.7,3.2,false,"#e0662f")+'<circle r=".55" fill="#ffd23f" stroke="#0c2333" stroke-width=".2"/><text y="-2.6" font-size="2.4" font-weight="800" text-anchor="middle" fill="#0c2333" stroke="#fff" stroke-width=".6" paint-order="stroke">Ici !</text></g>';
  h+='<g class="mnliens" fill="none"></g><g id="manB">'+mnCoque(B.large,B.long,B.id==="cata","#14a8bd")+(B.safran?mnSafran(B.long,MN.cmd.barre):'')+(B.etrave?'<g class="mnjet">'+mnJet(B.large,B.long,MN.cmd.etr)+'</g>':'')+'</g><g class="mnsur"></g>';
  h+='<circle class="mntenu" r="1.6" fill="none" stroke="#1f7a52" stroke-width=".7"/><g class="mnrose" font-size="1.7" font-weight="800" fill="#0c2333" stroke="#bfe3f2" stroke-width=".5" paint-order="stroke"></g>';
  mnq(".mnmer").innerHTML=h}

/* ---------- la caméra ---------- */
/* ce que les commandes posées sur la mer en cachent, en pixels : [gauche, droite, bas]. Debout, la barre du
   monocoque compte par le bas ; le reste par les côtés. Mesuré quand la taille de la mer change, pas à chaque image. */
function mnCache(svg){const R=svg.getBoundingClientRect(),cle=R.width+"x"+R.height;if(MN.cache&&MN.cache.cle===cle)return MN.cache.g;
  const g=[0,0,0],couche=R.width>R.height;
  for(const e of $("manP").querySelectorAll(".mncol,.mnbas>*")){const r=e.getBoundingClientRect();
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
/* un pare-battage : un boudin dessiné par-dessus le bateau, sinon la coque le cache. Jaune : le volant */
const mnBoudin=([x,y],cap,coul)=>'<rect class="mnpb" x="-.7" y="-1.35" width="1.4" height="2.7" rx=".7" fill="'+coul+'" stroke="#fff" stroke-width=".28" transform="translate('+x+' '+y+') rotate('+cap+')"/>';
function mnParebats(){const{niv,B,s}=MN;if(niv.mouil||niv.but.type==="zone")return""; /* en pleine eau et au mouillage, ils n'ont rien à y faire */
  const x=B.large/2+.5,y=B.long/2,coul=niv.parebat?"#1b3a78":"#7d8b95";let h=""; /* gris : déjà sortis par l'appli, rien à toucher */
  for(const[k,c]of[["bab",-1],["tri",1]]){
    /* le volant : en route vers son bord pendant 2 secondes, puis à poste */
    if(s.vol&&s.vol.cote===k){const la=s.t-s.vol.t>=2;h+=mnBoudin(mvPoint(s,la?-y*.25:0,c*(la?x:x/2)),s.h,"#ffc400")}
    else if(s.pb[k])for(const a of[.45,-.05,-.6])h+=mnBoudin(mvPoint(s,a*y,c*x),s.h,coul)}
  if(s.pb.ar)for(const c of[-.5,.5])h+=mnBoudin(mvPoint(s,-y-.55,c*B.large*.55),s.h+90,coul);return h}
/* les lignes : orange passée, verte fixée, en pointillé tant qu'elle est molle. Rend ce qui va sous et sur le bateau */
function mnLignes(){const{partie,niv,B,s}=MN,trait=(p,coul,w,tirets)=>'<path d="M'+p.join("L")+'" stroke="'+coul+'" stroke-width="'+w+'"'+(tirets?' stroke-dasharray=".9 .5"':'')+'/>';let sous="",sur="";
  const devant=mvPoint(s,B.long/2,0),pied=k=>[partie.place+MV_LIGNES[k].c*B.large*.4,partie.q];
  if(s.ancre)sous+=trait([s.ancre,devant],"#3d352c",.35,niv.mouil?mvMou(s,s.ancre,B)<mvPortee(partie,s.out)-.5:!mvRaide(s,B))+'<text x="'+s.ancre[0]+'" y="'+(s.ancre[1]+.8)+'" font-size="2.6" text-anchor="middle">⚓</text>';
  /* la glisse de l'ancre : le sillon qu'elle laisse depuis l'endroit où elle a été posée, et un mot tant qu'elle bouge */
  if(s.ancre&&s.glisse){sous+='<g class="mnglisse"><path d="M'+s.glisse+'L'+s.ancre+'" stroke="#e0662f" stroke-width=".8" stroke-dasharray=".5 .5" fill="none"/><circle cx="'+s.glisse[0]+'" cy="'+s.glisse[1]+'" r=".8" fill="none" stroke="#e0662f" stroke-width=".3"/></g>';
    if(s.t-s.glisseT<1)sur+=mnEcrit(s.ancre[0]+1.6,s.ancre[1],"L'ancre glisse !")}
  if(niv.lignes&&(niv.but.type!=="port"||s.annonce)){
    for(const k of mvVoulues(partie,B)){const f=mvLgFixe(k,partie,B),l=mvLgLien(k,s),av=MV_LIGNES[k].av;
      sous+='<circle cx="'+f[0]+'" cy="'+f[1]+'" r=".7" fill="'+(av?"#7d5ba6":"#2c2620")+'"/>';
      if(av&&!l&&s.porte[k]===undefined)sous+=trait([pied(k),f],"#7d5ba6",.3,true);
      if(l)sous+=trait([mvLgBateau(k,s,B),f],l.fixe?"#127a43":"#e07b00",l.fixe?.65:.45,mvLgMolle(k,s,partie,B))}
    /* la pendille qui monte : un équipier remonte le bord, la ligne le suit depuis le quai */
    for(const k in s.porte){const t=Math.min(1,(s.t-s.porte[k])/MV_PORTE),a=mvPoint(s,-B.long/2,MV_LIGNES[k].c*B.large*.4),b=mvLgBateau(k,s,B),m=[0,1].map(i=>a[i]+(b[i]-a[i])*t);
      sur+=trait([pied(k),a,m],"#7d5ba6",.55)+'<circle cx="'+m[0]+'" cy="'+m[1]+'" r="1.1" fill="#ffd23f" stroke="#2c2620" stroke-width=".35"/>'}
    const quai=mvAuQuai(s,partie,B);
    if(quai<20)sur+=mnEcrit(s.x+B.large/2+.6,partie.q-quai/2+.2,"↕ "+mnNb(Math.max(0,quai),1)+" m")}
  if(niv.mouil){if(s.patte)sur+='<path d="M'+[mvPoint(s,B.long/2-.8,-B.large*.35),mvPoint(s,B.long/2+2,0),mvPoint(s,B.long/2-.8,B.large*.35)].join("L")+'" stroke="#ff6a3d" stroke-width=".4"/>';
    sur+=mnEcrit(s.x+B.large/2+.8,s.y,(s.ancre?"Chaîne "+Math.round(s.out)+" m":"Ancre à poste")+" · fond "+niv.fond+" m")}
  return[sous,sur]}
const mnEcrit=(x,y,t)=>'<text x="'+x+'" y="'+y+'" font-size="1.9" font-weight="800" fill="#0b3a53" stroke="#fff" stroke-width=".45" paint-order="stroke">'+t+'</text>';
/* tout ce qui bouge */
function mnPose(){const{partie,niv,B,s}=MN,P=$("manP");mnCamera();mnOmbres();
  /* hors de portée, le bouton pâlit mais répond : il dit à quelle distance est l'obstacle (#637) */
  const J=mnq('[data-mn="jambe"]'),A=mvAppui(s,partie,B);J.disabled=!!s.fin;J.classList.toggle("loin",!A||A.d>MV_JAMBE);
  P.querySelectorAll(".mob").forEach((g,i)=>{const m=mvMobile(partie.mobiles[i],s.mob[i]);g.setAttribute("transform","translate("+m.x.toFixed(2)+" "+m.y.toFixed(2)+") rotate("+m.h.toFixed(0)+")")});
  if(s.mar){const g=mnq(".mnmar");g.style.display="";g.setAttribute("transform","translate("+s.mar[0].toFixed(2)+" "+s.mar[1].toFixed(2)+")")}
  const b=$("manB");b.setAttribute("transform","translate("+s.x.toFixed(2)+" "+s.y.toFixed(2)+") rotate("+s.h.toFixed(1)+")");b.man=s; /* b.man : l'état du bateau, lu par les essais */
  mnq(".mnsil").setAttribute("points",MN.sillage.join(" "));
  const[sous,sur]=mnLignes();mnq(".mnliens").innerHTML=sous;mnq(".mnsur").innerHTML=mnParebats()+'<g fill="none">'+sur+'</g>';
  const t=mnq(".mntenu"),c=2*Math.PI*1.6,d=niv.mouil?3:2;t.setAttribute("transform","translate("+s.x+" "+s.y+") rotate(-90)");t.style.strokeDasharray=Math.min(1,s.tenu/d)*c+" "+c;t.style.display=s.tenu?"":"none";
  mnRose();mnGestes();mnDire();mnScore()}
/* une seule ligne au-dessus de la mer : le geste suivant ; dans les niveaux sans lignes, la consigne ou le dernier message */
function mnDire(){const{s,cmd,partie,B}=MN,e=s.fin?"":mvEtape(s,cmd,partie,B,MN.env),t=(s.fin?"":e?"👉 "+e:MN.msg).replace(/« /g,"«\u00a0").replace(/ »/g,"\u00a0»"),z=mnq(".mnmsg");if(z.textContent!==t)z.textContent=t}
/* les points encore en jeu, toujours visibles ; une faute de plus : grosse alerte rouge, 3 secondes, et le niveau continue */
function mnScore(){const{s,B,essai}=MN,n=s.chocs,perdu=s.fin==="faute",cata=B.id==="cata",z=mnq(".mnscore"),
    t=essai?"Essai":cata?(perdu?0:mvPts("cata",n))+" pts":perdu||n?"0 pt":"+"+MV_BONUS+" pts",c="mnscore"+(n>2?" peu":n?" moins":"");
  if(z.textContent!==t)z.textContent=t;if(z.className!==c)z.className=c;
  if(n>MN.fautes&&!s.fin)mnDanger(s.raison,essai?"Faute "+n+" sur "+(MV_FAUTES-1)+" permises.":cata?"Il te reste "+mvPts("cata",n)+" points.":n===1?"Le bonus est perdu, tu peux finir le niveau.":"Encore "+(MV_FAUTES-n)+" et le niveau est perdu.",
    essai||!cata?"Faute":"− "+(mvPts("cata",n-1)-mvPts("cata",n))+" point"+(mvPts("cata",n-1)-mvPts("cata",n)>1?"s":""));
  MN.fautes=n}
function mnDanger(raison,suite,titre){const d=mnq(".mndanger");d.innerHTML="<b>"+esc(titre)+"</b>"+esc(raison)+"<br>"+esc(suite);d.hidden=false;clearTimeout(MNAL);MNAL=setTimeout(()=>d.hidden=true,3000);
  try{navigator.vibrate&&navigator.vibrate([200,80,200])}catch(_){}}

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
  e.querySelector(".knob").style.left="calc(50% + "+p+" * (50% - 30px))";e.nextElementSibling.textContent=t;e.setAttribute("aria-valuenow",Math.round(p*100));e.setAttribute("aria-valuetext",t);
  const g=mnq(".mnsafran");if(g)g.setAttribute("transform",mnAngle(MN.B.long,p))}
function mnEtrave(v){const jet=MN.cmd.etr!==v&&mnq(".mnjet");MN.cmd.etr=v;if(jet)jet.innerHTML=mnJet(MN.B.large,MN.B.long,v);$("manP").querySelectorAll("[data-e]").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.e===v));
  mnq(".prop").textContent="Propulseur : "+(v?"étrave à "+(v<0?"bâbord":"tribord"):"arrêté")}
function mnPM(){mnLevier("l",0);mnLevier("r",0);mnEtrave(0)}
/* un appui monte ou descend les deux leviers d'un cran, en les remettant à égalité */
const mnCranDe=v=>MN_PAS.reduce((m,p,j)=>Math.abs(p-v)<Math.abs(MN_PAS[m]-v)?j:m,0);
const mnVoisin=(v,d)=>MN_PAS[Math.max(0,Math.min(MN_PAS.length-1,mnCranDe(v)+d))];
function mnDeux(d){const mono=!!MN.B.safran,v=mnVoisin(mono?MN.cmd.l:(MN.cmd.l+MN.cmd.r)/2,d);mnLevier("l",v);if(!mono)mnLevier("r",v)}
/* les boutons du bas gardent leur place dans tous les niveaux : grisés quand ils ne servent pas, jamais retirés.
   Dans une case, « Passer » laisse la place aux réglages, puis à « Défaire ». Appelé à chaque image : on ne touche
   qu'à ce qui change */
function mnGestes(){const{niv,s,partie,B}=MN,pose=(e,k,v)=>{if(e[k]!==v)e[k]=v},att=(e,k,v)=>{if(e.getAttribute(k)!==String(v))e.setAttribute(k,v)},
    ancre=niv.but.type==="amarre",mouil=!!niv.mouil,V=niv.lignes&&(niv.but.type!=="port"||s.annonce)?mvVoulues(partie,B):[];
  for(const k of["bab","ar","tri"]){const b=mnq('[data-pb="'+k+'"]'),nom={bab:"bâbord",ar:"arrière",tri:"tribord"}[k],
      fixe=niv.volant&&k==="ar"&&!niv.pose,office=!niv.parebat&&!niv.mouil&&niv.but.type!=="zone",
      /* avec le volant : un côté est volant, sauf celui qui porte le pare-battage fixe, ou tant qu'il n'est pas sorti */
      volant=niv.volant&&k!=="ar"&&(!(niv.pose>1)||!!s.fixe&&s.fixe!==k);
    pose(b,"disabled",!!s.fin||!niv.parebat||!!fixe);att(b,"aria-pressed",office||!!(niv.parebat&&(s.pb[k]||s.vol&&s.vol.cote===k)));
    pose(b,"textContent",fixe?"Arrière fixe":volant?"Volant "+nom:"Pare-bat. "+nom)}
  for(const c of $("manP").querySelectorAll("[data-lg]")){const k=c.dataset.lg,L=MV_LIGNES[k],l=mvLgLien(k,s),sert=V.includes(k),porte=s.porte[k]!==undefined;
    pose(c,"hidden",L.av?ancre||mouil:mouil);pose(c,"className","mncase"+(!sert?" vide":l?l.fixe?" fixee":" passee":""));
    pose(c.firstChild,"textContent",(l&&l.fixe?"✓ ":"")+L.nom+(l?" : "+mnNb(l.long,1)+" m":""));
    for(const b of c.querySelectorAll("button")){const a=b.dataset.a;pose(b,"hidden",a==="passer"?!!l:a==="defaire"?!(l&&l.fixe):!l||l.fixe);pose(b,"disabled",!!s.fin||!sert||porte);
      if(a==="passer")pose(b,"textContent",porte?"Elle va à l'avant…":L.av?"Prendre":"Passer")}}
  pose(mnq(".mnancre"),"hidden",!ancre&&!mouil);pose(mnq(".mnpatte"),"hidden",!mouil);
  const A=k=>mnq('[data-an="'+k+'"]');
  pose(A("mouiller"),"hidden",!!s.ancre);pose(A("filer"),"hidden",!mouil||!s.ancre);pose(A("remonter"),"hidden",!s.ancre);pose(A("reprendre"),"hidden",mouil||!s.ancre);
  for(const b of $("manP").querySelectorAll("[data-an]"))pose(b,"disabled",!!s.fin);
  pose(A("patte"),"textContent",s.patte?"Enlever":"Poser");pose(mnq(".mnpatte"),"className","mncase mnlarge mnpatte"+(s.patte?" fixee":""))}
/* message hors consigne : écrit par mnDire */
const mnMsg=t=>{MN.msg=t};

/* ---------- l'écran ---------- */
/* Créé à la première manœuvre, hors des panneaux : plein écran, barre du bas cachée dessous. */
function mnEcran(){if($("manP"))return;const P=document.createElement("div");P.id="manP";P.setAttribute("role","dialog");P.setAttribute("aria-modal","true");P.setAttribute("aria-label","Manœuvre");
  const manche=(c,nom,aria)=>'<div class="mncol mn'+c+'"><b>'+nom+'</b><div class="lev" data-mnl="'+c+'" role="slider" tabindex="0" aria-label="'+aria+'" aria-orientation="vertical" aria-valuemin="-100" aria-valuemax="100"><span class="av">AVANT</span><span class="n"></span><span class="ar">ARRIÈRE</span><div class="knob">≡</div></div><div class="etat"></div></div>',
    bt=(a,t)=>'<button type="button" '+a+'>'+t+'</button>';
  const ligne=k=>'<div class="mncase" data-lg="'+k+'" role="group" aria-label="'+MV_LIGNES[k].nom+'"><b></b><span>'+[["passer","Passer","passer"],["moins","− 1 m","raccourcir d'un mètre"],["plus","+ 1 m","allonger d'un mètre"],["fixer","Fixer","fixer au taquet"],["defaire","Défaire","défaire du taquet"]].map(([a,t,dit])=>bt('data-a="'+a+'" '+(a==="passer"?'':'aria-label="'+t+", "+MV_LIGNES[k].nom.toLowerCase()+" : "+dit+'"'),t)).join("")+'</span></div>';
  P.innerHTML='<header>'+bt('data-mn="retour" aria-label="Retour aux manœuvres"',"‹")+'<div><b class="mntitre"></b><small class="mnsous"></small></div>'+bt('data-mn="regler" aria-label="Astuce et réglages" aria-expanded="false"',"⚙")+bt('data-mn="re" aria-label="Recommencer"',"↺")+bt('data-mn="urg" class="mnurg"',"🆘 Urgences")+'</header>'+
    '<p class="mnmsg" role="status"></p>'+
    '<div class="mnz"><svg class="mnmer" role="img" aria-label="Le port vu du dessus"></svg>'+
      manche("l","Bâbord","Moteur bâbord (gauche)")+manche("r","Tribord","Moteur tribord (droit)")+
      '<div class="mncol mnb"><b>Barre</b><div class="barre" role="slider" tabindex="0" aria-label="Barre" aria-valuemin="-100" aria-valuemax="100"><div class="knob">≡</div></div><div class="etat"></div><div class="prop"></div><div class="etr">'+bt('data-e="-1" aria-label="Propulseur, étrave à bâbord"',"<i>◀</i>Étrave à bâbord")+bt('data-e="1" aria-label="Propulseur, étrave à tribord"',"<i>▶</i>Étrave à tribord")+'</div></div>'+
      '<b class="mnscore"></b><div class="mndanger" role="alert" hidden></div><div class="mnfin" hidden></div>'+
      '<div class="mnreg" hidden><p class="mnastuce"></p>'+[["erre","Erre",.5,2],["pousse","Moteurs",.5,3],["meteo","Vent, courant",0,2]].map(([k,n,a,b])=>'<label>'+n+' <input type="range" data-reg="'+k+'" min="'+a+'" max="'+b+'" step="0.1"><output></output></label>').join("")+
        '<p class="hint2">Un réglage changé : la partie devient un entraînement, sans points.</p><p class="hint2">Clavier : Z et S, flèches haut et bas pour les moteurs ; en monocoque, flèches gauche et droite pour la barre, Q et D maintenus pour le propulseur. Espace : point mort. R : recommencer.</p></div>'+
    '</div>'+
    /* l'ordre suit le bateau cul à quai : bâbord à gauche, pendilles en haut, amarres en bas */
    '<div class="mnbas">'+["bab","ar","tri"].map(k=>bt('data-pb="'+k+'"',"")).join("")+bt('data-mn="jambe"',"Pousser à la jambe")+
      bt('data-mn="arr"',"")+bt('data-mn="pm"',"Point mort")+bt('data-mn="avt"',"")+
      '<div class="mncase mnlarge mnancre" role="group" aria-label="Ancre"><b>Ancre</b><span>'+bt('data-an="mouiller"',"▼ Mouiller")+bt('data-an="filer"',"▼ Filer +5 m")+bt('data-an="remonter"',"▲ Remonter")+bt('data-an="reprendre"',"Reprendre le mou")+'</span></div>'+
      '<div class="mncase mnlarge mnpatte" role="group" aria-label="Patte d\'oie"><b>Patte d\'oie</b><span>'+bt('data-an="patte"',"")+'</span></div>'+
      ["pb","pt","ab","at"].map(ligne).join("")+'</div>';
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
  for(const b of P.querySelectorAll(".mnbas button")){b.addEventListener("pointerdown",()=>mnAgir(b));b.addEventListener("click",e=>{if(e.detail)return;mnAgir(b);
    /* au clavier, le bouton touché peut laisser sa place : le doigt reste dans la même case */
    if(!b.offsetParent){const v=[...b.parentNode.children].find(x=>x.offsetParent&&!x.disabled);if(v)v.focus({preventScroll:true})}})}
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
function mnAgir(b){if(!MN||MN.s.fin||b.disabled)return;const d=b.dataset,{partie,B,cmd}=MN,c=b.closest("[data-lg]");
  /* « Passer » cède sa place à « − 1 m » et « Fixer » : un double appui ne doit pas toucher le bouton qui arrive dessous */
  if(c){const t=performance.now(),u=MN.appui;if(u&&u.c===c&&u.a!==d.a&&t-u.t<350)return;MN.appui={c,a:d.a,t}}
  if(d.pb)MN.s=mvPareb(MN.s,d.pb,partie);
  else if(d.mn==="pm")mnPM();
  else if(d.mn==="avt"||d.mn==="arr")mnDeux(d.mn==="avt"?1:-1);
  else if(d.mn==="jambe"){const r=mvPousser(MN.s,partie,B,MN.env);MN.s=r.msg?mvAlerte(r.s,r.msg):r.s}
  else if(c)MN.s=mvLigne(MN.s,c.dataset.lg,d.a,cmd,partie,B);
  else MN.s=partie.niv.mouil?mvMouille(MN.s,d.an,partie,B):mvAncre(MN.s,d.an,partie,B);
  mnPose();if(MN.s.fin)mnFin()}

/* ---------- une partie ---------- */
function mnMeteo(){const k=MN.meteo,P=MN.partie;MN.env={abris:P.abris};for(const q of["vent","courant"])if(P.env[q]&&k)MN.env[q]={...P.env[q],nd:P.env[q].nd*k}}
function mnEntete(){const{niv,B,essai}=MN,i=MV_NIVEAUX.indexOf(niv);mnq(".mntitre").textContent=(i+1)+" · "+niv.nom;
  mnq(".mnsous").textContent=mnNom(B.id)+(essai?" · entraînement":"")}
function mnDepart(){const niv=MN.niv,P=MN.partie=mvPartie(niv),mono=!!MN.B.safran;MN.s=mvDepart(P,MN.B);MN.sillage=[];MN.annonce=false;MN.fautes=0;MN.avant=0;MN.der=0;
  MN.essai=!mvClasse(MN.reg,MN.meteo);
  const E=$("manP");E.classList.toggle("mono",mono);mnq(".mnl b").textContent=mono?"Moteur":"Bâbord";mnq('[data-mnl="l"]').setAttribute("aria-label",mono?"Moteur":"Moteur bâbord (gauche)");
  mnq(".mnr").hidden=mono;mnq(".mnb").hidden=!mono;mnq(".etr").hidden=mnq(".prop").hidden=!MN.B.etrave;mnq('[data-mn="avt"]').textContent=mono?"Moteur ▲":"Les deux ▲";mnq('[data-mn="arr"]').textContent=mono?"Moteur ▼":"Les deux ▼";
  clearTimeout(MNAL);mnq(".mnfin").hidden=mnq(".mndanger").hidden=true;mnPM();mnBarre(0);mnMeteo();mnEntete();mnMsg(niv.consigne);mnq(".mnastuce").textContent=niv.astuce;mnDecor();mnPose();mnFlux()}
/* Comme au quiz : tant que le classement est ouvert, il faut un prénom et ses résultats déjà reçus. */
function mnGate(go){if(!TK||VIS||UNDECL||!quizOpen()||mnKnown())return go();
  if(!ST||!GOT.crew||!GOT.manoeuvres)return toast("Il faut du réseau une première fois sur ce téléphone pour jouer au classement",5000);
  const attend=n=>meCrew()||n>30?go():setTimeout(()=>attend(n+1),100);needMe(()=>attend(0))}
function mnOuvre(nivId,batId){const niv=MV_NIVEAUX.find(n=>n.id===nivId),B=mnBat(batId);if(!niv||!B||!mvOuvert(mnDoc(),nivId,batId))return;
  mnGate(()=>{mnEcran();const neuf=!MN,reg=MN?MN.reg:{...MV_REG},meteo=MN?MN.meteo:MV_REG.meteo;
    MN={niv,B,msg:"",reg:{erre:reg.erre,pousse:reg.pousse},meteo,cmd:{l:0,r:0,barre:0,etr:0},attente:0};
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
  if(s.t-M.avant>.4){M.avant=s.t;M.sillage.push(s.x.toFixed(1)+","+s.y.toFixed(1));if(M.sillage.length>40)M.sillage.shift()}
  if(s.annonce&&!M.annonce){M.annonce=true;mnDecor();M.s=mvAlerte(s,(M.partie.marinero?"Le marinero : « Là ! Place ":"Capitainerie : « Place ")+(M.partie.libre+1)+" en partant de la gauche, "+(M.partie.quai?"au quai du fond":"sur l'épi")+", sur pendille. »");try{navigator.vibrate&&navigator.vibrate([60,60,60])}catch(_){}}
  mnFlux();mnPose();if(s.fin)mnFin()}
const MN_FIN={faute:"4e faute : niveau perdu.",large:"Tu es sorti du plan d'eau.",chaine:"La chaîne du voisin est prise dans ton hélice. Passe au point mort quand tu es dessus.",croisee:"Ta chaîne passe par-dessus celle d'un voisin : mouille droit devant ta place.",cote:"Trop près de la plage : tu touches."};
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
    h='<b>Réussi en '+quizTemps(t)+'</b><p class="mnpts">'+(essai?"":(B.id==="cata"?pts:"+"+pts)+" point"+(pts>1?"s":"")+" · ")+(n?n+" faute"+(n>1?"s":""):"sans faute")+'</p><p>'+note+'</p>'+
      (gagne?'<p class="mnbadge">'+mnIco[gagne.nom]+' Badge gagné : '+esc(gagne.nom)+'</p>':'');
    const suivant=MV_BATEAUX[MV_BATEAUX.findIndex(x=>x.id===B.id)+1],i=MV_NIVEAUX.indexOf(niv),apres=MV_NIVEAUX[i+1];
    if(suivant&&mvOuvert(mnDoc(),niv.id,suivant.id))h+=bouton(niv.id+":"+suivant.id,"En "+mnNom(suivant.id).toLowerCase(),false);
    if(apres)h+=bouton(apres.id+":cata","Niveau suivant",true)}
  else h='<b>'+esc(MN_FIN[s.fin]||"Manqué.")+'</b>'+(s.fin==="faute"?'<p>'+esc(s.raison)+'</p>':'');
  h+='<button type="button" class="btn'+(ok?' s':'')+'" data-mn="re">'+(ok?"Refaire":"Recommencer")+'</button><button type="button" class="btn s" data-mn="retour">Manœuvres</button>';
  const f=mnq(".mnfin");f.innerHTML=h;f.hidden=false;mnq(".mndanger").hidden=true;mnPose();
  if(!ok)try{navigator.vibrate&&navigator.vibrate(120)}catch(_){}
  setTimeout(()=>MN&&!f.hidden&&f.querySelector(".btn").focus({preventScroll:true}),650)}
/* clavier : un cran par appui */
addEventListener("keydown",ev=>{if(!MN||$("manP").classList.contains("cache"))return;const k=ev.key.toLowerCase(),t=ev.target,mono=!!MN.B.safran;if(t.tagName==="INPUT")return;
  const cran=(c,d)=>mnLevier(c,mnVoisin(MN.cmd[c],d));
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
