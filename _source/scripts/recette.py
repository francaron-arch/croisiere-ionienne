#!/usr/bin/env python3
"""Seul chemin vers la recette : ne publie que ce qui a passé tous les contrôles.
  python3 _source/scripts/recette.py --testeur "OK : …" --securite "OK : …" [--architecte "OK : …"] [--recette ../croisiere-ionienne-recette]
Gros ticket (nouvelle version X.Y ou règles Firebase changées) : l'avis d'architecte est exigé aussi.
Ordre : avis des relectures, doc, contrôles bloquants, tests unitaires, entrée dans le groupe (branche « attente »), envoi sur la
branche « recette » quand elle est libre et attente des tests GitHub (bout en bout, lint), puis publication.
Regroupement (demandé par François le 25/12) : les tickets finis pendant qu'une recette est en test partent ensemble dans la suivante,
sous une seule version. Le dernier arrivé contient les autres : c'est lui qui lance ; les autres scripts attendent leur publication.
À lancer en arrière-plan : elle attend son tour, puis les tests, jusqu'à 45 minutes chacun.
La production n'est pas concernée : elle reste sur « OK prod » de François."""
import argparse, datetime, json, os, re, subprocess, sys, tempfile, time
sys.dont_write_bytecode = True  # un __pycache__ rendrait le dépôt « non enregistré »
import flux  # noqa: E402  déplace les tickets une fois la recette publiée

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
APPLI = 'francaron-arch/croisiere-ionienne'
os.environ['RECETTE_PAR_SCRIPT'] = '1'  # laisse passer nos envois au garde-fou (.githooks/pre-push)
JOB = 'doc-et-tests'
ATTENTE = 45  # minutes. Les tests en prennent 5 depuis qu'ils sont en parallèle (#306), 28 avant : abandonner avant oblige à tout relancer (#134, #231)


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


def occupee(tete, publiee, runs, maintenant):
    """Une recette est-elle en train de passer ? Sa tête n'est pas encore publiée et ses tests tournent, ou viennent de finir au vert.
    Au rouge, ou au vert depuis dix minutes sans publication (fil disparu), la place est rendue : la suivante contient ce code."""
    if tete == publiee:
        return False
    e = etat_ci(runs)
    r = sorted((x for x in runs if x.get('name') == JOB), key=lambda x: x.get('started_at') or '')
    if e != 'vert':
        return e == 'attente' and not (r and vieux(r[-1].get('started_at'), ATTENTE + 15, maintenant))
    return not vieux(r[-1].get('completed_at'), RELAIS, maintenant)


def vieux(date, minutes, maintenant):
    return bool(date) and maintenant - datetime.datetime.fromisoformat(date.replace('Z', '+00:00')) > datetime.timedelta(minutes=minutes)


def prochain_pas(moi, tete, contient_moi, publie, prise, libre_depuis, rouge=False, repare=False):
    """Ce que fait ce script pendant qu'il attend son tour. « contient_moi » : la tête du groupe contient mon commit.
    Le dernier arrivé lance pour tous. S'il a disparu, un autre prend le relais : un groupe prêt ne reste pas à quai.
    Tests au rouge : seul le fil qui répare relance, les autres repartiraient avec le même défaut."""
    if publie: return 'publiee'
    if not contient_moi: return 'retire'
    if prise: return 'attendre'
    if rouge and not repare: return 'bloque' if libre_depuis >= PATIENCE * (1 if tete == moi else 2) else 'attendre'  # réparateur disparu : la tête du groupe d'abord, pas tous ensemble
    return 'partir' if tete == moi or libre_depuis >= RELAIS else 'attendre'


def version_prise(v, publiee, tete, tests_tete):
    """Une version désigne un seul contenu, sans quoi un « OK prod » serait ambigu : elle monte à chaque recette. Seule une version dont
    les tests ont échoué, donc jamais publiée, peut resservir ; la mise en production refuse un commit qui n'a pas été mis en recette."""
    n = lambda x: tuple(int(i) for i in x.split('.'))
    return bool(publiee) and n(v) <= n(publiee) or n(v) < n(tete) or v == tete and tests_tete != 'rouge'


def attente_courte(minutes):
    """Avertissement quand les tests approchent de la limite : deux fois, elle a été dépassée sans que rien ne prévienne (#134, #231)."""
    if minutes > ATTENTE * 0.75:
        return f'ATTENTION : les tests ont pris {minutes:.0f} min, pour une attente de {ATTENTE} : augmenter ATTENTE avant la prochaine recette.'


