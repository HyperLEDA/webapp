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

export const ADDITIONAL_OBJECTS_LABEL = "Additional objects";
export const ADDITIONAL_OBJECTS_COLOR = "#84cc16";

export function skyLegendEntries(
  ellipses: LabeledEllipse[] | undefined,
  options?: { additionalObjects?: boolean },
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

  if (options?.additionalObjects) {
    entries.push({
      label: ADDITIONAL_OBJECTS_LABEL,
      color: ADDITIONAL_OBJECTS_COLOR,
    });
  }

  return entries;
}

export function SkyLegend({
  entries,
  hiddenLabels,
  onToggle,
}: {
  entries: SkyLegendEntry[];
  hiddenLabels?: ReadonlySet<string>;
  onToggle?: (label: string) => void;
}): ReactElement | null {
  if (entries.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-4 text-sm text-muted">
      {entries.map((entry) => {
        const hidden = hiddenLabels?.has(entry.label) ?? false;
        if (onToggle) {
          return (
            <button
              key={`${entry.label}-${entry.color}`}
              type="button"
              onClick={() => onToggle(entry.label)}
              className={`inline-flex items-center gap-1.5 transition-opacity hover:text-primary ${
                hidden ? "opacity-50 line-through" : ""
              }`}
            >
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: entry.color }}
                aria-hidden="true"
              />
              {entry.label}
            </button>
          );
        }

        return (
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
        );
      })}
    </div>
  );
}
