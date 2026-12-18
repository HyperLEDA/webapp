import classNames from "classnames";
import {
  Children,
  cloneElement,
  isValidElement,
  type CSSProperties,
  type ElementType,
  type ReactElement,
  type ReactNode,
} from "react";
import { gapClassName, type Responsive, type Space } from "./spacing";

type ColumnCount = 1 | 2 | 3 | 4 | 5 | 6 | 12;

const columnCountClassName = {
  base: {
    1: "grid-cols-1",
    2: "grid-cols-2",
    3: "grid-cols-3",
    4: "grid-cols-4",
    5: "grid-cols-5",
    6: "grid-cols-6",
    12: "grid-cols-12",
  },
  sm: {
    1: "sm:grid-cols-1",
    2: "sm:grid-cols-2",
    3: "sm:grid-cols-3",
    4: "sm:grid-cols-4",
    5: "sm:grid-cols-5",
    6: "sm:grid-cols-6",
    12: "sm:grid-cols-12",
  },
  md: {
    1: "md:grid-cols-1",
    2: "md:grid-cols-2",
    3: "md:grid-cols-3",
    4: "md:grid-cols-4",
    5: "md:grid-cols-5",
    6: "md:grid-cols-6",
    12: "md:grid-cols-12",
  },
  lg: {
    1: "lg:grid-cols-1",
    2: "lg:grid-cols-2",
    3: "lg:grid-cols-3",
    4: "lg:grid-cols-4",
    5: "lg:grid-cols-5",
    6: "lg:grid-cols-6",
    12: "lg:grid-cols-12",
  },
  xl: {
    1: "xl:grid-cols-1",
    2: "xl:grid-cols-2",
    3: "xl:grid-cols-3",
    4: "xl:grid-cols-4",
    5: "xl:grid-cols-5",
    6: "xl:grid-cols-6",
    12: "xl:grid-cols-12",
  },
} as const satisfies Record<
  "base" | "sm" | "md" | "lg" | "xl",
  Record<ColumnCount, string>
>;

const spanClassName = {
  base: {
    1: "col-span-1",
    2: "col-span-2",
    3: "col-span-3",
    4: "col-span-4",
    5: "col-span-5",
    6: "col-span-6",
    12: "col-span-12",
  },
  sm: {
    1: "sm:col-span-1",
    2: "sm:col-span-2",
    3: "sm:col-span-3",
    4: "sm:col-span-4",
    5: "sm:col-span-5",
    6: "sm:col-span-6",
    12: "sm:col-span-12",
  },
  md: {
    1: "md:col-span-1",
    2: "md:col-span-2",
    3: "md:col-span-3",
    4: "md:col-span-4",
    5: "md:col-span-5",
    6: "md:col-span-6",
    12: "md:col-span-12",
  },
  lg: {
    1: "lg:col-span-1",
    2: "lg:col-span-2",
    3: "lg:col-span-3",
    4: "lg:col-span-4",
    5: "lg:col-span-5",
    6: "lg:col-span-6",
    12: "lg:col-span-12",
  },
  xl: {
    1: "xl:col-span-1",
    2: "xl:col-span-2",
    3: "xl:col-span-3",
    4: "xl:col-span-4",
    5: "xl:col-span-5",
    6: "xl:col-span-6",
    12: "xl:col-span-12",
  },
} as const satisfies Record<
  "base" | "sm" | "md" | "lg" | "xl",
  Record<ColumnCount, string>
>;

function columnCountClasses(columns: Responsive<ColumnCount>): string {
  return classNames(
    columns.base !== undefined && columnCountClassName.base[columns.base],
    columns.sm !== undefined && columnCountClassName.sm[columns.sm],
    columns.md !== undefined && columnCountClassName.md[columns.md],
    columns.lg !== undefined && columnCountClassName.lg[columns.lg],
    columns.xl !== undefined && columnCountClassName.xl[columns.xl],
  );
}

function spanClasses(span: Responsive<ColumnCount>): string {
  return classNames(
    span.base !== undefined && spanClassName.base[span.base],
    span.sm !== undefined && spanClassName.sm[span.sm],
    span.md !== undefined && spanClassName.md[span.md],
    span.lg !== undefined && spanClassName.lg[span.lg],
    span.xl !== undefined && spanClassName.xl[span.xl],
  );
}

function GridRoot({
  as: Component = "div",
  columns,
  templateColumns,
  gap = "md",
  className,
  children,
}: {
  as?: ElementType;
  columns?: Responsive<ColumnCount>;
  templateColumns?: string;
  gap?: Space;
  className?: string;
  children: ReactNode;
}): ReactElement {
  const style: CSSProperties | undefined = templateColumns
    ? { gridTemplateColumns: templateColumns }
    : undefined;

  return (
    <Component
      className={classNames(
        "grid",
        gapClassName[gap],
        columns && columnCountClasses(columns),
        className,
      )}
      style={style}
    >
      {children}
    </Component>
  );
}

function GridItem({
  span,
  className,
  children,
}: {
  span?: Responsive<ColumnCount>;
  className?: string;
  children: ReactNode;
}): ReactElement | null {
  const child = Children.toArray(children).find((node) =>
    isValidElement<{ className?: string }>(node),
  );

  if (!isValidElement<{ className?: string }>(child)) {
    return null;
  }

  return cloneElement(child, {
    className: classNames(
      "min-w-0",
      span && spanClasses(span),
      className,
      child.props.className,
    ),
  });
}

export const Grid = Object.assign(GridRoot, { Item: GridItem });
