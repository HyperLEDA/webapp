import { ReactElement, ReactNode, useEffect, useState } from "react";
import { MdCheck, MdContentCopy, MdNorthEast } from "react-icons/md";
import { Link as RouterLink, useParams } from "react-router-dom";
import {
  Button,
  Card,
  CellPrimitive,
  CommonTable,
  ErrorPage,
  Link,
  Markdown,
  type Column,
} from "@leda/lib/ui";
import { getCatalog } from "./docs";
import { TapTableName } from "./TapTableName";

function exampleRowsQuery(table: string): string {
  return `SELECT TOP 25 * FROM ${table}`;
}

function CopyableCell({
  text,
  children,
}: {
  text: string;
  children: ReactNode;
}): ReactElement {
  const [copied, setCopied] = useState(false);

  async function handleCopy(): Promise<void> {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1000);
  }

  return (
    <div className="group relative flex items-center justify-between gap-2">
      <div>{children}</div>
      <Button
        type="button"
        onClick={() => {
          void handleCopy();
        }}
        className="opacity-0 transition-opacity group-hover:opacity-100"
      >
        {copied ? (
          <MdCheck className="text-muted" />
        ) : (
          <MdContentCopy className="text-muted" />
        )}
      </Button>
    </div>
  );
}

function renderName(name: CellPrimitive): ReactElement {
  const value = String(name);
  return (
    <CopyableCell text={value}>
      <p className="font-mono tracking-tight">{value}</p>
    </CopyableCell>
  );
}

function renderUcd(ucd: CellPrimitive): ReactElement {
  const value = String(ucd);
  if (!value) {
    return <div />;
  }

  return (
    <CopyableCell text={value}>
      <div>
        {value.split(";").map((word, index) => (
          <div
            key={`${word}-${index}`}
            className="inline-block bg-surface-2 border-2 border-border text-primary rounded px-1.5 py-0.5 text-sm mr-0.5 mb-0.5"
          >
            {word}
          </div>
        ))}
      </div>
    </CopyableCell>
  );
}

const columnTableColumns: Column[] = [
  { slug: "Name", renderCell: renderName },
  { slug: "Description" },
  { slug: "Unit" },
  {
    slug: "UCD",
    renderCell: renderUcd,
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
        <Link href="/description">Back to Description & Catalogs</Link>
      </ErrorPage>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card
        title={catalog.title}
        variant="block"
        headerControls={
          <div className="flex items-center gap-2">
            <TapTableName table={catalog.table} />
            <RouterLink
              to={`/sql?q=${encodeURIComponent(exampleRowsQuery(catalog.table))}`}
              className="inline-flex items-center gap-1.5 bg-surface-2 border-2 border-border text-primary rounded px-1.5 py-0.5 text-sm hover:opacity-80 transition-opacity"
            >
              Example rows
              <MdNorthEast size={14} />
            </RouterLink>
          </div>
        }
      >
        <p className="text-muted mb-4">{catalog.description}</p>
        <Markdown blocks>{catalog.markdown}</Markdown>
      </Card>
      <CommonTable
        columns={columnTableColumns}
        data={catalog.columns.map((column) => ({
          Name: column.name,
          Description: column.description,
          Unit: column.unit ?? "",
          UCD: column.ucd,
        }))}
      />
    </div>
  );
}
