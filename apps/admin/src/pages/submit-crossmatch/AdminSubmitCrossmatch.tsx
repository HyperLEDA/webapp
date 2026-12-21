import { ReactElement, useEffect, useRef, useState } from "react";
import { MdPlayArrow, MdVisibility } from "react-icons/md";
import {
  previewSubmitCrossmatch,
  startSubmitCrossmatch,
  type PreviewSubmitCrossmatchRow,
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
  Text,
  useFormBusy,
  type FormPrefillSchema,
} from "@leda/lib/ui";
import { sameEnvTasksOrigin } from "@leda/lib/origins";
import { FormTableSearchField } from "../../components/form/FormTableSearchField";
import { Accordion } from "../../components/ui";
import { SubmitCrossmatchPreview } from "./SubmitCrossmatchPreview";

const DEFAULT_BATCH_SIZE = 1000;
const DRAFT_STORAGE_KEY = "leda.admin.submit-crossmatch.draft";
const SUBMIT_PARAMETERS = [
  "coordinates",
  "name",
  "pgc",
  "redshift",
  "nature",
] as const;
const DEFAULT_REQUIRED_PARAMETERS: SubmitParameter[] = [];

type SubmitParameter = (typeof SUBMIT_PARAMETERS)[number];

interface SubmitCrossmatchDraft {
  tableName: string;
  rowFilter: string;
  includeNew: boolean;
  includeExisting: boolean;
  requireParameters: SubmitParameter[];
  batchSize: number;
}

const DEFAULTS: SubmitCrossmatchDraft = {
  tableName: "",
  rowFilter: "",
  includeNew: true,
  includeExisting: true,
  requireParameters: [...DEFAULT_REQUIRED_PARAMETERS],
  batchSize: DEFAULT_BATCH_SIZE,
};

const PREFILL_SCHEMA: FormPrefillSchema<SubmitCrossmatchDraft> = {
  tableName: "string",
  rowFilter: "string",
  includeNew: "boolean",
  includeExisting: "boolean",
  requireParameters: "stringList",
  batchSize: "number",
};

function normalizeRequireParameters(
  draft: Partial<SubmitCrossmatchDraft>,
): SubmitParameter[] {
  if (!("requireParameters" in draft)) {
    return [...DEFAULT_REQUIRED_PARAMETERS];
  }
  const value = draft.requireParameters;
  if (!Array.isArray(value)) {
    return [...DEFAULT_REQUIRED_PARAMETERS];
  }
  return SUBMIT_PARAMETERS.filter((name) => value.includes(name));
}

function normalizeDraft(
  draft: Partial<SubmitCrossmatchDraft> | null,
): SubmitCrossmatchDraft | null {
  if (draft === null) {
    return null;
  }
  return {
    tableName: String(draft.tableName || ""),
    rowFilter: String(draft.rowFilter || ""),
    includeNew: draft.includeNew !== false,
    includeExisting: draft.includeExisting !== false,
    requireParameters: normalizeRequireParameters(draft),
    batchSize: Number.isFinite(draft.batchSize)
      ? Number(draft.batchSize)
      : DEFAULT_BATCH_SIZE,
  };
}

function isDefaultRequired(value: SubmitParameter[]): boolean {
  return (
    value.length === DEFAULT_REQUIRED_PARAMETERS.length &&
    DEFAULT_REQUIRED_PARAMETERS.every((name) => value.includes(name))
  );
}

function isEmptyDraft(draft: SubmitCrossmatchDraft): boolean {
  return (
    !draft.tableName.trim() &&
    !draft.rowFilter.trim() &&
    draft.includeNew &&
    draft.includeExisting &&
    isDefaultRequired(draft.requireParameters) &&
    draft.batchSize === DEFAULT_BATCH_SIZE
  );
}

function selectedParameters(
  requireParameters: SubmitParameter[],
): SubmitParameter[] {
  return SUBMIT_PARAMETERS.filter((name) => requireParameters.includes(name));
}

function RequireParameterFields(): ReactElement {
  const form = Form.useFormInstance<SubmitCrossmatchDraft>();
  const values = Form.useWatch(form);
  const requireParameters = values.requireParameters;
  const busy = useFormBusy();
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-2">
      {SUBMIT_PARAMETERS.map((name) => (
        <label
          key={name}
          className="inline-flex items-center gap-2 text-subtle"
        >
          <input
            type="checkbox"
            checked={requireParameters.includes(name)}
            disabled={busy}
            onChange={(event) => {
              const checked = event.target.checked;
              const next = checked
                ? selectedParameters(
                    requireParameters.includes(name)
                      ? requireParameters
                      : requireParameters.concat([name]),
                  )
                : requireParameters.filter((item) => item !== name);
              form.setFieldValue("requireParameters", next);
            }}
            className="rounded border-border"
          />
          {name}
        </label>
      ))}
    </div>
  );
}

