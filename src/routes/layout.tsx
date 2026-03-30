import { Outlet } from "react-router";
import { Sidebar } from "../components/Sidebar";
import { CliStatusBanner } from "../components/CliStatusBanner";
import { useCliStatus } from "../hooks/useCliStatus";
import { KeyboardShortcutOverlay } from "../components/KeyboardShortcutOverlay";
import { useNotifications } from "@/hooks/useNotifications";
import { TerminalLayer } from "@/components/terminal/TerminalLayer";

export default function Layout() {
  useCliStatus(); // Runs CLI detection on every app launch
  useNotifications(); // polls every 60s, fires OS notifications, syncs store

  return (
    <div className="flex h-full bg-background">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <CliStatusBanner />
        <main className="flex-1 overflow-auto p-8">
          <Outlet />
        </main>
      </div>
      <KeyboardShortcutOverlay />
      <TerminalLayer />
    </div>
  );
}
