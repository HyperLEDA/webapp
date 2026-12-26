import { ReactElement, useEffect, useRef, useState } from "react";
import { mergePgcs } from "../clients/admin";
import { querySimple } from "@leda/lib/clients/backend";
import { PgcObject, Schema } from "@leda/lib/clients/backend";
import { adminClient } from "../clients";
import { backendClient } from "@leda/lib/clients";
import { describeUnknownError } from "@leda/lib/tap";
import { publicObjectUrl } from "../origins";
import {
  SkyViewer,
  Button,
  Link,
  Stack,
  Input,
  Text,
  type InputSuggestion,
} from "@leda/lib/ui";
import { ObjectSummary } from "../components/ui";

const MIN_ALADIN_FOV_DEG = 0.05;
const ALADIN_FOV_PADDING = 1.4;
const SEARCH_DEBOUNCE_MS = 300;
const NAME_SUGGESTION_LIMIT = 5;

type SkySource = {
  ra: number;
  dec: number;
  label: string;
  id: number;
};

function skyViewForSources(sources: SkySource[]): {
  ra: number;
  dec: number;
  fov: number;
} | null {
  if (sources.length === 0) {
    return null;
  }

  const ra =
    sources.reduce((sum, source) => sum + source.ra, 0) / sources.length;
  const dec =
    sources.reduce((sum, source) => sum + source.dec, 0) / sources.length;

  if (sources.length === 1) {
    return { ra, dec, fov: MIN_ALADIN_FOV_DEG };
  }

  const raSpan =
    Math.max(...sources.map((source) => source.ra)) -
    Math.min(...sources.map((source) => source.ra));
  const decSpan =
    Math.max(...sources.map((source) => source.dec)) -
    Math.min(...sources.map((source) => source.dec));
  const fov =
    Math.max(raSpan, decSpan, MIN_ALADIN_FOV_DEG) * ALADIN_FOV_PADDING;

  return { ra, dec, fov };
}

function objectLabel(object: PgcObject): string {
  return object.catalogs.designation?.name || `PGC ${object.pgc}`;
}

function objectToSkySource(object: PgcObject, role: string): SkySource | null {
  const equatorial = object.catalogs.coordinates?.equatorial;
  if (!equatorial) {
    return null;
  }

  return {
    ra: equatorial.ra,
    dec: equatorial.dec,
    label: `${objectLabel(object)} (${role})`,
    id: object.pgc,
  };
}

function isPgcNumberInput(value: string): boolean {
  return /^\d+$/.test(value.trim());
}

async function fetchPgc(
  pgc: number,
): Promise<{ object: PgcObject; schema: Schema }> {
  const response = await querySimple({
    client: backendClient,
    query: {
      pgcs: [pgc],
    },
  });

  if (response.error) {
    throw new Error(
      `Error during query: ${describeUnknownError(response.error)}`,
    );
  }

  const objects = response.data.data.objects;
  const schema = response.data.data.schema;
  const object = objects[0];

  return { object, schema };
}

async function fetchByName(
  name: string,
  pageSize: number,
): Promise<{ objects: PgcObject[]; schema: Schema }> {
  const response = await querySimple({
    client: backendClient,
    query: {
      name,
      page: 0,
      page_size: pageSize,
    },
  });

  if (response.error) {
    throw new Error(
      `Error during query: ${describeUnknownError(response.error)}`,
    );
  }

  return {
    objects: response.data.data.objects,
    schema: response.data.data.schema,
  };
}

interface PgcSelection {
  object: PgcObject;
  schema: Schema;
}

interface PgcPickerProps {
  label: string;
  selection: PgcSelection | null;
  onSelect: (selection: PgcSelection | null) => void;
  disabled?: boolean;
}

function ObjectNameLink({
  pgc,
  label,
}: {
  pgc: number;
  label: string;
}): ReactElement {
  const objectLink = publicObjectUrl(pgc);
  return (
    <Link href={objectLink.href} external={objectLink.external}>
      {label}
    </Link>
  );
}

