import type { ReactElement } from "react";

export type SkyLegendEntry = {
  label: string;
  color: string;
};

type LabeledEllipse = {
  label?: string;
  color?: string;
};

const DEFAULT_ELLIPSE_COLOR = "#38bdf8";

export function skyLegendEntries(
  ellipses: LabeledEllipse[] | undefined,
): SkyLegendEntry[] {
  const entries: SkyLegendEntry[] = [];
  const seen = new Set<string>();

  for (const ellipse of ellipses ?? []) {
    if (ellipse.label === undefined || ellipse.label === "") {
      continue;
    }
    const color = ellipse.color ?? DEFAULT_ELLIPSE_COLOR;
    const key = `${ellipse.label}\0${color}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    entries.push({ label: ellipse.label, color });
  }

  return entries;
}

export function SkyLegend({
  entries,
}: {
  entries: SkyLegendEntry[];
}): ReactElement | null {
  if (entries.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-4 text-sm text-muted">
      {entries.map((entry) => (
        <span
          key={`${entry.label}-${entry.color}`}
          className="inline-flex items-center gap-1.5"
        >
          <span
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: entry.color }}
            aria-hidden="true"
          />
          {entry.label}
        </span>
      ))}
    </div>
  );
}
