// Vue Terrain — le composeur de bon de passage en deux temps.
//   1 · Lieu     rue (recherche, GPS, carte ou « même adresse »), numéro,
//                secteur (déduit, modifiable), emplacement précis
//   2 · Déchets  fréquents, recherche, familles — la ligne exacte du rapport
//                s'affiche au fur et à mesure, puis « Enregistrer »
// Après enregistrement, on reste sur le terrain : le composeur se remet à zéro
// pour le dépôt suivant, la balise tombe sur la carte, le compteur avance.

import { $, esc, scrollBehavior } from "./utils.js";
import { state, save, emptyCurrent, newBpId } from "./storage.js";
import { SECTEURS, TITRE, nomSecteur, secStyle, resolveSector } from "./sectors.js";
import { buildBp, numeroDe, adresseText, mailLine, splitPrecisions, addressOk, wastesOk, findDuplicate } from "./bp.js";
import { showStreetSuggest, streetEntry, getStreets } from "./streets.js";
import { showWasteSuggest, resolveTypedWaste, frequent, categories, categoryItems, shortCat, pickButtons, familyIcon, familyGroups } from "./waste.js";
import { showSuggestions, hideSuggestions, bindComboKeys, renderChips } from "./components.js";
import { toast, replay, haptic } from "./ui.js";
import { go, canEnterStage, blockedMessage, onRoute, MQ } from "./router.js";
import * as map from "./map.js";
import { gpsQuality, fmtDist } from "./geo.js";
import { resolveStreet, resolveSectorAt } from "./locate.js";
import { likelihoods } from "./streetgeo.js";
import { lookupStreet, scheduleFor, shortSchedule, nextPickup, relDay } from "./collecte.js";
import { openCollecte } from "./collecteView.js";
import { invalidateMail } from "./report.js";

let activeCat = null; // famille ouverte (null : toutes repliées)
let othersOpen = false; // cartes « Autres familles » affichées
let famCols = 2; // colonnes de la grille des familles (lues sur la mise en page)
let freshWaste = null;
let hooks = { changed: () => {} };

/* ═════════════ Lieu ═════════════ */

export function chooseRue(rue, { fly = true, keepGps = false } = {}) {
  // Rue choisie autrement (recherche, carte, « même adresse ») : une
  // localisation encore en cours est annulée, pour que son résultat tardif
  // n'écrase jamais le choix de l'agent.
  if (!keepGps) {
    locating?.abort();
    hideGpsPanel();
  }
  const c = state.current;
  c.rue = { rue: rue.rue, lon: rue.lon, lat: rue.lat, secteur: rue.secteur };
  c.secteur = rue.secteur || null;
  c.secteurAuto = true;
  $("streetInput").value = rue.rue;
  hideSuggestions($("streetSuggest"), $("streetInput"));
  map.setTarget(rue.rue, { fly });
  map.clearProbe();
  $("mapPick").hidden = true;
  $("sectorPicker").hidden = true;
  $("sectorTag").setAttribute("aria-expanded", "false");
  renderPlace();
  renderComposer();
  save();
  // Rue corrigée après la saisie du numéro : le secteur est revérifié.
  if (c.numero) refineSector();
  // Le numéro est la prochaine info utile : on y place le curseur (sans ouvrir
  // le clavier de force sur mobile si l'agent venait de la carte).
  if (!window.matchMedia("(pointer: coarse)").matches) $("numeroRue").focus();
  if (!c.secteur) toast("Secteur inconnu pour cette rue — choisissez-le.", null, "warn");
}

function clearRue() {
  hideGpsPanel();
  const c = state.current;
  c.rue = null;
  c.secteur = null;
  c.secteurAuto = true;
  $("streetInput").value = "";
  map.setTarget(null);
  renderPlace();
  renderComposer();
  save();
  $("streetInput").focus();
}

function setSector(s, auto) {
  state.current.secteur = s;
  state.current.secteurAuto = auto;
  map.focusSector(auto ? null : s);
  renderPlace();
  renderComposer();
  save();
}

/* Jour de collecte de l'adresse choisie : utile pour juger un dépôt (sacs
   sortis la veille du passage ≠ dépôt sauvage). Discret, jamais bloquant :
   sans réseau ni cache, la ligne reste simplement masquée. */
