import { useEffect, useCallback } from "react";

/**
 * Registers a keydown listener on window.
 * Handler is NOT called when focus is in an INPUT, TEXTAREA, or SELECT.
 * Supports modifier keys via options.
 */
export function useKeyboardShortcut(
  key: string,
  handler: () => void,
  options: { meta?: boolean; ctrl?: boolean } = {}
) {
  const stableHandler = useCallback(handler, [handler]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Ignore when typing in a form field
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      // Check modifier keys
      if (options.meta && !e.metaKey) return;
      if (options.ctrl && !e.ctrlKey) return;

      if (e.key === key) {
        e.preventDefault();
        stableHandler();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [key, stableHandler, options.meta, options.ctrl]);
}
