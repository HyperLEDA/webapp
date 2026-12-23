import { describe, expect, it } from "vitest";

import { angularDistanceDeg } from "@leda/lib/astronomy";

import {
  MIN_CROSSMATCH_SKY_FOV_DEG,
  crossmatchSkyView,
} from "./recordCrossmatchSky";

describe("crossmatchSkyView", () => {
  it("returns null when there are no positions", () => {
    expect(crossmatchSkyView([])).toBeNull();
  });

  it("centers a single object and uses the minimum FOV", () => {
    expect(crossmatchSkyView([{ ra: 12.5, dec: -3.25 }])).toEqual({
      ra: 12.5,
      dec: -3.25,
      fov: MIN_CROSSMATCH_SKY_FOV_DEG,
    });
  });

  it("centers between two objects and keeps a minimum FOV for close pairs", () => {
    const view = crossmatchSkyView([
      { ra: 10, dec: 20 },
      { ra: 10.001, dec: 20 },
    ]);

    expect(view).not.toBeNull();
    expect(view?.ra).toBeCloseTo(10.0005, 6);
    expect(view?.dec).toBeCloseTo(20, 6);
    expect(view?.fov).toBe(MIN_CROSSMATCH_SKY_FOV_DEG);
  });

  it("expands the FOV to include the farthest object from the center of mass", () => {
    const positions = [
      { ra: 10, dec: 0 },
      { ra: 10.04, dec: 0 },
    ];
    const view = crossmatchSkyView(positions);

    expect(view).not.toBeNull();
    expect(view?.ra).toBeCloseTo(10.02, 6);
    expect(view?.dec).toBeCloseTo(0, 6);
    expect(view?.fov).toBeGreaterThan(0.04);

    if (view === null) {
      return;
    }

    for (const position of positions) {
      expect(
        angularDistanceDeg(view.ra, view.dec, position.ra, position.dec),
      ).toBeLessThan(view.fov / 2);
    }
  });

  it("centers across the RA wrap", () => {
    const view = crossmatchSkyView([
      { ra: 359.99, dec: 0 },
      { ra: 0.01, dec: 0 },
    ]);

    expect(view).not.toBeNull();
    if (view === null) {
      return;
    }

    expect(Math.min(view.ra, 360 - view.ra)).toBeLessThan(0.001);
    expect(view.dec).toBeCloseTo(0, 6);
  });
});
