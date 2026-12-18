export type Space = "sm" | "md" | "lg" | "xl";

export const gapClassName = {
  sm: "gap-2",
  md: "gap-4",
  lg: "gap-5",
  xl: "gap-8",
} as const satisfies Record<Space, string>;

export type Breakpoint = "base" | "sm" | "md" | "lg" | "xl";

export type Responsive<T> = Partial<Record<Breakpoint, T>>;
