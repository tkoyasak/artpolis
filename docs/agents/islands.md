# Islands (tables & map)

`src/pages/index.astro` renders the Preact table island over the layout's
persisted map layer; `getEntryRows()` (`src/data/entries.ts`) merges both
collections into the rows. The two islands are independent, linked only by
shared hover state. What both islands depend on — the hover atom and the row
morph — lives in `src/lib/`; neither island imports the other.

## Tables (`src/components/table/`)

- Each table's columns are defined once, in its spec in `spec.ts`
  (`ENTRY_TABLE`, `STATUS_TABLE`): header, desktop and below-sm widths, the
  cell text, whether it is the name link, and the sort key and options — plus
  the header's transition name and `backHref`, where a subject row goes back to.
  The sortable island and the detail tables both render from it, so a morph
  pair's shapes and cells can't drift.
- **`EntryListTable.tsx`** (home catalog) and **`StatusListTable.tsx`** (`/status`
  visit timeline) pass their spec and sort store to **`SortableTable.tsx`**,
  which derives the `@tanstack/preact-table` columns from the spec (column ids
  are the spec's keys).
- Every column sorts; each table loads sorted by its first column descending —
  the order the server renders. A header click toggles descending ↔
  ascending only, never back to unsorted. Sorting reorders rows only within
  a group: the home catalog keeps Projects, then KAP'92 buildings. The sort lives in a per-table module atom
  (`sortingStore`, seeded with that order), so it survives ClientRouter
  navigations; `restore.ts` rearranges a returning page's table
  to it before the transition starts, so the return morph and hydration both
  see the sorted DOM (docs/findings/0011). It also restores the scroll — the
  page's, and the panel's own below sm — on `astro:after-swap`, after the
  router's reset.
- The single-row detail-page tables and the entry pages' visit lists are the
  **`DetailTable.tsx`** island (`SortableTable`'s sibling: the same rows, no
  sorting), named by `table="entry" | "status"` rather than handed a spec.
  `subject` makes its rows the page's own: the entry row on an entry page and
  the visit row on `/status/<id>`. The visited entry's row on `/status/<id>`
  and an entry page's visit list are not subjects; they click through to
  their own pages. An entry page renders its visit table even with zero
  visits, so the status slot's header and its morph pair are always there.
- All tables render through **`TableView.tsx`**, the single source of the
  shared markup, classes, and row behaviors (hover state, ClientRouter
  navigation, row-morph hooks), and of `renderCell`; the name cell is a plain
  `RowLink` anchor whose click the row handles. Both the sortable island (`SortableTable`) and the
  detail island (`DetailTable`) hydrate `client:load`.
  `TableView`'s module installs the tables' ClientRouter hooks — the sort
  restore and the return morph — once.

## Row morph

Clicking a row morphs it into the detail page's subject row and back, over the
ClientRouter's View Transition (its sharp edges are
docs/findings/0003).

- The header row carries its spec's `headTransitionName`; a row's name is
  `rowTransitionName(href)` (`src/lib/transition-name.ts`). It imports no
  `astro:content` or client-only module, so the islands and Node-side tests
  can import it.
- `src/lib/row-morph.ts` is the client-only half: `navigateWithRowMorph(href)`
  names the row whose `data-row-href` matches, then `navigate()`s. Only the
  clicked row is ever named. Both a table row and a map marker navigate
  through it.
- `DetailTable` names its header and subject row from first render, as
  inline styles.
- The return trip is a document-level `astro:before-swap` listener,
  `installReturnMorph()` in `src/lib/row-morph.ts` (an island can't reach the
  not-yet-swapped document): it
  names the incoming row for the page being left, adds the `outline` class so
  the snapshot carries it, drops that class off the live row on
  `viewTransition.ready`, and clears the temporary name on `finished`.
- Rows expose `data-row-href` (the morph and the e2e suite match on it),
  `data-row-marker` (the map's touch-select scrolls to it), and
  `data-row-flourish`.

## Map (`src/components/map/`)

- **`EntriesMap.astro`** hosts the map container and starts
  `startEntriesMap()` from `controller.ts`, a plain client module (no
  framework) that owns the map's lifecycle: lazy creation, the detail crop,
  marker painting, and the ClientRouter listeners. `marker.ts` builds a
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
  that marker, and clicking it returns home. On the map's first show over a
  detail page the layer stays fully clipped until that crop is computed, so
  the empty layer never blocks the page's links. Focus coords +
  marker href ride on `<body>` data attributes (`mapFocus` → `Base.astro`).
- `contract.ts` holds what the layout, the `/map-markers.json` endpoint, CSS,
  and the controller must agree on; `geometry.ts` the pure camera geometry.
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
  only the rows whose highlight flips. The detail rows join
  the same linkage, each keyed to its own href — never its entry's, so an entry
  page's subject marker doesn't light its whole visit list; a detail
  page's subject row is `pinned` outlined.
- A marker draws its outline ring (`isMarkerOutlined`) when it is the hovered
  marker — from any row, including a status row's visited entry — the
  detail page's focused marker (entry pages and `/status/<id>` alike), or the
  in-flight navigation's target: the clicked row's `data-row-marker`, else the
  destination path.
- Hover state has to survive a client swap, and two swap behaviors fight it —
  `onPageSwap` re-seeds from the persisted markers, `pendingMarker` bridges
  the in-flight ring (docs/findings/0004).

## Below sm

- The sortable islands render as a fixed top panel (`data-table-panel`,
  `TableView`'s `panel` prop) from under the nav bar down to the bottom 40svh,
  which the map keeps as its interactive strip. The panel
  scrolls internally under a sticky background-less header — rows fade out as
  they slide under its band, and likewise across an equal band at the panel's
  bottom, which its bottom padding reserves (scroll-driven animations in
  `global.css`) — and
  the fullscreen-map pages have no page scroll. The fade's authoring is pinned by docs/findings/0007,
  docs/findings/0008, and docs/findings/0009; the sticky, raised element is the `thead`, so the
  fading rows stay beneath it (docs/findings/0016).
- Column widths switch to each spec column's `mobileClass` (`src/components/table/spec.ts`) — in the
  detail tables too, so the morph pair's shapes stay identical. The columns
  themselves are the same as on desktop: entry tables No./Name/Year, status
  Date/Name — no column is hidden with `display:none` under `table-fixed`
  (docs/findings/0005).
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
