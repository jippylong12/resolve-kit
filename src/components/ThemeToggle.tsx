import { Sun, Moon } from "lucide-react";
import { useTheme } from "../hooks/useTheme";
import { useUiStore } from "../stores/ui.store";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const collapsed = useUiStore((s) => s.sidebarCollapsed);

  return (
    <button
      onClick={toggle}
      className="flex items-center gap-2 min-h-[44px] w-full rounded-md px-3 text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
    >
      {theme === "dark" ? <Sun size={18} className="shrink-0" /> : <Moon size={18} className="shrink-0" />}
      {!collapsed && (
        <span className="text-sm truncate">
          {theme === "dark" ? "Light mode" : "Dark mode"}
        </span>
      )}
    </button>
  );
}
