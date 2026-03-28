import { PanelResizeHandle } from "react-resizable-panels";

export function ResizeHandle() {
  return (
    <PanelResizeHandle className="w-1.5 bg-white/10 hover:bg-amber-500/60 transition-colors cursor-col-resize" />
  );
}
