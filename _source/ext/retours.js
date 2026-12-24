/* ---------- retours : « Un souci ? » et erreurs de l'appli ----------
   Écrits dans le dossier « retours » du voyage, d'où ils deviennent des tickets (collecte
   quotidienne, hors de l'appli). Équipage et skipper seulement : le visiteur ne peut rien écrire.
   Hors ligne, la base garde le message et l'envoie au retour du réseau. */
const retPage=()=>$("crewP").classList.contains("on")?"équipage "+CT:$("infoP").classList.contains("on")?"infos":$("sheet").classList.contains("on")?"fiche":$("splash").classList.contains("off")?"carte":"accueil";
/* La clé du voyage et le code skipper sont aussi retirés quand ils sont recopiés seuls. */
const sansCles=t=>[TK,SKC].reduce((s,k)=>k&&k.length>5?s.split(k).join("•••"):s,String(t));
function retSend(kind,t){const d=retourDoc(kind,sansCles(t),retPage(),window.APPV,ME,now());if(!d||!ST||VIS)return false;const n=WFAILS;ST.add("retours",d);return WFAILS===n}
function openRetour(){
  if(!ST){toast("Pas encore connecté : réessaie dans un instant");return}
  let m=$("retM");
  if(!m){m=document.createElement("div");m.className="dlg";m.id="retM";m.setAttribute("role","dialog");m.setAttribute("aria-modal","true");m.setAttribute("aria-label","Un souci ou une idée");
    m.innerHTML='<div><h2>Un souci ? Une idée ?</h2><p>Ton message est transmis pour être traité, comme les erreurs de l\'appli, envoyées automatiquement. Hors ligne, il part au retour du réseau.</p><form class="frm" id="retF"><div class="addf"><label><input type="radio" name="k" value="souci" checked> Un souci</label><label><input type="radio" name="k" value="idee"> Une idée</label></div><textarea name="t" maxlength="1000" rows="4" aria-label="Ton message" placeholder="Ce qui ne va pas, ou ce qui te manque"></textarea><div class="addf"><button type="button" class="btn s" id="retX">Annuler</button><button class="btn">Envoyer</button></div></form></div>';
    document.body.appendChild(m);
    $("retX").onclick=()=>m.classList.remove("on");
    $("retF").addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.target);
      if(!String(f.get("t")||"").trim()){toast("Écris d'abord ton message");return}
      if(retSend(f.get("k"),f.get("t"))){e.target.reset();m.classList.remove("on");toast(navigator.onLine?"Merci, message envoyé":"Gardé : il partira avec le réseau",4000)}});
    addEventListener("keydown",e=>{if(e.key==="Escape"&&m.classList.contains("on")){e.stopImmediatePropagation();m.classList.remove("on")}},true)}
  m.classList.add("on");setTimeout(()=>m.querySelector("textarea").focus(),60)}
document.addEventListener("click",e=>{if(e.target.closest("[data-ret]")){e.preventDefault();openRetour()}});
/* Erreurs non rattrapées (et écrans plantés, signalés par signaleErreur) : sans rien demander.
   Celles d'avant la connexion attendent qu'elle soit là. */
const ERRQ=[];let errEt=null,errT=0;
function errFlush(){errT=0;if(!ST){errT=setTimeout(errFlush,8000);return}ERRQ.splice(0).forEach(signaleErreur)}
function signaleErreur(err){
  const m=String(err&&err.message||err||"");if(VIS||!TK||!errUtile(m))return;
  if(!ST){if(ERRQ.length<5){ERRQ.push(err);if(!errT)errT=setTimeout(errFlush,8000)}return}
  if(UNDECL)return;
  /* relu à chaque fois (un autre onglet ou l'appli installée compte aussi) ; la mémoire sert si le
     stockage est bloqué, pour qu'une erreur qui se répète ne parte qu'une fois */
  try{errEt=JSON.parse(LS.get("ion27:err"))||errEt}catch(_){}
  const n=errGate(errEt,m,new Date().toISOString().slice(0,10));if(!n)return;
  errEt=n;LS.set("ion27:err",JSON.stringify(n));
  const pile=err&&err.stack?String(err.stack).split("\n").slice(0,4).join("\n"):"";
  retSend("erreur",m+(pile?"\n"+pile:""))}
addEventListener("error",e=>signaleErreur(e.error||e.message));
addEventListener("unhandledrejection",e=>signaleErreur(e.reason));
{const v=$("spRet");if(v)v.hidden=VIS||!TK}
