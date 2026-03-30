import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, GitBranch, GitPullRequest, ExternalLink, MessageSquare, Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { openPath } from "@tauri-apps/plugin-opener";
import { load } from "@tauri-apps/plugin-store";
import { commands } from "@/bindings";

interface ActionBarProps {
  issueNumber: number;
  repoSlug: string;
  projectPath: string;
  projectId?: string;
  onStartClaude?: () => void;
}

export function ActionBar({ issueNumber, repoSlug, projectPath, projectId, onStartClaude }: ActionBarProps) {
  const navigate = useNavigate();
  const [editorCmd, setEditorCmd] = useState<string | null>(null);
  const [loadingBranch, setLoadingBranch] = useState(false);
  const [loadingPr, setLoadingPr] = useState(false);

  useEffect(() => {
    load("settings.json").then(async (store) => {
      const cmd = await store.get<string | null>("editorCommand");
      setEditorCmd(cmd ?? null);
    });
  }, []);

  async function handleCreateBranch() {
    setLoadingBranch(true);
    try {
      const branch = await commands.createBranch(issueNumber, repoSlug);
      toast.success(`Checked out branch: ${branch || "created"}`);
    } catch (err) {
      toast.error(`Branch creation failed: ${String(err)}`);
    } finally {
      setLoadingBranch(false);
    }
  }

  async function handleCreatePr() {
    setLoadingPr(true);
    try {
      const url = await commands.createPr(repoSlug);
      toast.success(`PR created: ${url}`);
    } catch (err) {
      toast.error(`PR creation failed: ${String(err)}`);
    } finally {
      setLoadingPr(false);
    }
  }

  async function handleOpenEditor() {
    try {
      await openPath(projectPath, editorCmd ?? undefined);
    } catch (err) {
      toast.error(`Failed to open editor: ${String(err)}`);
    }
  }

  return (
    <div className="shrink-0 flex items-center gap-2 px-4 py-2 border-b border-border bg-background">
      <Button
        variant="ghost"
        size="sm"
        className="gap-1.5 text-muted-foreground hover:text-foreground mr-2"
        onClick={() =>
          projectId
            ? navigate(`/projects/${projectId}/issues/${issueNumber}`)
            : navigate(-1)
        }
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </Button>
      <div className="h-4 w-px bg-border mx-1" />
      {onStartClaude && (
        <Button
          size="sm"
          className="gap-1.5 text-sm bg-amber-500 hover:bg-amber-600 text-black font-semibold"
          onClick={onStartClaude}
          aria-label="Start Claude"
        >
          <Bot className="h-4 w-4" />
          Start Claude
        </Button>
      )}
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5 text-sm"
        onClick={handleCreateBranch}
        disabled={loadingBranch}
        aria-label="Create Branch"
      >
        <GitBranch className="h-4 w-4" />
        Create Branch
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5 text-sm"
        onClick={handleCreatePr}
        disabled={loadingPr}
        aria-label="Create PR"
      >
        <GitPullRequest className="h-4 w-4" />
        Create PR
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5 text-sm"
        onClick={handleOpenEditor}
        aria-label="Open in Editor"
      >
        <ExternalLink className="h-4 w-4" />
        Open in Editor
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5 text-sm"
        onClick={() => window.dispatchEvent(new CustomEvent("focus-comment-composer"))}
        aria-label="Comment"
      >
        <MessageSquare className="h-4 w-4" />
        Comment
      </Button>
    </div>
  );
}
