import { devices, expect, test } from "@playwright/test";

import { MAP_LAYER_ID } from "../src/components/map/contract.ts";
import { contentIds, firstOf, hydrated, pointableMarkerHref, routeMapStyle } from "./helpers.ts";

// The below-sm layout: a fixed top nav bar, the table as a fixed top panel
// with its own scroll, and the map strip below it. Pixel 7
// emulation gives (hover: none), so the markers' two-tap select is live.
test.use({ ...devices["Pixel 7"] });

const firstProjectHref = `/projects/${firstOf(contentIds("projects"))}`;

test.beforeEach(async ({ page }) => {
  await routeMapStyle(page);
});

test("below sm the home table is a fixed top panel under the nav bar, leaving the bottom 40svh to the map, with no horizontal scroll", async ({
  page,
}) => {
  await page.goto("/");
  await hydrated(page);

  const panel = page.locator("[data-table-panel]");
  await expect(panel).toHaveCSS("position", "fixed");
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);

  const box = (await panel.boundingBox())!;
  const navBottom = (await page.locator("[data-nav-bar]").boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(box.y).toBeGreaterThanOrEqual(navBottom.y + navBottom.height - 1);
  expect(Math.abs(box.y + box.height - 0.6 * viewport.height)).toBeLessThan(2);
});

test("below sm every page's first line of text sits at the same height under the nav bar — the table headers' text lines up with the about prose, so switching pages doesn't jump", async ({
  page,
}) => {
  // Vertical center of the first rendered line of text inside `selector`.
  const firstLineCenter = (selector: string) =>
    page.evaluate((sel) => {
      const walker = document.createTreeWalker(document.querySelector(sel)!, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node && !node.textContent!.trim()) node = walker.nextNode();
      const range = document.createRange();
      range.selectNodeContents(node!);
      const rect = range.getClientRects()[0]!;
      return rect.top + rect.height / 2;
    }, selector);

  await page.goto("/about");
  const about = await firstLineCenter("main p");

  for (const path of ["/", "/status", firstProjectHref]) {
    await page.goto(path);
    await hydrated(page);
    expect(Math.abs((await firstLineCenter("thead th")) - about), path).toBeLessThan(1);
  }
});

test("below sm the status Date column fits a full date — no date cell is cut to an ellipsis, on the list or a visit's page", async ({
  page,
}) => {
  for (const path of ["/status", `/status/${firstOf(contentIds("status"))}`]) {
    await page.goto(path);
    await hydrated(page);
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll("table")]
        .filter((table) => table.querySelector("thead th")?.textContent?.trim() === "Date")
        .flatMap((table) => [...table.querySelectorAll("tbody tr td:first-child")])
        .filter((cell) => cell.scrollWidth > cell.clientWidth)
        .map((cell) => cell.textContent),
    );
    expect(clipped, path).toEqual([]);
  }
});

test("below sm the nav is one fixed bar; the interleaved desktop links are gone, so aria-current is unique among visible links", async ({
  page,
}) => {
  await page.goto("/about");
  await expect(page.locator("nav a")).toHaveCount(3);
  await expect(page.locator('a[aria-current="page"]:visible')).toHaveCount(1);
  await expect(page.locator("nav")).toHaveCSS("position", "fixed");
});

test("with no hover, a marker's first tap selects it (ring + row outline, no navigation) and a second tap navigates", async ({
  page,
}) => {
  await page.goto("/");
  await hydrated(page);
  await expect(page.locator(".map-marker")).toHaveCount(
    contentIds("projects").length + contentIds("kap92").length,
  );

  const href = await pointableMarkerHref(page);

  const marker = page.locator(`.map-marker[data-href="${href}"]`);
  await marker.tap();
  await expect(marker).toHaveClass(/marker-outlined/);
  await expect(page.locator(`tbody tr[data-row-marker="${href}"]`).first()).toHaveClass(
    /(?:^|\s)outline(?:\s|$)/,
  );
  await expect(page).toHaveURL("/");

  await marker.tap();
  await expect(page).toHaveURL(href);
});

test("tapping outside the map clears the ring and disarms the two-tap latch together — a marker must never navigate without its armed cue showing", async ({
  page,
}) => {
  await page.goto("/");
  await hydrated(page);
  await expect(page.locator(".map-marker")).toHaveCount(
    contentIds("projects").length + contentIds("kap92").length,
  );
  const href = await pointableMarkerHref(page);
  const marker = page.locator(`.map-marker[data-href="${href}"]`);
  await marker.tap();
  await expect(marker).toHaveClass(/marker-outlined/);

  // A tap on the panel's edge gutter: outside the map, on no row.
  const panel = await page.locator("[data-table-panel]").boundingBox();
  if (!panel) throw new Error("no panel box");
  await page.touchscreen.tap(panel.x + 2, panel.y + panel.height / 2);
  await expect(marker).not.toHaveClass(/marker-outlined/);

  await marker.tap();
  // Give a wrongly-triggered navigation time to happen, then assert it didn't.
  await page.waitForTimeout(300);
  await expect(page).toHaveURL("/");
  await expect(marker).toHaveClass(/marker-outlined/);
});

