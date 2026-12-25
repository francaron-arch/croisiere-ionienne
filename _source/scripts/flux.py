#!/usr/bin/env python3
"""Déplace les tickets du suivi d'après ce qui se passe vraiment sur GitHub, sans qu'un fil ait à y penser (#180).
  flux.py code <avant> <après>              lancé par le garde-fou à chaque envoi : un ticket « À faire » passe « En cours »
  flux.py recette <avant> <après> <X.Y.Z>   lancé par recette.py après la publication : « En recette », avec la version
  flux.py prod <titre du passage> <état> <résultat>   lancé par suivi.yml à chaque mise en production
Un ticket est cité entre parenthèses dans le message d'un commit : « Retour Android (#58, #97) ».
Les tickets de méthode n'ont ni recette ni mise en production de l'appli : ils sont laissés de côté.
Les journaux de ce dépôt sont publics : on n'écrit que des numéros, jamais un titre ni un texte de ticket.

Sommaire : lecture (tickets_cites, lire_titre), décisions (apres_code, apres_recette, apres_prod), GitHub (api, appliquer)."""
import json, os, re, subprocess, sys
from urllib.parse import quote

SUIVI = 'francaron-arch/croisiere-ionienne-suivi'
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ETAPE = {'2': '2 · À faire', '3': '3 · En cours', '4': '4 · En recette à valider', '5': '5 · En prod'}
EN_COURS, ECHOUEE = 'Mise en prod · en cours', 'Mise en prod · échouée'  # lues par la page du kanban
VERSION = r'\d+\.\d+\.\d+'


# --- Lecture ---
def tickets_cites(messages):
    """Numéros en tête d'une parenthèse : « (#58, #97) », « (ticket #58) », « (#58 : lot 1) ».
    « pull request #7 » ou « (suite de #58) » ne comptent pas, ni un commit qui en annule un autre."""
    out = set()
    for m in ([messages] if isinstance(messages, str) else messages):
        if m.startswith('Revert '):
            continue
        for groupe in re.findall(r'\((?:tickets? )?(#\d+(?:(?:\s*,\s*|\s+et\s+)#\d+)*)(?=[\s):,;])', m):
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


CORRECTION = re.compile(r'^\*\*Correction :\*\*[ \t]*\S.*\n?', re.M)


def en_correction(t):
    return bool(CORRECTION.search(t.get('body') or ''))


def de_l_appli(t):
    return 'Épopée · Méthode et suivi' not in noms(t)


# --- Décisions : (numéro, changements), sans rien écrire ---
def apres_code(tickets, cites):
    """Seul un ticket décidé (« À faire ») démarre : citer une idée dans un commit ne la décide pas."""
    return [(t['number'], {'etape': '3'}) for t in tickets if t['number'] in cites and t['state'] == 'open' and etape(t) == '2']


def apres_recette(tickets, cites, v):
    """« En cours » devient « En recette » ; un ticket déjà en recette prend la nouvelle version, et sa correction est finie."""
    out = []
    for t in tickets:
        if t['number'] in cites and t['state'] == 'open' and etape(t) in ('2', '3', '4') and de_l_appli(t):
            out.append((t['number'], {'etape': '4', 'titre': v + ' · ' + re.sub(r'^\d+\.\d+(?:\.\d+)? · ', '', t['title']), 'corrige': en_correction(t)}))
    return out


def apres_prod(tickets, v, etat, resultat):
    """Une version part avec toutes celles d'avant : tous les tickets en recette jusqu'à elle.
    Un ticket en correction reste où il est : son code n'est pas fini. Après un retour arrière, ce qui n'est plus en ligne revient en recette."""
    def partie(t):  # « 2.2 » sans dernier chiffre : comparé à la version mineure
        x = version(t)
        return bool(x) and ver(x) <= (ver(v) if x.count('.') == 2 else ver(v)[:2])
    out = []
    for t in tickets:
        n, ouvert = t['number'], t['state'] == 'open'
        concerne = ouvert and etape(t) == '4' and partie(t) and not en_correction(t) and de_l_appli(t)
        if etat != 'completed':
            if concerne:
                out.append((n, {'plus': [EN_COURS], 'moins': [ECHOUEE]}))
        elif resultat != 'success':
            if concerne:
                out.append((n, {'plus': [ECHOUEE], 'moins': [EN_COURS]}))
            elif EN_COURS in noms(t):
                out.append((n, {'moins': [EN_COURS]}))
        elif concerne:
            out.append((n, {'etape': '5', 'moins': [EN_COURS, ECHOUEE]}))
        elif not ouvert and t.get('state_reason') != 'not_planned' and etape(t) == '5' and version(t) and not partie(t) and de_l_appli(t):
            out.append((n, {'etape': '4'}))
        elif {EN_COURS, ECHOUEE} & set(noms(t)):  # corrigé ou renuméroté pendant la mise en production
            out.append((n, {'moins': [EN_COURS, ECHOUEE]}))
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
        lot = api(f'repos/{SUIVI}/issues?state=all&per_page=100&page={page}')
        out += [t for t in lot if 'pull_request' not in t]
        if len(lot) < 100:
            return out
        page += 1


