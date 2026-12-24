// Build de publication (GitHub Pages, Cloudflare Pages) : tout le JavaScript en
// un fichier, tout le CSS en un fichier, minifiés, et une version de cache liée
// au contenu. Modifie brigade-verte-v3/ SUR PLACE : à lancer sur une copie de
// travail jetable (le serveur de déploiement), jamais avant un commit.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] || "brigade-verte-v3";
const at = (p) => join(root, p);
const read = (p) => readFileSync(at(p), "utf8");
const esbuild = (...args) => execFileSync("npx", ["--yes", "esbuild@0.25.0", ...args], { stdio: ["ignore", "inherit", "inherit"] });
const check = (ok, msg) => {
  if (!ok) throw new Error(`Build interrompu : ${msg}`);
};

let html = read("index.html");
let sw = read("service-worker.js");

/* ─── CSS : dans l'ordre exact des <link> de index.html ─── */
const links = [...html.matchAll(/<link rel="stylesheet" href="(css\/[^"]+)">\n?/g)];
check(links.length > 1, "aucune feuille de style trouvée dans index.html");
// Leaflet est dans css/vendor/ : ses images relatives ne sont pas utilisées (marqueurs maison).
writeFileSync(at("css/app.css"), links.map((m) => read(m[1])).join("\n"));
esbuild(at("css/app.css"), "--minify", `--outfile=${at("css/app.css")}`, "--allow-overwrite");
html = html.replace(links[0][0], '<link rel="stylesheet" href="css/app.css">\n');
links.slice(1).forEach((m) => (html = html.replace(m[0], "")));

/* ─── JavaScript : app.js et tous ses modules ─── */
esbuild(at("js/app.js"), "--bundle", "--minify", "--format=esm", "--target=es2020", `--outfile=${at("js/app.js")}`, "--allow-overwrite");
readdirSync(at("js")).filter((f) => f.endsWith(".js") && f !== "app.js").forEach((f) => rmSync(at(`js/${f}`)));
// tokens.css reste publié : la page suivi/ s'en sert.
readdirSync(at("css")).filter((f) => f.endsWith(".css") && !["app.css", "tokens.css"].includes(f)).forEach((f) => rmSync(at(`css/${f}`)));
rmSync(at("css/vendor"), { recursive: true });

/* ─── Service worker : liste des fichiers réellement publiés, version = contenu ─── */
let listed = false;
sw = sw.replace(/const SHELL_ASSETS = \[([\s\S]*?)\];/, (_, body) => {
  const keep = body.split("\n").map((l) => l.trim()).filter((l) => l && !/"\.\/(css|js)\//.test(l));
  listed = true;
  return `const SHELL_ASSETS = [\n${['"./css/app.css",', '"./css/tokens.css",', '"./js/vendor/leaflet.js",', '"./js/app.js",', ...keep].join("\n")}\n];`;
});
check(listed, "liste SHELL_ASSETS introuvable");
writeFileSync(at("index.html"), html);

const files = (dir) => readdirSync(at(dir) , { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
const hash = createHash("sha256");
files(".").filter((f) => f !== "service-worker.js" && !f.endsWith(".md")).sort().forEach((f) => hash.update(f).update(readFileSync(at(f))));
sw = sw.replace(/const VERSION = "([^"-]*)[^"]*"/, (_, v) => `const VERSION = "${v}-${hash.digest("hex").slice(0, 10)}"`);
writeFileSync(at("service-worker.js"), sw);
esbuild(at("service-worker.js"), "--minify", `--outfile=${at("service-worker.js")}`, "--allow-overwrite");

// Un seul fichier manquant empêcherait l'installation hors connexion.
for (const [, url] of sw.matchAll(/"\.\/([^"]*)"/g)) {
  if (!/\.\w+$/.test(url)) continue;
  check(statSync(at(url), { throwIfNoEntry: false }), `${url} est dans le cache hors ligne mais n'existe pas`);
}
console.log(`Build prêt dans ${root}/ : ${sw.match(/const VERSION = "([^"]*)"/)[1]}`);
