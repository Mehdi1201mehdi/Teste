// Outils communs : serveur statique local, navigateur, tournée d'exemple.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const KEY = "brigade_verte_amiens_v3_pro";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".geojson": "application/json", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".png": "image/png" };

/** Sert un dossier ; `site.root` peut changer en cours de test (mise à jour en ligne). */
function serve(root) {
  const site = { root, requests: 0 };
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]).replace(/^\/Teste/, "");
    if (p.endsWith("/")) p += "index.html";
    const f = path.join(site.root, p);
    site.requests++;
    if (!f.startsWith(site.root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  // Sous /Teste/, comme sur GitHub Pages.
  return new Promise((ok) => server.listen(0, () => ok(Object.assign(site, { url: `http://localhost:${server.address().port}/Teste/`, close: () => server.close() }))));
}

const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const BONS = [
  { id: "a", rue: "Rue Jules Barni", numero: "8", secteur: "EST", wastes: ["Matelas", "Canapé"], precisions: ["À l'angle de"] },
  { id: "b", rue: "Rue de Castille", numero: "4", secteur: "CENTRE", wastes: ["Palette"], precisions: ["Devant le n°4"] },
  { id: "c", rue: "Rue du Professeur Christian Cabrol", numero: "76", secteur: "SUD", wastes: ["Tapis", "Table", "Sac OM"], precisions: ["Au pied du PAV"] },
  { id: "d", rue: "Rue Gresset", numero: "", secteur: "CENTRE", wastes: ["Gravats"], precisions: ["Sur le trottoir"] },
].map((b, i) => ({ ...b, createdAt: new Date(Date.now() - (5 - i) * 60e3).toISOString() }));
const saved = (over = {}) => ({ version: 4, date: iso(), dateDay: iso(), view: "accueil", stage: 1, current: { rue: null, numero: "", secteur: null, secteurAuto: true, precisions: [], precisionCustom: "", wastes: [] }, editing: null, mailCustom: "", mailTo: "", gps: true, wasteFreq: {}, bps: BONS, ...over });

async function launch() {
  return chromium.launch();
}

/** Nouvel appareil : contexte isolé, réseau extérieur coupé, erreurs JavaScript collectées. */
async function device(browser, site, { w = 390, h = 844, seed = saved(), ...opts } = {}) {
  const touch = w < 1024;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, locale: "fr-FR", timezoneId: "Europe/Paris", ...opts });
  await ctx.route((u) => u.hostname !== "localhost", (r) => r.abort());
  await ctx.addInitScript(([key, data]) => {
    window.__sorties = [];
    window.__bvNavigate = (u) => window.__sorties.push(u);
    if (localStorage.getItem("__pret")) return;
    localStorage.setItem("__pret", "1");
    if (data) localStorage.setItem(key, JSON.stringify(data));
  }, [KEY, seed]);
  const errors = [];
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => errors.push(e.message));
  const open = async (hash = "") => {
    await page.goto(`${site.url}?splash=off${hash}`);
    await page.waitForFunction(() => document.querySelector("#viewAccueil [data-view-target=terrain]") && document.querySelector("#frequentWaste .pick"));
    await page.waitForTimeout(250);
  };
  await open();
  const state = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  return { ctx, page, errors, open, state };
}

/** Petit registre de vérifications. */
function suite(name) {
  let bad = 0;
  let n = 0;
  return {
    ok(cond, label, extra) {
      n++;
      if (cond) return;
      bad++;
      console.log(`  ✗ ${label}${extra !== undefined ? ` → ${JSON.stringify(extra)}` : ""}`);
    },
    end() {
      console.log(`${bad ? "ÉCHEC" : "OK   "} ${name} : ${n - bad}/${n}`);
      process.exitCode = bad ? 1 : 0;
    },
  };
}

/** Lance un test : `node tests/x.cjs [dossier du site]`. */
async function run(name, fn) {
  const root = path.resolve(process.argv[2] || path.join(__dirname, "../brigade-verte-v3"));
  const t = suite(name);
  const site = await serve(root);
  const browser = await launch();
  try {
    await fn({ t, site, browser, root });
  } catch (e) {
    t.ok(false, "exception", String(e.message).slice(0, 400));
  }
  await browser.close();
  site.close();
  t.end();
}

module.exports = { run, device, serve, saved, iso, BONS, KEY };
