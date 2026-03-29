import { useState } from "react";
import { useNavigate } from "react-router";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { useKeyboardShortcut } from "../hooks/useKeyboardShortcut";

interface ShortcutRow {
  keys: string[];
  description: string;
}

interface ShortcutSection {
  title: string;
  shortcuts: ShortcutRow[];
}

const SHORTCUT_SECTIONS: ShortcutSection[] = [
  {
    title: "Phase 1 — General",
    shortcuts: [
      { keys: ["?"], description: "Open keyboard shortcut overlay" },
      { keys: ["Esc"], description: "Close any open overlay or dialog" },
      { keys: ["⌘", ","], description: "Open Settings" },
    ],
  },
  {
    title: "Phase 2 — Projects & Issues",
    shortcuts: [
      { keys: ["N"], description: "Open Add Project modal (dashboard view)" },
      { keys: ["F"], description: "Focus filter bar search input (issue list)" },
      { keys: ["V"], description: "Toggle table/kanban view (issue list)" },
    ],
  },
];

export function KeyboardShortcutOverlay() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  // ? key opens overlay
  useKeyboardShortcut("?", () => setOpen(true));

  // Cmd+, (macOS) → Settings
  useKeyboardShortcut(",", () => navigate("/settings"), { meta: true });

  // Ctrl+, (Windows/Linux) → Settings
  useKeyboardShortcut(",", () => navigate("/settings"), { ctrl: true });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md bg-card border-border text-foreground">
        <DialogHeader>
          <DialogTitle className="text-foreground">Keyboard Shortcuts</DialogTitle>
        </DialogHeader>
        <div className="mt-2 space-y-5">
          {SHORTCUT_SECTIONS.map((section) => (
            <div key={section.title}>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                {section.title}
              </p>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-border">
                  {section.shortcuts.map((row) => (
                    <tr key={row.description} className="py-2">
                      <td className="py-2 pr-4">
                        <div className="flex items-center gap-1">
                          {row.keys.map((k) => (
                            <kbd
                              key={k}
                              className="inline-flex items-center justify-center px-1.5 py-0.5 text-xs font-mono bg-brand text-slate-900 rounded min-w-[24px]"
                            >
                              {k}
                            </kbd>
                          ))}
                        </div>
                      </td>
                      <td className="py-2 text-muted-foreground">{row.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
