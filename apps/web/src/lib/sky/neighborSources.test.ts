import { describe, expect, it } from "vitest";
import { PgcObject, Schema } from "@leda/lib/clients/backend";
import {
  markerKindForNature,
  neighborPopupDescription,
  neighborPopupTitle,
  objectsToNeighborSources,
} from "./neighborSources";

const schema: Schema = {
  units: {
    coordinates: {
      equatorial: { ra: "deg", dec: "deg", e_ra: "arcsec", e_dec: "arcsec" },
      galactic: {
        lon: "deg",
        lat: "deg",
        e_lon: "arcsec",
        e_lat: "arcsec",
      },
      supergalactic: {
        lon: "deg",
        lat: "deg",
        e_lon: "arcsec",
        e_lat: "arcsec",
      },
    },
    corrected_cz: {
      heliocentric: { v: "km/s", e_v: "km/s" },
      local_group: { v: "km/s", e_v: "km/s" },
      cmb: { v: "km/s", e_v: "km/s" },
    },
    distance: { d: "Mpc", e_d: "Mpc" },
  },
};

function object(pgc: number, catalogs: PgcObject["catalogs"]): PgcObject {
  return { pgc, catalogs };
}

describe("neighbor popups", () => {
  it("maps nature codes to marker kinds", () => {
    expect(markerKindForNature("*")).toBe("star");
    expect(markerKindForNature("G")).toBe("galaxy");
    expect(markerKindForNature("M+")).toBe("galaxy");
    expect(markerKindForNature("cl*")).toBe("cluster");
    expect(markerKindForNature("HII")).toBe("ism");
    expect(markerKindForNature("QSO")).toBe("circle");
    expect(markerKindForNature("ClG")).toBe("circle");
    expect(markerKindForNature(undefined)).toBe("circle");
  });

  it("renders nature, separation, and velocity", () => {
    const neighbor = object(2, {
      designation: { name: "NGC <test>" },
      nature: { type_name: "*" },
      coordinates: {
        equatorial: { ra: 10.01, dec: 20, e_ra: 1, e_dec: 1 },
        galactic: { lon: 0, lat: 0, e_lon: 1, e_lat: 1 },
        supergalactic: { lon: 0, lat: 0, e_lon: 1, e_lat: 1 },
      },
      corrected_cz: {
        heliocentric: { v: 1234.4, e_v: 5 },
      },
    });

    expect(neighborPopupTitle(neighbor)).toContain("NGC &lt;test&gt;");
    expect(neighborPopupTitle(neighbor)).toContain("*");

    const description = neighborPopupDescription(
      neighbor,
      { ra: 10, dec: 20 },
      schema,
    );
    expect(description).toContain("Nature");
    expect(description).toContain("*");
    expect(description).toContain("Separation");
    expect(description).toContain("V_hel");
    expect(description).toContain("1234 km/s");
    expect(description).not.toContain("Distance");
    expect(description).not.toContain("mag");
  });

  it("skips the current object and attaches popup content", () => {
    const current = object(1, {
      designation: { name: "Current" },
      coordinates: {
        equatorial: { ra: 10, dec: 20, e_ra: 1, e_dec: 1 },
        galactic: { lon: 0, lat: 0, e_lon: 1, e_lat: 1 },
        supergalactic: { lon: 0, lat: 0, e_lon: 1, e_lat: 1 },
      },
    });
    const neighbor = object(2, {
      designation: { name: "Neighbor" },
      nature: { type_name: "G" },
      coordinates: {
        equatorial: { ra: 10.02, dec: 20, e_ra: 1, e_dec: 1 },
        galactic: { lon: 0, lat: 0, e_lon: 1, e_lat: 1 },
        supergalactic: { lon: 0, lat: 0, e_lon: 1, e_lat: 1 },
      },
    });

    const sources = objectsToNeighborSources(
      [current, neighbor],
      current,
      schema,
    );
    expect(sources).toHaveLength(1);
    expect(sources[0]?.marker).toBe("galaxy");
    expect(sources[0]?.popupTitle).toContain("Neighbor");
    expect(sources[0]?.description).toContain("Separation");
  });
});
