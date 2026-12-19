import { ReactElement } from "react";
import { DecimalInput, Form, formControlClassName } from "@leda/lib/ui";

function unescapeSeparator(value: string): string {
  return value.replace(/\\t/g, "\t").replace(/\\n/g, "\n");
}

function SeparatorInput({
  id,
  value = "",
  disabled = false,
  onChange,
}: {
  id?: string;
  value?: string;
  disabled?: boolean;
  onChange?: (value: string) => void;
}): ReactElement {
  return (
    <input
      id={id}
      className={formControlClassName}
      value={value === "\t" ? "\\t" : value}
      disabled={disabled}
      onChange={(event) => {
        onChange?.(unescapeSeparator(event.target.value));
      }}
    />
  );
}

export function CsvConfigFields({
  disabled = false,
}: {
  disabled?: boolean;
}): ReactElement {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Form.Item name="separator" label="Separator">
        <SeparatorInput disabled={disabled} />
      </Form.Item>
      <Form.Item name="skipLines" label="Skip lines">
        <DecimalInput inputMode="numeric" min={0} disabled={disabled} />
      </Form.Item>
    </div>
  );
}
