import classNames from "classnames";
import { ReactElement } from "react";
import { Catalogs, Geometry } from "@leda/lib/clients/backend";
import {
  SkyViewer,
  type SkyEllipse,
  type SkySource,
  type SkyViewChange,
} from "@leda/lib/ui";
import { CatalogCard, CatalogNoData } from "./CatalogCard";

const ARCSEC_PER_DEG = 3600;
const DEFAULT_FOV_DEG = 0.02;
const FOV_AXIS_PADDING = 1.5;
const D25_ELLIPSE_COLOR = "#38bdf8";
const EFFECTIVE_ELLIPSE_COLOR = "#f59e0b";

function arcsecToDeg(arcsec: number): number {
  return arcsec / ARCSEC_PER_DEG;
}

function geometryEllipses(
  geometry: Geometry | null | undefined,
  ra: number,
  dec: number,
): SkyEllipse[] {
  if (geometry === null || geometry === undefined) {
    return [];
  }

  const ellipses: SkyEllipse[] = [];

  if (
    geometry.a25 !== null &&
    geometry.a25 !== undefined &&
    geometry.b25 !== null &&
    geometry.b25 !== undefined &&
    geometry.pa25 !== null &&
    geometry.pa25 !== undefined
  ) {
    ellipses.push({
      ra,
      dec,
      aDeg: arcsecToDeg(geometry.a25),
      bDeg: arcsecToDeg(geometry.b25),
      paDeg: geometry.pa25,
      color: D25_ELLIPSE_COLOR,
      label: "25-mag isophote",
    });
  }

  if (
    geometry.a_re !== null &&
    geometry.a_re !== undefined &&
    geometry.b_re !== null &&
    geometry.b_re !== undefined &&
    geometry.pa_re !== null &&
    geometry.pa_re !== undefined
  ) {
    ellipses.push({
      ra,
      dec,
      aDeg: arcsecToDeg(geometry.a_re),
      bDeg: arcsecToDeg(geometry.b_re),
      paDeg: geometry.pa_re,
      color: EFFECTIVE_ELLIPSE_COLOR,
      label: "Half-light",
    });
  }

  return ellipses;
}

function fovForGeometry(geometry: Geometry | null | undefined): number {
  if (geometry === null || geometry === undefined) {
    return DEFAULT_FOV_DEG;
  }

  const majors = [geometry.a25, geometry.a_re].filter(
    (value): value is number => value !== null && value !== undefined,
  );
  if (majors.length === 0) {
    return DEFAULT_FOV_DEG;
  }

  const aMaxDeg = arcsecToDeg(Math.max(...majors));
  return Math.max(DEFAULT_FOV_DEG, 2 * aMaxDeg * FOV_AXIS_PADDING);
}

export function SkyViewCard({
  catalogs,
  additionalSources,
  onViewChange,
  className,
}: {
  catalogs: Catalogs;
  additionalSources?: SkySource[];
  onViewChange?: (view: SkyViewChange) => void;
  className?: string;
}): ReactElement {
  const coordinates = catalogs.coordinates;
  const hasCoordinates = coordinates !== null && coordinates !== undefined;
  const ra = coordinates?.equatorial.ra;
  const dec = coordinates?.equatorial.dec;
  const ellipses =
    ra !== undefined && dec !== undefined
      ? geometryEllipses(catalogs.geometry, ra, dec)
      : [];
  const fov = fovForGeometry(catalogs.geometry);

  return (
    <CatalogCard
      title="Sky view"
      variant="block"
      className={classNames(
        "@container lg:flex lg:h-full lg:min-h-0 lg:flex-col",
        className,
      )}
    >
      {hasCoordinates && ra !== undefined && dec !== undefined ? (
        <SkyViewer
          ra={ra}
          dec={dec}
          fov={fov}
          ellipses={ellipses}
          legend
          showSourceLabels={false}
          additionalSources={additionalSources}
          onViewChange={onViewChange}
          className="w-full aspect-square lg:aspect-auto lg:min-h-[100cqw] lg:flex-1"
        />
      ) : (
        <CatalogNoData />
      )}
    </CatalogCard>
  );
}
