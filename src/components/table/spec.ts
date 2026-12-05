import type { EntryRow } from "../../data/entries.ts";
import type { StatusRow } from "../../data/status.ts";
import type { Category } from "../../lib/routes.ts";

// What every row carries: `href` keys navigation and morphs, `category` the outline color.
export type TableRow = {
  href: string;
  category: Category;
};

// One column, everywhere it renders: the sortable island and the detail tables.
export type TableColumn<Row> = {
  header: string;
  // Desktop width, inline on the <col>.
  width: string;
  // Below-sm width class (`!` beats the inline desktop width).
  mobile: string;
  text: (row: Row) => string;
  // Renders as the row's name link.
  link?: true;
  sortValue: (row: Row) => string | number | undefined;
  sortDescFirst?: true;
  sortUndefined?: "last";
};

// Key order is column order; the sortable island's column ids are the keys.
export type TableSpec<Row> = {
  // View Transition name of the header row, the same on list and detail pages.
  headVt: string;
  // Where a detail page's subject row goes back to.
  home: string;
  columns: Record<string, TableColumn<Row>>;
};

// Any spec, whatever its row type, for code that reads only the layout.
export type AnyTableSpec = TableSpec<never>;

export const ENTRY_TABLE = {
  headVt: "entry-head",
  home: "/",
  columns: {
    number: {
      header: "No.",
      width: "5rem",
      mobile: "max-sm:w-16!",
      text: (row) => String(row.number),
      sortValue: (row) => row.number,
    },
    name: {
      header: "Name",
      width: "20rem",
      mobile: "max-sm:w-auto!",
      text: (row) => row.name,
      link: true,
      sortValue: (row) => row.name,
    },
    completedYear: {
      header: "Year",
      width: "6rem",
      mobile: "max-sm:w-14!",
      text: (row) => (row.completedYear === null ? "" : String(row.completedYear)),
      sortValue: (row) => row.completedYear ?? undefined,
      sortUndefined: "last",
    },
  },
} satisfies TableSpec<EntryRow>;

export const STATUS_TABLE = {
  headVt: "status-head",
  home: "/status",
  columns: {
    date: {
      header: "Date",
      width: "8rem",
      mobile: "max-sm:w-28!",
      text: (row) => row.date,
      sortValue: (row) => row.id,
      sortDescFirst: true,
    },
    name: {
      header: "Name",
      width: "20rem",
      mobile: "max-sm:w-auto!",
      text: (row) => row.name,
      link: true,
      sortValue: (row) => row.name,
    },
  },
} satisfies TableSpec<StatusRow>;

// Colors live in global.css; the shared markup contract is TableView.tsx.
export const outlineClass = (category: Category): string =>
  category === "kap92" ? "outline-kap92" : "outline-project";

export const tableWidth = (columns: readonly { width: string }[]): string =>
  `${columns.reduce((sum, column) => sum + Number.parseFloat(column.width), 0)}rem`;

if (import.meta.vitest) {
  const { expect, test } = import.meta.vitest;

  const visit = (id: string): StatusRow => ({
    id,
    date: id.slice(0, 10),
    href: `/status/${id}`,
    name: "Foo",
    category: "project",
    entryHref: "/projects/foo",
  });

  test("tableWidth sums the fixed columns into a definite rem width: table-layout fixed only truncates under a definite width", () => {
    expect(tableWidth([{ width: "4rem" }, { width: "20rem" }])).toBe("24rem");
  });

  test("the row outline follows the collection, mirroring the map marker colors", () => {
    expect(outlineClass("project")).toBe("outline-project");
    expect(outlineClass("kap92")).toBe("outline-kap92");
  });

  test("a missing completed year shows blank, not 'null'", () => {
    const row: EntryRow = {
      href: "/kap92/foo",
      category: "kap92",
      number: 1,
      name: "Foo",
      completedYear: null,
    };
    expect(ENTRY_TABLE.columns.completedYear.text(row)).toBe("");
  });

  test("the Date column shows the date but sorts on the full visit id, so same-day visits keep their time order", () => {
    const [morning, evening] = [visit("2026-01-10-0900"), visit("2026-01-10-1700")];
    const date = STATUS_TABLE.columns.date;
    expect(date.text(morning)).toBe(date.text(evening));
    expect(String(date.sortValue(morning)) < String(date.sortValue(evening))).toBe(true);
  });
}
