import { beforeEach, expect, test, vi } from "vite-plus/test";

import { catalogEntry, collections, resetCollections, visit } from "../../tests/astro-content.ts";
import { getStatusRows } from "./status.ts";

vi.mock("astro:content", () => import("../../tests/astro-content.ts"));

beforeEach(resetCollections);

test("a timeline row derives date and href from its id, and name, outline category, and marker key from the visited entry", async () => {
  const hall = catalogEntry("kap92", "old-hall");
  collections.kap92 = [hall];
  collections.status = [visit("2026-01-10-0900", hall)];
  const [row] = await getStatusRows();
  expect(row).toEqual({
    id: "2026-01-10-0900",
    date: "2026-01-10",
    href: "/status/2026-01-10-0900",
    name: "old-hall",
    category: "kap92",
    entryHref: "/kap92/old-hall",
  });
});

test("a status record referencing a missing entry (typo'd or deleted id) fails the build instead of being dropped", async () => {
  collections.status = [visit("2026-01-10-0900", { collection: "projects", id: "no-such-entry" })];
  await expect(getStatusRows()).rejects.toThrow("references missing entry");
});
