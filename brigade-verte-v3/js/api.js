// Accès réseau : Base Adresse Nationale (géocodage du numéro).
// Les contours de secteurs et de quartiers sont embarqués (data/*.geojson),
// issus du service WFS d'Amiens Métropole — plus aucun appel WFS à l'exécution.
// Toute panne réseau est absorbée ici : l'appelant reçoit simplement `null`.

// Service de la Géoplateforme IGN ; l'ancienne adresse, officiellement arrêtée en
// janvier 2026, ne sert plus que de secours.
const ADRESSE_APIS = ["https://data.geopf.fr/geocodage/search", "https://api-adresse.data.gouv.fr/search/"];
const AMIENS_CITYCODE = "80021";

/**
 * Géocode "numéro + rue" à Amiens et renvoie [lon, lat], ou null si indisponible.
 * Un numéro inconnu du service est ramené au milieu de la rue, ou à une autre
 * voie : ce point ne dit rien du numéro, il est ignoré.
 */
export async function geocodeAddress(numero, rue) {
  const q = `?q=${encodeURIComponent(`${numero} ${rue} Amiens`)}&citycode=${AMIENS_CITYCODE}&limit=1`;
  for (const base of ADRESSE_APIS) {
    try {
      // Réseau faible : abandon après 4 s, le secteur de la rue reste valable.
      const r = await fetch(base + q, { signal: AbortSignal.timeout ? AbortSignal.timeout(4000) : undefined });
      if (!r.ok) continue;
      const f = ((await r.json()).features || [])[0];
      const p = f?.properties || {};
      return f?.geometry && p.type === "housenumber" && p.score >= 0.7 ? f.geometry.coordinates : null;
    } catch (e) {
      /* service injoignable : adresse suivante */
    }
  }
  return null;
}

/* ─── Géocodage inverse : coordonnées → adresse la plus proche ───
   Service officiel de la Géoplateforme IGN (successeur de api-adresse), avec
   repli sur api-adresse.data.gouv.fr. Public, sans clé, CORS ouvert ; limite
   d'usage raisonnable (≈ 50 requêtes/s/IP) très au-delà d'un usage terrain.
   Une seule requête par mesure GPS ; résultats gardés en mémoire (≈ 10 m). */
const REVERSE_APIS = [
  (lat, lon) => `https://data.geopf.fr/geocodage/reverse?lon=${lon}&lat=${lat}&index=address&limit=10`,
  (lat, lon) => `https://api-adresse.data.gouv.fr/reverse/?lon=${lon}&lat=${lat}&limit=10`,
];
const reverseCache = new Map();

/** Erreur typée : `kind` = "offline" | "unavailable". */
export class ReverseError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

/**
 * Adresses proches d'un point (GeoJSON `features`, chacune avec `distance` en
 * mètres). Lève ReverseError si hors connexion ou si aucun service ne répond.
 */
export async function reverseGeocode(lat, lon, { timeoutMs = 4500, budgetMs = 5000, signal } = {}) {
  const key = `${lat.toFixed(4)},${lon.toFixed(4)}`;
  if (reverseCache.has(key)) return reverseCache.get(key);
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new ReverseError("offline", "Hors connexion");
  }
  const la = lat.toFixed(6);
  const lo = lon.toFixed(6);
  let lastErr = null;
  // Budget global : le service de secours n'a que le temps restant, pour ne
  // jamais faire attendre l'agent plus de ~5 s (la décision locale suffit).
  const deadline = Date.now() + budgetMs;
  for (const url of REVERSE_APIS) {
    const left = Math.min(timeoutMs, deadline - Date.now());
    if (left < 400 || signal?.aborted) break;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), left);
    const onAbort = () => ctrl.abort();
    signal?.addEventListener("abort", onAbort, { once: true });
    try {
      const r = await fetch(url(la, lo), { signal: ctrl.signal });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      const features = Array.isArray(j.features) ? j.features : [];
      reverseCache.set(key, features);
      if (reverseCache.size > 50) reverseCache.delete(reverseCache.keys().next().value);
      return features;
    } catch (e) {
      lastErr = e;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  }
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  throw new ReverseError(offline ? "offline" : "unavailable", lastErr?.message || "Service indisponible");
}
