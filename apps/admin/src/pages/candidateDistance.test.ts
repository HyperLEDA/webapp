import { describe, expect, it } from "vitest";

import {
  angularDistanceArcsec,
  candidateDistanceArcsec,
  compareCandidatesByDistance,
  formatDistanceSuffix,
} from "./candidateDistance";

describe("angularDistanceArcsec", () => {
  it("matches the backend small-angle separation", () => {
    const distance = angularDistanceArcsec(10, 20, 10.001, 20);
    expect(distance).toBeCloseTo(0.001 * Math.cos((20 * Math.PI) / 180) * 3600);
  });
});

describe("candidateDistanceArcsec", () => {
  it("returns null when either position is missing", () => {
    expect(candidateDistanceArcsec({ ra: 1, dec: 2 }, null)).toBeNull();
    expect(candidateDistanceArcsec(undefined, { ra: 1, dec: 2 })).toBeNull();
  });
});

describe("formatDistanceSuffix", () => {
  it("formats a present distance in arcseconds", () => {
    expect(formatDistanceSuffix(12.34)).toBe(" (12.3″)");
  });

  it("omits missing distances", () => {
    expect(formatDistanceSuffix(null)).toBe("");
  });
});

describe("compareCandidatesByDistance", () => {
  it("sorts nearer candidates first and missing distances last", () => {
    const candidates = [
      { pgc: 3, distanceArcsec: null },
      { pgc: 2, distanceArcsec: 8 },
      { pgc: 1, distanceArcsec: 1.5 },
      { pgc: 4, distanceArcsec: 8 },
    ];

    expect(
      [...candidates].sort(compareCandidatesByDistance).map((item) => item.pgc),
    ).toEqual([1, 2, 4, 3]);
  });
});
