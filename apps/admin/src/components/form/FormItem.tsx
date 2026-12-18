import { Hint } from "@leda/lib/ui";
import {
  ChangeEvent,
  Children,
  cloneElement,
  isValidElement,
  ReactElement,
  ReactNode,
  useId,
} from "react";
import { useFormBusy } from "./FormBusyContext";
import {
  FormFieldValue,
  FormValuesBag,
  useFormInstance,
  useWatch,
} from "./formInstance";

type FieldChangeEvent = ChangeEvent<
  HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
>;

type FieldChangeValue = FormFieldValue | FieldChangeEvent;

function isFieldChangeEvent(
  eventOrValue: FieldChangeValue,
): eventOrValue is FieldChangeEvent {
  return eventOrValue instanceof Object && "nativeEvent" in eventOrValue;
}

function readChildValue(
  eventOrValue: FieldChangeValue,
  valuePropName: string,
): FormFieldValue {
  if (!isFieldChangeEvent(eventOrValue)) {
    return eventOrValue;
  }
  const target = eventOrValue.target;
  if (valuePropName === "checked" && "checked" in target) {
    return target.checked;
  }
  return target.value;
}

export function FormItem({
  name,
  label,
  hint,
  error = null,
  optional = false,
  valuePropName = "value",
  children,
}: {
  name?: string;
  label?: string;
  hint?: string;
  error?: string | null;
  optional?: boolean;
  valuePropName?: string;
  children: ReactNode;
}): ReactElement {
  const generatedId = useId();
  const form = useFormInstance<FormValuesBag>();
  const busy = useFormBusy();
  const values = useWatch(form);
  const inputId = generatedId;

  let control = children;
  if (name !== undefined) {
    const child = Children.only(children);
    if (!isValidElement(child)) {
      throw new Error(
        "Form.Item with name requires a single React element child",
      );
    }
    const fieldValue = values[name];
    // SAFETY: Form.Item children are controls that accept id/disabled/onChange plus valuePropName.
    const childProps = child.props as {
      id?: string;
      disabled?: boolean;
      onChange?: (eventOrValue: FieldChangeValue) => void;
    };
    const controlProps = {
      id: childProps.id ?? inputId,
      [valuePropName]: fieldValue,
      disabled: busy || childProps.disabled === true,
      onChange: (eventOrValue: FieldChangeValue) => {
        form.setFieldValue(name, readChildValue(eventOrValue, valuePropName));
        childProps.onChange?.(eventOrValue);
      },
    };
    // SAFETY: cloneElement props are a dynamic bag matching the control's value/onChange contract.
    control = cloneElement(child, controlProps as never);
  }

  if (valuePropName === "checked") {
    return (
      <div>
        <div className="flex items-center gap-2">
          {control}
          {label ? (
            <label
              htmlFor={name !== undefined ? inputId : undefined}
              className="inline-flex items-center gap-1 text-subtle"
            >
              {label}
              {hint ? <Hint hintContent={hint} /> : null}
              {optional ? (
                <span className="text-muted"> (optional)</span>
              ) : null}
            </label>
          ) : null}
        </div>
        {error ? (
          <p className="text-xs text-danger mt-1" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      {label ? (
        <div className="mb-1">
          <label
            htmlFor={name !== undefined ? inputId : undefined}
            className="inline-flex items-center gap-1 text-subtle"
          >
            {label}
            {hint ? <Hint hintContent={hint} /> : null}
            {optional ? <span className="text-muted"> (optional)</span> : null}
          </label>
        </div>
      ) : null}
      {control}
      {error ? (
        <p className="text-xs text-danger mt-1" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
