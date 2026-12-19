import { describe, expect, it } from "vitest";

import {
  buildFormQueryParams,
  formQueryParamsEqual,
  readFormQueryPrefill,
  readPrefixedQueryParams,
  resolveFormInitialDraft,
} from "./prefill";

interface SampleDraft {
  tableName: string;
  rowFilter: string;
  includePgc: boolean;
  radius: number;
  requireParameters: string[];
}

const schema = {
  tableName: "string",
  rowFilter: "string",
  includePgc: "boolean",
  radius: "number",
  requireParameters: "stringList",
} as const;

describe("readFormQueryPrefill", () => {
  it("returns null when no matching params are present", () => {
    const params = new URLSearchParams("page=1");
    expect(readFormQueryPrefill<SampleDraft>(params, schema)).toBeNull();
  });

  it("parses snake_case query keys into camelCase draft fields", () => {
    const params = new URLSearchParams(
      "table_name=foo&include_pgc=true&radius=45&require_parameters=coordinates,name&row_filter=ra%20IS%20NOT%20NULL",
    );
    expect(readFormQueryPrefill<SampleDraft>(params, schema)).toEqual({
      tableName: "foo",
      rowFilter: "ra IS NOT NULL",
      includePgc: true,
      radius: 45,
      requireParameters: ["coordinates", "name"],
    });
  });

  it("accepts 1/0 for booleans and ignores invalid numbers", () => {
    const params = new URLSearchParams("include_pgc=0&radius=nope");
    expect(readFormQueryPrefill<SampleDraft>(params, schema)).toEqual({
      includePgc: false,
    });
  });
});

describe("readPrefixedQueryParams", () => {
  it("collects values under a prefix", () => {
    const params = new URLSearchParams(
      "expr.ra=col_ra&expr.dec=col_dec&table_name=t",
    );
    expect(readPrefixedQueryParams(params, "expr.")).toEqual({
      ra: "col_ra",
      dec: "col_dec",
    });
  });
});

describe("buildFormQueryParams", () => {
  it("writes snake_case params and preserves unrelated keys", () => {
    const current = new URLSearchParams("page=1");
    const next = buildFormQueryParams(
      current,
      schema,
      {
        tableName: "foo",
        rowFilter: "",
        includePgc: true,
        radius: 45,
        requireParameters: ["coordinates", "name"],
      },
      [["expr.ra", "col_ra"]],
      ["expr."],
    );
    expect(next.get("page")).toBe("1");
    expect(next.get("table_name")).toBe("foo");
    expect(next.get("row_filter")).toBeNull();
    expect(next.get("include_pgc")).toBe("true");
    expect(next.get("radius")).toBe("45");
    expect(next.get("require_parameters")).toBe("coordinates,name");
    expect(next.get("expr.ra")).toBe("col_ra");
  });

  it("clears schema and prefixed keys when value is null", () => {
    const current = new URLSearchParams("table_name=foo&expr.ra=col_ra&page=1");
    const next = buildFormQueryParams<SampleDraft>(
      current,
      schema,
      null,
      [],
      ["expr."],
    );
    expect(next.get("page")).toBe("1");
    expect(next.get("table_name")).toBeNull();
    expect(next.get("expr.ra")).toBeNull();
  });

  it("reports equal params regardless of insertion order", () => {
    const left = new URLSearchParams("b=2&a=1");
    const right = new URLSearchParams("a=1&b=2");
    expect(formQueryParamsEqual(left, right)).toBe(true);
  });
});

describe("resolveFormInitialDraft", () => {
  function normalize(draft: Partial<SampleDraft> | null): SampleDraft | null {
    if (draft === null) {
      return null;
    }
    return {
      tableName: String(draft.tableName || ""),
      rowFilter: String(draft.rowFilter || ""),
      includePgc: draft.includePgc === true,
      radius: Number.isFinite(draft.radius) ? Number(draft.radius) : 30,
      requireParameters: Array.isArray(draft.requireParameters)
        ? draft.requireParameters
        : [],
    };
  }

  it("prefers query params over the stored draft", () => {
    const result = resolveFormInitialDraft(
      "draft-key",
      schema,
      normalize,
      () => ({
        tableName: "from-draft",
        includePgc: true,
        radius: 10,
      }),
      new URLSearchParams("table_name=from-url"),
    );
    expect(result).toEqual({
      tableName: "from-url",
      rowFilter: "",
      includePgc: false,
      radius: 30,
      requireParameters: [],
    });
  });

  it("falls back to the stored draft when the URL has no form params", () => {
    const result = resolveFormInitialDraft(
      "draft-key",
      schema,
      normalize,
      () => ({
        tableName: "from-draft",
        includePgc: true,
        radius: 10,
      }),
      new URLSearchParams(""),
    );
    expect(result).toEqual({
      tableName: "from-draft",
      rowFilter: "",
      includePgc: true,
      radius: 10,
      requireParameters: [],
    });
  });
});
