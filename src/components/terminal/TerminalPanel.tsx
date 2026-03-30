import { useState } from "react";
import { Plus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTerminalStore } from "@/stores/terminal.store";
import { TerminalTab } from "./TerminalTab";
import { TerminalPane } from "./TerminalPane";

interface TerminalPanelProps {
  projectPath: string;
  /** When set, only show tabs for this issue (Focus mode). Omit to show all. */
  issueNumber?: number;
}

export function TerminalPanel({ projectPath, issueNumber }: TerminalPanelProps) {
  const allTabs = useTerminalStore((s) => s.tabs);
  const activeTabId = useTerminalStore((s) => s.activeTabId);

  // Filter tabs by issue when in Focus mode
  const tabs = issueNumber != null
    ? allTabs.filter((t) => t.issueNumber === issueNumber || t.issueNumber === undefined)
    : allTabs;
  const addTab = useTerminalStore((s) => s.addTab);
  const closeTab = useTerminalStore((s) => s.closeTab);
  const setActiveTab = useTerminalStore((s) => s.setActiveTab);

  const [closingTabId, setClosingTabId] = useState<string | null>(null);

  function handleCloseRequest(tabId: string) {
    const tab = tabs.find((t) => t.id === tabId);
    if (!tab) return;
    if (tab.isAlive) {
      setClosingTabId(tabId);
    } else {
      closeTab(tabId);
    }
  }

  function handleConfirmClose() {
    if (closingTabId) {
      closeTab(closingTabId);
      setClosingTabId(null);
    }
  }

  function handleCancelClose() {
    setClosingTabId(null);
  }

  if (tabs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-muted-foreground">
        <p className="text-sm">No terminal open</p>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => addTab(projectPath)}
        >
          Open Terminal
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Tab strip */}
      <div className="flex items-center gap-1 border-b border-border bg-card px-2 py-1 shrink-0">
        {tabs.map((tab) => (
          <TerminalTab
            key={tab.id}
            tab={tab}
            isActive={tab.id === activeTabId}
            onActivate={() => setActiveTab(tab.id)}
            onClose={() => handleCloseRequest(tab.id)}
          />
        ))}
        <button
          data-testid="add-tab-btn"
          aria-label="Add terminal tab"
          onClick={() => addTab(projectPath)}
          className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors"
        >
          <Plus size={14} />
        </button>
      </div>

      {/* Terminal panes */}
      <div className="flex-1 min-h-0 relative">
        {tabs.map((tab) => (
          <TerminalPane
            key={tab.id}
            tabId={tab.id}
            projectPath={tab.projectPath}
            isActive={tab.id === activeTabId}
            initialCommand={tab.initialCommand}
          />
        ))}
      </div>

      {/* Close confirmation dialog */}
      <Dialog
        open={closingTabId !== null}
        onOpenChange={(open) => {
          if (!open) handleCancelClose();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Close terminal?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This terminal is still running a process. Are you sure you want to
            close it?
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              data-testid="cancel-close-tab"
              onClick={handleCancelClose}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              data-testid="confirm-close-tab"
              onClick={handleConfirmClose}
            >
              Close Terminal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
