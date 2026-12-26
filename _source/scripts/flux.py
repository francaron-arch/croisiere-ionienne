#!/usr/bin/env python3
"""Déplace les tickets du suivi d'après ce qui se passe vraiment sur GitHub, sans qu'un fil ait à y penser (#180).
  flux.py code <avant> <après>              lancé par le garde-fou à chaque envoi : un ticket « À faire » passe « En cours »
  flux.py fini <avant> <après>              lancé par recette.py : codé et relu, le ticket attend la prochaine recette groupée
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
FINI = 'Codé · attend la recette'  # lue par le robot du suivi : le ticket ne prend plus de place de chantier
VERSION = r'\d+\.\d+\.\d+'


# --- Lecture ---
def tickets_cites(messages):
    """Numéros en tête d'une parenthèse : « (#58, #97) », « (ticket #58) », « (#58 : lot 1) »,
    « (closes #58) », « (tickets #60 à #63) ». Un lot cité emmène tout le ticket : ne citer que le dernier.
    « pull request #7 » ou « (suite de #58) » ne comptent pas, ni un commit qui en annule un autre."""
    return tri(messages)[0]


def tri(messages):
    """(cités, retirés), du message le plus récent au plus ancien. « Retrait #12 » en début de ligne annule les citations d'avant (#306) : sans
    lui, un ticket sorti du groupe passerait « En recette ». Cité de nouveau plus tard, il revient."""
    out, partis = set(), set()
    for m in ([messages] if isinstance(messages, str) else messages):
        partis |= {int(n) for l in re.findall(r'(?m)^Retrait (#\d+(?:(?:, ?| et )#\d+)*)', m) for n in re.findall(r'\d+', l)} - out
        if m.startswith('Revert ') and not m.startswith('Revert "Revert '):  # annuler une annulation remet le ticket
            continue
        cites = set()
        for groupe in re.findall(r'(?i)\((?:(?:tickets?|closes|fixes|ferme) )?(#\d+(?:(?:\s*[,&/+]\s*|\s+(?:et|à)\s+)#\d+)*)(?=[\s):,;])', m):
            cites |= {int(n) for n in re.findall(r'#(\d+)', groupe)}
            for a, b in re.findall(r'#(\d+)\s+à\s+#(\d+)', groupe):
                cites |= set(range(int(a), min(int(b), int(a) + 30)))
        out |= cites - partis
    return out, partis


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


def sans_correction(corps):
    """Le texte sans sa ligne « **Correction :** … ». Un retour cité (bloc de code, détail replié) n'est pas une ligne du ticket."""
    out, repli, code = [], 0, False
    for l in (corps or '').replace('\r', '').split('\n'):
        if l.startswith('```'):
            code = not code
        repli += l.count('<details') - l.count('</details>')
        if code or repli > 0 or not re.match(r'\*\*Correction ?:\*\*\s*\S', l):
            out.append(l)
    return '\n'.join(out)


def en_correction(t):
    return sans_correction(t.get('body')) != (t.get('body') or '').replace('\r', '')


def retour_ouvert(t):
    """Ligne « **Retour ouvert :** » : François a fait un retour sur ce ticket en recette et la correction n'est pas publiée.
    Posée par kanban/ticket.py ; le fil qui corrige la retire juste avant de publier. Une citation (code, détail replié) ne compte pas."""
    repli, code = 0, False
    for l in (t.get('body') or '').replace('\r', '').split('\n'):
        if l.startswith('```'):
            code = not code
        repli += l.count('<details') - l.count('</details>')
        if not code and repli <= 0 and re.match(r'\*\*Retour ouvert ?:\*\*\s*\S', l):
            return True
    return False


def de_l_appli(t):
    return 'Épopée · Méthode et suivi' not in noms(t)


# --- Décisions : (numéro, changements), sans rien écrire ---
def apres_code(tickets, cites):
    """Seul un ticket décidé (« À faire ») démarre : citer une idée dans un commit ne la décide pas."""
    return [(t['number'], {'etape': '3'}) for t in tickets if t['number'] in cites and t['state'] == 'open' and etape(t) == '2']


def courante():
    """La version du dépôt (_source/VERSION), pour savoir ce qu'est une version majeure à venir."""
    import os
    return open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'VERSION'), encoding='utf-8').read().strip()


