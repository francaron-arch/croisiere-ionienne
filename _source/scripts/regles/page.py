"""Fabrique la page qui prépare les règles Firestore sur le téléphone du skipper.

  python3 _source/scripts/regles/page.py ../croisiere-ionienne-recette [regles-d-avant]

« regles-d-avant » : le modèle en service aujourd'hui (git show <commit>:firestore.rules > fichier). Le bouton de retour
arrière rend alors ces règles-là, avec les mêmes voyages ; sans lui, il rend les nouvelles règles ouvertes à tous.
Écrit <dossier>/recette/regles.html. Le sous-dossier « recette/ » est volontaire : le service worker
le laisse passer (voir sw.js), sinon la page prendrait la place de l'appli dans la copie hors ligne.
Lancé à la main, jamais par build_repo.py : la page n'est publiée qu'après relecture des règles.
"""
import datetime, json, os, re, sys
ICI = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(os.path.dirname(os.path.dirname(ICI)))
lire = lambda f: open(f, encoding='utf-8').read()
projet = re.search(r'projectId["\']?\s*:\s*["\']([a-z0-9-]+)', lire(R + '/config.js'))[1]
# la date se voit sur la page : une page oubliée ferait recoller d'anciennes règles
date = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=1)).strftime('%d/%m/%Y %H:%M')
page = lire(ICI + '/page.html').replace('@@PROJET@@', projet).replace('@@DATE@@', date)
page = page.replace('/*REGLES*/', lire(ICI + '/regles.js')).replace('/*MODELE*/', json.dumps(lire(R + '/firestore.rules'), ensure_ascii=False).replace('</', '<\\/'))
avant = lire(sys.argv[2]) if len(sys.argv) > 2 else None
page = page.replace('/*AVANT*/', json.dumps(avant, ensure_ascii=False).replace('</', '<\\/'))
d = os.path.join(sys.argv[1], 'recette'); os.makedirs(d, exist_ok=True)
open(d + '/regles.html', 'w', encoding='utf-8').write(page)
print('page écrite :', d + '/regles.html')
