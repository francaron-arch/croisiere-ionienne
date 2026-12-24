#!/usr/bin/env python3
"""Quatre mesures de la chaîne de livraison (celles de DORA), lues dans git, et les bugs trouvés en production.
  python3 _source/scripts/mesures.py [--jours 30]
Au point mensuel, un fil le lance et donne les cinq lignes à François.

Sources : les étiquettes prod/AAAAMMJJ-HHMMSS-vX.Y.Z posées par le robot (une par mise en production) et
les commits qu'elles emportent. Ce que les définitions valent :
- échec = la mise en production suivante, dans les 7 jours, est un simple correctif de la même X.Y ou un retour
  arrière. Un défaut jamais corrigé en production, ou corrigé dans une nouvelle X.Y, n'est donc pas compté :
  la ligne 5 est là pour cela ;
- bug trouvé = ticket « bug prod » créé dans la période (dépôt privé : seul le nombre sort, jamais un titre) ;
- délai = du commit à la production, pas de la demande : la médiane dit le cas courant, pas le pire.
"""
import json, re, statistics, subprocess, sys
from datetime import datetime, timedelta, timezone

ETIQUETTE = re.compile(r'^prod/(\d{8}-\d{6})-v(\d+)\.(\d+)\.(\d+)$')
FENETRE = timedelta(days=7)
SUIVI = 'francaron-arch/croisiere-ionienne-suivi'


def lit(etiquettes):
    """Mises en production triées par date : [(date, (x, y, z), étiquette)] ; les noms inattendus sont ignorés."""
    out = []
    for e in etiquettes:
        m = ETIQUETTE.match(e)
        try:
            if m:
                out.append((datetime.strptime(m[1], '%Y%m%d-%H%M%S').replace(tzinfo=timezone.utc), tuple(map(int, m.group(2, 3, 4))), e))
        except ValueError:  # date impossible
            pass
    return sorted(out)


def echecs(prods):
    """[(mise en production fautive, durée avant la correction)]. Un retour arrière n'est pas lui-même fautif :
    le correctif qui le suit répare la version d'avant, déjà comptée."""
    return [(a[2], b[0] - a[0]) for i, (a, b) in enumerate(zip(prods, prods[1:]))
            if not (i and a[1] < prods[i - 1][1]) and b[0] - a[0] <= FENETRE and (b[1] < a[1] or (b[1][:2] == a[1][:2] and b[1] > a[1]))]


def duree(d):
    h = d.total_seconds() / 3600
    return f'{h * 60:.0f} min' if h < 1 else f'{h:.0f} h' if h < 48 else f'{h / 24:.0f} j'


def bugs(tickets, debut):
    """(trouvés depuis debut, dont encore ouverts). Un ticket écarté ou en double n'est pas un bug."""
    vus = [t for t in tickets if 'pull_request' not in t and t.get('state_reason') not in ('not_planned', 'duplicate')
           and re.search(r'^\*\*Type ?:\*\*\s*bug prod\b', t.get('body') or '', re.M)
           and datetime.fromisoformat(t['created_at'].replace('Z', '+00:00')) >= debut]
    return len(vus), sum(t['state'] == 'open' for t in vus)


def lit_tickets():
    """Tous les tickets du suivi, ou None s'ils ne se lisent pas : la mesure le dit, elle n'affiche pas zéro."""
    out, page = [], 1
    try:
        while True:  # page par page : « --paginate » peut s'arrêter en silence
            lot = json.loads(subprocess.run(['gh', 'api', f'repos/{SUIVI}/issues?state=all&per_page=100&page={page}'], capture_output=True, text=True, check=True).stdout)
            if not isinstance(lot, list):
                return None
            out += lot
            if len(lot) < 100:
                return out
            page += 1
    except (OSError, subprocess.CalledProcessError, ValueError):
        return None


def ligne_bugs(tickets, maintenant, jours):
    if tickets is None:
        return '5. Bugs trouvés dans la vraie appli : tickets illisibles d\'ici'
    n, ouverts = bugs(tickets, maintenant - timedelta(days=max(1, jours)))
    return f'5. Bugs trouvés dans la vraie appli : {n}, dont {ouverts} encore ouvert{"s" if ouverts > 1 else ""}'


def rapport(prods, delais, maintenant, jours):
    """Les lignes à montrer. prods : toutes ; delais : {étiquette: [durée commit → production]}."""
    jours = max(1, jours)
    debut = maintenant - timedelta(days=jours)
    vus = [p for p in prods if p[0] >= debut]
    if not vus:
        return [f'Aucune mise en production depuis {jours} jours : rien à mesurer.']
    noms = {p[2] for p in vus}
    recul = min(jours, max(1, (maintenant - prods[0][0]).days + 1))  # avant la première étiquette, rien n'était mesuré
    ko = [(e, d) for e, d in echecs(prods) if e in noms]
    tous = [d for p in vus for d in delais.get(p[2], [])]
    return [f'Sur {jours} jours, {len(vus)} mise{"s" if len(vus) > 1 else ""} en production.',
            '1. Fréquence : ' + (f'{len(vus) * 7 / recul:.1f}'.replace('.', ',') + ' par semaine' if recul >= 14 else f'{len(vus)} en {recul} jour{"s" if recul > 1 else ""} (trop court pour un rythme)'),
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
    for i, p in enumerate(prods[1:], 1):  # la première étiquette n'a pas de point de départ connu
        # tout ce qui était déjà parti est exclu : après un retour arrière, un commit ne compte pas deux fois
        delais[p[2]] = [p[0] - datetime.fromtimestamp(int(l), timezone.utc) for l in git('log', '--no-merges', '--format=%ct', p[2], '--not', *[a[2] for a in prods[:i]]) if l]
    maintenant = datetime.now(timezone.utc)
    print('\n'.join(l for l in rapport(prods, delais, maintenant, jours) if l))
    print(ligne_bugs(lit_tickets(), maintenant, jours))


if __name__ == '__main__':
    main()
