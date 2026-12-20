import re
src='/home/claude/carte3/template.html';s=open(src,encoding='utf-8').read()
def rep(a,b,cnt=1):
    global s
    n=s.count(a);assert n==cnt,(n,a[:100]);s=s.replace(a,b)
# --- données mutables
rep('const DAYS=[\n','const DAYS0=[\n')
rep('const DAY=Object.fromEntries(DAYS.map(d=>[d.id,d]));','let DAYS=[],DAY={},PROG={},DAYO={},USED=new Set(),TOT=0,TOTL=0;const SYN=new Set();const NAV_T=["nuit","port","bain","base"],ACT_T=["rando","visite","vue"];')
rep('const STOPS=[\n','const STOPS0=[\n')
rep('const POIS=[\n','const POIS0=[\n')
rep('const ALL=[...STOPS,...POIS],BY=Object.fromEntries(ALL.map(o=>[o.id,o]));','let STOPS=[],POIS=[],ALL=[],BY={};')
rep('const W_MAIN=[','let W_MAIN=[')
rep('const W_LONG=W_MAIN','let W_LONG=W_MAIN')
m=re.search(r'const TOT=DAYS\.reduce\([^\n]*\n',s);assert m;s=s[:m.start()]+s[m.end():]
m=re.search(r'const TOTL=TOT-[^\n]*\n',s);assert m;s=s[:m.start()]+s[m.end():]
rep('/* ---------- carte : base ---------- */','const RK=()=>Object.keys(ROUTES).filter(k=>USED.has(k));\napplyProg();\n/* ---------- carte : base ---------- */')
# --- routes
m=re.search(r'\$\("rtG"\)\.innerHTML=Object\.keys\(ROUTES\)\.map\([^\n]*\n',s);assert m;s=s[:m.start()]+'drawRoutes();\n'+s[m.end():]
rep('const visKeys=()=>Object.keys(ROUTES).filter(','const visKeys=()=>RK().filter(')
rep('if(ppn>11)Object.keys(ROUTES).forEach(','if(ppn>11)RK().forEach(')
rep('  Object.keys(ROUTES).forEach(k=>{if(k[0]==="L"&&!S.long&&o.day!=="long")return;','  RK().forEach(k=>{if(k[0]==="L"&&!S.long&&o.day!=="long")return;')
rep("g+='<path class=\"rt ln'+(k[0]===\"L\"||k===\"sam1\"?\" dash\":\"\")+'\"","g+='<path class=\"rt ln'+(k[0]===\"L\"||k===\"sam1\"||SYN.has(k)?\" dash\":\"\")+'\"")
# --- photos
rep('const img=k=>k&&PHOTOS[k]?PHOTOS[k]:"";','const img=k=>!k?"":PHOTOS[k]||(/^https:\\/\\//.test(k)?k:"");const phm=k=>PH[k]||{c:"",a:"",u:k};')
n=s.count('PH[o.ph]');s=s.replace('PH[o.ph]','phm(o.ph)');print('PH[o.ph]',n)
n=s.count('PH[d.ph]');s=s.replace('PH[d.ph]','phm(d.ph)');print('PH[d.ph]',n)
rep("+(ph?'<span class=\"cred\">© '+esc(phm(o.ph).a)+'</span>':'')","+(ph&&phm(o.ph).a?'<span class=\"cred\">© '+esc(phm(o.ph).a)+'</span>':'')")
# --- cartes sans vol, journées modifiables
rep('function renderCards(focusId){','function renderCards(focusId,noFly){')
rep('let i=focusId?S.list.findIndex(x=>x.id===focusId):0;if(i<0)i=0;jumpTo(i);activate(i)}','let i=focusId?S.list.findIndex(x=>x.id===focusId):0;if(i<0)i=0;jumpTo(i);activate(i,noFly)}')
rep("+(LONGD[d.id]?longToggle(","+(ISSK&&!(S.long&&LONGD[d.id])?'<button class=\"btn sm skd\" data-eday=\"'+d.id+'\" style=\"margin-top:8px\">✎ Modifier la journée</button>':'')+(LONGD[d.id]?longToggle(")
rep('  const dy=e.target.closest("[data-day]");if(dy){setDay(dy.dataset.day);return}','  const ed=e.target.closest("[data-eday]");if(ed){openDayEditor(ed.dataset.eday);return}\n  const dy=e.target.closest("[data-day]");if(dy){setDay(dy.dataset.day);return}')
# --- placement sur la carte
rep('  if(drag&&moved<7){const t=e.target.closest','  if(drag&&moved<7&&S.placing){placeAt(e);drag=null;return}\n  if(drag&&moved<7){const t=e.target.closest')
# --- fiche : bouton skipper, re-rendu
rep('function openSheet(id){const o=BY[id];if(!o)return;','function openSheet(id,quiet){const o=BY[id];if(!o)return;S.sheetId=id;S.editing=false;EDR=null;DED=null;')
rep("+'</figure><div class=\"sb\">';","+'</figure><div class=\"sb\">'+skTop(id);")
rep('  const j=S.list.findIndex(x=>x.id===id);if(j>=0&&j!==S.act)','  if(quiet)return;\n  const j=S.list.findIndex(x=>x.id===id);if(j>=0&&j!==S.act)')
rep('function closeSheet(){if(!$("sheet").classList.contains("on"))return;$("sheet").classList.remove("on");if(!$("infoP").classList.contains("on"))$("scrim").classList.remove("on");',
    'function closeSheet(){S.editing=false;EDR=null;DED=null;S.sheetId=null;if(!$("sheet").classList.contains("on"))return;$("sheet").classList.remove("on");if(!$("infoP").classList.contains("on")&&!$("crewP").classList.contains("on"))$("scrim").classList.remove("on");')
