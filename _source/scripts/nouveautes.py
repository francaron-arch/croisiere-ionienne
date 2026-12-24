#!/usr/bin/env python3
"""Ce que la dernière mise en production apporte, d'après CHANGELOG.md : la matière du message à l'équipage.
  python3 _source/scripts/nouveautes.py
Règle : .claude/rules/publier.md, « Nouveautés pour l'équipage ». Le script ne rédige pas : il garantit
que rien n'est oublié quand une mise en production emporte plusieurs versions (la 2.1.0 en emportait trois).
"""
import re, subprocess

from mesures import lit

ENTREE = re.compile(r'^## (\d+)\.(\d+)(?:\.(\d+))?\b.*$', re.M)  # les plus anciennes sont en X.Y


def nouveautes(journal, avant, apres):
    """[(version, texte)] des entrées après `avant` et jusqu'à `apres`, la plus ancienne d'abord."""
    m = list(ENTREE.finditer(journal))
    fins = [x.start() for x in m[1:]] + [len(journal)]
    vues = [(tuple(int(n or 0) for n in x.groups()), journal[x.end():f].strip()) for x, f in zip(m, fins)]
    return sorted(e for e in vues if avant < e[0] <= apres)


def depuis(versions):
    """La version que l'équipage avait avant la dernière mise en production, ou None s'il connaît déjà celle-ci
    (retour arrière). Après un retour arrière, la plus proche en dessous : rien n'est annoncé deux fois."""
    *avant, apres = versions
    return None if apres in avant else max((v for v in avant if v < apres), default=(0, 0, 0))


def main():
    git = lambda *a: subprocess.run(['git', *a], capture_output=True, text=True, check=True).stdout
    subprocess.run(['git', 'fetch', '-q', 'origin', '--tags'], check=True)
    prods = lit(git('tag', '-l', 'prod/*').split('\n'))
    if len(prods) < 2:
        raise SystemExit('Moins de deux mises en production : rien à comparer.')
    v = lambda t: '.'.join(map(str, t))
    avant, (_, apres, etiquette) = depuis([p[1] for p in prods]), prods[-1]
    if avant is None:
        raise SystemExit(f'{v(apres)} : déjà passée en ligne auparavant, rien à annoncer.')
    n = nouveautes(git('show', etiquette + ':CHANGELOG.md'), avant, apres)
    print(f'De {v(avant)} à {v(apres)} ({len(n)} version{"s" if len(n) > 1 else ""}) :\n')
    print('\n\n'.join(f'{v(t)}\n{x}' for t, x in n))


if __name__ == '__main__':
    main()
