import type { Result } from "@/bindings";

/**
 * Unwrap a Result<T, E> — returns data on success, throws on error.
 * Use this when calling commands.* methods that return Result types.
 */
export function unwrap<T>(result: Result<T, string>): T {
  if (result.status === "ok") return result.data;
  throw new Error(result.error);
}

/**
 * Unwrap a Result<T, E> — returns data on success, returns fallback on error.
 */
export function unwrapOr<T>(result: Result<T, string>, fallback: T): T {
  if (result.status === "ok") return result.data;
  return fallback;
}