function validateForm(values: SubmitCrossmatchDraft): string | null {
  if (!values.tableName.trim()) {
    return "Table name is required.";
  }
  if (!values.includeNew && !values.includeExisting) {
    return "Select at least one outcome.";
  }
  if (
    !Number.isInteger(values.batchSize) ||
    values.batchSize < 1 ||
    values.batchSize > 10_000
  ) {
    return "Batch size must be an integer between 1 and 10000.";
  }
  return null;
}

export function AdminSubmitCrossmatchPage(): ReactElement {
  const [form] = Form.useForm(DEFAULTS);
  const values = Form.useWatch(form);
  const [submitting, setSubmitting] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewSampleCount, setPreviewSampleCount] = useState<number | null>(
    null,
  );
  const [previewNewCount, setPreviewNewCount] = useState<number | null>(null);
  const [previewExistingCount, setPreviewExistingCount] = useState<
    number | null
  >(null);
  const [previewEligiblePercent, setPreviewEligiblePercent] = useState<
    number | null
  >(null);
  const [previewRows, setPreviewRows] = useState<
    PreviewSubmitCrossmatchRow[] | null
  >(null);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = "Submit crossmatch results | LEDA";
  }, []);

  function clearPreview(): void {
    setPreviewSampleCount(null);
    setPreviewNewCount(null);
    setPreviewExistingCount(null);
    setPreviewEligiblePercent(null);
    setPreviewRows(null);
  }

  function selectionBody(current: SubmitCrossmatchDraft) {
    return {
      table_name: current.tableName.trim(),
      row_filter: current.rowFilter.trim(),
      include_new: current.includeNew,
      include_existing: current.includeExisting,
      require_parameters: current.includeExisting
        ? selectedParameters(current.requireParameters)
        : [],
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
      const response = await previewSubmitCrossmatch({
        client: adminClient,
        body: {
          ...selectionBody(current),
          sample_size: current.batchSize,
        },
      });
      if (response.error) {
        throw new Error(describeUnknownError(response.error));
      }
      const data = response.data.data;
      setPreviewSampleCount(data.sample_count);
      setPreviewNewCount(data.new_count);
      setPreviewExistingCount(data.existing_count);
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

  async function handleFinish(current: SubmitCrossmatchDraft): Promise<void> {
    const validationError = validateForm(current);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await startSubmitCrossmatch({
        client: adminClient,
        body: {
          params: {
            ...selectionBody(current),
            batch_size: current.batchSize,
          },
          action_description: `submit crossmatch ${current.tableName.trim()} batch=${current.batchSize}`,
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
    <>
      <Text as="h2" style="header" size="medium" className="mb-6">
        Submit crossmatch results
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
          <FormTableSearchField label="Table name" />
          <Form.Item name="rowFilter" label="Row filter">
            <input
              className={formControlClassName}
              placeholder="mag < 15 AND survey = 'SDSS'"
            />
          </Form.Item>
          <Form.Item
            name="includeNew"
            label="New objects"
            valuePropName="checked"
          >
            <input type="checkbox" className="rounded border-border" />
          </Form.Item>
          <Form.Item
            name="includeExisting"
            label="Existing matches"
            valuePropName="checked"
          >
            <input type="checkbox" className="rounded border-border" />
          </Form.Item>
          {values.includeExisting ? (
            <Form.Item label="For matches on existing objects, require at least all of these parameters to match:">
              <RequireParameterFields />
            </Form.Item>
          ) : null}
          <Accordion title="Advanced settings">
            <Form.Item
              name="batchSize"
              label="Batch size"
              hint="How many records are loaded in memory at once"
            >
              <DecimalInput inputMode="numeric" min={1} max={10_000} required />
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
                  Start
                </>
              )}
            </Button>
          </Form.Actions>
        </div>
      </Form>
      {previewRows &&
      previewSampleCount !== null &&
      previewNewCount !== null &&
      previewExistingCount !== null &&
      previewEligiblePercent !== null ? (
        <div ref={previewRef}>
          <SubmitCrossmatchPreview
            sampleCount={previewSampleCount}
            newCount={previewNewCount}
            existingCount={previewExistingCount}
            eligiblePercent={previewEligiblePercent}
            hasRowFilter={Boolean(values.rowFilter.trim())}
            rows={previewRows}
          />
        </div>
      ) : null}
    </>
  );
}
