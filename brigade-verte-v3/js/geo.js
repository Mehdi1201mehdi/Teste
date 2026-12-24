// Géolocalisation de l'agent : une mesure FRAÎCHE, affinée quelques secondes,
// puis le GPS est coupé (aucun suivi permanent : batterie et vie privée).
//
// · La puce GPS d'abord ; Wi-Fi / antennes en renfort si elle tarde.
// · Une mesure d'avant la demande ne sert qu'en dernier recours, et l'agent
//   confirme alors la rue.
// · La précision affichée est celle du capteur, jamais inventée.

import { detectPlatform } from "./utils.js";
import { MAX_USABLE_ACCURACY, CONFIDENT_ACCURACY } from "./streetgeo.js";

/** Distance lisible : « 40 m », « 1,2 km ». */
export function fmtDist(d) {
  if (d < 10) return Math.max(1, Math.round(d)) + " m";
  return d < 1000 ? Math.round(d / 5) * 5 + " m" : (d / 1000).toFixed(1).replace(".", ",") + " km";
}

/** Qualité lisible d'une précision GPS (rayon en mètres). */
export function gpsQuality(acc) {
  if (acc <= 20) return "good";
  if (acc <= MAX_USABLE_ACCURACY) return "fair";
  return "poor";
}

/**
 * Validation de la précision : `usable` — assez précise pour proposer une
 * rue ; `confident` — assez précise pour retenir une rue isolée d'office.
 */
export function validatePositionAccuracy(acc) {
  const a = Number(acc);
  if (!Number.isFinite(a) || a <= 0) return { quality: "poor", usable: false, confident: false };
  return { quality: gpsQuality(a), usable: a <= MAX_USABLE_ACCURACY, confident: a <= CONFIDENT_ACCURACY };
}

/** Erreur de localisation lisible par un agent : `code` + `hint` (réglages). */
export class LocationError extends Error {
  constructor(code, message, hint = "") {
    super(message);
    this.code = code; // insecure | unsupported | denied | blocked | unavailable | timeout
    this.hint = hint;
  }
}

function settingsHint() {
  const p = detectPlatform();
  if (p === "ios") return "iPhone : Réglages › Confidentialité et sécurité › Service de localisation : activé, puis Safari (ou Chrome) › « Lorsque l'app est active ». Rechargez ensuite la page.";
  if (p === "android") return "Android : touchez l'icône à gauche de l'adresse du site › Autorisations › Position › Autoriser. Vérifiez aussi que la Localisation du téléphone est activée.";
  return "Ordinateur : cliquez sur l'icône à gauche de l'adresse du site › Localisation › Autoriser, puis réessayez.";
}

function fromGeoError(err) {
  if (err?.code === 1) return new LocationError("denied", "L'accès à votre position est refusé. Autorisez la localisation dans les réglages du navigateur puis réessayez.", settingsHint());
  if (err?.code === 2)
    return new LocationError(
      "unavailable",
      "Position indisponible. Vérifiez que la localisation (GPS) du téléphone est activée, puis réessayez à découvert.",
      detectPlatform() === "ios" ? "iPhone : Réglages › Confidentialité et sécurité › Service de localisation." : "Android : faites glisser le haut de l'écran et activez « Localisation ».",
    );
  return new LocationError("timeout", "Votre téléphone n'a donné aucune position. Réessayez à découvert, ou recherchez la rue par son nom.");
}

/** Contrôles préalables : contexte sécurisé, API présente, blocage connu. */
export async function checkLocationAvailable() {
  if (typeof window !== "undefined" && window.isSecureContext === false) {
    throw new LocationError("insecure", "La localisation exige une connexion sécurisée (https). Ouvrez l'application depuis son adresse officielle.");
  }
  if (!("geolocation" in navigator) || !navigator.geolocation?.watchPosition) {
    throw new LocationError("unsupported", "Ce navigateur ne permet pas la localisation. Choisissez la rue dans la liste ou touchez la carte.");
  }
  try {
    const status = await navigator.permissions?.query?.({ name: "geolocation" });
    if (status?.state === "denied") {
      // Refus mémorisé : le navigateur ne redemandera pas tout seul.
      throw new LocationError("blocked", "La localisation est bloquée pour ce site. Autorisez-la dans les réglages du navigateur puis réessayez.", settingsHint());
    }
  } catch (e) {
    if (e instanceof LocationError) throw e;
    /* API Permissions absente (anciens Safari) : on tente directement */
  }
}

/** Délais (ms). Les délais du navigateur ne courent qu'une fois la position autorisée. */
const GPS_TIMEOUT = 25000; //    démarrage à froid d'une puce GPS
const NETWORK_AFTER = 3000; //   sans mesure : on demande aussi Wi-Fi / antennes
const REFINE_MAX = 10000; //     affinage après la première mesure
const HOLD_OLD = 6000; //        attente d'une mesure fraîche quand on n'en a qu'une ancienne
const RETRY_WINDOW = 6000; //    « position indisponible » est souvent passager (iPhone)
const SAFETY = 90000; //         navigateur qui ne répond jamais
const OLD_AGE = 30000; //        certaines puces horodatent avec quelques secondes d'écart

