import { KeyboardEventHandler, ReactElement } from "react";
import { querySimple } from "@leda/lib/clients/backend";
import type { PgcObject } from "@leda/lib/clients/backend";
import { backendClient } from "@leda/lib/clients";
import { describeUnknownError } from "@leda/lib/tap";
import { Input, type InputSuggestion } from "@leda/lib/ui";

const PGC_NAME_SUGGESTION_LIMIT = 5;

function isPgcNumberInput(value: string): boolean {
  return /^\d+$/.test(value.trim());
}

function pgcObjectLabel(object: PgcObject): string {
  return object.catalogs.designation?.name || `PGC ${object.pgc}`;
}

async function fetchPgcsByName(
  name: string,
  pageSize: number,
): Promise<PgcObject[]> {
  const response = await querySimple({
    client: backendClient,
    query: {
      name,
      page: 0,
      page_size: pageSize,
    },
  });
  if (response.error) {
    throw new Error(
      `Error during query: ${describeUnknownError(response.error)}`,
    );
  }
  return response.data.data.objects.filter(
    (object) => Object.keys(object.catalogs).length > 0,
  );
}

export async function resolvePgcQuery(value: string): Promise<number> {
  const trimmed = value.trim();
  if (isPgcNumberInput(trimmed)) {
    const pgc = Number.parseInt(trimmed, 10);
    if (!Number.isSafeInteger(pgc) || pgc <= 0) {
      throw new Error("Enter a valid PGC number");
    }
    return pgc;
  }

  if (trimmed === "") {
    throw new Error("Enter a PGC number or name");
  }

  const objects = await fetchPgcsByName(trimmed, PGC_NAME_SUGGESTION_LIMIT);
  if (objects.length === 1) {
    return objects[0].pgc;
  }
  if (objects.length === 0) {
    throw new Error(`No objects found for "${trimmed}"`);
  }
  throw new Error("Select a matching object");
}

async function getPgcSuggestions(query: string): Promise<InputSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed === "" || isPgcNumberInput(trimmed)) {
    return [];
  }

  const objects = await fetchPgcsByName(trimmed, PGC_NAME_SUGGESTION_LIMIT);
  const matches = objects.slice(0, PGC_NAME_SUGGESTION_LIMIT);
  if (matches.length === 0) {
    return [{ label: `No objects found for "${trimmed}"` }];
  }
  return matches.map((object) => ({
    value: String(object.pgc),
    label: pgcObjectLabel(object),
    description: `PGC ${object.pgc}`,
  }));
}

export function PgcLookupInput({
  id,
  value,
  disabled = false,
  required,
  autoFocus,
  placeholder = "PGC number or name",
  className,
  onChange,
  onKeyDown,
}: {
  id?: string;
  value: string;
  disabled?: boolean;
  required?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
  className?: string;
  onChange: (value: string) => void;
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
}): ReactElement {
  return (
    <Input
      id={id}
      value={value}
      disabled={disabled}
      required={required}
      autoFocus={autoFocus}
      placeholder={placeholder}
      className={className}
      onChange={(event) => {
        onChange(event.target.value);
      }}
      onKeyDown={onKeyDown}
      getSuggestions={getPgcSuggestions}
    />
  );
}
