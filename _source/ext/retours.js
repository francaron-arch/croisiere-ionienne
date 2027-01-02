/* ---------- retours : « Une remarque sur l'appli ? » et erreurs de l'appli ----------
   Écrits dans le dossier « retours » du voyage, d'où ils deviennent des tickets (collecte
   quotidienne, hors de l'appli). Équipage et skipper seulement : le visiteur ne peut rien écrire.
   Hors ligne, la base garde le message et l'envoie au retour du réseau. */
const retPage=()=>$("crewP").classList.contains("on")?"équipage "+CT:$("infoP").classList.contains("on")?"infos":$("sheet").classList.contains("on")?"fiche":$("splash").classList.contains("off")?"carte":"accueil";
/* La clé du voyage, celle du lien visiteur et le code skipper sont aussi retirés quand ils sont recopiés seuls. */
const sansCles=t=>[TK,SKC,(pubConf()||{}).vk,...coCles()].reduce((s,k)=>k&&k.length>5?s.split(k).join("•••"):s,String(t));
/* La fiche qui part dans la base (null : texte vide). */
const retFiche=(kind,t,j)=>retourDoc(kind,sansCles(t),retPage(),window.APPV,ME,now(),sansCles(j||""));
/* Rend la réponse de la base, ou null si rien ne peut partir (pas encore connecté, visiteur, texte vide).
   « id » : le numéro choisi par le téléphone, pour pouvoir renvoyer sans doubler (#433). La réponse porte
   « fixe » si ce numéro a bien été pris : l'ancien fb.js, qui peut servir encore un temps après une mise à
   jour (dropStale), l'ignore et en tire un au sort. */
function retSend(d,id){/* « !ST.confirme » : fb.js encore plus ancien */
  return!d||!ST||!ST.confirme||VIS?null:ST.confirme("retours",d,id)}
/* Le journal joint à un souci (#507), pris une fois : ce qui est montré est ce qui part. */
const retJournal=()=>window.DBG&&DBG.lignes?sansCles(journalRecent(DBG.lignes(),Date.now(),tagVoyage(TK||""))):"";
function retApercu(){const f=$("retF"),z=$("retJ");z.hidden=f.elements.k.value==="idee"||!f.dataset.j;z.querySelector("pre").textContent=f.dataset.j||""}
/* Les envois partis depuis cette ouverture de l'appli et sans réponse : ceux-là ne sont pas à reproposer. */
const retEnVol=new Set();
/* Chaque message reste sur le téléphone tant que la base ne l'a pas accepté (#129), tous à la fois (#348).
   « retb » était la clé du message unique d'avant : reprise à la première lecture, puis effacée. */
const retCle=()=>"ion27:retl:"+(TK||""),retCleAncienne=()=>"ion27:retb:"+(TK||"");
function retLire(){const vieux=LS.get(retCleAncienne()),f=retFile(LS.get(retCle()),vieux);
  /* stockage plein : l'ancienne clé n'est effacée qu'une fois la liste vraiment écrite */
  if(vieux){retRanger(f);if(!f.length||LS.get(retCle())===JSON.stringify(f))LS.set(retCleAncienne(),null)}
  return f}
function retRanger(f){LS.set(retCle(),f.length?JSON.stringify(f):null);if(!f.length)LS.set(retCleAncienne(),null)}
/* La fenêtre ne porte plus aucun message gardé. */
/* La réponse d'un message gardé : accepté, le téléphone l'oublie ; refusé, il reste et sera reproposé. */
function retSuivre(id,envoi,refus){retEnVol.add(id);
  envoi.then(()=>retRanger(retSans(retLire(),id)),()=>{const e=retLire().find(x=>x.id===id);
    if(e)retRanger(retAvec(retLire(),{...e,a:1}));refus()})}
const retRefus=()=>toast("Message refusé : il est gardé, rouvre « Une remarque »",6000);
/* À l'ouverture (initStore), ce qui était parti sans réponse repart tout seul, à l'identique (#433). */
function retRejouer(){if(VIS||!ST||!ST.confirme)return;
  retRejeu(retLire()).forEach(e=>{if(!retEnVol.has(e.id))retSuivre(e.id,ST.confirme("retours",e.d,e.id),retRefus)})}