def deplacer(t, c):
    """Fermeture et titre d'abord, étiquettes ensuite : coupé au milieu, un ticket en ligne n'a pas l'air d'attendre."""
    base, ici = f"repos/{SUIVI}/issues/{t['number']}", noms(t)
    plus, moins = list(c.get('plus', [])), list(c.get('moins', []))
    if 'etape' in c:
        plus.append(ETAPE[c['etape']])
        moins += [x for x in ici if re.match(r'(1 bis|1 ter|[1-5]) · ', x) and x != ETAPE[c['etape']]]
    change = {}
    if c.get('titre') and c['titre'] != t['title']:
        change['title'] = c['titre']
    if c.get('corrige'):  # relu juste avant : un fil a pu écrire dans le ticket entre-temps
        change['body'] = CORRECTION.sub('', (api(base)['body'] or '').replace('\r', ''), count=1)
    if c.get('etape') == '5':
        change.update(state='closed', state_reason='completed')
    elif 'etape' in c and t['state'] != 'open':
        change['state'] = 'open'
    if change:
        api('-X', 'PATCH', base, entree=change)
    # une par une : envoyer la liste entière effacerait ce qu'un autre fil vient de poser
    plus = [x for x in plus if x not in ici]
    if plus:
        api('-X', 'POST', base + '/labels', entree={'labels': plus})
    for x in moins:
        if x in ici:
            api('-X', 'DELETE', base + '/labels/' + quote(x))


def appliquer(tickets, decisions):
    """Un ticket refusé n'arrête pas les autres ; il est signalé à la fin."""
    par_n, rates = {t['number']: t for t in tickets}, []
    for n, c in decisions:
        try:
            deplacer(par_n[n], c)
            print(f'#{n} : ' + (ETAPE[c['etape']] if 'etape' in c else (c.get('plus') or ['à jour'])[0]))
        except RuntimeError as e:
            rates.append(f'#{n} ({e})')
    if rates:
        raise RuntimeError(', '.join(rates))


def messages(apres, *sans):
    """Messages des commits de « apres », un par commit, sans ceux que contiennent les points de départ connus."""
    connus = [x for x in sans if x and not re.fullmatch('0*', x) and not subprocess.run(['git', 'cat-file', '-e', x + '^{commit}'], cwd=R, capture_output=True).returncode]
    r = subprocess.run(['git', 'log', '--no-merges', '--format=%B%x00', apres, *('^' + x for x in connus)], cwd=R, capture_output=True, text=True)
    if r.returncode or not connus:  # sans point de départ, tout l'historique serait relu et de vieux tickets bougeraient
        raise RuntimeError('point de départ des commits introuvable')
    return [m.strip() for m in r.stdout.split('\0') if m.strip()]


def main(a):
    if a[:1] == ['code'] and len(a) == 3:
        # ni main ni la recette : une branche qui se met à jour ramènerait les tickets des autres
        cites = tickets_cites(messages(a[2], a[1], 'origin/main', 'origin/recette'))
        decide = lambda t: apres_code(t, cites)
        if not cites:
            return print('Aucun ticket cité.')
    elif a[:1] == ['recette'] and len(a) == 4:
        cites = tickets_cites(messages(a[2], a[1]))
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
    if a[0] == 'recette' and not d:
        raise RuntimeError('aucun des tickets cités ne peut passer en recette')


if __name__ == '__main__':
    if os.environ.get('GITHUB_ACTIONS') and not os.environ.get('GH_TOKEN'):
        # clé pas encore posée : le dire sans mettre le passage au rouge (François reçoit un mail à chaque échec)
        print('::warning::Clé SUIVI_TOKEN absente : les tickets ne bougent pas tout seuls.')
        sys.exit(0)
    try:
        main(sys.argv[1:])
    except RuntimeError as e:
        sys.exit('Tickets non déplacés : ' + str(e))
