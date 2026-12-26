// Mise à jour d'un téléphone déjà équipé, puis fonctionnement hors connexion.
// node tests/miseajour.cjs <nouveau site> <ancien site>
const path = require("node:path");
const { run, device } = require("./outils.cjs");
run("Mise à jour et hors connexion", async ({ t, site, browser, root }) => {
  const old = process.argv[3] && path.resolve(process.argv[3]);
  if (old) site.root = old;
  const { page: p, ctx, errors, state } = await device(browser, site);
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload();
  await p.waitForTimeout(800);
  if (old) {
    site.root = root;
    await p.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
    await p.waitForSelector("#updateBanner:not([hidden])", { timeout: 15000 });
    t.ok(true, "nouvelle version annoncée");
    await p.click("#updateReload");
    await p.waitForSelector(".hero", { timeout: 8000 });
    t.ok(true, "nouvelle version affichée");
  }
  t.ok((await state()).bps.length === 4, "bons intacts après la mise à jour");
  await ctx.setOffline(true);
  site.close();
  await p.reload();
  await p.waitForSelector("#homeNew");
  await p.waitForTimeout(600);
  t.ok((await p.textContent("[data-r=count]")) === "4", "hors connexion : l'accueil s'ouvre avec les bons");
  t.ok(/Hors ligne/.test(await p.textContent("[data-save-status]")), "hors connexion : signalé");
  t.ok((await p.locator("#homeMap .sec.is-on").count()) === 3, "hors connexion : carte des secteurs");
  t.ok(await p.evaluate(() => fetch("assets/dessins/plan.svg").then((r) => r.ok, () => false)), "hors connexion : plan des rues");
  await p.click("#homeNew");
  await p.fill("#streetInput", "gresset");
  await p.click("#streetSuggest .sug");
  await p.click("#stageNext");
  await p.click("#frequentWaste .pick");
  await p.click("#stageNext");
  await p.waitForTimeout(600);
  t.ok((await state()).bps.length === 5, "hors connexion : dépôt enregistré");
  t.ok(!errors.length, "aucune erreur JavaScript", errors);
});
