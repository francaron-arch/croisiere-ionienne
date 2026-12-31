/* Le Firebase de l'appli : la croisière (fb-entry.js) et les voyages de la 3.0 (#32, #395).
   Sommaire : 1. tout ce que fait fb-entry.js, inchangé  2. ce que la 3.0 y ajoute : vérifier mon compte,
   puis les voyages passés (connexion à part, accès dans voyages.js).
   fb.js, à la racine, est fabriqué depuis ce fichier (build_repo.py --fb). Les ajouts retrouvent la connexion déjà ouverte par fb-entry.js, par le nom de l'appli. */
import {getApp,getApps,initializeApp} from "firebase/app";
import {getFirestore,initializeFirestore,connectFirestoreEmulator,doc,getDocFromServer,getDocsFromServer,collection,runTransaction,waitForPendingWrites,writeBatch,onSnapshot,serverTimestamp,terminate,clearIndexedDbPersistence} from "firebase/firestore";
import {getAuth,connectAuthEmulator,GoogleAuthProvider,signInWithPopup,signInWithCredential,linkWithCredential,updateCurrentUser,signOut} from "firebase/auth";
import {accesVoyages} from "./voyages.js";
import {porteApi} from "./porte.js";
import {prochesApi} from "./proches.js";
export {ouvreProche} from "./proches.js";
import {makeFire as makeFire2} from "../../fb-entry.js";
export * from "../../fb-entry.js";

const withTimeout=(p,ms)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout")),ms))]);

/* Une seule connexion Google (#554) : la connexion des voyages passés reprend le compte de l'appli, au lieu de le
   redemander. Que faire d'elle ? voy : son compte ("" : aucun) ; appli : celui de la croisière (null : inconnu) ;
   auto : le compte qu'elle tient d'une reprise ; sorti : « Se déconnecter » touché là, on ne reprend plus rien.
   Une reprise suit l'appli : compte changé, elle se ferme ; un compte choisi à la main n'est jamais touché. */
function repriseSession({voy,appli,auto,sorti}){if(!appli)return{};
  const fermer=!!voy&&voy===auto&&(!appli.google||appli.uid!==voy);
  return{fermer,copier:(!voy||fermer)&&!!appli.google&&!sorti}}
const note=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(_){/* mémoire refusée */}},lu=k=>{try{return localStorage.getItem(k)||""}catch(_){return""}};

/* Les voyages passés (#395) : une connexion Firebase À PART, sous un autre nom.
   - Elle ne garde rien sur le téléphone de ce qu'elle lit (base en mémoire seulement) : ni photo ni texte
     d'un voyage réservé ne reste après la fermeture. Seule la session Google reste (comme toute connexion),
     jusqu'à « Se déconnecter ».
   - Elle ne touche pas à l'identité de l'appareil dans la croisière : se connecter avec Google ici ne relie
     rien au compte anonyme de l'équipier, qui garde son prénom, ses votes et ses droits. L'inverse est vrai
     depuis #554 : déjà connecté avec Google dans la croisière, ce compte est repris ici (mêmes droits, aucun de plus).
   - Le skipper s'y connecte avec le même compte Google que dans « Mode skipper » : Firebase lui rend alors
     le même identifiant, donc ses droits de propriétaire.
   Ouverte seulement à la demande (« Mes voyages », le menu du skipper) : au lancement, rien de plus ne démarre.
   Rend toujours la même promesse pour un même nom ; un échec se réessaie. Le démarrage
   de la croisière ne l'attend pas.
   - Ouverte aussi sans clé d'invitation (#402) : une personne désignée n'est pas forcément de la croisière 2027.
     Aucun compte anonyme n'est alors créé. */
