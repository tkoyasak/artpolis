# The table module installs the return-morph listener

Decided 2026-12-04.

## Context

ADR 0011 made the detail tables islands and left one document-level
`astro:before-swap` listener — the return morph — in a `<script>` in
`DetailTable.astro`, since an island can't reach the not-yet-swapped document.
Meanwhile ADR 0020's sort restore, another document-level ClientRouter hook
for the tables, was installed from the sortable island's module with an
idempotent `installTableRestore()`. The two hooks for the same tables lived in
two places in two styles, and `DetailTable.astro` existed only to carry the
script.

## Decision

The return morph is `installReturnMorph()` in `row-morph.ts`, idempotent like
`installTableRestore()`. `TableView`'s module installs both at load, so every
page with a table island has both hooks. `DetailTable.astro` is removed; the
detail table hosts render `DetailTableView` directly.

ADR 0011's decision stands: the listener is still document-level, outside any
component. Only where it is installed changes.

## Consequences

- The listener is now installed on pages with only a sortable table too (home,
  `/status`). There it is inert on the way out — no incoming row matches the
  list page's own path — and already in place for a later return.
- Installation follows island hydration rather than a page script; both run at
  load (`client:load`), and the listener fires only on a later navigation, so
  the timing does not matter for the morph.
- The tables' ClientRouter hooks have one home and one shape.
