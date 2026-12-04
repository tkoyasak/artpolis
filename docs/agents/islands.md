# Islands (tables & map)

`src/pages/index.astro` renders the Preact table island over the layout's
persisted map layer; `getEntryRows()` (`src/lib/entries.ts`) merges both
collections into the rows. The two islands are independent, linked only by
shared hover state (docs/adr/0003).

Each feature's components and the client-safe modules only it uses live
together: `src/components/table/`, `src/components/map/`, and
`src/components/detail/` (the detail page shell). `src/lib/` holds the domain
data modules and what several features share — `routes.ts` and the hover
state, `hover.ts` (docs/adr/0026).

## Tables (`src/components/table/`)

- **`EntryListTable.tsx`** (home catalog) and **`StatusListTable.tsx`** (`/status`
  visit timeline) are thin column definitions over **`SortableTable.tsx`**,
  which owns the tanstack sorting UI. It runs `@tanstack/preact-table`
  natively; its `features` set (sorting plus the registered sort functions) is
  shared with the column helpers (docs/adr/0017).
- Every column sorts; each table loads sorted by its first column descending —
  the order the server renders. The sort lives in a per-table module atom
  (`sortingStore`, seeded with that order), so it survives ClientRouter
  navigations; `restore.ts` rearranges a returning page's table
  to it before the transition starts, so the return morph and hydration both
  see the sorted DOM (docs/adr/0020, docs/findings/0011).
- The single-row detail-page tables and the entry pages' visit lists are
  `EntryDetailTable.astro` / `StatusDetailTable.astro`, each hosting the
  **`DetailTable.tsx`** island (`SortableTable`'s sibling: the same rows,
  no sorting) with its spec.
- Each table's shape — header label, desktop width, and below-sm width per
  column, plus the header's transition name — is one spec in
  `spec.ts` (`ENTRY_TABLE`, `STATUS_TABLE`), shared by the sortable
  island and its detail counterpart.
- All tables render through **`TableView.tsx`**, the single source of the
  shared markup, classes, and row behaviors (hover state, ClientRouter
  navigation, row-morph hooks); the name cell is a plain `RowLink` anchor whose
  click the row handles. Both the sortable island (`SortableTable`) and the
  detail island (`DetailTable`) hydrate `client:load` (docs/adr/0011).
  `TableView`'s module installs the tables' ClientRouter hooks — the sort
  restore and the return morph — once (docs/adr/0027).

## Row morph

Clicking a row morphs it into the detail page's subject row and back, over the
ClientRouter's View Transition (docs/adr/0006; the transition's sharp edges are
docs/findings/0003).

- The header row carries its spec's `headVt`; a row's name is
  `rowTransitionName(href)`, also in `spec.ts`. It imports no `astro:content`
  or client-only module, so the islands and Node-side tests can import it.
- `row-morph.ts` is the client-only half: `navigateWithRowMorph(href)`
  names the row whose `data-row-href` matches, then `navigate()`s. Only the
  clicked row is ever named. It also re-exports the plain `navigate` the subject
  row uses to go back, keeping `astro:transitions/client` out of `TableView`.
- `DetailTable` names its header and subject row from first render, as
  inline styles.
- The return trip is a document-level `astro:before-swap` listener,
  `installReturnMorph()` in `row-morph.ts` (an island can't reach the
  not-yet-swapped document; docs/adr/0011, docs/adr/0027): it
  names the incoming row for the page being left, adds the `outline` class so
  the snapshot carries it, drops that class off the live row on
  `viewTransition.ready`, and clears the temporary name on `finished`.
