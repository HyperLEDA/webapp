import { ReactElement } from "react";
import { CellPrimitive, Column, CommonTable, Link } from "@leda/lib/ui";
import type { PreviewSubmitCrossmatchManualRow } from "../../clients/admin";
import { publicObjectUrl } from "../../origins";

const columns: Column[] = [
  { slug: "record_id", label: "record id" },
  { slug: "outcome", label: "assignment" },
  { slug: "pgc", label: "pgc" },
];

function renderPgc(pgc: number | null | undefined): CellPrimitive {
  if (pgc === null || pgc === undefined) {
    return "will assign a new pgc";
  }
  const objectLink = publicObjectUrl(pgc);
  return (
    <Link href={objectLink.href} external={objectLink.external}>
      {pgc}
    </Link>
  );
}

function previewTableRows(
  rows: PreviewSubmitCrossmatchManualRow[],
): Record<string, CellPrimitive>[] {
  return rows.map((row) => ({
    record_id: (
      <Link href={`/records/${row.record_id}`}>
        {row.designation?.trim() || row.record_id}
      </Link>
    ),
    outcome: row.outcome === "new" ? "new" : "existing",
    pgc: renderPgc(row.pgc),
  }));
}

export function SubmitCrossmatchManualPreview({
  sampleCount,
  totalCount,
  newCount,
  existingCount,
  rows,
}: {
  sampleCount: number;
  totalCount: number;
  newCount: number;
  existingCount: number;
  rows: PreviewSubmitCrossmatchManualRow[];
}): ReactElement {
  return (
    <section className="mt-8 w-full min-w-0 space-y-4">
      <div>
        <h3 className="font-semibold text-primary mb-1">Preview</h3>
        <p className="text-sm text-muted">
          {totalCount} records have a single manual choice. This sample has{" "}
          {sampleCount} of them: {existingCount} existing and {newCount} new.
        </p>
      </div>
      {sampleCount === 0 ? (
        <p className="text-sm text-muted">
          No records have a single manual choice.
        </p>
      ) : (
        <CommonTable columns={columns} data={previewTableRows(rows)} />
      )}
    </section>
  );
}
