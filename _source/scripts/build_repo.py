import re,json,glob,os,hashlib,sys,datetime,subprocess
# Construit index.html (gabarit + données + core.js + ext.js) et sw.js ; --fb refait aussi fb.js.
# BUILD = dossier où firebase@11.10.0 et esbuild sont installés par npm (pour --fb seulement).
# --recette=DOSSIER : construit la version recette dans DOSSIER (bandeau, données sous
#   trips/rec_<clé>, localStorage préfixé rec:, service worker et manifeste à part) sans
#   toucher aux fichiers de production. Utilisé par GitHub Actions (branche recette).
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))));S=R+'/_source';D=R
BUILD=os.environ.get('BUILD','/home/user/build')
import garde;garde.pose() # le garde-fou des envois se pose tout seul
import demo_page
# Une ligne « /*@inclure chemin*/ » (ou <!--@inclure chemin-->) est remplacée par le fichier, tel quel :
# les sources sont rangées en fichiers, la page fabriquée reste la même.
INCLURE=re.compile(r'^(?:/\*|<!--)@inclure (\S+?)(?:\*/|-->)\n',re.M)
# Les lignes « //~ » en tête d'un fichier inclus en donnent le sommaire : elles restent dans la source.
ENTETE=re.compile(r'\A(?://~.*\n|/\*~.*\*/\n)+')
# suite : ce qui se colle après une fiche incluse (la page demo/ seulement, #345)
# autres : fiche -> celle qui prend sa place (la démo aussi)
def lire(chemin,suite={},autres={}):return INCLURE.sub(lambda m:lire(S+'/'+autres.get(m[1],m[1]),suite,autres),ENTETE.sub('',open(chemin,encoding='utf-8').read()))+suite.get(os.path.relpath(chemin,S).replace(os.sep,'/'),'')
T=lire(S+'/app.html')
land=json.load(open(S+'/geo/landS.json'));routes=json.load(open(S+'/geo/routes3.json'));eu=json.load(open(S+'/geo/europe.json'))
r4=lambda x:round(x,4)
land=[[[r4(a),r4(b)] for a,b in poly['pts']] for poly in land]
routes={k:[[r4(a),r4(b)] for a,b in (v['pts'] if isinstance(v,dict) else v)] for k,v in routes.items()}
eu=[[[round(a,3),round(b,3)] for a,b in poly] for poly in eu]
ph={os.path.basename(f)[:-4]:'photos/'+os.path.basename(f) for f in sorted(glob.glob(R+'/photos/*.jpg'))}
# Journal des versions : CHANGELOG.md est la source unique. La ligne « Dans la vraie appli » ne sert
# qu'à la recette (pour signaler ce qui n'y est pas encore) : la production ne la contient pas.
log=open(R+'/CHANGELOG.md',encoding='utf-8').read()
prodv=next((l.split(':',1)[1].strip() for l in log.split('\n') if l.startswith('Dans la vraie appli')),'')
changes=log[log.index('\n## ')+1:]
data='const LAND='+json.dumps(land,separators=(',',':'))+';const ROUTES='+json.dumps(routes,separators=(',',':'))+';const EUROPE='+json.dumps(eu,separators=(',',':'))+';const PHOTOS='+json.dumps(ph,separators=(',',':'))+';'
# Carte détaillée (#242) : pour chaque zone, ce qu'il faut télécharger (adresse, taille, empreinte). Hors de FILES :
# seul qui touche « Télécharger » le reçoit.
def fiche(f):
    o=open(R+'/'+f,'rb').read();return [f,len(o),hashlib.sha256(o).hexdigest()[:16]]
# la zone vient en tête de la liste : fond.js la lit à cette place dans la copie gardée
communs=sorted(glob.glob(R+'/cartes/lib/*.js')+glob.glob(R+'/cartes/polices/*/*.pbf'))
cartes={i:[fiche(f)]+[fiche(os.path.relpath(c,R).replace(os.sep,'/')) for c in communs]
  for i,f in re.findall(r'id:"(\w+)".*?fichier:"([^"]+)"',open(S+'/donnees/zones.js',encoding='utf-8').read())}
