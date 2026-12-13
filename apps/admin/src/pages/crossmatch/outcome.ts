export type CandidateCountLabel = "0" | "1" | ">1";

export type PreviewSkyNeighbor = {
  pgc: number;
  ra?: number | null;
  dec?: number | null;
  distance_arcsec?: number | null;
  design?: string | null;
};

export type PreviewSkyRow = {
  record_id: string;
  designation?: string | null;
  ra?: number | null;
  dec?: number | null;
  neighbors: PreviewSkyNeighbor[];
  status?: string;
  triage?: string;
};

export function candidateCountLabel(status: string): CandidateCountLabel {
  if (status === "existing") {
    return "1";
  }
  if (status === "colliding") {
    return ">1";
  }
  return "0";
}
