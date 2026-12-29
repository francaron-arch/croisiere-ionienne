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
import argparse, datetime, fcntl, json, os, re, shutil, subprocess, sys, tempfile, time
sys.dont_write_bytecode = True  # un __pycache__ rendrait le dépôt « non enregistré »
import flux  # noqa: E402  déplace les tickets une fois la recette publiée

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
APPLI = 'francaron-arch/croisiere-ionienne'
os.environ['RECETTE_PAR_SCRIPT'] = '1'  # laisse passer nos envois au garde-fou (.githooks/pre-push)
JOB = 'doc-et-tests'
ATTENTE = 45  # minutes. Les tests en prennent 6 environ depuis qu'ils sont tous en parallèle (#306, #458), 28 avant : abandonner avant oblige à tout relancer (#134, #231)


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


def prochain_pas(moi, tete, contient_moi, publie, prise, libre_depuis, rouge=False, repare=False, a_moi=False):
    """Ce que fait ce script pendant qu'il attend son tour. « contient_moi » : la tête du groupe contient mon commit.
    Le dernier arrivé lance pour tous. S'il a disparu, un autre prend le relais : un groupe prêt ne reste pas à quai.
    Tests au rouge : seul le fil qui répare relance, les autres repartiraient avec le même défaut.
    « a_moi » : la recette en test est celle que ce clone a lancée ; aucun autre fil à attendre, on reprend tout de suite."""
    if publie: return 'publiee'
    if not contient_moi: return 'retire'
    if prise: return 'attendre'
    if rouge and not repare: return 'bloque' if libre_depuis >= PATIENCE * (1 if tete == moi else 2) else 'attendre'  # réparateur disparu : la tête du groupe d'abord, pas tous ensemble
    return 'partir' if a_moi or tete == moi or libre_depuis >= RELAIS else 'attendre'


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
PUBLIES = ('index.html', 'sw.js', 'fb.js', 'config.js', 'manifest.webmanifest', 'icons', 'photos', 'vendor', 'cartes', 'demo', 'firestore.rules')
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


GENERES = ('index.html', 'sw.js', 'fb.js', 'demo', '_source/v3/fb/fb.js')  # la liste de checks.yml et de deploy.yml


def en_retard(sha, cwd=R):
    """Fichiers fabriqués qui ne correspondent pas aux sources de ce commit. Après « git merge origin/attente », oublier de reconstruire
    passerait la recette (elle reconstruit) et ferait refuser la mise en production, donc après l'« OK prod » (fb.js, le 27/12 : #458)."""
    with tempfile.TemporaryDirectory() as tmp:
        copie, fb, outils = os.path.join(tmp, 'appli'), [], os.path.join(tmp, 'fb')
        run('git', 'worktree', 'add', '-q', '--detach', copie, sha, cwd=cwd)
        try:
            if os.path.isfile(copie + '/_source/outils-fb/package-lock.json'):  # fb.js se refait avec les versions figées, comme à la mise en production
                shutil.copytree(copie + '/_source/outils-fb', outils)
                run('npm', 'install', '--prefix', outils, '--no-audit', '--no-fund', '--silent')
                fb = ['--fb']
            with open(os.path.join(copie, 'index.html'), encoding='utf-8') as h: m = re.search(r'window\.APPV="v[^"]*· ([^"]*)"', h.read())
            run('env', 'BUILD=' + outils, sys.executable, '_source/scripts/build_repo.py', m.group(1) if m else 'sans date', *fb, cwd=copie)
            return lire('git', 'diff', '--name-only', '--', *GENERES, cwd=copie).split()
        finally:
            run('git', 'worktree', 'remove', '--force', copie, cwd=cwd)


# lus sur main par la mise en production, jamais dans la recette
OUTILS_MAIN = ('.github/workflows/deploy.yml', '.github/workflows/checks.yml', '.github/workflows/ecrans.yml',
               '_source/scripts/controles.py', '_source/scripts/controles-autorises.txt', '_source/scripts/publication.py')


