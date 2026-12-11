import { ReactElement } from "react";
import { MdCheck, MdClose } from "react-icons/md";
import { CellPrimitive, Column, CommonTable, Link } from "@leda/lib/ui";
import type { PreviewSubmitCrossmatchV2Row } from "../../clients/admin";
import { publicObjectUrl } from "../../origins";

const columns: Column[] = [
  { slug: "record_id", label: "record id" },
  { slug: "outcome", label: "outcome" },
  { slug: "pgc", label: "pgc" },
  { slug: "candidates", label: "candidates" },
  { slug: "surviving", label: "surviving" },
  { slug: "rules", label: "rules" },
];

function renderPgc(pgc: number | null | undefined): CellPrimitive {
  if (pgc === null || pgc === undefined) {
    return "new one";
  }
  const objectLink = publicObjectUrl(pgc);
  return (
    <Link href={objectLink.href} external={objectLink.external}>
      {pgc}
    </Link>
  );
}

function renderPgcList(pgcs: number[]): CellPrimitive {
  if (pgcs.length === 0) {
    return "—";
  }
  return (
    <span className="inline-flex flex-wrap gap-x-2 gap-y-1">
      {pgcs.map((pgc) => {
        const objectLink = publicObjectUrl(pgc);
        return (
          <Link key={pgc} href={objectLink.href} external={objectLink.external}>
            {pgc}
          </Link>
        );
      })}
    </span>
  );
}

function renderRules(
  rules: PreviewSubmitCrossmatchV2Row["rules"],
): CellPrimitive {
  if (rules === null || rules === undefined) {
    return "—";
  }
  const entries = Object.entries(rules);
  if (entries.length === 0) {
    return "—";
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      {entries.map(([name, matched]) => (
        <span key={name} className="inline-flex items-center gap-0.5">
          {name}
          {matched ? (
            <MdCheck className="w-4 h-4 text-green-600" />
          ) : (
            <MdClose className="w-4 h-4 text-red-500" />
          )}
        </span>
      ))}
    </span>
  );
}

function previewTableRows(
  rows: PreviewSubmitCrossmatchV2Row[],
): Record<string, CellPrimitive>[] {
  return rows.map((row) => ({
    record_id: <Link href={`/records/${row.record_id}`}>{row.record_id}</Link>,
    outcome: row.outcome,
    pgc: renderPgc(row.pgc),
    candidates: renderPgcList(row.candidates),
    surviving: renderPgcList(row.surviving_pgcs),
    rules: renderRules(row.rules),
  }));
}

export function SubmitCrossmatchV2Preview({
  sampleCount,
  newCount,
  existingCount,
  manualCount,
  eligiblePercent,
  hasRowFilter,
  rows,
}: {
  sampleCount: number;
  newCount: number;
  existingCount: number;
  manualCount: number;
  eligiblePercent: number;
  hasRowFilter: boolean;
  rows: PreviewSubmitCrossmatchV2Row[];
}): ReactElement {
  const denominator = hasRowFilter
    ? "records matching the row filter"
    : "records in this table";
  return (
    <section className="mt-8 w-full min-w-0 space-y-4">
      <div>
        <h3 className="font-semibold text-primary mb-1">Preview</h3>
        <p className="text-sm text-muted">
          Approximately {eligiblePercent}% of {denominator} are eligible
        </p>
        <p className="text-sm text-muted">
          Sample of {sampleCount} eligible records · {newCount} new ·{" "}
          {existingCount} existing · {manualCount} manual
          {rows.length > 0 && rows.length < sampleCount
            ? ` · showing first ${rows.length}`
            : null}
        </p>
      </div>
      {sampleCount === 0 ? (
        <p className="text-sm text-muted">
          No records satisfy your criteria for this sample.
        </p>
      ) : (
        <CommonTable columns={columns} data={previewTableRows(rows)} />
      )}
    </section>
  );
}
