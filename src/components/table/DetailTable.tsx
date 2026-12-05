import type { EntryRow } from "../../data/entries.ts";
import type { StatusRow } from "../../data/status.ts";
import { ENTRY_TABLE, STATUS_TABLE, type TableRow, type TableSpec } from "./spec.ts";
import TableView, { renderCell } from "./TableView.tsx";

// By name: a spec holds functions, which island props can't serialize.
type Props = ({ table: "entry"; rows: EntryRow[] } | { table: "status"; rows: StatusRow[] }) & {
  subject?: boolean;
};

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
        backHref: subject ? spec.backHref : undefined,
        cells: columns.map((column) => renderCell(column, row, subject ? spec.backHref : row.href)),
      }))}
    />
  );
}
