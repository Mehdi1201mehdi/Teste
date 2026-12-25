// Accueil : où en est la tournée, et quoi faire maintenant.
// Contrat (app.js) : initDashboard(hooks) construit la structure une fois ;
// renderDashboard() met à jour les parties dynamiques.
// Aucune donnée inventée : tout vient de state.bps (1 bon = 1 dépôt) ; une
// heure n'est affichée que si le bon porte un horodatage réel (createdAt).

import { state } from "./storage.js";
import { SECTEURS, TITRE, secStyle } from "./sectors.js";
import { adresseText } from "./bp.js";
import { bpWhen, esc, plural, dateFr, todayISO } from "./utils.js";
import { dateLongue, dechet, upperFirst } from "./phrase.js";
import { sectorMapSvg } from "./sectorMap.js";
import { rollNumber } from "./motion.js";
import { sectorName } from "./components.js";

const hooks = { edit: () => {}, reveal: () => {}, locate: () => {}, sector: () => {} };
const RECENT_MAX = 4;

let root = null;
let refs = {};
let recentSig = "";
let mapSig = "";
let seen = null; // bons déjà montrés sur la maquette (les nouveaux y tombent)
let saveFailed = false;

const icon = (id) => `<svg class="icon" aria-hidden="true"><use href="#i-${id}"></use></svg>`;

const setText = (el, txt) => {
  if (el && el.textContent !== txt) el.textContent = txt;
};

