import React, { ReactElement, ReactNode, useEffect, useState } from "react";
import type { TapSyncResponse } from "@leda/lib/clients/backend";
import {
  executeSqlQuery,
  formatCaughtError,
  syncPayloadToTable,
  type TapTableColumn,
} from "../tap";
import { BibliographyRef } from "./BibliographyRef";
import { type CellPrimitive, type Column, CommonTable } from "./CommonTable";
import { Loading } from "./Loading";
import { Markdown } from "./Markdown";
import { Text } from "./Text";

function renderMarkdownCell(value: CellPrimitive): ReactNode {
  if (React.isValidElement(value)) {
    return value;
  }
  return <Markdown>{String(value)}</Markdown>;
}

function renderBibliographyCell(value: CellPrimitive): ReactNode {
  if (React.isValidElement(value)) {
    return value;
  }
  return <BibliographyRef code={String(value)} />;
}

function markdownColumns(columns: TapTableColumn[]): Column[] {
  return columns.map((column) => ({
    slug: column.name,
    renderCell:
      column.name === "bibcode" ? renderBibliographyCell : renderMarkdownCell,
  }));
}

export function SqlQueryEmbed({
  sql,
  onLoadingChange,
  executeQuery = executeSqlQuery,
}: {
  sql: string;
  onLoadingChange?: (loading: boolean) => void;
  executeQuery?: (sql: string) => Promise<TapSyncResponse>;
}): ReactElement {
  const [result, setResult] = useState<TapSyncResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onLoadingChange?.(loading);
    return () => {
      onLoadingChange?.(false);
    };
  }, [loading, onLoadingChange]);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      setLoading(true);
      setError(null);
      setResult(null);

      try {
        const payload = await executeQuery(sql);
        if (!cancelled) {
          setResult(payload);
        }
      } catch (runError) {
        if (!cancelled) {
          setError(formatCaughtError(runError));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [sql, executeQuery]);

  const tableData = result ? syncPayloadToTable(result) : null;
  const rowCount = tableData?.rows.length ?? 0;

  return (
    <div className="flex flex-col gap-3">
      {loading ? <Loading /> : null}
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-left"
        >
          <Text as="p" style="header" size="small">
            Query failed
          </Text>
          <Text as="p" className="mt-1 text-danger">
            {error}
          </Text>
        </div>
      ) : null}
      {tableData ? (
        <CommonTable
          columns={markdownColumns(tableData.columns)}
          data={tableData.rows}
        >
          <Text style="header" size="small">
            {rowCount === 1 ? "1 row" : `${rowCount} rows`}
          </Text>
        </CommonTable>
      ) : null}
    </div>
  );
}
