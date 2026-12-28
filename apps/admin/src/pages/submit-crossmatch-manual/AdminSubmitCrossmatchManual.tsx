import { ReactElement, useEffect, useRef, useState } from "react";
import { MdPlayArrow, MdVisibility } from "react-icons/md";
import {
  startSubmitCrossmatchManual,
  type PreviewSubmitCrossmatchManualRow,
} from "../../clients/admin";
import { previewSubmitCrossmatchManual } from "../../clients/tasks";
import { adminClient, tasksClient } from "../../clients";
import { describeUnknownError, formatCaughtError } from "@leda/lib/tap";
import {
  Button,
  clearFormDraft,
  Form,
  Input,
  Loading,
  Text,
  type FormPrefillSchema,
} from "@leda/lib/ui";
import { sameEnvTasksOrigin } from "@leda/lib/origins";
import { FormTableSearchField } from "../../components/form/FormTableSearchField";
import { Accordion } from "../../components/ui";
import { SubmitCrossmatchManualPreview } from "./SubmitCrossmatchManualPreview";

const DEFAULT_BATCH_SIZE = 5000;
const DRAFT_STORAGE_KEY = "leda.admin.submit-crossmatch-manual.draft";

interface SubmitCrossmatchManualDraft {
  tableName: string;
  rowFilter: string;
  batchSize: number;
}

const DEFAULTS: SubmitCrossmatchManualDraft = {
  tableName: "",
  rowFilter: "",
  batchSize: DEFAULT_BATCH_SIZE,
};

const PREFILL_SCHEMA: FormPrefillSchema<SubmitCrossmatchManualDraft> = {
  tableName: "string",
  rowFilter: "string",
  batchSize: "number",
};

function normalizeDraft(
  draft: Partial<SubmitCrossmatchManualDraft> | null,
): SubmitCrossmatchManualDraft | null {
  if (draft === null) {
    return null;
  }
  return {
    tableName: String(draft.tableName || ""),
    rowFilter: String(draft.rowFilter || ""),
    batchSize: Number.isFinite(draft.batchSize)
      ? Number(draft.batchSize)
      : DEFAULT_BATCH_SIZE,
  };
}

function isEmptyDraft(draft: SubmitCrossmatchManualDraft): boolean {
  return (
    !draft.tableName.trim() &&
    !draft.rowFilter.trim() &&
    draft.batchSize === DEFAULT_BATCH_SIZE
  );
}

function validateForm(values: SubmitCrossmatchManualDraft): string | null {
  if (!values.tableName.trim()) {
    return "Table name is required.";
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

export function AdminSubmitCrossmatchManualPage(): ReactElement {
  const [form] = Form.useForm(DEFAULTS);
  const values = Form.useWatch(form);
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
  const [previewRows, setPreviewRows] = useState<
    PreviewSubmitCrossmatchManualRow[] | null
  >(null);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = "Submit manual crossmatch | LEDA";
  }, []);

  function clearPreview(): void {
    setPreviewSampleCount(null);
    setPreviewTotalCount(null);
    setPreviewNewCount(null);
    setPreviewExistingCount(null);
    setPreviewRows(null);
  }

  function selectionBody(current: SubmitCrossmatchManualDraft) {
    return {
      table_name: current.tableName.trim(),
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
      const response = await previewSubmitCrossmatchManual({
        client: tasksClient,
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
      setPreviewTotalCount(data.total_count);
      setPreviewNewCount(data.new_count);
      setPreviewExistingCount(data.existing_count);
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

  async function handleFinish(
    current: SubmitCrossmatchManualDraft,
  ): Promise<void> {
    const validationError = validateForm(current);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await startSubmitCrossmatchManual({
        client: adminClient,
        body: {
          params: {
            ...selectionBody(current),
            batch_size: current.batchSize,
          },
          action_description: `submit crossmatch manual ${current.tableName.trim()} batch=${current.batchSize}`,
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
        Submit manual crossmatch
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
            <Input placeholder="mag < 15 AND survey = 'SDSS'" />
          </Form.Item>
          <Accordion title="Advanced settings">
            <Form.Item
              name="batchSize"
              label="Batch size"
              hint="How many records are loaded in memory at once"
            >
              <Input
                kind="decimal"
                inputMode="numeric"
                min={1}
                max={10_000}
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
                  Start submit
                </>
              )}
            </Button>
          </Form.Actions>
        </div>
      </Form>
      {previewRows &&
      previewSampleCount !== null &&
      previewTotalCount !== null &&
      previewNewCount !== null &&
      previewExistingCount !== null ? (
        <div ref={previewRef}>
          <SubmitCrossmatchManualPreview
            sampleCount={previewSampleCount}
            totalCount={previewTotalCount}
            newCount={previewNewCount}
            existingCount={previewExistingCount}
            rows={previewRows}
          />
        </div>
      ) : null}
    </div>
  );
}
