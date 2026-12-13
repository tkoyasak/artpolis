import { expect, test } from "@playwright/test";

import { MAP_LAYER_ID } from "../src/components/map/contract.ts";
import { contentIds, firstOf, hydrated, routeMapStyle, visitedEntryHref } from "./helpers.ts";

const entryCount = contentIds("projects").length + contentIds("kap92").length;
const firstProjectHref = `/projects/${firstOf(contentIds("projects"))}`;

test.beforeEach(async ({ page }) => {
  await routeMapStyle(page);
});

test("clicking a home row navigates client-side to the detail page, which keeps the persisted map and crops it to the entry's marker", async ({
  page,
}) => {
  await page.goto("/");
  await hydrated(page);
  await expect(page.locator(".map-marker")).toHaveCount(entryCount);

  await page.locator(`tbody tr[data-row-href="${firstProjectHref}"]`).click();
  await expect(page).toHaveURL(firstProjectHref);

  const layer = page.locator(`#${MAP_LAYER_ID}`);
  await expect(layer).toBeVisible();
  await expect(layer).toHaveCSS("clip-path", /inset\(/);
  await expect(page.locator(".map-marker:visible")).toHaveCount(1);
  await expect(page.locator(".map-marker:visible")).toHaveAttribute("data-href", firstProjectHref);
});

test("a directly loaded detail page shows only its own marker, and activating it with Enter returns home", async ({
  page,
}) => {
  await page.goto(firstProjectHref);

  const visibleMarker = page.locator(".map-marker:visible");
  await expect(visibleMarker).toHaveCount(1);
  await expect(visibleMarker).toHaveAttribute("data-href", firstProjectHref);

  await visibleMarker.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/");
});

test("on a visit page, activating the visited entry's marker goes back to /status, like its Close button", async ({
  page,
}) => {
  const visitId = firstOf(contentIds("status"));
  await page.goto(`/status/${visitId}`);

  const visibleMarker = page.locator(".map-marker:visible");
  await expect(visibleMarker).toHaveCount(1);
  await expect(visibleMarker).toHaveAttribute("data-href", visitedEntryHref(visitId));

  await visibleMarker.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/status");
});

test("the map layer is hidden server-side off the fullscreen pages, so links are clickable before any script runs", async ({
  page,
}) => {
  await page.goto("/about");
  await expect(page.locator(`#${MAP_LAYER_ID}`)).toBeHidden();
});

test("aria-current='page' marks only the links to the page you are on — detail pages claim no nav link at all", async ({
  page,
}) => {
  const currentHrefs = () =>
    page
      .locator('a[aria-current="page"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));

  await page.goto("/");
  expect(await currentHrefs()).toEqual(["/"]);

  await page.goto("/about");
  expect(await currentHrefs()).toEqual(["/about"]);

  await page.goto("/status");
  expect(await currentHrefs()).toEqual(["/status"]);

  await page.goto(firstProjectHref);
  await expect(page.locator("[aria-current]")).toHaveCount(0);
});

test("on desktop the nav bar stays fixed at the top while the table panel scrolls beneath it, and the panel starts below the bar", async ({
  page,
}) => {
  await page.goto("/");
  await hydrated(page);

  const nav = page.locator("[data-nav-bar]");
  const panel = page.locator("[data-table-panel]");
  await expect(nav).toHaveCSS("position", "fixed");
  await expect(panel).toHaveCSS("position", "fixed");

  const navBox = (await nav.boundingBox())!;
  expect(navBox.y).toBe(0);
  expect((await panel.boundingBox())!.y).toBeGreaterThanOrEqual(navBox.y + navBox.height - 1);

  await panel.evaluate((el) => {
    el.scrollTop = 600;
  });
  await expect.poll(() => panel.evaluate((el) => el.scrollTop)).toBe(600);
  expect((await nav.boundingBox())!.y).toBe(0);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("the nav bar stays at the top while /about scrolls beneath it, and the window never scrolls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 150 });
  await page.goto("/about");
  const panel = page.locator("[data-scroll-panel]");
  await panel.evaluate((el) => el.scrollBy(0, 100));
  await expect.poll(() => panel.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect((await page.locator("[data-nav-bar]").boundingBox())!.y).toBe(0);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});
