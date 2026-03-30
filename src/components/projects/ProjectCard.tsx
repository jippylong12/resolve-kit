import { useNavigate } from "react-router";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { MoreHorizontal, RefreshCw, AlertCircle, GitFork } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { useProjectsStore } from "@/stores/projects.store";
import type { ProjectRow } from "@/types/github";
import { relativeTime } from "@/types/github";
import { unwrap } from "@/lib/utils-result";

interface ProjectCardProps {
  project: ProjectRow;
  onRemove: (id: string) => void;
}

export function ProjectCard({ project, onRemove }: ProjectCardProps) {
  const navigate = useNavigate();
  const { isSyncing, setSyncing } = useProjectsStore();
  const [showRemoveDialog, setShowRemoveDialog] = useState(false);
  const syncing = isSyncing.has(project.id);

  const totalIssues = project.open_issue_count;
  // Phase 2: no closed count stored — show 0% progress until Phase 3+ adds tracking
  const progressValue = totalIssues > 0 ? 0 : 100;

  const isStale = project.last_activity !== null &&
    Date.now() / 1000 - project.last_activity > 30 * 24 * 3600;

  const handleSync = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setSyncing(project.id, true);
    try {
      unwrap(await commands.syncIssues(project.id));
    } catch (_err) {
      toast.error("Sync failed — retry");
    } finally {
      setSyncing(project.id, false);
    }
  };

  const handleRemoveConfirm = async () => {
    try {
      await commands.removeProject(project.id);
      onRemove(project.id);
      toast.success("Project removed");
    } catch (_err) {
      toast.error("Could not remove project");
    }
    setShowRemoveDialog(false);
  };

  return (
    <>
      <TooltipProvider>
      <Card
        className="cursor-pointer border border-border bg-card hover:border-amber-500/50 transition-colors duration-150 min-h-[160px] relative"
        onClick={() => navigate(`/projects/${project.id}/issues`)}
      >
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-base font-semibold truncate">
                {project.owner}/{project.name}
              </span>
              {project.is_fork && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <GitFork className="h-4 w-4 text-muted-foreground shrink-0" />
                  </TooltipTrigger>
                  <TooltipContent>Fork — syncing issues from upstream</TooltipContent>
                </Tooltip>
              )}
              {isStale && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <AlertCircle className="h-4 w-4 text-[#D97706] shrink-0" />
                  </TooltipTrigger>
                  <TooltipContent>Has issues with no activity in 30+ days</TooltipContent>
                </Tooltip>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
              {syncing && <RefreshCw className="h-4 w-4 text-amber-500 animate-spin" />}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-7 w-7">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleSync} disabled={syncing}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Sync issues
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-red-500 focus:text-red-500"
                    onClick={() => setShowRemoveDialog(true)}
                  >
                    Remove project
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          {project.description && (
            <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
              {project.description}
            </p>
          )}
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-center gap-4 text-xs text-muted-foreground mb-3">
            <span>Issues: {project.open_issue_count}</span>
            <span>PRs: {project.pr_count}</span>
            {project.last_activity && (
              <span>{relativeTime(project.last_activity)}</span>
            )}
            {syncing && <span className="text-amber-500">Syncing...</span>}
          </div>
          <Progress value={progressValue} className="h-1.5 [&>[data-slot=progress-indicator]]:bg-amber-500" />
        </CardContent>
      </Card>
      </TooltipProvider>

      <AlertDialog open={showRemoveDialog} onOpenChange={setShowRemoveDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Project?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the project and all cached issues from ResolveKit.
              Your GitHub repository is not affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Project</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-500 hover:bg-red-600 text-white"
              onClick={handleRemoveConfirm}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

