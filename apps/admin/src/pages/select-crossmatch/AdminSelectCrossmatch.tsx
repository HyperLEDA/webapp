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
  previewSelectCrossmatch,
  startSelectCrossmatch,
  type PreviewSelectCrossmatchCandidateCountStat,
  type PreviewSelectCrossmatchRow,
} from "../../clients/admin";
import { adminClient } from "../../clients";
import { describeUnknownError, formatCaughtError } from "@leda/lib/tap";
import { Button, Loading, Text } from "@leda/lib/ui";
import { sameEnvTasksOrigin } from "@leda/lib/origins";
import {
  Form,
  FormField,
  FormTableSearchField,
  clearFormDraft,
  readFormDraft,
  resolveFormInitialDraft,
  useFormBusy,
  type FormPrefillSchema,
} from "../../components/form";
import { Accordion } from "../../components/ui";
import { SelectCrossmatchPreview } from "./SelectCrossmatchPreview";
import { summary } from "./summary";

const inlineInputClassName =
  "bg-surface-2 border border-border rounded px-2 py-1 text-primary";
const DEFAULT_RADIUS = 60;
const DEFAULT_BATCH_SIZE = 1000;
const DRAFT_STORAGE_KEY = "leda.admin.select-crossmatch.draft";

interface SelectCrossmatchDraft {
  tableName: string;
  rowFilter: string;
  useCoordinates: boolean;
  useNames: boolean;
  usePgc: boolean;
  radiusArcsec: number;
  pgcColumn: string;
  batchSize: number;
}

const PREFILL_SCHEMA: FormPrefillSchema<SelectCrossmatchDraft> = {
  tableName: "string",
  rowFilter: "string",
  useCoordinates: "boolean",
  useNames: "boolean",
  usePgc: "boolean",
  radiusArcsec: "number",
  pgcColumn: "string",
  batchSize: "number",
};

function normalizeDraft(
  draft: Partial<SelectCrossmatchDraft> | null,
): SelectCrossmatchDraft | null {
  if (draft === null) {
    return null;
  }
  return {
    tableName: String(draft.tableName || ""),
    rowFilter: String(draft.rowFilter || ""),
    useCoordinates: draft.useCoordinates !== false,
    useNames: draft.useNames !== false,
    usePgc: draft.usePgc === true,
    radiusArcsec: Number.isFinite(draft.radiusArcsec)
      ? Number(draft.radiusArcsec)
      : DEFAULT_RADIUS,
    pgcColumn: String(draft.pgcColumn || ""),
    batchSize: Number.isFinite(draft.batchSize)
      ? Number(draft.batchSize)
      : DEFAULT_BATCH_SIZE,
  };
}

function isEmptyDraft(draft: SelectCrossmatchDraft): boolean {
  return (
    !draft.tableName.trim() &&
    !draft.rowFilter.trim() &&
    draft.useCoordinates &&
    draft.useNames &&
    !draft.usePgc &&
    draft.radiusArcsec === DEFAULT_RADIUS &&
    !draft.pgcColumn.trim() &&
    draft.batchSize === DEFAULT_BATCH_SIZE
  );
}

function ChannelFields({
  useCoordinates,
  useNames,
  usePgc,
  radiusInput,
  pgcColumn,
  onUseCoordinates,
  onUseNames,
  onUsePgc,
  onRadiusChange,
  onPgcColumnChange,
}: {
  useCoordinates: boolean;
  useNames: boolean;
  usePgc: boolean;
  radiusInput: string;
  pgcColumn: string;
  onUseCoordinates: (checked: boolean) => void;
  onUseNames: (checked: boolean) => void;
  onUsePgc: (checked: boolean) => void;
  onRadiusChange: (value: string) => void;
  onPgcColumnChange: (value: string) => void;
}): ReactElement {
  const busy = useFormBusy();
  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 text-subtle">
        <input
          type="checkbox"
          checked={useCoordinates}
          disabled={busy}
          onChange={(event) => {
            onUseCoordinates(event.target.checked);
          }}
          className="rounded border-border"
        />
        <span>objects within</span>
        <input
          type="number"
          min={0.001}
          step="any"
          value={radiusInput}
          disabled={busy || !useCoordinates}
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
          checked={useNames}
          disabled={busy}
          onChange={(event) => {
            onUseNames(event.target.checked);
          }}
          className="rounded border-border"
        />
        objects with a matching name
      </label>
      <label className="flex items-center gap-2 text-subtle">
        <input
          type="checkbox"
          checked={usePgc}
          disabled={busy}
          onChange={(event) => {
            onUsePgc(event.target.checked);
          }}
          className="rounded border-border"
        />
        <span>the claimed PGC in column</span>
        <input
          type="text"
          value={pgcColumn}
          disabled={busy || !usePgc}
          placeholder="pgc"
          onChange={(event) => {
            onPgcColumnChange(event.target.value);
          }}
          className={`${inlineInputClassName} w-28`}
        />
      </label>
    </div>
  );
}

