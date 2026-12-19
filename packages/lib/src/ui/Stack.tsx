import { Children, type ReactElement, type ReactNode } from "react";
import { Grid } from "./Grid";
import type { Responsive } from "./spacing";

type Direction = "row" | "column";
type ColumnCount = 1 | 2 | 3 | 4 | 5 | 6 | 12;

function asColumnCount(count: number): ColumnCount {
  if (count <= 1) {
    return 1;
  }
  if (count === 2) {
    return 2;
  }
  if (count === 3) {
    return 3;
  }
  if (count === 4) {
    return 4;
  }
  if (count === 5) {
    return 5;
  }
  if (count === 6) {
    return 6;
  }
  return 12;
}

function columnsForDirection(
  direction: Direction,
  childCount: number,
): ColumnCount {
  return direction === "row" ? asColumnCount(childCount) : 1;
}

function stackColumns(
  direction: Direction | Responsive<Direction>,
  childCount: number,
): Responsive<ColumnCount> {
  if (direction === "row" || direction === "column") {
    return { base: columnsForDirection(direction, childCount) };
  }

  return {
    base: columnsForDirection(direction.base ?? "column", childCount),
    sm:
      direction.sm === undefined
        ? undefined
        : columnsForDirection(direction.sm, childCount),
    md:
      direction.md === undefined
        ? undefined
        : columnsForDirection(direction.md, childCount),
    lg:
      direction.lg === undefined
        ? undefined
        : columnsForDirection(direction.lg, childCount),
    xl:
      direction.xl === undefined
        ? undefined
        : columnsForDirection(direction.xl, childCount),
  };
}

export function Stack({
  direction = "column",
  children,
}: {
  direction?: Direction | Responsive<Direction>;
  children: ReactNode;
}): ReactElement {
  return (
    <Grid columns={stackColumns(direction, Children.toArray(children).length)}>
      {children}
    </Grid>
  );
}
