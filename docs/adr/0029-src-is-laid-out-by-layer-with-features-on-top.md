# `src/` is laid out by layer, with the islands as features

Decided 2026-12-05.

## Context

docs/adr/0026 colocated each feature's components with its client modules, but
kept the containers: `src/components/{table,map,detail}/` and `src/lib/`. The
names stopped matching their contents. `components/` held controllers, specs,
and morph logic that are not components; `lib/` held the domain layer (the
modules that read the collections into rows and URLs) plus the hover state,
under a name that says nothing about either.

Astro reserves only `src/pages/`; `components/` and `layouts/` are community
conventions. Two layouts were weighed:

- **By kind**, the common Astro layout: `components/` for `.astro`/`.tsx` only,
  a `scripts/` for client logic, `data/` for the domain. Familiar, but a table
  change spans three directories, and nearly every change here is to one
  feature.
- **By feature**: the table and the map each in one directory.

Under the feature layout, putting the features directly under `src/` mixes
them with Astro's convention directories (`pages/`, `layouts/`, `content/`,
`styles/`), and the listing no longer shows which entries are features.

## Decision

```
src/
├── pages/ layouts/ content/ styles/   Astro's conventions
├── features/
│   ├── table/   the table islands, their Astro hosts, spec/restore/row-morph
│   └── map/     EntriesMap.astro, controller.ts, map.ts
├── data/        entries, status, visits, routes, address
└── hover.ts     the hover state the two features share
```

- A feature is an island and everything only it uses. The detail page shell
  (`EntryPage.astro`, `DetailBody.astro`) is not one: it wraps `Base.astro` and
  composes the tables, so it is a layout and lives in `layouts/`.
- `data/` is the domain layer and imports nothing from `features/`.
- What two features share sits at the top of `src/`, alone, until there are
  enough such modules to need a `shared/` directory.
- A cross-feature import is still allowed when it is one-way and names the
  other feature's behavior: the map calls `navigateWithRowMorph` from
  `features/table/row-morph.ts`.

## Consequences

- Imports read the dependency direction from the path:
  `pages`/`layouts` → `features` → `data`.
- `data/` still mixes server-only modules (those importing `astro:content`)
  with the client-safe `routes.ts`; each module states which it is in its
  header comment, as before.
