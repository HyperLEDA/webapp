import type { ColumnDescription, DatatypeEnum } from "../../clients/admin";
import type { ParseOptions, ParseResult, ParsedRow } from "../types";

export const VIZIER_ROW_LIMIT = 50_000;

export const VIZIER_ENDPOINTS = [
  { value: "https://vizier.cfa.harvard.edu", label: "CfA Harvard" },
  { value: "https://vizier.idia.ac.za", label: "IDIA" },
  { value: "https://vizier.cds.unistra.fr", label: "CDS Strasbourg" },
  { value: "https://vizier.nao.ac.jp", label: "NAOJ" },
  { value: "https://vizier.china-vo.org", label: "China-VO" },
] as const;

export const DEFAULT_VIZIER_ENDPOINT = VIZIER_ENDPOINTS[0].value;

export interface VizierConfig {
  catalogName: string;
  tableName: string;
  endpoint: string;
}

export interface VizierTableInfo {
  name: string;
  nrows: number | null;
}

export interface VizierParseResult extends ParseResult {
  catalogName: string;
  tableName: string;
  description: string;
  bibcode: string;
  nrows: number | null;
  truncated: boolean;
}

interface VizierField {
  name: string;
  datatype: string;
  arraysize: string;
  unit: string;
  ucd: string;
  description: string;
}

function decodeXml(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_match, code: string) =>
      String.fromCharCode(Number(code)),
    )
    .replace(/&amp;/g, "&");
}

function readAttr(tag: string, name: string): string {
  const match = new RegExp(`\\b${name}="([^"]*)"`).exec(tag);
  if (match === null) {
    return "";
  }
  return decodeXml(match[1]);
}

function innerText(xml: string, tag: string): string {
  const match = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`).exec(xml);
  if (match === null) {
    return "";
  }
  return decodeXml(match[1].replace(/<[^>]+>/g, "").trim());
}

function infoValue(xml: string, name: string): string {
  const named = new RegExp(
    `<INFO\\b[^>]*\\bname="${name}"[^>]*\\bvalue="([^"]*)"`,
  ).exec(xml);
  if (named !== null) {
    return decodeXml(named[1]);
  }
  const reversed = new RegExp(
    `<INFO\\b[^>]*\\bvalue="([^"]*)"[^>]*\\bname="${name}"`,
  ).exec(xml);
  if (reversed === null) {
    return "";
  }
  return decodeXml(reversed[1]);
}

function vizierError(xml: string): string {
  const infoError = infoValue(xml, "Error");
  if (infoError !== "") {
    return infoError;
  }
  const warning = /<INFO\b[^>]*\bname="Warning"[^>]*\bvalue="([^"]*)"/.exec(
    xml,
  );
  if (warning !== null && /can't find table or catalogue/i.test(warning[1])) {
    return decodeXml(warning[1]);
  }
  const tsvError = /^#INFO\s+Error=(.+)$/m.exec(xml);
  if (tsvError === null) {
    return "";
  }
  return tsvError[1].trim();
}

