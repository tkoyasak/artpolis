# Assets drop the trailing slash; the hrefs stay slashless

Decided 2026-12-05.

## Context

docs/findings/0014: every navigation to a slashless href (`/status`,
`/projects/<id>`) paid a 307 to the slashed URL under Workers assets' default
`html_handling` (`auto-trailing-slash`) — an extra round trip in the
navigation's dominant cost, the HTML fetch.

The redirect can go away from either side: emit slashed hrefs, or have the
host serve the slashless URLs. The href is more than a link — it is the
site-wide row/marker key, the source of row transition names, and what the
live path is compared against (`normalizePath`), across the islands, the map,
and the e2e suite.

## Decision

Set `htmlHandling: "drop-trailing-slash"` in `cloudflare.config.ts`: Workers
assets serve `status/index.html` at `/status` directly and redirect the
slashed form to it. The hrefs, keys, and transition names keep their
slashless shape.

## Consequences

- Navigations to every page but `/` save one round trip; nothing in the site's
  code changes.
- The canonical URLs are now slashless; a slashed URL (old bookmark, typed)
  costs one redirect instead.
- `normalizePath` stays: local dev and preview don't redirect, so a slashed
  path can still reach the comparisons.
- A unit test pins the setting together with the slashless hrefs, since
  losing it fails only as latency.
