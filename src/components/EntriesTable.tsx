import { type SortingState, createColumnHelper } from "@tanstack/preact-table";
import { atom } from "nanostores";

import type { EntryRow } from "../lib/entries.ts";
import { ENTRY_TABLE } from "../lib/table.ts";
import SortableTable, { features } from "./SortableTable.tsx";
import { RowLink } from "./TableView.tsx";

const columnHelper = createColumnHelper<typeof features, EntryRow>();

const $entrySorting = atom<SortingState>([{ id: "number", desc: true }]);

const columns = [
  columnHelper.accessor("number", {
    header: ENTRY_TABLE.columns.number.header,
  }),
  columnHelper.accessor("name", {
    header: ENTRY_TABLE.columns.name.header,
    cell: (info) => <RowLink href={info.row.original.href}>{info.getValue()}</RowLink>,
  }),
  columnHelper.accessor((row) => row.completedYear ?? undefined, {
    id: "completedYear",
    header: ENTRY_TABLE.columns.completedYear.header,
    cell: (info) => info.getValue() ?? "",
    sortUndefined: "last",
  }),
];

// The home catalog island. Sorting reorders rows only within each collection
// group (Projects, then KAP'92 buildings).
export default function EntriesTable({ rows }: { rows: EntryRow[] }) {
  return (
    <SortableTable
      rows={rows}
      columns={columns}
      sortingStore={$entrySorting}
      spec={ENTRY_TABLE}
      groups={{ keys: ["project", "kap92"], of: (row) => row.category }}
    />
  );
}
