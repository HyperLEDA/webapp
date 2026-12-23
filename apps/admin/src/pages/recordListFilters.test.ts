import { describe, expect, it } from "vitest";

import {
  hasRecordListFilters,
  parseRecordListFilters,
  recordDetailHref,
} from "./recordListFilters";

describe("recordListFilters", () => {
  it("ignores pagination and column params when no filters are active", () => {
    const filters = parseRecordListFilters(
      new URLSearchParams("page=2&page_size=50&columns=Name,RA"),
    );

    expect(hasRecordListFilters(filters)).toBe(false);
    expect(recordDetailHref("rec-1", filters)).toBe("/records/rec-1");
  });

  it("preserves active table and triage filters in detail links", () => {
    const filters = parseRecordListFilters(
      new URLSearchParams(
        "table_name=sdss_dr17&triage_status=pending&page=1&page_size=25",
      ),
    );

    expect(hasRecordListFilters(filters)).toBe(true);
    expect(recordDetailHref("rec-2", filters)).toBe(
      "/records/rec-2?table_name=sdss_dr17&triage_status=pending",
    );
  });

  it("drops incompatible status filters when pgc or uploaded status is set", () => {
    const withPgc = parseRecordListFilters(
      new URLSearchParams(
        "table_name=sdss&pgc=42&upload_status=pending&triage_status=pending",
      ),
    );
    expect(recordDetailHref("rec-1", withPgc)).toBe(
      "/records/rec-1?table_name=sdss&pgc=42",
    );

    const withUploaded = parseRecordListFilters(
      new URLSearchParams("upload_status=uploaded&triage_status=pending"),
    );
    expect(recordDetailHref("rec-1", withUploaded)).toBe(
      "/records/rec-1?upload_status=uploaded",
    );
  });
});
