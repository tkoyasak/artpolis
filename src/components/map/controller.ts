import { type TransitionBeforePreparationEvent, navigate } from "astro:transitions/client";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
// Only the worker's URL; maplibre's ESM build fetches the worker from it.
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

import type { MapMarker } from "../../data/map-markers.ts";
import { $hovered, isMarkerOutlined } from "../../lib/hover.ts";
import { normalizePath } from "../../lib/routes.ts";
import { FULLSCREEN_MAP_PATHS, MAP_MARKERS_URL } from "./contract.ts";
import { fitPadding, focusClipPath, focusLngLat } from "./geometry.ts";
import { createMarkerElement } from "./marker.ts";
import { createSelection } from "./selection.ts";

const STYLE_URL = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";
const FOCUS_CLIP_PX = 256;
const INITIAL_CENTER: [number, number] = [130.7059, 32.8062]; // Kumamoto Castle
const INITIAL_ZOOM = 11;

const currentPath = (): string => normalizePath(location.pathname);
const currentFocus = (): [number, number] | null => focusLngLat(document.body.dataset);
const currentFocusHref = (): string | null => document.body.dataset.mapHref ?? null;
const currentPadding = () =>
  fitPadding(
    matchMedia("(width < 40rem)").matches,
    document.querySelector("[data-table-panel]")?.getBoundingClientRect().bottom ?? null,
    document.documentElement.clientHeight,
  );

let started = false;

export function startEntriesMap(container: HTMLElement, layer: HTMLElement): void {
  if (started) return;
  started = true;

  const markers = new Map<string, Marker>();
  let map: MapLibreMap | null = null;
  let loading = false;
  // docs/findings/0004
  let pendingMarker: string | null = null;

  const selection = createSelection({
    isTouch: () => matchMedia("(hover: none)").matches,
    focused: currentFocusHref,
    close: () => navigate(document.querySelector("[data-close]")?.getAttribute("href") ?? "/"),
    goTo: (href) => navigate(href),
    revealRow: (href) =>
      document
        .querySelector(`[data-row-marker="${CSS.escape(href)}"]`)
        ?.scrollIntoView({ block: "center", behavior: "smooth" }),
  });

  const paintMarkers = () => {
    const hovered = $hovered.get();
    const focused = currentFocusHref();
    for (const [key, marker] of markers) {
      const element = marker.getElement();
      element.classList.toggle(
        "marker-outlined",
        isMarkerOutlined(key, hovered, focused, pendingMarker),
      );
      element.style.display = focused && key !== focused ? "none" : "";
    }
  };

  // clip-path clips hit-testing too.
  const applyClip = () => {
    if (!map) return;
    const focus = currentFocus();
    layer.style.clipPath = focus
      ? focusClipPath(map.project(focus), container.getBoundingClientRect(), FOCUS_CLIP_PX)
      : "";
  };

  const createMap = async (): Promise<MapLibreMap> => {
    const [maplibregl, mapMarkers] = await Promise.all([
      import("maplibre-gl"),
      fetch(MAP_MARKERS_URL).then((res) => res.json() as Promise<MapMarker[]>),
    ]);

    maplibregl.setWorkerUrl(maplibreWorkerUrl);
    const created = new maplibregl.Map({
      container,
      style: STYLE_URL,
      center: INITIAL_CENTER,
      zoom: INITIAL_ZOOM,
      attributionControl: false,
    });
    // Bottom controls are prepended: the one added last sits leftmost.
    created.addControl(new maplibregl.NavigationControl(), "bottom-right");
    created.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    // maplibre opens the badge (compact-show) only when compact is not yet set.
    container.querySelector(".maplibregl-ctrl-attrib")?.classList.add("maplibregl-compact");

    // Later markers paint on top.
    for (const marker of mapMarkers) {
      const element = createMarkerElement(marker, {
        enter: () => selection.hover(marker.href),
        leave: selection.clear,
        activate: () => selection.activate(marker.href),
      });
      markers.set(
        marker.href,
        new maplibregl.Marker({ element }).setLngLat([marker.lng, marker.lat]).addTo(created),
      );
    }
    // Synchronous, so project() is valid for applyClip once this resolves.
    created.jumpTo({ center: INITIAL_CENTER, zoom: INITIAL_ZOOM, padding: currentPadding() });

    // Fires for marker clicks too (docs/findings/0006).
    created.on("click", (event) => {
      if ((event.originalEvent.target as Element | null)?.closest(".map-marker")) return;
      selection.clear();
    });

    paintMarkers();
    return created;
  };

  const ensureMap = () => {
    if (loading) return;
    loading = true;
    createMap().then(
      (created) => {
        map = created;
        map.on("resize", applyClip);
        applyClip();
      },
      () => {
        loading = false;
      },
    );
  };

  const hoveredMarkerHref = (): string | undefined =>
    (
      container.querySelector<HTMLElement>(".map-marker:hover") ??
      container.querySelector<HTMLElement>(".map-marker:focus")
    )?.dataset.href;

  const onPageSwap = () => {
    pendingMarker = null;
    // docs/findings/0004
    selection.reseed(hoveredMarkerHref());

    const focus = currentFocus();
    if (!focus && !FULLSCREEN_MAP_PATHS.includes(currentPath())) {
      layer.style.display = "none";
      return;
    }
    layer.style.display = "";
    if (map) {
      // Fires "resize" synchronously, which reapplies the clip.
      map.resize();
      paintMarkers();
      return;
    }
    layer.style.clipPath = focus ? "inset(100%)" : "";
    ensureMap();
  };

  $hovered.subscribe(paintMarkers);
  document.addEventListener("astro:before-preparation", (event) => {
    const to = normalizePath((event as TransitionBeforePreparationEvent).to.pathname);
    pendingMarker =
      document.querySelector<HTMLElement>(`[data-row-href="${CSS.escape(to)}"]`)?.dataset
        .rowMarker ?? to;
  });
  document.addEventListener("astro:after-swap", onPageSwap);
  onPageSwap();
}
