#!/usr/bin/env python3
"""Fabrique le fichier de carte d'une zone et les bibliothèques qui l'affichent, dans cartes/ (#242).
  python3 _source/scripts/carte_zone.py AAAAMMJJ        extrait les zones pas encore rangées (donnees/zones.js et demo/zones.js ; réseau requis)
  python3 _source/scripts/carte_zone.py --polices       reprend les polices des noms
AAAAMMJJ : la construction Protomaps (OpenStreetMap, ODbL) à lire sur build.protomaps.com. Le nom du
fichier porte cette date : un nouveau contenu = un nouveau nom, à reporter dans zones.js. Le fichier n'est
jamais refait à la construction de l'appli : il est rangé dans le dépôt tel quel.
Seules les couches dessinées sont gardées (pas les bâtiments), pour alléger le téléchargement.
Dépendance de fabrication seulement : pip install pmtiles."""
import gzip, json, math, os, re, sys, unicodedata, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
NIVEAU = 14
GARDEES = {'earth', 'water', 'landcover', 'landuse', 'roads', 'places', 'pois'}
POLICES = ('Noto Sans Regular', 'Noto Sans Medium')
# latin, latin étendu, grec, grec accentué, ponctuation
PLAGES = ('0-255', '256-511', '768-1023', '7936-8191', '8192-8447')


def varint(b, i):
    n = d = 0
    while True:
        o = b[i]; i += 1
        n |= (o & 127) << d; d += 7
        if o < 128:
            return n, i


GREC = {'αι': 'ai', 'ει': 'i', 'οι': 'i', 'ου': 'ou', 'υι': 'i', 'αυ': 'av', 'ευ': 'ev', 'μπ': 'b', 'ντ': 'nt', 'γκ': 'g',
        'γγ': 'ng', 'τσ': 'ts', 'τζ': 'tz', 'α': 'a', 'β': 'v', 'γ': 'g', 'δ': 'd', 'ε': 'e', 'ζ': 'z', 'η': 'i', 'θ': 'th',
        'ι': 'i', 'κ': 'k', 'λ': 'l', 'μ': 'm', 'ν': 'n', 'ξ': 'x', 'ο': 'o', 'π': 'p', 'ρ': 'r', 'σ': 's', 'ς': 's',
        'τ': 't', 'υ': 'y', 'φ': 'f', 'χ': 'ch', 'ψ': 'ps', 'ω': 'o'}


def latin(nom):
    """Écrit un nom grec en lettres latines, pour les lieux qu'OpenStreetMap ne donne qu'en grec."""
    brut = ''.join(c for c in unicodedata.normalize('NFD', nom.lower()) if not unicodedata.combining(c))
    brut = re.sub('|'.join(sorted(GREC, key=len, reverse=True)), lambda m: GREC[m[0]], brut)
    return re.sub(r'(^|[\s-])(\w)', lambda m: m[1] + m[2].upper(), brut)


def ecrit(n):
    o = bytearray()
    while n > 127:
        o.append(n & 127 | 128); n >>= 7
    o.append(n)
    return bytes(o)


def bloc(champ, corps):
    return ecrit(champ << 3 | 2) + ecrit(len(corps)) + corps


def champs(b):
    """(numéro du champ, octets bruts avec sa clé, contenu si c'est un bloc)."""
    i = 0
    while i < len(b):
        debut = i
        cle, i = varint(b, i)
        if cle & 7 == 2:
            n, i = varint(b, i)
            yield cle >> 3, b[debut:i + n], b[i:i + n]; i += n
        elif cle & 7 == 0:
            _, i = varint(b, i)
            yield cle >> 3, b[debut:i], None
        else:
            i += 8 if cle & 7 == 1 else 4
            yield cle >> 3, b[debut:i], None


def latiniser(couche):
    """Ajoute « name:latin » aux objets dont le seul nom est en grec."""
    morceaux = list(champs(couche))
    cles = [c.decode() for n, _, c in morceaux if n == 3]
    valeurs = []
    for n, _, c in morceaux:
        if n == 4:
            txt = [v.decode() for m, _, v in champs(c) if m == 1]
            valeurs.append(txt[0] if txt else None)
    sortie, ajouts = bytearray(), []
    for n, brut, c in morceaux:
        if n != 2:
            sortie += brut
            continue
        parts = list(champs(c))
        tags, i = [], 0
        for m, _, v in parts:
            if m == 2:
                while i < len(v):
                    t, i = varint(v, i); tags.append(t)
        props = {cles[k]: valeurs[v] for k, v in zip(tags[::2], tags[1::2])}
        nom = props.get('name')
        if not nom or not re.search('[\u0370-\u03ff\u1f00-\u1fff]', nom) or props.get('name:fr') or props.get('name:en'):
            sortie += brut
            continue
        tags += [len(cles), len(valeurs) + len(ajouts)]
        ajouts.append(latin(nom))
        corps = b''.join(r for m, r, _ in parts if m != 2) + bloc(2, b''.join(map(ecrit, tags)))
        sortie += bloc(2, corps)
    if ajouts:
        sortie += bloc(3, b'name:latin') + b''.join(bloc(4, bloc(1, a.encode())) for a in ajouts)
    return bytes(sortie)


