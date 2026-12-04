import type { DetailRow, TableSpec } from "./spec.ts";
import TableView, { RowLink } from "./table-view.tsx";

// The detail pages' / visit lists' table island: SortableTable minus sorting
// (docs/adr/0011). `subject` marks the rows as the page's own subject (a detail
// page's single row): outlined, named for the morph up front, clicking back to
// backHref. Off, rows render list-style and click through to their own pages.
export default function DetailTable({
  spec,
  rows,
  subject = false,
  backHref,
}: {
  spec: TableSpec;
  rows: DetailRow[];
  subject?: boolean;
  backHref: string;
}) {
  return (
    <TableView
      spec={spec}
      headers={Object.values(spec.columns).map((column) => ({ node: column.header }))}
      rows={rows.map((row) => {
        const target = subject ? backHref : row.href;
        return {
          href: row.href,
          markerHref: row.markerHref ?? row.href,
          category: row.category,
          backHref: subject ? backHref : undefined,
          cells: row.cells.map((cell) =>
            cell.link ? <RowLink href={target}>{cell.text}</RowLink> : cell.text,
          ),
        };
      })}
    />
  );
}
