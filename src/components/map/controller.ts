import { type TransitionBeforePreparationEvent, navigate } from "astro:transitions/client";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
// Only the worker's URL; maplibre's ESM build fetches the worker from it.
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

import type { MapMarker } from "../../data/map-markers.ts";
import { $hovered, isMarkerOutlined } from "../../lib/hover.ts";
import { normalizePath } from "../../lib/routes.ts";
import { FULLSCREEN_MAP_PATHS, MAP_MARKERS_URL } from "./contract.ts";
import { type LayerPage, fitPadding, focusClipPath, focusLngLat, layerStyle } from "./geometry.ts";
import { createMarkerElement } from "./marker.ts";
import { createSelection } from "./selection.ts";

const STYLE_URL = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";
const FOCUS_CLIP_PX = 256;
const INITIAL_CENTER: [number, number] = [130.7059, 32.8062]; // Kumamoto Castle
const INITIAL_ZOOM = 11;

type ReadyMap = { kind: "ready"; map: MapLibreMap; markers: Map<string, Marker> };
type MapState = { kind: "idle" } | { kind: "loading" } | ReadyMap;

const readPage = (): LayerPage => {
  const lngLat = focusLngLat(document.body.dataset);
  if (lngLat) return { kind: "focus", lngLat };
  return FULLSCREEN_MAP_PATHS.includes(normalizePath(location.pathname))
    ? { kind: "fullscreen" }
    : { kind: "hidden" };
};
const readFocusHref = (): string | null => document.body.dataset.mapHref ?? null;
const readPadding = () =>
  fitPadding(
    matchMedia("(width < 40rem)").matches,
    document.querySelector("[data-table-panel]")?.getBoundingClientRect().bottom ?? null,
    document.documentElement.clientHeight,
  );

let started = false;

export function startEntriesMap(container: HTMLElement, layer: HTMLElement): void {
  if (started) return;
  started = true;

  let state: MapState = { kind: "idle" };
  // docs/findings/0004
  let pendingMarker: string | null = null;

  const selection = createSelection({
    isTouch: () => matchMedia("(hover: none)").matches,
    focused: readFocusHref,
    close: () => navigate(document.querySelector("[data-close]")?.getAttribute("href") ?? "/"),
    goTo: (href) => navigate(href),
    revealRow: (href) =>
      document
        .querySelector(`[data-row-marker="${CSS.escape(href)}"]`)
        ?.scrollIntoView({ block: "center", behavior: "smooth" }),
  });

  // clip-path clips hit-testing too.
  const sync = () => {
    const ready = state.kind === "ready" ? state : null;
    const style = layerStyle(
      readPage(),
      ready &&
        ((lngLat) =>
          focusClipPath(
            ready.map.project(lngLat),
            container.getBoundingClientRect(),
            FOCUS_CLIP_PX,
          )),
    );
    layer.style.display = style.display;
    layer.style.clipPath = style.clipPath;
    if (!ready) return;

    const hovered = $hovered.get();
    const focused = readFocusHref();
    for (const [key, marker] of ready.markers) {
      const element = marker.getElement();
      element.classList.toggle(
        "marker-outlined",
        isMarkerOutlined(key, hovered, focused, pendingMarker),
      );
      element.style.display = focused && key !== focused ? "none" : "";
    }
  };

  const createMap = async (): Promise<ReadyMap> => {
    const [maplibregl, mapMarkers] = await Promise.all([
      import("maplibre-gl"),
      fetch(MAP_MARKERS_URL).then((res) => res.json() as Promise<MapMarker[]>),
    ]);

    maplibregl.setWorkerUrl(maplibreWorkerUrl);
    const map = new maplibregl.Map({
      container,
      style: STYLE_URL,
      center: INITIAL_CENTER,
      zoom: INITIAL_ZOOM,
      attributionControl: false,
    });
    // Bottom controls are prepended: the one added last sits leftmost.
    map.addControl(new maplibregl.NavigationControl(), "bottom-right");
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    // maplibre opens the badge (compact-show) only when compact is not yet set.
    container.querySelector(".maplibregl-ctrl-attrib")?.classList.add("maplibregl-compact");

    // Later markers paint on top.
    const markers = new Map<string, Marker>();
    for (const marker of mapMarkers) {
      const element = createMarkerElement(marker, {
        enter: () => selection.hover(marker.href),
        leave: selection.clear,
        activate: () => selection.activate(marker.href),
      });
      markers.set(
        marker.href,
        new maplibregl.Marker({ element }).setLngLat([marker.lng, marker.lat]).addTo(map),
      );
    }
    // Synchronous, so project() is valid for sync once this resolves.
    map.jumpTo({ center: INITIAL_CENTER, zoom: INITIAL_ZOOM, padding: readPadding() });

    // Fires for marker clicks too (docs/findings/0006).
    map.on("click", (event) => {
      if ((event.originalEvent.target as Element | null)?.closest(".map-marker")) return;
      selection.clear();
    });
    map.on("resize", sync);

    return { kind: "ready", map, markers };
  };

  const ensureMap = () => {
    if (state.kind !== "idle") return;
    state = { kind: "loading" };
    createMap().then(
      (ready) => {
        state = ready;
        sync();
      },
      () => {
        state = { kind: "idle" };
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
    sync();
    if (readPage().kind === "hidden") return;
    // Fires "resize" synchronously, which re-syncs.
    if (state.kind === "ready") state.map.resize();
    else ensureMap();
  };

  $hovered.subscribe(sync);
  document.addEventListener("astro:before-preparation", (event) => {
    const to = normalizePath((event as TransitionBeforePreparationEvent).to.pathname);
    pendingMarker =
      document.querySelector<HTMLElement>(`[data-row-href="${CSS.escape(to)}"]`)?.dataset
        .rowMarker ?? to;
  });
  document.addEventListener("astro:after-swap", onPageSwap);
  onPageSwap();
}
