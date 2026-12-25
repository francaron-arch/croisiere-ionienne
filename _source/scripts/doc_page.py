"""Fabrique la page privée qui range toute la documentation du projet, à partir des fichiers du dépôt.

  python3 _source/scripts/doc_page.py <dossier hors dépôt>

Écrit <dossier>/index.html et copie les planches dans <dossier>/planches/. La publication est faite par le fil.
La page n'est qu'une vue : on corrige les fichiers, jamais la page.

Sommaire : chapitres · conversion du markdown · assemblage de la page.
"""
import datetime, html, os, re, shutil, sys
from zoneinfo import ZoneInfo

import schema_chaine, schema_dessin

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
REPO = 'https://github.com/francaron-arch/croisiere-ionienne/blob/main/'

# ---------- Chapitres : (rubrique, identifiant, titre, fichier) ----------
CHAPITRES = [
    ('Le projet', 'accueil', 'Par où commencer', 'docs/README.md'),
    ('Le projet', 'produit', 'Produit', 'docs/produit.md'),
    ('Le projet', 'design', 'Design', 'docs/design.md'),
    ('Le projet', 'fonctions', 'Règles des fonctions', 'SPECS.md'),
    ('Architecture', 'fonctionnelle', 'Fonctionnelle', 'docs/architecture-fonctionnelle.md'),
    ('Architecture', 'solution', 'Solution', 'docs/architecture-solution.md'),
    ('Architecture', 'technique', 'Technique', 'docs/architecture-technique.md'),
    ('Architecture', 'planches', 'Les planches', 'ARCHITECTURE.md'),
    ('Méthode', 'schema', 'Le schéma de la chaîne', None),  # dessiné : schema_chaine.py
    ('Méthode', 'kanban', 'Kanban', 'docs/kanban.md'),
    ('Méthode', 'chaine', 'Chaîne agentique', 'CHAINE-AGENTIQUE.md'),
]
# Les fiches des agents font un chapitre de plus, construit à partir du dossier.
AGENTS = '.claude/agents'
# Une ligne par chapitre, affichée sur sa carte du sommaire.
RESUMES = {
    'accueil': 'quoi lire, et qui tient quoi', 'produit': 'pour qui, pourquoi, dedans ou dehors',
    'design': 'écrans, couleurs, mots', 'fonctions': 'la règle exacte de chaque fonction',
    'fonctionnelle': 'qui fait quoi, avec quels droits', 'solution': 'les briques et leurs échanges',
    'technique': 'langages, hébergement, tests', 'planches': 'les huit schémas',
    'kanban': 'colonnes, boutons, qui fait quoi', 'schema': 'la chaîne en images', 'chaine': 'agents, étapes, verrous',
    'agents': 'la consigne de chaque agent',
}
PAR_FICHIER = {f: i for _, i, _, f in CHAPITRES if f}


# ---------- Conversion du markdown (le sous-ensemble utilisé par la doc ; pas de dépendance) ----------
def adresse(cible, base):
    """Lien vers un document de la page : son chapitre. Autre fichier du dépôt : GitHub."""
    if re.match(r'https?://', cible):
        return cible
    if cible.startswith('#'):
        return None  # ancre interne à un fichier : sans objet dans la page
    chemin = os.path.normpath(os.path.join(base, cible.split('#')[0]))
    if chemin.startswith(AGENTS):
        return '#agents'
    return '#' + PAR_FICHIER[chemin] if chemin in PAR_FICHIER else REPO + chemin


