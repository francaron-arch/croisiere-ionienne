//~ Passer la croisière en historique (3.0, ticket 407) : règles pures. Testées par unit.js (U407x).
//~ Sommaire : textes d'un voyage passé (filtre, par jour) · croisière → voyage au format 1 · comparer la copie · qui perd l'accès · ajout en attente · refus après une fermeture · lecture seule.
/* Ni écran, ni base, ni téléphone. Que des déclarations « function » (voir voyage-format.js). */

/* ---------- textes ----------
   Ce que l'équipage a écrit et qui n'est ni une photo ni une étape : dossier « textes » du voyage passé, écrit par le
   skipper seul (les règles réservent « ajouts » aux personnes désignées, chacune pour soi). Lisible des désignés. */
function voyTexteGenres(){return["souvenir","note","bord","equipage"]}
function cleanVTextes(L,fiche){const dates=voyDates(fiche.debut,fiche.fin),out=[];
  for(const d of(Array.isArray(L)?L:[]).slice(0,2000)){if(!d||!voyIdOk(d.id)||voyTexteGenres().indexOf(d.genre)<0||(d.jour!==undefined&&dates.indexOf(d.jour)<0))continue;
    const t={id:d.id,genre:d.genre,texte:voyTexte(d.texte,1200),ordre:voyEntier(d.ordre,0,9999)?d.ordre:9999};if(!t.texte)continue;
    if(d.jour)t.jour=d.jour;const n=voyTexte(d.nom,80);if(n)t.nom=n;if(voyIdOk(d.lieu))t.lieu=d.lieu;out.push(t)}
  return out.sort((a,b)=>a.ordre-b.ordre||(a.id<b.id?-1:1))}
/* les textes d'un jour : les siens, et les notes des endroits où l'on est passé ce jour-là. */
function voyTextesDuJour(T,d,jour){const L=(jour&&jour.etapes||[]).map(e=>e.lieu).filter(Boolean);return(T||[]).filter(t=>t.jour?t.jour===d:!!t.lieu&&L.indexOf(t.lieu)>=0)}
/* ceux qu'aucun jour ne montre : l'équipage, et la note d'un endroit où l'on n'est pas passé */
function voyTextesSansJour(T,jours){return(T||[]).filter(t=>!t.jour&&!voyCles(jours).some(d=>voyTextesDuJour([t],d,jours[d]).length))}

/* ---------- croisière → voyage ----------
   C : {cle, titre, bateau, jours: [{id, le, t, seq, night, segs: [{vers, mn, pts: [[la, lo]]}]}], endroits: {id: {type, la, lo, nom}},
        carnet, propositions, meteo, bord, points: [{day, la, lo}], notes, equipage: [{id, name}]}, déjà filtrés par core.js.
   Rend {o: le voyage au format 1, textes: {id: doc}, ouvertes: {id: 1}, images: {id: image}, de: {id: [dossier, id d'origine]}, motsSeuls: propositions sans photo}. */
/* un identifiant de la croisière (majuscules, longueur) → un nom de document ; deux identifiants ne se confondent jamais */
function hiNoms(pre){const pris={},de={};return id=>{const k="i:"+id;if(de[k])return de[k];
  const b=(pre+String(id).toLowerCase().replace(/[^a-z0-9-]+/g,"-")).slice(0,36);let s=b,n=1;while(pris[s])s=b+"-"+(++n);pris[s]=1;return de[k]=s}}
function hiVent(dir){const D=voyEnums().vent;return voyNombre(dir,0,360)?D[Math.round(dir/22.5)%16]:undefined}
/* les mots du ciel : ceux que voyCielIco sait dessiner */
function hiCiel(c){return c<=1?"soleil":c===2?"voilé":c===3?"couvert":c<=48?"brouillard":c<=67?"pluie":c<=77?"neige":c<=82?"averses":"orage"}
function hiMeteo(w){if(!w)return undefined;const v=voyNombre(w.kmax,0,150)?w.kmax:w.kn,m={ciel:hiCiel(w.code),tmax:w.t,vent:v,niveau:v<10?1:v<16?2:v<22?3:4};
  if(hiVent(w.dir))m.ventDe=hiVent(w.dir);if(voyNombre(w.gust,0,200))m.rafales=w.gust;if(voyNombre(w.wave,0,20))m.houle=w.wave;if(voyNombre(w.sea,-2,40))m.eau=w.sea;return m}
