// La maquette : Amiens posée sur une table, un bloc par secteur (contours
// officiels embarqués), vue de trois quarts. Un secteur qui a des dépôts se
// soulève et prend sa couleur ; chaque dépôt est un cube, posé à la position
// réelle de sa rue. Toucher un secteur ouvre ses bons.
//
// SVG calculé ici, sans bibliothèque 3D : projection parallèle, faces visibles
// ombrées selon leur orientation, blocs peints de l'arrière vers l'avant.

import { secteursData } from "./sectors.js";
import { getStreets } from "./streets.js";
import { esc, plural } from "./utils.js";

const WIDTH = 320; // largeur du dessin (unités SVG)
const TURN = (24 * Math.PI) / 180; // rotation du plan sur la table
const SQUASH = 0.53; // plongée : la profondeur est écrasée
const LONGITUDE = Math.cos((49.9 * Math.PI) / 180); // un degré de longitude est plus court qu'un degré de latitude
const LOW = 7; // hauteur d'un secteur sans dépôt
const HIGH = 17; // hauteur d'un secteur relevé
const SOIL = [5, 5]; // couches du socle, de haut en bas
const CUBE = 10;
const SIGN = 25; // hauteur du panneau au-dessus du secteur

const [COS, SIN] = [Math.cos(TURN), Math.sin(TURN)];
const plane = (lon, lat) => [lon * LONGITUDE * COS + lat * SIN, (lon * LONGITUDE * SIN - lat * COS) * SQUASH];
const f = (n) => n.toFixed(1);
const poly = (pts) => "M" + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join("L") + "Z";

/** Aire signée et centre de gravité d'un contour (formule des lacets). */
function centroid(ring) {
  let a = 0;
  let x = 0;
  let y = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const k = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    a += k;
    x += (ring[j][0] + ring[i][0]) * k;
    y += (ring[j][1] + ring[i][1]) * k;
  }
  return { x: x / (3 * a), y: y / (3 * a), area: a / 2 };
}

const inside = ([px, py], rings) =>
  rings.some((ring) => {
    let hit = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [[x, y], [X, Y]] = [ring[i], ring[j]];
      if (y > py !== Y > py && px < ((X - x) * (py - y)) / (Y - y) + x) hit = !hit;
    }
    return hit;
  });

/** Arêtes tournées vers nous, avec leur ombre et le secteur voisin (null : bord de la ville). */
function frontEdges(block, all) {
  const edges = [];
  for (const ring of block.rings) {
    const at = (i) => ring[(i + ring.length) % ring.length];
    ring.forEach(([x, y], i) => {
      const [X, Y] = at(i + 1);
      if (X >= x) return; // contour horaire : seules ces arêtes nous font face
      const len = Math.hypot(X - x, Y - y);
      const mid = [(x + X) / 2, (y + Y) / 2];
      const out = [(Y - y) / len, (x - X) / len];
      const next = all.find((o) => o !== block && [1, 3].some((d) => inside([mid[0] + out[0] * d, mid[1] + out[1] * d], o.rings)));
      // Ombre selon l'allure générale du bord, pas selon chaque dentelure.
      let a = i;
      let b = i + 1;
      for (let run = len; run < 48 && b - a < ring.length; a--, b++) run += Math.hypot(at(a)[0] - at(a - 1)[0], at(a)[1] - at(a - 1)[1]) + Math.hypot(at(b + 1)[0] - at(b)[0], at(b + 1)[1] - at(b)[1]);
      edges.push({ x, y, X, Y, next: next?.s || null, lit: at(b)[1] < at(a)[1] });
    });
  }
  return edges;
}

/** Parois de `edges` entre deux hauteurs (`from` peut dépendre du voisin). */
function walls(edges, from, to) {
  const side = { left: "", right: "" };
  for (const { x, y, X, Y, next, lit } of edges) {
    const low = from(next);
    if (low < to) side[lit ? "left" : "right"] += poly([[x, y - low], [X, Y - low], [X, Y - to], [x, y - to]]);
  }
  return side;
}

let model = null; // { h, place, blocks } calculé une seule fois

async function buildModel() {
  if (model) return model;
  const geo = await secteursData();
  if (!geo) return null;
  const raw = geo.features.map((feat) => ({
    s: feat.properties.secteur,
    rings: (feat.geometry.type === "Polygon" ? [feat.geometry.coordinates] : feat.geometry.coordinates).map((p) => p[0].map(([lon, lat]) => plane(lon, lat))),
  }));
  const pts = raw.flatMap((r) => r.rings.flat());
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const k = WIDTH / (Math.max(...xs) - x0);
  const fit = ([x, y]) => [(x - x0) * k, (y - y0) * k];
  const blocks = raw.map(({ s, rings }) => {
    const fitted = rings.map((ring) => {
      const r = ring.map(fit);
      return centroid(r).area < 0 ? r.reverse() : r; // toujours dans le sens horaire à l'écran
    });
    const main = fitted.map(centroid).sort((a, b) => b.area - a.area)[0];
    return { s, x: main.x, y: main.y, rings: fitted };
  });
  for (const b of blocks) {
    b.edges = frontEdges(b, blocks);
    const rim = b.edges.filter((e) => !e.next);
    b.soil = SOIL.map((h, i) => {
      const top = -SOIL.slice(0, i).reduce((sum, v) => sum + v, 0);
      return walls(rim, () => top - h, top);
    });
  }
  blocks.sort((a, b) => a.y - b.y); // de l'arrière vers l'avant
  model = { h: (Math.max(...ys) - y0) * k, place: (lon, lat) => fit(plane(lon, lat)), blocks };
  return model;
}

