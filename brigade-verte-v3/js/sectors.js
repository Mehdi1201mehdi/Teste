// Secteurs de la Brigade Verte : couleurs, titres, et résolution géographique
// (point-in-polygon sur les contours WFS) avec repli sur le secteur de la rue.

import { geocodeAddress } from "./api.js";

export const SECTEURS = ["CENTRE", "OUEST", "NORD", "EST", "SUD"];

// Une couleur pleine par secteur (identiques à tokens.css).
export const COLOR = {
  CENTRE: "#7443c4",
  OUEST: "#1f5fd0",
  NORD: "#1b8453",
  EST: "#cf3a28",
  SUD: "#f4b324",
};
export const COLOR_NONE = "#6b7280";

/** Couleur, encre lisible dessus et silhouette du secteur, à poser dans un attribut style. */
export function secStyle(s) {
  return COLOR[s] ? `--sec:${COLOR[s]};--sec-on:${s === "SUD" ? "#0b2a23" : "#fff"};--forme:var(--forme-${s.toLowerCase()})` : `--sec:${COLOR_NONE};--sec-on:#fff`;
}

/** « OUEST » → « Ouest ». */
export const nomSecteur = (s) => (s ? s.charAt(0) + s.slice(1).toLowerCase() : "");

export const TITRE = {
  CENTRE: "Secteur Centre",
  OUEST: "Secteur Ouest",
  NORD: "Secteur Nord",
  EST: "Secteur Est",
  SUD: "Secteur Sud",
};

let secteursGeo = null;
let secteursReq = null;

/** Contours officiels des 5 secteurs, chargés une seule fois (partagés avec la carte). */
export function secteursData() {
  if (!secteursReq) {
    secteursReq = fetch("data/secteurs.geojson")
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((j) => {
        if (!j) secteursReq = null; // nouvel essai au prochain appel
        return j;
      });
  }
  return secteursReq;
}

/** Contours officiels des 5 secteurs (Amiens Métropole), embarqués : hors ligne. */
export async function loadSectorContours() {
  secteursGeo = await secteursData();
}

function pointInRing(pt, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0],
      yi = ring[i][1],
      xj = ring[j][0],
      yj = ring[j][1];
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function pointInPoly(pt, geom) {
  const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
  return polys.some((poly) => pointInRing(pt, poly[0]) && !poly.slice(1).some((h) => pointInRing(pt, h)));
}

/** Secteur contenant un point [lon, lat] — propriété « secteur » explicite. */
export function secteurDuPoint(lon, lat) {
  for (const f of secteursGeo?.features || []) {
    if (pointInPoly([lon, lat], f.geometry)) {
      const s = String(f.properties?.secteur || "").toUpperCase();
      return SECTEURS.includes(s) ? s : null;
    }
  }
  return null;
}

/**
 * Secteur réel d'une adresse : géocodage du numéro (en ligne) puis contour
 * officiel. Renvoie null quand rien de plus précis n'est connu (sans numéro,
 * hors ligne, adresse introuvable) : le secteur déjà retenu — celui de la rue,
 * ou celui mesuré par GPS — n'est alors jamais remplacé.
 */
export async function resolveSector(rue, numero) {
  if (!rue || !numero) return null;
  const coords = await geocodeAddress(numero, rue.rue);
  if (!coords) return null;
  const [lon, lat] = coords;
  return secteurDuPoint(lon, lat);
}
