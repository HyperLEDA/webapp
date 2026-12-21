import { ReactElement, useEffect, useRef, useState } from "react";
import { MdPlayArrow, MdVisibility } from "react-icons/md";
import {
  previewCrossmatch,
  startCrossmatch,
  type PreviewCrossmatchStat,
  type StartCrossmatchRequest,
} from "../../clients/admin";
import { adminClient } from "../../clients";
import { describeUnknownError, formatCaughtError } from "@leda/lib/tap";
import {
  Button,
  clearFormDraft,
  DecimalInput,
  Form,
  formControlClassName,
  Loading,
  Stack,
  Text,
  type FormPrefillSchema,
} from "@leda/lib/ui";
import { sameEnvTasksOrigin } from "@leda/lib/origins";
import { FormTableSearchField } from "../../components/form/FormTableSearchField";
import { Accordion } from "../../components/ui";
import { CrossmatchPreview } from "./CrossmatchPreview";
import {
  CrossmatchSkyPanel,
  useCrossmatchSkySelection,
} from "./CrossmatchSkyPanel";
import type { PreviewSkyRow } from "./outcome";

const DEFAULT_RADIUS = 30;
const DEFAULT_BATCH_SIZE = 1000;
const DRAFT_STORAGE_KEY = "leda.admin.crossmatch.draft";

interface CrossmatchDraft {
  tableName: string;
  includePgc: boolean;
  includeRedshift: boolean;
  includeNature: boolean;
  radius: number;
  pgcColumn: string;
  redshiftTolerance: number;
  rowFilter: string;
  batchSize: number;
}

const DEFAULTS: CrossmatchDraft = {
  tableName: "",
  includePgc: false,
  includeRedshift: false,
  includeNature: false,
  radius: DEFAULT_RADIUS,
  pgcColumn: "",
  redshiftTolerance: 0,
  rowFilter: "",
  batchSize: DEFAULT_BATCH_SIZE,
};

const PREFILL_SCHEMA: FormPrefillSchema<CrossmatchDraft> = {
  tableName: "string",
  includePgc: "boolean",
  includeRedshift: "boolean",
  includeNature: "boolean",
  radius: "number",
  pgcColumn: "string",
  redshiftTolerance: "number",
  rowFilter: "string",
  batchSize: "number",
};

function normalizeCrossmatchDraft(
  draft: Partial<CrossmatchDraft> | null,
): CrossmatchDraft | null {
  if (draft === null) {
    return null;
  }
  return {
    tableName: String(draft.tableName || ""),
    includePgc: draft.includePgc === true,
    includeRedshift: draft.includeRedshift === true,
    includeNature: draft.includeNature === true,
    radius: Number.isFinite(draft.radius)
      ? Number(draft.radius)
      : DEFAULT_RADIUS,
    pgcColumn: String(draft.pgcColumn || ""),
    redshiftTolerance: Number.isFinite(draft.redshiftTolerance)
      ? Number(draft.redshiftTolerance)
      : 0,
    rowFilter: String(draft.rowFilter || ""),
    batchSize: Number.isFinite(draft.batchSize)
      ? Number(draft.batchSize)
      : DEFAULT_BATCH_SIZE,
  };
}

function isEmptyCrossmatchDraft(draft: CrossmatchDraft): boolean {
  return (
    !draft.tableName.trim() &&
    !draft.includePgc &&
    !draft.includeRedshift &&
    !draft.includeNature &&
    draft.radius === DEFAULT_RADIUS &&
    !draft.pgcColumn.trim() &&
    draft.redshiftTolerance === 0 &&
    !draft.rowFilter.trim() &&
    draft.batchSize === DEFAULT_BATCH_SIZE
  );
}

function buildStartParams(
  values: CrossmatchDraft,
): StartCrossmatchRequest["params"] {
  return {
    table_name: values.tableName.trim(),
    include_redshift: values.includeRedshift,
    include_nature: values.includeNature,
    radius_arcsec: values.radius,
    pgc_column: values.includePgc ? values.pgcColumn.trim() : "",
    redshift_tolerance: values.includeRedshift ? values.redshiftTolerance : 0,
    row_filter: values.rowFilter.trim(),
    batch_size: values.batchSize,
  };
}

