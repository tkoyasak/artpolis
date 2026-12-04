import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "artpolis",
    compatibilityDate: "2026-07-22",
    assets: {
      notFoundHandling: "404-page",
      htmlHandling: "drop-trailing-slash",
    },
    domains: ["artpolis.tkoyasak.dev"],
  },
});
