#!/usr/bin/env python3
"""Déplace les tickets du suivi d'après ce qui se passe vraiment sur GitHub, sans qu'un fil ait à y penser (#180).
  flux.py code <avant> <après>              du code est envoyé pour un ticket « À faire » : il passe « En cours »
  flux.py recette <avant> <après> <X.Y.Z>   lancé par recette.py après la publication : « En recette », avec la version
  flux.py prod <titre du passage> <état> <résultat>   lancé par suivi.yml à chaque mise en production
Un ticket est cité entre parenthèses dans le message d'un commit : « Retour Android (#58, #97) ».
Les journaux de ce dépôt sont publics : on n'écrit que des numéros, jamais un titre ni un texte de ticket.

Sommaire : lecture (tickets_cites, lire_titre), décisions (apres_code, apres_recette, apres_prod), GitHub (api, appliquer)."""
import json, os, re, subprocess, sys
from urllib.parse import quote

SUIVI = 'francaron-arch/croisiere-ionienne-suivi'
ETAPE = {'2': '2 · À faire', '3': '3 · En cours', '4': '4 · En recette à valider', '5': '5 · En prod'}
EN_COURS, ECHOUEE = 'Mise en prod · en cours', 'Mise en prod · échouée'  # lues par la page du kanban
VERSION = r'\d+\.\d+\.\d+'


# --- Lecture ---
def tickets_cites(messages):
    """Numéros cités entre parenthèses. « Merge pull request #7 » ou « voir #58 » ne comptent pas."""
    out = set()
    for groupe in re.findall(r'\(((?:#\d+(?:\s*,\s*|\s+et\s+)?)+)\)', messages):
        out |= {int(n) for n in re.findall(r'#(\d+)', groupe)}
    return out


def lire_titre(titre):
    """Version d'une vraie mise en production, d'après le nom du passage (run-name de deploy.yml) ; None pour un essai à blanc."""
    m = re.fullmatch(r'Mise en production (%s)' % VERSION, (titre or '').strip())
    return m.group(1) if m else None


def ver(s):
    return tuple(int(x) for x in s.split('.'))


def noms(t):
    return [l['name'] for l in t['labels']]


def etape(t):
    """Première partie de l'étiquette d'étape (« 4 »), ou None."""
    return next((m.group(1) for m in (re.match(r'(1 bis|1 ter|[1-5]) · ', n) for n in noms(t)) if m), None)


def version(t):
    m = re.match(r'(\d+\.\d+(?:\.\d+)?) · ', t['title'])
    return m.group(1) if m else None


def en_correction(t):
    return bool(re.search(r'^\*\*Correction :\*\*\s*\S', t.get('body') or '', re.M))


# --- Décisions : (numéro, changements), sans rien écrire ---
def apres_code(tickets, cites):
    """Seul un ticket décidé (« À faire ») démarre : citer une idée dans un commit ne la décide pas."""
    return [(t['number'], {'etape': '3'}) for t in tickets if t['number'] in cites and t['state'] == 'open' and etape(t) == '2']


def apres_recette(tickets, cites, v):
    """« En cours » devient « En recette » ; un ticket déjà en recette prend la nouvelle version."""
    out = []
    for t in tickets:
        if t['number'] in cites and t['state'] == 'open' and etape(t) in ('2', '3', '4'):
            out.append((t['number'], {'etape': '4', 'titre': v + ' · ' + re.sub(r'^\d+\.\d+(?:\.\d+)? · ', '', t['title'])}))
    return out


def apres_prod(tickets, v, etat, resultat):
    """Une version part avec toutes celles d'avant : tous les tickets en recette jusqu'à elle.
    Un ticket en correction reste où il est : son code n'est pas fini."""
    if etat != 'completed':
        change = {'plus': [EN_COURS], 'moins': [ECHOUEE]}
    elif resultat == 'success':
        change = {'etape': '5', 'moins': [EN_COURS, ECHOUEE]}
    else:
        change = {'plus': [ECHOUEE], 'moins': [EN_COURS]}
    out = []
    for t in tickets:
        x = version(t)
        if t['state'] == 'open' and etape(t) == '4' and x and not en_correction(t):
            # « 2.2 » sans dernier chiffre : comparé à la version mineure
            if ver(x) <= (ver(v) if x.count('.') == 2 else ver(v)[:2]):
                out.append((t['number'], change))
    return out


