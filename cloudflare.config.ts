import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "artpolis",
    compatibilityDate: "2026-07-22",
    assets: {
      notFoundHandling: "404-page",
    },
    domains: ["artpolis.tkoyasak.dev"],
  },
});
