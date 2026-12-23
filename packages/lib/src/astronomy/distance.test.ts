import { expect, it } from "vitest";

import { angularDistanceDeg } from "./distance";

it("matches the small-angle equatorial separation", () => {
  expect(angularDistanceDeg(10, 20, 10.001, 20)).toBeCloseTo(
    0.001 * Math.cos((20 * Math.PI) / 180),
  );
});