rep('$("shB").addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(b)openSheet(b.dataset.open)});','$("shB").addEventListener("click",e=>{if(onSheetEdit(e))return;const b=e.target.closest("[data-open]");if(b)openSheet(b.dataset.open)});')
rep('{let y0=null;$("sheet").addEventListener("touchstart",e=>{y0=$("sheet").scrollTop<=0?','{let y0=null;$("sheet").addEventListener("touchstart",e=>{y0=$("sheet").scrollTop<=0&&!S.editing?')
rep('$("scrim").onclick=()=>{closeSheet();closeInfo()};','$("scrim").onclick=()=>{if(S.editing)return;closeSheet();closeInfo();closeCrew()};')
rep('document.addEventListener("keydown",e=>{if(e.key==="Escape"){if($("sheet").classList.contains("on"))closeSheet();','document.addEventListener("keydown",e=>{if(e.key==="Escape"){if($("whoM").classList.contains("on"))$("whoM").classList.remove("on");else if(S.placing){endPlacing()}else if($("sheet").classList.contains("on")){if(!S.editing)closeSheet()}else if($("crewP").classList.contains("on"))closeCrew();')
rep('function closeInfo(){$("infoP").classList.remove("on");if(!$("sheet").classList.contains("on"))$("scrim")','function closeInfo(){$("infoP").classList.remove("on");if(!$("sheet").classList.contains("on")&&!$("crewP").classList.contains("on"))$("scrim")')
# --- nuits dérivées du programme
m=re.search(r'\$\("nights"\)\.innerHTML=\[\n.*?\]\.map\([^\n]*\n',s,re.S);assert m;s=s[:m.start()]+'renderNights();\n'+s[m.end():]
# --- état
rep('const S={day:null,top:false,','const S={placing:null,editing:false,sheetId:null,day:null,top:false,')
# --- en-tête : bouton équipage
rep('''    <button class="ib txt" id="infoB" aria-label="Infos pratiques"><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg>Infos</button>''',
'''    <button class="ib txt" id="crewB" aria-label="Espace équipage : listes, votes, caisse"><svg class="ic" viewBox="0 0 24 24"><path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M20 20v-1.4a3.3 3.3 0 0 0-2.5-3.2M15.5 4.6a3.5 3.5 0 0 1 0 6.8"/></svg><span>Équipage</span><i class="dot" id="crewDot"></i></button>
    <button class="ib txt" id="infoB" aria-label="Infos pratiques"><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg><span>Infos</span></button>''')
