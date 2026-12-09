import { devices, expect, test } from "@playwright/test";

import { contentIds, firstOf, hydrated, routeMapStyle } from "./helpers.ts";

const PAGES = [
  "/",
  "/status",
  "/about",
  `/projects/${firstOf(contentIds("projects"))}`,
  `/status/${firstOf(contentIds("status"))}`,
  "/404",
];

const { defaultBrowserType: _, ...pixel7 } = devices["Pixel 7"];

const VIEWPORTS = {
  desktop: { viewport: { width: 1280, height: 800 } },
  "below sm": pixel7,
};

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test.describe(name, () => {
    test.use(viewport);

    test.beforeEach(async ({ page }) => {
      await routeMapStyle(page);
    });

    test(`${name}, every page's first line of text below the nav bar starts at the same top, so switching pages doesn't jump`, async ({
      page,
    }) => {
      const tops: Record<string, number> = {};
      for (const path of PAGES) {
        await page.goto(path);
        if (path === "/" || path === "/status") await hydrated(page);
        tops[path] = await page.evaluate(() => {
          const nav = document.querySelector("[data-nav-bar]")!;
          const range = document.createRange();
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
            acceptNode: (node) => {
              if (nav.contains(node) || !node.textContent!.trim()) return NodeFilter.FILTER_REJECT;
              if (node.parentElement!.closest("#map-layer, script, style")) {
                return NodeFilter.FILTER_REJECT;
              }
              range.selectNodeContents(node);
              return range.getClientRects().length > 0
                ? NodeFilter.FILTER_ACCEPT
                : NodeFilter.FILTER_REJECT;
            },
          });
          range.selectNodeContents(walker.nextNode()!);
          return range.getClientRects()[0]!.top;
        });
      }
      const about = tops["/about"]!;
      for (const [path, top] of Object.entries(tops)) {
        expect(Math.abs(top - about), `${path} vs /about: ${JSON.stringify(tops)}`).toBeLessThan(1);
      }
    });
  });
}
