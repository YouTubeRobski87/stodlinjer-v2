// Browser side of "öppet nu". The pages are prerendered, so the status can only
// be worked out here, from the visitor's own clock — see lib/hours.ts.
//
// Markup contract: an element with data-live-hours='[{"days":[...],...}]' (one
// pass-list) is filled with the status label and given the tone as a modifier
// class. Without JavaScript the element stays hidden and the plain opening-hours
// table beside it carries the information.

import { statusAt, type Hours } from "./hours.ts";

export const parseHours = (raw: string | undefined): Hours[] => {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? (v as Hours[]) : [];
  } catch {
    return [];
  }
};

export function paintLiveStatuses(now = new Date(), root: ParentNode = document): void {
  for (const el of root.querySelectorAll<HTMLElement>("[data-live-hours]")) {
    const st = statusAt(parseHours(el.dataset.liveHours), now);
    el.classList.remove("status--open", "status--soon", "status--closed", "status--unsure");
    if (!st) {
      el.hidden = true;
      continue;
    }
    el.classList.add(`status--${st.tone}`);
    el.textContent = st.label;
    el.hidden = false;
  }
}

let started = false;

/**
 * Paint now, then keep the labels honest while the page stays open. Safe to
 * call from several scripts on one page: it only starts once. Other code that
 * depends on the clock (the "Öppet nu" filter) listens for "live-status".
 */
export function startLiveStatus(): void {
  if (started) return;
  started = true;
  const run = () => {
    const now = new Date();
    paintLiveStatuses(now);
    document.dispatchEvent(new CustomEvent<Date>("live-status", { detail: now }));
  };
  run();
  window.setInterval(run, 60_000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) run();
  });
}
