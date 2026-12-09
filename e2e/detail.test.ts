import { expect, test } from "@playwright/test";

import { contentIds, firstOf, hydrated, routeMapStyle, visitedEntryHref } from "./helpers.ts";

const firstProjectHref = `/projects/${firstOf(contentIds("projects"))}`;
const visitId = firstOf(contentIds("status"));
const visitHref = `/status/${visitId}`;

test.beforeEach(async ({ page }) => {
  await routeMapStyle(page);
});

test("a detail page renders no table — the Close button, a title, and plain text instead", async ({
  page,
}) => {
  for (const path of [firstProjectHref, visitHref]) {
    await page.goto(path);
    await expect(page.locator("table"), path).toHaveCount(0);
    await expect(page.locator("main h1"), path).toHaveCount(1);
    await expect(page.locator("[data-close]"), path).toHaveAccessibleName("Close");
  }
});

test("Close on an entry page goes home, and on a visit page goes to the status list", async ({
  page,
}) => {
  await page.goto("/");
  await hydrated(page);
  await page.locator(`tbody tr[data-row-href="${firstProjectHref}"]`).click();
  await expect(page).toHaveURL(firstProjectHref);
  await page.locator("[data-close]").click();
  await expect(page).toHaveURL("/");

  await page.goto("/status");
  await hydrated(page);
  await page.locator(`tbody tr[data-row-href="${visitHref}"]`).click();
  await expect(page).toHaveURL(visitHref);
  await page.locator("[data-close]").click();
  await expect(page).toHaveURL("/status");
});

test("opening a detail page morphs nothing: neither the clicked row nor the Close button carries a view-transition name", async ({
  page,
}) => {
  await page.goto("/");
  await hydrated(page);
  await page.evaluate(() => {
    const w = window as typeof window & { names?: string[] };
    document.addEventListener("astro:before-swap", (event) => {
      w.names = [document, event.newDocument].flatMap((doc) =>
        [...doc.querySelectorAll<HTMLElement>("tbody tr, [data-close]")]
          .map((el) => el.style.viewTransitionName)
          .filter(Boolean),
      );
    });
  });
  await page.locator(`tbody tr[data-row-href="${firstProjectHref}"]`).click();
  await expect(page).toHaveURL(firstProjectHref);
  await expect(page.locator("[data-close]")).toHaveCSS("view-transition-name", "none");
  expect(await page.evaluate(() => (window as typeof window & { names?: string[] }).names)).toEqual(
    [],
  );
});

test("an entry page lists its visits as links to their records; a visit page links to its entry", async ({
  page,
}) => {
  const entryHref = visitedEntryHref(visitId);
  await page.goto(entryHref);
  await expect(page.getByRole("heading", { name: "Status", exact: true })).toBeVisible();
  await expect(page.locator(`main a[href="${visitHref}"]`)).toBeVisible();

  await page.goto(visitHref);
  await expect(page.locator(`main a[href="${entryHref}"]`)).toBeVisible();
});

test("an entry page with no visits has no Status section", async ({ page }) => {
  const visited = new Set(contentIds("status").map((id) => visitedEntryHref(id)));
  const unvisited = contentIds("projects")
    .map((id) => `/projects/${id}`)
    .find((href) => !visited.has(href));
  await page.goto(unvisited!);
  await expect(page.getByRole("heading", { name: "Status", exact: true })).toHaveCount(0);
});
