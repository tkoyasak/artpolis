Superseded by: docs/adr/0029-src-is-laid-out-by-layer-with-features-on-top.md

# Components and their client modules are colocated by feature

Decided 2026-12-04.

## Context

`src/components/` held ten flat files and `src/lib/` held both the domain data
modules (entries, status, visits, routes, address) and the client-safe modules
that exist only to serve one feature's components: the table spec, the table
sort restore, the row morph, the row transition name, and the map constants.
Working on the tables meant moving between `components/` and `lib/` for every
change, and `lib/` read as a mix of "the site's data" and "pieces of the table
and the map".

Two layouts were weighed: subdirectories under `components/` only, leaving
`lib/` as it was, or colocating each feature's components with the modules
only that feature uses. Splitting `components/` alone reorganizes the listing
but keeps the back-and-forth.

## Decision

Colocate by feature:

- `src/components/table/` — the islands, their Astro hosts, and the table's
  client-safe modules (`spec.ts`, `restore.ts`, `row-morph.ts`).
- `src/components/map/` — `EntriesMap.astro`, its client controller, and
  `map.ts` (constants and pure geometry).
- `src/components/detail/` — the detail page shell.
- `src/lib/` keeps the domain data modules and what several features share:
  `routes.ts` and the hover state (`hover.ts`, formerly `stores.ts`).

A module moves into a feature directory when only that feature imports it.
A cross-feature import of a feature module is allowed where the dependency is
one-way and names the other feature's behavior: the map calls
`navigateWithRowMorph` from `table/row-morph.ts`.

## Consequences

- A table or map change stays inside one directory, plus `lib/` when it
  touches the data or the hover seam.
- `lib/` no longer signals "client-safe" on its own: the table and map
  directories hold client-safe modules too, and `lib/` mixes server-only
  modules (`entries.ts`, `status.ts`, `visits.ts`, which import
  `astro:content`) with client-safe ones (`routes.ts`, `hover.ts`). Which side
  a module is on stays stated in its own header comment, as before.
- Paths outside `src/` that import these modules (`tests/`, `e2e/`,
  `scripts/bench.ts`'s chunk names) move with them.
