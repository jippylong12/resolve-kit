import { useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import { Loader2, Globe, FolderOpen } from "lucide-react";
import { toast } from "sonner";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { commands } from "@/bindings";
import { unwrap } from "@/lib/utils-result";
import type { RepoInfo, SyncMode } from "@/types/github";

interface AddProjectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (projectId: string) => void;
}

const GITHUB_URL_PATTERN = /github\.com\/[\w.-]+\/[\w.-]+/;

export function AddProjectModal({ open, onOpenChange, onSuccess }: AddProjectModalProps) {
  // URL tab state
  const [url, setUrl] = useState("");
  const [mode, setMode] = useState<SyncMode>("watch");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);
  const [repoInfo, setRepoInfo] = useState<RepoInfo | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Folder tab state
  const [folderPath, setFolderPath] = useState("");
  const [folderError, setFolderError] = useState<string | null>(null);
  const [folderSubmitting, setFolderSubmitting] = useState(false);

  const validateUrl = async (value: string) => {
    if (!GITHUB_URL_PATTERN.test(value)) {
      setUrlError("Enter a valid GitHub repository URL (e.g. github.com/owner/repo)");
      setRepoInfo(null);
      return;
    }
    setUrlError(null);
    setValidating(true);
    try {
      const info = unwrap(await commands.validateRepo(value));
      setRepoInfo(info);
    } catch (_err) {
      setUrlError("Could not reach this repository — check the URL and your connection");
      setRepoInfo(null);
    } finally {
      setValidating(false);
    }
  };

  const handleUrlSubmit = async () => {
    if (!repoInfo) return;
    setSubmitting(true);
    try {
      const id = unwrap(await commands.addProject(repoInfo, mode));
      toast.success("Project added — syncing issues in background");
      onOpenChange(false);
      onSuccess(id);
      resetForm();
    } catch (err) {
      toast.error(`Could not add project — ${err}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleFolderSubmit = async () => {
    if (!folderPath.trim()) {
      setFolderError("Enter a folder path");
      return;
    }
    setFolderError(null);
    setFolderSubmitting(true);
    try {
      const id = unwrap(await commands.addProjectFromFolder(folderPath.trim()));
      toast.success("Project added from local folder — syncing issues in background");
      onOpenChange(false);
      onSuccess(id);
      resetForm();
    } catch (err) {
      const msg = String(err);
      if (msg.includes("Not a git repository")) {
        setFolderError("Not a git repository or no remote 'origin' configured");
      } else if (msg.includes("doesn't look like a GitHub repo")) {
        setFolderError("Remote origin doesn't point to a GitHub repository");
      } else {
        setFolderError(`Could not add project — ${msg}`);
      }
    } finally {
      setFolderSubmitting(false);
    }
  };

  const resetForm = () => {
    setUrl("");
    setMode("watch");
    setRepoInfo(null);
    setUrlError(null);
    setFolderPath("");
    setFolderError(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[480px]">
        <DialogHeader>
          <DialogTitle>Add Project</DialogTitle>
        </DialogHeader>
        <Tabs defaultValue="url" className="pt-2">
          <TabsList className="w-full">
            <TabsTrigger value="url" className="flex-1 gap-1.5">
              <Globe size={14} /> GitHub URL
            </TabsTrigger>
            <TabsTrigger value="folder" className="flex-1 gap-1.5">
              <FolderOpen size={14} /> Local Folder
            </TabsTrigger>
          </TabsList>

          <TabsContent value="url" className="space-y-4 pt-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">GitHub repository URL</label>
              <Input
                autoFocus
                placeholder="https://github.com/owner/repo"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onBlur={() => url && validateUrl(url)}
                className={urlError ? "border-red-500" : ""}
              />
              {urlError && <p className="text-xs text-red-500">{urlError}</p>}
              {validating && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" /> Validating...
                </p>
              )}
              {repoInfo && !validating && (
                <p className="text-xs text-[#22C55E]">
                  {repoInfo.owner}/{repoInfo.name} — {repoInfo.open_issue_count} open issues
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Mode</label>
              <Select value={mode} onValueChange={(v) => setMode(v as SyncMode)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="watch">Watch only — track issues without cloning</SelectItem>
                  <SelectItem value="clone">Clone — download a local copy</SelectItem>
                  <SelectItem value="fork_clone">Fork and clone — create your own fork</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button
              className="w-full bg-amber-500 hover:bg-amber-600 text-black font-semibold"
              disabled={!repoInfo || submitting || validating}
              onClick={handleUrlSubmit}
            >
              {submitting ? (
                <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Adding...</>
              ) : (
                "Add Project"
              )}
            </Button>
          </TabsContent>

          <TabsContent value="folder" className="space-y-4 pt-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Local repository folder</label>
              <div className="flex gap-2">
                <Input
                  readOnly
                  placeholder="Select a folder..."
                  value={folderPath}
                  className={`flex-1 cursor-pointer ${folderError ? "border-red-500" : ""}`}
                  onClick={async () => {
                    const selected = await openDialog({
                      directory: true,
                      multiple: false,
                      title: "Select a git repository folder",
                    });
                    if (selected) {
                      setFolderPath(selected as string);
                      setFolderError(null);
                    }
                  }}
                />
                <Button
                  variant="outline"
                  onClick={async () => {
                    const selected = await openDialog({
                      directory: true,
                      multiple: false,
                      title: "Select a git repository folder",
                    });
                    if (selected) {
                      setFolderPath(selected as string);
                      setFolderError(null);
                    }
                  }}
                >
                  <FolderOpen size={16} />
                </Button>
              </div>
              {folderError && <p className="text-xs text-red-500">{folderError}</p>}
              <p className="text-xs text-muted-foreground">
                Must be a git repo with a GitHub remote origin
              </p>
            </div>

            <Button
              className="w-full bg-amber-500 hover:bg-amber-600 text-black font-semibold"
              disabled={!folderPath.trim() || folderSubmitting}
              onClick={handleFolderSubmit}
            >
              {folderSubmitting ? (
                <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Adding...</>
              ) : (
                "Add from Folder"
              )}
            </Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
