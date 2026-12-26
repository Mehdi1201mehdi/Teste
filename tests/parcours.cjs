// Le parcours complet d'une tournée, au doigt, sur téléphone.
const { run, device, saved } = require("./outils.cjs");
run("Parcours d'une tournée", async ({ t, site, browser }) => {
  const { page: p, errors, state } = await device(browser, site, { seed: null });
  const vis = (s) => p.locator(s).first().isVisible();
  t.ok(/Prêt pour la tournée/.test(await p.textContent(".hero__title")), "accueil vide : message de départ");
  t.ok(await vis(".steps"), "accueil vide : le déroulé est affiché");
  t.ok(!(await vis("#homeReport")), "accueil vide : pas d'envoi proposé");

  // Un dépôt
  await p.tap("#homeNew");
  t.ok(await vis("#streetInput"), "un appui ouvre la saisie");
  t.ok((await p.getAttribute("#stageNext", "aria-disabled")) === "true", "suite bloquée sans rue");
  await p.fill("#streetInput", "jules barni");
  await p.tap("#streetSuggest .sug");
  t.ok((await vis(".plate")) && !(await vis("#streetInput")), "la plaque remplace la recherche");
  t.ok(/Jules Barni/.test(await p.textContent("#placeStreet")), "plaque : nom de la rue");
  await p.fill("#numeroRue", "8");
  await p.tap('#precField [data-key="devant"]');
  await p.tap("#stageNext");
  t.ok(!(await vis("#territory")), "étape Déchets : la carte laisse la place");
  await p.tap('#frequentWaste .pick >> text="Matelas"');
  await p.tap("#catTabs .wasteFam");
  t.ok((await p.locator("#catWaste .pick").count()) > 0, "famille ouverte");
  await p.tap('#catWaste .pick >> text="Fauteuil"');
  await p.fill("#wasteInput", "chaise longue bleue");
  await p.tap("#addWaste");
  t.ok((await p.locator("#wasteChips .chip").count()) === 3, "trois déchets constatés");
  await p.tap("#wasteChips .chip >> nth=1");
  await p.waitForTimeout(250);
  t.ok((await p.locator("#wasteChips .chip").count()) === 2, "déchet retiré");
  await p.tap("#stageNext");
  await p.waitForTimeout(600);
  let s = await state();
  t.ok(s.bps.length === 1 && s.bps[0].numero === "8" && s.bps[0].createdAt, "bon enregistré avec son heure réelle", s.bps);
  t.ok((await vis("#savedFlash")) && (await vis("#streetInput")), "prêt pour le suivant");
  await p.tap(".toastAction");
  await p.waitForTimeout(300);
  s = await state();
  t.ok(s.bps.length === 0 && s.current.wastes.length === 2, "annuler rend la saisie");
  await p.tap("#stageNext");
  await p.waitForTimeout(600);

  // Changer de rue, même adresse, doublon signalé
  await p.fill("#streetInput", "gresset");
  await p.tap("#streetSuggest .sug");
  await p.tap("#changeStreet");
  t.ok((await vis("#streetInput")) && (await p.inputValue("#streetInput")) === "", "changer de rue : recherche vide");
  await p.tap("#duplicateLast");
  t.ok(/Jules Barni/.test(await p.textContent("#placeStreet")), "même adresse que le précédent");
  if ((await state()).stage !== 2) await p.tap("#stageNext");
  await p.tap('#frequentWaste .pick >> text="Matelas"');
  t.ok(await vis("#dupNote"), "doublon signalé");
  await p.tap("#stageNext");
  await p.waitForTimeout(600);
  t.ok((await state()).bps.length === 2, "deuxième bon");

  // Accueil
  await p.tap('[data-nav][data-view-target="accueil"]');
  t.ok((await p.textContent("[data-r=count]")) === "2", "accueil : compte du jour");
  t.ok((await p.locator("#homeMap .is-on").count()) >= 1, "secteur allumé");
  t.ok((await p.locator("#homeRecent li").count()) === 2, "derniers dépôts");
  t.ok((await p.locator("#homeMap .dot").count()) === 2, "carte : un repère par dépôt");
  t.ok((await p.locator("#homeMap .dot.is-new").count()) >= 1, "carte : les nouveaux dépôts se marquent");
  await p.tap("#homeMap .sec.is-on .sec__land");
  t.ok((await vis("#bpList .ticket")) && (await p.getAttribute(".rpTabs [data-rp-tab=bons]", "aria-pressed")) === "true", "toucher un secteur ouvre ses bons");
  await p.tap("[data-nav][data-view-target=accueil]");
  t.ok((await p.locator("#viewAccueil .secChip").count()) === 5, "accueil : le nombre de dépôts des cinq secteurs");
  await p.tap("#viewAccueil .secChip.is-on");
  t.ok(await vis("#bpList .ticket"), "toucher le nombre d'un secteur ouvre ses bons");

  // Bons : détails, dupliquer, supprimer, annuler, modifier
  await p.tap("#bp-0 .ticketMore");
  t.ok(await vis("#bp-0-details"), "détails dépliés");
  await p.tap('#bp-0 [data-action="duplicate"]');
  t.ok((await state()).bps.length === 3, "dupliqué");
  await p.tap("#bp-1 .ticketMore");
  await p.tap('#bp-1 [data-action="delete"]');
  await p.waitForTimeout(500);
  t.ok((await state()).bps.length === 2, "supprimé");
  await p.tap(".toastAction");
  t.ok((await state()).bps.length === 3, "suppression annulée");
  await p.tap('#bp-0 [data-action="edit"]');
  t.ok(/Modification du bon/.test(await p.textContent("#composerEyebrow")) && (await p.inputValue("#numeroRue")) === "8", "modification : saisie rétablie");
  await p.fill("#numeroRue", "10");
  await p.tap("#stageNext");
  await p.tap("#stageNext");
  await p.waitForTimeout(600);
  s = await state();
  t.ok(s.bps.length === 3 && s.bps[0].numero === "10" && s.bps[0].updatedAt, "bon mis à jour");

  // Brouillon repris depuis l'Accueil
  await p.fill("#streetInput", "gresset");
  await p.tap("#streetSuggest .sug");
  await p.tap('[data-nav][data-view-target="accueil"]');
  t.ok(/Reprendre la saisie/.test(await p.textContent("#homeNew")), "l'accueil propose de reprendre la saisie");
  await p.tap("#homeNew");
  t.ok(/Gresset/.test(await p.textContent("#placeStreet")), "saisie reprise");
  await p.tap('[data-nav][data-view-target="accueil"]');

  // Envoi
  await p.tap("#homeReport");
  t.ok(await vis("#mail"), "« Envoyer le rapport » ouvre le message");
  await p.fill("#mailTo", "pas une adresse");
  await p.tap("#openMail");
  t.ok((await p.evaluate(() => window.__sorties.length)) === 0 && (await vis("#mailToNote")), "adresse fausse : envoi retenu");
  await p.fill("#mailTo", "service@exemple.fr");
  await p.tap("#openMail");
  const out = await p.evaluate(() => window.__sorties);
  t.ok(out.length === 1 && decodeURIComponent(out[0]).includes("service@exemple.fr"), "messagerie ouverte", out);
  t.ok(await vis("#sentAsk"), "au retour : « Le message est parti ? »");
  await p.waitForTimeout(3200); // repli « messagerie non ouverte » (page restée visible)
  if (await vis("#sendFallback")) t.ok(!(await vis("#sentAsk")), "messagerie non ouverte : rien n'est présumé envoyé");
  await p.tap("#openMail");
  await p.tap("#sentNo");
  t.ok(!(await vis("#sentAsk")) && (await state()).bps.length === 3, "« Pas encore » ne touche à rien");
  await p.tap("#openMail");
  await p.tap("#sentYes");
  t.ok(!(await vis("#confirmCheckRow")), "pas de case à recocher");
  await p.tap("#confirmOk");
  await p.waitForTimeout(250);
  t.ok((await state()).bps.length === 0, "tournée clôturée");
  await p.tap(".toastAction");
  s = await state();
  t.ok(s.bps.length === 3 && s.mailTo === "service@exemple.fr", "clôture annulée : les bons reviennent");

  // Clôture depuis « Fin de tournée » : case obligatoire
  await p.tap("#homeReport");
  await p.tap("#clearAllBps");
  t.ok(await p.isDisabled("#confirmOk"), "clôture directe : case obligatoire");
  await p.check("#confirmCheck");
  await p.tap("#confirmOk");
  await p.waitForTimeout(250);
  s = await state();
  t.ok(s.bps.length === 0 && /Gresset/.test(s.current.rue?.rue || ""), "clôturé, la saisie en cours est gardée");

  // Appui maintenu : un appui bref ne clôture pas, un appui long oui
  const h = await device(browser, site);
  await h.page.tap("#homeReport");
  const box = async () => { await h.page.locator("#clearAllBps").scrollIntoViewIfNeeded(); const r = await h.page.locator("#clearAllBps").boundingBox(); await h.page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); };
  await box();
  await h.page.mouse.down();
  await h.page.waitForTimeout(500);
  await h.page.mouse.up();
  t.ok((await h.state()).bps.length === 4 && (await h.page.isVisible("#confirmOk")), "appui bref : la confirmation habituelle");
  await h.page.keyboard.press("Escape");
  await box();
  await h.page.mouse.down();
  await h.page.waitForTimeout(1400);
  await h.page.mouse.up();
  t.ok((await h.state()).bps.length === 0 && !(await h.page.isVisible("#confirmOk")), "appui maintenu : clôturé sans autre question");
  await h.page.click(".toastAction");
  t.ok((await h.state()).bps.length === 4, "appui maintenu : annulable");
  t.ok(!h.errors.length, "appui maintenu : aucune erreur JavaScript", h.errors);

  // Bon ouvert en modification puis clôture : pas de modification fantôme
  const e = await device(browser, site, { seed: saved() });
  await e.page.tap('#homeRecent [data-act="edit"]');
  await e.page.tap('[data-nav][data-view-target="rapport"]');
  await e.page.tap("#clearAllBps");
  await e.page.check("#confirmCheck");
  await e.page.tap("#confirmOk");
  await e.page.waitForTimeout(250);
  const es = await e.state();
  t.ok(es.bps.length === 0 && es.editing == null && !es.current.rue, "clôture pendant une modification : saisie propre", es.current);
  t.ok(!errors.length && !e.errors.length, "aucune erreur JavaScript", [...errors, ...e.errors]);
});
