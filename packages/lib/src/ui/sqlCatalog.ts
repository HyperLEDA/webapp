export type SqlCatalogColumn = {
  name: string;
  description?: string | null;
  datatype?: string;
};

export type SqlCatalogTable = {
  name: string;
  description?: string | null;
  columns?: SqlCatalogColumn[] | null;
};

export type SqlCatalogSchema = {
  schema_name: string;
  tables: SqlCatalogTable[];
};
