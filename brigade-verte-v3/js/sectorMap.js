// Silhouette d'Amiens par secteur (contours officiels embarqués), en SVG léger :
// chaque secteur s'allume et porte son nombre de dépôts. Signature visuelle de
// l'Accueil, utile : toucher un secteur ouvre ses bons.

import { secteursData } from "./sectors.js";
import { esc, plural } from "./utils.js";

const SIZE = 200; // largeur du dessin (unités SVG)
let shapes = null; // { h, items: [{ s, d, x, y }] }, calculé une seule fois

/** Centre de gravité et aire d'un anneau (formule des lacets). */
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
  return { x: x / (3 * a), y: y / (3 * a), area: Math.abs(a / 2) };
}

async function buildShapes() {
  if (shapes) return shapes;
  const geo = await secteursData();
  if (!geo) return null;
  const squeeze = Math.cos((49.9 * Math.PI) / 180); // un degré de longitude est plus court qu'un degré de latitude
  const raw = geo.features.map((f) => ({
    s: f.properties.secteur,
    rings: (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates).map((p) => p[0].map(([lon, lat]) => [lon * squeeze, -lat])),
  }));
  const pts = raw.flatMap((r) => r.rings.flat());
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const k = SIZE / (Math.max(...xs) - x0);
  shapes = {
    h: Math.ceil((Math.max(...ys) - y0) * k),
    items: raw.map(({ s, rings }) => {
      const scaled = rings.map((ring) => ring.map(([x, y]) => [(x - x0) * k, (y - y0) * k]));
      const main = scaled.map(centroid).sort((a, b) => b.area - a.area)[0];
      const d = scaled.map((ring) => "M" + ring.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L") + "Z").join("");
      return { s, d, x: main.x.toFixed(1), y: main.y.toFixed(1) };
    }),
  };
  return shapes;
}

/** @param {{s:string,title:string,n:number}[]} counts → SVG ("" si les contours manquent). */
export async function sectorMapSvg(counts) {
  const m = await buildShapes();
  if (!m) return "";
  const of = new Map(counts.map((c) => [c.s, c]));
  const parts = m.items.map(({ s, d, x, y }) => {
    const { n = 0, title = s } = of.get(s) || {};
    const attrs = n ? ` role="button" tabindex="0" aria-label="${esc(title)} : ${plural(n, "dépôt")}, voir les bons"` : ` aria-hidden="true"`;
    return `<g class="sec${n ? " is-on" : ""}" data-sector="${s}"${attrs}><path d="${d}"/>${
      n ? `<circle cx="${x}" cy="${y}" r="13"/><text x="${x}" y="${y}" dy=".36em">${n}</text>` : `<text class="sec__name" x="${x}" y="${y}" dy=".36em">${s.charAt(0) + s.slice(1).toLowerCase()}</text>`
    }</g>`;
  });
  return `<svg viewBox="-3 -3 ${SIZE + 6} ${m.h + 6}" role="group" aria-label="Dépôts par secteur">${parts.join("")}</svg>`;
}
