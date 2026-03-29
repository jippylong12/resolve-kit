import { useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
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
  const [url, setUrl] = useState("");
  const [mode, setMode] = useState<SyncMode>("watch");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);
  const [repoInfo, setRepoInfo] = useState<RepoInfo | null>(null);
  const [submitting, setSubmitting] = useState(false);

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

  const handleSubmit = async () => {
    if (!repoInfo) return;
    setSubmitting(true);
    try {
      const id = unwrap(await commands.addProject(repoInfo, mode));
      toast.success("Project added — syncing issues in background");
      onOpenChange(false);
      onSuccess(id);
      // Reset form
      setUrl("");
      setMode("watch");
      setRepoInfo(null);
      setUrlError(null);
    } catch (err) {
      toast.error(`Could not add project — ${err}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[480px]">
        <DialogHeader>
          <DialogTitle>Add Project</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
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
            {urlError && (
              <p className="text-xs text-red-500">{urlError}</p>
            )}
            {validating && (
              <p className="text-xs text-[#6B7280] flex items-center gap-1">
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
            onClick={handleSubmit}
          >
            {submitting ? (
              <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Adding...</>
            ) : (
              "Add Project"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
