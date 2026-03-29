import { invoke } from "@tauri-apps/api/core";

/**
 * Generic invoke helper for Tauri commands.
 * Use this for commands not covered by the typed bindings.
 */
export async function cmd<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  return await invoke(command, args);
}
