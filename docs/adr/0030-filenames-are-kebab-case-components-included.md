# Filenames are kebab-case, components included

Decided 2026-12-05.

## Context

`src/` used two rules: PascalCase for components (`.astro`, `.tsx` outside
`pages/`), so the filename matched the imported name, and kebab-case for
everything else. `pages/` has to be lowercase anyway, since its filenames are
URLs. The two rules were applied without exception, but a listing of any
feature directory mixed both, and every new file meant deciding which rule
applied.

## Decision

Every filename under `src/`, `scripts/`, `tests/`, and `e2e/` is kebab-case,
components included: `entry-list-table.tsx`, `base.astro`. The imported
binding stays PascalCase (`import EntryListTable from
"./entry-list-table.tsx"`), as JSX requires. Astro's route params (`[id]`)
and the hand-named content entries (checked by their own tests) are outside
the rule. `tests/file-names.test.ts` pins it.

## Consequences

- A filename no longer matches its component's name letter for letter; the
  mapping is mechanical (PascalCase ↔ kebab-case).
- One rule, no exceptions to remember.
- Chunk names follow the filenames: `scripts/bench.ts` groups chunks by the
  kebab-case names.