function validateForm(values: CrossmatchDraft): string | null {
  if (!values.tableName.trim()) {
    return "Table name is required.";
  }
  if (!(values.radius > 0)) {
    return "Radius must be greater than 0.";
  }
  if (values.includePgc && !values.pgcColumn.trim()) {
    return "PGC column is required when using PGC information.";
  }
  if (values.includeRedshift && !(values.redshiftTolerance > 0)) {
    return "Redshift tolerance must be greater than 0 when using redshift information.";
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

export function AdminCrossmatchPage(): ReactElement {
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
  const [previewStatistics, setPreviewStatistics] = useState<
    PreviewCrossmatchStat[] | null
  >(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const previewRows: PreviewSkyRow[] | null = previewStatistics
    ? previewStatistics.flatMap((stat) =>
        stat.rows.map((row) => ({
          ...row,
          status: stat.status,
          triage: stat.triage,
        })),
      )
    : null;
  const [selectedRecordId, setSelectedRecordId] =
    useCrossmatchSkySelection(previewRows);

  useEffect(() => {
    document.title = "Crossmatch | LEDA";
  }, []);

  function clearPreview(): void {
    setPreviewTotalCount(null);
    setPreviewEligibleCount(null);
    setPreviewSampleCount(null);
    setPreviewStatistics(null);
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
      const response = await previewCrossmatch({
        client: adminClient,
        body: {
          table_name: current.tableName.trim(),
          include_redshift: current.includeRedshift,
          include_nature: current.includeNature,
          radius_arcsec: current.radius,
          pgc_column: current.includePgc ? current.pgcColumn.trim() : "",
          redshift_tolerance: current.includeRedshift
            ? current.redshiftTolerance
            : 0,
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
      setPreviewStatistics(data.statistics);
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

  async function handleFinish(current: CrossmatchDraft): Promise<void> {
    const validationError = validateForm(current);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await startCrossmatch({
        client: adminClient,
        body: {
          params: buildStartParams(current),
          action_description: `crossmatch ${current.tableName.trim()} radius=${current.radius}`,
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

  return (
    <div className="w-full">
      <Text as="h2" style="header" size="medium" className="mb-6">
        Crossmatch
      </Text>

      <Stack direction={{ base: "column", lg: "row" }}>
        <Form
          form={form}
          initialValues={DEFAULTS}
          busy={busy}
          error={error}
          persist={{
            key: DRAFT_STORAGE_KEY,
            schema: PREFILL_SCHEMA,
            normalize: normalizeCrossmatchDraft,
            isEmpty: isEmptyCrossmatchDraft,
          }}
          onValuesChange={() => {
            setError(null);
          }}
          onFinish={(current) => {
            void handleFinish(current);
          }}
        >
          <div className="space-y-5">
            <FormTableSearchField label="Table name" />
            <Form.Item name="rowFilter" label="Row filter">
              <input
                className={formControlClassName}
                placeholder="mag < 15 AND survey = 'SDSS'"
              />
            </Form.Item>
            <Form.Item name="radius" label="Search radius (arcsec)">
              <DecimalInput min={0.001} step="any" required />
            </Form.Item>
            <Form.Item
              name="includePgc"
              label="Use PGC information"
              valuePropName="checked"
            >
              <input type="checkbox" className="rounded border-border" />
            </Form.Item>
            {values.includePgc ? (
              <Form.Item name="pgcColumn" label="PGC column">
                <input
                  className={formControlClassName}
                  required
                  placeholder="Raw-table PGC column"
                />
              </Form.Item>
            ) : null}
            <Form.Item
              name="includeRedshift"
              label="Use redshift information"
              valuePropName="checked"
            >
              <input type="checkbox" className="rounded border-border" />
            </Form.Item>
            {values.includeRedshift ? (
              <Form.Item
                name="redshiftTolerance"
                label="Redshift tolerance"
                hint="Absolute Δz. How much a record's redshift can deviate from the PGC before it is not considered a match."
              >
                <DecimalInput required />
              </Form.Item>
            ) : null}
            <Form.Item
              name="includeNature"
              label="Use nature information"
              valuePropName="checked"
            >
              <input type="checkbox" className="rounded border-border" />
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
                    Preview a batch
                  </>
                )}
              </Button>
              <Button type="submit" disabled={busy || !values.tableName.trim()}>
                {submitting ? (
                  "Starting…"
                ) : (
                  <>
                    <MdPlayArrow className="w-4 h-4 mr-1" />
                    Start
                  </>
                )}
              </Button>
            </Form.Actions>
          </div>
        </Form>

        <div className="h-full min-h-0 min-w-0">
          <CrossmatchSkyPanel
            rows={previewRows ?? []}
            radiusArcsec={values.radius}
            selectedRecordId={selectedRecordId}
          />
        </div>
      </Stack>

      {previewTotalCount !== null &&
      previewEligibleCount !== null &&
      previewSampleCount !== null &&
      previewStatistics ? (
        <div ref={previewRef}>
          <CrossmatchPreview
            totalCount={previewTotalCount}
            eligibleCount={previewEligibleCount}
            sampleCount={previewSampleCount}
            statistics={previewStatistics}
            onLocate={setSelectedRecordId}
          />
        </div>
      ) : null}
    </div>
  );
}
