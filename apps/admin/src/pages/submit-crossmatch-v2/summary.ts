export type AcceptMode = "no_candidates" | "exactly_one" | "both";
export type RulesMode = "and" | "or";

export interface SubmitCrossmatchV2SummaryInput {
  rulesMode: RulesMode;
  useRadius: boolean;
  radiusArcsec: number;
  useName: boolean;
  useClaimedPgc: boolean;
  pgcColumn: string;
  useRedshift: boolean;
  redshiftTolerance: number;
  useNature: boolean;
  usePValue: boolean;
  pValueMin: number;
  useCustomRule: boolean;
  acceptMode: AcceptMode;
}

function rulePhrases(input: SubmitCrossmatchV2SummaryInput): string[] {
  const phrases: string[] = [];
  if (input.useRadius) {
    const radius = Number.isFinite(input.radiusArcsec) ? input.radiusArcsec : 0;
    phrases.push(`within ${radius}″`);
  }
  if (input.useName) {
    phrases.push("have a matching name");
  }
  if (input.useClaimedPgc) {
    const column = input.pgcColumn.trim();
    phrases.push(
      column
        ? `match the claimed PGC in column ${column}`
        : "match the claimed PGC",
    );
  }
  if (input.useRedshift) {
    const tolerance = Number.isFinite(input.redshiftTolerance)
      ? input.redshiftTolerance
      : 0;
    phrases.push(`differ in redshift by less than ${tolerance}`);
  }
  if (input.useNature) {
    phrases.push("have a compatible object type");
  }
  if (input.usePValue) {
    const minP = Number.isFinite(input.pValueMin) ? input.pValueMin : 0;
    phrases.push(`have a p-value of at least ${minP}`);
  }
  if (input.useCustomRule) {
    phrases.push("satisfies the custom rule");
  }
  return phrases;
}

function joinPhrases(phrases: string[], mode: RulesMode): string {
  if (phrases.length === 1) {
    return phrases[0];
  }
  const joiner = mode === "and" ? " and " : " or ";
  if (phrases.length === 2) {
    return `${phrases[0]}${joiner}${phrases[1]}`;
  }
  const head = phrases.slice(0, -1).join(", ");
  return `${head},${joiner}${phrases[phrases.length - 1]}`;
}

function acceptSentence(acceptMode: AcceptMode): string {
  switch (acceptMode) {
    case "no_candidates":
      return "Mint a new PGC when there are 0 matches.";
    case "exactly_one":
      return "Assign the PGC when there is exactly 1 match.";
    case "both":
      return "Mint a new PGC when there are 0 matches, or assign the PGC when there is exactly 1.";
    default: {
      const _exhaustive: never = acceptMode;
      return _exhaustive;
    }
  }
}

export function summary(input: SubmitCrossmatchV2SummaryInput): string {
  const phrases = rulePhrases(input);
  const parts: string[] = [];
  if (phrases.length === 0) {
    parts.push("Keep every selection candidate as a match.");
  } else {
    parts.push(
      `A candidate is a match if it ${joinPhrases(phrases, input.rulesMode)}.`,
    );
  }
  parts.push(acceptSentence(input.acceptMode));
  return parts.join(" ");
}
