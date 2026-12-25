// Micro-interactions qui confirment un geste. Adaptées de UI Moments
// (guanmo-ai, licence MIT, voir assets/licences/UI-Moments.txt) :
// Odometer, Paper Plane, Hold to Confirm. Sans mouvement si l'agent l'a demandé.

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Nombre qui roule vers sa nouvelle valeur. Le texte est juste tout de suite. */
export function rollNumber(el, value) {
  const text = String(value);
  const before = el.textContent;
  if (before === text) return;
  el.textContent = text;
  if (!before || el.hidden || !el.offsetParent || still()) return;
  const up = Number(text) > Number(before) ? 1 : -1;
  el.animate([{ transform: `translateY(${up * 45}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.2,.9,.34,1.16)" });
}

/** L'icône du bouton s'envole : la messagerie s'ouvre (ne dit pas « envoyé »). */
export function flyIcon(btn) {
  const svg = btn?.querySelector("svg.icon");
  if (!svg || still()) return;
  const plane = svg.cloneNode(true);
  plane.classList.add("flyIcon");
  const [b, i] = [btn.getBoundingClientRect(), svg.getBoundingClientRect()];
  plane.style.left = `${i.left - b.left - btn.clientLeft}px`;
  plane.style.top = `${i.top - b.top - btn.clientTop}px`;
  btn.append(plane);
  plane
    .animate(
      [
        { transform: "none", opacity: 1 },
        { transform: "translate(-4px, 3px) rotate(8deg)", opacity: 1, offset: 0.2 },
        { transform: "translate(90px, -56px) rotate(-14deg) scale(.6)", opacity: 0 },
      ],
      { duration: 620, easing: "cubic-bezier(.5,0,.75,0)" },
    )
    .finished.finally(() => plane.remove());
}

/**
 * Appui maintenu : le bouton se remplit, puis `onHold`. Un appui bref garde le
 * comportement normal du bouton (onclick), au clavier comme au lecteur d'écran.
 */
export function bindHold(btn, onHold, ms = 1100) {
  const fill = document.createElement("span");
  fill.className = "holdFill";
  fill.setAttribute("aria-hidden", "true");
  btn.prepend(fill);
  let timer = null;
  let run = null;
  let done = false;
  const release = () => {
    clearTimeout(timer);
    timer = null;
    run?.cancel();
    run = null;
  };
  btn.addEventListener("pointerdown", (e) => {
    if (e.button || btn.disabled) return;
    done = false;
    release();
    run = fill.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: ms, easing: "cubic-bezier(.45,0,.6,1)", fill: "forwards" });
    timer = setTimeout(() => {
      done = true;
      release();
      onHold();
    }, ms);
  });
  for (const type of ["pointerup", "pointerleave", "pointercancel"]) btn.addEventListener(type, release);
  btn.addEventListener("contextmenu", (e) => e.preventDefault()); // appui long sur téléphone
  // Le « clic » qui suit un appui maintenu ne compte pas.
  btn.addEventListener(
    "click",
    (e) => {
      if (!done) return;
      done = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
}
