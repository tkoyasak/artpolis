import { expect, test } from "@playwright/test";

import {
  contentIds,
  firstOf,
  hydrated,
  markerCount,
  pointableMarkerHref,
  routeMapStyle,
  unbuiltIds,
} from "./helpers.ts";

const projectIds = contentIds("projects");
const kap92Ids = contentIds("kap92");
const firstProjectHref = `/projects/${firstOf(projectIds)}`;

test.beforeEach(async ({ page }) => {
  await routeMapStyle(page);
  await page.goto("/");
  await hydrated(page);
});

test("every catalog entry surfaces as a home table row linking its detail page — an entry's id is its URL", async ({
  page,
}) => {
  for (const id of projectIds) {
    await expect(page.locator(`tbody a[href="/projects/${id}"]`)).toBeVisible();
  }
  for (const id of kap92Ids) {
    await expect(page.locator(`tbody a[href="/kap92/${id}"]`)).toBeVisible();
  }
});

test("the first cell keeps its lead padding — a utility glued to a `${}` template boundary is invisible to Tailwind's scanner and silently drops from the CSS", async ({
  page,
}) => {
  await expect(page.locator("tbody td").first()).toHaveCSS("padding-left", "16px");
});

test("the home table shows the same No./Name/Architects/Year columns on desktop and below sm", async ({
  page,
}) => {
  await expect(page.locator("thead th")).toHaveText([/^No\./, /^Name/, /^Architects/, /^Year/]);
});

test("maplibre loads as its own chunk, fetched by the map island and never head-preloaded (docs/findings/0001)", async ({
  page,
}) => {
  const chunk = page.waitForRequest((request) =>
    /\/_astro\/maplibre-gl\.[^/]+\.js$/.test(new URL(request.url()).pathname),
  );
  await page.reload();
  await chunk;
  await expect(page.locator('head link[rel$="preload"][href*="maplibre"]')).toHaveCount(0);
});

test("every column is a sort button and the table loads sorted by its first column (No.) descending", async ({
  page,
}) => {
  const headers = page.locator("thead th");
  await expect(headers.locator("button")).toHaveCount(await headers.count());
  await expect(headers.first()).toHaveAttribute("aria-sort", "descending");

  const numbers = await page
    .locator('tbody tr[data-row-href^="/projects/"] td:first-child')
    .allTextContents();
  expect(numbers).toEqual([...numbers].sort((a, b) => Number(b) - Number(a)));
});

test("a sort button keeps the bare column name as it toggles, and the sort is announced once in a status region", async ({
  page,
}) => {
  const name = page.getByRole("button", { name: "Name", exact: true });
  await expect(page.getByRole("status")).toHaveText("");
  await name.click();
  await expect(page.locator("thead th").nth(1)).toHaveAttribute("aria-sort", "ascending");
  await expect(name).toBeVisible();
  await expect(name).toHaveAttribute("aria-description", "Sortable");
  await expect(page.getByRole("status")).toHaveText("Sorted by Name, ascending");
});

test("sorting by Year reorders rows only within each collection group, year-less entries last", async ({
  page,
}) => {
  // A numeric column, so TanStack's first toggle sorts descending. Check the
  // Year th itself: the No. column is already descending on load, so a bare
  // [aria-sort="descending"] would match without the click taking effect.
  await page.getByRole("button", { name: /Year/ }).click();
  await expect(page.locator("thead th").last()).toHaveAttribute("aria-sort", "descending");
  await expect(page.locator("thead th").first()).not.toHaveAttribute("aria-sort", "descending");

  const hrefs = await page
    .locator("tbody tr")
    .evaluateAll((rows) => rows.map((row) => (row as HTMLElement).dataset.rowHref ?? ""));
  const projects = hrefs.filter((href) => href.startsWith("/projects/"));
  const kap92 = hrefs.filter((href) => href.startsWith("/kap92/"));
  expect(hrefs).toEqual([...projects, ...kap92]);

  const years = await page
    .locator('tbody tr[data-row-href^="/projects/"] td:last-child')
    .allTextContents();
  const filled = years.filter((year) => year !== "");
  expect(years).toEqual([...filled, ...Array<string>(years.length - filled.length).fill("")]);
  expect(filled).toEqual([...filled].sort((a, b) => Number(b) - Number(a)));
});

test("a sort survives a detail round-trip — the island hydrates only after the swap, so the incoming HTML is rearranged first", async ({
  page,
}) => {
  const rowHrefs = () =>
    page
      .locator("tbody tr")
      .evaluateAll((rows) => rows.map((row) => (row as HTMLElement).dataset.rowHref ?? ""));
  // Name toggles ascending first (a string column), then descending.
  const name = page.getByRole("button", { name: /Name/ });
  await name.click();
  await name.click();
  const nameTh = page.locator("thead th").nth(1);
  await expect(nameTh).toHaveAttribute("aria-sort", "descending");
  const sorted = await rowHrefs();
  const target = sorted[5]!;

  await page.locator(`tbody tr[data-row-href="${target}"]`).click();
  await expect(page).toHaveURL(target);
  await page.locator("[data-close]").click();
  await expect(page).toHaveURL("/");
  await hydrated(page);

  expect(await rowHrefs()).toEqual(sorted);
  await expect(nameTh).toHaveAttribute("aria-sort", "descending");
  await expect(page.locator("thead th").first()).not.toHaveAttribute("aria-sort", /./);
  // The hydrated island owns the rearranged DOM: the next toggle still works.
  await name.click();
  await expect(nameTh).toHaveAttribute("aria-sort", "ascending");
  expect(await rowHrefs()).toEqual([
    ...sorted.filter((h) => h.startsWith("/projects/")).reverse(),
    ...sorted.filter((h) => h.startsWith("/kap92/")).reverse(),
  ]);
});

