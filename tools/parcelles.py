"""Dessine la carte des cinq secteurs d'Amiens et son plan des rues.

    pip install shapely && python3 tools/parcelles.py

Contours officiels (data/secteurs.geojson) et rues (data/streets-geo.json, IGN
BD TOPO, Licence Ouverte 2.0), dans la même projection, nord en haut. Les
surfaces sont vraies ; seul un joint de largeur constante sépare les voisins.

Écrit js/parcelles.js (tracés, place du nom, passage longitude/latitude → dessin),
assets/dessins/plan.svg (les rues, en blanc) et les silhouettes de css/tokens.css.
"""
import json
import math
import re
from pathlib import Path

from shapely import affinity
from shapely.geometry import MultiLineString, Polygon, shape
from shapely.ops import linemerge, polylabel, unary_union

SITE = Path(__file__).resolve().parent.parent / "brigade-verte-v3"
LARGE = 1000  # largeur du dessin
K = math.cos(math.radians(49.9))  # un degré de longitude est plus court
JOINT = 7  # demi-largeur du vide entre deux secteurs
ROND = 9  # arrondi des angles

lire = lambda p: json.loads((SITE / p).read_text(encoding="utf-8"))
brut = {f["properties"]["secteur"]: affinity.affine_transform(shape(f["geometry"]), [K, 0, 0, -1, 0, 0]).buffer(0) for f in lire("data/secteurs.geojson")["features"]}
x0, y0, x1, y1 = unary_union(list(brut.values())).bounds
k = LARGE / (x1 - x0)
haut = round((y1 - y0) * k)
principal = lambda p: p if p.geom_type == "Polygon" else max(p.geoms, key=lambda q: q.area)

out = {}
for s in ["CENTRE", "OUEST", "NORD", "EST", "SUD"]:
    p = affinity.affine_transform(brut[s], [k, 0, 0, k, -x0 * k, -y0 * k]).simplify(2)
    p = principal(p.buffer(-JOINT - ROND).buffer(ROND)).simplify(0.8)
    nom = polylabel(p, 1)
    pts = [[round(x), round(y)] for x, y in list(p.exterior.coords)[:-1]]
    # X = a·lon + b ; Y = c·lat + d
    out[s] = {"pts": pts, "x": round(nom.x), "y": round(nom.y), "r": round(p.exterior.distance(nom)), "geo": [round(v, 3) for v in (K * k, -x0 * k, -k, -y0 * k)]}

(SITE / "js/parcelles.js").write_text(
    "// Fichier produit par tools/parcelles.py : ne pas modifier à la main.\n"
    "// Contours officiels des secteurs d'Amiens, séparés par un joint.\n"
    f"export const TAILLE = [{LARGE}, {haut}];\n"
    "export const PARCELLES = " + json.dumps(out, separators=(",", ":")) + ";\n",
    encoding="utf-8",
)

# ─── Le plan des rues ───
rues = {False: [], True: []}
for nom, lignes in lire("data/streets-geo.json")["s"].items():
    grande = bool(re.match(r"(Avenue|Boulevard|Route|Chaussée|Rocade|Quai)", nom))
    for plat in lignes:
        x, y = plat[0], plat[1]
        pts = [(x, y)]
        for i in range(2, len(plat), 2):
            x, y = x + plat[i], y + plat[i + 1]
            pts.append((x, y))
        if len(pts) > 1:
            rues[grande].append([((lon / 1e5 * K - x0) * k, (-lat / 1e5 - y0) * k) for lon, lat in pts])
ville = unary_union([Polygon(o["pts"]) for o in out.values()])


def trace(lignes):
    """Tracés relatifs et arrondis : le fichier le plus court possible."""
    s, px, py = "M0 0", 0, 0
    m = linemerge(MultiLineString(lignes)).intersection(ville)
    for g in getattr(m, "geoms", [m]):
        if g.geom_type != "LineString" or g.length < 6:
            continue
        q = [(round(x), round(y)) for x, y in g.simplify(1.1).coords]
        q = [p for i, p in enumerate(q) if not i or p != q[i - 1]]
        if len(q) < 2:
            continue
        s += f"m{q[0][0] - px} {q[0][1] - py}"
        for i, ((ax, ay), (bx, by)) in enumerate(zip(q, q[1:])):
            dx, dy = bx - ax, by - ay
            s += ("l" if not i else "" if dx < 0 else " ") + str(dx) + ("" if dy < 0 else " ") + str(dy)
        px, py = q[-1]
    return s


(SITE / "assets/dessins/plan.svg").write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" width="{LARGE}" height="{haut}" viewBox="0 0 {LARGE} {haut}" fill="none" stroke="#fff" stroke-linejoin="round" stroke-linecap="round">'
    f'<path stroke-width="1.6" d="{trace(rues[False])}"/><path stroke-width="4.4" d="{trace(rues[True])}"/></svg>\n'
)

# ─── Silhouettes : petites, donc plus simples ───
lignes = []
for s, o in out.items():
    p = Polygon(o["pts"])
    p = principal(p.buffer(-12).buffer(26).buffer(-14)).simplify(5)
    X0, Y0, X1, Y1 = p.bounds
    e = 60 / max(X1 - X0, Y1 - Y0)
    mx, my = (64 - (X1 - X0) * e) / 2, (64 - (Y1 - Y0) * e) / 2
    d = "M" + "L".join(f"{(x - X0) * e + mx:.0f} {(y - Y0) * e + my:.0f}" for x, y in list(p.exterior.coords)[:-1]) + "z"
    lignes.append(f"""  --forme-{s.lower()}: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cpath d='{d}' stroke='%23000' stroke-width='3' stroke-linejoin='round'/%3E%3C/svg%3E");""")
tokens = SITE / "css/tokens.css"
texte, n = re.subn(r"(/\* silhouettes \*/\n).*?(  /\* fin silhouettes \*/)", lambda m: m[1] + "\n".join(lignes) + "\n" + m[2], tokens.read_text(encoding="utf-8"), flags=re.S)
assert n == 1, "repères « silhouettes » absents de tokens.css"
tokens.write_text(texte, encoding="utf-8")
for s, o in out.items():
    print(s, len(o["pts"]), "points, rayon", o["r"])
print("dessin", LARGE, "×", haut)
