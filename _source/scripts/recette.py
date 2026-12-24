#!/usr/bin/env python3
"""Seul chemin vers la recette : ne publie que ce qui a passé tous les contrôles.
  python3 _source/scripts/recette.py --testeur "OK : …" --securite "OK : …" [--recette ../croisiere-ionienne-recette]
Ordre : avis des deux relectures, doc, contrôles bloquants, tests unitaires, envoi sur la
branche « recette » et attente des tests GitHub (bout en bout, lint), puis publication.
La production n'est pas concernée : elle reste sur « OK prod » de François."""
import argparse, json, os, subprocess, sys, time

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
APPLI = 'francaron-arch/croisiere-ionienne'
JOB = 'doc-et-tests'


def avis_ok(texte):
    """Un avis accepté commence par « OK » et dit ce qui a été vérifié."""
    t = (texte or '').strip()
    return t.upper().startswith('OK') and not t[2:3].isalpha() and len(t) >= 12


def etat_ci(runs):
    """'vert', 'rouge' ou 'attente', d'après le passage le plus récent du job de tests."""
    r = sorted((x for x in runs if x.get('name') == JOB), key=lambda x: x.get('started_at') or '')
    if not r or r[-1].get('status') != 'completed':
        return 'attente'
    return 'vert' if r[-1].get('conclusion') == 'success' else 'rouge'


def stop(msg):
    sys.exit('Recette refusée : ' + msg)


def run(*a, cwd=R):
    if subprocess.run(a, cwd=cwd).returncode:
        stop('échec de « ' + ' '.join(a) + ' »')


def lire(*a, cwd=R):
    r = subprocess.run(a, cwd=cwd, capture_output=True, text=True)
    if r.returncode:
        stop(r.stderr.strip()[:300])
    return r.stdout.strip()


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--testeur', required=True)
    p.add_argument('--securite', required=True)
    p.add_argument('--recette', default=os.path.join(os.path.dirname(R), 'croisiere-ionienne-recette'))
    a = p.parse_args()
    for nom in ('testeur', 'securite'):
        if not avis_ok(getattr(a, nom)):
            stop(f'avis {nom} absent ou pas « OK : ce qui a été vérifié ».')
    if lire('git', 'status', '--porcelain'):
        stop('des changements ne sont pas commités.')
    if not os.path.isdir(os.path.join(a.recette, '.git')):
        stop(f'dépôt de recette introuvable : {a.recette}')
    sha = lire('git', 'rev-parse', 'HEAD')
    run('git', 'fetch', '-q', 'origin', 'main')
    run(sys.executable, '_source/scripts/check_docs.py')
    run(sys.executable, '_source/scripts/controles.py', '--base', lire('git', 'merge-base', 'origin/main', 'HEAD'))
    run('node', '--test', '_source/tests/unit.js')
    run('git', 'push', '-f', 'origin', 'HEAD:recette')
    print('Attente des tests GitHub (quelques minutes)…', flush=True)
    for _ in range(36):
        time.sleep(15)
        e = etat_ci(json.loads(lire('gh', 'api', f'repos/{APPLI}/commits/{sha}/check-runs?per_page=100'))['check_runs'])
        if e == 'vert':
            break
        if e == 'rouge':
            stop('tests GitHub au rouge sur ce commit.')
    else:
        stop('tests GitHub sans résultat après 9 minutes : relancer la commande.')
    run('git', 'pull', '-q', '--ff-only', cwd=a.recette)
    run(sys.executable, '_source/scripts/build_repo.py', '--recette=' + a.recette)
    version = open(os.path.join(R, '_source/VERSION')).read().strip()
    run('git', 'add', '-A', cwd=a.recette)
    run('git', 'commit', '-q', '-m', f'Recette {version} ({sha[:7]})\n\nTesteur : {a.testeur}\nSécurité : {a.securite}', cwd=a.recette)
    run('git', 'push', '-q', 'origin', 'HEAD', cwd=a.recette)
    print(f'Recette {version} publiée. Commit essayé : {sha}')


if __name__ == '__main__':
    main()
