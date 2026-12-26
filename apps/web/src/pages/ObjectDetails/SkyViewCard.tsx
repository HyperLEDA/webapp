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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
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

function neighborPopupHtml(
  object: PgcObject,
  current: PgcObject,
  schema: Schema,
): string {
  const name = escapeHtml(
    object.catalogs.designation?.name || `PGC ${object.pgc}`,
  );
  const nature = object.catalogs.nature?.type_name || "Unknown";
  const fields = [
    `<div class="leda-popup-field"><span class="leda-popup-label">PGC</span><span class="leda-popup-value">${object.pgc}</span></div>`,
    `<div class="leda-popup-field"><span class="leda-popup-label">Nature</span><span class="leda-popup-value">${escapeHtml(nature)}</span></div>`,
  ];

  const currentCoordinates = current.catalogs.coordinates?.equatorial;
  const coordinates = object.catalogs.coordinates?.equatorial;
  if (currentCoordinates && coordinates) {
    const separation = formatAngularSeparation(
      angularDistanceDeg(
        currentCoordinates.ra,
        currentCoordinates.dec,
        coordinates.ra,
        coordinates.dec,
      ),
    );
    fields.push(
      `<div class="leda-popup-field"><span class="leda-popup-label">Separation</span><span class="leda-popup-value">${separation}</span></div>`,
    );
  }

  const velocity = object.catalogs.corrected_cz?.heliocentric;
  if (velocity !== undefined) {
    const unit = schema.units.corrected_cz.heliocentric.v;
    fields.push(
      `<div class="leda-popup-field"><span class="leda-popup-label">V_hel</span><span class="leda-popup-value">${velocity.v.toFixed(0)} ${escapeHtml(unit)}</span></div>`,
    );
  }

  return `<div class="leda-popup-header"><a class="leda-popup-name" href="/object/${object.pgc}">${name}</a><span class="leda-popup-nature">${escapeHtml(nature)}</span></div><div class="leda-popup-grid">${fields.join("")}</div>`;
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
              description: neighborPopupHtml(neighbor, object, schema),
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
