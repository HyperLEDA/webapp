import {
  ReactElement,
  ReactNode,
  SubmitEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { MdPlayArrow, MdVisibility } from "react-icons/md";
import {
  previewSubmitCrossmatchV2,
  startSubmitCrossmatchV2,
  type PreviewSubmitCrossmatchV2Request,
  type PreviewSubmitCrossmatchV2Row,
} from "../../clients/admin";
import { adminClient } from "../../clients";
import { describeUnknownError, formatCaughtError } from "@leda/lib/tap";
import { Button, Hint, Loading, Text } from "@leda/lib/ui";
import { sameEnvTasksOrigin } from "@leda/lib/origins";
import {
  Form,
  FormField,
  FormTableSearchField,
  clearFormDraft,
  readFormDraft,
  useFormBusy,
} from "../../components/form";
import { Accordion } from "../../components/ui";
import {
  CrossmatchSkyPanel,
  useCrossmatchSkySelection,
} from "../crossmatch/CrossmatchSkyPanel";
import type { PreviewSkyRow } from "../crossmatch/outcome";
import { SubmitCrossmatchV2Preview } from "./SubmitCrossmatchV2Preview";
import { summary, type AcceptMode, type RulesMode } from "./summary";

const inlineInputClassName =
  "bg-surface-2 border border-border rounded px-2 py-1 text-primary";
const DEFAULT_RADIUS = 60;
const DEFAULT_REDSHIFT_TOLERANCE = 0.01;
const DEFAULT_BATCH_SIZE = 1000;
const DRAFT_STORAGE_KEY = "leda.admin.submit-crossmatch-v2.draft";

interface SubmitCrossmatchV2Draft {
  tableName: string;
  rowFilter: string;
  includeManual: boolean;
  rulesMode: RulesMode;
  useRadius: boolean;
  radiusArcsec: number;
  useName: boolean;
  useClaimedPgc: boolean;
  pgcColumn: string;
  useRedshift: boolean;
  redshiftTolerance: number;
  useNature: boolean;
  acceptMode: AcceptMode;
  batchSize: number;
}

function parseDecimalInput(raw: string): number | null {
  const normalized = raw.trim().replace(",", ".");
  if (normalized === "" || normalized === ".") {
    return 0;
  }
  if (!/^\d*\.?\d*$/.test(normalized)) {
    return null;
  }
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

function normalizeDraft(
  draft: Partial<SubmitCrossmatchV2Draft> | null,
): SubmitCrossmatchV2Draft | null {
  if (draft === null) {
    return null;
  }
  const rulesMode = draft.rulesMode === "and" ? "and" : "or";
  const acceptMode: AcceptMode =
    draft.acceptMode === "no_candidates" ||
    draft.acceptMode === "exactly_one" ||
    draft.acceptMode === "both"
      ? draft.acceptMode
      : "exactly_one";
  return {
    tableName: String(draft.tableName || ""),
    rowFilter: String(draft.rowFilter || ""),
    includeManual: draft.includeManual === true,
    rulesMode,
    useRadius: draft.useRadius !== false,
    radiusArcsec: Number.isFinite(draft.radiusArcsec)
      ? Number(draft.radiusArcsec)
      : DEFAULT_RADIUS,
    useName: draft.useName !== false,
    useClaimedPgc: draft.useClaimedPgc === true,
    pgcColumn: String(draft.pgcColumn || ""),
    useRedshift: draft.useRedshift === true,
    redshiftTolerance: Number.isFinite(draft.redshiftTolerance)
      ? Number(draft.redshiftTolerance)
      : DEFAULT_REDSHIFT_TOLERANCE,
    useNature: draft.useNature === true,
    acceptMode,
    batchSize: Number.isFinite(draft.batchSize)
      ? Number(draft.batchSize)
      : DEFAULT_BATCH_SIZE,
  };
}

function isEmptyDraft(draft: SubmitCrossmatchV2Draft): boolean {
  return (
    !draft.tableName.trim() &&
    !draft.rowFilter.trim() &&
    !draft.includeManual &&
    draft.rulesMode === "or" &&
    draft.useRadius &&
    draft.radiusArcsec === DEFAULT_RADIUS &&
    draft.useName &&
    !draft.useClaimedPgc &&
    !draft.pgcColumn.trim() &&
    !draft.useRedshift &&
    draft.redshiftTolerance === DEFAULT_REDSHIFT_TOLERANCE &&
    !draft.useNature &&
    draft.acceptMode === "exactly_one" &&
    draft.batchSize === DEFAULT_BATCH_SIZE
  );
}

interface SubmitRulesPayload {
  within_radius?: { radius_arcsec: number };
  matching_name?: object;
  claimed_pgc?: { column: string };
  redshift?: { tolerance: number };
  nature?: object;
}

function buildRules(draft: {
  useRadius: boolean;
  radiusArcsec: number;
  useName: boolean;
  useClaimedPgc: boolean;
  pgcColumn: string;
  useRedshift: boolean;
  redshiftTolerance: number;
  useNature: boolean;
}): SubmitRulesPayload {
  const rules: SubmitRulesPayload = {};
  if (draft.useRadius) {
    rules.within_radius = { radius_arcsec: draft.radiusArcsec };
  }
  if (draft.useName) {
    rules.matching_name = {};
  }
  if (draft.useClaimedPgc) {
    rules.claimed_pgc = { column: draft.pgcColumn.trim() };
  }
  if (draft.useRedshift) {
    rules.redshift = { tolerance: draft.redshiftTolerance };
  }
  if (draft.useNature) {
    rules.nature = {};
  }
  return rules;
}

function MatchRuleFields({
  rulesMode,
  useRadius,
  radiusInput,
  useName,
  useClaimedPgc,
  pgcColumn,
  useRedshift,
  redshiftToleranceInput,
  useNature,
  onRulesMode,
  onUseRadius,
  onRadiusChange,
  onUseName,
  onUseClaimedPgc,
  onPgcColumnChange,
  onUseRedshift,
  onRedshiftToleranceChange,
  onUseNature,
}: {
  rulesMode: RulesMode;
  useRadius: boolean;
  radiusInput: string;
  useName: boolean;
  useClaimedPgc: boolean;
  pgcColumn: string;
  useRedshift: boolean;
  redshiftToleranceInput: string;
  useNature: boolean;
  onRulesMode: (mode: RulesMode) => void;
  onUseRadius: (checked: boolean) => void;
  onRadiusChange: (value: string) => void;
  onUseName: (checked: boolean) => void;
  onUseClaimedPgc: (checked: boolean) => void;
  onPgcColumnChange: (value: string) => void;
  onUseRedshift: (checked: boolean) => void;
  onRedshiftToleranceChange: (value: string) => void;
  onUseNature: (checked: boolean) => void;
}): ReactElement {
  const busy = useFormBusy();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 text-subtle">
        <span>A candidate is a match if</span>
        <label className="inline-flex items-center gap-1">
          <input
            type="radio"
            name="rules_mode"
            checked={rulesMode === "or"}
            disabled={busy}
            onChange={() => {
              onRulesMode("or");
            }}
          />
          any
        </label>
        <label className="inline-flex items-center gap-1">
          <input
            type="radio"
            name="rules_mode"
            checked={rulesMode === "and"}
            disabled={busy}
            onChange={() => {
              onRulesMode("and");
            }}
          />
          all
        </label>
        <span>of the following is true:</span>
      </div>
      <label className="flex items-center gap-2 text-subtle">
        <input
          type="checkbox"
          checked={useRadius}
          disabled={busy}
          onChange={(event) => {
            onUseRadius(event.target.checked);
          }}
          className="rounded border-border"
        />
        <span>it is within</span>
        <input
          type="number"
          min={0.001}
          step="any"
          value={radiusInput}
          disabled={busy || !useRadius}
          onChange={(event) => {
            onRadiusChange(event.target.value);
          }}
          className={`${inlineInputClassName} w-20`}
        />
        <span>arcsec</span>
      </label>
      <label className="flex items-center gap-2 text-subtle">
        <input
          type="checkbox"
          checked={useName}
          disabled={busy}
          onChange={(event) => {
            onUseName(event.target.checked);
          }}
          className="rounded border-border"
        />
        it has a matching name
      </label>
      <label className="flex items-center gap-2 text-subtle">
        <input
          type="checkbox"
          checked={useClaimedPgc}
          disabled={busy}
          onChange={(event) => {
            onUseClaimedPgc(event.target.checked);
          }}
          className="rounded border-border"
        />
        <span>it matches the claimed PGC in column</span>
        <input
          type="text"
          value={pgcColumn}
          disabled={busy || !useClaimedPgc}
          placeholder="pgc"
          onChange={(event) => {
            onPgcColumnChange(event.target.value);
          }}
          className={`${inlineInputClassName} w-28`}
        />
      </label>
      <label className="flex items-center gap-2 text-subtle">
        <input
          type="checkbox"
          checked={useRedshift}
          disabled={busy}
          onChange={(event) => {
            onUseRedshift(event.target.checked);
          }}
          className="rounded border-border"
        />
        <span>its redshift differs by less than</span>
        <input
          type="text"
          inputMode="decimal"
          lang="en"
          value={redshiftToleranceInput}
          disabled={busy || !useRedshift}
          onChange={(event) => {
            onRedshiftToleranceChange(event.target.value);
          }}
          className={`${inlineInputClassName} w-20`}
        />
      </label>
      <label className="flex items-center gap-2 text-subtle">
        <input
          type="checkbox"
          checked={useNature}
          disabled={busy}
          onChange={(event) => {
            onUseNature(event.target.checked);
          }}
          className="rounded border-border"
        />
        it has a compatible object type
      </label>
    </div>
  );
}

function AcceptModeFields({
  acceptMode,
  onAcceptMode,
}: {
  acceptMode: AcceptMode;
  onAcceptMode: (mode: AcceptMode) => void;
}): ReactElement {
  const busy = useFormBusy();
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 text-subtle">
        <input
          type="radio"
          name="accept_mode"
          checked={acceptMode === "no_candidates"}
          disabled={busy}
          onChange={() => {
            onAcceptMode("no_candidates");
          }}
        />
        0 matches
        <Hint hintContent="mint new PGC" placement="top" />
      </label>
      <label className="flex items-center gap-2 text-subtle">
        <input
          type="radio"
          name="accept_mode"
          checked={acceptMode === "exactly_one"}
          disabled={busy}
          onChange={() => {
            onAcceptMode("exactly_one");
          }}
        />
        exactly 1 match
        <Hint hintContent="assign that PGC" placement="top" />
      </label>
      <label className="flex items-center gap-2 text-subtle">
        <input
          type="radio"
          name="accept_mode"
          checked={acceptMode === "both"}
          disabled={busy}
          onChange={() => {
            onAcceptMode("both");
          }}
        />
        0 or 1 matches
      </label>
    </div>
  );
}

