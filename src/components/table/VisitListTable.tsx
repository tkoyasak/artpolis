import type { SortingState } from "@tanstack/preact-table";
import { atom } from "nanostores";

import type { VisitRow } from "../../data/visits.ts";
import SortableTable from "./SortableTable.tsx";
import { VISIT_TABLE } from "./spec.ts";

const $visitSorting = atom<SortingState>([{ id: "date", desc: true }]);

export default function VisitListTable({ rows }: { rows: VisitRow[] }) {
  return (
    <SortableTable
      rows={rows}
      sortingStore={$visitSorting}
      spec={VISIT_TABLE}
      markerHref={(row) => row.entryHref}
    />
  );
}
