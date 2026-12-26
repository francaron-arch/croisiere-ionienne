//~ Voyages passés (3.0) : la base « en mémoire », pour le mode démo et les essais. Même objet VY que la vraie base
//~ (accès réservé, ticket 395), mêmes refus que les règles. Rien n'est gardé : ni localStorage, ni cache.
/* Sert quand l'appli tourne sans Firebase (?local) et dans les essais. Elle refuse comme les règles de la
   section 3.0 : propriétaire seul pour écrire, personne désignée (compte Google, accès posé par le propriétaire,
   voyage « complet ») pour lire, photo fermée ou cachée introuvable. Les mêmes scénarios sont joués ici et sur
   l'émulateur (lire-emu.mjs) : un écart fait échouer l'essai.
   o : {graine: état de départ, moi: {uid, google, mel, chef}, enLigne: fonction, rec: recette ou non,
        panne: {apres: n écritures, code} pour couper un import en route, muet: ms avant « unavailable »}. */
function vyMemoire(o){
  const db={voyages:{},acces:{}},moi=Object.assign({uid:"local",google:false,mel:"",chef:true},o.moi||{}),CONTENU=["jours","lieux","traces","equipage","textes"],
    PROPRIO=["prive","retraits","photos","grandes","ajouts","auteurs"],copie=x=>x===undefined?x:JSON.parse(JSON.stringify(x));
  if(o.graine){const g=copie(o.graine);Object.assign(db.voyages,g.voyages||{});Object.assign(db.acces,g.acces||{})}
  let ecrits=0;
  /* dans une fusion, null efface le champ */
  const sansNuls=x=>{for(const k of Object.keys(x))if(x[k]===null)delete x[k];return x};
  const refus=code=>Promise.reject({code:code||"permission-denied"}),
    /* sans réseau, la vraie base ne répond pas : rejet « unavailable » (après un délai, comme elle) */
    reseau=()=>o.enLigne&&!o.enLigne()?new Promise((_,non)=>setTimeout(()=>non({code:"unavailable"}),o.muet||20)):null,
    V=v=>db.voyages[v],proprio=v=>!!V(v)&&V(v).fiche.proprio===moi.uid,
    adresse=()=>moi.google&&!!moi.mel,
    designe=v=>adresse()&&!!V(v)&&V(v).fiche.etat==="complet"&&!!db.acces[v+"_"+moi.mel]&&db.acces[v+"_"+moi.mel].p===V(v).fiche.proprio,
    ici=v=>voyIciOk(v,o.rec),
    col=(v,c)=>V(v).cols[c]=V(v).cols[c]||{},lu=(v,c)=>V(v).cols[c]||{},liste=(v,c)=>Object.keys(lu(v,c)).map(id=>Object.assign({id},copie(lu(v,c)[id]))),
    visible=p=>!!p&&p.ouverte===true&&p.cachee===false,
    /* la base refuse « undefined », un tableau dans un tableau et un document de plus de 1 Mio */
    mauvais=d=>{if(d===null)return false;if(!d||typeof d!=="object"||Array.isArray(d))return true;
      const pb=(x,dansT)=>x===undefined||(Array.isArray(x)?dansT||x.some(y=>pb(y,true)):!!x&&typeof x==="object"&&Object.keys(x).some(k=>pb(x[k],false)));
      return pb(d,false)||voyPoids(d)>voyMax().doc},
    panne=()=>{if(o.panne&&ecrits>=o.panne.apres)return refus(o.panne.code||"unavailable");return null};
  const Y={memoire:true,
    moi(){return{uid:moi.uid,google:!!moi.google,adresse:adresse()}},
    async connecter(){if(!moi.mel)moi.mel="invite@example.com";moi.google=true;return{ok:true}},
    async deconnecter(){moi.google=false},
    /* mes voyages : ceux dont je suis propriétaire, puis ceux où l'on m'a désigné (jamais demandé pour un anonyme) */
    async liste(){const r=reseau();if(r)return r;const L=[];
      for(const v of Object.keys(db.voyages)){if(!ici(v))continue;
        if(proprio(v))L.push(Object.assign({id:v,mien:true},copie(V(v).fiche)));
        else if(designe(v))L.push(Object.assign({id:v,mien:false},copie(V(v).fiche)))}
      return L},
    /* refusé et absent confondus : null */
    async fiche(v){const r=reseau();if(r)return r;return ici(v)&&(proprio(v)||designe(v))?copie(V(v).fiche):null},
    async dossier(v,c){const r=reseau();if(r)return r;
      if(!ici(v)||!V(v))return refus();
      /* contenu : propriétaire et désignés ; le reste (sauf les images, jamais listées ici) : propriétaire seul */
      if(CONTENU.indexOf(c)>=0?!(proprio(v)||designe(v)):!(["prive","retraits","ajouts","auteurs"].indexOf(c)>=0&&proprio(v)))return refus();
      return liste(v,c)},
    /* une personne désignée ne peut lister qu'avec les deux filtres (ouverte, non cachée) : « mien » sans être
       propriétaire est refusé en bloc, comme par la base */
    async photos(v,mien,jour){const r=reseau();if(r)return r;
      if(!ici(v)||!V(v))return refus();
      if(mien?!proprio(v):!(proprio(v)||designe(v)))return refus();
      return liste(v,"photos").filter(p=>(mien||visible(p))&&(jour===undefined||p.jour===jour))},
    async photo(v,id){const r=reseau();if(r)return r;const p=ici(v)&&V(v)&&lu(v,"photos")[id];
      return p&&(proprio(v)||(designe(v)&&visible(p)))?Object.assign({id},copie(p)):null},
    async grande(v,id){const r=reseau();if(r)return r;const p=ici(v)&&V(v)&&lu(v,"photos")[id],g=p&&lu(v,"grandes")[id];
      return g&&(proprio(v)||(designe(v)&&visible(p)))?copie(g):null},
    /* la fiche se crée seule, par le chef d'un voyage déclaré ; elle ne s'écrase pas et ne se supprime jamais */
    async creer(v,fiche){const r=reseau()||panne();if(r)return r;
      if(!ici(v)||!moi.chef||!fiche||fiche.proprio!==moi.uid||mauvais(fiche))return refus();
      if(V(v))return refus(proprio(v)?"existe":"permission-denied");
      ecrits++;db.voyages[v]={fiche:copie(fiche),cols:{}};return true},
    async majFiche(v,m){const r=reseau()||panne();if(r)return r;
      if(!ici(v)||!proprio(v)||mauvais(m)||("proprio" in m&&m.proprio!==moi.uid))return refus();
      ecrits++;const f=V(v).fiche;for(const k of Object.keys(m)){if(m[k]===null)delete f[k];else f[k]=copie(m[k])}return true}, /* null efface le champ, comme la vraie base */
    /* un envoi groupé, tout ou rien : [col, id, données | null (supprimer), "fusion" ?] */
    async lot(v,L){const r=reseau()||panne();if(r)return r;
      if(!ici(v)||!proprio(v)||!Array.isArray(L)||L.length>500)return refus();
      const apres=[];
      for(const[c,id,d,mode]of L){
        if(CONTENU.concat(PROPRIO).indexOf(c)<0||!voyIdOk(id)||mauvais(d))return refus();
        const avant=lu(v,c)[id],neuf=d===null?null:mode==="fusion"?sansNuls(Object.assign({},copie(avant)||{},copie(d))):copie(d);
        /* photos : « ouverte » et « cachee » toujours présents, en oui ou non ; le propriétaire ne signe pas ce qu'il cache */
        if(c==="photos"&&neuf&&(typeof neuf.ouverte!=="boolean"||typeof neuf.cachee!=="boolean"||(neuf.cachee&&neuf.cacheePar&&!(avant&&avant.cachee))))return refus();
        apres.push([c,id,neuf])}
      ecrits++;for(const[c,id,n]of apres){if(n===null)delete col(v,c)[id];else col(v,c)[id]=n}return true},
    /* accès à un voyage : lus et retirés par son propriétaire */
    async acces(v){const r=reseau();if(r)return r;if(!ici(v)||!proprio(v))return refus();
      return Object.keys(db.acces).filter(id=>db.acces[id].v===v&&db.acces[id].p===moi.uid).map(id=>({id}))},
    async retirerAcces(id){const r=reseau()||panne();if(r)return r;const a=db.acces[id];
      if(!a)return true;if(a.p!==moi.uid)return refus();ecrits++;delete db.acces[id];return true},
    /* essais seulement : ce que la base contient, et changer d'identité ou de panne sans recharger */
    _etat(){return copie(db)},_moi(m){Object.assign(moi,m)},_panne(p){o.panne=p;ecrits=0},
    /* essais : une personne désignée cache une photo, le propriétaire désigne quelqu'un (ces gestes viendront avec les lots suivants) */
    _designer(v,mel){db.acces[v+"_"+mel]={v,a:mel,p:V(v).fiche.proprio}},
    _cacher(v,id,oui){const p=col(v,"photos")[id];if(p){p.cachee=!!oui;p.cacheePar=oui?"autre":null}}};
  return Y}