export function AdminSubmitCrossmatchV2Page(): ReactElement {
  const [initialDraft] = useState(() =>
    normalizeDraft(
      readFormDraft<Partial<SubmitCrossmatchV2Draft>>(DRAFT_STORAGE_KEY),
    ),
  );
  const [tableName, setTableName] = useState(initialDraft?.tableName ?? "");
  const [rowFilter, setRowFilter] = useState(initialDraft?.rowFilter ?? "");
  const [includeManual, setIncludeManual] = useState(
    initialDraft?.includeManual ?? false,
  );
  const [rulesMode, setRulesMode] = useState<RulesMode>(
    initialDraft?.rulesMode ?? "or",
  );
  const [useRadius, setUseRadius] = useState(initialDraft?.useRadius ?? true);
  const [radiusInput, setRadiusInput] = useState(
    String(initialDraft?.radiusArcsec ?? DEFAULT_RADIUS),
  );
  const radiusArcsec = Number(radiusInput) || 0;
  const [useName, setUseName] = useState(initialDraft?.useName ?? true);
  const [useClaimedPgc, setUseClaimedPgc] = useState(
    initialDraft?.useClaimedPgc ?? false,
  );
  const [pgcColumn, setPgcColumn] = useState(initialDraft?.pgcColumn ?? "");
  const [useRedshift, setUseRedshift] = useState(
    initialDraft?.useRedshift ?? false,
  );
  const [redshiftToleranceInput, setRedshiftToleranceInput] = useState(
    String(initialDraft?.redshiftTolerance ?? DEFAULT_REDSHIFT_TOLERANCE),
  );
  const redshiftTolerance =
    parseDecimalInput(redshiftToleranceInput) ?? DEFAULT_REDSHIFT_TOLERANCE;
  const [useNature, setUseNature] = useState(initialDraft?.useNature ?? false);
  const [acceptMode, setAcceptMode] = useState<AcceptMode>(
    initialDraft?.acceptMode ?? "exactly_one",
  );
  const [batchSizeInput, setBatchSizeInput] = useState(
    String(initialDraft?.batchSize ?? DEFAULT_BATCH_SIZE),
  );
  const batchSize = Number(batchSizeInput);
  const [submitting, setSubmitting] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewSampleCount, setPreviewSampleCount] = useState<number | null>(
    null,
  );
  const [previewTotalCount, setPreviewTotalCount] = useState<number | null>(
    null,
  );
  const [previewNewCount, setPreviewNewCount] = useState<number | null>(null);
  const [previewExistingCount, setPreviewExistingCount] = useState<
    number | null
  >(null);
  const [previewManualCount, setPreviewManualCount] = useState<number | null>(
    null,
  );
  const [previewEligiblePercent, setPreviewEligiblePercent] = useState<
    number | null
  >(null);
  const [previewRows, setPreviewRows] = useState<
    PreviewSubmitCrossmatchV2Row[] | null
  >(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const skyRows: PreviewSkyRow[] | null = previewRows
    ? previewRows.map((row) => ({
        record_id: row.record_id,
        designation: row.designation,
        ra: row.ra,
        dec: row.dec,
        neighbors: row.neighbors ?? [],
      }))
    : null;
  const [selectedRecordId, setSelectedRecordId] =
    useCrossmatchSkySelection(skyRows);
  const skyRadiusArcsec = useRadius ? radiusArcsec : DEFAULT_RADIUS;

  useEffect(() => {
    document.title = "Submit crossmatch v2 | LEDA";
  }, []);

  function clearPreview(): void {
    setPreviewSampleCount(null);
    setPreviewTotalCount(null);
    setPreviewNewCount(null);
    setPreviewExistingCount(null);
    setPreviewManualCount(null);
    setPreviewEligiblePercent(null);
    setPreviewRows(null);
  }

  function validateForm(): string | null {
    if (!tableName.trim()) {
      return "Table name is required.";
    }
    if (useRadius && !(radiusArcsec > 0)) {
      return "Radius must be greater than 0 when the radius rule is enabled.";
    }
    if (useClaimedPgc && !pgcColumn.trim()) {
      return "PGC column is required when claimed PGC is enabled.";
    }
    if (useRedshift && !(redshiftTolerance > 0)) {
      return "Redshift tolerance must be greater than 0 when redshift is enabled.";
    }
    if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 10_000) {
      return "Batch size must be an integer between 1 and 10000.";
    }
    return null;
  }

  function selectionBody(): PreviewSubmitCrossmatchV2Request {
    const rules = buildRules({
      useRadius,
      radiusArcsec,
      useName,
      useClaimedPgc,
      pgcColumn,
      useRedshift,
      redshiftTolerance,
      useNature,
    });
    return {
      table_name: tableName.trim(),
      row_filter: rowFilter.trim(),
      include_manual: includeManual,
      accept_mode: acceptMode,
      rules_mode: rulesMode,
      // SAFETY: SubmitRulesPayload is a named subset of the generated open rules bag.
      rules: rules as NonNullable<PreviewSubmitCrossmatchV2Request["rules"]>,
    };
  }

  async function handlePreview(): Promise<void> {
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setPreviewing(true);
    setError(null);
    clearPreview();

    try {
      const response = await previewSubmitCrossmatchV2({
        client: adminClient,
        body: {
          ...selectionBody(),
          sample_size: batchSize,
        },
      });
      if (response.error) {
        throw new Error(describeUnknownError(response.error));
      }
      const data = response.data.data;
      setPreviewSampleCount(data.sample_count);
      setPreviewTotalCount(data.total_count);
      setPreviewNewCount(data.new_count);
      setPreviewExistingCount(data.existing_count);
      setPreviewManualCount(data.manual_count);
      setPreviewEligiblePercent(data.eligible_percent);
      setPreviewRows(data.rows);
      requestAnimationFrame(() => {
        previewRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      });
    } catch (err) {
      setError(formatCaughtError(err));
    } finally {
      setPreviewing(false);
    }
  }

  async function handleSubmit(
    event: SubmitEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await startSubmitCrossmatchV2({
        client: adminClient,
        body: {
          params: {
            ...selectionBody(),
            batch_size: batchSize,
          },
          action_description: `submit crossmatch v2 ${tableName.trim()} batch=${batchSize}`,
        },
      });
      if (response.error) {
        throw new Error(describeUnknownError(response.error));
      }
      const taskId = response.data.data.task_id;
      clearFormDraft(DRAFT_STORAGE_KEY);
      window.location.assign(
        `${sameEnvTasksOrigin()}/v2/runs/flow-run/${taskId}`,
      );
    } catch (err) {
      setError(formatCaughtError(err));
      setSubmitting(false);
    }
  }

  const busy = submitting || previewing;
  const draftValue: SubmitCrossmatchV2Draft = {
    tableName,
    rowFilter,
    includeManual,
    rulesMode,
    useRadius,
    radiusArcsec,
    useName,
    useClaimedPgc,
    pgcColumn,
    useRedshift,
    redshiftTolerance,
    useNature,
    acceptMode,
    batchSize,
  };
  const summaryText = summary({
    includeManual,
    rulesMode,
    useRadius,
    radiusArcsec,
    useName,
    useClaimedPgc,
    pgcColumn,
    useRedshift,
    redshiftTolerance,
    useNature,
    acceptMode,
  });
  const fields: ReactNode[] = [
    <FormTableSearchField
      key="tableName"
      label="Table"
      value={tableName}
      onChange={(next) => {
        setTableName(next);
        setError(null);
      }}
    />,
    <FormField
      key="rowFilter"
      kind="text"
      id="row_filter"
      label="Only consider records where"
      value={rowFilter}
      placeholder="mag < 15 AND survey = 'SDSS'"
      onChange={(next) => {
        setRowFilter(next);
        setError(null);
      }}
    />,
    <FormField
      key="includeManual"
      kind="checkbox"
      id="include_manual"
      label="Also submit records with a manual choice"
      checked={includeManual}
      onChange={(next) => {
        setIncludeManual(next);
        setError(null);
      }}
    />,
    <hr key="matchRulesDivider" className="border-border" />,
    <FormField key="matchRules" kind="custom" label="What counts as a match?">
      <MatchRuleFields
        rulesMode={rulesMode}
        useRadius={useRadius}
        radiusInput={radiusInput}
        useName={useName}
        useClaimedPgc={useClaimedPgc}
        pgcColumn={pgcColumn}
        useRedshift={useRedshift}
        redshiftToleranceInput={redshiftToleranceInput}
        useNature={useNature}
        onRulesMode={(mode) => {
          setRulesMode(mode);
          setError(null);
        }}
        onUseRadius={(checked) => {
          setUseRadius(checked);
          setError(null);
        }}
        onRadiusChange={(next) => {
          setRadiusInput(next);
          setError(null);
        }}
        onUseName={(checked) => {
          setUseName(checked);
          setError(null);
        }}
        onUseClaimedPgc={(checked) => {
          setUseClaimedPgc(checked);
          setError(null);
        }}
        onPgcColumnChange={(next) => {
          setPgcColumn(next);
          setError(null);
        }}
        onUseRedshift={(checked) => {
          setUseRedshift(checked);
          setError(null);
        }}
        onRedshiftToleranceChange={(next) => {
          const normalized = next.replace(",", ".");
          if (parseDecimalInput(normalized) === null) {
            return;
          }
          setRedshiftToleranceInput(normalized);
          setError(null);
        }}
        onUseNature={(checked) => {
          setUseNature(checked);
          setError(null);
        }}
      />
    </FormField>,
    <hr key="acceptModeDivider" className="border-border" />,
    <FormField
      key="acceptMode"
      kind="custom"
      label="Which records to submit?"
    >
      <AcceptModeFields
        acceptMode={acceptMode}
        onAcceptMode={(mode) => {
          setAcceptMode(mode);
          setError(null);
        }}
      />
    </FormField>,
    <hr key="summaryDivider" className="border-border" />,
    <FormField key="summary" kind="custom" label="Summary">
      <p className="text-sm text-primary">{summaryText}</p>
    </FormField>,
    <Accordion key="advanced" title="Advanced settings">
      <FormField
        kind="number"
        id="batch_size"
        label={
          <>
            Batch size
            <Hint
              hintContent="How many records are loaded in memory at once"
              placement="right"
            />
          </>
        }
        value={batchSizeInput}
        min={1}
        max={10_000}
        required
        onChange={(next) => {
          setBatchSizeInput(next);
          setError(null);
        }}
      />
    </Accordion>,
  ];

  return (
    <div className="w-full">
      <Text as="h2" style="header" size="medium" className="mb-6">
        Submit crossmatch v2
      </Text>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 w-full">
        <Form
          fields={fields}
          actions={
            <>
              <Button
                type="button"
                disabled={busy || !tableName.trim()}
                onClick={() => {
                  void handlePreview();
                }}
              >
                {previewing ? (
                  <Loading inline message="Loading preview..." />
                ) : (
                  <>
                    <MdVisibility className="w-4 h-4 mr-1" />
                    Preview
                  </>
                )}
              </Button>
              <Button type="submit" disabled={busy || !tableName.trim()}>
                {submitting ? (
                  "Starting…"
                ) : (
                  <>
                    <MdPlayArrow className="w-4 h-4 mr-1" />
                    Start submit
                  </>
                )}
              </Button>
            </>
          }
          busy={busy}
          error={error}
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
          draftKey={DRAFT_STORAGE_KEY}
          draftValue={draftValue}
          isEmptyDraft={isEmptyDraft}
        />
        <div className="h-full min-h-0 min-w-0">
          <CrossmatchSkyPanel
            rows={skyRows ?? []}
            radiusArcsec={skyRadiusArcsec}
            selectedRecordId={selectedRecordId}
            showSearchRadius={useRadius}
          />
        </div>
      </div>
      {previewRows &&
      previewSampleCount !== null &&
      previewTotalCount !== null &&
      previewNewCount !== null &&
      previewExistingCount !== null &&
      previewManualCount !== null &&
      previewEligiblePercent !== null ? (
        <div ref={previewRef}>
          <SubmitCrossmatchV2Preview
            sampleCount={previewSampleCount}
            totalCount={previewTotalCount}
            newCount={previewNewCount}
            existingCount={previewExistingCount}
            eligiblePercent={previewEligiblePercent}
            rows={previewRows}
            onLocate={setSelectedRecordId}
          />
        </div>
      ) : null}
    </div>
  );
}
