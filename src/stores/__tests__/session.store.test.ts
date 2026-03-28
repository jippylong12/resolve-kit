import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";

// Mock @/bindings cmd helper
vi.mock("@/bindings", () => ({
  cmd: vi.fn(),
}));

import { cmd } from "@/bindings";
import {
  useSessionStore,
  appendChunk,
} from "../session.store";

const mockCmd = cmd as ReturnType<typeof vi.fn>;

function resetModuleState() {
  // Reset Zustand store state
  useSessionStore.setState({
    sessionId: null,
    issueId: null,
    projectId: null,
    startTime: null,
    isSessionActive: false,
  });
  // Reset module-level buffer refs via clearSession side effect
  useSessionStore.getState().clearSession();
}

describe("useSessionStore", () => {
  beforeEach(() => {
    // mockReset clears call history AND drains the mockResolvedValueOnce queue
    mockCmd.mockReset();
    resetModuleState();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("has initial state: sessionId=null, isSessionActive=false", () => {
    const state = useSessionStore.getState();
    expect(state.sessionId).toBeNull();
    expect(state.isSessionActive).toBe(false);
    expect(state.issueId).toBeNull();
    expect(state.projectId).toBeNull();
  });

  describe("startSession", () => {
    it("sets isSessionActive=true, sessionId, issueId, projectId after call", async () => {
      mockCmd.mockResolvedValueOnce("sess-123");

      const { startSession } = useSessionStore.getState();
      await startSession("issue-1", "proj-1");

      const state = useSessionStore.getState();
      expect(state.isSessionActive).toBe(true);
      expect(state.sessionId).toBe("sess-123");
      expect(state.issueId).toBe("issue-1");
      expect(state.projectId).toBe("proj-1");
    });

    it("calls start_session Rust command with correct args", async () => {
      mockCmd.mockResolvedValueOnce("sess-abc");

      await useSessionStore.getState().startSession("issue-2", "proj-2");

      expect(mockCmd).toHaveBeenCalledWith("start_session", {
        projectId: "proj-2",
        issueId: "issue-2",
      });
    });

    it("returns the sessionId from the command", async () => {
      mockCmd.mockResolvedValueOnce("sess-returned");

      const id = await useSessionStore.getState().startSession("issue-3", "proj-3");
      expect(id).toBe("sess-returned");
    });
  });

  describe("endSession", () => {
    it("clears sessionId and isSessionActive=false after end", async () => {
      // First start a session
      mockCmd.mockResolvedValueOnce("sess-456");
      await useSessionStore.getState().startSession("issue-1", "proj-1");

      // Mock append_session_chunk (flush) + end_session
      mockCmd.mockResolvedValueOnce(undefined); // flush
      mockCmd.mockResolvedValueOnce({ id: "sess-456", ended_at: 1000 }); // end

      await useSessionStore.getState().endSession("/repo/path");

      const state = useSessionStore.getState();
      expect(state.sessionId).toBeNull();
      expect(state.isSessionActive).toBe(false);
      expect(state.issueId).toBeNull();
      expect(state.projectId).toBeNull();
    });

    it("calls end_session Rust command with sessionId and repoPath", async () => {
      mockCmd.mockResolvedValueOnce("sess-789");
      await useSessionStore.getState().startSession("issue-1", "proj-1");

      // Buffer is empty after fresh start, so flushBuffer returns early without calling cmd.
      // Only end_session is called.
      const mockResult = { id: "sess-789", ended_at: 9999 };
      mockCmd.mockResolvedValueOnce(mockResult);

      const result = await useSessionStore.getState().endSession("/my/repo");

      const calls = mockCmd.mock.calls;
      const endCall = calls.find((c) => c[0] === "end_session");
      expect(endCall).toBeDefined();
      expect(endCall![1]).toEqual({ sessionId: "sess-789", repoPath: "/my/repo" });
      expect(result).toEqual(mockResult);
    });

    it("throws if no active session", async () => {
      await expect(
        useSessionStore.getState().endSession("/repo")
      ).rejects.toThrow("No active session");
    });
  });

  describe("clearSession", () => {
    it("resets all state to null/false", async () => {
      mockCmd.mockResolvedValueOnce("sess-clear");
      await useSessionStore.getState().startSession("issue-1", "proj-1");

      useSessionStore.getState().clearSession();

      const state = useSessionStore.getState();
      expect(state.sessionId).toBeNull();
      expect(state.issueId).toBeNull();
      expect(state.projectId).toBeNull();
      expect(state.startTime).toBeNull();
      expect(state.isSessionActive).toBe(false);
    });
  });

  describe("appendChunk (buffer management)", () => {
    it("does NOT flush when buffer is below 4096 bytes", async () => {
      mockCmd.mockResolvedValueOnce("sess-buf");
      await useSessionStore.getState().startSession("issue-1", "proj-1");

      mockCmd.mockClear();

      // Append small chunk (below threshold)
      appendChunk("hello");

      // No flush should have been called
      expect(mockCmd).not.toHaveBeenCalledWith(
        "append_session_chunk",
        expect.anything()
      );
    });

    it("flushes when buffer reaches or exceeds 4096 bytes", async () => {
      mockCmd.mockResolvedValueOnce("sess-flush");
      await useSessionStore.getState().startSession("issue-1", "proj-1");

      mockCmd.mockClear();
      mockCmd.mockResolvedValue(undefined); // flush calls

      // Append data >= 4096 bytes to trigger flush
      const bigData = "x".repeat(4096);
      appendChunk(bigData);

      // Give microtask queue a chance to run the async flush
      await vi.waitFor(() => {
        const flushCalls = mockCmd.mock.calls.filter(
          (c) => c[0] === "append_session_chunk"
        );
        expect(flushCalls.length).toBeGreaterThan(0);
      });

      const flushCall = mockCmd.mock.calls.find(
        (c) => c[0] === "append_session_chunk"
      );
      expect(flushCall).toBeDefined();
      expect(flushCall![1]).toMatchObject({ sessionId: "sess-flush" });
      expect(typeof flushCall![1].raw).toBe("string");
    });

    it("does NOT call append_session_chunk when no active session", () => {
      // No session started
      mockCmd.mockClear();
      appendChunk("x".repeat(5000));
      // Still no call because _currentSessionId is null
      expect(mockCmd).not.toHaveBeenCalledWith(
        "append_session_chunk",
        expect.anything()
      );
    });
  });
});
