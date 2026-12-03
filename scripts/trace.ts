#!/usr/bin/env -S bun run

/// <reference types="bun-types" />

// Trace the home page's main thread during repeated sorts or hovers and print
// the top trace events by inclusive time (Layout, text shaping, script, …).
// FONT overrides body's font-family to compare stacks. Reproduces
// docs/findings/0012.
//
//   bun run build
//   bun run trace                           # ACTION=sort|hover THROTTLE=4
//   FONT='"Hiragino Sans",sans-serif' bun run trace

import { chromium } from "@playwright/test";

import { startPreview } from "./preview-server.ts";

const { base: BASE, stop } = await startPreview();
const ACTION = process.env["ACTION"] ?? "sort";
const THROTTLE = Number(process.env["THROTTLE"] ?? 4);
const FONT = process.env["FONT"];
const REPEAT = 8;

type TraceEvent = {
  name: string;
  ph: string;
  dur?: number;
  pid: number;
  tid: number;
  args?: { name?: string };
};

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await context.route(/cartocdn|basemaps/, (route) => route.abort());
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: THROTTLE });
await page.goto(`${BASE}/`, { waitUntil: "load" });
await page.waitForFunction(() => document.querySelectorAll("astro-island[ssr]").length === 0);
if (FONT) await page.addStyleTag({ content: `body{font-family:${FONT}}` });
await page.waitForTimeout(1000);

const events: TraceEvent[] = [];
cdp.on("Tracing.dataCollected", (e) => events.push(...(e.value as unknown as TraceEvent[])));
const complete = new Promise((resolve) => cdp.once("Tracing.tracingComplete", resolve));
await cdp.send("Tracing.start", {
  traceConfig: {
    includedCategories: [
      "devtools.timeline",
      "disabled-by-default-devtools.timeline",
      "v8.execute",
      "blink",
    ],
  },
});
await page.evaluate(
  async ({ action, repeat }) => {
    const buttons = [
      ...document.querySelectorAll<HTMLButtonElement>("[data-table-panel] thead button"),
    ];
    const rows = [...document.querySelectorAll<HTMLElement>("[data-table-panel] tbody tr")];
    for (let i = 0; i < repeat; i++) {
      if (action === "sort") buttons[i % buttons.length]!.click();
      else rows[(i * 7) % rows.length]!.dispatchEvent(new MouseEvent("mouseenter"));
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 50)));
    }
  },
  { action: ACTION, repeat: REPEAT },
);
await cdp.send("Tracing.end");
await complete;

const main = events.find((e) => e.name === "thread_name" && e.args?.name === "CrRendererMain");
if (!main) throw new Error("no renderer main thread in the trace");
const totals = new Map<string, number>();
for (const e of events)
  if (e.ph === "X" && e.dur && e.pid === main.pid && e.tid === main.tid)
    totals.set(e.name, (totals.get(e.name) ?? 0) + e.dur / 1000);

console.log(
  `${ACTION} ×${REPEAT} @${THROTTLE}x${FONT ? `, font-family: ${FONT}` : ""} — main-thread inclusive ms:`,
);
for (const [name, ms] of [...totals].sort((a, b) => b[1] - a[1]).slice(0, 25))
  console.log(`  ${name.padEnd(48)} ${ms.toFixed(1)}`);
await browser.close();
stop();
