//~ Voyages passés (3.0) : lire, importer et effacer un voyage dans la base, sans écran. Tout passe par l'objet VY.
//~ Sommaire : erreurs en codes neutres · lecture (une seule porte) · import reprenable · effacement reprenable.
/* Ce fichier ne touche ni à la page ni au téléphone : il reçoit la base (VY), le voyage déjà filtré, et de quoi
   réencoder une image. Il tourne donc aussi dans les essais, contre la base en mémoire et contre l'émulateur.
   La reprise se lit toujours dans la base (ce qui y est déjà), jamais dans la mémoire du téléphone. */

/* ---------- erreurs ----------
   Jamais le message d'origine (il peut citer un chemin, un titre) : seulement un mot. « refus » : la base a vraiment
   refusé, ou il n'y a rien ; « panne » : tout le reste, qui ne prouve rien sur l'accès de la personne. */
/* « quota » : la base gratuite a atteint sa limite du jour ; ce n'est ni le réseau, ni un refus */
function voyCode(e){const c=e&&e.code;return c==="unavailable"||c==="timeout"||c==="deadline-exceeded"||(e&&e.message==="timeout")?"reseau":c==="resource-exhausted"?"quota":c==="existe"?"existe":!c||c==="permission-denied"||c==="not-found"||c==="unauthenticated"?"refus":"panne"}
function voyErreur(code){return{voy:true,code}}
/* Suis-je le chef d'une croisière, d'après « chefDe » ({proprio, rattache} : 1 oui, 0 non, -1 illisible) ? Les deux à oui,
   rien d'autre : la base ne laisse créer un voyage qu'à ce compte-là (#469). */
function voyChef(c){return!!c&&c.proprio===1&&c.rattache===1}
/* La fiche lue (ficheChef) ouvre-t-elle la création d'un voyage ? Elle doit nommer une croisière dont je suis le chef, et si
   c'est une recette, sa vraie croisière aussi (#469). */
function voyFicheBonne(f){return!!f&&f.fiche===1&&voyChef(f.nommee)&&(!f.rec||voyChef(f.vraie))}
/* Une clé de croisière lue dans la mémoire du téléphone, à mettre dans la fiche : jamais celle d'une recette, rien d'autre
   que des lettres, chiffres, « _ » et « - ». Rend "" sinon. */
function voyCleVraie(k){return typeof k==="string"&&/^[A-Za-z0-9_-]{1,80}$/.test(k)&&!/^rec_/.test(k)?k:""}
async function voyAppel(p){try{return await p}catch(e){throw e&&e.voy?e:voyErreur(voyCode(e))}}

/* ---------- lecture : la seule porte des écrans ----------
   Rend {id, mien, fiche, jours, lieux, photos} déjà filtrés, plus pour le propriétaire {suppose, entree}.
   Refusé, absent, retiré ou pas encore complet pour une personne désignée : la même erreur « refus ». */
async function voyLire(VY,id,rec){
  if(!voyIciOk(id,rec))throw voyErreur("refus");
  const uid=VY.moi().uid; /* le compte qui lit : une copie ne se range jamais sous un autre (S2) */
  const brut=await voyAppel(VY.fiche(id)),fiche=cleanVFiche(brut);
  if(!fiche)throw voyErreur("refus");
  const mien=fiche.proprio===uid;
  if(fiche.etat==="retire"||(!mien&&fiche.etat!=="complet"))throw voyErreur("refus");
  const[J,L,P,X]=await voyAppel(Promise.all([VY.dossier(id,"jours"),VY.dossier(id,"lieux"),VY.photos(id,mien),fiche.textes?VY.dossier(id,"textes"):[]]));
  const T=cleanVPhotos(P,fiche),r={id,uid,mien,fiche,textes:cleanVTextes(X,fiche),jours:cleanVJours(J,fiche),lieux:cleanVLieux(L),photos:voyVisibles(T,mien)};
  /* une photo cachée n'est plus nulle part, même chez son propriétaire : seulement dans « Photos retirées » */
  if(mien){r.retirees=voyRetirees(T);r.ajCaches=cleanVAjouts(await voyAppel(VY.cachees(id,"ajouts")),fiche).filter(a=>a.cachee)}
  delete r.fiche.proprio; /* l'identifiant du compte n'a rien à faire dans l'écran */
  if(mien){const pr=await voyAppel(VY.dossier(id,"prive")),de=n=>(pr.find(d=>d.id===n)||null);
    r.suppose=cleanVSuppose(de("suppose"));const e=de("import")||{};
    r.entree={nbPhotos:voyEntier(e.nbPhotos,0,9999)?e.nbPhotos:0,octets:voyNombre(e.octets,0,1e10)?e.octets:0,refus:Array.isArray(e.refus)?e.refus.length:0}}
  if(VY.moi().uid!==uid)throw voyErreur("reseau"); /* compte changé pendant la lecture : à relire, et surtout pas un refus, qui effacerait une copie */
  return r}
