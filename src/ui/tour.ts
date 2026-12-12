/**
 * First-visit guide: highlights each part of the page in turn with a short
 * explanation. Shown once (remembered in localStorage) and on demand.
 */
import { TOUR_STEPS, TOUR_STORAGE_KEY, type TourStep } from "./tourSteps";

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function tourSeen(): boolean {
  try {
    return localStorage.getItem(TOUR_STORAGE_KEY) === "1";
  } catch {
    return true;
  }
}

function markSeen(): void {
  try {
    localStorage.setItem(TOUR_STORAGE_KEY, "1");
  } catch {
    // Private mode: the guide may show again next time, which is harmless.
  }
}

export function startTour(): void {
  if (document.querySelector(".tour-backdrop")) return;
  // Only steps whose element is on the page now (e.g. no shared figure for one group).
  const steps = TOUR_STEPS.filter(
    (s) => s.target === null || document.querySelector(s.target),
  );
  const backdrop = el("div", "tour-backdrop");
  const spot = el("div", "tour-spot");
  const card = el("div", "tour-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-labelledby", "tour-title");
  const title = el("h2");
  title.id = "tour-title";
  const text = el("p");
  const count = el("span", "tour-count");
  const back = el("button", undefined, "← Anterior");
  const next = el("button", "primary", "Siguiente →");
  const skip = el("button", "tour-skip", "Salir de la guía");
  for (const b of [back, next, skip]) b.type = "button";
  const nav = el("div", "tour-nav");
  nav.append(count, back, next);
  card.append(title, text, nav, skip);
  document.body.append(backdrop, spot, card);
  let index = 0;

  const place = (step: TourStep) => {
    const target = step.target
      ? document.querySelector<HTMLElement>(step.target)
      : null;
    if (!target) {
      spot.hidden = true;
      backdrop.classList.add("dim");
      card.classList.add("centered");
      card.style.left = "";
      card.style.top = "";
      return;
    }
    backdrop.classList.remove("dim");
    card.classList.remove("centered");
    spot.hidden = false;
    const r = target.getBoundingClientRect();
    const pad = 6;
    spot.style.left = `${r.left - pad}px`;
    spot.style.top = `${r.top - pad}px`;
    spot.style.width = `${r.width + 2 * pad}px`;
    spot.style.height = `${r.height + 2 * pad}px`;
    const cw = card.offsetWidth;
    const ch = card.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    // Prefer below, then above, then to the right of the element.
    let top = r.bottom + 14;
    let left = Math.min(Math.max(12, r.left), vw - cw - 12);
    if (top + ch > vh - 12) top = r.top - ch - 14;
    if (top < 12) {
      top = Math.min(Math.max(12, r.top), vh - ch - 12);
      left =
        r.right + 14 + cw < vw ? r.right + 14 : Math.max(12, r.left - cw - 14);
    }
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
  };

  const show = () => {
    const step = steps[index] as TourStep;
    title.textContent = step.title;
    text.textContent = step.text;
    count.textContent = `${index + 1} de ${steps.length}`;
    back.disabled = index === 0;
    next.textContent = index === steps.length - 1 ? "Terminar" : "Siguiente →";
    const target = step.target
      ? document.querySelector<HTMLElement>(step.target)
      : null;
    if (target) target.scrollIntoView({ block: "center", behavior: "auto" });
    place(step);
    next.focus();
  };

  const reposition = () => place(steps[index] as TourStep);
  const close = () => {
    markSeen();
    backdrop.remove();
    spot.remove();
    card.remove();
    window.removeEventListener("resize", reposition);
    window.removeEventListener("scroll", reposition, true);
    document.removeEventListener("keydown", onKey);
    document.getElementById("tour-open")?.focus();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowRight") next.click();
    else if (e.key === "ArrowLeft" && index > 0) back.click();
  };

  back.addEventListener("click", () => {
    index = Math.max(0, index - 1);
    show();
  });
  next.addEventListener("click", () => {
    if (index === steps.length - 1) close();
    else {
      index++;
      show();
    }
  });
  skip.addEventListener("click", close);
  backdrop.addEventListener("click", close);
  window.addEventListener("resize", reposition);
  window.addEventListener("scroll", reposition, true);
  document.addEventListener("keydown", onKey);
  show();
}
