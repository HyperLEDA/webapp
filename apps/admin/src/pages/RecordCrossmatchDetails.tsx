import { ReactElement, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import classNames from "classnames";
import { MdAdd, MdClose } from "react-icons/md";
import { angularDistanceDeg } from "@leda/lib/astronomy";
import { backendClient } from "@leda/lib/clients";
import {
  querySimple,
  type PgcObject,
  type Schema as BackendSchema,
} from "@leda/lib/clients/backend";
import { getRecords, setCrossmatchResults } from "../clients/admin";
import type {
  GetRecordsData,
  Record as ApiRecord,
  RecordCrossmatchCandidate,
  RecordSchema,
  StatusesPayload,
} from "../clients/admin";
import { adminClient } from "../clients";
import { getResource } from "../resources";
import { publicObjectUrl, adminTableUrl } from "../origins";
import {
  SkyViewer,
  Button,
  Card,
  CellPrimitive,
  Column,
  CommonTable,
  Declination,
  ErrorPage,
  Field,
  Hint,
  Link,
  Grid,
  Loading,
  QuantityWithError,
  RightAscension,
  Stack,
  type SkyEllipse,
  type SkyMarkerKind,
  type SkySource,
  type SkyViewFrame,
} from "@leda/lib/ui";
import { PgcLookupInput, resolvePgcQuery } from "../components/PgcLookupInput";
import {
  Accordion,
  Badge,
  type BadgeType,
  ObjectSummary,
} from "../components/ui";
import { useDataFetching } from "@leda/lib/hooks";
import { createPlot, PlotView } from "@leda/lib/ui/Plot";
import { describeUnknownError, formatCaughtError } from "@leda/lib/tap";
import {
  hasRecordListFilters,
  parseRecordListFilters,
  recordDetailHref,
  type RecordListFilters,
} from "./recordListFilters";

const RECORD_ELLIPSE_COLOR = "#f59e0b";
const CANDIDATE_ELLIPSE_COLOR = "#38bdf8";
const RECORD_ELLIPSE_LABEL = "Record";
const CANDIDATE_ELLIPSE_LABEL = "Candidates";
const NEIGHBOR_PAGE_SIZE = 20;

type Photometry = { wavelength: number; mag: number; e_mag: number | null };

function photometryFromCatalog(
  catalog: ApiRecord["catalogs"] | RecordCrossmatchCandidate["comparison"],
): Photometry[] {
  // SAFETY: The records API supplies this field; older deployments omit it.
  return (catalog as { photometry?: Photometry[] }).photometry ?? [];
}

function PhotometryPanel({
  record,
  candidates,
  className,
}: {
  record: ApiRecord;
  candidates: RecordCrossmatchCandidate[];
  className?: string;
}): ReactElement | null {
  const series = [
    {
      label: "Record",
      points: photometryFromCatalog(record.catalogs),
    },
    ...candidates.map((candidate) => ({
      label: candidate.comparison.designation?.name ?? `PGC ${candidate.pgc}`,
      points: photometryFromCatalog(candidate.comparison),
    })),
  ].filter((item) => item.points.length > 0);
  if (series.length === 0) return null;
  const plot = createPlot().xlabel("λ (Å)").ylabel("mag").invertY().logX();
  const colors = [
    "#f59e0b",
    "#38bdf8",
    "#a78bfa",
    "#34d399",
    "#f472b6",
    "#fb7185",
  ];
  for (const [index, { label, points }] of series.entries()) {
    const sorted = [...points].sort((a, b) => a.wavelength - b.wavelength);
    plot.plot(
      sorted.map((point) => point.wavelength),
      sorted.map((point) => point.mag),
      sorted.map((point) => point.e_mag),
      sorted.map(
        (point) =>
          `${label}\nλ: ${point.wavelength} Å\nmag: ${point.mag}${point.e_mag === null ? "" : ` ± ${point.e_mag}`}`,
      ),
      colors[index % colors.length],
      label,
    );
  }
  return (
    <Card title="Photometry" variant="block" className={className}>
      <PlotView {...plot.toProps()} />
    </Card>
  );
}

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

function createDescription(
  redshift?: { z: number; z_error: number } | null,
): string {
  if (!redshift) {
    return "";
  }
  return `z: ${redshift.z.toFixed(4)} ± ${redshift.z_error.toFixed(4)}`;
}

function coordinateErrorArcsec(error: number, unit: string): number {
  return unit === "arcsec" ? error : error * 3600;
}

function meanAstrometryPrecisionArcsec(
  raErrorDeg: number,
  decErrorDeg: number,
): number {
  return ((raErrorDeg + decErrorDeg) / 2) * 3600;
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
  record,
  schema,
}: {
  object: PgcObject;
  record: ApiRecord;
  schema: BackendSchema;
}): ReactElement {
  const name = object.catalogs.designation?.name || `PGC ${object.pgc}`;
  const nature = object.catalogs.nature?.type_name || "Unknown";
  const recordCoordinates = record.catalogs.icrs;
  const coordinates = object.catalogs.coordinates?.equatorial;
  const velocity = object.catalogs.corrected_cz?.heliocentric;
  const objectLink = publicObjectUrl(object.pgc);

  return (
    <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[0.78rem] leading-[1.35]">
      <div className="contents">
        <span className="text-muted">Name</span>
        <a
          className="min-w-0 truncate text-accent no-underline hover:underline focus-visible:underline"
          href={objectLink.href}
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
      {recordCoordinates && coordinates ? (
        <div className="contents">
          <span className="text-muted">Separation</span>
          <span className="min-w-0 truncate text-primary">
            {formatAngularSeparation(
              angularDistanceDeg(
                recordCoordinates.ra,
                recordCoordinates.dec,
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

function errorEllipse(
  ra: number,
  dec: number,
  raErrorDeg: number,
  decErrorDeg: number,
  color: string,
  label: string,
): SkyEllipse | null {
  if (
    !Number.isFinite(ra) ||
    !Number.isFinite(dec) ||
    !Number.isFinite(raErrorDeg) ||
    !Number.isFinite(decErrorDeg) ||
    (raErrorDeg <= 0 && decErrorDeg <= 0)
  ) {
    return null;
  }
  return {
    ra,
    dec,
    aDeg: raErrorDeg,
    bDeg: decErrorDeg,
    paDeg: 0,
    color,
    label,
  };
}

function getCandidateLabel(candidate: RecordCrossmatchCandidate): string {
  return candidate.comparison.designation?.name ?? `PGC ${candidate.pgc}`;
}

function candidateSummaryCatalogs(candidate: RecordCrossmatchCandidate) {
  const redshift = candidate.comparison.redshift;
  return {
    redshift: redshift ? { z: redshift.z, e_z: redshift.z_error } : null,
    nature: candidate.comparison.nature,
  };
}

interface CandidateStatistics {
  p: number | null;
  chi_squared_total: number | null;
  chi_squared: Record<string, number>;
}

function formatStatistic(value: number): string {
  return value === 0 ? "0" : value.toPrecision(4);
}

function candidatePValue(candidate: {
  pgc: number;
  statistics?: CandidateStatistics;
}): ReactElement {
  const statistics = candidate.statistics;
  if (
    !statistics ||
    statistics.p === null ||
    statistics.chi_squared_total === null
  ) {
    return <span aria-label="p-value unavailable">—</span>;
  }

  return (
    <Hint
      trigger="child"
      hintContent={
        <dl className="grid grid-cols-[auto_auto] gap-x-3 gap-y-1 tabular-nums">
          <dt className="font-semibold">Total χ²</dt>
          <dd className="text-right font-semibold">
            {formatStatistic(statistics.chi_squared_total)}
          </dd>
          {Object.entries(statistics.chi_squared).map(([catalog, value]) => (
            <div className="contents" key={catalog}>
              <dt className="capitalize">{catalog.replace(/_/g, " ")}</dt>
              <dd className="text-right">{formatStatistic(value)}</dd>
            </div>
          ))}
        </dl>
      }
    >
      <span
        className="cursor-help underline decoration-dotted underline-offset-2"
        tabIndex={0}
      >
        {formatStatistic(statistics.p)}
      </span>
    </Hint>
  );
}

function sortCandidatesByDistance(
  candidates: RecordCrossmatchCandidate[],
): RecordCrossmatchCandidate[] {
  return [...candidates].sort((left, right) => {
    const leftDistance = left.comparison.separation;
    const rightDistance = right.comparison.separation;
    if (leftDistance === null && rightDistance === null) {
      return left.pgc - right.pgc;
    }
    if (leftDistance === null) {
      return 1;
    }
    if (rightDistance === null) {
      return -1;
    }
    if (leftDistance !== rightDistance) {
      return leftDistance - rightDistance;
    }
    return left.pgc - right.pgc;
  });
}

function convertCandidatesToAdditionalSources(
  candidates: RecordCrossmatchCandidate[],
  record: ApiRecord,
) {
  const candidateSources = candidates
    .filter((candidate) => candidate.comparison.icrs)
    .map((candidate) => ({
      ra: candidate.comparison.icrs!.ra,
      dec: candidate.comparison.icrs!.dec,
      label: getCandidateLabel(candidate),
      description: createDescription(candidate.comparison.redshift),
    }));

  const icrs = record.catalogs.icrs;
  const mainRecordSource = icrs
    ? {
        ra: icrs.ra,
        dec: icrs.dec,
        label: record.catalogs.designation?.name || `Record ${record.id}`,
      }
    : null;

  return mainRecordSource
    ? [mainRecordSource, ...candidateSources]
    : candidateSources;
}

function astrometryEllipses(
  candidates: RecordCrossmatchCandidate[],
  record: ApiRecord,
): SkyEllipse[] {
  const ellipses: SkyEllipse[] = [];
  const icrs = record.catalogs.icrs;
  if (icrs) {
    const recordEllipse = errorEllipse(
      icrs.ra,
      icrs.dec,
      icrs.ra_error,
      icrs.dec_error,
      RECORD_ELLIPSE_COLOR,
      RECORD_ELLIPSE_LABEL,
    );
    if (recordEllipse) {
      ellipses.push(recordEllipse);
    }
  }

  for (const candidate of candidates) {
    const candidateIcrs = candidate.comparison.icrs;
    if (!candidateIcrs) {
      continue;
    }
    const candidateEllipse = errorEllipse(
      candidateIcrs.ra,
      candidateIcrs.dec,
      candidateIcrs.ra_error,
      candidateIcrs.dec_error,
      CANDIDATE_ELLIPSE_COLOR,
      CANDIDATE_ELLIPSE_LABEL,
    );
    if (candidateEllipse) {
      ellipses.push(candidateEllipse);
    }
  }

  return ellipses;
}

type ResolutionChoice = "new" | number;

interface ResolutionSelectorProps {
  matchedPgc: number | null;
  markedNew: boolean;
  candidates: RecordCrossmatchCandidate[];
  schema: BackendSchema;
  showResolveControls: boolean;
  resolving: ResolutionChoice | null;
  addingCandidate: boolean;
  selected: ResolutionChoice | null;
  onSelect: (choice: ResolutionChoice) => void;
  onSubmit: () => void;
  onAddCandidate: (pgc: number) => Promise<void>;
}

function ResolutionSelector({
  matchedPgc,
  markedNew,
  candidates,
  schema,
  showResolveControls,
  resolving,
  addingCandidate,
  selected,
  onSelect,
  onSubmit,
  onAddCandidate,
}: ResolutionSelectorProps): ReactElement {
  const [showAddCandidate, setShowAddCandidate] = useState(false);
  const [pgcInput, setPgcInput] = useState("");
  const [addCandidateError, setAddCandidateError] = useState<string | null>(
    null,
  );
  const busy = resolving !== null || addingCandidate;

  async function submitNewCandidate(): Promise<void> {
    let pgc = 0;
    try {
      pgc = await resolvePgcQuery(pgcInput);
    } catch (err) {
      setAddCandidateError(formatCaughtError(err));
      return;
    }

    if (candidates.some((candidate) => candidate.pgc === pgc)) {
      setAddCandidateError("This PGC is already a candidate");
      return;
    }

    setAddCandidateError(null);
    try {
      await onAddCandidate(pgc);
    } catch (err) {
      setAddCandidateError(formatCaughtError(err));
    }
  }

  function renderCandidateSummary(
    candidate: RecordCrossmatchCandidate,
  ): ReactElement {
    const objectLink = publicObjectUrl(candidate.pgc);
    const icrs = candidate.comparison.icrs;
    return (
      <ObjectSummary
        catalogs={candidateSummaryCatalogs(candidate)}
        schema={schema}
        layout="columnar"
        showCoordinates={false}
        astrometryPrecisionArcsec={
          icrs
            ? meanAstrometryPrecisionArcsec(icrs.ra_error, icrs.dec_error)
            : null
        }
        separationArcsec={candidate.comparison.separation}
        pValue={candidatePValue(candidate)}
        name={
          <Link href={objectLink.href} external={objectLink.external}>
            {getCandidateLabel(candidate)}
          </Link>
        }
      />
    );
  }

  if (!showResolveControls) {
    return (
      <Stack>
        {candidates.length > 0 && (
          <Stack>
            <h3 className="text-sm font-semibold">Candidates</h3>
            {candidates.map((candidate) => (
              <div
                key={candidate.pgc}
                className={classNames(
                  "rounded-lg border px-4 py-2",
                  matchedPgc === candidate.pgc
                    ? "border-accent bg-accent/15"
                    : "border-border bg-surface",
                )}
              >
                {renderCandidateSummary(candidate)}
              </div>
            ))}
          </Stack>
        )}

        {markedNew && (
          <p className="text-sm text-muted">
            {getResource("crossmatch.action.mark_new").Title}
          </p>
        )}
      </Stack>
    );
  }

  return (
    <Stack>
      <Stack>
        <h3 className="text-sm font-semibold">Resolution</h3>
        <label
          className={classNames(
            "block rounded-lg border p-4 cursor-pointer transition-colors",
            selected === "new"
              ? "border-accent bg-accent/15"
              : "border-border bg-surface hover:bg-surface-2",
            busy && "opacity-50 cursor-wait",
          )}
        >
          <div className="flex items-center gap-3">
            <input
              type="radio"
              name="crossmatch-resolution"
              className="shrink-0"
              checked={selected === "new"}
              disabled={busy}
              onChange={() => onSelect("new")}
            />
            <span className="text-sm font-semibold">
              {getResource("crossmatch.action.mark_new").Title}
            </span>
          </div>
        </label>

        {candidates.map((candidate) => (
          <label
            key={candidate.pgc}
            className={classNames(
              "block rounded-lg border px-4 py-2 cursor-pointer transition-colors",
              selected === candidate.pgc
                ? "border-accent bg-accent/15"
                : "border-border bg-surface hover:bg-surface-2",
              busy && "opacity-50 cursor-wait",
            )}
          >
            <div className="flex items-center gap-3">
              <input
                type="radio"
                name="crossmatch-resolution"
                className="shrink-0"
                checked={selected === candidate.pgc}
                disabled={busy}
                onChange={() => onSelect(candidate.pgc)}
              />
              <div className="min-w-0 flex-1">
                {renderCandidateSummary(candidate)}
              </div>
            </div>
          </label>
        ))}

        <Button
          type="button"
          disabled={busy}
          className="w-8 h-8 p-0 justify-center"
          onClick={() => {
            setShowAddCandidate((current) => !current);
            setPgcInput("");
            setAddCandidateError(null);
          }}
        >
          {showAddCandidate ? (
            <MdClose className="w-5 h-5" />
          ) : (
            <MdAdd className="w-5 h-5" />
          )}
        </Button>

        {showAddCandidate && (
          <div className="rounded-lg border border-border bg-surface px-4 py-2">
            <PgcLookupInput
              value={pgcInput}
              disabled={busy}
              autoFocus
              onChange={(value) => {
                setPgcInput(value);
                setAddCandidateError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void submitNewCandidate();
                }
                if (event.key === "Escape") {
                  event.preventDefault();
                  setShowAddCandidate(false);
                  setPgcInput("");
                  setAddCandidateError(null);
                }
              }}
            />
          </div>
        )}

        {addCandidateError && (
          <p className="text-danger text-sm" role="alert">
            {addCandidateError}
          </p>
        )}

        <Button
          type="button"
          disabled={selected === null || busy}
          onClick={onSubmit}
        >
          {resolving !== null ? "Saving…" : "Save resolution"}
        </Button>
      </Stack>
    </Stack>
  );
}

type OriginalColumnValue = string | number | boolean | null;
type OriginalDataFields = Record<string, OriginalColumnValue>;

function OriginalData({ data }: { data: OriginalDataFields }): ReactElement {
  const columns: Column[] = [{ slug: "Column" }, { slug: "Value" }];
  const tableData: Record<string, CellPrimitive>[] = Object.entries(data).map(
    ([key, value]) => ({
      Column: key,
      Value: value === null ? "NULL" : String(value),
    }),
  );

  return <CommonTable columns={columns} data={tableData} />;
}

interface RecordCrossmatchDetailsData {
  record: ApiRecord;
  candidates: RecordCrossmatchCandidate[];
  schema: BackendSchema;
  previousRecordHref: string | null;
  nextRecordHref: string | null;
}

interface RecordCrossmatchDetailsProps {
  data: RecordCrossmatchDetailsData;
  showListNavigation: boolean;
}

function RecordCrossmatchDetails({
  data,
  showListNavigation,
}: RecordCrossmatchDetailsProps): ReactElement {
  const navigate = useNavigate();
  const [selected, setSelected] = useState<ResolutionChoice | null>(null);
  const [resolving, setResolving] = useState<ResolutionChoice | null>(null);
  const [addingCandidate, setAddingCandidate] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [neighbors, setNeighbors] = useState<SkySource[]>([]);
  const neighborRequestIdRef = useRef(0);
  const { record, candidates, schema, previousRecordHref, nextRecordHref } =
    data;
  const icrs = record.catalogs.icrs;
  const redshift = record.catalogs.redshift;
  const triageStatus = record.crossmatch.triage_status;
  const tableName = record.table_name;
  const assignedPgc = record.pgc ?? null;
  const canResolve = assignedPgc === null;
  const candidateSources = convertCandidatesToAdditionalSources(
    candidates,
    record,
  );
  const skyEllipses = astrometryEllipses(candidates, record);
  const drawnPgcs = new Set(candidates.map((candidate) => candidate.pgc));
  if (assignedPgc !== null) {
    drawnPgcs.add(assignedPgc);
  }
  const skySources = [...candidateSources, ...neighbors];
  const triageBadgeType: BadgeType =
    triageStatus === "resolved" ? "success" : "warning";
  const triageBadgeLabel = getResource(
    triageStatus === "unprocessed"
      ? "crossmatch.status.unprocessed"
      : `crossmatch.triage.verbose.${triageStatus}`,
  ).Title;
  const objectName = record.catalogs.designation?.name ?? `Record ${record.id}`;
  const assignedPgcLink =
    assignedPgc !== null ? publicObjectUrl(assignedPgc) : null;

  async function submitCrossmatchResolution(
    statuses: StatusesPayload,
  ): Promise<void> {
    const response = await setCrossmatchResults({
      client: adminClient,
      body: { statuses },
    });

    if (response.error) {
      throw new Error(describeUnknownError(response.error));
    }

    window.location.reload();
  }

  async function resolveCandidate(pgc: number): Promise<void> {
    setResolveError(null);
    setResolving(pgc);
    try {
      await submitCrossmatchResolution({
        existing: {
          record_ids: [record.id],
          pgcs: [pgc],
          triage_statuses: ["resolved"],
        },
      });
    } catch (err) {
      setResolveError(formatCaughtError(err));
    } finally {
      setResolving(null);
    }
  }

  async function markAsNew(): Promise<void> {
    setResolveError(null);
    setResolving("new");
    try {
      await submitCrossmatchResolution({
        new: {
          record_ids: [record.id],
          triage_statuses: ["resolved"],
        },
      });
    } catch (err) {
      setResolveError(formatCaughtError(err));
    } finally {
      setResolving(null);
    }
  }

  async function addCandidate(pgc: number): Promise<void> {
    setResolveError(null);
    setAddingCandidate(true);
    try {
      const currentPgcs = candidates.map((candidate) => candidate.pgc);
      await submitCrossmatchResolution({
        collided: {
          record_ids: [record.id],
          possible_matches: [[...currentPgcs, pgc]],
          triage_statuses: ["pending"],
        },
      });
    } catch (err) {
      setResolveError(formatCaughtError(err));
      throw err;
    } finally {
      setAddingCandidate(false);
    }
  }

  async function submitResolution(): Promise<void> {
    if (selected === null) return;
    if (selected === "new") {
      await markAsNew();
    } else {
      await resolveCandidate(selected);
    }
  }

  // SAFETY: Crossmatch original data is JSON scalar values keyed by column name.
  const originalDataFields = record.original_data as
    OriginalDataFields | undefined;

  const eRaUnit = schema.units.coordinates.equatorial.e_ra || "deg";
  const eDecUnit = schema.units.coordinates.equatorial.e_dec || "deg";

  function handleSkyViewChange(view: SkyViewFrame): void {
    const radius = halfDiagonalDeg(view.fovX, view.fovY);
    if (!(radius > 0)) {
      return;
    }

    const requestId = ++neighborRequestIdRef.current;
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
      if (requestId !== neighborRequestIdRef.current) {
        return;
      }
      if (response.error) {
        return;
      }
      setNeighbors(
        response.data.data.objects.flatMap((neighbor) => {
          if (drawnPgcs.has(neighbor.pgc)) {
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
              marker:
                nature !== undefined && nature in NATURE_MARKERS
                  ? // SAFETY: `in` already confirmed nature is a NATURE_MARKERS key.
                    NATURE_MARKERS[nature as keyof typeof NATURE_MARKERS]
                  : "circle",
              description: (
                <NeighborPopup
                  object={neighbor}
                  record={record}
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
    <Grid columns={{ base: 1, lg: 6 }}>
      {icrs ? (
        <Grid.Item span={{ lg: 3 }}>
          <Card
            title="Sky view"
            variant="block"
            className="@container lg:flex lg:h-full lg:min-h-0 lg:flex-col"
          >
            <div className="aspect-square w-full min-h-0 lg:aspect-auto lg:min-h-[100cqw] lg:flex-1">
              <SkyViewer
                ra={icrs.ra}
                dec={icrs.dec}
                fov={0.02}
                additionalSources={skySources}
                ellipses={skyEllipses}
                onViewChange={handleSkyViewChange}
              />
            </div>
          </Card>
        </Grid.Item>
      ) : null}
      <Grid.Item span={{ lg: icrs ? 3 : 6 }}>
        <Card className="h-full" variant="block">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {showListNavigation ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  disabled={previousRecordHref === null}
                  onClick={() => {
                    if (previousRecordHref !== null) {
                      void navigate(previousRecordHref);
                    }
                  }}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={nextRecordHref === null}
                  onClick={() => {
                    if (nextRecordHref !== null) {
                      void navigate(nextRecordHref);
                    }
                  }}
                >
                  Next
                </Button>
              </>
            ) : null}
            <Badge type={triageBadgeType}>{triageBadgeLabel}</Badge>
          </div>
          <h3 className="mb-2 text-base font-semibold">{objectName}</h3>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-base">
            <Field label="Record ID">
              <span className="font-mono">{record.id}</span>
            </Field>
            <Field label="Table">
              <Link
                href={adminTableUrl(tableName).href}
                external={adminTableUrl(tableName).external}
              >
                {tableName}
              </Link>
            </Field>
            {assignedPgcLink !== null ? (
              <Field label="PGC">
                <Link
                  href={assignedPgcLink.href}
                  external={assignedPgcLink.external}
                >
                  {assignedPgc}
                </Link>
              </Field>
            ) : null}
            {record.catalogs.nature?.type_name ? (
              <Field label="Nature">{record.catalogs.nature.type_name}</Field>
            ) : null}
            {icrs ? (
              <>
                <Field label="RA">
                  <QuantityWithError
                    error={coordinateErrorArcsec(icrs.ra_error, eRaUnit)}
                    unit="arcsec"
                  >
                    <RightAscension value={icrs.ra} />
                  </QuantityWithError>
                </Field>
                <Field label="Dec">
                  <QuantityWithError
                    error={coordinateErrorArcsec(icrs.dec_error, eDecUnit)}
                    unit="arcsec"
                  >
                    <Declination value={icrs.dec} />
                  </QuantityWithError>
                </Field>
              </>
            ) : null}
            {redshift ? (
              <Field label="Redshift">
                <QuantityWithError error={redshift.z_error} decimalPlaces={5}>
                  {redshift.z.toFixed(5)}
                </QuantityWithError>
              </Field>
            ) : null}
          </dl>
        </Card>
      </Grid.Item>

      {assignedPgc === null ? (
        <Grid.Item span={{ lg: 6 }}>
          <div>
            <ResolutionSelector
              matchedPgc={candidates.length === 1 ? candidates[0].pgc : null}
              markedNew={
                triageStatus !== "unprocessed" && candidates.length === 0
              }
              candidates={candidates}
              schema={schema}
              showResolveControls={canResolve}
              resolving={resolving}
              addingCandidate={addingCandidate}
              selected={selected}
              onSelect={setSelected}
              onSubmit={() => void submitResolution()}
              onAddCandidate={addCandidate}
            />
            {resolveError ? (
              <p className="text-danger text-sm" role="alert">
                {resolveError}
              </p>
            ) : null}
          </div>
        </Grid.Item>
      ) : null}

      <Grid.Item span={{ lg: 6 }}>
        <PhotometryPanel record={record} candidates={candidates} />
      </Grid.Item>

      {originalDataFields ? (
        <Grid.Item span={{ lg: 6 }}>
          <div>
            <Accordion title="Original Data">
              <OriginalData data={originalDataFields} />
            </Accordion>
          </div>
        </Grid.Item>
      ) : null}
    </Grid>
  );
}

function schemaForRecord(recordSchema: RecordSchema): BackendSchema {
  const units = recordSchema.catalogs.icrs.unit;
  return {
    units: {
      coordinates: {
        equatorial: {
          ra: units.ra || "deg",
          dec: units.dec || "deg",
          e_ra: units.ra_error || "deg",
          e_dec: units.dec_error || "deg",
        },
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
      },
      distance: {
        d: "Mpc",
        e_d: "Mpc",
      },
    },
  };
}

async function fetchNeighborRecordHref(
  recordId: string,
  filters: RecordListFilters,
  direction: "before" | "after",
): Promise<string | null> {
  if (!hasRecordListFilters(filters)) {
    return null;
  }

  // SAFETY: CI regenerates the client from production OpenAPI before backend rollout; cursor params serialize as query params.
  const query = {
    table_name: filters.tableName ?? undefined,
    pgc: filters.pgc,
    record_id: filters.recordId,
    before_id: direction === "before" ? recordId : undefined,
    after_id: direction === "after" ? recordId : undefined,
    upload_status: filters.uploadStatus,
    triage_status: filters.triageStatus,
    page: 0,
    page_size: 1,
  } as GetRecordsData["query"];

  const response = await getRecords({
    client: adminClient,
    query,
  });

  if (response.error) {
    throw new Error(
      `Error fetching ${direction === "before" ? "previous" : "next"} record: ${describeUnknownError(response.error) || "Unknown error"}`,
    );
  }

  const neighborId = response.data.data.records[0]?.id;
  return neighborId ? recordDetailHref(neighborId, filters) : null;
}

async function fetcher(
  recordId: string | undefined,
  filters: RecordListFilters,
): Promise<RecordCrossmatchDetailsData> {
  if (!recordId) {
    throw new Error("Record ID is required");
  }

  // SAFETY: The generated client on production still marks table_name required; undefined is omitted from the query string.
  const recordQuery = {
    record_id: recordId,
    page: 0,
    page_size: 1,
  } as GetRecordsData["query"];

  const [response, previousRecordHref, nextRecordHref] = await Promise.all([
    getRecords({
      client: adminClient,
      query: recordQuery,
    }),
    fetchNeighborRecordHref(recordId, filters, "before"),
    fetchNeighborRecordHref(recordId, filters, "after"),
  ]);

  if (response.error) {
    throw new Error(
      `Error fetching crossmatch details: ${describeUnknownError(response.error) || "Unknown error"}`,
    );
  }

  const records = response.data.data.records;
  if (records.length === 0) {
    throw new Error(`Record ${recordId} was not found`);
  }
  const record = records[0];

  const candidates = sortCandidatesByDistance(record.crossmatch.candidates);
  const schema = schemaForRecord(response.data.data.schema);

  return { record, candidates, schema, previousRecordHref, nextRecordHref };
}

export function RecordCrossmatchDetailsPage(): ReactElement {
  const { recordId } = useParams<{ recordId: string }>();
  const [searchParams] = useSearchParams();
  const listFilters = parseRecordListFilters(searchParams);
  const showListNavigation = hasRecordListFilters(listFilters);

  const { data, loading, error } = useDataFetching(
    () => fetcher(recordId, listFilters),
    [recordId, listFilters],
  );

  useEffect(() => {
    document.title = `Crossmatch - ${data?.record.catalogs.designation?.name ?? recordId} | LEDA`;
  }, [data, recordId]);

  if (loading) return <Loading />;
  if (error) return <ErrorPage message={error} />;
  if (data) {
    return (
      <RecordCrossmatchDetails
        key={data.record.id}
        data={data}
        showListNavigation={showListNavigation}
      />
    );
  }

  return <ErrorPage message="Unknown error" />;
}
