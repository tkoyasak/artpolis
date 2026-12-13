// An in-memory astro:content for unit tests. A test file mocks the module with
//   vi.mock("astro:content", () => import("<path>/tests/astro-content.ts"));
// and fills `collections` per test (reset in beforeEach with resetCollections).

type Collection = "projects" | "kap92";
type Ref = { collection: Collection; id: string };

type BuiltData = {
  name: string;
  architects: string[];
  use: string;
  municipality: string;
  lat: number;
  lng: number;
  completedYear?: number;
};

type CatalogFixture = {
  collection: Collection;
  id: string;
  filePath: string;
  data: BuiltData | { name: string; unbuilt: string };
};

type StatusFixture = { id: string; data: { entry: Ref } };

export const collections = {
  projects: [] as CatalogFixture[],
  kap92: [] as CatalogFixture[],
  status: [] as StatusFixture[],
};

export function resetCollections(): void {
  collections.projects = [];
  collections.kap92 = [];
  collections.status = [];
}

export async function getCollection(name: keyof typeof collections) {
  return collections[name];
}

export async function getEntry(ref: Ref) {
  return collections[ref.collection].find((entry) => entry.id === ref.id);
}

const filePath = (collection: Collection, id: string, number: number) =>
  `src/content/${collection}/${String(number).padStart(4, "0")}.${id}.md`;

export const catalogEntry = (
  collection: Collection,
  id: string,
  { number = 1, ...data }: Partial<BuiltData> & { number?: number } = {},
): CatalogFixture => ({
  collection,
  id,
  filePath: filePath(collection, id, number),
  data: {
    name: id,
    architects: ["someone"],
    use: "hall",
    municipality: "kumamoto",
    lat: 32.8,
    lng: 130.7,
    ...data,
  },
});

export const unbuiltEntry = (collection: Collection, id: string, number = 1): CatalogFixture => ({
  collection,
  id,
  filePath: filePath(collection, id, number),
  data: { name: id, unbuilt: "構想のみ" },
});

export const visit = (id: string, entry: Ref): StatusFixture => ({
  id,
  data: { entry: { collection: entry.collection, id: entry.id } },
});
