/* Voyages passés (3.0, #395) : l'accès à la base, pour les écrans de _source/v3/ (objet ST.voyages).
   Sommaire : 1. outils (qui je suis, erreurs, délai)  2. lire  3. écrire (propriétaire)  4. accès par personne.
   Même interface que la base en mémoire du mode démo (voyage-memoire.js, lot « lire ») ; essayé sur l'émulateur
   avec les règles de firestore.rules (acces-emu.mjs).
   Ce fichier ne crée pas la connexion : il la reçoit (entree.js dans la page, un essai sur l'émulateur), pour
   pouvoir être essayé hors du navigateur.
   Choix à connaître :
   - tout est lu SUR LE SERVEUR (jamais dans une copie du téléphone) : hors ligne, la réponse est une erreur
     « unavailable », pas une liste vide qui ferait croire qu'il n'y a rien ;
   - toute écriture passe par une transaction, en un seul essai : sans réseau elle ÉCHOUE, au lieu d'attendre
     dans une file et de partir plus tard, après qu'on a dit « rien n'a changé ». Si la réponse tarde trop, le
     code est « timeout » : on ne sait pas si c'est passé, l'écran demande d'actualiser ;
   - une erreur ne porte qu'un code ({code}), jamais le chemin ni le message de la base (ils nommeraient un
     voyage ou un compte), y compris quand la bibliothèque refuse avant d'envoyer ;
   - l'adresse du compte ne sert qu'à demander « mes accès » et à être montrée à son propriétaire (compte()). */
import {collection,doc,query,where,getDocFromServer,getDocsFromServer,runTransaction,deleteField} from "firebase/firestore";

/* empreinte d'un texte, comme hashing.sha256 des règles (hexadécimal, minuscules) */
export async function empreinte(t){
  const b=await globalThis.crypto.subtle.digest("SHA-256",new TextEncoder().encode(t));
  return Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,"0")).join("")}
/* une adresse telle que les règles la veulent : minuscules, sans espace ; "" si elle n'a pas la forme d'une
   adresse. Lettres sans accent, chiffres et . _ % + - seulement : un caractère invisible ou un émoji donnerait
   un accès qui ne servirait jamais, sans que le skipper le voie. */
export function adressePropre(a){
  const s=typeof a==="string"?a.trim().toLowerCase():"";
  return s.length<=254&&/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s)&&!s.includes("..")?s:""}

/* o : {db, auth : la connexion des voyages ; rec : recette ou non ; google : fonction qui ouvre la fenêtre Google
        et connecte auth ; delai : ms avant « unavailable » (12 s)} */
