import { normalizePath } from "../../data/routes.ts";

// Client-only. A sortable island keeps its sort in a module atom across
// ClientRouter navigations, but the incoming page is the prerendered HTML in
// the initial order, and the island hydrates only after the View Transition's
// snapshot. So the incoming table is rearranged to the island's last rendered
// state before the transition starts: the return morph lands on the sorted
// slot, and hydration finds DOM matching its first render.

type TableSnapshot = {
  // The header row's markup (sort arrows, aria-sort).
  head: string;
  // Row hrefs in rendered order.
  order: string[];
};

const PANEL = "[data-table-panel]";
const snapshots = new Map<string, TableSnapshot>();

function capture(doc: Document): TableSnapshot | null {
  const head = doc.querySelector(`${PANEL} thead tr`);
  if (!head) return null;
  const order = [...doc.querySelectorAll<HTMLElement>(`${PANEL} tbody tr`)].map(
    (row) => row.dataset.rowHref ?? "",
  );
  return { head: head.innerHTML, order };
}

function apply(doc: Document, snapshot: TableSnapshot): void {
  const head = doc.querySelector(`${PANEL} thead tr`);
  const body = doc.querySelector(`${PANEL} tbody`);
  if (!head || !body) return;
  const rows = new Map(
    [...body.querySelectorAll<HTMLElement>(":scope > tr")].map((row) => [row.dataset.rowHref, row]),
  );
  // A changed row set means a stale snapshot; keep the server's order.
  if (rows.size !== snapshot.order.length || !snapshot.order.every((href) => rows.has(href))) {
    return;
  }
  head.innerHTML = snapshot.head;
  for (const href of snapshot.order) body.append(rows.get(href)!);
}

let installed = false;

export function installTableRestore(): void {
  if (installed) return;
  installed = true;
  document.addEventListener("astro:before-preparation", (event) => {
    const snapshot = capture(document);
    if (snapshot) snapshots.set(normalizePath(location.pathname), snapshot);

    const target = snapshots.get(normalizePath(event.to.pathname));
    if (!target) return;
    const load = event.loader;
    event.loader = async () => {
      await load();
      apply(event.newDocument, target);
    };
  });
}
