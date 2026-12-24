#!/usr/bin/env python3
"""Quatre mesures de la chaîne de livraison (celles de DORA), lues dans git, sans rien inventer.
  python3 _source/scripts/mesures.py [--jours 30]
Au point mensuel, un fil le lance et donne les quatre lignes à François.

Sources : les étiquettes prod/AAAAMMJJ-HHMMSS-vX.Y.Z posées par le robot (une par mise en production) et
les commits qu'elles emportent. Ce que les définitions valent :
- échec = la mise en production suivante, dans les 7 jours, est un simple correctif de la même X.Y ou un retour
  arrière. Un défaut jamais corrigé en production, ou corrigé dans une nouvelle X.Y, n'est donc pas compté ;
- délai = du commit à la production, pas de la demande : la médiane dit le cas courant, pas le pire.
"""
import re, statistics, subprocess, sys
from datetime import datetime, timedelta, timezone

ETIQUETTE = re.compile(r'^prod/(\d{8}-\d{6})-v(\d+)\.(\d+)\.(\d+)$')
FENETRE = timedelta(days=7)


def lit(etiquettes):
    """Mises en production triées par date : [(date, (x, y, z), étiquette)] ; les noms inattendus sont ignorés."""
    out = []
    for e in etiquettes:
        m = ETIQUETTE.match(e)
        if m:
            out.append((datetime.strptime(m[1], '%Y%m%d-%H%M%S').replace(tzinfo=timezone.utc), tuple(map(int, m.group(2, 3, 4))), e))
    return sorted(out)


def echecs(prods):
    """[(mise en production fautive, durée avant la correction)]."""
    return [(a[2], b[0] - a[0]) for a, b in zip(prods, prods[1:])
            if b[0] - a[0] <= FENETRE and (b[1] < a[1] or (b[1][:2] == a[1][:2] and b[1] > a[1]))]


def duree(d):
    h = d.total_seconds() / 3600
    return f'{h * 60:.0f} min' if h < 1 else f'{h:.0f} h' if h < 48 else f'{h / 24:.0f} j'


def rapport(prods, delais, maintenant, jours):
    """Les lignes à montrer. prods : toutes ; delais : {étiquette: [durée commit → production]}."""
    debut = maintenant - timedelta(days=jours)
    vus = [p for p in prods if p[0] >= debut]
    if not vus:
        return [f'Aucune mise en production depuis {jours} jours : rien à mesurer.']
    noms = {p[2] for p in vus}
    ko = [(e, d) for e, d in echecs(prods) if e in noms]
    tous = [d for p in vus for d in delais.get(p[2], [])]
    return [f'Sur {jours} jours, {len(vus)} mise{"s" if len(vus) > 1 else ""} en production.',
            '1. Fréquence : ' + f'{len(vus) * 7 / jours:.1f}'.replace('.', ',') + ' par semaine',
            '2. Délai du commit à la production : ' + (f'{duree(statistics.median(tous))} (médiane de {len(tous)} commits)' if tous else 'pas de donnée'),
            f'3. Mises en production à corriger : {len(ko)} sur {len(vus)}' + (' (peu de cas : un pourcentage ne voudrait rien dire)' if len(vus) < 10 else f', soit {100 * len(ko) // len(vus)} %'),
            '4. Temps de retour : ' + (duree(statistics.median([d for _, d in ko])) + ' (médiane)' if ko else 'pas encore de cas'),
            '   Mises en production depuis moins de 7 jours : leur échec peut encore apparaître.' if maintenant - vus[-1][0] < FENETRE else '']


def main():
    git = lambda *a: subprocess.run(['git', *a], capture_output=True, text=True, check=True).stdout.split('\n')
    jours = int(sys.argv[sys.argv.index('--jours') + 1]) if '--jours' in sys.argv else 30
    subprocess.run(['git', 'fetch', '-q', 'origin', '--tags'], check=True)
    prods = lit(git('tag', '-l', 'prod/*'))
    delais = {}
    for avant, p in zip(prods, prods[1:]):  # la première étiquette n'a pas de point de départ connu
        delais[p[2]] = [p[0] - datetime.fromtimestamp(int(l), timezone.utc) for l in git('log', '--no-merges', '--format=%ct', f'{avant[2]}..{p[2]}') if l]
    print('\n'.join(l for l in rapport(prods, delais, datetime.now(timezone.utc), jours) if l))


if __name__ == '__main__':
    main()
