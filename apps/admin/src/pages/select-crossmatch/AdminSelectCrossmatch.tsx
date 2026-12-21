import { ReactElement, useEffect, useRef, useState } from "react";
import { MdPlayArrow, MdVisibility } from "react-icons/md";
import {
  previewSelectCrossmatch,
  startSelectCrossmatch,
  type PreviewSelectCrossmatchCandidateCountStat,
  type PreviewSelectCrossmatchRow,
} from "../../clients/admin";
import { adminClient } from "../../clients";
import { describeUnknownError, formatCaughtError } from "@leda/lib/tap";
import {
  Button,
  clearFormDraft,
  DecimalInput,
  Form,
  formControlClassName,
  formInlineControlClassName,
  Loading,
  Text,
  useFormBusy,
  type FormPrefillSchema,
} from "@leda/lib/ui";
import { sameEnvTasksOrigin } from "@leda/lib/origins";
import { FormTableSearchField } from "../../components/form/FormTableSearchField";
import { Accordion } from "../../components/ui";
import { SelectCrossmatchPreview } from "./SelectCrossmatchPreview";
import { summary } from "./summary";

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

const DEFAULTS: SelectCrossmatchDraft = {
  tableName: "",
  rowFilter: "",
  useCoordinates: true,
  useNames: true,
  usePgc: false,
  radiusArcsec: DEFAULT_RADIUS,
  pgcColumn: "",
  batchSize: DEFAULT_BATCH_SIZE,
};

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

function ChannelFields(): ReactElement {
  const form = Form.useFormInstance<SelectCrossmatchDraft>();
  const values = Form.useWatch(form);
  const busy = useFormBusy();
  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 text-subtle">
        <input
          type="checkbox"
          checked={values.useCoordinates}
          disabled={busy}
          onChange={(event) => {
            form.setFieldValue("useCoordinates", event.target.checked);
          }}
          className="rounded border-border"
        />
        <span>objects within</span>
        <DecimalInput
          value={values.radiusArcsec}
          disabled={busy || !values.useCoordinates}
          onChange={(next) => {
            form.setFieldValue("radiusArcsec", next);
          }}
          min={0.001}
          step="any"
          className={`${formInlineControlClassName} w-20`}
        />
        <span>arcsec</span>
      </label>
      <label className="flex items-center gap-2 text-subtle">
        <input
          type="checkbox"
          checked={values.useNames}
          disabled={busy}
          onChange={(event) => {
            form.setFieldValue("useNames", event.target.checked);
          }}
          className="rounded border-border"
        />
        objects with a matching name
      </label>
      <label className="flex items-center gap-2 text-subtle">
        <input
          type="checkbox"
          checked={values.usePgc}
          disabled={busy}
          onChange={(event) => {
            form.setFieldValue("usePgc", event.target.checked);
          }}
          className="rounded border-border"
        />
        <span>the claimed PGC in column</span>
        <input
          type="text"
          value={values.pgcColumn}
          disabled={busy || !values.usePgc}
          placeholder="pgc"
          onChange={(event) => {
            form.setFieldValue("pgcColumn", event.target.value);
          }}
          className={`${formInlineControlClassName} w-28`}
        />
      </label>
    </div>
  );
}

function validateForm(values: SelectCrossmatchDraft): string | null {
  if (!values.tableName.trim()) {
    return "Table name is required.";
  }
  if (!values.useCoordinates && !values.useNames && !values.usePgc) {
    return "Select at least one candidate channel.";
  }
  if (values.useCoordinates && !(values.radiusArcsec > 0)) {
    return "Radius must be greater than 0 when coordinates are enabled.";
  }
  if (values.usePgc && !values.pgcColumn.trim()) {
    return "PGC column is required when claimed PGC is enabled.";
  }
  if (
    !Number.isInteger(values.batchSize) ||
    values.batchSize < 1 ||
    values.batchSize > 500_000
  ) {
    return "Batch size must be an integer between 1 and 500000.";
  }
  return null;
}

export function AdminSelectCrossmatchPage(): ReactElement {
  const [form] = Form.useForm(DEFAULTS);
  const values = Form.useWatch(form);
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

  function selectionBody(current: SelectCrossmatchDraft) {
    return {
      table_name: current.tableName.trim(),
      use_coordinates: current.useCoordinates,
      use_names: current.useNames,
      radius_arcsec: current.radiusArcsec,
      pgc_column: current.usePgc ? current.pgcColumn.trim() : "",
      row_filter: current.rowFilter.trim(),
    };
  }

  async function handlePreview(): Promise<void> {
    const current = form.getFieldsValue();
    const validationError = validateForm(current);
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
          ...selectionBody(current),
          row_filter: current.rowFilter.trim() || null,
          sample_size: current.batchSize,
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

  async function handleFinish(current: SelectCrossmatchDraft): Promise<void> {
    const validationError = validateForm(current);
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
            ...selectionBody(current),
            batch_size: current.batchSize,
          },
          action_description: `select crossmatch ${current.tableName.trim()} batch=${current.batchSize}`,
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
  const summaryText = summary({
    useCoordinates: values.useCoordinates,
    useNames: values.useNames,
    usePgc: values.usePgc,
    radiusArcsec: values.radiusArcsec,
    pgcColumn: values.pgcColumn,
  });

  return (
    <>
      <Text as="h2" style="header" size="medium" className="mb-6">
        Select crossmatch
      </Text>
      <Form
        form={form}
        initialValues={DEFAULTS}
        busy={busy}
        error={error}
        persist={{
          key: DRAFT_STORAGE_KEY,
          schema: PREFILL_SCHEMA,
          normalize: normalizeDraft,
          isEmpty: isEmptyDraft,
        }}
        onValuesChange={() => {
          setError(null);
        }}
        onFinish={(current) => {
          void handleFinish(current);
        }}
      >
        <div className="space-y-5">
          <FormTableSearchField label="Table" />
          <Form.Item name="rowFilter" label="Only consider records where">
            <input
              className={formControlClassName}
              placeholder="mag < 15 AND survey = 'SDSS'"
            />
          </Form.Item>
          <Form.Item label="Select candidates from">
            <ChannelFields />
          </Form.Item>
          <Form.Item label="Summary">
            <p className="text-sm text-primary">{summaryText}</p>
          </Form.Item>
          <Accordion title="Advanced settings">
            <Form.Item
              name="batchSize"
              label="Batch size"
              hint="How many records are loaded in memory at once"
            >
              <DecimalInput
                inputMode="numeric"
                min={1}
                max={500_000}
                required
              />
            </Form.Item>
          </Accordion>
          <Form.Actions>
            <Button
              type="button"
              disabled={busy || !values.tableName.trim()}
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
            <Button type="submit" disabled={busy || !values.tableName.trim()}>
              {submitting ? (
                "Starting…"
              ) : (
                <>
                  <MdPlayArrow className="w-4 h-4 mr-1" />
                  Start selection
                </>
              )}
            </Button>
          </Form.Actions>
        </div>
      </Form>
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
