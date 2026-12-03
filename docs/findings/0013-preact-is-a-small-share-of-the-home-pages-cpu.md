# Preact is a small share of the home page's CPU; hover re-rendered the whole table

Found 2026-12-04.

Measured on the production build, system Chrome on macOS, 1280×900, map tiles
blocked, CPU-profile self-time attributed by chunk. CPU throttled 4×, medians
over 8 runs:

| Scenario                 | Preact runtime | Table (TanStack + app) | Largest other cost                                 |
| ------------------------ | -------------- | ---------------------- | -------------------------------------------------- |
| Home page load           | ~70ms          | ~100ms                 | browser (style/layout) ~1250ms, maplibre ~370ms    |
| 12 sort clicks           | ~110ms         | ~100ms                 | browser ~2970ms (text shaping, docs/findings/0012) |
| Home → detail navigation | ~15ms          | ~6ms                   | browser ~880ms                                     |
| Detail → home navigation | ~30ms          | ~30ms                  | browser ~480ms, maplibre ~300ms                    |

Client-side size, gzipped: Preact + hooks + signals + Astro's Preact client
~13KB; the table chunk ~11.6KB, mostly TanStack; maplibre ~298KB plus its
~157KB worker.

The one interaction where the framework was the main cost was hover:
`SortableTable` subscribed to `$hovered` with a table-wide `useStore`, so every
hover write re-ran `useTable`, rebuilt all 128 rows' props and cells, and
diffed every row, though only one or two rows change outline. Hover →
render flushed took 1.3ms median at 1× and 6.4ms median / 22.6ms p95 at 4×;
a row-to-row move writes `$hovered` twice (`mouseleave`, `mouseenter`).

With the subscription moved into each row (docs/adr/0023), interleaved against
the previous build: hover → render flushed 1.4ms → 0.3ms median at 1×, ~6.3ms →
~1.4ms median at 4×.

What it means: switching to another framework (Solid, Svelte) could at most
remove the Preact column, a few percent of each scenario; the remaining cost
is the browser's work and maplibre. Hover cost is a subscription-granularity
problem, fixable within Preact.