def ligne(texte, base):
    """Mise en forme à l'intérieur d'une ligne : code, images, liens, gras."""
    codes = []
    texte = re.sub(r'`([^`]+)`', lambda m: codes.append(html.escape(m[1])) or f'\0{len(codes) - 1}\0', texte)
    texte = html.escape(texte)

    def image(alt, src):
        nom = os.path.splitext(os.path.basename(src))[0]
        if '/archi/' not in '/' + src:  # la page n'embarque que les planches
            return alt
        return (f'<figure><img src="planches/{nom}.svg" alt="{alt}" loading="lazy">'
                '<figcaption>Toucher pour agrandir</figcaption></figure>')

    texte = re.sub(r'\[!\[([^\]]*)\]\(([^)]+)\)\]\([^)]+\)', lambda m: image(m[1], m[2]), texte)
    texte = re.sub(r'!\[([^\]]*)\]\(([^)]+)\)', lambda m: image(m[1], m[2]), texte)

    def lien(m):
        a = adresse(html.unescape(m[2]), base)
        return m[1] if a is None else f'<a href="{html.escape(a)}">{m[1]}</a>'

    texte = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', lien, texte)
    texte = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', texte)
    return re.sub(r'\0(\d+)\0', lambda m: f'<code>{codes[int(m[1])]}</code>', texte)


def markdown(source, base=''):
    """Titres, paragraphes, listes, tableaux, blocs de code."""
    source = re.sub(r'^---\n.*?\n---\n', '', source, flags=re.S)  # en-tête des fiches d'agent
    sortie, liste, para = [], None, []
    lignes = source.split('\n')
    i = 0

    def vide_para():
        if para:
            sortie.append('<p>' + ligne(' '.join(para), base) + '</p>')
            para.clear()

    def ferme_liste():
        nonlocal liste
        if liste:
            sortie.append(f'</{liste}>')
            liste = None

    while i < len(lignes):
        l = lignes[i]
        titre = re.match(r'(#{1,4}) +(.*)', l)
        puce = re.match(r'\s*(-|\*|\d+\.) +(.*)', l)
        if l.startswith('```'):
            vide_para(); ferme_liste()
            bloc = []
            i += 1
            while i < len(lignes) and not lignes[i].startswith('```'):
                bloc.append(lignes[i]); i += 1
            sortie.append('<pre>' + html.escape('\n'.join(bloc)) + '</pre>')
        elif l.startswith('|'):
            vide_para(); ferme_liste()
            rangs = []
            while i < len(lignes) and lignes[i].startswith('|'):
                # un | écrit « \| » reste dans sa case
                rangs.append([c.strip().replace('\\|', '|') for c in re.split(r'(?<!\\)\|', lignes[i].strip())[1:-1]])
                i += 1
            i -= 1
            t = ['<div class="large"><table>']
            for n, cases in enumerate(rangs):
                if all(re.fullmatch(r':?-+:?', c) for c in cases):
                    continue
                tag = 'th' if n == 0 else 'td'
                t.append('<tr>' + ''.join(f'<{tag}>{ligne(c, base)}</{tag}>' for c in cases) + '</tr>')
            sortie.append(''.join(t) + '</table></div>')
        elif titre:
            vide_para(); ferme_liste()
            n = len(titre[1])
            sortie.append(f'<h{n}>{ligne(titre[2], base)}</h{n}>')
        elif puce:
            vide_para()
            genre = 'ul' if puce[1] in '-*' else 'ol'
            if liste != genre:
                ferme_liste()
                liste = genre
                sortie.append(f'<{genre}>')
            sortie.append('<li>' + ligne(puce[2], base) + '</li>')
        elif not l.strip() or l.strip() == '---' or l.startswith('<!--'):
            vide_para(); ferme_liste()
        elif liste and l.startswith(' '):  # suite d'une puce sur la ligne d'après
            sortie[-1] = sortie[-1][:-5] + ' ' + ligne(l.strip(), base) + '</li>'
        else:
            ferme_liste()
            para.append(l.strip())
        i += 1
    vide_para(); ferme_liste()
    return '\n'.join(sortie)


