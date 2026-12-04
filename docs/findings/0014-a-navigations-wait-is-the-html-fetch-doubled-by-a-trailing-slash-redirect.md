# A navigation's wait is the HTML fetch, doubled by a trailing-slash redirect

Found 2026-12-05.

The site felt janky on ClientRouter navigations — the animation starts late
after a click, on Mac Chrome and iPhone Safari alike. Measured with
Playwright driving system Chrome, from the click to `viewTransition.ready`
(the moment the animation starts), split at Astro's events:

| Where (1280×900, real GPU)      | click → `ready` | of which the HTML fetch |
| ------------------------------- | --------------- | ----------------------- |
| local production build          | ~47ms           | ~8ms                    |
| production, home → detail       | 80–475ms        | 80–470ms                |
| production, detail → home (`/`) | 35–47ms         | ~35ms                   |

Swap, snapshot, and the animation itself are cheap at 1× CPU: once started, the
transitions run at ~60fps. At 4× CPU throttling the swap frame grows to
120–170ms (Astro's swap callback 60–90ms, maplibre's rAF ~20ms,
style/layout ~30ms) — secondary next to the network.

Every link but `/` is slashless (`/status`, `/projects/<id>`), while the pages
are built as directories (`status/index.html`). Workers static assets' default
`html_handling`, `auto-trailing-slash`, answers each slashless request with a
307 to the slashed URL, so every such navigation paid two round trips. curl
against production, same page: slashless (one redirect) 72–173ms, slashed
61–179ms on a fast connection — the redirect costs one extra round trip, which
a mobile network multiplies.

What it means: the perceived jank is the time the page sits still while the
HTML is fetched; shortening the fetch, not the rendering, is what moves it.
