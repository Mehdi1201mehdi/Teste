"""Numéros officiels des rues d'Amiens → brigade-verte-v3/data/numeros.json.

Source : Base Adresse Nationale (Licence Ouverte 2.0), couche WFS publique de
la Géoplateforme IGN. À relancer pour rafraîchir : python3 tools/numeros.py
Sortie : { "Rue Jules Barni": "1,2,2 bis,3" } ; les rues sans adresse sont absentes.
"""
import collections, json, pathlib, re, unicodedata, urllib.parse, urllib.request

DATA = pathlib.Path(__file__).resolve().parent.parent / "brigade-verte-v3" / "data"
PAS = 5000
SUFFIXES = {"b": "bis", "t": "ter", "q": "quater"}


def page(debut):
    q = urllib.parse.urlencode({
        "SERVICE": "WFS", "VERSION": "2.0.0", "REQUEST": "GetFeature", "TYPENAMES": "BAN.DATA.GOUV:ban",
        "OUTPUTFORMAT": "application/json", "PROPERTYNAME": "numero,rep,nom_voie", "CQL_FILTER": "code_insee='80021'",
        "SORTBY": "id", "COUNT": PAS, "STARTINDEX": debut})
    with urllib.request.urlopen("https://data.geopf.fr/wfs/ows?" + q, timeout=120) as r:
        j = json.load(r)
    return [f["properties"] for f in j["features"]], j["numberMatched"]


def cle(nom, articles=True):
    s = unicodedata.normalize("NFD", nom.replace("œ", "oe").replace("Œ", "Oe"))
    s = re.sub(r"[^a-z0-9]+", " ", "".join(c for c in s if not unicodedata.combining(c)).lower()).strip()
    return s if articles else " ".join(m for m in s.split() if m not in ("de", "la", "du", "des", "le", "les", "l", "d"))


adresses, total = page(0)
while len(adresses) < total:
    suite, _ = page(len(adresses))
    if not suite:
        break
    adresses += suite
assert len(adresses) == total, f"{len(adresses)} adresses reçues sur {total}"

par_voie = collections.defaultdict(set)
for a in adresses:
    if int(a["numero"]) < 5000:  # au-delà : numéros provisoires sans plaque sur la rue
        rep = (a["rep"] or "").strip().lower()
        par_voie[a["nom_voie"]].add((int(a["numero"]), SUFFIXES.get(rep, rep)))
exact = {cle(v): v for v in par_voie}
souple = {cle(v, False): v for v in par_voie}

sortie, prises = {}, set()
for r in json.loads((DATA / "streets.json").read_text()):
    voie = exact.get(cle(r["rue"]))
    if not voie:
        v = souple.get(cle(r["rue"], False))
        voie = v if v and v not in prises else None
    if voie:
        prises.add(voie)
        sortie[r["rue"]] = ",".join(f"{n} {x}".strip() for n, x in sorted(par_voie[voie]))
(DATA / "numeros.json").write_text(json.dumps(sortie, ensure_ascii=False, separators=(",", ":")))
print(f"{total} adresses, {len(sortie)} rues ; voies non reprises : {sorted(set(par_voie) - prises)}")
