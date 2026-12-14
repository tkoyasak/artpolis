import { navigate } from "astro:transitions/client";
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";

import { $hovered, isRowHighlighted } from "../../lib/hover.ts";
import type { Category } from "../../lib/routes.ts";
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
  announcement: string;
  headers: TableHeader[];
  rows: TableViewRow[];
};

// Whitespace-delimited for Tailwind's scanner (docs/findings/0007).
const CELL = "truncate py-1 pr-4 text-sm first:pl-4 max-sm:pr-2 max-sm:first:pl-2";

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

export default function TableView({ spec, announcement, headers, rows }: Props) {
  const columns = Object.values(spec.columns);
  return (
    <section
      data-table-panel
      className="fixed inset-x-0 top-15 bottom-[40svh] overflow-y-auto px-2 pb-(--sticky-head) sm:inset-x-auto sm:top-17 sm:bottom-12 sm:left-8 sm:w-fit sm:max-w-[calc(100%-4rem)] sm:overflow-x-auto sm:px-0"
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
        <thead className="sticky top-0 z-1">
          <tr className="text-left">
            {headers.map((header, i) => (
              <th
                key={i}
                scope="col"
                aria-sort={header.ariaSort}
                className={`${CELL} h-(--sticky-head) font-normal`}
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
      <p role="status" className="sr-only">
        {announcement}
      </p>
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
        navigate(row.href);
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
