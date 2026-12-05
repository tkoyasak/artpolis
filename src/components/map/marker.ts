import type { MapMarker } from "../../data/map-markers.ts";
import { MARKER_COLORS } from "./contract.ts";

export type MarkerHandlers = {
  enter: () => void;
  leave: () => void;
  activate: () => void;
};

export function createMarkerElement(marker: MapMarker, on: MarkerHandlers): HTMLElement {
  const element = document.createElement("div");
  element.className = "map-marker";
  element.setAttribute("role", "button");
  element.setAttribute("tabindex", "0");
  element.setAttribute("aria-label", marker.name);
  element.dataset.href = marker.href;

  const dot = document.createElement("div");
  dot.className = marker.visited ? "map-marker-dot map-marker-visited" : "map-marker-dot";
  dot.style.setProperty("--marker-color", MARKER_COLORS[marker.category]);
  element.appendChild(dot);

  element.addEventListener("mouseenter", on.enter);
  element.addEventListener("mouseleave", on.leave);
  element.addEventListener("focus", on.enter);
  element.addEventListener("blur", on.leave);
  element.addEventListener("click", on.activate);
  element.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    on.activate();
  });
  // Out of maplibre's touch pipeline (docs/findings/0006).
  element.addEventListener("touchstart", (event) => event.stopPropagation());
  element.addEventListener("touchend", (event) => event.stopPropagation());

  return element;
}
