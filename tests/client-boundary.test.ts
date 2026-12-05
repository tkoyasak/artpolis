import { globSync, readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";

import { expect, test } from "vite-plus/test";

const root = new URL("..", import.meta.url).pathname;

// Every import/export-from statement, with whether it is wholly type-only.
const imports = (source: string) =>
  [...source.matchAll(/^(?:import|export)\s+(type\s+)?[^;]*?from\s+["']([^"']+)["']/gms)].map(
    (m) => ({ typeOnly: m[1] !== undefined, specifier: m[2]! }),
  );

test("lib/ and the components' TS modules never import astro:content or data/ at runtime — they reach the client bundle, and data/ reads astro:content, which only exists at build time; types are erased, so `import type` from data/ is fine", () => {
  const files = globSync(["src/lib/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"], {
    cwd: root,
  });
  expect(files.length).toBeGreaterThan(0);

  const violations = files.flatMap((file) =>
    imports(readFileSync(join(root, file), "utf8"))
      .filter(({ typeOnly, specifier }) => {
        if (typeOnly) return false;
        if (specifier === "astro:content") return true;
        if (!specifier.startsWith(".")) return false;
        return normalize(join(dirname(file), specifier)).startsWith("src/data/");
      })
      .map(({ specifier }) => `${file} → ${specifier}`),
  );
  expect(violations).toEqual([]);
});
