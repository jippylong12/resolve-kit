import { useTerminalStore } from "@/stores/terminal.store";
import { TerminalPane } from "./TerminalPane";

/**
 * Renders all terminal panes at the app root level so they survive route changes.
 * Uses fixed positioning to overlay the FocusWorkspace terminal panel area.
 * Position is set by FocusWorkspace via the terminal store's `panelRect`.
 */
export function TerminalLayer() {
  const tabs = useTerminalStore((s) => s.tabs);
  const activeTabId = useTerminalStore((s) => s.activeTabId);
  const panelRect = useTerminalStore((s) => s.panelRect);

  if (tabs.length === 0 || !panelRect) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: panelRect.top,
        left: panelRect.left,
        width: panelRect.width,
        height: panelRect.height,
        zIndex: 10,
      }}
    >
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
  );
}
