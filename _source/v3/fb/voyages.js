/* Voyages passés (3.0, #395) : l'accès à la base, pour les écrans de _source/v3/ (objet ST.voyages).
   Sommaire : 1. outils (qui je suis, erreurs, délai)  2. lire  3. écrire (propriétaire)  4. accès par personne.
   Même interface que la base en mémoire du mode démo (_source/v3/voyage-memoire.js) : les mêmes scénarios sont
   joués sur les deux (acces-emu.mjs et lire-emu.mjs sur l'émulateur, avec les règles de firestore.rules).
   Ce fichier ne crée pas la connexion : il la reçoit (entree.js dans la page, un essai sur l'émulateur), pour
   pouvoir être essayé hors du navigateur.
   Choix à connaître :
   - tout est lu SUR LE SERVEUR (jamais dans une copie du téléphone) : hors ligne, la réponse est une erreur
     « unavailable », pas une liste vide qui ferait croire qu'il n'y a rien ;
   - une erreur ne porte qu'un code ({code}), jamais le chemin ni le message de la base (ils nommeraient un
     voyage ou un compte) ;
   - l'adresse du compte ne sort jamais d'ici : elle sert à demander « mes accès », rien d'autre. */
import {collection,doc,query,where,getDocFromServer,getDocsFromServer,setDoc,updateDoc,deleteDoc,writeBatch} from "firebase/firestore";

/* empreinte d'un texte, comme hashing.sha256 des règles (hexadécimal, minuscules) */
export async function empreinte(t){
  const b=await globalThis.crypto.subtle.digest("SHA-256",new TextEncoder().encode(t));
  return Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,"0")).join("")}
/* une adresse telle que les règles la veulent : minuscules, sans espace ; "" si elle n'a pas la forme d'une adresse */
export function adressePropre(a){
  const s=typeof a==="string"?a.trim().toLowerCase():"";
  return s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)?s:""}

/* o : {db, auth : la connexion des voyages ; rec : recette ou non ; google : fonction qui ouvre la fenêtre Google
        et connecte auth ; delai : ms avant « unavailable » (12 s)} */
