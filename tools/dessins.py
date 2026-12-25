"""Dessins de Brigade Verte : Amiens en encres plates.

Produit les SVG de brigade-verte-v3/assets/dessins/. Relancer après une retouche :
    python3 tools/dessins.py
"""
from pathlib import Path
import random

OUT = Path(__file__).resolve().parent.parent / "brigade-verte-v3/assets/dessins"

PIERRE, PIERRE_OMBRE, PIERRE_TRAIT = "#eef0e0", "#c3cfbd", "#93a694"
BRIQUES = [("#c4573d", "#9d3f2a"), ("#b34a34", "#8c3524"), ("#d57355", "#ad5338"), ("#a8432f", "#83301f")]
ARDOISE, ARDOISE_OMBRE = "#54757a", "#3b585e"
JAUNE, ENCRE, BLANC = "#f7bd16", "#0c2a22", "#fbfdf9"
ARBRE, ARBRE_OMBRE = "#2b8a61", "#1d6d4b"
BLEU, EAU = "#1f449c", "#7cbab1"


def r(x, y, w, h, fill, rx=0):
    return f'<rect x="{x:g}" y="{y:g}" width="{w:g}" height="{h:g}" fill="{fill}"' + (f' rx="{rx:g}"' if rx else "") + "/>"


def p(d, fill, extra=""):
    return f'<path d="{d}" fill="{fill}"{extra}/>'


def line(d, color, w=1, extra=""):
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{w:g}"{extra}/>'


def save(name, w, h, body):
    (OUT / name).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{"".join(body)}</svg>\n')


# ───────────────────────── L'horizon ─────────────────────────
def cathedrale(x, b):
    """Notre-Dame d'Amiens vue du sud : deux tours inégales, longue nef, flèche."""
    s = []
    # tour nord, derrière, plus haute
    s += [r(x + 9, b - 55, 13, 55, PIERRE_OMBRE), p(f"M{x+9} {b-55}l2-4 2 4 2.2-4 2.2 4 2.4-4 2.2 4z", PIERRE_OMBRE)]
    # chœur et abside, à droite
    s += [p(f"M{x+86} {b}V{b-24}q14 1 15 12V{b}z", PIERRE_OMBRE)]
    s += [p(f"M{x+20} {b-26}L{x+24} {b-41}H{x+90}l8 15z", ARDOISE), p(f"M{x+20} {b-26}L{x+22} {b-33.5}H{x+94}l4 7.5z", ARDOISE_OMBRE)]
    s += [r(x + 16, b - 27, 78, 27, PIERRE)]
    # contreforts et baies
    for i in range(8):
        cx = x + 21 + i * 9.2
        if 3 <= i <= 4:
            continue
        s += [p(f"M{cx+2.2} {b-6}v-12.5q2.1-4 4.2 0v12.5z", ENCRE, ' opacity=".55"'), r(cx - 1, b - 24, 1.7, 24, PIERRE_OMBRE), p(f"M{cx-1} {b-24}l.85-4.5.85 4.5z", PIERRE)]
    # arcs-boutants de l'abside
    s += [line(f"M{x+94} {b-21}q8 1 9 9v12M{x+94} {b-14}q4 .6 4.6 5v9", PIERRE, 1.5)]
    # croisillon et rose
    s += [p(f"M{x+48} {b}V{b-29}l9-14 9 14V{b}z", PIERRE), line(f"M{x+48} {b-29}l9-14 9 14", PIERRE_TRAIT, 1), f'<circle cx="{x+57}" cy="{b-22}" r="5" fill="{BLEU}"/><circle cx="{x+57}" cy="{b-22}" r="5" fill="none" stroke="{PIERRE_TRAIT}" stroke-width="1"/>', line(f"M{x+57} {b-27}v10M{x+52} {b-22}h10M{x+53.5} {b-25.5}l7 7M{x+60.5} {b-25.5}l-7 7", PIERRE, 0.7), p(f"M{x+53.5} {b}v-8q3.5-5.5 7 0v8z", ENCRE, ' opacity=".7"')]
    # flèche
    s += [p(f"M{x+54} {b-41}L{x+57} {b-83}l3 42z", ARDOISE), p(f"M{x+57} {b-83}l3 42h-3z", ARDOISE_OMBRE), r(x + 53, b - 44, 8, 3.4, ARDOISE_OMBRE), line(f"M{x+57} {b-90}v8M{x+55} {b-87.4}h4", JAUNE, 1.1)]
    # tour sud, devant
    s += [r(x, b - 49, 15, 49, PIERRE), r(x + 11.5, b - 49, 3.5, 49, PIERRE_OMBRE), p(f"M{x} {b-49}l1.8-4 1.9 4 1.9-4 1.9 4 1.9-4 1.9 4 1.9-4 1.8 4z", PIERRE)]
    s += [p(f"M{x+2.4} {b-32}v-10q1.8-3.4 3.6 0v10zM{x+7.2} {b-32}v-10q1.8-3.4 3.6 0v10z", ENCRE, ' opacity=".6"'), line(f"M{x} {b-29.5}h15M{x} {b-17}h15", PIERRE_TRAIT, 0.9), p(f"M{x+3} {b}v-9q4-6.5 8 0v9z", ENCRE, ' opacity=".7"')]
    return s


