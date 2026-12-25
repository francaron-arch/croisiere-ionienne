#!/usr/bin/env python3
"""Seul chemin vers la recette : ne publie que ce qui a passé tous les contrôles.
  python3 _source/scripts/recette.py --testeur "OK : …" --securite "OK : …" [--architecte "OK : …"] [--recette ../croisiere-ionienne-recette]
Gros ticket (nouvelle version X.Y ou règles Firebase changées) : l'avis d'architecte est exigé aussi.
Ordre : avis des relectures, doc, contrôles bloquants, tests unitaires, envoi sur la
branche « recette » et attente des tests GitHub (bout en bout, lint), puis publication.
À lancer en arrière-plan : elle attend les tests, jusqu'à 45 minutes.
La production n'est pas concernée : elle reste sur « OK prod » de François."""
import argparse, json, os, re, subprocess, sys, tempfile, time
sys.dont_write_bytecode = True  # un __pycache__ rendrait le dépôt « non enregistré »
import flux  # noqa: E402  déplace les tickets une fois la recette publiée

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
APPLI = 'francaron-arch/croisiere-ionienne'
os.environ['RECETTE_PAR_SCRIPT'] = '1'  # laisse passer nos envois au garde-fou (.githooks/pre-push)
JOB = 'doc-et-tests'
ATTENTE = 45  # minutes. Les tests en prennent 24 à 28 (25/12) et s'allongent : abandonner avant oblige à tout relancer (#134, #231)


def avis_ok(texte):
    """Un avis accepté commence par « OK » et dit ce qui a été vérifié."""
    t = (texte or '').strip()
    return bool(re.match(r'OK\s*:\s*\S.{7,}', t, re.S)) and not re.search(r'\bKO\b', t[2:], re.I)


def gros_ticket(avant, apres, fichiers):
    """Pourquoi l'avis d'architecte est exigé, ou None. Le reste (structure, données) ne se devine pas : au fil de le dire."""
    if avant.strip().split('.')[:2] != apres.strip().split('.')[:2]:
        return f'nouvelle version {avant.strip()} → {apres.strip()}'
    return 'règles Firebase changées' if 'firestore.rules' in fichiers else None


def etat_ci(runs):
    """'vert', 'rouge' ou 'attente', d'après le passage le plus récent du job de tests."""
    r = sorted((x for x in runs if x.get('name') == JOB), key=lambda x: x.get('started_at') or '')
    if not r or r[-1].get('status') != 'completed':
        return 'attente'
    return 'vert' if r[-1].get('conclusion') == 'success' else 'rouge'


def attente_courte(minutes):
    """Avertissement quand les tests approchent de la limite : deux fois, elle a été dépassée sans que rien ne prévienne (#134, #231)."""
    if minutes > ATTENTE * 0.75:
        return f'ATTENTION : les tests ont pris {minutes:.0f} min, pour une attente de {ATTENTE} : augmenter ATTENTE avant la prochaine recette.'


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


def derniere_publiee(dest):
    """Commit de l'appli de la dernière recette en ligne, lu dans le journal du dépôt de recette (« Recette 2.2.0 (cb6294e) : … »)."""
    subprocess.run(['git', 'fetch', '-q', 'origin'], cwd=dest, capture_output=True)
    r = subprocess.run(['git', 'log', '-50', '--format=%s', 'origin/HEAD'], cwd=dest, capture_output=True, text=True)
    if r.returncode:
        r = subprocess.run(['git', 'log', '-50', '--format=%s', 'origin/main'], cwd=dest, capture_output=True, text=True)
    m = re.search(r'^Recette \S+ \(([0-9a-f]{7,40})\)', r.stdout, re.M)
    connu = m and subprocess.run(['git', 'rev-parse', '-q', '--verify', m.group(1) + '^{commit}'], cwd=R, capture_output=True, text=True)
    return connu.stdout.strip() if connu and not connu.returncode else None


def depassee(sha, cwd=R):
    """Une recette partie après celle-ci ? Elle la contient (contrôle « git merge origin/recette ») : publier l'ancienne, dont les tests
    finissent plus tard, remettrait en ligne la version d'avant."""
    run('git', 'fetch', '-q', 'origin', 'recette', cwd=cwd)
    return lire('git', 'rev-parse', 'origin/recette', cwd=cwd) != sha


def propre(dossier, quoi):
    if lire('git', 'status', '--porcelain', cwd=dossier):
        stop(f'{quoi} a des changements non enregistrés.')