let colReq = 0;
let colKey = "";
function renderPlaceCollecte() {
  const el = $("placeCollecte");
  const c = state.current;
  const key = c.rue ? c.rue.rue + "|" + (c.numero || "").trim() : "";
  if (key === colKey) return;
  colKey = key;
  const id = ++colReq;
  if (!c.rue) {
    el.hidden = true;
    return;
  }
  lookupStreet(c.rue.rue, c.numero)
    .then((res) => {
      if (id !== colReq) return;
      const row = scheduleFor(res);
      if (!row) return (el.hidden = true);
      const today = [
        ["OM", row.om],
        ["jaune", row.tri],
      ]
        .filter(([, s]) => {
          const n = nextPickup(s);
          return n && relDay(n.date) === "aujourd'hui";
        })
        .map(([k]) => k);
      el.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#i-calendar"></use></svg><span>Collecte : OM ${esc(shortSchedule(row.om))} · jaune ${esc(shortSchedule(row.tri))}</span>${
        today.length ? `<span class="placeToday">Aujourd'hui : ${esc(today.join(" + "))}</span>` : ""
      }`;
      el.setAttribute("aria-label", `Jour de collecte : ordures ménagères ${row.om}, poubelle jaune ${row.tri}${today.length ? ". Collecte aujourd'hui." : ""} Ouvrir le détail.`);
      el.hidden = false;
    })
    .catch(() => {
      if (id === colReq) el.hidden = true;
    });
}

function renderPlace() {
  const c = state.current;
  const card = $("placeCard");
  // La plaque remplace la recherche : une seule rue à l'écran, celle du dépôt.
  card.hidden = !c.rue;
  $("streetField").hidden = !!c.rue;
  $("streetClear").hidden = !$("streetInput").value;
  if (!c.rue) return;
  $("placeStreet").textContent = c.rue.rue;
  const quartier = map.quartierOfStreet(c.rue.rue);
  $("placeQuartier").hidden = !quartier;
  $("placeQuartier").textContent = quartier || "";
  renderPlaceCollecte();
  const tag = $("sectorTag");
  card.setAttribute("style", secStyle(c.secteur)); // la plaque prend la couleur du secteur
  tag.setAttribute("style", secStyle(c.secteur));
  $("sectorTagText").innerHTML = c.secteur
    ? `${esc(TITRE[c.secteur])}${c.secteurAuto ? "" : ' <span class="auto">choisi à la main</span>'}`
    : "Secteur à choisir";
  if (!c.secteur) {
    $("sectorPicker").hidden = false;
    tag.setAttribute("aria-expanded", "true");
  }
  $("sectorPicker").querySelectorAll(".sectorOpt").forEach((b) => {
    b.setAttribute("aria-checked", String(b.dataset.s === c.secteur));
    b.tabIndex = b.dataset.s === (c.secteur || SECTEURS[0]) ? 0 : -1;
  });
}

let sectorReq = 0;
async function refineSector() {
  const c = state.current;
  if (!c.rue || !c.secteurAuto) return;
  const req = ++sectorReq;
  const rue = c.rue.rue;
  const numero = (c.numero || "").trim();
  const s = await resolveSector(c.rue, numero);
  // Réponse tardive (réseau lent) : ignorée si l'agent a changé de rue ou de
  // numéro entre-temps — le secteur d'une autre adresse ne doit jamais s'appliquer.
  const now = state.current;
  if (req !== sectorReq || now !== c || !now.rue || now.rue.rue !== rue || (now.numero || "").trim() !== numero || !now.secteurAuto) return;
  if (s && s !== c.secteur) {
    c.secteur = s;
    renderPlace();
    renderComposer();
    save();
    toast(`Secteur ajusté d'après le numéro : ${nomSecteur(s)}.`);
  }
}

function renderPrecisions() {
  const on = state.current.precisions;
  document.querySelectorAll("#precField .toggle").forEach((b) => {
    b.setAttribute("aria-pressed", String(on.includes(b.dataset.key)));
  });
}

/* ─── GPS : « Ma position » ───
   Mesure fraîche → tracé réel des rues → adresse officielle → décision.
   · rue certaine (précision fine, aucune rue voisine) : retenue, modifiable ;
   · rues proches ou précision moyenne : l'agent confirme parmi les candidates ;
   · précision insuffisante : aucune rue n'est affirmée, « Réessayer » en tête.
   Le GPS est coupé dès la mesure obtenue (jamais de suivi permanent). */
let locating = null; // AbortController de la recherche en cours
let gpsStatusTimer;
let lastLocate = null; // dernier résultat (pour la confirmation d'une candidate)
// Rue la plus probable quand le GPS hésite : proposée sur le bouton principal
// (« Rue X · Déchets ») — l'agent la valide en lisant son nom, ou touche une autre.
let suggested = null;

function gpsStatus(text, quality) {
  const el = $("gpsStatus");
  if (!el) return;
  clearTimeout(gpsStatusTimer);
  el.hidden = !text;
  el.textContent = text || "";
  el.dataset.quality = quality || "";
}

function hideGpsPanel() {
  suggested = null;
  const p = $("gpsPanel");
  if (p) p.hidden = true;
}

const QUALITY_LABEL = { good: "position précise", fair: "précision moyenne", poor: "précision insuffisante" };

/** Bandeau de résultat sous « Ma position ». */
function showGpsPanel({ state: st, title, msg, hint = "", accuracy = null, candidates = [], chosen = null, source = "", numero = "" }) {
  const p = $("gpsPanel");
  p.hidden = false;
  p.dataset.state = st;
  const q = accuracy != null ? gpsQuality(accuracy) : "";
  const badge = accuracy != null ? `<span class="gpsBadge mono" data-quality="${q}">± ${accuracy} m</span>` : "";
  const busy = st === "seek" || st === "address";
  const candHtml = candidates
    .map(
      (c, k) => `<button type="button" class="gpsCand${chosen === c.r.rue ? " is-chosen" : ""}" data-k="${k}" style="${secStyle(c.r.secteur)}">
        <span class="gpsCandName">${esc(c.r.rue)}</span>
        <span class="gpsCandMeta mono">${k === 0 && st !== "imprecise" ? "la plus proche · " : ""}${fmtDist(c.d)}${c.exact ? "" : " · approx."}${c.r.secteur ? " · " + esc(c.r.secteur) : ""}</span>
        ${chosen === c.r.rue ? '<svg class="icon" aria-hidden="true"><use href="#i-check"></use></svg>' : ""}
      </button>`,
    )
    .join("");
  const settled = st === "confident" || st === "confirmed";
  p.classList.toggle("is-compact", settled);
  const listLabel = st === "confident" ? "Pas la bonne rue ?" : st === "confirmed" ? "Changer de rue" : st === "imprecise" ? "Rues possibles (à vérifier)" : "Confirmez la rue";
  p.innerHTML = `
    <div class="gpsHead">
      <span class="gpsIcon${busy ? " is-busy" : ""}" aria-hidden="true"><svg class="icon"><use href="#i-locate"></use></svg></span>
      <p class="gpsTitle" id="gpsPanelTitle">${title}</p>
      ${badge}
      <button type="button" class="iconBtn gpsClose" id="gpsPanelClose" aria-label="${busy ? "Annuler la localisation" : "Fermer"}"><svg class="icon" aria-hidden="true"><use href="#i-x"></use></svg></button>
    </div>
    ${msg ? `<p class="gpsMsg">${msg}</p>` : ""}
    ${hint ? `<p class="gpsHint">${hint}</p>` : ""}
    ${numero ? `<button type="button" class="chipBtn gpsNum" id="gpsUseNum"><svg class="icon" aria-hidden="true"><use href="#i-map-pin"></use></svg>Numéro le plus proche : <b class="mono">${esc(numero)}</b> · utiliser</button>` : ""}
    ${
      candidates.length
        ? settled
          ? `<details class="gpsMore"><summary>${listLabel}</summary><div class="gpsCands" role="group" aria-label="Autres rues proches">${candHtml}</div></details>`
          : `${st === "imprecise" ? `<p class="gpsListLabel">${listLabel}</p>` : ""}<div class="gpsCands" role="group" aria-label="${listLabel}">${candHtml}</div>`
        : ""
    }
    ${
      busy || (settled && !source)
        ? ""
        : `<div class="gpsFoot">
      ${settled ? "" : `<button type="button" class="linkBtn" id="gpsRetry"><svg class="icon" aria-hidden="true"><use href="#i-rotate"></use></svg>Réessayer</button>`}
      ${source ? `<span class="gpsSource">${source}</span>` : ""}
    </div>`
    }`;
  $("gpsPanelClose").onclick = () => {
    locating?.abort();
    hideGpsPanel();
  };
  $("gpsRetry")?.addEventListener("click", () => useMyPosition($("locateBtn")));
  $("gpsUseNum")?.addEventListener("click", () => applyNumero(numero));
  p.querySelectorAll(".gpsCand").forEach((b) => {
    b.onclick = () => confirmCandidate(candidates[+b.dataset.k]);
  });
}

