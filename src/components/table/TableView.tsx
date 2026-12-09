import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";

import { $hovered, isRowHighlighted } from "../../lib/hover.ts";
import type { Category } from "../../lib/routes.ts";
import { navigateWithRowMorph } from "../../lib/row-morph.ts";
import { installTableRestore } from "./restore.ts";
import { type AnyTableSpec, type TableColumn, outlineClass, tableWidth } from "./spec.ts";

if (typeof document !== "undefined") {
  installTableRestore();
}

const rowClass = (category: Category, highlighted: boolean): string =>
  `cursor-pointer -outline-offset-1 ${outlineClass(category)} ${
    highlighted ? "outline" : "hover:outline"
  }`;

export type TableHeader = {
  node: ComponentChildren;
  ariaSort?: "ascending" | "descending" | undefined;
};

export type TableViewRow = {
  href: string;
  markerHref: string;
  category: Category;
  cells: ComponentChildren[];
};

type Props = {
  spec: AnyTableSpec;
  headers: TableHeader[];
  rows: TableViewRow[];
};

// Whitespace-delimited for Tailwind's scanner (docs/findings/0007).
const CELL = "truncate py-1 pr-4 text-sm first:pl-4 max-sm:pr-2 max-sm:first:pl-2";
const STICKY_HEAD = "max-sm:sticky max-sm:top-0 max-sm:z-1";

export function RowLink({ href, children }: { href: string; children: ComponentChildren }) {
  return (
    <a href={href} className="font-medium">
      {children}
    </a>
  );
}

export function renderCell<Row>(column: TableColumn<Row>, row: Row, href: string) {
  const text = column.text(row);
  return column.link ? <RowLink href={href}>{text}</RowLink> : text;
}

export default function TableView({ spec, headers, rows }: Props) {
  const columns = Object.values(spec.columns);
  return (
    <section
      data-table-panel
      className="max-sm:fixed max-sm:inset-x-0 max-sm:top-15 max-sm:bottom-[40svh] max-sm:overflow-y-auto max-sm:px-2 max-sm:pb-(--sticky-head) sm:relative sm:mx-8 sm:w-fit sm:max-w-[calc(100%-4rem)] sm:overflow-x-auto sm:py-4"
    >
      <table
        className="table-fixed border-collapse text-base max-sm:w-full!"
        style={{ width: tableWidth(columns) }}
      >
        <colgroup>
          {columns.map((column, i) => (
            <col key={i} className={column.mobileClass} style={{ width: column.desktopWidth }} />
          ))}
        </colgroup>
        <thead className={STICKY_HEAD}>
          <tr className="text-left">
            {headers.map((header, i) => (
              <th
                key={i}
                aria-sort={header.ariaSort}
                className={`${CELL} font-normal max-sm:h-(--sticky-head)`}
              >
                {header.node}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <Row key={row.href} row={row} />
          ))}
        </tbody>
      </table>
    </section>
  );
}

function useRowHighlighted(href: string, markerHref: string): boolean {
  // Hydration doesn't patch attributes (docs/findings/0003).
  const [highlighted, setHighlighted] = useState(false);
  useEffect(
    () =>
      $hovered.subscribe((hovered) => setHighlighted(isRowHighlighted(hovered, href, markerHref))),
    [href, markerHref],
  );
  return highlighted;
}

function Row({ row }: { row: TableViewRow }) {
  const highlighted = useRowHighlighted(row.href, row.markerHref);
  return (
    <tr
      data-row-href={row.href}
      data-row-marker={row.markerHref}
      onMouseEnter={() => $hovered.set({ marker: row.markerHref, row: row.href })}
      onMouseLeave={() => $hovered.set(null)}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        navigateWithRowMorph(row.href);
      }}
      className={rowClass(row.category, highlighted)}
    >
      {row.cells.map((cell, i) => (
        <td key={i} className={CELL}>
          {cell}
        </td>
      ))}
    </tr>
  );
}