/** Trois faces d'un cube posé en (0, 0). */
const CUBE_FACES = (() => {
  const [ux, uy] = [COS * CUBE, SIN * SQUASH * CUBE];
  const [vx, vy] = [-SIN * CUBE, COS * SQUASH * CUBE];
  const at = (a, b, h) => [a * ux + b * vx, a * uy + b * vy - h];
  const q = 0.5;
  return {
    top: poly([at(-q, -q, CUBE), at(q, -q, CUBE), at(q, q, CUBE), at(-q, q, CUBE)]),
    front: poly([at(-q, q, 0), at(q, q, 0), at(q, q, CUBE), at(-q, q, CUBE)]),
    side: poly([at(q, -q, 0), at(q, q, 0), at(q, q, CUBE), at(q, -q, CUBE)]),
  };
})();

/**
 * @param {{s:string,title:string,n:number}[]} counts
 * @param {{id:string,rue:string,secteur:string}[]} bps
 * @param {Set<string>} fresh  bons à faire tomber sur la maquette
 * @returns {Promise<string>} SVG ("" si les contours manquent)
 */
export async function sectorMapSvg(counts, bps = [], fresh = new Set()) {
  const m = await buildModel();
  if (!m) return "";
  const of = new Map(counts.map((c) => [c.s, c]));
  const streets = new Map(getStreets().map((r) => [r.rue, r]));

  // Cubes : une rue sans position connue n'en a pas (le nombre reste juste).
  const piles = new Map();
  const cubes = bps
    .map((bp) => {
      const r = streets.get(bp.rue);
      if (!r || !Number.isFinite(r.lon) || !of.has(bp.secteur)) return null;
      const [x, y] = m.place(r.lon, r.lat);
      const level = Math.min(piles.get(bp.rue) || 0, 5);
      piles.set(bp.rue, level + 1);
      return { s: bp.secteur, x, y, h: HIGH + level * CUBE, isNew: fresh.has(bp.id) };
    })
    .filter(Boolean)
    .sort((a, b) => a.y - b.y || a.h - b.h);

  const height = (sector) => (of.get(sector)?.n ? HIGH : LOW);
  const lift = (rings, h) => rings.map((r) => poly(r.map(([x, y]) => [x, y - h]))).join("");
  const depth = SOIL.reduce((sum, h) => sum + h, 0);
  const ground = m.blocks.map((b) => `<path class="mq-shadow" d="${lift(b.rings, -depth)}"/>`).join("");
  const soil = m.blocks.map((b) => b.soil.map((w, i) => `<path class="mq-soil${i}" d="${w.left}"/><path class="mq-soil${i} mq-dark" d="${w.right}"/>`).join("")).join("");
  const blocks = m.blocks.map((b) => {
    const { n = 0, title = b.s } = of.get(b.s) || {};
    const h = height(b.s);
    const w = walls(b.edges, (next) => (next ? height(next) : 0), h);
    const attrs = n ? ` role="button" tabindex="0" aria-label="${esc(title)} : ${plural(n, "dépôt")}, voir les bons"` : ` aria-hidden="true"`;
    const hit = cubes.some((c) => c.s === b.s && c.isNew);
    return `<g class="sec${n ? " is-on" : ""}${hit ? " is-hit" : ""}" data-sector="${b.s}"${attrs}><path class="mq-left" d="${w.left}"/><path class="mq-right" d="${w.right}"/><path class="mq-top" d="${lift(b.rings, h)}"/>${
      n ? "" : `<text class="sec__name" x="${f(b.x)}" y="${f(b.y - h)}" dy=".36em">${b.s.charAt(0) + b.s.slice(1).toLowerCase()}</text>`
    }</g>`;
  });
  const pile = cubes.map((c) => `<g transform="translate(${f(c.x)} ${f(c.y - c.h)})"><g class="cube${c.isNew ? " is-new" : ""}"><path class="cube__front" d="${CUBE_FACES.front}"/><path class="cube__side" d="${CUBE_FACES.side}"/><path class="cube__top" d="${CUBE_FACES.top}"/></g></g>`);
  // Panneaux par-dessus tout, plantés là où ils cachent le moins de cubes.
  const signs = m.blocks
    .filter((b) => of.get(b.s)?.n)
    .map((b) => {
      const hides = ([x, y]) => cubes.filter((c) => Math.hypot(c.x - x, c.y - c.h - CUBE / 2 - (y - HIGH - SIGN)) < 19).length;
      const spots = [[0, 0], [-14, 0], [14, 0], [0, 10], [-28, 4], [28, 4], [0, -10], [-14, 12], [14, 12]].map(([dx, dy]) => [b.x + dx, b.y + dy]).filter((p, i) => !i || inside(p, b.rings));
      const [x, y] = spots.reduce((best, p) => (hides(p) < hides(best) ? p : best));
      const top = f(y - HIGH - SIGN);
      return `<g class="sign" data-sector="${b.s}" aria-hidden="true"><path d="M${f(x)} ${f(y - HIGH)}V${top}"/><circle cx="${f(x)}" cy="${top}" r="13"/><text x="${f(x)}" y="${top}" dy=".36em">${of.get(b.s).n}</text></g>`;
    });
  const top = 14; // les panneaux du nord dépassent un peu du cadre, sans être coupés
  return `<svg viewBox="-4 ${-top} ${WIDTH + 8} ${Math.ceil(m.h + top + 22)}" role="group" aria-label="Dépôts par secteur">${ground}${soil}${blocks.join("")}${pile.join("")}${signs.join("")}</svg>`;
}
