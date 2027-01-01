"""Quatre contrôles qui refusent une livraison ou une mise en production (voulus le 23/12/2026).

  1. secret      : une clé, un mot de passe ou un code dans les fichiers (le dépôt est public).
  2. dependance  : un outil, un service ou un fichier extérieur qui n'est pas dans la liste autorisée.
  3. test-retire : un test qui existait dans la version de comparaison et n'existe plus, ou mis de côté.
  4. sans-test   : un correctif (seul le dernier chiffre de la version monte) sans test ajouté.

  python3 _source/scripts/controles.py [--base <commit>] [--repo <dossier>] [--secrets]

--secrets : le seul contrôle 1, lancé par le hook avant tout envoi (un secret envoyé est déjà public).
C'est un filet contre les oublis, pas une barrière : voir les limites dans .claude/rules/tests.md.

La base est la version de comparaison (origin/main par défaut). On lit ce qui est enregistré
(HEAD), pas les fichiers en cours de modification.
Faux positif : ajouter une ligne dans _source/scripts/controles-autorises.txt, avec sa raison, et le
dire dans le fil. La ligne à ajouter est donnée dans le message d'erreur.
"""
import argparse, base64, binascii, collections, hashlib, json, os, re, subprocess, sys

AUTORISES = '_source/scripts/controles-autorises.txt'
ICI = os.path.dirname(os.path.abspath(__file__))
p = argparse.ArgumentParser()
p.add_argument('--base', default='origin/main')
p.add_argument('--repo', default=os.path.dirname(os.path.dirname(ICI)))
p.add_argument('--secrets', action='store_true')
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
        m = re.match(r'\s*(secret|dependance|test-retire|sans-test|contenu)\s+(\S+)\s*:\s*(\S.*)', l)
        if m: permis[(m[1], m[2])] = m[3]   # une ligne sans raison ne compte pas
err = []
def refuser(genre, cle, texte):
    if (genre, cle) not in permis: err.append(f'{texte}\n    Si c\'est voulu : « {genre} {cle} : <raison> » dans {AUTORISES}')

# ---------- 1. secrets ----------
# formes reconnaissables sans erreur : cherchées partout, fichiers générés compris (fb.js est publié tel quel)
SURS = [
    r'-----BEGIN [A-Z ]*PRIVATE KEY-----', r'"private_key"\s*:', r'"type"\s*:\s*"service_account"',
    r'\bgh[pousr]_[A-Za-z0-9]{30,}', r'\bgithub_pat_[A-Za-z0-9_]{30,}', r'\bsk-ant-[A-Za-z0-9_-]{24,}',
    r'\bAKIA[0-9A-Z]{16}\b', r'\bxox[abprs]-[A-Za-z0-9-]{10,}', r'\bGOCSPX-[A-Za-z0-9_-]{20,}',
]
# formes plus larges : seulement dans les fichiers écrits à la main (trop de hasards dans le code compilé)
LARGES = [
    r'\bsk-[A-Za-z0-9_-]{24,}', r'\bAIza[0-9A-Za-z_-]{35}',
    r'[#&]s=[A-Za-z0-9_-]{10,}', r'[#&][kv]=[A-Za-z0-9_-]{16,}',   # liens skipper, invitation, visiteur réels
    r'(?i)\b(?:password|passwd|mot_de_passe|mdp|secret|api_?key|token|sk_?code|trip_?key)["\']?\s*[:=]\s*["\'][^"\'\s${}<>()+]{8,}["\']',
    r'(?m)^\s*(?:export\s+)?(?:SK_CODE|TRIP_KEY|PASSWORD|TOKEN|SECRET)\s*[:=]\s*[A-Za-z0-9_-]{8,}\s*$',   # .env, YAML
]
# valeurs publiques connues : le code skipper du mode démo, la clé factice de l'émulateur, et la clé Firebase de config.js (publique par nature)
def publique(f, v): return v.endswith('s=codeskipper123') or 'fake-api-key' in v or (f in ('config.js', 'index.html', 'fb.js', '_source/v3/fb/fb.js') and 'AIza' in v)
# un secret peut être caché en base64 ou en hexadécimal : on décode les longues suites et on cherche dedans
def decodes(texte):
    for m in re.finditer(r'(?<![A-Za-z0-9+/_-])(?:[A-Za-z0-9+/_-]{16,20000}={0,2})(?![A-Za-z0-9+/=_-])', texte):
        v = m.group(0)
        essais = [lambda: base64.b64decode(v.translate(str.maketrans('-_', '+/')) + '=' * (-len(v) % 4), validate=True)]
        if re.fullmatch(r'(?:[0-9a-fA-F]{2})+', v): essais.append(lambda: binascii.unhexlify(v))
        for essai in essais:
            try: t = essai().decode('ascii')
            except (ValueError, binascii.Error): continue
            if t.isprintable() or '\n' in t: yield m.start(), t

