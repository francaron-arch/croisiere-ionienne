//~ Voyages passés (3.0, tickets 401 à 403) : règles pures de « retirer », « partager » et « garder ». Testées par unit.js.
//~ Sommaire : retirer (heure, délai, issue d'un geste) · adresse · lien · copie du téléphone (état, que faire après une réponse).
/* Ni écran, ni base, ni téléphone. Que des déclarations « function » (voir voyage-format.js). */

/* ---------- retirer une photo ---------- */
/* une heure venue de la base (objet Timestamp) ou de la base en mémoire (nombre) → millisecondes, 0 si illisible */
function voyHeure(x){return x&&typeof x.toMillis==="function"?x.toMillis():typeof x==="number"&&x>0&&isFinite(x)?x:0}
/* Le serveur accepte « Annuler » dix minutes ; on ne le propose qu'un peu moins, pour ne pas promettre à tort. */
function voyDelaiAnnuler(){return 570000}
function voyAnnulable(t,maintenant){return maintenant-t>=0&&maintenant-t<voyDelaiAnnuler()}
/* les photos retirées, demandes des personnes d'abord, la plus ancienne en tête */
function voyRetirees(L){return L.filter(p=>p.cachee).sort((a,b)=>(a.par?0:1)-(b.par?0:1)||(a.le||0)-(b.le||0)||(a.id<b.id?-1:1))}
/* Ce qu'on sait après une ÉCRITURE ratée. « inconnu » : elle est peut-être passée (réponse perdue) ; l'écran relit
   avant de dire quoi que ce soit, et ne dit jamais « rien n'a changé ». */
function voyIssue(e){const c=e&&e.code;return c==="timeout"||c==="unavailable"||c==="deadline-exceeded"||c==="aborted"?"inconnu":
  c==="permission-denied"||c==="not-found"||c==="unauthenticated"?"refus":c==="change"?"change":c==="adresse"?"adresse":c==="resource-exhausted"?"quota":"panne"}

/* ---------- adresse ----------
   {a : l'adresse telle que les règles la veulent (minuscules, sans espace) ou "", doute : une correction proposée}.
   Même forme que adressePropre (fb/voyages.js) : l'essai partager-emu.mjs vérifie qu'elles sont d'accord. */
function voyAdresse(t){const s=typeof t==="string"?t.trim().toLowerCase():"";
  if(!s||s.length>254||!/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s)||s.includes(".."))return{a:"",doute:""};
  const[nom,dom]=s.split("@"),faux={"gmial.com":"gmail.com","gmal.com":"gmail.com","gmai.com":"gmail.com","gamil.com":"gmail.com","gmaill.com":"gmail.com","gmail.con":"gmail.com","gmail.co":"gmail.com","gmail.cm":"gmail.com","gmail.fr":"gmail.com",
    "hotmial.com":"hotmail.com","hotmail.con":"hotmail.com","outlok.com":"outlook.com","outlook.con":"outlook.com","yaho.fr":"yahoo.fr","yahou.fr":"yahoo.fr","orange.f":"orange.fr","wanado.fr":"wanadoo.fr"};
  return{a:s,doute:Object.prototype.hasOwnProperty.call(faux,dom)?nom+"@"+faux[dom]:""}}
/* tous les accès donnés → [{a, voyages: {v: id de l'accès}}], une ligne par personne, par ordre alphabétique */
function voyParPersonne(L){const P={};for(const x of Array.isArray(L)?L:[]){if(!x||typeof x.a!=="string"||typeof x.v!=="string")continue;
    const k="a:"+x.a;(P[k]=P[k]||{a:x.a,voyages:{}}).voyages[x.v]=x.id}
  return Object.keys(P).sort().map(k=>P[k])}

/* ---------- lien direct ----------
   « …#voy?v=<voyage> ». Après le « # », rien ne part au serveur du site. La forme « ?v= » est voulue : le journal
   technique de l'appli masque déjà ce qui suit (app.html), et elle n'est pas prise pour un lien visiteur (« #v= »).
   Un tiret y arrêterait le masque : il s'écrit « Z » dans le lien (un identifiant n'a pas de majuscule). */
