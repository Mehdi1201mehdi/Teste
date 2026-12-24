// Localisation : les comportements réels des téléphones, reproduits un par un.
const { run, device } = require("./outils.cjs");
// Milieu d'une rue isolée : aucun doute possible sur la rue.
const RUE = "Avenue de l'Europe";
const POINT = { latitude: 49.919425, longitude: 2.304505 };
/** Faux capteur : `haute` / `basse` = liste de [délai ms, précision | code d'erreur négatif, âge ms]. */
const capteur = ([sc, pos]) => {
  const P = window.__gps = { demandes: 0, actifs: 0 };
  const play = (list, ok, ko, opt, once) => {
    P.demandes++;
    if (!once) P.actifs++; // une demande unique s'arrête d'elle-même
    let first = true;
    let over = false;
    const ts = [];
    const stop = () => { if (!over) { over = true; if (!once) P.actifs--; } ts.forEach(clearTimeout); };
    for (const [d, a, age = 0] of list)
      ts.push(setTimeout(() => {
        if (over) return;
        first = false;
        if (a < 0) ko({ code: -a });
        else ok({ coords: { ...pos, accuracy: a }, timestamp: Date.now() - age });
        if (once) stop();
      }, (sc.accord || 0) + d));
    // Comme les navigateurs : le délai ne court qu'après l'accord de l'agent.
    ts.push(setTimeout(() => first && !over && (ko({ code: 3 }), once && stop()), (sc.accord || 0) + (opt.timeout ?? 1e9)));
    return stop;
  };
  const stops = {};
  let n = 0;
  Object.defineProperty(navigator, "geolocation", { value: {
    watchPosition: (ok, ko, opt = {}) => { stops[++n] = play(sc.haute, ok, ko, opt, false); return n; },
    clearWatch: (i) => stops[i]?.(),
    getCurrentPosition: (ok, ko, opt = {}) => void play(sc.basse || [], ok, ko, opt, true),
  } });
};
const CAS = [
  { nom: "position immédiate", haute: [[300, 8]], attendu: "rue", max: 4000 },
  { nom: "autorisation accordée après 14 s de lecture", accord: 14000, haute: [[1500, 8]], attendu: "rue", max: 20000 },
  { nom: "iPhone immobile : une seule position, d'il y a 2 min", haute: [[200, 12, 120000]], attendu: "choix", max: 12000 },
  { nom: "horloge du GPS décalée", haute: [[200, 20, 90000], [1200, 10, 90000], [2200, 6, 90000]], attendu: "choix", max: 12000 },
  { nom: "en intérieur : puce muette, position Wi-Fi", haute: [], basse: [[800, 35]], attendu: "choix", max: 12000 },
  { nom: "GPS lent : 16 s à froid", haute: [[16000, 10]], attendu: "rue", max: 22000 },
  { nom: "erreur passagère puis position", haute: [[200, -2], [2500, 9]], basse: [[300, -2]], attendu: "rue", max: 9000 },
  { nom: "position très imprécise (« Position exacte » coupée)", haute: [[500, 4000]], attendu: "imprecis", max: 14000 },
  { nom: "refus", haute: [[300, -1]], basse: [[300, -1]], attendu: "refus", max: 4000 },
  { nom: "localisation du téléphone coupée", haute: [[100, -2]], basse: [[100, -2]], attendu: "indisponible", max: 14000 },
  { nom: "vraiment aucun signal", haute: [], attendu: "delai", max: 34000 },
];
run("Localisation", async ({ t, site, browser }) => {
  await Promise.all(CAS.map(async (cas) => {
    const { page: p, ctx, errors, open } = await device(browser, site);
    await ctx.addInitScript(capteur, [cas, POINT]);
    await p.reload();
    await open();
    const debut = Date.now();
    await p.tap("#homeLocate");
    const fin = await p.waitForFunction(() => { const g = document.querySelector("#gpsPanel"); return !g.hidden && !g.querySelector(".is-busy") && g.innerText; }, null, { timeout: cas.max }).then((h) => h.jsonValue(), () => "(rien au bout de " + cas.max / 1000 + " s)");
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/gps-${CAS.indexOf(cas)}.png` });
    const plaque = await p.isVisible("#placeCard");
    const nom = await p.textContent("#placeStreet");
    const propose = await p.locator("#gpsPanel .gpsCand").count();
    const ok = {
      rue: () => plaque && nom.includes(RUE),
      choix: () => (plaque ? nom : fin).includes(RUE),
      imprecis: () => !plaque && /Position exacte/.test(fin),
      refus: () => /refusé|bloquée/.test(fin),
      indisponible: () => /activée/.test(fin),
      delai: () => /impossible/i.test(fin) && /Réessayer/.test(fin),
    }[cas.attendu]();
    t.ok(ok, `${cas.nom} (${((Date.now() - debut) / 1000).toFixed(1)} s)`, fin.replace(/\s+/g, " ").slice(0, 230));
    if (/2 min/.test(cas.nom)) t.ok(!plaque, `${cas.nom} : l'agent confirme, rien n'est retenu d'office`);
    t.ok((await p.evaluate(() => window.__gps.actifs)) === 0, `${cas.nom} : GPS coupé ensuite`);
    t.ok(!errors.length, `${cas.nom} : aucune erreur JavaScript`, errors);
  }));
});
