"""Dessine les cinq secteurs d'Amiens en parcelles séparées par des canaux.

    pip install shapely && python3 tools/parcelles.py

Part des contours officiels (data/secteurs.geojson) :
1. chaque contour est épuré puis adouci ;
2. le Centre, trop petit pour être lu, est agrandi ; les autres s'écartent ;
3. un canal de largeur constante est creusé entre voisins.
C'est donc un schéma : les formes et les positions relatives sont vraies, pas les surfaces.

Écrit js/parcelles.js (tracés, place du nom, passage longitude/latitude → dessin)
et les silhouettes de css/tokens.css (repère du secteur dans toute l'application).
"""
import json
import math
import re
from pathlib import Path

from shapely import affinity
from shapely.geometry import Polygon, shape
from shapely.ops import polylabel, unary_union

SITE = Path(__file__).resolve().parent.parent / "brigade-verte-v3"
LARGE = 1000  # largeur de la ville avant écartement
K = math.cos(math.radians(49.9))  # un degré de longitude est plus court
CANAL = 26
GONFLE = 26
ZOOM = 1.42  # agrandissement du Centre
ECART = {"NORD": (40, -42), "OUEST": (-58, -26), "EST": (52, 26), "SUD": (-14, 58), "CENTRE": (0, 0)}

geo = json.loads((SITE / "data/secteurs.geojson").read_text(encoding="utf-8"))
brut = {f["properties"]["secteur"]: affinity.affine_transform(shape(f["geometry"]), [K, 0, 0, -1, 0, 0]).buffer(0) for f in geo["features"]}
x0, y0, x1, _ = unary_union(list(brut.values())).bounds
k = LARGE / (x1 - x0)
ville = {s: affinity.affine_transform(p, [k, 0, 0, k, -x0 * k, -y0 * k]) for s, p in brut.items()}
centre = ville["CENTRE"].centroid


def principal(p):
    return p if p.geom_type == "Polygon" else max(p.geoms, key=lambda q: q.area)


def epure(p):
    p = principal(p.buffer(-24).buffer(46).buffer(-22))
    return principal(p.simplify(15))


def adoucit(p, tours=3):
    """Coins coupés de Chaikin : une courbe souple, sans facette."""
    pts = list(p.exterior.coords)[:-1]
    for _ in range(tours):
        pts = [q for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]) for q in ((0.8 * ax + 0.2 * bx, 0.8 * ay + 0.2 * by), (0.2 * ax + 0.8 * bx, 0.2 * ay + 0.8 * by))]
    return Polygon(pts).buffer(0)


forme = {}
for s, p in ville.items():
    z = ZOOM if s == "CENTRE" else 1
    dx, dy = ECART[s]
    q = affinity.translate(affinity.scale(epure(p), z, z, origin=(centre.x, centre.y)), dx, dy)
    forme[s] = (q, z, dx, dy)

ordre = ["CENTRE", "OUEST", "NORD", "EST", "SUD"]
fini = {}
for s in ordre:
    q = forme[s][0]
    if s != "CENTRE":
        q = q.buffer(GONFLE)  # les parcelles viennent border les canaux
    for autre in fini.values():  # le canal : on creuse dans celui qui vient après
        q = q.difference(autre.buffer(CANAL))
    q = principal(q.buffer(-16).buffer(32).buffer(-16)).simplify(4)
    fini[s] = adoucit(principal(q)).simplify(0.8)

bx0, by0, bx1, by1 = unary_union(list(fini.values())).bounds
marge = 6
ox, oy = marge - bx0, marge - by0
out = {}
for s, p in fini.items():
    p = affinity.translate(p, ox, oy)
    _, z, dx, dy = forme[s]
    nom = polylabel(p, 1)
    # X = a·lon + b ; Y = c·lat + d
    a, b = K * k * z, (-x0 * k - centre.x) * z + centre.x + dx + ox
    c, d = -k * z, (-y0 * k - centre.y) * z + centre.y + dy + oy
    pts = [[round(x), round(y)] for x, y in list(p.exterior.coords)[:-1]]
    out[s] = {"pts": pts, "x": round(nom.x), "y": round(nom.y), "r": round(p.exterior.distance(nom)), "geo": [round(v, 3) for v in (a, b, c, d)]}

w, h = round(bx1 - bx0 + 2 * marge), round(by1 - by0 + 2 * marge)
(SITE / "js/parcelles.js").write_text(
    "// Fichier produit par tools/parcelles.py : ne pas modifier à la main.\n"
    "// Contours officiels des secteurs, adoucis et séparés par des canaux.\n"
    f"export const TAILLE = [{w}, {h}];\n"
    "export const PARCELLES = " + json.dumps(out, separators=(",", ":")) + ";\n",
    encoding="utf-8",
)

# Silhouettes : petites, donc plus simples encore
lignes = []
for s, o in out.items():
    p = Polygon(o["pts"]).simplify(9)
    X0, Y0, X1, Y1 = p.bounds
    t = max(X1 - X0, Y1 - Y0)
    e = 60 / t
    mx, my = (64 - (X1 - X0) * e) / 2, (64 - (Y1 - Y0) * e) / 2
    trace = "M" + "L".join(f"{(x - X0) * e + mx:.0f} {(y - Y0) * e + my:.0f}" for x, y in list(p.exterior.coords)[:-1]) + "z"
    lignes.append(f"""  --forme-{s.lower()}: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cpath d='{trace}' stroke='%23000' stroke-width='3' stroke-linejoin='round'/%3E%3C/svg%3E");""")
tokens = SITE / "css/tokens.css"
texte, n = re.subn(r"(/\* silhouettes \*/\n).*?(  /\* fin silhouettes \*/)", lambda m: m[1] + "\n".join(lignes) + "\n" + m[2], tokens.read_text(encoding="utf-8"), flags=re.S)
assert n == 1, "repères « silhouettes » absents de tokens.css"
tokens.write_text(texte, encoding="utf-8")

for i, s in enumerate(ordre):
    print(s, len(out[s]["pts"]), "points, rayon", out[s]["r"], "; canaux :", {t: round(fini[s].distance(fini[t])) for t in ordre[i + 1:]})
print("dessin", w, "×", h)
