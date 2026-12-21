import { ChangeEvent, ReactElement } from "react";
import { Input, type InputSuggestion } from "@leda/lib/ui";
import { loadTableColumns } from "../tableColumns";

export function ColumnSearchInput({
  id,
  value = "",
  disabled = false,
  required,
  placeholder,
  appearance,
  className,
  tableName,
  onChange,
}: {
  id?: string;
  value?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  appearance?: "form" | "inline";
  className?: string;
  tableName: string;
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
}): ReactElement {
  async function getSuggestions(query: string): Promise<InputSuggestion[]> {
    const trimmedTable = tableName.trim();
    if (trimmedTable === "") {
      return [{ label: "Select a table first" }];
    }

    const columns = await loadTableColumns(trimmedTable);
    const needle = query.trim().toLowerCase();
    const matches = columns.filter((column) => {
      if (needle === "") {
        return true;
      }
      return (
        column.name.toLowerCase().includes(needle) ||
        (column.description ?? "").toLowerCase().includes(needle)
      );
    });
    if (matches.length === 0) {
      return [{ label: "No matching columns" }];
    }
    return matches.map((column) => ({
      value: column.name,
      label: column.name,
      description: column.description || column.data_type,
    }));
  }

  return (
    <Input
      key={tableName.trim()}
      id={id}
      value={value}
      disabled={disabled}
      required={required}
      placeholder={placeholder}
      appearance={appearance}
      className={className}
      onChange={onChange}
      getSuggestions={getSuggestions}
    />
  );
}
