import {initializeApp} from "firebase/app";
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,connectFirestoreEmulator,collection,doc,onSnapshot,setDoc,updateDoc,deleteDoc,getDoc} from "firebase/firestore";
import {getAuth,signInAnonymously,connectAuthEmulator} from "firebase/auth";

const withTimeout=(p,ms)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout")),ms))]);

export async function makeFire(cfg,K,emu){
  const app=initializeApp(cfg);
  let db;
  try{db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})})}
  catch(_){db=initializeFirestore(app,{})}
  const auth=getAuth(app);
  if(emu){connectFirestoreEmulator(db,emu.host,emu.fs);connectAuthEmulator(auth,"http://"+emu.host+":"+emu.auth,{disableWarnings:true})}
  await auth.authStateReady();
  if(!auth.currentUser)await withTimeout(signInAnonymously(auth),15000);
  const uid=auth.currentUser.uid,base="trips/"+K;
  const col=c=>collection(db,base+"/"+c),dref=(c,id)=>doc(db,base+"/"+c+"/"+id);
  const bg=p=>p.catch(e=>console.warn("write",e));
  const S={uid,mode:"fire",
    sub(c,cb,err){return onSnapshot(col(c),{includeMetadataChanges:true},s=>cb(s.docs.map(d=>({id:d.id,...d.data()})),{pending:s.metadata.hasPendingWrites,cache:s.metadata.fromCache}),err)},
    set(c,id,v,merge){bg(setDoc(dref(c,id),v,{merge:!!merge}))},
    add(c,v){const r=doc(col(c));bg(setDoc(r,v));return r.id},
    upd(c,id,p){bg(updateDoc(dref(c,id),p))},
    del(c,id){bg(deleteDoc(dref(c,id)))},
    async createKey(code){try{await withTimeout(setDoc(dref("meta","skkey"),{code}),10000);return true}catch(e){return false}},
    async addDevice(code){await withTimeout(setDoc(dref("skdev",uid),{code}),10000);return true},
    async isDevice(){try{const s=await getDoc(dref("skdev",uid));return s.exists()}catch(_){return false}},
    async regSkipper(){await withTimeout(setDoc(doc(db,"skippers",uid),{k:K}),10000);return true},
    async pubSet(v,data){await withTimeout(setDoc(doc(db,"pub",v),data),15000);return true},
    async pubDel(v){await withTimeout(deleteDoc(doc(db,"pub",v)),10000);return true}};
  return S;
}

export async function readPub(cfg,v,emu){
  const app=initializeApp(cfg,"pub");
  let db;
  try{db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})})}
  catch(_){db=initializeFirestore(app,{})}
  if(emu)connectFirestoreEmulator(db,emu.host,emu.fs);
  const s=await withTimeout(getDoc(doc(db,"pub",v)),15000);
  return s.exists()?s.data():null;
}
