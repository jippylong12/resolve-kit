import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  loadProjectClaudeSettings,
  saveProjectClaudeSettings,
  type ClaudePromptSettings,
} from "@/lib/claude-settings";

export default function ProjectSettingsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();

  const [claudeSettings, setClaudeSettings] = useState<ClaudePromptSettings>({
    customPrompt: "",
    overrideBuiltIn: false,
  });

  useEffect(() => {
    if (projectId) {
      loadProjectClaudeSettings(projectId).then(setClaudeSettings);
    }
  }, [projectId]);

  async function handleClaudeSettingsChange(patch: Partial<ClaudePromptSettings>) {
    if (!projectId) return;
    const next = { ...claudeSettings, ...patch };
    setClaudeSettings(next);
    await saveProjectClaudeSettings(projectId, next);
  }

  if (!projectId) return null;

  return (
    <div className="max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => navigate(`/projects/${projectId}/issues`)}
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-xl font-semibold text-foreground">Project Settings</h1>
      </div>

      <Tabs defaultValue="claude">
        <TabsList className="mb-6">
          <TabsTrigger value="claude">Claude</TabsTrigger>
        </TabsList>

        <TabsContent value="claude">
          <section>
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
              Project System Prompt
            </h2>
            <div className="bg-card rounded-lg px-4 py-4 space-y-4">
              <div>
                <p className="text-sm text-foreground mb-1">Custom prompt</p>
                <p className="text-xs text-muted-foreground mb-2">
                  This prompt is prepended to Claude sessions for this project only.
                  Takes priority over the global custom prompt.
                </p>
                <Textarea
                  value={claudeSettings.customPrompt}
                  onChange={(e) =>
                    handleClaudeSettingsChange({ customPrompt: e.target.value })
                  }
                  placeholder="e.g. This project uses Django REST framework. Follow existing patterns in /api/views/..."
                  className="min-h-[120px] bg-background border-border text-foreground placeholder:text-muted-foreground focus:border-amber-500"
                  rows={6}
                />
              </div>

              <div className="flex items-start justify-between gap-4 pt-2 border-t border-border">
                <div>
                  <p className="text-sm text-foreground">Override built-in prompt</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    When enabled, only your custom prompt is sent for this project — the built-in
                    workflow, issue context, and global prompt are all skipped.
                    Leave the prompt empty for a blank Claude session.
                  </p>
                </div>
                <Switch
                  checked={claudeSettings.overrideBuiltIn}
                  onCheckedChange={(checked) =>
                    handleClaudeSettingsChange({ overrideBuiltIn: checked })
                  }
                />
              </div>
            </div>
          </section>

          <section className="mt-8">
            <div className="bg-card/50 rounded-lg px-4 py-3 border border-dashed border-border">
              <p className="text-xs text-muted-foreground">
                A global custom prompt can also be set in{" "}
                <button
                  onClick={() => navigate("/settings")}
                  className="text-amber-500 hover:underline"
                >
                  Settings → Claude
                </button>
                . When both are set, the project prompt is prepended before the global prompt.
              </p>
            </div>
          </section>
        </TabsContent>
      </Tabs>
    </div>
  );
}
