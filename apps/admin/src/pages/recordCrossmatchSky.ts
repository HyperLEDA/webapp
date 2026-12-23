import { angularDistanceDeg } from "@leda/lib/astronomy";

export const RECORD_SKY_COLOR = "#38bdf8";
export const CANDIDATE_SKY_COLOR = "#f59e0b";
export const MIN_CROSSMATCH_SKY_FOV_DEG = 0.02;
const SKY_FOV_PADDING = 1.25;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export type EquatorialPosition = {
  ra: number;
  dec: number;
};

export type CrossmatchSkyView = {
  ra: number;
  dec: number;
  fov: number;
};

function equatorialCenterOfMass(
  positions: EquatorialPosition[],
): EquatorialPosition {
  let x = 0;
  let y = 0;
  let z = 0;

  for (const position of positions) {
    const ra = position.ra * DEG_TO_RAD;
    const dec = position.dec * DEG_TO_RAD;
    const cosDec = Math.cos(dec);
    x += cosDec * Math.cos(ra);
    y += cosDec * Math.sin(ra);
    z += Math.sin(dec);
  }

  const ra = Math.atan2(y, x) * RAD_TO_DEG;
  return {
    ra: ra < 0 ? ra + 360 : ra,
    dec: Math.atan2(z, Math.hypot(x, y)) * RAD_TO_DEG,
  };
}

export function crossmatchSkyView(
  positions: EquatorialPosition[],
): CrossmatchSkyView | null {
  if (positions.length === 0) {
    return null;
  }

  if (positions.length === 1) {
    return {
      ra: positions[0].ra,
      dec: positions[0].dec,
      fov: MIN_CROSSMATCH_SKY_FOV_DEG,
    };
  }

  const center = equatorialCenterOfMass(positions);
  const maxDistance = positions.reduce(
    (max, position) =>
      Math.max(
        max,
        angularDistanceDeg(center.ra, center.dec, position.ra, position.dec),
      ),
    0,
  );

  return {
    ra: center.ra,
    dec: center.dec,
    fov: Math.max(
      MIN_CROSSMATCH_SKY_FOV_DEG,
      2 * maxDistance * SKY_FOV_PADDING,
    ),
  };
}
