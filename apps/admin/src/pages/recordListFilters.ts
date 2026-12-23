import type { CrossmatchTriageStatus, UploadStatus } from "../clients/admin";

export interface RecordListFilters {
  tableName: string | null;
  recordId: string | null;
  pgc: number | null;
  uploadStatus: UploadStatus | null;
  triageStatus: CrossmatchTriageStatus | null;
}

export function parseUploadStatus(value: string | null): UploadStatus | null {
  if (value === "uploaded" || value === "pending") {
    return value;
  }
  return null;
}

export function parseTriageStatus(
  value: string | null,
): CrossmatchTriageStatus | null {
  if (value === "pending" || value === "resolved" || value === "unprocessed") {
    return value;
  }
  return null;
}

export function parsePgc(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed)) {
    return null;
  }
  return parsed;
}

export function parseRecordListFilters(
  searchParams: URLSearchParams,
): RecordListFilters {
  const tableName = searchParams.get("table_name")?.trim() || null;
  const recordId = searchParams.get("record_id")?.trim() || null;
  const pgc = parsePgc(searchParams.get("pgc"));
  const uploadStatus =
    pgc === null ? parseUploadStatus(searchParams.get("upload_status")) : null;
  const triageStatus =
    pgc === null && uploadStatus !== "uploaded"
      ? parseTriageStatus(searchParams.get("triage_status"))
      : null;

  return {
    tableName,
    recordId: pgc === null ? recordId : null,
    pgc,
    uploadStatus,
    triageStatus,
  };
}

export function hasRecordListFilters(filters: RecordListFilters): boolean {
  return (
    filters.tableName !== null ||
    filters.recordId !== null ||
    filters.pgc !== null ||
    filters.uploadStatus !== null ||
    filters.triageStatus !== null
  );
}

export function recordListFilterSearchParams(
  filters: RecordListFilters,
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.tableName !== null) {
    params.set("table_name", filters.tableName);
  }
  if (filters.pgc !== null) {
    params.set("pgc", filters.pgc.toString());
  } else {
    if (filters.recordId !== null) {
      params.set("record_id", filters.recordId);
    }
    if (filters.uploadStatus !== null) {
      params.set("upload_status", filters.uploadStatus);
    }
    if (filters.triageStatus !== null && filters.uploadStatus !== "uploaded") {
      params.set("triage_status", filters.triageStatus);
    }
  }
  return params;
}

export function recordDetailHref(
  recordId: string,
  filters?: RecordListFilters | null,
): string {
  if (!filters || !hasRecordListFilters(filters)) {
    return `/records/${recordId}`;
  }
  const search = recordListFilterSearchParams(filters).toString();
  return search ? `/records/${recordId}?${search}` : `/records/${recordId}`;
}
