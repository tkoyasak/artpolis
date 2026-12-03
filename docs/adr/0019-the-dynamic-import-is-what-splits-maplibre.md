# The dynamic import is what splits maplibre; no chunk rule

Decided 2026-12-03.

## Context

ADR 0004 chose to load maplibre as its own chunk, not head-preloaded, and
named a `manualChunks` rule in `astro.config.ts` as the mechanism, warning
that bundling maplibre back into the island's chunk would silently undo the
split. docs/findings/0010 shows that the island's dynamic
`import("maplibre-gl")` already yields the same separate chunk, with the same
name and no preload, whether or not the rule is present.

## Decision

Remove the `manualChunks` rule. The map island's dynamic import is the one
mechanism that keeps maplibre in its own chunk, loaded when the map first
shows. The loading strategy itself — split, natural priority, no head
preload — is unchanged.

## Consequences

- Overturns ADR 0004's "`manualChunks` pulls `maplibre-gl` into its own
  chunk" and its coupling between the chunk rule and the dynamic import. The
  rest of ADR 0004 (no head preload, the benchmark as the answer to "preload
  it") stands.
- The split now rides on the import being dynamic: a static import of
  `maplibre-gl` (type-only imports aside) would bundle it into the island.
  An e2e test pins the split and the absence of a preload, so either
  regression fails loudly.