def outils_differents(sha, cwd=R):
    """(outils que la recette change et que main n'a pas encore, outils que main seul a changés depuis) : la mise en production
    se sert de ceux de main (#458). Les premiers sont à faire entrer dans main ; les seconds, à reprendre dans la recette."""
    base = lire('git', 'merge-base', 'origin/main', sha, cwd=cwd)
    change = lambda a, b: set(lire('git', 'diff', '--name-only', a, b, '--', *OUTILS_MAIN, cwd=cwd).split())
    ecart, miens = change('origin/main', sha), change(base, sha)
    return sorted(ecart & miens), sorted(ecart & change(base, 'origin/main'))


def dire_outils(sha):
    """Affiché avant l'envoi (à temps pour reprendre main) et après la publication (à faire avant l'« OK prod »)."""
    miens, main = outils_differents(sha)
    if miens:
        print("AVANT L'« OK prod » : faire entrer ces outils seuls dans main (demande de fusion), sinon la mise en production se sert des anciens : " + ', '.join(miens), flush=True)
    if main:
        print("main a des outils plus récents, dont la mise en production se servira (et si checks.yml ou ecrans.yml en sont, elle rejouera tous les tests). Pour l'éviter, « git merge origin/main » avant la recette : " + ', '.join(main), flush=True)
    return main


def controles_de_main(prod):
    """Les contrôles de main, plus récents que ceux d'ici, sur ce commit : ce sont eux que la mise en production lancera."""
    with tempfile.TemporaryDirectory() as tmp:
        for f in ('controles.py', 'controles-autorises.txt'):
            with open(os.path.join(tmp, f), 'w', encoding='utf-8') as h: h.write(lire('git', 'show', 'origin/main:_source/scripts/' + f) + '\n')
        run(sys.executable, os.path.join(tmp, 'controles.py'), '--repo', R, '--base', prod)


def derniere_prod(sha, cwd=R):
    """Étiquette de la dernière mise en production contenue dans ce commit, la base de comparaison de deploy.yml ; None s'il n'y en a pas."""
    return max(lire('git', 'tag', '-l', 'prod/*', '--merged', sha, '--no-contains', sha, cwd=cwd).split(), default=None)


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


def marque(cwd=R):
    """Fichier de cette copie de travail (jamais envoyé) qui retient le dernier commit qu'elle a elle-même mis sur « recette »."""
    return os.path.join(cwd, lire('git', 'rev-parse', '--git-dir', cwd=cwd), 'recette-lancee')


