# Deploy with the cf CLI, not wrangler

Decided 2026-12-03.

## Context

The site deployed with `wrangler deploy --strict`, configured by `wrangler.json`
(ADR 0015 kept wrangler as the pinned devDependency). Cloudflare's new CLI,
`cf`, replaces wrangler as the deploy tool and introduces
`cloudflare.config.ts`, a typed config for the Worker. It is a release
candidate (`1.0.0-rc.*`), not a stable release.

`cf migrate` converts a wrangler project, but for a project without
`@cloudflare/vite-plugin` it keeps wrangler as the bundler: it writes a
`wrangler.config.ts` holding only the assets directory and leaves wrangler a
dependency. The site is assets-only — there is no Worker code to bundle.

## Decision

Deploy with `cf`, pinned exactly as a devDependency. `bun run deploy` is
`astro build && cf deploy dist`: the assets directory is passed as the
positional argument (cf's assets-only path), so neither wrangler nor
`wrangler.config.ts` is needed. Worker settings (name, compatibility date,
`notFoundHandling`, the custom domain) live in `cloudflare.config.ts`;
`wrangler.json` is removed.

## Consequences

- Overturns ADR 0015's "wrangler stays the pinned devDependency": `cf` is now
  the pinned deploy CLI. The rest of ADR 0015 (deploy from the CI job after
  the full gate, auth via `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID`)
  stands — cf reads the same variables.
- The deploy depends on a prerelease CLI; its config format and flags may
  still change between release candidates, so upgrades need a dry run
  (`cf deploy dist --dry-run`).
- Like `wrangler deploy --strict`, `cf deploy` refuses to upload in CI when the
  remote Worker has conflicting changes, unless passed `--force`.
- `cf deploy` writes a Build Output to `.cloudflare/output`, which is
  gitignored.
