import { createContext, useContext } from "react";

export const FormBusyContext = createContext(false);

export function useFormBusy(): boolean {
  return useContext(FormBusyContext);
}
