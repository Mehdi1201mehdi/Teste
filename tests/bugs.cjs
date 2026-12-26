// Un cas par bug corrigé en 11.0.1 : chacun échoue sur la 11.0.0.
const { run, device, saved, BONS } = require("./outils.cjs");
run("Bugs corrigés", async ({ t, site, browser }) => {
  const PC = { w: 1440, h: 900 };
  const vide = saved().current;
  const cas = {
    // Dupliquer un bon placé avant celui qu'on modifie
    "dupliquer pendant une modification": async (d) => {
      await modifier(d, 2);
      await d.open("#rapport");
      await details(d, 0, "duplicate");
      await terminer(d, "77");
      const { bps } = await d.state();
      t.ok(bps.length === 5 && bps.find((b) => b.id === "c").numero === "77" && bps[2].numero === "4", "dupliquer pendant une modification : le bon modifié est le bon", bps.map((b) => `${b.id} ${b.numero}`));
    },
    // Supprimer puis annuler un bon placé avant celui qu'on modifie
    "annuler une suppression": async (d) => {
      await modifier(d, 2);
      await d.open("#rapport");
      await details(d, 0, "delete");
      await d.page.waitForTimeout(400);
      if (await d.page.isVisible("#confirmOk")) await d.page.click("#confirmOk");
      await d.page.click(".toastAction");
      await terminer(d, "77");
      const { bps } = await d.state();
      t.ok(bps.length === 4 && bps.find((b) => b.id === "c").numero === "77" && bps.find((b) => b.id === "b").numero === "4", "annuler une suppression : aucun autre bon écrasé", bps.map((b) => `${b.id} ${b.numero}`));
    },
    // Un dépôt commencé survit à la correction d'un autre bon
    "saisie mise de côté": async (d) => {
      await modifier(d, 1);
      t.ok((await d.state()).current.rue.rue === "Rue de Castille", "correction ouverte");
      await terminer(d, "5");
      const s = await d.state();
      t.ok(s.current.rue?.rue === "Rue Gresset" && s.current.wastes[0] === "Pneu" && s.bps[1].numero === "5", "corriger un bon ne perd plus le dépôt commencé", s.current);
    },
    "saisie rendue à l'annulation": async (d) => {
      await modifier(d, 1);
      await d.page.click("#cancelEdit");
      if (await d.page.isVisible("#confirmOk")) await d.page.click("#confirmOk");
      await d.page.waitForTimeout(300);
      t.ok((await d.state()).current.rue?.rue === "Rue Gresset", "annuler la correction rend le dépôt commencé", (await d.state()).current);
    },
    // Enregistrer puis changer d'écran aussitôt
    "changement d'écran": async (d) => {
      await d.open("#terrain-2");
      await d.page.click("#stageNext");
      await d.page.click('[data-nav][data-view-target="rapport"]');
      await d.page.waitForTimeout(900);
      t.ok((await d.state()).view === "rapport", "on n'est plus ramené au Terrain après avoir changé d'écran", (await d.state()).view);
    },
    // Ouvrir puis fermer la retouche sans rien changer
    "retouche sans changement": async (d) => {
      await d.open("#rapport");
      await d.page.click("#editMail");
      await d.page.click("#editMail");
      t.ok((await d.state()).mailCustom === "", "texte non modifié : le rapport continue de se mettre à jour");
      await d.page.click("#editMail");
      await d.page.click("#mail");
      await d.page.keyboard.press("Control+End");
      await d.page.keyboard.type(" Merci.");
      t.ok(/Merci\./.test((await d.state()).mailCustom), "retouche gardée à chaque frappe, sans attendre « Terminé »");
    },
    // Deux onglets : chacun garde son écran
    "deux onglets": async (d) => {
      await d.open("#accueil");
      const autre = await d.ctx.newPage();
      await autre.goto(`${site.url}?splash=off#rapport`);
      await autre.waitForSelector("#bpList .ticket");
      await d.page.click('[data-nav][data-view-target="terrain"]');
      await autre.waitForTimeout(400);
      await autre.evaluate(() => document.querySelector("#gpsToggle").click());
      const e = await autre.evaluate((k) => [document.documentElement.dataset.view, JSON.parse(localStorage.getItem(k)).view], "brigade_verte_amiens_v3_pro");
      t.ok(e[0] === "rapport" && e[1] === "rapport", "un onglet ne change plus l'écran de l'autre", e);
    },
    // Numéro cité dans une précision libre
    "numéro d'une précision": async (d) => {
      await d.open("#rapport");
      const m = (await d.page.innerText("#mail")).replace(/\u00a0/g, " ");
      t.ok(!/12, rue Gresset/.test(m) && /derrière le n° ?12/.test(m), "« derrière le n°12 » n'est plus pris pour l'adresse", m);
    },
    // Mots dans le désordre
    recherche: async (d) => {
      await d.open("#terrain-1");
      await d.page.fill("#streetInput", "barni jules");
      await d.page.waitForTimeout(250);
      t.ok(/Jules Barni/.test(await d.page.textContent("#streetSuggest")), "« barni jules » trouve la rue Jules Barni");
    },
    // Sélecteur de secteur, nom du secteur, service d'adresses
    secteur: async (d) => {
      const demandes = [];
      let type = "housenumber";
      await d.ctx.route(/geocodage\/search|api-adresse/, (r) => {
        demandes.push(new URL(r.request().url()).host);
        return r.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { features: [{ geometry: { coordinates: [2.2628, 49.8955] }, properties: { type, score: 0.95 } }] } });
      });
      await d.open("#terrain-1");
      await d.page.fill("#streetInput", "jules barni");
      await d.page.click("#streetSuggest .sug");
      await d.page.click("#sectorTag");
      await d.page.click("#changeStreet");
      await d.page.fill("#streetInput", "jules barni");
      await d.page.click("#streetSuggest .sug");
      t.ok(await d.page.isHidden("#sectorPicker"), "le choix du secteur se referme avec la nouvelle rue");
      await d.page.fill("#numeroRue", "8");
      await d.page.waitForTimeout(1500);
      const s = (await d.state()).current.secteur;
      const msg = await d.page.textContent("#toast");
      t.ok(demandes[0] === "data.geopf.fr", "numéro vérifié auprès du service IGN en activité", demandes);
      t.ok(s !== "EST" && /selon|après le numéro : [A-Z][a-z]+\./.test(msg), "secteur ajusté, écrit normalement", [s, msg]);
      type = "street"; // numéro inconnu : le service renvoie le milieu de la rue
      await d.page.click("#changeStreet");
      await d.page.fill("#streetInput", "gresset");
      await d.page.click("#streetSuggest .sug");
      await d.page.fill("#numeroRue", "999");
      await d.page.waitForTimeout(1500);
      t.ok((await d.state()).current.secteur === "CENTRE", "numéro inconnu : le secteur de la rue est gardé");
    },
    // Tournée clôturée avec l'aide d'envoi ouverte
    "clôture": async (d) => {
      await d.open("#rapport");
      await d.page.evaluate(() => (document.querySelector("#sendFallback").hidden = false));
      await d.page.click("#clearAllBps");
      await d.page.click("#confirmCheckRow");
      await d.page.click("#confirmOk");
      await d.page.waitForTimeout(300);
      t.ok((await d.state()).bps.length === 0 && (await d.page.evaluate(() => document.querySelector("#sendFallback").hidden)), "clôture : l'aide d'envoi disparaît");
    },
    // Férié d'hier reporté à aujourd'hui (Noël 2026 : vendredi ; commune : samedi)
    "report du lendemain": async (d) => {
      await d.page.clock.setFixedTime(new Date("2026-12-26T09:00:00"));
      await d.ctx.route(/\/api\/collecte/, (r) => r.fulfill({ json: { rows: [{ n: "", x: "", voie: "LONGUEAU - COMMUNE", ville: "LONGUEAU", om: "Vendredi", tri: "Mardi" }] }, headers: { "access-control-allow-origin": "*" } }));
      await d.open("&x=1#collecte");
      await d.page.fill("#colInput", "longueau");
      await d.page.click(".sugCommune");
      await d.page.waitForTimeout(500);
      const om = await d.page.innerText(".colStream--om");
      t.ok(/aujourd'hui/i.test(om) && /Reporté/i.test(om), "collecte d'hier fériée : passage annoncé aujourd'hui", om);
    },
    // /suivi/ : numéros hors connexion, date locale, filtre, avis de stockage
    suivi: async (d) => {
      const p = d.page;
      await p.clock.setFixedTime(new Date("2026-07-11T00:30:00"));
      await p.goto(`${site.url}suivi/`);
      await p.click(".sector-card >> nth=0");
      await p.fill("#streetFilter", "jules barni");
      if (!(await p.locator(".st-row").count())) await p.goBack();
      await p.goto(`${site.url}suivi/`);
      await p.fill("#globalSearch", "jules barni");
      await p.click(".sug-item");
      await p.waitForTimeout(400);
      t.ok((await p.locator(".num").count()) > 50, "suivi : numéros de la rue affichés sans réseau", await p.locator(".num").count());
      await p.evaluate(() => { const a = document.querySelector("#agentInput"); a.value = "Équipe 2"; a.dispatchEvent(new Event("input")); });
      await p.waitForTimeout(400);
      t.ok(!(await p.evaluate(() => localStorage.getItem("brigade-suivi-v1"))).includes("Barni"), "suivi : une rue seulement ouverte n'encombre pas le téléphone");
      await p.click(".num-face >> nth=0");
      const cle = await p.evaluate(() => JSON.parse(localStorage.getItem("brigade-suivi-v1")).date);
      t.ok(cle === "2026-07-11", "suivi : date du jour juste après minuit", cle);
      await p.fill(".manual-inp", "26bis");
      const n = await p.locator(".num").count();
      await p.click(".manual-btn");
      t.ok((await p.locator(".num").count()) === n, "suivi : « 26bis » et « 26 bis » sont le même numéro");
      await p.fill("#streetNote", "Travaux");
      await p.reload();
      await p.waitForSelector(".sector-card");
      t.ok(/Travaux/.test(await p.evaluate(() => localStorage.getItem("brigade-suivi-v1"))), "suivi : note gardée même si la page se ferme aussitôt");
      await p.click(".sector-card >> nth=0");
      await p.fill("#streetFilter", "rue");
      const filtre = await p.locator(".st-row").count();
      await p.click(".st-row >> nth=0");
      await p.click("#backStreet");
      await p.waitForTimeout(300);
      t.ok((await p.locator(".st-row").count()) === filtre, "suivi : le filtre affiché s'applique encore au retour");
    },
  };
  const encours = { ...vide, rue: { rue: "Rue Gresset", lat: 49.893887, lon: 2.294231, secteur: "CENTRE" }, secteur: "CENTRE", numero: "3", wastes: ["Pneu"] };
  const seeds = {
    "saisie mise de côté": saved({ current: encours }),
    "saisie rendue à l'annulation": saved({ current: encours }),
    "changement d'écran": saved({ current: encours, view: "terrain", stage: 2 }),
    "numéro d'une précision": saved({ bps: [{ ...BONS[3], precisions: ["derrière le n°12"] }] }),
  };
  const modifier = async (d, i) => {
    await d.open("#rapport");
    await d.page.click(`#bp-${i} > [data-action=edit]`);
    await d.page.waitForTimeout(250);
  };
  const details = async (d, i, action) => {
    await d.page.click(`#bp-${i} [data-action=details]`);
    await d.page.click(`#bp-${i} [data-action=${action}]`);
  };
  const terminer = async (d, numero) => {
    await d.page.click('[data-nav][data-view-target="terrain"]');
    if ((await d.state()).stage !== 1) await d.page.evaluate(() => (location.hash = "#terrain-1"));
    await d.page.fill("#numeroRue", numero);
    await d.page.click("#stageNext");
    await d.page.click("#stageNext");
    await d.page.waitForTimeout(700);
  };
  const file = Object.entries(cas).filter(([n]) => !process.env.CAS || n.includes(process.env.CAS));
  // Quatre à la fois : assez pour aller vite, pas assez pour fausser les délais.
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let c; (c = file.shift()); ) {
      const d = await device(browser, site, { ...PC, seed: seeds[c[0]] || saved() });
      try {
        await c[1](d);
      } catch (e) {
        t.ok(false, c[0], String(e.message).slice(0, 260));
      }
      t.ok(!d.errors.length, `${c[0]} : aucune erreur JavaScript`, d.errors);
      await d.ctx.close();
    }
  }));
});
