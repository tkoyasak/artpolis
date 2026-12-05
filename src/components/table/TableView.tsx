import { navigate } from "astro:transitions/client";
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";

import { $hovered, isRowHighlighted } from "../../lib/hover.ts";
import type { Category } from "../../lib/routes.ts";
import { installReturnMorph, navigateWithRowMorph } from "../../lib/row-morph.ts";
import { rowTransitionName } from "../../lib/transition-name.ts";
import { installTableRestore } from "./restore.ts";
import { type AnyTableSpec, type TableColumn, outlineClass, tableWidth } from "./spec.ts";

if (typeof document !== "undefined") {
  installTableRestore();
  installReturnMorph();
}

const rowClass = (category: Category, outlined: boolean): string =>
  `cursor-pointer -outline-offset-1 ${outlineClass(category)} ${
    outlined ? "outline" : "hover:outline"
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
  flourish?: boolean;
  backHref?: string | undefined;
};

type Props = {
  spec: AnyTableSpec;
  headers: TableHeader[];
  rows: TableViewRow[];
  panel?: boolean;
};

// Whitespace-delimited for Tailwind's scanner (docs/findings/0007).
const CELL = "truncate py-1 pr-4 text-sm first:pl-4 max-sm:pr-2 max-sm:first:pl-2";
// On the thead, not the th: the header tr's view-transition-name traps a th z-index (docs/findings/0016).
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

export default function TableView({ spec, headers, rows, panel }: Props) {
  const columns = Object.values(spec.columns);
  return (
    <section
      data-table-panel={panel ? "" : undefined}
      className={
        panel
          ? "max-sm:fixed max-sm:inset-x-0 max-sm:top-15 max-sm:bottom-[40svh] max-sm:overflow-y-auto max-sm:px-2 max-sm:pb-(--sticky-head) sm:relative sm:mx-8 sm:w-fit sm:max-w-[calc(100%-4rem)] sm:overflow-x-auto sm:py-4"
          : "relative mx-2 max-w-[calc(100%-1rem)] overflow-x-auto py-4 max-sm:pt-3 sm:mx-8 sm:w-fit sm:max-w-[calc(100%-4rem)]"
      }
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
        <thead className={panel ? STICKY_HEAD : undefined}>
          <tr className="text-left" style={{ viewTransitionName: spec.headTransitionName }}>
            {headers.map((header, i) => (
              <th
                key={i}
                aria-sort={header.ariaSort}
                className={`${CELL} font-normal ${panel ? "max-sm:h-(--sticky-head)" : ""}`.trim()}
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

type RowBehavior = {
  pinned: boolean;
  style?: { viewTransitionName: string };
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  go: () => void;
};

function rowBehavior(row: TableViewRow): RowBehavior {
  const { backHref } = row;
  if (backHref !== undefined) {
    return {
      pinned: true,
      style: { viewTransitionName: rowTransitionName(row.href) },
      go: () => navigate(backHref),
    };
  }
  return {
    pinned: false,
    onMouseEnter: () => $hovered.set({ marker: row.markerHref, row: row.href }),
    onMouseLeave: () => $hovered.set(null),
    go: () => navigateWithRowMorph(row.href),
  };
}

function Row({ row }: { row: TableViewRow }) {
  const highlighted = useRowHighlighted(row.href, row.markerHref);
  const { pinned, go, ...handlers } = rowBehavior(row);
  return (
    <tr
      data-row-href={row.href}
      data-row-marker={row.markerHref}
      data-row-flourish={row.flourish ? "" : undefined}
      {...handlers}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        go();
      }}
      className={rowClass(row.category, pinned || highlighted)}
    >
      {row.cells.map((cell, i) => (
        <td key={i} className={CELL}>
          {cell}
        </td>
      ))}
    </tr>
  );
}
