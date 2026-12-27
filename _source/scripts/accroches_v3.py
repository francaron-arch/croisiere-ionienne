"""La 3.0 dans la seule page de recette (ticket 441) : le choix du voyage, posé avant tout calcul, et les accroches
qui l'appellent. Les sources de l'appli ne savent rien de la 3.0 et la vraie page reste la même à l'octet près.
Une accroche introuvable, ou trouvée deux fois, arrête la construction (comme demo_page.py)."""

# (texte exact de la page, ce qui prend sa place) ; une ligne de l'appli qui change doit être reprise ici
ACCROCHES = (
    # app.html : le journal technique masque aussi la clé d'un lien dont la barre a été encodée
    (r'.replace(/\b(trips|pub)\/[\w-]+/g,"$1/•••")', r'.replace(/\b(trips|pub)(\/|%2F)[\w-]+/gi,"$1$2•••")'),
    # ext/socle.js : stockage et adresse passent par le voyage ouvert
    ('const LS={get(k){try{return localStorage.getItem(k)}catch(_){return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(_){}}};',
     'const LS=coLS({get(k){try{return localStorage.getItem(k)}catch(_){return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(_){}}});'),
    ('const QS=new URLSearchParams(location.hash.slice(1));', 'const QS=coQS(new URLSearchParams(location.hash.slice(1)));'),
    ('const linkElsewhere=()=>otherLink(location.hash,{k:TK,s:SKC,v:VK});', 'const linkElsewhere=()=>coAilleurs(location.hash,{k:TK,s:SKC,v:VK});'),
    ('const crewLink=()=>location.origin+location.pathname+"#k="+TK;\nconst skLink=()=>crewLink()+"&s="+SKC;',
     'const crewLink=()=>location.origin+location.pathname+coFin("w",TK);\nconst skLink=()=>location.origin+location.pathname+coFin("w",TK,SKC);'),
    # ext/fermer.js, ext/equipage.js, ext/meteo-visiteur.js, ext/retours.js : liens et clés
    ('HASH0||"#k="+TK', 'HASH0||coAdresse()'),
    ('function rejoindre(v){', 'function rejoindre(v){if(coRejoint(v))return;'),
    ('"Rejoins l\'équipage de la croisière Ionienne"', '(CO?"Rejoins l\'équipage : "+VOYAGE.nom:"Rejoins l\'équipage de la croisière Ionienne")'),
    ('const visLink=v=>location.origin+location.pathname+"#v="+v;', 'const visLink=v=>location.origin+location.pathname+coFin("x",v);'),
    ('location.search+"#v="+vk+"&ap=1"', 'location.search+coFin("x",vk)+"&ap=1"'),
    ('const sansCles=t=>[TK,SKC,(pubConf()||{}).vk]', 'const sansCles=t=>[TK,SKC,(pubConf()||{}).vk,...coCles()]'),
    # ext/idees.js : chercher autour du voyage ouvert
    ('const BOX="20.40,38.95,21.10,38.20";', 'const BOX=coBoite("20.40,38.95,21.10,38.20");'),
    ('+"&lat=38.6&lon=20.75&q="', '+coCentre("&lat=38.6&lon=20.75")+"&q="'),
    ('placeholder="Ex. taverne Kioni, plage Meganisi…"', 'placeholder="\'+(CO?"Ex. plage, restaurant…":"Ex. taverne Kioni, plage Meganisi…")+\'"'),
)
REPERE = '/*@demo*/\n'


def poser(page, choix):
    """page : la page de recette composée ; choix : v3/tot/choix.js."""
    for avant, apres in ((REPERE, choix + '\n'),) + ACCROCHES:
        if page.count(avant) != 1:
            raise SystemExit(f'accroches_v3.py : {page.count(avant)} fois dans la page, une seule attendue : {avant[:90]}')
        page = page.replace(avant, apres)
    return page
