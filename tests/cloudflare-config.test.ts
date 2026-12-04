import { expect, test } from "vite-plus/test";

import config from "../cloudflare.config.ts";
import { entryHref, statusHref } from "../src/lib/routes.ts";

test("assets serve the slashless hrefs the site links to — the default auto-trailing-slash answers each with a 307, an extra round trip on every navigation (docs/findings/0014)", () => {
  expect(config.worker?.assets?.htmlHandling).toBe("drop-trailing-slash");
  expect(entryHref({ collection: "projects", id: "foo" })).not.toMatch(/\/$/);
  expect(statusHref("2026-01-10-0900")).not.toMatch(/\/$/);
});
