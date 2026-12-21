import { ReactElement, ReactNode, useEffect, useRef, useState } from "react";
import { MdUpload } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import {
  Button,
  CommonTable,
  Form,
  formControlClassName,
  Loading,
  Stack,
  SuggestibleInput,
} from "@leda/lib/ui";
import { formatApiError, formatCaughtError } from "@leda/lib/tap";

import {
  DataType,
  listReferenceRows,
  type ReferenceRowItem,
} from "../clients/admin";
import { adminClient } from "../clients";
import { formatReferenceValue } from "../components/ui/referenceValues";
import { CsvConfigFields } from "../upload/csv/ConfigFields";
import { inferColumns } from "../upload/csv/infer";
import type { CsvConfig } from "../upload/csv/parser";
import { FitsConfigFields } from "../upload/fits/ConfigFields";
import type { FitsConfig } from "../upload/fits/parser";
import {
  CSV_FILE_TYPE,
  FILE_TYPES,
  FITS_FILE_TYPE,
  matchFileType,
  tableNameFromFilename,
  type FileTypeId,
} from "../upload/registry";
import { PREVIEW_ROW_LIMIT, uploadTable } from "../upload/upload";
import type { ParseResult } from "../upload/types";
import { VizierConfigFields } from "../upload/vizier/ConfigFields";
import {
  DEFAULT_VIZIER_ENDPOINT,
  listVizierTables,
  parseVizier,
  vizierCatalogId,
  vizierTableId,
  vizierTableTooLarge,
  VIZIER_ROW_LIMIT,
  type VizierConfig,
  type VizierTableInfo,
} from "../upload/vizier/parser";

const SEARCH_DEBOUNCE_MS = 300;
const BIBCODE_PATTERN = /^([0-9]{4}[A-Za-z0-9&.]{5}[A-Za-z0-9.]{9}[A-Z.])$/;

const TABLE_TYPES: { value: DataType; label: string }[] = [
  { value: "regular", label: "Regular" },
  { value: "compilation", label: "Compilation" },
];

const SOURCE_KINDS = [
  { value: "file", label: "File" },
  { value: "vizier", label: "VizieR" },
] as const;

type SourceKind = (typeof SOURCE_KINDS)[number]["value"];

const FILE_ACCEPT = FILE_TYPES.flatMap((type) => type.extensions).join(",");

interface TableUploadDraft {
  sourceKind: SourceKind;
  fileTypeId: string;
  separator: string;
  skipLines: number;
  hduIndex: number;
  vizierEndpoint: string;
  vizierCatalog: string;
  vizierTable: string;
  tableName: string;
  tableType: DataType;
  description: string;
  bibcode: string;
}

const DEFAULTS: TableUploadDraft = {
  sourceKind: "file",
  fileTypeId: "",
  separator: ",",
  skipLines: 0,
  hduIndex: 1,
  vizierEndpoint: DEFAULT_VIZIER_ENDPOINT,
  vizierCatalog: "",
  vizierTable: "",
  tableName: "",
  tableType: "regular",
  description: "",
  bibcode: "",
};

interface BibSuggestion {
  code: string;
  title: string;
}

interface AutoMetadata {
  tableName: string;
  description: string;
  bibcode: string;
}

function bibSuggestion(item: ReferenceRowItem): BibSuggestion | null {
  const code =
    formatReferenceValue(item.row.code).trim() ||
    formatReferenceValue(item.key.code).trim();
  if (!code) {
    return null;
  }
  return { code, title: formatReferenceValue(item.row.title).trim() };
}

function isFileTypeId(value: string): value is FileTypeId {
  return FILE_TYPES.some((type) => type.id === value);
}

function isSourceKind(value: string): value is SourceKind {
  return SOURCE_KINDS.some((kind) => kind.value === value);
}

function csvConfigFromDraft(draft: TableUploadDraft): CsvConfig {
  return {
    separator: draft.separator,
    skipLines: Math.max(0, Math.floor(draft.skipLines) || 0),
  };
}

