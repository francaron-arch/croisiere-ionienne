/* Le lien des proches, en lecture seule (3.6), côté base. Règles : vues/ (firestore.rules).
   Le lien ne porte que <v> : le proche ne lit jamais la clé du voyage. Lu sur le serveur : la copie du téléphone ne ferme rien.
   Sommaire : outils · le skipper (lien, page, proches) · le proche (compte, lire, entrer) · sa connexion à part. */
import {initializeApp,getApps} from "firebase/app";
import {initializeFirestore,getFirestore,connectFirestoreEmulator,doc,collection,query,where,getDocFromServer,getDocsFromServer,writeBatch,runTransaction,serverTimestamp,increment} from "firebase/firestore";
import {getAuth,connectAuthEmulator,GoogleAuthProvider,signInWithPopup,signInWithCredential,signOut} from "firebase/auth";

const delai=(p,ms=10000)=>Promise.race([p,new Promise((_,non)=>setTimeout(()=>non({code:"timeout"}),ms))]);
const sha=async t=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(t)))].map(x=>x.toString(16).padStart(2,"0")).join("");
const refus=e=>!!e&&e.code==="permission-denied";
const hasard=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return[...a].map(x=>"abcdefghijklmnopqrstuvwxyz0123456789"[x%36]).join("")};
const ms=t=>t&&t.toMillis?t.toMillis():0;

/* ---------- le skipper ---------- K : la clé du voyage ouvert, « rec_ » compris en recette */
export function prochesApi(db,auth,K){
  const at=p=>doc(db,p),page=v=>at("vues/"+v+"/page/programme"),fiche=(v,h)=>at("vues/"+v+"/visiteurs/"+h);
  /* jamais en file d'attente : sans réseau c'est un échec, pas un geste qui partirait des heures plus tard */
  const une=f=>delai(runTransaction(db,async t=>{f(t)},{maxAttempts:1}),15000);
  const A={
    /* mes liens de ce voyage : la base ne laisse lister que les siens */
    async liste(){const s=await delai(getDocsFromServer(query(collection(db,"vues"),where("p","==",auth.currentUser.uid))));
      return s.docs.map(d=>({v:d.id,...d.data(),at:ms(d.data().at)})).filter(x=>x.k===K)},
    async visiteurs(v){const s=await delai(getDocsFromServer(collection(db,"vues/"+v+"/visiteurs")));
      return s.docs.map(d=>({h:d.id,...d.data(),at:ms(d.data().at)}))},
    /* un lien neuf, « prep » : personne n'entre tant que les personnes déjà retirées ne sont pas reportées et la page
       posée ; interrompu, il reste « prep » et n'est jamais montré. Un lien déjà ouvert (autre appareil) est repris. */
    async creer(donnees){const avant=(await A.liste()).sort((a,b)=>a.at-b.at),la=avant.filter(x=>x.etat==="on"||x.etat==="plein").pop();
      if(la){await A.publier(la.v,donnees);return la.v}
      /* la dernière décision sur chaque personne l'emporte : « remise » sur un lien plus récent, elle le reste */
      const dernier={};for(const x of avant)for(const f of await A.visiteurs(x.v))dernier[f.h]=f;
      const v=(/^rec_/.test(K)?"rec-":"")+hasard(24);
      await une(t=>t.set(at("vues/"+v),{k:K,p:auth.currentUser.uid,etat:"prep",at:serverTimestamp(),nb:0}));
      for(const f of Object.values(dernier))if(f.r)await une(t=>t.set(fiche(v,f.h),{a:f.a,n:String(f.n||"").slice(0,40),at:serverTimestamp(),r:true}));
      await A.publier(v,donnees);await A.etat(v,"on");return v},
    async publier(v,donnees){await une(t=>t.set(page(v),donnees))},
    async etat(v,etat){await une(t=>t.update(at("vues/"+v),{etat}))},
    async retirer(v,h,r){await une(t=>t.update(fiche(v,h),{r:!!r}))},
    /* tous les liens de ce voyage, pour de bon, et leur copie effacée ; aussi à la mise en historique */
    async couperTout(){for(const x of await A.liste()){if(x.etat!=="off")await A.etat(x.v,"off");await une(t=>t.delete(page(x.v)))}}};
  return A}

