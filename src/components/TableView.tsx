import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";

import type { Category } from "../lib/routes.ts";
import { isModifiedClick, navigate, navigateWithRowMorph } from "../lib/row-morph.ts";
import { $hovered, isRowHighlighted } from "../lib/stores.ts";
import { type DetailRow, outlineClass, tableWidth } from "../lib/table.ts";
import { rowTransitionName } from "../lib/transitions.ts";

// The single source of the table markup, so a row's two morph snapshots can't
// drift (docs/adr/0006).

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
  // Outline forced on regardless of hover (the detail page's subject row).
  pinned?: boolean;
  cells: ComponentChildren[];
  // data-row-flourish: a return morph flashes this row's outline.
  flourish?: boolean;
  // Subject row carries its transition name up front; list rows get theirs on click.
  transitionName?: string | undefined;
  onMouseEnter?: (() => void) | undefined;
  onMouseLeave?: (() => void) | undefined;
  onClick?: (event: MouseEvent) => void;
};

type Props = {
  colWidths: readonly string[];
  // Per-column below-sm width class (table.ts).
  mobileCols: readonly string[];
  headVt: string;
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

export default function TableView({ colWidths, mobileCols, headVt, headers, rows, panel }: Props) {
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
        style={{ width: tableWidth(colWidths) }}
      >
        <colgroup>
          {colWidths.map((width, i) => (
            <col key={i} className={mobileCols[i]} style={{ width }} />
          ))}
        </colgroup>
        <thead>
          <tr className="text-left" style={{ viewTransitionName: headVt }}>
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
  return (
    <tr
      data-row-href={row.href}
      data-row-marker={row.markerHref}
      data-row-flourish={row.flourish ? "" : undefined}
      style={
        row.transitionName !== undefined ? { viewTransitionName: row.transitionName } : undefined
      }
      onMouseEnter={row.onMouseEnter}
      onMouseLeave={row.onMouseLeave}
      onClick={row.onClick}
      className={rowClass(row.category, row.pinned === true || highlighted)}
    >
      {row.cells.map((cell, i) => (
        <td key={i} className={CELL}>
          {cell}
        </td>
      ))}
    </tr>
  );
}

// The detail pages' / visit lists' table island: SortableTable's row behaviors
// minus sorting (docs/adr/0011).
export function DetailTableView({
  headers,
  rows,
  colWidths,
  mobileCols,
  headVt,
  subject = false,
  backHref,
}: {
  headers: string[];
  rows: DetailRow[];
  colWidths: readonly string[];
  mobileCols: readonly string[];
  headVt: string;
  subject?: boolean;
  backHref: string;
}) {
  return (
    <TableView
      colWidths={colWidths}
      mobileCols={mobileCols}
      headVt={headVt}
      headers={headers.map((header) => ({ node: header }))}
      rows={rows.map((row) => {
        // The name <a> works without JS; onClick upgrades a plain click.
        const target = subject ? backHref : row.href;
        const marker = row.markerHref ?? row.href;
        return {
          href: row.href,
          markerHref: marker,
          category: row.category,
          pinned: subject,
          transitionName: subject ? rowTransitionName(row.href) : undefined,
          onMouseEnter: subject ? undefined : () => $hovered.set({ marker, row: row.href }),
          onMouseLeave: subject ? undefined : () => $hovered.set(null),
          onClick: (event) => {
            // Modified clicks fall through to the browser; a plain click cancels
            // the <a> and stays client-side to keep the persisted map alive.
            if (isModifiedClick(event)) return;
            event.preventDefault();
            if (subject) navigate(backHref);
            else navigateWithRowMorph(row.href);
          },
          cells: row.cells.map((cell) =>
            cell.link ? (
              <a href={target} className="font-medium">
                {cell.text}
              </a>
            ) : (
              cell.text
            ),
          ),
        };
      })}
    />
  );
}