/* la grande image d'une photo, lue au toucher : la chaîne « data:image/jpeg… », ou null (refusée, cachée, absente, abîmée) */
async function voyGrande(VY,id,photo){const g=await voyAppel(VY.grande(id,photo));return g&&voyImgOk(g.img,voyMax().grande)?g.img:null}
/* mes voyages, filtrés : jamais un voyage retiré, ni un voyage d'un autre qui n'est pas complet */
async function voyListe(VY,rec){const L=await voyAppel(VY.liste()),out=[];
  for(const x of Array.isArray(L)?L:[]){if(!x||!voyIciOk(x.id,rec))continue;const f=cleanVFiche(x);if(!f||f.etat==="retire"||(!x.mien&&f.etat!=="complet"))continue;
    delete f.proprio;out.push(Object.assign({id:x.id,mien:x.mien===true},f))}
  return out.sort((a,b)=>a.debut<b.debut?1:a.debut>b.debut?-1:0)}

/* ---------- import ----------
   src : {v: voyage filtré, images: {id: fonction qui lit les octets}, refus: déjà constatés par le filtre}.
   o : {hex: empreinte de « compte:clé », rec, quand, encoder(octets) → {grande, vignette, l, h},
        empreinte(octets) → texte, suivi({etape, fait, total}), confirmer(info) → oui ou non, blanc: sans écrire,
        ouvertes: {id: 1} photos déjà publiées, qui entrent ouvertes (ticket 407 ; un fichier n'en a jamais),
        prete: finir « import » au lieu de « complet » (copie prête, encore lisible du seul propriétaire)}.
   Rend un bilan ; lève {voy, code, bilan} si la base ne répond plus (l'import reste reprenable). */
