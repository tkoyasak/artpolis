import { type SortingState, createColumnHelper } from "@tanstack/preact-table";
import { atom } from "nanostores";

import type { StatusRow } from "../../data/status.ts";
import SortableTable, { features } from "./sortable-table.tsx";
import { STATUS_TABLE } from "./spec.ts";
import { RowLink } from "./table-view.tsx";

const columnHelper = createColumnHelper<typeof features, StatusRow>();

const $statusSorting = atom<SortingState>([{ id: "id", desc: true }]);

const columns = [
  // Sort on the full visit id (a datetime): same-day visits keep their time
  // order even though only the date is displayed. Newest-first on the first
  // toggle, like a timeline.
  columnHelper.accessor("id", {
    header: STATUS_TABLE.columns.date.header,
    sortDescFirst: true,
    cell: (info) => info.row.original.date,
  }),
  columnHelper.accessor("name", {
    header: STATUS_TABLE.columns.name.header,
    cell: (info) => <RowLink href={info.row.original.href}>{info.getValue()}</RowLink>,
  }),
];

// The sortable visit timeline on /status. The single-row table on
// /status/<id> and the entry pages' visit lists stay static
// (status-detail-table.astro).
export default function StatusListTable({ rows }: { rows: StatusRow[] }) {
  return (
    <SortableTable
      rows={rows}
      columns={columns}
      sortingStore={$statusSorting}
      spec={STATUS_TABLE}
      markerHref={(row) => row.entryHref}
    />
  );
}
