import classNames from "classnames";
import { ReactElement, useRef, useState } from "react";
import {
  Catalogs,
  Geometry,
  PgcObject,
  querySimple,
} from "@leda/lib/clients/backend";
import { backendClient } from "@leda/lib/clients";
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
const NEIGHBOR_SOURCE_COLOR = "#84cc16";
const NEIGHBOR_PAGE_SIZE = 20;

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

function halfDiagonalDeg(fovX: number, fovY: number): number {
  return 0.5 * Math.hypot(fovX, fovY);
}

function objectsToNeighborSources(
  objects: PgcObject[],
  currentPgc: number,
): SkySource[] {
  return objects.flatMap((object) => {
    if (object.pgc === currentPgc) {
      return [];
    }
    const coordinates = object.catalogs.coordinates;
    if (coordinates === null || coordinates === undefined) {
      return [];
    }
    return [
      {
        ra: coordinates.equatorial.ra,
        dec: coordinates.equatorial.dec,
        label: object.catalogs.designation?.name || `PGC ${object.pgc}`,
        id: object.pgc,
        color: NEIGHBOR_SOURCE_COLOR,
        description: `PGC ${object.pgc}<br/><a href="/object/${object.pgc}">Open object page</a>`,
      },
    ];
  });
}

export function SkyViewCard({
  catalogs,
  pgc,
  className,
}: {
  catalogs: Catalogs;
  pgc: number;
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
  const [neighbors, setNeighbors] = useState<SkySource[]>([]);
  const requestIdRef = useRef(0);

  function handleViewChange(view: SkyViewChange): void {
    const radius = halfDiagonalDeg(view.fovX, view.fovY);
    if (!(radius > 0)) {
      return;
    }

    const requestId = ++requestIdRef.current;
    void querySimple({
      client: backendClient,
      query: {
        ra: view.ra,
        dec: view.dec,
        radius,
        page: 0,
        page_size: NEIGHBOR_PAGE_SIZE,
        catalogs: ["objects"],
      },
    }).then((response) => {
      if (requestId !== requestIdRef.current) {
        return;
      }
      if (response.error) {
        return;
      }
      setNeighbors(objectsToNeighborSources(response.data.data.objects, pgc));
    });
  }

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
          additionalSources={neighbors}
          onViewChange={handleViewChange}
          className="w-full aspect-square lg:aspect-auto lg:min-h-[100cqw] lg:flex-1"
        />
      ) : (
        <CatalogNoData />
      )}
    </CatalogCard>
  );
}
