import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useSyncExternalStore,
} from "react";

type Listener = () => void;

export type FormFieldValue =
  string | number | boolean | string[] | Record<string, string>;

export type FormValuesBag = {
  [field: string]: FormFieldValue;
};

export interface FormStore {
  getFieldsValue: () => FormValuesBag;
  getFieldValue: (name: string) => FormFieldValue;
  setFieldsValue: (partial: FormValuesBag) => void;
  setFieldValue: (name: string, value: FormFieldValue) => void;
  replaceValues: (values: FormValuesBag) => void;
  subscribe: (listener: Listener) => () => void;
  getSnapshot: () => FormValuesBag;
}

export interface FormInstance<T extends object> {
  getFieldsValue: () => T;
  getFieldValue: <K extends keyof T & string>(name: K) => T[K];
  setFieldsValue: (partial: Partial<T>) => void;
  setFieldValue: <K extends keyof T & string>(name: K, value: T[K]) => void;
  resetFields: (values?: T) => void;
  replaceValues: (values: T) => void;
  subscribe: (listener: Listener) => () => void;
  getSnapshot: () => T;
  store: FormStore;
}

function createFormStore(initialValues: FormValuesBag): FormStore {
  let values = initialValues;
  const listeners = new Set<Listener>();

  function emit(): void {
    for (const listener of listeners) {
      listener();
    }
  }

  return {
    getFieldsValue: () => values,
    getFieldValue: (name) => values[name],
    setFieldsValue: (partial) => {
      values = { ...values, ...partial };
      emit();
    },
    setFieldValue: (name, value) => {
      values = { ...values, [name]: value };
      emit();
    },
    replaceValues: (next) => {
      values = next;
      emit();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => values,
  };
}

export function createFormInstance<T extends object>(
  initialValues: T,
): FormInstance<T> {
  // SAFETY: page form drafts are plain field bags compatible with FormValuesBag.
  const store = createFormStore(initialValues as FormValuesBag);
  return {
    store,
    getFieldsValue: () =>
      // SAFETY: this instance was created for T and only accepts T-shaped updates.
      store.getFieldsValue() as T,
    getFieldValue: (name) =>
      // SAFETY: name is keyof T; store values stay within T for this instance.
      store.getFieldValue(name) as T[typeof name],
    setFieldsValue: (partial) => {
      // SAFETY: Partial<T> field bags are FormValuesBag-compatible for these forms.
      store.setFieldsValue(partial as FormValuesBag);
    },
    setFieldValue: (name, value) => {
      // SAFETY: T field values are form-compatible primitives/records.
      store.setFieldValue(name, value as FormFieldValue);
    },
    resetFields: (next) => {
      if (next !== undefined) {
        // SAFETY: T values objects are FormValuesBag-compatible for these forms.
        store.replaceValues(next as FormValuesBag);
      }
    },
    replaceValues: (next) => {
      // SAFETY: T values objects are FormValuesBag-compatible for these forms.
      store.replaceValues(next as FormValuesBag);
    },
    subscribe: (listener) => store.subscribe(listener),
    getSnapshot: () =>
      // SAFETY: this instance was created for T and only accepts T-shaped updates.
      store.getSnapshot() as T,
  };
}

export function useForm<T extends object>(initialValues: T): [FormInstance<T>] {
  const formRef = useRef<FormInstance<T> | null>(null);
  if (formRef.current === null) {
    formRef.current = createFormInstance(initialValues);
  }
  return [formRef.current];
}

export const FormInstanceContext = createContext<FormStore | null>(null);

export function useFormInstance<T extends object>(): FormInstance<T> {
  const store = useContext(FormInstanceContext);
  if (store === null) {
    throw new Error("useFormInstance must be used within Form");
  }
  return {
    store,
    getFieldsValue: () =>
      // SAFETY: Form provider supplies the page's FormInstance store typed as T.
      store.getFieldsValue() as T,
    getFieldValue: (name) =>
      // SAFETY: name is keyof T for the surrounding form values type.
      store.getFieldValue(name) as T[typeof name],
    setFieldsValue: (partial) => {
      // SAFETY: Partial<T> field bags are FormValuesBag-compatible for these forms.
      store.setFieldsValue(partial as FormValuesBag);
    },
    setFieldValue: (name, value) => {
      // SAFETY: T field values are form-compatible primitives/records.
      store.setFieldValue(name, value as FormFieldValue);
    },
    resetFields: (next) => {
      if (next !== undefined) {
        // SAFETY: T values objects are FormValuesBag-compatible for these forms.
        store.replaceValues(next as FormValuesBag);
      }
    },
    replaceValues: (next) => {
      // SAFETY: T values objects are FormValuesBag-compatible for these forms.
      store.replaceValues(next as FormValuesBag);
    },
    subscribe: (listener) => store.subscribe(listener),
    getSnapshot: () =>
      // SAFETY: Form provider supplies the page's FormInstance store typed as T.
      store.getSnapshot() as T,
  };
}

export function useWatch<T extends object>(form: FormInstance<T>): T;
export function useWatch<T extends object, K extends keyof T & string>(
  form: FormInstance<T>,
  name: K,
): T[K];
export function useWatch<T extends object, K extends keyof T & string>(
  form: FormInstance<T>,
  name?: K,
): T | T[K] {
  const subscribe = useCallback(
    (onStoreChange: Listener) => form.subscribe(onStoreChange),
    [form],
  );
  const getSnapshot = useCallback(() => form.getSnapshot(), [form]);
  const values = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  if (name === undefined) {
    return values;
  }
  return values[name];
}

export function useFormValues<T extends object>(form: FormInstance<T>): T {
  return useWatch(form);
}
