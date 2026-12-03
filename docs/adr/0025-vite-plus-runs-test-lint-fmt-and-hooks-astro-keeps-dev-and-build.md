# Vite+ runs test, lint, fmt, and hooks; Astro keeps dev and build

Decided 2026-12-04.

## Context

Vitest was a direct devDependency, while oxfmt and oxlint came from the Nix
devShell (configured by `.oxfmtrc.json` / `.oxlintrc.json`) and ran only as
git-hooks.nix pre-commit hooks — CI never checked formatting or lint. With the
flake removed (ADR 0024), those two tools need a new home.

Vite+ (`vite-plus`) bundles Vite, Vitest, oxlint, and oxfmt behind one `vp`
CLI, one `vite.config.ts`, and its own git hook dispatcher (`vp staged`). Its
`vp dev` / `vp build` drive plain Vite, though, and this site's dev server and
build are Astro's: Astro composes its own Vite config from `astro.config.ts`.
Vite+ can also type-check (`lint.options.typeCheck`, via tsrs), but it does not
read `.astro` files, so `astro check` stays regardless.

## Decision

Adopt `vite-plus` as a pinned devDependency for everything except dev and
build:

- `bun run test` is `vp test`; tests import from `vite-plus/test`, and
  `vitest.config.ts` still wraps Astro's `getViteConfig()`.
- `bun run check` is `vp check && astro check`: format + lint first, then the
  only type check. Type-aware lint and tsrs type checking stay off.
- `vite.config.ts` holds only the `fmt`, `lint`, and `staged` blocks; `fmt`
  enables `astro`, so `.astro` files are formatted too.
- `package.json` `overrides` alias `vite` to `@voidzero-dev/vite-plus-core`
  and pin `vitest` to the versions this `vite-plus` release bundles, so Astro
  and the test runner share one Vite.
- The pre-commit hook is `.vite-hooks/pre-commit`: `vp staged` (`vp check
  --fix` on staged files, zizmor on staged workflows), then betterleaks.
  `bun install` installs the dispatcher through the `prepare` script.
- `dev`, `build`, and `preview` stay `astro` commands.

## Consequences

- CI now fails on unformatted or lint-failing code, since `bun run check`
  runs `vp check`.
- Astro builds on `vite-plus-core` instead of upstream `vite`; a `vite-plus`
  upgrade moves the build's Vite too, so it must also bump both overrides to
  the versions in the new release's dependencies.
- `fmt.astro` brings `.astro` files under the formatter for the first time
  (the Nix oxfmt never parsed them); oxlint still skips them.
