import classNames from "classnames";
import {
  ChangeEvent,
  FocusEventHandler,
  KeyboardEventHandler,
  ReactElement,
  ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { formControlClassName, formInlineControlClassName } from "./controls";
import { parseDecimalInput } from "./parseDecimalInput";

type InputAppearance = "form" | "inline";

export type InputSuggestion = {
  value?: string;
  label: string;
  description?: string | null;
};

type SharedInputProps = {
  id?: string;
  name?: string;
  disabled?: boolean;
  className?: string;
  appearance?: InputAppearance;
  required?: boolean;
};

type TextInputProps = SharedInputProps & {
  kind?: "text";
  value?: string;
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  inputMode?: "decimal" | "numeric" | "text";
  autoFocus?: boolean;
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
  onFocus?: FocusEventHandler<HTMLInputElement>;
  onBlur?: FocusEventHandler<HTMLInputElement>;
  getSuggestions?: (
    value: string,
  ) => InputSuggestion[] | Promise<InputSuggestion[]>;
  onSuggestionSelect?: (suggestion: InputSuggestion) => void;
};

type DecimalKindInputProps = SharedInputProps & {
  kind: "decimal";
  value?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: string | number;
  placeholder?: string;
  inputMode?: "decimal" | "numeric";
  lang?: string;
};

type TextareaInputProps = SharedInputProps & {
  kind: "textarea";
  value?: string;
  onChange?: (event: ChangeEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  rows?: number;
};

type SelectInputProps = SharedInputProps & {
  kind: "select";
  value?: string;
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
  children: ReactNode;
};

type CheckboxInputProps = SharedInputProps & {
  kind: "checkbox";
  checked?: boolean;
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
};

type RadioInputProps = SharedInputProps & {
  kind: "radio";
  checked?: boolean;
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
};

export type InputProps =
  | TextInputProps
  | DecimalKindInputProps
  | TextareaInputProps
  | SelectInputProps
  | CheckboxInputProps
  | RadioInputProps;

type DropdownPosition = {
  top: number;
  left: number;
  width: number;
};

function fieldClassName(
  appearance: InputAppearance | undefined,
  className: string | undefined,
): string {
  return classNames(
    appearance === "inline" ? formInlineControlClassName : formControlClassName,
    className,
  );
}

function textChangeEvent(value: string): ChangeEvent<HTMLInputElement> {
  // SAFETY: Form.Item and text Input handlers only read nativeEvent and target.value.
  return {
    nativeEvent: new Event("change"),
    target: { value },
    currentTarget: { value },
  } as ChangeEvent<HTMLInputElement>;
}

function isAsyncSuggestionGetter(
  getter: TextInputProps["getSuggestions"],
): boolean {
  return getter !== undefined && getter.constructor.name === "AsyncFunction";
}

function DecimalInputControl({
  value = 0,
  onChange,
  disabled = false,
  id,
  name,
  className,
  appearance,
  min,
  max,
  step,
  required,
  placeholder,
  inputMode = "decimal",
  lang = "en",
}: DecimalKindInputProps): ReactElement {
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
      name={name}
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
      className={fieldClassName(appearance, className)}
    />
  );
}

function TextInputControl({
  id,
  name,
  value,
  onChange,
  disabled = false,
  className,
  appearance,
  required,
  placeholder,
  inputMode,
  autoFocus,
  onKeyDown,
  onFocus,
  onBlur,
  getSuggestions,
  onSuggestionSelect,
}: TextInputProps): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const getSuggestionsRef = useRef(getSuggestions);
  getSuggestionsRef.current = getSuggestions;
  const requestIdRef = useRef(0);
  const [focused, setFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<InputSuggestion[]>([]);
  const [dropdownPosition, setDropdownPosition] =
    useState<DropdownPosition | null>(null);
  const hasSuggestions = getSuggestions !== undefined;
  const asyncGetter = isAsyncSuggestionGetter(getSuggestions);
  const inputFocused =
    focused ||
    (inputRef.current !== null && document.activeElement === inputRef.current);
  let syncSuggestions: InputSuggestion[] = [];
  let syncError: string | null = null;
  if (getSuggestions && inputFocused && !asyncGetter) {
    try {
      const result = getSuggestions(value ?? "");
      if (!(result instanceof Promise)) {
        syncSuggestions = result;
      }
    } catch (caught) {
      syncError =
        caught instanceof Error ? caught.message : "Failed to load suggestions";
    }
  }
  const visibleSuggestions = asyncGetter ? suggestions : syncSuggestions;
  const visibleError = asyncGetter ? error : syncError;
  const visibleLoading = asyncGetter && loading;
  const showDropdown =
    hasSuggestions &&
    inputFocused &&
    (visibleLoading || visibleError !== null || visibleSuggestions.length > 0);

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) {
      return;
    }

    function syncFocus(): void {
      setFocused(document.activeElement === input);
    }

    syncFocus();
    input.addEventListener("focus", syncFocus);
    input.addEventListener("blur", syncFocus);
    return () => {
      input.removeEventListener("focus", syncFocus);
      input.removeEventListener("blur", syncFocus);
    };
  }, []);

  useEffect(() => {
    const active =
      focused ||
      (inputRef.current !== null &&
        document.activeElement === inputRef.current);
    if (!hasSuggestions || !active || !asyncGetter) {
      setLoading(false);
      setError(null);
      setSuggestions([]);
      return;
    }

    const getter = getSuggestionsRef.current;
    if (!getter) {
      return;
    }

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setError(null);

    try {
      const result = getter(value ?? "");
      if (result instanceof Promise) {
        setLoading(true);
        setSuggestions([]);
        void result
          .then((next) => {
            if (requestId !== requestIdRef.current) {
              return;
            }
            setSuggestions(next);
            setLoading(false);
          })
          .catch((caught) => {
            if (requestId !== requestIdRef.current) {
              return;
            }
            setSuggestions([]);
            setLoading(false);
            setError(
              caught instanceof Error
                ? caught.message
                : "Failed to load suggestions",
            );
          });
        return;
      }
      setSuggestions(result);
      setLoading(false);
    } catch (caught) {
      setSuggestions([]);
      setLoading(false);
      setError(
        caught instanceof Error ? caught.message : "Failed to load suggestions",
      );
    }
  }, [asyncGetter, focused, hasSuggestions, inputFocused, value]);

  useLayoutEffect(() => {
    if (!showDropdown) {
      setDropdownPosition((current) => (current === null ? current : null));
      return;
    }

    function updatePosition(): void {
      const input = inputRef.current;
      if (!input) {
        return;
      }
      const rect = input.getBoundingClientRect();
      const next = {
        top: rect.bottom + 4,
        left: rect.left,
        width: rect.width,
      };
      setDropdownPosition((current) => {
        if (
          current &&
          current.top === next.top &&
          current.left === next.left &&
          current.width === next.width
        ) {
          return current;
        }
        return next;
      });
    }

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [showDropdown, value]);

  function applySuggestion(suggestion: InputSuggestion): void {
    if (suggestion.value !== undefined) {
      onChange?.(textChangeEvent(suggestion.value));
    }
    onSuggestionSelect?.(suggestion);
    setSuggestions([]);
  }

  const input = (
    <input
      ref={inputRef}
      id={id}
      name={name}
      type="text"
      value={value}
      disabled={disabled}
      required={required}
      placeholder={placeholder}
      inputMode={inputMode}
      autoFocus={autoFocus}
      onChange={onChange}
      onKeyDown={onKeyDown}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
      className={fieldClassName(appearance, className)}
    />
  );

  if (!hasSuggestions) {
    return input;
  }

  return (
    <div className="relative w-full min-w-0">
      {input}
      {showDropdown && dropdownPosition ? (
        <ul
          className="fixed z-50 max-h-60 overflow-auto rounded border border-border bg-surface shadow-sm divide-y divide-border"
          style={{
            top: dropdownPosition.top,
            left: dropdownPosition.left,
            width: dropdownPosition.width,
          }}
          role="listbox"
        >
          {visibleLoading ? (
            <li className="px-3 py-2 text-sm text-muted" role="option">
              Loading…
            </li>
          ) : null}
          {visibleError ? (
            <li className="px-3 py-2 text-sm text-danger" role="option">
              {visibleError}
            </li>
          ) : null}
          {visibleSuggestions.map((suggestion, index) => (
            <li
              key={`${suggestion.value ?? suggestion.label}-${index}`}
              role="option"
            >
              {suggestion.value === undefined ? (
                <div className="px-3 py-2 text-left text-sm text-muted">
                  {suggestion.label}
                  {suggestion.description ? (
                    <div className="text-xs text-muted">
                      {suggestion.description}
                    </div>
                  ) : null}
                </div>
              ) : (
                <button
                  type="button"
                  className="w-full px-3 py-2 text-left text-sm hover:bg-surface-2"
                  onMouseDown={(event) => {
                    event.preventDefault();
                  }}
                  onClick={() => {
                    applySuggestion(suggestion);
                  }}
                >
                  <div>{suggestion.label}</div>
                  {suggestion.description ? (
                    <div className="text-xs text-muted">
                      {suggestion.description}
                    </div>
                  ) : null}
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {visibleError && !showDropdown ? (
        <p className="mt-1 text-xs text-danger">{visibleError}</p>
      ) : null}
    </div>
  );
}

export function Input(props: InputProps): ReactElement {
  if (props.kind === "decimal") {
    return <DecimalInputControl {...props} />;
  }

  if (props.kind === "textarea") {
    return (
      <textarea
        id={props.id}
        name={props.name}
        value={props.value}
        disabled={props.disabled}
        required={props.required}
        placeholder={props.placeholder}
        rows={props.rows}
        onChange={props.onChange}
        className={fieldClassName(props.appearance, props.className)}
      />
    );
  }

  if (props.kind === "select") {
    return (
      <select
        id={props.id}
        name={props.name}
        value={props.value}
        disabled={props.disabled}
        required={props.required}
        onChange={props.onChange}
        className={fieldClassName(props.appearance, props.className)}
      >
        {props.children}
      </select>
    );
  }

  if (props.kind === "checkbox") {
    return (
      <input
        id={props.id}
        name={props.name}
        type="checkbox"
        checked={props.checked}
        disabled={props.disabled}
        required={props.required}
        onChange={props.onChange}
        className={classNames("rounded border-border", props.className)}
      />
    );
  }

  if (props.kind === "radio") {
    return (
      <input
        id={props.id}
        name={props.name}
        type="radio"
        checked={props.checked}
        disabled={props.disabled}
        required={props.required}
        onChange={props.onChange}
        className={props.className}
      />
    );
  }

  return <TextInputControl {...props} />;
}
