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
import { useMemo, useState } from "preact/hooks";

import type { TableRow, TableSpec } from "./spec.ts";
import TableView, { renderCell } from "./TableView.tsx";

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  // What the auto sort resolves string columns to; numbers need no registration.
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
});

type Props<Row extends TableRow, GroupKey extends string> = {
  rows: Row[];
  sortingStore: WritableAtom<SortingState>;
  spec: TableSpec<Row>;
  groups?: { keys: readonly GroupKey[]; of: (row: Row) => NoInfer<GroupKey> };
  markerHref?: (row: Row) => string;
};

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
  const [announcement, setAnnouncement] = useState("");

  const table = useTable({
    features,
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: (updater) => {
      const next = typeof updater === "function" ? updater(sortingStore.get()) : updater;
      sortingStore.set(next);
      const [first] = next;
      const column = first && spec.columns[first.id];
      if (first && column) {
        setAnnouncement(`Sorted by ${column.header}, ${first.desc ? "descending" : "ascending"}`);
      }
    },
    enableSortingRemoval: false,
  });

  const visibleRows = table.getRowModel().rows;
  const orderedRows = groups
    ? groups.keys.flatMap((key) => visibleRows.filter((row) => groups.of(row.original) === key))
    : visibleRows;

  return (
    <TableView
      spec={spec}
      announcement={announcement}
      headers={table.getFlatHeaders().map((header) => {
        const sorted = header.column.getIsSorted();
        return {
          ariaSort: sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined,
          node: (
            <button
              type="button"
              className="cursor-pointer select-none"
              aria-description="Sortable"
              onClick={header.column.getToggleSortingHandler()}
            >
              {flexRender(header.column.columnDef.header, header.getContext())}
              <span aria-hidden="true" className="ml-1 inline-block w-3 text-center">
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
        cells: row
          .getAllCells()
          .map((cell) => flexRender(cell.column.columnDef.cell, cell.getContext())),
      }))}
    />
  );
}
