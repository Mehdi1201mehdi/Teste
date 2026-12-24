// Ce qui dépend du téléphone : GPS, clavier, ouverture d'Outlook selon la marque.
const { run, device } = require("./outils.cjs");
const ANDROID = "Mozilla/5.0 (Linux; Android 15; SM-A556B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1";
run("Téléphone : GPS, clavier, Outlook", async ({ t, site, browser }) => {
  // « Ici » : un appui depuis l'Accueil → la rue
  const g = await device(browser, site, { geolocation: { latitude: 49.893887, longitude: 2.294231, accuracy: 6 }, permissions: ["geolocation"] });
  await g.page.tap("#homeLocate");
  await g.page.waitForFunction(() => !document.querySelector("#placeCard").hidden || document.querySelector("#gpsPanel .gpsCand"), null, { timeout: 20000 });
  await g.page.waitForTimeout(500);
  t.ok(/Gresset/.test(await g.page.textContent("#stage1")), "« Ici » trouve la rue Gresset", (await g.page.textContent("#gpsPanel")).trim().slice(0, 200));
  if (await g.page.isHidden("#placeCard")) await g.page.tap("#stageNext");
  t.ok(/\S/.test(await g.page.textContent("#placeStreet")), "la rue proposée se confirme d'un appui");

  // Position refusée : expliqué, la recherche reste utilisable
  const r = await device(browser, site, { permissions: [] });
  await r.page.tap("#homeLocate");
  await r.page.waitForTimeout(1500);
  t.ok((await r.page.isVisible("#gpsPanel")) && (await r.page.isVisible("#streetInput")), "position refusée : message et recherche");
  // GPS désactivé dans les réglages : plus de bouton
  await r.page.tap("#openSettings");
  await r.page.tap("#gpsToggle");
  await r.page.keyboard.press("Escape");
  await r.page.tap('[data-nav][data-view-target="accueil"]');
  t.ok(await r.page.isHidden("#homeLocate"), "GPS désactivé : « Ici » disparaît");

  // Clavier : l'écran se réduit, seul le champ reste
  await r.page.tap("#homeNew");
  await r.page.tap("#streetInput");
  await r.page.setViewportSize({ width: 390, height: 480 });
  await r.page.waitForTimeout(500);
  await r.page.fill("#streetInput", "barni");
  await r.page.waitForTimeout(300);
  t.ok((await r.page.isHidden(".appbar")) && (await r.page.isHidden("#sidebar")), "clavier ouvert : en-tête et menu s'effacent");
  t.ok(await r.page.locator("#streetSuggest .sug").first().evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight), "clavier ouvert : suggestion visible");
  await r.page.tap("#streetSuggest .sug");
  await r.page.setViewportSize({ width: 390, height: 844 });
  await r.page.waitForTimeout(700);
  t.ok((await r.page.isVisible("#sidebar")) && (await r.page.isVisible(".plate")), "clavier fermé : tout revient, la plaque est là");

  // Outlook
  for (const [name, ua, re] of [["Android", ANDROID, /^intent:.*package=com\.microsoft\.office\.outlook/], ["iPhone", IPHONE, /^ms-outlook:\/\/compose/]]) {
    const o = await device(browser, site, { userAgent: ua });
    await o.page.tap("#homeReport");
    await o.page.tap("#openMail");
    const [link = ""] = await o.page.evaluate(() => window.__sorties);
    t.ok(re.test(link), `${name} : lien Outlook`, link.slice(0, 120));
    t.ok(/Secteur Centre/.test(decodeURIComponent(link).normalize("NFKD")), `${name} : rapport dans le message`);
    if (name === "Android") {
      await o.page.goto(`${site.url}?splash=off&outlook=echec#rapport`);
      await o.page.waitForSelector("#sendFallback:not([hidden])");
      t.ok(await o.page.isVisible("#fallbackMailto"), "Android : Outlook non ouvert, autres voies proposées");
      await o.page.tap("#fallbackMailto");
      const l = await o.page.evaluate(() => window.__sorties);
      t.ok(/^mailto:/.test(l[0]), "Android : autre messagerie", l);
    }
    t.ok(!o.errors.length, `${name} : aucune erreur JavaScript`, o.errors);
  }
  t.ok(!g.errors.length && !r.errors.length, "aucune erreur JavaScript", [...g.errors, ...r.errors]);
});
