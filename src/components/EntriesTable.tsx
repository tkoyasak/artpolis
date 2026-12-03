import { type SortingState, createColumnHelper } from "@tanstack/preact-table";
import { atom } from "nanostores";

import type { EntryRow } from "../lib/entries.ts";
import { ENTRY_COL_WIDTHS, ENTRY_HEADERS, ENTRY_MOBILE_COLS } from "../lib/table.ts";
import { ENTRY_HEAD_VT } from "../lib/transitions.ts";
import SortableTable, { features, rowLink } from "./SortableTable.tsx";

const columnHelper = createColumnHelper<typeof features, EntryRow>();

const $entrySorting = atom<SortingState>([{ id: "number", desc: true }]);

const columns = [
  columnHelper.accessor("number", {
    header: ENTRY_HEADERS.number,
  }),
  columnHelper.accessor("name", {
    header: ENTRY_HEADERS.name,
    cell: (info) => rowLink(info.row.original.href, info.getValue()),
  }),
  columnHelper.accessor((row) => row.completedYear ?? undefined, {
    id: "completedYear",
    header: ENTRY_HEADERS.completedYear,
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
      colWidths={ENTRY_COL_WIDTHS}
      mobileCols={ENTRY_MOBILE_COLS}
      headVt={ENTRY_HEAD_VT}
      groups={{ keys: ["project", "kap92"], of: (row) => row.category }}
    />
  );
}
