//~ Qui a accès à un voyage passé, ses statuts (#483) et son album Google Photos chiffré (#512).
//~ Sommaire : liste « Qui a accès » · chargement de l'écran d'un voyage · album : montrer, poser, ôter.
/* La liste lue par les personnes désignées (equipage/acces) ne porte que des prénoms et des statuts : les adresses
   restent dans acces/, que seul le propriétaire relit. Elle est réécrite par son appli à chaque changement d'accès.
   VYE.plus : {v, statut, qui: [{n,s}] | null, album: "adresse" | "" | null (illisible), form, msg, occupe}. */

/* ---------- « Qui a accès » ---------- */
const VY_STATUT={skipper:["🧭","Skipper"],equipier:["⛵","Équipier"],invite:["👀","Invité"]};
/* dernière liste lue et mon statut, en mémoire : rien ne reste sur le téléphone, sauf le statut avec une copie gardée */
const VY_QUI={},VY_ST={};
/* réécrit la liste d'un voyage à moi d'après les accès lus ; rien si elle dit déjà la même chose */
async function vyQuiEcrit(v,L){const B=vyBase();if(!B||!navigator.onLine)return;
  const l=voyQui(L,v),avant=voyQuiNet((await voyAppel(B.dossier(v,"equipage"))).find(d=>d.id==="acces"));
  if(JSON.stringify(avant)!==JSON.stringify(l))await voyAppel(B.lot(v,[["equipage","acces",{l}]]))}
function vyQuiHtml(){const v=VYE.v,P=VYE.plus;if(!v||!P)return"";const L=P.qui;
  const ligne=(x)=>'<li><span>'+VY_STATUT[x.s][0]+' '+esc(x.n||"Une personne")+'</span><em>'+VY_STATUT[x.s][1]+'</em></li>';
  return'<h1>Qui a accès</h1><h2>'+esc(v.fiche.titre)+'</h2>'+(L===null?'<p class="hint2" role="status">'+(!navigator.onLine?"La liste demande du réseau.":P.lue?"La liste n'est pas encore disponible. Elle apparaît dès que le skipper ouvre ce voyage.":"Je lis la liste…")+'</p>':
    '<ul class="vyacc">'+ligne({s:"skipper",n:"Le skipper"})+L.map(ligne).join("")+'</ul>'+(navigator.onLine?"":'<p class="hint2">Dernière liste lue. Les changements demandent du réseau.</p>'))+
    '<p class="hint2">⛵ Équipier : lit, ajoute ses photos et ses notes. 👀 Invité : lit seulement, et peut faire retirer une photo où cette personne figure. Les adresses ne sont montrées à personne.</p>'}

/* ---------- chargement ---------- appelé après chaque dessin du voyage : une seule lecture par voyage ouvert */
function vyPlusVoir(){const v=VYE.v;if(!v||VYE.plus&&VYE.plus.v===v.id&&!(VYE.plus.album===null&&!VYE.plus.tente&&navigator.onLine))return;
  const P=VYE.plus={v:v.id,statut:VY_ST[v.id]||v.statut||"",qui:VY_QUI[v.id]||null,album:null,tente:false,form:false,msg:"",occupe:false};
  vyPlusLit(P,v)}
async function vyPlusLit(P,v){const B=vyBase();if(!B||!navigator.onLine)return;P.tente=true;
  const essaie=async f=>{try{await f()}catch(_){/* refus ou panne : l'écran dit ce qu'il n'a pas pu lire */}};
  await essaie(async()=>{if(!v.mien){P.statut=v.statut=VY_ST[v.id]=await voyAppel(B.monStatut(v.id));await vyGNote(v.id,P.statut)}});
  await essaie(async()=>{const d=(await voyAppel(B.dossier(v.id,"equipage"))).find(x=>x.id==="acces"),T=v.mien?await voyAppel(B.tousAcces()):null,l=T?voyQui(T,v.id):voyQuiNet(d,true);
    /* le propriétaire remet la liste à jour en ouvrant son voyage : les accès d'avant la 3.2 y entrent */
    P.qui=l;if(l)VY_QUI[v.id]=l;
    if(T&&v.fiche.etat==="complet"&&!v.copie&&(d||l.length))await vyQuiEcrit(v.id,T)});
  P.lue=true;
  await essaie(async()=>{const c=(await voyAppel(B.dossier(v.id,"equipage"))).find(x=>x.id==="album");
    if(!c){P.album="";return}
    const k=(await voyAppel(B.dossier(v.id,"cle"))).find(x=>x.id==="album");P.album=await albumOuvre(c,k)});
  if(VYE.plus===P)vyPlusDessine()}