const OUVERTS={};
export function ouvreVoyages(cfg,emu,name){const nom=(name||"appli")+"-voyages";
  return OUVERTS[nom]||(OUVERTS[nom]=(async()=>{
    const app2=getApps().find(a=>a.name===nom)||initializeApp(cfg,nom);
    let db2;try{db2=initializeFirestore(app2,{})}catch(_){db2=getFirestore(app2)} /* {} : copie en mémoire, jamais sur le téléphone */
    const auth2=getAuth(app2);let lue=false;
    if(emu){try{connectFirestoreEmulator(db2,emu.host,emu.fs);connectAuthEmulator(auth2,"http://"+emu.host+":"+emu.auth,{disableWarnings:true})}catch(_){/* déjà branché */}}
    /* session du téléphone : relue en huit secondes au plus ; au-delà on démarre sans la connaître (prete() le dit) */
    try{await withTimeout(auth2.authStateReady().then(()=>{lue=true}),8000)}catch(_){/* pas encore relue */}
    const AUTO=nom+":auto",SORTI=nom+":sorti";
    try{const app=getApps().find(a=>a.name===(name||"[DEFAULT]"));
      if(app&&lue){const a1=getAuth(app);await withTimeout(a1.authStateReady(),8000);const u=a1.currentUser;
        const r=repriseSession({voy:auth2.currentUser?auth2.currentUser.uid:"",auto:lu(AUTO),sorti:!!lu(SORTI),
          appli:u?{uid:u.uid,google:u.providerData.some(p=>p.providerId==="google.com")}:null});
        /* les copies gardées de l'ancien compte redeviennent illisibles, comme après un changement de compte */
        if(r.fermer){await signOut(auth2);note(AUTO,null);if(lu("ion27:vyc"))note("ion27:vyc","1")}
        if(r.copier){await updateCurrentUser(auth2,u);note(AUTO,u.uid)}}}
    catch(_){/* la reprise ratée : l'écran propose la connexion, comme avant */}
    const google=async()=>{
      /* essais sur le faux Firebase seulement : pas de fenêtre Google, le compte inventé est donné par l'essai */
      if(emu&&globalThis.V3_GOOGLE_ESSAI){await signInWithCredential(auth2,GoogleAuthProvider.credential(globalThis.V3_GOOGLE_ESSAI));return}
      const p=new GoogleAuthProvider();p.setCustomParameters({prompt:"select_account"});await signInWithPopup(auth2,p)};
    const A=accesVoyages({db:db2,auth:auth2,rec:name==="recette",google,prete:()=>lue||!!auth2.currentUser}),co=A.connecter,deco=A.deconnecter;
    /* « Embarquer » (#551) : la connexion des voyages passe à la croisière, pour entrer avec la même adresse sans
       redemander Google. Jamais par-dessus un autre compte Google, ni sur un skipper par code (garde) : son identité
       changerait. Rend {ok:true}, {autre: son adresse} ou {garde:true}. */
    A.embarquer=async garde=>{const u=auth2.currentUser;if(!u)throw{code:"erreur"};
      const app=getApps().find(a=>a.name===(name||"[DEFAULT]"))||initializeApp(cfg,name),a1=getAuth(app);
      if(emu)try{connectAuthEmulator(a1,"http://"+emu.host+":"+emu.auth,{disableWarnings:true})}catch(_){/* déjà branché */}
      await withTimeout(a1.authStateReady(),8000);const c=a1.currentUser;
      if(c&&c.uid===u.uid)return{ok:true};
      if(c&&c.providerData.some(p=>p.providerId==="google.com"))return{autre:c.email||"un autre compte"};
      if(c&&garde)return{garde:true};
      await updateCurrentUser(a1,u);return{ok:true}};
    /* un choix fait ici l'emporte : la reprise n'y revient pas */
    A.connecter=async(...x)=>{const r=await co.apply(A,x);note(AUTO,null);note(SORTI,null);return r};
    A.deconnecter=async(...x)=>{note(SORTI,"1");note(AUTO,null);return deco.apply(A,x)};return A})().catch(()=>{delete OUVERTS[nom];throw{code:"erreur"}}))}

