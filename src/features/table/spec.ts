import type { EntryRow } from "../../data/entries.ts";
import type { Category } from "../../data/routes.ts";
import type { StatusRow } from "../../data/status.ts";
// (type-only: entries.ts/status.ts import astro:content at runtime, which
// must never be pulled into this client-safe module)

// Presentation types/helpers for the fixed-layout tables (client-safe).

export type TableColumn = {
  header: string;
  // Desktop width, inline on the <col>.
  width: string;
  // Below-sm width class (`!` beats the inline desktop width).
  mobile: string;
};

// A table's shape, shared by its sortable island and its static detail
// counterpart so the morph pairs keep identical shapes. Key order is column
// order.
export type TableSpec = {
  // View Transition name of the header row, the same on list and detail pages
  // so the header stays put across the swap.
  headVt: string;
  columns: Record<string, TableColumn>;
};

export const ENTRY_TABLE = {
  headVt: "entry-head",
  columns: {
    number: { header: "No.", width: "5rem", mobile: "max-sm:w-16!" },
    name: { header: "Name", width: "20rem", mobile: "max-sm:w-auto!" },
    completedYear: { header: "Year", width: "6rem", mobile: "max-sm:w-14!" },
  },
} as const satisfies TableSpec;

export const STATUS_TABLE = {
  headVt: "status-head",
  columns: {
    date: { header: "Date", width: "8rem", mobile: "max-sm:w-28!" },
    name: { header: "Name", width: "20rem", mobile: "max-sm:w-auto!" },
  },
} as const satisfies TableSpec;

export type DetailCell = {
  text: string;
  // Render as the row's name link (an <a> carrying the row's target).
  link?: boolean;
};

export type DetailRow = {
  // Navigation target + View Transition pairing key.
  href: string;
  category: Category;
  cells: DetailCell[];
  // Marker key when it differs from `href`: a status row highlights its
  // *visited entry's* marker, not /status/<id>.
  markerHref?: string;
};

// A row's View Transition name, keyed by href (unique site-wide). On a list page apply it only to the row
// being clicked — rows sharing a name would each become their own transition
// group; a detail page applies it to its single row.
export function rowTransitionName(href: string): string {
  return `row${href.replace(/[^a-zA-Z0-9]+/g, "-")}`;
}

// Colors live in global.css; the shared markup contract is table-view.tsx.
export const outlineClass = (category: Category): string =>
  category === "kap92" ? "outline-kap92" : "outline-project";

export const tableWidth = (columns: readonly TableColumn[]): string =>
  `${columns.reduce((sum, column) => sum + Number.parseFloat(column.width), 0)}rem`;

const inColumnOrder = <Spec extends TableSpec>(
  spec: Spec,
  cells: { [Key in keyof Spec["columns"]]: DetailCell },
): DetailCell[] => Object.keys(spec.columns).map((key) => cells[key as keyof Spec["columns"]]);

// The static detail tables' cells, matching the islands' rendering.
export const entryDetailCells = (row: EntryRow): DetailCell[] =>
  inColumnOrder(ENTRY_TABLE, {
    number: { text: String(row.number) },
    name: { text: row.name, link: true },
    completedYear: { text: row.completedYear != null ? String(row.completedYear) : "" },
  });

export const statusDetailCells = (row: StatusRow): DetailCell[] =>
  inColumnOrder(STATUS_TABLE, {
    date: { text: row.date },
    name: { text: row.name, link: true },
  });

if (import.meta.vitest) {
  const { expect, test } = import.meta.vitest;

  test("tableWidth sums the fixed columns into a definite rem width: table-layout fixed only truncates under a definite width", () => {
    expect(
      tableWidth([
        { header: "a", width: "4rem", mobile: "" },
        { header: "b", width: "20rem", mobile: "" },
      ]),
    ).toBe("24rem");
  });

  test("the row outline follows the collection, mirroring the map marker colors", () => {
    expect(outlineClass("project")).toBe("outline-project");
    expect(outlineClass("kap92")).toBe("outline-kap92");
  });

  test("detail cells come out in the spec's column order, so each lands under its own header", () => {
    const cells = entryDetailCells({
      href: "/projects/foo",
      category: "project",
      number: 1,
      name: "Foo",
      completedYear: 2000,
    });
    expect(cells.map((cell) => cell.text)).toEqual(["1", "Foo", "2000"]);
  });

  test("a row's transition name is a CSS-safe ident: hrefs contain slashes, which view-transition-name forbids", () => {
    const name = rowTransitionName("/projects/foo-bar");
    expect(name).toBe("row-projects-foo-bar");
    expect(name).toMatch(/^[a-zA-Z][a-zA-Z0-9-]*$/);
  });

  test("same-id rows in different collections get distinct transition names, so a morph can't pair the wrong rows", () => {
    expect(rowTransitionName("/projects/foo")).not.toBe(rowTransitionName("/kap92/foo"));
  });
}