RELAIS = 10  # minutes avant de reprendre la place d'un fil disparu
PATIENCE = 60  # minutes laissées au fil qui répare des tests au rouge
# ce que reçoit le téléphone (build_repo.py) : le changer change de version
PUBLIES = ('index.html', 'sw.js', 'fb.js', 'config.js', 'manifest.webmanifest', 'icons', 'photos', 'vendor', 'cartes', 'demo', 'firestore.rules',
           '_source/v3')  # la 3.0 en préparation : dans la page et le fb.js de la recette seulement (#32)
GROUPE = 'attente'  # branche : le prochain groupe, jamais publié directement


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


def contient(tete, sha, cwd=R):
    return not subprocess.run(['git', 'merge-base', '--is-ancestor', sha, tete], cwd=cwd, capture_output=True).returncode


def groupe(cwd=R):
    """Tête du groupe qui attend la prochaine recette, ou None s'il est vide (jamais créé, ou déjà parti)."""
    # avec une étoile, une branche absente n'est pas une erreur
    run('git', 'fetch', '-q', 'origin', '+refs/heads/recette:refs/remotes/origin/recette', f'+refs/heads/{GROUPE}*:refs/remotes/origin/{GROUPE}*', cwd=cwd)
    r = subprocess.run(['git', 'rev-parse', '-q', '--verify', f'refs/remotes/origin/{GROUPE}'], cwd=cwd, capture_output=True, text=True)
    tete = r.stdout.strip()
    return tete if tete and not contient('origin/recette', tete, cwd) else None


def genere_a_jour(sha):
    """index.html et sw.js correspondent-ils aux sources de ce commit ? Après « git merge origin/attente », oublier de reconstruire
    passerait la recette (elle reconstruit) et ferait refuser la mise en production, donc après l'« OK prod »."""
    with tempfile.TemporaryDirectory() as tmp:
        copie = os.path.join(tmp, 'appli')
        run('git', 'worktree', 'add', '-q', '--detach', copie, sha)
        try:
            with open(os.path.join(copie, 'index.html'), encoding='utf-8') as h: m = re.search(r'window\.APPV="v[^"]*· ([^"]*)"', h.read())
            run(sys.executable, '_source/scripts/build_repo.py', m.group(1) if m else 'sans date', cwd=copie)
            return not subprocess.run(['git', 'diff', '--quiet', '--', 'index.html', 'sw.js', 'demo'], cwd=copie).returncode
        finally:
            run('git', 'worktree', 'remove', '--force', copie)


def controles_ci(sha):
    """Passages de tests d'un commit ; None si GitHub ne répond pas."""
    r = subprocess.run(['gh', 'api', f'repos/{APPLI}/commits/{sha}/check-runs?per_page=100'], capture_output=True, text=True)
    if r.returncode:  # une coupure passagère ne fait pas perdre l'attente
        print('GitHub ne répond pas, nouvel essai :', r.stderr.strip()[:150], flush=True)
        return None
    return json.loads(r.stdout)['check_runs']


def version_de(commit, cwd=R):
    return lire('git', 'show', commit + ':_source/VERSION', cwd=cwd)


def controle_version(sha, dest, runs):
    """Refuse une version déjà donnée à une autre recette, si l'appli change."""
    tete, publiee = lire('git', 'rev-parse', 'origin/recette'), derniere_publiee(dest)
    if sha == tete or not subprocess.run(['git', 'diff', '--quiet', tete, sha, '--', *PUBLIES], cwd=R).returncode:
        return
    if runs is None:
        stop('GitHub ne répond pas, impossible de savoir si la version est libre : relancer.')
    v = version_de(sha)
    if version_prise(v, publiee and version_de(publiee), version_de(tete), etat_ci(runs)):
        stop(f'la version {v} est déjà prise ou dépassée par une recette partie avant : prendre la suivante, reconstruire, puis relancer.')


