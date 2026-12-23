export function angularDistanceDeg(
  ra1: number,
  dec1: number,
  ra2: number,
  dec2: number,
): number {
  const dDec = dec1 - dec2;
  const dRa = (ra1 - ra2) * Math.cos((((dec1 + dec2) / 2) * Math.PI) / 180);
  return Math.hypot(dDec, dRa);
}