for f in F:
    if f.startswith('vendor/') or re.search(r'\.(jpg|jpeg|png|webp|heif|ico|woff2?)$', f): continue
    texte = lire('HEAD', f)
    motifs = SURS + ([] if f in ('index.html', 'demo/index.html', 'fb.js', '_source/v3/fb/fb.js') else LARGES)
    caches = [] if f in ('index.html', 'demo/index.html', 'fb.js', '_source/v3/fb/fb.js') else list(decodes(texte))
    for base, bloc, encode in [(0, texte, False)] + [(d, t, True) for d, t in caches]:
        for motif in motifs:
            for m in re.finditer(motif, bloc):
                v = m.group(0)
                if publique(f, v): continue
                h = hashlib.sha256(v.encode()).hexdigest()[:12]
                ligne = texte.count('\n', 0, base if encode else m.start()) + 1
                refuser('secret', h, f'Secret possible{" (encodé)" if encode else ""} dans {f}, ligne {ligne} (valeur non affichée).')

def conclure():
    if err:
        print('Contrôles refusés :\n- ' + '\n- '.join(err), file=sys.stderr); sys.exit(1)
    print(f'Contrôles au vert (comparé à {A.base}).' if not A.secrets else 'Aucun secret repéré.'); sys.exit(0)
if A.secrets: conclure()

# ---------- 2. dépendances ----------
# façons d'installer un outil qui passent à côté des listes ci-dessous
INHABITUEL = [
    (r'\b(?:curl|wget)\b[^\n]*\|\s*(?:sudo\s+(?:-\S+\s+)*)?(?:ba|z)?sh\b', 'telechargement-execute'),
    (r'\b(?:ba|z)?sh\s+<\(\s*(?:curl|wget)\b', 'telechargement-execute'),
    (r'\b(?:curl|wget)\b[^\n]*\s-[oO]\s*\S+[\s\S]{0,200}?(?:&&|;|\n)\s*(?:sudo\s+)?(?:ba|z)?sh\s', 'telechargement-execute'),
    (r'\bdocker\s+run\b', 'autre-installateur'),
    (r'\b(?:pipx|go)\s+run\b|\bapt(?:-get)?\s+-\S+\s+install\b', 'autre-installateur'),
    (r'\b(?:ba|z)?sh\s+(?:-c\s+)?["\']?\$\(\s*(?:curl|wget)\b', 'telechargement-execute'),
    (r'\b(?:curl|wget)\b[\s\S]{0,300}?\bchmod\s+\+x\b', 'telechargement-execute'),
    (r'\b(?:gem|cargo|go|brew|snap|pipx|deno|bun|dnf|yum|apk|choco)\s+(?:install|add|get)\b', 'autre-installateur'),
    (r'\bnpm\s+(?:--\S+\s+\S+\s+)?(?:ci|exec|x)\b|\b(?:yarn|pnpm)\s+dlx\b', 'autre-installateur'),
]
def colle(t):
    """Recolle les chaînes écrites en morceaux ('https://' + 'x.com') avant de chercher les adresses."""
    return re.sub(r'(["\'`])\s*\+\s*\1', '', t)