export function accesVoyages(o){
  const db=o.db,auth=o.auth,DELAI=o.delai||12000;
  /* ---------- 1. outils ---------- */
  const base=v=>"voyages/"+v,at=p=>doc(db,p),tout=s=>s.docs.map(d=>Object.assign({id:d.id},d.data()));
  const u=()=>auth.currentUser,
    google=()=>!!u()&&u().providerData.some(p=>p.providerId==="google.com"),
    mel=()=>google()&&u().emailVerified===true&&typeof u().email==="string"?u().email.toLowerCase():"";
  /* depuis la recette, seuls les voyages « rec- » ; depuis la vraie appli, jamais eux (même règle que voyIciOk) */
  const ici=v=>typeof v==="string"&&/^[a-z0-9][a-z0-9-]{0,39}$/.test(v)&&(v.slice(0,4)==="rec-")===!!o.rec;
  const net=e=>({code:e&&typeof e.code==="string"?e.code.replace(/^[a-z]+\//,""):"erreur"});
  const refus=()=>Promise.reject({code:"permission-denied"});
  const tard=p=>Promise.race([p,new Promise((_,non)=>setTimeout(()=>non({code:"unavailable"}),DELAI))]).catch(e=>{throw net(e)});
  const interdit=e=>!!e&&e.code==="permission-denied";
  /* lire un document : absent et refusé confondus (null), le reste (réseau) remonte */
  const un=async p=>{try{const s=await tard(getDocFromServer(at(p)));return s.exists()?s.data():null}catch(e){if(interdit(e))return null;throw e}};

  return{
    /* qui je suis, pour les écrans : jamais l'adresse, seulement si le compte en a une vérifiée */
    moi(){return{uid:u()?u().uid:"",google:google(),adresse:!!mel()}},
    /* l'adresse du compte connecté, pour la montrer à SON propriétaire (« tu es connecté avec … ») : jamais
       enregistrée, jamais écrite dans un journal, jamais envoyée ailleurs */
    compte(){return mel()},
    async connecter(){if(!o.google)throw{code:"erreur"};try{await o.google()}catch(e){throw net(e)}return{ok:true}},
    async deconnecter(){try{await auth.signOut()}catch(e){throw net(e)}},

    /* ---------- 2. lire ---------- */
    /* mes voyages : ceux dont je suis propriétaire, puis ceux où l'on m'a désigné. Un compte sans adresse
       vérifiée ne demande jamais ses accès (la base refuserait, et un anonyme n'a rien à y voir). */
    async liste(){const L=[];if(!u())return L;
      try{for(const f of tout(await tard(getDocsFromServer(query(collection(db,"voyages"),where("proprio","==",u().uid))))))if(ici(f.id))L.push(Object.assign(f,{mien:true}))}
      catch(e){if(!interdit(e))throw e}
      const m=mel();if(!m)return L;
      let A=[];try{A=tout(await tard(getDocsFromServer(query(collection(db,"acces"),where("a","==",m)))))}catch(e){if(!interdit(e))throw e}
      for(const a of A){if(!ici(a.v)||L.some(f=>f.id===a.v))continue;
        const f=await un(base(a.v));/* inachevé ou retiré : la base refuse, le voyage reste invisible */
        if(f)L.push(Object.assign({id:a.v},f,{mien:false}))}
      return L},
    async fiche(v){return ici(v)?un(base(v)):null},
    async dossier(v,c){if(!ici(v))return refus();return tout(await tard(getDocsFromServer(collection(db,base(v)+"/"+c))))},
    /* une personne désignée ne peut lister qu'avec les deux filtres ; le jour se trie ici (pas d'index à créer) */
    async photos(v,mien,jour){if(!ici(v))return refus();const c=collection(db,base(v)+"/photos");
      const L=tout(await tard(getDocsFromServer(mien?c:query(c,where("ouverte","==",true),where("cachee","==",false)))));
      return jour===undefined?L:L.filter(p=>p.jour===jour)},
    async photo(v,id){if(!ici(v))return null;const p=await un(base(v)+"/photos/"+id);return p?Object.assign({id},p):null},
    async grande(v,id){return ici(v)?un(base(v)+"/grandes/"+id):null},

    /* ---------- 3. écrire (propriétaire) ---------- */
    /* Créer sans jamais écraser : pour la base, un « set » sur sa propre fiche est une mise à jour permise, et
       une fiche « complet » serait remplacée sans un mot. On regarde donc d'abord : fiche lisible = elle existe
       et elle est à moi ({code:"existe"}) ; lecture refusée = elle n'existe pas, ou elle est à un autre et
       l'écriture sera refusée par la base. */
    async creer(v,fiche){if(!ici(v))return refus();
      if(await un(base(v)))throw{code:"existe"};
      await tard(setDoc(at(base(v)),fiche));return true},
    async majFiche(v,m){if(!ici(v))return refus();await tard(updateDoc(at(base(v)),m));return true},
    /* un envoi groupé, tout ou rien : [dossier, id, données | null (supprimer), "fusion" ?] ; 500 au plus (limite de la base) */
    async lot(v,L){if(!ici(v)||!Array.isArray(L)||L.length>500)return refus();const b=writeBatch(db);
      for(const[c,id,d,mode]of L){const r=at(base(v)+"/"+c+"/"+id);
        if(d===null)b.delete(r);else if(mode==="fusion")b.set(r,d,{merge:true});else b.set(r,d)}
      await tard(b.commit());return true},

    /* ---------- 4. accès par personne (propriétaire) ---------- */
    /* Les personnes désignées d'un voyage : {id, a} (l'adresse, que seul le propriétaire relit, pour retirer). */
    async acces(v){if(!ici(v)||!u())return refus();
      return tout(await tard(getDocsFromServer(query(collection(db,"acces"),where("p","==",u().uid))))).filter(a=>a.v===v).map(a=>({id:a.id,a:a.a}))},
    /* Désigner : une fiche par voyage et par adresse, au nom imposé par les règles (voyage + empreinte de
       l'adresse) ; la refaire ne change rien. {code:"adresse"} si ce n'est pas une adresse. */
    async designer(v,adresse){if(!ici(v)||!u())return refus();const a=adressePropre(adresse);if(!a)throw{code:"adresse"};
      const id=v+"_"+await empreinte(a);
      try{await tard(setDoc(at("acces/"+id),{v,a,p:u().uid}))}
      catch(e){/* déjà désignée : la base refuse de réécrire la fiche, et c'est très bien */
        if(!interdit(e)||!(await un("acces/"+id)))throw e}
      return id},
    /* une fiche déjà retirée, ou celle d'un autre : la base refuse pareil ({code:"permission-denied"}), on ne sait pas les distinguer */
    async retirerAcces(id){await tard(deleteDoc(at("acces/"+id)));return true}
  }}
