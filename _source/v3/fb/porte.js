/* L'entrée avec Google (#535), côté base. Règles : portes/, comptes/ (firestore.rules).
   K : la clé du voyage ouvert, « rec_ » compris en recette. Lu sur le serveur : la copie du téléphone ne ferme ni n'ouvre rien.
   Sommaire : lire · s'inscrire · le skipper (ouvrir, membres, retirer, couper) */
import {doc,collection,query,where,getDocFromServer,getDocsFromServer,setDoc,deleteDoc,writeBatch,serverTimestamp,onSnapshot,runTransaction} from "firebase/firestore";
import {signOut} from "firebase/auth";

const delai=(p,ms=10000)=>Promise.race([p,new Promise((_,non)=>setTimeout(()=>non({code:"timeout"}),ms))]);
const sha=async t=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(t)))].map(x=>x.toString(16).padStart(2,"0")).join("");
const refus=e=>!!e&&e.code==="permission-denied";

export function porteApi(db,auth,K){
  const P="portes/"+K,at=p=>doc(db,p),
    /* null : n'existe pas. undefined : pas de réponse (hors ligne, lecture refusée) : on ne conclut rien */
    lu=async p=>{try{const s=await delai(getDocFromServer(at(p)));return s.exists()?s.data():null}catch(_){return undefined}},
    u=()=>auth.currentUser,
    compte=()=>{const x=u(),p=x&&x.providerData.find(p=>p.providerId==="google.com");return p||null},
    /* l'adresse DU JETON, vérifiée : c'est elle que les règles comparent, pas celle que le fournisseur annonce */
    mel=async neuf=>{const x=u();if(!x||!compte())return"";const c=(await delai(x.getIdTokenResult(!!neuf))).claims;
      return c.email_verified===true&&typeof c.email==="string"?c.email.toLowerCase():""};
  /* la désignation d'une adresse pour cette croisière (#551) */
  const attendu=async a=>"attendus/"+await sha(K)+"_"+await sha(a);
  return{
    /* désigner : une transaction par personne, jamais mise en file (hors ligne c'est un échec, rien n'est enregistré).
       Quelqu'un de retiré qu'on redésigne sort des retirés dans le même envoi. x : {a, n, v: nom de la croisière, t} */
    async designer(x){const ref=at(await attendu(x.a)),ban=at(P+"/bannis/"+await sha(x.a)),
        deja=(await this.attendus()).some(d=>d.k===K&&d.a===x.a);
      await delai(runTransaction(db,async tx=>{const b=await tx.get(ban);if(b.exists())tx.delete(ban);
        if(!deja)tx.set(ref,Object.assign({k:K,t:x.t==="w"?"w":"k",a:x.a,p:u().uid,v:String(x.v||"").slice(0,80)},x.n?{n:String(x.n).slice(0,40)}:{}))},{maxAttempts:1}))},
    /* mes désignations, toutes croisières : attendusRestants trie */
    async attendus(){const s=await delai(getDocsFromServer(query(collection(db,"attendus"),where("p","==",u().uid))));return s.docs.map(d=>d.data())},
    /* Les équipages à venir (#612) → [{a, n}]. Une croisière qui n'est pas la mienne est refusée et passée ; des
       désignations illisibles ne privent pas des inscrits. Le tri des clés et des gens est dans core.js. */
    /* équipages à venir (#612). cles, gens : equipageCles et equipageGens (core.js), passées par l'appli */
    async equipages(autres,cles,gens){const D=await this.attendus().catch(()=>[]),
      lire=async(p,f)=>{try{const s=await delai(getDocsFromServer(collection(db,p)));return s.docs.map(f)}catch(_){return[]}},
      L=await Promise.all(cles(K,autres,D).map(async k=>({k,membres:await lire("portes/"+k+"/membres",d=>d.data()),
        bannis:await lire("portes/"+k+"/bannis",d=>d.data().a),rangee:!!await lu("histoire/"+await sha(k))})));
      return gens(L,D)},
    /* propriétaire du voyage : lu en direct, sans attendre que l'appli connaisse mon rôle. null : illisible */
    async proprio(){const d=await lu("trips/"+K+"/meta/owner");return d===undefined?null:!!d&&!!u()&&d.uid===u().uid},
    /* « absente » quand les règles d'avant refusent le chemin, comme pour le propriétaire */
    async etat(){try{const s=await delai(getDocFromServer(at(P)));if(!s.exists())return"absente";const e=s.data().etat;return["off","prepare","on"].includes(e)?e:"off"}catch(e){return refus(e)?"off":"inconnue"}},
    google:()=>!!compte(),
    prenomGoogle(){const p=compte();return p&&p.displayName?String(p.displayName).trim().split(/\s+/)[0].slice(0,24):""},
    /* {membre: true|false|null (pas de réponse), banni: true|false} */
    async moi(){if(!compte())return{membre:false,banni:false};let m="";try{m=await mel()}catch(_){return{membre:null,banni:false}}
      if(!m)return{membre:false,banni:false};
      const[f,b]=await Promise.all([lu(P+"/membres/"+u().uid),lu(P+"/bannis/"+await sha(m))]);
      return{membre:f===undefined?null:!!f&&f.a===m,banni:!!b}},
    /* code : celui du lien, "" sans code. Erreur : {code:"lien"} (lien coupé ou périmé), {code:"banni"} */
    async entrer(code){const m=await mel(true);if(!m)throw{code:"google"};
      const ref=at(P+"/membres/"+u().uid),deja=await lu(P+"/membres/"+u().uid);
      if(deja&&deja.a===m)return;
      const inscrit=i=>delai(setDoc(ref,{a:m,at:serverTimestamp(),i}));
      /* désigné sans lien (#551) : un vieux code resté sur le téléphone ne doit pas fermer, on réessaie sans code */
      try{if(deja)await delai(deleteDoc(ref));const i=String(code||"").slice(0,64);
        try{await inscrit(i)}catch(e){if(!i||!refus(e))throw e;await inscrit("")}}
      catch(e){if(!refus(e))throw e;throw{code:(await lu(P+"/bannis/"+await sha(m)))?"banni":"lien"}}},
    async nommer(n){try{await delai(setDoc(at(P+"/membres/"+u().uid),{n:String(n||"").slice(0,40)},{merge:true}));return true}catch(_){return false /* un nom manque à la liste ; renvoyé à la prochaine ouverture */}},
    async noter(){try{await delai(setDoc(at("comptes/"+u().uid+"/voyages/"+K),{at:serverTimestamp()}))}catch(_){}},
    /* Mon prénom ailleurs : ma fiche d'équipage dans mes autres voyages (comptes/), sinon le nom sous lequel un skipper
       a désigné mon adresse (attendus/). Rien que du mien ; un voyage refusé est passé. "" : inconnu. */
    async mesPrenoms(){if(!compte())return"";
      const moi=u().uid,rec=/^rec_/.test(K),lire=async q=>{try{return(await delai(getDocsFromServer(q),6000)).docs}catch(_){return[]}};
      const L=(await lire(collection(db,"comptes/"+moi+"/voyages"))).filter(d=>d.id!==K&&/^rec_/.test(d.id)===rec)
        .sort((a,b)=>(b.data().at?.seconds||0)-(a.data().at?.seconds||0)).slice(0,6);
      const F=await Promise.all(L.map(async d=>(await lire(query(collection(db,"trips/"+d.id+"/crew"),where("uids","array-contains",moi)))).find(x=>x.data().name))),f=F.find(Boolean);
      if(f)return String(f.data().name).trim().slice(0,24);
      /* une désignation d'essai (recette) ne vaut pas dans la vraie appli, ni l'inverse */
      const m=await mel().catch(()=>""),x=m?(await lire(query(collection(db,"attendus"),where("a","==",m)))).map(d=>d.data()).find(x=>x.n&&/^rec_/.test(x.k)===rec):null;
      return x?String(x.n).trim().slice(0,24):""},
    async codeLire(){const d=await lu(P+"/prive/code");return d&&typeof d.code==="string"?d.code:null},
    async changer(){await signOut(auth)},
    /* le skipper : la porte s'ouvre toute seule à sa première visite, jamais par-dessus un « off » posé à la main.
       Le code d'abord : sans lui personne ne s'inscrit. "" laisse entrer les liens déjà envoyés. */
    async ouvrir(){if(await lu(P)!==null)return false;
      const c=await lu(P+"/prive/code");if(c===undefined)return false; /* pas de réponse : jamais de porte sans code */
      if(c===null)await delai(setDoc(at(P+"/prive/code"),{code:""}));
      await delai(setDoc(at(P),{etat:"on"}));return true},
    async membres(){const s=await delai(getDocsFromServer(collection(db,P+"/membres")));return s.docs.map(d=>({uid:d.id,...d.data()}))},
    /* retirer : toutes les fiches de cette adresse, et l'adresse bannie, d'un seul envoi */
    async retirer(adresse){const L=await this.membres(),ban=at(P+"/bannis/"+await sha(adresse));
      /* la désignation part avec, si elle existe. Refusée à la lecture : des règles d'avant, et le retrait doit passer. */
      const des=await this.attendus().then(l=>l.some(d=>d.k===K&&d.a===adresse),e=>{if(!refus(e))throw e;return false});
      const b=writeBatch(db);L.filter(x=>x.a===adresse).forEach(x=>b.delete(at(P+"/membres/"+x.uid)));
      if(des)b.delete(at(await attendu(adresse)));b.set(ban,{a:adresse,at:serverTimestamp()});await delai(b.commit())},
    async bannis(){const s=await delai(getDocsFromServer(collection(db,P+"/bannis")));return s.docs.map(d=>({id:d.id,...d.data()}))},
    /* remettre ne redésigne pas : une désignation restée (vieille version, second appareil) part d'abord */
    async remettre(id){try{await delai(deleteDoc(at("attendus/"+await sha(K)+"_"+id)))}catch(e){if(!refus(e))throw e}
      await delai(deleteDoc(at(P+"/bannis/"+id)))},
    /* couper le lien : un code neuf. Les inscrits restent. */
    async couper(){const a=new Uint8Array(12);crypto.getRandomValues(a);const code=[...a].map(x=>"abcdefghijkmnpqrstuvwxyz23456789"[x%32]).join("");
      await delai(setDoc(at(P+"/prive/code"),{code}));return code},
    /* ma fiche disparaît pendant que l'appli est ouverte : retiré. Réponses du serveur seulement. */
    suivre(cb){return onSnapshot(at(P+"/membres/"+u().uid),{includeMetadataChanges:true},s=>{if(!s.metadata.fromCache&&!s.metadata.hasPendingWrites&&!s.exists())cb()},()=>{})}}}
