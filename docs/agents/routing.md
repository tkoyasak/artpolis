# Routing

Every page is prerendered (static Astro on Cloudflare Workers assets — docs/adr/0001).

- `/` — home (table + fullscreen map)
- `/projects/<id>`, `/kap92/<id>` — prerendered detail pages (`getStaticPaths`)
- `/status`, `/status/<id>` — visit timeline (also fullscreen map) / one visit's record (id is a datetime)
- `/about` — about page
- `/404` — Workers assets serve it for unknown paths (`not_found_handling`)
- `/map-markers.json` — prerendered endpoint of the map marker data

URLs carry no trailing slash: Workers assets serve the directory-built pages at
the slashless path and redirect the slashed form to it
(`htmlHandling: "drop-trailing-slash"` in `cloudflare.config.ts` —
docs/adr/0028, docs/findings/0014).

Astro's ClientRouter prefetch (on by default) does not remove a navigation's
HTML round trip under the HTML's `max-age=0, must-revalidate` (docs/findings/0015).

Hashed build assets (`/_astro/*`) are served `immutable` by `public/_headers`;
everything else keeps the Workers default `max-age=0, must-revalidate`.
