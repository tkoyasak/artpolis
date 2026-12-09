import { $hovered } from "../../lib/hover.ts";

export type SelectionDeps = {
  isTouch: () => boolean;
  focused: () => string | null;
  close: () => void;
  goTo: (href: string) => void;
  revealRow: (href: string) => void;
};

export function createSelection(deps: SelectionDeps) {
  let armed: string | null = null;

  const select = (href: string | null) => {
    armed = href;
    $hovered.set(href === null ? null : { marker: href });
  };

  return {
    hover: (href: string) => $hovered.set({ marker: href }),
    clear: () => select(null),
    reseed: (href: string | undefined) => select(href ?? null),
    activate: (href: string) => {
      if (deps.focused() === href) {
        deps.close();
      } else if (deps.isTouch() && armed !== href) {
        select(href);
        deps.revealRow(href);
      } else {
        deps.goTo(href);
      }
    },
  };
}

if (import.meta.vitest) {
  const { beforeEach, expect, test, vi } = import.meta.vitest;

  const setup = ({ touch = true, focused = null as string | null } = {}) => {
    const deps = {
      isTouch: () => touch,
      focused: () => focused,
      close: vi.fn(),
      goTo: vi.fn(),
      revealRow: vi.fn(),
    };
    return { deps, selection: createSelection(deps) };
  };

  beforeEach(() => $hovered.set(null));

  test("on touch, a marker's first tap selects it — hover role plus its row scrolled into view — and only a second tap navigates", () => {
    const { deps, selection } = setup();
    selection.activate("/projects/foo");
    expect($hovered.get()).toEqual({ marker: "/projects/foo" });
    expect(deps.revealRow).toHaveBeenCalledWith("/projects/foo");
    expect(deps.goTo).not.toHaveBeenCalled();
    selection.activate("/projects/foo");
    expect(deps.goTo).toHaveBeenCalledWith("/projects/foo");
  });

  test("a tap's synthesized mouseenter does not arm the marker, or every first tap would navigate", () => {
    const { deps, selection } = setup();
    selection.hover("/projects/foo");
    selection.activate("/projects/foo");
    expect(deps.goTo).not.toHaveBeenCalled();
  });

  test("clearing the hover disarms the latch, so a marker never navigates without its ring showing", () => {
    const { deps, selection } = setup();
    selection.activate("/projects/foo");
    selection.clear();
    expect($hovered.get()).toBeNull();
    selection.activate("/projects/foo");
    expect(deps.goTo).not.toHaveBeenCalled();
  });

  test("tapping a different marker moves the selection instead of navigating", () => {
    const { deps, selection } = setup();
    selection.activate("/projects/foo");
    selection.activate("/kap92/bar");
    expect($hovered.get()).toEqual({ marker: "/kap92/bar" });
    expect(deps.goTo).not.toHaveBeenCalled();
  });

  test("a swap re-seeds the latch with the hover, so a marker still ringed after the swap navigates on its next tap", () => {
    const { deps, selection } = setup();
    selection.reseed("/projects/foo");
    expect($hovered.get()).toEqual({ marker: "/projects/foo" });
    selection.activate("/projects/foo");
    expect(deps.goTo).toHaveBeenCalledWith("/projects/foo");
  });

  test("with a mouse, one click navigates", () => {
    const { deps, selection } = setup({ touch: false });
    selection.activate("/projects/foo");
    expect(deps.goTo).toHaveBeenCalledWith("/projects/foo");
  });

  test("activating a detail page's focused marker closes the page, on touch too — on /status/<id> the marker is the visited entry's, not the page's own href", () => {
    const { deps, selection } = setup({ focused: "/projects/foo" });
    selection.activate("/projects/foo");
    expect(deps.close).toHaveBeenCalled();
    expect(deps.goTo).not.toHaveBeenCalled();
  });
}
