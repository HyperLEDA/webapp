import { ReactElement, useEffect, useLayoutEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { TapSyncResponse } from "@leda/lib/clients/backend";
import { config } from "@leda/lib/config";
import { CatalogSqlPanel, Link, Stack } from "@leda/lib/ui";
import { parseSqlPermalink } from "@leda/lib/tap";
import { queryTap, tapBaseUrl } from "../lib/tapQuery";

const PUBLIC_SQL_EXAMPLE =
  "SELECT TOP 25 * FROM leda.designations WHERE pgc = 67872";

function executeTapQuery(sql: string): Promise<TapSyncResponse> {
  return queryTap(tapBaseUrl(config.backendBaseUrl), sql);
}

export function SqlQueryPage(): ReactElement {
  const [searchParams, setSearchParams] = useSearchParams();
  const permalinkSql = searchParams.get("q");
  const [sqlDraft, setSqlDraft] = useState(PUBLIC_SQL_EXAMPLE);

  useEffect(() => {
    document.title = "SQL | LEDA";
  }, []);

  useLayoutEffect(() => {
    if (!permalinkSql) {
      return;
    }
    setSqlDraft(parseSqlPermalink(permalinkSql));
  }, [permalinkSql]);

  function handleQueryRun(sql: string): void {
    setSearchParams({ q: sql }, { replace: true });
  }

  const noticeClassName =
    "w-full rounded-lg border border-dashed border-border bg-surface p-3 text-left";

  return (
    <Stack>
      <CatalogSqlPanel
        sql={sqlDraft}
        onSqlChange={setSqlDraft}
        permalinkRunKey={permalinkSql ? parseSqlPermalink(permalinkSql) : null}
        onQueryRun={handleQueryRun}
        executeQuery={executeTapQuery}
        idleNotices={
          <Stack>
            <div className={noticeClassName}>
              <span className="text-sm text-primary">
                For table and column descriptions, go to{" "}
                <Link href="/overview">Overview</Link>.
              </span>
            </div>
            <div className={noticeClassName}>
              <span className="text-sm text-primary">
                Queries use{" "}
                <Link href="https://www.ivoa.net/documents/ADQL/" external>
                  ADQL
                </Link>
              </span>
            </div>
          </Stack>
        }
      />
    </Stack>
  );
}
