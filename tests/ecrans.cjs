// Tous les écrans à toutes les tailles : rien ne déborde, tout se touche, contrastes.
const fs = require("node:fs");
const { run, device } = require("./outils.cjs");
const AXE = process.env.AXE && fs.readFileSync(process.env.AXE, "utf8");
const SIZES = [[320, 568], [360, 740], [390, 844], [430, 932], [768, 1024], [844, 390], [1024, 768], [1440, 900], [1920, 1080]];
run("Écrans et accessibilité", async ({ t, site, browser }) => {
  await Promise.all(SIZES.map(async ([w, h]) => {
    const { page: p, errors } = await device(browser, site, { w, h });
    const inspect = async (name) => {
      await p.waitForTimeout(600);
      // #gpsToggle : 32 px dessinés, zone de toucher agrandie à 48 (::after)
      const r = await p.evaluate(() => {
        const shown = (e) => e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 1;
        const small = [...document.querySelectorAll("button, a[href], input, select, summary")].filter((e) => shown(e) && !e.closest(".leaflet-container, .toast") && !e.matches(".skip-link")).filter((e) => { const b = e.getBoundingClientRect(); return b.height < 43.5 && !(["confirmCheck", "gpsToggle"].includes(e.id)) && !e.closest("p"); }).map((e) => (e.id || e.className) + " " + Math.round(e.getBoundingClientRect().height));
        const cut = [...document.querySelectorAll(".btn, .precBtn, .wasteFam__name, .segBtn, .plate b, .rpTabs button, .goRow b, .vsLabel, .stampDate, .heroBtn span")].filter(shown).filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => e.textContent.trim().slice(0, 30));
        return { over: document.documentElement.scrollWidth - innerWidth, small: [...new Set(small)], cut };
      });
      t.ok(r.over <= 0, `${w}×${h} ${name} : débordement`, r.over);
      t.ok(!r.small.length, `${w}×${h} ${name} : cible trop petite`, r.small);
      t.ok(!r.cut.length, `${w}×${h} ${name} : texte coupé`, r.cut);
      if (AXE && [390, 844, 1440].includes(w)) {
        await p.evaluate(AXE);
        const v = await p.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] }).then((r) => r.violations.map((x) => x.id + " : " + x.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | "))));
        t.ok(!v.length, `${w}×${h} ${name} : accessibilité`, v);
      }
    };
    const nav = (v) => p.click(`[data-nav][data-view-target="${v}"]`);
    await inspect("accueil");
    await nav("terrain");
    await inspect("lieu");
    await p.fill("#streetInput", "professeur christian cabrol");
    await p.click("#streetSuggest .sug");
    await p.evaluate(() => document.activeElement.blur());
    await inspect("plaque");
    await p.click("#stageNext");
    await p.click("#catTabs .wasteFam");
    await inspect("déchets");
    await nav("rapport");
    await inspect("message");
    if (w < 1024) await p.click(".rpTabs [data-rp-tab=bons]");
    await p.click("#bp-0 .ticketMore");
    await inspect("bons");
    await nav("collecte");
    await inspect("collecte");
    await p.click("#openSettings");
    await inspect("réglages");
    t.ok(!errors.length, `${w}×${h} : aucune erreur JavaScript`, errors);
  }));
  // Clavier seul, sur ordinateur
  const k = await device(browser, site, { w: 1440, h: 900 });
  const p = k.page;
  await p.focus("#homeNew");
  await p.keyboard.press("Enter");
  await p.focus("#streetInput");
  await p.keyboard.type("gresset");
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  t.ok(await p.evaluate(() => document.activeElement.id === "numeroRue"), "clavier : après la rue, le numéro");
  await p.focus("#stageNext");
  await p.keyboard.press("Enter");
  await p.focus("#frequentWaste .pick");
  await p.keyboard.press("Space");
  await p.focus("#stageNext");
  await p.keyboard.press("Enter");
  await p.waitForTimeout(600);
  t.ok((await k.state()).bps.length === 5, "clavier : dépôt enregistré sans souris");
  await p.click('[data-nav][data-view-target="accueil"]');
  await p.focus("#homeMap .is-on");
  await p.keyboard.press("Enter");
  t.ok((await p.evaluate(() => document.documentElement.dataset.view)) === "rapport", "clavier : la carte des secteurs s'ouvre");
});
