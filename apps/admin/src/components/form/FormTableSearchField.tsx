import { Form } from "@leda/lib/ui";
import { ReactElement } from "react";
import { TableSearchInput } from "../TableSearchInput";

export function FormTableSearchField({
  name = "tableName",
  label,
}: {
  name?: string;
  label: string;
}): ReactElement {
  return (
    <Form.Item name={name} label={label}>
      <TableSearchInput value="" onChange={() => undefined} />
    </Form.Item>
  );
}
