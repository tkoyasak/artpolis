import { beforeEach, expect, test, vi } from "vite-plus/test";

import { catalogEntry, collections, resetCollections, visit } from "../../tests/astro-content.ts";
import { getVisitRows, getVisitsByEntry } from "./visits.ts";

vi.mock("astro:content", () => import("../../tests/astro-content.ts"));

beforeEach(resetCollections);

test("a timeline row derives date and href from its id, and name, outline category, and marker key from the visited entry", async () => {
  const hall = catalogEntry("kap92", "old-hall");
  collections.kap92 = [hall];
  collections.visits = [visit("2026-01-10-0900", hall)];
  const [row] = await getVisitRows();
  expect(row).toEqual({
    id: "2026-01-10-0900",
    date: "2026-01-10",
    href: "/visits/2026-01-10-0900",
    name: "old-hall",
    category: "kap92",
    entryHref: "/kap92/old-hall",
  });
});

test("a visit record referencing a missing entry (typo'd or deleted id) fails the build instead of being dropped", async () => {
  collections.visits = [visit("2026-01-10-0900", { collection: "projects", id: "no-such-entry" })];
  await expect(getVisitRows()).rejects.toThrow("references missing entry");
});

test("visits are keyed by entry href, so the same id in projects and kap92 cannot collide", async () => {
  collections.visits = [
    visit("2026-01-10-0900", { collection: "projects", id: "foo" }),
    visit("2026-02-20-1400", { collection: "kap92", id: "foo" }),
  ];
  const byEntry = await getVisitsByEntry();
  expect(byEntry.get("/projects/foo")).toEqual(["2026-01-10-0900"]);
  expect(byEntry.get("/kap92/foo")).toEqual(["2026-02-20-1400"]);
});

test("an entry's visit ids come newest first, whatever order the records load in", async () => {
  const foo = { collection: "projects", id: "foo" } as const;
  collections.visits = [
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
