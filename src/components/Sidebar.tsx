import { FolderGit2, BarChart2, Bell, Settings, SquareTerminal, ChevronLeft, ChevronRight } from "lucide-react";
import { Separator } from "./ui/separator";
import { NavItem } from "./NavItem";
import { useUiStore } from "../stores/ui.store";
import { ThemeToggle } from "./ThemeToggle";
import { useNotificationsStore } from "@/stores/notifications.store";
import { NotificationBadge } from "@/components/notifications/NotificationBadge";

export function Sidebar() {
  const { sidebarCollapsed, toggleSidebar } = useUiStore();
  const unreadCount = useNotificationsStore((s) => s.unreadCount);

  return (
    <aside
      data-testid="sidebar"
      className="flex flex-col bg-secondary border-r border-border transition-all duration-200 ease-in-out shrink-0"
      style={{ width: sidebarCollapsed ? 64 : 240 }}
    >
      {/* Logo / Wordmark */}
      <div className="flex items-center gap-2 px-3 py-4 min-h-[56px]">
        <span className="text-brand font-semibold text-sm shrink-0">RK</span>
        {!sidebarCollapsed && (
          <span className="text-foreground font-semibold text-sm truncate">
            ResolveKit
          </span>
        )}
      </div>

      <Separator className="bg-accent" />

      {/* Primary nav */}
      <nav className="flex flex-col gap-2 px-3 py-4 flex-1">
        <NavItem to="/projects" icon={FolderGit2} label="Projects" collapsed={sidebarCollapsed} />
        <NavItem to="/analytics" icon={BarChart2} label="Analytics" collapsed={sidebarCollapsed} />
        <div className="relative">
          <NavItem to="/notifications" icon={Bell} label="Notifications" collapsed={sidebarCollapsed} />
          <NotificationBadge count={unreadCount} />
        </div>
        <NavItem to="/terminal" icon={SquareTerminal} label="Terminal" collapsed={sidebarCollapsed} />
      </nav>

      {/* Bottom: Settings + collapse toggle */}
      <div className="px-3 py-2 flex flex-col gap-2">
        <Separator className="bg-accent mb-1" />
        <NavItem to="/settings" icon={Settings} label="Settings" collapsed={sidebarCollapsed} />
        <ThemeToggle />
        <button
          data-testid="sidebar-toggle"
          onClick={toggleSidebar}
          className="flex items-center justify-center min-h-[44px] w-full rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {sidebarCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>
    </aside>
  );
}
