#!/usr/bin/env python3
# Preuve d'un rangement (refonte, #76) : la page fabriquée avant et après doit être identique à
# l'octet près, vraie appli et recette. La version, le journal et l'heure sont pris égaux des deux
# côtés, pour que seule une différence de code puisse apparaître.
#   python3 _source/scripts/preuve.py <commit avant>
import filecmp, os, shutil, subprocess, sys, tempfile

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
base = sys.argv[1]
with tempfile.TemporaryDirectory() as d:
    avant, apres = os.path.join(d, 'avant'), os.path.join(d, 'apres')
    shutil.copytree(R, apres, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    os.makedirs(avant)
    archive = subprocess.run(['git', '-C', R, 'archive', base], check=True, capture_output=True).stdout
    subprocess.run(['tar', '-x', '-C', avant], input=archive, check=True)
    for f in ('_source/VERSION', 'CHANGELOG.md', '_source/journal.json'):
        shutil.copy(os.path.join(apres, f), os.path.join(avant, f))
    for racine in (avant, apres):
        outil = os.path.join(racine, '_source/scripts/build_repo.py')
        for args in ([], ['--recette=' + os.path.join(racine, 'rec')]):
            subprocess.run([sys.executable, outil, '00/00 00:00', *args], check=True, capture_output=True)
    diff = [f for f in ('index.html', 'sw.js', 'rec/index.html', 'rec/sw.js')
            if not filecmp.cmp(os.path.join(avant, f), os.path.join(apres, f), shallow=False)]
print('Différent : ' + ', '.join(diff) if diff else 'Identique à l’octet près (appli et recette).')
sys.exit(1 if diff else 0)
