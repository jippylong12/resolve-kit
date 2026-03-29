import { useState, useEffect } from "react";
import { load } from "@tauri-apps/plugin-store";
import { Badge } from "../components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { useCliStore } from "../stores/cli.store";
import { useUiStore } from "../stores/ui.store";

function StatusDot({ found }: { found: boolean }) {
  return (
    <span
      className={`inline-block w-2 h-2 rounded-full ${found ? "bg-success" : "bg-error"}`}
      aria-hidden="true"
    />
  );
}

export default function SettingsPage() {
  const { gh, claude } = useCliStore();
  const { issueView, setIssueView } = useUiStore();

  const [claudeSummaryEnabled, setClaudeSummaryEnabled] = useState(false);
  const [editorCommand, setEditorCommand] = useState<string>("");

  useEffect(() => {
    load("settings.json").then(async (store) => {
      const val = await store.get<boolean>("claudeSummaryEnabled");
      setClaudeSummaryEnabled(val ?? false);
      const editorCmd = await store.get<string | null>("editorCommand");
      setEditorCommand(editorCmd ?? "");
    });
  }, []);

  async function toggleClaudeSummary(checked: boolean) {
    setClaudeSummaryEnabled(checked);
    const store = await load("settings.json");
    await store.set("claudeSummaryEnabled", checked);
    await store.save();
  }

  async function handleEditorCommandChange(value: string) {
    setEditorCommand(value);
    const store = await load("settings.json");
    await store.set("editorCommand", value || null);
    await store.save();
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold text-foreground mb-6">Settings</h1>

      <section>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
          CLI Status
        </h2>
        <div className="bg-card rounded-lg divide-y divide-border">
          {/* GitHub CLI */}
          <div className="flex items-center gap-3 px-4 py-3">
            <StatusDot found={gh?.found ?? false} />
            <span className="text-sm text-foreground flex-1">GitHub CLI</span>
            {gh?.found ? (
              <Badge variant="secondary" className="font-mono text-xs">
                {gh.path}
              </Badge>
            ) : (
              <a
                href="https://cli.github.com/"
                target="_blank"
                rel="noreferrer"
                className="text-xs text-brand hover:underline"
              >
                Not found — Install
              </a>
            )}
          </div>
          {/* Claude CLI */}
          <div className="flex items-center gap-3 px-4 py-3">
            <StatusDot found={claude?.found ?? false} />
            <span className="text-sm text-foreground flex-1">Claude CLI</span>
            {claude?.found ? (
              <Badge variant="secondary" className="font-mono text-xs">
                {claude.path}
              </Badge>
            ) : (
              <a
                href="https://claude.ai/download"
                target="_blank"
                rel="noreferrer"
                className="text-xs text-muted-foreground hover:underline"
              >
                Not found — optional
              </a>
            )}
          </div>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
          Issue View Preference
        </h2>
        <div className="bg-card rounded-lg px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-foreground">Default issue view</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Session only — persisted to disk in a future update.
              </p>
            </div>
            <Select
              value={issueView}
              onValueChange={(value) =>
                setIssueView(value as "table" | "kanban")
              }
            >
              <SelectTrigger className="w-36 bg-secondary border-border text-foreground">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-secondary border-border text-foreground">
                <SelectItem value="table" className="text-foreground focus:bg-accent focus:text-accent-foreground">Table view</SelectItem>
                <SelectItem value="kanban" className="text-foreground focus:bg-accent focus:text-accent-foreground">Kanban view</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      <section className="mt-6">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
          Editor
        </h2>
        <div className="bg-card rounded-lg px-4 py-3">
          <label className="text-sm text-foreground block mb-1">Editor command</label>
          <p className="text-xs text-muted-foreground mb-2">
            Command used to open the project directory (e.g. <code>code</code>, <code>cursor</code>, <code>zed</code>). Leave blank to use the OS default.
          </p>
          <input
            type="text"
            value={editorCommand}
            onChange={(e) => handleEditorCommandChange(e.target.value)}
            placeholder="code"
            className="w-full bg-background text-sm text-foreground rounded px-3 py-1.5 border border-border focus:outline-none focus:border-amber-500"
          />
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
          Session Summaries
        </h2>
        <div className="bg-card rounded-lg px-4 py-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-foreground">Use Claude CLI for summaries</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                When enabled, "Generate AI Summary" calls the{" "}
                <code className="font-mono text-xs">claude</code> CLI instead of heuristics.
                Requires claude CLI to be installed.
              </p>
            </div>
            <input
              type="checkbox"
              checked={claudeSummaryEnabled}
              onChange={(e) => toggleClaudeSummary(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border accent-amber-500 cursor-pointer shrink-0"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
