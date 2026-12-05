import { readFileSync } from "node:fs";

import { expect, test } from "vite-plus/test";

import { MARKER_COLORS } from "../src/components/map/contract.ts";

const css = readFileSync(new URL("../src/styles/global.css", import.meta.url), "utf8");
const mapCss = readFileSync(new URL("../src/components/map/map.css", import.meta.url), "utf8");

test("global.css theme colors match the marker colors the map script hardcodes — neither build nor TS checks this", () => {
  expect(css).toContain(`--color-project: ${MARKER_COLORS.project}`);
  expect(css).toContain(`--color-kap92: ${MARKER_COLORS.kap92}`);
});

test("--font-sans leads with a Japanese family — CJK text left to fallback pays a font search per text run, which dominated sort layout (docs/findings/0012)", () => {
  const stack = css.match(/--font-sans:([^;]+);/)?.[1];
  expect(stack).toBeDefined();
  const families = stack!.split(",").map((family) => family.trim().replaceAll('"', ""));
  expect(families[0]).toMatch(/Hiragino|Noto Sans (JP|CJK)|Yu Gothic|Meiryo/);
});

test("the .marker-outlined class the map script toggles exists in map.css", () => {
  expect(mapCss).toContain(".marker-outlined");
});