function retVider(f){f.reset();f.dataset.rid=f.dataset.lu=f.dataset.neuf=f.dataset.j=""}
/* Les messages gardés autres que celui affiché ; la fenêtre dit combien attendent derrière. */
function retAutres(){const d=$("retF").dataset,id=d.neuf?"":d.rid;return retSans(retAProposer(retLire(),retEnVol),id).length}
function retCompte(){const n=retAutres(),p=$("retN");p.hidden=!n;
  p.textContent="+ "+n+(n>1?" autres messages gardés":" autre message gardé")+", après celui-ci."}
function openRetour(){
  let m=$("retM");
  if(!m){m=document.createElement("div");m.className="dlg";m.id="retM";m.setAttribute("role","dialog");m.setAttribute("aria-modal","true");m.setAttribute("aria-label","Une remarque sur l'appli");
    m.innerHTML='<div><h2 tabindex="-1">Une remarque sur l\'appli</h2><p class="reti">Une plage, un resto ? <button type="button" class="btn s sm" id="retI">Plutôt dans Idées</button></p><p class="hint2" id="retN" hidden></p><form class="frm" id="retF"><div class="retk"><label><input type="radio" name="k" value="souci" checked> Ça ne marche pas</label><label><input type="radio" name="k" value="idee"> Il manque, ou je ne trouve pas</label></div><textarea name="t" maxlength="1000" rows="4" aria-label="Ton message" placeholder="Ce qui ne va pas, ou ce qui te manque"></textarea><p class="hint2">Tes messages et les erreurs partent avec ton prénom, un souci avec le journal des 10 dernières minutes. Les autres équipiers ne peuvent pas les lire. Ceux qui réparent l\'appli les lisent, les gardent et en font des tickets sans le prénom. Hors ligne : envoi au retour du réseau.</p><div class="addf"><button type="button" class="btn s" id="retX">Annuler</button><button class="btn">Envoyer</button></div><details id="retJ"><summary>Voir le journal joint</summary><pre></pre></details></form></div>';
    document.body.appendChild(m);
    /* « Annuler » abandonne : ni la fenêtre ni le téléphone ne gardent le texte. Toucher à côté, lui, le garde. */
    $("retX").onclick=()=>{const f=$("retF");if(!f.dataset.neuf)retRanger(retSans(retLire(),f.dataset.rid));retVider(f);m.classList.remove("on")};
    /* zone vidée à la main : ce qui s'écrit ensuite est un autre message, qui ne remplace pas celui repris */
    $("retF").t.addEventListener("input",e=>{if(!e.target.value.trim()&&e.target.form.dataset.neuf!=="1"){e.target.form.dataset.neuf="1";e.target.form.dataset.j=retJournal();retApercu()}});
    $("retF").addEventListener("change",e=>{if(e.target.name==="k")retApercu()});
    $("retI").onclick=()=>retIdees(m);
    $("retF").addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.target);
      if(!String(f.get("t")||"").trim()){toast("Écris d'abord ton message");return}
      const d=e.target.dataset;
      /* la fenêtre était déjà ouverte dans un autre onglet, qui a envoyé ou annulé ce message : rien à doubler */
      if(!d.neuf&&d.rid&&e.target.t.value===d.lu&&!retLire().some(x=>x.id===d.rid)){retVider(e.target);retCompte();toast("Ce message n'est plus à envoyer : il est déjà parti ou annulé",6000);return}
      /* un message repris de la liste garde son numéro : le renvoyer le remplace, sans doubler */
      const k=f.get("k"),t=String(f.get("t")),repris=d.neuf?"":d.rid,id=retNumero(repris,now().toString(36)+Math.random().toString(36).slice(2,6)),
        j=k==="idee"?"":d.j||"",fiche=retFiche(k,t,j),envoi=retSend(fiche,id),
        fermer=()=>{retVider(e.target);m.classList.remove("on")},
        garder=(a,doc)=>retRanger(retAvec(retSans(retLire(),repris===id?"":repris),{id,k,t,a,j,...(doc?{d:doc}:{})}));
      if(!envoi){if(VIS)return;garder(1);fermer();toast("Pas encore connecté : message gardé, rouvre « Une remarque » pour l'envoyer",6000);return}
      garder(0,envoi.fixe?fiche:null);
      retSuivre(id,envoi,()=>{retCompte();retRefus()});
      fermer();const n=retAutres();
      toast((navigator.onLine?"Merci, message envoyé":"Gardé : il partira avec le réseau")+(n?". Il en reste "+n+" : rouvre « Une remarque »":""),n?6000:4000)});
    /* toucher à côté ferme ; le texte commencé reste pour la prochaine ouverture */
    m.addEventListener("click",e=>{if(e.target===m)m.classList.remove("on")});
    addEventListener("keydown",e=>{if(e.key==="Escape"&&m.classList.contains("on")){e.stopImmediatePropagation();m.classList.remove("on")}},true)}
  /* pas de clavier ouvert d'office : on lit d'abord la phrase sur Idées et l'annonce (#177) */
  const f=$("retF");
  /* le message affiché a pu partir depuis un autre onglet : ne pas le proposer une seconde fois */
  if(f.dataset.rid&&!retLire().some(e=>e.id===f.dataset.rid)){if(f.elements.t.value===f.dataset.lu)retVider(f);else f.dataset.rid=""}
  /* un texte déjà dans la fenêtre passe devant ; sinon le plus ancien message gardé */
  if(!f.elements.t.value){const b=retAProposer(retLire(),retEnVol)[0];retVider(f);if(b){f.dataset.rid=b.id;f.dataset.lu=b.t;
    /* a = 0 sans fiche, gardé par une version d'avant : l'appli a été fermée avant la réponse, on ne sait pas
       s'il est parti (les autres repartent seuls, retRejouer) */
    f.elements.t.value=b.t;f.elements.k.value=b.k;if(!b.a)toast("Envoi non confirmé : renvoie-le s'il n'est pas parti",6000)}}
  /* un message gardé, ou un texte commencé, garde son journal d'origine ; un message neuf prend celui de maintenant */
  const gardee=!f.dataset.neuf&&retLire().find(e=>e.id===f.dataset.rid);
  f.dataset.j=gardee&&gardee.k!=="idee"?gardee.j||"":(f.elements.t.value.trim()&&f.dataset.j)||retJournal();$("retJ").open=false;retApercu();
  retCompte();
  m.classList.add("on");setTimeout(()=>m.querySelector("h2").focus({preventScroll:true}),60)}