def dependances():
    D = {}
    # les outils de fb.js sont installés à la mise en production : contrôlés comme le reste
    for pj in ('package.json', '_source/outils-fb/package.json'):
        if pj in F:
            j = json.loads(lire('HEAD', pj))
            for k in ('dependencies', 'devDependencies', 'optionalDependencies'):
                for n in j.get(k, {}): D['npm:' + n] = pj
    for f in F:
        if f.startswith('.github/workflows/'):
            t = lire('HEAD', f)
            for a in re.findall(r'^\s*(?:-\s*)?uses:\s*([^@\s]+)@', t, re.M): D['action:' + a] = f
            for a in re.findall(r'^\s*(?:-\s*)?uses:\s*(docker://[^\s]+)', t, re.M): D['action:' + a] = f
            for outil in re.findall(r'\b(pip3? +install|apt(?:-get)? +install|yarn +add|pnpm +add)\b', t):
                D['commande:' + re.sub(r' +', '-', outil)] = f
            for motif, nom in INHABITUEL:
                if re.search(motif, t): D['commande:' + nom] = f
            for n in re.findall(r'\bnpx +(?:--yes +|-y +)?([@\w./-]+)', t):
                if n != 'firebase': D['npm:' + re.sub(r'(?<=.)@[^@/]*$', '', n)] = f
            for cmd in re.findall(r'\bnpm +(?:--prefix +\S+ +)?(?:install|i|add|exec)\b([^\n>|;&]*)', t):
                mots = cmd.split()
                for i, m in enumerate(mots):
                    if m.startswith('-') or (i and mots[i - 1] == '--prefix'): continue
                    D['npm:' + re.sub(r'(?<=.)@[^@/]*$', '', m)] = f
        # les bibliothèques copiées telles quelles et publiées avec le site : décodeur de photos, carte (#350)
        if f.startswith(('vendor/', 'cartes/lib/')): D['fichier:' + f] = f
        # le code de l'appli : bibliothèques importées, puis adresses appelées ou chargées
        if f == '_source/fb-entry.js' or (f.startswith('_source/v3/fb/') and f != '_source/v3/fb/fb.js'):  # tout le dossier, sauf la sortie
            for n in re.findall(r'(?:from|import)\s*\(?\s*["\']([^"\'./][^"\']*)["\']', lire('HEAD', f)):
                D['npm:' + '/'.join(n.split('/')[:2 if n[0] == '@' else 1])] = f
        if f in ('_source/ext.js', '_source/core.js', '_source/securite.js', '_source/brevet.js', '_source/sw.js', '_source/fb-entry.js', '_source/usage-regles.js', '_source/usage-vues.js', 'config.js') or f.startswith(('_source/ext/', '_source/donnees/', '_source/demo-page/')) \
                or (f.startswith('_source/v3/') and f != '_source/v3/fb/fb.js'):  # la 3.0 en préparation ; son fb.js est une sortie, comme fb.js
            # seule exception : l'adresse de l'émulateur Firebase des tests, jamais jointe en vrai
            t = colle(lire('HEAD', f)).replace('"http://"+emu.host', '')
            # ajouter « https:// » devant un lien saisi par l'utilisateur n'appelle aucun service
            t = re.sub(r'="https://"\+[\w.]+\.replace\(/\^https\?', '', t)
            # sous-domaine variable (langue de Wikipédia) : c'est le domaine qu'on autorise
            variable = r'["\'`]https?://["\'`]\s*\+\s*[\w.\[\]]+\s*\+\s*["\'`]\.([A-Za-z0-9.-]+\.[a-z]{2,})'
            for h in re.findall(variable, t): D['service:*.' + h] = f
            t = re.sub(variable, '', t)
            for h in re.findall(r'(?:https?|wss?)://([A-Za-z0-9.-]+\.[a-z]{2,})', t): D['service:' + h] = f
            if re.search(r'\b(?:https?|wss?):(?://)?(?:["\'`]\s*\+|\$\{)', t): D['service:adresse-construite'] = f
        if f in ('_source/app.html', '_source/app.css', '_source/ext.css') or f.startswith('_source/app/'):
            t = colle(lire('HEAD', f))
            for h in re.findall(r'(?:\bfetch\s*\(|\.src\s*=|\.open\s*\(\s*["\'][A-Z]+["\']\s*,|sendBeacon\s*\(|WebSocket\s*\(|EventSource\s*\(|<(?:img|iframe|video|audio|source)\b[^>]*?\bsrc=|url\()\s*["\'`]?(?:https?:|wss?:)?//([A-Za-z0-9.-]+\.[a-z]{2,})', t): D['service:' + h] = f
            if re.search(r'\bfetch\s*\(\s*["\'`]\b(?:https?|wss?):(?://)?(?:["\'`]\s*\+|\$\{)', t): D['service:adresse-construite'] = f
            for h in re.findall(r'(?:<script[^>]+src=|<link[^>]+href=|\bfrom\s+|\bimport\s*\(\s*|importScripts\(\s*|new (?:Shared)?Worker\(\s*)["\']https?://([A-Za-z0-9.-]+)', lire('HEAD', f)):
                D['service:' + h] = f
    return D
for nom, ou in sorted(dependances().items()):
    refuser('dependance', nom, f'Dépendance non autorisée : {nom} (vue dans {ou}).')

# ---------- 3. tests retirés ou mis de côté ----------
def tests(ref):   # compte chaque identifiant : deux tests peuvent porter le même, en retirer un doit se voir
    ids = re.findall(r"^T\(['\"]([A-Z]\d+)['\"]", lire(ref, '_source/tests/e2e.js'), re.M)
    ids += re.findall(r"^test\(['\"](U\d+) ", lire(ref, '_source/tests/unit.js'), re.M)
    ids += re.findall(r"^  \['(F\d+)',", lire(ref, '_source/tests/emu-e2e.js'), re.M)
    return collections.Counter(ids)
