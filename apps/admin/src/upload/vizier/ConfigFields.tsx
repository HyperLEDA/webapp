import { ReactElement } from "react";
import { Form, formControlClassName } from "@leda/lib/ui";

import { VIZIER_ENDPOINTS, type VizierTableInfo } from "./parser";

function VizierTableSelect({
  id,
  value = "",
  disabled = false,
  tables,
  onChange,
}: {
  id?: string;
  value?: string;
  disabled?: boolean;
  tables: VizierTableInfo[];
  onChange?: (value: string) => void;
}): ReactElement {
  const options = tables.some((table) => table.name === value)
    ? tables
    : value === ""
      ? tables
      : [{ name: value, nrows: null }, ...tables];

  return (
    <select
      id={id}
      className={formControlClassName}
      disabled={disabled}
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
    >
      <option value="">Select table</option>
      {options.map((table) => (
        <option key={table.name} value={table.name}>
          {table.nrows === null ? table.name : `${table.name} (${table.nrows})`}
        </option>
      ))}
    </select>
  );
}

export function VizierConfigFields({
  disabled = false,
  tables,
}: {
  disabled?: boolean;
  tables: VizierTableInfo[];
}): ReactElement {
  return (
    <>
      <Form.Item name="vizierEndpoint" label="Endpoint">
        <select className={formControlClassName} disabled={disabled}>
          {VIZIER_ENDPOINTS.map((endpoint) => (
            <option key={endpoint.value} value={endpoint.value}>
              {endpoint.label} — {endpoint.value}
            </option>
          ))}
        </select>
      </Form.Item>
      <Form.Item name="vizierCatalog" label="Catalog">
        <input
          className={formControlClassName}
          disabled={disabled}
          placeholder="J/AJ/167/31"
        />
      </Form.Item>
      <Form.Item name="vizierTable" label="Table">
        {tables.length > 0 ? (
          <VizierTableSelect disabled={disabled} tables={tables} />
        ) : (
          <input
            className={formControlClassName}
            disabled={disabled}
            placeholder="J/AJ/167/31/table1"
          />
        )}
      </Form.Item>
    </>
  );
}
