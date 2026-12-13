import { expect, test } from "@playwright/test";

import {
  contentIds,
  firstOf,
  hydrated,
  routeMapStyle,
  unbuiltIds,
  visitedEntryHref,
} from "./helpers.ts";

const firstProjectHref = `/projects/${firstOf(contentIds("projects"))}`;
const firstKap92Href = `/kap92/${firstOf(contentIds("kap92"))}`;
const visitId = firstOf(contentIds("status"));
const visitHref = `/status/${visitId}`;

test.beforeEach(async ({ page }) => {
  await routeMapStyle(page);
});

test("a detail page renders no table, just a title and plain text, and its own section's nav link reads Close", async ({
  page,
}) => {
  for (const [path, labels] of [
    [firstProjectHref, ["Kumamoto Artpolis", "Close", "Status", "About"]],
    [visitHref, ["Kumamoto Artpolis", "Entries", "Close", "About"]],
  ] as const) {
    await page.goto(path);
    await expect(page.locator("table"), path).toHaveCount(0);
    await expect(page.locator("main h1"), path).toHaveCount(1);
    expect(
      await page
        .locator("[data-nav-bar] a")
        .evaluateAll((links) => links.map((a) => (a as HTMLElement).innerText.trim())),
      path,
    ).toEqual(labels);
    await expect(page.locator("[data-close]"), path).toHaveCSS("outline-style", "none");
  }
});

test("the nav pins the site name left and About right on every page, with the links between them evenly spaced whichever one reads Close", async ({
  page,
}) => {
  const layout = () =>
    page.locator("[data-nav-bar] a").evaluateAll((links) => {
      // The link's box can be wider than what it shows, so measure the ink.
      const ink = (a: Element) => {
        const rects = [...a.querySelectorAll("*"), a]
          .filter((el) => el.checkVisibility({ visibilityProperty: true }))
          .flatMap((el) => [
            ...[...el.childNodes]
              .filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())
              .map((n) => {
                const range = document.createRange();
                range.selectNodeContents(n);
                return range.getBoundingClientRect();
              }),
            ...(el instanceof SVGSVGElement ? [el.getBoundingClientRect()] : []),
          ]);
        return {
          left: Math.min(...rects.map((r) => r.left)),
          right: Math.max(...rects.map((r) => r.right)),
        };
      };
      const rs = links.map(ink);
      return {
        siteLeft: rs[0]!.left,
        aboutRight: rs.at(-1)!.right,
        gaps: rs.slice(2).map((r, i) => Math.round(r.left - rs[i + 1]!.right)),
      };
    });
  await page.goto("/");
  const home = await layout();
  expect(new Set(home.gaps).size).toBe(1);
  for (const path of [firstProjectHref, "/status", visitHref, "/about"]) {
    await page.goto(path);
    expect(await layout(), path).toEqual(home);
  }
});

test("a table page's own nav link points down at its table, and a detail page's Close points up; no other link carries an arrow", async ({
  page,
}) => {
  for (const [path, arrowed] of [
    ["/", "Entries"],
    ["/status", "Status"],
    [firstProjectHref, "Close"],
    [visitHref, "Close"],
    ["/about", undefined],
  ] as const) {
    await page.goto(path);
    const withArrow = await page
      .locator("[data-nav-bar] a")
      .evaluateAll((links) =>
        links
          .filter((a) =>
            [...a.querySelectorAll("svg")].some((svg) =>
              svg.checkVisibility({ visibilityProperty: true }),
            ),
          )
          .map((a) => (a as HTMLElement).innerText.trim()),
      );
    expect(withArrow, path).toEqual(arrowed ? [arrowed] : []);
  }
});

test("pages that are not detail pages carry no Close", async ({ page }) => {
  for (const path of ["/", "/status", "/about"]) {
    await page.goto(path);
    await expect(page.locator("[data-close]"), path).toHaveCount(0);
  }
});

test("a detail page's title is the entry name, or the visit date, in the entry's category colour", async ({
  page,
}) => {
  const PROJECT = "rgb(255, 80, 49)";
  const KAP92 = "rgb(0, 9, 243)";
  const visitedHref = visitedEntryHref(visitId);
  for (const [path, color] of [
    [firstProjectHref, PROJECT],
    [firstKap92Href, KAP92],
    [visitHref, visitedHref.startsWith("/kap92/") ? KAP92 : PROJECT],
  ] as const) {
    await page.goto(path);
    await expect(page.locator("main h1"), path).toHaveCSS("color", color);
  }
  await page.goto(visitHref);
  await expect(page.locator("main h1")).toHaveText(visitId.slice(0, 10));
});

test("an entry page labels each catalog field, with the table's English headers beside the Japanese values", async ({
  page,
}) => {
  await page.goto(firstProjectHref);
  const labels = await page.locator("main dl dt").allTextContents();
  expect(labels.filter((label) => label !== "Year")).toEqual([
    "No.",
    "Architects",
    "Location",
    "Use",
  ]);
  for (const value of await page.locator("main dl dd").allTextContents())
    expect(value.trim()).not.toBe("");
});

