import { TerminalPanel } from "../components/terminal/TerminalPanel";

export default function TerminalPage() {
  return (
    <div className="h-full flex flex-col overflow-hidden -mx-8 -my-8">
      {/* Negative margins cancel the layout's p-8 so the terminal fills the full main area */}
      <TerminalPanel projectPath="" />
    </div>
  );
}
