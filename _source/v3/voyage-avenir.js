//~ Importer un voyage à venir (#572) : d'un fichier « .voyage » déjà filtré au contenu d'un second voyage.
//~ Sommaire : règles pures (testées par unit.js) · aperçu · création (le même chemin que « Préparer un nouveau voyage »).
/* Que des déclarations « function » et « const » utilisées plus tard. Le fichier est une entrée non fiable : il est passé
   par voyFiltrer, puis le contenu fabriqué ici repasse par le filtre du voyage à venir (cvNeuf) avant toute écriture. */

/* ---------- règles pures ---------- */
/* un texte accepté par le filtre du contenu : ni commande, ni « [[ », au plus « max » (sans couper un émoji en deux) */
function vavTexte(t,max){
  // eslint-disable-next-line no-control-regex
  let s=String(t==null?"":t).replace(/[\u0000-\u0008\u000b-\u001f\u202a-\u202e\u2066-\u2069]/g," ").replace(/\[\[|\]\]/g,"").trim();
  if(s.length>max){s=s.slice(0,max);if(/[\ud800-\udbff]$/.test(s))s=s.slice(0,-1);s=s.trim()}return s}
/* un long texte en plusieurs lignes d'horaire : rien n'est perdu */
function vavLignes(t,max){let s=vavTexte(t,1e5);const L=[];while(s.length>max){let n=s.lastIndexOf(" ",max);if(n<max/2)n=max;if(/[\ud800-\udbff]$/.test(s.slice(0,n)))n--;L.push(s.slice(0,n).trim());s=s.slice(n).trim()}if(s)L.push(s);return L}
/* la date du jour sur place */
function vavJour(fuseau,t){return new Intl.DateTimeFormat("en-CA",{timeZone:fuseau,year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(t))}
/* l'heure sur place proposée : d'après le premier port ou mouillage */
function vavFuseauDe(v){for(const d of Object.keys(v.jours).sort())for(const e of v.jours[d].etapes||[]){const l=e.lieu&&v.lieux[e.lieu];if(l&&l.type!=="ville"&&l.type!=="site")return neFuseau(l.a,l.o)}
  const l=Object.values(v.lieux)[0];return l?neFuseau(l.a,l.o):"Europe/Paris"}
/* « à venir » : le voyage finit aujourd'hui ou plus tard */
function vavAVenir(v,t){return v.voyage.fin>=vavJour(vavFuseauDe(v),t)}
/* v : fichier filtré ; o : {voy, fuseau}. Rend {f, c, infos} (résumé, contenu, ce qui entre et ce qui reste) ou {dit}. */
function vavPrepare(v,o){
  const non=dit=>({dit}),V=v.voyage,dates=voyDates(V.debut,V.fin),n=dates.length;
  if(n<2)return non("Un voyage à venir dure au moins deux jours.");
  if(n>40)return non("Ce voyage dure "+n+" jours : un voyage à venir en a 40 au plus.");
  const fuseau=o.fuseau||vavFuseauDe(v),id=i=>"j"+String(i+1).padStart(2,"0"),
    /* comment on a dormi ou relâché dans chaque lieu : décide s'il est une escale, et laquelle */
    faits={},premier={};
  dates.forEach((d,i)=>{for(const e of(v.jours[d]||{}).etapes||[])if(e.lieu){(faits[e.lieu]=faits[e.lieu]||{})[e.type||""]=1;if(premier[e.lieu]===undefined)premier[e.lieu]=i}});
  const utiles=Object.keys(premier),estEscale=k=>{const t=v.lieux[k].type,f=faits[k];return t==="port"||t==="mouillage"||!t&&!!(f.nuit||f.bain||f.port||f.depart)},
    escales=utiles.filter(estEscale),visites=utiles.filter(k=>!estEscale(k));
  if(!escales.length)return non("Aucun port ni mouillage avec une position : il n'y aurait rien à mettre sur la carte.");
  if(escales.length>80||visites.length>80)return non("Trop de lieux : 80 escales et 80 visites au plus.");
  /* le port de départ : la première escale rencontrée */
  const base=escales.slice().sort((a,b)=>premier[a]-premier[b])[0];
  const nom=k=>vavTexte(v.lieux[k].nom,120)||"Lieu "+(utiles.indexOf(k)+1),court=k=>vavTexte(nom(k).split(",")[0],24)||nom(k).slice(0,24);
  const heures=d=>((v.jours[d]||{}).etapes||[]).map(e=>e.h).filter(Boolean),h1=heures(dates[0])[0]||"12:00",h2=heures(dates[n-1]).pop()||"18:00";
  const lb=v.lieux[base];
  const f=coResume({voy:o.voy,nom:vavTexte(V.titre,80),jours:dates.map((le,i)=>({id:id(i),le})),base:{id:base,la:lb.a,lo:lb.o,nom:nom(base),court:court(base)},
    depart:dates[0]+"T"+h1,retour:dates[n-1]+"T"+h2,fuseau,decalage:neEcart(fuseau,dates[0])});
  if(!f)return non("Ce fichier ne donne pas un voyage que l'appli sait créer (nom, dates ou port).");
  const c=cvDepart(f),type=k=>k===base?"base":v.lieux[k].type==="port"?"port":faits[k].nuit?"nuit":v.lieux[k].type!=="mouillage"&&faits[k].port?"port":"bain";
  const fiche=(k,x)=>Object.assign({id:k,la:v.lieux[k].a,lo:v.lieux[k].o,short:court(k),name:nom(k),day:id(premier[k]),when:"",pitch:k===base?"Le port de départ.":"",desc:"",ph:"fond"},x);
  c.stops=escales.map(k=>fiche(k,{type:type(k)}));
  const proche=k=>{const a=v.lieux[k],d=e=>Math.pow(v.lieux[e].a-a.a,2)+Math.pow((v.lieux[e].o-a.o)*Math.cos(a.a*Math.PI/180),2);return escales.reduce((m,e)=>d(e)<d(m)?e:m,escales[0])};
  c.pois=visites.map(k=>fiche(k,{type:"visite",near:proche(k)}));
  const notes=[];let trop="",veille=base;
  c.jours=c.jours.map((dj,i)=>{const j=v.jours[dates[i]]||{},stops=[],seq=[],H=[];
    for(const t of vavLignes(j.note,300))H.push({h:"",x:t});
    for(const e of j.etapes||[]){
      if(e.lieu&&seq[seq.length-1]!==e.lieu){seq.push(e.lieu);if(estEscale(e.lieu)&&stops[stops.length-1]!==e.lieu)stops.push(e.lieu)}
      const quoi=[e.nom||(e.lieu?nom(e.lieu):""),e.note].filter(Boolean).join(" · ");
      vavLignes(quoi,300).forEach((x,q)=>{if(e.h||e.note||!e.lieu||q)H.push({h:q?"":e.h||"",x})})}
    if(j.note)notes.push(vavTexte(j.note,600));(j.etapes||[]).forEach(e=>{if(e.note)notes.push(vavTexte(e.note,600))});
    if(stops.length>12)trop="Plus de 12 escales le "+dates[i]+" : l'appli n'en prend pas autant.";
    if(seq.length>20)trop="Plus de 20 lieux le "+dates[i]+" : l'appli n'en prend pas autant.";
    /* le lieu d'où l'on part (la nuit d'avant) n'est pas une escale du jour : sinon on croirait y dormir encore */
    if(i)while(stops.length>1&&stops[0]===veille){if(seq[0]===stops[0])seq.shift();stops.shift()}
    if(H.length>40)trop="Trop d'étapes et de notes le "+dates[i]+".";
    const fin=stops.length?stops:!i||i===n-1?[base]:[],nuits=fin.filter(k=>["nuit","base"].includes(type(k))),bout=fin[fin.length-1];
    /* la même règle que resegment (socle.js) : sinon le lendemain dirait « horaires à revoir » */
    veille=nuits.length?nuits[nuits.length-1]:bout||veille;if(veille===base&&bout&&bout!==base)veille=bout;
    return Object.assign({},dj,{t:vavTexte(j.titre,120)||(!i?"Départ":i===n-1?"Retour":"Journée à écrire"),stops:fin,
      /* le dernier jour n'a pas de nuit : « Dernier matin » */
      night:i===n-1?null:veille,
      horaires:H.length?H:dj.horaires},seq.some(k=>!estEscale(k))?{seq}:{})});
  if(trop)return non(trop);
  const r=cvNeuf(c,cvCtxLibre({voy:o.voy,c}),1,"apercu1");
  if(!r.doc)return non("Ce fichier ne peut pas devenir un voyage à venir ("+(r.dit||r.erreur||"contenu refusé")+").");
  const inutiles=Object.keys(v.lieux).length-utiles.length,nb=t=>c.stops.filter(s=>s.type===t).length;
  return{f,c,infos:{jours:n,nuits:nb("nuit"),ports:nb("port")+1,bains:nb("bain"),visites:visites.length,inutiles,
    devines:utiles.filter(k=>!v.lieux[k].type).length,photos:Object.keys(v.photos||{}).length,notes}}}

/* ---------- aperçu ---------- */
/* le même nom et le même premier jour déjà dans « Mes voyages » de ce téléphone */
const vavDeja=f=>coListe().some(x=>x.f&&x.f.nom===f.nom&&x.f.jours[0].le===f.jours[0].le);
function vavHtml(I){const v=I.p.v,fus=I.fuseau||vavFuseauDe(v),r=vavPrepare(v,{voy:"apercu",fuseau:fus}),
    autre='<label class="btn s vylab">Autre fichier<input type="file" id="vyFichier" class="vyfile" aria-label="Choisir le fichier du voyage"></label>',
    tete='<h1>Voyage à venir</h1><h2>'+esc(v.voyage.titre)+'</h2><p class="vyres">'+esc(voyPeriode(v.voyage.debut,v.voyage.fin))+"</p>";
  if(r.dit)return tete+'<p class="alr" role="alert">'+esc(r.dit)+" Rien n'est créé.</p>"+autre;
  const i=r.infos,pl=(n,mot,m2)=>n?"<li><b>"+n+"</b> "+(n>1?m2||mot+"s":mot)+"</li>":"",le=new Intl.DateTimeFormat("fr-FR",{timeZone:"UTC",weekday:"long",day:"numeric",month:"long"}).format(new Date(r.f.jours[0].le+"T12:00:00Z")),
    bloque=!nePeut()?CO?"Reviens d'abord à l'Ionienne pour créer un autre voyage.":"Seul le skipper de l'Ionienne peut créer un voyage.":neBrouillon()?"Une création est déjà en cours : reprends-la ou abandonne-la d'abord, sur la liste « À venir ».":"";
  return tete+'<p class="vytxt"><b>Départ</b> : '+esc(le)+" à "+esc(r.f.depart.slice(11))+", "+esc(r.f.base.nom)+". <b>Retour</b> à "+esc(r.f.retour.slice(11))+".</p>"+
    '<div class="frm"><label>Heure sur place<select id="vavFuseau">'+CNZ.map(z=>'<option value="'+z[0]+'"'+(z[0]===fus?" selected":"")+">"+esc(z[1])+"</option>").join("")+"</select></label></div>"+
    '<h3>Ce qui entre</h3><ul class="vybil">'+pl(i.jours,"jour")+pl(i.ports,"port")+pl(i.nuits,"mouillage de nuit","mouillages de nuit")+pl(i.bains,"baignade")+pl(i.visites,"visite")+"</ul>"+
    '<p class="hint2">Les routes en mer sont recalculées entre les escales. Le dernier jour n\'en trace pas. Loin du port de départ, un trajet reste « non calculé ».'+(i.devines?" "+i.devines+" lieu(x) sans genre : escale ou visite d'après leurs étapes.":"")+"</p>"+
    '<h3>Ce qui n\'entre pas</h3><p class="hint2">'+[i.photos?i.photos+" photos":"","météo du fichier","vols","tracés et milles du fichier",i.inutiles?i.inutiles+" lieu(x) sans étape":""].filter(Boolean).join(", ")+".</p>"+
    (i.notes.length?'<p class="alr">Les titres, noms et notes du fichier seront lus par ton équipage, et par les visiteurs si tu partages un lien.</p><details class="vysup"><summary>Lire les notes ('+i.notes.length+")</summary><ul>"+i.notes.map(t=>"<li>"+esc(t)+"</li>").join("")+"</ul></details>":"")+
    (vavDeja(r.f)?'<p class="alr" role="alert">« '+esc(r.f.nom)+" » est déjà dans tes voyages à ces dates : créer en fera un second.</p>":"")+
    (bloque?'<p class="alr" role="alert">'+esc(bloque)+"</p>":navigator.onLine?"":'<p class="alr" role="alert">Pas de réseau : la création attendra d\'en avoir.</p>')+
    (I.msg?'<p class="alr" role="alert">'+esc(I.msg)+"</p>":"")+
    '<button class="btn skm" data-vy="ne-imp"'+(bloque?" disabled":"")+">Créer le voyage</button> "+autre}

/* ---------- création ---------- tout est revérifié au moment du toucher, puis le brouillon garde le contenu converti */
function vavCree(){const I=VYE.imp;if(!I||I.etat!=="apercu"||NE.occ||!nePeut()||neBrouillon())return;
  const dit=m=>{I.msg=m;vyDessine()},r=vavPrepare(I.p.v,{voy:"v"+rid(12),fuseau:I.fuseau});
  if(r.dit)return dit(r.dit);
  if(!navigator.onLine)return dit("Il faut du réseau pour créer un voyage.");
  if(vavDeja(r.f)&&!confirm("« "+r.f.nom+" » existe déjà à ces dates. En créer un second ?"))return;
  const b={k:rid(24),s:rid(24),f:r.f,rev:rid(10),c:r.c};COL.pose("ion27:voyimp",JSON.stringify(b));
  if(cvJ(neBrouillon())!==cvJ(b)){COL.pose("ion27:voyimp",null);return dit("Ce téléphone ne garde rien (navigation privée, ou mémoire pleine) : crée le voyage depuis un autre.")}
  NE.msg="";VYE.imp=null;history.back();neEnvoi()}