def perret(x, b):
    """La tour Perret : béton, retraits successifs, couronnement octogonal."""
    s = []
    for dx, w, y, h in ((0, 24, 0, 48), (2.5, 19, 48, 11), (5, 14, 59, 10), (7.5, 9, 69, 9)):
        s += [r(x + dx, b - y - h, w, h, PIERRE), r(x + dx + w * 0.62, b - y - h, w * 0.38, h, PIERRE_OMBRE), r(x + dx - 0.8, b - y - h, w + 1.6, 1.5, PIERRE_TRAIT)]
    s += [line(f"M{x+4.6} {b-46}v44M{x+10} {b-46}v44", PIERRE_TRAIT, 1.5, ' stroke-dasharray="1.6 2"'), line(f"M{x+18.4} {b-46}v44", PIERRE_TRAIT, 1.5, ' stroke-dasharray="1.6 2"')]
    s += [r(x + 9.8, b - 83, 4.6, 5, JAUNE), line(f"M{x+12} {b-90}v8", PIERRE, 1.1)]
    return s


def beffroi(x, b):
    s = [r(x, b - 27, 18, 27, PIERRE), r(x + 12.5, b - 27, 5.5, 27, PIERRE_OMBRE), r(x - 1, b - 28.5, 20, 2, PIERRE_TRAIT)]
    s += [p(f"M{x+2} {b-28.5}v-11h14v11z", ARDOISE), p(f"M{x+1} {b-39.5}q1-8 8-10.5q7 2.5 8 10.5z", ARDOISE), p(f"M{x+9} {b-50}q7 2.5 8 10.5h-8z", ARDOISE_OMBRE), r(x + 6.8, b - 55, 4.4, 5.5, ARDOISE_OMBRE), p(f"M{x+6} {b-55}l3-6 3 6z", ARDOISE)]
    s += [f'<circle cx="{x+9}" cy="{b-34}" r="3.3" fill="{BLANC}"/>', line(f"M{x+9} {b-36}v2h1.6", ENCRE, 0.8), p(f"M{x+6.5} {b}v-7q2.5-3.6 5 0v7z", ENCRE, ' opacity=".7"')]
    return s


