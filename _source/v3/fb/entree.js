/* Le Firebase de la recette, avec la 3.0 en préparation (#32, #395).
   Sommaire : 1. tout ce que fait fb-entry.js, inchangé  2. ce que la 3.0 y ajoute.
   La vraie appli charge fb.js, construit depuis fb-entry.js seul : ce fichier-ci n'y entre pas, et fb.js reste
   le même à l'octet près. La recette charge la sortie de ce fichier (_source/v3/fb/fb.js, fabriquée par
   build_repo.py --fb). Les ajouts retrouvent la connexion déjà ouverte par fb-entry.js, par le nom de l'appli. */
import {getApp} from "firebase/app";
import {getFirestore,doc,getDocFromServer} from "firebase/firestore";
import {getAuth} from "firebase/auth";
import {makeFire as makeFire2} from "../../fb-entry.js";
export * from "../../fb-entry.js";

const withTimeout=(p,ms)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout")),ms))]);

export async function makeFire(cfg,K,emu,name){
  const S=await makeFire2(cfg,K,emu,name),app=name?getApp(name):getApp(),auth=getAuth(app),db=getFirestore(app),uid=auth.currentUser.uid;
  S.v3="ion27-v3"; // repère : cherché par le test U3201, qui le refuse dans le fb.js de la vraie appli
  /* Ce que le jeton de connexion dit du compte, par oui ou non : jamais l'adresse ni l'identifiant. Sert à
     vérifier, avant de publier les règles de la 3.0, qu'elles reconnaîtront ce compte. */
  S.jeton=async()=>{const c=(await withTimeout(auth.currentUser.getIdTokenResult(true),10000)).claims,f=c.firebase||{};
    return{google:!!(f.identities&&f.identities["google.com"]),parGoogle:f.sign_in_provider==="google.com",adresse:typeof c.email==="string"&&c.email_verified===true}};
  /* Suis-je le propriétaire Google du voyage k (celui-ci par défaut), et cet appareil y est-il rattaché par le
     code ? 1 oui, 0 non, -1 illisible (hors ligne). Lu sur le serveur, jamais dans la copie du téléphone. */
  S.chefDe=async k=>{const b="trips/"+(k||K)+"/";let proprio=-1,rattache=-1;
    try{const s=await withTimeout(getDocFromServer(doc(db,b+"meta/owner")),8000);proprio=s.exists()&&s.data().uid===uid?1:0}catch(e){if(e&&e.code==="permission-denied")proprio=0}
    try{rattache=(await withTimeout(getDocFromServer(doc(db,b+"skdev/"+uid)),8000)).exists()?1:0}catch(e){if(e&&e.code==="permission-denied")rattache=0}
    return{proprio,rattache}};
  return S;
}
