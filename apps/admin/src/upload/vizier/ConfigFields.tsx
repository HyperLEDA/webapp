import { ChangeEvent, ReactElement } from "react";
import { Form, Input, type InputSuggestion } from "@leda/lib/ui";

import { listVizierTables, VIZIER_ENDPOINTS } from "./parser";

function VizierTableInput({
  id,
  value = "",
  disabled = false,
  catalog,
  endpoint,
  onChange,
}: {
  id?: string;
  value?: string;
  disabled?: boolean;
  catalog: string;
  endpoint: string;
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
}): ReactElement {
  async function getSuggestions(query: string): Promise<InputSuggestion[]> {
    if (catalog.trim() === "") {
      return [{ label: "Enter a catalog first" }];
    }

    const tables = await listVizierTables(catalog, endpoint);
    const needle = query.trim().toLowerCase();
    const matches = tables.filter(
      (table) => needle === "" || table.name.toLowerCase().includes(needle),
    );
    if (matches.length === 0) {
      return [{ label: "No matching tables" }];
    }
    return matches.map((table) => ({
      value: table.name,
      label: table.name,
      description: table.nrows === null ? null : `${table.nrows} rows`,
    }));
  }

  return (
    <Input
      key={`${endpoint}:${catalog.trim()}`}
      id={id}
      value={value}
      disabled={disabled}
      placeholder="J/AJ/167/31/table1"
      onChange={onChange}
      getSuggestions={getSuggestions}
    />
  );
}

export function VizierConfigFields({
  disabled = false,
}: {
  disabled?: boolean;
}): ReactElement {
  const form = Form.useFormInstance<{
    vizierCatalog: string;
    vizierEndpoint: string;
  }>();
  const values = Form.useWatch(form);

  return (
    <>
      <Form.Item name="vizierEndpoint" label="Endpoint">
        <Input kind="select" disabled={disabled}>
          {VIZIER_ENDPOINTS.map((endpoint) => (
            <option key={endpoint.value} value={endpoint.value}>
              {endpoint.label} — {endpoint.value}
            </option>
          ))}
        </Input>
      </Form.Item>
      <Form.Item name="vizierCatalog" label="Catalog">
        <Input disabled={disabled} placeholder="J/AJ/167/31" />
      </Form.Item>
      <Form.Item name="vizierTable" label="Table">
        <VizierTableInput
          catalog={values.vizierCatalog}
          endpoint={values.vizierEndpoint}
          disabled={disabled}
        />
      </Form.Item>
    </>
  );
}