/* une route : au plus « n » points, répartis, sans le départ ni l'arrivée (la carte les a déjà) */
function hiPoints(P,n){const L=(P||[]).slice(1,-1);if(L.length<=n)return L.map(p=>({a:p[0],o:p[1]}));
  return Array.from({length:n},(_,i)=>L[Math.round(i*(L.length-1)/(n-1))]).map(p=>({a:p[0],o:p[1]}))}
function hiBordTexte(b){const P=[];if(b.dep||b.arr)P.push([b.dep&&"départ "+b.dep,b.arr&&"arrivée "+b.arr].filter(Boolean).join(", "));
  if(b.moteur!==undefined)P.push("moteur "+String(b.moteur).replace(".",",")+" h");if(b.baro)P.push("baromètre "+b.baro+" hPa");
  if(b.voiles)P.push("voiles : "+b.voiles);if(b.quart)P.push("quart : "+b.quart);if(b.eau)P.push("eau : "+b.eau);if(b.gasoil)P.push("gasoil : "+b.gasoil);
  const h=P.join(" · ");return[h&&h[0].toUpperCase()+h.slice(1)].concat((b.ev||[]).map(e=>(e.h?e.h+" ":"")+e.x)).filter(Boolean).join("\n")}
/* l'endroit le plus proche d'une position, à moins de 2 milles (comme cnPres) */
function hiPres(p,E,ids){let r="",d=2;for(const i of ids){const o=E[i],x=o&&voyVol({a:p.la,o:p.lo},{a:o.la,o:o.lo});if(o&&x<d){d=x;r=i}}return r}
function hiConvertit(C){const E=C.endroits,lieu=hiNoms("l-"),photoP=hiNoms("p-"),photoQ=hiNoms("q-"),texte=hiNoms("t-"),jours={},lieux={},photos={},textes={},ouvertes={},images={},de={},suppose=[],
    le={},etapeDe={},nomDe=id=>{const m=C.equipage.find(x=>x.id===id);return m&&m.name||(id==="skipper"?"Skipper":"")},navs=voyCles(E).filter(i=>["nuit","port","bain","base"].indexOf(E[i].type)>=0);
  const pose=i=>{const o=E[i],id=lieu(i);if(!lieux[id])lieux[id]={nom:voyTexte(o.nom,80),a:o.la,o:o.lo,type:o.type==="nuit"||o.type==="bain"?"mouillage":o.type==="port"||o.type==="base"?"port":"site",preuve:"saisi"};return id};
  let nTxt=0;const ecrit=(id,d)=>{const x=voyTexte(d.texte,1200);if(x)textes[texte(id)]=Object.assign({ordre:Math.min(9999,nTxt++)},d,{texte:x})};
  C.jours.forEach((j,n)=>{le[j.id]=j.le;const P=C.points.filter(p=>p.day===j.id).concat(C.carnet.filter(x=>x.day===j.id&&x.pos).map(x=>x.pos)),
      vus={};for(const p of P){const i=hiPres(p,E,navs);if(i)vus[i]=1}
    /* le programme du jour, puis les escales où l'on est passé sans qu'elles y soient */
    const terre=(j.seq||[]).filter(i=>E[i]&&navs.indexOf(i)<0),suite=(j.seq||[]).filter(i=>navs.indexOf(i)>=0),tout=suite.concat(voyCles(vus).filter(i=>suite.indexOf(i)<0)).slice(0,voyMax().etapes);etapeDe[j.id]={};
    const etapes=tout.map((i,k)=>{const o=E[i],e={id:j.id+"-"+(k+1),lieu:pose(i),nom:voyTexte(o.nom,80),type:i===j.night?"nuit":o.type==="bain"?"bain":o.type==="port"||o.type==="base"?"port":"passage",preuve:vus[i]?"position":"saisi"},
        s=(j.segs||[]).find(x=>x.vers===i);etapeDe[j.id][i]=etapeDe[j.id][i]||e.id;
      if(s){e.trajet={moyen:"voilier",mnEstime:Math.round(s.mn*10)/10,mnSource:"estime",source:"estime"};const pts=hiPoints(s.pts,voyMax().points);if(pts.length)e.trajet.points=pts}
      return e});
    const d={ordre:n+1};if(j.t)d.titre=j.t;if((j.segs||[]).length)d.moyen="voilier";
    /* les sorties à terre ne sont pas des étapes du bateau : la carte y ferait passer sa route */
    if(terre.length)d.note="Au programme à terre : "+terre.map(i=>E[i].nom).join(", ")+".";const m=hiMeteo(C.meteo[j.id]);if(m)d.meteo=m;if(etapes.length)d.etapes=etapes;jours[j.le]=d;
    if(etapes.length)suppose.push({ou:"jours/"+j.le,quoi:"Étapes et milles du programme : corrige ce qui s'est passé autrement."});
    const b=C.bord[j.id];if(b)ecrit("bord-"+j.id,{genre:"bord",jour:j.le,texte:hiBordTexte(b)})});
  /* le mot d'une photo reste sa légende, jamais un texte à part : photo fermée ou retirée, son mot part avec elle */
  /* souvenirs : publiés, photos ouvertes ; proposés sans avoir été publiés, photos pour le skipper seul. Deux familles de
     noms : une proposition publiée depuis entre comme une photo neuve, donc ouverte. */
  let ordre=0,motsSeuls=0;const range=(x,publie)=>{const jour=le[x.day];if(!jour)return;const qui=nomDe(x.by),mot=voyTexte(x.text,400);
    if(!x.img){if(publie)ecrit(x.id,Object.assign({genre:"souvenir",jour,texte:mot},qui?{nom:qui}:{}));else motsSeuls++;return}
    const id=(publie?photoP:photoQ)(x.id),p={jour,ordre:Math.min(9999,ordre++),vis:publie?"voyage":"moi",legende:[mot,qui].filter(Boolean).join(" — ")},i=x.pos&&hiPres(x.pos,E,navs);
    if(!publie)p.pourquoiMoi="proposée, jamais publiée";if(i&&etapeDe[x.day][i])p.etape=etapeDe[x.day][i];
    photos[id]=p;images[id]=x.img;de[id]=[publie?"carnet":"carnetp",x.id];if(publie)ouvertes[id]=1};
  C.carnet.forEach(x=>range(x,true));C.propositions.forEach(x=>range(x,false));
  for(const n of C.notes)ecrit("note-"+n.id,Object.assign({genre:"note",texte:n.t},E[n.s]?{lieu:pose(n.s)}:{},nomDe(n.by)?{nom:nomDe(n.by)}:{}));
  ecrit("equipage",{genre:"equipage",texte:C.equipage.map(m=>m.name).filter(Boolean).join(", ")});
  const v={cle:C.cle,titre:C.titre,debut:C.jours[0].le,fin:C.jours[C.jours.length-1].le,vedettes:voyCles(ouvertes).filter((x,i,L)=>i===0||i===Math.floor(L.length/2)||i===L.length-1).slice(0,3)};
  if(C.bateau)v.bateau=C.bateau;if(!v.vedettes.length)delete v.vedettes;
  return{o:{format:1,voyage:v,jours,lieux,photos,suppose},textes,ouvertes,images,de,motsSeuls}}
