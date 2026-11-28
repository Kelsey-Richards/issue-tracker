import { prioritySchema, statusSchema } from "./types";
import type { Priority, Status } from "./types";

// Accept only valid issue statuses.
export function statusOrAny(value: string | null): Status | "any" {
  const parsed = statusSchema.safeParse(value);
  return parsed.success ? parsed.data : "any";
}

// Accept only valid issue priorities.
export function priorityOrAny(value: string | null): Priority | "any" {
  const parsed = prioritySchema.safeParse(value);
  return parsed.success ? parsed.data : "any";
}

// Use newest first if the sort option is invalid.
export function sortOrNewest(value: string | null): "createdOn" | "-createdOn" {
  return value === "createdOn" ? "createdOn" : "-createdOn";
}
