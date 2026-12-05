import { normalizePath } from "../../data/routes.ts";

// Client-only. A sortable island keeps its sort in a module atom across
// ClientRouter navigations, but the incoming page is the prerendered HTML in
// the initial order, and the island hydrates only after the View Transition's
// snapshot. So the incoming table is rearranged to the island's last rendered
// state before the transition starts — its order on load, its scroll once
// swapped: the return morph lands on the sorted slot in view, and hydration
// finds DOM matching its first render.

type TableSnapshot = {
  // The header row's markup (sort arrows, aria-sort).
  head: string;
  // Row hrefs in rendered order.
  order: string[];
  // The page's scroll, and the panel's own (below sm).
  pageScroll: number;
  panelScroll: number;
};

const PANEL = "[data-table-panel]";
const snapshots = new Map<string, TableSnapshot>();

function capture(doc: Document): TableSnapshot | null {
  const panel = doc.querySelector(PANEL);
  const head = panel?.querySelector("thead tr");
  if (!panel || !head) return null;
  const order = [...doc.querySelectorAll<HTMLElement>(`${PANEL} tbody tr`)].map(
    (row) => row.dataset.rowHref ?? "",
  );
  return { head: head.innerHTML, order, pageScroll: scrollY, panelScroll: panel.scrollTop };
}

function apply(doc: Document, snapshot: TableSnapshot): boolean {
  const head = doc.querySelector(`${PANEL} thead tr`);
  const body = doc.querySelector(`${PANEL} tbody`);
  if (!head || !body) return false;
  const rows = new Map(
    [...body.querySelectorAll<HTMLElement>(":scope > tr")].map((row) => [row.dataset.rowHref, row]),
  );
  // A changed row set means a stale snapshot; keep the server's order.
  if (rows.size !== snapshot.order.length || !snapshot.order.every((href) => rows.has(href))) {
    return false;
  }
  head.innerHTML = snapshot.head;
  for (const href of snapshot.order) body.append(rows.get(href)!);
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
