"""La démo à partager (#345) : la page demo/, fabriquée depuis la même page que l'appli, avec des voyages inventés.

Appelé par build_repo.py, qui lui donne ses fonctions de composition : la démo suit l'appli sans rien recopier.
Sources : _source/demo-page/ (cale et écran d'entrée) et _source/donnees/demo/ (tout le contenu inventé).
"""
import glob, json, os, re, shutil

ENTETE = re.compile(r'\A(?://~.*\n)+')  # le sommaire d'une source n'est pas publié (build_repo.py)

def remplacer(page, avant, apres):
    """Un remplacement qui ne trouve pas sa cible arrête la construction : mieux que de publier une démo ouverte."""
    if avant not in page:
        raise SystemExit('demo_page.py : introuvable dans la page : ' + avant)
    return page.replace(avant, apres)

def lire(chemin):
    with open(chemin, encoding='utf-8') as f:
        return f.read()

# fiches de contenu -> ce qui se colle après elles, dans la démo seulement
APRES = ('accueil', 'sac')
# fiches de contenu remplacées dans la démo : les vraies disent le bateau loué, le vol et les prix
AUTRES = ('infos-trajet.html', 'infos-bateau.html', 'infos-budget.html', 'infos-eau.html', 'accueil-bateau.html', 'budget.js', 'verifications.js')

def apres(S):
    return {f'donnees/{n}.js': lire(f'{S}/donnees/demo/apres-{n}.js') for n in APRES}

def autres(S):
    # une fiche renommée ou découpée ne serait plus remplacée, sans bruit : la construction s'arrête
    sources = ''.join(lire(f) for f in glob.glob(S + '/app.html') + glob.glob(S + '/*.js') + glob.glob(S + '/app/*.js') + glob.glob(S + '/ext/*.js'))
    for n in AUTRES:
        if f'@inclure donnees/{n}' not in sources:
            raise SystemExit('demo_page.py : fiche à remplacer jamais incluse : donnees/' + n)
    return {f'donnees/{n}': f'donnees/demo/{n}' for n in AUTRES}

def cale(S, europe):
    """La cale, avec ses données dedans. « </ » est échappé : rien ne doit fermer la balise de script."""
    d = S + '/donnees/demo'
    brut = lambda f: json.dumps(json.load(open(f, encoding='utf-8')), ensure_ascii=False, separators=(',', ':'))
    js = remplacer(lire(S + '/demo-page/cale.js'), '/*@entree*/\n',
                   lire(S + '/demo-page/entree.js').replace('__EUROPE__', json.dumps(europe, separators=(',', ':'))))
    for cle, val in (('__CONTENU__', lire(d + '/contenu.js')), ('__BASE__', brut(d + '/base.json')),
                     ('__COTE__', brut(d + '/cote-naples.json'))):
        js = remplacer(js, cle, val)
    return js.replace('</', '<\\/')

def fabriquer(S, D, page, europe):
    """page : la page composée pour la démo (jamais la variante recette). Écrit D/demo/."""
    page = remplacer(page, '/*@demo*/\n', ENTETE.sub('', lire(S + '/demo-page/un-voyage.js')) + lire(S + '/donnees/demo/zones.js') + lire(S + '/donnees/demo/voyage.js'))
    # l'encodage d'abord : après la cale (des centaines de Ko), le navigateur devine et peut afficher « inventÃ© »
    page = remplacer(page, '<head>', '<head>\n<meta charset="UTF-8">\n<meta name="robots" content="noindex">\n<script>' + cale(S, europe) + '</script>')
    page = remplacer(page, '<title>', '<title>Démo · ')
    # sans configuration ni manifeste : mode local, aucune base, rien à installer
    page = remplacer(page, '<script src="config.js"></script>', '')
    page = remplacer(page, '<link rel="manifest" href="manifest.webmanifest">', '')
    # la page est un cran plus bas que l'appli, dont elle partage les images
    page = page.replace('src="photos/', 'src="../photos/')
    page = remplacer(page, 'href="icons/', 'href="../icons/')
    shutil.rmtree(D + '/demo', ignore_errors=True)
    os.makedirs(D + '/demo/photos')
    for n in range(1, 5):
        shutil.copy(f'{S}/donnees/demo/np{n}.jpg', f'{D}/demo/photos/np{n}.jpg')
    with open(D + '/demo/index.html', 'w', encoding='utf-8') as f:
        f.write(page)