# ---------- Assemblage ----------
# Allure : reprend les couleurs et la police de l'appli (marine, turquoise, Figtree).
STYLE = """
:root{--fond:#f4f7f9;--carte:#fff;--texte:#0c2333;--doux:#5d7486;--trait:#e3eaef;--accent:#0b7d91;--ombre:0 1px 2px #0c23330f,0 6px 20px #0c233312}
@media (prefers-color-scheme:dark){:root{--fond:#08131b;--carte:#10212d;--texte:#e7eff5;--doux:#93aabb;--trait:#1e3443;--accent:#4fd0e3;--ombre:none}}
*{box-sizing:border-box}
body{margin:0;background:var(--fond);color:var(--texte);font:16px/1.65 Figtree,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
a{color:var(--accent);text-decoration:none;font-weight:500}
header{background:linear-gradient(135deg,#0a3b58,#0f7f95 70%,#14a8bd);color:#fff;padding:30px 20px 34px;border-radius:0 0 26px 26px}
header b{display:block;font-size:1.75rem;font-weight:800;letter-spacing:-.02em;line-height:1.15}
header small{display:block;opacity:.75;margin-top:6px;font-size:.85rem}
/* En lecture, le bandeau se réduit à une barre qui reste en haut, avec le retour au sommaire. */
body:not(.sommaire) header{position:sticky;top:0;z-index:2;padding:10px 14px;border-radius:0;display:flex;align-items:center;justify-content:space-between;gap:10px}
body:not(.sommaire) header b{font-size:1rem}
body:not(.sommaire) header small{display:none}
.retour{flex:none;padding:7px 14px;border-radius:99px;background:#ffffff26;color:#fff;font-size:.9rem;font-weight:600}
body.sommaire .retour{display:none}
nav{display:none}
main{padding:8px 18px 30px;max-width:780px;margin:0 auto}
article{display:none;overflow-wrap:break-word}
article.vu{display:block;animation:entre .22s ease-out}
@keyframes entre{from{opacity:0;transform:translateY(8px)}}
@media (prefers-reduced-motion:reduce){article.vu{animation:none}}
.cartes{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.cartes a{display:flex;flex-direction:column;padding:14px;min-height:126px;background:var(--carte);border-radius:18px;box-shadow:var(--ombre);color:var(--texte);transition:transform .12s}
.cartes a:active{transform:scale(.97)}
.cartes i{display:grid;place-items:center;width:36px;height:36px;border-radius:11px;margin-bottom:auto;color:var(--teinte);background:color-mix(in srgb,var(--teinte) 14%,transparent)}
.cartes svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.cartes b{display:block;margin-top:12px;font-size:1rem;line-height:1.25}
.cartes span{display:block;font-size:.8rem;font-weight:400;line-height:1.35;color:var(--doux);margin-top:3px}
.cartes a.seule{grid-column:1/-1;min-height:0;flex-direction:row;align-items:center;gap:14px}
.cartes a.seule i{margin:0;flex:none}
.cartes a.seule b{margin:0}
#c-sommaire h2{font-size:.95rem;font-weight:700;color:var(--texte);margin:24px 2px 10px;letter-spacing:0}
h1{font-size:1.75rem;font-weight:800;line-height:1.2;letter-spacing:-.02em;margin:.9em 0 .6em}
h2{font-size:1.22rem;font-weight:700;letter-spacing:-.01em;margin:2em 0 .6em;line-height:1.3}
h3{font-size:1.04rem;margin:1.6em 0 .4em}
li{margin:.3em 0}
li::marker{color:var(--accent)}
code{font-size:.84em;background:color-mix(in srgb,var(--accent) 10%,transparent);border-radius:5px;padding:1px 5px}
pre{overflow-x:auto;background:var(--carte);box-shadow:var(--ombre);border-radius:14px;padding:14px;font-size:.84rem}
.large{overflow-x:auto;background:var(--carte);border-radius:16px;box-shadow:var(--ombre);margin:14px 0}
table{border-collapse:collapse;font-size:.88rem;line-height:1.45;width:100%}
th,td{padding:10px 12px;text-align:left;vertical-align:top;min-width:6.5em;border-top:1px solid var(--trait)}
th{border-top:0;font-size:.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--doux)}
figure{margin:16px 0;overflow:auto;background:#fff;border-radius:16px;box-shadow:var(--ombre)}
figure img{display:block;width:100%;cursor:zoom-in}
figure.grand img{width:1700px;max-width:none;cursor:zoom-out}
figcaption{color:#5d7486;font-size:.78rem;padding:6px 12px}
.suite{display:flex;justify-content:space-between;gap:12px;margin:2.6em 0 0}
.suite a{flex:0 1 48%;padding:12px 16px;background:var(--carte);border-radius:14px;box-shadow:var(--ombre);font-size:.9rem;line-height:1.3}
.suite a:last-child{margin-left:auto;text-align:right}
@media (min-width:860px){
  header,body:not(.sommaire) header{position:static;display:block;border-radius:0;padding:26px 32px}
  .retour{display:none}
  .page{display:grid;grid-template-columns:240px 1fr;align-items:start}
  nav{display:block;position:sticky;top:0;padding:20px 14px;max-height:100vh;overflow:auto}
  nav h2{font-size:.75rem;text-transform:uppercase;letter-spacing:.06em;color:var(--doux);margin:18px 0 4px 10px}
  nav a{display:block;padding:6px 10px;border-radius:10px;color:var(--texte)}
  nav a.vu{background:var(--carte);color:var(--accent);font-weight:700;box-shadow:var(--ombre)}
  .cartes{grid-template-columns:1fr 1fr 1fr}
}
"""