# --- GitHub ---
def api(*a, entree=None):
    r = subprocess.run(['gh', 'api', *a] + (['--input', '-'] if entree is not None else []),
                       input=json.dumps(entree) if entree is not None else None, capture_output=True, text=True)
    if r.returncode:
        # le message de GitHub peut citer un titre : on ne garde que le code de l'erreur
        code = re.search(r'HTTP (\d+)', r.stderr)
        raise RuntimeError('GitHub a refusé (' + (code.group(0) if code else 'sans code') + ')')
    return json.loads(r.stdout or 'null')


def lire_tickets():
    if api('repos/' + SUIVI)['private'] is not True:
        raise RuntimeError("le dépôt du suivi n'est pas privé : rien n'est écrit")
    out, page = [], 1
    while True:
        lot = api(f'repos/{SUIVI}/issues?state=open&per_page=100&page={page}')
        out += [t for t in lot if 'pull_request' not in t]
        if len(lot) < 100:
            return out
        page += 1


def appliquer(tickets, decisions):
    """Étiquettes changées une par une : envoyer la liste entière effacerait ce qu'un autre fil vient de poser."""
    par_n = {t['number']: t for t in tickets}
    for n, c in decisions:
        base, ici = f'repos/{SUIVI}/issues/{n}', noms(par_n[n])
        plus, moins = list(c.get('plus', [])), list(c.get('moins', []))
        if 'etape' in c:
            plus.append(ETAPE[c['etape']])
            moins += [x for x in ici if re.match(r'(1 bis|1 ter|[1-5]) · ', x) and x != ETAPE[c['etape']]]
        plus = [x for x in plus if x not in ici]
        if plus:
            api('-X', 'POST', base + '/labels', entree={'labels': plus})
        for x in moins:
            if x in ici:
                api('-X', 'DELETE', base + '/labels/' + quote(x))
        corps = {}
        if c.get('titre') and c['titre'] != par_n[n]['title']:
            corps['title'] = c['titre']
        if c.get('etape') == '5':
            corps.update(state='closed', state_reason='completed')
        if corps:
            api('-X', 'PATCH', base, entree=corps)
        print(f'#{n} : ' + (ETAPE[c['etape']] if 'etape' in c else (c.get('plus') or ['à jour'])[0]))


def messages(avant, apres):
    """Messages des commits envoyés, sans ceux déjà dans main : une branche qui se remet à jour ramènerait les tickets des autres.
    Une branche neuve ou réécrite n'a pas d'« avant » connu : main suffit alors comme point de départ."""
    connu = not re.fullmatch('0*', avant or '') and not subprocess.run(['git', 'cat-file', '-e', avant + '^{commit}'], capture_output=True).returncode
    return subprocess.run(['git', 'log', '--no-merges', '--format=%B', apres, '^origin/main', *(['^' + avant] if connu else [])],
                          capture_output=True, text=True, check=True).stdout


def main(a):
    if a[:1] == ['code'] and len(a) == 3:
        cites = tickets_cites(messages(a[1], a[2]))
        decide = lambda t: apres_code(t, cites)
        if not cites:
            return print('Aucun ticket cité.')
    elif a[:1] == ['recette'] and len(a) == 4:
        cites = tickets_cites(messages(a[1], a[2]))
        decide = lambda t: apres_recette(t, cites, a[3])
    elif a[:1] == ['prod'] and len(a) == 4:
        v = lire_titre(a[1])
        if not v:
            return print('Essai à blanc : aucun ticket ne bouge.')
        decide = lambda t: apres_prod(t, v, a[2], a[3])
    else:
        sys.exit(__doc__)
    tickets = lire_tickets()
    d = decide(tickets)
    appliquer(tickets, d)
    print(f'{len(d)} ticket(s) déplacé(s).')


if __name__ == '__main__':
    if os.environ.get('GITHUB_ACTIONS') and not os.environ.get('GH_TOKEN'):
        # clé pas encore posée : le dire sans mettre le passage au rouge (François reçoit un mail à chaque échec)
        print('::warning::Clé SUIVI_TOKEN absente : les tickets ne bougent pas tout seuls.')
        sys.exit(0)
    try:
        main(sys.argv[1:])
    except RuntimeError as e:
        sys.exit('Tickets non déplacés : ' + str(e))
