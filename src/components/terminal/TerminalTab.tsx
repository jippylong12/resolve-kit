import type { TerminalTab as TerminalTabType } from "@/stores/terminal.store";

interface TerminalTabProps {
  tab: TerminalTabType;
  isActive: boolean;
  onActivate: () => void;
  onClose: () => void;
}

function truncatePath(p: string, max = 20): string {
  if (p.length <= max) return p;
  return "..." + p.slice(-(max - 3));
}

export function TerminalTab({ tab, isActive, onActivate, onClose }: TerminalTabProps) {
  return (
    <button
      onClick={onActivate}
      className={[
        "flex items-center gap-1.5 px-3 py-1 rounded text-sm select-none transition-colors",
        isActive
          ? "bg-secondary text-foreground"
          : "text-muted-foreground hover:text-foreground hover:bg-secondary/50",
      ].join(" ")}
    >
      <span>
        {tab.shellName} — {truncatePath(tab.cwd)}
      </span>
      <span
        role="button"
        aria-label="Close tab"
        data-testid={`close-tab-${tab.id}`}
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="ml-1 text-muted-foreground hover:text-foreground cursor-pointer leading-none"
      >
        ×
      </span>
    </button>
  );
}