data+='window.CARTES='+json.dumps(cartes,separators=(',',':'))+';'
A=[x for x in sys.argv[1:] if not x.startswith('--')];stamp=A[0] if A else (datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(hours=1)).strftime('%d/%m %H:%M')
REC=next((x.split('=',1)[1] for x in sys.argv if x.startswith('--recette=')),None)
appv='v'+open(S+'/VERSION').read().strip()+(' recette' if REC else '')+' · '+stamp
if REC:
    os.makedirs(REC,exist_ok=True);D=REC
    # avant tout autre script : localStorage préfixé, pour ne jamais lire la clé ni les données de la production
    T=T.replace('<head>','<head>\n<script>window.RECETTE=true;document.documentElement.classList.add("isRec");(()=>{const P="rec:",S=Storage.prototype,g=S.getItem,s=S.setItem,r=S.removeItem;S.getItem=function(k){return g.call(this,P+k)};S.setItem=function(k,v){return s.call(this,P+k,v)};S.removeItem=function(k){return r.call(this,P+k)}})();</script>',1)
    T=T.replace('<title>','<title>Recette · ',1).replace('<meta name="theme-color" content="#0a3b58">','<meta name="theme-color" content="#ff7a00">',1)
if '--fb' in sys.argv:
    # fb.js part de _source/v3/fb/entree.js, qui enveloppe fb-entry.js (la croisière) et y ajoute les voyages (3.0)
    import shutil;os.makedirs(BUILD+'/v3/fb',exist_ok=True);shutil.copy(S+'/fb-entry.js',BUILD+'/fb-entry.js')
    [shutil.copy(f,BUILD+'/v3/fb/'+os.path.basename(f)) for f in glob.glob(S+'/v3/fb/*.js')]
    subprocess.run([BUILD+'/node_modules/.bin/esbuild',BUILD+'/v3/fb/entree.js','--bundle','--format=esm','--minify','--target=es2020','--outfile='+R+'/fb.js','--log-level=warning'],check=True,cwd=BUILD)
# empreinte de fb.js : la page s'en sert pour écarter une copie hors ligne d'une version précédente (#104)
fbh=hashlib.sha256(open(R+'/fb.js','rb').read()).hexdigest()[:16]
# Groupes du journal (#393) : titres et trois lignes par groupe, repris par la fenêtre des nouveautés (#392)
groupes='window.GROUPES='+json.dumps(json.load(open(S+'/journal.json',encoding='utf-8')),ensure_ascii=False).replace('</','<\\/')+';'
chg=groupes+'window.CHANGES='+json.dumps(changes,ensure_ascii=False).replace('</','<\\/')+';'+('window.PRODV='+json.dumps(prodv)+';' if REC else '')
# Les voyages (3.0) : tout _source/v3/*.js entre dans l'appli, pas dans la démo. _source/v3/essais/ (base inventée en mémoire, prises
# des essais d'écran) n'entre que dans la recette, comme demo.js : U3201 le vérifie dans la page de la vraie appli.
V3JS=sorted(glob.glob(S+'/v3/*.js'),key=lambda f:(os.path.basename(f)!='entree.js',f));V3CSS=sorted(glob.glob(S+'/v3/*.css'))  # entree.js d'abord : il protège le journal
if REC: V3JS+=sorted(glob.glob(S+'/v3/essais/*.js'))
# La page d'ouverture (#548) écrite en tête de <body>, avec le script qui décide si elle reste (v3/tot/ouverture.js) :
# le téléphone la dessine avant de lire l'appli. Son contenu vient des mêmes fonctions que celles de l'appli, lancées ici.
def ouverture():
    def bloc(f,debut,fin):t=lire(S+'/v3/'+f);i=t.index(debut);return t[i:t.index(fin,i)]
    js='\n'.join([bloc('porte.js','const PO_APP=','/* le mot dessiné'),bloc('porte.js','const poMot=','const porteCle='),
        bloc('porte-intro.js','const PO_VAGUES=','const poCalme='),bloc('porte-ouverture.js','const poOuvHtml=','/* une fois par lancement'),'process.stdout.write(poOuvHtml())'])
    h=subprocess.run(['node','-'],input=js,capture_output=True,text=True,encoding='utf-8',check=True).stdout
    return '<div id="ouv">'+h+'</div>\n<script>\n'+lire(S+'/v3/tot/ouverture.js')+'</script>\n'
