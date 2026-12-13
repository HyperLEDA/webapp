import { Fragment, ReactElement } from "react";
import { CellPrimitive, Column, CommonTable, Link } from "@leda/lib/ui";
import type {
  PreviewSelectCrossmatchCandidateCountStat,
  PreviewSelectCrossmatchNeighbor,
  PreviewSelectCrossmatchRow,
} from "../../clients/admin";
import { publicObjectUrl } from "../../origins";

const sampleColumns: Column[] = [
  { slug: "record", label: "record" },
  { slug: "candidates", label: "candidates" },
];

const statsColumns: Column[] = [
  { slug: "candidates", label: "candidates" },
  { slug: "percent", label: "%" },
  { slug: "estimate", label: "estimate" },
];

const candidateLinkClassName =
  "text-accent hover:opacity-80 transition-opacity";

function renderCandidates(
  candidates: number[],
  neighbors: PreviewSelectCrossmatchNeighbor[],
): CellPrimitive {
  if (candidates.length === 0) {
    return "—";
  }
  const neighborByPgc = new Map(
    neighbors.map((neighbor) => [neighbor.pgc, neighbor]),
  );
  return (
    <span>
      {candidates.map((pgc, index) => {
        const neighbor = neighborByPgc.get(pgc);
        const objectLink = publicObjectUrl(pgc);
        const label = neighbor?.design?.trim() || String(pgc);
        return (
          <Fragment key={pgc}>
            {index > 0 ? ", " : null}
            <a
              href={objectLink.href}
              target="_blank"
              rel="noopener noreferrer"
              className={candidateLinkClassName}
            >
              {label}
            </a>
            {neighbor ? ` (${neighbor.distance_arcsec.toFixed(1)}″)` : null}
          </Fragment>
        );
      })}
    </span>
  );
}

function previewTableRows(
  rows: PreviewSelectCrossmatchRow[],
): Record<string, CellPrimitive>[] {
  return rows.map((row) => ({
    record: (
      <Link href={`/records/${row.record_id}`}>
        {row.designation?.trim() || row.record_id}
      </Link>
    ),
    candidates: renderCandidates(row.candidates, row.neighbors),
  }));
}

function foldCandidateCountStats(
  stats: PreviewSelectCrossmatchCandidateCountStat[],
  eligibleCount: number,
): Record<string, CellPrimitive>[] {
  let multiPercent = 0;
  const folded: { label: string; percent: number }[] = [];
  for (const stat of stats) {
    if (stat.candidate_count > 1) {
      multiPercent += stat.percent;
      continue;
    }
    folded.push({
      label: String(stat.candidate_count),
      percent: stat.percent,
    });
  }
  if (multiPercent > 0) {
    folded.push({
      label: ">1",
      percent: Math.round(multiPercent * 10) / 10,
    });
  }
  return folded.map((stat) => ({
    candidates: stat.label,
    percent: `${stat.percent}%`,
    estimate: Math.round((eligibleCount * stat.percent) / 100),
  }));
}

export function SelectCrossmatchPreview({
  totalCount,
  eligibleCount,
  sampleCount,
  candidateCountStats,
  rows,
}: {
  totalCount: number;
  eligibleCount: number;
  sampleCount: number;
  candidateCountStats: PreviewSelectCrossmatchCandidateCountStat[];
  rows: PreviewSelectCrossmatchRow[];
}): ReactElement {
  const statsRows = foldCandidateCountStats(candidateCountStats, eligibleCount);
  return (
    <section className="mt-8 w-full min-w-0 space-y-4">
      <div>
        <h3 className="font-semibold text-primary mb-1">Preview</h3>
        <p className="text-sm text-muted">
          Based on a sample of {sampleCount} records. {eligibleCount} records
          pass row filter. {totalCount} records total.
        </p>
      </div>
      {statsRows.length > 0 ? (
        <CommonTable columns={statsColumns} data={statsRows} />
      ) : null}
      {sampleCount === 0 ? (
        <p className="text-sm text-muted">
          No records satisfy your criteria for this sample.
        </p>
      ) : (
        <>
          {rows.length > 0 && rows.length < sampleCount ? (
            <p className="text-sm text-muted">
              Showing first {rows.length} sample rows
            </p>
          ) : null}
          <CommonTable columns={sampleColumns} data={previewTableRows(rows)} />
        </>
      )}
    </section>
  );
}