export async function makeFire(cfg,K,emu,name){
  const S=await makeFire2(cfg,K,emu,name),app=name?getApp(name):getApp(),auth=getAuth(app),db=getFirestore(app),uid=auth.currentUser.uid;
  /* Ce que le jeton de connexion dit du compte, par oui ou non : jamais l'adresse ni l'identifiant. Sert à
     vérifier que les règles de la base reconnaîtront ce compte. */
  S.jeton=async()=>{const c=(await withTimeout(auth.currentUser.getIdTokenResult(true),10000)).claims,f=c.firebase||{};
    return{google:!!(f.identities&&f.identities["google.com"]),parGoogle:f.sign_in_provider==="google.com",adresse:typeof c.email==="string"&&c.email_verified===true}};
  /* Suis-je le propriétaire Google du voyage k (celui-ci par défaut), et cet appareil y est-il rattaché par le
     code ? 1 oui, 0 non, -1 illisible (hors ligne). Lu sur le serveur, jamais dans la copie du téléphone. */
  S.chefDe=async k=>{const b="trips/"+(k||K)+"/";let proprio=-1,rattache=-1;
    try{const s=await withTimeout(getDocFromServer(doc(db,b+"meta/owner")),8000);proprio=s.exists()&&s.data().uid===uid?1:0}catch(e){if(e&&e.code==="permission-denied")proprio=0}
    try{rattache=(await withTimeout(getDocFromServer(doc(db,b+"skdev/"+uid)),8000)).exists()?1:0}catch(e){if(e&&e.code==="permission-denied")rattache=0}
    return{proprio,rattache}};
  /* Diagnostic (#469), lecture seule : ce que la base regarde avant de laisser créer un voyage. Ma fiche skippers/ existe-t-elle,
     et suis-je propriétaire et rattaché dans la croisière qu'elle nomme (et, si c'est une recette « rec_ », dans la vraie) ?
     {fiche, rec, nommee:{proprio, rattache}, vraie} en 1 oui, 0 non, -1 illisible. Lu sur le serveur ; la clé nommée ne sort
     jamais d'ici. Lu par la connexion de la croisière : la connexion des voyages passés ne touche jamais à trips/. */
  S.ficheChef=async()=>{let d;try{const s=await withTimeout(getDocFromServer(doc(db,"skippers/"+uid)),8000);d=s.exists()?s.data():null}catch(e){return{fiche:-1}}
    const k=d&&typeof d.k==="string"&&/^[A-Za-z0-9_-]{1,80}$/.test(d.k)?d.k:"";if(!k)return{fiche:0};
    const rec=/^rec_./.test(k),[nommee,vraie]=await Promise.all([S.chefDe(k),rec?S.chefDe(k.replace(/^rec_/,"")):null]);return{fiche:1,rec,nommee,vraie}};
  /* Ma fiche nomme la croisière k, seulement si j'en suis le chef (#469). Sert à la recette, dont la clé n'ouvre jamais la
     création d'un voyage : elle remet dans la fiche la croisière de la vraie appli de ce téléphone, ce que la vraie appli
     écrit elle-même. Jamais une clé « rec_ ». Rend true si la fiche est écrite. */
  S.ficheVers=async k=>{if(typeof k!=="string"||!/^[A-Za-z0-9_-]{1,80}$/.test(k)||/^rec_/.test(k))return false;
    const c=await S.chefDe(k);if(c.proprio!==1||c.rattache!==1)return false;
    await delai(runTransaction(db,async t=>{t.set(doc(db,"skippers/"+uid),{k})},{maxAttempts:1}),12000);return true};
  /* Le contenu du voyage (ticket 440) : relu sur le serveur puis remplacé en entier, dans la même transaction. « make »
     reçoit le document (ou null) et rend {doc} à écrire, ou {erreur}. Un seul essai et jamais mis en file : hors ligne,
     c'est un échec tout de suite. Une réponse trop lente porte le code « timeout » : on ne sait pas si c'est passé. */
  const cref=doc(db,"trips/"+K+"/voyage/contenu"),delai=(p,ms)=>Promise.race([p,new Promise((_,non)=>setTimeout(()=>non({code:"timeout"}),ms))]);
  const aref=doc(db,"trips/"+K+"/voyage/avant");
  /* o.avant (conversion, 4.0) : la fiche « avant », qui garde l'original, est lue et changée dans la même transaction */
  S.contenu=async(make,o)=>{if(navigator.onLine===false)throw{code:"unavailable"};
    try{await withTimeout(waitForPendingWrites(db),10000)}catch(_){throw{code:"unavailable"}} /* rien n'est parti */
    return delai(runTransaction(db,async t=>{const s=await t.get(cref),a=o&&o.avant?await t.get(aref):null,r=make(s.exists()?s.data():null,a&&a.exists()?a.data():null);if(r.doc)t.set(cref,r.doc);
      if(a){if(r.ote)t.delete(cref);if(r.avant)t.set(aref,r.avant);else if(r.avant===null)t.delete(aref)}return r},{maxAttempts:1}),15000)};
  /* Les photos d'un voyage converti (4.0) : une par fiche, sous l'empreinte de l'image. photoPose écrit si elle n'y est pas déjà,
     puis relit sur le serveur et compare. */
  const phref=id=>doc(db,"trips/"+K+"/photos/"+id),phlu=async id=>{const s=await withTimeout(getDocFromServer(phref(id)),20000);return s.exists()?s.data():null};
  S.photo=phlu;
  S.photoPose=async(id,img)=>{const a=await phlu(id);if(a&&a.img===img)return true;await delai(runTransaction(db,async t=>{t.set(phref(id),{img,at:Date.now()})},{maxAttempts:1}),60000);
    const b=await phlu(id);if(!b||b.img!==img)throw{code:"photo"};return true};
  /* Les règles en service connaissent-elles la 4.0 ? Ma fiche createurs/ se lit, même absente ; avec les règles d'avant, refus. */
  S.createur=async()=>{try{await withTimeout(getDocFromServer(doc(db,"createurs/"+uid)),10000);return true}catch(e){if(e&&e.code==="permission-denied")return false;throw{code:"unavailable"}}};
  /* une fiche telle que la base l'a vraiment, jamais la copie du téléphone (#423) ; null si elle n'existe pas. v : un autre voyage de ce téléphone, sa clé entière */
  S.relire=async(c,id,v)=>{const s=await withTimeout(getDocFromServer(doc(db,"trips/"+(v||K)+"/"+c+"/"+id)),10000);return s.exists()?s.data():null};
  /* le contenu seul, en direct : il arrive avant les photos rangées à côté de lui */
  S.suisContenu=(cb,rate)=>onSnapshot(cref,{includeMetadataChanges:true},s=>cb(s.exists()?s.data():null,{cache:s.metadata.fromCache,pending:s.metadata.hasPendingWrites}),rate);
  /* plusieurs écritures en un seul envoi, gardé pour plus tard sans réseau : [dossier, id, fiche ou null pour supprimer, fusion] */
  S.lot=L=>{const f=e=>{console.warn("write",e);if(S.onError)S.onError(e)};
    try{const b=writeBatch(db);L.forEach(([c,id,v,m])=>{const r=doc(db,"trips/"+K+"/"+c+"/"+id);if(v)b.set(r,v,{merge:!!m});else b.delete(r)});b.commit().catch(f)}catch(e){f(e)}};
  /* Un second voyage à venir (ticket 441), sans recoller les règles : le propriétaire de la vraie croisière le déclare, puis
     y pose son code, son appareil, son compte et le contenu de départ. Une écriture à la fois : les règles regardent
     l'état d'avant. Chaque étape regarde si elle est déjà faite (coupure, réponse perdue) ; rien n'est mis en file.
     k : clé du nouveau voyage, code : code skipper, contenu : document vérifié par l'appelant. */
  S.creerVoyage=async(k,code,contenu)=>{const rec=name==="recette"?"rec_":"",b="trips/"+rec+k+"/",vrai=K.replace(/^rec_/,""),non=e=>!!e&&e.code==="permission-denied";
    if(!/^[a-z0-9]{20,64}$/.test(k)||!/^[a-z0-9]{20,64}$/.test(code))throw{code:"invalid-argument"};
    if(navigator.onLine===false)throw{code:"unavailable"};if(!S.isGoogle())throw{code:"google"};
    const chef=await S.chefDe(vrai);if(chef.proprio<0||chef.rattache<0)throw{code:"unavailable"};
    /* ici : chef de la croisière ouverte. Sinon (recette ouverte sur une autre clé que la vraie appli, #469), ma fiche n'est pas
       touchée : la vraie appli y a écrit la croisière dont je suis le chef, et c'est la base qui dit oui ou non à la déclaration. */
    const ici=!!chef.proprio&&!!chef.rattache;
    /* undefined : lecture refusée. Pour declares/, c'est la réponse de la base quand la fiche n'existe pas. */
    const lu=async p=>{try{const s=await delai(getDocFromServer(doc(db,p)),10000);return s.exists()?s.data():null}catch(e){if(non(e))return undefined;throw e}},
      pose=(p,v)=>delai(runTransaction(db,async t=>{t.set(doc(db,p),v)},{maxAttempts:1}),12000),
      h=[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(k)))].map(x=>x.toString(16).padStart(2,"0")).join("");
    if(!await lu("declares/"+h)){
      /* Le droit de créer (4.0) : createurs/<moi>, posé une fois par le chef d'une croisière de la liste ; il vaut ensuite depuis
         n'importe quel voyage. Refusé (règles d'avant, ou fiche qui nomme un autre voyage) : la fiche est remise d'accord, comme avant. */
      const cre="createurs/"+uid,droit=async()=>{if(await lu(cre))return true;try{await pose(cre,{at:serverTimestamp()});return true}catch(e){if(!non(e))throw e;return false}};
      const declare=async()=>{try{await pose("declares/"+h,{p:uid,at:serverTimestamp()});return true}catch(e){if(await lu("declares/"+h))return true;if(!non(e))throw e;return false}};
      /* la fiche n'est réécrite qu'après un refus : avec les règles d'avant, celle d'une croisière de la liste suffisait */
      await droit();if(!await declare()){if(!ici)throw{code:"pas-chef"};await pose("skippers/"+uid,{k:vrai});await droit();if(!await declare())throw{code:"pas-chef"}}}
    if(!await lu(b+"skdev/"+uid)){try{await pose(b+"meta/skkey",{code})}catch(e){if(!non(e))throw e} /* déjà posé : il ne se relit pas, l'étape suivante dira si c'est le mien */
      try{await pose(b+"skdev/"+uid,{code})}catch(e){if(!await lu(b+"skdev/"+uid))throw non(e)?{code:"pris"}:e}}
    const o=await lu(b+"meta/owner");if(o&&o.uid!==uid)throw{code:"pris"};
    if(!o)try{await pose(b+"meta/owner",{uid})}catch(e){const r=await lu(b+"meta/owner");if(!r||r.uid!==uid)throw r?{code:"pris"}:e}
    await delai(runTransaction(db,async t=>{const r=doc(db,b+"voyage/contenu");if(!(await t.get(r)).exists())t.set(r,contenu)},{maxAttempts:1}),15000);return true};
  /* Passer ce voyage en historique (ticket 407) : la marque histoire/<empreinte de la clé ouverte>. Tant qu'elle existe, la
     base ne laisse lire et écrire que le propriétaire. Toujours l'empreinte de K, jamais un paramètre : d'ici, on ne peut
     toucher à aucun autre voyage. La base ne vérifie pas laquelle on supprime (la règle ne regarde que son auteur), d'où
     le refus, en recette, d'une clé qui n'est pas celle de la recette. Rien n'est mis en file : hors ligne, tout échoue. */
  S.histoire=(()=>{const rec=name==="recette",non=e=>!!e&&e.code==="permission-denied",at=p=>doc(db,p);let h="";
    const emp=async k=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(k)))].map(x=>x.toString(16).padStart(2,"0")).join(""),
      ref=async()=>{if(rec!==/^rec_/.test(K))throw{code:"recette"};if(!h)h=await emp(K);return at("histoire/"+h)},
      lu=async r=>{const s=await delai(getDocFromServer(r),10000);return s.exists()?s.data():null},
      une=f=>delai(runTransaction(db,f,{maxAttempts:1}),12000),
      /* rouvrir : le propriétaire suffit, comme pour la base. Après une base perdue puis remise, son appareil n'est plus rattaché
         par le code (jamais copié), et ne peut plus l'être : il resterait enfermé dehors (#462). */
      pret=async rouvrir=>{if(navigator.onLine===false)throw{code:"unavailable"};if(!S.isGoogle())throw{code:"google"};
        const r=await ref(),c=await S.chefDe(K);if(c.proprio<0||!rouvrir&&c.rattache<0)throw{code:"unavailable"};if(!c.proprio||!rouvrir&&!c.rattache)throw{code:"pas-chef"};
        if(rouvrir)return r;
        if(rec){const v=await S.chefDe(K.replace(/^rec_/,""));if(v.proprio<0||v.rattache<0)throw{code:"unavailable"};if(!v.proprio||!v.rattache)throw{code:"pas-chef"}}
        return r},
      /* le lien visiteur, coupé pour de bon : la base ne laisse pas poser la marque sans cela, et une vitrine rouverte par une
         vieille version reviendrait à l'annulation. Ma fiche désigne d'abord ce voyage (un second voyage a pu la changer). */
      coupe=async()=>{await une(async t=>{t.set(at("skippers/"+uid),{k:K})});
        const c=await lu(at("trips/"+K+"/conf/pub")),vk=c&&typeof c.vk==="string"&&c.vk?c.vk:"";if(!c||(c.off===true&&!vk))return;
        let la=false;if(vk)try{la=!!await lu(at("pub/"+vk))}catch(e){if(!non(e))throw e;la=true}
        await une(async t=>{if(la)t.delete(at("pub/"+vk));t.set(at("trips/"+K+"/conf/pub"),{vk:null,off:true,at:Date.now()})})};
    return{
      /* la marque sur le serveur : null, ou {p: son auteur} ; une panne remonte */
      async etat(){const d=await lu(await ref());return d?{p:String(d.p||"")}:null},
      /* un autre voyage de ce téléphone est-il rangé ? Lecture seule. k : sa clé entière, « rec_ » compris */
      async etatDe(k){if(rec!==/^rec_/.test(k))throw{code:"recette"};const d=await lu(at("histoire/"+await emp(k)));return d?{p:String(d.p||"")}:null},
      /* ôter du carnet d'origine des photos déjà effacées pour de bon de la copie : [[dossier, id]] */
      async enlever(L){await pret(true);if(!L.every(([c,id])=>/^carnetp?$/.test(c)&&typeof id==="string"&&id&&!id.includes("/")))throw{code:"invalid-argument"};
        for(let i=0;i<L.length;i+=400)await une(async t=>{L.slice(i,i+400).forEach(([c,id])=>t.delete(at("trips/"+K+"/"+c+"/"+id)))})},
      /* en direct, réponses du serveur seulement : le silence ne ferme ni n'ouvre rien. Rend la fonction qui arrête. */
      suivre(cb,rate){let fin=null,mort=false;ref().then(r=>{if(!mort)fin=onSnapshot(r,{includeMetadataChanges:true},s=>{if(!s.metadata.fromCache&&!s.metadata.hasPendingWrites)cb(s.exists()?{p:String(s.data().p||"")}:null)},rate)}).catch(rate);return()=>{mort=true;if(fin)fin()}},
      /* les dossiers de la croisière, relus sur le serveur : {dossier: [fiches]}. Le carnet arrive avec ses photos : long sur un réseau de port */
      async lire(cols){try{await withTimeout(waitForPendingWrites(db),10000)}catch(_){throw{code:"unavailable"}}
        const L=await Promise.all(cols.map(c=>delai(getDocsFromServer(collection(db,"trips/"+K+"/"+c)),240000)));return Object.fromEntries(cols.map((c,i)=>[c,L[i].docs.map(d=>({id:d.id,...d.data()}))]))},
      /* la version du contenu en base (#440) : "" sans contenu */
      async rev(){const d=await lu(at("trips/"+K+"/voyage/contenu"));return d&&typeof d.rev==="string"?d.rev:""},
      async poser(){const r=await pret(),a=await lu(r);if(a){if(a.p!==uid)throw{code:"pris"};return true}
        try{await withTimeout(waitForPendingWrites(db),10000)}catch(_){throw{code:"unavailable"}}
        await coupe();
        /* les liens des proches aussi (3.6) ; refusé : des règles d'avant, qui n'en ont pas */
        await S.proches.couperTout().catch(e=>{if(!non(e))throw e});
        try{await une(async t=>{t.set(r,{p:uid,at:serverTimestamp()})})}catch(e){const b=await lu(r);if(!b||b.p!==uid)throw e} /* réponse perdue : on regarde */
        return true},
      async oter(){const r=await pret(true),a=await lu(r);if(!a)return true;if(a.p!==uid)throw{code:"pris"};
        await coupe();
        /* mise en historique par une version d'avant la 3.6 : elle n'a pas coupé les liens des proches */
        await S.proches.couperTout().catch(e=>{if(!non(e))throw e});
        try{await une(async t=>{t.delete(r)})}catch(e){if(await lu(r))throw e}
        return true},
      /* Vider la copie Firebase de ce téléphone (équipier d'un voyage fermé). Ce qui attendait est d'abord parti ou refusé.
         Faux : une autre fenêtre est ouverte, à refaire plus tard. Ensuite, S ne sert plus : l'appelant recharge. */
      async vider(){await withTimeout(waitForPendingWrites(db),20000);try{await terminate(db);await clearIndexedDbPersistence(db);return true}catch(e){return!!e&&e.code==="unimplemented"}}}})();
  /* Les voyages passés : S.ouvrirVoyages() ouvre leur connexion à part et pose S.voyages ; un échec se réessaie.
     Le démarrage de la croisière ne l'attend pas. */
  S.ouvrirVoyages=()=>ouvreVoyages(cfg,emu,name).then(v=>S.voyages=v);
  S.porte=porteApi(db,auth,K);
  S.proches=prochesApi(db,auth,K);
  /* essais sur le faux Firebase seulement : relier un compte Google inventé à l'appareil, comme le fait
     « Se connecter avec Google » du mode skipper (pas de fenêtre Google dans un essai) */
  if(emu&&globalThis.V3_GOOGLE_LIE&&!S.isGoogle()){try{await linkWithCredential(auth.currentUser,GoogleAuthProvider.credential(globalThis.V3_GOOGLE_LIE));await auth.currentUser.getIdToken(true)}catch(_){/* l'essai le verra */}}
  return S;
}
