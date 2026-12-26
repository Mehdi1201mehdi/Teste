/* Contenu réel le plus long, petits écrans, texte agrandi. */
const { run, device, saved } = require("./outils.cjs");

const LONGS = [
  { id: "a", rue: 'Esplanade Madeleine Cinquin dite "Soeur Emmanuelle"', numero: "128 bis", secteur: "CENTRE", wastes: ["Gravats", "Meuble de salle de bains", "Élément de dressing", "Matelas", "Canapé", "Réfrigérateur", "Machine à laver", "Sac OM", "Palette", "Pneu"], precisions: ["Devant le n°128 bis"] },
  { id: "b", rue: "Square du souvenir de la rafle du 4 janvier 1944", numero: "1", secteur: "OUEST", wastes: ["Carton"], precisions: ["Au pied du PAV"] },
].map((b, i) => ({ ...b, createdAt: new Date(Date.now() - (5 - i) * 60e3).toISOString() }));

const FORMATS = [
  { name: "320 px", w: 320, h: 568 },
  { name: "390 px", w: 390, h: 844 },
  { name: "390 px, texte à 150 %", w: 390, h: 844, zoom: 150 },
  { name: "768 px", w: 768, h: 1024 },
  { name: "1 024 px", w: 1024, h: 768 },
];

run("contenu extrême", async ({ t, site, browser }) => {
  await Promise.all(FORMATS.map(async ({ name, w, h, zoom }) => {
    const d = await device(browser, site, { w, h, seed: saved({ bps: LONGS }) });
    const p = d.page;
    if (zoom) await p.evaluate((z) => { document.documentElement.style.fontSize = `${z}%`; }, zoom);
    const width = async (where) => t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${name} : ${where} ne déborde pas`);

    await width("l'accueil");
    // le nom de l'application ne recouvre jamais la date
    t.ok(await p.evaluate(() => {
      const brand = document.querySelector(".appbar .brand");
      const word = brand.querySelector(".wordmark b");
      const box = word.getBoundingClientRect();
      if (!box.width) return true;
      const clipped = getComputedStyle(brand).overflow === "hidden" && box.top >= brand.getBoundingClientRect().bottom;
      return clipped || box.left + word.scrollWidth <= document.querySelector(".appbar .stamp").getBoundingClientRect().left;
    }), `${name} : en-tête sans superposition`);

    await p.click("#homeNew");
    await p.fill("#streetInput", "madeleine cinquin");
    await p.click("#streetSuggest .sug");
    await p.fill("#numeroRue", "128 bis");
    await p.evaluate(() => document.activeElement.blur());
    const num = await p.evaluate(() => {
      const el = document.querySelector("#numeroRue");
      const c = document.createElement("canvas").getContext("2d");
      const cs = getComputedStyle(el);
      c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      return [Math.ceil(c.measureText(el.value).width), el.clientWidth];
    });
    t.ok(num[0] <= num[1], `${name} : « 128 bis » entier`, num);
    await width("le lieu");

    await p.click("#stageNext");
    await p.click("#frequentWaste .pick >> nth=0");
    t.ok(await p.evaluate(() => { const e = document.querySelector("#stageNextLabel"); return e.scrollWidth <= e.clientWidth + 1; }), `${name} : bouton d'enregistrement entier`);

    await p.click('[data-nav][data-view-target="rapport"]');
    if (await p.isVisible(".rpTabs [data-rp-tab=bons]")) await p.click(".rpTabs [data-rp-tab=bons]");
    await p.waitForTimeout(200);
    const body = await p.locator(".ticketBody").first().evaluate((e) => Math.round(e.getBoundingClientRect().width));
    t.ok(body >= 120, `${name} : adresse du bon lisible`, body);
    await width("le rapport");
    t.ok(!d.errors.length, `${name} : aucune erreur JavaScript`, d.errors);
    await d.ctx.close();
  }));
});
