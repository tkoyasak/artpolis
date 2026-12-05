import { useStore } from "@nanostores/preact";
import {
  type ColumnDef,
  type SortingState,
  createColumnHelper,
  createSortedRowModel,
  flexRender,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
  useTable,
} from "@tanstack/preact-table";
import type { WritableAtom } from "nanostores";
import { useMemo } from "preact/hooks";

import type { TableRow, TableSpec } from "./spec.ts";
import TableView, { renderCell } from "./TableView.tsx";

// The sortable table island shared by the home catalog (EntryListTable.tsx) and
// the /status timeline (StatusListTable.tsx): tanstack sorting over TableView, which
// owns the markup and row behaviors (docs/agents/islands.md).

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  // What the auto sort resolves string columns to; numbers need no registration.
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
});

type Props<Row extends TableRow, GroupKey extends string> = {
  rows: Row[];
  // The sort, kept across ClientRouter navigations. Its initial value is the
  // load-time sort the server renders; a returning page's HTML is rearranged
  // to the stored sort before hydration (restore.ts).
  sortingStore: WritableAtom<SortingState>;
  spec: TableSpec<Row>;
  // Ordered row groups; sorting reorders only within a group. NoInfer makes
  // `keys` authoritative — a total function that can't drop or duplicate a row.
  groups?: { keys: readonly GroupKey[]; of: (row: Row) => NoInfer<GroupKey> };
  // Marker key when it differs from `href`: a status row highlights its
  // *visited entry's* marker, not /status/<id>.
  markerHref?: (row: Row) => string;
};

// Heterogeneous value types, so `any` per tanstack convention.
function columnsOf<Row extends TableRow>(
  spec: TableSpec<Row>,
): ColumnDef<typeof features, Row, any>[] {
  const helper = createColumnHelper<typeof features, Row>();
  return Object.entries(spec.columns).map(([id, column]) =>
    helper.accessor(column.sortValue, {
      id,
      header: column.header,
      cell: (info) => renderCell(column, info.row.original, info.row.original.href),
      ...(column.sortDescFirst && { sortDescFirst: true }),
      ...(column.sortUndefined && { sortUndefined: column.sortUndefined }),
    }),
  );
}

export default function SortableTable<Row extends TableRow, GroupKey extends string = string>({
  rows,
  sortingStore,
  spec,
  groups,
  markerHref,
}: Props<Row, GroupKey>) {
  const sorting = useStore(sortingStore);
  const columns = useMemo(() => columnsOf(spec), [spec]);

  const table = useTable({
    features,
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: (updater) =>
      sortingStore.set(typeof updater === "function" ? updater(sortingStore.get()) : updater),
    // Toggle desc↔asc only: the removed state would fall back to input order
    // with no indicator, and the sort is the sole owner of row order.
    enableSortingRemoval: false,
  });

  const visibleRows = table.getRowModel().rows;
  // Grouping is ordering: rows concatenate in `keys` order, sorted within each.
  const orderedRows = groups
    ? groups.keys.flatMap((key) => visibleRows.filter((row) => groups.of(row.original) === key))
    : visibleRows;

  return (
    <TableView
      panel
      spec={spec}
      headers={table.getFlatHeaders().map((header) => {
        const sorted = header.column.getIsSorted();
        return {
          ariaSort: sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined,
          node: (
            <button
              type="button"
              className="cursor-pointer select-none"
              onClick={header.column.getToggleSortingHandler()}
            >
              {flexRender(header.column.columnDef.header, header.getContext())}
              {/* Reserve a fixed-width slot so toggling the arrow doesn't shift column widths. */}
              <span className="ml-1 inline-block w-3 text-center">
                {sorted === "asc" ? "↑" : sorted === "desc" ? "↓" : ""}
              </span>
            </button>
          ),
        };
      })}
      rows={orderedRows.map((row) => ({
        href: row.original.href,
        markerHref: markerHref?.(row.original) ?? row.original.href,
        category: row.original.category,
        flourish: true,
        cells: row
          .getAllCells()
          .map((cell) => flexRender(cell.column.columnDef.cell, cell.getContext())),
      }))}
    />
  );
}