function applyNumero(numero) {
  const input = $("numeroRue");
  input.value = numero;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  $("gpsUseNum")?.remove();
  toast(`N° ${numero} repris — vérifiez-le sur la façade.`);
}

/** Rue choisie depuis le GPS (automatiquement ou confirmée par l'agent). */
function applyGpsStreet(street, secteur) {
  chooseRue(street, { keepGps: true });
  const c = state.current;
  if (secteur && secteur !== c.secteur) {
    c.secteur = secteur;
    c.secteurAuto = true;
    renderPlace();
    renderComposer();
    save();
  }
}

function confirmCandidate(cand) {
  if (!cand || !lastLocate) return;
  suggested = null;
  const { fix, reverse } = lastLocate;
  applyGpsStreet(cand.r, resolveSectorAt(cand.r, fix, cand.d));
  haptic(10);
  const numero = reverse?.street?.rue === cand.r.rue && reverse.housenumber && (reverse.distance ?? 999) <= Math.max(20, fix.accuracy) ? reverse.housenumber : "";
  showGpsPanel({
    state: "confirmed",
    title: "Rue choisie",
    accuracy: fix.accuracy,
    candidates: lastLocate.candidates,
    chosen: cand.r.rue,
    source: lastLocate.sourceText,
    numero: numero && !state.current.numero ? numero : "",
  });
}

/** Mention affichée seulement quand elle change quelque chose pour l'agent. */
function sourceText(res) {
  if (res.reverseError?.kind === "offline") return "Hors connexion : numéro non proposé.";
  if (res.reverseError) return "Numéro non proposé (service d'adresses indisponible).";
  if (!res.geometry) return "Plan simplifié : vérifiez la rue.";
  return "";
}

/**
 * Rues proposées : seulement celles qui restent plausibles vu la précision
 * (au plus 3). Inutile de faire lire « Rue des Jacobins · 135 m » à ± 20 m.
 */
function plausible(candidates, acc) {
  if (!candidates.length) return [];
  const p = likelihoods(candidates, acc);
  const keep = candidates.filter((c, i) => i === 0 || p[i] >= 0.03).slice(0, 3);
  return keep.length >= 2 ? keep : candidates.slice(0, 3);
}

