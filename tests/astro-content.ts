// An in-memory astro:content for unit tests. A test file mocks the module with
//   vi.mock("astro:content", () => import("<path>/tests/astro-content.ts"));
// and fills `collections` per test (reset in beforeEach with resetCollections).

type Collection = "projects" | "kap92";
type Ref = { collection: Collection; id: string };

type CatalogFixture = {
  collection: Collection;
  id: string;
  data: {
    number: number;
    name: string;
    architects: string[];
    use: string;
    municipality: string;
    lat: number;
    lng: number;
    completedYear?: number;
  };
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

export const catalogEntry = (
  collection: Collection,
  id: string,
  data: Partial<CatalogFixture["data"]> = {},
): CatalogFixture => ({
  collection,
  id,
  data: {
    number: 1,
    name: id,
    architects: ["someone"],
    use: "hall",
    municipality: "kumamoto",
    lat: 32.8,
    lng: 130.7,
    ...data,
  },
});

export const visit = (id: string, entry: Ref): StatusFixture => ({
  id,
  data: { entry: { collection: entry.collection, id: entry.id } },
});