/** Jour local (AAAA-MM-JJ) d'un horodatage ISO, "" s'il est absent ou invalide. */
function dayOf(iso) {
  const t = Date.parse(iso || "");
  if (!t) return "";
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* ═════════════ Structure (construite une fois) ═════════════ */

function build() {
  root.innerHTML = `
  <section class="hero" aria-labelledby="homeTitle">
    <div class="hero__text">
      <p class="hero__date" data-r="date"></p>
      <h2 class="hero__title" id="homeTitle"><b data-r="count"></b> <span data-r="countLabel"></span></h2>
      <p class="hero__facts" id="homeFacts" data-r="facts"></p>
    </div>
    <div class="hero__map" id="homeMap" data-r="map"></div>
    <div class="hero__cta">
      <button type="button" class="btn heroBtn" id="homeNew" data-view-target="terrain" data-new="1">${icon("plus")}<span data-r="newLabel">Relever un dépôt</span></button>
      <button type="button" class="btn heroBtn heroBtn--alt" id="homeLocate" data-r="locate">${icon("locate")}<span>Ici</span><span class="visually-hidden">, relever un dépôt à ma position GPS</span></button>
    </div>
  </section>

  <div class="homeGrid">
    <section class="notice" id="homeAlert" data-r="alert" role="status" hidden>
      ${icon("alert")}
      <div>
        <h3>Tournée précédente à clôturer</h3>
        <p data-r="alertText"></p>
        <div class="notice__actions">
          <button type="button" class="btn btn--primary" data-view-target="rapport" data-rp-tab="message">Voir le rapport</button>
          <button type="button" class="linkBtn" data-open-settings>Changer la date</button>
        </div>
      </div>
    </section>

    <button type="button" class="goRow goRow--main" id="homeReport" data-view-target="rapport" data-rp-tab="message" data-r="report">
      ${icon("send")}
      <span class="goRow__text"><b>Envoyer le rapport</b><small data-r="reportText"></small></span>
      ${icon("arrow-right")}
    </button>

    <section class="recent" aria-labelledby="homeRecentTitle" data-r="recentBox">
      <div class="homeHead">
        <h3 id="homeRecentTitle">Derniers dépôts</h3>
        <button type="button" class="linkBtn" id="homeAll" data-r="seeAll">Tout voir${icon("arrow-right")}</button>
      </div>
      <ol class="recentList" id="homeRecent"></ol>
    </section>

    <section class="steps" aria-labelledby="homeStepsTitle" data-r="steps">
      <h3 id="homeStepsTitle">Le déroulé d'une tournée</h3>
      <ol>
        <li><b>Relevez</b> chaque dépôt : le lieu, puis les déchets.</li>
        <li><b>Relisez</b> le rapport : il se rédige tout seul, classé par secteur.</li>
        <li><b>Envoyez-le</b> avec Outlook, puis clôturez la tournée.</li>
      </ol>
    </section>

    <div class="homeSide">
      <button type="button" class="goRow" id="homeCollecte" data-view-target="collecte">
        ${icon("calendar")}
        <span class="goRow__text"><b>Quand passe la benne&nbsp;?</b><small>Avant de relever des sacs</small></span>
        ${icon("arrow-right")}
      </button>
      <p class="homeSaved" id="homeSaved" data-r="save"></p>
    </div>
  </div>`;

  refs = {};
  root.querySelectorAll("[data-r]").forEach((el) => (refs[el.dataset.r] = el));

  // Délégation : la liste et la carte sont reconstruites quand elles changent.
  root.querySelector("#homeRecent").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-act]");
    const i = Number(b?.dataset.i);
    if (!b || !state.bps[i]) return;
    hooks[b.dataset.act](i);
  });
  const openSector = (e) => {
    const g = e.target.closest(".sec.is-on, .sign");
    if (!g || (e.type === "keydown" && e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    hooks.sector(g.dataset.sector);
  };
  refs.map.addEventListener("click", openSector);
  refs.map.addEventListener("keydown", openSector);
  refs.locate.onclick = () => hooks.locate();
  refs.seeAll.onclick = () => hooks.sector("all");
}

/* ═════════════ Parties dynamiques ═════════════ */

function renderHero(n, counts, today) {
  setText(refs.date, upperFirst(dateLongue(today)));
  refs.count.hidden = !n;
  rollNumber(refs.count, n);
  setText(refs.countLabel, n ? (n > 1 ? "dépôts relevés" : "dépôt relevé") : "Prêt pour la tournée");

  const touched = counts.filter((c) => c.n).length;
  const streets = new Set(state.bps.map((b) => b.rue)).size;
  const wastes = state.bps.reduce((sum, b) => sum + (b.wastes || []).length, 0);
  setText(refs.facts, n ? `${touched} ${touched > 1 ? "secteurs" : "secteur"} sur 5 · ${plural(streets, "rue")} · ${plural(wastes, "déchet")}` : "Chaque dépôt relevé se posera sur la maquette d'Amiens.");

  // Saisie commencée : le bouton principal la reprend là où elle en était.
  const c = state.current || {};
  const btn = root.querySelector("#homeNew");
  const editing = state.editing != null;
  const draft = editing || !!c.rue || (c.wastes || []).length > 0;
  btn.toggleAttribute("data-new", !draft);
  setText(refs.newLabel, editing ? `Reprendre le bon n°${state.editing + 1}` : draft ? "Reprendre la saisie" : "Relever un dépôt");
  refs.locate.hidden = !state.gps || draft;

  // Redessinée seulement à l'écran : un dépôt relevé dans Terrain tombe sur la
  // maquette au retour à l'Accueil, sous les yeux de l'agent.
  if (state.view !== "accueil") return;
  const sig = JSON.stringify(state.bps.map((b) => [b.id, b.rue, b.secteur]));
  if (sig === mapSig) return;
  mapSig = sig;
  const fresh = new Set(seen ? state.bps.map((b) => b.id).filter((id) => !seen.has(id)) : []);
  seen = new Set(state.bps.map((b) => b.id));
  sectorMapSvg(counts, state.bps, fresh).then((svg) => {
    if (sig === mapSig) refs.map.innerHTML = svg;
  });
}

/** Bons d'un jour antérieur encore enregistrés : la tournée d'avant n'est pas clôturée. */
function renderAlert(n, today) {
  // Bons sans heure gardés au changement de jour : datés de la tournée retenue
  // par app.js (state.staleSince), jamais d'une heure inventée.
  const stale = state.staleSince && state.staleSince < today ? state.staleSince : "";
  const old = state.bps
    .map((b) => dayOf(b.createdAt) || (b.createdAt ? "" : stale))
    .filter((d) => d && d < today)
    .sort();
  refs.alert.hidden = !old.length;
  if (!old.length) return;
  const k = old.length;
  const when = old[0] === old[k - 1] ? `du ${dateLongue(old[0])}` : `relevés depuis le ${dateLongue(old[0])}`;
  setText(refs.alertText, `${k === n ? plural(k, "bon") : `${k} bons sur ${n}`} ${when} ${k > 1 ? "sont encore enregistrés" : "est encore enregistré"}. Le rapport serait daté du ${dateFr(state.date)}.`);
}

function rowHtml(bp, i) {
  const wastes = upperFirst((bp.wastes || []).map(dechet).join(", "));
  const when = bpWhen(bp) || "Heure non enregistrée";
  const address = esc(adresseText(bp));
  return `<li class="recentRow${state.editing === i ? " is-editing" : ""}" style="${secStyle(bp.secteur)}">
    <button type="button" class="recentRow__main" data-act="reveal" data-i="${i}">
      <span class="bpNum"><span class="visually-hidden">Bon n°</span>${i + 1}</span>
      <span class="recentRow__body"><b>${address}</b><span>${esc(wastes)}</span><small>${esc(sectorName(bp.secteur))} · ${esc(when)}</small></span>
    </button>
    <button type="button" class="iconBtn recentRow__edit" data-act="edit" data-i="${i}" aria-label="Modifier le bon n°${i + 1}, ${address}">${icon("pencil")}</button>
  </li>`;
}

function renderRecent(n) {
  refs.recentBox.hidden = !n;
  refs.steps.hidden = n > 0;
  refs.seeAll.hidden = n <= RECENT_MAX;
  const from = Math.max(0, n - RECENT_MAX);
  const list = state.bps.map((bp, i) => ({ bp, i })).slice(from).reverse();
  const sig = JSON.stringify([state.editing, todayISO(), list]);
  if (sig === recentSig) return;
  recentSig = sig;
  root.querySelector("#homeRecent").innerHTML = list.map(({ bp, i }) => rowHtml(bp, i)).join("");
}

/** État de sauvegarde, toujours vrai. */
function renderSave() {
  if (!refs.save) return;
  refs.save.classList.toggle("is-error", saveFailed);
  setText(refs.save, saveFailed ? "Sauvegarde impossible : stockage plein. Exportez vos bons depuis les Réglages." : "Tout est enregistré au fur et à mesure sur cet appareil.");
}

export function renderDashboard() {
  if (!root) return;
  const n = state.bps.length;
  const today = todayISO();
  const counts = SECTEURS.map((s) => ({ s, title: TITRE[s], n: state.bps.filter((b) => b.secteur === s).length }));
  renderHero(n, counts, today);
  renderAlert(n, today);
  renderRecent(n);
  refs.report.hidden = !n;
  setText(refs.reportText, state.mailCustom ? "Texte modifié à la main, prêt à partir" : `${plural(n, "dépôt")}, déjà rédigé`);
  renderSave();
}

export function initDashboard(opts = {}) {
  Object.assign(hooks, opts);
  root = document.getElementById("viewAccueil");
  if (!root) return;
  build();
  document.addEventListener("bv:saved", () => {
    saveFailed = false;
    renderSave();
  });
  document.addEventListener("bv:savefail", () => {
    saveFailed = true;
    renderSave();
  });
  renderDashboard();
}
