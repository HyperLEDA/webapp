import { ReactElement, useEffect, useMemo, useState } from "react";
import { SkyViewer, type SkyEllipse, type SkySource } from "@leda/lib/ui";
import type { PreviewSkyRow } from "./outcome";

const RECORD_COLOR = "#38bdf8";
const NEIGHBOR_COLOR = "#94a3b8";
const SEARCH_RADIUS_COLOR = "#38bdf8";

function sourcesForRow(row: PreviewSkyRow): SkySource[] {
  const designation = row.designation?.trim();
  const recordSource: SkySource | null =
    row.ra !== null &&
    row.ra !== undefined &&
    row.dec !== null &&
    row.dec !== undefined
      ? {
          ra: row.ra,
          dec: row.dec,
          label: designation || row.record_id,
          id: row.record_id,
          color: RECORD_COLOR,
          description: "record",
        }
      : null;

  const neighbors: SkySource[] = row.neighbors.flatMap((neighbor) => {
    if (
      neighbor.ra === null ||
      neighbor.ra === undefined ||
      neighbor.dec === null ||
      neighbor.dec === undefined
    ) {
      return [];
    }
    return [
      {
        ra: neighbor.ra,
        dec: neighbor.dec,
        label: neighbor.design?.trim() || `PGC ${neighbor.pgc}`,
        id: neighbor.pgc,
        color: NEIGHBOR_COLOR,
        description:
          neighbor.distance_arcsec === null ||
          neighbor.distance_arcsec === undefined
            ? "candidate"
            : `${neighbor.distance_arcsec}"`,
      },
    ];
  });

  return recordSource ? [recordSource, ...neighbors] : neighbors;
}

function fovForRadius(radiusArcsec: number): number {
  const diameterDeg = (2 * radiusArcsec) / 3600;
  return Math.max(0.01, diameterDeg * 3);
}

function fovForRow(row: PreviewSkyRow, radiusArcsec: number): number {
  const maxNeighborArcsec = row.neighbors.reduce((max, neighbor) => {
    if (
      neighbor.distance_arcsec === null ||
      neighbor.distance_arcsec === undefined
    ) {
      return max;
    }
    return Math.max(max, neighbor.distance_arcsec);
  }, 0);
  return Math.max(fovForRadius(radiusArcsec), fovForRadius(maxNeighborArcsec));
}

function firstSkyRowId(rows: PreviewSkyRow[]): string | null {
  const row = rows.find(
    (item) =>
      item.ra !== null &&
      item.ra !== undefined &&
      item.dec !== null &&
      item.dec !== undefined,
  );
  return row?.record_id ?? null;
}

export function CrossmatchSkyPanel({
  rows,
  radiusArcsec,
  selectedRecordId,
  showSearchRadius = true,
}: {
  rows: PreviewSkyRow[];
  radiusArcsec: number;
  selectedRecordId: string | null;
  showSearchRadius?: boolean;
}): ReactElement {
  const selected =
    rows.find((row) => row.record_id === selectedRecordId) ??
    rows.find(
      (row) =>
        row.ra !== null &&
        row.ra !== undefined &&
        row.dec !== null &&
        row.dec !== undefined,
    ) ??
    null;

  const sources = useMemo(
    () => (selected ? sourcesForRow(selected) : []),
    [selected],
  );

  const searchEllipse = useMemo((): SkyEllipse[] => {
    if (
      !showSearchRadius ||
      !selected ||
      selected.ra === null ||
      selected.ra === undefined ||
      selected.dec === null ||
      selected.dec === undefined
    ) {
      return [];
    }
    const radiusDeg = radiusArcsec / 3600;
    return [
      {
        ra: selected.ra,
        dec: selected.dec,
        aDeg: radiusDeg,
        bDeg: radiusDeg,
        color: SEARCH_RADIUS_COLOR,
      },
    ];
  }, [radiusArcsec, selected, showSearchRadius]);

  if (rows.length === 0) {
    return (
      <aside className="relative h-full min-h-[28rem] w-full min-w-0 overflow-hidden rounded border border-border bg-surface-2 lg:min-h-0">
        <div className="absolute inset-0 p-4 text-sm text-muted">
          Run preview to see sky matches.
        </div>
      </aside>
    );
  }

  if (
    !selected ||
    selected.ra === null ||
    selected.ra === undefined ||
    selected.dec === null ||
    selected.dec === undefined
  ) {
    return (
      <aside className="relative h-full min-h-[28rem] w-full min-w-0 overflow-hidden rounded border border-border bg-surface-2 lg:min-h-0">
        <div className="absolute inset-0 p-4 text-sm text-muted">
          No preview rows have coordinates for a sky view.
        </div>
      </aside>
    );
  }

  return (
    <aside className="relative h-full min-h-[28rem] w-full min-w-0 overflow-hidden rounded border border-border bg-surface-2 lg:min-h-0">
      <div className="absolute inset-0 flex flex-col p-4">
        <SkyViewer
          key={selected.record_id}
          ra={selected.ra}
          dec={selected.dec}
          fov={fovForRow(selected, radiusArcsec)}
          className="min-h-0 w-full flex-1"
          additionalSources={sources}
          ellipses={searchEllipse}
        />
      </div>
    </aside>
  );
}

export function useCrossmatchSkySelection(
  rows: PreviewSkyRow[] | null,
): [string | null, (recordId: string) => void] {
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);

  useEffect(() => {
    if (!rows) {
      setSelectedRecordId(null);
      return;
    }
    setSelectedRecordId((current) => {
      if (current && rows.some((row) => row.record_id === current)) {
        return current;
      }
      return firstSkyRowId(rows);
    });
  }, [rows]);

  return [selectedRecordId, setSelectedRecordId];
}
