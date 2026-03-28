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

const SHORTCUTS: ShortcutRow[] = [
  { keys: ["?"], description: "Open keyboard shortcut overlay" },
  { keys: ["Esc"], description: "Close any open overlay or dialog" },
  { keys: ["⌘", ","], description: "Open Settings" },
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
      <DialogContent className="max-w-md bg-slate-800 border-white/10 text-white">
        <DialogHeader>
          <DialogTitle className="text-white">Keyboard Shortcuts</DialogTitle>
        </DialogHeader>
        <div className="mt-2">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-white/5">
              {SHORTCUTS.map((row) => (
                <tr key={row.description} className="py-2">
                  <td className="py-2 pr-4">
                    <div className="flex items-center gap-1">
                      {row.keys.map((k) => (
                        <kbd
                          key={k}
                          className="inline-flex items-center justify-center px-1.5 py-0.5 text-xs font-mono bg-accent text-slate-900 rounded min-w-[24px]"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </td>
                  <td className="py-2 text-slate-300">{row.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