/* redessine l'écran en cours sans bouger la page ; la saisie du lien n'est pas écrasée */
function vyPlusDessine(){const h=(vyHaut()||{}).vue;if(h!=="voyage"&&h!=="qui")return;const y=$("vyP").scrollTop,c=$("vyAlbU"),t=c?c.value:null;
  vyDessine();if(t!==null&&$("vyAlbU"))$("vyAlbU").value=t;$("vyP").scrollTop=y}

/* ---------- album Google Photos (#512) ----------
   En base : le lien chiffré (equipage/album) et sa clé, au hasard, propre au voyage (cle/album), lisibles des
   seules personnes désignées. La clé n'est jamais copiée par la sauvegarde : une copie ne montre pas le lien. */
function vyAlbumHtml(){const v=VYE.v,P=VYE.plus;if(!v||!P||v.copie&&!v.mien&&navigator.onLine)return"";
  const peut=v.mien&&!v.copie&&v.fiche.etat==="complet";let h="";
  if(!navigator.onLine)return P.album||peut||P.album===null?'<p class="hint2 vyalb">📷 Album Google Photos : il demande du réseau.</p>':"";
  if(P.album)h+='<a class="btn s vybc" href="'+esc(P.album)+'" target="_blank" rel="noopener noreferrer">📷 Ouvrir l\'album Google Photos</a>';
  else if(P.album===null&&P.tente)h+='<p class="hint2 vyalb">📷 L\'album ne se lit pas'+(peut?' : recolle son lien.':'.')+'</p>';
  if(!peut)return h;
  if(!P.form)return h+'<button class="btn s vybc" data-vy="alb">'+(P.album?"Changer le lien de l'album":"📷 Ajouter un album Google Photos")+'</button>';
  return h+'<div class="vyalbf"><label for="vyAlbU">Lien de l\'album Google Photos</label><input id="vyAlbU" type="url" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" value="'+esc(P.album||"")+'">'+
    (P.msg?'<p class="alr" role="alert">'+esc(P.msg)+'</p>':"")+'<button class="btn skm sm" data-vy="alb-ok"'+(P.occupe?" disabled":"")+'>Enregistrer</button> '+(P.album?'<button class="btn s sm" data-vy="alb-ote"'+(P.occupe?" disabled":"")+'>Ôter le lien</button> ':"")+'<button class="btn s sm" data-vy="alb-non">Annuler</button>'+
    '<p class="hint2">Le lien est chiffré en base, avec une clé propre à ce voyage. Les droits de l\'album restent ceux que tu as réglés dans Google Photos.</p></div>'}
async function vyAlbumEcrit(url){const v=VYE.v,P=VYE.plus,B=vyBase();if(!v||!P||!v.mien||P.occupe)return;
  if(url&&!albumOk(url)){P.msg="Colle un lien Google Photos (photos.app.goo.gl ou photos.google.com).";vyPlusDessine();return}
  if(!navigator.onLine||!B){P.msg="Il faut du réseau pour enregistrer.";vyPlusDessine();return}
  P.occupe=true;P.msg="";vyPlusDessine();
  try{if(url){const x=await albumFerme(url);await voyAppel(B.lot(v.id,[["cle","album",x.cle],["equipage","album",x.lien]]))}
      else await voyAppel(B.lot(v.id,[["equipage","album",null],["cle","album",null]]));
    P.album=url;P.form=false}
  catch(_){P.msg="Ça n'a pas marché. Réessaie."}
  P.occupe=false;vyPlusDessine()}
/* les boutons de ce fichier ; rend vrai si l'action est à lui */
function vyClicQui(a){const P=VYE.plus;
  if(a==="qui"){if(VYE.v&&vyHaut().vue!=="qui")vyVa({vue:"qui"});return true}
  if(!P||a.indexOf("alb")!==0)return false;
  if(a==="alb"){P.form=true;P.msg="";vyPlusDessine()}
  else if(a==="alb-non"){P.form=false;vyPlusDessine()}
  else if(a==="alb-ok")vyAlbumEcrit($("vyAlbU").value.trim());
  else if(a==="alb-ote"&&confirm("Ôter le lien de l'album de ce voyage ?"))vyAlbumEcrit("");
  return true}
addEventListener("online",()=>{if(VYE.plus&&VYE.v)vyPlusVoir()});
