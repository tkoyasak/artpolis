# Commands & toolchain

Use **bun**, never npm/npx/bunx. Non-npm tools (`bun`, `node`, `betterleaks`,
`zizmor`, `pinact`) come from `mise.toml` — bun/node pinned, the rest
`latest`, under a 7-day `minimum_release_age`. `vite-plus`
(`vp`: Vitest, oxfmt, oxlint, git hooks) and `cf` (the Cloudflare CLI) are
bun devDependencies; dev/build/preview stay `astro` commands.

- `bun run dev` — dev server
- `bun run build` — production build to `dist/`
- `bun run preview` — serve `dist/` (what the e2e suite runs against)
- `bun run check` — `vp check` (oxfmt + oxlint) then `astro check`
  (TypeScript + content schema; the only type check)
- `bun run test` — `vp test` (Vitest; invariant tests, see below)
- `bun run e2e` — Playwright (see below)
- `bun run geocode <address>...` — print the coordinates for a 所在地 and stop; you paste them into the entry (see content-model.md)
- `bun run bench` / `bun run trace` — measure a production build (run
  `bun run build` first; each serves `dist/` on port 4341 itself, `BASE=<url>`
  overrides). `bench`: load, sort, hover, and a detail round-trip at 1×/4× CPU
  with CPU time by chunk (docs/findings/0013); `trace`: main-thread trace
  events for repeated sorts or hovers, `FONT=` to try a font stack
  (docs/findings/0012). Compare builds by running each against its own `dist/`.
- `bun run deploy` — build + `cf deploy dist` (Worker settings in
  `cloudflare.config.ts`). A push to `main` runs
  this automatically from the CI workflow's `deploy` job once `verify`
  (check/test/e2e) is green; run it by hand only for an out-of-band deploy.
  CI skips pushes and PRs that touch only `docs/`, root `*.md`, `LICENSE`, or
  `assets/` (`paths-ignore` in `.github/workflows/ci.yaml`).
- `bun run clean` — remove Astro caches, the Vite dep-optimizer cache
  (`node_modules/.vite`), and `dist/`. Clearing `.vite` is the fix for a dev
  server serving `504 Outdated Optimize Dep` (stale pre-bundle → islands stop
  hydrating); pair it with `astro dev stop` and a browser hard-reload.

The pre-commit hook (`.vite-hooks/pre-commit`, installed by `bun install`'s
`prepare` script) runs `vp staged` — `vp check --fix` on staged files, which
formats (incl. Markdown; sorts imports + Tailwind classes) and lints, plus
zizmor on staged workflows — then betterleaks. Don't format/lint manually before
a commit. Format/lint/staged config lives in `vite.config.ts`; Vitest's in
`vitest.config.ts`.

Toolchain gotchas:

- `vite-plus` pins its own Vite and Vitest: `package.json` `overrides` must
  match the versions the installed `vite-plus` depends on — bump all three
  together.
- oxfmt formats everything here, `.astro` included (`fmt.astro`, via
  prettier-plugin-astro on the `@astrojs/compiler-rs` that `astro` already
  depends on); oxlint lints only `.ts`/`.tsx`.
- In `scripts/`, prefer Bun-native APIs over node builtins.

## Unit tests (`bun run test`)

Vitest through Astro's `getViteConfig()`; import test APIs from
`vite-plus/test`, not `vitest`. Tests pin invariants, with the
_why_ in the test name.

Placement, in order of preference:

1. **In-source** (`import.meta.vitest`) inside the very module they pin.
   Production bundles carry none of it: `astro.config.ts` defines
   `import.meta.vitest` away (`define: { "import.meta.vitest": "undefined" }`).
2. **Colocated `*.test.ts`** for behaviors needing counterfactual fixtures
   (id collisions, dangling references) — these `vi.mock`
   `astro:content` per file with the shared in-memory module
   `tests/astro-content.ts`, and fill its `collections`. Under
   `getViteConfig` the `astro:content` virtual module otherwise resolves for
   real.
3. **`tests/`** for cross-file or route-constrained tests — `src/pages`
   can't hold one; a test file there would become a route.

## E2E (`bun run e2e`)

Playwright suite in `e2e/` (excluded from Vitest), run against the
production build via `astro preview`. System Chrome
(`channel: "chrome"`, no downloaded browsers), carto style URL mocked,
expected rows/markers read off the `src/content/` entry filenames (the same
source the site builds from).