def seul(cwd=R):
    """Verrou rendu tout seul à la fin du script, même coupé : depuis qu'une relance n'attend plus, un second script lancé ici
    pendant que le premier tourne publierait en même temps que lui."""
    h = open(os.path.join(os.path.dirname(marque(cwd)), 'recette-verrou'), 'w')
    try:
        fcntl.flock(h, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        h.close()
        stop('un autre recette.py tourne déjà depuis cette copie : le laisser finir (ou l\'arrêter), puis relancer.')
    return h


def lancee(cwd=R):
    try:
        with open(marque(cwd), encoding='utf-8') as h:
            return h.read().strip()
    except OSError:
        return ''


def noter_lancee(sha, cwd=R):
    with open(marque(cwd), 'w', encoding='utf-8') as h:
        h.write(sha + '\n')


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
        # relance après un échec ou une coupure : c'est moi que j'attendrais. Un commit neuf, lui, laisse finir des tests en cours :
        # mon premier script tourne peut-être encore
        a_moi = lancee() == en_test and (sha == en_test or etat_ci(runs or []) != 'attente')
        prise = runs is None or not a_moi and muets < 40 and occupee(en_test, publiee, runs, datetime.datetime.now(datetime.timezone.utc))
        libre = None if prise else libre or time.time()
        pas = prochain_pas(sha, tete, bool(tete) and contient(tete, sha) or contient(en_test, sha),
                           bool(publiee) and contient(publiee, sha), prise, (time.time() - (libre or time.time())) / 60, en_test != publiee and etat_ci(runs or []) == 'rouge', repare, a_moi)
        if a_moi and sha == en_test != publiee and not repare and etat_ci(runs or []) == 'rouge':
            stop('les tests de ta recette sont au rouge sur ce commit : corriger (ou retirer le ticket fautif, « git revert », ligne '
                 '« Retrait #N »), « git merge origin/attente » si d\'autres attendent, puis relancer avec --repare.')
        if pas == 'publiee':
            return None
        if pas == 'retire':
            stop('ce code a été retiré du groupe : voir avec le fil qui l\'a retiré.')
        if pas == 'bloque':
            stop(f'tests au rouge depuis {PATIENCE} minutes et personne ne répare. Ce fil prend la suite : corriger (ou retirer le ticket fautif), puis relancer avec --repare.')
        if pas == 'partir':
            if a_moi and sha == en_test:  # ma recette, déjà envoyée : la finir avant le groupe qui s'est formé depuis
                return en_test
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
    verrou = seul()  # noqa: F841  tenu jusqu'à la sortie
    sha = lire('git', 'rev-parse', 'HEAD')
    if lire('git', 'rev-parse', '--is-shallow-repository') == 'true':  # copie partielle (conteneur neuf) : la dernière mise en production n'y serait pas
        run('git', 'fetch', '-q', '--unshallow', 'origin')
    run('git', 'fetch', '-q', '--tags', 'origin', 'main', 'recette')
    if subprocess.run(['git', 'merge-base', '--is-ancestor', 'origin/recette', sha], cwd=R).returncode:
        stop("la recette en cours contient des changements absents d'ici : « git merge origin/recette » d'abord.")
    deja = groupe()
    # ma propre recette interrompue (tests en cours ou publication ratée) : la finir, même si d'autres attendent déjà derrière
    reprise = lancee() == sha == lire('git', 'rev-parse', 'origin/recette') != derniere_publiee(dest)
    if reprise:
        deja = None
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
    prod, main_seul = derniere_prod(sha), dire_outils(sha)
    if prod:  # la comparaison que fera la mise en production : refuser maintenant, pas après l'« OK prod » (#458)
        run(sys.executable, '_source/scripts/controles.py', '--base', prod)
        # si la recette les a changés elle aussi, ceux de main ne connaissent pas encore ses autorisations : dire_outils le signale
        if any('controles' in f for f in main_seul) and not any('controles' in f for f in outils_differents(sha)[0]):
            controles_de_main(prod)
    else:
        print('ATTENTION : aucune mise en production dans ce commit, la mise en production le refuserait.', flush=True)
    run('node', '--test', '_source/tests/unit.js')
    vieux_fichiers = en_retard(sha)
    if vieux_fichiers:
        stop(f"{', '.join(vieux_fichiers)} ne correspond pas aux sources (fusion sans reconstruction ?) : lancer build_repo.py (--fb pour fb.js), enregistrer, relancer.")
    controle_version(sha, dest, controles_ci(lire('git', 'rev-parse', 'origin/recette')))
    if not reprise and not envoyer(sha, GROUPE):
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
            noter_lancee(sha)
            break
        print('Un autre fil est parti au même moment : retour à l\'attente.', flush=True)
    else:
        stop('envoi refusé cinq fois sur la branche « recette » : regarder pourquoi sur GitHub, puis relancer.')
    avant = derniere_publiee(dest) or lire('git', 'rev-parse', 'origin/recette')
    print(f'Attente des tests GitHub (6 min environ, 25 sur un code plus ancien que le partage du 27/12 ; {ATTENTE} au plus)…', flush=True)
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
    run('git', 'fetch', '-q', 'origin', 'main')  # main a pu avancer pendant l'attente
    dire_outils(sha)


if __name__ == '__main__':
    main()
