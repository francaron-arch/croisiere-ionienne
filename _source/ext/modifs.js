//~ Programme modifié (#275) : écriture datée du skipper, pastille d'accueil et ligne sur la journée.
/* Toute écriture du skipper dans prog ou days passe par progSet (un test le vérifie) : la date n'est
   posée que si quelque chose change vraiment par rapport à ce qui est affiché. */
function progAffiche(c,id){if(c==="prog")return BY[id]||PROG[id];const d=DAY[id];
  return d&&packDay({t:d.t,tl:d.tl.filter(r=>r[0].trim()||r[1].trim()).map(r=>[r[0].trim(),r[1].trim()]),seq:seqOf(d)})}
function progSet(c,id,patch){
  if(majUtile(progAffiche(c,id),patch)){const t=now();patch={...patch,maj:t};majNoter([c+":"+id+":"+t])}
  ST.set(c,id,patch,true)}
/* Remplace le document d'une journée en une seule écriture : sans contenu, « Revenir au programme d'origine »
   (seule la date reste). Avec contenu : « Rester une nuit de plus » et son retour (#696), sans fusion, pour qu'un
   ancien `reste` ne se mélange pas au nouveau. */
function progRetour(id,doc){const t=now();majNoter(["days:"+id+":"+t]);ST.set("days",id,{...doc,maj:t})}

/* Ce que ce téléphone a déjà vu. Rien n'est signalé avant que la liste existe : elle est créée à la
   première visite, quand le programme est confirmé. En aperçu visiteur, rien n'est gardé. */
/* des fonctions et pas des constantes : le visiteur s'en sert avant que ce fichier soit lu */
function majKey(){return"ion27:vumaj:"+(TK||VK)}
function majVus(){try{const v=JSON.parse(LS.get(majKey()));return Array.isArray(v)?v:null}catch(_){return null}}
function majNoter(cles){const v=majVus();if(v&&!APERCU)LS.set(majKey(),JSON.stringify([...new Set([...v,...cles])]))}
/* programme confirmé : crée la liste la première fois, puis oublie les changements remplacés depuis */
function majRecu(){if(APERCU)return;const K=majCles(PROG,DAYO).map(x=>x.k),v=majVus();
  LS.set(majKey(),JSON.stringify(v?v.filter(k=>K.includes(k)):K))}

/* changements à montrer, chacun avec sa journée */
function majListe(){const v=majVus();if(!v||APERCU||PHASE()==="after")return[];
  const seqs=src=>Object.fromEntries(Object.entries(src).map(([k,d])=>[k,d.seq||d.stops]));
  return majNonVues(majCles(PROG,DAYO),v,now()).map(x=>{if(x.c==="days")return{...x,jour:x.id};
    const o=STOPS0.concat(POIS0).find(s=>s.id===x.id),base=Object.fromEntries(DAYS0.map(d=>[d.id,d.seq||d.stops]));
    return{...x,jour:jourSpot(x.id,[Object.fromEntries(DAYS.map(d=>[d.id,seqOf(d)])),seqs(DAYO),seqs(LONGD),seqs(applyProg.long0||{}) /* option longue d'origine : un spot supprimé n'est plus dans LONGD */,base],[(PROG[x.id]||{}).day,o&&o.day])}})}
/* ligne de la carte d'une journée */
function majLigne(jour){const L=majListe().filter(x=>x.jour===jour);
  return L.length?'<div class="majl"><span>📝 Programme modifié '+quandMaj(L[0].at,now())+'</span><button data-majok="'+jour+'">OK, vu</button></div>':""}
function majVu(jour){majNoter(majListe().filter(x=>x.jour===jour).map(x=>x.k));majRendu();renderCards(null,true)}
/* pastille de l'accueil : hors de la rangée « à faire », pour ne déplacer aucun bouton. Visiteur compris. */
function majRendu(){const B=$("majH");if(!B)return;const L=majListe(),x=L[0];
  const h=x?'<button class="majb" data-majjour="'+esc(x.jour)+'">📝 Programme modifié '+quandMaj(x.at,now())+' ›</button>':"";
  if(B.innerHTML!==h)B.innerHTML=h}
$("majH").addEventListener("click",e=>{const b=e.target.closest("[data-majjour]");if(!b)return;const j=b.dataset.majjour;if(!DAY[j]){majVu(j);return} /* journée introuvable : le toucher suffit à retirer la pastille */
  $("goB").click();setDay(j)});
