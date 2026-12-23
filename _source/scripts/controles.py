"""Quatre contrôles qui refusent une livraison ou une mise en production (voulus le 23/12/2026).

  1. secret      : une clé, un mot de passe ou un code dans les fichiers (le dépôt est public).
  2. dependance  : un outil, un service ou un fichier extérieur qui n'est pas dans la liste autorisée.
  3. test-retire : un test qui existait dans la version de comparaison et n'existe plus, ou mis de côté.
  4. sans-test   : un correctif (seul le dernier chiffre de la version monte) sans test ajouté.

  python3 _source/scripts/controles.py [--base <commit>] [--repo <dossier>]

La base est la version de comparaison (origin/main par défaut). On lit ce qui est enregistré
(HEAD), pas les fichiers en cours de modification.
Faux positif : ajouter une ligne dans _source/scripts/controles-autorises.txt, avec sa raison, et le
dire dans le fil. La ligne à ajouter est donnée dans le message d'erreur.
"""
import argparse, hashlib, json, os, re, subprocess, sys

AUTORISES = '_source/scripts/controles-autorises.txt'
ICI = os.path.dirname(os.path.abspath(__file__))
p = argparse.ArgumentParser()
p.add_argument('--base', default='origin/main')
p.add_argument('--repo', default=os.path.dirname(os.path.dirname(ICI)))
A = p.parse_args()

def git(*a, ok=False):
    r = subprocess.run(['git', '-C', A.repo, *a], capture_output=True)
    if r.returncode and not ok: sys.exit(f'Contrôles impossibles : git {" ".join(a)} a échoué.')
    return r.stdout.decode('utf-8', 'replace') if not r.returncode else ''

git('rev-parse', '--verify', A.base + '^{commit}')   # sans base lisible, on refuse plutôt que de laisser passer
fichiers = lambda ref: git('ls-tree', '-r', '-z', '--name-only', ref).split('\0')[:-1]
lire = lambda ref, f: git('show', f'{ref}:{f}', ok=True)
F = fichiers('HEAD')

# --- la liste autorisée : celle du commit contrôlé, plus celle livrée avec le script (la mise en
#     production lance la version de main sur un commit qui peut être plus ancien)
permis = {}
textes = [lire('HEAD', AUTORISES)]
chemin = os.path.join(ICI, 'controles-autorises.txt')
if os.path.exists(chemin): textes.append(open(chemin, encoding='utf-8').read())
for t in textes:
    for l in t.splitlines():
        m = re.match(r'\s*(secret|dependance|test-retire|sans-test)\s+(\S+)\s*:\s*(\S.*)', l)
        if m: permis[(m[1], m[2])] = m[3]   # une ligne sans raison ne compte pas
err = []
def refuser(genre, cle, texte):
    if (genre, cle) not in permis: err.append(f'{texte}\n    Si c\'est voulu : « {genre} {cle} : <raison> » dans {AUTORISES}')

# ---------- 1. secrets ----------
SECRETS = [
    r'-----BEGIN [A-Z ]*PRIVATE KEY-----', r'"private_key"\s*:', r'"type"\s*:\s*"service_account"',
    r'\bgh[pousr]_[A-Za-z0-9]{30,}', r'\bgithub_pat_[A-Za-z0-9_]{30,}', r'\bsk-(?:ant-)?[A-Za-z0-9_-]{24,}',
    r'\bAKIA[0-9A-Z]{16}\b', r'\bxox[abprs]-[A-Za-z0-9-]{10,}', r'\bAIza[0-9A-Za-z_-]{35}',
    r'[#&]s=[A-Za-z0-9_-]{10,}', r'[#&]k=[A-Za-z0-9_-]{16,}',   # lien skipper ou lien d'invitation réel
    r'(?i)\b(?:password|passwd|mot_de_passe|mdp|secret|api_?key|token)["\']?\s*[:=]\s*["\'][^"\'\s${}<>()+]{8,}["\']',
]
# valeurs publiques connues : le code skipper du mode démo, la clé factice de l'émulateur, et la clé Firebase de config.js (publique par nature)
def publique(f, v): return v.endswith('s=codeskipper123') or 'fake-api-key' in v or (f == 'config.js' and 'AIza' in v)
GENERES = ('index.html', 'fb.js')   # reconstruits depuis les sources, qui sont lues
for f in F:
    if f in GENERES or f.startswith('vendor/') or re.search(r'\.(jpg|jpeg|png|webp|heif|ico|woff2?)$', f): continue
    texte = lire('HEAD', f)
    for motif in SECRETS:
        for m in re.finditer(motif, texte):
            v = m.group(0)
            if publique(f, v): continue
            h = hashlib.sha256(v.encode()).hexdigest()[:12]
            ligne = texte.count('\n', 0, m.start()) + 1
            refuser('secret', h, f'Secret possible dans {f}, ligne {ligne} (valeur non affichée).')

