import type { EntryRow } from "../../data/entries.ts";
import type { StatusRow } from "../../data/status.ts";
import { ENTRY_TABLE, STATUS_TABLE, type TableRow, type TableSpec } from "./spec.ts";
import TableView, { renderCell } from "./TableView.tsx";

// The island takes the table by name: its spec holds functions, which can't be
// serialized as island props.
type Props = ({ table: "entry"; rows: EntryRow[] } | { table: "status"; rows: StatusRow[] }) & {
  // The rows are the page's own subject (a detail page's single row): outline
  // pinned, named for the morph up front, clicking back to the spec's `home`.
  // Off, rows render list-style and click through to their own pages.
  subject?: boolean;
};

// The detail pages' and visit lists' table island: SortableTable minus sorting.
export default function DetailTable(props: Props) {
  const subject = props.subject ?? false;
  return props.table === "entry"
    ? detailTable(ENTRY_TABLE, props.rows, subject)
    : detailTable(STATUS_TABLE, props.rows, subject);
}

function detailTable<Row extends TableRow>(spec: TableSpec<Row>, rows: Row[], subject: boolean) {
  const columns = Object.values(spec.columns);
  return (
    <TableView
      spec={spec}
      headers={columns.map((column) => ({ node: column.header }))}
      rows={rows.map((row) => ({
        href: row.href,
        markerHref: row.href,
        category: row.category,
        backHref: subject ? spec.home : undefined,
        cells: columns.map((column) => renderCell(column, row, subject ? spec.home : row.href)),
      }))}
    />
  );
}