test("the table's own scroll survives a detail round-trip, restored after the router's reset", async ({
  page,
}) => {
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

  await page.locator(`tbody tr[data-row-href="${target}"]`).click();
  await expect(page).toHaveURL(target);
  await page.locator("[data-close]").click();
  await expect(page).toHaveURL("/");
  await hydrated(page);

  expect(await panel.evaluate((el) => el.scrollTop)).toBe(400);
});

test("the attribution badge sits left of the navigation control in the bottom-right corner and opens collapsed — maplibre would otherwise expand it once attributions arrive", async ({
  page,
}) => {
  // A style with an attributed source, so the badge has content to (not) show.
  await page.route("https://basemaps.cartocdn.com/**", (route) =>
    route.fulfill({
      json: {
        version: 8,
        sources: {
          a: {
            type: "geojson",
            data: { type: "FeatureCollection", features: [] },
            attribution: "© Test",
          },
        },
        layers: [{ id: "a", type: "circle", source: "a" }],
      },
    }),
  );
  await page.reload();
  await hydrated(page);

  const corner = page.locator(".maplibregl-ctrl-bottom-right");
  const badge = corner.locator(".maplibregl-ctrl-attrib");
  const nav = corner.locator(".maplibregl-ctrl-group");
  await expect(badge.locator(".maplibregl-ctrl-attrib-inner")).toContainText("© Test");
  await expect(badge).toHaveClass(/maplibregl-compact/);
  await expect(badge).not.toHaveClass(/maplibregl-compact-show/);
  await expect(badge.locator(".maplibregl-ctrl-attrib-inner")).toBeHidden();

  const badgeBox = (await badge.boundingBox())!;
  const navBox = (await nav.boundingBox())!;
  expect(badgeBox.x + badgeBox.width).toBeLessThanOrEqual(navBox.x);

  await badge.locator(".maplibregl-ctrl-attrib-button").click();
  await expect(badge.locator(".maplibregl-ctrl-attrib-inner")).toBeVisible();
});

test("on a desktop viewport narrow enough for the table to reach the bottom-right corner, every map control stays clickable — the panel stops above them", async ({
  page,
}) => {
  await page.setViewportSize({ width: 860, height: 700 });
  const panel = (await page.locator("[data-table-panel]").boundingBox())!;
  const buttons = page.locator(".maplibregl-ctrl-bottom-right button");
  await expect(buttons.first()).toBeVisible();
  const corner = (await page.locator(".maplibregl-ctrl-bottom-right").boundingBox())!;
  expect(corner.x).toBeLessThan(panel.x + panel.width);

  for (const button of await buttons.all()) {
    const hitsItself = await button.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
    expect(hitsItself).toBe(true);
  }
});

test("one marker per built entry; hovering a table row highlights its marker and unhovering clears it — the islands share hover state via $hovered", async ({
  page,
}) => {
  await expect(page.locator(".map-marker")).toHaveCount(markerCount());

  const marker = page.locator(`.map-marker[data-href="${firstProjectHref}"]`);
  await page.locator(`tbody tr[data-row-href="${firstProjectHref}"]`).hover();
  await expect(marker).toHaveClass(/marker-outlined/);

  await page.mouse.move(5, 5);
  await expect(marker).not.toHaveClass(/marker-outlined/);
});

test("focusing a marker highlights it and outlines its table row — keyboard focus shares the hover highlight", async ({
  page,
}) => {
  await expect(page.locator(".map-marker")).toHaveCount(markerCount());

  const marker = page.locator(`.map-marker[data-href="${firstProjectHref}"]`);
  await marker.focus();
  await expect(marker).toHaveClass(/marker-outlined/);
  await expect(page.locator(`tbody tr[data-row-href="${firstProjectHref}"]`)).toHaveClass(
    /(^|\s)outline(\s|$)/,
  );
});

test("an unbuilt entry is a table row with no marker — it has no place on the map", async ({
  page,
}) => {
  const href = `/projects/${firstOf(unbuiltIds("projects"))}`;
  await expect(page.locator(`tbody a[href="${href}"]`)).toBeVisible();
  await expect(page.locator(".map-marker").first()).toBeAttached();
  await expect(page.locator(`.map-marker[data-href="${href}"]`)).toHaveCount(0);
});

test("clicking a marker navigates to its entry's detail page, like clicking the table row", async ({
  page,
}) => {
  await expect(page.locator(".map-marker")).toHaveCount(markerCount());

  const href = await pointableMarkerHref(page);
  await page.locator(`.map-marker[data-href="${href}"]`).click();
  await expect(page).toHaveURL(href);
});

test("a modified click on a row falls through to the browser instead of navigating in place — the browser owns new-tab behavior", async ({
  page,
}) => {
  // Click a non-link cell (No., the first td): the row handler alone sees it.
  await page
    .locator(`tbody tr[data-row-href="${firstProjectHref}"] td:first-child`)
    .click({ modifiers: ["ControlOrMeta"] });
  // Give a wrongly-triggered client navigation time to happen, then assert it didn't.
  await page.waitForTimeout(300);
  await expect(page).toHaveURL("/");
});

test("maplibre's web worker boots — its ESM build needs an explicit worker URL, and the DOM markers still render when the map itself is broken, so only the worker shows it", async ({
  page,
}) => {
  // No reload: a worker event caught across one can be the old page's worker,
  // which the reload then kills mid-evaluate.
  await expect.poll(() => page.workers().length).toBeGreaterThan(0);
  expect(await page.workers()[0]!.evaluate(() => typeof self.postMessage)).toBe("function");
});
