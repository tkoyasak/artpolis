import { beforeEach, expect, test, vi } from "vite-plus/test";

import {
  catalogEntry,
  collections,
  resetCollections,
  unbuiltEntry,
  visit,
} from "../../tests/astro-content.ts";
import { getMapMarkers } from "./map-markers.ts";

vi.mock("astro:content", () => import("../../tests/astro-content.ts"));

beforeEach(resetCollections);

test("kap92 markers come before projects: array order is stacking order, so projects paint on top", async () => {
  collections.projects = [catalogEntry("projects", "a"), catalogEntry("projects", "b")];
  collections.kap92 = [catalogEntry("kap92", "c"), catalogEntry("kap92", "d")];
  expect((await getMapMarkers()).map((m) => m.href)).toEqual([
    "/kap92/c",
    "/kap92/d",
    "/projects/a",
    "/projects/b",
  ]);
});

test("visited is keyed by href, so visiting a project never marks the same-id kap92 building", async () => {
  collections.projects = [catalogEntry("projects", "foo")];
  collections.kap92 = [catalogEntry("kap92", "foo")];
  collections.visits = [visit("2026-01-10-0900", { collection: "projects", id: "foo" })];
  const visited = new Map((await getMapMarkers()).map((m) => [m.href, m.visited]));
  expect(visited.get("/projects/foo")).toBe(true);
  expect(visited.get("/kap92/foo")).toBe(false);
});

test("an unbuilt entry gets no marker: it has no place to put one", async () => {
  collections.projects = [catalogEntry("projects", "built"), unbuiltEntry("projects", "plan")];
  expect((await getMapMarkers()).map((m) => m.href)).toEqual(["/projects/built"]);
});
