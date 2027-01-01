"""Vérifie que chacun des quatre contrôles (scripts/controles.py) refuse bien un cas fautif.
Chaque cas part d'un petit dépôt jetable, fait une faute, et attend un refus.
  python3 _source/tests/controles-test.py
"""
import os, shutil, subprocess, sys, tempfile, unittest

# copie du script seul : la vraie liste d'exceptions du projet ne doit pas fausser les cas
ISOLE = tempfile.mkdtemp()
SCRIPT = shutil.copy(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scripts', 'controles.py'), ISOLE)
BASE = {
    'package.json': '{"devDependencies":{"eslint":"9"}}',
    '_source/VERSION': '1.0.0\n',
    '_source/tests/unit.js': "test('U1 somme', () => {\n  assert.equal(1, 1);\n});\n",
    '_source/tests/e2e.js': "T('A1', 'accueil', async () => {\n  ok(true);\n});\n",
    '_source/scripts/controles-autorises.txt': 'dependance npm:eslint : relecture\n',
    'config.js': '',
}

def essai(changes, retirer=()):
    with tempfile.TemporaryDirectory() as d:
        def g(*a): subprocess.run(['git', '-C', d, '-c', 'user.name=t', '-c', 'user.email=t@t', *a], check=True, capture_output=True)
        def ecrire(F):
            for f, t in F.items():
                os.makedirs(os.path.dirname(os.path.join(d, f)) or d, exist_ok=True)
                with open(os.path.join(d, f), 'w', encoding='utf-8') as h: h.write(t)
            g('add', '-A'); g('commit', '-qm', 'x', '--allow-empty')
        g('init', '-q'); ecrire(BASE); g('tag', 'base')
        for f in retirer: os.remove(os.path.join(d, f))
        ecrire(changes)
        r = subprocess.run([sys.executable, SCRIPT, '--repo', d, '--base', 'base'], capture_output=True, text=True)
        return r.returncode, r.stdout + r.stderr

class Controles(unittest.TestCase):
    def refuse(self, motif, changes, **k):
        code, out = essai(changes, **k); self.assertEqual(code, 1, out); self.assertIn(motif, out)
    def accepte(self, changes):
        code, out = essai(changes); self.assertEqual(code, 0, out)

    def test_rien_a_signaler(self):
        self.accepte({'README.md': 'texte'})

    def test_secret(self):
        # assemblés ici pour que ce fichier ne se fasse pas refuser lui-même
        for v in ['ghp_' + 'a1' * 18, 'mdp = "' + 'Kalamos2027!' + '"', '#s=' + 'Zq81kd02LmXa', '-----BEGIN ' + 'PRIVATE KEY-----', 'AIza' + 'x' * 35]:
            code, out = essai({'note.md': v}); self.assertEqual(code, 1, v); self.assertNotIn(v, out, 'le secret ne doit pas être affiché')

    def test_dependance(self):
        self.refuse('npm:leftpad', {'package.json': '{"devDependencies":{"eslint":"9","leftpad":"1"}}'})
        self.refuse('npm:leftpad', {'.github/workflows/x.yml': '  - run: npm install --no-save leftpad@1\n'})
        self.refuse('service:cdn.exemple.com', {'_source/app.html': '<script src="https://cdn.exemple.com/a.js"></script>'})
        self.refuse('service:api.exemple.com', {'_source/ext.js': 'fetch("https://api.exemple.com/v1")'})
        self.refuse('fichier:vendor/lib.js', {'vendor/lib.js': 'x'})
        self.refuse('fichier:cartes/lib/lib.js', {'cartes/lib/lib.js': 'x'})
        # les sources rangées en fichiers (refonte) restent contrôlées
        self.refuse('service:api.exemple.com', {'_source/ext/a.js': 'fetch("https://api.exemple.com/v1")'})
        self.refuse('service:api.exemple.com', {'_source/donnees/a.js': 'const U="https://api.exemple.com/v1";'})
        self.refuse('service:cdn.exemple.com', {'_source/app/a.js': 'fetch("https://cdn.exemple.com/a")'})

    def test_test_retire(self):
        self.refuse('Test retiré : A1', {'_source/tests/e2e.js': '// vide\n'})
        self.refuse('Test retiré : U1', {'_source/tests/unit.js': "// test('U1 somme', () => {});\n"})
        self.refuse('Fichier de tests retiré', {}, retirer=['_source/tests/unit.js'])
        self.refuse('mis de côté', {'_source/tests/unit.js': BASE['_source/tests/unit.js'] + "test.skip('U2 x', () => {});\n"})

    def test_parcours_emulateur_et_outils(self):
        emu = "const T = [\n  ['F1', 'x', async k => {\n    ok(k, 'x');\n  }],\n];\n"
        BASE['_source/tests/emu-e2e.js'] = emu
        try:
            self.refuse('Test retiré : F1', {'_source/tests/emu-e2e.js': 'const T = [];\n'})
            self.refuse('Test vidé : F1', {'_source/tests/emu-e2e.js': emu.replace("    ok(k, 'x');\n", '')})
        finally: del BASE['_source/tests/emu-e2e.js']
        self.refuse('npm:leftpad', {'_source/outils-fb/package.json': '{"devDependencies":{"leftpad":"1"}}'})

    def test_test_vide(self):
        self.refuse('Test vidé : A1', {'_source/tests/e2e.js': "T('A1', 'accueil', async () => {\n  // ok(true);\n});\n"})
        self.refuse('Test vidé : U1', {'_source/tests/unit.js': "test('U1 somme', () => {\n  /* assert.equal(1, 1); */\n});\n"})

    def test_secret_encode(self):
        import base64
        jeton = 'ghp_' + 'a1' * 18
        for v in [base64.b64encode(jeton.encode()).decode(), jeton.encode().hex()]:
            code, out = essai({'note.md': 'x = ' + v}); self.assertEqual(code, 1, out); self.assertIn('encodé', out)

    def test_adresse_en_morceaux(self):
        self.refuse('service:api.exemple.com', {'_source/ext.js': 'fetch("https://api." + "exemple.com/v1")'})
        self.refuse('adresse-construite', {'_source/ext.js': 'fetch("https://" + hote + "/v1")'})

    def test_service_depuis_app_html(self):
        self.refuse('service:api.exemple.com', {'_source/app.html': '<script>fetch("https://api.exemple.com/v1")</script>'})
        self.refuse('service:img.exemple.com', {'_source/app.html': '<img src="https://img.exemple.com/p.gif">'})
        self.accepte({'_source/VERSION': '1.1.0\n', '_source/app.html': '<a href="https://page.exemple.com/x">lien</a>'})

    def test_installation_inhabituelle(self):
        self.refuse('commande:telechargement-execute', {'.github/workflows/x.yml': 'run: curl -s https://x.sh | sudo bash\n'})
        self.refuse('commande:autre-installateur', {'.github/workflows/x.yml': 'run: cargo install truc\n'})

    def test_variantes_relevees_a_la_relecture(self):
        import base64
        long = base64.b64encode(('x' * 700 + ' ghp_' + 'a1' * 18).encode()).decode()
        code, out = essai({'note.md': long}); self.assertEqual(code, 1, out)
        self.refuse('service:a.exemple.com', {'_source/securite.js': 'fetch("https://a.exemple.com/x")'})
        self.refuse('service:i.exemple.com', {'_source/app.html': '<script>new Image().src="https://i.exemple.com/p"</script>'})
        for cmd in ['curl -s x | sudo -E bash', 'bash <(curl -s x)', 'curl -o i.sh x && bash i.sh']:
            self.refuse('commande:telechargement-execute', {'.github/workflows/x.yml': 'run: ' + cmd + '\n'})
        self.refuse('commande:autre-installateur', {'.github/workflows/x.yml': 'run: docker run x\n'})

    def test_correctif_sans_test(self):
        self.refuse('sans test ajouté', {'_source/VERSION': '1.0.1\n'})

    def test_correctif_dans_un_fichier_range(self):
        self.refuse('sans test ajouté', {'_source/ext/a.js': '// correction\n'})

    def test_correctif_avec_test(self):
        self.accepte({'_source/VERSION': '1.0.1\n', '_source/tests/unit.js': BASE['_source/tests/unit.js'] + "test('U2 bug', () => {});\n"})
        self.accepte({'_source/VERSION': '1.0.1\n', '_source/tests/e2e.js': BASE['_source/tests/e2e.js'].replace('ok(true);', 'ok(true);\n  ok(1);')})

    def test_trous_bouches(self):
        for f, v in [('fb.js', 'ghp_' + 'a1' * 18), ('index.html', 'GOCSPX-' + 'a' * 24), ('.env', 'SK_CODE=' + 'Zq81kd02LmXa'), ('n.md', '#v=' + 'Zq81kd02LmXa9bcd')]:
            code, out = essai({f: v}); self.assertEqual(code, 1, f + ' : ' + out)
        self.refuse('npm:leftpad', {'.github/workflows/x.yml': 'run: npm --prefix /tmp/a  add leftpad\n'})
        self.refuse('commande:pip-install', {'.github/workflows/x.yml': 'run: pip install requests\n'})
        self.refuse('sans test ajouté', {'_source/ext.js': 'code changé, version oubliée'})
        self.refuse('sans test ajouté', {'_source/VERSION': '1.0.1\n', '_source/tests/e2e.js': BASE['_source/tests/e2e.js'] + '// ok(1)\n'})
        deux = BASE['_source/tests/e2e.js'] * 2
        seul = BASE['_source/tests/e2e.js']; BASE['_source/tests/e2e.js'] = deux
        try: self.refuse('Test retiré : A1', {'_source/tests/e2e.js': seul})
        finally: BASE['_source/tests/e2e.js'] = seul

    def test_exceptions_des_autres_genres(self):
        L = BASE['_source/scripts/controles-autorises.txt']; A = '_source/scripts/controles-autorises.txt'
        self.accepte({A: L + 'dependance npm:leftpad : voulu\n', 'package.json': '{"devDependencies":{"eslint":"9","leftpad":"1"}}'})
        self.accepte({A: L + 'test-retire A1 : remplacé\n', '_source/tests/e2e.js': '// vide\n'})
        _, out = essai({'note.md': 'ghp_' + 'a1' * 18}); cle = out.split('« secret ')[1].split()[0]
        self.accepte({A: L + f'secret {cle} : valeur factice\n', 'note.md': 'ghp_' + 'a1' * 18})

    def test_adresse_dans_les_styles(self):
        for f in ('_source/app.css', '_source/ext.css'):
            self.refuse('espion.example.com', {f: 'body{background:url(https://espion.example.com/x.png)}\n'})

    def test_contenu_dans_le_code(self):
        V = {'_source/VERSION': '1.1.0\n', '_source/donnees/escales.js': 'const S=[{short:"Fiskardo"}];\n'}
        self.refuse('Contenu du voyage', {**V, '_source/core.js': 'const d="2027-08-21";\n'})
        self.refuse('« Fiskardo »', {**V, '_source/core.js': 'const n="Fiskardo";\n'})
        self.accepte({**V, '_source/core.js': '// le 21 août à Fiskardo\nconst n=1;\n'})

    def test_nouvelle_fonction_non_concernee(self):
        self.accepte({'_source/VERSION': '1.1.0\n'})

    def test_passer_outre_avec_raison_seulement(self):
        L = BASE['_source/scripts/controles-autorises.txt']
        self.accepte({'_source/VERSION': '1.0.1\n', '_source/scripts/controles-autorises.txt': L + 'sans-test 1.0.1 : faute de frappe\n'})
        self.refuse('sans test ajouté', {'_source/VERSION': '1.0.1\n', '_source/scripts/controles-autorises.txt': L + 'sans-test 1.0.1 :\n'})

    def test_base_introuvable(self):
        r = subprocess.run([sys.executable, SCRIPT, '--base', 'nexiste-pas'], capture_output=True, text=True)
        self.assertNotEqual(r.returncode, 0)

if __name__ == '__main__':
    unittest.main()
