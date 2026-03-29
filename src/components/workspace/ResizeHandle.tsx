// Uses Separator (react-resizable-panels v2 equivalent of PanelResizeHandle)
import { Separator } from "react-resizable-panels";

export function ResizeHandle() {
  return (
    <Separator className="w-1.5 bg-border hover:bg-amber-500/60 transition-colors cursor-col-resize" />
  );
}
