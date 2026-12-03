# Table rows subscribe to hover state individually

Decided 2026-12-04.

## Context

`SortableTable` and `DetailTableView` read `$hovered` with a component-wide
`useStore`, so every hover write re-rendered the whole table: on the home
page that re-ran TanStack's `useTable` and rebuilt and diffed all 128 rows for
an outline change on one or two (docs/findings/0013). Hover is the one
interaction where the framework, not the browser, was the main cost.

Alternatives considered:

- Switch to a fine-grained framework (Solid, Svelte) — fixes hover but rewrites
  every island for a few percent elsewhere (docs/findings/0013).
- Memoize rows and keep the table-wide subscription — the table and TanStack
  still re-run on every hover.
- Toggle the outline class imperatively from a store listener — the outline
  leaves the render, the shape ADR 0011 removed from the detail tables.

## Decision

`TableView` renders each row as its own `Row` component, which subscribes to
`$hovered` and keeps only a boolean — whether `isRowHighlighted` holds for it.
A hover write runs every row's listener, but only the rows whose boolean flips
re-render. The tables no longer subscribe to `$hovered`; a detail page's
subject row passes `pinned` for its always-on outline.

## Consequences

- A hover re-renders only the flipped rows; the table and the TanStack model no
  longer run on hover (measured in docs/findings/0013).
- The highlight starts `false` — what the server rendered, since hydration
  does not patch attributes (docs/findings/0003) — and the subscription's
  immediate call sets the live value once the row has hydrated.
- Anything else a hover should change on a row must follow the same per-row
  subscription; re-adding a table-wide `useStore($hovered)` brings back the
  full re-render.
