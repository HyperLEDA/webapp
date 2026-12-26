import { ReactElement, useEffect } from "react";
import { useParams } from "react-router-dom";
import { ErrorPage, Grid, Loading } from "@leda/lib/ui";
import { querySimple } from "@leda/lib/clients/backend";
import { PgcObject, Schema } from "@leda/lib/clients/backend";
import { useDataFetching } from "@leda/lib/hooks";
import { backendClient } from "@leda/lib/clients";
import { describeUnknownError } from "@leda/lib/tap";
import { AstrometryCard } from "./AstrometryCard";
import { GeometryCard } from "./GeometryCard";
import { IdentityCard } from "./IdentityCard";
import { KinematicsCard } from "./KinematicsCard";
import { NotesCard } from "./NotesCard";
import { PhotometryCard } from "./PhotometryCard";
import { SkyViewCard } from "./SkyViewCard";

interface ObjectDetailsProps {
  object: PgcObject;
  schema: Schema;
}

function ObjectDetails({ object, schema }: ObjectDetailsProps): ReactElement {
  const catalogs = object.catalogs;

  return (
    <Grid columns={{ base: 1, lg: 6 }}>
      <Grid.Item span={{ lg: 2 }}>
        <SkyViewCard object={object} schema={schema} />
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
