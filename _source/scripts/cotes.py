#!/usr/bin/env python3
"""Côtes de la carte dessinée (celle qui marche sans réseau) : écrit _source/geo/europe.json.

Sommaire : réglages · finesse selon l'endroit · simplification · fabrication.
Usage : python3 _source/scripts/cotes.py chemin/vers/ne_10m_land.geojson
Source : Natural Earth, « land » au 1:10 000 000, domaine public (le fichier se télécharge à la main).

Le monde entier est dessiné, sans découpe : avec une découpe (l'ancienne s'arrêtait à 52° nord et 29° est),
les terres finissaient en ligne droite au milieu de la carte. La finesse suit une grande zone de navigation
choisie une fois pour toutes, jamais les voyages de quelqu'un (le dépôt est public).
"""
import json, math, os, sys

# (sud, nord, ouest, est, écart toléré en degrés) : la première zone qui contient le point l'emporte
ZONES = [(30, 52, -12, 37, 0.007),   # Méditerranée et Manche : environ 700 m
         (20, 66, -30, 45, 0.06)]    # reste de l'Europe et ses abords
AILLEURS = 0.2                        # reste du monde : la silhouette suffit
SUD = -60                            # plus bas (Antarctique) : jamais cadré

def tolerance(lon, lat):
    for s, n, w, e, t in ZONES:
        if s <= lat <= n and w <= lon <= e:
            return t
    return AILLEURS

def simplifier(pts, maxi=AILLEURS):
    """Douglas-Peucker sans récursion, l'écart rapporté à la finesse voulue à cet endroit : le trait passe
    du fin au grossier sans couture, puisque l'anneau n'est jamais coupé."""
    garde = [False] * len(pts)
    garde[0] = garde[-1] = True
    pile = [(0, len(pts) - 1)]
    while pile:
        a, b = pile.pop()
        (x1, y1), (x2, y2) = pts[a], pts[b]
        dx, dy = x2 - x1, y2 - y1
        d2 = dx * dx + dy * dy
        pire, i = 1.0, None
        for k in range(a + 1, b):
            x, y = pts[k]
            t = max(0, min(1, ((x - x1) * dx + (y - y1) * dy) / d2)) if d2 else 0
            e = math.hypot(x - x1 - t * dx, y - y1 - t * dy) / min(tolerance(x, y), maxi)
            if e > pire:
                pire, i = e, k
        if i is not None:
            garde[i] = True
            pile += [(a, i), (i, b)]
    return [p for p, g in zip(pts, garde) if g]

def fabriquer(geojson):
    anneaux = []
    for f in geojson['features']:
        g = f['geometry']
        for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
            r = poly[0]  # contour seul : les mers intérieures (Caspienne) ne sont pas creusées
            xs, ys = [p[0] for p in r], [p[1] for p in r]
            if max(ys) < SUD:
                continue
            # une île trop petite pour se voir n'alourdit pas la page ; au loin on garde tout de même celles
            # d'une vingtaine de kilomètres (Antilles…), et leur forme : jamais un écart de plus d'un huitième de l'île
            taille = max(max(xs) - min(xs), max(ys) - min(ys))
            if taille < min(min(tolerance(x, y) for x, y in r), 0.2):  # un îlot plus petit que le trait
                continue
            r = simplifier([(p[0], p[1]) for p in r], taille / 8)
            if len(r) >= 4:
                anneaux.append([[round(y, 3), round(x, 3)] for x, y in r])  # la page lit [latitude, longitude]
    return anneaux

if __name__ == '__main__':
    with open(sys.argv[1], encoding='utf-8') as f:
        cotes = fabriquer(json.load(f))
    cible = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'geo', 'europe.json')
    with open(cible, 'w', encoding='utf-8') as f:
        json.dump(cotes, f, separators=(',', ':'))
    print(len(cotes), 'terres,', sum(map(len, cotes)), 'points,', os.path.getsize(cible) // 1024, 'Ko')
