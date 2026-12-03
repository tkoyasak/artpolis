import { type SortingState, createColumnHelper } from "@tanstack/preact-table";
import { atom } from "nanostores";

import type { StatusRow } from "../lib/status.ts";
import { STATUS_COL_WIDTHS, STATUS_HEADERS, STATUS_MOBILE_COLS } from "../lib/table.ts";
import { STATUS_HEAD_VT } from "../lib/transitions.ts";
import SortableTable, { features, rowLink } from "./SortableTable.tsx";

const columnHelper = createColumnHelper<typeof features, StatusRow>();

const $statusSorting = atom<SortingState>([{ id: "id", desc: true }]);

const columns = [
  // Sort on the full visit id (a datetime): same-day visits keep their time
  // order even though only the date is displayed. Newest-first on the first
  // toggle, like a timeline.
  columnHelper.accessor("id", {
    header: STATUS_HEADERS.date,
    sortDescFirst: true,
    cell: (info) => info.row.original.date,
  }),
  columnHelper.accessor("name", {
    header: STATUS_HEADERS.name,
    cell: (info) => rowLink(info.row.original.href, info.getValue()),
  }),
];

// The sortable visit timeline on /status. The single-row table on
// /status/<id> and the entry pages' visit lists stay static
// (StatusDetailTable.astro).
export default function StatusTable({ rows }: { rows: StatusRow[] }) {
  return (
    <SortableTable
      rows={rows}
      columns={columns}
      sortingStore={$statusSorting}
      colWidths={STATUS_COL_WIDTHS}
      mobileCols={STATUS_MOBILE_COLS}
      headVt={STATUS_HEAD_VT}
      markerHref={(row) => row.entryHref}
    />
  );
}
