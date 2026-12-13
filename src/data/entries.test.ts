import { beforeEach, expect, test, vi } from "vite-plus/test";

import {
  catalogEntry,
  collections,
  resetCollections,
  unbuiltEntry,
  visit,
} from "../../tests/astro-content.ts";
import { entryStaticPaths, getEntryRows } from "./entries.ts";

vi.mock("astro:content", () => import("../../tests/astro-content.ts"));

beforeEach(resetCollections);

test("getEntryRows merges both collections into one row list — order is the island's job, presence is this module's", async () => {
  collections.projects = [catalogEntry("projects", "p1", { number: 3 })];
  collections.kap92 = [catalogEntry("kap92", "k1", { number: 2 })];
  const rows = await getEntryRows();
  expect(rows.map((r) => r.href).sort()).toEqual(["/kap92/k1", "/projects/p1"]);
});

test("a missing completedYear becomes null, so the row shape has no optional holes", async () => {
  collections.projects = [catalogEntry("projects", "p1")];
  const [row] = await getEntryRows();
  expect(row?.completedYear).toBeNull();
});

test("entryStaticPaths keys each page by entry id and hands it its visits — an empty list, not absence, when unvisited", async () => {
  const seen = catalogEntry("projects", "seen");
  collections.projects = [seen, catalogEntry("projects", "unseen")];
  collections.visits = [visit("2026-01-10-0900", seen)];
  const paths = await entryStaticPaths("projects");
  const byId = new Map(paths.map((p) => [p.params.id, p.props.visitIds]));
  expect(byId.get("seen")).toEqual(["2026-01-10-0900"]);
  expect(byId.get("unseen")).toEqual([]);
});

test("a row's number is read from the entry's file name", async () => {
  collections.projects = [catalogEntry("projects", "p1", { number: 42 })];
  const [row] = await getEntryRows();
  expect(row?.number).toBe(42);
});

test("an unbuilt entry still gets a row, with no architects and no year", async () => {
  collections.projects = [unbuiltEntry("projects", "plan", 18)];
  const [row] = await getEntryRows();
  expect(row).toMatchObject({
    href: "/projects/plan",
    number: 18,
    architects: [],
    completedYear: null,
  });
});

test("an unbuilt entry still gets a page", async () => {
  collections.projects = [unbuiltEntry("projects", "plan")];
  const paths = await entryStaticPaths("projects");
  expect(paths.map((p) => p.params.id)).toEqual(["plan"]);
});
