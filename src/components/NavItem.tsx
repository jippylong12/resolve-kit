import { NavLink } from "react-router";
import { LucideIcon } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/tooltip";

interface NavItemProps {
  to: string;
  icon: LucideIcon;
  label: string;
  collapsed: boolean;
}

export function NavItem({ to, icon: Icon, label, collapsed }: NavItemProps) {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <NavLink
            to={to}
            className={({ isActive }) =>
              [
                "flex items-center gap-2 px-3 rounded-md transition-colors min-h-[44px]",
                "text-muted-foreground hover:text-foreground hover:bg-accent",
                isActive
                  ? "text-foreground border-l-2 border-brand bg-amber-500/10 pl-[10px]"
                  : "border-l-2 border-transparent",
              ].join(" ")
            }
          >
            <Icon size={20} className="shrink-0" />
            {!collapsed && (
              <span className="text-sm font-normal truncate transition-opacity duration-150">
                {label}
              </span>
            )}
          </NavLink>
        </TooltipTrigger>
        {collapsed && (
          <TooltipContent side="right">
            <p>{label}</p>
          </TooltipContent>
        )}
      </Tooltip>
    </TooltipProvider>
  );
}
