import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, Bot, FolderOpen, Code } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { load } from "@tauri-apps/plugin-store";
import { commands } from "@/bindings";
import { unwrap } from "@/lib/utils-result";

interface ActionBarProps {
  issueNumber: number;
  repoSlug: string;
  projectPath: string;
  projectId?: string;
  onStartClaude?: () => void;
}

export function ActionBar({ issueNumber, projectPath, projectId, onStartClaude }: ActionBarProps) {
  const navigate = useNavigate();
  const [editorCmd, setEditorCmd] = useState("code");

  useEffect(() => {
    load("settings.json").then(async (store) => {
      const cmd = await store.get<string | null>("editorCommand");
      if (cmd) setEditorCmd(cmd);
    });
  }, []);

  async function handleOpenFolder() {
    if (!projectPath) {
      toast.error("No local path set for this project");
      return;
    }
    try {
      await revealItemInDir(projectPath);
    } catch (err) {
      toast.error(`Failed to open folder: ${String(err)}`);
    }
  }

  async function handleOpenEditor() {
    if (!projectPath) {
      toast.error("No local path set for this project");
      return;
    }
    try {
      unwrap(await commands.openInEditor(editorCmd, projectPath));
    } catch (err) {
      toast.error(`${err instanceof Error ? err.message : err} — check Settings → Editor`);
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
            ? navigate(`/projects/${projectId}/issues`)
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
          aria-label="Claude"
        >
          <Bot className="h-4 w-4" />
          Claude
        </Button>
      )}
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5 text-sm"
        onClick={handleOpenEditor}
        aria-label="Open in Editor"
      >
        <Code className="h-4 w-4" />
        Editor
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5 text-sm"
        onClick={handleOpenFolder}
        aria-label="Open Folder"
      >
        <FolderOpen className="h-4 w-4" />
        Folder
      </Button>
    </div>
  );
}
