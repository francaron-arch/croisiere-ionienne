"""Contrôle que la doc suit le code. Lancé par build_repo.py (avertissement),
par le hook Claude Code avant chaque `git push` (bloquant) et par GitHub Actions.

  python3 _source/scripts/check_docs.py          # contrôles de cohérence
  python3 _source/scripts/check_docs.py --push   # + compare avec origin/main (ce qui va partir)
"""
import os, re, subprocess, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
rd = lambda p: open(os.path.join(R, p), encoding='utf-8').read()
import garde; garde.pose()  # le garde-fou des envois se pose tout seul
err = []
ver = rd('_source/VERSION').strip()
mm = '.'.join(ver.split('.')[:2])

# 1. .claude/rules/code.md décrit les fonctions de la version mineure en cours
m = re.search(r'^## Fonctions \(v(\d+\.\d+)\)', rd('.claude/rules/code.md'), re.M)
if not m: err.append(".claude/rules/code.md : section « ## Fonctions (vX.Y) » introuvable")
elif m.group(1) != mm: err.append(f".claude/rules/code.md : la liste des fonctions est en v{m.group(1)}, l'appli en v{ver}. Mettre à jour la section « Fonctions » et son titre (v{mm}).")

# 1 bis. CLAUDE.md, lu en entier par chaque fil, reste court et mène à chaque règle (dans un fil démarré hors du
# dépôt, .claude/rules ne se charge pas seul : une règle non citée ne serait jamais lue)
cl = rd('CLAUDE.md')
if len(cl.split('\n')) > 200 or len(cl) > 12000:
    err.append(f"CLAUDE.md : {len(cl.split(chr(10)))} lignes, {len(cl)} caractères (200 et 12 000 au plus). Ranger le détail dans .claude/rules/.")
cites = set(re.findall(r'^\|.*`\.claude/rules/([\w-]+\.md)`', cl, re.M))
regles = {f for f in os.listdir(os.path.join(R, '.claude/rules')) if f.endswith('.md')}
for f in sorted(regles - cites): err.append(f'CLAUDE.md : la règle .claude/rules/{f} n\'est pas citée dans le tableau des sujets.')
for f in sorted(cites - regles): err.append(f'CLAUDE.md : le tableau des sujets cite .claude/rules/{f}, qui n\'existe pas.')

# 1 ter. La carte de la chaîne cite chaque pièce du dépôt, et ne cite que des fichiers qui existent
HORS_DEPOT = {'orchestration.md', 'kanban/README.md', 'kanban/controle.py'}  # mémoire et dossier partagé du projet
if not os.path.exists(os.path.join(R, 'CHAINE-AGENTIQUE.md')):
    err.append('CHAINE-AGENTIQUE.md manque : c\'est le document de référence de la chaîne.')
else:
    carte = rd('CHAINE-AGENTIQUE.md')
    for d in ('.claude/agents', '.claude/rules', '.claude/skills', '.claude/hooks', '.githooks', '.github/workflows', '_source/scripts', '_source/backup/workflows'):
        for f in sorted(os.listdir(os.path.join(R, d))):
            if f.startswith(('.', '__')) or f.endswith(('.json', '.txt')): continue
            if not re.search(r'(?<![\w.-])' + re.escape(f) + r'(?![\w-])', carte): err.append(f'CHAINE-AGENTIQUE.md : {d}/{f} n\'est pas cité.')
    noms = {f for d in ('.claude', '.githooks', '.github', '_source') for _, _, fs in os.walk(os.path.join(R, d)) for f in fs}
    for f in sorted(set(re.findall(r'(?<![\w./-])\.?[\w][\w./-]*\.(?:py|mjs|js|yml|sh|md)\b', ' '.join(re.findall(r'`([^`]+)`', carte))))):
        if f not in HORS_DEPOT and not (os.path.exists(os.path.join(R, f)) or ('/' not in f and f in noms)):
            err.append(f'CHAINE-AGENTIQUE.md : cite {f}, qui n\'existe pas.')

