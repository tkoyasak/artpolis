import { defineConfig } from "vite-plus";

// Config for `vp check` / `vp staged` only: Astro builds with its own Vite
// config (astro.config.ts), and Vitest reads vitest.config.ts.
export default defineConfig({
  fmt: {
    sortImports: {},
    sortTailwindcss: {},
    astro: {},
  },
  lint: {},
  staged: {
    "*": "vp check --fix",
    ".github/workflows/*.{yml,yaml}": "zizmor --offline",
  },
});
