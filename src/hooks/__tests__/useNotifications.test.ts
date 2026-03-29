import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useNotifications } from "@/hooks/useNotifications";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";

vi.mock("@tauri-apps/plugin-notification");
vi.mock("@/bindings", () => ({
  commands: { listNotifications: vi.fn().mockResolvedValue([]) },
}));

import { sendNotification, isPermissionGranted } from "@tauri-apps/plugin-notification";
import { commands } from "@/bindings";

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: any) => createElement(QueryClientProvider, { client: qc }, children);
}

const mentionThread = {
  id: "t1", reason: "mention", subject_title: "Fix bug", subject_type: "Issue",
  repository_full_name: "owner/repo", repository_name: "repo",
  updated_at: "2026-01-01T00:00:00Z", unread: true,
};
const subscribedThread = { ...mentionThread, id: "t2", reason: "subscribed" };

describe("useNotifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (isPermissionGranted as any).mockResolvedValue(true);
  });

  it("calls sendNotification for mention threads", async () => {
    (commands.listNotifications as any).mockResolvedValue({ status: "ok", data: [mentionThread] });
    renderHook(() => useNotifications(), { wrapper: makeWrapper() });
    await waitFor(() => expect(sendNotification).toHaveBeenCalledTimes(1));
  });

  it("does not call sendNotification for subscribed threads", async () => {
    (commands.listNotifications as any).mockResolvedValue({ status: "ok", data: [subscribedThread] });
    renderHook(() => useNotifications(), { wrapper: makeWrapper() });
    await waitFor(() => {}, { timeout: 500 }).catch(() => {});
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("does not fire sendNotification twice for the same thread ID", async () => {
    (commands.listNotifications as any).mockResolvedValue({ status: "ok", data: [mentionThread] });
    const { rerender } = renderHook(() => useNotifications(), { wrapper: makeWrapper() });
    await waitFor(() => expect(sendNotification).toHaveBeenCalledTimes(1));
    rerender();
    await waitFor(() => {}, { timeout: 200 }).catch(() => {});
    expect(sendNotification).toHaveBeenCalledTimes(1);
  });
});
