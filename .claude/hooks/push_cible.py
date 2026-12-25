"""Dit où va un envoi, pour le hook check-before-push.sh. Lit le JSON du hook, répond :
  refus   : envoi manuel vers la recette (branche ou dépôt), il doit passer par recette.py ;
  recette : envoi autorisé qui ne vise que la recette (pas de contrôle de doc) ;
  autre   : tout le reste.
La commande est découpée comme le ferait le shell : un message de commit ou un commentaire
qui cite la recette ne compte pas."""
import json, os, re, shlex, subprocess, sys

DEPOT = 'croisiere-ionienne-recette'
REF = re.compile(r'^\+?([^:]*:)?(refs/heads/)?(recette|attente)$')  # attente : le prochain groupe, qui part seul en recette


def segments(cmd):
    """Les commandes simples, en mots (retours à la ligne, ;, &&, ||, |)."""
    lex = shlex.shlex(cmd.replace('\\\n', ' ').replace('\n', ' ; '), posix=True, punctuation_chars=';&|()')
    lex.whitespace_split = True
    lex.commenters = '#'
    seg = []
    try:
        for m in lex:
            if m and set(m) <= set(';&|()'):
                yield seg
                seg = []
            else:
                seg.append(m)
    except ValueError:  # guillemet non fermé : on juge ce qui a été lu
        pass
    yield seg


def cible(cmd, cwd='', branche=''):
    dossier, envois = cwd, []
    for s in segments(cmd):
        env = []
        while s and re.match(r'^\w+=', s[0]):
            env.append(s.pop(0))
        if s[:1] == ['cd'] and len(s) > 1:
            dossier = s[1]
        if s[:1] != ['git']:
            continue
        i, ici = 1, dossier
        while i < len(s) and s[i].startswith('-'):
            if s[i] == '-C' and i + 1 < len(s):
                ici = s[i + 1]
            i += 2 if s[i] in ('-C', '-c') else 1
        if s[i:i + 1] != ['push']:
            continue
        args = [a for a in s[i + 1:] if not a.startswith('-')]
        refs = args[1:]
        vers = DEPOT in ici or any(REF.match(r) for r in refs) or (not refs and branche in ('recette', 'attente'))
        envois.append((vers, 'RECETTE_HORS_APPLI=1' in env))
    if any(v and not permis for v, permis in envois):
        return 'refus'
    return 'recette' if envois and all(v for v, _ in envois) else 'autre'


if __name__ == '__main__':
    d = json.load(sys.stdin)
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    b = subprocess.run(['git', '-C', d.get('cwd') or root, 'branch', '--show-current'], capture_output=True, text=True).stdout.strip()
    print(cible(d.get('tool_input', {}).get('command', ''), d.get('cwd', ''), b))
