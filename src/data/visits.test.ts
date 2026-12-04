import { beforeEach, expect, test, vi } from "vite-plus/test";

import { collections, resetCollections, visit } from "../../tests/astro-content.ts";
import { getVisitsByEntry } from "./visits.ts";

vi.mock("astro:content", () => import("../../tests/astro-content.ts"));

beforeEach(resetCollections);

test("visits are keyed by entry href, so the same id in projects and kap92 cannot collide", async () => {
  collections.status = [
    visit("2026-01-10-0900", { collection: "projects", id: "foo" }),
    visit("2026-02-20-1400", { collection: "kap92", id: "foo" }),
  ];
  const byEntry = await getVisitsByEntry();
  expect(byEntry.get("/projects/foo")).toEqual(["2026-01-10-0900"]);
  expect(byEntry.get("/kap92/foo")).toEqual(["2026-02-20-1400"]);
});

test("an entry's visit ids come newest first, whatever order the records load in", async () => {
  const foo = { collection: "projects", id: "foo" } as const;
  collections.status = [
    visit("2026-01-10-0900", foo),
    visit("2026-03-05-1100", foo),
    visit("2026-02-20-1400", foo),
  ];
  const byEntry = await getVisitsByEntry();
  expect(byEntry.get("/projects/foo")).toEqual([
    "2026-03-05-1100",
    "2026-02-20-1400",
    "2026-01-10-0900",
  ]);
});
