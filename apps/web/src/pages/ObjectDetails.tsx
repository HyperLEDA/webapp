import { ReactElement, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  ErrorPage,
  Grid,
  Loading,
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

const NEIGHBOR_SOURCE_COLOR = "#84cc16";
const NEIGHBOR_PAGE_SIZE = 20;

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
        catalogs: ["objects"],
      },
    }).then((response) => {
      if (requestId !== requestIdRef.current) {
        return;
      }
      if (response.error) {
        return;
      }
      setNeighbors(
        objectsToNeighborSources(response.data.data.objects, object.pgc),
      );
    });
  }

  return (
    <Grid columns={{ base: 1, lg: 6 }} gap="lg">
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
