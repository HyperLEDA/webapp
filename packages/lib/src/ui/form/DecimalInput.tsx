import { ReactElement, useEffect, useRef, useState } from "react";
import { formControlClassName } from "./controls";
import { parseDecimalInput } from "./parseDecimalInput";

export function DecimalInput({
  value = 0,
  onChange,
  disabled = false,
  id,
  className = formControlClassName,
  min,
  max,
  step,
  required,
  placeholder,
  inputMode = "decimal",
  lang = "en",
}: {
  value?: number;
  onChange?: (value: number) => void;
  disabled?: boolean;
  id?: string;
  className?: string;
  min?: number;
  max?: number;
  step?: string | number;
  required?: boolean;
  placeholder?: string;
  inputMode?: "decimal" | "numeric";
  lang?: string;
}): ReactElement {
  const [text, setText] = useState(() => String(value));
  const lastEmittedRef = useRef(value);

  useEffect(() => {
    if (value === lastEmittedRef.current) {
      return;
    }
    lastEmittedRef.current = value;
    setText(String(value));
  }, [value]);

  return (
    <input
      id={id}
      type="text"
      inputMode={inputMode}
      lang={lang}
      min={min}
      max={max}
      step={step}
      required={required}
      placeholder={placeholder}
      value={text}
      disabled={disabled}
      onChange={(event) => {
        const normalized = event.target.value.replace(",", ".");
        if (parseDecimalInput(normalized) === null) {
          return;
        }
        setText(normalized);
        const parsed = parseDecimalInput(normalized);
        if (parsed !== null) {
          lastEmittedRef.current = parsed;
          onChange?.(parsed);
        }
      }}
      className={className}
    />
  );
}
