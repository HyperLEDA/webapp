import {
  ReactElement,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { InputSuggestion } from "@leda/lib/ui";
import {
  FilterAutoWidth,
  FilterShell,
  filterControlClassName,
} from "./FilterShell";

interface TextFieldProps {
  title?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onEnter?: () => void;
  defaultValue?: string;
  getSuggestions?: (
    value: string,
  ) => InputSuggestion[] | Promise<InputSuggestion[]>;
  onSuggestionSelect?: (suggestion: InputSuggestion) => void;
}

type DropdownPosition = {
  top: number;
  left: number;
  minWidth: number;
};

function isAsyncSuggestionGetter(
  getter: TextFieldProps["getSuggestions"],
): boolean {
  return getter !== undefined && getter.constructor.name === "AsyncFunction";
}

export function TextFilter({
  title,
  value,
  onChange,
  placeholder,
  onEnter,
  defaultValue,
  getSuggestions,
  onSuggestionSelect,
}: TextFieldProps): ReactElement {
  const showClear = defaultValue !== undefined && value !== defaultValue;
  const inputRef = useRef<HTMLInputElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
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
      const result = getSuggestions(value);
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
      const result = getter(value);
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
      const shell = shellRef.current;
      if (!shell) {
        return;
      }
      const rect = shell.getBoundingClientRect();
      const next = {
        top: rect.bottom + 4,
        left: rect.left,
        minWidth: Math.max(rect.width, 256),
      };
      setDropdownPosition((current) => {
        if (
          current &&
          current.top === next.top &&
          current.left === next.left &&
          current.minWidth === next.minWidth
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
      onChange(suggestion.value);
    }
    onSuggestionSelect?.(suggestion);
    setSuggestions([]);
  }

  return (
    <FilterShell
      title={title}
      containerRef={shellRef}
      onClear={showClear ? () => onChange(defaultValue) : undefined}
    >
      <FilterAutoWidth text={value || placeholder || ""}>
        <input
          ref={inputRef}
          size={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && onEnter) {
              onEnter();
            }
          }}
          onFocus={() => {
            setFocused(true);
          }}
          onBlur={() => {
            setFocused(false);
          }}
          placeholder={placeholder}
          className={`h-[1em] w-full min-w-0 appearance-none border-0 bg-transparent px-2 placeholder:text-muted focus:outline-none truncate ${filterControlClassName}`}
        />
      </FilterAutoWidth>
      {showDropdown && dropdownPosition ? (
        <ul
          className="fixed z-50 max-h-60 max-w-xs overflow-auto rounded border border-border bg-surface shadow-sm divide-y divide-border"
          style={{
            top: dropdownPosition.top,
            left: dropdownPosition.left,
            minWidth: dropdownPosition.minWidth,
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
    </FilterShell>
  );
}