def petite_maison(x, b, w, h, k, lit):
    c, o = BRIQUES[k % 4]
    s = [r(x + w * 0.68, b - h - 13, 3.6, 9, o)]
    if k % 3 == 0:  # pignon sur rue
        s += [p(f"M{x} {b-h}l{w/2:g}-{w*0.52:g} {w/2:g} {w*0.52:g}z", c), line(f"M{x-1} {b-h+.6}l{w/2+1:g}-{w*0.52+.6:g} {w/2+1:g} {w*0.52+.6:g}", ARDOISE, 2)]
    else:
        s += [p(f"M{x} {b-h}l2-9h{w-4:g}l2 9z", ARDOISE if k % 2 else ARDOISE_OMBRE), r(x + w / 2 - 2.6, b - h - 7, 5.2, 5.4, BLANC), r(x + w / 2 - 1.5, b - h - 5.8, 3, 4.2, ENCRE)]
    s += [r(x, b - h, w, h, c), r(x + w - 2.4, b - h, 2.4, h, o), r(x, b - h, w, 1.5, BLANC)]
    cols = 2 if w < 20 else 3
    for i in range(cols):
        wx = x + 2.6 + i * (w - 5) / cols
        if h > 19:
            s += [r(wx, b - h + 4.2, 3.8, 5.6, BLANC), r(wx + 0.8, b - h + 5.2, 2.2, 4.6, JAUNE if (i + k) % lit == 0 else ENCRE)]
        if i == k % cols:
            s += [r(wx - 0.2, b - 8.4, 4.2, 8.4, (ARBRE_OMBRE, BLEU, ENCRE, JAUNE)[k % 4])]
        else:
            s += [r(wx, b - 8.8, 3.8, 5.6, BLANC), r(wx + 0.8, b - 7.8, 2.2, 4.6, ENCRE)]
    return s


def peuplier(x, b, h):
    return [p(f"M{x} {b}q-5.5-{h*.45:g} 0-{h:g}q5.5 {h*.55:g} 0 {h:g}z", ARBRE), p(f"M{x} {b}V{b-h:g}q5.5 {h*.55:g} 0 {h:g}z", ARBRE_OMBRE)]


def horizon():
    random.seed(80)
    W, H, B = 1200, 96, 96
    s = []  # le soleil est posé derrière en CSS (centre + 68 px)
    for x, h in ((522, 40), (531, 48), (541, 36), (756, 46), (765, 38), (420, 44), (430, 34), (860, 44), (871, 52), (250, 42), (262, 50), (1030, 46), (1042, 36), (90, 44), (100, 38)):
        s += peuplier(x, B, h)
    s += perret(497, B)
    s += cathedrale(632, B)
    s += beffroi(566, B)
    # maisons : tout le quai, sauf devant les monuments
    x, k = 0, 0
    while x < W:
        w = random.choice((15, 17, 19, 22))
        hide = (497 <= x + w and x <= 521) or (562 <= x + w and x <= 588) or (628 <= x + w and x <= 738)
        if not hide:
            s += petite_maison(x, B, w, random.choice((17, 21, 24, 27)), k, 3)
            k += random.choice((1, 1, 2))
        x += w + (0 if random.random() < 0.86 else 8)
    # premier plan devant la cathédrale : rangée basse
    for i, x in enumerate((726, 743)):
        s += petite_maison(x, B, 17, 16, i + 2, 2)
    save("horizon.svg", W, H, s)


