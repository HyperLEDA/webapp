import { ReactElement } from "react";
import { TableSearchInput } from "../TableSearchInput";
import { FormItem } from "./FormItem";

export function FormTableSearchField({
  name = "tableName",
  label,
}: {
  name?: string;
  label: string;
}): ReactElement {
  return (
    <FormItem name={name} label={label}>
      <TableSearchInput value="" onChange={() => undefined} />
    </FormItem>
  );
}
