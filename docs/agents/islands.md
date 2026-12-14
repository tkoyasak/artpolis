# Islands (tables & map)

The home page renders the Preact table island over the layout's persisted map
layer. The two islands are independent: neither imports the other, and they are
linked only by the hover atom `$hovered` in `src/lib/hover.ts`.

## Tables (`src/components/table/`)

- A table's columns are defined once, in its spec in `spec.ts`;
  `SortableTable` derives the `@tanstack/preact-table` columns from it. The
  home catalog and `/visits` are the only tables; detail pages render none.
- Each table loads sorted by its first column descending, the order the server
  renders. A header click toggles descending ↔ ascending, never back to
  unsorted. Sorting reorders rows only within a group: the home catalog keeps
  Projects, then KAP'92 buildings.
- The sort lives in a per-table module atom, so it survives ClientRouter
  navigations. `restore.ts` rearranges a returning page's table to it before
  hydration (docs/findings/0011) and restores the panel's scroll after the
  router's reset.
- Rows carry `data-row-href` (the e2e suite matches on it) and
  `data-row-marker` (the map's touch-select scrolls to it).

## Detail pages

- A row click or a marker click `navigate()`s to the detail page. No element
  carries a `view-transition-name`, so nothing morphs either way.
- A detail page passes `closes` to `Base.astro`, naming the nav link that
  reads Close there: Entries (`/`) on an entry page, Visits (`/visits`) on a
  visit page. The focused map marker goes to the same place.
- `DetailBody.astro`, like `/about`, is a fixed full-viewport `main` that
  scrolls internally. Their shared `[data-scroll-panel]` `mask-image` dims
  content across the nav bar's height, so text scrolled up under the nav
  stays faint and vanishes only at the viewport's top edge.

## Map (`src/components/map/`)

- `controller.ts` owns the map's lifecycle as one `idle`/`loading`/`ready`
  state. One idempotent `sync()` is the only writer of the layer's style and
  the markers' paint; every event updates its inputs and calls it.
- maplibre and `/map-markers.json` load lazily when the map first shows
  (docs/findings/0001). The dynamic `import("maplibre-gl")` alone keeps
  maplibre in its own, non-preloaded chunk, so there is no chunk rule
  (docs/findings/0010).
- The layer lives in `Base.astro` under `transition:persist` and survives
  navigation (docs/findings/0002). It is fullscreen only on
  `FULLSCREEN_MAP_PATHS` and hidden server-side elsewhere.
- The camera never moves after creation. It opens centered on Kumamoto Castle
  at a fixed zoom, not fit to every marker. A detail page `clip-path`-crops
  the layer to a square around the focused marker and shows only that marker.
  On the map's first show over a detail page the layer stays fully clipped
  until the crop is computed, so the empty layer never blocks the page's links.
- `contract.ts` holds what the layout, the `/map-markers.json` endpoint, CSS,
  and the controller must agree on. The endpoint only serializes
  `getMapMarkers()` (`src/data/map-markers.ts`).

## Linkage (the seam)

- `$hovered.marker` is the map marker key, an entry href; a visit row sets
  its _visited entry's_. `$hovered.row` is the hovering row's own href. So
  hovering one visit of an entry doesn't light its sibling visits, while
  hovering the marker lights them all (`isRowHighlighted`).
- Each row subscribes to `$hovered` itself and holds only its highlight
  boolean; the tables never subscribe, so a hover re-renders only the rows
  whose highlight flips.
- A marker draws its outline ring when it is the hovered marker, the detail
  page's focused marker, or the in-flight navigation's target
  (`isMarkerOutlined`).
- Hover state has to survive a client swap, and two swap behaviors fight it.
  `onPageSwap` re-seeds from the persisted markers, and `pendingMarker`
  bridges the in-flight ring (docs/findings/0004).

## Nav bar and table panel

- One fixed `<nav data-nav-bar>` in `Base.astro` sits at the top at every
  breakpoint. The table renders as a fixed panel under it, and the
  fullscreen-map pages have no page scroll.
- Below sm the panel spans the width down to the bottom 40svh, which the map
  keeps as its interactive strip; the initial camera's padding frames the
  view into that strip. From sm up the panel is a `w-fit` column on the left
  that stops above the bottom-right map controls, which a wide table would
  otherwise cover on a narrow desktop.
- The panel scrolls under a sticky, background-less header. Rows fade out
  under the header's band and across an equal band at the bottom, by
  scroll-driven animations gated by `@supports` only. The fade's authoring is
  pinned by docs/findings/0007, docs/findings/0008, and docs/findings/0009.
- Below sm the columns stay the same and only their widths change (each spec
  column's `mobileClass`). No column is hidden with `display:none` under
  `table-fixed` (docs/findings/0005).

## Touch (`(hover: none)`)

- A marker's first tap takes the hover role: it sets `$hovered`, rings the
  marker, and scrolls the matching row into view. A second tap navigates, and a
  background tap clears. Every write that clears `$hovered` also disarms the
  two-tap latch (`selection.ts`).
- Marker elements stop `touchstart`/`touchend` propagation so taps never enter
  maplibre's gesture pipeline, and the background-click handler ignores clicks
  on a marker (docs/findings/0006).