# ───────────────────────── La rue ─────────────────────────
def amienoise(x, b, w, h, k, plaque=True):
    """Maison ouvrière d'Amiens : brique, bandeaux clairs, lucarne, numéro émaillé."""
    c, o = BRIQUES[k % 4]
    s = []
    s += [r(x + w - 13, b - h - 25, 8, 18, o), r(x + w - 14, b - h - 26, 10, 2.6, PIERRE_OMBRE), r(x + w - 11.5, b - h - 30, 2.4, 4.4, "#d57355"), r(x + w - 8, b - h - 30, 2.4, 4.4, "#d57355")]
    if k % 3 == 1:
        rise = w * 0.42
        s += [p(f"M{x} {b-h}l{w/2:g}-{rise:g} {w/2:g} {rise:g}z", c), line(f"M{x-1.5} {b-h+1}l{w/2+1.5:g}-{rise+1:g} {w/2+1.5:g} {rise+1:g}", ARDOISE, 3.4), f'<circle cx="{x+w/2:g}" cy="{b-h-rise*.36:g}" r="4" fill="{BLANC}"/><circle cx="{x+w/2:g}" cy="{b-h-rise*.36:g}" r="2.5" fill="{ENCRE}"/>']
    else:
        s += [p(f"M{x} {b-h}l3.5-16h{w-7:g}l3.5 16z", ARDOISE if k % 2 else ARDOISE_OMBRE)]
        for j in range(1, 4):
            s += [line(f"M{x+3.5-j*.9:g} {b-h-16+j*4:g}h{w-7+j*1.8:g}", ENCRE, 0.6, ' opacity=".28"')]
        m = x + w / 2 - 5
        s += [p(f"M{m-1.8:g} {b-h-10}l6.8-6 6.8 6z", ARDOISE_OMBRE if k % 2 else ARDOISE), r(m, b - h - 10, 10, 10, BLANC), r(m + 1.8, b - h - 8, 6.4, 8, JAUNE if k % 4 == 0 else ENCRE)]
    s += [r(x, b - h, w, h, c)]
    random.seed(k * 7 + int(x))
    for _ in range(int(w * h / 95)):
        bx, by = x + random.uniform(1, w - 9), b - random.uniform(4, h - 5)
        s += [r(round(bx, 1), round(by / 3) * 3, 5, 1.6, o)]
    s += [r(x + w - 3.4, b - h, 3.4, h, o), r(x - 0.5, b - h, w + 1, 3, BLANC), r(x, b - h * 0.5, w, 1.6, PIERRE_OMBRE), r(x, b - 5, w, 5, "#8d9b92")]
    cols, step = (3, (w - 5) / 3) if w > 45 else (2, (w - 5) / 2)
    ww = 8.6
    shut = (None, ARBRE_OMBRE, None, BLEU)[k % 4]
    for i in range(cols):
        wx = x + 2.6 + i * step + (step - ww) / 2 - 0.8
        y = b - h + h * 0.13
        hh = h * 0.29
        if shut and cols == 2:
            s += [r(wx - 4.2, y, 3.8, hh, shut), r(wx + ww + 0.4, y, 3.8, hh, shut)]
        s += [r(wx - 1, y - 2, ww + 2, 2.4, BLANC), r(wx, y, ww, hh, BLANC), r(wx + 1.2, y + 1.2, ww - 2.4, hh - 1.2, JAUNE if (i * 2 + k) % 5 == 0 else ENCRE), r(wx + ww / 2 - 0.5, y, 1, hh, BLANC), r(wx + 1, y + hh * .42, ww - 2, 1, BLANC), r(wx - 1, y + hh, ww + 2, 1.6, PIERRE_OMBRE)]
        y2 = b - h * 0.42
        if i == k % cols:
            door = (ARBRE_OMBRE, JAUNE, BLEU, ENCRE)[k % 4]
            s += [r(wx - 1.4, y2 - 1, ww + 2.8, b - y2 - 0.6, BLANC), r(wx, y2 + 5, ww, b - y2 - 6.6, door), r(wx, y2 + 0.8, ww, 3.2, ENCRE), r(wx + 1.6, y2 + 7, ww - 3.2, 5, "#fff"), r(wx + 1.6, y2 + 7, ww - 3.2, 5, door, 0).replace("/>", ' opacity=".55"/>'), r(wx + ww - 2.2, b - 11, 1.2, 1.6, PIERRE), r(wx - 2.4, b - 2.4, ww + 4.8, 2.4, PIERRE_OMBRE)]
            if plaque:
                s += [r(wx + ww + 2.2, y2 + 3, 6, 4.4, BLEU), r(wx + ww + 2.9, y2 + 3.7, 4.6, 3, "none").replace("/>", ' stroke="#fff" stroke-width=".7"/>')]
        else:
            s += [r(wx - 1, y2 - 1, ww + 2, 2, BLANC), r(wx, y2, ww, h * 0.26, BLANC), r(wx + 1.2, y2 + 1.2, ww - 2.4, h * 0.26 - 1.2, ENCRE), r(wx + ww / 2 - 0.5, y2, 1, h * 0.26, BLANC), r(wx - 1, y2 + h * 0.26, ww + 2, 1.6, PIERRE_OMBRE)]
    return s


