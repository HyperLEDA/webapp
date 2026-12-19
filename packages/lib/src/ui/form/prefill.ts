export type FormPrefillFieldType =
  "string" | "number" | "boolean" | "stringList";

export type FormPrefillSchema<T> = {
  [K in keyof T]?: FormPrefillFieldType;
};

type PrefillValue = string | number | boolean | string[];

type PrefillBag = {
  [field: string]: PrefillValue;
};

function toSnakeCase(key: string): string {
  return key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function parseBoolean(raw: string): boolean | undefined {
  const value = raw.trim().toLowerCase();
  if (value === "1" || value === "true" || value === "yes") {
    return true;
  }
  if (value === "0" || value === "false" || value === "no") {
    return false;
  }
  return undefined;
}

function parseNumber(raw: string): number | undefined {
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

function parseStringList(raw: string): string[] {
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function parsePrefillValue(
  fieldType: FormPrefillFieldType,
  raw: string,
): PrefillValue | undefined {
  if (fieldType === "string") {
    return raw;
  }
  if (fieldType === "number") {
    return parseNumber(raw);
  }
  if (fieldType === "boolean") {
    return parseBoolean(raw);
  }
  return parseStringList(raw);
}

function writeSchemaField<T>(
  params: URLSearchParams,
  key: string,
  fieldType: FormPrefillFieldType,
  value: T,
): void {
  const paramKey = toSnakeCase(key);
  // SAFETY: schema field types match the corresponding draft field runtime types.
  const fieldValue = value[key as keyof T];
  if (fieldType === "string") {
    // SAFETY: schema declares this draft field as string.
    const text = fieldValue as string;
    if (text.length > 0) {
      params.set(paramKey, text);
    }
    return;
  }
  if (fieldType === "number") {
    // SAFETY: schema declares this draft field as number.
    const amount = fieldValue as number;
    if (Number.isFinite(amount)) {
      params.set(paramKey, String(amount));
    }
    return;
  }
  if (fieldType === "boolean") {
    // SAFETY: schema declares this draft field as boolean.
    const flag = fieldValue as boolean;
    params.set(paramKey, flag ? "true" : "false");
    return;
  }
  // SAFETY: schema declares this draft field as string[].
  const list = fieldValue as string[];
  const parts = list.filter((item) => item.length > 0);
  if (parts.length > 0) {
    params.set(paramKey, parts.join(","));
  }
}

function searchParamsEqual(
  left: URLSearchParams,
  right: URLSearchParams,
): boolean {
  const leftKeys = Array.from(left.keys()).sort();
  const rightKeys = Array.from(right.keys()).sort();
  if (leftKeys.length !== rightKeys.length) {
    return false;
  }
  return leftKeys.every(
    (key, index) =>
      key === rightKeys[index] && left.get(key) === right.get(key),
  );
}

export function getFormSearchParams(
  search: string = window.location.search,
): URLSearchParams {
  return new URLSearchParams(search);
}

export function readFormQueryPrefill<T>(
  searchParams: URLSearchParams,
  schema: FormPrefillSchema<T>,
): Partial<T> | null {
  const result: PrefillBag = {};
  let found = false;

  for (const key of Object.keys(schema)) {
    // SAFETY: schema keys are draft field names; values are FormPrefillFieldType by construction.
    const fieldType = schema[key as keyof FormPrefillSchema<T>];
    if (fieldType === undefined) {
      continue;
    }
    const raw = searchParams.get(toSnakeCase(key));
    if (raw === null) {
      continue;
    }
    const value = parsePrefillValue(fieldType, raw);
    if (value === undefined) {
      continue;
    }
    found = true;
    result[key] = value;
  }

  if (!found) {
    return null;
  }
  // SAFETY: keys come from FormPrefillSchema<T>; values are parsed by field type; pages normalize before use.
  return result as Partial<T>;
}

export function readPrefixedQueryParams(
  searchParams: URLSearchParams,
  prefix: string,
) {
  const entries: [string, string][] = [];
  for (const [key, value] of searchParams.entries()) {
    if (key.startsWith(prefix) && key.length > prefix.length) {
      entries.push([key.slice(prefix.length), value]);
    }
  }
  return Object.fromEntries(entries);
}

export function buildFormQueryParams<T>(
  current: URLSearchParams,
  schema: FormPrefillSchema<T>,
  value: T | null,
  extraEntries: Iterable<readonly [string, string]> = [],
  clearPrefixes: readonly string[] = [],
): URLSearchParams {
  const next = new URLSearchParams(current);

  for (const key of Object.keys(schema)) {
    next.delete(toSnakeCase(key));
  }
  for (const prefix of clearPrefixes) {
    const keysToDelete: string[] = [];
    for (const existing of next.keys()) {
      if (existing.startsWith(prefix)) {
        keysToDelete.push(existing);
      }
    }
    for (const existing of keysToDelete) {
      next.delete(existing);
    }
  }

  if (value !== null) {
    for (const key of Object.keys(schema)) {
      // SAFETY: schema keys are draft field names; values are FormPrefillFieldType by construction.
      const fieldType = schema[key as keyof FormPrefillSchema<T>];
      if (fieldType === undefined) {
        continue;
      }
      writeSchemaField(next, key, fieldType, value);
    }
    for (const [key, entryValue] of extraEntries) {
      if (entryValue.length > 0) {
        next.set(key, entryValue);
      }
    }
  }

  return next;
}

export function formQueryParamsEqual(
  left: URLSearchParams,
  right: URLSearchParams,
): boolean {
  return searchParamsEqual(left, right);
}

export function resolveFormInitialDraft<T>(
  draftKey: string,
  schema: FormPrefillSchema<T>,
  normalize: (draft: Partial<T> | null) => T | null,
  readDraft: (key: string) => Partial<T> | null,
  searchParams: URLSearchParams = getFormSearchParams(),
): T | null {
  const fromQuery = readFormQueryPrefill<T>(searchParams, schema);
  if (fromQuery !== null) {
    return normalize(fromQuery);
  }
  return normalize(readDraft(draftKey));
}