export function AdminSelectCrossmatchPage(): ReactElement {
  const [initialDraft] = useState(() =>
    resolveFormInitialDraft(
      DRAFT_STORAGE_KEY,
      PREFILL_SCHEMA,
      normalizeDraft,
      readFormDraft,
    ),
  );
  const [tableName, setTableName] = useState(initialDraft?.tableName ?? "");
  const [rowFilter, setRowFilter] = useState(initialDraft?.rowFilter ?? "");
  const [useCoordinates, setUseCoordinates] = useState(
    initialDraft?.useCoordinates ?? true,
  );
  const [useNames, setUseNames] = useState(initialDraft?.useNames ?? true);
  const [usePgc, setUsePgc] = useState(initialDraft?.usePgc ?? false);
  const [radiusInput, setRadiusInput] = useState(
    String(initialDraft?.radiusArcsec ?? DEFAULT_RADIUS),
  );
  const radiusArcsec = Number(radiusInput) || 0;
  const [pgcColumn, setPgcColumn] = useState(initialDraft?.pgcColumn ?? "");
  const [batchSizeInput, setBatchSizeInput] = useState(
    String(initialDraft?.batchSize ?? DEFAULT_BATCH_SIZE),
  );
  const batchSize = Number(batchSizeInput);
  const [submitting, setSubmitting] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewTotalCount, setPreviewTotalCount] = useState<number | null>(
    null,
  );
  const [previewEligibleCount, setPreviewEligibleCount] = useState<
    number | null
  >(null);
  const [previewSampleCount, setPreviewSampleCount] = useState<number | null>(
    null,
  );
  const [previewStats, setPreviewStats] = useState<
    PreviewSelectCrossmatchCandidateCountStat[] | null
  >(null);
  const [previewRows, setPreviewRows] = useState<
    PreviewSelectCrossmatchRow[] | null
  >(null);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = "Select crossmatch | LEDA";
  }, []);

  function clearPreview(): void {
    setPreviewTotalCount(null);
    setPreviewEligibleCount(null);
    setPreviewSampleCount(null);
    setPreviewStats(null);
    setPreviewRows(null);
  }

  function validateForm(): string | null {
    if (!tableName.trim()) {
      return "Table name is required.";
    }
    if (!useCoordinates && !useNames && !usePgc) {
      return "Select at least one candidate channel.";
    }
    if (useCoordinates && !(radiusArcsec > 0)) {
      return "Radius must be greater than 0 when coordinates are enabled.";
    }
    if (usePgc && !pgcColumn.trim()) {
      return "PGC column is required when claimed PGC is enabled.";
    }
    if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 500_000) {
      return "Batch size must be an integer between 1 and 500000.";
    }
    return null;
  }

  function selectionBody() {
    return {
      table_name: tableName.trim(),
      use_coordinates: useCoordinates,
      use_names: useNames,
      radius_arcsec: radiusArcsec,
      pgc_column: usePgc ? pgcColumn.trim() : "",
      row_filter: rowFilter.trim(),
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
      const response = await previewSelectCrossmatch({
        client: adminClient,
        body: {
          ...selectionBody(),
          row_filter: rowFilter.trim() || null,
          sample_size: batchSize,
        },
      });
      if (response.error) {
        throw new Error(describeUnknownError(response.error));
      }
      const data = response.data.data;
      setPreviewTotalCount(data.total_count);
      setPreviewEligibleCount(data.eligible_count);
      setPreviewSampleCount(data.sample_count);
      setPreviewStats(data.candidate_count_stats);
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
      const response = await startSelectCrossmatch({
        client: adminClient,
        body: {
          params: {
            ...selectionBody(),
            batch_size: batchSize,
          },
          action_description: `select crossmatch ${tableName.trim()} batch=${batchSize}`,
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
  const draftValue: SelectCrossmatchDraft = {
    tableName,
    rowFilter,
    useCoordinates,
    useNames,
    usePgc,
    radiusArcsec,
    pgcColumn,
    batchSize,
  };
  const summaryText = summary({
    useCoordinates,
    useNames,
    usePgc,
    radiusArcsec,
    pgcColumn,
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
    <FormField key="channels" kind="custom" label="Select candidates from">
      <ChannelFields
        useCoordinates={useCoordinates}
        useNames={useNames}
        usePgc={usePgc}
        radiusInput={radiusInput}
        pgcColumn={pgcColumn}
        onUseCoordinates={(checked) => {
          setUseCoordinates(checked);
          setError(null);
        }}
        onUseNames={(checked) => {
          setUseNames(checked);
          setError(null);
        }}
        onUsePgc={(checked) => {
          setUsePgc(checked);
          setError(null);
        }}
        onRadiusChange={(next) => {
          setRadiusInput(next);
          setError(null);
        }}
        onPgcColumnChange={(next) => {
          setPgcColumn(next);
          setError(null);
        }}
      />
    </FormField>,
    <FormField key="summary" kind="custom" label="Summary">
      <p className="text-sm text-primary">{summaryText}</p>
    </FormField>,
    <Accordion key="advanced" title="Advanced settings">
      <FormField
        kind="number"
        id="batch_size"
        label="Batch size"
        hint="How many records are loaded in memory at once"
        value={batchSizeInput}
        min={1}
        max={500_000}
        required
        onChange={(next) => {
          setBatchSizeInput(next);
          setError(null);
        }}
      />
    </Accordion>,
  ];

  return (
    <>
      <Text as="h2" style="header" size="medium" className="mb-6">
        Select crossmatch
      </Text>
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
                  Start selection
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
        querySchema={PREFILL_SCHEMA}
      />
      {previewTotalCount !== null &&
      previewEligibleCount !== null &&
      previewSampleCount !== null &&
      previewStats &&
      previewRows ? (
        <div ref={previewRef}>
          <SelectCrossmatchPreview
            totalCount={previewTotalCount}
            eligibleCount={previewEligibleCount}
            sampleCount={previewSampleCount}
            candidateCountStats={previewStats}
            rows={previewRows}
          />
        </div>
      ) : null}
    </>
  );
}
