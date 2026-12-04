import type { TransitionBeforePreparationEvent } from "astro:transitions/client";

import { normalizePath } from "./routes.ts";

// Client-only. Pages fetched on intent (hover, press), handed to the
// ClientRouter's loader (docs/adr/0029).

const TTL_MS = 30_000;

type Cached = { at: number; html: Promise<string | null> };
const cache = new Map<string, Cached>();

const fetchHtml = (href: string, key: string): Promise<string | null> =>
  fetch(href).then(
    (res) =>
      res.ok &&
      normalizePath(new URL(res.url).pathname) === key &&
      res.headers.get("content-type")?.startsWith("text/html")
        ? res.text()
        : null,
    () => null,
  );

const fresh = (entry: Cached | undefined, now: number): entry is Cached =>
  entry !== undefined && now - entry.at < TTL_MS;

export function prefetchPage(href: string): void {
  const url = new URL(href, location.href);
  if (url.origin !== location.origin) return;
  const key = normalizePath(url.pathname);
  if (key === normalizePath(location.pathname)) return;
  const now = Date.now();
  if (fresh(cache.get(key), now)) return;
  cache.set(key, { at: now, html: fetchHtml(url.pathname, key) });
}

const stylesheets = (doc: Document): string[] =>
  [...doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map(
    (link) => link.getAttribute("href") ?? "",
  );

let installed = false;

export function installPagePrefetch(): void {
  if (installed) return;
  installed = true;

  for (const type of ["pointerover", "pointerdown"] as const) {
    document.addEventListener(
      type,
      (event) => {
        const anchor = (event.target as Element | null)?.closest?.("a[href]");
        if (
          anchor instanceof HTMLAnchorElement &&
          !anchor.target &&
          !anchor.hasAttribute("download")
        )
          prefetchPage(anchor.href);
      },
      { passive: true },
    );
  }

  // Capture on window runs first, so document listeners (restore.ts) wrap this loader.
  window.addEventListener(
    "astro:before-preparation",
    (e) => {
      const event = e as TransitionBeforePreparationEvent;
      if (event.formData) return;
      const entry = cache.get(normalizePath(event.to.pathname));
      if (!fresh(entry, Date.now())) return;
      const load = event.loader;
      event.loader = async () => {
        const html = await entry.html;
        if (html === null || event.signal.aborted) return load();
        const doc = new DOMParser().parseFromString(html, "text/html");
        // The default loader preloads new stylesheets and full-loads non-router pages.
        const live = new Set(stylesheets(document));
        if (
          !doc.querySelector('[name="astro-view-transitions-enabled"]') ||
          !stylesheets(doc).every((href) => live.has(href))
        )
          return load();
        event.newDocument = doc;
      };
    },
    { capture: true },
  );
}