function fitsConfigFromDraft(draft: TableUploadDraft): FitsConfig {
  return {
    hduIndex: Math.max(0, Math.floor(draft.hduIndex) || 0),
  };
}

function vizierConfigFromDraft(draft: TableUploadDraft): VizierConfig {
  return {
    catalogName: draft.vizierCatalog,
    tableName: draft.vizierTable,
    endpoint: draft.vizierEndpoint,
  };
}

function tooLargeMessage(): string {
  return `VizieR table has more than ${VIZIER_ROW_LIMIT} rows; use the uploader for large tables`;
}

function BibcodeInput({
  id,
  value = "",
  disabled = false,
  onChange,
}: {
  id?: string;
  value?: string;
  disabled?: boolean;
  onChange?: (value: string) => void;
}): ReactElement {
  const [suggestions, setSuggestions] = useState<BibSuggestion[]>([]);
  const requestId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    },
    [],
  );

  async function load(query: string): Promise<void> {
    const id = requestId.current + 1;
    requestId.current = id;
    try {
      const response = await listReferenceRows({
        client: adminClient,
        path: { schema: "common", table: "bib" },
        query: {
          query: query.trim() || undefined,
          page: 0,
          page_size: 20,
        },
      });
      if (id !== requestId.current) {
        return;
      }
      if (response.error) {
        throw new Error(formatApiError(response.error));
      }
      setSuggestions(
        response.data.data.items.flatMap((item) => {
          const suggestion = bibSuggestion(item);
          return suggestion ? [suggestion] : [];
        }),
      );
    } catch {
      if (id === requestId.current) {
        setSuggestions([]);
      }
    }
  }

  function schedule(query: string): void {
    if (timer.current) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => {
      void load(query);
    }, SEARCH_DEBOUNCE_MS);
  }

  function suggestionNodes(): ReactNode[] {
    return suggestions.map((item) => (
      <button
        key={item.code}
        type="button"
        className="w-full px-3 py-2 text-left text-sm hover:bg-surface-2"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => onChange?.(item.code)}
      >
        <div>{item.code}</div>
        {item.title ? (
          <div className="text-xs text-muted">{item.title}</div>
        ) : null}
      </button>
    ));
  }

  return (
    <SuggestibleInput
      id={id}
      value={value}
      disabled={disabled}
      placeholder="Select or enter bibcode…"
      onChange={(next) => {
        onChange?.(next);
        schedule(next);
      }}
      onFocus={() => {
        void load(value);
      }}
      getSuggestions={suggestionNodes}
    />
  );
}

