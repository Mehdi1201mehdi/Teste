// Données : rien ne se perd, ni au rechargement, ni au changement de jour, ni à l'import.
const fs = require("node:fs");
const { run, device, saved, iso, BONS, KEY } = require("./outils.cjs");
run("Données et rapport", async ({ t, site, browser }) => {
  // Texte du rapport : format exact
  const a = await device(browser, site, { w: 1440, h: 900 });
  await a.open("#rapport");
  const mail = (await a.page.innerText("#mail")).replace(/\u00a0/g, " ");
  for (const line of ["Secteur Centre :", "Devant le n° 4 de la rue de Castille : palette.", "Sur le trottoir de la rue Gresset : gravats.", "À l'angle de la rue Jules Barni, à hauteur du n° 8 : matelas et canapé.", "Au pied du PAV, à hauteur du n° 76 de la rue du Professeur Christian Cabrol : tapis, table et sac OM."]) t.ok(mail.includes(line), `rapport : ${line}`, mail);
  t.ok((await a.page.locator("#mail b, #mail strong").count()) === 3, "secteurs en gras");
  t.ok((await a.page.isVisible("#bpList .ticket")) && (await a.page.isVisible("#mail")) && !(await a.page.isVisible(".rpTabs")), "ordinateur : bons et message côte à côte");
  t.ok(!(await a.page.isVisible("#ledgerTools")), "peu de bons : pas d'outils de tri");

  // Retouche manuelle, conservée au rechargement
  await a.page.click("#editMail");
  await a.page.evaluate(() => (document.querySelector("#mail").innerText += "\nMerci à l'équipe."));
  await a.page.click("#editMail");
  await a.page.reload();
  await a.page.waitForSelector("#homeNew", { state: "attached" });
  await a.open("#rapport");
  t.ok(/Merci à l'équipe/.test(await a.page.innerText("#mail")) && (await a.page.isVisible("#docState")), "retouche conservée");
  t.ok((await a.state()).bps.length === 4, "bons conservés au rechargement");

  // Export puis import
  await a.page.click("#openSettings");
  const [dl] = await Promise.all([a.page.waitForEvent("download"), a.page.click("#exportBps")]);
  const file = await dl.path();
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  t.ok(JSON.stringify(data).includes("Christian Cabrol"), "export complet");
  const b = await device(browser, site, { w: 1440, h: 900, seed: null });
  await b.page.click("#openSettings");
  await b.page.setInputFiles("#importFile", { name: "x.json", mimeType: "application/json", buffer: fs.readFileSync(file) });
  await b.page.waitForTimeout(300);
  t.ok((await b.state()).bps.length === 4, "import sur un autre appareil");
  await b.page.setInputFiles("#importFile", { name: "x.json", mimeType: "application/json", buffer: Buffer.from("{pas du json") });
  await b.page.waitForTimeout(200);
  t.ok((await b.state()).bps.length === 4, "fichier illisible : rien n'est remplacé");

  // Deux onglets : un bon enregistré dans l'un apparaît dans l'autre
  const tab = await b.ctx.newPage();
  await tab.goto(`${site.url}?splash=off#accueil`);
  await tab.waitForSelector("#homeRecent li");
  await b.page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); s.bps.pop(); localStorage.setItem(k, JSON.stringify(s)); }, KEY);
  await tab.waitForTimeout(400);
  t.ok((await tab.textContent("[data-r=count]")) === "3", "deux onglets synchronisés");

  // Lendemain : date du jour, bons gardés, tournée précédente signalée
  const y = new Date(Date.now() - 864e5);
  const old = BONS.map((x) => ({ ...x, createdAt: y.toISOString() }));
  const c = await device(browser, site, { seed: saved({ date: iso(y), dateDay: iso(y), bps: old }) });
  const cs = await c.state();
  t.ok(cs.date === iso() && cs.bps.length === 4, "la date passe à aujourd'hui, les bons restent", cs.date);
  t.ok(await c.page.isVisible("#homeAlert"), "tournée précédente signalée");

  // Bons anciens sans horodatage : aucune heure inventée
  const d = await device(browser, site, { seed: saved({ bps: BONS.map(({ createdAt, ...x }) => x) }) });
  t.ok(/Heure non enregistrée/.test(await d.page.textContent("#homeRecent")), "heure absente : dit clairement");

  // Beaucoup de bons : recherche, filtre, tri
  const many = Array.from({ length: 40 }, (_, i) => ({ ...BONS[i % 4], id: "m" + i }));
  const m = await device(browser, site, { seed: saved({ bps: many }) });
  await m.page.tap('[data-nav][data-view-target="rapport"]');
  await m.page.tap(".rpTabs [data-rp-tab=bons]");
  t.ok(await m.page.isVisible("#ledgerTools"), "beaucoup de bons : outils affichés");
  await m.page.fill("#ledgerSearch", "castille");
  t.ok((await m.page.locator("#bpList .ticket").count()) === 10, "recherche");
  await m.page.fill("#ledgerSearch", "zzz");
  t.ok(await m.page.isVisible("#ledgerEmpty"), "recherche sans résultat : message");
  await m.page.tap("#ledgerReset");
  await m.page.tap('#ledgerSector [data-sector="SUD"]');
  t.ok((await m.page.locator("#bpList .ticket").count()) === 10, "filtre par secteur");
  await m.page.selectOption("#ledgerSort", "recent");
  t.ok((await m.page.locator("#bpList .ticket").count()) === 10, "tri");
  await m.page.tap('[data-nav][data-view-target="accueil"]');
  await m.page.tap("#homeRecent .recentRow__main");
  await m.page.waitForTimeout(700);
  t.ok(await m.page.locator("#bp-39").evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), "un bon touché à l'accueil est affiché, malgré le filtre");

  // Stockage plein : dit à l'écran
  await m.page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException("plein", "QuotaExceededError"); }; });
  await m.page.tap('[data-nav][data-view-target="accueil"]');
  t.ok(/Sauvegarde impossible/.test(await m.page.textContent("#homeSaved")) && /Non enregistré/.test(await m.page.textContent("[data-save-status]")), "stockage plein signalé");

  // Collecte + semaine 53
  await c.open("#collecte");
  await c.page.fill("#colInput", "jules barni");
  await c.page.tap("#colSuggest .sug");
  await c.page.waitForTimeout(600);
  t.ok((await c.page.textContent("#colResult")).trim().length > 20, "collecte : une réponse ou une erreur expliquée");
  await c.page.fill("#colInput", "longueau");
  await c.page.waitForTimeout(400);
  t.ok(await c.page.locator(".sugCommune").evaluate((e) => { const r = e.getBoundingClientRect(); const o = e.closest("#colSuggest").getBoundingClientRect(); return r.top >= o.top && r.bottom <= o.bottom + 1; }), "collecte : la commune se voit sans faire défiler");
  // Années de 53 semaines : deux semaines impaires de suite, l'agent est prévenu
  for (const [day, on] of [["2026-12-24", true], ["2027-01-06", true], ["2027-02-10", false]]) {
    const e = await device(browser, site, { seed: null });
    await e.page.clock.setFixedTime(new Date(day + "T09:00:00"));
    await e.open("&x=1#collecte");
    t.ok((await e.page.isVisible("#colDoubt")) === on, `avertissement semaine 53 au ${day}`);
    await e.ctx.close();
  }
  // Réponse simulée du service de collecte (format du relais /api/collecte)
  const f = await device(browser, site, { seed: null });
  const day = (n) => ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"][n];
  const rows = [["7", day(1), "Mercredi semaine paire"], ["8", day(2), "Jeudi semaine impaire"]].map(([n, om, tri]) => ({ n, x: "", voie: "RUE JULES BARNI", ville: "AMIENS", om, tri }));
  await f.ctx.route(/\/api\/collecte/, (r) => r.fulfill({ json: { q: "barni", at: new Date().toISOString(), rows }, headers: { "access-control-allow-origin": "*" } }));
  await f.page.tap('[data-nav][data-view-target="collecte"]');
  await f.page.fill("#colInput", "jules barni");
  await f.page.tap("#colSuggest .sug");
  await f.page.fill("#colNum", "8");
  await f.page.tap("#colForm [type=submit], #colSearch");
  await f.page.waitForTimeout(500);
  const res = await f.page.innerText("#colResult");
  t.ok(/mardi/i.test(res) && /jeudi/i.test(res) && !/indisponible/i.test(res), "collecte : jours affichés pour l'adresse", res);
  if (process.env.CAPTURE) await f.page.screenshot({ path: process.env.CAPTURE, fullPage: true });
  for (const [n, x] of Object.entries({ a, b, c, d, m, f })) t.ok(!x.errors.length, `aucune erreur JavaScript (${n})`, x.errors);
});
