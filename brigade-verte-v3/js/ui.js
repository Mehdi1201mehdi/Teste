// Éléments transverses : toast, confirmation modale, bandeau hors connexion.

import { $ } from "./utils.js";

/* ─── Toasts ───
   Quatre tons : "" (info), "ok" (succès), "warn" (alerte), "error".
   Toujours placés AU-DESSUS de la barre d'action visible : un message ne doit
   jamais masquer le bouton qui permet d'enchaîner. Fermeture manuelle possible,
   minuterie suspendue tant que le doigt/la souris/le focus est dessus. */
const TOAST_MS = { "": 2600, ok: 2600, warn: 4800, error: 6500 };
let toastTimer;
let toastRemaining = 0;
let toastStarted = 0;

function hideToast() {
  clearTimeout(toastTimer);
  $("toast")?.classList.remove("show");
}

function armToast(ms) {
  clearTimeout(toastTimer);
  toastRemaining = ms;
  toastStarted = Date.now();
  toastTimer = setTimeout(hideToast, ms);
}

/**
 * Hauteur occupée en bas de l'écran (px) par ce qui y est collé : la barre de
 * navigation basse (mobile) puis, empilées dessus, la barre d'action du
 * Terrain ou la barre d'envoi du Rapport. Le toast se pose 12 px au-dessus.
 */
function toastOffset() {
  const vh = window.innerHeight;
  let edge = vh; // bord haut de la pile collée en bas
  const nav = document.querySelector(".sidebar");
  if (nav) {
    const r = nav.getBoundingClientRect();
    // Barre basse seulement (le rail et la barre latérale sont verticaux).
    if (r.height && r.width > r.height && r.bottom >= vh - 2) edge = Math.min(edge, r.top);
  }
  document.querySelectorAll(".actionBar, .sendBar").forEach((b) => {
    const r = b.getBoundingClientRect();
    if (r.height && r.top < vh && r.bottom >= edge - 4 && r.bottom <= vh + 2) edge = Math.min(edge, r.top);
  });
  return Math.max(0, Math.round(vh - edge));
}

/** Recale un toast affiché (changement de vue : barres d'action différentes). */
export function placeToast() {
  const el = $("toast");
  if (el && el.classList.contains("show")) el.style.setProperty("--toast-lift", toastOffset() + "px");
}

/**
 * Message transitoire. `action` { label, onClick } : bouton d'action (ex. Annuler),
 * qui prolonge l'affichage. `tone` : "" | "ok" | "warn" | "error".
 */
export function toast(message, action, tone = "") {
  const el = $("toast");
  if (!el) return;
  const t = TOAST_MS[tone] != null ? tone : "";
  el.textContent = "";
  el.dataset.tone = t;
  // Annonce par deux zones permanentes (une polie, une prioritaire) : changer
  // le rôle d'une zone au moment où son texte change n'est pas annoncé de
  // façon fiable. Les alertes interrompent le lecteur d'écran, les infos attendent.
  announce(message + (action && action.label ? ` — bouton « ${action.label} » disponible.` : ""), t === "error" || t === "warn");

  const span = document.createElement("span");
  span.className = "toastText";
  span.textContent = message;
  el.appendChild(span);
  if (action && action.label) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "toastAction";
    btn.textContent = action.label;
    btn.onclick = () => {
      hideToast();
      action.onClick();
    };
    el.appendChild(btn);
  }
  const close = document.createElement("button");
  close.type = "button";
  close.className = "toastClose";
  close.setAttribute("aria-label", "Fermer le message");
  close.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-x"></use></svg>';
  close.onclick = hideToast;
  el.appendChild(close);

  el.style.setProperty("--toast-lift", toastOffset() + "px");
  el.classList.remove("show", "is-nudge");
  void el.offsetWidth; // relance l'entrée si un toast était déjà affiché
  el.classList.add("show");
  if (t === "warn" || t === "error") el.classList.add("is-nudge");
  armToast(action ? Math.max(5500, TOAST_MS[t]) : TOAST_MS[t]);
  if (t === "ok") haptic(12);
  else if (t === "warn" || t === "error") haptic([14, 60, 14]);
}

