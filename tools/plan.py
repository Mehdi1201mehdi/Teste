#!/usr/bin/env python3
"""Dessins de l'interface, calculés à partir des données de l'application.

    pip install shapely && python3 tools/plan.py

- plan.svg       le plan des rues d'Amiens (IGN BD TOPO, Licence Ouverte), nord en haut.
                 Sert de masque : sa couleur vient du CSS.
- echo.svg       lignes d'écho autour de la ville, comme autour d'une côte sur une carte.
- index.html     le même plan, dans la projection de la maquette (js/sectorMap.js),
                 inséré entre les repères « plan gravé ».
- familles.svg   recolorié dans la palette (deux encres : ardoise et vert).
"""
import json
import math
import re
from pathlib import Path

from shapely.geometry import LineString, MultiLineString, Polygon
from shapely.ops import linemerge, unary_union

SITE = Path(__file__).resolve().parent.parent / "brigade-verte-v3"
OUT = SITE / "assets/dessins"
LONGITUDE = math.cos(math.radians(49.9))

# ─── Données ───
geo = json.loads((SITE / "data/secteurs.geojson").read_text())
sectors = []
for f in geo["features"]:
    g = f["geometry"]
    polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
    sectors.append([p[0] for p in polys])

streets = []
for name, lines in json.loads((SITE / "data/streets-geo.json").read_text())["s"].items():
    big = bool(re.match(r"(Avenue|Boulevard|Route|Chaussée|Rocade|Quai)", name))
    for flat in lines:
        x, y, pts = flat[0], flat[1], [(flat[0] / 1e5, flat[1] / 1e5)]
        for i in range(2, len(flat), 2):
            x, y = x + flat[i], y + flat[i + 1]
            pts.append((x / 1e5, y / 1e5))
        if len(pts) > 1:
            streets.append((big, pts))


def path(lines, dec):
    """Tracés relatifs, arrondis : le fichier le plus court possible."""
    k = 10**dec
    out = []
    px = py = 0
    n = lambda v: re.sub(r"^(-?)0\.", r"\1.", f"{v / k:g}")
    for pts in lines:
        q = [(round(x * k), round(y * k)) for x, y in pts]
        q = [p for i, p in enumerate(q) if not i or p != q[i - 1]]
        if len(q) < 2:
            continue
        s, (cx, cy) = f"m{n(q[0][0] - px)} {n(q[0][1] - py)}", q[0]
        for i, (x, y) in enumerate(q[1:]):
            dx, dy = n(x - cx), n(y - cy)
            s += ("l" if not i else "" if dx[0] == "-" else " ") + dx + ("" if dy[0] == "-" else " ") + dy
            cx, cy = x, y
        px, py = cx, cy
        out.append(s)
    return "M0 0" + "".join(out)


def drawn(project, tol, shortest):
    """Rues projetées, raccordées, simplifiées : (petites, grandes)."""
    res = []
    for want in (False, True):
        m = linemerge(MultiLineString([[project(*p) for p in pts] for big, pts in streets if big == want]))
        lines = [g.simplify(tol) for g in getattr(m, "geoms", [m]) if g.length >= shortest]
        res.append([list(g.coords) for g in lines])
    return res


# ─── Plan à plat, 1000 unités de large ───
xs = [p[0] * LONGITUDE for s in sectors for r in s for p in r]
ys = [p[1] for s in sectors for r in s for p in r]
K = 1000 / (max(xs) - min(xs))
flat = lambda lon, lat: ((lon * LONGITUDE - min(xs)) * K, (max(ys) - lat) * K)
H = round((max(ys) - min(ys)) * K)
small, big = drawn(flat, 1.1, 6)
(OUT / "plan.svg").write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="{H}" viewBox="0 0 1000 {H}" fill="none" stroke="#000" stroke-linejoin="round">'
    f'<path stroke-width="1.5" stroke-opacity=".62" d="{path(small, 0)}"/><path stroke-width="3.4" d="{path(big, 0)}"/></svg>\n'
)

