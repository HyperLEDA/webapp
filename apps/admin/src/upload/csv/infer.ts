import type { ColumnDescription, DatatypeEnum } from "../../clients/admin";
import type { ParsedRow } from "../types";

const INTEGER = /^-?\d+$/;
const NUMBER = /^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
const INT32_MAX = 2147483647n;
const INT64_MAX = 9223372036854775807n;

function absBigInt(value: bigint): bigint {
  return value < 0n ? -value : value;
}

function inferIntegerType(values: string[]): DatatypeEnum {
  let widest: DatatypeEnum = "integer";
  for (const value of values) {
    const magnitude = absBigInt(BigInt(value));
    if (magnitude > INT64_MAX) {
      return "string";
    }
    if (magnitude > INT32_MAX) {
      widest = "long";
    }
  }
  return widest;
}

function inferDataType(values: string[]): DatatypeEnum {
  const present = values
    .map((value) => value.trim())
    .filter((value) => value !== "");
  if (present.length === 0) {
    return "string";
  }
  if (present.every((value) => INTEGER.test(value))) {
    return inferIntegerType(present);
  }
  if (present.every((value) => NUMBER.test(value))) {
    return "double";
  }
  return "string";
}

export function inferColumns(
  columns: string[],
  rows: ParsedRow[],
): ColumnDescription[] {
  return columns.map((name) => ({
    name,
    data_type: inferDataType(rows.map((row) => row[name] ?? "")),
  }));
}
