import classNames from "classnames";
import {
  createContext,
  ReactElement,
  ReactNode,
  SubmitEvent,
  useContext,
  useEffect,
} from "react";
import { useSearchParams } from "react-router-dom";
import {
  clearFormDraft,
  DRAFT_SAVE_DEBOUNCE_MS,
  writeFormDraft,
} from "./draft";
import {
  buildFormQueryParams,
  formQueryParamsEqual,
  type FormPrefillSchema,
} from "./prefill";

const FormBusyContext = createContext(false);
const EMPTY_QUERY_PREFIXES: readonly string[] = [];
const EMPTY_EXTRA_QUERY_PARAMS: Iterable<readonly [string, string]> = [];

export function useFormBusy(): boolean {
  return useContext(FormBusyContext);
}

interface FormProps<T> {
  fields: ReactNode[];
  actions?: ReactNode;
  busy?: boolean;
  error?: string | null;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
  className?: string;
  draftKey: string;
  draftValue: T;
  isEmptyDraft: (value: T) => boolean;
  draftEnabled?: boolean;
  querySchema?: FormPrefillSchema<T>;
  buildExtraQueryParams?: (value: T) => Iterable<readonly [string, string]>;
  queryParamPrefixes?: readonly string[];
}

export function Form<T>({
  fields,
  actions,
  busy = false,
  error = null,
  onSubmit,
  className,
  draftKey,
  draftValue,
  isEmptyDraft,
  draftEnabled = true,
  querySchema,
  buildExtraQueryParams,
  queryParamPrefixes = EMPTY_QUERY_PREFIXES,
}: FormProps<T>): ReactElement {
  const [searchParams, setSearchParams] = useSearchParams();
  const serializedDraft = JSON.stringify(draftValue);

  useEffect(() => {
    if (!draftEnabled) {
      return;
    }
    const timer = window.setTimeout(() => {
      // SAFETY: serializedDraft is JSON.stringify of the caller's draft value.
      const parsed = JSON.parse(serializedDraft) as T;
      if (isEmptyDraft(parsed)) {
        clearFormDraft(draftKey);
        return;
      }
      writeFormDraft(draftKey, parsed);
    }, DRAFT_SAVE_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [draftEnabled, draftKey, isEmptyDraft, serializedDraft]);

  useEffect(() => {
    if (!querySchema) {
      return;
    }
    const timer = window.setTimeout(() => {
      // SAFETY: serializedDraft is JSON.stringify of the caller's draft value.
      const parsed = JSON.parse(serializedDraft) as T;
      const next = buildFormQueryParams(
        searchParams,
        querySchema,
        isEmptyDraft(parsed) ? null : parsed,
        buildExtraQueryParams
          ? buildExtraQueryParams(parsed)
          : EMPTY_EXTRA_QUERY_PARAMS,
        queryParamPrefixes,
      );
      if (!formQueryParamsEqual(searchParams, next)) {
        setSearchParams(next, { replace: true });
      }
    }, DRAFT_SAVE_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [
    buildExtraQueryParams,
    isEmptyDraft,
    queryParamPrefixes,
    querySchema,
    searchParams,
    serializedDraft,
    setSearchParams,
  ]);

  return (
    <FormBusyContext.Provider value={busy}>
      <form
        onSubmit={onSubmit}
        className={classNames("space-y-5 min-w-0 w-full", className)}
      >
        {fields}
        {actions ? (
          <div className="flex items-center gap-2">{actions}</div>
        ) : null}
        {error ? (
          <p className="text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </FormBusyContext.Provider>
  );
}
