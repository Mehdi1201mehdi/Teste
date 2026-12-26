// La carte de l'accueil : les cinq secteurs d'Amiens, à leur vraie forme, avec
// leurs rues. Un secteur sans dépôt est pâle ; dès le premier dépôt il prend sa
// pleine couleur. Chaque dépôt est un point à la place de sa rue. Toucher un
// secteur relevé ouvre ses bons.
//
// Les tracés viennent des contours officiels (tools/parcelles.py).

import { PARCELLES, TAILLE } from "./parcelles.js";
import { nomSecteur, secStyle } from "./sectors.js";
import { getStreets } from "./streets.js";
import { esc, plural } from "./utils.js";

const DOT = 17; // rayon d'un point, en unités du dessin
const [WIDTH, HEIGHT] = TAILLE;
const ORDER = ["NORD", "OUEST", "CENTRE", "EST", "SUD"]; // ordre de lecture et de tabulation

const inside = (x, y, pts) => {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [[ax, ay], [bx, by]] = [pts[i], pts[j]];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
};
/** Le point et sa bordure tiennent-ils dans la parcelle ? */
const fits = (x, y, pts) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => inside(x + a * DOT * 1.4, y + b * DOT * 1.4, pts));

/** Place d'une rue dans sa parcelle ; près d'un bord, ramenée vers l'intérieur. */
function place(p, lon, lat) {
  const [a, b, c, d] = p.geo;
  let x = a * lon + b;
  let y = c * lat + d;
  for (let i = 0; i < 24 && !fits(x, y, p.pts); i++) {
    x += (p.x - x) * 0.12;
    y += (p.y - y) * 0.12;
  }
  return [x, y];
}

/**
 * @param {{s:string,title:string,n:number}[]} counts
 * @param {{id:string,rue:string,secteur:string}[]} bps
 * @param {Set<string>} fresh  bons à faire apparaître
 * @returns {string} SVG
 */
export function sectorMapSvg(counts, bps = [], fresh = new Set()) {
  const of = new Map(counts.map((c) => [c.s, c]));
  const streets = new Map(getStreets().map((r) => [r.rue, r]));

  const parcels = ORDER.map((s, rank) => {
    const p = PARCELLES[s];
    const { n = 0, title = s } = of.get(s) || {};
    const name = nomSecteur(s);

    // Une rue sans position connue n'a pas de point : le nombre, lui, reste juste.
    const taken = [];
    const dots = bps
      .filter((bp) => bp.secteur === s)
      .map((bp) => {
        const r = streets.get(bp.rue);
        if (!r || !Number.isFinite(r.lon)) return null;
        let [x, y] = place(p, r.lon, r.lat);
        // Plusieurs dépôts au même endroit : côte à côte, en spirale.
        const [x0, y0] = [x, y];
        for (let i = 1; i < 40 && taken.some(([X, Y]) => Math.hypot(X - x, Y - y) < DOT * 2); i++) {
          const nx = x0 + Math.cos(i * 1.05) * DOT * (1.9 + i * 0.12);
          const ny = y0 + Math.sin(i * 1.05) * DOT * (1.9 + i * 0.12);
          if (fits(nx, ny, p.pts)) [x, y] = [nx, ny];
        }
        taken.push([x, y]);
        return { x, y, isNew: fresh.has(bp.id) };
      })
      .filter(Boolean);

    // Le nom se pose au plus large ; s'il cache des points, il se décale.
    const w = name.length * 13 + 2;
    const hides = ([x, y]) => dots.filter((d) => Math.abs(d.x - x) < w + DOT && Math.abs(d.y - y) < 20 + DOT).length;
    const room = ([x, y]) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => inside(x + a * w * 0.86, y + b * 17, p.pts));
    const spots = [[p.x, p.y]];
    for (let ring = 15; ring <= 165; ring += 15) for (let i = 0; i < 16; i++) spots.push([p.x + Math.cos((i * Math.PI) / 8) * ring, p.y + Math.sin((i * Math.PI) / 8) * ring]);
    const [x, y] = spots.filter((q, i) => !i || room(q)).reduce((best, q) => (hides(q) < hides(best) ? q : best));

    const attrs = n ? ` role="button" tabindex="0" aria-label="${esc(title)} : ${plural(n, "dépôt")}, voir les bons"` : ` role="img" aria-label="${esc(title)} : aucun dépôt"`;
    return {
      land: `<g class="sec${n ? " is-on" : ""}" data-sector="${s}" style="${secStyle(s)};--i:${rank}"${attrs}><path class="sec__land" d="M${p.pts.map((q) => q.join(" ")).join("L")}Z"/></g>`,
      top: `<g class="secTop${n ? " is-on" : ""}" style="${secStyle(s)};--i:${rank}">
        ${dots.map((d) => `<circle class="dot${d.isNew ? " is-new" : ""}" cx="${d.x.toFixed(0)}" cy="${d.y.toFixed(0)}" r="${DOT}"/>`).join("")}
        <text class="sec__name" x="${x.toFixed(0)}" y="${(y + 15).toFixed(0)}">${name}</text></g>`,
    };
  });
  return `<svg viewBox="0 0 ${WIDTH} ${HEIGHT}" role="group" aria-label="Dépôts par secteur">${parcels.map((p) => p.land).join("")}<image class="plan" href="assets/dessins/plan.svg" width="${WIDTH}" height="${HEIGHT}"/>${parcels.map((p) => p.top).join("")}</svg>`;
}