test("an unbuilt entry's page says why it is unbuilt in place of the building's fields, and shows no map", async ({
  page,
}) => {
  await page.goto(`/projects/${firstOf(unbuiltIds("projects"))}`);
  expect(await page.locator("main dl dt").allTextContents()).toEqual(["No.", "Unbuilt"]);
  await expect(page.locator("#map-layer")).toBeHidden();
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

test("opening a detail page morphs nothing: the clicked row carries no view-transition name, and Close's name has no partner on the page it came from", async ({
  page,
}) => {
  await page.goto("/");
  await hydrated(page);
  await page.evaluate(() => {
    const w = window as typeof window & { seen?: object };
    document.addEventListener("astro:before-swap", (event) => {
      const names = (doc: Document, selector: string) =>
        [...doc.querySelectorAll(selector)]
          .map((el) => (el as HTMLElement).style.viewTransitionName)
          .filter(Boolean);
      w.seen = {
        rows: names(document, "tbody tr"),
        closePartners: names(event.newDocument, "[data-close]").filter((name) =>
          names(document, "*").includes(name),
        ),
      };
    });
  });
  await page.locator(`tbody tr[data-row-href="${firstProjectHref}"]`).click();
  await expect(page).toHaveURL(firstProjectHref);
  expect(await page.evaluate(() => (window as typeof window & { seen?: object }).seen)).toEqual({
    rows: [],
    closePartners: [],
  });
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

for (const [path, line] of [
  [firstKap92Href, "main h1"],
  ["/about", "main p >> nth=0"],
] as const) {
  test(`${path} content scrolled up under the nav bar stays faint there, vanishing only past the viewport's top edge`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 200 });
    await page.goto(path);
    const text = page.locator(line);
    const navBottom = (await page.locator("[data-nav-bar]").boundingBox())!.height;

    // Both the category blue and body black keep red low at full ink; the mask
    // blends that toward the light backdrop, so red alone grades ink strength.
    const ink = async (clip: { x: number; y: number; width: number; height: number }) => {
      const png = (await page.screenshot({ clip })).toString("base64");
      return page.evaluate(async (src) => {
        const img = new Image();
        img.src = `data:image/png;base64,${src}`;
        await img.decode();
        const ctx = new OffscreenCanvas(img.width, img.height).getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        const { data } = ctx.getImageData(0, 0, img.width, img.height);
        let solid = 0;
        let faint = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i]! < 100) solid++;
          else if (data[i]! < 235) faint++;
        }
        return { solid, faint };
      }, png);
    };

    const before = (await text.boundingBox())!;
    expect((await ink(before)).solid).toBeGreaterThan(0);

    await page
      .locator("[data-scroll-panel]")
      .evaluate((panel, by) => panel.scrollBy(0, by), before.y - navBottom / 4);
    const under = (await text.boundingBox())!;
    expect(under.y).toBeGreaterThanOrEqual(0);
    expect(under.y + under.height).toBeLessThanOrEqual(navBottom);
    await page.locator("[data-nav-bar]").evaluate((nav) => (nav.style.visibility = "hidden"));
    const { solid, faint } = await ink(under);
    expect(solid).toBe(0);
    expect(faint).toBeGreaterThan(0);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
}

test("detail page links are underlined in light gray, turning the entry's category colour on hover", async ({
  page,
}) => {
  const entryHref = visitedEntryHref(visitId);
  const color = entryHref.startsWith("/kap92/") ? "rgb(0, 9, 243)" : "rgb(255, 80, 49)";
  const GRAY_300 = "oklch(0.872 0.01 258.338)";
  for (const path of [entryHref, visitHref]) {
    await page.goto(path);
    const links = page.locator("main a:not([data-close])");
    expect(await links.count(), path).toBeGreaterThan(0);
    for (const link of await links.all()) {
      await expect(link, path).toHaveCSS("text-decoration-line", "underline");
      await expect(link, path).toHaveCSS("text-decoration-color", GRAY_300);
    }
    await links.first().hover();
    await expect(links.first(), path).toHaveCSS("text-decoration-color", color);
  }
});

test("external links, on detail pages and /about, open in a new tab and carry a trailing icon; internal links carry nothing", async ({
  page,
}) => {
  const after = (selector: string) =>
    page.locator(selector).evaluateAll((links) =>
      links.map((a) => {
        const style = getComputedStyle(a, "::after");
        return { content: style.content, mask: style.maskImage };
      }),
    );
  for (const path of [firstProjectHref, visitedEntryHref(visitId), "/about"]) {
    await page.goto(path);
    const external = page.locator('main a[href^="http"]');
    expect(await external.count(), path).toBeGreaterThan(0);
    for (const link of await external.all()) {
      await expect(link, path).toHaveAttribute("target", "_blank");
      await expect(link, path).toHaveAttribute("rel", "noopener noreferrer");
    }
    for (const { mask } of await after('main a[href^="http"]')) expect(mask).toContain("svg");
  }
  await page.goto(visitedEntryHref(visitId));
  const internal = await after('main a[href^="/"]');
  expect(internal.length).toBeGreaterThan(0);
  for (const { content } of internal) expect(content).toBe("none");
});

test("/about links are underlined in light gray, turning the text colour on hover", async ({
  page,
}) => {
  await page.goto("/about");
  const links = page.locator("main a");
  for (const link of await links.all()) {
    await expect(link).toHaveCSS("text-decoration-line", "underline");
    await expect(link).toHaveCSS("text-decoration-color", "oklch(0.872 0.01 258.338)");
  }
  await links.first().hover();
  const text = await links.first().evaluate((a) => getComputedStyle(a).color);
  await expect(links.first()).toHaveCSS("text-decoration-color", text);
});

test("an entry page's Sources and Status headings sit in the field labels' column, level with their lists in the values' column", async ({
  page,
}) => {
  await page.goto(visitedEntryHref(visitId));
  const box = (locator: ReturnType<typeof page.locator>) =>
    locator.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top };
    });
  const label = await box(page.locator("main dt").first());
  const value = await box(page.locator("main dd").first());
  for (const heading of ["Sources", "Status"]) {
    const h2 = page.locator("main h2", { hasText: heading });
    const list = h2.locator("xpath=following-sibling::*[1]");
    const [h, l] = [await box(h2), await box(list)];
    expect(h.left, heading).toBe(label.left);
    expect(l.left, heading).toBe(value.left);
    expect(l.top, heading).toBe(h.top);
  }
});
