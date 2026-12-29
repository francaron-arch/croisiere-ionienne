//~ L'intro sur grand écran (#545), « depuis la mer » : un ciel qui passe de l'aube au soir, des îles, et l'appli montrée
//~ dans un cadre de tablette. Sommaire : décor · aperçus · placement. porte.js appelle poLarge, porte-intro.js
//~ poLargeDessine ; porte-large.css montre ou cache le tout : téléphone et tablette debout ne changent pas.

const PO_LARGE="(min-width:1000px) and (min-height:600px) and (orientation:landscape)";
const poLargeIci=()=>matchMedia(PO_LARGE).matches;

/* ---------- décor ---------- */
/* îles au loin puis plus près : chaque plan glisse à sa vitesse ; la chapelle et le phare sont sur le premier */
const poIles=()=>'<svg class="poiles" data-v="40" viewBox="0 0 1300 120" preserveAspectRatio="none" aria-hidden="true"><path fill="#355a6e" d="M0 120Q90 10 180 70T360 120ZM780 120Q880 0 990 62T1140 50T1300 120Z"/></svg>'+
  '<svg class="poiles" data-v="90" viewBox="0 0 1300 120" preserveAspectRatio="none" aria-hidden="true"><path fill="#1d3f4f" d="M0 120Q70 48 150 88T300 120ZM960 120Q1060 44 1160 82T1300 120Z"/>'+
  '<path fill="#f4efe2" d="M70 68h34v24H70zM1116 40l5-2h12l5 2 5 46h-32z"/><path fill="#c9603f" d="M67 68l20-13 20 13zM1119 29h16v10h-16z"/></svg>';

/* ---------- aperçus ----------
   Dessinés ici, avec un voyage inventé : ni photo, ni fichier à garder hors ligne, et rien d'une vraie croisière. */