function PgcPicker({
  label,
  selection,
  onSelect,
  disabled,
}: PgcPickerProps): ReactElement {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameResults, setNameResults] = useState<PgcSelection[]>([]);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef(0);

  useEffect(
    () => () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      requestIdRef.current += 1;
    },
    [],
  );

  function cancelPendingSearch(): void {
    requestIdRef.current += 1;
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    setLoading(false);
  }

  function selectResult(result: PgcSelection): void {
    cancelPendingSearch();
    onSelect(result);
    setQuery("");
    setNameResults([]);
    setError(null);
  }

  async function runSearch(raw: string): Promise<void> {
    const trimmed = raw.trim();
    if (!trimmed) {
      setNameResults([]);
      setError(null);
      setLoading(false);
      return;
    }

    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    try {
      if (isPgcNumberInput(trimmed)) {
        setNameResults([]);
        const pgc = Number.parseInt(trimmed, 10);
        if (pgc <= 0) {
          throw new Error("Enter a valid PGC number");
        }
        const result = await fetchPgc(pgc);
        if (requestId !== requestIdRef.current) {
          return;
        }
        onSelect(result);
        setError(null);
      } else {
        const { objects, schema } = await fetchByName(
          trimmed,
          NAME_SUGGESTION_LIMIT,
        );
        if (requestId !== requestIdRef.current) {
          return;
        }
        const next = objects
          .filter((object) => Object.keys(object.catalogs).length > 0)
          .slice(0, NAME_SUGGESTION_LIMIT)
          .map((object) => ({ object, schema }));
        setNameResults(next);
        if (next.length === 0) {
          setError(`No objects found for "${trimmed}"`);
        }
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) {
        return;
      }
      setNameResults([]);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }

  function scheduleSearch(value: string): void {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    debounceRef.current = setTimeout(() => {
      debounceRef.current = null;
      void runSearch(value);
    }, SEARCH_DEBOUNCE_MS);
  }

  function handleQueryChange(value: string): void {
    setQuery(value);
    setError(null);
    setNameResults([]);
    if (!value.trim() || isPgcNumberInput(value)) {
      scheduleSearch(value);
      return;
    }
    cancelPendingSearch();
  }

  function clearSelection(): void {
    cancelPendingSearch();
    onSelect(null);
    setError(null);
    setQuery("");
    setNameResults([]);
  }

  async function getSuggestions(value: string): Promise<InputSuggestion[]> {
    const trimmed = value.trim();
    if (!trimmed || isPgcNumberInput(trimmed)) {
      return [];
    }

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    const { objects, schema } = await fetchByName(
      trimmed,
      NAME_SUGGESTION_LIMIT,
    );
    if (requestId !== requestIdRef.current) {
      return [];
    }

    const next = objects
      .filter((object) => Object.keys(object.catalogs).length > 0)
      .slice(0, NAME_SUGGESTION_LIMIT)
      .map((object) => ({ object, schema }));
    setNameResults(next);
    if (next.length === 0) {
      setError(`No objects found for "${trimmed}"`);
    }
    return next.map((suggestion) => ({
      value: String(suggestion.object.pgc),
      label: objectLabel(suggestion.object),
      description: `PGC ${suggestion.object.pgc}`,
    }));
  }

  return (
    <div className="flex flex-col gap-3 min-w-0">
      <h2 className="text-lg font-semibold">{label}</h2>
      <Input
        value={query}
        onChange={(event) => {
          handleQueryChange(event.target.value);
        }}
        getSuggestions={getSuggestions}
        onSuggestionSelect={(suggestion) => {
          const match = nameResults.find(
            (item) => String(item.object.pgc) === suggestion.value,
          );
          if (match) {
            selectResult(match);
          }
        }}
        placeholder="PGC number or name"
        disabled={disabled}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            if (debounceRef.current) {
              clearTimeout(debounceRef.current);
              debounceRef.current = null;
            }
            if (nameResults.length > 0) {
              selectResult(nameResults[0]);
              return;
            }
            void runSearch(query);
          }
          if (event.key === "Escape") {
            setNameResults([]);
          }
        }}
      />
      {error ? (
        <p className="text-danger text-sm" role="alert">
          {error}
        </p>
      ) : null}
      {selection ? (
        <div className="rounded-lg border border-border bg-surface px-4 py-3">
          <div className="flex items-start justify-between gap-2 mb-2">
            <span className="text-sm font-semibold">
              PGC {selection.object.pgc}
            </span>
            <Button
              type="button"
              disabled={disabled || loading}
              onClick={clearSelection}
              className="!px-2 !py-1 text-sm"
            >
              Clear
            </Button>
          </div>
          <ObjectSummary
            catalogs={selection.object.catalogs}
            schema={selection.schema}
            name={
              <ObjectNameLink
                pgc={selection.object.pgc}
                label={objectLabel(selection.object)}
              />
            }
          />
        </div>
      ) : null}
    </div>
  );
}

