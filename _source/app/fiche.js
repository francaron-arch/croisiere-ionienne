//~ Fiche d’une escale.
/* ---------- fiche ---------- */
function miniMap(o){const span=o.span||3,w=400,h=230,s=w/span,bb=o.path?[(Math.min(...o.path.map(q=>q[0]))+Math.max(...o.path.map(q=>q[0])))/2,(Math.min(...o.path.map(q=>q[1]))+Math.max(...o.path.map(q=>q[1])))/2]:[o.la,o.lo],c=P(bb[0],bb[1]),M=(la,lo)=>{const q=P(la,lo);return[((q[0]-c[0])*s+w/2),((q[1]-c[1])*s+h/2)]},pd=pts=>pts.map((p,i)=>(i?"L":"M")+M(p[0],p[1]).map(v=>v.toFixed(1)).join(" ")).join("");
  let g='<rect width="'+w+'" height="'+h+'" style="fill:var(--sea)"/>'+LAND.map(r=>'<path class="landp" d="'+pd(r)+'Z"/>').join("");
  RK().forEach(k=>{if(k[0]==="L"&&!S.long&&o.day!=="long")return;g+='<path class="rt ln'+(k[0]==="L"||horsProg(k)||SYN.has(k)?" dash":"")+'" style="stroke:'+segCol(k)+'" d="'+pd(ROUTES[k])+'"/>'});
  if(o.path)g+='<path d="'+pd(o.path)+'" style="fill:none;stroke:var(--halo);stroke-width:7;stroke-linecap:round;stroke-linejoin:round;opacity:.85"/><path d="'+pd(o.path)+'" style="fill:none;stroke:'+OCH+';stroke-width:3.6;stroke-dasharray:.1 7;stroke-linecap:round;stroke-linejoin:round"/>';
  ALL.forEach(t=>{if(t.day==="long"&&!S.long&&o.day!=="long")return;if(isAct(t)&&t.id!==o.id&&t.near!==o.id&&!(isAct(o)&&t.near===o.near))return;const q=M(t.la,t.lo);if(q[0]<8||q[0]>w-8||q[1]<8||q[1]>h-8)return;const cur=t.id===o.id,col=stopCol(t);
    if(isAct(t)){const r=cur?12:8;g+='<rect x="'+(q[0]-r*.78)+'" y="'+(q[1]-r*.78)+'" width="'+r*1.56+'" height="'+r*1.56+'" rx="'+r*.28+'" transform="rotate(45 '+q[0]+' '+q[1]+')" style="fill:'+OCH+';stroke:#fff;stroke-width:2"/>'+(cur?'<path d="'+IC[TY[t.type].i]+'" transform="translate('+(q[0]-r*.65)+' '+(q[1]-r*.65)+') scale('+(r*1.3/24)+')" style="fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke"/>':'')}
    else{const r=cur?13:9,f=t.type==="bain"?"var(--bg)":col,sk=t.type==="bain"?col:"#fff";g+=(cur?'<circle cx="'+q[0]+'" cy="'+q[1]+'" r="21" style="fill:none;stroke:'+col+';stroke-width:2;stroke-dasharray:3 3"/>':'')+((t.type==="port"||t.type==="base")?'<rect x="'+(q[0]-r)+'" y="'+(q[1]-r)+'" width="'+2*r+'" height="'+2*r+'" rx="'+r*.42+'" style="fill:'+f+';stroke:'+sk+';stroke-width:2"/>':'<circle cx="'+q[0]+'" cy="'+q[1]+'" r="'+r+'" style="fill:'+f+';stroke:'+sk+';stroke-width:2.4"/>')+'<path d="'+IC[TY[t.type].i]+'" transform="translate('+(q[0]-r*.71)+' '+(q[1]-r*.71)+') scale('+(r*1.42/24)+')" style="fill:none;stroke:'+(t.type==="bain"?col:"#fff")+';stroke-width:2;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke"/>'}
    if(cur||!isAct(t)||isAct(o)===false){const nm=t.short||t.name;g+='<text x="'+(q[0]+(cur?18:13))+'" y="'+(q[1]+4)+'" font-size="'+(cur?14:11.5)+'" font-weight="800" style="fill:var(--ink);paint-order:stroke;stroke:var(--halo);stroke-width:3.5px;stroke-linejoin:round;font-family:var(--fh)">'+esc(nm)+'</text>'}});
  const sb=span>=4?1:.5;g+='<g font-size="12" font-weight="800" style="fill:var(--ink)"><text x="'+(w-12)+'" y="20" text-anchor="end">N ↑</text><rect x="8" y="'+(h-28)+'" width="'+(sb*s+18)+'" height="22" rx="6" style="fill:var(--bg);opacity:.9"/><path d="M17 '+(h-12)+'h'+(sb*s)+'" style="stroke:var(--ink);stroke-width:2"/><text x="17" y="'+(h-15)+'">'+String(sb).replace(".",",")+' MN</text></g>';
  return'<div class="mmap"><svg viewBox="0 0 '+w+' '+h+'" aria-label="Zoom sur les environs">'+g+'</svg><div><span>'+o.la.toFixed(4)+' N, '+o.lo.toFixed(4)+' E</span><a href="'+osm(o.la,o.lo)+'" target="_blank" rel="noopener">Carte marine OpenSeaMap ↗</a></div></div>'}
