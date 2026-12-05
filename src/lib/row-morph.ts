import { navigate } from "astro:transitions/client";

import { normalizePath } from "./routes.ts";
import { rowTransitionName } from "./transition-name.ts";

export function navigateWithRowMorph(href: string): void {
  rowAt(document, href)?.style.setProperty("view-transition-name", rowTransitionName(href));
  navigate(href);
}

const rowAt = (doc: Document, href: string) =>
  doc.querySelector<HTMLElement>(`[data-row-href="${href}"]`);

let installed = false;

export function installReturnMorph(): void {
  if (installed) return;
  installed = true;
  document.addEventListener("astro:before-swap", (event) => {
    const from = normalizePath(event.from.pathname);
    const row = rowAt(event.newDocument, from);
    if (!row) return;
    row.style.setProperty("view-transition-name", rowTransitionName(from));

    const transition = event.viewTransition;
    if (!transition) return;
    if (row.hasAttribute("data-row-flourish")) {
      row.classList.add("outline");
      transition.ready.finally(() => rowAt(document, from)?.classList.remove("outline"));
    }
    transition.finished.finally(() =>
      rowAt(document, from)?.style.removeProperty("view-transition-name"),
    );
  });
}
