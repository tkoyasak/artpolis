# A returning table keeps its sort, rearranged before the transition

Decided 2026-12-04.

## Context

The sortable islands (home catalog, `/status` timeline) held their sort in
component state, so a round-trip through a detail page reset it: the
ClientRouter swaps in the prerendered page and the island remounts. Keeping the
sort in a module atom survives the navigation, but the prerendered HTML is
always in the initial order, and the island hydrates only after the View
Transition snapshot (docs/findings/0011). Restoring the sort on hydration
makes the return morph (ADR 0006) land on the row's initial-order slot, then
jump.

Alternatives considered:

- Restore after hydration and accept the jump — the morph visibly misses.
- Re-sort the incoming rows in the DOM with the sort logic duplicated outside
  TanStack (grouping, `sortUndefined`, string collation) — two sort
  implementations that must agree.
- Put the sort in the URL — the pages are prerendered once, so the HTML would
  still be in the initial order.

## Decision

Each sortable table's sort lives in a module atom (`sortingStore`), whose
initial value is the load-time sort. On leaving a page with a sortable table,
`src/lib/table-restore.ts` records the island's rendered state — the header
row's markup and the row hrefs in order. On returning, it wraps the
`astro:before-preparation` loader and rearranges the incoming document to
that record before the transition starts. The island renders the stored sort
from its first render, so hydration finds matching DOM. A record whose row set
no longer matches is ignored and the server order stands.

## Consequences

- The sort survives in-session navigation, including back/forward; a full
  reload resets it to the load-time sort.
- No sort logic is duplicated: the rearrangement replays what TanStack last
  rendered, keyed by row href.
- The header markup is copied from the live island, so it must carry no
  per-interaction state (hover, imperative names) — only what the sort
  determines.
- The before-swap return-morph naming (ADR 0006) runs on the already
  rearranged document, unchanged.