function sanitizeColumnName(name: string, index: number): string {
  const trimmed = name.trim().replace(/\//g, "_");
  if (trimmed === "") {
    return `column_${index + 1}`;
  }
  return trimmed;
}

function votableDataType(datatype: string, arraysize: string): DatatypeEnum {
  if (arraysize !== "" && arraysize !== "1") {
    return "string";
  }
  switch (datatype.toLowerCase()) {
    case "short":
    case "int":
    case "long":
    case "unsignedbyte":
    case "unsignedshort":
    case "unsignedint":
    case "unsignedlong":
      return "integer";
    case "float":
    case "double":
      return "double";
    case "boolean":
    case "bit":
    case "char":
    case "unicodechar":
    case "string":
      return "string";
    default:
      return "string";
  }
}

function describeColumn(field: VizierField, index: number): ColumnDescription {
  const column: ColumnDescription = {
    name: sanitizeColumnName(field.name, index),
    data_type: votableDataType(field.datatype, field.arraysize),
  };
  if (field.unit !== "") {
    column.unit = field.unit;
  }
  if (field.ucd !== "") {
    column.ucd = field.ucd;
  }
  if (field.description !== "") {
    column.description = field.description;
  }
  return column;
}

function parseFields(tableXml: string): VizierField[] {
  const fields: VizierField[] = [];
  const pattern = /<FIELD\b([^>]*?)(?:\/>|>([\s\S]*?)<\/FIELD>)/g;
  let match = pattern.exec(tableXml);
  while (match !== null) {
    const attrs = match[1];
    const body = match[2] || "";
    fields.push({
      name: readAttr(attrs, "name") || readAttr(attrs, "ID"),
      datatype: readAttr(attrs, "datatype"),
      arraysize: readAttr(attrs, "arraysize"),
      unit: readAttr(attrs, "unit"),
      ucd: readAttr(attrs, "ucd"),
      description: innerText(body, "DESCRIPTION"),
    });
    match = pattern.exec(tableXml);
  }
  return fields;
}

function parseRows(
  tableXml: string,
  columns: string[],
  truncate: number | undefined,
): ParsedRow[] {
  const dataMatch = /<TABLEDATA\b[^>]*>([\s\S]*?)<\/TABLEDATA>/.exec(tableXml);
  if (dataMatch === null) {
    return [];
  }
  const rows: ParsedRow[] = [];
  const rowPattern = /<TR\b[^>]*>([\s\S]*?)<\/TR>/g;
  let rowMatch = rowPattern.exec(dataMatch[1]);
  while (rowMatch !== null) {
    if (truncate !== undefined && rows.length >= truncate) {
      break;
    }
    const cells: string[] = [];
    const cellPattern = /<TD\b[^>]*>([\s\S]*?)<\/TD>/g;
    let cellMatch = cellPattern.exec(rowMatch[1]);
    while (cellMatch !== null) {
      cells.push(decodeXml(cellMatch[1].trim()));
      cellMatch = cellPattern.exec(rowMatch[1]);
    }
    const row: ParsedRow = {};
    for (let index = 0; index < columns.length; index += 1) {
      row[columns[index]] = cells[index] ?? "";
    }
    rows.push(row);
    rowMatch = rowPattern.exec(dataMatch[1]);
  }
  return rows;
}

function bibcodeFromCites(cites: string): string {
  const trimmed = cites.trim();
  if (trimmed.toLowerCase().startsWith("bibcode:")) {
    return trimmed.slice("bibcode:".length).trim();
  }
  return trimmed;
}

function tableXml(xml: string): string {
  const match = /<TABLE\b[^>]*>([\s\S]*?)<\/TABLE>/.exec(xml);
  if (match === null) {
    return "";
  }
  return match[1];
}

function resourceXml(xml: string): string {
  const match = /<RESOURCE\b[^>]*>([\s\S]*?)<\/RESOURCE>/.exec(xml);
  if (match === null) {
    return xml;
  }
  return match[1];
}

export function parseVizierVotable(
  xml: string,
  options: ParseOptions = {},
): VizierParseResult {
  const error = vizierError(xml);
  if (error !== "") {
    throw new Error(error);
  }
  if (!xml.includes("<VOTABLE")) {
    throw new Error("VizieR did not return a VOTable");
  }

  const resource = resourceXml(xml);
  const table = tableXml(resource);
  if (table === "") {
    throw new Error("VizieR table was not found");
  }

  const fields = parseFields(table);
  if (fields.length === 0) {
    throw new Error("VizieR table has no columns");
  }

  const columnDescriptions = fields.map((field, index) =>
    describeColumn(field, index),
  );
  const columns = columnDescriptions.map((column) => column.name);
  const limit =
    options.truncate === undefined
      ? undefined
      : Math.max(0, Math.floor(options.truncate));
  const rows = parseRows(table, columns, limit);
  const matches = Number(infoValue(xml, "matches"));
  const truncated =
    infoValue(xml, "QUERY_STATUS") === "OVERFLOW" ||
    /truncated result/i.test(xml);
  const tableName =
    readAttr(/<TABLE\b[^>]*>/.exec(resource)?.[0] ?? "", "name") ||
    readAttr(/<RESOURCE\b[^>]*>/.exec(xml)?.[0] ?? "", "name");
  const catalogName = readAttr(
    /<RESOURCE\b[^>]*>/.exec(xml)?.[0] ?? "",
    "name",
  );
  const tableDescription = innerText(table, "DESCRIPTION");
  const catalogDescription = innerText(resource, "DESCRIPTION");

  return {
    columns,
    rows,
    columnDescriptions,
    catalogName,
    tableName,
    description: tableDescription || catalogDescription,
    bibcode: bibcodeFromCites(infoValue(xml, "cites")),
    nrows: Number.isFinite(matches) ? matches : null,
    truncated,
  };
}

export function parseVizierCatalogListing(text: string): VizierTableInfo[] {
  const error = vizierError(text);
  if (error !== "") {
    throw new Error(error);
  }

  const tables: VizierTableInfo[] = [];
  let currentName = "";
  for (const line of text.split(/\r?\n/)) {
    const nameMatch = /^#Name:\s*(.+)$/.exec(line);
    if (nameMatch !== null) {
      currentName = nameMatch[1].trim();
      continue;
    }
    const nrowsMatch = /^#INFO\s+nrows=(\d+)/.exec(line);
    if (nrowsMatch === null || currentName === "") {
      continue;
    }
    tables.push({
      name: currentName,
      nrows: Number(nrowsMatch[1]),
    });
    currentName = "";
  }
  return tables;
}

export function vizierTableId(config: { tableName: string }): string {
  return config.tableName.trim();
}

export function vizierCatalogId(config: {
  catalogName: string;
  tableName: string;
}): string {
  const catalogName = config.catalogName.trim();
  if (catalogName !== "") {
    return catalogName;
  }
  const tableName = config.tableName.trim();
  const parts = tableName.split("/");
  if (parts.length <= 1) {
    return tableName;
  }
  return parts.slice(0, -1).join("/");
}

export function vizierEndpoint(value: string): string {
  const endpoint = value.trim().replace(/\/+$/, "");
  if (endpoint === "") {
    return DEFAULT_VIZIER_ENDPOINT;
  }
  return endpoint;
}

function votableQuery(tableId: string, maxRows: number): string {
  return `/viz-bin/votable?-source=${encodeURIComponent(tableId)}&-out.max=${maxRows}&-out.all`;
}

function catalogQuery(catalogId: string): string {
  return `/viz-bin/asu-tsv?-source=${encodeURIComponent(catalogId)}&-meta.all`;
}

async function fetchVizier(
  endpoint: string,
  pathAndQuery: string,
): Promise<string> {
  const host = vizierEndpoint(endpoint);
  try {
    const response = await fetch(`${host}${pathAndQuery}`);
    if (!response.ok) {
      throw new Error(`VizieR request failed (${response.status})`);
    }
    const text = await response.text();
    if (text.includes("Page unavailable")) {
      throw new Error("VizieR is unavailable");
    }
    return text;
  } catch (cause) {
    if (cause instanceof Error) {
      throw cause;
    }
    const error = new Error("VizieR request failed");
    Object.assign(error, { cause });
    throw error;
  }
}

const vizierTablesCache = new Map<string, Promise<VizierTableInfo[]>>();

export function listVizierTables(
  catalogName: string,
  endpoint: string = DEFAULT_VIZIER_ENDPOINT,
): Promise<VizierTableInfo[]> {
  const catalogId = catalogName.trim();
  if (catalogId === "") {
    return Promise.resolve([]);
  }

  const key = `${endpoint}\0${catalogId}`;
  const cached = vizierTablesCache.get(key);
  if (cached) {
    return cached;
  }

  const pending = fetchVizier(endpoint, catalogQuery(catalogId)).then(
    parseVizierCatalogListing,
  );
  vizierTablesCache.set(key, pending);
  pending.catch(() => {
    if (vizierTablesCache.get(key) === pending) {
      vizierTablesCache.delete(key);
    }
  });
  return pending;
}

function tooLargeMessage(): string {
  return `VizieR table has more than ${VIZIER_ROW_LIMIT} rows; use the uploader for large tables`;
}

export async function parseVizier(
  config: VizierConfig,
  options: ParseOptions = {},
): Promise<VizierParseResult> {
  const tableId = vizierTableId(config);
  if (tableId === "") {
    throw new Error("VizieR table name is empty");
  }

  const preview = options.truncate !== undefined;
  const maxRows = preview
    ? Math.max(0, Math.floor(options.truncate ?? 0))
    : VIZIER_ROW_LIMIT;
  const parsed = parseVizierVotable(
    await fetchVizier(config.endpoint, votableQuery(tableId, maxRows)),
    options,
  );

  if (!preview && (parsed.truncated || parsed.rows.length > VIZIER_ROW_LIMIT)) {
    throw new Error(tooLargeMessage());
  }
  if (!preview && parsed.nrows !== null && parsed.nrows > VIZIER_ROW_LIMIT) {
    throw new Error(tooLargeMessage());
  }

  return parsed;
}

export function vizierTableTooLarge(nrows: number | null): boolean {
  return nrows !== null && nrows > VIZIER_ROW_LIMIT;
}

export function vizierTablePageUrl(config: VizierConfig): string {
  const host = vizierEndpoint(config.endpoint);
  const tableId = vizierTableId(config);
  const source = encodeURIComponent(tableId).replace(/%2F/g, "/");
  return `${host}/viz-bin/VizieR?-source=${source}`;
}

export function vizierUploadNote(config: VizierConfig): string {
  return `Uploaded from Vizier table ${vizierTablePageUrl(config)}`;
}
