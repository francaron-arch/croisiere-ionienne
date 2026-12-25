"""Fabrique la page privée qui range toute la documentation du projet, à partir des fichiers du dépôt.

  python3 _source/scripts/doc_page.py <dossier hors dépôt>

Écrit <dossier>/index.html et copie les planches dans <dossier>/planches/. La publication est faite par le fil.
La page n'est qu'une vue : on corrige les fichiers, jamais la page.

Sommaire : chapitres · conversion du markdown · assemblage de la page.
"""
import datetime, html, os, re, shutil, sys
from zoneinfo import ZoneInfo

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
    ('Méthode', 'kanban', 'Kanban', 'docs/kanban.md'),
    ('Méthode', 'chaine', 'Chaîne agentique', 'CHAINE-AGENTIQUE.md'),
]
# Les fiches des agents font un chapitre de plus, construit à partir du dossier.
AGENTS = '.claude/agents'
PAR_FICHIER = {f: i for _, i, _, f in CHAPITRES}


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
STYLE = """
:root{--fond:#f6f3ec;--carte:#fff;--texte:#1d2a33;--doux:#5b6b76;--trait:#ddd5c6;--accent:#0f6e86}
@media (prefers-color-scheme:dark){:root{--fond:#10181e;--carte:#18232b;--texte:#e6edf1;--doux:#9db0bc;--trait:#2c3b45;--accent:#6cc4da}}
*{box-sizing:border-box}
body{margin:0;background:var(--fond);color:var(--texte);font:16px/1.55 system-ui,sans-serif}
a{color:var(--accent)}
header{position:sticky;top:0;z-index:2;background:var(--carte);border-bottom:1px solid var(--trait);padding:10px 14px}
header b{display:block}
header small{color:var(--doux)}
select{width:100%;margin-top:8px;padding:10px;font:inherit;border-radius:8px;border:1px solid var(--trait);background:var(--fond);color:var(--texte)}
nav{display:none}
main{padding:14px;max-width:860px;margin:0 auto}
article{display:none;overflow-wrap:break-word}
article.vu{display:block}
h1{font-size:1.45rem;line-height:1.25}
h2{font-size:1.2rem;margin-top:1.8em;border-bottom:1px solid var(--trait);padding-bottom:4px}
h3{font-size:1.05rem}
code{font-size:.86em;background:var(--carte);border:1px solid var(--trait);border-radius:4px;padding:0 4px}
pre{overflow-x:auto;background:var(--carte);border:1px solid var(--trait);border-radius:8px;padding:10px;font-size:.85rem}
.large{overflow-x:auto}
table{border-collapse:collapse;font-size:.9rem;background:var(--carte);min-width:100%}
th,td{border:1px solid var(--trait);padding:6px 8px;text-align:left;vertical-align:top;min-width:6.5em}
figure{margin:12px 0;overflow:auto;background:#fff;border:1px solid var(--trait);border-radius:8px}
figure img{display:block;width:100%;cursor:zoom-in}
figure.grand img{width:1700px;max-width:none;cursor:zoom-out}
figcaption{color:#5b6b76;font-size:.8rem;padding:4px 8px}
@media (min-width:860px){
  .page{display:grid;grid-template-columns:230px 1fr;align-items:start}
  select{display:none}
  nav{display:block;position:sticky;top:60px;padding:14px;max-height:calc(100vh - 60px);overflow:auto}
  nav h2{font-size:.75rem;text-transform:uppercase;color:var(--doux);border:0;margin:14px 0 4px}
  nav a{display:block;padding:5px 8px;border-radius:6px;text-decoration:none;color:var(--texte)}
  nav a.vu{background:var(--carte);color:var(--accent);font-weight:600}
}
"""

# Un seul chapitre affiché ; l'adresse (#design…) le choisit, pour pouvoir le retrouver ou le partager.
SCRIPT = """
const sel=document.querySelector('select');
function montre(){
  let id=location.hash.slice(1);
  if(!document.getElementById('c-'+id)) id='accueil';
  document.querySelectorAll('article').forEach(a=>a.classList.toggle('vu',a.id==='c-'+id));
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('vu',a.hash==='#'+id));
  sel.value=id; scrollTo(0,0);
}
sel.addEventListener('change',()=>{location.hash=sel.value;});
addEventListener('hashchange',montre);
document.addEventListener('click',e=>{const f=e.target.closest('figure');if(f)f.classList.toggle('grand');});
montre();
"""


def fabrique(dossier):
    lire = lambda p: open(os.path.join(R, p), encoding='utf-8').read()
    chapitres = [(g, i, t, markdown(lire(f), os.path.dirname(f))) for g, i, t, f in CHAPITRES]
    fiches = ''.join(
        f'<h2>{html.escape(f[:-3])}</h2>' + markdown(lire(f'{AGENTS}/{f}'), AGENTS)
        for f in sorted(os.listdir(os.path.join(R, AGENTS))) if f.endswith('.md'))
    chapitres.append(('Méthode', 'agents', 'Les fiches des agents', '<h1>Les fiches des agents</h1>' + fiches))

    nav, options, groupe = [], [], None
    for g, i, t, _ in chapitres:
        if g != groupe:
            if groupe:
                options.append('</optgroup>')
            nav.append(f'<h2>{g}</h2>'); options.append(f'<optgroup label="{g}">'); groupe = g
        nav.append(f'<a href="#{i}">{t}</a>'); options.append(f'<option value="{i}">{t}</option>')
    options.append('</optgroup>')

    jour = datetime.datetime.now(ZoneInfo('Europe/Paris')).strftime('%d/%m/%Y')
    version = lire('_source/VERSION').strip()
    page = f"""<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Documentation croisière</title>
<meta name="claude:search" content="Toute la documentation du projet d'appli de croisière, rangée par chapitres : produit, design, architectures, kanban et chaîne d'agents. On choisit un chapitre dans le menu ; les schémas s'agrandissent au toucher.">
<style>{STYLE}</style></head><body>
<header><b>Documentation croisière</b><small>Faite le {jour} à partir du dépôt (version {version})</small>
<select aria-label="Chapitre">{''.join(options)}</select></header>
<div class="page"><nav>{''.join(nav)}</nav><main>
{''.join(f'<article id="c-{i}">{corps}</article>' for _, i, _, corps in chapitres)}
</main></div>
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
