# CLAUDE.md

Guidance for Claude Code working in this repo.

A static site cataloging Kumamoto Artpolis architecture and visits to it.
Astro SSG (every page prerendered) on Cloudflare Workers static assets. The
home page pairs a Preact table island with a vanilla maplibre island, linked
by hover state.

## Rules you won't think to look up

- Use **pnpm**, never npm/npx/bun, and run tools as `pnpm exec <tool>` and
  scripts as `pnpm run <script>`: `node_modules/.bin` isn't on PATH, and a bare
  `pnpm deploy`/`pnpm clean` runs pnpm's built-in instead.
- Work is done when `pnpm run check`, `pnpm run test`, and `pnpm run e2e` pass.
- English for code comments, repo docs, commits, and PRs; Japanese for site
  content (visit-record bodies) and data values (entry names, `use`).
- Commit as is: the pre-commit hook (`vp staged`) formats and lints staged
  files; re-stage if it rewrote any.
- **The catalog is hand-curated Markdown**, one file per entry under
  `src/content/projects/` and `src/content/kap92/`. No tool or generation step
  writes them, and nothing checks them against the prefecture's pages.
- **`src/` splits by what a module may import**: `data/` reads
  `astro:content` (build-time only); `lib/` is shared code that never does,
  nor imports `data/` beyond `import type` (pinned by
  `tests/client-boundary.test.ts`); `components/<name>/` holds UI plus the
  helpers only it uses.
- **The filename is the id and it is the URL** — chosen once, kept stable,
  and carrying no number; `number` is display/sort only, and entries may share
  one. An entry's links go in its Markdown body, not the frontmatter.
- **`status` is the source of truth for visit dates** — entries never store
  their own.

## Docs index

Everything else lives one pointer away:

- [`docs/agents/glossary.md`](docs/agents/glossary.md) — domain glossary; the source for terms (Entry, Project, KAP'92 building, Id, Visit record, …).
- [`docs/agents/commands.md`](docs/agents/commands.md) — commands, toolchain, and the unit/e2e test conventions.
- [`docs/agents/content-model.md`](docs/agents/content-model.md) — the catalog and visit-record collections, what their schema doesn't show, and how visit dates are derived.
- [`docs/agents/routing.md`](docs/agents/routing.md) — the page inventory.
- [`docs/agents/islands.md`](docs/agents/islands.md) — the table and map islands and the hover-state seam linking them (sorting, the nav bar and table panel, detail pages and their Close button, map persistence + detail clip-crop).
- **`docs/findings/`** — read before changing the map, view transitions, CSS animation, or anything perf-sensitive; frozen empirical findings: benchmarks, browser behavior. An outdated finding gets an `Invalidated by:` marker.