def composer(T,data,chg,appv,suite={},essai='',autres={},voyages=False):
    page=T.replace('/*DATA*/','window.APPV="'+appv+'";window.FBH="'+fbh+'";'+chg+data).replace('/*EXTCSS*/',lire(S+'/ext.css')+(''.join(lire(f) for f in V3CSS) if voyages else '')).replace('/*EXTJS*/','\n'.join(lire(S+'/'+f,suite,autres) for f in ('core.js','securite.js','brevet.js','ext.js'))+essai+('\n/*@v3*/'+''.join('\n'+lire(f) for f in V3JS)+'\n/*@fin-v3*/' if voyages else ''))
    # quel voyage ouvrir : posé avant tout calcul (ticket 441). La démo pose le sien au même repère (demo_page.py).
    if not voyages:return page
    page=demo_page.remplacer(page,'</head>\n<body>\n','</head>\n<body>\n'+ouverture())
    page=demo_page.remplacer(page,'/*@demo*/\n','/*@choix*/\n'+lire(S+'/v3/tot/choix.js')+'\n/*@fin-choix*/\n/*@demo*/\n')
    # l'appli s'ouvre même si la 3.0 plante (ticket 466) : le bloc rend la main au rechargement de secours, secours.js le relance sans elle
    page=demo_page.remplacer(page,'/*@appli*/\n(()=>{\n','try{window.SECOURS=sessionStorage.getItem("ion27:secours")!=null}catch(_){/* stockage refusé */}\n/*@appli*/\n(()=>{if(window.SECOURS)return;\n')
    un=json.dumps(lire(S+'/demo-page/un-voyage.js'),ensure_ascii=False).replace('</','<\\/')
    return demo_page.remplacer(page,'<!-- appli complète -->','<script>\n'+lire(S+'/v3/tot/secours.js').replace('__UN_VOYAGE__',un)+'</script>\n<!-- appli complète -->')
out=composer(T,data,chg,appv,essai='\n'+lire(S+'/demo.js') if REC else '',voyages=True)  # données d'essai : jamais dans la vraie appli
open(D+'/index.html','w',encoding='utf-8').write(out)
# La démo à partager (#345), dans demo/ : la même page sans la variante recette, les photos un cran plus haut.
suite=demo_page.apres(S);autres=demo_page.autres(S)
demo_page.fabriquer(S,D,composer(lire(S+'/app.html',suite,autres),data.replace('"photos/','"../photos/'),
  groupes+'window.CHANGES='+json.dumps(changes,ensure_ascii=False).replace('</','<\\/')+';','v'+open(S+'/VERSION').read().strip()+' · '+stamp,suite,autres=autres),eu)
if REC:
    import shutil
    shutil.copy(R+'/fb.js',D+'/fb.js');shutil.copy(R+'/config.js',D+'/config.js')
    for d in ['icons','photos','vendor','cartes']:shutil.copytree(R+'/'+d,D+'/'+d,dirs_exist_ok=True)
    # l'aperçu d'un lien de la recette montre son image à elle, pas celle de la vraie appli
    pg=open(D+'/index.html',encoding='utf-8').read().replace('github.io/croisiere-ionienne/icons/partage.png','github.io/croisiere-ionienne-recette/icons/partage.png')
    open(D+'/index.html','w',encoding='utf-8').write(pg)
    shutil.copytree(S+'/icons-recette',D+'/icons',dirs_exist_ok=True)  # icône orange « RECETTE » : on la distingue de l'appli de l'équipage sur l'écran d'accueil
    m=json.load(open(R+'/manifest.webmanifest',encoding='utf-8'))
    m.update(name='Recette · Kairos',short_name='Recette',theme_color='#ff7a00',background_color='#ff7a00',id='recette')
    json.dump(m,open(D+'/manifest.webmanifest','w',encoding='utf-8'),ensure_ascii=False,indent=1)
# Copie hors ligne : l'empreinte de chaque fichier publié, calculée en dernier (la recette vient de poser ses icônes et
# son manifeste). Le téléphone ne retélécharge que ce qui a changé (#161). « ./ » n'y est pas : c'est index.html.
empreinte=lambda f:hashlib.sha256(open(D+'/'+f,'rb').read()).hexdigest()[:16]
files={f:empreinte(f) for f in ['index.html','fb.js','config.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png','vendor/libheif-bundle.js']+[ph[k] for k in ph]}
ver=hashlib.sha1(json.dumps(files).encode()).hexdigest()[:10]
open(D+'/sw.js','w').write(open(S+'/sw.js').read().replace('__PFX__','ion27rec-' if REC else 'ion27-').replace('__VER__',ver).replace('__FILES__',json.dumps(files)))
print('built',ver,len(out))
r=subprocess.run([sys.executable,S+'/scripts/check_docs.py']) if not REC else None
if r and r.returncode: print('ATTENTION : mettre la doc à jour avant de pousser (le push sera bloqué)')
