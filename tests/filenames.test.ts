import { globSync } from "node:fs";
import { basename } from "node:path";

import { expect, test } from "vite-plus/test";

const root = new URL("..", import.meta.url).pathname;

const PASCAL = /^[A-Z][A-Za-z0-9]*\.(astro|tsx)$/;
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+)+$/;

test("components are PascalCase and every other file kebab-case, so a listing tells a component from a module — pages are exempt as URLs, and so are route params and the hand-named content entries", () => {
  const files = globSync(["{src,scripts,tests,e2e}/**/*.*"], {
    cwd: root,
    exclude: (path) => path.startsWith("src/content/"),
  }).filter((file) => !basename(file).startsWith("["));
  expect(files.length).toBeGreaterThan(0);

  const misnamed = files.filter((file) => {
    const name = basename(file);
    const component = /\.(astro|tsx)$/.test(name) && !file.startsWith("src/pages/");
    return !(component ? PASCAL : KEBAB).test(name);
  });
  expect(misnamed).toEqual([]);
});
