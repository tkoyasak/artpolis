// An entry file is named `<number>.<id>.md`, the number zero-padded to four digits.
const ENTRY_FILE = /(?:^|\/)(\d{4})\.([a-z0-9][a-z0-9-]*)\.md$/;

export type EntryFile = { number: number; id: string };

export function parseEntryFile(path: string): EntryFile {
  const match = path.match(ENTRY_FILE);
  if (!match?.[1] || !match[2]) throw new Error(`not an entry file name: ${path}`);
  return { number: Number(match[1]), id: match[2] };
}

if (import.meta.vitest) {
  const { expect, test } = import.meta.vitest;

  test("the number and the id both come out of the file name, and the number stays out of the id", () => {
    expect(parseEntryFile("0088.amakusa-arbor.md")).toEqual({ number: 88, id: "amakusa-arbor" });
  });

  test("a path is read by its last segment, so the loader's relative path and a full filePath agree", () => {
    expect(parseEntryFile("src/content/kap92/0001.kumamoto-castle.md")).toEqual({
      number: 1,
      id: "kumamoto-castle",
    });
  });

  test("a name without a four-digit number, or with characters the URL would mangle, fails instead of producing an id", () => {
    expect(() => parseEntryFile("amakusa-arbor.md")).toThrow();
    expect(() => parseEntryFile("88.amakusa-arbor.md")).toThrow();
    expect(() => parseEntryFile("0088.Amakusa_Arbor.md")).toThrow();
  });
}