rep('''    <div class="mctl">''','''    <div id="placeB" role="status"><span id="placeT"></span><button id="placeX">Annuler</button></div>
    <div class="mctl">''')
rep('''<aside class="panel" id="infoP"''','''<aside class="panel" id="crewP" role="dialog" aria-modal="true" aria-label="Espace équipage">
  <div class="px"><button id="crX" aria-label="Fermer l'espace équipage">✕</button></div>
  <nav class="itabs" id="crT"></nav>
  <section class="ipane on" id="crB"></section>
</aside>
<div class="dlg" id="whoM" role="dialog" aria-modal="true" aria-label="Qui es-tu ?"><div id="whoD"></div></div>

<aside class="panel" id="infoP"''')
rep('<p>Astuce : télécharge ce fichier sur ton téléphone avant de partir, la carte et les photos marchent sans réseau.</p>','<p>Astuce : installe l\'appli sur ton écran d\'accueil et ouvre-la une fois avant de partir : la carte, les fiches et les photos marchent ensuite sans réseau.</p>')
rep('<button class="ghost" id="goInfo">Vol, bateau, budget</button>','<button class="ghost" id="goInfo">Vol, bateau, budget</button><button class="ghost" id="goCrew">Espace équipage</button>')
rep('$("goB").onclick=enter;','$("goB").onclick=enter;$("goCrew").onclick=()=>{enter();openCrew()};')
# --- PWA : head
rep('<meta name="theme-color" content="#0a3b58">','<meta name="theme-color" content="#0a3b58">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icons/icon-192.png">\n<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-status-bar-style" content="default">\n<meta name="apple-mobile-web-app-title" content="Ionienne 27">\n<script src="config.js"></script>')
m=re.search(r'<meta name="claude:search"[^>]*>\n',s);assert m;s=s[:m.start()]+s[m.end():]
# --- CSS + JS ajoutés
s=s.replace('</style>\n</head>','/*EXTCSS*/\n</style>\n</head>',1)
rep('const hot=window.claude&&window.claude.hot;','/*EXTJS*/\nconst hot=window.claude&&window.claude.hot;')
m=re.search(r'addEventListener\("claude:export"[^\n]*\n',s);assert m;s=s[:m.start()]+s[m.end():]

# --- v2 : idées de l'équipage, phases
rep('const isAct=o=>!!o&&(o.type==="rando"||o.type==="visite"||o.type==="vue");','const isAct=o=>!!o&&["rando","visite","vue","resto"].includes(o.type);')
rep('"rando","visite","vue"];','"rando","visite","vue","resto"];')
rep('  $("ov").innerHTML=out.join("")+lab.join("")+mk.join("");','  const IM=ideaMk(toS,inV,boxes,place,lab,ppn);\n  $("ov").innerHTML=out.join("")+lab.join("")+IM.join("")+mk.join("");')
rep('  h+=miniMap(o);\n','  h+=ideasHere(o);\n  h+=miniMap(o);\n')
rep('function tapId(id){const o=BY[id];if(!o)return;','function tapId(id){if(id.indexOf("idea:")===0){openIdea(id.slice(5));return}const o=BY[id];if(!o)return;')
rep('      <button id="zFit" aria-label="Recentrer">','      <button id="ideaB" aria-label="Proposer une idée sur la carte" title="Proposer une idée">💡</button>\n      <button id="zFit" aria-label="Recentrer">')

