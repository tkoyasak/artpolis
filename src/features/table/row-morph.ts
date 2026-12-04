import { navigate } from "astro:transitions/client";

import { normalizePath } from "../../data/routes.ts";
import { rowTransitionName } from "./spec.ts";

// Re-exported so TableView needn't import astro:transitions/client itself
// (docs/adr/0011).
export { navigate };

// Navigate via the ClientRouter — window.location would full-reload and
// rebuild the persisted map. Tag the matching row on the current page first,
// so it morphs into its counterpart on the destination page.
export function navigateWithRowMorph(href: string): void {
  rowAt(document, href)?.style.setProperty("view-transition-name", rowTransitionName(href));
  navigate(href);
}

// A modified click asks the browser for its own behavior (new tab, window,
// download); client-side navigation must stand aside.
export function isModifiedClick(
  event: Pick<MouseEvent, "metaKey" | "ctrlKey" | "shiftKey" | "altKey">,
): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

const rowAt = (doc: Document, href: string) =>
  doc.querySelector<HTMLElement>(`[data-row-href="${href}"]`);

let installed = false;

// The return trip: on swap, name the incoming document's row for the page we
// leave so it morphs back, then clean up (docs/adr/0006). A document-level
// listener, since the incoming island hydrates only after the snapshot
// (docs/adr/0011).
export function installReturnMorph(): void {
  if (installed) return;
  installed = true;
  document.addEventListener("astro:before-swap", (event) => {
    const from = normalizePath(event.from.pathname);
    const row = rowAt(event.newDocument, from);
    if (!row) return;
    row.style.setProperty("view-transition-name", rowTransitionName(from));

    const vt = event.viewTransition;
    if (!vt) return;
    if (row.hasAttribute("data-row-flourish")) {
      row.classList.add("outline");
      vt.ready.finally(() => rowAt(document, from)?.classList.remove("outline"));
    }
    vt.finished.finally(() => rowAt(document, from)?.style.removeProperty("view-transition-name"));
  });
}