export function AdminMergePgcPage(): ReactElement {
  const [target, setTarget] = useState<PgcSelection | null>(null);
  const [source, setSource] = useState<PgcSelection | null>(null);
  const [merging, setMerging] = useState(false);
  const [mergeError, setMergeError] = useState<string | null>(null);
  const [mergeSuccess, setMergeSuccess] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Merge PGC objects | LEDA";
  }, []);

  const samePgc =
    target !== null &&
    source !== null &&
    target.object.pgc === source.object.pgc;
  const canMerge = target !== null && source !== null && !samePgc && !merging;

  const skySources: SkySource[] = [];
  if (target) {
    const sky = objectToSkySource(target.object, "target");
    if (sky) {
      skySources.push(sky);
    }
  }
  if (source) {
    const sky = objectToSkySource(source.object, "source");
    if (sky) {
      skySources.push(sky);
    }
  }

  const skyView =
    target && source && skySources.length > 0
      ? skyViewForSources(skySources)
      : null;

  async function handleMerge(): Promise<void> {
    if (!target || !source || target.object.pgc === source.object.pgc) {
      return;
    }

    setMerging(true);
    setMergeError(null);
    setMergeSuccess(null);

    try {
      const response = await mergePgcs({
        client: adminClient,
        body: {
          merges: [
            {
              target_pgc: target.object.pgc,
              source_pgcs: [source.object.pgc],
            },
          ],
        },
      });

      if (response.error) {
        throw new Error(describeUnknownError(response.error));
      }

      const result = response.data.data;
      setMergeSuccess(
        `Merged PGC ${source.object.pgc} into PGC ${target.object.pgc}. Reassigned ${result.reassigned_records} record(s).`,
      );
      setSource(null);
    } catch (err) {
      setMergeError(err instanceof Error ? err.message : String(err));
    } finally {
      setMerging(false);
    }
  }

  return (
    <Stack>
      <div>
        <Text as="h2" style="header" size="medium" className="mb-6">
          Merge PGC objects
        </Text>
        <p className="text-sm text-muted">
          Select a target PGC (survives) and a source PGC (records are
          reassigned, then the source disappears). You probably will want to
          rerun import to layer 2 after this operation to update references.
        </p>
      </div>

      <Stack direction={{ base: "column", md: "row" }}>
        <PgcPicker
          label="Target PGC"
          selection={target}
          onSelect={(selection) => {
            setTarget(selection);
            setMergeError(null);
            setMergeSuccess(null);
          }}
          disabled={merging}
        />
        <PgcPicker
          label="Source PGC"
          selection={source}
          onSelect={(selection) => {
            setSource(selection);
            setMergeError(null);
            setMergeSuccess(null);
          }}
          disabled={merging}
        />
      </Stack>

      {samePgc ? (
        <p className="text-danger text-sm" role="alert">
          Target and source must be different PGC numbers.
        </p>
      ) : null}

      {skyView ? (
        <div className="h-96">
          <SkyViewer
            ra={skyView.ra}
            dec={skyView.dec}
            fov={skyView.fov}
            additionalSources={skySources}
          />
        </div>
      ) : null}

      <Stack>
        <Button
          type="button"
          className="justify-self-start"
          disabled={!canMerge}
          onClick={() => void handleMerge()}
        >
          {merging ? "Merging…" : "Merge PGCs"}
        </Button>
        {mergeError ? (
          <p className="text-danger text-sm" role="alert">
            {mergeError}
          </p>
        ) : null}
        {mergeSuccess ? (
          <p className="text-sm text-primary" role="status">
            {mergeSuccess}
          </p>
        ) : null}
      </Stack>
    </Stack>
  );
}
