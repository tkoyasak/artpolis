# Below sm, the table panel sits above the map strip

Decided 2026-12-04.

## Context

ADR 0014 laid out the below-`sm` fullscreen-map pages as a map strip in the
top 40svh over a fixed table panel filling the rest. Once the map's controls
moved to the bottom-right corner, that layout put them on top of the panel's
rows. The owner asked for the table in the upper part of the screen instead.

## Decision

Swap the two: the table panel is fixed from under the nav bar (`top-12`) down
to `bottom-[40svh]`, and the map keeps the bottom 40svh as its interactive
strip. The split (map 40svh) and everything else in ADR 0014 — background-less
panel, sticky header with the row fade, column subset, nav bar, two-tap select —
stays. The initial camera's below-sm padding reserves the strip below the
panel instead of above it.

## Consequences

- The bottom-right map controls sit inside the visible strip.
- The panel's lower edge now ends mid-screen over the map, so the row fade is
  mirrored there: rows fade across a header-height band above the edge and
  are gone before it slices them; the panel's bottom padding equals that band
  so the last row can scroll clear of it.
- The nav bar sits directly over the panel's sticky header instead of over the
  map.
