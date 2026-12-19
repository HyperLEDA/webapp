import { ReactElement } from "react";
import { DecimalInput, Form } from "@leda/lib/ui";

export function FitsConfigFields({
  disabled = false,
}: {
  disabled?: boolean;
}): ReactElement {
  return (
    <Form.Item name="hduIndex" label="HDU index">
      <DecimalInput inputMode="numeric" min={0} disabled={disabled} />
    </Form.Item>
  );
}
