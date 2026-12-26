//~ Visionneuse : une photo en grand (#110).
/* Photos du bateau (Infos), plan compris, et grande photo d'une fiche ou d'une idée (data-zoom).
   Même habillage que le carnet, mais sa propre liste : le carnet retrouve sa page par identifiant.
   Les vignettes gardent leur geste habituel, et le lien d'un crédit reste un lien. */
var VZ=null; /* {l:[{src,alt,mot,cred}], i, de:image touchée} ; var : lu par fermer.js */
const vzLegende=f=>{const c=f&&f.querySelector("figcaption");return c?c.textContent.replace(/ ↗/g,""):""};
/* au bateau, la légende décrit la photo et le crédit est commun ; dans une fiche, la légende est le crédit */
function vzItem(im){const f=im.closest("figure"),g=im.closest("#boatGal");
  return g?{src:im.src,alt:im.alt,mot:vzLegende(f),cred:g.dataset.cred||""}:{src:im.src,alt:im.alt,mot:"",cred:vzLegende(f)}}
function vzOpen(im){usage("photo");const g=im.closest("#boatGal"),l=g?[...g.querySelectorAll("img")]:[im];
  VZ={l:l.map(vzItem),i:l.indexOf(im),de:im};vzView();$("vzV").querySelector('[data-v="x"]').focus({preventScroll:true})}
function vzView(){let v=$("vzV");if(!VZ){if(v)v.remove();return}
  if(!v){v=document.createElement("div");v.id="vzV";v.setAttribute("role","dialog");v.setAttribute("aria-modal","true");v.setAttribute("aria-label","Photo en grand");document.body.appendChild(v);v.onclick=vzClick}
  const x=VZ.l[VZ.i],n=VZ.l.length;
  v.innerHTML='<button class="cnx" data-v="x" aria-label="Fermer la photo">✕</button><div class="cnpg"><img src="'+esc(x.src)+'" alt="'+esc(x.alt)+'"><p class="vzof" hidden>Photo pas encore chargée : rouvre-la avec du réseau.</p>'+(x.mot?'<p>'+esc(x.mot)+'</p>':'')+(x.cred?'<small>'+esc(x.cred)+'</small>':'')+'</div>'+
    (n>1?'<div class="cnnav"><button data-v="-1"'+(VZ.i?"":" disabled")+' aria-label="Photo précédente">‹</button><span>'+(VZ.i+1)+' / '+n+'</span><button data-v="1"'+(VZ.i<n-1?"":" disabled")+' aria-label="Photo suivante">›</button></div>':'');
  v.querySelector("img").onerror=function(){this.hidden=true;v.querySelector(".vzof").hidden=false}}
/* Le pincement agrandit toute la page : sans cela elle resterait agrandie après la fermeture. */
function zoomRaz(){const m=document.querySelector('meta[name="viewport"]');if(!m||!window.visualViewport||visualViewport.scale<=1.01)return;
  const avant=m.content;m.content=avant+", maximum-scale=1";setTimeout(()=>{m.content=avant},300)}
function vzClose(){const de=VZ&&VZ.de;VZ=null;vzView();zoomRaz();if(de&&de.isConnected)de.focus({preventScroll:true})}
function vzClick(e){const b=e.target.closest("[data-v]");if(!b)return;if(b.dataset.v==="x"){vzClose();return}
  VZ.i=Math.max(0,Math.min(VZ.l.length-1,VZ.i+ +b.dataset.v));vzView();
  const f=$("vzV").querySelector('[data-v="'+b.dataset.v+'"]:not([disabled])')||$("vzV").querySelector('[data-v="x"]');f.focus({preventScroll:true})}
document.querySelectorAll("#boatGal img").forEach(i=>{i.dataset.zoom="";i.tabIndex=0;i.setAttribute("role","button")});
document.addEventListener("click",e=>{const i=e.target.closest&&e.target.closest("img[data-zoom]");if(i)vzOpen(i)});
document.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches&&e.target.matches("img[data-zoom]")){e.preventDefault();vzOpen(e.target)}});
