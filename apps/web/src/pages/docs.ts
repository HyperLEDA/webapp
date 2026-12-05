import descriptionMarkdown from "../../docs/description.md?raw";
import catalogsJson from "../../docs/catalogs.json";

// SAFETY: Vite glob with `?raw` + `import: "default"` yields markdown strings keyed by path.
const docModules = import.meta.glob("../../docs/**/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

// SAFETY: Vite JSON glob with `import: "default"` yields parsed column arrays keyed by path.
const columnModules = import.meta.glob("../../docs/**/*.columns.json", {
  import: "default",
  eager: true,
}) as Record<string, CatalogColumn[]>;

export type CatalogColumn = {
  name: string;
  type: string;
  unit?: string;
  ucd: string;
  description: string;
};

export type Catalog = {
  catalog: string;
  table: string;
  title: string;
  description: string;
  docs: string;
  columns: CatalogColumn[];
  markdown: string;
};

function resolveDoc(relativePath: string): string {
  const key = `../../docs/${relativePath}`;
  if (!(key in docModules)) {
    throw new Error(`Missing doc: ${relativePath}`);
  }
  return docModules[key];
}

function resolveColumns(relativePath: string): CatalogColumn[] {
  const key = `../../docs/${relativePath}`;
  if (!(key in columnModules)) {
    throw new Error(`Missing columns: ${relativePath}`);
  }
  return columnModules[key];
}

export const descriptionDoc = descriptionMarkdown;

export const catalogs: Catalog[] = catalogsJson.map((entry) => ({
  catalog: entry.catalog,
  table: entry.table,
  title: entry.title,
  description: entry.description,
  docs: entry.docs,
  columns: resolveColumns(entry.columns),
  markdown: resolveDoc(entry.docs),
}));

export function getCatalog(id: string): Catalog | undefined {
  return catalogs.find((entry) => entry.catalog === id);
}
