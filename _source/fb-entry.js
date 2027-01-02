import {initializeApp} from "firebase/app";
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,connectFirestoreEmulator,collection,doc,onSnapshot,setDoc,updateDoc,deleteDoc,getDoc,getDocFromServer,writeBatch,runTransaction,waitForPendingWrites,increment} from "firebase/firestore";
import {getAuth,signInAnonymously,connectAuthEmulator,GoogleAuthProvider,linkWithPopup,signInWithCredential,unlink} from "firebase/auth";

const withTimeout=(p,ms)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout")),ms))]);

/* La connexion peut être réessayée sans recharger la page (#137) : la base n'est créée qu'une fois. */
let CTX=null,PUBDB=null;
function open(cfg,emu,name){
  // la recette est sur le même domaine que l'appli : un nom d'appli à part lui donne sa propre
  // session Firebase, pour qu'une connexion Google à l'essai ne touche pas la vraie appli
  const app=name?initializeApp(cfg,name):initializeApp(cfg);
  let db;
  try{db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})})}
  catch(_){db=initializeFirestore(app,{})}
  const auth=getAuth(app);
  if(emu){connectFirestoreEmulator(db,emu.host,emu.fs);connectAuthEmulator(auth,"http://"+emu.host+":"+emu.auth,{disableWarnings:true})}
  return{db,auth}}

