import { MouseEvent, ReactElement } from "react";
import { MdCheck, MdClose, MdMyLocation } from "react-icons/md";
import { Button, CellPrimitive, Column, CommonTable, Link } from "@leda/lib/ui";
import type {
  PreviewSubmitCrossmatchV2Neighbor,
  PreviewSubmitCrossmatchV2Row,
} from "../../clients/admin";
import { publicObjectUrl } from "../../origins";

const columns: Column[] = [
  { slug: "locate", label: "" },
  { slug: "record_id", label: "record id" },
  { slug: "assignment", label: "assignment" },
  { slug: "candidates", label: "candidates" },
  { slug: "rules", label: "rules" },
];

const candidateLinkClassName =
  "text-accent hover:opacity-80 transition-opacity";

function stopRowClick(event: MouseEvent): void {
  event.stopPropagation();
}

function renderLocate(
  row: PreviewSubmitCrossmatchV2Row,
  onLocate: (recordId: string) => void,
): CellPrimitive {
  if (
    row.ra === null ||
    row.ra === undefined ||
    row.dec === null ||
    row.dec === undefined
  ) {
    return <div />;
  }
  return (
    <Button
      type="button"
      transparent
      hoverText="Locate"
      onClick={(event) => {
        event.stopPropagation();
        onLocate(row.record_id);
      }}
    >
      <MdMyLocation className="w-4 h-4 text-muted" />
    </Button>
  );
}

function renderAssignment(
  outcome: string,
  pgc: number | null | undefined,
  neighbors: PreviewSubmitCrossmatchV2Neighbor[],
): CellPrimitive {
  if (outcome === "new" || pgc === null || pgc === undefined) {
    return "will assign a new pgc";
  }
  const objectLink = publicObjectUrl(pgc);
  const name =
    neighbors.find((neighbor) => neighbor.pgc === pgc)?.design?.trim() ||
    "no name available";
  return (
    <span>
      will assign pgc{" "}
      <Link href={objectLink.href} external={objectLink.external}>
        {pgc}
      </Link>
      {` (${name})`}
    </span>
  );
}

function renderCandidates(
  candidates: number[],
  neighbors: PreviewSubmitCrossmatchV2Neighbor[],
): CellPrimitive {
  if (candidates.length === 0) {
    return "—";
  }
  const neighborByPgc = new Map(
    neighbors.map((neighbor) => [neighbor.pgc, neighbor]),
  );
  return (
    <span className="flex flex-col items-start gap-0.5" onClick={stopRowClick}>
      {candidates.map((pgc) => {
        const neighbor = neighborByPgc.get(pgc);
        const objectLink = publicObjectUrl(pgc);
        const label = neighbor?.design?.trim() || String(pgc);
        return (
          <span key={pgc}>
            <a
              href={objectLink.href}
              target="_blank"
              rel="noopener noreferrer"
              className={candidateLinkClassName}
            >
              {label}
            </a>
            {neighbor?.distance_arcsec !== null &&
            neighbor?.distance_arcsec !== undefined
              ? ` (${neighbor.distance_arcsec.toFixed(1)}″)`
              : null}
          </span>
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
  onLocate: (recordId: string) => void,
): Record<string, CellPrimitive>[] {
  return rows.map((row) => ({
    locate: renderLocate(row, onLocate),
    record_id: (
      <span onClick={stopRowClick}>
        <Link href={`/records/${row.record_id}`}>
          {row.designation?.trim() || row.record_id}
        </Link>
      </span>
    ),
    assignment: renderAssignment(row.outcome, row.pgc, row.neighbors ?? []),
    candidates: renderCandidates(row.candidates, row.neighbors ?? []),
    rules: renderRules(row.rules),
  }));
}

function approxCount(percent: number, total: number): number {
  return Math.round((percent / 100) * total);
}

export function SubmitCrossmatchV2Preview({
  sampleCount,
  totalCount,
  newCount,
  existingCount,
  eligiblePercent,
  rows,
  onLocate,
}: {
  sampleCount: number;
  totalCount: number;
  newCount: number;
  existingCount: number;
  eligiblePercent: number;
  rows: PreviewSubmitCrossmatchV2Row[];
  onLocate: (recordId: string) => void;
}): ReactElement {
  const existingPercent =
    sampleCount > 0 ? Math.round((1000 * existingCount) / sampleCount) / 10 : 0;
  const newPercent =
    sampleCount > 0 ? Math.round((1000 * newCount) / sampleCount) / 10 : 0;
  const approxEligible = approxCount(eligiblePercent, totalCount);
  const approxExisting = approxCount(existingPercent, approxEligible);
  const approxNew = approxCount(newPercent, approxEligible);
  return (
    <section className="mt-8 w-full min-w-0 space-y-4">
      <div>
        <h3 className="font-semibold text-primary mb-1">Preview</h3>
        <p className="text-sm text-muted">
          Approximately {eligiblePercent}% (~{approxEligible}) of records in
          this table pass filters above. {existingPercent}% (~{approxExisting})
          will be assigned an existing PGC and {newPercent}% (~{approxNew}) will
          get a new one.
        </p>
      </div>
      {sampleCount === 0 ? (
        <p className="text-sm text-muted">
          No records satisfy your criteria for this sample.
        </p>
      ) : (
        <CommonTable
          columns={columns}
          data={previewTableRows(rows, onLocate)}
        />
      )}
    </section>
  );
}
