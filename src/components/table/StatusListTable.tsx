import type { SortingState } from "@tanstack/preact-table";
import { atom } from "nanostores";

import type { StatusRow } from "../../data/status.ts";
import SortableTable from "./SortableTable.tsx";
import { STATUS_TABLE } from "./spec.ts";

const $statusSorting = atom<SortingState>([{ id: "date", desc: true }]);

// The sortable visit timeline on /status.
export default function StatusListTable({ rows }: { rows: StatusRow[] }) {
  return (
    <SortableTable
      rows={rows}
      sortingStore={$statusSorting}
      spec={STATUS_TABLE}
      markerHref={(row) => row.entryHref}
    />
  );
}
