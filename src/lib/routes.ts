export type CatalogCollection = "projects" | "kap92";
export type Category = "project" | "kap92";

export const categoryOf = (collection: CatalogCollection): Category =>
  collection === "projects" ? "project" : "kap92";

export const entryHref = (entry: { collection: CatalogCollection; id: string }): string =>
  `/${entry.collection}/${entry.id}`;

export const visitHref = (id: string): string => `/visits/${id}`;

export const visitDate = (id: string): string => id.slice(0, 10);

export const normalizePath = (path: string): string => path.replace(/\/$/, "") || "/";

if (import.meta.vitest) {
  const { expect, test } = import.meta.vitest;

  test("normalizePath strips a trailing slash, so live paths compare equal to built hrefs", () => {
    expect(normalizePath("/projects/foo/")).toBe("/projects/foo");
    expect(normalizePath("/projects/foo")).toBe("/projects/foo");
  });

  test("normalizePath keeps the root path: its slash is the path, not a suffix", () => {
    expect(normalizePath("/")).toBe("/");
  });

  test("an entry href embeds the collection, so the same id in projects and kap92 yields distinct keys", () => {
    expect(entryHref({ collection: "projects", id: "foo" })).toBe("/projects/foo");
    expect(entryHref({ collection: "kap92", id: "foo" })).toBe("/kap92/foo");
  });

  test("a visit id's first 10 characters are its visit date", () => {
    expect(visitDate("2026-01-10-0900")).toBe("2026-01-10");
  });
}
