import type { Priority } from "../../types/personal-tasks";

export const priorityStyles: Record<
  Priority,
  { dot: string; text: string; bg: string }
> = {
  low: { dot: "bg-emerald-400", text: "text-emerald-600", bg: "bg-emerald-50" },
  medium: { dot: "bg-amber-400", text: "text-amber-600", bg: "bg-amber-50" },
  high: { dot: "bg-rose-400", text: "text-rose-600", bg: "bg-rose-50" },
};