/* d'où vient chaque photo de la copie : {photo: [dossier, id]}. Les noms ne dépendent que des jours et du carnet. */
function hiOrigines(jours,carnet,propositions){return hiConvertit({cle:"x",titre:"x",bateau:"",jours,endroits:{},carnet,propositions,meteo:{},bord:{},points:[],notes:[],equipage:[]}).de}

/* ---------- la copie est-elle bien là ? ----------
   v : ce qu'on voulait écrire (après filtre) ; L : le voyage relu sur le serveur (voyLire). Rend ce qui manque, en clair.
   Une photo retirée dans l'appli, une journée corrigée : voulu, pas un manque. */
function hiManque(v,L,retraits){const M=[],la={};for(const p of L.photos.concat(L.retirees||[]))la["p:"+p.id]=1;const R={};for(const r of retraits||[])R["p:"+r]=1;
  const ph=voyCles(v.photos).filter(i=>!la["p:"+i]&&!R["p:"+i]).length,j=voyCles(v.jours).filter(d=>!L.jours[d]).length,T=(L.textes||[]).map(t=>t.id),t=voyCles(v.textes).filter(i=>T.indexOf(i)<0).length;
  if(ph)M.push(ph+(ph>1?" photos":" photo"));if(j)M.push(j+(j>1?" jours":" jour"));if(t)M.push(t+(t>1?" textes":" texte"));return M}
/* au moins combien d'équipiers perdraient l'accès : le skipper garde le sien, la base ne relie pas un prénom à une adresse */
function hiPerdent(equipiers,designees){return Math.max(0,equipiers-designees)}

/* ---------- ajout en attente ----------
   Ce qu'une écriture de l'équipage contient de lisible, pour le rendre si la base la refuse. null : rien à rendre
   (réglage, badge, compteur). geste : "set", "upd", "del" ; d : la fiche touchée telle que le téléphone la connaît, pour
   dire de quoi il s'agit quand l'écriture ne porte qu'un choix. */
