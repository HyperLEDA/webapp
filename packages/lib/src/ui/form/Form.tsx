import classNames from "classnames";
import {
  FormEvent,
  ReactElement,
  ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { useSearchParams } from "react-router-dom";
import {
  clearFormDraft,
  DRAFT_SAVE_DEBOUNCE_MS,
  readFormDraft,
  writeFormDraft,
} from "./draft";
import { FormBusyContext } from "./FormBusyContext";
import { FormItem } from "./FormItem";
import {
  createFormInstance,
  FormInstance,
  FormInstanceContext,
  useForm as useFormBase,
  useFormInstance,
  useFormValues,
  useWatch,
} from "./formInstance";
import {
  buildFormQueryParams,
  formQueryParamsEqual,
  resolveFormInitialDraft,
  type FormPrefillSchema,
} from "./prefill";

const EMPTY_QUERY_PREFIXES: readonly string[] = [];
const EMPTY_EXTRA_QUERY_PARAMS: Iterable<readonly [string, string]> = [];

export type FormPersistConfig<T extends object> = {
  key: string;
  schema: FormPrefillSchema<T>;
  normalize: (draft: Partial<T> | null) => T | null;
  isEmpty: (value: T) => boolean;
  enabled?: boolean;
  load?: boolean;
  extraQueryParams?: (value: T) => Iterable<readonly [string, string]>;
  queryParamPrefixes?: readonly string[];
};

interface FormProps<T extends object> {
  form?: FormInstance<T>;
  initialValues: T;
  children: ReactNode;
  busy?: boolean;
  error?: string | null;
  className?: string;
  persist?: FormPersistConfig<T>;
  onValuesChange?: (changed: Partial<T>, all: T) => void;
  onFinish: (values: T) => void;
}

function FormActions({ children }: { children: ReactNode }): ReactElement {
  return <div className="flex items-center gap-2">{children}</div>;
}

function resolveStartValues<T extends object>(
  initialValues: T,
  persist: FormPersistConfig<T> | undefined,
): T {
  if (!persist || persist.load === false) {
    return initialValues;
  }
  return (
    resolveFormInitialDraft(
      persist.key,
      persist.schema,
      persist.normalize,
      readFormDraft,
    ) ?? initialValues
  );
}

function useForm<T extends object>(
  initialValues: T,
  persist?: Pick<FormPersistConfig<T>, "key" | "schema" | "normalize">,
): [FormInstance<T>] {
  const start = persist
    ? (resolveFormInitialDraft(
        persist.key,
        persist.schema,
        persist.normalize,
        readFormDraft,
      ) ?? initialValues)
    : initialValues;
  return useFormBase(start);
}

function FormRoot<T extends object>({
  form: formProp,
  initialValues,
  children,
  busy = false,
  error = null,
  className,
  persist,
  onValuesChange,
  onFinish,
}: FormProps<T>): ReactElement {
  const internalFormRef = useRef<FormInstance<T> | null>(null);
  if (internalFormRef.current === null && !formProp) {
    internalFormRef.current = createFormInstance(
      resolveStartValues(initialValues, persist),
    );
  }
  const resolvedForm = formProp ?? internalFormRef.current;
  if (resolvedForm === null) {
    throw new Error("Form requires a form instance");
  }
  const form = resolvedForm;

  const initializedRef = useRef(false);
  const onValuesChangeRef = useRef(onValuesChange);
  onValuesChangeRef.current = onValuesChange;
  const previousValuesRef = useRef<T>(form.getFieldsValue());
  const skipChangeRef = useRef(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const values = useWatch(form);
  const serializedValues = useMemo(() => JSON.stringify(values), [values]);

  useLayoutEffect(() => {
    if (initializedRef.current || !formProp) {
      return;
    }
    initializedRef.current = true;
    // The page already applied URL/draft values to this instance before mount.
    if (persist?.load === false) {
      previousValuesRef.current = formProp.getFieldsValue();
      skipChangeRef.current = true;
      return;
    }
    const start = resolveStartValues(initialValues, persist);
    formProp.replaceValues(start);
    previousValuesRef.current = start;
    skipChangeRef.current = true;
  }, [formProp, initialValues, persist]);

  useEffect(() => {
    if (skipChangeRef.current) {
      skipChangeRef.current = false;
      previousValuesRef.current = values;
      return;
    }
    const previous = previousValuesRef.current;
    const changed: Partial<T> = {};
    let hasChange = false;
    // SAFETY: Object.keys of a typed values object are keyof T field names.
    for (const key of Object.keys(values) as (keyof T & string)[]) {
      if (!Object.is(values[key], previous[key])) {
        changed[key] = values[key];
        hasChange = true;
      }
    }
    previousValuesRef.current = values;
    if (hasChange) {
      onValuesChangeRef.current?.(changed, values);
    }
  }, [values]);

  useEffect(() => {
    if (!persist || persist.enabled === false) {
      return;
    }
    const timer = window.setTimeout(() => {
      // SAFETY: serializedValues is JSON.stringify of the form values object.
      const parsed = JSON.parse(serializedValues) as T;
      if (persist.isEmpty(parsed)) {
        clearFormDraft(persist.key);
        return;
      }
      writeFormDraft(persist.key, parsed);
    }, DRAFT_SAVE_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [persist, serializedValues]);

  useEffect(() => {
    if (!persist || persist.enabled === false) {
      return;
    }
    const timer = window.setTimeout(() => {
      // SAFETY: serializedValues is JSON.stringify of the form values object.
      const parsed = JSON.parse(serializedValues) as T;
      const next = buildFormQueryParams(
        searchParams,
        persist.schema,
        persist.isEmpty(parsed) ? null : parsed,
        persist.extraQueryParams
          ? persist.extraQueryParams(parsed)
          : EMPTY_EXTRA_QUERY_PARAMS,
        persist.queryParamPrefixes ?? EMPTY_QUERY_PREFIXES,
      );
      if (!formQueryParamsEqual(searchParams, next)) {
        setSearchParams(next, { replace: true });
      }
    }, DRAFT_SAVE_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [persist, searchParams, serializedValues, setSearchParams]);

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    onFinish(form.getFieldsValue());
  }

  return (
    <FormInstanceContext.Provider value={form.store}>
      <FormBusyContext.Provider value={busy}>
        <form
          onSubmit={handleSubmit}
          className={classNames("space-y-5 min-w-0 w-full", className)}
        >
          {children}
          {error ? (
            <p className="text-danger" role="alert">
              {error}
            </p>
          ) : null}
        </form>
      </FormBusyContext.Provider>
    </FormInstanceContext.Provider>
  );
}

type FormComponent = typeof FormRoot & {
  Item: typeof FormItem;
  Actions: typeof FormActions;
  useForm: typeof useForm;
  useFormInstance: typeof useFormInstance;
  useWatch: typeof useWatch;
  useFormValues: typeof useFormValues;
};

function createFormComponent(): FormComponent {
  // SAFETY: FormRoot is the runtime component; static Item/Actions/hooks are attached below.
  const component = FormRoot as FormComponent;
  component.Item = FormItem;
  component.Actions = FormActions;
  component.useForm = useForm;
  component.useFormInstance = useFormInstance;
  component.useWatch = useWatch;
  component.useFormValues = useFormValues;
  return component;
}

export const Form = createFormComponent();
