import { getViteConfig } from "astro/config";
import { defineConfig } from "vite-plus";
import { configDefaults } from "vite-plus/test/config";

export default getViteConfig(
  defineConfig({
    fmt: {
      sortImports: {},
      sortTailwindcss: {},
      astro: {},
    },
    lint: {},
    staged: {
      "*": [
        "vp check --fix",
        () => "betterleaks git --pre-commit --redact --staged --verbose --no-banner",
      ],
      ".github/workflows/*.{yml,yaml}": "zizmor --offline",
    },
    test: {
      pool: "threads",
      // In-source tests (import.meta.vitest) live inside the modules they pin.
      // scripts/ entry points guard their main with import.meta.main, so
      // importing them here runs no IO.
      includeSource: ["src/**/*.ts", "scripts/**/*.ts"],
      // e2e/ holds Playwright tests, run by Playwright (`pnpm run e2e`).
      // .claude/worktrees holds agents' repo copies, whose e2e/ the root
      // exclude above doesn't cover.
      exclude: [...configDefaults.exclude, "e2e/**", "**/.claude/**"],
    },
  }),
);
