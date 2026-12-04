// The row View Transition name shared between list pages and detail pages
// (header names live in table.ts's specs). No astro:content imports, so safe
// to import from the Preact client island.

// Keyed by href (unique site-wide). On a list page apply it only to the row
// being clicked — rows sharing a name would each become their own transition
// group; a detail page applies it to its single row.
export function rowTransitionName(href: string): string {
  return `row${href.replace(/[^a-zA-Z0-9]+/g, "-")}`;
}

if (import.meta.vitest) {
  const { expect, test } = import.meta.vitest;

  test("a row's transition name is a CSS-safe ident: hrefs contain slashes, which view-transition-name forbids", () => {
    const name = rowTransitionName("/projects/foo-bar");
    expect(name).toBe("row-projects-foo-bar");
    expect(name).toMatch(/^[a-zA-Z][a-zA-Z0-9-]*$/);
  });

  test("same-id rows in different collections get distinct transition names, so a morph can't pair the wrong rows", () => {
    expect(rowTransitionName("/projects/foo")).not.toBe(rowTransitionName("/kap92/foo"));
  });
}