- Rows expose `data-row-href` (the morph and the e2e suite match on it),
  `data-row-marker` (the map's touch-select scrolls to it), and
  `data-row-flourish`.

## Navigation prefetch

`src/lib/prefetch.ts` (installed from `Base.astro`) fetches a page's HTML on
intent and hands it to the ClientRouter's loader; Astro's own prefetch is off
(docs/adr/0029, docs/findings/0015). Anchors are covered by its document-level
`pointerover`/`pointerdown` listener; anything that navigates without an
anchor calls `prefetchPage(href)` itself — the table rows (`TableView`) and
the map markers (`controller.ts`). Its `astro:before-preparation` listener is
captured on `window`, so `restore.ts`'s loader wraps it.

## Map (`src/components/map/`)

- **`EntriesMap.astro`** hosts the map container and starts
  `startEntriesMap()` from `controller.ts`, a plain client module (no
  framework) that owns the map's state, markers, and ClientRouter listeners.
  maplibre and
  `/map-markers.json` load lazily when the map first shows (docs/adr/0004,
  docs/findings/0001). The dynamic `import("maplibre-gl")` is what keeps
  maplibre in its own, non-preloaded chunk — there is no chunk rule
  (docs/adr/0019, docs/findings/0010).
- The layer lives in `Base.astro` under `transition:persist` (survives
  navigation — docs/adr/0005, docs/findings/0002). It is fullscreen only on
  `FULLSCREEN_MAP_PATHS` (`/` and `/status`) and hidden server-side elsewhere.
- The camera never moves: a detail page keeps the layer put and `clip-path`-
  crops it to a `FOCUS_CLIP_SIZE`px square around the focused marker, shows only
  that marker, and clicking it returns home (docs/adr/0007). Focus coords +
  marker href ride on `<body>` data attributes (`mapFocus` → `Base.astro`).
- `map.ts` holds what is client-safe and pure: the constants shared between
  the layout, the controller, and CSS (layer id, fullscreen paths, marker
  colors — pinned against `global.css` by `tests/css-contract.test.ts`), and
  the unit-tested geometry (`fitPadding`, `focusClipPath`, `focusLngLat`).

## Linkage (the seam)

- Islands share hover state via the nanostores atom `$hovered`
  (`src/lib/hover.ts`): `marker` carries the map marker key (an entry href —
  for a status row, its _visited entry's_), `row` the hovering row's own href.
- Rows highlight via `isRowHighlighted`, so hovering one visit of an entry
  doesn't light its sibling visits, while hovering the marker lights them all.
  Each `TableView` row subscribes to `$hovered` itself (`useRowHighlighted`),
  holding only that boolean; the tables never subscribe, so a hover re-renders
  only the rows whose highlight flips (docs/adr/0023). The detail rows join
  the same linkage (marker key defaulting to the row's own href); a detail
  page's subject row is `pinned` outlined.
- A marker draws its outline ring only when the entry is the _subject_ of the
  interaction; `isMarkerOutlined` gates it over (hover source × page context)
  (docs/adr/0010).
- The ring is an `outline` on the inner `.map-marker-dot` in the collection
  color; `.marker-active` (`src/styles/global.css`), toggled on the marker root,
  applies it and raises the marker's `z-index`.
- Hover state has to survive a client swap, and two swap behaviors fight it —
  `syncVisibility` re-seeds from the persisted markers, `pendingPath` bridges
  the in-flight ring (docs/findings/0004).

## Below sm

- The sortable islands render as a fixed top panel (`data-table-panel`,
  `TableView`'s `panel` prop) from under the nav bar down to the bottom 40svh,
  which the map keeps as its interactive strip (docs/adr/0021). The panel
  scrolls internally under a sticky background-less header — rows fade out as
  they slide under its band, and likewise across an equal band at the panel's
  bottom, which its bottom padding reserves (scroll-driven animations in
  `global.css`) — and
  the fullscreen-map pages have no page scroll (docs/adr/0014). The fade's authoring is pinned by docs/findings/0007,
  docs/findings/0008, and docs/findings/0009.
- Column widths switch to each spec column's `mobile` class (`src/components/table/spec.ts`) — in the
  detail tables too, so the morph pair's shapes stay identical. The columns
  themselves are the same as on desktop: entry tables No./Name/Year, status
  Date/Name.
- The nav is one fixed horizontal bar on every page (`Base.astro`); the
  interleaved desktop links are `display:none` there.
- The map's initial camera opens centered on Kumamoto Castle at a fixed zoom,
  not fit to every marker (docs/adr/0016) — desktop and below sm alike. Below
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
