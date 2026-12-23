export interface EquatorialPosition {
  ra: number;
  dec: number;
}

export interface DistanceCandidate {
  pgc: number;
  distanceArcsec: number | null;
}

export function angularDistanceArcsec(
  ra1: number,
  dec1: number,
  ra2: number,
  dec2: number,
): number {
  const dDec = dec1 - dec2;
  const dRa = (ra1 - ra2) * Math.cos((((dec1 + dec2) / 2) * Math.PI) / 180);
  return Math.hypot(dDec, dRa) * 3600;
}

export function candidateDistanceArcsec(
  record: EquatorialPosition | null | undefined,
  candidate: EquatorialPosition | null | undefined,
): number | null {
  if (
    !record ||
    !candidate ||
    !Number.isFinite(record.ra) ||
    !Number.isFinite(record.dec) ||
    !Number.isFinite(candidate.ra) ||
    !Number.isFinite(candidate.dec)
  ) {
    return null;
  }
  return angularDistanceArcsec(
    record.ra,
    record.dec,
    candidate.ra,
    candidate.dec,
  );
}

export function formatDistanceSuffix(
  distanceArcsec: number | null | undefined,
): string {
  if (
    distanceArcsec === null ||
    distanceArcsec === undefined ||
    !Number.isFinite(distanceArcsec)
  ) {
    return "";
  }
  return ` (${distanceArcsec.toFixed(1)}″)`;
}

export function compareCandidatesByDistance(
  left: DistanceCandidate,
  right: DistanceCandidate,
): number {
  const leftMissing =
    left.distanceArcsec === null || !Number.isFinite(left.distanceArcsec);
  const rightMissing =
    right.distanceArcsec === null || !Number.isFinite(right.distanceArcsec);
  if (leftMissing !== rightMissing) {
    return leftMissing ? 1 : -1;
  }
  if (!leftMissing && !rightMissing) {
    const leftDistance = left.distanceArcsec ?? 0;
    const rightDistance = right.distanceArcsec ?? 0;
    if (leftDistance !== rightDistance) {
      return leftDistance - rightDistance;
    }
  }
  return left.pgc - right.pgc;
}
