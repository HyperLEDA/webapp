import React, { ReactElement, ReactNode, useEffect } from "react";
import { MdNorthEast } from "react-icons/md";
import { Link as RouterLink, useParams } from "react-router-dom";
import {
  Card,
  CellPrimitive,
  CommonTable,
  ErrorPage,
  Link,
  Markdown,
  Stack,
  type Column,
} from "@leda/lib/ui";
import { getCatalog } from "./docs";
import { TapTableName } from "./TapTableName";

function exampleRowsQuery(table: string): string {
  return `SELECT TOP 25 * FROM ${table}`;
}

function CatalogHeaderControls({ table }: { table: string }): ReactElement {
  return (
    <div className="flex items-center gap-1">
      <TapTableName table={table} />
      <RouterLink
        to={`/sql?q=${encodeURIComponent(exampleRowsQuery(table))}`}
        className="inline-flex items-center gap-1.5 bg-surface-2 border-2 border-border text-primary rounded px-1.5 py-0.5 text-sm hover:opacity-80 transition-opacity"
      >
        Example rows
        <MdNorthEast size={14} />
      </RouterLink>
    </div>
  );
}

function renderMarkdownCell(value: CellPrimitive): ReactNode {
  if (React.isValidElement(value)) {
    return value;
  }
  return <Markdown>{String(value)}</Markdown>;
}

const columnTableColumns: Column[] = [
  { slug: "Name", renderCell: renderMarkdownCell },
  { slug: "Description", renderCell: renderMarkdownCell },
  { slug: "Unit", renderCell: renderMarkdownCell },
  {
    slug: "UCD",
    renderCell: renderMarkdownCell,
    hint: (
      <p>
        Unified Content Descriptor. Describes astronomical quantities in a
        structured way. For more information see{" "}
        <Link href="https://www.ivoa.net/documents/latest/UCD.html" external>
          IVOA Recommendation
        </Link>
        .
      </p>
    ),
  },
];

export function CatalogDescriptionPage(): ReactElement {
  const { catalogId = "" } = useParams();
  const catalog = getCatalog(catalogId);

  useEffect(() => {
    document.title = catalog
      ? `${catalog.title} | LEDA`
      : "Catalog not found | LEDA";
  }, [catalog]);

  if (!catalog) {
    return (
      <ErrorPage
        title="Catalog not found"
        message={`No description is available for catalog "${catalogId}".`}
      >
        <Link href="/overview">Back to Overview</Link>
      </ErrorPage>
    );
  }

  return (
    <Stack>
      <Card
        title={catalog.title}
        variant="block"
        headerControls={<CatalogHeaderControls table={catalog.table} />}
      >
        <Markdown blocks>{catalog.markdown}</Markdown>
      </Card>
      <CommonTable
        columns={columnTableColumns}
        data={catalog.columns.map((column) => ({
          Name: `\`${column.name}\``,
          Description: column.description,
          Unit: column.unit ? `\`${column.unit}\`` : "",
          UCD: column.ucd ? `\`${column.ucd}\`` : "",
        }))}
      />
    </Stack>
  );
}