def trottoir(W, y):
    s = [r(0, y, W, 5, PIERRE_OMBRE), r(0, y + 5, W, 3, "#8fa197"), r(0, y + 8, W, 8, "#23463b")]
    s += [line("".join(f"M{x} {y}v8" for x in range(20, W, 40)), "#8fa197", 1)]
    s += [line("".join(f"M{x} {y+12.5}h18" for x in range(12, W, 40)), PIERRE, 1.4, ' opacity=".75"')]
    return s


def reverbere(x, b):
    return [r(x, b - 58, 1.8, 58, ENCRE), r(x - 1.4, b - 8, 4.6, 8, ENCRE), p(f"M{x-3.4} {b-58}l1-8h6.6l1 8z", JAUNE), p(f"M{x-3.6} {b-66}l4.5-4 4.5 4z", ENCRE)]


def sac(x, b, s=1.0, c=ENCRE):
    return [p(f"M{x} {b}q-3.4-{8*s:g} {4.4*s:g}-{11.5*s:g}l-1.8-{3*s:g}h{5.6*s:g}l-1.8 {3*s:g}q{8*s:g} {3.5*s:g} {4.4*s:g} {11.5*s:g}z", c), line(f"M{x+2.4*s:g} {b-3.5*s:g}q-.6-{3*s:g} 1.4-{5*s:g}", "#5b8073", 0.9)]


def depot(x, b):
    """Le sujet : matelas contre le mur, canapé, sacs, carton."""
    s = [p(f"M{x} {b}l4-31h15l-3 31z", BLANC), line(f"M{x+4.4} {b-26}h14M{x+3.6} {b-19.5}h14M{x+2.7} {b-13}h14M{x+1.8} {b-6.5}h14", "#6f9fc4", 1.6)]
    c, o = "#e0912c", "#b96f16"
    cx = x + 20
    s += [r(cx + 3, b - 21, 34, 14, c, 3), r(cx, b - 14, 7, 12, o, 2.4), r(cx + 33, b - 14, 7, 12, o, 2.4), r(cx + 6, b - 11, 28, 7, "#f0ab4b", 1.6), line(f"M{cx+20} {b-20}v16", o, 1), r(cx + 3, b - 2.4, 3, 2.4, ENCRE), r(cx + 34, b - 2.4, 3, 2.4, ENCRE)]
    s += sac(cx + 44, b, 1.15) + sac(cx + 53, b, 0.9, "#23463b")
    s += [p(f"M{cx+66} {b}v-9h13v9z", "#c79a62"), p(f"M{cx+66} {b-9}l-3-3.6h6l3 3.6zM{cx+79} {b-9}l3-3.6h-6l-3 3.6z", "#dcb683")]
    return s


def bac(x, b, tri=False, s=1.0):
    corps, couv = ("#4d5c57", JAUNE) if tri else ("#24433a", "#0c2a22")
    w, h = 17 * s, 25 * s
    return [p(f"M{x+1.2} {b-h:g}h{w-2.4:g}l-1.6 {h-2:g}h-{w-5.6:g}z", corps), p(f"M{x+w-5:g} {b-h:g}h3.8l-1.6 {h-2:g}h-3.2z", ENCRE, ' opacity=".35"'), r(x - 0.6, b - h - 3.4, w + 1.2, 4, couv, 1.4), r(x + w - 2, b - h - 5.2, 4, 2.4, couv, 1), f'<circle cx="{x+w-4.2:g}" cy="{b-2.6}" r="2.6" fill="{ENCRE}"/><circle cx="{x+w-4.2:g}" cy="{b-2.6}" r="1" fill="{PIERRE_OMBRE}"/>', r(x + 4, b - h * 0.62, w - 9.5, 4.6, BLANC, 0.6)]


