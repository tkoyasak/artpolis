# Intent-prefetched HTML is handed to the router's loader

Decided 2026-12-05.

## Context

A navigation's wait is the HTML fetch (docs/findings/0014). Astro's built-in
prefetch does not shorten it: the HTML's `must-revalidate` makes the router's
own fetch wait out a round trip anyway, and WebKit does not reuse its HTTP
cache even with `stale-while-revalidate` (docs/findings/0015). The
alternatives were to loosen the HTML's caching (Chrome only, and it would let
a browser show a pre-deploy page whose hashed chunks are gone), or to keep
the prefetched HTML in the page and give it to the router.

## Decision

`src/lib/prefetch.ts` fetches a page on intent — `pointerover` and
`pointerdown` on any same-origin anchor (document-level), plus the table rows
and map markers, which navigate without an anchor — and holds its HTML in
memory for 30 seconds. An `astro:before-preparation` listener, captured on
`window` so it runs before (and is wrapped by) the document-level loader
wrappers, replaces `event.loader` for a held page: it parses the HTML into
`event.newDocument`. It falls back to Astro's default loader when the fetch
failed, the page isn't a ClientRouter page, or it references a stylesheet
the live page lacks (which the default loader preloads). Astro's own prefetch
is disabled (`prefetch: false`), since its requests were never reused.

## Consequences

- Hover → click navigations wait no round trip, in Chrome and WebKit alike;
  a touch press saves its own duration. An e2e test pins the reuse (one
  request per hovered page).
- Hovering costs a request per distinct page (deduped for 30s) — the same
  traffic Astro's hover prefetch already spent, now reused.
- The replacement loader skips what the default one does that the site
  doesn't need (form posts, `noscript` stripping, redirects across origins,
  dev-only client:only preparation). Those assumptions are Astro-internal; an
  Astro upgrade that changes the loader contract is caught by the e2e suite's
  navigations, which now run through this loader.
- A held page can be up to 30 seconds older than the server's copy.