def attendre_son_tour(sha, dest, repare=False):
    """Commit à lancer (le mien, ou la tête du groupe si son fil a disparu) ; None si le groupe est publié sans moi."""
    libre, dit, muets = None, '', 0
    for _ in range(ATTENTE * 3 * 2):  # deux recettes d'affilée et de la marge, par tours de 30 s
        tete = groupe()
        en_test = lire('git', 'rev-parse', 'origin/recette')
        publiee = derniere_publiee(dest)
        runs = controles_ci(en_test)
        muets = 0 if runs is None or en_test == publiee or any(x.get('name', '').startswith((JOB, 'controles', 'ecrans')) for x in runs) else muets + 1
        # vingt minutes sans que GitHub crée les tests : ils ne viendront pas
        prise = runs is None or muets < 40 and occupee(en_test, publiee, runs, datetime.datetime.now(datetime.timezone.utc))
        libre = None if prise else libre or time.time()
        pas = prochain_pas(sha, tete, bool(tete) and contient(tete, sha) or contient(en_test, sha),
                           bool(publiee) and contient(publiee, sha), prise, (time.time() - (libre or time.time())) / 60, en_test != publiee and etat_ci(runs or []) == 'rouge', repare)
        if pas == 'publiee':
            return None
        if pas == 'retire':
            stop('ce code a été retiré du groupe : voir avec le fil qui l\'a retiré.')
        if pas == 'bloque':
            stop(f'tests au rouge depuis {PATIENCE} minutes et personne ne répare. Ce fil prend la suite : corriger (ou retirer le ticket fautif), puis relancer avec --repare.')
        if pas == 'partir':
            if tete and not contient(tete, en_test):
                stop("une autre recette est partie sans ce groupe : « git merge origin/recette », prendre la version suivante, puis relancer.")
            controle_version(tete or en_test, dest, runs)
            return tete or en_test
        etat = 'une recette est en test' if prise else 'tests au rouge, le fil qui a lancé répare puis relance avec --repare' if etat_ci(runs) == 'rouge' and en_test != publiee else 'le groupe est complété par un autre fil, qui va le lancer'
        if etat != dit:
            print(f'En attente : {etat}.', flush=True)
            dit = etat
        time.sleep(30)
    stop('toujours pas son tour : regarder ce qui bloque sur GitHub (branches « recette » et « attente »), puis relancer.')


def depassee(sha, cwd=R):
    """Une recette partie après celle-ci ? Elle la contient (contrôle « git merge origin/recette ») : publier l'ancienne, dont les tests
    finissent plus tard, remettrait en ligne la version d'avant."""
    run('git', 'fetch', '-q', 'origin', 'recette', cwd=cwd)
    return lire('git', 'rev-parse', 'origin/recette', cwd=cwd) != sha