const poVignette=(c,t,x)=>'<div class="povig" style="--c:'+c+'"><i></i><div><b>'+t+'</b><span>'+x+'</span></div></div>';
const poCarteSvg=()=>'<svg class="pocarte" viewBox="0 0 400 340" preserveAspectRatio="xMidYMid slice"><rect width="400" height="340" fill="#bfe3f0"/>'+
  '<path fill="#f3ead0" stroke="#b9a671" d="M-10 -10H120Q150 40 100 70T40 160L-10 150ZM230 40q60-30 100 20t-20 80q-60 10-90-30t10-70ZM120 220q50-20 80 20t-10 80q-60 30-90-20t20-80ZM330 250q50-30 90 10v90H320q-20-60 10-100Z"/>'+
  '<path fill="none" stroke="#ff6a3d" stroke-width="3" d="M70 110L205 105L255 185L220 260L310 290"/>'+
  [[70,110],[205,105],[255,185],[220,260],[310,290]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="8" fill="#0f2a3d" stroke="#fff" stroke-width="3"/>').join("")+'</svg>';
const poEcran=(k,onglet,liste)=>'<div class="poecran poe'+k+'"><div class="poerail"><b>kairos</b>'+["⛵","🕰️","👤"].map((i,n)=>'<i class="'+(n===(k===3?1:0)?"on":"")+'">'+i+'</i>').join("")+'</div>'+
  '<div class="poecorps">'+(onglet?'<div class="poeong"><span class="on">Programme</span><span>Équipage</span><span>Infos</span></div>':'')+'<div class="poedeux"><div class="poeliste">'+liste+'</div>'+poCarteSvg()+'</div></div></div>';
const poApercus=()=>'<div class="pocadre" aria-hidden="true">'+
  poEcran(2,true,poVignette("#2f9e6e","Jour 1","Port des Pins")+poVignette("#ff8a3d","Jour 2","Anse bleue")+poVignette("#2b7fc4","Jour 3","Île aux chèvres")+poVignette("#8a5fc4","Jour 4","La grande baie"))+
  poEcran(3,false,'<h4>Mes voyages</h4>'+["#1f86a8","#7a9a5f","#c9774f"].map((c,i)=>'<div class="povoy" style="--c:'+c+'"><b>Voyage '+(i+1)+'</b></div>').join(""))+'</div>'+
  '<div class="pomini pomini1" aria-hidden="true"><b>🏆 Des jeux</b><span>La chaîne</span><span>Poser l’ancre</span><span>Arriver au port</span></div>'+
  '<div class="pomini pomini2" aria-hidden="true"><b>💡 Les idées</b><span>Baignade à l’anse · 👍 3</span><span>Dîner au village · 👍 5</span></div>';

/* posé une fois par scène, sous les pages ; le voile rend le texte de gauche lisible sur le ciel et la mer */
function poLarge(D){D.insertAdjacentHTML("afterbegin",'<div class="polarge" aria-hidden="true">'+[1,2,3,4].map(k=>'<div class="pociel pociel'+k+'"></div>').join("")+
  '</div><div class="pofondiles" aria-hidden="true">'+poIles()+'</div><div class="poreflet" aria-hidden="true"></div><div class="povoile" aria-hidden="true"></div>');
  D.querySelector(".popiste").insertAdjacentHTML("beforebegin",poApercus())}

/* ---------- placement ----------
   p : position continue (0 à 3) ; le soleil et le bateau vont d'une place à l'autre avec le doigt. Les places sont en
   parts de l'écran, hors des colonnes de texte : [x, y, diamètre] pour le soleil, [x, largeur] pour le bateau. */
function poLargeDessine(D,p,ici){
  D.dataset.ici=ME?3:ici;
  /* tablette tournée debout, clavier ouvert : les tailles posées en grand ne doivent pas rester */
  if(!poLargeIci()){const b=D.querySelector(".pobateau");b.style.width=b.style.height="";return}
  const L=D.clientWidth,H=D.clientHeight,i=Math.min(2,Math.floor(p)),t=p-i,mix=(a,b)=>a+(b-a)*t,calme=poCalme();
  D.querySelectorAll(".pociel").forEach((c,k)=>{c.style.opacity=Math.max(0,Math.min(1,p-k+1))});
  D.querySelectorAll(".poiles").forEach(v=>{v.style.transform="translateX("+-(p*v.dataset.v)+"px)"});
  const vu=k=>Math.max(0,Math.min(1,1-Math.abs(p-k)));
  /* le cadre reste en place entre les pages 2 et 3 : seul son écran change */
  const c=D.querySelector(".pocadre"),o=Math.max(0,Math.min(1,p,3-p));
  c.style.opacity=o;c.style.transform="translateX("+(p<1?(1-p)*L*.3:p>2?-(p-2)*L*.3:0)+"px)";
  c.querySelector(".poe3").style.opacity=Math.max(0,Math.min(1,p-1));
  D.querySelectorAll(".pomini").forEach(m=>{m.style.opacity=vu(1);m.style.transform="translateY("+(1-vu(1))*60+"px)"});
  D.querySelector(".povoile").style.opacity=Math.min(1,p);
  const mot=D.querySelector("[data-soleil]"),A=D.getBoundingClientRect(),s=D.querySelector(".posoleil");let o0={x:L/2,y:H*.3,r:40};
  if(mot){const r=mot.getBoundingClientRect();o0={x:r.left-A.left+r.width/2+(calme?ici:p*1.55)*L,y:r.top-A.top+r.height*.6,r:parseFloat(getComputedStyle(mot.parentNode).fontSize)*.52}}
  const S=[[o0.x,o0.y,o0.r],[L*.62,H*.095,72],[L*.66,H*.12,96],[L*.74,H*.66,Math.min(230,L*.18)]],a=S[i],b=S[i+1],d=mix(a[2],b[2]),x=mix(a[0],b[0]),y=mix(a[1],b[1]);
  s.style.width=s.style.height=d+"px";s.style.transform="translate("+(x-d/2)+"px,"+(y-d/2)+"px)";s.style.zIndex=p>2.3?0:2; /* au soir, il passe derrière la mer */
  const B=[[L*.76,L*.15],[L*.65,L*.09],[L*.5,L*.09],PO.sansLien?[L*.27,L*.09]:[L*.56,L*.27]] /* sans lien, les trois chemins sont à droite */,ba=D.querySelector(".pobateau"),w=mix(B[i][1],B[i+1][1]);
  ba.style.width=w+"px";ba.style.height=w*370/372+"px";ba.style.transform="translateX("+mix(B[i][0],B[i+1][0])+"px) rotate("+Math.sin(p*Math.PI*3)*4+"deg)";
  const r=D.querySelector(".poreflet");r.style.transform="translateX("+(x-90)+"px)"}