async function useMyPosition(btn) {
  if (locating) return;
  const ctrl = new AbortController();
  locating = ctrl;
  const buttons = [$("locateBtn"), $("mapLocate")];
  buttons.forEach((b) => b.setAttribute("aria-busy", "true"));
  map.setLocating(true);
  hideSuggestions($("streetSuggest"), $("streetInput"));
  if (state.view !== "terrain" || state.stage !== 1) go("terrain", 1);
  gpsStatus("Recherche du signal GPS…", "seek");
  showGpsPanel({ state: "seek", title: "Recherche de votre position…", msg: "Si le téléphone demande l'autorisation, touchez « Autoriser »." });
  if (btn === $("mapLocate")) $("gpsPanel").scrollIntoView({ block: "center", behavior: scrollBehavior() });
  let shown = false;
  let acc = null;
  try {
    const res = await resolveStreet({
      signal: ctrl.signal,
      onFix: ({ lat, lon, accuracy }) => {
        const quality = gpsQuality(accuracy);
        map.setMe(lat, lon, { accuracy, quality, fly: !shown });
        map.setLocating(false);
        shown = true;
        acc = accuracy;
        gpsStatus(`± ${accuracy} m · affinage…`, quality);
        showGpsPanel({ state: "seek", title: "Position reçue, affinage en cours…", msg: "Le cercle se resserre à chaque mesure plus fine.", accuracy });
      },
      onSlow: () => showGpsPanel({ state: "seek", title: "Le signal tarde un peu…", msg: "La recherche continue. Vous pouvez déjà taper le nom de la rue." }),
      onStage: (stage) => {
        if (stage === "adresse") showGpsPanel({ state: "address", title: "Identification de la rue…", accuracy: acc });
      },
    });
    // Annulée pendant l'identification de la rue (croix, ou rue choisie à la main).
    if (ctrl.signal.aborted) {
      gpsStatus("");
      return hideGpsPanel();
    }
    const { fix, decision } = res;
    // À plus de 2 km de toute rue connue : l'agent est hors d'Amiens (ou le GPS
    // se trompe lourdement) — proposer des rues à 100 km n'aurait aucun sens.
    const outside = (decision.candidates[0]?.d ?? Infinity) > 2000;
    const candidates = outside ? [] : decision.status === "imprecise" ? decision.candidates.slice(0, 3) : plausible(decision.candidates, fix.accuracy);
    lastLocate = { ...res, candidates, sourceText: sourceText(res) };
    const quality = gpsQuality(fix.accuracy);
    gpsStatus(`± ${fix.accuracy} m · ${QUALITY_LABEL[quality]}`, quality);
    gpsStatusTimer = setTimeout(() => gpsStatus(""), 6000);
    const base = { accuracy: fix.accuracy, candidates, source: lastLocate.sourceText };

    if (decision.status === "confident") {
      applyGpsStreet(decision.street, decision.secteur);
      haptic(10);
      showGpsPanel({
        ...base,
        state: "confident",
        title: "Rue trouvée par GPS",
        chosen: decision.street.rue,
        numero: decision.numero && !state.current.numero ? decision.numero : "",
      });
    } else if (decision.status === "imprecise") {
      showGpsPanel({
        ...base,
        state: "imprecise",
        title: "Précision insuffisante",
        msg: `Localisation obtenue, mais précision insuffisante (± ${fix.accuracy} m). Déplacez-vous légèrement ou réessayez.`,
        hint:
          fix.accuracy > 500
            ? "Votre téléphone ne donne qu'une position approximative. Dans ses réglages de localisation, activez « Position exacte » pour ce navigateur."
            : "Vous pouvez aussi choisir la rue ci-dessous, la rechercher, ou toucher la carte.",
      });
    } else {
      const why = outside
        ? "Position hors d'Amiens : recherchez la rue par son nom ou touchez la carte."
        : decision.reasons.includes("old")
        ? "Dernière position connue du téléphone : confirmez la rue."
        : decision.reasons.includes("far")
        ? `Aucune rue connue à moins de ${fmtDist(decision.candidates[0]?.d ?? 0)} (parc, cour, voie privée ?).`
        : decision.reasons.includes("reverse-disagrees")
          ? "L'adresse officielle la plus proche est dans une autre rue : confirmez."
          : decision.reasons.includes("close-streets")
            ? "Plusieurs rues possibles à cette précision : touchez la vôtre."
            : decision.reasons.includes("no-geometry")
              ? "Tracé exact de cette rue non disponible : confirmez."
              : `Précision GPS ± ${fix.accuracy} m : vérifiez la rue.`;
      showGpsPanel({
        ...base,
        state: "ambiguous",
        title: "Quelle rue ?",
        msg: why,
      });
      suggested = outside || decision.reasons.includes("far") ? null : candidates[0] || null;
      renderComposer();
      $("gpsPanel").querySelector(".gpsCand")?.focus({ preventScroll: true });
    }
  } catch (e) {
    gpsStatus("");
    if (e?.code === "aborted") return hideGpsPanel();
    showGpsPanel({
      state: "error",
      title: "Localisation impossible",
      msg: esc(e?.message || "Erreur inconnue."),
      hint: e?.hint ? esc(e.hint) : "En attendant : recherchez la rue par son nom ou touchez la carte.",
    });
  } finally {
    if (locating === ctrl) locating = null;
    map.setLocating(false);
    buttons.forEach((b) => b.removeAttribute("aria-busy"));
  }
}

function duplicateLastAddress() {
  const last = state.bps[state.bps.length - 1];
  if (!last) return;
  const rue = getStreets().find((r) => r.rue === last.rue) || { rue: last.rue, secteur: last.secteur };
  chooseRue(rue);
  const c = state.current;
  c.secteur = last.secteur;
  c.secteurAuto = last.secteur === rue.secteur;
  c.numero = last.numero || "";
  $("numeroRue").value = c.numero;
  renderPlace();
  renderComposer();
  save();
  toast("Adresse reprise — vérifiez le numéro.");
}

/* ═════════════ Déchets ═════════════ */

function addWaste(label) {
  const w = String(label || "").trim();
  if (!w) return;
  const list = state.current.wastes;
  if (list.includes(w)) {
    toast(`« ${w} » est déjà relevé.`);
  } else {
    list.push(w);
    freshWaste = w;
  }
  $("wasteInput").value = "";
  hideSuggestions($("wasteSuggest"), $("wasteInput"));
  renderWastes();
  renderComposer();
  save();
}

function toggleWaste(w) {
  const list = state.current.wastes;
  const i = list.indexOf(w);
  if (i >= 0) {
    list.splice(i, 1);
    renderWastes();
    renderComposer();
    save();
  } else addWaste(w);
}

function renderWastes() {
  const list = state.current.wastes;
  $("foundBox").classList.toggle("has-items", list.length > 0);
  const count = $("foundCount");
  count.hidden = !list.length;
  count.textContent = list.length ? String(list.length) : "";
  renderChips(
    $("wasteChips"),
    list,
    (i) => {
      list.splice(i, 1);
      renderWastes();
      renderComposer();
      save();
    },
    "Touchez ce que vous voyez, plusieurs choix possibles.",
    freshWaste,
  );
  $("frequentWaste").innerHTML = pickButtons(frequent(state.wasteFreq), list, freshWaste);
  renderFamilies(list);
  freshWaste = null;
}

/* ─── Familles : grandes cartes illustrées ───
   Toucher une carte ouvre ses déchets juste sous sa rangée (#catWaste est
   déplacé dans la grille) ; un second toucher la referme. Chaque carte
   compte les déchets déjà choisis dans sa famille. */
const famCount = (c, list) => categoryItems(c).filter((w) => list.includes(w)).length;
const choisis = (n) => `${n} ${n > 1 ? "déchets choisis" : "déchet choisi"}`;

function famCountHtml(n) {
  return `<span class="wasteFam__count"${n ? "" : " hidden"}><span aria-hidden="true">${n}</span><span class="visually-hidden">, ${choisis(n)}</span></span>`;
}

function famCard(c, list) {
  const n = famCount(c, list);
  return `<button type="button" class="wasteFam" data-cat="${esc(c)}" aria-expanded="${c === activeCat}" aria-controls="catWaste">
    <span class="wasteFam__icon">${familyIcon(c)}</span>
    <span class="wasteFam__name">${esc(shortCat(c))}</span>${famCountHtml(n)}
  </button>`;
}

/** Colonnes réelles de la grille (lue AVANT toute écriture : pas de saut de défilement). */
function readFamCols() {
  const grid = $("catTabs");
  if (!grid.offsetParent) return famCols;
  const t = getComputedStyle(grid).gridTemplateColumns;
  if (t && t !== "none") famCols = Math.max(1, t.trim().split(/\s+/).length);
  return famCols;
}