rep('Tracé de rando, indicatif</span></div>','Tracé de rando, indicatif</span></div><div><svg viewBox="0 0 26 26"><circle cx="13" cy="13" r="10" style="fill:#e0457b;stroke:#fff;stroke-width:2"/><text x="13" y="14" font-size="11" text-anchor="middle" dominant-baseline="central">💡</text></svg><span>Idée de l’équipage (bouton 💡 pour en proposer)</span></div>')
import re as _re
_m=_re.search(r'  <section class="ipane" data-p="bateau">.*?</section>\n',s,_re.S);assert _m
s=s[:_m.start()]+open('/home/claude/pwa/scripts/boat_section.html',encoding='utf-8').read()+s[_m.end():]
rep("Le Lagoon 39 emporte environ 300 L d'eau douce. À neuf, ça fait un à deux jours en faisant attention : on remplit dès qu'on touche un quai.","Le Lagoon 39 emporte 600 L d'eau douce. À neuf, ça fait deux à trois jours en faisant attention : on remplit dès qu'on touche un quai.")
rep('<button class="ib" id="homeB" aria-label="Revenir à l\'accueil"><svg class="ic" viewBox="0 0 24 24"><path d="M12 3v14M12 4l6.5 11H12M10.5 6 5 15h5.5M3 18.5h18l-2 2.5H5z"/></svg></button>','<button class="ib txt" id="homeB" aria-label="Revenir à l\'accueil"><svg class="ic" viewBox="0 0 24 24"><path d="M3.8 11.8 12 4.8l8.2 7M6.5 10.2v10h11v-10M10 20.2v-5h4v5"/></svg><span>Accueil</span></button>')
rep('<div class="px"><button id="shX" aria-label="Fermer la fiche">✕</button></div>','<div class="px"><button class="hm" data-home aria-label="Revenir à l\'accueil"><svg class="ic" viewBox="0 0 24 24"><path d="M3.8 11.8 12 4.8l8.2 7M6.5 10.2v10h11v-10M10 20.2v-5h4v5"/></svg> Accueil</button><button id="shX" aria-label="Fermer la fiche">✕</button></div>')
rep('<div class="px"><button id="crX" aria-label="Fermer l\'espace équipage">✕</button></div>','<div class="px"><button class="hm" data-home aria-label="Revenir à l\'accueil"><svg class="ic" viewBox="0 0 24 24"><path d="M3.8 11.8 12 4.8l8.2 7M6.5 10.2v10h11v-10M10 20.2v-5h4v5"/></svg> Accueil</button><button id="crX" aria-label="Fermer l\'espace équipage">✕</button></div>')
rep('<div class="px"><button id="inX" aria-label="Fermer les infos">✕</button></div>','<div class="px"><button class="hm" data-home aria-label="Revenir à l\'accueil"><svg class="ic" viewBox="0 0 24 24"><path d="M3.8 11.8 12 4.8l8.2 7M6.5 10.2v10h11v-10M10 20.2v-5h4v5"/></svg> Accueil</button><button id="inX" aria-label="Fermer les infos">✕</button></div>')
rep('$("homeB").onclick=()=>{$("splash").classList.remove("off");startSlides();snap()};','$("homeB").onclick=()=>goHome();')
rep('<button class="ghost" id="goCrew">Espace équipage</button>','<button class="ghost" id="goCrew">Espace équipage</button><button class="ghost inst" id="goInst" hidden>📲 Installer l\'appli</button>')
rep('<div class="dlg" id="whoM"','<div class="dlg" id="instM" role="dialog" aria-modal="true" aria-label="Installer l\'appli"><div id="instD"></div></div>\n<div class="dlg" id="whoM"')
rep('<nav class="itabs" id="itabs">\n    <button data-t="voyage" class="on">','<nav class="itabs" id="itabs">\n    <button class="hmt" data-home aria-label="Revenir à l\'accueil">⌂ Accueil</button><button data-t="voyage" class="on">')
rep('  const showSplash=d.splash!=null?d.splash:!seen;','  const showSplash=d.splash!=null?d.splash:(PHASE()!=="trip"||!seen);')
rep('function start(d){d=d||{};S.long=!!d.long;S.day=d.day||null;','function start(d){d=d||{};S.long=!!d.long;S.day=d.day||(PHASE()==="trip"?todayDay():null);')
open('/home/claude/pwa/src/app.html','w',encoding='utf-8').write(s);print('ok',len(s))
