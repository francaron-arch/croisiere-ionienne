"""Garde-fou des envois (.githooks/pre-push), barrière de recette (recette.py et hook) et fabrication des tickets de retour (retours.py).
  python3 _source/tests/agentique-test.py
"""
import json, os, re, subprocess, sys, unittest, tempfile, textwrap
from unittest import mock

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(R, '_source/scripts'))
import flux, publication, recette, retours  # noqa: E402
sys.path.insert(0, os.path.join(R, '.claude/hooks'))
from push_cible import cible  # noqa: E402

HOOK = os.path.join(R, '.claude/hooks/check-before-push.sh')


def hook(cmd):
    return subprocess.run(['sh', HOOK], input=json.dumps({'tool_input': {'command': cmd}}), capture_output=True, text=True)


class Recette(unittest.TestCase):
    def test_le_script_demarre(self):
        # il avait perdu sa fonction d'entrée : rien ne le voyait, faute de le lancer
        chemin = os.path.join(os.path.dirname(os.path.abspath(recette.__file__)), 'recette.py')
        r = subprocess.run([sys.executable, chemin, '--testeur', 'non', '--securite', 'non'], capture_output=True, text=True)
        self.assertIn('avis testeur absent', r.stderr)

    def test_relance_sa_propre_recette_sans_attendre(self):
        """Relancé après un échec ou une coupure, le fil qui a lancé ne s'attend pas lui-même : ni dix minutes, ni le groupe formé depuis."""
        moi, autre, vert = 'a' * 40, 'b' * 40, [{'name': recette.JOB, 'status': 'completed', 'conclusion': 'success', 'started_at': '2099-01-01T00:00:00Z', 'completed_at': '2099-01-01T00:00:00Z'}]
        for marque, groupe, attend in ((moi, None, moi), (moi, autre, moi), ('', None, None)):
            with mock.patch.multiple(recette, groupe=lambda *a: groupe, lire=lambda *a, **k: moi, derniere_publiee=lambda d: None, controles_ci=lambda s: vert,
                                     contient=lambda t, s, *a: True, controle_version=lambda *a: None, lancee=lambda *a: marque), \
                    mock.patch.object(recette.time, 'sleep', side_effect=InterruptedError):
                if attend:
                    self.assertEqual(recette.attendre_son_tour(moi, 'x'), attend)
                else:  # la recette d'un autre fil : on lui laisse le temps de la publier
                    with self.assertRaises(InterruptedError): recette.attendre_son_tour(moi, 'x')
        en_cours = [{**vert[0], 'status': 'in_progress', 'conclusion': None, 'started_at': '2099-01-01T00:00:00Z'}]
        with mock.patch.multiple(recette, groupe=lambda *a: autre, lire=lambda *a, **k: moi, derniere_publiee=lambda d: None, controles_ci=lambda s: en_cours,
                                 contient=lambda t, s, *a: True, lancee=lambda *a: moi), mock.patch.object(recette.time, 'sleep', side_effect=InterruptedError):
            with self.assertRaises(InterruptedError): recette.attendre_son_tour(autre, 'x')  # commit neuf, mes premiers tests tournent encore

    def test_reprise_au_rouge_dite_tout_de_suite(self):
        moi, rouge = 'a' * 40, [{'name': recette.JOB, 'status': 'completed', 'conclusion': 'failure', 'started_at': '1', 'completed_at': '1'}]
        with mock.patch.multiple(recette, groupe=lambda *a: None, lire=lambda *a, **k: moi, derniere_publiee=lambda d: None, controles_ci=lambda s: rouge,
                                 contient=lambda t, s, *a: True, lancee=lambda *a: moi), mock.patch.object(recette.time, 'sleep', side_effect=InterruptedError):
            with self.assertRaisesRegex(SystemExit, 'au rouge'): recette.attendre_son_tour(moi, 'x')

    def test_un_seul_script_a_la_fois(self):
        with tempfile.TemporaryDirectory() as d:
            subprocess.run(['git', 'init', '-q', d], check=True)
            premier = recette.seul(d)
            with self.assertRaisesRegex(SystemExit, 'tourne déjà'): recette.seul(d)
            premier.close(); recette.seul(d).close()

    def test_marque_de_lancement(self):
        with tempfile.TemporaryDirectory() as d:
            subprocess.run(['git', 'init', '-q', d], check=True)
            self.assertEqual(recette.lancee(d), ''); recette.noter_lancee('abc', d); self.assertEqual(recette.lancee(d), 'abc')
            self.assertEqual(subprocess.run(['git', 'status', '--porcelain'], cwd=d, capture_output=True, text=True).stdout, '')

    def test_avis(self):
        self.assertTrue(recette.avis_ok('OK : 6 critères vérifiés'))
        for mauvais in ('', 'OK', 'KO : un bug bloquant', 'Okay je pense que ça va', 'OK : KO sur 3 critères'):
            self.assertFalse(recette.avis_ok(mauvais), mauvais)

    def test_attente_plus_longue_que_les_tests(self):
        self.assertGreaterEqual(recette.ATTENTE, 40)  # 28 minutes relevées le 25/12, avec de la marge (#134, #231)
        self.assertIsNone(recette.attente_courte(28)); self.assertIn('augmenter ATTENTE', recette.attente_courte(recette.ATTENTE - 5))

    def test_etat_ci(self):
        def r(c, h, s='completed'): return {'name': 'doc-et-tests', 'status': s, 'conclusion': c, 'started_at': h}
        self.assertEqual(recette.etat_ci([]), 'attente')
        self.assertEqual(recette.etat_ci([r('success', '1'), r(None, '2', 'in_progress')]), 'attente')
        self.assertEqual(recette.etat_ci([r('success', '1'), r('failure', '2')]), 'rouge')
        self.assertEqual(recette.etat_ci([r('success', '1'), {'name': 'autre'}]), 'vert')

    def test_architecte_exige_avant_tout_envoi(self):
        """Le vrai recette.py, dans des dépôts jetables : comparé à la dernière recette, pas à main."""
        with tempfile.TemporaryDirectory() as d:
            app, rec, src = (os.path.join(d, x) for x in ('appli', 'recette', 'origine.git'))
            env = {**{k: v for k, v in os.environ.items() if not k.startswith('GIT_')}, 'GIT_CONFIG_GLOBAL': os.devnull,
                   'GIT_AUTHOR_NAME': 't', 'GIT_AUTHOR_EMAIL': 't@t', 'GIT_COMMITTER_NAME': 't', 'GIT_COMMITTER_EMAIL': 't@t'}
            def git(*a, cwd=app): return subprocess.run(['git', *a], cwd=cwd, env=env, capture_output=True, text=True, check=True).stdout.strip()
            os.makedirs(os.path.join(app, '_source/scripts')); os.makedirs(rec)
            subprocess.run(['cp', recette.__file__, flux.__file__, os.path.join(app, '_source/scripts/')], check=True)
            with open(os.path.join(app, '_source/scripts/check_docs.py'), 'w') as h:
                h.write('raise SystemExit("ARRET DU TEST")\n')  # la suite n'est pas l'objet de ce cas
            git('init', '-q', '--bare', src, cwd=d); git('init', '-q', cwd=rec); git('init', '-q'); git('remote', 'add', 'origin', src)
            def version(v):
                with open(os.path.join(app, '_source/VERSION'), 'w') as h: h.write(v + '\n')
                git('add', '-A'); git('commit', '-qm', v + ' (#1)')
            def essai(*a):
                r = subprocess.run([sys.executable, '_source/scripts/recette.py', '--testeur', 'OK : tout vérifié', '--securite', 'OK : tout vérifié',
                                    '--recette', rec, *a], cwd=app, env=env, capture_output=True, text=True)
                self.assertNotEqual(r.returncode, 0); return r.stdout + r.stderr
            version('2.1.0'); git('push', '-q', 'origin', 'HEAD:main', 'HEAD:recette')
            version('2.2.0'); avant = git('rev-parse', 'origin/recette')
            self.assertIn('avis architecte absent', essai())
            self.assertIn('avis architecte absent', essai('--architecte', 'KO : plan non suivi'))
            self.assertIn('ARRET DU TEST', essai('--architecte', 'OK : le code suit le plan'))
            self.assertEqual(git('ls-remote', src, 'refs/heads/recette').split()[0], avant)
            git('push', '-q', 'origin', 'HEAD:recette')
            version('2.2.1')  # correctif d'une version déjà en recette, pas encore dans main
            self.assertIn('ARRET DU TEST', essai())
            with open(os.path.join(app, 'firestore.rules'), 'w') as h: h.write('règles')
            version('2.2.2'); git('push', '-q', 'origin', 'HEAD:main')  # entré dans main sans recette
            version('2.2.3')
            self.assertIn('règles Firebase changées', essai())
            # sans numéro de ticket, le kanban ne saurait pas ce que contient la recette (#180)
            git('push', '-q', 'origin', 'HEAD:recette')
            # ma recette interrompue, un autre ticket déjà en attente derrière : reprise, sans devoir le rejoindre
            moi = git('rev-parse', 'HEAD'); git('commit', '-q', '--allow-empty', '-m', 'autre (#2)'); git('push', '-q', 'origin', 'HEAD:attente'); git('reset', '-q', '--hard', moi)
            self.assertIn("d'autres tickets finis attendent", essai())
            recette.noter_lancee(moi, app); self.assertIn('ARRET DU TEST', essai('--hors-ticket'))
            os.remove(recette.marque(app)); git('push', '-q', 'origin', ':attente')
            publie = git('rev-parse', '--short', 'HEAD')
            # tests au rouge après l'envoi : la branche a avancé, la recette en ligne non. Relancer retrouve ses tickets
            git('remote', 'add', 'origin', os.path.join(d, 'loin.git'), cwd=rec); git('init', '-q', '--bare', os.path.join(d, 'loin.git'), cwd=d)
            def en_ligne(sha): git('commit', '-q', '--allow-empty', '-m', f'Recette 2.2.0 ({sha}) : relectures OK', cwd=rec); git('push', '-q', 'origin', 'HEAD:main', cwd=rec)
            en_ligne(git('rev-parse', '--short', 'HEAD~1')); self.assertIn('ARRET DU TEST', essai())
            en_ligne(publie); git('commit', '-q', '--allow-empty', '-m', 'sans numéro')
            self.assertIn('aucun ticket cité', essai())
            self.assertIn('ARRET DU TEST', essai('--hors-ticket'))

    def test_recette_depassee(self):
        """Deux recettes qui finissent dans le désordre : l'ancienne ne remplace pas la plus récente (#287)."""
        with tempfile.TemporaryDirectory() as d:
            app, src = os.path.join(d, 'appli'), os.path.join(d, 'origine.git')
            env = {**{k: v for k, v in os.environ.items() if not k.startswith('GIT_')}, 'GIT_CONFIG_GLOBAL': os.devnull,
                   'GIT_AUTHOR_NAME': 't', 'GIT_AUTHOR_EMAIL': 't@t', 'GIT_COMMITTER_NAME': 't', 'GIT_COMMITTER_EMAIL': 't@t'}
            def git(*a, cwd=app): return subprocess.run(['git', *a], cwd=cwd, env=env, capture_output=True, text=True, check=True).stdout.strip()
            os.makedirs(app); git('init', '-q', '--bare', src, cwd=d); git('init', '-q'); git('remote', 'add', 'origin', src)
            def envoi():
                git('commit', '-q', '--allow-empty', '-m', 'x'); git('push', '-q', 'origin', 'HEAD:recette'); return git('rev-parse', 'HEAD')
            un = envoi(); self.assertFalse(recette.depassee(un, app))
            deux = envoi(); self.assertTrue(recette.depassee(un, app)); self.assertFalse(recette.depassee(deux, app))

    def test_groupe_qui_part(self):
        """Regroupement (#306) : le dernier arrivé lance pour tous, une seule fois."""
        pas = recette.prochain_pas
        self.assertEqual(pas('a', 'a', True, False, False, 0), 'partir')
        self.assertEqual(pas('a', 'a', True, False, True, 0), 'attendre')      # une recette est en test
        self.assertEqual(pas('a', 'b', True, False, False, 0), 'attendre')     # b me contient : c'est lui qui lance
        self.assertEqual(pas('a', 'b', True, False, False, 11), 'partir')      # b a disparu
        self.assertEqual(pas('a', None, True, True, False, 0), 'publiee')
        self.assertEqual(pas('a', 'b', False, False, False, 0), 'retire')
        self.assertEqual(pas('a', 'a', True, False, False, 50, rouge=True), 'attendre')  # pas deux fois le même défaut
        self.assertEqual(pas('a', 'b', True, False, False, 60, rouge=True), 'attendre')
        self.assertEqual(pas('a', 'a', True, False, False, 60, rouge=True), 'bloque')    # le réparateur a disparu : la tête d'abord
        self.assertEqual(pas('a', 'b', True, False, False, 120, rouge=True), 'bloque')
        self.assertEqual(pas('a', 'a', True, False, False, 0, rouge=True, repare=True), 'partir')

    def test_place_de_recette(self):
        d = recette.datetime.datetime(2026, 12, 25, 23, 0, tzinfo=recette.datetime.timezone.utc)
        r = lambda etat, fin=None, debut='2026-12-25T22:45:00Z', fini='2026-12-25T22:55:00Z': [{'name': recette.JOB, 'status': etat, 'conclusion': fin, 'started_at': debut, 'completed_at': fini}]
        occ = lambda runs, tete='b': recette.occupee(tete, 'a', runs, d)
        self.assertFalse(occ([], 'a')); self.assertTrue(occ([])); self.assertTrue(occ(r('in_progress')))
        self.assertFalse(occ(r('in_progress', debut='2026-12-25T21:00:00Z')))  # bloquée depuis deux heures
        self.assertTrue(occ(r('completed', 'success'))); self.assertFalse(occ(r('completed', 'success', fini='2026-12-25T22:40:00Z')))
        self.assertFalse(occ(r('completed', 'failure')))

    def test_une_version_un_contenu(self):
        self.assertTrue(recette.version_prise('2.8.0', '2.8.0', '2.9.0', 'attente'))
        self.assertTrue(recette.version_prise('2.9.0', '2.8.0', '2.9.0', 'attente'))  # partie pendant que je finissais
        self.assertFalse(recette.version_prise('2.9.0', '2.8.0', '2.9.0', 'rouge')); self.assertFalse(recette.version_prise('2.9.1', '2.8.0', '2.9.0', 'vert'))
        self.assertTrue(recette.version_prise('2.7.9', '2.8.0', '2.9.0', 'rouge')); self.assertFalse(recette.version_prise('2.10.0', '2.9.0', '2.9.0', 'vert'))
        with open(os.path.join(R, '.github/workflows/deploy.yml'), encoding='utf-8') as h: s = h.read()
        bout = s[s.index('- name: Le commit publié en recette'):]; code = textwrap.dedent(bout[bout.index('run: |\n') + 7:bout.index('      # le script et sa liste')])
        with tempfile.TemporaryDirectory() as d:  # la vraie étape, sur un faux journal de recette
            j = os.path.join(d, 'journal'); subprocess.run(['git', 'init', '-q', j], check=True)
            subprocess.run(['git', '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'Recette 2.9.0 (aaaaaaa) : relectures OK'], cwd=j, check=True)
            for v, sha, passe in (('2.9.0', 'a' * 40, True), ('2.9.0', 'b' * 40, False), ('2.9.1', 'a' * 40, False)):
                r = subprocess.run(['bash', '-e', '-c', code.replace('/tmp/', d + f'/{v}{sha[0]}')], env={**os.environ, 'VERSION': v, 'SHA': sha, 'JOURNAL': j}, capture_output=True, text=True)
                self.assertEqual(r.returncode == 0, passe, r.stdout + r.stderr)

    def test_refuse_ce_que_la_production_refuserait(self):
        """Un fichier fabriqué en retard, fb.js compris, est nommé ; un outil pas encore dans main est signalé (#458)."""
        with open(os.path.join(R, '.github/workflows/checks.yml'), encoding='utf-8') as h: c = h.read()
        with open(os.path.join(R, '.github/workflows/deploy.yml'), encoding='utf-8') as h: d = h.read()
        for y in (c, d): self.assertLessEqual(set(re.search(r'git diff --exit-code --stat -- (.*)', y).group(1).split()), set(recette.GENERES))
        self.assertNotIn('continue-on-error', c[c.index('- name: index.html, sw.js et fb.js'):c.index('- name: ESLint')])
        with tempfile.TemporaryDirectory() as t:
            env = {'GIT_CONFIG_GLOBAL': os.devnull, 'GIT_AUTHOR_NAME': 't', 'GIT_AUTHOR_EMAIL': 't@t', 'GIT_COMMITTER_NAME': 't', 'GIT_COMMITTER_EMAIL': 't@t'}
            def git(*a): return subprocess.run(['git', *a], cwd=t, env={**os.environ, **env}, check=True, capture_output=True, text=True).stdout.strip()
            def pose(**f):
                for n, x in f.items():
                    n = {'index': 'index.html', 'fb': 'fb.js', 'source': '_source/s', 'build': '_source/scripts/build_repo.py', 'deploy': '.github/workflows/deploy.yml'}[n]
                    os.makedirs(os.path.dirname(f'{t}/{n}') or t, exist_ok=True)
                    with open(f'{t}/{n}', 'w') as h: h.write(x)
                git('add', '-A'); git('commit', '-qm', 'x'); return git('rev-parse', 'HEAD')
            git('init', '-q')
            un = pose(index='a', fb='a', source='a', deploy='a', build="s = open('_source/s').read()\nfor f in ('index.html', 'fb.js'): open(f, 'w').write(s)\n")
            git('tag', '-a', 'prod/1-v1', '-m', 'x'); git('update-ref', 'refs/remotes/origin/main', un)
            self.assertEqual(recette.en_retard(un, t), []); self.assertIsNone(recette.derniere_prod(un, t))
            deux = pose(source='b', index='b'); self.assertEqual(recette.en_retard(deux, t), ['fb.js'])
            self.assertEqual(recette.derniere_prod(deux, t), 'prod/1-v1'); self.assertEqual(recette.outils_differents(deux, t), ([], []))
            trois = pose(deploy='b'); self.assertEqual(recette.outils_differents(trois, t), (['.github/workflows/deploy.yml'], []))
            git('update-ref', 'refs/remotes/origin/main', trois); self.assertEqual(recette.outils_differents(trois, t), ([], [])); self.assertEqual(recette.outils_differents(deux, t), ([], ['.github/workflows/deploy.yml']))  # main seul a avancé
            quatre = pose(deploy='c'); git('update-ref', 'refs/remotes/origin/main', quatre); git('checkout', '-q', trois); cinq = pose(deploy='d')
            self.assertEqual(recette.outils_differents(cinq, t), (['.github/workflows/deploy.yml'], ['.github/workflows/deploy.yml']))  # les deux ont changé le même

    def test_retrait_du_groupe(self):
        """Un ticket retiré reste « En cours » ; remis plus tard, il revient (messages du plus récent au plus ancien)."""
        sans = ['Version sans lui\n\nRetrait #2', 'travail (#3)', 'travail (#2)']
        self.assertEqual(flux.tri(sans), ({3}, {2})); self.assertEqual(flux.tri(['refait (#2)'] + sans), ({2, 3}, set()))
        self.assertEqual(flux.tri(['Revert "x (#2)"\n\nRetrait #2, #4']), (set(), {2, 4}))
        self.assertEqual(flux.tickets_cites(['Revert "Revert "travail (#2)""', 'Retrait #2']), {2})

    def test_groupe_dans_un_vrai_depot(self):
        """Branche absente, groupe en attente, puis groupe parti : lus dans un dépôt jetable."""
        with tempfile.TemporaryDirectory() as d:
            app, src = os.path.join(d, 'appli'), os.path.join(d, 'origine.git')
            env = {**{k: v for k, v in os.environ.items() if not k.startswith('GIT_')}, 'GIT_CONFIG_GLOBAL': os.devnull,
                   'GIT_AUTHOR_NAME': 't', 'GIT_AUTHOR_EMAIL': 't@t', 'GIT_COMMITTER_NAME': 't', 'GIT_COMMITTER_EMAIL': 't@t'}
            def git(*a, cwd=app): return subprocess.run(['git', *a], cwd=cwd, env=env, capture_output=True, text=True, check=True).stdout.strip()
            os.makedirs(app); git('init', '-q', '--bare', src, cwd=d); git('init', '-q'); git('remote', 'add', 'origin', src)
            def envoi(b): git('commit', '-q', '--allow-empty', '-m', 'x'); git('push', '-q', 'origin', 'HEAD:refs/heads/' + b); return git('rev-parse', 'HEAD')
            un = envoi('recette'); self.assertIsNone(recette.groupe(app))
            deux = envoi('attente'); self.assertEqual(recette.groupe(app), deux)
            self.assertTrue(recette.contient(deux, un, app)); self.assertFalse(recette.contient(un, deux, app))
            git('push', '-q', 'origin', 'HEAD:refs/heads/recette'); self.assertIsNone(recette.groupe(app))

    def test_fini_rend_la_place(self):
        t = lambda n, e, *l: {'number': n, 'state': 'open', 'title': 'x', 'body': '', 'labels': [{'name': x} for x in (flux.ETAPE[e], *l)]}
        self.assertEqual(flux.apres_fini([t(1, '3'), t(2, '4'), t(3, '3', flux.FINI), t(4, '3', 'Épopée · Méthode et suivi')], {1, 2, 3, 4}), [(1, {'plus': [flux.FINI]})])
        corrige = {**t(5, '4'), 'body': '**Correction :** bouton'}; self.assertEqual([n for n, _ in flux.apres_fini([corrige], {5})], [5])
        self.assertEqual(flux.apres_recette([t(3, '3', flux.FINI)], {3}, '2.9.0')[0][1]['moins'], [flux.FINI])
        # un ticket de la 3.0 cité dans une recette 2.x ne bouge pas (#32) ; en recette 3.0.0, si
        futur = {**t(6, '3'), 'title': '3.0.0 · Voyages'}
        self.assertEqual(flux.apres_recette([futur], {6}, '2.9.0'), [])
        self.assertEqual(flux.apres_recette([futur], {6}, '3.0.0')[0][1]['etape'], '4')
        # ni « Codé » posé par une 2.x (son chantier garde sa place), posé quand la 3.0 arrive
        self.assertEqual(flux.apres_fini([futur], {6}, '2.9.0'), []); self.assertEqual(flux.apres_fini([futur], {6}, '3.0.0'), [(6, {'plus': [flux.FINI]})])
        self.assertEqual(flux.apres_fini([futur], {6}), [] if int(flux.courante().split('.')[0]) < 3 else [(6, {'plus': [flux.FINI]})])

    def test_gros_ticket(self):
        self.assertIsNone(recette.gros_ticket('2.1.0', '2.1.1\n', ['_source/ext/socle.js', 'index.html']))
        self.assertIn('2.2.0', recette.gros_ticket('2.1.3', '2.2.0', []))
        self.assertIn('3.0.0', recette.gros_ticket('2.1.3', '3.0.0', []))
        self.assertIn('Firebase', recette.gros_ticket('2.1.0', '2.1.1', ['firestore.rules']))

    def test_hook_refuse_l_envoi_manuel(self):
        for cmd in ('git push -f origin HEAD:recette', 'git push origin recette && echo ok',
                    'cd ../croisiere-ionienne-recette && git commit -m x && git push'):
            r = hook(cmd)
            self.assertEqual(r.returncode, 2, cmd)
            self.assertIn('recette.py', r.stderr, cmd)

    def test_formes_d_envoi(self):
        for cmd in ('git push -f origin HEAD:refs/heads/recette', "git push origin 'recette'", 'git push origin +recette',
                    'git push origin \\\n HEAD:recette', 'git push origin HEAD:recette # RECETTE_HORS_APPLI=1',
                    'cd ../croisiere-ionienne-recette\ngit push'):
            self.assertEqual(cible(cmd), 'refus', cmd)
        self.assertEqual(cible('git push', cwd='/x/croisiere-ionienne-recette'), 'refus')
        self.assertEqual(cible('git push', branche='recette'), 'refus')
        for cmd in ('git push origin HEAD:livraison # essayé en recette', 'git push origin HEAD:claude/recette',
                    'git commit -m "git push vers recette" && git push origin claude/x',
                    'git -C ../croisiere-ionienne-recette pull && git push origin claude/x',
                    'git push origin HEAD:livraison && git -C ../croisiere-ionienne-recette log -1'):
            self.assertEqual(cible(cmd), 'autre', cmd)

    def test_hook_laisse_le_reste(self):
        for cmd in ('git status', 'python3 _source/scripts/recette.py --testeur "OK : x" --securite "OK : y"',
                    'RECETTE_HORS_APPLI=1 git push origin HEAD:recette'):
            self.assertNotIn('Envoi manuel', hook(cmd).stderr, cmd)


def ticket(n, etape, titre='x', corps='', *autres):
    return {'number': n, 'state': 'open', 'title': titre, 'body': corps, 'labels': [{'name': e} for e in (etape, 'Épopée · Jeu', *autres)]}


class Flux(unittest.TestCase):
    """Les tickets suivent les événements GitHub (#180)."""
    A_FAIRE, EN_COURS, RECETTE = '2 · À faire', '3 · En cours', '4 · En recette à valider'

    def test_tickets_cites(self):
        self.assertEqual(flux.tickets_cites('Lot A : retour (#58), photo (#97 et #104)\n\nmétéo (#146, #138)'), {58, 97, 104, 146, 138})
        self.assertEqual(flux.tickets_cites(['Photo (ticket #58)', 'Suite (#59 : lot 1)', 'Fin (tickets #60, #61)']), {58, 59, 60, 61})
        self.assertEqual(flux.tickets_cites(['Merge pull request #7 from x\nvoir #58 ; (suite de #12)', 'Revert "Photo (#58)"']), set())

    def test_tickets_cites_autrement(self):
        for m, attendu in (('x (closes #58)', {58}), ('x (Ticket #58)', {58}), ('x (#58/#59)', {58, 59}), ('x (#58 & #59)', {58, 59}), ('x (tickets #60 à #63)', {60, 61, 62, 63})):
            self.assertEqual(flux.tickets_cites(m), attendu, m)

    def test_correction_sur_un_ticket_en_prod(self):
        """Il rouvre en recette : sinon sa ligne « Correction » resterait et le flux n'avancerait plus."""
        t = {**ticket(1, '5 · En prod', '2.1.0 · Photo', '**Correction :** en cours\n**PT :** 1'), 'state': 'closed', 'state_reason': 'completed'}
        self.assertEqual(flux.apres_recette([t], {1}, '2.2.0'), [(1, {'etape': '4', 'titre': '2.2.0 · Photo', 'corrige': True})])
        self.assertEqual(flux.sans_correction(t['body']), '**PT :** 1')
        self.assertEqual(flux.apres_recette([{**t, 'body': ''}], {1}, '2.2.0'), [])

    def test_correction_citee_dans_un_retour(self):
        for cite in ('```\n**Correction :** x\n```', '<details>\n**Correction :** x\n</details>'):
            self.assertFalse(flux.en_correction({'body': cite}))
            self.assertEqual(flux.sans_correction(cite + '\n**Correction :** en cours'), cite)

    def test_titre_du_passage(self):
        self.assertEqual(flux.lire_titre('Mise en production 2.2.0'), '2.2.0')
        for t in ('Essai à blanc', 'Mise en production', 'Mise en production ', '', None, 'Mise en production 2.2.0; rm'):
            self.assertIsNone(flux.lire_titre(t), t)

    def test_code_ne_demarre_que_ce_qui_est_decide(self):
        t = [ticket(1, self.A_FAIRE), ticket(2, '1 ter · Idée affinée'), ticket(3, self.RECETTE), ticket(4, self.A_FAIRE)]
        self.assertEqual(flux.apres_code(t, {1, 2, 3}), [(1, {'etape': '3'})])

    def test_recette_pose_la_version(self):
        t = [ticket(1, self.EN_COURS, 'Photo'), ticket(2, self.RECETTE, '2.1.0 · Mer', '**Correction :** en cours'), ticket(3, self.EN_COURS), ticket(4, '1 · Idée')]
        self.assertEqual(flux.apres_recette(t, {1, 2, 4}, '2.2.0'), [(1, {'etape': '4', 'titre': '2.2.0 · Photo', 'corrige': False}), (2, {'etape': '4', 'titre': '2.2.0 · Mer', 'corrige': True})])

    def test_retour_ouvert_reste_en_cours(self):
        """#345, 26/12 : une publication sans la correction le remettait « En recette » à essayer."""
        t = ticket(1, self.EN_COURS, '2.1.0 · Démo', '**Retour ouvert :** 26/12 · à retirer\n**PT :** 1')
        self.assertEqual(flux.apres_recette([t], {1}, '2.2.0'), [(1, {'etape': '3', 'titre': '2.2.0 · Démo', 'corrige': False})])
        self.assertEqual(flux.apres_recette([{**t, 'body': '**PT :** 1'}], {1}, '2.2.0')[0][1]['etape'], '4')
        for cite in ('```\n**Retour ouvert :** x\n```', '<details>\n**Retour ouvert :** x\n</details>'):
            self.assertFalse(flux.retour_ouvert({'body': cite}), cite)

    def test_prod(self):
        t = [ticket(1, self.RECETTE, '2.1.1 · a'), ticket(2, self.RECETTE, '2.2.0 · b'), ticket(3, self.RECETTE, '2.10.0 · c'), ticket(4, self.RECETTE, 'sans version'),
             ticket(5, self.RECETTE, '2.2 · d'), ticket(6, self.RECETTE, '2.2.0 · e', '**Correction :** en cours'), ticket(7, self.EN_COURS, '2.2.0 · f')]
        self.assertEqual([n for n, _ in flux.apres_prod(t, '2.2.0', 'in_progress', '')], [1, 2, 5])
        self.assertEqual(flux.apres_prod(t, '2.2.0', 'in_progress', '')[0][1]['plus'], [flux.EN_COURS])
        self.assertEqual(flux.apres_prod(t, '2.2.0', 'completed', 'success')[0][1]['etape'], '5')
        for r in ('failure', 'cancelled', 'timed_out'):
            c = flux.apres_prod(t, '2.2.0', 'completed', r)[0][1]
            self.assertNotIn('etape', c); self.assertEqual(c['plus'], [flux.ECHOUEE])

    def test_prod_finie_ne_laisse_pas_en_cours(self):
        """Renuméroté ou corrigé pendant la mise en production : l'étiquette part quand même."""
        t = [ticket(1, self.RECETTE, '2.2.1 · a', '', flux.EN_COURS), ticket(2, self.RECETTE, '2.2.0 · b', '**Correction :** en cours', flux.EN_COURS)]
        for r in ('success', 'failure'):
            for _, c in flux.apres_prod(t, '2.2.0', 'completed', r):
                self.assertIn(flux.EN_COURS, c['moins']); self.assertNotIn('etape', c)
            self.assertEqual(len(flux.apres_prod(t, '2.2.0', 'completed', r)), 2)

    def test_retour_arriere_rouvre(self):
        def ferme(n, titre, raison='completed'): return {**ticket(n, '5 · En prod', titre), 'state': 'closed', 'state_reason': raison}
        t = [ferme(1, '2.2.0 · a'), ferme(2, '2.1.0 · b'), ferme(3, 'sans version'), ferme(4, '2.2 · c'), ferme(5, '2.2.0 · d', 'not_planned')]
        self.assertEqual([(n, c['etape']) for n, c in flux.apres_prod(t, '2.1.0', 'completed', 'success')], [(1, '4'), (4, '4')])
        self.assertEqual(flux.apres_prod(t, '2.2.0', 'completed', 'success'), [])

    def test_methode_laissee_de_cote(self):
        t = ticket(1, self.EN_COURS); t['labels'][1]['name'] = 'Épopée · Méthode et suivi'
        self.assertEqual(flux.apres_recette([t], {1}, '2.2.0'), [])

    def test_un_refus_n_arrete_pas_les_autres(self):
        import contextlib, io
        vrai, appels = flux.api, []
        def api(*a, entree=None):
            if '/issues/1' in a[2]: raise RuntimeError('HTTP 502')
            appels.append(a)
        flux.api = api; self.addCleanup(setattr, flux, 'api', vrai)
        t = [ticket(1, self.RECETTE, '2.2.0 · a'), ticket(2, self.RECETTE, '2.2.0 · b')]
        with contextlib.redirect_stdout(io.StringIO()), self.assertRaisesRegex(RuntimeError, '#1'):
            flux.appliquer(t, flux.apres_prod(t, '2.2.0', 'completed', 'success'))
        self.assertEqual(appels[0][1], 'PATCH')  # fermé avant de changer d'étiquette

    def test_ecriture_sans_effacer_ni_bavarder(self):
        """Un faux GitHub : l'épopée reste, rien n'est fermé hors production, le journal public ne dit que des numéros."""
        import contextlib, io
        appels, sortie, vrai = [], io.StringIO(), flux.api
        flux.api = lambda *a, entree=None: appels.append((a, entree))
        self.addCleanup(setattr, flux, 'api', vrai)
        t = [ticket(1, self.RECETTE, '2.2.0 · Secret', '', flux.EN_COURS)]
        with contextlib.redirect_stdout(sortie):
            flux.appliquer(t, flux.apres_prod(t, '2.2.0', 'completed', 'success'))
        self.assertIn({'state': 'closed', 'state_reason': 'completed'}, [e for _, e in appels])
        self.assertFalse([a for a, _ in appels if 'pop' in a[-1]])  # Épopée, encodée ou non
        self.assertNotIn('Secret', sortie.getvalue())
        appels.clear()
        with contextlib.redirect_stdout(sortie):
            flux.appliquer(t, flux.apres_prod(t, '2.2.0', 'completed', 'failure'))
        self.assertFalse([e for _, e in appels if e and 'state' in e])

    def test_commits_lus(self):
        """Vrai dépôt jetable : ni les commits de main, ni ceux déjà envoyés."""
        with tempfile.TemporaryDirectory() as d:
            env = {k: v for k, v in os.environ.items() if not k.startswith('GIT_')}
            def git(*a): return subprocess.run(['git', '-c', 'user.name=t', '-c', 'user.email=t@t', *a], cwd=d, env=env, capture_output=True, text=True, check=True).stdout.strip()
            def commit(m): git('commit', '-q', '--allow-empty', '-m', m); return git('rev-parse', 'HEAD')
            git('init', '-q', '-b', 'claude/x'); commit('base'); a = commit('un (#1)')
            git('checkout', '-q', '-b', 'm', 'HEAD~1'); git('update-ref', 'refs/remotes/origin/main', commit('doc (#9)'))
            git('checkout', '-q', 'claude/x'); git('merge', '-q', '--no-edit', 'm'); b = commit('deux (#2)')
            vrai = flux.R; self.addCleanup(setattr, flux, 'R', vrai); flux.R = d
            cites = lambda *x: flux.tickets_cites(flux.messages(*x))
            self.assertEqual(cites(b, '0' * 40, 'origin/main'), {1, 2})
            self.assertEqual(cites(b, 'f' * 40, 'origin/main'), {1, 2})
            self.assertEqual(cites(b, a, 'origin/main'), {2})
            self.assertEqual(cites(b, a), {2, 9})  # recette : ce qui est déjà dans main compte aussi
            git('commit', '-q', '--allow-empty', '-m', 'Mer (#4)'); mer = git('rev-parse', 'HEAD')
            git('commit', '-q', '--allow-empty', '-m', f'Revert "Mer (#4)"\n\nThis reverts commit {mer}.'); annule = git('rev-parse', 'HEAD')
            self.assertEqual(cites('HEAD', b), set())  # le code n'y est plus
            git('commit', '-q', '--allow-empty', '-m', f'Reapply "Mer (#4)"\n\nThis reverts commit {annule}.')
            self.assertEqual(cites('HEAD', b), {4})
            for sans in ((), ('f' * 40,)):  # jamais tout l'historique
                with self.assertRaises(RuntimeError): flux.messages(b, *sans)

    def test_suivi_n_ecoute_que_la_vraie_mise_en_production(self):
        with open(os.path.join(R, '.github/workflows/suivi.yml'), encoding='utf-8') as h: s = h.read()
        for x in ("workflow_run.path == '.github/workflows/deploy.yml'", "workflow_run.event == 'workflow_dispatch'", "workflow_run.head_branch == 'main'", 'head_repository.full_name == github.repository'):
            self.assertIn(x, s)
        self.assertNotRegex(s, r'(?m)^  (push|pull_request|pull_request_target):')

    def test_deploy_donne_le_nom_attendu(self):
        with open(os.path.join(R, '.github/workflows/deploy.yml'), encoding='utf-8') as h: s = h.read()
        self.assertIn("run-name: ${{ inputs.essai && 'Essai à blanc' || format('Mise en production {0}', inputs.version) }}", s)
        self.assertIn('\nname: Mise en production\n', s)  # nom attendu par suivi.yml


class Garde(unittest.TestCase):
    """De vrais « git push » vers des dépôts locaux jetables : on vérifie ce que git refuse, pas un texte."""
    def setUp(self):
        import shutil, tempfile
        self.d = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.d)
        self.env = {k: v for k, v in os.environ.items() if not k.startswith(('GIT_', 'RECETTE_'))}
        self.env.update({'GIT_' + a + '_' + b: 'essai@exemple.fr' for a in ('AUTHOR', 'COMMITTER') for b in ('NAME', 'EMAIL')})
        self.app = self.depot('croisiere-ionienne')

    def depot(self, nom):
        loin, ici = os.path.join(self.d, 'loin', nom + '.git'), os.path.join(self.d, nom)
        self.git('init', '-q', '--bare', loin)
        self.git('init', '-q', '-b', 'claude/x', ici)
        self.git('-C', ici, 'remote', 'add', 'origin', loin)
        self.git('-C', ici, 'commit', '-q', '--allow-empty', '-m', 'essai')
        self.git('-C', ici, 'push', '-q', 'origin', 'HEAD:main', 'HEAD:livraison', 'HEAD:refs/tags/prod/1')
        self.git('-C', ici, 'commit', '-q', '--allow-empty', '-m', 'suite')
        self.git('-C', ici, 'config', 'core.hooksPath', os.path.join(R, '.githooks'))  # la version suivie
        return ici

    def git(self, *a, **env):
        return subprocess.run(['git', *a], env={**self.env, **env}, capture_output=True, text=True)

    def test_refuse(self):
        self.git('-C', self.app, 'branch', 'main')
        for cmd, mot in ((['HEAD:main'], 'main'), (['HEAD:refs/heads/main'], 'main'), (['+HEAD:main'], 'main'), (['--all'], 'main'),
                         ([':main'], 'main'), ([':refs/tags/prod/1'], 'Étiquette'), (['-f', 'HEAD:refs/tags/prod/1'], 'Étiquette'), (['HEAD:refs/tags/prod/2'], 'Étiquette'),
                         (['HEAD:claude/y', 'HEAD:main'], 'main'),
                         (['HEAD:livraison'], 'demande de fusion'), (['HEAD:recette'], 'recette.py')):
            r = self.git('-C', self.app, 'push', 'origin', *cmd)
            self.assertNotEqual(r.returncode, 0, cmd)
            self.assertIn(mot, r.stderr, cmd)

    def test_signale_le_ticket_sans_jamais_bloquer(self):
        """Le hook n'appelle flux.py que pour une branche claude/ du vrai dépôt, et une panne ne le fait pas échouer."""
        from importlib.machinery import SourceFileLoader
        import importlib.util
        l = SourceFileLoader('hook_push', os.path.join(R, '.githooks/pre-push'))
        h = importlib.util.module_from_spec(importlib.util.spec_from_loader('hook_push', l)); l.exec_module(h)
        faits, vrai = [], h.subprocess.run
        self.addCleanup(setattr, h.subprocess, 'run', vrai)
        def panne(a, **k): faits.append(a[2:]); raise subprocess.TimeoutExpired(a, 45)
        h.subprocess.run = panne
        scripts, url = os.path.join(R, '_source/scripts'), 'https://github.com/francaron-arch/croisiere-ionienne.git'
        h.signale(url, ['refs/heads/x a1 refs/heads/claude/x b2', 'refs/heads/x a1 refs/heads/autre b2', 'x 000 refs/heads/claude/y b2'], scripts, {})
        h.signale(self.d, ['refs/heads/x a1 refs/heads/claude/x b2'], scripts, {})
        h.signale(url.replace('ionienne.git', 'ionienne-suivi'), ['refs/heads/x a1 refs/heads/claude/x b2'], scripts, {})
        self.assertEqual(faits, [['code', 'b2', 'a1']])

    def test_laisse_passer(self):
        for cmd, env in ((['HEAD:claude/x'], {}), ([':claude/x'], {}), ([':livraison'], {}), (['HEAD:recette'], {'RECETTE_PAR_SCRIPT': '1'})):
            r = self.git('-C', self.app, 'push', 'origin', *cmd, **env)
            self.assertEqual(r.returncode, 0, r.stderr)

    def test_depot_de_recette(self):
        rec = self.depot('croisiere-ionienne-recette')
        self.assertIn('recette.py', self.git('-C', rec, 'push', 'origin', 'HEAD:main').stderr)
        self.assertEqual(self.git('-C', rec, 'push', 'origin', 'HEAD:main', RECETTE_HORS_APPLI='1').returncode, 0)

    def test_recette_py_est_admis(self):
        self.assertEqual(os.environ.get('RECETTE_PAR_SCRIPT'), '1')

    def test_pose(self):
        import garde
        avant = os.environ.pop('GITHUB_ACTIONS', None)
        try:
            self.assertEqual(garde.pose(self.app), [self.app])
            # la branche ouverte ne contient pas .githooks : le garde-fou installé refuse quand même
            r = self.git('-C', self.app, 'push', 'origin', 'HEAD:main')
            self.assertIn('Envoi direct sur main interdit', r.stderr)
            rec = self.depot('croisiere-ionienne-recette')
            copie = os.path.join(self.d, 'copie')  # à côté de la recette : ne doit pas la détourner
            self.git('-C', self.app, 'worktree', 'add', '-q', '--detach', copie)
            self.assertEqual(garde.pose(copie), [])
            self.assertNotIn('copie', self.git('-C', rec, 'config', 'core.hooksPath').stdout)
            os.environ['GITHUB_ACTIONS'] = 'true'
            self.assertEqual(garde.pose(self.app), [])
        finally:
            os.environ.pop('GITHUB_ACTIONS', None)
            if avant: os.environ['GITHUB_ACTIONS'] = avant


class Chaine(unittest.TestCase):
    """Rien n'entre dans main sans demande de fusion testée : le robot des contrôles ne doit plus pouvoir y écrire."""
    def test_controles_sur_la_demande_de_fusion(self):
        def lit(nom):
            with open(os.path.join(R, '.github/workflows', nom), encoding='utf-8') as f:
                return f.read()
        y, porte = lit('checks.yml'), lit('fusion.yml')
        self.assertRegex(porte, r'pull_request:\n    branches: \[main\]')
        self.assertRegex(porte, r'\n  porte-main:\n    uses: ./.github/workflows/checks.yml')  # nom exigé par la règle de main
        self.assertRegex(y, r'\n  doc-et-tests:')  # suite de ce nom, attendu aussi par recette.py
        self.assertIn('\n  workflow_call:', y)
        self.assertNotIn('\n  pull_request:', y)  # sinon le contrôle exigé aurait le même nom que celui de la recette
        # au 2e envoi d'une demande, « before » est l'envoi précédent : il ne doit pas servir de base
        self.assertIn("AVANT: ${{ github.event_name == 'push' && github.event.before || '' }}", y)
        self.assertIn("github.event_name == 'pull_request' && '--push'", y)
        for interdit in ('git push', 'contents: write', 'pull_request_target'):
            self.assertNotIn(interdit, y + re.sub('(?m)^#.*', '', porte))


class Parallele(unittest.TestCase):
    """Essais répartis (#306, #458) : aucun test perdu, aucun vert sans toutes les machines."""
    VERTS = '111111-1111-11'

    def lit(self, nom):
        with open(os.path.join(R, nom), encoding='utf-8') as f: return f.read()

    def jouer(self, d, code, **env):
        """Joue une étape des robots dans le dossier d, avec les faux outils de d/bin."""
        return subprocess.run(['bash', '-e', '-c', code.replace('/tmp/', d + '/')], cwd=d, env={**os.environ, 'PATH': d + '/bin:' + os.environ['PATH'], **env}, capture_output=True, text=True)

    def outil(self, d, nom, texte):
        os.makedirs(d + '/bin', exist_ok=True)
        with open(f'{d}/bin/{nom}', 'w') as h: h.write('#!/bin/sh\n' + texte + '\n')
        os.chmod(f'{d}/bin/{nom}', 0o755)

    def test_meme_liste_partout(self):
        """Un essai présent dans le dépôt et oublié par les robots ne serait jamais joué (#458, #466)."""
        y, c, d = (self.lit('.github/workflows/' + f) for f in ('ecrans.yml', 'checks.yml', 'deploy.yml'))
        # « v » dit que tout a réussi : rien ne doit le poser après un échec
        for travail in re.split(r'(?m)^  (?=\w+:$)', y[y.index('\njobs:'):])[1:]:
            self.assertEqual(travail.count('continue-on-error'), 1)  # celui du travail entier, sur « recette », sans effet sur « v »
            etapes = re.split(r'(?m)^      - ', travail); poser = [i for i, e in enumerate(etapes) if 'GITHUB_OUTPUT' in e]; self.assertEqual(len(poser), 1)
            self.assertRegex(etapes[poser[0]], r'^id: v\n        run: echo "v\$\{\{ matrix\.machine \}\}=1" >> "\$GITHUB_OUTPUT"\n\s*(?:#.*|\w+:)?\s*$')  # rien d'autre dans l'étape, surtout pas un « if: »
            for e in etapes[1:poser[0]]: self.assertNotRegex(e, r'(?m)^ *if:')  # un essai sauté passerait pour réussi
        joues = set(re.findall(r'[\w-]+-emu\.mjs|[\w-]*e2e\.js', re.sub('(?m)^ *#.*', '', y)))
        # tout fichier de code du dossier est joué par les robots, ou connu ici : outils et données d'essai, unit.js (joué par checks.yml), règles importées par owner-emu.mjs, conversion lancée par contenu-emu.mjs
        presents = {f for f in os.listdir(os.path.join(R, '_source/tests')) if re.search(r'\.[mc]?js$', f)}
        self.assertLessEqual(presents - joues, {'unit.js', 'ecrans.js', 'fond-mer.js', 'contenu-invente.js', 'voyage-invente.js', 'regles-emu.mjs', 'rules-emu.mjs', 'voyages-emu.mjs', 'conversion-emu.mjs'})
        # vraiment lancée, et son échec fait échouer la suite
        self.assertRegex(self.lit('_source/tests/contenu-emu.mjs'), r"(?m)^if \(spawnSync\(process\.execPath, \[fileURLToPath\(new URL\('\./conversion-emu\.mjs', import\.meta\.url\)\)\].*\.status\) process\.exit\(1\);$")
        for f in ('rules-emu.mjs', 'voyages-emu.mjs'): self.assertRegex(self.lit('_source/tests/owner-emu.mjs') + self.lit('_source/tests/voyages-emu.mjs'), r"import\(?\s*'\./" + re.escape(f))
        for robot in (c, d):
            self.assertIn('uses: ./.github/workflows/ecrans.yml', robot); self.assertIn(self.VERTS, robot); self.assertIn('node --test _source/tests/unit.js', robot)
        self.assertNotRegex(d, r'&& node _source/scripts/lint\.mjs')  # au milieu d'un « && », son échec passerait inaperçu
        machines = [len(json.loads(m)) for m in re.findall(r'machine: (\[.*?\])', y)]
        self.assertEqual([len(x) for x in self.VERTS.split('-')], machines)
        self.assertEqual(re.sub(r'\$\{\{ jobs\.\w+\.outputs\.v\d \}\}', '1', re.search(r'value: "(.*)"', y).group(1)), self.VERTS)

    def version(self, v, d):
        with open(d + '/_source/VERSION', 'w') as h: h.write(v + '\n')

    def etape(self, nom):
        y = self.lit('.github/workflows/ecrans.yml'); y = y[y.index('- name: ' + nom):]
        return textwrap.dedent(y[y.index('        run: |\n') + 15:y.index('      - id: v')]).replace('$(which google-chrome)', 'x')

    def test_voyages_repartis(self):
        # second-e2e.js relit la page de la dernière mise en production à son étiquette : sans l'historique, elle manque (rouge le 27/12)
        y = self.lit('.github/workflows/ecrans.yml'); self.assertIn('fetch-depth: 0', y[y.index('\n  voyages:'):y.index('- name: Écrans des voyages')])
        code = self.etape('Écrans des voyages'); noms = re.search(r'voyages="(.*)"', code).group(1).split()
        self.assertEqual(len(noms), 4)
        for f in noms:
            if os.path.exists(os.path.join(R, '_source/tests', f)): self.assertRegex(self.lit('_source/tests/' + f), r"process\.env\.LOT \|\| '0/1'[\s\S]*i % lots === lot")
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(d + '/_source/tests'); self.version('2.27.15', d); self.outil(d, 'npm', ':'); self.outil(d, 'node', 'echo "$1 $LOT" >> notes; [ "$1 $LOT" != "$RATE" ]')
            for i, f in enumerate(noms):
                with open(f'{d}/_source/tests/{f}', 'w') as h: h.write('ancien' if i == 3 else 'process.env.LOT')
            self.assertEqual([self.jouer(d, code, MACHINE=str(m)).returncode for m in range(4)], [0] * 4)
            with open(d + '/notes') as h: vu = sorted(h.read().split('\n')[:-1])
            self.assertEqual(vu, sorted([f'_source/tests/{f} {m}/4' for f in noms[:3] for m in range(4)] + [f'_source/tests/{noms[3]} 0/4']))
            self.assertNotEqual(self.jouer(d, code, MACHINE='2', RATE=f'_source/tests/{noms[0]} 2/4').returncode, 0)
            # absent : toléré avant la 3.0 seulement
            os.remove(f'{d}/_source/tests/{noms[2]}'); self.assertEqual(self.jouer(d, code, MACHINE='1').returncode, 0)
            self.version('3.0.0', d); r = self.jouer(d, code, MACHINE='1'); self.assertNotEqual(r.returncode, 0); self.assertIn(noms[2], r.stdout)

    def test_faux_firebase(self):
        code = self.etape('Essais avec le faux Firebase').replace('sleep 1\n', ''); noms = re.search(r'base="(backup.*)"', code).group(1).split()
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(d + '/_source/tests'); self.version('2.27.15', d); self.outil(d, 'npm', ':'); self.outil(d, 'python3', ':'); self.outil(d, 'npx', 'for x; do c=$x; done; bash -c "$c"'); self.outil(d, 'node', 'echo $1 >> notes; [ "$1" != "$RATE" ]')
            for f in noms + ['emu-e2e.js']: open(f'{d}/_source/tests/{f}', 'w').close()
            self.assertEqual([self.jouer(d, code, MACHINE=m).returncode for m in '01'], [0, 0])
            with open(d + '/notes') as h: self.assertEqual(h.read().split(), ['_source/tests/' + f for f in noms + ['emu-e2e.js']])
            for m, f in (('0', noms[3]), ('1', 'emu-e2e.js')): self.assertNotEqual(self.jouer(d, code, MACHINE=m, RATE='_source/tests/' + f).returncode, 0)
            os.remove(f'{d}/_source/tests/{noms[8]}'); self.assertEqual(self.jouer(d, code, MACHINE='0').returncode, 0)
            self.version('3.0.0', d); self.assertNotEqual(self.jouer(d, code, MACHINE='0').returncode, 0)

    def test_deja_passes_en_recette(self):
        """La vraie étape de deploy.yml : les tests longs ne sont sautés que s'ils ont tous passé sur ce commit exact (#458)."""
        y = self.lit('.github/workflows/deploy.yml'); y = y[y.index('- name: Tests déjà passés en recette'):]
        code = textwrap.dedent(y[y.index('        run: |\n') + 15:y.index('      - name: Tests (sauf')])
        with tempfile.TemporaryDirectory() as d:
            env = {'GIT_CONFIG_GLOBAL': os.devnull, 'GIT_AUTHOR_NAME': 't', 'GIT_AUTHOR_EMAIL': 't@t', 'GIT_COMMITTER_NAME': 't', 'GIT_COMMITTER_EMAIL': 't@t'}
            def git(*a): return subprocess.run(['git', *a], cwd=d, env={**os.environ, **env}, check=True, capture_output=True, text=True).stdout.strip()
            def pose(f, t):
                os.makedirs(os.path.dirname(f'{d}/{f}'), exist_ok=True)
                with open(f'{d}/{f}', 'w') as h: h.write(t + '\n')
            def commit(v): pose('_source/VERSION', v); git('add', '_source', '.github'); git('commit', '-qm', v); return git('rev-parse', 'HEAD')
            # faux « gh » : le premier appel donne le passage, le second le résultat de « doc-et-tests »
            self.outil(d, 'gh', '[ -z "$MUET" ] || exit 1; case "$2" in *"head_sha=$SHA&branch=recette&event=push"*) echo "$PASSAGE";; *runs/77/jobs*) echo "$BILAN";; *) exit 1;; esac')
            git('init', '-q'); pose('.github/workflows/checks.yml', 'a'); pose('.github/workflows/ecrans.yml', 'a'); commit('3.0.1'); git('tag', '-a', 'prod/1-v3.0.1', '-m', 'x')
            outils = git('rev-parse', 'HEAD')
            def deja(**e):
                open(d + '/sortie', 'w').close()
                r = self.jouer(d, code, **{'GITHUB_OUTPUT': d + '/sortie', 'SHA': git('rev-parse', 'HEAD'), 'OUTILS': outils, 'DEPOT': 'x/y', 'REJOUER': 'false', 'PASSAGE': '77', 'BILAN': 'success', **e})
                self.assertEqual(r.returncode, 0, r.stderr)
                with open(d + '/sortie') as h: return h.read().strip() == 'deja=1'
            commit('3.0.2'); self.assertTrue(deja())
            for e in ({'REJOUER': 'true'}, {'PASSAGE': ''}, {'BILAN': 'failure'}, {'BILAN': ''}, {'BILAN': 'success,failure'}, {'MUET': '1'}, {'OUTILS': 'f' * 40}): self.assertFalse(deja(**e), e)
            pose('.github/workflows/ecrans.yml', 'moins de tests'); commit('3.0.3'); self.assertFalse(deja())  # robots affaiblis par la recette elle-même
            pose('.github/workflows/ecrans.yml', 'a'); commit('4.0.0'); self.assertFalse(deja())  # première 4.x : tout est rejoué (#466)
        # sautés, ils n'empêchent pas la publication ; rien d'autre ne l'autorise. Contrôles et fichiers construits ne sont jamais sautés
        y = self.lit('.github/workflows/deploy.yml')
        self.assertIn("(needs.controle.outputs.retour == '1' || needs.controle.outputs.deja == '1')", y)
        for nom in ('Contrôles bloquants (sauf retour arrière)', 'index.html, sw.js et fb.js correspondent aux sources', 'Doc à jour (sauf retour arrière)'):
            e = y[y.index('- name: ' + nom):]; self.assertNotIn('deja', e[:e.index('run:')])

    def test_tous_les_lots(self):
        y = self.lit('.github/workflows/ecrans.yml')
        code = textwrap.dedent(y[y.index('        run: |\n') + 15:y.index('      - id: v')]).replace('$(which google-chrome)', 'x')
        code = code[code.index('lots='):]
        machines = json.loads(re.search(r'machine: (\[.*?\])', y).group(1))
        for source, attendu in (("process.env.LOT", sorted(f'{i}/18' for i in range(18))), ('ancien', ['0/18'])):
            with tempfile.TemporaryDirectory() as d:  # le vrai script de l'étape, avec un faux « node » qui note son lot
                os.makedirs(d + '/_source/tests'); os.makedirs(d + '/bin')
                with open(d + '/_source/tests/e2e.js', 'w') as h: h.write(source)
                with open(d + '/bin/node', 'w') as h: h.write('#!/bin/sh\necho $LOT >> notes\n[ "$LOT" != "$RATE" ]\n')
                os.chmod(d + '/bin/node', 0o755)
                def jouer(m, rate=''): return subprocess.run(['bash', '-e', '-c', code.replace('/tmp/', d + '/')], cwd=d, env={**os.environ, 'PATH': d + '/bin:' + os.environ['PATH'], 'MACHINE': str(m), 'RATE': rate}, capture_output=True, text=True).returncode
                self.assertEqual([jouer(m) for m in machines], [0] * 6)
                with open(d + '/notes') as h: self.assertEqual(sorted(h.read().split()), attendu)
                self.assertNotEqual(jouer(0, '0/18'), 0)  # une seule suite au rouge suffit
        self.assertIn("process.env.LOT || '0/1'", self.lit('_source/tests/e2e.js'))

    def test_vert_seulement_si_tout_l_est(self):
        y = self.lit('.github/workflows/checks.yml')
        bout = y[y.index('  doc-et-tests:'):y.index('  controles:\n')]
        self.assertIn('if: always()', bout); self.assertIn('needs: [controles, ecrans]', bout)
        code = textwrap.dedent(bout[bout.index('run: |\n') + 7:])
        for c, e, passe in (('1', self.VERTS, True), ('', self.VERTS, False), ('1', self.VERTS[:-1], False), ('1', '1111', False), ('1', '111111--11', False), ('1', '', False)):
            self.assertEqual(subprocess.run(['bash', '-e', '-c', code], env={**os.environ, 'CONTROLES': c, 'ECRANS': e}, capture_output=True).returncode == 0, passe)


class Robots(unittest.TestCase):
    """Les robots qui ont la clé de la base prennent le code de la dernière mise en production, jamais « main » (#269)."""
    DOSSIER = os.path.join(R, '_source/backup/workflows')

    def travaux(self):
        """[(fichier, travail, texte)] : un travail commence par une ligne « nom: » décalée de deux espaces."""
        out = []
        for f in sorted(os.listdir(self.DOSSIER)):
            with open(os.path.join(self.DOSSIER, f), encoding='utf-8') as h: jobs = h.read().split('\njobs:\n')[1]
            m = re.split(r'(?m)^  (\w+):\n', jobs)
            out += [(f, nom, texte) for nom, texte in zip(m[1::2], m[2::2])]
        return out

    def etape_prod(self, texte):
        m = re.search(r'        id: prod\n        run: \|\n((?:          .*\n)+)', texte)
        return m and re.sub(r'(?m)^          ', '', m.group(1))

    def test_code_accepte_seulement(self):
        vus, scripts = 0, set()
        for f, nom, texte in self.travaux():
            appli = re.findall(r'with: \{ repository: francaron-arch/croisiere-ionienne, (.*) \}', texte)
            self.assertEqual(len(appli), 1, (f, nom))
            if (f, nom) == ('retours.yml', 'tickets'):  # méthode : suit main, donc jamais la clé de la base
                self.assertIn('ref: main,', appli[0]); self.assertNotIn('FIREBASE_SA', texte); continue
            self.assertIn('ref: "${{ steps.prod.outputs.sha }}"', appli[0], (f, nom))
            self.assertLess(texte.index('id: prod'), texte.index('steps.prod.outputs.sha'))
            scripts.add(self.etape_prod(texte)); vus += 1
        self.assertEqual((vus, len(scripts)), (5, 1))  # cinq robots, la même étape partout

    def test_choix_du_commit(self):
        """L'étape jouée pour de vrai sur un dépôt jetable : étiquette la plus récente, annotée ou non, et refus s'il n'y en a pas."""
        script = self.etape_prod(next(t for f, _, t in self.travaux() if f == 'sauvegarde.yml')).replace('sleep 5', 'true')
        with tempfile.TemporaryDirectory() as d:
            env = {**{k: v for k, v in os.environ.items() if not k.startswith('GIT_')}, 'GIT_CONFIG_GLOBAL': os.devnull, 'GITHUB_OUTPUT': os.path.join(d, 'sortie'),
                   'GIT_AUTHOR_NAME': 't', 'GIT_AUTHOR_EMAIL': 't@t', 'GIT_COMMITTER_NAME': 't', 'GIT_COMMITTER_EMAIL': 't@t'}
            depot = os.path.join(d, 'depot'); os.makedirs(depot)
            def git(*a): return subprocess.run(['git', *a], cwd=depot, env=env, capture_output=True, text=True, check=True).stdout.strip()
            def commit(): git('commit', '-q', '--allow-empty', '-m', 'x'); return git('rev-parse', 'HEAD')
            def jouer():
                open(env['GITHUB_OUTPUT'], 'w').close()
                r = subprocess.run(['bash', '-e', '-c', script.replace('https://github.com/francaron-arch/croisiere-ionienne', depot)], cwd=d, env=env, capture_output=True, text=True)
                with open(env['GITHUB_OUTPUT']) as h: return r.returncode, h.read().strip(), r.stdout
            git('init', '-q'); commit()
            code, sortie, dit = jouer(); self.assertEqual((code, sortie), (1, '')); self.assertIn('Aucune étiquette', dit)
            ancien = commit(); git('tag', 'prod/20261224-155120-v2.1.0')
            self.assertEqual(jouer()[:2], (0, 'sha=' + ancien))
            neuf = commit(); git('tag', '-a', 'prod/20261225-152057-v2.10.0', '-m', 'Accord'); commit()  # main avance après
            for faux in ('prod/zz-essai', 'z/refs/tags/prod/20991225-000000-v9'): git('tag', faux)  # une autre forme, ou le bon nom au milieu d'un autre, ne compte pas
            code, sortie, dit = jouer(); self.assertEqual((code, sortie), (0, 'sha=' + neuf)); self.assertIn(neuf, dit)
            git('tag', '-a', 'prod/20261226-080000-v2.1.0', '-m', 'Retour arrière', ancien)
            self.assertEqual(jouer()[1], 'sha=' + ancien)


class Mesures(unittest.TestCase):
    def test_nouveautes(self):
        from nouveautes import depuis, nouveautes
        j = '# Journal\n\nDans la vraie appli : 2.0.0\n\n## 2.10.0 · 03/01\n- C\n\n## 2.2.0 · 02/01\n- B\n- B2\n\n## 2.0.0 · 01/01\n- A\n'
        # plusieurs versions d'un coup, dans l'ordre des nombres (2.10 après 2.2), sans celle déjà en ligne
        self.assertEqual(nouveautes(j, (2, 0, 0), (2, 10, 0)), [((2, 2, 0), '- B\n- B2'), ((2, 10, 0), '- C')])
        self.assertEqual(nouveautes(j, (2, 0, 0), (2, 2, 0)), [((2, 2, 0), '- B\n- B2')])  # la 2.10 est encore en recette
        self.assertEqual(nouveautes('## 1.16.0\n- N\n## 1.15\n- vieux', (1, 15, 0), (1, 16, 0)), [((1, 16, 0), '- N')])
        a, b, c = (1, 28, 0), (2, 1, 0), (2, 1, 1)
        self.assertEqual(depuis([a, b]), a)
        self.assertIsNone(depuis([a, b, a]))  # retour arrière : rien à annoncer
        self.assertEqual(depuis([a, b, a, c]), b)
        self.assertEqual(depuis([a, b, a, (1, 28, 1)]), a)

    def test_bugs_trouves(self):
        import mesures as m
        from datetime import datetime, timezone
        def t(typ, jour, etat='open', raison=None, **k): return {'body': f'**But :** x\n**Type :** {typ}\n', 'created_at': f'2027-03-{jour:02}T10:00:00Z', 'state': etat, 'state_reason': raison, **k}
        L = [t('bug prod', 20), t('bug prod', 21, 'closed', 'completed'), t('bug prod', 21, 'closed', 'not_planned'), t('bug prod', 21, 'closed', 'duplicate'), t('bug prod', 1),
             t('anomalie recette', 21), t('bug prod', 21, pull_request={}), {**t('US', 21), 'body': None}, {**t('US', 21), 'body': 'on cite **Type :** bug prod'}]
        self.assertEqual(m.bugs(L, datetime(2027, 3, 10, tzinfo=timezone.utc)), (2, 1))
        fin = datetime(2027, 3, 31, tzinfo=timezone.utc)
        self.assertIn(': 2, dont 1 encore ouvert', m.ligne_bugs(L, fin, 20))
        self.assertIn('illisibles', m.ligne_bugs(None, fin, 20))  # pas lu n'est pas zéro

    def test_quatre_mesures(self):
        import mesures as m
        from datetime import timedelta
        noms = ['prod/20270301-100000-v2.0.0', 'prod/20270302-100000-v2.0.1', 'prod/20270320-100000-v2.1.0', 'prod/20270322-100000-v2.0.1', 'n-importe-quoi', 'prod/20271399-100000-v2.0.0']
        p = m.lit(reversed(noms))
        self.assertEqual([x[2] for x in p], noms[:4])
        # correctif de la même version, puis retour arrière ; une nouvelle fonction n'est pas un échec
        self.assertEqual([(e, d.days) for e, d in m.echecs(p)], [(noms[0], 1), (noms[2], 2)])
        # le même correctif, 8 jours plus tard, n'est plus rattaché
        self.assertEqual(m.echecs(m.lit(['prod/20270301-100000-v2.0.0', 'prod/20270309-110000-v2.0.1'])), [])
        # après un retour arrière, le correctif ne compte pas un second échec
        self.assertEqual([e for e, _ in m.echecs(m.lit(['prod/20270301-100000-v2.0.1', 'prod/20270302-100000-v2.0.0', 'prod/20270303-100000-v2.0.2']))], ['prod/20270301-100000-v2.0.1'])
        self.assertIn('1,3 par semaine', '\n'.join(m.rapport(p, {}, p[-1][0], 30)))
        self.assertIn('1 en 1 jour (trop court', '\n'.join(m.rapport(p[:1], {}, p[0][0], 0)))
        r = '\n'.join(m.rapport(p, {noms[1]: [timedelta(hours=5), timedelta(hours=7)]}, p[-1][0] + timedelta(days=8), 30))
        for mot in ('4 mises en production', '6 h (médiane de 2 commits)', ': 2 sur 4', '36 h (médiane)'):
            self.assertIn(mot, r)
        self.assertIn('rien à mesurer', m.rapport(p, {}, p[-1][0] + timedelta(days=90), 30)[0])
        self.assertIn('pas de donnée', '\n'.join(m.rapport(p, {}, p[-1][0], 30)))


class Accord(unittest.TestCase):
    def test_accord_exige_pour_publier(self):
        """Le vrai texte de l'étape de deploy.yml, joué tel quel."""
        import textwrap
        with open(os.path.join(R, '.github/workflows/deploy.yml'), encoding='utf-8') as f:
            y = f.read()
        etape = y.split('- name: Accord de François pour cette version\n')[1].split('\n      #')[0]
        self.assertIn('if: ${{ !inputs.essai }}', etape)
        script = textwrap.dedent(etape.split('run: |\n')[1])
        bon = 'cmsg_01' + 'aB3' * 10
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, '_source'))
            with open(os.path.join(d, '_source/VERSION'), 'w') as h: h.write('2.1.1\n')
            git = lambda *a: subprocess.run(['git', '-c', 'user.name=t', '-c', 'user.email=t@t', *a], cwd=d, check=True, capture_output=True)
            git('init', '-q'); git('add', '.'); git('commit', '-qm', 'Accord : ' + bon)  # le message d'un commit n'est pas une étiquette annotée
            vieux = 'cmsg_01' + 'zZ9' * 10
            git('tag', '-a', 'prod/1', '-m', 'Accord : ' + vieux)
            for version, accord, passe in (('2.1.1', vieux, False), ('2.1.1', bon, True), ('2.1.0', bon, False), ('', bon, False), ('2.1.1', '', False),
                                           ('2.1.1', 'OK prod', False), ('2.1.1', bon + '\n$(id)', False)):
                r = subprocess.run(['bash', '-e', '-c', script], cwd=d, env={**os.environ, 'VERSION': version, 'ACCORD': accord}, capture_output=True, text=True)
                self.assertEqual(r.returncode == 0, passe, (version, accord, r.stdout))
        self.assertLess(y.index('Accord de François pour cette version'), y.index('  publication:'))
        self.assertIn('needs: [controle, ecrans]', y)
        self.assertLess(y.index('name: Accord pas encore utilisé'), y.index('uses: actions/deploy-pages'))  # « relancer ce qui a échoué »
        # au retour arrière « ecrans » est sauté : sans ces deux conditions, la publication partirait sans tests, ou plus du tout
        self.assertIn("needs.ecrans.result == 'skipped' && (needs.controle.outputs.retour == '1' || ", y)
        self.assertIn("if: ${{ !cancelled() && needs.publication.result == 'success' }}", y)


