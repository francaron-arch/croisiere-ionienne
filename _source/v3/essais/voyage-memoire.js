//~ Voyages passés (3.0) : la base « en mémoire », pour le mode démo et les essais. Même objet VY que la vraie base
//~ (accès réservé, ticket 395), mêmes refus que les règles. Rien n'est gardé : ni localStorage, ni cache.
/* Sert quand l'appli tourne sans Firebase (?local) et dans les essais. Elle refuse comme les règles de la
   section 3.0 : propriétaire seul pour écrire, personne désignée (compte Google, accès posé par le propriétaire,
   voyage « complet ») pour lire, photo fermée ou cachée introuvable. Les mêmes scénarios sont joués ici et sur
   l'émulateur (lire-emu.mjs) : un écart fait échouer l'essai.
   o : {graine: état de départ, moi: {uid, google, mel, chef}, enLigne: fonction, rec: recette ou non,
        panne: {apres: n écritures, code, ecrit} pour couper un import en route (ecrit : l'écriture passe, seule la
        réponse se perd), muet: ms avant « unavailable »}. */
function vyMemoire(o){
  const db={voyages:{},acces:{}},moi=Object.assign({uid:"local",google:false,mel:"",chef:true},o.moi||{}),CONTENU=["jours","lieux","traces","equipage","cle","textes"],
    PROPRIO=["prive","retraits","photos","grandes","ajouts","auteurs","demandes"],copie=x=>x===undefined?x:JSON.parse(JSON.stringify(x));
  if(o.graine){const g=copie(o.graine);Object.assign(db.voyages,g.voyages||{});Object.assign(db.acces,g.acces||{})}
  let ecrits=0;const suivis=[];
  /* un compte a des majuscules, un ajout s'appelle <compte>_NN : ces deux dossiers acceptent plus */
  const idOk=(c,id)=>c==="ajouts"||c==="equipage"||c==="auteurs"||c==="retraits"?typeof id==="string"&&/^[A-Za-z0-9_-]{1,140}$/.test(id):voyIdOk(id),
    aMoi=id=>id.indexOf(moi.uid+"_")===0&&/^_[0-9]{2}$/.test(id.slice(moi.uid.length)),dans=col=>col==="ajouts"?"ajouts":"photos";
  /* une écriture qui touche photos ou accès : les suivis en direct sont prévenus, un peu après, comme la base */
  const comptes=[],compteBouge=()=>{for(const f of comptes)setTimeout(f,0);change()};
  const change=()=>{for(const s of suivis.slice())setTimeout(()=>s(),0)};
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
    panne=()=>{if(o.panne&&!o.panne.ecrit&&ecrits>=o.panne.apres)return refus(o.panne.code||"unavailable");return null},
    /* après une écriture faite : rend oui, ou la panne « écrit, puis ne répond pas » */
    fait=()=>{change();const p=o.panne;return p&&p.ecrit&&ecrits>p.apres?refus(p.code||"timeout"):true},
    /* les droits d'une personne désignée sur une photo : la voir ouverte, et avoir laissé son adresse */
    connu=v=>designe(v)&&!!lu(v,"auteurs")[moi.uid],
    propre=p=>{delete p.cacheePar;delete p.cacheeAt};
  const Y={memoire:true,
    moi(){return{uid:moi.uid,google:!!moi.google,adresse:adresse()}},
    prete(){return true},
    compte(){return adresse()?moi.mel:""},
    surChangement(f){comptes.push(f);return()=>{const i=comptes.indexOf(f);if(i>=0)comptes.splice(i,1)}},
    async connecter(){if(!moi.mel)moi.mel="invite@example.com";moi.google=true;compteBouge();return{ok:true}},
    async deconnecter(){moi.google=false;compteBouge()},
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
      if(CONTENU.indexOf(c)>=0?!(proprio(v)||designe(v)):!(["prive","retraits","ajouts","auteurs","demandes"].indexOf(c)>=0&&proprio(v)))return refus();
      return liste(v,c)},
    /* une personne désignée ne peut lister qu'avec les deux filtres (ouverte, non cachée) : « mien » sans être
       propriétaire est refusé en bloc, comme par la base */
    async photos(v,mien,jour){const r=reseau();if(r)return r;
      if(!ici(v)||!V(v))return refus();
      if(mien?!proprio(v):!(proprio(v)||designe(v)))return refus();
      return liste(v,"photos").filter(p=>(mien||visible(p))&&(jour===undefined||p.jour===jour))},
    async photo(v,id){const r=reseau();if(r)return r;const p=ici(v)&&V(v)&&lu(v,"photos")[id];
      return p&&(proprio(v)||(designe(v)&&visible(p)))?Object.assign({id},copie(p)):null},
    async trace(v,id){const r=reseau();if(r)return r;return ici(v)&&(proprio(v)||designe(v))&&idOk("traces",id)?copie(lu(v,"traces")[id])||null:null},
    async grande(v,id){const r=reseau();if(r)return r;const p=ici(v)&&V(v)&&lu(v,"photos")[id],g=p&&lu(v,"grandes")[id];
      return g&&(proprio(v)||(designe(v)&&visible(p)))?copie(g):null},
    /* la fiche se crée seule, par le chef d'un voyage déclaré ; elle ne s'écrase pas et ne se supprime jamais */
    async creer(v,fiche){const r=reseau()||panne();if(r)return r;
      if(!ici(v)||!moi.chef||!fiche||fiche.proprio!==moi.uid||mauvais(fiche))return refus();
      if(V(v))return refus(proprio(v)?"existe":"permission-denied");
      ecrits++;db.voyages[v]={fiche:copie(fiche),cols:{}};return true},
    async majFiche(v,m){const r=reseau()||panne();if(r)return r;
      if(!ici(v)||!proprio(v)||mauvais(m)||("proprio" in m&&m.proprio!==moi.uid))return refus();
      ecrits++;const f=V(v).fiche;for(const k of Object.keys(m)){if(m[k]===null)delete f[k];else f[k]=copie(m[k])}change();return true}, /* null efface le champ, comme la vraie base */
    /* un envoi groupé, tout ou rien : [col, id, données | null (supprimer), "fusion" ?] */
    async lot(v,L){const r=reseau()||panne();if(r)return r;
      if(!ici(v)||!proprio(v)||!Array.isArray(L)||L.length>500)return refus();
      const apres=[];
      for(const[c,id,d,mode]of L){
        if(CONTENU.concat(PROPRIO).indexOf(c)<0||!idOk(c,id)||mauvais(d))return refus();
        const avant=lu(v,c)[id],neuf=d===null?null:mode==="fusion"?sansNuls(Object.assign({},copie(avant)||{},copie(d))):copie(d);
        /* photos : « ouverte » et « cachee » toujours présents, en oui ou non ; le propriétaire ne signe pas ce qu'il cache, et rien de visible ne garde de trace */
        if(c==="photos"&&neuf&&(typeof neuf.ouverte!=="boolean"||typeof neuf.cachee!=="boolean"||(neuf.cachee?neuf.cacheePar&&!(avant&&avant.cachee):"cacheePar" in neuf||"cacheeAt" in neuf)))return refus();
        apres.push([c,id,neuf])}
      ecrits++;for(const[c,id,n]of apres){if(n===null)delete col(v,c)[id];else col(v,c)[id]=n}change();return true},
    /* mêmes contrats que fb/voyages.js : voir ses commentaires */
    async mesAcces(){const r=reseau();if(r)return r;if(o.panne&&o.panne.lecture)return refus(o.panne.code);if(!adresse())return refus("unauthenticated");
      return Object.values(db.acces).filter(a=>a.a===moi.mel&&ici(a.v)).map(a=>a.v)},
    async etatFiche(v){const f=await Y.fiche(v);return f?{etat:"lue",fiche:f}:{etat:"refusee"}},
    async cacher(v,id,mien,c){const r=reseau()||panne();if(r)return r;const p=ici(v)&&V(v)&&lu(v,dans(c))[id];
      if(!p)return refus();
      if(mien){if(!proprio(v))return refus();p.cachee=true;propre(p);ecrits++;return fait()}
      if(!designe(v))return refus();col(v,"auteurs")[moi.uid]={a:moi.mel};
      if(!(c==="ajouts"?p.cachee===false:visible(p)))return refus();
      p.cachee=true;p.cacheePar=moi.uid;p.cacheeAt=Date.now();ecrits++;return fait()},
    async annulerCacher(v,id,c){const r=reseau()||panne();if(r)return r;const p=ici(v)&&V(v)&&lu(v,dans(c))[id];
      if(!p||!(proprio(v)||(connu(v)&&(c==="ajouts"||p.ouverte)&&p.cachee&&p.cacheePar===moi.uid&&Date.now()<p.cacheeAt+600000)))return refus();
      p.cachee=false;propre(p);ecrits++;return fait()},
    async cachees(v,c){const r=reseau();if(r)return r;if(!ici(v)||!proprio(v))return refus();return liste(v,dans(c)).filter(p=>p.cachee===true)},
    async decider(v,id,vu,geste,c){const r=reseau()||panne();if(r)return r;if(!ici(v)||!proprio(v)||!vu||(geste!=="effacer"&&geste!=="remettre"))return refus();
      const p=lu(v,dans(c))[id];if(!p||p.cachee!==true||(p.cacheePar||"")!==(vu.par||"")||(p.cacheeAt||0)!==(vu.le||0))return refus("change");
      if(geste==="remettre"){p.cachee=false;propre(p)}else{col(v,"retraits")[id]={at:Date.now()};delete col(v,dans(c))[id];if(c!=="ajouts")delete col(v,"grandes")[id]}
      ecrits++;return fait()},
    suivre(v,mien,f){let mort=false,avant="",acces=null;const stop=()=>{mort=true;const i=suivis.indexOf(tour);if(i>=0)suivis.splice(i,1)},
        tour=()=>{if(mort||(o.enLigne&&!o.enLigne()))return; /* hors ligne : silence, pas une liste vide */
          if(!mien){const a=!!db.acces[v+"_"+moi.mel];if(a!==acces){acces=a;if(f.acces)f.acces(a);if(mort)return}}
          if(!ici(v)||!V(v)||!(mien?proprio(v):designe(v))){stop();f.erreur({code:"permission-denied"});return}
          const L=liste(v,"photos").filter(p=>mien||visible(p)),t=JSON.stringify(L);if(t!==avant){avant=t;f.photos(L)}};
      suivis.push(tour);setTimeout(tour,0);return stop},
    async demander(v){const r=reseau()||panne();if(r)return r;if(!ici(v)||!adresse()||!V(v)||V(v).fiche.etat!=="complet")return refus();
      col(v,"demandes")["d-"+moi.mel.replace(/[^a-z0-9]/g,"-")]={a:moi.mel};ecrits++;return fait()},
    async demandes(v){const r=reseau();if(r)return r;if(!ici(v)||!proprio(v))return refus();return liste(v,"demandes").map(d=>({id:d.id,a:d.a,n:d.n||""}))},
    async refuser(v,id){const r=reseau()||panne();if(r)return r;if(!ici(v)||!proprio(v))return refus();delete col(v,"demandes")[id];ecrits++;return fait()},
    /* désignations sans lien (#551), données par l'essai */
    async mesCroisieres(){return window.VY_ATTENDUS||[]},
    async embarquer(){return window.VY_EMBARQUE||(LS.set("ion27:gg","1"),{ok:true})},
    async tousAcces(){const r=reseau();if(r)return r;return Object.keys(db.acces).filter(id=>db.acces[id].p===moi.uid&&ici(db.acces[id].v)).map(id=>({id,v:db.acces[id].v,a:db.acces[id].a,s:db.acces[id].s||"equipier",n:db.acces[id].n||""}))},
    async designer(v,m,s,n){const r=reseau()||panne();if(r)return r;const a=voyAdresse(m).a;if(!ici(v)||!proprio(v)||["retrait","retire"].indexOf(V(v).fiche.etat)>=0)return refus();if(!a)return refus("adresse");
      if(!db.acces[v+"_"+a])db.acces[v+"_"+a]=Object.assign({v,a,p:moi.uid,s:s==="invite"?"invite":"equipier"},n?{n}:{});ecrits++;const x=fait();return x===true?v+"_"+a:x},
    /* accès à un voyage : lus et retirés par son propriétaire */
    async acces(v){const r=reseau();if(r)return r;if(!ici(v)||!proprio(v))return refus();
      return Object.keys(db.acces).filter(id=>db.acces[id].v===v&&db.acces[id].p===moi.uid).map(id=>({id,a:db.acces[id].a,s:db.acces[id].s||"equipier",n:db.acces[id].n||""}))},
    async changerStatut(id,s){const r=reseau()||panne();if(r)return r;const a=db.acces[id];if(!a||a.p!==moi.uid)return refus();ecrits++;a.s=s==="invite"?"invite":"equipier";return fait()},
    async monStatut(v){const r=reseau();if(r)return r;const x=Object.values(db.acces).find(a=>a.v===v&&a.a===moi.mel);return x?(x.s==="invite"?"invite":"equipier"):refus()},
    async retirerAcces(id){const r=reseau()||panne();if(r)return r;const a=db.acces[id];
      if(!a||a.p!==moi.uid)return refus();ecrits++;delete db.acces[id];return fait()},
    /* corrections : mêmes contrats que fb/voyages.js */
    async corriger(v,E,attendus){const r=reseau()||panne();if(r)return r;if(!ici(v)||!proprio(v))return refus();
      const doc=(c,id)=>c==="fiche"?V(v).fiche:lu(v,c)[id];
      for(const[c,id,vu]of attendus||[]){const d=doc(c,id);if(vu===null?d!==undefined:!d||!voyMemeChamps(d,vu))return refus("change")}
      for(const[c,id,d,mode]of E)if(c!=="fiche"&&(CONTENU.concat(PROPRIO).indexOf(c)<0||!idOk(c,id))||mauvais(d)||(mode==="maj"&&!doc(c,id)))return refus();
      ecrits++;for(const[c,id,d,mode]of E){if(c==="fiche"){Object.assign(V(v).fiche,copie(d));sansNuls(V(v).fiche)}else if(d===null)delete col(v,c)[id];
        else col(v,c)[id]=mode==="maj"?sansNuls(Object.assign({},col(v,c)[id],copie(d))):copie(d)}return fait()},
    async ajouts(v,mien,f){const r=reseau();if(r)return r;if(!ici(v)||!V(v)||!(mien?proprio(v):designe(v)))return refus();
      return liste(v,"ajouts").filter(a=>(mien||a.cachee===false)&&(!f||!f.jour||a.jour===f.jour)&&(!f||!f.moi||a.par===moi.uid))},
    async numeroAjout(v,id){const r=reseau();if(r)return r;if(!ici(v)||!V(v)||!aMoi(id))return"pris";if(lu(v,"retraits")[id])return"pris";
      const a=lu(v,"ajouts")[id];return!a?"libre":a.cachee===false&&designe(v)?Object.assign({id},copie(a)):"pris"},
    async ajouter(v,id,d){const r=reseau()||panne();if(r)return r;if(!ici(v)||!designe(v)||!aMoi(id))return refus();col(v,"auteurs")[moi.uid]={a:moi.mel};
      const avant=lu(v,"ajouts")[id];if(lu(v,"retraits")[id]&&!avant)return refus();if(avant&&(avant.par!==moi.uid||avant.cachee))return refus();
      const n=Object.assign({},copie(d),{par:moi.uid,at:Date.now(),cachee:false});if(mauvais(n)||typeof n.texte!=="string"||(n.img&&n.img.length>300000))return refus();
      col(v,"ajouts")[id]=n;ecrits++;return fait()},
    async oterAjout(v,id){const r=reseau()||panne();if(r)return r;const a=ici(v)&&V(v)&&lu(v,"ajouts")[id];
      if(!a||!(proprio(v)||(a.par===moi.uid&&!a.cachee)))return refus();col(v,"retraits")[id]={at:Date.now()};delete col(v,"ajouts")[id];ecrits++;return fait()},
    /* essais seulement : ce que la base contient, et changer d'identité ou de panne sans recharger */
    _etat(){return copie(db)},_moi(m){Object.assign(moi,m);compteBouge()},_panne(p){o.panne=p;ecrits=0},
    /* essais : une personne désignée cache une photo, le propriétaire désigne quelqu'un sans passer par l'écran */
    _designer(v,mel){db.acces[v+"_"+mel]={v,a:mel,p:V(v).fiche.proprio};change()},
    _retirer(v,mel){delete db.acces[v+"_"+mel];change()},
    _cacher(v,id,oui){const p=col(v,"photos")[id];if(p){p.cachee=!!oui;if(oui){p.cacheePar="autre";p.cacheeAt=Date.now()}else propre(p)}change()}};
  return Y}