# ---------- 2. dépendances ----------
def dependances():
    D = {}
    if 'package.json' in F:
        j = json.loads(lire('HEAD', 'package.json'))
        for k in ('dependencies', 'devDependencies', 'optionalDependencies'):
            for n in j.get(k, {}): D['npm:' + n] = 'package.json'
    for f in F:
        if f.startswith('.github/workflows/'):
            t = lire('HEAD', f)
            for a in re.findall(r'^\s*(?:-\s*)?uses:\s*([^@\s]+)@', t, re.M): D['action:' + a] = f
            for cmd in re.findall(r'\bnpm (?:install|i|exec)\b([^\n>|;&]*)', t):
                mots = cmd.split()
                for i, m in enumerate(mots):
                    if m.startswith('-') or (i and mots[i - 1] == '--prefix'): continue
                    D['npm:' + re.sub(r'(?<=.)@[^@/]*$', '', m)] = f
        if f.startswith('vendor/'): D['fichier:' + f] = f
        # le code de l'appli : bibliothèques importées, puis adresses appelées ou chargées
        if f == '_source/fb-entry.js':
            for n in re.findall(r'(?:from|import)\s*\(?\s*["\']([^"\'./][^"\']*)["\']', lire('HEAD', f)):
                D['npm:' + '/'.join(n.split('/')[:2 if n[0] == '@' else 1])] = f
        if f in ('_source/ext.js', '_source/core.js', '_source/sw.js', '_source/fb-entry.js', 'config.js'):
            for h in re.findall(r'https?://([A-Za-z0-9.-]+\.[a-z]{2,})', lire('HEAD', f)): D['service:' + h] = f
        if f == '_source/app.html':
            for h in re.findall(r'(?:<script[^>]+src=|<link[^>]+href=|\bfrom\s+|\bimport\s*\(\s*|importScripts\(\s*|new (?:Shared)?Worker\(\s*)["\']https?://([A-Za-z0-9.-]+)', lire('HEAD', f)):
                D['service:' + h] = f
    return D
for nom, ou in sorted(dependances().items()):
    refuser('dependance', nom, f'Dépendance non autorisée : {nom} (vue dans {ou}).')

# ---------- 3. tests retirés ou mis de côté ----------
def tests(ref):
    ids = set(re.findall(r"^T\('([A-Z]\d+)'", lire(ref, '_source/tests/e2e.js'), re.M))
    ids |= set(re.findall(r"^test\('(U\d+) ", lire(ref, '_source/tests/unit.js'), re.M))
    return ids
suivis = lambda ref: {f for f in fichiers(ref) if re.match(r'_source/tests/.*\.(js|mjs|py)$', f)}
for f in sorted(suivis(A.base) - set(F)): refuser('test-retire', f, f'Fichier de tests retiré : {f}.')
for i in sorted(tests(A.base) - tests('HEAD')): refuser('test-retire', i, f'Test retiré : {i}.')
for f in sorted(suivis('HEAD')):
    if re.search(r'^\s*(?:test|it|describe|T)\.(?:skip|only|todo)\b|^(?:test|T)\([^\n]*\{\s*(?:skip|only|todo)\s*:', lire('HEAD', f), re.M):
        refuser('test-retire', f, f'Test mis de côté (skip, only ou todo) dans {f}.')

# ---------- 4. correctif sans test ----------
ver = lambda ref: tuple(lire(ref, '_source/VERSION').strip().split('.'))
avant, apres = ver(A.base), ver('HEAD')
# correctif = mêmes deux premiers chiffres, dernier chiffre plus grand (règle de version de CLAUDE.md)
if len(avant) == len(apres) == 3 and avant[:2] == apres[:2] and int(apres[2]) > int(avant[2]):
    verifs = lambda ref: sum(len(re.findall(r'\b(?:ok|assert(?:\.\w+)?)\(', lire(ref, f))) for f in suivis(ref))
    if not (tests('HEAD') - tests(A.base)) and verifs('HEAD') <= verifs(A.base):
        v = '.'.join(apres)
        refuser('sans-test', v, f'Correctif {".".join(avant)} → {v} sans test ajouté (ni nouveau test, ni nouvelle vérification).')

if err:
    print('Contrôles refusés :\n- ' + '\n- '.join(err), file=sys.stderr); sys.exit(1)
print(f'Contrôles au vert (comparé à {A.base}).')
