import { useTerminalStore } from "@/stores/terminal.store";
import { TerminalPane } from "./TerminalPane";
import { createPortal } from "react-dom";

/**
 * Renders all terminal panes at the app root level so they survive route changes.
 * When a FocusWorkspace mounts, it registers a portal target element.
 * Active panes render into that target; inactive ones stay hidden.
 */
export function TerminalLayer() {
  const tabs = useTerminalStore((s) => s.tabs);
  const activeTabId = useTerminalStore((s) => s.activeTabId);
  const portalTarget = useTerminalStore((s) => s.portalTarget);

  if (tabs.length === 0) return null;

  // If a portal target is set (FocusWorkspace is mounted), render there
  // Otherwise render hidden (terminals stay alive but invisible)
  const container = portalTarget ?? null;

  return (
    <>
      {tabs.map((tab) => {
        const isActive = tab.id === activeTabId;
        const pane = (
          <TerminalPane
            key={tab.id}
            tabId={tab.id}
            projectPath={tab.projectPath}
            isActive={isActive}
            initialCommand={tab.initialCommand}
          />
        );

        if (container && isActive) {
          return createPortal(pane, container);
        }

        // Render hidden — keeps PTY alive
        return (
          <div key={tab.id} style={{ position: "absolute", left: -9999, width: 0, height: 0, overflow: "hidden" }}>
            {pane}
          </div>
        );
      })}
    </>
  );
}