function renderFamilies(list) {
  const grid = $("catTabs");
  const panel = $("catWaste");
  const cats = categories();
  if (activeCat && !cats.includes(activeCat)) activeCat = null;
  const { main, others } = familyGroups();
  // Sans carte principale reconnue (liste renommée), toutes les familles s'affichent.
  const grouped = main.length > 0 && others.length > 0;
  if (activeCat && others.includes(activeCat)) othersOpen = true;
  const cols = readFamCols();

  const cards = (grouped ? main : cats).map((c) => famCard(c, list));
  if (grouped) {
    const n = others.reduce((s, c) => s + famCount(c, list), 0);
    cards.push(`<button type="button" class="wasteFam wasteFam--more" data-more aria-expanded="${othersOpen}">
      <span class="wasteFam__icon">${familyIcon("*others")}</span>
      <span class="wasteFam__name">${othersOpen ? "Moins" : "Autres"}<small>${others.length} familles</small></span>${famCountHtml(othersOpen ? 0 : n)}
    </button>`);
    if (othersOpen) others.forEach((c) => cards.push(famCard(c, list)));
  }

  // Emplacement du panneau : après la dernière carte de la rangée de la famille ouverte.
  const keys = (grouped ? [...main, "*more", ...(othersOpen ? others : [])] : cats);
  const idx = activeCat ? keys.indexOf(activeCat) : -1;
  if (idx >= 0) {
    const end = Math.min(cards.length - 1, Math.floor(idx / cols) * cols + cols - 1);
    cards[end] += '<div class="famSlot"></div>';
  }
  grid.innerHTML = cards.join("");

  if (idx < 0) {
    panel.hidden = true;
    panel.innerHTML = "";
    grid.after(panel);
    return;
  }
  const items = categoryItems(activeCat);
  const n = famCount(activeCat, list);
  panel.innerHTML = `<div class="famPanel__head">
      <span class="famPanel__icon">${familyIcon(activeCat)}</span>
      <p class="famPanel__title"><b id="catWasteTitle">${esc(activeCat)}</b><span>${items.length} déchets${n ? " · " + choisis(n) : ""} · plusieurs choix possibles</span></p>
      <button type="button" class="iconBtn famPanel__close" data-close aria-label="Refermer « ${esc(shortCat(activeCat))} »"><svg class="icon" aria-hidden="true"><use href="#i-x"></use></svg></button>
    </div>
    <div class="pickers famPanel__picks">${pickButtons(items, list, freshWaste)}</div>`;
  panel.setAttribute("aria-labelledby", "catWasteTitle");
  panel.hidden = false;
  grid.querySelector(".famSlot").replaceWith(panel);
}

/** Changement de largeur (rotation, panneau) : le panneau suit sa rangée. */
function placeFamPanel() {
  const grid = $("catTabs");
  const panel = $("catWaste");
  if (panel.hidden || !activeCat) return;
  const before = famCols;
  if (readFamCols() === before && panel.parentNode === grid) return;
  const cards = [...grid.querySelectorAll(".wasteFam")];
  const idx = cards.findIndex((b) => b.dataset.cat === activeCat);
  if (idx < 0) return;
  cards[Math.min(cards.length - 1, Math.floor(idx / famCols) * famCols + famCols - 1)].after(panel);
}

/** Famille ouverte : sa carte et le début de ses déchets passent à l'écran, sous « Constaté ». */
function revealFamily(card) {
  const body = $("composerBody");
  const inner = /(auto|scroll)/.test(getComputedStyle(body).overflowY);
  // « Constaté » colle en haut du panneau (ordinateur) ou sous l'en-tête (mobile).
  const base = inner ? body.getBoundingClientRect().top : parseFloat(getComputedStyle($("foundBox")).top) || 0;
  const topLimit = base + $("foundBox").offsetHeight + 12;
  const bottomLimit = Math.min(window.innerHeight, $("actionBar").getBoundingClientRect().top) - 12;
  const r = card.getBoundingClientRect();
  const p = $("catWaste").getBoundingClientRect();
  const wantBottom = Math.min(p.bottom, p.top + 180);
  let delta = 0;
  if (r.top < topLimit) delta = r.top - topLimit;
  else if (wantBottom > bottomLimit) delta = Math.min(wantBottom - bottomLimit, r.top - topLimit);
  if (Math.abs(delta) < 2) return;
  (inner ? body : window).scrollBy({ top: delta, behavior: scrollBehavior() });
}

/* ═════════════ Aperçu (étape Déchets) ═════════════ */

function renderPreview() {
  const c = state.current;
  const bp = buildBp(c);
  const num = state.editing != null ? state.editing + 1 : state.bps.length + 1;
  $("lineOut").hidden = !bp;
  if (!bp) {
    $("linePreview").textContent = "—";
    $("dupNote").hidden = true;
    return;
  }
  $("linePreview").textContent = mailLine(bp);
  renderDuplicate(bp);
}

