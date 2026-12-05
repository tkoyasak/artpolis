#!/usr/bin/env -S bun run

/// <reference types="bun-types" />

// Measure the home page against a running production build: load, sort,
// hover, and a home → detail → home round-trip, at 1× and 4× CPU, with CPU
// self-time attributed by chunk group. Reproduces docs/findings/0013.
//
//   bun run build
//   bun run bench                           # RUNS=8; BASE=<url> to skip the built-in preview

import { type CDPSession, type Page, chromium } from "@playwright/test";

import { startPreview } from "./preview-server.ts";

const { base: BASE, stop } = await startPreview();
const RUNS = Number(process.env["RUNS"] ?? 8);
const THROTTLES = [1, 4];
const SORTS = 12;
const HOVERS = 100;

type Profile = {
  nodes: { id: number; callFrame: { functionName: string; url: string } }[];
  samples: number[];
  timeDeltas: number[];
};
type Phases = { fetched: number; swapped: number; hydrated: number; done: number };

const quantile = (xs: number[], p: number): number => {
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? NaN;
};
const fmt = (xs: number[]): string =>
  `med ${quantile(xs, 0.5).toFixed(1)} / p95 ${quantile(xs, 0.95).toFixed(1)} ms`;

// Astro's router is the ClientRouter script plus the `client.*.js` chunk it
// imports; Preact's island client is the other `client.*.js`.
async function routerChunks(): Promise<string[]> {
  const html = await (await fetch(`${BASE}/`)).text();
  const script = html.match(/src="(\/_astro\/ClientRouter[^"]+\.js)"/)?.[1];
  if (!script) throw new Error("no ClientRouter script on the home page");
  const code = await (await fetch(BASE + script)).text();
  return [script, ...[...code.matchAll(/from"\.\/([^"]+)"/g)].map((m) => `/_astro/${m[1]}`)];
}

function grouper(router: string[]): (url: string) => string {
  return (url) => {
    const path = url ? new URL(url).pathname : "";
    if (router.includes(path)) return "astro-router";
    if (/\/(preact|hooks|signals\.module|client)\.[\w-]+\.js$/.test(path)) return "preact";
    if (
      /\/(SortableTable|EntryListTable|StatusListTable|DetailTable|TableView|row-morph)\.[\w-]+\.js$/.test(
        path,
      )
    )
      return "table";
    if (path.includes("maplibre")) return "maplibre";
    if (path.includes("EntriesMap")) return "map-script";
    return "other-js";
  };
}

function attribute(profile: Profile, group: (url: string) => string): Map<string, number> {
  const byId = new Map(profile.nodes.map((node) => [node.id, node.callFrame]));
  const out = new Map<string, number>();
  profile.samples.forEach((id, i) => {
    const frame = byId.get(id);
    if (!frame) return;
    const name = frame.url
      ? group(frame.url)
      : ({ "(idle)": "idle", "(program)": "browser", "(garbage collector)": "gc" }[
          frame.functionName
        ] ?? "native");
    out.set(name, (out.get(name) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000);
  });
  return out;
}

async function profiled<T>(
  cdp: CDPSession,
  cpu: Map<string, number[]>,
  group: (url: string) => string,
  run: () => Promise<T>,
): Promise<T> {
  await cdp.send("Profiler.start");
  const result = await run();
  const { profile } = await cdp.send("Profiler.stop");
  for (const [name, ms] of attribute(profile as Profile, group))
    cpu.set(name, [...(cpu.get(name) ?? []), ms]);
  return result;
}

const printCpu = (label: string, cpu: Map<string, number[]>): void =>
  console.log(
    `  CPU ${label}: ` +
      [...cpu]
        .filter(([name]) => name !== "idle")
        .map(([name, xs]) => [name, quantile(xs, 0.5)] as const)
        .sort((a, b) => b[1] - a[1])
        .map(([name, ms]) => `${name}=${ms.toFixed(0)}`)
        .join(", "),
  );

const browser = await chromium.launch({ channel: "chrome" });

async function open(
  throttle: number,
): Promise<{ page: Page; cdp: CDPSession; close: () => Promise<void> }> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  // Keep map style/tile traffic out of the measurement.
  await context.route(/cartocdn|basemaps/, (route) => route.abort());
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
  await cdp.send("Profiler.enable");
  await cdp.send("Profiler.setSamplingInterval", { interval: 50 });
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    const events: Record<string, number> = {};
    w["__events"] = events;
    w["__hydrated"] = 0;
    new MutationObserver((mutations) => {
      for (const m of mutations)
        if (!(m.target as Element).hasAttribute("ssr")) w["__hydrated"] = performance.now();
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["ssr"] });
    for (const name of ["astro:after-preparation", "astro:after-swap", "astro:page-load"])
      document.addEventListener(
        name,
        () => ((w["__events"] as Record<string, number>)[name] = performance.now()),
      );
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = ((arg?: ViewTransitionUpdateCallback) => {
      const transition = start(arg);
      void transition.finished.finally(
        () => ((w["__events"] as Record<string, number>)["done"] = performance.now()),
      );
      return transition;
    }) as typeof document.startViewTransition;
    w["__lcp"] = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) w["__lcp"] = entry.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  return { page, cdp, close: () => context.close() };
}

const hydratedAll = (page: Page) =>
  page.waitForFunction(() => document.querySelectorAll("astro-island[ssr]").length === 0);

