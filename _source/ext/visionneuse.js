//~ Visionneuse : une photo en grand (#110), changée au doigt ; photos en hauteur de la bande (#302).
/* Photos du bateau (Infos), plan compris, et grande photo d'une fiche ou d'une idée (data-zoom).
   Même habillage que le carnet, mais sa propre liste : le carnet retrouve sa page par identifiant.
   Les vignettes gardent leur geste habituel, et le lien d'un crédit reste un lien. */
var VZ=null; /* {l:[{src,alt,mot,cred,slot}], i, de:image touchée, pre:photo à confirmer} ; var : lu par fermer.js */
const vzLegende=f=>{const c=f&&f.querySelector("figcaption");return c?c.textContent.replace(/ ↗/g,""):""};
/* au bateau, la légende décrit la photo et le crédit est commun ; dans une fiche, la légende est le crédit */
function vzItem(im){const f=im.closest("figure"),g=im.closest("#boatGal,.batgal"); /* .batgal : bateau d'un voyage passé */
  return g?{src:im.src,alt:im.alt,mot:vzLegende(f),cred:f.dataset.cred||g.dataset.cred||"",slot:im.dataset.slot||""}:{src:im.src,alt:im.alt,mot:"",cred:vzLegende(f)}}
function vzOpen(im){usage("photo");const g=im.closest("#boatGal,.batgal"),l=g?[...g.querySelectorAll("img")]:[im];
  VZ={l:l.map(vzItem),i:l.indexOf(im),de:im};vzView();$("vzV").querySelector('[data-v="x"]').focus({preventScroll:true})}
function vzView(){let v=$("vzV");if(!VZ){if(v)v.remove();return}
  if(!v){v=document.createElement("div");v.id="vzV";v.setAttribute("role","dialog");v.setAttribute("aria-modal","true");v.setAttribute("aria-label","Photo en grand");document.body.appendChild(v);v.onclick=vzClick;vzGestes(v)}
  if(VZ.pre){v.innerHTML=vzApercu(VZ.pre);return}
  const x=VZ.l[VZ.i],n=VZ.l.length;
  /* le skipper change la photo d'ici (#299) ; le plan n'a pas d'emplacement */
  const sk=ISSK&&x.slot?'<div class="vzsk"><button type="button" class="btn sm skm" data-v="ch">Changer cette photo</button>'+(DATA.boatPh[x.slot]?'<button type="button" class="btn sm skm" data-v="or">Remettre la photo d\'origine</button>':'')+'</div>':'';
  v.innerHTML='<button class="cnx" data-v="x" aria-label="Fermer la photo">✕</button><div class="cnpg"><img class="vzim" src="'+esc(x.src)+'" alt="'+esc(x.alt)+'"><p class="vzof" hidden>Photo pas encore chargée : rouvre-la avec du réseau.</p>'+(x.mot?'<p>'+esc(x.mot)+'</p>':'')+(x.cred?'<small>'+esc(x.cred)+'</small>':'')+sk+'</div>'+
    (n>1?'<div class="cnnav"><button data-v="-1"'+(VZ.i?"":" disabled")+' aria-label="Photo précédente">‹</button><span>'+(VZ.i+1)+' / '+n+'</span><button data-v="1"'+(VZ.i<n-1?"":" disabled")+' aria-label="Photo suivante">›</button></div>':'');
  v.querySelector("img").onerror=function(){this.hidden=true;v.querySelector(".vzof").hidden=false}}
/* photo d'à côté ; rien au-delà de la première et de la dernière */
function vzFocus(k){const v=$("vzV");(v.querySelector('[data-v="'+k+'"]:not([disabled])')||v.querySelector('[data-v="x"]')).focus({preventScroll:true})}
function vzVa(d){const i=Math.max(0,Math.min(VZ.l.length-1,VZ.i+d));if(i===VZ.i)return false;VZ.i=i;vzView();return true}
/* Glisser le doigt change de photo (#302). Des évènements « touch » et non « pointer » : avec le
   pincement permis (touch-action), le navigateur annule le pointeur dès que le doigt bouge. */