export function TableUploadPage(): ReactElement {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const autoMetadata = useRef<AutoMetadata>({
    tableName: "",
    description: "",
    bibcode: "",
  });
  const [form] = Form.useForm<TableUploadDraft>(DEFAULTS);
  const values = Form.useWatch(form);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ParseResult | null>(null);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vizierTables, setVizierTables] = useState<VizierTableInfo[]>([]);

  const sourceKind = isSourceKind(values.sourceKind)
    ? values.sourceKind
    : "file";
  const hasFile = file !== null;
  const fileTypeId = isFileTypeId(values.fileTypeId) ? values.fileTypeId : "";
  const vizierReady = vizierTableId(vizierConfigFromDraft(values)) !== "";
  const sourceReady = sourceKind === "file" ? hasFile : vizierReady;
  const typeReady =
    sourceKind === "vizier"
      ? vizierReady
      : fileTypeId === "csv"
        ? values.separator !== ""
        : fileTypeId === "fits";
  const bibcodeValue = values.bibcode.trim();
  const bibcodeError =
    bibcodeValue !== "" && !BIBCODE_PATTERN.test(bibcodeValue)
      ? "Invalid bibcode"
      : null;
  const canSubmit =
    sourceReady &&
    typeReady &&
    values.tableName.trim() !== "" &&
    values.description.trim() !== "" &&
    bibcodeValue !== "" &&
    bibcodeError === null &&
    preview !== null &&
    !parsing &&
    !uploading &&
    parseError === null;

  useEffect(() => {
    document.title = "Upload table | LEDA";
  }, []);

  useEffect(() => {
    if (sourceKind !== "vizier") {
      setVizierTables([]);
      return;
    }

    const catalogId = vizierCatalogId({
      catalogName: values.vizierCatalog,
      tableName: values.vizierTable,
    });
    if (catalogId === "") {
      setVizierTables([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      void listVizierTables(catalogId, values.vizierEndpoint)
        .then((tables) => {
          if (cancelled) {
            return;
          }
          setVizierTables(tables);
          const selected = values.vizierTable.trim();
          if (tables.length === 1 && selected === "") {
            form.setFieldValue("vizierTable", tables[0].name);
            return;
          }
          if (
            selected !== "" &&
            tables.length > 0 &&
            !tables.some((table) => table.name === selected)
          ) {
            form.setFieldValue("vizierTable", "");
          }
        })
        .catch(() => {
          if (!cancelled) {
            setVizierTables([]);
          }
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    form,
    sourceKind,
    values.vizierCatalog,
    values.vizierEndpoint,
    values.vizierTable,
  ]);

  useEffect(() => {
    if (sourceKind === "file") {
      if (!file || fileTypeId === "") {
        setPreview(null);
        setParsing(false);
        setParseError(null);
        return;
      }

      if (fileTypeId === "csv" && values.separator === "") {
        setPreview(null);
        setParsing(false);
        setParseError("Separator is empty");
        return;
      }
    } else if (!vizierReady) {
      setPreview(null);
      setParsing(false);
      setParseError(null);
      return;
    }

    let cancelled = false;
    setParsing(true);
    setParseError(null);

    const draft = form.getFieldsValue();
    const delay = sourceKind === "vizier" ? SEARCH_DEBOUNCE_MS : 0;
    const timer = setTimeout(() => {
      if (sourceKind === "vizier") {
        void parseVizier(vizierConfigFromDraft(draft), {
          truncate: PREVIEW_ROW_LIMIT,
        })
          .then((result) => {
            if (cancelled) {
              return;
            }
            const selected = vizierTables.find(
              (table) => table.name === result.tableName,
            );
            if (vizierTableTooLarge(selected?.nrows ?? result.nrows)) {
              setPreview(null);
              setParseError(tooLargeMessage());
              return;
            }

            const current = form.getFieldsValue();
            const nextAuto: AutoMetadata = {
              tableName: tableNameFromFilename(
                result.tableName || result.catalogName,
              ),
              description: result.description,
              bibcode: result.bibcode,
            };
            form.setFieldsValue({
              tableName:
                current.tableName.trim() === "" ||
                current.tableName === autoMetadata.current.tableName
                  ? nextAuto.tableName
                  : current.tableName,
              description:
                current.description.trim() === "" ||
                current.description === autoMetadata.current.description
                  ? nextAuto.description
                  : current.description,
              bibcode:
                current.bibcode.trim() === "" ||
                current.bibcode === autoMetadata.current.bibcode
                  ? nextAuto.bibcode
                  : current.bibcode,
            });
            autoMetadata.current = nextAuto;
            setPreview(result);
          })
          .catch((cause) => {
            if (cancelled) {
              return;
            }
            setPreview(null);
            setParseError(formatCaughtError(cause));
          })
          .finally(() => {
            if (!cancelled) {
              setParsing(false);
            }
          });
        return;
      }

      const pending =
        fileTypeId === "csv" && file
          ? CSV_FILE_TYPE.parse(file, csvConfigFromDraft(draft), {
              truncate: PREVIEW_ROW_LIMIT,
            })
          : file
            ? FITS_FILE_TYPE.parse(file, fitsConfigFromDraft(draft), {
                truncate: PREVIEW_ROW_LIMIT,
              })
            : Promise.reject(new Error("No file selected"));

      void pending
        .then((result) => {
          if (cancelled) {
            return;
          }
          setPreview(result);
        })
        .catch((cause) => {
          if (cancelled) {
            return;
          }
          setPreview(null);
          setParseError(formatCaughtError(cause));
        })
        .finally(() => {
          if (!cancelled) {
            setParsing(false);
          }
        });
    }, delay);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    file,
    fileTypeId,
    form,
    sourceKind,
    values.separator,
    values.skipLines,
    values.hduIndex,
    values.vizierCatalog,
    values.vizierEndpoint,
    values.vizierTable,
    vizierReady,
    vizierTables,
  ]);

  function chooseFile(next: File): void {
    const matched = matchFileType(next.name);
    const csvConfig = CSV_FILE_TYPE.defaultConfig(next.name);
    const fitsConfig = FITS_FILE_TYPE.defaultConfig(next.name);
    setFile(next);
    form.setFieldsValue({
      fileTypeId: matched?.id ?? "",
      separator: csvConfig.separator,
      skipLines: csvConfig.skipLines,
      hduIndex: fitsConfig.hduIndex,
      tableName: tableNameFromFilename(next.name),
    });
    autoMetadata.current = {
      tableName: tableNameFromFilename(next.name),
      description: "",
      bibcode: "",
    };
    setError(null);
    setProgress(null);
  }

  function clearFile(): void {
    setFile(null);
    form.setFieldValue("fileTypeId", "");
    setPreview(null);
    setParseError(null);
    setError(null);
    setProgress(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function selectFileType(next: string): void {
    if (!file) {
      form.setFieldValue("fileTypeId", "");
      return;
    }
    const matched = FILE_TYPES.find((type) => type.id === next);
    if (!matched) {
      return;
    }
    if (matched.id === "csv") {
      const config = matched.defaultConfig(file.name);
      form.setFieldsValue({
        separator: config.separator,
        skipLines: config.skipLines,
      });
      return;
    }
    form.setFieldValue("hduIndex", matched.defaultConfig(file.name).hduIndex);
  }

  function selectSource(next: string): void {
    if (!isSourceKind(next)) {
      return;
    }
    form.setFieldsValue({
      sourceKind: next,
      tableName: "",
      description: "",
      bibcode: "",
    });
    autoMetadata.current = {
      tableName: "",
      description: "",
      bibcode: "",
    };
    setPreview(null);
    setParseError(null);
    setError(null);
    setProgress(null);
  }

  async function parseForUpload(
    current: TableUploadDraft,
  ): Promise<ParseResult> {
    if (current.sourceKind === "vizier") {
      const parsed = await parseVizier(vizierConfigFromDraft(current));
      if (parsed.truncated || parsed.rows.length > VIZIER_ROW_LIMIT) {
        throw new Error(tooLargeMessage());
      }
      return parsed;
    }
    if (!file) {
      throw new Error("No file selected");
    }
    const nextType = isFileTypeId(current.fileTypeId) ? current.fileTypeId : "";
    if (nextType === "csv") {
      return CSV_FILE_TYPE.parse(file, csvConfigFromDraft(current));
    }
    if (nextType === "fits") {
      return FITS_FILE_TYPE.parse(file, fitsConfigFromDraft(current));
    }
    throw new Error("Unknown file type");
  }

  async function handleFinish(current: TableUploadDraft): Promise<void> {
    if (!canSubmit) {
      return;
    }

    setUploading(true);
    setError(null);
    setProgress(null);

    try {
      const parsed = await parseForUpload(current);
      const columns =
        parsed.columnDescriptions ?? inferColumns(parsed.columns, parsed.rows);
      await uploadTable({
        tableName: current.tableName.trim(),
        description: current.description.trim(),
        bibcode: current.bibcode.trim(),
        datatype: current.tableType,
        columns,
        rows: parsed.rows,
        onProgress: (completed, total) => {
          setProgress(`Uploading batch ${completed} of ${total}`);
        },
      });
      void navigate(`/table/${encodeURIComponent(current.tableName.trim())}`);
    } catch (cause) {
      setError(formatCaughtError(cause));
    } finally {
      setUploading(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Button type="button" onClick={() => void navigate("/tables")}>
          Back
        </Button>
      </div>

      {progress ? <p className="text-sm text-muted mb-3">{progress}</p> : null}

      <Form
        form={form}
        initialValues={DEFAULTS}
        busy={uploading}
        error={error}
        onValuesChange={() => {
          setError(null);
        }}
        onFinish={(current) => {
          void handleFinish(current);
        }}
      >
        <div className="space-y-5">
          <Stack direction={{ base: "column", lg: "row" }}>
            <section className="rounded-lg border border-border bg-surface p-3 flex flex-col gap-3">
              <Form.Item name="sourceKind" label="Source">
                <select
                  className={formControlClassName}
                  onChange={(event) => selectSource(event.target.value)}
                >
                  {SOURCE_KINDS.map((kind) => (
                    <option key={kind.value} value={kind.value}>
                      {kind.label}
                    </option>
                  ))}
                </select>
              </Form.Item>

              {sourceKind === "file" ? (
                <>
                  <Form.Item label="File">
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          hoverText="Choose file"
                          className="w-8 h-8 p-0 justify-center"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <MdUpload className="w-5 h-5" />
                        </Button>
                        {file ? (
                          <Button type="button" transparent onClick={clearFile}>
                            Clear
                          </Button>
                        ) : null}
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept={FILE_ACCEPT}
                          className="hidden"
                          onChange={(event) => {
                            const next = event.target.files?.[0];
                            if (next) {
                              chooseFile(next);
                            }
                          }}
                        />
                      </div>
                      {file ? (
                        <span className="text-sm">{file.name}</span>
                      ) : null}
                    </div>
                  </Form.Item>

                  <Form.Item name="fileTypeId" label="File type">
                    <select
                      className={formControlClassName}
                      disabled={!hasFile}
                      onChange={(event) => selectFileType(event.target.value)}
                    >
                      <option value="">Unknown</option>
                      {FILE_TYPES.map((type) => (
                        <option key={type.id} value={type.id}>
                          {type.label}
                        </option>
                      ))}
                    </select>
                  </Form.Item>

                  {fileTypeId === "csv" ? (
                    <CsvConfigFields disabled={!hasFile || uploading} />
                  ) : null}
                  {fileTypeId === "fits" ? (
                    <FitsConfigFields disabled={!hasFile || uploading} />
                  ) : null}
                </>
              ) : (
                <VizierConfigFields
                  disabled={uploading}
                  tables={vizierTables}
                />
              )}
            </section>

            <section className="rounded-lg border border-border bg-surface p-3 flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <Form.Item name="tableName" label="Table name">
                  <input
                    className={formControlClassName}
                    disabled={!sourceReady}
                    placeholder="sdss_dr12"
                  />
                </Form.Item>
                <Form.Item name="tableType" label="Table type">
                  <select
                    className={formControlClassName}
                    disabled={!sourceReady}
                  >
                    {TABLE_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </Form.Item>
              </div>
              <Form.Item name="description" label="Description">
                <textarea
                  className={formControlClassName}
                  rows={3}
                  disabled={!sourceReady}
                />
              </Form.Item>
              <Form.Item name="bibcode" label="Bibcode" error={bibcodeError}>
                <BibcodeInput disabled={!sourceReady} />
              </Form.Item>
            </section>
          </Stack>

          <Form.Actions>
            <Button type="submit" disabled={!canSubmit}>
              {uploading ? "Saving…" : "Save"}
            </Button>
          </Form.Actions>
        </div>
      </Form>

      <section className="rounded-lg border border-border bg-surface p-3 overflow-auto mt-4">
        {parsing ? <Loading /> : null}
        {!parsing && parseError ? (
          <p className="text-sm text-danger" role="alert">
            {parseError}
          </p>
        ) : null}
        {!parsing && !parseError && preview ? (
          <CommonTable
            columns={preview.columns.map((column) => ({
              slug: column,
              label: column,
            }))}
            data={preview.rows}
          />
        ) : null}
        {!parsing && !parseError && !preview ? (
          <p className="text-sm text-muted">No preview</p>
        ) : null}
      </section>
    </>
  );
}
