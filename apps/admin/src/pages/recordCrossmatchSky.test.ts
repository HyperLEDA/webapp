import { describe, expect, it } from "vitest";

import {
  MIN_CROSSMATCH_SKY_FOV_DEG,
  crossmatchSkyView,
} from "./recordCrossmatchSky";

describe("crossmatchSkyView", () => {
  it("centers a single object and uses the minimum FOV", () => {
    expect(crossmatchSkyView([{ ra: 12.5, dec: -3.25 }])).toEqual({
      ra: 12.5,
      dec: -3.25,
      fov: MIN_CROSSMATCH_SKY_FOV_DEG,
    });
  });

  it("centers between objects and expands the FOV to fit them", () => {
    const view = crossmatchSkyView([
      { ra: 10, dec: 0 },
      { ra: 10.04, dec: 0 },
    ]);

    expect(view?.ra).toBeCloseTo(10.02, 6);
    expect(view?.dec).toBeCloseTo(0, 6);
    expect(view?.fov).toBeGreaterThan(0.04);
  });
});
