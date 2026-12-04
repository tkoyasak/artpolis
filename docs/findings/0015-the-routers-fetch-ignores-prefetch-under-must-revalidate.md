# The router's fetch ignores a prefetch under must-revalidate

Found 2026-12-05.

The HTML fetch dominates a ClientRouter navigation's wait
(docs/findings/0014). Astro's prefetch was on (the ClientRouter enables it:
every link, `hover` strategy) but did not shorten it. Measured against a local
static server that mimics production — HTML sent with Workers assets'
`Cache-Control: public, max-age=0, must-revalidate` and an ETag, delayed by
300ms — from pointer press to `viewTransition.ready`, Playwright:

| Setup                                                                            | Chrome, hover → click | Chrome, touch (100ms press) | WebKit, hover → click |
| -------------------------------------------------------------------------------- | --------------------- | --------------------------- | --------------------- |
| Astro prefetch (as shipped)                                                      | ~430ms                | ~470ms                      | —                     |
| + Astro `prefetch()` on row hover and pointerdown                                | ~440ms                | ~615ms                      | ~455ms                |
| + HTML `stale-while-revalidate=60`                                               | ~130ms                | ~370ms                      | ~455ms                |
| in-memory HTML handed to the router's `loader` (prototype, PR #103, not adopted) | ~125ms                | ~370ms (~150ms on revisit)  | ~140ms                |

(Times include the press itself: 80ms for the mouse, 100ms for touch.)

Production HTML differs in one way: it carries no ETag. Cloudflare's
JavaScript Detections, part of the zone's Bot Fight Mode (on the Free plan it
cannot be disabled on its own), injects a
`/cdn-cgi/challenge-platform/scripts/jsd/` script into every HTML response and
strips the ETag from it; non-HTML assets keep theirs. Without a validator, a
prefetched copy is refetched in full rather than revalidated — the same
round trip.

- Chrome's `<link rel=prefetch>` did fetch the page, but the router's own
  `fetch()` still sent a conditional request and waited the full round trip:
  under `must-revalidate` the prefetched copy is not reused without
  revalidation. Prefetching earlier (on pointerdown) made touch slower — the
  prefetch's response and the router's revalidation queued one after the other.
- `stale-while-revalidate` lets Chrome reuse the prefetched copy, but WebKit
  (Astro prefetches there with `fetch()`, lacking `rel=prefetch`) issued an
  unconditional request every time — it never reused its HTTP cache at all.
- Holding the prefetched HTML in memory and handing it to the router through
  the `astro:before-preparation` loader bypasses HTTP caching, and works the
  same in both engines. A navigation started while that fetch is in flight
  awaits it, so a press buys its duration even when there is no hover.

Astro's prefetch guide expects `fetch()`-based prefetch to be reused through
Cache-Control/ETag; under `max-age=0` that reuse is a 304 revalidation, which
still costs the round trip.

What it means: with this host's HTML headers, a prefetch only helps if the
page's HTML reaches the router without going back through `fetch()`. Neither
more of Astro's prefetch nor a Cache-Control change removes the wait on
WebKit; the prototype that did (PR #103) was not adopted once the
trailing-slash fix (docs/adr/0028) made navigation fast enough.