/**
 * Position actuelle : premier point dès qu'il arrive (onFix), puis affinage
 * jusqu'à `goal` mètres ou tant que la mesure progresse. Résout avec la
 * meilleure mesure (`{lat, lon, accuracy, timestamp, old}`), GPS arrêté.
 *
 * Deux sources : la puce GPS, puis Wi-Fi / antennes si elle tarde. Une mesure
 * ancienne (téléphone immobile, horloge décalée) n'est rendue qu'en dernier
 * recours, avec `old: true` : l'agent devra confirmer la rue.
 * `signal` (AbortSignal) annule ; `onSlow` prévient que le signal tarde.
 */
export async function getCurrentPosition({ onFix, onSlow, goal = 15, signal, enough, plateauMs = 4000 } = {}) {
  await checkLocationAvailable();
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const geo = navigator.geolocation;
    const timers = new Set();
    const later = (fn, ms) => {
      const t = setTimeout(() => (timers.delete(t), fn()), ms);
      timers.add(t);
      return t;
    };
    let best = null; // meilleure mesure fraîche
    let old = null; // meilleure mesure ancienne
    let done = false;
    let watchId = null;
    let watchFailed = false;
    let network = "idle"; // idle | pending | failed
    let firstErrorAt = 0;
    let lastError = null;
    let plateau = null;

    const stop = () => {
      done = true;
      if (watchId != null) geo.clearWatch(watchId);
      timers.forEach(clearTimeout);
      signal?.removeEventListener("abort", onAbort);
    };
    const succeed = (fix) => {
      if (done) return;
      stop();
      resolve(fix);
    };
    const fail = (err) => {
      if (done) return;
      stop();
      reject(err);
    };
    const onAbort = () => fail(new LocationError("aborted", "Localisation annulée."));
    // Annulée avant même le démarrage (pendant la vérification des permissions).
    if (signal?.aborted) return onAbort();
    signal?.addEventListener("abort", onAbort);

    const onPosition = (pos) => {
      if (done) return;
      const fix = {
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        accuracy: Math.max(1, Math.round(pos.coords.accuracy)),
        timestamp: pos.timestamp || Date.now(),
        old: !!pos.timestamp && pos.timestamp < startedAt - OLD_AGE,
      };
      if (!Number.isFinite(fix.lat) || !Number.isFinite(fix.lon)) return;
      if (fix.old) {
        if (!old)
          later(() => {
            if (best) return;
            onFix?.(old);
            succeed(old);
          }, HOLD_OLD);
        if (!old || fix.accuracy < old.accuracy) old = fix;
        return;
      }
      if (best && fix.accuracy >= best.accuracy) return;
      if (!best) later(() => succeed(best), REFINE_MAX);
      best = fix;
      onFix?.(fix);
      // Arrêt anticipé : précision visée atteinte, mesure suffisante pour
      // trancher la rue (`enough`), ou plus aucun progrès.
      if (fix.accuracy <= goal || (fix.accuracy <= CONFIDENT_ACCURACY && enough?.(fix))) return succeed(fix);
      clearTimeout(plateau);
      plateau = later(() => succeed(best), fix.accuracy <= MAX_USABLE_ACCURACY ? plateauMs : plateauMs + 2000);
    };

    const askNetwork = () => {
      if (done || best || network !== "idle") return;
      network = "pending";
      geo.getCurrentPosition(
        onPosition,
        (err) => {
          network = "failed";
          onError(err);
        },
        { enableHighAccuracy: false, timeout: GPS_TIMEOUT, maximumAge: 60000 },
      );
    };

    // Une erreur n'est définitive que si les deux sources ont échoué.
    const onError = (err) => {
      if (done) return;
      if (err.code === 1) return fail(fromGeoError(err));
      lastError = err;
      firstErrorAt ||= Date.now();
      askNetwork();
      giveUpIfOver();
    };
    const giveUpIfOver = () => {
      if (done || best || old || !watchFailed || network !== "failed") return;
      const left = lastError.code === 2 ? firstErrorAt + RETRY_WINDOW - Date.now() : 0;
      if (left > 0) later(giveUpIfOver, left);
      else fail(fromGeoError(lastError));
    };

    later(askNetwork, NETWORK_AFTER);
    later(() => best || onSlow?.(), 8000);
    later(() => fail(fromGeoError({ code: 3 })), SAFETY);
    watchId = geo.watchPosition(
      onPosition,
      (err) => {
        watchFailed = true;
        onError(err);
      },
      { enableHighAccuracy: true, timeout: GPS_TIMEOUT, maximumAge: 0 },
    );
  });
}