def couches(tuile):
    """Ne garde d'une tuile que les couches GARDEES (champ 3 = couche, son champ 1 = son nom)."""
    sortie, i = bytearray(), 0
    while i < len(tuile):
        debut = i
        _, i = varint(tuile, i)
        n, i = varint(tuile, i)
        corps = tuile[i:i + n]; i += n
        j = 0
        while j < len(corps):
            cle, j = varint(corps, j)
            if cle & 7 == 2:
                m, j = varint(corps, j)
                if cle >> 3 == 1:
                    nom = corps[j:j + m].decode()
                    if nom in ('places', 'water', 'pois'):
                        sortie += bloc(3, latiniser(corps))
                    elif nom in GARDEES:
                        sortie += tuile[debut:i]
                    break
                j += m
            else:
                _, j = varint(corps, j)
    return bytes(sortie)


def zones():
    src = ''.join(open(os.path.join(R, f), encoding='utf-8').read()
                  for f in ('_source/donnees/zones.js', '_source/donnees/demo/zones.js'))
    return [(m[1], json.loads(m[2]), m[3]) for m in
            re.finditer(r'id:"(\w+)".*?bbox:(\[[^\]]*\]),fichier:"([^"]+)"', src)]


def case(lon, lat, z):
    n = 2 ** z
    return (int((lon + 180) / 360 * n),
            int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n))


def extraire(date):
    from pmtiles.reader import Reader
    from pmtiles.tile import Compression, TileType, zxy_to_tileid
    from pmtiles.writer import Writer
    source = f'https://build.protomaps.com/{date}.pmtiles'
    cache = {}

    def lire(debut, longueur):
        cle = (debut, longueur)
        if cle not in cache:
            q = urllib.request.Request(source, headers={'Range': f'bytes={debut}-{debut + longueur - 1}',
                                                        'User-Agent': 'carte-zone'})
            with urllib.request.urlopen(q, timeout=60) as rep:
                cache[cle] = rep.read()
        return cache[cle]

    lecteur = Reader(lire)
    for ident, (o, s, e, n), fichier in zones():
        chemin = os.path.join(R, fichier)
        # un fichier rangé ne se refait pas : son nom porte la date de la construction lue
        if os.path.exists(chemin):
            continue
        taches = []
        for z in range(NIVEAU + 1):
            (a, b), (c, d) = case(o, n, z), case(e, s, z)
            taches += [(z, x, y) for x in range(a, c + 1) for y in range(b, d + 1)]
        with ThreadPoolExecutor(16) as pool:
            tuiles = list(pool.map(lambda t: (t, lecteur.get(*t)), taches))
        with open(chemin, 'wb') as f:
            w = Writer(f)
            for t, brute in sorted(tuiles, key=lambda v: zxy_to_tileid(*v[0])):
                if brute:
                    utile = couches(gzip.decompress(brute) if brute[:2] == b'\x1f\x8b' else brute)
                    w.write_tile(zxy_to_tileid(*t), gzip.compress(utile, 9, mtime=0))
            w.finalize({'tile_type': TileType.MVT, 'tile_compression': Compression.GZIP,
                        'min_lon_e7': int(o * 1e7), 'min_lat_e7': int(s * 1e7),
                        'max_lon_e7': int(e * 1e7), 'max_lat_e7': int(n * 1e7), 'center_zoom': 10},
                       {'attribution': '© OpenStreetMap (ODbL), extrait Protomaps ' + date})
        print(ident, fichier, os.path.getsize(chemin), 'octets')


def polices():
    for police in POLICES:
        dossier = os.path.join(R, 'cartes/polices', police.replace(' ', '-'))
        os.makedirs(dossier, exist_ok=True)
        for plage in PLAGES:
            u = ('https://raw.githubusercontent.com/protomaps/basemaps-assets/main/fonts/'
                 f'{urllib.parse.quote(police)}/{plage}.pbf')
            with urllib.request.urlopen(u, timeout=60) as rep:
                open(os.path.join(dossier, plage + '.pbf'), 'wb').write(rep.read())


if __name__ == '__main__':
    if sys.argv[1:] == ['--polices']:
        polices()
    elif len(sys.argv) == 2 and re.fullmatch(r'\d{8}', sys.argv[1]):
        extraire(sys.argv[1])
    else:
        sys.exit(__doc__)