class SiteEnLigne(unittest.TestCase):
    """Vérification après mise en production (#286) : un site local, dont on change un fichier."""
    def setUp(self):
        import functools, http.server, shutil, tempfile, threading
        self.d = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.d)
        self.commit, self.site = os.path.join(self.d, 'commit'), os.path.join(self.d, 'site')
        for f in ('index.html', 'fb.js', 'sw.js', 'config.js', 'manifest.webmanifest', 'icons/i.png', 'photos/une escale.jpg', 'vendor/decodeur.js'):
            os.makedirs(os.path.dirname(os.path.join(self.commit, f)), exist_ok=True)
            with open(os.path.join(self.commit, f), 'w') as h: h.write('contenu de ' + f)
        publication.copier(self.commit, self.site)

        class Muet(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *a): pass
        serveur = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Muet, directory=self.site))
        threading.Thread(target=serveur.serve_forever, daemon=True).start()
        self.addCleanup(serveur.server_close); self.addCleanup(serveur.shutdown)
        self.url = f'http://127.0.0.1:{serveur.server_address[1]}'

    def joue(self):
        """La vraie commande de deploy.yml, essais en moins."""
        env = {k: v for k, v in os.environ.items() if not k.lower().endswith('_proxy')}
        r = subprocess.run([sys.executable, os.path.join(R, '_source/scripts/publication.py'), 'comparer', self.url, '--depot', self.commit,
                            '--essais', '2'], env=env, capture_output=True, text=True)
        return r.returncode, r.stdout

    def test_site_conforme(self):
        self.assertEqual(self.joue(), (0, '8 fichiers sur 8 identiques au site\n'))

    def test_chaque_fichier_en_retard_est_nomme(self):
        for f in ('photos/une escale.jpg', 'icons/i.png', 'vendor/decodeur.js', 'manifest.webmanifest', 'config.js'):
            with open(os.path.join(self.site, f)) as h: avant = h.read()
            with open(os.path.join(self.site, f), 'w') as h: h.write('ancienne version')
            code, sortie = self.joue()
            self.assertEqual(code, 1, f); self.assertIn('différent du site : ' + f, sortie)
            os.remove(os.path.join(self.site, f))  # absent du site : nommé aussi
            self.assertEqual(self.joue()[0], 1, f)
            with open(os.path.join(self.site, f), 'w') as h: h.write(avant)

    def test_commit_sans_decodeur(self):
        import shutil
        shutil.rmtree(os.path.join(self.commit, 'vendor'))
        self.assertEqual(self.joue(), (0, '7 fichiers sur 7 identiques au site\n'))
        os.remove(os.path.join(self.commit, 'config.js'))
        self.assertRaises(SystemExit, publication.fichiers, self.commit)

    def test_tout_ce_que_le_telephone_garde_est_publie(self):
        """La liste de la copie hors ligne (sw.js construit) est comprise dans la liste publiée."""
        with open(os.path.join(R, 'sw.js'), encoding='utf-8') as h: gardes = set(re.findall(r'"([^"]+)": ?"[0-9a-f]{16}"', h.read()))
        self.assertGreater(len(gardes), 20)
        self.assertEqual(gardes - set(publication.fichiers(R)), set())

    def test_deploy_publie_et_verifie_avec_la_meme_liste(self):
        with open(os.path.join(R, '.github/workflows/deploy.yml'), encoding='utf-8') as h: y = h.read()
        self.assertIn('publication.py copier _site', y)
        verif = y.split('\n  verification:\n')[1]
        self.assertIn('publication.py comparer "$SITE" --essais 30', verif)
        self.assertLess(verif.index('publication.py comparer'), verif.index('git push -q origin "$tag"'))
        self.assertNotIn('cp -r ', y)


