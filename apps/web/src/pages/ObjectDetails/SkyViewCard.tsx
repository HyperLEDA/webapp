import classNames from "classnames";
import { ReactElement, useRef, useState } from "react";
import { angularDistanceDeg } from "@leda/lib/astronomy";
import { backendClient } from "@leda/lib/clients";
import {
  Geometry,
  PgcObject,
  querySimple,
  Schema,
} from "@leda/lib/clients/backend";
import {
  SkyViewer,
  type SkyEllipse,
  type SkyMarkerKind,
  type SkySource,
  type SkyViewFrame,
} from "@leda/lib/ui";
import { CatalogCard, CatalogNoData } from "./CatalogCard";

const ARCSEC_PER_DEG = 3600;
const DEFAULT_FOV_DEG = 0.02;
const FOV_AXIS_PADDING = 1.5;
const D25_ELLIPSE_COLOR = "#38bdf8";
const EFFECTIVE_ELLIPSE_COLOR = "#f59e0b";
const NEIGHBOR_PAGE_SIZE = 20;
const NEIGHBOR_SOURCE_COLOR = "#84cc16";

const NATURE_MARKERS = {
  "*": "star",
  G: "galaxy",
  IG: "galaxy",
  M: "galaxy",
  M2: "galaxy",
  M3: "galaxy",
  "M+": "galaxy",
  "cl*": "cluster",
  OC: "cluster",
  GC: "cluster",
  HII: "ism",
  Neb: "ism",
  PNe: "ism",
  SNR: "ism",
} as const satisfies Record<string, SkyMarkerKind>;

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

function formatAngularSeparation(distanceDeg: number): string {
  const arcsec = distanceDeg * 3600;
  if (arcsec < 60) {
    return `${arcsec.toFixed(1)}″`;
  }
  const arcmin = arcsec / 60;
  if (arcmin < 60) {
    return `${arcmin.toFixed(1)}′`;
  }
  return `${distanceDeg.toFixed(2)}°`;
}

function NeighborPopup({
  object,
  current,
  schema,
}: {
  object: PgcObject;
  current: PgcObject;
  schema: Schema;
}): ReactElement {
  const name = object.catalogs.designation?.name || `PGC ${object.pgc}`;
  const nature = object.catalogs.nature?.type_name || "Unknown";
  const currentCoordinates = current.catalogs.coordinates?.equatorial;
  const coordinates = object.catalogs.coordinates?.equatorial;
  const velocity = object.catalogs.corrected_cz?.heliocentric;

  return (
    <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[0.78rem] leading-[1.35]">
      <div className="contents">
        <span className="text-muted">Name</span>
        <a
          className="min-w-0 truncate text-accent no-underline hover:underline focus-visible:underline"
          href={`/object/${object.pgc}`}
        >
          {name}
        </a>
      </div>
      <div className="contents">
        <span className="text-muted">PGC</span>
        <span className="min-w-0 truncate text-primary">{object.pgc}</span>
      </div>
      <div className="contents">
        <span className="text-muted">Nature</span>
        <span className="min-w-0 truncate text-primary">{nature}</span>
      </div>
      {currentCoordinates && coordinates ? (
        <div className="contents">
          <span className="text-muted">Separation</span>
          <span className="min-w-0 truncate text-primary">
            {formatAngularSeparation(
              angularDistanceDeg(
                currentCoordinates.ra,
                currentCoordinates.dec,
                coordinates.ra,
                coordinates.dec,
              ),
            )}
          </span>
        </div>
      ) : null}
      {velocity !== undefined ? (
        <div className="contents">
          <span className="text-muted">V_hel</span>
          <span className="min-w-0 truncate text-primary">
            {velocity.v.toFixed(0)} {schema.units.corrected_cz.heliocentric.v}
          </span>
        </div>
      ) : null}
    </div>
  );
}

export function SkyViewCard({
  object,
  schema,
  className,
}: {
  object: PgcObject;
  schema: Schema;
  className?: string;
}): ReactElement {
  const catalogs = object.catalogs;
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

  function handleViewChange(view: SkyViewFrame): void {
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
        catalogs: ["objects", "corrected_cz"],
      },
    }).then((response) => {
      if (requestId !== requestIdRef.current) {
        return;
      }
      if (response.error) {
        return;
      }
      setNeighbors(
        response.data.data.objects.flatMap((neighbor) => {
          if (neighbor.pgc === object.pgc) {
            return [];
          }
          const neighborCoordinates = neighbor.catalogs.coordinates;
          if (
            neighborCoordinates === null ||
            neighborCoordinates === undefined
          ) {
            return [];
          }
          const nature = neighbor.catalogs.nature?.type_name;
          return [
            {
              ra: neighborCoordinates.equatorial.ra,
              dec: neighborCoordinates.equatorial.dec,
              label:
                neighbor.catalogs.designation?.name || `PGC ${neighbor.pgc}`,
              id: neighbor.pgc,
              color: NEIGHBOR_SOURCE_COLOR,
              marker:
                nature !== undefined && nature in NATURE_MARKERS
                  ? // SAFETY: `in` already confirmed nature is a NATURE_MARKERS key.
                    NATURE_MARKERS[nature as keyof typeof NATURE_MARKERS]
                  : "circle",
              description: (
                <NeighborPopup
                  object={neighbor}
                  current={object}
                  schema={schema}
                />
              ),
            },
          ];
        }),
      );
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
        <div className="aspect-square w-full min-h-0 lg:aspect-auto lg:min-h-[100cqw] lg:flex-1">
          <SkyViewer
            ra={ra}
            dec={dec}
            fov={fov}
            ellipses={ellipses}
            legend
            showSourceLabels={false}
            additionalSources={neighbors}
            onViewChange={handleViewChange}
          />
        </div>
      ) : (
        <CatalogNoData />
      )}
    </CatalogCard>
  );
}