# Dessins des cartes du sommaire (traits simples, sans image extérieure).
ICONES = {
    'accueil': '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.500-2 5-5 2 2-5z"/>',
    'produit': '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.500 4-6 8-6s7 1.500 8 6"/>',
    'design': '<path d="M4 20l4-1L20 7l-3-3L5 16z"/><path d="m14 7 3 3"/>',
    'fonctions': '<path d="M9 6h11M9 12h11M9 18h11M4 6h.010M4 12h.010M4 18h.010"/>',
    'fonctionnelle': '<circle cx="9" cy="8" r="3.500"/><path d="M3 20c.500-4 3-5.500 6-5.500s5.500 1.500 6 5.500M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c2 .800 3 2.500 3.300 5.500"/>',
    'solution': '<rect x="3" y="3" width="7" height="7" rx="1.500"/><rect x="14" y="14" width="7" height="7" rx="1.500"/><path d="M10 6.500h7.500V14M14 17.500H6.500V10"/>',
    'technique': '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.500 5l-3 14"/>',
    'planches': '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',
    'kanban': '<rect x="3" y="4" width="5" height="16" rx="1.500"/><rect x="9.500" y="4" width="5" height="10" rx="1.500"/><rect x="16" y="4" width="5" height="13" rx="1.500"/>',
    'schema': '<circle cx="6" cy="5" r="2.500"/><circle cx="18" cy="12" r="2.500"/><circle cx="6" cy="19" r="2.500"/><path d="M8.500 5H12a6 6 0 0 1 6 4.500M15.500 12H6v4.500"/>',
    'chaine': '<path d="M10 14a4 4 0 0 0 6 .500l3-3a4 4 0 0 0-5.700-5.700l-1.500 1.500M14 10a4 4 0 0 0-6-.500l-3 3a4 4 0 0 0 5.700 5.700l1.500-1.500"/>',
    'agents': '<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 8V4M9 13h.010M15 13h.010M9.500 16h5"/>',
}
TEINTES = {'Le projet': '#0b8fa6', 'Architecture': '#5b5bd6', 'Méthode': '#e0662f'}

# Un seul chapitre affiché ; l'adresse (#design…) le choisit, pour pouvoir le retrouver ou le partager.
SCRIPT = """
function montre(){
  let id=location.hash.slice(1);
  if(!document.getElementById('c-'+id)) id='sommaire';
  document.body.classList.toggle('sommaire',id==='sommaire');
  document.querySelectorAll('article').forEach(a=>a.classList.toggle('vu',a.id==='c-'+id));
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('vu',a.hash==='#'+id));
  scrollTo(0,0);
}
addEventListener('hashchange',montre);
document.addEventListener('click',e=>{const f=e.target.closest('figure');if(f)f.classList.toggle('grand');});
montre();
"""