class Fiches(unittest.TestCase):
    def test_fiche_changee_sans_essai(self):
        """Copie jetable du dépôt : la vraie commande, sur un vrai écart avec origin/main."""
        import shutil, tempfile
        d = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, d)
        env = {**{k: v for k, v in os.environ.items() if not k.startswith('GIT_')}, 'GITHUB_ACTIONS': 'true'}
        env.update({'GIT_' + a + '_' + b: 'essai@exemple.fr' for a in ('AUTHOR', 'COMMITTER') for b in ('NAME', 'EMAIL')})
        shutil.copytree(R, d, dirs_exist_ok=True, ignore=shutil.ignore_patterns('.git', 'node_modules', 'photos', 'vendor', 'docs'))

        def git(*a):
            subprocess.run(['git', '-C', d, *a], env=env, check=True, capture_output=True)
        git('init', '-q', '-b', 'x')
        git('add', '-A')
        git('commit', '-qm', 'main')
        git('update-ref', 'refs/remotes/origin/main', 'HEAD')
        essais = '_source/tests/agents/ESSAIS.md'
        for f, ligne, refus in (('.claude/agents/securite.md', '', True), (essais, '', True), (essais, '| 01/01/2027 | testeur | opus | 2 sur 2 | |', True),
                                (essais, '| 01/01/2027 | securite | opus | 4 sur 4 | |', False)):
            with open(os.path.join(d, f), 'a', encoding='utf-8') as h:
                h.write(ligne + '\n')
            git('commit', '-qam', f)
            r = subprocess.run([sys.executable, os.path.join(d, '_source/scripts/check_docs.py'), '--push'], env=env, capture_output=True, text=True)
            self.assertEqual("Fiche d'agent changée" in r.stderr, refus, f + ligne)
        # un réglage ou la page publiée qui change seul demande aussi une nouvelle version (#133)
        for f in ('config.js', 'index.html'):
            git('update-ref', 'refs/remotes/origin/main', 'HEAD')
            with open(os.path.join(d, f), 'a', encoding='utf-8') as h:
                h.write('\n')
            git('commit', '-qam', f)
            r = subprocess.run([sys.executable, os.path.join(d, '_source/scripts/check_docs.py'), '--push'], env=env, capture_output=True, text=True)
            self.assertIn('Le code change (' + f + ') mais _source/VERSION', r.stderr, f)
        # CLAUDE.md : trop long, ou une règle que rien ne cite
        self.assertNotIn('CLAUDE.md :', r.stderr)
        with open(os.path.join(d, 'CLAUDE.md'), 'a', encoding='utf-8') as h:
            h.write('ligne\n' * 200)
        with open(os.path.join(d, '.claude/rules/oubliee.md'), 'w', encoding='utf-8') as h:
            h.write('# Oubliée\n')
        os.rename(os.path.join(d, '.claude/rules/firebase.md'), os.path.join(d, 'ailleurs.md'))
        r = subprocess.run([sys.executable, os.path.join(d, '_source/scripts/check_docs.py')], env=env, capture_output=True, text=True)
        self.assertIn('200 et 12 000 au plus', r.stderr)
        self.assertIn("oubliee.md n'est pas citée", r.stderr)
        self.assertIn("firebase.md, qui n'existe pas", r.stderr)
        # journal : le titre de la version en production, avalé par une fusion (la 4.4.0, le 02/01/2027)
        self.assertNotIn('a perdu son titre', r.stderr)
        with open(os.path.join(d, 'CHANGELOG.md'), encoding='utf-8') as h:
            journal = h.read()
        prod = re.search(r'^Dans la vraie appli : (\S+)', journal, re.M).group(1)
        with open(os.path.join(d, 'CHANGELOG.md'), 'w', encoding='utf-8') as h:
            h.write(journal.replace('\n## ' + prod + ' ·', '\n- ' + prod + ' ·'))
        r2 = subprocess.run([sys.executable, os.path.join(d, '_source/scripts/check_docs.py')], env=env, capture_output=True, text=True)
        self.assertIn('« ## ' + prod + ' », a perdu son titre', r2.stderr)
        # la carte de la chaîne : une pièce du dépôt non citée, une citée qui a disparu
        self.assertIn("CHAINE-AGENTIQUE.md : .claude/rules/oubliee.md n'est pas cité", r.stderr)
        self.assertIn("CHAINE-AGENTIQUE.md : cite .claude/rules/firebase.md, qui n'existe pas", r.stderr)


