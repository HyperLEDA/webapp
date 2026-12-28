import { ReactElement, useEffect, useRef, useState } from "react";
import { MdPlayArrow, MdVisibility } from "react-icons/md";
import {
  previewSubmitCrossmatchV2,
  startSubmitCrossmatchV2,
  type PreviewSubmitCrossmatchV2Request,
  type PreviewSubmitCrossmatchV2Row,
} from "../../clients/admin";
import { adminClient } from "../../clients";
import { describeUnknownError, formatCaughtError } from "@leda/lib/tap";
import {
  Button,
  clearFormDraft,
  Form,
  Hint,
  Input,
  Loading,
  Stack,
  Text,
  useFormBusy,
  type FormPrefillSchema,
} from "@leda/lib/ui";
import { sameEnvTasksOrigin } from "@leda/lib/origins";
import { ColumnSearchInput } from "../../components/ColumnSearchInput";
import { ExpressionEditor } from "../../components/ExpressionEditor";
import { FormTableSearchField } from "../../components/form/FormTableSearchField";
import { Accordion } from "../../components/ui";
import {
  CrossmatchSkyPanel,
  useCrossmatchSkySelection,
} from "../crossmatch/CrossmatchSkyPanel";
import type { PreviewSkyRow } from "../crossmatch/outcome";
import { SubmitCrossmatchV2Preview } from "./SubmitCrossmatchV2Preview";
import { summary, type AcceptMode, type RulesMode } from "./summary";

const DEFAULT_RADIUS = 60;
const DEFAULT_REDSHIFT_TOLERANCE = 0.01;
const DEFAULT_P_VALUE_MIN = 0.05;
const DEFAULT_BATCH_SIZE = 1000;
const DRAFT_STORAGE_KEY = "leda.admin.submit-crossmatch-v2.draft";
const FORMULA_FIELDS = [
  "ra",
  "e_ra",
  "dec",
  "e_dec",
  "redshift",
  "redshift_error",
  "type",
  "name",
];
const FORMULA_LOOKUPS = [
  {
    name: "record",
    detail: "Read a record field",
    fields: [...FORMULA_FIELDS, "id"],
  },
  {
    name: "candidate",
    detail: "Read a candidate field",
    fields: [...FORMULA_FIELDS, "pgc"],
  },
];

interface SubmitCrossmatchV2Draft {
  tableName: string;
  rowFilter: string;
  rulesMode: RulesMode;
  useRadius: boolean;
  radiusArcsec: number;
  useName: boolean;
  useClaimedPgc: boolean;
  pgcColumn: string;
  useRedshift: boolean;
  redshiftTolerance: number;
  useNature: boolean;
  usePValue: boolean;
  pValueMin: number;
  useCustomRule: boolean;
  customExpression: string;
  acceptMode: AcceptMode;
  batchSize: number;
}

const DEFAULTS: SubmitCrossmatchV2Draft = {
  tableName: "",
  rowFilter: "",
  rulesMode: "or",
  useRadius: true,
  radiusArcsec: DEFAULT_RADIUS,
  useName: true,
  useClaimedPgc: false,
  pgcColumn: "",
  useRedshift: false,
  redshiftTolerance: DEFAULT_REDSHIFT_TOLERANCE,
  useNature: false,
  usePValue: false,
  pValueMin: DEFAULT_P_VALUE_MIN,
  useCustomRule: false,
  customExpression: "",
  acceptMode: "exactly_one",
  batchSize: DEFAULT_BATCH_SIZE,
};

const PREFILL_SCHEMA: FormPrefillSchema<SubmitCrossmatchV2Draft> = {
  tableName: "string",
  rowFilter: "string",
  rulesMode: "string",
  useRadius: "boolean",
  radiusArcsec: "number",
  useName: "boolean",
  useClaimedPgc: "boolean",
  pgcColumn: "string",
  useRedshift: "boolean",
  redshiftTolerance: "number",
  useNature: "boolean",
  usePValue: "boolean",
  pValueMin: "number",
  useCustomRule: "boolean",
  customExpression: "string",
  acceptMode: "string",
  batchSize: "number",
};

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
    usePValue: draft.usePValue === true,
    pValueMin: Number.isFinite(draft.pValueMin)
      ? Number(draft.pValueMin)
      : DEFAULT_P_VALUE_MIN,
    useCustomRule: draft.useCustomRule === true,
    customExpression: draft.customExpression ?? "",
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
    draft.rulesMode === "or" &&
    draft.useRadius &&
    draft.radiusArcsec === DEFAULT_RADIUS &&
    draft.useName &&
    !draft.useClaimedPgc &&
    !draft.pgcColumn.trim() &&
    !draft.useRedshift &&
    draft.redshiftTolerance === DEFAULT_REDSHIFT_TOLERANCE &&
    !draft.useNature &&
    !draft.usePValue &&
    draft.pValueMin === DEFAULT_P_VALUE_MIN &&
    !draft.useCustomRule &&
    !draft.customExpression.trim() &&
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
  pvalue?: { min_p: number };
  custom?: { expression: string };
}

