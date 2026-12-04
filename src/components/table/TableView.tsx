import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";

import { $hovered, isRowHighlighted } from "../../lib/hover.ts";
import type { Category } from "../../lib/routes.ts";
import { installTableRestore } from "./restore.ts";
import {
  installReturnMorph,
  isModifiedClick,
  navigate,
  navigateWithRowMorph,
} from "./row-morph.ts";
import {
  type DetailRow,
  type TableSpec,
  outlineClass,
  rowTransitionName,
  tableWidth,
} from "./spec.ts";

// The single source of the table markup and row behaviors, so a row's two
// morph snapshots can't drift (docs/adr/0006).

// The tables' ClientRouter hooks; idempotent, and the module is deduped.
if (typeof document !== "undefined") {
  installTableRestore();
  installReturnMorph();
}

// `outlined` forces the outline on (pinned or hover-linked row); else CSS hover only.
const rowClass = (category: Category, outlined: boolean): string =>
  `cursor-pointer -outline-offset-1 ${outlineClass(category)} ${
    outlined ? "outline" : "hover:outline"
  }`;

export type TableHeader = {
  node: ComponentChildren;
  ariaSort?: "ascending" | "descending" | undefined;
};

export type TableViewRow = {
  // data-row-href: navigation target + View Transition pairing key.
  href: string;
  // data-row-marker: the map's touch-select scrolls the matching row into view.
  markerHref: string;
  category: Category;
  cells: ComponentChildren[];
  // data-row-flourish: a return morph flashes this row's outline.
  flourish?: boolean;
  // Set on a detail page's subject row: outline pinned on, named for the morph
  // up front, no hover linkage, and a click goes back here.
  backHref?: string | undefined;
};

type Props = {
  spec: TableSpec;
  headers: TableHeader[];
  rows: TableViewRow[];
  // The fullscreen pages' island: below sm it becomes the fixed top panel
  // (the map keeps the bottom 40svh) with its own scroll and a sticky header.
  panel?: boolean;
};

// Shared cell classes, kept whitespace-delimited for Tailwind's scanner
// (docs/findings/0007).
const CELL = "truncate py-1 pr-4 text-sm first:pl-4 max-sm:pr-2 max-sm:first:pl-2";
const STICKY_HEAD = "max-sm:sticky max-sm:top-0 max-sm:h-(--sticky-head)";

// A row's name cell. Works without JS; a plain click bubbles to the row, which
// cancels it and navigates client-side to keep the persisted map alive.
export function RowLink({ href, children }: { href: string; children: ComponentChildren }) {
  return (
    <a href={href} className="font-medium">
      {children}
    </a>
  );
}

export default function TableView({ spec, headers, rows, panel }: Props) {
  const columns = Object.values(spec.columns);
  return (
    // Margins sit outside `max-w-full`, so the max-width subtracts the gutter.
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
            <col key={i} className={column.mobile} style={{ width: column.width }} />
          ))}
        </colgroup>
        <thead>
          <tr className="text-left" style={{ viewTransitionName: spec.headVt }}>
            {headers.map((header, i) => (
              <th
                key={i}
                aria-sort={header.ariaSort}
                className={`${CELL} font-normal ${panel ? STICKY_HEAD : ""}`.trim()}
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
  // Starts as the server rendered it: hydration doesn't patch attributes (docs/findings/0003).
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
  const subject = row.backHref !== undefined;
  return (
    <tr
      data-row-href={row.href}
      data-row-marker={row.markerHref}
      data-row-flourish={row.flourish ? "" : undefined}
      style={subject ? { viewTransitionName: rowTransitionName(row.href) } : undefined}
      onMouseEnter={
        subject ? undefined : () => $hovered.set({ marker: row.markerHref, row: row.href })
      }
      onMouseLeave={subject ? undefined : () => $hovered.set(null)}
      onClick={(event) => {
        // Modified clicks fall through to the browser (new tab, window, download).
        if (isModifiedClick(event)) return;
        event.preventDefault();
        if (row.backHref !== undefined) navigate(row.backHref);
        else navigateWithRowMorph(row.href);
      }}
      className={rowClass(row.category, subject || highlighted)}
    >
      {row.cells.map((cell, i) => (
        <td key={i} className={CELL}>
          {cell}
        </td>
      ))}
    </tr>
  );
}

// The detail pages' / visit lists' table island: SortableTable minus sorting
// (docs/adr/0011). `subject` marks the rows as the page's own subject (a detail
// page's single row): outlined, named for the morph up front, clicking back to
// backHref. Off, rows render list-style and click through to their own pages.
export function DetailTableView({
  spec,
  rows,
  subject = false,
  backHref,
}: {
  spec: TableSpec;
  rows: DetailRow[];
  subject?: boolean;
  backHref: string;
}) {
  return (
    <TableView
      spec={spec}
      headers={Object.values(spec.columns).map((column) => ({ node: column.header }))}
      rows={rows.map((row) => {
        const target = subject ? backHref : row.href;
        return {
          href: row.href,
          markerHref: row.markerHref ?? row.href,
          category: row.category,
          backHref: subject ? backHref : undefined,
          cells: row.cells.map((cell) =>
            cell.link ? <RowLink href={target}>{cell.text}</RowLink> : cell.text,
          ),
        };
      })}
    />
  );
}