test("the below-sm camera opens zoomed in on Kumamoto Castle and a detail round-trip never moves it — detail pages crop, they don't move the camera", async ({
  page,
}) => {
  const total = contentIds("projects").length + contentIds("kap92").length;

  await page.goto(firstProjectHref);
  await expect(page.locator(".map-marker:visible")).toHaveCount(1);

  await page.locator('[data-nav-bar] a[href="/"]').tap();
  await expect(page).toHaveURL("/");
  await expect(page.locator(".map-marker:visible")).toHaveCount(total);

  const markerCenters = () =>
    page.locator(".map-marker").evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return [r.x + r.width / 2, r.y + r.height / 2] as [number, number];
      }),
    );

  const viewport = page.viewportSize();
  if (!viewport) throw new Error("no viewport");
  const before = await markerCenters();
  // Zoomed in on the castle, not fit to every marker: the catalog's spread runs
  // off the bottom of the strip instead of every marker landing inside it.
  expect(Math.max(...before.map(([, y]) => y))).toBeGreaterThan(viewport.height);

  // A client-side detail round-trip leaves the persisted camera identical.
  await page.locator(`tbody tr[data-row-marker="${firstProjectHref}"]`).first().tap();
  await expect(page).toHaveURL(firstProjectHref);
  await page.locator('[data-nav-bar] a[href="/"]').tap();
  await expect(page).toHaveURL("/");

  const after = await markerCenters();
  expect(after.length).toBe(before.length);
  before.forEach(([bx, by], i) => {
    const a = after[i];
    if (!a) throw new Error("marker count changed across navigation");
    expect(Math.abs(a[0] - bx)).toBeLessThan(1);
    expect(Math.abs(a[1] - by)).toBeLessThan(1);
  });
});

test("the panel's own scroll survives a detail round-trip, already in place when the return morph snapshots — the incoming panel is a fresh element scrolled to its top", async ({
  page,
}) => {
  await page.goto("/");
  await hydrated(page);
  const panel = page.locator("[data-table-panel]");
  await panel.evaluate((el) => {
    el.scrollTop = 400;
  });
  const target = await panel.evaluate((el) => {
    const top = el.getBoundingClientRect().top + 80;
    const row = [...el.querySelectorAll<HTMLElement>("tbody tr")].find(
      (r) => r.getBoundingClientRect().top > top,
    )!;
    return row.dataset.rowHref!;
  });

  await page.evaluate(() => {
    const w = window as typeof window & { snapshotScroll?: number };
    document.addEventListener("astro:before-swap", (event) => {
      void event.viewTransition?.ready.then(
        () => (w.snapshotScroll = document.querySelector("[data-table-panel]")!.scrollTop),
      );
    });
  });
  await page.locator(`tbody tr[data-row-href="${target}"]`).tap();
  await expect(page).toHaveURL(target);
  await page.locator(`tbody tr[data-row-href="${target}"]`).tap();
  await expect(page).toHaveURL("/");
  await hydrated(page);

  expect(
    await page.evaluate(
      () => (window as typeof window & { snapshotScroll?: number }).snapshotScroll,
    ),
  ).toBe(400);
  expect(await panel.evaluate((el) => el.scrollTop)).toBe(400);
});

test("rows fade out as they slide under the background-less sticky header, instead of colliding with its text, and mirror that at the panel's bottom edge, which ends mid-screen over the map — a row is gone before the edge slices it, and the last row still clears the band", async ({
  page,
}) => {
  await page.goto("/");
  await hydrated(page);

  await page.locator("[data-table-panel]").evaluate((el) => {
    el.scrollTop = 300;
  });
  await page.waitForTimeout(100);
  const opacities = await page
    .locator("tbody tr")
    .evaluateAll((rows) => rows.map((row) => Number(getComputedStyle(row).opacity)));
  // Rows scrolled past the header band are gone; rows in view stay opaque.
  expect(Math.min(...opacities)).toBeLessThan(0.1);
  expect(Math.max(...opacities)).toBe(1);

  const panel = page.locator("[data-table-panel]");
  const edgeOpacity = await panel.evaluate((el) => {
    const bottom = el.getBoundingClientRect().bottom;
    const row = [...el.querySelectorAll("tbody tr")].find((r) => {
      const box = r.getBoundingClientRect();
      return box.top < bottom && box.bottom > bottom;
    });
    return row ? Number(getComputedStyle(row).opacity) : null;
  });
  expect(edgeOpacity).not.toBeNull();
  expect(edgeOpacity!).toBeLessThan(0.1);

  await panel.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await page.waitForTimeout(100);
  const lastOpacity = await page
    .locator("tbody tr")
    .last()
    .evaluate((row) => Number(getComputedStyle(row).opacity));
  expect(lastOpacity).toBe(1);
});

test("a header tap still sorts once rows have scrolled under the sticky header — a fading row is its own stacking context and would otherwise paint, and take the tap, above the header", async ({
  page,
}) => {
  for (const path of ["/", "/status"]) {
    await page.goto(path);
    await hydrated(page);

    await page.locator("[data-table-panel]").evaluate((el) => {
      el.scrollTop = 300;
    });
    await page.waitForTimeout(100);
    const lastTh = page.locator("thead th").last();
    await lastTh.locator("button").tap({ force: true });
    await expect(lastTh).toHaveAttribute("aria-sort", /./);
    await expect(page).toHaveURL(path);
  }
});

test("a detail page keeps the cropped map square below sm", async ({ page }) => {
  await page.goto(firstProjectHref);

  const visibleMarker = page.locator(".map-marker:visible");
  await expect(visibleMarker).toHaveCount(1);
  await expect(page.locator(`#${MAP_LAYER_ID}`)).toHaveCSS("clip-path", /inset\(/);
});
