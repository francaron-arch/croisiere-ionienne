import json,glob,os,hashlib,sys,datetime,subprocess
# Construit index.html (gabarit + données + core.js + ext.js) et sw.js ; --fb refait aussi fb.js.
# BUILD = dossier où firebase@11.10.0 et esbuild sont installés par npm (pour --fb seulement).
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))));S=R+'/_source';D=R
BUILD=os.environ.get('BUILD','/home/user/build')
T=open(S+'/app.html',encoding='utf-8').read()
land=json.load(open(S+'/geo/landS.json'));routes=json.load(open(S+'/geo/routes3.json'));eu=json.load(open(S+'/geo/europe.json'))
r4=lambda x:round(x,4)
land=[[[r4(a),r4(b)] for a,b in poly['pts']] for poly in land]
routes={k:[[r4(a),r4(b)] for a,b in (v['pts'] if isinstance(v,dict) else v)] for k,v in routes.items()}
eu=[[[round(a,2),round(b,2)] for a,b in poly] for poly in eu]
ph={os.path.basename(f)[:-4]:'photos/'+os.path.basename(f) for f in sorted(glob.glob(R+'/photos/*.jpg'))}
data='const LAND='+json.dumps(land,separators=(',',':'))+';const ROUTES='+json.dumps(routes,separators=(',',':'))+';const EUROPE='+json.dumps(eu,separators=(',',':'))+';const PHOTOS='+json.dumps(ph,separators=(',',':'))+';'
A=[x for x in sys.argv[1:] if not x.startswith('--')];stamp=A[0] if A else (datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(hours=1)).strftime('%d/%m %H:%M')
appv='v'+open(S+'/VERSION').read().strip()+' · '+stamp
out=T.replace('/*DATA*/','window.APPV="'+appv+'";'+data).replace('/*EXTCSS*/',open(S+'/ext.css',encoding='utf-8').read()).replace('/*EXTJS*/',open(S+'/core.js',encoding='utf-8').read()+'\n'+open(S+'/ext.js',encoding='utf-8').read())
open(D+'/index.html','w',encoding='utf-8').write(out)
if '--fb' in sys.argv:
    import shutil;shutil.copy(S+'/fb-entry.js',BUILD+'/fb-entry.js')
    subprocess.run([BUILD+'/node_modules/.bin/esbuild',BUILD+'/fb-entry.js','--bundle','--format=esm','--minify','--target=es2020','--outfile='+D+'/fb.js','--log-level=warning'],check=True,cwd=BUILD)
files=['./','index.html','fb.js','config.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png']+[ph[k] for k in ph]
h=hashlib.sha1()
for f in ['index.html','fb.js']+[ph[k] for k in ph]:h.update(open(D+'/'+f,'rb').read())
ver=h.hexdigest()[:10]
open(D+'/sw.js','w').write(open(S+'/sw.js').read().replace('__VER__',ver).replace('__FILES__',json.dumps(files)))
print('built',ver,len(out))
r=subprocess.run([sys.executable,S+'/scripts/check_docs.py'])
if r.returncode: print('ATTENTION : mettre la doc à jour avant de pousser (le push sera bloqué)')
