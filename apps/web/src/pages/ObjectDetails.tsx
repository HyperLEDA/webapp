import { ReactElement, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { angularDistanceDeg } from "@leda/lib/astronomy";
import {
  ErrorPage,
  Grid,
  Loading,
  type SkyMarkerKind,
  type SkySource,
  type SkyViewFrame,
} from "@leda/lib/ui";
import {
  AstrometryCard,
  GeometryCard,
  IdentityCard,
  KinematicsCard,
  NotesCard,
  PhotometryCard,
  SkyViewCard,
} from "../components/catalogs";
import { querySimple } from "@leda/lib/clients/backend";
import { PgcObject, Schema } from "@leda/lib/clients/backend";
import { useDataFetching } from "@leda/lib/hooks";
import { backendClient } from "@leda/lib/clients";
import { describeUnknownError } from "@leda/lib/tap";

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

interface ObjectDetailsProps {
  object: PgcObject;
  schema: Schema;
}

function ObjectDetails({ object, schema }: ObjectDetailsProps): ReactElement {
  const catalogs = object.catalogs;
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
          const coordinates = neighbor.catalogs.coordinates;
          if (coordinates === null || coordinates === undefined) {
            return [];
          }
          const nature = neighbor.catalogs.nature?.type_name;
          return [
            {
              ra: coordinates.equatorial.ra,
              dec: coordinates.equatorial.dec,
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
    <Grid columns={{ base: 1, lg: 6 }}>
      <Grid.Item span={{ lg: 2 }}>
        <SkyViewCard
          catalogs={catalogs}
          additionalSources={neighbors}
          onViewChange={handleViewChange}
        />
      </Grid.Item>
      <Grid.Item span={{ lg: 4 }}>
        <IdentityCard pgc={object.pgc} catalogs={catalogs} schema={schema} />
      </Grid.Item>
      <Grid.Item span={{ lg: 6 }}>
        <NotesCard catalogs={catalogs} />
      </Grid.Item>
      <Grid.Item span={{ lg: 3 }}>
        <AstrometryCard catalogs={catalogs} schema={schema} pgc={object.pgc} />
      </Grid.Item>
      <Grid.Item span={{ lg: 3 }}>
        <KinematicsCard catalogs={catalogs} schema={schema} pgc={object.pgc} />
      </Grid.Item>
      <Grid.Item span={{ lg: 6 }}>
        <PhotometryCard catalogs={catalogs} pgc={object.pgc} />
      </Grid.Item>
      <Grid.Item span={{ lg: 6 }}>
        <GeometryCard catalogs={catalogs} pgc={object.pgc} />
      </Grid.Item>
    </Grid>
  );
}

async function fetcher(
  pgcId: string | undefined,
): Promise<[PgcObject, Schema]> {
  if (!pgcId || isNaN(Number(pgcId))) {
    throw new Error(`Invalid PGC number: ${pgcId}`);
  }

  const response = await querySimple({
    client: backendClient,
    query: {
      pgcs: [Number(pgcId)],
    },
  });

  if (response.error) {
    throw new Error(
      `Error during query: ${describeUnknownError(response.error)}`,
    );
  }

  const objects = response.data.data.objects;
  const schema = response.data.data.schema;

  if (objects.length === 0) {
    throw new Error(`Object ${pgcId} not found`);
  }

  return [objects[0], schema];
}

export function ObjectDetailsPage(): ReactElement {
  const { pgcId } = useParams<{ pgcId: string }>();

  useEffect(() => {
    document.title = `PGC ${pgcId} | LEDA`;
  }, [pgcId]);

  const {
    data: payload,
    loading,
    error,
  } = useDataFetching(() => fetcher(pgcId), [pgcId]);

  if (loading) return <Loading />;
  if (error) return <ErrorPage message={error} />;
  if (payload) {
    const [object, schema] = payload;
    return <ObjectDetails object={object} schema={schema} />;
  }

  return <ErrorPage message="Unknown error" />;
}