/* ---------- le proche ---------- */
export function procheApi(db,auth,emu,prete=()=>true){
  const compte=()=>{const x=auth.currentUser,p=x&&x.providerData.find(p=>p.providerId==="google.com");
    return p?{prenom:p.displayName?String(p.displayName).trim().split(/\s+/)[0].slice(0,24):""}:null};
  /* l'adresse DU JETON, vérifiée : c'est elle que les règles comparent */
  const mel=async()=>{const c=(await delai(auth.currentUser.getIdTokenResult(true))).claims;
    return c.email_verified===true&&typeof c.email==="string"?c.email.toLowerCase():""};
  const ref=async(v,m)=>doc(db,"vues/"+v+"/visiteurs/"+await sha(m));
  return{compte,
    /* la fenêtre Google s'ouvre dans le geste même : rien ne doit la précéder */
    connecter(){if(emu&&globalThis.V3_GOOGLE_ESSAI)return signInWithCredential(auth,GoogleAuthProvider.credential(globalThis.V3_GOOGLE_ESSAI));
      const p=new GoogleAuthProvider();p.setCustomParameters({prompt:"select_account"});return signInWithPopup(auth,p)},
    changer(){return signOut(auth)},
    /* {etat : "ok" (page, ou null si rien n'est encore publié), "nouveau" (pas encore entré), "coupe", "connexion",
       "adresse" (compte sans adresse vérifiée) ou "inconnu" (pas de réponse : on ne conclut rien)} */
    async lire(v){if(!compte())return{etat:prete()?"connexion":"inconnu"}; /* session pas encore relue : on ne conclut rien */
      try{const s=await delai(getDocFromServer(doc(db,"vues/"+v+"/page/programme")));return{etat:"ok",page:s.exists()?s.data():null}}
      catch(e){if(!refus(e))return{etat:"inconnu"}}
      let m;try{m=await mel()}catch(_){return{etat:"inconnu"}}
      if(!m)return{etat:"adresse"};
      try{const f=await delai(getDocFromServer(await ref(v,m)));return{etat:f.exists()?"coupe":"nouveau"}}
      catch(e){return{etat:refus(e)?"coupe":"inconnu"}}},
    /* la fiche et le compte des entrés partent ensemble */
    async entrer(v,n){try{const m=await mel();if(!m)return{etat:"adresse"};const b=writeBatch(db);
        b.set(await ref(v,m),{a:m,n:String(n||"").slice(0,40),at:serverTimestamp(),r:false});b.update(doc(db,"vues/"+v),{nb:increment(1)});
        await delai(b.commit());return{etat:"ok"}}
      catch(e){return{etat:refus(e)?"coupe":"inconnu"}}}}}

/* Sa connexion est à part : se connecter en proche sur un téléphone d'équipage ne change pas son identité d'équipier.
   L'aperçu du skipper reprend au contraire la connexion de l'appli, qui est la sienne. */
export async function ouvreProche(cfg,emu,name,apercu){
  const nom=apercu?name:(name||"appli")+"-proches";
  const app=getApps().find(a=>a.name===(nom||"[DEFAULT]"))||(nom?initializeApp(cfg,nom):initializeApp(cfg));
  let db;try{db=initializeFirestore(app,{})}catch(_){db=getFirestore(app)} /* en mémoire : la page gardée est dans LS */
  const auth=getAuth(app);
  if(emu)try{connectFirestoreEmulator(db,emu.host,emu.fs);connectAuthEmulator(auth,"http://"+emu.host+":"+emu.auth,{disableWarnings:true})}catch(_){/* déjà branché */}
  let lue=false;const relue=auth.authStateReady().then(()=>{lue=true});
  try{await delai(relue,8000)}catch(_){/* session pas encore relue */}
  return procheApi(db,auth,emu,()=>lue)}
