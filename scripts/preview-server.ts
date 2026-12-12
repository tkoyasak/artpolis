import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

// Serve dist/ on a port of its own for the measurement scripts: on 4321 a
// running dev server would be measured instead (same trap as playwright.config.ts).
// BASE skips the server and measures that URL.

const PORT = 4341;

export async function startPreview(): Promise<{ base: string; stop: () => void }> {
  const given = process.env["BASE"];
  const server = given
    ? null
    : spawn("pnpm", ["run", "preview", "--port", String(PORT), "--ignore-lock"], {
        stdio: "ignore",
      });
  const base = given ?? `http://localhost:${PORT}`;
  const stop = () => server?.kill();
  process.on("exit", stop);
  for (let i = 0; ; i++) {
    const html = await fetch(`${base}/`).then(
      (res) => res.text(),
      () => null,
    );
    if (html !== null) {
      if (html.includes("/@vite/client")) {
        stop();
        throw new Error(`${base} is a dev server; measure a production build (pnpm run build)`);
      }
      return { base, stop };
    }
    if (i === 100) {
      stop();
      throw new Error(`nothing answered at ${base}; run pnpm run build first`);
    }
    await sleep(100);
  }
}