export function accesVoyages(o){
  const db=o.db,auth=o.auth,DELAI=o.delai||12000;
  /* ---------- 1. outils ---------- */
  const base=v=>"voyages/"+v,at=p=>doc(db,p),tout=s=>s.docs.map(d=>Object.assign({id:d.id},d.data()));
  const u=()=>auth.currentUser,
    google=()=>!!u()&&u().providerData.some(p=>p.providerId==="google.com"),
    /* l'adresse DU COMPTE, vérifiée : c'est elle que les règles lisent dans le jeton (pas celle du fournisseur) */
    mel=()=>google()&&u().emailVerified===true&&typeof u().email==="string"&&u().email?u().email.toLowerCase():"";
  /* depuis la recette, seuls les voyages « rec- » ; depuis la vraie appli, jamais eux (même règle que voyIciOk) */
  const ici=v=>typeof v==="string"&&/^[a-z0-9][a-z0-9-]{0,39}$/.test(v)&&(v.slice(0,4)==="rec-")===!!o.rec;
  /* un nom de dossier ou de fiche : jamais vide, jamais de « / » (la bibliothèque lèverait une erreur qui cite le chemin) */
  const nom=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,120}$/.test(x);
  /* liste fermée : un code inconnu, d'où qu'il vienne, devient « erreur » */
  const CODES=["unavailable","timeout","permission-denied","existe","adresse","not-found","resource-exhausted","deadline-exceeded","aborted","failed-precondition","unauthenticated","invalid-argument",
    "popup-closed-by-user","cancelled-popup-request","user-cancelled","popup-blocked","network-request-failed","erreur"];
  const net=e=>{const c=e&&typeof e.code==="string"?e.code.replace(/^[a-z]+\//,""):"";return{code:CODES.indexOf(c)>=0?c:"erreur"}};
  const refus=()=>Promise.reject({code:"permission-denied"});
  const tard=(p,ms,code)=>Promise.race([p,new Promise((_,non)=>setTimeout(()=>non({code:code||"unavailable"}),ms||DELAI))]).catch(e=>{throw net(e)});
  const interdit=e=>!!e&&e.code==="permission-denied";
  /* lire un document : absent et refusé confondus (null), le reste (réseau) remonte */
  const un=async p=>{try{const s=await tard(getDocFromServer(at(p)));return s.exists()?s.data():null}catch(e){if(interdit(e))return null;throw e}};
  /* écrire : une transaction, un seul essai. f reçoit la transaction et y pose ses écritures. */
  const ecrire=(f,ms)=>tard(runTransaction(db,async tx=>{await f(tx)},{maxAttempts:1}),ms||DELAI,"timeout");
  /* dans une mise à jour ou une fusion, « null » efface le champ (une légende ôtée ne doit pas rester lisible) ;
     au premier niveau seulement : un « null » plus profond est écrit tel quel */
  const efface=m=>{const r={};for(const k of Object.keys(m))r[k]=m[k]===null?deleteField():m[k];return r};
  /* toute méthode : une erreur, d'où qu'elle vienne (base, bibliothèque, donnée mal formée), sort réduite à son code */
  const sur=f=>async(...a)=>{try{return await f(...a)}catch(e){throw net(e)}};

  const Y={
    /* qui je suis, pour les écrans : jamais l'adresse, seulement si le compte en a une vérifiée */
    moi(){return{uid:u()?u().uid:"",google:google(),adresse:!!mel()}},
    /* l'adresse du compte connecté, pour la montrer à SON propriétaire (« tu es connecté avec … ») : jamais
       écrite dans un journal ni envoyée ailleurs. Firebase garde la session (donc cette adresse) sur le
       téléphone jusqu'à « Se déconnecter », pour ne pas redemander Google à chaque ouverture. */
    compte(){return mel()},
    /* prévenu à chaque changement de compte (connexion, déconnexion, autre onglet) ; rend de quoi arrêter */
    surChangement(f){return auth.onAuthStateChanged(()=>{try{f()}catch(_){/* l'écran décide */}})},
    /* la fenêtre Google ; deux minutes au plus (fenêtre restée ouverte derrière l'appli), puis « timeout » */
    async connecter(){if(!o.google)throw{code:"erreur"};await tard(o.google(),o.delaiGoogle||120000,"timeout");return{ok:true}},
    async deconnecter(){await auth.signOut()},

    /* ---------- 2. lire ---------- */
    /* mes voyages : ceux dont je suis propriétaire, puis ceux où l'on m'a désigné. Un compte sans adresse
       vérifiée ne demande jamais ses accès. Un refus de la base remonte (règles pas publiées) : il ne devient
       pas une liste vide. */
    async liste(){const L=[];if(!u())return L;
      for(const f of tout(await tard(getDocsFromServer(query(collection(db,"voyages"),where("proprio","==",u().uid))))))if(ici(f.id))L.push(Object.assign(f,{mien:true}));
      const m=mel();if(!m)return L;
      for(const a of tout(await tard(getDocsFromServer(query(collection(db,"acces"),where("a","==",m)))))){if(!ici(a.v)||L.some(f=>f.id===a.v))continue;
        const f=await un(base(a.v));/* inachevé ou retiré : la base refuse, le voyage reste invisible */
        if(f)L.push(Object.assign({id:a.v},f,{mien:false}))}
      return L},
    async fiche(v){return ici(v)?un(base(v)):null},
    async dossier(v,c){if(!ici(v)||!nom(c))return refus();return tout(await tard(getDocsFromServer(collection(db,base(v)+"/"+c))))},
    /* une personne désignée ne peut lister qu'avec les deux filtres ; le jour se trie ici (pas d'index à créer) */
    async photos(v,mien,jour){if(!ici(v))return refus();const c=collection(db,base(v)+"/photos");
      const L=tout(await tard(getDocsFromServer(mien?c:query(c,where("ouverte","==",true),where("cachee","==",false)))));
      return jour===undefined?L:L.filter(p=>p.jour===jour)},
    async photo(v,id){if(!ici(v)||!nom(id))return null;const p=await un(base(v)+"/photos/"+id);return p?Object.assign({id},p):null},
    async grande(v,id){return ici(v)&&nom(id)?un(base(v)+"/grandes/"+id):null},

    /* ---------- 3. écrire (propriétaire) ---------- */
    /* Créer sans écraser : pour la base, un « set » sur sa propre fiche est une mise à jour permise, et une
       fiche « complet » serait remplacée sans un mot. On regarde donc d'abord : fiche lisible = elle existe et
       elle est à moi ({code:"existe"}) ; lecture refusée = elle n'existe pas, ou elle est à un autre et
       l'écriture sera refusée par la base ; toute autre erreur de lecture remonte, sans écrire.
       Limite connue : deux appareils du même propriétaire qui créent la même fiche au même instant passent
       tous les deux (la base ne laisse pas lire une fiche absente, donc pas de « créer seulement si absente »). */
    async creer(v,fiche){if(!ici(v)||!fiche||typeof fiche!=="object")return refus();
      if(await un(base(v)))throw{code:"existe"};
      await ecrire(tx=>tx.set(at(base(v)),fiche));return true},
    async majFiche(v,m){if(!ici(v)||!m||typeof m!=="object")return refus();await ecrire(tx=>tx.update(at(base(v)),efface(m)));return true},
    /* un envoi groupé, tout ou rien : [dossier, id, données | null (supprimer), "fusion" ?] ; 500 au plus (limite
       de la base). Délai plus long : un lot de photos pèse jusqu'à 3 Mo. */
    async lot(v,L){if(!ici(v)||!Array.isArray(L)||L.length>500||!L.every(l=>Array.isArray(l)&&nom(l[0])&&nom(l[1])&&(l[2]===null||(!!l[2]&&typeof l[2]==="object"))))return refus();
      await ecrire(tx=>{for(const[c,id,d,mode]of L){const r=at(base(v)+"/"+c+"/"+id);
        if(d===null)tx.delete(r);else if(mode==="fusion")tx.set(r,efface(d),{merge:true});else tx.set(r,d)}},o.delaiLot||DELAI*5);return true},

    /* ---------- 4. accès par personne (propriétaire) ---------- */
    /* Les personnes désignées d'un voyage : {id, a} (l'adresse, que seul le propriétaire relit, pour retirer). */
    async acces(v){if(!ici(v)||!u())return refus();
      return tout(await tard(getDocsFromServer(query(collection(db,"acces"),where("p","==",u().uid))))).filter(a=>a.v===v).map(a=>({id:a.id,a:a.a}))},
    /* Désigner : une fiche par voyage et par adresse, au nom imposé par les règles (voyage + empreinte de
       l'adresse) ; la refaire ne change rien. {code:"adresse"} si ce n'est pas une adresse. */
    async designer(v,adresse){if(!ici(v)||!u())return refus();const a=adressePropre(adresse);if(!a)throw{code:"adresse"};
      const id=v+"_"+await empreinte(a),moi=u().uid;
      try{await ecrire(tx=>tx.set(at("acces/"+id),{v,a,p:moi}))}
      catch(e){/* déjà désignée PAR MOI : la base refuse de réécrire la fiche, et c'est très bien */
        if(!interdit(e))throw e;const f=await un("acces/"+id);if(!f||f.p!==moi)throw e}
      return id},
    /* Retirer. Le nom de la fiche commence par le voyage : la recette ne retire que sur un voyage « rec- ».
       Une fiche déjà retirée, ou celle d'un autre : la base refuse pareil, on ne sait pas les distinguer. */
    async retirerAcces(id){if(typeof id!=="string"||!nom(id)||!ici(id.split("_")[0]))return refus();
      await ecrire(tx=>tx.delete(at("acces/"+id)));return true}
  };
  for(const k of Object.keys(Y))if(k!=="moi"&&k!=="compte"&&k!=="surChangement")Y[k]=sur(Y[k]);
  return Y}
