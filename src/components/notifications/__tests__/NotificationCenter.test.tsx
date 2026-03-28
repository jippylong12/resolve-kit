import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";

vi.mock("@/bindings", () => ({ commands: { listNotifications: vi.fn().mockResolvedValue([]) } }));

const threads = [
  {
    id: "t1", reason: "mention", subject_title: "Bug fix", subject_type: "Issue",
    repository_full_name: "owner/repo-a", repository_name: "repo-a",
    updated_at: "2026-01-01T00:00:00Z", unread: true,
  },
  {
    id: "t2", reason: "review_requested", subject_title: "PR review", subject_type: "PullRequest",
    repository_full_name: "owner/repo-b", repository_name: "repo-b",
    updated_at: "2026-01-02T00:00:00Z", unread: false,
  },
];

describe("NotificationCenter", () => {
  it("groups threads by repository name", () => {
    render(<NotificationCenter threads={threads} />);
    expect(screen.getByText("repo-a")).toBeTruthy();
    expect(screen.getByText("repo-b")).toBeTruthy();
  });

  it("shows thread subject titles", () => {
    render(<NotificationCenter threads={threads} />);
    expect(screen.getByText("Bug fix")).toBeTruthy();
    expect(screen.getByText("PR review")).toBeTruthy();
  });

  it("renders empty state when no threads", () => {
    render(<NotificationCenter threads={[]} />);
    expect(screen.getByText(/no notifications/i)).toBeTruthy();
  });
});