def fabrique(dossier):
    lire = lambda p: open(os.path.join(R, p), encoding='utf-8').read()
    schema, feuille = schema_dessin.chapitre(schema_chaine)
    chapitres = [(g, i, t, markdown(lire(f), os.path.dirname(f)) if f else schema) for g, i, t, f in CHAPITRES]
    fiches = ''.join(
        f'<h2>{html.escape(f[:-3])}</h2>' + markdown(lire(f'{AGENTS}/{f}'), AGENTS)
        for f in sorted(os.listdir(os.path.join(R, AGENTS))) if f.endswith('.md'))
    chapitres.append(('Méthode', 'agents', 'Les fiches des agents', '<h1>Les fiches des agents</h1>' + fiches))

    # Le sommaire (tout visible, en cartes) sur téléphone ; la même liste en colonne sur grand écran.
    nav, cartes, groupe = ['<a href="#sommaire">Sommaire</a>'], [], None
    seuls = lambda g: sum(c[0] == g for c in chapitres)
    dernier = lambda g: [c[1] for c in chapitres if c[0] == g][-1]
    for g, i, t, _ in chapitres:
        if g != groupe:
            if groupe:
                cartes.append('</div>')
            nav.append(f'<h2>{g}</h2>'); cartes.append(f'<h2>{g}</h2><div class="cartes" style="--teinte:{TEINTES[g]}">'); groupe = g
        nav.append(f'<a href="#{i}">{t}</a>')
        seule = ' class="seule"' if seuls(g) % 2 and i == dernier(g) else ''  # pas de trou dans la grille
        cartes.append(f'<a href="#{i}"{seule}><i><svg viewBox="0 0 24 24" aria-hidden="true">{ICONES[i]}</svg></i>'
                      f'<div><b>{t}</b><span>{RESUMES[i]}</span></div></a>')
    cartes.append('</div>')

    def suite(n):
        """Chapitre d'avant et d'après, au pied de chaque page."""
        avant = f'<a href="#{chapitres[n - 1][1]}">← {chapitres[n - 1][2]}</a>' if n else ''
        apres = f'<a href="#{chapitres[n + 1][1]}">{chapitres[n + 1][2]} →</a>' if n + 1 < len(chapitres) else ''
        return f'<div class="suite">{avant}{apres}</div>'

    articles = f'<article id="c-sommaire">{"".join(cartes)}</article>' + ''.join(
        f'<article id="c-{i}">{corps}{suite(n)}</article>' for n, (_, i, _, corps) in enumerate(chapitres))

    jour = datetime.datetime.now(ZoneInfo('Europe/Paris')).strftime('%d/%m/%Y')
    version = lire('_source/VERSION').strip()
    page = f"""<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Documentation croisière</title>
<meta name="claude:search" content="Toute la documentation du projet d'appli de croisière, rangée par chapitres : produit, design, architectures, kanban et chaîne d'agents. Un sommaire montre tous les chapitres d'un coup ; les schémas s'agrandissent au toucher.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&display=swap">
<style>{STYLE}{schema_dessin.STYLE}</style></head><body>
<header><b>Documentation croisière</b><small>Faite le {jour} à partir du dépôt (version {version})</small>
<br><a class="retour" href="#sommaire">← Sommaire</a></header>
<div class="page"><nav>{''.join(nav)}</nav><main>
{articles}
</main></div>
{feuille}
<script>{SCRIPT}</script></body></html>
"""
    os.makedirs(os.path.join(dossier, 'planches'), exist_ok=True)
    with open(os.path.join(dossier, 'index.html'), 'w', encoding='utf-8') as s:
        s.write(page)
    for f in os.listdir(os.path.join(R, 'docs/archi')):
        if f.endswith('.svg'):
            shutil.copy(os.path.join(R, 'docs/archi', f), os.path.join(dossier, 'planches', f))
    print(f'{dossier}/index.html : {len(chapitres)} chapitres, {len(page) // 1024} Ko')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    cible = os.path.abspath(sys.argv[1])
    if cible == R or cible.startswith(R + os.sep):
        sys.exit('Choisir un dossier hors du dépôt : la page est générée, elle ne se versionne pas.')
    fabrique(cible)
