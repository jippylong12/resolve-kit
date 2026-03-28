import { create } from "zustand";
import { cmd } from "@/bindings";

// SessionRow type (matches Rust SessionRow — generated in bindings.ts after plan 02 executes)
// Define inline here since bindings.ts regenerates on first pnpm tauri dev
export interface SessionRow {
  id: string;
  project_id: string;
  issue_id: string;
  started_at: number;
  ended_at: number | null;
  duration_secs: number | null;
  command_count: number;
  files_changed: string | null;
  branches_created: string | null;
  extracted_commands: string | null;
  heuristic_summary: string | null;
  ai_summary: string | null;
}

interface SessionState {
  sessionId: string | null;
  issueId: string | null;
  projectId: string | null;
  startTime: number | null;
  isSessionActive: boolean;
}

interface SessionActions {
  startSession: (issueId: string, projectId: string) => Promise<string>;
  endSession: (repoPath: string) => Promise<SessionRow>;
  clearSession: () => void;
}

export type SessionStore = SessionState & SessionActions;

// Buffer lives OUTSIDE Zustand reactive state to avoid re-render on every PTY character.
// These are module-level refs accessed by the store's capture methods.
let _buffer = "";
let _lastFlushTime = Date.now();
let _currentSessionId: string | null = null;

async function flushBuffer(sessionId: string): Promise<void> {
  if (_buffer.length === 0) return;
  const chunk = _buffer;
  _buffer = "";
  _lastFlushTime = Date.now();
  await cmd<void>("append_session_chunk", { sessionId, raw: chunk });
}

export function appendChunk(data: string): void {
  if (!_currentSessionId) return;
  _buffer += data;
  const now = Date.now();
  const shouldFlush =
    _buffer.length >= 4096 || now - _lastFlushTime >= 5000;
  if (shouldFlush) {
    flushBuffer(_currentSessionId).catch(console.error);
  }
}

export const useSessionStore = create<SessionStore>((set) => ({
  sessionId: null,
  issueId: null,
  projectId: null,
  startTime: null,
  isSessionActive: false,

  startSession: async (issueId: string, projectId: string) => {
    const sessionId = await cmd<string>("start_session", {
      projectId,
      issueId,
    });
    _currentSessionId = sessionId;
    _buffer = "";
    _lastFlushTime = Date.now();
    set({
      sessionId,
      issueId,
      projectId,
      startTime: Date.now(),
      isSessionActive: true,
    });
    return sessionId;
  },

  endSession: async (repoPath: string) => {
    const sessionId = _currentSessionId;
    if (!sessionId) throw new Error("No active session");
    // Flush any remaining buffer before ending
    await flushBuffer(sessionId);
    const result = await cmd<SessionRow>("end_session", { sessionId, repoPath });
    _currentSessionId = null;
    _buffer = "";
    set({
      sessionId: null,
      issueId: null,
      projectId: null,
      startTime: null,
      isSessionActive: false,
    });
    return result;
  },

  clearSession: () => {
    _currentSessionId = null;
    _buffer = "";
    set({
      sessionId: null,
      issueId: null,
      projectId: null,
      startTime: null,
      isSessionActive: false,
    });
  },
}));