def rue(name, props):
    W, H, B = 640, 128, 112
    s, x, k = [], 0, 0
    widths = (44, 52, 40, 48, 44, 54, 42, 46, 52, 44, 48, 42, 40, 44)
    heights = (62, 70, 58, 66, 74, 62, 68, 60, 72, 64, 58, 70, 62, 66)
    for w, h in zip(widths, heights):
        if x + w > W:
            w = W - x
        s += amienoise(x, B, w, h, k)
        x += w
        k += 1
        if x >= W:
            break
    s += trottoir(W, B)
    s += props(B + 2)
    save(name, W, H, s)


# ───────────────────────── Familles de déchets ─────────────────────────
def familles():
    """17 vignettes de 48 × 48 côte à côte, dans l'ordre de css/identite.css (--fam)."""
    E, V, J, B, O, Bl = ENCRE, ARBRE, JAUNE, BRIQUES[0][0], "#e0912c", "#6f9fc4"
    f = []
    # 0 encombrants : canapé
    f.append([r(9, 13, 30, 18, O, 3), r(23.3, 14, 1.4, 14, "#b96f16"), r(4, 21, 9, 17, "#b96f16", 3), r(35, 21, 9, 17, "#b96f16", 3), r(11, 27, 26, 8, "#f0ab4b", 1.5), r(8, 38, 4, 4, E), r(36, 38, 4, 4, E)])
    # 1 ménagers : sacs
    f.append([p("M8 42q-7-15 7-22l-3-6h11l-3 6q14 7 7 22z", E), p("M27 42q-5-11 5-16l-2.4-5h9l-2.4 5q10 5 5 16z", V), line("M13 36q-1-6 3-10", "#5b8073", 1.6), r(13.5, 18.4, 8, 2.4, J)])
    # 2 bâtiment : gravats et mur
    f.append([r(6, 10, 36, 31, "#e2b19e")] + [r(x, y, w, 8.6, c) for x, y, w, c in ((7, 11, 14, B), (22.4, 11, 18.6, "#a8432f"), (7, 21, 7, "#a8432f"), (15.4, 21, 14, B), (30.8, 21, 10.2, "#d57355"), (7, 31, 14, "#d57355"), (22.4, 31, 18.6, B))] + [p("M30 10h12v16l-4-3-2-6-5-2z", "#fff"), p("M34 7l5 2-2 5-5-1z", B)])
    # 3 DEEE : écran
    f.append([r(4, 9, 32, 23, E, 2), r(7, 12, 26, 16, Bl), p("M7 28l12-16h9L16 28z", "#a9cbe2"), r(16, 32, 8, 5, E), r(11, 37, 18, 3, E), r(32, 20, 12, 21, J, 1.6), r(34, 23, 8, 13, "#fff"), r(36.6, 37.6, 2.8, 1.6, E)])
    # 4 électroménager : lave-linge
    f.append([r(8, 5, 32, 37, PIERRE, 2), r(8, 5, 32, 8, PIERRE_OMBRE, 2), r(11, 7.6, 9, 3, "#fff"), f'<circle cx="34.6" cy="9" r="2" fill="{B}"/><circle cx="24" cy="27" r="11" fill="{E}"/><circle cx="24" cy="27" r="8" fill="{Bl}"/>', p("M16.4 29q4-4 8 0t7.4-1a8 8 0 0 1-15.4 1z", "#fff"), r(11, 42, 4, 2, E), r(33, 42, 4, 2, E), line("M8 6v35h32V6", PIERRE_TRAIT, 1)])
    # 5 déchets verts : branche
    f.append([p("M24 44C8 40 5 25 9 11c13 1 20 10 17 26z", V), p("M25 44c-3-14 4-25 18-28 3 13-3 25-18 28z", "#6cc08c"), line("M12 15q9 12 12 29M40 19q-12 11-15 25", E, 1.6)])
    # 6 automobiles : pneu
    f.append([f'<circle cx="24" cy="24" r="19" fill="{E}"/><circle cx="24" cy="24" r="10.5" fill="{PIERRE_OMBRE}"/><circle cx="24" cy="24" r="4" fill="{E}"/>', line("M24 14.5v5M24 28.5v5M14.5 24h5M28.5 24h5M17.4 17.4l3.4 3.4M27.2 27.2l3.4 3.4M30.6 17.4l-3.4 3.4M20.8 27.2l-3.4 3.4", E, 2), f'<circle cx="24" cy="24" r="15.4" fill="none" stroke="#5b8073" stroke-width="1.6" stroke-dasharray="4 3"/>'])
    # 7 professionnels : palette et cartons
    f.append([r(9, 15, 17, 19, "#c79a62"), r(15.5, 15, 4, 19, "#e9c99b"), r(27, 21, 13, 13, "#dcb683"), r(31.6, 21, 3.6, 13, "#b98a50"), r(5, 35, 38, 3, "#b96f16"), r(5, 38, 5, 4, "#8f5510"), r(21.5, 38, 5, 4, "#8f5510"), r(38, 38, 5, 4, "#8f5510"), r(5, 41.4, 38, 2, "#b96f16")])
    # 8 dangereux : bidon
    f.append([p("M12 12h18l7 7v24H12z", B), p("M30 12l7 7h-7z", "#7c2c1c"), r(15, 6, 8, 6, E), p("M25 24l8 14H17z", J), r(24, 28, 2, 5, E), r(24, 34.4, 2, 2, E)])
    # 9 agricoles : tracteur
    f.append([p("M8 9h16l2 12h15v13H12z", V), p("M11 12h10l1.6 9H11z", Bl), r(34, 11, 3, 10, E), f'<circle cx="15" cy="33" r="10.5" fill="{E}"/><circle cx="15" cy="33" r="4.6" fill="{J}"/><circle cx="37" cy="37" r="6.4" fill="{E}"/><circle cx="37" cy="37" r="2.6" fill="{J}"/>'])
    # 10 sanitaires : seringue
    f.append([p("M12 30L29 13l7 7-17 17z", "#fff"), p("M12 30l8.6-8.6 7 7L19 37z", Bl), line("M12 30L29 13l7 7-17 17z", E, 2), line("M15.4 33.6L5 44M32.5 16.5l7-7M35.5 5.5l8 8M26 10l13 13", E, 2.6)])
    # 11 véhicules : voiture
    f.append([p("M10 22l5-11h18l5 11z", E), p("M14 21l3.4-7.4h5.4V21zM25 21v-7.4h5.6L34 21z", Bl), r(4, 21, 40, 14, B, 3), r(7, 25, 7, 4.6, J), r(34, 25, 7, 4.6, J), r(17, 27, 14, 2, "#7c2c1c"), r(7, 35, 7, 6, E), r(34, 35, 7, 6, E), r(4, 32, 40, 3, "#7c2c1c")])
    # 12 divers : carton ouvert
    f.append([r(9, 20, 30, 22, "#c79a62"), r(24, 20, 15, 22, "#b98a50"), p("M9 20L3 13h16l5 7zM39 20l6-7H29l-5 7z", "#e9c99b"), r(13, 34, 7, 4, "#fff")])
    # 13 textiles : tee-shirt
    f.append([p("M16 7q8 6 16 0l12 7-5 9-5-2v21H14V21l-5 2-5-9z", BLEU), p("M16 7q8 6 16 0l-3-1q-5 3-10 0z", "#fff"), r(14, 26, 20, 4, "#fff"), r(14, 32, 20, 2, J)])
    # 14 ferraille : poutrelle et tuyau
    f.append([p("M5 13l28-7v6l-10 2.6v12L33 24v6L5 37v-6l10-2.6v-12L5 19z", ARDOISE), p("M33 6v6l4-1.4V5zM33 24v6l4-1.4V23z", ENCRE), r(20, 36, 23, 7, "#93a694", 1), f'<ellipse cx="42" cy="39.5" rx="2.4" ry="3.5" fill="{E}"/>'])
    # 15 objets divers
    f.append([p("M15 5l10 17H5z", V), r(6, 27, 16, 16, BLEU), f'<circle cx="34" cy="32" r="10.5" fill="{B}"/>', r(29, 8, 12, 12, J)])
    # 16 autres familles
    f.append([r(6, 6, 16, 16, V), r(26, 6, 16, 16, J), r(6, 26, 16, 16, B), r(26, 26, 16, 16, BLEU)])
    save("familles.svg", 48 * len(f), 48, [f'<g transform="translate({48*i})">{"".join(x)}</g>' for i, x in enumerate(f)])


