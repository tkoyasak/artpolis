# The table island runs @tanstack/preact-table natively, without compat

Decided 2026-12-03.

## Context

ADR 0002 ran `@tanstack/react-table` (v8) on Preact through `@preact/compat`,
because `@tanstack/preact-table` existed only as a v9 beta. TanStack Table v9
is now stable and ships a first-party Preact adapter, `@tanstack/preact-table`,
alongside `@tanstack/react-table` v9. Either way the v9 API is a rewrite
(`useTable`, a required `features` option, row models and sort functions
registered on it), so staying on react-table would not spare the migration.
react-table was the only consumer of the compat layer.

## Decision

The sortable table island uses `@tanstack/preact-table` v9 directly.
`@preact/compat`, the `react` / `react-dom` `package.json` `overrides`, and
`preact({ compat: true })` in the Astro config are removed.

## Consequences

- Overturns ADR 0002 in full: no React API is aliased anymore, and the
  maintenance cost it named (keeping the overrides, compat incompatibilities on
  react-table upgrades) is gone.
- The client still ships only the Preact runtime; the compat shim is no longer
  in it.
- The table declares its feature set explicitly (`features` in
  `SortableTable.tsx`, shared with the column helpers). A v9 table only gets
  what is registered: sorting, its row model, and the sort functions the auto
  sort resolves to must be listed, and APIs of unregistered features (e.g.
  `row.getVisibleCells`, column visibility) do not exist.
