import { useEffect } from "react";
import { check } from "@tauri-apps/plugin-updater";
import { ask } from "@tauri-apps/plugin-dialog";
import { relaunch } from "@tauri-apps/plugin-process";

export function useUpdateCheck() {
  useEffect(() => {
    // Skip update check in development — placeholder pubkey causes runtime error
    if (import.meta.env.DEV) return;

    const run = async () => {
      try {
        const update = await check();
        if (!update?.available) return;
        const yes = await ask(
          `Version ${update.version} is available.\n\nInstall now?`,
          { title: "ResolveKit Update", kind: "info" }
        );
        if (yes) {
          await update.downloadAndInstall();
          await relaunch();
        }
      } catch (e) {
        // Silently ignore update check failures (network offline, key mismatch)
        console.warn("Update check failed:", e);
      }
    };

    run();
  }, []); // runs once on app mount
}