/* les dossiers suivis, et leur nom à l'écran */
function hiQuoi(col){const N={ideas:"Idée",polls:"Vote ou sondage",bring:"À apporter",docs:"Info pratique",envies:"Envie",crew:"Prénom",quiz:"Score au quiz",manoeuvres:"Score des manœuvres",carnetp:"Souvenir",carnet:"Souvenir",notes:"Note",days:"Journée",prog:"Escale",news:"Annonce",boat:"Bateau"};return Object.prototype.hasOwnProperty.call(N,col)?N[col]:""}
function hiAttente(col,geste,v,d){const quoi=hiQuoi(col);if(!quoi)return null;const nom=String(d&&(d.t||d.q||d.text||d.title)||"").trim().slice(0,200),dit=x=>({quoi,texte:nom?x+" : "+nom:x,img:""});if(geste==="del")return dit("Suppression demandée");
  if(geste==="upd"&&v&&typeof v==="object")for(const k of Object.keys(v)){if(col==="bring"&&k==="who")return dit(v.who?"Je m'en occupe":"Je ne m'en occupe plus");
    if(/^votes\./.test(k)){const c=d&&Array.isArray(d.opts)&&d.opts[v[k]];return dit(v[k]===null?"Mon vote retiré":"Mon vote"+(typeof c==="string"?" « "+c.slice(0,120)+" »":""))}
    if(/^(likes|nons)\./.test(k)&&v[k])return dit(k[0]==="l"?"Ça me tente":"Ça ne me tente pas")}
  const L=[];let img="";const va=(x,n)=>{if(typeof x==="string"){if(/^data:image\//.test(x))img=img||x;else if(x.trim()&&L.length<12)L.push(x.trim().slice(0,1200))}else if(x&&typeof x==="object"&&n<3)for(const k of Object.keys(x))if(!/^(by|id|who|day|near|cat|catAvant|at|s|r|ex|likes|votes|spot|ph|maj|type|who|url)$/.test(k))va(x[k],n+1)};
  va(v,0);if(!L.length&&!img&&col!=="polls"&&col!=="envies"&&col!=="ideas")return null;
  return{quoi,texte:L.join(" · ")||(img?"":dit("Un choix, sans texte").texte),img}}

/* ---------- refus arrivé après une fermeture (#423) ----------
   Firebase ne prévient que la page qui a écrit : fermée puis rouverte, l'appli voit l'écriture refusée disparaître sans un
   mot. On retient donc ce que la base devrait montrer (hiVeut), et on le compare à ce qu'elle montre une fois la file
   vidée (hiPerdues). Des empreintes, pas les textes ni les photos : la note contient déjà ce qui est lisible.
   Seuls les champs écrits comptent ; un objet vide ne dit rien, d'autres ont pu le remplir. */
/* avant : la fiche telle que la base la montrait avant d'écrire, sans les filtres de l'appli (null : fiche neuve ; undefined :
   inconnue). Elle sert à ne pas prendre le changement d'un autre pour un refus (#485). */
function hiVeut(geste,v,fusion,avant){if(geste==="del")return{m:"del"};const f={},va=(o,p)=>{for(const k of Object.keys(o||{})){const x=o[k];if(x===undefined)continue;
    if(x&&typeof x==="object"&&!Array.isArray(x))va(x,p+k+".");else f[p+k]=cvEmpreinte(cvJ(x))}};
  va(v,"");const w={m:geste==="set"&&!fusion?"set":"maj",f};if(avant!==undefined){w.a={};for(const p in f)w.a[p]=hiVide0(hiChamp(avant,p));if(avant)w.e=1}return w}
const hiChamp=(d,p)=>p.split(".").reduce((o,k)=>o&&typeof o==="object"?o[k]:undefined,d);
/* absent, « rien » et vide se valent */
const hiVide0=v=>cvEmpreinte(cvJ(v===undefined||v===null||v===""||typeof v==="object"&&!Object.keys(v).length?"":v));
/* ce qu'une écriture de « crew » doit montrer : le prénom seul. La liste des appareils grandit avec les autres (#485). */
function hiSuivi(col,v){return col!=="crew"?v:v&&v.name?{name:v.name}:null}
/* Une note « muet » (un jour changé, un lieu retiré : rien de lisible) compte autant que les autres ; la phrase garde le texte de
   celle d'avant. L : notes {ou: [dossier, id], veut, …}, de la plus vieille à la plus récente ; lus : "dossier/id" → fiche lue sur le serveur,
   null si elle n'existe pas, absente si on n'a pas pu la lire. Rend la dernière note de chaque fiche où il manque quelque chose.
   Un champ ne prouve un refus que s'il vaut encore ce qu'il valait avant (ou une de mes valeurs d'avant la dernière) : autrement,
   un autre l'a changé depuis. Un champ que je n'ai pas changé ne prouve rien. Fiche qui existait et n'est plus là : un autre
   l'a supprimée, on ne dit rien (#485). Note sans « avant » : tout écart est un refus. */
function hiPerdues(L,lus){const D={};
  for(const x of L){const c=x.ou.join("/"),a=D[c],w=x.veut,dite=x.muet&&a?a.x:x;if(w.m==="del"){D[c]={x:dite,la:false,f:{},av:{},e:1};continue}
    const f=w.m==="maj"&&a?a.f:{},av=a?a.av:{};
    for(const p of Object.keys(w.f)){for(const q of Object.keys(f))if(q.startsWith(p+".")||p.startsWith(q+"."))delete f[q];
      /* av[p] : les états que la base a pu garder si ma dernière valeur est refusée ; null : « avant » inconnu */
      if(!(p in av))av[p]=w.a?[w.a[p]]:null;else if(av[p]&&p in f)av[p].push(f[p]);
      f[p]=w.f[p]}
    D[c]={x:dite,la:true,f,av,e:a?a.e:w.e}}
  return Object.keys(D).filter(c=>{const d=lus[c],w=D[c];if(d===undefined)return false;if(!d)return w.la&&!w.e;if(!w.la)return true;
    return Object.keys(w.f).some(p=>{const v=hiChamp(d,p),av=w.av[p];if(v!==undefined&&cvEmpreinte(cvJ(v))===w.f[p])return false;
      return!av||av.includes(hiVide0(v))||v!==undefined&&av.includes(cvEmpreinte(cvJ(v)))})}).map(c=>D[c].x)}
function hiDitPerdues(P){const x=P[P.length-1];return"Échec : "+(P.length>1?P.length+" changements faits plus tôt n'ont pas été enregistrés":"un changement fait plus tôt n'a pas été enregistré")+" ("+[x.quoi,String(x.texte||"").slice(0,80)].filter(Boolean).join(" · ")+(P.length>1?"…":"")+")"}

/* ---------- lecture seule ----------
   S : l'accès à la base (fb.js, ou la démo). Tout ce que S sait faire est arrêté quand la croisière est rangée, SAUF la liste
   ci-dessous : une nouvelle façon d'écrire est donc arrêtée d'office, même oubliée ici. U4075 vérifie sur le vrai code de la
   base que rien de cette liste n'écrit dans la croisière, hors compte du skipper, et que toute méthode est connue. */
function hiLibres(){return["sub","suisContenu","relire","photo","createur","confirmed","usageSemaine","getOwner","isDevice","chefDe","ficheChef","jeton","isGoogle","email","onError", /* lire */
  "google","unlink","addDevice","claimOwner","regSkipper","ficheVers", /* le compte du skipper, pas la croisière */
  "ouvrirVoyages","creerVoyage"]} /* d'autres voyages */
/* celles qui ne rendent rien (add : un identifiant) ; les autres rendent une promesse, refusée avec le code « historique » */
function hiMuettes(){return["set","add","upd","del","move","lot","plus"]}
/* rangee() : lecture seule ? ; refus(m) : le dire, et rendre ce qu'une muette rend ; note(m, a) : une fois par geste muet, avant lui ; peut rendre une fonction, appelée après avec ce que le geste a rendu (l'identifiant d'un ajout) */
function hiEnveloppe(S,rangee,refus,note){let dans=false;
  Object.keys(S).forEach(m=>{const f=S[m],muette=hiMuettes().indexOf(m)>=0;if(typeof f!=="function"||hiLibres().indexOf(m)>=0)return;
    S[m]=(...a)=>{if(rangee()&&!(m==="confirme"&&a[0]==="retours")){const r=refus(m);return muette?r:Promise.reject({code:"historique"})} /* une remarque reste permise */
      if(!muette)return f(...a);
      const suite=dans?0:note(m,a),d=dans;dans=true; /* un ajout passe parfois lui-même par « set » : une seule note par geste */
      try{const r=f(...a);if(typeof suite==="function")suite(r);return r}finally{dans=d}}})}
