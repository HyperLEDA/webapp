import type { ReactElement, ReactNode } from "react";
import { Grid } from "./Grid";

export function Stack({ children }: { children: ReactNode }): ReactElement {
  return <Grid columns={{ base: 1 }}>{children}</Grid>;
}
