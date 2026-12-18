import classNames from "classnames";
import type { ElementType, ReactElement, ReactNode } from "react";
import { gapClassName, type Responsive, type Space } from "./spacing";

type Direction = "row" | "column";
type Align = "start" | "center" | "end" | "stretch";
type Justify = "start" | "center" | "end" | "between";

const directionClassName = {
  base: {
    row: "flex-row",
    column: "flex-col",
  },
  sm: {
    row: "sm:flex-row",
    column: "sm:flex-col",
  },
  md: {
    row: "md:flex-row",
    column: "md:flex-col",
  },
  lg: {
    row: "lg:flex-row",
    column: "lg:flex-col",
  },
  xl: {
    row: "xl:flex-row",
    column: "xl:flex-col",
  },
} as const;

const alignClassName = {
  start: "items-start",
  center: "items-center",
  end: "items-end",
  stretch: "items-stretch",
} as const satisfies Record<Align, string>;

const justifyClassName = {
  start: "justify-start",
  center: "justify-center",
  end: "justify-end",
  between: "justify-between",
} as const satisfies Record<Justify, string>;

function directionClasses(
  direction: Direction | Responsive<Direction>,
): string {
  if (direction === "row" || direction === "column") {
    return directionClassName.base[direction];
  }

  return classNames(
    direction.base && directionClassName.base[direction.base],
    direction.sm && directionClassName.sm[direction.sm],
    direction.md && directionClassName.md[direction.md],
    direction.lg && directionClassName.lg[direction.lg],
    direction.xl && directionClassName.xl[direction.xl],
  );
}

export function Stack({
  as: Component = "div",
  gap = "md",
  direction = "column",
  align,
  justify,
  className,
  children,
}: {
  as?: ElementType;
  gap?: Space;
  direction?: Direction | Responsive<Direction>;
  align?: Align;
  justify?: Justify;
  className?: string;
  children: ReactNode;
}): ReactElement {
  return (
    <Component
      className={classNames(
        "flex",
        directionClasses(direction),
        gapClassName[gap],
        align && alignClassName[align],
        justify && justifyClassName[justify],
        className,
      )}
    >
      {children}
    </Component>
  );
}
