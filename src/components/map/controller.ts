// The map island's client half. Lazy: maplibre and the markers load on first
// show (docs/adr/0004). The type-only imports below are erased at build, so
// they don't pull the chunk.
import { type TransitionBeforePreparationEvent, navigate } from "astro:transitions/client";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
// Only the worker's URL; maplibre's ESM build fetches the worker from it.
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

import { $hovered, isMarkerOutlined } from "../../lib/hover.ts";
import { prefetchPage } from "../../lib/prefetch.ts";
import { normalizePath } from "../../lib/routes.ts";
import { navigateWithRowMorph } from "../table/row-morph.ts";
import {
  FULLSCREEN_MAP_PATHS,
  MAP_MARKERS_URL,
  MARKER_COLORS,
  type MapEntry,
  fitPadding,
  focusClipPath,
  focusLngLat,
} from "./map.ts";

type MapLibre = typeof import("maplibre-gl");

const STYLE_URL = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";
// Side (CSS px) of the square the map is cropped to on detail pages.
const FOCUS_CLIP_SIZE = 256;
// The initial camera opens centered on Kumamoto Castle at a fixed zoom rather
// than fitting every marker (docs/adr/0016); entries near the edges start
// off-screen — panning reveals them. fitPadding frames it panel-aware below sm.
const INITIAL_CENTER: [number, number] = [130.7059, 32.8062]; // Kumamoto Castle
const INITIAL_ZOOM = 11;

const currentPath = (): string => normalizePath(location.pathname);

const currentFocus = (): [number, number] | null => focusLngLat(document.body.dataset);

// The focused entry's marker key — on /status/<id> it differs from the page path.
const currentFocusHref = (): string | null => document.body.dataset.mapHref ?? null;

const currentPadding = () =>
  fitPadding(
    matchMedia("(width < 40rem)").matches,
    document.querySelector("[data-table-panel]")?.getBoundingClientRect().bottom ?? null,
    document.documentElement.clientHeight,
  );

let started = false;