/** Avertit (sans bloquer) si la même adresse figure déjà dans la tournée. */
function renderDuplicate(bp) {
  const note = $("dupNote");
  const dup = findDuplicate(state.bps, bp, state.editing);
  note.hidden = !dup;
  if (!dup) return (note.innerHTML = "");
  const n = dup.index + 1;
  const where = bp.numero ? `au ${esc(adresseText(bp))}` : `rue sans numéro`;
  note.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#i-flag"></use></svg>
    <p><b>Déjà relevé ${where} : bon n°${n}${dup.sameWaste ? ", avec un déchet identique" : ""}.</b>
    <span>Doublon ? Vérifiez avant d'enregistrer — sinon ajoutez une précision.</span></p>
    <button type="button" class="linkBtn" id="dupSee">Voir le bon n°${n}</button>`;
  $("dupSee").onclick = () => hooks.reveal?.(dup.index);
}

let saveTimer = 0;
let flashTimer = 0;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Bandeau « Dépôt n°X enregistré » en tête de l'étape 1 (le toast l'annonce déjà). */
function showSavedFlash(text) {
  const el = $("savedFlash");
  $("savedFlashText").textContent = text;
  el.hidden = false;
  replay(el, "is-in");
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => (el.hidden = true), 4500);
}

function hideSavedFlash() {
  clearTimeout(flashTimer);
  $("savedFlash").hidden = true;
}

/** « Annuler » du toast : le bon créé est retiré et la saisie revient telle quelle. */
function undoSave(id, before) {
  const i = state.bps.findIndex((b) => b.id === id);
  if (i < 0) return toast("Ce bon a déjà été modifié ou supprimé.", null, "warn");
  const [bp] = state.bps.splice(i, 1);
  (bp.wastes || []).forEach((w) => {
    if (state.wasteFreq[w] > 1) state.wasteFreq[w]--;
    else delete state.wasteFreq[w];
  });
  invalidateMail();
  locating?.abort();
  state.editing = null;
  state.parked = null;
  fillCurrent(before);
  hideSavedFlash();
  hooks.changed({});
  go("terrain", before.rue ? 2 : 1);
  save();
  toast(`Enregistrement du dépôt n°${i + 1} annulé — saisie rétablie.`);
}

function saveBp() {
  if (saveTimer) return;
  const bp = buildBp(state.current);
  if (!bp) {
    toast(blockedMessage(2) || "Ajoutez au moins un déchet.", null, "warn");
    return;
  }
  const before = JSON.parse(JSON.stringify(state.current));
  let index;
  const wasEditing = state.editing != null;
  if (wasEditing) {
    index = state.editing;
    // Les champs non saisis ici (date de création, identifiant, note… des
    // versions précédentes) sont conservés ; l'heure de modification est notée.
    state.bps[index] = { ...state.bps[index], ...bp, updatedAt: new Date().toISOString() };
  } else {
    // Date et heure réelles du relevé (les bons plus anciens n'en ont pas :
    // aucune heure n'est jamais inventée pour eux).
    bp.createdAt = new Date().toISOString();
    bp.id = newBpId();
    state.bps.push(bp);
    index = state.bps.length - 1;
    bp.wastes.forEach((w) => (state.wasteFreq[w] = (state.wasteFreq[w] || 0) + 1));
  }
  const note = invalidateMail();
  // Le bon est sauvegardé tout de suite (rien ne peut se perdre) ; seul
  // l'affichage marque une courte pause pour montrer la coche sur le bouton.
  const parked = wasEditing ? state.parked : null;
  state.current = emptyCurrent();
  state.editing = null;
  save();
  const id = bp.id || state.bps[index]?.id;
  const finish = () => {
    saveTimer = 0;
    const next = $("stageNext");
    next.classList.remove("is-done");
    resetCurrent({ silent: true });
    if (parked) fillCurrent(parked);
    hooks.changed({ fresh: wasEditing ? -1 : index });
    // L'agent est peut-être déjà passé à un autre écran : on ne l'en sort pas.
    if (state.view === "terrain") go("terrain", 1);
    replay($("hudCount"), "is-ticking");
    document.querySelectorAll(".navCount").forEach((el) => replay(el, "is-ticking"));
    const what = wasEditing ? `Bon n°${index + 1} mis à jour` : `Dépôt n°${index + 1} enregistré`;
    showSavedFlash(wasEditing ? `${what}.${parked ? " Votre saisie en cours est de retour." : ""}` : `${what} — prêt pour le suivant.`);
    // « Annuler » seulement pour une création (une modification se refait par « Modifier »).
    toast(`${what}.${note}`, wasEditing ? null : { label: "Annuler", onClick: () => undoSave(id, before) }, note ? "warn" : "ok");
    // Prêt pour le dépôt suivant : curseur dans « Rue » (sans ouvrir le clavier de force sur mobile).
    if (!window.matchMedia("(pointer: coarse)").matches) $("streetInput").focus({ preventScroll: true });
  };
  if (reducedMotion()) return finish();
  const next = $("stageNext");
  next.classList.add("is-done");
  $("stageNextLabel").textContent = wasEditing ? "Mis à jour" : "Enregistré";
  next.querySelector("use").setAttribute("href", "#i-check");
  saveTimer = setTimeout(finish, 380);
}

/** Remet une saisie dans l'état et dans les champs. */
function fillCurrent(c) {
  state.current = c;
  $("streetInput").value = c.rue?.rue || "";
  $("numeroRue").value = c.numero || "";
  $("precCustom").value = c.precisionCustom || "";
  map.setTarget(c.rue?.rue || null, { fly: false });
}

const hasContent = (c) => !!(c.rue || c.numero || c.precisions.length || (c.precisionCustom || "").trim() || c.wastes.length);

/** Fin d'une modification sans enregistrer : la saisie mise de côté revient. */
export function dropEdit() {
  const parked = state.parked;
  resetCurrent({ silent: true });
  if (!parked) return;
  fillCurrent(parked);
  renderAllComposer();
  save();
}

export function resetCurrent({ silent = false } = {}) {
  // Une localisation encore en cours ne doit pas remplir la saisie suivante.
  locating?.abort();
  state.current = emptyCurrent();
  state.editing = null;
  state.parked = null;
  $("streetInput").value = "";
  $("numeroRue").value = "";
  $("precCustom").value = "";
  $("wasteInput").value = "";
  $("sectorPicker").hidden = true;
  $("sectorTag").setAttribute("aria-expanded", "false");
  hideSuggestions($("streetSuggest"), $("streetInput"));
  hideSuggestions($("wasteSuggest"), $("wasteInput"));
  map.setTarget(null);
  map.focusSector(null);
  hideGpsPanel();
  renderAllComposer();
  save();
  if (!silent) toast("Saisie effacée.");
}

/** Rouvre un BP enregistré dans le composeur, à l'identique. */
export function editBp(i) {
  const bp = state.bps[i];
  if (!bp) return;
  const rue = getStreets().find((r) => r.rue === bp.rue);
  const { keys, custom } = splitPrecisions(bp);
  hideSavedFlash();
  locating?.abort();
  hideGpsPanel();
  // Un dépôt commencé n'est pas perdu : il est mis de côté le temps de corriger.
  if (state.editing == null && hasContent(state.current)) state.parked = state.current;
  state.editing = i;
  state.current = {
    rue: rue ? { rue: rue.rue, lon: rue.lon, lat: rue.lat, secteur: rue.secteur } : { rue: bp.rue, secteur: bp.secteur },
    numero: numeroDe(bp),
    secteur: bp.secteur,
    secteurAuto: !rue || rue.secteur === bp.secteur,
    precisions: keys,
    precisionCustom: custom,
    wastes: [...(bp.wastes || [])],
  };
  $("streetInput").value = bp.rue;
  $("numeroRue").value = state.current.numero;
  $("precCustom").value = custom;
  map.setTarget(bp.rue);
  renderAllComposer();
  hooks.changed({});
  go("terrain", 1);
  save();
  toast(`Modification du bon n°${i + 1}.`);
}

function cancelEdit() {
  const n = state.editing + 1;
  dropEdit();
  hooks.changed({});
  go("terrain", 1);
  toast(`Modification du bon n°${n} annulée.`);
}

/* ═════════════ Rendu d'ensemble ═════════════ */

export function renderComposer() {
  const c = state.current;
  const editing = state.editing != null;
  const num = editing ? state.editing + 1 : state.bps.length + 1;
  const eyebrow = $("composerEyebrow");
  eyebrow.dataset.mode = editing ? "edit" : "new";
  eyebrow.firstChild.textContent = editing ? "Modification du bon " : "Nouveau dépôt ";
  $("composerNum").textContent = "n°" + num;
  $("cancelEdit").hidden = !editing;

  // Étapes : faite / en cours / verrouillée
  const done = { 1: addressOk(c), 2: false };
  document.querySelectorAll(".stageBtn").forEach((b) => {
    const n = +b.dataset.stageTarget;
    const current = n === state.stage;
    if (current) b.setAttribute("aria-current", "step");
    else b.removeAttribute("aria-current");
    b.toggleAttribute("data-done", done[n] && !current);
    b.setAttribute("aria-disabled", String(!canEnterStage(n)));
    const status = current ? "étape en cours" : done[n] ? "complétée" : canEnterStage(n) ? "à faire" : "verrouillée";
    // Nom accessible = texte visible (« 1 Lieu ») ; l'état est porté par
    // aria-current="step" et aria-disabled (WCAG 2.5.3 : pas d'aria-label divergent).
    b.removeAttribute("aria-label");
    void status;
  });

  // Barre d'action
  const next = $("stageNext");
  const back = $("stageBack");
  back.hidden = state.stage === 1;
  let label = "Continuer";
  let ready = true;
  let hint = "";
  if (state.stage === 1) {
    ready = addressOk(c);
    label = "Choisir les déchets";
    if (!ready && !c.rue && suggested) {
      ready = true;
      label = `C'est ${suggested.r.rue}`;
      hint = "La plus proche de vous. Sinon, touchez la bonne ci-dessus.";
    }
    if (!ready) hint = c.rue ? "Choisissez le secteur pour continuer." : "";
  } else {
    // Déchets : on enregistre directement (la ligne du rapport est affichée au-dessus).
    ready = wastesOk(c);
    label = editing ? `Mettre à jour le bon n°${num}` : "Enregistrer le dépôt";
    if (!ready) hint = "Touchez au moins un déchet.";
  }
  const saving = state.stage === 2;
  // Pendant la coche de confirmation, le bouton garde son état « Enregistré ».
  if (!saveTimer) {
    $("stageNextLabel").textContent = label;
    next.querySelector("use").setAttribute("href", saving ? "#i-check" : "#i-arrow-right");
  }
  if (saving) next.setAttribute("aria-label", editing ? label : `Enregistrer le dépôt n°${num}`);
  else next.removeAttribute("aria-label");
  next.setAttribute("aria-disabled", String(!ready));
  $("stageHint").textContent = hint;

  // Même adresse
  const last = state.bps[state.bps.length - 1];
  const dup = $("duplicateLast");
  dup.hidden = !last || editing || !!c.rue;
  if (last) $("duplicateLastLabel").textContent = `Même adresse que n°${state.bps.length}`;

  $("mapHint").classList.toggle("is-hidden", !!c.rue || state.bps.length > 0);
  if (state.stage === 2) renderPreview();
}

