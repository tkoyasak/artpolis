import { normalizePath } from "../../lib/routes.ts";

type TableSnapshot = {
  headMarkup: string;
  rowHrefs: string[];
  pageScroll: number;
  panelScroll: number;
};

const PANEL = "[data-table-panel]";
const snapshots = new Map<string, TableSnapshot>();

function capture(doc: Document): TableSnapshot | null {
  const panel = doc.querySelector(PANEL);
  const head = panel?.querySelector("thead tr");
  if (!panel || !head) return null;
  const rowHrefs = [...doc.querySelectorAll<HTMLElement>(`${PANEL} tbody tr`)].map(
    (row) => row.dataset.rowHref ?? "",
  );
  return {
    headMarkup: head.innerHTML,
    rowHrefs,
    pageScroll: scrollY,
    panelScroll: panel.scrollTop,
  };
}

function apply(doc: Document, snapshot: TableSnapshot): boolean {
  const head = doc.querySelector(`${PANEL} thead tr`);
  const body = doc.querySelector(`${PANEL} tbody`);
  if (!head || !body) return false;
  const rows = new Map(
    [...body.querySelectorAll<HTMLElement>(":scope > tr")].map((row) => [row.dataset.rowHref, row]),
  );
  if (
    rows.size !== snapshot.rowHrefs.length ||
    !snapshot.rowHrefs.every((href) => rows.has(href))
  ) {
    return false;
  }
  head.innerHTML = snapshot.headMarkup;
  for (const href of snapshot.rowHrefs) body.append(rows.get(href)!);
  return true;
}

// The router resets the page scroll just before astro:after-swap.
function restoreScroll(snapshot: TableSnapshot): void {
  window.scrollTo(0, snapshot.pageScroll);
  const panel = document.querySelector(PANEL);
  if (panel) panel.scrollTop = snapshot.panelScroll;
}

let pendingScroll: { path: string; snapshot: TableSnapshot } | null = null;

let installed = false;

export function installTableRestore(): void {
  if (installed) return;
  installed = true;
  document.addEventListener("astro:before-preparation", (event) => {
    const snapshot = capture(document);
    if (snapshot) snapshots.set(normalizePath(location.pathname), snapshot);

    const path = normalizePath(event.to.pathname);
    const target = snapshots.get(path);
    if (!target) return;
    const load = event.loader;
    event.loader = async () => {
      await load();
      if (apply(event.newDocument, target)) pendingScroll = { path, snapshot: target };
    };
  });
  document.addEventListener("astro:after-swap", () => {
    const pending = pendingScroll;
    pendingScroll = null;
    if (pending?.path === normalizePath(location.pathname)) restoreScroll(pending.snapshot);
  });
}