function vzGestes(v){let d=null;const zoom=()=>window.visualViewport?visualViewport.scale:1;
  v.addEventListener("touchstart",e=>{const t=e.touches[0];
    d=e.touches.length===1&&!e.target.closest("input")?{x:t.clientX,y:t.clientY,z:zoom()}:null},{passive:true});
  /* un glissement en travers est à nous : sinon Chrome peut le prendre pour « retour » et fermer la
     photo. Agrandie, le doigt reste au navigateur, pour s'y promener. */
  v.addEventListener("touchmove",e=>{if(!d||d.z>1.01||e.touches.length>1||!e.cancelable)return;
    const t=e.touches[0];if(Math.abs(t.clientX-d.x)>Math.abs(t.clientY-d.y))e.preventDefault()},{passive:false});
  v.addEventListener("touchcancel",()=>{d=null},{passive:true});
  v.addEventListener("touchend",e=>{const de=d,t=e.changedTouches[0];d=null;if(!de||e.touches.length||!VZ||VZ.pre)return;
    const s=glisse(t.clientX-de.x,t.clientY-de.y,Math.max(de.z,zoom()));
    if(s&&vzVa(s))$("vzV").querySelector('[data-v="x"]').focus({preventScroll:true})},{passive:true})}
/* avant d'envoyer : la photo choisie, sa légende, et le choix de renoncer */
function vzApercu(p){return'<button class="cnx" data-v="x" aria-label="Fermer la photo">✕</button><div class="cnpg"><img src="'+esc(p.img)+'" alt="Photo choisie">'+
  '<label class="vzmot">Légende<input id="vzMot" maxlength="120" value="'+esc(p.mot)+'"></label>'+
  '<div class="vzsk"><button type="button" class="btn sm" data-v="non">Annuler</button><button type="button" class="btn sm skm" data-v="ok">Utiliser cette photo</button></div></div>'}
/* une photo du bateau vient de changer : la liste suit. Pendant un aperçu, rien n'est redessiné (légende en cours).
   Sinon le bouton où était le clavier est retrouvé après le dessin (#361). */
function vzRafraichit(){if(!VZ||!VZ.de||!VZ.de.closest("#boatGal"))return;
  VZ.l=[...$("boatGal").querySelectorAll("img")].map(vzItem);if(VZ.pre)return;
  const a=document.activeElement,k=$("vzV").contains(a)&&a.dataset.v;vzView();if(k)vzFocus(k)}
/* Le pincement agrandit toute la page : sans cela elle resterait agrandie après la fermeture. */
function zoomRaz(){const m=document.querySelector('meta[name="viewport"]');if(!m||!window.visualViewport||visualViewport.scale<=1.01)return;
  const avant=m.content;m.content=avant+", maximum-scale=1";setTimeout(()=>{m.content=avant},300)}
/* croix, Échap et « retour » passent ici : pendant l'aperçu, la photo choisie et sa légende seraient perdues (#361) */
function vzClose(){if(VZ&&VZ.pre&&!confirm(QUIT_MSG))return;
  const de=VZ&&VZ.de;VZ=null;vzView();zoomRaz();if(de&&de.isConnected)de.focus({preventScroll:true})}
function vzClick(e){const b=e.target.closest("[data-v]");if(!b)return;const a=b.dataset.v,x=VZ.l[VZ.i];if(a==="x"){vzClose();return}
  if(a==="ch"){boatChoisir(x.slot);return}
  if(a==="or"){if(confirm("Remettre la photo d'origine pour tout l'équipage ?"))boatEcrire(x.slot,"","");return}
  /* la fenêtre est redessinée : le clavier revient sur un de ses boutons (#383) */
  if(a==="non"){VZ.pre=null;vzView();vzFocus("ch");return}
  if(a==="ok"){const p=VZ.pre,mot=$("vzMot").value;VZ.pre=null;if(!boatEcrire(p.slot,p.img,mot))VZ.pre={...p,mot};vzView();vzFocus(VZ.pre?"ok":"ch");return}
  vzVa(+a);vzFocus(a)}
document.querySelectorAll("#boatGal img").forEach(i=>{i.dataset.zoom="";i.tabIndex=0;i.setAttribute("role","button")});
/* une photo en hauteur garde ses proportions dans la bande (#302). La classe est déjà posée sur celles
   livrées avec l'appli (pas de saut au chargement) ; elle suit la photo mise par le skipper. */
function vzSens(im){if(im.naturalWidth)im.closest("figure").classList.toggle("haut",im.naturalHeight>im.naturalWidth)}
$("boatGal").addEventListener("load",e=>vzSens(e.target),true);
document.querySelectorAll("#boatGal img").forEach(vzSens);
document.addEventListener("click",e=>{const i=e.target.closest&&e.target.closest("img[data-zoom]");if(i)vzOpen(i)});
document.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches&&e.target.matches("img[data-zoom]")){e.preventDefault();vzOpen(e.target)}});