export async function makeFire(cfg,K,emu,name){
  CTX=CTX||open(cfg,emu,name);
  const{db,auth}=CTX;
  await withTimeout(auth.authStateReady(),10000);
  if(!auth.currentUser)await withTimeout(signInAnonymously(auth),15000);
  const uid=auth.currentUser.uid,base="trips/"+K;
  const col=c=>collection(db,base+"/"+c),dref=(c,id)=>doc(db,base+"/"+c+"/"+id);
  /* Toute écriture ratée est signalée à l'appli (S.onError) : refus du serveur (après coup) comme
     donnée refusée tout de suite par la bibliothèque (elle lève alors une erreur sans attendre). */
  const fail=e=>{console.warn("write",e);if(S.onError)S.onError(e)};
  const bg=f=>{try{f().catch(fail)}catch(e){fail(e)}};
  const S={uid,mode:"fire",
    sub(c,cb,err){return onSnapshot(col(c),{includeMetadataChanges:true},s=>cb(s.docs.map(d=>({id:d.id,...d.data()})),{att:s.docs.filter(d=>d.metadata.hasPendingWrites).map(d=>d.id),pending:s.metadata.hasPendingWrites,cache:s.metadata.fromCache}),err)},
    set(c,id,v,merge){bg(()=>setDoc(dref(c,id),v,{merge:!!merge}))},
    add(c,v){const r=doc(col(c));bg(()=>setDoc(r,v));return r.id},
    /* comme add, mais rend la réponse de la base, sans passer par onError : l'appelant garde le texte tant qu'elle
       n'a pas accepté, ou se tait (retours, #129). Hors ligne, la réponse attend le réseau. */
    /* « id » : numéro choisi par l'appli. Le même contenu renvoyé sous le même numéro ne double rien, et les
       règles l'acceptent (#433) ; « fixe » dit à l'appli que ce numéro a été pris. */
    confirme(c,v,id){try{const p=setDoc(id?dref(c,id):doc(col(c)),v);p.fixe=!!id;return p}catch(e){return Promise.reject(e)}},
    upd(c,id,p){bg(()=>updateDoc(dref(c,id),p))},
    del(c,id){bg(()=>deleteDoc(dref(c,id)))},
    /* répond quand la base a traité (acceptée ou refusée) toute écriture en file, y compris celles d'avant la dernière
       fermeture : sert à savoir si une suppression attend encore (#186) */
    confirmed(){return waitForPendingWrites(db)},
    /* mesure d'usage (#179) : ajoute 1 à un total, hors ligne aussi. Un échec reste muet : ni message, ni compteur
       d'échecs, ni retour d'erreur (c'est pourquoi « bg » ne sert pas ici) */
    plus(c,id,f){try{setDoc(dref(c,id),{[f]:increment(1)},{merge:true}).catch(()=>{})}catch(_){}},
    /* déplace un document : écriture et suppression ensemble, ou rien du tout */
    move(from,to,id,v){bg(()=>{const b=writeBatch(db);b.set(dref(to,id),v);b.delete(dref(from,id));return b.commit()})},
    /* publie une proposition : relue sur le serveur dans la même transaction, pour ne jamais
       écraser une correction que ce téléphone n'a pas encore reçue. Il faut donc du réseau. */
    async publish(from,to,id,make){
      /* les corrections de ce téléphone partent d'abord, sinon la relecture ne les verrait pas */
      await withTimeout(waitForPendingWrites(db),15000);
      /* « pris » : la destination existe déjà, on ne l'écrase pas (#315) */
      return withTimeout(runTransaction(db,async t=>{const s=await t.get(dref(from,id));if(!s.exists())return false;
      if((await t.get(dref(to,id))).exists())return"pris";
      t.set(dref(to,id),make(s.data()));t.delete(dref(from,id));return true}),15000)},
    /* crée le document seulement s'il n'existe pas : un second téléphone n'écrase pas une correction (#35) */
    async create(c,id,v){await withTimeout(waitForPendingWrites(db),15000);
      return withTimeout(runTransaction(db,async t=>{const s=await t.get(dref(c,id));if(s.exists())return false;t.set(dref(c,id),v);return true}),15000)},
    async createKey(code){try{await withTimeout(setDoc(dref("meta","skkey"),{code}),10000);return true}catch(e){return false}},
    async addDevice(code){await withTimeout(setDoc(dref("skdev",uid),{code}),10000);return true},
    async isDevice(){try{const s=await getDoc(dref("skdev",uid));return s.exists()}catch(_){return false}},
    async regSkipper(){await withTimeout(setDoc(doc(db,"skippers",uid),{k:K}),10000);return true},
    /* Vitrine visiteur. conf/pub (la clé en cours) fait foi, relue sur le serveur dans la même
       transaction : le téléphone d'un autre skipper, revenu en ligne avec une vieille copie, ne peut pas
       rouvrir un lien que l'on vient de couper (#136). Les écritures en attente partent d'abord. */
    async pubSet(v,data){await withTimeout(waitForPendingWrites(db),15000);
      return withTimeout(runTransaction(db,async t=>{const c=await t.get(dref("conf","pub")),d=c.exists()?c.data():{};
        if(d.off||d.vk!==v)throw new Error("lien coupé ou remplacé");
        t.set(doc(db,"pub",v),data);return true}),15000)},
    /* Couper : vitrine supprimée et coupure notée ensemble, ou rien du tout ; jamais mis en file, donc
       un échec est un vrai échec. Vitrine déjà absente (réponse perdue) : lue à part, car les règles
       refusent de supprimer un document absent ; il reste à noter la coupure. */
    async pubDel(v,conf){await withTimeout(waitForPendingWrites(db),15000);
      const la=(await withTimeout(getDocFromServer(doc(db,"pub",v)),10000)).exists();
      return withTimeout(runTransaction(db,async t=>{const c=await t.get(dref("conf","pub"));
        if(la)t.delete(doc(db,"pub",v));
        if(!c.exists()||c.data().vk===v)t.set(dref("conf","pub"),conf);return true}),15000)},
    /* Connexion Google du skipper (v1.15). On RELIE le compte Google au compte anonyme de
       l'appareil (linkWithPopup) : l'uid ne change pas, donc l'appareil garde ses droits
       actuels et peut enregistrer le propriétaire. Si ce compte Google est déjà relié à un
       autre uid (autre téléphone), on se connecte sur celui-là et l'appli se recharge.
       Fenêtre surgissante et pas redirection : l'appli n'est pas sur le domaine de Firebase,
       et la redirection y échoue dans les navigateurs qui cloisonnent le stockage. */
    isGoogle(){const u=auth.currentUser;return!!u&&u.providerData.some(p=>p.providerId==="google.com")},
    email(){const u=auth.currentUser,p=u&&u.providerData.find(p=>p.providerId==="google.com");return p&&p.email||""},
    async unlink(){await unlink(auth.currentUser,"google.com");await auth.currentUser.getIdToken(true)},
    async google(){const p=new GoogleAuthProvider();p.setCustomParameters({prompt:"select_account"});
      try{const r=await linkWithPopup(auth.currentUser,p),t=await auth.currentUser.getIdTokenResult(true);
        /* rattaché à un appareil anonyme, le jeton peut venir sans adresse vérifiée, que les règles exigent (#535) :
           on se reconnecte alors avec ce même compte Google, sans redemander de fenêtre */
        if(!t.claims||!t.claims.email||t.claims.email_verified!==true){const c=GoogleAuthProvider.credentialFromResult(r);if(c){await signInWithCredential(auth,c);return{ok:true,switched:true}}}
        return{ok:true}}
      catch(e){if(e&&e.code==="auth/credential-already-in-use"){const c=GoogleAuthProvider.credentialFromError(e);if(c){await signInWithCredential(auth,c);return{ok:true,switched:true}}}
        if(e&&e.code==="auth/provider-already-linked")return{ok:true};return{ok:false,code:e&&e.code||String(e)}}},
    /* propriétaire du voyage : uid, null s'il n'y en a pas, undefined si illisible (hors ligne sans copie) */
    /* totaux d'une semaine close (#238), du serveur seulement : la fiche, null si elle n'existe pas ; sinon l'erreur remonte */
    async usageSemaine(lundi){const s=await withTimeout(getDocFromServer(dref("usage",lundi)),8000);return s.exists()?s.data():null},
    async getOwner(){try{const s=await withTimeout(getDoc(dref("meta","owner")),8000);return s.exists()?String(s.data().uid||""):null}
      // refusé = anciennes règles, qui ne connaissent pas ce document : il n'y a donc pas de propriétaire
      catch(e){return e&&e.code==="permission-denied"?null:undefined}},
    async claimOwner(){await withTimeout(setDoc(dref("meta","owner"),{uid}),10000);return true}};
  return S;
}

function openPub(cfg,emu){
  const app=initializeApp(cfg,"pub");
  let db;
  try{db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})})}
  catch(_){db=initializeFirestore(app,{})}
  if(emu)connectFirestoreEmulator(db,emu.host,emu.fs);
  return db}

export async function readPub(cfg,v,emu){
  const db=PUBDB=PUBDB||openPub(cfg,emu);
  const s=await withTimeout(getDoc(doc(db,"pub",v)),15000);
  return s.exists()?s.data():null;
}
