export interface SelectCrossmatchSummaryInput {
  useCoordinates: boolean;
  useNames: boolean;
  usePgc: boolean;
  radiusArcsec: number;
  pgcColumn: string;
}

export function summary(input: SelectCrossmatchSummaryInput): string {
  const phrases: string[] = [];
  if (input.useCoordinates) {
    const radius = Number.isFinite(input.radiusArcsec) ? input.radiusArcsec : 0;
    phrases.push(`are within ${radius}″`);
  }
  if (input.useNames) {
    phrases.push("have a matching name");
  }
  if (input.usePgc) {
    const column = input.pgcColumn.trim();
    phrases.push(
      column
        ? `match the claimed PGC in column ${column}`
        : "match the claimed PGC",
    );
  }
  if (phrases.length === 0) {
    return "Select at least one candidate channel.";
  }
  if (phrases.length === 1) {
    return `Select candidates that ${phrases[0]}.`;
  }
  if (phrases.length === 2) {
    return `Select candidates that ${phrases[0]} or ${phrases[1]}.`;
  }
  const head = phrases.slice(0, -1).join(", ");
  return `Select candidates that ${head}, or ${phrases[phrases.length - 1]}.`;
}
