/* Voyages passés (3.0, #395) : l'accès à la base, pour les écrans de _source/v3/ (objet ST.voyages).
   Sommaire : 1. outils (qui je suis, erreurs, délai)  2. lire  3. écrire (propriétaire)  4. accès par personne
              5. retirer une photo (#401)  6. suivre un voyage en direct (#401, #403).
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
import {collection,doc,query,where,getDocFromServer,getDocsFromServer,runTransaction,deleteField,onSnapshot,serverTimestamp} from "firebase/firestore";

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

/* o : {prete : fonction, la session du téléphone a-t-elle été relue (sinon « pas connecté » ne prouve rien) ;
        db, auth : la connexion des voyages ; rec : recette ou non ; google : fonction qui ouvre la fenêtre Google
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
  const CODES=["unavailable","timeout","permission-denied","existe","adresse","change","not-found","resource-exhausted","deadline-exceeded","aborted","failed-precondition","unauthenticated","invalid-argument",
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

  /* les voyages où l'adresse du compte est désignée (la requête que les règles permettent : la mienne seulement) */
  const mienne=()=>query(collection(db,"acces"),where("a","==",mel()));
  const designe=async()=>tout(await tard(getDocsFromServer(mienne()))).map(a=>a.v).filter(ici);
  /* les accès que j'ai donnés, tous voyages confondus */
  const donnes=async()=>tout(await tard(getDocsFromServer(query(collection(db,"acces"),where("p","==",u().uid))))).filter(a=>ici(a.v)).map(a=>({id:a.id,v:a.v,a:a.a,s:a.s||"equipier",n:a.n||""}));
  const heure=x=>x&&typeof x.toMillis==="function"?x.toMillis():0;

  const Y={
    /* qui je suis, pour les écrans : jamais l'adresse, seulement si le compte en a une vérifiée */
    moi(){return{uid:u()?u().uid:"",google:google(),adresse:!!mel()}},
    /* la session est-elle connue ? Faux tant que Firebase n'a pas fini de relire celle du téléphone : une copie
       gardée pour la mer ne se ferme pas sur un silence. */
    prete(){return o.prete?!!o.prete():true},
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
      if(!mel())return L;
      for(const v of await designe()){if(L.some(f=>f.id===v))continue;
        const f=await un(base(v));/* inachevé ou retiré : la base refuse, le voyage reste invisible */
        if(f)L.push(Object.assign({id:v},f,{mien:false}))}
      return L},
    /* Les voyages où je suis désigné, même si leur fiche ne se lit pas en ce moment (remplacement en cours).
       Sert à décider d'effacer une copie du téléphone : sans session ou sans adresse vérifiée elle ÉCHOUE, une
       liste vide veut donc toujours dire « demandé au serveur, qui a répondu : aucun ». */
    async mesAcces(){if(!u()||!mel())throw{code:"unauthenticated"};return designe()},
    /* la fiche, en séparant refus et panne : {etat:"lue", fiche} ou {etat:"refusee"} (absente ou refusée : la base
       ne les distingue pas) ; une panne remonte */
    async etatFiche(v){if(!ici(v))return{etat:"refusee"};const f=await un(base(v));return f?{etat:"lue",fiche:f}:{etat:"refusee"}},
    async fiche(v){return ici(v)?un(base(v)):null},
    async dossier(v,c){if(!ici(v)||!nom(c))return refus();return tout(await tard(getDocsFromServer(collection(db,base(v)+"/"+c))))},
    /* un seul document de « traces » (le bateau, une de ses images : ticket 488) ; lister ce dossier les téléchargerait toutes */
    async trace(v,id){return ici(v)&&nom(id)?un(base(v)+"/traces/"+id):null},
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
      return(await donnes()).filter(a=>a.v===v).map(a=>({id:a.id,a:a.a,s:a.s,n:a.n}))},
    /* les croisières à venir où le skipper m'attend (#551), sans lien : ma propre adresse seulement. Une croisière passée
       en historique ne s'ouvre plus : sa désignation n'est pas montrée. */
    mesCroisieres:sur(async()=>{if(!mel())return[];
      const s=await tard(getDocsFromServer(query(collection(db,"attendus"),where("a","==",mel())))),R=[];
      for(const x of tout(s))if(typeof x.k==="string"&&x.k&&!await un("histoire/"+await empreinte(x.k)))R.push(x);
      return R}),
    /* tous les accès donnés : {id, v, a}, en une demande (écran « Par personne ») */
    async tousAcces(){if(!u())return refus();return donnes()},
    /* Désigner : une fiche par voyage et par adresse, au nom imposé par les règles (voyage + empreinte de
       l'adresse) ; la refaire ne change rien. {code:"adresse"} si ce n'est pas une adresse. */
    async designer(v,adresse,s,n){if(!ici(v)||!u())return refus();const a=adressePropre(adresse);if(!a)throw{code:"adresse"};
      const id=v+"_"+await empreinte(a),moi=u().uid;
      /* déjà désignée par moi : on ne touche à rien, seul changerStatut modifie un accès (#483) */
      const deja=await un("acces/"+id);if(deja&&deja.p===moi)return id;
      try{await ecrire(tx=>tx.set(at("acces/"+id),Object.assign({v,a,p:moi,s:s==="invite"?"invite":"equipier"},n?{n:String(n).slice(0,40)}:{})))}
      catch(e){/* désignée au même moment d'un autre appareil : la base refuse la réécriture */
        if(!interdit(e))throw e;const f=await un("acces/"+id);if(!f||f.p!==moi)throw e}
      return id},
    /* Changer le statut d'un accès que j'ai donné : seul ce champ (et le prénom) peut changer. */
    async changerStatut(id,s){if(typeof id!=="string"||!nom(id)||!ici(id.split("_")[0]))return refus();
      await ecrire(tx=>tx.update(at("acces/"+id),{s:s==="invite"?"invite":"equipier"}));return true},
    /* Mon statut sur un voyage où l'on m'a désigné (#483). */
    async monStatut(v){if(!u()||!mel())throw{code:"unauthenticated"};const x=tout(await tard(getDocsFromServer(mienne()))).find(a=>a.v===v);if(!x)return refus();return x.s==="invite"?"invite":"equipier"},
    /* Retirer. Le nom de la fiche commence par le voyage : la recette ne retire que sur un voyage « rec- ».
       Une fiche déjà retirée, ou celle d'un autre : la base refuse pareil, on ne sait pas les distinguer. */
    async retirerAcces(id){if(typeof id!=="string"||!nom(id)||!ici(id.split("_")[0]))return refus();
      await ecrire(tx=>tx.delete(at("acces/"+id)));return true},

    /* ---------- demandes de lecture (#535) : « lien + Google », la réponse reste au propriétaire ----------
       Une fiche par adresse, au nom imposé par les règles. La refaire ne change rien. */
    async demander(v){if(!ici(v)||!mel())return refus();const chemin=base(v)+"/demandes/"+await empreinte(mel());
      if(await un(chemin))return true;
      const n=String(u().displayName||"").trim().split(/\s+/)[0].slice(0,40);
      await ecrire(tx=>tx.set(at(chemin),Object.assign({a:mel()},n?{n}:{})));return true},
    async demandes(v){if(!ici(v)||!u())return refus();
      return tout(await tard(getDocsFromServer(collection(db,base(v)+"/demandes")))).filter(d=>typeof d.a==="string").map(d=>({id:d.id,a:d.a,n:typeof d.n==="string"?d.n.slice(0,40):""}))},
    async refuser(v,id){if(!ici(v)||!nom(id))return refus();await ecrire(tx=>tx.delete(at(base(v)+"/demandes/"+id)));return true},

    /* ---------- 5. retirer une photo (#401) ---------- */
    /* Cacher. Une personne désignée laisse d'abord son adresse au propriétaire (auteurs/, dans un envoi à part : la
       règle regarde l'état d'avant), puis signe et date à l'heure du serveur, sans rien changer d'autre. Le
       propriétaire ne laisse aucun nom. */
    async cacher(v,id,mien,col){if(!ici(v)||!nom(id)||!u())return refus();const p=at(base(v)+"/"+(col==="ajouts"?"ajouts":"photos")+"/"+id);
      if(mien){await ecrire(tx=>tx.update(p,{cachee:true,cacheePar:deleteField(),cacheeAt:deleteField()}));return true}
      const m=mel(),moi=u().uid;if(!m)return refus();
      if(!await un(base(v)+"/auteurs/"+moi))await ecrire(tx=>tx.set(at(base(v)+"/auteurs/"+moi),{a:m}));
      await ecrire(tx=>tx.update(p,{cachee:true,cacheePar:moi,cacheeAt:serverTimestamp()}));return true},
    /* annuler : la même personne, dans les dix minutes (le serveur juge) ; plus aucun nom ne reste sur la photo */
    async annulerCacher(v,id,col){if(!ici(v)||!nom(id))return refus();
      await ecrire(tx=>tx.update(at(base(v)+"/"+(col==="ajouts"?"ajouts":"photos")+"/"+id),{cachee:false,cacheePar:deleteField(),cacheeAt:deleteField()}));return true},
    /* photos cachées d'un voyage à moi : {id, par, le} et le reste de la photo */
    async cachees(v,col){if(!ici(v))return refus();
      return tout(await tard(getDocsFromServer(query(collection(db,base(v)+"/"+(col==="ajouts"?"ajouts":"photos")),where("cachee","==",true)))))},
    /* Le propriétaire décide : « effacer » ou « remettre ». La photo est relue DANS la transaction : si la demande
       n'est plus celle qu'il a vue ({par, le}), rien n'est écrit et le code est « change ». Effacer est définitif : la
       marque retraits/ part avec, elle empêche une relance d'import ou une restauration de ramener la photo. */
    async decider(v,id,vu,geste,col){if(!ici(v)||!nom(id)||!vu||(geste!=="effacer"&&geste!=="remettre"))return refus();
      const p=at(base(v)+"/"+(col==="ajouts"?"ajouts":"photos")+"/"+id);
      await ecrire(async tx=>{const s=await tx.get(p),d=s.exists()?s.data():null;
        if(!d||d.cachee!==true||(d.cacheePar||"")!==(vu.par||"")||heure(d.cacheeAt)!==(vu.le||0))throw{code:"change"};
        if(geste==="remettre")tx.update(p,{cachee:false,cacheePar:deleteField(),cacheeAt:deleteField()});
        else{tx.set(at(base(v)+"/retraits/"+id),{at:serverTimestamp()});tx.delete(p);if(col!=="ajouts")tx.delete(at(base(v)+"/grandes/"+id))}});return true},

    /* ---------- 6. suivre un voyage en direct ----------
       f.photos(liste) à chaque changement, f.acces(oui ou non) pour une personne désignée, f.erreur({code}) quand la
       base refuse (le suivi est alors mort). Rend la fonction qui arrête. Seules les réponses du serveur comptent :
       hors ligne la mémoire répond vide, ce qui ferait croire que tout a disparu. Suivre son propre accès : la base
       ne coupe pas forcément tout de suite un suivi de photos quand un accès est retiré. */
    suivre(v,mien,f){if(!ici(v)||!u()){f.erreur({code:"permission-denied"});return()=>{}}
      let mort=false;const fins=[],c=collection(db,base(v)+"/photos"),
        rate=e=>{if(mort)return;stop();f.erreur(net(e))},
        suivi=(q,g)=>{fins.push(onSnapshot(q,{includeMetadataChanges:true},s=>{if(!mort&&!s.metadata.fromCache)g(tout(s))},rate))},
        stop=()=>{mort=true;for(const x of fins.splice(0))x()};
      suivi(mien?c:query(c,where("ouverte","==",true),where("cachee","==",false)),L=>f.photos(L));
      if(!mien&&!mort)suivi(mienne(),L=>f.acces&&f.acces(L.some(a=>a.v===v)));
      return stop},

    /* ---------- 7. corrections (#404, #405) ----------
       E : [dossier | "fiche", id, données | null, "maj" (champs seuls, le document doit exister ; null efface) ?].
       attendus : [dossier | "fiche", id, {champ: valeur vue} | null (le document ne doit pas exister)]. Tout est relu
       DANS la transaction : au moindre écart, rien n'est écrit et le code est « change ». */
    async corriger(v,E,attendus){if(!ici(v)||!Array.isArray(E)||E.length>400||!E.every(l=>(l[0]==="fiche"||(nom(l[0])&&nom(l[1])))))return refus();
      const r=(c,id)=>at(c==="fiche"?base(v):base(v)+"/"+c+"/"+id);
      await ecrire(async tx=>{const A=attendus||[],lus=await Promise.all(A.map(([c,id])=>tx.get(r(c,id)))); /* ensemble : 300 lectures une à une dépassaient le délai */
        A.forEach(([,,vu],i)=>{const d=lus[i].exists()?lus[i].data():null;if(vu===null?d!==null:!d||!voyMeme(d,vu))throw{code:"change"}});
        for(const[c,id,d,mode]of E){if(d===null)tx.delete(r(c,id));else if(mode==="maj")tx.update(r(c,id),efface(d));else tx.set(r(c,id),d)}},o.delaiLot||DELAI*5);return true},

    /* ---------- 8. ajouts des personnes désignées (#406) ---------- */
    /* par jour (à l'ouverture de la journée) ou mes propres ajouts ; une personne désignée ne liste que les non cachés */
    async ajouts(v,mien,f){if(!ici(v)||!u())return refus();const W=[];if(!mien)W.push(where("cachee","==",false));
      if(f&&f.jour)W.push(where("jour","==",f.jour));if(f&&f.moi)W.push(where("par","==",u().uid));
      return tout(await tard(getDocsFromServer(query(collection(db,base(v)+"/ajouts"),...W))))},
    /* un numéro à soi : "libre", "pris" (caché par quelqu'un, ou marqué retiré) ou le document */
    async numeroAjout(v,id){if(!ici(v)||!nom(id))return refus();
      try{const m=await tard(getDocFromServer(at(base(v)+"/retraits/"+id)));if(m.exists())return"pris";
        const s=await tard(getDocFromServer(at(base(v)+"/ajouts/"+id)));return s.exists()?Object.assign({id},s.data()):"libre"}
      catch(e){if(interdit(e))return"pris";throw e}},
    /* écrire un ajout : l'adresse laissée au propriétaire d'abord (auteurs/, envoi à part), l'heure est celle du serveur */
    async ajouter(v,id,d){if(!ici(v)||!nom(id)||!u()||!mel())return refus();const moi=u().uid;
      if(!await un(base(v)+"/auteurs/"+moi))await ecrire(tx=>tx.set(at(base(v)+"/auteurs/"+moi),{a:mel()}));
      await ecrire(tx=>tx.set(at(base(v)+"/ajouts/"+id),Object.assign({},d,{par:moi,at:serverTimestamp(),cachee:false})),o.delaiLot||DELAI*5);return true},
    /* retirer le sien : la marque et la suppression dans le même envoi */
    async oterAjout(v,id){if(!ici(v)||!nom(id))return refus();
      await ecrire(tx=>{tx.set(at(base(v)+"/retraits/"+id),{at:serverTimestamp()});tx.delete(at(base(v)+"/ajouts/"+id))});return true}
  };
  /* champs vus et champs en base : absent et null confondus */
  function voyMeme(d,vu){return Object.keys(vu).every(k=>JSON.stringify(d[k]===undefined?null:d[k])===JSON.stringify(vu[k]))}
  for(const k of Object.keys(Y))if(["moi","prete","compte","surChangement","suivre"].indexOf(k)<0)Y[k]=sur(Y[k]);
  return Y}
