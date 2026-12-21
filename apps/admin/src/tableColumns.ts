import { describeUnknownError } from "@leda/lib/tap";
import { getTable, type ColumnDescription } from "./clients/admin";
import { adminClient } from "./clients";

const columnCache = new Map<string, Promise<ColumnDescription[]>>();

export function loadTableColumns(
  tableName: string,
): Promise<ColumnDescription[]> {
  const key = tableName.trim();
  const cached = columnCache.get(key);
  if (cached) {
    return cached;
  }

  const pending = (async () => {
    const response = await getTable({
      client: adminClient,
      query: { table_name: key },
    });
    if (response.error) {
      throw new Error(describeUnknownError(response.error));
    }
    return response.data.data.column_info;
  })();

  columnCache.set(key, pending);
  pending.catch(() => {
    if (columnCache.get(key) === pending) {
      columnCache.delete(key);
    }
  });
  return pending;
}
