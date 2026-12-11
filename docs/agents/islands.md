# Islands (tables & map)

`src/pages/index.astro` renders the Preact table island over the layout's
persisted map layer; `getEntryRows()` (`src/data/entries.ts`) merges both
collections into the rows. The two islands are independent, linked only by
shared hover state. The hover atom lives in `src/lib/`; neither island imports
the other.

## Tables (`src/components/table/`)

- Each table's columns are defined once, in its spec in `spec.ts`
  (`ENTRY_TABLE`: No./Name/Architects/Year, `STATUS_TABLE`: Date/Name): header,
  desktop and below-sm widths, the cell text, whether it is the name link, and
  the sort key and options.
- **`EntryListTable.tsx`** (home catalog) and **`StatusListTable.tsx`** (`/status`
  visit timeline) pass their spec and sort store to **`SortableTable.tsx`**,
  which derives the `@tanstack/preact-table` columns from the spec (column ids
  are the spec's keys). They are the only tables; detail pages render none.
- Every column sorts; each table loads sorted by its first column descending —
  the order the server renders. A header click toggles descending ↔
  ascending only, never back to unsorted. Sorting reorders rows only within
  a group: the home catalog keeps Projects, then KAP'92 buildings. The sort lives in a per-table module atom
  (`sortingStore`, seeded with that order), so it survives ClientRouter
  navigations; `restore.ts` rearranges a returning page's table
  to it before hydration (docs/findings/0011). It also restores the panel's
  scroll on `astro:after-swap`, after the router's reset.
- **`TableView.tsx`** is the single source of the markup, classes, and row
  behaviors (hover state, ClientRouter navigation) and of
  `renderCell`; the name cell is a plain `RowLink` anchor whose click the row
  handles. `SortableTable` hydrates `client:load`. `TableView`'s module installs
  the sort/scroll restore hook once.

## Detail pages

A row click or a marker click `navigate()`s to the detail page; no element
carries a `view-transition-name`, so nothing morphs either way. Rows expose
`data-row-href` (the e2e suite matches on it) and `data-row-marker` (the map's
touch-select scrolls to it).

A detail page passes `closeHref` to `Base.astro`, which renders the Close
button (`data-close`, a bare Heroicons mini x-mark) last in the nav bar, after
About; an entry page's goes to `/`, a visit page's to `/status`. `DetailBody.astro` is the
shared layout, a fixed full-viewport `main` (`data-detail-panel`) that scrolls
internally; its `mask-image` (`global.css`) hides content across the nav bar's
height and fades it in over the gap below, so text scrolled up under the nav
vanishes. Links in any `main` (detail pages and `/about`) are underlined in
`gray-300`, turning the text colour on hover (`global.css`, base layer);
`DetailBody` overrides the hover with the category colour. An external
(`http…`) link in a `main` gets a trailing icon (Heroicons mini
arrow-up-right, a CSS mask) outside the underline, and Markdown external links open in a new tab
(a Sätteri hast plugin in `astro.config.ts`). Inside it: the title (the
`<h1>`, in the entry's category colour), then the page's `lines` slot — one fact per line, no labels — then the content. An entry
page (`EntryPage.astro`) titles itself with its name and lists No., Year if
any, architects, 所在地, 用途, then the Markdown body and a "Status" list of
visit-date links, omitted when there are none. A visit page titles itself with
its date, coloured by the visited entry's category, and links to that entry,
then the body.

## Map (`src/components/map/`)

- **`EntriesMap.astro`** hosts the map container and starts
  `startEntriesMap()` from `controller.ts`, a plain client module (no
  framework) that owns the map's lifecycle: lazy creation, the detail crop,
  marker painting, and the ClientRouter listeners. Its lifecycle is one
  `idle`/`loading`/`ready` state, and one idempotent `sync()` is the only
  writer of the layer's style and the markers' paint; every event updates its
  inputs and calls it. `marker.ts` builds a
  marker's element — a focusable `role="button"` whose focus mirrors hover
  and whose Enter/Space activates it, like a table link; `selection.ts` owns
  the map's writes to `$hovered` together with the touch two-tap latch;
  `map.css`, imported beside maplibre's own CSS, styles the markers and the
  controls.
  maplibre and
  `/map-markers.json` load lazily when the map first shows (docs/findings/0001). The dynamic `import("maplibre-gl")` is what keeps
  maplibre in its own, non-preloaded chunk — there is no chunk rule
  (docs/findings/0010).
- The layer lives in `Base.astro` under `transition:persist` (survives
  navigation — docs/findings/0002). It is fullscreen only on
  `FULLSCREEN_MAP_PATHS` (`/` and `/status`) and hidden server-side elsewhere.
- The camera never moves: a detail page keeps the layer put and `clip-path`-
  crops it to a `FOCUS_CLIP_PX`px square around the focused marker, shows only
  that marker, and clicking it goes where the page's Close button goes
  (`/` from an entry page, `/status` from a visit page). On the map's first show over a
  detail page the layer stays fully clipped until that crop is computed, so
  the empty layer never blocks the page's links. Focus coords +
  marker href ride on `<body>` data attributes (`mapFocus` → `Base.astro`).
- `contract.ts` holds what the layout, the `/map-markers.json` endpoint, CSS,
  and the controller must agree on; `geometry.ts` the pure camera geometry and the layer style (`layerStyle`)
  per page kind.
  The marker data's shape and builder are `MapMarker` / `getMapMarkers()`
  (`src/data/map-markers.ts`); the endpoint only serializes it.

## Linkage (the seam)

- Islands share hover state via the nanostores atom `$hovered`
  (`src/lib/hover.ts`): `marker` carries the map marker key (an entry href —
  for a status row, its _visited entry's_), `row` the hovering row's own href.
- Rows highlight via `isRowHighlighted`, so hovering one visit of an entry
  doesn't light its sibling visits, while hovering the marker lights them all.
  Each `TableView` row subscribes to `$hovered` itself (`useRowHighlighted`),
  holding only that boolean; the tables never subscribe, so a hover re-renders
  only the rows whose highlight flips.
- A marker draws its outline ring (`isMarkerOutlined`) when it is the hovered
  marker — from any row, including a status row's visited entry — the
  detail page's focused marker (entry pages and `/status/<id>` alike), or the
  in-flight navigation's target: the clicked row's `data-row-marker`, else the
  destination path.
- Hover state has to survive a client swap, and two swap behaviors fight it —
  `onPageSwap` re-seeds from the persisted markers, `pendingMarker` bridges
  the in-flight ring (docs/findings/0004).

## Nav bar and table panel

- One `<nav data-nav-bar>` in `Base.astro` is fixed to the top at every
  breakpoint; pages fill the layout's single default slot.
- The sortable islands render as a fixed panel (`data-table-panel`) under the
  nav bar. Below sm it spans the width down to the bottom 40svh, which the map
  keeps as its interactive strip; from sm up it is a left-aligned `w-fit`
  column down to the viewport bottom, the map interactive around it. The panel
  scrolls internally under a sticky background-less header — rows fade out as
  they slide under its band, and likewise across an equal band at the panel's
  bottom, which its bottom padding reserves (scroll-driven animations in
  `global.css`, gated by `@supports` only) — and the fullscreen-map pages have
  no page scroll. The fade's authoring is pinned by docs/findings/0007,
  docs/findings/0008, and docs/findings/0009.

## Below sm

- Column widths switch to each spec column's `mobileClass` (`src/components/table/spec.ts`).
  The columns themselves are the same as on desktop — no column is hidden with
  `display:none` under `table-fixed` (docs/findings/0005).
- The map's initial camera opens centered on Kumamoto Castle at a fixed zoom,
  not fit to every marker — desktop and below sm alike. Below
  sm the panel-aware padding frames it into the bottom 40svh strip (measured
  from the panel when present, derived from the viewport on pages without
  one); markers
  outside the frame start off-screen.
- On `(hover: none)` devices a marker's first tap takes the hover role — sets
  `$hovered`, rings the marker, scrolls the matching `data-row-marker` row
  into view — and a second tap navigates; a background tap clears. Every
  write that clears `$hovered` also disarms the two-tap latch. Marker
  elements stop `touchstart`/`touchend` propagation so taps never enter
  maplibre's gesture pipeline, and the background-click handler filters out
  clicks whose target is a marker (docs/findings/0006).