# ─── Même projection que js/sectorMap.js ───
TURN, SQUASH, WIDTH = math.radians(24), 0.53, 320
COS, SIN = math.cos(TURN), math.sin(TURN)
plane = lambda lon, lat: (lon * LONGITUDE * COS + lat * SIN, (lon * LONGITUDE * SIN - lat * COS) * SQUASH)
pts = [plane(*p) for s in sectors for r in s for p in r]
x0, y0 = min(p[0] for p in pts), min(p[1] for p in pts)
k = WIDTH / (max(p[0] for p in pts) - x0)
iso = lambda lon, lat: ((plane(lon, lat)[0] - x0) * k, (plane(lon, lat)[1] - y0) * k)
mh = (max(p[1] for p in pts) - y0) * k
small, big = drawn(iso, 0.35, 2.2)
engraved = f'<path id="mqRues" d="{path(small, 1)}"/><path id="mqAvenues" d="{path(big, 1)}"/>'
page = SITE / "index.html"
html, n = re.subn(r"(<!-- plan gravé -->).*?(<!-- /plan gravé -->)", lambda m: m[1] + engraved + m[2], page.read_text(), flags=re.S)
if n:
    page.write_text(html)

# ─── Lignes d'écho : décalages du contour, de plus en plus espacés et pâles ───
city = unary_union([Polygon([iso(*p) for p in r]).buffer(0.6) for s in sectors for r in s])
PAD, GAPS = 130, [7, 16, 28, 43, 61, 82, 106]
unsquash = lambda q: [(x, y / SQUASH) for x, y in q]
ground = Polygon(unsquash(city.exterior.coords))
rings = ""
for i, d in enumerate(GAPS):
    ring = [(x + PAD, (y + 20) * SQUASH + PAD - 20 * SQUASH) for x, y in ground.buffer(d, quad_segs=6).exterior.simplify(0.6).coords]
    rings += f'<path stroke-opacity="{1 - i * 0.125:g}" d="{path([ring], 1)}"/>'
W2, H2 = 320 + 2 * PAD, round(mh + 2 * PAD)
(OUT / "echo.svg").write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" width="{W2}" height="{H2}" viewBox="0 0 {W2} {H2}" fill="none" stroke="#000" stroke-width="1" stroke-linejoin="round">{rings}</svg>\n'
)

# ─── Vignettes : ardoise et vert ───
INKS = {
    "#0c2a22": "#1b2528", "#f7bd16": "#2fae78", "#c4573d": "#7d8d90", "#b96f16": "#5f7074", "#2b8a61": "#12584a",
    "#6f9fc4": "#a9bab9", "#8f5510": "#46565a", "#7c2c1c": "#46565a", "#1f449c": "#12433c", "#5b8073": "#6f8083",
    "#a8432f": "#5f7074", "#d57355": "#98a7a8", "#c3cfbd": "#c6cfcb", "#93a694": "#98a7a8", "#c79a62": "#98a7a8",
    "#e9c99b": "#cfd7d3", "#b98a50": "#7d8d90", "#e0912c": "#7d8d90", "#f0ab4b": "#98a7a8", "#e2b19e": "#cfd7d3",
    "#a9cbe2": "#cfd7d3", "#eef0e0": "#eef1ee", "#6cc08c": "#2fae78", "#dcb683": "#b6c1be", "#54757a": "#5f7074",
}
fam = OUT / "familles.svg"
fam.write_text(re.sub(r"#[0-9a-f]{6}", lambda m: INKS.get(m[0], m[0]), fam.read_text()))

for f in ("plan.svg", "echo.svg", "familles.svg"):
    print(f, (OUT / f).stat().st_size)
print("gravure", len(engraved), "maquette", WIDTH, round(mh, 1), "écho", W2, H2, "plan", 1000, H)