/* « Plutôt dans Idées » : la fenêtre se cache sans être vidée, le texte commencé reste pour la prochaine
   ouverture. Depuis l'accueil, fermer le panneau y ramène (FROMHOME) ; depuis Équipage, on change de
   rubrique, après confirmation si une saisie du panneau allait être perdue (#165). */
function retIdees(m){
  const dansEquipage=$("crewP").classList.contains("on");
  if(dansEquipage&&!quitPanel($("crewP")))return;
  m.classList.remove("on");
  if(dansEquipage){CT="ideas";SEC.game=null;SEC.rub="";renderCrew();$("crewP").scrollTop=0;return}
  const accueil=!$("splash").classList.contains("off");
  if(accueil)enter();openCrew("ideas");if(accueil)FROMHOME="crew"}
document.addEventListener("click",e=>{if(e.target.closest("[data-ret]")){e.preventDefault();openRetour()}});
/* Erreurs non rattrapées (et écrans plantés, signalés par signaleErreur) : sans rien demander.
   Celles d'avant la connexion attendent qu'elle soit là. */
const ERRQ=[];let errEt=null,errT=0;
function errFlush(){errT=0;if(!ST){errT=setTimeout(errFlush,8000);return}ERRQ.splice(0).forEach(x=>signaleErreur(...x))}
function signaleErreur(err,j){
  const m=String(err&&err.message||err||"");if(VIS||!TK||!errUtile(m))return;
  if(j===undefined)j=retJournal(); /* celui du moment de l'erreur, même si elle attend la connexion */
  if(!ST){if(ERRQ.length<5){ERRQ.push([err,j]);if(!errT)errT=setTimeout(errFlush,8000)}return}
  if(UNDECL)return;
  /* relu à chaque fois (un autre onglet ou l'appli installée compte aussi) ; la mémoire sert si le
     stockage est bloqué, pour qu'une erreur qui se répète ne parte qu'une fois */
  try{errEt=JSON.parse(LS.get("ion27:err"))||errEt}catch(_){}
  const n=errGate(errEt,m,jourLocal(new Date()));if(!n)return;
  errEt=n;LS.set("ion27:err",JSON.stringify(n));
  const pile=err&&err.stack?String(err.stack).split("\n").slice(0,4).join("\n"):"";
  const envoi=retSend(retFiche("erreur",m+(pile?"\n"+pile:""),j));if(envoi)envoi.catch(()=>{})} /* envoi automatique : un refus reste muet (#129) */
addEventListener("error",e=>signaleErreur(e.error||e.message));
addEventListener("unhandledrejection",e=>signaleErreur(e.reason));
{const v=$("spRet");if(v)v.hidden=VIS||!TK}
