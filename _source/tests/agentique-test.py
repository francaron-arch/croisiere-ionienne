"""Barrière de recette (recette.py et hook) et fabrication des tickets de retour (retours.py).
  python3 _source/tests/agentique-test.py
"""
import json, os, subprocess, sys, unittest

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(R, '_source/scripts'))
import recette, retours  # noqa: E402
sys.path.insert(0, os.path.join(R, '.claude/hooks'))
from push_cible import cible  # noqa: E402

HOOK = os.path.join(R, '.claude/hooks/check-before-push.sh')


def hook(cmd):
    return subprocess.run(['sh', HOOK], input=json.dumps({'tool_input': {'command': cmd}}), capture_output=True, text=True)


class Recette(unittest.TestCase):
    def test_avis(self):
        self.assertTrue(recette.avis_ok('OK : 6 critères vérifiés'))
        for mauvais in ('', 'OK', 'KO : un bug bloquant', 'Okay je pense que ça va', 'OK : KO sur 3 critères'):
            self.assertFalse(recette.avis_ok(mauvais), mauvais)

    def test_etat_ci(self):
        def r(c, h, s='completed'): return {'name': 'doc-et-tests', 'status': s, 'conclusion': c, 'started_at': h}
        self.assertEqual(recette.etat_ci([]), 'attente')
        self.assertEqual(recette.etat_ci([r('success', '1'), r(None, '2', 'in_progress')]), 'attente')
        self.assertEqual(recette.etat_ci([r('success', '1'), r('failure', '2')]), 'rouge')
        self.assertEqual(recette.etat_ci([r('success', '1'), {'name': 'autre'}]), 'vert')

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


class Retours(unittest.TestCase):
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

    def test_plafond(self):
        l = [{'id': str(i), 'kind': 'idee', 't': 'x'} for i in range(30)]
        self.assertEqual(len(retours.tickets(l, [])), retours.MAX)


if __name__ == '__main__':
    unittest.main()