function buildRules(draft: SubmitCrossmatchV2Draft): SubmitRulesPayload {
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
  if (draft.usePValue) {
    rules.pvalue = { min_p: draft.pValueMin };
  }
  if (draft.useCustomRule) {
    rules.custom = { expression: draft.customExpression.trim() };
  }
  return rules;
}

function MatchRuleFields(): ReactElement {
  const form = Form.useFormInstance<SubmitCrossmatchV2Draft>();
  const values = Form.useWatch(form);
  const busy = useFormBusy();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 text-subtle">
        <span>A candidate is a match if</span>
        <label className="inline-flex items-center gap-1">
          <Input
            kind="radio"
            name="rules_mode"
            checked={values.rulesMode === "or"}
            disabled={busy}
            onChange={() => {
              form.setFieldValue("rulesMode", "or");
            }}
          />
          any
        </label>
        <label className="inline-flex items-center gap-1">
          <Input
            kind="radio"
            name="rules_mode"
            checked={values.rulesMode === "and"}
            disabled={busy}
            onChange={() => {
              form.setFieldValue("rulesMode", "and");
            }}
          />
          all
        </label>
        <span>of the following is true:</span>
      </div>
      <label className="flex items-center gap-2 text-subtle">
        <Input
          kind="checkbox"
          checked={values.useRadius}
          disabled={busy}
          onChange={(event) => {
            form.setFieldValue("useRadius", event.target.checked);
          }}
        />
        <span>it is within</span>
        <Input
          kind="decimal"
          value={values.radiusArcsec}
          disabled={busy || !values.useRadius}
          onChange={(next) => {
            form.setFieldValue("radiusArcsec", next);
          }}
          min={0.001}
          step="any"
          appearance="inline"
          className="w-20"
        />
        <span>arcsec</span>
      </label>
      <label className="flex items-center gap-2 text-subtle">
        <Input
          kind="checkbox"
          checked={values.useName}
          disabled={busy}
          onChange={(event) => {
            form.setFieldValue("useName", event.target.checked);
          }}
        />
        it has a matching name
      </label>
      <label className="flex items-center gap-2 text-subtle">
        <Input
          kind="checkbox"
          checked={values.useClaimedPgc}
          disabled={busy}
          onChange={(event) => {
            form.setFieldValue("useClaimedPgc", event.target.checked);
          }}
        />
        <span>it matches the claimed PGC in column</span>
        <ColumnSearchInput
          tableName={values.tableName}
          value={values.pgcColumn}
          disabled={busy || !values.useClaimedPgc}
          placeholder="pgc"
          appearance="inline"
          className="w-28"
          onChange={(event) => {
            form.setFieldValue("pgcColumn", event.target.value);
          }}
        />
      </label>
      <label className="flex items-center gap-2 text-subtle">
        <Input
          kind="checkbox"
          checked={values.useRedshift}
          disabled={busy}
          onChange={(event) => {
            form.setFieldValue("useRedshift", event.target.checked);
          }}
        />
        <span>its redshift differs by less than</span>
        <Input
          kind="decimal"
          value={values.redshiftTolerance}
          disabled={busy || !values.useRedshift}
          onChange={(next) => {
            form.setFieldValue("redshiftTolerance", next);
          }}
          appearance="inline"
          className="w-20"
        />
      </label>
      <label className="flex items-center gap-2 text-subtle">
        <Input
          kind="checkbox"
          checked={values.useNature}
          disabled={busy}
          onChange={(event) => {
            form.setFieldValue("useNature", event.target.checked);
          }}
        />
        it has a compatible object type
      </label>
      <label className="flex items-center gap-2 text-subtle">
        <Input
          kind="checkbox"
          checked={values.usePValue}
          disabled={busy}
          onChange={(event) => {
            form.setFieldValue("usePValue", event.target.checked);
          }}
        />
        <span>its p-value is at least</span>
        <Input
          kind="decimal"
          value={values.pValueMin}
          disabled={busy || !values.usePValue}
          onChange={(next) => {
            form.setFieldValue("pValueMin", next);
          }}
          min={0}
          max={1}
          step="any"
          appearance="inline"
          className="w-20"
        />
      </label>
      <label className="flex items-center gap-2 text-subtle">
        <Input
          kind="checkbox"
          checked={values.useCustomRule}
          disabled={busy}
          onChange={(event) => {
            form.setFieldValue("useCustomRule", event.target.checked);
          }}
        />
        Custom rule
      </label>
      {values.useCustomRule && (
        <ExpressionEditor
          ariaLabel="Custom rule"
          lookups={FORMULA_LOOKUPS}
          value={values.customExpression}
          disabled={busy}
          onChange={(value) => {
            form.setFieldValue("customExpression", value);
          }}
        />
      )}
    </div>
  );
}