class Retours(unittest.TestCase):
    def test_retour_avec_journal(self):
        j = '-00:05 touche button #goCrew\n``` </details> @x a@b.fr #k=abc123 voyages/corse2014'
        [(_, corps)] = retours.tickets([{'id': 'j1', 'kind': 'souci', 't': 'Carte vide', 'log': j}], [])
        self.assertIn('<summary>Journal des 10 minutes avant</summary>', corps)
        self.assertIn('#goCrew', corps)
        self.assertEqual(corps.count('</details>'), 1)
        for fuite in ('abc123', 'a@b.fr', '@x', 'corse2014'):
            self.assertNotIn(fuite, corps)
        [(_, sans)] = retours.tickets([{'id': 'j2', 'kind': 'souci', 't': 'Carte vide', 'log': 12}], [])
        self.assertNotIn('<details', sans)

    def test_ticket_cite_le_texte_sans_cle(self):
        [(titre, corps)] = retours.tickets([{'id': 'a1', 'kind': 'souci', 't': 'Carte vide @francaron ``` #k=abc123 <img>'}], [])
        self.assertIn('Souci signalé', titre)
        for interdit in ('@francaron', 'abc123', '<img>'):
            self.assertNotIn(interdit, titre + corps)
        self.assertEqual(corps.count('```'), 2)
        self.assertIn('<!-- ' + retours.repere({'id': 'a1'}) + ' -->', corps)

    def test_rien_ne_sort_du_bloc_cite(self):
        r = {'id': 'x --> @a', 'kind': 'erreur', 't': 'x --!> @francaron <img src=x>\n#K=AbC123 #k%3DZz9 trips%2Fsecret1',
             'v': 'v1\n**Type :** bug prod', 'page': 'p\n**Valeur :** 68'}
        [(titre, corps)] = retours.tickets([r], [])
        for interdit in ('@', '<img', 'AbC123', 'Zz9', 'secret1', '\n**Type', '\n**Valeur'):
            self.assertNotIn(interdit, titre + corps, interdit)
        self.assertRegex(corps.split('\n')[0], r'^<!-- retour-[0-9a-f]{16} -->$')

    def test_pas_de_doublon_et_erreurs_groupees(self):
        e = [{'id': i, 'kind': 'erreur', 't': f'JS TypeError app:{i}'} for i in (1, 2, 3)]
        [(_, corps)] = retours.tickets(e, [])
        self.assertIn('reçu 3 fois', corps)
        self.assertEqual(retours.tickets(e, [corps]), [])

    def test_origine_marquee(self):
        self.assertIn('Origine · appli', retours.ETIQUETTES)

    def test_plafond(self):
        l = [{'id': str(i), 'kind': 'idee', 't': 'x'} for i in range(30)]
        self.assertEqual(len(retours.tickets(l, [])), retours.MAX)

    def test_depuis_un_fichier(self):
        """Lancé par GitHub : lit le fichier sur place, crée le ticket en « Idée », n'écrit qu'un numéro au journal."""
        import contextlib, io
        vrai, argv, faits, prive = retours.api, sys.argv, [], True
        self.addCleanup(setattr, retours, 'api', vrai); self.addCleanup(setattr, sys, 'argv', argv)
        def api(*a, entree=None, brut=False):
            self.assertNotIn('sauvegardes', ' '.join(a))
            if entree: faits.append(entree); return {'number': 7}
            return [] if '/issues?' in a[0] else {'private': prive}
        retours.api, sortie = api, io.StringIO()
        with tempfile.TemporaryDirectory() as d:
            with open(os.path.join(d, 'r.json'), 'w', encoding='utf-8') as h: json.dump([{'id': 'a', 'kind': 'idee', 't': 'secret du bord'}], h)
            sys.argv = ['retours.py', '--fichier', h.name]
            with contextlib.redirect_stdout(sortie): retours.main()
            self.assertEqual(faits[0]['labels'], ['1 · Idée', 'Origine · appli']); self.assertIn('#7', sortie.getvalue()); self.assertNotIn('secret', sortie.getvalue())
            prive = False
            with self.assertRaises(SystemExit): retours.main()
        self.assertEqual(len(faits), 1)


if __name__ == '__main__':
    unittest.main()
