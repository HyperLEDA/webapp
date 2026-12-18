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
  previewSubmitCrossmatchManual,
  startSubmitCrossmatchManual,
  type PreviewSubmitCrossmatchManualRow,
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
  type FormPrefillSchema,
} from "../../components/form";
import { Accordion } from "../../components/ui";
import { SubmitCrossmatchManualPreview } from "./SubmitCrossmatchManualPreview";

const DEFAULT_BATCH_SIZE = 5000;
const DRAFT_STORAGE_KEY = "leda.admin.submit-crossmatch-manual.draft";

interface SubmitCrossmatchManualDraft {
  tableName: string;
  rowFilter: string;
  batchSize: number;
}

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

export function AdminSubmitCrossmatchManualPage(): ReactElement {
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

  function validateForm(): string | null {
    if (!tableName.trim()) {
      return "Table name is required.";
    }
    if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 10_000) {
      return "Batch size must be an integer between 1 and 10000.";
    }
    return null;
  }

  function selectionBody() {
    return {
      table_name: tableName.trim(),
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
      const response = await previewSubmitCrossmatchManual({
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
      const response = await startSubmitCrossmatchManual({
        client: adminClient,
        body: {
          params: {
            ...selectionBody(),
            batch_size: batchSize,
          },
          action_description: `submit crossmatch manual ${tableName.trim()} batch=${batchSize}`,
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
  const draftValue: SubmitCrossmatchManualDraft = {
    tableName,
    rowFilter,
    batchSize,
  };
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
    <Accordion key="advanced" title="Advanced settings">
      <FormField
        kind="number"
        id="batch_size"
        label="Batch size"
        hint="How many records are loaded in memory at once"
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
        Submit manual crossmatch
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
        querySchema={PREFILL_SCHEMA}
      />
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