function voyLien(base,id){return base+"#voy?v="+id.replace(/-/g,"Z")}
/* la fin de l'adresse → l'identifiant du voyage, "" si ce n'est pas un tel lien */
function voyLienId(hash){const m=/^#voy\?v=([a-z0-9][a-z0-9Z]{0,39})$/.exec(String(hash||""));return m?m[1].replace(/Z/g,"-"):""}
/* ce que le skipper envoie : ni titre, ni date, ni lieu, le message peut être transféré à n'importe qui */
function voyMessage(lien){return"Un voyage en mer à relire. Connecte-toi avec Google, avec l'adresse que tu m'as donnée : "+lien}

/* ---------- copie du téléphone ----------
   Une image gardée s'appelle « compte/voyage/photo/empreinte ». Complet se calcule sur ce qui est vraiment là. */
function voyCleImage(uid,v,p){return uid+"/"+v+"/"+p.id+"/"+(p.src||"0")}
/* photos : celles du voyage ; cles : noms des images présentes → {total, la, manque, enTrop: [noms à ôter]} */
function voyCopieEtat(uid,v,photos,cles){const voulu={},la={};for(const p of photos)voulu[voyCleImage(uid,v,p)]=1;
  const enTrop=[];for(const c of cles)if(voulu[c])la[c]=1;else enTrop.push(c);
  const n=Object.keys(la).length;return{total:photos.length,la:n,manque:photos.length-n,enTrop}}
/* poids à lire, en octets : ce que la photo annonce, sinon une grande image ordinaire */
function voyPoidsPhotos(L){let n=0;for(const p of L)n+=p.po||230000;return n}
/* Que faire d'une copie quand le serveur ne donne pas le voyage ? Dans le doute, elle reste.
   o : {mien : copie du propriétaire, etat : "lue" | "refusee" | "" (pas de réponse), fiche : son état si elle est lue,
        acces : true | false | null (pas de réponse), meme : même compte avant et après}
   « effacer » : le serveur a répondu que l'accès n'existe plus, ou le propriétaire a effacé le voyage ;
   « ferme » : l'accès est là, le voyage est en cours de remplacement ; « garder » : on ne sait pas.
   Pour le propriétaire, une fiche absente ne prouve rien : sa copie peut être la dernière. */
function voyCopieSort(o){if(!o.meme)return"garder";
  if(o.mien)return o.etat==="lue"&&o.fiche==="retire"?"effacer":"garder";
  if(o.etat!=="refusee")return"garder";
  return o.acces===false?"effacer":o.acces===true?"ferme":"garder"}

/* ---------- qui a accès (#483) ----------
   La liste montrée aux personnes désignées : des prénoms et des statuts, jamais d'adresse. Sans statut (accès
   donné avant les statuts) : équipier. */
const voyStatut=s=>s==="invite"?"invite":"equipier";
const voyPrenom=n=>String(typeof n==="string"?n:"").replace(/[<>\n\r]/g," ").replace(/\S+@\S+/g,"").trim().slice(0,40).trim();
function voyQui(L,v){return voyQuiNet({l:(Array.isArray(L)?L:[]).filter(x=>x&&x.v===v)})}
/* garde : rend null quand il n'y a rien de lisible (et non une liste vide) */
function voyQuiNet(d,garde){if(!d||!Array.isArray(d.l))return garde?null:[];
  return d.l.filter(x=>x&&typeof x==="object").slice(0,200).map(x=>({n:voyPrenom(x.n),s:voyStatut(x.s)}))
    .sort((a,b)=>a.s!==b.s?(a.s<b.s?-1:1):a.n<b.n?-1:a.n>b.n?1:0)}

/* ---------- album chiffré (#512) ---------- */
/* seul un lien Google Photos est accepté, à l'écriture comme à la lecture : il finit dans un lien à toucher */
const albumOk=u=>typeof u==="string"&&u.length<=400&&/^https:\/\/(photos\.app\.goo\.gl|photos\.google\.com)\/[A-Za-z0-9_\-\/?=&%.]+$/.test(u);
const b64=o=>{let s="";for(const c of new Uint8Array(o))s+=String.fromCharCode(c);return btoa(s)};
const d64=t=>Uint8Array.from(atob(String(t)),c=>c.charCodeAt(0));
/* une clé et un vecteur neufs à chaque enregistrement */
async function albumFerme(url){const k=crypto.getRandomValues(new Uint8Array(32)),iv=crypto.getRandomValues(new Uint8Array(12)),
  cle=await crypto.subtle.importKey("raw",k,"AES-GCM",false,["encrypt"]);
  return{lien:{c:b64(await crypto.subtle.encrypt({name:"AES-GCM",iv},cle,new TextEncoder().encode(url))),iv:b64(iv)},cle:{k:b64(k)}}}
/* null : clé absente ou autre, texte abîmé, ou lien qui n'est pas un album */
async function albumOuvre(lien,k){try{if(!lien||!k)return null;
    const cle=await crypto.subtle.importKey("raw",d64(k.k),"AES-GCM",false,["decrypt"]),
      u=new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:d64(lien.iv)},cle,d64(lien.c)));
    return albumOk(u)?u:null}catch(_){return null}}