async function voyImporter(VY,src,o){
  const v=src.v,id=voyIdDe(o.hex,o.rec),uid=VY.moi().uid,D=voyDocs(v,uid,o.quand),M=voyMax(),suivi=o.suivi||(()=>{}),
    ids=voyTri(voyCles(v.photos).map(i=>Object.assign({id:i},v.photos[i]))).map(p=>p.id),
    bilan={id,titre:v.voyage.titre,jours:voyCles(D.jours).length,etapes:D.fiche.nbEtapes,lieux:voyCles(D.lieux).length,photos:0,dejaLa:0,retirees:0,gardees:0,octets:0,refus:(src.refus||[]).slice(),suppose:v.suppose.length,relance:false,refermees:0,existait:false,blanc:!!o.blanc};
  if(!id||!voyIciOk(id,o.rec))throw voyErreur("refus");
  const non=(ou,pourquoi)=>{if(bilan.refus.length<300)bilan.refus.push({ou,pourquoi})};
  for(const i of voyCles(src.images))if(!v.photos[i])non("image "+i,"en trop dans le fichier, non importée");
  let dejaPhotos={},retraits={},ficheAvant=null,illisibles=0;
  /* À la relance, un champ qui n'est plus dans le fichier doit disparaître de la base (une légende ôtée ne reste pas
     lisible) : dans une fusion, « null » efface le champ. garde : les champs que le fichier ne porte jamais. */
  const vides=(neuf,avant,garde)=>{const r=Object.assign({},neuf);for(const k of voyCles(avant||{}))if(!(k in r)&&garde.indexOf(k)<0)r[k]=null;return r},
    /* À TENIR À JOUR : tout champ qu'un écran pose sur une photo sans passer par le fichier doit entrer dans cette liste,
       sinon une relance l'efface (même règle pour la liste gardée de la fiche, plus bas). */
    DROITS=["id","img","l","h","po","src","ouverte","cachee","cacheePar","cacheeAt","place","ajoutee"];
  /* une photo rangée ailleurs dans l'appli garde son jour, son étape, son lieu et son ordre */
  const range=(meta,d)=>{if(!d||d.place!==true)return meta;const r=Object.assign({},meta);for(const k of["jour","etape","lieu","ordre"]){if(d[k]===undefined)delete r[k];else r[k]=d[k]}return r};
  let gardeJ={},gardeL={},vedJ={};
  const ecrire=async L=>{if(o.blanc)return;const r=voyLots(L,L.length&&L[0][0]==="photos"?2:1);if(r.erreur)throw voyErreur("refus");for(const lot of r.lots)await voyAppel(VY.lot(id,lot))};
  try{
    if(!o.blanc){
      /* avant toute écriture : le contenu tient-il dans les limites de la base ? Sinon rien ne commence (une relance
         laisserait le voyage fermé aux personnes désignées, sans issue) */
      {const E0=[];for(const d of voyCles(D.jours))E0.push(["jours",d,D.jours[d]]);for(const l of voyCles(D.lieux))E0.push(["lieux",l,D.lieux[l]]);for(const t of voyCles(D.textes))E0.push(["textes",t,D.textes[t]]);
        E0.push(["prive","suppose",D.prive.suppose],["prive","photos",D.prive.photos],["prive","voyage",D.prive.voyage]);if(voyLots(E0,1).erreur)throw voyErreur("refus")}
      /* 1. la fiche, seule. Elle existe déjà : reprise d'un import coupé, relance sur un voyage complet, ou voyage effacé qu'on fait revenir */
      suivi({etape:"fiche"});
      let existe=false;try{await VY.creer(id,D.fiche)}catch(e){if(voyCode(e)!=="existe")throw voyErreur(voyCode(e));existe=true;suivi({etape:"reprise"})} /* reprise : la fiche existe déjà, la suite n'est plus une création */
      if(existe){const brut=await voyAppel(VY.fiche(id)),f=brut&&brut.etat==="retire"?{etat:"retire"}:cleanVFiche(brut);
        /* fiche illisible : on n'écrit rien par-dessus sans savoir ce qu'elle est */
        if(!f)throw voyErreur("refus");
        if(f.etat==="retrait")throw voyErreur("retrait");
        ficheAvant=brut;
        const[P,J,L,R,X]=await voyAppel(Promise.all([VY.photos(id,true),VY.dossier(id,"jours"),VY.dossier(id,"lieux"),VY.dossier(id,"retraits"),brut.textes===true||voyCles(D.textes).length?VY.dossier(id,"textes"):[]]));
        for(const p of P)dejaPhotos[p.id]={src:typeof p.src==="string"?p.src:"",po:voyNombre(p.po,0,1e7)?p.po:0,ouverte:p.ouverte===true,doc:p};
        for(const r of R)retraits[r.id]=1;bilan.existait=true;
        /* une photo que le filtre a écartée (date mal écrite…) est toujours dans le fichier : elle n'est pas « disparue » */
        bilan.aRetirer={photos:voyCles(dejaPhotos).filter(i=>!v.photos[i]&&!(src.ids&&src.ids[i])&&dejaPhotos[i].doc.ajoutee!==true),jours:J.filter(d=>!D.jours[d.id]&&!d.rev).map(d=>d.id),lieux:L.filter(d=>!D.lieux[d.id]&&!d.rev).map(d=>d.id),textes:X.filter(d=>!D.textes[d.id]).map(d=>d.id)};
        if(f.etat==="complet"){bilan.relance=true;
          /* avant tout remplacement : prévenir, avec ce qui partira */
          if(o.confirmer&&!(await o.confirmer({photosRetirees:bilan.aRetirer.photos.length,joursRetires:bilan.aRetirer.jours.length,retraits:voyCles(retraits).length}))){bilan.annule=true;return bilan}
          /* pendant le remplacement, le voyage n'est plus lisible que de son propriétaire : personne ne lit un voyage à moitié refait */
          await voyAppel(VY.majFiche(id,{etat:"import",reprise:true,maj:o.quand}))}
        else{const neuf=Object.assign({},D.fiche);delete neuf.proprio;if(ficheAvant&&ficheAvant.choisi)delete neuf.vedettes; /* couvertures choisies : elles restent */
          await voyAppel(VY.majFiche(id,Object.assign(vides(neuf,ficheAvant,["proprio","etat","reprise","maj","choisi"].concat(ficheAvant&&ficheAvant.etat!=="retire"?["bat"]:[]).concat(ficheAvant&&ficheAvant.choisi?["vedettes"]:[])),{reprise:f.reprise===true})))}}
      /* 2. le contenu : jours, lieux, et ce qui est réservé au propriétaire. Relu maintenant (une correction a pu se
         faire pendant la question) : ce qui a été corrigé dans l'appli n'est pas remplacé. */
      suivi({etape:"contenu"});
      if(existe){const[J,L]=await voyAppel(Promise.all([VY.dossier(id,"jours"),VY.dossier(id,"lieux")]));
        for(const d of J){if(d.rev){gardeJ[d.id]=d;if(bilan.aRetirer)bilan.aRetirer.jours=bilan.aRetirer.jours.filter(x=>x!==d.id)}else if(d.vch)vedJ[d.id]=d.vedette||""}
        for(const l of L)if(l.rev){gardeL[l.id]=l;if(bilan.aRetirer)bilan.aRetirer.lieux=bilan.aRetirer.lieux.filter(x=>x!==l.id)}
        if(bilan.aRetirer){const cites=voyLieuxCites(gardeJ);bilan.aRetirer.lieux=bilan.aRetirer.lieux.filter(x=>!cites[x])}
        bilan.corriges=voyCles(gardeJ).length}
      const E=[];for(const d of voyCles(D.jours))if(!gardeJ[d])E.push(["jours",d,d in vedJ?Object.assign({},D.jours[d],{vch:true},vedJ[d]?{vedette:vedJ[d]}:{}):D.jours[d]]);
      for(const l of voyCles(D.lieux))if(!gardeL[l])E.push(["lieux",l,D.lieux[l]]);
      for(const t of voyCles(D.textes))E.push(["textes",t,D.textes[t]]);
      if(voyCles(gardeJ).length)D.prive.suppose={liste:voyAVerifier(D.prive.suppose.liste,voyCles(gardeJ).map(d=>"jours/"+d))};
      E.push(["prive","suppose",D.prive.suppose],["prive","photos",D.prive.photos],["prive","voyage",D.prive.voyage]);
      await ecrire(E)}
    /* 3. les photos, une par une : image réencodée, contrôlée, puis photo et grande image dans le même envoi */
    let fait=0;
    /* Photo du fichier qu'on ne peut pas faire entrer (image absente, illisible, trop lourde). Si elle était déjà en
       base, ses textes suivent quand même le fichier et elle se referme : une ancienne légende, ou une image que le
       fichier a voulu remplacer, ne reste pas montrée aux personnes désignées. */
    const saute=async(i,pourquoi)=>{non("photo "+i,pourquoi);const d=dejaPhotos[i];if(!d)return;
      if(d.ouverte)bilan.refermees++;await ecrire([["photos",i,Object.assign(vides(range(D.photos[i],d.doc),d.doc,DROITS),{ouverte:false}),"fusion"]])};
    for(const i of ids){
      /* écran quitté : on s'arrête entre deux photos, ce qui est entré reste et se reprendra */
      if(o.arret&&o.arret())throw voyErreur("arret");
      suivi({etape:"photos",fait:fait++,total:ids.length});
      if(retraits[i]){bilan.gardees++;continue} /* retirée dans l'appli : elle ne revient pas */
      if(!src.images[i]){await saute(i,"image absente du fichier");continue}
      let oct;try{oct=await src.images[i]();illisibles=0}catch(_){
        /* le téléphone ne lit plus le fichier (mise en veille, fichier déplacé) : on s'arrête, plutôt que de finir « complet » sans photos */
        if(++illisibles>=3)throw voyErreur("fichier");
        /* raté de lecture du téléphone, pas un choix du fichier : on ne referme rien (sinon une mise en veille refermerait des photos ouvertes sans le dire) */
        non("photo "+i,"image illisible dans le fichier");continue}
      const t=oct&&voyJpegTaille(oct);
      if(!t){await saute(i,"ce n'est pas une image JPEG lisible");continue}
      if(t.l*t.h>M.pixels||t.l<16||t.h<16){await saute(i,"image trop grande ou trop petite");continue}
      const emp=await o.empreinte(oct),meta=Object.assign({},D.photos[i],{src:emp});
      if(dejaPhotos[i]&&dejaPhotos[i].src===emp){
        const meta2=range(meta,dejaPhotos[i].doc);
        /* déjà en base et inchangée : seuls ses textes sont remis à jour, jamais ses droits */
        await ecrire([["photos",i,vides(meta2,dejaPhotos[i].doc,DROITS),"fusion"]]);bilan.dejaLa++;bilan.octets+=dejaPhotos[i].po;continue}
      let img;try{img=await o.encoder(oct)}catch(e){await saute(i,e&&e.pourquoi||"le téléphone n'a pas pu la préparer");continue}
      if(!voyImgOk(img.grande,M.grande)||!voyImgOk(img.vignette,M.vignette)){await saute(i,"encore trop lourde une fois réduite");continue}
      const po=img.grande.length+img.vignette.length,doc=Object.assign({},range(meta,dejaPhotos[i]&&dejaPhotos[i].doc),{img:img.vignette,l:img.l,h:img.h,po}); /* po : poids des deux images, pour dire la place utilisée */
      /* photo neuve : fermée (le skipper les ouvre lui-même). Photo déjà là : par fusion, sans toucher à ses droits */
      /* l'image a changé sous le même identifiant : personne n'a ouvert celle-ci, elle se referme (« cachee » ne bouge jamais) */
      if(dejaPhotos[i]){const reste=dejaPhotos[i].ouverte&&!!(o.ouvertes&&o.ouvertes[i]);if(dejaPhotos[i].ouverte&&!reste)bilan.refermees++;await ecrire([["photos",i,Object.assign(vides(doc,dejaPhotos[i].doc,DROITS),{ouverte:reste}),"fusion"],["grandes",i,{img:img.grande}]])}
      else await ecrire([["photos",i,Object.assign(doc,{ouverte:!!(o.ouvertes&&o.ouvertes[i]),cachee:false})],["grandes",i,{img:img.grande}]]);
      bilan.octets+=po;bilan.photos++}
    suivi({etape:"fin",fait:ids.length,total:ids.length});
    if(o.blanc)return bilan;
    /* 4. tout à la fin : ce qui a disparu du fichier (jamais une photo seulement refusée sur ce téléphone) */
    if(bilan.aRetirer){const S=[];
      for(const i of bilan.aRetirer.photos)S.push(["photos",i,null],["grandes",i,null]);
      await ecrire(S);
      await ecrire(bilan.aRetirer.jours.map(i=>["jours",i,null]).concat(bilan.aRetirer.lieux.map(i=>["lieux",i,null]),bilan.aRetirer.textes.map(i=>["textes",i,null])));
      bilan.retirees=bilan.aRetirer.photos.length}
    delete bilan.aRetirer;
    /* 5. ce que le propriétaire seul sait de l'entrée, puis la fiche « complet », en dernier */
    await ecrire([["prive","import",{cle:v.voyage.cle,nbPhotos:bilan.photos+bilan.dejaLa,octets:bilan.octets,refus:bilan.refus.slice(0,100),quand:o.quand}]]);
    const fin=Object.assign({},D.fiche,{etat:o.prete?"import":"complet",reprise:false,maj:ficheAvant&&ficheAvant.etat==="complet"?voyMaj(ficheAvant.maj,o.quand):o.quand});delete fin.proprio;
    /* couvertures choisies et journées corrigées dans l'appli : le résumé se recalcule sur ce qui est vraiment en base */
    if(ficheAvant&&ficheAvant.choisi){fin.choisi=true;fin.vedettes=ficheAvant.vedettes||[]}
    if(voyCles(gardeJ).length||voyCles(gardeL).length){const[J,L]=await voyAppel(Promise.all([VY.dossier(id,"jours"),VY.dossier(id,"lieux")]));
      const r=voyResumeFiche(fin,cleanVJours(J,fin),cleanVLieux(L));for(const k of voyCles(r)){if(r[k]===null)delete fin[k];else fin[k]=r[k]}}
    await voyAppel(VY.majFiche(id,vides(fin,ficheAvant,["proprio","rev","choisi"].concat(ficheAvant&&ficheAvant.etat!=="retire"?["bat"]:[]))));
    return bilan}
  catch(e){const x=e&&e.voy?e:voyErreur(voyCode(e));x.bilan=bilan;throw x}}

