import { ReactElement } from "react";
import { Form, Input } from "@leda/lib/ui";

export function FitsConfigFields({
  disabled = false,
}: {
  disabled?: boolean;
}): ReactElement {
  return (
    <Form.Item name="hduIndex" label="HDU index">
      <Input kind="decimal" inputMode="numeric" min={0} disabled={disabled} />
    </Form.Item>
  );
}
