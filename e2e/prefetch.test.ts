import { expect, test } from "@playwright/test";

import { contentIds, firstOf, hydrated, routeMapStyle } from "./helpers.ts";

const firstProjectHref = `/projects/${firstOf(contentIds("projects"))}`;

test.beforeEach(async ({ page }) => {
  await routeMapStyle(page);
  await page.goto("/");
  await hydrated(page);
});

const fetchesOf = (page: import("@playwright/test").Page, path: string): (() => number) => {
  let count = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.replace(/\/$/, "") === path) count++;
  });
  return () => count;
};

test("a hovered row's page is fetched once and the navigation reuses it — the HTML's must-revalidate makes the router's own fetch wait out a round trip (docs/findings/0015)", async ({
  page,
}) => {
  const fetches = fetchesOf(page, firstProjectHref);
  const row = page.locator(`tbody tr[data-row-href="${firstProjectHref}"]`);

  await row.hover();
  await expect.poll(fetches).toBe(1);
  await row.click();
  await expect(page).toHaveURL(firstProjectHref);
  await expect(page.locator(`tr[data-row-href="${firstProjectHref}"]`)).toHaveCount(1);
  expect(fetches()).toBe(1);
});

test("a plain link's page is fetched on pointer contact and the navigation reuses it — anchors need no per-component wiring", async ({
  page,
}) => {
  const fetches = fetchesOf(page, "/about");
  const link = page.locator('a[href="/about"]:visible');

  await link.hover();
  await expect.poll(fetches).toBe(1);
  await link.click();
  await expect(page).toHaveURL("/about");
  expect(fetches()).toBe(1);
});