// Runs once — the layer persists across navigation (docs/adr/0005). The camera
// never moves: a detail page keeps the layer put and clips it to a square
// around the focused marker (coords on <body> data attrs).
export function startEntriesMap(container: HTMLElement, layer: HTMLElement): void {
  if (started) return;
  started = true;

  let map: MapLibreMap | null = null;
  let initStarted = false;
  const markers = new Map<string, Marker>();
  // In-flight nav target; keeps the destination ringed across the swap (docs/findings/0004).
  let pendingPath: string | null = null;
  // The marker a first touch-tap selected; its second tap navigates. Own
  // state, not derived from $hovered: a tap's synthesized mouseenter writes
  // $hovered before its click, which would read as already armed.
  let touchSelected: string | null = null;

  // Clearing $hovered also disarms the two-tap latch — ring and latch co-move.
  const clearHover = () => {
    touchSelected = null;
    $hovered.set(null);
  };

  const updateHighlight = () => {
    const hovered = $hovered.get();
    const focused = currentFocusHref();
    const path = currentPath();
    // pendingPath bridges the ring only while nothing is hovered (docs/findings/0004).
    const pending = hovered === null ? pendingPath : null;
    for (const [key, marker] of markers) {
      const active = isMarkerOutlined(key, hovered, focused, pending, path);
      marker.getElement().classList.toggle("marker-active", active);
    }
  };

  // Detail pages show only the focused marker; fullscreen pages show all.
  const updateVisibility = () => {
    const focused = currentFocusHref();
    for (const [key, marker] of markers) {
      marker.getElement().style.display = focused && key !== focused ? "none" : "";
    }
  };

  // Navigates like its row: back home from its own detail page, else to the
  // entry (same row morph).
  const activate = (href: string) => {
    if (currentPath() === href) {
      navigate("/");
      return;
    }
    // Touch two-tap: the first tap takes the hover role (ring + row highlight
    // + scroll the row into view), a second tap navigates (docs/adr/0014).
    if (matchMedia("(hover: none)").matches && touchSelected !== href) {
      touchSelected = href;
      $hovered.set({ marker: href });
      document
        .querySelector(`[data-row-marker="${CSS.escape(href)}"]`)
        ?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    navigateWithRowMorph(href);
  };

  const addMarker = (maplibregl: MapLibre, target: MapLibreMap, entry: MapEntry) => {
    // Focusable button so the map is keyboard-operable, mirroring the table links.
    const element = document.createElement("div");
    element.className = "map-marker";
    element.setAttribute("role", "button");
    element.setAttribute("tabindex", "0");
    element.setAttribute("aria-label", entry.name);
    // Marker key; syncVisibility reads it back on the swap re-seed.
    element.dataset.href = entry.href;
    const dot = document.createElement("div");
    dot.className = entry.visited ? "map-marker-dot map-marker-visited" : "map-marker-dot";
    dot.style.setProperty("--marker-color", MARKER_COLORS[entry.category]);
    element.appendChild(dot);

    element.addEventListener("mouseenter", () => $hovered.set({ marker: entry.href }));
    element.addEventListener("pointerenter", () => prefetchPage(entry.href));
    element.addEventListener("pointerdown", () => prefetchPage(entry.href));
    element.addEventListener("mouseleave", clearHover);
    // Keyboard focus shares the hover highlight, on the marker and its table row.
    element.addEventListener("focus", () => $hovered.set({ marker: entry.href }));
    element.addEventListener("blur", clearHover);
    element.addEventListener("click", () => activate(entry.href));
    // Keep marker taps out of maplibre's touch pipeline — its double-tap
    // zoom swallows the second tap's click (docs/findings/0006).
    element.addEventListener("touchstart", (event) => event.stopPropagation());
    element.addEventListener("touchend", (event) => event.stopPropagation());
    element.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      activate(entry.href);
    });

    markers.set(
      entry.href,
      new maplibregl.Marker({ element }).setLngLat([entry.lng, entry.lat]).addTo(target),
    );
  };

  const initMap = async (): Promise<MapLibreMap> => {
    const [maplibregl, entries] = await Promise.all([
      import("maplibre-gl"),
      fetch(MAP_MARKERS_URL).then((res) => res.json() as Promise<MapEntry[]>),
    ]);

    maplibregl.setWorkerUrl(maplibreWorkerUrl);
    const created = new maplibregl.Map({
      container,
      style: STYLE_URL,
      center: INITIAL_CENTER,
      zoom: INITIAL_ZOOM,
      attributionControl: false,
    });
    // Bottom controls are prepended, so the one added last sits leftmost.
    created.addControl(new maplibregl.NavigationControl(), "bottom-right");
    created.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    // maplibre opens the badge (compact-show) only when compact is not yet set.
    container.querySelector(".maplibregl-ctrl-attrib")?.classList.add("maplibregl-compact");

    // Registered in arrival order so later markers paint on top.
    for (const entry of entries) addMarker(maplibregl, created, entry);
    // Frame the fixed initial camera panel-aware. jumpTo is synchronous, so
    // project() (the detail-page clip) is valid as soon as this resolves.
    created.jumpTo({ center: INITIAL_CENTER, zoom: INITIAL_ZOOM, padding: currentPadding() });

    // A background tap clears the touch selection, mirroring mouseleave; it
    // fires for marker clicks too, so filter by target (docs/findings/0006).
    created.on("click", (event) => {
      if ((event.originalEvent.target as Element | null)?.closest(".map-marker")) return;
      clearHover();
    });

    updateHighlight();
    updateVisibility();
    return created;
  };

  // clip-path also clips hit-testing, so the cropped-away area can't block page clicks.
  const applyClip = () => {
    if (!map) return;
    const focus = currentFocus();
    layer.style.clipPath = focus
      ? focusClipPath(map.project(focus), container.getBoundingClientRect(), FOCUS_CLIP_SIZE)
      : "";
  };

  const syncVisibility = () => {
    pendingPath = null; // the new page's focus attributes are authoritative now
    // Re-seed $hovered from the persisted markers: a swap fires no mouseleave
    // for removed elements (docs/findings/0004). The latch re-seeds with it,
    // so a still-ringed marker navigates on its next tap instead of re-arming.
    const marker =
      container.querySelector<HTMLElement>(".map-marker:hover") ??
      container.querySelector<HTMLElement>(".map-marker:focus");
    const markerHref = marker?.dataset.href;
    touchSelected = markerHref ?? null;
    $hovered.set(markerHref !== undefined ? { marker: markerHref } : null);
    const focus = currentFocus();
    if (!FULLSCREEN_MAP_PATHS.includes(currentPath()) && !focus) {
      layer.style.display = "none";
      return;
    }
    if (map) {
      layer.style.display = "";
      // resize() (the container may have been hidden/resized) fires "resize"
      // synchronously; applyClip is subscribed, so the crop reapplies.
      map.resize();
      updateHighlight();
      updateVisibility();
      return;
    }
    // First init: the layer must be shown for maplibre to read dimensions, but
    // keep it fully clipped till the real clip is computed, or an empty layer
    // blocks a detail page's links.
    layer.style.display = "";
    layer.style.clipPath = focus ? "inset(100%)" : "";
    if (initStarted) return; // in flight; applyClip runs when it resolves
    initStarted = true;
    initMap().then(
      (created) => {
        map = created;
        // Viewport resizes shift the marker's on-screen position; keep the crop in place.
        map.on("resize", applyClip);
        applyClip();
      },
      // Fetch failed (offline?): allow a retry on a later navigation.
      () => {
        initStarted = false;
      },
    );
  };

  $hovered.subscribe(updateHighlight);
  document.addEventListener("astro:before-preparation", (event) => {
    pendingPath = normalizePath((event as TransitionBeforePreparationEvent).to.pathname);
  });
  document.addEventListener("astro:after-swap", syncVisibility);
  syncVisibility();
}
