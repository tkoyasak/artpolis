# Commands & toolchain

Run everything through the global `vp` CLI (Vite+): `vp install` for
dependencies, `vpr <script>` for `package.json` scripts, `vpx <tool>` for
local binaries. `vp` takes pnpm from `packageManager` and Node from
`devEngines.runtime`; pnpm's own version checks are off (`pmOnFail`,
`runtimeOnFail`), so a locally newer pnpm or Node still runs. The lockfile
pins the rest of the toolchain, such as the local `vite-plus` (Vitest,
oxfmt, oxlint, git hooks) and `cf` (the Cloudflare CLI). Install settings
(release-age cooldown, `overrides`) live in `pnpm-workspace.yaml`.

- `vpr check` — `vp check` (oxfmt + oxlint) then `astro check`
  (TypeScript + content schema; the only type check)
- `vpr test` — `vp test` (Vitest; invariant tests, see below)
- `vpr e2e` — Playwright (see below)
- `vpr geocode <address>...` — print the coordinates for a 所在地 and stop; you paste them into the entry's frontmatter
- `vpr bench` / `vpr trace` — measure a production build (run
  `vpr build` first; each serves `dist/` on port 4341 itself, `BASE=<url>`
  overrides). `bench`: load, sort, hover, and a detail round-trip at 1×/4× CPU
  with CPU time by chunk (docs/findings/0013); `trace`: main-thread trace
  events for repeated sorts or hovers, `FONT=` to try a font stack
  (docs/findings/0012). Compare builds by running each against its own `dist/`.
- `vpr deploy` — build + `cf deploy dist` (Worker settings in
  `cloudflare.config.ts`). Nothing runs on push or PR:
  the CI workflow (`.github/workflows/ci.yaml`) is `workflow_dispatch` only.
  Run from github.com on `main`, it runs `verify` (check/test/e2e), then the
  `deploy` job; on any other branch, `verify` only.
- `vpr ci [ref]` — dispatch that workflow on the remote `ref` (default
  `main`, so it deploys) and watch it, exiting with the run's result.
- `vpr clean` — remove Astro caches, the Vite dep-optimizer cache
  (`node_modules/.vite`), and `dist/`. Clearing `.vite` is the fix for a dev
  server serving `504 Outdated Optimize Dep` (stale pre-bundle → islands stop
  hydrating); pair it with `astro dev stop` and a browser hard-reload.

Toolchain gotchas:

- `vite-plus` pins its own Vite and Vitest: `pnpm-workspace.yaml` `overrides` must
  match the versions the installed `vite-plus` depends on — bump all three
  together.
- oxfmt formats everything here, `.astro` included (`fmt.astro`, via
  prettier-plugin-astro on the `@astrojs/compiler-rs` that `astro` already
  depends on); oxlint lints only `.ts`/`.tsx`.
- `scripts/` run on plain Node (type stripping): erasable TypeScript only, node builtins, `.ts` extensions in relative imports.

## Unit tests (`vpr test`)

Vitest through Astro's `getViteConfig()`; import test APIs from
`vite-plus/test`, not `vitest`.

Placement, in order of preference:

1. **In-source** (`import.meta.vitest`) inside the very module they pin.
   `astro.config.ts` defines `import.meta.vitest` away, so production bundles
   carry none of it.
2. **Colocated `*.test.ts`** for behaviors needing counterfactual fixtures
   (id collisions, dangling references) — these `vi.mock`
   `astro:content` per file with the shared in-memory module
   `tests/astro-content.ts`, and fill its `collections`. Under
   `getViteConfig` the `astro:content` virtual module otherwise resolves for
   real.
3. **`tests/`** for cross-file or route-constrained tests — `src/pages`
   can't hold one; a test file there would become a route.

## E2E (`vpr e2e`)

Playwright suite in `e2e/` (excluded from Vitest), run against the
production build via `astro preview`. System Chrome
(`channel: "chrome"`, no downloaded browsers), carto style URL mocked,
expected rows/markers read off the `src/content/` entry filenames (the same
source the site builds from).
