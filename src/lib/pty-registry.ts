/**
 * Module-level PTY lifecycle manager.
 *
 * PTY processes live here, independent of React component mounts/unmounts.
 * Terminals attach/detach without killing the underlying process.
 * Output is buffered for replay when re-attaching after navigation.
 */

import { spawn } from "tauri-pty";
import { platform } from "@tauri-apps/plugin-os";
import { appendChunk } from "@/stores/session.store";

const MAX_BUFFER_SIZE = 100_000; // 100KB replay buffer per PTY

interface PtyEntry {
  pty: ReturnType<typeof spawn>;
  buffer: string;
  dead: boolean;
  initialCommandSent: boolean;
  dataDisposable: { dispose: () => void } | null;
  exitDisposable: { dispose: () => void } | null;
  liveOnData: ((data: string) => void) | null;
  liveOnExit: (() => void) | null;
}

const registry = new Map<string, PtyEntry>();

/** Spawn a new PTY and register it. Kills any existing PTY for this tabId. */
export async function createPty(
  tabId: string,
  cwd: string,
  cols: number,
  rows: number,
): Promise<void> {
  if (registry.has(tabId)) killPty(tabId);

  const os = await platform();
  const shell = os === "windows" ? "powershell.exe" : "/bin/zsh";

  const pty = spawn(shell, [], {
    cwd: cwd || undefined,
    cols,
    rows,
    env: { TERM: "xterm-256color" },
  });

  const entry: PtyEntry = {
    pty,
    buffer: "",
    dead: false,
    initialCommandSent: false,
    dataDisposable: null,
    exitDisposable: null,
    liveOnData: null,
    liveOnExit: null,
  };

  entry.dataDisposable = pty.onData((data: unknown) => {
    const str = data as string;
    entry.buffer += str;
    if (entry.buffer.length > MAX_BUFFER_SIZE) {
      entry.buffer = entry.buffer.slice(-MAX_BUFFER_SIZE);
    }
    entry.liveOnData?.(str);
    appendChunk(str);
  });

  entry.exitDisposable = pty.onExit(() => {
    entry.dead = true;
    entry.liveOnExit?.();
  });

  registry.set(tabId, entry);
}

/**
 * Attach a live terminal to an existing PTY.
 * Returns the buffered output for replay plus write/resize handles.
 * Returns null if no PTY exists for this tabId.
 */
export function attachPty(
  tabId: string,
  onData: (data: string) => void,
  onExit: () => void,
): {
  buffer: string;
  dead: boolean;
  write: (data: string) => void;
  resize: (cols: number, rows: number) => void;
} | null {
  const entry = registry.get(tabId);
  if (!entry) return null;

  entry.liveOnData = onData;
  entry.liveOnExit = onExit;

  return {
    buffer: entry.buffer,
    dead: entry.dead,
    write: (data: string) => {
      if (!entry.dead) entry.pty.write(data);
    },
    resize: (cols: number, rows: number) => {
      if (!entry.dead) {
        try { entry.pty.resize(cols, rows); } catch { /* ignore */ }
      }
    },
  };
}

/** Detach the live terminal. PTY keeps running and buffering. */
export function detachPty(tabId: string): void {
  const entry = registry.get(tabId);
  if (!entry) return;
  entry.liveOnData = null;
  entry.liveOnExit = null;
}

/** Send the initial command to a PTY (only fires once per PTY). */
export function sendInitialCommand(tabId: string, command: string): void {
  const entry = registry.get(tabId);
  if (!entry || entry.initialCommandSent || entry.dead) return;
  entry.initialCommandSent = true;
  setTimeout(() => {
    if (!entry.dead) entry.pty.write(command + "\n");
  }, 500);
}

/** Check if a PTY exists in the registry. */
export function hasPty(tabId: string): boolean {
  return registry.has(tabId);
}

/** Check if a PTY exists and is still alive. */
export function isPtyAlive(tabId: string): boolean {
  const entry = registry.get(tabId);
  return !!entry && !entry.dead;
}

/**
 * Gracefully kill a PTY: Ctrl+C → exit → force kill.
 * Removes from registry immediately.
 */
export function killPty(tabId: string): void {
  const entry = registry.get(tabId);
  if (!entry) return;
  registry.delete(tabId);

  entry.liveOnData = null;
  entry.liveOnExit = null;
  entry.dataDisposable?.dispose();
  entry.exitDisposable?.dispose();

  if (entry.dead) return;

  // Graceful: Ctrl+C → short wait → exit → short wait → force kill
  try { entry.pty.write("\x03"); } catch { /* ignore */ }

  setTimeout(() => {
    try { entry.pty.write("exit\n"); } catch { /* ignore */ }
    setTimeout(() => {
      try { entry.pty.kill(); } catch { /* already dead */ }
    }, 300);
  }, 200);
}

/** Kill every PTY in the registry (app shutdown). */
export function killAllPtys(): void {
  for (const tabId of Array.from(registry.keys())) {
    killPty(tabId);
  }
}
