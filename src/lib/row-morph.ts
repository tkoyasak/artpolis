import { navigate } from "astro:transitions/client";

import { rowTransitionName } from "./transition-name.ts";

export function navigateWithRowMorph(href: string): void {
  document
    .querySelector<HTMLElement>(`[data-row-href="${href}"]`)
    ?.style.setProperty("view-transition-name", rowTransitionName(href));
  navigate(href);
}
