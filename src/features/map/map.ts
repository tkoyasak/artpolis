import type { Category } from "../../data/routes.ts";

export const MAP_MARKERS_URL = "/map-markers.json";

// Explicit id/persist name — Astro's auto persist ids collided (docs/findings/0003).
export const MAP_LAYER_ID = "map-layer";

// Shared by the layout's server-side hide and the map script, so they can't drift.
export const FULLSCREEN_MAP_PATHS: readonly string[] = ["/", "/status"];

// global.css's --color-project/--color-kap92 must match (pinned by tests/css-contract.test.ts).
export const MARKER_COLORS: Record<Category, string> = {
  project: "#ff5031",
  kap92: "#0009f3",
};

// One marker per entry, served to the vanilla map island.
export type MapEntry = {
  href: string; // shared key with the table row
  name: string;
  category: Category;
  visited: boolean;
  lat: number;
  lng: number;
};

export type Padding = { top: number; right: number; bottom: number; left: number };

// The initial camera's padding. Below sm the fixed table panel covers
// everything above the bottom 40svh, so the frame is padded into the strip
// under it — also on panel-less pages (a deep-linked detail page), whose
// camera persists, by deriving the panel's bottom from the viewport.
export function fitPadding(
  belowSm: boolean,
  panelBottom: number | null,
  viewportHeight: number,
): Padding {
  if (!belowSm) return { top: 64, right: 64, bottom: 64, left: 64 };
  return { top: (panelBottom ?? 0.6 * viewportHeight) + 16, right: 32, bottom: 32, left: 32 };
}

// The clip-path that crops the map layer to a `side`-px square centered on the
// focused marker's on-screen point (docs/adr/0007).
export function focusClipPath(
  point: { x: number; y: number },
  layer: { width: number; height: number },
  side: number,
): string {
  const half = side / 2;
  return (
    `inset(${point.y - half}px ${layer.width - point.x - half}px ` +
    `${layer.height - point.y - half}px ${point.x - half}px)`
  );
}

// The focused entry's coordinates from <body>'s data attributes (set by
// Base.astro's `mapFocus`), as maplibre's [lng, lat]; null off detail pages.
export function focusLngLat(dataset: DOMStringMap): [number, number] | null {
  const { mapLat, mapLng } = dataset;
  if (mapLat === undefined || mapLng === undefined) return null;
  return [Number(mapLng), Number(mapLat)];
}

if (import.meta.vitest) {
  const { expect, test } = import.meta.vitest;

  test("above sm the camera frame is padded evenly — no panel covers the map there", () => {
    expect(fitPadding(false, 500, 800)).toEqual({ top: 64, right: 64, bottom: 64, left: 64 });
  });

  test("below sm the frame starts under the table panel, so the initial view lands in the visible strip", () => {
    expect(fitPadding(true, 480, 800).top).toBe(496);
  });

  test("below sm with no panel on the page, the panel's bottom is derived from the viewport (60%), so a deep-linked detail page frames the same strip", () => {
    expect(fitPadding(true, null, 1000).top).toBe(616);
  });

  test("the focus crop leaves exactly a side×side box centered on the marker", () => {
    const clip = focusClipPath({ x: 100, y: 150 }, { width: 400, height: 300 }, 40);
    expect(clip).toBe("inset(130px 280px 130px 80px)");
    const [top, right, bottom, left] = [...clip.matchAll(/(-?[\d.]+)px/g)].map((m) => Number(m[1]));
    expect(400 - left! - right!).toBe(40);
    expect(300 - top! - bottom!).toBe(40);
  });

  test("a focus crop near the edge goes negative instead of clamping, so the square stays centered on the marker", () => {
    expect(focusClipPath({ x: 10, y: 10 }, { width: 400, height: 300 }, 40)).toBe(
      "inset(-10px 370px 270px -10px)",
    );
  });

  test("focus coordinates come out as [lng, lat] — maplibre's order, the reverse of the data attributes'", () => {
    expect(focusLngLat({ mapLat: "32.8", mapLng: "130.7" })).toEqual([130.7, 32.8]);
  });

  test("a page without both focus attributes has no focus, so the map stays uncropped", () => {
    expect(focusLngLat({})).toBeNull();
    expect(focusLngLat({ mapLat: "32.8" })).toBeNull();
  });
}