// Click in-page and time the swap phases from the click.
async function navigate(page: Page, selector: string): Promise<Phases> {
  await page.evaluate((sel) => {
    const w = window as unknown as Record<string, unknown>;
    w["__events"] = {};
    w["__t0"] = performance.now();
    document.querySelector<HTMLElement>(sel)!.click();
  }, selector);
  await page.waitForFunction(() => {
    const w = window as unknown as Record<string, unknown>;
    const events = w["__events"] as Record<string, number>;
    const swapped = events["astro:after-swap"];
    return (
      events["astro:page-load"] !== undefined &&
      events["done"] !== undefined &&
      swapped !== undefined &&
      (w["__hydrated"] as number) > swapped &&
      document.querySelectorAll("astro-island[ssr]").length === 0
    );
  });
  return page.evaluate(() => {
    const w = window as unknown as Record<string, unknown>;
    const events = w["__events"] as Record<string, number>;
    const t0 = w["__t0"] as number;
    return {
      fetched: events["astro:after-preparation"]! - t0,
      swapped: events["astro:after-swap"]! - t0,
      hydrated: (w["__hydrated"] as number) - t0,
      done: events["done"]! - t0,
    };
  });
}

const group = grouper(await routerChunks());

for (const throttle of THROTTLES) {
  const load = { fcp: [] as number[], lcp: [] as number[], hydrated: [] as number[] };
  const sort: number[] = [];
  const hover: number[] = [];
  const forward: Phases[] = [];
  const back: Phases[] = [];
  const cpu = { load: new Map(), sort: new Map(), forward: new Map(), back: new Map() } as Record<
    string,
    Map<string, number[]>
  >;

  for (let run = 0; run < RUNS; run++) {
    const home = await open(throttle);
    await profiled(home.cdp, cpu["load"]!, group, async () => {
      await home.page.goto(`${BASE}/`, { waitUntil: "load" });
      await hydratedAll(home.page);
      await home.page.waitForTimeout(500);
    });
    const m = await home.page.evaluate(() => {
      const w = window as unknown as Record<string, number>;
      return {
        fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? NaN,
        lcp: w["__lcp"] ?? NaN,
        hydrated: w["__hydrated"] ?? NaN,
      };
    });
    load.fcp.push(m.fcp);
    load.lcp.push(m.lcp);
    load.hydrated.push(m.hydrated);

    // Click → the render has flushed (a macrotask later), not the next frame.
    const sorts = await profiled(home.cdp, cpu["sort"]!, group, () =>
      home.page.evaluate(async (n) => {
        const buttons = [
          ...document.querySelectorAll<HTMLButtonElement>("[data-table-panel] thead button"),
        ];
        const out: number[] = [];
        for (let i = 0; i < n; i++) {
          const t0 = performance.now();
          buttons[i % buttons.length]!.click();
          await new Promise((r) => setTimeout(r, 0));
          out.push(performance.now() - t0);
          await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
        }
        return out;
      }, SORTS),
    );
    sort.push(...sorts.slice(2));

    const hovers = await home.page.evaluate(async (n) => {
      const rows = [...document.querySelectorAll<HTMLElement>("[data-table-panel] tbody tr")];
      const out: number[] = [];
      for (let i = 0; i < n; i++) {
        const row = rows[(i * 7) % rows.length]!;
        const t0 = performance.now();
        row.dispatchEvent(new MouseEvent("mouseenter"));
        await new Promise((r) => setTimeout(r, 0));
        out.push(performance.now() - t0);
        row.dispatchEvent(new MouseEvent("mouseleave"));
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
      }
      return out;
    }, HOVERS);
    hover.push(...hovers.slice(10));
    await home.close();

    // A fresh page, so the round-trip starts from the initial sort.
    const nav = await open(throttle);
    await nav.page.goto(`${BASE}/`, { waitUntil: "load" });
    await hydratedAll(nav.page);
    await nav.page.waitForTimeout(800);
    const href = await nav.page.evaluate(
      (n) => {
        const rows = document.querySelectorAll<HTMLElement>("[data-table-panel] tbody tr");
        return rows[n % rows.length]!.dataset["rowHref"]!;
      },
      3 + run * 11,
    );
    forward.push(
      await profiled(nav.cdp, cpu["forward"]!, group, () =>
        navigate(nav.page, `[data-table-panel] tr[data-row-href="${href}"]`),
      ),
    );
    await nav.page.waitForTimeout(500);
    // The detail page's subject row navigates back home.
    back.push(
      await profiled(nav.cdp, cpu["back"]!, group, () =>
        navigate(nav.page, `tr[data-row-href="${href}"]`),
      ),
    );
    if (new URL(nav.page.url()).pathname !== "/")
      throw new Error("the subject row did not return home");
    await nav.close();
  }

  const phases = (xs: Phases[]) =>
    (["fetched", "swapped", "hydrated", "done"] as const)
      .map((k) => `${k} ${fmt(xs.map((x) => x[k]))}`)
      .join(", ");
  console.log(`\n===== CPU ${throttle}x, ${RUNS} runs, ${BASE} =====`);
  console.log(
    `[load] FCP ${fmt(load.fcp)}, LCP ${fmt(load.lcp)}, islands hydrated ${fmt(load.hydrated)}`,
  );
  printCpu("load", cpu["load"]!);
  console.log(`[sort] click → render flushed: ${fmt(sort)}`);
  printCpu(`${SORTS} sorts`, cpu["sort"]!);
  console.log(`[hover] mouseenter → render flushed: ${fmt(hover)}`);
  console.log(`[home → detail] ${phases(forward)}`);
  printCpu("home → detail", cpu["forward"]!);
  console.log(`[detail → home] ${phases(back)}`);
  printCpu("detail → home", cpu["back"]!);
}

await browser.close();
stop();
