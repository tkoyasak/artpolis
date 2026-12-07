import { atom } from "nanostores";

export type Hovered = {
  marker: string;
  row?: string;
} | null;

export const $hovered = atom<Hovered>(null);

export const isRowHighlighted = (hovered: Hovered, rowHref: string, markerHref: string): boolean =>
  hovered !== null &&
  (hovered.row !== undefined ? hovered.row === rowHref : hovered.marker === markerHref);

export const isMarkerOutlined = (
  key: string,
  hovered: Hovered,
  focused: string | null,
  pending: string | null,
): boolean => key === hovered?.marker || key === focused || (hovered === null && key === pending);

if (import.meta.vitest) {
  const { expect, test } = import.meta.vitest;

  test("a row hover highlights only that row — sibling visits of the same entry stay dark; a direct marker hover lights every row of the entry", () => {
    const marker = "/projects/foo";
    expect(isRowHighlighted({ marker, row: "/status/a" }, "/status/a", marker)).toBe(true);
    expect(isRowHighlighted({ marker, row: "/status/a" }, "/status/b", marker)).toBe(false);
    expect(isRowHighlighted({ marker }, "/status/a", marker)).toBe(true);
    expect(isRowHighlighted({ marker }, "/status/b", marker)).toBe(true);
    expect(isRowHighlighted(null, "/status/a", marker)).toBe(false);
  });

  test("a marker rings whenever its entry is involved — a home row hover, a /status row hover (its visited entry), a direct marker hover, the focused marker of an entry or /status/<id> page at rest, and the in-flight target", () => {
    const entry = "/projects/foo";
    expect(isMarkerOutlined(entry, { marker: entry, row: entry }, null, null)).toBe(true);
    expect(isMarkerOutlined(entry, { marker: entry, row: "/status/a" }, null, null)).toBe(true);
    expect(isMarkerOutlined(entry, { marker: entry }, null, null)).toBe(true);
    expect(isMarkerOutlined("/projects/bar", { marker: entry }, null, null)).toBe(false);
    expect(isMarkerOutlined(entry, null, entry, null)).toBe(true);
    expect(isMarkerOutlined(entry, null, null, entry)).toBe(true);
    expect(isMarkerOutlined(entry, null, null, null)).toBe(false);
  });
}