def envoyer(sha, branche, neuf=False, cwd=R):
    """Vrai si l'envoi a eu lieu. « neuf » : une branche déjà à ce commit veut dire qu'un autre fil vient de le lancer."""
    r = subprocess.run(['git', 'push', '--porcelain', 'origin', f'{sha}:refs/heads/{branche}'], cwd=cwd, capture_output=True, text=True)
    if r.returncode:
        print(r.stderr.strip()[-300:], flush=True)
    return not r.returncode and not (neuf and re.search(r'^=\t', r.stdout, re.M))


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
    p.add_argument('--petit', action='store_true', help="dans un groupe qui a déjà une nouvelle version X.Y : ce que j'apporte n'est qu'un correctif")
    p.add_argument('--repare', action='store_true', help='ce commit corrige une recette dont les tests ont échoué')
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
    deja = groupe()
    if deja and not contient(sha, deja):
        stop("d'autres tickets finis attendent la prochaine recette. Les rejoindre : « git merge origin/attente », garder une seule version "
             '(la plus haute) et une seule entrée au journal, reconstruire, rejouer les tests touchés, relancer. Un conflit dans le '
             'code (autre que version, journal et fichiers générés) se fait relire par testeur et securite avant.')
    base = lire('git', 'merge-base', 'origin/main', sha)
    if base == sha:  # déjà dans main : on compare au commit précédent, pas à lui-même
        base = sha + '~1'
    # comparé à la dernière recette (ou au groupe rejoint, déjà relu), pas à main : un correctif d'une version déjà relue n'est pas un
    # gros ticket, et ce qui serait entré dans main sans recette est vu quand même
    relu = deja or 'origin/recette'
    pourquoi = gros_ticket(version_de(relu), version_de(sha), lire('git', 'diff', '--name-only', '--no-renames', relu, sha).split('\n'))
    # le groupe, ou la recette en test, porte déjà la nouvelle version : le numéro ne dit plus si CE ticket est gros, le fil doit le dire
    publiee = derniere_publiee(dest)
    if not pourquoi and not a.petit and sha not in (deja, lire('git', 'rev-parse', 'origin/recette')) and gros_ticket(version_de(publiee or 'origin/recette'), version_de(sha), []):
        pourquoi = 'la prochaine recette porte déjà une nouvelle version ; un simple correctif se déclare avec --petit'
    if (pourquoi or a.architecte) and not avis_ok(a.architecte):
        stop(f'avis architecte absent ou non favorable ({pourquoi or "avis donné"}) : voir « Les deux échanges », compétence chantier.')
    # le kanban avance d'après ces numéros (#180). Comparé à la dernière recette PUBLIÉE : la branche « recette », elle,
    # avance avant les tests, et relancer après un échec oublierait les tickets du premier essai
    avant = derniere_publiee(dest) or lire('git', 'rev-parse', 'origin/recette')
    cites = flux.tickets_cites(flux.messages(sha, avant))
    # ceux que CE fil apporte ; tous, quand il ne fait que relancer un commit déjà envoyé
    miens = flux.tickets_cites(flux.messages(sha, avant, deja, 'origin/recette')) or (set() if a.hors_ticket else cites)
    if not a.hors_ticket and not cites:
        stop('aucun ticket cité depuis la dernière recette : écrire « (#12) » dans un message de commit, ou --hors-ticket.')
    run(sys.executable, '_source/scripts/check_docs.py')
    run(sys.executable, '_source/scripts/controles.py', '--base', base)
    run('node', '--test', '_source/tests/unit.js')
    if not genere_a_jour(sha):
        stop('index.html ou sw.js ne correspond pas aux sources (fusion sans reconstruction ?) : lancer build_repo.py, enregistrer, relancer.')
    controle_version(sha, dest, controles_ci(lire('git', 'rev-parse', 'origin/recette')))
    if not envoyer(sha, GROUPE):
        entre = groupe()  # relit la branche : quelqu'un est entré, ou l'envoi lui-même a échoué
        if not entre or contient(sha, entre):
            stop("envoi refusé par GitHub (message ci-dessus) : relancer.")
        stop("un autre ticket vient d'entrer dans le groupe : « git merge origin/attente », reconstruire, puis relancer.")
    # codé et relu : sa place de chantier est rendue, le robot peut lancer le ticket suivant
    subprocess.run([sys.executable, '_source/scripts/flux.py', 'fini', avant, sha], cwd=R)
    moi = sha
    for _ in range(5):
        sha = attendre_son_tour(moi, dest, a.repare)
        if not sha:
            en_ligne = derniere_publiee(dest)
            sortis = miens & flux.tri(flux.messages(en_ligne, avant))[1]
            if sortis:
                stop(f"{', '.join(f'#{n}' for n in sorted(sortis))} retiré du groupe par le fil qui a réparé : remettre son code (annuler l'annulation), corriger, prendre la version suivante, puis relancer.")
            print(f'Publiée avec le groupe : {version_de(en_ligne)}. Tickets déplacés par le fil qui a lancé.')
            return
        deja_la = lire('git', 'rev-parse', 'origin/recette') == sha  # fil disparu pendant les tests : rien à renvoyer, on publie
        if envoyer(sha, 'recette', neuf=not deja_la):
            break
        print('Un autre fil est parti au même moment : retour à l\'attente.', flush=True)
    else:
        stop('envoi refusé cinq fois sur la branche « recette » : regarder pourquoi sur GitHub, puis relancer.')
    avant = derniere_publiee(dest) or lire('git', 'rev-parse', 'origin/recette')
    print(f'Attente des tests GitHub (5 min environ, 30 sur un code plus ancien que les tests en parallèle ; {ATTENTE} au plus)…', flush=True)
    debut = time.time()
    for _ in range(ATTENTE * 4):
        time.sleep(15)
        runs = controles_ci(sha)
        e = etat_ci(runs) if runs is not None else 'attente'
        if e == 'vert':
            print(attente_courte((time.time() - debut) / 60) or 'Tests GitHub au vert.', flush=True)
            break
        if e == 'rouge':
            stop('tests GitHub au rouge sur ce commit. Ce fil corrige pour tout le groupe, ou en retire le ticket fautif '
                 '(« git revert », ligne « Retrait #N »), puis relance avec --repare.')
    else:
        stop(f'tests GitHub sans résultat après {ATTENTE} minutes : regarder ce qui bloque sur GitHub. Aucun test créé : faire un nouveau commit, puis relancer.')
    if depassee(sha):
        stop('une recette plus récente, qui contient celle-ci, est partie pendant les tests : c\'est elle qui sera publiée, avec tes tickets. '
             'Si elle échoue, son fil corrige pour les deux ; si elle est abandonnée : « git merge origin/recette », puis relancer.')
    if derniere_publiee(dest) == sha:  # deux relais en même temps : une seule publication
        print('Déjà publiée par un autre fil du groupe.')
        return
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
    # --hors-ticket ne vaut que pour ce fil : les tickets du groupe, eux, passent en recette
    if any(flux.tri(flux.messages(sha, avant))) and subprocess.run([sys.executable, '_source/scripts/flux.py', 'recette', avant, sha, version], cwd=R).returncode:
        print('ATTENTION : les tickets ne sont pas passés « En recette », à relancer : '
              f'python3 _source/scripts/flux.py recette {avant} {sha} {version}')


if __name__ == '__main__':
    main()