# 2. Le catalogue de tests suit les tests automatiques, et la campagne est notée
cat = rd('_source/tests/TESTS.md')
auto_js = set(re.findall(r"^T\('([A-Z]\d+)'", rd('_source/tests/e2e.js'), re.M))
auto_md = set(re.findall(r'^\| ([A-Z]\d+) \|.*\| auto \|$', cat, re.M))
if auto_js - auto_md: err.append('TESTS.md : tests auto absents du catalogue : ' + ', '.join(sorted(auto_js - auto_md)))
if auto_md - auto_js: err.append('TESTS.md : marqués « auto » mais absents de e2e.js : ' + ', '.join(sorted(auto_md - auto_js)))
unit_js = set(re.findall(r"^test\('(U\d+) ", rd('_source/tests/unit.js'), re.M))
unit_md = set(re.findall(r'^\| (U\d+) \|.*\| unit \|$', cat, re.M))
if unit_js != unit_md: err.append('TESTS.md : tests unitaires différents de unit.js : ' + ', '.join(sorted(unit_js ^ unit_md)))
if not re.search(r'^\| [^|]+ \| v' + re.escape(mm) + r'\.\d+ \|', cat, re.M):
    err.append(f"TESTS.md : aucune ligne d'historique pour la v{mm}.x. Lancer les tests et noter le résultat.")

# 2 bis. Journal des versions : une entrée pour la version en cours
if not re.search(r'^## ' + re.escape(ver) + r'\b', rd('CHANGELOG.md'), re.M):
    err.append(f'CHANGELOG.md : pas d\'entrée « ## {ver} » (ce qui change pour l\'équipage).')
# une fusion peut avaler un titre : ses lignes passent alors sous la version voisine (la 4.4.0, le 02/01). La dernière version mise en production est le témoin
prod = re.search(r'^Dans la vraie appli : (\d+\.\d+\.\d+)', rd('CHANGELOG.md'), re.M)
if not prod: err.append('CHANGELOG.md : ligne « Dans la vraie appli : X.Y.Z » introuvable.')
elif not re.search(r'^## ' + re.escape(prod.group(1)) + r' ·', rd('CHANGELOG.md'), re.M):
    err.append(f'CHANGELOG.md : la version en production, « ## {prod.group(1)} », a perdu son titre (fusion ?).')

# 3. Avant un push : version augmentée si le code change
if '--push' in sys.argv:
    g = lambda *a: subprocess.run(['git', '-C', R, *a], capture_output=True, text=True).stdout
    subprocess.run(['git', '-C', R, 'fetch', '-q', 'origin', 'main'], capture_output=True)
    ch = set(g('diff', '--name-only', 'origin/main...HEAD').split())
    # seuls les fichiers qui font l'appli changent sa version ; config.js et index.html, à la racine, en font partie (#133)
    code = {f for f in ch if f in ('config.js', 'index.html') or f.startswith('_source/') and re.search(r'\.(js|css|html)$', f) and not f.startswith(('_source/tests/', '_source/backup/', '_source/scripts/'))}
    if code and '_source/VERSION' not in ch:
        err.append('Le code change (' + ', '.join(sorted(code)) + ') mais _source/VERSION n\'a pas été augmenté.')
    base = g('show', 'origin/main:_source/VERSION').strip().split('.')
    if len(base) == 3 and ver.split('.')[:2] != base[:2] and not any(f.startswith('_source/plans/2') for f in ch):
        err.append(f"Nouvelle version {base[0]}.{base[1]} → {mm} : il faut un plan dans _source/plans/ (voir _source/plans/README.md).")
    if code and 'index.html' not in ch:
        err.append('Le code change mais index.html n\'a pas été reconstruit (build_repo.py).')
    # 4. Une fiche d'agent changée a été réessayée sur les défauts connus (_source/tests/agents/README.md)
    # --no-renames : une fiche renommée apparaît sous son ancien nom ; il faut une ligne ajoutée pour chaque agent
    touches = re.findall(r'^\.claude/agents/(architecte|securite|testeur)\.md$', g('diff', '--name-only', '--no-renames', 'origin/main...HEAD'), re.M)
    essais = re.findall(r'^([+-])\| [^|]+ \| (\w+) \|', g('diff', 'origin/main...HEAD', '--', '_source/tests/agents/ESSAIS.md'), re.M)
    # une ancienne ligne retouchée sort en - et en + : ce n'est pas un nouvel essai
    fiches = sorted(a for a in set(touches) if essais.count(('+', a)) <= essais.count(('-', a)))
    if fiches:
        err.append('Fiche d\'agent changée (' + ', '.join(fiches) + ') sans essai noté dans _source/tests/agents/ESSAIS.md.')

if err:
    print('Doc ou version pas à jour :\n- ' + '\n- '.join(err), file=sys.stderr); sys.exit(1)
print(f'Doc à jour (v{ver}).')
