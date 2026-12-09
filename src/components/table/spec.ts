import type { EntryRow } from "../../data/entries.ts";
import type { StatusRow } from "../../data/status.ts";
import type { Category } from "../../lib/routes.ts";

export type TableRow = {
  href: string;
  category: Category;
};

export type TableColumn<Row> = {
  header: string;
  desktopWidth: string;
  // `!` so it beats the inline desktop width.
  mobileClass: string;
  text: (row: Row) => string;
  link?: true;
  sortValue: (row: Row) => string | number | undefined;
  sortDescFirst?: true;
  sortUndefined?: "last";
};

export type TableSpec<Row> = {
  headTransitionName: string;
  backHref: string;
  columns: Record<string, TableColumn<Row>>;
};

// Any spec, whatever its row type, for code that reads only the layout.
export type AnyTableSpec = TableSpec<never>;

export const ENTRY_TABLE = {
  headTransitionName: "entry-head",
  backHref: "/",
  columns: {
    number: {
      header: "No.",
      desktopWidth: "5rem",
      mobileClass: "max-sm:w-16!",
      text: (row) => String(row.number),
      sortValue: (row) => row.number,
    },
    name: {
      header: "Name",
      desktopWidth: "20rem",
      mobileClass: "max-sm:w-auto!",
      text: (row) => row.name,
      link: true,
      sortValue: (row) => row.name,
    },
    architects: {
      header: "Architect",
      desktopWidth: "16rem",
      mobileClass: "max-sm:w-28!",
      text: (row) => row.architects.join("、"),
      sortValue: (row) => row.architects.join("、"),
    },
    completedYear: {
      header: "Year",
      desktopWidth: "6rem",
      mobileClass: "max-sm:w-14!",
      text: (row) => (row.completedYear === null ? "" : String(row.completedYear)),
      sortValue: (row) => row.completedYear ?? undefined,
      sortUndefined: "last",
    },
  },
} satisfies TableSpec<EntryRow>;

export const STATUS_TABLE = {
  headTransitionName: "status-head",
  backHref: "/status",
  columns: {
    date: {
      header: "Date",
      desktopWidth: "8rem",
      mobileClass: "max-sm:w-28!",
      text: (row) => row.date,
      sortValue: (row) => row.id,
      sortDescFirst: true,
    },
    name: {
      header: "Name",
      desktopWidth: "20rem",
      mobileClass: "max-sm:w-auto!",
      text: (row) => row.name,
      link: true,
      sortValue: (row) => row.name,
    },
  },
} satisfies TableSpec<StatusRow>;

export const outlineClass = (category: Category): string =>
  category === "kap92" ? "outline-kap92" : "outline-project";

export const tableWidth = (columns: readonly { desktopWidth: string }[]): string =>
  `${columns.reduce((sum, column) => sum + Number.parseFloat(column.desktopWidth), 0)}rem`;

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
    expect(tableWidth([{ desktopWidth: "4rem" }, { desktopWidth: "20rem" }])).toBe("24rem");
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
      architects: [],
      completedYear: null,
    };
    expect(ENTRY_TABLE.columns.completedYear.text(row)).toBe("");
  });

  test("the Architect column joins several architects with 、, as the prefecture's own tables do", () => {
    const row: EntryRow = {
      href: "/projects/foo",
      category: "project",
      number: 1,
      name: "Foo",
      architects: ["A", "B"],
      completedYear: 2000,
    };
    expect(ENTRY_TABLE.columns.architects.text(row)).toBe("A、B");
  });

  test("the Date column shows the date but sorts on the full visit id, so same-day visits keep their time order", () => {
    const [morning, evening] = [visit("2026-01-10-0900"), visit("2026-01-10-1700")];
    const date = STATUS_TABLE.columns.date;
    expect(date.text(morning)).toBe(date.text(evening));
    expect(String(date.sortValue(morning)) < String(date.sortValue(evening))).toBe(true);
  });
}