def mur():
    """Mur de brique, appareil à l'anglaise simplifié (motif répétable)."""
    random.seed(3)
    s = [r(0, 0, 96, 48, "#dba48e")]
    for row in range(4):
        off = 0 if row % 2 else -12
        for i in range(5):
            x = off + i * 24
            c = random.choice(("#b8503a", "#bd563f", "#b04933", "#c15d45"))
            if row % 2 == 0 and i in (0, 4):
                c = "#b8503a"
            s += [r(x + 0.7, row * 12 + 0.7, 22.6, 10.6, c, 0.6)]
    save("mur.svg", 96, 48, s)


def barque():
    """Barque à cornet des hortillonnages, chargée de légumes."""
    s = [p("M4 27q30 5 76 0l-6 4q-32 3-62 0z", "#5f9f97")]
    s += [r(24, 11, 12, 8, "#c79a62"), r(37, 9.5, 12, 9.5, "#dcb683"), r(50, 11, 12, 8, "#c79a62")]
    s += [f'<circle cx="{x}" cy="{y}" r="3.4" fill="{c}"/>' for x, y, c in ((27, 10, ARBRE), (32.5, 9.6, "#6cc08c"), (40, 8, "#d9603f"), (46, 8, "#e88a3c"), (53, 10, "#6cc08c"), (59, 9.8, ARBRE))]
    s += [p("M0 9l12 9h60l12-9-9 17q-33 5-66 0z", ENCRE), line("M3.5 12.5L13 20h58l9.5-7.5", "#5b8073", 1)]
    save("barque.svg", 84, 34, s)


