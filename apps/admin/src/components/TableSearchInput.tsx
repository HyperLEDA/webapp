import { ReactElement } from "react";
import { Input, type InputSuggestion } from "@leda/lib/ui";
import { describeUnknownError } from "@leda/lib/tap";
import { getTableList } from "../clients/admin";
import { adminClient } from "../clients";

const TABLE_SEARCH_PAGE_SIZE = 20;

export async function getTableSuggestions(
  query: string,
): Promise<InputSuggestion[]> {
  const response = await getTableList({
    client: adminClient,
    query: {
      query: query.trim() || undefined,
      page: 0,
      page_size: TABLE_SEARCH_PAGE_SIZE,
    },
  });
  if (response.error) {
    throw new Error(describeUnknownError(response.error));
  }
  return response.data.data.tables.map((item) => ({
    value: item.name,
    label: item.name,
    description: item.description,
  }));
}

export function TableSearchInput({
  id,
  value,
  onChange,
  disabled = false,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}): ReactElement {
  return (
    <Input
      id={id}
      value={value}
      disabled={disabled}
      onChange={(event) => {
        onChange(event.target.value);
      }}
      getSuggestions={getTableSuggestions}
    />
  );
}