function AcceptModeFields(): ReactElement {
  const form = Form.useFormInstance<SubmitCrossmatchV2Draft>();
  const acceptMode = Form.useWatch(form, "acceptMode");
  const busy = useFormBusy();
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 text-subtle">
        <Input
          kind="radio"
          name="accept_mode"
          checked={acceptMode === "no_candidates"}
          disabled={busy}
          onChange={() => {
            form.setFieldValue("acceptMode", "no_candidates");
          }}
        />
        0 matches
        <Hint hintContent="mint new PGC" placement="top" />
      </label>
      <label className="flex items-center gap-2 text-subtle">
        <Input
          kind="radio"
          name="accept_mode"
          checked={acceptMode === "exactly_one"}
          disabled={busy}
          onChange={() => {
            form.setFieldValue("acceptMode", "exactly_one");
          }}
        />
        exactly 1 match
        <Hint hintContent="assign that PGC" placement="top" />
      </label>
      <label className="flex items-center gap-2 text-subtle">
        <Input
          kind="radio"
          name="accept_mode"
          checked={acceptMode === "both"}
          disabled={busy}
          onChange={() => {
            form.setFieldValue("acceptMode", "both");
          }}
        />
        0 or 1 matches
      </label>
    </div>
  );
}

function validateForm(values: SubmitCrossmatchV2Draft): string | null {
  if (!values.tableName.trim()) {
    return "Table name is required.";
  }
  if (values.useRadius && !(values.radiusArcsec > 0)) {
    return "Radius must be greater than 0 when the radius rule is enabled.";
  }
  if (values.useClaimedPgc && !values.pgcColumn.trim()) {
    return "PGC column is required when claimed PGC is enabled.";
  }
  if (values.useRedshift && !(values.redshiftTolerance > 0)) {
    return "Redshift tolerance must be greater than 0 when redshift is enabled.";
  }
  if (values.usePValue && !(values.pValueMin >= 0 && values.pValueMin <= 1)) {
    return "P-value threshold must be between 0 and 1 when the p-value rule is enabled.";
  }
  if (values.useCustomRule && !values.customExpression.trim()) {
    return "Enter a boolean formula for the custom rule.";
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

export function AdminSubmitCrossmatchV2Page(): ReactElement {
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
        neighbors: row.candidates ?? [],
      }))
    : null;
  const [selectedRecordId, setSelectedRecordId] =
    useCrossmatchSkySelection(skyRows);
  const skyRadiusArcsec = values.useRadius
    ? values.radiusArcsec
    : DEFAULT_RADIUS;

  useEffect(() => {
    document.title = "Submit crossmatch v2 | LEDA";
  }, []);

  function clearPreview(): void {
    setPreviewSampleCount(null);
    setPreviewTotalCount(null);
    setPreviewNewCount(null);
    setPreviewExistingCount(null);
    setPreviewEligiblePercent(null);
    setPreviewRows(null);
  }

  function selectionBody(
    current: SubmitCrossmatchV2Draft,
  ): PreviewSubmitCrossmatchV2Request {
    const rules = buildRules(current);
    return {
      table_name: current.tableName.trim(),
      row_filter: current.rowFilter.trim(),
      accept_mode: current.acceptMode,
      rules_mode: current.rulesMode,
      // SAFETY: SubmitRulesPayload is a named subset of the generated open rules bag.
      rules: rules as NonNullable<PreviewSubmitCrossmatchV2Request["rules"]>,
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
      const response = await previewSubmitCrossmatchV2({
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
      setPreviewTotalCount(data.total_count);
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

  async function handleFinish(current: SubmitCrossmatchV2Draft): Promise<void> {
    const validationError = validateForm(current);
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
            ...selectionBody(current),
            batch_size: current.batchSize,
          },
          action_description: `submit crossmatch v2 ${current.tableName.trim()} batch=${current.batchSize}`,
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
    rulesMode: values.rulesMode,
    useRadius: values.useRadius,
    radiusArcsec: values.radiusArcsec,
    useName: values.useName,
    useClaimedPgc: values.useClaimedPgc,
    pgcColumn: values.pgcColumn,
    useRedshift: values.useRedshift,
    redshiftTolerance: values.redshiftTolerance,
    useNature: values.useNature,
    usePValue: values.usePValue,
    pValueMin: values.pValueMin,
    useCustomRule: values.useCustomRule,
    acceptMode: values.acceptMode,
  });

  return (
    <div className="w-full">
      <Text as="h2" style="header" size="medium" className="mb-6">
        Submit crossmatch v2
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
            <hr className="border-border" />
            <Form.Item label="What counts as a match?">
              <MatchRuleFields />
            </Form.Item>
            <hr className="border-border" />
            <Form.Item label="Which records to submit?">
              <AcceptModeFields />
            </Form.Item>
            <hr className="border-border" />
            <Form.Item label="Summary">
              <p className="text-sm text-primary">{summaryText}</p>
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
        <div className="h-full min-h-0 min-w-0">
          <CrossmatchSkyPanel
            rows={skyRows ?? []}
            radiusArcsec={skyRadiusArcsec}
            selectedRecordId={selectedRecordId}
            showSearchRadius={values.useRadius}
          />
        </div>
      </Stack>
      {previewRows &&
      previewSampleCount !== null &&
      previewTotalCount !== null &&
      previewNewCount !== null &&
      previewExistingCount !== null &&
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