def eau():
    s = [line("M8 9q6-3 12 0t12 0M70 21q5-2.6 10 0t10 0M34 35q6-3 12 0t12 0M104 38q4-2 8 0", "#62a59b", 1.8, ' stroke-linecap="round"'), line("M50 8h12M12 26h9M92 7h7", "#a6d6ce", 1.8, ' stroke-linecap="round"')]
    save("eau.svg", 120, 44, s)


def filet(name, color, width=1.4):
    """Filet d'émail à coins rentrants (découpe 9 cases, pas de 14)."""
    a, z, k = 3.6, 38.4, 5.4
    s = [line(f"M{a+k} {a}H{z-k}A{k} {k} 0 0 0 {z} {a+k}V{z-k}A{k} {k} 0 0 0 {z-k} {z}H{a+k}A{k} {k} 0 0 0 {a} {z-k}V{a+k}A{k} {k} 0 0 0 {a+k} {a}Z", color, width)]
    save(name, 42, 42, s)


OUT.mkdir(parents=True, exist_ok=True)
horizon()
rue("rue.svg", lambda b: reverbere(300, b))
save("depot.svg", 112, 36, depot(1, 35))
save("bacs.svg", 146, 36, sac(3, 35, 1.1) + bac(22, 35) + bac(44, 35, True) + bac(80, 35) + bac(102, 35, True) + bac(124, 35))
familles()
mur()
barque()
eau()
filet("filet-blanc.svg", "#ffffff")
filet("filet-vert.svg", "#7fb39b", 1.2)
filet("filet-encre.svg", "#0c2a22", 1.2)