/* « Le bon plan » : la mention suit le réseau sans redessiner la fiche (#378) */
const BPOFF="Pour ouvrir un lien, il faut du réseau.";
["online","offline"].forEach(t=>addEventListener(t,()=>{const n=$("bpOff");if(!n)return;const off=navigator.onLine===false;n.hidden=!off;n.textContent=off?BPOFF:""}));
function openSheet(id,quiet){if(typeof spotEnCours==="function"&&spotEnCours())return;const o=sansRando(BY[id]);if(!o)return;S.sheetId=id;S.editing=false;EDR=null;DED=null;const c=stopCol(o),ph=img(o.ph);
  let h='<div style="'+cvar(c)+'"><figure class="hero2">'+(ph?'<img src="'+ph+'" alt="'+esc(phm(o.ph).c)+'" data-zoom tabindex="0" role="button"><figcaption>'+esc(phm(o.ph).c)+' · photo <a href="'+phm(o.ph).u+'" target="_blank" rel="noopener">'+esc(phm(o.ph).a)+' ↗</a></figcaption>':'<div class="im" style="position:absolute;inset:0"><div class="noph">'+ico(TY[o.type].i)+'</div></div>')+'</figure><div class="sb">'+skTop(id);
  const A=isAct(o);h+='<div class="badges"><span class="bdg c">'+ico(TY[o.type].i)+' '+esc(TY[o.type].l)+'</span>'+(o.star?'<span class="bdg" style="background:#ffd23f;color:#3b2a00">★ Incontournable</span>':'')+(o.when?'<span class="bdg">'+esc(o.when)+'</span>':'')+(o.day==="long"?'<span class="bdg" style="color:'+LONGC+'">Option longue</span>':'')+'</div><h2 id="shT">'+esc(o.name)+'</h2><p class="lead">'+esc(o.pitch)+'</p>'+envyBlock(o)+checkBlock(o)+shelterBlock(o);
  if(A){const f=[["Durée",o.dur],["Distance",o.dist],["Dénivelé",o.dplus],["Niveau",o.lvl]].filter(x=>x[1]);if(f.length)h+='<div class="facts">'+f.map(x=>'<div><b'+(x[0]==="Niveau"?' class="lv-'+x[1]+'"':'')+'>'+esc(x[1])+'</b><span>'+x[0]+'</span></div>').join("")+'</div>'}
  h+='<p>'+esc(o.desc)+'</p>';
  const an=A?[]:actsNear(o);if(an.length)h+='<h3 class="sec">À faire à terre</h3><div class="todo">'+an.map(a=>'<button data-open="'+a.id+'"><span class="k">'+ico(TY[a.type].i)+'</span><div><b>'+(a.star?"★ ":"")+esc(a.name)+'</b><span>'+esc([a.when,sansRando(a).dur,sansRando(a).lvl].filter(Boolean).join(" · "))+'</span></div></button>').join("")+'</div>';
  const row=(k,t,v,w,f=esc)=>v?'<div'+(w?' class="w"':'')+'><span class="k">'+k+'</span><div><b>'+esc(t)+'</b>'+f(v)+'</div></div>':'';
  /* « Le bon plan » peut porter le lien d'une idée : échappé morceau par morceau, seules les adresses https deviennent des liens (#336) */
  /* sans réseau, un lien ne s'ouvrira pas : la ligne sous le texte le dit (#378), vide et cachée en ligne */
  const liens=v=>{const m=morceauxLiens(v);return m.map(([x,u])=>u?'<a href="'+esc(x)+'" target="_blank" rel="noopener">'+esc(x)+'</a>':esc(x)).join("")+
    (m.some(x=>x[1])?'<p id="bpOff" class="hint2" role="status"'+(navigator.onLine===false?'>'+BPOFF:' hidden>')+'</p>':'')};
  h+='<div class="kv">'+row(ico("anchor"),"Mouillage & fonds",o.moor)+row(ico("bag"),"Sur place",o.serv)+row(ico("walk"),"Départ",o.from)+row("✓","À prévoir",o.need)+row("★","Le bon plan",o.tip,0,liens)+row("!","À vérifier",o.warn,1)+(o.moor?row("i","Rappel",'Indications à recouper avec la carte marine et le pilote côtier.'):'')+(A&&o.path?row("i","Tracé",'Indicatif, pour situer la balade : suivre le balisage sur place ou une appli de rando.'):'')+'</div>';
  if(A&&BY[o.near])h+='<div class="nav2" style="margin-top:0"><button data-open="'+o.near+'">'+ico(TY[BY[o.near].type].i)+' Depuis : '+esc(BY[o.near].short)+'</button></div>';
  h+=navBtns(o);
  h+=notesBlock(o);
  h+=ideasHere(o);
  h+=miniMap(o);
  const L=S.list.filter(x=>x.k==="st").map(x=>x.id),i=L.indexOf(id);
  if(i>=0&&L.length>1){const pv=L[i-1],nx=L[i+1];h+='<div class="nav2">'+(pv?'<button data-open="'+pv+'">‹ '+esc(BY[pv].short)+'</button>':'')+(nx?'<button data-open="'+nx+'">'+esc(BY[nx].short)+' ›</button>':'')+'</div>'}
  $("shB").innerHTML=h+retireRow(o)+'</div></div>';$("sheet").classList.add("on");$("scrim").classList.add("on");
  if(quiet)return;usage("escale"); /* fiche redessinée parce qu'une donnée arrive : la lecture ne bouge pas */
  $("sheet").scrollTop=0;
  const j=S.list.findIndex(x=>x.id===id);if(j>=0&&j!==S.act){if(!VUEON)jumpTo(j);activate(j)}else if(j<0){S.sel=id;goV(stopView(id))}else if(desk())goV(curView())
  setTimeout(()=>$("shX").focus({preventScroll:true}),60)}
function closeSheet(){S.editing=false;EDR=null;DED=null;S.sheetId=null;if(!$("sheet").classList.contains("on"))return;xpFerme();$("sheet").classList.remove("on");if(!$("infoP").classList.contains("on")&&!$("crewP").classList.contains("on"))$("scrim").classList.remove("on");if(desk()&&!S.touched)goV(curView())}
$("shX").onclick=closeSheet;
$("shB").addEventListener("click",e=>{if(onSheetEdit(e))return;const b=e.target.closest("[data-open]");if(b)openSheet(b.dataset.open)});
{let y0=null;$("sheet").addEventListener("touchstart",e=>{y0=$("sheet").scrollTop<=0&&!S.editing?e.touches[0].clientY:null},{passive:true});$("sheet").addEventListener("touchend",e=>{if(y0!==null&&e.changedTouches[0].clientY-y0>110&&!xpRetour())closeSheet();y0=null},{passive:true})}