def main():
    p = argparse.ArgumentParser(description='Publie la recette, après tous les contrôles.')
    p.add_argument('--testeur', required=True, help='avis de la relecture testeur : « OK : … »')
    p.add_argument('--securite', required=True, help='avis de la relecture securite : « OK : … »')
    p.add_argument('--architecte', help='gros ticket : « OK : … », le code suit le plan accepté')
    p.add_argument('--recette', default=os.path.join(R, '..', 'croisiere-ionienne-recette'))
    p.add_argument('--hors-ticket', action='store_true', help="aucun commit ne cite de ticket, et c'est voulu")
    a = p.parse_args()
    for nom in ('testeur', 'securite'):
        if not avis_ok(getattr(a, nom)):
            stop(f'avis {nom} absent ou non favorable (« OK : ce qui a été vérifié »).')
    dest = os.path.abspath(a.recette)
    if not os.path.isdir(os.path.join(dest, '.git')):
        stop(f'dépôt de recette introuvable : {dest}')
    propre(R, "le dépôt de l'appli")
    propre(dest, 'le dépôt de recette')
    sha = lire('git', 'rev-parse', 'HEAD')
    run('git', 'fetch', '-q', 'origin', 'main', 'recette')
    if subprocess.run(['git', 'merge-base', '--is-ancestor', 'origin/recette', sha], cwd=R).returncode:
        stop("la recette en cours contient des changements absents d'ici : « git merge origin/recette » d'abord.")
    base = lire('git', 'merge-base', 'origin/main', sha)
    if base == sha:  # déjà dans main : on compare au commit précédent, pas à lui-même
        base = sha + '~1'
    # comparé à la dernière recette, pas à main : un correctif d'une version déjà relue n'est pas un gros ticket,
    # et ce qui serait entré dans main sans recette est vu quand même
    pourquoi = gros_ticket(lire('git', 'show', 'origin/recette:_source/VERSION'), lire('git', 'show', sha + ':_source/VERSION'),
                           lire('git', 'diff', '--name-only', '--no-renames', 'origin/recette', sha).split('\n'))
    if (pourquoi or a.architecte) and not avis_ok(a.architecte):
        stop(f'avis architecte absent ou non favorable ({pourquoi or "avis donné"}) : voir « Les deux échanges », compétence chantier.')
    # le kanban avance d'après ces numéros (#180). Comparé à la dernière recette PUBLIÉE : la branche « recette », elle,
    # avance avant les tests, et relancer après un échec oublierait les tickets du premier essai
    avant = derniere_publiee(dest) or lire('git', 'rev-parse', 'origin/recette')
    if not a.hors_ticket and not flux.tickets_cites(flux.messages(sha, avant)):
        stop('aucun ticket cité depuis la dernière recette : écrire « (#12) » dans un message de commit, ou --hors-ticket.')
    run(sys.executable, '_source/scripts/check_docs.py')
    run(sys.executable, '_source/scripts/controles.py', '--base', base)
    run('node', '--test', '_source/tests/unit.js')
    run('git', 'push', 'origin', sha + ':recette')
    print(f'Attente des tests GitHub (24 à 28 min en général, {ATTENTE} au plus)…', flush=True)
    debut = time.time()
    for _ in range(ATTENTE * 4):
        time.sleep(15)
        r = subprocess.run(['gh', 'api', f'repos/{APPLI}/commits/{sha}/check-runs?per_page=100'], capture_output=True, text=True)
        if r.returncode:  # une coupure passagère ne fait pas perdre l'attente
            print('GitHub ne répond pas, nouvel essai :', r.stderr.strip()[:150], flush=True)
            continue
        e = etat_ci(json.loads(r.stdout)['check_runs'])
        if e == 'vert':
            print(attente_courte((time.time() - debut) / 60) or 'Tests GitHub au vert.', flush=True)
            break
        if e == 'rouge':
            stop('tests GitHub au rouge sur ce commit.')
    else:
        stop(f'tests GitHub sans résultat après {ATTENTE} minutes : regarder ce qui bloque sur GitHub, puis relancer.')
    if depassee(sha):
        stop('une recette plus récente, qui contient celle-ci, est partie pendant les tests : c\'est elle qui sera publiée, avec tes tickets. '
             'Si elle échoue, son fil corrige pour les deux ; si elle est abandonnée : « git merge origin/recette », puis relancer.')
    propre(dest, 'le dépôt de recette')
    run('git', 'pull', '-q', '--ff-only', cwd=dest)
    # construit depuis une copie du commit testé : ce qui a changé ici pendant l'attente n'y entre pas
    with tempfile.TemporaryDirectory() as tmp:
        copie = os.path.join(tmp, 'appli')
        run('git', 'worktree', 'add', '-q', '--detach', copie, sha)
        try:
            run(sys.executable, '_source/scripts/build_repo.py', '--recette=' + dest, cwd=copie)
            version = open(os.path.join(copie, '_source/VERSION')).read().strip()
        finally:
            run('git', 'worktree', 'remove', '--force', copie)
    run('git', 'add', '-A', cwd=dest)
    # dépôt public : jamais le texte des avis, qui peut décrire une faiblesse
    run('git', 'commit', '-q', '-m', f'Recette {version} ({sha[:7]}) : relectures OK', cwd=dest)
    run('git', 'push', '-q', 'origin', 'HEAD', cwd=dest)
    print(f'Recette {version} publiée. Commit essayé : {sha}')
    # la recette est déjà en ligne : un ticket qui ne bouge pas se signale, il n'annule rien
    if not a.hors_ticket and subprocess.run([sys.executable, '_source/scripts/flux.py', 'recette', avant, sha, version], cwd=R).returncode:
        print('ATTENTION : les tickets ne sont pas passés « En recette », à relancer : '
              f'python3 _source/scripts/flux.py recette {avant} {sha} {version}')


if __name__ == '__main__':
    main()
