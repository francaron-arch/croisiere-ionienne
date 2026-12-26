"""Les fichiers mis en ligne : une seule liste, pour les publier et pour vérifier qu'ils y sont (#286).
  python3 publication.py copier DOSSIER        rassemble dans DOSSIER ce qui sera publié
  python3 publication.py comparer URL          compare au site chaque fichier publié, nomme ceux qui diffèrent
    --essais N --pause S : recommencer tant que l'hébergeur n'est pas à jour
  --depot CHEMIN : le commit à lire (par défaut le dossier courant)
Appelé par deploy.yml, qui prend ce script sur main : un retour arrière vers un ancien commit s'en sert aussi.
"""
import argparse, os, shutil, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

# un dossier nouveau va dans FACULTATIFS : un retour arrière vise des commits qui ne l'ont pas
OBLIGATOIRES = ('index.html', 'fb.js', 'sw.js', 'config.js', 'manifest.webmanifest', 'icons', 'photos')
FACULTATIFS = ('vendor', 'cartes', 'demo')  # un retour arrière peut viser un commit d'avant le décodeur de photos


def fichiers(depot):
    """Chemins de tous les fichiers à publier, relatifs au dépôt."""
    liste = []
    for nom in OBLIGATOIRES + FACULTATIFS:
        chemin = os.path.join(depot, nom)
        if os.path.isfile(chemin):
            liste.append(nom)
        elif os.path.isdir(chemin):
            for ici, _, noms in os.walk(chemin, followlinks=True):  # comme « cp -r » : un dossier lié est publié
                liste += [os.path.relpath(os.path.join(ici, n), depot).replace(os.sep, '/') for n in noms]
        elif nom in OBLIGATOIRES:
            raise SystemExit(f'::error::{nom} manque dans ce commit : rien à publier.')
    return sorted(liste)


def copier(depot, dest):
    liste = fichiers(depot)
    for f in liste:
        cible = os.path.join(dest, f)
        os.makedirs(os.path.dirname(cible), exist_ok=True)
        shutil.copyfile(os.path.join(depot, f), cible)
    return liste


def pareil(depot, site, f, jeton):
    """Vrai si le site sert ce fichier à l'octet près. Une page absente ou une panne comptent comme « différent »."""
    url = f"{site.rstrip('/')}/{urllib.parse.quote(f)}?c={jeton}"  # ?c= : contourne la copie de l'hébergeur
    try:
        with urllib.request.urlopen(url, timeout=60) as r, open(os.path.join(depot, f), 'rb') as h:
            return r.read() == h.read()
    except Exception:
        return False


def differents(depot, site, liste, jeton):
    with ThreadPoolExecutor(8) as ex:
        return [f for f, ok in zip(liste, ex.map(lambda f: pareil(depot, site, f, jeton), liste)) if not ok]


def comparer(depot, site, essais=1, pause=0):
    """Rend (tous les fichiers, ceux qui diffèrent encore au dernier essai)."""
    liste = fichiers(depot)
    reste = liste
    for i in range(essais):
        # on relit tout à la fin : un fichier juste au premier essai doit encore l'être
        reste = differents(depot, site, reste, f'{time.time_ns()}')
        if not reste:
            reste = differents(depot, site, liste, f'{time.time_ns()}')
            if not reste:
                break
        if i + 1 < essais:
            time.sleep(pause)
    return liste, reste


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument('geste', choices=('copier', 'comparer'))
    p.add_argument('cible', help='dossier à remplir, ou adresse du site')
    p.add_argument('--depot', default='.')
    p.add_argument('--essais', type=int, default=1)
    p.add_argument('--pause', type=float, default=0)
    a = p.parse_args(argv)
    if a.geste == 'copier':
        print(f'{len(copier(a.depot, a.cible))} fichiers à publier')
        return 0
    liste, reste = comparer(a.depot, a.cible, a.essais, a.pause)
    for f in reste:
        print(f'différent du site : {f}')
    print(f'{len(liste) - len(reste)} fichiers sur {len(liste)} identiques au site')
    return 1 if reste else 0


if __name__ == '__main__':
    sys.exit(main())
