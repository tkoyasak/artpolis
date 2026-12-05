import type { SortingState } from "@tanstack/preact-table";
import { atom } from "nanostores";

import type { EntryRow } from "../../data/entries.ts";
import SortableTable from "./SortableTable.tsx";
import { ENTRY_TABLE } from "./spec.ts";

const $entrySorting = atom<SortingState>([{ id: "number", desc: true }]);

// The home catalog island. Sorting reorders rows only within each collection
// group (Projects, then KAP'92 buildings).
export default function EntryListTable({ rows }: { rows: EntryRow[] }) {
  return (
    <SortableTable
      rows={rows}
      sortingStore={$entrySorting}
      spec={ENTRY_TABLE}
      groups={{ keys: ["project", "kap92"], of: (row) => row.category }}
    />
  );
}
