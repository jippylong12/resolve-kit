import { useState, useCallback } from "react";
import { load } from "@tauri-apps/plugin-store";

export type Theme = "dark" | "light";

export function useTheme() {
  // Read initial theme from classList (set in main.tsx before render)
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light"
  );

  const toggle = useCallback(async () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    setTheme(next);

    // Persist to tauri-plugin-store
    try {
      const store = await load("settings.json");
      await store.set("theme", next);
      await store.save();
    } catch {
      // Non-fatal — theme already applied visually
    }
  }, [theme]);

  return { theme, toggle };
}