let announceTimer;
function announce(message, urgent) {
  const polite = $("livePolite");
  const assertive = $("liveAssertive");
  if (!polite || !assertive) return;
  clearTimeout(announceTimer);
  polite.textContent = "";
  assertive.textContent = "";
  // Court délai : un texte identique au précédent est quand même relu.
  announceTimer = setTimeout(() => ((urgent ? assertive : polite).textContent = message), 60);
}

/** Pause de la minuterie pendant l'interaction (lecture, visée du bouton). */
export function initToast() {
  const el = $("toast");
  if (!el) return;
  const pause = () => {
    if (!el.classList.contains("show")) return;
    clearTimeout(toastTimer);
    toastRemaining -= Date.now() - toastStarted;
  };
  const resume = () => {
    if (el.classList.contains("show")) armToast(Math.max(1200, toastRemaining));
  };
  // Écarter du doigt, vers le bas (geste de Sonner, emilkowalski, licence MIT).
  let y0 = null;
  let t0 = 0;
  el.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || e.target.closest("button")) return;
    [y0, t0] = [e.clientY, e.timeStamp];
    el.setPointerCapture(e.pointerId);
    el.classList.add("is-held");
  });
  el.addEventListener("pointermove", (e) => {
    if (y0 !== null) el.style.setProperty("--pull", `${Math.max(0, e.clientY - y0)}px`);
  });
  const drop = (e) => {
    if (y0 === null) return;
    const d = e.clientY - y0;
    y0 = null;
    el.classList.remove("is-held");
    el.style.removeProperty("--pull");
    if (e.type === "pointerup" && (d > 36 || (d > 10 && d / (e.timeStamp - t0) > 0.4))) hideToast();
  };
  el.addEventListener("pointerup", drop);
  el.addEventListener("pointercancel", drop);
  el.addEventListener("pointerenter", pause);
  el.addEventListener("pointerleave", resume);
  el.addEventListener("focusin", pause);
  el.addEventListener("focusout", resume);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hideToast();
  });
}

/**
 * Retour haptique discret (Android ; iOS l'ignore). Coupé si l'utilisateur
 * demande moins d'animations : même intention, « moins de stimulation ».
 */
export function haptic(pattern) {
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Pas de vibration avant un premier toucher (Chrome la bloque et le signale).
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    navigator.vibrate?.(pattern);
  } catch {
    /* navigateur sans vibration */
  }
}

/**
 * Confirmation accessible (remplace confirm()) — renvoie une promesse <boolean>.
 * `check` : case à cocher obligatoire avant de pouvoir confirmer (actions graves).
 */
export function confirmDialog({ title, text, ok = "Confirmer", danger = true, check = "" }) {
  const dlg = $("confirmDlg");
  if (!dlg || typeof dlg.showModal !== "function") {
    return Promise.resolve(window.confirm(`${title}\n\n${text}`));
  }
  $("confirmTitle").textContent = title;
  $("confirmText").textContent = text;
  const okBtn = $("confirmOk");
  okBtn.textContent = ok;
  okBtn.className = "btn " + (danger ? "btn--danger" : "btn--primary");
  const row = $("confirmCheckRow");
  const box = $("confirmCheck");
  row.hidden = !check;
  box.checked = false;
  $("confirmCheckText").textContent = check;
  okBtn.disabled = !!check;
  box.onchange = () => (okBtn.disabled = !box.checked);
  return new Promise((resolve) => {
    dlg.returnValue = "";
    dlg.addEventListener("close", () => resolve(dlg.returnValue === "ok"), { once: true });
    dlg.showModal();
    (check ? box : $("confirmCancel")).focus();
  });
}

/** Ferme une <dialog> en touchant le fond (hors du contenu). */
export function closeOnBackdrop(dlg) {
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) dlg.close("cancel");
  });
}

export function initOfflineBanner() {
  const banner = $("offlineBanner");
  const refresh = () => (banner.hidden = navigator.onLine);
  window.addEventListener("online", refresh);
  window.addEventListener("offline", refresh);
  refresh();
}

/** Relance une animation CSS de classe `cls` sur `el`. */
export function replay(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}