suivis = lambda ref: {f for f in fichiers(ref) if re.match(r'_source/tests/.*\.(js|mjs|py)$', f)}
for f in sorted(suivis(A.base) - set(F)): refuser('test-retire', f, f'Fichier de tests retiré : {f}.')
for i in sorted(tests(A.base) - tests('HEAD')): refuser('test-retire', i, f'Test retiré : {i}.')
def verifs_par_test(ref):
    """Nombre de vérifications de chaque test : un test gardé mais vidé ne vérifie plus rien."""
    d = collections.Counter()
    for f in ('_source/tests/e2e.js', '_source/tests/unit.js', '_source/tests/emu-e2e.js'):
        texte = re.sub(r'(?m)^\s*//.*$', '', re.sub(r'/\*[\s\S]*?\*/', '', lire(ref, f)))
        for bloc in re.split(r'(?m)^(?=(?:T|test)\(|  \[\'F\d)', texte)[1:]:
            m = re.match(r'(?:T\([\'"]([A-Z]\d+)[\'"]|test\([\'"](U\d+) |  \[\'(F\d+)\')', bloc)
            # une attente « until » vérifie aussi ; un parcours émulateur finit à « }], »
            if m: d[m[1] or m[2] or m[3]] += len(re.findall(r'\b(?:ok|assert(?:\.\w+)?|noOverflow|until)\(', re.split(r'(?m)^\}\);|^  \}\],', bloc)[0]))
    return d
apres_v = verifs_par_test('HEAD')
for i, n in sorted(verifs_par_test(A.base).items()):
    if n and tests('HEAD')[i] and not apres_v[i]: refuser('test-retire', i, f'Test vidé : {i} ne vérifie plus rien.')
for f in sorted(suivis('HEAD')):
    if re.search(r'^\s*(?:test|it|describe|T)\.(?:skip|only|todo)\b|^(?:test|T)\([^\n]*\{\s*(?:skip|only|todo)\s*:', lire('HEAD', f), re.M):
        refuser('test-retire', f, f'Test mis de côté (skip, only ou todo) dans {f}.')

# ---------- 4. correctif sans test ----------
ver = lambda ref: tuple(int(x) for x in lire(ref, '_source/VERSION').strip().split('.'))
avant, apres = ver(A.base), ver('HEAD')
APPLI = re.compile(r'_source/(?:app\.html|sw\.js|securite\.js|brevet\.js|(?:core|ext|fb-entry|app)\.(?:js|css)|(?:data|donnees|ext|app|demo-page|v3)/.*)$')
change = any(APPLI.match(f) for f in git('diff', '--name-only', A.base, 'HEAD').split())
# correctif = le dernier chiffre monte, ou le code de l'appli change sans que la version monte (oubli)
if apres[:2] == avant[:2] and (apres[2] > avant[2] or (apres == avant and change)):
    def verifs(ref):   # les vérifications en commentaire ne comptent pas
        return sum(len(re.findall(r'\b(?:ok|assert(?:\.\w+)?)\(', re.sub(r'(?m)^\s*(?://|#).*$', '', lire(ref, f)))) for f in suivis(ref))
    if not (tests('HEAD') - tests(A.base)) and verifs('HEAD') <= verifs(A.base):
        v = '.'.join(map(str, apres))
        refuser('sans-test', v, f'Correctif (version {v}) sans test ajouté (ni nouveau test, ni nouvelle vérification).')

# ---------- 5. contenu du voyage écrit dans le code (#27) ----------
# Une date ou un nom d'escale de plus dans le code est refusé : sa place est dans _source/donnees/.
# On compte sur tout le code à la fois : déplacer une ligne d'un fichier à l'autre ne change rien.
CODE = re.compile(r'_source/(?:app\.html|core\.js|ext\.js|(?:app|ext|demo-page|v3)/(?!fb/fb\.js).*)$')
def code(ref):   # sans les commentaires : ils peuvent citer une escale
    T = '\n'.join(lire(ref, f) for f in fichiers(ref) if CODE.match(f))
    return re.sub(r'(?<![\w"\'=])/\*(?s:.*?)\*/|<!--(?s:.*?)-->|(?m:^[ \t]*//[^\n]*)', '', T)
MOIS = 'janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre'
DATE = re.compile(rf'\b20[2-9]\d(?:-\d\d-\d\d)?\b|\b\d{{1,2}}(?:er)? (?:{MOIS})\b')
noms = {n for f in F if f.startswith('_source/donnees/') for n in re.findall(r'\bshort:"([^"]{4,})"', lire('HEAD', f))}
ici, base = code('HEAD'), code(A.base)
trop = collections.Counter(DATE.findall(ici)) - collections.Counter(DATE.findall(base))
for n in noms:
    compte = lambda t: len(re.findall(rf'(?<!\w){re.escape(n)}(?!\w)', t))
    if compte(ici) > compte(base): trop[n] = compte(ici) - compte(base)
for terme in sorted(trop):
    refuser('contenu', terme.replace(' ', '_'), f'Contenu du voyage ajouté dans le code : « {terme} ». Il va dans _source/donnees/.')

conclure()