export function renderAllComposer() {
  renderPlace();
  renderPrecisions();
  renderWastes();
  renderComposer();
}

/* ═════════════ Liaisons ═════════════ */

export function initComposer(opts = {}) {
  hooks = { ...hooks, ...opts };
  $("placeCollecte").onclick = () => state.current.rue && openCollecte(state.current.rue, state.current.numero);

  // Rue
  const streetInput = $("streetInput");
  streetInput.addEventListener("input", () => {
    $("streetClear").hidden = !streetInput.value;
    if (state.current.rue && streetInput.value !== state.current.rue.rue) {
      state.current.rue = null;
      state.current.secteur = null;
      map.setTarget(null, { fly: false });
      renderPlace();
      renderComposer();
    }
    showStreetSuggest(streetInput.value, (r) => chooseRue(r));
  });
  streetInput.addEventListener("focus", () => {
    if (streetInput.value && !state.current.rue) showStreetSuggest(streetInput.value, (r) => chooseRue(r));
  });
  bindComboKeys(streetInput, $("streetSuggest"));
  $("streetClear").onclick = clearRue;
  $("changeStreet").onclick = clearRue;
  $("locateBtn").onclick = () => useMyPosition($("locateBtn"));
  $("mapLocate").onclick = () => useMyPosition($("mapLocate"));
  $("duplicateLast").onclick = duplicateLastAddress;

  // Secteur
  $("sectorPicker").innerHTML = SECTEURS.map(
    (s) => `<button type="button" class="sectorOpt" role="radio" data-s="${s}" style="${secStyle(s)}" aria-checked="false">${nomSecteur(s)}</button>`,
  ).join("");
  $("sectorPicker").querySelectorAll(".sectorOpt").forEach((b) => {
    b.onclick = () => setSector(b.dataset.s, false);
    b.onkeydown = (e) => {
      const i = SECTEURS.indexOf(b.dataset.s);
      const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const s = SECTEURS[(i + d + SECTEURS.length) % SECTEURS.length];
      setSector(s, false);
      $("sectorPicker").querySelector(`[data-s="${s}"]`).focus();
    };
  });
  $("sectorTag").onclick = () => {
    const open = $("sectorPicker").hidden;
    $("sectorPicker").hidden = !open;
    $("sectorTag").setAttribute("aria-expanded", String(open));
  };

  // Numéro
  let numTimer;
  $("numeroRue").addEventListener("input", (e) => {
    state.current.numero = e.target.value.replace(/[^\d a-zA-Z/-]/g, "").slice(0, 8);
    if (e.target.value !== state.current.numero) e.target.value = state.current.numero;
    renderComposer();
    save();
    clearTimeout(numTimer);
    numTimer = setTimeout(() => {
      refineSector();
      renderPlaceCollecte();
    }, 450);
  });
  $("numeroRue").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.target.blur();
    }
  });

  // Emplacement précis
  document.querySelectorAll("#precField .toggle").forEach((b) => {
    b.onclick = () => {
      const list = state.current.precisions;
      const i = list.indexOf(b.dataset.key);
      i >= 0 ? list.splice(i, 1) : list.push(b.dataset.key);
      renderPrecisions();
      renderComposer();
      save();
    };
  });
  $("precCustom").addEventListener("input", (e) => {
    state.current.precisionCustom = e.target.value;
    save();
  });

  // Déchets
  const wasteInput = $("wasteInput");
  wasteInput.addEventListener("input", () => showWasteSuggest(wasteInput.value, addWaste));
  bindComboKeys(wasteInput, $("wasteSuggest"), () => addWaste(resolveTypedWaste(wasteInput.value)));
  $("addWaste").onclick = () => {
    if (!wasteInput.value.trim()) {
      wasteInput.focus();
      return toast("Tapez un déchet, ou touchez-en un ci-dessous.");
    }
    addWaste(resolveTypedWaste(wasteInput.value));
  };
  // Déchet touché (fréquents ou famille ouverte) : le focus reste sur le même
  // bouton après le nouveau rendu (clavier, lecteur d'écran).
  const pickHandler = (e) => {
    const b = e.target.closest(".pick");
    if (!b) return;
    e.stopPropagation();
    const w = b.dataset.w;
    const box = e.currentTarget;
    const hadFocus = document.activeElement === b;
    toggleWaste(w);
    if (hadFocus) box.querySelector(`.pick[data-w="${CSS.escape(w)}"]`)?.focus({ preventScroll: true });
  };
  $("frequentWaste").addEventListener("click", pickHandler);
  $("catWaste").addEventListener("click", (e) => {
    if (!e.target.closest("[data-close]")) return pickHandler(e);
    e.stopPropagation();
    const cat = activeCat;
    activeCat = null;
    renderWastes();
    $("catTabs").querySelector(`.wasteFam[data-cat="${CSS.escape(cat)}"]`)?.focus({ preventScroll: true });
  });
  $("catTabs").addEventListener("click", (e) => {
    const t = e.target.closest(".wasteFam");
    if (!t) return;
    if (t.hasAttribute("data-more")) {
      othersOpen = !othersOpen;
      if (!othersOpen && activeCat && familyGroups().others.includes(activeCat)) activeCat = null;
      renderWastes();
      $("catTabs").querySelector(".wasteFam--more")?.focus({ preventScroll: true });
      return;
    }
    const cat = t.dataset.cat;
    activeCat = activeCat === cat ? null : cat;
    renderWastes();
    const card = $("catTabs").querySelector(`.wasteFam[data-cat="${CSS.escape(cat)}"]`);
    card?.focus({ preventScroll: true });
    if (!activeCat) return;
    // Animé à l'ouverture seulement : le panneau est réinséré à chaque déchet
    // touché, et clignoterait à chaque fois.
    const panel = $("catWaste");
    panel.classList.add("is-opening");
    panel.addEventListener("animationend", () => panel.classList.remove("is-opening"), { once: true });
    if (card) requestAnimationFrame(() => revealFamily(card));
  });

  // Étapes & barre d'action
  document.querySelectorAll(".stageBtn").forEach((b) => {
    b.onclick = () => {
      const r = go("terrain", +b.dataset.stageTarget);
      if (typeof r === "string") showBlocked(r);
    };
  });
  $("stageBack").onclick = () => go("terrain", Math.max(1, state.stage - 1));
  $("stageNext").onclick = () => {
    if (state.stage === 2) return saveBp();
    if (state.stage === 1 && !state.current.rue && suggested) confirmCandidate(suggested);
    const r = go("terrain", state.stage + 1);
    if (typeof r === "string") showBlocked(r);
  };
  $("cancelEdit").onclick = cancelEdit;

  onRoute((view) => {
    renderComposer();
    if (view !== "terrain" || state.stage === 2) hideSavedFlash();
    if (view !== "terrain") return;
    if (state.stage === 2) {
      renderPreview();
      placeFamPanel();
    }
  });

  // Changement de largeur (rotation, panneau) : le panneau des déchets suit sa rangée.
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(placeFamPanel, 120);
  });

  // Repli de la carte et mode clavier pendant la frappe : js/keyboard.js
  // (commun à toutes les vues).

  // Ferme les suggestions en touchant ailleurs
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".combo")) {
      hideSuggestions($("streetSuggest"), streetInput);
      hideSuggestions($("wasteSuggest"), wasteInput);
    }
  });
}

function showBlocked(msg) {
  const hint = $("stageHint");
  hint.textContent = msg;
  replay(hint, "is-ticking");
  haptic([14, 60, 14]);
  // Le message est déjà sous le bouton : pas de doublon en toast, sauf si
  // l'aide est masquée (téléphone en paysage).
  if (!hint.offsetParent) toast(msg, null, "warn");
}
