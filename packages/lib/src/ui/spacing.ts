export type Breakpoint = "base" | "sm" | "md" | "lg" | "xl";

export type Responsive<T> = Partial<Record<Breakpoint, T>>;