def apres_fini(tickets, cites, v=None):
    """Codé et relu : la place de chantier est rendue. La correction d'un ticket déjà en recette ou en production en prend une aussi."""
    return [(t['number'], {'plus': [FINI]}) for t in tickets if t['number'] in cites and (t['state'] == 'open' and etape(t) == '3' or en_correction(t) and t.get('state_reason') != 'not_planned')
            and de_l_appli(t) and FINI not in noms(t) and not plus_tard(t, v or courante())]


def plus_tard(t, v):
    """Ticket d'une version majeure à venir (« 3.0.0 · … » quand on publie une 2.x) : son code n'est pas dans
    l'appli publiée (_source/v3/, #32). Il garde son étape et son titre, ne part pas en production avec la 2.x, et
    ne reçoit pas « Codé » tant que sa version n'arrive pas : son chantier garde sa place. Reconnu à son titre :
    tout ticket de la 3.0 doit donc commencer par « 3.0.0 · » avant d'être cité dans un commit."""
    return bool(version(t)) and ver(version(t))[0] > ver(v)[0]


def apres_recette(tickets, cites, v):
    """« En cours » devient « En recette » ; un ticket déjà en recette prend la nouvelle version, et sa correction est finie.
    Un ticket déjà en production qu'on corrige rouvre : François essaie la correction comme le reste.
    Un retour encore ouvert (une autre publication cite le ticket avant sa correction) : il reste « En cours », avec la version."""
    out = []
    for t in tickets:
        suivi = etape(t) in ('2', '3', '4') if t['state'] == 'open' else t.get('state_reason') != 'not_planned' and en_correction(t)
        if t['number'] in cites and suivi and de_l_appli(t) and not plus_tard(t, v):
            attend = retour_ouvert(t)
            out.append((t['number'], {'etape': '3' if attend else '4', 'titre': v + ' · ' + re.sub(r'^\d+\.\d+(?:\.\d+)? · ', '', t['title']),
                                      'corrige': en_correction(t) and not attend, **({'moins': [FINI]} if FINI in noms(t) else {})}))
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
        change['body'] = sans_correction(api(base)['body'])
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
    """Messages des commits de « apres », un par commit, sans ceux que contiennent les points de départ connus, ni ceux annulés depuis par « git revert »."""
    connus = [x for x in sans if x and not re.fullmatch('0*', x) and not subprocess.run(['git', 'cat-file', '-e', x + '^{commit}'], cwd=R, capture_output=True).returncode]
    r = subprocess.run(['git', 'log', '--no-merges', '--format=%H%n%B%x00', apres, *('^' + x for x in connus)], cwd=R, capture_output=True, text=True)
    if r.returncode or not connus:  # sans point de départ, tout l'historique serait relu et de vieux tickets bougeraient
        raise RuntimeError('point de départ des commits introuvable')
    lot, annules = [m.strip().split('\n', 1) for m in r.stdout.split('\0') if m.strip()], set()
    for sha, *texte in lot:  # du plus récent au plus ancien : l'annulation d'une annulation remet le commit
        if sha not in annules:
            annules |= set(re.findall(r'This reverts commit ([0-9a-f]{40})', ''.join(texte)))
    return [''.join(texte) for sha, *texte in lot if sha not in annules]


def main(a):
    if a[:1] == ['code'] and len(a) == 3:
        # ni main ni la recette : une branche qui se met à jour ramènerait les tickets des autres
        cites = tickets_cites(messages(a[2], a[1], 'origin/main', 'origin/recette'))
        decide = lambda t: apres_code(t, cites)
        if not cites:
            return print('Aucun ticket cité.')
    elif a[:1] == ['fini'] and len(a) == 3:
        cites = tickets_cites(messages(a[2], a[1]))
        decide = lambda t: apres_fini(t, cites)
    elif a[:1] == ['recette'] and len(a) == 4:
        cites, partis = tri(messages(a[2], a[1]))
        # un ticket retiré du groupe reste « En cours », et reprend sa place de chantier
        decide = lambda t: apres_recette(t, cites, a[3]) + [(x['number'], {'moins': [FINI]}) for x in t if x['number'] in partis and FINI in noms(x)]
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
    if a[0] == 'recette' and not d and not any(t['number'] in cites and plus_tard(t, a[3]) for t in tickets):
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
