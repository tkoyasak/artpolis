import { readFileSync } from "node:fs";

import { expect, test } from "vite-plus/test";

import config from "../cloudflare.config.ts";
import { entryHref, statusHref } from "../src/data/routes.ts";

test("assets serve the slashless hrefs the site links to — the default auto-trailing-slash answers each with a 307, an extra round trip on every navigation (docs/findings/0014)", () => {
  expect(config.worker?.assets?.htmlHandling).toBe("drop-trailing-slash");
  expect(entryHref({ collection: "projects", id: "foo" })).not.toMatch(/\/$/);
  expect(statusHref("2026-01-10-0900")).not.toMatch(/\/$/);
});

test("hashed build assets are served immutable — the Workers default max-age=0, must-revalidate re-checks every chunk on each page load", () => {
  const headers = readFileSync(new URL("../public/_headers", import.meta.url), "utf8");
  expect(headers).toMatch(/^\/_astro\/\*\n\s+Cache-Control: public, max-age=31536000, immutable$/m);
});
