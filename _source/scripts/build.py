import json,glob,os,shutil,hashlib,subprocess,sys
R='/home/claude/pwa';D=R+'/dist'
os.makedirs(D+'/photos',exist_ok=True);os.makedirs(D+'/icons',exist_ok=True)
T=open(R+'/src/app.html',encoding='utf-8').read()
land=json.load(open('/home/claude/geo/landS.json'));routes=json.load(open('/home/claude/geo/routes3.json'));eu=json.load(open('/home/claude/geo/europe.json'))
r4=lambda x:round(x,4)
land=[[[r4(a),r4(b)] for a,b in poly['pts']] for poly in land]
routes={k:[[r4(a),r4(b)] for a,b in (v['pts'] if isinstance(v,dict) else v)] for k,v in routes.items()}
eu=[[[round(a,2),round(b,2)] for a,b in poly] for poly in eu]
ph={}
for f in sorted(glob.glob('/home/claude/photos3/*.jpg')):
    k=os.path.basename(f)[:-4];shutil.copy(f,D+'/photos/'+k+'.jpg');ph[k]='photos/'+k+'.jpg'
data='const LAND='+json.dumps(land,separators=(',',':'))+';const ROUTES='+json.dumps(routes,separators=(',',':'))+';const EUROPE='+json.dumps(eu,separators=(',',':'))+';const PHOTOS='+json.dumps(ph,separators=(',',':'))+';'
import datetime
out=T.replace('/*DATA*/','window.APPV="'+datetime.datetime.now().strftime('%d/%m %H:%M')+'";'+data).replace('/*EXTCSS*/',open(R+'/src/ext.css',encoding='utf-8').read()).replace('/*EXTJS*/',open(R+'/src/ext.js',encoding='utf-8').read())
open(D+'/index.html','w',encoding='utf-8').write(out)
subprocess.run([R+'/node_modules/.bin/esbuild',R+'/src/fb-entry.js','--bundle','--format=esm','--minify','--target=es2020','--outfile='+D+'/fb.js','--log-level=warning'],check=True)
if not os.path.exists(D+'/config.js') or '--reset-config' in sys.argv:
    open(D+'/config.js','w').write('/* Configuration Firebase du projet (identifiants publics, pas des secrets). */\nwindow.FIREBASE_CONFIG=null;\n')
man={"name":"Croisière Ionienne 2027","short_name":"Ionienne 27","description":"Le carnet de bord de la croisière en catamaran, 21–28 août 2027","start_url":"./","scope":"./","display":"standalone","orientation":"portrait","background_color":"#0a3b58","theme_color":"#0a3b58","lang":"fr",
 "icons":[{"src":"icons/icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icons/icon-512.png","sizes":"512x512","type":"image/png"},{"src":"icons/maskable-512.png","sizes":"512x512","type":"image/png","purpose":"maskable"}]}
open(D+'/manifest.webmanifest','w').write(json.dumps(man,ensure_ascii=False,indent=1))
files=['./','index.html','fb.js','config.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png']+['photos/'+k+'.jpg' for k in ph]
h=hashlib.sha1()
for f in ['index.html','fb.js']+['photos/'+k+'.jpg' for k in ph]:h.update(open(D+'/'+f,'rb').read())
ver=h.hexdigest()[:10]
sw=open(R+'/src/sw.js').read().replace('__VER__',ver).replace('__FILES__',json.dumps(files))
open(D+'/sw.js','w').write(sw)
open(D+'/.nojekyll','w').write('')
print('built',ver,len(out),os.path.getsize(D+'/fb.js'))
