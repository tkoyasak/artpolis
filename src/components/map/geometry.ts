export type Padding = { top: number; right: number; bottom: number; left: number };

export function fitPadding(
  belowSm: boolean,
  panelBottom: number | null,
  viewportHeight: number,
): Padding {
  if (!belowSm) return { top: 64, right: 64, bottom: 64, left: 64 };
  return { top: (panelBottom ?? 0.6 * viewportHeight) + 16, right: 32, bottom: 32, left: 32 };
}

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

export type LngLat = [number, number];

export type LayerPage =
  | { kind: "hidden" }
  | { kind: "fullscreen" }
  | { kind: "focus"; lngLat: LngLat };

export type LayerStyle = { display: "" | "none"; clipPath: string };

export function layerStyle(
  page: LayerPage,
  focusClip: ((lngLat: LngLat) => string) | null,
): LayerStyle {
  switch (page.kind) {
    case "hidden":
      return { display: "none", clipPath: "" };
    case "fullscreen":
      return { display: "", clipPath: "" };
    case "focus":
      return { display: "", clipPath: focusClip ? focusClip(page.lngLat) : "inset(100%)" };
  }
}

export function focusLngLat(dataset: DOMStringMap): LngLat | null {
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

  test("off the map pages the layer is hidden", () => {
    expect(layerStyle({ kind: "hidden" }, null).display).toBe("none");
  });

  test("a fullscreen map page shows the whole layer uncropped", () => {
    expect(layerStyle({ kind: "fullscreen" }, () => "inset(1px)")).toEqual({
      display: "",
      clipPath: "",
    });
  });

  test("on a detail page before the map exists the layer is fully clipped, so the empty layer never blocks the page's links", () => {
    expect(layerStyle({ kind: "focus", lngLat: [130.7, 32.8] }, null)).toEqual({
      display: "",
      clipPath: "inset(100%)",
    });
  });

  test("on a detail page with the map ready the layer is cropped around the focused coordinates", () => {
    const clip = (lngLat: LngLat) => `crop(${lngLat.join(",")})`;
    expect(layerStyle({ kind: "focus", lngLat: [130.7, 32.8] }, clip).clipPath).toBe(
      "crop(130.7,32.8)",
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