/* ---------- effacer un voyage ----------
   Dans l'ordre : marquer « retrait » (plus personne d'autre ne lit), retirer les accès, vider les dossiers par
   lots, puis vider la fiche et la marquer « retire » (une fiche ne se supprime pas). Rejouable après une coupure.
   Les marques de retrait restent : une photo retirée ne revient pas si le voyage est réimporté. */
function voyDossiersAVider(){return["jours","lieux","traces","equipage","cle","textes","prive","ajouts","auteurs","demandes"]}
async function voyEffacer(VY,id,rec,suivi){suivi=suivi||(()=>{});
  if(!voyIciOk(id,rec))throw voyErreur("refus");
  const f=await voyAppel(VY.fiche(id));if(!f||f.proprio!==VY.moi().uid)throw voyErreur("refus");
  if(f.etat==="retire")return true;
  suivi("retrait");await voyAppel(VY.majFiche(id,{etat:"retrait"}));
  /* Copie de la croisière (textes) : l'original est encore dans le carnet. Une demande pas tranchée passerait ensuite pour une photo
     effacée, et « Rouvrir » détruirait l'original : le skipper décide d'abord. Regardé une fois le voyage fermé, puis on le remet.
     Aussi à la reprise d'un effacement coupé : il reste alors « à finir », et le skipper peut trancher dans cet état. */
  if(f.textes===true){let att;try{att=(await voyAppel(VY.cachees(id))).length}catch(e){await voyAppel(VY.majFiche(id,{etat:f.etat}));throw e}
    if(att){await voyAppel(VY.majFiche(id,{etat:f.etat}));throw voyErreur("demandes")}}
  suivi("acces");for(const a of await voyAppel(VY.acces(id)))await voyAppel(VY.retirerAcces(a.id));
  /* les grandes images par les identifiants des photos : les lister les ferait toutes télécharger */
  suivi("photos");const P=await voyAppel(VY.photos(id,true)),S=[];for(const p of P)S.push(["photos",p.id,null],["grandes",p.id,null]);
  /* retirée, mais pas encore effacée : la marque d'abord, sinon un nouvel import la remontrerait et la demande serait oubliée */
  for(const lot of voyLots(P.filter(p=>p.cachee===true).map(p=>["retraits",p.id,{at:Date.now()}])).lots)await voyAppel(VY.lot(id,lot));
  for(const lot of voyLots(S,2).lots)await voyAppel(VY.lot(id,lot));
  suivi("dossiers");
  await batVider(VY,id); /* le bateau et ses images, par les noms, avant de vider les notes qui les nomment */
  for(const c of voyDossiersAVider()){const L=await voyAppel(VY.dossier(id,c));for(const lot of voyLots(L.map(d=>[c,d.id,null])).lots)await voyAppel(VY.lot(id,lot))}
  suivi("fiche");
  await voyAppel(VY.majFiche(id,{etat:"retire",reprise:false,titre:"",debut:"",fin:"",zone:"",bateau:"",resume:"",eau:"",vols:[],vedettes:[],mn:0,mnSur:false,nbJours:0,nbEtapes:0,centre:{},meteo:{},bat:null,maj:0}));
  return true}
