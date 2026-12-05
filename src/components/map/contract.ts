import type { Category } from "../../lib/routes.ts";

export const MAP_MARKERS_URL = "/map-markers.json";

// Astro's auto persist ids collide (docs/findings/0003).
export const MAP_LAYER_ID = "map-layer";

export const FULLSCREEN_MAP_PATHS: readonly string[] = ["/", "/status"];

export const MARKER_COLORS: Record<Category, string> = {
  project: "#ff5031",
  kap92: "#0009f3",
};
