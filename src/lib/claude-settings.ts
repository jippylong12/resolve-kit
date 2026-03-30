import { load } from "@tauri-apps/plugin-store";

export interface ClaudePromptSettings {
  customPrompt: string;
  overrideBuiltIn: boolean;
}

const DEFAULTS: ClaudePromptSettings = { customPrompt: "", overrideBuiltIn: false };

/** Load global Claude prompt settings. */
export async function loadGlobalClaudeSettings(): Promise<ClaudePromptSettings> {
  const store = await load("settings.json");
  const prompt = await store.get<string>("claudeCustomPrompt");
  const override = await store.get<boolean>("claudePromptOverride");
  return {
    customPrompt: prompt ?? DEFAULTS.customPrompt,
    overrideBuiltIn: override ?? DEFAULTS.overrideBuiltIn,
  };
}

/** Save global Claude prompt settings. */
export async function saveGlobalClaudeSettings(settings: ClaudePromptSettings): Promise<void> {
  const store = await load("settings.json");
  await store.set("claudeCustomPrompt", settings.customPrompt);
  await store.set("claudePromptOverride", settings.overrideBuiltIn);
  await store.save();
}

/** Load per-project Claude prompt settings. */
export async function loadProjectClaudeSettings(projectId: string): Promise<ClaudePromptSettings> {
  const store = await load("settings.json");
  const prompt = await store.get<string>(`project:${projectId}:claudeCustomPrompt`);
  const override = await store.get<boolean>(`project:${projectId}:claudePromptOverride`);
  return {
    customPrompt: prompt ?? DEFAULTS.customPrompt,
    overrideBuiltIn: override ?? DEFAULTS.overrideBuiltIn,
  };
}

/** Save per-project Claude prompt settings. */
export async function saveProjectClaudeSettings(projectId: string, settings: ClaudePromptSettings): Promise<void> {
  const store = await load("settings.json");
  await store.set(`project:${projectId}:claudeCustomPrompt`, settings.customPrompt);
  await store.set(`project:${projectId}:claudePromptOverride`, settings.overrideBuiltIn);
  await store.save();
}

/**
 * Resolve what system prompt to use for a Claude session.
 *
 * Priority:
 * 1. Project override ON → project custom prompt only
 * 2. Global override ON  → global custom prompt only
 * 3. Otherwise → [project custom] + [global custom] + builtInPrompt
 *
 * Returns the final combined prompt string.
 */
export function resolveClaudePrompt(
  builtInPrompt: string,
  global: ClaudePromptSettings,
  project: ClaudePromptSettings,
): string {
  // Project-level override: only project custom prompt
  if (project.overrideBuiltIn) {
    return project.customPrompt;
  }

  // Global-level override: only global custom prompt
  if (global.overrideBuiltIn) {
    return global.customPrompt;
  }

  // Default: prepend custom prompts before the built-in
  const parts: string[] = [];
  if (project.customPrompt.trim()) parts.push(project.customPrompt.trim());
  if (global.customPrompt.trim()) parts.push(global.customPrompt.trim());
  parts.push(builtInPrompt);
  return parts.join("\n\n");
}
